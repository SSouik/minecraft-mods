# Starter-Addon/packs

**What:** The two packs that make up the add-on, as the game sees them (minus the compiled script, added at deploy).

| Folder | Pack | Header UUID |
|---|---|---|
| `BP/` | Behavior pack: item definition, recipe, script module | `46c29c10-6425-47bd-9045-52509ae6221b` |
| `RP/` | Resource pack: texture, display name | `13d1fa7c-3386-4409-8271-a585839b8707` |

The BP depends on the RP's header UUID, so activating the BP in a world activates both.

## How to use

- Edit JSON and textures here directly; no build needed for these, just deploy and reopen the world.
- Bump `header.version` in both manifests before sharing a new build to another device.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
