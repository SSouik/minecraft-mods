# Souls-RNG/packs/BP/items

**What:** Fourteen power items (format 1.26.70), Equipment tab, all the same apart from id, name key, icon and element:

| File | Id | `elem:power` element | Icon |
|---|---|---|---|
| `fire_power.json` | `elem:fire_power` | `fire` | `elem_fire_power` |
| `ice_power.json` | `elem:ice_power` | `ice` | `elem_ice_power` |
| `wind_power.json` | `elem:wind_power` | `wind` | `elem_wind_power` |
| `poison_power.json` | `elem:poison_power` | `poison` | `elem_poison_power` |
| `lightning_power.json` | `elem:lightning_power` | `lightning` | `elem_lightning_power` |
| `water_power.json` | `elem:water_power` | `water` | `elem_water_power` |
| `earth_power.json` | `elem:earth_power` | `earth` | `elem_earth_power` |
| `nature_power.json` | `elem:nature_power` | `nature` | `elem_nature_power` |
| `light_power.json` | `elem:light_power` | `light` | `elem_light_power` |
| `shadow_power.json` | `elem:shadow_power` | `shadow` | `elem_shadow_power` |
| `lava_power.json` | `elem:lava_power` | `lava` | `elem_lava_power` |
| `crystal_power.json` | `elem:crystal_power` | `crystal` | `elem_crystal_power` |
| `void_power.json` | `elem:void_power` | `void` | `elem_void_power` |
| `soul_power.json` | `elem:soul_power` | `soul` | `elem_soul_power` |

84 files in all: these fourteen plus the capes, armour, the Fire Sword, the Icicle Spear, the Wind Glaive, the Venom Dagger, the Thunder Hammer, the Tide Trident, the Boulder Axe, the Thorn Whip-Sword, the Sun Lance, the Shadow Scythe, the Magma Greatsword, the Amethyst Blade, the Rift Katana and the Soul Staff below (earth, nature, light, then shadow, lava, crystal, then void added 2026-12-21, all work in game; soul added 2026-12-21, not yet tested in game).

## Capes (added 2026-12-20, work in game)

`<element>_cape.json` for fire, ice, wind, poison, lightning, water, earth, nature, light, shadow, lava, crystal, void, soul: `elem:<element>_cape`, names "Fire Cape" ... "Soul Cape", icon `elem_<element>_cape`. Format 1.26.70, Equipment tab, group `elem:capes` (see `../item_catalog/`).
- `minecraft:wearable` `slot.armor.head` (moved from the chest slot 2026-12-20, so the chestplates fit; works in game), `protection` 2 (like a helmet). One item = hood + cape; the look is the attachable in `../../RP/attachables/`.
- `minecraft:durability` 1000; `minecraft:repairable` with the cape's wool (+250). Tag `minecraft:is_armor`. Rarity rare, stack 1.
- No `minecraft:enchantable` and no glint: can't be enchanted, never shimmers.
- The bonus with the matching power is in the script (`CAPE_MATCH_BONUS`).

## Armour (added 2026-12-20, works in game)

