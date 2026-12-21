// Aura RNG texture generator. Draws every PNG of the add-on as pixel art.
// Run from anywhere:  node Aura-RNG/art/make-textures.mjs
// Recolour: change the colours below and run it again (it overwrites the PNGs).
// The flame stream, smoke and fireball reuse vanilla textures (textures/particle/particles, textures/items/fireball).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// ===== COLOURS =====
// Element colours from the outside of a flame to its core: [outline, outer, middle, inner, core]
const ELEMENTS = {
  fire: ["#4a0f06", "#c4280f", "#ff7a1a", "#ffd23a", "#fff6c8"],
  ice: ["#1d4f80", "#4a9ae0", "#8fd0ff", "#d2f0ff", "#ffffff"],
  wind: ["#4d6270", "#9fb6c4", "#cfe0ea", "#eef7fb", "#ffffff"],
  poison: ["#22400c", "#3f8a16", "#6fcf2a", "#b6f05a", "#efffd0"],
  lightning: ["#6b4300", "#e0a000", "#ffd21f", "#fff27a", "#ffffff"],
  water: ["#0c2a5c", "#1f63c4", "#3f8ff0", "#8cc8ff", "#e8f6ff"],
};
// The hand holding the power
const HAND_OUTLINE = "#4a2e1a";
const HAND = "#e2b07f";
const HAND_SHADE = "#b98455";
// Backgrounds of the pack icon and preview
const BG = "#1a0c0a";
const BG_GLOW = "#3a140c";
const BG_FRAME = "#5a2010";
const PREVIEW_BG = "#1e1210";
const PREVIEW_SLOT = "#33201a";

// ===== paths =====
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ADDON = path.resolve(HERE, "..");
const RP = path.join(ADDON, "packs", "RP");
const BP = path.join(ADDON, "packs", "BP");

// ===== tiny image + PNG encoder =====
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};
class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
  }
  set(x, y, c) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const rgba = typeof c === "string" ? hex(c) : c;
    this.d.set(rgba, (y * this.w + x) * 4);
  }
  get(x, y) {
    const i = (y * this.w + x) * 4;
    return [...this.d.slice(i, i + 4)];
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  // Draw another image on top (transparent pixels skipped), scaled.
  blit(src, ox, oy, scale = 1) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c[3] === 0) continue;
        this.rect(ox + x * scale, oy + y * scale, scale, scale, c);
      }
  }
}
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function savePng(img, file) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) {
    raw[y * (img.w * 4 + 1)] = 0; // filter: none
    Buffer.from(img.d.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1);
  }
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
  console.log("wrote", path.relative(ADDON, file));
}
// Image from a character grid and a palette ('.' = transparent)
function fromGrid(rows, pal) {
  const img = new Img(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== img.w) throw new Error(`grid row ${y} is ${row.length} wide: ${row}`);
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      if (!pal[ch]) throw new Error(`no colour for '${ch}'`);
      img.set(x, y, pal[ch]);
    });
  });
  return img;
}

// ===== item icon (16x16): a flame rising from an open, cupped hand =====
// Flame: 0 = outline, 1 = outer, 2 = middle, 3 = inner, 4 = core
const FLAME = [
  "......0.........",
  ".....010...0....",
  ".....0110.010...",
  "..0..01210.0210.",
  ".010.0122100210.",
  ".0110012210121..",
  ".01210122212210.",
  ".01221223322210.",
  "..0122334322210.",
  "..0123344433210.",
  "...01234443210..",
  "....012343210...",
  ".....0122210....",
  "................",
  "................",
  "................",
];
// Open hand, palm up, seen from the side: thumb on the left, four fingers curling up on the right.
const HAND_GRID = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".............oo.",
  "............ohho",
  ".oo.........ohho",
  "ohho.......ohhho",
  "ohhhoooooooohhSo",
  ".oShhhhhhhhhhSo.",
  "..ooSSSSSSSSoo..",
];
function powerIcon(colours) {
  const img = new Img(16, 16);
  FLAME.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== ".") img.set(x, y, colours[Number(ch)]);
    }),
  );
  img.blit(fromGrid(HAND_GRID, { o: HAND_OUTLINE, h: HAND, S: HAND_SHADE }), 0, 0);
  return img;
}

