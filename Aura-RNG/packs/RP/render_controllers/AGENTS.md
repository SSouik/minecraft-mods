# Aura-RNG/packs/RP/render_controllers

**What:** `elem_cape.render_controllers.json`: `controller.render.elem_cape`, used by the six cape attachables. Added 2026-12-20, **not tested in game yet**.
**Why:** Same as vanilla `controller.render.armor` (minus armor trims). No `part_visibility`: `c.is_first_person` is not available here (Molang error in game, 2026-12-20).

## Related

- `../attachables/`
- Vanilla: `render_controllers/armor.render_controllers.json` and `cape.render_controllers.json` in the bedrock-samples resource pack
