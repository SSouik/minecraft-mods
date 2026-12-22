# Cooper-City-Core/packs/BP/blocks

**What:** One `minecraft:block` file per furniture block (`format_version` 1.26.60, checked against `vendor/bedrock-samples/metadata/json_schemas/server/block/1.26.60`). **Empty since 2026-12-21:** every block's files moved to its room add-on (`Cooper-City-<Room>/`, same layout and rules); newly generated blocks land here until `art/move-to-room.mjs` moves them.

Each has: `display_name` (`tile.furn:<id>.name`), `geometry` (`geometry.furn_<model>`), `material_instances`, `collision_box` (array of `{origin, size}`), `selection_box`, `destructible_by_mining.seconds_to_destroy`, `destructible_by_explosion`, `light_dampening` 0, `map_color`, custom components (`furn:power`, `furn:device`, `furn:seat`, `furn:couch_shape`).
Directional blocks: `placement_direction` trait + 4 rotation permutations. Switchable blocks: a state + permutations that swap textures and set `light_emission`.

## How to use

- Boxes are in pixels for the north-facing model (front = `-z`); the rotation turns them.
- In permutations, `material_instances` replaces the whole map: list every material.
- Full table of blocks: `../../../AGENTS.md`.

## Related

- `../../RP/models/blocks/` — geometry; `../../RP/textures/terrain_texture.json` — texture names
