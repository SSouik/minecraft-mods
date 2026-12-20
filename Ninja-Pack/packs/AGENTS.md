# Ninja-Pack/packs

**What:** The two packs that make up the Ninja Pack (minus the compiled script, added at deploy).

| Folder | Pack | Header UUID |
|---|---|---|
| `BP/` | Behavior pack: items, projectile entities, recipes, script module | `c964c9ee-5642-4c48-89c5-42b0ae13101f` |
| `RP/` | Resource pack: armor, kunai look, particles, textures, names | `630bf5d9-3a48-43df-a8ef-f8998fcd54be` |

Both at version 1.0.0. The BP depends on the RP's header UUID, so activating the BP in a world activates both.

## How to use

- Edit JSON here directly; textures come from `../art/make-textures.mjs`. Deploy and reopen the world.
- Bump versions in both manifests before sharing a new build to another device.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
