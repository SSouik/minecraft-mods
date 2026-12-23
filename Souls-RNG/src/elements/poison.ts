import { EntityDamageCause, MolangVariableMap, system, world, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, groundUnder, SLIME_PUDDLE } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, canHurt, effect, hurt, NOT_TARGETS, NS, playAt, ringBurst, safe, STREAM_BLOCK_RADIUS, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== POISON TUNABLES =====
/** Toxic cloud: damage per hit, and Poison on the mobs it touches (level 1). */
const POISON_STREAM_DAMAGE = 1;
const POISON_STREAM_SECONDS = 4;
const POISON_STREAM_LEVEL = 1;
/** Poison ball: a green cloud that poisons and makes mobs dizzy (Nausea). */
const POISON_BALL_SPEED = 1.3;
const POISON_BALL_DAMAGE = 3;
const POISON_BALL_RADIUS = 4.5;
const POISON_BALL_SECONDS = 8;
const POISON_BALL_LEVEL = 2;
const POISON_BALL_NAUSEA_SECONDS = 8;
/** Lingering cloud: the ball leaves a poison cloud where it lands for this long, this wide (radius in blocks).
 *  Every POISON_CLOUD_EVERY_TICKS it hurts mobs inside and gives them Poison for POISON_CLOUD_POISON_SECONDS. */
const POISON_CLOUD_SECONDS = 6;
const POISON_CLOUD_RADIUS = 3;
const POISON_CLOUD_EVERY_TICKS = 10;
const POISON_CLOUD_DAMAGE = 1;
const POISON_CLOUD_POISON_SECONDS = 3;
const POISON_CLOUD_POISON_LEVEL = 1;
/** Puffs rise from the cloud every this many ticks; a soft bubbling every POISON_CLOUD_SOUND_EVERY_TICKS. */
const POISON_CLOUD_PUFF_EVERY_TICKS = 4;
const POISON_CLOUD_SOUND_EVERY_TICKS = 20;
/** Spreading poison: a mob that dies while poisoned by a Poison power bursts, and mobs within POISON_SPREAD_RADIUS
 *  take POISON_SPREAD_DAMAGE and are poisoned too (so it can chain from mob to mob). */
const POISON_SPREAD = true;
const POISON_SPREAD_RADIUS = 3.5;
const POISON_SPREAD_DAMAGE = 2;
const POISON_SPREAD_SECONDS = 6;
const POISON_SPREAD_LEVEL = 2;
/** true = holding Poison Power cures you of Poison. */
const HOLDER_POISON_IMMUNE = true;
// --- Block effects (rule "blockeffects", always on) ---
/** Poison: chance per stream hit to leave a slime puddle; puddles left by a poison ball within this radius. */
const POISON_STREAM_PUDDLE_CHANCE = 0.5;
const POISON_BALL_PUDDLE_RADIUS = 2.5;
const POISON_BALL_PUDDLES = 8;
/** Slime puddles dry up after about this long, and what they do to mobs standing in them. */
const SLIME_PUDDLE_SECONDS = 20;
const SLIME_PUDDLE_POISON_SECONDS = 3;
const SLIME_PUDDLE_POISON_LEVEL = 1;
const SLIME_PUDDLE_SLOW_SECONDS = 2;
const SLIME_PUDDLE_SLOW_LEVEL = 1;
// --- Venom Dagger (elem:poison_dagger) ---
/** A melee hit with the Venom Dagger poisons the mob for this long, at this level (1 = Poison I). */
const POISON_DAGGER_HIT_SECONDS = 4;
const POISON_DAGGER_HIT_LEVEL = 1;
/** ...and withers it (Wither can kill, unlike Poison, and hurts undead too; Wither II = 1 damage a second). 0 seconds = none. */
const POISON_DAGGER_WITHER_SECONDS = 3;
const POISON_DAGGER_WITHER_LEVEL = 2;
/** The hit's soft sound (a small slime squish). */
const POISON_DAGGER_HIT_VOLUME = 0.6;
const POISON_DAGGER_HIT_PITCH = 1.4;

// ===== poison that spreads =====
/** Mobs poisoned by a Poison power: entity id -> until when (tick) and who poisoned them. Pruned as it goes. */
const poisoned = new Map<string, { until: number; source: Entity | undefined }>();

/** Poison from a Poison power: the effect, and the mob is remembered so it bursts if it dies poisoned.
 *  Mobs the effect doesn't take on (undead) are not remembered. */
