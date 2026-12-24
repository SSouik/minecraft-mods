// Art for Cooper City Life (../../Cooper-City-Life): the townspeople and the Cooper Coin.
// Plain Node, no dependencies. Run: node Cooper-City-Core/art/make-people.mjs [--preview <folder>]
//
// Writes into Cooper-City-Life/packs/RP:
//   textures/entity/townsperson/look_<n>.png   64x64 skins (player layout: base layer + overlay layer), one per LOOKS entry
//   models/entity/townsperson.geo.json         geometry.furn_townsperson (a player-style humanoid, 4 px arms)
//   entity/townsperson.entity.json             the client entity (lists every skin)
//   render_controllers/townsperson.render_controllers.json   picks the skin from query.variant
//   textures/items/cooper_coin.png, townsperson_spawn_egg.png, goodbye_wave.png   16x16 icons
// --preview <folder>: also writes enlarged pictures there (front views of every look, the raw skins, the icons).
//
// A new look: add a row to LOOKS, run this, then add the matching component group and event
// (furn:look_<n>) to Cooper-City-Life/packs/BP/entities/townsperson.json and to its entity_spawned
// randomize list. tools/test/cooper-city-life.test.mjs fails when the counts differ.
// Everything is generic: no real people, characters or brands.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const LIFE_RP = join(here, "..", "..", "Cooper-City-Life", "packs", "RP");

// ---------- colours ----------
const SKIN = { pale: "#f6d7c0", light: "#eec39a", tan: "#d9a877", olive: "#c68e5f", brown: "#9a653c", deep: "#6b4226" };
const HAIR = { black: "#22201f", dark: "#3b2716", brown: "#6a4423", ginger: "#c0622a", blonde: "#e3c069", grey: "#b9b9b6", white: "#ecebe6", purple: "#8a4fc8" };
const WHITE = "#f4f4f0";

/**
 * The looks, in variant order (minecraft:variant 0, 1, ...). Each one is a different townsperson.
 * hair: [style, colour]   styles: short, long, bob, curly, ponytail, sides (bald on top), cap, beanie
 * top:  [kind, colour, second colour, sleeves]   kinds: tee (chest band), heart, stripes, hoodie, plaid, polo, cardigan, overalls, dress, star
 * bottom: [kind, colour]   kinds: pants, shorts, skirt
 */
export const LOOKS = [
  { skin: SKIN.light, hair: ["short", HAIR.brown], eyes: "#3d6fb3", top: ["tee", "#c8382f", WHITE, "short"], bottom: ["pants", "#3b5c94"], shoes: WHITE },
  { skin: SKIN.deep, hair: ["curly", HAIR.black], eyes: "#3a2616", top: ["hoodie", "#f0b429", "#c98f12", "long"], bottom: ["pants", "#5b6068"], shoes: "#2d2f33" },
  { skin: SKIN.tan, hair: ["long", HAIR.black], eyes: "#4a2f1a", top: ["heart", "#1f9c94", WHITE, "short"], bottom: ["skirt", "#7a4fb5"], shoes: "#2d2f33", extras: ["blush"] },
  { skin: SKIN.pale, hair: ["ponytail", HAIR.ginger], eyes: "#3f8f4f", top: ["overalls", "#4a78b8", WHITE, "short"], bottom: ["pants", "#4a78b8"], shoes: "#8a5a34", extras: ["blush"] },
  { skin: SKIN.brown, hair: ["short", HAIR.dark], eyes: "#3a2616", top: ["plaid", "#d9722c", "#8a3f1c", "long"], bottom: ["pants", "#5a4630"], shoes: "#2d2f33", extras: ["beard"] },
  { skin: SKIN.light, hair: ["long", HAIR.blonde], eyes: "#3d6fb3", top: ["stripes", "#ec8fb4", WHITE, "long"], bottom: ["pants", "#e9e6dd"], shoes: "#ec8fb4" },
  { skin: SKIN.olive, hair: ["bob", HAIR.grey], eyes: "#4a2f1a", top: ["cardigan", "#7d5bb0", WHITE, "long"], bottom: ["pants", "#b59a6c"], shoes: "#5a4630", extras: ["glasses"] },
  { skin: SKIN.tan, hair: ["cap", HAIR.black, "#2f66c4"], eyes: "#3a2616", top: ["stripes", WHITE, "#2f66c4", "short"], bottom: ["shorts", "#2b3350"], shoes: "#d94a3d" },
  { skin: SKIN.olive, hair: ["bob", HAIR.brown], eyes: "#3f8f4f", top: ["polo", "#2e9b6a", WHITE, "short"], bottom: ["pants", "#c9b78f"], shoes: WHITE },
  { skin: SKIN.deep, hair: ["long", HAIR.dark], eyes: "#3a2616", top: ["dress", "#d43d4f", WHITE, "short"], bottom: ["skirt", "#d43d4f"], shoes: WHITE, extras: ["blush"] },
  { skin: SKIN.light, hair: ["sides", HAIR.grey], eyes: "#3d6fb3", top: ["cardigan", "#4f7f4a", "#e9d9a8", "long"], bottom: ["pants", "#6a6f78"], shoes: "#5a4630", extras: ["beard", "glasses"] },
  { skin: SKIN.brown, hair: ["beanie", HAIR.purple, "#2d2f33"], eyes: "#4a2f1a", top: ["star", "#2d2f33", "#f0c93a", "short"], bottom: ["pants", "#6f8fc0"], shoes: "#8a4fc8" },
];

