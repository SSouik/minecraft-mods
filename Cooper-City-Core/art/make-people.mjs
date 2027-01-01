// Art for Cooper City Life (../../Cooper-City-Life): the townspeople and the Cooper Coin.
// Plain Node, no dependencies. Run: node Cooper-City-Core/art/make-people.mjs [--preview <folder>]
//
// Writes into Cooper-City-Life/packs/RP:
//   textures/entity/townsperson/look_<n>.png   64x64 skins (player layout: base layer + overlay layer), one per LOOKS entry
//   textures/entity/townsperson/kid_<n>.png    the kids (KID_LOOKS), <job>_<n>.png the work outfits (JOB_LOOKS)
//   models/entity/townsperson.geo.json         geometry.furn_townsperson (a player-style humanoid, 4 px arms)
//   entity/townsperson.entity.json             the client entity (lists every skin)
//   render_controllers/townsperson.render_controllers.json   picks the skin: the work outfit of furn:job, else query.variant
//   textures/items/cooper_coin.png, townsperson_spawn_egg.png, <kind>_spawn_egg.png, goodbye_wave.png   16x16 icons
// --preview <folder>: also writes enlarged pictures there (front views of every look, the kids, the jobs, the raw skins, the icons).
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

/**
 * The kids (the furn:kid component group: 0.6 size, a bigger head). minecraft:variant LOOKS.length, LOOKS.length + 1, ...
 * Extra hair style: pigtails. Extras: freckles, backpack (colour in pack). kid: bigger eyes.
 */
export const KID_LOOKS = [
  { skin: SKIN.light, hair: ["pigtails", HAIR.brown], eyes: "#3d6fb3", top: ["heart", "#ec6fa4", WHITE, "short"], bottom: ["skirt", "#7a4fb5"], shoes: WHITE, extras: ["blush"] },
  { skin: SKIN.deep, hair: ["short", HAIR.black], eyes: "#3a2616", top: ["star", "#f0c93a", "#d9462f", "short"], bottom: ["shorts", "#3b5c94"], shoes: "#d94a3d", extras: ["backpack"], pack: "#d9462f" },
  { skin: SKIN.tan, hair: ["cap", HAIR.black, "#d9462f"], eyes: "#4a2f1a", top: ["stripes", WHITE, "#2e9b6a", "short"], bottom: ["shorts", "#2b3350"], shoes: WHITE },
  { skin: SKIN.pale, hair: ["short", HAIR.ginger], eyes: "#3f8f4f", top: ["overalls", "#3f8f4f", "#f0c93a", "short"], bottom: ["pants", "#3f8f4f"], shoes: "#8a5a34", extras: ["freckles"] },
  { skin: SKIN.brown, hair: ["curly", HAIR.dark], eyes: "#3a2616", top: ["hoodie", "#1f9c94", "#17766f", "long"], bottom: ["pants", "#6a6f78"], shoes: "#f0c93a", extras: ["blush"] },
  { skin: SKIN.olive, hair: ["ponytail", HAIR.black], eyes: "#4a2f1a", top: ["tee", "#ef8a2e", WHITE, "short"], bottom: ["shorts", "#4a78b8"], shoes: "#8a4fc8", extras: ["backpack", "freckles"], pack: "#2f66c4" },
].map((look) => ({ ...look, kid: true }));

/**
 * The work outfits, a couple of people per job so they aren't clones. The key is the furn:job value; which of a
 * job's looks a townsperson wears is its minecraft:mark_variant.
 * Extra top kinds: uniform, coat, tie, turnout, suit [kind, jacket, tie colour or nothing (a blouse), sleeves, shirt or blouse], dungarees [kind, denim, shirt, sleeves, plaid colour or nothing],
 * apron [kind, apron, shirt, sleeves, stripe colour or nothing] (the apron itself is drawn with the extras, over the clothes).
 * Extra hair styles: helmet, bun, strawhat, visor. Cap and helmet: [style, hair, hat, badge]. Straw hat and visor:
 * [style, hair, hat, band, the hair under it (short, long, ponytail, bob, curly, bun)].
 * Extra bottom kind: workpants (rolled cuffs and work boots; bottom[2]: a knee patch). pants bottom[2]: a reflective stripe.
 * Extras: mailbag, stethoscope, badge, belt, bandana, cup (a little cup on the apron), nametag (colour of its top bar in tag).
 * New jobs go at the end: the skins of the jobs before them keep their place in the render controller.
 */
