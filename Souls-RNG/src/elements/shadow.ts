import { Direction, EntityDamageCause, MolangVariableMap, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, LOOSE_PLANTS } from "../core/blocks.js";
import { add, areaEffect, canHurt, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, sub, TICKS } from "../core/helpers.js";
import { on } from "../core/settings.js";
import type { Element } from "../core/types.js";

// ===== SHADOW TUNABLES =====
/** Shadow smoke (stream): small magic damage and Wither (2026-12-23, was Blindness, which mobs mostly ignore). Wither
 *  SHADOW_STREAM_WITHER_LEVEL (II: 1 damage a second) for SHADOW_STREAM_WITHER_SECONDS, given again only when the mob's
 *  Wither is nearly out (re-adding it every hit would restart its damage timer), so it keeps hurting after the smoke
 *  stops. Undead (zombies, skeletons) are hurt by it too; the wither skeleton and the wither aren't. */
const SHADOW_STREAM_DAMAGE = 1;
const SHADOW_STREAM_WITHER_SECONDS = 4;
const SHADOW_STREAM_WITHER_LEVEL = 2;
/** Holding Shadow Power (or the Shadow Scythe) lets you see in the dark (2026-12-23). */
const HOLDER_NIGHT_VISION = true;
/** Black hole orb (sneak + use): flies like the other balls, opens a black hole where it lands. */
const SHADOW_ORB_SPEED = 1.3;
/** Seconds between two orbs. Longer than the hole lasts, so a player normally has one hole at a time;
 *  if an orb still lands while that player's last hole is open, the old hole collapses at once (one hole per player). */
const SHADOW_COOLDOWN_SECONDS = 6;
/** How long a black hole stays open, and how far above the impact point its middle floats. */
const SHADOW_HOLE_SECONDS = 5;
const SHADOW_HOLE_HEIGHT = 1;
/** Pull: mobs within this radius are pulled toward the middle every SHADOW_PULL_EVERY_TICKS ticks.
 *  Strength (blocks per tick) goes from SHADOW_PULL_EDGE at the edge to SHADOW_PULL_CENTRE near the middle,
 *  but never more than SHADOW_PULL_MAX_SHARE of the distance left, so mobs don't shoot through. */
const SHADOW_PULL_RADIUS = 8;
const SHADOW_PULL_EVERY_TICKS = 2;
const SHADOW_PULL_EDGE = 0.15;
const SHADOW_PULL_CENTRE = 0.5;
const SHADOW_PULL_MAX_SHARE = 0.3;
/** Most up/down speed given while pulling (mobs float a little toward the middle). */
const SHADOW_PULL_MAX_LIFT = 0.12;
/** Dropped items and xp orbs are pulled too (never destroyed; they gather under the middle). Impulse strength. */
const SHADOW_ITEM_PULL = 0.25;
/** Mobs this close to the middle take damage every SHADOW_CORE_DAMAGE_EVERY_TICKS ticks. */
const SHADOW_CORE_RADIUS = 1.5;
const SHADOW_CORE_DAMAGE = 2;
const SHADOW_CORE_DAMAGE_EVERY_TICKS = 10;
/** Collapse at the end: mobs in this radius take damage and are thrown outward. */
const SHADOW_COLLAPSE_RADIUS = 6;
const SHADOW_COLLAPSE_DAMAGE = 3;
const SHADOW_COLLAPSE_PUSH = 2;
const SHADOW_COLLAPSE_LIFT = 0.7;
/** The deep hum is played again every this many ticks. */
const SHADOW_HUM_EVERY_TICKS = 30;
/** true = you turn invisible while flying with Shadow Power (ends within SHADOW_INVISIBLE_TICKS of landing). */
const SHADOW_FLY_INVISIBLE = true;
const SHADOW_INVISIBLE_TICKS = 15;
// --- Block effects (rule "blockeffects", always on) ---
/** Black hole: tears up loose plants (they drop) and snow layers near where the orb landed, a few every second, at most SHADOW_HOLE_BLOCKS_MAX. */
const SHADOW_HOLE_BLOCK_RADIUS = 4;
const SHADOW_HOLE_BLOCKS_PER_SECOND = 6;
const SHADOW_HOLE_BLOCKS_MAX = 30;
// --- Shadow Scythe (elem:shadow_scythe): a melee hit with it also blinds and weakens the mob (only mobs canHurt allows) ---
const SHADOW_SCYTHE_BLIND_SECONDS = 3;
const SHADOW_SCYTHE_WEAK_SECONDS = 2;
/** Weakness level (1 = Weakness I). */
const SHADOW_SCYTHE_WEAK_LEVEL = 1;
/** The hit sound: a soft swoosh, quiet. */
const SHADOW_SCYTHE_SOUND_VOLUME = 0.5;
const SHADOW_SCYTHE_SOUND_PITCH = 1.3;

