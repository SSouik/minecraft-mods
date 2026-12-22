# Minecraft-Mods/Cooper-City-Living-Room

**What:** Bedrock add-on with **the living room** of Cooper City (`furn:` blocks): TVs in 4 sizes (on a stand, on the wall, from the ceiling), couches and arm chairs in 16 colours (couches join into rows and L / U corner sofas), lights (pendant, ceiling, chandelier, sconce), coffee tables, lamps, house plants, indoor trees, flowers, pillows and blankets that sit on couches and coffee tables, fireplaces and wood stove you light and cook on, and roof chimneys the smoke comes out of. 162 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`).
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City Core 2026-12-21; works in game after the split (2026-12-21).

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Living-Room-BP` / `Cooper-City-Living-Room-RP`.
- BP header `4eba9e9b-79fc-42c1-b8e5-b16a61811738`; RP header `2248058d-f203-48f0-9564-fbc5dae6022c`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete; colours and cabinet finishes as listed in Core).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:flat_tv` | Small TV on a Stand (was Flat-Screen TV) | 1x1 TV on a stand; glows (light 7) when on | `BGB / BRB / _I_` -> 1 | On/off (`furn:on`) |
| `furn:wall_tv` | Small Wall TV (was Wall TV) | 1x1 thin TV at the back of the block (against the wall you clicked) | `BGB / BRB` -> 1 | On/off |
| `furn:small_ceiling_tv` | Small Ceiling TV | 1x1 TV hanging from the block above on a pole (place it under a ceiling) | Shapeless: Small Wall TV + iron ingot | On/off |
| `furn:<size>_<mount>_tv`, size `medium` (2 wide x 1 high), `large` (3 x 2), `xl` (4 x 3); mount `stand`, `wall`, `ceiling` (9) | Medium ... XL TV on a Stand / Wall TV / Ceiling TV | **Multi-block** TV, see "Multi-block TVs" below. Light 8 / 9 / 10 when on | Shapeless: two smaller TVs of the same mount + redstone (medium = small + small, large = medium + small, XL = large + medium) | On/off for the whole TV |
| `furn:couch_<colour>` (16) | White ... Pink Couch | Couch section; a row of couches facing the same way joins into one long sofa (inner arms hidden); rows turn corners into L and U sofas | `WWW / WWW / P_P`, W = that colour's wool -> 2 | Sit |
| `furn:armchair` (blue), `furn:armchair_<colour>` (15) | Blue ... Pink Arm Chair | Chunky chair | `W_W / WWW / P_P`, W = that colour's wool -> 1 | Sit |
| `furn:<light>_<metal>`: light `pendant_light`, `ceiling_light`, `chandelier`, `wall_sconce`; metal `chrome`, `black`, `brass` (12) | Chrome ... Brass Pendant Light / Ceiling Light / Chandelier / Wall Sconce | Light 15, no collision. Ceiling ones hang from the block above (no rotation); the sconce sits on the wall at the back of the block | Chrome: pendant `_I_ / _I_ / ILI`, ceiling `III / GLG`, chandelier `_I_ / ILI / L_L`, sconce `I_ / IL` (L glowstone); black / brass: chrome + black dye / gold nugget | On/off (`furn:off`: 0 = on, so they start lit) |
| `furn:monstera`, `snake_plant`, `fern`, `succulent`, `orchid`, `bamboo_vase`, `hanging_plant` | Monstera, Snake Plant, Fern, Succulent, Orchid, Bamboo in a Vase, Hanging Plant | Group `furn:plants`; white pots (succulent: terracotta); the hanging plant hangs from the block above (no collision) | Flower pot + jungle sapling / sugar cane / fern / cactus / blue orchid; glass + bamboo; flower pot + vine + string | Decor |
| `furn:coffee_table` + `_<oak/walnut/birch/white/sage/blue/grey/charcoal>`, `furn:round_coffee_table_<oak/walnut/white/charcoal>`, `furn:glass_coffee_table_<chrome/black/brass>` | ... Coffee Table | Low tables, top at 7 px like the couch seat (lower shelf on the square ones; glass top and shelf on the glass ones, whole block blends) | Plain: `PPP / S_S` (planks, sticks) -> 1; finishes: plain coffee table + the finish item (planks or dye, as for the cabinets); round: coffee table + stick; glass: 2 glass panes + iron, others chrome + dye / gold nugget | Things with `furn:rest` sink onto it |
| `furn:table_lamp_<white/light_grey/black/blue/green/pink/yellow/red>`, `furn:desk_lamp_<chrome/black/brass>`, `furn:floor_lamp_<metal>`, `furn:arc_lamp_<metal>`, `furn:tripod_lamp_<oak/walnut/white>` | ... Table Lamp, Desk Lamp, Floor Lamp, Arc Lamp, Tripod Lamp | Fabric shade glows while on; floor, arc and tripod lamps are up to 29 px tall (model only, collision stays in the block); the arc lamp reaches forward over a couch | Table: wool + torch + clay ball; desk: iron + torch + nugget; floor: white wool + torch + 2 iron; arc: floor lamp + iron; tripod: white wool + torch + 3 sticks; other colours: chrome / oak one + dye / gold nugget / dark oak planks | `furn:lamp` (start on, tap = off / on, `furn:off`), light 10-14; table and desk lamps also `furn:rest` |
| `furn:fiddle_leaf_fig`, `rubber_plant`, `peace_lily`, `cactus_plant`, `areca_palm` | Fiddle Leaf Fig, Rubber Plant, Peace Lily, Tall Cactus, Areca Palm | More plants in the Plants group, some up to 24 px tall | Sapling / plant + flower pot (see recipes) | Decor |
| `furn:olive_tree`, `lemon_tree`, `cherry_blossom_tree`, `palm_tree`, `money_tree`, `bonsai` | Olive / Lemon / Cherry Blossom / Palm / Money Tree, Bonsai | Indoor trees in big pots, up to 28 px; the bonsai is small | Sapling + flower pot (palm: + sand) | Bonsai: `furn:rest` |
| `furn:rose_vase_<red/pink/white/yellow>`, `furn:tulip_vase_<red/yellow/pink/purple/orange>`, `furn:hydrangea_<blue/pink/purple>`, `furn:sunflower_vase`, `lavender_pot`, `daisy_pot`, `bouquet` | ... Roses, ... Tulips, ... Hydrangea, Sunflowers, Lavender, Daisies, Flower Bouquet | Flowers in vases and pots; material `bloom` is the flower colour (roses and bouquet in glass, so they blend) | First colour from the vanilla flower + bottle / pot / bowl; others + dye | `furn:rest` |
| `furn:pillow_<16 couch colours>`, `furn:pillow_<stripes/check/heart/star>`, `furn:blanket_<cream/grey/red/blue/green/pink/plaid_red/plaid_blue>` | ... Pillow, ... Blanket | Throw pillow (leans at the back); folded blanket on the floor or a table, **thrown over the seat** when placed on a couch (`blanket_draped` model); no collision | Wool + feather (patterns: white wool + feather + dye); blanket: 2 wool + string | `furn:rest` |
| `furn:fireplace_<stone/brick/white>`, `furn:wood_stove` | Stone / Brick / White Fireplace, Wood Stove | **Multi-blocks**: fireplace 2 wide x 2 high (firebox, logs, mantel with candles and a clock, chimney breast above), wood stove 1 x 2 (iron stove, pipe up to the ceiling). Bones `body`, `logs`, `fire` in every cell (empty where unused); `fire` shows when `furn:on` = 1, the bottom row then gives light 13 (stove 11) | Campfire + 5 cobblestone / 5 bricks; white = brick fireplace + white dye; stove = campfire + 4 iron | `furn:fireplace`: tap = light / put out (all cells); lit + holding raw meat, fish, potato or kelp = cook one (`COOKED`, ready after `COOK_TICKS`, into your inventory). Ticks (every 10): `furn:fire_flame` in the firebox, `furn:chimney_smoke` up the chimney: it comes out above the highest block over the chimney (`getTopmostBlock`, at most `CHIMNEY_MAX_RISE` up), so indoors it rises above the roof and never into the room; crackle |
| `furn:chimney_<stone/brick/white/pipe>` | Stone / Brick / White Chimney, Stove Pipe Chimney | Roof chimney stack. Stone / brick / white: **2 x 1 multi-block** like the fireplaces (16 x 10 px stack centred on the seam; models `chimney_left` / `chimney_right`, component `furn:chimney_wide` in the multi-block loop); pipe: 1 block, 4 x 4 with a rain cap (`furn:chimney`). Bone `crown` shows only on the top of a stack (`furn:under` = 0) | 2 cobblestone / 2 bricks / 2 iron + flint; white = brick chimney + white dye | placeBigTv / breakBigTv (and `furn:chimney` for the pipe) re-cap the stack. Placed facing the same way as the fireplace, clicking above its left half, it lines up exactly; smoke comes out of its middle. A lit fireplace sends its smoke out of a chimney that is the topmost block over one of its top cells, or one block further back; otherwise above the roof |

## Where things live

| Here (Living Room) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the living room groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (models only these blocks use) | Models also used by blocks in other add-ons |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Living-Room` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- New blocks for this room: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Living-Room <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
