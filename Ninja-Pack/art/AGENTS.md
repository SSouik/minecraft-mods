# Ninja-Pack/art

**What:** `make-textures.mjs`, a Node script (no dependencies) that draws every PNG of the Ninja Pack as pixel art and writes them in place.
**Why:** Keeps the textures reproducible and easy to recolour: no image editor needed, and no Pillow on this PC.

## What it writes

| Output | Size |
|---|---|
| `../packs/RP/textures/items/*.png` (12 icons) | 16x16 |
| `../packs/RP/textures/models/armor/ninja_1.png`, `ninja_2.png` | 64x32, humanoid armor layout |
| `../packs/RP/textures/entity/<element>_kunai.png` | 32x32, vanilla `arrows.png` layout |
| `../packs/BP/pack_icon.png`, `../packs/RP/pack_icon.png` | 128x128 |
| `../ninja_preview.png` | All icons x4 on a dark background |

## How to use

- `node Ninja-Pack/art/make-textures.mjs` from the repo root (any folder works). It **overwrites** the PNGs above, so hand edits to them are lost.
- Colours are constants at the top (`ELEMENTS`, outfit and weapon colours). Outfit and tabi icons are character grids (`HOOD`, `GI`, `PANTS`, `TABI_ICON`); kunai and katana icons are drawn along the diagonal (`kunaiIcon`, `katanaIcon`).
- Armor regions: `faces()` turns a box (u, v, w, h, d) into its six face rectangles; see `../packs/RP/textures/models/armor/AGENTS.md`.
- Contains a tiny PNG encoder (RGBA 8-bit, filter 0, zlib, CRC32).

## Related

- `../AGENTS.md` — the add-on
