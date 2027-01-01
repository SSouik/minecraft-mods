// The farmers of Cooper City Life tend their farm: they pick ripe wheat, carrots, potatoes and beetroot, plant new
// ones and take the crops to the grocery store. Core runs this like every other townsperson behaviour (townspeople.ts);
// main.ts calls registerFarmers(). Without Cooper City Life there are no farmers and nothing here does anything.
//
// A farmer is the worker a Farm build kit brought (furn:kit_built, see townspeople.ts): it carries its building
// (WORKPLACE_PROPERTY), and its fields are worked out from the farm's blueprint (blueprints/fields.ts). It only ever
// looks at and changes the crop blocks of those cells: never the farmland, never anything outside the farm.
//
// A farm with pens (an animal farm: the kit's message has `pens`, see pens.ts) makes its farmer look after the
// animals too: rancher.ts, called from work() here, on the same turns, with the same basket and deliveries.
import { BlockPermutation, ItemStack, system, world, type Block, type Container, type Entity, type Vector3 } from "@minecraft/server";
import { BLUEPRINTS, FARMLAND, fieldPlacesOf, placeOf, type Blueprint, type Cardinal, type FieldPlace } from "./blueprints/index.js";
import { CARDINALS, blockAt, safe, workAt } from "./buildkits.js";
import { parsePens, type Pen } from "./pens.js";
import { produceName, ranch, resetRanchCooldowns } from "./rancher.js";
import { TOWNSPERSON, WORKPLACE_PROPERTY, WORK_SPOT_PROPERTY, isLeaving, jobOf, nameOf, say, workersOnErrand } from "./townspeople.js";
import { stopWalking, walkTo } from "./walking.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** A farmer does one thing (pick a crop, plant one, a delivery) every this many ticks (20 = 1 second). */
const FARM_CHECK_TICKS = 60;
/** The farmers are looked at every SCHEDULE_TICKS, and at most MAX_STEPS_PER_RUN of them start their next thing in one look, so many farms never lag. */
const SCHEDULE_TICKS = 5;
const MAX_STEPS_PER_RUN = 2;
/** How often the list of farmers is made again (who is loaded, who is new), in ticks. */
const ROSTER_TICKS = 100;
/** The crops a farmer knows: what a ripe one puts in the basket (min to max items). Growth runs 0 to RIPE_GROWTH. */
const CROPS: Record<string, { item: string; min: number; max: number; name: string }> = {
  "minecraft:wheat": { item: "minecraft:wheat", min: 1, max: 1, name: "wheat" },
  "minecraft:carrots": { item: "minecraft:carrot", min: 2, max: 3, name: "carrots" },
  "minecraft:potatoes": { item: "minecraft:potato", min: 2, max: 3, name: "potatoes" },
  "minecraft:beetroot": { item: "minecraft:beetroot", min: 1, max: 1, name: "beetroot" },
};
const GROWTH_STATE = "growth";
const RIPE_GROWTH = 7;
/** How close (blocks, on the ground) a farmer must be to a crop to pick or plant it. */
const CROP_REACH = 3;
/** The swing and the sound of picking and planting. The animation is Cooper City Life's (RP animations). */
const SWING_ANIMATION = "animation.furn_townsperson.swing";
const HARVEST_SOUND = "dig.grass";
/** The basket (entity dynamic property, JSON: item id -> count). With this many items in it the farmer goes to the store, and picks nothing more until it is emptied. */
export const BASKET_PROPERTY = "furn:basket";
const BASKET_FULL = 16;
/** The grocery store a farmer delivers to: the nearest one a build kit built, at most this many blocks from the farm's gate, same dimension. */
const DELIVERY_RANGE = 96;
/** The buildings with a delivery crate that build kits built (world dynamic property, JSON list), the newest MAX_STORES. */
const STORES_PROPERTY = "furn:delivery_stores";
const MAX_STORES = 200;
/** A grocer this close to the crate says thank you. */
const GROCER_RANGE = 12;
/** What they say ({name} the speaker, {crop} what there was most of, {farmer} the farmer's name). */
const DELIVERY_LINE = "{name}: Fresh {crop} for the store!";
const THANKS_LINE = "{name}: Thank you, {farmer}!";
const NO_STORE_LINE = "{name}: My basket is full, but there is no grocery store!";
const CRATE_FULL_LINE = "{name}: My basket is full, and so is the crate at the store!";
/** A farmer who can't get rid of a full basket says so at most this often (ticks; 2400 = 2 minutes). */
const COMPLAIN_TICKS = 2400;
/** Farmers sleep: no work between these times of day (0 = sunrise, 6000 = noon, 13000 = night falls, 23000 = dawn). */
const NIGHT_START = 13000;
const NIGHT_END = 23000;
/**
 * Moving (see goTo; the walk itself is walking.ts). Close enough (blocks, flat) to a place to stand on: the crate's
 * side, and the work spot when the farmer goes home after its errands.
 */
