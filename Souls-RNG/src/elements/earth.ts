import { EntityDamageCause, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, EARTH_PILLAR, groundUnder, REPLACEABLE_PLANTS } from "../core/blocks.js";
import { add, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS, canHurt } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== EARTH TUNABLES =====
/** Pebble blast: a short stream of stones and dust, modest damage and a small push back. */
const EARTH_STREAM_RANGE = 6;
const EARTH_STREAM_DAMAGE = 2;
const EARTH_STREAM_PUSH = 0.6;
const EARTH_STREAM_LIFT = 0.15;
/** Stone pillars (sneak + use): burst from the ground where you look, up to this far away. No projectile. */
const EARTH_PILLAR_RANGE = 16;
/** How many pillars (1 = only where you look; 3 = one there plus one each side). */
const EARTH_PILLARS = 3;
/** Blocks between the middle pillar and the side pillars. */
const EARTH_PILLAR_SPACING = 2;
/** Mobs this close to a pillar are thrown up into the air and hurt (once per cast, even if near two pillars). */
const EARTH_PILLAR_RADIUS = 1.6;
const EARTH_PILLAR_DAMAGE = 4;
const EARTH_PILLAR_LIFT = 1.0;
const EARTH_PILLAR_PUSH = 0.3;
const EARTH_COOLDOWN_SECONDS = 2.5;
// --- Block effects (rule "blockeffects", always on) ---
/** Real stone pillars: 2 or 3 blocks tall, only into air, never inside a mob or player; they crumble after about EARTH_PILLAR_SECONDS (+-15%, top first). */
const EARTH_PILLAR_MIN_HEIGHT = 2;
const EARTH_PILLAR_MAX_HEIGHT = 3;
const EARTH_PILLAR_SECONDS = 6;
/** Ticks after the cast before the first block rises (the mob is already flying up), and between levels. */
const EARTH_PILLAR_RISE_DELAY_TICKS = 3;
const EARTH_PILLAR_LEVEL_TICKS = 2;
/** true = a pillar may also replace a short plant (grass, small flowers) at its foot; false = only air, plants block it. */
const EARTH_PILLAR_OVER_PLANTS = true;
/** Pebble blast: most blocks packed per hit (sand -> sandstone, red sand -> red sandstone, mud -> packed mud). */
const EARTH_STREAM_BLOCKS_MAX = 1;
// --- Boulder Axe (elem:earth_axe, Earth's weapon): a melee hit is a ground slam ---
/** Knock the mob UP (lift) and a little away from the player. */
const EARTH_AXE_HIT_LIFT = 0.5;
const EARTH_AXE_HIT_PUSH = 0.3;
/** Slowness after the slam: seconds and level (1 = Slowness I). */
const EARTH_AXE_HIT_SLOW_SECONDS = 1.5;
const EARTH_AXE_HIT_SLOW_LEVEL = 1;
/** Heavy stone thud: volume and pitch (lower pitch = heavier). */
const EARTH_AXE_HIT_VOLUME = 0.8;
const EARTH_AXE_HIT_PITCH = 0.8;

// ===== earth block effects =====
/** The Earth Power pillar block (packs/BP/blocks/earth_pillar.json). */
/** Named tick (scheduled on each pillar block) that crumbles it away. */
const PILLAR_CRUMBLE_TICK = `${NS}:crumble`;

/** The pebble blast packs loose ground hard. Ids from vanilla mojang-blocks.json (no states). */
const PACKED: Record<string, string> = {
  "minecraft:sand": "minecraft:sandstone",
  "minecraft:red_sand": "minecraft:red_sandstone",
  "minecraft:mud": "minecraft:packed_mud",
};

function earthBlock(block: Block): boolean {
  const to = PACKED[block.typeId];
  if (!to) return false;
  block.setType(to);
  return true;
}

