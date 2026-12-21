# Minecraft-Mods/Ninja-Pack

**What:** "Ninja Pack": a wearable ninja outfit, throwing kunai and katanas in four elements, ink, poison, fire and ice (namespace `ninja`), with scripted powers.
**Why:** The user asked for a ninja pack for the kids on 2026-12-20: an outfit for the avatar, kunai with ink/poison/fire/ice, and a katana with the same abilities.
**Changelog:** `CHANGELOG.md`: what changed for players, per release. Every change to `packs/` or `src/` adds a line under `## Unreleased` (format and PR titles: "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** active. Works in game (2026-12-20).

## Items

| Item | What it does | Recipe | Stats |
|---|---|---|---|
| `ninja:ninja_hood` Ninja Hood | Helmet; hood with an eye slit | 5 black wool (helmet shape) | Protection 2, durability 165 |
| `ninja:ninja_gi` Ninja Gi | Chestplate; gi with crossed collar and red sash | 8 black wool (chestplate shape) | Protection 5, durability 240 |
| `ninja:ninja_pants` Ninja Pants | Leggings; pants with shin wraps | 7 black wool (leggings shape) | Protection 4, durability 225 |
| `ninja:ninja_tabi` Ninja Tabi | Boots; split-toe tabi | 4 black wool (boots shape) | Protection 1, durability 195 |
| `ninja:ink_kunai` Ink Kunai | Thrown: slowness + blindness | ink sac / iron ingot / stick (vertical) -> 4 | Damage 4-5, stack 16 |
| `ninja:poison_kunai` Poison Kunai | Thrown: poison | spider eye / iron / stick -> 4 | Damage 4-5, stack 16 |
| `ninja:fire_kunai` Fire Kunai | Thrown: sets on fire | blaze powder / iron / stick -> 4 | Damage 4-5, stack 16 |
| `ninja:ice_kunai` Ice Kunai | Thrown: freezes (strong slowness + weakness), puts out fire | snowball / iron / stick -> 4 | Damage 4-5, stack 16 |
| `ninja:ink_katana` Ink Katana | Melee hit: ink power at `KATANA_POWER` strength | iron, iron diagonal + stick bottom-left, ink sac next to the stick | Damage 7, durability 500 |
| `ninja:poison_katana` Poison Katana | Melee hit: poison | same, spider eye | Damage 7, durability 500 |
| `ninja:fire_katana` Fire Katana | Melee hit: fire | same, blaze powder | Damage 7, durability 500 |
| `ninja:ice_katana` Ice Katana | Melee hit: freeze | same, snowball | Damage 7, durability 500 |

- Outfit: repairable with black wool, enchantable as armor (`armor_head`/`armor_torso`/`armor_legs`/`armor_feet`). **Full set bonus:** Speed I + Jump Boost I while all four pieces are worn.
- Kunai: 0.35 s throw cooldown (shared category `ninja_kunai`). Hitting a block: splat, then 75% chance it drops back as an item. Hitting a mob: splat + element power.
- Katanas: sword-tagged, enchantable like swords, repairable with iron ingots. Every hit shows the element splat.

## Tunables (top of `src/main.ts`)

`INK_SECONDS 4`, `INK_SLOWNESS_LEVEL 1`, `POISON_SECONDS 5`, `POISON_LEVEL 1`, `FIRE_SECONDS 4`, `ICE_SECONDS 3`, `ICE_SLOWNESS_LEVEL 3`, `KATANA_POWER 0.75` (katana effect length vs kunai), `KUNAI_RETURN_CHANCE 0.75`, `OUTFIT_SPEED_LEVEL 0`, `OUTFIT_JUMP_LEVEL 0` (0 = level I).
Kunai damage/speed/gravity: `packs/BP/entities/*_kunai.json`. Katana damage: `packs/BP/items/*_katana.json`.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Powers: kunai hits (`projectileHitEntity`/`projectileHitBlock`), katana hits (`entityHitEntity`), outfit bonus (`system.runInterval`) |
| `packs/BP/` | Behavior pack: manifest, items, projectile entities, recipes |
| `packs/RP/` | Resource pack: armor attachables, kunai client entity + model, splat particles, textures, names |
| `art/make-textures.mjs` | Draws every PNG (icons, armor, kunai entity, pack icons, preview). Colours at the top |
| `ninja_preview.png` | All 12 item icons, for the README |
| `tsconfig.json` | Extends `../tsconfig.base.json` |
| `build/` | Compiled script, git-ignored |

## How to use

- Deploy: `npm run deploy -- Ninja-Pack` in the repo root (agents: only via the user's Terminal panel). Deploys as `Ninja-Pack-BP` / `Ninja-Pack-RP`.
- Script tunables: edit `src/main.ts`, deploy, `/reload`. JSON or texture changes: deploy, reopen the world.
- Recolour or redraw textures: edit the constants in `art/make-textures.mjs`, run `node Ninja-Pack/art/make-textures.mjs` (it overwrites the PNGs), deploy. Hand-edited PNGs get overwritten by the next run.
- Before sharing to the iPad: bump the version (header, modules, and the BP's RP dependency) in both manifests.

## Notes

- The standalone `Ink-Kunai` add-on (`inkk:ink_kunai`) was archived 2026-12-20 in favour of this pack's `ninja:ink_kunai`; it is in `99-Archive/02-Projects/Minecraft-Mods/Ink-Kunai/`.
- **Untested assumptions** (check in the first game test):
  - Armor textures use the vanilla 64x32 humanoid armor layout (regions copied from `chain_1/2.png` and `iron_1/2.png`, see `packs/RP/textures/models/armor/AGENTS.md`). Eye slit position on the hood is a guess.
  - Kunai entity texture: pommel on the left, tip on the right of the 16x5 strip, same as vanilla `arrows.png` (verified against the file, not in game).
  - Katana durability is **not** reduced by hits: custom items lose durability only if scripted, and that's not done yet.
  - Armor items use `minecraft:wearable` + attachables with vanilla `geometry.humanoid.armor.*`; field names checked against the bedrock-samples JSON schemas only.

## Related

- `../AGENTS.md` — repo workflow and rules
- `../../../99-Archive/02-Projects/Minecraft-Mods/Ink-Kunai/` — the earlier, archived ink kunai
- `../../../04-Reference/Minecraft-Bedrock/items-blocks-recipes.md` — throwables and wearables sections
