import { BlockPermutation, EntityDamageCause, system, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { blockEffects, CRYSTAL_CAGE } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, effect, hurt, NS, playAt, ringBurst, safe, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== CRYSTAL TUNABLES =====
/** Shard spray: sharp amethyst shards that pierce, so every mob along the stream is hit (the shared stream already hits all mobs in the cone). A bit more reach than most. */
const CRYSTAL_STREAM_RANGE = 8;
const CRYSTAL_STREAM_DAMAGE = 2;
/** A little chime on each mob a shard hits (volume, pitch). */
const CRYSTAL_HIT_CHIME_VOLUME = 0.6;
const CRYSTAL_HIT_CHIME_PITCH = 1.3;
/** Crystal ball (sneak + use): shatters into a crystal cage. Mobs in the radius are hurt and rooted (Slowness 7 = can't walk, like Nature's seed ball). */
const CRYSTAL_BALL_SPEED = 1.6;
const CRYSTAL_BALL_DAMAGE = 4;
const CRYSTAL_BALL_RADIUS = 3.5;
const CRYSTAL_ROOT_SECONDS = 4;
const CRYSTAL_ROOT_LEVEL = 7;
/** A ring of crystal shards shows around each caged mob, renewed every this many ticks while it is rooted. */
const CRYSTAL_RING_EVERY_TICKS = 20;
/** Amethyst Blade (elem:crystal_blade): a melee hit shatters crystal shards at the mob and slows it (Slowness level, seconds), with a chime (volume, pitch). */
const CRYSTAL_BLADE_SLOW_SECONDS = 2;
const CRYSTAL_BLADE_SLOW_LEVEL = 2;
const CRYSTAL_BLADE_CHIME_VOLUME = 0.8;
const CRYSTAL_BLADE_CHIME_PITCH = 1.1;
/** A soft shard-break crack under the chime (volume, pitch), and how high on the mob the shards pop out (blocks above its feet). */
const CRYSTAL_BLADE_CRACK_VOLUME = 0.5;
const CRYSTAL_BLADE_CRACK_PITCH = 1.2;
const CRYSTAL_BLADE_SHARDS_HEIGHT = 0.9;
// --- Block effects (rule "blockeffects", always on) ---
/** Crystal ball: a real cage of see-through crystal blocks (elem:crystal_cage) around each rooted mob, only into air and never inside anyone. */
const CRYSTAL_CAGE_TOP = true;
/** Most cage blocks per mob and per cast; mobs wider than this many blocks get no block cage (ghasts, ender dragon...). */
const CRYSTAL_CAGE_BLOCKS_PER_MOB = 16;
const CRYSTAL_CAGE_BLOCKS_MAX = 40;
const CRYSTAL_CAGE_MAX_MOB_WIDTH = 2;
/** The cage melts away after about this long (+-15%), so mobs walk free again when the root wears off. */
const CRYSTAL_CAGE_SECONDS = 6;
/** Ticks before the lowest ring of cage blocks grows, and between the rings (it grows from the ground up). */
const CRYSTAL_CAGE_GROW_DELAY_TICKS = 2;
const CRYSTAL_CAGE_LEVEL_TICKS = 2;
/** Shard spray: chance per hit that a small amethyst crystal grows on the stone surface it hits (stays; vanilla block). */
const CRYSTAL_GROW_CHANCE = 0.3;
/** Which crystal grows: small, medium, large bud or a full cluster (only the cluster drops shards when mined). Weights. */
const CRYSTAL_GROW_WEIGHTS: [string, number][] = [
  ["minecraft:small_amethyst_bud", 4],
  ["minecraft:medium_amethyst_bud", 3],
  ["minecraft:large_amethyst_bud", 2],
  ["minecraft:amethyst_cluster", 1],
];

// ===== crystal cage block (packs/BP/blocks/crystal_cage.json): see-through, glows a little, melts by itself =====
/** Named tick (scheduled on each cage block) that shatters it. */
const CAGE_SHATTER_TICK = `${NS}:shatter`;

function scheduleShatter(block: Block, level: number): void {
  const base = CRYSTAL_CAGE_SECONDS * TICKS * (0.85 + Math.random() * 0.3);
  // Higher blocks a little earlier, so the cage melts from the top.
  block.scheduleNamedTick(CAGE_SHATTER_TICK, Math.max(1, Math.round(base - level * 3)));
}

function shatter(block: Block): void {
  if (block.typeId !== CRYSTAL_CAGE) return;
  const at = block.center();
  block.setType("minecraft:air");
  block.dimension.spawnParticle(`${NS}:crystal_shatter`, at);
  playAt(block.dimension, "break.amethyst_cluster", at, 0.4, 1.2);
}

/** True if any entity's box (mob, player, item...) overlaps this block spot. */
function occupied(spot: Block): boolean {
  for (const e of spot.dimension.getEntities({ location: spot.center(), maxDistance: 4 })) {
    try {
      const { center: c, extent: h } = e.getAABB();
      const m = 0.05;
      if (c.x + h.x > spot.x - m && c.x - h.x < spot.x + 1 + m && c.y + h.y > spot.y - m && c.y - h.y < spot.y + 1 + m && c.z + h.z > spot.z - m && c.z - h.z < spot.z + 1 + m) return true;
    } catch {
      // No box: fall back to the feet position with a wide margin.
      const p = e.location;
      if (Math.abs(p.x - (spot.x + 0.5)) < 0.9 && Math.abs(p.z - (spot.z + 0.5)) < 0.9 && p.y < spot.y + 1 && p.y > spot.y - 2) return true;
    }
  }
  return false;
}

/** The block spots of a cage around a mob: the sides of its footprint (no corners) for each level it fills, plus a lid. Grouped by level. */
function cageSpots(target: Entity): Vector3[][] {
  let box: { min: Vector3; max: Vector3 };
  try {
    const { center: c, extent: h } = target.getAABB();
    box = { min: { x: c.x - h.x, y: c.y - h.y, z: c.z - h.z }, max: { x: c.x + h.x, y: c.y + h.y, z: c.z + h.z } };
  } catch {
    const p = target.location;
    box = { min: { x: p.x - 0.3, y: p.y, z: p.z - 0.3 }, max: { x: p.x + 0.3, y: p.y + 1.8, z: p.z + 0.3 } };
  }
  const x0 = Math.floor(box.min.x), x1 = Math.floor(box.max.x - 0.001);
  const z0 = Math.floor(box.min.z), z1 = Math.floor(box.max.z - 0.001);
  const y0 = Math.floor(box.min.y + 0.001), y1 = Math.floor(box.max.y - 0.001);
  if (x1 - x0 + 1 > CRYSTAL_CAGE_MAX_MOB_WIDTH || z1 - z0 + 1 > CRYSTAL_CAGE_MAX_MOB_WIDTH) return [];
  const levels: Vector3[][] = [];
  for (let y = y0; y <= Math.min(y1, y0 + 2); y++) {
    const ring: Vector3[] = [];
    for (let x = x0; x <= x1; x++) ring.push({ x, y, z: z0 - 1 }, { x, y, z: z1 + 1 });
    for (let z = z0; z <= z1; z++) ring.push({ x: x0 - 1, y, z }, { x: x1 + 1, y, z });
    levels.push(ring);
  }
  if (CRYSTAL_CAGE_TOP) {
    const lid: Vector3[] = [];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) lid.push({ x, y: Math.min(y1, y0 + 2) + 1, z });
    levels.push(lid);
  }
  return levels;
}

