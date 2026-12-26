# Minecraft-Mods/gametest

**What:** Automated in-game tests (Minecraft **GameTest** framework) for every add-on, run headless on a **Bedrock Dedicated Server** by `npm run gametest` (`../tools/gametest.mjs`) and in CI (job `gametest` in `ci.yml`).
**Why:** Checks how changes behave in the real game (items load, a weapon knocks mobs back, no fall damage) without opening Minecraft. Simulated players walk, look, attack and use items like a real player.

**Not an add-on:** it has `pack/`, not `packs/BP/`, so build, package, deploy and releases never pick it up. It uses the **beta** module `@minecraft/server-gametest` and needs the **Beta APIs** experiment, so it must never go into a family world or the iPad. The runner turns the experiment on in its own throwaway world.

## Contents

| Path | What |
|---|---|
| `pack/manifest.json` | The test behavior pack ("Family Mods GameTests"); depends on `@minecraft/server` 2.12.0 and `@minecraft/server-gametest` 1.0.0-beta |
| `src/main.ts` | Imports every test file; adds the scoreboard objective `souls_no_join_roll` so Souls RNG's first-join roll leaves simulated players alone (tag `souls_roll` to get it) |
| `src/harness.ts` | `gametest(cls, name, async (test) => ..., { maxTicks, batch, padding, structure })`: registers a test (tag `mcmods`, structure `mcmods:floor`, or `structure: BIG_FLOOR` for the 17 x 17 floor `mcmods:floor_big` that the Farm build kit needs; default 200 ticks; `batch` runs it with the other tests of that batch, apart from the rest) and prints the `[GT] PASS/FAIL/INFO/READY` lines the runner reads; `expect(ok, message)`; `note(test, id, text)` for measurements; `standY(test)`: the y to stand things on |
| `src/content.ts` | Per add-on, generated from its packs: every custom item can be made, every block resolved, every entity spawned |
| `src/souls-rng.ts` | Souls RNG: the powers' streams and specials, each weapon's own on-hit power, holder perks, friends spared and the random power, with the numbers they measured: see "What `src/souls-rng.ts` proves" below |
| `src/souls-rng-weapons.ts` | Souls RNG: **every element weapon gives the same powers as its power item**, data-driven from the `WEAPONS` table (one row per `Element.weapon`; `weapons_table_complete` fails when the pack has a weapon, i.e. an item with `elem:power` that isn't `elem:<element>_power`, missing from it). Per weapon one test per check, `souls-rng:weapon_<check>_<element>`, each check its own batch; each compares the weapon with its power item (and an empty hand where useful): **stream** (hold use 30 ticks at a turtle: damage dealt by that player, effects, burning, how far it moved, holder healed), **special** (sneak + use: projectile types the player owns, damage to its turtle, teleport of the holder, how high the turtle was thrown, effects; waits for black holes and tornadoes to end), **flying** (one jump: the first thrust tick lifts higher than a plain jump, same effects meanwhile, e.g. Shadow's invisibility), **holder** (hurt and poisoned, then held 30 ticks: same effects, e.g. Fire Resistance, Jump Boost, poison cured, Regeneration, Night Vision, Water Breathing), **fullset** (full armour of the element: Resistance like the power item, none with an empty hand), **suit** (`/power <element> "<player>"`, typed without its `souls:` namespace: power in slot 0 selected, weapon in slot 1, armour worn, old slot 0/1 items moved), **safety** (default settings: hitting a player and a tamed wolf, nothing comes after the hit's own damage, no effects, fire, teleport, extra push or holder heal beyond the power item's), **durability** (20 hits: still the weapon, no durability lost; an iron sword loses 20) |
| `src/cooper-city.ts` | Cooper City: Core's script drives the room add-ons' blocks (a tap per room; sitting); multi-block pieces (TVs, fireplaces, chimneys, fridges, arcade machines, wardrobes, beds, windows, front doors: every cell placed, a tap reaches every cell, breaking one removes all, no room = not placed); couches joining in rows and corners; **rugs** joining in world directions (`rug_2x2_borders_outside`: each of a 2 x 2 keeps its border on its two outer sides only; `rug_row_middle_joins`; `rug_break_restores_border`; `rug_styles_dont_join`: different styles and round rugs never join; `round_rugs_place`; rug floors: `rug_floor_2x2_joins`, `rug_floor_styles_dont_join` (not other styles, not the flat rug of the same style), `rug_floor_is_solid`: players dropped on a rug floor and a round rug floor stand on top, feet 1 block up, while a flat rug control lets them through to the stone, 0); bathtubs fill, bathe, drain; toilet seat cleanup; beds sit by day and sleep at night; clothes racks and tablets cycle; fireplace cooking; chimney crowns; pillows on couches; sink fills a bucket; shower; stove top and oven; coffee machine, toaster, blender, frying pan, cooking pot, kettle, mixing bowl (start, busy, done, served); a fun tap on every other kitchen piece; **Christmas**: the trees, wreath and string lights switch off and on with a tap and their light goes with them (each sealed in a stone room so sky light can't hide it, `<name>_lights_switch`), and every Christmas `furn:fun` piece has the component and survives a tap (`christmas_fun_taps`) |
| `src/cooper-city-cars.ts` | Cooper City Cars (2026-12-24), driven by Core's `src/cars.ts`. A simulated player gets in with `interactWithEntity`, but a script can't read its stick (`inputInfo.getMovementVector()` stays 0, 0) and its `jump()` raises no `playerButtonInput`, so the tests hold the stick with `/scriptevent furn:car_input <x> <y>` (`off` lets go) and honk with `/scriptevent furn:car_horn`; the real stick and the Jump button need a look in game. Measured 2026-12-24: **seats** 4 / 4 / 4 / 3 / 9 (`vehicles_have_their_seats`, `bus_carries_three_riders`); the 12 spawn items place their colour; **top speed** exactly 10 / 12 / 9 / 7 / 8 blocks/s for family car, police car, fire truck, ice cream truck, bus, no sideways drift (`top_speed_<vehicle>`); **steering** forward + left turns left (-29 degrees in 0.8 s), reverse + left the other way, full lock 13.1 degrees per block slow and 7.9 fast (`steers_like_a_car`, `turning_circle_widens_at_speed`); reverse 4 blocks/s; rolls to a stop in 18 ticks, brakes in 6; only the first rider drives; **walls**: the nose stops 0.16 before a wall from 8.7 blocks/s, the tail 0.15, and full lock beside a wall stops turning at 7.6 degrees (`stops_at_a_wall`, `wont_swing_into_a_wall`); over a slab and up a full block without jumping; floats in a 2-deep pool and paddles at 2.9 blocks/s; sword, 2 x 15 damage and an explosion: health 20 -> 20; the Car Key gives back the same colour and leaves an occupied car; a hit with the key picks the car up too, a hit without it (2 hit events seen) leaves it at health 20 (`hitting_a_car_with_the_key_picks_it_up`, `hitting_a_car_without_the_key_leaves_it`); horn / Car Key use switch the police siren, a passenger's doesn't; headlights: one light block while driven at night, none by day or after getting out (`headlights_at_night`, batch `cars_night`). `CARS` at its top repeats seats, speeds and lengths from `cars.ts`. Proving `steps_up_one_block` fails needs `variable_max_auto_step` 0: with 0.5 the car still climbed a full block |
| `src/cooper-city-town.ts` | Cooper City Town build kits (batches `cooper-city-kits-a`, `-b` and `cooper-city-kits`, apart from the other tests): per kit and facing `kit_<building>_faces_<south/west/north/east>` taps the kit and compares **every cell of the blueprint** with the world (the block, its direction turned with the building, rooms empty), plus hand-written key blocks (the far cells of doors, fridges, beds, TVs, windows; roof directions), couches and rug floors joined, and the `furn:kit_built` event's worker job and spot (house 335 blocks about 75 ticks after the tap, coffee shop 308, grocery store 366, farm 611 on the big 17 x 17 floor); the same tests check **the placement map against the building** (`compareLayout`: every tile of Core's `layoutOf` is on its column and is what it says: door, window, wall, floor, path, field, water); **placing by looking** (2026-12-25, simulated players holding a kit; Core answers `/scriptevent furn:kit_preview <player>` with what the map shows): `kit_map_shows_the_spot_and_a_tap_builds_there` (the map is on the block looked at, front towards the player, 88 tiles and 126 particles for the House, follows the eyes one block east; a tap on the ground puts no kit block down, the house rises there with the door towards the player, and a survival player's kit is used up), `kit_map_is_red_where_something_is_in_the_way` (planks in a room, a cobblestone floor block, glass where the roof goes: exactly those three columns are red, a tap changes nothing and keeps the kit, cleared the red goes), `kit_sneak_tap_turns_the_building` (west -> north, nothing built; standing up, the tap builds it facing north; a creative player keeps the kit), `old_kit_block_still_builds_when_tapped` (a kit block of the old kind, tapped by a player holding a kit: built, the kit in the hand stays); `kit_refuses_when_a_build_is_in_the_way` (planks in a room, a cobblestone floor block, glass where the roof goes: the kit stays and a snapshot of the whole spot is unchanged; then the cleared spot builds); `kit_waits_for_a_player_in_the_way`; `kit_clears_a_tree_in_the_way` (a 60-block tree in the hut's spot, trunk out of the top, a branch and leaves beside it: all of it gone and the hut built, while the tree next door keeps its 6 logs and placed leaves and a stripped log near it stay); `kit_refuses_a_tree_that_touches_a_log_cabin` (a tree in the spot touching a log wall with a window and a plank: refused, all 23 blocks stay), `kit_refuses_logs_without_leaves` (a bare pillar: refused; with leaves on top: cleared and built) and `kit_refuses_a_tree_that_is_too_big` (407 blocks, over Core's 300: refused, every block stays); `kit_refuses_placed_leaves_and_stripped_logs` (placed leaves, a stripped log, oak wood: nothing built; a grown log and leaves: cleared and built); `kit_falls_back_for_unknown_blocks` and `kit_foundation_fills_under_the_floor` (Core's `selftest` blueprint: stand-ins for unknown ids; gaps of 0, 2 and 5 under the floor filled 0, 2 and 4 deep). The tests turn the blueprint with their own tables (`TURN`, `DIR_AFTER`), not Core's maths |
| `src/blueprints.d.ts` | Types for `blueprints.js`, which the runner writes into the staged pack: Core's compiled build kit blueprints (`Cooper-City-Core/build/blueprints/`) |
| `src/generated.d.ts` | Types for `generated.js`, which the runner writes into the staged pack (the content lists) |
| `tsconfig.json` | Compiles `src/` to `build/` (git-ignored) |