// ===== shadow block effects =====
/** Black hole: loose plants are torn out (they drop like when broken), snow layers vanish. Nothing else. */
function shadowBlock(block: Block): boolean {
  const id = block.typeId;
  if (LOOSE_PLANTS.has(id)) {
    const { x, y, z } = block.location;
    block.dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
    return true;
  }
  if (id === "minecraft:snow_layer") {
    block.setType("minecraft:air");
    return true;
  }
  return false;
}

// ===== black hole =====
interface Hole {
  key: string;
  dimension: Dimension;
  /** Where the orb landed (block effects) and the floating middle (pull, particles). */
  ground: Vector3;
  centre: Vector3;
  source: Entity | undefined;
  startTick: number;
  run: number;
  blocksChanged: number;
}
/** Open holes by owner (player id): one per player. */
const holes = new Map<string, Hole>();
let ownerless = 0;

/** Pulls one mob toward the middle: stronger the closer it is, a little up or down toward the middle's height. */
function pullMob(target: Entity, hole: Hole): void {
  const to = sub(hole.centre, target.location);
  const flat = Math.hypot(to.x, to.z);
  const closeness = 1 - Math.min(1, flat / SHADOW_PULL_RADIUS);
  const strength = Math.min(SHADOW_PULL_EDGE + (SHADOW_PULL_CENTRE - SHADOW_PULL_EDGE) * closeness, flat * SHADOW_PULL_MAX_SHARE);
  // Feet a bit below the middle, so the body floats in the core.
  const dy = to.y - 0.6;
  const lift = Math.max(-SHADOW_PULL_MAX_LIFT, Math.min(SHADOW_PULL_MAX_LIFT, dy * 0.08));
  try {
    if (!target.isValid) return;
    const x = flat > 0.01 ? (to.x / flat) * strength : 0;
    const z = flat > 0.01 ? (to.z / flat) * strength : 0;
    target.applyKnockback({ x, z }, lift);
  } catch {
    // Can't be knocked back (or vanished).
  }
}

/** Pulls a dropped item or xp orb toward the spot under the middle (impulse: knockback is for mobs). */
function pullLoose(item: Entity, hole: Hole): void {
  const goal = add(hole.centre, { x: 0, y: -SHADOW_HOLE_HEIGHT + 0.2, z: 0 });
  const to = sub(goal, item.location);
  const d = length(to);
  try {
    if (!item.isValid) return;
    item.clearVelocity();
    if (d > 0.3) item.applyImpulse(scale(to, Math.min(SHADOW_ITEM_PULL, d * SHADOW_PULL_MAX_SHARE) / d));
  } catch {
    // Vanished (picked up) meanwhile.
  }
}

