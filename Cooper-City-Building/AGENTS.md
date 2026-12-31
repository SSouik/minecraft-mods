# Minecraft-Mods/Cooper-City-Building

**What:** Bedrock add-on with **the building parts** of Cooper City (`furn:` blocks): fieldstone, red brick and white brick blocks, stairs and shingled roofs to match the fireplaces; windows in white vinyl, wood and black metal (1x1, tall, sliding, picture); front doors in red, white, sage, oak and modern black; roof blocks (a full block with the shingles on top) in the three materials; outdoor lights (2026-12-28): porch lanterns, a lamp post, path lights, porch ceiling lights and a flood light that come on at dusk and go off at dawn by themselves. 37 blocks.
**Why:** Cooper City was split into one add-on per room on 2026-12-21 so no pack grows too big for the iPad (budgets: `npm run size`).
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work and Core has their block textures and the shared models. The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; every change to `packs/` adds a line under `## Unreleased` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** split out of Cooper City Core 2026-12-21; works in game after the split (2026-12-21).

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Building-BP` / `Cooper-City-Building-RP`.
- BP header `d717b91a-86c5-4342-9ca9-22c0f91b1a53`; RP header `ce432b2e-f1c4-4a8d-a2c1-546398f61177`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10.

## Blocks

Same conventions as Core (matching item per block, facing, recipes always unlocked, `B`/`W` = black / white concrete; colours and cabinet finishes as listed in Core).

| Id | Name | Does | Recipe | Interact (right-click / tap) |
|---|---|---|---|---|
| `furn:<stone/brick/white>_masonry`, `furn:<same>_masonry_stairs`, `furn:<same>_roof` | Fieldstone / Red Brick / White Brick, ... Stairs, ... Roof | Building blocks in the fireplace textures. Masonry: plain solid cube (`minecraft:geometry.full_block`; a block needs both geometry and material_instances, even a cube), no facing. Stairs: low step at the front, high at the back (straight only; no upside-down or corner shapes). Roof: brick triangle rising away from the player under a 1 px stepped slope of `furn_shingles` (slate), half-pixel overhang at the sides; two back to back make a gable. Stairs and roof have 2 collision boxes so you can walk up them | 4 cobblestone / 4 bricks + clay ball = 4; white = 4 red brick + white dye = 4; stairs = 3 blocks = 4; roof = 2 blocks + black dye = 4 | Building blocks |
| `furn:<stone/brick/white>_roof_block` | Fieldstone / Red Brick / White Brick Roof Block | A full block of the material with the roof's shingle layer on top (model `masonry_roof_block`: body 0-15 px, shingles 15-16.5 px like the roof's ridge, no overhang), no facing: flat stretches between and beside the roof pieces | 4 blocks + black dye = 4 | Building block |
| `furn:window_<vinyl/wood/metal>`, `furn:tall_window_<same>`, `furn:wide_window_<same>`, `furn:picture_window_<same>` | White Vinyl / Wooden / Black Metal Window, ... Tall Window, ... Sliding Window, ... Picture Window | Pane in the middle of the block (z -1..1) with a sill in front, clear glass (`furn_glass_clear`, so the whole block is `blend`). Window 1x1 and tall 1x2: lower sash slides up behind the upper (`lower` / `lower_open`). Wide 2x1: left pane slides behind the right (`sash` / `sash_open`). Picture 2x2: one fixed pane (`furn:multi`, nothing to tap). Multi-blocks via MULTI_BLOCKS | Vinyl: 2 glass panes + white dye; wood: 2 panes + 2 sticks; metal: 2 panes + iron nugget + black dye. Tall = 2 windows; sliding = 2 windows + pane; picture = 4 windows | Window: `furn:open`; tall / sliding: `furn:fridge` (all cells together); sounds in `OPEN_SOUNDS` |
| `furn:front_door_<red/white/sage/oak/black>` | Red / White / Sage / Oak / Modern Black Front Door | 1 x 2 multi-block, leaf in the middle of the block, hinge on the viewer's left. Styles (models `front_door_<style>_bottom/top`): classic raised panels and a brass knob (red, white, sage), oak with a 4-light window and 2 panels, modern black with a glass strip and a long bar handle (those two are `blend`). Bones `door` / `door_open` (the open leaf is the closed one turned 90 degrees, swinging away from the player into the house); an extra `furn:open` permutation moves the collision to the hinge side so you can walk through | Oak door (`minecraft:wooden_door`) + red / white / green dye; oak door + glass pane (oak); iron door + glass pane (black) | `furn:fridge`: tap opens / closes both cells; wooden door sounds (iron for black) in `OPEN_SOUNDS` **Open, it has no collision at all** (`minecraft:collision_box: false`, 2026-12-24; the selection box stays, so it is still tapped shut): the game's pathfinder takes a custom block with any collision for a wall, and Cooper City Life's townspeople must find a way through an open door. Closed it is solid as before. Townspeople open and close these doors through Core's `townspeople.ts` (`../Cooper-City-Life/AGENTS.md`, "Front doors"); `npm test` and the GameTest `cooper-city-life:townsperson_finds_its_way_through_an_open_front_door` fail if the open door gets a collision box again. |
| `furn:porch_lantern_<black/brass>`, `furn:lamp_post_black`, `furn:path_light_<black/brass>`, `furn:porch_ceiling_light_<black/brass>`, `furn:flood_light_black` (2026-12-28) | Black / Brass Porch Lantern, Black Lamp Post, ... Path Light, ... Porch Ceiling Light, Black Flood Light | **Outdoor lights.** Porch lantern: a coach lantern on a wall bracket (back of the block on the wall, like the sconce). Lamp post: **1 x 3 multi-block** (MULTI_BLOCKS `furn:lamp_post_`, models `lamp_post_bottom/middle/top`), lantern on top; only the top cell gives light. Path light: a short bollard. Porch ceiling light: a flush drum that hangs from the block above (no facing). Flood light: two lamp heads on a wall bracket. Material `glow` = `furn_lantern_on/off` (new, Core) or `furn_bulb_on/off` (flood light lens). Light when on: lantern 13, lamp post 15, path 11, porch ceiling 13, flood 15. States `furn:on`, `furn:manual` (0 = auto, the default), the lamp post also `furn:cell`. Only the post and the path light have collision | Shapeless: lantern + iron nugget + black dye (black lantern) / + gold nugget (brass); lamp post shaped lantern over 2 iron bars; path light: glowstone dust + iron ingot + black dye / + gold ingot = 2; porch ceiling: glass pane + glowstone dust + iron nugget + black dye / + gold nugget; flood light: redstone lamp + iron ingot + black dye | `furn:outdoor_light` (Core's `src/outdoorlights.ts`): a tap switches on / off and makes it **manual**; **sneak + tap** puts it back on **auto** (on at dusk, off at dawn) with a message. See "Outdoor lights" below |

## Outdoor lights (2026-12-28)

- **Auto without ticking blocks:** Core keeps a list of placed outdoor lights in the world dynamic property `furn:outdoor_lights` (added on place, also by build kits; dropped on break, or when the spot no longer holds one). Every 3 s it reads the time of day; only when it crosses dusk (12500) or dawn (23500), and once after the world loads, it switches the loaded auto lights, at most 64 per check; lights in unloaded chunks switch when they load. At most 1200 lights on the list; a light placed when it's full starts manual. Tunables at the top of `../Cooper-City-Core/src/outdoorlights.ts`.
- **Test seam:** `/scriptevent furn:lights_time <0-23999>` makes the lights believe it is that time and checks at once; `off` goes back to the real time.
- **GameTests** (`../gametest/src/cooper-city-outdoor-lights.ts`): `<light>_switches` per light (sealed stone room: tap = on and lit, tap = off and dark, both manual; measured light next to it: lanterns and porch ceiling 12, lamp post and flood 14, path 10), `lamp_post_places_in_all_four_facings` (3 cells, breaking bottom / middle / top removes all), `lamp_post_needs_room`, `outdoor_lights_come_on_at_dusk` (own batch `cooper-city-outdoor-lights`: noon all off, dusk all on, dawn all off, a tap keeps the lantern manual through dawn and dusk, sneak + tap brings auto back).
- **Not visible to the GameTests:** that a real player's sneak + tap with an empty hand reaches the light (the simulated player's does; in Bedrock sneak + tap with a block in hand places the block instead), that the wall pieces sit flat on the wall and face out, how the glow looks lit and unlit, and that the light feels bright enough outside at night.

## Where things live

| Here (Building) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` (the building groups) | The script, every block texture (`terrain_texture.json`, `textures/blocks/`) |
| `packs/RP/models/blocks` (models only these blocks use) | Models also used by blocks in other add-ons |
| `packs/RP/textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs`, `art/make-textures.mjs`: they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Building` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- New blocks for this room: generate them (they land in Core), then move their group here with `node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Building <group>`; see "Rooms" in `../Cooper-City-Core/AGENTS.md`.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
- `../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
