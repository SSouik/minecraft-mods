// Light: colours and looks for art/make-textures.mjs, plus the invisible light spot block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: sunlight, gold to white
const COLOURS = ["#7a5200", "#e8a800", "#ffd84a", "#fff3a8", "#ffffff"];
// Power icon: a little sun with rays.
const ICON = {
  outline: true,
  grid: [
    "....2....",
    ".2..2..2.",
    "..2...2..",
    "...333...",
    "22.344.22",
    "...343...",
    "..2...2..",
    ".2..2..2.",
    "....2....",
  ],
};
// White cloth, gold trim, golden sunburst.
const CAPE = { base: "#f4f1e6", shade: "#dcd6c2", lining: "#8a6a10", trim: "#e8a800", hi: "#ffd84a", hi2: "#fff3a8" };

// ===== light ball (packs/RP/entity/light_ball.entity.json uses textures/items/light_ball) =====
// A glowing ball of light, 16x16: white core, pale yellow, yellow, a gold rim and a glint.
export function lightBallTexture() {
  const img = new Img(16, 16);
  const ring = [COLOURS[4], COLOURS[4], COLOURS[3], COLOURS[3], COLOURS[2], COLOURS[2], COLOURS[1]];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d <= 5.6) img.set(x, y, ring[Math.min(6, Math.floor(d))]);
      else if (d <= 6.4) img.set(x, y, COLOURS[0]);
    }
  // glints
  for (const [x, y] of [[5, 4], [4, 5]]) img.set(x, y, COLOURS[4]);
  return img;
}

// ===== Sun Lance (elem:light_lance), Light's weapon =====
// Icon (16x16): a long spear on the full diagonal like vanilla tools (butt bottom-left, tip top-right): a bright gold
// shaft with white grip bands, a gold sun disc with eight rays where the head meets the shaft, a glowing white and
// pale-yellow leaf-shaped spearhead. Drawn from shapes along the diagonal, then outlined.
const LANCE_PAL = {
  o: "#5a3a00", // outline
  W: "#ffffff",
  P: "#fff3a8", // pale yellow
  Y: "#ffd84a", // yellow
  G: "#e8a800", // gold
  D: "#a86e00", // dark gold
  O: "#ff9a1a", // ray tips (warm orange-gold)
};
// Along the diagonal (0 = butt corner, about 22.6 = tip corner): where each part sits.
const LANCE_ICON = { butt: 1.6, bands: [[3.6, 4.8], [6.2, 7.4]], sun: [8, 7], sunR: 1.7, rayR: 3.4, headFrom: 15.4, headTip: 21.8, headW: 1.6, shaftW: 0.62 };
function lanceIcon() {
  const L = LANCE_ICON;
  const S2 = Math.SQRT2;
  const kind = (x, y) => {
    if (x < 0 || y < 0 || x >= 16 || y >= 16) return null;
    const X = x + 0.5, Y = 16 - (y + 0.5);
    const along = (X + Y) / S2, perp = (X - Y) / S2; // perp > 0: lower-right (shaded) side
    // sun disc + rays, centred on the axis at (sun x, sun y) in icon space
    const [sx, sy] = L.sun;
    const dx = x + 0.5 - (sx + 0.5), dy = y + 0.5 - (sy + 0.5);
    const r = Math.hypot(dx, dy);
    if (r <= L.sunR) return r <= 0.8 ? "core" : dx + dy > 1 ? "discshade" : "disc";
    const a = Math.atan2(dy, dx);
    if (r <= L.rayR && Math.abs(Math.sin(a * 4)) < 0.38) return r > L.rayR - 1 ? "raytip" : "ray";
    // spearhead: leaf shape, widest a third of the way up
    if (along >= L.headFrom && along <= L.headTip) {
      const t = (along - L.headFrom) / (L.headTip - L.headFrom);
      const w = L.headW * (t < 0.3 ? 0.75 + (0.25 * t) / 0.3 : 1 - (t - 0.3) / 0.7) + 0.2;
      if (Math.abs(perp) <= w) return perp > 0.45 ? "headshade" : perp < -0.2 ? "headlit" : "headmid";
    }
    // shaft (and pointed butt)
    if (along >= 0.4 && along < L.headFrom && Math.abs(perp) <= L.shaftW) {
      if (along < L.butt) return "butt";
      if (L.bands.some(([a0, a1]) => along >= a0 && along < a1)) return perp > 0 ? "bandshade" : "band";
      return perp > 0 ? "shaftshade" : "shaft";
    }
    return null;
  };
  const COL = { core: "W", disc: "P", discshade: "Y", ray: "G", raytip: "O", headlit: "W", headmid: "P", headshade: "Y", butt: "G", band: "W", bandshade: "P", shaft: "Y", shaftshade: "G" };
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const k = kind(x, y);
      if (k) img.set(x, y, LANCE_PAL[COL[k]]);
      else if (kind(x - 1, y) || kind(x + 1, y) || kind(x, y - 1) || kind(x, y + 1)) img.set(x, y, LANCE_PAL.o);
    }
  return img;
}

