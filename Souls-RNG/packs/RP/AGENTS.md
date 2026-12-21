# Souls-RNG/packs/RP

**What:** Resource pack. `manifest.json`, `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `entity/` | Client look of the eight projectiles |
| `particles/` | Streams, hand particles, trails, ball trails, blasts, the lightning bolt, the earth pillars, light spot motes, the black hole, the eruption, crystal cages, Void's warp swirls and warp pad motes, Soul's spirit wolves (fourteen elements, 134 files) |
| `attachables/` | How the fourteen capes and the 42 armour pieces look when worn (56 files, added 2026-12-20) |
| `models/` | `geometry.elem_cape` (hood + cape) and `geometry.elem_eyes` (glowing eyes), bound to the player's head and body; `blocks/`: `geometry.elem_slime_puddle`, `geometry.elem_light_spot`, `geometry.elem_magma_pool` |
| `animations/` | Cape swing |
| `render_controllers/` | Cape render controller and the eyes render controller (colour from the held power) |
| `texts/` | Display names |
| `textures/` | Item icon atlas, power, cape, armour and weapon icons, ball looks (`nature_ball.png`, `shadow_orb.png`, `crystal_ball.png`), cape, armour and eye textures (`models/armor/`); block atlas `terrain_texture.json` and `blocks/` (`slime_puddle.png`, `earth_pillar.png`, `light_spot.png`, `magma_pool.png`, `crystal_cage.png`, `warp_pad.png`) |

`blocks.json`: block sounds (`elem:slime_puddle` -> `slime`, `elem:earth_pillar` -> `stone`, `elem:light_spot` -> `glass`, `elem:magma_pool` -> `stone`, `elem:crystal_cage` -> `amethyst_block`, `elem:warp_pad` -> `glass`), added 2026-12-21.

## Related

- `../../art/` — draws the PNGs
