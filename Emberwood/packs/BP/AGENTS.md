# Emberwood/packs/BP (behavior pack)

**What:** What Emberwood's things *are*: the Ember block, the Mossmaw, and the script module that runs `scripts/main.js`.

## Contents

| Path | What |
|---|---|
| `manifest.json` | Pack identity; modules `data` + `script` (entry `scripts/main.js`); depends on `@minecraft/server` 2.12.0 and the RP |
| `blocks/` | `ember.json`: the Ember (`ember:ember`) |
| `entities/` | `mossmaw.json`: the night creature (`ember:mossmaw`); `hiker_<job>.json`: the four hikers |
| `loot_tables/blocks/ember.json` | Empty: the Ember drops nothing |
| `loot_tables/entities/hiker_<job>_gear.json` | What each hiker holds |
| `scripts/` | **Not in git**: created at deploy from `../../build/` |

## How to use

- Script module version must equal the `@minecraft/server` version in `../../../package.json`.
- Changes here need `/reload all` (not just `/reload`).

## Related

- `../RP/` — models, textures and names for what's defined here
- `../../src/` — the script
