# Emberwood/packs/BP/entities

**What:** `mossmaw.json`, the Mossmaw (`ember:mossmaw`, format 1.26.70): the night creature.

- Families `ember_mossmaw`, `monster`, `mob`. The safe circle pushes only `ember:mossmaw` out.
- **Invincible** (Samuel, 2026-12-24): `damage_sensor` cause `all` deals no damage; 60 health only for show. Hits for 7 (a player dies in 3 hits), slow (`movement` 0.2, `melee_box_attack` speed 1.25), knockback resistance 0 so the circle can push it.
- `fire_immune`. Light and fire scare it: the circle, a held torch (bubble) and a torch hit (thrown back, `src/circle.ts`).
- Hunts players and `ember_hiker` (the hikers, next PR) up to 32 blocks, `must_see` false.
- `is_spawnable` true (spawn egg) but no spawn rules: it never spawns by itself. The script brings it out at night (`../../../src/mossmaw.ts`) and removes it at dawn.
- `test.spawnWithoutBehaviors` refuses it (`onlyWorksWithMobs`); GameTests spawn it with `dimension.spawnEntity`.
