// Shadow: colours and looks for art/make-textures.mjs, plus the black hole orb texture. Fields: see AGENTS.md in this folder.
// Black and deep violet. Dark things vanish on the dark inventory background, so icons get a light violet outline.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: light violet outline, deep purple, violet, lilac, near black
const COLOURS = ["#b48cff", "#3a1466", "#7a3fd6", "#d7a8ff", "#07030d"];
const BLACK = "#07030d";
// Black cloth, violet trim, lilac and white specks (a starry night).
const CAPE = { base: "#17101f", shade: "#100a17", lining: "#2a0f4a", trim: "#7a3fd6", hi: "#b48cff", hi2: "#f2e6ff", deep: "#3a1466" };

// ===== power icon: a tiny black hole, a black ball with a violet ring in front (like Saturn) =====
// Digits = colour index (1 deep purple, 2 violet, 3 lilac, 4 black); smallIcon adds the light violet outline,
// so the dark icon still shows on the dark inventory background.
const ICON = {
  outline: true,
  grid: [
    ".....1111.....",
    "....144441....",
    "...14444441...",
    "2..14344441..2",
    "32.14444441.23",
    ".322223322223.",
    "....144441....",
    ".....1111.....",
  ],
};

// ===== black hole orb (packs/RP/entity/shadow_orb.entity.json uses textures/items/shadow_orb) =====
// A black ball with a violet rim and a lilac glint, 16x16.
function orbTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d > 5.6) continue;
      img.set(x, y, d > 4.8 ? COLOURS[0] : d > 3.9 ? COLOURS[2] : d > 3.0 ? COLOURS[1] : BLACK);
    }
  for (const [x, y] of [[5, 5], [6, 5], [5, 6]]) img.set(x, y, COLOURS[3]);
  return img;
}

// ===== Shadow Scythe icon (16x16): a reaper's scythe held diagonally like vanilla tools (butt bottom-left, top top-right) =====
// A near-black staff with purple wraps, a dark collar at the top, and one big curved blade sweeping left across the top and
// hooking down at the tip: dark spine on the outer curve, dark steel, a glowing purple edge along the inner curve. Two
// lilac wisps of shadow drift off the blade. No outline in the grid: SCYTHE_OUTLINE is drawn round the shape.
// B spine, M steel, m steel shade, E glow edge, G bright edge; staff: L lit, S shade, A purple wrap; K collar; w wisp
const SCYTHE = [
  ".........w......",
  "......BBBBBBB...",
  "....BBMMMMMMMKK.",
  "...BMMmmmmmmmKK.",
  "..BMmGEEEEEEELS.",
  ".BMEG.......LA..",
  ".BEG.......LS...",
  ".EG.......AS....",
  ".G...w...LS.....",
  "...w....LA......",
  ".......LS.......",
  "......AS........",
  ".....LS.........",
  "....LA..........",
  "...LS...........",
  "..KS............",
];
const SCYTHE_COLOURS = {
  B: "#120e18", M: "#4a4658", m: "#34303f", E: "#a24cff", G: "#e2b8ff",
  L: "#3b2e4c", S: "#1c1426", A: "#8a3fe0", K: "#5a4a6a", w: "#b48cff",
};
const SCYTHE_OUTLINE = "#8a5ad8";
function scytheIcon() {
  const img = new Img(16, 16);
  const filled = (x, y) => y >= 0 && y < 16 && x >= 0 && x < 16 && SCYTHE[y][x] !== ".";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (filled(x, y)) img.set(x, y, SCYTHE_COLOURS[SCYTHE[y][x]]);
      else if (SCYTHE[y][x] === "." && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) {
        // wisps float free: no outline round them
        const n = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => filled(a, b) && SCYTHE[b][a] !== "w");
        if (n.length) img.set(x, y, SCYTHE_OUTLINE);
      }
    }
  return img;
}

