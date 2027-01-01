// Draws every texture of the Cooper City add-on as pixel art and writes PNGs.
// Run from anywhere:  node Cooper-City-Core/art/make-textures.mjs
// No dependencies: a tiny PNG encoder (node:zlib + CRC32) is at the bottom.
//
// Writes:
//   packs/RP/textures/blocks/*.png   16x16 materials and screens (terrain atlas)
//   packs/RP/textures/items/*.png    16x16 inventory icons
//   ../Cooper-City-Food/packs/RP/textures/items/*.png   the food icons (art/food-icons.mjs)
//   packs/RP/textures/entity/seat.png  fully transparent (the seat is invisible)
//   packs/RP/textures/particle/kit_grid.png  32x16, the build kit placement map's tile and bar
//   packs/BP/pack_icon.png, packs/RP/pack_icon.png   128x128
//   furniture_preview.png            everything side by side, scaled up
import { mkdirSync, writeFileSync } from "node:fs";
import { rpPath } from "./route.mjs";
import { corePackIcon, kitchenPackIcon, livingRoomPackIcon, bathroomPackIcon, bedroomPackIcon, gameRoomPackIcon, buildingPackIcon, christmasPackIcon, lifePackIcon, carsPackIcon, townPackIcon, foodPackIcon } from "./pack-icons.mjs";
import { foodIcons } from "./food-icons.mjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

// ===== COLOURS: change these and re-run =====
const C = {
  woodDark: "#5b3a21", woodDarkGrain: "#4a2e19", woodDarkLight: "#6e472a",
  woodLight: "#b58a57", woodLightGrain: "#9c7446", woodLightLight: "#c99f6c",
  greyFabric: "#7d8187", greyCushion: "#9da1a7",
  redFabric: "#a3282c", redCushion: "#c23a3d",
  blueFabric: "#2f5d9e", blueCushion: "#4479c2",
  chairCushion: "#b8332f",
  plasticBlack: "#1d1d23", plasticSpeck: "#27272f",
  metalDark: "#3a3d42", metalSilver: "#c3c7cc", metalShine: "#dde0e4",
  screenOff: "#0f161d", screenGlare: "#1d2b37",
  sky: "#63b9ff", skyTop: "#3f8fe0", sun: "#ffe04a", grass: "#4caf3c", grassDark: "#3a8e2e",
  dirt: "#8a5a32", pig: "#f4a3b4", pigDark: "#d9788f", white: "#ffffff", black: "#000000",
  ledOff: "#202836", ledOn: "#38d8ff",
  wall: "#e9dcc3", floor: "#9c7446",
  // bathroom
  porcelain: "#f2f5f7", porcelainShade: "#dde4ea",
  paintWhite: "#e8e6df", paintLine: "#d2cfc6",
  marble: "#eef0f2", marbleVein: "#b9bec6",
  water: "#3d8fe0", waterLight: "#6fb4f5", waterDeep: "#2b6fc0",
  towel: "#3fb5ad", towelStripe: "#e8f7f5",
  bottle: "#ff7ac0", bottleCap: "#ffffff",
  cup: "#7ec8ff", brush: "#ffd23f",
  mirror: "#c6dbe7", mirrorGlare: "#f4fbff",
  toiletSeat: "#f8f8f6",
  tileBlue: "#9fd3e6",
};

// ===== UPHOLSTERY COLOURS: one couch and one arm chair per colour =====
// Grey and red couches and the blue arm chair already existed with their own
// textures (fabric_grey/red/blue); every other colour gets fabric_<c> + cushion_<c>.
export const UPHOLSTERY = {
  white: "#e4e7e8", light_grey: "#a3a39c", grey: "#7d8187", black: "#2b2b31",
  brown: "#76492a", red: "#a3282c", orange: "#e8741a", yellow: "#e8b923",
  lime: "#6fb21c", green: "#52701e", cyan: "#16878f", light_blue: "#3aa9d6",
  blue: "#2f5d9e", purple: "#7a2fab", magenta: "#b5409f", pink: "#e98aaa",
};
const OLD_FABRIC = { grey: [C.greyFabric, C.greyCushion], red: [C.redFabric, C.redCushion], blue: [C.blueFabric, C.blueCushion] };
// ===== CABINET FINISHES: bathroom and mirror cabinets in each =====
// "white" is the original (paint_white). Woods get grain, paints get panel lines.
export const CABINET_FINISHES = {
  oak: { kind: "wood", base: "#b8874f" },
  walnut: { kind: "wood", base: "#5e3b24" },
  birch: { kind: "wood", base: "#d9c391" },
  sage: { kind: "paint", base: "#9cae8a" },
  blue: { kind: "paint", base: "#33506e" },
  grey: { kind: "paint", base: "#8b9095" },
  charcoal: { kind: "paint", base: "#3b3e42" },
};
C.brass = "#c9a24a";
const finishColour = (f) => (f === "white" ? C.paintWhite : CABINET_FINISHES[f].base);
const upholstery = (c) => OLD_FABRIC[c] ?? [UPHOLSTERY[c], shade(UPHOLSTERY[c], c === "white" ? 0.5 : 0.18)];

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..");
const RP = join(ROOT, "packs", "RP");
const BP = join(ROOT, "packs", "BP");

// ---------- tiny canvas ----------
function hex(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}
function image(w, h, fill) {
  const img = { w, h, data: new Uint8Array(w * h * 4) };
  if (fill) rect(img, 0, 0, w, h, fill);
  return img;
}
function px(img, x, y, c) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const [r, g, b, a] = hex(c);
  img.data.set([r, g, b, a], (y * img.w + x) * 4);
}
function rect(img, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(img, i, j, c);
}
function get(img, x, y) {
  const o = (y * img.w + x) * 4;
  return [...img.data.slice(o, o + 4)];
}
function shade(c, f) {
  const [r, g, b, a] = hex(c);
  const k = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
  return [k(r), k(g), k(b), a];
}
function hsv(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1), 255];
}
function blit(dst, src, dx, dy, scale = 1) {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      let c = get(src, x, y);
      if (c[3] === 0) continue;
      if (c[3] < 255) {
        // see-through pixel: mix it over what is already there
        const d = get(dst, dx + x * scale, dy + y * scale), a = c[3] / 255;
        c = [0, 1, 2].map((i) => Math.round(c[i] * a + d[i] * (1 - a))).concat(255);
      }
      rect(dst, dx + x * scale, dy + y * scale, scale, scale, c);
    }
}
// Deterministic noise so re-running gives identical files.
let seed = 1234;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------- materials ----------
function wood(base, grain, light) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) {
    if (y % 4 === 1) for (let x = 0; x < 16; x++) if (rand() < 0.8) px(img, x, y, grain);
    if (y % 4 === 3) for (let x = 0; x < 16; x++) if (rand() < 0.3) px(img, x, y, light);
  }
  px(img, 5, 2, grain); px(img, 6, 2, grain); px(img, 11, 10, grain); px(img, 12, 10, grain);
  return img;
}
function fabric(base) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      let f = (x + y) % 2 === 0 ? 0.06 : -0.06;
      if (rand() < 0.12) f -= 0.08;
      px(img, x, y, shade(base, f));
    }
  return img;
}
function speckle(base, speck, chance = 0.15) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (rand() < chance) px(img, x, y, speck);
  return img;
}
function brushed(base, shine) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) {
    const f = y % 3 === 0 ? 0.12 : y % 3 === 1 ? 0 : -0.06;
    for (let x = 0; x < 16; x++) px(img, x, y, rand() < 0.1 ? shine : shade(base, f));
  }
  return img;
}

// ---------- screens (content drawn inside the UV window the model uses) ----------
// Windows must match SCREEN_WINDOWS in make-models.mjs.
const WIN = { tv: [1, 4, 14, 8], pc: [0, 3, 16, 10], phone: [4, 1, 8, 14], tablet: [0, 2, 16, 12] };

function screenOff() {
  const img = image(16, 16, C.screenOff);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 11 === 3 || (x + y) % 11 === 4) px(img, x, y, C.screenGlare);
  return img;
}
// Outdoor scene: sky, sun, hills and a little pig. Used for the TV show.
function sceneInto(img, [x0, y0, w, h], withPig = true) {
  for (let y = 0; y < h; y++) rect(img, x0, y0 + y, w, 1, y < h / 3 ? C.skyTop : C.sky);
  rect(img, x0 + w - 4, y0 + 1, 2, 2, C.sun);
  const ground = y0 + Math.ceil(h * 0.62);
  for (let x = 0; x < w; x++) {
    const hill = Math.round(Math.sin((x + 1) / 2.2) * 1.2);
    for (let y = ground - hill; y < y0 + h; y++) px(img, x0 + x, y, y === ground - hill ? C.grass : y > ground + 1 ? C.dirt : C.grassDark);
  }
  if (withPig) {
    rect(img, x0 + 2, ground - 2, 3, 2, C.pig);
    px(img, x0 + 2, ground, C.pigDark); px(img, x0 + 4, ground, C.pigDark);
    px(img, x0 + 4, ground - 2, C.pigDark);
  }
  return img;
}
function tvShow() {
  const img = screenOff();
  sceneInto(img, WIN.tv);
  return img;
}
// Platform game: dark sky, blocks, a hero, coins, score dots.
function gameInto(img, [x0, y0, w, h]) {
  rect(img, x0, y0, w, h, "#1b2350");
  for (let i = 0; i < w; i += 3) px(img, x0 + i + 1, y0 + 1 + (i % 2), "#ffffff");
  rect(img, x0, y0 + h - 2, w, 2, C.dirt);
  rect(img, x0, y0 + h - 2, w, 1, C.grass);
  const py = y0 + h - 5;
  rect(img, x0 + Math.floor(w * 0.55), py, Math.max(2, Math.floor(w / 4)), 1, C.grass);
  px(img, x0 + Math.floor(w * 0.6), py - 2, C.sun);
  px(img, x0 + Math.floor(w * 0.75), py - 2, C.sun);
  // hero
  rect(img, x0 + 2, y0 + h - 4, 1, 2, "#e83b3b");
  px(img, x0 + 2, y0 + h - 5, "#f2c48d");
  // enemy (a green cube)
  rect(img, x0 + w - 3, y0 + h - 4, 2, 2, "#4fc23a");
  return img;
}
// Big pig face filling the window.
function pigInto(img, [x0, y0, w, h]) {
  rect(img, x0, y0, w, h, C.pig);
  const cx = x0 + Math.floor(w / 2);
  const ey = y0 + Math.floor(h * 0.3);
  rect(img, x0 + 1, ey, 1, 1, C.black); rect(img, x0 + w - 2, ey, 1, 1, C.black);
  px(img, x0 + 1, ey - 1, C.white); px(img, x0 + w - 2, ey - 1, C.white);
  const sy = y0 + Math.floor(h * 0.55);
  rect(img, cx - 2, sy, 4, 2, C.pigDark);
  px(img, cx - 1, sy + 1, "#7a3043"); px(img, cx, sy + 1, "#7a3043");
  rect(img, x0, y0, w, 1, C.pigDark);
  return img;
}
// Home screen: wallpaper + rows of colourful app icons.
function homeInto(img, [x0, y0, w, h]) {
  for (let y = 0; y < h; y++) rect(img, x0, y0 + y, w, 1, shade("#5a3fb0", (y / h) * 0.35 - 0.1));
  px(img, x0 + w - 2, y0, C.white); px(img, x0 + 1, y0, C.white);
  const colours = ["#ff5a5a", "#ffb020", "#3ad16a", "#2fa8ff", "#c95aff", "#ff7ac0", "#ffe14a", "#40e0d0", "#ffffff"];
  const size = 2, gap = w >= 12 ? 2 : 1;
  const cols = Math.floor((w - 1) / (size + gap));
  const rows = Math.floor((h - 4) / (size + gap));
  let k = 0;
  const left = x0 + Math.floor((w - (cols * (size + gap) - gap)) / 2);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) rect(img, left + c * (size + gap), y0 + 2 + r * (size + gap), size, size, colours[k++ % colours.length]);
  rect(img, x0, y0 + h - 2, w, 2, shade("#000000", 0.25));
  for (let c = 0; c < cols; c++) rect(img, left + c * (size + gap), y0 + h - 2, size, 1, colours[(c * 2) % colours.length]);
  return img;
}
function withScreen(fn, win) {
  const img = screenOff();
  return fn(img, WIN[win]);
}

function rgbGlow() {
  const img = image(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(img, x, y, hsv(((y * 22 + x * 6) % 360), 0.85, 1));
  return img;
}
function glassDark() {
  const img = image(16, 16, "#14141b");
  for (let i = 0; i < 16; i++) px(img, i, 15 - i, "#22222c");
  return img;
}
function keyboard(on) {
  const img = image(16, 16, C.plasticBlack);
  for (let y = 1; y < 16; y += 3)
    for (let x = 1; x < 16; x += 2) {
      rect(img, x, y, 1, 2, on ? hsv((x * 24) % 360, 0.8, 1) : "#4a4a55");
    }
  return img;
}
function controllerPad() {
  const img = image(16, 16, C.plasticBlack);
  // d-pad
  rect(img, 2, 6, 5, 1, "#8a8a95"); rect(img, 4, 4, 1, 5, "#8a8a95");
  // buttons
  rect(img, 11, 3, 2, 2, "#3ad16a"); rect(img, 13, 6, 2, 2, "#ff5a5a");
  rect(img, 9, 6, 2, 2, "#2fa8ff"); rect(img, 11, 9, 2, 2, "#ffe14a");
  // sticks
  rect(img, 4, 11, 2, 2, "#55555f"); rect(img, 9, 12, 2, 2, "#55555f");
  return img;
}

// ---------- bathroom materials ----------
function porcelain() {
  const img = image(16, 16, C.porcelain);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (rand() < 0.08) px(img, x, y, C.porcelainShade);
  return img;
}
function paintedWood(base = C.paintWhite, line = C.paintLine) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (x % 8 === 0 || rand() < 0.04) px(img, x, y, line);
  return img;
}
function marble() {
  const img = image(16, 16, C.marble);
  for (let x = 0; x < 16; x++) {
    px(img, x, Math.round(4 + Math.sin(x / 2.5) * 2), C.marbleVein);
    px(img, x, Math.round(11 + Math.cos(x / 3) * 2), shade(C.marbleVein, 0.3));
  }
  return img;
}
function water() {
  const img = image(16, 16, C.water);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const w = Math.sin((x + y * 0.7) / 1.6);
      if (w > 0.85) px(img, x, y, C.waterLight);
      else if (w < -0.9) px(img, x, y, C.waterDeep);
    }
  return img;
}
// See-through glass for the shower: faint blue tint and a few streaks.
function glassClear() {
  const img = image(16, 16, [205, 235, 255, 55]);
  for (let i = 0; i < 16; i++) {
    px(img, i, 15 - i, [255, 255, 255, 140]);
    if (i < 12) px(img, i + 4, 15 - i, [255, 255, 255, 90]);
  }
  rect(img, 0, 0, 16, 1, [180, 215, 240, 120]);
  return img;
}
// Frosted glass for the window: milky, lets light through, no clear view.
function glassFrosted() {
  const img = image(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(img, x, y, [236, 243, 248, rand() < 0.3 ? 215 : 195]);
  for (let i = 2; i < 14; i++) px(img, i, 14 - i, [255, 255, 255, 235]);
  return img;
}
function mirror() {
  const img = image(16, 16, C.mirror);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (rand() < 0.1) px(img, x, y, shade(C.mirror, -0.05));
  for (let i = 0; i < 16; i++) {
    px(img, i, 13 - i, C.mirrorGlare);
    px(img, i + 1, 13 - i, C.mirrorGlare);
    px(img, i, 17 - i, shade(C.mirrorGlare, -0.05));
  }
  // frame line around the edge
  rect(img, 0, 0, 16, 1, C.metalSilver); rect(img, 0, 15, 16, 1, C.metalSilver);
  rect(img, 0, 0, 1, 16, C.metalSilver); rect(img, 15, 0, 1, 16, C.metalSilver);
  return img;
}
function nozzles() {
  const img = brushed(C.metalSilver, C.metalShine);
  for (let y = 2; y < 15; y += 3) for (let x = 2; x < 15; x += 3) px(img, x, y, C.metalDark);
  return img;
}
function drain() {
  const img = image(16, 16, C.metalSilver);
  for (let y = 2; y < 15; y += 2) rect(img, 2, y, 12, 1, C.metalDark);
  return img;
}
function towel() {
  const img = fabric(C.towel);
  rect(img, 0, 3, 16, 1, C.towelStripe); rect(img, 0, 12, 16, 1, C.towelStripe);
  return img;
}
function paper() {
  const img = image(16, 16, C.white);
  for (let y = 0; y < 16; y += 4) rect(img, 0, y, 16, 1, "#e9e9e9");
  return img;
}
function bottle() {
  const img = image(16, 16, C.bottle);
  rect(img, 0, 0, 16, 3, C.bottleCap);
  rect(img, 2, 7, 12, 5, C.white); rect(img, 4, 9, 8, 1, shade(C.bottle, -0.2));
  return img;
}

const blocks = {
  wood_dark: wood(C.woodDark, C.woodDarkGrain, C.woodDarkLight),
  wood_light: wood(C.woodLight, C.woodLightGrain, C.woodLightLight),
  fabric_grey: fabric(C.greyFabric),
  cushion_grey: fabric(C.greyCushion),
  fabric_red: fabric(C.redFabric),
  cushion_red: fabric(C.redCushion),
  fabric_blue: fabric(C.blueFabric),
  cushion_blue: fabric(C.blueCushion),
  cushion_chair: fabric(C.chairCushion),
  plastic_black: speckle(C.plasticBlack, C.plasticSpeck),
  metal_dark: brushed(C.metalDark, "#4d5157"),
  metal_silver: brushed(C.metalSilver, C.metalShine),
  screen_off: screenOff(),
  tv_show: tvShow(),
  pc_game: withScreen(gameInto, "pc"),
  glass_dark: glassDark(),
  rgb_glow: rgbGlow(),
  keyboard: keyboard(false),
  keyboard_rgb: keyboard(true),
  led_off: image(16, 16, C.ledOff),
  led_on: image(16, 16, C.ledOn),
  controller: controllerPad(),
  phone_home: withScreen(homeInto, "phone"),
  phone_game: withScreen(gameInto, "phone"),
  phone_pig: withScreen(pigInto, "phone"),
  tablet_home: withScreen(homeInto, "tablet"),
  tablet_game: withScreen(gameInto, "tablet"),
  tablet_pig: withScreen(pigInto, "tablet"),
  porcelain: porcelain(),
  toilet_seat: image(16, 16, C.toiletSeat),
  paint_white: paintedWood(),
  marble: marble(),
  water: water(),
  glass_clear: glassClear(),
  glass_frosted: glassFrosted(),
  mirror: mirror(),
  nozzles: nozzles(),
  drain: drain(),
  towel: towel(),
  paper: paper(),
  bottle: bottle(),
  cup: speckle(C.cup, shade(C.cup, 0.3), 0.1),
  brush: speckle(C.brush, C.white, 0.2),
};
for (const c of Object.keys(UPHOLSTERY)) {
  if (OLD_FABRIC[c]) continue;
  const [f, k] = upholstery(c);
  blocks[`fabric_${c}`] = fabric(f);
  blocks[`cushion_${c}`] = fabric(k);
}
// Cabinet finishes (after the fabrics so their noise stays the same).
for (const [f, { kind, base }] of Object.entries(CABINET_FINISHES)) {
  blocks[`cabinet_${f}`] = kind === "wood" ? wood(base, shade(base, -0.15), shade(base, 0.12)) : paintedWood(base, shade(base, -0.1));
}
blocks.brass = brushed(C.brass, shade(C.brass, 0.35));
// Multi-block TV screens: the picture area is (16W-4) x (16H-4) block pixels,
// top-left of a power-of-two texture (sizes match BIG_TV_SIZES in make-models.mjs).
// The show is drawn at half size and doubled, so it looks like the small TV's.
const BIG_SCREENS = { medium: [28, 12, 32, 16], large: [44, 28, 64, 32], xl: [60, 44, 64, 64] };
for (const [size, [sw, sh, tw, th]] of Object.entries(BIG_SCREENS)) {
  const off = image(tw, th, C.screenOff);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if ((x + y) % 23 < 2) px(off, x, y, C.screenGlare);
  blocks[`screen_off_${size}`] = off;
  const half = sceneInto(image(sw / 2, sh / 2, C.screenOff), [0, 0, sw / 2, sh / 2]);
  const show = image(tw, th, C.screenOff);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) show.data.set(half.data.subarray(((y >> 1) * half.w + (x >> 1)) * 4, ((y >> 1) * half.w + (x >> 1)) * 4 + 4), (y * tw + x) * 4);
  blocks[`tv_show_${size}`] = show;
}

