// Ice: colours and looks for art/make-textures.mjs, plus the icicle projectile and the ice shard particle sprites. Fields: see AGENTS.md in this folder.
// Ice, not snow (reworked 2026-12-21): icicles, glassy shards and frost crystals.
import path from "node:path";
import { fromGrid, Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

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

// Weapon icon (16x16): the Icicle Spear, a long thin spear made of ice from end to end, held diagonally like vanilla
// tools (butt bottom-left, tip top-right). A long tapering icicle head (white lit edge, pale and cyan body, deep blue
// shaded edge, glints), a small frozen crossbar where head meets shaft, a slim shaft of clear blue ice with frosty white
// bands round the grip, and a pointed icy butt.
// o outline, W white, C pale ice, M mid ice, B deep blue, Y cyan, F frost, G glassy; shaft: L light, S dark
const SPEAR = [
  ".............ooW",
  "............oWCo",
  "..........ooWCBo",
  ".........oWWMBo.",
  ".....oo.oWCYBo..",
  "....oYFoWYMBo...",
  ".....oFGCBoo....",
  "......oYGo......",
  ".....oLSFYo.....",
  "....oLSooo......",
  "...oWFo.........",
  "..oLSo..........",
  ".oWFo...........",
  "oLSo............",
  "WCo.............",
  "Co..............",
];
const SPEAR_COLOURS = {
  o: "#163f6b", W: "#ffffff", C: "#d2f0ff", M: "#8fd0ff", B: "#4a9ae0", Y: "#5fe0ff", F: "#e8f8ff", G: "#b4e2ff",
  L: "#8fd0ff", S: "#4a9ae0",
};

// ===== Icicle Spear held model (packs/RP/attachables/ice_spear.json): the spear in 3D, in the hand =====
// Held, Bedrock draws a 16x16 icon extruded like a short sword; this model makes it a long spear held like the trident.
// Same frame as vanilla geometry.trident (pivot 0, 24, 0; shaft along +y, head at the top, bone bound to the hand
// with q.item_slot_to_bone_name) so the trident's hold transforms (animations/elem_weapon.animation.json) fit it.
// The bone is called "weapon" so every long weapon can share those animations.
// Each cube: [part, bottom y, height, thickness (x = z), shade]. Point at y 32, butt at y -7: 39 px = about 2.4 blocks
// (the trident is 31 px, -3..28). The hand holds the frosty grip (y 2..10), where the trident is held.
const SPEAR_MODEL_CUBES = [
  ["butt_tip", -7, 1, 0.5, "white"],
  ["butt", -6, 2, 1, "ice"],
  ["butt_cap", -4, 2, 1.5, "frost"],
  ["shaft", -2, 24, 1, "shaft"],
  ["grip", 2, 8, 1.5, "grip"],
  ["head_1", 22, 2, 2.5, "head1"],
  ["head_2", 24, 2, 2, "head2"],
  ["head_3", 26, 2, 1.5, "head3"],
  ["head_4", 28, 2, 1, "head4"],
  ["head_5", 30, 2, 0.5, "white"],
];
// The frozen crossbar where head meets shaft: two flat bars in a cross, [bottom y, size x, size z].
const SPEAR_CROSSBAR = [
  [21, 4, 1.5],
  [21, 1.5, 4],
];
// Per face: [north, east, south, west] = lit, pale, cyan, deep shadow; [up, down].
const SPEAR_SHADES = {
  white: [["#ffffff", "#e8f8ff", "#d2f0ff", "#b4e2ff"], ["#ffffff", "#d2f0ff"]],
  frost: [["#ffffff", "#e8f8ff", "#d2f0ff", "#8fd0ff"], ["#ffffff", "#8fd0ff"]],
  ice: [["#b4e2ff", "#8fd0ff", "#5fe0ff", "#4a9ae0"], ["#d2f0ff", "#4a9ae0"]],
  shaft: [["#8fd0ff", "#6cb8ee", "#4a9ae0", "#2f74b8"], ["#b4e2ff", "#2f74b8"]],
  grip: [["#ffffff", "#e8f8ff", "#d2f0ff", "#b4e2ff"], ["#ffffff", "#8fd0ff"]],
  head1: [["#b4e2ff", "#8fd0ff", "#5fe0ff", "#2f74b8"], ["#d2f0ff", "#2f74b8"]],
  head2: [["#d2f0ff", "#8fd0ff", "#5fe0ff", "#4a9ae0"], ["#e8f8ff", "#4a9ae0"]],
  head3: [["#e8f8ff", "#b4e2ff", "#8fd0ff", "#4a9ae0"], ["#ffffff", "#4a9ae0"]],
  head4: [["#ffffff", "#d2f0ff", "#b4e2ff", "#6cb8ee"], ["#ffffff", "#6cb8ee"]],
};
const SPEAR_TEX_W = 64, SPEAR_TEX_H = 32; // texture size
// Lays every cube's six faces out on the texture: four side strips side by side (each round(thickness) px wide,
// height px tall), then the top and bottom squares. Returns [{ cube, faces: { north: [u, v, w, h], ... } }].
function spearModelLayout() {
  const cubes = [
    ...SPEAR_MODEL_CUBES.map(([name, y, h, s, shade]) => ({ name, origin: [-s / 2, y, -s / 2], size: [s, h, s], shade })),
    ...SPEAR_CROSSBAR.map(([y, sx, sz], i) => ({ name: `crossbar_${i}`, origin: [-sx / 2, y, -sz / 2], size: [sx, 1, sz], shade: "frost" })),
  ];
  let u = 0, v = 0, rowH = 0;
  return cubes.map((cube) => {
    const [sx, h, sz] = cube.size;
    const wx = Math.max(1, Math.round(sx)), wz = Math.max(1, Math.round(sz));
    const width = 2 * (wx + wz) + wx * 2;
    if (u + width > SPEAR_TEX_W) (u = 0), (v += rowH), (rowH = 0);
    const faces = {
      north: [u, v, wx, h],
      east: [u + wx, v, wz, h],
      south: [u + wx + wz, v, wx, h],
      west: [u + 2 * wx + wz, v, wz, h],
      up: [u + 2 * (wx + wz), v, wx, wz],
      down: [u + 2 * (wx + wz) + wx, v, wx, wz],
    };
    u += width;
    rowH = Math.max(rowH, h, wz);
    if (v + Math.max(h, wz) > SPEAR_TEX_H) throw new Error("spear model texture too small");
    return { cube, faces };
  });
}
function spearModelGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_ice_spear", texture_width: SPEAR_TEX_W, texture_height: SPEAR_TEX_H },
        bones: [
          {
            name: "weapon",
            binding: "q.item_slot_to_bone_name(c.item_slot)",
            pivot: [0, 24, 0],
            cubes: spearModelLayout().map(({ cube, faces }) => ({
              origin: cube.origin,
              size: cube.size,
              uv: Object.fromEntries(Object.entries(faces).map(([f, [u, v, w, h]]) => [f, { uv: [u, v], uv_size: [w, h] }])),
            })),
          },
        ],
      },
    ],
  };
}
// Glassy ice: each face in its shade, glints and cyan flecks; the grip gets frosty white bands (2 white, 1 blue);
// the shaft a pale streak along the lit face.
function spearModelTexture() {
  const img = new Img(SPEAR_TEX_W, SPEAR_TEX_H);
  spearModelLayout().forEach(({ cube, faces }, i) => {
    const [sides, [up, down]] = SPEAR_SHADES[cube.shade];
    ["north", "east", "south", "west", "up", "down"].forEach((f, k) => {
      const [u, v, w, h] = faces[f];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let c = k < 4 ? sides[k] : k === 4 ? up : down;
          const n = speck(u + x, v + y, 9 + i);
          if (k < 4) {
            if (cube.shade === "grip" && y % 3 === 2) c = k < 2 ? "#8fd0ff" : "#4a9ae0";
            else if (cube.shade === "shaft" && n % 9 === 0) c = "#d2f0ff";
            else if (cube.shade.startsWith("head") && n % 7 === 0) c = k < 2 ? "#ffffff" : "#5fe0ff";
          }
          img.set(u + x, v + y, c);
        }
    });
  });
  return img;
}
// For checking the art: the texture and a flat front view of the model (north faces), for any scale.
export function spearModelPreview(scale = 8) {
  const tex = spearModelTexture();
  const layout = spearModelLayout();
  const view = new Img(12 * scale, 42 * scale);
  // y 32 at the top, -8 at the bottom; x -6..6
  const order = [...layout].sort((a, b) => a.cube.size[2] - b.cube.size[2]); // thicker in front
  for (const { cube, faces } of order) {
    const [u, v, w, h] = faces.north;
    const [ox, oy] = cube.origin;
    const [sx, sy] = cube.size;
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor(((sy * scale - 1 - py) / (sy * scale)) * h)));
        view.set(Math.round((ox + 6) * scale + px), Math.round((33 - oy - sy) * scale + py), c);
      }
  }
  const big = new Img(tex.w * scale, tex.h * scale);
  big.blit(tex, 0, 0, scale);
  return { texture: big, front: view };
}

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

