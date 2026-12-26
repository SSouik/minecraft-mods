# Cooper-City-Cars/packs/BP/entities

**What:** The vehicles: `furn:family_car`, `furn:police_car`, `furn:fire_truck`, `furn:ice_cream_truck`, `furn:school_bus`. Written by `make-cars.mjs` (`entityJson()`).
**Why:** A car is an entity you ride; Core's script reads the driver's stick and moves it.

Every vehicle has the same components: family `furn_car`; `rideable` (players only, first seat drives, `interact_text` "Drive"); `interact` (a tap with the Car Key in hand fires `furn:pick_up`); `physics` (gravity and block collision); `variable_max_auto_step` 1.0625 (climbs one block); `buoyant` (floats on water); `damage_sensor` no damage, `knockback_resistance` 1, `fire_immune`, `persistent`; `body_rotation_always_follows_head` (the model points where the script's `setRotation` says); properties `furn:siren` (bool) and `furn:steer` (-1..1), both synced to the client for the model. No AI, no movement component, not pushable.

The family car's colour is `minecraft:variant` (0 red ... 7 purple), set by the spawn event its item names: `furn:family_car<furn:blue>`.

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
- `Cooper-City-Core/src/cars.ts` — what moves them
