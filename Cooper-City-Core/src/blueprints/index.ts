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
import { HOTEL } from "./hotel.js";
import { block, or, part, type Blueprint } from "./types.js";

export * from "./types.js";
export * from "./layout.js";
export * from "./records.js";
export * from "./fields.js";
export * from "./house-options.js";
export * from "./places.js";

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
  hotel: HOTEL,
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

/** The biggest building a kit may build (2027-01-01, Samuel: "the buildings are a little small"): columns x rows x layers. */
export const MAX_SIZE = { cols: 24, rows: 24, layers: 12 } as const;

/**
 * A building exactly MAX_SIZE big, for the GameTests: how long the biggest building takes to rise and come down, how
 * many particles its map needs, how long the longest tick is. A stone floor, stone brick walls 10 high with glass
 * windows, a wall across the middle, a flat roof. No kit block; only `/scriptevent furn:build_kit selftest_big ...`.
 */
export const SELFTEST_BIG: Blueprint = (() => {
  const { cols, rows, layers } = MAX_SIZE;
  const mid = Math.floor(cols / 2);
  const row = (edge: string, inside: string, r: number, layer: number): string => {
    let s = "";
    for (let c = 0; c < cols; c++) {
      const outer = c === 0 || c === cols - 1 || r === 0 || r === rows - 1;
      const door = r === rows - 1 && c === mid && layer <= 2;
      const across = r === Math.floor(rows / 2) && !(c === mid && layer <= 2);
      const corner = (c === 0 || c === cols - 1) && (r === 0 || r === rows - 1);
      const window = outer && !corner && layer >= 2 && layer <= 3 && (r === 0 || r === rows - 1 ? c : r) % 4 === 2;
      s += door ? "." : window ? "g" : outer || across ? edge : inside;
    }
    return s;
  };
  const all: string[][] = [];
  for (let layer = 0; layer < layers; layer++) {
    const rowsOf: string[] = [];
    for (let r = 0; r < rows; r++) rowsOf.push(layer === 0 || layer === layers - 1 ? "_".repeat(cols) : row("#", ".", r, layer));
    all.push(rowsOf);
  }
  return {
    id: "selftest_big",
    name: "Big Test Hall",
    kit: [mid, rows - 1, 1],
    foundation: block("minecraft:cobblestone"),
    worker: { job: "none", spot: [mid, rows - 2, 1] },
    palette: { _: block("minecraft:stone"), "#": block("minecraft:stone_bricks"), g: block("minecraft:glass") },
    layers: all,
  };
})();
