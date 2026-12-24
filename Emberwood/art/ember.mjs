// The Ember (ember:ember): its two block textures and its geometry.
//   ember_fire   (64x32, alpha_test): stones, bark, log ends, glowing coals, ash. Pixels are fully
//                opaque or fully clear, so it also looks right if the block uses `blend` for both.
//   ember_flames (64x32, blend): five flame shapes side by side, one per fire level.
// Both textures are the same size because one geometry (texture_width 64, height 32) uses both.
// Geometry bones (the BP shows/hides them with bone_visibility): root > ring, logs, coals, flame_1..flame_5.
// Each flame_n is a complete fire for level n (not cumulative). Model is centred, sits on y 0, and fits
// 30 px per axis (checked here with tools/geometry.mjs too).
import { Img, hex, mix, rnd, shade } from "./lib.mjs";

export const TEX_W = 64, TEX_H = 32;

// ===== ember_fire regions =====
const R = {
  stone: [0, 0, 16, 16],
  bark: [16, 0, 32, 8],
  end: [48, 0, 8, 8],
  char: [16, 8, 32, 8], // charred bark (the inner logs of the big fires)
  coal: [0, 16, 16, 16],
  ash: [16, 16, 16, 16],
};
const STONE = ["#5d5f66", "#72757c", "#8a8d93", "#a2a5aa"];
const BARK = ["#3b2716", "#4f341d", "#654527", "#7b5733"];
const CHAR = ["#1c1714", "#2a211b", "#3a2c20", "#5a3418"];

export function fireTexture() {
  const img = new Img(TEX_W, TEX_H);
  const [sx, sy, sw, sh] = R.stone;
  // stones: mottled grey with cracks and a lighter top-left
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const n = rnd(x, y, 1);
      let c = STONE[n < 0.2 ? 0 : n < 0.65 ? 1 : n < 0.92 ? 2 : 3];
      if ((x + y * 3) % 11 === 0 && rnd(x, y, 9) > 0.4) c = "#45474d";
      img.set(sx + x, sy + y, c);
    }
  // bark: vertical-ish grain lines along the log (u runs along the log)
  const [bx, by, bw, bh] = R.bark;
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      const n = rnd(Math.floor(x / 3), y, 2);
      let c = BARK[y % 3 === 0 ? 0 : n < 0.3 ? 1 : n < 0.8 ? 2 : 3];
      if (rnd(x, y, 3) > 0.93) c = BARK[0];
      img.set(bx + x, by + y, c);
    }
  // log ends: rings
  const [ex, ey, ew, eh] = R.end;
  for (let y = 0; y < eh; y++)
    for (let x = 0; x < ew; x++) {
      const d = Math.hypot(x - 3.5, y - 3.5);
      img.set(ex + x, ey + y, d > 3.3 ? BARK[1] : Math.floor(d) % 2 ? "#b98a55" : "#a07444");
    }
  // charred logs: black with glowing orange cracks
  const [cx, cy, cw, ch] = R.char;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const n = rnd(x, y, 4);
      let c = CHAR[n < 0.35 ? 0 : n < 0.75 ? 1 : 2];
      if ((x * 7 + y * 5) % 13 === 0) c = "#e0601c";
      else if ((x * 7 + y * 5) % 13 === 1) c = CHAR[3];
      img.set(cx + x, cy + y, c);
    }
  // coals: dark grey lumps with ember-orange glints (the "fire is out" look)
  const [kx, ky, kw, kh] = R.coal;
  for (let y = 0; y < kh; y++)
    for (let x = 0; x < kw; x++) {
      const n = rnd(x, y, 5);
      let c = n < 0.4 ? "#26262a" : n < 0.8 ? "#36363b" : "#4a4a50";
      if (n > 0.94) c = "#ff7a2a";
      else if (n > 0.9) c = "#c4421c";
      img.set(kx + x, ky + y, c);
    }
  // ash bed: pale grey with darker flecks
  const [ax, ay, aw, ah] = R.ash;
  for (let y = 0; y < ah; y++)
    for (let x = 0; x < aw; x++) {
      const n = rnd(x, y, 6);
      img.set(ax + x, ay + y, n < 0.15 ? "#5a5650" : n < 0.6 ? "#7d7871" : n < 0.95 ? "#928c84" : "#3a3633");
    }
  return img;
}

// ===== ember_flames: one flame shape per level =====
// [x in the texture, width, height]; every flame sits on the bottom edge of the texture.
export const FLAMES = [
  [0, 8, 8],
  [8, 10, 12],
  [18, 12, 17],
  [30, 15, 23],
  [45, 19, 29],
];
const FIRE = ["#c2321a", "#ef6a1e", "#ffa52a", "#ffd84a", "#fff3c0"];

