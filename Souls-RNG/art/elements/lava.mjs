// Lava: colours and looks for art/make-textures.mjs, plus the magma pool block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, hex, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: black crust -> dark red -> molten orange -> yellow-white core.
const COLOURS = ["#140404", "#7a1606", "#ff4a00", "#ff9a1a", "#ffe08a"];
// Power icon: a glowing magma drop with a dark crust rim and a hot core.
const ICON = {
  outline: true,
  grid: [
    "....1....",
    "...121...",
    "...131...",
    "..12321..",
    ".1233321.",
    ".1234321.",
    "123444321",
    "123443321",
    ".1233321.",
    "..11211..",
  ],
};
// Cape: black / dark red crust with glowing orange cracks and a dripping lava hem. Extra colours: crack (deep orange-red under the bright cracks).
const CAPE = { base: "#2a0c08", shade: "#1e0806", lining: "#120404", trim: "#ff5a00", hi: "#ff9a1a", hi2: "#ffd36b", crack: "#c42a06" };

// Glowing cracks on the cape (10x16 seen from behind): [x, y] pixels of a few branching lines.
const CRACKS = new Set(
  [
    [1, 0], [2, 1], [2, 2], [3, 3], [4, 3], [5, 4], [5, 5], [6, 6], [7, 6], [8, 7], [9, 8],
    [3, 4], [2, 5], [1, 6], [1, 7], [0, 8],
    [6, 7], [5, 8], [5, 9], [4, 10], [4, 11], [3, 12],
    [8, 1], [7, 2], [7, 3], [8, 4],
    [7, 10], [8, 11], [8, 12],
  ].map(([x, y]) => `${x},${y}`),
);
// Bright spots where cracks meet (the hottest part).
const HOT = new Set([[5, 4], [3, 4], [6, 7], [7, 2]].map(([x, y]) => `${x},${y}`));
// How far up each column the lava hem drips (rows from the bottom).
const DRIP = [3, 2, 4, 2, 5, 3, 2, 4, 2, 3];

// ===== magma pool block (Lava Power, rule "blockeffects", always on) =====
// A glowing orange splat with dark crust flakes, 16x16, on the top face of a 1 px thin layer (geometry.elem_magma_pool).
// [r, g, b, alpha]: the block uses render_method "blend".
const POOL_EDGE = [150, 36, 8, 225];
const POOL_BODY = [255, 106, 0, 235];
const POOL_HOT = [255, 186, 60, 245];
const POOL_CORE = [255, 232, 150, 250];
const POOL_CRUST = [48, 14, 8, 240];
function magmaPoolTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      const a = Math.atan2(dy, dx);
      const edge = 6.8 + Math.sin(a * 4 + 0.5) * 0.7 + Math.cos(a * 3) * 0.4; // wobbly blob outline
      const d = Math.hypot(dx, dy);
      if (d > edge) {
        if (speck(x, y, 5) % 19 === 0 && d < 7.9) img.set(x, y, POOL_EDGE); // a few splashes around it
        continue;
      }
      let c = d > edge - 1 ? POOL_EDGE : d < 2.2 ? POOL_CORE : d < 4.2 ? POOL_HOT : POOL_BODY;
      // dark crust flakes floating on the lava (not in the hot middle)
      if (d > 2.5 && d < edge - 1 && speck(x, y, 9) % 7 === 0) c = POOL_CRUST;
      img.set(x, y, c);
    }
  return img;
}
// One cube, 16x16 and 1 px high; only the top face is drawn (faces left out of "uv" are not drawn).
function magmaPoolGeometry() {
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_magma_pool",
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 1,
          visible_bounds_height: 1,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: "pool",
            pivot: [0, 0, 0],
            cubes: [{ origin: [-8, 0, -8], size: [16, 1, 16], uv: { up: { uv: [0, 0], uv_size: [16, 16] } } }],
          },
        ],
      },
    ],
  };
}

