// Emberwood: the map is finite, so fuel grows back. Coal ore a player mines comes back at dawn, and a wild
// tree cut down to its stump gets a sapling on the stump at dawn (the Lumberjack's tree farm plants by itself).
// Spots that aren't loaded at dawn wait for the next one.
import { world, type Block, type BlockPermutation, type Dimension } from "@minecraft/server";
import { REGROW_MAX, REGROW_ORE, SAPLING_FOR_LOG, STUMP_GROUND } from "./config.js";
import { camp, regrow, saveRegrow, setRegrow } from "./state.js";

/** A player broke a block: remember coal ore, and the bottom log of a tree (the stump). */
export function onBlockBroken(block: Block, broken: BlockPermutation): void {
  if (!camp.started) return;
  const typeId = broken.type.id;
  let id: string | undefined;
  if (REGROW_ORE.includes(typeId)) id = typeId;
  else if (SAPLING_FOR_LOG[typeId]) {
    const below = block.below();
    if (below && STUMP_GROUND.includes(below.typeId)) id = SAPLING_FOR_LOG[typeId];
  }
  if (!id) return;
  const { x, y, z } = block.location;
  if (regrow.some((r) => r.x === x && r.y === y && r.z === z)) return;
  regrow.push({ x, y, z, id });
  if (regrow.length > REGROW_MAX) regrow.splice(0, regrow.length - REGROW_MAX);
  saveRegrow();
}

/** Dawn: every remembered spot that is still empty grows back. Returns how many did. */
export function regrowAtDawn(dim: Dimension = world.getDimension("minecraft:overworld")): number {
  let grown = 0;
  const waiting = regrow.filter((r) => {
    let block: Block | undefined;
    try {
      block = dim.getBlock(r);
    } catch {
      block = undefined;
    }
    if (!block) return true; // not loaded: next dawn
    if (!block.isAir) return false; // something is there now: forget it
    if (r.id.endsWith("_sapling") && !STUMP_GROUND.includes(block.below()?.typeId ?? "")) return false;
    block.setType(r.id);
    grown++;
    return false;
  });
  setRegrow(waiting);
  return grown;
}
