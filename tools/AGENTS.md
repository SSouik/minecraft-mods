# Minecraft-Mods/tools

**What:** Node scripts shared by every add-on in the repo. Run on the PC, not in the game.
**Why:** One build and deploy path for all add-ons, instead of a copy per add-on.

## Contents

| File | What |
|---|---|
| `addons.mjs` | Finds add-ons (top-level folders with `packs/BP/manifest.json`); validates names given on the command line |
| `build.mjs` | Runs `tsc -p <Addon>/tsconfig.json` for each add-on (all, or the names given). Exits non-zero if any fail |
| `deploy.mjs` | Replaces `<Addon>-BP` / `<Addon>-RP` in Minecraft's `development_*_packs` with `packs/BP` (+ `build/` as `scripts/`) and `packs/RP`. Skips `.md` files |

## How to use

- Usually via `npm run build` / `npm run deploy` in the repo root; add names after `--` to limit.
- `MOJANG_DIR` overrides the target `com.mojang` folder (e.g. for Minecraft Preview; untested).
- Deploy only ever deletes the `<Addon>-BP`/`-RP` folders it owns. Keep it that way.
- Agents: run `deploy.mjs` from the user's Terminal panel, not the agent shell (see `../AGENTS.md`).

## Related

- `../../../04-Reference/Minecraft-Bedrock/testing-and-debugging.md`
