// Poison: colours and looks for art/make-textures.mjs, plus the slime puddle block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#22400c", "#3f8a16", "#6fcf2a", "#b6f05a", "#efffd0"];
// Power icon: toxic bubbles.
const ICON = {
  outline: true,
  grid: [
    ".......22.",
    "...2..2432",
    "......2332",
    "..222..22.",
    ".23332....",
    "2343332...",
    "2433332...",
    "2333332...",
    ".23332....",
    "..222.....",
  ],
};
// Extra cape colours: purple2 (hem), bubble.
const CAPE = { base: "#3f8a16", shade: "#357512", lining: "#22400c", trim: "#7a2d9c", hi: "#b6f05a", hi2: "#efffd0", purple2: "#b35ad6", bubble: "#4f9c1e" };

// ===== slime puddle block (Poison Power, world setting "blockeffects") =====
// A see-through green splat, 16x16, drawn on the top face of a 1 px thin layer (geometry.elem_slime_puddle).
// [r, g, b, alpha]: alpha < 255 = see-through (the block uses render_method "blend").
const PUDDLE_EDGE = [47, 110, 18, 215];
const PUDDLE_BODY = [92, 186, 42, 160];
const PUDDLE_DEEP = [70, 150, 30, 185];
const PUDDLE_SHINE = [196, 245, 120, 220];
function slimePuddleTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      const a = Math.atan2(dy, dx);
      const edge = 6.6 + Math.sin(a * 3) * 0.8 + Math.cos(a * 5 + 1) * 0.5; // wobbly blob outline
      const d = Math.hypot(dx, dy);
      if (d > edge) {
        // a few loose drops around the splat
        if (speck(x, y, 7) % 23 === 0 && d < 7.8) img.set(x, y, PUDDLE_BODY);
        continue;
      }
      img.set(x, y, d > edge - 1 ? PUDDLE_EDGE : d < 3 && speck(x, y, 3) % 3 === 0 ? PUDDLE_DEEP : PUDDLE_BODY);
    }
  // bubbles / shine
  for (const [x, y] of [[5, 5], [6, 5], [5, 6], [10, 9], [9, 11], [4, 10]]) img.set(x, y, PUDDLE_SHINE);
  return img;
}
// One cube, 16x16 and 1 px high; only the top face is drawn (faces left out of "uv" are not drawn).
function slimePuddleGeometry() {
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_slime_puddle",
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 1,
          visible_bounds_height: 1,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: "puddle",
            pivot: [0, 0, 0],
            cubes: [{ origin: [-8, 0, -8], size: [16, 1, 16], uv: { up: { uv: [0, 0], uv_size: [16, 16] } } }],
          },
        ],
      },
    ],
  };
}

export default {
  id: "poison",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // purple hem, bubbles of all sizes
  capePattern(x, y, c) {
    if (y >= 14) return y === 15 || x % 3 === 1 ? c.trim : c.purple2;
    if (y === 13 && x % 3 === 1) return c.trim; // drips
    const bubbles = [[3, 9, 2], [7, 5, 1.6], [2, 3, 1], [8, 11, 1], [5, 1, 0.8]];
    for (const [bx, by, r] of bubbles) {
      const d = Math.hypot(x - bx, y - by);
      if (d <= r - 0.6 && x === Math.floor(bx - r / 3) && y === Math.floor(by - r / 3)) return c.hi2; // shine
      if (d <= r + 0.2 && d > r - 0.8) return c.hi;
      if (d <= r - 0.8) return c.bubble;
    }
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[3], hem: [CAPE.trim, CAPE.purple2] },
  emblem: ["........", "....22..", "...2332.", "..3.22..", "..33....", "...2....", "........"],
  eyes: ["#59e01c", "#c8ff6a"],
  // Extra files only this element has: the slime puddle block's texture and model.
  extras() {
    savePng(slimePuddleTexture(), path.join(RP, "textures", "blocks", "slime_puddle.png"));
    saveJson(slimePuddleGeometry(), path.join(RP, "models", "blocks", "slime_puddle.geo.json"));
  },
};
