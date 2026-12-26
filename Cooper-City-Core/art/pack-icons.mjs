// Pack icons of the Cooper City add-ons, drawn on a 64x64 grid and written at 128x128.
// Every one shares frame(): a warm wood border with a little gold roof badge, so the
// add-ons read as one family in the pack list. Used by make-textures.mjs.
// Core (2026-12-22, picked by the kids): a dollhouse, front open, one room per add-on
// (kitchen, bathroom, living room, bedroom, game room in the attic, brick chimney for Building).
// Kitchen (2026-12-22, picked by the kids): the big frying pan. Living Room: movie night. Bathroom: bubble bath. Bedroom: bunk beds. Game Room: arcade corner. Building: a house being built. Town: a little street.
// Life (2026-12-23): townspeople in front of a shop, a Cooper Coin in the sky.
// Christmas: Christmas Eve by the fireplace. Food (2026-12-26): the coffee shop counter with a grocery bag.

const hex = (c) => { if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]; };
const shade = (c, f) => { const [r, g, b] = hex(c); const k = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return [k(r), k(g), k(b), 255]; };
const mix = (a, b, t) => { a = hex(a); b = hex(b); return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).concat(255); };
const img = () => ({ w: 64, h: 64, d: Array.from({ length: 64 * 64 }, () => [0, 0, 0, 0]) });
const px = (g, x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < 64 && y < 64) g.d[y * 64 + x] = hex(c); };
const rect = (g, x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, c); };
const disc = (g, cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) px(g, cx + x, cy + y, c); };
// 64x64 grid -> the 128x128 { w, h, data } image make-textures.mjs writes.
const toImage = (g) => {
  const data = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) data.set(g.d[(y >> 1) * 64 + (x >> 1)], (y * 128 + x) * 4);
  return { w: 128, h: 128, data };
};

// shared Cooper City frame: warm wood border + a little gold roof badge top-left
const FRAME = "#7a4f2c", FRAME_L = "#a06c40", FRAME_D = "#553519", GOLD = "#f2c14e", GOLD_D = "#c8902a";
function frame(g) {
  rect(g, 0, 0, 64, 3, FRAME); rect(g, 0, 61, 64, 3, FRAME); rect(g, 0, 0, 3, 64, FRAME); rect(g, 61, 0, 3, 64, FRAME);
  rect(g, 0, 0, 64, 1, FRAME_L); rect(g, 0, 0, 1, 64, FRAME_L); rect(g, 0, 63, 64, 1, FRAME_D); rect(g, 63, 0, 1, 64, FRAME_D);
  rect(g, 3, 3, 58, 1, FRAME_D); rect(g, 3, 3, 1, 58, FRAME_D);
  // badge: a roof with a door, on a round gold plate
  disc(g, 7, 7, 6, GOLD_D); disc(g, 7, 7, 5, GOLD);
  for (let i = 0; i < 5; i++) rect(g, 7 - i, 4 + i, i * 2 + 1, 1, "#b5332e");
  rect(g, 4, 8, 7, 3, "#fff4dc"); rect(g, 6, 9, 2, 2, "#7a4f2c");
}
function smoke(g, pts) { for (const [x, y, r] of pts) { disc(g, x, y, r, "#c9ccd2"); disc(g, x - 1, y - 1, Math.max(0, r - 1), "#e6e8ec"); } }

// B: the dollhouse, front open, one room per add-on
export function corePackIcon() {
  const g = img();
  for (let y = 0; y < 64; y++) rect(g, 0, y, 64, 1, mix("#7fc8ff", "#cdeeff", y / 64));
  disc(g, 50, 11, 4, "#ffe04a");
  rect(g, 0, 56, 64, 8, "#4caf3c"); rect(g, 0, 56, 64, 1, "#5fc24e");
  const x0 = 10, w = 44, y0 = 22, h = 34;
  // roof with attic (game room)
  const rise = 16;
  for (let i = 0; i <= rise; i++) { const half = Math.round((w / 2 + 4) * (i / rise)); rect(g, 32 - half, y0 - rise + i, half * 2, 1, i % 3 === 0 ? "#7a2c20" : "#9a3d2e"); }
  rect(g, 25, 12, 14, 9, "#2b2350"); // attic: game room, dark with neon
  rect(g, 27, 14, 5, 5, "#7a3fb8"); rect(g, 28, 15, 3, 2, "#38d8ff"); rect(g, 34, 17, 4, 2, "#1d1d23"); px(g, 35, 17, "#ff4f9a"); px(g, 37, 17, "#38d8ff");
  // walls
  rect(g, x0, y0, w, h, "#7a4f2c");
  const rooms = [
    [x0 + 2, y0 + 2, 19, 14, "#f2e6c8"], // kitchen
    [x0 + 23, y0 + 2, 19, 14, "#cfe8f2"], // bathroom
    [x0 + 2, y0 + 18, 19, 14, "#f0d8c8"], // living
    [x0 + 23, y0 + 18, 19, 14, "#e2d6f0"], // bedroom
  ];
  for (const [x, y, rw, rh, c] of rooms) { rect(g, x, y, rw, rh, c); rect(g, x, y + rh - 2, rw, 2, "#b58a57"); }
  // kitchen: counter, stove with pan, fridge
  let [kx, ky] = rooms[0];
  rect(g, kx + 1, ky + 4, 5, 8, "#e8e6df"); rect(g, kx + 1, ky + 7, 5, 1, "#c8c6bf"); px(g, kx + 5, ky + 5, "#8b9095");
  rect(g, kx + 7, ky + 8, 10, 4, "#8b9095"); rect(g, kx + 7, ky + 7, 10, 1, "#eef0f2");
  rect(g, kx + 9, ky + 6, 5, 1, "#2b2b31"); px(g, kx + 14, ky + 6, "#2b2b31"); px(g, kx + 15, ky + 6, "#2b2b31"); px(g, kx + 10, ky + 5, "#ffffff"); px(g, kx + 12, ky + 5, "#ffffff"); px(g, kx + 10, ky + 5, "#ffffff");
  px(g, kx + 10, ky + 5, "#f4d03f"); px(g, kx + 12, ky + 5, "#f4d03f");
  px(g, kx + 11, ky + 3, "#c9ccd2"); px(g, kx + 12, ky + 2, "#c9ccd2");
  // bathroom: tub with bubbles, shower drops
  let [bx, by] = rooms[1];
  rect(g, bx + 3, by + 7, 13, 5, "#f8f8f6"); rect(g, bx + 4, by + 7, 11, 1, "#3d8fe0");
  for (const [dx, dy] of [[5, 6], [7, 5], [9, 6], [12, 5], [8, 4]]) px(g, bx + dx, by + dy, "#ffffff");
  rect(g, bx + 13, by + 1, 3, 1, "#c3c7cc"); px(g, bx + 14, by + 3, "#6fb4f5"); px(g, bx + 13, by + 4, "#6fb4f5");
  rect(g, bx + 1, by + 3, 2, 5, "#f4d03f");
  // living: red couch, lamp, picture
  let [lx, ly] = rooms[2];
  rect(g, lx + 2, ly + 6, 12, 3, "#a3282c"); rect(g, lx + 2, ly + 9, 12, 3, "#c23a3d"); rect(g, lx + 1, ly + 7, 2, 5, "#a3282c"); rect(g, lx + 13, ly + 7, 2, 5, "#a3282c");
  rect(g, lx + 4, ly + 1, 7, 4, "#63b9ff"); rect(g, lx + 4, ly + 4, 7, 1, "#4caf3c"); px(g, lx + 7, ly + 3, "#f4a3b4");
  rect(g, lx + 16, ly + 4, 3, 2, "#ffd86a"); rect(g, lx + 17, ly + 6, 1, 6, "#3a3d42");
  // bedroom: bed, nightstand lamp, moon window
  let [rx, ry] = rooms[3];
  rect(g, rx + 9, ry + 2, 6, 5, "#1d2b5c"); px(g, rx + 12, ry + 3, "#fff3c4"); px(g, rx + 13, ry + 4, "#fff3c4");
  rect(g, rx + 2, ry + 7, 3, 5, "#6e472a"); rect(g, rx + 2, ry + 9, 13, 3, "#3f6fb0"); rect(g, rx + 4, ry + 8, 3, 1, "#ffffff"); rect(g, rx + 14, ry + 8, 2, 4, "#6e472a");
  rect(g, rx + 17, ry + 8, 2, 4, "#b58a57"); px(g, rx + 17, ry + 7, "#ffd86a"); px(g, rx + 18, ry + 7, "#ffd86a");
  // brick chimney (building)
  rect(g, 44, 8, 5, 10, "#a5523e"); for (let y = 9; y < 18; y += 2) rect(g, 44, y, 5, 1, "#8a3f2f"); rect(g, 43, 7, 7, 2, "#7d7a76");
  smoke(g, [[47, 4, 2], [51, 2, 2]]);
  frame(g); return toImage(g);
}

