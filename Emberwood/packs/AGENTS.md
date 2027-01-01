# Emberwood/packs

**What:** The two packs that make up the add-on, as the game sees them (minus the compiled script, added at deploy).

| Folder | Pack | Header UUID |
|---|---|---|
| `BP/` | Behavior pack: the Ember block, the Mossmaw, the script module | `0a45acc1-1113-4ebd-ac7b-6c5fc5bca2ba` |
| `RP/` | Resource pack: models, textures, client entities, particles, names | `a049d83b-35ee-47e7-91d3-d8919ab99a0b` |

The BP depends on the RP's header UUID, so turning on the BP in a world turns on both.

## How to use

- Edit JSON here directly; no build needed, just deploy and `/reload all`.
- Versions only change through a release (`npm run version:set`), never by hand.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