// ===== Sun Lance held model (packs/RP/attachables/light_lance.json): the lance in 3D, in the hand =====
// Same frame as the Icicle Spear (art/elements/ice.mjs) and vanilla geometry.trident: one bone "weapon", pivot 0, 24, 0,
// shaft along +y, head at the top, the hand round the banded grip y 2..10; it shares animations/elem_weapon.animation.json.
// Symmetric (round shaft, sun disc in two crossed planes), so no "turn" bone. Butt point y -7, head tip y 36: 43 px,
// about 2.7 blocks (the Icicle Spear: 39 px, the Wind Glaive: 43).
// Round parts: [part, bottom y, height, thickness (x = z), shade].
const LANCE_ROUND = [
  ["butt_tip", -7, 1, 0.5, "gold"],
  ["butt", -6, 1, 1, "gold"],
  ["butt_cap", -5, 1.5, 1.5, "gold"],
  ["shaft", -3.5, 24, 1, "shaft"],
  ["grip", 2, 8, 1.5, "grip"],
  ["collar", 16, 1, 1.5, "gold"],
  ["head_0", 24, 2, 1.5, "head0"],
  ["head_1", 26, 2, 2.5, "head1"],
  ["head_2", 28, 2, 2.5, "head1"],
  ["head_3", 30, 2, 2, "head2"],
  ["head_4", 32, 2, 1.5, "head3"],
  ["head_5", 34, 1, 1, "head3"],
  ["head_6", 35, 1, 0.5, "white"],
];
// The sun disc: a 13x13 pixel sprite centred on the shaft at y 21.5, drawn twice as flat (0.5 thick) plates in two crossed
// planes so it reads from every side. W white core, P pale, Y yellow, G gold, D dark gold rim, O ray tips, . empty.
const SUN_N = 13;
const SUN_CY = 21.5; // centre height of the disc
function sunSprite() {
  // generated: a disc radius 3.6 with a dark rim, eight rays out to 6.4
  const rows = [];
  for (let j = 0; j < SUN_N; j++) {
    let row = "";
    for (let i = 0; i < SUN_N; i++) {
      const dx = i - 6, dy = j - 6;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      let ch = ".";
      if (r <= 1.2) ch = "W";
      else if (r <= 2.3) ch = "P";
      else if (r <= 3.2) ch = dx + dy > 0 ? "G" : "Y";
      else if (r <= 3.9) ch = "D";
      else if (r <= 6.4 && Math.abs(Math.sin(a * 4)) < (r > 5.3 ? 0.2 : 0.42)) ch = r > 5.4 ? "O" : "G";
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}
const LANCE_COL = { W: "#ffffff", P: "#fff3a8", Y: "#ffd84a", G: "#e8a800", D: "#a86e00", O: "#ff9a1a" };
// Per face: [north, east, south, west] = lit, pale, mid, shadow; [up, down].
const LANCE_SHADES = {
  white: [["#ffffff", "#fffbe0", "#fff3a8", "#ffe680"], ["#ffffff", "#fff3a8"]],
  gold: [["#ffd84a", "#f0bc20", "#e8a800", "#a86e00"], ["#fff3a8", "#a86e00"]],
  shaft: [["#ffd84a", "#f4c430", "#e8a800", "#b88000"], ["#fff3a8", "#b88000"]],
  grip: [["#ffffff", "#fffbe0", "#fff3a8", "#f0dc90"], ["#ffffff", "#e8a800"]],
  head0: [["#fff3a8", "#ffe680", "#ffd84a", "#e8a800"], ["#fffbe0", "#e8a800"]],
  head1: [["#ffffff", "#fffbe0", "#fff3a8", "#ffd84a"], ["#ffffff", "#ffd84a"]],
  head2: [["#ffffff", "#ffffff", "#fffbe0", "#fff3a8"], ["#ffffff", "#fff3a8"]],
  head3: [["#ffffff", "#ffffff", "#ffffff", "#fffbe0"], ["#ffffff", "#fffbe0"]],
};
const LANCE_TEX_W = 128, LANCE_TEX_H = 64;
// Every cube: { name, origin, size, paint(face, x, y, w, h) -> colour }.
function lanceCubes() {
  const cubes = LANCE_ROUND.map(([name, y, h, s, shade]) => {
    const [sides, [up, down]] = LANCE_SHADES[shade];
    const faceIx = { north: 0, east: 1, south: 2, west: 3 };
    return {
      name,
      origin: [-s / 2, y, -s / 2],
      size: [s, h, s],
      paint(face, x, yy, w, hh) {
        if (face === "up") return up;
        if (face === "down") return down;
        const k = faceIx[face];
        // grip: white bands with a gold stripe every third row
        if (shade === "grip" && yy % 3 === 2) return k < 2 ? "#e8a800" : "#a86e00";
        // shaft: a few bright glints
        if (shade === "shaft" && speck(x, yy, 21 + k) % 11 === 0) return "#fff3a8";
        // head: shimmering glints
        if (shade.startsWith("head") && speck(x, yy, 5 + k) % 6 === 0) return "#ffffff";
        return sides[k];
      },
    };
  });
  // The sun disc: one flat plate per run of pixels in each sprite row, in the x-y plane and in the z-y plane.
  const sprite = sunSprite();
  const T = 0.5;
  sprite.forEach((row, j) => {
    const y = SUN_CY + 6.5 - (j + 1); // row 0 at the top
    for (let i = 0; i < SUN_N; ) {
      if (row[i] === ".") {
        i++;
        continue;
      }
      let n = 0;
      while (i + n < SUN_N && row[i + n] !== ".") n++;
      const run = row.slice(i, i + n);
      const x0 = i - 6.5;
      const pixel = (u, w) => LANCE_COL[run[Math.min(n - 1, Math.floor((u / w) * n))]];
      const paint = (along) => (face, u, v, w) => {
        if (face === along[0]) return pixel(u, w); // front
        if (face === along[1]) return pixel(w - 1 - u, w); // back (mirrored)
        if (face === "up" || face === "down") return pixel(u, w);
        // ends of the run: the disc's own colour at the shaft, so the crossed plate's edge doesn't show as a stripe
        return LANCE_COL[row[6] !== "." ? row[6] : face === along[2] ? run[0] : run[n - 1]];
      };
      cubes.push({ name: `sun_x_${j}_${i}`, origin: [x0, y, -T / 2], size: [n, 1, T], paint: paint(["north", "south", "west"]) });
      cubes.push({ name: `sun_z_${j}_${i}`, origin: [-T / 2, y, x0], size: [T, 1, n], paint: paint(["east", "west", "north"]) });
      i += n;
    }
  });
  return cubes;
}
// Lays every cube's six faces out on the texture: four side strips side by side, then the top and bottom.
function lanceLayout() {
  let u = 0, v = 0, rowH = 0;
  return lanceCubes().map((cube) => {
    const [sx, h, sz] = cube.size;
    const wx = Math.max(1, Math.round(sx)), wz = Math.max(1, Math.round(sz)), hh = Math.max(1, Math.round(h));
    const width = 2 * (wx + wz) + wx * 2;
    if (u + width > LANCE_TEX_W) (u = 0), (v += rowH), (rowH = 0);
    const faces = {
      north: [u, v, wx, hh],
      east: [u + wx, v, wz, hh],
      south: [u + wx + wz, v, wx, hh],
      west: [u + 2 * wx + wz, v, wz, hh],
      up: [u + 2 * (wx + wz), v, wx, wz],
      down: [u + 2 * (wx + wz) + wx, v, wx, wz],
    };
    u += width;
    rowH = Math.max(rowH, hh, wz);
    if (v + Math.max(hh, wz) > LANCE_TEX_H) throw new Error("lance model texture too small");
    return { cube, faces };
  });
}
function lanceGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_light_lance", texture_width: LANCE_TEX_W, texture_height: LANCE_TEX_H },
        bones: [
          {
            name: "weapon",
            binding: "q.item_slot_to_bone_name(c.item_slot)",
            pivot: [0, 24, 0],
            cubes: lanceLayout().map(({ cube, faces }) => ({
              origin: cube.origin,
              size: cube.size,
              uv: Object.fromEntries(Object.entries(faces).map(([f, [u, v, w, h]]) => [f, { uv: [u, v], uv_size: [w, h] }])),
            })),
          },
        ],
      },
    ],
  };
}
function lanceTexture() {
  const img = new Img(LANCE_TEX_W, LANCE_TEX_H);
  for (const { cube, faces } of lanceLayout())
    for (const [f, [u, v, w, h]] of Object.entries(faces))
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.set(u + x, v + y, cube.paint(f, x, y, w, h));
  return img;
}
// For checking the art: a flat front view of the model (north faces, nearer cubes drawn last), for any scale.
export function lanceModelPreview(scale = 8) {
  const tex = lanceTexture();
  const view = new Img(16 * scale, 46 * scale);
  const layout = lanceLayout().sort((a, b) => b.cube.origin[2] - a.cube.origin[2]);
  for (const { cube, faces } of layout) {
    const [u, v, w, h] = faces.north;
    const [ox, oy] = cube.origin;
    const [sx, sy] = cube.size;
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor(((sy * scale - 1 - py) / (sy * scale)) * h)));
        view.set(Math.round((ox + 8) * scale + px), Math.round((37 - oy - sy) * scale + py), c);
      }
  }
  return { texture: tex, front: view };
}