const POST = "#2f66c4", NAVY = "#1f2a44", GOLD = "#f2c14e", HIVIS = "#e8e03a", STRAW = "#e2c26a", DENIM = "#3f66a3", CREAM = "#f1ead8";
export const JOB_LOOKS = {
  mail_carrier: [
    { skin: SKIN.light, hair: ["cap", HAIR.ginger, POST, WHITE], eyes: "#3f8f4f", top: ["uniform", "#5b8fd9", POST, "short"], bottom: ["shorts", "#2b3350"], shoes: "#2d2f33", extras: ["mailbag"] },
    { skin: SKIN.brown, hair: ["cap", HAIR.black, POST, WHITE], eyes: "#3a2616", top: ["uniform", "#5b8fd9", POST, "long"], bottom: ["pants", "#2b3350"], shoes: "#2d2f33", extras: ["mailbag"] },
  ],
  doctor: [
    { skin: SKIN.tan, hair: ["bob", HAIR.black], eyes: "#4a2f1a", top: ["coat", WHITE, "#3fa7a0", "long"], bottom: ["pants", "#3fa7a0"], shoes: WHITE, extras: ["stethoscope"] },
    { skin: SKIN.deep, hair: ["short", HAIR.black], eyes: "#3a2616", top: ["coat", WHITE, "#5b8fd9", "long"], bottom: ["pants", "#4a5568"], shoes: "#2d2f33", extras: ["stethoscope", "glasses"] },
  ],
  teacher: [
    { skin: SKIN.pale, hair: ["bob", HAIR.brown], eyes: "#3d6fb3", top: ["cardigan", "#b5524a", "#f1ead8", "long"], bottom: ["skirt", "#4a5568"], shoes: "#5a4630", extras: ["glasses"] },
    { skin: SKIN.olive, hair: ["short", HAIR.dark], eyes: "#4a2f1a", top: ["tie", "#dfe9f5", "#b23a48", "long"], bottom: ["pants", "#6b5a45"], shoes: "#5a4630", extras: ["beard"] },
  ],
  police: [
    { skin: SKIN.brown, hair: ["cap", HAIR.black, NAVY, GOLD], eyes: "#3a2616", top: ["uniform", "#2b3a5e", NAVY, "short"], bottom: ["pants", NAVY], shoes: "#17181b", extras: ["badge", "belt"] },
    { skin: SKIN.light, hair: ["cap", HAIR.blonde, NAVY, GOLD], eyes: "#3d6fb3", top: ["uniform", "#2b3a5e", NAVY, "long"], bottom: ["pants", NAVY], shoes: "#17181b", extras: ["badge", "belt"] },
  ],
  firefighter: [
    { skin: SKIN.olive, hair: ["helmet", HAIR.dark, "#d9382c", GOLD], eyes: "#4a2f1a", top: ["turnout", "#c9a46a", HIVIS, "long"], bottom: ["pants", "#c9a46a", HIVIS], shoes: "#17181b" },
    { skin: SKIN.deep, hair: ["helmet", HAIR.black, "#f0c93a", "#d9382c"], eyes: "#3a2616", top: ["turnout", "#b0392f", HIVIS, "long"], bottom: ["pants", "#b0392f", HIVIS], shoes: "#17181b" },
  ],
  farmer: [
    { skin: SKIN.light, hair: ["strawhat", HAIR.brown, STRAW, "#c8382f"], eyes: "#3d6fb3", top: ["dungarees", DENIM, "#c8382f", "long", "#7d1f1a"], bottom: ["workpants", DENIM, "#c9b78f"], shoes: "#6b4423", extras: ["beard"] },
    { skin: SKIN.deep, hair: ["strawhat", HAIR.black, STRAW, "#3f8f4f", "long"], eyes: "#3a2616", top: ["dungarees", "#34507f", "#f0d98a", "short"], bottom: ["workpants", "#34507f"], shoes: "#6b4423", extras: ["bandana", "blush"] },
  ],
  barista: [
    { skin: SKIN.olive, hair: ["bun", HAIR.dark], eyes: "#4a2f1a", top: ["apron", "#6b4a2f", CREAM, "long"], bottom: ["pants", "#26282d"], shoes: "#17181b", extras: ["cup", "blush"] },
    { skin: SKIN.pale, hair: ["cap", HAIR.ginger, "#26282d", "#b5583a"], eyes: "#3f8f4f", top: ["apron", "#b5583a", "#34373d", "short"], bottom: ["pants", "#26282d"], shoes: WHITE, extras: ["cup"] },
  ],
  grocer: [
    { skin: SKIN.brown, hair: ["visor", HAIR.black, "#2e9b6a", WHITE, "curly"], eyes: "#3a2616", top: ["apron", "#2e9b6a", WHITE, "short", WHITE], bottom: ["pants", "#b59a6c"], shoes: "#5a4630", extras: ["nametag"], tag: "#d9382c" },
    { skin: SKIN.light, hair: ["bob", HAIR.grey], eyes: "#3d6fb3", top: ["apron", "#c8382f", "#a9c7e8", "long", WHITE], bottom: ["pants", "#4a5568"], shoes: "#2d2f33", extras: ["nametag", "glasses"], tag: "#2f66c4" },
  ],
  // 2026-12-28, the Bank Kit: a charcoal suit with a money-green tie, and a navy suit jacket over a smart pink blouse
  banker: [
    { skin: SKIN.tan, hair: ["short", HAIR.dark], eyes: "#4a2f1a", top: ["suit", "#3b3f47", "#2e8b57", "long", WHITE], bottom: ["pants", "#3b3f47"], shoes: "#17181b", extras: ["glasses"] },
    { skin: SKIN.deep, hair: ["bun", HAIR.black], eyes: "#3a2616", top: ["suit", "#2f3e66", null, "long", "#f3c9d8"], bottom: ["skirt", "#2f3e66"], shoes: "#17181b", extras: ["blush"] },
  ],
  // 2026-12-28, the Gas Station Kit: a red cap and a red polo with a name tag, and red-capped blue overalls over a red shirt
  attendant: [
    { skin: SKIN.olive, hair: ["cap", HAIR.brown, "#d62828", WHITE], eyes: "#4a2f1a", top: ["polo", "#d62828", WHITE, "short"], bottom: ["pants", "#2b3350"], shoes: "#2d2f33", extras: ["nametag"], tag: "#f2c14e" },
    { skin: SKIN.light, hair: ["cap", HAIR.blonde, "#d62828", WHITE], eyes: "#3d6fb3", top: ["overalls", "#3d5a8a", "#d62828", "long"], bottom: ["pants", "#3d5a8a"], shoes: "#17181b", extras: ["freckles"] },
  ],
  // 2026-12-28, the Hotel Kit: a burgundy blazer over a white shirt with a gold name badge, and a teal blazer over a cream blouse
  receptionist: [
    { skin: SKIN.brown, hair: ["curly", HAIR.black], eyes: "#3a2616", top: ["suit", "#7a2335", "#c9962a", "long", WHITE], bottom: ["pants", "#2b2d33"], shoes: "#17181b", extras: ["nametag"], tag: "#f2c14e" },
    { skin: SKIN.pale, hair: ["ponytail", HAIR.ginger], eyes: "#3f8f4f", top: ["suit", "#1f6f6b", null, "long", "#f3ead3"], bottom: ["skirt", "#2b2d33"], shoes: "#5a2a2a", extras: ["nametag", "blush"], tag: "#f2c14e" },
  ],
};
export const JOB_KEYS = Object.keys(JOB_LOOKS);
/** Every skin in render-controller order: everyday adults, kids, then each job's looks. */
const SKINS = [
  ...LOOKS.map((look, i) => ({ name: `look_${i}`, look })),
  ...KID_LOOKS.map((look, i) => ({ name: `kid_${i}`, look })),
  ...JOB_KEYS.flatMap((job) => JOB_LOOKS[job].map((look, i) => ({ name: `${job}_${i}`, look }))),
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
function drawHair(s, [style, col, hatCol, badgeCol = WHITE, under = "short"]) {
  const dark = shade(col, -0.18), hair = ["strawhat", "visor"].includes(style) ? under : style; // hair: what grows under a straw hat or visor
  const fringe = () => { paint(s, "head", "front", 0, 0, 8, 2, col); paint(s, "head", "front", 0, 2, 1, 1, col); paint(s, "head", "front", 7, 2, 1, 1, col); };
  const cropped = () => { paint(s, "head", "top", 0, 0, 8, 8, col); paint(s, "head", "back", 0, 0, 8, 6, col); sides(s, "head", 0, 8, 0, 3, col); sides(s, "head", 2, 6, 3, 2, col); fringe(); };
  if (["short", "cap", "beanie", "ponytail", "pigtails", "helmet", "bun"].includes(hair)) cropped();
  if (hair === "pigtails") {
    // a bunch on each side of the head, on the hat layer, each with a hair tie
    sides(s, "head", 3, 3, 2, 6, col, 1); sides(s, "head", 3, 3, 7, 1, dark, 1); sides(s, "head", 3, 3, 2, 1, "#e24a5a", 1);
    paint(s, "head", "front", 0, 3, 1, 5, col, 1); paint(s, "head", "front", 7, 3, 1, 5, col, 1);
    paint(s, "head", "front", 0, 3, 1, 1, "#e24a5a", 1); paint(s, "head", "front", 7, 3, 1, 1, "#e24a5a", 1); paint(s, "head", "front", 0, 7, 1, 1, dark, 1); paint(s, "head", "front", 7, 7, 1, 1, dark, 1);
    paint(s, "head", "back", 0, 3, 1, 4, col, 1); paint(s, "head", "back", 7, 3, 1, 4, col, 1);
  }
  if (style === "helmet") {
    // a firefighter's helmet: the dome, a brim all round (longer at the back), a shield on the front
    const brim = shade(hatCol, -0.28);
    paint(s, "head", "top", 0, 0, 8, 8, hatCol, 1); paint(s, "head", "top", 3, 0, 2, 8, shade(hatCol, 0.22), 1);
    ring(s, "head", 0, 2, hatCol, 1); ring(s, "head", 2, 1, brim, 1); paint(s, "head", "back", 0, 3, 8, 2, brim, 1); sides(s, "head", 6, 2, 3, 1, brim, 1);
    paint(s, "head", "front", 3, 0, 2, 2, badgeCol, 1); paint(s, "head", "front", 3, 1, 2, 1, shade(badgeCol, -0.2), 1);
  }
  if (hair === "bun") {
    // hair pulled back into a bun high on the back of the head (hat layer), with a hair tie
    paint(s, "head", "back", 0, 6, 8, 1, col); paint(s, "head", "front", 2, 1, 4, 1, shade(col, 0.12));
    paint(s, "head", "top", 2, 0, 4, 3, dark, 1); paint(s, "head", "back", 2, 0, 4, 3, dark, 1); paint(s, "head", "back", 3, 1, 2, 1, shade(col, 0.15), 1);
    paint(s, "head", "top", 2, 3, 4, 1, "#e24a5a", 1);
  }
  if (hair === "ponytail") {
    paint(s, "head", "back", 0, 6, 8, 1, col);
    paint(s, "head", "back", 3, 1, 2, 7, dark, 1); paint(s, "head", "back", 3, 2, 2, 1, "#e24a5a", 1); // the tail and its hair tie, on the hat layer
    paint(s, "body", "back", 3, 0, 2, 4, dark, 1);
  }
  if (hair === "bob" || hair === "long") {
    const len = hair === "bob" ? 7 : 8;
    paint(s, "head", "top", 0, 0, 8, 8, col); paint(s, "head", "back", 0, 0, 8, len, col);
    sides(s, "head", 0, 8, 0, 3, col); sides(s, "head", 1, 7, 3, len - 3, col);
    fringe(); paint(s, "head", "front", 0, 2, 1, len - 3, col); paint(s, "head", "front", 7, 2, 1, len - 3, col);
    paint(s, "head", "front", 2, 1, 3, 1, shade(col, 0.12)); // a side parting
  }
  if (hair === "long") { paint(s, "body", "back", 0, 0, 8, 5, col, 1); paint(s, "body", "back", 1, 5, 6, 1, dark, 1); sides(s, "body", 2, 2, 0, 4, col, 1); }
  if (hair === "curly") {
    cropped();
    // a round cloud of curls on the hat layer
    paint(s, "head", "top", 0, 0, 8, 8, col, 1); paint(s, "head", "back", 0, 0, 8, 6, col, 1); sides(s, "head", 0, 8, 0, 4, col, 1); sides(s, "head", 2, 6, 4, 1, col, 1);
    paint(s, "head", "front", 0, 0, 8, 2, col, 1); paint(s, "head", "front", 0, 2, 1, 2, col, 1); paint(s, "head", "front", 7, 2, 1, 2, col, 1);
    for (const side of [...RING, "top"]) { const [fx, fy, fw, fh] = faceRect("head", side, 1); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) if (get(s, fx + i, fy + j)[3] && rand() < 0.4) px(s, fx + i, fy + j, shade(col, 0.16)); }
  }
  if (hair === "sides") { paint(s, "head", "back", 0, 2, 8, 4, col); sides(s, "head", 2, 6, 2, 3, col); paint(s, "head", "top", 0, 6, 8, 2, col); }
  if (style === "cap") {
    paint(s, "head", "top", 0, 0, 8, 8, hatCol, 1); ring(s, "head", 0, 2, hatCol, 1); paint(s, "head", "top", 3, 3, 2, 2, shade(hatCol, 0.25), 1);
    paint(s, "head", "front", 0, 2, 8, 1, shade(hatCol, -0.3), 1); paint(s, "head", "front", 3, 0, 2, 2, badgeCol, 1); // the peak and a plain badge
  }
  if (style === "strawhat") {
    // a farmer's straw hat: a woven crown with a band, and a wide brim (the darker rim) all round
    const brim = shade(hatCol, -0.22), weave = shade(hatCol, 0.2);
    paint(s, "head", "top", 0, 0, 8, 8, brim, 1); paint(s, "head", "top", 1, 1, 6, 6, hatCol, 1);
    for (let j = 1; j < 7; j++) for (let i = 1; i < 7; i++) if ((i + j) % 2) paint(s, "head", "top", i, j, 1, 1, weave, 1);
    ring(s, "head", 0, 1, hatCol, 1); for (const side of RING) for (let i = 0; i < 8; i += 2) paint(s, "head", side, i, 0, 1, 1, weave, 1);
    ring(s, "head", 1, 1, badgeCol, 1); ring(s, "head", 2, 1, brim, 1);
    paint(s, "head", "back", 0, 3, 8, 1, brim, 1); sides(s, "head", 5, 3, 3, 1, brim, 1);
    paint(s, "head", "front", 0, 3, 1, 1, col); paint(s, "head", "front", 7, 3, 1, 1, col); // hair showing under the brim
  }
  if (style === "visor") {
    // a shop visor: a band round the head and a peak, open on top so the hair shows
    ring(s, "head", 1, 1, hatCol, 1); paint(s, "head", "front", 0, 2, 8, 1, shade(hatCol, -0.3), 1); paint(s, "head", "front", 3, 1, 2, 1, badgeCol, 1);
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
  if (look.kid) { // bigger eyes, no nose
    paint(s, "head", "front", 1, 3, 1, 2, "#ffffff"); paint(s, "head", "front", 2, 3, 1, 2, eyes); paint(s, "head", "front", 5, 3, 1, 2, eyes); paint(s, "head", "front", 6, 3, 1, 2, "#ffffff");
    paint(s, "head", "front", 2, 3, 1, 1, shade(eyes, -0.35)); paint(s, "head", "front", 5, 3, 1, 1, shade(eyes, -0.35));
  } else paint(s, "head", "front", 3, 5, 2, 1, shade(skin, -0.1)); // nose
  if (ex.includes("freckles")) for (const x of [1, 2, 5, 6]) paint(s, "head", "front", x, 5, 1, 1, shade(skin, x % 2 ? -0.22 : -0.14));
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
  shirt(["overalls", "dungarees", "apron"].includes(kind) ? col2 : col);
  /** Checks in a second colour over the shirt and its sleeves. */
  const checks = (c2) => { for (const part of ["body", ...ARMS]) for (const side of RING) { const [fx, fy, fw, fh] = faceRect(part, side); const rows = part === "body" ? fh : sleeveRows; for (let j = 0; j < rows; j++) for (let i = 0; i < fw; i++) if (i % 3 === 1 || j % 3 === 1) px(s, fx + i, fy + j, i % 3 === 1 && j % 3 === 1 ? shade(c2, -0.2) : c2); } };
  const neck = () => paint(s, "body", "front", 3, 0, 2, 1, look.skin);
  if (kind === "tee") { neck(); ring(s, "body", 3, 2, col2); }
  if (kind === "heart") { neck(); for (const [x, y, w] of [[1, 3, 2], [4, 3, 2], [1, 4, 5], [2, 5, 3], [3, 6, 1]]) paint(s, "body", "front", x, y, w, 1, col2); }
  if (kind === "star") { neck(); for (const [x, y, w] of [[3, 3, 2], [1, 4, 6], [2, 5, 4], [2, 6, 4]]) paint(s, "body", "front", x, y, w, 1, col2); paint(s, "body", "front", 3, 6, 2, 1, col); }
  if (kind === "stripes") { neck(); for (let y = 1; y < 12; y += 2) ring(s, "body", y, 1, col2); for (const a of ARMS) for (let y = 1; y < sleeveRows - 1; y += 2) ring(s, a, y, 1, col2); }
  if (kind === "plaid") {
    checks(col2);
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
  if (kind === "dungarees") { // a farmer's: denim to the chest over a plain or checked shirt, brass buckles, stitched pockets
    const stitch = shade(col, 0.28), seam = shade(col, -0.2);
    if (look.top[4]) checks(look.top[4]);
    paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 2, 0, 1, 1, shade(col2, 0.2)); paint(s, "body", "front", 5, 0, 1, 1, shade(col2, 0.2));
    ring(s, "body", 5, 7, col); paint(s, "body", "front", 1, 2, 6, 3, col); paint(s, "body", "front", 1, 0, 1, 2, col); paint(s, "body", "front", 6, 0, 1, 2, col);
    paint(s, "body", "back", 1, 0, 1, 5, col); paint(s, "body", "back", 6, 0, 1, 5, col); paint(s, "body", "back", 2, 3, 4, 2, col); paint(s, "body", "bottom", 0, 0, 8, 4, col);
    paint(s, "body", "front", 1, 2, 1, 1, GOLD); paint(s, "body", "front", 6, 2, 1, 1, GOLD); // buckles
    paint(s, "body", "front", 3, 3, 2, 2, seam); paint(s, "body", "front", 3, 3, 2, 1, stitch); // the chest pocket
    ring(s, "body", 5, 1, seam); paint(s, "body", "front", 1, 5, 6, 1, col);
    for (const x of [0, 6]) { paint(s, "body", "front", x, 8, 2, 1, stitch); paint(s, "body", "back", x === 0 ? 1 : 5, 8, 2, 1, stitch); paint(s, "body", "back", x === 0 ? 1 : 5, 9, 2, 2, seam); } // hip and back pockets
    sides(s, "body", 1, 1, 6, 1, GOLD); // side buttons
  }
  if (kind === "apron") paint(s, "body", "front", 3, 0, 2, 1, look.skin); // the apron itself: drawApron(), over the clothes
  if (kind === "uniform") { // a work shirt: collar, button line, chest pocket, shoulder bars in the second colour
    paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 2, 0, 1, 2, col2); paint(s, "body", "front", 5, 0, 1, 2, col2); paint(s, "body", "back", 2, 0, 4, 1, col2);
    paint(s, "body", "front", 4, 1, 1, 10, dark); for (const y of [3, 6, 9]) paint(s, "body", "front", 4, y, 1, 1, light);
    paint(s, "body", "front", 1, 3, 2, 2, dark); paint(s, "body", "front", 1, 3, 2, 1, col2);
    for (const a of ARMS) { paint(s, a, "top", 0, 0, 4, 4, col2); ring(s, a, sleeveRows - 1, 1, col2); }
  }
  if (kind === "coat") { // a white coat, open over scrubs in the second colour
    paint(s, "body", "front", 3, 0, 2, 12, col2); paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 3, 1, 2, 1, shade(col2, -0.2));
    paint(s, "body", "front", 2, 0, 1, 5, shade(col, -0.14)); paint(s, "body", "front", 5, 0, 1, 5, shade(col, -0.14));
    paint(s, "body", "front", 2, 5, 1, 7, shade(col, -0.06)); paint(s, "body", "front", 5, 5, 1, 7, shade(col, -0.06));
    paint(s, "body", "front", 0, 8, 2, 1, shade(col, -0.16)); paint(s, "body", "front", 6, 8, 2, 1, shade(col, -0.16)); paint(s, "body", "front", 6, 3, 1, 2, "#3f6fb0"); // pockets and a pen
    ring(s, "body", 11, 1, shade(col, -0.12));
  }
  if (kind === "tie") { // a shirt with a collar and a tie
    paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 2, 0, 1, 2, light); paint(s, "body", "front", 5, 0, 1, 2, light); paint(s, "body", "back", 2, 0, 4, 1, dark);
    paint(s, "body", "front", 3, 1, 2, 1, shade(col2, -0.2)); paint(s, "body", "front", 3, 2, 2, 5, col2); paint(s, "body", "front", 4, 7, 1, 1, col2); paint(s, "body", "front", 3, 4, 1, 1, shade(col2, 0.25));
    for (const y of [8, 10]) paint(s, "body", "front", 4, y, 1, 1, dark);
  }
  if (kind === "suit") { // a suit jacket with lapels over a shirt and tie, or over a blouse with a gold necklace
    const blouse = look.top[4] ?? WHITE, lapel = shade(col, -0.3);
    paint(s, "body", "front", 2, 0, 4, 2, blouse); paint(s, "body", "front", 3, 2, 2, 3, blouse); paint(s, "body", "back", 2, 0, 4, 1, blouse);
    if (col2) { paint(s, "body", "front", 3, 1, 2, 1, shade(col2, -0.2)); paint(s, "body", "front", 3, 2, 2, 4, col2); paint(s, "body", "front", 3, 3, 1, 1, shade(col2, 0.25)); }
    else { paint(s, "body", "front", 3, 0, 2, 1, look.skin); for (const [x, y] of [[2, 1], [3, 2], [4, 2], [5, 1]]) paint(s, "body", "front", x, y, 1, 1, GOLD); }
    paint(s, "body", "front", 2, 2, 1, 4, lapel); paint(s, "body", "front", 5, 2, 1, 4, lapel);
    for (const y of [7, 9]) paint(s, "body", "front", 4, y, 1, 1, shade(col, -0.45)); // buttons
    paint(s, "body", "front", 6, 3, 1, 1, col2 ? WHITE : blouse); // a pocket square
    ring(s, "body", 11, 1, shade(col, -0.15));
    for (const a of ARMS) ring(s, a, sleeveRows - 1, 1, blouse); // shirt cuffs
  }
  if (kind === "turnout") { // a firefighter's coat: dark collar and closure, reflective bands round the chest, hem and sleeves
    const silver = "#d8dde2", trim = shade(col, -0.45);
    ring(s, "body", 0, 1, trim); paint(s, "body", "front", 3, 0, 2, 1, look.skin); paint(s, "body", "front", 4, 1, 1, 11, trim);
    for (const y of [4, 9]) { ring(s, "body", y, 1, col2); ring(s, "body", y + 1, 1, silver); }
    for (const y of [3, 7, 11]) paint(s, "body", "front", 3, y, 1, 1, GOLD); // clasps
    for (const a of ARMS) { ring(s, a, 6, 1, col2); ring(s, a, 7, 1, silver); ring(s, a, 9, 1, trim); ring(s, a, 10, 2, "#2d2f33"); } // gloves
  }
  if (kind === "dress") { neck(); for (const [x, y] of [[1, 2], [5, 3], [2, 6], [6, 8], [3, 10], [0, 9]]) { paint(s, "body", "front", x, y, 1, 1, col2); paint(s, "body", "back", 7 - x, y, 1, 1, col2); } ring(s, "body", 7, 1, dark); }
}