/** A pillar block crumbles: dust, a gravel sound, gone (drops nothing). */
function crumble(block: Block): void {
  if (block.typeId !== EARTH_PILLAR) return;
  const at = block.center();
  block.setType("minecraft:air");
  block.dimension.spawnParticle(`${NS}:earth_crumble`, at);
  playAt(block.dimension, "dig.gravel", at, 0.6, 0.8);
}

/** Crumble delay: about EARTH_PILLAR_SECONDS, lower levels a bit later so a pillar crumbles from the top. */
function scheduleCrumble(block: Block, level: number): void {
  const base = EARTH_PILLAR_SECONDS * TICKS * (0.85 + Math.random() * 0.3);
  block.scheduleNamedTick(PILLAR_CRUMBLE_TICK, Math.max(1, Math.round(base + (EARTH_PILLAR_MAX_HEIGHT - level) * 4)));
}

/** True if a mob, player or item could be inside this block spot (feet up to 2 blocks below it, or in it). */
function occupied(spot: Block): boolean {
  const cx = spot.x + 0.5;
  const cz = spot.z + 0.5;
  for (const e of spot.dimension.getEntities({ location: spot.center(), maxDistance: 2.5 })) {
    const p = e.location;
    if (Math.abs(p.x - cx) < 0.85 && Math.abs(p.z - cz) < 0.85 && p.y < spot.y + 1 && p.y > spot.y - 2) return true;
  }
  return false;
}

/** The open spot on the ground in the column at (x, z), searching around height y: air (or a short plant) on standable ground. */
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

/** Real pillar blocks rising level by level from `foot`, stopping at anything that isn't air or where a mob is. */
function raisePillar(foot: Block): void {
  const height = EARTH_PILLAR_MIN_HEIGHT + Math.floor(Math.random() * (EARTH_PILLAR_MAX_HEIGHT - EARTH_PILLAR_MIN_HEIGHT + 1));
  const dim = foot.dimension;
  const base = foot.location;
  const rise = (level: number): void =>
    safe("earth pillar blocks", () => {
      const spot = dim.getBlock({ x: base.x, y: base.y + level, z: base.z });
      if (!spot) return;
      const free = spot.isAir || (level === 0 && EARTH_PILLAR_OVER_PLANTS && REPLACEABLE_PLANTS.has(spot.typeId));
      if (!free || occupied(spot)) return; // stops the pillar here
      spot.setType(EARTH_PILLAR);
      scheduleCrumble(spot, level);
      playAt(dim, "dig.stone", spot.center(), 0.8, 0.6 + level * 0.1);
      if (level + 1 < height) system.runTimeout(() => rise(level + 1), EARTH_PILLAR_LEVEL_TICKS);
    });
  system.runTimeout(() => rise(0), EARTH_PILLAR_RISE_DELAY_TICKS);
}

