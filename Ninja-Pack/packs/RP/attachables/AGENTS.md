# Ninja-Pack/packs/RP/attachables

**What:** One attachable per outfit piece, copied from vanilla `iron_*.json` attachables: `ninja_hood` (`geometry.humanoid.armor.helmet`), `ninja_gi` (`.chestplate`), `ninja_pants` (`.leggings`), `ninja_tabi` (`.boots`).

## How to use

- Hood, gi and tabi use texture `textures/models/armor/ninja_1`; pants use `ninja_2` (vanilla puts leggings on layer 2).
- Materials `armor` / `armor_enchanted`, enchant glint `textures/misc/enchanted_actor_glint`, render controller `controller.render.armor`.
- `parent_setup` hides the matching vanilla layer (`variable.helmet_layer_visible = 0.0;` etc.), as vanilla does.
- The identifier must equal the item id in `../../BP/items/`.

## Related

- `../textures/models/armor/` — the textures and UV layout
- Vanilla examples: `../../../../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/resource_pack/attachables/`
