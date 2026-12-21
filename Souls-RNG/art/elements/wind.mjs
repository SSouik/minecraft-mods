// Wind: colours and looks for art/make-textures.mjs, plus the Wind Glaive's icon and held model. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#4d6270", "#9fb6c4", "#cfe0ea", "#eef7fb", "#ffffff"];
// Power icon: a little whirlwind.
const ICON = {
  outline: true,
  grid: [
    "234444432",
    ".1111111.",
    "..23432..",
    "...111...",
    "....43...",
    "....21...",
    "...32....",
    "...2.....",
  ],
};
// Weapon icon (16x16): the Wind Glaive, a long staff held diagonally like vanilla tools (butt bottom-left, blade top-right).
// A slim pale silver-white staff with wind-blue spiral wraps, a grey collar, one curved crescent blade (pale steel, a white
// edge along the outer curve, a cyan glow line just inside it, a darker spine, its tip curling up), and two little ribbons
// (pale cyan and white) fluttering from below the collar. No outline in the grid: GLAIVE_OUTLINE is drawn round the shape.
// W white edge, Y cyan glow, C pale steel, M steel, B dark spine, K collar; staff: L light, S shade, A wrap; R cyan ribbon, r white ribbon
const GLAIVE = [
  "..........WW....",
  "..........CYW...",
  "..........MCYW..",
  "..........BMCYW.",
  "..........BMCYW.",
  ".........BMMCYW.",
  ".........BMCYW..",
  "........KKBYW...",
  ".......KK..W....",
  "......LSRR......",
  ".....LA.r.R.....",
  "....LS..r..R....",
  "...AS....r......",
  "..LS............",
  ".LA.............",
  "KS..............",
];
const GLAIVE_COLOURS = {
  W: "#ffffff", Y: "#5fe0f0", C: "#e3ebf0", M: "#c3d0d8", B: "#8fa3b0", K: "#7f98a8",
  L: "#eef4f7", S: "#b4c4ce", A: "#5fb8d8", R: "#a8ecf6", r: "#ffffff",
};
const GLAIVE_OUTLINE = "#3f5563";
function glaiveIcon() {
  const img = new Img(16, 16);
  const filled = (x, y) => y >= 0 && y < 16 && x >= 0 && x < 16 && GLAIVE[y][x] !== ".";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (filled(x, y)) img.set(x, y, GLAIVE_COLOURS[GLAIVE[y][x]]);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) img.set(x, y, GLAIVE_OUTLINE);
    }
  return img;
}