function holeTick(hole: Hole, age: number): void {
  const { dimension: dim, centre } = hole;
  if (hole.source && !hole.source.isValid) hole.source = undefined;
  // Looks: black core, a turning purple ring, wisps spiralling in, a deep hum.
  if (age % 2 === 0) {
    safe("black hole particles", () => {
      dim.spawnParticle(`${NS}:shadow_core`, centre);
      dim.spawnParticle(`${NS}:shadow_ring`, centre);
    });
  }
  if (age % 3 === 0) safe("black hole wisps", () => dim.spawnParticle(`${NS}:shadow_wisp`, centre));
  if (age % SHADOW_HUM_EVERY_TICKS === 0) {
    playAt(dim, "portal.portal", centre, 0.7, 0.5);
    playAt(dim, "beacon.ambient", centre, 1, 0.5);
  }
  // Pull mobs (only those powers may hurt), items and xp orbs.
  if (age % SHADOW_PULL_EVERY_TICKS === 0) {
    const coreHit = age % SHADOW_CORE_DAMAGE_EVERY_TICKS === 0;
    for (const target of dim.getEntities({ location: centre, maxDistance: SHADOW_PULL_RADIUS, ...NOT_TARGETS })) {
      if (!canHurt(target, hole.source)) continue;
      pullMob(target, hole);
      if (!coreHit || !target.isValid) continue;
      // In the core: within SHADOW_CORE_RADIUS sideways, and the body overlapping the middle's height.
      const to = sub(centre, target.location);
      if (Math.hypot(to.x, to.z) <= SHADOW_CORE_RADIUS && to.y > -1 && to.y < 2.5) hurt(target, hole.source, SHADOW_CORE_DAMAGE, EntityDamageCause.magic);
    }
    for (const type of ["minecraft:item", "minecraft:xp_orb"])
      for (const item of dim.getEntities({ location: centre, maxDistance: SHADOW_PULL_RADIUS, type })) pullLoose(item, hole);
  }
  // Tear up plants and snow, a few every second.
  if (age % TICKS === 0 && hole.blocksChanged < SHADOW_HOLE_BLOCKS_MAX)
    blockEffects("black hole blocks", () => {
      const max = Math.min(SHADOW_HOLE_BLOCKS_PER_SECOND, SHADOW_HOLE_BLOCKS_MAX - hole.blocksChanged);
      changeBlocks(dim, hole.ground, SHADOW_HOLE_BLOCK_RADIUS, max, false, (b) => {
        const did = shadowBlock(b);
        if (did) hole.blocksChanged++;
        return did;
      });
    });
}

/** The end: a burst, a boom, and every mob nearby thrown outward. */
function collapse(hole: Hole): void {
  const { dimension: dim, centre, source } = hole;
  ringBurst(dim, centre, SHADOW_COLLAPSE_RADIUS, [`${NS}:shadow_collapse`]);
  playAt(dim, "mob.warden.sonic_boom", centre, 0.6, 1.4);
  playAt(dim, "beacon.deactivate", centre, 1, 0.7);
  areaEffect(dim, centre, SHADOW_COLLAPSE_RADIUS, source?.isValid ? source : undefined, (target) => {
    hurt(target, source?.isValid ? source : undefined, SHADOW_COLLAPSE_DAMAGE, EntityDamageCause.magic);
    push(target, sub(target.location, centre), SHADOW_COLLAPSE_PUSH, SHADOW_COLLAPSE_LIFT);
  });
}

function endHole(hole: Hole): void {
  system.clearRun(hole.run);
  if (holes.get(hole.key) === hole) holes.delete(hole.key);
  safe("black hole collapse", () => collapse(hole));
}

function openHole(dimension: Dimension, at: Vector3, source: Entity | undefined, hitUnderside: boolean): void {
  const key = source ? source.id : `none-${ownerless++}`;
  // One hole per player: an older one still open collapses now.
  const old = holes.get(key);
  if (old) endHole(old);
  const centre = add(at, { x: 0, y: hitUnderside ? -0.6 : SHADOW_HOLE_HEIGHT, z: 0 });
  const hole: Hole = { key, dimension, ground: at, centre, source, startTick: system.currentTick, run: 0, blocksChanged: 0 };
  holes.set(key, hole);
  playAt(dimension, "mob.warden.sonic_charge", centre, 0.7, 0.7);
  playAt(dimension, "mob.endermen.portal", centre, 1, 0.5);
  hole.run = system.runInterval(() => {
    const age = system.currentTick - hole.startTick;
    if (age >= SHADOW_HOLE_SECONDS * TICKS) {
      endHole(hole);
      return;
    }
    safe("black hole", () => holeTick(hole, age));
  }, 1);
}

// ===== flying invisibility =====
/** Players who flew with Shadow Power and haven't landed yet. */
const shadowFlyers = new Set<string>();

