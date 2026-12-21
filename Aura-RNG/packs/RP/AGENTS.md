# Aura-RNG/packs/RP

**What:** Resource pack. `manifest.json`, `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `entity/` | Client look of the six projectiles |
| `particles/` | Streams, hand particles, trails, ball trails, blasts, the lightning bolt, the earth pillars, light spot motes (nine elements, 66 files) |
| `attachables/` | How the nine capes and the 27 armour pieces look when worn (added 2026-12-20) |
| `models/` | `geometry.elem_cape` (hood + cape) and `geometry.elem_eyes` (glowing eyes), bound to the player's head and body; `blocks/`: `geometry.elem_slime_puddle`, `geometry.elem_light_spot` |
| `animations/` | Cape swing |
| `render_controllers/` | Cape render controller and the eyes render controller (colour from the held power) |
| `texts/` | Display names |

`blocks.json`: block sounds (`elem:slime_puddle` -> `slime`, `elem:earth_pillar` -> `stone`, `elem:light_spot` -> `glass`), added 2026-12-21.
| `textures/` | Item icon atlas, power, cape and armour icons, cape, armour and eye textures (`models/armor/`); block atlas `terrain_texture.json` and `blocks/` (`slime_puddle.png`, `earth_pillar.png`, `light_spot.png`) |

## Related

- `../../art/` — draws the PNGs
