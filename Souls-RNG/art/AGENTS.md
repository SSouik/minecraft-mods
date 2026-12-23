# Souls-RNG/art

**What:** A Node texture generator (no dependencies) that draws the add-on's PNGs and generated geometries as pixel art and writes them in place. Split per element on 2026-12-21 (output byte-identical to before).
**Why:** Reproducible, easy to recolour; no image editor or Pillow needed. One art file per element so new elements can be drawn in parallel.

## Files

| File | What |
|---|---|
| `make-textures.mjs` | The script to run. `ELEMENT_IDS` (the element list, in order), loads `elements/<id>.mjs` for each, writes every per-element file, the shared cape and eye geometries, both pack icons (`FLAME` + `HAND_GRID` art in fire colours, `powerIcon`) and `../souls_preview.png` (`orb`, the stream) |
| `make-landing-particles.mjs` | Writes the landing splash particles `../packs/RP/particles/land_<id>.json` (14 plus `land_crystal_shards`). Run `node Souls-RNG/art/make-landing-particles.mjs`; it overwrites them. Tune a splash's sprite, colours, count or speed here, not in the JSON |
| `lib.mjs` | Paths (`ADDON`, `RP`, `BP`), `Img`, `savePng`, `saveJson`, `fromGrid`, `speck`, `smallIcon` (the small centred power icon from a digit grid; `outline: true` adds colour 0 around the shape) |
| `gear.mjs` | Drawers for any element: cape (`CAPE_CUBES`, `capeGeometry`, `capeTexture`, `CAPE_ICON`, `capeIcon`), eyes (`EYE_CUBES`, `eyesGeometry`, `eyesTexture`), armour (`SHIELD`, `armorLayer1`, `armorLayer2`, `CHEST_ICON` / `PANTS_ICON` / `BOOTS_ICON` in `ARMOR_ICON_GRIDS`, `armorIcon`) |
| `elements/<id>.mjs` | One spec per element: colours, power icon, optional weapon icon, cape colours and pattern, icon hem/badge, chest emblem, eye colours (see `elements/AGENTS.md`). `extras()`: `poison.mjs` writes the slime puddle texture and geometry, `earth.mjs` the stone pillar texture, `nature.mjs` the seed ball texture, `light.mjs` the light ball texture (`../packs/RP/textures/items/light_ball.png`), the transparent light spot texture and its geometry, `shadow.mjs` the black hole orb texture and the Shadow Scythe's held model, `lava.mjs` the magma pool texture and geometry, `crystal.mjs` the crystal ball and crystal cage textures, `ice.mjs` the icicle projectile (texture and geometry), Ice's particle sprite sheet and the Icicle Spear's held model (geometry and texture; `spearModelPreview(scale)` returns a scaled texture and a flat front view for checking the art), `void.mjs` the warp pad texture and geometry, `soul.mjs` the Soul Staff's held model (geometry and texture; `staffPreview(scale)` for checking) |

## What it writes (per element `<id>`, plus shared files)

