import { EntityDamageCause, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, groundUnder, MAGMA_POOL } from "../core/blocks.js";
import { add, areaEffect, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS, canHurt, hurt } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== LAVA TUNABLES =====
// --- Lava stream (hold use): slow, heavy blobs that sag down; short range but they hit hard. ---
const LAVA_STREAM_RANGE = 5;
/** Damage per hit (every STREAM_HIT_EVERY_TICKS in main.ts). Fire does 2. */
const LAVA_STREAM_DAMAGE = 3;
/** How long a mob hit by the lava keeps burning (short: fire burns 4 s). */
const LAVA_STREAM_BURN_SECONDS = 2;
// --- Eruption (sneak + use): no projectile, lava bursts from the ground where you look. ---
const LAVA_ERUPTION_RANGE = 16;
const LAVA_ERUPTION_RADIUS = 3.5;
const LAVA_ERUPTION_DAMAGE = 6;
const LAVA_ERUPTION_BURN_SECONDS = 4;
/** Mobs in the radius are thrown up a bit (lift) and pushed away from the middle. */
const LAVA_ERUPTION_LIFT = 0.7;
const LAVA_ERUPTION_PUSH = 0.4;
/** Ticks between the rumble (smoke and a low sound) and the lava bursting out. */
const LAVA_ERUPTION_DELAY_TICKS = 5;
const LAVA_COOLDOWN_SECONDS = 3;
// --- Magma Greatsword (elem:lava_greatsword): a melee hit sets the mob on fire (the sword damage itself is the item's minecraft:damage). ---
/** How long a mob hit with the greatsword burns. Fire-immune mobs (blazes, magma cubes...) don't burn. */
const MAGMA_GREATSWORD_BURN_SECONDS = 4;
/** The lava pop / sizzle on a hit. */
const MAGMA_GREATSWORD_SOUND_VOLUME = 0.7;
const MAGMA_GREATSWORD_SOUND_PITCH = 0.9;
/** Vanilla lava sparks thrown off the mob on a hit (with one elem:lava_burst splash). */
const MAGMA_GREATSWORD_SPARKS = 3;
// --- Block effects (world setting "blockeffects"). Never real lava: it would flow and spread fire. ---
/** Stream: chance per hit to leave one magma pool where it lands, and snow layers / ice melted per hit. */
const LAVA_STREAM_POOL_CHANCE = 0.4;
const LAVA_STREAM_MELT_MAX = 2;
/** Eruption: magma pools on the ground around the spot, and snow / ice melted. */
const LAVA_ERUPTION_POOLS = 6;
const LAVA_ERUPTION_POOL_RADIUS = 2.5;
const LAVA_ERUPTION_MELT_RADIUS = 3;
const LAVA_ERUPTION_MELT_MAX = 16;
/** Magma pools cool after about this long (+-15%) and just disappear. */
const MAGMA_POOL_SECONDS = 10;
/** What a pool does every half second to mobs standing in it (never to players or pets: canHurt with no source). */
const MAGMA_POOL_DAMAGE = 1;
const MAGMA_POOL_BURN_SECONDS = 3;
/** Chance per half second that a pool spits a vanilla lava spark, and makes a quiet pop. */
const MAGMA_POOL_SPARK_CHANCE = 0.25;
const MAGMA_POOL_POP_CHANCE = 0.08;

// ===== magma pool block (packs/BP/blocks/magma_pool.json) =====
/** Named tick (scheduled on each pool block) that cools it away. */
const POOL_COOL_TICK = `${NS}:cool`;

/** Damage with the lava cause, then set on fire (fire-immune mobs such as blazes and magma cubes ignore it). */
function scorch(target: Entity, source: Entity | undefined, damage: number, seconds: number): void {
  hurt(target, source, damage, EntityDamageCause.lava);
  try {
    if (target.isValid) target.setOnFire(seconds, true);
  } catch {
    // Can't burn or vanished.
  }
}

/** Heat melts snow away and ice back to water (packed and blue ice stay). */
function melt(block: Block): boolean {
  const id = block.typeId;
  if (id === "minecraft:snow_layer" || id === "minecraft:powder_snow") block.setType("minecraft:air");
  else if (id === "minecraft:ice" || id === "minecraft:frosted_ice") block.setType("minecraft:water");
  else return false;
  return true;
}