// Ice spikes (elem:ice_spike block, Ice's special since 2026-12-23): a jagged spike of clear ice bursting from the
// ground, 27 px tall: a block model may span at most 30 px on each axis, tilted corners included (a 30 px
// spike failed to load in game, 2026-12-23). Bones: low (stub), mid (body and two leaning shards),
// top (the point); the block's state elem:grow shows low, then mid, then top as it shoots up.
function iceSpikeTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const r = speck(x, y, 21) % 9;
      // pale clear ice, darker blue towards the bottom, with white streaks running up the spike
      const deep = y / 15;
      let c = [Math.round(185 - 70 * deep), Math.round(228 - 45 * deep), 255, Math.round(190 + 30 * deep)];
      if (r === 0) c = [120, 185, 245, 215];
      if ((x + (y >> 2)) % 6 === 0 && speck(x, y, 5) % 4 !== 0) c = [245, 252, 255, 225];
      img.set(x, y, c);
    }
  return img;
}

function iceSpikeGeometry() {
  // [x, y, z, w, h, d] in px from the block's bottom centre; rotation = lean of a side shard.
  const cube = (x, y, z, w, h, d, rotation) => {
    const face = (fw, fh) => ({ uv: [0, 16 - Math.min(16, fh)], uv_size: [Math.min(16, fw), Math.min(16, fh)] });
    const c = {
      origin: [x - w / 2, y, z - d / 2],
      size: [w, h, d],
      uv: { north: face(w, h), south: face(w, h), east: face(d, h), west: face(d, h), up: face(w, d), down: face(w, d) },
    };
    if (rotation) Object.assign(c, { pivot: [x, y, z], rotation });
    return c;
  };
  const bone = (name, cubes) => ({ name, pivot: [0, 0, 0], cubes });
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_ice_spike", texture_width: 16, texture_height: 16, visible_bounds_width: 2, visible_bounds_height: 3, visible_bounds_offset: [0, 1, 0] },
        bones: [
          bone("low", [cube(0, 0, 0, 10, 6, 10), cube(3, 0, -2, 6, 4, 6)]),
          // the leaning shards start 2 px up, so their tilted bottom corners stay above the block's floor
          bone("mid", [cube(0, 6, 0, 7, 8, 7), cube(-4, 2, 3, 4, 10, 4, [22.5, 0, 22.5]), cube(4, 2, 3, 3, 8, 3, [22.5, 0, -22.5])]),
          bone("top", [cube(0, 14, 0, 5, 7, 5), cube(0, 21, 0, 3, 4, 3), cube(0, 25, 0, 1, 2, 1)]),
        ],
      },
    ],
  };
}

