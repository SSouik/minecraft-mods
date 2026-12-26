# Cooper-City-Core/packs/RP/particles

**What:** The add-on's own particle effects, used by the bathroom blocks and the fireplaces. Spawned from script with `dimension.spawnParticle("furn:<id>", location)` in `../../../src/main.ts`.
**Why:** Most vanilla water particles use `emitter_rate_manual` and may not show up when spawned from script, so these use `emitter_rate_instant`. All draw from vanilla `textures/particle/particles` (drip sprite at uv 8,56; splash sprites at 24-48,8; smoke flipbook at 56,0).

| File | Id | Used by |
|---|---|---|
| `tap_drops.json` | `furn:tap_drops` | Sink tap running (2 drops, tiny radius) |
| `shower_drops.json` | `furn:shower_drops` | Shower running (4 drops, radius 0.2); drops fall with gravity and vanish on contact |
| `splash.json` | `furn:splash` | Toilet flush, bathtub filling |
| `steam.json` | `furn:steam` | Full bathtub |
| `chimney_smoke.json` | `furn:chimney_smoke` | Lit fireplace / wood stove: grey smoke rising out of the chimney (above the roof when indoors) (steam copy, bigger, longer) |
| `fire_flame.json` | `furn:fire_flame` | Lit fireplace: small flames in the firebox (vanilla flame sprite at uv 0,24) |
| `kit_grid.json` | `furn:kit_grid` | The build kit placement map (`../../../src/kitplacer.ts`): one flat square lying on the ground (`facing_camera_mode` `emitter_transform_xz`, material `particles_blend`, own texture `textures/particle/kit_grid`). The script sets everything per particle with a `MolangVariableMap`: `variable.color` (tint), `variable.half_x` / `variable.half_z` (half size in blocks along x and z), `variable.life` (seconds), `variable.u` (0 = tile with a frame, 16 = plain: outline bars and yard dots). Not yet seen in game (2026-12-25) |

Untested in game (2026-12-20).

## Related

- `../../../../../04-Reference/Minecraft-Bedrock/` — Aura-RNG's particles are the tested examples these follow
