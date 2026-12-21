// Light: colours and looks for art/make-textures.mjs, plus the invisible light spot block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon } from "../lib.mjs";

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

// ===== light spot block (Light Power, world setting "blockeffects") =====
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
  // Extra files only this element has: the light spot block's (invisible) texture and model.
  extras() {
    savePng(new Img(16, 16), path.join(RP, "textures", "blocks", "light_spot.png"));
    saveJson(lightSpotGeometry(), path.join(RP, "models", "blocks", "light_spot.geo.json"));
  },
};
