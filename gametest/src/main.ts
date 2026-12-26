// Entry of the test pack: each file registers its tests.
import "./content.js";
import "./souls-rng.js";
import "./cooper-city.js";
import "./cooper-city-life.js";
import "./cooper-city-walking.js";
import "./cooper-city-cars.js";
import "./cooper-city-town.js";
import "./cooper-city-food.js";
import "./cooper-city-farmer.js";
import "./cooper-city-rancher.js";
import "./souls-rng-weapons.js";

// Souls RNG gives every player a random power on first join (rollPower in Souls-RNG/src/main.ts), which would fill the
// hotbar and armour of every simulated player. This scoreboard objective turns that off on the test server; the roll
// tests give their player the tag souls_roll to get it anyway.
import { world } from "@minecraft/server";
world.afterEvents.worldLoad.subscribe(() => {
  if (!world.scoreboard.getObjective("souls_no_join_roll")) world.scoreboard.addObjective("souls_no_join_roll");
});
