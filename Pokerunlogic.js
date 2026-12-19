
const https = require("https");
const { pipeline } = require("stream");

function Pokerunlogicbucket(matchedActivity, pipelineCallback){

    //Creating a criteria for the seasons in NYC
    Season_check = getSeason();
    console.log(Season_check);

    // Fall means more intensive selection on : Ground, Bug, Rock, Physic, Poison
    const options_type = {
        hostname: "pokeapi.co",
        path: `/api/v2/type`,
        method: "GET",
        headers: {
            "User-Agent": "NodeJS-Strava-Mashup-App"
        }
    };

    const distancemiles = matchedActivity.distance / 1609.34;
    let selectedTypes = [];

    if (distancemiles > 0 && distancemiles <= 3){
        selectedTypes = ["normal", "water", "grass", "rock", "poison", "ground"];
    }
    else if (distancemiles > 3 && distancemiles <= 10){
        selectedTypes = ["electric", "flying", "fighting", "ice"];
    }
    else if (distancemiles > 10){
        selectedTypes = ["steel", "psychic", "fire", "fairy"];
    }
    else {
        pipelineCallback(null, "missingno");
        return;
    }

    const randomTypeIndex = Math.floor(Math.random() * selectedTypes.length);
    const chosenType = selectedTypes[randomTypeIndex];

    const options = {
        hostname: "pokeapi.co",
        path: `/api/v2/type/${chosenType}`,
        method: "GET",
        headers: {
            "User-Agent": "NodeJS-Strava-Mashup-App"
        }
    };

    const req = https.request(options, function(apiRes){
        let rawData = "";
        apiRes.on("data", function(chunk) {
            rawData += chunk;
        });

        apiRes.on("end", function(){
            if (apiRes.statusCode !== 200) {
                pipelineCallback(new Error("PokeAPI connection rejected"), null);
                return;
            }
            let fulldata;
            try {
                fulldata = JSON.parse(rawData);
            } catch (err) {
                pipelineCallback(err, null);
                return;
            }
            const pokemonselected = fulldata.pokemon || fulldata;
            if (!pokemonselected || pokemonselected.length === 0){
                pipelineCallback(null, "substitute");
                return;
            }

            const randomPokemonIndex = Math.floor(Math.random() * pokemonselected.length);
            const chosen = pokemonselected[randomPokemonIndex];
            if (!chosen) {
                console.log("Error: Selecte slot is undefined");
                pipelineCallback(null, "Eevee");
                return;
            }
            let rawName = " ";
            if (chosen.pokemon) {
                rawName = chosen.pokemon.name;
            }
            else if (chosen.name) {
                rawName = chosen.name;
            }
            else {
                rawName = "Substitute";
            }
            const finalName = rawName.charAt(0).toUpperCase() + rawName.trim().slice(1);

            
            pipelineCallback(null, finalName);



        });
    });

    req.on("error", function(err){
        pipelineCallback(err, null);
    });

    req.end();
}

function getSeason(date = new Date()){
    // Months are index at 0, so jan = 0 and dec = 11
    const month = date.getMonth();
    const day = date.getDate();
    // Sept | Oct. | November
    Fall = [8, 9, 10];
    // Dec | Jan | Feb
    Winter = [11, 0, 1];
    // March | April | May
    Spring = [2, 3, 4];
    //June | July | August
    Summer = [5, 6, 8];
    if (Fall.includes(month)){
        return 'Fall';
    }
    else if (Winter.includes(month)){
        return 'Winter';
    }
    else if (Spring.includes(month)){
        return 'Spring';
    }
    else if (Summer.includes(month)){
        return 'Summer';
    }
    else
        error('Date system must have corrupted');
    

}

module.exports = {
    Pokerunlogicbucket: Pokerunlogicbucket
}