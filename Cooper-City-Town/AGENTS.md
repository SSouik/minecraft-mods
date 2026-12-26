# Minecraft-Mods/Cooper-City-Town

**What:** Bedrock add-on with **the town of Cooper City** (`furn:` blocks). First layer (2026-12-23): **build kits**. Hold a kit and its layout is drawn on the ground where you look (a 2D map with a grid); tap, and a furnished building rises there by itself, layer by layer: House, Coffee Shop, Grocery Store, Farm. 4 blocks. Since 2026-12-25 also the **Wrecking Ball** (an item): it takes a building a kit built down again and gives the kit back. Roads, signs, traffic lights and shop pieces are still planned ("Cooper City bundle" in `../AGENTS.md`).
**Why:** The kids want a town to play in without building every house by hand. Its own add-on like every Cooper City room, so no pack grows too big for the iPad.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script draws the placement map (`src/kitplacer.ts`, particle `furn:kit_grid`) and builds the buildings (`src/buildkits.ts`, blueprints in `src/blueprints/`), and Core has the kit block textures (`kit_*`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on. The buildings are made of blocks from the room add-ons (Building, Kitchen, Living Room, Bedroom, Game Room); a room that is off gets vanilla stand-ins (bricks, glass panes) or is left out.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-23; GameTests pass (every kit, facing all four ways); not yet seen in game. Placement by looking with the map on the ground since 2026-12-25 (before: put the kit block down, tap it); GameTests pass, the map itself not yet seen in game. Wrecking Ball new 2026-12-25: GameTests pass, not yet seen in game.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Everything a kit does is in Core: `src/kitplacer.ts` for the kit in the hand, custom component `furn:build_kit` for kit blocks already standing in a world.
- Deploys as `Cooper-City-Town-BP` / `Cooper-City-Town-RP`.
- BP header `cff5315d-24e2-4c8b-afcc-c5650a30369c`; RP header `863fad73-5877-47dc-89f1-d64c77ba74ef`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10. Creative group `furn:build_kits` (the four kits and the Wrecking Ball).
- Pack icon: a little street (house, coffee shop, grocery store); `townPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`. Not yet picked by the kids.

## Blocks

A kit is a wooden crate tied with a red ribbon, a picture of its building on every side. **Since 2026-12-25 it is a placement tool, not a block you put down:** the item keeps its id and stays the block's own item (`minecraft:block_placer` with `replace_block_item`), but `use_on` names a block nobody has (`minecraft:structure_void`), so a tap never places the crate (measured on the test server: with only `use_on`, nothing is placed and the kit isn't used up). The block definitions stay (full cube, `minecraft:geometry.full_block`; textures `furn_kit_<id>`, `furn_kit_top`, `furn_kit_crate`; `minecraft:cardinal_direction`) so **kit blocks already standing in a world still build when tapped**, front towards whoever placed them, and drop the kit item when broken. Either way **the building's front faces the player**, and the kit's place is where the front door (or gate) will be.

