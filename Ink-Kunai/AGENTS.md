# Ink-Kunai

**What:** Bedrock add-on that adds the **Ink Kunai** (`inkk:ink_kunai`): a stackable throwing knife with an ink-dipped tip. On hit it splatters ink particles, slows and blinds the mob it hits, and splashes mobs nearby. On a block it usually drops back as an item.
**Why:** The kids asked for throwing kunai that splatter ink.
**Status:** active. Works in game (2026-12-20).

## How it works

| Piece | File | Notes |
|---|---|---|
| Item | `packs/BP/items/ink_kunai.json` | `minecraft:throwable` + `minecraft:projectile` -> spawns the `inkk:ink_kunai` entity; stack 16, 0.35 s cooldown |
| Projectile | `packs/BP/entities/ink_kunai.json` | Modeled on vanilla `arrow`/`snowball`: damage 4-5, `power` 2.2, `gravity` 0.04, `destroy_on_hit`, `stick_in_ground` |
| Flying look | `packs/RP/entity/`, `models/entity/` | Same geometry layout as vanilla `geometry.arrow`; reuses vanilla `animation.arrow.move`, `controller.render.arrow` and the `arrow` material. Texture tip is on the **right**, like `arrows.png` |
| Ink splat | `packs/RP/particles/ink_splat.json` | Custom particle `inkk:ink_splat`: dark droplets that fly out, fall and stick to surfaces |
| Powers | `src/main.ts` | `projectileHitEntity` / `projectileHitBlock` after-events; tunables at the top |
| Recipe | `packs/BP/recipes/ink_kunai.json` | Iron ingot / ink sac / stick (vertical) -> 4 kunai |

Tunables (current): `INKED_SECONDS 4`, `INK_SLOWNESS_LEVEL 1`, `SPLASH_RADIUS 2.5`, `SPLASH_SECONDS 2`, `SPLAT_BURSTS 3`, `RETURN_CHANCE 0.75`.

## Things to check in the first game test

- The kunai flies **tip first**. If it flies backwards, mirror the 16x5 strip at the top of `textures/entity/ink_kunai.png`.
- Throw speed feels right (`power` in the entity, `launch_power_scale` in the item).
- The script sees the hit: `isKunai()` reads `projectile.typeId` after the projectile may be gone (`destroy_on_hit`). If no ink appears on mob hits but it does on blocks, this is why.

## Related

- `../AGENTS.md` (build, deploy, commit routine) and `README.md` (the human version)
- `../../../04-Reference/Minecraft-Bedrock/vendor/bedrock-samples/` (`entities/arrow.json`, `snowball.json`, `particles/ink.json`): the vanilla files this copies from
