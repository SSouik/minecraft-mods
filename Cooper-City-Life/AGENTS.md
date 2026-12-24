# Minecraft-Mods/Cooper-City-Life

**What:** Bedrock add-on with **the people and money of Cooper City** (`furn:`): the townsperson (`furn:townsperson`, a friendly custom human with 12 looks, a first name and a hello when tapped), its spawn egg, and the Cooper Coin (`furn:cooper_coin`).
**Why:** Samuel and the kids want a town that is lived in: townspeople who will work jobs (farmer, barista, grocer) in shops and on farms, paid for with Cooper Coins. This is layer 1 (2026-12-23): the people and the coin. Jobs, shops and earning come in later PRs; build kits (self-building houses and shops) are a separate add-on.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script names the townspeople and makes them answer a tap (`src/townspeople.ts`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-23; GameTests pass; not yet seen in game (see "Check in game"). Released after v1.0.0.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`): `../Cooper-City-Core/src/townspeople.ts`, called once from Core's `main.ts`.
- Deploys as `Cooper-City-Life-BP` / `Cooper-City-Life-RP`.
- BP header `3cc70692-0b8e-4702-9e31-2d2797fd3ac3`; RP header `0dced4aa-6ba8-45aa-9d14-df76e238ba61`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats: entity 1.26.70, item 1.26.70, recipe 1.20.10, client entity 1.10.0, geometry 1.12.0, render controller and animations 1.8.0.
- Pack icon: townspeople in front of a shop, a Cooper Coin in the sky; `lifePackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.
- Everything is generic: no real people, characters or brands.

## The townsperson (`furn:townsperson`)

BP `packs/BP/entities/townsperson.json`, written by hand (except that the looks must match the art, below).

| What | How |
|---|---|
| Spawns | Spawn egg only (`is_spawnable`; the game makes the item `furn:townsperson_spawn_egg`, found with the other spawn eggs) or `/summon furn:townsperson`. No spawn rules, so never naturally |
| Never despawns | `minecraft:persistent`, no despawn component |
| Can't be hurt | `minecraft:damage_sensor`: cause `all`, `deals_damage: no`: players, mobs, falls, fire, drowning. Kids hit them by accident. A grown-up removes one with `/kill @e[type=furn:townsperson,r=3]` (GameTested) |
| Looks | 12, picked at random on spawn: `minecraft:entity_spawned` adds one component group `furn:look_<n>` (`minecraft:variant` n). The events `furn:look_<n>` set a look (`entity.triggerEvent("furn:look_3")`); nothing uses them yet |
| Name | Core's script gives a random first name on spawn when it has none (`NAMES`, not one a townsperson within 48 blocks has). `minecraft:nameable` with `always_show`, so it floats above the head; a name tag renames it |
| Wanders | `behavior.random_stroll` (speed 0.5 of movement 0.5, like a villager), within 24 blocks of where it spawned (`minecraft:home` + `behavior.move_towards_home_restriction`), `behavior.look_at_player`, `behavior.random_look_around` |
| Doors | `navigation.walk` with `can_open_doors` / `can_pass_doors`, `annotation.open_door`, `behavior.open_door` (closes behind it): vanilla doors only. Cooper City Building's front doors are custom blocks the pathfinder treats as walls |
| Water | `behavior.float` |
| Tap ("Say hello") | `minecraft:interact` runs the entity event `furn:talk` (not with a name tag in the hand, or the tag would not name it: without that filter the hello wins, GameTested). The event adds the group `furn:chatting` (looks at the player for 4 s, then `furn:stop_chatting`). Core's script hears the event and sends that player a chat line with the name (`LINES`), turns the townsperson to them, and shows a heart with a pop |
| Job | Entity property `furn:job`: enum `none` (default), `farmer`, `barista`, `grocer`, `client_sync` on. **Unused for now**: nothing sets or reads it except `jobOf()` in the script. The later jobs PR sets it (`entity.setProperty("furn:job", "farmer")`) and can switch outfits or behaviour on it (`query.property('furn:job')` in the render controller, filters `enum_property` in the entity) |
| Families | `furn_townsperson`, `townsperson`, `mob`: no monster targets them |

RP: `entity/townsperson.entity.json`, `models/entity/townsperson.geo.json` (`geometry.furn_townsperson`: a player-style humanoid, bones `head`, `body`, `left_arm`, `right_arm`, `left_leg`, `right_leg`, each with an overlay bone `<bone>_over` like a player skin's second layer), `render_controllers/` (skin = `Array.looks[query.variant]`), `textures/entity/townsperson/look_<n>.png` (64x64, player skin layout), `animations/townsperson.animation.json` (walk, idle arm sway; the head uses the game's `animation.common.look_at_target`).

### Looks

`LOOKS` in `../Cooper-City-Core/art/make-people.mjs` is the list (skin tone, hair style and colour, eyes, top, bottom, shoes, extras such as glasses, beard, blush). The script draws the skins and writes the model, the client entity and the render controller. **A new look:** add a row to `LOOKS`, run `node Cooper-City-Core/art/make-people.mjs`, then add the component group and event `furn:look_<n>` and its line in `minecraft:entity_spawned` to the entity JSON, and raise `LOOKS` in `../gametest/src/cooper-city-life.ts`. `npm test` (`tools/test/cooper-city-life.test.mjs`) fails when they disagree.

## The Cooper Coin (`furn:cooper_coin`)

A plain item, stacks to 64, in the Items tab. Recipe for now: 1 gold nugget -> 2 coins (shapeless, always unlocked), so it can be tested; earning and paying come with the jobs and shops. Icon drawn by `make-people.mjs`.

## Tunables

In `../Cooper-City-Core/src/townspeople.ts`: `NAMES`, `LINES` (`{name}` is the name), `NAME_COLOUR`, `TALK_COOLDOWN_TICKS` 20 (one line a second per player), `TALK_REACH` 8 and `TAP_MEMORY_TICKS` 2 (who gets the answer), `TALK_PARTICLE`, `TALK_SOUND`, `UNIQUE_NAME_RANGE` 48, `JOBS` (must match the entity property; `npm test` checks). Walking speed, home radius, how often it looks at players: the entity JSON.

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Life` (both: the townspeople need Core's script). Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` runs `cooper-city-life:*` (see `../gametest/AGENTS.md`); `npm test` runs `tools/test/cooper-city-life.test.mjs`.
- Changed a look or an icon: edit `../Cooper-City-Core/art/make-people.mjs` and rerun it (`--preview <folder>` writes enlarged pictures: front and back views of every look, the raw skins, the icons). Pack icon: `make-textures.mjs`.

## Check in game

Not visible to the GameTests: how the 12 skins look on the model (overlay layers: hair volume, glasses, skirts, hood), the walking and idle animation, the name above the head, the "Say hello" button on the iPad, the chat line and the heart, the spawn egg icon and its name in the creative inventory, the coin icon, and that a townsperson opens and walks through a vanilla door. Also worth watching: whether they stay within 24 blocks of where they spawned.

## Related

- `../Cooper-City-Core/AGENTS.md` — the script and the art generators; "Rooms" for how Cooper City add-ons are built
- `../AGENTS.md` — "Cooper City bundle" plan (Food, Cars, Town come later), build and PR routine
- `../gametest/AGENTS.md` — the `cooper-city-life:*` tests and what they measure
