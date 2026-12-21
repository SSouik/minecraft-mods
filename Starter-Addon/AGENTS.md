# Minecraft-Mods/Starter-Addon

**What:** Bedrock add-on that adds the **Leap Wand** (`starter:leap_wand`): use it to leap where you look, then fall slowly.
**Why:** The first working add-on, and the template copied for every new one.
**Changelog:** `CHANGELOG.md`: what changed for players, per release. Every change to `packs/` or `src/` adds a line under `## Unreleased` (format and PR titles: "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** active, works in game (tested 2026-12-20 on PC).

## Facts

- Namespace `starter`; `@minecraft/server` 2.12.0; min game version 1.26.70; pack version 1.0.0.
- Deploys as `Starter-Addon-BP` / `Starter-Addon-RP`.
- Tunables in `src/main.ts`: `FORWARD_STRENGTH 1.5`, `UP_STRENGTH 3.0`, `COOLDOWN_TICKS 30`, `SLOW_FALL_TICKS 80`.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Leap logic and custom component registration |
| `packs/BP/` | Behavior pack: manifest, item, recipe |
| `packs/RP/` | Resource pack: manifest, texture, name |
| `tsconfig.json` | Extends `../tsconfig.base.json`; `src/` -> `build/` |

## How to use

- Build and deploy from the repo root: `npm run deploy -- Starter-Addon` (see `../AGENTS.md`; agents deploy via the user's terminal).
- Script change -> `/reload`; item JSON, recipe or texture change -> reopen the world.
- Copying for a new add-on: follow "New add-on" in `../AGENTS.md`.

## Related

- `../../../04-Reference/Minecraft-Bedrock/` — reference for every file type here
- `README.md` — the human version of this file
