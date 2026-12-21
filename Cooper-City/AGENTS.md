# Minecraft-Mods/Cooper-City

**What:** Bedrock add-on (`furn:`) with placeable furniture **blocks**. Living room: twelve TVs (small 1x1, medium 2x1, large 3x2, XL 4x3 blocks, width x height; on a stand, on the wall, hanging from the ceiling), couches and arm chairs in all 16 wool colours (grouped in the creative inventory), dining tables and chairs (classic + 8 finishes), lights (pendant, ceiling, chandelier, wall sconce in chrome/black/brass), fridges (2 high, 7 colours), a kitchen (added 2026-12-21: stoves, cooktop cabinets, dishwashers, microwaves, kitchen and outdoor garbage cans), a gaming PC, a game console, an iPad and an iPhone. Bathroom (added 2026-12-20): toilets, sinks, bathtubs and showers in several styles and colours, shower tray, shower glass, vanity cabinet, wall (overhead) cabinet and mirror cabinet (8 finishes each), bathroom window. Seats can be sat on; screens switch on; water runs.
**Why:** The kids asked for a furniture mod to build houses with. Private family add-on (hence the "iPad"/"iPhone" names).
**Status:** active. Works in game (2026-12-20): living room, bathroom, corner sofas, 16 couch/arm chair colours, the creative groups, the 8 cabinet finishes, the wall cabinet and the multi-block TVs (confirmed by the user; the numbered assumptions below are details not checked one by one).
**Name:** Cooper City (named 2026-12-20; was Furniture; retested in game after the rename). The namespace stays `furn:` and the pack UUIDs are unchanged, so blocks already placed in worlds keep working and installs update in place.

## Facts

- Namespace `furn`; `@minecraft/server` 2.12.0 stable, no experiments; `min_engine_version` 1.26.70; pack version 1.0.0.
- Deploys as `Cooper-City-BP` / `Cooper-City-RP`.
- BP header `424bfe93-bc2d-42f2-9266-5eb86adfde1e`; RP header `8759406a-7c2a-4297-9583-7155cc4acc96` (also in the BP `dependencies`).
- Block JSON `format_version` **1.26.60** (collision box = array of `{origin, size}`, mining = `seconds_to_destroy`). Items 1.26.70, recipes 1.20.10, entity 1.26.70.

## Blocks

