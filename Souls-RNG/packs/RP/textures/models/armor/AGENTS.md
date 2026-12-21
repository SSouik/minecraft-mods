# Souls-RNG/packs/RP/textures/models/armor

**What:** `<element>_cape.png` for fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul: 64x64 textures for `geometry.elem_cape`. **Generated** by `../../../../../art/make-textures.mjs` (`capeTexture` in `art/gear.mjs`; colours `cape` and pattern `capePattern` in each `art/elements/<element>.mjs`); hand edits get overwritten. Work in game.

Also (added 2026-12-20, generated, work in game 2026-12-21):
- `<element>_armor_1.png` / `<element>_armor_2.png`: 64x32 classic armour layout (`armorLayer1` / `armorLayer2`). Layer 1: chestplate on the body (16,16 8x12x4: front shield emblem `SHIELD` + the element's `emblem` rows 1-7, belt rows 9-10 with buckle, side stripes, cape pattern on the back) and arms (40,16 4x12x4: sleeves, shoulder trim, gloves rows 9-11 with a bright cuff row 8, stripe outside), boots on the legs (0,16: bottom 6 rows: cuff, studs, toe shine, dark sole; sole face). Layer 2: waist (body rows 7-11) and legs (full height: the cape pattern wrapped around, side stripe). Head (0,0) is empty: the hood is the head piece.
- `elem_eyes_<element>.png`: 8x4, the eye colours (`eyes` in each `art/elements/<element>.mjs`) for `geometry.elem_eyes`.

## UV map of the cape textures (box UV)

Box at (u,v) size (w,h,d): top (u+d, v), bottom (u+d+w, v), -x side (u, v+d), front/-z (u+d, v+d), +x side (u+d+w, v+d), back/+z (u+2d+w, v+d). The generator throws an error if two faces overlap.

| Cube | UV | Size | Painted |
|---|---|---|---|
| cape | 0,0 | 10x16x1 | back (+z, the outside): element pattern; front (-z, against your back): dark lining; edges: trim |
| hood_top | 0,18 | 11x1x11 | top: cloth with a trim stripe; underside: lining; front edge: trim |
| hood_back | 0,31 | 9x9x1 | outside: cloth, trim on the bottom row; inside: lining |
| hood_side_r (-x) | 22,31 | 1x9x11 | both sides: cloth with a trim column next to the face and along the bottom |
| hood_side_l (+x) | 40,0 | 1x9x11 | same |
| hood_rim | 24,0 | 9x1x1 | trim |

Patterns (outside of the cape, 10x16): fire = flames rising from the hem + sparks; ice = icicles hanging from the top, an ice crystal in the middle and a jagged ice hem (2026-12-21; was frost and a snowflake); wind = three grey gusts with white edges and a curl; poison = bubbles + purple hem with drips; lightning = navy with the Lightning Power bolt + gold zig-zag hem; water = rows of waves; earth = brown with grey rock strata, pebbles and a pebbled hem; nature = leafy green with a climbing vine, leaves and pink flowers, leaf-point hem; light = white with a golden eight-ray sun, gold hem; shadow = black with a violet galaxy swirl and star specks, dark violet hem with a violet line; lava = dark crust with glowing orange cracks, lava dripping up from a molten hem; crystal = magenta with three faceted crystals, sparkles and a jagged crystal hem; void = starry black with teal stars, a swirling teal galaxy hem; soul = dark blue with pale soul flames rising from the hem and two little ghost souls. Chest emblems of the last five: crescent moon, volcano, cut gem, ring portal with a star, a ghost soul.

## Related

- `../../../models/entity/` — the geometry
