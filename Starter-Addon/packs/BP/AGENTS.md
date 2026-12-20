# Starter-Addon/packs/BP (behavior pack)

**What:** Defines what the Leap Wand *is* and *does*: item, recipe, and the script module that runs `scripts/main.js`.

## Contents

| Path | What |
|---|---|
| `manifest.json` | Pack identity; modules `data` + `script` (entry `scripts/main.js`); depends on `@minecraft/server` 2.12.0 and the RP |
| `items/` | Custom item definitions |
| `recipes/` | Crafting recipes |
| `pack_icon.png` | 128x128 icon shown in the pack list |
| `scripts/` | **Not in git**: created at deploy from `../../build/` |

## How to use

- Script module version must equal the `@minecraft/server` version in the repo's `package.json` (`../../../package.json`).
- Changes here need a world reopen (not just `/reload`).

## Related

- `../RP/` — textures and names for what's defined here
- `../../src/` — the script source
- `../../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
