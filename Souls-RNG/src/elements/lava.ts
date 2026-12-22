import { EntityDamageCause, MolangVariableMap, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, groundUnder, MAGMA_POOL, REPLACEABLE_PLANTS, VOLCANO_ROCK } from "../core/blocks.js";
import { add, areaEffect, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS, canHurt, hurt } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== LAVA TUNABLES =====
// --- Lava stream (hold use): slow, heavy blobs that sag down; short range but they hit hard. ---
const LAVA_STREAM_RANGE = 5;
/** Damage per hit (every STREAM_HIT_EVERY_TICKS in main.ts). Fire does 2. */
const LAVA_STREAM_DAMAGE = 3;
/** How long a mob hit by the lava keeps burning (short: fire burns 4 s). */
const LAVA_STREAM_BURN_SECONDS = 2;
// --- Volcano (sneak + use; since 2026-12-22, the user's son's request; was a lava eruption from the ground) ---
/** A small volcano rises out of the ground where you look, up to this far away. */
const VOLCANO_RANGE = 16;
/** As it bursts up, mobs this close are hurt, set on fire and thrown up and away. */
const VOLCANO_RISE_RADIUS = 2.5;
const VOLCANO_RISE_DAMAGE = 4;
const VOLCANO_RISE_BURN_SECONDS = 3;
const VOLCANO_RISE_LIFT = 0.8;
const VOLCANO_RISE_PUSH = 0.5;
/** Ticks (20 = 1 second) between the rumble and the first layer of rock, and between layers (3 layers: 13, 9 and 4 blocks). */
const VOLCANO_RUMBLE_TICKS = 5;
const VOLCANO_LAYER_TICKS = 3;
/** Then it erupts for this long, shooting a magma bomb every VOLCANO_SHOT_TICKS. */
const VOLCANO_ERUPT_SECONDS = 4;
const VOLCANO_SHOT_TICKS = 8;
/** Bombs aim at mobs up to this far from the volcano (a random one each shot); with none, they land somewhere random in that range. */
const VOLCANO_SHOT_RANGE = 9;
/** A bomb's flight: ticks in the air and how high its arc goes (blocks). */
const VOLCANO_SHOT_FLIGHT_TICKS = 14;
const VOLCANO_SHOT_ARC = 5;
/** Where a bomb lands: mobs this close take this much damage and burn. */
const VOLCANO_SHOT_RADIUS = 1.5;
const VOLCANO_SHOT_DAMAGE = 4;
const VOLCANO_SHOT_BURN_SECONDS = 3;
/** The volcano crumbles about this long after the eruption ends, top first. */
const VOLCANO_CRUMBLE_SECONDS = 2;
const LAVA_COOLDOWN_SECONDS = 5;
// --- Magma Greatsword (elem:lava_greatsword): a melee hit sets the mob on fire (the sword damage itself is the item's minecraft:damage). ---
/** How long a mob hit with the greatsword burns. Fire-immune mobs (blazes, magma cubes...) don't burn. */
const MAGMA_GREATSWORD_BURN_SECONDS = 4;
/** The lava pop / sizzle on a hit. */
const MAGMA_GREATSWORD_SOUND_VOLUME = 0.7;
const MAGMA_GREATSWORD_SOUND_PITCH = 0.9;
/** Vanilla lava sparks thrown off the mob on a hit (with one elem:lava_burst splash). */
const MAGMA_GREATSWORD_SPARKS = 3;
// --- Block effects (rule "blockeffects", always on). Never real lava: it would flow and spread fire. ---
/** Stream: chance per hit to leave one magma pool where it lands, and snow layers / ice melted per hit. */
const LAVA_STREAM_POOL_CHANCE = 0.4;
const LAVA_STREAM_MELT_MAX = 2;
/** Volcano: snow and ice melted round it as it rises, and the chance a magma bomb leaves a magma pool where it lands.
 *  The volcano itself (elem:volcano_rock, a magma pool in its crater) only goes into air or short plants, never inside a mob. */
const VOLCANO_MELT_RADIUS = 3;
const VOLCANO_MELT_MAX = 16;
const VOLCANO_BOMB_POOL_CHANCE = 0.5;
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

