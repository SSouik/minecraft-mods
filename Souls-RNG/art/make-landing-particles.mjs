// Writes packs/RP/particles/land_<id>.json: the landing splash of each element.
// Every file reads variable.land_size (0.6 small hop .. 1.5 hard landing), set by main.ts.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Run: node Souls-RNG/art/make-landing-particles.mjs (writes into this add-on's packs/RP/particles).
const OUT = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), "..", "packs", "RP", "particles");
const R4 = "variable.particle_random_4";
const T = "variable.t = variable.particle_age / variable.particle_lifetime; variable.e = variable.t * (2 - variable.t);";

const PARTICLES = (uv) => ({ texture_width: 128, texture_height: 128, ...uv });
const flip = (x, y, step) => ({ uv: [0, 0], uv_size: [1, 1], flipbook: { base_UV: [x, y], size_UV: [8, 8], step_UV: [step, 0], max_frame: 8, stretch_to_lifetime: true } });

/**
 * o.radius: ring radius at land_size 1 (blocks). o.start: where it starts. o.arc: hop height (expr, may use R4).
 * o.rise: blocks per second up (expr). o.swirl: degrees per second the ring turns. o.jitter: crackle height.
 */
function splash(id, o) {
  const angle = `variable.particle_random_1 * 360 + variable.particle_age * ${o.swirl ?? 0}`;
  const r = `variable.land_size * (${o.start ?? 0.3} + (${o.radius} * (0.7 + 0.4 * variable.particle_random_2) - ${o.start ?? 0.3}) * variable.e)`;
  const y = [`0.08`, `variable.land_size * (${o.arc ?? "0.2"}) * 4 * variable.t * (1 - variable.t) * (0.5 + variable.particle_random_3)`, `(${o.rise ?? "0"}) * variable.particle_age`];
  if (o.jitter) y.push(`${o.jitter} * Math.abs(Math.sin(variable.particle_age * 2200 + variable.particle_random_3 * 360))`);
  const components = {
    "minecraft:emitter_rate_instant": { num_particles: `Math.round(${o.count} * variable.land_size)` },
    "minecraft:emitter_lifetime_once": { active_time: 0.05 },
    "minecraft:emitter_shape_point": { offset: [0, 0, 0] },
    "minecraft:particle_lifetime_expression": { max_lifetime: `Math.random(${o.life[0]}, ${o.life[1]}) * (0.85 + 0.15 * variable.land_size)` },
    "minecraft:particle_motion_parametric": {
      relative_position: [`${T} return (${r}) * Math.cos(${angle});`, `${T} return ${y.join(" + ")};`, `${T} return (${r}) * Math.sin(${angle});`],
    },
  };
  if (o.spin) components["minecraft:particle_initial_spin"] = { rotation: "Math.random(0, 360)", rotation_rate: `Math.random(-${o.spin}, ${o.spin})` };
  components["minecraft:particle_appearance_billboard"] = {
    size: [o.size, o.size],
    facing_camera_mode: "rotate_xyz",
    uv: o.uv,
  };
  components["minecraft:particle_appearance_tinting"] = { color: o.tint };
  const json = {
    format_version: "1.10.0",
    particle_effect: {
      description: { identifier: `elem:${id}`, basic_render_parameters: { material: o.material ?? "particles_alpha", texture: o.texture ?? "textures/particle/particles" } },
      components,
    },
  };
  writeFileSync(join(OUT, `${id}.json`), JSON.stringify(json, null, 2) + "\n");
}

const AGE = "variable.particle_age / variable.particle_lifetime";
const grad = (stops) => ({ gradient: stops, interpolant: AGE });
const grow = (a, b) => `(${a} + variable.particle_random_3 * ${b}) * (0.8 + 0.2 * variable.land_size)`;