function poisonMob(target: Entity, source: Entity | undefined, seconds: number, level: number): void {
  effect(target, "poison", seconds, level);
  try {
    if (!POISON_SPREAD || !target.isValid || !target.getEffect("poison")) return;
  } catch {
    return;
  }
  const now = system.currentTick;
  const until = now + Math.round(seconds * TICKS);
  const old = poisoned.get(target.id);
  poisoned.set(target.id, { until: Math.max(until, old?.until ?? 0), source });
  if (poisoned.size > 256) for (const [id, p] of poisoned) if (p.until < now) poisoned.delete(id);
}

/** A poisoned mob died: a green burst, and the poison jumps to the mobs around it. */
function spreadFrom(dim: Dimension, at: Vector3, source: Entity | undefined, deadId: string): void {
  const who = source?.isValid ? source : undefined;
  const middle = { x: at.x, y: at.y + 0.6, z: at.z };
  ringBurst(dim, middle, POISON_SPREAD_RADIUS, [`${NS}:poison_burst`], 4);
  playAt(dim, "mob.slime.big", middle, 0.9, 1.1);
  areaEffect(dim, middle, POISON_SPREAD_RADIUS, who, (target) => {
    if (target.id === deadId) return;
    hurt(target, who, POISON_SPREAD_DAMAGE, EntityDamageCause.magic);
    poisonMob(target, who, POISON_SPREAD_SECONDS, POISON_SPREAD_LEVEL);
  });
}

// ===== lingering cloud =====
function lingeringCloud(dim: Dimension, at: Vector3, source: Entity | undefined): void {
  const start = system.currentTick;
  const vars = new MolangVariableMap();
  vars.setFloat("variable.cloud_radius", POISON_CLOUD_RADIUS);
  const run = system.runInterval(() => {
    const age = system.currentTick - start;
    if (age >= POISON_CLOUD_SECONDS * TICKS) {
      system.clearRun(run);
      return;
    }
    const who = source?.isValid ? source : undefined;
    safe("poison cloud", () => {
      if (age % POISON_CLOUD_PUFF_EVERY_TICKS === 0) dim.spawnParticle(`${NS}:poison_linger`, at, vars);
      if (age % POISON_CLOUD_SOUND_EVERY_TICKS === 0) playAt(dim, "bubble.pop", at, 0.6, 0.7);
      if (age % POISON_CLOUD_EVERY_TICKS !== 0) return;
      // A flat cylinder: mobs inside the radius and no more than 2.5 blocks above or 1 below the middle.
      areaEffect(dim, at, POISON_CLOUD_RADIUS + 2, who, (target) => {
        const dy = target.location.y - at.y;
        if (Math.hypot(target.location.x - at.x, target.location.z - at.z) > POISON_CLOUD_RADIUS || dy > 2.5 || dy < -1) return;
        hurt(target, who, POISON_CLOUD_DAMAGE, EntityDamageCause.magic);
        poisonMob(target, who, POISON_CLOUD_POISON_SECONDS, POISON_CLOUD_POISON_LEVEL);
      });
    });
  }, 1);
}

// ===== slime puddle block (packs/BP/blocks/slime_puddle.json; the id SLIME_PUDDLE is in core/blocks.ts) =====
/** Named tick (scheduled on the puddle block) that dries a slime puddle up. */
const PUDDLE_DRY_TICK = `${NS}:dry`;

/** Poison: a slime puddle on the ground (or a fresh timer for one already there). It dries up by itself. */
function placePuddle(spot: Block): boolean {
  if (spot.typeId === SLIME_PUDDLE) spot.removeScheduledNamedTicks(PUDDLE_DRY_TICK);
  else if (groundUnder(spot)) spot.setType(SLIME_PUDDLE);
  else return false;
  schedulePuddleDrying(spot);
  return true;
}

function schedulePuddleDrying(puddle: Block): void {
  puddle.scheduleNamedTick(PUDDLE_DRY_TICK, Math.max(1, Math.round(SLIME_PUDDLE_SECONDS * TICKS * (0.85 + Math.random() * 0.3))));
}

/** Every half second per puddle (minecraft:tick in packs/BP/blocks/slime_puddle.json): poisons and slows mobs standing in it. */
function puddleTick(puddle: Block): void {
  // Placed by /setblock, or its drying tick got lost: dry it up later anyway.
  if (puddle.getScheduledNamedTickCount() === 0) schedulePuddleDrying(puddle);
  const below = puddle.below();
  if (!below || below.isAir || below.isLiquid) {
    puddle.setType("minecraft:air");
    return;
  }
  for (const target of puddle.dimension.getEntities({ location: puddle.bottomCenter(), maxDistance: 1, ...NOT_TARGETS })) {
    if (Math.abs(target.location.y - puddle.y) > 0.6 || !canHurt(target, undefined)) continue;
    poisonMob(target, undefined, SLIME_PUDDLE_POISON_SECONDS, SLIME_PUDDLE_POISON_LEVEL);
    effect(target, "slowness", SLIME_PUDDLE_SLOW_SECONDS, SLIME_PUDDLE_SLOW_LEVEL);
  }
}

