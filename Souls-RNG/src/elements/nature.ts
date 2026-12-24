import { EntityDamageCause, system, world, type Block, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks } from "../core/blocks.js";
import { add, areaEffect, BALL_COOLDOWN_SECONDS, canHurt, effect, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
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
/** Seed ball (sneak + use): bursts into thorny vines that hurt mobs and grab them (2026-12-23). */
const NATURE_BALL_SPEED = 1.4;
const NATURE_BALL_DAMAGE = 3;
const NATURE_BALL_RADIUS = 4;
/** Grabbed: held to the spot (pulled down to the ground if in the air, pulled back if knocked or dragged more than
 *  NATURE_GRAB_SLACK blocks away) for NATURE_GRAB_SECONDS, rooted (Slowness NATURE_BALL_ROOT_LEVEL), and the thorns
 *  hurt NATURE_GRAB_DAMAGE every NATURE_GRAB_EVERY_TICKS. */
const NATURE_GRAB_SECONDS = 5;
const NATURE_BALL_ROOT_LEVEL = 7;
const NATURE_GRAB_SLACK = 0.4;
const NATURE_GRAB_DAMAGE = 1;
const NATURE_GRAB_EVERY_TICKS = 20;
/** Holder bonus (faster since 2026-12-23): while hurt, Regeneration NATURE_HOLDER_REGEN_LEVEL nonstop (topped up with
 *  NATURE_HOLDER_REGEN_SECONDS whenever it is nearly out). Regeneration II heals about 1 heart every 2.5 s. false = none. */
const HOLDER_NATURE_REGEN = true;
const NATURE_HOLDER_REGEN_LEVEL = 2;
const NATURE_HOLDER_REGEN_SECONDS = 4;
// --- Thorn Whip-Sword (elem:nature_sword): a melee hit with it roots the mob and heals the holder a little (only mobs canHurt allows) ---
/** Rooted: Slowness THORN_SWORD_ROOT_LEVEL for THORN_SWORD_ROOT_SECONDS. */
const THORN_SWORD_ROOT_SECONDS = 1.5;
const THORN_SWORD_ROOT_LEVEL = 5;
/** Health given back to the holder per hit (half-hearts: 2 = 1 heart), never above their max health. */
const THORN_SWORD_HEAL = 2;
/** Whip lash (2026-12-23): swinging it at a mob out of sword reach (farther than NATURE_WHIP_MIN_REACH, up to
 *  NATURE_WHIP_REACH blocks) cracks a vine whip at it: NATURE_WHIP_DAMAGE, pulled toward you, then rooted and healing
 *  you like a hit. At most one lash every NATURE_WHIP_COOLDOWN_TICKS. */
const NATURE_WHIP_REACH = 6;
const NATURE_WHIP_MIN_REACH = 3;
const NATURE_WHIP_DAMAGE = 4;
const NATURE_WHIP_PULL = 0.9;
const NATURE_WHIP_PULL_LIFT = 0.35;
const NATURE_WHIP_COOLDOWN_TICKS = 10;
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
/** While hurt: Regeneration NATURE_HOLDER_REGEN_LEVEL, topped up when nearly out (holderTick runs every 10 ticks;
 *  re-adding it while it runs would reset its healing timer). A stronger or longer potion is left alone. */
function holderRegen(player: Player): void {
  if (!HOLDER_NATURE_REGEN) return;
  const health = player.getComponent("minecraft:health");
  if (!health || health.currentValue >= health.effectiveMax) return;
  const regen = player.getEffect("regeneration");
  if (regen && regen.duration > 10) return;
  player.addEffect("regeneration", NATURE_HOLDER_REGEN_SECONDS * TICKS, { amplifier: NATURE_HOLDER_REGEN_LEVEL - 1, showParticles: false });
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
// ===== Grabbing vines (seed ball) =====
interface Grab {
  entity: Entity;
  source: Entity | undefined;
  anchor: Vector3;
  until: number;
  nextHurt: number;
}
/** Mob id -> its grab, while the vines hold it. */
const grabs = new Map<string, Grab>();

/** Where a grabbed mob is held: where it stands, or the ground under it (within 4 blocks) if it is in the air. The ray
 *  starts half a block up: started at the feet it can begin inside the floor and pin the mob in it (suffocating). */
function groundBelow(target: Entity): Vector3 {
  const at = target.location;
  if (target.isOnGround) return at;
  const hit = target.dimension.getBlockFromRay(add(at, { x: 0, y: 0.5, z: 0 }), { x: 0, y: -1, z: 0 }, { maxDistance: 4.5, includeLiquidBlocks: true, includePassableBlocks: false });
  if (!hit || hit.face !== "Up") return at;
  return { x: at.x, y: Math.min(at.y, hit.block.location.y + 1), z: at.z };
}

/** Vines grab a mob: held where it stands for NATURE_GRAB_SECONDS (a new grab starts over). */
function grab(target: Entity, source: Entity | undefined): void {
  const now = system.currentTick;
  const anchor = groundBelow(target);
  grabs.set(target.id, { entity: target, source, anchor, until: now + NATURE_GRAB_SECONDS * TICKS, nextHurt: now + NATURE_GRAB_EVERY_TICKS });
  effect(target, "slowness", NATURE_GRAB_SECONDS, NATURE_BALL_ROOT_LEVEL);
}

function grabTick(g: Grab, now: number): boolean {
  const { entity } = g;
  if (!entity.isValid || now >= g.until) return false;
  if (length(sub(entity.location, g.anchor)) > NATURE_GRAB_SLACK) {
    entity.teleport(g.anchor);
    try {
      entity.clearVelocity();
    } catch {
      // Some entities can't.
    }
  }
  if (now % 5 === 0) safe("grab vines", () => entity.dimension.spawnParticle(`${NS}:nature_vines`, add(g.anchor, { x: 0, y: 0.3, z: 0 })));
  if (now >= g.nextHurt) {
    g.nextHurt = now + NATURE_GRAB_EVERY_TICKS;
    hurt(entity, g.source?.isValid ? g.source : undefined, NATURE_GRAB_DAMAGE, EntityDamageCause.thorns);
    safe("grab thorns", () => entity.dimension.spawnParticle(`${NS}:nature_thorns`, add(entity.location, { x: 0, y: 0.5, z: 0 })));
    playAt(entity.dimension, "block.sweet_berry_bush.hurt", entity.location, 0.5, 1.1);
  }
  return true;
}

system.runInterval(() => {
  if (grabs.size === 0) return;
  const now = system.currentTick;
  for (const [id, g] of grabs) {
    let keep = false;
    safe("grab", () => {
      keep = grabTick(g, now);
    });
    if (!keep) grabs.delete(id);
  }
}, 1);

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
// ===== Whip lash (Thorn Whip-Sword swung at a mob out of sword reach) =====
const lastLash = new Map<string, number>();

function whipLash(player: Player): void {
  const now = system.currentTick;
  if (now - (lastLash.get(player.id) ?? -Infinity) < NATURE_WHIP_COOLDOWN_TICKS) return;
  const head = player.getHeadLocation();
  const dir = player.getViewDirection();
  const dim = player.dimension;
  const hit = dim
    .getEntitiesFromRay(head, dir, { maxDistance: NATURE_WHIP_REACH, ...NOT_TARGETS })
    .find((h) => h.entity.id !== player.id && h.entity.isValid && h.entity.hasComponent("minecraft:health"));
  if (!hit || hit.distance < NATURE_WHIP_MIN_REACH || !canHurt(hit.entity, player)) return;
  const wall = dim.getBlockFromRay(head, dir, { maxDistance: hit.distance, includeLiquidBlocks: false, includePassableBlocks: false });
  if (wall) return;
  lastLash.set(player.id, now);
  const target = hit.entity;
  // The vine whip: leaves along the line from the hand to the mob.
  safe("whip particles", () => {
    for (let d = 0.8; d < hit.distance; d += 0.5) dim.spawnParticle(`${NS}:nature_vines`, add(head, add(scale(dir, d), { x: 0, y: -0.3, z: 0 })));
  });
  playAt(dim, "item.trident.throw", player.location, 0.8, 1.6);
  playAt(dim, "block.sweet_berry_bush.hurt", target.location, 0.8, 1.2);
  hurt(target, player, NATURE_WHIP_DAMAGE, EntityDamageCause.thorns);
  // Pull a tick later, so it adds to the hit's own knockback (as weapon hits do), then root and heal like a hit.
  system.runTimeout(() => {
    safe("whip pull", () => {
      if (!target.isValid || !player.isValid) return;
      push(target, sub(player.location, target.location), NATURE_WHIP_PULL, NATURE_WHIP_PULL_LIFT);
      thornSwordHit(target, player);
    });
  }, 1);
}

world.afterEvents.playerSwingStart.subscribe(({ heldItemStack, player, swingSource }) => {
  if (swingSource !== "Attack" || heldItemStack?.typeId !== `${NS}:nature_sword`) return;
  safe("whip lash", () => whipLash(player));
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => lastLash.delete(playerId));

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
          if (target.isValid) grab(target, source);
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