// ===== a glowing orb (for the pack icon and preview), drawn at any size =====
function orb(size, colours, seed = 1) {
  const img = new Img(size, size);
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x - c, dy = y - c;
      // wobbly edge: flame tongues on top
      const angle = Math.atan2(dy, dx);
      const wobble = 1 + 0.12 * Math.sin(angle * 7 + seed) + (dy < 0 ? 0.25 * Math.max(0, -Math.sin(angle)) * Math.abs(Math.sin(angle * 4 + seed)) : 0);
      const r = Math.hypot(dx, dy) / (c * 0.78 * wobble);
      let k = r > 1 ? -1 : r > 0.92 ? 0 : r > 0.75 ? 1 : r > 0.55 ? 2 : r > 0.32 ? 3 : 4;
      if (k >= 0) img.set(x, y, colours[k]);
    }
  return img;
}

// ===== item icon (16x16): a small flame, so in your hand it looks like you hold a flame =====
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

// ===== item icons of the other elements (16x16), same style as the small flame =====
// Small shape in the middle, transparent around it. Digits = colour index (1 outer ... 4 core).
// outline: true draws colour 0 around the shape (needed for solid shapes, too busy for thin ones).
const SMALL_ICONS = {
  // ice crystal / snowflake
  ice: {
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
  },
  // a little whirlwind
  wind: {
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
  },
  // toxic bubbles
  poison: {
    outline: true,
    grid: [
      ".......22.",
      "...2..2432",
      "......2332",
      "..222..22.",
      ".23332....",
      "2343332...",
      "2433332...",
      "2333332...",
      ".23332....",
      "..222.....",
    ],
  },
  // lightning bolt
  lightning: {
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
  },
  // water droplet
  water: {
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
  },
};
function smallIcon({ grid, outline }, colours) {
  const w = grid[0].length + (outline ? 2 : 0);
  const h = grid.length + (outline ? 2 : 0);
  const ox = Math.ceil((16 - w) / 2) + (outline ? 1 : 0);
  const oy = Math.min(16 - h, Math.ceil((16 - h) / 2) + 1) + (outline ? 1 : 0);
  const img = new Img(16, 16);
  const filled = (x, y) => y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] !== ".";
  if (outline)
    for (let y = -1; y <= grid.length; y++)
      for (let x = -1; x <= grid[0].length; x++)
        if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) img.set(ox + x, oy + y, colours[0]);
  grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== ".") img.set(ox + x, oy + y, colours[Number(ch)]);
    }),
  );
  return img;
}

// ===== hooded capes (one per element) =====
// Cape colours. Every colour comes from ELEMENTS where it can; extra ones: fire shade, poison purple, lightning navy.
// base = main cloth, shade = folds/dither, lining = inside, trim = edges and rim, hi / hi2 = pattern highlights.
const CAPE_COLOURS = {
  fire: { base: "#c4280f", shade: "#9c1f0c", lining: "#4a0f06", trim: "#ff7a1a", hi: "#ffd23a", hi2: "#fff6c8" },
  ice: { base: "#8fd0ff", shade: "#7cc0f2", lining: "#1d4f80", trim: "#ffffff", hi: "#d2f0ff", hi2: "#ffffff" },
  wind: { base: "#dfeaf0", shade: "#cfdde6", lining: "#4d6270", trim: "#9fb6c4", hi: "#7f98a8", hi2: "#ffffff" },
  poison: { base: "#3f8a16", shade: "#357512", lining: "#22400c", trim: "#7a2d9c", hi: "#b6f05a", hi2: "#efffd0", purple2: "#b35ad6", bubble: "#4f9c1e" },
  lightning: { base: "#1a2350", shade: "#141b40", lining: "#0b1028", trim: "#e0a000", hi: "#ffd21f", hi2: "#fff27a" },
  water: { base: "#1f63c4", shade: "#1a56ad", lining: "#0c2a5c", trim: "#8cc8ff", hi: "#3f8ff0", hi2: "#e8f6ff" },
};

