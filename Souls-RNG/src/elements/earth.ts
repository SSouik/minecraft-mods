import { EntityDamageCause, MolangVariableMap, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, EARTH_PILLAR, LOOSE_PLANTS } from "../core/blocks.js";
import { add, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS, canHurt } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== EARTH TUNABLES =====
/** Pebble blast: a short stream of stones and dust, modest damage and a small push back. */
const EARTH_STREAM_RANGE = 6;
const EARTH_STREAM_DAMAGE = 2;
const EARTH_STREAM_PUSH = 0.6;
const EARTH_STREAM_LIFT = 0.15;
/** Meteor (sneak + use; was stone pillars until 2026-12-22): a burning rock falls from the sky onto where you look, up
 *  to this far away. No projectile entity: the script moves it (particles) and does the impact. */
const METEOR_RANGE = 24;
/** It starts this high above the target and this far behind it (back towards you), so it streaks in at a slant... */
const METEOR_START_HEIGHT = 24;
const METEOR_START_BACK = 8;
/** ...and takes this many ticks to land (20 = 1 second), speeding up as it falls. */
const METEOR_FALL_TICKS = 18;
/** Impact: mobs this close are hurt, set on fire, and thrown up and away. */
const METEOR_RADIUS = 3.5;
const METEOR_DAMAGE = 8;
const METEOR_BURN_SECONDS = 3;
const METEOR_LIFT = 0.9;
const METEOR_PUSH = 0.8;
const EARTH_COOLDOWN_SECONDS = 3;
// --- Block effects (rule "blockeffects", always on) ---
/** Meteor crater (since 2026-12-22, the user's son's request; before, a ring of rubble): a bowl dug where it lands, this
 *  wide (radius in blocks) and this deep in the middle, shallower towards the rim. It stays (like a TNT hole). */
const METEOR_CRATER_RADIUS = 3.5;
const METEOR_CRATER_DEPTH = 3;
/** The crater floor is scorched: this block under each dug column, and a glowing magma block in the very middle. */
const METEOR_CRATER_FLOOR = "minecraft:blackstone";
const METEOR_CRATER_CORE = "minecraft:magma";
/** Old stone pillar blocks (Earth's special before the meteor) still in a world crumble away after about this long. */
const EARTH_PILLAR_SECONDS = 6;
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

/** Crumble delay: about EARTH_PILLAR_SECONDS (+-15%). */
function scheduleCrumble(block: Block): void {
  block.scheduleNamedTick(PILLAR_CRUMBLE_TICK, Math.max(1, Math.round(EARTH_PILLAR_SECONDS * TICKS * (0.85 + Math.random() * 0.3))));
}

/** Natural ground the meteor may dig out. Never anything built (planks, bricks, glass, furniture...), ores or farmland,
 *  so a crater next to a house leaves the house alone. Ids from vanilla mojang-blocks.json. */
const CRATER_BLOCKS = new Set(
  [
    "grass_block", "dirt", "coarse_dirt", "podzol", "mycelium", "dirt_with_roots", "grass_path", "mud", "moss_block", "pale_moss_block",
    "sand", "red_sand", "gravel", "clay", "snow", "snow_layer", "sandstone", "red_sandstone",
    "stone", "granite", "diorite", "andesite", "deepslate", "tuff", "calcite", "netherrack", "soul_sand", "soul_soil", "end_stone",
  ].map((id) => `minecraft:${id}`),
);

/** Air, or a loose plant (dug out with the ground under it). */
function open(block: Block): boolean {
  return block.isAir || LOOSE_PLANTS.has(block.typeId);
}

/** The top natural ground block of the column at (x, z) near height y (open above it), or undefined (built-on, or nothing). */
function craterTop(dim: Dimension, x: number, y: number, z: number): Block | undefined {
  for (let dy = 2; dy >= -3; dy--) {
    try {
      const block = dim.getBlock({ x, y: y + dy, z });
      if (!block || open(block)) continue;
      return CRATER_BLOCKS.has(block.typeId) ? block : undefined; // the first solid block decides
    } catch {
      // Unloaded or outside the world.
    }
  }
  return undefined;
}

/** Digs a bowl-shaped crater round `at`: deepest in the middle, a scorched floor and a magma block at the centre. Returns how many blocks it dug. */
function digCrater(dim: Dimension, at: Vector3): number {
  let dug = 0;
  const r = Math.ceil(METEOR_CRATER_RADIUS);
  const cx = Math.floor(at.x);
  const cz = Math.floor(at.z);
  const y = Math.floor(at.y);
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dz) / METEOR_CRATER_RADIUS;
      if (d > 1) continue;
      const depth = Math.round(METEOR_CRATER_DEPTH * (1 - d * d));
      if (depth <= 0) continue;
      const top = craterTop(dim, cx + dx, y, cz + dz);
      if (!top) continue;
      safe("meteor crater", () => {
        const above = top.above();
        if (above && LOOSE_PLANTS.has(above.typeId)) above.setType("minecraft:air");
        let floor: Block | undefined = top;
        for (let i = 0; i < depth && floor && CRATER_BLOCKS.has(floor.typeId); i++) {
          floor.setType("minecraft:air");
          dug++;
          floor = floor.below();
        }
        if (floor && CRATER_BLOCKS.has(floor.typeId)) floor.setType(dx === 0 && dz === 0 ? METEOR_CRATER_CORE : METEOR_CRATER_FLOOR);
      });
    }
  return dug;
}

