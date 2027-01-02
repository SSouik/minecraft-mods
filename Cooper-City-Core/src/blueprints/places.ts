// The places of Cooper City for the townspeople's day (../daily.ts): what kind of place a recorded kit building is,
// where its front door is and where a visitor stands inside. Also the day parts and the pick of a place to visit.
// Pure maths, no game imports: Node tests it (tools/test/cooper-city-daily.test.mjs).
import { FRONT, cellOffset, offsetCell, sizeOf, type Blueprint, type Cardinal } from "./types.js";
import { kindOf } from "./layout.js";
import { recordOptions, type BuildingRecord } from "./records.js";

/** What a place is to the townspeople. Businesses are where they like to go; a home is somebody's own. */
export type PlaceKind = "home" | "coffee_shop" | "grocery" | "bank" | "police" | "fire" | "mail" | "gas" | "farm" | "other";
/** The places people like to go to (the plan: coffee shop, grocery, bank, mail). */
export const BUSINESSES: PlaceKind[] = ["coffee_shop", "grocery", "bank", "mail"];

/** Blueprint id -> kind (the Hotel is "other": a place to stroll to). */
const KINDS: Record<string, PlaceKind> = {
  house: "home",
  coffee_shop: "coffee_shop",
  grocery_store: "grocery",
  bank: "bank",
  police_station: "police",
  fire_station: "fire",
  mail_office: "mail",
  gas_station: "gas",
  farm: "farm",
  animal_farm: "farm",
};

export function placeKindOf(blueprintId: string): PlaceKind {
  if (KINDS[blueprintId]) return KINDS[blueprintId];
  if (blueprintId.startsWith("house")) return "home";
  return "other";
}

type Position = { x: number; y: number; z: number };

/** A recorded building as a place, all in world blocks (whole numbers; the block the feet are in). */
export interface Place {
  /** "<dimension> x y z" of the kit: the same key townspeople.ts gives a building (furn:building, furn:home). */
  key: string;
  kind: PlaceKind;
  blueprint: string;
  dimension: string;
  /** The front door's block (where the kit stood). */
  door: Position;
  /** The block just outside the door, and just inside it. */
  outside: Position;
  inside: Position;
  /** Where visitors stand (Blueprint.visits), or [inside] when the blueprint has none. */
  visits: Position[];
  /** Where its townsperson works or, for a house, lives (Blueprint.worker.spot). */
  worker: Position;
  /** The way its front faces (the record's). */
  facing: Cardinal;
  /**
   * A house's own townspeople (the House Kit's "people"; 1 for a house built before the options, 0 when the players
   * chose to live there themselves); 0 for every other building.
   */
  residents: number;
}

/** The key of a building, as townspeople.ts writes it. */
export const placeKey = (dimension: string, at: Position): string => `${dimension} ${at.x} ${at.y} ${at.z}`;

const add = (a: Position, b: Position): Position => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

/** The place of a recorded building whose blueprint is `bp`. */
export function townPlaceOf(bp: Blueprint, r: BuildingRecord): Place {
  const origin = { x: r.x, y: r.y, z: r.z };
  const f: Cardinal = r.f;
  const front = { x: FRONT[f].x, y: 0, z: FRONT[f].z };
  const inside = add(origin, { x: -front.x, y: 0, z: -front.z });
  const at = (cell: [number, number, number]): Position => add(origin, cellOffset(bp, cell, f));
  return {
    key: placeKey(r.d, origin),
    kind: placeKindOf(bp.id),
    blueprint: bp.id,
    dimension: r.d,
    door: origin,
    outside: add(origin, front),
    inside,
    visits: bp.visits && bp.visits.length > 0 ? bp.visits.map(at) : [inside],
    worker: at(bp.worker.spot),
    facing: f,
    residents: placeKindOf(bp.id) === "home" ? (recordOptions(r)?.people ?? 1) : 0,
  };
}

/** A key back as dimension and position (undefined for anything else). */
export function parseKey(key: unknown): { dimension: string; at: Position } | undefined {
  if (typeof key !== "string") return undefined;
  const parts = key.trim().split(/\s+/);
  if (parts.length !== 4) return undefined;
  const [d, ...xyz] = parts;
  const n = xyz.map(Number);
  if (!d || !n.every((v) => Number.isInteger(v))) return undefined;
  return { dimension: d, at: { x: n[0]!, y: n[1]!, z: n[2]! } };
}

