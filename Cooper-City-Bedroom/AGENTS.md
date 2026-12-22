# Minecraft-Mods/Cooper-City-Bedroom

**What:** Bedrock add-on with **the bedroom** of Cooper City (`furn:` blocks): single and double beds in 8 colours and bunk beds, 2 blocks long, that you can sleep in; nightstands and dressers in the 8 cabinet finishes; 2-high wardrobes; clothes racks. 46 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`).
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City Core 2026-12-21; works in game after the split (2026-12-21).

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Bedroom-BP` / `Cooper-City-Bedroom-RP`.
- BP header `4ae2d13d-4db6-4395-93e7-d56436dd2323`; RP header `967a4c79-6c73-4fb8-aded-394321ae3d40`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete; colours and cabinet finishes as listed in Core).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:single_bed_<white/grey/blue/light_blue/pink/purple/green/red>`, `furn:double_bed_<same>`, `furn:bunk_bed_<oak/white/charcoal>` | ... Bed, ... Double Bed, ... Bunk Bed | **Multi-blocks lying down**: 2 deep (foot where you click, head further away); double beds 2 wide, bunk beds 2 high (ladder at the front left). `bigTvShape()` has a depth `d` now (`MULTI_BLOCKS` in `main.ts`). Oak frames (double: walnut), bedding colour per bed (`bedding_<c>`) | Single: 2 wool + 3 oak planks; double: 2 singles; bunk: 2 blue singles + ladder (others + dye) | `furn:bed`: tap at night = morning (`world.setTimeOfDay`) + spawn point (`player.setSpawnPoint`); in the day: spawn point + sit (`SEAT_HEIGHT`) |
| `furn:nightstand_<8 cabinet finishes>`, `furn:dresser_<same>` | ... Nightstand, ... Dresser | Full block; the top drawer slides out when tapped (`furn:open`, bones `drawer` / `drawer_open`) | Oak: chest + oak slab (dresser: 2 chests + slab); others: oak one + finish item | Open / close |
| `furn:wardrobe_<8 cabinet finishes>`, `furn:clothes_rack_<chrome/black/oak>` | ... Wardrobe, ... Clothes Rack | Wardrobe: 1 x 2 multi-block, two doors swing open together (`furn:fridge` component), clothes on hangers and shoes inside. Rack: 26 px tall, rail with hangers | Wardrobe: 2 chests + 2 sticks (others + finish item); rack: 3 iron + string / 4 sticks + string / chrome + black dye | Wardrobe: open / close. Rack: `furn:clothes` cycles shirts -> dresses -> jackets -> empty |

## Where things live

| Here (Bedroom) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the bedroom groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (models only these blocks use) | Models also used by blocks in other add-ons |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Bedroom` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- New blocks for this room: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Bedroom <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