function drawBottom(s, look) {
  const [kind, col] = look.bottom, shoe = look.shoes;
  for (const leg of LEGS) {
    paint(s, leg, "top", 0, 0, 4, 4, col);
    if (kind === "pants") { ring(s, leg, 0, 10, col); ring(s, leg, 9, 1, shade(col, -0.15)); if (look.bottom[2]) { ring(s, leg, 6, 1, look.bottom[2]); ring(s, leg, 7, 1, "#d8dde2"); } }
    if (kind === "workpants") { ring(s, leg, 0, 9, col); ring(s, leg, 7, 1, shade(col, -0.15)); ring(s, leg, 8, 1, shade(col, 0.3)); } // a rolled cuff over the boots
    if (kind === "shorts") { ring(s, leg, 0, 5, col); ring(s, leg, 4, 1, shade(col, -0.15)); ring(s, leg, 8, 2, WHITE); } // socks
    if (kind === "skirt") {
      ring(s, leg, 0, 5, col); ring(s, leg, 0, 6, col, 1); ring(s, leg, 5, 1, shade(col, -0.18), 1); // the skirt flares out on the pants layer
      if (look.top[0] === "dress") for (const [x, y] of [[1, 1], [3, 3], [0, 4]]) paint(s, leg, ["front", "back"], x, y, 1, 1, look.top[2], 1);
    }
    ring(s, leg, 10, 2, shoe); paint(s, leg, "bottom", 0, 0, 4, 4, shade(shoe, -0.3)); ring(s, leg, 11, 1, shade(shoe, -0.25));
    if (kind === "workpants") { ring(s, leg, 9, 1, shade(shoe, 0.12)); paint(s, leg, "front", 1, 9, 2, 1, shade(shoe, 0.4)); paint(s, leg, "front", 1, 10, 2, 1, shade(shoe, 0.25)); } // boots, laced
  }
  if (kind === "workpants" && look.bottom[2]) { paint(s, "rightLeg", "front", 1, 4, 2, 2, look.bottom[2]); paint(s, "leftLeg", "back", 1, 2, 2, 2, look.bottom[2]); } // patches
  if (kind !== "skirt" || look.top[0] !== "dress") { ring(s, "body", 11, 1, shade(col, -0.1)); paint(s, "body", "bottom", 0, 0, 8, 4, col); }
}