function schedulePoolCooling(pool: Block): void {
  pool.scheduleNamedTick(POOL_COOL_TICK, Math.max(1, Math.round(MAGMA_POOL_SECONDS * TICKS * (0.85 + Math.random() * 0.3))));
}

/** A magma pool on the ground (or a fresh timer for one already there). It cools away by itself. */
function placePool(spot: Block): boolean {
  if (spot.typeId === MAGMA_POOL) spot.removeScheduledNamedTicks(POOL_COOL_TICK);
  else if (groundUnder(spot)) spot.setType(MAGMA_POOL);
  else return false;
  schedulePoolCooling(spot);
  return true;
}

/** Every half second per pool (minecraft:tick in the block file): burns mobs standing in it, spits a spark now and then. */
function poolTick(pool: Block): void {
  // Placed by /setblock, or its cooling tick got lost: cool it later anyway.
  if (pool.getScheduledNamedTickCount() === 0) schedulePoolCooling(pool);
  const below = pool.below();
  if (!below || below.isAir || below.isLiquid) {
    pool.setType("minecraft:air");
    return;
  }
  const dim = pool.dimension;
  for (const target of dim.getEntities({ location: pool.bottomCenter(), maxDistance: 1, ...NOT_TARGETS })) {
    if (Math.abs(target.location.y - pool.y) > 0.6 || !canHurt(target, undefined)) continue;
    scorch(target, undefined, MAGMA_POOL_DAMAGE, MAGMA_POOL_BURN_SECONDS);
  }
  if (Math.random() < MAGMA_POOL_SPARK_CHANCE) dim.spawnParticle("minecraft:lava_particle", add(pool.bottomCenter(), { x: 0, y: 0.1, z: 0 }));
  if (Math.random() < MAGMA_POOL_POP_CHANCE) playAt(dim, "liquid.lavapop", pool.center(), 0.3, 1);
}

/** A pool cools: grey puffs, a fizz, gone (drops nothing). */
function coolPool(pool: Block): void {
  if (pool.typeId !== MAGMA_POOL) return;
  const at = pool.bottomCenter();
  pool.setType("minecraft:air");
  pool.dimension.spawnParticle(`${NS}:lava_cool`, at);
  playAt(pool.dimension, "random.fizz", at, 0.4, 1.2);
}

