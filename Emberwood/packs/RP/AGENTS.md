# Emberwood/packs/RP (resource pack)

**What:** How Emberwood looks: the Ember's model and textures, the Mossmaw's and hikers' client entities, particles, and names. Downloaded by every player's device.

## Contents

| Path | What |
|---|---|
| `manifest.json` | Pack identity; one `resources` module. Its header UUID is referenced by the BP |
| `texts/` | Names (`en_US.lang`) |
| `models/`, `textures/`, `entity/`, `animations/`, `animation_controllers/`, `render_controllers/`, `particles/`, `blocks.json` | Made by the art generators in `../../art/` (don't hand-edit) |

## How to use

- Raw `tile.ember:...` names in game: the RP isn't on, or a lang key is missing.
- `/reload all` after changes.

## Related

- `../BP/` — what these resources belong to
