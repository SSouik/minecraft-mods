# Minecraft-Mods/Emberwood

**What:** Bedrock add-on (namespace `ember:`): a co-op survival game mode. Keep **the Ember** (`ember:ember`) burning in the Hushwood; its light is a safe circle against the **Mossmaw** (`ember:mossmaw`: one, invincible, scared by light and fire). Ordinary monsters aren't afraid of the fire: they **raid the camp** at night in waves (`src/raid.ts`). Endless nights, each a little harder. Started with `/emberwood start`.
**Why:** The family plays it together over LAN (PC or iPad hosts). Design agreed 2026-12-24: `../docs/designs/forest-survival.md`.
**Changelog:** `CHANGELOG.md`; every change to `packs/` or `src/` adds a change file (see "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** first playable layer (2026-12-24): camp, the Ember, safe circle, clock, the Mossmaw. GameTests pass; not yet seen in game. The four lost hikers come in the next PR.

## Facts

- `@minecraft/server` 2.12.0 stable; `min_engine_version` 1.26.70. Deploys as `Emberwood-BP` / `Emberwood-RP`.
- BP header `0a45acc1-1113-4ebd-ac7b-6c5fc5bca2ba`, RP header `a049d83b-35ee-47e7-91d3-d8919ab99a0b` (the BP depends on it).
- **Command:** `/emberwood start|reset|status [position]` (`ember:emberwood`, operator, works without cheats). `start` builds the camp where you stand (clears a circle of radius 4, the Ember at level 1 with 120 fuel, a chest with tools, torches and bread, a crafting table), sets world spawn and every player's spawn beside the fire, sets `doDayLightCycle` false, `keepInventory` false, `doImmediateRespawn` true, and starts day 1. `reset`: night counter back to 0, fire back to level 1, at the existing camp (rebuilt if its Ember is gone). `status`: night, best, fire level, fuel.
- **Saved state:** world dynamic properties `ember:fires` (every Ember: position, level, level bar, fuel, lit) and `ember:camp` (started, camp Ember, nights survived, best, day/night and how far into it, `hikers` reserved for the next PR). Copied into hidden scoreboards for the GameTests (dynamic properties are per pack): `ember_fuel` and `ember_progress` (tenths), `ember_level`, `ember_lit` (participant `x,y,z`), `ember_camp` (`started`, `survived`, `best`, `night`).
- **Every Ember block is a fire**, not only the camp's (a creative-placed one too, at most 32): it burns, can be fed and has a circle. Only the camp's drives the clock, the Mossmaw, the raids and the action bar. Placed unlit = 0 fuel; placed lit (`/setblock` with `ember:lit` true) = 120.
- **Tunables:** all in `src/config.ts`: day 10 min / night 5 min; fuel per item (log/wood 20, planks 5, stick 1, coal/charcoal 80, coal block 720); burn per second by level 0.5 / 0.7 / 0.9 / 1.15 / 1.4; max fuel 240..720; level bar 160 / 400 / 800 / 1400; safe radius 8 / 11 / 14 / 17 / 20; one Mossmaw a night (Samuel, 2026-12-24), +1 Speed every 3 nights, 30-45 blocks out, a torch hit throws it back; raids: first wave 20 s after dusk then every 80 s, 2 + 1 per night monsters a wave (max 10), zombies from night 1, skeletons 2, spiders 3, husks 5, 22-30 blocks out, nudged towards camp while no player is near, gone at dawn.
- **Test hooks:** `/scriptevent ember:test radii <5 numbers>` (no numbers: normal), `clock <day> <night>` (ticks; `0 0` normal), `raid <first> <every>` (ticks; `0 0` normal), `fuel <x> <y> <z> <n>`, `stop` (ends the game). Memory only, never saved.

## The contract with the art (models, textures, particles are made in `art/`)

- `ember:ember`: geometry `geometry.ember_fire`, bones `ring`, `logs` (always), `coals` (unlit), `flame_1`..`flame_5` (lit and level n); materials `*` = `ember_fire`, `flames` = `ember_flames`, both `blend` (one render_method per block). States `ember:level` 1..5, `ember:lit` bool. Light 3 out, 15 lit.
- `ember:mossmaw`: hit box 1.2 x 2.8. Particles `ember:safe_ring`, `ember:fog_puff`, `ember:ember_spark` (spawned by script; a missing one is skipped).
- Hikers `ember:hiker_lumberjack|gardener|guard|hunter`: names are in the lang file; BP entities come with the hikers PR. They will have family `ember_hiker` (the Mossmaw already hunts it).

## Layout

| Path | What |
|---|---|
| `src/` | The script: `main.ts` (entry, command, events, loops), `config.ts` (numbers), `state.ts`, `ember.ts`, `circle.ts`, `clock.ts`, `mossmaw.ts`, `camp.ts` |
| `packs/BP/` | Behavior pack: the Ember block, the Mossmaw entity, an empty loot table |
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
