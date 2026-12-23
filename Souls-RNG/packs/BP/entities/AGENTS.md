# Souls-RNG/packs/BP/entities

**What:** The power projectiles (format 1.26.70), launched by script on sneak + use. Lightning, water, earth, lava, void and soul have none (their specials are instant). Plus `thrown_trident.json` (below).

| File | Id | Families | Gravity | On hit |
|---|---|---|---|---|
| `fireball.json` | `elem:fireball` | `projectile`, `elem_fireball` | 0.005 | `impact_damage` 2 with `catch_fire` (burns `on_fire_time` 5 s), knockback; `remove_on_hit` |
| `ice_ball.json` | `elem:ice_ball` (looks like an icicle since 2026-12-21; id kept for worlds) | `projectile`, `elem_ice_ball` | 0.01 | `remove_on_hit` only; hit sound `random.glass` |
| `wind_ball.json` | `elem:wind_ball` | `projectile`, `elem_wind_ball` | 0 | `remove_on_hit` only; hit sound `wind_charge.burst` |
| `poison_ball.json` | `elem:poison_ball` | `projectile`, `elem_poison_ball` | 0.02 | `remove_on_hit` only; hit sound `mob.slime.small` (slime, not glass: user asked 2026-12-20) |
| `nature_ball.json` | `elem:nature_ball` (Seed Ball, 2026-12-21) | `projectile`, `elem_nature_ball` | 0.02 | `remove_on_hit` only; hit sound `dig.grass` |
| `shadow_orb.json` | `elem:shadow_orb` (Black Hole Orb, 2026-12-21) | `projectile`, `elem_shadow_orb` | 0.02 | `remove_on_hit` only; hit sound `mob.shulker.bullet.hit`; the impact opens the black hole |
| `crystal_ball.json` | `elem:crystal_ball` (Crystal Ball, 2026-12-21) | `projectile`, `elem_crystal_ball` | 0.02 | `remove_on_hit` only; hit sound `hit.amethyst_block` |
| `light_ball.json` | `elem:light_ball` (Light Ball, 2026-12-22) | `projectile`, `elem_light_ball` | 0.01 | `remove_on_hit` only; hit sound `random.orb`; the impact is the radiant flash |

## Thrown Tide Trident: `thrown_trident.json` (2026-12-23)

`elem:thrown_trident`: **not** a projectile. Family `inanimate` (powers skip it), `elem_thrown_trident`; `minecraft:physics` with no gravity and no collision, a `damage_sensor` that takes no damage, collision box 0.25. `src/elements/water.ts` (`thrownTick`) moves it every tick by teleport (with the rotation), finds hits with rays and removes it when it's caught; any left after a `/reload` are removed every 5 s. (Replaced `water_ball.json`, 2026-12-23, when Water's special became the tidal wave.)

## Spirit wolf bodies: `spirit_wolf.json`, `giant_spirit_wolf.json` (2026-12-23)

`elem:spirit_wolf` (16 health, 0.6 x 0.85) and `elem:giant_spirit_wolf` (60 health, 1.4 x 2): the invisible bodies of Soul's wolves, so mobs can attack them. Families `elem_spirit` (skipped by every power: `NOT_TARGETS`), `irongolem` (zombies, skeletons, spiders and others that hunt iron golems go for them), `mob`. No gravity, no collision, knockback resistance 1; the damage sensor stops damage from players and from magic, wither, fire, lava, falls, suffocation and drowning. `src/elements/soul.ts` teleports each to its wolf every tick and fades the wolf when its body dies.

## How it works

- Modeled on vanilla `small_fireball.json`: `minecraft:projectile` with `inertia` 1 (no air drag), `uncertainty_base` 0, `power` 1.6 (the script's `shoot()` velocity is what really counts: `FIREBALL_SPEED`, `ICE_BALL_SPEED`...).
- The other balls (ice, wind, poison, water, nature, shadow orb, crystal) have **no** `impact_damage` (like vanilla `ender_pearl.json`, which also hits entities with only `remove_on_hit`): every bit of their damage is scripted through `canHurt`, so `PVP` and `SPARE_PETS` always apply.
- **No** `catch_fire` on_hit subcomponent anywhere, so blocks never catch fire from the JSON side.
- The blasts (area damage, effects, pushes, particles, optional fireball explosion/fire) are scripted in each element's `special.impact` in `../../../src/elements/<element>.ts` (launch and hit events in `../../../src/main.ts`).
- `is_summonable` true so `spawnEntity` can create them; `is_spawnable` false (no spawn eggs).

## Related

- `../../RP/entity/` — their looks