export default {
  id: "ice",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:ice_spear ("<id>_<weapon>"), icon textures/items/ice_spear.png.
  weapon: "spear",
  weaponIcon: () => fromGrid(SPEAR, SPEAR_COLOURS),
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
  // Extra files only Ice has: the icicle projectile's texture and model (no longer thrown since 2026-12-23), the shard
  // sprites its particles use, and the ice spike block.
  extras() {
    savePng(icicleTexture(), path.join(RP, "textures", "items", "ice_icicle.png"));
    saveJson(icicleGeometry(), path.join(RP, "models", "entity", "elem_icicle.geo.json"));
    savePng(shardSprites(), path.join(RP, "textures", "particle", "elem_ice_shards.png"));
    // the Icicle Spear's held model (attachable elem:ice_spear)
    savePng(spearModelTexture(), path.join(RP, "textures", "models", "elem_ice_spear.png"));
    saveJson(spearModelGeometry(), path.join(RP, "models", "entity", "elem_ice_spear.geo.json"));
    // the ice spikes of the special (block elem:ice_spike)
    savePng(iceSpikeTexture(), path.join(RP, "textures", "blocks", "ice_spike.png"));
    saveJson(iceSpikeGeometry(), path.join(RP, "models", "blocks", "ice_spike.geo.json"));
  },
};
