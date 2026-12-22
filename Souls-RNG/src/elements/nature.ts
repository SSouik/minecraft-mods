import { EntityDamageCause, system, type Block, type Entity, type Player } from "@minecraft/server";
import { blockEffects, changeBlocks } from "../core/blocks.js";
import { add, areaEffect, BALL_COOLDOWN_SECONDS, effect, hurt, length, NS, playAt, push, ringBurst, safe, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== NATURE TUNABLES =====
/** Leaf stream: small thorn damage, Slowness, and a gentle pull toward you. */
const NATURE_STREAM_DAMAGE = 1;
const NATURE_STREAM_SLOW_SECONDS = 3;
const NATURE_STREAM_SLOW_LEVEL = 2;
/** Pull strength per hit (a push toward you); mobs closer than NATURE_PULL_MIN_DISTANCE are not pulled any closer. */
const NATURE_STREAM_PULL = 0.35;
const NATURE_STREAM_PULL_LIFT = 0.05;
const NATURE_PULL_MIN_DISTANCE = 2.5;
/** Friends (players, pets) in the stream get a short Regeneration, only when they don't already have one. */
const NATURE_FRIEND_HEAL = true;
const NATURE_FRIEND_REGEN_SECONDS = 3;
const NATURE_FRIEND_REGEN_LEVEL = 2;
/** Seed ball (sneak + use): bursts into thorny vines that hurt and root mobs (Slowness 7 = can't walk). */
const NATURE_BALL_SPEED = 1.4;
const NATURE_BALL_DAMAGE = 3;
const NATURE_BALL_RADIUS = 4;
const NATURE_BALL_ROOT_SECONDS = 4;
const NATURE_BALL_ROOT_LEVEL = 7;
/** Holder bonus: if hurt, a weak Regeneration I every so often (5 s of Regeneration I heals about 1 heart, so about 1 heart per NATURE_HOLDER_REGEN_EVERY_SECONDS). false = none. */
const HOLDER_NATURE_REGEN = true;
const NATURE_HOLDER_REGEN_EVERY_SECONDS = 10;
const NATURE_HOLDER_REGEN_SECONDS = 5;
// --- Thorn Whip-Sword (elem:nature_sword): a melee hit with it roots the mob and heals the holder a little (only mobs canHurt allows) ---
/** Rooted: Slowness THORN_SWORD_ROOT_LEVEL for THORN_SWORD_ROOT_SECONDS. */
const THORN_SWORD_ROOT_SECONDS = 1.5;
const THORN_SWORD_ROOT_LEVEL = 5;
/** Health given back to the holder per hit (half-hearts: 2 = 1 heart), never above their max health. */
const THORN_SWORD_HEAL = 2;
// --- Block effects (rule "blockeffects", always on) ---
/** Stream: most blocks one hit changes; chance an open grass spot gets a plant; share of those plants that are flowers. */
const NATURE_STREAM_BLOCKS_MAX = 2;
const NATURE_STREAM_PLANT_CHANCE = 0.35;
const NATURE_STREAM_FLOWER_SHARE = 0.35;
/** Stream: chance that bare dirt turns into grass; crop growth stages per hit. */
const NATURE_DIRT_TO_GRASS_CHANCE = 0.3;
const NATURE_STREAM_CROP_STAGES = 1;
/** Seed ball: radius and most blocks changed, plant chance, flower share, crop stages. */
const NATURE_BALL_BLOCK_RADIUS = 3.5;
const NATURE_BALL_BLOCKS_MAX = 16;
const NATURE_BALL_PLANT_CHANCE = 0.6;
const NATURE_BALL_FLOWER_SHARE = 0.65;
const NATURE_BALL_CROP_STAGES = 2;

// ===== nature block effects =====
// Ids and states checked in vendor/bedrock-samples/metadata/vanilladata_modules/mojang-blocks.json (crops: "growth" 0-7).
const CROPS = new Set(["minecraft:wheat", "minecraft:carrots", "minecraft:potatoes", "minecraft:beetroot"]);
const CROP_MAX_GROWTH = 7;
const FLOWERS = ["dandelion", "poppy", "cornflower", "oxeye_daisy", "azure_bluet", "allium", "red_tulip", "pink_tulip"].map((id) => `minecraft:${id}`);

/** Nature: like a little bone meal. Crops grow, bare dirt turns grassy, and open air on grass gets short grass or a flower. */
function natureBlock(block: Block, plantChance: number, flowerShare: number, cropStages: number): boolean {
  const id = block.typeId;
  if (CROPS.has(id)) {
    const growth = block.permutation.getState("growth");
    if (typeof growth !== "number" || growth >= CROP_MAX_GROWTH) return false;
    block.setPermutation(block.permutation.withState("growth", Math.min(CROP_MAX_GROWTH, growth + cropStages)));
    growSparkle(block);
    return true;
  }
  if (id === "minecraft:dirt") {
    if (!block.above()?.isAir || Math.random() >= NATURE_DIRT_TO_GRASS_CHANCE) return false;
    block.setType("minecraft:grass_block");
    return true;
  }
  if (block.isAir && block.below()?.typeId === "minecraft:grass_block" && Math.random() < plantChance) {
    block.setType(Math.random() < flowerShare ? FLOWERS[Math.floor(Math.random() * FLOWERS.length)] : "minecraft:short_grass");
    growSparkle(block);
    return true;
  }
  return false;
}

/** The vanilla bone meal sparkle. */
function growSparkle(block: Block): void {
  safe("grow sparkle", () => block.dimension.spawnParticle("minecraft:crop_growth_emitter", block.center()));
}

// ===== holder regeneration =====
/** Last tick each holder got the holder Regeneration (by player id). */
const lastHolderRegen = new Map<string, number>();

function holderRegen(player: Player): void {
  if (!HOLDER_NATURE_REGEN || player.getEffect("regeneration")) return;
  const health = player.getComponent("minecraft:health");
  if (!health || health.currentValue >= health.effectiveMax) return;
  const now = system.currentTick;
  const last = lastHolderRegen.get(player.id);
  if (last !== undefined && now - last < NATURE_HOLDER_REGEN_EVERY_SECONDS * TICKS) return;
  lastHolderRegen.set(player.id, now);
  player.addEffect("regeneration", NATURE_HOLDER_REGEN_SECONDS * TICKS, { amplifier: 0, showParticles: false });
}

/** Short Regeneration for a friend, unless they have one already (re-adding it every hit would reset its healing timer). */
function healFriend(target: Entity): void {
  if (!NATURE_FRIEND_HEAL || !target.isValid) return;
  try {
    if (target.getEffect("regeneration")) return;
  } catch {
    return;
  }
  effect(target, "regeneration", NATURE_FRIEND_REGEN_SECONDS, NATURE_FRIEND_REGEN_LEVEL);
}

// ===== Thorn Whip-Sword hit =====
/** A melee hit with the Thorn Whip-Sword: vines root the mob for a moment, leaves burst, and the holder heals a little. */
function thornSwordHit(target: Entity, player: Player): void {
  effect(target, "slowness", THORN_SWORD_ROOT_SECONDS, THORN_SWORD_ROOT_LEVEL);
  safe("thorn sword hit", () => {
    const at = add(target.location, { x: 0, y: 0.5, z: 0 });
    target.dimension.spawnParticle(`${NS}:nature_thorns`, at);
    target.dimension.spawnParticle(`${NS}:nature_burst`, at);
  });
  playAt(target.dimension, "dig.grass", target.location, 0.8, 1.1);
  playAt(target.dimension, "block.sweet_berry_bush.hurt", target.location, 0.5, 1.2);
  safe("thorn sword heal", () => {
    const health = player.getComponent("minecraft:health");
    if (!health || health.currentValue >= health.effectiveMax) return;
    health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + THORN_SWORD_HEAL));
    player.dimension.spawnParticle(`${NS}:hand_leaf`, add(player.location, { x: 0, y: 1, z: 0 }));
  });
}

