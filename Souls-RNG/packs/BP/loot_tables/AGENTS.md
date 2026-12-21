# Souls-RNG/packs/BP/loot_tables

**What:** Loot tables. `blocks/slime_puddle.json`, `blocks/earth_pillar.json`, `blocks/light_spot.json`, `blocks/magma_pool.json`, `blocks/crystal_cage.json`, `blocks/warp_pad.json` (each `{ "pools": [] }`): the temporary element blocks drop nothing (added 2026-12-21).
**Why:** A custom block without `minecraft:loot` drops itself as an item; puddles, pillars, light spots, magma pools, crystal cages and warp pads must not become items in survival.

## Related

- `../blocks/` — the blocks that use them
