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

// ===== build everything =====
// The big hand-and-flame art is for the pack icon and preview; the item itself is a small flame.
const icon = powerIcon(ELEMENTS.fire);
savePng(smallFlameIcon(ELEMENTS.fire), path.join(RP, "textures", "items", "fire_power.png"));
const itemIcons = { fire: smallFlameIcon(ELEMENTS.fire) };
for (const [id, shape] of Object.entries(SMALL_ICONS)) {
  itemIcons[id] = smallIcon(shape, ELEMENTS[id]);
  savePng(itemIcons[id], path.join(RP, "textures", "items", `${id}_power.png`));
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
const prev = new Img(GAP * 2 + (16 * S + 2 * PAD) * 3 + GAP * 2, 16 * S + 2 * PAD + 2 * GAP + ROW2 + GAP);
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
savePng(prev, path.join(ADDON, "aura_preview.png"));
