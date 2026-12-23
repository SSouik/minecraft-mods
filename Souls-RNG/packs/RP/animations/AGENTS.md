# Souls-RNG/packs/RP/animations

**What:** `elem_cape.animation.json`: `animation.elem.cape.swing`, the cape swing used by every cape attachable (`../attachables/`); `elem_icicle.animation.json`: the icicle projectile's flight (see below). Added 2026-12-20, **not tested in game yet**.
**Why:** A real cape floats out behind you when you move.

## How it works

Rotates bone `elem_cape` around x (positive = bottom swings backwards, away from the legs), clamped to 0-80 degrees:
- 6 at rest, plus up to 40 with walking/running speed (`query.modified_move_speed`, 0-1),
- plus 22 in the air (`!query.is_on_ground`: jumping, flying with a power), plus 22 while sneaking (the body bends forward),
- plus a small flutter `math.sin(query.life_time * 150)` (2 degrees, up to 6 when moving).

Queries in an attachable read the wearer (vanilla elytra uses `query.is_gliding` and `query.position_delta` the same way).

## How to use

- Change the numbers in the expression, deploy, reopen the world.

## `elem_icicle.animation.json` (2026-12-21, not yet tested in game)

`animation.elem.icicle.fly`, used by `../entity/ice_ball.entity.json`: rotates bone `icicle` of `geometry.elem_icicle` by `-query.target_x_rotation`, `-query.target_y_rotation` (as vanilla `animation.arrow.move`), so the icicle flies point first; scale 1.2. The point is at -z in the model (the front of a Bedrock entity model); if it flies backwards in game, flip the cubes in `art/elements/ice.mjs` (`ICICLE_CUBES`). The rotation it reads is set by the script every tick from the velocity, the way vanilla arrows store it (`pointAlong` in `src/main.ts`, 2026-12-22).

## `elem_weapon.animation.json` (2026-12-21, not yet tested in game)

How long weapons are held (shared, not element-specific; first user: the Icicle Spear). Bone `weapon` (see `../models/entity/`):
- `animation.elem_weapon.hold_long.first_person`: position -7, -3, -2; rotation 152, -9, 25 (vanilla `animation.trident.wield_first_person`).
- `animation.elem_weapon.hold_long.third_person`: position 1.5, -2.5, -10.5; rotation 97, -1.5, -49 (vanilla `animation.trident.wield_third_person`).
Picked by `controller.animation.elem_weapon.hold_long` (`../animation_controllers/`). The trident's raise/shake/riptide animations are not copied: they play while the item is used, and use is our power stream. Tune these numbers to move every long weapon at once.

## Related

- `../models/entity/` — the bone and its pivot
