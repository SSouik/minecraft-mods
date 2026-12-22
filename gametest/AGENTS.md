# Minecraft-Mods/gametest

**What:** Automated in-game tests (Minecraft **GameTest** framework) for every add-on, run headless on a **Bedrock Dedicated Server** by `npm run gametest` (`../tools/gametest.mjs`) and in CI (job `gametest` in `ci.yml`).
**Why:** Checks how changes behave in the real game (items load, a weapon knocks mobs back, no fall damage) without opening Minecraft. Simulated players walk, look, attack and use items like a real player.

**Not an add-on:** it has `pack/`, not `packs/BP/`, so build, package, deploy and releases never pick it up. It uses the **beta** module `@minecraft/server-gametest` and needs the **Beta APIs** experiment, so it must never go into a family world or the iPad. The runner turns the experiment on in its own throwaway world.

## Contents

| Path | What |
|---|---|
| `pack/manifest.json` | The test behavior pack ("Family Mods GameTests"); depends on `@minecraft/server` 2.12.0 and `@minecraft/server-gametest` 1.0.0-beta |
| `src/main.ts` | Imports every test file |
| `src/harness.ts` | `gametest(cls, name, async (test) => ...)`: registers a test (tag `mcmods`, structure `mcmods:floor`, default 200 ticks) and prints the `[GT] PASS/FAIL/INFO/READY` lines the runner reads; `expect(ok, message)`; `note(test, id, text)` for measurements; `standY(test)`: the y to stand things on |
| `src/content.ts` | Per add-on, generated from its packs: every custom item can be made, every block resolved, every entity spawned |
| `src/souls-rng.ts` | Souls RNG: Wind Glaive pushes a mob further than an iron sword, in every row of the structure; holding Wind cancels fall damage (with an empty-handed control player); Venom Dagger poisons a pig (an iron-sword control does not); Thunder Hammer stuns a turtle (slowness), pushes it at least as far as an iron sword, and its bolt takes more health than an iron sword; Tide Trident slows a pig (Slowness II) and pushes it further than an iron sword; holding it gives Water Breathing with more than 10 s left, gone once it is put down; Boulder Axe lifts a pig higher than an iron sword, pushes it at least as far, and slows it; Thorn Whip-Sword roots a pig (Slowness V) and heals its hurt holder 2 (an iron-sword holder: 0); Sun Lance weakens a pig and takes about 4 more from a husk (undead) than an iron sword does, and than from a pig; Shadow Scythe blinds and weakens a pig; Magma Greatsword sets a pig on fire and the burn hurts it; a blaze takes no burn damage; Amethyst Blade slows a pig (Slowness II); Rift Katana warps a pig away (a jump of several blocks in one tick; an iron-sword control just slides); Soul Staff drains 2 more health from a turtle about half a second after the hit and heals its hurt holder that much; wearing only the Water Chestplate or only the Water Cape (empty hand) gives Water Breathing, gone once taken off; no gear, none |
| `src/cooper-city.ts` | Cooper City: Core's script drives the room add-ons' blocks (a tap per room; sitting); multi-block pieces (TVs, fireplaces, chimneys, fridges, arcade machines, wardrobes, beds, windows, front doors: every cell placed, a tap reaches every cell, breaking one removes all, no room = not placed); couches joining in rows and corners; bathtubs fill, bathe, drain; toilet seat cleanup; beds sit by day and sleep at night; clothes racks and tablets cycle; fireplace cooking; chimney crowns; pillows on couches; sink fills a bucket; shower; stove top and oven; coffee machine, toaster, blender |
| `src/generated.d.ts` | Types for `generated.js`, which the runner writes into the staged pack (the content lists) |
| `tsconfig.json` | Compiles `src/` to `build/` (git-ignored) |

## How to use

- `npm run gametest` in the repo root (or a worktree). First run downloads BDS (`BDS_VERSION` in `../tools/gametest.mjs`, about 90 MB) to `%LOCALAPPDATA%\minecraft-bds` and makes a template world once; later runs take about 20 seconds including the build. The server runs from fixed folders `%LOCALAPPDATA%\minecraft-bds\<version>-run-1` to `-run-3` (one per parallel run, locked while in use, refreshed each run), so **Windows Firewall asks at most once per folder**; "Cancel" (no network access) is fine, the tests need no network. `-- --keep` prints the folder (it stays until the next run); `-- --timeout <s>` (default 180).
- Output: one line per test, then "Measurements" (numbers the tests noted), then `N/M GameTests passed`. Exit code 1 on any failure or timeout. Server errors and warnings (script errors, pack problems) are printed above the results.
- New test: add it to the add-on's file here (`src/<addon>.ts`; new file -> import it in `main.ts`). Coordinates are relative to the test's 13 x 8 x 13 structure. On BDS the stone floor reads as relative **y = 1** (not 0; test coordinates start one block below the structure; measured 2026-12-21): stand things at `standY(test)` (harness.ts, 2), not y = 1, or they end up under the floor, where mobs can't rise more than 0.1 and tall mobs suffocate; blocks go at y = 2 too. `test.setBlockPermutation` / `setBlockType` run the block's custom-component `onPlace` like a player placing it; use a simulated player's `useItemInSlotOnBlock` only for `beforeOnPlayerPlace` checks (a second use straight after the first is ignored: idle ~20 ticks between). `test.spawnSimulatedPlayer`, `test.spawnWithoutBehaviors` (mobs that stay put), `await test.idle(ticks)`, then `expect(...)`. Compare against a vanilla control (an iron sword, an empty hand) rather than guessing absolute numbers, and `note()` the measured values.
- The server is deterministic: the same code gives the same numbers, so a threshold just under the measured difference is safe. Check a new test catches the bug it is for (break the feature on purpose, run, see FAIL, restore).
- What it can't test: how things look (textures, models, particles, hold poses) and forms (`@minecraft/server-ui`). Those stay in-game checks.
- Updating Minecraft: set `BDS_VERSION` in `../tools/gametest.mjs` to the new server (download links: https://net-secondary.web.minecraft-services.net/api/v1.0/download/links) and `@minecraft/server-gametest` to the matching `1.0.0-beta.<game version>-stable` in `../package.json`.

## Related

- `../tools/gametest.mjs` (runner), `../tools/nbt.mjs` (level.dat and structure files)
- `../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
