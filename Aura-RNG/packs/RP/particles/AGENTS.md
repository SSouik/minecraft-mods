# Aura-RNG/packs/RP/particles

**What:** The particles of all nine elements (66 files), on the vanilla `textures/particle/particles` atlas (128x128) unless noted. Sprites used (checked on the samples' `particles.png`): flame `[0, 24]`; smoke/puff flipbook `[56, 0]` step -8 (frames of it also look like snowflakes: `[40, 0]`, `[48, 0]`, `[56, 0]`); bubble `[0, 16]`; splash `[24..48, 8]`; drop `[0, 48]`; sparkle `[16, 48]` (vanilla `electric_spark`); cross `[8, 32]`; crit flipbook `[0, 72]`; spell swirls `[24, 64]`, `[32, 64]`, `[40, 64]`; round dot `[32, 88]`; big glow `[32, 16]` size 32; round dot flipbook `[0, 88]`. Nature uses the vanilla leaf atlas `textures/particle/biome_tinted_leaves_atlas` (28x21, 7 px leaves in 4 x 3, picked at random by `variable.particle_random_1/2`).

| Element | Stream (also the flying jet) | Extra, near the stream end | Hand | Trail | Ball trail | Blast |
|---|---|---|---|---|---|---|
| Fire | `elem:flame_stream` | `elem:flame_smoke` | `elem:hand_flame` | `elem:fire_trail` | `elem:fireball_trail` | `elem:fire_burst` (+ vanilla `minecraft:large_explosion`) |
| Ice | `elem:frost_stream` (snowflakes, white -> light blue, sinking) | `elem:frost_mist` | `elem:hand_snow` (4-6 falling flakes); flying: `elem:fly_snow` (8-12 flakes around the body) | `elem:frost_trail` (sparkles) | `elem:ice_ball_trail` | `elem:ice_burst` (flakes) + `elem:ice_shards` (crosses) |
| Wind | `elem:gust_stream` (spinning white swirls) | `elem:wind_puff` | `elem:hand_wind` | `elem:wind_trail` | `elem:wind_ball_trail` | `elem:wind_burst` (+ vanilla `minecraft:wind_explosion_emitter`) |
| Poison | `elem:poison_stream` (green puffs fading to purple, rising) | `elem:poison_cloud` | `elem:hand_poison` (3-5 bubbles); flying: `elem:fly_bubbles` | `elem:poison_trail` | `elem:poison_ball_trail` | `elem:poison_burst` (lingering cloud, 1.2-2 s) |
| Lightning | `elem:spark_stream` (8 sparks, white -> yellow -> light blue) | `elem:spark_pop` (also on each mob hit) | `elem:hand_spark` (4-7 sparks); flying: `elem:fly_sparks` | `elem:spark_trail` | none | `elem:lightning_segment` (the bolt), `elem:lightning_burst`, `elem:lightning_flash` |
| Water | `elem:water_stream` (blue dots, falling in an arc) | `elem:water_spray` | `elem:hand_water` (a spinning ball: 16 bubble sprites on a sphere, `minecraft:particle_motion_parametric`, angle from the script's `variable.spin` so it turns smoothly) + `elem:hand_water_core` (see-through blue middle) | `elem:water_trail` (splashes) | `elem:water_ball_trail` | `elem:water_burst` |
| Earth | `elem:earth_stream` (`textures/particle/pixel` pebbles) | `elem:earth_dust` (smoke puff flipbook) | `elem:hand_earth` (falling grains); flying: `elem:fly_dust` | `elem:earth_trail` | none (instant special) | `elem:earth_burst` ring + `elem:earth_pillar` (rock column burst) per pillar; `elem:earth_crumble` when a pillar block crumbles |
| Nature | `elem:nature_stream` (spinning leaves) | `elem:nature_vines` | `elem:hand_leaf`; flying: `elem:fly_leaves` | `elem:nature_trail` | `elem:nature_ball_trail` | `elem:nature_burst` + `elem:nature_thorns`; vanilla `minecraft:crop_growth_emitter` on grown blocks |
| Light | `elem:light_stream` (sparkles `[16, 48]`) | `elem:light_glint` | `elem:hand_light` + `elem:hand_light_core` (glowing middle, `particles_blend`); flying: `elem:fly_light` | `elem:light_trail` | none (instant special) | `elem:light_flash` (ring around you); `elem:light_spot_mote` each second on a light spot block |

- `elem:lightning_segment`: texture `textures/particle/pixel` (1x1 white, used by vanilla `firefly_particle`), material `particles_blend`, `facing_camera_mode` `lookat_y`, size 0.07 x 0.32: a short upright bar. The script draws a zig-zag column of them every 0.5 block.
- `elem:lightning_flash`: the big glow sprite, size 2.5 shrinking to 0 in 0.3 s, `particles_blend`.
- Swirls spin with `minecraft:particle_initial_spin` (as in vanilla `cherry_leaves_particle`).

## How to use

- The script sets `variable.stream` with `MolangVariableMap.setSpeedAndDirection`; speed = range / 0.41. Every stream particle keeps lifetime 0.4-0.55 s and drag 0.6 like `flame_stream`, so it ends where the stream ends. The same particle, pointed down at speed 3, is the flying jet.
- Change colours in `minecraft:particle_appearance_tinting`. Reopen the world after changes.

## Related

- `../../../src/main.ts` — `streamTick`, `moveTick`, hand effects; `../../../src/elements/<element>.ts` — which particles each element uses, `lightningStrike` in `lightning.ts`, `earthPillars` in `earth.ts`, `radiantFlash` in `light.ts`
