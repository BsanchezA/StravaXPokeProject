const express = require('express');
const fs = require("fs");
const https = require("https");
const path = require('path');
const { json } = require('stream/consumers');
const { URLSearchParams } = require('url');
const pokerun_app = express();

const {client_id, client_secret, scope,verify_token, subscription_id} = require("./credentials.json");
const Pokerunlogic = require("./Pokerunlogic");

const host = "localhost";
const port = 3000;

pokerun_app.use(express.json());
//now longer need a whole request hanlder function for the paths

const VERIFY_TOKEN = verify_token;

pokerun_app.use((req, res, next) => {
    console.log(`New Request from ${req.ip} for ${req.url}`);
    const pathname = req.path;
    const query = req.query;
    next(); // go to the next, need this and if not the request hangs
}); // use means 
// use means everytime the app is opened regardless of path, 
// its "fuction" runs
// get is use but with a specified pathway

// All pathways
function signed_in(){
    const cache = readcache();
    return Boolean(cache && cache.refresh_token);
}
pokerun_app.get("/", (req, res) => {
    if (signed_in()){
        return res.redirect("/home");
        res.sendFile(path.join(__dirname, 'gen.html'));
    }
    else{
        res.send("<h1>Welcome</h1><a href='/login'> <button> Connect with Strava </button></a>");
    }
});

pokerun_app.get("/home", (req, res) => {
    if (!signed_in()){
        return res.redirect("/");
    }
    res.sendFile(path.join(__dirname, 'gen.html'));
})

// Strava's activity list leaves out descriptions, so each one needs its own request.
// Remember them for 15 minutes to stay under Strava's rate limit.
const DESCRIPTION_TTL = 15 * 60 * 1000;
const descriptionCache = new Map(); // activity id -> {description, expires}

async function get_description(id, accessToken){
    const cached = descriptionCache.get(id);
    if (cached && cached.expires > Date.now()){
        return cached.description;
    }
    try{
        const detailRes = await fetch(
            `https://www.strava.com/api/v3/activities/${id}`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!detailRes.ok){
            throw new Error(`Strava returned ${detailRes.status}`);
        }
        const description = (await detailRes.json()).description || "";
        descriptionCache.set(id, {description, expires: Date.now() + DESCRIPTION_TTL});
        return description;
    } catch (err){
        // a missing description shouldn't stop the whole table from loading
        console.error(`No description for activity ${id}:`, err.message);
        return "";
    }
}
pokerun_app.get('/webhook', (req, res) => {
    if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN){
        return res.json({'hub.challenge': req.query['hub.challenge']});
    }
    res.sendStatus(403);
});

pokerun_app.post('/webhook', (req, res) => {
    res.sendStatus(200);
    console.log('event:', req.body);
});

pokerun_app.get("/activities", async (req, res)=> {
    try{
        const accessToken = await get_access_token();
        if (!accessToken){
            return res.status(401).json({error: "Not Logged in"});
        }
        const params = new URLSearchParams({
            per_page: 15,
            page: req.query.page || 1,
        });
        const stravaRes = await fetch(
            `https://www.strava.com/api/v3/athlete/activities?${params}`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!stravaRes.ok){
            return res.status(stravaRes.status).json({ error: "Strava request failed"});

        }
        const activities = await stravaRes.json();
        res.json(await Promise.all(activities.map(async (activity) => ({
            ...activity,
            description: await get_description(activity.id, accessToken),
        }))));
    } catch (err){
        console.error(err);
        res.status(500).json({error: "Could not load activities"});
    }
});

pokerun_app.get("/login", (req, res) => {
    const redirectURI = `http://${host}:${port}/callback`;
    // Where to go
    const params = new URLSearchParams({
        client_id: client_id,
        redirect_uri: redirectURI,
        response_type: 'code',
        approval_prompt: 'auto',
        scope: scope,
    });
    res.redirect(`https://www.strava.com/oauth/authorize?${params}`);
    //Instead of doing the +, we set it up first

});
pokerun_app.get("/callback", async (req, res) => {
    const code = req.query.code;
    // the data that arrives at the address after
    const granted = req.query.scope || "";
    if (!code){
        return res.status(400).send("Authorization Failed: No code returned");
    }

    // check permissions first, so a token that can't edit activities is never saved
    if (!granted.includes("activity:write")){
        return res.status(403).send(`
               <h2>PokéRun needs permission to edit your activities</h2>
        <p>Allow "upload/edit activities" on the Strava screen.</p>
        <a href="/login"><button>Try again</button></a> `);
    }

    console.log("Code found, proceeding");
    try {
        await exchange_for_access_token(code); // creates and caches the token
        res.redirect('/'); // '/' is the home page
    } catch (err){
        console.error(err);
        res.status(500).send("Error, can't grab token with the code");
    }
});

