// Build kits (Cooper City Town): a kit (furn:kit_house, ...) is put where the player looks (./kitplacer.ts shows the
// layout on the ground first) and its building rises layer by layer, already furnished. This file is the builder; the
// buildings are data: ./blueprints/. main.ts calls registerBuildKits() and registerKitPlacer().
//
// A build is a "job" that a ticker works on a little every tick, so nothing lags:
//   clear (natural blocks in the way, top down; a tree whose trunk is in the way goes whole) -> foundation (fill gaps under the floor) -> build (a layer, a pause, the next) -> finish (a farm's animals move into their pens).
// Jobs are saved in a world dynamic property after every layer, so a build that was cut short (the world closed,
// the chunk unloaded, /reload) carries on when the place is loaded again. Every step can be repeated safely. The saved
// jobs are read back before anything else looks at the jobs (loadJobs), so nothing can overwrite them unread, and a
// cell that keeps failing is left out instead of stopping the build: a build always finishes.
//
// Taking a building down again (the Wrecking Ball, ./wrecker.ts) is a job of the same kind, phase DEMOLISH: top layer
// first, only the building's own cells. Which buildings there are is remembered in a second world dynamic property
// (finished builds only: ./blueprints/records.ts); a building that isn't in it is never touched.
import { system, world, BlockPermutation, EntityTypes, ItemStack, Player, type Block, type Dimension, type Vector3 } from "@minecraft/server";
import {
  AIR, BLUEPRINTS, CAR_COLOURS, HOUSE_VARIANTS, KEEP, SELFTEST, SELFTEST_BIG, addRecord, shortOptions, cellOffset, charAt, findRecord, inFootprint, offsetCell, parseRecords, pensOf, recordAt, recordsAt, placeOf, removeRecord, residents, rotateStates, vehiclesOf, houseColours, paintedBlueprint, parsePaintedId, serializeRecords, sizeOf,
  type Blueprint, type BuildingRecord, type BuiltOptions, type Cardinal, type Cell, type ParkedVehicle, type PenBox, type Spec,
} from "./blueprints/index.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** Kits are furn:kit_<blueprint id>: the item a player holds, and the kit block of worlds from before kits were
 *  placed by looking (it still builds when tapped); the block carries this custom component. */
export const KIT_PREFIX = "furn:kit_";
const KIT_COMPONENT = "furn:build_kit";
/** Pause between two layers (20 ticks = 1 second). A house has 8 layers: about 3 seconds plus the work. */
const LAYER_TICKS = 8;
/** Work per tick for all builds together: looking at a block costs 1, placing one costs SET_COST. */
const WORK_PER_TICK = 240;
const SET_COST = 6;
/** Buildings rising at the same time; more wait their turn. */
const MAX_ACTIVE = 3;
/** Builds remembered at once (rising, waiting their turn, or waiting for their place to load). When it is full, a new
 *  build takes the place of one whose place isn't loaded; if every build is busy, the player is asked to wait. */
const MAX_JOBS = 12;
/** How far down gaps under the floor are filled (the foundation on a slope). */
const FOUNDATION_DEPTH = 4;
/** How often a build whose place isn't loaded looks again. */
const RETRY_TICKS = 40;
/** A tree whose trunk is in the way is cleared whole, also the part that sticks out of the spot: its wood and the
 *  leaves up to LEAF_REACH blocks from the wood (what is left of them withers by itself). Trees (all in the spot
 *  together) with more blocks than TREE_BLOCKS are not cleared at all: "Not enough room". */
const TREE_BLOCKS = 300;
const LEAF_REACH = 4;
/** Players this close to the kit are checked for standing in the way. */
const PLAYER_CHECK_RADIUS = 48;
/** How many blocks in the way get an angry puff. */
const BLOCKER_PUFFS = 8;
const START_SOUND = "random.pop";
const LAYER_SOUND = "dig.wood";
const DONE_SOUND = "random.levelup";
const NO_ROOM_SOUND = "note.bass";
const LAYER_PARTICLE = "minecraft:villager_happy";
const BLOCKER_PARTICLE = "minecraft:villager_angry";
/** Taking a building down: a soft thud per layer, lower with every layer, and a puff of dust. Nothing loud. */
const DEMOLISH_START_SOUND = "random.pop";
const DEMOLISH_LAYER_SOUND = "dig.stone";
const DEMOLISH_DONE_SOUND = "random.orb";
const DEMOLISH_PARTICLE = "minecraft:basic_smoke_particle";
/** A recorded building only counts while it still stands: at least this share of its own blocks above the ground
 *  layer are where the kit put them. One that was broken down by hand (and maybe built over with something else) is
 *  never taken down by the Wrecking Ball: it would wreck what stands there now. Looked at again every STANDING_TICKS. */
const STANDING_SHARE = 0.25;
const STANDING_TICKS = 40;
/** What the ground is again once a building is gone. */
const DEMOLISHED_GROUND = "minecraft:grass_block";
/** The animals a kit brings carry this tag (nothing reads it yet: it tells them from animals a player led in). */
const ANIMAL_TAG = "furn:farm_animal";
/** A vehicle a kit parks (Blueprint.vehicles: the police car, the fire truck) carries this tag. One of its kind this
 *  close to its spot counts as already parked, so building again on the same spot never parks a second one. */
const VEHICLE_TAG = "furn:kit_vehicle";
const VEHICLE_REACH = 3;
/** Grows a baby up: every farm animal of the game has this event. Kits bring adults. */
const GROW_UP_EVENT = "minecraft:ageable_grow_up";
const MESSAGES = {
  start: (name: string) => `§aBuilding the ${name}! Stand back and watch it grow.`,
  queued: (name: string) => `§eThe builders are busy. They'll start the ${name} as soon as they can.`,
  busy: "§eThe builders have too much to do. Try again in a moment.",
  done: (name: string) => `§aThe ${name} is ready!`,
  noRoomBefore: (name: string) => `§cNot enough room for the ${name}: `,
  noRoomAfter: (at: Vector3, more: number) => ` is in the way at ${at.x}, ${at.y}, ${at.z}${more > 0 ? ` (and ${more} more block${more === 1 ? "" : "s"})` : ""}. Clear the spot or put the kit somewhere else.`,
  treeStays: "§eThe builders only clear whole trees. Logs without leaves, a tree that touches something built or a very big tree stay: cut them down first.",
  underway: (name: string) => `§eThe builders are already building the ${name} here.`,
  playerInWay: (name: string, who: string) => `§eStep back! ${who} standing where the ${name} goes.`,
  notLoaded: (name: string) => `§eThe ${name} doesn't fit here: part of the spot is too far away. Stand closer to the middle and try again.`,
  outOfWorld: (name: string) => `§eThe ${name} doesn't fit here: too close to the top or the bottom of the world.`,
  // the Wrecking Ball
  demolishStart: (name: string) => `§aTaking down the ${name}. Stand back!`,
  demolishQueued: (name: string) => `§eThe builders are busy. They'll take down the ${name} as soon as they can.`,
  demolishDone: (name: string) => `§aThe ${name} is down.`,
  kitBack: " Here is your kit back.",
  kitOnGround: " The kit is on the ground where the door was.",
  notRecorded: "§eThis one wasn't built by a kit, so the Wrecking Ball can't take it down.",
  fallen: (name: string) => `§eThere is too little left of the ${name} for the Wrecking Ball.`,
  stillBuilding: (name: string) => `§eThe builders are still building the ${name}.`,
  comingDown: (name: string) => `§eThe ${name} is already coming down.`,
  demolishNotLoaded: (name: string) => `§ePart of the ${name} is too far away. Walk closer and try again.`,
};
/**
 * The only blocks a building may replace. Anything else in the way = "Not enough room", so a kit never wrecks
 * something a player built. GROUND is what the land is made of; SOFT is what grows or lies on it (also replaced
 * by the foundation under the floor).
 */
