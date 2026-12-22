# Minecraft-Mods/Cooper-City-Kitchen

**What:** Bedrock add-on with the **kitchen and dining room** of Cooper City (`furn:` blocks): dining tables and chairs, fridges, stoves, cooktop cabinets, kitchen base cabinets with five countertops, dishwashers, microwaves, kitchen and outdoor garbage cans, bar stools, coffee machines, toasters, blenders, knife blocks, counter decor and utensils. 159 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`). The kitchen came first; Cooper City Food will build on it.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work (open, sit, switch on, multi-block fridges) and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning Kitchen on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City 2026-12-21; works in game after the split (2026-12-21): Core's script drives these blocks from the other pack.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components (`furn:open`, `furn:fridge`, `furn:seat`, `furn:power`, `furn:stove`, `furn:gadget`, ...): see Core's AGENTS.md.
- Deploys as `Cooper-City-Kitchen-BP` / `Cooper-City-Kitchen-RP`.
- BP header `7a8b7e35-dc8a-452b-a878-beb3ff5613ec`; RP header `f035c436-18f8-45ff-8755-2219df4c1795`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:dining_table`, `furn:dining_table_<finish>` (8) | Classic / White ... Charcoal Dining Table | Full-block table, no rotation | `PPP / S_S / S_S` -> 1; finishes: shapeless classic + finish item | none |
| `furn:dining_chair`, `furn:dining_chair_<finish>` (8) | Classic / White ... Charcoal Dining Chair | Chair with a red cushion | `P__ / PPP / S_S` -> 2; finishes: shapeless | Sit |
| `furn:fridge_<colour>`: `steel`, `black`, `grey`, `white`, `sage`, `blue`, `charcoal` (7) | Steel ... Charcoal Fridge | **1 x 2 multi-block** (same code as the big TVs, `furn:cell` 0 bottom / 1 top). Doors hide when open, the swung door shows at the hinge, shelves with food inside | Steel: `III / ICI / III` (C ice); others: steel + dye (charcoal: + charcoal) | Open/close both doors (`furn:open`) |
| `furn:stove_<colour>` (7 appliance colours) | Steel ... Charcoal Stove | Freestanding stove: oven with a dish inside, glass top with 4 burners, knobs, backguard | Steel: `III / IFI / III` (F furnace); others: steel + dye | Tap the **top**: burners on/off (`furn:on`, glowing texture, light 7). Tap any other side: oven door folds down (`furn:open`). Component `furn:stove` |
| `furn:cooktop_<finish>` (8 cabinet finishes) | White ... Charcoal Cooktop Cabinet | Base cabinet with stone counter and glass cooktop; pots and pans inside | Shapeless: chest + furnace + the finish item (none for white; oak / dark oak / birch planks; green / blue / gray / black dye) | Same as the stove: top = burners, front = cupboard doors |
| `furn:kitchen_cabinet_<finish>_<top>` (8 cabinet finishes x 5 tops: `white_marble`, `black_marble`, `bamboo`, `white`, `black`; 40) | ... Kitchen Cabinet, ... Top | Base cabinet (model `kitchen_cabinet`): countertop (`top` material, textures `furn_marble`, `furn_marble_black`, `furn_bamboo`, `furn_solid_white`, `furn_solid_black`) with a half-pixel front overhang, a drawer front, two doors that swing out (`door` / `door_open`), plates and cups inside, toe kick. Groups `furn:kitchen_<top>` | Shapeless: chest + the finish item (as the cooktop) + quartz block / polished blackstone / bamboo planks / white concrete / black concrete | Open / close (`furn:open`, wooden door sounds) |
| `furn:dishwasher_<colour>` (7) | ... Dishwasher | Under-counter, stone top; door folds down to plates and cups | Steel: `III / IBI / III` (B bucket); others: steel + dye | Open/close (`furn:open`) |
| `furn:microwave_<colour>` (7) | ... Microwave | Small, sits on a counter; door hinged on the left; plate and food inside | Steel: `III / GRI / III` (G glass pane, R redstone); others: steel + dye | Open/close; closing goes "ding" (`random.orb`) |
| `furn:garbage_can_<colour>` (7) | ... Garbage Can | Kitchen pedal can, black bag inside | Steel: `III / I I / III`; others: steel + dye | Lid opens (stands up at the back) |
| `furn:outdoor_garbage_can_<colour>`: `grey`, `black`, `green`, `blue` | ... Outdoor Garbage Can | Wheeled bin, lid hinged at the back | Grey: grey garbage can + minecart; others: grey + dye | Lid opens |
| `furn:bar_stool_<finish>` (8), `furn:metal_bar_stool_<chrome/black/brass>` (3) | ... Bar Stool, ... Bar Stool with Back | Wooden stool with a footrest; metal stool on one pole with a padded seat and back | Oak: `PPP / S S / S S` (oak planks, sticks); other finishes: oak + planks or dye. Chrome: `LLL / _I_ / _I_` (leather, iron); black / brass: chrome + black dye / gold nugget | Sit (`furn:seat`, `SEAT_HEIGHT` 0.55 / 0.6) |
| `furn:coffee_machine_<colour>`, `furn:toaster_<colour>`, `furn:blender_<colour>` (7 appliance colours each) | ... Coffee Machine / Toaster / Blender | Counter-top. Coffee: mug under the spout. Toaster: two slices, lever on the right. Blender: see-through jug with fruit | Steel: coffee `III / ICI / I I` (cocoa beans), toaster `IWI / III` (wheat), blender `G G / G G / IRI` (glass, redstone); others: steel + dye | `furn:gadget`, state `furn:step`: tap = start (1: coffee pours / lever down / blending), after `GADGETS[style].ticks` it is done (2: full mug, toast pops up, smoothie; steam for coffee and toast), tap again = drink / eat (0, action-bar message) |
| `furn:knife_block_<oak/walnut/birch/charcoal>` | ... Knife Block | Wooden block with knife handles | Planks + iron ingot + stick; charcoal: oak + black dye | Decor |
| `furn:fruit_bowl`, `herb_pots`, `flower_vase`, `canisters`, `bread_box`, `cake_stand`, `paper_towel_holder`, `spice_rack`, `cookbooks` | Fruit Bowl, Herb Pots, Flower Vase, Canisters, Bread Box, Cake on a Stand, Paper Towels, Spice Rack, Cookbooks | Counter decor (group `furn:counter_decor` with the knife blocks) | Shapeless, cheap: bowl + apple, flower pot + wheat seeds, glass bottle + poppy, glass bottle + sugar, bread + oak planks, cake + glass pane, paper + stick, oak planks + glass bottle, 3 books | `furn:fun` (not the knife blocks): a sound, sometimes a particle (steam, sparkles) and a message, from `KITCHEN_FUN` in Core's script |
| `furn:utensil_holder`, `frying_pan`, `cooking_pot`, `kettle`, `cutting_board`, `mixing_bowl`, `dish_rack`, `mugs`, `plate_stack` | Cooking Utensils, Frying Pan with Eggs, Cooking Pot, Kettle, Cutting Board, Mixing Bowl, Dish Rack, Coffee Mugs, Stack of Plates | Utensils (group `furn:utensils`); they sit on whatever block is below, e.g. a pot on the stove | Shapeless: flower pot + stick, iron ingot + egg, 2 iron ingots + bowl, bucket + iron nugget, oak planks + carrot, bowl + egg + wheat, iron bars + bowl, brick + bowl, 3 bowls | Frying pan, cooking pot, kettle, mixing bowl: `furn:gadget` like the toaster (`furn:step` 0 -> 1 cooking -> 2 done -> tap serves -> 0; while cooking a sound and particle every 10 ticks: pan sizzles and smokes (bones `raw` step 1, `eggs` step 2), pot bubbles and steams (`lid` step 0, `lid_open` + `soup` steps 1-2), kettle hisses then whistles, bowl whisks (`whisk_mix` step 1, `batter` steps 1-2)). The others: `furn:fun` (sound, particle, message) |

## Where things live

| Here (Kitchen) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the 14 kitchen groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (35 kitchen-only models) | Models also used by Core blocks |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write kitchen models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Kitchen` (deploy both; the kitchen needs Core's script). Agents deploy only via the user's Terminal panel.
- New kitchen blocks: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Kitchen <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a kitchen model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them. The pack icon (a big frying pan with eggs, 2026-12-22) is `kitchenPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