const ARRIVE = 1;
const HOME_REACH = 2;
/**
 * Script events (namespace furn).
 * `furn:kit_built` (from buildkits.ts): a building with a delivery crate is remembered. `furn:kit_removed`, same
 * message: it is forgotten, and so is a farm by its farmer (nothing sends it yet).
 * For the GameTests, which can't read another pack's dynamic properties or wait a minute:
 * `/scriptevent furn:farmer_work <entity id>` makes that farmer do its next thing now (also at night),
 * `/scriptevent furn:farmer_basket <entity id> <json>` fills its basket,
 * `/scriptevent furn:farmer_reset <entity id>` ends the waits on that farmer's animal farm (its cows can be milked
 * again, the next baby may be born: rancher.ts), and every such request is answered with `furn:farmer_report`,
 * JSON: see Report.
 */
const KIT_BUILT_EVENT = "furn:kit_built";
const KIT_REMOVED_EVENT = "furn:kit_removed";
const WORK_EVENT = "furn:farmer_work";
const BASKET_EVENT = "furn:farmer_basket";
const RESET_EVENT = "furn:farmer_reset";
const REPORT_EVENT = "furn:farmer_report";
/** A farmer with this tag takes no turns by itself (only furn:farmer_work ones): the GameTests decide when it works. Also a way to give a farmer a day off: /tag. */
const PAUSED_TAG = "furn_farmer_paused";

// ===== helpers =====
export type Basket = Record<string, number>;
/** What a farmer just did, for the GameTests (REPORT_EVENT). */
export interface Report {
  id: string;
  /**
   * harvest / plant (a crop, `at`), deliver (`delivered`: what went into the crate, `thanked`: the grocer's name),
   * crate_full, no_store, stuck (didn't get there: somebody in the way, not loaded), idle (nothing to do),
   * builders (the builders are at work on the farm, e.g. the Wrecking Ball is taking it down: hands off),
   * unloaded (the farm isn't all loaded), forgot (no farmland left: the farm is gone), basket (BASKET_EVENT),
   * not_a_farmer, gone.
   * On an animal farm (rancher.ts) also: butcher / shear / milk / breed (`pen`, `animal`: the kind, `adults` and
   * `babies`: how many of it the pen has afterwards, `got`: what went into the basket, `at`), collect (`pen`,
   * `got`, `at`), and reset (RESET_EVENT).
   */
  did: string;
  basket: Basket;
  at?: Vector3;
  delivered?: Basket;
  thanked?: string;
  pen?: string;
  animal?: string;
  adults?: number;
  babies?: number;
  got?: Basket;
}
interface Workplace {
  blueprint: string;
  dimension: string;
  kit: Vector3;
  facing: Cardinal;
  /** The pens of an animal farm (none: a crop farm, a store). */
  pens: Pen[];
}
interface Store extends Workplace {
  bp: Blueprint;
}

const isVector = (v: unknown): v is Vector3 => typeof v === "object" && v !== null && (["x", "y", "z"] as const).every((k) => Number.isFinite((v as Record<string, unknown>)[k]));
const flat = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
const middle = (block: Vector3): Vector3 => ({ x: block.x + 0.5, y: block.y, z: block.z + 0.5 });
const sameSpot = (a: Workplace, b: Workplace): boolean => a.dimension === b.dimension && a.kit.x === b.kit.x && a.kit.y === b.kit.y && a.kit.z === b.kit.z;
const total = (basket: Basket): number => Object.values(basket).reduce((sum, n) => sum + n, 0);

