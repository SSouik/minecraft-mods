// Water: colours and looks for art/make-textures.mjs. Fields: see AGENTS.md in this folder.
import { smallIcon } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#0c2a5c", "#1f63c4", "#3f8ff0", "#8cc8ff", "#e8f6ff"];
// Power icon: water droplet (water_power.png is also the water ball's look: packs/RP/entity/water_ball.entity.json).
const ICON = {
  outline: true,
  grid: [
    "...2...",
    "..222..",
    ".22222.",
    ".24222.",
    "2243222",
    "2232222",
    "2222222",
    ".22222.",
    "..222..",
  ],
};
const CAPE = { base: "#1f63c4", shade: "#1a56ad", lining: "#0c2a5c", trim: "#8cc8ff", hi: "#3f8ff0", hi2: "#e8f6ff" };

export default {
  id: "water",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // rows of waves, lighter at the top
  capePattern(x, y, c) {
    for (const [y0, phase] of [[3, 0], [8, 3], [13, 1]]) {
      const crest = (x + phase) % 5;
      if (y === y0 && crest !== 4) return crest === 1 ? c.hi2 : c.trim;
      if (y === y0 - 1 && crest === 1) return c.hi2;
      if (y === y0 + 1) return c.hi;
    }
    if (y === 15) return c.trim;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[4], hem: [COLOURS[3], COLOURS[4]] },
  emblem: ["........", "...22...", "..2332..", "..2232..", "..1221..", "...11...", "........"],
  eyes: ["#1f8cff", "#8cd6ff"],
};
