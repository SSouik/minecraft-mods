# Starter-Addon/scripts

**What:** Developer tooling scripts run with Node on the PC (not game scripts; those are in `../src/`).

## Contents

| File | What |
|---|---|
| `deploy.mjs` | Replaces `Starter-Addon-BP` / `Starter-Addon-RP` in Minecraft's `development_*_packs` with `../packs/*` plus `../build/` as `BP/scripts/`. Skips `.md` files |

## How to use

- Normally via `npm run deploy` (builds first).
- Different Minecraft folder (e.g. Preview): set `MOJANG_DIR` to that `com.mojang` path first.
- Agents: run it from the user's Terminal panel, not the agent shell (AppData redirection; see `../../AGENTS.md`).
- It only ever deletes its own two folders. Keep it that way.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
