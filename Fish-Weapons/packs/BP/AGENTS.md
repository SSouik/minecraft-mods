# Minecraft-Mods/FishWeapons_BP (Fish Weapons behavior pack)

**What:** "Fish Weapons — Slap mobs with fish!": five fish-themed melee weapons (namespace `fishy`) with scripted powers. Made with the kids on 2026-12-20 in the session "fish-weapons-mod".
**Why:** A fun add-on for the kids' worlds; it's the one they actually play with.
**Status:** active, installed in the game. **Not a git repo yet** and not set up with the `Starter-Addon` build/deploy layout (plain JavaScript, no TypeScript, no `deploy.mjs`).

## Weapons

| Item | Damage | Durability | Power (in `scripts/main.js`) | Recipe |
|---|---|---|---|---|
| `fishy:cod_sword` Cod Sword | 6 | 250 | Hit knocks mobs back (`COD_PUSH`) | cod, cod, stick (vertical) |
| `fishy:salmon_hammer` Salmon Hammer | 9 | 350 | Hit launches mobs up (`SALMON_LAUNCH`) | salmon/iron/salmon, salmon/stick/salmon, stick |
| `fishy:puffer_mace` Pufferfish Mace | 5 | 300 | Hit poisons (`PUFFER_POISON_SECONDS`) | pufferfish, pufferfish, stick |
| `fishy:tropical_dagger` Tropical Dagger | 4 | 200 | Hit gives you speed (`TROPICAL_SPEED_SECONDS`) | tropical fish, stick |
| `fishy:swordfish_blade` Swordfish Blade | 8 | 1000 | Use (right-click) to dash (`SWORDFISH_DASH`, `DASH_COOLDOWN_SECONDS`) | diamond / prismarine, Cod Sword, prismarine / stick |

All are sword-tagged, enchantable like swords, and repairable with their fish (Swordfish: diamond).

## Pack facts

- Header uuid `60fc517a-1d3d-4e1d-acb9-aa8bfbcbc958`, version 1.0.0, min engine 1.21.90.
- Depends on the RP (`bee86ddf-fe74-4bfe-9d2f-949f41d33b98`) and `@minecraft/server` **2.0.0** (stable; fine for the iPad).
- Display names are literal strings in each item (no `.lang` file).

## Where it's installed (important)

Installed as a **normal** pack, not a development pack:
`%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang\behavior_packs\FishWeapon` (and `resource_packs\FishWeapon`). Identical to these source files as of 2026-12-20.

Normal packs are cached by uuid + version, so after editing here you must either:
- bump `header.version` in **both** manifests and copy both folders over the installed `FishWeapon` folders, or
- move it to the development folders (as `Starter-Addon` does) for fast edit-and-reload.

Copy into `%APPDATA%` from the user's Terminal panel, not the agent shell (see `../AGENTS.md`).

## Related

- `../FishWeapons_RP/` — textures for these items
- `../AGENTS.md` — Minecraft manager workflow
- `../../../04-Reference/Minecraft-Bedrock/` — reference; `vendor/bedrock-samples/behavior_pack/items` for vanilla weapon definitions
