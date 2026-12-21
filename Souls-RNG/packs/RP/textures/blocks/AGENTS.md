# Souls-RNG/packs/RP/textures/blocks

**What:** Block textures, listed in `../terrain_texture.json`. `slime_puddle.png`: 16x16 see-through green splat for `elem:slime_puddle` (added 2026-12-21). Drawn by `../../../../art/make-textures.mjs` (`slimePuddleTexture` in `../../../../art/elements/poison.mjs`). Added 2026-12-21: `earth_pillar.png` (16x16 earthy brown rock with strata, cracks and pebbles, not like any vanilla block so it reads as temporary; `../../../../art/elements/earth.mjs`) and `light_spot.png` (fully transparent, so the light spot block is invisible; `../../../../art/elements/light.mjs`), `magma_pool.png` (glowing orange splat with a hot core and dark crust flakes, partial alpha; `../../../../art/elements/lava.mjs`) and `crystal_cage.png` (see-through pink crystal: darker frame, facet streaks, white glints; `../../../../art/elements/crystal.mjs`).

## Related

- `../../../BP/blocks/slime_puddle.json` — uses it with `render_method` `blend`; `earth_pillar.json` (`opaque`), `light_spot.json` (`alpha_test`), `magma_pool.json` and `crystal_cage.json` (`blend`)
