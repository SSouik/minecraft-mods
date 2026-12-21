# Minecraft-Mods/Aura-RNG

**What:** "Aura RNG" (namespace `elem`): elemental super powers held in the hand. First element: **fire**, a continuous flame stream and a fireball. Built so more elements (ice, water, lightning, earth, wind...) are one table entry in the script plus one power item.
**Why:** The user asked on 2026-12-20 for an elemental super powers pack for the kids, starting with "a consistent stream of fire from my hand" and "a fire ball as well".
**Name:** renamed from "Elemental Powers" to **Aura RNG** on 2026-12-20, a special request from one of the kids. Only names changed (folder, pack names, docs); the namespace `elem:`, item ids and pack UUIDs stayed, so worlds keep their items.
**Status:** active. Works in game (2026-12-20). Version follows the repo version (`package.json`).

## Items

| Item | What it does | Recipe |
|---|---|---|
| `elem:fire_power` Fire Power | Hold use: flame stream. Sneak + use: fireball. Hold jump in the air: fly. Leaves a fire trail when moving. Holding it gives Fire Resistance | Crafting table: blaze powder top, left and right, fire charge in the middle, gold ingot below -> 1 |

Creative inventory: Equipment tab. Stack size 1, rare (aqua) name, no enchant glint: the item is a small flame, so in your hand it looks like you hold a flame (2026-12-20).
Why an item: Bedrock can't detect "use with an empty hand", so the power lives in an item. It has `hand_equipped: false`, so it's held like a small item (a flame in the hand) rather than like a tool.

## Controls

| Action | PC | iPad |
|---|---|---|
| Flame stream | Hold right mouse button | Long-press the screen (hold) |
| Fireball | Sneak (Shift) + right-click | Sneak button on + tap |
| Stop the stream | Let go, or switch hotbar slot | Lift your finger, or switch slot |
| Fly up | Jump, then keep holding Space | Jump, then keep holding the jump button |
| Fly where you look | Hold Space + W | Hold jump + push the joystick forward |
| Land | Let go of jump: you drift down gently | Same |

Backup: if holding doesn't start a stream on some device, every tap gives a short burst (`STREAM_TAP_SECONDS`).

## How it works

- **Stream:** the item has `minecraft:use_modifiers` with `use_duration` 3600 s, so it can be "used" (held) for an hour and nothing is consumed. `world.afterEvents.itemStartUse` starts a stream for that player; `itemStopUse` / `itemReleaseUse` / `itemCompleteUse` end it. A `system.runInterval` every tick, per streaming player: finds the hand position (head + 0.7 forward, 0.3 right, 0.35 down), clips the range with `dimension.getBlockFromRay` (walls and water stop it), spawns `elem:flame_stream` with a `MolangVariableMap` (`setSpeedAndDirection("variable.stream", ...)`: the particle reads direction and speed from it), smoke near the end every 3 ticks, a crackle every 8 ticks, and every 10 ticks hits mobs inside the cone: `applyDamage` (cause `fire`, damaging entity = player) + `setOnFire`. Stops when the item is no longer in the main hand.
- **Overheat:** heat counts ticks of flames; at `STREAM_MAX_SECONDS` the stream pauses for `STREAM_COOLDOWN_SECONDS` (fizz sound), then resumes by itself if still held. Heat bar on the action bar. Heat cools at 2x speed when not streaming.
- **Fireball:** the custom component `elem:power` (`onUse`) fires when sneaking; `itemStartUse` while sneaking too (a script cooldown swallows the double trigger). Script spawns `elem:fireball` at the hand, sets `projectile.owner = player` and calls `EntityProjectileComponent.shoot(dir * FIREBALL_SPEED)`. On hit (`projectileHitEntity` / `projectileHitBlock`): `elem:fire_burst` + vanilla `minecraft:large_explosion` particles, explode sound, `FIREBALL_DAMAGE` + burn to every mob within `FIREBALL_RADIUS` (not the thrower). Direct hit adds 2 from the entity JSON. No block damage unless `BREAK_BLOCKS`. Backups: a fireball that vanished or stopped moving blasts where it last was; one that flies `FIREBALL_MAX_SECONDS` fizzles; strays from before a `/reload` are removed every 5 s.
- **Flying** (added 2026-12-20, `moveTick`): every tick, a player holding a power who is in the air (`!isOnGround`, not in water, not creative-flying or gliding) and holding jump (`isJumping`) is pushed with `applyKnockback` (works on players; replaces their velocity). Forward input (`inputInfo.getMovementVector().y > 0.1`) = fly along the view direction at `FLY_SPEED`, else rise at `FLY_LIFT`. A downward `elem:flame_stream` jet at the feet and a blaze breath sound. Until they land they get `slow_falling` every 10 ticks (no fall damage), even if they switch item. Uses jump, not sneak, because on touch screens sneak only reports 1 tick.
- **Fire trail:** every 2 ticks a holder who moved at least `FIRE_TRAIL_MIN_MOVE` blocks since last tick (position delta; player velocity is unreliable on the server) leaves `elem:fire_trail` at their feet. Particles only: no blocks burn, no damage.
- **Safety:** never hurts the user, other players (`PVP` off), tamed pets (`SPARE_PETS`), items, armor stands, projectiles.