const GROUND = new Set(
  ["grass_block", "dirt", "coarse_dirt", "podzol", "mycelium", "dirt_with_roots", "mud", "moss_block", "sand", "red_sand", "gravel", "clay", "stone", "granite", "diorite", "andesite", "deepslate", "tuff", "calcite", "snow"].map(
    (id) => `minecraft:${id}`,
  ),
);
const SOFT = new Set(
  [
    "water", "flowing_water", "snow_layer", "short_grass", "tall_grass", "fern", "large_fern", "deadbush", "vine", "moss_carpet", "glow_lichen", "hanging_roots",
    "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip", "oxeye_daisy", "cornflower", "lily_of_the_valley",
    "sunflower", "lilac", "rose_bush", "peony", "torchflower", "pink_petals", "wildflowers", "leaf_litter", "bush", "firefly_bush", "short_dry_grass", "tall_dry_grass", "cactus_flower",
    "sweet_berry_bush", "brown_mushroom", "red_mushroom", "crimson_fungus", "warped_fungus", "seagrass", "kelp", "waterlily", "reeds", "cactus", "bamboo", "azalea", "flowering_azalea", "spore_blossom",
    "mangrove_propagule", "pale_hanging_moss", "cocoa", "bee_nest",
  ].map((id) => `minecraft:${id}`),
);
/**
 * Trees are cleared too, but only when the whole of it is surely a tree and not a log cabin (see scanTrees): never
 * wreck what a player built. TRUNKS is a tree's wood: the logs it grows with, never stripped logs, wood or planks.
 * CAPS is the top of a huge mushroom or a nether tree. Leaves are a tree's as well, but only the ones that grew
 * (`persistent_bit` false: leaves a player placed have it true and count as built). HANGERS go along with the tree.
 */
const TRUNKS = new Set(
  ["oak_log", "spruce_log", "birch_log", "jungle_log", "acacia_log", "dark_oak_log", "mangrove_log", "cherry_log", "pale_oak_log", "crimson_stem", "warped_stem", "mushroom_stem", "mangrove_roots"].map(
    (id) => `minecraft:${id}`,
  ),
);
const CAPS = new Set(["brown_mushroom_block", "red_mushroom_block", "nether_wart_block", "warped_wart_block", "shroomlight"].map((id) => `minecraft:${id}`));
const HANGERS = new Set(["vine", "bee_nest", "mangrove_propagule", "pale_hanging_moss", "cocoa"].map((id) => `minecraft:${id}`));
const LEAVES = /^minecraft:\w+_leaves(_flowered)?$/;
const LEAVES_PLACED_STATE = "persistent_bit";
/** Script events (namespace furn). Build: `/scriptevent furn:build_kit <x> <y> <z>` taps the kit block there;
 *  `/scriptevent furn:build_kit <blueprint> <x> <y> <z> <north|east|south|west>` builds without a kit block.
 *  Built: sent when a building is finished (a farm's animals have moved in by then), for other add-ons (Cooper City
 *  Life's workers): see BuiltMessage. */
const BUILD_EVENT = "furn:build_kit";
const BUILT_EVENT = "furn:kit_built";
/** Removed: sent when the Wrecking Ball has taken a building down (see RemovedMessage), so its worker can leave. */
const REMOVED_EVENT = "furn:kit_removed";
/** World dynamic property that remembers unfinished builds (and buildings being taken down). */
const JOBS_PROPERTY = "furn:build_jobs";
/** For the GameTests: `/scriptevent furn:kit_jobs forget` drops the jobs from memory as a script reload does (they
 *  come back from JOBS_PROPERTY by themselves); `... fail <x> <y> <z>` makes placing the block there throw, like a
 *  block that can't be placed; `... fail off` ends that. */
const JOBS_EVENT = "furn:kit_jobs";
/** A cell that throws this many times in a row is left out, and the build goes on with the next one. */
const CELL_TRIES = 3;
/** World dynamic property that remembers the finished buildings (./blueprints/records.ts: at most MAX_RECORDS). */
const RECORDS_PROPERTY = "furn:built_buildings";
/** The House Kit's car (Cooper City Cars): this entity, in the colour of its spawn event furn:<colour>. Not doubled: no
 *  new car when a family car already stands within CAR_NEAR blocks of the parking spot. */
const FAMILY_CAR = "furn:family_car";
const CAR_NEAR = 3;
/** Minecraft yaw of something facing each way (0 = south). */
const YAW: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };
/** Block state of lanterns and the like hanging from the block above: taken off before that block goes. */
const HANGING_STATE = "hanging";

/** The message (JSON) of the furn:kit_built script event. */
export interface BuiltMessage {
  blueprint: string;
  dimension: string;
  /** Where the kit stood (the front door or gate) and the way the front faces. */
  kit: Vector3;
  facing: Cardinal;
  /** The worker's job ("none" for a house) and the block they stand in. */
  job: string;
  worker: Vector3;
  /**
   * Only for a building with animals (the Animal Farm): its pens, for the farmer of Cooper City Life, who will look
   * after the animals there (eggs, milk, shearing, breeding, never more than 5 of a kind in a pen). Each is a PenBox
   * (./blueprints/records.ts): `{ id, type, count, min, max }`, world block coordinates, both inclusive. The same
   * list comes from the building's record at any later time: pensOf(blueprint, kit, facing).
   */
  pens?: PenBox[];
  /**
   * Only for a house built with the House Kit's options (2026-12-28): a garage, how many townspeople move in
   * (`people`, `kids` of them kids; 0 = nobody, the players live there) and the car's colour (null = no car). The same is in the
   * building's record: recordOptions(record).
   */
  options?: BuiltOptions;
}
/** A pen as the furn:kit_built event sends it. */
export type BuiltPen = PenBox;

/** The message (JSON) of the furn:kit_removed script event: the building of that furn:kit_built message is gone. */
export interface RemovedMessage {
  blueprint: string;
  dimension: string;
  /** Where the kit stood: the same `kit` as in the furn:kit_built message of this building. */
  kit: Vector3;
  facing: Cardinal;
}