// Worn model: one geometry shared by all six capes (written to RP/models/entity/elem_cape.geo.json).
// Bones "body" and "head" have the same names as the player's bones, so the game moves them with the player
// (like vanilla armor and the elytra). Our cubes hang on child bones with our own names.
// Coordinates are model pixels: the player's head is x -4..4, y 24..32, z -4..4 (front of the face = -z);
// the body is x -4..4, y 12..24, z -2..2 (back = +z).
const CAPE_TEX_W = 64, CAPE_TEX_H = 64;
const CAPE_CUBES = {
  // A cape 10 wide, 16 long, 1 thick, just behind the back (the skin's jacket layer ends at z 2.25).
  elem_cape: [{ name: "cape", origin: [-5, 8, 2.5], size: [10, 16, 1], uv: [0, 0] }],
  // The hood: a box 11 wide around the head (1.5 pixels bigger than the head on every side, outside a helmet),
  // open at the front so the face stays visible. Rim = a band over the forehead.
  elem_hood: [
    { name: "hood_top", origin: [-5.5, 32.5, -5.5], size: [11, 1, 11], uv: [0, 18] },
    { name: "hood_back", origin: [-4.5, 23.5, 4.5], size: [9, 9, 1], uv: [0, 31] },
    { name: "hood_side_r", origin: [-5.5, 23.5, -5.5], size: [1, 9, 11], uv: [22, 31] },
    { name: "hood_side_l", origin: [4.5, 23.5, -5.5], size: [1, 9, 11], uv: [40, 0] },
    { name: "hood_rim", origin: [-4.5, 31.5, -5.5], size: [9, 1, 1], uv: [24, 0] },
  ],
};
function capeGeometry() {
  const cubes = (list) => list.map(({ origin, size, uv }) => ({ origin, size, uv }));
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_cape",
          texture_width: CAPE_TEX_W,
          texture_height: CAPE_TEX_H,
          visible_bounds_width: 2,
          visible_bounds_height: 2.5,
          visible_bounds_offset: [0, 1.25, 0],
        },
        bones: [
          { name: "body", pivot: [0, 24, 0] },
          // Pivot at the top edge of the cape, so the animation swings it out from the shoulders.
          { name: "elem_cape", parent: "body", pivot: [0, 24, 2.5], cubes: cubes(CAPE_CUBES.elem_cape) },
          { name: "head", parent: "body", pivot: [0, 24, 0] },
          { name: "elem_hood", parent: "head", pivot: [0, 24, 0], cubes: cubes(CAPE_CUBES.elem_hood) },
        ],
      },
    ],
  };
}

// Box UV: where each face of a cube sits in the texture (same layout as skins and armor).
// up = +y, down = -y, north = -z (front), south = +z (back), xneg = -x side, xpos = +x side.
function boxFaces([u, v], [w, h, d]) {
  return {
    up: [u + d, v, w, d],
    down: [u + d + w, v, w, d],
    xneg: [u, v + d, d, h],
    north: [u + d, v + d, w, h],
    xpos: [u + d + w, v + d, d, h],
    south: [u + 2 * d + w, v + d, w, h],
  };
}
// Little deterministic "random" for speckles.
const speck = (x, y, n) => ((x * 73856093) ^ (y * 19349663) ^ (n * 83492791)) >>> 0;

