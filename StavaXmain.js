const express = require('express');
const fs = require("fs");
const path = require('path');
const { json } = require('stream/consumers');
const { URLSearchParams } = require('url');
const pokerun_app = express();

const server = pokerun_app.listen(3000, console.log("Now listening on port 3000")); // replaces the server = http.createserver()

// got rid of function handler(), it deals with
// listenhandler here

server.on("request", request_handler);

function readCache(){

}

//now longer need a whole request hanlder function for the paths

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
pokerun_app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, 'form.html'));
    res.status(200);
});

pokerun_app.get("/login", (req, res) => {
    const redirectURI = `http://${host}:${port}/callback`;
    // Where to go
    const params = new URLSearchParams({
        client_id: client_id,
        redirectURI: redirectURI,
        response_type: 'code',
        approval_prompt: 'auto',
        scope: scope,
    });
    res.redirect(`https://www.strava.com/oauth/authorize?${params}`);
    //Instead of doing the +, we set it up first

});
pokemon_app.get("/callback", (req, res) => {
    const code = req.query.code;
    // the data that arrives at the address after
    const granted = req.query.scope || "";
    if (!code){
        return res.status(400).send("Authorization Failed: No code returned");
    }

    console.log("Token found, proceeding");
    exchangeToken(code, (err, tokenData)=> {
        if (err){
            return res.status(500).send("Error, can't grab token with the code");
        }

        if (!granted.includes("activity:write")){
            res.status(403).send(`
               <h2>PokéRun needs permission to edit your activities</h2>
        <p>Allow "upload/edit activities" on the Strava screen.</p>
        <a href="/login"><button>Try again</button></a> `);
        }
        res.redirect('/'); // '/' is the home page
    });
});

pokerun_app.get("/submit-run", (req, res) => {
    const currentTime = Math.floor(Date.now() / 1000);
    const userDate = parseurl(query.activityDate);
    const userDescrption = parseurl(query.activityDescription);

    Workout_pipeline(userDate, userDescription, res);

});
pokemon.use((req, res) => {
    return res.status(404).send("Not Found");
});



function ProcessingStravaWorkout(userDate, userDescription, access_token, res){
    const options = {
        hostname: "www.strava.com",
        path: "/api/v3/athlete/activities",
        method: "GET",
        headers: {
            "Authorization": `Bearer ${accessToken}`
        }
    }
    const req = https.request(options, function(stravaRes){
        let rawData = "";
        stravaRes.on("data", function(chunk){
            rawData += chunk;
        });

        stravaRes.on("end", function() {
            if (stravaRes.stausCode !== 200){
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


