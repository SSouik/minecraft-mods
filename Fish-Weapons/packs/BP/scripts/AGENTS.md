# FishWeapons_BP/scripts

**What:** `main.js`, the game script (plain JavaScript, no build step). Entry point named in `../manifest.json`.

## How it works

- Kid-friendly tunables at the top ("FISH POWERS!"): `COD_PUSH`, `SALMON_LAUNCH`, `PUFFER_POISON_SECONDS`, `TROPICAL_SPEED_SECONDS`, `SWORDFISH_DASH`, `DASH_COOLDOWN_SECONDS`.
- `world.afterEvents.entityHitEntity`: when a player hits with a `fishy:` item in the main hand, plays a slime sound and runs that weapon's entry in `hitPowers`. Errors (unpushable targets) are swallowed on purpose.
- `world.afterEvents.itemUse`: Swordfish Blade dash with a per-player cooldown.

## How to use

- Edit the numbers, then reinstall per `../AGENTS.md` and `/reload` in game.
- No TypeScript or type checking here. If it grows, consider moving to the `Starter-Addon` layout (`src/` + `tsc`).
- Verify API calls against `../../Starter-Addon/node_modules/@minecraft/server/index.d.ts` (that's 2.12.0; this pack targets 2.0.0, so only use APIs present in both).

## Related

- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
