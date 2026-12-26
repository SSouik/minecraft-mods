# Minecraft-Mods/Emberwood

**What:** Bedrock add-on (namespace `ember:`): a co-op survival game mode. Keep **the Ember** (`ember:ember`) burning in the Hushwood; its light is a safe circle against the **Mossmaw** (`ember:mossmaw`: one, invincible, scared by light and fire). Ordinary monsters aren't afraid of the fire: they **raid the camp** at night in waves (`src/raid.ts`). Endless nights, each a little harder. Started with `/emberwood start`.
**Why:** The family plays it together over LAN (PC or iPad hosts). Design agreed 2026-12-24: `../docs/designs/forest-survival.md`.
**Changelog:** `CHANGELOG.md`; every change to `packs/` or `src/` adds a change file (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** first playable layer (2026-12-24): camp, the Ember, safe circle, clock, the Mossmaw; the four lost hikers (2026-12-24, stacked PR). GameTests pass; not yet seen in game.

## Facts

- `@minecraft/server` 2.12.0 stable; `min_engine_version` 1.26.70. Deploys as `Emberwood-BP` / `Emberwood-RP`.
- BP header `0a45acc1-1113-4ebd-ac7b-6c5fc5bca2ba`, RP header `a049d83b-35ee-47e7-91d3-d8919ab99a0b` (the BP depends on it).
- **Command:** `/emberwood start|reset|status [position]` (`ember:emberwood`, operator, works without cheats). `start` builds the camp where you stand (clears a circle of radius 6; the Ember at level 1 with 120 fuel, a chest with tools, torches and bread, a crafting table, a well, a 3 x 3 garden, a 2-sapling tree farm and 4 beds, all inside the level 1 circle; offsets in `config.ts`), hides the four hikers, sets world spawn and every player's spawn beside the fire, sets `doDayLightCycle` false, `keepInventory` false, `doImmediateRespawn` true, and starts day 1. `reset`: night counter back to 0, fire back to level 1, hikers lost again, at the existing camp (rebuilt if its Ember is gone). `status`: night, best, fire level, fuel, hikers.
- **Saved state:** world dynamic properties `ember:fires` (every Ember: position, level, level bar, fuel, lit) and `ember:camp` (started, camp Ember, nights survived, best, day/night and how far into it, `hikers`: job, entity id, lost / following / rescued, dead, food, water, rest, work, mode). Copied into hidden scoreboards for the GameTests (dynamic properties are per pack): `ember_fuel` and `ember_progress` (tenths), `ember_level`, `ember_lit` (participant `x,y,z`), `ember_camp` (`started`, `survived`, `best`, `night`), `ember_hikers` (`<job>_status` 0 lost / 1 following / 2 rescued / -1 not placed, `_dead`, `_food`, `_water`, `_rest`, `_done`, `_mode` 0 work / 1 rest / 2 idle).
- **Every Ember block is a fire**, not only the camp's (a creative-placed one too, at most 32): it burns, can be fed and has a circle. Only the camp's drives the clock, the Mossmaw, the raids and the action bar. Placed unlit = 0 fuel; placed lit (`/setblock` with `ember:lit` true) = 120.
- **Tunables:** all in `src/config.ts`: day 10 min / night 5 min; fuel per item (log/wood 20, planks 5, stick 1, coal/charcoal 80, coal block 720); burn per second by level 0.5 / 0.7 / 0.9 / 1.15 / 1.4; max fuel 240..720; level bar 160 / 400 / 800 / 1400; safe radius 8 / 11 / 14 / 17 / 20; one Mossmaw a night (Samuel, 2026-12-24), +1 Speed every 3 nights, 30-45 blocks out, a torch hit throws it back; raids: first wave 20 s after dusk then every 80 s, 2 + 1 per night monsters a wave (max 10), zombies from night 1, skeletons 2, spiders 3, husks 5, 22-30 blocks out, nudged towards camp while no player is near, gone at dawn.
- **Test hooks:** `/scriptevent ember:test radii <5 numbers>` (no numbers: normal), `clock <day> <night>` (ticks; `0 0` normal), `raid <first> <every>` (ticks; `0 0` normal), `fuel <x> <y> <z> <n>`, `stop` (ends the game), `dusk`, `dawn`, `needs <scale>`, `work <seconds>`, `hiker <job> <lost|rescued> <x> <y> <z>`, `hikerneeds <job> <food> <water> <rest>`. Memory only, never saved.

## The lost hikers (`src/hikers.ts`, `packs/BP/entities/hiker_<job>.json`)

- **Lost:** `start` hides each 40-90 blocks out in its own quarter (closer, down to 16, if the far woods aren't loaded; next to a tree when one is found), waiting (`ember:lost` group: no walking; one that drifts more than 1 block with no player within 8 is put back), sparkling every 3 s and calling (`mob.villager.idle`) when a player is within 32. Chat says roughly where. Not placed yet = tried again every 10 s.
- **Freed:** talking to it tames it to that player and triggers `ember:follow` (`follow_owner`, starts at 4 blocks). Inside the camp's circle it is **rescued** (`ember:settle`: home restriction 10, strolls, its job). Lost or following hikers that die are hidden again elsewhere.
- **Jobs** (script rounds, `JOB_SECONDS` at full speed): Lumberjack 20 s: chops a grown tree on a tree spot (logs to the chest, replants), grows a sapling into a 5-log oak (34 %), plants empty spots. Gardener 15 s: harvests ripe crops (wheat -> bread, carrots, potatoes) into the chest and replants, tends the rest (+1 growth). Guard: entity behaviour, attacks any monster within 20, so the night raiders too (not creepers, not the Mossmaw, which can't be hurt), iron sword, 6 damage. Hunter: shoots (bow, `ranged_attack`) pigs, cows, sheep, rabbits, chickens within 16 by day; each kill puts the cooked meat in the chest (raw drops removed); every 60 s it fishes (60 %) if 3+ water blocks besides the well are within 12. Jobs run from anywhere at camp (the hiker doesn't walk to the plot).
- **Needs** (0-100, script state): food -0.1/s, water -0.14/s, rest -0.08/s awake, +0.6/s in bed. Below 50 a hiker eats one food from the chest (`FOOD_VALUES`) or drinks at the well (or other water near camp). Work speed = lowest need / 30 (max 1); 0 = idle (stands still). Guard and Hunter get Slowness II while slow. Heals 1 every 5 s while fed. "No food in the chest" warning at most every 2 min.
- **Bed:** at night (the Guard: by day, it keeps watch at night) a hiker is put on its bed (`ember:rest`, `ember:resting` true). A working hiker further than 20 from the Ember is put back on its bed.
- **Death:** a rescued hiker that dies comes back on its bed at the next dawn, full health, needs 50.
- **Talking:** the hiker's `minecraft:interact` runs `ember:interacted`; the script listens to that (nearest player within 8) and to both `playerInteractWithEntity` events (GameTest simulated players fire only the entity event). Rescued: shows its needs in the action bar.
- **Raiders:** hikers have the `irongolem` family, so zombies, skeletons, spiders and husks in a raid go for them like for an iron golem: a hiker caught by raiders inside the circle can die (back at dawn; `endRaid` and `hikersAtDawn` both run at dawn). Souls RNG's powers spare `irongolem` too.
- Players and hikers can't hurt hikers (damage sensor); hikers never target the Mossmaw. The four entity JSONs were generated once from one template (per-job gear and work behaviours); edit all four alike.

## The contract with the art (models, textures, particles are made in `art/`)

- `ember:ember`: geometry `geometry.ember_fire`, bones `ring`, `logs` (always), `coals` (unlit), `flame_1`..`flame_5` (lit and level n); materials `*` = `ember_fire`, `flames` = `ember_flames`, both `blend` (one render_method per block). States `ember:level` 1..5, `ember:lit` bool. Light 3 out, 15 lit.
- `ember:mossmaw`: hit box 1.2 x 2.8. Particles `ember:safe_ring`, `ember:fog_puff`, `ember:ember_spark` (spawned by script; a missing one is skipped).
- Hikers `ember:hiker_lumberjack|gardener|guard|hunter`: geometry `geometry.ember_hiker_<job>`, held item from `minecraft:equipment`. The sleeping pose shows on `q.is_sleeping || q.property('ember:resting')` (the BP sets `ember:resting` in bed; vanilla `behavior.sleep` needs villager beds and schedules).

## Layout

| Path | What |
|---|---|
| `src/` | The script: `main.ts` (entry, command, events, loops), `config.ts` (numbers), `state.ts`, `ember.ts`, `circle.ts`, `clock.ts`, `mossmaw.ts`, `camp.ts`, `hikers.ts` |
| `packs/BP/` | Behavior pack: the Ember block, the Mossmaw and the four hikers, loot tables (the Ember's empty one, the hikers' gear) |
| `packs/RP/` | Resource pack: names (`texts/`), plus the art agent's models, textures, client entities, particles |
| `art/` | Generators for the models and textures |
| `tsconfig.json` | Extends `../tsconfig.base.json`; `src/` -> `build/` |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Emberwood` (agents deploy via the user's terminal).
- Script change: `/reload`; JSON, model or texture change: `/reload all`.
- GameTests: `../gametest/src/emberwood.ts` (`npm run gametest`).

## Related

- `../docs/designs/forest-survival.md` — the game design
- `../../../04-Reference/Minecraft-Bedrock/` — reference
- `README.md` — the human version of this file