// ===== the volcano (the special, no projectile entity) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end (same as earth / lightning). */
function eruptionPoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = VOLCANO_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: VOLCANO_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: VOLCANO_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  const far = add(origin, scale(dir, VOLCANO_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: VOLCANO_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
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

/** The cone, layer by layer from the ground up: [dx, dz] offsets. A wide base, a 3 x 3, then a ring of 4 round the crater,
 *  whose floor (the middle of layer 1) gets a magma pool on top. */
const VOLCANO_LAYERS: [number, number][][] = [
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]],
  [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  [[1, 0], [-1, 0], [0, 1], [0, -1]],
];
/** Named tick (scheduled on each volcano rock) that crumbles it away. */
const VOLCANO_CRUMBLE_TICK = `${NS}:crumble`;

/** True if a mob, player or item is in this block spot (feet inside it or up to 2 blocks below it). */
function occupied(spot: Block): boolean {
  const cx = spot.x + 0.5;
  const cz = spot.z + 0.5;
  for (const e of spot.dimension.getEntities({ location: spot.center(), maxDistance: 2.5 })) {
    const p = e.location;
    if (Math.abs(p.x - cx) < 0.85 && Math.abs(p.z - cz) < 0.85 && p.y < spot.y + 1 && p.y > spot.y - 2) return true;
  }
  return false;
}

/** One volcano rock into an open spot (air or a short plant, nobody in it). It crumbles after `crumbleTicks`. */
function placeRock(dim: Dimension, at: Vector3, crumbleTicks: number): boolean {
  const spot = dim.getBlock(at);
  if (!spot || !(spot.isAir || REPLACEABLE_PLANTS.has(spot.typeId)) || occupied(spot)) return false;
  spot.setType(VOLCANO_ROCK);
  spot.scheduleNamedTick(VOLCANO_CRUMBLE_TICK, Math.max(1, crumbleTicks));
  return true;
}

/** A volcano rock crumbles: smoke, a stone sound, gone (drops nothing). */
function crumbleRock(block: Block): void {
  if (block.typeId !== VOLCANO_ROCK) return;
  const at = block.center();
  block.setType("minecraft:air");
  block.dimension.spawnParticle(`${NS}:lava_cool`, at);
  playAt(block.dimension, "dig.stone", at, 0.6, 0.7);
}

/** The player, while still in the world (bombs keep flying after they leave). */
function owner(player: Player): Player | undefined {
  return player.isValid ? player : undefined;
}

/** A magma bomb flies in an arc from the crater to `to`, then splashes: hurts and burns mobs, maybe leaves a magma pool. */
function shootBomb(player: Player, dim: Dimension, from: Vector3, to: Vector3): void {
  // lava_smoke drifts along variable.stream.direction (without it the game logs Molang errors): here straight up.
  const smoke = new MolangVariableMap();
  smoke.setSpeedAndDirection("variable.stream", 1, { x: 0, y: 1, z: 0 });
  playAt(dim, "mob.ghast.fireball", from, 0.6, 0.8);
  for (let t = 1; t <= VOLCANO_SHOT_FLIGHT_TICKS; t++) {
    const k = t / VOLCANO_SHOT_FLIGHT_TICKS;
    const at = add(add(from, scale(sub(to, from), k)), { x: 0, y: VOLCANO_SHOT_ARC * 4 * k * (1 - k), z: 0 });
    system.runTimeout(
      () =>
        safe("magma bomb", () => {
          dim.spawnParticle(`${NS}:magma_bomb`, at);
          dim.spawnParticle(`${NS}:fireball_trail`, at);
          if (t % 3 === 0) dim.spawnParticle(`${NS}:lava_smoke`, at, smoke);
        }),
      t,
    );
  }
  system.runTimeout(
    () =>
      safe("magma bomb splash", () => {
        dim.spawnParticle(`${NS}:lava_burst`, to);
        for (let i = 0; i < 3; i++) dim.spawnParticle("minecraft:lava_particle", add(to, { x: Math.random() - 0.5, y: 0.2, z: Math.random() - 0.5 }));
        playAt(dim, "liquid.lavapop", to, 1, 0.8);
        const source = owner(player);
        areaEffect(dim, add(to, { x: 0, y: 0.5, z: 0 }), VOLCANO_SHOT_RADIUS, source, (target) => scorch(target, source, VOLCANO_SHOT_DAMAGE, VOLCANO_SHOT_BURN_SECONDS));
        if (Math.random() < VOLCANO_BOMB_POOL_CHANCE)
          blockEffects("magma bomb pool", () => {
            const spot = groundSpot(dim, Math.floor(to.x), Math.floor(to.y), Math.floor(to.z));
            if (spot) placePool(spot);
          });
      }),
    VOLCANO_SHOT_FLIGHT_TICKS + 1,
  );
}

/** Where the next bomb goes: a random mob near the volcano, else a random spot on the ground round it. */
function bombTarget(player: Player, dim: Dimension, base: Vector3): Vector3 {
  const source = owner(player);
  const mobs = dim.getEntities({ location: base, maxDistance: VOLCANO_SHOT_RANGE, ...NOT_TARGETS }).filter((e) => canHurt(e, source));
  if (mobs.length > 0) return mobs[Math.floor(Math.random() * mobs.length)].location;
  const a = Math.random() * Math.PI * 2;
  const r = 3 + Math.random() * (VOLCANO_SHOT_RANGE - 3);
  const x = Math.floor(base.x + Math.cos(a) * r);
  const z = Math.floor(base.z + Math.sin(a) * r);
  const spot = groundSpot(dim, x, Math.floor(base.y), z);
  return spot ? spot.bottomCenter() : { x: x + 0.5, y: base.y, z: z + 0.5 };
}

/** Raises a small volcano where the player looks: it bursts up out of the ground, erupts magma bombs for a few seconds, then crumbles. */
function volcano(player: Player): void {
  const dim = player.dimension;
  const aim = eruptionPoint(player);
  const foot = groundSpot(dim, Math.floor(aim.x), Math.floor(aim.y), Math.floor(aim.z));
  const base: Vector3 = foot ? foot.bottomCenter() : aim;
  const x0 = Math.floor(base.x);
  const y0 = Math.floor(base.y);
  const z0 = Math.floor(base.z);
  const built = VOLCANO_RUMBLE_TICKS + 2 + VOLCANO_LAYERS.length * VOLCANO_LAYER_TICKS;
  const eruptTicks = VOLCANO_ERUPT_SECONDS * TICKS;
  const crater = { x: x0 + 0.5, y: y0 + 2.6, z: z0 + 0.5 };
  // Rumble: ash and a deep sound.
  safe("volcano rumble", () => dim.spawnParticle(`${NS}:lava_ash`, base));
  playAt(dim, "mob.magmacube.big", base, 1, 0.5);
  playAt(dim, "bucket.empty_lava", base, 1, 0.6);
  // It bursts up: mobs on the spot are hurt, burnt and thrown; snow and ice melt.
  system.runTimeout(
    () =>
      safe("volcano burst", () => {
        ringBurst(dim, add(base, { x: 0, y: -0.3, z: 0 }), VOLCANO_RISE_RADIUS, [`${NS}:lava_burst`], 8);
        playAt(dim, "random.explode", base, 0.7, 0.6);
        areaEffect(dim, add(base, { x: 0, y: 0.5, z: 0 }), VOLCANO_RISE_RADIUS, player, (target) => {
          scorch(target, player, VOLCANO_RISE_DAMAGE, VOLCANO_RISE_BURN_SECONDS);
          push(target, sub(target.location, base), VOLCANO_RISE_PUSH, VOLCANO_RISE_LIFT);
        });
        blockEffects("volcano melt", () => changeBlocks(dim, base, VOLCANO_MELT_RADIUS, VOLCANO_MELT_MAX, true, melt));
      }),
    VOLCANO_RUMBLE_TICKS,
  );
  // The cone rises layer by layer (block effects: real blocks). It crumbles after the eruption, the top layer first.
  const crumbleAt = built + eruptTicks + VOLCANO_CRUMBLE_SECONDS * TICKS;
  VOLCANO_LAYERS.forEach((layer, level) => {
    const risesAt = VOLCANO_RUMBLE_TICKS + 2 + level * VOLCANO_LAYER_TICKS; // 2 ticks after the burst, so thrown mobs are out of the way
    const crumbleIn = crumbleAt + (VOLCANO_LAYERS.length - 1 - level) * 6 - risesAt;
    system.runTimeout(
      () =>
        blockEffects("volcano rock", () => {
          let placed = 0;
          for (const [dx, dz] of layer) if (placeRock(dim, { x: x0 + dx, y: y0 + level, z: z0 + dz }, crumbleIn)) placed++;
          if (placed > 0) playAt(dim, "dig.stone", { x: x0 + 0.5, y: y0 + level, z: z0 + 0.5 }, 1, 0.6 + level * 0.1);
          // The crater floor gets a glowing magma pool (it burns mobs in it, and goes when the rock under it does).
          if (level === VOLCANO_LAYERS.length - 1) {
            const vent = dim.getBlock({ x: x0, y: y0 + level, z: z0 });
            if (vent && vent.isAir && vent.below()?.typeId === VOLCANO_ROCK && !occupied(vent)) {
              vent.setType(MAGMA_POOL);
              schedulePoolCooling(vent);
            }
          }
        }),
      risesAt,
    );
  });
  // The eruption: fire and ash out of the crater, and a magma bomb every few ticks.
  for (let t = 0; t < eruptTicks; t += VOLCANO_SHOT_TICKS) {
    system.runTimeout(
      () =>
        safe("volcano eruption", () => {
          dim.spawnParticle(`${NS}:lava_eruption`, crater);
          dim.spawnParticle(`${NS}:lava_ash`, crater);
          if (t % (VOLCANO_SHOT_TICKS * 2) === 0) playAt(dim, "liquid.lava", crater, 1, 0.7);
          shootBomb(player, dim, crater, bombTarget(player, dim, base));
        }),
      built + t,
    );
  }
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
  // Same as fire: main.ts gives it only while the rule "fireresistance" is on.
  holderEffect: "fire_resistance",
  // Weapon: same powers as Lava Power, hits like a sword and sets mobs on fire.
  weapon: `${NS}:lava_greatsword`,
  weaponHit: greatswordBurn,
  // Magma pool block: burns mobs standing in it, cools away by itself. Volcano rock: crumbles away by itself.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(VOLCANO_ROCK, {
      // Backup (placed by /setblock, or the tick got lost): crumble soon anyway.
      onTick: ({ block }) =>
        safe("volcano rock", () => {
          if (block.getScheduledNamedTickCount() === 0) block.scheduleNamedTick(VOLCANO_CRUMBLE_TICK, VOLCANO_CRUMBLE_SECONDS * TICKS);
        }),
      onNamedTick: (event) =>
        safe("volcano rock crumbling", () => {
          if (event.name === VOLCANO_CRUMBLE_TICK) crumbleRock(event.block);
        }),
    });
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
    cast: (player) => safe("lava volcano", () => volcano(player)),
  },
};
