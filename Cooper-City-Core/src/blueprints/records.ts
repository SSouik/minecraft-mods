// The record of the buildings the build kits have finished (Cooper City Town), and where each one's blocks are.
// The Wrecking Ball (../wrecker.ts) only takes down a building that is in this record, and only its own cells.
// Also here: where a recorded building's animal pens are (pensOf). Pure maths and text, no game imports: Node tests it (tools/test/cooper-city-records.test.mjs). ../buildkits.ts
// keeps the list in the world dynamic property furn:built_buildings.
import { CAR_COLOURS, DEFAULT_COLOURS, parsePaintedId, residents, type CarColour, type HouseColours } from "./house-options.js";
import { CLOCKWISE, KEEP, cellOffset, charAt, offsetCell, sizeOf, type Blueprint, type Cardinal, type Cell } from "./types.js";

/** One finished building, kept short (it is saved as text): b = blueprint id, d = dimension id, x y z = where the kit
 *  stood (the `kit` of the furn:kit_built event), f = the way its front faces. */
export interface BuildingRecord {
  b: string;
  d: string;
  x: number;
  y: number;
  z: number;
  f: Cardinal;
  /** The options it was built with (the House Kit's: see recordOptions()); absent for every other building and a
   *  house built without choosing. Kept short: g = garage, p = how many people moved in, k = how many of them are kids, s = who they are
   *  (HouseOptions.genders: "mwb"; absent in houses from before 2027-01-01), c = the car's colour (r = 1 is from before the people count: one person). */
  o?: { g?: 1; p?: number; k?: number; s?: string; c?: CarColour };
}

/**
 * What a recorded house was built with: a garage, how many people live there (and how many of them are kids), a car
 * (its colour, or null), and its colours (walls, roof, front door). Undefined: built without options.
 */
export interface BuiltOptions extends HouseColours {
  /** 1 or 2 (the 2-story house: its blueprint id starts with house_2). */
  floors: 1 | 2;
  garage: boolean;
  people: number;
  kids: number;
  /** HouseOptions.genders; ? where nobody chose (a house from before 2027-01-01). */
  genders: string;
  car: CarColour | null;
}
export function recordOptions(r: BuildingRecord): BuiltOptions | undefined {
  // The colours are in the blueprint id (house-options.ts: paintedId()).
  const colours = parsePaintedId(r.b)?.colours ?? { ...DEFAULT_COLOURS };
  return r.o ? { floors: r.b.startsWith("house_2") ? 2 : 1, garage: r.o.g === 1, ...residents(r.o.p ?? 0, r.o.k ?? 0, r.o.s), car: r.o.c ?? null, ...colours } : undefined;
}
/** The short form of BuiltOptions, for BuildingRecord.o. */
export function shortOptions(o: BuiltOptions): NonNullable<BuildingRecord["o"]> {
  const { people, kids, genders } = residents(o.people, o.kids, o.genders);
  return { ...(o.garage ? { g: 1 as const } : {}), ...(people ? { p: people } : {}), ...(kids ? { k: kids } : {}), ...(/[mwbg]/.test(genders) ? { s: genders } : {}), ...(o.car ? { c: o.car } : {}) };
}
/** BuildingRecord.o from saved data: only the parts that make sense (an old r = 1 is one person). */
function cleanOptions(raw: unknown): BuildingRecord["o"] {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { g, p, k, s, r, c } = raw as Record<string, unknown>;
  const { people, kids, genders } = residents(p === undefined && r === 1 ? 1 : p, k, s);
  return { ...(g === 1 ? { g: 1 as const } : {}), ...(people ? { p: people } : {}), ...(kids ? { k: kids } : {}), ...(/[mwbg]/.test(genders) ? { s: genders } : {}), ...(CAR_COLOURS.includes(c as CarColour) ? { c: c as CarColour } : {}) };
}

/**
 * Buildings remembered at most; the oldest are forgotten first (they stay standing, the Wrecking Ball just no longer
 * knows them). A world dynamic property holds a string of at most 32767 characters and a record is about 90
 * ("grocery_store" in the overworld, far from the middle of the world), so 300 of them are about 27000. MAX_RECORD_CHARS
 * is checked too, whatever the ids and positions are.
 */