// ===== helpers =====
declare const console: { warn(message: string): void };
const warned = new Set<string>();
export function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] ${label}: ${String(err)}`);
  }
}

export const CARDINALS: Cardinal[] = ["north", "east", "south", "west"];
const isTrunk = (b: Block): boolean => TRUNKS.has(b.typeId);
/** Plants, snow and water: what grows or lies on the ground. */
export const isSoftBlock = (b: Block): boolean => isSoft(b);
/** Leaves that grew on a tree (not placed by a player). */
const isGrownLeaves = (b: Block): boolean => LEAVES.test(b.typeId) && b.permutation.getState(LEAVES_PLACED_STATE as never) !== true;
/** What makes wood a tree: leaves that grew on it, or a mushroom's cap. */
const isCrown = (b: Block): boolean => CAPS.has(b.typeId) || isGrownLeaves(b);
/** Goes when its tree goes. */
const isFoliage = (b: Block): boolean => isCrown(b) || HANGERS.has(b.typeId);
const isSoft = (b: Block): boolean => SOFT.has(b.typeId) || isGrownLeaves(b);
/** A building may replace this block. Not a tree's wood or a mushroom's cap: those only go as part of a whole tree. */
const isNatural = (b: Block): boolean => GROUND.has(b.typeId) || isSoft(b);
/** Nobody built this: the ground, plants, a tree. (For telling a player what they look at; not what a kit may replace.) */
export const isWildBlock = (b: Block): boolean => isNatural(b) || isTrunk(b) || isFoliage(b);
const keyOf = (p: Vector3): string => `${p.x},${p.y},${p.z}`;

/** The block there, or undefined while that place isn't loaded. */
export function blockAt(dimension: Dimension, at: Vector3): Block | undefined {
  try {
    return dimension.getBlock(at);
  } catch {
    return undefined;
  }
}

const worldPos = (bp: Blueprint, origin: Vector3, facing: Cardinal, cell: Cell): Vector3 => placeOf(bp, origin, facing, cell);

/** A blueprint block turned for the building's facing; undefined when the game doesn't know it (its add-on is off). */
function resolve(spec: Spec, facing: Cardinal): BlockPermutation | undefined {
  try {
    return BlockPermutation.resolve(spec.id, rotateStates(spec.states, facing) as never);
  } catch {
    return undefined;
  }
}

// ===== jobs =====
const CLEAR = 0;
const FOUNDATION = 1;
const BUILD = 2;
/** Taking a finished building down, top layer first (the Wrecking Ball). */
const DEMOLISH = 3;

interface Job {
  bp: Blueprint;
  dimension: string;
  /** Where the kit stood. */
  origin: Vector3;
  facing: Cardinal;
  phase: number;
  layer: number;
  /** Next cell of the layer: column + row * columns. */
  index: number;
  /** Ticks to sit out: the pause between layers, or until the place is looked at again. */
  wait: number;
  /** The place isn't loaded: the job doesn't take a builder's turn while it waits. */
  asleep: boolean;
  /** Who tapped the kit, while they're around. */
  player?: Player;
  /** What to place per palette character (undefined = nothing), worked out on first use. */
  perms: Map<string, BlockPermutation | undefined>;
  errors: number;
  /** The blocks of the trees in the way (scanTrees), cleared before anything else. Undefined: not looked for yet
   *  (a build that carries on after the world was closed looks again). */
  tree?: Vector3[];
  /** Taking down: other recorded buildings that share blocks with this one (those blocks are theirs and stay).
   *  Undefined: not looked up yet. */
  others?: BuildingRecord[];
  /** The House Kit's options (finish() parks the car, the record and the built event keep them). */
  options?: BuiltOptions;
}

const jobs: Job[] = [];
let ticker: number | undefined;

/** Whether the saved jobs have been read back since the script started (loadJobs). */
let loaded = false;

function saveJobs(): void {
  // Never write before the saved jobs are read back: that would wipe builds that were cut short.
  if (!loadJobs()) return;
  safe("kit save", () => {
    const data = jobs.map((j) => ({ b: j.bp.id, d: j.dimension, x: j.origin.x, y: j.origin.y, z: j.origin.z, f: j.facing, p: j.phase, l: j.layer, ...(j.index > 0 ? { i: j.index } : {}), ...(j.options ? { o: j.options } : {}) }));
    world.setDynamicProperty(JOBS_PROPERTY, data.length > 0 ? JSON.stringify(data) : undefined);
  });
}

/**
 * Reads the saved jobs back once after the script starts (the world loaded, or /reload), and carries on with the
 * builds that were cut short, each from the cell it had reached. Called by worldLoad, on the first tick, and before
 * anything uses or saves the jobs. Returns false while the world can't be read yet.
 */
function loadJobs(): boolean {
  if (loaded) return true;
  let raw: unknown;
  try {
    raw = world.getDynamicProperty(JOBS_PROPERTY);
  } catch {
    return false; // too early: the world isn't loaded yet
  }
  loaded = true;
  safe("kit resume", () => resumeJobs(raw));
  return true;
}

function resumeJobs(raw: unknown): void {
  if (typeof raw !== "string") return;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    data = [];
  }
  for (const j of Array.isArray(data) ? data : []) {
    const bp = blueprintOf(String(j?.b));
    const numbers = [j?.x, j?.y, j?.z, j?.p, j?.l].every((n) => typeof n === "number" && Number.isFinite(n));
    if (!bp || !numbers || !CARDINALS.includes(j.f) || typeof j.d !== "string" || jobs.length >= MAX_JOBS) continue;
    if (![CLEAR, FOUNDATION, BUILD, DEMOLISH].includes(j.p) || j.l < 0 || j.l >= sizeOf(bp)[2]) continue;
    if (jobs.some((o) => o.dimension === j.d && o.origin.x === j.x && o.origin.y === j.y && o.origin.z === j.z)) continue;
    const o = j.o;
    const options: BuiltOptions | undefined = o && typeof o === "object" ? { floors: o.floors === 2 ? 2 : 1, garage: o.garage === true, ...residents(o.people ?? (o.resident === true ? 1 : 0), o.kids), car: CAR_COLOURS.includes(o.car) ? o.car : null, ...houseColours(o) } : undefined;
    const index = typeof j.i === "number" && Number.isInteger(j.i) && j.i >= 0 ? j.i : 0;
    jobs.push({ bp, dimension: j.d, origin: { x: j.x, y: j.y, z: j.z }, facing: j.f, phase: j.p, layer: j.l, index, wait: 0, asleep: false, perms: new Map(), errors: 0, ...(j.p === DEMOLISH ? { tree: [] } : {}), ...(options ? { options } : {}) });
  }
  saveJobs();
  startTicker();
}

function startTicker(): void {
  if (ticker === undefined && jobs.length > 0) ticker = system.runInterval(tick, 1);
}

function tick(): void {
  let budget = WORK_PER_TICK;
  let active = 0;
  for (const job of [...jobs]) {
    if (job.wait > 0) {
      job.wait--;
      if (!job.asleep) active++;
      continue;
    }
    if (active >= MAX_ACTIVE) continue; // waits its turn
    active++;
    try {
      budget -= work(job, budget);
    } catch (err) {
      // Something went wrong outside a cell (cells look after themselves in work()): never give up on the building,
      // look again later without holding up the others.
      job.wait = RETRY_TICKS;
      job.asleep = true;
      safe("kit build", () => {
        throw err;
      });
    }
  }
  if (jobs.length === 0 && ticker !== undefined) {
    system.clearRun(ticker);
    ticker = undefined;
  }
}

function drop(job: Job): void {
  const i = jobs.indexOf(job);
  if (i >= 0) jobs.splice(i, 1);
  saveJobs();
}

/** Works on a job until the budget is used up, its layer is done, or its place turns out not to be loaded. Returns the work done. */
function work(job: Job, budget: number): number {
  const [cols, rows, layers] = sizeOf(job.bp);
  const dimension = world.getDimension(job.dimension);
  let used = 0;
  while (used < budget) {
    if (!job.tree) {
      // Carrying on after the world was closed: the trees in the way are looked up again (only whole, sure trees).
      const found = survey(job.bp, dimension, job.origin, job.facing);
      if (found.problem === "notLoaded") {
        job.wait = RETRY_TICKS;
        job.asleep = true;
        return used;
      }
      job.tree = found.problem === "none" ? found.tree : [];
    }
    if (job.tree.length > 0) {
      // The trees in the way go first, top down.
      used += clearTree(job, dimension);
      continue;
    }
    if (job.index >= cols * rows) {
      // The layer is done.
      job.index = 0;
      if (job.phase === CLEAR) {
        if (--job.layer < 0) {
          job.phase = FOUNDATION;
          job.layer = 0;
        }
      } else if (job.phase === FOUNDATION) {
        job.phase = BUILD;
        job.layer = 0;
      } else if (job.phase === DEMOLISH) {
        demolishEffects(job, dimension);
        if (--job.layer < 0) {
          finishDemolition(job, dimension);
          return used;
        }
        job.wait = LAYER_TICKS;
      } else {
        layerEffects(job, dimension);
        if (++job.layer >= layers) {
          finish(job, dimension);
          return used;
        }
        job.wait = LAYER_TICKS;
      }
      saveJobs();
      if (job.wait > 0) return used;
      continue;
    }
    const col = job.index % cols;
    const row = Math.floor(job.index / cols);
    let cost: number;
    try {
      cost =
        job.phase === CLEAR ? clearCell(job, dimension, col, row)
        : job.phase === FOUNDATION ? foundCell(job, dimension, col, row)
        : job.phase === DEMOLISH ? demolishCell(job, dimension, col, row)
        : buildCell(job, dimension, col, row);
    } catch (err) {
      // One cell that can't be done must not stop the building: a few tries, then it is left out.
      safe("kit cell", () => {
        throw err;
      });
      if (++job.errors < CELL_TRIES) {
        job.wait = RETRY_TICKS;
        return used + 1;
      }
      cost = 1;
    }
    if (cost < 0) {
      // Not loaded (the players walked away): look again later, from this cell (saved, for a world closed meanwhile).
      job.wait = RETRY_TICKS;
      if (!job.asleep) {
        job.asleep = true;
        saveJobs();
      }
      return used;
    }
    job.asleep = false;
    job.errors = 0;
    used += cost;
    job.index++;
  }
  return used;
}

/** Clear: natural blocks where the building and its rooms will be. The ground layer is only dug out where the blueprint has air. */
function clearCell(job: Job, dimension: Dimension, col: number, row: number): number {
  const ch = charAt(job.bp, col, row, job.layer);
  if (ch === KEEP || (job.layer === 0 && ch !== AIR)) return 0;
  const b = blockAt(dimension, worldPos(job.bp, job.origin, job.facing, [col, row, job.layer]));
  if (!b) return -1;
  if (b.isAir || !isNatural(b)) return 1;
  b.setType("minecraft:air");
  return SET_COST;
}

/** Clears the next block of the trees in the way (found by scanTrees before the build started). Returns the work done. */
function clearTree(job: Job, dimension: Dimension): number {
  const at = job.tree?.shift();
  const b = at ? blockAt(dimension, at) : undefined;
  if (!b || !(isTrunk(b) || isFoliage(b))) return 1;
  b.setType("minecraft:air");
  return SET_COST;
}

/** Foundation: under every block of the ground layer, fill air, water and plants down to the ground (at most FOUNDATION_DEPTH). */
function foundCell(job: Job, dimension: Dimension, col: number, row: number): number {
  const ch = charAt(job.bp, col, row, 0);
  if (ch === KEEP || ch === AIR) return 0;
  const perm = permFor(job, "foundation", job.bp.foundation);
  if (!perm) return 0;
  const top = worldPos(job.bp, job.origin, job.facing, [col, row, 0]);
  const min = dimension.heightRange.min;
  let cost = 0;
  for (let d = 1; d <= FOUNDATION_DEPTH && top.y - d >= min; d++) {
    const b = blockAt(dimension, { x: top.x, y: top.y - d, z: top.z });
    if (!b) return -1;
    cost++;
    if (!b.isAir && !isSoft(b)) break; // solid ground
    b.setPermutation(perm);
    cost += SET_COST;
  }
  return cost;
}

/** Build: place the cell's block, unless it's already there or a player put something else there meanwhile. */
function buildCell(job: Job, dimension: Dimension, col: number, row: number): number {
  const ch = charAt(job.bp, col, row, job.layer);
  if (ch === KEEP || ch === AIR) return 0;
  const entry = job.bp.palette[ch];
  if (!entry) return 0;
  const perm = permFor(job, ch, entry, entry.fallback, entry.part);
  if (!perm) return 0;
  const b = blockAt(dimension, worldPos(job.bp, job.origin, job.facing, [col, row, job.layer]));
  if (!b) return -1;
  if (b.typeId === perm.type.id || !(b.isAir || isNatural(b))) return 1;
  if (failAt === keyOf(b.location)) throw new Error(`test: can't place ${perm.type.id} at ${failAt}`);
  // Core's custom components run for this like for a player placing the block: multi-block pieces
  // fill their other cells, couches and rugs join their neighbours.
  b.setPermutation(perm);
  return SET_COST;
}

