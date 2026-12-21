# Aura-RNG/packs/RP/attachables

**What:** How the six capes look when worn: `<element>_cape.json` for fire, ice, wind, poison, lightning, water (`elem:<element>_cape`). Added 2026-12-20. **Built, not tested in game yet.**
**Why:** An attachable is the client-side look of an item on an entity. Vanilla armor uses fixed armor shapes; a hood plus a hanging cape needs its own geometry, like the vanilla elytra.

## How it works

- All six are the same except `identifier` and `textures.default` (`textures/models/armor/<element>_cape`).
- Format 1.10.0 (needed for `animations` / `scripts.animate`, as vanilla `elytra.json`).
- Geometry `geometry.elem_cape` (`../models/entity/`), one for all six.
- Materials `armor` / `armor_enchanted`, glint texture `textures/misc/enchanted_actor_glint` (copied from vanilla armor; the capes can't be enchanted, so the glint never shows).
- `parent_setup`: `variable.chest_layer_visible = 0.0;` like vanilla chestplates and the elytra.
- `animate`: `swing` = `animation.elem.cape.swing` (`../animations/`).
- Render controller `controller.render.elem_cape` (`../render_controllers/`): hides hood and cape in first person.

## How to use

- New cape: copy one, change the identifier and texture; add the item in `../../BP/items/` and the texture in `../../../art/make-textures.mjs`.

## Related

- `../../../AGENTS.md` — "Capes"
- Vanilla: `attachables/elytra.json` in `../../../../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/resource_pack/`
- `item`: `{ "elem:<e>_cape": "query.is_item_name_any('slot.armor.chest', 'elem:<e>_cape')" }`: the model is used only when worn; held in the hand the flat icon shows (without it the whole cape was drawn in the hand).