// Kitchen (2026-12-22, picked by the kids): a big frying pan with two sunny-side-up eggs on a picnic tablecloth.
export function kitchenPackIcon() {
  const g = img();
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = (x >> 3) % 2, b = (y >> 3) % 2; px(g, x, y, a && b ? "#c8302c" : a || b ? "#e98a86" : "#fbefe8"); }
  // pan seen from above
  rect(g, 44, 44, 16, 5, "#1d1d23"); rect(g, 44, 44, 16, 1, "#3a3d42"); disc(g, 57, 46, 1, "#3a3d42");
  disc(g, 29, 34, 21, "#1d1d23"); disc(g, 29, 34, 20, "#4a4d54"); disc(g, 29, 34, 17, "#2b2b31");
  for (const [x, y] of [[20, 28], [23, 24], [26, 22]]) px(g, x, y, "#3f434a");
  const bigEgg = (x, y) => { disc(g, x, y, 7, "#ffffff"); disc(g, x + 2, y + 1, 6, "#ffffff"); px(g, x + 7, y + 4, "#f1ede4"); disc(g, x + 1, y, 3, "#f4b400"); rect(g, x, y - 2, 2, 1, "#ffe27a"); px(g, x - 1, y - 1, "#ffe27a"); };
  bigEgg(22, 32); bigEgg(32, 38);
  for (const [x, y] of [[12, 20], [44, 18], [40, 52], [14, 46], [47, 30], [9, 33]]) { px(g, x, y, "#ffd86a"); px(g, x + 1, y - 1, "#fff3c4"); }
  for (const [x, y] of [[20, 13], [30, 11], [40, 13]]) { disc(g, x, y, 3, "#e6e8ec"); disc(g, x - 1, y - 1, 2, "#ffffff"); }
  frame(g); return toImage(g);
}

// Living Room (2026-12-22, picked by the kids): movie night, the TV on, the red couch from behind, popcorn.
function wallpaper(g, y1, c = "#e9dcc3", stripe = "#e0d0b2") { rect(g, 0, 0, 64, y1, c); for (let x = 2; x < 64; x += 6) rect(g, x, 0, 2, y1, stripe); }
function woodFloor(g, y0, y1) { for (let y = y0; y < y1; y++) rect(g, 0, y, 64, 1, (y - y0) % 4 === 0 ? "#7d5a35" : "#9c7446"); for (let y = y0; y < y1; y += 4) for (let x = ((y >> 2) * 13) % 20; x < 64; x += 20) px(g, x, y + 2, "#7d5a35"); }
function tv(g, x, y, w, h, on = true) {
  rect(g, x, y, w, h, "#1d1d23");
  if (on) { rect(g, x + 1, y + 1, w - 2, h - 2, "#63b9ff"); rect(g, x + 1, y + 1 + Math.round((h - 2) * 0.6), w - 2, Math.round((h - 2) * 0.4), "#4caf3c"); disc(g, x + w - 6, y + 4, 2, "#ffe04a");
    rect(g, x + (w >> 1) - 3, y + Math.round(h * 0.45), 5, 3, "#f4a3b4"); px(g, x + (w >> 1) + 2, y + Math.round(h * 0.45) + 1, "#d9788f"); px(g, x + (w >> 1) - 2, y + Math.round(h * 0.45) + 3, "#d9788f"); px(g, x + (w >> 1) + 1, y + Math.round(h * 0.45) + 3, "#d9788f"); }
}
function plant(g, x, y) { rect(g, x - 3, y + 6, 6, 5, "#c0603a"); rect(g, x - 4, y + 6, 8, 1, "#d97a4f"); for (const [dx, dy, r] of [[0, 2, 3], [-3, 4, 2], [3, 3, 2], [0, -1, 2]]) disc(g, x + dx, y + dy, r, "#3f8f3a"); for (const [dx, dy] of [[-1, 1], [2, 2], [0, -2]]) px(g, x + dx, y + dy, "#5fb24e"); }
function lamp(g, x, y, h, shadeC = "#ffe7a8", on = true) {
  for (let i = 0; i < 5; i++) rect(g, x - 2 - (i >> 1), y + i, 5 + (i >> 1) * 2, 1, shadeC);
  rect(g, x, y + 5, 1, h, "#3a3d42"); rect(g, x - 2, y + 5 + h, 5, 1, "#3a3d42");
  if (on) for (const [dx, dy] of [[-5, 6], [5, 6], [-6, 9], [6, 9]]) px(g, x + dx, y + dy, "#fff3c4");
}
export function livingRoomPackIcon() {
  const g = img();
  wallpaper(g, 44, "#e9dcc3", "#e0d0b2");
  rect(g, 14, 40, 36, 6, "#5b3a21"); rect(g, 14, 40, 36, 1, "#6e472a"); rect(g, 17, 42, 8, 3, "#4a2e19"); rect(g, 39, 42, 8, 3, "#4a2e19"); // TV stand
  tv(g, 12, 13, 40, 26);
  plant(g, 7, 30);
  lamp(g, 56, 20, 22);
  woodFloor(g, 46, 61);
  // couch back, close to the viewer
  rect(g, 4, 48, 56, 13, "#a3282c"); rect(g, 4, 48, 56, 2, "#c23a3d"); rect(g, 4, 48, 3, 13, "#8a2024"); rect(g, 57, 48, 3, 13, "#8a2024");
  // two heads watching
  disc(g, 22, 46, 4, "#2b1a10"); disc(g, 40, 46, 4, "#f4d03f"); rect(g, 36, 44, 1, 2, "#e0b82f");
  // popcorn bucket
  rect(g, 29, 42, 6, 6, "#ffffff"); for (let x = 29; x < 35; x += 2) rect(g, x, 42, 1, 6, "#d6312b"); for (const [dx, dy] of [[0, -1], [2, -2], [4, -1], [1, -3], [3, -1], [5, -2]]) px(g, 29 + dx, 42 + dy, "#fff3c4");
  frame(g); return toImage(g);
}

