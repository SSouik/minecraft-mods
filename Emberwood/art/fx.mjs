// Particles (ember:safe_ring, ember:fog_puff, ember:ember_spark), their sprite sheet, and the pack icon.
import { Img, alpha, hex, mix, rnd } from "./lib.mjs";
import { FLAMES, flamesTexture } from "./ember.mjs";

// ===== particle sprite sheet: textures/particle/ember/ember_particles.png (32x16) =====
//   (0,0) 8x8  soft warm spark (safe ring)     (8,0) 4x4 tiny white spark (tinted orange by the particle)
//   (8,4) 4x4  small ember                      (16,0) 16x16 soft grey-green fog blob
export const SHEET_W = 32, SHEET_H = 16;
export const SPRITE = { glow: [0, 0, 8, 8], spark: [8, 0, 4, 4], ember: [8, 4, 4, 4], fog: [16, 0, 16, 16] };
export function particleSheet() {
  const img = new Img(SHEET_W, SHEET_H);
  const soft = ([u, v, w, h], inner, outer, power = 1.4) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) / (w / 2);
        if (d >= 1) continue;
        const a = Math.pow(1 - d, power);
        const c = mix(outer, inner, a * 1.4);
        img.set(u + x, v + y, alpha(c, Math.round(255 * Math.min(1, a * 1.6))));
      }
  };
  soft(SPRITE.glow, "#fff2c0", "#ff7a1e", 1.2);
  soft(SPRITE.spark, "#ffffff", "#ffffff", 0.8);
  soft(SPRITE.ember, "#ffd27a", "#e0501c", 0.7);
  // fog: a lumpy cloud, alpha falls off to the edge, a few lighter wisps
  const [u, v, w, h] = SPRITE.fog;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x + 0.5 - 8, (y + 0.5 - 8) * 1.1) / 8 + (rnd(x, y, 4) - 0.5) * 0.25;
      if (d >= 1) continue;
      const a = Math.pow(1 - d, 1.1);
      const c = rnd(x, y, 5) > 0.8 ? "#b7c9b0" : "#8fa58a";
      img.set(u + x, v + y, alpha(c, Math.round(210 * a)));
    }
  return img;
}

const uvOf = ([u, v, w, h]) => ({ texture_width: SHEET_W, texture_height: SHEET_H, uv: [u, v], uv_size: [w, h] });
const T = "v.particle_age / v.particle_lifetime";
const describe = (id, material = "particles_blend") => ({ identifier: id, basic_render_parameters: { material, texture: "textures/particle/ember/ember_particles" } });

