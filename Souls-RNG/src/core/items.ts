import { NS } from "./helpers.js";

// ===== Which items give an element's powers =====
// Every element has a power item `elem:<id>_power`; some also have a weapon (Element.weapon, e.g. `elem:fire_sword`)
// that gives exactly the same powers. Every "which element is held?" check goes through elementOfItemId, so a weapon
// works everywhere a power item does. main.ts fills the table once at load (registerElementItems(ELEMENTS)).

/** Item id -> element id, for every power item and weapon. */
const ITEM_ELEMENT = new Map<string, string>();

/** The power item of an element. */
export const powerItemId = (elementId: string): string => `${NS}:${elementId}_power`;

/** Fills the item table from the element registry. Called once by main.ts (elements can't import the registry). */
export function registerElementItems(elements: Record<string, { weapon?: string }>): void {
  for (const [id, element] of Object.entries(elements)) {
    ITEM_ELEMENT.set(powerItemId(id), id);
    if (element.weapon) ITEM_ELEMENT.set(element.weapon, id);
  }
}

/** The element an item gives (its power item or its weapon), or undefined for any other item. */
export function elementOfItemId(typeId: string | undefined): string | undefined {
  return typeId === undefined ? undefined : ITEM_ELEMENT.get(typeId);
}
