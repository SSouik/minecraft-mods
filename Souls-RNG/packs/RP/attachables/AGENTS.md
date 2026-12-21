# Souls-RNG/packs/RP/attachables

**What:** How the fourteen capes and the 42 armour pieces look when worn (56 files), plus `ice_spear.json`, the Icicle Spear's 3D look in the hand (2026-12-21, not yet tested in game; see below). Capes and armour: `<element>_cape.json`, `<element>_chestplate.json`, `<element>_pants.json`, `<element>_boots.json` for fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul. Capes added 2026-12-20; helmet-slot move, eyes and armour 2026-12-20: **work in game (2026-12-21)**. Earth, nature, light, then shadow, lava, crystal, then void added 2026-12-21, all work in game; soul added 2026-12-21, not yet tested in game.
**Why:** An attachable is the client-side look of an item on an entity. Vanilla armor uses fixed armor shapes; a hood plus a hanging cape needs its own geometry, like the vanilla elytra.

## How the capes work

- All fourteen are the same except `identifier`, the `item` condition and `textures.default` (`textures/models/armor/<element>_cape`).
- Format 1.10.0 (needed for `animations` / `scripts.animate`, as vanilla `elytra.json`).
- Geometry `geometry.elem_cape` (`../models/entity/`), one for all fourteen.
- Materials `armor` / `armor_enchanted`, glint texture `textures/misc/enchanted_actor_glint` (copied from vanilla armor; the capes can't be enchanted, so the glint never shows).
- `parent_setup`: `variable.helmet_layer_visible = 0.0;` like vanilla helmets (the cape is worn in the helmet slot since 2026-12-20).
- `animate`: `swing` = `animation.elem.cape.swing` (`../animations/`).
- Render controllers: `controller.render.elem_cape` (hood and cape) and `controller.render.elem_eyes` (glowing eyes, `../render_controllers/`).
- Eyes: second geometry `eyes` = `geometry.elem_eyes`, material `eyes` = `armor`, textures `eyes_<element>` (all fourteen in every cape, `textures/models/armor/elem_eyes_<element>`), and `scripts.pre_animation` sets `variable.elem_eye` (0 = no power, 1-14 = fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul) from `query.is_item_name_any('slot.weapon.mainhand', 'elem:<element>_power')`; an element with a weapon lists it in the same step (fire: `'elem:fire_power', 'elem:fire_sword'`; ice: `'elem:ice_power', 'elem:ice_spear'`, 2026-12-21).

## How the armour works

- Copied from Ninja-Pack (works in game) and vanilla `iron_*.json`: vanilla geometry `geometry.humanoid.armor.chestplate` / `.leggings` / `.boots`, `controller.render.armor`, materials `armor` / `armor_enchanted`, `parent_setup` `chest_layer_visible` / `leg_layer_visible` / `boot_layer_visible` = 0.
- Textures `textures/models/armor/<element>_armor_1` (chestplate, boots) and `_armor_2` (pants).
- Format 1.10.0 with an `item` condition for its own slot (`slot.armor.chest`, `.legs`, `.feet`), like the capes, so a held piece shows its icon.

## Held weapon: `ice_spear.json` (2026-12-21, not yet tested in game)

The Icicle Spear's look **in the hand** (the extruded 16x16 icon looked like a short sword). Copied from vanilla `attachables/trident.entity.json`: identifier `elem:ice_spear`, no `item` condition (applies wherever it's held), materials `entity_alphatest` / `entity_alphatest_glint`, textures `textures/models/elem_ice_spear` + `enchanted` = `textures/misc/enchanted_item_glint`, geometry `geometry.elem_ice_spear` (`../models/entity/`), `animate` `hold` = `controller.animation.elem_weapon.hold_long` (`../animation_controllers/`) with `hold_first_person` / `hold_third_person` = `animation.elem_weapon.hold_long.first_person` / `.third_person` (`../animations/elem_weapon.animation.json`), render controller vanilla `controller.render.item_default` (glint when enchanted). Another long weapon: copy it, change identifier, texture and geometry; keep the animation keys. Full notes: "Weapons" in `../../../AGENTS.md`.

## How to use

- New cape or piece: copy one, change the identifier, the `item` condition and the texture; add the item in `../../BP/items/`; textures come from the element's `../../../art/elements/<element>.mjs` once its id is in the list in `../../../art/make-textures.mjs`. A new element also needs, in **every** cape attachable, an `eyes_<element>` texture and one more step in the `variable.elem_eye` chain (next number), plus the texture at the same position in `Array.eyes` (`../render_controllers/elem_eyes.render_controllers.json`). Full list: "Adding an element" in `../../../AGENTS.md`.

## Related

- `../../../AGENTS.md` — "Capes"
- Vanilla: `attachables/elytra.json` in `../../../../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/resource_pack/`
- `item`: `{ "elem:<e>_cape": "query.is_item_name_any('slot.armor.head', 'elem:<e>_cape')" }` (was `slot.armor.chest`, verified in game): the model is used only when worn; held in the hand the flat icon shows (without it the whole cape was drawn in the hand).