// What the outside of the cape looks like (10x16, seen from behind). Returns a colour per pixel.
const CAPE_PATTERNS = {
  fire(x, y, c) {
    // flames rising from the bottom edge, sparks above
    const H = [5, 8, 6, 10, 7, 9, 6, 10, 7, 5][x];
    const up = 15 - y;
    if (up < H * 0.45) return c.hi;
    if (up < H * 0.8) return c.trim;
    if (up < H) return (x + y) % 2 ? c.trim : c.base;
    if ((x === 2 && y === 3) || (x === 7 && y === 1) || (x === 5 && y === 5) || (x === 1 && y === 0)) return c.hi;
    return null;
  },
  ice(x, y, c) {
    // frost along the top, a snowflake in the middle, icy fringe at the bottom
    const top = [2, 1, 2, 3, 1, 2, 1, 3, 2, 1][x];
    if (y < top) return y === 0 ? c.hi2 : c.hi;
    const flake = SMALL_ICONS.ice.grid;
    const fx = x - 1, fy = y - 4;
    if (fy >= 0 && fy < flake.length && fx >= 0 && fx < flake[0].length && flake[fy][fx] !== ".") return Number(flake[fy][fx]) >= 3 ? c.hi2 : c.hi;
    const bottom = [2, 3, 1, 2, 3, 2, 1, 3, 2, 2][x];
    if (y > 15 - bottom) return y === 15 ? c.hi2 : c.hi;
    if ((x === 8 && y === 3) || (x === 1 && y === 13)) return c.hi2;
    return null;
  },
  wind(x, y, c) {
    // three wavy gusts and a curl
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
  poison(x, y, c) {
    // purple hem, bubbles of all sizes
    if (y >= 14) return y === 15 || x % 3 === 1 ? c.trim : c.purple2;
    if (y === 13 && x % 3 === 1) return c.trim; // drips
    const bubbles = [[3, 9, 2], [7, 5, 1.6], [2, 3, 1], [8, 11, 1], [5, 1, 0.8]];
    for (const [bx, by, r] of bubbles) {
      const d = Math.hypot(x - bx, y - by);
      if (d <= r - 0.6 && x === Math.floor(bx - r / 3) && y === Math.floor(by - r / 3)) return c.hi2; // shine
      if (d <= r + 0.2 && d > r - 0.8) return c.hi;
      if (d <= r - 0.8) return c.bubble;
    }
    return null;
  },
  lightning(x, y, c) {
    // a big bolt in the middle, zig-zag hem
    const bolt = SMALL_ICONS.lightning.grid;
    const bx = x - 2, by = y - 2;
    if (by >= 0 && by < bolt.length && bx >= 0 && bx < bolt[0].length && bolt[by][bx] !== ".") return bolt[by][bx] === "4" ? c.hi2 : c.hi;
    const zig = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1][x];
    if (y >= 13 + zig) return c.trim;
    if (y === 0) return c.trim;
    if ((x === 1 && y === 4) || (x === 8 && y === 8)) return c.hi2; // sparks
    return null;
  },
  water(x, y, c) {
    // rows of waves, lighter at the top
    for (const [y0, phase] of [[3, 0], [8, 3], [13, 1]]) {
      const crest = (x + phase) % 5;
      if (y === y0 && crest !== 4) return crest === 1 ? c.hi2 : c.trim;
      if (y === y0 - 1 && crest === 1) return c.hi2;
      if (y === y0 + 1) return c.hi;
    }
    if (y === 15) return c.trim;
    return null;
  },
};

// The texture: cape (outside pattern, inside lining) and hood (cloth with a trimmed edge around the face).
function capeTexture(id) {
  const c = CAPE_COLOURS[id];
  const img = new Img(CAPE_TEX_W, CAPE_TEX_H);
  const used = new Img(CAPE_TEX_W, CAPE_TEX_H); // to catch overlapping UVs
  const cloth = (x, y, n) => (speck(x, y, n) % 9 === 0 ? c.shade : c.base);
  const face = ([fu, fv, fw, fh], paint) => {
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        if (used.get(fu + x, fv + y)[3]) throw new Error(`cape UV overlap at ${fu + x},${fv + y}`);
        used.set(fu + x, fv + y, "#ffffff");
        img.set(fu + x, fv + y, paint(x, y, fw, fh));
      }
  };
  for (const cubes of Object.values(CAPE_CUBES))
    for (const cube of cubes) {
      const f = boxFaces(cube.uv, cube.size);
      const n = cube.name;
      if (n === "cape") {
        face(f.south, (x, y) => CAPE_PATTERNS[id](x, y, c) ?? cloth(x, y, 1));
        face(f.north, (x, y) => (speck(x, y, 2) % 11 === 0 ? c.shade : c.lining));
        for (const k of ["up", "down", "xneg", "xpos"]) face(f[k], () => c.trim);
      } else if (n === "hood_rim") {
        for (const k of Object.keys(f)) face(f[k], () => c.trim);
      } else if (n === "hood_top") {
        face(f.up, (x, y) => (x === 5 ? c.trim : cloth(x, y, 3))); // a stripe over the top
        face(f.down, () => c.lining);
        face(f.north, () => c.trim);
        for (const k of ["south", "xneg", "xpos"]) face(f[k], (x, y) => cloth(x, y, 4));
      } else if (n === "hood_back") {
        face(f.south, (x, y, w, h) => (y === h - 1 ? c.trim : cloth(x, y, 5)));
        face(f.north, () => c.lining);
        for (const k of ["up", "down", "xneg", "xpos"]) face(f[k], () => c.trim);
      } else {
        // hood sides: the column next to the face is the trim, so the face is framed; bottom row trim too
        // -x face: the front (-z) end is on its right; +x face: on its left.
        face(f.xneg, (x, y, w, h) => (x === w - 1 || y === h - 1 ? c.trim : cloth(x, y, 6)));
        face(f.xpos, (x, y, w, h) => (x === 0 || y === h - 1 ? c.trim : cloth(x, y, 7)));
        for (const k of ["up", "down", "north", "south"]) face(f[k], () => c.trim);
      }
    }
  return img;
}