/**
 * What to place for a palette entry: the block itself, or its fallback when the game doesn't know the block.
 * A `part` cell is filled by its multi-block anchor, so it only gets something (the fallback) when the block is unknown.
 */
function permFor(job: Job, key: string, spec: Spec, fallback?: Spec, part = false): BlockPermutation | undefined {
  if (job.perms.has(key)) return job.perms.get(key);
  const known = resolve(spec, job.facing);
  const perm = known ? (part ? undefined : known) : fallback ? resolve(fallback, job.facing) : undefined;
  job.perms.set(key, perm);
  return perm;
}

/** A knock and a sparkle on the corners and sides of the layer that just went up. */
function layerEffects(job: Job, dimension: Dimension): void {
  safe("kit layer effects", () => {
    const [cols, rows, layers] = sizeOf(job.bp);
    const mid = worldPos(job.bp, job.origin, job.facing, [Math.floor(cols / 2), Math.floor(rows / 2), job.layer]);
    dimension.playSound(LAYER_SOUND, mid, { volume: 1, pitch: 0.8 + (0.8 * job.layer) / layers });
    for (const c of [0, Math.floor(cols / 2), cols - 1])
      for (const r of [0, Math.floor(rows / 2), rows - 1]) {
        const p = worldPos(job.bp, job.origin, job.facing, [c, r, job.layer]);
        dimension.spawnParticle(LAYER_PARTICLE, { x: p.x + 0.5, y: p.y + 1.1, z: p.z + 0.5 });
      }
  });
}

/**
 * The animals move in: each pen (pensOf) is topped up to its count with grown animals, on free floor (air to stand
 * in, ground under it), spread over the pen. Animals of the pen's kind that are already in it count, so a farm that
 * is built again on the same spot (after the Wrecking Ball took it down: its animals stay), or finished twice, never
 * doubles them.
 */
function moveIn(dimension: Dimension, pen: PenBox): void {
  const { min, max } = pen;
  // The query box is a block wider than the pen on every side; what counts is whose feet are in the pen.
  const near = dimension.getEntities({ type: pen.type, location: { x: min.x - 1, y: min.y - 1, z: min.z - 1 }, volume: { x: max.x - min.x + 3, y: max.y - min.y + 3, z: max.z - min.z + 3 } });
  const here = near.filter((e) => {
    const at = e.location;
    return Math.floor(at.x) >= min.x && Math.floor(at.x) <= max.x && Math.floor(at.z) >= min.z && Math.floor(at.z) <= max.z && Math.floor(at.y) >= min.y && Math.floor(at.y) <= max.y;
  }).length;
  const missing = pen.count - here;
  if (missing <= 0) return;
  const free: Vector3[] = [];
  for (let x = min.x; x <= max.x; x++)
    for (let z = min.z; z <= max.z; z++) {
      const ground = blockAt(dimension, { x, y: min.y - 1, z });
      const room = Array.from({ length: max.y - min.y + 1 }, (_, dy) => blockAt(dimension, { x, y: min.y + dy, z }));
      if (ground && !ground.isAir && !ground.isLiquid && room.every((b) => b?.isAir)) free.push({ x: x + 0.5, y: min.y, z: z + 0.5 });
    }
  for (let i = 0; i < missing && free.length > 0; i++) {
    // initialPersistence: a vanilla farm animal a script spawns is not persistent, and despawns (minecraft:despawn,
    // despawn_from_distance) once the player goes far enough away: every pen empty when they come back.
    const animal = dimension.spawnEntity(pen.type, free[Math.floor(((i + 0.5) * free.length) / missing)], { initialPersistence: true });
    animal.addTag(ANIMAL_TAG);
    if (animal.getComponent("minecraft:is_baby")) animal.triggerEvent(GROW_UP_EVENT);
  }
}

/**
 * The House Kit's car: a family car (Cooper City Cars) in its colour on the blueprint's parking spot, nose to the
 * front. Nothing without Cooper City Cars, or when a family car already stands there (a house built again on its old
 * spot: the car stayed when the Wrecking Ball took the house down). Returns whether a car came.
 */
function parkCar(dimension: Dimension, bp: Blueprint, origin: Vector3, facing: Cardinal, colour: string): boolean {
  if (!bp.parking || !EntityTypes.get(FAMILY_CAR)) return false;
  const o = cellOffset(bp, [bp.parking[0], bp.parking[1], bp.kit[2]], facing);
  const at = { x: origin.x + o.x + 0.5, y: origin.y + o.y, z: origin.z + o.z + 0.5 };
  if (dimension.getEntities({ type: FAMILY_CAR, location: at, maxDistance: CAR_NEAR }).length > 0) return false;
  dimension.spawnEntity(FAMILY_CAR, at, { initialRotation: YAW[facing], spawnEvent: `furn:${colour}` });
  return true;
}

/**
 * A vehicle is parked: only when its add-on is on (Cooper City Cars: without it the type is unknown and nothing
 * happens, no error), and only when none of its kind stands near its spot already.
 */
function park(dimension: Dimension, vehicle: ParkedVehicle): void {
  if (!EntityTypes.get(vehicle.type)) return;
  const near = dimension.getEntities({ type: vehicle.type, location: vehicle.location, maxDistance: VEHICLE_REACH });
  if (near.length > 0) return;
  // initialPersistence: the vehicle type comes from the blueprint, so the spawns test (tools/test/cooper-city-spawns.test.mjs) can't know it is one of
  // Cooper City's own persistent cars; asking for it here is harmless and keeps any vehicle a blueprint names.
  const car = dimension.spawnEntity(vehicle.type, vehicle.location, { initialPersistence: true });
  car.setRotation({ x: 0, y: vehicle.yaw });
  car.addTag(VEHICLE_TAG);
}

function finish(job: Job, dimension: Dimension): void {
  drop(job);
  const { bp, origin, facing, options } = job;
  // Remembered, so the Wrecking Ball can take it down again (and only what was built by a kit).
  saveRecords(addRecord(loadRecords(), { b: bp.id, d: dimension.id, x: origin.x, y: origin.y, z: origin.z, f: facing, ...(options ? { o: shortOptions(options) } : {}) }));
  standing.delete(`${dimension.id}|${keyOf(origin)}`);
  safe("kit done effects", () => dimension.playSound(DONE_SOUND, origin));
  if (job.player?.isValid) job.player.sendMessage(MESSAGES.done(bp.name));
  const pens = pensOf(bp, origin, facing);
  for (const pen of pens) safe("kit animals", () => moveIn(dimension, pen));
  const car = options?.car;
  if (car) safe("kit car", () => void parkCar(dimension, bp, origin, facing, car));
  for (const vehicle of vehiclesOf(bp, origin, facing)) safe("kit vehicles", () => park(dimension, vehicle));
  // The hook for the townspeople (Cooper City Life): where the building is, where its worker stands, and a farm's pens.
  const message: BuiltMessage = { blueprint: bp.id, dimension: dimension.id, kit: origin, facing, job: bp.worker.job, worker: worldPos(bp, origin, facing, bp.worker.spot) };
  if (bp.animals) message.pens = pens;
  if (options) message.options = options;
  safe("kit built event", () => system.sendScriptEvent(BUILT_EVENT, JSON.stringify(message)));
}

