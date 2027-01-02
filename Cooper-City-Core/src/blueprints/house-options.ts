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
import { HOUSE_TWO_STORY } from "./house-two-story.js";
import { block, facing, part, stairs, type Blueprint, type Entry } from "./types.js";

/** The family car's colours, in the order of Cooper City Cars' spawn events (furn:<colour>, minecraft:variant 0 to 7). */
export const CAR_COLOURS = ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"] as const;
export type CarColour = (typeof CAR_COLOURS)[number];
/** What the form's Car dropdown offers: no car, a family car in any colour (picked when the build starts), or one colour. */
export type CarChoice = "none" | "random" | CarColour;
export const CAR_CHOICES: CarChoice[] = ["none", "random", ...CAR_COLOURS];

/** At most this many townspeople live in one house. */
export const MAX_PEOPLE = 4;

export interface HouseOptions extends HouseColours {
  /** 1: the House (one room); 2: the 2-story house (./house-two-story.ts: bedrooms and the bathroom upstairs). */
  floors: 1 | 2;
  /** A 1-car garage on the right of the house, with a short driveway. */
  garage: boolean;
  /** How many townspeople (no job, any look) move in, 0 to MAX_PEOPLE. 0: the house is the players' own. */
  people: number;
  /** How many of them are kids, 0 to `people`. */
  kids: number;
  car: CarChoice;
}
/** The form starts with these the first time; later with the player's last choices. */
export const DEFAULT_HOUSE_OPTIONS: HouseOptions = { floors: 1, garage: false, people: 0, kids: 0, car: "none", walls: "red_brick", roof: "slate", door: "red" };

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
    floors: o.floors === 2 ? 2 : 1,
    garage: o.garage === true,
    ...residents(people, o.kids),
    car: CAR_CHOICES.includes(o.car as CarChoice) ? (o.car as CarChoice) : DEFAULT_HOUSE_OPTIONS.car,
    ...houseColours(o),
  };
}

/**
 * Options from words, as `/scriptevent furn:build_kit house <x> <y> <z> <facing> garage people=3 kids=1 car=red`
 * and the GameTests write them: "garage", "floors=<1|2>", "people=<0-4>", "kids=<0-people>", "resident" (the same as people=1),
 * "car=<none|random|colour>", "walls=<WALL_COLOURS key>", "roof=<ROOF_COLOURS key>", "door=<DOOR_COLOURS key>". Words it doesn't know are left out.
 */
export function houseOptionsFromWords(words: string[]): HouseOptions {
  const options: HouseOptions = { ...DEFAULT_HOUSE_OPTIONS };
  let people: unknown = 0;
  let kids: unknown = 0;
  const colours: { walls?: string; roof?: string; door?: string } = {};
  for (const word of words.map((w) => w.toLowerCase())) {
    if (word === "garage") options.garage = true;
    else if (word === "floors=2") options.floors = 2;
    else if (word === "floors=1") options.floors = 1;
    else if (word === "resident") people = 1;
    else if (word.startsWith("people=")) people = Number(word.slice(7));
    else if (word.startsWith("kids=")) kids = Number(word.slice(5));
    else if (word.startsWith("walls=")) colours.walls = word.slice(6);
    else if (word.startsWith("roof=")) colours.roof = word.slice(5);
    else if (word.startsWith("door=")) colours.door = word.slice(5);
    else if (word.startsWith("car=") && CAR_CHOICES.includes(word.slice(4) as CarChoice)) options.car = word.slice(4) as CarChoice;
  }
  return { ...options, ...residents(people, kids), ...houseColours(colours) };
}

/**
 * The blueprint id the options build: "house", "house_garage" (the car, if any, in the garage) or "house_driveway"
 * (a car, no garage); with 2 floors "house_2", "house_2_garage", "house_2_driveway".
 */
export function houseVariantId(options: Pick<HouseOptions, "garage" | "car"> & { floors?: 1 | 2 }): string {
  const base = options.floors === 2 ? "house_2" : "house";
  return options.garage ? `${base}_garage` : options.car !== "none" ? `${base}_driveway` : base;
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
  /**
   * The garage door (Cooper City Building, 3 wide x 2 high, closed): "{" is its anchor (bottom middle, where a player
   * would place it), "}" its other 5 cells, which the anchor fills. Without Cooper City Building: an open doorway.
   */
  "{": { ...facing("furn:garage_door_white", "south"), fallback: block("minecraft:air") },
  "}": part("furn:garage_door_white", block("minecraft:air")),
};

/**
 * The House with columns added on its right (seen from the front) and rows added in front: `right[layer][row]` is
 * what goes after each of the house's rows, `front[layer]` the rows in front of the house (the house's own columns
 * left alone there). `changes` are single cells of the house that change ([col, row, layer] -> character).
 */
