// Every build kit blueprint. A kit block furn:kit_<id> builds BLUEPRINTS[<id>] (see ../buildkits.ts).
// Adding a building: ../../../Cooper-City-Town/AGENTS.md ("New build kit").
import { ANIMAL_FARM } from "./animal-farm.js";
import { BANK } from "./bank.js";
import { COFFEE_SHOP } from "./coffee-shop.js";
import { FARM } from "./farm.js";
import { GROCERY_STORE } from "./grocery-store.js";
import { HOUSE } from "./house.js";
import { POLICE_STATION } from "./police-station.js";
import { FIRE_STATION } from "./fire-station.js";
import { MAIL_OFFICE } from "./mail-office.js";
import { GAS_STATION } from "./gas-station.js";
import { block, or, part, type Blueprint } from "./types.js";

export * from "./types.js";
export * from "./layout.js";
export * from "./records.js";
export * from "./fields.js";
export * from "./house-options.js";

export const BLUEPRINTS: Record<string, Blueprint> = {
  house: HOUSE,
  coffee_shop: COFFEE_SHOP,
  grocery_store: GROCERY_STORE,
  farm: FARM,
  animal_farm: ANIMAL_FARM,
  bank: BANK,
  police_station: POLICE_STATION,
  fire_station: FIRE_STATION,
  mail_office: MAIL_OFFICE,
  gas_station: GAS_STATION,
};

/**
 * A tiny building with blocks that don't exist, for the GameTests (gametest/src/cooper-city-town.ts): what happens
 * when a Cooper City room add-on is off. It has no kit block; only `/scriptevent furn:build_kit selftest ...` builds it.
 */
export const SELFTEST: Blueprint = {
  id: "selftest",
  name: "Test Hut",
  kit: [1, 2, 1],
  foundation: block("minecraft:cobblestone"),
  worker: { job: "none", spot: [1, 1, 1] },
  // A vehicle whose add-on isn't there: the builder parks nothing and says nothing.
  vehicles: [{ type: "furn:not_a_real_car", at: [1, 1, 1], facing: "south" }],
  palette: {
    _: block("minecraft:stone_bricks"),
    "?": or(block("furn:not_a_real_block"), block("minecraft:gold_block")),
    "!": block("furn:not_a_real_block"),
    p: part("furn:not_a_real_block", block("minecraft:glass")),
  },
  layers: [
    ["___", "___", "___"],
    ["?!p", "...", "..."],
  ],
};
