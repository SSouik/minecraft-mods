# Minecraft-Mods/Cooper-City-Game-Room

**What:** Bedrock add-on with **the game room** of Cooper City (`furn:` blocks): gaming PCs, gaming laptops and desks, game, handheld and retro consoles, 2-high arcade machines, phones and tablets, gaming chairs, headsets and controllers, all generic and in several colours; screens switch on. 55 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`).
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City Core 2026-12-21; works in game after the split (2026-12-21).

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Game-Room-BP` / `Cooper-City-Game-Room-RP`.
- BP header `7bd7b9d4-8b6b-4f12-84cc-f1e87d254c1e`; RP header `bbf9e43f-fbad-4496-8e3b-bf5df0af4d79`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete; colours and cabinet finishes as listed in Core).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:gaming_pc` | Gaming PC | Monitor + RGB tower + keyboard + mouse on one block (put it on a table); light 6 when on | `BGB / IRI / BLB`, L = glowstone dust -> 1 | On/off: game on screen, rainbow glass and keys |
| `furn:game_console` | Game Console | Console with a controller; blue LED, light 3 when on | `BRB / NBN`, N = stone button -> 1 | On/off |
| `furn:tablet` (was `furn:ipad`) | Silver Tablet | Tablet on a stand | `IGI / IRI` -> 1 | Cycles off -> home -> game -> pig video, with a chat message (`furn:screen` 0-3) |
| `furn:phone` (was `furn:iphone`) | Black Phone | Small phone (half size since 2026-12-21) in a dock | `B / G / R` (one column) -> 1 | Same as the tablet |
| `furn:gaming_pc_<white/pink/blue/red/purple>`, `furn:game_console_<white/red/blue/purple>`, `furn:phone_<white/pink/blue/red/purple/green>`, `furn:tablet_<grey/pink/blue/purple>` | ... Gaming PC / Game Console / Phone / Tablet | Colour variants cloned from the originals (PC, console, phone: whole case; tablet: back and stand) | Original + dye | Same as the original |
| `furn:gaming_laptop_<black/silver/red/blue>` | ... Gaming Laptop | Open laptop, game on screen, RGB keyboard | Black: gaming PC + iron ingot; others: black + dye (silver: light grey) | On/off (`furn:power`), light 5 |
| `furn:gaming_desk_<black/white>` | ... Gaming Desk | Full block high, so a PC or laptop fits on top; RGB strip on the front edge and under the top | Black: `BBB / SRS / S_S` (S stick, R redstone); white: black + white dye | On/off: RGB glows, light 6 |
| `furn:handheld_console_<black/red/blue/pink/green>` | ... Handheld Console | Handheld with coloured grips on a little stand | Black: game console + glass pane; others: black + dye | On/off: game on screen |
| `furn:retro_console_<grey/black>` | ... Retro Console | Boxy console with a cartridge and a wired controller | Grey: game console + clay ball; black: grey + black dye | On/off: LED |
| `furn:arcade_machine_<red/blue/purple/black>` | ... Arcade Machine | **1 x 2 multi-block** (`furn:cell`, like the fridge; `furn:big_tv` component, `bigTvShape()` in `main.ts`): joystick and buttons below, screen and glowing marquee on top | Red: `PGP / BRB / PPP` (oak planks, glass pane, stone button, redstone); others: red + dye | Tap either half: on/off on both (game on screen, rainbow marquee, light 8) |
| `furn:gaming_chair_<black/red/blue/green/pink/purple/white>` | ... Gaming Chair | Racing-style chair on wheels, wings and headrest in a trim colour | Black: `W__ / WWW / _I_` (black wool, iron); others: black + dye | Sit (`SEAT_HEIGHT` 0.45) |
| `furn:gaming_headset_<black/red/blue/pink>`, `furn:controller_<black/white/red/blue>` | ... Gaming Headset, ... Controller | Headset on a stand; controller lying flat | Headset: iron + black wool + redstone; controller: 2 stone buttons + redstone; others: black + dye | Decor |

## Where things live

| Here (Game Room) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the game room groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (models only these blocks use) | Models also used by blocks in other add-ons |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Game-Room` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- New blocks for this room: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Game-Room <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
