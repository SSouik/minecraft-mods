// Water: colours and looks for art/make-textures.mjs, plus the Tide Trident's icon, held model and thrown model. Fields: see AGENTS.md in this folder.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]
const COLOURS = ["#0c2a5c", "#1f63c4", "#3f8ff0", "#8cc8ff", "#e8f6ff"];
// Power icon: water droplet.
const ICON = {
  outline: true,
  grid: [
    "...2...",
    "..222..",
    ".22222.",
    ".24222.",
    "2243222",
    "2232222",
    "2222222",
    ".22222.",
    "..222..",
  ],
};
// ===== Tide Trident (elem:water_trident) =====
// Weapon icon (16x16): a three-pronged trident held diagonally like vanilla tools (butt bottom-left, prongs top-right).
// Aqua prongs with foam-white tips (the middle one longest), a crossbar with a gold middle whose ends curl outward and back
// like breaking waves (foam on the crest), a gold-and-lapis collar, a deep blue shaft with aqua wraps, a gold butt cap.
// No outline in the grid: TRIDENT_OUTLINE is drawn round the shape by tridentIcon() (as the Wind Glaive).
// W foam white, F pale foam, A aqua, B blue, D deep blue, G gold, L lapis; shaft: l light, s shade, R aqua wrap, r wrap shade, K dark cap
const TRIDENT = [
  "...............W",
  "..........W...W.",
  ".........A...A..",
  "......W.A...A...",
  ".....F.B...A....",
  ".....A..B.A...W.",
  "......D..G...A..",
  "........GLB.A...",
  ".......ls..B....",
  "......Rr.D..W...",
  ".....ls...AF....",
  "....ls..........",
  "...Rr...........",
  "..ls............",
  ".ls.............",
  "GK..............",
];
const TRIDENT_COLOURS = {
  W: "#ffffff", F: "#c8f4ff", A: "#3fd8e8", B: "#2f7fe0", D: "#1a4fb0", G: "#f2c23a", L: "#2346a8",
  l: "#3a78d8", s: "#1d47a0", R: "#5fe8f0", r: "#2fb4d0", K: "#b08420",
};
const TRIDENT_OUTLINE = "#0a1f48";
function tridentIcon() {
  const img = new Img(16, 16);
  const filled = (x, y) => y >= 0 && y < 16 && x >= 0 && x < 16 && TRIDENT[y][x] !== ".";
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (filled(x, y)) img.set(x, y, TRIDENT_COLOURS[TRIDENT[y][x]]);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) img.set(x, y, TRIDENT_OUTLINE);
    }
  return img;
}