// ===== the element =====
export const nature: Element = {
  label: "§2Nature",
  streamParticle: `${NS}:nature_stream`,
  streamExtraParticle: `${NS}:nature_vines`,
  streamStartSound: "item.bone_meal.use",
  streamSound: "step.azalea_leaves",
  streamHit(target, player) {
    hurt(target, player, NATURE_STREAM_DAMAGE, EntityDamageCause.thorns);
    effect(target, "slowness", NATURE_STREAM_SLOW_SECONDS, NATURE_STREAM_SLOW_LEVEL);
    const toPlayer = sub(player.location, target.location);
    if (target.isValid && length(toPlayer) > NATURE_PULL_MIN_DISTANCE) push(target, toPlayer, NATURE_STREAM_PULL, NATURE_STREAM_PULL_LIFT);
  },
  streamFriendly: (target) => healFriend(target),
  streamBlocks: (dim, at) =>
    changeBlocks(dim, at, STREAM_BLOCK_RADIUS, NATURE_STREAM_BLOCKS_MAX, false, (b) =>
      natureBlock(b, NATURE_STREAM_PLANT_CHANCE, NATURE_STREAM_FLOWER_SHARE, NATURE_STREAM_CROP_STAGES),
    ),
  handParticle: `${NS}:hand_leaf`,
  flyParticle: `${NS}:fly_leaves`,
  trailParticle: `${NS}:nature_trail`,
  flySound: "step.cherry_leaves",
  holderTick: (player) => holderRegen(player),
  weapon: `${NS}:nature_sword`,
  weaponHit: thornSwordHit,
  special: {
    projectile: `${NS}:nature_ball`,
    projectileTrail: `${NS}:nature_ball_trail`,
    launchSound: "entity.snowball.throw",
    speed: NATURE_BALL_SPEED,
    cooldownSeconds: BALL_COOLDOWN_SECONDS,
    impact(dimension, at, source) {
      ringBurst(dimension, at, NATURE_BALL_RADIUS, [`${NS}:nature_burst`, `${NS}:nature_thorns`]);
      playAt(dimension, "block.sweet_berry_bush.hurt", at, 1, 0.8);
      playAt(dimension, "break.azalea", at, 1, 0.9);
      areaEffect(
        dimension,
        at,
        NATURE_BALL_RADIUS,
        source,
        (target) => {
          hurt(target, source, NATURE_BALL_DAMAGE, EntityDamageCause.thorns);
          effect(target, "slowness", NATURE_BALL_ROOT_SECONDS, NATURE_BALL_ROOT_LEVEL);
        },
        healFriend,
      );
      blockEffects("nature ball blocks", () => {
        playAt(dimension, "item.bone_meal.use", at, 1, 1);
        changeBlocks(dimension, at, NATURE_BALL_BLOCK_RADIUS, NATURE_BALL_BLOCKS_MAX, true, (b) =>
          natureBlock(b, NATURE_BALL_PLANT_CHANCE, NATURE_BALL_FLOWER_SHARE, NATURE_BALL_CROP_STAGES),
        );
      });
    },
  },
};