// ===== the record of finished buildings =====
let records: BuildingRecord[] | undefined;

/** The finished buildings (read from the world once, then kept here). */
function loadRecords(): BuildingRecord[] {
  if (records) return records;
  try {
    records = parseRecords(world.getDynamicProperty(RECORDS_PROPERTY), blueprintOf);
  } catch {
    return []; // the world isn't ready yet: look again next time
  }
  return records;
}

function saveRecords(next: BuildingRecord[]): void {
  records = next;
  safe("kit records save", () => world.setDynamicProperty(RECORDS_PROPERTY, next.length > 0 ? serializeRecords(next) : undefined));
}

/** A finished building of the record. */
export interface Building {
  bp: Blueprint;
  dimension: string;
  /** Where its kit stood, and the way its front faces. */
  origin: Vector3;
  facing: Cardinal;
}

const recordKey = (r: BuildingRecord): string => `${r.d}|${r.x},${r.y},${r.z}`;
const standing = new Map<string, { ok: boolean; tick: number }>();
const ownBlocks = new Map<string, number>();

/**
 * Does the recorded building still stand: are at least STANDING_SHARE of its own blocks (above the ground layer)
 * where the kit put them? Undefined while part of it isn't loaded. The answer is kept for STANDING_TICKS unless `fresh`.
 */
function isStanding(dimension: Dimension, r: BuildingRecord, fresh = false): boolean | undefined {
  const bp = blueprintOf(r.b);
  if (!bp) return false;
  const key = recordKey(r);
  const known = standing.get(key);
  if (!fresh && known && system.currentTick - known.tick < STANDING_TICKS) return known.ok;
  const [cols, rows, layers] = sizeOf(bp);
  const own = (col: number, row: number, layer: number): boolean => {
    const ch = charAt(bp, col, row, layer);
    return ch !== KEEP && ch !== AIR && bp.palette[ch] !== undefined;
  };
  let total = ownBlocks.get(bp.id);
  if (total === undefined) {
    total = 0;
    for (let layer = 1; layer < layers; layer++) for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) if (own(col, row, layer)) total++;
    ownBlocks.set(bp.id, total);
  }
  const need = Math.max(1, Math.ceil(total * STANDING_SHARE));
  let have = 0;
  let ok = false;
  scan: for (let layer = 1; layer < layers; layer++)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!own(col, row, layer)) continue;
        const b = blockAt(dimension, worldPos(bp, r, r.f, [col, row, layer]));
        if (!b) return undefined;
        if (isOurs(bp, charAt(bp, col, row, layer), b) && ++have >= need) {
          ok = true;
          break scan;
        }
      }
  standing.set(key, { ok, tick: system.currentTick });
  return ok;
}

/** The finished, recorded building that the block at `at` belongs to (its walls, rooms and yard; see footprintCells),
 *  if it still stands. */
export function buildingAt(dimension: Dimension, at: Vector3): Building | undefined {
  const r = recordsAt(loadRecords(), dimension.id, at, blueprintOf).find((r) => isStanding(dimension, r) === true);
  const bp = r ? blueprintOf(r.b) : undefined;
  return r && bp ? { bp, dimension: r.d, origin: { x: r.x, y: r.y, z: r.z }, facing: r.f } : undefined;
}

/**
 * A Wrecking Ball tap on the block at `at`: recorded buildings there that no longer stand (broken down by hand) are
 * taken off the record, and furn:kit_removed is sent for each, as for a building the Wrecking Ball took down.
 */
export function forgetFallen(dimension: Dimension, at: Vector3): void {
  for (const r of recordsAt(loadRecords(), dimension.id, at, blueprintOf)) {
    if (isStanding(dimension, r, true) !== false || workAt(dimension, { origin: r })) continue;
    saveRecords(removeRecord(loadRecords(), r.d, r));
    standing.delete(recordKey(r));
    const message: RemovedMessage = { blueprint: r.b, dimension: r.d, kit: { x: r.x, y: r.y, z: r.z }, facing: r.f };
    safe("kit removed event", () => system.sendScriptEvent(REMOVED_EVENT, JSON.stringify(message)));
  }
}

/** How many finished buildings are remembered. */
export const buildingCount = (): number => loadRecords().length;
/** How many finished buildings of one blueprint are remembered (the mayor's report counts the banks). */
export const builtCount = (blueprint: string): number => loadRecords().filter((r) => r.b === blueprint).length;

/** What the builders are doing right now with the building whose kit stands (or stood) at `origin`, or that the block `at` belongs to. */
export function workAt(dimension: Dimension, where: { origin: Vector3 } | { at: Vector3 }): { bp: Blueprint; demolishing: boolean } | undefined {
  loadJobs();
  const job = jobs.find((j) => j.dimension === dimension.id && ("origin" in where ? keyOf(j.origin) === keyOf(where.origin) : inFootprint(j.bp, j.origin, j.facing, where.at)));
  return job ? { bp: job.bp, demolishing: job.phase === DEMOLISH } : undefined;
}

// ===== taking a building down (the Wrecking Ball) =====
/** Is the block there the one the blueprint put in this cell (or its stand-in)? Only the type counts: states change when couches join, lights are switched on. */
function isOurs(bp: Blueprint, ch: string, b: Block): boolean {
  const entry = ch === AIR || ch === KEEP ? undefined : bp.palette[ch];
  return entry !== undefined && (b.typeId === entry.id || b.typeId === entry.fallback?.id);
}

const middleOf = (b: Block): Vector3 => ({ x: b.location.x + 0.5, y: b.location.y + 0.5, z: b.location.z + 0.5 });

/** What is inside a chest, barrel or furnace comes out as items (and is taken out of the block, so nothing comes out twice). */
function spill(dimension: Dimension, b: Block): void {
  const container = b.getComponent("minecraft:inventory")?.container;
  if (!container) return;
  for (let slot = 0; slot < container.size; slot++) {
    const item = container.getItem(slot);
    if (!item) continue;
    container.setItem(slot, undefined);
    dimension.spawnItem(item, middleOf(b));
  }
}

/**
 * A block that isn't the building's (something a player put in it): it pops off as items, like breaking it, so
 * nothing is lost. `setblock ... destroy` is the game's own breaking: the block's drops, and what is in a chest.
 * (Glass and the like drop nothing, as when broken by hand.) If the command can't (drops are switched off in the
 * world), the block is handed over as an item by the script instead.
 */
function pop(dimension: Dimension, b: Block): void {
  const { x, y, z } = b.location;
  if (world.gameRules.doTileDrops) {
    try {
      dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
    } catch {
      // by hand, below
    }
    if (b.isAir) return;
  }
  spill(dimension, b);
  const item = b.getItemStack(1);
  const at = middleOf(b);
  b.setType("minecraft:air");
  if (item) dimension.spawnItem(item, at);
}

/** Other recorded buildings, still standing, that have blocks in this one's box (a house in the yard of a farm): looked up once per job. */
function othersOf(job: Job, dimension: Dimension): BuildingRecord[] {
  if (job.others) return job.others;
  const reach = (bp: Blueprint): number => Math.max(...sizeOf(bp));
  job.others = loadRecords().filter((r) => {
    const bp = blueprintOf(r.b);
    if (!bp || r.d !== job.dimension || keyOf(r) === keyOf(job.origin)) return false;
    const far = reach(bp) + reach(job.bp);
    return Math.abs(r.x - job.origin.x) <= far && Math.abs(r.y - job.origin.y) <= far && Math.abs(r.z - job.origin.z) <= far && isStanding(dimension, r, true) === true;
  });
  return job.others;
}

/**
 * Take down: one cell of the building. Never anything outside the building's own cells (footprintCells).
 *   - the blueprint's own block: gone, no drop (what is in its chests and barrels comes out as items);
 *   - air: nothing; plants, snow, water that got in: gone;
 *   - anything else (what a player put in the building): popped as items, see pop();
 *   - the ground layer: the same, then grass again. The foundation under it stays;
 *   - a block that also belongs to another recorded building: left alone, it is theirs.
 */