/** Grows cage blocks around the rooted mobs, ring by ring from the ground up, sharing one budget per cast. */
function buildCages(dim: Dimension, targets: Entity[]): void {
  let budget = CRYSTAL_CAGE_BLOCKS_MAX;
  targets.forEach((target) => {
    if (budget <= 0 || !target.isValid) return;
    const levels = cageSpots(target);
    let mine = Math.min(CRYSTAL_CAGE_BLOCKS_PER_MOB, budget, levels.reduce((n, level) => n + level.length, 0));
    budget -= mine;
    levels.forEach((level, i) =>
      system.runTimeout(
        () =>
          safe("crystal cage blocks", () => {
            for (const p of level) {
              if (mine <= 0) return;
              const spot = dim.getBlock(p);
              if (!spot || !spot.isAir || occupied(spot)) continue;
              spot.setType(CRYSTAL_CAGE);
              scheduleShatter(spot, i);
              mine--;
            }
            playAt(dim, "place.amethyst_cluster", { x: level[0].x + 0.5, y: level[0].y + 0.5, z: level[0].z + 0.5 }, 0.7, 0.9 + i * 0.15);
          }),
        CRYSTAL_CAGE_GROW_DELAY_TICKS + i * CRYSTAL_CAGE_LEVEL_TICKS,
      ),
    );
  });
}