| Output | From |
|---|---|
| `../packs/RP/textures/items/<id>_power.png` | 16x16, the element's `powerIcon()` (fire: `SMALL_FLAME`; others: a grid through `smallIcon`; `water_power.png` is also the water ball look) |
| `../packs/RP/textures/items/<id>_<weapon>.png` | 16x16 weapon icon, only for elements whose spec has `weapon` + `weaponIcon()` (so far `fire_sword.png`, a gladius, `ice_spear.png`, the Icicle Spear, `wind_glaive.png`, the Wind Glaive, `poison_dagger.png`, the Venom Dagger, `lightning_hammer.png`, the Thunder Hammer, `water_trident.png`, the Tide Trident, `earth_axe.png`, the Boulder Axe, `nature_sword.png`, the Thorn Whip-Sword, `light_lance.png`, the Sun Lance, `shadow_scythe.png`, the Shadow Scythe, `lava_greatsword.png`, the Magma Greatsword, `crystal_blade.png`, the Amethyst Blade, `void_katana.png`, the Rift Katana, and `soul_staff.png`, the Soul Staff, 2026-12-21) |
| `../packs/RP/textures/items/<id>_cape.png`, `<id>_chestplate.png`, `<id>_pants.png`, `<id>_boots.png` | 16x16 icons (`capeIcon`, `armorIcon`) |
| `../packs/RP/textures/models/armor/<id>_cape.png` | 64x64 worn cape (`capeTexture`) |
| `../packs/RP/textures/models/armor/<id>_armor_1.png`, `_armor_2.png` | 64x32 armour layers (`armorLayer1`, `armorLayer2`) |
| `../packs/RP/textures/models/armor/elem_eyes_<id>.png` | 8x4 eye colours (`eyesTexture`) |
| `../packs/RP/models/entity/elem_cape.geo.json`, `elem_eyes.geo.json` | Shared geometries (`capeGeometry`, `eyesGeometry`): written here so cubes, UVs and painted faces can't drift apart |
| `../packs/RP/textures/blocks/slime_puddle.png`, `../packs/RP/models/blocks/slime_puddle.geo.json` | Poison only (`extras` in `elements/poison.mjs`) |
| `../packs/RP/textures/blocks/earth_pillar.png` | Earth only (`extras` in `elements/earth.mjs`; the block uses vanilla `geometry.full_block`) |
| `../packs/RP/textures/items/nature_ball.png` | Nature only: the seed ball look (`extras` in `elements/nature.mjs`) |
| `../packs/RP/textures/blocks/light_spot.png`, `../packs/RP/models/blocks/light_spot.geo.json` | Light only: fully transparent texture + one tiny face, so the block is invisible (`extras` in `elements/light.mjs`) |
| `../packs/RP/textures/items/shadow_orb.png` | Shadow only: the black hole orb look, a black ball with a violet rim (`extras` in `elements/shadow.mjs`) |
| `../packs/RP/textures/blocks/magma_pool.png`, `../packs/RP/models/blocks/magma_pool.geo.json` | Lava only: a glowing orange splat with crust flakes (partial alpha, `blend`) on a 16x1x16 top-face-only cube (`extras` in `elements/lava.mjs`) |
| `../packs/RP/textures/items/crystal_ball.png`, `../packs/RP/textures/blocks/crystal_cage.png` | Crystal only: the faceted pink gem ball and the see-through cage texture (the block uses vanilla `geometry.full_block`; `extras` in `elements/crystal.mjs`) |
| `../packs/RP/textures/blocks/wave_water.png`, `../packs/RP/textures/blocks/wave_foam.png` | Water only: the tidal wave's see-through water (ripple bands, foam flecks on top edge) and its foam top (`extras` in `elements/water.mjs`; the block uses vanilla `geometry.full_block`) |
| `../packs/RP/textures/blocks/warp_pad.png`, `../packs/RP/models/blocks/warp_pad.geo.json` | Void only: a glowing teal swirl (ring, two spiral arms, bright core, stars; partial alpha, `blend`) on a 16x1x16 top-face-only cube (`extras` in `elements/void.mjs`) |
| `../packs/RP/textures/items/ice_icicle.png`, `../packs/RP/models/entity/elem_icicle.geo.json`, `../packs/RP/textures/particle/elem_ice_shards.png` | Ice only (2026-12-21): the icicle projectile's 32x32 box-UV texture and its four-cube model, and the 48x8 particle sheet (shard, chip, frost crystal, glint, sparkle, mist puff) (`extras` in `elements/ice.mjs`) |
| `../packs/RP/textures/models/elem_ice_spear.png`, `../packs/RP/models/entity/elem_ice_spear.geo.json` | Ice only (2026-12-21): the Icicle Spear's 3D held model, 64x32 per-face-UV texture and geometry (bone `weapon`, trident frame) for `attachables/ice_spear.json` (`extras` in `elements/ice.mjs`) |
| `../packs/RP/textures/models/elem_wind_glaive.png`, `../packs/RP/models/entity/elem_wind_glaive.geo.json` | Wind only (2026-12-21): the Wind Glaive's 3D held model, 64x64 per-face-UV texture and geometry (bone `weapon`, trident frame) for `attachables/wind_glaive.json` (`extras` in `elements/wind.mjs`; `glaivePreview(scale)` returns the scaled texture, a flat front view and the icon for checking) |
| `../packs/RP/textures/models/elem_water_trident.png`, `../packs/RP/models/entity/elem_water_trident.geo.json` | Water only (2026-12-21): the Tide Trident's 3D held model, 128x32 per-face-UV texture and geometry (bone `weapon`, trident frame, symmetric so no `turn` bone) for `attachables/water_trident.json` (`extras` in `elements/water.mjs`; `tridentPreview(scale)` returns the scaled texture, a flat front view and the 16x icon for checking) |
| `../packs/RP/textures/models/elem_light_lance.png`, `../packs/RP/models/entity/elem_light_lance.geo.json` | Light only (2026-12-21): the Sun Lance's 3D held model, 128x64 per-face-UV texture and geometry (bone `weapon`, trident frame; the sun disc is one flat plate per pixel run in two crossed planes) for `attachables/light_lance.json` (`extras` in `elements/light.mjs`; `lanceModelPreview(scale)` returns the texture and a flat front view for checking) |
| `../packs/RP/textures/models/elem_shadow_scythe.png`, `../packs/RP/models/entity/elem_shadow_scythe.geo.json` | Shadow only (2026-12-21): the Shadow Scythe's 3D held model, 64x64 per-face-UV texture and geometry (cubes on bone `turn` under `weapon`, trident frame) for `attachables/shadow_scythe.json` (`extras` in `elements/shadow.mjs`; `scythePreview(scale)` returns the scaled texture, a flat front view and the icon for checking) |
| `../packs/RP/textures/models/elem_soul_staff.png`, `../packs/RP/models/entity/elem_soul_staff.geo.json` | Soul only (2026-12-21): the Soul Staff's 3D held model, 64x128 per-face-UV texture (the flame faces cut out with alpha) and geometry (bone `weapon`, trident frame, prongs as cubes turned 45 degrees, the flame as two crossed zero-thickness planes) for `attachables/soul_staff.json` (`extras` in `elements/soul.mjs`; `staffPreview(scale)` returns the scaled texture, a flat front view and the icon for checking) |
| `../packs/BP/pack_icon.png`, `../packs/RP/pack_icon.png` | 128x128: the Soul hood with glowing eyes, ringed by every element's power icon in its colour (since 2026-12-22; the flame-in-a-hand art is now only in the preview). New elements join the ring by themselves |
| `../souls_preview.png` | Icon, flame stream and fireball x4, then rows of every element's power, cape, chestplate, pants and boots icons x2 (one column per element, in list order), and a weapons row (a slot only in the columns of elements with a weapon) |
| `../souls_preview_<id>.png` | Only with `--try <id>`, instead of `souls_preview.png`; scratch, git-ignored (`../.gitignore`) |

