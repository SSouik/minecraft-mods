# Starter-Addon/src

**What:** TypeScript source for the add-on's script. `main.ts` is the entry point.
**Why:** Typed source with autocomplete; compiled to `../build/main.js`, which deploy copies to `BP/scripts/main.js` (the manifest's `entry`).

## Contents

| File | What |
|---|---|
| `main.ts` | Registers the `starter:leap` item component; `leap()` applies knockback, slow falling, sound; per-player cooldown |

## How to use

- Change tunables at the top of `main.ts`, then `npm run deploy -- Starter-Addon` in the repo root (`../..`), `/reload` in game.
- Only import `@minecraft/*` modules: the game is not Node.
- More files: plain relative imports (`./util.js`) work; keep `main.ts` as the entry.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/scripting.md`
- `../../node_modules/@minecraft/server/index.d.ts` — API types
- `../packs/BP/items/leap_wand.json` — declares the component this file implements
