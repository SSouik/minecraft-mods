import type { Block, Dimension, Entity, Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, LOOSE_PLANTS, lightFire } from "../core/blocks.js";
import { add, burn, canHurt, FACE_STEP, NOT_TARGETS, NS, playAt, safe, STREAM_BLOCK_RADIUS } from "../core/helpers.js";
import { on } from "../core/settings.js";
import type { Element } from "../core/types.js";

// ===== FIRE TUNABLES =====
// --- Flame stream (hold use) ---
/** Damage per hit (every STREAM_HIT_EVERY_TICKS). */
const STREAM_DAMAGE = 2;
/** How long a mob touched by the flames keeps burning. */
const STREAM_BURN_SECONDS = 4;

// --- Fireball (sneak + use). Speed and cooldown: FIREBALL_SPEED, FIREBALL_COOLDOWN_SECONDS in main.ts (the defaults of every ball). ---
/** Blast damage to every mob within FIREBALL_RADIUS (a direct hit adds 2 more: packs/BP/entities/fireball.json). */
const FIREBALL_DAMAGE = 6;
const FIREBALL_RADIUS = 5;
/** Extra explosion puffs in a ring around the hit, so the blast looks as big as FIREBALL_RADIUS. */
const FIREBALL_BLAST_PUFFS = 8;
const FIREBALL_BURN_SECONDS = 5;

// --- Fire Sword hit (Element.weaponHit) ---
/** How long a mob hit with the Fire Sword burns (fire-immune mobs like blazes don't take the burn damage). */
const FIRE_SWORD_BURN_SECONDS = 5;
/** The whoosh of flames on a hit. */
const FIRE_SWORD_SOUND_VOLUME = 0.7;
const FIRE_SWORD_SOUND_PITCH = 1.2;
/** Small flame flares thrown off the mob on a hit (with one elem:fire_burst). */
const FIRE_SWORD_FLARES = 4;

// --- Block effects (rule "blockeffects", always on) ---
/** Fire: chance per stream hit to light one fire, and how many snow layers / ice blocks one hit melts. */
const FIRE_STREAM_FIRE_CHANCE = 0.35;
const FIRE_STREAM_MELT_MAX = 2;
/** Plants (grass, flowers, bushes, saplings, leaves, vines) the flame stream sets alight on every hit (no chance roll), within FIRE_PLANT_RADIUS of where it lands. */
const FIRE_STREAM_PLANTS_MAX = 2;
const FIRE_PLANT_RADIUS = 1.5;
/** Fireball: fires lit at random spots within this radius (the first one where it hit), and most snow/ice melted. */
const FIREBALL_FIRE_RADIUS = 3;
const FIREBALL_FIRES = 6;
const FIREBALL_MELT_MAX = 16;

// ===== fire block effects =====
/** Two-block-tall plants: burning one removes both halves. */
const TALL_PLANTS = new Set(["tall_grass", "large_fern", "tall_dry_grass", "sunflower", "lilac", "rose_bush", "peony", "pitcher_plant"].map((id) => `minecraft:${id}`));
/** Plants that catch fire straight away when flames touch them (the block turns into fire). */
function isFlammablePlant(id: string): boolean {
  return (
    LOOSE_PLANTS.has(id) ||
    TALL_PLANTS.has(id) ||
    id.endsWith("_leaves") ||
    id.endsWith("_leaves_flowered") ||
    id.endsWith("_sapling") ||
    ["minecraft:vine", "minecraft:sweet_berry_bush", "minecraft:firefly_bush", "minecraft:azalea", "minecraft:flowering_azalea"].includes(id)
  );
}

/** A plant catches fire: it turns into fire (a tall plant: its bottom half burns, the top half goes). */
function burnPlant(block: Block): boolean {
  const id = block.typeId;
  if (!isFlammablePlant(id)) return false;
  let plant = block;
  if (TALL_PLANTS.has(id)) {
    const below = block.below();
    if (below?.typeId === id) plant = below;
    const top = plant.above();
    if (top?.typeId === id) top.setType("minecraft:air");
  }
  plant.setType("minecraft:fire");
  return true;
}

/** Heat melts snow layers away and ice back to water. */
function melt(block: Block): boolean {
  const id = block.typeId;
  if (id === "minecraft:snow_layer") block.setType("minecraft:air");
  else if (id === "minecraft:ice" || id === "minecraft:frosted_ice") block.setType("minecraft:water");
  else return false;
  return true;
}

