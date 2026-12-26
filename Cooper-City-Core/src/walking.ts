// Walking somebody to a chosen block: the one way every Cooper City feature moves townspeople (farmers to their
// crops, shoppers to a shop, later people to a car).
//
// Stable scripts can't tell a mob where to walk, and the game's own pathfinder takes a closed Cooper City front door
// for a wall. So the script finds the way itself (pathfind.ts: A* over the blocks, spread over ticks with
// system.runJob) and then pushes the walker along it every tick (clearVelocity + applyImpulse, a hop for a step up),
// opening the front doors and the fence gates on the way. Measured in the spike of 2026-12-26: 30 of 30 arrived, also through closed doors
// at the back of a house; 0.24 ms of script a tick for 40 walkers.
//
// While it walks, the entity's component group furn:walking keeps its own wandering quiet (see the townsperson JSON).
import { system, world, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { findPath, type Cell } from "./pathfind.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** Walking speed in blocks per tick (0.1 = 2 blocks a second; the door push in townspeople.ts uses the same). */
const WALK_SPEED = 0.1;
/** There: this close (blocks, flat) to the middle of the target block, unless walkTo() is given its own reach. */
const DEFAULT_REACH = 0.4;
/** How close (blocks, flat) to a point of the way counts as there, so the next one is taken. */
const POINT_REACHED = 0.35;
/** ...and how far above or below it the feet may be (a slab is half a block). */
const POINT_HEIGHT = 0.6;
/** Upward speed of the hop onto a 1-block step (a player's jump is about 0.42), and from how far (blocks) it starts. */
const JUMP_SPEED = 0.42;
const JUMP_DISTANCE = 1.3;
/** A point this much above the feet (blocks) needs a hop. */
const JUMP_HEIGHT = 0.4;
/**
 * The downward speed a walker on the ground is given each tick (gravity adds about this much a tick). Its speed is
 * cleared every tick, so without it a walker that steps off an edge never starts to fall: it walked on through the
 * air, one block up (measured).
 */
const GROUND_PULL = 0.08;
/** On the last stretch the walker slows down: this part of the distance left per tick, never under SLOWEST. */
const SLOW_DOWN = 0.5;
const SLOWEST = 0.03;
/** Every STUCK_TICKS: moved less than STUCK_MOVE blocks? Then it is stuck and the way is worked out again from where it stands, at most MAX_REPLANS times a walk. */
const STUCK_TICKS = 30;
const STUCK_MOVE = 0.4;
const MAX_REPLANS = 3;
/** Front doors are looked for (and opened) in the walker's own block and this far ahead along its way (blocks). */
const DOOR_LOOK_AHEAD = [0, 0.8, 1.6];
const DOOR_PREFIX = "furn:front_door_";
/**
 * No way there, or stuck for good: the walker is put at the target (tryTeleport) only when no player is within this
 * many blocks of it or of the target, so nobody sees the jump. With somebody watching the walk fails instead.
 */
const NO_WATCHER_RANGE = 24;
/**
 * Blocks somebody two blocks tall walks through. Everything else is a wall (or a floor). Cooper City front doors
 * and fence gates count: the walker opens them on the way. Rugs and bath mats have no collision, and neither have
 * the crops of a field (a farmer walks between them; walking tramples nothing, only a jump onto farmland does).
 */
const WALK_THROUGH = /^minecraft:(air|short_grass|tall_grass|fern|large_fern|.*_flower|dandelion|poppy|.*tulip|.*_sapling|torch|.*_carpet|snow_layer|vine|.*_button|.*_sign|rail|.*pressure_plate|light_block.*|structure_void|wheat|carrots|potatoes|beetroot|(.*_)?fence_gate)$|^furn:front_door_|^furn:(round_)?rug_(?!floor_)|^furn:bath_mat_/;
/**
 * In the way, but nothing to stand on: fences and walls are a block and a half high (the way finder would hop onto
 * them, and the walker was stuck against the fence). Liquids are no floor either (see floor() in plan()).
 */
const NO_FOOTING = /^minecraft:((.*_)?fence|.*_wall)$/;
/**
 * Fence gates (vanilla, every wood): a closed one on the way is opened when the walker is GATE_LOOK_AHEAD blocks
 * from it, and closed again GATE_CLOSE_TICKS after the walker is out of its block (or stopped): the animals stay in.
 * Only gates a walker opened are closed; one a player left open is left open.
 * While a walker holds a gate open, no animal gets through it: every mob (not players, not townspeople) that comes
 * within GATE_KEEP_BACK blocks of the middle of the gate is put back GATE_PUT_BACK blocks from it, on the side it
 * came from (measured without this: a pig and a piglet pushed at a pen's gate were 2 blocks outside after one visit).
 */
const GATE = /^minecraft:(.*_)?fence_gate$/;
const GATE_OPEN_STATE = "open_bit";
const GATE_LOOK_AHEAD = 0.8;
const GATE_CLOSE_TICKS = 2;
const GATE_OPEN_SOUND = "open.fence_gate";
const GATE_CLOSE_SOUND = "close.fence_gate";
const GATE_FACING_STATE = "minecraft:cardinal_direction";
const GATE_KEEP_BACK = 0.9;
const GATE_PUT_BACK = 1;
const GATE_GUARD_RANGE = 2.5;
/**
 * Entities with the furn:walking component group and its events (Cooper City Life's entity JSON). The stop event
 * also puts the wandering back (groups furn:wandering / furn:kid_wandering): removing a component group takes its
 * components away for good, also the ones the entity has from the start (measured).
 */
const HAS_WALKING_GROUP = ["furn:townsperson"];
const START_EVENT = "furn:start_walking";
const STOP_EVENT = "furn:stop_walking";
/** On a walker while it walks. One that still has it when nobody walks it (the world was closed mid-walk, /reload) gets STOP_EVENT. */
const WALKING_TAG = "furn_walking";
/**
 * For commands and the GameTests: `/scriptevent furn:walk_to {"id":"<entity id>","x":1,"y":64,"z":2}` (optional
 * "reach", "speed"; without "id" the townsperson nearest to the sender, or to the place) starts a walk and tags the
 * walker furn_walk_done or furn_walk_failed when it is over. `furn:walk_stop {"id":...}` stops one.
 * `furn:walk_stats` is answered with the script event furn:walk_stats_state (JSON, see walkStats()).
 */
const WALK_TO_EVENT = "furn:walk_to";
const WALK_STOP_EVENT = "furn:walk_stop";
const WALK_STATS_EVENT = "furn:walk_stats";
const WALK_STATS_REPLY = "furn:walk_stats_state";
const DONE_TAG = "furn_walk_done";
const FAILED_TAG = "furn_walk_failed";
/** Without "id", a walker is looked for within this many blocks. */
const WALK_TO_SEARCH = 32;

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function warnOnce(label: string, err: unknown): void {
  if (warned.has(label)) return;
  warned.add(label);
  console.warn(`[Cooper City] walking ${label}: ${String(err)}`);
}
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    warnOnce(label, err);
  }
}