/** A building from a furn:kit_built message or a saved property; undefined when it isn't one. */
function parseWorkplace(raw: unknown): Workplace | undefined {
  if (typeof raw !== "string") return undefined;
  try {
    const w = JSON.parse(raw) as Partial<Workplace> | null;
    if (typeof w !== "object" || w === null || typeof w.blueprint !== "string" || typeof w.dimension !== "string" || !isVector(w.kit) || !CARDINALS.includes(w.facing as Cardinal)) return undefined;
    return { blueprint: w.blueprint, dimension: w.dimension, kit: { x: Math.floor(w.kit.x), y: Math.floor(w.kit.y), z: Math.floor(w.kit.z) }, facing: w.facing as Cardinal, pens: parsePens((w as { pens?: unknown }).pens) };
  } catch {
    return undefined;
  }
}

function basketOf(farmer: Entity): Basket {
  const basket: Basket = {};
  try {
    const raw: unknown = JSON.parse(String(farmer.getDynamicProperty(BASKET_PROPERTY) ?? "{}"));
    if (typeof raw === "object" && raw !== null) for (const [item, n] of Object.entries(raw)) if (typeof n === "number" && n >= 1) basket[item] = Math.floor(n);
  } catch {
    // an unreadable basket is an empty one
  }
  return basket;
}
function setBasket(farmer: Entity, basket: Basket): void {
  farmer.setDynamicProperty(BASKET_PROPERTY, total(basket) > 0 ? JSON.stringify(basket) : undefined);
}

// ===== moving =====
/** Farmers that walked away from their work spot and haven't been walked home yet (see goHome). */
const away = new Set<string>();

/**
 * The one seam every move of a farmer goes through (rancher.ts gets it lent). Walks a townsperson to `target` (a
 * place to stand: anywhere in the block, feet height) and resolves true once it is within `reach` blocks of it
 * (flat), false when it didn't get there (it is gone or waving goodbye, there is no way and somebody is watching,
 * its walk was stopped). The walk is walking.ts's walkTo(): it finds the way round fences, walls and water, and
 * through fence gates and front doors, which close behind it. Somebody who is there already doesn't move.
 * Whoever sends a farmer somewhere walks it home again: goHome().
 */
export async function goTo(person: Entity, target: Vector3, reach = ARRIVE): Promise<boolean> {
  try {
    if (!person.isValid || isLeaving(person)) return false;
    const at = person.location;
    if (flat(at, target) <= reach && Math.abs(at.y - target.y) <= 2) return true;
    away.add(person.id);
  } catch {
    return false; // the entity went away
  }
  return walkTo(person, target, { reach });
}

/**
 * The trip back: a farmer that walked somewhere (goTo) walks to its work spot again. Called when its errands are
 * over: after a delivery, and after the turn in which it found nothing more to do or didn't get somewhere (see
 * start()). Not between two crops or two animals: it stays in the field until the work there is done.
 * If the walk home fails too (no way and somebody is watching), keepWorkersAtWork (townspeople.ts) puts it back.
 */
async function goHome(farmer: Entity): Promise<void> {
  let id: string | undefined;
  try {
    id = farmer.id;
    if (!away.delete(id) || !farmer.isValid || isLeaving(farmer)) return;
    const spot = farmer.getDynamicProperty(WORK_SPOT_PROPERTY);
    if (isVector(spot)) await goTo(farmer, spot, HOME_REACH);
  } catch {
    // the entity went away
  } finally {
    if (id !== undefined) away.delete(id);
  }
}

// ===== the farm =====
/** The fields of a farm (worked out once per farm). */
const fieldCache = new Map<string, FieldPlace[]>();
function fieldsOfFarm(farm: Workplace): FieldPlace[] {
  const key = `${farm.blueprint} ${farm.dimension} ${farm.kit.x} ${farm.kit.y} ${farm.kit.z} ${farm.facing}`;
  let fields = fieldCache.get(key);
  if (!fields) {
    const bp = Object.hasOwn(BLUEPRINTS, farm.blueprint) ? BLUEPRINTS[farm.blueprint] : undefined;
    fields = bp ? fieldPlacesOf(bp, farm.kit, farm.facing) : [];
    fieldCache.set(key, fields);
  }
  return fields;
}

const growthOf = (crop: Block): number => Number(crop.permutation.getState(GROWTH_STATE as never) ?? -1);
const isRipe = (crop: Block): boolean => Object.hasOwn(CROPS, crop.typeId) && growthOf(crop) >= RIPE_GROWTH;

function swing(farmer: Entity, at: Vector3, sound = HARVEST_SOUND): void {
  safe("farmer swing", () => {
    farmer.playAnimation(SWING_ANIMATION);
    farmer.dimension.playSound(sound, at);
  });
}

