# Souls-RNG/src/elements

**What:** One file per element (`fire.ts`, `ice.ts`, `wind.ts`, `poison.ts`, `lightning.ts`, `water.ts`, `earth.ts`, `nature.ts`, `light.ts`, `shadow.ts`, `lava.ts`, `crystal.ts`, `void.ts`; the last seven added 2026-12-21: two batches of three, then Void; all work in game), each exporting its `Element` object (`export const <id>: Element`; `void.ts` exports `voidElement`, because `void` is a reserved word), with that element's tunables at the top and its own block-effect functions. `index.ts` is the registry: it imports them and builds `ELEMENTS` in the order fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void (eye index 1-13; Void is registered as `void: voidElement`, the key is the id).
**Why:** Since 2026-12-21, so a new element is a new file plus one import line and one entry in `index.ts`, and helpers can work on different elements in parallel.

## How to use

- New element: copy the closest one (`water.ts` or `nature.ts` for a ball, `lightning.ts` for an instant special, `poison.ts` for an element with its own block, `earth.ts` for an instant special with a temporary solid block, `light.ts` for an invisible light-giving block, `shadow.ts` for a ball that opens a timed area effect (one `system.runInterval` per black hole), `wind.ts` for a ball that starts a moving area effect that follows the ground (the tornado), `lava.ts` for an instant special with a thin block that hurts mobs, `crystal.ts` for a ball that builds a temporary solid block around mobs, `void.ts` for an instant special that teleports, cancels damage in a before-event and links block pairs in a script `Map`), rename the export to the id, rename its constants (`<ID>_...`), keep the order: tunables, own helpers, `export const <id>: Element = {...}`. Then add it to `index.ts` (one import, one entry at the end). The full list of pack files is "Adding an element" in `../../AGENTS.md`.
- `Element` fields (`../core/types.ts`): `label` (heat bar name with a § colour), `streamParticle` (also the flying jet), `streamStartSound`, `streamSound`, `streamHit(target, player)` (only canHurt targets), `special`; optional `streamExtraParticle`, `streamRange` (default `STREAM_RANGE` 7), `streamFriendly(target, player)` (harmless touch for friends), `streamBlocks(dim, at)` (block effect, world setting `blockeffects`), `handParticle`, `handCoreParticle`, `handSpin`, `flyParticle`, `trailParticle`, `flySound`, `holderEffect`, `holderTick(player)`, `onStartup(event)` (register custom components in `system.beforeEvents.startup`).
- `special`: a projectile special (`projectile` entity id, `projectileTrail`, `launchSound`, optional `speed` (default `FIREBALL_SPEED`) and `cooldownSeconds` (default `FIREBALL_COOLDOWN_SECONDS`; balls use `BALL_COOLDOWN_SECONDS`), `impact(dimension, at, source, block?)`) or an instant special (`cooldownSeconds`, `cast(player, origin, dir)`).
- Use the shared helpers from `../core/helpers.js` (`hurt`, `effect`, `push`, `douse`, `areaEffect`, `ringBurst`, `playAt`, `safe`) and `../core/blocks.js` (`changeBlocks`, `groundUnder`, `blockEffects`, ...). Wrap anything that can throw in `safe(label, fn)`; block effects of a special go through `blockEffects(label, fn)`.
- Order in `index.ts` = the `/elem:suit` element choices. Keep new elements at the end, in the same order as `ELEMENT_IDS` in `../../art/make-textures.mjs` and the eye index (`variable.elem_eye` 1, 2, ...) in the cape attachables.
- Don't import `../main.ts` from here, and don't subscribe to events at the top of a file (use `onStartup`).

## Related

- `../../AGENTS.md` — "Adding an element", the element tables and tunables
- `../core/` — shared types and helpers
- `../../art/elements/` — the matching art spec per element
