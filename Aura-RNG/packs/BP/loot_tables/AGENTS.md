# Aura-RNG/packs/BP/loot_tables

**What:** Loot tables. `blocks/slime_puddle.json` (`{ "pools": [] }`): the slime puddle drops nothing (added 2026-12-21).
**Why:** A custom block without `minecraft:loot` drops itself as an item; puddles must not become items in survival.

## Related

- `../blocks/` — the block that uses it