// ===== stone pillars (the special, no projectile) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end. */
function aimPoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = EARTH_PILLAR_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: EARTH_PILLAR_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: EARTH_PILLAR_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  // Looking at the sky: the ground under the far end of the look.
  const far = add(origin, scale(dir, EARTH_PILLAR_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: EARTH_PILLAR_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  return ground ? add(ground.block.location, ground.faceLocation) : far;
}

function earthPillars(player: Player): void {
  const dim = player.dimension;
  const at = aimPoint(player);
  const view = player.getViewDirection();
  const flat = Math.hypot(view.x, view.z);
  const side = flat > 0.01 ? { x: -view.z / flat, y: 0, z: view.x / flat } : { x: 1, y: 0, z: 0 };
  const offsets = [0, -EARTH_PILLAR_SPACING, EARTH_PILLAR_SPACING].slice(0, Math.max(1, Math.min(3, EARTH_PILLARS as number)));
  const thrown = new Set<string>();
  playAt(dim, "mace.heavy_smash_ground", at, 1, 0.8);
  for (const offset of offsets) {
    const p = add(at, scale(side, offset));
    const foot = groundSpot(dim, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    // Where the pillar bursts: the ground spot, else the aim point itself (always particles and the throw, even with no ground).
    const base: Vector3 = foot ? foot.bottomCenter() : p;
    ringBurst(dim, base, 1.5, [`${NS}:earth_burst`], 4);
    safe("earth pillar particles", () => dim.spawnParticle(`${NS}:earth_pillar`, base));
    playAt(dim, "dig.deepslate", base, 1, 0.7);
    safe("earth pillar throw", () => {
      for (const target of dim.getEntities({ location: add(base, { x: 0, y: 0.5, z: 0 }), maxDistance: EARTH_PILLAR_RADIUS, ...NOT_TARGETS })) {
        if (thrown.has(target.id) || !canHurt(target, player)) continue;
        thrown.add(target.id);
        throwUp(target, player, base);
      }
    });
    if (foot) blockEffects("earth pillar blocks", () => raisePillar(foot));
  }
}

function throwUp(target: Entity, player: Player, from: Vector3): void {
  hurt(target, player, EARTH_PILLAR_DAMAGE, EntityDamageCause.entityAttack);
  push(target, sub(target.location, from), EARTH_PILLAR_PUSH, EARTH_PILLAR_LIFT);
}

// ===== Boulder Axe hit =====
/** A melee hit with the Boulder Axe: a ground slam. Stone and dirt fly up at the mob, it is knocked up and a bit away, slowed for a moment, with a heavy stone thud. */
function boulderSlam(target: Entity, player: Player): void {
  push(target, sub(target.location, player.location), EARTH_AXE_HIT_PUSH, EARTH_AXE_HIT_LIFT);
  effect(target, "slowness", EARTH_AXE_HIT_SLOW_SECONDS, EARTH_AXE_HIT_SLOW_LEVEL);
  safe("boulder slam", () => {
    const dim = target.dimension;
    dim.spawnParticle(`${NS}:earth_burst`, target.location);
    dim.spawnParticle(`${NS}:earth_crumble`, add(target.location, { x: 0, y: 0.5, z: 0 }));
  });
  playAt(target.dimension, "mace.smash_ground", target.location, EARTH_AXE_HIT_VOLUME, EARTH_AXE_HIT_PITCH);
  playAt(target.dimension, "dig.stone", target.location, EARTH_AXE_HIT_VOLUME, EARTH_AXE_HIT_PITCH);
}

// ===== the element =====
export const earth: Element = {
  label: "§nEarth",
  streamParticle: `${NS}:earth_stream`,
  streamExtraParticle: `${NS}:earth_dust`,
  streamRange: EARTH_STREAM_RANGE,
  streamStartSound: "hit.gravel",
  streamSound: "dig.gravel",
  streamHit(target, player) {
    hurt(target, player, EARTH_STREAM_DAMAGE, EntityDamageCause.entityAttack);
    push(target, player.getViewDirection(), EARTH_STREAM_PUSH, EARTH_STREAM_LIFT);
  },
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, EARTH_STREAM_BLOCKS_MAX, false, earthBlock),
  handParticle: `${NS}:hand_earth`,
  flyParticle: `${NS}:fly_dust`,
  trailParticle: `${NS}:earth_trail`,
  flySound: "step.gravel",
  weapon: `${NS}:earth_axe`,
  weaponHit: boulderSlam,
  // Stone pillar block: crumbles away by itself.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(EARTH_PILLAR, {
      // Backup (placed by /setblock, or the tick got lost): crumble later anyway.
      onTick: ({ block }) =>
        safe("earth pillar", () => {
          if (block.getScheduledNamedTickCount() === 0) scheduleCrumble(block, 0);
        }),
      onNamedTick: (event) =>
        safe("earth pillar crumbling", () => {
          if (event.name === PILLAR_CRUMBLE_TICK) crumble(event.block);
        }),
    });
  },
  special: {
    cooldownSeconds: EARTH_COOLDOWN_SECONDS,
    cast: (player) => safe("earth pillars", () => earthPillars(player)),
  },
};
