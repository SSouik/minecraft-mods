# Cooper-City-Town/packs/BP/items

**What:** One item per kit block, same id, flat icon (`minecraft:block_placer` with `replace_block_item`). Since 2026-12-25 the item is a placement tool: `use_on` is `minecraft:structure_void` (a block nobody has), so a tap never puts the crate down; Core's `src/kitplacer.ts` draws the building's map where the player looks and builds on a tap. `tools/test/cooper-city-blueprints.test.mjs` checks `use_on` is there. Plus `wrecking_ball.json` (`furn:wrecking_ball`, 2026-12-25): a plain item (stack of 1, held like a tool) that takes a kit's building down again; all it does is in Core's `src/wrecker.ts`. Since 2027-01-01 the street pieces: plain block items (group `furn:street`).
**Why:** Ready-made buildings for the kids' Cooper City town (2026-12-23), in their own add-on like every room.

## Related

- `Cooper-City-Town/AGENTS.md`, and `Cooper-City-Core/AGENTS.md` ("Rooms")