Every block has a matching item with the **same id** (`minecraft:block_placer` + `replace_block_item: true`) that gives it a flat 2D inventory icon. All except the table face the player when placed. Recipes are shaped, crafting table, always unlocked. `B` black concrete, `W` white concrete (bathroom only; wool in the couch rows), `G` glass pane, `R` redstone, `I` iron ingot, `P` any planks, `S` stick.

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:flat_tv` | Small TV on a Stand (was Flat-Screen TV) | 1x1 TV on a stand; glows (light 7) when on | `BGB / BRB / _I_` -> 1 | On/off (`furn:on`) |
| `furn:wall_tv` | Small Wall TV (was Wall TV) | 1x1 thin TV at the back of the block (against the wall you clicked) | `BGB / BRB` -> 1 | On/off |
| `furn:small_ceiling_tv` | Small Ceiling TV | 1x1 TV hanging from the block above on a pole (place it under a ceiling) | Shapeless: Small Wall TV + iron ingot | On/off |
| `furn:<size>_<mount>_tv`, size `medium` (2 wide x 1 high), `large` (3 x 2), `xl` (4 x 3); mount `stand`, `wall`, `ceiling` (9) | Medium ... XL TV on a Stand / Wall TV / Ceiling TV | **Multi-block** TV, see "Multi-block TVs" below. Light 8 / 9 / 10 when on | Shapeless: two smaller TVs of the same mount + redstone (medium = small + small, large = medium + small, XL = large + medium) | On/off for the whole TV |
| `furn:couch_<colour>` (16) | White ... Pink Couch | Couch section; a row of couches facing the same way joins into one long sofa (inner arms hidden); rows turn corners into L and U sofas | `WWW / WWW / P_P`, W = that colour's wool -> 2 | Sit |
| `furn:armchair` (blue), `furn:armchair_<colour>` (15) | Blue ... Pink Arm Chair | Chunky chair | `W_W / WWW / P_P`, W = that colour's wool -> 1 | Sit |
| `furn:dining_table`, `furn:dining_table_<finish>` (8) | Classic / White ... Charcoal Dining Table | Full-block table, no rotation | `PPP / S_S / S_S` -> 1; finishes: shapeless classic + finish item | none |
| `furn:dining_chair`, `furn:dining_chair_<finish>` (8) | Classic / White ... Charcoal Dining Chair | Chair with a red cushion | `P__ / PPP / S_S` -> 2; finishes: shapeless | Sit |
| `furn:<light>_<metal>`: light `pendant_light`, `ceiling_light`, `chandelier`, `wall_sconce`; metal `chrome`, `black`, `brass` (12) | Chrome ... Brass Pendant Light / Ceiling Light / Chandelier / Wall Sconce | Light 15, no collision. Ceiling ones hang from the block above (no rotation); the sconce sits on the wall at the back of the block | Chrome: pendant `_I_ / _I_ / ILI`, ceiling `III / GLG`, chandelier `_I_ / ILI / L_L`, sconce `I_ / IL` (L glowstone); black / brass: chrome + black dye / gold nugget | On/off (`furn:off`: 0 = on, so they start lit) |
| `furn:fridge_<colour>`: `steel`, `black`, `grey`, `white`, `sage`, `blue`, `charcoal` (7) | Steel ... Charcoal Fridge | **1 x 2 multi-block** (same code as the big TVs, `furn:cell` 0 bottom / 1 top). Doors hide when open, the swung door shows at the hinge, shelves with food inside | Steel: `III / ICI / III` (C ice); others: steel + dye (charcoal: + charcoal) | Open/close both doors (`furn:open`) |
| `furn:stove_<colour>` (7 appliance colours) | Steel ... Charcoal Stove | Freestanding stove: oven with a dish inside, glass top with 4 burners, knobs, backguard | Steel: `III / IFI / III` (F furnace); others: steel + dye | Tap the **top**: burners on/off (`furn:on`, glowing texture, light 7). Tap any other side: oven door folds down (`furn:open`). Component `furn:stove` |
| `furn:cooktop_<finish>` (8 cabinet finishes) | White ... Charcoal Cooktop Cabinet | Base cabinet with stone counter and glass cooktop; pots and pans inside | Bathroom cabinet of that finish + furnace | Same as the stove: top = burners, front = cupboard doors |
| `furn:dishwasher_<colour>` (7) | ... Dishwasher | Under-counter, stone top; door folds down to plates and cups | Steel: `III / IBI / III` (B bucket); others: steel + dye | Open/close (`furn:open`) |
| `furn:microwave_<colour>` (7) | ... Microwave | Small, sits on a counter; door hinged on the left; plate and food inside | Steel: `III / GRI / III` (G glass pane, R redstone); others: steel + dye | Open/close; closing goes "ding" (`random.orb`) |
| `furn:garbage_can_<colour>` (7) | ... Garbage Can | Kitchen pedal can, black bag inside | Steel: `III / I I / III`; others: steel + dye | Lid opens (stands up at the back) |
| `furn:outdoor_garbage_can_<colour>`: `grey`, `black`, `green`, `blue` | ... Outdoor Garbage Can | Wheeled bin, lid hinged at the back | Grey: grey garbage can + minecart; others: grey + dye | Lid opens |
| `furn:gaming_pc` | Gaming PC | Monitor + RGB tower + keyboard + mouse on one block (put it on a table); light 6 when on | `BGB / IRI / BLB`, L = glowstone dust -> 1 | On/off: game on screen, rainbow glass and keys |
| `furn:game_console` | Game Console | Console with a controller; blue LED, light 3 when on | `BRB / NBN`, N = stone button -> 1 | On/off |
| `furn:ipad` | iPad | Tablet on a stand | `IGI / IRI` -> 1 | Cycles off -> home -> game -> pig video, with a chat message (`furn:screen` 0-3) |
| `furn:iphone` | iPhone | Phone in a dock | `B / G / R` (one column) -> 1 | Same as iPad |
| `furn:toilet` (white), `furn:toilet_<black/grey/gold>`, `furn:modern_toilet_<white/black/grey>` | White ... Gold Toilet, White ... Grey Modern Toilet (wall-hung, flush plate) | Variants: shapeless white toilet + dye / gold ingot; modern white = toilet + iron ingot |  |
| `furn:toilet` | Toilet | Bowl, seat ring, tank with handle | `W__ / WWW / _W_` -> 1 | Sit; standing up flushes (sound + splash) |
| `furn:sink_<black/grey>`, `furn:wall_sink_<white/black/grey>`, `furn:vessel_sink_<finish>` (8) | Pedestal / Wall / Vessel Sink | Wall sink: basin on the wall with a pipe. Vessel sink: bowl on a full-block counter cabinet in a cabinet finish, tall tap. Same tap logic | Pedestal colours: sink + dye; wall white: sink + iron ingot; vessel: sink + that finish's bathroom cabinet |  |
| `furn:sink` | White Pedestal Sink (was Sink) | Pedestal sink with tap; water in the bowl and a stream when on (`furn:on`) | `I__ / WWW / _W_` -> 1 | Tap on/off; holding an empty bucket fills it (water bucket) |
| `furn:bathtub_<black/grey>`, `furn:clawfoot_bathtub_<white/black/pink>` | Bathtub / Clawfoot Bathtub | Clawfoot: raised on claw feet, rolled rim, tap on the rim (same bones as the bathtub). Only the **same id** joins into a row | Colours: + dye; clawfoot white: bathtub + gold nugget |  |
| `furn:bathtub` | White Bathtub (was Bathtub) | Tub section on chrome feet; rows join like couches (`furn:join_left/right`), tap on the left end only | `W_W / WWW / I_I` -> 2 | Empty: fill the whole row (`furn:water`). Full: sit in it. Getting out drains the row. Steam while full |
| `furn:shower_head_<black/brass>`, `furn:rain_shower_<metal>`, `furn:handheld_shower_<metal>` (3 each) | Shower / Rain Shower / Handheld Shower | Rain: square head on a pipe from the ceiling. Handheld: slide bar on the wall | Rain chrome: shower + iron ingot; handheld chrome: shower + string; black / brass: + black dye / gold nugget |  |
| `furn:shower_head` | Chrome Shower (was Shower) | Wall-mounted at the back of the block (put it one block above the floor), knob below; no collision | `III / _I_ / _I_` -> 1 | Water on/off (`furn:on`): falling drops + running-water sound |
| `furn:shower_tray` | Shower Tray | 1.5-pixel floor slab with a drain; does not rotate | `WIW` -> 2 | none |
| `furn:shower_glass` | Shower Glass | See-through panel in a chrome frame, centred like a glass pane (`render_method` blend) | `IGI / IGI / IGI` -> 3 | none |
| `furn:vanity_cabinet` (white), `furn:vanity_cabinet_<finish>` (7) | White ... Charcoal Bathroom Cabinet | Full block, marble top, two doors | `WWW / P_P / PPP` -> 1 | Doors open/close (`furn:open`), showing towels, toilet paper, bottles. **No storage** |
| `furn:wall_cabinet` (white), `furn:wall_cabinet_<finish>` (7) | White ... Charcoal Wall Cabinet | Overhead cabinet: hangs against the wall at the back of the block (y 2-16, half a block deep), two doors, matches the vanity's finishes | `PPP / P_P` -> 1 (finishes: shapeless, see below) | Doors open/close: two shelves with towels, bottles, a cup, toilet paper. No storage |
| `furn:mirror_cabinet` (white), `furn:mirror_cabinet_<finish>` (7) | White ... Charcoal Mirror Cabinet | Wall-mounted at the back of the block, mirror door | `PPP / PGP / PPP` -> 1 | Open/close: cup with toothbrushes, bottles. No storage |
| `furn:bathroom_window` | Bathroom Window | Frosted glass sash window, centred like a pane (blend) | `WGW / WGW` -> 2 | Open/close: the lower pane slides up behind the upper one |

Colours (`<colour>`): `white`, `light_grey`, `grey`, `black`, `brown`, `red`, `orange`, `yellow`, `lime`, `green`, `cyan`, `light_blue`, `blue`, `purple`, `magenta`, `pink` (= vanilla wool, `light_gray_wool`/`gray_wool` in recipes). `couch_grey`, `couch_red` and `armchair` (blue) are the original ids, kept so placed blocks survive; their textures are `fabric_grey/red/blue`, the rest `fabric_<colour>` / `cushion_<colour>` from `UPHOLSTERY` in `art/make-textures.mjs`. The colour variants were cloned from `couch_red.json` / `armchair.json`: **a change to the couch or arm chair block JSON must be made in all 16 files.**

**Cabinet finishes (`<finish>`):** natural woods `oak`, `walnut`, `birch` (wood grain) and modern paints `sage`, `blue`, `grey`, `charcoal` (painted panels); `white` is the original id without a suffix. Only the body texture changes (`furn_cabinet_<finish>`, from `CABINET_FINISHES` in `art/make-textures.mjs`); sage and blue get brass handles (`furn_brass`). Recipe: **shapeless**, the white cabinet + oak / dark oak / birch planks or green / blue / gray / black dye. Cloned from `vanity_cabinet.json` / `wall_cabinet.json` / `mirror_cabinet.json`: a change to one of these blocks must be made in all 8 files of that kind. `OPEN_SOUNDS` matches by id prefix, so finishes share their base block's sounds.

**Multi-block TVs:** one block type per TV; every cell of the TV is that block with int state `furn:cell` (0 = the anchor, where the player placed it: bottom row for stand/wall, top row for ceiling, middle column, or the left of the two middle ones for an even width). A block model can be at most 30 px, so each cell has its own model slice `geometry.furn_<id>_c<col>_r<row>`, chosen by a `furn:cell` permutation (with its own collision/selection box). `art/make-models.mjs` describes the whole TV and clips it into slices (`BIG_TV_SIZES`, `bigTvCells()`); the screen picture is one texture per size (`tv_show_<size>`, `screen_off_<size>`: medium 28x12 in 32x16, large 44x28 in 64x32, XL 60x44 in 64x64, 1 texel per block pixel) and each slice's screen face shows its part. Script component `furn:big_tv`: `beforeOnPlayerPlace` cancels the placement with a chat message (`BIG_TV_NO_ROOM`) unless every other cell is air (or short grass / snow layer); `onPlace` fills the cells; `onBreak` removes the rest of the TV (only the broken block drops an item); `onPlayerInteract` switches all cells on/off. Cells extend to the viewer's right = geometry +x (from `FRONT` and the facing); confirmed in game. Generated by a one-off script (not in the repo) from `flat_tv.json`: a change to one big TV's JSON should be made in all nine.

**Styles and variants (2026-12-21):** generated by a one-off script (not in the repo) that clones the original block JSON (`dining_table`, `dining_chair`, `sink`, `toilet`, `bathtub`, `shower_head`; lights from scratch, fridges from `medium_wall_tv`), swapping `material_instances` and, for a new style, the geometry id (keeping `bone_visibility`). A change to an original block must be repeated in its variants. Textures: `VARIANTS` in `art/make-textures.mjs` (metal, appliance and porcelain colours; `metal_black`, `bulb_on/off`, `steel`, `appliance_<colour>`, `food`, `porcelain_<colour>`). The script groups ids by **style** (`styleOf()` in `main.ts`: `furn:<style>` or `furn:<style>_<variant>`), so seat heights (`SEAT_HEIGHT`), flushing, draining, tick intervals and where water comes out (`SINK_SPOT`, `SHOWER_SPOT`) work for every colour.

**Creative inventory groups:** `packs/BP/item_catalog/crafting_item_catalog.json` (`minecraft:crafting_items_catalog`, format 1.26.50) puts all 12 TVs in `furn:tvs`, all couches in the collapsible group `furn:couches`, all arm chairs in `furn:armchairs` all 24 cabinets in `furn:cabinets`, and `furn:dining` (18), `furn:lights` (12), `furn:fridges` (7), `furn:showers` (9), `furn:sinks` (14), `furn:toilets` (7), `furn:bathtubs` (6), `furn:stoves` (15, "Stoves and Cooktops"), `furn:kitchen` (14, "Dishwashers and Microwaves"), `furn:garbage_cans` (11) (Items tab; icons are custom items, since a vanilla icon broke groups in MCPE-189368). The items also carry `menu_category.group` with the same name. Group names are in `en_US.lang` (`furn:couches=Couches`).

Sneak + right-click places a block against furniture (a plain right-click interacts).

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

`SOFA_SEAT_HEIGHT 0.25` (every couch and arm chair, via `seatHeight()`), `SEAT_HEIGHT` per style (dining chair 0.4, toilets 0.35, bathtub 0.1, clawfoot 0.2), `DEFAULT_SEAT_HEIGHT 0.3`, `SEAT_CHECK_TICKS 10`, `SWAP_COUCH_ARMS false` (also bathtub ends), `CLICK_SOUND "random.click"`, `NO_ROOM_MESSAGE`, `SINK_SPOT`, `SHOWER_SPOT`, `FRIDGE_SOUNDS`, `BIG_TV_SIZES` (must match `art/make-models.mjs`), `SIT_SOUND "dig.cloth"`, `DEVICE_MESSAGES` (one per screen), `FLUSH_SOUND`, `WATER_ON_SOUND`, `DRAIN_SOUND`, `RUNNING_WATER_SOUND "liquid.water"`, `RUNNING_SOUND_TICKS 40`, `OPEN_SOUNDS`, `MAX_TUB_ROW 16`. Light levels and break times are in `packs/BP/blocks/*.json`.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Custom components `furn:big_tv` (multi-block TVs), `furn:fridge` (multi-block fridges), `furn:lamp`, `furn:power`, `furn:device`, `furn:seat`, `furn:couch_shape`, `furn:join_shape`, `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:stove`, `furn:open`; seat cleanup (+ flush / drain) |
| `art/` | `make-models.mjs` (geometry) and `make-textures.mjs` (PNGs); re-run after editing |
| `packs/BP/` | manifest, `blocks/`, `items/`, `recipes/`, `entities/seat.json`, `item_catalog/` (creative groups) |
| `packs/RP/` | manifest, `models/`, `entity/seat.entity.json`, `particles/` (water drops, splash, steam), `textures/`, `blocks.json` (sounds), `texts/` |
| `furniture_preview.png` | All icons, materials and screens |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City`. **Agents deploy only via the user's Terminal panel** (see `../AGENTS.md`).
- Script change -> `/reload`. Block/item JSON, models or textures -> reopen the world.
- Changed a model or texture generator: `node Cooper-City/art/make-models.mjs` / `node Cooper-City/art/make-textures.mjs`, then deploy.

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
