# Souls-RNG/packs/RP/entity

**What:** Client entities (looks) of the power projectiles. All reuse **vanilla** materials, models and render controllers.

| File | Id | Look |
|---|---|---|
| `fireball.entity.json` | `elem:fireball` | Vanilla small fireball: material `fireball`, `textures/items/fireball`, `geometry.fireball`, `animation.actor.billboard`, `controller.render.fireball`, `scale` 0.75 (vanilla: 0.5) |
| `ice_ball.entity.json` | `elem:ice_ball` | Like a vanilla snowball: material `snowball`, `textures/items/snowball`, `geometry.item_sprite`, `controller.render.item_sprite`, billboard, `scale` 1.2 |
| `poison_ball.entity.json` | `elem:poison_ball` | Same item-sprite setup with `textures/items/slimeball`, `scale` 1.1 |
| `water_ball.entity.json` | `elem:water_ball` | Same item-sprite setup with our own `textures/items/water_power` (the water drop icon), `scale` 1.8 |
| `nature_ball.entity.json` | `elem:nature_ball` | Same item-sprite setup with our own `textures/items/nature_ball` (a green seed pod with thorns and a pink bud, drawn by `art/elements/nature.mjs`), `scale` 1.4 (added 2026-12-21) |
| `shadow_orb.entity.json` | `elem:shadow_orb` | Same item-sprite setup with our own `textures/items/shadow_orb` (a black ball with a violet rim, drawn by `art/elements/shadow.mjs`), `scale` 1.2 (added 2026-12-21) |
| `crystal_ball.entity.json` | `elem:crystal_ball` | Same item-sprite setup with our own `textures/items/crystal_ball` (a faceted pink gem, drawn by `art/elements/crystal.mjs`), `scale` 1.3 (added 2026-12-21) |
| `wind_ball.entity.json` | `elem:wind_ball` | Vanilla wind charge: material `breeze_wind`, `textures/entity/wind_charge`, `geometry.wind_charge`, `animation.wind_charge.rotate`, `controller.render.wind_charge` (hidden for its first 0.2 s, like vanilla) |

## Related

- `../../BP/entities/`
- Vanilla: `../../../../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/resource_pack/entity/` (`small_fireball`, `snowball`, `wind_charge_projectile`)
