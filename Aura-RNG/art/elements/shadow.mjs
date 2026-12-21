// Shadow: colours and looks for art/make-textures.mjs, plus the black hole orb texture. Fields: see AGENTS.md in this folder.
// Black and deep violet. Dark things vanish on the dark inventory background, so icons get a light violet outline.
import path from "node:path";
import { Img, RP, savePng, smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]: light violet outline, deep purple, violet, lilac, near black
const COLOURS = ["#b48cff", "#3a1466", "#7a3fd6", "#d7a8ff", "#07030d"];
const BLACK = "#07030d";
// Black cloth, violet trim, lilac and white specks (a starry night).
const CAPE = { base: "#17101f", shade: "#100a17", lining: "#2a0f4a", trim: "#7a3fd6", hi: "#b48cff", hi2: "#f2e6ff", deep: "#3a1466" };

// ===== power icon: a tiny black hole, a black ball with a violet ring in front (like Saturn) =====
// Digits = colour index (1 deep purple, 2 violet, 3 lilac, 4 black); smallIcon adds the light violet outline,
// so the dark icon still shows on the dark inventory background.
const ICON = {
  outline: true,
  grid: [
    ".....1111.....",
    "....144441....",
    "...14444441...",
    "2..14344441..2",
    "32.14444441.23",
    ".322223322223.",
    "....144441....",
    ".....1111.....",
  ],
};

// ===== black hole orb (packs/RP/entity/shadow_orb.entity.json uses textures/items/shadow_orb) =====
// A black ball with a violet rim and a lilac glint, 16x16.
function orbTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d > 5.6) continue;
      img.set(x, y, d > 4.8 ? COLOURS[0] : d > 3.9 ? COLOURS[2] : d > 3.0 ? COLOURS[1] : BLACK);
    }
  for (const [x, y] of [[5, 5], [6, 5], [5, 6]]) img.set(x, y, COLOURS[3]);
  return img;
}

export default {
  id: "shadow",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // a violet swirl (a little galaxy) in the middle, star specks, a dark violet hem with a violet line
  capePattern(x, y, c) {
    if (y === 15) return c.deep;
    if (y === 14) return c.trim;
    // swirl: two spiral arms around (4.5, 6.5)
    const dx = x - 4.5, dy = (y - 6.5) * 1.1;
    const r = Math.hypot(dx, dy);
    if (r < 1) return c.hi2;
    if (r < 1.6) return c.hi;
    if (r < 5.2) {
      const a = Math.atan2(dy, dx);
      const arm = (((a - r * 0.75) % Math.PI) + Math.PI) % Math.PI;
      if (arm < 0.85) return r < 2.8 ? c.hi : c.trim;
      if (arm < 1.3) return c.deep;
    }
    // star specks
    for (const [sx, sy, col] of [[1, 1, "hi2"], [8, 2, "hi"], [0, 10, "hi"], [9, 11, "hi2"], [3, 12, "trim"], [7, 0, "trim"]]) if (x === sx && y === sy) return c[col];
    return null;
  },
  capeIcon: { outline: "#8a5ad8", badge: COLOURS[3], hem: [COLOURS[2], COLOURS[3]] },
  // a crescent moon
  emblem: ["........", "...333..", "..33....", "..32....", "..322...", "...2222.", "........"],
  eyes: ["#8a2be2", "#d7a8ff"],
  // Extra files only this element has: the black hole orb's texture.
  extras() {
    savePng(orbTexture(), path.join(RP, "textures", "items", "shadow_orb.png"));
  },
};
