// Entry of the test pack: each file registers its tests.
import "./content.js";
import "./souls-rng.js";
import "./cooper-city.js";
import "./cooper-city-life.js";
import "./cooper-city-mayor.js";
import "./cooper-city-walking.js";
import "./cooper-city-daily.js";
import "./cooper-city-cars.js";
import "./cooper-city-town.js";
import "./cooper-city-streets.js";
import "./cooper-city-house.js";
import "./cooper-city-food.js";
import "./cooper-city-farmer.js";
import "./cooper-city-shops.js";
import "./cooper-city-forms.js";
import "./cooper-city-rancher.js";
import "./cooper-city-outdoor-lights.js";
import "./cooper-city-bank.js";
import "./cooper-city-building.js";
import "./souls-rng-weapons.js";

// Souls RNG gives every player a random power on first join (rollPower in Souls-RNG/src/main.ts), which would fill the
// hotbar and armour of every simulated player. This scoreboard objective turns that off on the test server; the roll
// tests give their player the tag souls_roll to get it anyway.
import { world } from "@minecraft/server";
world.afterEvents.worldLoad.subscribe(() => {
  if (!world.scoreboard.getObjective("souls_no_join_roll")) world.scoreboard.addObjective("souls_no_join_roll");
  // The same for Cooper City's taxes (Cooper-City-Core/src/mayor.ts): every morning, and a second after joining, the
  // town pays each player Cooper Coins. While this objective exists only players with the tag furn_mayor are paid.
  if (!world.scoreboard.getObjective("furn_no_taxes")) world.scoreboard.addObjective("furn_no_taxes");
  // Cooper City's day (Core's daily.ts) only moves townspeople tagged furn_daily (gametest/src/cooper-city-daily.ts).
  if (!world.scoreboard.getObjective("furn_no_daily")) world.scoreboard.addObjective("furn_no_daily");
});
