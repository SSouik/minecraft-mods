// Ninja Pack texture generator. Draws every PNG of the add-on as pixel art.
// Run from anywhere:  node Ninja-Pack/art/make-textures.mjs
// Recolour: change the colours below and run it again (it overwrites the PNGs).
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// ===== COLOURS =====
// Element colours: [main, highlight] (used for kunai tips, katana edges, pack icon)
const ELEMENTS = {
  ink: ["#2a1f4a", "#5b4a8f"],
  poison: ["#3c9a24", "#5bd13a"],
  fire: ["#ff7a1a", "#ffd23a"],
  ice: ["#a6e0ff", "#ffffff"],
};
// Outfit
const OUTLINE = "#07080d";
const NAVY = "#15182a"; // base cloth
const NAVY_SHADE = "#232842"; // texture / folds
const NAVY_LIGHT = "#31385a"; // highlights
const COLLAR = "#4a5380"; // crossed collar, wrist and shin wraps
const SASH = "#b3262e";
const SASH_DARK = "#7a1820";
const SKIN = "#c69c6d"; // only in the hood icon
const EYE_WHITE = "#ffffff";
const EYE = "#3b2a6a";
const TABI = "#2b2d38";
const TABI_LIGHT = "#3d404f";
const TABI_WRAP = "#6b6f80";
const TABI_SOLE = "#15161c";
// Weapons
const METAL_DARK = "#4b4f5a";
const METAL = "#8a8f9b";
const BLADE_DARK = "#7c818d";
const BLADE = "#b9bec8";
const BLADE_LIGHT = "#eef1f6";
const WRAP_DARK = "#1d1d28";
const WRAP_LIGHT = "#5a6078";
const HANDLE_DIAMOND = "#d9d2b4";
const GOLD = "#e8b828";
const GOLD_DARK = "#a87a12";
// Backgrounds of the pack icon and preview
const BG = "#15182a";
const BG_FRAME = "#31385a";
const PREVIEW_BG = "#1b1e2e";
const PREVIEW_SLOT = "#2a2f48";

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
  clear(x, y) {
    this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4);
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  // Draw another image on top (transparent pixels skipped), scaled and optionally mirrored.
  blit(src, ox, oy, scale = 1, mirror = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(mirror ? src.w - 1 - x : x, y);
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
// Deterministic "random" 0..1 per pixel, for cloth texture
const noise = (x, y, seed = 0) => {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const cloth = (x, y, seed = 1) => (noise(x, y, seed) < 0.14 ? NAVY_SHADE : NAVY);

// ===== item icons (16x16) =====
const OUTFIT_PAL = {
  o: OUTLINE, N: NAVY, M: NAVY_SHADE, H: NAVY_LIGHT, C: COLLAR, R: SASH, r: SASH_DARK,
  s: SKIN, W: EYE_WHITE, k: EYE,
  G: TABI, g: TABI_LIGHT, L: TABI_WRAP, S: TABI_SOLE,
};
const HOOD = [
  "................",
  "....oooooooo....",
  "...oHHMMMMMNo...",
  "..oHMNNNNNNNMo..",
  "..oHNNNNNNNNNo..",
  "..oMNNNNNNNNNo..",
  "..oNssssssssNo..",
  "..oNsWkssksWNo..",
  "..oMMMMMMMMMMo..",
  "..oNNNNNNNNNNo..",
  "..oNNNNNNNNNMo..",
  "...oNNNNNNNMo...",
  "....oooooooo....",
  "................",
  "................",
  "................",
];
const GI = [
  "................",
  ".ooooCooooCoooo.",
  "oHMNNNCooCNNNMNo",
  "oHMNNNNCCNNNNMNo",
  "oHMNNNNNCCNNNMNo",
  "oooHNNNNNCNNNooo",
  "..oHNNNNNCNNNo..",
  "..oHNNNNNNCNNo..",
  "..oHNNNNNNNCNo..",
  "..oRRRRRRRRRRo..",
  "..orrrrrrrrrro..",
  "..oHRNNNNNNMNo..",
  "..oHrNNNNNNMNo..",
  "..oHMNNNNNNMNo..",
  "..oooooooooooo..",
  "................",
];
const PANTS = [
  "................",
  "..oooooooooooo..",
  "..oRRRRRRRRRRo..",
  "..orrrrrrrrrro..",
  "..oHNNNNNNNNMo..",
  "..oHNNNooNNNMo..",
  "..oHNNo..oNNMo..",
  "..oHNNo..oNNMo..",
  "..oCCCo..oCCCo..",
  "..oHNNo..oNNMo..",
  "..oCCCo..oCCCo..",
  "..oHNNo..oNNMo..",
  "..oCCCo..oCCCo..",
  "..oooo....oooo..",
  "................",
  "................",
];
const TABI_ICON = [
  "................",
  "................",
  ".oooo....oooo...",
  ".ogGo....ogGo...",
  ".oLLo....oLLo...",
  ".ogGo....ogGo...",
  ".oLLo....oLLo...",
  ".ogGo....ogGo...",
  ".oLLo....oLLo...",
  ".ogGGoo..ogGGoo.",
  ".ogGGGGo.ogGGGGo",
  ".ogGGoGo.ogGGoGo",
  ".oSSSoSo.oSSSoSo",
  ".ooooooo.ooooooo",
  "................",
  "................",
];

// Diagonal helpers: bottom-left (0,15) -> top-right (15,0).
// u = distance along the diagonal (0..15), v = sideways offset (v < 0 = upper-left side).
const diag = (x, y) => ({ u: (x + 15 - y) / 2, v: x + y - 15 });

function kunaiIcon([el, elLight]) {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const { u, v } = diag(x, y);
      let c = null;
      // ring pommel: 3x3 ring around (2,13) with a hole
      const dx = x - 2, dy = y - 13;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) c = (dx + dy < 0) ? METAL : METAL_DARK;
      // wrapped grip
      else if (u >= 3.5 && u <= 6.5 && Math.abs(v) <= 1) c = Math.round(u * 2) % 2 === 0 ? WRAP_LIGHT : WRAP_DARK;
      // guard
      else if (u >= 7 && u <= 7.5 && Math.abs(v) <= 2) c = METAL_DARK;
      // leaf blade
      else if (u >= 8 && u <= 14.5) {
        const width = u < 10.5 ? 1 + (u >= 9 ? 1 : 0) : u < 12.5 ? 2 - (u >= 11.5 ? 1 : 0) : u < 14 ? 1 : 0;
        if (Math.abs(v) <= width) {
          if (u >= 12) c = v < 0 || u >= 14 ? elLight : el;
          else c = v < 0 ? BLADE_LIGHT : v === 0 ? BLADE : BLADE_DARK;
        }
      }
      if (c) img.set(x, y, c);
    }
  return img;
}

