# Aura-RNG/packs/RP/textures

**What:** `item_texture.json` (atlas `atlas.items`, prefix `elem_`: `elem_<element>_power` -> `textures/items/<element>_power` and `elem_<element>_cape` -> `textures/items/<element>_cape`, `elem_<element>_chestplate` / `_pants` / `_boots` likewise, for fire, ice, wind, poison, lightning, water), `items/` (icons) and `models/armor/` (worn cape, armour and eye textures, added 2026-12-20).

## How to use

- New icon: add an `elem_<name>` entry here and the PNG in `items/` (drawn by `../../../art/make-textures.mjs`). The item's `minecraft:icon` uses the entry name.