// ---------- tiny canvas ----------
const hex = (c) => { if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]; };
const shade = (c, f) => { const [r, g, b, a] = hex(c); const k = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return [k(r), k(g), k(b), a]; };
const image = (w, h, fill) => { const img = { w, h, data: new Uint8Array(w * h * 4) }; if (fill) rect(img, 0, 0, w, h, fill); return img; };
function px(img, x, y, c) { if (x < 0 || y < 0 || x >= img.w || y >= img.h) return; img.data.set(hex(c), (y * img.w + x) * 4); }
function rect(img, x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(img, i, j, c); }
const get = (img, x, y) => [...img.data.slice((y * img.w + x) * 4, (y * img.w + x) * 4 + 4)];
function blit(dst, src, dx, dy, scale = 1, from = [0, 0, src.w, src.h]) {
  const [sx, sy, sw, sh] = from;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const c = get(src, sx + x, sy + y); if (c[3]) rect(dst, dx + x * scale, dy + y * scale, scale, scale, c); }
}
// Deterministic noise so re-running gives identical files.
let seed = 4321;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------- the skin layout (the same as a 64x64 player skin) ----------
// uv: where the base box starts; over: the overlay box (hat, jacket, sleeves, pants); size: width, height, depth.
const PARTS = {
  head: { uv: [0, 0], over: [32, 0], size: [8, 8, 8] },
  body: { uv: [16, 16], over: [16, 32], size: [8, 12, 4] },
  rightArm: { uv: [40, 16], over: [40, 32], size: [4, 12, 4] },
  leftArm: { uv: [32, 48], over: [48, 48], size: [4, 12, 4] },
  rightLeg: { uv: [0, 16], over: [0, 32], size: [4, 12, 4] },
  leftLeg: { uv: [16, 48], over: [0, 48], size: [4, 12, 4] },
};
const RING = ["right", "front", "left", "back"];
/** The [x, y, w, h] of one face of a part in the skin. right / left = the part's own sides; on "right" the front edge is the last column, on "left" the first. */
function faceRect(part, side, layer = 0) {
  const { uv, over, size: [w, h, d] } = PARTS[part];
  const [u, v] = layer ? over : uv;
  return { top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h] }[side];
}
/** Paints a rectangle given in a face's own pixels (clipped to the face). sides: one name or a list. */
function paint(skin, part, sides, x, y, w, h, c, layer = 0) {
  for (const side of [].concat(sides)) {
    const [fx, fy, fw, fh] = faceRect(part, side, layer);
    for (let j = Math.max(0, y); j < Math.min(fh, y + h); j++) for (let i = Math.max(0, x); i < Math.min(fw, x + w); i++) px(skin, fx + i, fy + j, c);
  }
}
/** Rows y .. y+h-1 all the way round a part. */
const ring = (skin, part, y, h, c, layer = 0) => paint(skin, part, RING, 0, y, 99, h, c, layer);
const whole = (skin, part, c, layer = 0) => paint(skin, part, [...RING, "top", "bottom"], 0, 0, 99, 99, c, layer);
/** Columns counted from the face-side edge of a side face (0 = next to the face), on both sides of a part. */
function sides(skin, part, fromFront, cols, y, h, c, layer = 0) {
  const d = PARTS[part].size[2];
  paint(skin, part, "right", d - fromFront - cols, y, cols, h, c, layer);
  paint(skin, part, "left", fromFront, y, cols, h, c, layer);
}
const ARMS = ["rightArm", "leftArm"], LEGS = ["rightLeg", "leftLeg"];

