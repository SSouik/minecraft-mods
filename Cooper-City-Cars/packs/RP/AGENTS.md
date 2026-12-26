# Cooper-City-Cars/packs/RP

**What:** Resource pack: the vehicles' models, textures, wheel animation and render controllers, the icons and the names.
**Why:** Cars for the Cooper City towns, in their own add-on like every room.

| Folder | What |
|---|---|
| `entity/` | Client entity per vehicle: model, textures, materials, animation |
| `models/entity/` | The vehicle models; `models/blocks/` the (invisible) headlight block's |
| `textures/entity/cars/` | One texture per vehicle, 8 for the family car; `textures/items/` the icons; `textures/blocks/` the headlight block's empty texture |
| `animations/`, `render_controllers/` | Wheels turning and steering; colour by variant, the flashing police lights, the glowing lamps |
| `texts/` | Names |

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