/** A ring of crystal shards around a caged mob, renewed while it is rooted. */
function cageRing(target: Entity): void {
  const times = Math.max(1, Math.floor((CRYSTAL_ROOT_SECONDS * TICKS) / CRYSTAL_RING_EVERY_TICKS));
  for (let i = 0; i < times; i++)
    system.runTimeout(
      () =>
        safe("crystal ring", () => {
          if (target.isValid) target.dimension.spawnParticle(`${NS}:crystal_ring`, target.location);
        }),
      i * CRYSTAL_RING_EVERY_TICKS,
    );
}

// ===== shard spray block effect: amethyst grows on stone =====
// Ids checked in vendor/bedrock-samples/metadata/vanilladata_modules/mojang-blocks.json; the buds and cluster have one state,
// "minecraft:block_face" (down, up, north, south, west, east) = the way the crystal points (away from the block it sits on).
const STONE_LIKE = new Set(
  [
    "stone", "cobblestone", "mossy_cobblestone", "smooth_stone", "stone_bricks", "mossy_stone_bricks", "cracked_stone_bricks",
    "granite", "diorite", "andesite", "polished_granite", "polished_diorite", "polished_andesite",
    "deepslate", "cobbled_deepslate", "polished_deepslate", "deepslate_bricks", "deepslate_tiles",
    "tuff", "polished_tuff", "tuff_bricks", "calcite", "smooth_basalt", "basalt", "polished_basalt", "blackstone",
    "dripstone_block", "amethyst_block", "budding_amethyst", "netherrack", "end_stone", "sandstone", "red_sandstone",
    "obsidian", "crying_obsidian",
  ].map((id) => `minecraft:${id}`),
);
/** Neighbour offset -> the face of that neighbour that touches our spot (= the way a crystal on it points). */
const NEIGHBOURS: [Vector3, string][] = [
  [{ x: 0, y: -1, z: 0 }, "up"],
  [{ x: 0, y: 1, z: 0 }, "down"],
  [{ x: 0, y: 0, z: -1 }, "south"],
  [{ x: 0, y: 0, z: 1 }, "north"],
  [{ x: -1, y: 0, z: 0 }, "east"],
  [{ x: 1, y: 0, z: 0 }, "west"],
];

function pickCrystal(): string {
  const total = CRYSTAL_GROW_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [id, w] of CRYSTAL_GROW_WEIGHTS) if ((r -= w) < 0) return id;
  return CRYSTAL_GROW_WEIGHTS[0][0];
}

/** `at` is just in front of the face the shards hit: grow one crystal in that air spot, on the stone face nearest to `at`. */
function growCrystal(dim: Dimension, at: Vector3): void {
  if (Math.random() >= CRYSTAL_GROW_CHANCE) return;
  const spot = dim.getBlock({ x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) });
  if (!spot || !spot.isAir || occupied(spot)) return;
  const sorted = NEIGHBOURS.map(([o, face]) => {
    const c = { x: spot.x + o.x + 0.5, y: spot.y + o.y + 0.5, z: spot.z + o.z + 0.5 };
    return { o, face, d: Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z) };
  }).sort((a, b) => a.d - b.d);
  for (const { o, face } of sorted) {
    const support = spot.offset(o);
    if (!support || !STONE_LIKE.has(support.typeId)) continue;
    const id: string = pickCrystal();
    spot.setPermutation(BlockPermutation.resolve(id, { "minecraft:block_face": face }));
    playAt(dim, "place.amethyst_cluster", spot.center(), 0.8, 1.1);
    return;
  }
}

