// The House Kit's options (2026-12-28): a garage, who lives there (how many people, how many of them kids), a family car. The player picks them in a
// form before the house is built (../houseoptions.ts); this file is the data and the pure maths, no game imports
// (Node tests it: tools/test/cooper-city-blueprints.test.mjs).
//
// A garage or a driveway changes the building's footprint, so they are blueprints of their own, made from the House
// here: HOUSE_GARAGE (a 1-car garage on the right of the house, seen from the front, with a short driveway in front of
// it) and HOUSE_DRIVEWAY (no garage, but a driveway on the right for the car). Everything that works on a blueprint
// (the placement map, the room check, the builder, the record, the Wrecking Ball) then covers them by itself. Both have
// the House's kit cell, so the house itself is where it would be without them. Their kit is the House Kit (variantOf).
import { HOUSE } from "./house.js";
import { block, facing, type Blueprint, type Entry } from "./types.js";

/** The family car's colours, in the order of Cooper City Cars' spawn events (furn:<colour>, minecraft:variant 0 to 7). */
export const CAR_COLOURS = ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"] as const;
export type CarColour = (typeof CAR_COLOURS)[number];
/** What the form's Car dropdown offers: no car, a family car in any colour (picked when the build starts), or one colour. */
export type CarChoice = "none" | "random" | CarColour;
export const CAR_CHOICES: CarChoice[] = ["none", "random", ...CAR_COLOURS];

/** At most this many townspeople live in one house. */
export const MAX_PEOPLE = 4;

export interface HouseOptions {
  /** A 1-car garage on the right of the house, with a short driveway. */
  garage: boolean;
  /** How many townspeople (no job, any look) move in, 0 to MAX_PEOPLE. 0: the house is the players' own. */
  people: number;
  /** How many of them are kids, 0 to `people`. */
  kids: number;
  car: CarChoice;
}
/** The form starts with these the first time; later with the player's last choices. */
export const DEFAULT_HOUSE_OPTIONS: HouseOptions = { garage: false, people: 0, kids: 0, car: "none" };

/** A whole number from 0 to `max`; anything else is 0. */
const count = (n: unknown, max: number): number => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0);
/** People and kids that make sense together: at most MAX_PEOPLE people, at most as many kids as people. */
export function residents(people: unknown, kids: unknown): { people: number; kids: number } {
  const p = count(people, MAX_PEOPLE);
  return { people: p, kids: count(kids, p) };
}

/** Options from saved text (a player dynamic property) or anything else: unknown parts are the defaults. */
export function parseHouseOptions(raw: unknown): HouseOptions {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = undefined;
    }
  }
  const o = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  // Saved before the people count (2026-12-28): `resident: true` was one person.
  const people = o.people === undefined && o.resident === true ? 1 : o.people;
  return {
    garage: o.garage === true,
    ...residents(people, o.kids),
    car: CAR_CHOICES.includes(o.car as CarChoice) ? (o.car as CarChoice) : DEFAULT_HOUSE_OPTIONS.car,
  };
}

/**
 * Options from words, as `/scriptevent furn:build_kit house <x> <y> <z> <facing> garage people=3 kids=1 car=red`
 * and the GameTests write them: "garage", "people=<0-4>", "kids=<0-people>", "resident" (the same as people=1),
 * "car=<none|random|colour>". Words it doesn't know are left out.
 */
export function houseOptionsFromWords(words: string[]): HouseOptions {
  const options: HouseOptions = { ...DEFAULT_HOUSE_OPTIONS };
  let people: unknown = 0;
  let kids: unknown = 0;
  for (const word of words.map((w) => w.toLowerCase())) {
    if (word === "garage") options.garage = true;
    else if (word === "resident") people = 1;
    else if (word.startsWith("people=")) people = Number(word.slice(7));
    else if (word.startsWith("kids=")) kids = Number(word.slice(5));
    else if (word.startsWith("car=") && CAR_CHOICES.includes(word.slice(4) as CarChoice)) options.car = word.slice(4) as CarChoice;
  }
  return { ...options, ...residents(people, kids) };
}

/** The blueprint id the options build: "house", "house_garage" (the car, if any, in the garage) or "house_driveway" (a car, no garage). */
export function houseVariantId(options: Pick<HouseOptions, "garage" | "car">): "house" | "house_garage" | "house_driveway" {
  return options.garage ? "house_garage" : options.car !== "none" ? "house_driveway" : "house";
}

