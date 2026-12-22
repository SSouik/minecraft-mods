# Cooper-City-Core/packs/BP/items

**What:** One item per block, **same identifier** as the block, with `minecraft:block_placer` (`replace_block_item: true`) so the block uses this item (2D icon from `item_texture.json`, name, creative tab `items`). Same pattern as vanilla `behavior_pack/items/icicle.json` (format 1.26.70). **Empty since 2026-12-21:** every block's files moved to its room add-on (`Cooper-City-<Room>/`, same layout and rules); newly generated blocks land here until `art/move-to-room.mjs` moves them.

## How to use

- New block: copy an item, change the id in `identifier`, `block_placer.block`, `icon` and `display_name`.

## Related

- `../blocks/`, `../../RP/textures/item_texture.json`
