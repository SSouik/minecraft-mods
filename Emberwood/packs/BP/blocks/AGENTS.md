# Emberwood/packs/BP/blocks

**What:** `ember.json`, the Ember (`ember:ember`, format 1.26.60). Its fuel, level bar and safe circle are run by the script (`../../../src/ember.ts`, `circle.ts`); the block only shows them.

- States: `ember:level` 1..5 (int range), `ember:lit` `[false, true]`. Placed from the creative menu: level 1, unlit, no fuel.
- Geometry `geometry.ember_fire` (from the art agent) with `bone_visibility`: `ring` and `logs` always, `coals` when not lit, `flame_n` only when lit at level n (`q.block_state('ember:lit') && q.block_state('ember:level') == n`).
- Materials: `*` = `ember_fire` and `flames` = `ember_flames` (no face dimming), both `blend`: every material instance of a block must use the same render_method (BDS logs "All MaterialInstances must use the same render_method" otherwise; seen 2026-12-24).
- Light 3 when out (glowing coals), 15 when lit (permutation on `ember:lit`).
- Custom component `ember:fire`: `onPlace` starts tracking it, `onBreak` forgets it, `onPlayerInteract` feeds it from the hand (sneak = the whole stack).
- Can't be mined in survival or blown up (`destructible_by_mining` / `destructible_by_explosion` false); creative breaks it. Drops nothing.
- Collision 4 px high, so dropped items land on it and get thrown in.

**Untested in game:** the bool state (the schema lists string arrays; Microsoft's docs allow `[false, true]`; BDS loads it).
