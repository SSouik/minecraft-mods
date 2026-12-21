# Aura-RNG/packs/RP/models/entity

**What:** `elem_cape.geo.json`: `geometry.elem_cape` (format 1.12.0, texture 64x64), shared by all six cape attachables. **Generated** by `../../../../art/make-textures.mjs` (`CAPE_CUBES`, `capeGeometry`) together with the textures, so the UVs always match; hand edits get overwritten. **Not tested in game yet.**

## Bones

| Bone | Parent | Pivot | Cubes |
|---|---|---|---|
| `body` | - | 0, 24, 0 | none: same name as the player's body bone, so it follows the body |
| `elem_cape` | `body` | 0, 24, 2.5 (top edge of the cape) | cape: origin -5, 8, 2.5, size 10x16x1 (just behind the back; the skin's jacket layer ends at z 2.25) |
| `head` | `body` | 0, 24, 0 | none: follows the player's head |
| `elem_hood` | `head` | 0, 24, 0 | top 11x1x11, back 9x9x1, two sides 1x9x11, forehead rim 9x1x1: a box 1.5 px bigger than the head on every side (outside a helmet's 1 px), open at the front |

Our own bone names (`elem_cape`, `elem_hood`) on purpose: the player already has a bone called `cape` (vanilla capes); reusing it could pull in the vanilla cape animation.

## Related

- `../../textures/models/armor/` — the textures (UV map there)
- `../../animations/` — swings `elem_cape`
