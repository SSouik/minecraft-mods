# Cooper-City-Cars/packs/RP/animations

**What:** `car.animation.json`: `animation.furn_car.drive_<wheel radius>`, one per wheel size (4, 4.5 and 6 px). The wheels turn with the distance driven (`query.modified_distance_moved`), and the front wheels turn left / right with the entity property `furn:steer` (`STEER_ANGLE` in `make-cars.mjs`). No script needed for either.

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
