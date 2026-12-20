# Minecraft-Mods/FishWeapons_RP (Fish Weapons resource pack)

**What:** Textures for the Fish Weapons add-on. Header uuid `bee86ddf-fe74-4bfe-9d2f-949f41d33b98`, version 1.0.0; the behavior pack depends on it.
**Why:** Gives the five `fishy:` weapons their icons. Downloaded by every device that joins (including the iPad).

## Contents

| Path | What |
|---|---|
| `manifest.json` | Pack identity, one `resources` module |
| `pack_icon.png` | Pack list icon |
| `textures/` | Atlas mapping and item PNGs |

No `texts/` folder: the item names are literal strings in the BP item files.

## How to use

- Installed copy: `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\resource_packs\FishWeapon`. Bump `header.version` here and in the BP's dependency before reinstalling (see `../FishWeapons_BP/AGENTS.md`).

## Related

- `../FishWeapons_BP/` — the items and powers