/** Picks the ripe crop: its yield goes in the basket and the plant starts again from a seedling. Only the crop block changes. */
function harvest(farmer: Entity, crop: Block, basket: Basket): void {
  const kind = CROPS[crop.typeId];
  basket[kind.item] = (basket[kind.item] ?? 0) + kind.min + Math.floor(Math.random() * (kind.max - kind.min + 1));
  crop.setPermutation(crop.permutation.withState(GROWTH_STATE as never, 0 as never));
  setBasket(farmer, basket);
  swing(farmer, crop.center());
}

/** Plants the field's crop on bare farmland. */
function plant(farmer: Entity, crop: Block, id: string): void {
  crop.setPermutation(BlockPermutation.resolve(id, { [GROWTH_STATE]: 0 } as never));
  swing(farmer, crop.center());
}

// ===== the store =====
function stores(): Workplace[] {
  try {
    const list: unknown = JSON.parse(String(world.getDynamicProperty(STORES_PROPERTY) ?? "[]"));
    return Array.isArray(list) ? list.map((s) => parseWorkplace(JSON.stringify(s))).filter((s): s is Workplace => s !== undefined) : [];
  } catch {
    return [];
  }
}
function saveStores(list: Workplace[]): void {
  world.setDynamicProperty(STORES_PROPERTY, list.length > 0 ? JSON.stringify(list.slice(-MAX_STORES)) : undefined);
}
const crateBlueprint = (place: Workplace): Blueprint | undefined => (Object.hasOwn(BLUEPRINTS, place.blueprint) && BLUEPRINTS[place.blueprint].crate ? BLUEPRINTS[place.blueprint] : undefined);

/** A build kit finished a building: one with a delivery crate is remembered (built again on the same spot: the new one counts). */
function rememberStore(message: string): void {
  const place = parseWorkplace(message);
  if (!place || !crateBlueprint(place)) return;
  saveStores([...stores().filter((s) => !sameSpot(s, place)), place]);
}

const crateOf = (crate: Block): Container | undefined => crate.getComponent("minecraft:inventory")?.container;

/**
 * The stores a farm can deliver to, nearest first: built by a kit, same dimension, within DELIVERY_RANGE, loaded
 * right now, and the crate is still there. A store whose crate is gone (broken, the store torn down) is forgotten.
 */
function storesNear(farm: Workplace): { store: Store; crate: Block }[] {
  const known = stores();
  const gone: Workplace[] = [];
  const found: { store: Store; crate: Block; far: number }[] = [];
  const dimension = world.getDimension(farm.dimension);
  for (const place of known) {
    const bp = crateBlueprint(place);
    const far = Math.hypot(place.kit.x - farm.kit.x, place.kit.y - farm.kit.y, place.kit.z - farm.kit.z);
    if (!bp?.crate || place.dimension !== farm.dimension || far > DELIVERY_RANGE) continue;
    if (workAt(dimension, { origin: place.kit })) continue; // being built or taken down: not open for deliveries
    const crate = blockAt(dimension, placeOf(bp, place.kit, place.facing, bp.crate.at));
    if (!crate) continue; // not loaded: too far to go to right now
    if (crateOf(crate)) found.push({ store: { ...place, bp }, crate, far });
    else gone.push(place);
  }
  if (gone.length > 0) saveStores(known.filter((s) => !gone.includes(s)));
  return found.sort((a, b) => a.far - b.far);
}

/** Last time (tick) a farmer said its basket can't be emptied. */
const complained = new Map<string, number>();
function complain(farmer: Entity, line: string): void {
  const last = complained.get(farmer.id);
  if (last !== undefined && system.currentTick - last < COMPLAIN_TICKS) return;
  complained.set(farmer.id, system.currentTick);
  say(farmer, line.replaceAll("{name}", nameOf(farmer)));
}

/** Empties the basket into the crate as far as it fits. Returns what went in. */
function fillCrate(crate: Container, basket: Basket): Basket {
  const delivered: Basket = {};
  for (const [item, count] of Object.entries(basket)) {
    let left = count;
    // As many as stack: a milk bucket is a stack of its own, eggs stack to 16.
    const most = new ItemStack(item).maxAmount;
    while (left > 0) {
      const stack = new ItemStack(item, Math.min(left, most));
      const back = crate.addItem(stack)?.amount ?? 0;
      left -= stack.amount - back;
      if (back > 0) break; // full
    }
    if (left < count) delivered[item] = count - left;
    if (left > 0) basket[item] = left;
    else delete basket[item];
  }
  return delivered;
}

