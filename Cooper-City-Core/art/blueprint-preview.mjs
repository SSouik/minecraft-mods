// Draws a picture of every build kit blueprint (Cooper City Town), so a building can be looked at
// without opening the game: the outside, a cutaway of the rooms, every layer from above, and last the placement
// map a player sees on the ground while holding the kit (src/blueprints/layout.ts, colours as in src/kitplacer.ts).
// Run `npm run build` first (it reads the compiled blueprints), then:
//   node Cooper-City-Core/art/blueprint-preview.mjs <folder>      writes <folder>/blueprint_<id>.png
//   ... <folder> --colours    instead: the House Kit's colours, one sheet each for the walls, roofs and front doors
//                             (house_colours_<walls|roof|door>.png, the choices left to right, top to bottom, in the
//                             form's order; the garage house, seen from the front corner)
// The colours are rough guesses from the block ids; the game is the real check.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

const here = dirname(fileURLToPath(import.meta.url));
const { BLUEPRINTS, HOUSE_VARIANTS, WALL_COLOURS, ROOF_COLOURS, DOOR_COLOURS, DEFAULT_COLOURS, paintedBlueprint, sizeOf, charAt, kindOf, inLayout } = await import(pathToFileURL(join(here, "..", "build", "blueprints", "index.js")).href);
const out = process.argv[2] ?? join(tmpdir(), "cooper-city-blueprints");

