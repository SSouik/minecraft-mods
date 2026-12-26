# Cooper-City-Core/art

**What:** Generator scripts for the add-on's art. Plain Node, no dependencies.
**Why:** Every model and texture can be rebuilt and tweaked from code (colours and shapes as constants) instead of hand-editing PNGs and JSON.

| File | Writes |
|---|---|
| `make-models.mjs` | `../packs/RP/models/blocks/*.geo.json` (the blocks share 20 models; colours and finishes are textures only) and `../packs/RP/models/entity/seat.geo.json`. Front = `-z`; `SCREEN_WINDOWS` = UV windows for screens; rugs (`rug`, `rug_fringed`, `round_rug`, and the full-block `rug_floor`, `round_rug_floor` with `FLOOR_BASE`): `RUG_BORDER`, `RUG_BAND_SHIFT`, `ROUND_RUG_R` (keep equal to the circle in `roundRug()` in `make-textures.mjs`) |
| `make-textures.mjs` | `../packs/RP/textures/{blocks,items,entity}/*.png`, `../packs/RP/textures/particle/kit_grid.png` (the build kit placement map's tile, `KIT_GRID_FILL`), both `pack_icon.png`, `../furniture_preview.png`. Colours in `C` at the top, couch / arm chair colours in `UPHOLSTERY`, cabinet finishes in `CABINET_FINISHES`, Christmas colours in `XMAS` (block textures `xmas_*`, icons in `PRESENTS`, `STOCKINGS`, `XMAS_ICONS`), build kit crates in `KIT` and their pictures in `KIT_PICTURES` (block textures `kit_<building>`, `kit_top`, `kit_crate`; the icon is the crate's front under a strip of lid), rugs in `RUGS` / `ROUND_RUGS` (block textures `rug_<style>` field, `rug_<style>_border` frame, `rug_fringe`, `round_rug_<colour>`; icons drawn from them, rug floor icons with a wood side below the top); contains a tiny PNG encoder |
| `pack-icons.mjs` | The Cooper City pack icons, used by `make-textures.mjs`: drawn on a 64x64 grid, written at 128x128. `frame()` (wood border, gold roof badge) is shared so every Cooper City icon looks like one family. Core's (2026-12-22, picked by the kids) is a dollhouse with every room, Cars' a sunny drive (the red family car and the ice cream truck), Kitchen's the big frying pan, Living Room's movie night, Bathroom's bubble bath, Bedroom's bunk beds, Game Room's arcade corner, Building's house being built, Christmas's Christmas Eve by the fireplace, Town's a little street (house, coffee shop, grocery store); `make-textures.mjs` writes the room icons into each room's packs (`ROOM_ICONS`) |
| `make-cars.mjs` | **Everything of Cooper City Cars** (2026-12-24), into `../../Cooper-City-Cars/packs`: per vehicle the model (`RP/models/entity`), its texture (`RP/textures/entity/cars`, 8 for the family car), client entity, behaviour entity, spawn item, icon, recipe and name; plus the wheel animation, render controllers, creative group, the Car Key and the invisible headlight block. One table, `VEHICLES` (name, model function, seats, collision box, wheel size, recipe); colours in `CAR_COLOURS` and `C`. It has its own small modeller: cubes whose faces are drawn by painter functions and packed into one texture (per-face UV), wheels as octagons, and `render()`, a 3/4 view of a model for previews. Driving numbers are not here but in `../src/cars.ts` |
| `blueprint-preview.mjs` | Nothing in the packs: `node Cooper-City-Core/art/blueprint-preview.mjs <folder>` draws every build kit blueprint (`../src/blueprints/`, compiled: run `npm run build` first) as `<folder>/blueprint_<id>.png`: the outside, a cutaway of the rooms, and every layer from above (a dark bar = the side a block faces, white dot = the kit, pink dot = the worker spot). Colours are guessed from block ids (`LOOKS`) |

## How to use

- `node Cooper-City-Core/art/make-models.mjs` and/or `node Cooper-City-Core/art/make-textures.mjs` from the repo root (or any folder), then deploy and reopen the world.
- Screen pictures are drawn inside the windows `WIN` in `make-textures.mjs`; keep them equal to `SCREEN_WINDOWS` in `make-models.mjs`.
- Cars: `node Cooper-City-Core/art/make-cars.mjs` rewrites the whole Cars add-on (not its manifests or pack icon; that one is `carsPackIcon()` in `pack-icons.mjs`, written by `make-textures.mjs`). Add `--preview <folder>` for enlarged pictures: `view_<vehicle>.png` (drawn from the geometry and texture), `colours_family_car.png`, `icons.png`. Look at them before committing a model change. Model rules (front = -z, every face mirrored) are at the top of the file; adding a vehicle: `../../Cooper-City-Cars/AGENTS.md`.
- New texture: add it to `blocks`/`icons`, then add it to `../packs/RP/textures/terrain_texture.json` or `item_texture.json`.

## Related

- `../../Cooper-City-Cars/packs/` — what `make-cars.mjs` writes
- `../packs/RP/` — the output; `../AGENTS.md` — what each block uses