/** A full basket: to the nearest grocery store's crate and back. */
async function deliver(farmer: Entity, farm: Workplace, basket: Basket): Promise<Report> {
  const id = farmer.id;
  const near = storesNear(farm)[0];
  if (!near) {
    complain(farmer, NO_STORE_LINE);
    return { id, did: "no_store", basket };
  }
  const { store } = near;
  const crateAt = placeOf(store.bp, store.kit, store.facing, store.bp.crate!.at);
  // keepWorkersAtWork (townspeople.ts) leaves a walking worker alone by itself; this covers the whole trip, also
  // the moments between its walks (at the crate, far past the leash), so it is never put back half way.
  workersOnErrand.add(id);
  try {
    if (!(await goTo(farmer, middle(placeOf(store.bp, store.kit, store.facing, store.bp.crate!.from))))) return { id, did: "stuck", basket };
    const crate = blockAt(farmer.dimension, crateAt);
    const container = crate ? crateOf(crate) : undefined;
    if (!container) return { id, did: "stuck", basket };
    const delivered = fillCrate(container, basket);
    setBasket(farmer, basket);
    if (total(delivered) === 0) {
      complain(farmer, CRATE_FULL_LINE);
      return { id, did: "crate_full", basket };
    }
    const most = Object.entries(delivered).sort((a, b) => b[1] - a[1])[0][0];
    const crop = Object.values(CROPS).find((c) => c.item === most)?.name ?? produceName(most) ?? "crops";
    say(farmer, DELIVERY_LINE.replaceAll("{name}", nameOf(farmer)).replaceAll("{crop}", crop));
    swing(farmer, middle(crateAt));
    // The grocer of the store, if they are in, says thank you.
    const grocer = farmer.dimension.getEntities({ type: TOWNSPERSON, location: middle(crateAt), maxDistance: GROCER_RANGE, closest: 4 }).find((p) => p.id !== id && jobOf(p) === "grocer");
    if (grocer) say(grocer, THANKS_LINE.replaceAll("{name}", nameOf(grocer)).replaceAll("{farmer}", nameOf(farmer)));
    return { id, did: "deliver", basket, delivered, thanked: grocer?.nameTag };
  } finally {
    // Back to the farm on foot, whatever happened; if that fails too, keepWorkersAtWork brings them back.
    try {
      await goHome(farmer);
    } finally {
      workersOnErrand.delete(id);
    }
  }
}

// ===== one thing at a time =====
/**
 * The next thing a farmer does: deliver a full basket, else look after the animals (a farm with pens: rancher.ts),
 * else pick the nearest ripe crop, else plant the nearest bare field cell.
 */
