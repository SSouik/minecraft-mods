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
const FIRE = ELEMENTS.find((el) => el.id === "fire").colours; // the pack icon and preview are fire

// ===== COLOURS of the pack icon and preview =====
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

// ===== pack icon art (16x16): a flame rising from an open, cupped hand =====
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

// Pack icon: dark ember background, glowing hand icon, 32x32 art scaled x4
// The big hand-and-flame art is for the pack icon and preview; the item itself is a small flame.
const icon = powerIcon(FIRE);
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