## Tunables (top of `src/main.ts`)

| Constant | Default | Does |
|---|---|---|
| `STREAM_RANGE` | 7 | Reach in blocks |
| `STREAM_START_RADIUS`, `STREAM_SPREAD` | 0.6, 0.2 | Cone width at the hand, extra width per block |
| `STREAM_DAMAGE`, `STREAM_HIT_EVERY_TICKS` | 2, 10 | Damage per hit, how often (mobs ignore hits faster than ~10 ticks anyway) |
| `STREAM_BURN_SECONDS` | 4 | Burn time after the flames touch |
| `STREAM_MAX_SECONDS`, `STREAM_COOLDOWN_SECONDS` | 6, 2 | Overheat after 6 s, cool 2 s (0 = never overheat) |
| `SHOW_HEAT_BAR` | true | Heat bar / "recharging" on the action bar |
| `STREAM_TAP_SECONDS` | 1.5 | Backup burst per tap |
| `FIREBALL_COOLDOWN_SECONDS` | 1.5 | Between fireballs |
| `FIREBALL_SPEED` | 1.6 | Blocks per tick |
| `FIREBALL_DAMAGE`, `FIREBALL_RADIUS`, `FIREBALL_BURN_SECONDS` | 6, 5, 5 | The blast (radius doubled from 2.5 on 2026-12-20) |
| `FIREBALL_BLAST_PUFFS` | 8 | Extra explosion puffs in a ring, so the blast looks as big as its radius |
| `HAND_FLAMES` | true | Small flames flicker from your hands while you hold a power (added 2026-12-20) |
| `HAND_FLAME_EVERY_TICKS` | 2 | How often a new puff of hand flames appears (lower = more) |
| `HAND_FLAMES_BOTH_HANDS` | true | false = only the hand holding the power |
| `FLYING` | true | Hold jump in the air to fly |
| `FLY_SPEED` | 0.7 | Blocks per tick when flying forward (14 a second) |
| `FLY_LIFT`, `FLY_FORWARD_LIFT` | 0.45, 0.1 | Rise speed with jump alone; extra lift flying forward |
| `FLY_MAX_UP`, `FLY_MAX_DOWN` | 0.7, 0.7 | Fastest climb and dive |
| `FLY_SAFE_LANDING` | true | Slow falling after flying, until you land |
| `FIRE_TRAIL` | true | Flames left behind while moving with a power |
| `FIRE_TRAIL_EVERY_TICKS`, `FIRE_TRAIL_MIN_MOVE` | 2, 0.08 | Trail thickness; how fast you must move |
| `FIREBALL_MAX_SECONDS` | 5 | Fizzles out after this |
| `BREAK_BLOCKS` | **false** | true = real explosion (`createExplosion`, breaks blocks) |
| `SET_BLOCKS_ON_FIRE` | **false** | true = light fire on the block hit (and in the explosion if `BREAK_BLOCKS`) |
| `PVP` | false | Hurt other players |
| `SPARE_PETS` | true | Never hurt tamed animals |
| `HOLDER_FIRE_RESISTANCE` | true | Fire Resistance while holding Fire Power |

