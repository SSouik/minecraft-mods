// Lava: colours and looks for art/make-textures.mjs, plus the magma pool block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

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

// ===== magma pool block (Lava Power, world setting "blockeffects") =====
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

export default {
  id: "lava",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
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
