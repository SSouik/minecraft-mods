# Aura-RNG/packs/BP/item_catalog

**What:** `crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, `format_version` 1.26.50). Adds a collapsible **Capes** group (`elem:capes`, icon `elem:fire_cape`) to the creative inventory's Equipment tab holding the six element capes (worn in the helmet slot since 2026-12-20), and three more groups for the armour (added 2026-12-20): **Aura Chestplates** (`elem:chestplates`), **Aura Pants** (`elem:pants`), **Aura Boots** (`elem:boots`), icon = the fire piece of each.
**Why:** The user asked on 2026-12-20 for the capes to have their own group instead of sitting with the chestplates.

## How to use

- New cape or armour piece: add its id to the group's `items` and set the item's `menu_category.group` to the group name.
- The armour groups are not tested in game yet (the Capes group works).
- Each group name is a lang key (`elem:capes`, `elem:chestplates`, `elem:pants`, `elem:boots`) in `../../RP/texts/en_US.lang`. Icon must be one of our own items (a vanilla icon broke expanding: MCPE-189368).
- Same pattern as `Cooper-City/packs/BP/item_catalog/` (works in game).

## Related

- `../items/`, `../../../AGENTS.md`
