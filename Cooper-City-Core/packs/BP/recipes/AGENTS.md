# Cooper-City-Core/packs/BP/recipes

**What:** Shaped crafting-table recipes (format 1.20.10, `unlock: { "context": "AlwaysUnlocked" }`), one per block. Ingredients are vanilla items checked against `node_modules/@minecraft/vanilla-data`; planks use the tag `minecraft:planks`. **Empty since 2026-12-21:** every block's files moved to its room add-on (`Cooper-City-<Room>/`, same layout and rules); newly generated blocks land here until `art/move-to-room.mjs` moves them.

## How to use

- The result item id is the block id. Recipe list with patterns: `../../../AGENTS.md`.

## Related

- `../items/`