function demolishCell(job: Job, dimension: Dimension, col: number, row: number): number {
  const { bp, layer } = job;
  const ch = charAt(bp, col, row, layer);
  if (ch === KEEP) return 0;
  const at = worldPos(bp, job.origin, job.facing, [col, row, layer]);
  const b = blockAt(dimension, at);
  if (!b) return -1;
  if (recordAt(othersOf(job, dimension), job.dimension, at, blueprintOf)) return 1;
  const ours = isOurs(bp, ch, b);
  if (layer === 0) {
    if (b.typeId === DEMOLISHED_GROUND) return 1;
    if (ours) spill(dimension, b);
    else if (!b.isAir && !isNatural(b)) pop(dimension, b);
    b.setType(DEMOLISHED_GROUND);
    return SET_COST;
  }
  if (b.isAir) return 1;
  // A lantern of the building hanging from this block would fall off as an item: it goes first.
  const below = layer > 1 ? blockAt(dimension, { x: at.x, y: at.y - 1, z: at.z }) : undefined;
  if (below && isOurs(bp, charAt(bp, col, row, layer - 1), below) && below.permutation.getState(HANGING_STATE as never) === true) below.setType("minecraft:air");
  if (ours) {
    spill(dimension, b);
    b.setType("minecraft:air");
  } else if (isNatural(b)) b.setType("minecraft:air");
  else pop(dimension, b);
  return SET_COST;
}

/** A thud and a puff of dust on the corners and sides of the layer that just went. */
function demolishEffects(job: Job, dimension: Dimension): void {
  safe("kit demolish effects", () => {
    const [cols, rows, layers] = sizeOf(job.bp);
    const mid = worldPos(job.bp, job.origin, job.facing, [Math.floor(cols / 2), Math.floor(rows / 2), job.layer]);
    dimension.playSound(DEMOLISH_LAYER_SOUND, mid, { volume: 0.8, pitch: 0.6 + (0.5 * job.layer) / layers });
    for (const c of [0, Math.floor(cols / 2), cols - 1])
      for (const r of [0, Math.floor(rows / 2), rows - 1]) {
        const p = worldPos(job.bp, job.origin, job.facing, [c, r, job.layer]);
        dimension.spawnParticle(DEMOLISH_PARTICLE, { x: p.x + 0.5, y: p.y + 0.6, z: p.z + 0.5 });
      }
  });
}

/** The kit goes back to the player (survival and creative); to the ground where it stood when they have no room or are gone. */
function giveKitBack(bp: Blueprint, dimension: Dimension, origin: Vector3, player?: Player): "given" | "dropped" | "none" {
  let kit: ItemStack | undefined;
  try {
    kit = new ItemStack(KIT_PREFIX + (bp.variantOf ?? bp.id), 1);
  } catch {
    return "none"; // no such kit (the Town add-on is off, or the GameTests' hut)
  }
  let how: "given" | "dropped" = "dropped";
  try {
    const container = player?.isValid ? player.getComponent("minecraft:inventory")?.container : undefined;
    if (container) {
      kit = container.addItem(kit);
      how = kit ? "dropped" : "given";
    }
  } catch {
    // dropped, below
  }
  if (kit) dimension.spawnItem(kit, { x: origin.x + 0.5, y: origin.y + 0.5, z: origin.z + 0.5 });
  return how;
}

function finishDemolition(job: Job, dimension: Dimension): void {
  drop(job);
  const { bp, origin, facing } = job;
  saveRecords(removeRecord(loadRecords(), dimension.id, origin));
  standing.delete(`${dimension.id}|${keyOf(origin)}`);
  safe("kit demolished effects", () => dimension.playSound(DEMOLISH_DONE_SOUND, origin));
  // The townspeople's side (Cooper City Life): the building of that furn:kit_built message is gone.
  const message: RemovedMessage = { blueprint: bp.id, dimension: dimension.id, kit: origin, facing };
  safe("kit removed event", () => system.sendScriptEvent(REMOVED_EVENT, JSON.stringify(message)));
  const kit = { went: "none" };
  safe("kit back", () => {
    kit.went = giveKitBack(bp, dimension, origin, job.player);
  });
  if (job.player?.isValid) job.player.sendMessage(MESSAGES.demolishDone(bp.name) + (kit.went === "given" ? MESSAGES.kitBack : kit.went === "dropped" ? MESSAGES.kitOnGround : ""));
}

/**
 * Starts taking down the recorded building whose kit stood at `origin`: top layer first, a layer at a time, only its
 * own cells. Refuses (and changes nothing) when no such building is recorded, when it is still being built or is
 * already coming down, when part of it isn't loaded, or when it no longer stands (isStanding). Tells `player` what happens; they get the kit back at the
 * end. Returns whether it started.
 */
export function startDemolition(dimension: Dimension, origin: Vector3, player?: Player): boolean {
  const tell = (message: string): void => {
    if (player?.isValid) player.sendMessage(message);
  };
  const record = findRecord(loadRecords(), dimension.id, origin);
  const bp = record ? blueprintOf(record.b) : undefined;
  const busy = workAt(dimension, { origin });
  if (busy) {
    tell(busy.demolishing ? MESSAGES.comingDown(busy.bp.name) : MESSAGES.stillBuilding(busy.bp.name));
    return false;
  }
  if (!record || !bp) {
    tell(MESSAGES.notRecorded);
    return false;
  }
  loadJobs();
  const stale = jobs.length >= MAX_JOBS ? jobs.find((j) => j.asleep) : undefined;
  if (jobs.length >= MAX_JOBS && !stale) {
    tell(MESSAGES.busy);
    return false;
  }
  // Every column of the building must be loaded before anything changes.
  const [cols, rows, layers] = sizeOf(bp);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++)
      for (const layer of [0, layers - 1])
        if (!blockAt(dimension, worldPos(bp, origin, record.f, [col, row, layer]))) {
          tell(MESSAGES.demolishNotLoaded(bp.name));
          return false;
        }
  if (isStanding(dimension, record, true) !== true) {
    tell(MESSAGES.fallen(bp.name));
    return false;
  }
  if (stale) drop(stale);
  const queued = jobs.filter((j) => !j.asleep).length >= MAX_ACTIVE;
  jobs.push({ bp, dimension: dimension.id, origin: { ...origin }, facing: record.f, phase: DEMOLISH, layer: layers - 1, index: 0, wait: 0, asleep: false, player, perms: new Map(), errors: 0, tree: [] });
  saveJobs();
  startTicker();
  tell(queued ? MESSAGES.demolishQueued(bp.name) : MESSAGES.demolishStart(bp.name));
  safe("kit demolish start effects", () => dimension.playSound(DEMOLISH_START_SOUND, origin));
  return true;
}

// ===== starting a build =====
/** Painted houses (blueprint ids with a colour code, house-options.ts), made once each. */
const painted = new Map<string, Blueprint>();

export function blueprintOf(id: string): Blueprint | undefined {
  if (id.includes("~")) {
    const known = painted.get(id);
    if (known) return known;
    const p = parsePaintedId(id);
    const plain = p ? blueprintOf(p.id) : undefined;
    // Only a house is painted.
    if (!p || !plain || (plain.id !== "house" && plain.variantOf !== "house")) return undefined;
    const bp = paintedBlueprint(plain, p.colours);
    painted.set(id, bp);
    return bp;
  }
  return Object.hasOwn(BLUEPRINTS, id) ? BLUEPRINTS[id] : Object.hasOwn(HOUSE_VARIANTS, id) ? HOUSE_VARIANTS[id] : id === SELFTEST.id ? SELFTEST : id === SELFTEST_BIG.id ? SELFTEST_BIG : undefined;
}

/** blocked: `blockers` are in the way; `building` names the other kit building they belong to (see overlap()). */
type Survey = { problem: "none"; tree: Vector3[] } | { problem: "notLoaded" } | { problem: "outOfWorld" } | { problem: "blocked"; blockers: Block[]; tree?: boolean; building?: string };
/** What checkSpot() found: a Survey, or a build that is already rising there (or a building coming down there), or a player standing where a wall goes. */
export type Spot = Survey | { problem: "underway" } | { problem: "player"; who: Player };

/** Looks at every cell the building touches: only air and natural blocks may be there, the kit itself, and trees that
 *  scanTrees is sure about (their blocks come back in `tree`). Changes nothing. */
