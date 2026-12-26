# Minecraft-Mods/tools/test

**What:** Tests for the scripts in `../` (`npm test`, Node's built-in test runner, no extra packages).
**Why:** The checks guard every PR and release; these tests make sure the checks themselves still catch what they should.

## Contents

| File | What |
|---|---|
| `fixture.mjs` | Builds a small valid add-on (`Test-Addon`, namespace `tst:`) in a temp folder; tests break one thing in it |
| `xref.test.mjs` | Each kind of broken reference `xref.mjs` should report, plus what it should allow (vanilla IDs, listed game textures) |
| `changelog.test.mjs` | Changelog format rules, the release step on temp changelogs (output still passes the format check), change files (checked, folded in by category, listed for removal), the version suggestion, PR title / change-file / one-add-on rules |
| `lifecycle.test.mjs` | PR kinds and labels, playtest label states and the `playtest` check |
| `gametest-report.test.mjs` | The markdown GameTest report (headline, failures, measurements) |
| `geometry.test.mjs` | Block model sizes: a model that fits (exactly 30 px too), a plain cube over 30 px, a rotated cube whose corners go over, bone rotation and `inflate`, item models exempt |
| `check.test.mjs` | Strict JSON: trailing commas, comments, broken files rejected; a BOM allowed |
| `package.test.mjs` | Packages the real Starter-Addon twice into temp folders: all files written, packs and compiled script inside, no `.md`, byte-identical output; then `--beta`: only `-Beta` files and notes, new uuids, beta version, `[Beta]` name, BP depends on the beta RP. Skipped if `Starter-Addon/build/` is missing |
| `changes.test.mjs` | Which changes skip the CI code jobs (docs only) and which don't (changelogs, code, workflows) |
| `nbt.test.mjs` | NBT write/read round trip, `level.dat` header |
| `souls-weapons.test.mjs` | Souls RNG, on the real pack: every weapon (item with `elem:power` that isn't `elem:<element>_power`) has exactly one recipe that makes it, uses its element's power item in the pattern, and is unlocked by it; plus copies of the recipes broken on purpose to show each rule reports |
| `cooper-city-fun.test.mjs` | Cooper City, on the real packs: every block with `furn:fun` (any Cooper City add-on) is named in Core's `src/main.ts` (a `KITCHEN_FUN` / `CHRISTMAS_FUN` entry or a `useFun()` case), so no tap is silent; plus a made-up id to show it reports |
| `cooper-city-life.test.mjs` | Cooper City Life, on the real packs: every townsperson look has its component group, event, spawn chance, skin file, client-entity texture and render-controller entry, and `LOOKS` in the GameTests is that count; `minecraft:persistent`, no despawn component and no spawn rules; the `furn:job` values equal `JOBS` in Core's `townspeople.ts`; 1 gold nugget -> 2 Cooper Coins Since 2026-12-24: the Wave Goodbye recipe (paper + feather), its item, and that exactly one interaction runs the script's `GOODBYE_EVENT` with that item in hand; every Cooper City Building front door has no collision when open and keeps it when closed. Kids and jobs (2026-12-24): every skin file is in the client entity and the render controller in the same order; the kid group, property, looks and animation; every job has a work outfit (farmer, barista and grocer too, since 2026-12-25) with `OUTFITS` skins, the client entity and the render controller list the same skins and every skin file exists; each job has its branch with the right skin index in the render controller's Molang, and lines in `JOB_LINES`; the six egg items point at an existing `furn:spawn_<kind>` event, have an icon and a name and are used by the GameTests. |
| `cooper-city-cars.test.mjs` | Cooper City Cars, on the real packs: every vehicle entity has a row in `VEHICLES` in Core's `src/cars.ts` (or nobody could drive it; plus a made-up id to show it reports), the script's `CAR_COLOURS` are the family car's variants in order, every vehicle and colour has a spawn item that places it (`furn:family_car<furn:blue>`), a recipe, an icon and a name, and every vehicle takes the Car Key, can't be hurt and never despawns |
| `cooper-city-walking.test.mjs` | Cooper City walking: the way-finding of Core's compiled `build/pathfind.js` (so `npm run build` first; skipped without it) on little maps drawn as rows of characters: a straight line, round a wall through its gap, up one step but not two, a step up needs room to jump and is never diagonal, down three blocks but not four, no cutting corners (feet or head), a gap 1 high is a wall and a room 2 high is fine, no way and too many cells give `undefined`, the floor block works as a target, `simplify()` drops the points of a straight run and keeps corners and steps, coordinates far from zero and a corridor longer than 1024 blocks (keys don't wrap), the search pauses for `runJob`. And on the real packs: the townsperson's `furn:walking` group and the `furn:start_walking` / `furn:stop_walking` events `walking.ts` triggers, the group covers what `furn:kid` overrides, `furn:wandering` equals the base components and `furn:kid_wandering` the kid's behaviours; `pathfind.ts` imports no game module |
| `cooper-city-blueprints.test.mjs` | Cooper City Town build kits, on the compiled blueprints (`Cooper-City-Core/build/blueprints/`, so `npm run build` first) and the real packs: layer maps are rectangles within 17 x 17 x 10 and use only their palette; the kit is in the front row and the worker spot is free; every `furn:` block and state exists in a Cooper City pack and every `minecraft:` one in `@minecraft/vanilla-data`, stand-ins are vanilla; the other cells of multi-block pieces (shapes read from `MULTI_BLOCKS` in Core's `main.ts`) are marked `part` exactly where Core's script fills them; every kit block has a blueprint and the other way round; the turning maths |
| `cooper-city-records.test.mjs` | Cooper City Town, the Wrecking Ball, on the compiled `Cooper-City-Core/build/blueprints/` (`records.ts`; `npm run build` first): the saved record of finished buildings (garbage and unknown blueprints are left out, one record per place, never more than `MAX_RECORDS` or `MAX_RECORD_CHARS` so it fits a dynamic property), and per blueprint and facing the footprint (every cell that isn't " ", where the builder puts it, never a " " cell) and `recordAt` (finds the building for each of its blocks and for none of the blocks around it; a shared block goes to the newer building) |
| `beta.test.mjs` | Branch name -> beta release tag (must match `beta.yml`) |

## How to use

- `npm run build`, then `npm test` in the repo root. CI does the same in the `test` job of `ci.yml`.
- New check in a tool: add a fixture file or field for it in `fixture.mjs` and a test that breaks it.
- Tests write only to the system temp folder and remove what they create.

## Related

- `../AGENTS.md` (the tools), `../../.github/workflows/ci.yml`
