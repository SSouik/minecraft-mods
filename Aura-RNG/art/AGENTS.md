# Aura-RNG/art

**What:** A Node texture generator (no dependencies) that draws the add-on's PNGs and generated geometries as pixel art and writes them in place. Split per element on 2026-12-21 (output byte-identical to before).
**Why:** Reproducible, easy to recolour; no image editor or Pillow needed. One art file per element so new elements can be drawn in parallel.

## Files

| File | What |
|---|---|
| `make-textures.mjs` | The script to run. `ELEMENT_IDS` (the element list, in order), loads `elements/<id>.mjs` for each, writes every per-element file, the shared cape and eye geometries, both pack icons (`FLAME` + `HAND_GRID` art in fire colours, `powerIcon`) and `../aura_preview.png` (`orb`, the stream) |
| `lib.mjs` | Paths (`ADDON`, `RP`, `BP`), `Img`, `savePng`, `saveJson`, `fromGrid`, `speck`, `smallIcon` (the small centred power icon from a digit grid; `outline: true` adds colour 0 around the shape) |
| `gear.mjs` | Drawers for any element: cape (`CAPE_CUBES`, `capeGeometry`, `capeTexture`, `CAPE_ICON`, `capeIcon`), eyes (`EYE_CUBES`, `eyesGeometry`, `eyesTexture`), armour (`SHIELD`, `armorLayer1`, `armorLayer2`, `CHEST_ICON` / `PANTS_ICON` / `BOOTS_ICON` in `ARMOR_ICON_GRIDS`, `armorIcon`) |
| `elements/<id>.mjs` | One spec per element: colours, power icon, cape colours and pattern, icon hem/badge, chest emblem, eye colours (see `elements/AGENTS.md`). `poison.mjs` also writes the slime puddle texture and geometry (`extras`) |

## What it writes (per element `<id>`, plus shared files)

| Output | From |
|---|---|
| `../packs/RP/textures/items/<id>_power.png` | 16x16, the element's `powerIcon()` (fire: `SMALL_FLAME`; others: a grid through `smallIcon`; `water_power.png` is also the water ball look) |
| `../packs/RP/textures/items/<id>_cape.png`, `<id>_chestplate.png`, `<id>_pants.png`, `<id>_boots.png` | 16x16 icons (`capeIcon`, `armorIcon`) |
| `../packs/RP/textures/models/armor/<id>_cape.png` | 64x64 worn cape (`capeTexture`) |
| `../packs/RP/textures/models/armor/<id>_armor_1.png`, `_armor_2.png` | 64x32 armour layers (`armorLayer1`, `armorLayer2`) |
| `../packs/RP/textures/models/armor/elem_eyes_<id>.png` | 8x4 eye colours (`eyesTexture`) |
| `../packs/RP/models/entity/elem_cape.geo.json`, `elem_eyes.geo.json` | Shared geometries (`capeGeometry`, `eyesGeometry`): written here so cubes, UVs and painted faces can't drift apart |
| `../packs/RP/textures/blocks/slime_puddle.png`, `../packs/RP/models/blocks/slime_puddle.geo.json` | Poison only (`extras` in `elements/poison.mjs`) |
| `../packs/BP/pack_icon.png`, `../packs/RP/pack_icon.png` | 128x128 flame-in-a-hand art |
| `../aura_preview.png` | Icon, flame stream and fireball x4, then rows of every element's power, cape, chestplate, pants and boots icons x2 (one column per element, in list order) |

All particles and the fireball, ice ball, wind ball and poison ball use **vanilla** textures (`textures/particle/particles`, `textures/particle/pixel`, `textures/items/fireball`, `snowball`, `slimeball`, `textures/entity/wind_charge`), so they aren't drawn here.

## How to use

- `node Aura-RNG/art/make-textures.mjs` from the repo root (any folder works). It **overwrites** the files above. After a pure code change, `git status` on `../packs` and `../aura_preview.png` should show no change.
- Recolour or reshape one element: edit `elements/<id>.mjs`, run the script.
- New element: copy an element file to `elements/<id>.mjs` (set `id`), then add the id at the end of `ELEMENT_IDS` in `make-textures.mjs` (one line) and run it. Moving a cape cube: edit `CAPE_CUBES` in `gear.mjs` (the script throws if two UV faces overlap).

## Related

- `../AGENTS.md` — the add-on, "Adding an element"
- `elements/AGENTS.md` — the fields of an element spec
