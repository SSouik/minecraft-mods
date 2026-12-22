# Cooper-City-Core/packs/BP/item_catalog

**What:** Empty since 2026-12-21: every creative group moved to its room add-on (each room has its own `crafting_item_catalog.json`, `minecraft:crafting_items_catalog`, format 1.26.50; schema `vendor/bedrock-samples/metadata/json_schemas/server/crafting_catalog/`). A one-off generator that writes a new group into Core puts a catalog back here until `../../../art/move-to-room.mjs` moves the group to its room (an emptied catalog is deleted).
**Why:** The groups fold colour variants like vanilla wool; they live with the blocks they list.

## How to use

- New group: a `group_identifier` (`name` = a namespaced lang key, `icon` = one of our own items) and its name in the room's `RP/texts/en_US.lang`; items in a group also set `menu_category.group` to the same name.
- Known bug: a vanilla item as group icon broke expanding (MCPE-189368), so icons are our own items.

## Related

- `../../../AGENTS.md` ("Rooms")