/** What walking needs from the rest of Core's script. */
export interface WalkingHooks {
  /**
   * A Cooper City front door (either half, open or closed) is on the walker's way, right ahead: open it if it is
   * closed, and keep it open until the walker is through (townspeople.ts: openDoorFor, which also closes it behind them).
   */
  useDoor(person: Entity, door: Block): void;
}
let hooks: WalkingHooks | undefined;

interface Walk {
  person: Entity;
  /** person.id, kept because an entity that is gone can't be asked. */
  id: string;
  target: Cell;
  reach: number;
  speed: number;
  /** The points to walk to, and which one is next. None while the way is worked out. */
  path?: Cell[];
  next: number;
  /** Which search this walk waits for: an older one that finishes later is ignored. */
  search: number;
  replans: number;
  lastCheck: { tick: number; x: number; z: number };
  over: boolean;
  resolve: (arrived: boolean) => void;
}
/** Everybody who is walking, by entity id. */
const walks = new Map<string, Walk>();
let searches = 0;
/** Script time spent: steering (ms and ticks with at least one walker) and searching (ms, searches, the longest one). */
const stats = { steerMs: 0, steerTicks: 0, planMs: 0, plans: 0, planMaxMs: 0 };

const cellOf = (at: Vector3): Cell => ({ x: Math.floor(at.x), y: Math.floor(at.y + 0.01), z: Math.floor(at.z) });

function walkThrough(block: Block | undefined): boolean {
  if (!block) return false; // not loaded: a wall
  if (block.isAir) return true;
  if (block.isLiquid) return false;
  return WALK_THROUGH.test(block.typeId);
}

