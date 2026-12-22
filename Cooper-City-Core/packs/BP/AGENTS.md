# Cooper-City-Core/packs/BP (behavior pack)

**What:** What the furniture *is* and *does*.

| Path | What |
|---|---|
| `manifest.json` | Modules `data` + `script` (`scripts/main.js`); depends on `@minecraft/server` 2.12.0 and the RP |
| `blocks/` | The custom blocks (colour, finish and style variants of most furniture; 148 in all on 2026-12-21) |
| `items/` | One item per block (same id) for the inventory icon |
| `recipes/` | One recipe per block: shaped for base pieces; variants are shapeless (base piece + planks, a dye or a metal) |
| `entities/` | `seat.json`: the invisible rideable seat |
| `item_catalog/` | `crafting_item_catalog.json`: creative-inventory groups (Couches, Arm Chairs, Cabinets) |
| `pack_icon.png` | 128x128, from `../../art/make-textures.mjs` |
| `scripts/` | **Not in git**: created at deploy from `../../build/` |

## Related

- `../RP/`, `../../src/`