// ---------- inventory icons (transparent background) ----------
function icon(draw) {
  const img = image(16, 16);
  draw(img);
  return img;
}
function couchIcon(fab, cush) {
  return icon((g) => {
    rect(g, 1, 4, 14, 6, shade(fab, -0.1)); // back
    rect(g, 3, 5, 10, 4, cush); // back pillows
    px(g, 7, 5, shade(cush, -0.2)); px(g, 8, 5, shade(cush, -0.2)); rect(g, 7, 6, 2, 3, shade(cush, -0.12));
    rect(g, 0, 7, 3, 6, fab); rect(g, 13, 7, 3, 6, fab); // arms
    rect(g, 0, 7, 3, 1, shade(fab, 0.15)); rect(g, 13, 7, 3, 1, shade(fab, 0.15));
    rect(g, 3, 9, 10, 2, shade(cush, 0.1)); // seat
    rect(g, 3, 11, 10, 2, fab);
    rect(g, 1, 13, 1, 2, C.woodDark); rect(g, 14, 13, 1, 2, C.woodDark);
  });
}
function armchairIcon(f, c) {
  return icon((g) => {
    rect(g, 3, 1, 10, 9, shade(f, -0.1));
    rect(g, 5, 2, 6, 7, c);
    rect(g, 1, 7, 4, 6, f); rect(g, 11, 7, 4, 6, f);
    rect(g, 1, 7, 4, 1, shade(f, 0.15)); rect(g, 11, 7, 4, 1, shade(f, 0.15));
    rect(g, 5, 9, 6, 2, shade(c, 0.1)); rect(g, 5, 11, 6, 2, f);
    rect(g, 2, 13, 1, 2, C.woodDark); rect(g, 13, 13, 1, 2, C.woodDark);
  });
}
const icons = {
  flat_tv: icon((g) => {
    rect(g, 0, 2, 16, 10, C.plasticBlack);
    sceneInto(g, [1, 3, 14, 8]);
    rect(g, 7, 12, 2, 2, C.metalDark); rect(g, 4, 14, 8, 1, C.metalDark);
  }),
  wall_tv: icon((g) => {
    rect(g, 0, 3, 16, 10, C.plasticBlack);
    sceneInto(g, [1, 4, 14, 8]);
    rect(g, 6, 2, 4, 1, C.metalDark);
  }),
  couch_grey: couchIcon(C.greyFabric, C.greyCushion),
  couch_red: couchIcon(C.redFabric, C.redCushion),
  armchair: icon((g) => {
    const f = C.blueFabric, c = C.blueCushion;
    rect(g, 3, 1, 10, 9, shade(f, -0.1));
    rect(g, 5, 2, 6, 7, c);
    rect(g, 1, 7, 4, 6, f); rect(g, 11, 7, 4, 6, f);
    rect(g, 1, 7, 4, 1, shade(f, 0.15)); rect(g, 11, 7, 4, 1, shade(f, 0.15));
    rect(g, 5, 9, 6, 2, shade(c, 0.1)); rect(g, 5, 11, 6, 2, f);
    rect(g, 2, 13, 1, 2, C.woodDark); rect(g, 13, 13, 1, 2, C.woodDark);
  }),
  dining_table: icon((g) => {
    rect(g, 0, 4, 16, 2, C.woodLight); rect(g, 0, 4, 16, 1, C.woodLightLight);
    rect(g, 1, 6, 14, 1, C.woodLightGrain);
    rect(g, 1, 7, 2, 8, C.woodLightGrain); rect(g, 13, 7, 2, 8, C.woodLightGrain);
  }),
  dining_chair: icon((g) => {
    rect(g, 4, 1, 1, 9, C.woodLightGrain); rect(g, 11, 1, 1, 9, C.woodLightGrain);
    rect(g, 5, 2, 6, 3, C.woodLight);
    rect(g, 3, 9, 10, 2, C.woodLight); rect(g, 4, 8, 8, 1, C.chairCushion);
    rect(g, 4, 11, 1, 4, C.woodLightGrain); rect(g, 11, 11, 1, 4, C.woodLightGrain);
  }),
  gaming_pc: icon((g) => {
    rect(g, 0, 2, 10, 8, C.plasticBlack);
    gameInto(g, [1, 3, 8, 6]);
    rect(g, 4, 10, 2, 2, C.plasticBlack); rect(g, 2, 12, 6, 1, C.plasticBlack);
    rect(g, 11, 1, 5, 13, C.plasticBlack);
    for (let y = 2; y < 13; y++) px(g, 13, y, hsv(y * 30, 0.85, 1));
    rect(g, 0, 14, 9, 2, "#3a3a44");
    for (let x = 0; x < 9; x += 2) px(g, x, 14, hsv(x * 40, 0.8, 1));
  }),
  game_console: icon((g) => {
    rect(g, 1, 5, 11, 4, C.plasticBlack); rect(g, 2, 7, 8, 1, C.ledOn);
    rect(g, 1, 5, 11, 1, "#33333d");
    rect(g, 7, 10, 8, 3, C.plasticBlack); rect(g, 7, 13, 2, 2, C.plasticBlack); rect(g, 13, 13, 2, 2, C.plasticBlack);
    px(g, 9, 11, "#8a8a95"); px(g, 8, 11, "#8a8a95"); px(g, 9, 10, "#8a8a95");
    px(g, 12, 11, "#ff5a5a"); px(g, 13, 10, "#3ad16a"); px(g, 13, 12, "#2fa8ff");
  }),
  tablet: icon((g) => {
    rect(g, 0, 2, 16, 12, C.plasticBlack);
    homeInto(g, [1, 3, 14, 10]);
  }),
  phone: icon(() => {}), // drawn later with phoneIcon (half size)

  // ----- bathroom -----
  toilet: icon((g) => {
    const p = C.porcelain, s = C.porcelainShade;
    rect(g, 3, 0, 10, 6, p); rect(g, 3, 5, 10, 1, s); rect(g, 2, 0, 12, 1, s); // tank + lid
    rect(g, 10, 2, 2, 1, C.metalSilver); // handle
    rect(g, 1, 7, 14, 2, C.toiletSeat); rect(g, 1, 8, 14, 1, s); // seat
    rect(g, 2, 9, 12, 3, p); rect(g, 4, 9, 8, 1, C.water); // bowl
    rect(g, 5, 12, 6, 4, p); rect(g, 5, 15, 6, 1, s); // base
  }),
  sink: icon((g) => {
    const p = C.porcelain, s = C.porcelainShade;
    rect(g, 7, 0, 2, 3, C.metalSilver); rect(g, 4, 0, 4, 1, C.metalSilver); // tap
    px(g, 4, 1, C.waterLight); px(g, 4, 2, C.water); px(g, 4, 3, C.waterLight);
    rect(g, 0, 4, 16, 4, p); rect(g, 1, 4, 14, 1, C.water); rect(g, 0, 7, 16, 1, s); // basin
    rect(g, 6, 8, 4, 8, p); rect(g, 9, 8, 1, 8, s); // pedestal
  }),
  bathtub: icon((g) => {
    const p = C.porcelain, s = C.porcelainShade;
    rect(g, 12, 1, 1, 4, C.metalSilver); rect(g, 9, 1, 3, 1, C.metalSilver); // tap
    rect(g, 0, 5, 16, 7, p); rect(g, 1, 6, 14, 2, C.water); rect(g, 1, 6, 14, 1, C.waterLight);
    rect(g, 0, 11, 16, 1, s);
    rect(g, 1, 12, 2, 3, C.metalSilver); rect(g, 13, 12, 2, 3, C.metalSilver); // feet
  }),
  shower_head: icon((g) => {
    rect(g, 13, 0, 3, 5, C.metalSilver); // wall plate
    rect(g, 6, 2, 8, 1, C.metalSilver); // arm
    rect(g, 2, 3, 7, 2, C.metalSilver); rect(g, 2, 4, 7, 1, C.metalDark); // head
    for (let i = 0; i < 6; i++) for (let y = 6 + (i % 2) * 2; y < 16; y += 4) px(g, 2 + i + (i > 2 ? 1 : 0), y, i % 2 ? C.waterLight : C.water);
  }),
  shower_tray: icon((g) => {
    rect(g, 0, 9, 16, 5, C.porcelain); rect(g, 0, 13, 16, 1, C.porcelainShade);
    rect(g, 1, 9, 14, 1, C.porcelainShade); rect(g, 6, 10, 4, 1, C.metalDark);
  }),
  shower_glass: icon((g) => {
    rect(g, 2, 0, 12, 16, C.metalSilver);
    rect(g, 3, 1, 10, 14, [205, 235, 255, 120]);
    for (let i = 0; i < 8; i++) px(g, 4 + i, 12 - i, [255, 255, 255, 220]);
  }),
  vanity_cabinet: icon((g) => {
    rect(g, 0, 1, 16, 3, C.marble); rect(g, 0, 3, 16, 1, C.marbleVein);
    rect(g, 1, 4, 14, 12, C.paintWhite); rect(g, 7, 5, 1, 10, C.paintLine); rect(g, 8, 5, 1, 10, C.paintLine);
    rect(g, 6, 9, 1, 3, C.metalSilver); rect(g, 9, 9, 1, 3, C.metalSilver);
  }),
  mirror_cabinet: icon((g) => {
    rect(g, 2, 1, 12, 14, C.paintWhite);
    rect(g, 3, 2, 10, 12, C.mirror);
    for (let i = 0; i < 9; i++) px(g, 4 + i, 12 - i, C.mirrorGlare);
    rect(g, 11, 7, 1, 2, C.metalSilver);
  }),
  bathroom_window: icon((g) => {
    rect(g, 1, 0, 14, 16, C.paintWhite);
    rect(g, 3, 2, 10, 5, [236, 243, 248, 230]); rect(g, 3, 9, 10, 5, [236, 243, 248, 230]);
    px(g, 5, 5, C.white); px(g, 6, 4, C.white); px(g, 5, 12, C.white); px(g, 6, 11, C.white);
  }),
};

// TV icons: size (screen width x height inside a black frame) and mount.
function tvIcon(w, h, mount) {
  return icon((g) => {
    const x = Math.floor((16 - w - 2) / 2);
    const y = mount === "ceiling" ? 16 - h - 4 : mount === "stand" ? 13 - h - 2 : Math.floor((16 - h - 2) / 2);
    rect(g, x, y, w + 2, h + 2, C.plasticBlack);
    sceneInto(g, [x + 1, y + 1, w, h]);
    if (mount === "stand") {
      rect(g, 7, y + h + 2, 2, 13 - (y + h + 2) + 1, C.metalDark);
      rect(g, Math.max(1, x + 1), 14, Math.min(14, w), 1, C.metalDark);
    } else if (mount === "ceiling") {
      rect(g, 7, 0, 2, y, C.metalDark); rect(g, 5, 0, 6, 1, C.metalDark);
    } else {
      rect(g, 6, y - 1, 4, 1, C.metalDark);
    }
  });
}
// Icons for the small ceiling TV and the multi-block TVs (BIG_TV_SIZES in
// make-models.mjs): small 1x1, medium 2x1, large 3x2, xl 4x3.
const TV_ICON_SIZES = { small: [8, 5], medium: [12, 5], large: [13, 8], xl: [14, 10] };
for (const [size, [w, h]] of Object.entries(TV_ICON_SIZES))
  for (const mount of ["stand", "wall", "ceiling"]) {
    if (size === "small" && mount !== "ceiling") continue; // = flat_tv / wall_tv
    icons[`${size}_${mount}_tv`] = tvIcon(w, h, mount);
  }

// Cabinet icons, one per finish (white = the original icons above).
function vanityIcon(body, handle) {
  return icon((g) => {
    rect(g, 0, 1, 16, 3, C.marble); rect(g, 0, 3, 16, 1, C.marbleVein);
    rect(g, 1, 4, 14, 12, body); rect(g, 7, 5, 1, 10, shade(body, -0.15)); rect(g, 8, 5, 1, 10, shade(body, -0.15));
    rect(g, 6, 9, 1, 3, handle); rect(g, 9, 9, 1, 3, handle);
  });
}
function mirrorIcon(body, handle) {
  return icon((g) => {
    rect(g, 2, 1, 12, 14, body);
    rect(g, 3, 2, 10, 12, C.mirror);
    for (let i = 0; i < 9; i++) px(g, 4 + i, 12 - i, C.mirrorGlare);
    rect(g, 11, 7, 1, 2, handle);
  });
}
// Wall (overhead) cabinet: two tall doors, handles low (you reach up to it).
function wallCabinetIcon(body, handle) {
  return icon((g) => {
    rect(g, 1, 0, 14, 13, body);
    rect(g, 1, 12, 14, 1, shade(body, -0.25));
    rect(g, 7, 1, 1, 11, shade(body, -0.15)); rect(g, 8, 1, 1, 11, shade(body, -0.15));
    rect(g, 6, 8, 1, 3, handle); rect(g, 9, 8, 1, 3, handle);
  });
}
icons.wall_cabinet = wallCabinetIcon(C.paintWhite, C.metalSilver);
for (const f of Object.keys(CABINET_FINISHES)) {
  const handle = f === "sage" || f === "blue" ? C.brass : C.metalSilver;
  icons[`wall_cabinet_${f}`] = wallCabinetIcon(finishColour(f), handle);
  icons[`vanity_cabinet_${f}`] = vanityIcon(finishColour(f), handle);
  icons[`mirror_cabinet_${f}`] = mirrorIcon(finishColour(f), handle);
}

// Colour icons: couch_<c> (grey and red exist above) and armchair_<c> (blue = "armchair" above).
for (const c of Object.keys(UPHOLSTERY)) {
  const [f, k] = upholstery(c);
  if (!icons[`couch_${c}`]) icons[`couch_${c}`] = couchIcon(f, k);
  if (c !== "blue") icons[`armchair_${c}`] = armchairIcon(f, k);
}

// ---------- write ----------
// ===== Variants (2026-12-21): lights, fridges, bathroom styles, dining finishes =====
// Kept at the end so earlier noise (and committed PNGs) stays the same.
// Names and colours are shared with the one-off block generator through VARIANTS.
export const VARIANTS = {
  metals: { chrome: "#c3c7cc", black: "#2b2d31", brass: "#c9a24a" },
  appliances: { steel: "#b9bec4", black: "#26282b", grey: "#8b9095", white: "#eeeeea", sage: "#9cae8a", blue: "#33506e", charcoal: "#3b3e42" },
  porcelains: { white: C.porcelain, black: "#2a2b2e", grey: "#9a9ea3", gold: "#e0b53c", pink: "#f2a7c0" },
};
C.bulbOn = "#fff3c4"; C.bulbOff = "#cfcbbf"; C.food = ["#e0453a", "#6cbf3c", "#f2b23c", "#f7f3e8"];
blocks.metal_black = brushed(VARIANTS.metals.black, shade(VARIANTS.metals.black, 0.25));
blocks.bulb_on = speckle(C.bulbOn, "#fffbe8", 0.2);
blocks.bulb_off = speckle(C.bulbOff, "#bdb9ad", 0.2);
blocks.steel = brushed(VARIANTS.appliances.steel, "#e4e7ea");
for (const [f, base] of Object.entries(VARIANTS.appliances)) {
  if (f === "steel") continue;
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) { px(img, 2, y, shade(base, 0.12)); px(img, 3, y, shade(base, 0.06)); }
  for (let i = 0; i < 6; i++) px(img, Math.floor(rand() * 16), Math.floor(rand() * 16), shade(base, -0.05));
  blocks[`appliance_${f}`] = img;
}
{
  const img = image(16, 16, "#f7f3e8");
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) rect(img, x, y, 3, 3, C.food[(x + y * 3) / 4 % 4 | 0]);
  blocks.food = img;
}
for (const [f, base] of Object.entries(VARIANTS.porcelains)) {
  if (f === "white") continue;
  blocks[`porcelain_${f}`] = f === "gold" ? brushed(base, "#fff0a0") : speckle(base, shade(base, f === "black" ? 0.1 : -0.08), 0.08);
}

// Variant icons
const finishOrWood = (f) => (f === "classic" ? C.woodLight : finishColour(f));
function tableIcon(col) {
  return icon((g) => {
    rect(g, 0, 4, 16, 2, col); rect(g, 0, 4, 16, 1, shade(col, 0.15));
    rect(g, 1, 6, 14, 1, shade(col, -0.15));
    rect(g, 1, 7, 2, 8, shade(col, -0.15)); rect(g, 13, 7, 2, 8, shade(col, -0.15));
  });
}
function chairIcon(col) {
  return icon((g) => {
    const d = shade(col, -0.15);
    rect(g, 4, 1, 1, 9, d); rect(g, 11, 1, 1, 9, d);
    rect(g, 5, 2, 6, 3, col);
    rect(g, 3, 9, 10, 2, col); rect(g, 4, 8, 8, 1, C.chairCushion);
    rect(g, 4, 11, 1, 4, d); rect(g, 11, 11, 1, 4, d);
  });
}
function lightIcon(style, m) {
  return icon((g) => {
    const d = shade(m, -0.2);
    if (style === "pendant_light") {
      rect(g, 7, 0, 2, 6, d); rect(g, 6, 5, 4, 2, m); rect(g, 3, 7, 10, 3, m); rect(g, 3, 9, 10, 1, d);
      rect(g, 5, 10, 6, 2, C.bulbOn); rect(g, 7, 12, 2, 1, C.bulbOn);
    } else if (style === "ceiling_light") {
      rect(g, 1, 3, 14, 2, m); rect(g, 2, 5, 12, 4, C.bulbOn); rect(g, 2, 8, 12, 1, shade(C.bulbOn, -0.1)); rect(g, 4, 9, 8, 1, C.bulbOn);
    } else if (style === "chandelier") {
      rect(g, 7, 0, 2, 7, d); rect(g, 6, 7, 4, 3, m); rect(g, 1, 9, 14, 1, m);
      for (const x of [1, 5, 10, 14]) { rect(g, x - 1, 8, 2, 1, m); rect(g, x - 0.5 | 0, 5, 1, 3, C.bulbOn); }
    } else {
      rect(g, 12, 3, 3, 9, m); rect(g, 8, 8, 4, 1, m); rect(g, 4, 9, 7, 2, m);
      rect(g, 5, 3, 5, 6, C.bulbOn); rect(g, 5, 3, 5, 1, shade(C.bulbOn, 0.3));
    }
  });
}
function fridgeIcon(body, handle) {
  return icon((g) => {
    rect(g, 3, 0, 10, 16, body); rect(g, 4, 0, 1, 16, shade(body, 0.12));
    rect(g, 3, 5, 10, 1, shade(body, -0.3));
    rect(g, 11, 2, 1, 2, handle); rect(g, 11, 7, 1, 5, handle);
  });
}
function showerIcon(style, m) {
  return icon((g) => {
    const d = shade(m, -0.3);
    if (style === "rain_shower") {
      rect(g, 7, 0, 2, 3, m); rect(g, 2, 3, 12, 2, m); rect(g, 2, 4, 12, 1, d);
    } else if (style === "handheld_shower") {
      rect(g, 13, 0, 2, 16, m); rect(g, 9, 3, 4, 1, m); rect(g, 7, 1, 2, 4, m); rect(g, 4, 4, 5, 2, m); rect(g, 4, 5, 5, 1, d);
    } else {
      rect(g, 13, 0, 3, 5, m); rect(g, 6, 2, 8, 1, m); rect(g, 2, 3, 7, 2, m); rect(g, 2, 4, 7, 1, d);
    }
    const x0 = style === "rain_shower" ? 3 : style === "handheld_shower" ? 4 : 2, n = style === "rain_shower" ? 10 : 5;
    for (let i = 0; i < n; i++) for (let y = 6 + (i % 2) * 2; y < 16; y += 4) px(g, x0 + i, y, i % 2 ? C.waterLight : C.water);
  });
}
function sinkIcon(style, p, cab) {
  return icon((g) => {
    const s = shade(p, -0.12);
    if (style === "vessel_sink") {
      rect(g, 0, 8, 16, 8, cab); rect(g, 0, 7, 16, 1, C.marble); rect(g, 7, 10, 1, 3, C.metalSilver); rect(g, 8, 10, 1, 3, C.metalSilver);
      rect(g, 3, 3, 10, 4, p); rect(g, 4, 3, 8, 1, C.water); rect(g, 3, 6, 10, 1, s);
      rect(g, 12, 0, 1, 3, C.metalSilver); rect(g, 9, 0, 3, 1, C.metalSilver);
      return;
    }
    rect(g, 7, 0, 2, 3, C.metalSilver); rect(g, 4, 0, 4, 1, C.metalSilver);
    px(g, 4, 1, C.waterLight); px(g, 4, 2, C.water); px(g, 4, 3, C.waterLight);
    rect(g, 0, 4, 16, 4, p); rect(g, 1, 4, 14, 1, C.water); rect(g, 0, 7, 16, 1, s);
    if (style === "wall_sink") { rect(g, 7, 8, 2, 4, C.metalSilver); rect(g, 7, 11, 6, 1, C.metalSilver); }
    else { rect(g, 6, 8, 4, 8, p); rect(g, 9, 8, 1, 8, s); }
  });
}
function toiletIcon(style, p, seat) {
  return icon((g) => {
    const s = shade(p, -0.12);
    if (style === "modern_toilet") {
      rect(g, 6, 0, 4, 3, C.metalSilver);
      rect(g, 2, 4, 12, 7, seat); rect(g, 2, 6, 12, 2, seat); rect(g, 1, 8, 14, 2, seat); rect(g, 1, 9, 14, 1, shade(seat, -0.12));
      rect(g, 2, 10, 12, 3, p); rect(g, 4, 10, 8, 1, C.water); rect(g, 3, 13, 10, 1, s);
      return;
    }
    rect(g, 3, 0, 10, 6, p); rect(g, 3, 5, 10, 1, s); rect(g, 2, 0, 12, 1, s);
    rect(g, 10, 2, 2, 1, C.metalSilver);
    rect(g, 1, 7, 14, 2, seat); rect(g, 1, 8, 14, 1, shade(seat, -0.12));
    rect(g, 2, 9, 12, 3, p); rect(g, 4, 9, 8, 1, C.water);
    rect(g, 5, 12, 6, 4, p); rect(g, 5, 15, 6, 1, s);
  });
}
function tubIcon(style, p, feet) {
  return icon((g) => {
    const s = shade(p, -0.12);
    const y = style === "clawfoot_bathtub" ? 3 : 5;
    rect(g, 12, y - 4, 1, 4, C.metalSilver); rect(g, 9, y - 4, 3, 1, C.metalSilver);
    rect(g, 0, y, 16, 7, p); rect(g, 1, y + 1, 14, 2, C.water); rect(g, 1, y + 1, 14, 1, C.waterLight);
    rect(g, 0, y + 6, 16, 1, s);
    if (style === "clawfoot_bathtub") { rect(g, 0, y, 16, 1, shade(p, 0.1)); rect(g, 1, 10, 2, 5, feet); rect(g, 13, 10, 2, 5, feet); rect(g, 0, 14, 4, 1, feet); rect(g, 12, 14, 4, 1, feet); }
    else { rect(g, 1, 12, 2, 3, feet); rect(g, 13, 12, 2, 3, feet); }
  });
}
export const VARIANT_ICONS = {};
const vi = (id, img) => { icons[id] = img; VARIANT_ICONS[id] = true; };
for (const f of Object.keys(CABINET_FINISHES).concat("white")) {
  vi(`dining_table_${f}`, tableIcon(finishColour(f)));
  vi(`dining_chair_${f}`, chairIcon(finishColour(f)));
}
for (const style of ["pendant_light", "ceiling_light", "chandelier", "wall_sconce"])
  for (const [m, col] of Object.entries(VARIANTS.metals)) vi(`${style}_${m}`, lightIcon(style, col));
for (const [f, col] of Object.entries(VARIANTS.appliances)) vi(`fridge_${f}`, fridgeIcon(col, f === "steel" || f === "white" ? C.metalDark : C.metalSilver));
for (const [m, col] of Object.entries(VARIANTS.metals)) {
  if (m !== "chrome") vi(`shower_head_${m}`, showerIcon("shower_head", col));
  vi(`rain_shower_${m}`, showerIcon("rain_shower", col));
  vi(`handheld_shower_${m}`, showerIcon("handheld_shower", col));
}
for (const c of ["white", "black", "grey"]) {
  if (c !== "white") vi(`sink_${c}`, sinkIcon("sink", VARIANTS.porcelains[c]));
  vi(`wall_sink_${c}`, sinkIcon("wall_sink", VARIANTS.porcelains[c]));
}
for (const f of ["white", ...Object.keys(CABINET_FINISHES)]) vi(`vessel_sink_${f}`, sinkIcon("vessel_sink", C.porcelain, finishColour(f)));
for (const c of ["black", "grey", "gold"]) vi(`toilet_${c}`, toiletIcon("toilet", VARIANTS.porcelains[c], VARIANTS.porcelains[c]));
for (const c of ["white", "black", "grey"]) vi(`modern_toilet_${c}`, toiletIcon("modern_toilet", VARIANTS.porcelains[c], c === "white" ? C.toiletSeat : VARIANTS.porcelains[c]));
for (const c of ["black", "grey"]) vi(`bathtub_${c}`, tubIcon("bathtub", VARIANTS.porcelains[c], C.metalSilver));
for (const c of ["white", "black", "pink"]) vi(`clawfoot_bathtub_${c}`, tubIcon("clawfoot_bathtub", VARIANTS.porcelains[c], c === "black" ? C.metalSilver : C.brass));

