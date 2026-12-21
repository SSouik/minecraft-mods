// Soul: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
// Ghostly soul fire, the vanilla soul fire / soul lantern colours: deep blue to pale cyan with a white-cyan glow.
import { smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: dark blue outline, deep blue, soul cyan, pale cyan, white-cyan glow
const COLOURS = ["#0a2a44", "#1a5a8a", "#2fb4d8", "#7fe8ff", "#e6fdff"];
// Dark blue cloth with pale soul flames rising from the hem and little ghostly souls. Extra colour: deep (dark soul blue).
const CAPE = { base: "#10304a", shade: "#0b2336", lining: "#061826", trim: "#2fb4d8", hi: "#7fe8ff", hi2: "#e6fdff", deep: "#1a5a8a" };

// ===== power icon: a small soul flame (a flickering tip, a bent wisp beside it), like the other small power icons =====
// Digits = colour index (1 deep blue, 2 cyan, 3 pale cyan, 4 white glow); smallIcon adds the dark blue outline.
const ICON = {
  outline: true,
  grid: [
    "...1...",
    "...21.1",
    "..121.1",
    ".1231..",
    ".12321.",
    "1233321",
    "1234321",
    "1234421",
    ".12321.",
    "..111..",
  ],
};

export default {
  id: "soul",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // Pale soul flames licking up from the hem, two little ghost souls (round head, two dark eyes) floating above, faint specks.
  capePattern(x, y, c) {
    const H = [6, 9, 5, 8, 10, 6, 9, 5, 8, 6][x];
    const up = 15 - y;
    if (up < H * 0.4) return c.hi;
    if (up < H * 0.75) return c.trim;
    if (up < H) return (x + y) % 2 ? c.deep : c.base;
    // ghost souls: a 3x3 head with two eye holes and a wavy tail below
    for (const [gx, gy] of [[2, 1], [6, 4]]) {
      const dx = x - gx;
      const dy = y - gy;
      if (dy === 1 && (dx === -1 || dx === 1)) return c.lining;
      if (dy >= 0 && dy <= 2 && Math.abs(dx) <= 1) return c.hi2;
      if (dy === 3 && (dx === -1 || dx === 1)) return c.hi;
    }
    if (speck(x, y, 31) % 17 === 0) return c.trim;
    return null;
  },
  capeIcon: { outline: "#4fc8ec", badge: COLOURS[3], hem: [CAPE.trim, CAPE.hi] },
  // a little ghost soul with two dark eyes and a flame-tipped tail
  emblem: ["...22...", "..2332..", ".233332.", ".3.33.3.", ".333333.", ".33333..", "..3.3.3."],
  eyes: ["#7fe8ff", "#e6fdff"],
};