// ===== Tide Trident held model (packs/RP/attachables/water_trident.json): the trident in 3D, in the hand =====
// Same frame as the Icicle Spear (art/elements/ice.mjs) and vanilla geometry.trident: one bone "weapon", pivot 0, 24, 0,
// shaft along +y, head at the top, the hand round the grip y 2..10; it shares animations/elem_weapon.animation.json.
// Symmetric (three prongs in one flat plane like the vanilla trident), so no "turn" bone.
// Round parts: [part, bottom y, height, thickness (x = z), paint].
const TRIDENT_ROUND = [
  ["butt_tip", -7, 1, 0.5, "gold"],
  ["butt", -6, 2, 1.5, "lapis"],
  ["butt_ring", -4, 1, 1.5, "gold"],
  ["shaft", -3, 22, 1, "shaft"],
  ["grip", 2, 8, 1.5, "wrap"],
  ["grip_ring_low", 1, 1, 1.75, "gold"],
  ["grip_ring_high", 10, 1, 1.75, "gold"],
  ["collar", 19, 2, 2, "lapis"],
];
// The head, seen from the front: one character per pixel, x -8.5..8.5 (the middle column sits on the shaft), top row
// first, the bottom row at TRIDENT_HEAD_Y. Each row's runs become flat cubes (TRIDENT_HEAD_THICK) whose front and back
// show these pixels. Three prongs (the middle one longest, foam tips), a crossbar, and at each end of it a wave that
// curls outward and back down with a foam crest.
const TRIDENT_HEAD = [
  "........W........",
  ".......WAW.......",
  "...W...AAB...W...",
  "..WAW..AAB..WAB..",
  "...AB..ABD..AD...",
  "...AB...A...AD...",
  "...AB...A...AD...",
  "...AB...A...AD...",
  "...AB...A...AD...",
  "WW.AB...A...AD.WW",
  "A.FAB...A...ADF.A",
  "B..BB...A...BB..B",
  "BBBBBBBLGLBBBBBBB",
  ".DDDDDDLGLDDDDDD.",
  ".......GGG.......",
];
const TRIDENT_HEAD_Y = 21;
const TRIDENT_HEAD_THICK = 1;
const HEAD_PAL = { W: "#ffffff", F: "#c8f4ff", A: "#3fd8e8", B: "#2f7fe0", D: "#1a4fb0", G: "#f2c23a", L: "#2346a8" };
// Darker copies for the head's sides, tops and bottoms.
const HEAD_SIDE = { W: "#c8f4ff", F: "#9fe4f4", A: "#2fb4d0", B: "#1d5fc0", D: "#133c8c", G: "#c8951c", L: "#1a3584" };
const TRIDENT_SHADES = {
  // [north, east, south, west] sides, [up, down]
  gold: [["#ffd95a", "#f2c23a", "#d9a52a", "#b08420"], ["#fff0a0", "#9a7018"]],
  lapis: [["#3a62c8", "#2346a8", "#1d3a90", "#152c70"], ["#5a82e0", "#152c70"]],
  shaft: [["#3a78d8", "#2f68c4", "#1d47a0", "#163a88"], ["#5a92e8", "#163a88"]],
  wrap: [["#3a78d8", "#2f68c4", "#1d47a0", "#163a88"], ["#5a92e8", "#163a88"]],
};
const WAVE_WRAP = ["#5fe8f0", "#2fb4d0"]; // aqua wraps on the shaft and grip: lit, shaded
const TRIDENT_TEX_W = 128, TRIDENT_TEX_H = 32;
function tridentCubes() {
  const cubes = TRIDENT_ROUND.map(([name, y, h, s, paint]) => ({ name, origin: [-s / 2, y, -s / 2], size: [s, h, s], paint }));
  TRIDENT_HEAD.forEach((row, r) => {
    const y = TRIDENT_HEAD_Y + TRIDENT_HEAD.length - 1 - r;
    for (let x = 0; x < row.length; ) {
      if (row[x] === ".") {
        x++;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] !== ".") end++;
      const half = row.length / 2;
      cubes.push({ name: `head_${y}_${x}`, origin: [x - half, y, -TRIDENT_HEAD_THICK / 2], size: [end - x, 1, TRIDENT_HEAD_THICK], paint: "head", pixels: row.slice(x, end) });
      x = end;
    }
  });
  return cubes;
}
// Every cube's six faces on the texture: four side strips side by side, then the top and bottom squares (as the spear).
function tridentLayout() {
  let u = 0, v = 0, rowH = 0;
  return tridentCubes().map((cube) => {
    const [sx, h, sz] = cube.size;
    const wx = Math.max(1, Math.round(sx)), wz = Math.max(1, Math.round(sz)), hh = Math.max(1, Math.round(h));
    const width = 2 * (wx + wz) + wx * 2;
    if (u + width > TRIDENT_TEX_W) (u = 0), (v += rowH), (rowH = 0);
    const faces = {
      north: [u, v, wx, hh],
      east: [u + wx, v, wz, hh],
      south: [u + wx + wz, v, wx, hh],
      west: [u + 2 * wx + wz, v, wz, hh],
      up: [u + 2 * (wx + wz), v, wx, wz],
      down: [u + 2 * (wx + wz) + wx, v, wx, wz],
    };
    u += width;
    rowH = Math.max(rowH, hh, wz);
    if (v + Math.max(hh, wz) > TRIDENT_TEX_H) throw new Error("trident model texture too small");
    return { cube, faces };
  });
}
function tridentGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_water_trident", texture_width: TRIDENT_TEX_W, texture_height: TRIDENT_TEX_H },
        bones: [
          {
            name: "weapon",
            binding: "q.item_slot_to_bone_name(c.item_slot)",
            pivot: [0, 24, 0],
            cubes: tridentLayout().map(({ cube, faces }) => ({
              origin: cube.origin,
              size: cube.size,
              uv: Object.fromEntries(Object.entries(faces).map(([f, [u, v, w, h]]) => [f, { uv: [u, v], uv_size: [w, h] }])),
            })),
          },
        ],
      },
    ],
  };
}
// The thrown Tide Trident (entity elem:thrown_trident, 2026-12-23): the same cubes laid flat, prongs to the front (-z,
// like the icicle) and the middle at the model's centre, shaft 2 px up. Turning y into -z also moves the faces: the
// old up face is now north, down south, north down, south up; east and west stay. No binding (not held).
const THROWN_FACE = { up: "north", down: "south", north: "down", south: "up", east: "east", west: "west" };
function tridentThrownGeometry() {
  const layout = tridentLayout();
  const ys = layout.flatMap(({ cube }) => [cube.origin[1], cube.origin[1] + cube.size[1]]);
  const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_water_trident_thrown",
          texture_width: TRIDENT_TEX_W,
          texture_height: TRIDENT_TEX_H,
          visible_bounds_width: 4,
          visible_bounds_height: 2,
          visible_bounds_offset: [0, 0.5, 0],
        },
        bones: [
          {
            name: "trident",
            pivot: [0, 2, 0],
            cubes: layout.map(({ cube, faces }) => {
              const [ox, oy, oz] = cube.origin;
              const [sx, sy, sz] = cube.size;
              return {
                origin: [ox, oz + 2, mid - (oy + sy)],
                size: [sx, sz, sy],
                uv: Object.fromEntries(Object.entries(faces).map(([f, [u, v, w, h]]) => [THROWN_FACE[f], { uv: [u, v], uv_size: [w, h] }])),
              };
            }),
          },
        ],
      },
    ],
  };
}
// Paint: head runs show their pixels on the front (north) and back (south, mirrored), the darker copy elsewhere; the shaft
// and grip get aqua wraps winding round (a stripe that steps one row per face), with a foam fleck now and then.
function tridentTexture() {
  const img = new Img(TRIDENT_TEX_W, TRIDENT_TEX_H);
  tridentLayout().forEach(({ cube, faces }) => {
    ["north", "east", "south", "west", "up", "down"].forEach((f, k) => {
      const [u, v, w, h] = faces[f];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let c;
          if (cube.paint === "head") {
            const px = cube.pixels;
            if (k === 0) c = HEAD_PAL[px[x]];
            else if (k === 2) c = HEAD_PAL[px[px.length - 1 - x]];
            else if (k === 1) c = HEAD_SIDE[px[px.length - 1]];
            else if (k === 3) c = HEAD_SIDE[px[0]];
            else c = HEAD_SIDE[px[Math.min(px.length - 1, x)]];
          } else {
            const [sides, [up, down]] = TRIDENT_SHADES[cube.paint];
            c = k < 4 ? sides[k] : k === 4 ? up : down;
            if (k < 4 && (cube.paint === "shaft" || cube.paint === "wrap")) {
              const period = cube.paint === "wrap" ? 3 : 5;
              if ((y + k) % period === 0) c = WAVE_WRAP[k < 2 ? 0 : 1];
              else if (cube.paint === "shaft" && speck(u + x, v + y, 11) % 13 === 0) c = "#c8f4ff";
            }
          }
          img.set(u + x, v + y, c);
        }
    });
  });
  return img;
}
// For checking the art: the texture and a flat front view of the model (north faces), for any scale.
export function tridentPreview(scale = 8) {
  const tex = tridentTexture();
  const layout = tridentLayout();
  const X0 = -10, X1 = 10, Y0 = -8, Y1 = 37;
  const view = new Img((X1 - X0) * scale, (Y1 - Y0) * scale);
  view.rect(0, 0, view.w, view.h, "#20262c");
  const order = [...layout].sort((a, b) => a.cube.size[2] - b.cube.size[2]); // thicker in front
  for (const { cube, faces } of order) {
    const [u, v, w, h] = faces.north;
    const [ox, oy] = cube.origin;
    const [sx, sy] = cube.size;
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor(((sy * scale - 1 - py) / (sy * scale)) * h)));
        view.set(Math.round((ox - X0) * scale + px), Math.round((Y1 - oy - sy) * scale + py), c);
      }
  }
  const big = new Img(tex.w * scale, tex.h * scale);
  big.rect(0, 0, big.w, big.h, "#20262c");
  big.blit(tex, 0, 0, scale);
  const icon = new Img(16 * 16, 16 * 16);
  icon.rect(0, 0, icon.w, icon.h, "#8b8b8b");
  icon.blit(tridentIcon(), 0, 0, 16);
  return { texture: big, front: view, icon };
}