function survey(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal): Survey {
  const [cols, rows, layers] = sizeOf(bp);
  const { min, max } = dimension.heightRange;
  if (origin.y - bp.kit[2] < min || origin.y - bp.kit[2] + layers - 1 > max) return { problem: "outOfWorld" };
  const blockers: Block[] = [];
  const wood: Block[] = [];
  const caps: Block[] = [];
  for (let layer = 0; layer < layers; layer++)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (charAt(bp, col, row, layer) === KEEP) continue;
        const at = worldPos(bp, origin, facing, [col, row, layer]);
        const b = blockAt(dimension, at);
        if (!b) return { problem: "notLoaded" };
        const isKit = at.x === origin.x && at.y === origin.y && at.z === origin.z && b.typeId === KIT_PREFIX + bp.id;
        if (b.isAir || isNatural(b) || isKit) continue;
        if (isTrunk(b)) wood.push(b);
        else if (CAPS.has(b.typeId)) caps.push(b);
        else blockers.push(b);
      }
  if (blockers.length > 0) return { problem: "blocked", blockers };
  if (wood.length === 0 && caps.length === 0) return { problem: "none", tree: [] };
  const trees = scanTrees(dimension, wood, origin);
  if (trees === "notLoaded") return { problem: "notLoaded" };
  if (trees.built) return { problem: "blocked", blockers: trees.built, tree: true };
  // A mushroom cap in the spot only goes with its mushroom.
  const loose = caps.filter((b) => !trees.blocks.has(keyOf(b.location)));
  if (loose.length > 0) return { problem: "blocked", blockers: loose, tree: true };
  // Top down, so nothing hangs in the air for long.
  return { problem: "none", tree: [...trees.blocks.values()].sort((a, b) => b.y - a.y) };
}

type Box = { min: Vector3; max: Vector3 };
/** The world box of every cell of a building (all layers). */
function boxOf(bp: Blueprint, origin: Vector3, facing: Cardinal): Box {
  const [cols, rows, layers] = sizeOf(bp);
  const a = cellOffset(bp, [0, 0, 0], facing);
  const b = cellOffset(bp, [cols - 1, rows - 1, layers - 1], facing);
  return {
    min: { x: origin.x + Math.min(a.x, b.x), y: origin.y + Math.min(a.y, b.y), z: origin.z + Math.min(a.z, b.z) },
    max: { x: origin.x + Math.max(a.x, b.x), y: origin.y + Math.max(a.y, b.y), z: origin.z + Math.max(a.z, b.z) },
  };
}
const meets = (a: Box, b: Box): boolean => a.min.x <= b.max.x && b.min.x <= a.max.x && a.min.y <= b.max.y && b.min.y <= a.max.y && a.min.z <= b.max.z && b.min.z <= a.max.z;
const inBox = (box: Box, p: Vector3): boolean => p.x >= box.min.x && p.x <= box.max.x && p.y >= box.min.y && p.y <= box.max.y && p.z >= box.min.z && p.z <= box.max.z;

/**
 * Cells of this building that belong to another kit building: one rising or coming down (survey() can't see the blocks
 * it hasn't placed yet: two kits tapped one after the other built into each other), or a finished one that still
 * stands (its rooms and yard are its own, even where they are air). Buildings may touch, never share a cell; only
 * air on air is fine (two yards). The blocks there come back as `blockers`, so the map is red on those columns.
 */
function overlap(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal): Survey | undefined {
  const box = boxOf(bp, origin, facing);
  const others: { bp: Blueprint; origin: Vector3; facing: Cardinal; box: Box; record?: BuildingRecord }[] = [];
  for (const j of jobs) {
    if (j.dimension !== dimension.id) continue;
    const b = boxOf(j.bp, j.origin, j.facing);
    if (meets(box, b)) others.push({ bp: j.bp, origin: j.origin, facing: j.facing, box: b });
  }
  for (const r of loadRecords()) {
    const rbp = r.d === dimension.id ? blueprintOf(r.b) : undefined;
    if (!rbp) continue;
    const b = boxOf(rbp, r, r.f);
    if (meets(box, b)) others.push({ bp: rbp, origin: { x: r.x, y: r.y, z: r.z }, facing: r.f, box: b, record: r });
  }
  if (others.length === 0) return undefined;
  const [cols, rows, layers] = sizeOf(bp);
  const blockers: Block[] = [];
  let building: string | undefined;
  /** A recorded building that was broken down by hand is no longer in the way (undefined, not loaded: it is). */
  const fallen = new Map<BuildingRecord, boolean>();
  for (let layer = 0; layer < layers; layer++)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const ch = charAt(bp, col, row, layer);
        if (ch === KEEP) continue;
        const at = worldPos(bp, origin, facing, [col, row, layer]);
        const other = others.find((o) => {
          if (!inBox(o.box, at)) return false;
          const [c, r, l] = offsetCell(o.bp, { x: at.x - o.origin.x, y: at.y - o.origin.y, z: at.z - o.origin.z }, o.facing);
          const theirs = charAt(o.bp, c, r, l);
          if (theirs === KEEP || (theirs === AIR && ch === AIR)) return false;
          if (!o.record) return true;
          if (!fallen.has(o.record)) fallen.set(o.record, isStanding(dimension, o.record, true) === false);
          return !fallen.get(o.record);
        });
        if (!other) continue;
        const b = blockAt(dimension, at);
        if (!b) return { problem: "notLoaded" };
        blockers.push(b);
        building ??= other.bp.id === bp.id ? `another ${other.bp.name}` : `the ${other.bp.name}`;
      }
  return blockers.length > 0 ? { problem: "blocked", blockers, building } : undefined;
}

/**
 * Is the wood in the spot a tree, and all of it? Looks at the whole of it before anything is changed: the wood that
 * touches `wood` (corners count), and its leaves, vines and nests up to LEAF_REACH blocks from the wood (leaves don't
 * lead on to other wood, so the tree next door isn't part of it). It is only cleared when
 *   1. leaves that grew (or a mushroom's cap) touch the wood: a bare pillar of logs is something a player put there;
 *   2. nothing built touches it: every block around the wood (corners count) and against its leaves is air, natural
 *      ground, a plant or more tree. A log wall with a window in it, a torch on a trunk, a tree against a house: built;
 *   3. it has at most TREE_BLOCKS blocks: bigger than that and no part of it is cleared.
 * Otherwise `built` says which blocks are in the way: a refused build beats a wiped log cabin.
 */
function scanTrees(dimension: Dimension, wood: Block[], kitAt: Vector3): "notLoaded" | { blocks: Map<string, Vector3>; built?: Block[] } {
  const blocks = new Map<string, Vector3>();
  const trunks: Vector3[] = [];
  const leaves: { at: Vector3; reach: number }[] = [];
  const built: Block[] = [];
  let crown = false;
  let notLoaded = false;
  /** Looks at the 26 blocks around a block of the tree. Returns false when the tree has grown past TREE_BLOCKS. */
  const lookAround = (from: Vector3, reach: number): boolean => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          const at = { x: from.x + dx, y: from.y + dy, z: from.z + dz };
          const key = keyOf(at);
          if (blocks.has(key)) continue;
          const b = blockAt(dimension, at);
          if (!b) {
            notLoaded = true;
            continue;
          }
          if (b.isAir) continue;
          if (isTrunk(b)) {
            if (reach > 0) continue; // leaves don't lead on to wood
            blocks.set(key, at);
            trunks.push(at);
          } else if (isFoliage(b)) {
            if (reach === 0 && isCrown(b)) crown = true;
            if (reach >= LEAF_REACH) continue;
            blocks.set(key, at);
            leaves.push({ at, reach: reach + 1 });
          } else {
            // Wood: any block around it counts. Leaves: only a block right against them.
            const touches = reach === 0 || Math.abs(dx) + Math.abs(dy) + Math.abs(dz) === 1;
            const isKit = at.x === kitAt.x && at.y === kitAt.y && at.z === kitAt.z;
            if (touches && !isNatural(b) && !isKit && !built.includes(b) && built.length < BLOCKER_PUFFS) built.push(b);
          }
          if (blocks.size > TREE_BLOCKS) return false;
        }
    return true;
  };
  for (const b of wood) {
    blocks.set(keyOf(b.location), b.location);
    trunks.push(b.location);
  }
  // All the wood first, then the leaves around it, nearest first.
  for (let i = 0; i < trunks.length; i++) if (!lookAround(trunks[i], 0)) return { blocks, built: wood }; // 3. too big
  if (trunks.length > 0 && !crown) return notLoaded ? "notLoaded" : { blocks, built: wood }; // 1. no leaves: not a tree
  for (let i = 0; i < leaves.length; i++) if (!lookAround(leaves[i].at, leaves[i].reach)) return { blocks, built: wood }; // 3.
  if (notLoaded) return "notLoaded";
  return built.length > 0 ? { blocks, built } : { blocks }; // 2.
}