// ===== fence gates =====
/** A gate a walker opened: the last tick a walker was in it or right in front of it, which way it is walked through, and the side (-1 / 1 along that way) of every animal seen near it. */
interface HeldGate {
  dimension: Dimension;
  at: Vector3;
  lastUsed: number;
  alongZ: boolean;
  sides: Map<string, number>;
}
/** The gates walkers hold open, by place. */
const heldGates = new Map<string, HeldGate>();
const isGate = (block: Block | undefined): boolean => block !== undefined && GATE.test(block.typeId);
const gateOpen = (gate: Block): boolean => gate.permutation.getState(GATE_OPEN_STATE as never) === (true as never);
function setGate(gate: Block, open: boolean): void {
  gate.setPermutation(gate.permutation.withState(GATE_OPEN_STATE as never, open as never));
  safe("gate sound", () => gate.dimension.playSound(open ? GATE_OPEN_SOUND : GATE_CLOSE_SOUND, gate.center()));
}
/** A fence gate in the walker's block or right ahead on its way: opened if it is closed, and held open. */
function useGate(gate: Block): void {
  const key = `${gate.dimension.id} ${gate.x} ${gate.y} ${gate.z}`;
  const held = heldGates.get(key);
  if (held) held.lastUsed = system.currentTick;
  if (gateOpen(gate)) return; // open already: ours is held, a player's is none of our business
  // A gate facing north or south stands in a fence that runs east-west: it is walked through along z.
  const facing = String(gate.permutation.getState(GATE_FACING_STATE as never));
  const entry: HeldGate = { dimension: gate.dimension, at: gate.location, lastUsed: system.currentTick, alongZ: facing === "north" || facing === "south", sides: new Map() };
  keepAnimalsBack(entry); // where everybody stands while it is still closed
  setGate(gate, true);
  heldGates.set(key, entry);
}
/** No animal goes through a gate that is held open for a walker: whoever comes too near is put back on its own side. */
function keepAnimalsBack(held: HeldGate): void {
  const middle = { x: held.at.x + 0.5, y: held.at.y, z: held.at.z + 0.5 };
  for (const mob of held.dimension.getEntities({ location: middle, maxDistance: GATE_GUARD_RANGE, families: ["mob"], excludeTypes: ["minecraft:player", ...HAS_WALKING_GROUP] })) {
    if (walks.has(mob.id)) continue; // somebody on a walk of its own
    const at = mob.location;
    const through = held.alongZ ? at.z - middle.z : at.x - middle.x;
    const beside = held.alongZ ? at.x - middle.x : at.z - middle.z;
    if (Math.abs(through) >= GATE_KEEP_BACK || Math.abs(beside) >= GATE_KEEP_BACK) {
      held.sides.set(mob.id, Math.sign(through));
      continue;
    }
    const side = held.sides.get(mob.id) || Math.sign(through);
    if (side === 0) continue;
    held.sides.set(mob.id, side);
    const back = side * GATE_PUT_BACK;
    mob.teleport(held.alongZ ? { x: at.x, y: at.y, z: middle.z + back } : { x: middle.x + back, y: at.y, z: at.z });
  }
}
/** Every tick: the animals are kept back from the gates held open, and the gates no walker is at any more are closed again. */
function closeGates(): void {
  if (heldGates.size === 0) return;
  const now = system.currentTick;
  for (const [key, held] of heldGates) {
    safe("gate guard", () => keepAnimalsBack(held));
    if (now - held.lastUsed < GATE_CLOSE_TICKS) continue;
    safe("gate close", () => {
      const gate = held.dimension.getBlock(held.at);
      if (!gate) return; // not loaded right now: closed when it is
      if (isGate(gate) && gateOpen(gate)) setGate(gate, false);
      heldGates.delete(key);
    });
  }
}

/** The entity's own wandering off (walking) or on again. */
function setWalkingGroup(person: Entity, on: boolean): void {
  safe(on ? "start event" : "stop event", () => {
    if (!person.isValid) return;
    if (on) person.addTag(WALKING_TAG);
    else person.removeTag(WALKING_TAG);
    if (HAS_WALKING_GROUP.includes(person.typeId)) person.triggerEvent(on ? START_EVENT : STOP_EVENT);
  });
}

/** The walk is over: arrived or not. `replaced`: a new walk of the same walker took over, so it keeps walking. */
function finish(walk: Walk, arrived: boolean, replaced = false): void {
  if (walk.over) return;
  walk.over = true;
  if (walks.get(walk.id) === walk) walks.delete(walk.id);
  if (!replaced) setWalkingGroup(walk.person, false);
  walk.resolve(arrived);
}

