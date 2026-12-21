# Aura-RNG/art

**What:** `make-textures.mjs`, a Node script (no dependencies) that draws the add-on's PNGs as pixel art and writes them in place.
**Why:** Reproducible, easy to recolour; no image editor or Pillow needed.

## What it writes

| Output | Size |
|---|---|
| `../packs/RP/textures/items/fire_power.png` | 16x16: a small flame (`smallFlameIcon`), so you look like you hold a flame |
| `../packs/RP/textures/items/{ice,wind,poison,lightning,water}_power.png` | 16x16: small snowflake, whirlwind, green bubbles, lightning bolt, water drop (`SMALL_ICONS` + `smallIcon`, same style; `water_power.png` is also the water ball look) |
| `../packs/BP/pack_icon.png`, `../packs/RP/pack_icon.png` | 128x128: the big flame-in-a-hand art (`powerIcon`) |
| `../packs/RP/textures/items/<element>_cape.png` | 16x16 cape icons (`CAPE_ICON`, `capeIcon`), added 2026-12-20 |
| `../packs/RP/textures/models/armor/<element>_cape.png` | 64x64 worn cape textures (`CAPE_COLOURS`, `CAPE_PATTERNS`, `capeTexture`) |
| `../packs/RP/models/entity/elem_cape.geo.json` | The cape geometry (`CAPE_CUBES`, `capeGeometry`): written here so cubes, UVs and painted faces can't drift apart |
| `../packs/RP/textures/items/<element>_{chestplate,pants,boots}.png` | 16x16 armour icons (`CHEST_ICON`, `PANTS_ICON`, `BOOTS_ICON`, `armorIcon`), added 2026-12-20 |
| `../packs/RP/textures/models/armor/<element>_armor_1.png`, `_armor_2.png` | 64x32 armour layers (`armorLayer1`, `armorLayer2`; chest emblem `SHIELD` + `EMBLEMS`) |
| `../packs/RP/textures/models/armor/elem_eyes_<element>.png` | 8x4 eye colours (`EYE_COLOURS`, `eyesTexture`) |
| `../packs/RP/models/entity/elem_eyes.geo.json` | The eyes geometry (`EYE_CUBES`, `eyesGeometry`) |
| `../packs/RP/textures/blocks/slime_puddle.png` | 16x16 see-through green splat (`PUDDLE_*` colours with alpha, `slimePuddleTexture`), added 2026-12-21 |
| `../packs/RP/models/blocks/slime_puddle.geo.json` | The puddle geometry (`slimePuddleGeometry`): one 16x1x16 cube, top face only |
| `../aura_preview.png` | Icon, flame stream and fireball x4, then rows of the six power, cape, chestplate, pants and boots icons x2 |

All particles and the fireball, ice ball, wind ball and poison ball use **vanilla** textures (`textures/particle/particles`, `textures/particle/pixel`, `textures/items/fireball`, `snowball`, `slimeball`, `textures/entity/wind_charge`), so they aren't drawn here.

## How to use

- `node Aura-RNG/art/make-textures.mjs` from the repo root (any folder works). It **overwrites** the PNGs above.
- Colours: `ELEMENTS` (outline -> core per element), hand colours. Shapes: `FLAME`, `SMALL_FLAME`, `SMALL_ICONS` (digits 0-4 = colour index; `outline: true` adds colour 0 around the shape) and `HAND_GRID`.
- Capes: colours per element in `CAPE_COLOURS` (base, shade, lining, trim, hi, hi2; most taken from `ELEMENTS`), the cape's outside in `CAPE_PATTERNS` (a function per element, 10x16, `null` = plain cloth), icon hem/badge in `CAPE_ICON_EXTRA`. Moving a cube: edit `CAPE_CUBES` (the script throws if two UV faces overlap).
- Armour: suit colours are the cape's `CAPE_COLOURS`; the pants and the chestplate's back reuse `CAPE_PATTERNS`. Eyes: `EYE_COLOURS` ([element pixel, lighter pixel]).
- New element: add its colours to `ELEMENTS` and a grid to `SMALL_ICONS`; it is saved as `<id>_power.png` and added to the preview row.

## Related

- `../AGENTS.md` — the add-on