// Fire: a ring of flames rolling out low, embers hopping up out of it.
splash("land_fire", {
  count: 46, life: [0.45, 0.8], radius: 2, arc: `${R4} < 0.65 ? 0.25 : 1.3`, rise: `${R4} < 0.65 ? 0.4 : 0.2`,
  size: `(${R4} < 0.65 ? 0.3 + 0.35 * (${AGE}) : 0.1) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES({ uv: [`${R4} < 0.65 ? 0 : 8`, 24], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 0.8, 1], "0.3": [1, 0.75, 0.25, 1], "0.7": [1, 0.35, 0.08, 0.9], "1.0": [0.4, 0.1, 0.05, 0.4] }),
});
// Ice: the ground shatters, ice shards hop out in a ring, glints and a low frost mist skate along with them.
// Sprites from Ice's own sheet (art/elements/ice.mjs): 0/8/16 shards and crystal, 24 glint, 40 mist puff.
splash("land_ice", {
  material: "particles_blend", texture: "textures/particle/elem_ice_shards",
  count: 42, life: [0.55, 0.9], radius: 2.1, arc: `${R4} < 0.55 ? 0.6 : 0.12`, spin: 360,
  size: `(${R4} < 0.8 ? 0.1 + variable.particle_random_3 * 0.08 : 0.35 + 0.35 * (${AGE})) * (0.8 + 0.2 * variable.land_size)`,
  uv: { texture_width: 48, texture_height: 8, uv: [`${R4} < 0.55 ? Math.floor(${R4} / 0.55 * 3) * 8 : (${R4} < 0.8 ? 24 : 40)`, 0], uv_size: [8, 8] },
  tint: grad({ "0.0": [1, 1, 1, 1], "0.5": [0.78, 0.94, 1, 0.9], "1.0": [0.55, 0.8, 1, 0] }),
});
// Wind: white swirls spinning round as the gust ring blows out.
splash("land_wind", {
  count: 26, life: [0.5, 0.8], radius: 2.3, arc: "0.3", swirl: 420, spin: 540, rise: "0.3",
  size: `(0.2 + 0.35 * (${AGE})) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES({ uv: [40, 64], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 1, 0.95], "1.0": [0.85, 0.93, 1, 0] }),
});
// Poison: a green slime splat of bubbles, some popping up.
splash("land_poison", {
  count: 38, life: [0.5, 0.9], radius: 1.8, start: 0.2, arc: `${R4} < 0.7 ? 0.12 : 0.9`,
  size: grow(0.1, 0.1),
  uv: PARTICLES({ uv: [0, 16], uv_size: [8, 8] }),
  tint: grad({ "0.0": [0.7, 1, 0.35, 1], "0.6": [0.4, 0.8, 0.2, 0.9], "1.0": [0.5, 0.3, 0.65, 0.5] }),
});
// Lightning: glowing sparks crackle out in a ring, jumping up and down.
splash("land_lightning", {
  material: "particles_blend", count: 40, life: [0.35, 0.6], radius: 2.2, arc: "0.15", jitter: 0.18,
  size: grow(0.08, 0.08),
  uv: PARTICLES({ uv: [16, 48], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 1, 1], "0.4": [1, 0.95, 0.45, 1], "1.0": [0.6, 0.8, 1, 0] }),
});
// Water: droplets thrown up and out in a crown, falling back.
splash("land_water", {
  count: 48, life: [0.5, 0.85], radius: 1.9, start: 0.25, arc: `${R4} < 0.55 ? 1.1 : 0.2`,
  size: grow(0.08, 0.07),
  uv: PARTICLES({ uv: [32, 88], uv_size: [8, 8] }),
  tint: grad({ "0.0": [0.85, 0.95, 1, 1], "0.5": [0.35, 0.6, 1, 0.9], "1.0": [0.2, 0.4, 0.9, 0.4] }),
});
// Earth: a dust cloud rolling out with pebbles bouncing.
splash("land_earth", {
  count: 40, life: [0.55, 1.0], radius: 2.2, arc: `${R4} < 0.65 ? 0.3 : 0.8`, rise: `${R4} < 0.65 ? 0.3 : 0`,
  size: `(${R4} < 0.65 ? 0.3 + 0.35 * (${AGE}) : 0.07 + variable.particle_random_3 * 0.05) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES({ uv: [`${R4} < 0.65 ? 48 : 0`, 0], uv_size: [8, 8] }),
  tint: [
    `${R4} < 0.65 ? 0.66 : 0.42`,
    `${R4} < 0.65 ? 0.54 : 0.38`,
    `${R4} < 0.65 ? 0.4 : 0.33`,
    `${R4} < 0.65 ? 0.85 * (1 - ${AGE}) : 1`,
  ],
});
// Nature: leaves and pink / yellow petals flutter out.
splash("land_nature", {
  texture: "textures/particle/biome_tinted_leaves_atlas", count: 36, life: [0.7, 1.0], radius: 2.1, arc: "0.6", spin: 360, swirl: 60,
  size: grow(0.12, 0.08),
  uv: { texture_width: 28, texture_height: 21, uv: ["math.floor(variable.particle_random_1 * 4) * 7", "math.floor(variable.particle_random_2 * 3) * 7"], uv_size: [7, 7] },
  tint: [
    `${R4} > 0.8 ? 1.0 : (${R4} > 0.65 ? 1.0 : 0.28 + variable.particle_random_3 * 0.2)`,
    `${R4} > 0.8 ? 0.55 : (${R4} > 0.65 ? 0.88 : 0.68 + variable.particle_random_3 * 0.25)`,
    `${R4} > 0.8 ? 0.78 : (${R4} > 0.65 ? 0.25 : 0.18)`,
    `1 - 0.7 * (${AGE})`,
  ],
});
// Light: a golden glowing ring sweeping out, a few motes rising.
splash("land_light", {
  material: "particles_blend", count: 44, life: [0.5, 0.8], radius: 2.2, arc: "0.1", rise: `${R4} < 0.75 ? 0 : 1.2`,
  size: grow(0.12, 0.1),
  uv: PARTICLES({ uv: [16, 48], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 1, 1], "0.45": [1, 0.92, 0.55, 1], "1.0": [1, 0.8, 0.3, 0] }),
});
// Shadow: a dark smoke ring rolling out, wisps curling up.
splash("land_shadow", {
  count: 34, life: [0.6, 0.95], radius: 2.1, arc: "0.2", swirl: 120, rise: `${R4} < 0.7 ? 0.2 : 0.9`,
  size: `(0.3 + 0.4 * (${AGE})) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES(flip(56, 0, -8)),
  tint: grad({ "0.0": [0.12, 0.04, 0.2, 0.9], "0.5": [0.3, 0.1, 0.45, 0.8], "1.0": [0.05, 0.02, 0.08, 0] }),
});
// Lava: molten blobs splashing out and up, embers.
splash("land_lava", {
  count: 40, life: [0.5, 0.85], radius: 1.9, start: 0.2, arc: `${R4} < 0.6 ? 0.9 : 0.2`,
  size: `(${R4} < 0.6 ? 0.14 + variable.particle_random_3 * 0.08 : 0.08) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES({ uv: [`${R4} < 0.6 ? 8 : 0`, 24], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 0.85, 1], "0.3": [1, 0.8, 0.45, 1], "0.7": [1, 0.45, 0.2, 1], "1.0": [0.5, 0.12, 0.06, 0.8] }),
});
// Crystal: a glowing pink sparkle ring (plus land_crystal_shards).
splash("land_crystal", {
  material: "particles_blend", count: 34, life: [0.45, 0.75], radius: 2.2, arc: "0.15", swirl: 90,
  size: grow(0.09, 0.08),
  uv: PARTICLES({ uv: [16, 48], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 1, 1], "0.4": [1, 0.55, 0.88, 1], "1.0": [0.82, 0.62, 1, 0] }),
});
// Crystal shards: amethyst shard sprites spinning out and hopping.
splash("land_crystal_shards", {
  texture: "textures/items/amethyst_shard", count: 12, life: [0.5, 0.8], radius: 1.8, arc: "0.7", spin: 540,
  size: grow(0.14, 0.08),
  uv: { texture_width: 16, texture_height: 16, uv: [0, 0], uv_size: [16, 16] },
  tint: grad({ "0.0": [1, 1, 1, 1], "1.0": [1, 0.7, 0.95, 0.6] }),
});
// Void: teal stars swirling out in a warp ring.
splash("land_void", {
  material: "particles_blend", count: 40, life: [0.5, 0.8], radius: 2.1, arc: "0.25", swirl: 360,
  size: grow(0.09, 0.08),
  uv: PARTICLES(flip(56, 88, -8)),
  tint: grad({ "0.0": [0.8, 1, 0.98, 1], "0.4": [0.2, 1, 0.9, 1], "1.0": [0, 0.55, 0.6, 0] }),
});
// Soul: a ring of soul flames (vanilla soul fire sprite [16, 24]) rolling out low, some drifting up like escaping souls.
splash("land_soul", {
  count: 40, life: [0.5, 0.9], radius: 2, arc: `${R4} < 0.7 ? 0.2 : 0.5`, swirl: 60, rise: `${R4} < 0.7 ? 0.3 : 1.4`,
  size: `(${R4} < 0.7 ? 0.22 + 0.25 * (${AGE}) : 0.12 + 0.12 * (${AGE})) * (0.8 + 0.2 * variable.land_size)`,
  uv: PARTICLES({ uv: [16, 24], uv_size: [8, 8] }),
  tint: grad({ "0.0": [1, 1, 1, 1], "0.5": [0.75, 0.95, 1, 0.95], "1.0": [0.3, 0.6, 0.85, 0] }),
});