function houseWith(base: Blueprint, id: string, right: string[][], front: string[][], changes: [number, number, number, string][], parking: [number, number]): Blueprint {
  const cols = base.layers[0][0].length;
  // A taller house than the parts are written for (the 2-story one): its upper layers get nothing on the right.
  const wide = right[0][0].length;
  const layers = base.layers.map((layer, l) => {
    const rows = layer.map((row, r) => {
      let house = row;
      for (const [c, rr, ll, ch] of changes) if (rr === r && ll === l) house = house.slice(0, c) + ch + house.slice(c + 1);
      return house + (r < right[0].length ? (right[l]?.[r] ?? " ".repeat(wide)) : (front[l]?.[r - right[0].length] ?? " ".repeat(wide)));
    });
    // Every layer has as many rows in front as the longest: the missing ones are left alone (" "). The house's own rows
    // in front of its front wall (the porch lanterns) share them.
    const depth = Math.max(0, ...front.map((f) => f.length));
    for (let i = rows.length - right[0].length; i < depth; i++) rows.push(" ".repeat(cols) + (front[l]?.[i] ?? " ".repeat(wide)));
    return rows;
  });
  const used = new Set(layers.flat().join(""));
  const palette: Record<string, Entry> = {};
  for (const [ch, entry] of Object.entries({ ...base.palette, ...GARAGE_PALETTE })) if (used.has(ch)) palette[ch] = entry;
  return { ...base, id, variantOf: HOUSE.id, palette, layers, parking };
}

/**
 * The garage door: the 3 cells of each of its 2 layers in the front row (left to right, as seen from the front).
 * Cooper City Building's white garage door, closed: its anchor "{" in the middle of the bottom layer, "}" the rest
 * (GARAGE_PALETTE). A tap rolls it up and the car drives through.
 */
const GARAGE_DOOR: [lower: string, upper: string] = ["}{}", "}}}"];

/** The same string `n` times. */
const times = (n: number, s: string): string[] => Array.from({ length: n }, () => s);

/**
 * The House with a garage: 4 columns on the right (3 inside, the house's own right wall is the garage's left wall,
 * then the garage's right wall) and 3 rows of driveway in front of the garage door, as deep as the house. The door is
 * Cooper City Building's garage door, 3 wide and 2 high and closed (GARAGE_DOOR), with a white frame above it. Flat
 * shingled roof one layer above the walls; a window in its side wall and a lantern inside, half way back. The house's
 * windows on that side would look into the garage: they become wall. The car parks in the middle of the garage, nose
 * to the door.
 */
const garageOf = (base: Blueprint, id: string): Blueprint => {
  const cols = base.layers[0][0].length;
  // As deep as the house's walls (its front wall is the kit's row), without the porch lanterns' row in front.
  const rows = base.kit[1] + 1;
  const middle = Math.floor((rows - 1) / 2);
  const inside = (ch: string): string[] => ["####", ...times(rows - 2, ch), ""];
  const walls = (front: string, middleRow: string): string[] =>
    inside("...#").map((row, r) => (r === rows - 1 ? front : r === middle ? middleRow : row));
  const windows: [number, number, number, string][] = [];
  for (let l = 1; l <= 3; l++) for (let r = 1; r < rows - 1; r++) if (base.layers[l][r][cols - 1] === ">") windows.push([cols - 1, r, l, "#"]);
  return houseWith(
    base,
    id,
    [
      // 0: ground. The garage floor runs out under the door; the right wall stands on the house's foundation.
      ["####", ...times(rows - 1, "GGG#")],
      // 1, 2: walls, the garage door in the front row, a window half way back
      walls(`${GARAGE_DOOR[0]}#`, "...#"),
      walls(`${GARAGE_DOOR[1]}#`, "...)"),
      // 3: the top of the walls, the frame over the door, the lantern hanging from the roof
      walls("QQQ#", ".K.#"),
      // 4: the roof
      times(rows, "RRRR"),
    ],
    [
      // the driveway in front of the door, cleared two high for the car
      times(3, "VVV "),
      times(3, "... "),
      times(3, "... "),
    ],
    windows,
    [cols + 1, (rows - 1) / 2],
  );
};

/** The House with a driveway on its right, from the front of the house back along its side, for the car: 3 wide. */
const drivewayOf = (base: Blueprint, id: string): Blueprint => {
  // As deep as the house's walls (its front wall is the kit's row), without the porch lanterns' row in front.
  const rows = base.kit[1] + 1;
  return houseWith(
    base,
    id,
    [
      ["   ", ...times(rows - 1, "VVV")],
      ["   ", ...times(rows - 1, "...")],
      ["   ", ...times(rows - 1, "...")],
    ],
    [],
    [],
    [base.layers[0][0].length + 1, rows / 2],
  );
};

