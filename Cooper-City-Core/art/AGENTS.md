# Cooper-City-Core/art

**What:** Generator scripts for the add-on's art. Plain Node, no dependencies.
**Why:** Every model and texture can be rebuilt and tweaked from code (colours and shapes as constants) instead of hand-editing PNGs and JSON.

| File | Writes |
|---|---|
| `make-models.mjs` | `../packs/RP/models/blocks/*.geo.json` (the blocks share 20 models; colours and finishes are textures only) and `../packs/RP/models/entity/seat.geo.json`. Front = `-z`; `SCREEN_WINDOWS` = UV windows for screens; rugs (`rug`, `rug_fringed`, `round_rug`, and the full-block `rug_floor`, `round_rug_floor` with `FLOOR_BASE`): `RUG_BORDER`, `RUG_BAND_SHIFT`, `ROUND_RUG_R` (keep equal to the circle in `roundRug()` in `make-textures.mjs`) |
| `make-textures.mjs` | `../packs/RP/textures/{blocks,items,entity}/*.png`, both `pack_icon.png`, `../furniture_preview.png`. Colours in `C` at the top, couch / arm chair colours in `UPHOLSTERY`, cabinet finishes in `CABINET_FINISHES`, Christmas colours in `XMAS` (block textures `xmas_*`, icons in `PRESENTS`, `STOCKINGS`, `XMAS_ICONS`), rugs in `RUGS` / `ROUND_RUGS` (block textures `rug_<style>` field, `rug_<style>_border` frame, `rug_fringe`, `round_rug_<colour>`; icons drawn from them, rug floor icons with a wood side below the top); contains a tiny PNG encoder |
| `pack-icons.mjs` | The Cooper City pack icons, used by `make-textures.mjs`: drawn on a 64x64 grid, written at 128x128. `frame()` (wood border, gold roof badge) is shared so every Cooper City icon looks like one family. Core's (2026-12-22, picked by the kids) is a dollhouse with every room, Kitchen's the big frying pan, Living Room's movie night, Bathroom's bubble bath, Bedroom's bunk beds, Game Room's arcade corner, Building's house being built, Christmas's Christmas Eve by the fireplace, Life's townspeople in front of a shop under a Cooper Coin (`lifePackIcon()`); `make-textures.mjs` writes the room icons into each room's packs (`ROOM_ICONS`) |
| `make-people.mjs` | **Cooper City Life** (`../../Cooper-City-Life/packs/RP`), on its own so it runs in a second: the townsperson skins `textures/entity/townsperson/look_<n>.png` (64x64 player layout, painted part by part: `LOOKS` at the top is one row per look: skin tone, hair, eyes, top, bottom, shoes, extras), the model `models/entity/townsperson.geo.json`, `entity/townsperson.entity.json`, `render_controllers/townsperson.render_controllers.json`, and the icons `textures/items/cooper_coin.png` and `townsperson_spawn_egg.png`. `--preview <folder>` also writes enlarged front and back views of every look, the raw skins and the icons. A new look also needs its group and event in the entity JSON: see "Looks" in `../../Cooper-City-Life/AGENTS.md`. Has its own copy of the tiny PNG encoder Also the Wave Goodbye icon `textures/items/goodbye_wave.png` (`waveIcon()`), and the client entity plays the `wave` animation while `furn:waving` is true. Since 2026-12-24 also `KID_LOOKS` (`kid_<n>.png`), `JOB_LOOKS` (`<job>_<n>.png`: uniform, coat, tie, turnout gear, helmet, mail bag, stethoscope, badge; since 2026-12-25 the farmer, barista and grocer: dungarees, straw hat, work boots, bandana, apron with a cup or stripes, name tag, visor, bun), the six `<kind>_spawn_egg.png` icons (`EGGS`) and the render controller's skin index (`skinIndex()`); previews `kids_front.png`, `jobs_front.png`, `spawn_eggs.png`. |

## How to use

- `node Cooper-City-Core/art/make-models.mjs` and/or `node Cooper-City-Core/art/make-textures.mjs` from the repo root (or any folder), then deploy and reopen the world. Townspeople and the coin: `node Cooper-City-Core/art/make-people.mjs`.
- Screen pictures are drawn inside the windows `WIN` in `make-textures.mjs`; keep them equal to `SCREEN_WINDOWS` in `make-models.mjs`.
- New texture: add it to `blocks`/`icons`, then add it to `../packs/RP/textures/terrain_texture.json` or `item_texture.json`.

## Related

- `../packs/RP/` — the output; `../AGENTS.md` — what each block uses