// ---------- how a block looks: [colour, kind] ----------
// kind: full (a cube), low (a slab-high thing: crops, rugs), small (furniture: a smaller box), post (fence, lamp),
// glass (see-through), hang (hangs from the ceiling)
const LOOKS = [
  [/kit_/, "#c8902a", "full"],
  [/chimney/, "#8a4a3a", "small"],
  [/deepslate_tile/, "#3b3c42", "roof"],
  [/dark_oak_stairs/, "#4a3220", "roof"],
  [/^brick_stairs/, "#b5553a", "roof"],
  [/_roof_block|_roof$|stairs/, "#4d5361", "roof"],
  [/window|glass/, "#9fd4f0", "glass"],
  [/front_door_red/, "#b5332e", "door"],
  [/front_door_black/, "#2b2b31", "door"],
  [/front_door_white/, "#eeeeea", "door"],
  [/front_door_oak/, "#b8935a", "door"],
  [/front_door/, "#9cae8a", "door"],
  [/brick_masonry|brick_block/, "#a5523e", "full"],
  [/white_masonry|quartz/, "#ecebe6", "full"],
  [/stone_masonry|stone_bricks|cobblestone/, "#8f8a82", "full"],
  [/smooth_stone/, "#b9b9b6", "full"],
  // the civic kits (2026-12-28): bank, police and fire stations, mail office, gas station
  [/polished_andesite/, "#9c9e9b", "full"],
  [/iron_block/, "#d8dadc", "full"],
  [/iron_bars/, "#6b6f75", "post"],
  [/yellow_concrete/, "#f0b429", "full"],
  [/red_concrete/, "#a8302a", "full"],
  [/blue_concrete/, "#2f4aa0", "full"],
  [/light_gray_concrete/, "#9c9c94", "full"],
  [/gray_concrete/, "#5b5e63", "full"],
  [/black_concrete/, "#1b1c20", "full"],
  [/fuel_pump/, "#d62828", "small"],
  [/ladder/, "#b8935a", "low"],
  [/iron_chain/, "#55595f", "post"],
  [/mailbox/, "#2f5fb3", "small"],
  [/purple_concrete/, "#6a3a8c", "full"],
  [/dark_oak_stairs/, "#4a3222", "low"],
  [/double_bed_white/, "#e8e4da", "low"],
  [/kitchen_cabinet_blue/, "#3f6fb0", "full"],
  [/bunk_bed_oak/, "#a0784a", "full"],
  [/bookshelf|dresser|wardrobe/, "#7a5a34", "full"],
  [/kitchen_cabinet_walnut/, "#6b4a2f", "full"],
  [/armchair_green/, "#4f8a3c", "small"],
  [/armchair_blue|armchair_light_blue/, "#3f6fb0", "small"],
  [/rug_floor_red|red_wool/, "#b8383a", "full"],
  [/rug_floor_green|green_wool/, "#4f8a3c", "full"],
  [/lime_concrete/, "#5faa1f", "full"],
  [/mangrove_planks/, "#8f3b32", "full"],
  [/white_concrete/, "#f0f0ee", "full"],
  [/light_blue_concrete/, "#5fb4dc", "full"],
  [/yellow_concrete/, "#f0c43a", "full"],
  [/coarse_dirt/, "#77553b", "full"],
  [/^sand$/, "#e3d6a3", "full"],
  [/waterlily/, "#2f8f3a", "pad"],
  [/cauldron/, "#4a4d52", "small"],
  [/dark_oak_planks/, "#4a3220", "full"],
  [/spruce_planks/, "#7a5a34", "full"],
  [/birch_planks/, "#d7c58c", "full"],
  [/oak_planks|crafting_table/, "#b8935a", "full"],
  [/oak_log/, "#6b5232", "full"],
  [/grass_block/, "#6aa84f", "full"],
  [/grass_path/, "#b39a5c", "full"],
  [/farmland/, "#5b3a1e", "full"],
  [/water/, "#3d7fe0", "full"],
  [/dirt/, "#8a6242", "full"],
  [/hay_block/, "#d9b62f", "full"],
  [/melon/, "#5c9e2e", "full"],
  [/pumpkin/, "#e08a1e", "full"],
  [/barrel|composter|chest/, "#8f6a3c", "full"],
  [/poppy/, "#d8332e", "tiny"],
  [/wood_stove/, "#3a3a40", "small"],
  [/single_bed_red/, "#c23a3d", "low"],
  [/wheat/, "#e2c65a", "low"],
  [/carrots/, "#f08a24", "low"],
  [/potatoes/, "#7dbf4a", "low"],
  [/beetroot/, "#b03a5a", "low"],
  [/fence_gate/, "#c8a060", "small"],
  [/fence/, "#b8935a", "post"],
  [/lantern|sconce|chandelier|pendant|ceiling_light/, "#ffd65a", "hang"],
  [/lamp/, "#ffe08a", "post"],
  [/fridge|stove|furnace/, "#c3c7cc", "full"],
  [/kitchen_cabinet_charcoal/, "#4a4d52", "full"],
  [/kitchen_cabinet_oak/, "#b8935a", "full"],
  [/kitchen_cabinet/, "#f2f2ee", "full"],
  [/fireplace/, "#8a4a3a", "full"],
  [/single_bed_light_blue/, "#7ec3ea", "low"],
  [/bunk_bed/, "#b8935a", "small"],
  [/double_bed|single_bed/, "#3f6fb0", "low"],
  [/toilet|sink|bathtub/, "#f4f6f8", "small"],
  [/dresser/, "#9a6a3c", "full"],
  [/couch_blue/, "#3f6fb0", "small"],
  [/armchair_red/, "#c23a3d", "small"],
  [/tv/, "#1d1d23", "small"],
  [/table|nightstand|stool|chair/, "#9a6a3c", "small"],
  [/palm|plant|fig|monstera|herb|bouquet|vase/, "#3f9a45", "post"],
  [/tablet/, "#38d8ff", "low"],
  [/./, "#d98ad0", "tiny"], // counter-top things: toasters, mugs, food
];
function look(entry) {
  const id = entry.id.replace(/^\w+:/, "");
  for (const [re, colour, kind] of LOOKS) if (re.test(id)) return { colour, kind };
}

// ---------- tiny canvas ----------
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const shade = (c, f) => hex(c).map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))));
const image = (w, h, fill) => { const img = { w, h, data: new Uint8Array(w * h * 4) }; for (let i = 0; i < w * h; i++) img.data.set([...hex(fill), 255], i * 4); return img; };
function px(img, x, y, rgb, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const o = (y * img.w + x) * 4;
  for (let i = 0; i < 3; i++) img.data[o + i] = Math.round(rgb[i] * a + img.data[o + i] * (1 - a));
}
const rect = (img, x, y, w, h, rgb, a = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(img, x + i, y + j, rgb, a); };
/** A filled four-corner shape (corners in order). */
function quad(img, pts, rgb, a = 1) {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs = [];
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % 4];
      if (y1 === y2) continue;
      const t = (y + 0.5 - y1) / (y2 - y1);
      if (t >= 0 && t < 1) xs.push(x1 + t * (x2 - x1));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) px(img, x, y, rgb, a);
  }
}