// ===== the meteor (the special, no projectile entity) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end. */
function aimPoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = METEOR_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: METEOR_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: METEOR_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  // Looking at the sky: the ground under the far end of the look.
  const far = add(origin, scale(dir, METEOR_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: METEOR_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  return ground ? add(ground.block.location, ground.faceLocation) : far;
}

/** Calls a meteor down on where the player looks: it streaks in from the sky behind them, then lands. */
function meteor(player: Player): void {
  const dim = player.dimension;
  const target = aimPoint(player);
  const view = player.getViewDirection();
  const flat = Math.hypot(view.x, view.z);
  const back = flat > 0.01 ? { x: -view.x / flat, y: 0, z: -view.z / flat } : { x: 0, y: 0, z: 0 };
  const from = add(add(target, scale(back, METEOR_START_BACK)), { x: 0, y: METEOR_START_HEIGHT, z: 0 });
  // lava_smoke drifts along variable.stream.direction (set by the lava stream; without it the game logs Molang errors):
  // here back up along the path, so the smoke trails behind the rock.
  const up = sub(from, target);
  const smoke = new MolangVariableMap();
  smoke.setSpeedAndDirection("variable.stream", 1, scale(up, 1 / Math.max(0.01, length(up))));
  playAt(dim, "mob.blaze.shoot", player.location, 0.8, 0.5);
  playAt(dim, "fire.ignite", target, 1, 0.5);
  for (let t = 1; t <= METEOR_FALL_TICKS; t++) {
    const k = (t / METEOR_FALL_TICKS) ** 1.6; // speeds up as it falls
    const at = add(from, scale(sub(target, from), k));
    system.runTimeout(
      () =>
        safe("meteor fall", () => {
          dim.spawnParticle(`${NS}:meteor_rock`, at);
          dim.spawnParticle(`${NS}:fireball_trail`, at);
          dim.spawnParticle(`${NS}:lava_smoke`, at, smoke);
          if (t % 6 === 0) playAt(dim, "mob.ghast.fireball", at, 1, 0.6);
        }),
      t,
    );
  }
  system.runTimeout(() => safe("meteor impact", () => meteorImpact(player, dim, target)), METEOR_FALL_TICKS + 1);
}

/** The meteor lands: a blast, mobs near it hurt, burning and thrown, and a crater dug into the ground. */
function meteorImpact(player: Player, dim: Dimension, at: Vector3): void {
  safe("meteor blast", () => {
    dim.spawnParticle("minecraft:huge_explosion_emitter", at);
    dim.spawnParticle(`${NS}:earth_crumble`, add(at, { x: 0, y: 0.5, z: 0 }));
  });
  ringBurst(dim, at, METEOR_RADIUS * 0.6, [`${NS}:earth_burst`], 8);
  safe("meteor smoke", () => {
    const rising = new MolangVariableMap();
    rising.setSpeedAndDirection("variable.stream", 1, { x: 0, y: 1, z: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      dim.spawnParticle(`${NS}:lava_smoke`, { x: at.x + Math.cos(a) * METEOR_RADIUS * 0.3, y: at.y + 0.5, z: at.z + Math.sin(a) * METEOR_RADIUS * 0.3 }, rising);
    }
  });
  playAt(dim, "random.explode", at, 1.2, 0.7);
  playAt(dim, "mace.heavy_smash_ground", at, 1, 0.6);
  if (player.isValid)
    for (const target of dim.getEntities({ location: at, maxDistance: METEOR_RADIUS, ...NOT_TARGETS })) {
      if (!canHurt(target, player)) continue;
      hurt(target, player, METEOR_DAMAGE, EntityDamageCause.entityAttack);
      safe("meteor burn", () => target.setOnFire(METEOR_BURN_SECONDS, true));
      push(target, sub(target.location, at), METEOR_PUSH, METEOR_LIFT);
    }
  blockEffects("meteor crater", () => {
    if (digCrater(dim, at) > 0) playAt(dim, "dig.gravel", at, 1, 0.6);
  });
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
  // Stone pillar block (Earth's old special; the meteor makes none): any left in a world crumble away by themselves.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(EARTH_PILLAR, {
      // Backup (placed by /setblock, or the tick got lost): crumble later anyway.
      onTick: ({ block }) =>
        safe("earth pillar", () => {
          if (block.getScheduledNamedTickCount() === 0) scheduleCrumble(block);
        }),
      onNamedTick: (event) =>
        safe("earth pillar crumbling", () => {
          if (event.name === PILLAR_CRUMBLE_TICK) crumble(event.block);
        }),
    });
  },
  special: {
    cooldownSeconds: EARTH_COOLDOWN_SECONDS,
    cast: (player) => safe("earth meteor", () => meteor(player)),
  },
};