function katanaIcon([el, elLight]) {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const { u, v } = diag(x, y);
      let c = null;
      // tsuba: gold square around (5,10)
      const dx = x - 5, dy = y - 10;
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) c = Math.abs(dx) + Math.abs(dy) === 2 ? GOLD_DARK : GOLD;
      // pommel
      else if (u <= 1 && (v === 0 || v === 1)) c = METAL_DARK;
      // handle with diamond wrap (v = 0 and 1 make a 2-wide diagonal)
      else if (u > 1 && u < 4.5 && (v === 0 || v === 1)) c = (Math.floor(u) + v) % 2 === 0 ? HANDLE_DIAMOND : WRAP_DARK;
      // blade: back on v = c, glowing edge on v = c + 1; curves up near the tip
      else if (u >= 6.5 && u <= 15) {
        const bend = u >= 12 ? -1 : 0;
        if (v === bend) c = u >= 14.5 ? elLight : Math.round(u * 2) % 3 === 0 ? BLADE_LIGHT : BLADE;
        else if (v === bend + 1 && u <= 14) c = u >= 9 && Math.round(u * 2) % 4 === 1 ? elLight : el;
        else if (v === bend - 1 && u >= 7.5 && u <= 13.5) c = BLADE_LIGHT;
      }
      if (c) img.set(x, y, c);
    }
  return img;
}

// ===== armor layers (64x32, humanoid armor UV) =====
// Box at (u,v) size (w,h,d): returns the six face rectangles.
function faces(u, v, w, h, d) {
  return {
    top: [u + d, v, w, d],
    bottom: [u + d + w, v, w, d],
    right: [u, v + d, d, h],
    front: [u + d, v + d, w, h],
    left: [u + d + w, v + d, d, h],
    back: [u + 2 * d + w, v + d, w, h],
  };
}
const SIDES = ["right", "front", "left", "back"];
// Fill a face; fn(x, y, fx, fy) returns a colour (fx, fy = position inside the face)
function paint(img, [x0, y0, w, h], fn) {
  for (let fy = 0; fy < h; fy++)
    for (let fx = 0; fx < w; fx++) {
      const c = fn(x0 + fx, y0 + fy, fx, fy);
      if (c) img.set(x0 + fx, y0 + fy, c);
    }
}
const HEAD = faces(0, 0, 8, 8, 8);
const BODY = faces(16, 16, 8, 12, 4);
const ARM = faces(40, 16, 4, 12, 4);
const LEG = faces(0, 16, 4, 12, 4);

