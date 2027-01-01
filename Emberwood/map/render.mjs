// Emberwood: a top-down picture of the Hushwood from the map plan (plan.mjs): what you'd see looking
// straight down, shaded by height, with the camp, the four hideouts and the edge marked.
// renderMap(plan, scale) returns PNG bytes. Own tiny PNG writer (zlib from Node).
import { deflateSync } from "node:zlib";
import * as L from "../build/hushwood.js";
import { BOTTOM_Y, HALF, PALETTE, TOP_Y } from "./plan.mjs";

const COLORS = {
  bedrock: [40, 40, 40],
  stone: [128, 128, 128],
  dirt: [134, 96, 67],
  grass_block: [92, 148, 58],
  podzol: [90, 63, 30],
  coarse_dirt: [119, 85, 59],
  coal_ore: [35, 35, 35],
  gravel: [136, 126, 126],
  sand: [219, 207, 163],
  mossy_cobblestone: [90, 110, 80],
  water: [52, 92, 196],
  oak_log: [102, 81, 50],
  birch_log: [216, 215, 210],
  spruce_log: [58, 37, 16],
  dark_oak_log: [60, 46, 26],
  oak_leaves: [56, 118, 36],
  birch_leaves: [110, 150, 70],
  spruce_leaves: [46, 82, 50],
  dark_oak_leaves: [32, 74, 22],
  short_grass: [100, 160, 64],
  fern: [80, 140, 56],
  dandelion: [240, 220, 40],
  poppy: [210, 40, 30],
  cornflower: [80, 110, 220],
  oxeye_daisy: [235, 235, 225],
  azure_bluet: [200, 220, 240],
  sweet_berry_bush: [150, 40, 60],
  brown_mushroom: [150, 110, 80],
  red_mushroom: [200, 40, 40],
};
const colorOf = PALETTE.map((p) => COLORS[p.id.replace("minecraft:", "")] ?? [255, 0, 255]);

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** PNG bytes: one map block = `scale` x `scale` pixels, north up. */
export function renderMap(plan, scale = 3) {
  const side = HALF * 2;
  const W = side * scale;
  const rgb = Buffer.alloc(W * W * 3);
  const put = (px, py, c) => {
    if (px < 0 || py < 0 || px >= W || py >= W) return;
    const o = (py * W + px) * 3;
    rgb[o] = c[0];
    rgb[o + 1] = c[1];
    rgb[o + 2] = c[2];
  };
  const block = (x, z, c) => {
    for (let i = 0; i < scale; i++) for (let j = 0; j < scale; j++) put((x + HALF) * scale + i, (z + HALF) * scale + j, c);
  };
  // The void: dark fog.
  for (let p = 0; p < W * W; p++) rgb.set([24, 28, 32], p * 3);
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      let top = -1;
      for (let y = TOP_Y; y >= BOTTOM_Y; y--) {
        if (plan.get(x, y, z) !== 0) {
          top = y;
          break;
        }
      }
      if (top < 0) continue;
      const b = plan.get(x, top, z);
      // Light from the north-west: brighter when higher than the neighbour to the north-west.
      let shade = 1 + (top - L.GROUND_Y) * 0.025;
      for (let y = TOP_Y; y >= BOTTOM_Y; y--)
        if (plan.get(x - 1, y, z - 1) !== 0) {
          shade += y < top ? 0.1 : y > top ? -0.12 : 0;
          break;
        }
      const c = colorOf[b].map((v) => Math.max(0, Math.min(255, Math.round(v * shade))));
      block(x, z, c);
    }
  const ring = (cx, cz, r, c, dash = 0) => {
    const steps = Math.ceil(r * scale * 7);
    for (let i = 0; i < steps; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      const a = (i / steps) * Math.PI * 2;
      const px = Math.round((cx + HALF + 0.5 + Math.cos(a) * r) * scale);
      const py = Math.round((cz + HALF + 0.5 + Math.sin(a) * r) * scale);
      for (let t = -1; t <= 1; t++) put(px + t, py, c), put(px, py + t, c);
    }
  };
  ring(L.MAP_CENTER.x, L.MAP_CENTER.z, L.EDGE_RADIUS, [230, 60, 60], 6);
  // Camp: an orange disc; hideouts: yellow rings with the job's initial colour dot.
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (dx * dx + dz * dz <= 9) block(L.MAP_CENTER.x + dx, L.MAP_CENTER.z + dz, [255, 140, 20]);
  ring(L.MAP_CENTER.x, L.MAP_CENTER.z, 8, [255, 200, 80]);
  const jobColors = [[170, 90, 40], [120, 200, 80], [90, 120, 230], [200, 160, 60]];
  L.HIDEOUTS.forEach((h, i) => {
    ring(h.x, h.z, 4, [255, 235, 60]);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) block(h.x + dx, h.z + dz, jobColors[i]);
  });
  return png(W, W, rgb);
}