/**
 * A bib apron over the shirt: a strap round the neck, the bib, a waist tie with a bow at the back, and a front panel
 * that hangs over the top of the legs (pants layer). top[4]: stripes down it in that colour.
 */
function drawApron(s, look) {
  const [, col, , , stripe] = look.top, tie = shade(col, -0.32), ex = look.extras ?? [];
  const colAt = (x) => (stripe && x % 2 === 0 ? stripe : col);
  paint(s, "body", "front", 2, 0, 1, 2, tie); paint(s, "body", "front", 5, 0, 1, 2, tie); paint(s, "body", "back", 2, 0, 4, 1, tie);
  for (let x = 1; x < 7; x++) {
    if (x > 1 && x < 6) paint(s, "body", "front", x, 2, 1, 3, colAt(x));
    paint(s, "body", "front", x, 5, 1, 7, colAt(x));
    paint(s, x < 4 ? "rightLeg" : "leftLeg", "front", x % 4, 0, 1, 3, colAt(x), 1); paint(s, x < 4 ? "rightLeg" : "leftLeg", "front", x % 4, 2, 1, 1, shade(colAt(x), -0.2), 1);
  }
  ring(s, "body", 5, 1, tie); paint(s, "body", "front", 1, 5, 6, 1, shade(col, -0.18));
  for (const [x, y] of [[2, 4], [5, 4], [3, 5], [4, 5], [2, 6], [5, 6], [3, 7], [4, 7]]) paint(s, "body", "back", x, y, 1, 1, tie); // the bow
  if (!stripe) { paint(s, "body", "front", 2, 8, 4, 1, shade(col, -0.2)); paint(s, "body", "front", 2, 9, 4, 2, shade(col, -0.08)); } // a wide pocket
  if (ex.includes("cup")) { // a little cup with steam, no brand
    paint(s, "body", "front", 3, 3, 2, 2, CREAM); paint(s, "body", "front", 3, 4, 2, 1, shade(CREAM, -0.18)); paint(s, "body", "front", 4, 2, 1, 1, shade(col, 0.35));
  }
  if (ex.includes("nametag")) { paint(s, "body", "front", 4, 2, 2, 1, look.tag ?? "#d9382c"); paint(s, "body", "front", 4, 3, 2, 1, "#ffffff"); }
}

