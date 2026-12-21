import { EntityDamageCause, type Block } from "@minecraft/server";
import { blockEffects, changeBlocks, FIRES, LOOSE_PLANTS, SLIME_PUDDLE } from "../core/blocks.js";
import { areaEffect, BALL_COOLDOWN_SECONDS, hurt, NS, playAt, push, ringBurst, safe, STREAM_BLOCK_RADIUS, sub } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== WIND TUNABLES =====
/** Gust: pushes mobs away (blocks of push, and a little lift). Damage 0 = just a push. */
const WIND_STREAM_PUSH = 1.2;
const WIND_STREAM_LIFT = 0.25;
const WIND_STREAM_DAMAGE = 0;
/** Wind ball: throws every mob in the radius up and away from where it pops. */
const WIND_BALL_SPEED = 1.8;
const WIND_BALL_RADIUS = 5;
const WIND_BALL_PUSH = 2;
const WIND_BALL_LIFT = 0.9;
const WIND_BALL_DAMAGE = 2;
// --- Block effects (world setting "blockeffects") ---
/** Wind: most plants / snow layers / fires blown away per stream hit, and by a wind ball within its radius. */
const WIND_STREAM_BLOCKS_MAX = 2;
const WIND_BALL_BLOCK_RADIUS = 4;
const WIND_BALL_BLOCKS_MAX = 24;

// ===== wind block effects =====
/** Wind: blows loose plants away (they drop like when broken), and snow layers, fires and slime puddles. */
function windBlock(block: Block): boolean {
  const id = block.typeId;
  if (LOOSE_PLANTS.has(id)) {
    const { x, y, z } = block.location;
    block.dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
    return true;
  }
  if (FIRES.has(id) || id === "minecraft:snow_layer" || id === SLIME_PUDDLE) {
    block.setType("minecraft:air");
    return true;
  }
  return false;
}

// ===== the element =====
export const wind: Element = {
  label: "§fWind",
  streamParticle: `${NS}:gust_stream`,
  streamExtraParticle: `${NS}:wind_puff`,
  streamStartSound: "mob.breeze.inhale",
  streamSound: "mob.breeze.idle_air",
  streamHit(target, player) {
    hurt(target, player, WIND_STREAM_DAMAGE, EntityDamageCause.entityAttack);
    push(target, player.getViewDirection(), WIND_STREAM_PUSH, WIND_STREAM_LIFT);
  },
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WIND_STREAM_BLOCKS_MAX, false, windBlock),
  handParticle: `${NS}:hand_wind`,
  trailParticle: `${NS}:wind_trail`,
  flySound: "mob.breeze.idle_air",
  special: {
    projectile: `${NS}:wind_ball`,
    projectileTrail: `${NS}:wind_ball_trail`,
    launchSound: "mob.breeze.shoot",
    speed: WIND_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, WIND_BALL_RADIUS, [`${NS}:wind_burst`]);
      safe("wind explosion particle", () => dimension.spawnParticle("minecraft:wind_explosion_emitter", at));
      playAt(dimension, "wind_charge.burst", at, 1, 1);
      areaEffect(dimension, at, WIND_BALL_RADIUS, source, (target) => {
        hurt(target, source, WIND_BALL_DAMAGE, EntityDamageCause.entityAttack);
        push(target, sub(target.location, at), WIND_BALL_PUSH, WIND_BALL_LIFT);
      });
      blockEffects("wind ball blocks", () => changeBlocks(dimension, at, WIND_BALL_BLOCK_RADIUS, WIND_BALL_BLOCKS_MAX, true, windBlock));
    },
  },
};
