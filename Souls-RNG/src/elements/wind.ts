import { EntityDamageCause, MolangVariableMap, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, FIRES, LOOSE_PLANTS, SLIME_PUDDLE } from "../core/blocks.js";
import { add, BALL_COOLDOWN_SECONDS, canHurt, hurt, NOT_TARGETS, NS, playAt, push, ringBurst, safe, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== WIND TUNABLES =====
// --- Flying expert (while holding Wind Power or the Wind Glaive; gliding and faster flying need the "flying" setting) ---
/** No fall damage while holding wind (shared rule in core/fall.ts, like Void). */
const WIND_NO_FALL_DAMAGE = true;
/** Jump Boost while held (2 = Jump Boost II), refreshed every half second, no particles. 0 = none. */
const WIND_JUMP_BOOST_LEVEL = 2;
/** Thrust flying (hold jump) is this much faster forward, times the matching-cape bonus. */
const WIND_FLY_SPEED_BONUS = 1.3;
/** Gliding like an elytra (core/glide.ts), speeds in blocks per tick (1 = 20 blocks a second).
 *  Starts after falling WIND_GLIDE_START_DROP blocks below where you left the ground (falling WIND_GLIDE_FALL_TICKS ticks in a row),
 *  or as soon as you let go of jump after flying at least WIND_GLIDE_AFTER_THRUST_TICKS ticks (a normal jump doesn't glide). */
const WIND_GLIDE = true;
const WIND_GLIDE_START_DROP = 2;
const WIND_GLIDE_FALL_TICKS = 2;
const WIND_GLIDE_AFTER_THRUST_TICKS = 6;
/** Always sinking this much (looking level = a slow sink); looking down speeds you up by WIND_GLIDE_DIVE_ACCEL per tick at most
 *  (straight down), looking up costs the same; WIND_GLIDE_DRAG = share of the speed lost per tick. */
const WIND_GLIDE_SINK = 0.06;
const WIND_GLIDE_DIVE_ACCEL = 0.03;
const WIND_GLIDE_DRAG = 0.01;
/** Slowest glide (you never stop dead in the air; looking up at this speed = stall, you sink) and fastest dive. */
const WIND_GLIDE_MIN_SPEED = 0.3;
const WIND_GLIDE_MAX_SPEED = 1.0;
/** Fastest you drop while gliding, in blocks per tick, however steep you dive (0.4 = 8 blocks a second; a normal fall reaches ~3.9). */
const WIND_GLIDE_MAX_FALL = 0.4;
/** Wind swirls behind you every WIND_GLIDE_PARTICLE_EVERY_TICKS, a soft wind sound every WIND_GLIDE_SOUND_EVERY_TICKS. */
const WIND_GLIDE_PARTICLE_EVERY_TICKS = 2;
const WIND_GLIDE_SOUND_EVERY_TICKS = 20;
const WIND_GLIDE_SOUND_VOLUME = 0.35;
// --- Wind Glaive (elem:wind_glaive): a melee hit with it also launches the mob up into the air (only mobs canHurt allows) ---
/** Upward knockback (0.9 = about 4 blocks up) and a small push away so it doesn't land on you. */
const WIND_GLAIVE_HIT_LIFT = 0.9;
const WIND_GLAIVE_HIT_PUSH = 0.3;
/** Gust: pushes mobs away (blocks of push, and a little lift). Damage 0 = just a push. */
const WIND_STREAM_PUSH = 1.5;
const WIND_STREAM_LIFT = 0.25;
const WIND_STREAM_DAMAGE = 0;
/** Wind ball (sneak + use): flies like the other balls; a tornado touches down where it lands. */
const WIND_BALL_SPEED = 1.8;
/** Tornado: how long it lasts, how tall it is (blocks), and the funnel width (radius at the ground and at the top, for the swirl particles). */
const WIND_TORNADO_SECONDS = 6;
const WIND_TORNADO_HEIGHT = 4;
const WIND_TORNADO_BASE_RADIUS = 0.4;
const WIND_TORNADO_TOP_RADIUS = 2;
/** It drifts this many blocks per tick along the throw direction, turning up to WIND_TORNADO_WOBBLE (radians) off it.
 *  It follows the ground up or down WIND_TORNADO_STEP_MAX blocks; a higher wall or deeper drop makes it turn instead. */
const WIND_TORNADO_DRIFT = 0.08;
const WIND_TORNADO_WOBBLE = 0.6;
const WIND_TORNADO_STEP_MAX = 2;
/** Mobs within this radius of the funnel are pulled in, spun round and lifted, every WIND_TORNADO_PUSH_EVERY_TICKS ticks.
 *  Speeds in blocks per tick: pull toward the middle (never more than WIND_TORNADO_PULL_MAX_SHARE of the distance left), spin round it,
 *  lift inside the core (near the middle) and a little lift outside it. */
const WIND_TORNADO_PULL_RADIUS = 4;
const WIND_TORNADO_PUSH_EVERY_TICKS = 3;
const WIND_TORNADO_PULL = 0.25;
const WIND_TORNADO_PULL_MAX_SHARE = 0.3;
const WIND_TORNADO_SPIN = 0.35;
const WIND_TORNADO_LIFT = 0.32;
const WIND_TORNADO_EDGE_LIFT = 0.08;
/** Mobs this close to the middle are in the core: they take damage every WIND_TORNADO_DAMAGE_EVERY_TICKS ticks. */
const WIND_TORNADO_CORE_RADIUS = 1.5;
const WIND_TORNADO_DAMAGE = 2;
const WIND_TORNADO_DAMAGE_EVERY_TICKS = 10;
/** Mobs that reach the top, and everyone still inside when it ends, are flung outward and up. Flung mobs are left alone this long. */
const WIND_TORNADO_FLING_PUSH = 2;
const WIND_TORNADO_FLING_LIFT = 0.8;
const WIND_TORNADO_FLING_REST_TICKS = 20;
/** Dropped items and xp orbs (never destroyed): impulses for pull, spin, lift, and the toss at the top / at the end. */
const WIND_TORNADO_ITEM_PULL = 0.12;
const WIND_TORNADO_ITEM_SPIN = 0.2;
const WIND_TORNADO_ITEM_LIFT = 0.22;
const WIND_TORNADO_ITEM_TOSS = 0.5;
/** Swirl particles every tick, dust every WIND_TORNADO_DUST_EVERY_TICKS, the howl every WIND_TORNADO_HOWL_EVERY_TICKS. */
const WIND_TORNADO_DUST_EVERY_TICKS = 2;
const WIND_TORNADO_HOWL_EVERY_TICKS = 20;
/** Touchdown pop (a smaller version of the old wind ball pop), and the puff when it ends. Looks only. */
const WIND_TOUCHDOWN_RADIUS = 2;
// --- Block effects (rule "blockeffects", always on) ---
/** Wind: most plants / snow layers / fires blown away per stream hit. */
const WIND_STREAM_BLOCKS_MAX = 2;
/** Tornado: every WIND_TORNADO_BLOCKS_EVERY_TICKS it tears up plants, snow, fires and slime within this radius of its foot
 *  (plants drop as items, which it then sucks up), at most WIND_TORNADO_BLOCKS_PER_STEP each time and WIND_TORNADO_BLOCKS_MAX in all. */
const WIND_TORNADO_BLOCK_RADIUS = 1.75;
const WIND_TORNADO_BLOCKS_EVERY_TICKS = 10;
const WIND_TORNADO_BLOCKS_PER_STEP = 4;
const WIND_TORNADO_BLOCKS_MAX = 40;

// ===== wind block effects =====
/** Wind: blows loose plants away (they drop like when broken), and snow layers, fires and slime puddles. */
function windBlock(block: Block): boolean {
  const id = block.typeId;
  if (LOOSE_PLANTS.has(id)) {
    const { x, y, z } = block.location;
    block.dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
    return true;
  }
  if (FIRES.has(id) || id === "minecraft:snow_layer" || id === SLIME_PUDDLE) {
    block.setType("minecraft:air");
    return true;
  }
  return false;
}

// ===== tornado =====
interface Tornado {
  key: string;
  dimension: Dimension;
  /** Foot of the funnel: on the ground, in the middle. */
  base: Vector3;
  /** Heading of the drift (radians, flat) and the throw heading it wobbles around. */
  heading: number;
  throwHeading: number;
  source: Entity | undefined;
  hadSource: boolean;
  startTick: number;
  run: number;
  blocksChanged: number;
  /** Entity id -> tick until which a flung mob or tossed item is left alone. */
  resting: Map<string, number>;
}
/** Tornados by owner (player id): one per player. */
const tornados = new Map<string, Tornado>();
let ownerless = 0;

/** Thin things the funnel passes through (it stands on what is under them). */
const isOpen = (b: Block) => b.isAir || LOOSE_PLANTS.has(b.typeId) || FIRES.has(b.typeId) || b.typeId === "minecraft:snow_layer" || b.typeId === SLIME_PUDDLE;

/**
 * The ground height in the column at (x, z), searching from `top` down to `bottom` (block y).
 * "liquid" when the first thing it stands on (or in) is water or lava, "unloaded" when the chunk is gone, undefined when no ground.
 * (No downward getBlockFromRay: it missed in game, see core/blocks.ts groundUnder.)
 */
function groundAt(dim: Dimension, x: number, z: number, top: number, bottom: number): number | "liquid" | "unloaded" | undefined {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  try {
    if (!dim.isChunkLoaded({ x, y: top, z })) return "unloaded";
    for (let y = top; y >= bottom; y--) {
      const spot = dim.getBlock({ x: bx, y, z: bz });
      if (!spot) return "unloaded";
      if (spot.isLiquid) return "liquid";
      if (!isOpen(spot)) continue;
      const below = spot.below();
      if (!below) return undefined;
      if (below.isLiquid) return "liquid";
      if (!below.isAir && !isOpen(below)) return y;
    }
  } catch {
    return "unloaded";
  }
  return undefined;
}

/** Moves the funnel a little along its heading, following the ground. false = it must end (water, lava, unloaded). */
function drift(t: Tornado): boolean {
  // Wobble: wander a little, but stay near the throw direction.
  const off = t.heading - t.throwHeading + (Math.random() - 0.5) * 0.15;
  t.heading = t.throwHeading + Math.max(-WIND_TORNADO_WOBBLE, Math.min(WIND_TORNADO_WOBBLE, off));
  const x = t.base.x + Math.cos(t.heading) * WIND_TORNADO_DRIFT;
  const z = t.base.z + Math.sin(t.heading) * WIND_TORNADO_DRIFT;
  const y0 = Math.floor(t.base.y);
  const ground = groundAt(t.dimension, x, z, y0 + WIND_TORNADO_STEP_MAX, y0 - WIND_TORNADO_STEP_MAX);
  if (ground === "liquid" || ground === "unloaded") return false;
  if (ground === undefined) {
    // Wall or cliff: stay, and turn away for a while.
    t.throwHeading += (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 3 + Math.random() * (Math.PI / 3));
    t.heading = t.throwHeading;
    return true;
  }
  t.base = { x, y: ground, z };
  return true;
}

/** Pulls a mob toward the funnel, spins it round and lifts it (one knockback: it sets the speed). */
function swirlMob(target: Entity, dx: number, dz: number, r: number, inCore: boolean): void {
  const pull = Math.min(WIND_TORNADO_PULL, r * WIND_TORNADO_PULL_MAX_SHARE);
  const inX = r > 0.01 ? -dx / r : 0;
  const inZ = r > 0.01 ? -dz / r : 0;
  // Tangent (-dz, dx): the same way round as the swirl particles.
  const spinX = r > 0.01 ? -dz / r : 0;
  const spinZ = r > 0.01 ? dx / r : 0;
  try {
    if (!target.isValid) return;
    target.applyKnockback(
      { x: inX * pull + spinX * WIND_TORNADO_SPIN, z: inZ * pull + spinZ * WIND_TORNADO_SPIN },
      inCore ? WIND_TORNADO_LIFT : WIND_TORNADO_EDGE_LIFT,
    );
  } catch {
    // Can't be knocked back (or vanished).
  }
}

/** Same for a dropped item or xp orb (impulse: knockback is for mobs). */
function swirlLoose(item: Entity, dx: number, dz: number, r: number): void {
  try {
    if (!item.isValid) return;
    item.clearVelocity();
    if (r < 0.05) {
      item.applyImpulse({ x: 0, y: WIND_TORNADO_ITEM_LIFT, z: 0 });
      return;
    }
    const pull = Math.min(WIND_TORNADO_ITEM_PULL, r * WIND_TORNADO_PULL_MAX_SHARE);
    const lift = r <= WIND_TORNADO_CORE_RADIUS ? WIND_TORNADO_ITEM_LIFT : WIND_TORNADO_ITEM_LIFT * 0.4;
    item.applyImpulse({ x: (-dx / r) * pull + (-dz / r) * WIND_TORNADO_ITEM_SPIN, y: lift, z: (-dz / r) * pull + (dx / r) * WIND_TORNADO_ITEM_SPIN });
  } catch {
    // Vanished (picked up) meanwhile.
  }
}

/** Throws a mob outward and up from the funnel. */
function flingMob(target: Entity, t: Tornado, dx: number, dz: number): void {
  // Right in the middle: out along the drift direction.
  const along = Math.hypot(dx, dz) > 0.05 ? { x: dx, y: 0, z: dz } : { x: Math.cos(t.heading), y: 0, z: Math.sin(t.heading) };
  push(target, along, WIND_TORNADO_FLING_PUSH, WIND_TORNADO_FLING_LIFT);
  t.resting.set(target.id, system.currentTick + WIND_TORNADO_FLING_REST_TICKS);
}

function tossLoose(item: Entity, t: Tornado, dx: number, dz: number): void {
  const r = Math.hypot(dx, dz);
  const ox = r > 0.05 ? dx / r : Math.cos(t.heading);
  const oz = r > 0.05 ? dz / r : Math.sin(t.heading);
  try {
    if (!item.isValid) return;
    item.clearVelocity();
    item.applyImpulse({ x: ox * WIND_TORNADO_ITEM_TOSS, y: WIND_TORNADO_ITEM_TOSS * 0.8, z: oz * WIND_TORNADO_ITEM_TOSS });
    t.resting.set(item.id, system.currentTick + WIND_TORNADO_FLING_REST_TICKS);
  } catch {
    // Vanished meanwhile.
  }
}

/** Runs `mob` on every mob near the funnel that powers may hurt, `loose` on items and xp orbs (skipping ones just flung).
 *  dx / dz / r: flat offset and distance from the middle; above: height above the foot. */
function forEachCaught(t: Tornado, mob: (e: Entity, dx: number, dz: number, r: number, above: number) => void, loose: (e: Entity, dx: number, dz: number, r: number, above: number) => void): void {
  const { dimension: dim, base } = t;
  const middle = add(base, { x: 0, y: WIND_TORNADO_HEIGHT / 2, z: 0 });
  const reach = Math.hypot(WIND_TORNADO_PULL_RADIUS, WIND_TORNADO_HEIGHT / 2 + 1);
  const now = system.currentTick;
  const visit = (e: Entity, fn: typeof mob) => {
    if ((t.resting.get(e.id) ?? 0) > now) return;
    const dx = e.location.x - base.x;
    const dz = e.location.z - base.z;
    const r = Math.hypot(dx, dz);
    const above = e.location.y - base.y;
    if (r > WIND_TORNADO_PULL_RADIUS || above < -1.5) return;
    fn(e, dx, dz, r, above);
  };
  for (const target of dim.getEntities({ location: middle, maxDistance: reach, ...NOT_TARGETS })) if (canHurt(target, t.source)) visit(target, mob);
  for (const type of ["minecraft:item", "minecraft:xp_orb"]) for (const item of dim.getEntities({ location: middle, maxDistance: reach, type })) visit(item, loose);
}

function tornadoTick(t: Tornado, age: number): boolean {
  const dim = t.dimension;
  if (!drift(t)) return false;
  const { base } = t;
  // Looks: the spinning funnel (one swirl emitter a tick), dust whipping round the foot, a howl.
  safe("tornado swirl", () => {
    const vars = new MolangVariableMap();
    vars.setFloat("variable.tornado_height", WIND_TORNADO_HEIGHT);
    vars.setFloat("variable.tornado_base", WIND_TORNADO_BASE_RADIUS);
    vars.setFloat("variable.tornado_top", WIND_TORNADO_TOP_RADIUS);
    dim.spawnParticle(`${NS}:tornado_swirl`, base, vars);
    if (age % WIND_TORNADO_DUST_EVERY_TICKS === 0) dim.spawnParticle(`${NS}:tornado_dust`, base);
  });
  if (age % WIND_TORNADO_HOWL_EVERY_TICKS === 0) {
    const ear = add(base, { x: 0, y: 1.5, z: 0 });
    playAt(dim, "mob.breeze.whirl", ear, 1, 0.7);
    playAt(dim, "mob.breeze.idle_air", ear, 0.8, 0.6);
  }
  // Pull, spin, lift; damage in the core; fling out at the top.
  if (age % WIND_TORNADO_PUSH_EVERY_TICKS === 0) {
    const coreHit = age % WIND_TORNADO_DAMAGE_EVERY_TICKS === 0;
    forEachCaught(
      t,
      (target, dx, dz, r, above) => {
        if (above > WIND_TORNADO_HEIGHT) {
          flingMob(target, t, dx, dz);
          return;
        }
        const inCore = r <= WIND_TORNADO_CORE_RADIUS;
        swirlMob(target, dx, dz, r, inCore);
        if (coreHit && inCore && target.isValid) hurt(target, t.source, WIND_TORNADO_DAMAGE, EntityDamageCause.entityAttack);
      },
      (item, dx, dz, r, above) => (above > WIND_TORNADO_HEIGHT ? tossLoose(item, t, dx, dz) : swirlLoose(item, dx, dz, r)),
    );
  }
  // Tear up plants, snow, fires and slime along the way.
  if (age % WIND_TORNADO_BLOCKS_EVERY_TICKS === 0 && t.blocksChanged < WIND_TORNADO_BLOCKS_MAX)
    blockEffects("tornado blocks", () => {
      const max = Math.min(WIND_TORNADO_BLOCKS_PER_STEP, WIND_TORNADO_BLOCKS_MAX - t.blocksChanged);
      changeBlocks(dim, add(base, { x: 0, y: 0.5, z: 0 }), WIND_TORNADO_BLOCK_RADIUS, max, false, (b) => {
        const did = windBlock(b);
        if (did) t.blocksChanged++;
        return did;
      });
    });
  return true;
}

/** The end: a puff and everything still caught is flung out. */
function endTornado(t: Tornado): void {
  system.clearRun(t.run);
  if (tornados.get(t.key) === t) tornados.delete(t.key);
  safe("tornado end", () => {
    const at = add(t.base, { x: 0, y: 1, z: 0 });
    ringBurst(t.dimension, at, WIND_TOUCHDOWN_RADIUS, [`${NS}:wind_burst`], 4);
    playAt(t.dimension, "wind_charge.burst", at, 1, 0.8);
    t.resting.clear();
    forEachCaught(
      t,
      (target, dx, dz) => flingMob(target, t, dx, dz),
      (item, dx, dz) => tossLoose(item, t, dx, dz),
    );
  });
}

/** Where the ball landed, the tornado touches down on the ground below (or it just pops, over water or nothing). */
function touchDown(dimension: Dimension, at: Vector3, source: Entity | undefined): void {
  // Throw direction: from the thrower to where the ball landed (flat); a random one without a thrower.
  const from = source?.isValid ? sub(at, source.location) : { x: 0, y: 0, z: 0 };
  const heading = Math.hypot(from.x, from.z) > 0.1 ? Math.atan2(from.z, from.x) : Math.random() * Math.PI * 2;
  // Step back a little from a wall the ball hit, so the column search is not inside the wall.
  const x = at.x - Math.cos(heading) * 0.4;
  const z = at.z - Math.sin(heading) * 0.4;
  const y0 = Math.floor(at.y);
  const ground = groundAt(dimension, x, z, y0 + 1, y0 - 10);
  // Pop: a smaller version of the old wind ball pop.
  ringBurst(dimension, at, WIND_TOUCHDOWN_RADIUS, [`${NS}:wind_burst`], 4);
  safe("wind explosion particle", () => dimension.spawnParticle("minecraft:wind_explosion_emitter", at));
  playAt(dimension, "wind_charge.burst", at, 0.7, 1.2);
  if (typeof ground !== "number") return;
  const key = source ? source.id : `none-${ownerless++}`;
  // One tornado per player: an older one ends now (and flings what it holds).
  const old = tornados.get(key);
  if (old) endTornado(old);
  const t: Tornado = {
    key,
    dimension,
    base: { x, y: ground, z },
    heading,
    throwHeading: heading,
    source,
    hadSource: !!source,
    startTick: system.currentTick,
    run: 0,
    blocksChanged: 0,
    resting: new Map(),
  };
  tornados.set(key, t);
  playAt(dimension, "mob.breeze.shoot", t.base, 1, 0.6);
  t.run = system.runInterval(() => {
    const age = system.currentTick - t.startTick;
    // Ends after its time, or when its thrower left the game.
    if (t.source && !t.source.isValid) t.source = undefined;
    if (age >= WIND_TORNADO_SECONDS * TICKS || (t.hadSource && !t.source)) {
      endTornado(t);
      return;
    }
    let keep = true;
    safe("tornado", () => {
      keep = tornadoTick(t, age);
    });
    if (!keep) endTornado(t);
  }, 1);
}

// ===== Wind Glaive hit =====
/** A melee hit with the Wind Glaive: an updraft launches the mob into the air (a little away from the player), with a swirl and a soft whoosh. */
function glaiveGust(target: Entity, player: Player): void {
  push(target, sub(target.location, player.location), WIND_GLAIVE_HIT_PUSH, WIND_GLAIVE_HIT_LIFT);
  safe("glaive gust", () => {
    const at = add(target.location, { x: 0, y: 0.8, z: 0 });
    // wind_puff drifts along variable.stream.direction_*: away from the player.
    const away = sub(target.location, player.location);
    const flat = Math.hypot(away.x, away.z) || 1;
    const vars = new MolangVariableMap();
    vars.setSpeedAndDirection("variable.stream", 2, { x: (away.x / flat) * 0.3, y: 1, z: (away.z / flat) * 0.3 });
    target.dimension.spawnParticle(`${NS}:wind_puff`, at, vars);
    target.dimension.spawnParticle(`${NS}:hand_wind`, at);
  });
  playAt(target.dimension, "item.trident.throw", target.location, 0.6, 1.3);
}

// ===== the element =====
export const wind: Element = {
  label: "§fWind",
  streamParticle: `${NS}:gust_stream`,
  streamExtraParticle: `${NS}:wind_puff`,
  streamStartSound: "mob.breeze.inhale",
  streamSound: "mob.breeze.idle_air",
  streamHit(target, player) {
    hurt(target, player, WIND_STREAM_DAMAGE, EntityDamageCause.entityAttack);
    push(target, player.getViewDirection(), WIND_STREAM_PUSH, WIND_STREAM_LIFT);
  },
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WIND_STREAM_BLOCKS_MAX, false, windBlock),
  handParticle: `${NS}:hand_wind`,
  trailParticle: `${NS}:wind_trail`,
  flySound: "mob.breeze.idle_air",
  weapon: `${NS}:wind_glaive`,
  weaponHit: glaiveGust,
  noFallDamage: WIND_NO_FALL_DAMAGE,
  flySpeedBonus: WIND_FLY_SPEED_BONUS,
  glide: WIND_GLIDE
    ? {
        startDrop: WIND_GLIDE_START_DROP,
        fallTicks: WIND_GLIDE_FALL_TICKS,
        afterThrustTicks: WIND_GLIDE_AFTER_THRUST_TICKS,
        sink: WIND_GLIDE_SINK,
        diveAccel: WIND_GLIDE_DIVE_ACCEL,
        drag: WIND_GLIDE_DRAG,
        minSpeed: WIND_GLIDE_MIN_SPEED,
        maxSpeed: WIND_GLIDE_MAX_SPEED,
        maxFall: WIND_GLIDE_MAX_FALL,
        particle: `${NS}:wind_trail`,
        particleEveryTicks: WIND_GLIDE_PARTICLE_EVERY_TICKS,
        sound: "mob.breeze.idle_air",
        soundEveryTicks: WIND_GLIDE_SOUND_EVERY_TICKS,
        soundVolume: WIND_GLIDE_SOUND_VOLUME,
        soundPitch: 1.3,
      }
    : undefined,
  holderTick(player) {
    if (WIND_JUMP_BOOST_LEVEL > 0) player.addEffect("jump_boost", 40, { amplifier: WIND_JUMP_BOOST_LEVEL - 1, showParticles: false });
  },
  special: {
    projectile: `${NS}:wind_ball`,
    projectileTrail: `${NS}:wind_ball_trail`,
    launchSound: "mob.breeze.shoot",
    speed: WIND_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      touchDown(dimension, at, source);
    },
  },
};