/** What people carry and wear over their clothes. */
function drawExtras(s, look) {
  const ex = look.extras ?? [];
  if (look.top[0] === "apron") drawApron(s, look);
  if (ex.includes("bandana")) { // a red neckerchief, knotted at the front
    const red = "#d9382c";
    paint(s, "body", "front", 2, 0, 4, 1, red, 1); paint(s, "body", "front", 3, 1, 2, 1, red, 1); paint(s, "body", "front", 3, 2, 1, 1, shade(red, -0.25), 1); paint(s, "body", "back", 2, 0, 4, 1, red, 1); paint(s, "body", "back", 3, 1, 2, 1, shade(red, -0.2), 1);
  }
  if (ex.includes("belt")) { ring(s, "body", 10, 1, "#17181b"); paint(s, "body", "front", 3, 10, 2, 1, GOLD); paint(s, "body", "front", 6, 10, 1, 2, "#17181b"); }
  if (ex.includes("badge")) { paint(s, "body", "front", 5, 2, 2, 2, GOLD); paint(s, "body", "front", 5, 3, 1, 1, shade(GOLD, -0.25)); paint(s, "body", "front", 6, 2, 1, 1, "#fff3c2"); }
  if (ex.includes("stethoscope")) {
    const tube = "#3a3f47", metal = "#c9ced6";
    for (const [x, y] of [[2, 0], [2, 1], [2, 2], [3, 3], [5, 0], [5, 1], [5, 2], [4, 3], [4, 4]]) paint(s, "body", "front", x, y, 1, 1, tube, 1);
    paint(s, "body", "front", 3, 5, 2, 2, metal, 1); paint(s, "body", "front", 3, 5, 1, 1, "#eef1f5", 1); paint(s, "body", "back", 2, 0, 4, 1, tube, 1);
  }
  if (ex.includes("mailbag")) {
    const bag = "#8a5a34", strap = "#5a3a20";
    for (let i = 0; i < 8; i++) { paint(s, "body", "front", Math.min(7, 1 + Math.round(i * 0.8)), i, 1, 1, strap, 1); paint(s, "body", "back", Math.max(0, 6 - Math.round(i * 0.8)), i, 1, 1, strap, 1); }
    paint(s, "body", "left", 0, 6, 4, 5, bag, 1); paint(s, "body", "front", 5, 7, 3, 4, bag, 1); paint(s, "body", "back", 0, 7, 2, 4, bag, 1);
    paint(s, "body", "front", 5, 7, 3, 1, shade(bag, 0.2), 1); paint(s, "body", "left", 0, 6, 4, 1, shade(bag, 0.2), 1);
    paint(s, "body", "front", 6, 6, 2, 1, WHITE, 1); paint(s, "body", "left", 1, 5, 2, 1, WHITE, 1); // letters sticking out
  }
  if (ex.includes("backpack")) {
    const col = look.pack ?? "#d9462f";
    paint(s, "body", "back", 1, 1, 6, 8, col, 1); paint(s, "body", "back", 2, 5, 4, 3, shade(col, -0.2), 1); paint(s, "body", "back", 2, 1, 4, 1, shade(col, 0.25), 1);
    paint(s, "body", "front", 1, 0, 1, 6, shade(col, -0.1), 1); paint(s, "body", "front", 6, 0, 1, 6, shade(col, -0.1), 1);
  }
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
  drawExtras(s, look);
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
export function eggIcon({ hair = HAIR.brown, skin = SKIN.light, shirt = "#c8382f", eyes = "#3d6fb3", hat, band, mark } = {}) {
  const g = image(16, 16), rows = [[6, 4], [5, 6], [4, 8], [3, 10], [3, 10], [2, 12], [2, 12], [2, 12], [2, 12], [2, 12], [3, 10], [3, 10], [4, 8], [6, 4]];
  rows.forEach(([x, w], i) => {
    const y = i + 1, c = y <= 4 ? hair : y <= 9 ? skin : shirt;
    rect(g, x, y, w, 1, c); px(g, x, y, shade(c, -0.25)); px(g, x + w - 1, y, shade(c, -0.25));
  });
  rect(g, 6, 1, 4, 1, shade(hair, -0.25)); rect(g, 6, 14, 4, 1, shade(shirt, -0.3));
  rect(g, 3, 5, 2, 1, hair); rect(g, 11, 5, 2, 1, hair);
  px(g, 5, 7, "#ffffff"); px(g, 6, 7, eyes); px(g, 9, 7, eyes); px(g, 10, 7, "#ffffff");
  rect(g, 7, 9, 2, 1, "#b5524a"); px(g, 6, 8, shade(skin, -0.12)); px(g, 9, 8, shade(skin, -0.12));
  rect(g, 7, 10, 2, 1, skin); px(g, 6, 10, WHITE); px(g, 9, 10, WHITE);
  px(g, 5, 2, shade(hair, 0.3)); px(g, 4, 3, shade(hair, 0.3));
  if (hat) { // a cap or helmet over the hair, with a band or badge
    rows.slice(0, 3).forEach(([x, w], k) => { rect(g, x, k + 1, w, 1, hat); px(g, x, k + 1, shade(hat, -0.25)); px(g, x + w - 1, k + 1, shade(hat, -0.25)); });
    rect(g, 3, 4, 10, 1, shade(hat, -0.3)); rect(g, 7, 2, 2, 2, band ?? WHITE);
  }
  for (const [x, y, c] of mark ?? []) px(g, x, y, c);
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

/** The eggs of the other kinds of townspeople (items furn:<kind>_spawn_egg): the same egg person, dressed for the job. */
export const EGGS = {
  // No cap: pigtails with pink ties sticking out of a teal egg, freckles and a white star, far from any job's colours.
  kid: { hair: HAIR.brown, shirt: "#1f9c94", eyes: "#3f8f4f", mark: [
    ...[[1, 5], [0, 6], [1, 6], [0, 7], [1, 7], [1, 8], [14, 5], [14, 6], [15, 6], [14, 7], [15, 7], [14, 8]].map(([x, y]) => [x, y, HAIR.brown]),
    [2, 5, "#ec6fa4"], [13, 5, "#ec6fa4"], [4, 8, "#f08a8a"], [11, 8, "#f08a8a"],
    [7, 11, WHITE], [8, 11, WHITE], [6, 12, WHITE], [7, 12, WHITE], [8, 12, WHITE], [9, 12, WHITE], [6, 13, WHITE], [9, 13, WHITE],
  ] },
  mail_carrier: { hair: HAIR.ginger, shirt: "#5b8fd9", eyes: "#3f8f4f", hat: POST, mark: [[6, 12, WHITE], [7, 12, WHITE], [8, 12, WHITE], [9, 12, WHITE], [6, 13, WHITE], [7, 13, "#c8382f"], [8, 13, WHITE], [9, 13, WHITE]] },
  doctor: { hair: HAIR.black, skin: SKIN.tan, shirt: WHITE, eyes: "#4a2f1a", mark: [[7, 11, "#d9382c"], [8, 11, "#d9382c"], [6, 12, "#d9382c"], [7, 12, "#d9382c"], [8, 12, "#d9382c"], [9, 12, "#d9382c"], [7, 13, "#d9382c"], [8, 13, "#d9382c"]] },
  teacher: { hair: HAIR.brown, skin: SKIN.pale, shirt: "#3f8f4f", mark: [[4, 7, "#5a4630"], [7, 7, "#5a4630"], [8, 7, "#5a4630"], [11, 7, "#5a4630"], [5, 6, "#5a4630"], [6, 6, "#5a4630"], [9, 6, "#5a4630"], [10, 6, "#5a4630"], [6, 12, WHITE], [7, 12, WHITE], [8, 12, WHITE], [9, 12, WHITE], [6, 13, WHITE], [9, 13, WHITE], [7, 13, "#22201f"], [8, 13, "#22201f"]] },
  police: { hair: HAIR.black, skin: SKIN.brown, shirt: "#2b3a5e", eyes: "#3a2616", hat: NAVY, band: GOLD, mark: [[9, 12, GOLD], [10, 12, GOLD], [9, 13, GOLD]] },
  firefighter: { hair: HAIR.dark, skin: SKIN.olive, shirt: "#c9a46a", eyes: "#4a2f1a", hat: "#d9382c", band: GOLD, mark: [[3, 12, HIVIS], [4, 12, HIVIS], [5, 12, HIVIS], [6, 12, HIVIS], [7, 12, HIVIS], [8, 12, HIVIS], [9, 12, HIVIS], [10, 12, HIVIS], [11, 12, HIVIS], [12, 12, HIVIS]] },
};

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
        textures: Object.fromEntries(SKINS.map(({ name }) => [name, `textures/entity/townsperson/${name}`])),
        geometry: { default: "geometry.furn_townsperson" },
        animations: { walk: "animation.furn_townsperson.walk", idle: "animation.furn_townsperson.idle", wave: "animation.furn_townsperson.wave", kid: "animation.furn_townsperson.kid", look_at_target: "animation.common.look_at_target" },
        // wave: while the furn:waving property is on (the Wave Goodbye item). kid: the bigger head and the skip of a kid.
        scripts: { animate: ["walk", "idle", { wave: "query.property('furn:waving')" }, { kid: "query.property('furn:kid')" }, "look_at_target"] },
        render_controllers: ["controller.render.furn_townsperson"],
        spawn_egg: { texture: "furn_townsperson_spawn_egg" },
      },
    },
  };
}
/** The Molang that picks the skin: nested "job is x ? its first skin + mark_variant : ...", ending in query.variant. */
function skinIndex() {
  let first = LOOKS.length + KID_LOOKS.length, open = 0, out = "";
  for (const job of JOB_KEYS) {
    out += `query.property('furn:job') == '${job}' ? ${first} + math.mod(query.mark_variant, ${JOB_LOOKS[job].length}) : (`;
    first += JOB_LOOKS[job].length; open++;
  }
  return out + "query.variant" + ")".repeat(open);
}
function renderController() {
  return {
    format_version: "1.8.0",
    render_controllers: {
      "controller.render.furn_townsperson": {
        arrays: { textures: { "Array.looks": SKINS.map(({ name }) => `Texture.${name}`) } },
        geometry: "Geometry.default",
        materials: [{ "*": "Material.default" }],
        // A job with a work outfit wears it (which of the job's looks: mark_variant); everybody else their own look (variant).
        textures: [`Array.looks[${skinIndex()}]`],
      },
    },
  };
}

