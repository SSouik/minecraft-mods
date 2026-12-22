// Void: colours and looks for art/make-textures.mjs, plus the warp pad block. Fields: see AGENTS.md in this folder.
// Starry black with teal / cyan glows (an End gateway). Dark icons get a light teal outline so they show on the dark inventory.
import path from "node:path";
import { Img, RP, fromGrid, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: light teal outline, deep teal, teal, bright cyan, near black
const COLOURS = ["#7ff5e8", "#0b4f4a", "#00b8a9", "#5ff8ea", "#020a0c"];
// Black cloth with teal stars and a swirling teal galaxy hem. Extra colour: deep (dark teal).
const CAPE = { base: "#070d12", shade: "#04090d", lining: "#062a2a", trim: "#00b8a9", hi: "#5ff8ea", hi2: "#e0fffb", deep: "#0b4f4a" };

// ===== power icon: a tiny starry rift, a black portal ring with teal edges, a star inside and two outside =====
// Digits = colour index (1 deep teal, 2 teal, 3 cyan, 4 black); smallIcon adds the light teal outline.
const ICON = {
  outline: true,
  grid: [
    "3..........",
    "...12221...",
    "..1333331..",
    ".134444431.",
    ".234434432.",
    ".234333432.",
    ".234434432.",
    ".134444431.",
    "..1333331..",
    "...12221...",
    "..........3",
  ],
};

// ===== weapon icon (16x16): the Rift Katana, a slim katana held diagonally like vanilla swords =====
// Dark metal pommel bottom-left, a dark purple wrapped grip, a small round guard (tsuba) with a teal glint in the middle, then a thin
// black blade with a glowing magenta edge line on its lower side, bending back toward the tip, and star sparks beside it.
// o dim violet rim on the blade's back, k black blade, e magenta edge, E bright pink-white edge glint, w / W grip wrap dark / light purple, t / T tsuba dark /
// light, q teal glint, p / P pommel dark / light, S star centre, s star arm (soft magenta)
const KATANA = [
  "................",
  "............okE.",
  "...........oke..",
  "...s......oke...",
  "..sSs....oke....",
  "...s.....oke....",
  "........oke...s.",
  ".......oke...sSs",
  ".....TTke.....s.",
  "....TtqT........",
  "....TttT........",
  "...WwTT.........",
  "..Ww............",
  ".wW.............",
  "Pp..............",
  "p...............",
];
const KATANA_COLOURS = {
  o: "#4a2470", k: "#0d0614", e: "#e23cff", E: "#ffd6ff", w: "#3a1458", W: "#7a3aa8", t: "#2c1a3c", T: "#6e5a86", q: "#5ff8ea",
  p: "#241a2e", P: "#8a7a9a", S: "#ffffff", s: "#d070ff",
};

// ===== warp pad block (Void Power, rule "blockeffects", always on) =====
// A glowing teal swirl, 16x16, on the top face of a 1 px thin layer (geometry.elem_warp_pad). [r, g, b, alpha]: render_method "blend".
const PAD_RING = [0, 184, 169, 230];
const PAD_ARM = [40, 230, 214, 210];
const PAD_CORE = [200, 255, 248, 245];
const PAD_DARK = [4, 40, 44, 150];
function warpPadTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      const d = Math.hypot(dx, dy);
      if (d > 7.4) continue;
      if (d > 6.5) {
        img.set(x, y, PAD_RING);
        continue;
      }
      if (d < 1.6) {
        img.set(x, y, PAD_CORE);
        continue;
      }
      // two glowing spiral arms turning in toward the middle, a soft glow beside them, stars in the dark
      const a = Math.atan2(dy, dx);
      const arm = (((a * 2 + d * 0.85) % Math.PI) + Math.PI) % Math.PI;
      if (arm < 0.9) img.set(x, y, d < 3.5 ? PAD_CORE : PAD_ARM);
      else if (arm < 1.4) img.set(x, y, PAD_RING);
      else if (speck(x, y, 3) % 13 === 0) img.set(x, y, PAD_CORE);
      else img.set(x, y, PAD_DARK);
    }
  return img;
}
// One cube, 16x16 and 1 px high; only the top face is drawn.
function warpPadGeometry() {
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_warp_pad",
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 1,
          visible_bounds_height: 1,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: "pad",
            pivot: [0, 0, 0],
            cubes: [{ origin: [-8, 0, -8], size: [16, 1, 16], uv: { up: { uv: [0, 0], uv_size: [16, 16] } } }],
          },
        ],
      },
    ],
  };
}

export default {
  id: "void",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:void_katana ("<id>_<weapon>"), icon textures/items/void_katana.png.
  weapon: "katana",
  weaponIcon: () => fromGrid(KATANA, KATANA_COLOURS),
  cape: CAPE,
  // teal stars on black, a swirling galaxy hem
  capePattern(x, y, c) {
    if (y === 15) return c.deep;
    if (y >= 11) {
      // swirl: waves of teal curling along the hem
      const v = Math.sin(x * 0.95 + (y - 11) * 1.4);
      if (v > 0.75) return c.hi;
      if (v > 0.2) return c.trim;
      if (v > -0.3) return c.deep;
      return null;
    }
    // stars: a few bright ones with a dim glow beside them, more faint specks
    for (const [sx, sy] of [[2, 2], [7, 5], [3, 8]]) {
      if (x === sx && y === sy) return c.hi2;
      if (Math.abs(x - sx) + Math.abs(y - sy) === 1) return c.trim;
    }
    if (speck(x, y, 21) % 13 === 0) return c.hi;
    return null;
  },
  capeIcon: { outline: "#2fd6c8", badge: COLOURS[3], hem: [CAPE.trim, CAPE.hi] },
  // a ring portal with a star inside
  emblem: ["..2222..", ".2....2.", "2..33..2", "2..33..2", ".2....2.", "..2222..", "........"],
  eyes: ["#00e5d4", "#b8fff7"],
  // Extra files only this element has: the warp pad block's texture and model.
  extras() {
    savePng(warpPadTexture(), path.join(RP, "textures", "blocks", "warp_pad.png"));
    saveJson(warpPadGeometry(), path.join(RP, "models", "blocks", "warp_pad.geo.json"));
  },
};