/** No way, or stuck for good: put the walker there when nobody is looking, otherwise the walk has failed. */
function giveUp(walk: Walk): void {
  let there = false;
  safe("give up", () => {
    const { person, target } = walk;
    if (!person.isValid) return;
    const spot = { x: target.x + 0.5, y: target.y, z: target.z + 0.5 };
    const watched = (where: Vector3): boolean => person.dimension.getPlayers({ location: where, maxDistance: NO_WATCHER_RANGE }).length > 0;
    if (watched(person.location) || watched(spot)) return;
    // Blocked or not loaded: tryTeleport says no.
    there = person.tryTeleport(spot);
  });
  finish(walk, there);
}

/** Works out the way from where the walker stands, a few hundred cells a tick; the walker waits meanwhile. */
function plan(walk: Walk): void {
  const search = ++searches;
  walk.search = search;
  walk.path = undefined;
  const current = (): boolean => !walk.over && walk.search === search;
  let dimension: Dimension;
  let from: Cell;
  try {
    dimension = walk.person.dimension;
    from = cellOf(walk.person.location);
  } catch {
    return finish(walk, false); // gone
  }
  // A cell that isn't loaded (or is outside the world) is a wall.
  const free = (x: number, y: number, z: number): boolean => {
    try {
      return walkThrough(dimension.getBlock({ x, y, z }));
    } catch {
      return false;
    }
  };
  // What somebody can stand on: not a fence or wall (too tall to step onto), not water or lava.
  const floor = (x: number, y: number, z: number): boolean => {
    try {
      const block = dimension.getBlock({ x, y, z });
      return block !== undefined && !walkThrough(block) && !block.isLiquid && !NO_FOOTING.test(block.typeId);
    } catch {
      return false;
    }
  };
  const steps = findPath(from, walk.target, free, { floor });
  let ms = 0;
  system.runJob(
    (function* (): Generator<void, void, void> {
      for (;;) {
        if (!current()) return; // stopped or replaced meanwhile
        const started = Date.now();
        let step: IteratorResult<void, Cell[] | undefined>;
        try {
          step = steps.next();
        } catch (err) {
          warnOnce("search", err);
          step = { done: true, value: undefined };
        }
        ms += Date.now() - started;
        if (step.done) {
          stats.planMs += ms;
          stats.plans++;
          stats.planMaxMs = Math.max(stats.planMaxMs, ms);
          if (current()) planned(walk, step.value);
          return;
        }
        yield;
      }
    })(),
  );
}

function planned(walk: Walk, path: Cell[] | undefined): void {
  if (!walk.person.isValid) return finish(walk, false);
  if (!path || path.length === 0) return giveUp(walk);
  const at = walk.person.location;
  walk.path = path;
  walk.next = Math.min(1, path.length - 1); // the first point is the cell it stands in
  walk.lastCheck = { tick: system.currentTick, x: at.x, z: at.z };
}

