# Starter-Addon/packs/RP (resource pack)

**What:** How the add-on *looks*: item texture and display name. Downloaded by every player's device (including the iPad).

## Contents

| Path | What |
|---|---|
| `manifest.json` | Pack identity; one `resources` module. Its header UUID is referenced by the BP |
| `textures/` | Texture atlas mapping and PNGs |
| `texts/` | Display names |
| `pack_icon.png` | 128x128 icon |

## How to use

- Missing texture or raw `item.starter:...` name in game -> check this pack is active and the short name / lang key match the item JSON.
- Reopen the world after changes.

## Related

- `../BP/` — the definitions these resources belong to
- `../../../../../04-Reference/Minecraft-Bedrock/items-blocks-recipes.md#textures-rp`
