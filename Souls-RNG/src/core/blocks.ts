import type { Block, Dimension, Vector3 } from "@minecraft/server";
import { NS, safe } from "./helpers.js";
import { on } from "./settings.js";

// ===== block effects (only with the rule "blockeffects", always on) =====
// Each element only ever replaces air or the exact blocks listed (here or in its own file), and changes at most a few blocks per hit.
// Shared here: what counts as ground, plants and fire, the block scan, and changes more than one element uses.
// Element-only block changes (melting, frosting, glass, ...) live in src/elements/<id>.ts.

/** The Poison Power puddle block. Here because ground checks and the wind need to know it. */
export const SLIME_PUDDLE = `${NS}:slime_puddle`;
/** Temporary blocks of Earth and Light: nothing is put on top of them (it would float when they go). */
export const EARTH_PILLAR = `${NS}:earth_pillar`;
export const LIGHT_SPOT = `${NS}:light_spot`;
export const MAGMA_POOL = `${NS}:magma_pool`;
export const CRYSTAL_CAGE = `${NS}:crystal_cage`;
export const WARP_PAD = `${NS}:warp_pad`;
export const VOLCANO_ROCK = `${NS}:volcano_rock`;
/** The tidal wave's see-through water blocks (no collision), gone a moment after the wave passes. */
export const WAVE_WATER = `${NS}:wave_water`;
/** Ice's spikes (the special, 2026-12-23): no collision, grow and shatter by themselves. */
export const ICE_SPIKE = `${NS}:ice_spike`;
export const FIRES = new Set(["minecraft:fire", "minecraft:soul_fire"]);
/** Loose plants the wind blows away (dropped like when broken). Ids from vanilla mojang-blocks.json. */
export const LOOSE_PLANTS = new Set(
  [
    "short_grass", "tall_grass", "fern", "large_fern", "deadbush", "short_dry_grass", "tall_dry_grass", "bush", "leaf_litter",
    "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip",
    "oxeye_daisy", "cornflower", "lily_of_the_valley", "torchflower", "pink_petals", "wildflowers", "open_eyeblossom", "closed_eyeblossom",
  ].map((id) => `minecraft:${id}`),
);
/** Short plants that fire and slime may replace (burn / cover), like vanilla fire and snow do. Not the two-block-tall ones. */
export const REPLACEABLE_PLANTS = new Set([...LOOSE_PLANTS].filter((id) => id !== "minecraft:tall_grass" && id !== "minecraft:large_fern" && id !== "minecraft:tall_dry_grass"));
/** Thin things that are not ground: nothing is put on top of them. */
const NOT_GROUND = new Set([...FIRES, ...LOOSE_PLANTS, "minecraft:snow_layer", SLIME_PUDDLE, EARTH_PILLAR, LIGHT_SPOT, MAGMA_POOL, CRYSTAL_CAGE, WARP_PAD, VOLCANO_ROCK, WAVE_WATER, ICE_SPIKE]);

/** Blocks within `radius` of `at` (loaded chunks only): nearest first, or shuffled for a blast. */
export function blocksNear(dim: Dimension, at: Vector3, radius: number, shuffled: boolean): Block[] {
  const found: { block: Block; d: number }[] = [];
  const r = Math.ceil(radius);
  const cx = Math.floor(at.x);
  const cy = Math.floor(at.y);
  const cz = Math.floor(at.z);
  for (let dx = -r; dx <= r; dx++)
    for (let dy = -r; dy <= r; dy++)
      for (let dz = -r; dz <= r; dz++) {
        const p = { x: cx + dx, y: cy + dy, z: cz + dz };
        const d = Math.hypot(p.x + 0.5 - at.x, p.y + 0.5 - at.y, p.z + 0.5 - at.z);
        if (d > radius) continue;
        try {
          const block = dim.getBlock(p);
          if (block) found.push({ block, d: shuffled ? Math.random() : d });
        } catch {
          // Unloaded chunk or outside the world.
        }
      }
  return found.sort((a, b) => a.d - b.d).map((f) => f.block);
}

/** Runs `change` on blocks near `at` until it has changed `max` of them (change returns true when it changed one). */
export function changeBlocks(dim: Dimension, at: Vector3, radius: number, max: number, shuffled: boolean, change: (block: Block) => boolean): void {
  if (max <= 0) return;
  let changed = 0;
  for (const block of blocksNear(dim, at, radius, shuffled)) {
    let did = false;
    try {
      did = block.isValid && change(block);
    } catch (err) {
      // Block unloaded meanwhile or can't be changed: log the first of each kind to the content log.
      safe("block effect", () => {
        throw err;
      });
    }
    if (did && ++changed >= max) return;
  }
}

/** Ids containing one of these are thin or see-through things you can't stand on: nothing goes on top. */
const NOT_STANDABLE_PARTS = ["torch", "rail", "sign", "button", "lever", "ladder", "vine", "pressure_plate", "banner", "sapling", "flower", "mushroom", "coral", "kelp", "seagrass", "lantern", "chain", "cobweb", "string", "tripwire", "redstone_wire", "carpet", "snow_layer", "fire", "door", "trapdoor", "fence", "wall", "pane", "bars", "head", "skull", "candle", "pot", "bed", "slab", "stairs", "leaves"];

/**
 * The block under an open spot (air or a short plant) if it is ground you can stand on, or undefined.
 * 2026-12-21: a downward getBlockFromRay check here never matched in game, so fire and slime were never placed; now a plain id check.
 */
export function groundUnder(spot: Block): Block | undefined {
  if (!spot.isAir && !REPLACEABLE_PLANTS.has(spot.typeId)) return undefined;
  const below = spot.below();
  if (!below || below.isAir || below.isLiquid || NOT_GROUND.has(below.typeId)) return undefined;
  const id = below.typeId.replace("minecraft:", "");
  if (NOT_STANDABLE_PARTS.some((part) => id.includes(part))) return undefined;
  return below;
}

/** Fire on top of the ground, if the spot is air or a short plant (it burns away). Used by fire and lightning. */
export function lightFire(spot: Block): boolean {
  if (!groundUnder(spot)) return false;
  spot.setType("minecraft:fire");
  return true;
}

/** Puts out fire and soul fire. Used by ice and water. */
export function putOutFire(block: Block): boolean {
  if (!FIRES.has(block.typeId)) return false;
  block.setType("minecraft:air");
  return true;
}

/** Block effects of a special, only while the rule "blockeffects" is on (always, since 2026-12-22). */
export function blockEffects(label: string, fn: () => void): void {
  if (on("blockeffects")) safe(label, fn);
}
