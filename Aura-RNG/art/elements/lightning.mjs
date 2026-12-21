// Lightning: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { smallIcon } from "../lib.mjs";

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
// Navy cloth with gold trim.
const CAPE = { base: "#1a2350", shade: "#141b40", lining: "#0b1028", trim: "#e0a000", hi: "#ffd21f", hi2: "#fff27a" };

export default {
  id: "lightning",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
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