export function particles() {
  return {
    // One soft warm spark that floats up a little and fades in about 1.5 s. The script spawns many
    // along the edge of the safe circle, so this stays one particle per emitter.
    safe_ring: {
      format_version: "1.10.0",
      particle_effect: {
        description: describe("ember:safe_ring"),
        components: {
          "minecraft:emitter_rate_instant": { num_particles: 1 },
          "minecraft:emitter_lifetime_once": { active_time: 0.05 },
          "minecraft:emitter_shape_point": { offset: [0, 0.1, 0], direction: [0, 1, 0] },
          "minecraft:particle_initial_speed": "Math.random(0.25, 0.45)",
          "minecraft:particle_lifetime_expression": { max_lifetime: "Math.random(1.3, 1.7)" },
          "minecraft:particle_motion_dynamic": { linear_acceleration: [0, 0.05, 0], linear_drag_coefficient: 1.2 },
          "minecraft:particle_appearance_billboard": {
            size: [`0.11 - 0.05 * ${T}`, `0.11 - 0.05 * ${T}`],
            facing_camera_mode: "rotate_xyz",
            uv: uvOf(SPRITE.glow),
          },
          "minecraft:particle_appearance_tinting": { color: [1, 1, 1, `math.clamp(${T} * 6, 0, 1) * (1 - ${T})`] },
        },
      },
    },
    // A short grey-green fog burst (12 puffs, about 1 s): when the Mossmaw appears, vanishes or catches you.
    fog_puff: {
      format_version: "1.10.0",
      particle_effect: {
        description: describe("ember:fog_puff"),
        components: {
          "minecraft:emitter_rate_instant": { num_particles: 12 },
          "minecraft:emitter_lifetime_once": { active_time: 0.05 },
          "minecraft:emitter_shape_box": { offset: [0, 1.2, 0], half_dimensions: [0.5, 1.0, 0.5], direction: "outwards" },
          "minecraft:particle_initial_speed": "Math.random(0.6, 1.4)",
          "minecraft:particle_initial_spin": { rotation: "Math.random(0, 360)", rotation_rate: "Math.random(-40, 40)" },
          "minecraft:particle_lifetime_expression": { max_lifetime: "Math.random(0.8, 1.1)" },
          "minecraft:particle_motion_dynamic": { linear_acceleration: [0, 0.3, 0], linear_drag_coefficient: 2.5 },
          "minecraft:particle_appearance_billboard": {
            size: [`0.45 + 0.6 * ${T} + v.particle_random_1 * 0.2`, `0.45 + 0.6 * ${T} + v.particle_random_1 * 0.2`],
            facing_camera_mode: "rotate_xyz",
            uv: uvOf(SPRITE.fog),
          },
          "minecraft:particle_appearance_tinting": { color: [1, 1, 1, `0.85 * math.clamp(${T} * 8, 0, 1) * (1 - ${T})`] },
        },
      },
    },
    // Small sparks rising from the fire (the script spawns it now and then and when you feed the fire).
    ember_spark: {
      format_version: "1.10.0",
      particle_effect: {
        description: describe("ember:ember_spark"),
        components: {
          "minecraft:emitter_rate_instant": { num_particles: "Math.random(4, 8)" },
          "minecraft:emitter_lifetime_once": { active_time: 0.05 },
          "minecraft:emitter_shape_disc": { offset: [0, 0.4, 0], radius: 0.3, plane_normal: "y", direction: [0, 1, 0] },
          "minecraft:particle_initial_speed": "Math.random(1.2, 2.4)",
          "minecraft:particle_lifetime_expression": { max_lifetime: "Math.random(0.7, 1.3)" },
          "minecraft:particle_motion_dynamic": {
            linear_acceleration: ["math.sin(v.particle_age * 500 + v.particle_random_1 * 360) * 1.5", -0.6, "math.cos(v.particle_age * 430 + v.particle_random_2 * 360) * 1.5"],
            linear_drag_coefficient: 1.6,
          },
          "minecraft:particle_appearance_billboard": {
            size: [`0.06 + v.particle_random_3 * 0.04 - 0.03 * ${T}`, `0.06 + v.particle_random_3 * 0.04 - 0.03 * ${T}`],
            facing_camera_mode: "rotate_xyz",
            uv: uvOf(SPRITE.spark),
          },
          "minecraft:particle_appearance_tinting": {
            color: {
              gradient: { "0.0": [1, 0.95, 0.6, 1], "0.4": [1, 0.6, 0.15, 1], "1.0": [0.75, 0.2, 0.05, 0] },
              interpolant: T,
            },
          },
        },
      },
    },
  };
}