/** One tick of one walk: doors, the push towards the next point, and the check for being stuck. */
function step(walk: Walk): void {
  const { person, path } = walk;
  if (!person.isValid) return finish(walk, false); // removed, or its chunk was unloaded
  if (!path) return; // the way is still being worked out
  const at = person.location;
  let dx = 0, dz = 0, d = 0;
  let point = path[walk.next]!;
  for (;;) {
    dx = point.x + 0.5 - at.x;
    dz = point.z + 0.5 - at.z;
    d = Math.hypot(dx, dz);
    const last = walk.next === path.length - 1;
    if (d > (last ? walk.reach : POINT_REACHED) || Math.abs(at.y - point.y) >= POINT_HEIGHT) break;
    // Nobody stops in a gateway (the gate closes behind the walker): within reach there, it walks on to the point.
    if (last && d > POINT_REACHED && isGate(person.dimension.getBlock({ x: at.x, y: at.y + 0.5, z: at.z }))) break;
    if (last) {
      person.clearVelocity();
      return finish(walk, true);
    }
    point = path[++walk.next]!;
  }
  const last = walk.next === path.length - 1;
  const ux = d > 0 ? dx / d : 0, uz = d > 0 ? dz / d : 0;
  // A closed front door or fence gate on the way: opened before the walker is pushed into it (pressed against a door it has no
  // speed, so the door check for strolling townspeople would never see it coming).
  if (hooks) {
    let seen: Block | undefined;
    for (const ahead of DOOR_LOOK_AHEAD) {
      const reach = Math.min(ahead, d);
      const block = person.dimension.getBlock({ x: at.x + ux * reach, y: at.y + 0.5, z: at.z + uz * reach });
      if (block && isGate(block)) {
        if (ahead <= GATE_LOOK_AHEAD) useGate(block);
        continue;
      }
      if (!block || !block.typeId.startsWith(DOOR_PREFIX) || (seen && seen.x === block.x && seen.z === block.z)) continue;
      seen = block;
      hooks.useDoor(person, block);
    }
  }
  const speed = last ? Math.min(walk.speed, Math.max(SLOWEST, d * SLOW_DOWN)) : walk.speed;
  // On the ground: exactly the wanted speed (clear, then push; getVelocity() is last tick's movement, before the
  // ground's friction, so pushing the difference would settle at about two thirds), with a hop when a step up is
  // right ahead. In the air (a hop, a drop): only the flat speed is corrected, the fall is the game's.
  // (Pushing last tick's upward movement again would carry it up for ever: measured, 0.42 blocks a tick.)
  if (person.isOnGround) {
    const hop = point.y > at.y + JUMP_HEIGHT && d < JUMP_DISTANCE;
    person.clearVelocity();
    person.applyImpulse({ x: ux * speed, y: hop ? JUMP_SPEED : -GROUND_PULL, z: uz * speed });
  } else {
    const v = person.getVelocity();
    person.applyImpulse({ x: ux * speed - v.x, y: 0, z: uz * speed - v.z });
  }
  if (d > 0) person.setRotation({ x: 0, y: (Math.atan2(-dx, dz) * 180) / Math.PI });
  // Stuck (somebody in the way, a block that was put there since): work the way out again from here.
  const now = system.currentTick;
  if (now - walk.lastCheck.tick >= STUCK_TICKS) {
    const moved = Math.hypot(at.x - walk.lastCheck.x, at.z - walk.lastCheck.z);
    walk.lastCheck = { tick: now, x: at.x, z: at.z };
    if (moved < STUCK_MOVE) {
      if (walk.replans++ >= MAX_REPLANS) giveUp(walk);
      else plan(walk);
    }
  }
}

/** Every tick; nothing to do while nobody walks. */
function tick(): void {
  if (walks.size === 0) return closeGates();
  const started = Date.now();
  for (const walk of [...walks.values()]) {
    try {
      step(walk);
    } catch (err) {
      // The walker or the blocks around it went away under our feet (its chunk was unloaded): the walk is over.
      warnOnce("step", err);
      finish(walk, false);
    }
  }
  stats.steerMs += Date.now() - started;
  stats.steerTicks++;
  closeGates();
}

/**
 * Walks somebody to a block: `target` is anywhere in the block its feet should be in (or the floor block under it).
 * It finds its own way: round walls, fences and water, up steps of one block, down drops of up to three, through
 * Cooper City front doors and fence gates (opened for it, closed behind it). The promise resolves true once it stands within `reach` blocks (flat,
 * default DEFAULT_REACH) of the middle of that block, false when it didn't get there: no way, stuck for good, the
 * walker gone, stopWalking(), or a newer walkTo() for the same walker. When there is no way and no player is near
 * enough to see (NO_WATCHER_RANGE), the walker is put there instead and the promise resolves true.
 * `speed` is in blocks per tick (default WALK_SPEED). Same dimension only. It never rejects.
 * The caller owns the trip back: whoever sends somebody away walks them home again (or on to their next stop), so a
 * walk never ends past a worker's leash (WORK_FAR_RANGE in townspeople.ts, 24 blocks) or its home (24 blocks), which
 * would put them back the moment the walk is over.
 */
export function walkTo(person: Entity, target: Vector3, opts: { reach?: number; speed?: number } = {}): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let id: string;
    try {
      if (!person.isValid) return resolve(false);
      id = person.id;
    } catch {
      return resolve(false);
    }
    const before = walks.get(id);
    if (before) finish(before, false, true);
    const walk: Walk = {
      person,
      id,
      target: { x: Math.floor(target.x), y: Math.floor(target.y + 0.01), z: Math.floor(target.z) },
      reach: opts.reach !== undefined && opts.reach > 0 ? opts.reach : DEFAULT_REACH,
      speed: opts.speed !== undefined && opts.speed > 0 ? opts.speed : WALK_SPEED,
      next: 0,
      search: 0,
      replans: 0,
      lastCheck: { tick: system.currentTick, x: 0, z: 0 },
      over: false,
      resolve,
    };
    walks.set(id, walk);
    if (!before) setWalkingGroup(person, true);
    plan(walk);
  });
}

