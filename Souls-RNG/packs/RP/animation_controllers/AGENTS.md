# Souls-RNG/packs/RP/animation_controllers

**What:** `elem_weapon.animation_controllers.json`: `controller.animation.elem_weapon.hold_long`, shared by every long held weapon (so far the Icicle Spear, `../attachables/ice_spear.json`, the Wind Glaive, the Tide Trident, the Sun Lance, the Shadow Scythe and the Soul Staff). Added 2026-12-21, **not yet tested in game**.
**Why:** First and third person need different hold transforms. Like vanilla `controller.animation.trident.wield`, two states switch on `c.is_first_person` (works in an animation controller; it fails in a render controller, see `../render_controllers/AGENTS.md`).

## How it works

- State `first_person` plays the attachable's `hold_first_person`, state `third_person` its `hold_third_person` (both in `../animations/elem_weapon.animation.json`, bone `weapon`).
- The trident's extra raise/shake/riptide animations while using the item are left out: use is the power stream, so the weapon keeps its normal hold.

## How to use

- A new long weapon's attachable maps `hold` to this controller and `hold_first_person` / `hold_third_person` to the two shared animations; nothing to change here.

## Related

- Vanilla: `animation_controllers/trident.animation_controllers.json` in `../../../../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/resource_pack/`
