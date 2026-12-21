import { EntityDamageCause, type Block } from "@minecraft/server";
import { blockEffects, changeBlocks, putOutFire } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, douse, hurt, NS, playAt, push, ringBurst, STREAM_BLOCK_RADIUS, sub } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== WATER TUNABLES =====
/** Water jet: small damage, a small push back, puts out anything burning (also friends and pets). */
const WATER_STREAM_DAMAGE = 1;
const WATER_STREAM_PUSH = 0.5;
/** Extra damage to fire mobs (blaze, magma cube) from the jet and the water ball. */
const WATER_FIRE_MOB_BONUS = 4;
/** Water ball: a big splash that pushes mobs back and puts out fires. */
const WATER_BALL_SPEED = 1.5;
const WATER_BALL_DAMAGE = 3;
const WATER_BALL_RADIUS = 4;
const WATER_BALL_PUSH = 1.2;
const WATER_BALL_LIFT = 0.4;
/** true = holding Water Power lets you breathe under water. */
const HOLDER_WATER_BREATHING = true;
// --- Block effects (world setting "blockeffects") ---
/** Water: most blocks one jet hit changes (fire out, lava -> obsidian / cobblestone, farmland wet). */
const WATER_STREAM_BLOCKS_MAX = 3;
/** Water ball: radius and most blocks changed. */
const WATER_BALL_BLOCK_RADIUS = 3.5;
const WATER_BALL_BLOCKS_MAX = 30;

/** Vanilla mobs made of fire, hurt extra by water. */
const FIRE_MOBS = new Set(["minecraft:blaze", "minecraft:magma_cube"]);

// ===== water block effects =====
/** Water: fires out, lava source -> obsidian, flowing lava -> cobblestone, farmland fully wet. */
function waterBlock(block: Block): boolean {
  const id = block.typeId;
  if (putOutFire(block)) return true;
  if (id === "minecraft:lava" || id === "minecraft:flowing_lava") {
    const source = id === "minecraft:lava" && block.permutation.getState("liquid_depth") === 0;
    block.setType(source ? "minecraft:obsidian" : "minecraft:cobblestone");
    return true;
  }
  if (id === "minecraft:farmland" && block.permutation.getState("moisturized_amount") !== 7) {
    block.setPermutation(block.permutation.withState("moisturized_amount", 7));
    return true;
  }
  return false;
}

// ===== the element =====
export const water: Element = {
  label: "§9Water",
  streamParticle: `${NS}:water_stream`,
  streamExtraParticle: `${NS}:water_spray`,
  streamStartSound: "bucket.empty_water",
  streamSound: "random.swim",
  streamHit(target, player) {
    hurt(target, player, WATER_STREAM_DAMAGE + (FIRE_MOBS.has(target.typeId) ? WATER_FIRE_MOB_BONUS : 0), EntityDamageCause.entityAttack);
    push(target, player.getViewDirection(), WATER_STREAM_PUSH, 0.1);
    douse(target);
  },
  streamFriendly: (target) => douse(target),
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WATER_STREAM_BLOCKS_MAX, false, waterBlock),
  handParticle: `${NS}:hand_water`,
  handCoreParticle: `${NS}:hand_water_core`,
  handSpin: true,
  trailParticle: `${NS}:water_trail`,
  flySound: "random.swim",
  holderEffect: HOLDER_WATER_BREATHING ? "water_breathing" : undefined,
  special: {
    projectile: `${NS}:water_ball`,
    projectileTrail: `${NS}:water_ball_trail`,
    launchSound: "entity.splash_potion.throw",
    speed: WATER_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, WATER_BALL_RADIUS, [`${NS}:water_burst`]);
      playAt(dimension, "random.splash", at, 1, 1);
      playAt(dimension, "entity.generic.splash", at, 1, 0.9);
      areaEffect(
        dimension,
        at,
        WATER_BALL_RADIUS,
        source,
        (target) => {
          hurt(target, source, WATER_BALL_DAMAGE + (FIRE_MOBS.has(target.typeId) ? WATER_FIRE_MOB_BONUS : 0), EntityDamageCause.entityAttack);
          push(target, sub(target.location, at), WATER_BALL_PUSH, WATER_BALL_LIFT);
          douse(target);
        },
        douse,
      );
      blockEffects("water ball blocks", () => changeBlocks(dimension, at, WATER_BALL_BLOCK_RADIUS, WATER_BALL_BLOCKS_MAX, true, waterBlock));
    },
  },
};
