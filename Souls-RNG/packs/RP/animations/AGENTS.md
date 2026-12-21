# Souls-RNG/packs/RP/animations

**What:** `elem_cape.animation.json`: `animation.elem.cape.swing`, the cape swing used by every cape attachable (`../attachables/`). Added 2026-12-20, **not tested in game yet**.
**Why:** A real cape floats out behind you when you move.

## How it works

Rotates bone `elem_cape` around x (positive = bottom swings backwards, away from the legs), clamped to 0-80 degrees:
- 6 at rest, plus up to 40 with walking/running speed (`query.modified_move_speed`, 0-1),
- plus 22 in the air (`!query.is_on_ground`: jumping, flying with a power), plus 22 while sneaking (the body bends forward),
- plus a small flutter `math.sin(query.life_time * 150)` (2 degrees, up to 6 when moving).

Queries in an attachable read the wearer (vanilla elytra uses `query.is_gliding` and `query.position_delta` the same way).

## How to use

- Change the numbers in the expression, deploy, reopen the world.

## Related

- `../models/entity/` — the bone and its pivot
