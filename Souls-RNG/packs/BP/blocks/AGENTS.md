# Souls-RNG/packs/BP/blocks

**What:** Custom blocks, all temporary, placed by powers (block effects, always on since 2026-12-22), all work in game (2026-12-21):
- `slime_puddle.json`: `elem:slime_puddle`, the see-through green puddle Poison Power leaves.
- `earth_pillar.json`: `elem:earth_pillar` "Stone Pillar", the solid blocks of Earth Power's pillars (added 2026-12-21).
- `light_spot.json`: `elem:light_spot` "Light Spot", an invisible block that gives light, left by Light Power (added 2026-12-21).
- `magma_pool.json`: `elem:magma_pool` "Magma Pool", a thin glowing lava splat (not real lava) left by Lava Power (added 2026-12-21).
- `crystal_cage.json`: `elem:crystal_cage` "Crystal Cage", see-through solid crystal that Crystal Power's ball builds around rooted mobs (added 2026-12-21).
- `volcano_rock.json`: `elem:volcano_rock` "Volcano Rock", the solid basalt blocks of Lava Power's volcano (added 2026-12-22).
- `warp_pad.json`: `elem:warp_pad` "Warp Pad", a thin glowing teal swirl; Void Power's blinks leave linked pairs that teleport players and pets (added 2026-12-21).
**Why:** The user asked for element effects on blocks: "poison would leave slime"; Earth, Light, Lava, Crystal and Void got their own when they were added.

## How it works

- Format 1.26.60 (same as Cooper City). Hidden from the creative inventory (`menu_category` `none`), no collision, thin selection box, breaks instantly, empty loot (`../loot_tables/blocks/slime_puddle.json`), replaceable, washed away by water, popped by pistons.
- `minecraft:tick` every 10 ticks + custom component `elem:slime_puddle` (script, `../../../src/elements/poison.ts`, registered in its `onStartup`): poisons and slows mobs standing in it; dries up through a named tick `elem:dry` scheduled when placed (`SLIME_PUDDLE_SECONDS`).
- Look: `geometry.elem_slime_puddle`, texture `elem_slime_puddle` (`../../RP/`), drawn by `../../../art/elements/poison.mjs` (`extras`, run through `../../../art/make-textures.mjs`).
- **Stone pillar:** vanilla `minecraft:geometry.full_block`, `opaque`, texture `elem_earth_pillar`, full collision (stand on it), hidden from creative, 0.5 s to mine, empty loot, popped by pistons, light dampening 15, `minecraft:tick` every 20 ticks + custom component `elem:earth_pillar` (`../../../src/elements/earth.ts`): crumbles through a named tick `elem:crumble` (`EARTH_PILLAR_SECONDS`, top first); the tick reschedules one if none is set.
- **Light spot:** geometry `geometry.elem_light_spot` (one 1x1x1 px face) with a fully transparent texture and `render_method` `alpha_test`, so nothing is drawn; `collision_box` and `selection_box` both `false`, `light_emission` 13, `light_dampening` 0, replaceable, water breaks it, empty loot, `minecraft:tick` every 20 ticks + custom component `elem:light_spot` (`../../../src/elements/light.ts`): a faint mote particle each second and fading through a named tick `elem:fade` (`LIGHT_SPOT_SECONDS`). Look drawn by `../../../art/elements/light.mjs`.
- **Magma pool:** like the slime puddle (geometry `geometry.elem_magma_pool`, one top face, `blend`, no collision, thin selection box, breaks instantly, replaceable, water breaks it, empty loot) plus `light_emission` 10, `face_dimming` false, `ambient_occlusion` 0; `minecraft:tick` every 10 ticks + custom component `elem:magma_pool` (`../../../src/elements/lava.ts`): burns mobs standing in it, lava sparks and pops, cools through a named tick `elem:cool` (`MAGMA_POOL_SECONDS`). Look drawn by `../../../art/elements/lava.mjs`.
- **Crystal cage:** vanilla `minecraft:geometry.full_block`, `blend` texture `elem_crystal_cage` (see-through pink), **full collision** (it walls mobs in), breaks instantly, empty loot, popped by pistons, `light_emission` 5, light dampening 0, not replaceable; `minecraft:tick` every 20 ticks + custom component `elem:crystal_cage` (`../../../src/elements/crystal.ts`): shatters through a named tick `elem:shatter` (`CRYSTAL_CAGE_SECONDS`, top first); the tick reschedules one if none is set. Look drawn by `../../../art/elements/crystal.mjs`.
- **Warp pad:** like the slime puddle (geometry `geometry.elem_warp_pad`, one top face, `blend` texture `elem_warp_pad`, no collision, thin selection box, breaks instantly, replaceable, water breaks it, empty loot, popped by pistons) plus `light_emission` 7, `face_dimming` false, `ambient_occlusion` 0, map colour `#00b8a9`; `minecraft:tick` every **4** ticks + custom component `elem:warp_pad` (`../../../src/elements/void.ts`): teleports players and tamed pets standing on it to its linked partner (links live in a script `Map`, lost on `/reload`), sparkle motes, fades through a named tick `elem:warp_fade` (`VOID_PAD_SECONDS`, both of a pair together); the tick reschedules one if none is set and removes the pad if the block under it is gone. Look drawn by `../../../art/elements/void.mjs`.

- **Volcano rock:** like the stone pillar (vanilla `minecraft:geometry.full_block`, `opaque`, full collision, hidden from creative, 0.5 s to mine, empty loot, popped by pistons, `minecraft:tick` every 20 ticks + custom component `elem:volcano_rock`), textures `elem_volcano_rock_side` / `_top` = vanilla `textures/blocks/basalt_side` / `basalt_top`, sound `basalt`. Script in `../../../src/elements/lava.ts`: named tick `elem:crumble` scheduled when placed; the `onTick` backup schedules one if it got lost.

## Related

- `../../../AGENTS.md` — "Block effects"
- `../../../../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