/** A player whose body is where a block of the building goes (standing in a room or a doorway is fine). */
function playerInTheWay(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal): Player | undefined {
  return dimension.getPlayers({ location: origin, maxDistance: PLAYER_CHECK_RADIUS }).find((p) => {
    const { x, y, z } = p.location;
    for (const dx of [-0.3, 0.3])
      for (const dz of [-0.3, 0.3])
        for (const dy of [0, 1, 1.79]) {
          const [col, row, layer] = offsetCell(bp, { x: Math.floor(x + dx) - origin.x, y: Math.floor(y + dy) - origin.y, z: Math.floor(z + dz) - origin.z }, facing);
          const ch = charAt(bp, col, row, layer);
          if (ch !== KEEP && ch !== AIR && layer > 0) return true;
        }
    return false;
  });
}

/**
 * Every check a build must pass, changing nothing: the same answer for the preview (kitplacer.ts) and for the build
 * itself, so a player sees why a spot is refused before trying. `origin` is where the kit stands or would stand.
 */
export function checkSpot(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal): Spot {
  loadJobs();
  if (jobs.some((j) => j.dimension === dimension.id && j.origin.x === origin.x && j.origin.y === origin.y && j.origin.z === origin.z)) return { problem: "underway" };
  const found = overlap(bp, dimension, origin, facing) ?? survey(bp, dimension, origin, facing);
  if (found.problem !== "none") return found;
  const who = playerInTheWay(bp, dimension, origin, facing);
  return who ? { problem: "player", who } : found;
}

/**
 * Starts a build if the spot is free. `origin` is where the kit stands (or would stand); the front of the building
 * faces `facing`. Tells `player` what happens. Returns whether the build started.
 */
export function startBuild(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal, player?: Player, options?: BuiltOptions): boolean {
  const tell = (message: Parameters<Player["sendMessage"]>[0]): void => {
    if (player?.isValid) player.sendMessage(message);
  };
  // Full: a build that is waiting for its far-away place to load makes room (it stays as far as it got); otherwise, later.
  loadJobs();
  const stale = jobs.length >= MAX_JOBS ? jobs.find((j) => j.asleep) : undefined;
  if (jobs.length >= MAX_JOBS && !stale) {
    tell(MESSAGES.busy);
    return false;
  }
  const found = checkSpot(bp, dimension, origin, facing);
  if (found.problem === "notLoaded" || found.problem === "outOfWorld" || found.problem === "underway") {
    tell(MESSAGES[found.problem](bp.name));
    return false;
  }
  if (found.problem === "blocked") {
    const first = found.blockers[0];
    tell({ rawtext: [{ text: MESSAGES.noRoomBefore(bp.name) }, found.building ? { text: found.building } : { translate: first.localizationKey }, { text: MESSAGES.noRoomAfter(first.location, found.blockers.length - 1) }] });
    safe("kit no room effects", () => {
      dimension.playSound(NO_ROOM_SOUND, origin);
      for (const b of found.blockers.slice(0, BLOCKER_PUFFS)) dimension.spawnParticle(BLOCKER_PARTICLE, { x: b.location.x + 0.5, y: b.location.y + 1.2, z: b.location.z + 0.5 });
    });
    if (found.tree) tell(MESSAGES.treeStays);
    return false;
  }
  if (found.problem === "player") {
    tell(MESSAGES.playerInWay(bp.name, found.who === player ? "You're" : `${found.who.name} is`));
    return false;
  }
  if (stale) drop(stale);
  // The kit becomes the building.
  const kit = blockAt(dimension, origin);
  if (kit?.typeId === KIT_PREFIX + bp.id) kit.setType("minecraft:air");
  const queued = jobs.filter((j) => !j.asleep).length >= MAX_ACTIVE;
  jobs.push({ bp, dimension: dimension.id, origin: { ...origin }, facing, phase: CLEAR, layer: sizeOf(bp)[2] - 1, index: 0, wait: 0, asleep: false, player, perms: new Map(), errors: 0, tree: found.tree, ...(options ? { options } : {}) });
  saveJobs();
  startTicker();
  tell(queued ? MESSAGES.queued(bp.name) : MESSAGES.start(bp.name));
  safe("kit start effects", () => dimension.playSound(START_SOUND, origin));
  return true;
}

/**
 * Builds a House Kit's house with the options (./houseoptions.ts sets it): `words` as after the facing in
 * `/scriptevent furn:build_kit house ...` ("garage", "people=2", "kids=1", "car=red"), or undefined for the player's last choices.
 */
type HouseBuilder = (dimension: Dimension, origin: Vector3, facing: Cardinal, player: Player | undefined, words: string[] | undefined) => boolean;
let houseBuilder: HouseBuilder | undefined;
export function setHouseBuilder(builder: HouseBuilder): void {
  houseBuilder = builder;
}

/** A kit block was tapped (a kit placed as a block, before kits were placed by looking): its building faces the way the kit faces (towards whoever placed it). */
function useKit(block: Block, player?: Player): void {
  const bp = block.typeId.startsWith(KIT_PREFIX) ? blueprintOf(block.typeId.slice(KIT_PREFIX.length)) : undefined;
  if (!bp) return;
  const dir = block.permutation.getState("minecraft:cardinal_direction") as unknown;
  const facing = CARDINALS.includes(dir as Cardinal) ? (dir as Cardinal) : "south";
  // A House Kit block of the old kind builds with the player's last choices (no form: it was put down long ago).
  if (houseBuilder && bp.id === "house") houseBuilder(block.dimension, block.location, facing, player, undefined);
  else startBuild(bp, block.dimension, block.location, facing, player);
}

/** `/scriptevent furn:build_kit <x> <y> <z>` (tap the kit there) or `... <blueprint> <x> <y> <z> <facing>` (no kit block needed). */
function onBuildEvent(message: string, source?: { dimension: Dimension }): void {
  const words = message.trim().split(/\s+/);
  const named = Number.isNaN(Number(words[0]));
  const [x, y, z] = words.slice(named ? 1 : 0).map((w) => Math.floor(Number(w)));
  if (![x, y, z].every(Number.isFinite)) return;
  const dimension = source?.dimension ?? world.getDimension("overworld");
  const player = source instanceof Player ? source : undefined;
  if (!named) {
    const kit = blockAt(dimension, { x, y, z });
    if (kit) useKit(kit, player);
    return;
  }
  const bp = blueprintOf(words[0]);
  const facing = words[4] as Cardinal;
  if (!bp || !CARDINALS.includes(facing)) return;
  if (houseBuilder && bp.id === "house") houseBuilder(dimension, { x, y, z }, facing, player, words.slice(5));
  else startBuild(bp, dimension, { x, y, z }, facing, player);
}

/** Where placing a block throws (the GameTests' `furn:kit_jobs fail`), or undefined. */
let failAt: string | undefined;

/** `/scriptevent furn:kit_jobs forget` / `fail <x> <y> <z>` / `fail off`: see JOBS_EVENT. */
function onJobsEvent(message: string): void {
  const [what, ...rest] = message.trim().split(/\s+/);
  if (what === "forget") {
    // What a script reload leaves: no jobs in memory, no ticker. The next look at the jobs reads them back.
    jobs.length = 0;
    if (ticker !== undefined) system.clearRun(ticker);
    ticker = undefined;
    loaded = false;
    system.run(() => safe("kit resume", () => void loadJobs()));
  } else if (what === "fail") {
    const at = rest.map((w) => Math.floor(Number(w)));
    failAt = at.length === 3 && at.every(Number.isFinite) ? keyOf({ x: at[0], y: at[1], z: at[2] }) : undefined;
  }
}

/** Called once by main.ts. */
export function registerBuildKits(): void {
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent(KIT_COMPONENT, {
      onPlayerInteract: ({ block, player }) => safe("kit tap", () => useKit(block, player)),
    });
  });
  // The saved jobs come back when the world has loaded, and on the first tick after a /reload (whichever comes first).
  world.afterEvents.worldLoad.subscribe(() => safe("kit resume", () => void loadJobs()));
  system.run(() => safe("kit resume", () => void loadJobs()));
  system.afterEvents.scriptEventReceive.subscribe(
    (e) => {
      if (e.id === BUILD_EVENT) safe("kit event", () => onBuildEvent(e.message, e.sourceEntity ?? e.sourceBlock));
      else if (e.id === JOBS_EVENT) safe("kit jobs event", () => onJobsEvent(e.message));
    },
    { namespaces: ["furn"] },
  );
}
