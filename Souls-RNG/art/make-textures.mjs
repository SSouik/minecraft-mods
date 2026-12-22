// Souls RNG texture generator. Draws every PNG of the add-on as pixel art.
// Run from anywhere:  node Souls-RNG/art/make-textures.mjs
// Recolour: change the colours in art/elements/<id>.mjs and run it again (it overwrites the PNGs).
// The flame stream, smoke and fireball reuse vanilla textures (textures/particle/particles, textures/items/fireball).
import path from "node:path";
import { ADDON, BP, Img, RP, fromGrid, saveJson, savePng } from "./lib.mjs";
import { ARMOR_ICON_GRIDS, armorIcon, armorLayer1, armorLayer2, capeGeometry, capeIcon, capeTexture, eyesGeometry, eyesTexture } from "./gear.mjs";

// ===== ELEMENTS: one file per element in art/elements/<id>.mjs. Adding one = new file + its id at the end of this list. =====
// The order is the order of the preview rows (keep it the same as src/elements/index.ts).
const ELEMENT_IDS = ["fire", "ice", "wind", "poison", "lightning", "water", "earth", "nature", "light", "shadow", "lava", "crystal", "void", "soul"];
// For a helper building a new element before it is in the list: `node art/make-textures.mjs --try <id>` adds it at the end
// for this run only and writes the preview to souls_preview_<id>.png (git-ignored scratch) instead of souls_preview.png.
const TRY = process.argv.includes("--try") ? process.argv[process.argv.indexOf("--try") + 1] : undefined;
if (TRY && !ELEMENT_IDS.includes(TRY)) ELEMENT_IDS.push(TRY);
const ELEMENTS = await Promise.all(ELEMENT_IDS.map(async (id) => (await import(`./elements/${id}.mjs`)).default));
for (const [i, el] of ELEMENTS.entries()) if (el.id !== ELEMENT_IDS[i]) throw new Error(`art/elements/${ELEMENT_IDS[i]}.mjs has id "${el.id}"`);
const FIRE = ELEMENTS.find((el) => el.id === "fire").colours; // the preview's big icon, stream and fireball are fire

// ===== COLOURS of the pack icon and preview =====
// The hand holding the power
const HAND_OUTLINE = "#4a2e1a";
const HAND = "#e2b07f";
const HAND_SHADE = "#b98455";
// Pack icon: background, its dithered glow, the frame, the discs behind the power icons
const ICON_BG = "#140c1c";
const ICON_GLOW = "#24163a";
const ICON_FRAME = "#3a2450";
const ICON_DISC = "#0c0812";
// Preview background
const PREVIEW_BG = "#1e1210";
const PREVIEW_SLOT = "#33201a";

// ===== preview art (16x16): a flame rising from an open, cupped hand (the pack icon until 2026-12-22) =====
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

// ===== the pack icon's hooded soul (64x64 art, drawn x2): an element's cape colours and glowing eyes =====
function disc(img, cx, cy, r, colour) {
  for (let y = Math.floor(cy - r); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r); x <= cx + r + 1; x++) if (Math.hypot(x - cx, y - cy) <= r) img.set(x, y, colour);
}
function hoodArt(el) {
  const img = new Img(64, 64);
  const c = el.cape, outline = el.capeIcon.outline;
  const cx = 32, top = 17, w = 26, h = w * 1.05;
  // pointed top, then wider down to the shoulders; the left third in the shade colour
  for (let y = 0; y < h; y++)
    for (let x = -w / 2; x <= w / 2; x++) {
      const t = y / h;
      const half = t < 0.15 ? (w / 2) * (t / 0.15) * 0.55 : (w / 2) * (0.55 + 0.45 * Math.min(1, (t - 0.15) / 0.5));
      if (Math.abs(x) > half) continue;
      img.set(Math.round(cx + x), top + y, Math.abs(x) > half - 1.2 || y < 1 ? outline : x < -half * 0.4 ? c.shade : c.base);
    }
  // dark face opening with a trim, and the two glowing eyes
  const fy = top + h * 0.42, fw = w * 0.3, fh = h * 0.3;
  for (let y = -fh; y <= fh; y++)
    for (let x = -fw; x <= fw; x++) if ((x / fw) ** 2 + (y / fh) ** 2 <= 1) img.set(Math.round(cx + x), Math.round(fy + y), y < -fh * 0.5 ? "#000000" : "#07040a");
  for (let a = 0; a < Math.PI * 2; a += 0.05) img.set(Math.round(cx + Math.cos(a) * (fw + 1)), Math.round(fy + Math.sin(a) * (fh + 1)), c.trim);
  const [outer, inner] = el.eyes;
  for (const side of [-1, 1]) {
    const ex = Math.round(cx + side * fw * 0.45);
    img.rect(ex - 1, Math.round(fy), 3, 2, outer);
    img.set(ex - side, Math.round(fy), inner);
    img.set(ex, Math.round(fy), inner);
  }
  return img;
}

// ===== a glowing orb (for the preview), drawn at any size =====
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