// Bathroom (2026-12-22, picked by the kids): a bubble bath with a rubber duck in a clawfoot tub.
const ell = (g, cx, cy, rx, ry, c) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.05) px(g, cx + x, cy + y, c); };
function bathTiles(g, y1, c = "#9fd3e6", line = "#7fb8cf") { rect(g, 0, 0, 64, y1, c); for (let y = 0; y < y1; y += 5) rect(g, 0, y, 64, 1, line); for (let x = 0; x < 64; x += 5) rect(g, x, 0, 1, y1, line); }
function bubble(g, x, y, r) { disc(g, x, y, r, "#ffffff"); px(g, x - (r >> 1), y - (r >> 1), "#cfeeff"); if (r > 1) px(g, x + r - 1, y + 1, "#e3f4ff"); }
function duck(g, x, y, s = 1) { // s = scale
  const R = (dx, dy, w, h, c) => rect(g, x + dx * s, y + dy * s, w * s, h * s, c);
  R(0, 3, 8, 4, "#f4d03f"); R(1, 7, 6, 1, "#e0b82f"); R(5, 0, 4, 4, "#f4d03f"); R(9, 2, 2, 1, "#ff8a2a"); R(9, 3, 2, 1, "#e0701a"); R(7, 1, 1, 1, "#1d1d23"); R(1, 3, 1, 1, "#ffe27a"); R(-1, 2, 2, 2, "#f4d03f");
}
export function bathroomPackIcon() {
  const g = img();
  bathTiles(g, 42);
  // shower head and drops
  rect(g, 50, 4, 2, 10, "#c3c7cc"); rect(g, 44, 12, 9, 2, "#c3c7cc"); rect(g, 43, 14, 5, 1, "#9aa0a8");
  for (const [x, y] of [[44, 18], [46, 21], [45, 25], [47, 17], [43, 23]]) { px(g, x, y, "#3d8fe0"); px(g, x, y + 1, "#6fb4f5"); }
  // towel on a rail
  rect(g, 8, 10, 14, 1, "#c3c7cc"); rect(g, 10, 11, 10, 14, "#f4d03f"); rect(g, 10, 21, 10, 1, "#ffffff"); rect(g, 10, 23, 10, 1, "#ffffff");
  // floor
  for (let y = 50; y < 61; y++) for (let x = 0; x < 64; x++) px(g, x, y, ((x >> 2) + (y >> 2)) % 2 ? "#d8c8e8" : "#b8a6cc");
  // clawfoot tub
  ell(g, 32, 41, 25, 9, "#9aa6b0"); rect(g, 7, 31, 50, 9, "#9aa6b0");
  ell(g, 32, 40, 24, 9, "#f8f8f6"); rect(g, 8, 31, 48, 9, "#f8f8f6"); ell(g, 32, 31, 24, 3, "#e3e8ec"); ell(g, 32, 31, 22, 2, "#6fb4f5");
  ell(g, 32, 44, 22, 5, "#e3e8ec"); ell(g, 32, 43, 22, 5, "#f8f8f6");
  for (const x of [14, 50]) { rect(g, x - 1, 48, 3, 3, "#c8a03a"); px(g, x - 2, 50, "#c8a03a"); px(g, x + 2, 50, "#c8a03a"); }
  for (const [x, y, r] of [[14, 29, 3], [19, 27, 4], [25, 28, 3], [31, 26, 4], [37, 28, 3], [44, 27, 4], [50, 29, 3], [22, 23, 2], [40, 22, 2], [33, 20, 1], [27, 18, 1]]) bubble(g, x, y, r);
  duck(g, 30, 22);
  frame(g); return toImage(g);
}

// Bedroom (2026-12-22, picked by the kids): two kids asleep in bunk beds under a moon window.
function nightWall(g, y1, c = "#3b3f73", dot = "#454a85") { rect(g, 0, 0, 64, y1, c); for (let y = 2; y < y1; y += 6) for (let x = (y % 12 ? 0 : 3); x < 64; x += 6) px(g, x, y, dot); }
function moonWindow(g, x, y, w, h) {
  rect(g, x - 1, y - 1, w + 2, h + 2, "#f7f7f2"); rect(g, x, y, w, h, "#1d2b5c");
  disc(g, x + w - 5, y + 4, 3, "#fff3c4"); disc(g, x + w - 4, y + 3, 2, "#1d2b5c");
  for (const [dx, dy] of [[2, 2], [4, h - 4], [w - 3, h - 3], [w >> 1, h >> 1]]) px(g, x + dx, y + dy, "#ffffff");
  rect(g, x + (w >> 1), y, 1, h, "#f7f7f2");
  rect(g, x - 3, y - 3, 3, h + 6, "#8a5fc8"); rect(g, x + w, y - 3, 3, h + 6, "#8a5fc8"); rect(g, x - 3, y - 3, w + 6, 2, "#6f47a8");
}
function zzz(g, x, y, c = "#ffffff") { const Z = (x, y, s) => { rect(g, x, y, s, 1, c); for (let i = 1; i < s - 1; i++) px(g, x + s - 1 - i, y + i, c); rect(g, x, y + s - 1, s, 1, c); }; Z(x, y + 8, 6); Z(x + 7, y + 3, 5); Z(x + 13, y, 4); }
function head(g, x, y, hair) { disc(g, x, y, 3, "#f1c8a0"); rect(g, x - 3, y - 3, 7, 2, hair); px(g, x - 3, y - 1, hair); px(g, x + 3, y - 1, hair); px(g, x - 1, y, "#5b3a21"); px(g, x + 1, y, "#5b3a21"); }
function nightLamp(g, x, y) { rect(g, x - 4, y + 6, 9, 12, "#6e472a"); rect(g, x - 4, y + 6, 9, 1, "#8a5f3a"); px(g, x, y + 11, GOLD);
  rect(g, x - 1, y + 3, 3, 3, "#3a3d42"); for (let i = 0; i < 4; i++) rect(g, x - 2 - (i >> 1), y - 1 + i, 5 + (i >> 1) * 2, 1, "#ffe7a8");
  for (const [dx, dy] of [[-6, 0], [6, 0], [-5, -3], [5, -3], [0, -4]]) px(g, x + dx, y + dy, "#fff3c4"); }