export const MAX_RECORDS = 300;
export const MAX_RECORD_CHARS = 30000;

type Position = { x: number; y: number; z: number };
/** The blueprint of an id, undefined for one that doesn't exist (any more). */
type Lookup = (id: string) => Blueprint | undefined;

const sameSpot = (r: BuildingRecord, dimension: string, at: Position): boolean => r.d === dimension && r.x === at.x && r.y === at.y && r.z === at.z;

/** The list as the text that is saved. */
export function serializeRecords(records: BuildingRecord[]): string {
  return JSON.stringify(records.map(({ b, d, x, y, z, f, o }) => (o ? { b, d, x, y, z, f, o } : { b, d, x, y, z, f })));
}

/** The oldest records dropped until the list is within MAX_RECORDS and its text within MAX_RECORD_CHARS. */
function capped(records: BuildingRecord[]): BuildingRecord[] {
  let out = records.length > MAX_RECORDS ? records.slice(records.length - MAX_RECORDS) : records;
  while (out.length > 0 && serializeRecords(out).length > MAX_RECORD_CHARS) out = out.slice(Math.max(1, Math.ceil(out.length / 20)));
  return out;
}

/**
 * The saved text back as a list. Anything that isn't a sound record is left out: text that isn't JSON, entries with
 * a part missing or of the wrong kind, blueprints `blueprintOf` doesn't know. Two records for one place: the later one counts.
 */
export function parseRecords(raw: unknown, blueprintOf: Lookup): BuildingRecord[] {
  let data: unknown;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : undefined;
  } catch {
    data = undefined;
  }
  let out: BuildingRecord[] = [];
  for (const e of Array.isArray(data) ? (data as unknown[]) : []) {
    if (typeof e !== "object" || e === null) continue;
    const { b, d, x, y, z, f, o } = e as Record<string, unknown>;
    if (typeof b !== "string" || typeof d !== "string" || d.length === 0 || !blueprintOf(b)) continue;
    if (![x, y, z].every((n) => typeof n === "number" && Number.isInteger(n))) continue;
    if (!CLOCKWISE.includes(f as Cardinal)) continue;
    const options = cleanOptions(o);
    out = addRecord(out, { b, d, x: x as number, y: y as number, z: z as number, f: f as Cardinal, ...(options ? { o: options } : {}) });
  }
  return out;
}

/** The list with `record` at its end (the newest); a record for the same place is replaced. The oldest go when it is full. */
export function addRecord(records: BuildingRecord[], record: BuildingRecord): BuildingRecord[] {
  return capped([...records.filter((r) => !sameSpot(r, record.d, record)), { b: record.b, d: record.d, x: record.x, y: record.y, z: record.z, f: record.f, ...(record.o ? { o: { ...record.o } } : {}) }]);
}

/** The list without the building whose kit stood at `kit`. */
export function removeRecord(records: BuildingRecord[], dimension: string, kit: Position): BuildingRecord[] {
  return records.filter((r) => !sameSpot(r, dimension, kit));
}

/** The building whose kit stood exactly at `kit`. */
export function findRecord(records: BuildingRecord[], dimension: string, kit: Position): BuildingRecord | undefined {
  return records.find((r) => sameSpot(r, dimension, kit));
}

/** A pen is its floor and this many blocks up: the room the animals are in. */
export const PEN_HEIGHT = 2;

/**
 * An animal pen of a building, in the world. `id` is the pen's name ("cows", "sheep", "pigs", "chickens"), `type` the
 * animal that lives there and `count` how many the kit brought. `min` and `max` are whole block coordinates, both
 * inclusive: the box is the pen's open floor (fences and gates are just outside it, the chickens' coop is inside)
 * from the block the animals stand in (`min.y`, the kit's own level) to the block above it (`max.y` = `min.y` + 1).
 * An animal whose feet are in a block of that box is in the pen.
 */
export interface PenBox {
  id: string;
  type: string;
  count: number;
  min: Position;
  max: Position;
}

/**
 * The pens (Blueprint.animals) of a building whose kit stood at `origin` and whose front faces `facing`: each pen's
 * floor box turned with the building, PEN_HEIGHT blocks high. Empty for a building without animals. The same boxes
 * are in the furn:kit_built event (`pens`); for a building of the record:
 * pensOf(blueprint of record.b, { x: record.x, y: record.y, z: record.z }, record.f).
 */