`<element>_chestplate.json`, `<element>_pants.json`, `<element>_boots.json` for the fourteen elements: `elem:<element>_<piece>`, names "Fire Chestplate", "Fire Pants", "Fire Boots" ..., icon `elem_<element>_<piece>`. Format 1.26.70, Equipment tab, groups `elem:chestplates`, `elem:pants`, `elem:boots`.
- `minecraft:wearable`: chestplate `slot.armor.chest` protection 6, pants `slot.armor.legs` 5, boots `slot.armor.feet` 2 (iron values).
- `minecraft:durability` 800; `minecraft:repairable` with the element's wool (+200). Tag `minecraft:is_armor`. Rarity rare, stack 1. No enchanting, no glint (like the capes).
- Full set bonus (cape + all three of the held power's element: Resistance I) is in the script (`FULL_SET_BONUS`).

## Weapons (added 2026-12-21; Fire Sword, Icicle Spear and Wind Glaive work in game, Venom Dagger, Thunder Hammer, Tide Trident, Boulder Axe, Thorn Whip-Sword, Sun Lance, Shadow Scythe, Magma Greatsword, Amethyst Blade, Rift Katana and Soul Staff not yet tested)

`fire_sword.json`: `elem:fire_sword` "Fire Sword", icon `elem_fire_sword`, format 1.26.70, Equipment tab, group `elem:weapons` (see `../item_catalog/`). Gives exactly the powers of Fire Power: the same `use_modifiers` and `"elem:power": { "element": "fire" }`, and the script maps the id to fire (`src/core/items.ts`, `weapon` in `src/elements/fire.ts`). Sword parts (like the Ninja Pack katanas): `hand_equipped` true, `minecraft:damage` 6, `can_destroy_in_creative` false, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`. **No `minecraft:durability`**: it never breaks. Checklist for the next weapon: "Weapons" in `../../../AGENTS.md`.

`ice_spear.json` (2026-12-21, not yet tested in game): `elem:ice_spear` "Icicle Spear", icon `elem_ice_spear`: a copy of `fire_sword.json` with `"elem:power": { "element": "ice" }` (same damage 6, `enchantable` slot `sword`, tag `minecraft:is_sword`, no durability). No vanilla spear components (charge, lunge): hold use stays the Ice stream.

`wind_glaive.json` (2026-12-21, not yet tested in game): `elem:wind_glaive` "Wind Glaive", icon `elem_wind_glaive`: a copy of `ice_spear.json` with `"elem:power": { "element": "wind" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Held as a 3D staff-like glaive (`../../RP/attachables/wind_glaive.json`); a melee hit also pushes the mob away (script, `weaponHit` in `src/elements/wind.ts`).

`poison_dagger.json` (2026-12-21, untested in game): `elem:poison_dagger` "Venom Dagger", icon `elem_poison_dagger`: a copy of `fire_sword.json` with `"elem:power": { "element": "poison" }` and `minecraft:damage` **5** (a quick light blade; the others 6), `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability. A short weapon: no attachable, the icon is held like a vanilla sword. A melee hit also poisons the mob (script, `weaponHit` in `src/elements/poison.ts`).

`lightning_hammer.json` (2026-12-21, not yet tested in game): `elem:lightning_hammer` "Thunder Hammer", icon `elem_lightning_hammer`: a copy of `fire_sword.json` with `"elem:power": { "element": "lightning" }` and damage **7** (`enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). No attachable: held as the extruded icon like a vanilla tool. A melee hit is a thunder smack (stun, knock, sparks, soft thunder) and at most every 3 s calls down the lightning strike on the mob (script, `weaponHit` in `src/elements/lightning.ts`).

`water_trident.json` (2026-12-21, not yet tested in game): `elem:water_trident` "Tide Trident", icon `elem_water_trident`: a copy of `wind_glaive.json` with `"elem:power": { "element": "water" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). **No** vanilla trident components (no throwing, riptide, `minecraft:projectile`): hold use stays the Water stream. Held as a 3D trident (`../../RP/attachables/water_trident.json`); a melee hit is a wave smack: splash, push, puts out fire, Slowness (script, `weaponHit` in `src/elements/water.ts`).

`earth_axe.json` (2026-12-21, not yet tested in game): `elem:earth_axe` "Boulder Axe" (not "Stone Axe", so it isn't confused with vanilla's), icon `elem_earth_axe`: a copy of `fire_sword.json` with `"elem:power": { "element": "earth" }`, **damage 7**, `enchantable` slot `sword` value 14 (the `axe` slot's enchants are digging ones, useless on an item that never breaks and doesn't dig), tag `minecraft:is_sword` (no `minecraft:is_axe`: vanilla tests that tag for axe actions such as scraping the copper golem, which could take over hold use), no durability, no attachable (held like a vanilla axe from the icon). A melee hit is a ground slam (script, `weaponHit` in `src/elements/earth.ts`).

`nature_sword.json` (2026-12-21, not yet tested in game): `elem:nature_sword` "Thorn Whip-Sword", icon `elem_nature_sword`: a copy of `fire_sword.json` with `"elem:power": { "element": "nature" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Sword length, no attachable (the icon held like a sword). A melee hit also roots the mob and heals the holder a little (script, `weaponHit` in `src/elements/nature.ts`).

`light_lance.json` (2026-12-21, not yet tested in game): `elem:light_lance` "Sun Lance", icon `elem_light_lance`: a copy of `ice_spear.json` with `"elem:power": { "element": "light" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability, no vanilla spear components). Held as a 3D gold lance with a sun disc (`../../RP/attachables/light_lance.json`); a melee hit also flashes, weakens the mob and hurts undead extra (script, `weaponHit` in `src/elements/light.ts`).

`shadow_scythe.json` (2026-12-21, not yet tested in game): `elem:shadow_scythe` "Shadow Scythe", icon `elem_shadow_scythe`: a copy of `wind_glaive.json` with `"elem:power": { "element": "shadow" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Held as a 3D reaper's scythe (`../../RP/attachables/shadow_scythe.json`); a melee hit also blinds and weakens the mob (script, `weaponHit` in `src/elements/shadow.ts`).

`lava_greatsword.json` (2026-12-21, not yet tested in game): `elem:lava_greatsword` "Magma Greatsword", icon `elem_lava_greatsword`: a copy of `fire_sword.json` with `"elem:power": { "element": "lava" }` and **damage 7** (`enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Icon only (held like a vanilla sword, no attachable); a melee hit also sets the mob on fire (script, `weaponHit` in `src/elements/lava.ts`).

`crystal_blade.json` (2026-12-21, not yet tested in game): `elem:crystal_blade` "Amethyst Blade", icon `elem_crystal_blade`: a copy of `fire_sword.json` with `"elem:power": { "element": "crystal" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). A short sword: icon only, no attachable. A melee hit also shatters crystal shards at the mob and slows it (script, `weaponHit` in `src/elements/crystal.ts`).

`void_katana.json` (2026-12-21, not yet tested in game): `elem:void_katana` "Rift Katana", icon `elem_void_katana`: a copy of `fire_sword.json` with `"elem:power": { "element": "void" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Icon only (no attachable). A melee hit sparks and, every 4 s per player, warps the mob 4 blocks away from you (script, `weaponHit` in `src/elements/void.ts`).

`soul_staff.json` (2026-12-21, not yet tested in game): `elem:soul_staff` "Soul Staff", icon `elem_soul_staff`: a copy of `ice_spear.json` with `"elem:power": { "element": "soul" }` (damage 6, `enchantable` slot `sword` value 14, tag `minecraft:is_sword`, no durability). Held as a 3D staff with a bone claw round a soul flame (`../../RP/attachables/soul_staff.json`); a melee hit also drains health from the mob back to the holder (script, `weaponHit` in `src/elements/soul.ts`).

## How it works

- `minecraft:use_modifiers` `use_duration` 3600 s: makes the item holdable ("in use") for up to an hour without being consumed, which is what the streams need. `movement_modifier` 0.7 = walk at 70% while streaming. `emit_vibrations` false (no sculk triggers).
- `hand_equipped` false: held like a small item (a flame, icicles... in the hand), not like a tool. `allow_off_hand` false, stack 1, rarity rare. No `glint`: the element should look real, not like an enchanted item.
- `elem:power` `{ "element": "<id>" }`: custom component handled in `../../../src/main.ts` (`onUse` -> special when sneaking, tap backup).
- No `minecraft:cooldown`: it would also block the stream. Special cooldowns are in the script.

## How to use

- New element: copy `fire_power.json` as `<element>_power.json`, change identifier, icon, display name key and `element`. See "How to add a new element" in `../../../AGENTS.md`.

## Related

- `../../../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