function rug(g, cx, cy, rx, ry) { ell(g, cx, cy, rx, ry, "#f2a6c0"); ell(g, cx, cy, rx - 3, ry - 1, "#f7c6d8"); }
export function bedroomPackIcon() {
  const g = img();
  nightWall(g, 50);
  moonWindow(g, 42, 9, 13, 14);
  for (let y = 50; y < 61; y++) rect(g, 0, y, 64, 1, (y - 50) % 4 === 0 ? "#7d5a35" : "#9c7446");
  rug(g, 44, 56, 14, 3);
  const W = "#b58a57", WD = "#8a5f3a";
  rect(g, 6, 8, 3, 46, W); rect(g, 36, 8, 3, 46, W); rect(g, 6, 8, 1, 46, WD);
  // top bunk
  rect(g, 9, 21, 27, 3, WD); rect(g, 9, 17, 27, 4, "#c0403a"); rect(g, 9, 17, 27, 1, "#d8605a"); rect(g, 10, 15, 7, 3, "#ffffff"); head(g, 14, 14, "#f4d03f");
  rect(g, 9, 11, 27, 1, W); for (let x = 12; x < 36; x += 6) rect(g, x, 11, 1, 6, W);
  // bottom bunk
  rect(g, 9, 46, 27, 3, WD); rect(g, 9, 41, 27, 5, "#3f6fb0"); rect(g, 9, 41, 27, 1, "#5f8fd0"); rect(g, 10, 39, 7, 3, "#ffffff"); head(g, 14, 38, "#5b3a21");
  // ladder
  for (let y = 26; y < 50; y += 5) rect(g, 30, y, 6, 1, W); rect(g, 30, 24, 1, 26, W);
  zzz(g, 19, 0); zzz(g, 19, 24, "#cfe3ff");
  nightLamp(g, 52, 30);
  frame(g); return toImage(g);
}

// Game Room (2026-12-22, picked by the kids): three glowing arcade machines in a neon room.
const NEON_PINK = "#ff4f9a", NEON_BLUE = "#38d8ff", NEON_PURPLE = "#a35cff", NEON_GREEN = "#5dff8a";
function neonRoom(g, y1) { rect(g, 0, 0, 64, y1, "#1e1838"); for (let y = 0; y < y1; y += 8) rect(g, 0, y, 64, 1, "#251e45"); rect(g, 0, 6, 64, 1, NEON_PURPLE); for (let x = 0; x < 64; x++) px(g, x, 5, (x >> 2) % 2 ? "#5a2f9a" : "#3b2470");
  for (let y = y1; y < 61; y++) for (let x = 0; x < 64; x++) px(g, x, y, ((x >> 2) + (y >> 2)) % 2 ? "#2b2b4a" : "#22223c"); }
function arcade(g, x, y, body, glow) {
  rect(g, x, y, 14, 34, body); rect(g, x, y, 14, 1, shade(body, 0.3)); rect(g, x + 13, y, 1, 34, shade(body, -0.3));
  rect(g, x + 1, y + 2, 12, 4, glow); rect(g, x + 3, y + 3, 8, 2, "#ffffff"); // marquee
  rect(g, x + 2, y + 8, 10, 9, "#0f161d"); rect(g, x + 3, y + 9, 8, 7, "#14233a");
  rect(g, x + 4, y + 14, 2, 1, NEON_GREEN); rect(g, x + 7, y + 11, 2, 2, NEON_PINK); px(g, x + 9, y + 14, "#ffe04a"); px(g, x + 5, y + 10, "#ffffff");
  rect(g, x - 1, y + 18, 16, 4, shade(body, -0.2)); px(g, x + 3, y + 18, "#ff3b3b"); px(g, x + 3, y + 17, "#ff3b3b"); disc(g, x + 8, y + 19, 0, "#ffe04a"); px(g, x + 10, y + 19, NEON_BLUE); px(g, x + 12, y + 19, NEON_GREEN);
  rect(g, x + 4, y + 25, 6, 3, "#0f161d"); px(g, x + 6, y + 26, "#ffe04a");
  for (let i = 0; i < 3; i++) px(g, x - 2, y + 4 + i * 10, glow);
}
export function gameRoomPackIcon() {
  const g = img();
  neonRoom(g, 50);
  for (let i = 0; i < 18; i++) px(g, 4 + ((i * 37) % 56), 9 + ((i * 23) % 14), i % 2 ? "#3b2f6a" : "#4a3a80");
  arcade(g, 8, 18, "#c8302c", NEON_PINK);
  arcade(g, 28, 14, "#2d5fa8", NEON_BLUE);
  arcade(g, 46, 20, "#7a3fb8", NEON_PURPLE);
  for (let x = 4; x < 60; x++) px(g, x, 51, x % 3 ? "#7a2f5a" : NEON_PINK);
  rect(g, 0, 52, 64, 1, "#3a2a6a");
  frame(g); return toImage(g);
}

// Building (2026-12-22, picked by the kids): a brick house in scaffolding, half the roof still bare rafters.
const BRICK = "#a5523e", BRICK_D = "#8a3f2f", MORTAR = "#d8c8b0";
function bricks(g, x, y, w, h, c = BRICK, m = MORTAR) {
  rect(g, x, y, w, h, m);
  for (let j = 0; j < h; j += 3) for (let i = ((j / 3) % 2) * 3 - 3; i < w; i += 6) { const bx = Math.max(x, x + i), bw = Math.min(x + i + 5, x + w) - bx; if (bw > 0) rect(g, bx, y + j, bw, Math.min(2, h - j), (i + j) % 4 ? c : shade(c, -0.08)); }
}
function shingleRoof(g, cx, top, half, rise, c = "#5a5f66", d = "#464a50") {
  for (let i = 0; i <= rise; i++) { const h = Math.round(half * (i / rise)); for (let x = cx - h; x < cx + h; x++) px(g, x, top + i, ((x + (i % 4 < 2 ? 0 : 2)) % 4 === 0 || i % 2 === 0) ? d : c); }
}
function bigWindow(g, x, y, w, h) { rect(g, x - 1, y - 1, w + 2, h + 2, "#f2f2ee"); rect(g, x, y, w, h, "#8fd0ff"); rect(g, x + (w >> 1), y, 1, h, "#f2f2ee"); rect(g, x, y + (h >> 1), w, 1, "#f2f2ee"); px(g, x + 1, y + 1, "#ffffff"); px(g, x + 2, y + 1, "#ffffff"); rect(g, x - 2, y + h + 1, w + 4, 1, "#d8d8d2"); }
function frontDoor(g, x, y, w, h, c = "#b5332e") { rect(g, x - 1, y - 1, w + 2, h + 1, "#f2f2ee"); rect(g, x, y, w, h, c); rect(g, x + 1, y + 2, w - 2, 4, shade(c, 0.15)); rect(g, x + 1, y + 8, w - 2, h - 10, shade(c, 0.15)); px(g, x + w - 2, y + (h >> 1), GOLD); rect(g, x + 1, y - 4, w - 2, 2, "#ffd86a"); }
export function buildingPackIcon() {
  const g = img();
  for (let y = 0; y < 64; y++) rect(g, 0, y, 64, 1, mix("#7fc8ff", "#d6f0ff", y / 64));
  disc(g, 52, 11, 4, "#ffe04a");
  rect(g, 0, 54, 64, 7, "#8a5a32"); rect(g, 0, 54, 64, 1, "#a87048");
  // scaffold
  const S = "#c8902a"; rect(g, 6, 18, 2, 36, S); rect(g, 56, 18, 2, 36, S); rect(g, 6, 32, 52, 2, S); rect(g, 6, 18, 52, 1, S);
  for (let i = 0; i < 12; i++) { px(g, 8 + i, 33 - i, S); px(g, 55 - i, 33 - i, S); }
  // walls, the right side still going up
  bricks(g, 12, 28, 40, 26);
  rect(g, 40, 28, 12, 8, "#7fc8ff"); bricks(g, 40, 34, 12, 2); bricks(g, 46, 31, 6, 3);
  rect(g, 44, 30, 4, 2, BRICK); // brick being placed
  bigWindow(g, 16, 36, 8, 8); frontDoor(g, 29, 40, 7, 14);
  // half the roof: shingles on the left, bare rafters on the right
  shingleRoof(g, 32, 14, 23, 14);
  for (let i = 0; i <= 14; i++) { const h = Math.round(23 * (i / 14)); for (let x = 33; x < 32 + h; x++) px(g, x, 14 + i, mix("#7fc8ff", "#d6f0ff", (14 + i) / 64)); px(g, 32 + h, 14 + i, "#8a5f3a"); px(g, 31 + h, 14 + i, "#8a5f3a"); }
  for (const y of [19, 24]) { const h = Math.round(23 * ((y - 14) / 14)); rect(g, 33, y, h - 1, 1, "#b58a57"); }
  rect(g, 32, 14, 2, 15, "#8a5f3a");
  frame(g); return toImage(g);
}

