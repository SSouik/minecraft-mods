# Cooper-City/packs/BP/item_catalog

**What:** `crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, `format_version` 1.26.50; schema `vendor/bedrock-samples/metadata/json_schemas/server/crafting_catalog/`). Adds collapsible groups to the creative inventory's Items tab: `furn:tvs` (12 TVs), `furn:couches` (16 couches), `furn:armchairs` (16 arm chairs) and `furn:cabinets` (8 bathroom + 8 wall + 8 mirror cabinets).
**Why:** 32 colour variants are too many loose icons; the groups fold them like vanilla wool.

## How to use

- New couch/chair colour: add its id to the group's `items`. New group: add a `group_identifier` (`name` = a namespaced lang key, `icon` = one of our own items) and its name to `../../RP/texts/en_US.lang`.
- Items in a group also set `menu_category.group` to the same name.
- Untested in game (2026-12-20). Known bug: a vanilla item as group icon broke expanding (MCPE-189368), so icons are our own items.

## Related

- `../items/`, `../../../AGENTS.md`
