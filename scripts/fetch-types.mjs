import {mkdir, writeFile} from "node:fs/promises";

const res = await fetch("https://pokeapi.co/api/v2/type?limit=100");
if (!res.ok) throw new Error(`PokemonAPI returned ${res.status}`);

const {results} = await res.json();

const exclude = new Set(["unknown", "shadow", "stellar"]);
const types = results.map(t => t.name).filter(name  => !exclude.has(name))
// make a map of type -> all types
// Won't hold pokemon 

await mkdir("data", {recursive:true});
await writeFile("data/types.json", JSON.stringify(types, null, 2));
console.log(`Saved ${types.length} types`);