// Christmas (picked by the kids 2026-12-22): Christmas Eve, stockings on the fireplace, a lit tree and presents
const XMAS_LIGHTS = ["#ff4a4a", "#ffd23f", "#4ad0ff", "#6aff6a", "#ff7ad9"];
function xmasStar(g, cx, cy, c = "#ffe04a") {
  rect(g, cx - 1, cy - 1, 3, 3, c); px(g, cx, cy - 2, c); px(g, cx, cy - 3, c); rect(g, cx - 3, cy - 1, 2, 1, c); rect(g, cx + 2, cy - 1, 2, 1, c);
  px(g, cx - 2, cy + 2, c); px(g, cx + 2, cy + 2, c); px(g, cx, cy, "#fff8c8");
}
// a three-tier tree, cx centre, top = tip, h = height to the trunk; lights from `lightSeed`
function xmasTree(g, cx, top, h, { green = "#2e8b3e", dark = "#1f6a2e", light = "#43a84f", lightSeed = 3, lights = true } = {}) {
  const th = Math.round(h * 0.44), tiers = [[0, 0.22], [0.27, 0.34], [0.56, 0.48]];
  for (const [o, w] of tiers) {
    const y0 = top + Math.round(o * h), mh = Math.round(h * w);
    for (let i = 0; i < th; i++) { const half = Math.round(1 + (mh - 1) * (i / (th - 1))); rect(g, cx - half, y0 + i, half * 2 + 1, 1, i === th - 1 ? dark : green); px(g, cx - half, y0 + i, dark); if (i > 1) px(g, cx - half + 1, y0 + i, light); }
  }
  const base = top + Math.round(0.56 * h) + th;
  rect(g, cx - 2, base, 5, 3, "#6e472a"); rect(g, cx - 2, base, 1, 3, "#8a5f3a");
  // gold garland swoops
  for (const [o, w] of tiers.slice(1)) { const y0 = top + Math.round(o * h) + Math.round(th * 0.55), mh = Math.round(h * w * 0.6); for (let x = -mh; x <= mh; x++) px(g, cx + x, y0 + Math.round((x + mh) * 0.18), GOLD); }
  if (lights) { let s = lightSeed; const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let y = top + 3; y < base - 1; y += 2) for (let x = cx - 20; x <= cx + 20; x += 3) { const xx = x + ((y >> 1) % 2), c = g.d[y * 64 + xx]; if (c && c[3] && hex(c).join() === hex(green).join() && r() < 0.55) px(g, xx, y, XMAS_LIGHTS[Math.floor(r() * XMAS_LIGHTS.length)]); } }
  xmasStar(g, cx, top - 1);
  return base + 3;
}
function xmasPresent(g, x, y, w, h, box, ribbon = GOLD) {
  rect(g, x, y, w, h, box); rect(g, x, y, w, 1, shade(box, 0.2)); rect(g, x + w - 1, y + 1, 1, h - 1, shade(box, -0.2));
  rect(g, x + (w >> 1) - (w > 7 ? 1 : 0), y, w > 7 ? 2 : 1, h, ribbon); rect(g, x, y + (h >> 1), w, 1, ribbon);
  px(g, x + (w >> 1) - 2, y - 1, ribbon); px(g, x + (w >> 1) + 1, y - 1, ribbon); px(g, x + (w >> 1) - 1, y - 1, shade(ribbon, -0.15)); px(g, x + (w >> 1), y - 1, shade(ribbon, -0.15));
}
function xmasStocking(g, x, y, c = "#d6312b") {
  rect(g, x, y + 2, 4, 6, c); rect(g, x, y + 7, 7, 3, c); rect(g, x + 1, y + 10, 5, 1, c); rect(g, x + 4, y + 7, 3, 1, shade(c, 0.2));
  rect(g, x - 1, y, 6, 3, "#ffffff"); rect(g, x - 1, y + 2, 6, 1, "#dfe6ee"); rect(g, x + 5, y + 8, 2, 2, "#ffffff");
}
function xmasFireplace(g, x, y, w, h) {
  const stone = "#9a8f84";
  rect(g, x, y, w, h, stone); for (let j = 0; j < h; j += 3) { rect(g, x, y + j, w, 1, shade(stone, -0.2)); for (let i = (j / 3) % 2 ? 0 : 3; i < w; i += 6) rect(g, x + i, y + j, 1, 3, shade(stone, -0.2)); }
  rect(g, x - 2, y - 3, w + 4, 3, "#6e472a"); rect(g, x - 2, y - 3, w + 4, 1, "#8a5f3a");
  const ox = x + 4, oy = y + 7, ow = w - 8, oh = h - 7; rect(g, ox, oy, ow, oh, "#1d1d23");
  for (let i = 0; i < 4; i++) rect(g, ox - i, oy + oh - 4 + i, ow + i * 2, 1, mix("#1d1d23", "#5b2a14", 0.4 + i * 0.15));
  rect(g, ox + 2, oy + oh - 2, ow - 4, 2, "#5b3a21");
  const cx = ox + (ow >> 1);
  for (const [dx, hh, c] of [[-5, 4, "#ff6a1a"], [-3, 7, "#ff8a2a"], [-1, 9, "#ff6a1a"], [1, 8, "#ff8a2a"], [3, 5, "#ff6a1a"], [-2, 5, "#ffd86a"], [0, 6, "#ffd86a"], [2, 3, "#ffd86a"]]) rect(g, cx + dx, oy + oh - 2 - hh, 2, hh, c);
}
export function christmasPackIcon() {
  const g = img();
  rect(g, 0, 0, 64, 50, "#7a2430"); for (let x = 2; x < 64; x += 6) rect(g, x, 0, 2, 50, "#6c1f2a");
  for (let y = 50; y < 61; y++) rect(g, 0, y, 64, 1, (y - 50) % 4 === 0 ? "#7d5a35" : "#9c7446");
  xmasFireplace(g, 6, 30, 24, 20);
  // garland and stockings on the mantel
  for (let x = 4; x < 33; x++) px(g, x, 27 + ((x % 6) < 3 ? 0 : 1), (x % 4) ? "#2e8b3e" : "#ff3b3b");
  xmasStocking(g, 8, 29, "#d6312b"); xmasStocking(g, 16, 29, "#2e8b3e"); xmasStocking(g, 24, 29, "#3f6fb0");
  // milk and cookies on the mantel
  rect(g, 21, 22, 3, 5, "#ffffff"); rect(g, 21, 22, 3, 1, "#dfe6ee"); ell(g, 27, 26, 3, 1, "#dfe6ee"); rect(g, 25, 25, 2, 1, "#c98a4a"); rect(g, 28, 25, 2, 1, "#c98a4a");
  const base = xmasTree(g, 46, 9, 38, { lightSeed: 11 });
  xmasPresent(g, 33, 50, 9, 7, "#d6312b"); xmasPresent(g, 43, 52, 7, 6, "#3f6fb0", "#ffffff"); xmasPresent(g, 51, 49, 9, 8, "#f4d03f", "#d6312b");
  // warm glow from the fire on the floor
  for (let y = 50; y < 54; y++) rect(g, 6 - (y - 50), y, 24 + (y - 50) * 2, 1, mix("#d89a52", "#9c7446", (y - 50) / 4));
  frame(g); return toImage(g);
}