// ===== Kitchen (2026-12-21): stove, cooktop, dishwasher, microwave, garbage cans =====
// No rand() here, so nothing above changes. Outdoor can colours are shared
// with the block generator.
export const OUTDOOR_CANS = { black: VARIANTS.appliances.black, grey: VARIANTS.appliances.grey, green: "#2f7d3a", blue: "#2d5fa8" };
C.burnerOn = "#ff5a1f"; C.burnerGlow = "#ffb347"; C.display = "#3dff7a";
function burners(on) {
  const img = image(16, 16, "#14141b");
  for (const [cx, cy, rad] of [[4, 4, 3], [12, 4, 2.5], [4, 12, 2.5], [12, 12, 3]])
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (Math.abs(d - rad) < 0.6) px(img, x, y, on ? C.burnerGlow : "#4a4a55");
        else if (on && d < rad - 0.6) px(img, x, y, (x + y) % 2 ? C.burnerOn : "#d93a1a");
      }
  return img;
}
blocks.burner_off = burners(false);
blocks.burner_on = burners(true);
{
  const img = image(16, 16, "#0c120e");
  for (let y = 0; y < 16; y += 2) for (let x = (y / 2) % 2; x < 16; x += 2) px(img, x, y, C.display);
  blocks.display = img;
}
{
  const base = OUTDOOR_CANS.green;
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) { px(img, 2, y, shade(base, 0.12)); px(img, 3, y, shade(base, 0.06)); }
  blocks.plastic_green = img;
}
{
  const base = OUTDOOR_CANS.blue;
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) { px(img, 2, y, shade(base, 0.12)); px(img, 3, y, shade(base, 0.06)); }
  blocks.plastic_blue = img;
}
function stoveIcon(body) {
  return icon((g) => {
    const d = shade(body, -0.25);
    rect(g, 1, 1, 14, 2, body); rect(g, 1, 3, 14, 1, "#14141b"); rect(g, 3, 3, 3, 1, C.burnerOn); rect(g, 10, 3, 3, 1, C.burnerOn);
    rect(g, 1, 4, 14, 12, body); rect(g, 1, 4, 14, 3, d);
    for (const x of [3, 5, 10, 12]) px(g, x, 5, C.metalSilver);
    rect(g, 3, 8, 10, 1, C.metalSilver); rect(g, 3, 10, 10, 4, "#14141b"); rect(g, 4, 11, 8, 2, "#2a2a33");
    rect(g, 1, 15, 14, 1, C.metalDark);
  });
}
function cooktopIcon(fin) {
  return icon((g) => {
    rect(g, 1, 2, 14, 2, "#14141b"); rect(g, 3, 2, 3, 1, C.burnerOn); rect(g, 10, 2, 3, 1, C.burnerOn);
    rect(g, 0, 4, 16, 2, C.marble); rect(g, 0, 5, 16, 1, C.marbleVein);
    rect(g, 1, 6, 14, 10, fin); rect(g, 1, 6, 14, 2, shade(fin, -0.1));
    for (const x of [3, 6, 9, 12]) px(g, x, 7, C.metalSilver);
    rect(g, 8, 8, 1, 8, shade(fin, -0.25)); rect(g, 6, 10, 1, 3, C.metalSilver); rect(g, 9, 10, 1, 3, C.metalSilver);
  });
}
function dishwasherIcon(body) {
  return icon((g) => {
    rect(g, 0, 1, 16, 2, C.marble); rect(g, 0, 2, 16, 1, C.marbleVein);
    rect(g, 1, 3, 14, 13, body); rect(g, 2, 3, 1, 13, shade(body, 0.12));
    rect(g, 1, 3, 14, 2, C.metalDark); px(g, 12, 4, C.display);
    rect(g, 3, 6, 10, 1, C.metalSilver); rect(g, 1, 15, 14, 1, shade(body, -0.3));
  });
}
function microwaveIcon(body) {
  return icon((g) => {
    rect(g, 0, 4, 16, 9, body); rect(g, 0, 4, 16, 1, shade(body, 0.12));
    rect(g, 1, 5, 10, 7, "#14141b"); rect(g, 2, 6, 3, 2, "#2a2a33");
    rect(g, 11, 5, 4, 7, C.metalDark); rect(g, 12, 6, 2, 1, C.display);
    for (const y of [8, 10]) { px(g, 12, y, C.metalSilver); px(g, 13, y, C.metalSilver); }
    rect(g, 0, 12, 16, 1, shade(body, -0.3));
  });
}
function garbageIcon(body, pedal) {
  return icon((g) => {
    rect(g, 3, 2, 10, 2, body); rect(g, 3, 3, 10, 1, shade(body, -0.25)); rect(g, 7, 1, 2, 1, pedal);
    rect(g, 4, 4, 8, 11, body); rect(g, 5, 4, 1, 11, shade(body, 0.15)); rect(g, 11, 4, 1, 11, shade(body, -0.15));
    rect(g, 6, 14, 4, 2, pedal);
  });
}
function outdoorIcon(body) {
  return icon((g) => {
    const d = shade(body, -0.25);
    rect(g, 2, 1, 12, 2, body); rect(g, 2, 2, 12, 1, d); rect(g, 12, 0, 3, 2, d);
    rect(g, 3, 3, 10, 11, body); rect(g, 4, 3, 1, 11, shade(body, 0.12)); rect(g, 3, 5, 10, 1, d);
    rect(g, 10, 12, 4, 4, C.plasticBlack); rect(g, 11, 13, 2, 2, C.metalDark);
  });
}
for (const [f, col] of Object.entries(VARIANTS.appliances)) {
  vi(`stove_${f}`, stoveIcon(col));
  vi(`dishwasher_${f}`, dishwasherIcon(col));
  vi(`microwave_${f}`, microwaveIcon(col));
  vi(`garbage_can_${f}`, garbageIcon(col, f === "steel" || f === "white" ? C.metalDark : C.metalSilver));
}
for (const f of ["white", ...Object.keys(CABINET_FINISHES)]) vi(`cooktop_${f}`, cooktopIcon(finishColour(f)));
for (const [c, col] of Object.entries(OUTDOOR_CANS)) vi(`outdoor_garbage_can_${c}`, outdoorIcon(col));

// ===== Bar stools, small appliances, counter decor, utensils (2026-12-21) =====
// No rand() here either. FOOD_COLOURS names match the material names in the
// models and the block generator (texture colour_<name>).
export const FOOD_COLOURS = {
  red: "#d23a32", orange: "#f08a24", yellow: "#f4d03f", green: "#6cbf3c", leaf: "#3f8f3a", brown: "#6b4226",
  pink: "#f29bb8", cream: "#f6ead0", blue: "#3f7fc4", terracotta: "#b8643c", coffee: "#4a2c1a", smoothie: "#e85a8a",
  bread: "#e9c98a", toast: "#a86a2c",
};
function flat(base, dots = 0.12) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x * 7 + y * 13) % 11 === 0) px(img, x, y, shade(base, (x + y) % 2 ? dots : -dots));
  return img;
}
for (const [n, c] of Object.entries(FOOD_COLOURS)) blocks[`colour_${n}`] = flat(c);
{
  const img = flat(FOOD_COLOURS.bread, 0.1);
  for (let x = 0; x < 16; x++) { px(img, x, 0, "#b8863c"); px(img, 0, x, "#b8863c"); px(img, 15, x, "#b8863c"); }
  blocks.colour_bread = img;
}
const ICON_METALS = { chrome: [C.metalSilver, "furn_cushion_red", "#c23a3d"], black: [VARIANTS.metals.black, "furn_cushion_black", "#2b2b30"], brass: [C.brass, "furn_cushion_brown", "#7a4a2a"] };
export const STOOL_CUSHIONS = Object.fromEntries(Object.entries(ICON_METALS).map(([m, [, tex]]) => [m, tex]));
const F = FOOD_COLOURS;
function stoolIcon(col) {
  return icon((g) => {
    const d = shade(col, -0.2);
    rect(g, 2, 3, 12, 2, col); rect(g, 2, 4, 12, 1, d);
    rect(g, 3, 5, 1, 11, d); rect(g, 12, 5, 1, 11, d); rect(g, 6, 5, 1, 9, shade(col, -0.35)); rect(g, 9, 5, 1, 9, shade(col, -0.35));
    rect(g, 3, 10, 10, 1, d);
  });
}
function metalStoolIcon(m, cush) {
  return icon((g) => {
    rect(g, 4, 0, 8, 3, cush); rect(g, 4, 3, 1, 2, m); rect(g, 11, 3, 1, 2, m);
    rect(g, 3, 5, 10, 2, cush); rect(g, 3, 7, 10, 1, m);
    rect(g, 7, 8, 2, 7, m); rect(g, 4, 11, 8, 1, m); rect(g, 4, 15, 8, 1, m);
  });
}
function coffeeIcon(body) {
  return icon((g) => {
    rect(g, 3, 1, 10, 4, body); rect(g, 9, 5, 4, 9, body); rect(g, 3, 14, 10, 2, body); rect(g, 3, 1, 10, 1, shade(body, 0.15));
    rect(g, 4, 2, 4, 1, C.display); rect(g, 5, 5, 2, 1, C.metalSilver);
    rect(g, 4, 10, 4, 4, C.porcelain); rect(g, 8, 11, 1, 2, C.porcelain); rect(g, 4, 10, 4, 1, F.coffee); rect(g, 5, 6, 1, 4, F.coffee);
  });
}
function toasterIcon(body) {
  return icon((g) => {
    rect(g, 4, 3, 3, 4, F.toast); rect(g, 9, 3, 3, 4, F.toast);
    rect(g, 1, 6, 14, 9, body); rect(g, 1, 6, 14, 1, shade(body, 0.15)); rect(g, 2, 7, 1, 8, shade(body, 0.1));
    rect(g, 1, 15, 14, 1, shade(body, -0.3)); rect(g, 14, 8, 2, 1, C.metalSilver);
  });
}
function blenderIcon(body) {
  return icon((g) => {
    rect(g, 4, 0, 8, 2, C.plasticBlack); rect(g, 4, 2, 8, 8, "#cfe6f0"); rect(g, 5, 5, 6, 5, F.smoothie); rect(g, 12, 3, 2, 5, C.plasticBlack);
    rect(g, 3, 10, 10, 6, body); rect(g, 3, 10, 10, 1, shade(body, 0.15)); rect(g, 6, 13, 4, 1, C.metalSilver);
  });
}
function knifeIcon(wood) {
  return icon((g) => {
    for (const [x, h] of [[4, 4], [7, 5], [10, 3]]) rect(g, x, 6 - h, 2, h, C.plasticBlack);
    rect(g, 2, 6, 12, 10, wood); rect(g, 2, 6, 12, 1, shade(wood, 0.15)); rect(g, 3, 7, 1, 9, shade(wood, 0.08));
  });
}
const STATIC_ICONS = {
  fruit_bowl: (g) => { rect(g, 3, 4, 4, 4, F.red); rect(g, 8, 3, 4, 4, F.orange); rect(g, 6, 6, 4, 3, F.green); rect(g, 1, 8, 14, 2, F.yellow); rect(g, 1, 9, 14, 4, C.porcelain); rect(g, 3, 13, 10, 1, C.porcelainShade); rect(g, 6, 14, 4, 1, C.porcelain); },
  herb_pots: (g) => { for (const x of [0, 6, 12]) { rect(g, x, 10, 4, 6, F.terracotta); rect(g, x, 10, 4, 1, shade(F.terracotta, 0.2)); } rect(g, 0, 4, 4, 6, F.leaf); rect(g, 6, 2, 4, 8, F.green); rect(g, 12, 6, 4, 4, F.leaf); },
  flower_vase: (g) => { rect(g, 5, 10, 6, 6, C.mirror); rect(g, 6, 9, 4, 1, C.mirror); rect(g, 7, 3, 1, 7, F.leaf); rect(g, 4, 5, 1, 5, F.leaf); rect(g, 11, 6, 1, 4, F.leaf); rect(g, 6, 1, 3, 3, F.red); rect(g, 3, 3, 3, 3, F.pink); rect(g, 10, 4, 3, 3, F.yellow); },
  canisters: (g) => { rect(g, 0, 4, 6, 12, C.porcelain); rect(g, 0, 3, 6, 2, C.woodLight); rect(g, 6, 7, 5, 9, C.porcelain); rect(g, 6, 6, 5, 2, C.woodLight); rect(g, 11, 10, 5, 6, C.porcelain); rect(g, 11, 9, 5, 2, C.woodLight); },
  bread_box: (g) => { rect(g, 1, 5, 14, 10, C.woodLight); rect(g, 1, 5, 14, 2, shade(C.woodLight, 0.15)); rect(g, 2, 8, 12, 6, F.cream); rect(g, 6, 10, 4, 1, C.metalSilver); },
  cake_stand: (g) => { rect(g, 3, 3, 10, 1, F.pink); for (const x of [4, 7, 10]) rect(g, x, 2, 2, 1, F.red); rect(g, 3, 4, 10, 6, F.cream); rect(g, 3, 6, 10, 1, F.pink); rect(g, 1, 10, 14, 1, C.porcelain); rect(g, 7, 11, 2, 4, C.porcelain); rect(g, 5, 15, 6, 1, C.porcelain); },
  paper_towel_holder: (g) => { rect(g, 7, 0, 2, 2, C.metalSilver); rect(g, 4, 2, 8, 13, C.white); rect(g, 4, 2, 2, 13, "#e6e6e6"); rect(g, 3, 15, 10, 1, C.metalSilver); },
  spice_rack: (g) => { rect(g, 1, 1, 14, 15, C.woodLight); for (const [y, r] of [[3, 0], [10, 1]]) for (let i = 0; i < 4; i++) { const x = 2 + i * 3; rect(g, x, y, 3, 4, "#cfe6f0"); rect(g, x, y, 3, 1, [F.red, F.yellow, F.green, F.brown][(i + r) % 4]); } rect(g, 1, 7, 14, 1, shade(C.woodLight, -0.2)); rect(g, 1, 14, 14, 1, shade(C.woodLight, -0.2)); },
  cookbooks: (g) => { [[F.red, 7], [F.green, 6], [F.yellow, 7], [F.pink, 5], [F.brown, 8], [F.orange, 6]].forEach(([c, h], i) => rect(g, 1 + i * 2.4 | 0, 15 - h * 1.6 | 0, 2, h * 1.6 | 0, c)); },
  utensil_holder: (g) => { rect(g, 4, 8, 8, 8, C.porcelain); rect(g, 4, 8, 8, 1, C.porcelainShade); rect(g, 5, 1, 2, 3, C.woodLight); rect(g, 5, 4, 1, 4, C.woodLight); rect(g, 8, 2, 3, 2, C.plasticBlack); rect(g, 9, 4, 1, 4, C.plasticBlack); rect(g, 7, 3, 1, 5, C.metalSilver); },
  frying_pan: (g) => { rect(g, 0, 7, 11, 4, C.metalDark); rect(g, 1, 7, 9, 1, "#555960"); rect(g, 2, 6, 3, 1, C.white); rect(g, 3, 6, 1, 1, F.yellow); rect(g, 6, 6, 3, 1, C.white); rect(g, 7, 6, 1, 1, F.yellow); rect(g, 11, 8, 5, 1, C.plasticBlack); },
  cooking_pot: (g) => { rect(g, 7, 3, 2, 1, C.plasticBlack); rect(g, 2, 4, 12, 1, C.metalSilver); rect(g, 3, 5, 10, 9, C.metalSilver); rect(g, 4, 5, 1, 9, C.metalShine); rect(g, 1, 6, 2, 1, C.plasticBlack); rect(g, 13, 6, 2, 1, C.plasticBlack); },
  kettle: (g) => { rect(g, 5, 2, 6, 1, C.plasticBlack); rect(g, 5, 2, 1, 3, C.plasticBlack); rect(g, 10, 2, 1, 3, C.plasticBlack); rect(g, 4, 5, 8, 9, C.metalSilver); rect(g, 5, 5, 1, 9, C.metalShine); rect(g, 1, 7, 3, 1, C.metalSilver); rect(g, 0, 6, 1, 1, C.metalSilver); },
  cutting_board: (g) => { rect(g, 0, 9, 13, 4, C.woodLight); rect(g, 13, 10, 3, 2, C.woodLight); rect(g, 1, 7, 6, 2, F.orange); rect(g, 0, 7, 1, 2, F.leaf); rect(g, 8, 8, 4, 1, C.metalSilver); rect(g, 6, 8, 2, 1, C.plasticBlack); },
  mixing_bowl: (g) => { rect(g, 9, 1, 1, 5, C.plasticBlack); rect(g, 8, 5, 3, 3, C.metalSilver); rect(g, 1, 8, 14, 1, F.cream); rect(g, 1, 9, 14, 4, C.porcelain); rect(g, 3, 13, 10, 1, C.porcelainShade); },
  dish_rack: (g) => { for (const x of [2, 4, 6, 8]) rect(g, x, 3, 1, 10, C.porcelain); rect(g, 10, 8, 4, 5, "#7ec8ff"); rect(g, 0, 12, 16, 2, C.metalSilver); },
  mugs: (g) => { rect(g, 1, 6, 6, 7, F.red); rect(g, 7, 8, 1, 3, F.red); rect(g, 9, 7, 5, 7, C.porcelain); rect(g, 14, 9, 1, 3, C.porcelain); rect(g, 2, 6, 4, 1, F.coffee); rect(g, 10, 7, 3, 1, F.coffee); },
  plate_stack: (g) => { for (let i = 0; i < 5; i++) rect(g, 1 + (i % 2), 13 - i * 2, 14, 2, i % 2 ? C.porcelain : F.blue); },
};
for (const f of ["white", ...Object.keys(CABINET_FINISHES)]) vi(`bar_stool_${f}`, stoolIcon(finishColour(f)));
for (const [m, [col, , cush]] of Object.entries(ICON_METALS)) vi(`metal_bar_stool_${m}`, metalStoolIcon(col, cush));
for (const [f, col] of Object.entries(VARIANTS.appliances)) {
  vi(`coffee_machine_${f}`, coffeeIcon(col));
  vi(`toaster_${f}`, toasterIcon(col));
  vi(`blender_${f}`, blenderIcon(col));
}
for (const f of ["oak", "walnut", "birch", "charcoal"]) vi(`knife_block_${f}`, knifeIcon(finishColour(f)));
for (const [id, draw] of Object.entries(STATIC_ICONS)) vi(id, icon(draw));