pokerun_app.get("/submit-run", async (req, res) => {
    const userDate = req.query.activityDate;
    const userDescription = req.query.activityDescription;

    try {
        const accessToken = await get_access_token();
        if (!accessToken){
            return res.redirect("/login"); // never logged in
        }
        Workout_pipeline(userDate, userDescription, accessToken, res);
    } catch (err){
        console.error(err);
        res.status(500).send('Could not get a Strava token. <a href="/login">Log in again</a>');
    }
});
pokerun_app.use((req, res) => {
    return res.status(404).send("Not Found");
});



async function exchange_for_access_token(authcode){
    const token_request_time = new Date();

    const tokenRes = await fetch("https://www.strava.com/oauth/token", {
        method: "POST",
        body: new URLSearchParams({
            client_id: client_id,
            client_secret: client_secret,
            code: authcode,
            grant_type: "authorization_code",
        }),
    });
    if (!tokenRes.ok) {
        throw new Error(`Strava token rejected: ${tokenRes.status}`);
    }
    const tokenData = await tokenRes.json();
    create_access_token_cache(tokenData, token_request_time);
    return tokenData;

}
const CACHE_PATH = path.join(__dirname, "strava_cache.json");

function create_access_token_cache(parsedData, token_request_time){
    const expiration = new Date(token_request_time.getTime() + parsedData.expires_in * 1000);
    const cache = {...parsedData, expiration};

    fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

// Returns a usable access token, or null if nobody has logged in yet
async function get_access_token(){
    if (!fs.existsSync(CACHE_PATH)){
        return null;
    }
    const cache = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));

    // still valid for at least another minute
    if (new Date(cache.expiration).getTime() > Date.now() + 60 * 1000){
        return cache.access_token;
    }

    // expired, so trade the refresh token for a new access token
    // merged my old access token function and refresh
    const token_request_time = new Date();
    const refreshRes = await fetch("https://www.strava.com/oauth/token", {
        method: "POST",
        body: new URLSearchParams({
            client_id: client_id,
            client_secret: client_secret,
            grant_type: "refresh_token",
            refresh_token: cache.refresh_token,
        }),
    });
    if (!refreshRes.ok){
        throw new Error(`Strava refresh rejected: ${refreshRes.status}`);
    }
    const tokenData = await refreshRes.json();
    create_access_token_cache(tokenData, token_request_time);
    return tokenData.access_token;
}

function readcache(){
    try{
        return JSON.parse(fs.readFileSync("./strava_cache.json", "utf8"));
    } catch(err){
        return null
    }
}

function Workout_pipeline(userDate, userDescription, accessToken, res){
    const options = {
        hostname: "www.strava.com",
        path: "/api/v3/athlete/activities",
        method: "GET",
        headers: {
            "Authorization": `Bearer ${accessToken}`
        }
    }
    const stravaReq = https.request(options, function(stravaRes){
        let rawData = "";
        stravaRes.on("data", function(chunk){
            rawData += chunk;
        });

        stravaRes.on("end", function() {
            if (stravaRes.statusCode !== 200){
                return res.status(stravaRes.statusCode).send("Failed to fetch activities from Strava, Check Permissions ");

            }
            let activities; // pre intializing
            try{
                activities = JSON.parse(rawData);
            } catch (err){
                return res.status(502).send("Strava returned invalid data");
            }
            
            const matchedActivity = activities.find(
                (activity) => activity.start_date_local.slice(0, 10) === userDate
            );



            if (!matchedActivity){
                return res.status(404).type("text").send(`No activity found on strava matching ${userDate}`);
            }

            Pokerunlogic.Pokerunlogicbucket(matchedActivity, function(err, matchedPokemon){
                if (err) {
                    return res.status(500).send("Internal error loading from PokeAPI");

                }

                const finalDescription = `${userDescription} | Caught a wild ${matchedPokemon}`;

                const putData = JSON.stringify({
                    description: finalDescription
                });

                const PutOptions = {
                    hostname: "www.strava.com",
                    path: `/api/v3/activities/${matchedActivity.id}`,
                    method: "PUT",
                    headers: {
                        "Authorization": `Bearer ${accessToken}`,
                        "Content-Type": "application/json",
                        "Content-Length": Buffer.byteLength(putData)
                    }
                };


                const putReq = https.request(PutOptions, function(putRes) {
                    let putRawData = "";
                    putRes.on("data", function(chunk) {putRawData += chunk;});
                    putRes.on("end", function(){
                        if (putRes.statusCode !== 200){
                            return res.status(putRes.statusCode).send("Failed to update description");
                        }
                        descriptionCache.delete(matchedActivity.id); // it just changed
                        res.send(`<h1>Done</h1>
                                <a href="/"> Back to Dashboard</a>
                            `);
                    });
                });

                putReq.on("error", () => res.status(500).send("Error with PUT request"));
                putReq.write(putData);
                putReq.end();
            });
        });

    });
    stravaReq.on("error", () => res.status(500).send("Internal server error with Strava data retrieval"));
    stravaReq.end();
}


pokerun_app.listen(port, () =>{
    console.log(`Now listening on port ${port}`)
})