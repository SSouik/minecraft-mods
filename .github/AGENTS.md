# Minecraft-Mods/.github

**What:** GitHub settings for the code repo `SSouik/minecraft-mods` (public since 2026-12-22). Only `workflows/` so far.
**Why:** CI checks every push; the release workflow publishes `.mcaddon` files to the public repo `SSouik/minecraft-mods-releases` for the iPad.

## Contents

| Path | What |
|---|---|
| `workflows/` | CI, PR conventions, PR lifecycle (labels, `playtest` check), previews, the Release button and the release (see its AGENTS.md) |

## How to use

- Nothing here runs locally; GitHub runs it after a push. The same commands work locally: `npm run check`, `npm run build`, `npm run package`.
- Release steps and the one-time token setup: `../docs/releases.md`. How PRs move through labels and checks: `../docs/pr-lifecycle.md`.

## Related

- `../tools/` — the scripts the workflows call