// ---------- Cooper City Life: townspeople in front of a shop, a Cooper Coin in the sky ----------
// a little person, feet on row `feet`: head 6 x 6, body 6 x 8 with arms, legs 6
function townsperson(g, x, feet, { skin, hair, top, bottom, shoes = "#2d2f33", long = false, wave = false }) {
  const y = feet - 20;
  rect(g, x, y, 6, 6, skin); rect(g, x, y, 6, 2, hair); px(g, x, y + 2, hair); px(g, x + 5, y + 2, hair);
  if (long) { rect(g, x - 1, y + 1, 1, 7, hair); rect(g, x + 6, y + 1, 1, 7, hair); }
  px(g, x + 1, y + 3, "#2b2b31"); px(g, x + 4, y + 3, "#2b2b31"); rect(g, x + 2, y + 5, 2, 1, "#b5524a");
  rect(g, x, y + 6, 6, 8, top); rect(g, x, y + 13, 6, 1, shade(top, -0.2));
  rect(g, x - 2, y + 6, 2, 3, top); rect(g, x - 2, y + 9, 2, 4, skin);
  if (wave) { rect(g, x + 6, y + 6, 2, 2, top); rect(g, x + 7, y + 2, 2, 4, top); rect(g, x + 7, y, 2, 2, skin); }
  else { rect(g, x + 6, y + 6, 2, 3, top); rect(g, x + 6, y + 9, 2, 4, skin); }
  rect(g, x, y + 14, 3, 5, bottom); rect(g, x + 3, y + 14, 3, 5, shade(bottom, -0.12)); rect(g, x, y + 19, 6, 1, shoes);
}
export function lifePackIcon() {
  const g = img();
  for (let y = 0; y < 44; y++) rect(g, 0, y, 64, 1, mix("#7fc8ff", "#cdeeff", y / 44));
  disc(g, 14, 20, 4, "#ffffff"); disc(g, 19, 21, 3, "#ffffff"); disc(g, 10, 22, 2, "#ffffff");
  // the shop: cream wall, striped awning, a big window and a door
  rect(g, 22, 14, 38, 34, "#f2e6c8"); rect(g, 22, 14, 38, 2, "#b58a57"); rect(g, 22, 11, 38, 3, "#9a3d2e"); rect(g, 22, 11, 38, 1, "#b5332e");
  for (let x = 20; x < 62; x += 4) { rect(g, x, 20, 4, 6, (x >> 2) % 2 ? "#d6312b" : "#ffffff"); rect(g, x, 26, 4, 1, (x >> 2) % 2 ? "#a3282c" : "#dfe6ee"); px(g, x, 27, (x >> 2) % 2 ? "#d6312b" : "#ffffff"); px(g, x + 3, 27, (x >> 2) % 2 ? "#d6312b" : "#ffffff"); }
  rect(g, 25, 30, 18, 12, "#7a4f2c"); rect(g, 26, 31, 16, 10, "#8fd0ff"); rect(g, 27, 32, 3, 1, "#ffffff"); rect(g, 27, 33, 1, 2, "#ffffff");
  rect(g, 28, 37, 4, 4, "#d97a4f"); rect(g, 33, 36, 3, 5, "#5fb24e"); rect(g, 37, 38, 4, 3, "#f4d03f"); // things in the window
  rect(g, 47, 30, 10, 18, "#2e7d6b"); rect(g, 48, 31, 8, 7, "#8fd0ff"); px(g, 55, 41, GOLD); rect(g, 46, 29, 12, 1, "#7a4f2c");
  // pavement and road
  rect(g, 0, 48, 64, 9, "#c9ccd2"); rect(g, 0, 48, 64, 1, "#e6e8ec"); for (let x = 7; x < 64; x += 12) rect(g, x, 49, 1, 8, "#aeb2b9");
  rect(g, 0, 57, 64, 4, "#5a5f66"); for (let x = 4; x < 64; x += 10) rect(g, x, 59, 5, 1, "#f4d03f");
  // a Cooper Coin for the sun
  disc(g, 50, 9, 5, "#a8741a"); disc(g, 50, 9, 4, GOLD); rect(g, 49, 7, 3, 1, "#8a5a10"); rect(g, 48, 8, 1, 3, "#8a5a10"); rect(g, 49, 11, 3, 1, "#8a5a10"); px(g, 47, 6, "#ffffff");
  townsperson(g, 8, 56, { skin: "#eec39a", hair: "#6a4423", top: "#c8382f", bottom: "#3b5c94", shoes: "#f4f4f0", wave: true });
  townsperson(g, 22, 57, { skin: "#6b4226", hair: "#22201f", top: "#f0b429", bottom: "#5b6068" });
  townsperson(g, 36, 56, { skin: "#d9a877", hair: "#22201f", top: "#1f9c94", bottom: "#7a4fb5", long: true });
  frame(g); return toImage(g);
}

