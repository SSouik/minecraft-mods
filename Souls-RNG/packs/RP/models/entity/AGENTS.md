# Souls-RNG/packs/RP/models/entity

**What:** `elem_cape.geo.json`: `geometry.elem_cape` (format 1.12.0, texture 64x64), shared by all thirteen cape attachables. **Generated** by `../../../../art/make-textures.mjs` (`CAPE_CUBES`, `capeGeometry` in `../../../../art/gear.mjs`) together with the textures, so the UVs always match; hand edits get overwritten. Works in game.

## Bones

| Bone | Parent | Pivot | Cubes |
|---|---|---|---|
| `body` | - | 0, 24, 0 | none: same name as the player's body bone, so it follows the body |
| `elem_cape` | `body` | 0, 24, 2.5 (top edge of the cape) | cape: origin -5, 8, 2.5, size 10x16x1 (just behind the back; the skin's jacket layer ends at z 2.25) |
| `head` | `body` | 0, 24, 0 | none: follows the player's head |
| `elem_hood` | `head` | 0, 24, 0 | top 11x1x11, back 9x9x1, two sides 1x9x11, forehead rim 9x1x1: a box 1.5 px bigger than the head on every side (outside a helmet's 1 px), open at the front |

Our own bone names (`elem_cape`, `elem_hood`) on purpose: the player already has a bone called `cape` (vanilla capes); reusing it could pull in the vanilla cape animation.

## Eyes: `elem_eyes.geo.json` (added 2026-12-20, works in game)

`geometry.elem_eyes` (format 1.12.0, texture 8x4), the second geometry of every cape attachable, **generated** (`EYE_CUBES`, `eyesGeometry`). Bones `body` > `head` > `elem_eyes` (pivots 0, 24, 0). Two zero-depth cubes, 2x1x0, at the usual skin eye row (y 27-28) and columns (x -3..-1 and 1..3), z -4.55 (in front of the face at -4 and the hat layer at -4.5). UV 0,0 and 0,2 (north face u 0-1, south face u 2-3).

## Icicle: `elem_icicle.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_icicle` (format 1.12.0, texture 32x32 `textures/items/ice_icicle`), Ice's projectile (`../../entity/ice_ball.entity.json`). **Generated** by `art/elements/ice.mjs` (`ICICLE_CUBES`, `icicleGeometry`). One bone `icicle` (pivot 0, 3, 0) with four box-UV cubes getting thinner toward -z: 4x4x4, 3x3x4, 2x2x4, 1x1x3, 13 px long, point at z -9.

## Related

- `../../textures/models/armor/` — the textures (UV map there)
- `../../animations/` — swings `elem_cape`
