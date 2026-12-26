# Emberwood/art

**What:** Node scripts (no dependencies) that draw every Emberwood picture and write every resource-pack visual: block, Mossmaw and hiker textures, models, client entities, animations, animation and render controllers, particles, `terrain_texture.json`, `blocks.json` and both pack icons. Added 2026-12-24.
**Why:** Reproducible pixel art that is easy to recolour or reshape; cubes, UVs and painted faces come from one place, so they can't drift apart. No image editor needed.

## Files

| File | What |
|---|---|
| `make-art.mjs` | The script to run. Writes every file below, checks that `geometry.ember_fire` fits 30 px per axis (with `tools/geometry.mjs`) and prints the Mossmaw's height. `--preview <folder>` also writes enlarged textures and simple 3D renders there (never into the repo) |
| `lib.mjs` | Paths (`ADDON`, `RP`, `BP`), colours (`hex`, `mix`, `shade`, `alpha`, `rnd`), `Img`, `savePng`, `saveJson`, box-UV maths (`boxFaces`, `paintBox`, `paintRect`, `PER_FACE`), `checker` |
| `render.mjs` | `renderGeometry(geo, textures, opts)`: a small software renderer for the check images (bones, cube rotations, box and per-face UV, hidden bones, blend and glow materials) |
| `ember.mjs` | The Ember block: `fireTexture` (`ember_fire`, 64x32: stones, bark, log ends, charred logs, coals, ash), `flamesTexture` (`ember_flames`, 64x32: one flame per level, `FLAMES`), `emberGeometry` (`geometry.ember_fire`) |
| `mossmaw.mjs` | The Mossmaw: `PART` (box-UV layout), `mossmawTexture` (128x64; eye pixels alpha 3 = glow with `entity_emissive_alpha`), `mossmawGeometry`, `mossmawAnimations`, `mossmawControllers`, `mossmawEntity`, `MOSSMAW_RENDER` |
| `hikers.mjs` | The four hikers: `LOOKS` (colours and outfit per job), `hikerTexture(job)` (64x64 player-skin layout), `hikerGeometry(job)` (vanilla humanoid bones plus `EXTRA_BONES` per job), `hikerEntity(job)` (vanilla `animation.humanoid.*`), `hikerAnimations` / `hikerControllers` (the sleeping pose), `HIKER_RENDER` |
| `fx.mjs` | `particleSheet` (sprite sheet), `particles()` (the three particle effects), `packIcon()` |

## What it writes (under `../packs/RP/` unless noted)

| Output | What |
|---|---|
| `textures/blocks/ember/ember_fire.png`, `ember_flames.png` | The Ember's two textures; short names `ember_fire`, `ember_flames` in `textures/terrain_texture.json` |
| `models/blocks/ember_fire.geo.json` | `geometry.ember_fire`: bone `root` with children `ring` (stones and ash), `logs`, `coals` (out), `flame_1` .. `flame_5` (each a whole fire for that level: four crossed flame cards, `material_instance` `flames`; 4 and 5 add charred logs and side flames). x -10.2..10.2, y 0..29.5, z -9.5..9.5 |
| `blocks.json` | `ember:ember` sound `stone` |
| `textures/entity/ember/mossmaw.png`, `models/entity/mossmaw.geo.json` | `geometry.ember_mossmaw`: bones `root`, `leg_left`, `leg_right`, `waist`, `body`, `hump`, `head`, `jaw`, `eyes`, `arm_left`, `arm_right` |
| `animations/mossmaw.animation.json` | `animation.ember_mossmaw.idle`, `.walk`, `.attack` (0.8 s swipe), `.look_at_target` |
| `animation_controllers/mossmaw.animation_controllers.json` | `controller.animation.ember_mossmaw.move` (idle / walking on `q.modified_move_speed`), `.attack` (on `v.attack_time > 0 \|\| q.is_delayed_attacking`) |
| `entity/mossmaw.entity.json` | Client entity `ember:mossmaw` (scale 1.07, so about 2.8 blocks tall), spawn egg colours |
| `textures/entity/ember/hiker_<job>.png`, `models/entity/hiker_<job>.geo.json`, `entity/hiker_<job>.entity.json` | Lumberjack, gardener, guard, hunter: `geometry.ember_hiker_<job>`, client entity `ember:hiker_<job>` |
| `animations/hiker.animation.json`, `animation_controllers/hiker.animation_controllers.json` | `animation.ember_hiker.sleep`, `controller.animation.ember_hiker.sleep` (on `q.is_sleeping`) |
| `render_controllers/ember.render_controllers.json` | `controller.render.ember_mossmaw`, `controller.render.ember_hiker` |
| `textures/particle/ember/ember_particles.png`, `particles/safe_ring.json`, `fog_puff.json`, `ember_spark.json` | `ember:safe_ring`, `ember:fog_puff`, `ember:ember_spark` |
| `pack_icon.png`, `../packs/BP/pack_icon.png` | 128x128: the Ember at night, two green eyes in the trees |

## How to use

- Run from the repo root: `node Emberwood/art/make-art.mjs` (add `--preview <folder>` for check images). It overwrites every file above, so change the art here, not in the JSON or PNGs.
- After changing art, look at the check images (and show them to Samuel before committing), then `npm run check`.
- The Ember: `"*"` is `ember_fire` (alpha_test), `"flames"` is `ember_flames` (blend). `ember_fire` pixels are fully opaque or fully clear, so `blend` on both also works if the game refuses to mix the two render methods.
- New hiker: add a `LOOKS` entry and optional `EXTRA_PAINT` / `EXTRA_BONES` (per-face UV in x 0..16, y 32..64, the free pants-overlay part of the layout), then add the job to `JOBS`.