const CAPE = { base: "#1f63c4", shade: "#1a56ad", lining: "#0c2a5c", trim: "#8cc8ff", hi: "#3f8ff0", hi2: "#e8f6ff" };

// Tidal wave blocks (elem:wave_water, 2026-12-23): see-through blue water with lighter ripple bands on the sides, and
// white foam on the top face (the wave's crest).
function waveWaterTexture() {
  const img = new Img(16, 16);
  const body = [[40, 110, 220, 165], [52, 126, 232, 160], [34, 98, 205, 170]];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const band = Math.round(2.2 * Math.sin((x + y * 0.3) / 2.6)) + 4 + ((y >> 2) << 2);
      const deep = y > 11 ? [26, 80, 185, 185] : null;
      img.set(x, y, deep ?? body[speck(x, y, 9) % 3]);
      if (y % 4 === band % 4 && speck(x, y, 3) % 5 !== 0) img.set(x, y, [140, 205, 255, 175]);
    }
  // foam flecks along the top edge
  for (let x = 0; x < 16; x++) if (speck(x, 0, 4) % 3 !== 0) img.set(x, 0, [235, 248, 255, 215]);
  for (let x = 0; x < 16; x++) if (speck(x, 1, 4) % 4 === 0) img.set(x, 1, [210, 238, 255, 200]);
  return img;
}

