# Cooper-City-Cars/packs/BP/blocks

**What:** `car_light.json` = `furn:car_light`: an invisible block that only gives light (13), with no collision, no selection box, no drops, replaceable, not in the creative inventory. Written by `make-cars.mjs` (`lightBlock()`).
**Why:** A driven car's headlights at night. Core's script moves it along with the car; its own tick (once a second, component `furn:car_light` in Core's `src/cars.ts`) removes it when no car with someone in it is near, so none is ever left behind.

## Related

- `Cooper-City-Cars/AGENTS.md` (the vehicles, how to add one), `Cooper-City-Core/art/AGENTS.md` (`make-cars.mjs`)