async function work(farmer: Entity): Promise<Report> {
  const id = farmer.id;
  const basket = basketOf(farmer);
  const farm = jobOf(farmer) === "farmer" ? parseWorkplace(farmer.getDynamicProperty(WORKPLACE_PROPERTY)) : undefined;
  const fields = farm ? fieldsOfFarm(farm) : [];
  if (!farm || (fields.length === 0 && farm.pens.length === 0)) return { id, did: "not_a_farmer", basket };
  if (isLeaving(farmer) || farmer.dimension.id !== farm.dimension) return { id, did: "stuck", basket };
  // While builders work on the farm (the Wrecking Ball taking it down) the farmer keeps off: a crop planted on
  // farmland that is about to go would pop off as an item and be left lying where the farm was.
  if (workAt(farmer.dimension, { origin: farm.kit })) return { id, did: "builders", basket };
  if (farm.pens.length > 0) {
    // An animal farm. Only when the animals need nothing, and the farm has fields too, the crops get their turn.
    const turn = await tendAnimals(farmer, farm, basket);
    if (turn.did !== "idle" || fields.length === 0 || !farmer.isValid) return turn;
  }
  // The fields as they are now. Only these blocks are ever looked at.
  const dimension = farmer.dimension;
  const ripe: Vector3[] = [];
  const bare: { at: Vector3; crop: string }[] = [];
  let farmland = 0;
  for (const field of fields) {
    const crop = blockAt(dimension, field);
    const soil = crop?.below();
    if (!crop || !soil) return { id, did: "unloaded", basket };
    if (soil.typeId !== FARMLAND) continue; // dug up or trampled: not a field any more, and not ours to mend
    farmland++;
    if (isRipe(crop)) ripe.push(crop.location);
    else if (crop.isAir && Object.hasOwn(CROPS, field.crop)) bare.push({ at: crop.location, crop: field.crop });
  }
  if (farmland === 0) {
    // No farmland left anywhere: the farm is gone. The farmer stays a neighbour.
    forget(farmer);
    return { id, did: "forgot", basket };
  }
  const full = total(basket) >= BASKET_FULL;
  if (full) {
    const trip = await deliver(farmer, farm, basket);
    if (trip.did !== "no_store" && trip.did !== "crate_full") return trip;
    // Nowhere to put it: no more picking, but bare soil is still planted.
    if (bare.length === 0 || !farmer.isValid) return trip;
  }
  const nearest = <T>(list: T[], where: (t: T) => Vector3): T | undefined => {
    const from = farmer.location;
    return list.reduce<T | undefined>((best, t) => (best === undefined || flat(where(t), from) < flat(where(best), from) ? t : best), undefined);
  };
  const pick = full ? undefined : nearest(ripe, (p) => p);
  const sow = pick ? undefined : nearest(bare, (b) => b.at);
  const at = pick ?? sow?.at;
  if (!at) return { id, did: "idle", basket };
  if (!(await goTo(farmer, middle(at), CROP_REACH))) return { id, did: "stuck", basket };
  // It took a moment to get there: look again.
  const crop = blockAt(farmer.dimension, at);
  if (!crop || crop.below()?.typeId !== FARMLAND) return { id, did: "idle", basket };
  if (pick && isRipe(crop)) {
    harvest(farmer, crop, basket);
    return { id, did: "harvest", basket, at };
  }
  if (sow && crop.isAir) {
    plant(farmer, crop, sow.crop);
    return { id, did: full ? "no_store" : "plant", basket, at };
  }
  return { id, did: "idle", basket };
}

/** A turn on an animal farm: a full basket goes to the store, else the next thing the animals need (rancher.ts). */
async function tendAnimals(farmer: Entity, farm: Workplace, basket: Basket): Promise<Report> {
  const full = total(basket) >= BASKET_FULL;
  if (full) {
    const trip = await deliver(farmer, farm, basket);
    // Nowhere to put it: nothing more goes in the basket, but babies are still born.
    if ((trip.did !== "no_store" && trip.did !== "crate_full") || !farmer.isValid) return trip;
    const turn = await ranch(farmer, farm.pens, basket, true, { goTo, swing });
    return turn.did === "idle" ? trip : turn;
  }
  const turn = await ranch(farmer, farm.pens, basket, false, { goTo, swing });
  if (farmer.isValid) setBasket(farmer, basket);
  return turn;
}

/** The farm is gone: the farmer forgets it (and keeps what is in the basket), and stops where it is if it was walking for the farm. */
function forget(farmer: Entity): void {
  farmer.setDynamicProperty(WORKPLACE_PROPERTY, undefined);
  roster.delete(farmer.id);
  if (away.has(farmer.id)) stopWalking(farmer);
}

/** Farmers that are loaded, and when each does its next thing (tick). */
const roster = new Map<string, { farmer: Entity; due: number }>();
/** Farmers in the middle of something, and those whose result a GameTest asked for. */
const working = new Set<string>();
const reportWanted = new Set<string>();

const report = (r: Report): void => safe("farmer report", () => system.sendScriptEvent(REPORT_EVENT, JSON.stringify(r)));

function start(farmer: Entity): void {
  const id = farmer.id;
  if (working.has(id)) return;
  working.add(id);
  const done = (r: Report): void => {
    working.delete(id);
    if (reportWanted.delete(id)) report(r);
  };
  // The turn, and then the trip back when the errands are over: a result with a place (`at`: a crop, an animal)
  // means there is more to do out there, so the farmer stays; everything else (nothing to do, didn't get there,
  // the farm isn't loaded or gone) ends with the walk home. deliver() has walked home already.
  const turn = async (): Promise<Report> => {
    try {
      const result = await work(farmer);
      if (result.at === undefined) await goHome(farmer);
      return result;
    } catch (err) {
      await goHome(farmer);
      throw err;
    }
  };
  turn().then(done, (err: unknown) => {
    safe("farmer", () => {
      throw err;
    });
    done({ id, did: "stuck", basket: {} });
  });
}

