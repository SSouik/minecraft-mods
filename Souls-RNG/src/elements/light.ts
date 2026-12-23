import { EntityDamageCause, system, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, groundUnder, LIGHT_SPOT } from "../core/blocks.js";
import { add, areaEffect, effect, hurt, NS, playAt, ringBurst, safe, STREAM_BLOCK_RADIUS, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== LIGHT TUNABLES =====
/** The light beam is a solid golden beam (packs/RP/particles/light_stream.json), this many blocks long (the default stream is 7). */
const LIGHT_STREAM_RANGE = 8;
/** Light beam: small damage, extra damage to undead (zombies, skeletons, phantoms, drowned...), which also catch fire briefly. */
const LIGHT_STREAM_DAMAGE = 1;
const LIGHT_UNDEAD_BONUS = 3;
const LIGHT_UNDEAD_BURN_SECONDS = 2;
/** Friends (players, pets) in the beam get this much health back per hit (1 = half a heart). */
const LIGHT_FRIEND_HEAL = 1;
/** Light ball (sneak + use): a thrown ball of light (elem:light_ball, speed FIREBALL_SPEED) that bursts into a radiant flash where it lands. */
const LIGHT_FLASH_RADIUS = 6;
const LIGHT_FLASH_DAMAGE = 2;
const LIGHT_FLASH_UNDEAD_BONUS = 6;
const LIGHT_FLASH_UNDEAD_BURN_SECONDS = 4;
const LIGHT_FLASH_BLIND_SECONDS = 5;
const LIGHT_FLASH_WEAK_SECONDS = 5;
const LIGHT_FLASH_WEAK_LEVEL = 1;
/** The flash heals friends near it (Regeneration), and you more if you're within LIGHT_FLASH_RADIUS of it. */
const LIGHT_FLASH_REGEN_SECONDS = 4;
const LIGHT_FLASH_REGEN_LEVEL = 2;
const LIGHT_FLASH_FRIEND_REGEN_SECONDS = 3;
const LIGHT_COOLDOWN_SECONDS = 4;
/** true = holding Light Power gives Night Vision. Given for this long and topped up every half second
 *  (Night Vision blinks when under 10 s left, so it stays above that while held; fades about this long after letting go). */
const HOLDER_NIGHT_VISION = true;
const HOLDER_NIGHT_VISION_SECONDS = 15;
// --- Block effects (rule "blockeffects", always on) ---
/** Light: chance per beam hit to leave a glowing light spot in the air where the beam lands. */
const LIGHT_STREAM_SPOT_CHANCE = 0.5;
/** Flash: light spots on the ground around you. */
const LIGHT_FLASH_SPOT_RADIUS = 4;
const LIGHT_FLASH_SPOTS = 6;
/** Light spots fade after about this long. */
const LIGHT_SPOT_SECONDS = 20;
// --- Sun Lance (elem:light_lance), Light's weapon: a melee hit flashes, weakens the mob and burns undead extra ---
/** Weakness on the mob hit, seconds and level. (Bedrock has no Glowing effect, so none is given.) */
const SUN_LANCE_WEAKNESS_SECONDS = 3;
const SUN_LANCE_WEAKNESS_LEVEL = 1;
/** Extra (magic) damage to undead mobs on top of the lance's own 6 (4 = two hearts). */
const SUN_LANCE_UNDEAD_BONUS = 4;
/** The undead bonus lands this many ticks after the hit: a mob ignores smaller damage for 10 ticks after being hit. */
const SUN_LANCE_UNDEAD_DELAY_TICKS = 10;

/** Undead mobs (vanilla type family "undead": zombies, husks, drowned, skeletons, strays, phantoms, withers...). */
const UNDEAD = { families: ["undead"] };
function isUndead(target: Entity): boolean {
  try {
    return target.matches(UNDEAD);
  } catch {
    return false;
  }
}

/** Burns an undead mob a little (harmless to anything else, which is never passed here). */
function scorch(target: Entity, seconds: number): void {
  try {
    if (target.isValid) target.setOnFire(seconds, true);
  } catch {
    // Can't burn (or vanished).
  }
}

/** Gives a friend some health back (not above their max). */
function heal(target: Entity, amount: number): void {
  try {
    const health = target.getComponent("minecraft:health");
    if (!health || health.currentValue <= 0) return;
    health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + amount));
  } catch {
    // No health or vanished.
  }
}

// ===== light spot block (packs/BP/blocks/light_spot.json): invisible, glows, fades by itself =====
/** Named tick (scheduled on the light spot) that makes it fade. */
const SPOT_FADE_TICK = `${NS}:fade`;

/** A light spot in an air block (or a fresh timer for one already there). `onGround`: only on top of ground. */
function placeSpot(spot: Block, onGround: boolean): boolean {
  if (spot.typeId === LIGHT_SPOT) spot.removeScheduledNamedTicks(SPOT_FADE_TICK);
  else if (spot.isAir && (!onGround || groundUnder(spot))) spot.setType(LIGHT_SPOT);
  else return false;
  scheduleSpotFading(spot);
  return true;
}

function scheduleSpotFading(spot: Block): void {
  spot.scheduleNamedTick(SPOT_FADE_TICK, Math.max(1, Math.round(LIGHT_SPOT_SECONDS * TICKS * (0.85 + Math.random() * 0.3))));
}

/** Every second per light spot (minecraft:tick in the block file): a faint mote so you can see it, and a fade timer if it lost one. */
function spotTick(spot: Block): void {
  // Placed by /setblock, or its fade tick got lost: fade it later anyway.
  if (spot.getScheduledNamedTickCount() === 0) scheduleSpotFading(spot);
  spot.dimension.spawnParticle(`${NS}:light_spot_mote`, spot.center());
}