// ===== Bathroom accessories, towels, plants, spa (2026-12-21) =====
// No rand() here. TOWELS names match the block generator (towel_<colour>;
// teal is the original furn_towel texture).
export const TOWELS = { teal: C.towel, white: "#f4f4f0", grey: "#9a9ea3", pink: "#f29bb8", blue: "#3f6fb0", yellow: "#f4d03f" };
function towelTex(base) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(img, x, y, shade(base, (x + y) % 2 ? 0.06 : -0.06));
  const stripe = shade(base, base === TOWELS.white ? -0.15 : 0.45);
  rect(img, 0, 3, 16, 1, stripe); rect(img, 0, 12, 16, 1, stripe);
  return img;
}
for (const [c, col] of Object.entries(TOWELS)) if (c !== "teal") blocks[`towel_${c}`] = towelTex(col);
C.wicker = "#c9a46a"; C.flame = "#ffb43a";
{
  const img = image(16, 16, C.wicker);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (((x >> 1) + (y >> 1)) % 2 === 0) px(img, x, y, shade(C.wicker, -0.15));
  blocks.wicker = img;
}
{
  const img = image(16, 16, C.flame);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y * 3) % 5 === 0) px(img, x, y, "#fff2a0");
  blocks.flame = img;
}
blocks.colour_slate = flat("#3d4045", 0.1);
const M = { chrome: C.metalSilver, black: VARIANTS.metals.black, brass: C.brass };
function tpIcon(m, stand) {
  return icon((g) => {
    if (stand) {
      rect(g, 7, 1, 2, 14, m); rect(g, 4, 1, 5, 1, m); rect(g, 2, 2, 5, 5, C.white); rect(g, 5, 9, 6, 3, C.white); rect(g, 5, 12, 6, 3, "#e6e6e6"); rect(g, 4, 15, 8, 1, m);
    } else {
      rect(g, 13, 4, 2, 8, m); rect(g, 10, 7, 3, 1, m); rect(g, 3, 4, 8, 8, C.white); rect(g, 3, 4, 2, 8, "#e6e6e6"); rect(g, 6, 7, 2, 2, "#d0d0d0");
    }
  });
}
function towelBarIcon(col) {
  return icon((g) => { rect(g, 1, 3, 14, 1, C.metalSilver); rect(g, 0, 2, 1, 3, C.metalSilver); rect(g, 15, 2, 1, 3, C.metalSilver); rect(g, 3, 3, 10, 12, col); rect(g, 3, 6, 10, 1, shade(col, 0.4)); rect(g, 3, 12, 10, 1, shade(col, 0.4)); rect(g, 12, 4, 1, 11, shade(col, -0.15)); });
}
function matIcon(col) {
  return icon((g) => { rect(g, 1, 6, 14, 6, col); rect(g, 1, 7, 14, 1, shade(col, 0.4)); rect(g, 1, 10, 14, 1, shade(col, 0.4)); rect(g, 1, 11, 14, 1, shade(col, -0.2)); });
}
const T = TOWELS;
const BATH_ICONS = {
  towel_stack: (g) => { rect(g, 2, 11, 12, 4, T.teal); rect(g, 3, 7, 12, 4, T.white); rect(g, 1, 3, 12, 4, T.pink); rect(g, 2, 14, 12, 1, shade(T.teal, -0.25)); rect(g, 3, 10, 12, 1, shade(T.white, -0.15)); rect(g, 1, 6, 12, 1, shade(T.pink, -0.2)); },
  soap_set: (g) => { rect(g, 1, 6, 5, 9, C.bottle); rect(g, 3, 3, 1, 3, C.metalSilver); rect(g, 1, 3, 3, 1, C.metalSilver); rect(g, 9, 10, 5, 5, C.porcelain); rect(g, 10, 4, 1, 6, C.brush); rect(g, 12, 5, 1, 5, F.blue); rect(g, 5, 14, 5, 2, F.pink); },
  hamper: (g) => { rect(g, 2, 2, 12, 2, shade(C.wicker, -0.1)); rect(g, 3, 4, 10, 12, C.wicker); for (let y = 4; y < 16; y += 2) for (let x = 3 + (y % 4 ? 1 : 0); x < 13; x += 2) px(g, x, y, shade(C.wicker, -0.2)); },
  bathroom_scale: (g) => { rect(g, 1, 8, 14, 7, C.porcelain); rect(g, 1, 14, 14, 1, C.porcelainShade); rect(g, 6, 9, 4, 2, C.display); rect(g, 3, 11, 4, 3, C.metalDark); rect(g, 9, 11, 4, 3, C.metalDark); },
  toilet_brush: (g) => { rect(g, 7, 1, 2, 2, C.metalSilver); rect(g, 7.5 | 0, 3, 1, 6, C.metalSilver); rect(g, 4, 9, 8, 7, C.porcelain); rect(g, 4, 9, 8, 1, C.porcelainShade); },
  plunger: (g) => { rect(g, 7, 0, 2, 11, C.woodLight); rect(g, 5, 11, 6, 2, F.red); rect(g, 3, 13, 10, 3, F.red); rect(g, 3, 15, 10, 1, shade(F.red, -0.3)); },
  rubber_duck: (g) => { rect(g, 3, 9, 11, 5, F.yellow); rect(g, 12, 7, 2, 3, F.yellow); rect(g, 3, 3, 6, 6, F.yellow); rect(g, 0, 5, 3, 2, F.orange); rect(g, 4, 4, 1, 1, C.plasticBlack); rect(g, 3, 13, 11, 1, shade(F.yellow, -0.2)); },
  monstera: (g) => { rect(g, 5, 11, 6, 5, C.porcelain); rect(g, 0, 4, 6, 4, F.leaf); rect(g, 10, 2, 6, 4, F.leaf); rect(g, 5, 0, 6, 4, F.green); rect(g, 4, 7, 7, 3, F.leaf); rect(g, 7, 4, 1, 7, F.green); },
  snake_plant: (g) => { rect(g, 5, 11, 6, 5, C.porcelain); for (const [x, h, c] of [[5, 9, F.leaf], [7, 11, F.green], [9, 8, F.leaf], [6, 6, F.green], [10, 7, F.green]]) rect(g, x, 11 - h, 1, h, c); },
  fern: (g) => { rect(g, 5, 11, 6, 5, C.porcelain); rect(g, 0, 7, 16, 3, F.leaf); rect(g, 3, 4, 10, 4, F.green); rect(g, 6, 2, 4, 2, F.leaf); },
  succulent: (g) => { rect(g, 5, 11, 6, 5, F.terracotta); rect(g, 3, 8, 10, 3, F.green); rect(g, 5, 6, 6, 2, F.leaf); rect(g, 7, 5, 2, 1, F.pink); },
  orchid: (g) => { rect(g, 6, 12, 5, 4, C.porcelain); rect(g, 3, 11, 10, 1, F.leaf); rect(g, 8, 3, 1, 8, F.green); rect(g, 7, 1, 3, 3, F.pink); rect(g, 4, 3, 3, 3, F.pink); rect(g, 3, 6, 3, 3, F.pink); },
  bamboo_vase: (g) => { rect(g, 5, 10, 6, 6, "#cfe6f0"); rect(g, 5, 12, 6, 4, C.waterLight); for (const [x, h] of [[6, 14], [8, 15], [9, 11]]) rect(g, x, 15 - h, 1, h, F.green); rect(g, 3, 2, 3, 1, F.leaf); rect(g, 9, 1, 3, 1, F.leaf); },
  hanging_plant: (g) => { rect(g, 7, 0, 2, 4, F.cream); rect(g, 4, 4, 8, 5, C.porcelain); rect(g, 4, 3, 8, 1, F.green); for (const [x, h] of [[3, 7], [6, 5], [10, 6], [12, 8]]) rect(g, x, 8, 1, h, F.leaf); },
  candles: (g) => { rect(g, 1, 7, 4, 9, F.cream); rect(g, 6, 10, 4, 6, F.cream); rect(g, 11, 8, 4, 8, F.cream); for (const [x, y] of [[2, 4], [7, 7], [12, 5]]) { rect(g, x, y, 2, 3, C.flame); px(g, x, y, "#fff2a0"); } },
  bath_salts: (g) => { rect(g, 3, 2, 9, 2, C.woodLight); rect(g, 3, 4, 9, 11, "#cfe6f0"); rect(g, 4, 7, 7, 8, F.pink); rect(g, 12, 13, 4, 2, C.woodLight); },
  spa_stones: (g) => { rect(g, 1, 12, 14, 3, "#3d4045"); rect(g, 3, 9, 10, 3, "#4a4e54"); rect(g, 5, 6, 6, 3, "#3d4045"); rect(g, 6, 4, 4, 2, "#4a4e54"); rect(g, 12, 9, 4, 2, F.leaf); },
  diffuser: (g) => { rect(g, 6, 1, 1, 2, "#e8eef2"); rect(g, 8, 0, 1, 3, "#e8eef2"); rect(g, 6, 4, 4, 2, C.porcelain); rect(g, 4, 6, 8, 5, C.porcelain); rect(g, 4, 11, 8, 4, C.woodLight); px(g, 8, 12, C.display); },
  bath_bombs: (g) => { rect(g, 2, 4, 4, 4, F.pink); rect(g, 7, 3, 4, 4, F.orange); rect(g, 11, 5, 4, 4, F.blue); rect(g, 4, 7, 4, 3, F.yellow); rect(g, 9, 7, 4, 3, F.green); rect(g, 1, 9, 14, 4, C.porcelain); rect(g, 3, 13, 10, 1, C.porcelainShade); },
  spa_tray: (g) => { rect(g, 0, 12, 16, 3, C.woodLight); rect(g, 1, 8, 7, 4, T.white); rect(g, 1, 9, 7, 1, "#dcdcd8"); rect(g, 2, 6, 2, 2, F.pink); rect(g, 10, 4, 3, 8, C.bottle); rect(g, 11, 2, 1, 2, C.woodLight); },
};
for (const m of Object.keys(M)) { vi(`toilet_paper_holder_${m}`, tpIcon(M[m], false)); vi(`toilet_paper_stand_${m}`, tpIcon(M[m], true)); }
for (const [c, col] of Object.entries(TOWELS)) { vi(`towel_bar_${c}`, towelBarIcon(col)); vi(`bath_mat_${c}`, matIcon(col)); }
for (const [id, draw] of Object.entries(BATH_ICONS)) vi(id, icon(draw));

// ===== Gaming gear (2026-12-21): generic, no brands. No rand() here. =====
// PLASTICS names match the block generator (texture plastic_<colour>; black,
// blue and green already exist).
export const PLASTICS = { black: C.plasticBlack, white: "#eceef0", grey: "#8b9095", silver: C.metalSilver, red: "#c8302c", pink: "#f07ab0", purple: "#7a3fb8", blue: OUTDOOR_CANS.blue, green: OUTDOOR_CANS.green };
for (const [c, base] of Object.entries(PLASTICS)) {
  if (["black", "blue", "green", "silver"].includes(c)) continue;
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x * 5 + y * 3) % 13 === 0) px(img, x, y, shade(base, c === "white" ? -0.06 : 0.1));
  blocks[`plastic_${c}`] = img;
}
{
  const img = image(16, 16, "#1a1a22");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 4.5, y - 8.5) < 2.6) px(img, x, y, "#3a3a46");
  [[9, 6, F.red], [12, 6, F.blue], [9, 10, F.yellow], [12, 10, F.green]].forEach(([x, y, c]) => rect(img, x, y, 2, 2, c));
  blocks.arcade_panel = img;
}
const P = PLASTICS, U = UPHOLSTERY;
const rgbRow = (g, x0, y, w) => { for (let x = x0; x < x0 + w; x++) px(g, x, y, hsv(x * 40, 0.85, 1)); };
function pcIcon(col) {
  return icon((g) => {
    rect(g, 0, 2, 10, 8, col); gameInto(g, [1, 3, 8, 6]);
    rect(g, 4, 10, 2, 2, col); rect(g, 2, 12, 6, 1, col);
    rect(g, 11, 1, 5, 13, col); for (let y = 2; y < 13; y++) px(g, 13, y, hsv(y * 30, 0.85, 1));
    rect(g, 0, 14, 9, 2, "#3a3a44"); rgbRow(g, 0, 14, 9);
  });
}
function laptopIcon(col) {
  return icon((g) => { rect(g, 2, 2, 12, 8, col); gameInto(g, [3, 3, 10, 6]); rect(g, 0, 10, 16, 3, col); rect(g, 1, 10, 14, 1, "#3a3a44"); rgbRow(g, 2, 11, 12); rect(g, 0, 12, 16, 1, shade(col, -0.25)); });
}
function deskIcon(col) {
  return icon((g) => { rect(g, 0, 3, 16, 2, col); rgbRow(g, 0, 5, 16); rect(g, 0, 6, 2, 10, col); rect(g, 14, 6, 2, 10, col); rect(g, 2, 6, 12, 5, shade(col, -0.2)); });
}
function consoleIcon(col) {
  return icon((g) => {
    rect(g, 1, 5, 11, 4, col); rect(g, 2, 7, 8, 1, C.ledOn); rect(g, 1, 5, 11, 1, shade(col, 0.12));
    rect(g, 7, 10, 8, 3, col); rect(g, 7, 13, 2, 2, col); rect(g, 13, 13, 2, 2, col);
    px(g, 12, 11, "#ff5a5a"); px(g, 13, 10, "#3ad16a"); px(g, 13, 12, "#2fa8ff"); px(g, 9, 11, "#555560");
  });
}
function handheldIcon(col) {
  return icon((g) => { rect(g, 0, 5, 4, 7, col); rect(g, 12, 5, 4, 7, col); rect(g, 4, 5, 8, 7, C.plasticBlack); gameInto(g, [5, 6, 6, 5]); px(g, 1, 7, C.white); px(g, 2, 8, C.white); px(g, 13, 7, C.white); px(g, 14, 9, C.white); rect(g, 5, 12, 6, 2, C.plasticBlack); });
}
function retroIcon(col) {
  return icon((g) => { rect(g, 5, 2, 6, 5, F.red); rect(g, 6, 3, 4, 2, "#e8e8e8"); rect(g, 1, 7, 14, 5, col); rect(g, 1, 7, 14, 1, shade(col, 0.15)); px(g, 3, 9, F.red); rect(g, 1, 13, 6, 3, C.plasticBlack); px(g, 2, 14, "#8a8a95"); px(g, 5, 14, F.red); });
}
function arcadeIcon(col) {
  return icon((g) => { rect(g, 3, 0, 10, 16, col); rect(g, 4, 1, 8, 2, "#ffffff"); rgbRow(g, 4, 1, 8); rect(g, 4, 4, 8, 5, "#101018"); gameInto(g, [5, 5, 6, 3]); rect(g, 2, 9, 12, 2, "#1a1a22"); px(g, 5, 9, F.red); px(g, 9, 10, F.yellow); px(g, 11, 10, F.blue); rect(g, 4, 11, 8, 5, shade(col, -0.2)); });
}
// Half size inside the 16 px icon (2026-12-21), so the phone held in the hand
// (drawn from this icon) is small like the placed one.
function phoneIcon(col) {
  return icon((g) => {
    rect(g, 6, 4, 5, 9, col); rect(g, 7, 5, 3, 7, C.plasticBlack);
    for (let y = 0; y < 6; y++) rect(g, 7, 5 + y, 3, 1, shade("#5a3fb0", (y / 6) * 0.35 - 0.1));
    px(g, 7, 6, "#ff5a5a"); px(g, 9, 6, "#3ad16a"); px(g, 7, 8, "#2fa8ff"); px(g, 9, 8, "#ffe14a");
    rect(g, 7, 11, 3, 1, "#33333d");
  });
}
function tabletIcon(col) {
  return icon((g) => { rect(g, 0, 2, 16, 12, col); rect(g, 1, 3, 14, 10, C.plasticBlack); homeInto(g, [1, 3, 14, 10]); });
}
function gamingChairIcon(col, trim) {
  return icon((g) => {
    rect(g, 4, 0, 8, 9, col); rect(g, 3, 2, 1, 6, trim); rect(g, 12, 2, 1, 6, trim); rect(g, 6, 0, 4, 2, trim); rect(g, 7, 3, 2, 5, trim);
    rect(g, 3, 9, 10, 2, col); rect(g, 2, 8, 1, 3, trim); rect(g, 13, 8, 1, 3, trim);
    rect(g, 7, 11, 2, 3, "#555560"); rect(g, 2, 14, 12, 1, "#555560"); px(g, 2, 15, trim); px(g, 13, 15, trim); px(g, 7, 15, trim);
  });
}
function headsetIcon(col) {
  return icon((g) => { rect(g, 4, 1, 8, 2, col); rect(g, 3, 2, 2, 6, col); rect(g, 11, 2, 2, 6, col); rect(g, 1, 6, 3, 5, C.plasticBlack); rect(g, 12, 6, 3, 5, C.plasticBlack); px(g, 2, 8, col); px(g, 13, 8, col); rect(g, 7, 3, 2, 12, "#555560"); rect(g, 4, 15, 8, 1, "#555560"); });
}
function controllerIcon(col) {
  return icon((g) => { rect(g, 2, 5, 12, 5, col); rect(g, 1, 7, 4, 6, col); rect(g, 11, 7, 4, 6, col); rect(g, 3, 6, 2, 2, "#3a3a44"); px(g, 4, 9, C.plasticBlack); px(g, 8, 8, C.plasticBlack); px(g, 12, 6, F.green); px(g, 13, 7, F.red); px(g, 11, 7, F.blue); px(g, 12, 8, F.yellow); });
}
export const CHAIR_COLOURS = { black: [U.black, "red"], red: [U.red, "black"], blue: [U.blue, "black"], green: [U.green, "black"], pink: [U.pink, "white"], purple: [U.purple, "black"], white: [U.white, "black"] };
const trimCol = (t) => (t === "red" ? U.red : t === "white" ? U.white : U.black);
for (const c of ["white", "pink", "blue", "red", "purple"]) vi(`gaming_pc_${c}`, pcIcon(P[c]));
for (const c of ["black", "silver", "red", "blue"]) vi(`gaming_laptop_${c}`, laptopIcon(P[c]));
for (const c of ["black", "white"]) vi(`gaming_desk_${c}`, deskIcon(P[c]));
for (const c of ["white", "red", "blue", "purple"]) vi(`game_console_${c}`, consoleIcon(P[c]));
for (const c of ["black", "red", "blue", "pink", "green"]) vi(`handheld_console_${c}`, handheldIcon(P[c]));
for (const c of ["grey", "black"]) vi(`retro_console_${c}`, retroIcon(P[c]));
for (const c of ["red", "blue", "purple", "black"]) vi(`arcade_machine_${c}`, arcadeIcon(P[c]));
for (const c of ["white", "pink", "blue", "red", "purple", "green"]) vi(`phone_${c}`, phoneIcon(P[c]));
icons.phone = phoneIcon("#2a2a32");
for (const c of ["grey", "pink", "blue", "purple"]) vi(`tablet_${c}`, tabletIcon(P[c]));
for (const [c, [col, trim]] of Object.entries(CHAIR_COLOURS)) vi(`gaming_chair_${c}`, gamingChairIcon(col, trimCol(trim)));
for (const c of ["black", "red", "blue", "pink"]) vi(`gaming_headset_${c}`, headsetIcon(P[c]));
for (const c of ["black", "white", "red", "blue"]) vi(`controller_${c}`, controllerIcon(P[c]));