// A lobe: a teardrop flame centred at cx, h tall, hw half-width. Returns heat 0..1 at (x, yb from bottom).
// Rounded at the bottom, widest a fifth of the way up, then a long curved point.
function lobe(x, yb, cx, h, hw) {
  const t = yb / h;
  if (t >= 1) return 0;
  const prof = t < 0.2 ? 0.7 + t * 1.5 : Math.pow((1 - t) / 0.8, 1.15);
  const lean = Math.sin(t * 2.6) * hw * 0.18; // the tip curls a little to one side
  const v = 1 - Math.abs(x - cx - lean) / Math.max(0.5, hw * prof);
  return v <= 0 ? 0 : Math.min(1, Math.pow(v, 0.75) * (1 - 0.55 * t) + 0.05);
}

export function flamesTexture() {
  const img = new Img(TEX_W, TEX_H);
  FLAMES.forEach(([fx, fw, fh], level) => {
    const cx = (fw - 1) / 2;
    // the main lobe plus side tongues (more on bigger fires), with notches between their tips
    const lobes = [[cx, fh, fw * (level === 0 ? 0.5 : 0.36)]];
    if (level === 0) lobes.push([cx - 2.2, fh * 0.6, 1.7], [cx + 2.2, fh * 0.72, 1.6]);
    if (level >= 1) lobes.push([cx - fw * 0.27, fh * 0.66, fw * 0.21], [cx + fw * 0.28, fh * 0.76, fw * 0.2]);
    if (level >= 3) lobes.push([cx - fw * 0.4, fh * 0.42, fw * 0.12], [cx + fw * 0.41, fh * 0.5, fw * 0.11], [cx - fw * 0.1, fh * 0.9, fw * 0.16]);
    for (let yb = 0; yb < fh; yb++)
      for (let x = 0; x < fw; x++) {
        let heat = 0;
        for (const [lx, lh, lw] of lobes) heat = Math.max(heat, lobe(x + 0.5, yb + 0.5, lx + 0.5, lh, lw));
        if (heat <= 0) continue;
        heat += (rnd(x, yb, level + 10) - 0.5) * 0.14;
        if (heat < 0.06) continue; // wispy holes at the edge
        const i = heat < 0.2 ? 0 : heat < 0.42 ? 1 : heat < 0.64 ? 2 : heat < 0.86 ? 3 : 4;
        let c = FIRE[i];
        // a little blue at the base of the big fires
        if (level >= 3 && yb === 0 && i >= 2 && Math.abs(x - cx) < fw * 0.2) c = "#6a9cff";
        // partly see-through outer edge, so the flame looks soft (blend)
        img.set(fx + x, TEX_H - 1 - yb, i === 0 ? [...hex(c).slice(0, 3), 210] : c);
      }
  });
  return img;
}

// ===== geometry =====
let seed = 0;
// Per-face UV from a texture region: each face takes a window of the face's size from the region
// (offset a little per cube so stones don't all look the same); bigger faces stretch to the region.
function faceUv(region, size, faces = ["north", "south", "east", "west", "up", "down"], mat) {
  const [rx, ry, rw, rh] = region;
  const [w, h, d] = size;
  const dims = { north: [w, h], south: [w, h], east: [d, h], west: [d, h], up: [w, d], down: [w, d] };
  const out = {};
  for (const f of faces) {
    const [fw, fh] = dims[f].map((n, i) => Math.min(n, i ? rh : rw));
    seed++;
    const ox = Math.floor(rnd(seed, 1, 7) * (rw - fw + 1)), oy = Math.floor(rnd(seed, 2, 7) * (rh - fh + 1));
    out[f] = { uv: [rx + Math.max(0, ox), ry + Math.max(0, oy)], uv_size: [fw, fh] };
    if (mat) out[f].material_instance = mat;
  }
  return out;
}
const r1 = (n) => Math.round(n * 100) / 100;

// A log: length along x before its y rotation; bark on the long faces, rings on the ends.
function log(cx, cy, cz, len, thick, yRot, { region = R.bark, tilt = 0 } = {}) {
  const origin = [r1(cx - len / 2), r1(cy), r1(cz - thick / 2)];
  const size = [len, thick, thick];
  const uv = { ...faceUv(region, size, ["north", "south", "up", "down"]), ...faceUv(R.end, size, ["east", "west"]) };
  return { origin, size, pivot: [r1(cx), r1(cy + thick / 2), r1(cz)], rotation: [0, yRot, tilt], uv };
}
// A flat flame card: a 0-thick plane w x h, standing on y0, turned by yRot, showing flame level n.
function flameCard(n, x, y0, z, yRot, w, h) {
  const [fx, fw, fh] = FLAMES[n - 1];
  w ??= fw;
  h ??= fh;
  const uv = {
    north: { uv: [fx, TEX_H - fh], uv_size: [fw, fh], material_instance: "flames" },
    south: { uv: [fx + fw, TEX_H - fh], uv_size: [-fw, fh], material_instance: "flames" },
  };
  return { origin: [r1(x - w / 2), y0, z], size: [w, h, 0], pivot: [r1(x), y0, z], rotation: [0, yRot, 0], uv };
}
// A full fire for one level: four crossed cards (0, 45, 90, 135 degrees) of the level's flame.
function fire(n, y0, extra = []) {
  return [0, 45, 90, 135].map((a) => flameCard(n, 0, y0, 0, a)).concat(extra);
}

