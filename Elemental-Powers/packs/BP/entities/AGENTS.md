# Elemental-Powers/packs/BP/entities

**What:** `fireball.json`: `elem:fireball` (format 1.26.70), the projectile launched by script on sneak + use. Family `projectile`, `elem_fireball`.

## How it works

- Modeled on vanilla `small_fireball.json`: `minecraft:projectile` with `inertia` 1 (no air drag), `gravity` 0.005 (nearly straight), `uncertainty_base` 0, `power` 1.6 (the script's `shoot()` velocity is what really counts).
- `on_hit`: `impact_damage` 2 with `catch_fire` (burns `on_fire_time` 5 s) and knockback, then `remove_on_hit`. **No** `catch_fire` on_hit subcomponent, so blocks never catch fire from the JSON side.
- The blast (area damage, particles, optional explosion/fire) is scripted in `../../../src/main.ts`.
- `is_summonable` true so `spawnEntity` can create it; `is_spawnable` false (no spawn egg).

## Related

- `../../RP/entity/fireball.entity.json` — its look
