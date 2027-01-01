// Build kit blueprints (Cooper City Town): the data format and the pure maths around it.
// Nothing here imports the game, so Node can load the compiled file too (tools/test/cooper-city-blueprints.test.mjs,
// tools/blueprint-preview.mjs). The builder that turns a blueprint into blocks is ../buildkits.ts.

export type Cardinal = "north" | "east" | "south" | "west";
export type StateValue = string | number | boolean;

/** A block and its states, written for a building that FACES SOUTH (its front door towards +z, the bottom of the layer maps). */
export interface Spec {
  id: string;
  states?: Record<string, StateValue>;
}

/** A palette entry. */
export interface Entry extends Spec {
  /** Placed instead when `id` isn't in the world (its Cooper City room add-on is off). None = the cell stays empty. */
  fallback?: Spec;
  /**
   * This cell belongs to a multi-block piece whose anchor is another cell (the top of a fridge or door, the right half
   * of a wide window): the anchor fills it, the builder leaves it alone. `id` is what must be there afterwards.
   * Only when `id` isn't in the world does the builder place `fallback` here.
   */
  part?: boolean;
}

/** Who works in the building: a job of Cooper City Life's townspeople (JOBS in ../townspeople.ts). */
export type WorkerJob = "none" | "farmer" | "barista" | "grocer" | "banker" | "police" | "firefighter" | "mail_carrier" | "attendant" | "receptionist";

/** [column, row, layer] in the layer maps: column 0 = the left as you look at the front, row 0 = the back, layer 0 = the ground. */
export type Cell = [col: number, row: number, layer: number];

/**
 * A vehicle parked at a building when it is finished (see Blueprint.vehicles): a Cooper City Cars entity, `at` = the
 * cell under its middle ([column, row, layer]; halves are fine: 10.5 is the line between columns 10 and 11), its
 * nose towards `facing` (for a building facing south, like the palette).
 */
export interface Vehicle {
  type: string;
  at: [col: number, row: number, layer: number];
  facing: Cardinal;
}

/** A pen of a farm and the animals that live in it (see Blueprint.animals). `pen` is its name: "pigs", "cows", ... */
export interface Pen {
  pen: string;
  type: string;
  count: number;
  from: Cell;
  to: Cell;
}

export interface Blueprint {
  /** The kit block is furn:kit_<id>. */
  id: string;
  /** Name in chat ("Building the House!"). */
  name: string;
  /** Where the kit block stands: the building grows around it. Front row, one layer above the ground layer. */
  kit: Cell;
  /** Fills gaps under the ground layer on slopes. */
  foundation: Spec;
  /** The hook for Cooper City Life: the job of the townsperson who will work here, and where they stand. */
  worker: { job: WorkerJob; spot: Cell };
  /**
   * Animals that move in when the building is finished: `count` of `type` inside the pen, a box of cells from
   * `from` to `to` (inclusive; the layer the animals stand in, usually layer 1). The box is the pen's open floor,
   * fenced all around; the builder only tops a pen up to `count`, so the animals are never doubled.
   */
  animals?: Pen[];
  /**
   * The delivery crate of a shop (Cooper City Life's farmers bring their crops to the grocery store's, ../farmer.ts):
   * `at` is a container block of the building (a barrel), `from` the free cell next to it where the one delivering stands.
   */
  crate?: { at: Cell; from: Cell };
  /**
   * A building with options made from a kit's building (the House with a garage, ./house-options.ts): the id of that
   * kit's blueprint. Its kit is furn:kit_<variantOf>: the Wrecking Ball gives that one back. Not a kit of its own.
   */
  variantOf?: string;
  /** Where a car parks (the House's options): [column, row] of the middle of the car, halves allowed; it faces the front. */
  parking?: [col: number, row: number];
  /**
   * Vehicles parked there when the building is finished (the police car at the Police Station). Only when their
   * add-on (Cooper City Cars) is on; one that is already there (in VEHICLE_REACH blocks) isn't parked again, and the
   * Wrecking Ball leaves them where they are, like a farm's animals.
   */
  vehicles?: Vehicle[];
  /**
   * Where visitors stand inside (Cooper City Life's townspeople on an outing, ../daily.ts): cells in the layer the
   * feet are in, usually layer 1, on air above a floor. Optional: without it a visitor stands just inside the front door.
   */
  visits?: Cell[];
  /**
   * A staircase up to another floor (the House Kit's 2-story house): `bottom` is the cell you stand in before the first
   * step, `top` the cell of the landing at the top (both the cell your feet are in). The tests walk it.
   */
  stairs?: { bottom: Cell; top: Cell };
  /** One character = one block. "." (air: the cell is cleared) and " " (left alone) are built in. */
  palette: Record<string, Entry>;
  /**
   * layers[layer][row] is a string with one character per column. Layer 0 replaces the ground the kit stands on,
   * layer 1 is the kit's level. Rows run from the back (first) to the front (last), like a map with the
   * player standing below it.
   */
  layers: string[][];
}

export const AIR = ".";
export const KEEP = " ";

