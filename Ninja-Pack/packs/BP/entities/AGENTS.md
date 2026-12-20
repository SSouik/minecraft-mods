# Ninja-Pack/packs/BP/entities

**What:** Server-side definitions of the flying kunai: `ninja:ink_kunai`, `poison_kunai`, `fire_kunai`, `ice_kunai` (`format_version` 1.26.70). Each shares its id with the item that throws it.

## How to use

- Modeled on vanilla `arrow`/`snowball`: `minecraft:projectile` with `power` 2.2, `gravity` 0.04, `impact_damage` 4-5 with knockback, `destroy_on_hit`, `stick_in_ground`. Family `projectile`, `ninja_kunai`.
- Change damage, speed or drop here; keep the four files in step. The element powers run in `../../../src/main.ts`.
- Client look: `../../RP/entity/`.

## Related

- `../../../../../../04-Reference/Minecraft-Bedrock/items-blocks-recipes.md` — "Throwable items and projectiles"