// ===== light spot block (Light Power, rule "blockeffects", always on) =====
// Invisible: a fully transparent texture (render_method "alpha_test" drops transparent pixels) on one tiny face.
// The block only gives light; a faint mote particle shows where it is.
function lightSpotGeometry() {
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_light_spot",
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 1,
          visible_bounds_height: 1,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: "spot",
            pivot: [0, 0, 0],
            cubes: [{ origin: [-0.5, 7.5, -0.5], size: [1, 1, 1], uv: { up: { uv: [0, 0], uv_size: [1, 1] } } }],
          },
        ],
      },
    ],
  };
}

export default {
  id: "light",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:light_lance ("<id>_<weapon>"), the Sun Lance; icon textures/items/light_lance.png.
  weapon: "lance",
  weaponIcon: lanceIcon,
  cape: CAPE,
  // a golden sun with rays in the middle, gold hem with a light band
  capePattern(x, y, c) {
    if (y >= 14) return y === 15 ? c.trim : c.hi;
    if (y === 0) return c.trim;
    const cx = 4.5, cy = 6.5;
    const d = Math.hypot(x - cx, y - cy);
    if (d <= 1.2) return c.hi2;
    if (d <= 2.2) return c.hi;
    // eight rays
    const a = Math.atan2(y - cy, x - cx);
    const ray = Math.abs(Math.sin(a * 4)) < 0.3;
    if (ray && d > 2.6 && d <= 4.6) return d > 3.8 ? c.hi : c.trim;
    if ((x === 1 && y === 11) || (x === 8 && y === 2) || (x === 8 && y === 12)) return c.hi2; // sparkles
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[2], hem: [COLOURS[1], COLOURS[3]] },
  emblem: ["...2....", ".2.2.2..", "..333...", "223432..", "..333...", ".2.2.2..", "...2...."],
  eyes: ["#ffd84a", "#ffffff"],
  // Extra files only this element has: the light ball texture, the light spot block's (invisible) texture and model, the Sun Lance's held model.
  extras() {
    savePng(lightBallTexture(), path.join(RP, "textures", "items", "light_ball.png"));
    savePng(lanceTexture(), path.join(RP, "textures", "models", "elem_light_lance.png"));
    saveJson(lanceGeometry(), path.join(RP, "models", "entity", "elem_light_lance.geo.json"));
    savePng(new Img(16, 16), path.join(RP, "textures", "blocks", "light_spot.png"));
    saveJson(lightSpotGeometry(), path.join(RP, "models", "blocks", "light_spot.geo.json"));
  },
};