// ===== Wind Glaive held model (packs/RP/attachables/wind_glaive.json): the glaive in 3D, in the hand =====
// Same frame as the Icicle Spear (art/elements/ice.mjs) and vanilla geometry.trident: one bone "weapon", pivot 0, 24, 0,
// staff along +y, blade at the top, the hand round y 2..10; it shares animations/elem_weapon.animation.json.
// Butt point y -7, blade tip y 36: 43 px, about 2.7 blocks (the Icicle Spear: 39 px).
// Round parts: [part, bottom y, height, thickness (x = z), paint].
const GLAIVE_ROUND = [
  ["butt_tip", -7, 1, 0.5, "collar"],
  ["butt_cap", -6, 2, 1.5, "collar"],
  ["staff", -4, 26, 1, "staff"],
  ["grip", 2, 8, 1.5, "wrap"],
  ["tie", 20, 1, 1.5, "wrap"],
  ["collar", 21, 2, 2, "collar"],
  ["collar_top", 23, 1, 1.5, "collar"],
];
// The crescent blade: flat (0.5 thick), one 1 px row per y: [y, left x, right x]. The spine (left) leans back at the top, the
// edge (right) bulges out; the lower horn hangs beside the collar. Painted per pixel: white edge, cyan glow, steel, dark spine.
const GLAIVE_BLADE = [
  [21, 2, 3],
  [22, 1, 4],
  [23, 0, 4],
  [24, -1, 5],
  [25, -1, 5],
  [26, -1, 6],
  [27, -1, 6],
  [28, -1, 6],
  [29, -1, 5],
  [30, -2, 5],
  [31, -2, 4],
  [32, -2, 3],
  [33, -3, 2],
  [34, -3, 1],
  [35, -4, -1],
];
const GLAIVE_BLADE_THICK = 0.5;
// Two ribbons tied under the collar, flat (0.2 thick), fluttering out to the sides: [x, bottom y, width, height, paint].
const GLAIVE_RIBBONS = [
  [0.5, 18, 1, 3, "ribbon"],
  [1.2, 16, 1, 2, "ribbon"],
  [2, 14, 1, 2, "ribbon"],
  [-1.5, 17, 1, 3, "ribbon2"],
  [-2.2, 15, 1, 2, "ribbon2"],
];
const GLAIVE_SHADES = {
  // [north, east, south, west] sides, [up, down]
  collar: [["#c3d0d8", "#9fb6c4", "#7f98a8", "#5f7684"], ["#e3ebf0", "#5f7684"]],
  staff: [["#f4f8fa", "#dfe8ed", "#c7d4dc", "#aebfca"], ["#ffffff", "#aebfca"]],
  wrap: [["#eef4f7", "#d6e2e8", "#c3d0d8", "#aebfca"], ["#ffffff", "#9fb6c4"]],
  ribbon: [["#a8ecf6", "#8fe0f0", "#a8ecf6", "#8fe0f0"], ["#c8f6fc", "#7fd4e8"]],
  ribbon2: [["#ffffff", "#e8f4f8", "#ffffff", "#e8f4f8"], ["#ffffff", "#d6e6ee"]],
  blade: [["#e3ebf0", "#ffffff", "#e3ebf0", "#8fa3b0"], ["#ffffff", "#8fa3b0"]],
};
const WRAP = ["#5fb8d8", "#4a9ac0"]; // spiral wraps: lit, shaded
const GLAIVE_TEX_W = 64, GLAIVE_TEX_H = 64;
function glaiveCubes() {
  return [
    ...GLAIVE_ROUND.map(([name, y, h, s, paint]) => ({ name, origin: [-s / 2, y, -s / 2], size: [s, h, s], paint })),
    ...GLAIVE_RIBBONS.map(([x, y, w, h, paint], i) => ({ name: `ribbon_${i}`, origin: [x, y, -0.1], size: [w, h, 0.2], paint })),
    ...GLAIVE_BLADE.map(([y, x0, x1]) => ({ name: `blade_${y}`, origin: [x0, y, -GLAIVE_BLADE_THICK / 2], size: [x1 - x0, 1, GLAIVE_BLADE_THICK], paint: "blade" })),
  ];
}
// Every cube's six faces on the texture: four side strips side by side, then the top and bottom squares (as the spear).
function glaiveLayout() {
  let u = 0, v = 0, rowH = 0;
  return glaiveCubes().map((cube) => {
    const [sx, h, sz] = cube.size;
    const wx = Math.max(1, Math.round(sx)), wz = Math.max(1, Math.round(sz)), hh = Math.max(1, Math.round(h));
    const width = 2 * (wx + wz) + wx * 2;
    if (u + width > GLAIVE_TEX_W) (u = 0), (v += rowH), (rowH = 0);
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
    if (v + Math.max(hh, wz) > GLAIVE_TEX_H) throw new Error("glaive model texture too small");
    return { cube, faces };
  });
}
function glaiveGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_wind_glaive", texture_width: GLAIVE_TEX_W, texture_height: GLAIVE_TEX_H },
        bones: [
          { name: "weapon", binding: "q.item_slot_to_bone_name(c.item_slot)", pivot: [0, 24, 0] },
          {
            // Child bone on the shaft's axis (x 0, z 0): the third-person hold turns it 180 degrees round the shaft so the
            // blade faces away from the player (animation.elem_weapon.hold_long.third_person_turned).
            name: "turn",
            parent: "weapon",
            pivot: [0, 24, 0],
            cubes: glaiveLayout().map(({ cube, faces }) => ({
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
// Paint: the staff and grip get cyan spiral wraps (a stripe that steps one row per face, so it winds round); the blade's
// front and back go dark spine -> steel -> pale -> cyan glow -> white edge from left to right; the ribbons a soft stripe.
function glaiveTexture() {
  const img = new Img(GLAIVE_TEX_W, GLAIVE_TEX_H);
  glaiveLayout().forEach(({ cube, faces }, i) => {
    const [sides, [up, down]] = GLAIVE_SHADES[cube.paint];
    ["north", "east", "south", "west", "up", "down"].forEach((f, k) => {
      const [u, v, w, h] = faces[f];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let c = k < 4 ? sides[k] : k === 4 ? up : down;
          const fromTop = y; // row 0 = top of the face
          if (k < 4 && (cube.paint === "staff" || cube.paint === "wrap")) {
            const period = cube.paint === "wrap" ? 3 : 5;
            if ((fromTop + k) % period === 0) c = WRAP[k < 2 ? 0 : 1];
          } else if (cube.paint === "blade" && (k === 0 || k === 2)) {
            // k 0 (north): +x is on the right of the face seen from the front; south is mirrored.
            const fromRight = k === 0 ? w - 1 - x : x;
            c = fromRight === 0 ? "#ffffff" : fromRight === 1 ? "#5fe0f0" : fromRight >= w - 1 ? "#8fa3b0" : fromRight === 2 ? "#e3ebf0" : "#c3d0d8";
            if (fromRight >= 2 && fromRight < w - 1 && speck(u + x, v + y, 5) % 11 === 0) c = "#eef4f7";
          } else if (cube.paint.startsWith("ribbon") && k < 4 && speck(u + x, v + y, 7) % 4 === 0) c = cube.paint === "ribbon" ? "#c8f6fc" : "#e8f4f8";
          img.set(u + x, v + y, c);
        }
    });
  });
  return img;
}
// For checking the art: the texture and a flat front view of the model (north faces), for any scale.
export function glaivePreview(scale = 8) {
  const tex = glaiveTexture();
  const layout = glaiveLayout();
  const X0 = -6, X1 = 8, Y0 = -8, Y1 = 37;
  const view = new Img((X1 - X0) * scale, (Y1 - Y0) * scale);
  const order = [...layout].sort((a, b) => a.cube.size[2] - b.cube.size[2]); // thicker in front
  for (const { cube, faces } of order) {
    const [u, v, w, h] = faces.north;
    const [ox, oy] = cube.origin;
    const [sx, sy] = cube.size;
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor(((sy * scale - 1 - py) / (sy * scale)) * h)));
        view.set(Math.round((ox - X0) * scale + px), Math.round((Y1 - oy - sy) * scale + py), c);
      }
  }
  const big = new Img(tex.w * scale, tex.h * scale);
  big.blit(tex, 0, 0, scale);
  return { texture: big, front: view, icon: glaiveIcon() };
}

const CAPE = { base: "#dfeaf0", shade: "#cfdde6", lining: "#4d6270", trim: "#9fb6c4", hi: "#7f98a8", hi2: "#ffffff" };

export default {
  id: "wind",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:wind_glaive ("<id>_<weapon>"), icon textures/items/wind_glaive.png.
  weapon: "glaive",
  weaponIcon: glaiveIcon,
  cape: CAPE,
  // three wavy gusts and a curl
  capePattern(x, y, c) {
    for (const [y0, phase, col] of [[3, 0, c.hi], [8, 2, c.hi], [12, 4, c.hi]]) {
      const wy = y0 + Math.round(Math.sin((x + phase) * 0.9) * 1.1);
      if (y === wy && x > 0 && x < 9) return col;
      if (y === wy - 1 && x > 0 && x < 9) return c.hi2; // white edge on top of each gust
    }
    // curl on the right of the middle gust
    if ((x === 8 && y >= 6 && y <= 7) || (x === 7 && y === 5) || (x === 6 && y === 6)) return c.hi;
    if (y === 15) return c.trim;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[1], hem: [COLOURS[1], COLOURS[4]] },
  emblem: ["........", ".3333...", "...2222.", "..33....", "...222..", "........", "........"],
  eyes: ["#5fd8e8", "#d8fbff"],
  // Extra files only Wind has: the Wind Glaive's held model (attachable elem:wind_glaive).
  extras() {
    savePng(glaiveTexture(), path.join(RP, "textures", "models", "elem_wind_glaive.png"));
    saveJson(glaiveGeometry(), path.join(RP, "models", "entity", "elem_wind_glaive.geo.json"));
  },
};
