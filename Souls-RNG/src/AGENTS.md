# Souls-RNG/src

**What:** The Souls RNG script (TypeScript), split into modules on 2026-12-21 (behaviour unchanged). Compiled by `npm run build` to `../build/` (same folder layout, `.js`), which deploy copies to `BP/scripts/`. The manifest's `entry` is `scripts/main.js`.
**Why:** One file per element, so new elements can be built in parallel without touching each other's files; shared code in one place.

## Layout

| Path | What |
|---|---|
| `main.ts` | Entry. Shared tunables at the top (stream, fireball speed/cooldown/lifetime defaults, hand effects, flying, trail, cape and full-set numbers). Streams (`startStream`, `streamTick`, heat), specials (`launchSpecial`, `explode`, `shotsTick`, `removeStrayShots`), flying and trail (`moveTick`), hand effects (`handFlamesTick`), holder loop, `wearsMatchingCape` / `wearsFullSet` / `wearsAnyPiece` (Water gear breathing, `wantedHolderEffects`), `/power` (`equipSuit`; registered as `souls:power`), the random power (`rollPower`, `takeSet`: first-join roll, `/reroll` as `souls:reroll`), every event subscription |
| `core/types.ts` | `Element`, `ProjectileSpecial`, `InstantSpecial`, `BlockHit`, `isInstant` |
| `core/items.ts` | Which item gives which element (added 2026-12-21): `powerItemId`, `registerElementItems` (called once by `main.ts` with `ELEMENTS`), `elementOfItemId` (power items and weapons) |
| `core/helpers.ts` | Shared tunables `BALL_COOLDOWN_SECONDS`, `STREAM_BLOCK_RADIUS`; `TICKS`, `NS`, `NOT_TARGETS`, `safe`, vector maths, `FACE_STEP`, `hand`, `sideHands`, `canHurt`, `burn`, `playAt`, `hurt`, `effect`, `push`, `douse`, `areaEffect`, `ringBurst` |
| `core/fall.ts` | Shared no fall damage (2026-12-21): `fallSafe(player, ELEMENTS)` (held element with `noFallDamage`, or any element's `fallSafe`), `anyFallRule`, the held-element backup `noteHeld` / `forgetHeld`. No subscriptions |
| `core/glide.ts` | Elytra-style gliding (2026-12-21, wind): `glideTick(player, settings, thrusting, here, before)`, `stopGlide`; per-player glide state. No subscriptions |
| `core/settings.ts` | Fixed rules (`FLYING` ... `REAL_LIGHTNING`; no in-game settings command since 2026-12-22), `SETTING_DEFAULTS`, `on(name)`. No event subscriptions |
| `core/blocks.ts` | Shared block-effect helpers: `SLIME_PUDDLE`, `EARTH_PILLAR`, `LIGHT_SPOT`, `MAGMA_POOL`, `CRYSTAL_CAGE`, `WARP_PAD`, `VOLCANO_ROCK` ids (all in `NOT_GROUND`: nothing goes on top of them; `lava.ts` / `crystal.ts` / `void.ts` import their ids), `FIRES`, `LOOSE_PLANTS`, `REPLACEABLE_PLANTS`, `blocksNear`, `changeBlocks`, `groundUnder`, `lightFire`, `putOutFire`, `blockEffects` |
| `elements/` | One file per element plus `index.ts`, the `ELEMENTS` registry (see `elements/AGENTS.md`) |

Imports: `main.ts` -> `elements/index.ts` -> `elements/<id>.ts` -> `core/*`; `core` never imports `main` or an element, so there are no import cycles. Relative imports keep the `.js` extension (`"./core/helpers.js"`): tsc (`moduleResolution: bundler`) maps them to the `.ts` file and Bedrock needs them at runtime. No module except `main.ts` subscribes to events at import time; element startup work (the block components of poison's slime puddle, earth's stone pillar, light's light spot, lava's magma pool, crystal's crystal cage, void's warp pad, soul's `playerLeave` clean-up of its wolf pack) goes in the element's `onStartup`, called from `main.ts`'s startup subscription. Since 2026-12-21 `main.ts` also subscribes the shared fall-damage cancel (`world.beforeEvents.entityHurt`, `core/fall.ts`; wind and void) and the weapon hit (`world.afterEvents.entityHitEntity` -> `Element.weaponHit`; the Wind Glaive). Ice's `onStartup` (2026-12-22) adds its own 2-tick frost-walking loop and a `world.beforeEvents.entityHurt` (cause `freezing`) cancel for Ice holders.

## How it works

- Stream: `world.afterEvents.itemStartUse` -> `startStream` ("hold"); `itemStopUse` / `itemReleaseUse` / `itemCompleteUse` -> stop. Tick loop `streamTick` (particles via `MolangVariableMap`, cone hits -> the element's `streamHit` / `streamFriendly`, `streamBlocks` with rule `blockeffects`, always on, heat).
- Special: custom component `elem:power` `onUse` (sneaking) and `itemStartUse` (sneaking) -> `launchSpecial` (per-player cooldown also de-duplicates). Instant special: `cast()`. Projectile special: `spawnEntity` + `projectile.owner` + `projectile.shoot`. Hits: `projectileHitEntity` / `projectileHitBlock` -> `explode` -> the element's `special.impact`.
- Backup paths: tap burst when no `itemStartUse` follows an `onUse`; blast at the last location when a ball vanished; stray cleanup of every power ball type every 5 s.
- Items are matched by id through `elementOfItemId` (`core/items.ts`): `elem:<element>_power` and the element's weapon (`Element.weapon`, e.g. `elem:fire_sword`); every held-item check in `main.ts` (`elementOfItem`, `heldElement`) and `void.ts` (`holdsVoid`) uses it; capes by `elem:<element>_cape` in the helmet slot; full set by `FULL_SET_PIECES`.
- `safe(label, fn)` logs each kind of error once to the content log (`[Souls RNG] ...`).

## How to use

- Change numbers (shared: `main.ts`; one element: `elements/<id>.ts`; setting defaults: `core/settings.ts`), then `npm run deploy -- Souls-RNG` in the repo root (agents: user's terminal), `/reload` in game.
- `npm run build -- Souls-RNG` type-checks. Verify API names against `../../node_modules/@minecraft/server/index.d.ts`.
- New element: `elements/AGENTS.md`, full checklist "Adding an element" in `../AGENTS.md`.
- `../build/` is not cleaned by the build: a renamed or deleted `.ts` leaves its old `.js` behind (harmless unless imported, but deploy and package copy it). Delete `../build/` before a release if files were renamed.

## Related

- `../AGENTS.md` — controls, tunables, "Adding an element"
- `../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
