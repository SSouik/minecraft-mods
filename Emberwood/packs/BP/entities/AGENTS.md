# Emberwood/packs/BP/entities

**What:** `mossmaw.json`, the Mossmaw (`ember:mossmaw`, format 1.26.70): the night creature.

- Families `ember_mossmaw`, `monster`, `mob`. The safe circle pushes only `ember:mossmaw` out.
- **Invincible** (Samuel, 2026-12-24): `damage_sensor` cause `all` deals no damage; 60 health only for show. Hits for 7 (a player dies in 3 hits), slow (`movement` 0.2, `melee_box_attack` speed 1.25), knockback resistance 0 so the circle can push it.
- `fire_immune`. Light and fire scare it: the circle, a held torch (bubble) and a torch hit (thrown back, `src/circle.ts`).
- Hunts players and `ember_hiker` (the hikers) up to 32 blocks, `must_see` false.
- `is_spawnable` true (spawn egg) but no spawn rules: it never spawns by itself. The script brings it out at night (`../../../src/mossmaw.ts`) and removes it at dawn.
- `test.spawnWithoutBehaviors` refuses it (`onlyWorksWithMobs`); GameTests spawn it with `dimension.spawnEntity`.

## The hikers: `hiker_lumberjack|gardener|guard|hunter.json` (2026-12-24)

One template (generated once), format 1.26.70. Families `ember_hiker`, `ember_<job>`, `irongolem` (night raiders go for them), `mob`; 20 health; property `ember:resting` (bool, client synced: the art's sleeping pose). Held item from `minecraft:equipment` (`../loot_tables/entities/hiker_<job>_gear.json`: iron axe, iron hoe, iron sword, bow; never dropped). `minecraft:tameable` (probability 0: only the script tames, so `follow_owner` works), `minecraft:interact` (event `ember:interacted`, button "Talk"), `minecraft:nameable` (name tags), `minecraft:persistent`. No damage from players, other hikers, falls, suffocation, drowning; `hurt_by_target` never on players, hikers or the Mossmaw.

Groups, switched by the script with events: `ember:lost` (stand and look round), `ember:following` (`follow_owner`), `ember:settled` (home restriction 10, strolls, plus the job: Guard `nearest_attackable_target` monsters within 20 except creepers and the Mossmaw + `melee_box_attack`; Hunter farm animals within 16 + `ranged_attack` with arrows), `ember:resting` (nothing: lies still; sets `ember:resting`). A spawn-egg hiker has no group (stands still) and isn't part of the game.