// ---------- the pictures ----------
const TW = 36, TH = 18, BH = 21; // one block: width and height of its top, height of its sides
/** A box in a cell: inset from the cell's edges (0..0.5), from `lo` to `hi` of the block's height. */
function box(img, ox, oy, c, r, l, colour, { inset = 0, lo = 0, hi = 1, alpha = 1 } = {}) {
  const at = (u, v, w) => [ox + (c + u - (r + v)) * (TW / 2), oy + (c + u + r + v) * (TH / 2) - (l + w) * BH];
  const a = inset, b = 1 - inset;
  quad(img, [at(a, b, lo), at(b, b, lo), at(b, b, hi), at(a, b, hi)], shade(colour, -0.18), alpha); // the front (towards the player)
  quad(img, [at(b, b, lo), at(b, a, lo), at(b, a, hi), at(b, b, hi)], shade(colour, -0.36), alpha); // the right side
  quad(img, [at(a, a, hi), at(b, a, hi), at(b, b, hi), at(a, b, hi)], shade(colour, 0.08), alpha); // the top
}
const KINDS = {
  full: {},
  roof: {},
  door: { inset: 0.02 },
  glass: { alpha: 0.5 },
  low: { hi: 0.45 },
  small: { inset: 0.12, hi: 0.7 },
  post: { inset: 0.32, hi: 0.95 },
  tiny: { inset: 0.28, hi: 0.4 },
  hang: { inset: 0.3, lo: 0.45, hi: 1 },
  pad: { inset: 0.15, hi: 0.08 },
};

/** The building seen from the front right, layers 0..top; `open` leaves out the front wall row and what hides the rooms. */
function iso(img, bp, ox, oy, top, hideRow = -1) {
  const [cols, rows] = sizeOf(bp);
  for (let l = 0; l <= top; l++)
    for (let s = 0; s <= cols + rows - 2; s++)
      for (let c = 0; c < cols; c++) {
        const r = s - c;
        if (r < 0 || r >= rows || (r >= hideRow && hideRow >= 0 && l > 0)) continue;
        const entry = bp.palette[charAt(bp, c, r, l)];
        if (!entry) continue;
        const { colour, kind } = look(entry);
        box(img, ox, oy, c, r, l, colour, entry.part && kind !== "glass" && kind !== "door" ? { ...KINDS[kind], lo: 0, hi: kind === "low" ? 0.45 : 1 } : KINDS[kind]);
      }
}

/** One layer from above, the back at the top like the layer maps in the blueprint file. */
function plan(img, bp, x0, y0, layer, cell) {
  const [cols, rows] = sizeOf(bp);
  rect(img, x0 - 1, y0 - 1, cols * cell + 2, rows * cell + 2, hex("#555a66"));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const ch = charAt(bp, c, r, layer);
      const entry = bp.palette[ch];
      rect(img, x0 + c * cell, y0 + r * cell, cell, cell, hex(ch === " " ? "#2b2d33" : "#3b3e46"));
      if (!entry) continue;
      const { colour, kind } = look(entry);
      const k = { full: 0, roof: 0, door: 1, glass: 1, low: 1, small: 2, post: 4, tiny: 4, hang: 4, pad: 3 }[kind];
      rect(img, x0 + c * cell + k, y0 + r * cell + k, cell - 2 * k, cell - 2 * k, hex(colour), entry.part ? 0.6 : 1);
      // which way it faces: a dark bar on its front edge
      const dir = entry.states?.["minecraft:cardinal_direction"];
      const bar = shade(colour, -0.55);
      if (dir === "south") rect(img, x0 + c * cell + k, y0 + (r + 1) * cell - k - 2, cell - 2 * k, 2, bar);
      if (dir === "north") rect(img, x0 + c * cell + k, y0 + r * cell + k, cell - 2 * k, 2, bar);
      if (dir === "west") rect(img, x0 + c * cell + k, y0 + r * cell + k, 2, cell - 2 * k, bar);
      if (dir === "east") rect(img, x0 + (c + 1) * cell - k - 2, y0 + r * cell + k, 2, cell - 2 * k, bar);
    }
  if (layer === bp.kit[2]) rect(img, x0 + bp.kit[0] * cell + cell / 2 - 2, y0 + bp.kit[1] * cell + cell / 2 - 2, 4, 4, hex("#ffffff"));
  if (layer === bp.worker.spot[2] && bp.worker.job !== "none") rect(img, x0 + bp.worker.spot[0] * cell + cell / 2 - 2, y0 + bp.worker.spot[1] * cell + cell / 2 - 2, 4, 4, hex("#ff4fd8"));
}