// ===== Living room (2026-12-21): no rand() here. =====
// LIVING_COLOURS become colour_<name> (flowers, trees, bark).
export const LIVING_COLOURS = { purple: "#8a4fc8", lavender: "#9b7fd6", olive: "#7d8f5a", blossom: "#f8c8dc", bark: "#5a3b22", white: "#f7f7f2" };
for (const [n, c] of Object.entries(LIVING_COLOURS)) blocks[`colour_${n}`] = flat(c, 0.08);
// Blankets: knit rows and a border stripe; plaids cross two colours.
export const BLANKETS = { cream: ["#efe3c6"], grey: ["#9a9ea3"], red: ["#b8383a"], blue: ["#3f6fb0"], green: ["#4f7f3f"], pink: ["#eaa0bb"], plaid_red: ["#b8383a", "#2b2b31"], plaid_blue: ["#3f6fb0", "#e8e6df"] };
for (const [n, [a, b]] of Object.entries(BLANKETS)) {
  const img = image(16, 16, a);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (b) { if (x % 8 < 2 || y % 8 < 2) px(img, x, y, (x % 8 < 2 && y % 8 < 2) ? b : shade(b, 0.25)); }
    else if (y % 2 === 0 && x % 4 === (y % 4 ? 0 : 2)) px(img, x, y, shade(a, -0.12));
  }
  if (!b) { rect(img, 0, 1, 16, 1, shade(a, -0.25)); rect(img, 0, 14, 16, 1, shade(a, -0.25)); }
  blocks[`blanket_${n}`] = img;
}
// Patterned pillows: the pattern sits where the pillow's front face is
// (x 4..11, y 8..15 of the texture).
{
  const base = (c) => image(16, 16, c);
  const st = base("#e8e6df"); for (let y = 0; y < 16; y++) if (y % 3 === 0) rect(st, 0, y, 16, 1, "#3f6fb0"); blocks.pillow_stripes = st;
  const ch = base("#e8e6df"); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((((x >> 1) + (y >> 1)) & 1) === 0) px(ch, x, y, "#2b2b31"); blocks.pillow_check = ch;
  const he = base("#f2c6d4");
  for (const [x, y, w] of [[5, 9, 2], [9, 9, 2], [4, 10, 7], [4, 11, 7], [5, 12, 5], [6, 13, 3], [7, 14, 1]]) rect(he, x, y, w, 1, "#d23a52");
  px(he, 5, 9, "#d23a52"); blocks.pillow_heart = he;
  const sr = base("#2f4f8f");
  for (const [x, y, w] of [[7, 8, 1], [7, 9, 1], [4, 10, 7], [5, 11, 5], [6, 12, 3], [5, 13, 2], [8, 13, 2], [4, 14, 2], [9, 14, 2]]) rect(sr, x, y, w, 1, "#f4d03f");
  blocks.pillow_star = sr;
}
const LC = LIVING_COLOURS;
const finishIcon = (f) => (f === "wood" ? C.woodLight : finishColour(f));
const METAL_ICON = { chrome: C.metalSilver, black: VARIANTS.metals.black, brass: C.brass };
function coffeeTableIcon(col) { return icon((g) => { rect(g, 0, 7, 16, 2, col); rect(g, 0, 7, 16, 1, shade(col, 0.15)); rect(g, 1, 9, 2, 5, shade(col, -0.15)); rect(g, 13, 9, 2, 5, shade(col, -0.15)); rect(g, 2, 11, 12, 1, shade(col, -0.1)); }); }
function roundCoffeeIcon(col) { return icon((g) => { rect(g, 1, 7, 14, 2, col); rect(g, 3, 6, 10, 1, shade(col, 0.15)); rect(g, 7, 9, 2, 4, shade(col, -0.15)); rect(g, 4, 13, 8, 1, shade(col, -0.15)); }); }
function glassCoffeeIcon(col) { return icon((g) => { rect(g, 0, 7, 16, 1, "#cfe6f0"); rect(g, 0, 8, 16, 1, col); rect(g, 1, 9, 1, 5, col); rect(g, 14, 9, 1, 5, col); rect(g, 2, 11, 12, 1, "#cfe6f0"); }); }
function tableLampIcon(sh) { return icon((g) => { rect(g, 3, 1, 10, 3, shade(sh, 0.1)); rect(g, 2, 4, 12, 3, sh); rect(g, 7, 7, 2, 2, C.brass); rect(g, 5, 9, 6, 5, C.porcelain); rect(g, 6, 14, 4, 1, C.porcelainShade); rect(g, 4, 7, 8, 1, "#fff2a0"); }); }
function deskLampIcon(m) { return icon((g) => { rect(g, 3, 14, 8, 2, m); rect(g, 9, 6, 1, 8, m); rect(g, 5, 4, 5, 1, m); rect(g, 1, 4, 5, 3, m); rect(g, 2, 7, 3, 1, "#fff2a0"); }); }
function floorLampIcon(m, sh = U.white) { return icon((g) => { rect(g, 5, 0, 6, 2, shade(sh, -0.05)); rect(g, 4, 2, 8, 3, sh); rect(g, 7, 5, 2, 9, m); rect(g, 4, 14, 8, 2, m); rect(g, 5, 5, 6, 1, "#fff2a0"); }); }
function arcLampIcon(m) { return icon((g) => { rect(g, 11, 2, 1, 12, m); rect(g, 5, 1, 7, 1, m); rect(g, 4, 2, 1, 3, m); rect(g, 1, 5, 7, 2, m); rect(g, 2, 7, 5, 1, "#fff2a0"); rect(g, 9, 14, 5, 2, m); }); }
function tripodIcon(w) { return icon((g) => { rect(g, 4, 0, 8, 2, U.white); rect(g, 3, 2, 10, 3, shade(U.white, -0.06)); for (let y = 5; y < 16; y++) { px(g, 7 - ((y - 5) >> 1), y, w); px(g, 8 + ((y - 5) >> 1), y, w); px(g, 8, y, shade(w, -0.2)); } }); }
const pot = (g, c = F.terracotta, w = 6) => { rect(g, 8 - w / 2, 11, w, 5, c); rect(g, 8 - w / 2 - 1, 11, w + 2, 1, shade(c, 0.1)); };
const LIVING_ICONS = {
  fiddle_leaf_fig: (g) => { pot(g, LC.white); rect(g, 8, 3, 1, 8, LC.bark); for (const [x, y, c] of [[4, 7, F.leaf], [10, 5, F.green], [5, 3, F.green], [10, 1, F.leaf], [7, 0, F.leaf]]) rect(g, x, y, 3, 3, c); },
  rubber_plant: (g) => { pot(g); rect(g, 8, 3, 1, 8, LC.bark); for (const [x, y] of [[4, 6], [10, 5], [5, 2], [9, 1]]) rect(g, x, y, 3, 4, "#2f3b2f"); },
  peace_lily: (g) => { pot(g); rect(g, 2, 7, 12, 4, F.leaf); rect(g, 4, 5, 8, 2, F.green); for (const x of [5, 8, 11]) rect(g, x, 1 + (x % 3), 1, 4, LC.white); },
  cactus_plant: (g) => { pot(g); rect(g, 7, 1, 3, 10, F.green); rect(g, 10, 4, 3, 2, F.green); rect(g, 12, 1, 2, 4, F.green); rect(g, 4, 5, 3, 2, F.green); rect(g, 3, 2, 2, 4, F.green); px(g, 8, 0, F.pink); },
  areca_palm: (g) => { pot(g, LC.white); rect(g, 7, 4, 2, 7, F.green); rect(g, 0, 4, 7, 1, F.leaf); rect(g, 9, 3, 7, 1, F.leaf); rect(g, 2, 1, 5, 1, F.green); rect(g, 9, 0, 5, 1, F.green); rect(g, 7, 0, 2, 4, F.leaf); },
  olive_tree: (g) => { pot(g, F.terracotta, 8); rect(g, 7, 6, 2, 5, LC.bark); rect(g, 2, 0, 12, 7, LC.olive); rect(g, 4, 1, 3, 2, shade(LC.olive, 0.2)); },
  lemon_tree: (g) => { pot(g, LC.white, 8); rect(g, 7, 6, 2, 5, LC.bark); rect(g, 2, 0, 12, 7, F.leaf); for (const [x, y] of [[3, 2], [10, 1], [6, 4], [12, 5]]) rect(g, x, y, 2, 2, F.yellow); },
  cherry_blossom_tree: (g) => { pot(g, "#4a4e54", 8); rect(g, 7, 6, 2, 5, LC.bark); rect(g, 1, 1, 7, 6, LC.blossom); rect(g, 8, 0, 7, 6, F.pink); rect(g, 5, 0, 6, 3, LC.blossom); },
  palm_tree: (g) => { pot(g, F.terracotta, 8); rect(g, 7, 2, 2, 9, LC.bark); rect(g, 0, 1, 7, 1, F.leaf); rect(g, 9, 1, 7, 1, F.leaf); rect(g, 0, 2, 1, 2, F.leaf); rect(g, 15, 2, 1, 2, F.leaf); rect(g, 6, 0, 4, 2, F.green); },
  bonsai: (g) => { rect(g, 2, 12, 12, 3, "#4a4e54"); rect(g, 7, 8, 2, 4, LC.bark); rect(g, 8, 7, 3, 1, LC.bark); rect(g, 1, 5, 7, 3, F.leaf); rect(g, 9, 6, 5, 2, F.green); rect(g, 5, 3, 5, 2, F.leaf); },
  money_tree: (g) => { pot(g, LC.white); rect(g, 7, 6, 1, 5, LC.bark); rect(g, 8, 6, 1, 5, F.brown); rect(g, 3, 0, 10, 7, F.green); rect(g, 2, 4, 4, 3, F.leaf); },
  sunflower_vase: (g) => { rect(g, 6, 10, 4, 6, F.terracotta); rect(g, 7, 5, 1, 5, F.green); for (const [x, y] of [[5, 1], [1, 4], [10, 5]]) { rect(g, x, y, 5, 5, F.yellow); rect(g, x + 2, y + 2, 1, 1, F.brown); px(g, x + 1, y + 2, F.brown); } },
  lavender_pot: (g) => { rect(g, 3, 11, 10, 5, LC.white); for (const x of [4, 6, 8, 10, 12]) { rect(g, x, 6, 1, 5, F.green); rect(g, x, 1 + (x % 3), 1, 5, LC.lavender); } },
  daisy_pot: (g) => { pot(g); rect(g, 3, 8, 10, 3, F.leaf); for (const [x, y] of [[3, 5], [7, 3], [11, 5], [9, 7]]) { rect(g, x, y, 3, 3, LC.white); px(g, x + 1, y + 1, F.yellow); } },
  bouquet: (g) => { rect(g, 5, 9, 6, 7, "#cfe6f0"); rect(g, 6, 7, 4, 4, F.green); for (const [x, y, c] of [[2, 3, F.red], [10, 3, F.yellow], [6, 0, F.pink], [4, 5, F.blue], [10, 6, F.orange], [8, 3, LC.purple]]) rect(g, x, y, 3, 3, c); },
};
for (const [id, draw] of Object.entries(LIVING_ICONS)) vi(id, icon(draw));
function roseIcon(c) { return icon((g) => { rect(g, 6, 10, 4, 6, "#cfe6f0"); rect(g, 7, 4, 1, 7, F.green); rect(g, 4, 7, 8, 1, F.leaf); for (const [x, y] of [[6, 1], [3, 3], [9, 3], [5, 5], [9, 6]]) rect(g, x, y, 3, 3, c); }); }
function tulipIcon(c) { return icon((g) => { rect(g, 5, 10, 6, 6, LC.white); for (const [x, y] of [[3, 3], [6, 1], [9, 2], [12, 4]]) { rect(g, x + 1, y + 3, 1, 10 - y - 3, F.green); rect(g, x, y, 3, 3, c); px(g, x + 1, y, shade(c, 0.3)); } }); }
function hydrangeaIcon(c) { return icon((g) => { rect(g, 3, 11, 10, 5, LC.white); rect(g, 1, 9, 14, 2, F.leaf); for (const [x, y] of [[1, 3], [6, 1], [10, 3], [4, 6], [9, 6]]) { rect(g, x, y, 5, 4, c); px(g, x + 1, y + 1, shade(c, 0.3)); } }); }
const FLOWER_ICON_COLOURS = { red: F.red, pink: F.pink, white: LC.white, yellow: F.yellow, purple: LC.purple, orange: F.orange, blue: "#5d8fe0" };
for (const c of ["red", "pink", "white", "yellow"]) vi(`rose_vase_${c}`, roseIcon(FLOWER_ICON_COLOURS[c]));
for (const c of ["red", "yellow", "pink", "purple", "orange"]) vi(`tulip_vase_${c}`, tulipIcon(FLOWER_ICON_COLOURS[c]));
for (const c of ["blue", "pink", "purple"]) vi(`hydrangea_${c}`, hydrangeaIcon(FLOWER_ICON_COLOURS[c]));
for (const f of ["wood", "oak", "walnut", "birch", "white", "sage", "blue", "grey", "charcoal"]) vi(f === "wood" ? "coffee_table" : `coffee_table_${f}`, coffeeTableIcon(finishIcon(f)));
for (const f of ["oak", "walnut", "white", "charcoal"]) vi(`round_coffee_table_${f}`, roundCoffeeIcon(finishIcon(f)));
for (const m of ["chrome", "black", "brass"]) { vi(`glass_coffee_table_${m}`, glassCoffeeIcon(METAL_ICON[m])); vi(`desk_lamp_${m}`, deskLampIcon(METAL_ICON[m])); vi(`floor_lamp_${m}`, floorLampIcon(METAL_ICON[m])); vi(`arc_lamp_${m}`, arcLampIcon(METAL_ICON[m])); }
for (const f of ["oak", "walnut", "white"]) vi(`tripod_lamp_${f}`, tripodIcon(finishIcon(f)));
export const LAMP_SHADES = ["white", "light_grey", "black", "blue", "green", "pink", "yellow", "red"];
for (const c of LAMP_SHADES) vi(`table_lamp_${c}`, tableLampIcon(upholstery(c)[0]));
function pillowIcon(col, pattern) {
  return icon((g) => {
    rect(g, 2, 3, 12, 10, col); rect(g, 3, 2, 10, 1, col); rect(g, 3, 13, 10, 1, col); rect(g, 1, 4, 1, 8, col); rect(g, 14, 4, 1, 8, col);
    if (pattern) pattern(g);
    rect(g, 3, 12, 10, 2, shade(col, -0.18)); px(g, 2, 3, shade(col, 0.2)); px(g, 13, 3, shade(col, 0.2));
  });
}
for (const c of Object.keys(UPHOLSTERY)) vi(`pillow_${c}`, pillowIcon(upholstery(c)[1]));
vi("pillow_stripes", pillowIcon("#e8e6df", (g) => { for (const y of [4, 7, 10]) rect(g, 2, y, 12, 1, "#3f6fb0"); }));
vi("pillow_check", pillowIcon("#e8e6df", (g) => { for (let y = 3; y < 13; y++) for (let x = 2; x < 14; x++) if ((((x >> 1) + (y >> 1)) & 1) === 0) px(g, x, y, "#2b2b31"); }));
vi("pillow_heart", pillowIcon("#f2c6d4", (g) => { for (const [x, y, w] of [[5, 5, 2], [9, 5, 2], [4, 6, 8], [4, 7, 8], [5, 8, 6], [6, 9, 4], [7, 10, 2]]) rect(g, x, y, w, 1, "#d23a52"); }));
vi("pillow_star", pillowIcon("#2f4f8f", (g) => { for (const [x, y, w] of [[7, 4, 2], [7, 5, 2], [4, 6, 8], [5, 7, 6], [6, 8, 4], [5, 9, 2], [9, 9, 2], [4, 10, 2], [10, 10, 2]]) rect(g, x, y, w, 1, "#f4d03f"); }));
for (const [n, [a, b]] of Object.entries(BLANKETS)) vi(`blanket_${n}`, icon((g) => {
  for (const [y, h, d] of [[10, 5, -0.15], [6, 4, -0.05], [3, 3, 0.08]]) { rect(g, 1 + (10 - y) / 4, y, 14 - (10 - y) / 2, h, shade(a, d)); if (b) for (let x = 2; x < 15; x += 4) rect(g, x, y, 1, h, b); }
  rect(g, 1, 14, 14, 1, shade(a, -0.3));
}));

// ===== Bedroom (2026-12-21): no rand() here. =====
// BEDDING colours become bedding_<c> (quilted squares); mattress is plain white with stitching.
export const BEDDING = { white: "#eef0f2", grey: "#9a9ea3", blue: "#3f6fb0", light_blue: "#7fbfe8", pink: "#f2a6c0", purple: "#8a5fc8", green: "#5f9f4f", red: "#c0403a" };
for (const [n, c] of Object.entries(BEDDING)) {
  const img = image(16, 16, c);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x % 8 === 0 || y % 8 === 0) px(img, x, y, shade(c, n === "white" ? -0.1 : -0.18));
    else if ((x % 8 === 4 && y % 8 === 4)) px(img, x, y, shade(c, 0.25));
  }
  blocks[`bedding_${n}`] = img;
}
{
  const img = image(16, 16, "#f4f2ec");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x % 4 === 0 && y % 4 === 2) || (x % 4 === 2 && y % 4 === 0)) px(img, x, y, "#dcd8cc");
  blocks.mattress = img;
}
const BED_FRAME = { oak: CABINET_FINISHES.oak.base, walnut: CABINET_FINISHES.walnut.base, white: C.paintWhite, charcoal: CABINET_FINISHES.charcoal.base };
function bedIcon(frame, bed, wide) {
  return icon((g) => {
    const x0 = wide ? 0 : 2, w = wide ? 16 : 12;
    rect(g, x0, 3, w, 6, frame); rect(g, x0 + 1, 4, w - 2, 4, shade(frame, 0.12)); // headboard
    rect(g, x0 + 1, 8, w - 2, 2, C.porcelain); // pillows
    if (wide) { px(g, 7, 8, C.porcelainShade); px(g, 8, 8, C.porcelainShade); }
    rect(g, x0, 10, w, 4, bed); rect(g, x0, 10, w, 1, shade(bed, 0.15)); rect(g, x0, 13, w, 1, shade(bed, -0.2));
    rect(g, x0, 14, 1, 2, frame); rect(g, x0 + w - 1, 14, 1, 2, frame);
  });
}
function bunkIcon(frame, bed) {
  return icon((g) => {
    rect(g, 1, 0, 1, 16, frame); rect(g, 14, 0, 1, 16, frame);
    for (const y of [3, 11]) { rect(g, 2, y, 12, 1, C.porcelain); rect(g, 2, y + 1, 12, 2, bed); rect(g, 2, y + 3, 12, 1, frame); }
    rect(g, 2, 1, 12, 1, frame); rect(g, 4, 4, 1, 8, shade(frame, -0.15)); rect(g, 6, 4, 1, 8, shade(frame, -0.15)); rect(g, 4, 6, 3, 1, shade(frame, -0.15)); rect(g, 4, 9, 3, 1, shade(frame, -0.15));
  });
}
function nightstandIcon(col) {
  return icon((g) => { rect(g, 2, 3, 12, 1, shade(col, 0.15)); rect(g, 3, 4, 10, 10, col); rect(g, 4, 5, 8, 3, shade(col, 0.08)); px(g, 8, 6, C.metalSilver); rect(g, 4, 9, 8, 4, shade(col, -0.35)); rect(g, 3, 14, 1, 2, col); rect(g, 12, 14, 1, 2, col); });
}
function dresserIcon(col) {
  return icon((g) => { rect(g, 0, 2, 16, 1, shade(col, 0.15)); rect(g, 1, 3, 14, 11, col); for (const y of [4, 8, 12]) { rect(g, 2, y, 12, 3, shade(col, 0.08)); px(g, 5, y + 1, C.metalSilver); px(g, 10, y + 1, C.metalSilver); } rect(g, 1, 14, 2, 2, col); rect(g, 13, 14, 2, 2, col); });
}
function wardrobeIcon(col) {
  return icon((g) => { rect(g, 3, 0, 10, 16, col); rect(g, 3, 0, 10, 1, shade(col, 0.15)); rect(g, 8, 1, 1, 15, shade(col, -0.25)); px(g, 7, 7, C.metalSilver); px(g, 9, 7, C.metalSilver); px(g, 7, 8, C.metalSilver); px(g, 9, 8, C.metalSilver); });
}
function rackIcon(col) {
  return icon((g) => { rect(g, 0, 1, 16, 1, col); rect(g, 0, 1, 1, 14, col); rect(g, 15, 1, 1, 14, col); rect(g, 0, 15, 3, 1, col); rect(g, 13, 15, 3, 1, col); for (const [x, c, h] of [[2, F.red, 7], [5, F.blue, 9], [8, F.yellow, 6], [11, F.green, 8]]) { px(g, x + 1, 2, C.metalSilver); rect(g, x, 3, 3, h, c); } });
}
for (const [c, col] of Object.entries(BEDDING)) { vi(`single_bed_${c}`, bedIcon(BED_FRAME.oak, col, false)); vi(`double_bed_${c}`, bedIcon(BED_FRAME.walnut, col, true)); }
export const BUNK_BEDS = { oak: "blue", white: "pink", charcoal: "red" };
for (const [f, c] of Object.entries(BUNK_BEDS)) vi(`bunk_bed_${f}`, bunkIcon(BED_FRAME[f], BEDDING[c]));
for (const f of ["white", ...Object.keys(CABINET_FINISHES)]) { vi(`nightstand_${f}`, nightstandIcon(finishColour(f))); vi(`dresser_${f}`, dresserIcon(finishColour(f))); vi(`wardrobe_${f}`, wardrobeIcon(finishColour(f))); }
for (const [m, col] of Object.entries({ chrome: C.metalSilver, black: VARIANTS.metals.black, oak: CABINET_FINISHES.oak.base })) vi(`clothes_rack_${m}`, rackIcon(col));

// ===== Fireplaces (2026-12-21): no rand() here. =====
// fireplace_<style> surround textures, soot for the firebox inside; icons.
export const FIREPLACES = { stone: "#8f8a82", brick: "#a5523e", white: "#ecebe6" };
{
  // Bricks: 4 px rows, 8 px long, staggered; mortar lines.
  for (const n of ["brick", "white"]) {
    const base = FIREPLACES[n], mortar = n === "white" ? "#cfcdc6" : "#cdbfae";
    const img = image(16, 16, base);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const row = Math.floor(y / 4), off = row % 2 ? 4 : 0;
      if (y % 4 === 3 || (x + off) % 8 === 7) px(img, x, y, mortar);
      else if ((x * 7 + y * 13 + row * 5) % 11 === 0) px(img, x, y, shade(base, n === "white" ? -0.05 : -0.12));
      else if ((x * 3 + y * 5) % 17 === 0) px(img, x, y, shade(base, 0.08));
    }
    blocks[`fireplace_${n}`] = img;
  }
  // Fieldstone: irregular stones in grey and tan with dark joints.
  const img = image(16, 16, "#5e5a55");
  const stones = [[0, 0, 6, 5, "#9a958c"], [7, 0, 5, 4, "#8a857d"], [13, 0, 3, 5, "#a39c8f"], [0, 6, 4, 5, "#a09a90"], [5, 5, 6, 5, "#837e77"], [12, 6, 4, 4, "#958f86"], [0, 12, 7, 4, "#8c877f"], [8, 11, 4, 5, "#a7a094"], [13, 11, 3, 5, "#88837b"]];
  for (const [x, y, w, h, c] of stones) { rect(img, x, y, w, h, c); rect(img, x, y, w, 1, shade(c, 0.1)); }
  blocks.fireplace_stone = img;
  const soot = image(16, 16, "#2a2522");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x * 5 + y * 3) % 7 === 0) px(soot, x, y, "#3a312b");
  blocks.soot = soot;
}
function fireplaceIcon(col) {
  return icon((g) => {
    rect(g, 3, 0, 10, 6, col); rect(g, 0, 6, 16, 2, CABINET_FINISHES.walnut.base);
    rect(g, 1, 8, 14, 7, col); rect(g, 4, 9, 8, 6, "#2a2522");
    rect(g, 5, 13, 6, 2, LIVING_COLOURS.bark); rect(g, 6, 11, 2, 2, C.flame); rect(g, 8, 10, 2, 3, "#ffd25a"); px(g, 10, 12, C.flame);
    rect(g, 0, 15, 16, 1, "#5f6670");
  });
}
function woodStoveIcon() {
  const k = VARIANTS.metals.black;
  return icon((g) => {
    rect(g, 6, 0, 3, 6, k); rect(g, 2, 6, 12, 1, shade(k, 0.2)); rect(g, 3, 7, 10, 7, k);
    rect(g, 5, 8, 6, 4, "#2a2522"); rect(g, 6, 10, 4, 2, C.flame); px(g, 7, 9, "#ffd25a");
    rect(g, 3, 14, 2, 2, k); rect(g, 11, 14, 2, 2, k);
  });
}
for (const [n, col] of Object.entries(FIREPLACES)) vi(`fireplace_${n}`, fireplaceIcon(col));
vi("wood_stove", woodStoveIcon());

function chimneyIcon(col, pipe) {
  return icon((g) => {
    if (pipe) { const k = VARIANTS.metals.black; rect(g, 3, 1, 10, 1, k); rect(g, 5, 0, 6, 1, k); rect(g, 6, 2, 4, 1, C.metalSilver); rect(g, 6, 3, 4, 13, k); rect(g, 6, 3, 1, 13, shade(k, 0.2)); return; }
    rect(g, 2, 2, 12, 2, shade(col, -0.1)); rect(g, 3, 4, 10, 12, col);
    for (const y of [6, 9, 12, 15]) rect(g, 3, y, 10, 1, shade(col, -0.2));
    for (const [x, y] of [[7, 4], [5, 7], [10, 7], [7, 10], [5, 13], [10, 13]]) px(g, x, y, shade(col, -0.2));
    rect(g, 6, 2, 4, 1, "#2a2522");
  });
}
for (const [n, col] of Object.entries(FIREPLACES)) vi(`chimney_${n}`, chimneyIcon(col, false));
vi("chimney_pipe", chimneyIcon(null, true));

// Bricks, stairs and roofs in the fireplace materials; slate shingles on the roofs.
{
  const img = image(16, 16, "#4a4f57");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const row = Math.floor(y / 4), off = row % 2 ? 2 : 0;
    if (y % 4 === 3) px(img, x, y, "#2f3339");
    else if ((x + off) % 4 === 3) px(img, x, y, "#383c43");
    else if (y % 4 === 0) px(img, x, y, "#5d636c");
  }
  blocks.shingles = img;
}
function masonryIcon(kind, tex) {
  return icon((g) => {
    const t = blocks[tex], sh = blocks.shingles;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let src = null;
      if (kind === "block") src = t;
      else if (kind === "stairs") src = y >= 8 || x >= 8 ? t : null;
      else if (kind === "roof_block") src = y < 2 ? sh : t; // shingles on top
      else src = y >= 15 - x ? (y <= 16 - x ? sh : t) : null; // slope up to the right
      if (src) px(g, x, y, get(src, x, y));
    }
  });
}
for (const n of Object.keys(FIREPLACES)) {
  vi(`${n}_masonry`, masonryIcon("block", `fireplace_${n}`));
  vi(`${n}_masonry_stairs`, masonryIcon("stairs", `fireplace_${n}`));
  vi(`${n}_roof`, masonryIcon("roof", `fireplace_${n}`));
  vi(`${n}_roof_block`, masonryIcon("roof_block", `fireplace_${n}`));
}

// Windows: icons per material and size.
export const WINDOW_FRAMES = { vinyl: "#f2f2ee", wood: CABINET_FINISHES.oak.base, metal: VARIANTS.metals.black };
function windowIcon(col, kind) {
  return icon((g) => {
    const [x0, y0, w, h] = { window: [2, 2, 12, 12], tall: [4, 0, 8, 16], wide: [0, 4, 16, 8], picture: [1, 1, 14, 14] }[kind];
    rect(g, x0, y0, w, h, col);
    rect(g, x0 + 1, y0 + 1, w - 2, h - 2, "#bfe0f5");
    for (let i = 0; i < Math.min(w, h) - 4; i++) px(g, x0 + 2 + i, y0 + h - 3 - i, "#e6f4ff");
    if (kind === "window" || kind === "tall") rect(g, x0, y0 + h / 2 - 1, w, 1, col);
    if (kind === "wide") rect(g, x0 + w / 2 - 1, y0, 1, h, col);
    rect(g, x0 - 1 < 0 ? 0 : x0 - 1, y0 + h - 1, w + (x0 > 0 ? 2 : 0), 1, shade(col, -0.2));
  });
}
for (const [m, col] of Object.entries(WINDOW_FRAMES)) for (const kind of ["window", "tall", "wide", "picture"]) vi(kind === "window" ? `window_${m}` : `${kind}_window_${m}`, windowIcon(col, kind));

// Front doors: icons.
function doorIcon(col, style, handle) {
  return icon((g) => {
    rect(g, 4, 0, 8, 16, col);
    const d = shade(col, -0.18);
    if (style === "classic") for (const [x, y, h] of [[5, 1, 4], [9, 1, 4], [5, 6, 4], [9, 6, 4], [5, 11, 4], [9, 11, 4]]) { rect(g, x, y, 2, h, d); }
    if (style === "glass") { rect(g, 5, 1, 6, 4, "#bfe0f5"); rect(g, 8, 1, 1, 4, col); rect(g, 5, 3, 6, 1, col); rect(g, 5, 7, 6, 3, d); rect(g, 5, 11, 6, 3, d); }
    if (style === "modern") { rect(g, 5, 2, 2, 12, "#bfe0f5"); rect(g, 9, 4, 1, 8, handle); }
    else rect(g, 10, 8, 1, 1, handle);
  });
}
export const DOORS = { red: ["classic", "#b5332e"], white: ["classic", "#eeeeea"], sage: ["classic", "#9cae8a"], oak: ["glass", CABINET_FINISHES.oak.base], black: ["modern", VARIANTS.metals.black] };
for (const [n, [style, col]] of Object.entries(DOORS)) vi(`front_door_${n}`, doorIcon(col, style, style === "modern" ? C.metalSilver : "#c9a24a"));

// Garage doors (2026-12-28): a wide door of four sections, windows in the top one.
export const GARAGE_DOORS = { white: "#eeeeea", oak: CABINET_FINISHES.oak.base };
function garageDoorIcon(col) {
  return icon((g) => {
    rect(g, 0, 3, 16, 11, col);
    const d = shade(col, -0.18);
    for (const x of [1, 5, 9, 13]) {
      rect(g, x, 4, 2, 2, "#3a4552");
      for (const y of [7, 10]) rect(g, x, y, 2, 2, d);
    }
    for (const y of [6, 9, 12]) rect(g, 0, y, 16, 1, shade(col, -0.08));
    rect(g, 6, 12, 4, 1, C.metalSilver);
    rect(g, 0, 13, 16, 1, "#2a2b2e");
  });
}
for (const [n, col] of Object.entries(GARAGE_DOORS)) vi(`garage_door_${n}`, garageDoorIcon(col));

