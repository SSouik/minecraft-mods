# Cooper-City-Core/src/blueprints

**What:** The buildings of the Cooper City Town build kits, as data. A kit block `furn:kit_<id>` builds `BLUEPRINTS[<id>]`.
**Why:** Plain TypeScript instead of binary `.mcstructure` files: a building can be read, diffed and tested, and turned to face any way.

## Contents

| File | What |
|---|---|
| `types.ts` | The format (`Blueprint`, `Entry`), the palette helpers (`block`, `facing`, `or`, `part`, `stairs`) and the turning maths (`rotateStates`, `cellOffset`, `offsetCell`, and `placeOf(bp, kit, facing, cell)`: where a cell is in the world, the builder's own transform). Imports nothing from the game, so Node can load the compiled file (`npm test`, the preview, the GameTests) |
| `layout.ts` | The 2D layout for the placement map (`../kitplacer.ts`): `kindOf()` says what a column is (door, window, wall, floor, path, field, water, pen, yard) from the block ids of its ground layer and the layers above (patterns at the top; a pen is a column inside one of the blueprint's `animals` boxes), `layoutOf(bp, facing)` places every column with the builder's own `cellOffset()` and marks the outline, `layoutMap()` prints it as text, `facingFor(yaw, turns)` is the front-faces-the-player rule. No game imports |
| `records.ts` | The record of finished buildings (2026-12-25, for the Wrecking Ball; `../buildkits.ts` keeps it in the world dynamic property `furn:built_buildings`): `BuildingRecord` `{b, d, x, y, z, f}`, `parseRecords()` (garbage and unknown blueprints are left out), `serializeRecords()`, `addRecord()` (one per place, at most `MAX_RECORDS` 300 and `MAX_RECORD_CHARS` 30000, the oldest dropped: a dynamic property holds 32767 characters), `removeRecord()`, `findRecord()`; and where a building's blocks are: `footprintCells(bp, origin, facing)` (every cell that isn't " ", by `cellOffset()`), `inFootprint()`, `recordAt()` / `recordsAt()` (the building a block belongs to, the newest first); and where its animals live: `pensOf(bp, origin, facing)` -> `PenBox[]` `{ id, type, count, min, max }` (world blocks, inclusive, `PEN_HEIGHT` 2 high; `[]` without `animals`), what `furn:kit_built` sends as `pens` and what anything gets later from a record: `pensOf(BLUEPRINTS[record.b], { x: record.x, y: record.y, z: record.z }, record.f)`. No game imports; `tools/test/cooper-city-records.test.mjs` |
| `house.ts`, `coffee-shop.ts`, `grocery-store.ts`, `farm.ts`, `animal-farm.ts`, `bank.ts`, `police-station.ts`, `fire-station.ts`, `mail-office.ts`, `gas-station.ts` | One building each: palette and layers. `farm.ts` is the **Crop Farm** (id `farm`, renamed 2026-12-26: the id stays so placed kits and saved builds keep working); `animal-farm.ts` the Animal Farm, the only one with `animals`; `police-station.ts` the first with `vehicles`; `fire-station.ts` the only one with two floors (a ladder and a fire pole between them) |
| `house-options.ts` | The House Kit's options (2026-12-28): `HouseOptions` (`garage`, `resident`, `car`), `CAR_COLOURS`, `CAR_CHOICES`, `parseHouseOptions()`, `houseOptionsFromWords()`, `houseVariantId()`, and the two houses with options made from `house.ts` by `houseWith()`: `HOUSE_GARAGE` (`house_garage`) and `HOUSE_DRIVEWAY` (`house_driveway`), in `HOUSE_VARIANTS` (not kits: `variantOf: "house"`, a `parking` spot for the car). `tools/test/cooper-city-house-options.test.mjs` |
| `fields.ts` | The fields of a blueprint, for Cooper City Life's farmers (`../farmer.ts`): `fieldsOf(bp)` is every cell with a block on farmland (the crop cell and the crop's id; the Farm has 60), `fieldPlacesOf(bp, kit, facing)` the same placed in the world with `placeOf()`. No game imports (`tools/test/cooper-city-farmer.test.mjs`) |
| `index.ts` | `BLUEPRINTS` (id -> building) and `SELFTEST`, a tiny hut with blocks that don't exist, for the GameTests; re-exports `types.ts`, `layout.ts` and `records.ts` |

