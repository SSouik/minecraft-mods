// Shared pieces of the Souls RNG texture generator: paths, a tiny image class, the PNG encoder,
// grid helpers and the small-icon drawer every element uses. No dependencies.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// ===== paths =====
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ADDON = path.resolve(HERE, "..");
export const RP = path.join(ADDON, "packs", "RP");
export const BP = path.join(ADDON, "packs", "BP");

// ===== tiny image + PNG encoder =====
export const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};
export class Img {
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
export function savePng(img, file) {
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
/** Writes a JSON file (geometry) the same way every time: 2-space indent and a final newline. */
export function saveJson(data, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log("wrote", path.relative(ADDON, file));
}
// Image from a character grid and a palette ('.' = transparent)
export function fromGrid(rows, pal) {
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
// Little deterministic "random" for speckles.
export const speck = (x, y, n) => ((x * 73856093) ^ (y * 19349663) ^ (n * 83492791)) >>> 0;

// ===== power item icons (16x16): a small shape in the middle, transparent around it =====
// Digits = colour index into the element's colours (0 outline, 1 outer ... 4 core).
// outline: true draws colour 0 around the shape (needed for solid shapes, too busy for thin ones).
export function smallIcon({ grid, outline }, colours) {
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