### What `src/souls-rng.ts` proves

One bullet per test or check, grouped by element. A change to a power updates its own bullet here.

- **Friends**
  - **Villagers, iron golems and farm animals are spared** (a tidal wave through a villager, an iron golem, a cow, a sheep and a fox: only the fox lost 3; since 2026-12-23 the tests use foxes and untamed parrots as targets, not pigs and chickens)
- **Fire**
  - Magma Greatsword and Fire Sword set a pig on fire and the burn hurts it (a blaze takes no burn damage)
- **Ice**
  - **Icicle Spear** freezes a pig (Slowness IV; iron sword 0)
  - **Holding Ice** walks a player over a pool (27 water blocks froze, never sank; an empty hand sank 2 blocks), gives Speed II on packed ice (none on stone, none empty-handed) and cancels freezing damage (4 to an empty hand, 0 to the holder)
  - **Ice's spikes** (`ice_spikes_burst_in_a_line`) hit foxes 3 and 7 blocks ahead (4 each; the near one at tick 3, the far one at tick 7), freeze them (Slowness IV) and toss them up 3.1, leave a fox 4 blocks to the side alone, show 15 spike blocks at once (all grown to full size) and leave none behind
- **Wind**
  - Wind Glaive launches a mob 3+ blocks up (an iron sword about 1), in every row of the structure
  - One Wind gust moves a pig at least 2.45 blocks
  - Every tornado hit does 2 (a chicken, no fall damage)
  - Holding Wind cancels fall damage (with an empty-handed control player)
