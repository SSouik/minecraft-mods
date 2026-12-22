# Cooper-City-Core/packs/BP/item_catalog

**What:** `crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, `format_version` 1.26.50; schema `vendor/bedrock-samples/metadata/json_schemas/server/crafting_catalog/`). Adds collapsible groups to the creative inventory's Items tab: `furn:tvs` (12 TVs), `furn:couches` (16 couches), `furn:armchairs` (16 arm chairs) `furn:cabinets` (8 bathroom + 8 wall + 8 mirror cabinets), `furn:dining` (18), `furn:lights` (12), `furn:fridges` (7), `furn:showers` (9), `furn:sinks` (14), `furn:toilets` (7), `furn:bathtubs` (6), `furn:stoves` (15), `furn:kitchen` (14), `furn:garbage_cans` (11), `furn:bar_stools` (11), `furn:small_appliances` (21), `furn:counter_decor` (13), `furn:utensils` (9), `furn:bath_accessories` (12), `furn:towels` (13), `furn:plants` (12), `furn:spa` (6), `furn:gaming_pcs` (12), `furn:consoles` (16), `furn:phones_tablets` (12), `furn:gaming_accessories` (15), `furn:coffee_tables` (16), `furn:lamps` (20), `furn:trees` (6, "Indoor Trees"), `furn:flowers` (16), `furn:pillows_blankets` (28), `furn:beds` (19), `furn:bedroom` (16, "Nightstands and Dressers"), `furn:closets` (11, "Wardrobes and Clothes Racks"), `furn:fireplaces` (8), `furn:masonry` (9, "Bricks and Roofs"), `furn:windows` (12), `furn:doors` (5, "Front Doors"), `furn:kitchen_<white_marble/black_marble/bamboo/white/black>` (8 each).
**Why:** 32 colour variants are too many loose icons; the groups fold them like vanilla wool.

## How to use

- New couch/chair colour: add its id to the group's `items`. New group: add a `group_identifier` (`name` = a namespaced lang key, `icon` = one of our own items) and its name to `../../RP/texts/en_US.lang`.
- Items in a group also set `menu_category.group` to the same name.
- Untested in game (2026-12-20). Known bug: a vanilla item as group icon broke expanding (MCPE-189368), so icons are our own items.

## Related

- `../items/`, `../../../AGENTS.md`
