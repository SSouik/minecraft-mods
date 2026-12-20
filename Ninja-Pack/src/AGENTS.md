# Ninja-Pack/src

**What:** `main.ts`, the Ninja Pack script (TypeScript). Compiled to `../build/main.js`, which deploy copies to `BP/scripts/main.js` (the manifest's `entry`).

## How it works

- Tunables at the top ("NINJA TUNABLES"): effect lengths and levels per element, `KATANA_POWER`, `KUNAI_RETURN_CHANCE`, outfit bonus levels.
- `POWERS`: one entry per element (`ink`, `poison`, `fire`, `ice`) with a sound and an `apply(target, strength)`. Particle ids are `ninja:<element>_splat`.
- `world.afterEvents.projectileHitEntity` / `projectileHitBlock`: kunai splat + power; on blocks the kunai may drop back as an item and the entity is removed.
- `world.afterEvents.entityHitEntity`: a player hitting with a `ninja:<element>_katana` in the main hand applies the power at `KATANA_POWER`.
- `system.runInterval` every second: players wearing all four outfit pieces get Speed and Jump Boost for 3 s (no particles).
- Errors from targets that can't take effects are swallowed on purpose.

## How to use

- Change numbers, then `npm run deploy -- Ninja-Pack` in the repo root (agents: user's terminal), `/reload` in game.
- `npm run build -- Ninja-Pack` type-checks. Verify API names against `../../node_modules/@minecraft/server/index.d.ts`.

## Related

- `../packs/BP/items/`, `../packs/BP/entities/` — the ids matched by `elementOf()`
- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