- **Poison**
  - The poison ball's lingering cloud hurts a pig walked in 1.5 s later
  - A pig that dies poisoned by the Venom Dagger poisons the pig next to it (an iron sword kill doesn't)
  - The Venom Dagger gives a husk Wither II and it loses at least 1.5 more than after an iron sword hit
  - Venom Dagger poisons a pig (an iron-sword control does not)
- **Lightning**
  - The lightning arc chains to two pigs 3 and 6 blocks past the first
  - The lightning storm strikes a turtle more than once
  - A strike charges a creeper
  - Thunder Hammer stuns a turtle (slowness), pushes it at least as far as an iron sword, and its bolt takes more health than an iron sword
- **Water**
  - Tide Trident slows a pig (Slowness II) and pushes it further than an iron sword
  - Holding the Tide Trident gives Water Breathing with more than 10 s left, gone once it is put down
  - **Water's tidal wave** hits two pigs in its path (3 and 4) and sweeps them about 6.5 blocks forward, never touches a pig 5 blocks to the side or a tamed wolf, is a wall of water blocks (up to 42 at once) and leaves none behind
  - **The thrown Tide Trident** (plain use) hits a pig 8 blocks away for 8 with Slowness II, flies back (gone after 11 ticks) and never leaves slot 0
  - Wearing only the Water Chestplate or only the Water Cape (empty hand) gives Water Breathing, gone once taken off; no gear, none
- **Earth**
  - Boulder Axe lifts a pig higher than an iron sword, pushes it at least as far, and slows it
  - **Earth's meteor** lands after about a second (hit after 19 ticks; fails if it lands at once), takes 9, sets the turtle on fire, throws it up 4.9 and digs a crater (37 floor blocks; fails without one)
- **Nature**
  - Thorn Whip-Sword roots a pig (Slowness V) and heals its hurt holder 2 (an iron-sword holder: 0)
  - **The Thorn Whip-Sword's lash** hits a pig 5 blocks away for 4, pulls it 1.6 blocks closer and roots it (an iron sword swung the same way: nothing)
  - **The seed ball's vines grab** a pig (knocked hard while grabbed it moved 0.00 blocks; 3 from the burst, 7 in all after 4 s)
  - **Holding Nature heals fast** (hurt to 10: +5 in 5 s, empty hand +1)
- **Light**
  - Sun Lance weakens a pig and takes about 4 more from a husk (undead) than an iron sword does, and than from a pig
  - **Light's ball of light** bursts where it lands 9 blocks away (husk lost 9, burning and blind; a pig 3 blocks from it lost 2 and is blind; the thrower isn't; fails if the landing does nothing)
