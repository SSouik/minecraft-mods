// Fire: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { Img, fromGrid } from "../lib.mjs";

// Element colours from the outside of a flame to its core: [outline, outer, middle, inner, core]
// (also the pack icon, the preview's stream and fireball).
const COLOURS = ["#4a0f06", "#c4280f", "#ff7a1a", "#ffd23a", "#fff6c8"];

// Power icon (16x16): a small flame, so in your hand it looks like you hold a flame.
// The rest of the 16x16 is transparent. 0 = outline, 1 = outer, 2 = middle, 3 = inner, 4 = core
const SMALL_FLAME = [
  "...1...",
  "...1...",
  "..121.1",
  ".1121.1",
  ".12321.",
  "1233321",
  "1234321",
  "1234421",
  ".12321.",
  "..111..",
];
function smallFlameIcon(colours) {
  const img = new Img(16, 16);
  SMALL_FLAME.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== ".") img.set(5 + x, 4 + y, colours[Number(ch)]);
    }),
  );
  return img;
}

// Weapon icon (16x16): the Fire Sword, a short gladius held diagonally like vanilla swords. Round gold pommel with a
// red gem bottom-left, leather grip, short gold crossguard, then a broad leaf-shaped glowing blade with a yellow centre
// line, a pointed tip top-right and flame licks along its upper edge.
// o outline, O orange edge, Y yellow centre, W white-hot, R red, D dark red, f / F flame licks,
// h / g / G gold light / mid / dark, b / B leather light / dark, r gem
const SWORD = [
  "..............o.",
  "..........foooYo",
  ".........FoOOYo.",
  "........foOOYRo.",
  ".......FoOOYOo..",
  "...o....oOYRDo..",
  "..oGo..oOYRDo...",
  "...ohooOWROo....",
  "....ogoWRoo.....",
  ".....ogRo.......",
  "....obGgo.......",
  "..ooBoooGo......",
  ".ogbo...o.......",
  "ogrgo...........",
  ".ogo............",
  "..o.............",
];
const SWORD_COLOURS = {
  o: "#3a0a04", O: "#ff7a1a", Y: "#ffd23a", W: "#fff6c8", R: "#c4280f", D: "#8a1a08", f: "#ff9a2a", F: "#ffd23a",
  h: "#ffe680", g: "#e0a020", G: "#8a5a12", b: "#8a5028", B: "#5a3216", r: "#ff2a2a",
};

// Cape colours: base = main cloth, shade = folds/dither, lining = inside, trim = edges and rim, hi / hi2 = pattern highlights.
const CAPE = { base: "#c4280f", shade: "#9c1f0c", lining: "#4a0f06", trim: "#ff7a1a", hi: "#ffd23a", hi2: "#fff6c8" };

export default {
  id: "fire",
  colours: COLOURS,
  powerIcon: () => smallFlameIcon(COLOURS),
  // Weapon: item elem:fire_sword ("<id>_<weapon>"), icon textures/items/fire_sword.png.
  weapon: "sword",
  weaponIcon: () => fromGrid(SWORD, SWORD_COLOURS),
  cape: CAPE,
  // Outside of the cape (10x16, seen from behind): flames rising from the bottom edge, sparks above. null = plain cloth.
  capePattern(x, y, c) {
    const H = [5, 8, 6, 10, 7, 9, 6, 10, 7, 5][x];
    const up = 15 - y;
    if (up < H * 0.45) return c.hi;
    if (up < H * 0.8) return c.trim;
    if (up < H) return (x + y) % 2 ? c.trim : c.base;
    if ((x === 2 && y === 3) || (x === 7 && y === 1) || (x === 5 && y === 5) || (x === 1 && y === 0)) return c.hi;
    return null;
  },
  // Cape and armour icons: outline colour, badge, and two hem colours that alternate along the bottom.
  capeIcon: { outline: COLOURS[0], badge: COLOURS[3], hem: [COLOURS[2], COLOURS[3]] },
  // Chestplate emblem inside the shield (8x7; 1/2/3 = colours outer, middle, inner).
  emblem: ["........", "....1...", "...121..", "..1232..", "..2332..", "...33...", "........"],
  // Glowing eyes: [outer pixel, inner pixel].
  eyes: ["#ff7a1a", "#ffd23a"],
};
