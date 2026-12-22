# Cooper-City-Core/src

**What:** TypeScript source of the Cooper City script (in Core; it serves every Cooper City add-on). `main.ts` is the entry; compiled to `../build/main.js`, copied to `BP/scripts/main.js` at deploy.

## Contents

| File | What |
|---|---|
| `main.ts` | Tunables at the top; registers block custom components `furn:power` (on/off), `furn:device` (tablet / phone screens + chat message), `furn:bed` (2-deep multi-block beds: sleep at night, sit in the day), `furn:fireplace` (2 x 2 fireplaces and the 1 x 2 wood stove: light / put out, cook raw food, flames and smoke on tick, smoke out of a roof chimney), `furn:chimney` (crown on the top of a chimney stack), `furn:multi` (picture windows: multi-block, no tap), `furn:clothes` (clothes rack outfits), `furn:rest` (pillows, blankets, lamps, flowers sink onto a couch seat or coffee table below), `furn:seat` (sit via invisible `furn:seat` entity), `furn:couch_shape` / `furn:join_shape` (join couches and bathtubs, couch corners), bathroom components `furn:tap`, `furn:shower`, `furn:bathtub`, `furn:open`; a `runInterval` that removes empty seats (and flushes / drains). `seatHeight()` decides which blocks are seats |

## How to use

- Change tunables, then `npm run deploy -- Cooper-City-Core` in the repo root (agents: user's terminal), `/reload` in game.
- Only `@minecraft/server` 2.12.0 stable APIs; verify names in `../../node_modules/@minecraft/server/index.d.ts`.
- Custom block states are not in the vanilla state types: use `getNum` / `withNum`.

## Related

- `../packs/BP/blocks/` — where the components are attached
- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
