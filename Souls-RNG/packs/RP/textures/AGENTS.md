# Souls-RNG/packs/RP/textures

**What:** `item_texture.json` (atlas `atlas.items`, prefix `elem_`: `elem_<element>_power` -> `textures/items/<element>_power` and `elem_<element>_cape` -> `textures/items/<element>_cape`, `elem_<element>_chestplate` / `_pants` / `_boots` likewise, for all fourteen elements: fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul; weapons `elem_fire_sword` -> `textures/items/fire_sword`, `elem_ice_spear` -> `textures/items/ice_spear`, `elem_wind_glaive` -> `textures/items/wind_glaive` (2026-12-21)), `items/` (icons) and `models/armor/` (worn cape, armour and eye textures, added 2026-12-20). Blocks (added 2026-12-21): `terrain_texture.json` (atlas `atlas.terrain`: `elem_slime_puddle`, `elem_earth_pillar`, `elem_light_spot`, `elem_magma_pool`, `elem_crystal_cage`, `elem_warp_pad` -> `textures/blocks/<name>`) and `blocks/`. `items/nature_ball.png`, `shadow_orb.png` and `crystal_ball.png` are used directly by the balls' client entities, not through the atlas; `items/ice_icicle.png` (32x32) is the icicle model's texture. `particle/` (2026-12-21): Ice's particle sprite sheet `elem_ice_shards.png`.

## How to use

- New icon: add an `elem_<name>` entry here and the PNG in `items/` (drawn by `../../../art/make-textures.mjs`). The item's `minecraft:icon` uses the entry name.