// Kitchen countertops: black marble, bamboo, solid white, solid black (white marble exists).
{
  const bm = image(16, 16, "#1f2124");
  for (let x = 0; x < 16; x++) { px(bm, x, Math.round(5 + Math.sin(x / 2.2) * 2), "#d8dade"); px(bm, x, Math.round(12 + Math.cos(x / 3.1) * 1.5), "#7d8188"); }
  for (const [x, y] of [[3, 2], [9, 9], [13, 14], [6, 15]]) px(bm, x, y, "#9a9ea5");
  blocks.marble_black = bm;
  const bb = image(16, 16, "#d9b779");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x % 4 === 3) px(bb, x, y, "#b8935a");
    else if ((y + x * 5) % 9 === 0) px(bb, x, y, "#e8c98e");
  }
  for (let x = 0; x < 16; x += 4) px(bb, x + 1, (x * 3) % 16, "#a9824c");
  blocks.bamboo = bb;
  const sw = image(16, 16, "#f6f6f3");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x * 7 + y * 11) % 23 === 0) px(sw, x, y, "#e9e9e5");
  blocks.solid_white = sw;
  const sb = image(16, 16, "#232427");
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x * 7 + y * 11) % 23 === 0) px(sb, x, y, "#2e3034");
  blocks.solid_black = sb;
}
export const COUNTERTOPS = { white_marble: "marble", black_marble: "marble_black", bamboo: "bamboo", white: "solid_white", black: "solid_black" };
function kitchenCabinetIcon(col, top) {
  return icon((g) => {
    for (let y = 2; y < 5; y++) for (let x = 0; x < 16; x++) px(g, x, y, get(top, x, y + 5));
    rect(g, 0, 4, 16, 1, shade(get(top, 4, 4), -0.15));
    rect(g, 1, 5, 14, 10, col); rect(g, 2, 5, 12, 2, shade(col, 0.08)); px(g, 7, 6, C.metalSilver); px(g, 8, 6, C.metalSilver);
    rect(g, 2, 8, 6, 6, shade(col, 0.05)); rect(g, 8, 8, 6, 6, shade(col, 0.05)); rect(g, 7, 8, 2, 6, shade(col, -0.2));
    px(g, 6, 10, C.metalSilver); px(g, 9, 10, C.metalSilver); rect(g, 2, 15, 12, 1, shade(col, -0.45));
  });
}
for (const f of ["white", ...Object.keys(CABINET_FINISHES)]) for (const [t, tex] of Object.entries(COUNTERTOPS)) vi(`kitchen_cabinet_${f}_${t}`, kitchenCabinetIcon(finishColour(f), blocks[tex]));

// ===== Cooper City Christmas (2026-12-22): no rand() here. =====
// Block textures xmas_*: tree needles, snow, glowing bulbs and star (on / off), wrapping
// papers, candy stripes, felt and fur for stockings, gingerbread, cookies, the light wire.
export const XMAS = {
  needle: "#2e7d3a", needleDark: "#1d5a2a", needleLight: "#4caf50",
  snow: "#f4f8fb", snowShade: "#cfdeeb",
  red: "#d62828", green: "#2f9e44", blue: "#2a6fdb", gold: "#f2c230", white: "#fbfbf8",
  bulbs: { red: "#ff3b3b", yellow: "#ffd23a", blue: "#3f9dff", green: "#36e865" },
  star: "#ffe14a", starOff: "#b8962e",
  gingerbread: "#a8652c", gingerDark: "#7a4519", cookie: "#d9a35a", chip: "#4a2a14",
  wire: "#1f4228", orange: "#f08a24", coal: "#22232a", bark: "#5a3b22", fur: "#f8f8f6", furShade: "#dfe3e6",
};
const X = XMAS;
function pattern(base, fn) {
  const img = image(16, 16, base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = fn(x, y); if (c) px(img, x, y, c); }
  return img;
}
blocks.xmas_needles = pattern(X.needle, (x, y) => ((x * 3 + y * 5) % 7 === 0 ? X.needleLight : (x + y * 3) % 5 === 0 ? X.needleDark : null));
blocks.xmas_snow = pattern(X.snow, (x, y) => ((x * 5 + y * 3) % 11 === 0 ? X.snowShade : null));
for (const [c, col] of Object.entries(X.bulbs)) {
  blocks[`xmas_bulb_${c}_on`] = pattern(col, (x, y) => ((x + y) % 4 === 0 ? shade(col, 0.5) : null));
  blocks[`xmas_bulb_${c}_off`] = pattern(shade(col, -0.6), (x, y) => ((x + y) % 4 === 0 ? shade(col, -0.45) : null));
}
blocks.xmas_star_on = pattern(X.star, (x, y) => ((x * 7 + y * 3) % 9 === 0 ? "#ffffff" : null));
blocks.xmas_star_off = pattern(X.starOff, (x, y) => ((x * 7 + y * 3) % 9 === 0 ? shade(X.starOff, 0.2) : null));
// Wrapping papers: red with white polka dots, green with little trees, blue with snowflakes, shiny gold.
blocks.xmas_wrap_red = pattern(X.red, (x, y) => ((x % 4 === 1 && y % 8 === 1) || (x % 4 === 3 && y % 8 === 5) ? "#ffe3e3" : null));
blocks.xmas_wrap_green = pattern(X.green, (x, y) => { const i = x % 8, j = y % 8; return (j === 2 && i === 3) || (j === 3 && i >= 2 && i <= 4) || (j === 4 && i >= 1 && i <= 5) ? "#c8f5cf" : null; });
blocks.xmas_wrap_blue = pattern(X.blue, (x, y) => { const i = (x + (y >> 3) * 4) % 8, j = y % 8; return (i === 3 && j >= 2 && j <= 4) || (j === 3 && i >= 2 && i <= 4) ? "#ffffff" : null; });
blocks.xmas_wrap_gold = pattern(X.gold, (x, y) => ((x - y + 16) % 8 === 0 ? "#fff3b0" : (x - y + 16) % 8 === 1 ? shade(X.gold, 0.25) : null));
blocks.xmas_stripes = pattern(X.white, (x, y) => ((x + y) % 8 < 4 ? X.red : null));
for (const [c, col] of [["red", X.red], ["green", X.green], ["blue", X.blue]]) blocks[`xmas_felt_${c}`] = pattern(col, (x, y) => shade(col, (x + y) % 2 ? -0.07 : 0.07));
blocks.xmas_fur = pattern(X.fur, (x, y) => ((x * 3 + y * 7) % 5 === 0 ? X.furShade : null));
blocks.xmas_gingerbread = pattern(X.gingerbread, (x, y) => ((x * 5 + y * 7) % 9 === 0 ? X.gingerDark : (x * 3 + y) % 13 === 0 ? shade(X.gingerbread, 0.15) : null));
blocks.xmas_cookie = pattern(X.cookie, (x, y) => ((x * 7 + y * 5) % 11 === 0 ? X.chip : (x * 3 + y * 7) % 13 === 0 ? shade(X.cookie, 0.15) : null));
blocks.xmas_wire = pattern(X.wire, (x, y) => ((x + y) % 5 === 0 ? shade(X.wire, 0.15) : null));

// ----- icons -----
const XB = Object.values(X.bulbs);
const tex = (name) => (x, y) => get(blocks[name], x, y);
function fillCircle(g, cx, cy, r, c) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) px(g, x, y, typeof c === "function" ? c(x, y) : c);
}
function xmasStarIcon(g, x, y) { rect(g, x, y, 2, 3, X.star); rect(g, x - 1, y + 1, 4, 1, X.star); px(g, x, y + 1, "#ffffff"); }
// rows: [y, half width] of the tree, bottom row widest.
function xmasTreeIcon(rows, snowy, lights) {
  return (g) => {
    let prev = 99;
    for (const [y, h] of rows) {
      rect(g, 8 - h, y, 2 * h, 1, X.needle);
      px(g, 8 - h, y, X.needleLight); px(g, 7 + h, y, X.needleDark);
      if (snowy && h < prev) { rect(g, 8 - h, y, 2 * h, 1, X.snow); px(g, 7 + h, y, X.snowShade); }
      prev = h;
    }
    for (const [x, y, i] of lights) px(g, x, y, XB[i % 4]);
  };
}
const BIG_TREE_ROWS = [[3, 1], [4, 2], [5, 3], [6, 2], [7, 4], [8, 5], [9, 3], [10, 5], [11, 6], [12, 7]];
const BIG_TREE_LIGHTS = [[7, 4, 0], [9, 5, 1], [6, 7, 2], [10, 8, 3], [5, 8, 1], [8, 9, 0], [4, 10, 3], [11, 10, 2], [6, 11, 1], [9, 12, 0], [3, 12, 2], [13, 12, 1]];
function bigTreeIcon(snowy) {
  return icon((g) => {
    xmasTreeIcon(BIG_TREE_ROWS, snowy, BIG_TREE_LIGHTS)(g);
    xmasStarIcon(g, 7, 0);
    rect(g, 7, 13, 2, 1, X.bark);
    rect(g, 2, 14, 12, 2, X.red); rect(g, 3, 14, 10, 1, shade(X.red, 0.2)); rect(g, 2, 15, 12, 1, X.fur);
  });
}
function presentIcon(wrapTex, ribbon, [x0, y0, w, h]) {
  return (g) => {
    for (let y = y0; y < 16; y++) for (let x = x0; x < x0 + w; x++) px(g, x, y, get(blocks[wrapTex], x, y));
    rect(g, x0 - 1, y0, w + 2, 2, get(blocks[wrapTex], x0 + 2, 0)); rect(g, x0 - 1, y0 + 1, w + 2, 1, shade(get(blocks[wrapTex], x0 + 2, 0), -0.25));
    const mid = x0 + (w >> 1) - 1;
    rect(g, mid, y0, 2, 16 - y0, ribbon); rect(g, x0, y0 + 2 + ((h - 2) >> 1), w, 2, ribbon);
    rect(g, x0 - 1, y0, w + 2, 1, shade(get(blocks[wrapTex], x0 + 2, 0), 0.2)); rect(g, mid, y0, 2, 2, shade(ribbon, -0.1));
    // bow: two loops and a knot
    rect(g, mid - 3, y0 - 3, 3, 3, ribbon); px(g, mid - 2, y0 - 2, shade(ribbon, -0.35));
    rect(g, mid + 2, y0 - 3, 3, 3, ribbon); px(g, mid + 3, y0 - 2, shade(ribbon, -0.35));
    rect(g, mid, y0 - 2, 2, 2, shade(ribbon, -0.2));
  };
}
// Colour sets: wrap texture, ribbon colour, ribbon material texture, model shape.
export const PRESENTS = {
  red: ["xmas_wrap_red", X.gold, "colour_yellow", "present_cube", [3, 6, 10, 10]],
  green: ["xmas_wrap_green", X.red, "colour_red", "present_tall", [4, 5, 8, 11]],
  blue: ["xmas_wrap_blue", "#ffffff", "colour_white", "present_flat", [1, 9, 14, 7]],
  gold: ["xmas_wrap_gold", X.red, "colour_red", "present_tall", [4, 5, 8, 11]],
  striped: ["xmas_stripes", X.green, "colour_green", "present_cube", [3, 6, 10, 10]],
};
for (const [c, [wrap, rib, , , rectBox]] of Object.entries(PRESENTS)) vi(`present_${c}`, icon(presentIcon(wrap, rib, rectBox)));
export const STOCKINGS = { red: "xmas_felt_red", green: "xmas_felt_green", blue: "xmas_felt_blue", striped: "xmas_stripes" };
function stockingIcon(t) {
  return icon((g) => {
    const c = tex(t);
    for (const [x, y, w, h] of [[5, 4, 5, 7], [5, 10, 8, 4], [6, 14, 6, 1]]) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, c(i, j));
    rect(g, 12, 10, 2, 4, X.fur); rect(g, 12, 14, 1, 1, X.fur);
    rect(g, 4, 1, 7, 3, X.fur); rect(g, 4, 3, 7, 1, X.furShade);
    rect(g, 6, 0, 1, 1, X.red); px(g, 7, 0, X.white); // candy cane peeking out
    rect(g, 9, 4, 1, 7, shade(get(blocks[t], 9, 4), -0.2));
  });
}
for (const [c, t] of Object.entries(STOCKINGS)) vi(`stocking_${c}`, stockingIcon(t));
const XMAS_ICONS = {
  christmas_tree: (g) => blit(g, bigTreeIcon(false), 0, 0),
  snowy_christmas_tree: (g) => blit(g, bigTreeIcon(true), 0, 0),
  tabletop_christmas_tree: (g) => {
    xmasTreeIcon([[5, 1], [6, 2], [7, 3], [8, 2], [9, 4], [10, 5]], false, [[8, 6, 0], [6, 7, 1], [9, 9, 2], [5, 10, 3], [10, 10, 0]])(g);
    xmasStarIcon(g, 7, 2);
    rect(g, 7, 11, 2, 1, X.bark);
    rect(g, 5, 12, 6, 4, X.red); rect(g, 4, 12, 8, 1, X.gold);
  },
  present_stack: (g) => {
    const box = (x, y, w, h, t, rib) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, get(blocks[t], i, j)); const m = x + (w >> 1) - 1; rect(g, m, y, 2, h, rib); rect(g, x, y, w, 1, shade(get(blocks[t], x + 1, 0), 0.2)); };
    box(1, 11, 14, 5, "xmas_wrap_red", X.gold);
    box(3, 7, 10, 4, "xmas_wrap_green", X.red);
    box(5, 3, 6, 4, "xmas_wrap_blue", "#ffffff");
    rect(g, 4, 1, 3, 2, "#ffffff"); rect(g, 9, 1, 3, 2, "#ffffff"); rect(g, 7, 1, 2, 2, X.snowShade);
  },
  wreath: (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 7.5);
      if (d >= 3.2 && d <= 7.2) px(g, x, y, (x * 3 + y * 5) % 7 === 0 ? X.needleLight : (x + y) % 3 === 0 ? X.needleDark : X.needle);
    }
    for (const [x, y] of [[2, 6], [12, 4], [5, 2], [13, 10], [3, 10]]) px(g, x, y, X.red);
    for (const [x, y, i] of [[9, 1, 1], [1, 8, 2], [14, 7, 3], [10, 12, 0], [4, 4, 3]]) px(g, x, y, XB[i]);
    rect(g, 4, 11, 3, 3, X.red); rect(g, 9, 11, 3, 3, X.red); rect(g, 7, 12, 2, 2, shade(X.red, -0.25)); px(g, 6, 14, X.red); px(g, 9, 14, X.red); px(g, 6, 15, X.red); px(g, 9, 15, X.red);
  },
  string_lights: (g) => {
    const sag = [5, 5, 5, 6, 6, 6, 7, 7, 7, 7, 6, 6, 6, 5, 5, 5];
    for (let x = 0; x < 16; x++) px(g, x, sag[x], X.wire);
    [1, 5, 10, 14].forEach((x, i) => { px(g, x, sag[x] + 1, X.wire); rect(g, x - 1 + (x > 8 ? 1 : 0), sag[x] + 2, 2, 3, XB[i]); px(g, x - 1 + (x > 8 ? 1 : 0), sag[x] + 2, shade(XB[i], 0.5)); });
  },
  snowman: (g) => {
    fillCircle(g, 8, 13, 3.4, X.snow); fillCircle(g, 8, 8.8, 2.6, X.snow); fillCircle(g, 8, 5, 2.1, X.snow);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (get(g, x, y)[3] && x >= 9 && get(g, x + 1, y)[3] === 0) px(g, x, y, X.snowShade);
    rect(g, 6, 0, 4, 3, X.coal); rect(g, 6, 2, 4, 1, X.red); rect(g, 5, 3, 6, 1, X.coal);
    px(g, 7, 4, X.coal); px(g, 9, 4, X.coal); rect(g, 8, 5, 2, 1, X.orange);
    rect(g, 6, 7, 5, 1, X.red); rect(g, 9, 8, 1, 2, X.red);
    px(g, 8, 9, X.coal); px(g, 8, 11, X.coal); px(g, 8, 13, X.coal);
    for (const [x, y] of [[5, 8], [4, 7], [3, 6], [3, 5], [11, 8], [12, 7], [13, 6], [13, 5]]) px(g, x, y, X.bark);
  },
  santa_cookies: (g) => {
    rect(g, 0, 12, 11, 2, "#eef2f5"); rect(g, 1, 14, 9, 1, "#cfd8df");
    for (const [cx, cy] of [[3, 11], [7.5, 11], [5.5, 8.5]]) fillCircle(g, cx, cy, 2.1, (x, y) => ((x * 5 + y * 3) % 7 === 0 ? X.chip : X.cookie));
    rect(g, 11, 4, 4, 11, "#ffffff"); rect(g, 11, 4, 4, 1, "#d9e8f5"); rect(g, 14, 5, 1, 10, "#dde3ea"); rect(g, 11, 15, 4, 1, "#c9d4de");
  },
  candy_cane: (g) => {
    const mask = [[5, 5, 3, 11], [6, 2, 5, 3], [5, 3, 1, 2], [10, 3, 3, 2], [11, 5, 2, 3], [12, 8, 1, 1]];
    for (const [x, y, w, h] of mask) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, (i + j) % 4 < 2 ? X.red : X.white);
  },
  gingerbread_house: (g) => {
    rect(g, 3, 8, 10, 8, X.gingerbread);
    for (let r = 0; r < 7; r++) rect(g, 8 - r - 1, 2 + r, 2 * r + 2, 1, X.gingerbread);
    for (let r = 0; r < 7; r++) { px(g, 7 - r, 2 + r, X.white); px(g, 8 + r, 2 + r, X.white); }
    rect(g, 1, 8, 14, 1, X.white);
    rect(g, 7, 12, 2, 4, X.red); px(g, 8, 13, X.gold);
    rect(g, 4, 10, 2, 2, X.white); rect(g, 10, 10, 2, 2, X.white);
    for (const [x, y, c] of [[7, 5, X.red], [6, 7, X.green], [9, 6, X.green], [4, 13, X.red], [11, 14, X.green]]) px(g, x, y, c);
  },
};
for (const [id, draw] of Object.entries(XMAS_ICONS)) vi(id, icon(draw));

// ===== Rugs (2026-12-22, Cooper City Living Room): no rand() here. =====
// Joining rugs (furn:rug_<style>): rug_<style> is the field and tiles across blocks (patterns repeat
// every 16 px or a divisor, and mirror around the middle so the seams match); rug_<style>_border is a
// frame: the outer RUG_BAND px ring of a 16x16, which the model's edge strips and corners each show
// their part of (world-aligned UVs). Bands are symmetric across their width (outer and inner line the
// same), so they read the same whichever way the game maps the top face. Round rugs: round_rug_<colour>,
// concentric rings in the circle the round_rug model is cut to (radius 7, see make-models.mjs).
const RUG_BAND = 3;
const RUG_CREAM = "#efe3c6", RUG_GOLD = "#d9a441", RUG_NAVY = "#1f2f5a";
// Plain rugs: field colour and a contrasting border.
export const RUGS = {
  red: ["#a8262c", RUG_CREAM],
  blue: ["#2f5d9e", RUG_CREAM],
  green: ["#3f7a3a", "#e8d9a8"],
  grey: ["#8b9095", "#3b3e42"],
  cream: [RUG_CREAM, "#8a5a32"],
  pink: ["#eaa0bb", "#fbfbf8"],
  purple: ["#6e3a9e", RUG_GOLD],
  navy: [RUG_NAVY, RUG_GOLD],
};
export const ROUND_RUGS = { blue: "#3f6fb0", pink: "#eaa0bb", grey: "#9a9ea3", yellow: "#f4d03f" };
const ring = (x, y) => Math.min(x, y, 15 - x, 15 - y); // 0 = the outer edge of the tile
const along = (x, y) => (Math.min(y, 15 - y) <= Math.min(x, 15 - x) ? x : y); // position along the nearest edge
const weave = (base) => pattern(base, (x, y) => shade(base, (x + y) % 2 ? 0.05 : -0.04));
// band(d, t): the colour of ring d (0 outer .. RUG_BAND-1 inner) at t px along the edge.
function rugFrame(band) {
  return pattern(band(RUG_BAND - 1, 0), (x, y) => (ring(x, y) < RUG_BAND ? band(ring(x, y), along(x, y)) : null));
}
const plainBand = (col) => (d, t) => (d === 1 ? shade(col, t % 2 ? 0.04 : -0.02) : shade(col, -0.22));
for (const [s, [field, border]] of Object.entries(RUGS)) {
  blocks[`rug_${s}`] = weave(field);
  blocks[`rug_${s}_border`] = rugFrame(plainBand(border));
}
// Persian: deep red with a gold and navy medallion lattice (mirrored around the middle, so it tiles).
const PERSIAN = { field: "#8e1b22", dark: "#5e1016" };
blocks.rug_persian = pattern(PERSIAN.field, (x, y) => {
  const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5), a = dx + dy;
  if (a <= 1) return RUG_GOLD;
  if (a <= 3) return RUG_NAVY;
  if (a === 4) return RUG_GOLD;
  if (a === 8 && (dx === 0.5 || dy === 0.5)) return RUG_CREAM;
  if (a === 9) return RUG_GOLD;
  if (a >= 14) return RUG_NAVY; // where four tiles meet: another medallion
  if (a === 13) return RUG_GOLD;
  if (dx === dy && a > 4 && a < 9) return PERSIAN.dark;
  return (x + y) % 2 ? null : shade(PERSIAN.field, -0.06);
});
blocks.rug_persian_border = rugFrame((d, t) => (d === 1 ? (t % 4 < 2 ? RUG_GOLD : RUG_CREAM) : RUG_NAVY));
blocks.rug_fringe = pattern(RUG_CREAM, (x, y) => ((x + y) % 3 === 0 ? shade(RUG_CREAM, -0.12) : null));
// Striped: eight bright 2 px stripes, red to pink, then red again on the next block.
const STRIPES = ["#d62828", "#f08a24", "#f2c230", "#2f9e44", "#16878f", "#2a6fdb", "#7a3fb8", "#f07ab0"];
blocks.rug_striped = pattern(STRIPES[0], (x, y) => shade(STRIPES[x >> 1], y % 4 === 0 ? -0.1 : 0));
blocks.rug_striped_border = rugFrame(plainBand("#f4efe2"));
// Checker: black and white 4 px squares.
const CHECK = ["#1d1d23", "#f4f4f0"];
blocks.rug_checker = pattern(CHECK[0], (x, y) => CHECK[((x >> 2) + (y >> 2)) % 2]);
blocks.rug_checker_border = rugFrame((d) => (d === 1 ? CHECK[1] : CHECK[0]));
// Shaggy: fluffy white tufts; the border is the same fluff, a little greyer.
const tufts = (base) => pattern(base, (x, y) => {
  const h = ((x * 7 + y * 13 + ((x * y) % 5)) % 9);
  return h === 0 ? shade(base, -0.14) : h === 4 ? shade(base, -0.07) : h === 7 ? "#ffffff" : null;
});
blocks.rug_shaggy = tufts("#f6f5f0");
blocks.rug_shaggy_border = tufts("#dcd8cc");
// Round rugs: a dark outer ring, a light line, the field and a lighter middle.
function roundRug(col) {
  const img = image(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (r > 7) continue;
      const c = r > 5.8 ? shade(col, -0.25) : r > 4.9 ? shade(col, 0.55) : r > 2.2 ? col : shade(col, 0.25);
      px(img, x, y, shade(c, (x + y) % 2 ? 0.04 : -0.03));
    }
  return img;
}
for (const [c, col] of Object.entries(ROUND_RUGS)) blocks[`round_rug_${c}`] = roundRug(col);
// Icons: the rug seen from above, 14 x 10 with a 2 px border, drawn from its own textures (fringe at the ends).
function rugIcon(s) {
  const field = blocks[`rug_${s}`], frame = blocks[`rug_${s}_border`];
  return icon((g) => {
    for (let y = 3; y < 13; y++)
      for (let x = 1; x < 15; x++) {
        const dy = Math.min(y - 3, 12 - y), dx = Math.min(x - 1, 14 - x);
        let c = Math.min(dx, dy) < 2 ? (dy <= dx ? get(frame, x, dy) : get(frame, dx, y)) : get(field, x, y);
        if (s === "checker" && Math.min(dx, dy) >= 2) c = CHECK[((x >> 1) + (y >> 1)) % 2]; // smaller squares read better at icon size
        if (s === "shaggy" && Math.min(dx, dy) === 0 && (x + y) % 2) continue; // a ragged, fluffy edge
        px(g, x, y, c);
      }
    if (s === "persian") for (let y = 3; y < 13; y += 2) { px(g, 0, y, RUG_CREAM); px(g, 15, y, RUG_CREAM); }
  });
}
for (const s of [...Object.keys(RUGS), "persian", "striped", "checker", "shaggy"]) vi(`rug_${s}`, rugIcon(s));
for (const c of Object.keys(ROUND_RUGS)) vi(`round_rug_${c}`, icon((g) => blit(g, blocks[`round_rug_${c}`], 0, 0)));
// Rug floor icons: a floor block seen a little from above, the rug on its top (rows 0-10), the wood side below
// (rows 11-15, the furn_wood_light colours), so they read differently from the flat rugs.
function floorSide(g) {
  rect(g, 0, 11, 16, 5, shade(C.woodLight, -0.12));
  rect(g, 0, 11, 16, 1, shade(C.woodLight, -0.3));
  for (const [x, y] of [[4, 13], [11, 12], [7, 14], [14, 14], [1, 12]]) rect(g, x, y, 2, 1, C.woodLightGrain);
  rect(g, 0, 15, 16, 1, shade(C.woodLight, -0.3));
}
function rugFloorIcon(s) {
  const field = blocks[`rug_${s}`], frame = blocks[`rug_${s}_border`];
  return icon((g) => {
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 16; x++) {
        const dy = Math.min(y, 10 - y), dx = Math.min(x, 15 - x);
        let c = Math.min(dx, dy) < 2 ? (dy <= dx ? get(frame, x, dy) : get(frame, dx, y)) : get(field, x, y);
        if (s === "checker" && Math.min(dx, dy) >= 2) c = CHECK[((x >> 1) + (y >> 1)) % 2];
        px(g, x, y, c);
      }
    floorSide(g);
  });
}
function roundFloorIcon(c) {
  const rug = blocks[`round_rug_${c}`];
  return icon((g) => {
    rect(g, 0, 0, 16, 11, C.woodLight);
    for (const y of [3, 7]) rect(g, 0, y, 16, 1, C.woodLightGrain);
    // the round rug squashed to the 16 x 11 top (seen from a slant it is an oval)
    for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) { const t = get(rug, x, Math.min(15, Math.floor((y + 0.5) * 16 / 11))); if (t[3]) px(g, x, y, t); }
    floorSide(g);
  });
}
for (const s of [...Object.keys(RUGS), "persian", "striped", "checker", "shaggy"]) vi(`rug_floor_${s}`, rugFloorIcon(s));
for (const c of Object.keys(ROUND_RUGS)) vi(`round_rug_floor_${c}`, roundFloorIcon(c));