// Item icon (16x16): a hooded cape seen from the front, open hood, element trim along the hem and a small badge.
// o outline, b cloth, d fold, s inside of the hood (dark), t trim, e badge
const CAPE_ICON = [
  "................",
  "......oooo......",
  ".....obbbbo.....",
  "....obbbbbbo....",
  "....obssssbo....",
  "....obssssbo....",
  "....obbssbbo....",
  "...obtbbbbtbo...",
  "..obbtbeebtbbo..",
  "..obdtbeebtdbo..",
  ".obbdtbbbbtdbbo.",
  ".obdbtbbbbtbdbo.",
  ".obdbtbbbbtbdbo.",
  ".obdbtbbbbtbdbo.",
  ".ottttttttttttto",
  "..oooooooooooo..",
];
// Per element: the outline colour and two hem colours that alternate along the bottom.
const CAPE_ICON_EXTRA = {
  fire: { outline: ELEMENTS.fire[0], badge: ELEMENTS.fire[3], hem: [ELEMENTS.fire[2], ELEMENTS.fire[3]] },
  ice: { outline: ELEMENTS.ice[0], badge: ELEMENTS.ice[4], hem: [ELEMENTS.ice[4], ELEMENTS.ice[3]] },
  wind: { outline: ELEMENTS.wind[0], badge: ELEMENTS.wind[1], hem: [ELEMENTS.wind[1], ELEMENTS.wind[4]] },
  poison: { outline: ELEMENTS.poison[0], badge: ELEMENTS.poison[3], hem: [CAPE_COLOURS.poison.trim, CAPE_COLOURS.poison.purple2] },
  lightning: { outline: "#05081a", badge: ELEMENTS.lightning[2], hem: [ELEMENTS.lightning[2], ELEMENTS.lightning[1]] },
  water: { outline: ELEMENTS.water[0], badge: ELEMENTS.water[4], hem: [ELEMENTS.water[3], ELEMENTS.water[4]] },
};
function capeIcon(id) {
  const c = CAPE_COLOURS[id];
  const e = CAPE_ICON_EXTRA[id];
  const img = new Img(16, 16);
  CAPE_ICON.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = {
        o: e.outline,
        b: c.base,
        d: c.shade === c.base ? c.lining : c.shade,
        s: c.lining,
        t: y === 14 ? e.hem[x % 2] : c.trim,
        e: e.badge,
      }[ch];
      if (col) img.set(x, y, col);
    }),
  );
  return img;
}

// ===== build everything =====
// The big hand-and-flame art is for the pack icon and preview; the item itself is a small flame.
const icon = powerIcon(ELEMENTS.fire);
savePng(smallFlameIcon(ELEMENTS.fire), path.join(RP, "textures", "items", "fire_power.png"));
const itemIcons = { fire: smallFlameIcon(ELEMENTS.fire) };
for (const [id, shape] of Object.entries(SMALL_ICONS)) {
  itemIcons[id] = smallIcon(shape, ELEMENTS[id]);
  savePng(itemIcons[id], path.join(RP, "textures", "items", `${id}_power.png`));
}

