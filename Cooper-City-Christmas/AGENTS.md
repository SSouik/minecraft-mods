# Minecraft-Mods/Cooper-City-Christmas

**What:** Bedrock add-on with **Christmas for Cooper City** (`furn:` blocks): Christmas trees whose string lights switch on and off, presents that rattle when tapped, stockings for the fireplace, a lit wreath, string lights for walls, a snowman, milk and cookies for Santa, a big candy cane and a gingerbread house. 19 blocks.
**Why:** Ready for the kids on Christmas morning (2026-12-25). Its own add-on like every Cooper City room, so it can be turned off after the holidays without touching the rest.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script makes these blocks work (`furn:lamp`, `furn:fun` with `CHRISTMAS_FUN`) and Core has their block textures (`xmas_*`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-22; GameTests pass (lights switch, fun taps); not yet seen in game.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`). Behaviours come from Core's custom components: see Core's AGENTS.md ("How it works").
- Deploys as `Cooper-City-Christmas-BP` / `Cooper-City-Christmas-RP`.
- BP header `7ec56d7b-63b3-4e44-93cd-f51e3e2e68c8`; RP header `b66f377a-89da-4f9c-bb96-e6aeb7263533`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats as in Core: blocks 1.26.60, items 1.26.70, recipes 1.20.10. Creative groups `furn:christmas`, `furn:christmas_presents`, `furn:christmas_stockings`.
- Pack icon (picked by the kids 2026-12-22): Christmas Eve, stockings on the fireplace, a lit tree and presents; `christmasPackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.

## Blocks

Same conventions as Core (matching item per block, facing the player, recipes always unlocked). Lights work like the living room lamps: `furn:lamp`, state `furn:off` (0 = lit, so they start lit), the bulbs and star glow (`face_dimming` off) and give light only while lit. Wall pieces sit at the back of the block like the wall sconce, so they end up against the wall that was clicked; no collision.

| Id | Name | Does | Recipe | Tap |
|---|---|---|---|---|
| `furn:christmas_tree` | Christmas Tree | Cone tree up to 29 px (model only, collision stays in the block): red skirt, baubles (red, gold, silver), multicolour bulbs, gold star. Light 12 when lit | `_G_ / LDL / LWL`: gold ingot, spruce leaves, glowstone dust, red wool | Lights off / on (`furn:lamp`) |
| `furn:snowy_christmas_tree` | Snowy Christmas Tree | The same tree with snow on every tier and white tips | Christmas Tree + snowball | Lights off / on |
| `furn:tabletop_christmas_tree` | Little Christmas Tree | 16 px tree in a red pot with a gold rim; fits on tables. Light 9 | Spruce sapling + flower pot + glowstone dust | Lights off / on |
| `furn:present_<red/green/blue/gold/striped>` | Red ... Striped Present | Wrapped box with a ribbon each way and a bow. Shapes: red and striped 10 x 9 x 10, green and gold tall 8 x 12 x 8, blue flat 13 x 6 x 11. Papers: red polka dots, green little trees, blue snowflakes, shiny gold, candy stripes | 2 paper + string + red / green / blue dye, gold nugget, or red + white dye | `furn:fun`: it rattles (no peeking!) |
| `furn:present_stack` | Stack of Presents | Red, green and blue presents stacked, bow on top | Red + Green + Blue Present | `furn:fun` |
| `furn:stocking_<red/green/blue/striped>` | Red ... Striped Stocking | Hangs on the wall from a brass hook, white fur cuff and toe, a candy cane peeking out. Place them on the front of a fireplace's mantel | 2 wool of the colour (striped: red + white) + white wool + string | `furn:fun`: something's inside |
| `furn:wreath` | Christmas Wreath | Green ring on the wall with red berries, a red bow and six little bulbs. Light 8 when lit | 4 spruce leaves + sweet berries + red dye + glowstone dust | Lights off / on |
| `furn:string_lights` | String Lights | A sagging wire with four bulbs (red, yellow, blue, green) on the wall; the wire meets the next block's at the edges, so a row along a wall is one strand. Light 10 | 2 string + glowstone dust -> 3 | Lights off / on |
| `furn:snowman` | Snowman | Three snowballs (26 px tall), coal eyes and buttons, carrot nose, top hat, red scarf, stick arms | 3 snow blocks + carrot + coal | `furn:fun`: brrr, snowflakes |
| `furn:santa_cookies` | Milk and Cookies for Santa | Plate of chocolate chip cookies and a glass of milk, for a table | 2 cookies + glass bottle | `furn:fun` |
| `furn:candy_cane` | Big Candy Cane | Red and white striped cane, a block tall, for the yard | 2 sugar + red dye + white dye | `furn:fun`: minty |
| `furn:gingerbread_house` | Gingerbread House | Small house for a table: icing on the eaves and ridge, candy on the roof, a red door, iced windows, chimney | 2 wheat + cocoa beans + sugar + egg | `furn:fun` |

## Where things live

| Here (Christmas) | In Core |
|---|---|
| `packs/BP/blocks`, `items`, `recipes`, `item_catalog` | The script (`CHRISTMAS_FUN` in `src/main.ts`: the sound, particle and messages per piece), every block texture (`xmas_*` in `terrain_texture.json`) |
| `packs/RP/models/blocks` (models only these blocks use), `textures/items` + `item_texture.json` (icons), `blocks.json` (sounds), `texts/en_US.lang` | `art/make-models.mjs` ("Cooper City Christmas" section), `art/make-textures.mjs` (`XMAS` colours, `PRESENTS`, `STOCKINGS`, `XMAS_ICONS`): they write this add-on's models and icons **into this add-on** (`art/route.mjs`) |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Christmas` (deploy both; these blocks need Core's script). Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` runs `cooper-city:<tree / wreath / string_lights>_lights_switch` (each sealed in a stone room: tap = off and dark, tap = lit again) and `cooper-city:christmas_fun_taps`; `npm test` checks that every `furn:fun` block has an entry in Core's script.
- Changed a model or icon: edit the generators in `../Cooper-City-Core/art/` and rerun them.

## Check in game

Not visible to the GameTests: that the wall pieces (stockings, wreath, string lights) face out from the wall and sit flat against it, that a row of string lights reads as one strand, how the glowing bulbs and star look lit and unlit, the snowman's snowflakes (`minecraft:snowflake_particle` from script), and that the tall trees don't clip into a ceiling 2 blocks up.

## Related

- `../Cooper-City-Core/AGENTS.md` — how the furniture works, the Rooms rules
- `../Cooper-City-Living-Room/AGENTS.md` — fireplaces (for the stockings) and the lamps the lights copy
- `../AGENTS.md` — "Cooper City bundle" plan, build and PR routine
