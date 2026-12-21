// Ice: colours and looks for art/make-textures.mjs, plus the icicle projectile and the ice shard particle sprites. Fields: see AGENTS.md in this folder.
// Ice, not snow (reworked 2026-12-21): icicles, glassy shards and frost crystals.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#1d4f80", "#4a9ae0", "#8fd0ff", "#d2f0ff", "#ffffff"];
// Power icon: three icicles hanging from an ice ledge, lit on the left (digits = colour index).
const ICON = {
  outline: true,
  grid: [
    "343434343",
    "432432432",
    "432432432",
    ".3.432432",
    ".2.432.3.",
    "....3..2.",
    "....3....",
    "....2....",
    "....1....",
  ],
};
// Pale blue cloth, white trim, cyan highlights (armour stripes and cuffs). Extra: frost (icicles), deep (shaded side of the crystal).
const CAPE = { base: "#8fd0ff", shade: "#7cc0f2", lining: "#1d4f80", trim: "#f2fcff", hi: "#5fe0ff", hi2: "#ffffff", frost: "#d8f4ff", deep: "#4a9ae0" };

// Icicles along the top of the cape: length per column (0 = none).
const CAPE_ICICLES = [3, 1, 5, 2, 0, 4, 1, 6, 2, 3];
// An ice crystal (hexagonal prism with points) in the middle: l = lit face, m = middle, d = shaded face.
const CAPE_CRYSTAL = ["..l..", ".lmd.", ".lmd.", ".lmd.", ".lmd.", ".lmd.", "..d.."];
const CRYSTAL_AT = [3, 7];

// ===== icicle projectile (packs/RP/entity/ice_ball.entity.json): a 3D icicle that flies point first =====
// Four boxes getting thinner toward the tip. Forward is -z (north) in Bedrock entity models; the client entity
// turns the bone with the projectile's rotation (like the vanilla arrow). Box UV on a 32x32 texture.
const ICICLE_Y = 3; // lift so it flies at the middle of the 0.4 block collision box
const ICICLE_CUBES = [
  // [size (x = y), length (z), z start, uv]
  [4, 4, 2, [0, 0]],
  [3, 4, -2, [0, 8]],
  [2, 4, -6, [0, 16]],
  [1, 3, -9, [16, 16]],
];
function icicleGeometry() {
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_icicle", texture_width: 32, texture_height: 32 },
        bones: [
          {
            name: "icicle",
            pivot: [0, ICICLE_Y, 0],
            cubes: ICICLE_CUBES.map(([s, len, z, uv]) => ({ origin: [-s / 2, ICICLE_Y - s / 2, z], size: [s, s, len], uv })),
          },
        ],
      },
    ],
  };
}
// Glassy ice: each box's UV area gets lighter toward the tip, with white streaks along the length and a few cyan flecks.
const ICICLE_SHADES = [
  ["#4a9ae0", "#6cb8ee", "#8fd0ff"],
  ["#6cb8ee", "#8fd0ff", "#b4e2ff"],
  ["#8fd0ff", "#b4e2ff", "#d2f0ff"],
  ["#d2f0ff", "#e8f8ff", "#ffffff"],
];
function icicleTexture() {
  const img = new Img(32, 32);
  ICICLE_CUBES.forEach(([s, len, , [u, v]], i) => {
    const w = 2 * (len + s), h = len + s;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n = speck(x + u, y + v, 4);
        let c = ICICLE_SHADES[i][n % 3];
        if (n % 7 === 0) c = "#ffffff"; // glints
        else if (n % 13 === 0) c = "#5fe0ff"; // cyan flecks
        if ((x + i) % 4 === 0 && y >= s) c = "#e8f8ff"; // streaks along the sides
        img.set(u + x, v + y, c);
      }
  });
  return img;
}

// ===== ice shard particle sprites (packs/RP/particles: textures/particle/elem_ice_shards) =====
// 48x8, six 8x8 sprites, drawn pale so the particles' tint colours them:
// 0 long shard, 1 chip, 2 frost crystal, 3 glint star, 4 tiny sparkle, 5 soft mist puff (partly transparent).
const SPRITE_PAL = { W: [255, 255, 255, 255], L: [228, 246, 255, 255], M: [190, 228, 255, 255], E: [150, 205, 245, 210], g: [255, 255, 255, 150] };
const SPRITES = [
  [".......W", "......WL", ".....WLM", "....WLM.", "...WLM..", "..WLM...", ".WLM....", "LME....."],
  ["........", "...W....", "..WLW...", "..WLLM..", ".WLLMM..", ".LLMMME.", "..EEE...", "........"],
  ["...W....", "..WLM...", ".WLLMM..", ".WLMMM..", ".LLMME..", ".LMME...", "..ME....", "...E...."],
  ["...W....", "...W....", "..gWg...", "WWWWWWW.", "..gWg...", "...W....", "...W....", "........"],
  ["........", "........", "...W....", "..gWg...", "...W....", "........", "........", "........"],
];
function shardSprites() {
  const img = new Img(48, 8);
  SPRITES.forEach((rows, i) => rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && img.set(i * 8 + x, y, SPRITE_PAL[ch]))));
  // 5: a soft round puff, alpha falling off from the middle
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4) / 4;
      if (d < 1) img.set(40 + x, y, [235, 248, 255, Math.round(200 * (1 - d) ** 1.5)]);
    }
  return img;
}

export default {
  id: "ice",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  cape: CAPE,
  // icicles hanging from a frosty top edge, an ice crystal in the middle, a jagged ice hem with a sparkle or two
  capePattern(x, y, c) {
    if (y === 0) return c.hi2;
    const icicle = CAPE_ICICLES[x];
    if (y <= icicle) return y === icicle ? c.hi2 : c.frost;
    const [cx, cy] = CRYSTAL_AT;
    const row = CAPE_CRYSTAL[y - cy];
    const ch = row?.[x - cx];
    if (ch && ch !== ".") return ch === "l" ? c.hi2 : ch === "m" ? c.frost : c.deep;
    const hem = [1, 3, 2, 1, 2, 3, 1, 2, 3, 1][x];
    if (y > 15 - hem) return y === 15 ? c.hi2 : c.frost;
    if ((x === 1 && y === 9) || (x === 8 && y === 11)) return c.hi2;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[4], hem: [COLOURS[4], COLOURS[3]] },
  // an ice crystal pointing up, lit on the left
  emblem: ["...3....", "..332...", "..3321..", "..3321..", "..3321..", "...21...", "........"],
  eyes: ["#4fb4ff", "#bfe8ff"],
  // Extra files only Ice has: the icicle projectile's texture and model, and the shard sprites its particles use.
  extras() {
    savePng(icicleTexture(), path.join(RP, "textures", "items", "ice_icicle.png"));
    saveJson(icicleGeometry(), path.join(RP, "models", "entity", "elem_icicle.geo.json"));
    savePng(shardSprites(), path.join(RP, "textures", "particle", "elem_ice_shards.png"));
  },
};
