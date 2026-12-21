# Souls-RNG/packs/RP/textures/particle

**What:** Our own particle textures. So far one: `elem_ice_shards.png` (48x8), the sprite sheet of every Ice particle (`../../particles/frost_*`, `hand_ice`, `fly_ice`, `ice_*`, `land_ice`). Added 2026-12-21 with the Ice rework (ice instead of snow).
**Why:** The vanilla particle atlas has no ice shards; Crystal could reuse the amethyst shard item, Ice had nothing glassy.

## Sprites (8x8 each, by u)

| u | Sprite |
|---|---|
| 0 | Long thin shard (diagonal) |
| 8 | Chip (small triangle) |
| 16 | Frost crystal (small gem) |
| 24 | Glint star |
| 32 | Tiny sparkle |
| 40 | Soft mist puff (alpha falls off from the middle: use `particles_blend`) |

Drawn pale (white to light blue) so each particle's `minecraft:particle_appearance_tinting` colours it.

## How to use

- **Generated** by `../../../../art/make-textures.mjs` (`shardSprites` in `art/elements/ice.mjs`); hand edits get overwritten.
- The file name has our `elem_` prefix so it can never replace a vanilla `textures/particle/` file.
- In a particle: `"texture": "textures/particle/elem_ice_shards"`, `uv` with `texture_width` 48, `texture_height` 8, `uv_size` [8, 8], `uv` [u, 0].

## Related

- `../../particles/AGENTS.md` — which Ice particle uses which sprites
