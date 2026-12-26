// Build kits (Cooper City Town): a kit (furn:kit_house, ...) is put where the player looks (./kitplacer.ts shows the
// layout on the ground first) and its building rises layer by layer, already furnished. This file is the builder; the
// buildings are data: ./blueprints/. main.ts calls registerBuildKits() and registerKitPlacer().
//
// A build is a "job" that a ticker works on a little every tick, so nothing lags:
//   clear (natural blocks in the way, top down; a tree whose trunk is in the way goes whole) -> foundation (fill gaps under the floor) -> build (a layer, a pause, the next).
// Jobs are saved in a world dynamic property after every layer, so a build that was cut short (the world closed,
// the chunk unloaded) carries on when the place is loaded again. Every step can be repeated safely.
import { system, world, BlockPermutation, Player, type Block, type Dimension, type Vector3 } from "@minecraft/server";
import { AIR, BLUEPRINTS, KEEP, SELFTEST, cellOffset, charAt, offsetCell, rotateStates, sizeOf, type Blueprint, type Cardinal, type Cell, type Spec } from "./blueprints/index.js";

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
 *  Built: sent when a building is finished, for other add-ons (Cooper City Life's workers): see BuiltMessage. */
const BUILD_EVENT = "furn:build_kit";
const BUILT_EVENT = "furn:kit_built";
/** World dynamic property that remembers unfinished builds. */
const JOBS_PROPERTY = "furn:build_jobs";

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
const keyOf = (p: Vector3): string => `${p.x},${p.y},${p.z}`;

/** The block there, or undefined while that place isn't loaded. */
export function blockAt(dimension: Dimension, at: Vector3): Block | undefined {
  try {
    return dimension.getBlock(at);
  } catch {
    return undefined;
  }
}

function worldPos(bp: Blueprint, origin: Vector3, facing: Cardinal, cell: Cell): Vector3 {
  const o = cellOffset(bp, cell, facing);
  return { x: origin.x + o.x, y: origin.y + o.y, z: origin.z + o.z };
}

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
}

const jobs: Job[] = [];
let ticker: number | undefined;

function saveJobs(): void {
  safe("kit save", () => {
    const data = jobs.map((j) => ({ b: j.bp.id, d: j.dimension, x: j.origin.x, y: j.origin.y, z: j.origin.z, f: j.facing, p: j.phase, l: j.layer }));
    world.setDynamicProperty(JOBS_PROPERTY, data.length > 0 ? JSON.stringify(data) : undefined);
  });
}

