# Fish-Weapons/packs/BP (behavior pack)

**What:** Defines the five `fishy:` weapons and their recipes, plus the script module that runs `scripts/main.js` (compiled from `../../src/main.ts` and added at deploy).

## Contents

| Path | What |
|---|---|
| `manifest.json` | Header uuid `60fc517a-...`, version 1.1.0, min engine 1.26.70. Modules `data` + `script`; depends on the RP and `@minecraft/server` 2.12.0 |
| `items/` | The five weapon definitions |
| `recipes/` | Their crafting recipes |
| `pack_icon.png` | Pack list icon |

## How to use

- Script module version must equal the `@minecraft/server` version in the repo's `package.json` (`../../../package.json`).
- Changes here need a world reopen (not just `/reload`).
- Weapon table: `../../AGENTS.md`.

## Related

- `../RP/` — textures for these items
- `../../src/` — the powers
- `../../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