// ===== Cooper City Town (2026-12-23): build kits. No rand() here. =====
// A kit is a wooden crate tied with a red ribbon (kit_top), a paper label on every side with a picture of
// the building inside (kit_<building>). The icon is the crate seen from the front with a strip of its lid.
export const KIT = { wood: "#c9a063", woodDark: "#8a5f3a", woodLight: "#ddb97c", label: "#f6edd2", ribbon: "#d62828", ribbonLight: "#f25c54" };
const K = KIT;
// Each picture is drawn inside the label, x and y from 3 to 12.
export const KIT_PICTURES = {
  // a brick house: slate roof, yellow door, a window
  house: (g) => {
    for (let i = 0; i < 4; i++) rect(g, 7 - i, 3 + i, 2 + 2 * i, 1, "#4d5361");
    rect(g, 5, 7, 6, 6, "#a5523e"); rect(g, 6, 10, 2, 3, "#f2c14e"); rect(g, 9, 8, 1, 2, "#8fd0ff"); px(g, 10, 4, "#8a4a3a"); px(g, 10, 3, "#8a4a3a");
  },
  // a white shop with a red and white awning and a coffee cup on its sign
  coffee_shop: (g) => {
    rect(g, 6, 4, 4, 2, "#7a4a26"); rect(g, 6, 4, 4, 1, "#4a2c14"); px(g, 10, 4, "#7a4a26"); px(g, 7, 3, "#9aa0a6"); px(g, 8, 2, "#9aa0a6");
    for (let x = 3; x <= 12; x++) rect(g, x, 6, 1, 2, x % 2 ? "#d62828" : "#fbfbf8");
    rect(g, 4, 8, 8, 5, "#dcdad2"); rect(g, 5, 9, 2, 2, "#8fd0ff"); rect(g, 8, 9, 3, 4, "#2b2b31"); px(g, 9, 10, "#8fd0ff");
  },
  // a stone shop with a green awning, an apple and a carrot on its sign
  grocery_store: (g) => {
    rect(g, 5, 4, 2, 2, "#d62828"); px(g, 6, 3, "#2f9e44"); rect(g, 9, 3, 1, 3, "#f08a24"); px(g, 10, 3, "#2f9e44");
    for (let x = 3; x <= 12; x++) rect(g, x, 6, 1, 2, x % 2 ? "#2f9e44" : "#fbfbf8");
    rect(g, 4, 8, 8, 5, "#9a958c"); rect(g, 5, 9, 3, 2, "#8fd0ff"); rect(g, 9, 9, 2, 4, "#9cae8a"); rect(g, 5, 12, 3, 1, "#8f6a3c");
  },
  // the Crop Farm (id "farm"): a red barn with a white door, wheat beside it
  farm: (g) => {
    rect(g, 5, 3, 3, 1, "#4d5361"); rect(g, 4, 4, 5, 1, "#4d5361"); rect(g, 3, 5, 7, 1, "#4d5361");
    rect(g, 3, 6, 7, 7, "#b5332e"); rect(g, 5, 9, 3, 4, "#f4f4f0"); px(g, 6, 10, "#b5332e"); px(g, 6, 12, "#b5332e"); px(g, 6, 7, "#f4f4f0");
    for (const x of [11, 12]) { rect(g, x, 8, 1, 5, "#e2c65a"); px(g, x, 7 + (x % 2), "#f4de8a"); px(g, x, 12, "#5c9e2e"); }
  },
  // the Animal Farm: a pink pig looking out of a red barn, a fence post on each side
  animal_farm: (g) => {
    rect(g, 6, 3, 4, 1, "#4d5361"); rect(g, 5, 4, 6, 1, "#4d5361"); rect(g, 4, 5, 8, 1, "#4d5361");
    rect(g, 4, 6, 8, 7, "#b5332e"); rect(g, 7, 6, 2, 1, "#f4f4f0");
    rect(g, 5, 8, 6, 5, "#f4a6b8"); px(g, 5, 7, "#e07f98"); px(g, 10, 7, "#e07f98"); // the face and its ears
    px(g, 6, 9, "#2b2b31"); px(g, 9, 9, "#2b2b31"); rect(g, 7, 10, 2, 2, "#e07f98"); px(g, 7, 11, "#a84a66"); px(g, 8, 11, "#a84a66"); // eyes, snout
    for (const x of [3, 12]) { rect(g, x, 10, 1, 3, "#8f6a3c"); px(g, x, 9, "#b8935a"); }
  },
  // the Bank: a white temple front (a pointed roof with a gold coin in it, four pillars, steps), a dark door
  bank: (g) => {
    for (let i = 0; i < 3; i++) rect(g, 7 - 2 * i, 3 + i, 2 + 4 * i, 1, "#d9d6cc");
    rect(g, 7, 4, 2, 1, "#f2c14e"); px(g, 7, 3, "#c9962a"); px(g, 8, 3, "#f2c14e"); // the coin
    rect(g, 3, 6, 10, 1, "#bdb8ab");
    rect(g, 4, 7, 8, 4, "#ecebe6");
    for (const x of [4, 6, 9, 11]) rect(g, x, 7, 1, 4, "#ffffff");
    rect(g, 7, 8, 2, 3, "#2b2b31");
    rect(g, 3, 11, 10, 1, "#bdb8ab"); rect(g, 2, 12, 12, 1, "#9a958c");
  },
  // the Police Station: a red brick building with a blue sign and a gold badge on it, a blue light on the roof, a white door
  police_station: (g) => {
    rect(g, 7, 3, 2, 1, "#3d8bff"); px(g, 7, 3, "#9cc8ff"); // the light
    rect(g, 3, 4, 10, 3, "#2f4aa0"); rect(g, 7, 4, 2, 3, "#f2c14e"); px(g, 7, 6, "#c9962a"); px(g, 8, 4, "#ffe08a"); // sign and badge
    rect(g, 3, 7, 10, 6, "#a5523e"); for (const y of [8, 10]) rect(g, 3, y, 10, 1, "#8a4436");
    rect(g, 4, 9, 2, 2, "#8fd0ff"); rect(g, 10, 9, 2, 2, "#8fd0ff"); rect(g, 7, 9, 2, 4, "#f4f4f0"); px(g, 8, 11, "#9a958c");
  },
  fire_station: (g) => {
    rect(g, 3, 4, 10, 2, "#f4f4f0"); rect(g, 4, 4, 1, 2, "#d23a2a"); rect(g, 6, 4, 1, 2, "#d23a2a"); rect(g, 9, 4, 1, 2, "#d23a2a"); rect(g, 11, 4, 1, 2, "#d23a2a"); // the sign board, red letters
    px(g, 12, 3, "#f2c14e"); px(g, 3, 3, "#f2c14e"); // the bell and the light on the roof
    rect(g, 3, 6, 10, 7, "#b3412f"); for (const y of [8, 10]) rect(g, 3, y, 10, 1, "#943526");
    rect(g, 4, 7, 6, 6, "#f4f4f0"); for (const y of [8, 10, 12]) rect(g, 4, y, 6, 1, "#c9c4ba"); // the big bay door
    rect(g, 5, 7, 4, 1, "#8fd0ff"); // its windows
    rect(g, 11, 8, 1, 2, "#8fd0ff"); rect(g, 11, 11, 1, 2, "#d23a2a"); // a window and the side door
  },
  mail_office: (g) => {
    rect(g, 3, 4, 10, 2, "#2f5fb3"); rect(g, 6, 4, 4, 2, "#f4f4f0"); px(g, 7, 4, "#b59a6c"); px(g, 8, 4, "#b59a6c"); // the blue sign with an envelope
    rect(g, 3, 6, 10, 1, "#dcd9d0"); rect(g, 3, 7, 10, 6, "#ecebe6"); // white masonry
    rect(g, 4, 8, 2, 3, "#8fd0ff"); rect(g, 7, 8, 2, 5, "#7d9a72"); px(g, 8, 10, "#c9c4ba"); // a window and the sage door
    rect(g, 10, 9, 2, 3, "#2f5fb3"); px(g, 10, 8, "#2f5fb3"); px(g, 11, 8, "#1f3f7a"); px(g, 10, 12, "#33373d"); px(g, 11, 12, "#33373d"); // the mailbox out front
  },
  gas_station: (g) => {
    rect(g, 3, 4, 10, 1, "#d62828"); rect(g, 3, 5, 10, 1, "#f4f4f0"); // the canopy: red edge, white underneath
    rect(g, 3, 6, 1, 7, "#f4f4f0"); rect(g, 12, 6, 1, 7, "#f4f4f0"); // its pillars
    for (const x of [5, 9]) { rect(g, x, 8, 2, 5, "#d62828"); rect(g, x, 8, 2, 1, "#f4f4f0"); rect(g, x, 9, 2, 1, "#1d2b24"); px(g, x, 9, "#5cff8a"); px(g, x + 2, 10, "#2b2b31"); } // two pumps
    rect(g, 3, 13, 10, 1, "#9c9c94"); px(g, 8, 6, "#fff3c2"); px(g, 7, 6, "#fff3c2"); // the island, the lights
  },
  hotel: (g) => {
    rect(g, 4, 3, 8, 2, "#6a3a8c"); rect(g, 5, 3, 1, 2, "#f2c14e"); rect(g, 7, 3, 1, 2, "#f2c14e"); rect(g, 9, 3, 2, 1, "#f2c14e"); // the purple sign
    rect(g, 3, 5, 10, 8, "#a5523e"); rect(g, 3, 8, 10, 1, "#ecebe6"); // red brick, the white band between the floors
    for (const x of [4, 7, 10]) rect(g, x, 6, 2, 2, "#8fd0ff"); // windows upstairs, lit
    for (const x of [4, 10]) rect(g, x, 9, 2, 2, "#8fd0ff"); rect(g, 7, 9, 2, 4, "#8a5a34"); px(g, 8, 11, "#f2c14e"); // windows and the oak door
    px(g, 6, 10, "#ffe08a"); px(g, 9, 10, "#ffe08a"); // lamps by the door
  },
};
function kitSide(draw) {
  const g = image(16, 16, K.wood);
  for (const y of [5, 10]) rect(g, 0, y, 16, 1, shade(K.wood, -0.12)); // planks
  rect(g, 0, 0, 16, 1, K.woodLight); rect(g, 0, 15, 16, 1, K.woodDark); rect(g, 0, 0, 1, 16, K.woodDark); rect(g, 15, 0, 1, 16, K.woodDark);
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) px(g, x, y, K.woodDark); // nails
  rect(g, 2, 2, 12, 12, shade(K.label, -0.2)); rect(g, 2, 2, 12, 11, K.label); // the paper label
  rect(g, 7, 0, 2, 2, K.ribbon); // the ribbon coming over the edge
  draw(g);
  return g;
}
for (const [n, draw] of Object.entries(KIT_PICTURES)) blocks[`kit_${n}`] = kitSide(draw);
{
  const top = image(16, 16, K.wood);
  for (const x of [5, 10]) rect(top, x, 0, 1, 16, shade(K.wood, -0.12));
  rect(top, 0, 0, 16, 1, K.woodLight); rect(top, 0, 15, 16, 1, K.woodDark); rect(top, 0, 0, 1, 16, K.woodDark); rect(top, 15, 0, 1, 16, K.woodDark);
  rect(top, 7, 0, 2, 16, K.ribbon); rect(top, 0, 7, 16, 2, K.ribbon); // ribbon both ways
  rect(top, 5, 5, 6, 6, K.ribbon); rect(top, 6, 6, 4, 4, K.ribbonLight); rect(top, 7, 7, 2, 2, K.ribbon); // the bow
  blocks.kit_top = top;
  const crate = image(16, 16, K.wood);
  for (const y of [5, 10]) rect(crate, 0, y, 16, 1, shade(K.wood, -0.12));
  rect(crate, 0, 0, 16, 1, K.woodDark); rect(crate, 0, 15, 16, 1, K.woodDark); rect(crate, 0, 0, 1, 16, K.woodDark); rect(crate, 15, 0, 1, 16, K.woodDark);
  blocks.kit_crate = crate;
}
for (const n of Object.keys(KIT_PICTURES)) vi(`kit_${n}`, icon((g) => {
  // the lid seen at a slant (rows 0-2), then the front of the crate
  rect(g, 1, 0, 14, 3, K.woodLight); rect(g, 1, 2, 14, 1, shade(K.wood, -0.12)); rect(g, 7, 0, 2, 3, K.ribbon); rect(g, 5, 0, 6, 1, K.ribbonLight);
  const side = blocks[`kit_${n}`];
  for (let y = 3; y < 16; y++) for (let x = 0; x < 16; x++) px(g, x, y, get(side, x, y === 15 ? 15 : y - 2));
}));

// The Wrecking Ball (Cooper City Town, 2026-12-25; src/wrecker.ts): a little yellow crane (cab on tracks, slanted
// boom), a chain and a dark iron ball. No rand() here.
export const WRECKER = { arm: "#f2b233", armDark: "#b87a14", armLight: "#ffd76a", glass: "#8fd0ff", track: "#33373d", chain: "#b4bac2", chainDark: "#646b74", ball: "#474d57", ballDark: "#2a2e35", ballLight: "#737b87", shine: "#c4ccd6" };
vi("wrecking_ball", icon((g) => {
  const W = WRECKER;
  // the boom, from the cab up to its tip at the top right
  for (let i = 0; i <= 8; i++) { px(g, 3 + i, 9 - i, W.arm); px(g, 4 + i, 9 - i, W.armDark); px(g, 2 + i, 9 - i, W.armLight); }
  rect(g, 11, 1, 3, 1, W.arm); px(g, 13, 1, W.armDark);
  // the cab on its tracks
  rect(g, 0, 10, 6, 4, W.arm); rect(g, 0, 10, 6, 1, W.armLight); rect(g, 0, 13, 6, 1, W.armDark); rect(g, 1, 11, 2, 2, W.glass);
  rect(g, 0, 14, 7, 2, W.track); for (const x of [1, 3, 5]) px(g, x, 15, W.chainDark);
  // the chain, link by link
  for (let y = 2; y <= 7; y++) { px(g, 11, y, y % 2 ? W.chainDark : W.chain); px(g, 12, y, y % 2 ? W.chain : W.chainDark); }
  // the ball: 8 px across, light from the top left, a dark crescent at the bottom right
  const spans = [[10, 4], [9, 6], [8, 8], [8, 8], [8, 8], [8, 8], [9, 6], [10, 4]];
  spans.forEach(([x, w], i) => rect(g, x, 8 + i, w, 1, W.ball));
  spans.forEach(([x, w], i) => { const dark = [1, 1, 1, 1, 2, 3, 4, 4][i]; rect(g, x + w - dark, 8 + i, dark, 1, W.ballDark); });
  rect(g, 10, 9, 2, 1, W.ballLight); rect(g, 9, 10, 1, 2, W.ballLight); px(g, 10, 10, W.shine);
}));

