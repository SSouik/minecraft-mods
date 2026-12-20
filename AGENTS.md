# Starter-Addon

**What:** Bedrock add-on that adds the **Leap Wand** (`starter:leap_wand`): use it to leap where you look, then fall slowly.
**Why:** The first working add-on, and the template copied for every new one.
**Status:** active, works in game (tested 2026-12-20 on PC).

## Stack and versions

- TypeScript 7.1 -> ES2022, compiled by `tsc` (no bundler)
- `@minecraft/server` 2.12.0 (stable); min game version 1.26.70
- Namespace `starter`

## Commands (run in this folder)

| Command | Does |
|---|---|
| `npm install` | First time only |
| `npm run build` | Type-check and compile `src/` -> `build/` |
| `npm run deploy` | Build, then copy packs to Minecraft's development folders (agents: run the copy in the user's terminal, see `../AGENTS.md`) |

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Leap logic and custom component registration; tunables at the top |
| `packs/BP/` | Behavior pack: manifest, item, recipe |
| `packs/RP/` | Resource pack: manifest, texture, name |
| `scripts/deploy.mjs` | Copy step; deploys as `Starter-Addon-BP` / `Starter-Addon-RP` |
| `build/` | Compiled JS (git-ignored) |

## Ways of working

- Tunables (current): `FORWARD_STRENGTH 1.5`, `UP_STRENGTH 3.0`, `COOLDOWN_TICKS 30`, `SLOW_FALL_TICKS 80`.
- Item JSON or recipe change -> reopen the world; script change -> `/reload`.
- `deploy.mjs` skips `.md` files, so these notes never end up in the game.
- Copying for a new add-on: follow "New add-on" in `../AGENTS.md`.

## Related

- `../../../04-Reference/Minecraft-Bedrock/` — reference for every file type here
- `README.md` — the human version of this file
