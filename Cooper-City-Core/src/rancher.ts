// The farmers of an animal farm (Cooper City Life): a farmer whose farm has pens looks after the pigs, cows, chickens
// and sheep in them. It picks up eggs and feathers, shears the sheep, milks the cows, lets a baby be born while there
// is room, and takes one grown animal to the butcher when a pen is too full. Everything goes in the farmer's basket,
// and farmer.ts takes a full basket to the grocery store like the crops.
//
// farmer.ts runs this: its work() calls ranch() for a farmer whose workplace has pens (pens.ts), on the same turns,
// and hands in its goTo() (every move goes through that one seam) and its swing. This file imports only types from
// farmer.ts, so the two files don't need each other to load.
//
// Only animals inside the farm's pens are ever touched, and never one with a name, a tamed one or one on a lead.
import { system, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { blockAt, safe } from "./buildkits.js";
import type { Basket, Report } from "./farmer.js";
import { KINDS, inPen, roomForBaby, tooMany, type Kind, type Pen } from "./pens.js";
import { nameOf, say } from "./townspeople.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** The most animals of a kind in one pen (grown ones and babies). One more than this and a grown one goes to the butcher. */
const MAX_PER_KIND: Record<Kind, number> = {
  "minecraft:pig": 5,
  "minecraft:cow": 5,
  "minecraft:chicken": 5,
  "minecraft:sheep": 5,
};
/** This many grown animals of a kind always stay (the parents): with 2 grown ones and 4 babies nobody goes until a baby has grown up. */
const KEEP_ADULTS = 2;
/** What the butcher sends back for one animal (min to max items). */
const MEAT: Record<Kind, { item: string; min: number; max: number }> = {
  "minecraft:pig": { item: "minecraft:porkchop", min: 1, max: 3 },
  "minecraft:cow": { item: "minecraft:beef", min: 1, max: 3 },
  "minecraft:chicken": { item: "minecraft:chicken", min: 1, max: 1 },
  "minecraft:sheep": { item: "minecraft:mutton", min: 1, max: 2 },
};
/** What the farmer says then ({name} the farmer). */
const BUTCHER_LINES: Record<Kind, string> = {
  "minecraft:pig": "{name}: Too many pigs! One goes to the butcher.",
  "minecraft:cow": "{name}: Too many cows! One goes to the butcher.",
  "minecraft:chicken": "{name}: Too many chickens! One goes to the butcher.",
  "minecraft:sheep": "{name}: Too many sheep! One goes to the butcher.",
};
/** A baby is born in a pen at most this often (ticks; 6000 = 5 minutes), while there are two grown ones and room under MAX_PER_KIND. */
const BREED_COOLDOWN_TICKS = 6000;
/** A cow gives milk at most this often (ticks; 12000 = 10 minutes), one bucket each time. Buckets don't stack: each takes a slot of the store's crate. */
const MILK_COOLDOWN_TICKS = 12000;
const MILK_ITEM = "minecraft:milk_bucket";
/** Wool from one sheep (min to max blocks, in the sheep's colour). It grows back the vanilla way: the sheep eats grass. */
const WOOL_MIN = 1;
const WOOL_MAX = 3;
/** Things lying in a pen that the farmer picks up. Nothing else: a toy or a sword a kid dropped there stays. */
const COLLECTS = ["minecraft:egg", "minecraft:brown_egg", "minecraft:blue_egg", "minecraft:feather", "minecraft:leather", "minecraft:porkchop", "minecraft:beef", "minecraft:chicken", "minecraft:mutton"];
const COLLECTS_ENDING = "_wool";
/** How close (blocks, on the ground) the farmer goes to an animal or a thing on the ground. */
const ANIMAL_REACH = 2;
/** Particles and sounds (all vanilla). */
const HEART_PARTICLE = "minecraft:heart_particle";
const BUTCHER_PARTICLE = "minecraft:basic_smoke_particle";
const SHEAR_SOUND = "mob.sheep.shear";
const MILK_SOUND = "mob.cow.milk";
const COLLECT_SOUND = "random.pop";
const BORN_SOUND = "random.orb";
/** The vanilla events (behavior_pack/entities/sheep.json, pig.json, cow.json, chicken.json): shorn, and born as a baby. */
const SHEARED_EVENT = "minecraft:on_sheared";
const BORN_EVENT = "minecraft:entity_born";
/** The value of a sheep's minecraft:color component -> the wool it gives. */
const WOOL_COLOURS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];
/** What a delivery is called in "Fresh ... for the store!" (farmer.ts asks produceName). */
const PRODUCE_NAMES: Record<string, string> = {
  "minecraft:egg": "eggs",
  "minecraft:brown_egg": "eggs",
  "minecraft:blue_egg": "eggs",
  "minecraft:feather": "feathers",
  "minecraft:leather": "leather",
  "minecraft:milk_bucket": "milk",
  "minecraft:porkchop": "pork",
  "minecraft:beef": "beef",
  "minecraft:chicken": "chicken",
  "minecraft:mutton": "mutton",
};