function refreshRoster(): void {
  for (const [id, entry] of roster) if (!entry.farmer.isValid) roster.delete(id);
  for (const dimension of ["overworld", "nether", "the_end"]) {
    safe("farmer roster", () => {
      for (const person of world.getDimension(dimension).getEntities({ type: TOWNSPERSON })) {
        if (roster.has(person.id) || typeof person.getDynamicProperty(WORKPLACE_PROPERTY) !== "string" || jobOf(person) !== "farmer") continue;
        // Spread out, so the farmers of a town don't all work in the same tick.
        roster.set(person.id, { farmer: person, due: system.currentTick + Math.floor(Math.random() * FARM_CHECK_TICKS) });
      }
    });
  }
}

function schedule(): void {
  if (roster.size === 0) return;
  const time = world.getTimeOfDay();
  if (time >= NIGHT_START && time < NIGHT_END) return; // asleep (they stay around their work spot like every worker)
  const now = system.currentTick;
  let started = 0;
  for (const [id, entry] of roster) {
    if (!entry.farmer.isValid) {
      roster.delete(id);
      continue;
    }
    if (entry.due > now || working.has(id) || entry.farmer.hasTag(PAUSED_TAG)) continue;
    entry.due = now + FARM_CHECK_TICKS;
    start(entry.farmer);
    if (++started >= MAX_STEPS_PER_RUN) break;
  }
}

/** A building was taken down (KIT_REMOVED_EVENT): its crate isn't delivered to any more, and its farmer forgets the farm. */
function kitRemoved(message: string): void {
  const place = parseWorkplace(message);
  if (!place) return;
  const known = stores();
  if (known.some((s) => sameSpot(s, place))) saveStores(known.filter((s) => !sameSpot(s, place)));
  // Every townsperson that is loaded there, not only the roster: a farmer that just moved in isn't on it yet.
  for (const person of world.getDimension(place.dimension).getEntities({ type: TOWNSPERSON })) {
    const farm = parseWorkplace(person.getDynamicProperty(WORKPLACE_PROPERTY));
    if (farm && sameSpot(farm, place) && jobOf(person) === "farmer") forget(person);
  }
}

/** WORK_EVENT / BASKET_EVENT / RESET_EVENT: `<entity id> [json]`. */
function onRequest(event: string, message: string): void {
  const [id, ...rest] = message.trim().split(/\s+/);
  const farmer = id ? world.getEntity(id) : undefined;
  if (!id || !farmer?.isValid || farmer.typeId !== TOWNSPERSON) return report({ id: id ?? "", did: "gone", basket: {} });
  if (event === BASKET_EVENT) {
    farmer.setDynamicProperty(BASKET_PROPERTY, rest.join(" ") || undefined);
    setBasket(farmer, basketOf(farmer)); // only what a basket can hold is kept
    return report({ id, did: "basket", basket: basketOf(farmer) });
  }
  if (event === RESET_EVENT) {
    const farm = parseWorkplace(farmer.getDynamicProperty(WORKPLACE_PROPERTY));
    if (farm) resetRanchCooldowns(farmer.dimension, farm.pens);
    return report({ id, did: "reset", basket: basketOf(farmer) });
  }
  reportWanted.add(id);
  start(farmer);
}

/** Called once by main.ts. */
export function registerFarmers(): void {
  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message }) => {
      if (id === KIT_BUILT_EVENT) safe("farmer store", () => rememberStore(message));
      else if (id === KIT_REMOVED_EVENT) safe("farmer kit removed", () => kitRemoved(message));
      else if (id === WORK_EVENT || id === BASKET_EVENT || id === RESET_EVENT) safe("farmer request", () => onRequest(id, message));
    },
    { namespaces: ["furn"] },
  );
  system.runInterval(() => safe("farmer roster", refreshRoster), ROSTER_TICKS);
  system.runInterval(() => safe("farmers", schedule), SCHEDULE_TICKS);
  // A farmer that went away (waved goodbye, /kill): nothing of it is kept.
  world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    roster.delete(removedEntityId);
    workersOnErrand.delete(removedEntityId);
    away.delete(removedEntityId);
    complained.delete(removedEntityId);
  });
}