// ---------- painting one townsperson ----------
function drawHair(s, [style, col, hatCol]) {
  const dark = shade(col, -0.18);
  const fringe = () => { paint(s, "head", "front", 0, 0, 8, 2, col); paint(s, "head", "front", 0, 2, 1, 1, col); paint(s, "head", "front", 7, 2, 1, 1, col); };
  const cropped = () => { paint(s, "head", "top", 0, 0, 8, 8, col); paint(s, "head", "back", 0, 0, 8, 6, col); sides(s, "head", 0, 8, 0, 3, col); sides(s, "head", 2, 6, 3, 2, col); fringe(); };
  if (style === "short" || style === "cap" || style === "beanie" || style === "ponytail") cropped();
  if (style === "ponytail") {
    paint(s, "head", "back", 0, 6, 8, 1, col);
    paint(s, "head", "back", 3, 1, 2, 7, dark, 1); paint(s, "head", "back", 3, 2, 2, 1, "#e24a5a", 1); // the tail and its hair tie, on the hat layer
    paint(s, "body", "back", 3, 0, 2, 4, dark, 1);
  }
  if (style === "bob" || style === "long") {
    const len = style === "bob" ? 7 : 8;
    paint(s, "head", "top", 0, 0, 8, 8, col); paint(s, "head", "back", 0, 0, 8, len, col);
    sides(s, "head", 0, 8, 0, 3, col); sides(s, "head", 1, 7, 3, len - 3, col);
    fringe(); paint(s, "head", "front", 0, 2, 1, len - 3, col); paint(s, "head", "front", 7, 2, 1, len - 3, col);
    paint(s, "head", "front", 2, 1, 3, 1, shade(col, 0.12)); // a side parting
  }
  if (style === "long") { paint(s, "body", "back", 0, 0, 8, 5, col, 1); paint(s, "body", "back", 1, 5, 6, 1, dark, 1); sides(s, "body", 2, 2, 0, 4, col, 1); }
  if (style === "curly") {
    cropped();
    // a round cloud of curls on the hat layer
    paint(s, "head", "top", 0, 0, 8, 8, col, 1); paint(s, "head", "back", 0, 0, 8, 6, col, 1); sides(s, "head", 0, 8, 0, 4, col, 1); sides(s, "head", 2, 6, 4, 1, col, 1);
    paint(s, "head", "front", 0, 0, 8, 2, col, 1); paint(s, "head", "front", 0, 2, 1, 2, col, 1); paint(s, "head", "front", 7, 2, 1, 2, col, 1);
    for (const side of [...RING, "top"]) { const [fx, fy, fw, fh] = faceRect("head", side, 1); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) if (get(s, fx + i, fy + j)[3] && rand() < 0.4) px(s, fx + i, fy + j, shade(col, 0.16)); }
  }
  if (style === "sides") { paint(s, "head", "back", 0, 2, 8, 4, col); sides(s, "head", 2, 6, 2, 3, col); paint(s, "head", "top", 0, 6, 8, 2, col); }
  if (style === "cap") {
    paint(s, "head", "top", 0, 0, 8, 8, hatCol, 1); ring(s, "head", 0, 2, hatCol, 1); paint(s, "head", "top", 3, 3, 2, 2, shade(hatCol, 0.25), 1);
    paint(s, "head", "front", 0, 2, 8, 1, shade(hatCol, -0.3), 1); paint(s, "head", "front", 3, 0, 2, 2, WHITE, 1); // the peak and a plain badge
  }
  if (style === "beanie") {
    paint(s, "head", "top", 0, 0, 8, 8, hatCol, 1); ring(s, "head", 0, 3, hatCol, 1); ring(s, "head", 2, 1, shade(hatCol, 0.3), 1); paint(s, "head", "top", 3, 3, 2, 2, shade(hatCol, 0.3), 1);
    paint(s, "head", "front", 1, 3, 6, 1, col); // dyed hair peeking out under it
  }
}

