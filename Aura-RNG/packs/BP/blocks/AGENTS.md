# Aura-RNG/packs/BP/blocks

**What:** Custom blocks, all temporary, placed by powers only when the world setting `blockeffects` is on, all work in game (2026-12-21):
- `slime_puddle.json`: `elem:slime_puddle`, the see-through green puddle Poison Power leaves.
- `earth_pillar.json`: `elem:earth_pillar` "Stone Pillar", the solid blocks of Earth Power's pillars (added 2026-12-21).
- `light_spot.json`: `elem:light_spot` "Light Spot", an invisible block that gives light, left by Light Power (added 2026-12-21).
**Why:** The user asked for element effects on blocks: "poison would leave slime"; Earth and Light got their own when they were added.

## How it works

- Format 1.26.60 (same as Cooper City). Hidden from the creative inventory (`menu_category` `none`), no collision, thin selection box, breaks instantly, empty loot (`../loot_tables/blocks/slime_puddle.json`), replaceable, washed away by water, popped by pistons.
- `minecraft:tick` every 10 ticks + custom component `elem:slime_puddle` (script, `../../../src/elements/poison.ts`, registered in its `onStartup`): poisons and slows mobs standing in it; dries up through a named tick `elem:dry` scheduled when placed (`SLIME_PUDDLE_SECONDS`).
- Look: `geometry.elem_slime_puddle`, texture `elem_slime_puddle` (`../../RP/`), drawn by `../../../art/elements/poison.mjs` (`extras`, run through `../../../art/make-textures.mjs`).
- **Stone pillar:** vanilla `minecraft:geometry.full_block`, `opaque`, texture `elem_earth_pillar`, full collision (stand on it), hidden from creative, 0.5 s to mine, empty loot, popped by pistons, light dampening 15, `minecraft:tick` every 20 ticks + custom component `elem:earth_pillar` (`../../../src/elements/earth.ts`): crumbles through a named tick `elem:crumble` (`EARTH_PILLAR_SECONDS`, top first); the tick reschedules one if none is set.
- **Light spot:** geometry `geometry.elem_light_spot` (one 1x1x1 px face) with a fully transparent texture and `render_method` `alpha_test`, so nothing is drawn; `collision_box` and `selection_box` both `false`, `light_emission` 13, `light_dampening` 0, replaceable, water breaks it, empty loot, `minecraft:tick` every 20 ticks + custom component `elem:light_spot` (`../../../src/elements/light.ts`): a faint mote particle each second and fading through a named tick `elem:fade` (`LIGHT_SPOT_SECONDS`). Look drawn by `../../../art/elements/light.mjs`.

## Related

- `../../../AGENTS.md` — "Block effects"
- `../../../../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
