# Aura-RNG/packs/RP

**What:** Resource pack. `manifest.json`, `pack_icon.png`, and:

| Folder | Holds |
|---|---|
| `entity/` | Client look of the five projectiles |
| `particles/` | Streams, hand particles, trails, ball trails, blasts, the lightning bolt (six elements) |
| `attachables/` | How the six capes and the 18 armour pieces look when worn (added 2026-12-20) |
| `models/` | `geometry.elem_cape` (hood + cape) and `geometry.elem_eyes` (glowing eyes), bound to the player's head and body; `blocks/`: `geometry.elem_slime_puddle` |
| `animations/` | Cape swing |
| `render_controllers/` | Cape render controller and the eyes render controller (colour from the held power) |
| `texts/` | Display names |

`blocks.json`: block sounds (`elem:slime_puddle` -> `slime`), added 2026-12-21.
| `textures/` | Item icon atlas, power, cape and armour icons, cape, armour and eye textures (`models/armor/`); block atlas `terrain_texture.json` and `blocks/slime_puddle.png` |

## Related

- `../../art/` — draws the PNGs
