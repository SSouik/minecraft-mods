# Minecraft-Mods/Cooper-City-Town

**What:** Bedrock add-on with **the town of Cooper City** (`furn:` blocks). First layer (2026-12-23): **build kits**. Place a kit, tap it, and a furnished building rises by itself, layer by layer: House, Coffee Shop, Grocery Store, Farm. 4 blocks. Roads, signs, traffic lights and shop pieces are still planned ("Cooper City bundle" in `../AGENTS.md`).
**Why:** The kids want a town to play in without building every house by hand. Its own add-on like every Cooper City room, so no pack grows too big for the iPad.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script builds the buildings (`src/buildkits.ts`, blueprints in `src/blueprints/`) and Core has the kit block textures (`kit_*`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on. The buildings are made of blocks from the room add-ons (Building, Kitchen, Living Room, Bedroom, Game Room); a room that is off gets vanilla stand-ins (bricks, glass panes) or is left out.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-23; GameTests pass (every kit, facing all four ways); not yet seen in game.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Everything a kit does is in Core: custom component `furn:build_kit`.
- Deploys as `Cooper-City-Town-BP` / `Cooper-City-Town-RP`.
- BP header `cff5315d-24e2-4c8b-afcc-c5650a30369c`; RP header `863fad73-5877-47dc-89f1-d64c77ba74ef`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10. Creative group `furn:build_kits`.
- Pack icon: a little street (house, coffee shop, grocery store); `townPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`. Not yet picked by the kids.

## Blocks

A kit is a wooden crate tied with a red ribbon, a picture of its building on every side (full cube, `minecraft:geometry.full_block`; textures `furn_kit_<id>`, `furn_kit_top`, `furn_kit_crate`). It remembers which way the player faced (`minecraft:cardinal_direction`, like all furniture): **the building's front faces the player who placed the kit**, and the kit stands where the front door (or gate) will be.

| Id | Name | Builds | Size (wide x deep x high) | Recipe (crafting table) | Worker (later) |
|---|---|---|---|---|---|
| `furn:kit_house` | House Kit | Red brick house, shingled gable roof, chimney. One room: double bed, nightstand and lamp, fireplace, kitchen (fridge, stove, cabinets, coffee machine, toaster), dining table, two couches with a TV, coffee table and rug, arm chair, plant, lights | 11 x 8 x 8 | `BBB / PDP / PCP`: bricks, planks, wooden door, chest | none |
| `furn:kit_coffee_shop` | Coffee Shop Kit | White brick shop, flat roof with a sign board, awning, big windows. Back counter (fridge, coffee machine, blender, mugs), service counter with a second coffee machine and a cake stand, bar stools, two tables with chairs, plants, pendant lights | 9 x 9 x 7 | `GGG / KDK / PCP`: glass, cocoa beans, wooden door, planks, chest | barista, behind the counter |
| `furn:kit_grocery_store` | Grocery Store Kit | Fieldstone shop, flat roof with a green sign board, awning. Barrels, melons, pumpkins and hay, two fridges, two islands with food on display, a checkout counter with a tablet as the till | 11 x 9 x 6 | `SSS / ADR / PCP`: cobblestone, apple, carrot, wooden door, planks, chest | grocer, behind the checkout |
| `furn:kit_farm` | Farm Kit | Fenced farm with a gate and a path, two fields (wheat, carrots, potatoes, beetroot, all grown) with a water channel each; behind them the farmhouse (white walls, log corners, red door, stone roof with a stove pipe; one room of 5 x 5: single bed, nightstand and lamp, chest, wood stove, table and chair, rug, barrel) and a small barn with hay; pumpkins and melons, a composter, lanterns | 17 x 15 x 7 | `FGF / SHR / PCP`: oak fence, fence gate, wheat seeds, hay bale, carrot, planks, chest | farmer, on the path |

## How a kit builds (Core's `src/buildkits.ts`)

1. **Tap.** The spot is checked first: every block the building would replace must be air or **natural** (grass, dirt, sand, stone, snow, plants, flowers, vines, bee nests, water: `GROUND` and `SOFT`; leaves that grew, i.e. `persistent_bit` false), or part of a **whole tree** (below). Anything else, even one block, and nothing is built: chat says "Not enough room", names the block and where it is, and angry puffs show the blocks in the way. **Trees** don't stop a kit (Samuel, 2026-12-24), but never wrecking a build is the hard rule, so wood in the spot (`TRUNKS`: logs, nether stems, mushroom stems, mangrove roots) is only accepted when `scanTrees()` is sure it is a tree. It looks at all the wood that hangs together (corners count) and its leaves before anything changes, and refuses ("Not enough room" plus `MESSAGES.treeStays`) unless: (1) leaves that grew, or a mushroom cap (`CAPS`), touch the wood, so a bare log pillar is refused; (2) nothing built touches it: every block around the wood (corners count) and right against its leaves is air, natural or more tree, so a log wall with a plank, window, door or torch, or a tree against a house, is refused; (3) wood plus leaves is at most `TREE_BLOCKS` 300, a bigger tree is refused whole. Stripped logs, `*_wood`, planks and placed leaves (`persistent_bit` true) are always built. Mushroom caps and wart blocks in the spot only go with their own stem. What still can't be told apart: a wall of nothing but plain logs with grown leaves against it and no other built block touching. A player standing where a wall goes: "Step back!".
2. **Clear, foundation, rise.** The kit disappears. Natural blocks in the way are removed, top down. The trees found by the check go first and whole, top down, also what sticks out above or beside the spot (`clearTree()`: the wood, and leaves, vines and nests up to `LEAF_REACH` 4 blocks from it; leaves never lead on to other wood, so the tree next door keeps its trunk; leaves further out wither by themselves). Then gaps under the floor are filled down to the ground (`FOUNDATION_DEPTH` 4, so it doesn't float on a slope), then the layers go up one at a time (`LAYER_TICKS` 8) with a knock and sparkles. About 4 seconds. The work is spread over ticks (`WORK_PER_TICK`), at most `MAX_ACTIVE` 3 buildings at once; more wait their turn.
3. **Like a player placed them.** Blocks are set with `setPermutation`, which runs Core's custom components: fridges, doors, beds and wide windows get their other cells, couches and rug floors join.
4. **Never half lost.** Unfinished builds are saved in a world dynamic property after every layer. If the chunk unloads or the world closes mid-build, the build carries on when the place is loaded again.
5. **Done:** a chime, "The House is ready!", and the script event `furn:kit_built` (JSON: blueprint, where the kit stood, facing, the worker's job and spot). That event and `worker` in each blueprint are the **hook for the townspeople** of Cooper City Life; nothing listens yet.

Operators can also build with `/scriptevent furn:build_kit <x> <y> <z>` (taps the kit there) or `/scriptevent furn:build_kit <blueprint> <x> <y> <z> <north|east|south|west>` (no kit block needed).

## New build kit

1. **Blueprint:** add `../Cooper-City-Core/src/blueprints/<name>.ts` (copy `house.ts`) and list it in `index.ts` under its id. Layers are lists of strings, one character per block, drawn like a map with the player standing below it: first row = the back, last row = the front, first layer = the ground the kit stands on (it replaces the grass). `.` = air (cleared), space = left alone. The palette maps characters to blocks, written for a building that **faces south** (`facing(id, "south")` = it looks at the player); the builder turns everything. `or(block, vanillaBlock)` gives a stand-in for when a room add-on is off. The other cells of a multi-block piece (the top of a fridge, the head of a bed) are `part(id)`. At most 17 x 17 x 10 (wider than 13: the GameTests give it the big floor by themselves).
2. `npm run build`, then `npm test`: `tools/test/cooper-city-blueprints.test.mjs` checks every block id and state against the real packs, the multi-block cells, the size and the worker spot.
3. **Look at it:** `node Cooper-City-Core/art/blueprint-preview.mjs <folder>` draws each building (outside, rooms, every layer from above).
4. **Kit block:** copy `packs/BP/blocks/kit_house.json`, its item and recipe, rename (`furn:kit_<blueprint id>`); add the name to `packs/RP/texts/en_US.lang`, the icon to `packs/RP/textures/item_texture.json`, the sound to `packs/RP/blocks.json`, the item to the catalog group; draw the picture in `KIT_PICTURES` (`../Cooper-City-Core/art/make-textures.mjs`), add `furn_kit_<id>` to Core's `terrain_texture.json`, put an empty `packs/RP/textures/items/kit_<id>.png` here and run the generator.
5. **GameTests:** `gametest/src/cooper-city-town.ts` builds every blueprint in `BLUEPRINTS` facing all four ways by itself; add a few hand-written `KEY_BLOCKS` for the new one. `npm run gametest`.

## Where things live

| Here (Town) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the kits) | `src/buildkits.ts` (the builder, tunables at the top), `src/blueprints/` (the buildings) |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | Kit block textures (`kit_*` in `terrain_texture.json`), `art/make-textures.mjs` (`KIT`, `KIT_PICTURES`), `art/pack-icons.mjs`, `art/blueprint-preview.mjs` |

## How to use

- Build and deploy from the repo root: `npm run deploy` (the buildings use every room, so deploy them all; agents deploy only via the user's Terminal panel).
- Tests: `npm test` (blueprints against the packs) and `npm run gametest` (`cooper-city:kit_*`, see `../gametest/AGENTS.md`).

## Check in game

Not visible to the GameTests: how the buildings look (do the roofs, windows and awnings line up, is anything floating or facing the wrong way to the eye), the kit block's textures and icon, the sounds and sparkles while it rises, the chat messages, the crops staying watered, and a build that is interrupted by leaving the world and coming back.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules; `../Cooper-City-Core/src/AGENTS.md` — the builder
- `../Cooper-City-Building/AGENTS.md`, `../Cooper-City-Kitchen/AGENTS.md`, `../Cooper-City-Living-Room/AGENTS.md` — the blocks the buildings are made of
- `../AGENTS.md` — "Cooper City bundle" plan (Town, Life), build and PR routine