function drawFace(s, look) {
  const { skin, eyes } = look, ex = look.extras ?? [];
  paint(s, "head", "front", 1, 4, 1, 1, "#ffffff"); paint(s, "head", "front", 2, 4, 1, 1, eyes);
  paint(s, "head", "front", 5, 4, 1, 1, eyes); paint(s, "head", "front", 6, 4, 1, 1, "#ffffff");
  paint(s, "head", "front", 3, 5, 2, 1, shade(skin, -0.1)); // nose
  paint(s, "head", "front", 3, 6, 2, 1, shade("#b5524a", skin === SKIN.deep || skin === SKIN.brown ? -0.35 : 0)); // smile
  paint(s, "head", "front", 2, 6, 1, 1, shade(skin, -0.12)); paint(s, "head", "front", 5, 6, 1, 1, shade(skin, -0.12));
  if (ex.includes("blush")) { paint(s, "head", "front", 1, 5, 1, 1, shade("#f08a8a", skin === SKIN.deep ? -0.35 : 0)); paint(s, "head", "front", 6, 5, 1, 1, shade("#f08a8a", skin === SKIN.deep ? -0.35 : 0)); }
  if (ex.includes("beard")) {
    const b = look.hair[1];
    paint(s, "head", "front", 0, 5, 1, 3, b); paint(s, "head", "front", 7, 5, 1, 3, b); paint(s, "head", "front", 1, 6, 1, 2, b); paint(s, "head", "front", 6, 6, 1, 2, b); paint(s, "head", "front", 2, 7, 4, 1, b);
    sides(s, "head", 0, 2, 5, 3, b); paint(s, "head", "bottom", 0, 0, 8, 2, b);
  }
  if (ex.includes("glasses")) {
    const f = "#5a4630";
    for (const x of [1, 5]) paint(s, "head", "front", x, 3, 2, 1, f, 1);
    for (const x of [0, 3, 4, 7]) paint(s, "head", "front", x, 4, 1, 1, f, 1);
    sides(s, "head", 0, 3, 4, 1, f, 1);
  }
}