// Cars: a sunny drive, the red family car on the road with the ice cream truck behind it
export function carsPackIcon() {
  const g = img();
  for (let y = 0; y < 64; y++) rect(g, 0, y, 64, 1, mix("#63b9ff", "#d6f0ff", y / 44));
  disc(g, 50, 12, 5, "#ffe04a"); disc(g, 50, 12, 3, "#fff2a0");
  for (const [x, y, r] of [[18, 13, 3], [22, 12, 4], [27, 14, 3]]) disc(g, x, y, r, "#ffffff");
  // hills, a little house and a tree on the horizon
  ell(g, 14, 44, 22, 10, "#4caf3c"); ell(g, 50, 46, 24, 11, "#3f9a34");
  rect(g, 38, 29, 9, 7, "#fff4dc"); for (let i = 0; i < 6; i++) rect(g, 42 - i, 24 + i, i * 2 + 1, 1, "#b5332e"); rect(g, 41, 32, 3, 4, "#7a4f2c");
  rect(g, 53, 30, 2, 6, "#6e472a"); disc(g, 54, 28, 3, "#2e8b3e");
  // the road
  rect(g, 0, 44, 64, 17, "#4a4d55"); rect(g, 0, 44, 64, 1, "#6a6e78"); rect(g, 0, 60, 64, 1, "#34363c");
  for (let x = 2; x < 64; x += 12) rect(g, x, 55, 7, 2, "#f4f4f0");
  const wheel = (x, y, r) => { disc(g, x, y, r, "#1d1d23"); disc(g, x, y, r - 2, "#c3c7cc"); px(g, x, y, "#7d8187"); };
  // ice cream truck, small, further back
  rect(g, 6, 27, 14, 13, "#fbf3df"); rect(g, 6, 27, 14, 2, "#f58cb6"); rect(g, 6, 36, 18, 2, "#f58cb6");
  rect(g, 20, 32, 5, 8, "#fbf3df"); rect(g, 21, 33, 3, 3, "#9fd8ff"); rect(g, 9, 31, 8, 4, "#9fd8ff");
  for (let x = 8; x < 18; x++) px(g, x, 30, x % 2 ? "#e2463f" : "#ffffff");
  rect(g, 12, 25, 2, 2, "#d9a25a"); disc(g, 13, 23, 2, "#f58cb6"); px(g, 13, 20, "#d4252a");
  rect(g, 6, 40, 19, 1, "#26262c"); wheel(10, 41, 3); wheel(21, 41, 3);
  // the red family car, big, in front
  const red = "#c8302c";
  rect(g, 30, 36, 18, 8, red); rect(g, 31, 36, 16, 1, shade(red, -0.15));
  rect(g, 32, 38, 6, 5, "#9fd8ff"); rect(g, 40, 38, 6, 5, "#9fd8ff"); px(g, 33, 39, "#ffffff"); px(g, 41, 39, "#ffffff");
  rect(g, 22, 44, 36, 8, red); rect(g, 22, 44, 36, 1, shade(red, 0.25)); rect(g, 22, 50, 36, 2, shade(red, -0.2));
  rect(g, 39, 45, 1, 6, shade(red, -0.25)); rect(g, 35, 46, 2, 1, "#dde0e4"); rect(g, 42, 46, 2, 1, "#dde0e4");
  rect(g, 56, 46, 2, 2, "#fff3b0"); rect(g, 22, 46, 1, 2, "#ff3b30"); rect(g, 21, 51, 38, 1, "#8b9095");
  wheel(29, 53, 4); wheel(51, 53, 4);
  frame(g); return toImage(g);
}

// Town (2026-12-23): a little street, the buildings of the build kits: a brick house, the coffee shop with its
// striped awning, the grocery store with a green one, a road in front.
function awning(g, x, y, w, a, b = "#f6f6f0") {
  for (let i = 0; i < w; i++) { const c = (i >> 1) % 2 ? b : a; rect(g, x + i, y, 1, 3, c); px(g, x + i, y + 3, (i >> 1) % 2 ? shade(b, -0.12) : shade(a, -0.2)); }
  rect(g, x, y - 1, w, 1, shade(a, -0.3));
}
export function townPackIcon() {
  const g = img();
  for (let y = 0; y < 64; y++) rect(g, 0, y, 64, 1, mix("#7fc8ff", "#d6f0ff", y / 64));
  disc(g, 52, 11, 4, "#ffe04a");
  for (const [x, y, r] of [[20, 9, 3], [24, 8, 4], [29, 10, 3]]) disc(g, x, y, r, "#ffffff");
  // pavement and road
  rect(g, 0, 50, 64, 3, "#c9c5bb"); rect(g, 0, 50, 64, 1, "#dedad0");
  rect(g, 0, 53, 64, 8, "#4a4d55"); for (let x = 5; x < 64; x += 10) rect(g, x, 56, 5, 1, "#f2e9b0");
  // the house (left): brick, shingled gable roof, chimney, red door
  rect(g, 17, 20, 3, 6, BRICK_D); rect(g, 16, 19, 5, 1, "#d8c8b0");
  bricks(g, 6, 32, 18, 18);
  shingleRoof(g, 15, 21, 12, 11);
  bigWindow(g, 8, 37, 4, 5); frontDoor(g, 16, 40, 5, 10);
  // the coffee shop (middle): white, flat roof, sign board with a cup, red and white awning
  rect(g, 26, 27, 16, 23, "#ecebe6"); rect(g, 26, 26, 16, 2, "#a5523e");
  rect(g, 29, 21, 10, 6, "#4a3220"); rect(g, 32, 23, 4, 3, "#f6efe0"); px(g, 36, 24, "#f6efe0"); rect(g, 32, 23, 4, 1, "#7a4a26"); px(g, 33, 21, "#c9ccd2"); px(g, 34, 20, "#c9ccd2");
  awning(g, 25, 31, 18, "#d6312b");
  rect(g, 28, 37, 5, 8, "#8fd0ff"); px(g, 29, 38, "#ffffff"); rect(g, 35, 37, 5, 13, "#2b2b31"); rect(g, 36, 38, 1, 9, "#8fd0ff"); px(g, 38, 44, "#c3c7cc");
  // the grocery store (right): fieldstone, green sign, green and white awning, crates of food outside
  rect(g, 44, 29, 17, 21, "#8f8a82"); for (let y = 30; y < 50; y += 4) for (let x = 45 + ((y >> 2) % 2) * 3; x < 60; x += 6) rect(g, x, y, 3, 2, "#a6a199");
  rect(g, 44, 26, 17, 4, "#5faa1f"); for (const [x, c] of [[48, "#d6312b"], [52, "#f4d03f"], [56, "#f08a24"]]) disc(g, x, 28, 1, c);
  awning(g, 43, 33, 19, "#2f9e44");
  rect(g, 46, 39, 6, 6, "#8fd0ff"); px(g, 47, 40, "#ffffff"); rect(g, 54, 39, 5, 11, "#9cae8a"); px(g, 57, 45, GOLD);
  rect(g, 45, 46, 7, 4, "#8f6a3c"); rect(g, 45, 46, 7, 1, "#b8935a"); for (const [x, c] of [[46, "#d6312b"], [48, "#5c9e2e"], [50, "#f08a24"]]) rect(g, x, 45, 2, 1, c);
  frame(g); return toImage(g);
}