// ===== pack icon: the Ember at night, the Mossmaw's two green eyes in the dark trees behind =====
// Drawn on a 64x64 grid, written at 128x128 (the size the other add-ons use).
export function packIcon() {
  const g = new Img(64, 64);
  const FIRE = [32, 49]; // base of the flame
  const glow = (x, y) => Math.max(0, 1 - Math.hypot((x - FIRE[0]) / 30, (y - FIRE[1]) / 22));
  // sky
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) g.set(x, y, mix("#070a1c", "#1a2140", y / 44));
  for (const [x, y] of [[6, 5], [14, 11], [23, 4], [41, 7], [50, 3], [57, 12], [35, 13], [3, 17], [60, 20]]) g.set(x, y, "#c9d4ff");
  g.disc(52, 9, 3, "#e8ecd8");
  g.disc(53, 8, 3, "#11162e"); // crescent moon
  // trees: far row, then near row (pines), lit a little by the fire
  const pine = (cx, base, h, w, col) => {
    for (let j = 0; j < h; j++) {
      const t = j / h;
      const half = Math.round(w * t * (0.75 + 0.25 * ((j % 4) / 3)));
      for (let i = -half; i <= half; i++) g.set(cx + i, base - h + j, col);
    }
    g.rect(cx - 1, base, 2, 4, col);
  };
  for (const [cx, h] of [[2, 30], [11, 34], [20, 28], [44, 31], [53, 36], [62, 29], [30, 24], [37, 26]]) pine(cx, 44, h, 6, "#101d1c");
  // the Mossmaw: just a darker hunched shape between the near trees, and its eyes
  for (let y = 22; y < 44; y++) for (let x = 40; x < 52; x++) if (Math.hypot((x - 46) / 6, (y - 30) / 9) < 1) g.set(x, y, "#0b1412");
  for (const [cx, h] of [[6, 40], [17, 36], [57, 42], [38, 33]]) pine(cx, 47, h, 8, "#0a1211");
  for (const ex of [44, 48]) {
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) <= 2) g.over(ex + x, 28 + y, alpha("#7ee06a", 70));
    g.set(ex, 28, "#e6ffd6");
    g.set(ex + 1, 28, "#a8ff8e");
  }
  // ground, warm near the fire
  for (let y = 44; y < 64; y++) for (let x = 0; x < 64; x++) g.set(x, y, mix(rnd(x, y, 1) > 0.8 ? "#14201a" : "#0f1914", "#7a3e16", glow(x, y) * 0.9));
  // warm light on the trees and sky near the fire
  for (let y = 0; y < 50; y++) for (let x = 0; x < 64; x++) g.over(x, y, alpha("#ff8a2a", Math.round(90 * Math.pow(glow(x, y), 2))));
  // logs (crossed), then the flame (the level 5 flame from the block texture), then the stone ring
  for (let i = -8; i <= 8; i++) {
    g.set(FIRE[0] + i, FIRE[1] + 1 + Math.round(i * 0.25), "#4f341d");
    g.set(FIRE[0] + i, FIRE[1] + 2 + Math.round(i * 0.25), "#3b2716");
    g.set(FIRE[0] + i, FIRE[1] + 1 - Math.round(i * 0.25), "#654527");
    g.set(FIRE[0] + i, FIRE[1] + 2 - Math.round(i * 0.25), "#4f341d");
  }
  const flames = flamesTexture();
  const [fx, fw, fh] = FLAMES[4];
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const c = flames.get(fx + x, 32 - fh + y);
      if (c[3]) g.over(FIRE[0] - Math.floor(fw / 2) + x, FIRE[1] + 1 - fh + y, c);
    }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.round(FIRE[0] + Math.cos(a) * 12), y = Math.round(FIRE[1] + 3 + Math.sin(a) * 3.5);
    if (Math.sin(a) < -0.3) continue; // back stones hidden behind the flame
    g.rect(x - 1, y - 1, 3, 2, "#8a8d93");
    g.set(x - 1, y - 1, "#b0b3b8");
    g.rect(x - 1, y + 1, 3, 1, "#45474d");
  }
  for (const [x, y] of [[27, 14], [36, 10], [31, 7], [39, 17], [24, 20]]) g.set(x, y, "#ffb347");
  // a thin dark frame
  for (let i = 0; i < 64; i++) for (const [x, y] of [[i, 0], [i, 63], [0, i], [63, i]]) g.set(x, y, "#05070f");
  return g.scaled(2);
}
