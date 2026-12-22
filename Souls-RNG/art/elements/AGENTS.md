# Souls-RNG/art/elements

**What:** One art spec per element (`fire.mjs`, `ice.mjs`, `wind.mjs`, `poison.mjs`, `lightning.mjs`, `water.mjs`, `earth.mjs`, `nature.mjs`, `light.mjs`, `shadow.mjs`, `lava.mjs`, `crystal.mjs`, `void.mjs`, `soul.mjs`; the last eight added 2026-12-21: two batches of three, then Void, then Soul), each `export default { ... }`, loaded by `../make-textures.mjs` from its `ELEMENT_IDS` list. Added 2026-12-21 when the art was split per element.
**Why:** A new element's look is one new file plus one id in the list, so several elements can be drawn in parallel.

## Fields of a spec

| Field | What |
|---|---|
| `id` | The element id, equal to the file name and the id in `ELEMENT_IDS` (the script checks) |
| `colours` | `[outline, outer, middle, inner, core]`, hex strings. Used by the power icon, the chest emblem (indexes 1-3) and usually the icon outline/badge/hem |
| `powerIcon()` | Returns a 16x16 `Img`. Usually `smallIcon(ICON, COLOURS)` with `ICON = { outline, grid }` (digits = colour index, `.` = transparent; `../lib.mjs`). Fire draws its own small flame |
| `weapon`, `weaponIcon()` | Optional (added 2026-12-21): the weapon's name after the element id (fire: `"sword"` -> item `elem:fire_sword`, icon `textures/items/fire_sword.png`) and its 16x16 icon, drawn diagonally like vanilla tools (handle bottom-left, tip top-right). Fire: grid `SWORD` + `SWORD_COLOURS` through `fromGrid`; Ice (`"spear"` -> `elem:ice_spear`): grid `SPEAR` + `SPEAR_COLOURS`; Wind (`"glaive"` -> `elem:wind_glaive`): grid `GLAIVE` + `GLAIVE_COLOURS`, outline drawn round the shape by `glaiveIcon()`; Poison (`"dagger"` -> `elem:poison_dagger`): grid `DAGGER` + `DAGGER_COLOURS`, outline drawn round everything but the drips (`DAGGER_DRIPS`) by `daggerIcon()`; Lightning (`"hammer"` -> `elem:lightning_hammer`, the Thunder Hammer): grid `HAMMER` + `HAMMER_COLOURS` through `fromGrid`; Water (`"trident"` -> `elem:water_trident`, 2026-12-21): grid `TRIDENT` + `TRIDENT_COLOURS`, outline by `tridentIcon()`; Earth (`"axe"` -> `elem:earth_axe`, shown as "Boulder Axe", 2026-12-21): grid `AXE` + `AXE_COLOURS`, outline by `axeIcon()`; Nature (`"sword"` -> `elem:nature_sword`, the Thorn Whip-Sword): grid `SWORD` + `SWORD_COLOURS`; Light (`"lance"` -> `elem:light_lance`, the Sun Lance): `lanceIcon()` draws shapes along the diagonal (`LANCE_ICON`: shaft, bands, sun disc and rays, leaf head), then outlines them; Shadow (`"scythe"` -> `elem:shadow_scythe`): grid `SCYTHE` + `SCYTHE_COLOURS`, outline drawn by `scytheIcon()`; Lava (`"greatsword"` -> `elem:lava_greatsword`): drawn by code in `magmaGreatswordIcon()` (blade coordinates `s = x + (15 - y)` along, `d = x - (15 - y)` across; crack pixels `GS_CRACKS`, colours `GS`), outline round the shape; Crystal (`"blade"` -> `elem:crystal_blade`, the Amethyst Blade, 2026-12-21): grid `BLADE` + `BLADE_COLOURS` through `fromGrid` (icon only, no 3D model); Void (`"katana"` -> `elem:void_katana`, the Rift Katana, 2026-12-21): grid `KATANA` + `KATANA_COLOURS` |
| `cape` | `{ base, shade, lining, trim, hi, hi2 }` (+ any extra colours the pattern uses, e.g. ice `frost`, `deep`; poison `purple2`, `bubble`; earth `stone`, `stone2`; nature `pink`, `pink2`, `yellow`, `vine`; shadow `deep`; lava `crack`; crystal `lilac`, `gem`; void `deep`; soul `deep`). Also the armour colours |
| `capePattern(x, y, c)` | Outside of the cape, 10x16 seen from behind: return a colour or `null` (plain cloth). Also wrapped around the pants and on the chestplate's back |
| `capeIcon` | `{ outline, badge, hem: [a, b] }` for the cape and armour icons |
| `emblem` | 7 rows of 8 characters inside the chest shield: `1`/`2`/`3` = `colours[1..3]`, `.` = shield |
| `eyes` | `[outer, inner]` glowing eye colours (`elem_eyes_<id>.png`) |
| `extras()` | Optional: writes files only this element has (poison: slime puddle texture and geometry; earth: stone pillar texture; nature: seed ball texture `textures/items/nature_ball.png`; light: transparent light spot texture and geometry; shadow: black hole orb texture `textures/items/shadow_orb.png` and the Shadow Scythe's held model `models/entity/elem_shadow_scythe.geo.json` + `textures/models/elem_shadow_scythe.png`; lava: magma pool texture and geometry; crystal: crystal ball texture `textures/items/crystal_ball.png` and crystal cage texture; ice: icicle projectile texture and geometry, particle sprite sheet `textures/particle/elem_ice_shards.png`, the Icicle Spear's held model `models/entity/elem_ice_spear.geo.json` + `textures/models/elem_ice_spear.png` (a long weapon's 3D look in the hand, see "Weapons" in `../../AGENTS.md`); void: warp pad texture and geometry; wind: the Wind Glaive's held model `models/entity/elem_wind_glaive.geo.json` + `textures/models/elem_wind_glaive.png`; water: the Tide Trident's held model `models/entity/elem_water_trident.geo.json` + `textures/models/elem_water_trident.png`; light also: the Sun Lance's held model `models/entity/elem_light_lance.geo.json` + `textures/models/elem_light_lance.png`, 2026-12-21), using `savePng` / `saveJson` from `../lib.mjs` |

## How to use

- New element: copy the closest file (most use `smallIcon`), set `id`, colours and shapes; check it with `node Souls-RNG/art/make-textures.mjs --try <id>` (preview in the git-ignored `souls_preview_<id>.png`); then add the id at the end of `ELEMENT_IDS` in `../make-textures.mjs` and run `node Souls-RNG/art/make-textures.mjs`.
- Dark elements vanish on the dark inventory background: Shadow's icons get a light violet outline (`outline: true`, colour 0 `#b48cff`).
- Import helpers from `../lib.mjs` only; don't import another element's file (each must stand alone).

## Related

- `../AGENTS.md` — what the script writes
- `../../src/elements/` — the matching script file per element