function drawTop(s, look) {
  const [kind, col, col2, sleeves] = look.top, dark = shade(col, -0.18), light = shade(col, 0.18);
  const sleeveRows = sleeves === "long" ? 10 : 4;
  const shirt = (c) => { whole(s, "body", c); for (const a of ARMS) { ring(s, a, 0, sleeveRows, c); paint(s, a, "top", 0, 0, 4, 4, c); ring(s, a, sleeveRows - 1, 1, shade(c, -0.15)); } };
  shirt(kind === "overalls" ? col2 : col);
  const neck = () => paint(s, "body", "front", 3, 0, 2, 1, look.skin);
  if (kind === "tee") { neck(); ring(s, "body", 3, 2, col2); }
  if (kind === "heart") { neck(); for (const [x, y, w] of [[1, 3, 2], [4, 3, 2], [1, 4, 5], [2, 5, 3], [3, 6, 1]]) paint(s, "body", "front", x, y, w, 1, col2); }
  if (kind === "star") { neck(); for (const [x, y, w] of [[3, 3, 2], [1, 4, 6], [2, 5, 4], [2, 6, 4]]) paint(s, "body", "front", x, y, w, 1, col2); paint(s, "body", "front", 3, 6, 2, 1, col); }
  if (kind === "stripes") { neck(); for (let y = 1; y < 12; y += 2) ring(s, "body", y, 1, col2); for (const a of ARMS) for (let y = 1; y < sleeveRows - 1; y += 2) ring(s, a, y, 1, col2); }
  if (kind === "plaid") {
    for (const part of ["body", ...ARMS]) for (const side of RING) { const [fx, fy, fw, fh] = faceRect(part, side); const rows = part === "body" ? fh : sleeveRows; for (let j = 0; j < rows; j++) for (let i = 0; i < fw; i++) if (i % 3 === 1 || j % 3 === 1) px(s, fx + i, fy + j, i % 3 === 1 && j % 3 === 1 ? shade(col2, -0.2) : col2); }
    paint(s, "body", "front", 3, 0, 2, 2, look.skin); paint(s, "body", "front", 2, 0, 1, 2, light); paint(s, "body", "front", 5, 0, 1, 2, light);
  }
  if (kind === "polo") { paint(s, "body", "front", 2, 0, 4, 1, col2); paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 3, 1, 2, 3, light); paint(s, "body", "front", 4, 2, 1, 1, col2); paint(s, "body", "back", 2, 0, 4, 1, col2); }
  if (kind === "hoodie") {
    paint(s, "body", "front", 2, 7, 4, 3, col2); paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 2, 1, 1, 3, WHITE); paint(s, "body", "front", 5, 1, 1, 3, WHITE);
    ring(s, "body", 11, 1, col2); paint(s, "body", "back", 1, 0, 6, 4, col2, 1); paint(s, "body", "back", 2, 4, 4, 1, col2, 1); // the hood hanging at the back
  }
  if (kind === "cardigan") {
    paint(s, "body", "front", 3, 0, 2, 12, col2); paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 2, 0, 1, 12, dark); paint(s, "body", "front", 5, 0, 1, 12, dark);
    for (const y of [4, 7, 10]) paint(s, "body", "front", 5, y, 1, 1, "#e9d9a8");
    ring(s, "body", 11, 1, dark);
  }
  if (kind === "overalls") {
    const bib = col; neck();
    ring(s, "body", 6, 6, bib); paint(s, "body", "front", 1, 3, 6, 3, bib); paint(s, "body", "front", 1, 0, 1, 3, bib); paint(s, "body", "front", 6, 0, 1, 3, bib);
    paint(s, "body", "back", 1, 0, 1, 6, bib); paint(s, "body", "back", 6, 0, 1, 6, bib); paint(s, "body", "bottom", 0, 0, 8, 4, bib);
    paint(s, "body", "front", 1, 3, 1, 1, "#f0c93a"); paint(s, "body", "front", 6, 3, 1, 1, "#f0c93a"); paint(s, "body", "front", 3, 5, 2, 2, shade(bib, -0.15)); // buttons and a pocket
  }
  if (kind === "dress") { neck(); for (const [x, y] of [[1, 2], [5, 3], [2, 6], [6, 8], [3, 10], [0, 9]]) { paint(s, "body", "front", x, y, 1, 1, col2); paint(s, "body", "back", 7 - x, y, 1, 1, col2); } ring(s, "body", 7, 1, dark); }
}

function drawBottom(s, look) {
  const [kind, col] = look.bottom, shoe = look.shoes;
  for (const leg of LEGS) {
    paint(s, leg, "top", 0, 0, 4, 4, col);
    if (kind === "pants") { ring(s, leg, 0, 10, col); ring(s, leg, 9, 1, shade(col, -0.15)); }
    if (kind === "shorts") { ring(s, leg, 0, 5, col); ring(s, leg, 4, 1, shade(col, -0.15)); ring(s, leg, 8, 2, WHITE); } // socks
    if (kind === "skirt") {
      ring(s, leg, 0, 5, col); ring(s, leg, 0, 6, col, 1); ring(s, leg, 5, 1, shade(col, -0.18), 1); // the skirt flares out on the pants layer
      if (look.top[0] === "dress") for (const [x, y] of [[1, 1], [3, 3], [0, 4]]) paint(s, leg, ["front", "back"], x, y, 1, 1, look.top[2], 1);
    }
    ring(s, leg, 10, 2, shoe); paint(s, leg, "bottom", 0, 0, 4, 4, shade(shoe, -0.3)); ring(s, leg, 11, 1, shade(shoe, -0.25));
  }
  if (kind !== "skirt" || look.top[0] !== "dress") { ring(s, "body", 11, 1, shade(col, -0.1)); paint(s, "body", "bottom", 0, 0, 8, 4, col); }
}