function flyInvisible(player: Player): void {
  if (!SHADOW_FLY_INVISIBLE) return;
  const grounded = player.isOnGround || player.isInWater || player.isFlying || player.isGliding;
  if (grounded) {
    if (shadowFlyers.delete(player.id)) {
      // Landed: end our short invisibility now (a longer one, e.g. from a potion, is left alone).
      const left = player.getEffect("invisibility")?.duration ?? 0;
      if (left > 0 && left <= SHADOW_INVISIBLE_TICKS) player.removeEffect("invisibility");
    }
    return;
  }
  // Same rule as flying in main.ts: holding jump in the air.
  if (on("flying") && player.isJumping) shadowFlyers.add(player.id);
  if (!shadowFlyers.has(player.id)) return;
  const left = player.getEffect("invisibility")?.duration ?? 0;
  if (left <= SHADOW_INVISIBLE_TICKS) player.addEffect("invisibility", SHADOW_INVISIBLE_TICKS, { showParticles: false });
}

// ===== Shadow Scythe hit =====
/** A melee hit with the Shadow Scythe: Blindness and Weakness on the mob, a puff of shadow smoke, a soft swoosh. */
function scytheReap(target: Entity, player: Player): void {
  effect(target, "blindness", SHADOW_SCYTHE_BLIND_SECONDS);
  effect(target, "weakness", SHADOW_SCYTHE_WEAK_SECONDS, SHADOW_SCYTHE_WEAK_LEVEL);
  safe("scythe smoke", () => {
    const at = add(target.location, { x: 0, y: 0.8, z: 0 });
    // shadow_smoke drifts along variable.stream.direction_*: away from the player, a little up.
    const away = sub(target.location, player.location);
    const flat = Math.hypot(away.x, away.z) || 1;
    const vars = new MolangVariableMap();
    vars.setSpeedAndDirection("variable.stream", 1, { x: away.x / flat, y: 0.3, z: away.z / flat });
    target.dimension.spawnParticle(`${NS}:shadow_smoke`, at, vars);
    target.dimension.spawnParticle(`${NS}:hand_shadow`, at);
  });
  playAt(target.dimension, "mob.phantom.swoop", target.location, SHADOW_SCYTHE_SOUND_VOLUME, SHADOW_SCYTHE_SOUND_PITCH);
}

/** Wither from the smoke, topped up only when the mob has none or it is nearly out (so its damage timer keeps running). */
function wither(target: Entity): void {
  try {
    if (!target.isValid) return;
    const left = target.getEffect("wither");
    if (left && left.duration > 10) return;
  } catch {
    return;
  }
  effect(target, "wither", SHADOW_STREAM_WITHER_SECONDS, SHADOW_STREAM_WITHER_LEVEL);
}

// ===== the element =====
export const shadow: Element = {
  label: "§5Shadow",
  streamParticle: `${NS}:shadow_stream`,
  streamExtraParticle: `${NS}:shadow_smoke`,
  streamStartSound: "mob.endermen.portal",
  streamSound: "respawn_anchor.ambient",
  streamHit(target, player) {
    hurt(target, player, SHADOW_STREAM_DAMAGE, EntityDamageCause.magic);
    wither(target);
  },
  handParticle: `${NS}:hand_shadow`,
  flyParticle: `${NS}:fly_shadow`,
  trailParticle: `${NS}:shadow_trail`,
  flySound: "mob.phantom.flap",
  holderEffect: HOLDER_NIGHT_VISION ? "night_vision" : undefined,
  holderTick: (player) => flyInvisible(player),
  weapon: `${NS}:shadow_scythe`,
  weaponHit: scytheReap,
  special: {
    projectile: `${NS}:shadow_orb`,
    projectileTrail: `${NS}:shadow_orb_trail`,
    launchSound: "mob.shulker.shoot",
    speed: SHADOW_ORB_SPEED,
    cooldownSeconds: SHADOW_COOLDOWN_SECONDS,
    impact(dimension, at, source, block) {
      openHole(dimension, at, source, block?.face === Direction.Down);
    },
  },
};
