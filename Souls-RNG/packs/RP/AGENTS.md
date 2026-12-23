# Souls-RNG/packs/RP

**What:** Resource pack. `manifest.json`, `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `entity/` | Client look of the eight projectiles (the ice one is a 3D icicle) |
| `particles/` | Streams, hand particles, trails, ball trails, blasts, the lightning bolt, the earth pillars, light spot motes, the black hole, the volcano and its magma bombs, crystal cages, Void's warp swirls and warp pad motes, Soul's spirit wolves (fourteen elements, 136 files) |
| `attachables/` | How the fourteen capes and the 42 armour pieces look when worn (56 files, added 2026-12-20); `ice_spear.json`: the Icicle Spear as a 3D spear in the hand (2026-12-21); `wind_glaive.json`: the Wind Glaive as a 3D glaive in the hand (2026-12-21); `water_trident.json`: the Tide Trident as a 3D trident in the hand (2026-12-21); `light_lance.json`: the Sun Lance as a 3D lance in the hand (2026-12-21); `shadow_scythe.json`: the Shadow Scythe as a 3D scythe in the hand (2026-12-21); `soul_staff.json`: the Soul Staff as a 3D staff in the hand (2026-12-21) |
| `models/` | `geometry.elem_cape` (hood + cape) and `geometry.elem_eyes` (glowing eyes), bound to the player's head and body; `geometry.elem_icicle` (Ice's projectile); `geometry.elem_ice_spear` (the Icicle Spear held in the hand); `geometry.elem_wind_glaive` (the Wind Glaive held in the hand); `geometry.elem_water_trident` (the Tide Trident held in the hand) and `geometry.elem_water_trident_thrown` (thrown, 2026-12-23); `geometry.elem_light_lance` (the Sun Lance held in the hand); `geometry.elem_shadow_scythe` (the Shadow Scythe held in the hand); `geometry.elem_soul_staff` (the Soul Staff held in the hand); `blocks/`: `geometry.elem_slime_puddle`, `geometry.elem_light_spot`, `geometry.elem_magma_pool` |
| `animations/` | Cape swing; the icicle's flight rotation (`elem_icicle.animation.json`); the long-weapon hold, first and third person (`elem_weapon.animation.json`, from the vanilla trident) |
| `animation_controllers/` | `controller.animation.elem_weapon.hold_long`: picks the first or third person hold (2026-12-21) |
| `render_controllers/` | Cape render controller and the eyes render controller (colour from the held power) |
| `texts/` | Display names |
| `textures/` | Item icon atlas, power, cape, armour and weapon icons, ball looks (`nature_ball.png`, `shadow_orb.png`, `crystal_ball.png`, `light_ball.png`, the icicle `ice_icicle.png`); `particle/elem_ice_shards.png` (Ice's particle sprites), cape, armour and eye textures (`models/armor/`), the spear, glaive, trident, lance, scythe and staff model textures `models/elem_ice_spear.png`, `models/elem_wind_glaive.png`, `models/elem_water_trident.png`, `models/elem_light_lance.png`, `models/elem_shadow_scythe.png`, `models/elem_soul_staff.png`; block atlas `terrain_texture.json` and `blocks/` (`slime_puddle.png`, `earth_pillar.png`, `light_spot.png`, `magma_pool.png`, `crystal_cage.png`, `warp_pad.png`) |

`blocks.json`: block sounds (`elem:slime_puddle` -> `slime`, `elem:earth_pillar` -> `stone`, `elem:light_spot` -> `glass`, `elem:magma_pool` -> `stone`, `elem:crystal_cage` -> `amethyst_block`, `elem:warp_pad` -> `glass`), added 2026-12-21.

## Related

- `../../art/` — draws the PNGs
