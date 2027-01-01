// Emberwood: Adventure mode in the Hushwood. Everyone plays in Adventure (set on joining, respawning and at
// the start), so the map stays the map: an axe breaks logs and leaves, a pickaxe coal ore and stone, and
// only camp things go down (beds, chests, torches, crafting table, furnace, saplings, seeds). Items made or
// picked up have no such permission, so the stamper writes it on known items in every inventory about once
// a second. Start and respawn kits (dying loses everything). The rules are in config.ts (STAMPS, kits).
import { GameMode, ItemStack, world, type ContainerSlot, type EntityInventoryComponent, type Player } from "@minecraft/server";
import { HUSHWOOD_FOG, RESPAWN_KIT, START_KIT, STAMPS } from "./config.js";
import { isEmberwoodWorld } from "./map.js";
import { camp } from "./state.js";

declare const console: { warn(message: string): void };

const KIT_PROPERTY = "ember:kit";

function stampFor(typeId: string) {
  return STAMPS.find((s) => s.items.test(typeId));
}

/** Write the Adventure permissions on one item (only ones that have none yet). Returns true when it changed. */
export function stampItem(item: ItemStack | ContainerSlot): boolean {
  const rule = stampFor(item.typeId);
  if (!rule) return false;
  let changed = false;
  if (rule.canDestroy && item.getCanDestroy().length === 0) {
    item.setCanDestroy(rule.canDestroy);
    changed = true;
  }
  if (rule.canPlaceOn && item.getCanPlaceOn().length === 0) {
    item.setCanPlaceOn(rule.canPlaceOn);
    changed = true;
  }
  return changed;
}

function inventory(player: Player) {
  return (player.getComponent("minecraft:inventory") as EntityInventoryComponent | undefined)?.container;
}

/** The stamper: every known item in the player's inventory gets its permissions. */
export function stampInventory(player: Player): number {
  const c = inventory(player);
  if (!c) return 0;
  let n = 0;
  for (let i = 0; i < c.size; i++) {
    const slot = c.getSlot(i);
    if (!slot.hasItem()) continue;
    try {
      if (stampItem(slot)) n++;
    } catch (error) {
      console.warn(`[Emberwood] stamp ${slot.typeId}: ${String((error as { message?: string })?.message ?? error)}`);
    }
  }
  return n;
}

export function stampEveryone(): void {
  if (!isEmberwoodWorld()) return;
  for (const p of world.getAllPlayers()) stampInventory(p);
}

/** Adventure, the fog: every player in the Hushwood. */
export function keepAdventure(player: Player): void {
  if (!isEmberwoodWorld()) return;
  if (player.getGameMode() !== GameMode.Adventure) player.setGameMode(GameMode.Adventure);
  // Fog: drop the one pushed last time (fails when there is none), then push it once.
  for (const command of [`fog @s remove hushwood`, `fog @s push ${HUSHWOOD_FOG} hushwood`])
    try {
      player.runCommand(command);
    } catch {
      // nothing to remove, or no fog file: fine
    }
}

function give(player: Player, kit: [string, number][]): void {
  const c = inventory(player);
  for (const [id, n] of kit) {
    const stack = new ItemStack(id, n);
    stampItem(stack);
    const rest = c?.addItem(stack);
    if (rest) player.dimension.spawnItem(rest, player.location);
  }
}

/** The start kit, once a game per player (a player who joins later gets it then). */
export function giveStartKit(player: Player): void {
  if (!isEmberwoodWorld() || !camp.started) return;
  if (player.getDynamicProperty(KIT_PROPERTY) === camp.game) return;
  player.setDynamicProperty(KIT_PROPERTY, camp.game ?? 0);
  give(player, START_KIT);
}

/** After dying: a new axe, pickaxe and torches (everything else stayed where you fell). */
export function giveRespawnKit(player: Player): void {
  if (!isEmberwoodWorld() || !camp.started) return;
  give(player, RESPAWN_KIT);
}