// ===== Amethyst Blade: melee hit =====
function bladeShatter(target: Entity): void {
  effect(target, "slowness", CRYSTAL_BLADE_SLOW_SECONDS, CRYSTAL_BLADE_SLOW_LEVEL);
  if (!target.isValid) return;
  safe("amethyst blade shards", () => {
    const at = { x: target.location.x, y: target.location.y + CRYSTAL_BLADE_SHARDS_HEIGHT, z: target.location.z };
    target.dimension.spawnParticle(`${NS}:crystal_shatter`, at);
    target.dimension.spawnParticle(`${NS}:crystal_glint`, at);
  });
  playAt(target.dimension, "chime.amethyst_block", target.location, CRYSTAL_BLADE_CHIME_VOLUME, CRYSTAL_BLADE_CHIME_PITCH);
  playAt(target.dimension, "break.amethyst_cluster", target.location, CRYSTAL_BLADE_CRACK_VOLUME, CRYSTAL_BLADE_CRACK_PITCH);
}

// ===== the element =====
export const crystal: Element = {
  label: "§dCrystal",
  weapon: `${NS}:crystal_blade`,
  weaponHit: bladeShatter,
  streamParticle: `${NS}:crystal_stream`,
  streamExtraParticle: `${NS}:crystal_glint`,
  streamRange: CRYSTAL_STREAM_RANGE,
  streamStartSound: "place.amethyst_cluster",
  streamSound: "hit.amethyst_cluster",
  streamHit(target, player) {
    hurt(target, player, CRYSTAL_STREAM_DAMAGE, EntityDamageCause.entityAttack);
    if (target.isValid) playAt(target.dimension, "chime.amethyst_block", target.location, CRYSTAL_HIT_CHIME_VOLUME, CRYSTAL_HIT_CHIME_PITCH);
  },
  streamBlocks: (dim, at) => growCrystal(dim, at),
  handParticle: `${NS}:hand_crystal`,
  handCoreParticle: `${NS}:hand_crystal_core`,
  handSpin: true,
  flyParticle: `${NS}:fly_crystal`,
  trailParticle: `${NS}:crystal_trail`,
  flySound: "chime.amethyst_block",
  // Holder bonus: none (the cage root is already strong).
  // Crystal cage block: shatters by itself.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(CRYSTAL_CAGE, {
      // Backup (placed by /setblock, or the tick got lost): shatter later anyway.
      onTick: ({ block }) =>
        safe("crystal cage", () => {
          if (block.getScheduledNamedTickCount() === 0) scheduleShatter(block, 0);
        }),
      onNamedTick: (event) =>
        safe("crystal cage shattering", () => {
          if (event.name === CAGE_SHATTER_TICK) shatter(event.block);
        }),
    });
  },
  special: {
    projectile: `${NS}:crystal_ball`,
    projectileTrail: `${NS}:crystal_ball_trail`,
    launchSound: "place.amethyst_block",
    speed: CRYSTAL_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, CRYSTAL_BALL_RADIUS, [`${NS}:crystal_burst`]);
      playAt(dimension, "break.amethyst_block", at, 1, 0.9);
      playAt(dimension, "chime.amethyst_block", at, 1, 0.8);
      const caged: Entity[] = [];
      areaEffect(dimension, at, CRYSTAL_BALL_RADIUS, source, (target) => {
        hurt(target, source, CRYSTAL_BALL_DAMAGE, EntityDamageCause.entityAttack);
        effect(target, "slowness", CRYSTAL_ROOT_SECONDS, CRYSTAL_ROOT_LEVEL);
        if (!target.isValid) return;
        caged.push(target);
        cageRing(target);
      });
      blockEffects("crystal cage", () => buildCages(dimension, caged));
    },
  },
};