// ===== helpers =====
/** What farmer.ts lends: its goTo (the one seam for moving) and the swing of the arm with a sound. */
export interface RanchTools {
  goTo(person: Entity, target: Vector3, reach?: number): Promise<boolean>;
  swing(farmer: Entity, at: Vector3, sound: string): void;
}

/** "eggs", "wool", "milk", ...: the name of something from the animals, undefined for anything else. */
export function produceName(item: string): string | undefined {
  return Object.hasOwn(PRODUCE_NAMES, item) ? PRODUCE_NAMES[item] : item.endsWith(COLLECTS_ENDING) ? "wool" : undefined;
}

/** When (system tick) a cow was last milked and a baby was last born in a pen. In memory: after the world is opened again everybody may once more. */
const milkedAt = new Map<string, number>();
const bredAt = new Map<string, number>();
/**
 * Pens the rancher has seen. A pen seen for the first time starts its BREED_COOLDOWN_TICKS wait then, so a farm
 * that was just built (or a world just opened) gets its first baby only after that wait, not on the farmer's first turn.
 */
const seenPens = new Set<string>();
/** For the GameTests (furn:farmer_reset): the cows in these pens can be milked and the pens can have a baby again. */
export function resetRanchCooldowns(dimension: Dimension, pens: Pen[]): void {
  for (const pen of pens) {
    bredAt.delete(penKey(dimension, pen));
    seenPens.add(penKey(dimension, pen));
    if (isLoaded(dimension, pen)) for (const cow of inside(dimension, pen, "minecraft:cow")) milkedAt.delete(cow.id);
  }
}
const passed = (since: number | undefined, ticks: number): boolean => since === undefined || system.currentTick - since >= ticks || system.currentTick < since;
function remember(map: Map<string, number>, key: string, ticks: number): void {
  // Nothing piles up: what is long over is dropped now and then.
  if (map.size > 200) for (const [k, since] of map) if (passed(since, ticks)) map.delete(k);
  map.set(key, system.currentTick);
}

const flat = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
const between = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));
const penKey = (dimension: Dimension, pen: Pen): string => `${dimension.id} ${pen.min.x} ${pen.min.y} ${pen.min.z} ${pen.max.x} ${pen.max.y} ${pen.max.z}`;
const isLoaded = (dimension: Dimension, pen: Pen): boolean => blockAt(dimension, pen.min) !== undefined && blockAt(dimension, pen.max) !== undefined;
const isBaby = (animal: Entity): boolean => animal.getComponent("minecraft:is_baby") !== undefined;
/** Somebody's own animal: it has a name, is tamed or on a lead. Never touched, never counted. */
function isSomebodys(animal: Entity): boolean {
  return animal.nameTag !== "" || animal.getComponent("minecraft:is_tamed") !== undefined || animal.getComponent("minecraft:leashable")?.isLeashed === true;
}

/** Everything of a type whose feet are in the pen (inPen: also leaning on its fence, so the box asked for is a block bigger all round). */
function inside(dimension: Dimension, pen: Pen, type: string): Entity[] {
  const location = { x: pen.min.x - 1, y: pen.min.y - 1, z: pen.min.z - 1 };
  const volume = { x: pen.max.x - pen.min.x + 3, y: pen.max.y - pen.min.y + 3, z: pen.max.z - pen.min.z + 3 };
  return dimension.getEntities({ type, location, volume }).filter((e) => e.isValid && inPen(pen, e.location));
}