/** Fire: lights up to `fires` fires (the first at `first` if given) and melts up to `melts` snow / ice blocks. */
function fireBlocks(dim: Dimension, at: Vector3, radius: number, fires: number, melts: number, shuffled: boolean, first?: Block): void {
  let lit = 0;
  let melted = 0;
  if (first && fires > 0 && lightFire(first)) lit++;
  changeBlocks(dim, at, radius, fires - lit + melts, shuffled, (block) => {
    if (melted < melts && melt(block)) {
      melted++;
      return true;
    }
    if (lit < fires && (burnPlant(block) || lightFire(block))) {
      lit++;
      return true;
    }
    return false;
  });
}

// ===== Fire Sword hit =====
/** Sets the mob on fire with a burst of flames. */
function swordFlame(target: Entity): void {
  try {
    if (target.isValid) target.setOnFire(FIRE_SWORD_BURN_SECONDS, true);
  } catch {
    // Can't burn or vanished.
  }
  if (!target.isValid) return;
  const dim = target.dimension;
  const at = add(target.location, { x: 0, y: 0.8, z: 0 });
  safe("fire sword flames", () => {
    dim.spawnParticle(`${NS}:fire_burst`, at);
    for (let i = 0; i < FIRE_SWORD_FLARES; i++) dim.spawnParticle("minecraft:basic_flame_particle", add(at, { x: Math.random() - 0.5, y: Math.random() * 0.6 - 0.3, z: Math.random() - 0.5 }));
  });
  playAt(dim, "mob.blaze.shoot", at, FIRE_SWORD_SOUND_VOLUME, FIRE_SWORD_SOUND_PITCH);
}

// ===== the element =====
export const fire: Element = {
  label: "§6Fire",
  streamParticle: `${NS}:flame_stream`,
  streamExtraParticle: `${NS}:flame_smoke`,
  streamStartSound: "mob.blaze.shoot",
  streamSound: "fire.fire",
  streamHit: (target, player) => burn(target, player, STREAM_DAMAGE, STREAM_BURN_SECONDS),
  streamBlocks: (dim, at) => {
    changeBlocks(dim, at, FIRE_PLANT_RADIUS, FIRE_STREAM_PLANTS_MAX, false, burnPlant);
    fireBlocks(dim, at, STREAM_BLOCK_RADIUS, Math.random() < FIRE_STREAM_FIRE_CHANCE ? 1 : 0, FIRE_STREAM_MELT_MAX, false);
  },
  handParticle: `${NS}:hand_flame`,
  trailParticle: `${NS}:fire_trail`,
  flySound: "mob.blaze.breathe",
  // The Fire Sword (packs/BP/items/fire_sword.json): a real sword that also gives every Fire power.
  weapon: `${NS}:fire_sword`,
  weaponHit: swordFlame,
  holderEffect: "fire_resistance",
  special: {
    projectile: `${NS}:fireball`,
    projectileTrail: `${NS}:fireball_trail`,
    launchSound: "mob.ghast.fireball",
    impact(dimension, at, source, block) {
      safe("fire burst particles", () => {
        dimension.spawnParticle(`${NS}:fire_burst`, at);
        dimension.spawnParticle("minecraft:large_explosion", at);
        for (let i = 0; i < FIREBALL_BLAST_PUFFS; i++) {
          const angle = (i / FIREBALL_BLAST_PUFFS) * Math.PI * 2;
          const ring = FIREBALL_RADIUS * 0.5;
          const puff = { x: at.x + Math.cos(angle) * ring, y: at.y + 0.5, z: at.z + Math.sin(angle) * ring };
          dimension.spawnParticle("minecraft:large_explosion", puff);
          dimension.spawnParticle(`${NS}:fire_burst`, puff);
        }
      });
      playAt(dimension, "random.explode", at, 1.0, 1.0);
      if (on("breakblocks")) {
        safe("explosion", () => dimension.createExplosion(at, FIREBALL_RADIUS * 0.6, { breaksBlocks: true, causesFire: on("blockeffects"), source }));
      }
      safe("fireball blast", () => {
        for (const target of dimension.getEntities({ location: at, maxDistance: FIREBALL_RADIUS, ...NOT_TARGETS })) {
          if (canHurt(target, source)) burn(target, source, FIREBALL_DAMAGE, FIREBALL_BURN_SECONDS);
        }
      });
      // Block effects: the first fire where it hit (in front of the hit face), more at random spots, snow and ice melt.
      blockEffects("fireball blocks", () => {
        const first = block ? block.block.offset(FACE_STEP[block.face]) : undefined;
        fireBlocks(dimension, at, FIREBALL_FIRE_RADIUS, FIREBALL_FIRES, FIREBALL_MELT_MAX, true, first);
      });
    },
  },
};