// ===== radiant flash (the special, no projectile) =====
function radiantFlash(dim: Dimension, at: Vector3, source: Entity | undefined): void {
  const center = add(at, { x: 0, y: 0.5, z: 0 });
  ringBurst(dim, center, LIGHT_FLASH_RADIUS, [`${NS}:light_flash`], 8);
  playAt(dim, "beacon.activate", center, 1, 1.6);
  playAt(dim, "chime.amethyst_block", center, 1, 1.2);
  areaEffect(
    dim,
    center,
    LIGHT_FLASH_RADIUS,
    source,
    (target) => {
      const undead = isUndead(target);
      hurt(target, source, LIGHT_FLASH_DAMAGE + (undead ? LIGHT_FLASH_UNDEAD_BONUS : 0), EntityDamageCause.magic);
      if (undead) scorch(target, LIGHT_FLASH_UNDEAD_BURN_SECONDS);
      effect(target, "blindness", LIGHT_FLASH_BLIND_SECONDS);
      effect(target, "weakness", LIGHT_FLASH_WEAK_SECONDS, LIGHT_FLASH_WEAK_LEVEL);
    },
    (friend) => effect(friend, "regeneration", LIGHT_FLASH_FRIEND_REGEN_SECONDS),
  );
  // The thrower: only when the flash is close enough to reach them.
  safe("light flash self heal", () => {
    if (source?.isValid && source.dimension.id === dim.id) {
      const l = source.location;
      if (Math.hypot(l.x - center.x, l.y - center.y, l.z - center.z) <= LIGHT_FLASH_RADIUS) effect(source, "regeneration", LIGHT_FLASH_REGEN_SECONDS, LIGHT_FLASH_REGEN_LEVEL);
    }
  });
  blockEffects("light flash blocks", () => changeBlocks(dim, at, LIGHT_FLASH_SPOT_RADIUS, LIGHT_FLASH_SPOTS, true, (b) => placeSpot(b, true)));
}

// ===== Sun Lance hit =====
/** A melee hit with the Sun Lance: a flash of light at the mob and a bright chime, Weakness, and undead get burnt extra. */
function sunLanceHit(target: Entity, player: Player): void {
  const dim = target.dimension;
  const at = add(target.location, { x: 0, y: 1, z: 0 });
  safe("sun lance flash", () => {
    dim.spawnParticle(`${NS}:light_flash`, at);
    dim.spawnParticle(`${NS}:light_glint`, at);
  });
  playAt(dim, "chime.amethyst_block", at, 1, 1.8);
  playAt(dim, "random.orb", at, 0.5, 1.4);
  effect(target, "weakness", SUN_LANCE_WEAKNESS_SECONDS, SUN_LANCE_WEAKNESS_LEVEL);
  if (!isUndead(target)) return;
  system.runTimeout(() => {
    if (!target.isValid) return;
    hurt(target, player.isValid ? player : undefined, SUN_LANCE_UNDEAD_BONUS, EntityDamageCause.magic);
    safe("sun lance burn", () => target.dimension.spawnParticle(`${NS}:light_glint`, add(target.location, { x: 0, y: 1, z: 0 })));
  }, SUN_LANCE_UNDEAD_DELAY_TICKS);
}

// ===== the element =====
export const light: Element = {
  label: "§gLight",
  weapon: `${NS}:light_lance`,
  weaponHit: sunLanceHit,
  streamParticle: `${NS}:light_stream`,
  streamExtraParticle: `${NS}:light_glint`,
  streamRange: LIGHT_STREAM_RANGE,
  // A solid beam: it powers up like a beacon and hums like one while held.
  streamStartSound: "beacon.activate",
  streamSound: "beacon.ambient",
  streamHit(target, player) {
    const undead = isUndead(target);
    hurt(target, player, LIGHT_STREAM_DAMAGE + (undead ? LIGHT_UNDEAD_BONUS : 0), EntityDamageCause.magic);
    if (undead) scorch(target, LIGHT_UNDEAD_BURN_SECONDS);
  },
  streamFriendly: (target) => heal(target, LIGHT_FRIEND_HEAL),
  streamBlocks(dim, at) {
    if (Math.random() < LIGHT_STREAM_SPOT_CHANCE) changeBlocks(dim, at, STREAM_BLOCK_RADIUS, 1, false, (b) => placeSpot(b, false));
  },
  handParticle: `${NS}:hand_light`,
  handCoreParticle: `${NS}:hand_light_core`,
  flyParticle: `${NS}:fly_light`,
  trailParticle: `${NS}:light_trail`,
  flySound: "chime.amethyst_block",
  holderTick(player) {
    if (HOLDER_NIGHT_VISION) player.addEffect("night_vision", HOLDER_NIGHT_VISION_SECONDS * TICKS, { showParticles: false });
  },
  // Light spot block: glows, shows a faint mote, fades by itself.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(LIGHT_SPOT, {
      onTick: ({ block }) => safe("light spot", () => spotTick(block)),
      onNamedTick: (event) =>
        safe("light spot fading", () => {
          if (event.name === SPOT_FADE_TICK && event.block.typeId === LIGHT_SPOT) event.block.setType("minecraft:air");
        }),
    });
  },
  special: {
    projectile: `${NS}:light_ball`,
    projectileTrail: `${NS}:light_ball_trail`,
    launchSound: "random.orb",
    cooldownSeconds: LIGHT_COOLDOWN_SECONDS,
    impact: (dimension, at, source) => radiantFlash(dimension, at, source),
  },
};
