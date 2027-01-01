# Minecraft-Mods/Emberwood/map

**What:** The Hushwood, Emberwood's own world (since 2027-01-01): a generator that makes the map from a fixed seed, the world it made, and its top-down picture. `tools/package.mjs` turns `world/` plus the Emberwood packs into `Emberwood.mctemplate`.
**Why:** Samuel (2027-01-01): Emberwood should be played in a set world that isn't very large, in Adventure mode, not dropped somewhere random in a normal world. Medium map (~250 x 250), one map first.

## Contents

| Path | What |
|---|---|
| `plan.mjs` | Works out every block from the seed in Node: heights (rolling ground, flat camp clearing, the cliff), ground columns, coal in the cliff, pond, stream, the Hunter's rock, trees (oak, birch, spruce, dark oak; a dense dark oak / spruce treeline ring; the great old oak), plants, animals; checks the things the game counts on (hideouts on dry ground, water within the Hunter's fishing range, flat camp, enough coal). Only integer hashing and + - * / sqrt, so the same seed always gives the same map. Layout numbers are in `../src/hushwood.ts` (shared with the game script) |
| `render.mjs` | `hushwood.png` from the plan: top-down, height shading, camp (orange), hideouts (yellow rings), edge (red dashes) |
| `runner.js` | Runs on Bedrock Dedicated Server in a throwaway generator pack: places the plan tile by tile (ticking areas), solid blocks, then water, then plants; spawns the animals; marks the world (scoreboard `ember_map`, participant `hushwood` = `HUSHWOOD_VERSION`) and sets the spawn beside camp |
| `template.json` | The world template's name, description, uuids and base game version |
| `world/` | **Generated**, committed: `level.dat` and `db/` of the map. Never edit by hand; rerun the generator |
| `hushwood.png` | **Generated**: the picture |

## How to use

- Change the map: edit `../src/hushwood.ts` (layout) or `plan.mjs` (how it looks), bump `HUSHWOOD_VERSION`, then from the repo root `node tools/make-map.mjs` (builds Emberwood, plans, draws, builds the world on BDS in a few minutes; needs a free GameTest server folder). `--png`: only the picture. Show the picture to Samuel before committing.
- Check the template: `node tools/make-map.mjs verify` packages `Emberwood.mctemplate`, unzips it into a BDS world with a probe pack and checks the mark, the embedded Emberwood pack running, the camp ground, trees and water.
- The world: a void world (flat, one layer of air, forest biome), Adventure, cheats off, no experiments, spawn radius 0, name Hushwood. Outside the round map there is nothing; the game pushes everyone back at `EDGE_RADIUS`.
- Camp, hikers and the rest are not in the world: the game builds them when it starts by itself (first player in).

## Related

- `../src/hushwood.ts`, `../src/map.ts` — the layout and the game side (edge, auto start, Emberwood-world check)
- `../../tools/make-map.mjs`, `../../tools/package.mjs` — generator driver, packaging
- `../../docs/designs/forest-survival.md` — the design
