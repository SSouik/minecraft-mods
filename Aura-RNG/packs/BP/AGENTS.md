# Aura-RNG/packs/BP

**What:** Behavior pack. `manifest.json` (data + script module, `@minecraft/server` 2.12.0, depends on the RP), `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `items/` | 45 items: nine power items (`elem:<element>_power`: fire, ice, wind, poison, lightning, water, earth, nature, light), nine capes (`elem:<element>_cape`, helmet slot) and nine each of `elem:<element>_chestplate`, `_pants`, `_boots` (armour added 2026-12-20; earth, nature, light 2026-12-21) |
| `entities/` | Power projectiles (`elem:fireball`, `ice_ball`, `wind_ball`, `poison_ball`, `water_ball`, `nature_ball`; lightning, earth and light have none) |
| `item_catalog/` | Creative inventory groups **Capes** (`elem:capes`), **Aura Chestplates**, **Aura Pants**, **Aura Boots** |
| `blocks/` | Temporary blocks of the world setting `blockeffects` (2026-12-21): `elem:slime_puddle` (Poison), `elem:earth_pillar` (Earth), `elem:light_spot` (Light, invisible, gives light) |
| `loot_tables/` | `blocks/slime_puddle.json`, `earth_pillar.json`, `light_spot.json`: empty, so they drop nothing |
| `recipes/` | 45 crafting recipes (nine powers, nine capes, nine each of chestplate, pants, boots) |

`scripts/main.js` is added by deploy from `../../build/`.

## Related

- `../../src/` — the script
