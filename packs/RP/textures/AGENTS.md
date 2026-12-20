# Starter-Addon/packs/RP/textures

**What:** Texture files and the atlas mapping that gives each a short name.

## Contents

| Path | What |
|---|---|
| `item_texture.json` | Short name -> path: `leap_wand` -> `textures/items/leap_wand` (no `.png`) |
| `items/` | Item PNGs |

## How to use

- New item texture: add the PNG in `items/`, add an entry to `item_texture.json`, use the short name in the item's `minecraft:icon`.
- Blocks would use `terrain_texture.json` and a `blocks/` folder (not used yet).

## Related

- `../../BP/items/` — items that reference these short names