// ===== eruption (the special, no projectile) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end (same as earth / lightning). */
function eruptionPoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = LAVA_ERUPTION_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: LAVA_ERUPTION_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: LAVA_ERUPTION_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  const far = add(origin, scale(dir, LAVA_ERUPTION_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: LAVA_ERUPTION_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  return ground ? add(ground.block.location, ground.faceLocation) : far;
}

/** The open spot on the ground in the column at (x, z), searching around height y. */
function groundSpot(dim: Dimension, x: number, y: number, z: number): Block | undefined {
  for (let dy = 2; dy >= -4; dy--) {
    try {
      const spot = dim.getBlock({ x, y: y + dy, z });
      if (spot && groundUnder(spot)) return spot;
    } catch {
      // Unloaded or outside the world.
    }
  }
  return undefined;
}

function eruption(player: Player): void {
  const dim = player.dimension;
  const aim = eruptionPoint(player);
  const foot = groundSpot(dim, Math.floor(aim.x), Math.floor(aim.y), Math.floor(aim.z));
  const base: Vector3 = foot ? foot.bottomCenter() : aim;
  // Rumble: ash and a deep sound, then the lava bursts out.
  safe("lava rumble particles", () => dim.spawnParticle(`${NS}:lava_ash`, base));
  playAt(dim, "mob.magmacube.big", base, 1, 0.5);
  playAt(dim, "bucket.empty_lava", base, 1, 0.6);
  system.runTimeout(
    () =>
      safe("lava eruption", () => {
        safe("lava eruption particles", () => {
          dim.spawnParticle(`${NS}:lava_eruption`, base);
          dim.spawnParticle(`${NS}:lava_ash`, base);
          for (let i = 0; i < 5; i++) dim.spawnParticle("minecraft:lava_particle", add(base, { x: Math.random() - 0.5, y: 0.2, z: Math.random() - 0.5 }));
        });
        ringBurst(dim, add(base, { x: 0, y: -0.3, z: 0 }), LAVA_ERUPTION_RADIUS, [`${NS}:lava_burst`], 8);
        playAt(dim, "random.explode", base, 0.8, 0.6);
        playAt(dim, "liquid.lava", base, 1, 0.8);
        areaEffect(dim, add(base, { x: 0, y: 0.5, z: 0 }), LAVA_ERUPTION_RADIUS, player, (target) => {
          scorch(target, player, LAVA_ERUPTION_DAMAGE, LAVA_ERUPTION_BURN_SECONDS);
          push(target, sub(target.location, base), LAVA_ERUPTION_PUSH, LAVA_ERUPTION_LIFT);
        });
        // Block effects: melt snow and ice first (frees spots), then magma pools around the spot.
        blockEffects("lava eruption blocks", () => {
          changeBlocks(dim, base, LAVA_ERUPTION_MELT_RADIUS, LAVA_ERUPTION_MELT_MAX, true, melt);
          if (foot) placePool(foot);
          changeBlocks(dim, add(base, { x: 0, y: 0.5, z: 0 }), LAVA_ERUPTION_POOL_RADIUS, LAVA_ERUPTION_POOLS - (foot ? 1 : 0), true, placePool);
        });
      }),
    LAVA_ERUPTION_DELAY_TICKS,
  );
}

// ===== Magma Greatsword hit =====
/** A melee hit with the Magma Greatsword: the mob catches fire, with a burst of embers and a lava pop. */
function greatswordBurn(target: Entity): void {
  try {
    if (target.isValid) target.setOnFire(MAGMA_GREATSWORD_BURN_SECONDS, true);
  } catch {
    // Can't burn or vanished.
  }
  if (!target.isValid) return;
  const dim = target.dimension;
  const at = add(target.location, { x: 0, y: 0.8, z: 0 });
  safe("greatsword embers", () => {
    dim.spawnParticle(`${NS}:lava_burst`, at);
    for (let i = 0; i < MAGMA_GREATSWORD_SPARKS; i++) dim.spawnParticle("minecraft:lava_particle", add(at, { x: Math.random() - 0.5, y: 0, z: Math.random() - 0.5 }));
  });
  playAt(dim, "liquid.lavapop", at, MAGMA_GREATSWORD_SOUND_VOLUME, MAGMA_GREATSWORD_SOUND_PITCH);
  playAt(dim, "random.fizz", at, MAGMA_GREATSWORD_SOUND_VOLUME * 0.5, 1.4);
}

// ===== the element =====
export const lava: Element = {
  label: "§cLava",
  streamParticle: `${NS}:lava_stream`,
  streamExtraParticle: `${NS}:lava_smoke`,
  streamRange: LAVA_STREAM_RANGE,
  streamStartSound: "bucket.empty_lava",
  streamSound: "liquid.lavapop",
  streamHit: (target, player) => scorch(target, player, LAVA_STREAM_DAMAGE, LAVA_STREAM_BURN_SECONDS),
  streamBlocks(dim, at) {
    changeBlocks(dim, at, STREAM_BLOCK_RADIUS, LAVA_STREAM_MELT_MAX, false, melt);
    if (Math.random() < LAVA_STREAM_POOL_CHANCE) changeBlocks(dim, at, STREAM_BLOCK_RADIUS, 1, false, placePool);
  },
  handParticle: `${NS}:hand_lava`,
  handCoreParticle: `${NS}:hand_lava_core`,
  flyParticle: `${NS}:fly_embers`,
  trailParticle: `${NS}:lava_trail`,
  flySound: "liquid.lavapop",
  // Same as fire: main.ts gives it only while the world setting "fireresistance" is on.
  holderEffect: "fire_resistance",
  // Weapon: same powers as Lava Power, hits like a sword and sets mobs on fire.
  weapon: `${NS}:lava_greatsword`,
  weaponHit: greatswordBurn,
  // Magma pool block: burns mobs standing in it, cools away by itself.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(MAGMA_POOL, {
      onTick: ({ block }) => safe("magma pool", () => poolTick(block)),
      onNamedTick: (event) =>
        safe("magma pool cooling", () => {
          if (event.name === POOL_COOL_TICK) coolPool(event.block);
        }),
    });
  },
  special: {
    cooldownSeconds: LAVA_COOLDOWN_SECONDS,
    cast: (player) => safe("lava eruption", () => eruption(player)),
  },
};
