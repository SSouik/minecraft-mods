# Cooper-City-Core/packs/BP/entities

**What:** `seat.json` = `furn:seat`, the invisible seat the script spawns when a player sits on a couch, arm chair or dining chair.
**Why:** Bedrock has no "sit" for players; riding an invisible entity is the standard trick.

Components: `rideable` (1 seat at `[0,0,0]`, players only, `crouching_skip_interact`), `physics` without gravity or collision, `damage_sensor` (no damage), `knockback_resistance` 1, `fire_immune`, tiny `collision_box`. Not pushable (no `pushable_*` components). `is_summonable` true so the script can spawn it; `is_spawnable` false (no spawn egg).

## How to use

- The script removes seats with no rider; there is nothing to clean up by hand. `/kill @e[type=furn:seat]` removes them all.
- Sitting height: tune `SEAT_HEIGHT` in `../../../src/main.ts`, not the seat position here.

## Related

- `../../RP/entity/seat.entity.json`, `../../RP/models/entity/seat.geo.json`