/** Fabric and skin get a little grain, like every Minecraft texture. */
function grain(s) {
  for (let i = 0; i < s.w * s.h; i++) {
    if (!s.data[i * 4 + 3]) continue;
    const c = [...s.data.slice(i * 4, i * 4 + 4)], f = (rand() - 0.5) * 0.09;
    s.data.set(shade(c, f), i * 4);
  }
}

export function drawSkin(look) {
  const s = image(64, 64);
  for (const part of Object.keys(PARTS)) whole(s, part, look.skin);
  for (const a of ARMS) ring(s, a, 11, 1, shade(look.skin, -0.08)); // hands
  drawFace(s, { ...look, extras: (look.extras ?? []).filter((e) => e !== "glasses") });
  drawTop(s, look);
  drawBottom(s, look);
  drawHair(s, look.hair);
  grain(s);
  drawFace(s, look); // eyes, smile and glasses stay crisp
  return s;
}

/** A 16 x 32 picture of the model seen from the front: base layer, then the overlay layer on top. */
export function frontView(skin) {
  const v = image(16, 32);
  for (const layer of [0, 1]) {
    blit(v, skin, 4, 0, 1, faceRect("head", "front", layer));
    blit(v, skin, 4, 8, 1, faceRect("body", "front", layer));
    blit(v, skin, 0, 8, 1, faceRect("rightArm", "front", layer));
    blit(v, skin, 12, 8, 1, faceRect("leftArm", "front", layer));
    blit(v, skin, 4, 20, 1, faceRect("rightLeg", "front", layer));
    blit(v, skin, 8, 20, 1, faceRect("leftLeg", "front", layer));
  }
  return v;
}
export function backView(skin) {
  const v = image(16, 32);
  for (const layer of [0, 1]) {
    blit(v, skin, 4, 0, 1, faceRect("head", "back", layer));
    blit(v, skin, 4, 8, 1, faceRect("body", "back", layer));
    blit(v, skin, 0, 8, 1, faceRect("leftArm", "back", layer));
    blit(v, skin, 12, 8, 1, faceRect("rightArm", "back", layer));
    blit(v, skin, 4, 20, 1, faceRect("leftLeg", "back", layer));
    blit(v, skin, 8, 20, 1, faceRect("rightLeg", "back", layer));
  }
  return v;
}

// ---------- icons ----------
/** The Cooper Coin: a gold coin with a C on it. */
export function coinIcon() {
  const g = image(16, 16), rim = "#a8741a", gold = "#f2c14e", light = "#ffe48a", dark = "#c8902a";
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 7.3) px(g, x, y, d > 6.1 ? rim : d > 5.0 ? (x + y < 15 ? light : dark) : x + y < 12 ? light : gold);
  }
  // the C, with a shadow under it so it looks stamped
  const C = [[6, 4, 4, 1], [5, 5, 1, 6], [6, 11, 4, 1], [10, 5, 1, 1], [10, 10, 1, 1]];
  for (const [x, y, w, h] of C) rect(g, x, y, w, h, "#8a5a10");
  px(g, 3, 4, "#ffffff"); px(g, 4, 3, "#ffffff"); px(g, 3, 5, light);
  return g;
}
/** The spawn egg: an egg painted like a little person (hair, face, red shirt). */
export function eggIcon() {
  const g = image(16, 16), rows = [[6, 4], [5, 6], [4, 8], [3, 10], [3, 10], [2, 12], [2, 12], [2, 12], [2, 12], [2, 12], [3, 10], [3, 10], [4, 8], [6, 4]];
  rows.forEach(([x, w], i) => {
    const y = i + 1, c = y <= 4 ? HAIR.brown : y <= 9 ? SKIN.light : "#c8382f";
    rect(g, x, y, w, 1, c); px(g, x, y, shade(c, -0.25)); px(g, x + w - 1, y, shade(c, -0.25));
  });
  rect(g, 6, 1, 4, 1, shade(HAIR.brown, -0.25)); rect(g, 6, 14, 4, 1, shade("#c8382f", -0.3));
  rect(g, 3, 5, 2, 1, HAIR.brown); rect(g, 11, 5, 2, 1, HAIR.brown);
  px(g, 5, 7, "#ffffff"); px(g, 6, 7, "#3d6fb3"); px(g, 9, 7, "#3d6fb3"); px(g, 10, 7, "#ffffff");
  rect(g, 7, 9, 2, 1, "#b5524a"); px(g, 6, 8, shade(SKIN.light, -0.12)); px(g, 9, 8, shade(SKIN.light, -0.12));
  rect(g, 7, 10, 2, 1, SKIN.light); px(g, 6, 10, WHITE); px(g, 9, 10, WHITE);
  px(g, 5, 2, shade(HAIR.brown, 0.3)); px(g, 4, 3, shade(HAIR.brown, 0.3));
  return g;
}

