// Pack icons of the Cooper City add-ons, drawn on a 64x64 grid and written at 128x128.
// Every one shares frame(): a warm wood border with a little gold roof badge, so the
// add-ons read as one family in the pack list. Used by make-textures.mjs.
// Core (2026-12-22, picked by the kids): a dollhouse, front open, one room per add-on
// (kitchen, bathroom, living room, bedroom, game room in the attic, brick chimney for Building).
// Kitchen (2026-12-22, picked by the kids): the big frying pan.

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