// Capes: item icon, worn texture, and the shared geometry
const capeIcons = {};
for (const id of Object.keys(CAPE_COLOURS)) {
  capeIcons[id] = capeIcon(id);
  savePng(capeIcons[id], path.join(RP, "textures", "items", `${id}_cape.png`));
  savePng(capeTexture(id), path.join(RP, "textures", "models", "armor", `${id}_cape.png`));
}
{
  const file = path.join(RP, "models", "entity", "elem_cape.geo.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(capeGeometry(), null, 2) + "\n");
  console.log("wrote", path.relative(ADDON, file));
}

// Pack icon: dark ember background, glowing hand icon, 32x32 art scaled x4
const icon32 = new Img(32, 32);
icon32.rect(0, 0, 32, 32, BG_FRAME);
icon32.rect(1, 1, 30, 30, BG);
for (let y = 1; y < 31; y++)
  for (let x = 1; x < 31; x++) if (Math.hypot(x - 15.5, y - 13) < 12 && (x + y) % 2 === 0) icon32.set(x, y, BG_GLOW);
icon32.blit(icon, 0, 0, 2);
const icon128 = new Img(128, 128);
icon128.blit(icon32, 0, 0, 4);
savePng(icon128, path.join(BP, "pack_icon.png"));
savePng(icon128, path.join(RP, "pack_icon.png"));

// Preview: the item icon, a flame stream and a fireball, x4; below, the six power items x2
const S = 4, PAD = 8, GAP = 16;
const ROW2 = 16 * 2 + 8; // icon slot size in the second row
const prev = new Img(GAP * 2 + (16 * S + 2 * PAD) * 3 + GAP * 2, 16 * S + 2 * PAD + 2 * GAP + 2 * ROW2 + 2 * GAP);
prev.rect(0, 0, prev.w, prev.h, PREVIEW_BG);
const slot = (i) => GAP + i * (16 * S + 2 * PAD + GAP);
for (let i = 0; i < 3; i++) prev.rect(slot(i), GAP, 16 * S + 2 * PAD, 16 * S + 2 * PAD, PREVIEW_SLOT);
prev.blit(icon, slot(0) + PAD, GAP + PAD, S);
// stream: a widening cone of little flame puffs
const stream = new Img(16, 16);
const F = ELEMENTS.fire;
for (let x = 0; x < 16; x++) {
  const half = 0.6 + x * 0.32;
  for (let y = 0; y < 16; y++) {
    const d = Math.abs(y - 8) / half;
    if (d > 1) continue;
    const wave = (x * 3 + y * 5) % 7 === 0;
    const k = wave ? 0 : x < 4 ? 4 - Math.floor(d * 2) : x < 9 ? 3 - Math.floor(d * 2) : x < 13 ? 2 - Math.floor(d * 1.5) : 1 - Math.floor(d);
    if (k >= 1) stream.set(x, y, F[Math.min(4, k)]);
  }
}
prev.blit(stream, slot(1) + PAD, GAP + PAD, S);
prev.blit(orb(16, F, 2), slot(2) + PAD, GAP + PAD, S);
const icons = Object.values(itemIcons);
const row2Gap = Math.floor((prev.w - 2 * GAP - icons.length * ROW2) / (icons.length - 1));
const row2Y = GAP + 16 * S + 2 * PAD + GAP;
icons.forEach((ic, i) => {
  const x = GAP + i * (ROW2 + row2Gap);
  prev.rect(x, row2Y, ROW2, ROW2, PREVIEW_SLOT);
  prev.blit(ic, x + 4, row2Y + 4, 2);
});
// third row: the six capes
const row3Y = row2Y + ROW2 + GAP;
Object.values(capeIcons).forEach((ic, i) => {
  const x = GAP + i * (ROW2 + row2Gap);
  prev.rect(x, row3Y, ROW2, ROW2, PREVIEW_SLOT);
  prev.blit(ic, x + 4, row3Y + 4, 2);
});
savePng(prev, path.join(ADDON, "aura_preview.png"));
