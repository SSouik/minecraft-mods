import { EntityDamageCause, EquipmentSlot, MolangVariableMap, Player, system, world, type Block, type Entity } from "@minecraft/server";
import { blockEffects, changeBlocks, putOutFire } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, douse, effect, hurt, NS, playAt, ringBurst, safe, STREAM_BLOCK_RADIUS, TICKS } from "../core/helpers.js";
import { elementOfItemId } from "../core/items.js";
import type { Element } from "../core/types.js";

// ===== ICE TUNABLES =====
// Ice, not snow (reworked 2026-12-21): a stream of ice shards, a thrown icicle that shatters, frozen-looking mobs.
/** Ice shard stream: damage per hit (freezing), and Slowness on the mobs it touches. Level 3 = very slow. */
const ICE_STREAM_DAMAGE = 1;
const ICE_STREAM_SLOW_SECONDS = 3;
const ICE_STREAM_SLOW_LEVEL = 3;
/** Icicle (sneak + use): speed in blocks per tick, then it shatters in an icy blast. */
const ICE_BALL_SPEED = 1.5;
const ICE_BALL_DAMAGE = 4;
const ICE_BALL_RADIUS = 4;
const ICE_BALL_SLOW_SECONDS = 6;
const ICE_BALL_SLOW_LEVEL = 4;
const ICE_BALL_WEAKNESS_SECONDS = 6;
/** Mobs the icicle hits look frozen: a shell of ice crystals shows on them every this many ticks while they are slowed. */
const ICE_SHELL_EVERY_TICKS = 10;
/** Shatter sounds (volume, pitch). */
const ICE_SHATTER_VOLUME = 1;
const ICE_SHATTER_PITCH = 1.2;
// --- Icicle Spear hit (Element.weaponHit): the mob freezes ---
/** Slowness on the mob hit (level 4 = nearly frozen still), seconds; it shows the ice shell meanwhile. */
const ICE_SPEAR_FREEZE_SECONDS = 2.5;
const ICE_SPEAR_FREEZE_LEVEL = 4;
/** The crack of ice on a hit (volume, pitch). */
const ICE_SPEAR_SOUND_VOLUME = 0.8;
const ICE_SPEAR_SOUND_PITCH = 1.4;
// --- While holding Ice (power or spear) ---
/** Frost walking: still water round your feet freezes into frosted ice (melts back by itself) while you walk on it,
 *  like Frost Walker boots. Radius in blocks, checked every FROST_WALK_EVERY_TICKS. */
const FROST_WALK_RADIUS = 2.5;
const FROST_WALK_EVERY_TICKS = 2;
/** Skating: Speed on ice and snow (level 2), topped up every half second while you stand on them. */
const ICE_SKATE_SPEED_LEVEL = 2;
/** true = no freezing damage (powder snow, the cold) while holding Ice. */
const ICE_NO_FREEZE_DAMAGE = true;
// --- Block effects (rule "blockeffects", always on) ---
/** Ice: most blocks one stream hit changes (still water -> frosted ice, fire out). */
const ICE_STREAM_BLOCKS_MAX = 2;
/** Icicle shatter: radius and most blocks changed (water -> frosted ice, fire out). */
const ICE_BALL_BLOCK_RADIUS = 3.5;
const ICE_BALL_BLOCKS_MAX = 30;

// ===== ice block effects =====
/** Ice: still surface water -> frosted ice (melts back by itself, like Frost Walker), fires out. No snow. */
function iceBlock(block: Block): boolean {
  if (putOutFire(block)) return true;
  if (block.typeId === "minecraft:water" && block.permutation.getState("liquid_depth") === 0 && block.above()?.isAir) {
    block.setType("minecraft:frosted_ice");
    return true;
  }
  return false;
}

// ===== frozen look =====
/** A shell of ice crystals on a mob's box, renewed while it is slowed (particle elem:ice_shell). */
function iceShell(target: Entity, seconds = ICE_BALL_SLOW_SECONDS): void {
  const times = Math.max(1, Math.floor((seconds * TICKS) / ICE_SHELL_EVERY_TICKS));
  for (let i = 0; i < times; i++)
    system.runTimeout(
      () =>
        safe("ice shell", () => {
          if (!target.isValid) return;
          let w = 0.35;
          let h = 0.9;
          try {
            const { extent } = target.getAABB();
            w = Math.max(extent.x, extent.z) + 0.05;
            h = extent.y;
          } catch {
            // No box: a player-sized shell.
          }
          const vars = new MolangVariableMap();
          vars.setFloat("variable.shell_w", w);
          vars.setFloat("variable.shell_h", h);
          target.dimension.spawnParticle(`${NS}:ice_shell`, target.location, vars);
        }),
      i * ICE_SHELL_EVERY_TICKS,
    );
}

// ===== Icicle Spear hit =====
/** A melee hit with the Icicle Spear: the mob freezes (very slow, in an ice shell) with a crack of ice. */
function spearFreeze(target: Entity): void {
  effect(target, "slowness", ICE_SPEAR_FREEZE_SECONDS, ICE_SPEAR_FREEZE_LEVEL);
  douse(target);
  if (!target.isValid) return;
  iceShell(target, ICE_SPEAR_FREEZE_SECONDS);
  const at = { x: target.location.x, y: target.location.y + 0.8, z: target.location.z };
  safe("icicle spear shards", () => target.dimension.spawnParticle(`${NS}:ice_shards`, at));
  playAt(target.dimension, "random.glass", at, ICE_SPEAR_SOUND_VOLUME, ICE_SPEAR_SOUND_PITCH);
  playAt(target.dimension, "mob.player.hurt_freeze", at, ICE_SPEAR_SOUND_VOLUME * 0.6, 1.2);
}

