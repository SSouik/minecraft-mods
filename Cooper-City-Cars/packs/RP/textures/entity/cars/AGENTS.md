# Cooper-City-Cars/packs/RP/textures/entity/cars

**What:** `family_car_<colour>.png` (8), `police_car.png`, `fire_truck.png`, `ice_cream_truck.png`, `school_bus.png`: every face of every cube has its own picture in these (1 texel per model pixel), laid out by `make-cars.mjs`. Windows are fully transparent; the lamps' pixels are half transparent, which the `glow` material shows as light.

Never edit by hand: the layout changes whenever a model does.

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