Ice's particles use its own sprite sheet and its projectile its own icicle model (both from `elements/ice.mjs`, rows below). All other particles and the fireball, wind ball and poison ball use **vanilla** textures (`textures/particle/particles`, `textures/particle/pixel`, `textures/particle/biome_tinted_leaves_atlas` for nature's leaves, `textures/items/fireball`, `slimeball`, `textures/entity/wind_charge`; Crystal's shard particles use vanilla `textures/items/amethyst_shard`), so they aren't drawn here.

## How to use

- `node Souls-RNG/art/make-textures.mjs` from the repo root (any folder works). It **overwrites** the files above. After a pure code change, `git status` on `../packs` and `../souls_preview.png` should show no change.
- Recolour or reshape one element: edit `elements/<id>.mjs`, run the script.
- New element: copy an element file to `elements/<id>.mjs` (set `id`). Before the id is in the shared list, check the art with `node Souls-RNG/art/make-textures.mjs --try <id>` (adds the id at the end for that run only, writes the element's PNGs and `../souls_preview_<id>.png`, git-ignored). Then add the id at the end of `ELEMENT_IDS` in `make-textures.mjs` (one line) and run it without `--try`. Moving a cape cube: edit `CAPE_CUBES` in `gear.mjs` (the script throws if two UV faces overlap).

## Related

- `../AGENTS.md` — the add-on, "Adding an element"
- `elements/AGENTS.md` — the fields of an element spec