/** Blueprints that are a kit's building with options (their kit is `variantOf`), by id. Not kits of their own. */
export const HOUSE_GARAGE: Blueprint = garageOf(HOUSE, "house_garage");
export const HOUSE_DRIVEWAY: Blueprint = drivewayOf(HOUSE, "house_driveway");
/** The 2-story house (./house-two-story.ts) with the same garage or driveway: the garage stays one story, beside it. */
export const HOUSE_2_GARAGE: Blueprint = garageOf(HOUSE_TWO_STORY, "house_2_garage");
export const HOUSE_2_DRIVEWAY: Blueprint = drivewayOf(HOUSE_TWO_STORY, "house_2_driveway");
export { HOUSE_TWO_STORY };
export const HOUSE_VARIANTS: Record<string, Blueprint> = {
  house_garage: HOUSE_GARAGE,
  house_driveway: HOUSE_DRIVEWAY,
  house_2: HOUSE_TWO_STORY,
  house_2_garage: HOUSE_2_GARAGE,
  house_2_driveway: HOUSE_2_DRIVEWAY,
};

// ===== colours (2026-12-28): the walls, the roof and the front door =====
// A house's colours swap palette entries of its blueprint (never its layers, so the footprint, the map, the room
// check and the furniture stay the same): "#" the walls (the garage's too), "n" / "s" the roof's two slopes, "R" the
// garage's flat roof, "D" / "d" the front door. A painted house's blueprint id is the plain one plus a short code,
// `house_garage~wp.gt.s` (walls . roof . door; paintedId()), so its record, its build job and the Wrecking Ball
// all find the same blocks again (blueprintOf() in ../buildkits.ts paints it with paintedBlueprint()). The default
// colours (red brick, slate shingles, red door) keep the plain id: those houses are exactly as before.

/** One colour choice: its form label, its short code in a blueprint id (unique within its list), and its blocks. */
interface Colour<T> {
  label: string;
  code: string;
  blocks: T;
}
/** The walls: one block (with a stand-in without Cooper City Building). */
export const WALL_COLOURS = {
  red_brick: { label: "Red brick", code: "rb", blocks: { ...block("furn:brick_masonry"), fallback: block("minecraft:brick_block") } },
  white_brick: { label: "White brick", code: "wb", blocks: { ...block("furn:white_masonry"), fallback: block("minecraft:quartz_block") } },
  fieldstone: { label: "Fieldstone", code: "fs", blocks: { ...block("furn:stone_masonry"), fallback: block("minecraft:stone_bricks") } },
  oak_wood: { label: "Oak wood", code: "ow", blocks: block("minecraft:oak_planks") },
  spruce_wood: { label: "Dark wood (log cabin)", code: "sw", blocks: block("minecraft:spruce_planks") },
  white_painted: { label: "White painted", code: "wp", blocks: block("minecraft:white_concrete") },
  blue_painted: { label: "Blue painted", code: "bp", blocks: block("minecraft:light_blue_concrete") },
  yellow_painted: { label: "Yellow painted", code: "yp", blocks: block("minecraft:yellow_concrete") },
} satisfies Record<string, Colour<Entry>>;
export type WallColour = keyof typeof WALL_COLOURS;

/** The roof: the slope facing the back (`n`), the one facing the front (`s`) and the garage's flat roof (`R`). */
type Roof = (walls: WallColour) => { n: Entry; s: Entry; R: Entry };
/** Cooper City's shingled roof pieces, in the walls' own material where there is one (red brick otherwise). */
const shingles: Roof = (walls) => {
  const m = walls === "white_brick" ? "white" : walls === "fieldstone" ? "stone" : "brick";
  return {
    n: { ...facing(`furn:${m}_roof`, "north"), fallback: stairs("minecraft:brick_stairs", "south") },
    s: { ...facing(`furn:${m}_roof`, "south"), fallback: stairs("minecraft:brick_stairs", "north") },
    R: { ...block(`furn:${m}_roof_block`), fallback: block("minecraft:brick_block") },
  };
};
/** A roof of vanilla stairs, and their full block for the garage. */
const vanillaRoof = (stair: string, flat: string): Roof => () => ({
  n: { ...stairs(stair, "south") },
  s: { ...stairs(stair, "north") },
  R: block(flat),
});
export const ROOF_COLOURS = {
  slate: { label: "Slate shingles", code: "sl", blocks: shingles },
  grey_tiles: { label: "Grey tiles", code: "gt", blocks: vanillaRoof("minecraft:deepslate_tile_stairs", "minecraft:deepslate_tiles") },
  brown_wood: { label: "Brown wood", code: "bw", blocks: vanillaRoof("minecraft:dark_oak_stairs", "minecraft:dark_oak_planks") },
  red_clay: { label: "Red clay tiles", code: "rc", blocks: vanillaRoof("minecraft:brick_stairs", "minecraft:brick_block") },
} satisfies Record<string, Colour<Roof>>;
export type RoofColour = keyof typeof ROOF_COLOURS;

