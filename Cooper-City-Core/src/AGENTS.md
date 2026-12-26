# Cooper-City-Core/src

**What:** TypeScript source of the Cooper City script (in Core; it serves every Cooper City add-on). `main.ts` is the entry; every file here is compiled to `../build/<name>.js` and the whole folder is copied to `BP/scripts/` at deploy and in packages (so more files just work; import them with the `.js` ending: `import { x } from "./townspeople.js"`).

## Contents

| File | What |
|---|---|
| `main.ts` | Tunables at the top; registers block custom components `furn:power` (on/off), `furn:device` (tablet / phone screens + chat message), `furn:bed` (2-deep multi-block beds: sleep at night, sit in the day), `furn:fireplace` (2 x 2 fireplaces and the 1 x 2 wood stove: light / put out, cook raw food, flames and smoke on tick, smoke out of a roof chimney), `furn:chimney` (crown on the top of a chimney stack), `furn:multi` (picture windows: multi-block, no tap), `furn:clothes` (clothes rack outfits), `furn:rest` (pillows, blankets, lamps, flowers sink onto a couch seat or coffee table below), `furn:seat` (sit via invisible `furn:seat` entity), `furn:couch_shape` / `furn:join_shape` (join couches and bathtubs, couch corners), bathroom components `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:open`; a `runInterval` that removes empty seats (and flushes / drains). `seatHeight()` decides which blocks are seats |
| `townspeople.ts` | Cooper City Life's townspeople (`furn:townsperson`, in `../../Cooper-City-Life/`), kept out of `main.ts` so parallel work doesn't collide there: tunables at the top (`NAMES`, `LINES`, cooldown, reach, particle, sound), `registerTownspeople()` (called once at the end of `main.ts`): a first name on spawn when it has none, the chat line and turn when the entity's `furn:talk` event runs, and `jobOf()` / `JOBS` / `JOB_PROPERTY` for the jobs to come Since 2026-12-24: `GOODBYE_*` (the Wave Goodbye item), `CHAT_RANGE`, and the front doors (`DOOR_*`; a 5-tick check for a closed front door ahead of a walking townsperson, a 1-tick loop that only works while somebody is in a doorway). It takes `TownspeopleHooks` (`toggleDoor`: `main.ts` passes its `toggleFridge`, the front-door toggle), so the door code stays in one place and `main.ts` still has just the import and the one call. Kids and jobs (2026-12-24): `KID_LINES`, `JOB_LINES`, `isKid()`, `setJob()`, and the tag `furn_spoke_<voice>` the GameTests read. Workers of the build kits (2026-12-25): it listens for the script event `furn:kit_built` (sent by the build kits' `buildkits.ts` when a building is finished), spawns one townsperson with the job on the worker's block, once per building (world dynamic property `furn:staffed_buildings`), and every `WORK_CHECK_TICKS` puts workers that strayed back (`WORK_RANGE`, `WORK_SEEN_RANGE`, `WORK_FAR_RANGE`; entity dynamic properties `furn:work_spot` / `furn:work_dimension`). Details: "Workers of the build kits" in `../../Cooper-City-Life/AGENTS.md`. |

## How to use

- Change tunables, then `npm run deploy -- Cooper-City-Core` in the repo root (agents: user's terminal), `/reload` in game.
- Only `@minecraft/server` 2.12.0 stable APIs; verify names in `../../node_modules/@minecraft/server/index.d.ts`.
- Custom block states are not in the vanilla state types: use `getNum` / `withNum`.

## Related

- `../packs/BP/blocks/` — where the components are attached
- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
