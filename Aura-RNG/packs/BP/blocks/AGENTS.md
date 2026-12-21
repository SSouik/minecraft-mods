# Aura-RNG/packs/BP/blocks

**What:** Custom blocks. `slime_puddle.json`: `elem:slime_puddle`, the see-through green puddle Poison Power leaves when the world setting `blockeffects` is on (added 2026-12-21, built, not tested in game yet).
**Why:** The user asked for element effects on blocks: "poison would leave slime".

## How it works

- Format 1.26.60 (same as Cooper City). Hidden from the creative inventory (`menu_category` `none`), no collision, thin selection box, breaks instantly, empty loot (`../loot_tables/blocks/slime_puddle.json`), replaceable, washed away by water, popped by pistons.
- `minecraft:tick` every 10 ticks + custom component `elem:slime_puddle` (script, `../../../src/elements/poison.ts`, registered in its `onStartup`): poisons and slows mobs standing in it; dries up through a named tick `elem:dry` scheduled when placed (`SLIME_PUDDLE_SECONDS`).
- Look: `geometry.elem_slime_puddle`, texture `elem_slime_puddle` (`../../RP/`), drawn by `../../../art/elements/poison.mjs` (`extras`, run through `../../../art/make-textures.mjs`).

## Related

- `../../../AGENTS.md` — "Block effects"
- `../../../../../../04-Reference/Minecraft-Bedrock/blocks-and-furniture.md`
