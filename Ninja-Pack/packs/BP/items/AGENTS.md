# Ninja-Pack/packs/BP/items

**What:** The 12 item definitions (`format_version` 1.21.90): outfit `ninja_hood`, `ninja_gi`, `ninja_pants`, `ninja_tabi`; `<element>_kunai` and `<element>_katana` for ink, poison, fire, ice.

## How to use

- Outfit: `minecraft:wearable` (`slot.armor.head/chest/legs/feet`, `protection`), `minecraft:durability`, `minecraft:enchantable` (`armor_head/torso/legs/feet`), repair with black wool, tag `minecraft:is_armor`. The look comes from `../../RP/attachables/`.
- Kunai: `minecraft:throwable` + `minecraft:projectile` (spawns the same-named entity in `../entities/`), stack 16, `minecraft:cooldown` 0.35 s. Damage is on the entity, not here.
- Katana: `minecraft:damage` 7, durability 500, enchantable as `sword`, tag `minecraft:is_sword`, repair with iron ingots.
- Icons use the string form `"minecraft:icon": "ninja_<id>"`, matching short names in `../../RP/textures/item_texture.json`. Names are `.lang` keys (`item.ninja:<id>`).
- Powers are not here; they're in `../../../src/main.ts`, matched by item id.

## Related

- `../recipes/`
- `../../../../../../04-Reference/Minecraft-Bedrock/items-blocks-recipes.md`