function armorLayer1() {
  const img = new Img(64, 32);
  // Hood: every face but the bottom (neck), eye slit in the front.
  for (const f of ["top", ...SIDES]) paint(img, HEAD[f], (x, y, fx, fy) => (fy === 0 && f !== "top" ? NAVY_LIGHT : cloth(x, y)));
  paint(img, HEAD.front, (x, y, fx, fy) => {
    if (fy === 3 || fy === 4) return fx >= 1 && fx <= 6 ? null : NAVY; // eye slit (cut out below)
    if (fy === 5) return NAVY_SHADE; // top fold of the mask
    if (fy === 0) return NAVY_LIGHT;
    return cloth(x, y);
  });
  // Hood knot on the back
  paint(img, HEAD.back, (x, y, fx, fy) => (fy === 2 && fx >= 3 && fx <= 4 ? NAVY_LIGHT : fy === 3 && (fx === 2 || fx === 5) ? NAVY_LIGHT : null));

  // Gi: body box, crossed collar on the front, red sash on all sides at rows 8-9
  for (const f of ["top", ...SIDES]) paint(img, BODY[f], (x, y) => cloth(x, y, 2));
  paint(img, BODY.top, (x, y, fx, fy) => (fx >= 3 && fx <= 4 && fy >= 1 && fy <= 2 ? OUTLINE : null)); // neck hole
  paint(img, BODY.front, (x, y, fx, fy) => {
    if (fy === 8) return SASH;
    if (fy === 9) return SASH_DARK;
    if (fy < 8) {
      if (fy <= 2 && fx > fy && fx < 7 - fy) return OUTLINE; // inner V
      if (fx === fy || (fy <= 3 && fx === 7 - fy)) return COLLAR; // lapels
      if (fy > 3 && fx === fy && fx < 8) return COLLAR;
    }
    return null;
  });
  for (const f of ["right", "left", "back"]) paint(img, BODY[f], (x, y, fx, fy) => (fy === 8 ? SASH : fy === 9 ? SASH_DARK : null));
  // Sash knot tails hanging on the back
  paint(img, BODY.back, (x, y, fx, fy) => (fy >= 10 && (fx === 5 || fx === 6) ? (fy === 10 ? SASH : SASH_DARK) : null));

  // Arms: dark sleeves, lighter wrist wraps (rows 9-11 of the sides), open hand end (no bottom face)
  for (const f of ["top", ...SIDES]) paint(img, ARM[f], (x, y, fx, fy) => {
    if (f !== "top" && fy >= 9) return fy === 10 ? NAVY_LIGHT : COLLAR;
    if (f !== "top" && fy === 0) return NAVY_LIGHT;
    return cloth(x, y, 3);
  });

  // Boots (tabi): only the bottom 4 rows of the leg sides, plus the sole
  for (const f of SIDES) paint(img, LEG[f], (x, y, fx, fy) => {
    if (fy < 8) return null;
    if (fy === 11) return f === "front" && fx === 1 ? TABI_SOLE : TABI; // split toe on the front
    if (fy === 8) return TABI_WRAP;
    if (fy === 9) return TABI_LIGHT;
    return fx % 2 === 0 ? TABI_WRAP : TABI; // ankle wrap
  });
  paint(img, LEG.bottom, () => TABI_SOLE);

  // Cut the eye slit out (paint() only adds colour): rows 3-4, columns 1-6 of the hood front
  const [sx, sy] = HEAD.front;
  for (let i = 1; i <= 6; i++) for (const j of [3, 4]) img.clear(sx + i, sy + j);
  return img;
}