/** The Wave Goodbye item: a white-gloved hand waving, with little swish lines. */
export function waveIcon() {
  const g = image(16, 16), glove = "#f8f8f4", dim = "#d9dbe0", line = "#6f7682", cuff = "#3f6fb0", swish = "#f2c14e";
  // four fingers (2 wide, a dark line between them), the palm, the thumb sticking out, a blue cuff
  const fingers = [[4, 3], [7, 1], [10, 2], [13, 4]];
  for (const [x, top] of fingers) { rect(g, x - 1, top, 4, 9 - top, line); rect(g, x, top + 1, 2, 8 - top, glove); px(g, x + 1, top + 1, dim); }
  rect(g, 3, 8, 13, 5, line); rect(g, 4, 8, 11, 4, glove); rect(g, 5, 12, 9, 1, glove); rect(g, 13, 9, 2, 3, dim);
  for (const x of [6, 9, 12]) px(g, x, 8, dim);
  rect(g, 0, 7, 4, 4, line); rect(g, 1, 8, 3, 2, glove); px(g, 2, 10, glove); px(g, 3, 10, glove); px(g, 0, 7, [0, 0, 0, 0]); px(g, 0, 10, [0, 0, 0, 0]);
  rect(g, 5, 13, 9, 3, cuff); rect(g, 5, 13, 9, 1, shade(cuff, 0.3)); rect(g, 5, 15, 9, 1, shade(cuff, -0.3));
  // swish lines: it is waving
  for (const [x, y] of [[0, 5], [0, 4], [1, 3], [2, 2], [0, 2], [1, 1], [2, 0]]) px(g, x, y, swish);
  return g;
}

// ---------- model, client entity, render controller ----------
function geometry() {
  const box = (name, parent, pivot, origin, size, part, extra = {}) => [
    { name, parent, pivot, cubes: [{ origin, size, uv: PARTS[part].uv }], ...extra },
    { name: `${name}_over`, parent: name, pivot, cubes: [{ origin, size, uv: PARTS[part].over, inflate: part === "head" ? 0.5 : 0.25 }] },
  ];
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.furn_townsperson", texture_width: 64, texture_height: 64, visible_bounds_width: 2, visible_bounds_height: 3, visible_bounds_offset: [0, 1, 0] },
        bones: [
          { name: "root", pivot: [0, 0, 0] },
          { name: "waist", parent: "root", pivot: [0, 12, 0] },
          ...box("body", "waist", [0, 24, 0], [-4, 12, -2], [8, 12, 4], "body"),
          ...box("head", "body", [0, 24, 0], [-4, 24, -4], [8, 8, 8], "head"),
          ...box("left_arm", "body", [5, 22, 0], [4, 12, -2], [4, 12, 4], "leftArm"),
          ...box("right_arm", "body", [-5, 22, 0], [-8, 12, -2], [4, 12, 4], "rightArm"),
          ...box("left_leg", "root", [1.9, 12, 0], [-0.1, 0, -2], [4, 12, 4], "leftLeg"),
          ...box("right_leg", "root", [-1.9, 12, 0], [-3.9, 0, -2], [4, 12, 4], "rightLeg"),
        ],
      },
    ],
  };
}
function clientEntity() {
  return {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: "furn:townsperson",
        materials: { default: "entity_alphatest" },
        textures: Object.fromEntries(LOOKS.map((_, i) => [`look_${i}`, `textures/entity/townsperson/look_${i}`])),
        geometry: { default: "geometry.furn_townsperson" },
        animations: { walk: "animation.furn_townsperson.walk", idle: "animation.furn_townsperson.idle", wave: "animation.furn_townsperson.wave", look_at_target: "animation.common.look_at_target" },
        // wave: while the furn:waving property is on (the Wave Goodbye item)
        scripts: { animate: ["walk", "idle", { wave: "query.property('furn:waving')" }, "look_at_target"] },
        render_controllers: ["controller.render.furn_townsperson"],
        spawn_egg: { texture: "furn_townsperson_spawn_egg" },
      },
    },
  };
}
function renderController() {
  return {
    format_version: "1.8.0",
    render_controllers: {
      "controller.render.furn_townsperson": {
        arrays: { textures: { "Array.looks": LOOKS.map((_, i) => `Texture.look_${i}`) } },
        geometry: "Geometry.default",
        materials: [{ "*": "Material.default" }],
        textures: ["Array.looks[query.variant]"],
      },
    },
  };
}

