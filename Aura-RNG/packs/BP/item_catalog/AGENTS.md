# Aura-RNG/packs/BP/item_catalog

**What:** `crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, `format_version` 1.26.50). Adds a collapsible **Capes** group (`elem:capes`, icon `elem:fire_cape`) to the creative inventory's Equipment tab holding the six element capes.
**Why:** The user asked on 2026-12-20 for the capes to have their own group instead of sitting with the chestplates.

## How to use

- New cape: add its id to the group's `items` and set the item's `menu_category.group` to `elem:capes`.
- The group name is the lang key `elem:capes` in `../../RP/texts/en_US.lang`. Icon must be one of our own items (a vanilla icon broke expanding: MCPE-189368).
- Same pattern as `Cooper-City/packs/BP/item_catalog/` (works in game).

## Related

- `../items/`, `../../../AGENTS.md`
