# Minecraft-Mods/Cooper-City-Life

**What:** Bedrock add-on with **the people and money of Cooper City** (`furn:`): the townsperson (`furn:townsperson`, a friendly custom human with 12 everyday looks, a first name and a hello when tapped; also **kids** and people with a **job**: mail carrier, doctor, teacher, police officer, firefighter, and the farmer, barista and grocer of the build kits), its spawn egg, the Cooper Coin (`furn:cooper_coin`) and the Wave Goodbye item (`furn:goodbye_wave`) that sends a townsperson away.
**Why:** Samuel and the kids want a town that is lived in: townspeople who will work jobs (farmer, barista, grocer) in shops and on farms, paid for with Cooper Coins. This is layer 1 (2026-12-23): the people and the coin. Jobs, shops and earning come in later PRs; build kits (self-building houses and shops) are a separate add-on.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script names the townspeople, makes them answer a tap, opens front doors for them and sends them away on a wave (`src/townspeople.ts`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-23; kids, five jobs with work outfits and their spawn eggs added 2026-12-24; front doors, Wave Goodbye and lines for everyone nearby added 2026-12-24; workers for the build kits and work outfits for the farmer, barista and grocer added 2026-12-25; the mayor (taxes every morning, the Mayor's Report) added 2026-12-26; GameTests pass; not yet seen in game (see "Check in game"). Released after v1.0.0.

## Facts

- No script of its own (no `src/`, no `tsconfig.json`): `../Cooper-City-Core/src/townspeople.ts` and `../Cooper-City-Core/src/mayor.ts`, each called once from Core's `main.ts`.
- Deploys as `Cooper-City-Life-BP` / `Cooper-City-Life-RP`.
- BP header `3cc70692-0b8e-4702-9e31-2d2797fd3ac3`; RP header `0dced4aa-6ba8-45aa-9d14-df76e238ba61`. BP dependencies: this RP and Core's BP `424bfe93-bc2d-42f2-9266-5eb86adfde1e`.
- Formats: entity 1.26.70, item 1.26.70, recipe 1.20.10, client entity 1.10.0, geometry 1.12.0, render controller and animations 1.8.0.
- Pack icon: townspeople in front of a shop, a Cooper Coin in the sky; `lifePackIcon()` in `../Cooper-City-Core/art/pack-icons.mjs`.
- Everything is generic: no real people, characters or brands.

## The townsperson (`furn:townsperson`)

BP `packs/BP/entities/townsperson.json`, written by hand (except that the looks must match the art, below).

| What | How |
|---|---|
| Spawns | Spawn egg only (`is_spawnable`; the game makes the item `furn:townsperson_spawn_egg`, found with the other spawn eggs) or `/summon furn:townsperson`. No spawn rules, so never naturally Six more eggs are plain items: see "Spawn eggs". |
| Never despawns | `minecraft:persistent`, no despawn component |
| Can't be hurt | `minecraft:damage_sensor`: cause `all`, `deals_damage: no`: players, mobs, falls, fire, drowning. Kids hit them by accident. A grown-up removes one with `/kill @e[type=furn:townsperson,r=3]` (GameTested) |
| Looks | 12, picked at random on spawn: `minecraft:entity_spawned` adds one component group `furn:look_<n>` (`minecraft:variant` n). The events `furn:look_<n>` set a look (`entity.triggerEvent("furn:look_3")`); nothing uses them yet |
| Name | Core's script gives a random first name on spawn when it has none (`NAMES`, not one a townsperson within 48 blocks has). `minecraft:nameable` with `always_show`, so it floats above the head; a name tag renames it |
| Wanders | `behavior.random_stroll` (speed 0.5 of movement 0.5, like a villager), within 24 blocks of where it spawned (`minecraft:home` + `behavior.move_towards_home_restriction`), `behavior.look_at_player`, `behavior.random_look_around` |
| Doors | Vanilla doors: `navigation.walk` with `can_open_doors` / `can_pass_doors`, `annotation.open_door`, `behavior.open_door` (closes behind it). Cooper City Building's front doors: see "Front doors" below |
| Water | `behavior.float` |
| Tap ("Say hello") | `minecraft:interact` runs the entity event `furn:talk` (not with a name tag in the hand, or the tag would not name it: without that filter the hello wins, GameTested). The event adds the group `furn:chatting` (looks at the player for 4 s, then `furn:stop_chatting`). Core's script hears the event and sends a chat line with the name (`LINES`) to **every player within 16 blocks of the townsperson** (`CHAT_RANGE`), turns the townsperson to the tapper, and shows a heart with a pop |
| Wave goodbye | Tapped with `furn:goodbye_wave` in the hand (button "Wave goodbye"; the first of the two interactions, the hello excludes that item): event `furn:goodbye` sets the property `furn:waving` (bool, `client_sync`; the client entity plays `animation.furn_townsperson.wave` on it) and adds `furn:chatting`. Core's script says a goodbye line with the name (`GOODBYE_LINES`, same 16 blocks), holds the townsperson still facing the player, and 30 ticks later removes it (`entity.remove()`: no death, no drops) with a puff and a pop. The item is not used up |
| Job | Entity property `furn:job`: enum `none` (default), `farmer`, `barista`, `grocer`, `mail_carrier`, `doctor`, `teacher`, `police`, `firefighter`, `client_sync` on. See "Jobs" below |
| Families | `furn_townsperson`, `townsperson`, `mob`: no monster targets them |

RP: `entity/townsperson.entity.json`, `models/entity/townsperson.geo.json` (`geometry.furn_townsperson`: a player-style humanoid, bones `head`, `body`, `left_arm`, `right_arm`, `left_leg`, `right_leg`, each with an overlay bone `<bone>_over` like a player skin's second layer), `render_controllers/` (skin = `Array.looks[query.variant]`), `textures/entity/townsperson/look_<n>.png` (64x64, player skin layout), `animations/townsperson.animation.json` (walk, idle arm sway, wave; the head uses the game's `animation.common.look_at_target`).

### Kids (2026-12-24)

A kid is the same entity with the component group `furn:kid` and the bool property `furn:kid` (`client_sync`), both set by the event `furn:spawn_kid` (the Kid Spawn Egg; `/summon furn:townsperson ~ ~ ~ 0 0 furn:spawn_kid`). One entity for everybody, so names, the hello, the Wave Goodbye item, front doors, name tags and "can't be hurt" are the very same code and JSON (GameTested for kids too).

- Small: `minecraft:scale` 0.6 (model and hitbox: head 0.92 blocks up instead of 1.53, measured). The client animation `animation.furn_townsperson.kid` gives the bigger head (head bone x 1.3) and a little skip while walking.
- Quick and busy: `minecraft:movement` 0.6 instead of 0.5, strolls at 0.75 instead of 0.5 and sets off every 40 ticks instead of 100, looks at players more often.
- 6 kid looks (`KID_LOOKS` in the art script: t-shirts, dungarees, a hoodie, a cap, pigtails, backpacks, freckles, bigger eyes): component groups `furn:kid_look_<n>` set `minecraft:variant` 12 + n; `furn:spawn_kid` picks one.
- Kid lines when tapped (`KID_LINES`: "I'm {name}! Wanna play tag?").
- Kids have no job: `setJob()` refuses them, `jobOf()` says `none`, and they keep their kid lines even if the property is set. (The render controller would still dress them in the work outfit, kid sized.)

### Jobs (2026-12-24)

For now a job is **an outfit and what they say**; what they do all day (delivering mail, patrolling, selling) comes with the jobs PR. The hook: `setJob(person, job)` and `jobOf(person)` in `../Cooper-City-Core/src/townspeople.ts` (start and stop the job's behaviour in `setJob`).

- **Setting `furn:job` switches the outfit** by itself: the render controller reads the property. `mail_carrier` (blue uniform, cap, mail bag), `doctor` (white coat over scrubs, stethoscope), `teacher` (cardigan and glasses, or shirt and tie), `police` (navy uniform, cap with a gold badge, belt), `firefighter` (tan or red turnout gear with reflective bands, helmet), and since 2026-12-25 `farmer` (straw hat, denim dungarees over a checked or plain shirt, work boots, one with a red bandana), `barista` (brown or terracotta apron with a little cup on the bib over a shirt, black pants; a bun or a cap) and `grocer` (green or red striped shop apron with a name tag; a visor on one) have work outfits, two people each (`JOB_LOOKS` in the art script). So every job has one. Which of the two: `minecraft:mark_variant` 0 or 1, picked on spawn for everybody (groups `furn:outfit_0` / `furn:outfit_1`). `none` wears their own everyday look (`minecraft:variant`), which a townsperson keeps under a job, so taking the job away gives the old look back.
- The skin is `Array.looks[<index>]`: the art script writes the index as nested Molang, "job is mail_carrier ? 18 + mod(mark_variant, 2) : (job is doctor ? 20 + ... : variant)". Skin order: 12 everyday, 6 kids, then 2 per job in `JOB_LOOKS` order (the five jobs of 2026-12-24, then farmer 28, barista 30, grocer 32; a new job goes at the end).
- **Lines follow the job** (`JOB_LINES`, every job has its own, also farmer, barista, grocer): "I'm Officer {name}. Keeping Cooper City safe!", "Dr. {name} here. An apple a day!". No job: `LINES`.
- The script tags a townsperson with `furn_spoke_<kid / none / job>` (whose lines it spoke last) because a script can't read chat; the GameTests read the tag. Nothing else uses it.
- **A new job with an outfit:** add it to `furn:job` in the entity JSON and to `JOBS` and `JOB_LINES` in the script, add its looks to `JOB_LOOKS` and (for an egg) to `EGGS` in the art script and run it; for an egg (farmer, barista and grocer have none: they come with the build kits; `EGGLESS_JOBS` in `tools/test/cooper-city-life.test.mjs`) add the event `furn:spawn_<job>`, the item `packs/BP/items/<job>_spawn_egg.json`, its `item_texture.json` entry and its name in `en_US.lang`, and a row in `KINDS` in the GameTests. `npm test` fails when they disagree.

### Spawn eggs

| Item | Gives |
|---|---|
| `furn:townsperson_spawn_egg` (made by the game from the entity) | A random everyday grown-up |
| `furn:kid_spawn_egg` | A kid |
| `furn:mail_carrier_spawn_egg`, `furn:doctor_spawn_egg`, `furn:teacher_spawn_egg`, `furn:police_spawn_egg`, `furn:firefighter_spawn_egg` | A grown-up with that job |

The six extra eggs are ordinary items (`packs/BP/items/<kind>_spawn_egg.json`) with `minecraft:entity_placer`: `"entity": "furn:townsperson<furn:spawn_<kind>>"`. **The spawn event in angle brackets works there** (GameTested on 1.26.71), and it runs *instead of* `minecraft:entity_spawned`, so `furn:spawn_<job>` triggers `minecraft:entity_spawned` itself (look and outfit) and then sets the job. They sit with the spawn eggs in the creative inventory (`menu_category` nature, group `minecraft:itemGroup.name.mobEgg`). Icons: the egg person dressed for the job (`EGGS` in the art script). One entity and 8 items in all, far inside the size budget.

### Looks

`LOOKS` in `../Cooper-City-Core/art/make-people.mjs` is the list (skin tone, hair style and colour, eyes, top, bottom, shoes, extras such as glasses, beard, blush). The script draws the skins and writes the model, the client entity and the render controller. **A new look:** add a row to `LOOKS`, run `node Cooper-City-Core/art/make-people.mjs`, then add the component group and event `furn:look_<n>` and its line in `minecraft:entity_spawned` to the entity JSON, and raise `LOOKS` in `../gametest/src/cooper-city-life.ts`. `npm test` (`tools/test/cooper-city-life.test.mjs`) fails when they disagree. Kid looks (`KID_LOOKS`, groups `furn:kid_look_<n>`, `KID_LOOKS` in the GameTests) and work outfits (`JOB_LOOKS`, always `OUTFITS` = 2 per job) work the same way. Skin files: `look_<n>.png`, `kid_<n>.png`, `<job>_<n>.png`.

### Front doors (2026-12-24)

A townsperson that walks at a closed Cooper City Building front door (`furn:front_door_*`, every colour) opens it, walks through, and the door closes about a second after it left the doorway. All in Core's `townspeople.ts`; the door itself is opened and closed by Core's own door code (`toggleFridge` in `main.ts`, handed in as `toggleDoor`: both halves, the sound, the same as a player's tap).

- **The pathfinder takes a custom block with any collision box for a wall** (measured: a closed front door, and also an open one while its swung-open panel was solid; villagers the same). So: **an open front door has no collision** (`minecraft:collision_box: false` in Building's block JSON; `npm test` and a GameTest check it). Then townspeople plan a way through a door somebody left open.
- **A closed front door can't be planned through at all**: `can_open_doors` only knows the game's own doors. A townsperson only meets one when its walk happens to point at it (a door in the wall it strolls along, or the way out of a small room). They do not decide "I want to go outside" and head for the door. Plainly: this is opening doors they bump into, not door-aware pathfinding.
- Every 5 ticks (`DOOR_CHECK_TICKS`) each townsperson that is moving (`DOOR_MIN_SPEED`) gets one or two block lookups 0.8 and 1.6 blocks ahead along its velocity. A closed front door across its way: open it and remember it.
- Walking through: stable scripts can't give a mob a place to walk to, and `minecraft:behavior.move_to_block` started late or not at all in tests (0 to 5 s, often never). So for the 2 blocks of the doorway the script pushes the townsperson forward each tick at walking speed (`applyImpulse` of what its speed lacks, `DOOR_WALK_SPEED` 0.1) and turns it forward, until it is `DOOR_WALK_PAST` 1.4 blocks past the middle of the door or `DOOR_WALK_TICKS` 60 are over. Never a teleport. That loop does nothing while nobody is in a doorway.
- Closing: only doors a townsperson opened, `DOOR_CLOSE_AFTER_TICKS` 20 after the opener is through and no townsperson is within `DOOR_NEAR` 0.9 of the door's middle. A door a player closed or broke in the meantime is forgotten; a door a player opened is never closed by them.

### Workers of the build kits (2026-12-25)

Cooper City Town's build kits (Core's `buildkits.ts`) send the script event `furn:kit_built` when a building is finished (`system.sendScriptEvent`; `/scriptevent furn:kit_built <json>` does the same). Message, JSON: `{ blueprint, dimension, kit: {x,y,z}, facing, job, worker: {x,y,z} }`; `job` is `farmer` (farm), `barista` (coffee shop), `grocer` (grocery store) or `none` (house), `worker` the block they stand in. Core's `townspeople.ts` listens:

- **One townsperson moves in**, in the middle of the worker's block: a random look and first name like everybody, and the job (`setJob`; an unknown job counts as `none`). A house gets a neighbour without a job, who lives there.
- **Once per building.** The key is dimension + kit place; the keys of buildings that got their worker are kept in the world dynamic property `furn:staffed_buildings` (a JSON list, the newest `MAX_STAFFED_BUILDINGS` 500). So building again on the same spot brings nobody new, and **a worker who was waved goodbye (or `/kill`ed) does not come back**; a new one comes from a spawn egg. A building is only remembered once its worker stands there.
- **When the building comes down, the worker moves out.** Town's Wrecking Ball sends `furn:kit_removed`, JSON `{ blueprint, dimension, kit: {x,y,z}, facing }`: the same dimension and kit place, so the same key. The key is dropped from `furn:staffed_buildings` (building there again brings a new worker), and the building's worker says "<Name> is moving out. Bye!" (`MOVING_OUT_LINE`, to everybody within `CHAT_RANGE`), waves and is gone in a puff after `GOODBYE_WAVE_TICKS`, the same way out as the Wave Goodbye item. Workers are found by what they carry: entity dynamic properties `furn:building` (the key) and `furn:worker_number` (workers are numbered 1, 2, 3, ... as they move in; the newest number is the world dynamic property `furn:worker_count`). A message that isn't JSON, has no kit place or dimension, or is about a building nobody built: nothing happens.
- **A worker that isn't loaded then** (its chunk is far from every player) can't be found. The building goes on a list, the world dynamic property `furn:moved_out_buildings`: JSON `[[key, newest worker number at that moment], ...]`, one entry per building, the newest `MAX_MOVED_OUT` 200. The check that keeps workers at work sees every loaded townsperson every 2 s: a worker whose building is on the list and whose number is not higher than the listed one moves out then. A worker who moved in after the building was built again has a higher number and stays. Entries are never dropped when somebody goes (the worker may have been waved goodbye long before; a spot built and knocked down twice can have two workers waiting); they fall off the end of the list. Workers that moved in before this was added carry no key and stay when their building comes down.
- **They stay at their job.** The worker carries its work spot (entity dynamic properties `furn:work_spot`, `furn:work_dimension`). Every `WORK_CHECK_TICKS` 40 (2 s): more than `WORK_RANGE` 10 blocks from it and no player within `WORK_SEEN_RANGE` 24 blocks of the worker or of the spot: put back (nobody sees the jump). More than `WORK_FAR_RANGE` 24 blocks away, or in another dimension: put back whoever is looking. In between they are left alone; the entity's own `minecraft:home` (where it spawned, i.e. the work spot, 24 blocks) walks them back. Putting back is `tryTeleport`: stable scripts can't tell a mob where to walk (see "Front doors"), and it does nothing when the spot is blocked or not loaded; the next check tries again. Not while waving goodbye or walking through a door.
- Without Cooper City Life (no `furn:townsperson` type: `EntityTypes.get`) the event does nothing and nothing is remembered, so turning Life on later and building again still brings a worker.
- Townspeople from spawn eggs have no work spot and are never moved.

## The Wave Goodbye item (`furn:goodbye_wave`)

A waving white glove, stack of 1, Items tab. Recipe: paper + feather (shapeless, always unlocked). Use it on a townsperson (see "Wave goodbye" above). For kids to tidy up a town without commands; grown-ups still have `/kill`.

## The Cooper Coin (`furn:cooper_coin`)

A plain item, stacks to 64, in the Items tab. Recipe: 1 gold nugget -> 2 coins (shapeless, always unlocked). Since 2026-12-26 the town pays them out as taxes and **using one opens the Mayor's Report** (below); paying in shops comes next. Icon drawn by `make-people.mjs`. The item JSON has no use component: the script hears `itemUse` and a tap on a block, and the coin is never used up.

## The mayor: taxes and the report (2026-12-26)

Every player is a mayor of Cooper City. All of it is `../Cooper-City-Core/src/mayor.ts` (`registerMayor()`, called once from Core's `main.ts`); its header comment is the full design.

- **Taxes at dawn.** Every Minecraft morning each townsperson with a job pays `TAX_PER_WORKER` 3 and everybody else (no job, kids; a kid never has a job) `TAX_PER_RESIDENT` 1. **Every player gets the whole total** as Cooper Coins (`give`, like the Car Key: an item added by script can stay invisible) and the chat line "Mayor <name>, taxes are in! The town paid you <n> Cooper Coins." A town that pays nothing says nothing (the report says "Nobody lives in Cooper City yet. Bring some townspeople!").
- **Dawn** is the day number going up (`world.getDay()`, looked at every `DAWN_CHECK_TICKS` 20 and compared with the world dynamic property `furn:tax_day`): one collection per day number, so sleeping or a `/time` jump over several days is one collection and jumping around inside a day is none. The first time ever nothing is collected: taxes start the next morning.
- **Who was away gets it on joining, once.** A collection is a round (world dynamic properties `furn:tax_round`, `furn:tax_total`); each player carries the round they were last paid for (`furn:mayor_round`) and all the coins paid so far (`furn:mayor_coins`). The same 1 s check pays every online player whose round is behind: the newest round's total, never a backlog, never twice.
- **The census** (who lives here; unloaded townspeople can't be counted by a script): world dynamic property `furn:census`, JSON `[[entity id, job number, round last seen], ...]`. Townspeople are added and refreshed when they spawn or load (`entitySpawn`), get a job (`setJob`), and every `CENSUS_TICKS` 40 while loaded; `townspeople.ts` tells through `watchTownspeople({ seen, gone })`. They are dropped **only when known to be gone**: `entityDie` (`/kill`), the Wave Goodbye item, moving out of a building that came down. **Not on `entityRemove`**: that also fires when a chunk unloads (GameTested: a doctor sent 4096 blocks away is unloaded and still pays). A townsperson removed some other way would stay for ever, so one nobody has seen for `CENSUS_FORGET_ROUNDS` 60 collections is dropped until it is seen again; at most `MAX_CENSUS` 1000. **Old worlds:** townspeople from before this are counted from the first time they are loaded, so far-away ones pay once somebody has been there.
- **The Mayor's Report:** use a Cooper Coin (at the air, or tap the ground with it: not on `furn:` furniture or a chest, where the tap does its own work). A `@minecraft/server-ui` `ActionFormData`: townspeople, workers, tomorrow's taxes, coins paid to this mayor so far. The text is `reportText()` (no game calls).
- **Shops come next.** A shop menu is a form like the report, hung on a tap on the barista or grocer: the `furn:talk` path in `townspeople.ts` (`talk()` has the player and the job).
- **Script events:** `/scriptevent furn:mayor_recount` forgets the census and counts the loaded townspeople again (a repair, e.g. after removing townspeople with a command the script can't see; far-away ones come back when visited). For the GameTests: `furn:mayor_dawn <day>` (the town believes it is that day; `off` ends it) and `furn:mayor_report <player>` -> `furn:mayor_report_state`. Test servers: while the scoreboard objective `furn_no_taxes` exists, only players tagged `furn_mayor` are paid.

## Tunables

In `../Cooper-City-Core/src/townspeople.ts`: `NAMES`, `LINES` (`{name}` is the name), `KID_LINES`, `JOB_LINES`, `NAME_COLOUR`, `TALK_COOLDOWN_TICKS` 20 (one line a second per player), `TALK_REACH` 8 and `TAP_MEMORY_TICKS` 2 (who gets the answer), `TALK_PARTICLE`, `TALK_SOUND`, `CHAT_RANGE` 16 (who reads the lines), `GOODBYE_LINES`, `GOODBYE_WAVE_TICKS` 30, `GOODBYE_PARTICLE`, `GOODBYE_SOUND`, the `DOOR_*` constants (above), `UNIQUE_NAME_RANGE` 48, `WORK_CHECK_TICKS` 40, `WORK_RANGE` 10, `WORK_SEEN_RANGE` 24, `WORK_FAR_RANGE` 24, `MAX_STAFFED_BUILDINGS` 500, `MOVING_OUT_LINE` and `MAX_MOVED_OUT` 200 (workers of the build kits), `JOBS` (must match the entity property; `npm test` checks). In `../Cooper-City-Core/src/mayor.ts`: `TAX_PER_WORKER` 3, `TAX_PER_RESIDENT` 1, `DAWN_CHECK_TICKS` 20, `CENSUS_TICKS` 40, `MAX_CENSUS` 1000, `CENSUS_FORGET_ROUNDS` 60, `TAXES_IN_LINE`, `REPORT_TITLE`, `REPORT_BUTTON`, `REPORT_NOBODY`, `REPORT_COOLDOWN_TICKS` 10. Walking speed, home radius, how often it looks at players: the entity JSON.

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Life` (both: the townspeople need Core's script). Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` runs `cooper-city-life:*` (see `../gametest/AGENTS.md`); `npm test` runs `tools/test/cooper-city-life.test.mjs`.
- Changed a look or an icon: edit `../Cooper-City-Core/art/make-people.mjs` and rerun it (`--preview <folder>` writes enlarged pictures: front and back views of every look, the raw skins, the icons). Pack icon: `make-textures.mjs`.

## Check in game

Not visible to the GameTests: how the 12 skins look on the model (overlay layers: hair volume, glasses, skirts, hood), the walking and idle animation, the name above the head, the "Say hello" button on the iPad, the chat line and the heart, the spawn egg icon and its name in the creative inventory, the coin icon, and that a townsperson opens and walks through a vanilla door. Since 2026-12-24: the Wave Goodbye icon and its "Wave goodbye" button, the raised waving arm, the puff and pop when they go, that a second player nearby also reads the lines (a GameTest can't read chat), and how walking through a front door looks (it is pushed through by the script: do the legs swing, does it look natural) and that an open front door is fine to walk through for players now that its open panel is not solid. Also worth watching: whether they stay within 24 blocks of where they spawned.

Since 2026-12-24 (kids and jobs), also only visible in game: the five work outfits and the kid looks on the model (mail bag, stethoscope, backpack, helmet and pigtails are on the overlay layer), **that the outfit really changes with the job** (the render controller's Molang compares the enum property; the GameTests only see the property and the tools test only the expression), the kid's bigger head and skip (does the head sit right on the small body, does the name float at a sensible height), the six egg icons and names and that they sit with the spawn eggs, and the kid and job lines in chat.

Since 2026-12-25 (farmer, barista and grocer outfits): the six new skins on the model (straw hat and visor, bun, bandana and the apron's hem over the legs are on the overlay layer; does the straw hat read as a hat, do the apron and its bow at the back sit right), and that the farmer, barista and grocer of a build kit wear them (they have no spawn egg). Previews: `make-people.mjs --preview`, `jobs_front.png` / `jobs_back.png` (the last six).

Since 2026-12-25 (workers of the build kits; needs the build kits of Cooper City Town): that a real kit's farmer, barista, grocer and house neighbour appear inside the finished building on a sensible block (the GameTests send the event themselves, without a building), that they mostly stay in and around it, and how being put back looks when it happens in view (only beyond 24 blocks). Since 2026-12-26 (needs Town's Wrecking Ball): that a knocked-down building's worker says "<Name> is moving out. Bye!", waves and goes, and **that a worker who was far away (chunk not loaded) when its building came down moves out when you walk back there**; the GameTests can't unload and reload a chunk, so that path is only checked by hand (see `../gametest/AGENTS.md`).

Since 2026-12-26 (the mayor): **that a real sunrise pays** (the GameTests name the day; sleep through a night, or `/time add 24000`), the chat line, that the coins show in the inventory at once, **that the Mayor's Report opens on the iPad** (tap the ground while holding a Cooper Coin; also try tap and hold at the sky) and reads well, that tapping a chair or a chest with a coin in the hand doesn't open it, and that leaving and coming back after a morning pays once.

## Related

- `../Cooper-City-Core/AGENTS.md` — the script and the art generators; "Rooms" for how Cooper City add-ons are built
- `../AGENTS.md` — "Cooper City bundle" plan (Food, Cars, Town come later), build and PR routine
- `../gametest/AGENTS.md` — the `cooper-city-life:*` and `cooper-city-mayor:*` tests and what they measure
