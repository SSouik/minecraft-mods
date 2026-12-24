# Emberwood/src

**What:** TypeScript source of the script, compiled to `../build/` and deployed as `BP/scripts/`. Relative imports use `.js`.

| File | What |
|---|---|
| `main.ts` | Entry: the `ember:fire` block component, `/emberwood`, the `ember:test` script-event hooks, events (join, spawn, death), the loops |
| `config.ts` | **Every tunable number** (clock, fuel values, burn rates, levels, radii, Mossmaw count and speed, camp layout, sounds, particle ids) |
| `state.ts` | Fires and camp in world dynamic properties; the scoreboard copies for the GameTests; test overrides |
| `ember.ts` | Fuel values, feeding by hand and by dropped items, burning, going out, levelling up, the action bar |
| `circle.ts` | Pushing monsters out of a lit circle, removing ones that spawn inside, the torch bubble, edge sparks |
| `clock.ts` | Day and night via `world.setTimeOfDay`, dusk and dawn |
| `mossmaw.ts` | Spawning Mossmaws on the ground 30-45 blocks out at nightfall, removing them at dawn |
| `camp.ts` | Building the camp, start / reset, spawn points, game rules, status text |

## Loops (20 ticks = 1 s)

Clock every 2 ticks; burn and action bar every 20; push-out and torch bubble every 4; dropped fuel every 10; edge sparks every 10. Nothing runs (beyond a cheap check) without any Ember or camp.

## Related

- `../../node_modules/@minecraft/server/index.d.ts` — API types
- `../../gametest/src/emberwood.ts` — the tests
