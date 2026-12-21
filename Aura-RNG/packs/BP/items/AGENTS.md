# Aura-RNG/packs/BP/items

**What:** Six power items (format 1.26.70), Equipment tab, all the same apart from id, name key, icon and element:

| File | Id | `elem:power` element | Icon |
|---|---|---|---|
| `fire_power.json` | `elem:fire_power` | `fire` | `elem_fire_power` |
| `ice_power.json` | `elem:ice_power` | `ice` | `elem_ice_power` |
| `wind_power.json` | `elem:wind_power` | `wind` | `elem_wind_power` |
| `poison_power.json` | `elem:poison_power` | `poison` | `elem_poison_power` |
| `lightning_power.json` | `elem:lightning_power` | `lightning` | `elem_lightning_power` |
| `water_power.json` | `elem:water_power` | `water` | `elem_water_power` |

## Capes (added 2026-12-20, built, not tested in game yet)

`<element>_cape.json` for fire, ice, wind, poison, lightning, water: `elem:<element>_cape`, names "Fire Cape" ... "Water Cape", icon `elem_<element>_cape`. Format 1.26.70, Equipment tab, group `elem:capes` (see `../item_catalog/`) (next to the chestplates).
- `minecraft:wearable` `slot.armor.chest`, `protection` 3 (like a leather tunic). One item = hood + cape; the look is the attachable in `../../RP/attachables/`.
- `minecraft:durability` 1000; `minecraft:repairable` with the cape's wool (+250). Tag `minecraft:is_armor`. Rarity rare, stack 1.
- No `minecraft:enchantable` and no glint: can't be enchanted, never shimmers.
- The bonus with the matching power is in the script (`CAPE_MATCH_BONUS`).

## How it works

- `minecraft:use_modifiers` `use_duration` 3600 s: makes the item holdable ("in use") for up to an hour without being consumed, which is what the streams need. `movement_modifier` 0.7 = walk at 70% while streaming. `emit_vibrations` false (no sculk triggers).
- `hand_equipped` false: held like a small item (a flame, snowflake... in the hand), not like a tool. `allow_off_hand` false, stack 1, rarity rare. No `glint`: the element should look real, not like an enchanted item.
- `elem:power` `{ "element": "<id>" }`: custom component handled in `../../../src/main.ts` (`onUse` -> special when sneaking, tap backup).
- No `minecraft:cooldown`: it would also block the stream. Special cooldowns are in the script.

## How to use

- New element: copy `fire_power.json` as `<element>_power.json`, change identifier, icon, display name key and `element`. See "How to add a new element" in `../../../AGENTS.md`.

## Related

- `../../../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
