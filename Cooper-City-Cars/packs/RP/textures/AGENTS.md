# Cooper-City-Cars/packs/RP/textures

**What:** `entity/cars/` (vehicle textures), `items/` + `item_texture.json` (icons), `blocks/car_light.png` + `terrain_texture.json` (the headlight block's empty texture). All written by `make-cars.mjs`.
**Why here and not in Core:** rooms keep their block textures in Core's `terrain_texture.json`; this add-on has one block texture only it uses, and its own small file keeps car changes out of a file every other Cooper City PR edits. The game merges the lists of every pack.

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
