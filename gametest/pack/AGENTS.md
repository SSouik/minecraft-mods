# gametest/pack

**What:** The test behavior pack's `manifest.json`. `tools/gametest.mjs` adds `scripts/` (compiled `../src`), `scripts/generated.js` and `structures/mcmods/floor.mcstructure` when it stages a server.
**Why:** Kept apart from the add-ons (no `packs/BP/`) so it is never built, packaged or deployed with them. Beta APIs only: test servers only.

See `../AGENTS.md`.