// ===== writing palettes =====
/** A block that doesn't turn. */
export const block = (id: string, states?: Record<string, StateValue>): Entry => (states ? { id, states } : { id });
/** A block that faces a way (minecraft:cardinal_direction); the way is for a building facing south. */
export const facing = (id: string, dir: Cardinal, states: Record<string, StateValue> = {}): Entry => ({ id, states: { ...states, "minecraft:cardinal_direction": dir } });
/** The same entry with a vanilla stand-in for worlds without that Cooper City add-on. */
export const or = (entry: Entry, fallback: Spec): Entry => ({ ...entry, fallback });
/** A cell filled by a multi-block piece's anchor (see Entry.part). */
export const part = (id: string, fallback?: Spec): Entry => (fallback ? { id, part: true, fallback } : { id, part: true });
/** Vanilla stairs whose high side is towards `high` (weirdo_direction), for a building facing south. */
export const stairs = (id: string, high: Cardinal): Spec => ({ id, states: { weirdo_direction: WEIRDO.indexOf(high) } });

// ===== turning =====
/** Clockwise seen from above. */
export const CLOCKWISE: Cardinal[] = ["north", "east", "south", "west"];
/** weirdo_direction of vanilla stairs: the index is the state value, the name is the high side. */
export const WEIRDO: Cardinal[] = ["east", "west", "south", "north"];
/** facing_direction of barrels, furnaces and so on: 0 down, 1 up, then these. */
const FACING_DIRECTION: Record<number, Cardinal> = { 2: "north", 3: "south", 4: "west", 5: "east" };
/** Block states that point somewhere but that rotateStates() doesn't know: a blueprint must not use them. */
export const UNSUPPORTED_STATES = ["direction", "torch_facing_direction", "ground_sign_direction", "minecraft:facing_direction", "minecraft:block_face", "lever_direction", "rail_direction", "vine_direction_bits", "coral_direction", "portal_axis"];

/** Quarter turns clockwise that take a building facing south to one facing `to`. */
export function quarterTurns(to: Cardinal): number {
  return (CLOCKWISE.indexOf(to) - CLOCKWISE.indexOf("south") + 4) % 4;
}

/** Where `dir` (for a building facing south) points once the building faces `to`. */
export function rotateCardinal(dir: Cardinal, to: Cardinal): Cardinal {
  return CLOCKWISE[(CLOCKWISE.indexOf(dir) + quarterTurns(to)) % 4];
}

/** The states of a block of a building that faces `to` (blueprints are written facing south). */
export function rotateStates(states: Record<string, StateValue> | undefined, to: Cardinal): Record<string, StateValue> | undefined {
  if (!states) return undefined;
  const out: Record<string, StateValue> = {};
  for (const [key, value] of Object.entries(states)) {
    if (key === "minecraft:cardinal_direction" && typeof value === "string" && CLOCKWISE.includes(value as Cardinal)) out[key] = rotateCardinal(value as Cardinal, to);
    else if (key === "weirdo_direction" && typeof value === "number" && WEIRDO[value]) out[key] = WEIRDO.indexOf(rotateCardinal(WEIRDO[value], to));
    else if (key === "facing_direction" && typeof value === "number" && FACING_DIRECTION[value]) {
      const turned = rotateCardinal(FACING_DIRECTION[value], to);
      out[key] = Number(Object.keys(FACING_DIRECTION).find((k) => FACING_DIRECTION[Number(k)] === turned));
    } else if (key === "pillar_axis" && (value === "x" || value === "z")) out[key] = quarterTurns(to) % 2 === 1 ? (value === "x" ? "z" : "x") : value;
    else out[key] = value;
  }
  return out;
}

// ===== where cells are =====
/** Unit step towards the front of something facing this way. */
export const FRONT: Record<Cardinal, { x: number; z: number }> = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  west: { x: -1, z: 0 },
  east: { x: 1, z: 0 },
};

/** [columns, rows, layers]. */
export function sizeOf(bp: Blueprint): [number, number, number] {
  return [bp.layers[0][0].length, bp.layers[0].length, bp.layers.length];
}

/** The palette character of a cell (" " outside the blueprint). */
export function charAt(bp: Blueprint, col: number, row: number, layer: number): string {
  return bp.layers[layer]?.[row]?.[col] ?? KEEP;
}

/** Blocks from the kit to a cell, for a building whose front faces `to` (columns run to the right of someone looking at the front). */
export function cellOffset(bp: Blueprint, cell: Cell, to: Cardinal): { x: number; y: number; z: number } {
  const f = FRONT[to];
  const right = { x: f.z, z: -f.x };
  const dc = cell[0] - bp.kit[0];
  const dr = cell[1] - bp.kit[1]; // positive = towards the front
  return { x: right.x * dc + f.x * dr + 0, y: cell[2] - bp.kit[2], z: right.z * dc + f.z * dr + 0 }; // + 0: never -0
}

/** Where a cell is in the world for a building whose kit stood at `kit` and whose front faces `to`: the builder's own transform. */
export function placeOf(bp: Blueprint, kit: { x: number; y: number; z: number }, to: Cardinal, cell: Cell): { x: number; y: number; z: number } {
  const o = cellOffset(bp, cell, to);
  return { x: kit.x + o.x, y: kit.y + o.y, z: kit.z + o.z };
}

/** The cell at an offset (in blocks, whole numbers) from the kit: the reverse of cellOffset(). */
export function offsetCell(bp: Blueprint, offset: { x: number; y: number; z: number }, to: Cardinal): Cell {
  const f = FRONT[to];
  const right = { x: f.z, z: -f.x };
  return [bp.kit[0] + right.x * offset.x + right.z * offset.z + 0, bp.kit[1] + f.x * offset.x + f.z * offset.z + 0, bp.kit[2] + offset.y];
}
