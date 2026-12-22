// Earth: colours and looks for art/make-textures.mjs, plus the stone pillar block texture. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#2b1c10", "#6b4a2e", "#946c45", "#bf9a6c", "#e8d3ae"];
// Power icon: a chunky boulder with a crack and a lit top edge.
const ICON = {
  outline: true,
  grid: [
    "...2222...",
    "..233332..",
    ".23443322.",
    "2334322212",
    "2333212112",
    "2232111212",
    "2221121112",
    ".22211112.",
    "..111111..",
  ],
};
// Weapon icon (16x16): the Boulder Axe (elem:earth_axe), a big double-bitted battle axe of rock, held diagonally like
// vanilla tools (handle bottom-left, head top-right). Two chunky stone blades either side of the handle (the vanilla
// stone axe has one small head), pale chipped edges, cracks, brown earth spots and green moss on top, an amber gem in a
// dark stone collar, a thick wooden handle poking out above the head, a leather grip with moss bands, a stone pommel.
// Outline drawn round the shape by axeIcon().
// E pale edge, L / S / D stone light / mid / dark, C crack, e brown earth, m / M moss, Y / A / a gem highlight / amber / dark,
// l / w / W wood light / mid / dark, g / G grip leather light / dark, n moss band
const AXE = [
  "......EMm.......",
  ".....ELmMD......",
  "....ELSCeD.W....",
  "...ELSeCSDlw....",
  "...EmSeSDYAD....",
  "....ESDDDAaD....",
  ".......lwDDLmMS.",
  "......lwW.DLSmSE",
  ".....lwW..LSeCSE",
  "....lwW...DSCSSE",
  "...lwW....DeSSE.",
  "..gnG.....DDSE..",
  ".gGg.......DE...",
  "gnG.............",
  "SD..............",
  "D...............",
];
const AXE_COLOURS = {
  E: "#cfc5b2", L: "#a89d8c", S: "#857a6c", D: "#5d544b", C: "#2e2a26", e: "#8a6a48",
  m: "#5f8f3a", M: "#8cbf4a",
  A: "#ffc040", a: "#c06a10",
  B: "#4a3520", Y: "#fff0a0",
  l: "#a87442", w: "#7a5230", W: "#4e321a",
  g: "#6b4226", G: "#4a2c16", n: "#5f8f3a",
};
const AXE_OUTLINE = "#1c1610";
function axeIcon() {
  const img = new Img(16, 16);
  const filled = (x, y) => y >= 0 && y < 16 && x >= 0 && x < 16 && AXE[y][x] !== ".";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (filled(x, y)) img.set(x, y, AXE_COLOURS[AXE[y][x]]);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) img.set(x, y, AXE_OUTLINE);
    }
  return img;
}
// Extra cape colours: stone (grey strata), stone2.
const CAPE = { base: "#6b4a2e", shade: "#5c3f27", lining: "#2b1c10", trim: "#bf9a6c", hi: "#946c45", hi2: "#e8d3ae", stone: "#8a8580", stone2: "#6d6863" };

// ===== stone pillar block (Earth Power special, rule "blockeffects", always on) =====
// Earthy brown rock with darker cracks and a few pebbles: clearly not a vanilla block, so it reads as temporary.
const ROCK = ["#7a5a3c", "#8a6a48", "#9a7a55", "#6a4c32"];
const CRACK = "#3a2716";
const PEBBLE = "#b59772";
function pillarTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) img.set(x, y, ROCK[speck(x, y, 11) % 4]);
  // strata: slightly lighter and darker bands
  for (let x = 0; x < 16; x++) {
    img.set(x, 5, ROCK[2]);
    img.set(x, 11, ROCK[3]);
  }
  // cracks
  for (const [x, y] of [[3, 0], [3, 1], [4, 2], [4, 3], [5, 4], [11, 6], [10, 7], [10, 8], [11, 9], [12, 10], [2, 12], [3, 13], [3, 14], [4, 15], [13, 13], [14, 14]]) img.set(x, y, CRACK);
  for (const [x, y] of [[8, 2], [13, 3], [6, 9], [1, 7], [9, 13]]) img.set(x, y, PEBBLE);
  return img;
}

export default {
  id: "earth",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:earth_axe ("<id>_<weapon>", shown as "Boulder Axe"), icon textures/items/earth_axe.png.
  weapon: "axe",
  weaponIcon: axeIcon,
  cape: CAPE,
  // layers of rock: grey stone strata between the brown earth, a pebbled hem
  capePattern(x, y, c) {
    if (y === 15) return c.trim;
    if (y === 14) return x % 3 === 1 ? c.hi2 : c.hi;
    const wave = (x * 2 + 1) % 5 === 0 ? 1 : 0;
    if (y === 3 + wave || y === 9 - wave) return c.stone;
    if (y === 4 + wave || y === 10 - wave) return c.stone2;
    if ((y === 6 && x % 4 === 2) || (y === 12 && x % 4 === 0)) return c.trim; // pebbles
    if (y === 0 && x % 2 === 0) return c.hi;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[4], hem: [CAPE.stone, COLOURS[3]] },
  // a mountain with a snowy-light peak
  emblem: ["........", "...3....", "..323...", "..2221..", ".22.211.", ".111111.", "........"],
  eyes: ["#d9861c", "#ffd27a"],
  // Extra files only this element has: the stone pillar block's texture (geometry: vanilla full block).
  extras() {
    savePng(pillarTexture(), path.join(RP, "textures", "blocks", "earth_pillar.png"));
  },
};
