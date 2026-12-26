# Minecraft-Mods/Cooper-City-Life

**What:** Bedrock add-on with **the people and money of Cooper City** (`furn:`): the townsperson (`furn:townsperson`, a friendly custom human with 12 everyday looks, a first name and a hello when tapped; also **kids** and people with a **job**: mail carrier, doctor, teacher, police officer, firefighter, and the farmer, barista and grocer of the build kits), its spawn egg, the Cooper Coin (`furn:cooper_coin`) and the Wave Goodbye item (`furn:goodbye_wave`) that sends a townsperson away.
**Why:** Samuel and the kids want a town that is lived in: townspeople who will work jobs (farmer, barista, grocer) in shops and on farms, paid for with Cooper Coins. This is layer 1 (2026-12-23): the people and the coin. Jobs, shops and earning come in later PRs; build kits (self-building houses and shops) are a separate add-on.
**Needs Cooper City Core** (`../Cooper-City-Core/`): Core's script names the townspeople, makes them answer a tap, opens front doors for them and sends them away on a wave (`src/townspeople.ts`). The BP manifest depends on Core's BP, so turning this add-on on turns Core on.
**Changelog:** `CHANGELOG.md`; PRs add a change file in `../changes/` (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** new 2026-12-23; kids, five jobs with work outfits and their spawn eggs added 2026-12-24; front doors, Wave Goodbye and lines for everyone nearby added 2026-12-24; workers for the build kits and work outfits for the farmer, barista and grocer added 2026-12-25; GameTests pass; not yet seen in game (see "Check in game"). Released after v1.0.0.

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

### Walking to a place (2026-12-26)

Townspeople can be sent to a block: Core's `walkTo(person, target, { reach?, speed? }): Promise<boolean>`, `stopWalking(person)` and `isWalking(person)` (`../Cooper-City-Core/src/walking.ts`; how it works: `../Cooper-City-Core/src/AGENTS.md`, "Walking"). Every feature that moves them uses it (farmers to their crops, shoppers to a shop, later people to a car). **Nothing in the game calls it yet** except the command `/scriptevent furn:walk_to {"x":..,"y":..,"z":..}` (the nearest townsperson walks there), which is also how the GameTests drive it.

- They find their own way: round walls and houses, up steps of one block, down drops of up to three, through rooms two blocks high, and **through Cooper City front doors, also closed ones** (opened on the way, closed behind them). 2 blocks a second (`WALK_SPEED` 0.1 a tick), there when within 0.4 blocks of the middle of the block (`DEFAULT_REACH`), then they stand.
- No way, or stuck for good: with no player within 24 blocks of them or of the target they are put there (nobody sees the jump) and the walk counts as arrived; with somebody near it fails and they stay where they are.
- **The entity side** (`packs/BP/entities/townsperson.json`): the event `furn:start_walking` adds the component group `furn:walking`: `minecraft:home` with radius 1000 (nothing pulls it home), `behavior.random_stroll` with interval 1000000 (it never sets off by itself), `minecraft:follow_range` 64, `behavior.look_at_player` with probability 0. It covers what `furn:kid` overrides too, and is added later, so kids are held the same way. Without it the walk still arrives, but the townsperson's own strolls add to the push (measured: 2.55 blocks a second instead of 1.83).
- **`furn:stop_walking` removes it and adds `furn:wandering`** (the same values as the base components: home 24, stroll, look at players), and for kids `furn:kid_wandering` (the kid values) on top. **Removing a component group takes its components away for good, also ones the entity has in its base `components`** (measured: after a walk nobody ever strolled again, grown-up or kid, until the stop event put them back). `furn:start_walking` takes the two wandering groups off again first. Change the stroll or the home radius in the base components? Change `furn:wandering` (and `furn:kid_wandering` for `furn:kid`) too: `npm test` fails when they differ.
- Core tags a walker `furn_walking` while it walks; one that still has the tag when nobody walks it (world closed mid-walk) gets `furn:stop_walking` when it loads.
- **Workers:** the work leash leaves a walking worker alone, however far it goes; once the walk is over a worker further than 24 blocks from work is put back at the next check (within 2 s). **Everybody else is still at home where they spawned:** a townsperson sent 27 blocks from there arrived, stood, and 12 s later had strolled 5 to 8 blocks back towards home (three runs) (`behavior.move_towards_home_restriction`, radius 24). Sending somebody further than 24 blocks for good needs a decision first (a new home).
- Measured by the GameTests (2026-12-26, BDS 1.26.71): a 40-block course round two walls, over a platform, up two steps and down a 2-block drop in 21.0 s (38.5 blocks walked, 1.83 blocks/s), stopped 0.34 from the middle of the block; round a house and in through its closed back door, 17.6 blocks in 10.9 s, the door closed 0.1 s after arriving; a tunnel 2 high; five at once with crossing ways, all there in 4.9 to 6.4 s, 0.31 to 0.40 off; 27 blocks in 13.5 s for a worker past its leash. Script cost: about 0.3 ms a tick while 5 to 10 walk, the searches 5 ms each on average (85 ms for 17), the longest 41 ms spread over ticks. The spike measured 0.24 ms a tick for 40 walkers and 30 of 30 arrivals.
- Not handled: water, ladders, another dimension, a target block nobody can stand in.

## The Wave Goodbye item (`furn:goodbye_wave`)

A waving white glove, stack of 1, Items tab. Recipe: paper + feather (shapeless, always unlocked). Use it on a townsperson (see "Wave goodbye" above). For kids to tidy up a town without commands; grown-ups still have `/kill`.

## The Cooper Coin (`furn:cooper_coin`)

A plain item, stacks to 64, in the Items tab. Recipe for now: 1 gold nugget -> 2 coins (shapeless, always unlocked), so it can be tested; earning and paying come with the jobs and shops. Icon drawn by `make-people.mjs`.

## Tunables

In `../Cooper-City-Core/src/townspeople.ts`: `NAMES`, `LINES` (`{name}` is the name), `KID_LINES`, `JOB_LINES`, `NAME_COLOUR`, `TALK_COOLDOWN_TICKS` 20 (one line a second per player), `TALK_REACH` 8 and `TAP_MEMORY_TICKS` 2 (who gets the answer), `TALK_PARTICLE`, `TALK_SOUND`, `CHAT_RANGE` 16 (who reads the lines), `GOODBYE_LINES`, `GOODBYE_WAVE_TICKS` 30, `GOODBYE_PARTICLE`, `GOODBYE_SOUND`, the `DOOR_*` constants (above), `UNIQUE_NAME_RANGE` 48, `WORK_CHECK_TICKS` 40, `WORK_RANGE` 10, `WORK_SEEN_RANGE` 24, `WORK_FAR_RANGE` 24, `MAX_STAFFED_BUILDINGS` 500, `MOVING_OUT_LINE` and `MAX_MOVED_OUT` 200 (workers of the build kits), `JOBS` (must match the entity property; `npm test` checks). Walking, in `../Cooper-City-Core/src/walking.ts`: `WALK_SPEED` 0.1, `DEFAULT_REACH` 0.4, `POINT_REACHED` 0.35, `JUMP_SPEED` 0.42, `GROUND_PULL` 0.08, `STUCK_TICKS` 30, `STUCK_MOVE` 0.4, `MAX_REPLANS` 3, `DOOR_LOOK_AHEAD` 0 / 0.8 / 1.6, `NO_WATCHER_RANGE` 24, `WALK_THROUGH` (what counts as open); the way-finding in `pathfind.ts`: `MAX_NODES` 12000, `NODES_PER_STEP` 400, `MAX_DROP` 3. Walking speed, home radius, how often it looks at players: the entity JSON.

## How to use

- Build and deploy from the repo root: `npm run deploy -- Cooper-City-Core Cooper-City-Life` (both: the townspeople need Core's script). Agents deploy only via the user's Terminal panel.
- Tests: `npm run gametest` runs `cooper-city-life:*` (see `../gametest/AGENTS.md`); `npm test` runs `tools/test/cooper-city-life.test.mjs`.
- Changed a look or an icon: edit `../Cooper-City-Core/art/make-people.mjs` and rerun it (`--preview <folder>` writes enlarged pictures: front and back views of every look, the raw skins, the icons). Pack icon: `make-textures.mjs`.

## Check in game

Not visible to the GameTests: how the 12 skins look on the model (overlay layers: hair volume, glasses, skirts, hood), the walking and idle animation, the name above the head, the "Say hello" button on the iPad, the chat line and the heart, the spawn egg icon and its name in the creative inventory, the coin icon, and that a townsperson opens and walks through a vanilla door. Since 2026-12-24: the Wave Goodbye icon and its "Wave goodbye" button, the raised waving arm, the puff and pop when they go, that a second player nearby also reads the lines (a GameTest can't read chat), and how walking through a front door looks (it is pushed through by the script: do the legs swing, does it look natural) and that an open front door is fine to walk through for players now that its open panel is not solid. Also worth watching: whether they stay within 24 blocks of where they spawned.

Since 2026-12-24 (kids and jobs), also only visible in game: the five work outfits and the kid looks on the model (mail bag, stethoscope, backpack, helmet and pigtails are on the overlay layer), **that the outfit really changes with the job** (the render controller's Molang compares the enum property; the GameTests only see the property and the tools test only the expression), the kid's bigger head and skip (does the head sit right on the small body, does the name float at a sensible height), the six egg icons and names and that they sit with the spawn eggs, and the kid and job lines in chat.

Since 2026-12-25 (farmer, barista and grocer outfits): the six new skins on the model (straw hat and visor, bun, bandana and the apron's hem over the legs are on the overlay layer; does the straw hat read as a hat, do the apron and its bow at the back sit right), and that the farmer, barista and grocer of a build kit wear them (they have no spawn egg). Previews: `make-people.mjs --preview`, `jobs_front.png` / `jobs_back.png` (the last six).

Since 2026-12-25 (workers of the build kits; needs the build kits of Cooper City Town): that a real kit's farmer, barista, grocer and house neighbour appear inside the finished building on a sensible block (the GameTests send the event themselves, without a building), that they mostly stay in and around it, and how being put back looks when it happens in view (only beyond 24 blocks). Since 2026-12-26 (needs Town's Wrecking Ball): that a knocked-down building's worker says "<Name> is moving out. Bye!", waves and goes, and **that a worker who was far away (chunk not loaded) when its building came down moves out when you walk back there**; the GameTests can't unload and reload a chunk, so that path is only checked by hand (see `../gametest/AGENTS.md`).

Since 2026-12-26 (walking to a place; try it with `/scriptevent furn:walk_to {"x":..,"y":..,"z":..}` next to a townsperson): **whether the legs swing while the script pushes it along**, how the hop onto a step and a drop look, how it looks when it turns at a corner (it turns at once), whether it reads as walking at 2 blocks a second, the door opening just before it and closing behind it, and that it wanders again afterwards. Also whether townspeople still glance at players after a first hello: `furn:stop_chatting` removes `furn:chatting`, which holds `behavior.look_at_player`, and removing a group takes the component away for good (see "Walking to a place"; not checked for this one).

## Related

- `../Cooper-City-Core/AGENTS.md` — the script and the art generators; "Rooms" for how Cooper City add-ons are built
- `../AGENTS.md` — "Cooper City bundle" plan (Food, Cars, Town come later), build and PR routine
- `../gametest/AGENTS.md` — the `cooper-city-life:*` and `cooper-city-walking:*` tests and what they measure