// ===== Shadow Scythe held model (packs/RP/attachables/shadow_scythe.json): the scythe in 3D, in the hand =====
// Same frame as the Wind Glaive (art/elements/wind.mjs) and vanilla geometry.trident: bone "weapon", pivot 0, 24, 0, staff
// along +y, hand round y 2..10; the cubes sit on the child bone "turn" so the third-person hold turns the blade away from
// the player. Butt point y -8, collar top y 31, blade tip x 19: the staff alone is 39 px (about 2.4 blocks), the blade 19 px.
// Round parts: [part, bottom y, height, thickness (x = z), paint].
const SCYTHE_ROUND = [
  ["butt_tip", -8, 1, 0.5, "metal"],
  ["butt_cap", -7, 2, 1.5, "metal"],
  ["staff", -5, 31, 1, "staff"],
  ["grip", 2, 8, 1.5, "wrap"],
  ["band", 15, 2, 1.5, "wrap"],
  ["collar", 25, 4, 2, "metal"],
  ["collar_top", 29, 2, 1.5, "metal"],
];
// The blade: flat (0.5 thick), one 1 px column per x going out from the staff: [x, bottom y, top y]. The spine (top) arches,
// the edge (bottom) curves in, and the tip hooks down toward the hand. Painted per pixel: dark spine, steel, glowing edge.
const SCYTHE_BLADE = [
  [1, 26, 31],
  [2, 26, 32],
  [3, 27, 32],
  [4, 27, 33],
  [5, 27, 33],
  [6, 28, 33],
  [7, 28, 33],
  [8, 28, 33],
  [9, 28, 33],
  [10, 28, 33],
  [11, 27, 32],
  [12, 27, 32],
  [13, 26, 31],
  [14, 25, 30],
  [15, 24, 29],
  [16, 23, 27],
  [17, 22, 25],
  [18, 21, 23],
  [19, 20, 21],
];
const SCYTHE_BLADE_THICK = 0.5;
// Wisps of shadow drifting off the blade and the collar, flat (0.2 thick): [x, bottom y, width, height].
const SCYTHE_WISPS = [
  [4, 34.5, 1, 1],
  [8, 35, 1, 2],
  [13, 33, 1, 1],
  [17, 28, 1, 1],
  [-2.5, 27, 1, 2],
  [-3.5, 24, 1, 1],
];
const SCYTHE_SHADES = {
  // [north, east, south, west] sides, [up, down]
  metal: [["#5a4a6a", "#4a3d58", "#3a2f46", "#2a2234"], ["#6a5a7a", "#2a2234"]],
  staff: [["#3b2e4c", "#2e2440", "#241c32", "#1c1426"], ["#4a3a5c", "#1c1426"]],
  wrap: [["#8a3fe0", "#7432c4", "#5e28a0", "#4a1f80"], ["#a24cff", "#4a1f80"]],
  blade: [["#4a4658", "#12101a", "#4a4658", "#c77dff"], ["#12101a", "#c77dff"]],
  wisp: [["#b48cff", "#9b6ae0", "#b48cff", "#9b6ae0"], ["#d7a8ff", "#7a3fd6"]],
};
const WRAP = ["#8a3fe0", "#5e28a0"]; // purple wraps on the staff: lit, shaded
const SCYTHE_TEX_W = 64, SCYTHE_TEX_H = 64;
function scytheCubes() {
  return [
    ...SCYTHE_ROUND.map(([name, y, h, s, paint]) => ({ name, origin: [-s / 2, y, -s / 2], size: [s, h, s], paint })),
    ...SCYTHE_WISPS.map(([x, y, w, h], i) => ({ name: `wisp_${i}`, origin: [x, y, -0.1], size: [w, h, 0.2], paint: "wisp" })),
    ...SCYTHE_BLADE.map(([x, y0, y1]) => ({ name: `blade_${x}`, origin: [x - 1, y0, -SCYTHE_BLADE_THICK / 2], size: [1, y1 - y0, SCYTHE_BLADE_THICK], paint: "blade" })),
  ];
}
// Every cube's six faces on the texture: four side strips side by side, then the top and bottom squares (as the glaive).
function scytheLayout() {
  let u = 0, v = 0, rowH = 0;
  return scytheCubes().map((cube) => {
    const [sx, h, sz] = cube.size;
    const wx = Math.max(1, Math.round(sx)), wz = Math.max(1, Math.round(sz)), hh = Math.max(1, Math.round(h));
    const width = 2 * (wx + wz) + wx * 2;
    if (u + width > SCYTHE_TEX_W) (u = 0), (v += rowH), (rowH = 0);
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
    if (v + Math.max(hh, wz) > SCYTHE_TEX_H) throw new Error("scythe model texture too small");
    return { cube, faces };
  });
}
function scytheGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_shadow_scythe", texture_width: SCYTHE_TEX_W, texture_height: SCYTHE_TEX_H },
        bones: [
          { name: "weapon", binding: "q.item_slot_to_bone_name(c.item_slot)", pivot: [0, 24, 0] },
          {
            // Child bone on the staff's axis (x 0, z 0): the third-person hold turns it 180 degrees round the staff so the
            // blade faces away from the player (animation.elem_weapon.hold_long.third_person_turned).
            name: "turn",
            parent: "weapon",
            pivot: [0, 24, 0],
            cubes: scytheLayout().map(({ cube, faces }) => ({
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
// Paint: the staff gets purple wrap rings now and then, the grip and band dense wraps; each blade column's front and back go
// (from the top) dark spine -> steel -> darker steel -> glowing purple -> bright lilac edge at the bottom.
function scytheTexture() {
  const img = new Img(SCYTHE_TEX_W, SCYTHE_TEX_H);
  scytheLayout().forEach(({ cube, faces }) => {
    const [sides, [up, down]] = SCYTHE_SHADES[cube.paint];
    ["north", "east", "south", "west", "up", "down"].forEach((f, k) => {
      const [u, v, w, h] = faces[f];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let c = k < 4 ? sides[k] : k === 4 ? up : down;
          if (k < 4 && cube.paint === "staff" && (y + k) % 7 === 0) c = WRAP[k < 2 ? 0 : 1];
          else if (k < 4 && cube.paint === "wrap" && (y + k) % 3 === 0) c = "#3a1466";
          else if (cube.paint === "blade" && (k === 0 || k === 2)) {
            const fromBottom = h - 1 - y;
            c = fromBottom === 0 ? "#e2b8ff" : fromBottom === 1 && h > 2 ? "#a24cff" : y === 0 ? "#12101a" : fromBottom === 2 ? "#34303f" : "#4a4658";
            if (h <= 2) c = y === 0 && h === 2 ? "#a24cff" : "#e2b8ff";
            if (c === "#4a4658" && speck(u + x, v + y, 9) % 7 === 0) c = "#5c586c";
          }
          img.set(u + x, v + y, c);
        }
    });
  });
  return img;
}
// For checking the art: the texture and a flat front view of the model (north faces), for any scale.
export function scythePreview(scale = 8) {
  const tex = scytheTexture();
  const layout = scytheLayout();
  const X0 = -6, X1 = 21, Y0 = -9, Y1 = 38;
  const view = new Img((X1 - X0) * scale, (Y1 - Y0) * scale);
  const order = [...layout].sort((a, b) => a.cube.size[2] - b.cube.size[2]); // thicker in front
  for (const { cube, faces } of order) {
    const [u, v, w, h] = faces.north;
    const [ox, oy] = cube.origin;
    const [sx, sy] = cube.size;
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        // Row 0 of a side face is its top (Bedrock per-face UV), so the view reads the texture top-down.
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor((py / (sy * scale)) * h)));
        view.set(Math.round((ox - X0) * scale + px), Math.round((Y1 - oy - sy) * scale + py), c);
      }
  }
  const big = new Img(tex.w * scale, tex.h * scale);
  big.blit(tex, 0, 0, scale);
  return { texture: big, front: view, icon: scytheIcon() };
}

export default {
  id: "shadow",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:shadow_scythe ("<id>_<weapon>"), icon textures/items/shadow_scythe.png.
  weapon: "scythe",
  weaponIcon: scytheIcon,
  cape: CAPE,
  // a violet swirl (a little galaxy) in the middle, star specks, a dark violet hem with a violet line
  capePattern(x, y, c) {
    if (y === 15) return c.deep;
    if (y === 14) return c.trim;
    // swirl: two spiral arms around (4.5, 6.5)
    const dx = x - 4.5, dy = (y - 6.5) * 1.1;
    const r = Math.hypot(dx, dy);
    if (r < 1) return c.hi2;
    if (r < 1.6) return c.hi;
    if (r < 5.2) {
      const a = Math.atan2(dy, dx);
      const arm = (((a - r * 0.75) % Math.PI) + Math.PI) % Math.PI;
      if (arm < 0.85) return r < 2.8 ? c.hi : c.trim;
      if (arm < 1.3) return c.deep;
    }
    // star specks
    for (const [sx, sy, col] of [[1, 1, "hi2"], [8, 2, "hi"], [0, 10, "hi"], [9, 11, "hi2"], [3, 12, "trim"], [7, 0, "trim"]]) if (x === sx && y === sy) return c[col];
    return null;
  },
  capeIcon: { outline: "#8a5ad8", badge: COLOURS[3], hem: [COLOURS[2], COLOURS[3]] },
  // a crescent moon
  emblem: ["........", "...333..", "..33....", "..32....", "..322...", "...2222.", "........"],
  eyes: ["#8a2be2", "#d7a8ff"],
  // Extra files only this element has: the black hole orb's texture, the Shadow Scythe's held model (attachable elem:shadow_scythe).
  extras() {
    savePng(orbTexture(), path.join(RP, "textures", "items", "shadow_orb.png"));
    savePng(scytheTexture(), path.join(RP, "textures", "models", "elem_shadow_scythe.png"));
    saveJson(scytheGeometry(), path.join(RP, "models", "entity", "elem_shadow_scythe.geo.json"));
  },
};