// ===== Outdoor lights (Cooper City Building, 2026-12-28): no rand() here. =====
// Block textures: lantern glass lit (warm, brightest in the middle) and dark (smoky glass with a dim bulb).
// The lens of the flood light and the path light's glow use furn_bulb_on / furn_bulb_off.
export const OUTDOOR = { glowEdge: "#ffc65a", glow: "#ffe08a", glowCore: "#fff6d2", glassOff: "#4b535c", glassOffLight: "#65707b", bulbOff: "#8d8a80" };
{
  const O = OUTDOOR;
  const lit = image(16, 16, O.glowEdge), dark = image(16, 16, O.glassOff);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    // Faces show small windows of this texture (world-aligned UVs), so keep it even: bands that repeat every 4 px.
    const d = Math.abs((x % 4) - 1.5) + Math.abs((y % 4) - 1.5);
    px(lit, x, y, d < 1.5 ? O.glowCore : d < 2.5 ? O.glow : O.glowEdge);
    if ((x + y) % 5 === 0) px(dark, x, y, O.glassOffLight);
    else if (d < 1.5) px(dark, x, y, shade(O.glassOff, 0.05));
  }
  blocks.lantern_on = lit;
  blocks.lantern_off = dark;
}
const OUT_METALS = { black: VARIANTS.metals.black, brass: C.brass };
function outdoorIcon2(kind, m) {
  return icon((g) => {
    const d = shade(m, -0.25), l = shade(m, 0.2), O = OUTDOOR;
    const glass = (x, y, w, h) => { rect(g, x, y, w, h, O.glow); rect(g, x + 1, y + 1, w - 2, h - 2, O.glowCore); };
    if (kind === "porch_lantern") {
      rect(g, 12, 2, 3, 12, d); rect(g, 10, 4, 2, 1, m); rect(g, 10, 12, 2, 1, m); // wall plate and arms
      rect(g, 2, 2, 10, 2, m); rect(g, 4, 1, 6, 1, m); rect(g, 6, 0, 2, 1, l); // roof
      rect(g, 3, 4, 8, 8, m); glass(4, 4, 6, 8); rect(g, 6, 4, 2, 8, shade(O.glow, -0.05)); // glass with a bar
      rect(g, 2, 12, 10, 2, m); rect(g, 5, 14, 4, 1, d);
    } else if (kind === "lamp_post") {
      rect(g, 5, 0, 6, 1, m); rect(g, 4, 1, 8, 1, m); glass(5, 2, 6, 4); rect(g, 4, 6, 8, 1, m); // lantern
      rect(g, 7, 7, 2, 7, m); rect(g, 6, 7, 4, 1, d); rect(g, 7, 7, 1, 7, l); // pole
      rect(g, 5, 14, 6, 2, m); rect(g, 5, 14, 6, 1, l);
    } else if (kind === "path_light") {
      rect(g, 3, 2, 10, 2, m); rect(g, 4, 1, 8, 1, l); glass(4, 4, 8, 4); // cap and glow
      rect(g, 5, 8, 6, 6, m); rect(g, 5, 8, 1, 6, l); rect(g, 4, 14, 8, 2, d);
    } else if (kind === "porch_ceiling_light") {
      rect(g, 1, 2, 14, 2, m); rect(g, 1, 2, 14, 1, l); glass(2, 4, 12, 7); rect(g, 2, 7, 12, 1, m); rect(g, 6, 11, 4, 2, m);
    } else {
      rect(g, 6, 2, 4, 5, d); rect(g, 7, 7, 2, 2, m); rect(g, 1, 9, 14, 1, m); // wall plate, arm, bar
      for (const x of [0, 9]) { rect(g, x, 10, 7, 5, m); rect(g, x + 1, 11, 5, 3, O.glowCore); rect(g, x, 10, 7, 1, l); }
    }
  });
}
for (const [m, col] of Object.entries(OUT_METALS)) {
  vi(`porch_lantern_${m}`, outdoorIcon2("porch_lantern", col));
  vi(`path_light_${m}`, outdoorIcon2("path_light", col));
  vi(`porch_ceiling_light_${m}`, outdoorIcon2("porch_ceiling_light", col));
}
vi("lamp_post_black", outdoorIcon2("lamp_post", OUT_METALS.black));
vi("flood_light_black", outdoorIcon2("flood_light", OUT_METALS.black));
// Street furniture of the civic build kits (Cooper City Town, 2026-12-28). No rand() here.
// The mailbox (mailbox.geo.json): its blue body is furn_mailbox_blue, the label on its front furn_mailbox_label.
export const STREET = { mailBlue: "#2f5fb3", mailDark: "#1f3f7a", label: "#f4f4f0", envelope: "#e9d9a8", envelopeLine: "#b59a6c", pumpRed: "#d62828", pumpDark: "#9e1b1b", screen: "#1d2b24", digits: "#5cff8a" };
blocks.mailbox_blue = pattern(STREET.mailBlue, (x, y) => (y % 8 === 7 ? shade(STREET.mailBlue, -0.08) : null));
{
  const g = image(16, 16, STREET.label);
  rect(g, 0, 0, 16, 1, STREET.mailDark); rect(g, 0, 15, 16, 1, STREET.mailDark);
  rect(g, 3, 4, 10, 8, STREET.envelope); for (let i = 0; i < 5; i++) { px(g, 3 + i, 4 + i, STREET.envelopeLine); px(g, 12 - i, 4 + i, STREET.envelopeLine); }
  rect(g, 3, 11, 10, 1, STREET.envelopeLine);
  blocks.mailbox_label = g;
}
vi("mailbox", icon((g) => {
  const S = STREET;
  rect(g, 3, 3, 10, 10, S.mailBlue); rect(g, 4, 2, 8, 1, S.mailBlue); rect(g, 6, 1, 4, 1, S.mailBlue); rect(g, 12, 3, 1, 10, S.mailDark);
  rect(g, 5, 5, 6, 1, "#646b74"); rect(g, 5, 8, 6, 3, S.label); px(g, 6, 9, S.envelopeLine); px(g, 9, 9, S.envelopeLine);
  for (const x of [4, 11]) rect(g, x, 13, 1, 2, "#33373d");
}));
// The fuel pump (fuel_pump.geo.json): red body furn_fuel_pump_red, its display furn_fuel_pump_screen (green digits).
blocks.fuel_pump_red = pattern(STREET.pumpRed, (x, y) => (x === 0 || x === 15 ? STREET.pumpDark : null));
{
  const g = image(16, 16, STREET.screen);
  rect(g, 0, 0, 16, 1, "#9aa0a6"); rect(g, 0, 15, 16, 1, "#9aa0a6"); rect(g, 0, 0, 1, 16, "#9aa0a6"); rect(g, 15, 0, 1, 16, "#9aa0a6");
  // two rows of digits: "88.8" and "1.5"
  for (const [x0, y0] of [[2, 3], [6, 3], [12, 3], [6, 9], [11, 9]]) { rect(g, x0, y0, 3, 1, STREET.digits); rect(g, x0, y0 + 2, 3, 1, STREET.digits); rect(g, x0, y0 + 4, 3, 1, STREET.digits); rect(g, x0, y0, 1, 5, STREET.digits); rect(g, x0 + 2, y0, 1, 5, STREET.digits); }
  px(g, 10, 7, STREET.digits); px(g, 9, 13, STREET.digits);
  blocks.fuel_pump_screen = g;
}
vi("fuel_pump", icon((g) => {
  const S = STREET;
  rect(g, 4, 1, 8, 2, S.label); rect(g, 5, 3, 6, 11, S.pumpRed); rect(g, 10, 3, 1, 11, S.pumpDark); rect(g, 5, 8, 6, 1, S.label);
  rect(g, 6, 4, 4, 3, S.screen); rect(g, 7, 5, 2, 1, S.digits);
  rect(g, 4, 14, 8, 2, "#33373d");
  rect(g, 11, 5, 2, 2, "#2b2b31"); rect(g, 12, 7, 1, 6, "#2b2b31"); px(g, 11, 12, "#2b2b31");
}));

// ===== Streets (Cooper City Town, 2027-01-01): roads, sidewalks, the street lamp, signs and the traffic light =====
// Own random numbers (seeded per texture), so the textures above never change when these do.
// Top textures are drawn as seen from above with NORTH UP and EAST RIGHT. If the markings are on the wrong sides in
// game, the up face lies another way round: change STREET_TOP (0 as drawn, 1 mirror east-west, 2 mirror north-south,
// 3 turn a half turn). The script's states (furn:road_n/e/s/w, src/streets.ts) stay the same.
export const ROADS = {
  asphalt: "#55585d", asphaltDark: "#4a4d52", asphaltLight: "#63666b", asphaltFleck: "#72757a",
  line: "#ecebe4", lineWorn: "#d6d5cf", yellow: "#f2c230", yellowWorn: "#d9ad2a",
  walk: "#cdcac2", walkDark: "#c1beb6", walkLight: "#d9d6cf", joint: "#aaa79f", kerbTop: "#e9e7e1", kerbEdge: "#9a978f",
  pole: "#8f969c", poleDark: "#6d747a", poleLight: "#b3b9be",
  lampPole: "#5f676f", lampHead: "#4b5259", lensOn: "#fff1b0", lensCore: "#ffffff", lensOff: "#bdbdb5",
  stop: "#d42a2a", stopDark: "#b11f1f", white: "#ffffff", black: "#1d1d21", signBack: "#a7adb2",
  green: "#2f7d4b", greenDark: "#25653c",
  signal: "#e8b923", signalDark: "#c99d17", visor: "#26282c",
  redOn: "#ff4a3d", redOff: "#5a2522", yellowOn: "#ffd23a", yellowOff: "#5a4a1c", greenOn: "#3fe07a", greenOff: "#1f4a2c",
};
// The street-name sign's names, one per furn:name state (tap to go to the next). Keep equal to STREET_NAMES in src/streets.ts.
export const STREET_NAMES = ["MAIN ST", "OAK AVE", "ELM ST", "PARK RD", "MAPLE LN", "PINE ST", "LAKE DR", "COOPER ST"];
const STREET_TOP = 0;
// Which sides of a top texture are which: n e s w, 1 = joined. Order of the bits in the names (road_1010 = n and s).
const STREET_SIDES = ["n", "e", "s", "w"];
const streetCombos = () => Array.from({ length: 16 }, (_, i) => Object.fromEntries(STREET_SIDES.map((s, k) => [s, (i >> (3 - k)) & 1])));
const comboBits = (c) => STREET_SIDES.map((s) => c[s]).join("");
{
  const S = ROADS;
  let sd = 1;
  const rnd = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const speckled = (base, specks, s, w = 16, h = 16) => {
    sd = s;
    const img = image(w, h, base);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = rnd();
      let acc = 0;
      for (const [col, p] of specks) if (r < (acc += p)) { px(img, x, y, col); break; }
    }
    return img;
  };
  const asphalt = () => speckled(S.asphalt, [[S.asphaltDark, 0.22], [S.asphaltLight, 0.14], [S.asphaltFleck, 0.03]], 101);
  const walk = (s) => speckled(S.walk, [[S.walkDark, 0.16], [S.walkLight, 0.12]], s);
  const wear = (img, x, y, c, worn) => px(img, x, y, rnd() < 0.12 ? worn : c);
  // Lay a top texture the way the game shows it (STREET_TOP).
  const top = (img) => {
    if (STREET_TOP === 0) return img;
    const out = image(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const [sx, sy] = STREET_TOP === 1 ? [15 - x, y] : STREET_TOP === 2 ? [x, 15 - y] : [15 - x, 15 - y];
      px(out, x, y, get(img, sx, sy));
    }
    return out;
  };
  // Road: a white edge line on every side WITHOUT road next to it.
  const road = (c) => {
    const img = asphalt();
    sd = 5;
    for (let i = 0; i < 16; i++) for (const d of [1, 2]) {
      if (!c.n) wear(img, i, d, S.line, S.lineWorn);
      if (!c.s) wear(img, i, 15 - d, S.line, S.lineWorn);
      if (!c.w) wear(img, d, i, S.line, S.lineWorn);
      if (!c.e) wear(img, 15 - d, i, S.line, S.lineWorn);
    }
    return img;
  };
  // Centre line: yellow dashes that follow the centre line blocks beside it. Alone: a short dash; an end: a dash up to
  // the middle; straight: a dash; a corner: a curve; a T: the through line runs on; a crossroads: the box stays clear.
  const centre = (c) => {
    const img = asphalt();
    sd = 9;
    const k = STREET_SIDES.filter((s) => c[s]).length;
    const Y = (x, y) => wear(img, x, y, S.yellow, S.yellowWorn);
    const vert = (y0, y1) => { for (let y = y0; y <= y1; y++) { Y(7, y); Y(8, y); } };
    const horz = (x0, x1) => { for (let x = x0; x <= x1; x++) { Y(x, 7); Y(x, 8); } };
    if (k === 0) vert(5, 10);
    else if (k === 3) { if (c.n && c.s) vert(3, 12); else horz(3, 12); }
    else if (k === 1) { if (c.n) vert(3, 9); if (c.s) vert(6, 12); if (c.w) horz(3, 9); if (c.e) horz(6, 12); }
    else if (k === 2 && c.n && c.s) vert(3, 12);
    else if (k === 2 && c.e && c.w) horz(3, 12);
    else if (k === 2) {
      const cx = c.e ? 16 : 0, cy = c.s ? 16 : 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const along = Math.atan2(Math.abs(y + 0.5 - cy), Math.abs(x + 0.5 - cx)) * 8;
        if (d >= 7 && d <= 9 && along >= 1.5 && along <= Math.PI * 4 - 1.5) Y(x, y);
      }
    }
    return img;
  };
  // Crosswalk: white bars in the walking direction.
  const crosswalk = (ns) => {
    const img = asphalt();
    sd = 13;
    for (let a = 0; a < 16; a++) for (const b of [2, 3, 4, 5, 10, 11, 12, 13]) if (ns) wear(img, b, a, S.line, S.lineWorn); else wear(img, a, b, S.line, S.lineWorn);
    return img;
  };
  // Sidewalk: a concrete slab (joints on its north and west edges, so a sidewalk shows a grid) and a kerb on every side
  // WITH road next to it.
  const sidewalk = (c) => {
    const img = walk(202);
    for (let i = 0; i < 16; i++) { px(img, i, 0, S.joint); px(img, 0, i, S.joint); }
    for (const s of STREET_SIDES) if (c[s]) for (let i = 0; i < 16; i++) for (const [d, col] of [[0, S.kerbEdge], [1, S.kerbTop], [2, S.kerbTop], [3, S.joint]]) {
      const [x, y] = s === "n" ? [i, d] : s === "s" ? [i, 15 - d] : s === "w" ? [d, i] : [15 - d, i];
      px(img, x, y, col);
    }
    return img;
  };
  blocks.asphalt = asphalt();
  blocks.sidewalk_side = walk(203);
  for (const c of streetCombos()) {
    const bits = comboBits(c);
    blocks[`road_${bits}`] = top(road(c));
    blocks[`road_centre_${bits}`] = top(centre(c));
    blocks[`sidewalk_${bits}`] = top(sidewalk(c));
  }
  blocks.crosswalk_ns = top(crosswalk(true));
  blocks.crosswalk_ew = top(crosswalk(false));

  // Sign faces: two texels per block pixel so the letters read (the models keep 16-unit UVs, the game scales).
  const FONT = {
    A: "010101111101101", C: "011100100100011", D: "110101101101110", E: "111100110100111", I: "111010010010111",
    K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
    P: "110101110100100", R: "110101110101101", S: "011100010001110", T: "111010010010010", V: "101101101101010",
    0: "111101101101111", 2: "110001010100111", " ": "000000000000000",
  };
  const width = (s, k = 1) => s.length * 4 * k - k;
  const text = (img, s, x, y, c, k = 1) => {
    for (const ch of s) {
      const g = FONT[ch];
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === "1") rect(img, x + i * k, y + j * k, k, k, c);
      x += 4 * k;
    }
  };
  const oct = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.7071);
  const GLYPHS = { S: ["0111", "1000", "1000", "0110", "0001", "0001", "1110"], T: ["1111", "0110", "0110", "0110", "0110", "0110", "0110"], O: ["0110", "1001", "1001", "1001", "1001", "1001", "0110"], P: ["1110", "1001", "1001", "1110", "1000", "1000", "1000"] };
  const stop = image(32, 32, S.stopDark);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const o = oct(x + 0.5 - 16, y + 0.5 - 16);
    px(stop, x, y, o <= 11.6 ? S.stop : o <= 13.4 ? S.white : S.stopDark);
  }
  let gx = 7;
  for (const ch of "STOP") { GLYPHS[ch].forEach((row, j) => [...row].forEach((b, i) => b === "1" && px(stop, gx + i, 13 + j, S.white))); gx += 5; }
  blocks.stop_sign = stop;
  // Speed limit: the plate is 12 x 15 px = texels 4..28 x 2..32 (uv [2, 1] size [12, 15]).
  const speed = image(32, 32, S.white);
  for (let i = 4; i < 28; i++) { px(speed, i, 3, S.black); px(speed, i, 30, S.black); }
  for (let j = 3; j <= 30; j++) { px(speed, 5, j, S.black); px(speed, 26, j, S.black); }
  text(speed, "SPEED", 16 - (width("SPEED") >> 1), 6, S.black);
  text(speed, "LIMIT", 16 - (width("LIMIT") >> 1), 13, S.black);
  text(speed, "20", 16 - (width("20", 2) >> 1), 19, S.black, 2);
  blocks.speed_limit_sign = speed;
  // Street name blades: 40 x 8 texels (a 20 x 4 px blade) in a 64 x 16 texture (uv [0, 0] size [10, 8]).
  STREET_NAMES.forEach((name, i) => {
    const img = image(64, 16, S.greenDark);
    rect(img, 0, 0, 40, 8, S.white);
    rect(img, 1, 1, 38, 6, S.green);
    text(img, name, 20 - (width(name) >> 1), 2, S.white);
    // rows 2..6 hold the 5-tall letters; keep them inside the border
    blocks[`street_name_${i}`] = img;
  });
  const solidish = (base) => { const img = image(16, 16, base); for (let x = 0; x < 16; x++) if (x % 4 === 0) rect(img, x, 0, 1, 16, shade(base, 0.08)); return img; };
  blocks.street_pole = solidish(S.pole);
  blocks.street_lamp_metal = solidish(S.lampPole);
  blocks.street_lamp_head = solidish(S.lampHead);
  blocks.sign_back = solidish(S.signBack);
  blocks.stop_sign_edge = image(16, 16, S.stopDark);
  blocks.street_name_edge = image(16, 16, S.greenDark);
  blocks.signal_body = solidish(S.signal);
  blocks.signal_visor = image(16, 16, S.visor);
  const lens = (on) => { const img = image(16, 16, on ? S.lensOn : S.lensOff); if (on) rect(img, 4, 4, 8, 8, S.lensCore); return img; };
  blocks.street_lamp_on = lens(true);
  blocks.street_lamp_off = lens(false);
  // Signal lamps: a round light in a dark face, 16 x 16 on a 4 x 4 px face.
  for (const [name, on, off] of [["red", S.redOn, S.redOff], ["yellow", S.yellowOn, S.yellowOff], ["green", S.greenOn, S.greenOff]])
    for (const lit of [true, false]) {
      const img = image(16, 16, S.visor);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x + 0.5 - 8, y + 0.5 - 8) <= 7.4) px(img, x, y, lit ? on : off);
      if (lit) { rect(img, 4, 4, 3, 2, shade(on, 0.6)); rect(img, 4, 6, 2, 1, shade(on, 0.4)); }
      blocks[`signal_${name}_${lit ? "on" : "off"}`] = img;
    }

  // Icons. Road pieces: like the rug floor icons, the top with a strip of the side under it.
  const flatIcon = (t, side = t) => icon((g) => {
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) px(g, x, y, get(t, x, Math.round((y * 15) / 11)));
    for (let y = 12; y < 16; y++) for (let x = 0; x < 16; x++) px(g, x, y, shade(get(side, x, y), -0.3));
  });
  vi("asphalt", flatIcon(asphalt()));
  vi("road", flatIcon(road({ n: 1, s: 1, e: 0, w: 0 }), asphalt()));
  vi("road_centre_line", flatIcon(centre({ n: 1, s: 1 }), asphalt()));
  vi("crosswalk", flatIcon(crosswalk(true), asphalt()));
  vi("sidewalk", flatIcon(sidewalk({ s: 1 }), walk(203)));
  vi("street_lamp", icon((g) => {
    rect(g, 7, 3, 2, 12, S.lampPole); rect(g, 7, 3, 1, 12, shade(S.lampPole, 0.2)); rect(g, 5, 14, 6, 2, shade(S.lampPole, -0.1));
    rect(g, 2, 2, 6, 1, S.lampPole); rect(g, 1, 1, 4, 2, S.lampHead); rect(g, 1, 3, 4, 1, S.lensOn); px(g, 2, 3, S.lensCore);
  }));
  vi("stop_sign", icon((g) => {
    rect(g, 7, 10, 2, 6, S.pole);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 16; x++) { const o = oct(x + 0.5 - 8, y + 0.5 - 5.5); if (o <= 5.6) px(g, x, y, o <= 4.6 ? S.stop : S.white); }
    rect(g, 4, 5, 8, 1, S.white);
  }));
  vi("speed_limit_sign", icon((g) => {
    rect(g, 7, 12, 2, 4, S.pole); rect(g, 3, 0, 10, 12, S.black); rect(g, 4, 1, 8, 10, S.white);
    rect(g, 5, 2, 6, 1, S.black); rect(g, 5, 4, 6, 1, S.black); text(g, "20", 5, 6, S.black);
  }));
  vi("street_name_sign", icon((g) => {
    rect(g, 7, 6, 2, 10, S.pole); rect(g, 0, 2, 16, 5, S.white); rect(g, 1, 3, 14, 3, S.green);
    rect(g, 2, 4, 3, 1, S.white); rect(g, 6, 4, 2, 1, S.white); rect(g, 9, 4, 5, 1, S.white);
  }));
  vi("traffic_light", icon((g) => {
    rect(g, 7, 13, 2, 3, S.pole); rect(g, 4, 0, 8, 13, S.signal); rect(g, 4, 0, 1, 13, shade(S.signal, 0.2)); rect(g, 11, 0, 1, 13, S.signalDark);
    rect(g, 6, 1, 4, 3, S.redOff); rect(g, 6, 5, 4, 3, S.yellowOff); rect(g, 6, 9, 4, 3, S.greenOn);
    for (const y of [1, 5, 9]) { px(g, 6, y, S.signal); px(g, 9, y, S.signal); }
  }));
}

function writePng(path, img) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, encodePng(img));
}
for (const [n, img] of Object.entries(blocks)) writePng(join(RP, "textures", "blocks", `${n}.png`), img);
// Icons go to the Cooper City add-on that owns them (art/route.mjs): Core, or a room after the split.
for (const [n, img] of Object.entries(icons)) writePng(rpPath(`textures/items/${n}.png`), img);
writePng(join(RP, "textures", "entity", "seat.png"), image(16, 16));
// The build kit placement map (src/kitplacer.ts, particles/kit_grid.json): white, tinted by the script. Left half: a
// tile, see-through with a solid frame; right half: plain (outline bars, yard dots).
const KIT_GRID_FILL = 150; // how solid a tile is inside its frame, 0 to 255
const kitGrid = image(32, 16, [255, 255, 255, 255]);
rect(kitGrid, 1, 1, 14, 14, [255, 255, 255, KIT_GRID_FILL]);
writePng(join(RP, "textures", "particle", "kit_grid.png"), kitGrid);
// Cooper City Food has items only (no blocks to move), so its icons (art/food-icons.mjs) go straight to its pack.
const food = foodIcons({ image, px, shade });
for (const [n, img] of Object.entries(food)) writePng(join(ROOT, "..", "Cooper-City-Food", "packs", "RP", "textures", "items", `${n}.png`), img);

// Pack icon: the dollhouse with every room (art/pack-icons.mjs).
const pi = corePackIcon();
writePng(join(BP, "pack_icon.png"), pi);
writePng(join(RP, "pack_icon.png"), pi);
// Room add-ons get their own picture in the same frame.
const ROOM_ICONS = { "Cooper-City-Kitchen": kitchenPackIcon, "Cooper-City-Living-Room": livingRoomPackIcon, "Cooper-City-Bathroom": bathroomPackIcon, "Cooper-City-Bedroom": bedroomPackIcon, "Cooper-City-Game-Room": gameRoomPackIcon, "Cooper-City-Building": buildingPackIcon, "Cooper-City-Christmas": christmasPackIcon, "Cooper-City-Life": lifePackIcon, "Cooper-City-Cars": carsPackIcon, "Cooper-City-Town": townPackIcon, "Cooper-City-Food": foodPackIcon };
for (const [room, draw] of Object.entries(ROOM_ICONS)) {
  const icon = draw();
  for (const pack of ["BP", "RP"]) writePng(join(ROOT, "..", room, "packs", pack, "pack_icon.png"), icon);
}

// Preview: icons on top, then materials and screens.
function preview() {
  const scale = 4, cell = 16 * scale + 8;
  const iconList = [...Object.values(icons), ...Object.values(food)];
  const blockList = Object.values(blocks);
  const perRow = 10;
  const rows = 1 + Math.ceil(iconList.length / perRow) + Math.ceil(blockList.length / perRow);
  const img = image(perRow * cell + 8, rows * cell + 8, "#2b2d33");
  let row = 0;
  iconList.forEach((t, i) => {
    const x = 8 + (i % perRow) * cell, y = 8 + (row + Math.floor(i / perRow)) * cell;
    rect(img, x - 2, y - 2, 16 * scale + 4, 16 * scale + 4, "#3b3e46");
    blit(img, t, x, y, scale);
  });
  row += Math.ceil(iconList.length / perRow) + 0;
  rect(img, 0, 8 + row * cell - 6, img.w, 2, "#555a66");
  blockList.forEach((t, i) => {
    const x = 8 + (i % perRow) * cell, y = 8 + (row + Math.floor(i / perRow)) * cell;
    // big TV screens: shrink to fit one tile
    const k = Math.max(1, Math.ceil(Math.max(t.w, t.h) / 16));
    const small = k === 1 ? t : image(Math.ceil(t.w / k), Math.ceil(t.h / k));
    if (k > 1) for (let yy = 0; yy < small.h; yy++) for (let xx = 0; xx < small.w; xx++) px(small, xx, yy, get(t, xx * k, yy * k));
    blit(img, small, x, y, scale);
  });
  return img;
}
writePng(join(ROOT, "furniture_preview.png"), preview());
console.log(`Wrote ${Object.keys(blocks).length} block textures, ${Object.keys(icons).length + Object.keys(food).length} icons, pack icons, preview`);

// ---------- PNG encoder ----------
function encodePng({ w, h, data }) {
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, body) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, "ascii"), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(tb));
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    Buffer.from(data.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
