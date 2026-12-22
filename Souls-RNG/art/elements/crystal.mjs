// Crystal: colours and looks for art/make-textures.mjs, plus the crystal ball and the crystal cage block. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, fromGrid, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: amethyst, magenta to pink-lilac to white
const COLOURS = ["#4a1350", "#b4329e", "#e866c8", "#ffaee6", "#ffffff"];
// Power icon: a small crystal cluster, one tall point and two short ones, lit on the left faces.
const ICON = {
  outline: true,
  grid: [
    "....4....",
    "...343...",
    "...432...",
    "...432...",
    ".3.322.3.",
    "343321342",
    "432321321",
    "322321221",
    "111111111",
  ],
};
// Magenta cloth, lilac trim, white glints. Extra: lilac, gem (crystal shapes on the cape).
const CAPE = { base: "#b4329e", shade: "#9c2a89", lining: "#4a1350", trim: "#d9a6ff", hi: "#e866c8", hi2: "#ffffff", lilac: "#c58cf0", gem: "#ffaee6" };

// ===== crystal ball (packs/RP/entity/crystal_ball.entity.json uses textures/items/crystal_ball) =====
// A faceted pink gem, 16x16: a diamond outline with a light top-left and a darker bottom-right.
function crystalBallTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
      if (d > 7) continue;
      let c;
      if (d > 6) c = COLOURS[0];
      else if (y < 5) c = x < 8 ? COLOURS[3] : COLOURS[2]; // crown facets
      else if (x - y > 0) c = COLOURS[1];
      else c = x < 6 ? COLOURS[2] : COLOURS[1];
      img.set(x, y, c);
    }
  // facet lines and glints
  for (let x = 2; x <= 13; x++) img.set(x, 5, COLOURS[3]);
  for (const [x, y] of [[5, 3], [6, 2], [5, 4], [4, 7], [9, 9]]) img.set(x, y, COLOURS[4]);
  return img;
}

// ===== crystal cage block (Crystal Power, rule "blockeffects", always on) =====
// See-through pink crystal (render_method "blend"): a darker frame, facet streaks and white glints, partly transparent.
const CAGE_EDGE = [190, 70, 170, 235];
const CAGE_BODY = [[255, 150, 225, 140], [240, 120, 215, 150], [220, 160, 255, 140]];
const CAGE_STREAK = [255, 210, 245, 190];
const CAGE_GLINT = [255, 255, 255, 235];
function cageTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const edge = x === 0 || y === 0 || x === 15 || y === 15;
      img.set(x, y, edge ? CAGE_EDGE : CAGE_BODY[speck(x, y, 5) % 3]);
    }
  // diagonal facet streaks, like light catching crystal faces
  for (let i = 2; i < 14; i++) {
    img.set(i, 15 - i, CAGE_STREAK);
    if (i > 4) img.set(i, 19 - i, CAGE_STREAK);
  }
  for (let i = 3; i < 8; i++) img.set(i, 9 - i, CAGE_STREAK);
  for (const [x, y] of [[3, 3], [4, 3], [3, 4], [11, 5], [12, 12], [6, 11]]) img.set(x, y, CAGE_GLINT);
  return img;
}

// Weapon icon (16x16): the Amethyst Blade, held diagonally like vanilla swords. A faceted crystal blade (light, mid and dark
// purple facets, white glints, a pinkish highlight near the lit edge, a pointed tip top-right), a silver crossguard with
// small crystal points at both ends, a dark wrapped grip, a little crystal pommel bottom-left.
// o outline, L light purple, M mid purple, D dark purple, N deepest facet, P pink highlight, W white glint,
// s / S silver light / dark, g / b grip dark / wrap
const BLADE = [
  ".............ooP",
  "...........ooPWo",
  "..........oLLPo.",
  ".........oLPMDo.",
  "..o.....oMWMDo..",
  ".oPo...oMLPDo...",
  "..oso.oLLPDo....",
  "...osoLPMDo.....",
  "....osPMDo......",
  "....obSDo.......",
  "...obgoSo.......",
  "..obgo.oSo......",
  ".oPgo...oMo.....",
  "oLMo.....o......",
  "oDNo............",
  ".oo.............",
];
const BLADE_COLOURS = {
  o: "#2a0b3a", L: "#c99bf2", M: "#9a5ad6", D: "#5e2a96", N: "#3e1a6a", P: "#ffb3ea", W: "#ffffff",
  s: "#f4f6fa", S: "#b4bccc", g: "#3a2c3c", b: "#5e4a5c",
};

export default {
  id: "crystal",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:crystal_blade ("<id>_<weapon>"), icon textures/items/crystal_blade.png.
  weapon: "blade",
  weaponIcon: () => fromGrid(BLADE, BLADE_COLOURS),
  cape: CAPE,
  // faceted crystal shapes with white glints, a jagged crystal hem
  capePattern(x, y, c) {
    // jagged hem: crystal points of different heights along the bottom
    const point = [2, 0, 1, 3, 1, 0, 2, 1, 3, 0][x];
    if (y >= 15 - point) return y === 15 ? c.lining : x % 2 === 0 ? c.gem : c.lilac;
    // three crystals (diamond shapes), light left half, darker right half
    for (const [cx, cy, r] of [[3, 4, 2], [7, 8, 2.5], [2, 10, 1.5]]) {
      const d = Math.abs(x - cx) + Math.abs(y - cy) * 0.6;
      if (d <= r) {
        if (x === Math.floor(cx) - 1 && y === Math.floor(cy) - 1) return c.hi2; // glint
        return x < cx ? c.gem : c.lilac;
      }
    }
    // scattered sparkles
    if ((x === 8 && y === 2) || (x === 5 && y === 12) || (x === 0 && y === 6)) return c.hi2;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[3], hem: [CAPE.gem, CAPE.lilac] },
  // a cut gem: flat top, pointed bottom
  emblem: ["........", "..3333..", ".332221.", ".222111.", "..2211..", "...21...", "........"],
  eyes: ["#ff6ad5", "#ffd6f5"],
  // Extra files only this element has: the crystal ball texture and the cage block texture (geometry: vanilla full block).
  extras() {
    savePng(crystalBallTexture(), path.join(RP, "textures", "items", "crystal_ball.png"));
    savePng(cageTexture(), path.join(RP, "textures", "blocks", "crystal_cage.png"));
  },
};