// ===== build everything =====
const itemIcons = {};
const capeIcons = {};
const armorIcons = { chestplate: {}, pants: {}, boots: {} };
const weaponIcons = {};
for (const el of ELEMENTS) {
  const { id } = el;
  // Power item icon
  itemIcons[id] = el.powerIcon();
  savePng(itemIcons[id], path.join(RP, "textures", "items", `${id}_power.png`));
  // Cape: item icon and worn texture
  capeIcons[id] = capeIcon(el);
  savePng(capeIcons[id], path.join(RP, "textures", "items", `${id}_cape.png`));
  savePng(capeTexture(el), path.join(RP, "textures", "models", "armor", `${id}_cape.png`));
  // Armour: item icons and the two armour layers; eyes: one texture per element
  for (const [piece, grid] of Object.entries(ARMOR_ICON_GRIDS)) {
    armorIcons[piece][id] = armorIcon(grid, el);
    savePng(armorIcons[piece][id], path.join(RP, "textures", "items", `${id}_${piece}.png`));
  }
  savePng(armorLayer1(el), path.join(RP, "textures", "models", "armor", `${id}_armor_1.png`));
  savePng(armorLayer2(el), path.join(RP, "textures", "models", "armor", `${id}_armor_2.png`));
  savePng(eyesTexture(el), path.join(RP, "textures", "models", "armor", `elem_eyes_${id}.png`));
  // Weapon (optional): elem:<id>_<weapon>, e.g. fire_sword.png
  if (el.weapon) {
    weaponIcons[id] = el.weaponIcon();
    savePng(weaponIcons[id], path.join(RP, "textures", "items", `${id}_${el.weapon}.png`));
  }
  // Anything only this element has (poison: the slime puddle block)
  el.extras?.();
}
// Shared geometries: the cape and the eyes
saveJson(capeGeometry(), path.join(RP, "models", "entity", "elem_cape.geo.json"));
saveJson(eyesGeometry(), path.join(RP, "models", "entity", "elem_eyes.geo.json"));

// Pack icon (128x128): a hooded soul with glowing eyes (Soul's cape colours), ringed by every element's power icon, the
// same 16x16 icon the item has in the game, each on a small dark disc rimmed in its element's colour. Element 0 sits at
// the top, the rest follow clockwise in ELEMENT_IDS order, so a new element joins the ring by itself.
// The big hand-and-flame art is only for the preview now; the item itself is a small flame.
const icon = powerIcon(FIRE);
const PI = 128, PI_C = 64, PI_RING = 47; // size, centre, ring radius (to the centre of each power icon)
const packIcon = new Img(PI, PI);
packIcon.rect(0, 0, PI, PI, ICON_FRAME);
packIcon.rect(4, 4, PI - 8, PI - 8, ICON_BG);
for (let y = 4; y < PI - 4; y++)
  for (let x = 4; x < PI - 4; x++) if (Math.hypot(x - PI_C, y - PI_C) < 54 && (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0) packIcon.set(x, y, ICON_GLOW);
packIcon.blit(hoodArt(ELEMENTS.find((el) => el.id === "soul")), 0, 0, 2);
ELEMENTS.forEach((el, k) => {
  const a = -Math.PI / 2 + (k / ELEMENTS.length) * Math.PI * 2;
  const cx = Math.round(PI_C + Math.cos(a) * PI_RING), cy = Math.round(PI_C + Math.sin(a) * PI_RING);
  disc(packIcon, cx - 0.5, cy - 0.5, 10.5, el.colours[1]);
  disc(packIcon, cx - 0.5, cy - 0.5, 9.5, ICON_DISC);
  packIcon.blit(itemIcons[el.id], cx - 8, cy - 8);
});
savePng(packIcon, path.join(BP, "pack_icon.png"));
savePng(packIcon, path.join(RP, "pack_icon.png"));

// Preview: the item icon, a flame stream and a fireball, x4; below, rows of every element's power, cape, chestplate, pants, boots
// and weapon x2 (the weapon row only has slots for elements that have a weapon)
const S = 4, PAD = 8, GAP = 16;
const ROW2 = 16 * 2 + 8; // icon slot size in the second row
const prev = new Img(GAP * 2 + (16 * S + 2 * PAD) * 3 + GAP * 2, 16 * S + 2 * PAD + 2 * GAP + 6 * ROW2 + 6 * GAP);
prev.rect(0, 0, prev.w, prev.h, PREVIEW_BG);
const slot = (i) => GAP + i * (16 * S + 2 * PAD + GAP);
for (let i = 0; i < 3; i++) prev.rect(slot(i), GAP, 16 * S + 2 * PAD, 16 * S + 2 * PAD, PREVIEW_SLOT);
prev.blit(icon, slot(0) + PAD, GAP + PAD, S);
// stream: a widening cone of little flame puffs
const stream = new Img(16, 16);
const F = FIRE;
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
// third to sixth row: the capes, chestplates, pants and boots
[capeIcons, armorIcons.chestplate, armorIcons.pants, armorIcons.boots].forEach((set, r) => {
  const y = row2Y + (r + 1) * (ROW2 + GAP);
  Object.values(set).forEach((ic, i) => {
    const x = GAP + i * (ROW2 + row2Gap);
    prev.rect(x, y, ROW2, ROW2, PREVIEW_SLOT);
    prev.blit(ic, x + 4, y + 4, 2);
  });
});
// seventh row: the weapons, in their element's column
{
  const y = row2Y + 5 * (ROW2 + GAP);
  ELEMENTS.forEach((el, i) => {
    if (!weaponIcons[el.id]) return;
    const x = GAP + i * (ROW2 + row2Gap);
    prev.rect(x, y, ROW2, ROW2, PREVIEW_SLOT);
    prev.blit(weaponIcons[el.id], x + 4, y + 4, 2);
  });
}
savePng(prev, path.join(ADDON, TRY ? `souls_preview_${TRY}.png` : "souls_preview.png"));
