# Souls-RNG/packs/RP/render_controllers

**What:** `elem_cape.render_controllers.json`: `controller.render.elem_cape`, used by the fourteen cape attachables. Added 2026-12-20, works in game.
**Why:** Same as vanilla `controller.render.armor` (minus armor trims). No `part_visibility`: `c.is_first_person` is not available here (Molang error in game, 2026-12-20).

## `elem_eyes.render_controllers.json` (added 2026-12-20, works in game 2026-12-21)

`controller.render.elem_eyes`: geometry `Geometry.eyes`, material `Material.eyes`, texture `Array.eyes[math.max(variable.elem_eye - 1.0, 0.0)]` (array of the fourteen `Texture.eyes_<element>`, in element order: fire ... water, earth, nature, light, shadow, lava, crystal, void, soul), `ignore_lighting: true` (glow, as vanilla breeze/creaking eyes and the warden), `part_visibility` `variable.elem_eye > 0.0` (hidden when no power is held). `variable.elem_eye` is set by each cape attachable's `pre_animation`.

**Turn the eyes off:** change `"*": "variable.elem_eye > 0.0"` to `"*": false`.

## Related

- `../attachables/`
- Vanilla: `render_controllers/armor.render_controllers.json`, `cape.render_controllers.json`, `breeze.render_controllers.json` (eyes), `bow.render_controllers.json` (texture arrays) in the bedrock-samples resource pack