export function emberGeometry() {
  seed = 0;
  // ring: 10 stones on a circle, plus the ash bed in the middle
  const ring = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 360 + 18;
    const rad = (a * Math.PI) / 180;
    const r = 6.2;
    const big = i % 3 === 0;
    const s = big ? [3.5, 2.5, 3] : [3, 2, 2.5];
    const c = [Math.cos(rad) * r, Math.sin(rad) * r];
    ring.push({
      origin: [r1(c[0] - s[0] / 2), 0, r1(c[1] - s[2] / 2)],
      size: s,
      pivot: [r1(c[0]), 0, r1(c[1])],
      rotation: [0, r1(-a), 0],
      uv: faceUv(R.stone, s),
    });
  }
  ring.push({ origin: [-5, 0, -5], size: [10, 0.5, 10], uv: faceUv(R.ash, [10, 0.5, 10], ["up", "north", "south", "east", "west"]) });
  // logs: two crossed logs, a third one across
  const logs = [log(0, 0.5, 0, 12, 2.5, 35), log(0, 0.5, 0, 12, 2.5, -35), log(0, 2.6, 0.5, 10, 2, 90)];
  // coals: glowing lumps in the ash (only shown when the fire is out)
  const coals = [
    // in the gaps between the logs, so they show
    [-5, -1, 2.5, 1.6, 2],
    [2.6, -1.2, 2.4, 1.4, 2.2],
    [0.6, 2.1, 2, 1.3, 1.9],
    [-2.6, 2.1, 2.1, 1.2, 1.8],
    [0.6, -4, 2, 1.2, 1.8],
    [-2.6, -4, 1.9, 1.5, 2],
  ]
    .map(([x, z, w, h, d]) => [x, 0.5, z, w, h, d])
    // and a few on top of the burnt-out logs
    .concat([[-3.4, 2.4, -1.8, 2.2, 1.2, 2], [1.6, 2.4, -2.4, 2, 1.2, 2], [-1, 4.4, -0.6, 2, 1.1, 2.2]])
    .map(([x, y, z, w, h, d]) => ({ origin: [x, y, z], size: [w, h, d], uv: faceUv(R.coal, [w, h, d]) }));
  // flames: level 1 small, 5 a great bonfire with its own extra logs
  const flame_1 = fire(1, 1.5);
  const flame_2 = fire(2, 1);
  const flame_3 = fire(3, 1, [flameCard(1, -4, 1, 2.5, 30), flameCard(1, 4, 1, -2, -30)]);
  const flame_4 = fire(4, 1, [
    log(0, 3.8, 0, 12, 2, 0, { region: R.char }),
    log(0, 3.8, 0, 12, 2, 90, { region: R.char }),
    flameCard(2, -4.5, 1, 3, 30),
    flameCard(2, 4.5, 1, -3, -30),
    flameCard(1, 3.5, 1, 4, 70),
  ]);
  // level 5: a log cabin of charred logs around a tall fire, with tongues on every side
  const cabin = [];
  for (let k = 0; k < 3; k++) {
    const y = 3 + k * 2;
    const off = 4.6 - k * 0.6;
    if (k % 2 === 0) cabin.push(log(0, y, -off, 13 - k, 2, 0, { region: R.char }), log(0, y, off, 13 - k, 2, 0, { region: R.char }));
    else cabin.push(log(-off, y, 0, 13 - k, 2, 90, { region: R.char }), log(off, y, 0, 13 - k, 2, 90, { region: R.char }));
  }
  const flame_5 = fire(5, 0.5, [
    ...cabin,
    flameCard(3, -5, 1, 4, 30),
    flameCard(3, 5, 1, -4, -30),
    flameCard(2, 5, 1, 4, 60),
    flameCard(2, -5, 1, -4, -60),
  ]);
  const bone = (name, cubes) => ({ name, parent: "root", pivot: [0, 0, 0], cubes });
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.ember_fire",
          texture_width: TEX_W,
          texture_height: TEX_H,
          visible_bounds_width: 3,
          visible_bounds_height: 3,
          visible_bounds_offset: [0, 1, 0],
        },
        bones: [
          { name: "root", pivot: [0, 0, 0] },
          bone("ring", ring),
          bone("logs", logs),
          bone("coals", coals),
          bone("flame_1", flame_1),
          bone("flame_2", flame_2),
          bone("flame_3", flame_3),
          bone("flame_4", flame_4),
          bone("flame_5", flame_5),
        ],
      },
    ],
  };
}