function waveFoamTexture() {
  const img = new Img(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const r = speck(x, y, 11) % 7;
      img.set(x, y, r < 3 ? [245, 252, 255, 225] : r < 5 ? [205, 235, 255, 205] : [120, 190, 250, 180]);
    }
  return img;
}

export default {
  id: "water",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:water_trident ("<id>_<weapon>"), icon textures/items/water_trident.png.
  weapon: "trident",
  weaponIcon: tridentIcon,
  cape: CAPE,
  // rows of waves, lighter at the top
  capePattern(x, y, c) {
    for (const [y0, phase] of [[3, 0], [8, 3], [13, 1]]) {
      const crest = (x + phase) % 5;
      if (y === y0 && crest !== 4) return crest === 1 ? c.hi2 : c.trim;
      if (y === y0 - 1 && crest === 1) return c.hi2;
      if (y === y0 + 1) return c.hi;
    }
    if (y === 15) return c.trim;
    return null;
  },
  capeIcon: { outline: COLOURS[0], badge: COLOURS[4], hem: [COLOURS[3], COLOURS[4]] },
  emblem: ["........", "...22...", "..2332..", "..2232..", "..1221..", "...11...", "........"],
  eyes: ["#1f8cff", "#8cd6ff"],
  // Extra files only Water has: the Tide Trident's held model (attachable elem:water_trident) and the tidal wave's block textures.
  extras() {
    savePng(tridentTexture(), path.join(RP, "textures", "models", "elem_water_trident.png"));
    saveJson(tridentGeometry(), path.join(RP, "models", "entity", "elem_water_trident.geo.json"));
    saveJson(tridentThrownGeometry(), path.join(RP, "models", "entity", "elem_water_trident_thrown.geo.json"));
    savePng(waveWaterTexture(), path.join(RP, "textures", "blocks", "wave_water.png"));
    savePng(waveFoamTexture(), path.join(RP, "textures", "blocks", "wave_foam.png"));
  },
};
