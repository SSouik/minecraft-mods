# Starter-Addon/packs/BP/items

**What:** Custom item definitions, one JSON file per item.

## Contents

| File | Item |
|---|---|
| `leap_wand.json` | `starter:leap_wand`: equipment tab, stack size 1, held like a tool, custom component `starter:leap` |

## How to use

- New item: copy `leap_wand.json`, change `identifier`, `minecraft:icon` (add a texture in `../../RP/textures/item_texture.json`) and the `display_name` key (add to `../../RP/texts/en_US.lang`).
- Custom components (`starter:<name>`) need a matching `registerCustomComponent` in `../../../src/main.ts`.
- Test with `/give @s starter:<item>` after reopening the world.

## Related

- `../../../../../../04-Reference/Minecraft-Bedrock/items-blocks-recipes.md`
- `../recipes/` — how players craft it
