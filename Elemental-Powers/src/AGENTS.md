# Elemental-Powers/src

**What:** `main.ts`, the Elemental Powers script (TypeScript). Compiled to `../build/main.js`, which deploy copies to `BP/scripts/main.js` (the manifest's `entry`).

## How it works

- Tunables at the top (stream, fireball, safety). Kid-safe defaults: `BREAK_BLOCKS` and `SET_BLOCKS_ON_FIRE` false, `PVP` false.
- `ELEMENTS`: one entry per element (only `fire` now): stream particles/sounds/`streamHit`, `holderEffect`, projectile id, trail, launch sound, `impact()`. Items are matched by id `elem:<element>_power`.
- Stream: `world.afterEvents.itemStartUse` -> `startStream` ("hold"); `itemStopUse` / `itemReleaseUse` / `itemCompleteUse` -> stop. Tick loop `streamTick` (particles via `MolangVariableMap`, cone hits, heat).
- Fireball: custom component `elem:power` `onUse` (sneaking) and `itemStartUse` (sneaking) -> `launchSpecial` (cooldown also de-duplicates). `spawnEntity` + `projectile.owner` + `projectile.shoot`. Hits: `projectileHitEntity` / `projectileHitBlock` -> `explode` -> element `impact`.
- Backup paths: tap burst when no `itemStartUse` follows an `onUse`; blast at the last location when a fireball vanished; stray cleanup every 5 s.
- `safe(label, fn)` logs each kind of error once to the content log (`[Elemental Powers] ...`).

## How to use

- Change numbers, then `npm run deploy -- Elemental-Powers` in the repo root (agents: user's terminal), `/reload` in game.
- `npm run build -- Elemental-Powers` type-checks. Verify API names against `../../node_modules/@minecraft/server/index.d.ts`.

## Related

- `../AGENTS.md` — controls, tunables, "How to add a new element"
- `../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
