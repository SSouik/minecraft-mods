# Elemental-Powers/packs/BP/items

**What:** `fire_power.json`: `elem:fire_power` (format 1.26.70), Equipment tab.

## How it works

- `minecraft:use_modifiers` `use_duration` 3600 s: makes the item holdable ("in use") for up to an hour without being consumed, which is what the flame stream needs. `movement_modifier` 0.7 = walk at 70% while streaming. `emit_vibrations` false (no sculk triggers).
- `hand_equipped` false: held like a small item (a flame in the hand), not like a tool. `allow_off_hand` false, stack 1, rarity rare. No `glint`: the flame should look like a real flame, not an enchanted item.
- `elem:power` `{ "element": "fire" }`: custom component handled in `../../../src/main.ts` (`onUse` -> fireball when sneaking, tap backup).
- No `minecraft:cooldown`: it would also block the stream. The fireball cooldown is in the script.

## How to use

- New element: copy this file as `<element>_power.json`, change identifier, icon, display name key and `element`. See "How to add a new element" in `../../../AGENTS.md`.

## Related

- `../../../../../../04-Reference/Minecraft-Bedrock/powers-and-held-use.md`
