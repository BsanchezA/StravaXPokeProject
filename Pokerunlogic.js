
const https = require("https");
const { pipeline } = require("stream");

function Pokerunlogicbucket(matchedActivity, pipelineCallback){

    const types = require("./data/types.json");
    const caughtWeights = Object.fromEntries(types.map(type => [type, 1]));
    // Created the initial weight maps
    // fighing : 1

    // Regular tracking of pokemon for this boost
    const winter_based = ["ice", "steel"];
    const fall_based = ["ghost", "rock", "ground"];
    const spring_based = ["water", "grass", "fairy", "poison", "fighting"];
    const summer_based = ["flying", "bug", "fire", "water"];

    // Keys match the names returned by getSeason()
    const seasonalTypes = {
        Winter: winter_based,
        Fall: fall_based,
        Spring: spring_based,
        Summer: summer_based
    };

    //Creating a criteria for the seasons in NYC
    // start_date_local is local time mislabeled as UTC ("Z"), so drop the Z to keep the right day
    const activityDate = new Date(matchedActivity.start_date_local.slice(0, 19));
    const season = getSeason(activityDate);
    console.log(season);

    // Fall means more intensive selection on : Ground, Bug, Rock, Physic, Poison


    const options_type = {
        hostname: "pokeapi.co",
        path: `/api/v2/type`,
        method: "GET",
        headers: {
            "User-Agent": "NodeJS-Strava-Mashup-App"
        }
    };

    // const distancemiles = matchedActivity.distance / 1609.34;
    // let selectedTypes = [];

    // if (distancemiles > 0 && distancemiles <= 3){
    //     selectedTypes = ["normal", "water", "grass", "rock", "poison", "ground"];
    // }
    // else if (distancemiles > 3 && distancemiles <= 10){
    //     selectedTypes = ["electric", "flying", "fighting", "ice"];
    // }
    // else if (distancemiles > 10){
    //     selectedTypes = ["steel", "psychic", "fire", "fairy"];
    // }
    // else {
    //     pipelineCallback(null, "missingno");
    //     return;
    // }

    const chosenType = weightedSelection(selectedTypes, caughtWeights, seasonalTypes[season]);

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
    const Fall = [8, 9, 10];
    // Dec | Jan | Feb
    const Winter = [11, 0, 1];
    // March | April | May
    const Spring = [2, 3, 4];
    //June | July | August
    const Summer = [5, 6, 7];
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
        throw new Error('Date system must have corrupted');
    

}

const SEASON_BONUS = 2;

// Picks one type from items. Types that are in season get SEASON_BONUS extra points,
// so with a base weight of 1 they are 3x as likely to be picked as the others.
function weightedSelection(items, caughtWeights, inSeasonTypes){
    // New map built from caughtWeights, the original is left unchanged
    const seasonWeights = { ...caughtWeights };
    for (const type of inSeasonTypes){
        seasonWeights[type] += SEASON_BONUS;
    }

    const totalWeight = items.reduce((sum, type) => sum + seasonWeights[type], 0);

    // Roll a number in [0, totalWeight) and walk the items until the roll is used up
    let roll = Math.random() * totalWeight;
    for (const type of items){
        roll -= seasonWeights[type];
        if (roll < 0){
            return type;
        }
    }
    return items[items.length - 1];
}

function statsPokemon(chosen_type){
    
}




module.exports = {
    Pokerunlogicbucket: Pokerunlogicbucket
}