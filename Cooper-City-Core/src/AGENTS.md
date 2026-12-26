# Cooper-City-Core/src

**What:** TypeScript source of the Cooper City script (in Core; it serves every Cooper City add-on). `main.ts` is the entry; compiled to `../build/` (`main.js`, `cars.js`), copied to `BP/scripts/` at deploy.

## Contents

| File | What |
|---|---|
| `main.ts` | Tunables at the top; registers block custom components `furn:power` (on/off), `furn:device` (tablet / phone screens + chat message), `furn:bed` (2-deep multi-block beds: sleep at night, sit in the day), `furn:fireplace` (2 x 2 fireplaces and the 1 x 2 wood stove: light / put out, cook raw food, flames and smoke on tick, smoke out of a roof chimney), `furn:chimney` (crown on the top of a chimney stack), `furn:multi` (picture windows: multi-block, no tap), `furn:clothes` (clothes rack outfits), `furn:rest` (pillows, blankets, lamps, flowers sink onto a couch seat or coffee table below), `furn:seat` (sit via invisible `furn:seat` entity), `furn:couch_shape` / `furn:join_shape` (join couches and bathtubs, couch corners), bathroom components `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:open`; a `runInterval` that removes empty seats (and flushes / drains). `seatHeight()` decides which blocks are seats |
| `cars.ts` | Cooper City Cars (2026-12-24): drives the vehicles of `../../Cooper-City-Cars`. Exports `registerCars()`; `main.ts` imports it and calls it once (new features get their own module like this, so open PRs don't all edit `main.ts`). See "Cars" below |
| `kitplacer.ts` | Placing build kits (2026-12-25), tunables, colours and action bar texts at the top. `registerKitPlacer()` (called by `main.ts`): every `LOOK_TICKS` each player holding a kit item gets `aim()` (the block they look at -> the kit's place and the facing), `look()` (`checkSpot()` from `buildkits.ts` + the ground height per tile) and `draw()` (the map: particle `furn:kit_grid` per tile and outline bar, `player.spawnParticle`, so only the holder sees it). `tap()` (from `beforeEvents.playerInteractWithBlock`, cancelled, and `afterEvents.itemUse`) builds at the aim with `startBuild()` or, sneaking, turns the building. `/scriptevent furn:kit_preview <player>` -> `furn:kit_preview_state` for the GameTests |
| `buildkits.ts` | Build kits (Cooper City Town), the builder, tunables at the top. `registerBuildKits()` (called by `main.ts`) registers the component `furn:build_kit` (kit blocks of the old kind), resumes saved builds on world load and listens for `/scriptevent furn:build_kit`. `checkSpot()` is every check a build must pass, shared with the preview; `startBuild()` starts one. A tap checks the spot (`survey()`: only natural blocks, plus wood that `scanTrees()` is sure is a whole tree; `playerInTheWay()`; nothing changes when it refuses), then a job runs on a ticker: `clearTree()` (the scanned trees, a few blocks per tick), `clearCell()`, `foundCell()`, `buildCell()` (each returns its cost, or -1 when the place isn't loaded), a pause after every layer, `finish()` sends `furn:kit_built` |
| `blueprints/` | The buildings as data: one file per building, `index.ts` lists them (`BLUEPRINTS`, plus `SELFTEST` for the GameTests), `types.ts` is the format, the palette helpers and the turning maths, `layout.ts` the 2D layout the placement map draws. See its AGENTS.md |

Scripts are several files since 2026-12-23: import with the `.js` ending (`./buildkits.js`); the whole `../build/` folder becomes `BP/scripts/` at deploy, package and in the GameTests.

## Cars (`cars.ts`)

- **Who ticks:** one `system.runInterval` every tick loops over the *players* and asks what each rides (`minecraft:riding`); only a car whose first rider that is gets `drive()`. Parked cars cost nothing.
- **Input:** `Player.inputInfo.getMovementVector()` (keyboard, controller and touch joystick alike): `y` = throttle (forward) / brake and reverse (back), `x` = steering (positive = left, `STEER_SIGN`). The camera is free.
- **Speed:** blocks per tick towards the stick's target with `accel`, `brake` (pushing against the motion) or `coast` (no input). In water `WATER_SPEED` of the top speed.
- **Steering:** a turning circle (`turnRadius`), so no turning on the spot, capped at `maxTurn` degrees per second, which widens the circle at speed. Reversing steers the other way.
- **Moving the entity:** `setRotation` for the heading, then the horizontal velocity: on the ground `clearVelocity()` + `applyImpulse(wanted)`, in the air or afloat `applyImpulse(wanted - getVelocity())`. Measured on BDS 1.26.71: `getVelocity()` is last tick's movement, before ground friction, so the difference alone settles at 69% of the wanted speed; clearing first gives exactly the wanted speed (10.00 blocks/s for 10). Teleporting every tick and `minecraft:input_ground_controlled` were not used (see the file's header).
- **Walls:** `clearance()` casts three rays from the car's middle to just past the bumper, 1.2 blocks up (over a one-block step). Forwards or backwards it stops the car; a turn that would swing the nose or tail (further) into something is skipped. `getBlockFromRay` quirk measured here: it only finds a block when the whole number in `maxDistance` is past it (2.5 away needs 3; at a shallow angle 1.80 away needs 3 and 2.87 needs 4), so the rays are cast `RAY_EXTRA` longer and the distance is worked out as where the ray enters the hit block's cube (`faceLocation` is a spot on the face, not a distance). A car that still covers under a quarter of its speed for 3 ticks stops too.
- **Horn:** `world.afterEvents.playerButtonInput` (Jump, pressed) or `itemUse` of the Car Key, driver only, `HORN_COOLDOWN_TICKS` apart. Sounds are vanilla note block sounds (`HORN_NOTES`, `SIREN_*`, `JINGLE`): no audio files.
- **Car Key:** `dataDrivenEntityTrigger` for `furn:pick_up` (fired by the entity's `minecraft:interact`), plus `beforeEvents.playerInteractWithEntity` in case the game offers "ride" first. The item is handed over with `give` (an item added by script can stay invisible until the world is reopened). `afterEvents.entityHitEntity`: a player hitting a car with the key picks it up too; without the key the action bar shows `CAR_HIT_MESSAGE` (how to pick it up).
- **Headlights:** `headlights()` every `LIGHT_CHECK_TICKS` at night: the light block goes where the car is once it is `LIGHT_MOVE_DISTANCE` away. `lightTick()` is the block's own tick and removes a light no occupied car is near.
- **Test hooks:** `/scriptevent furn:car_input <x> <y>` (or `off`) holds the sender's stick and `/scriptevent furn:car_horn` honks; a simulated player has no input a script can read.
- New vehicle: a row in `VEHICLES` (`npm test` checks every car entity has one). Steps: `../../Cooper-City-Cars/AGENTS.md`.

## How to use

- Change tunables, then `npm run deploy -- Cooper-City-Core` in the repo root (agents: user's terminal), `/reload` in game.
- Only `@minecraft/server` 2.12.0 stable APIs; verify names in `../../node_modules/@minecraft/server/index.d.ts`.
- Custom block states are not in the vanilla state types: use `getNum` / `withNum`.

## Related

- `../packs/BP/blocks/` — where the components are attached
- `../../Cooper-City-Cars/` — the vehicles `cars.ts` drives; `../../gametest/src/cooper-city-cars.ts` — its tests
- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
