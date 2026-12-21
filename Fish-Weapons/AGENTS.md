# Minecraft-Mods/Fish-Weapons

**What:** "Fish Weapons — Slap mobs with fish!": five fish-themed melee weapons (namespace `fishy`) with scripted powers.
**Why:** Made with/for the kids on 2026-12-20 (session "fish-weapons-mod"); it's the add-on they play with.
**Changelog:** `CHANGELOG.md`: what changed for players, per release. Every change to `packs/` or `src/` adds a line under `## Unreleased` (format and PR titles: "Commits, PR titles and changelogs" in `../AGENTS.md`).
**Status:** active. Converted from plain JavaScript to the repo's TypeScript layout and `@minecraft/server` 2.12.0 on 2026-12-20, pack version 1.1.0. **Needs an in-game retest** after that conversion. The original 1.0.0 is the first commit that contains `Fish-Weapons/`.

## Weapons

| Item | Damage | Durability | Power (tunable in `src/main.ts`) | Recipe |
|---|---|---|---|---|
| `fishy:cod_sword` Cod Sword | 6 | 250 | Hit knocks mobs back (`COD_PUSH`) | cod, cod, stick (vertical) |
| `fishy:salmon_hammer` Salmon Hammer | 9 | 350 | Hit launches mobs up (`SALMON_LAUNCH`) | salmon/iron/salmon, salmon/stick/salmon, stick |
| `fishy:puffer_mace` Pufferfish Mace | 5 | 300 | Hit poisons (`PUFFER_POISON_SECONDS`) | pufferfish, pufferfish, stick |
| `fishy:tropical_dagger` Tropical Dagger | 4 | 200 | Hit gives you speed (`TROPICAL_SPEED_SECONDS`) | tropical fish, stick |
| `fishy:swordfish_blade` Swordfish Blade | 8 | 1000 | Use (right-click) to dash (`SWORDFISH_DASH`, `DASH_COOLDOWN_SECONDS`) | diamond / prismarine, Cod Sword, prismarine / stick |

All are sword-tagged, enchantable like swords, and repairable with their fish (Swordfish: diamond). Every hit with a `fishy:` weapon plays a slime sound.

## Layout

| Path | What |
|---|---|
| `src/main.ts` | Powers: hit effects (`entityHitEntity`) and the Swordfish dash (`itemUse`) |
| `packs/BP/` | Behavior pack: manifest, items, recipes |
| `packs/RP/` | Resource pack: manifest, textures |
| `weapons_preview.png` | Picture of the five weapon icons |
| `dist/` | Git-ignored exports. `FishWeapons.mcaddon` = the original 1.0.0 hand-made export for the iPad (outdated) |
| `tsconfig.json` | Extends `../tsconfig.base.json` |

## How to use

- Deploy: `npm run deploy -- Fish-Weapons` in the repo root (agents: via the user's terminal). Deploys as `Fish-Weapons-BP` / `Fish-Weapons-RP`.
- Kid-friendly tweaks: change the numbers at the top of `src/main.ts`, deploy, `/reload`.
- Item stats (damage, durability): `packs/BP/items/`, then reopen the world.
- Display names are literal strings in the item files (no `.lang`).
- Before sharing to the iPad: bump the version (header, modules, and the BP's RP dependency) in both manifests.

## Related

- `../AGENTS.md` — repo workflow and rules
- `../../../04-Reference/Minecraft-Bedrock/` — reference; `vendor/bedrock-samples/behavior_pack/items` for vanilla weapons