// ===== the day =====
/** Parts of a Minecraft day, by time of day (0 = sunrise, 6000 = noon, 12000 = sunset, 18000 = midnight). */
export type DayPart = "morning" | "day" | "evening" | "night";
export interface DayEdges {
  /** Morning ends (workers are at work), the day ends, the evening ends (night). */
  dayStarts: number;
  eveningStarts: number;
  nightStarts: number;
}
export function dayPartOf(timeOfDay: number, edges: DayEdges): DayPart {
  const t = ((Math.floor(timeOfDay) % 24000) + 24000) % 24000;
  if (t < edges.dayStarts) return "morning";
  if (t < edges.eveningStarts) return "day";
  if (t < edges.nightStarts) return "evening";
  return "night";
}

// ===== picking a place =====
export interface PickWeights {
  business: number;
  other: number;
}
/**
 * A place to visit for somebody at `from` (same dimension), or undefined. Homes are never visited (somebody else's
 * house), nor the place `except` (where they are now). Only places within `maxDistance` blocks (flat) of `from` count.
 * Businesses weigh `weights.business`, everything else `weights.other`. `roll` is a number in [0, 1).
 */
export function pickPlace(places: Place[], from: Position, dimension: string, maxDistance: number, weights: PickWeights, roll: number, except?: string): Place | undefined {
  const near = places.filter((p) => p.dimension === dimension && p.kind !== "home" && p.key !== except && Math.hypot(p.door.x - from.x, p.door.z - from.z) <= maxDistance);
  const weightOf = (p: Place): number => (BUSINESSES.includes(p.kind) ? weights.business : weights.other);
  const total = near.reduce((sum, p) => sum + weightOf(p), 0);
  if (total <= 0) return undefined;
  let left = Math.min(Math.max(roll, 0), 0.999999) * total;
  for (const p of near) {
    left -= weightOf(p);
    if (left < 0) return p;
  }
  return near[near.length - 1];
}

/** Where at a place somebody stands: a visit spot, picked by `roll` in [0, 1), avoiding `taken` ones while it can. */
export function visitSpot(place: Place, roll: number, taken: (at: Position) => boolean = () => false): Position {
  const free = place.visits.filter((v) => !taken(v));
  const from = free.length > 0 ? free : place.visits;
  return from[Math.min(from.length - 1, Math.floor(Math.max(roll, 0) * from.length))]!;
}

/**
 * Is a block position (where somebody's feet are) inside a place's building: on its floor, within its walls (a column
 * the layout calls floor, behind the front wall; the doorway and a porch don't count). A farm is its whole footprint (its fields, pens and yard):
 * farmers work all over it. `bp` is the place's blueprint.
 */
export function isInside(place: Place, bp: Blueprint, at: Position): boolean {
  const [col, row] = offsetCell(bp, { x: Math.floor(at.x) - place.door.x, y: 0, z: Math.floor(at.z) - place.door.z }, place.facing);
  const [cols, rows] = sizeOf(bp);
  if (col < 0 || row < 0 || col >= cols || row >= rows) return false;
  if (Math.abs(Math.floor(at.y) - place.door.y) > 3) return false;
  if (place.kind === "farm") return true;
  // In front of the front wall (the door's row) is out: a porch or a pavement, even under a roof.
  if (row >= bp.kit[1]) return false;
  return kindOf(bp, col, row) === "floor";
}

/** At most this many townspeople live in one house: its own and the kit workers who moved in (the House Kit's people slider goes up to 4). */
export const HOUSE_CAPACITY = 4;

/**
 * A free house for a kit worker who has none (../daily.ts): the nearest House Kit house in its dimension within
 * `maxDistance` of its work spot (flat, to the house's door) with room left: its own townspeople and the workers who
 * moved in already (`movers`, house key -> their ids) fewer than HOUSE_CAPACITY. Never a house the players kept for
 * themselves (no townspeople of its own). Undefined: none.
 */
export function pickHouse(places: Place[], movers: Readonly<Record<string, readonly string[]>>, work: Position, dimension: string, maxDistance: number): Place | undefined {
  const far = (p: Place): number => Math.hypot(p.door.x - work.x, p.door.z - work.z);
  return places
    .filter((p) => p.kind === "home" && p.dimension === dimension && p.residents > 0 && p.residents + (movers[p.key]?.length ?? 0) < HOUSE_CAPACITY && far(p) <= maxDistance)
    .sort((a, b) => far(a) - far(b))[0];
}