/** The animals of one kind in one pen that are the farm's to look after. */
interface Herd {
  pen: Pen;
  kind: Kind;
  adults: Entity[];
  babies: Entity[];
}
function herdOf(dimension: Dimension, pen: Pen, kind: Kind): Herd {
  const herd: Herd = { pen, kind, adults: [], babies: [] };
  for (const animal of inside(dimension, pen, kind)) if (!isSomebodys(animal)) (isBaby(animal) ? herd.babies : herd.adults).push(animal);
  return herd;
}
const kindsOf = (pen: Pen): readonly Kind[] => (pen.animal ? [pen.animal] : KINDS);

function collectable(item: Entity): { id: string; amount: number } | undefined {
  try {
    const stack = item.getComponent("minecraft:item")?.itemStack;
    return stack && (COLLECTS.includes(stack.typeId) || stack.typeId.endsWith(COLLECTS_ENDING)) ? { id: stack.typeId, amount: stack.amount } : undefined;
  } catch {
    return undefined;
  }
}
const lying = (dimension: Dimension, pen: Pen): Entity[] => inside(dimension, pen, "minecraft:item").filter((item) => collectable(item) !== undefined);

const canShear = (sheep: Entity): boolean => sheep.getComponent("minecraft:is_sheared") === undefined;
const canMilk = (cow: Entity): boolean => passed(milkedAt.get(cow.id), MILK_COOLDOWN_TICKS);

function particle(dimension: Dimension, id: string, at: Vector3, up: number): void {
  safe("rancher particle", () => dimension.spawnParticle(id, { x: at.x, y: at.y + up, z: at.z }));
}

// ===== one thing at a time =====
type Todo =
  | { did: "butcher" | "shear" | "milk"; herd: Herd; animal: Entity }
  | { did: "breed"; herd: Herd; animal: Entity; mate: Entity }
  | { did: "collect"; pen: Pen; item: Entity };

/**
 * The next thing a farmer does for its animals: one too many goes to the butcher, else things lying in a pen are
 * picked up, else a sheep is shorn, else a cow is milked, else a baby is born. With a basket that is `full` (and
 * couldn't be emptied) only babies are born. Changes `basket`; farmer.ts saves it.
 * Reports butcher / collect / shear / milk / breed, idle (nothing to do), unloaded (no pen is loaded), stuck.
 */
