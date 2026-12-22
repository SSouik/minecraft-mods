# Cooper-City-Core/packs

**What:** The two packs of the Cooper City add-on, as the game sees them (minus the compiled script, added at deploy).

| Folder | Pack | Header UUID |
|---|---|---|
| `BP/` | Behavior pack: blocks, items, recipes, seat entity, script module | `424bfe93-bc2d-42f2-9266-5eb86adfde1e` |
| `RP/` | Resource pack: models, textures, sounds, names, seat look | `8759406a-7c2a-4297-9583-7155cc4acc96` |

## How to use

- Edit JSON here directly (models and PNGs come from `../art/`). Deploy and reopen the world.
- Bump `header.version` (and module versions, and the BP's RP dependency) in both manifests before sharing to the iPad.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`, `blocks-and-furniture.md`
