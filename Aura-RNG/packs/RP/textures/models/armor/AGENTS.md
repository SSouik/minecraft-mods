# Aura-RNG/packs/RP/textures/models/armor

**What:** `<element>_cape.png` for fire, ice, wind, poison, lightning, water: 64x64 textures for `geometry.elem_cape`. **Generated** by `../../../../../art/make-textures.mjs` (`CAPE_COLOURS`, `CAPE_PATTERNS`, `capeTexture`); hand edits get overwritten. **Not seen in game yet.**

## UV map (box UV)

Box at (u,v) size (w,h,d): top (u+d, v), bottom (u+d+w, v), -x side (u, v+d), front/-z (u+d, v+d), +x side (u+d+w, v+d), back/+z (u+2d+w, v+d). The generator throws an error if two faces overlap.

| Cube | UV | Size | Painted |
|---|---|---|---|
| cape | 0,0 | 10x16x1 | back (+z, the outside): element pattern; front (-z, against your back): dark lining; edges: trim |
| hood_top | 0,18 | 11x1x11 | top: cloth with a trim stripe; underside: lining; front edge: trim |
| hood_back | 0,31 | 9x9x1 | outside: cloth, trim on the bottom row; inside: lining |
| hood_side_r (-x) | 22,31 | 1x9x11 | both sides: cloth with a trim column next to the face and along the bottom |
| hood_side_l (+x) | 40,0 | 1x9x11 | same |
| hood_rim | 24,0 | 9x1x1 | trim |

Patterns (outside of the cape, 10x16): fire = flames rising from the hem + sparks; ice = frost top and bottom + the Ice Power snowflake; wind = three grey gusts with white edges and a curl; poison = bubbles + purple hem with drips; lightning = navy with the Lightning Power bolt + gold zig-zag hem; water = rows of waves.

## Related

- `../../../models/entity/` — the geometry
