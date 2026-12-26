# Cooper-City-Core/src/blueprints

**What:** The buildings of the Cooper City Town build kits, as data. A kit block `furn:kit_<id>` builds `BLUEPRINTS[<id>]`.
**Why:** Plain TypeScript instead of binary `.mcstructure` files: a building can be read, diffed and tested, and turned to face any way.

## Contents

| File | What |
|---|---|
| `types.ts` | The format (`Blueprint`, `Entry`), the palette helpers (`block`, `facing`, `or`, `part`, `stairs`) and the turning maths (`rotateStates`, `cellOffset`, `offsetCell`). Imports nothing from the game, so Node can load the compiled file (`npm test`, the preview, the GameTests) |
| `layout.ts` | The 2D layout for the placement map (`../kitplacer.ts`): `kindOf()` says what a column is (door, window, wall, floor, path, field, water, yard) from the block ids of its ground layer and the layers above (patterns at the top), `layoutOf(bp, facing)` places every column with the builder's own `cellOffset()` and marks the outline, `layoutMap()` prints it as text, `facingFor(yaw, turns)` is the front-faces-the-player rule. No game imports |
| `records.ts` | The record of finished buildings (2026-12-25, for the Wrecking Ball; `../buildkits.ts` keeps it in the world dynamic property `furn:built_buildings`): `BuildingRecord` `{b, d, x, y, z, f}`, `parseRecords()` (garbage and unknown blueprints are left out), `serializeRecords()`, `addRecord()` (one per place, at most `MAX_RECORDS` 300 and `MAX_RECORD_CHARS` 30000, the oldest dropped: a dynamic property holds 32767 characters), `removeRecord()`, `findRecord()`; and where a building's blocks are: `footprintCells(bp, origin, facing)` (every cell that isn't " ", by `cellOffset()`), `inFootprint()`, `recordAt()` / `recordsAt()` (the building a block belongs to, the newest first). No game imports; `tools/test/cooper-city-records.test.mjs` |
| `house.ts`, `coffee-shop.ts`, `grocery-store.ts`, `farm.ts` | One building each: palette and layers |
| `index.ts` | `BLUEPRINTS` (id -> building) and `SELFTEST`, a tiny hut with blocks that don't exist, for the GameTests; re-exports `types.ts`, `layout.ts` and `records.ts` |

## The format in short

- `layers[layer][row]` is a string, one character per column. Layer 0 replaces the ground the kit stands on; layer 1 is the kit's level. Row 0 is the back, the last row the front: a map with the player standing below it. Column 0 is on the player's left.
- `.` = air (cleared), space = left alone, anything else is a palette entry.
- Palette entries are written for a building that **faces south** (towards the bottom of the map); the builder turns `minecraft:cardinal_direction`, `weirdo_direction` (stairs), `facing_direction` and `pillar_axis`. Other pointing states (`UNSUPPORTED_STATES`) must not be used.
- `or(entry, vanilla)`: the stand-in when the block's add-on is off. `part(id)`: a cell that a multi-block piece's anchor fills (the builder leaves it alone).
- `kit`: where the kit stands (front row, layer 1; put the door or gate there). `worker`: the job and spot of the townsperson who will work there (Cooper City Life; not used yet).

## How agents help

- New building or a change to one: follow "New build kit" in `../../../Cooper-City-Town/AGENTS.md` (`npm run build`, `npm test`, the preview, `npm run gametest`).
- Keep this folder free of game imports (`@minecraft/server`): type-only imports are fine.

## Related

- `../buildkits.ts` — the builder that reads these (and takes buildings down again); `../wrecker.ts` — the Wrecking Ball
- `../../art/blueprint-preview.mjs` — draws them; `../../../tools/test/cooper-city-blueprints.test.mjs` and `../../../gametest/src/cooper-city-town.ts` — check them
