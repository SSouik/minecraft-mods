// Lightning: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { fromGrid, smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#6b4300", "#e0a000", "#ffd21f", "#fff27a", "#ffffff"];
// Power icon: lightning bolt (also drawn big on the cape).
const ICON = {
  outline: true,
  grid: [
    "....333",
    "...343.",
    "..343..",
    ".34333.",
    ".33343.",
    "...343.",
    "..343..",
    "..33...",
    ".33....",
    ".3.....",
  ],
};
// Weapon icon (16x16): the Thunder Hammer, a war hammer held diagonally like vanilla tools. Wrapped leather handle
// from the bottom-left (gold pommel, gold collar under the head), a chunky steel head across the top-right with
// dark flat striking faces at both ends, a yellow lightning-bolt marking zig-zagging along it, a glowing
// electric-blue core with a white-hot centre where the handle meets the head, and a few sparks around it.
// o outline, S / s / d / D steel light / mid / dark / striking face, Y / y bolt yellow / light, C / W core blue / white,
// g gold, w / B leather light / dark, p / q yellow / blue sparks
const HAMMER = [
  "......oso.......",
  "...q.oDySo...p..",
  "..p.oDsYSSo....p",
  "...oDDsYYSSo....",
  "....oddsCCSSo.q.",
  ".....odCWWCSSo..",
  "......odCCYsSSo.",
  "......ogddsYYsso",
  ".....owgoddsYso.",
  "....oBBo.odDDo..",
  "...owwo...oDo...",
  "..oBBo.....o....",
  ".owwo...........",
  "oBBo............",
  "wwo.............",
  "go..............",
];
const HAMMER_COLOURS = {
  o: "#1b1d26", S: "#eef2f8", s: "#aab3c0", d: "#6b7383", D: "#4a5060", Y: "#ffd21f", y: "#fff27a", C: "#3fc8ff",
  W: "#e8fbff", g: "#e0a000", w: "#8a5028", B: "#5a3216", p: "#fff27a", q: "#7fe8ff",
};
// Navy cloth with gold trim.
const CAPE = { base: "#1a2350", shade: "#141b40", lining: "#0b1028", trim: "#e0a000", hi: "#ffd21f", hi2: "#fff27a" };

export default {
  id: "lightning",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:lightning_hammer ("<id>_<weapon>"), icon textures/items/lightning_hammer.png. No attachable:
  // a mid-length hammer looks right as the extruded icon held like a vanilla tool.
  weapon: "hammer",
  weaponIcon: () => fromGrid(HAMMER, HAMMER_COLOURS),
  cape: CAPE,
  // a big bolt in the middle, zig-zag hem
  capePattern(x, y, c) {
    const bolt = ICON.grid;
    const bx = x - 2, by = y - 2;
    if (by >= 0 && by < bolt.length && bx >= 0 && bx < bolt[0].length && bolt[by][bx] !== ".") return bolt[by][bx] === "4" ? c.hi2 : c.hi;
    const zig = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1][x];
    if (y >= 13 + zig) return c.trim;
    if (y === 0) return c.trim;
    if ((x === 1 && y === 4) || (x === 8 && y === 8)) return c.hi2; // sparks
    return null;
  },
  capeIcon: { outline: "#05081a", badge: COLOURS[2], hem: [COLOURS[2], COLOURS[1]] },
  emblem: ["........", "....233.", "...33...", "..2332..", "....3...", "...3....", "........"],
  eyes: ["#ffd21f", "#fff6a0"],
};