// ===== Magma Greatsword (weapon icon, 16x16) =====
// A big broad two-handed sword of black volcanic rock on the full diagonal, pommel bottom-left, tip top-right:
// a basalt pommel with a glowing ember, a long wrapped grip, a wide dark basalt crossguard, then a broad blade of
// black rock with glowing orange / yellow cracks through it and a red heat glow along both edges.
// Drawn in blade coordinates: with Y = 15 - y (up), s = x + Y runs along the sword and d = x - Y across it.
const GS = {
  outline: "#0c0404",
  rock: "#2a1814", rockDark: "#1a0c0a", rockLight: "#40261e",
  edge: "#7a1606", edgeHot: "#d4380a",
  crack: "#ff7a10", crackHot: "#ffb030", crackCore: "#ffe08a",
  basalt: "#4e4850", basaltDark: "#2e2a30", basaltLight: "#7a727c",
  grip: "#4a2c1c", gripDark: "#2c1a10",
  ember: "#ff6a00",
};
/** Blade: s 10..28, half-width 3 (in d steps, about 4 px across), tapering to a point from s 24. */
const GS_BLADE_START = 10;
const GS_TIP = 28;
const gsHalfWidth = (s) => Math.min(3, Math.floor((GS_TIP - s) / 1.5));
/** Crack pixels as [s, d]: a main crack zigzagging up the middle, with branches out toward the edges. */
const GS_CRACKS = new Map(
  [
    // main crack up the middle (one pixel per diagonal step)
    [12, 0], [14, 0], [16, 0], [18, 0], [20, 0], [22, 0], [24, 0], [26, 0],
    // branches forking out toward the edges
    [13, -1], [14, -2],
    [17, 1], [18, 2],
    [21, -1], [22, -2],
    [25, 1],
  ].map(([s, d]) => [`${s},${d}`, true]),
);
/** The hottest spots (where cracks meet): yellow-white. */
const GS_HOT = new Set(["14,0", "18,0", "22,0", "26,0"]);
function magmaGreatswordIcon() {
  const img = new Img(16, 16);
  const filled = new Set();
  const put = (x, y, c) => {
    img.set(x, y, c);
    filled.add(`${x},${y}`);
  };
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const Y = 15 - y;
      const s = x + Y;
      const d = x - Y;
      const a = Math.abs(d);
      let c;
      if (s >= GS_BLADE_START && s <= GS_TIP && a <= gsHalfWidth(s)) {
        const key = `${s},${d}`;
        if (GS_HOT.has(key)) c = GS.crackCore;
        else if (GS_CRACKS.has(key)) c = s > 20 || a > 2 ? GS.crackHot : GS.crack;
        else if (a === gsHalfWidth(s)) c = d > 0 ? GS.edgeHot : GS.edge; // heat glow along the edges
        else if (s >= GS_TIP - 1) c = GS.edgeHot;
        else c = speck(x, y, 3) % 5 === 0 ? GS.rockLight : speck(x, y, 7) % 4 === 0 ? GS.rockDark : GS.rock;
      } else if ((s === 8 || s === 9) && a <= 5) {
        // crossguard: wide basalt bar across the blade, lit on the top side
        c = a === 5 ? GS.basaltDark : s === 9 ? GS.basaltLight : GS.basalt;
        if (s === 9 && a === 1) c = GS.ember;
      } else if (s >= 3 && s <= 7 && a <= 1) {
        // grip: leather wrap in bands
        c = s % 2 === 0 ? GS.grip : GS.gripDark;
      } else if (s <= 2 && Math.abs(x - 1) + Math.abs(Y - 1) <= 1) {
        // pommel: basalt knob with a glowing ember in the middle
        c = x === 1 && Y === 1 ? GS.ember : GS.basaltLight;
      }
      if (c) put(x, y, c);
    }
  // dark outline round the whole sword
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (filled.has(`${x},${y}`)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled.has(`${x + dx},${y + dy}`))) img.set(x, y, GS.outline);
    }
  return img;
}

export default {
  id: "lava",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:lava_greatsword ("<id>_<weapon>"), icon textures/items/lava_greatsword.png.
  weapon: "greatsword",
  weaponIcon: magmaGreatswordIcon,
  cape: CAPE,
  // dark crust with glowing cracks, lava dripping up from a molten hem
  capePattern(x, y, c) {
    const up = 15 - y;
    if (up === 0) return c.hi;
    if (up < DRIP[x]) return up === DRIP[x] - 1 ? c.crack : c.trim;
    const key = `${x},${y}`;
    if (HOT.has(key)) return c.hi2;
    if (CRACKS.has(key)) return c.hi;
    // a dim red glow beside the cracks
    if (CRACKS.has(`${x - 1},${y}`) || CRACKS.has(`${x + 1},${y}`)) return speck(x, y, 4) % 3 === 0 ? c.crack : null;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[3], hem: [CAPE.trim, CAPE.hi] },
  // a volcano with lava bursting from the top
  emblem: ["..3.3...", "...3....", "...2....", "..121...", ".11211..", "1111211.", "........"],
  eyes: ["#ff3d00", "#ffb36b"],
  // Extra files only this element has: the magma pool block's texture and model.
  extras() {
    savePng(magmaPoolTexture(), path.join(RP, "textures", "blocks", "magma_pool.png"));
    saveJson(magmaPoolGeometry(), path.join(RP, "models", "blocks", "magma_pool.geo.json"));
  },
};
