# Ink-Kunai/packs/BP/entities

**What:** `ink_kunai.json`: the flying kunai projectile. Copied from vanilla `arrow.json` / `snowball.json` (format 1.26.70).

## How to use

- `minecraft:projectile.on_hit.impact_damage.damage` (`min`/`max`): damage per hit.
- `power` = speed, `gravity` = how fast it drops, `uncertainty_base` = spread.
- `stick_in_ground` keeps it in a block until the script removes it and maybe drops an item.
