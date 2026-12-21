# Souls-RNG/src/core

**What:** Code shared by `../main.ts` and every element file: `types.ts` (the `Element` shape and its specials), `helpers.ts` (shared tunables `BALL_COOLDOWN_SECONDS` / `STREAM_BLOCK_RADIUS`, damage, effects, push, area effects, particles, `safe`, vectors), `settings.ts` (world settings, their default constants and `on(name)`), `items.ts` (added 2026-12-21: item id -> element for every power item and weapon, `elementOfItemId`; filled by `main.ts` via `registerElementItems(ELEMENTS)` because core can't import the registry), `fall.ts` (added 2026-12-21: the shared no-fall-damage rule `fallSafe(player, ELEMENTS)` for elements with `noFallDamage` / `fallSafe` (wind, void), plus the held-element backup `noteHeld`; `main.ts` subscribes the before-event), `glide.ts` (added 2026-12-21: elytra-style gliding, `glideTick` / `stopGlide`, per-player glide state; numbers come from the element's `glide` settings, wind's in `elements/wind.ts`), `blocks.ts` (block-effect helpers more than one element uses; also the ids of the temporary element blocks `SLIME_PUDDLE`, `EARTH_PILLAR`, `LIGHT_SPOT`, `MAGMA_POOL`, `CRYSTAL_CAGE`, `WARP_PAD` (the last three since 2026-12-21, exported for `lava.ts` / `crystal.ts` / `void.ts`), which `groundUnder` treats as not ground via `NOT_GROUND`, so nothing is put on top of them).
**Why:** Split out of the old single `main.ts` on 2026-12-21 so elements can live in their own files without importing `main.ts` (which would be an import cycle).

## How to use

- Import with the `.js` extension: `import { hurt } from "../core/helpers.js";`.
- Keep this folder free of event subscriptions and of anything that belongs to one element only (that goes in `../elements/<id>.ts`). A helper moves here only when a second element needs it (e.g. `lightFire`: fire and lightning; `putOutFire`: ice and water).
- `core` imports only `@minecraft/server` and other `core` files, never `../main.ts` or `../elements/`.
- `settings.ts` `SETTING_HELP.fireresistance` reads "Fire and Lava Power keep you from burning" (2026-12-21): `main.ts` gives any element's `holderEffect` `fire_resistance` (Fire, Lava) only while `on("fireresistance")`.
- New world setting: its default constant, `SETTING_DEFAULTS` and `SETTING_HELP` in `settings.ts`, then `on("<name>")` where it applies.

## Related

- `../AGENTS.md` — the module layout
- `../elements/` — the element files that use this