| Id | Name | Builds | Size (wide x deep x high) | Recipe (crafting table) | Worker (later) |
|---|---|---|---|---|---|
| `furn:kit_house` | House Kit | Red brick house, shingled gable roof, chimney. One room: double bed, nightstand and lamp, fireplace, kitchen (fridge, stove, cabinets, coffee machine, toaster), dining table, two couches with a TV, coffee table and rug, arm chair, plant, lights | 11 x 8 x 8 | `BBB / PDP / PCP`: bricks, planks, wooden door, chest | none |
| `furn:kit_coffee_shop` | Coffee Shop Kit | White brick shop, flat roof with a sign board, awning, big windows. Back counter (fridge, coffee machine, blender, mugs), service counter with a second coffee machine and a cake stand, bar stools, two tables with chairs, plants, pendant lights | 9 x 9 x 7 | `GGG / KDK / PCP`: glass, cocoa beans, wooden door, planks, chest | barista, behind the counter |
| `furn:kit_grocery_store` | Grocery Store Kit | Fieldstone shop, flat roof with a green sign board, awning. Barrels, melons, pumpkins and hay, two fridges, two islands with food on display, a checkout counter with a tablet as the till, and behind it the delivery crate (a barrel: Cooper City Life's farmers fill it with their crops, since 2026-12-26) | 11 x 9 x 6 | `SSS / ADR / PCP`: cobblestone, apple, carrot, wooden door, planks, chest | grocer, behind the checkout |
| `furn:kit_farm` | Farm Kit | Fenced farm with a gate and a path, two fields (wheat, carrots, potatoes, beetroot, all grown) with a water channel each; behind them the farmhouse (white walls, log corners, red door, stone roof with a stove pipe; one room of 5 x 5: single bed, nightstand and lamp, chest, wood stove, table and chair, rug, barrel) and a small barn with hay; pumpkins and melons, a composter, lanterns | 17 x 15 x 7 | `FGF / SHR / PCP`: oak fence, fence gate, wheat seeds, hay bale, carrot, planks, chest | farmer, on the path |

## Placing a kit (Core's `src/kitplacer.ts`)

1. **Hold the kit and look at the ground.** The block looked at (`getBlockFromViewDirection`, `PREVIEW_REACH` 24, plants looked through, water counts as ground) is where the front door goes: the kit's place is on top of it, dropped to the ground next to a wall or ledge (`DROP_DOWN` 8). The front faces the player (`facingFor()`: the opposite of where they look).
2. **The map.** Only for players holding a kit, and only they see it (`player.spawnParticle`): one flat particle `furn:kit_grid` per block of the footprint, lying on the ground, plus a bar on every outer side as the outline. The gaps between the tiles are the grid, so blocks can be counted and lined up with roads and other buildings. What a tile is comes from the blueprint (`kindOf()` in `src/blueprints/layout.ts`, ground layer and the two or three above):

   | Tile | Colour | From the blueprint |
   |---|---|---|
   | door or gate (always the kit's own tile) | gold | `door`, `fence_gate` |
   | window | light blue | `window`, `glass` up to 3 above the ground |
   | wall or fence | white | masonry, planks, logs, fences, bricks, concrete one above the ground |
   | floor (inside) | orange-brown | any other ground the building lays (planks, stone, rug floors); furniture stands on it |
   | path | sand | `grass_path` |
   | field | green | `farmland` |
   | water | blue | `water` |
   | yard | small grey dot | grass, or ground the building leaves alone (under an awning) |
   | **in the way** | **red**, a bigger tile | every column with a block the check refuses |
   | outline | green, red when a tap would be refused | the edge of the whole footprint |

   The check is the build's own (`checkSpot()` in `buildkits.ts`: `survey()`, the tree scan, a build already rising there, a player in the way), so the map and the tap never disagree. The map follows the ground: every tile lies on the surface of its column, from `DRAPE_DOWN` 4 below the kit's level to `DRAPE_UP` 6 above (a hill that will be dug away, a hollow that the foundation fills, the top of whatever is in the way).
3. **The action bar** says what a tap does: "Tap to build the Farm here. Sneak and tap to turn it.", or in red what is in the way ("No room for the Farm: Chest is in the way (and 3 more). Red on the map."), or "Step back!", "Walk closer".
4. **Tap** (any block within the game's reach, or the air where the game sends a use): the building goes **where the map is**, not where the finger landed, so on a touch screen without a crosshair the map is the truth. **Sneak and tap** turns the building a quarter clockwise (the turns are forgotten when the kit is put away). In survival the kit is used up when the build starts; in creative it stays.
5. **Cost.** While the aim moves only the outline is drawn (every `MOVE_TICKS` 4); once it rests (`STEADY_TICKS` 4) the spot is checked (again every `SURVEY_TICKS` 20) and the whole map drawn every `PREVIEW_TICKS` 8, at most `MAX_PARTICLES` 400 a drawing (the Farm: 255 tiles + 64 bars = 319; House 126, Coffee Shop 117, Grocery Store 139).

For the tests: `/scriptevent furn:kit_preview <player name>` is answered with `furn:kit_preview_state` (JSON: blueprint, where, facing, turns, the problem, the red tiles, the particle count).

## How a kit builds (Core's `src/buildkits.ts`)

1. **Tap.** The spot is checked first: every block the building would replace must be air or **natural** (grass, dirt, sand, stone, snow, plants, flowers, vines, bee nests, water: `GROUND` and `SOFT`; leaves that grew, i.e. `persistent_bit` false), or part of a **whole tree** (below). Anything else, even one block, and nothing is built: chat says "Not enough room", names the block and where it is, and angry puffs show the blocks in the way. **Trees** don't stop a kit (Samuel, 2026-12-24), but never wrecking a build is the hard rule, so wood in the spot (`TRUNKS`: logs, nether stems, mushroom stems, mangrove roots) is only accepted when `scanTrees()` is sure it is a tree. It looks at all the wood that hangs together (corners count) and its leaves before anything changes, and refuses ("Not enough room" plus `MESSAGES.treeStays`) unless: (1) leaves that grew, or a mushroom cap (`CAPS`), touch the wood, so a bare log pillar is refused; (2) nothing built touches it: every block around the wood (corners count) and right against its leaves is air, natural or more tree, so a log wall with a plank, window, door or torch, or a tree against a house, is refused; (3) wood plus leaves is at most `TREE_BLOCKS` 300, a bigger tree is refused whole. Stripped logs, `*_wood`, planks and placed leaves (`persistent_bit` true) are always built. Mushroom caps and wart blocks in the spot only go with their own stem. What still can't be told apart: a wall of nothing but plain logs with grown leaves against it and no other built block touching. A player standing where a wall goes: "Step back!".
2. **Clear, foundation, rise.** The kit is used up (an old kit block disappears). Natural blocks in the way are removed, top down. The trees found by the check go first and whole, top down, also what sticks out above or beside the spot (`clearTree()`: the wood, and leaves, vines and nests up to `LEAF_REACH` 4 blocks from it; leaves never lead on to other wood, so the tree next door keeps its trunk; leaves further out wither by themselves). Then gaps under the floor are filled down to the ground (`FOUNDATION_DEPTH` 4, so it doesn't float on a slope), then the layers go up one at a time (`LAYER_TICKS` 8) with a knock and sparkles. About 4 seconds. The work is spread over ticks (`WORK_PER_TICK`), at most `MAX_ACTIVE` 3 buildings at once; more wait their turn.
3. **Like a player placed them.** Blocks are set with `setPermutation`, which runs Core's custom components: fridges, doors, beds and wide windows get their other cells, couches and rug floors join.
4. **Never half lost.** Unfinished builds are saved in a world dynamic property after every layer. If the chunk unloads or the world closes mid-build, the build carries on when the place is loaded again.
5. **Done:** a chime, "The House is ready!", and the script event `furn:kit_built` (JSON: blueprint, where the kit stood, facing, the worker's job and spot). That event and `worker` in each blueprint are the **hook for the townspeople** of Cooper City Life: Core's `townspeople.ts` moves the worker in, and `farmer.ts` remembers a building with a delivery crate (`crate` in its blueprint) for the farmers.

Operators can also build with `/scriptevent furn:build_kit <x> <y> <z>` (taps the kit block there) or `/scriptevent furn:build_kit <blueprint> <x> <y> <z> <north|east|south|west>` (no kit block needed).

## The Wrecking Ball (2026-12-25; Core's `src/wrecker.ts`, the work in `src/buildkits.ts`)

`furn:wrecking_ball` ("Wrecking Ball"): an item, not a block; stack of 1, held like a tool, in the Build Kits group. Icon: a little yellow crane with a dark iron ball on a chain (`WRECKER` in `../Cooper-City-Core/art/make-textures.mjs`). Recipe (crafting table, always unlocked): rows `"  C"`, `" SC"`, `"S B"` = two sticks as the slanted boom, two **iron chains** (`minecraft:iron_chain`) hanging from its tip, an **iron block** as the ball. It is never used up.

1. **Hold it and look at a building a kit built.** Its whole footprint is drawn in **red** (the kit's map, every tile red: on the floors, on top of the walls and the roof), with a red outline on the ground around the building. Only the holder sees it. Action bar: "Tap to take down the House."
2. **Tap** (a block, or the air where the game sends a use): nothing changes, it asks: "Tap again to take down the House." (action bar and chat, a click).
3. **Tap again** on the same building within `CONFIRM_TICKS` (100 = 5 seconds): the building comes down, top layer first, a layer every `LAYER_TICKS` with a soft thud and a puff of smoke (about 4 to 6 seconds). A tap on another building asks again, for that one. The tap is for the building shown in red (the one looked at); looking at none, for the building the tapped block belongs to.
4. **Done:** the ground is grass again, chat says "The House is down. Here is your kit back.", and the kit `furn:kit_<id>` is in the player's inventory (survival and creative). No room in the inventory, the player gone, or the world reloaded meanwhile: the kit lies on the ground where the door was.

**Which buildings count.** Only buildings in the **record**: the world dynamic property `furn:built_buildings`, a JSON list of `{b: blueprint, d: dimension, x, y, z: where the kit stood, f: facing}`, written when a build finishes and taken off when it is down (at most `MAX_RECORDS` 300, the oldest forgotten first, to stay under the 32767 characters of a dynamic property; `../Cooper-City-Core/src/blueprints/records.ts`). **Buildings finished before 2026-12-25 are not in it** and can't be taken down; neither can anything built by hand: "This one wasn't built by a kit, so the Wrecking Ball can't take it down." A recorded building must also **still stand**: at least `STANDING_SHARE` (a quarter) of its own blocks above the ground must be where the kit put them. One that was broken down by hand, with maybe something else built in its place, is left alone and goes off the record at the next tap there.

**What comes down.** Only the building's own cells: every cell of its blueprint that isn't " " (left alone), where the builder put it (`footprintCells()`); rooms and yards belong to it. Nothing outside is ever changed. Per cell:

| There is | It becomes |
|---|---|
| The blueprint's block (or its vanilla stand-in; only the type is compared, couches that joined and lights that are on still count) | Air, no drop. What a player kept in the building's chests, barrels and furnaces comes out as items |
| Air | Stays |
| Plants, snow, water that got in | Air |
| Anything else (furniture, blocks, chests a player added) | **Popped as items**, like breaking it (`setblock ... air destroy`): the block's own drops and what is in a chest, so nothing is lost. Glass and the like drop nothing, as when broken by hand. A multi-block piece (a fridge, a bed) drops one item: Core's `onBreak` removes its other cells. With block drops switched off in the world (`doTileDrops`), the script hands the block and its contents over as items itself |
| The ground layer | The same, then **grass**. The foundation under it stays |
| A block that also belongs to another recorded building that stands (a house built in the yard of a farm) | Stays: it is theirs. Looking at a shared block shows the newer building |

A lantern of the building hanging under a block goes just before that block, so it doesn't fall off as an item. A piece a player put half in and half out of the building goes whole (Core's furniture breaks as one piece).

**Refused, nothing changes:** part of the building isn't loaded ("Walk closer"), it is still being built ("The builders are still building the House."), it is already coming down, too little of it is left. A take-down is a job like a build (same queue, `MAX_ACTIVE`, saved in `furn:build_jobs`): it carries on after the world was closed, and waits while its place isn't loaded. While a building comes down no kit can be placed on its spot.

**For other add-ons:** when a building is down (or went off the record because it no longer stands), the script event `furn:kit_removed` is sent once: JSON `{ blueprint, dimension, kit, facing }`, `kit` being the same position as in that building's `furn:kit_built`. Cooper City Life's worker leaves on it (nothing listens yet).

**For the tests and operators:** `/scriptevent furn:demolish <x> <y> <z>` is one Wrecking Ball tap on the block there, by the player who ran it if any (two, more than 6 ticks and at most 5 seconds apart, take the building down; without a player the kit is dropped where it stood). `/scriptevent furn:wrecker <player name>` is answered with `furn:wrecker_state` (JSON: what the player's Wrecking Ball sees, the building, whether it waits for the second tap, the particle count).

## New build kit

1. **Blueprint:** add `../Cooper-City-Core/src/blueprints/<name>.ts` (copy `house.ts`) and list it in `index.ts` under its id. Layers are lists of strings, one character per block, drawn like a map with the player standing below it: first row = the back, last row = the front, first layer = the ground the kit stands on (it replaces the grass). `.` = air (cleared), space = left alone. The palette maps characters to blocks, written for a building that **faces south** (`facing(id, "south")` = it looks at the player); the builder turns everything. `or(block, vanillaBlock)` gives a stand-in for when a room add-on is off. The other cells of a multi-block piece (the top of a fridge, the head of a bed) are `part(id)`. At most 17 x 17 x 10 (wider than 13: the GameTests give it the big floor by themselves).
2. `npm run build`, then `npm test`: `tools/test/cooper-city-blueprints.test.mjs` checks every block id and state against the real packs, the multi-block cells, the size and the worker spot.
3. **Look at it:** `node Cooper-City-Core/art/blueprint-preview.mjs <folder>` draws each building (outside, rooms, every layer from above).
4. **Kit block:** copy `packs/BP/blocks/kit_house.json`, its item and recipe, rename (`furn:kit_<blueprint id>`); add the name to `packs/RP/texts/en_US.lang`, the icon to `packs/RP/textures/item_texture.json`, the sound to `packs/RP/blocks.json`, the item to the catalog group; draw the picture in `KIT_PICTURES` (`../Cooper-City-Core/art/make-textures.mjs`), add `furn_kit_<id>` to Core's `terrain_texture.json`, put an empty `packs/RP/textures/items/kit_<id>.png` here and run the generator.
5. **Map:** nothing to do, the placement map is worked out from the blueprint. Look at `layoutMap(BLUEPRINTS.<id>)` (the golden map of the Farm in `tools/test/cooper-city-blueprints.test.mjs` shows the letters); a new kind of wall or ground block may need a pattern in `src/blueprints/layout.ts`.
6. **GameTests:** `gametest/src/cooper-city-town.ts` builds every blueprint in `BLUEPRINTS` facing all four ways by itself; add a few hand-written `KEY_BLOCKS` for the new one. `npm run gametest`.

## Where things live

| Here (Town) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the kits; the Wrecking Ball is an item and a recipe) | `src/kitplacer.ts` (the map on the ground and the tap, tunables and colours at the top), `src/buildkits.ts` (the builder and the take-down, tunables at the top), `src/wrecker.ts` (the Wrecking Ball: the red map and the two taps), `src/blueprints/` (the buildings; `layout.ts` = what the map shows, `records.ts` = the record of finished buildings) |
| | `packs/RP/particles/kit_grid.json`, `packs/RP/textures/particle/kit_grid.png` (the map's tile and bar) |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | Kit block textures (`kit_*` in `terrain_texture.json`), `art/make-textures.mjs` (`KIT`, `KIT_PICTURES`, `WRECKER`), `art/pack-icons.mjs`, `art/blueprint-preview.mjs` |

## How to use

- Build and deploy from the repo root: `npm run deploy` (the buildings use every room, so deploy them all; agents deploy only via the user's Terminal panel).
- Tests: `npm test` (blueprints against the packs) and `npm run gametest` (`cooper-city:kit_*`, see `../gametest/AGENTS.md`).

## Check in game

Not visible to the GameTests: **the placement map** (does it show at all and lie flat on the ground, do the outline bars run along the edge and not across it, is it bright enough in daylight and not too much at night, does it keep up while looking around, the colours, the action bar texts), a tap on the iPad (tap on the ground near you, with and without the crosshair setting; sneak and tap), that no ghost crate flashes up when tapping; how the buildings look (do the roofs, windows and awnings line up, is anything floating or facing the wrong way to the eye), the kit block's textures and icon, the sounds and sparkles while it rises, the chat messages, the crops staying watered, and a build that is interrupted by leaving the world and coming back.

**The Wrecking Ball** (GameTests can't see): the icon and how it is held; the recipe in the crafting table; the red map on a standing building (do the tiles show on the floors and the roof, is the red outline on the ground around the walls and easy to see, does it look right on the Farm); the action bar texts; the two taps on the iPad (tap on the building, and at the air); that one tap never opens the door or chest that was tapped; how the take-down looks and sounds (calm enough?), the grass afterwards, the kit coming back; popped furniture and chest contents lying where they were; a building from before this update saying it wasn't built by a kit.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules; `../Cooper-City-Core/src/AGENTS.md` — the builder
- `../Cooper-City-Building/AGENTS.md`, `../Cooper-City-Kitchen/AGENTS.md`, `../Cooper-City-Living-Room/AGENTS.md` — the blocks the buildings are made of
- `../AGENTS.md` — "Cooper City bundle" plan (Town, Life), build and PR routine
