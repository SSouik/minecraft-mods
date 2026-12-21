# Aura-RNG/src

**What:** `main.ts`, the Aura RNG script (TypeScript). Compiled to `../build/main.js`, which deploy copies to `BP/scripts/main.js` (the manifest's `entry`).

## How it works

- Tunables at the top (stream, fireball, hand flames, flying, trail, capes, armour full set, then one group per element: ice, wind, poison, lightning, water, then safety). Kid-safe defaults: `BREAK_BLOCKS`, `BLOCK_EFFECTS` and `REAL_LIGHTNING` false, `PVP` false. Block effect tunables after the safety group.
- `ELEMENTS`: one entry per element (`fire`, `ice`, `wind`, `poison`, `lightning`, `water`): stream particles/sounds/`streamHit` (+ optional `streamRange`, `streamFriendly`), hand and trail particles, `flySound`, `holderEffect` / `holderTick`, and `special`: a `ProjectileSpecial` (projectile id, trail, launch sound, speed, cooldown, `impact()`) or an `InstantSpecial` (`cast()`, lightning). Items are matched by id `elem:<element>_power`.
- Helpers for elements: `hurt`, `effect`, `push`, `douse`, `areaEffect` (canHurt targets get `hit`, everyone else the optional harmless `friendly`), `ringBurst`; `lightningStrike` / `strikePoint` (ray casts) for the lightning special.
- Stream: `world.afterEvents.itemStartUse` -> `startStream` ("hold"); `itemStopUse` / `itemReleaseUse` / `itemCompleteUse` -> stop. Tick loop `streamTick` (particles via `MolangVariableMap`, cone hits, heat).
- Special: custom component `elem:power` `onUse` (sneaking) and `itemStartUse` (sneaking) -> `launchSpecial` (per-element cooldown also de-duplicates). Instant special: `cast()`. Projectile special: `spawnEntity` + `projectile.owner` + `projectile.shoot`. Hits: `projectileHitEntity` / `projectileHitBlock` -> `explode` -> the element special `impact`.
- Backup paths: tap burst when no `itemStartUse` follows an `onUse`; blast at the last location when a ball vanished; stray cleanup of every power ball type every 5 s.
- Capes (2026-12-20): `wearsMatchingCape(player, element)` reads the helmet slot (`EquipmentSlot.Head`, id `elem:<element>_cape`; was the chest slot until the armour came). In `moveTick`, with the matching cape (and `CAPE_MATCH_BONUS`): forward flying speed x `CAPE_FLY_SPEED_BONUS`, trail every `CAPE_TRAIL_EVERY_TICKS`. Capes are not powers: `elementOfItem` only matches `_power` ids.
- Full set (2026-12-20): `wearsFullSet(player, element)` checks `FULL_SET_PIECES` (Head cape, Chest chestplate, Legs pants, Feet boots, ids `elem:<element>_<piece>`). In the half-second holder loop, with `FULL_SET_BONUS` and the full set of the held power's element: `resistance` for 40 ticks at `FULL_SET_RESISTANCE_LEVEL`.
- Block effects (2026-12-21, world setting `blockeffects`): helpers `blocksNear`, `changeBlocks`, `groundUnder`, `lightFire`, `melt`, `fireBlocks`, `iceBlock`, `windBlock`, `lightningBlock`, `waterBlock`, `placePuddle`; optional element field `streamBlocks(dim, at)` called from `streamTick` on hit ticks where the ray hit a block; specials call `blockEffects(label, fn)`. Slime puddle block component `elem:slime_puddle` (`onTick` -> `puddleTick`, `onNamedTick` `elem:dry` -> air) registered with `blockComponentRegistry`.
- `safe(label, fn)` logs each kind of error once to the content log (`[Aura RNG] ...`).

## How to use

- Change numbers, then `npm run deploy -- Aura-RNG` in the repo root (agents: user's terminal), `/reload` in game.
- `npm run build -- Aura-RNG` type-checks. Verify API names against `../../node_modules/@minecraft/server/index.d.ts`.

## Related

- `../AGENTS.md` — controls, tunables, "How to add a new element"
- `../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
