import { EquipmentSlot, Player, system } from "@minecraft/server";
import { elementOfItemId } from "./items.js";
import type { Element } from "./types.js";

// ===== No fall damage (shared by every element with `noFallDamage` or `fallSafe`: wind, void) =====
// main.ts subscribes world.beforeEvents.entityHurt (cause fall, players only) once and cancels the damage when
// fallSafe(player) says so. Before-events run in read-only mode: everything here only reads.

/** Element each player was last seen holding by the half-second holder loop, and when (backup if the hand can't be read). */
const lastHeld = new Map<string, { element: string; tick: number }>();
/** How old the backup may be (the holder loop runs every 10 ticks). */
const HELD_BACKUP_TICKS = 15;

/** Called by the holder loop in main.ts every half second. */
export function noteHeld(player: Player, elementId: string | undefined): void {
  if (elementId) lastHeld.set(player.id, { element: elementId, tick: system.currentTick });
  else lastHeld.delete(player.id);
}

export function forgetHeld(playerId: string): void {
  lastHeld.delete(playerId);
}

/** The element the player holds now (power item or weapon); the holder loop's last sighting if the hand can't be read. */
function heldNow(player: Player): string | undefined {
  try {
    return elementOfItemId(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId);
  } catch {
    const seen = lastHeld.get(player.id);
    return seen && system.currentTick - seen.tick <= HELD_BACKUP_TICKS ? seen.element : undefined;
  }
}

/** True when any element keeps this player from fall damage right now. */
export function fallSafe(player: Player, elements: Record<string, Element>): boolean {
  const held = heldNow(player);
  if (held && elements[held]?.noFallDamage) return true;
  for (const element of Object.values(elements)) if (element.fallSafe?.(player)) return true;
  return false;
}

/** True when some element can cancel fall damage at all (else main.ts doesn't subscribe). */
export const anyFallRule = (elements: Record<string, Element>): boolean => Object.values(elements).some((e) => e.noFallDamage || e.fallSafe);