- **Shadow**
  - Shadow Scythe blinds and weakens a pig
  - **Shadow's smoke** gives a turtle Wither II and it loses 3 more in the 3 s after the smoke stops
- **Lava**
  - **Lava's volcano** rises (26 rock blocks, 3 high), its magma bombs hit and burn a turtle 5 blocks away (fails without the bombs), and it crumbles away after about 7 s
- **Crystal**
  - Amethyst Blade slows a pig (Slowness II)
- **Void**
  - Rift Katana warps a pig away (a jump of several blocks in one tick; an iron-sword control just slides)
  - **Void's rift beam** hits a turtle for 3 a hit (`void_stream_hits_for_three`)
  - **Holding Void calms endermen** (`void_calms_endermen`, own batch: an enderman hit by an empty-handed player stays angry 19 of 20 ticks, walk speed 0.45; 12 ticks after the player takes out Void Power it is calm, 0.30)
- **Soul**
  - Soul Staff drains 2 more health from a turtle about half a second after the hit and heals its hurt holder that much
  - **Soul's wolves** keep biting (66 to three turtles in 9 s; the old 3-bite limit allowed at most 27), a husk attacks them, a player's hit doesn't hurt them, and a killed body takes its wolf away
  - **Soul speed** (1 s on soul sand: 3.97 blocks holding Soul, 2.21 empty-handed)
  - **The Soul Staff's soul blast** (plain use) hurts a turtle and one 2 blocks from it 5 each and heals the thrower 2, and holding use fires again (2+ blasts in 2.5 s)
  - **Souls and the giant wolf** (9 kills holding Soul, plus one with a stick: the call makes the pack; the 10th: the giant wolf; then the pack again)