JSON tunables: walking speed while streaming `movement_modifier` 0.7 (`packs/BP/items/fire_power.json`); direct-hit damage 2, fireball look size `scale` 0.75 (`packs/BP/entities/fireball.json`, `packs/RP/entity/fireball.entity.json`); flame looks in `packs/RP/particles/`.

## How to add a new element (e.g. ice)

1. `src/main.ts`: add an entry to `ELEMENTS` (key = element id, e.g. `ice`): label, stream particle(s), sounds, `streamHit` (e.g. slowness + `extinguishFire`), optional `holderEffect`, projectile id, trail particle, launch sound, `impact()`.
2. Item `packs/BP/items/ice_power.json`: copy `fire_power.json`, identifier `elem:ice_power`, icon `elem_ice_power`, `"elem:power": { "element": "ice" }`. The script finds the element from the id `elem:<element>_power`.
3. Projectile: copy `packs/BP/entities/fireball.json` and `packs/RP/entity/fireball.entity.json` (new id, texture, e.g. vanilla `textures/items/snowball`).
4. Particles in `packs/RP/particles/` (copy the fire ones; they read `variable.stream.*`).
5. Icon: add colours to `ELEMENTS` in `art/make-textures.mjs` and a `savePng(smallFlameIcon(...))` line; add `elem_ice_power` to `packs/RP/textures/item_texture.json`; names in `packs/RP/texts/en_US.lang`; a recipe.
6. Build, deploy, test, update this file.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | All power logic, tunables at the top, `ELEMENTS` table |
| `packs/BP/` | Behavior pack: manifest, `items/fire_power.json`, `entities/fireball.json`, `recipes/fire_power.json` |
| `packs/RP/` | Resource pack: fireball client entity (vanilla fireball look), particles, icon, names |
| `art/make-textures.mjs` | Draws the item icon, both pack icons, `aura_preview.png` |
| `aura_preview.png` | Icon, stream and fireball, for the README |
| `tsconfig.json` | Extends `../tsconfig.base.json` |
| `build/` | Compiled script, git-ignored |

## How to use

- Deploy: `npm run deploy -- Aura-RNG` in the repo root (agents: only via the user's Terminal panel). Deploys as `Aura-RNG-BP` / `Aura-RNG-RP`.
- Script tunables: edit `src/main.ts`, deploy, `/reload`. JSON or texture changes: deploy, reopen the world.
- Header UUIDs: BP `727c4471-6f12-4392-917d-cd9971b99c71`, RP `b8b1c2c9-aada-4823-8e52-d7666a988fcc`.
- Before sharing to the iPad: bump the version (header, modules, and the BP's RP dependency) in both manifests.

## Untested assumptions (check in the first game test)

- **Holding:** `minecraft:use_modifiers` alone (no food/throwable/shooter) makes the item usable for `use_duration` and fires `itemStartUse` / `itemStopUse`. The 1.26.50 schema's `start_using` field suggests so, but it's not proven. If it doesn't, the tap burst backup still works; next fix would be a chargeable `minecraft:throwable` or a toggle.
- `onUse` of the custom component fires for a usable item (and while sneaking). If not, the fireball still comes from `itemStartUse` + sneaking.
- iPad: long-press triggers "use" continuously like holding right-click.
- The particle reads `variable.stream.speed` / `direction_*` set by script `MolangVariableMap.setSpeedAndDirection`, including inside the emitter `direction` expressions.
- Vanilla client resources reused by the fireball: material `fireball`, `geometry.fireball`, `animation.actor.billboard`, `controller.render.fireball`, `textures/items/fireball` (all used by vanilla `small_fireball.entity.json` in the samples).
- Fireball hit events: `projectile.id` may not be readable after `remove_on_hit`; the "blast where it last was" backup covers that.
- `applyDamage` with cause `fire` is ignored by fire-immune mobs (blaze, magma cube, wither skeleton...) and by anyone with Fire Resistance. That's on purpose.
- With `PVP` on, a player holding Fire Power is immune to other players' fire (Fire Resistance).

## Related

- `../AGENTS.md` — repo workflow and rules
- `../Ninja-Pack/` — projectile entity and particle patterns this follows
- `../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md` — held-use items, start/stop use events, shooting projectiles, explosions without block damage