/** Stops somebody's walk where they are (its promise resolves false). Nothing happens when they aren't walking. */
export function stopWalking(person: Entity): void {
  let walk: Walk | undefined;
  try {
    walk = walks.get(person.id);
  } catch {
    for (const w of walks.values()) if (w.person === person) walk = w;
  }
  if (!walk) return;
  safe("stop", () => {
    if (person.isValid) person.clearVelocity();
  });
  finish(walk, false);
}

/** Is a walkTo() of this entity still going? */
export function isWalking(person: Entity): boolean {
  try {
    return walks.has(person.id);
  } catch {
    return false;
  }
}

/** Somebody who was walking when the world closed (or at /reload) still has the walking group: give it its wandering back. */
function wakeUp(person: Entity): void {
  safe("wake up", () => {
    if (person.isValid && person.hasTag(WALKING_TAG) && !walks.has(person.id)) setWalkingGroup(person, false);
  });
}

// ===== script events: for commands and the GameTests =====
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Which /scriptevent walk of a walker is the newest: an older one that ends (replaced) must not tag it. */
const asked = new Map<string, number>();
let askedCount = 0;

function walkToEvent(message: string, source: Entity | undefined): void {
  const want = JSON.parse(message) as { id?: unknown; x?: unknown; y?: unknown; z?: unknown; reach?: unknown; speed?: unknown };
  if (typeof want !== "object" || want === null || !isNumber(want.x) || !isNumber(want.y) || !isNumber(want.z)) return;
  const target = { x: want.x, y: want.y, z: want.z };
  const person = typeof want.id === "string" ? world.getEntity(want.id) : (source?.dimension ?? world.getDimension("overworld")).getEntities({ type: HAS_WALKING_GROUP[0]!, location: source?.location ?? target, maxDistance: WALK_TO_SEARCH, closest: 1 })[0];
  if (!person || !person.isValid) return;
  const id = person.id;
  const mine = ++askedCount;
  asked.set(id, mine);
  person.removeTag(DONE_TAG);
  person.removeTag(FAILED_TAG);
  void walkTo(person, target, { reach: isNumber(want.reach) ? want.reach : undefined, speed: isNumber(want.speed) ? want.speed : undefined }).then((arrived) => {
    if (asked.get(id) !== mine) return;
    asked.delete(id);
    safe("walk_to result", () => {
      if (person.isValid) person.addTag(arrived ? DONE_TAG : FAILED_TAG);
    });
  });
}

function walkStopEvent(message: string): void {
  const want = JSON.parse(message) as { id?: unknown };
  const person = typeof want?.id === "string" ? world.getEntity(want.id) : undefined;
  if (person) stopWalking(person);
}

/** What walking has cost so far: for `furn:walk_stats`. */
function walkStats(): string {
  return JSON.stringify({ walkers: walks.size, ...stats });
}

/** Called once (by registerTownspeople). */
export function registerWalking(walkingHooks: WalkingHooks): void {
  hooks = walkingHooks;
  system.runInterval(tick, 1);
  world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    asked.delete(removedEntityId);
    const walk = walks.get(removedEntityId);
    if (walk) finish(walk, false);
  });
  world.afterEvents.entityLoad.subscribe(({ entity }) => wakeUp(entity));
  world.afterEvents.worldLoad.subscribe(() => {
    for (const id of ["overworld", "nether", "the_end"]) safe("wake up all", () => world.getDimension(id).getEntities({ tags: [WALKING_TAG] }).forEach(wakeUp));
  });
  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message, sourceEntity }) => {
      if (id === WALK_TO_EVENT) safe("walk_to", () => walkToEvent(message, sourceEntity));
      else if (id === WALK_STOP_EVENT) safe("walk_stop", () => walkStopEvent(message));
      else if (id === WALK_STATS_EVENT) safe("walk_stats", () => system.sendScriptEvent(WALK_STATS_REPLY, walkStats()));
    },
    { namespaces: ["furn"] },
  );
}
