# Minecraft-Mods/Cooper-City-Bathroom

**What:** Bedrock add-on with **the bathroom** of Cooper City (`furn:` blocks): toilets that flush, sinks, bathtubs and showers in several styles and colours, shower tray and glass, bathroom, wall and mirror cabinets in 8 finishes, a frosted bathroom window, toilet paper holders, towels and bath mats, bathroom accessories and spa pieces. 94 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`).
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City Core 2026-12-21; works in game after the split (2026-12-21).

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Bathroom-BP` / `Cooper-City-Bathroom-RP`.
- BP header `38ff3a85-5e1e-4864-b647-fba624a261ca`; RP header `e57d86b0-c728-4309-974e-79caab639f42`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.
- `furn:shower_tray`, `furn:shower_glass` and `furn:bathroom_window` are in no creative group (moved by ID with `move-to-room.mjs`).

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete; colours and cabinet finishes as listed in Core).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:toilet_paper_holder_<chrome/black/brass>`, `furn:toilet_paper_stand_<metal>` | ... Toilet Paper Holder / Stand | Holder on the wall (back of the block, like the sconce); free-standing stand with spare rolls | Chrome: iron + paper (stand: + 2 paper); black / brass: chrome + black dye / gold nugget | Decor |
| `furn:towel_bar_<colour>`, `furn:bath_mat_<colour>`: `teal`, `white`, `grey`, `pink`, `blue`, `yellow`; `furn:towel_stack` | ... Towel on a Bar, ... Bath Mat, Stack of Towels | Towel over a wall bar; flat mat (no collision); three folded towels | Bar: iron + wool of the colour (teal: cyan); mat: carpet + string; stack: white + cyan + pink wool | Decor (group `furn:towels`) |
| `furn:soap_set`, `hamper`, `bathroom_scale`, `toilet_brush`, `plunger`, `rubber_duck` | Soap and Toothbrushes, Laundry Hamper, Bathroom Scale, Toilet Brush, Plunger, Rubber Duck | Group `furn:bath_accessories` with the toilet paper | Glass bottle + slime ball; 3 bamboo + white wool; iron + stone pressure plate; stick + string + flower pot; stick + bowl + red dye; yellow dye + feather | Hamper lid opens (`furn:open`). `furn:fun`: the duck squeaks (`DUCK_SOUND`, `DUCK_PITCH`), the scale shows a silly `SCALE_MESSAGES` line |
| `furn:candles`, `bath_salts`, `spa_stones`, `diffuser`, `bath_bombs`, `spa_tray` | Candles, Bath Salts, Spa Stones, Aroma Diffuser, Bath Bombs, Spa Tray | Group `furn:spa` | 3 candles; glass bottle + sugar + pink dye; 2 cobblestone + candle; glass bottle + 2 sticks; bowl + sugar + pink dye; bamboo + white wool + poppy | Candles are lit when placed (light 10), tap = out / lit (`furn:lamp`, `furn:off`). Diffuser: tap = puffs of steam (`furn:fun`) |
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

## Where things live

| Here (Bathroom) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the bathroom groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (models only these blocks use) | Models also used by blocks in other add-ons |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Bathroom` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- New blocks for this room: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Bathroom <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
