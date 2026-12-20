# Fish-Weapons/src

**What:** `main.ts`, the Fish Weapons script (TypeScript). Compiled to `../build/main.js`, which deploy copies to `BP/scripts/main.js` (the manifest's `entry`).

## How it works

- Kid-friendly tunables at the top ("FISH POWERS!"): `COD_PUSH`, `SALMON_LAUNCH`, `PUFFER_POISON_SECONDS`, `TROPICAL_SPEED_SECONDS`, `SWORDFISH_DASH`, `DASH_COOLDOWN_SECONDS`.
- `world.afterEvents.entityHitEntity`: when a player hits with a `fishy:` item in the main hand, plays a slime sound and runs that weapon's entry in `hitPowers`. Errors (unpushable targets) are swallowed on purpose.
- `world.afterEvents.itemUse`: Swordfish Blade dash with a per-player cooldown.
- Converted from the original `main.js` on 2026-12-20 with the same behavior; only types were added (`instanceof Player`, `EquipmentSlot.Mainhand`).

## How to use

- Change numbers, then `npm run deploy -- Fish-Weapons` in the repo root, `/reload` in game.
- Verify API calls against `../../node_modules/@minecraft/server/index.d.ts`.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
- `../packs/BP/items/` — the item ids `hitPowers` is keyed by
