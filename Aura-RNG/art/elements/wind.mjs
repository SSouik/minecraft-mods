// Wind: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#4d6270", "#9fb6c4", "#cfe0ea", "#eef7fb", "#ffffff"];
// Power icon: a little whirlwind.
const ICON = {
  outline: true,
  grid: [
    "234444432",
    ".1111111.",
    "..23432..",
    "...111...",
    "....43...",
    "....21...",
    "...32....",
    "...2.....",
  ],
};
const CAPE = { base: "#dfeaf0", shade: "#cfdde6", lining: "#4d6270", trim: "#9fb6c4", hi: "#7f98a8", hi2: "#ffffff" };

export default {
  id: "wind",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // three wavy gusts and a curl
  capePattern(x, y, c) {
    for (const [y0, phase, col] of [[3, 0, c.hi], [8, 2, c.hi], [12, 4, c.hi]]) {
      const wy = y0 + Math.round(Math.sin((x + phase) * 0.9) * 1.1);
      if (y === wy && x > 0 && x < 9) return col;
      if (y === wy - 1 && x > 0 && x < 9) return c.hi2; // white edge on top of each gust
    }
    // curl on the right of the middle gust
    if ((x === 8 && y >= 6 && y <= 7) || (x === 7 && y === 5) || (x === 6 && y === 6)) return c.hi;
    if (y === 15) return c.trim;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[1], hem: [COLOURS[1], COLOURS[4]] },
  emblem: ["........", ".3333...", "...2222.", "..33....", "...222..", "........", "........"],
  eyes: ["#5fd8e8", "#d8fbff"],
};
