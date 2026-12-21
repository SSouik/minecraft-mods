# Souls-RNG/packs

**What:** The two packs of Souls RNG (minus the compiled script, added at deploy).

| Folder | Pack | Header UUID |
|---|---|---|
| `BP/` | Behavior pack: power items, capes, armour, projectile entities, recipes, creative groups, the slime puddle, stone pillar, light spot, magma pool, crystal cage and warp pad blocks (block effects), script module | `727c4471-6f12-4392-917d-cd9971b99c71` |
| `RP/` | Resource pack: projectile looks, particles, icons, names, cape and armour attachables, geometry (cape, eyes, slime puddle, light spot, magma pool), textures, block sounds (`blocks.json`) | `b8b1c2c9-aada-4823-8e52-d7666a988fcc` |

Both at the repo version (`package.json`), `min_engine_version` 1.26.70. The BP depends on the RP's header UUID, so activating the BP activates both.

## How to use

- Edit JSON here directly; textures come from `../art/make-textures.mjs`. Deploy and reopen the world.
- Bump the repo version with `npm run version:set` (repo root) before sharing a new build to another device.

## Related

- `../../../../04-Reference/Minecraft-Bedrock/pack-structure.md`
