# Elemental-Powers/packs/RP/particles

**What:** Fire particles, all on the vanilla `textures/particle/particles` atlas (flame sprite at uv 0,24; smoke flipbook at 56,0).

| Id | Spawned | Look |
|---|---|---|
| `elem:flame_stream` | Every tick at the hand while streaming | 4 flames flying along `variable.stream.direction_*` at `variable.stream.speed`, growing, white-yellow -> orange -> dark red, rising, die on walls |
| `elem:flame_smoke` | Every 3 ticks near the end of the stream | 2 grey smoke puffs drifting up |
| `elem:fireball_trail` | Every tick at a flying fireball | 3 small shrinking flames |
| `elem:fire_burst` | Fireball hit | 40-55 flames bursting outwards (plus vanilla `minecraft:large_explosion`) |

## How to use

- The script sets `variable.stream` with `MolangVariableMap.setSpeedAndDirection`; speed = range / 0.41 so the flames end where the stream ends.
- Change colours in `minecraft:particle_appearance_tinting` gradients. Reopen the world after changes.

## Related

- `../../../src/main.ts` — `streamTick`, `ELEMENTS.fire`