// ===== holding Ice: frost walking, skating, no freezing =====
const ICE_FLOOR = new Set(["ice", "packed_ice", "blue_ice", "frosted_ice", "snow", "snow_layer", "powder_snow"].map((id) => `minecraft:${id}`));

function holdsIce(player: Player): boolean {
  try {
    return elementOfItemId(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId) === "ice";
  } catch {
    return false;
  }
}

/** Still surface water in a disc under the player's feet -> frosted ice; frosted ice there starts melting again from fresh. */
function frostWalk(player: Player): void {
  if (!player.isOnGround) return;
  const dim = player.dimension;
  const { x, z } = player.location;
  const y = Math.floor(player.location.y + 0.01) - 1;
  const r = Math.ceil(FROST_WALK_RADIUS);
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const bx = Math.floor(x) + dx;
      const bz = Math.floor(z) + dz;
      if (Math.hypot(bx + 0.5 - x, bz + 0.5 - z) > FROST_WALK_RADIUS) continue;
      const block = dim.getBlock({ x: bx, y, z: bz });
      if (!block || !block.above()?.isAir) continue;
      if (block.typeId === "minecraft:frosted_ice" || (block.typeId === "minecraft:water" && block.permutation.getState("liquid_depth") === 0)) block.setType("minecraft:frosted_ice");
    }
}

/** On ice or snow (the block under the feet, or snow layers / powder snow at them): Speed. */
function skate(player: Player): void {
  const dim = player.dimension;
  const { x, y, z } = player.location;
  const at = dim.getBlock({ x, y: y + 0.01, z })?.typeId;
  const under = dim.getBlock({ x, y: y - 0.5, z })?.typeId;
  if ((at && ICE_FLOOR.has(at)) || (under && ICE_FLOOR.has(under))) player.addEffect("speed", 20, { amplifier: ICE_SKATE_SPEED_LEVEL - 1, showParticles: false });
}

// ===== the element =====
export const ice: Element = {
  label: "§bIce",
  streamParticle: `${NS}:frost_stream`,
  streamExtraParticle: `${NS}:frost_mist`,
  // Sound ids checked in vendor/bedrock-samples/resource_pack/sounds/sound_definitions.json (1.26.70).
  streamStartSound: "block.ice.place",
  streamSound: "block.ice.hit",
  streamHit(target, player) {
    hurt(target, player, ICE_STREAM_DAMAGE, EntityDamageCause.freezing);
    effect(target, "slowness", ICE_STREAM_SLOW_SECONDS, ICE_STREAM_SLOW_LEVEL);
    douse(target);
  },
  streamFriendly: (target) => douse(target),
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, ICE_STREAM_BLOCKS_MAX, false, iceBlock),
  handParticle: `${NS}:hand_ice`,
  flyParticle: `${NS}:fly_ice`,
  trailParticle: `${NS}:frost_trail`,
  flySound: "block.ice.step",
  // The Icicle Spear (packs/BP/items/ice_spear.json): a real spear made of ice that also gives every Ice power.
  weapon: `${NS}:ice_spear`,
  weaponHit: spearFreeze,
  holderTick: (player) => safe("ice skating", () => skate(player)),
  onStartup() {
    system.runInterval(() => {
      for (const player of world.getAllPlayers()) if (holdsIce(player)) safe("frost walk", () => frostWalk(player));
    }, FROST_WALK_EVERY_TICKS);
    if (ICE_NO_FREEZE_DAMAGE)
      world.beforeEvents.entityHurt.subscribe(
        (event) => {
          if (event.hurtEntity instanceof Player && holdsIce(event.hurtEntity)) event.cancel = true;
        },
        { allowedDamageCauses: [EntityDamageCause.freezing], entityFilter: { type: "minecraft:player" } },
      );
  },
  special: {
    // The entity id stays elem:ice_ball (worlds may have one); it looks like an icicle (packs/RP/entity/ice_ball.entity.json).
    projectile: `${NS}:ice_ball`,
    projectileTrail: `${NS}:ice_ball_trail`,
    launchSound: "entity.ice_ball.throw",
    // The icicle turns to point the way it flies (also while it drops), every tick: main.ts shotsTick.
    pointAlongFlight: true,
    speed: ICE_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, ICE_BALL_RADIUS, [`${NS}:ice_shards`, `${NS}:ice_burst`]);
      safe("frost ring", () => dimension.spawnParticle(`${NS}:ice_frost_ring`, at));
      playAt(dimension, "block.ice.break", at, ICE_SHATTER_VOLUME, ICE_SHATTER_PITCH);
      playAt(dimension, "random.glass", at, ICE_SHATTER_VOLUME, ICE_SHATTER_PITCH);
      playAt(dimension, "mob.player.hurt_freeze", at, 1, 1);
      areaEffect(
        dimension,
        at,
        ICE_BALL_RADIUS,
        source,
        (target) => {
          hurt(target, source, ICE_BALL_DAMAGE, EntityDamageCause.freezing);
          effect(target, "slowness", ICE_BALL_SLOW_SECONDS, ICE_BALL_SLOW_LEVEL);
          effect(target, "weakness", ICE_BALL_WEAKNESS_SECONDS);
          douse(target);
          if (target.isValid) iceShell(target);
        },
        douse,
      );
      blockEffects("icicle blocks", () => changeBlocks(dimension, at, ICE_BALL_BLOCK_RADIUS, ICE_BALL_BLOCKS_MAX, true, iceBlock));
    },
  },
};
