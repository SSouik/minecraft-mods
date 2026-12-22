// Nature: colours and looks for art/make-textures.mjs, plus the seed ball texture. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { fromGrid, Img, RP, savePng, smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#173d0e", "#2e7a1c", "#4fb02c", "#8fde4a", "#d8ffa8"];
// Flower accents (pink petals, yellow middle).
const PINK = "#ff8fc8";
const PINK2 = "#ffc6e3";
const YELLOW = "#ffe14a";
// Power icon: a sprout with two leaves; a tiny pink flower is added on top in powerIcon().
const ICON = {
  outline: true,
  grid: [
    "....2....",
    "...232...",
    "....2....",
    "22..2..22",
    "2342223432",
    ".23432343.",
    "..22.2.22.",
    ".....2....",
    ".....2....",
    "....111...",
  ].map((r) => r.padEnd(10, ".")),
};
// Extra cape colours: pink, pink2, yellow (flowers), vine.
const CAPE = { base: "#2e7a1c", shade: "#286b18", lining: "#173d0e", trim: "#8fde4a", hi: "#4fb02c", hi2: "#d8ffa8", pink: PINK, pink2: PINK2, yellow: YELLOW, vine: "#1f5512" };

function powerIcon() {
  const img = smallIcon(ICON, COLOURS);
  // Find the top of the sprout and put a little flower there.
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++)
      if (img.get(x, y)[3] && img.get(x, y)[0] !== 0x17) {
        img.set(x, y - 1, PINK);
        img.set(x - 1, y, PINK);
        img.set(x + 1, y, PINK);
        img.set(x, y, YELLOW);
        img.set(x, y + 1, PINK2);
        return img;
      }
  return img;
}

// ===== seed ball (packs/RP/entity/nature_ball.entity.json uses textures/items/nature_ball) =====
// A round green seed pod with thorns and a pink bud on top, 16x16.
function seedBallTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 8);
      if (d > 5.2) continue;
      const c = d > 4.4 ? COLOURS[0] : (x + y) % 4 === 0 ? COLOURS[1] : x - y > 2 ? COLOURS[1] : COLOURS[2];
      img.set(x, y, c);
    }
  // shine
  for (const [x, y] of [[5, 5], [6, 5], [5, 6]]) img.set(x, y, COLOURS[4]);
  img.set(6, 6, COLOURS[3]);
  // thorns
  for (const [x, y] of [[1, 8], [14, 8], [7, 14], [3, 4], [12, 4], [3, 12], [12, 12], [2, 8], [13, 8], [8, 13]]) img.set(x, y, CAPE.vine);
  for (const [x, y] of [[1, 8], [14, 8], [7, 14]]) img.set(x, y, COLOURS[3]);
  // bud on top
  img.set(7, 2, PINK);
  img.set(8, 2, PINK);
  img.set(7, 1, PINK2);
  img.set(8, 3, YELLOW);
  img.set(7, 3, COLOURS[1]);
  return img;
}

// Weapon icon (16x16): the Thorn Whip-Sword, held diagonally like vanilla swords. A small pink flower as the pommel
// bottom-left, a wooden grip, a crossguard of two pointed leaves with light veins, then a blade of two green vines
// braided together (light / mid / dark green bands twisting along it) with small pale thorns on both sides.
// o outline, L / M / D vine light / mid / dark, W pale tip, t thorn, G / g leaf / leaf vein, b / B wood light / dark,
// P / p petal / light petal, Y flower middle
const SWORD = [
  ".............oo.",
  "...........toDWo",
  "...........oLMo.",
  "..........oMDot.",
  "........toDDo...",
  ".oo.....oDLo....",
  ".oGo...oLMot....",
  "..ogGooMDo......",
  "...ogGDDo.......",
  "....oGGo........",
  "...obBGGo.......",
  "..obBoogGo......",
  ".obBo..oGo......",
  "pPpo....oo......",
  "PYPo............",
  "pPp.............",
];
const SWORD_COLOURS = {
  o: "#122d0a", L: "#8fde4a", M: "#3f9a24", D: "#1f5512", W: "#d8ffa8", t: "#f2f0c8",
  G: "#4fb02c", g: "#8fde4a", b: "#9a6a3a", B: "#5e3a1c", P: PINK, p: PINK2, Y: YELLOW,
};

export default {
  id: "nature",
  colours: COLOURS,
  powerIcon,
  // Weapon: item elem:nature_sword ("<id>_<weapon>"), icon textures/items/nature_sword.png.
  weapon: "sword",
  weaponIcon: () => fromGrid(SWORD, SWORD_COLOURS),
  cape: CAPE,
  // leafy green, a climbing vine with leaves, little flowers, a vine hem with leaf points
  capePattern(x, y, c) {
    // hem: leaf points along the bottom
    if (y === 15) return x % 3 === 1 ? c.trim : c.vine;
    if (y === 14) return x % 3 === 1 ? c.hi : x % 3 === 0 ? c.vine : null;
    // a wavy vine climbing up the middle
    const vx = Math.round(4.5 + Math.sin(y * 0.75) * 2.2);
    if (x === vx && y < 14) return c.vine;
    // leaves on the vine, alternating sides
    if (y % 3 === 1 && y < 13 && x === vx + (y % 6 === 1 ? 1 : -1)) return c.trim;
    // flowers: pink petals, yellow middle
    for (const [fx, fy] of [[1, 2], [8, 5], [2, 10], [8, 12]]) {
      if (x === fx && y === fy) return c.yellow;
      if (Math.abs(x - fx) + Math.abs(y - fy) === 1) return c.pink;
    }
    if ((x === 6 && y === 0) || (x === 0 && y === 6) || (x === 9 && y === 9)) return c.hi2;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[3], hem: [COLOURS[3], PINK] },
  // a leaf with a vein
  emblem: ["........", ".....33.", "...2333.", "..22223.", "..2222..", ".1.22...", "1......."],
  eyes: ["#3fe01c", "#c8ff8a"],
  // Extra files only this element has: the seed ball's texture.
  extras() {
    savePng(seedBallTexture(), path.join(RP, "textures", "items", "nature_ball.png"));
  },
};
