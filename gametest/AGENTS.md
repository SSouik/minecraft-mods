# Minecraft-Mods/gametest

**What:** Automated in-game tests (Minecraft **GameTest** framework) for every add-on, run headless on a **Bedrock Dedicated Server** by `npm run gametest` (`../tools/gametest.mjs`) and in CI (job `gametest` in `ci.yml`).
**Why:** Checks how changes behave in the real game (items load, a weapon knocks mobs back, no fall damage) without opening Minecraft. Simulated players walk, look, attack and use items like a real player.

**Not an add-on:** it has `pack/`, not `packs/BP/`, so build, package, deploy and releases never pick it up. It uses the **beta** module `@minecraft/server-gametest` and needs the **Beta APIs** experiment, so it must never go into a family world or the iPad. The runner turns the experiment on in its own throwaway world.

## Contents

| Path | What |
|---|---|
| `pack/manifest.json` | The test behavior pack ("Family Mods GameTests"); depends on `@minecraft/server` 2.12.0 and `@minecraft/server-gametest` 1.0.0-beta |
| `src/main.ts` | Imports every test file; adds the scoreboard objective `souls_no_join_roll` so Souls RNG's first-join roll leaves simulated players alone (tag `souls_roll` to get it) |
| `src/harness.ts` | `gametest(cls, name, async (test) => ..., { maxTicks, batch, padding })`: registers a test (tag `mcmods`, structure `mcmods:floor`, default 200 ticks; `batch` runs it with the other tests of that batch, apart from the rest) and prints the `[GT] PASS/FAIL/INFO/READY` lines the runner reads; `expect(ok, message)`; `note(test, id, text)` for measurements; `standY(test)`: the y to stand things on |
| `src/content.ts` | Per add-on, generated from its packs: every custom item can be made, every block resolved, every entity spawned |
| `src/souls-rng.ts` | Souls RNG: the powers' streams and specials, each weapon's own on-hit power, holder perks, friends spared and the random power, with the numbers they measured: see "What `src/souls-rng.ts` proves" below |
| `src/souls-rng-weapons.ts` | Souls RNG: **every element weapon gives the same powers as its power item**, data-driven from the `WEAPONS` table (one row per `Element.weapon`; `weapons_table_complete` fails when the pack has a weapon, i.e. an item with `elem:power` that isn't `elem:<element>_power`, missing from it). Per weapon one test per check, `souls-rng:weapon_<check>_<element>`, each check its own batch; each compares the weapon with its power item (and an empty hand where useful): **stream** (hold use 30 ticks at a turtle: damage dealt by that player, effects, burning, how far it moved, holder healed), **special** (sneak + use: projectile types the player owns, damage to its turtle, teleport of the holder, how high the turtle was thrown, effects; waits for black holes and tornadoes to end), **flying** (one jump: the first thrust tick lifts higher than a plain jump, same effects meanwhile, e.g. Shadow's invisibility), **holder** (hurt and poisoned, then held 30 ticks: same effects, e.g. Fire Resistance, Jump Boost, poison cured, Regeneration, Night Vision, Water Breathing), **fullset** (full armour of the element: Resistance like the power item, none with an empty hand), **suit** (`/power <element> "<player>"`, typed without its `souls:` namespace: power in slot 0 selected, weapon in slot 1, armour worn, old slot 0/1 items moved), **safety** (default settings: hitting a player and a tamed wolf, nothing comes after the hit's own damage, no effects, fire, teleport, extra push or holder heal beyond the power item's), **durability** (20 hits: still the weapon, no durability lost; an iron sword loses 20) |
| `src/cooper-city.ts` | Cooper City: Core's script drives the room add-ons' blocks (a tap per room; sitting); multi-block pieces (TVs, fireplaces, chimneys, fridges, arcade machines, wardrobes, beds, windows, front doors: every cell placed, a tap reaches every cell, breaking one removes all, no room = not placed); couches joining in rows and corners; **rugs** joining in world directions (`rug_2x2_borders_outside`: each of a 2 x 2 keeps its border on its two outer sides only; `rug_row_middle_joins`; `rug_break_restores_border`; `rug_styles_dont_join`: different styles and round rugs never join; `round_rugs_place`; rug floors: `rug_floor_2x2_joins`, `rug_floor_styles_dont_join` (not other styles, not the flat rug of the same style), `rug_floor_is_solid`: players dropped on a rug floor and a round rug floor stand on top, feet 1 block up, while a flat rug control lets them through to the stone, 0); bathtubs fill, bathe, drain; toilet seat cleanup; beds sit by day and sleep at night; clothes racks and tablets cycle; fireplace cooking; chimney crowns; pillows on couches; sink fills a bucket; shower; stove top and oven; coffee machine, toaster, blender, frying pan, cooking pot, kettle, mixing bowl (start, busy, done, served); a fun tap on every other kitchen piece; **Christmas**: the trees, wreath and string lights switch off and on with a tap and their light goes with them (each sealed in a stone room so sky light can't hide it, `<name>_lights_switch`), and every Christmas `furn:fun` piece has the component and survives a tap (`christmas_fun_taps`) |
| `src/cooper-city-life.ts` | Cooper City Life (townspeople run by Core's `townspeople.ts`): the **spawn egg** used on the floor spawns one townsperson with a name; **24 townspeople** get 24 different first names and several of the 12 looks (9 to 11 measured; fails with one look), and one summoned with a name keeps it; **an iron sword hit** takes 0 from a townsperson (not pushed) and 7 from a control pig, and `applyDamage` does nothing; **a tap** turns a townsperson that looked 150 to 180 degrees away to the player within two ticks and it still looks at them 2 s later (the chat line itself can't be read from another pack); **a name tag** renames it and doesn't make it say hello; dropped to the bottom of 3 blocks of water it **swims up** about 3.3 blocks in 3 s (0.00 without `behavior.float`); it **wanders** at least a block within 45 s (usually under 10 s); `furn:job` starts as `none` and takes `farmer`, `barista`, `grocer`; `/kill` removes one; **Cooper Coins** stack to 64. Townspeople are spawned with `still()` (slowness 255): GameTest's `spawnWithoutBehaviors` refuses custom entities (`onlyWorksWithMobs`) Since 2026-12-24: a townsperson walked up to a **closed front door** opens it (0.6 s, both halves), is through 1.7 s later (fails over 3 s: straight through, not by wandering in later) and the door closes again (3.6 to 3.8 s after the start); a townsperson sent to the far side of a wall finds its way through an **open front door** (0.9 s; fails when the open door has a collision box) and leaves a door it didn't open open; the **Wave Goodbye** item sets `furn:waving` (true after a quarter second), removes the townsperson 2.5 s later with 0 dropped items and stays in the player's hand. Not tested: that other players nearby read the line (a script can't read chat; `sendMessage` to a simulated player is invisible to the test). Kids and jobs (2026-12-24): each of the **six extra spawn eggs** spawns one named townsperson of its kind (kid: `furn:kid` true, scale 0.6, a kid look 12 to 17; jobs: `furn:job` set, an everyday look, outfit 0 or 1); **kids** are smaller (head 0.92 blocks up against 1.53), quicker (0.60 against 0.50), 12 of them get several kid looks, both outfits and 12 different names; **lines follow `furn:job`** (the script's `furn_spoke_<voice>` tag, for none, the five jobs, farmer, and a kid, who stays a kid even with a job set); a kid and a doctor lose 0 health to a sword and 8 damage and both leave on the Wave Goodbye item with 0 drops. Not tested: the outfit on screen (the render controller), the words in chat. Workers of the build kits (2026-12-25; the tests send the script event `furn:kit_built` themselves, as `system.sendScriptEvent` and as `/scriptevent`): `kit_built_brings_one_worker` (a finished farm brings 1 named farmer, 0.00 blocks from the worker's block; the same farm reported twice more: still 1, 3 without the check; a coffee shop, a grocery store and a house bring a barista, a grocer and somebody without a job; the farmer removed and the farm reported again: no new farmer) and `worker_far_from_work_is_brought_back` (a grocer lifted 32 blocks, more than `WORK_FAR_RANGE` 24, is back on its block after 0.5 s, within one 2 s check; a townsperson without a workplace lifted the same way stays up). Not tested: the unseen put-back between 10 and 24 blocks (other tests' players stand within 24 blocks), a real kit sending the event (that PR's tests). |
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
- `test.spawnWithoutBehaviors` only works for vanilla mobs: a custom entity fails with `gameTest.assert.onlyWorksWithMobs` (BDS 1.26.71, 2026-12-23). Use `test.spawn` and slowness 255 to keep it in place (`still()` in `src/cooper-city-life.ts`); it still turns by itself, about 30 degrees a tick.
- A simulated player's `interactWithEntity` runs the entity's `minecraft:interact` (its event fires) and uses name tags, but raises **no** `playerInteractWithEntity` event, before or after (2026-12-23). Script that must react to a tap in a test listens to the entity event (`world.afterEvents.dataDrivenEntityTrigger`).
- What it can't test: how things look (textures, models, particles, hold poses) and forms (`@minecraft/server-ui`). Those stay in-game checks.
- Updating Minecraft: set `BDS_VERSION` in `../tools/gametest.mjs` to the new server (download links: https://net-secondary.web.minecraft-services.net/api/v1.0/download/links) and `@minecraft/server-gametest` to the matching `1.0.0-beta.<game version>-stable` in `../package.json`.

## Related

- `../tools/gametest.mjs` (runner), `../tools/nbt.mjs` (level.dat and structure files)
- `../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