/** Venom Dagger hit (Element.weaponHit; main.ts already checked canHurt): short Poison and Wither, a few green bubbles, a soft squish. */
function venomHit(target: Entity, player: Entity): void {
  poisonMob(target, player, POISON_DAGGER_HIT_SECONDS, POISON_DAGGER_HIT_LEVEL);
  if (POISON_DAGGER_WITHER_SECONDS > 0) effect(target, "wither", POISON_DAGGER_WITHER_SECONDS, POISON_DAGGER_WITHER_LEVEL);
  safe("venom dagger hit", () => {
    const at = target.location;
    target.dimension.spawnParticle(`${NS}:hand_poison`, { x: at.x, y: at.y + 0.8, z: at.z });
    target.dimension.spawnParticle(`${NS}:poison_trail`, { x: at.x, y: at.y + 0.4, z: at.z });
  });
  playAt(target.dimension, "mob.slime.small", target.location, POISON_DAGGER_HIT_VOLUME, POISON_DAGGER_HIT_PITCH);
}

// ===== the element =====
export const poison: Element = {
  label: "§aPoison",
  streamParticle: `${NS}:poison_stream`,
  streamExtraParticle: `${NS}:poison_cloud`,
  streamStartSound: "mob.witch.throw",
  streamSound: "bubble.pop",
  streamHit(target, player) {
    hurt(target, player, POISON_STREAM_DAMAGE, EntityDamageCause.magic);
    poisonMob(target, player, POISON_STREAM_SECONDS, POISON_STREAM_LEVEL);
  },
  streamBlocks(dim, at) {
    if (Math.random() < POISON_STREAM_PUDDLE_CHANCE) changeBlocks(dim, at, STREAM_BLOCK_RADIUS, 1, false, placePuddle);
  },
  weapon: `${NS}:poison_dagger`,
  weaponHit: venomHit,
  handParticle: `${NS}:hand_poison`,
  flyParticle: `${NS}:fly_bubbles`,
  trailParticle: `${NS}:poison_trail`,
  flySound: "bubble.up",
  holderTick(player) {
    if (HOLDER_POISON_IMMUNE && player.getEffect("poison")) player.removeEffect("poison");
  },
  // Slime puddle block: poisons mobs standing in it, dries up by itself.
  onStartup({ blockComponentRegistry }) {
    // Spreading poison: a mob that dies while poisoned by a Poison power bursts.
    world.afterEvents.entityDie.subscribe(({ deadEntity }) =>
      safe("poison spread", () => {
        const p = poisoned.get(deadEntity.id);
        if (!p) return;
        poisoned.delete(deadEntity.id);
        if (p.until < system.currentTick || !POISON_SPREAD) return;
        const at = deadEntity.location;
        const dim = deadEntity.dimension;
        // Next tick: the dying mob is out of the way.
        system.run(() => safe("poison spread burst", () => spreadFrom(dim, at, p.source, deadEntity.id)));
      }),
    );
    blockComponentRegistry.registerCustomComponent(SLIME_PUDDLE, {
      onTick: ({ block }) => safe("slime puddle", () => puddleTick(block)),
      onNamedTick: (event) =>
        safe("slime puddle drying", () => {
          if (event.name === PUDDLE_DRY_TICK && event.block.typeId === SLIME_PUDDLE) event.block.setType("minecraft:air");
        }),
    });
  },
  special: {
    projectile: `${NS}:poison_ball`,
    projectileTrail: `${NS}:poison_ball_trail`,
    launchSound: "mob.slime.jump",
    speed: POISON_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, POISON_BALL_RADIUS, [`${NS}:poison_burst`]);
      playAt(dimension, "mob.slime.big", at, 1, 0.8);
      playAt(dimension, "mob.slime.squish", at, 1, 0.7);
      areaEffect(dimension, at, POISON_BALL_RADIUS, source, (target) => {
        hurt(target, source, POISON_BALL_DAMAGE, EntityDamageCause.magic);
        poisonMob(target, source, POISON_BALL_SECONDS, POISON_BALL_LEVEL);
        effect(target, "nausea", POISON_BALL_NAUSEA_SECONDS);
      });
      if (POISON_CLOUD_SECONDS > 0) lingeringCloud(dimension, at, source);
      blockEffects("poison ball blocks", () => changeBlocks(dimension, at, POISON_BALL_PUDDLE_RADIUS, POISON_BALL_PUDDLES, true, placePuddle));
    },
  },
};
