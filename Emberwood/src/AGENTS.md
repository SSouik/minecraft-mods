# Emberwood/src

**What:** TypeScript source of the script, compiled to `../build/` and deployed as `BP/scripts/`. Relative imports use `.js`.

| File | What |
|---|---|
| `main.ts` | Entry: the `ember:fire` block component, `/emberwood`, the `ember:test` script-event hooks, events (join, spawn, death), the loops |
| `config.ts` | **Every tunable number** (clock, fuel values, burn rates, levels, radii, Mossmaw count and speed, camp layout, sounds, particle ids) |
| `state.ts` | Fires and camp in world dynamic properties; the scoreboard copies for the GameTests; test overrides |
| `ember.ts` | Fuel values, feeding by hand and by dropped items, burning, going out, levelling up, the action bar |
| `circle.ts` | Pushing the Mossmaw out of a lit circle, removing one that appears inside, the torch bubble and torch-hit scare, edge sparks (ordinary monsters are not pushed) |
| `clock.ts` | Day and night via `world.setTimeOfDay`, dusk and dawn |
| `mossmaw.ts` | Spawning the one Mossmaw on the ground 30-45 blocks out at nightfall, removing it at dawn |
| `raid.ts` | Night raids: waves of vanilla monsters (tag `ember_raider`) 22-30 blocks out, nudged towards camp, removed at dawn |
| `camp.ts` | Building the camp, start / reset, spawn points, game rules, status text |
| `hikers.ts` | The four hikers: their part of the camp (well, garden, tree farm, beds), hiding them (at the Hushwood's hideouts), freeing and rescuing, needs, jobs, bedtime, death and return at dawn |
| `hushwood.ts` | The Hushwood's layout (centre, ground height, radii, hideouts, pond, stream, cliff, seed, map version, the world's mark). Pure data: `../map/plan.mjs` imports the compiled copy |
| `map.ts` | Is this an Emberwood world (the mark, or a test map), the edge push-back, spawn distances kept inside the edge, starting by itself |
| `adventure.ts` | Adventure mode and the fog in the Hushwood, the stamper (`can_destroy` / `can_place_on` on known items), start and respawn kits |
| `regrow.ts` | Mined coal ore and cut trees' stumps, grown back at dawn |

## Loops (20 ticks = 1 s)

Clock every 2 ticks; burn and action bar every 20; push-out and torch bubble every 4; dropped fuel every 10; edge sparks every 10; raider nudge every 20 at night; hikers every 20; stamper every 20, map edge every 10, auto start every 20 (these three only in an Emberwood world). Nothing runs (beyond a cheap check) without any Ember or camp.

## Related

- `../../node_modules/@minecraft/server/index.d.ts` — API types
- `../../gametest/src/emberwood.ts` — the tests