/** After the world loads: carry on with the builds that were cut short (each from the start of its layer). */
function resumeJobs(): void {
  const raw = world.getDynamicProperty(JOBS_PROPERTY);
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
    if (jobs.some((o) => o.dimension === j.d && o.origin.x === j.x && o.origin.y === j.y && o.origin.z === j.z)) continue;
    jobs.push({ bp, dimension: j.d, origin: { x: j.x, y: j.y, z: j.z }, facing: j.f, phase: j.p, layer: j.l, index: 0, wait: 0, asleep: false, perms: new Map(), errors: 0 });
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
      // A bug must not loop forever: give the job a few tries, then drop it.
      job.wait = RETRY_TICKS;
      if (++job.errors >= 3) {
        safe("kit build", () => {
          throw err;
        });
        drop(job);
      }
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
    const cost = job.phase === CLEAR ? clearCell(job, dimension, col, row) : job.phase === FOUNDATION ? foundCell(job, dimension, col, row) : buildCell(job, dimension, col, row);
    if (cost < 0) {
      // Not loaded (the players walked away): look again later, from this cell.
      job.wait = RETRY_TICKS;
      job.asleep = true;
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

function finish(job: Job, dimension: Dimension): void {
  drop(job);
  const { bp, origin, facing } = job;
  safe("kit done effects", () => dimension.playSound(DONE_SOUND, origin));
  if (job.player?.isValid) job.player.sendMessage(MESSAGES.done(bp.name));
  // The hook for the townspeople (Cooper City Life): where the building is and where its worker stands.
  const message: BuiltMessage = { blueprint: bp.id, dimension: dimension.id, kit: origin, facing, job: bp.worker.job, worker: worldPos(bp, origin, facing, bp.worker.spot) };
  safe("kit built event", () => system.sendScriptEvent(BUILT_EVENT, JSON.stringify(message)));
}

// ===== starting a build =====
export function blueprintOf(id: string): Blueprint | undefined {
  return Object.hasOwn(BLUEPRINTS, id) ? BLUEPRINTS[id] : id === SELFTEST.id ? SELFTEST : undefined;
}

type Survey = { problem: "none"; tree: Vector3[] } | { problem: "notLoaded" } | { problem: "outOfWorld" } | { problem: "blocked"; blockers: Block[]; tree?: boolean };
/** What checkSpot() found: a Survey, or a build that is already rising there, or a player standing where a wall goes. */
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
  if (jobs.some((j) => j.dimension === dimension.id && j.origin.x === origin.x && j.origin.y === origin.y && j.origin.z === origin.z)) return { problem: "underway" };
  const found = survey(bp, dimension, origin, facing);
  if (found.problem !== "none") return found;
  const who = playerInTheWay(bp, dimension, origin, facing);
  return who ? { problem: "player", who } : found;
}

/**
 * Starts a build if the spot is free. `origin` is where the kit stands (or would stand); the front of the building
 * faces `facing`. Tells `player` what happens. Returns whether the build started.
 */
export function startBuild(bp: Blueprint, dimension: Dimension, origin: Vector3, facing: Cardinal, player?: Player): boolean {
  const tell = (message: Parameters<Player["sendMessage"]>[0]): void => {
    if (player?.isValid) player.sendMessage(message);
  };
  // Full: a build that is waiting for its far-away place to load makes room (it stays as far as it got); otherwise, later.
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
    tell({ rawtext: [{ text: MESSAGES.noRoomBefore(bp.name) }, { translate: first.localizationKey }, { text: MESSAGES.noRoomAfter(first.location, found.blockers.length - 1) }] });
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
  jobs.push({ bp, dimension: dimension.id, origin: { ...origin }, facing, phase: CLEAR, layer: sizeOf(bp)[2] - 1, index: 0, wait: 0, asleep: false, player, perms: new Map(), errors: 0, tree: found.tree });
  saveJobs();
  startTicker();
  tell(queued ? MESSAGES.queued(bp.name) : MESSAGES.start(bp.name));
  safe("kit start effects", () => dimension.playSound(START_SOUND, origin));
  return true;
}

/** A kit block was tapped (a kit placed as a block, before kits were placed by looking): its building faces the way the kit faces (towards whoever placed it). */
function useKit(block: Block, player?: Player): void {
  const bp = block.typeId.startsWith(KIT_PREFIX) ? blueprintOf(block.typeId.slice(KIT_PREFIX.length)) : undefined;
  if (!bp) return;
  const dir = block.permutation.getState("minecraft:cardinal_direction") as unknown;
  startBuild(bp, block.dimension, block.location, CARDINALS.includes(dir as Cardinal) ? (dir as Cardinal) : "south", player);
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
  if (bp && CARDINALS.includes(facing)) startBuild(bp, dimension, { x, y, z }, facing, player);
}

/** Called once by main.ts. */
export function registerBuildKits(): void {
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent(KIT_COMPONENT, {
      onPlayerInteract: ({ block, player }) => safe("kit tap", () => useKit(block, player)),
    });
  });
  world.afterEvents.worldLoad.subscribe(() => safe("kit resume", resumeJobs));
  system.afterEvents.scriptEventReceive.subscribe(
    (e) => {
      if (e.id === BUILD_EVENT) safe("kit event", () => onBuildEvent(e.message, e.sourceEntity ?? e.sourceBlock));
    },
    { namespaces: ["furn"] },
  );
}