- **Random power**
  - **Random power**: a player joining gets a full set of one element (power in slot 0 selected, the set worn) while an untagged player doesn't (`souls_no_join_roll`, see `src/main.ts`), and `/reroll` swaps it for a different element with none of the old set left

## How to use

- `npm run gametest` in the repo root (or a worktree). First run downloads BDS (`BDS_VERSION` in `../tools/gametest.mjs`, about 90 MB) to `%LOCALAPPDATA%\minecraft-bds` and makes a template world once; later runs take about a minute including the build (the Souls RNG weapon batches run one after another). The server runs from fixed folders `%LOCALAPPDATA%\minecraft-bds\<version>-run-1` to `-run-3` (one per parallel run, locked while in use, refreshed each run), so **Windows Firewall asks at most once per folder**; "Cancel" (no network access) is fine, the tests need no network. `-- --keep` prints the folder (it stays until the next run); `-- --timeout <s>` (default 300; was 180 until 2026-12-24, when the full run reached about 160 s on the PC).
- Output: one line per test, then "Measurements" (numbers the tests noted), then `N/M GameTests passed`. Exit code 1 on any failure or timeout. Server errors and warnings (script errors, pack problems) are printed above the results.
- New test: add it to the add-on's file here (`src/<addon>.ts`; new file -> import it in `main.ts`). Coordinates are relative to the test's 13 x 8 x 13 structure. On BDS the stone floor reads as relative **y = 1** (not 0; test coordinates start one block below the structure; measured 2026-12-21): stand things at `standY(test)` (harness.ts, 2), not y = 1, or they end up under the floor, where mobs can't rise more than 0.1 and tall mobs suffocate; blocks go at y = 2 too. `test.setBlockPermutation` / `setBlockType` run the block's custom-component `onPlace` like a player placing it; use a simulated player's `useItemInSlotOnBlock` only for `beforeOnPlayerPlace` checks (a second use straight after the first is ignored: idle ~20 ticks between). `test.spawnSimulatedPlayer`, `test.spawnWithoutBehaviors` (mobs that stay put), `await test.idle(ticks)`, then `expect(...)`. Compare against a vanilla control (an iron sword, an empty hand) rather than guessing absolute numbers, and `note()` the measured values. Souls RNG tests: add or update the test's own bullet under "What `src/souls-rng.ts` proves" (keep the Contents row short).
- The server is deterministic: the same code gives the same numbers, so a threshold just under the measured difference is safe. Check a new test catches the bug it is for (break the feature on purpose, run, see FAIL, restore).
- Simulated players can't **hold jump** (`jump()` presses it for one tick, `isJumping` is read-only): flying is checked by the first thrust tick only, not a whole flight or gliding.
- Damage by a player is counted from `world.afterEvents.entityHurt` (`damageSource.damagingEntity`), so area effects from another row or test (soul wolves hunt 16 blocks) don't count for the wrong player (`souls-rng-weapons.ts`).
- `test.setBlockType` throws `couldNotSetBlock` when the block is already that type (air onto air): check `typeId` first when cleaning up. Tests that build outside their 13 x 8 x 13 structure (below the floor, above y = 8) clean up after themselves. Another pack's script can be driven with `system.sendScriptEvent` and answers the same way (`furn:build_kit` / `furn:kit_built`, `furn:kit_preview` / `furn:kit_preview_state`). `SimulatedPlayer.lookAtBlock` aims at the block's corner, which from the side is the next block: to look at a block's top use `lookAtLocation` with its middle (`lookAtTop` in `cooper-city-town.ts`); `getBlockFromViewDirection` and `beforeEvents.playerInteractWithBlock` (`useItemInSlotOnBlock`) work for simulated players, and `isSneaking = true` is read by the other pack.
- What it can't test: how things look (textures, models, particles, hold poses) and forms (`@minecraft/server-ui`). Those stay in-game checks.
- Updating Minecraft: set `BDS_VERSION` in `../tools/gametest.mjs` to the new server (download links: https://net-secondary.web.minecraft-services.net/api/v1.0/download/links) and `@minecraft/server-gametest` to the matching `1.0.0-beta.<game version>-stable` in `../package.json`.

## Related

- `../tools/gametest.mjs` (runner), `../tools/nbt.mjs` (level.dat and structure files)
- `../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
