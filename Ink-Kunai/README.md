# Ink Kunai

- Status: active (built 2026-12-20, not yet tested in game)
- Started: 2026-12-20
- Goal: throwing kunai with ink-dipped tips that splatter ink when they hit
- Minecraft: Bedrock 1.26.70 or newer, `@minecraft/server` 2.12.0

Craft **4 Ink Kunai** in a crafting table: iron ingot on top, ink sac in the middle, stick on the bottom.
Use the kunai (right-click, or tap on the iPad) to throw it.

| When it hits | What happens |
|---|---|
| A mob | 4-5 damage, ink splatters, and the mob is slowed and blinded for 4 seconds. Mobs close by get splashed and slowed too |
| A block | Ink splatters, and the kunai usually drops so you can pick it up again |

## Change it

- Ink powers (how long, how big the splash, how often the kunai comes back): the numbers at the top of `src/main.ts`.
- Damage, throw speed and drop: `packs/BP/entities/ink_kunai.json` (`damage`, `power`, `gravity`).
- Pictures: `packs/RP/textures/items/ink_kunai.png` (in your hand) and `packs/RP/textures/entity/ink_kunai.png` (flying). Blockbench or any pixel editor works.

Then, from the `Minecraft-Mods` folder, run `npm run deploy -- Ink-Kunai`. Type `/reload` in game for script changes; leave and reopen the world for JSON or picture changes.

![Icon and flying texture](kunai_preview.png)
