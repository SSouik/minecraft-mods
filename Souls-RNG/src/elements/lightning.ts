import { EntityDamageCause, system, type Block, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, lightFire } from "../core/blocks.js";
import { add, areaEffect, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import { on } from "../core/settings.js";
import type { Element } from "../core/types.js";

// ===== LIGHTNING TUNABLES (REAL_LIGHTNING, the default of the world setting "reallightning", is in core/settings.ts) =====
/** Electric arc: shorter than the other streams, more damage per hit. */
const LIGHTNING_STREAM_RANGE = 5;
const LIGHTNING_STREAM_DAMAGE = 3;
/** Lightning strike (sneak + use): hits where you look, up to this far away. No projectile. */
const LIGHTNING_STRIKE_RANGE = 40;
const LIGHTNING_STRIKE_DAMAGE = 8;
const LIGHTNING_STRIKE_RADIUS = 3;
const LIGHTNING_COOLDOWN_SECONDS = 2.5;
/** How tall the bolt looks, in blocks. */
const LIGHTNING_BOLT_HEIGHT = 16;
// --- Block effects (world setting "blockeffects") ---
/** Lightning: the electric arc changes at most this many blocks per hit (sand -> glass, old copper scraped clean). */
const LIGHTNING_STREAM_BLOCKS_MAX = 1;
/** Lightning strike: radius and most blocks turned to glass / scraped, plus a few small fires right at the strike. */
const LIGHTNING_BLOCK_RADIUS = 2;
const LIGHTNING_BLOCKS_MAX = 12;
const LIGHTNING_FIRES = 2;
// --- Thunder Hammer (elem:lightning_hammer): a melee hit with it is a thunder smack (only mobs canHurt allows) ---
/** Stunned: Slowness on the hit mob for this long, at this level. */
const THUNDER_HAMMER_STUN_SECONDS = 1.5;
const THUNDER_HAMMER_STUN_LEVEL = 2;
/** The smack knocks the mob a little away from the player and up. */
const THUNDER_HAMMER_HIT_PUSH = 0.4;
const THUNDER_HAMMER_HIT_LIFT = 0.35;
/** Soft thunder crack on every hit (the full bolt sound is only for the strike). */
const THUNDER_HAMMER_SOUND_VOLUME = 0.35;
const THUNDER_HAMMER_SOUND_PITCH = 1.5;
/** At most one lightning strike (the special's strike, on the hit mob) per player this often. */
const THUNDER_HAMMER_BOLT_COOLDOWN_SECONDS = 3;
/** Wait this many ticks after the hit before the bolt comes down, so the mob's hurt-flash after the hammer
 *  doesn't swallow the strike's damage (and it looks like the hammer called it down). */
const THUNDER_HAMMER_BOLT_DELAY_TICKS = 10;

// ===== lightning block effects =====
/** Lightning scrapes old copper back one stage, like a real lightning strike. */
const COPPER_SCRAPE: Record<string, string> = {};
for (const kind of ["copper", "cut_copper", "chiseled_copper"]) {
  const clean = kind === "copper" ? "minecraft:copper_block" : `minecraft:${kind}`;
  COPPER_SCRAPE[`minecraft:exposed_${kind}`] = clean;
  COPPER_SCRAPE[`minecraft:weathered_${kind}`] = `minecraft:exposed_${kind}`;
  COPPER_SCRAPE[`minecraft:oxidized_${kind}`] = `minecraft:weathered_${kind}`;
}
/** Lightning melts sand into glass. */
const SAND_TO_GLASS: Record<string, string> = { "minecraft:sand": "minecraft:glass", "minecraft:red_sand": "minecraft:orange_stained_glass" };

/** Lightning: sand -> glass, old copper scraped one stage cleaner. */
function lightningBlock(block: Block): boolean {
  const to = SAND_TO_GLASS[block.typeId] ?? COPPER_SCRAPE[block.typeId];
  if (!to) return false;
  block.setType(to);
  return true;
}

// ===== lightning strike (the special, no projectile) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end. */
function strikePoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = LIGHTNING_STRIKE_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: LIGHTNING_STRIKE_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: LIGHTNING_STRIKE_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  // Looking at the sky: strike the ground under the far end of the look.
  const far = add(origin, scale(dir, LIGHTNING_STRIKE_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: LIGHTNING_STRIKE_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  return ground ? add(ground.block.location, ground.faceLocation) : far;
}

function lightningStrike(player: Player): void {
  strikeAt(player, strikePoint(player));
}

/** The lightning strike at one point: bolt, burst, sounds, the real bolt only with "reallightning", damage to every
 *  mob canHurt allows around it (never the player who called it), block effects. Used by the special and the Thunder Hammer. */
function strikeAt(player: Player, at: Vector3): void {
  const dim = player.dimension;
  // The bolt: a jagged column of bright segments from the sky down to the target.
  safe("lightning bolt particles", () => {
    let x = 0;
    let z = 0;
    for (let h = LIGHTNING_BOLT_HEIGHT; h >= 0; h -= 0.5) {
      x = Math.max(-0.8, Math.min(0.8, x + (Math.random() - 0.5) * 0.5));
      z = Math.max(-0.8, Math.min(0.8, z + (Math.random() - 0.5) * 0.5));
      const fade = h / LIGHTNING_BOLT_HEIGHT; // ends exactly on the target
      dim.spawnParticle(`${NS}:lightning_segment`, { x: at.x + x * fade, y: at.y + h, z: at.z + z * fade });
    }
  });
  ringBurst(dim, at, LIGHTNING_STRIKE_RADIUS, [`${NS}:lightning_burst`], 6);
  safe("lightning flash", () => dim.spawnParticle(`${NS}:lightning_flash`, add(at, { x: 0, y: 0.5, z: 0 })));
  playAt(dim, "ambient.weather.lightning.impact", at, 1, 1);
  playAt(dim, "ambient.weather.thunder", at, 0.6, 1.2);
  if (on("reallightning")) safe("real lightning", () => dim.spawnEntity("minecraft:lightning_bolt", at));
  // Not cause "lightning": vanilla axolotls and turtles take 2000x lightning damage.
  areaEffect(dim, at, LIGHTNING_STRIKE_RADIUS, player, (target) => hurt(target, player, LIGHTNING_STRIKE_DAMAGE, EntityDamageCause.entityAttack));
  // Block effects: glass and clean copper around the strike, and a few small fires right where it hit.
  blockEffects("lightning blocks", () => {
    changeBlocks(dim, at, LIGHTNING_BLOCK_RADIUS, LIGHTNING_BLOCKS_MAX, true, lightningBlock);
    changeBlocks(dim, add(at, { x: 0, y: 0.5, z: 0 }), 1.5, LIGHTNING_FIRES, true, lightFire);
  });
}

// ===== Thunder Hammer hit =====
/** Player id -> the tick their Thunder Hammer may call down the next bolt. */
const hammerBoltReady = new Map<string, number>();

/** A melee hit with the Thunder Hammer: sparks, a short stun, a small knock up and away, a soft thunder crack, and
 *  at most every THUNDER_HAMMER_BOLT_COOLDOWN_SECONDS the special's lightning strike on the mob. */
function thunderSmack(target: Entity, player: Player): void {
  effect(target, "slowness", THUNDER_HAMMER_STUN_SECONDS, THUNDER_HAMMER_STUN_LEVEL);
  push(target, sub(target.location, player.location), THUNDER_HAMMER_HIT_PUSH, THUNDER_HAMMER_HIT_LIFT);
  safe("hammer sparks", () => {
    const at = add(target.location, { x: 0, y: 0.8, z: 0 });
    target.dimension.spawnParticle(`${NS}:spark_pop`, at);
    target.dimension.spawnParticle(`${NS}:hand_spark`, at);
  });
  playAt(target.dimension, "ambient.weather.lightning.impact", target.location, THUNDER_HAMMER_SOUND_VOLUME, THUNDER_HAMMER_SOUND_PITCH);
  const now = system.currentTick;
  if (now < (hammerBoltReady.get(player.id) ?? 0)) return;
  hammerBoltReady.set(player.id, now + Math.round(THUNDER_HAMMER_BOLT_COOLDOWN_SECONDS * TICKS));
  system.runTimeout(() => {
    safe("hammer bolt", () => {
      if (target.isValid && player.isValid) strikeAt(player, target.location);
    });
  }, THUNDER_HAMMER_BOLT_DELAY_TICKS);
}

// ===== the element =====
export const lightning: Element = {
  label: "§eLightning",
  streamParticle: `${NS}:spark_stream`,
  streamExtraParticle: `${NS}:spark_pop`,
  streamRange: LIGHTNING_STREAM_RANGE,
  streamStartSound: "block.copper_bulb.turn_on",
  streamSound: "block.copper_bulb.turn_on",
  streamHit(target, player) {
    // Not cause "lightning": vanilla axolotls and turtles take 2000x lightning damage.
    hurt(target, player, LIGHTNING_STREAM_DAMAGE, EntityDamageCause.entityAttack);
    safe("spark hit", () => {
      if (target.isValid) target.dimension.spawnParticle(`${NS}:spark_pop`, target.location);
    });
  },
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, LIGHTNING_STREAM_BLOCKS_MAX, false, lightningBlock),
  handParticle: `${NS}:hand_spark`,
  flyParticle: `${NS}:fly_sparks`,
  trailParticle: `${NS}:spark_trail`,
  flySound: "block.copper_bulb.turn_off",
  weapon: `${NS}:lightning_hammer`,
  weaponHit: thunderSmack,
  special: {
    cooldownSeconds: LIGHTNING_COOLDOWN_SECONDS,
    cast: (player) => lightningStrike(player),
  },
};