// Food (2026-12-26): the coffee shop counter under a striped awning: two takeaway coffees, croissants on a plate,
// the menu board, and a grocery bag with a baguette, a milk carton, a banana and apples.
function foodCup(g, x, y) { // 10 wide, 16 tall
  rect(g, x + 1, y, 8, 1, "#8a5f3a"); rect(g, x, y + 1, 10, 2, "#6e472a"); rect(g, x, y + 1, 10, 1, "#8a5f3a"); rect(g, x, y + 3, 10, 1, "#4a2e19");
  for (let i = 4; i < 16; i++) { const inset = i < 9 ? 0 : i < 14 ? 1 : 2, kraft = i >= 6 && i < 12;
    rect(g, x + inset, y + i, 10 - inset * 2, 1, kraft ? "#cf9a5e" : "#f7f4ee");
    px(g, x + inset, y + i, kraft ? "#e3b782" : "#ffffff"); px(g, x + 9 - inset, y + i, kraft ? "#a67440" : "#d3ccbe"); }
  rect(g, x + 2, y + 15, 6, 1, "#d3ccbe");
  // a little heart on the sleeve
  rect(g, x + 3, y + 7, 2, 1, "#c8302c"); rect(g, x + 6, y + 7, 2, 1, "#c8302c"); rect(g, x + 3, y + 8, 5, 1, "#c8302c"); rect(g, x + 4, y + 9, 3, 1, "#c8302c"); px(g, x + 5, y + 10, "#c8302c");
}
function foodSteam(g, x, y) { for (const [dx, dy] of [[0, 0], [1, -1], [1, -2], [0, -3], [-1, -4], [-1, -5], [0, -6]]) { px(g, x + dx, y + dy, "#ffffff"); px(g, x + dx + 1, y + dy, "#fffaf0"); } }
function foodCroissant(g, cx, cy) { // about 15 wide, 7 tall, horns down
  const inE = (x, y, ex, ey, rx, ry) => ((x - ex) / rx) ** 2 + ((y - ey) / ry) ** 2 <= 1;
  const body = (x, y) => inE(x, y, cx, cy, 7.4, 3.9) && !inE(x, y, cx, cy + 4.2, 4.2, 3.4);
  for (let y = cy - 5; y <= cy + 5; y++) for (let x = cx - 8; x <= cx + 8; x++) {
    if (!body(x, y)) continue;
    const band = (Math.atan2(cy + 5 - y, x - cx) / Math.PI) * 5.2 + 0.4, f = band - Math.floor(band);
    let c = f < 0.22 ? "#a8672a" : f > 0.6 ? "#f0c078" : "#e0a04a";
    if (!body(x, y + 1)) c = "#8a5220";
    px(g, x, y, c);
  }
}
export function foodPackIcon() {
  const g = img();
  // wall: warm cream with a soft check
  for (let y = 0; y < 44; y++) for (let x = 0; x < 64; x++) px(g, x, y, ((x >> 3) + (y >> 3)) % 2 ? "#f1dcb2" : "#ebd2a2");
  // striped awning with a scalloped edge
  for (let x = 0; x < 64; x++) { const red = (x >> 3) % 2 === 0, c = red ? "#d6312b" : "#fff8f0";
    rect(g, x, 3, 1, 8, c); rect(g, x, 9, 1, 2, shade(c, -0.12));
    const sx = x % 8, drop = sx === 0 || sx === 7 ? 1 : sx === 1 || sx === 6 ? 2 : 3;
    rect(g, x, 11, 1, drop, c); px(g, x, 11 + drop, shade("#ebd2a2", -0.15)); }
  // menu board
  rect(g, 24, 15, 16, 14, "#6e472a"); rect(g, 24, 15, 16, 1, "#8a5f3a"); rect(g, 25, 16, 14, 12, "#2c3a34");
  rect(g, 27, 18, 4, 1, "#fff8f0"); rect(g, 33, 18, 4, 1, "#ffd86a"); rect(g, 27, 21, 6, 1, "#fff8f0"); rect(g, 35, 21, 2, 1, "#ffd86a"); rect(g, 27, 24, 3, 1, "#fff8f0"); rect(g, 33, 24, 4, 1, "#ffd86a");
  // counter: wooden top, teal front with panels
  rect(g, 0, 44, 64, 3, "#c99f6c"); rect(g, 0, 44, 64, 1, "#e0b985"); rect(g, 0, 47, 64, 1, "#7d5a35");
  rect(g, 0, 48, 64, 13, "#2f8f8a");
  for (let x = 5; x < 60; x += 14) { rect(g, x, 50, 12, 9, "#3fa8a2"); rect(g, x, 50, 12, 1, "#63c4be"); rect(g, x, 58, 12, 1, "#237570"); rect(g, x + 11, 50, 1, 9, "#237570"); }
  // two takeaway coffees
  foodSteam(g, 10, 25); foodSteam(g, 20, 23);
  foodCup(g, 6, 28); foodCup(g, 16, 28);
  // croissants on a plate
  ell(g, 34, 43, 10, 1, "#ffffff"); rect(g, 27, 44, 15, 1, "#d9d4c8");
  foodCroissant(g, 31, 39); foodCroissant(g, 38, 40);
  // the groceries (baguette, banana, apple, milk carton), then the paper bag in front of them
  for (let i = 0; i < 18; i++) { const x = 42 + Math.round(i * 0.15), y = 13 + i; rect(g, x, y, 5, 1, i % 5 === 2 ? "#f6e2ae" : "#d9993f"); px(g, x, y, "#eab660"); px(g, x + 4, y, "#a8672a"); }
  rect(g, 43, 12, 3, 1, "#eab660");
  for (let y = 18; y < 31; y++) { const x = y < 21 ? 49 : y < 25 ? 48 : 47, w = y < 20 ? 2 : 3; rect(g, x, y, w, 1, "#f8d030"); px(g, x, y, "#fff0a0"); px(g, x + w - 1, y, "#d9a514"); }
  rect(g, 50, 16, 1, 2, "#6e472a");
  rect(g, 54, 17, 6, 14, "#ffffff"); rect(g, 59, 17, 1, 14, "#b9c6d6"); rect(g, 54, 20, 6, 4, "#3f7fd0"); rect(g, 59, 20, 1, 4, "#2b5fa8"); px(g, 56, 21, "#ffffff"); rect(g, 56, 22, 2, 1, "#ffffff");
  rect(g, 55, 15, 4, 2, "#e3e9f0"); rect(g, 56, 13, 2, 2, "#ffffff"); rect(g, 55, 12, 4, 1, "#93a3b8");
  disc(g, 52, 27, 3, "#d6272b"); px(g, 50, 25, "#ffffff"); px(g, 51, 25, "#f2767a"); rect(g, 54, 26, 1, 4, "#a31a22"); px(g, 52, 23, "#6e472a"); px(g, 53, 22, "#4caf3c"); px(g, 54, 22, "#4caf3c");
  rect(g, 41, 30, 19, 14, "#c8935a"); rect(g, 56, 30, 4, 14, "#a67440"); rect(g, 41, 30, 1, 14, "#dcae78");
  for (let x = 41; x < 60; x += 2) px(g, x, 29, x >= 56 ? "#a67440" : "#c8935a");
  rect(g, 41, 31, 15, 1, "#b58048");
  // a green leaf heart on the bag
  rect(g, 45, 35, 3, 1, "#3f8f3a"); rect(g, 49, 35, 3, 1, "#3f8f3a"); rect(g, 44, 36, 9, 2, "#3f8f3a"); rect(g, 45, 38, 7, 1, "#3f8f3a"); rect(g, 46, 39, 5, 1, "#3f8f3a"); rect(g, 47, 40, 3, 1, "#3f8f3a"); px(g, 48, 41, "#3f8f3a"); px(g, 45, 36, "#5fb24e"); px(g, 46, 36, "#5fb24e");
  frame(g); return toImage(g);
}