/** The front door: one of Cooper City Building's five (the block id after furn:front_door_). */
export const DOOR_COLOURS = {
  red: { label: "Red", code: "r", blocks: "red" },
  white: { label: "White", code: "w", blocks: "white" },
  sage: { label: "Sage green", code: "s", blocks: "sage" },
  oak: { label: "Oak", code: "o", blocks: "oak" },
  black: { label: "Black", code: "b", blocks: "black" },
} satisfies Record<string, Colour<string>>;
export type DoorColour = keyof typeof DOOR_COLOURS;

export interface HouseColours {
  walls: WallColour;
  roof: RoofColour;
  door: DoorColour;
}
/** Today's house: red brick, slate shingles, a red door. */
export const DEFAULT_COLOURS: HouseColours = { walls: "red_brick", roof: "slate", door: "red" };

const isKey = <T extends object>(list: T, key: unknown): key is keyof T => typeof key === "string" && Object.hasOwn(list, key);
/** Colours from anything: unknown parts are the defaults. */
export function houseColours(raw: { walls?: unknown; roof?: unknown; door?: unknown }): HouseColours {
  return {
    walls: isKey(WALL_COLOURS, raw.walls) ? raw.walls : DEFAULT_COLOURS.walls,
    roof: isKey(ROOF_COLOURS, raw.roof) ? raw.roof : DEFAULT_COLOURS.roof,
    door: isKey(DOOR_COLOURS, raw.door) ? raw.door : DEFAULT_COLOURS.door,
  };
}
const sameColours = (a: HouseColours, b: HouseColours): boolean => a.walls === b.walls && a.roof === b.roof && a.door === b.door;

/** The blueprint id of a house with these colours: the plain id for the default colours, `<id>~<walls>.<roof>.<door>` (codes) otherwise. */
export function paintedId(id: string, colours: HouseColours): string {
  if (sameColours(colours, DEFAULT_COLOURS)) return id;
  return `${id}~${WALL_COLOURS[colours.walls].code}.${ROOF_COLOURS[colours.roof].code}.${DOOR_COLOURS[colours.door].code}`;
}
const byCode = <T extends Record<string, { code: string }>>(list: T, code: string | undefined): keyof T | undefined =>
  (Object.keys(list) as (keyof T)[]).find((k) => list[k].code === code);
/** A painted id taken apart: the plain id and the colours. Undefined when the code is wrong. A plain id has the default colours. */
export function parsePaintedId(id: string): { id: string; colours: HouseColours } | undefined {
  const at = id.indexOf("~");
  if (at < 0) return { id, colours: { ...DEFAULT_COLOURS } };
  const [w, r, d, ...more] = id.slice(at + 1).split(".");
  const walls = byCode(WALL_COLOURS, w), roof = byCode(ROOF_COLOURS, r), door = byCode(DOOR_COLOURS, d);
  if (!walls || !roof || !door || more.length > 0) return undefined;
  const colours = { walls, roof, door };
  // Exactly one way to write each house: the default colours are never written as a code.
  return sameColours(colours, DEFAULT_COLOURS) ? undefined : { id: id.slice(0, at), colours };
}

/** The house blueprint `bp` (the House or one of HOUSE_VARIANTS) in these colours, with its painted id. */
export function paintedBlueprint(bp: Blueprint, colours: HouseColours): Blueprint {
  const id = paintedId(bp.id, colours);
  if (id === bp.id) return bp;
  const roof = ROOF_COLOURS[colours.roof].blocks(colours.walls);
  const door = DOOR_COLOURS[colours.door].blocks;
  const swaps: Record<string, Entry> = {
    "#": WALL_COLOURS[colours.walls].blocks,
    n: roof.n,
    s: roof.s,
    R: roof.R,
    D: facing(`furn:front_door_${door}`, "south"),
    d: part(`furn:front_door_${door}`),
  };
  const palette = { ...bp.palette };
  for (const [ch, entry] of Object.entries(swaps)) if (ch in palette) palette[ch] = entry;
  // Its kit is still the House Kit.
  return { ...bp, id, variantOf: bp.variantOf ?? bp.id, palette };
}
