// Ice: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#1d4f80", "#4a9ae0", "#8fd0ff", "#d2f0ff", "#ffffff"];
// Power icon: ice crystal / snowflake (digits = colour index; also drawn on the cape).
const ICON = {
  outline: false,
  grid: [
    "....1....",
    ".1..2..1.",
    "..2.3.2..",
    "...343...",
    "123444321",
    "...343...",
    "..2.3.2..",
    ".1..2..1.",
    "....1....",
  ],
};
const CAPE = { base: "#8fd0ff", shade: "#7cc0f2", lining: "#1d4f80", trim: "#ffffff", hi: "#d2f0ff", hi2: "#ffffff" };

export default {
  id: "ice",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // frost along the top, a snowflake in the middle, icy fringe at the bottom
  capePattern(x, y, c) {
    const top = [2, 1, 2, 3, 1, 2, 1, 3, 2, 1][x];
    if (y < top) return y === 0 ? c.hi2 : c.hi;
    const flake = ICON.grid;
    const fx = x - 1, fy = y - 4;
    if (fy >= 0 && fy < flake.length && fx >= 0 && fx < flake[0].length && flake[fy][fx] !== ".") return Number(flake[fy][fx]) >= 3 ? c.hi2 : c.hi;
    const bottom = [2, 3, 1, 2, 3, 2, 1, 3, 2, 2][x];
    if (y > 15 - bottom) return y === 15 ? c.hi2 : c.hi;
    if ((x === 8 && y === 3) || (x === 1 && y === 13)) return c.hi2;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[4], hem: [COLOURS[4], COLOURS[3]] },
  emblem: ["........", ".1.22.1.", "..1331..", "..3333..", "..1331..", "...22...", "........"],
  eyes: ["#4fb4ff", "#bfe8ff"],
};