// ---------- write ----------
function writePng(path, img) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, encodePng(img)); }
function writeJson(path, json) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(json, null, 2) + "\n"); }

const skins = LOOKS.map(drawSkin);
skins.forEach((s, i) => writePng(join(LIFE_RP, "textures", "entity", "townsperson", `look_${i}.png`), s));
writePng(join(LIFE_RP, "textures", "items", "cooper_coin.png"), coinIcon());
writePng(join(LIFE_RP, "textures", "items", "townsperson_spawn_egg.png"), eggIcon());
writePng(join(LIFE_RP, "textures", "items", "goodbye_wave.png"), waveIcon());
writeJson(join(LIFE_RP, "models", "entity", "townsperson.geo.json"), geometry());
writeJson(join(LIFE_RP, "entity", "townsperson.entity.json"), clientEntity());
writeJson(join(LIFE_RP, "render_controllers", "townsperson.render_controllers.json"), renderController());
console.log(`Wrote ${skins.length} townsperson skins, the model, client entity, render controller and 3 icons`);

const previewAt = process.argv.indexOf("--preview");
if (previewAt > 0 && process.argv[previewAt + 1]) {
  const out = process.argv[previewAt + 1], bg = "#3b3e46";
  const sheet = (views, scale) => {
    const cell = 16 * scale + 16, img = image(views.length * cell + 16, 32 * scale + 32, "#2b2d33");
    views.forEach((v, i) => { rect(img, 12 + i * cell, 12, 16 * scale + 8, 32 * scale + 8, bg); blit(img, v, 16 + i * cell, 16, scale); });
    return img;
  };
  writePng(join(out, "townspeople_front.png"), sheet(skins.map(frontView), 8));
  writePng(join(out, "townspeople_back.png"), sheet(skins.map(backView), 8));
  const raw = image(6 * (64 * 4 + 16) + 16, Math.ceil(skins.length / 6) * (64 * 4 + 16) + 16, "#2b2d33");
  skins.forEach((s, i) => { const x = 16 + (i % 6) * 272, y = 16 + Math.floor(i / 6) * 272; rect(raw, x, y, 256, 256, bg); blit(raw, s, x, y, 4); });
  writePng(join(out, "townspeople_skins_raw.png"), raw);
  for (const [name, icon] of [["cooper_coin", coinIcon()], ["townsperson_spawn_egg", eggIcon()], ["goodbye_wave", waveIcon()]]) { const big = image(16 * 16 + 32, 16 * 16 + 32, bg); blit(big, icon, 16, 16, 16); writePng(join(out, `${name}.png`), big); }
  console.log(`Previews in ${out}`);
}

// ---------- PNG encoder ----------
function encodePng({ w, h, data }) {
  const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, "ascii"), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb));
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
