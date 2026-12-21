import { EntityDamageCause, type Block } from "@minecraft/server";
import { blockEffects, changeBlocks, groundUnder, putOutFire } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, douse, effect, hurt, NS, playAt, ringBurst, STREAM_BLOCK_RADIUS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== ICE TUNABLES =====
/** Frost breath: damage per hit (freezing), and Slowness on the mobs it touches. Level 3 = very slow. */
const ICE_STREAM_DAMAGE = 1;
const ICE_STREAM_SLOW_SECONDS = 3;
const ICE_STREAM_SLOW_LEVEL = 3;
/** Ice ball (sneak + use): speed in blocks per tick, then a frosty blast. */
const ICE_BALL_SPEED = 1.5;
const ICE_BALL_DAMAGE = 4;
const ICE_BALL_RADIUS = 4;
const ICE_BALL_SLOW_SECONDS = 6;
const ICE_BALL_SLOW_LEVEL = 4;
const ICE_BALL_WEAKNESS_SECONDS = 6;
// --- Block effects (world setting "blockeffects") ---
/** Ice: most blocks one stream hit changes (water -> frosted ice, snow on the ground, fire out). */
const ICE_STREAM_BLOCKS_MAX = 2;
/** Ice ball: radius and most blocks changed; chance that a ground spot gets snow (less than 1 = patchy snow). */
const ICE_BALL_BLOCK_RADIUS = 3.5;
const ICE_BALL_BLOCKS_MAX = 30;
const ICE_SNOW_CHANCE = 0.8;

// ===== ice block effects =====
/** Snow doesn't settle on these. */
const NO_SNOW_ON = new Set(["minecraft:ice", "minecraft:packed_ice", "minecraft:blue_ice", "minecraft:frosted_ice", "minecraft:glass"]);

/** Ice: still surface water -> frosted ice (melts back by itself, like Frost Walker), snow on the ground, fires out. */
function iceBlock(block: Block, snowChance: number): boolean {
  const id = block.typeId;
  if (putOutFire(block)) return true;
  if (id === "minecraft:water" && block.permutation.getState("liquid_depth") === 0 && block.above()?.isAir) {
    block.setType("minecraft:frosted_ice");
    return true;
  }
  const ground = groundUnder(block);
  if (ground && !NO_SNOW_ON.has(ground.typeId) && Math.random() < snowChance) {
    block.setType("minecraft:snow_layer");
    return true;
  }
  return false;
}

// ===== the element =====
export const ice: Element = {
  label: "§bIce",
  streamParticle: `${NS}:frost_stream`,
  streamExtraParticle: `${NS}:frost_mist`,
  streamStartSound: "mob.snowgolem.shoot",
  streamSound: "dig.powder_snow",
  streamHit(target, player) {
    hurt(target, player, ICE_STREAM_DAMAGE, EntityDamageCause.freezing);
    effect(target, "slowness", ICE_STREAM_SLOW_SECONDS, ICE_STREAM_SLOW_LEVEL);
    douse(target);
  },
  streamFriendly: (target) => douse(target),
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, ICE_STREAM_BLOCKS_MAX, false, (b) => iceBlock(b, 1)),
  handParticle: `${NS}:hand_snow`,
  flyParticle: `${NS}:fly_snow`,
  trailParticle: `${NS}:frost_trail`,
  flySound: "step.powder_snow",
  special: {
    projectile: `${NS}:ice_ball`,
    projectileTrail: `${NS}:ice_ball_trail`,
    launchSound: "mob.snowgolem.shoot",
    speed: ICE_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, ICE_BALL_RADIUS, [`${NS}:ice_burst`, `${NS}:ice_shards`]);
      playAt(dimension, "random.glass", at, 1, 1.2);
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
        },
        douse,
      );
      blockEffects("ice ball blocks", () =>
        changeBlocks(dimension, at, ICE_BALL_BLOCK_RADIUS, ICE_BALL_BLOCKS_MAX, true, (b) => iceBlock(b, ICE_SNOW_CHANCE)),
      );
    },
  },
};