## The format in short

- `layers[layer][row]` is a string, one character per column. Layer 0 replaces the ground the kit stands on; layer 1 is the kit's level. Row 0 is the back, the last row the front: a map with the player standing below it. Column 0 is on the player's left.
- `.` = air (cleared), space = left alone, anything else is a palette entry.
- Palette entries are written for a building that **faces south** (towards the bottom of the map); the builder turns `minecraft:cardinal_direction`, `weirdo_direction` (stairs), `facing_direction` and `pillar_axis`. Other pointing states (`UNSUPPORTED_STATES`) must not be used.
- `or(entry, vanilla)`: the stand-in when the block's add-on is off. `part(id)`: a cell that a multi-block piece's anchor fills (the builder leaves it alone).
- `variantOf` (optional): the kit's building this one is made from (the House with a garage): its kit is `furn:kit_<variantOf>`. `parking` (optional): `[column, row]` of the middle of a car (halves allowed), nose to the front.
- `kit`: where the kit stands (front row, layer 1; put the door or gate there). `worker`: the job and spot of the townsperson who works there (Cooper City Life's `furn:kit_built` listener sends them); the job must be one of `JOBS` in `../townspeople.ts` (`npm test` checks).
- `animals` (optional): the pens and who moves in when the building is finished: `{ pen: "cows", type: "minecraft:cow", count: 2, from: [1, 9, 1], to: [5, 11, 1] }` = the box of cells of the pen's open floor (inclusive, layer 1: the layer the animals stand in). The builder tops each pen up to `count` and sends the boxes in `furn:kit_built` (`pens`, from `pensOf()` in `records.ts`). A pen must be fenced all around with a gate, and have no block an animal can stand on next to its fence (one block high is a step over it; two high is fine, like the coop: hay with a roof on it). `npm test` walks every pen and fails when an animal could get out.
- `crate` (optional): a shop's delivery crate, `{ at, from }`: `at` is a container cell of the building (a `minecraft:barrel`, nothing on top), `from` the free cell next to it where the one delivering stands. The Grocery Store has one, in the front corner behind the checkout: the farmers bring their crops there (`../farmer.ts`). `npm test` checks it.
- Crops on farmland are a farm's fields (`fields.ts`): a farmer picks and replants exactly those cells, so a new crop needs an entry in `CROPS` in `../farmer.ts` (`npm test` fails otherwise).
- `vehicles` (optional, 2026-12-28): cars that park at the building when it is finished: `{ type: "furn:police_car", at: [10.5, 4.5, 1], facing: "south" }` = the entity type (a Cooper City Cars car), the spot in cells (halves are fine: a car is 2 or 3 blocks long, so its middle is often between cells) and where its nose points, written facing south like the palette. `records.ts`'s `vehiclesOf()` turns them with the building; the builder spawns each once, only when the type exists (Cooper City Cars is on) and none of that type is already within 3 blocks; the Wrecking Ball leaves them. `npm test` checks the type is a Cooper City car and that its whole body stands on clear cells inside the footprint, with ground under it.

## How agents help

- New building or a change to one: follow "New build kit" in `../../../Cooper-City-Town/AGENTS.md` (`npm run build`, `npm test`, the preview, `npm run gametest`).
- Keep this folder free of game imports (`@minecraft/server`): type-only imports are fine.

## Related

- `../buildkits.ts` — the builder that reads these (and takes buildings down again); `../wrecker.ts` — the Wrecking Ball
- `../../art/blueprint-preview.mjs` — draws them; `../../../tools/test/cooper-city-blueprints.test.mjs` and `../../../gametest/src/cooper-city-town.ts` — check them