// ===== the blueprints =====
const GARAGE_PALETTE: Record<string, Entry> = {
  /** The garage floor, and the driveway (the placement map shows a driveway as a path: PATH in layout.ts). */
  G: block("minecraft:polished_andesite"),
  V: block("minecraft:gray_concrete"),
  /** The roof: shingle-topped brick blocks like the fireplaces' chimneys, flat; plain bricks without Cooper City Building. */
  R: { ...block("furn:brick_roof_block"), fallback: block("minecraft:brick_block") },
  /** The frame over the garage door. */
  Q: block("minecraft:white_concrete"),
  /** A light under the garage roof, above the car. */
  K: block("minecraft:lantern", { hanging: true }),
  /** A window in the garage's side wall. */
  ")": { ...facing("furn:window_vinyl", "east"), fallback: block("minecraft:glass_pane") },
};

/**
 * The House with columns added on its right (seen from the front) and rows added in front: `right[layer][row]` is
 * what goes after each of the house's rows, `front[layer]` the rows in front of the house (the house's own columns
 * left alone there). `changes` are single cells of the house that change ([col, row, layer] -> character).
 */
function houseWith(id: string, right: string[][], front: string[][], changes: [number, number, number, string][], parking: [number, number]): Blueprint {
  const cols = HOUSE.layers[0][0].length;
  const layers = HOUSE.layers.map((layer, l) => {
    const rows = layer.map((row, r) => {
      let house = row;
      for (const [c, rr, ll, ch] of changes) if (rr === r && ll === l) house = house.slice(0, c) + ch + house.slice(c + 1);
      return house + right[l][r];
    });
    // Every layer has as many rows in front as the longest: the missing ones are left alone (" ").
    const depth = Math.max(...front.map((f) => f.length));
    for (let i = 0; i < depth; i++) rows.push(" ".repeat(cols) + (front[l][i] ?? " ".repeat(right[l][0].length)));
    return rows;
  });
  const used = new Set(layers.flat().join(""));
  const palette: Record<string, Entry> = {};
  for (const [ch, entry] of Object.entries({ ...HOUSE.palette, ...GARAGE_PALETTE })) if (used.has(ch)) palette[ch] = entry;
  return { ...HOUSE, id, variantOf: HOUSE.id, palette, layers, parking };
}

/**
 * The garage door: the 3 cells of each of its 2 layers in the front row (left to right, as seen from the front).
 * Now an open doorway ("." = air). To swap in a real garage door block (Cooper City Building, 3 wide x 2 high): give it
 * palette entries in GARAGE_PALETTE (the anchor with facing(id, "south") and part(id) for its other cells) and put their
 * characters here; nothing else changes. The car drives through when the door is open.
 */
const GARAGE_DOOR: [lower: string, upper: string] = ["...", "..."];

/** The same string `n` times. */
const times = (n: number, s: string): string[] => Array.from({ length: n }, () => s);

/**
 * The House with a garage: 4 columns on the right (3 inside, the house's own right wall is the garage's left wall,
 * then the garage's right wall) and 3 rows of driveway in front of the garage door. The door is an opening 3 wide and
 * 2 high with a white frame above it (Cooper City Building has no garage door yet). Flat shingled roof one layer above
 * the walls; a lantern inside. The house's window on that side would look into the garage: it becomes wall.
 * The car parks in the middle of the garage, nose to the door.
 */
export const HOUSE_GARAGE: Blueprint = houseWith(
  "house_garage",
  [
    // 0: ground. The garage floor runs out under the door; the right wall stands on the house's foundation.
    ["####", ...times(7, "GGG#")],
    // 1, 2: walls, the garage door in the front row
    ["####", ...times(6, "...#"), `${GARAGE_DOOR[0]}#`],
    ["####", "...#", "...#", "...)", "...#", "...#", "...#", `${GARAGE_DOOR[1]}#`],
    // 3: the top of the walls, the frame over the door, the lantern hanging from the roof
    ["####", "...#", "...#", ".K.#", "...#", "...#", "...#", "QQQ#"],
    // 4: the roof
    times(8, "RRRR"),
    times(8, "    "),
    times(8, "    "),
    times(8, "    "),
  ],
  [
    // the driveway in front of the door, cleared two high for the car
    times(3, "VVV "),
    times(3, "... "),
    times(3, "... "),
    [],
    [],
    [],
    [],
    [],
  ],
  [[10, 3, 2, "#"]],
  [12, 3.5],
);

/** The House with a driveway on its right, from the front of the house back along its side, for the car: 3 wide, 7 long. */
export const HOUSE_DRIVEWAY: Blueprint = houseWith(
  "house_driveway",
  [
    ["   ", ...times(7, "VVV")],
    ["   ", ...times(7, "...")],
    ["   ", ...times(7, "...")],
    ...times(5, "x").map(() => times(8, "   ")),
  ],
  times(8, "x").map(() => []),
  [],
  [12, 4],
);

/** Blueprints that are a kit's building with options (their kit is `variantOf`), by id. Not kits of their own. */
export const HOUSE_VARIANTS: Record<string, Blueprint> = { house_garage: HOUSE_GARAGE, house_driveway: HOUSE_DRIVEWAY };