function armorLayer2() {
  const img = new Img(64, 32);
  // Waist: bottom 5 rows of the body sides (sash on top, dark below)
  for (const f of SIDES) paint(img, BODY[f], (x, y, fx, fy) => {
    if (fy < 7) return null;
    if (fy === 7) return SASH;
    if (fy === 8) return SASH_DARK;
    return cloth(x, y, 4);
  });
  // Legs: full height pants with lighter shin wraps (rows 6-10)
  paint(img, LEG.top, (x, y) => cloth(x, y, 5));
  for (const f of SIDES) paint(img, LEG[f], (x, y, fx, fy) => {
    if (fy >= 6 && fy <= 10) return (fy + (fx >> 1)) % 2 === 0 ? COLLAR : NAVY_SHADE;
    if (fy === 11) return NAVY;
    return cloth(x, y, 5);
  });
  return img;
}

// ===== kunai entity texture (32x32, vanilla arrows.png layout) =====
// 16x5 side strip at (0,0): pommel ring on the LEFT, blade tip on the RIGHT, centred on row 2.
// 5x5 end view at (0,5).
function kunaiEntity([el, elLight]) {
  const side = [
    "rrr.............",
    "r.r....gbbbbe...",
    "rrrwWwWgBBBBBeEE",
    "r.r....gddddde..",
    "rrr.............",
  ];
  const end = [
    ".....",
    "..m..",
    ".mEm.",
    "..m..",
    ".....",
  ];
  const pal = { r: METAL, g: METAL_DARK, w: WRAP_DARK, W: WRAP_LIGHT, b: BLADE_LIGHT, B: BLADE, d: BLADE_DARK, e: el, E: elLight, m: METAL };
  const img = new Img(32, 32);
  img.blit(fromGrid(side, pal), 0, 0);
  img.blit(fromGrid(end, pal), 0, 5);
  return img;
}

// ===== build everything =====
const items = path.join(RP, "textures", "items");
const icons = {};
icons.ninja_hood = fromGrid(HOOD, OUTFIT_PAL);
icons.ninja_gi = fromGrid(GI, OUTFIT_PAL);
icons.ninja_pants = fromGrid(PANTS, OUTFIT_PAL);
icons.ninja_tabi = fromGrid(TABI_ICON, OUTFIT_PAL);
for (const [name, colours] of Object.entries(ELEMENTS)) {
  icons[`${name}_kunai`] = kunaiIcon(colours);
  icons[`${name}_katana`] = katanaIcon(colours);
}
for (const [id, img] of Object.entries(icons)) savePng(img, path.join(items, `${id}.png`));

savePng(armorLayer1(), path.join(RP, "textures", "models", "armor", "ninja_1.png"));
savePng(armorLayer2(), path.join(RP, "textures", "models", "armor", "ninja_2.png"));

for (const [name, colours] of Object.entries(ELEMENTS))
  savePng(kunaiEntity(colours), path.join(RP, "textures", "entity", `${name}_kunai.png`));

// Pack icon: fire katana and ice kunai crossed on navy, 32x32 art scaled x4
const icon32 = new Img(32, 32);
icon32.rect(0, 0, 32, 32, BG_FRAME);
icon32.rect(1, 1, 30, 30, BG);
for (let y = 2; y < 30; y++) for (let x = 2; x < 30; x++) if (noise(x, y, 9) < 0.06) icon32.set(x, y, NAVY_SHADE);
icon32.blit(icons.ice_kunai, 0, 0, 2, true);
icon32.blit(icons.fire_katana, 0, 0, 2);
const icon128 = new Img(128, 128);
icon128.blit(icon32, 0, 0, 4);
savePng(icon128, path.join(BP, "pack_icon.png"));
savePng(icon128, path.join(RP, "pack_icon.png"));

// Preview: outfit row, kunai row, katana row; icons x4
const order = [
  ["ninja_hood", "ninja_gi", "ninja_pants", "ninja_tabi"],
  Object.keys(ELEMENTS).map((e) => `${e}_kunai`),
  Object.keys(ELEMENTS).map((e) => `${e}_katana`),
];
const S = 4, CELL = 16 * S, PAD = 8, GAP = 16;
const prev = new Img(4 * (CELL + 2 * PAD) + 5 * GAP, 3 * (CELL + 2 * PAD) + 4 * GAP);
prev.rect(0, 0, prev.w, prev.h, PREVIEW_BG);
order.forEach((row, r) =>
  row.forEach((id, c) => {
    const x = GAP + c * (CELL + 2 * PAD + GAP), y = GAP + r * (CELL + 2 * PAD + GAP);
    prev.rect(x, y, CELL + 2 * PAD, CELL + 2 * PAD, PREVIEW_SLOT);
    prev.blit(icons[id], x + PAD, y + PAD, S);
  }),
);
savePng(prev, path.join(ADDON, "ninja_preview.png"));
