# Elemental-Powers/art

**What:** `make-textures.mjs`, a Node script (no dependencies) that draws the add-on's PNGs as pixel art and writes them in place.
**Why:** Reproducible, easy to recolour; no image editor or Pillow needed.

## What it writes

| Output | Size |
|---|---|
| `../packs/RP/textures/items/fire_power.png` | 16x16: a small flame (`smallFlameIcon`), so you look like you hold a flame |
| `../packs/BP/pack_icon.png`, `../packs/RP/pack_icon.png` | 128x128: the big flame-in-a-hand art (`powerIcon`) |
| `../elemental_preview.png` | Icon, flame stream and fireball x4 |

The flame stream, smoke and fireball use **vanilla** textures (`textures/particle/particles`, `textures/items/fireball`), so they aren't drawn here.

## How to use

- `node Elemental-Powers/art/make-textures.mjs` from the repo root (any folder works). It **overwrites** the PNGs above.
- Colours: `ELEMENTS` (outline -> core per element), hand colours. Shapes: `FLAME` (digits 0-4 = colour index) and `HAND_GRID`.
- New element: add its colours to `ELEMENTS` and save `smallFlameIcon(ELEMENTS.<id>)` as `<id>_power.png`.

## Related

- `../AGENTS.md` — the add-on
