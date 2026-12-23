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

## Icicle Spear held model: `elem_ice_spear.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_ice_spear` (format 1.16.0, texture 64x32 `textures/models/elem_ice_spear`), used by `../../attachables/ice_spear.json`. **Generated** by `art/elements/ice.mjs` (`SPEAR_MODEL_CUBES`, `SPEAR_CROSSBAR`, `spearModelLayout`, `spearModelGeometry`). One bone `weapon` in vanilla `geometry.trident`'s frame: pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)` (follows the holding hand), shaft along +y. Per-face UV cubes (all centred on x = z = 0): butt tip 0.5 px y -7..-6, butt 1 px y -6..-4, butt cap 1.5 px y -4..-2, shaft 1x24x1 y -2..22, grip 1.5 px y 2..10 (where the hand holds, as on the trident), crossbar 4x1x1.5 and 1.5x1x4 at y 21, head 2.5 / 2 / 1.5 / 1 / 0.5 px, 2 px each, y 22..32. 39 px long (~2.4 blocks). The bone name `weapon` is what the shared hold animations (`../../animations/elem_weapon.animation.json`) move: keep it for every long weapon.


## Wind Glaive held model: `elem_wind_glaive.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_wind_glaive` (format 1.16.0, texture 64x64 `textures/models/elem_wind_glaive`), used by `../../attachables/wind_glaive.json`. **Generated** by `art/elements/wind.mjs` (`GLAIVE_ROUND`, `GLAIVE_BLADE`, `GLAIVE_RIBBONS`, `glaiveLayout`, `glaiveGeometry`): one bone `weapon` in the trident frame (pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)`), pointed butt y -7, staff y -4..22, grip y 2..10, collar y 21..24, a flat crescent blade of 1 px rows y 21..35, two flat ribbons y 14..21; 43 px. Edit the generator, not this file.

## Tide Trident held model: `elem_water_trident.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_water_trident` (format 1.16.0, texture 128x32 `textures/models/elem_water_trident`), used by `../../attachables/water_trident.json`. **Generated** by `art/elements/water.mjs` (`TRIDENT_ROUND`, `TRIDENT_HEAD`, `tridentLayout`, `tridentGeometry`): one bone `weapon` in the trident frame (pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)`), gold butt tip y -7, lapis butt and gold ring y -6..-3, deep blue shaft y -3..19 with aqua wraps, a 1.5 px wrapped grip y 2..10 between two gold rings (y 1 and 10), a lapis collar y 19..21, then the flat head (1 px thick; each pixel row of `TRIDENT_HEAD` merged into runs) y 21..35: a gold-and-lapis crossbar 17 px wide whose ends curl up and back like waves with foam crests, three aqua prongs (the middle one longest, foam tips); 43 px. Symmetric, so no `turn` bone. Edit the generator, not this file.

## Thrown Tide Trident: `elem_water_trident_thrown.geo.json` (2026-12-23, not yet tested in game)

`geometry.elem_water_trident_thrown` for the entity `elem:thrown_trident`, **generated** by `../../../../art/elements/water.mjs` (`tridentThrownGeometry`) from the held model's cubes: turned so the prongs point to -z (the front, like the icicle), centred, shaft 2 px up, no binding, one bone `trident` (pivot 0, 2, 0) that `animation.elem.thrown_trident.fly` turns. Faces move with the turn (up -> north, down -> south, north -> down, south -> up).

## Empty: `elem_empty.geo.json` (2026-12-23)

`geometry.elem_empty`: one bone, no cubes. For entities that must exist but show nothing (Soul's wolf bodies).

## Sun Lance held model: `elem_light_lance.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_light_lance` (format 1.16.0, texture 128x64 `textures/models/elem_light_lance`), used by `../../attachables/light_lance.json`. **Generated** by `art/elements/light.mjs` (`LANCE_ROUND`, `sunSprite`, `lanceLayout`, `lanceGeometry`): one bone `weapon` in the trident frame (pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)`), pointed butt y -7, shaft y -3.5..20.5, grip y 2..10, collar y 16, a 13 px sun disc centred at y 21.5 made of flat 0.5-thick plates (one per pixel run per row) in two crossed planes, a leaf-shaped head y 24..36; 43 px, symmetric (no `turn` bone). Edit the generator, not this file.

## Shadow Scythe held model: `elem_shadow_scythe.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_shadow_scythe` (format 1.16.0, texture 64x64 `textures/models/elem_shadow_scythe`), used by `../../attachables/shadow_scythe.json`. **Generated** by `art/elements/shadow.mjs` (`SCYTHE_ROUND`, `SCYTHE_BLADE`, `SCYTHE_WISPS`, `scytheLayout`, `scytheGeometry`): bone `weapon` in the trident frame (pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)`, no cubes) and its child `turn` (same pivot) holding every cube: pointed butt y -8, staff y -5..26, grip y 2..10, band y 15..17, collar y 25..31, a flat blade of 1 px columns x 0..19 (y 20..33, out sideways toward +x, tip hooking down), six flat wisp bits; 39 px tall. Edit the generator, not this file.

## Soul Staff held model: `elem_soul_staff.geo.json` (2026-12-21, not yet tested in game)

`geometry.elem_soul_staff` (format 1.16.0, texture 64x128 `textures/models/elem_soul_staff`), used by `../../attachables/soul_staff.json`. **Generated** by `art/elements/soul.mjs` (`STAFF_ROUND`, `STAFF_PRONG`, `FLAME_*`, `staffLayout`, `staffGeometry`): one bone `weapon` in the trident frame (pivot 0, 24, 0, `binding` `q.item_slot_to_bone_name(c.item_slot)`), bone butt y -7..-4, dark wood staff y -4..24, wrapped grip y 2..10, three bands, bone collar and cup y 21..24, a claw of four prongs (cubes with `rotation` [0, 45/135/225/315, 0] and `pivot` on the staff's axis) curling in up to y 32, and a flame of two crossed zero-thickness planes y 24..34 with only their two big faces in the UV (cut-out alpha). 41 px. Edit the generator, not this file.

## Related

- `../../textures/models/armor/` — the textures (UV map there)
- `../../animations/` — swings `elem_cape`
