// Shared pieces of the Emberwood art generator: paths, a tiny image class, the PNG encoder,
// colour helpers, box-UV face maths (shared by the painters and the preview renderer). No dependencies.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// ===== paths =====
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ADDON = path.resolve(HERE, "..");
export const RP = path.join(ADDON, "packs", "RP");
export const BP = path.join(ADDON, "packs", "BP");

// ===== colours =====
export const hex = (h) => {
  if (Array.isArray(h)) return h.length === 4 ? h : [...h, 255];
  const n = parseInt(h.slice(1, 7), 16);
  const a = h.length > 7 ? parseInt(h.slice(7, 9), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
};
/** Mix two colours, t = 0 gives a, 1 gives b. */
export const mix = (a, b, t) => {
  a = hex(a);
  b = hex(b);
  return [0, 1, 2, 3].map((i) => Math.round(a[i] + (b[i] - a[i]) * Math.max(0, Math.min(1, t))));
};
/** Lighter (f > 0, towards white) or darker (f < 0, towards black). */
export const shade = (c, f) => (f > 0 ? mix(c, "#ffffff", f) : mix(c, "#000000", -f).map((v, i) => (i === 3 ? hex(c)[3] : v)));
/** Same colour, new alpha (0..255). */
export const alpha = (c, a) => [...hex(c).slice(0, 3), a];
// Little deterministic "random" (0..1) for speckles and noise.
export const rnd = (x, y, n = 0) => ((((x * 73856093) ^ (y * 19349663) ^ (n * 83492791)) >>> 0) % 1000) / 1000;

// ===== tiny image =====
export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
  }
  set(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    this.d.set(hex(c), (y * this.w + x) * 4);
  }
  /** Paint c over what is there, using c's alpha. */
  over(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const s = hex(c);
    const a = s[3] / 255;
    const d = this.get(x, y);
    const oa = a + (d[3] / 255) * (1 - a);
    const out = [0, 1, 2].map((i) => (oa ? Math.round((s[i] * a + d[i] * (d[3] / 255) * (1 - a)) / oa) : 0));
    this.d.set([...out, Math.round(oa * 255)], (y * this.w + x) * 4);
  }
  get(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) this.set(cx + x, cy + y, c);
  }
  /** Nearest-neighbour enlarged copy (for check images). bg fills transparent pixels. */
  scaled(k, bg) {
    const out = new Img(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) {
        const c = this.get(Math.floor(x / k), Math.floor(y / k));
        if (bg) {
          const b = typeof bg === "function" ? bg(x, y) : hex(bg);
          out.set(x, y, mix(b, [c[0], c[1], c[2], 255], c[3] / 255));
        } else out.set(x, y, c);
      }
    return out;
  }
  /** Draw another image on top at (ox, oy) (transparent pixels skipped). */
  blit(src, ox, oy) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c[3]) this.over(ox + x, oy + y, c);
      }
  }
}
/** Checkerboard background for check images, so transparency shows. */
export const checker = (x, y) => ((Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? [70, 70, 78, 255] : [95, 95, 104, 255]);

// ===== PNG =====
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
export function savePng(img, file, quiet = false) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) Buffer.from(img.d.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1);
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, png);
  if (!quiet) console.log("wrote", path.relative(ADDON, file));
}
/** Writes a JSON file the same way every time: 2-space indent and a final newline. */
export function saveJson(data, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log("wrote", path.relative(ADDON, file));
}

// ===== box UV =====
// Where each face of a box-UV cube sits in the texture (the skin layout every Minecraft mob uses),
// as [u, v, w, h]. Face names are model-space directions: north = -z (the front of a mob),
// south = +z, xneg = -x (a mob's right side), xpos = +x, up, down.
export function boxFaces([u, v], [w, h, d]) {
  return {
    up: [u + d, v, w, d],
    down: [u + d + w, v, w, d],
    xneg: [u, v + d, d, h],
    north: [u + d, v + d, w, h],
    xpos: [u + d + w, v + d, d, h],
    south: [u + 2 * d + w, v + d, w, h],
  };
}
// Per-face UV names in geometry JSON -> our model-space names (Bedrock's "east" face is model -x).
export const PER_FACE = { north: "north", south: "south", east: "xneg", west: "xpos", up: "up", down: "down" };

/**
 * Paints a box-UV cube: paint(face, x, y, w, h) returns the colour of pixel (x, y) of that face
 * (x left to right, y top to bottom as seen from outside; up/down: y = 0 at the back edge).
 */
export function paintBox(img, uv, size, paint) {
  const s = size.map((n) => Math.round(n));
  for (const [face, [fu, fv, fw, fh]] of Object.entries(boxFaces(uv, s)))
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) img.set(fu + x, fv + y, paint(face, x, y, fw, fh));
}
/** Paints a rectangle region with paint(x, y, w, h). */
export function paintRect(img, [u, v, w, h], paint) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.set(u + x, v + y, paint(x, y, w, h));
}