// ---------- write ----------
function writePng(path, img) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, encodePng(img)); }
function writeJson(path, json) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(json, null, 2) + "\n"); }

const drawn = SKINS.map(({ name, look }) => ({ name, look, skin: drawSkin(look) }));
for (const { name, skin } of drawn) writePng(join(LIFE_RP, "textures", "entity", "townsperson", `${name}.png`), skin);
const skins = drawn.slice(0, LOOKS.length).map((d) => d.skin);
const eggs = Object.entries(EGGS).map(([kind, egg]) => [`${kind}_spawn_egg`, eggIcon(egg)]);
for (const [name, icon] of eggs) writePng(join(LIFE_RP, "textures", "items", `${name}.png`), icon);
writePng(join(LIFE_RP, "textures", "items", "cooper_coin.png"), coinIcon());
writePng(join(LIFE_RP, "textures", "items", "townsperson_spawn_egg.png"), eggIcon());
writePng(join(LIFE_RP, "textures", "items", "goodbye_wave.png"), waveIcon());
writeJson(join(LIFE_RP, "models", "entity", "townsperson.geo.json"), geometry());
writeJson(join(LIFE_RP, "entity", "townsperson.entity.json"), clientEntity());
writeJson(join(LIFE_RP, "render_controllers", "townsperson.render_controllers.json"), renderController());
console.log(`Wrote ${drawn.length} townsperson skins (${LOOKS.length} everyday, ${KID_LOOKS.length} kids, ${drawn.length - LOOKS.length - KID_LOOKS.length} work outfits), the model, client entity, render controller and ${3 + eggs.length} icons`);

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
  const others = drawn.slice(LOOKS.length), kids = others.filter((d) => d.look.kid).map((d) => d.skin), jobs = others.filter((d) => !d.look.kid).map((d) => d.skin);
  writePng(join(out, "kids_front.png"), sheet(kids.map(frontView), 8));
  writePng(join(out, "kids_back.png"), sheet(kids.map(backView), 8));
  writePng(join(out, "jobs_front.png"), sheet(jobs.map(frontView), 8));
  writePng(join(out, "jobs_back.png"), sheet(jobs.map(backView), 8));
  const eggSheet = image(eggs.length * 144 + 16, 160, "#2b2d33");
  eggs.forEach(([, icon], i) => { rect(eggSheet, 12 + i * 144, 12, 136, 136, bg); blit(eggSheet, icon, 16 + i * 144, 16, 8); });
  writePng(join(out, "spawn_eggs.png"), eggSheet);
  const raw = image(6 * (64 * 4 + 16) + 16, Math.ceil(skins.length / 6) * (64 * 4 + 16) + 16, "#2b2d33");
  skins.forEach((s, i) => { const x = 16 + (i % 6) * 272, y = 16 + Math.floor(i / 6) * 272; rect(raw, x, y, 256, 256, bg); blit(raw, s, x, y, 4); });
  writePng(join(out, "townspeople_skins_raw.png"), raw);
  for (const [name, icon] of [["cooper_coin", coinIcon()], ["townsperson_spawn_egg", eggIcon()], ["goodbye_wave", waveIcon()], ...eggs]) { const big = image(16 * 16 + 32, 16 * 16 + 32, bg); blit(big, icon, 16, 16, 16); writePng(join(out, `${name}.png`), big); }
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
