// The pens of an animal farm, as plain data: no game imports, so the tool tests (tools/test/cooper-city-rancher.test.mjs)
// can load the compiled file. rancher.ts works the animals in them; townspeople.ts stores them on the farmer.

/** The animals a farmer looks after. */
export const KINDS = ["minecraft:pig", "minecraft:cow", "minecraft:chicken", "minecraft:sheep"] as const;
export type Kind = (typeof KINDS)[number];

interface Point {
  x: number;
  y: number;
  z: number;
}
/** One fenced pen: the blocks animals stand in (inclusive block box, world coordinates). */
export interface Pen {
  id: string;
  /** The animal the pen is for; a pen without one (unknown id) is worked for every kind. */
  animal?: Kind;
  min: Point;
  max: Point;
}

/** At most this many pens per farm are kept (the workplace is stored on the farmer). */
const MAX_PENS = 16;

const isPoint = (v: unknown): v is Point => typeof v === "object" && v !== null && (["x", "y", "z"] as const).every((k) => Number.isFinite((v as Record<string, unknown>)[k]));

/** "minecraft:pig" from "minecraft:pig", "pig", "pigs" or a pen id like "pig_pen"; undefined when it names none of the four. */
export function kindOf(name: unknown): Kind | undefined {
  if (typeof name !== "string") return undefined;
  const lower = name.toLowerCase();
  return KINDS.find((kind) => lower.includes(kind.slice("minecraft:".length)));
}

/**
 * The `pens` field of a furn:kit_built message, as the Animal Farm kit sends it (Core's blueprints/records.ts
 * `pensOf()`: `PenBox` `{ id, type, count, min: {x,y,z}, max: {x,y,z} }`, an inclusive block box in world
 * coordinates per pen, floor up to PEN_HEIGHT). Tolerant: anything that isn't a pen is dropped, corners may come in
 * any order, the animal comes from `type` (or an older `animal`), else from the id ("pig_pen"). `count` (how many the
 * kit put there) isn't needed: the limit is MAX_PER_KIND in rancher.ts.
 */
export function parsePens(raw: unknown): Pen[] {
  if (!Array.isArray(raw)) return [];
  const pens: Pen[] = [];
  for (const entry of raw as unknown[]) {
    if (typeof entry !== "object" || entry === null) continue;
    const { id, type, animal, min, max } = entry as Record<string, unknown>;
    if (!isPoint(min) || !isPoint(max)) continue;
    const lo = (k: keyof Point): number => Math.floor(Math.min(min[k], max[k]));
    const hi = (k: keyof Point): number => Math.floor(Math.max(min[k], max[k]));
    const name = typeof id === "string" && id !== "" ? id : `pen${pens.length + 1}`;
    const kind = kindOf(type) ?? kindOf(animal) ?? kindOf(name);
    pens.push({ id: name, ...(kind ? { animal: kind } : {}), min: { x: lo("x"), y: lo("y"), z: lo("z") }, max: { x: hi("x"), y: hi("y"), z: hi("z") } });
    if (pens.length >= MAX_PENS) break;
  }
  return pens;
}

/** Is this place (an entity's feet) in the pen? Sideways exactly its blocks; in height from its floor to a block above its top (a chicken on a hay bale). */
export function inPen(pen: Pen, at: Point): boolean {
  const x = Math.floor(at.x), z = Math.floor(at.z);
  return x >= pen.min.x && x <= pen.max.x && z >= pen.min.z && z <= pen.max.z && at.y >= pen.min.y - 0.5 && at.y < pen.max.y + 2;
}

/**
 * How many animals of a kind are too many: one goes when there are more than `limit` (adults and babies) and more
 * than `keepAdults` grown ones (a baby is never taken, and enough parents stay).
 */
export function tooMany(adults: number, babies: number, limit: number, keepAdults: number): boolean {
  return adults + babies > limit && adults > keepAdults;
}
/** May a baby be born: at least two grown ones, and room under the limit. */
export function roomForBaby(adults: number, babies: number, limit: number): boolean {
  return adults >= 2 && adults + babies < limit;
}
