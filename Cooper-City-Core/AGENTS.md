# Minecraft-Mods/Cooper-City-Core

**Core of the Cooper City add-ons (2026-12-21):** this add-on keeps the pack UUIDs, the whole script (it registers every `furn:` block behaviour, for every room), the seat entity, particles, all block textures (`terrain_texture.json`) and the art generators. Since 2026-12-21 it has **no blocks of its own**: every room is its own add-on: **Cooper City Kitchen**, **Living Room**, **Bathroom**, **Bedroom**, **Game Room** and **Building** (`../Cooper-City-<Room>/`, see "Rooms"), plus **Cooper City Christmas** (2026-12-22, the holiday decorations, built as a room). Each room's AGENTS.md has its block table.

**What:** Bedrock add-on (`furn:`) that makes the Cooper City furniture work: the script with every custom component (`furn:seat`, `furn:open`, `furn:on`, `furn:big_tv`, `furn:fridge`, `furn:bed`, `furn:fireplace`, `furn:gadget`, ...), the invisible seat entity, the water / splash / steam / smoke particles, every block texture, and the generators for every model, icon and texture of every room (`art/`). Rooms have blocks, items, recipes, creative groups, models, icons and names, no script.
**Why:** The kids asked for a furniture mod to build houses with. Private family add-on. Everything is generic: no real brand names or logos (the iPad / iPhone blocks became `furn:tablet` / `furn:phone` on 2026-12-21; placed old ones vanish from worlds, part of the 1.0.0 major release).
**Changelog:** `CHANGELOG.md`: what changed for players, per release. Every change to `packs/` or `src/` adds a line under `## Unreleased` (format and PR titles: "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** active. The furniture works in game (2026-12-20 / 21; see each room). The split into Core plus six rooms (2026-12-21) works in game (2026-12-21); the numbered assumptions below are details not checked one by one.
**Name:** Cooper City Core (since 2026-12-21: Cooper City was split into Core plus one add-on per room; before 2026-12-20 it was Furniture). The namespace stays `furn:` and the pack UUIDs are unchanged, so blocks already placed in worlds keep working and installs update in place.

## Facts

- Namespace `furn`; `@minecraft/server` 2.12.0 stable, no experiments; `min_engine_version` 1.26.70; pack version 1.0.0.
- Deploys as `Cooper-City-Core-BP` / `Cooper-City-Core-RP`.
- BP header `424bfe93-bc2d-42f2-9266-5eb86adfde1e`; RP header `8759406a-7c2a-4297-9583-7155cc4acc96` (also in the BP `dependencies`).
- Block JSON `format_version` **1.26.60** (collision box = array of `{origin, size}`, mining = `seconds_to_destroy`). Items 1.26.70, recipes 1.20.10, entity 1.26.70.

## Shared conventions (every room)

Every block has a matching item with the **same id** (`minecraft:block_placer` + `replace_block_item: true`) that gives it a flat 2D inventory icon. Most face the player when placed. Recipes use the crafting table and are always unlocked; each room's recipes use only vanilla items and that room's own blocks (`tools/xref.mjs` checks it), so a room works with just Core. `B` black concrete, `W` white concrete, `G` glass pane, `R` redstone, `I` iron ingot, `P` any planks, `S` stick. The block tables are in each room's AGENTS.md.

Colours (`<colour>`): `white`, `light_grey`, `grey`, `black`, `brown`, `red`, `orange`, `yellow`, `lime`, `green`, `cyan`, `light_blue`, `blue`, `purple`, `magenta`, `pink` (= vanilla wool, `light_gray_wool`/`gray_wool` in recipes). `couch_grey`, `couch_red` and `armchair` (blue) are the original ids, kept so placed blocks survive; their textures are `fabric_grey/red/blue`, the rest `fabric_<colour>` / `cushion_<colour>` from `UPHOLSTERY` in `art/make-textures.mjs`. The colour variants were cloned from `couch_red.json` / `armchair.json`: **a change to the couch or arm chair block JSON must be made in all 16 files.**

**Cabinet finishes (`<finish>`):** natural woods `oak`, `walnut`, `birch` (wood grain) and modern paints `sage`, `blue`, `grey`, `charcoal` (painted panels); `white` is the original id without a suffix. Only the body texture changes (`furn_cabinet_<finish>`, from `CABINET_FINISHES` in `art/make-textures.mjs`); sage and blue get brass handles (`furn_brass`). Recipe: **shapeless**, the white cabinet + oak / dark oak / birch planks or green / blue / gray / black dye. Cloned from `vanity_cabinet.json` / `wall_cabinet.json` / `mirror_cabinet.json`: a change to one of these blocks must be made in all 8 files of that kind. `OPEN_SOUNDS` matches by id prefix, so finishes share their base block's sounds.

**Multi-block TVs:** one block type per TV; every cell of the TV is that block with int state `furn:cell` (0 = the anchor, where the player placed it: bottom row for stand/wall, top row for ceiling, middle column, or the left of the two middle ones for an even width). A block model can be at most 30 px, so each cell has its own model slice `geometry.furn_<id>_c<col>_r<row>`, chosen by a `furn:cell` permutation (with its own collision/selection box). `art/make-models.mjs` describes the whole TV and clips it into slices (`BIG_TV_SIZES`, `bigTvCells()`); the screen picture is one texture per size (`tv_show_<size>`, `screen_off_<size>`: medium 28x12 in 32x16, large 44x28 in 64x32, XL 60x44 in 64x64, 1 texel per block pixel) and each slice's screen face shows its part. Script component `furn:big_tv`: `beforeOnPlayerPlace` cancels the placement with a chat message (`BIG_TV_NO_ROOM`) unless every other cell is air (or short grass / snow layer); `onPlace` fills the cells; `onBreak` removes the rest of the TV (only the broken block drops an item); `onPlayerInteract` switches all cells on/off. Cells extend to the viewer's right = geometry +x (from `FRONT` and the facing); confirmed in game. Generated by a one-off script (not in the repo) from `flat_tv.json`: a change to one big TV's JSON should be made in all nine.

**Styles and variants (2026-12-21):** generated by a one-off script (not in the repo) that clones the original block JSON (`dining_table`, `dining_chair`, `sink`, `toilet`, `bathtub`, `shower_head`; lights from scratch, fridges from `medium_wall_tv`), swapping `material_instances` and, for a new style, the geometry id (keeping `bone_visibility`). A change to an original block must be repeated in its variants. Textures: `VARIANTS` in `art/make-textures.mjs` (metal, appliance and porcelain colours; `metal_black`, `bulb_on/off`, `steel`, `appliance_<colour>`, `food`, `porcelain_<colour>`). The script groups ids by **style** (`styleOf()` in `main.ts`: `furn:<style>` or `furn:<style>_<variant>`), so seat heights (`SEAT_HEIGHT`), flushing, draining, tick intervals and where water comes out (`SINK_SPOT`, `SHOWER_SPOT`) work for every colour.

**Creative inventory groups:** each room's `packs/BP/item_catalog/crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, format 1.26.50) folds its colour variants into collapsible groups (`furn:tvs`, `furn:couches`, `furn:kitchen_<top>`, ...); group names are in the room's `en_US.lang`. Core has none (see `packs/BP/item_catalog/AGENTS.md`).

Sneak + right-click places a block against furniture (a plain right-click interacts).

## Rooms (split since 2026-12-21)

Each room is its own add-on, `Cooper-City-<Room>/`, with blocks still in the `furn:` namespace (IDs never change, so placed blocks stay). Plan and budgets: "Cooper City bundle" in `../AGENTS.md`. **Cooper City Christmas** (`../Cooper-City-Christmas/`, 2026-12-22) is built the same way: its models and icons were generated straight into it (empty files put there first, so `art/route.mjs` sends them there), its block textures are `xmas_*` here, and its taps are `CHRISTMAS_FUN` in the script.

- **A room has:** BP `blocks/`, `items/`, `recipes/`, `item_catalog/` (its creative groups); RP `models/blocks/` (models only its blocks use), `textures/items/` + `item_texture.json` (its icons), `blocks.json`, `texts/en_US.lang`. No script.
- **Core keeps:** the script and its custom components (`furn:open`, `furn:seat`, `furn:fridge`, ...: one registration for every room; two packs registering the same component would clash), the seat entity, particles, every block texture (`terrain_texture.json`, `textures/blocks/`), models used by blocks in more than one add-on, and the art generators.
- **Room manifests:** the BP depends on its own RP **and on Core's BP** (`424bfe93-...`), so turning a room on turns Core on too. `tools/xref.mjs` follows that dependency: a room may use Core's textures, models and blocks (e.g. a recipe that takes `furn:vanity_cabinet`).
- **Moving a room out:** make `Cooper-City-<Room>/` with its manifests (new UUIDs; BP depends on its RP and Core's BP), then `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-<Room> <group> ...` (moves blocks, items, recipes, catalog groups, icons, models, lang lines). Then move the room's rows from the Blocks table to the room's AGENTS.md and its lines in CHANGELOG / README.
- **Art:** `art/make-models.mjs` and `art/make-textures.mjs` stay here and write each model and icon into the add-on that already has it (`art/route.mjs`); new art lands in Core until its group is moved.
- **One-off block generators** (not in the repo) write into Core; run `move-to-room.mjs` for new groups of a room that already has its add-on.

## How it works

- **Models:** `packs/RP/models/blocks/*.geo.json`, generated by `art/make-models.mjs`. Front = `-z` (north). Faces carry `material_instance` names (`*`, `screen`, `glow`, `cushion`, ...); the block's `minecraft:material_instances` maps them to terrain textures, so on/off and colours are just permutations.
- **Facing:** `minecraft:placement_direction` trait (`minecraft:cardinal_direction`, `y_rotation_offset` 180) + 4 permutations with `minecraft:transformation` rotation north 0, south 180, west 90, east 270 (same as vanilla `shelf_mushroom_block.json`). Collision/selection boxes are written for the north orientation; the transformation rotates them.
- **Power / screens:** int states `furn:on` (0-1) or `furn:screen` (0-3); a permutation per "on" value swaps `material_instances` and sets `minecraft:light_emission`. Script components `furn:power` and `furn:device` (`onPlayerInteract`) flip the state.
- **Sitting:** component `furn:seat`. On interact the script spawns one invisible `furn:seat` entity (BP `entities/seat.json`: rideable, 1 seat, players only, no gravity/collision, takes no damage, not pushable) and calls `EntityRideableComponent.addRider(player)`. Reuses an empty seat, removes duplicates, refuses if someone sits there. `onBreak` removes the seat; every `SEAT_CHECK_TICKS` the script removes seats with no rider or no furniture under them (so dismounting = seat gone, also after a reload).
- **Couch joining:** states `furn:join_left` / `furn:join_right` (0 = arm shown) drive `bone_visibility` in the couch geometry. `furn:couch_shape` updates the couch and its neighbours `onPlace` / `onBreak`. **Corners (L / U sofas):** like stairs. A couch whose *front* neighbour is a couch facing sideways becomes a corner piece (`furn:corner` 0 none, 1 backrest on the left, 2 on the right; `cornerOf()`): bones `corner_left`/`corner_right` add a second backrest on the side that neighbour turns its back to, fill the base to the front and hide that side's arm and seat filler. The sideways couch counts the corner as joined, so it drops its arm too. Build an L: a row facing out from the wall, then at one end a row running forward whose couches face inward (towards the first row's front). A U = both ends. Corners only for couches. Collision is unchanged (the corner backrest has no collision). Bathtubs use the same logic through `furn:join_shape` (`joinGroup()`: couches join couches of either colour, tubs join tubs).
- **Water (bathroom):** sink and shower use `furn:on`, the bathtub `furn:water`; `bone_visibility` shows the water boxes. The block JSON has `minecraft:tick` (sink 4, shower 3, bathtub 10 ticks; keep `TICK_INTERVAL` in `main.ts` equal) and the `onTick` hook spawns the add-on's own particles from `packs/RP/particles/` (`furn:tap_drops`, `furn:shower_drops`, `furn:splash`, `furn:steam`). Vanilla water particles were not used: most have `emitter_rate_manual` and may not show when spawned from script. Positions inside a rotated block come from `inBlock(block, back, up)`.
- **Stand-up effects:** the seat cleanup notices a seat with no rider. On a toilet it flushes; in a bathtub it drains the row.
- **Open / close:** `furn:open` toggles `furn:open` (0-1) with door or trapdoor sounds (`OPEN_SOUNDS`). Custom blocks can't hold items in stable script API 2.12.0, so the cabinets only show their contents.
- **See-through blocks:** every material instance of a block must use the same `render_method`, so the shower glass and window use `blend` for their frames too.
- **Textures:** `art/make-textures.mjs` draws everything (colours at the top) and writes the PNGs, pack icons and `furniture_preview.png`.
- **Errors:** every handler runs inside `safe()`, which logs each kind of error once.

## Tunables (`src/main.ts`)

`SOFA_SEAT_HEIGHT 0.25` (every couch and arm chair, via `seatHeight()`), `SEAT_HEIGHT` per style (dining chair 0.4, toilets 0.35, bathtub 0.1, clawfoot 0.2), `DEFAULT_SEAT_HEIGHT 0.3`, `SEAT_CHECK_TICKS 10`, `SWAP_COUCH_ARMS false` (also bathtub ends), `CLICK_SOUND "random.click"`, `NO_ROOM_MESSAGE`, `SINK_SPOT`, `SHOWER_SPOT`, `FRIDGE_SOUNDS`, `BIG_TV_SIZES` (must match `art/make-models.mjs`), `SIT_SOUND "dig.cloth"`, `DEVICE_MESSAGES` (one per screen), `FLUSH_SOUND`, `WATER_ON_SOUND`, `DRAIN_SOUND`, `RUNNING_WATER_SOUND "liquid.water"`, `RUNNING_SOUND_TICKS 40`, `OPEN_SOUNDS`, `MAX_TUB_ROW 16`, `KITCHEN_FUN` and `CHRISTMAS_FUN` (`furn:fun` taps: sound, pitch, particle and messages per block; `tools/test/cooper-city-fun.test.mjs` checks every `furn:fun` block has an entry or a case in `useFun()`). Light levels and break times are in `packs/BP/blocks/*.json`.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Custom components `furn:big_tv` (multi-block TVs), `furn:fridge` (multi-block fridges), `furn:lamp`, `furn:bed` (multi-block bed: sleep / sit), `furn:fireplace` (multi-block fire: light, cook, flames and smoke on tick), `furn:chimney` (roof chimney stacks: crown on the top one), `furn:multi` (multi-block with no tap action: picture windows), `furn:clothes`, `furn:rest` (sink onto a couch seat / coffee table: `furn:low`, plus a playerBreakBlock handler that stands it back up), `furn:power`, `furn:device`, `furn:seat`, `furn:couch_shape`, `furn:join_shape`, `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:stove`, `furn:gadget`, `furn:fun`, `furn:open`; seat cleanup (+ flush / drain) |
| `art/` | `make-models.mjs` (geometry) and `make-textures.mjs` (PNGs) for every room, written into the add-on that owns each file (`route.mjs`); `pack-icons.mjs` the pack icons (Core: a dollhouse with every room); `move-to-room.mjs` moves blocks to a room; re-run after editing |
| `packs/BP/` | manifest, `entities/seat.json`; `blocks/`, `items/`, `recipes/`, `item_catalog/` are empty landing places for newly generated blocks until they move to their room |
| `packs/RP/` | manifest, `models/`, `entity/seat.entity.json`, `particles/` (water drops, splash, steam), `textures/`, `blocks.json` (sounds), `texts/` |
| `furniture_preview.png` | All icons, materials and screens |

## How to use

- Build and deploy from the repo root: `npm run deploy` (Core with every room; or `npm run deploy -- Cooper-City-Core Cooper-City-<Room> ...`). **Agents deploy only via the user's Terminal panel** (see `../AGENTS.md`).
- Script change -> `/reload`. Block/item JSON, models or textures -> `/reload all` (or reopen the world; restart Minecraft if a model still looks old).
- Changed a model or texture generator: `node Cooper-City-Core/art/make-models.mjs` / `node Cooper-City-Core/art/make-textures.mjs`, then deploy.

## Untested assumptions (check these first in game)

1. **Facing:** furniture should face the player. If every block faces away, set `y_rotation_offset` to 0 in all block JSONs; if east/west are swapped, swap the 90/270 rotations.
2. **Sitting height:** where the player ends up relative to the cushion is a guess. Tune `SEAT_HEIGHT`. Check that dismount (sneak) works and the seat disappears.
3. **Couch arms:** geometry `+x` is assumed to be world west when facing north (from vanilla `icicle_base.geo.json` bone names). If arms appear on the joined side, set `SWAP_COUCH_ARMS = true`.
4. **Screens upright:** screen faces use the vanilla north-face UV `[0,0]+[16,16]` orientation; if pictures are mirrored or upside down, change `SCREEN_WINDOWS` in `art/make-models.mjs` (negative `uv_size` flips).
5. **Multi-box collision** (array form, new in 1.26.60 format) on couches/arm chair.
6. **Inventory icons** through `minecraft:block_placer.replace_block_item` (vanilla `icicle.json` uses the same pattern) and broken blocks dropping the item.
7. Invisible seat: client entity with an empty bone and a transparent texture; check nothing is visible and no content-log errors.
8. Light emission and `face_dimming: false` on "on" screens.
9. **Couch corners (untested):** the corner backrest ends up on the correct side (if it's on the wrong side, `SWAP_COUCH_ARMS` also swaps corners, but check plain rows still look right), and the sideways couch hides its arm next to the corner.
10. **Colours and groups (untested):** the Couches / Arm Chairs groups appear collapsed in the Items tab with their names (not raw keys), each item shows once (not also loose), and every colour looks right.
11. **Bathroom (all untested):** custom particles show and look like water/steam; drops fall from the shower head and tap at the right spot (`inBlock` offsets); `blend` glass looks right and does not hide blocks behind it; toilet/bathtub seat heights; flush on stand-up; bathtub row fill/drain and that its ends hide on the joined side; the sink's bucket fill; `minecraft:tick` keeps ticking after the state changes; the shower head with `collision_box: false` can still be clicked; the mirror cabinet and shower head (back-of-block models) end up against the wall you clicked.

## Related

- `../AGENTS.md` (build, deploy, commit routine), `README.md` (the kids' version)
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md` — what was learned building this
- `../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/metadata/json_schemas/server/block/` — block schemas checked against
