# Aura-RNG/packs/BP

**What:** Behavior pack. `manifest.json` (data + script module, `@minecraft/server` 2.12.0, depends on the RP), `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `items/` | Six power items (`elem:<element>_power`: fire, ice, wind, poison, lightning, water) six capes (`elem:<element>_cape`, helmet slot) and six each of `elem:<element>_chestplate`, `_pants`, `_boots` (added 2026-12-20) |
| `entities/` | Power projectiles (`elem:fireball`, `ice_ball`, `wind_ball`, `poison_ball`, `water_ball`; lightning has none) |
| `item_catalog/` | Creative inventory groups **Capes** (`elem:capes`), **Aura Chestplates**, **Aura Pants**, **Aura Boots** |
| `blocks/` | `elem:slime_puddle`, the puddle Poison Power leaves with the world setting `blockeffects` (added 2026-12-21) |
| `loot_tables/` | `blocks/slime_puddle.json`: empty, so a puddle drops nothing |
| `recipes/` | 30 crafting recipes (six powers, six capes, six each of chestplate, pants, boots) |

`scripts/main.js` is added by deploy from `../../build/`.

## Related

- `../../src/` — the script
