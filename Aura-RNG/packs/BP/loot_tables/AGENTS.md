# Aura-RNG/packs/BP/loot_tables

**What:** Loot tables. `blocks/slime_puddle.json`, `blocks/earth_pillar.json`, `blocks/light_spot.json` (each `{ "pools": [] }`): the temporary element blocks drop nothing (added 2026-12-21).
**Why:** A custom block without `minecraft:loot` drops itself as an item; puddles, pillars and light spots must not become items in survival.

## Related

- `../blocks/` — the blocks that use them
