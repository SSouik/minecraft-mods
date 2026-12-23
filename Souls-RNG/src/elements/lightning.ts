import { EntityDamageCause, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, lightFire } from "../core/blocks.js";
import { add, areaEffect, canHurt, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import { on } from "../core/settings.js";
import type { Element } from "../core/types.js";

// ===== LIGHTNING TUNABLES (REAL_LIGHTNING, the rule "reallightning", is in core/settings.ts) =====
/** Electric arc: shorter than the other streams, more damage per hit. */
const LIGHTNING_STREAM_RANGE = 5;
const LIGHTNING_STREAM_DAMAGE = 3;
/** Chain lightning: each arc hit jumps on to up to LIGHTNING_CHAIN_JUMPS more mobs, each within LIGHTNING_CHAIN_RADIUS
 *  of the one before (never the same mob twice), doing LIGHTNING_CHAIN_DAMAGE to each. 0 jumps = no chain. */
const LIGHTNING_CHAIN_JUMPS = 3;
const LIGHTNING_CHAIN_RADIUS = 4;
const LIGHTNING_CHAIN_DAMAGE = 2;
/** Holding Lightning: Speed (1 = Speed I), refreshed every half second, no particles. 0 = none. */
const LIGHTNING_HOLDER_SPEED_LEVEL = 1;
/** Every strike (the storm's bolts and the Thunder Hammer's) turns creepers it hits into charged creepers, like real lightning. */
const LIGHTNING_CHARGES_CREEPERS = true;
/** Lightning strike (sneak + use): hits where you look, up to this far away. No projectile. */
const LIGHTNING_STRIKE_RANGE = 40;
const LIGHTNING_STRIKE_DAMAGE = 8;
const LIGHTNING_STRIKE_RADIUS = 3;
/** The special is a storm: LIGHTNING_STORM_BOLTS strikes, the first where you look, then one every
 *  LIGHTNING_STORM_EVERY_TICKS at a random spot within LIGHTNING_STORM_RADIUS of it (on the ground). A little more than
 *  the 10-tick hurt cooldown, so a mob standing in the storm takes every bolt that reaches it. */
const LIGHTNING_STORM_BOLTS = 5;
const LIGHTNING_STORM_EVERY_TICKS = 12;
const LIGHTNING_STORM_RADIUS = 3;
/** Each later bolt strikes a random mob within this far of the storm's middle if there is one (else a random spot).
 *  Wide enough for mobs the earlier bolts knocked back (a turtle: 6.3 blocks after 3 bolts). */
const LIGHTNING_STORM_SEEK_RADIUS = 8;
const LIGHTNING_COOLDOWN_SECONDS = 4;
/** How tall the bolt looks, in blocks. */
const LIGHTNING_BOLT_HEIGHT = 16;
// --- Block effects (rule "blockeffects", always on) ---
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

/** Ground height near `at` (block top), searching 4 up to 6 down; `at` itself when there's none. */
function groundNear(dim: Dimension, at: Vector3): Vector3 {
  try {
    const hit = dim.getBlockFromRay({ x: at.x, y: at.y + 4, z: at.z }, { x: 0, y: -1, z: 0 }, { maxDistance: 10, includeLiquidBlocks: true, includePassableBlocks: false });
    if (hit) return add(hit.block.location, hit.faceLocation);
  } catch {
    // Unloaded: strike where it was aimed.
  }
  return at;
}

/** The special: a storm of strikes round where you look. */
function lightningStorm(player: Player): void {
  const centre = strikePoint(player);
  const dim = player.dimension;
  strikeAt(player, centre);
  let left = LIGHTNING_STORM_BOLTS - 1;
  if (left <= 0) return;
  const run = system.runInterval(() => {
    if (!player.isValid || left-- <= 0) {
      system.clearRun(run);
      return;
    }
    safe("lightning storm", () => {
      // A mob in the storm (pushed out a little by earlier bolts is fine) draws the bolt; none: a random spot.
      const mobs = dim.getEntities({ location: centre, maxDistance: LIGHTNING_STORM_SEEK_RADIUS, ...NOT_TARGETS }).filter((e) => canHurt(e, player));
      if (mobs.length > 0) {
        strikeAt(player, mobs[Math.floor(Math.random() * mobs.length)].location, dim);
        return;
      }
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * LIGHTNING_STORM_RADIUS;
      strikeAt(player, groundNear(dim, { x: centre.x + Math.cos(angle) * r, y: centre.y, z: centre.z + Math.sin(angle) * r }), dim);
    });
  }, LIGHTNING_STORM_EVERY_TICKS);
}

// ===== chain lightning (the stream) =====
/** Sparks along the line from one mob to the next. */
function arcBetween(dim: Dimension, from: Vector3, to: Vector3): void {
  const d = sub(to, from);
  const steps = Math.max(2, Math.ceil(length(d) / 0.6));
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    dim.spawnParticle(`${NS}:spark_pop`, { x: from.x + d.x * k + (Math.random() - 0.5) * 0.3, y: from.y + d.y * k + (Math.random() - 0.5) * 0.3, z: from.z + d.z * k + (Math.random() - 0.5) * 0.3 });
  }
}

/** From the mob the arc hit, the lightning jumps on to the nearest mob that isn't hit yet, again and again. */
function chainFrom(first: Entity, player: Player): void {
  const dim = first.dimension;
  const hit = new Set<string>([first.id, player.id]);
  let from = first;
  for (let jump = 0; jump < LIGHTNING_CHAIN_JUMPS; jump++) {
    let next: Entity | undefined;
    let best = Infinity;
    for (const e of dim.getEntities({ location: from.location, maxDistance: LIGHTNING_CHAIN_RADIUS, ...NOT_TARGETS })) {
      if (hit.has(e.id) || !canHurt(e, player)) continue;
      const d = length(sub(e.location, from.location));
      if (d < best) {
        best = d;
        next = e;
      }
    }
    if (!next) return;
    hit.add(next.id);
    const up = { x: 0, y: 0.8, z: 0 };
    safe("chain arc", () => arcBetween(dim, add(from.location, up), add(next!.location, up)));
    hurt(next, player, LIGHTNING_CHAIN_DAMAGE, EntityDamageCause.entityAttack);
    from = next;
  }
}

/** The lightning strike at one point: bolt, burst, sounds, the real bolt only with "reallightning", damage to every
 *  mob canHurt allows around it (never the player who called it), block effects. Used by the special and the Thunder Hammer. */
function strikeAt(player: Player, at: Vector3, dimension?: Dimension): void {
  const dim = dimension ?? player.dimension;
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
  areaEffect(dim, at, LIGHTNING_STRIKE_RADIUS, player, (target) => {
    hurt(target, player, LIGHTNING_STRIKE_DAMAGE, EntityDamageCause.entityAttack);
    // Like real lightning: a creeper it hits becomes a charged creeper (its bigger explosion).
    if (LIGHTNING_CHARGES_CREEPERS && target.isValid && target.typeId === "minecraft:creeper" && !target.hasComponent("minecraft:is_charged"))
      safe("charge creeper", () => target.triggerEvent("minecraft:become_charged"));
  });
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
    if (LIGHTNING_CHAIN_JUMPS > 0) safe("chain lightning", () => chainFrom(target, player));
  },
  holderTick(player) {
    if (LIGHTNING_HOLDER_SPEED_LEVEL > 0) player.addEffect("speed", 30, { amplifier: LIGHTNING_HOLDER_SPEED_LEVEL - 1, showParticles: false });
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
    cast: (player) => lightningStorm(player),
  },
};