export function pensOf(bp: Blueprint, origin: Position, facing: Cardinal): PenBox[] {
  return (bp.animals ?? []).map((pen) => {
    const a = cellOffset(bp, pen.from, facing);
    const b = cellOffset(bp, pen.to, facing);
    return {
      id: pen.pen,
      type: pen.type,
      count: pen.count,
      min: { x: origin.x + Math.min(a.x, b.x), y: origin.y + Math.min(a.y, b.y), z: origin.z + Math.min(a.z, b.z) },
      max: { x: origin.x + Math.max(a.x, b.x), y: origin.y + Math.max(a.y, b.y) + PEN_HEIGHT - 1, z: origin.z + Math.max(a.z, b.z) },
    };
  });
}

/** A parked vehicle (Blueprint.vehicles) in the world: where its middle is (on the ground of its cell) and its yaw. */
export interface ParkedVehicle {
  type: string;
  location: Position;
  facing: Cardinal;
  /** Degrees, as the game's rotation y: south 0, west 90, north 180, east -90. */
  yaw: number;
}
const YAW: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };

/** The vehicles of a building whose kit stood at `origin` and whose front faces `facing` ([] for most buildings). */
export function vehiclesOf(bp: Blueprint, origin: Position, facing: Cardinal): ParkedVehicle[] {
  const turns = (CLOCKWISE.indexOf(facing) - CLOCKWISE.indexOf("south") + 4) % 4;
  return (bp.vehicles ?? []).map((v) => {
    const o = cellOffset(bp, v.at, facing);
    const to = CLOCKWISE[(CLOCKWISE.indexOf(v.facing) + turns) % 4];
    return { type: v.type, location: { x: origin.x + o.x + 0.5, y: origin.y + o.y, z: origin.z + o.z + 0.5 }, facing: to, yaw: YAW[to] };
  });
}

/** A block of a building: where it is in the world and which cell of the blueprint it is. */
export interface FootprintCell extends Position {
  cell: Cell;
  /** The blueprint's character there: a palette entry or "." (air). Never " ". */
  ch: string;
}

/**
 * Every block that belongs to a building whose kit stood at `origin`: each cell of the blueprint that isn't " "
 * (left alone), in every layer, where the builder put it (the same maths: cellOffset). Rooms and yards ("." cells)
 * belong to the building; what the blueprint leaves alone doesn't.
 */
export function footprintCells(bp: Blueprint, origin: Position, facing: Cardinal): FootprintCell[] {
  const [cols, rows, layers] = sizeOf(bp);
  const cells: FootprintCell[] = [];
  for (let layer = 0; layer < layers; layer++)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const ch = charAt(bp, col, row, layer);
        if (ch === KEEP) continue;
        const o = cellOffset(bp, [col, row, layer], facing);
        cells.push({ x: origin.x + o.x, y: origin.y + o.y, z: origin.z + o.z, cell: [col, row, layer], ch });
      }
  return cells;
}

/** Is the block at `at` one of footprintCells(bp, origin, facing)? Worked out backwards (offsetCell), without the list. */
export function inFootprint(bp: Blueprint, origin: Position, facing: Cardinal, at: Position): boolean {
  const [col, row, layer] = offsetCell(bp, { x: at.x - origin.x, y: at.y - origin.y, z: at.z - origin.z }, facing);
  return charAt(bp, col, row, layer) !== KEEP;
}

/** Every recorded building that the block at `at` belongs to, the newest first. */
export function recordsAt(records: BuildingRecord[], dimension: string, at: Position, blueprintOf: Lookup): BuildingRecord[] {
  const found: BuildingRecord[] = [];
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    if (r.d !== dimension) continue;
    const bp = blueprintOf(r.b);
    if (bp && inFootprint(bp, r, r.f, at)) found.push(r);
  }
  return found;
}

/**
 * The recorded building that the block at `at` belongs to. When two buildings share a block (a house built in the
 * yard of a farm), the newer one has it.
 */
export function recordAt(records: BuildingRecord[], dimension: string, at: Position, blueprintOf: Lookup): BuildingRecord | undefined {
  return recordsAt(records, dimension, at, blueprintOf)[0];
}