/** The placement map: what kitplacer.ts draws on the ground (a tile per column, yard as a small dot). */
const MAP_COLOURS = { wall: "#ffffff", door: "#ffd11a", window: "#4de6ff", floor: "#cc8038", path: "#f2e099", field: "#4dcc33", water: "#2666ff", pen: "#ff8cbf", yard: "#d9d9d9" };
function map(img, bp, x0, y0, cell) {
  const [cols, rows] = sizeOf(bp);
  rect(img, x0 - 2, y0 - 2, cols * cell + 4, rows * cell + 4, hex("#33ff4d")); // the outline
  rect(img, x0, y0, cols * cell, rows * cell, hex("#4a7a3a")); // grass under the map
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!inLayout(bp, c, r)) continue; // ground the building leaves alone: no tile (just grass)
      const kind = kindOf(bp, c, r);
      const k = kind === "yard" ? Math.round(cell * 0.37) : 2;
      rect(img, x0 + c * cell + k, y0 + r * cell + k, cell - 2 * k, cell - 2 * k, hex(MAP_COLOURS[kind]));
    }
}

function picture(bp) {
  const [cols, rows, layers] = sizeOf(bp);
  const isoW = (cols + rows) * (TW / 2) + 24, isoH = Math.ceil((cols + rows) * (TH / 2)) + layers * BH + 24;
  const cell = 22, planW = cols * cell + 12, planH = rows * cell + 12;
  const plans = layers + 1; // every layer, then the placement map
  const perRow = Math.max(1, Math.min(plans, Math.floor(((layers > 10 ? 3 : 2) * isoW) / planW)));
  // A house with an upstairs: a third picture, the upstairs rooms (cut off above their walls, without the front wall).
  const upstairs = layers > 10 ? 6 : 0;
  const views = upstairs ? 3 : 2;
  const img = image(Math.max(views * isoW, perRow * planW) + 12, isoH + Math.ceil(plans / perRow) * planH + 12, "#2b2d33");
  const oy = layers * BH + 12;
  iso(img, bp, rows * (TW / 2) + 12, oy, layers - 1);
  // the rooms: up to the top of the walls' second layer, without the front wall
  const lastRow = bp.layers[1].findLastIndex((row) => /[^ .]/.test(row));
  iso(img, bp, isoW + rows * (TW / 2) + 12, oy, Math.min(2, layers - 1), bp.kit[1] === lastRow ? lastRow : bp.kit[1]);
  if (upstairs) iso(img, bp, 2 * isoW + rows * (TW / 2) + 12, oy, upstairs, bp.kit[1] === lastRow ? lastRow : bp.kit[1]);
  for (let l = 0; l < layers; l++) plan(img, bp, 12 + (l % perRow) * planW, isoH + 6 + Math.floor(l / perRow) * planH, l, cell);
  map(img, bp, 12 + (layers % perRow) * planW, isoH + 6 + Math.floor(layers / perRow) * planH, cell);
  return img;
}

// ---------- PNG ----------
function encodePng({ w, h, data }) {
  const table = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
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

mkdirSync(out, { recursive: true });
if (process.argv.includes("--colours")) {
  const base = HOUSE_VARIANTS.house_garage;
  const [cols, rows, layers] = sizeOf(base);
  const w = (cols + rows) * (TW / 2) + 24, h = Math.ceil((cols + rows) * (TH / 2)) + layers * BH + 24;
  const sheets = {
    walls: Object.keys(WALL_COLOURS).map((walls) => ({ ...DEFAULT_COLOURS, walls })),
    roof: Object.keys(ROOF_COLOURS).flatMap((roof) => [{ ...DEFAULT_COLOURS, roof }, { ...DEFAULT_COLOURS, walls: "white_painted", roof }]),
    door: Object.keys(DOOR_COLOURS).map((door) => ({ ...DEFAULT_COLOURS, door })),
  };
  for (const [name, list] of Object.entries(sheets)) {
    const perRow = name === "roof" ? 2 : 4;
    const img = image(perRow * w, Math.ceil(list.length / perRow) * h, "#2b2d33");
    list.forEach((colours, i) => iso(img, paintedBlueprint(base, colours), (i % perRow) * w + rows * (TW / 2) + 12, Math.floor(i / perRow) * h + layers * BH + 12, layers - 1));
    const file = join(out, `house_colours_${name}.png`);
    writeFileSync(file, encodePng(img));
    console.log(file);
  }
  process.exit(0);
}
// The kits' buildings, and the House with its options (a garage, a driveway for the car).
for (const bp of [...Object.values(BLUEPRINTS), ...Object.values(HOUSE_VARIANTS)]) {
  const file = join(out, `blueprint_${bp.id}.png`);
  writeFileSync(file, encodePng(picture(bp)));
  console.log(file);
}
