# Cooper-City-Core/src

**What:** TypeScript source of the Cooper City script (in Core; it serves every Cooper City add-on). `main.ts` is the entry; compiled to `../build/main.js`, copied to `BP/scripts/main.js` at deploy.

## Contents

| File | What |
|---|---|
| `main.ts` | Tunables at the top; registers block custom components `furn:power` (on/off), `furn:device` (tablet / phone screens + chat message), `furn:bed` (2-deep multi-block beds: sleep at night, sit in the day), `furn:fireplace` (2 x 2 fireplaces and the 1 x 2 wood stove: light / put out, cook raw food, flames and smoke on tick, smoke out of a roof chimney), `furn:chimney` (crown on the top of a chimney stack), `furn:multi` (picture windows: multi-block, no tap), `furn:clothes` (clothes rack outfits), `furn:rest` (pillows, blankets, lamps, flowers sink onto a couch seat or coffee table below), `furn:seat` (sit via invisible `furn:seat` entity), `furn:couch_shape` / `furn:join_shape` (join couches and bathtubs, couch corners), bathroom components `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:open`; a `runInterval` that removes empty seats (and flushes / drains). `seatHeight()` decides which blocks are seats |
| `kitplacer.ts` | Placing build kits (2026-12-25), tunables, colours and action bar texts at the top. `registerKitPlacer()` (called by `main.ts`): every `LOOK_TICKS` each player holding a kit item gets `aim()` (the block they look at -> the kit's place and the facing), `look()` (`checkSpot()` from `buildkits.ts` + the ground height per tile) and `draw()` (the map: particle `furn:kit_grid` per tile and outline bar, `player.spawnParticle`, so only the holder sees it). `tap()` (from `beforeEvents.playerInteractWithBlock`, cancelled, and `afterEvents.itemUse`) builds at the aim with `startBuild()` or, sneaking, turns the building. `/scriptevent furn:kit_preview <player>` -> `furn:kit_preview_state` for the GameTests |
| `buildkits.ts` | Build kits (Cooper City Town), the builder, tunables at the top. `registerBuildKits()` (called by `main.ts`) registers the component `furn:build_kit` (kit blocks of the old kind), resumes saved builds on world load and listens for `/scriptevent furn:build_kit`. `checkSpot()` is every check a build must pass, shared with the preview; `startBuild()` starts one. A tap checks the spot (`survey()`: only natural blocks, plus wood that `scanTrees()` is sure is a whole tree; `playerInTheWay()`; nothing changes when it refuses), then a job runs on a ticker: `clearTree()` (the scanned trees, a few blocks per tick), `clearCell()`, `foundCell()`, `buildCell()` (each returns its cost, or -1 when the place isn't loaded), a pause after every layer, `finish()` sends `furn:kit_built` |
| `blueprints/` | The buildings as data: one file per building, `index.ts` lists them (`BLUEPRINTS`, plus `SELFTEST` for the GameTests), `types.ts` is the format, the palette helpers and the turning maths, `layout.ts` the 2D layout the placement map draws. See its AGENTS.md |

Scripts are several files since 2026-12-23: import with the `.js` ending (`./buildkits.js`); the whole `../build/` folder becomes `BP/scripts/` at deploy, package and in the GameTests.

## How to use

- Change tunables, then `npm run deploy -- Cooper-City-Core` in the repo root (agents: user's terminal), `/reload` in game.
- Only `@minecraft/server` 2.12.0 stable APIs; verify names in `../../node_modules/@minecraft/server/index.d.ts`.
- Custom block states are not in the vanilla state types: use `getNum` / `withNum`.

## Related

- `../packs/BP/blocks/` — where the components are attached
- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
