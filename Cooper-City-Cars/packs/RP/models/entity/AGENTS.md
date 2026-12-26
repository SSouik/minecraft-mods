# Cooper-City-Cars/packs/RP/models/entity

**What:** `<vehicle>.geo.json` (`geometry.furn_<vehicle>`), written by `make-cars.mjs` from its model functions (`sedan`, `fireTruck`, `iceCreamTruck`, `schoolBus`). Front = -z, 16 px = one block.

Bones every model has (the animation and render controllers use the names): `car` (root), `body`, `glow` (headlights and tail lights), `steer_fl` / `steer_fr` (front wheels' steering) with `wheel_fl` / `wheel_fr` inside, `wheel_rl` / `wheel_rr`. The police car adds `siren_red` / `siren_blue` (the lit lamps). A wheel is four slabs through the hub (an octagon).

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