export async function ranch(farmer: Entity, pens: Pen[], basket: Basket, full: boolean, tools: RanchTools): Promise<Report> {
  const id = farmer.id;
  const dimension = farmer.dimension;
  const from = farmer.location;
  const loaded = pens.filter((pen) => isLoaded(dimension, pen));
  if (loaded.length === 0) return { id, did: "unloaded", basket };
  const herds = loaded.flatMap((pen) => kindsOf(pen).map((kind) => herdOf(dimension, pen, kind)));
  const nearest = (list: Entity[]): Entity | undefined => list.reduce<Entity | undefined>((best, e) => (best === undefined || flat(e.location, from) < flat(best.location, from) ? e : best), undefined);

  let todo: Todo | undefined;
  if (!full) {
    for (const herd of herds) {
      if (todo || !tooMany(herd.adults.length, herd.babies.length, MAX_PER_KIND[herd.kind], KEEP_ADULTS)) continue;
      todo = { did: "butcher", herd, animal: nearest(herd.adults)! };
    }
    for (const pen of loaded) {
      const item = todo ? undefined : nearest(lying(dimension, pen));
      if (item) todo = { did: "collect", pen, item };
    }
    for (const herd of herds) {
      const sheep = todo || herd.kind !== "minecraft:sheep" ? undefined : nearest(herd.adults.filter(canShear));
      if (sheep) todo = { did: "shear", herd, animal: sheep };
    }
    for (const herd of herds) {
      const cow = todo || herd.kind !== "minecraft:cow" ? undefined : nearest(herd.adults.filter(canMilk));
      if (cow) todo = { did: "milk", herd, animal: cow };
    }
  }
  for (const herd of herds) {
    const key = penKey(dimension, herd.pen);
    if (!seenPens.has(key)) {
      seenPens.add(key);
      remember(bredAt, key, BREED_COOLDOWN_TICKS);
    }
    if (todo || !roomForBaby(herd.adults.length, herd.babies.length, MAX_PER_KIND[herd.kind]) || !passed(bredAt.get(key), BREED_COOLDOWN_TICKS)) continue;
    const animal = nearest(herd.adults)!;
    const mate = herd.adults.filter((a) => a !== animal).reduce((best, a) => (flat(a.location, animal.location) < flat(best.location, animal.location) ? a : best));
    todo = { did: "breed", herd, animal, mate };
  }
  if (!todo) return { id, did: "idle", basket };

  const target = todo.did === "collect" ? todo.item : todo.animal;
  if (!(await tools.goTo(farmer, { ...target.location }, ANIMAL_REACH))) return { id, did: "stuck", basket };
  if (!farmer.isValid) return { id, did: "stuck", basket };
  const add = (item: string, amount: number): Basket => {
    basket[item] = (basket[item] ?? 0) + amount;
    return { [item]: amount };
  };

  if (todo.did === "collect") {
    // Everything of ours lying in that pen, in one go.
    const got: Basket = {};
    let at: Vector3 | undefined;
    for (const item of lying(dimension, todo.pen)) {
      const stack = collectable(item);
      if (!stack) continue;
      at = { ...item.location };
      item.remove();
      add(stack.id, stack.amount);
      got[stack.id] = (got[stack.id] ?? 0) + stack.amount;
    }
    if (!at) return { id, did: "idle", basket };
    tools.swing(farmer, at, COLLECT_SOUND);
    return { id, did: "collect", basket, pen: todo.pen.id, got, at };
  }

  // It took a moment to get there: look again. The animal may have left the pen, got a name, or be gone.
  const { herd, animal } = todo;
  const { pen, kind } = herd;
  const now = herdOf(dimension, pen, kind);
  if (!animal.isValid || !now.adults.some((a) => a.id === animal.id)) return { id, did: "idle", basket };
  const at = { ...animal.location };
  const done = (did: string, got?: Basket): Report => {
    const after = herdOf(dimension, pen, kind);
    return { id, did, basket, pen: pen.id, animal: kind, adults: after.adults.length, babies: after.babies.length, at, ...(got ? { got } : {}) };
  };

  if (todo.did === "butcher") {
    if (!tooMany(now.adults.length, now.babies.length, MAX_PER_KIND[kind], KEEP_ADULTS)) return { id, did: "idle", basket };
    // Gently: it is simply gone (no hurt, no sound, nothing dropped), with a little puff.
    animal.remove();
    particle(dimension, BUTCHER_PARTICLE, at, 0.5);
    const meat = MEAT[kind];
    say(farmer, BUTCHER_LINES[kind].replaceAll("{name}", nameOf(farmer)));
    return done("butcher", add(meat.item, between(meat.min, meat.max)));
  }
  if (todo.did === "shear") {
    if (!canShear(animal)) return { id, did: "idle", basket };
    const colour = WOOL_COLOURS[animal.getComponent("minecraft:color")?.value ?? 0] ?? WOOL_COLOURS[0];
    animal.triggerEvent(SHEARED_EVENT);
    tools.swing(farmer, at, SHEAR_SOUND);
    return done("shear", add(`minecraft:${colour}_wool`, between(WOOL_MIN, WOOL_MAX)));
  }
  if (todo.did === "milk") {
    if (!canMilk(animal)) return { id, did: "idle", basket };
    remember(milkedAt, animal.id, MILK_COOLDOWN_TICKS);
    tools.swing(farmer, at, MILK_SOUND);
    return done("milk", add(MILK_ITEM, 1));
  }
  if (todo.did !== "breed") return { id, did: "idle", basket };
  // A baby: born beside its parents, the vanilla way (the born event makes it a baby that grows up by itself).
  const { mate } = todo;
  if (!mate.isValid || !now.adults.some((a) => a.id === mate.id) || !roomForBaby(now.adults.length, now.babies.length, MAX_PER_KIND[kind])) return { id, did: "idle", basket };
  remember(bredAt, penKey(dimension, pen), BREED_COOLDOWN_TICKS);
  // initialPersistence, or the baby despawns once the player goes far away (vanilla minecraft:despawn).
  dimension.spawnEntity(kind, at, { spawnEvent: BORN_EVENT, initialPersistence: true });
  particle(dimension, HEART_PARTICLE, at, 1.2);
  particle(dimension, HEART_PARTICLE, mate.location, 1.2);
  safe("rancher sound", () => dimension.playSound(BORN_SOUND, at));
  return done("breed");
}
