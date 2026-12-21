// The hooded cape, the armour and the glowing eyes, drawn for any element.
// Each drawer takes an element spec from art/elements/<id>.mjs (see elements/AGENTS.md for its fields):
//   colours (outline -> core), cape (base, shade, lining, trim, hi, hi2, ...), capePattern(x, y, c),
//   capeIcon ({ outline, badge, hem }), emblem (7 rows of 8), eyes ([outer, inner]).
import { Img, fromGrid, speck } from "./lib.mjs";

// ===== hooded capes (one per element) =====
// Worn model: one geometry shared by all capes (written to RP/models/entity/elem_cape.geo.json).
// Bones "body" and "head" have the same names as the player's bones, so the game moves them with the player
// (like vanilla armor and the elytra). Our cubes hang on child bones with our own names.
// Coordinates are model pixels: the player's head is x -4..4, y 24..32, z -4..4 (front of the face = -z);
// the body is x -4..4, y 12..24, z -2..2 (back = +z).
const CAPE_TEX_W = 64, CAPE_TEX_H = 64;
const CAPE_CUBES = {
  // A cape 10 wide, 16 long, 1 thick, just behind the back (the skin's jacket layer ends at z 2.25).
  elem_cape: [{ name: "cape", origin: [-5, 8, 2.5], size: [10, 16, 1], uv: [0, 0] }],
  // The hood: a box 11 wide around the head (1.5 pixels bigger than the head on every side, outside a helmet),
  // open at the front so the face stays visible. Rim = a band over the forehead.
  elem_hood: [
    { name: "hood_top", origin: [-5.5, 32.5, -5.5], size: [11, 1, 11], uv: [0, 18] },
    { name: "hood_back", origin: [-4.5, 23.5, 4.5], size: [9, 9, 1], uv: [0, 31] },
    { name: "hood_side_r", origin: [-5.5, 23.5, -5.5], size: [1, 9, 11], uv: [22, 31] },
    { name: "hood_side_l", origin: [4.5, 23.5, -5.5], size: [1, 9, 11], uv: [40, 0] },
    { name: "hood_rim", origin: [-4.5, 31.5, -5.5], size: [9, 1, 1], uv: [24, 0] },
  ],
};
export function capeGeometry() {
  const cubes = (list) => list.map(({ origin, size, uv }) => ({ origin, size, uv }));
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_cape",
          texture_width: CAPE_TEX_W,
          texture_height: CAPE_TEX_H,
          visible_bounds_width: 2,
          visible_bounds_height: 2.5,
          visible_bounds_offset: [0, 1.25, 0],
        },
        bones: [
          { name: "body", pivot: [0, 24, 0] },
          // Pivot at the top edge of the cape, so the animation swings it out from the shoulders.
          { name: "elem_cape", parent: "body", pivot: [0, 24, 2.5], cubes: cubes(CAPE_CUBES.elem_cape) },
          { name: "head", parent: "body", pivot: [0, 24, 0] },
          { name: "elem_hood", parent: "head", pivot: [0, 24, 0], cubes: cubes(CAPE_CUBES.elem_hood) },
        ],
      },
    ],
  };
}

// Box UV: where each face of a cube sits in the texture (same layout as skins and armor).
// up = +y, down = -y, north = -z (front), south = +z (back), xneg = -x side, xpos = +x side.
function boxFaces([u, v], [w, h, d]) {
  return {
    up: [u + d, v, w, d],
    down: [u + d + w, v, w, d],
    xneg: [u, v + d, d, h],
    north: [u + d, v + d, w, h],
    xpos: [u + d + w, v + d, d, h],
    south: [u + 2 * d + w, v + d, w, h],
  };
}

// The texture: cape (outside pattern, inside lining) and hood (cloth with a trimmed edge around the face).
export function capeTexture(el) {
  const c = el.cape;
  const img = new Img(CAPE_TEX_W, CAPE_TEX_H);
  const used = new Img(CAPE_TEX_W, CAPE_TEX_H); // to catch overlapping UVs
  const cloth = (x, y, n) => (speck(x, y, n) % 9 === 0 ? c.shade : c.base);
  const face = ([fu, fv, fw, fh], paint) => {
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        if (used.get(fu + x, fv + y)[3]) throw new Error(`cape UV overlap at ${fu + x},${fv + y}`);
        used.set(fu + x, fv + y, "#ffffff");
        img.set(fu + x, fv + y, paint(x, y, fw, fh));
      }
  };
  for (const cubes of Object.values(CAPE_CUBES))
    for (const cube of cubes) {
      const f = boxFaces(cube.uv, cube.size);
      const n = cube.name;
      if (n === "cape") {
        face(f.south, (x, y) => el.capePattern(x, y, c) ?? cloth(x, y, 1));
        face(f.north, (x, y) => (speck(x, y, 2) % 11 === 0 ? c.shade : c.lining));
        for (const k of ["up", "down", "xneg", "xpos"]) face(f[k], () => c.trim);
      } else if (n === "hood_rim") {
        for (const k of Object.keys(f)) face(f[k], () => c.trim);
      } else if (n === "hood_top") {
        face(f.up, (x, y) => (x === 5 ? c.trim : cloth(x, y, 3))); // a stripe over the top
        face(f.down, () => c.lining);
        face(f.north, () => c.trim);
        for (const k of ["south", "xneg", "xpos"]) face(f[k], (x, y) => cloth(x, y, 4));
      } else if (n === "hood_back") {
        face(f.south, (x, y, w, h) => (y === h - 1 ? c.trim : cloth(x, y, 5)));
        face(f.north, () => c.lining);
        for (const k of ["up", "down", "xneg", "xpos"]) face(f[k], () => c.trim);
      } else {
        // hood sides: the column next to the face is the trim, so the face is framed; bottom row trim too
        // -x face: the front (-z) end is on its right; +x face: on its left.
        face(f.xneg, (x, y, w, h) => (x === w - 1 || y === h - 1 ? c.trim : cloth(x, y, 6)));
        face(f.xpos, (x, y, w, h) => (x === 0 || y === h - 1 ? c.trim : cloth(x, y, 7)));
        for (const k of ["up", "down", "north", "south"]) face(f[k], () => c.trim);
      }
    }
  return img;
}

// Item icon (16x16): a hooded cape seen from the front, open hood, element trim along the hem and a small badge.
// o outline, b cloth, d fold, s inside of the hood (dark), t trim, e badge
const CAPE_ICON = [
  "................",
  "......oooo......",
  ".....obbbbo.....",
  "....obbbbbbo....",
  "....obssssbo....",
  "....obssssbo....",
  "....obbssbbo....",
  "...obtbbbbtbo...",
  "..obbtbeebtbbo..",
  "..obdtbeebtdbo..",
  ".obbdtbbbbtdbbo.",
  ".obdbtbbbbtbdbo.",
  ".obdbtbbbbtbdbo.",
  ".obdbtbbbbtbdbo.",
  ".ottttttttttttto",
  "..oooooooooooo..",
];
export function capeIcon(el) {
  const c = el.cape;
  const e = el.capeIcon;
  const img = new Img(16, 16);
  CAPE_ICON.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = {
        o: e.outline,
        b: c.base,
        d: c.shade === c.base ? c.lining : c.shade,
        s: c.lining,
        t: y === 14 ? e.hem[x % 2] : c.trim,
        e: e.badge,
      }[ch];
      if (col) img.set(x, y, col);
    }),
  );
  return img;
}

// ===== glowing eyes (drawn with the hood, coloured by the power in your hand) =====
// Two flat 2x1 pixel planes in front of the usual eye row of a skin (face row 4 from the top = model y 27..28,
// face columns 1-2 and 5-6 = model x -3..-1 and 1..3), just in front of the skin's hat layer (z -4.5).
// One geometry; one tiny texture per element; the render controller picks one with a texture array.
const EYE_TEX_W = 8, EYE_TEX_H = 4;
const EYE_Z = -4.55; // in front of the face (-4) and of the hat layer (-4.5)
const EYE_CUBES = [
  // zero-depth cubes (vanilla does this too, e.g. armadillo ears [2, 5, 0]); box UV: north face at uv, south at uv + 2
  { name: "eye_r", origin: [-3, 27, EYE_Z], size: [2, 1, 0], uv: [0, 0] },
  { name: "eye_l", origin: [1, 27, EYE_Z], size: [2, 1, 0], uv: [0, 2] },
];
export function eyesGeometry() {
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.elem_eyes",
          texture_width: EYE_TEX_W,
          texture_height: EYE_TEX_H,
          visible_bounds_width: 2,
          visible_bounds_height: 2.5,
          visible_bounds_offset: [0, 1.25, 0],
        },
        bones: [
          { name: "body", pivot: [0, 24, 0] },
          { name: "head", parent: "body", pivot: [0, 24, 0] },
          { name: "elem_eyes", parent: "head", pivot: [0, 24, 0], cubes: EYE_CUBES.map(({ origin, size, uv }) => ({ origin, size, uv })) },
        ],
      },
    ],
  };
}
// Eye colours: [outer pixel, inner pixel] (inner = next to the nose), from the element spec's `eyes`.
export function eyesTexture(el) {
  const [outer, inner] = el.eyes;
  const img = new Img(EYE_TEX_W, EYE_TEX_H);
  // Row 0 = eye_r (north face u 0-1, south face u 2-3), row 2 = eye_l. Each eye: one element pixel and one lighter
  // pixel, mirrored between the two eyes so the light pixels sit side by side.
  for (const v of [0, 2]) {
    img.set(0, v, v === 0 ? outer : inner);
    img.set(1, v, v === 0 ? inner : outer);
    img.set(2, v, v === 0 ? inner : outer);
    img.set(3, v, v === 0 ? outer : inner);
  }
  return img;
}

// ===== element armour: chestplate, pants, boots (vanilla armour geometry, 64x32 classic layout) =====
// Layer 1 (`<element>_armor_1.png`): chestplate (body + arms) and boots (bottom of the legs).
// Layer 2 (`<element>_armor_2.png`): pants (waist + legs). Same colours and motifs as the capes.
const ARMOR_W = 64, ARMOR_H = 32;
const A_BODY = boxFaces([16, 16], [8, 12, 4]);
const A_ARM = boxFaces([40, 16], [4, 12, 4]);
const A_LEG = boxFaces([0, 16], [4, 12, 4]);
const SIDE_FACES = ["xneg", "north", "xpos", "south"];
function paintFace(img, [fu, fv, fw, fh], fn) {
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      const col = fn(x, y, fw, fh);
      if (col) img.set(fu + x, fv + y, col);
    }
}
// Chest emblem: a superhero shield (8x7) on the front of the chestplate, rows 1-7.
// t = shield edge (cape trim), b = shield inside (cape lining); the element's `emblem` (1/2/3 = colours outer, middle, inner) on top.
const SHIELD = [
  "tttttttt",
  "tbbbbbbt",
  "tbbbbbbt",
  ".tbbbbt.",
  ".tbbbbt.",
  "..tbbt..",
  "...tt...",
];
export function armorLayer1(el) {
  const c = el.cape;
  const e = el.colours;
  const img = new Img(ARMOR_W, ARMOR_H);
  const cloth = (x, y, n) => (speck(x, y, n) % 9 === 0 ? c.shade : c.base);
  // --- chestplate: body ---
  paintFace(img, A_BODY.north, (x, y) => {
    if (y === 0) return cloth(x, y, 10);
    if (y >= 1 && y <= 7) {
      const s = SHIELD[y - 1][x];
      const m = el.emblem[y - 1][x];
      if (s !== ".") return m !== "." ? e[Number(m)] : s === "t" ? c.trim : c.lining;
    }
    if (y === 9) return c.trim; // belt
    if (y === 10) return x === 3 || x === 4 ? c.hi2 : c.trim; // buckle
    return cloth(x, y, 11);
  });
  paintFace(img, A_BODY.south, (x, y) => (y === 9 || y === 10 ? c.trim : y === 0 ? c.trim : el.capePattern(x + 1, y + 4, c) ?? cloth(x, y, 12)));
  for (const k of ["xneg", "xpos"]) paintFace(img, A_BODY[k], (x, y) => (y === 9 || y === 10 || y === 0 ? c.trim : x === 1 || x === 2 ? c.hi : cloth(x, y, 13)));
  paintFace(img, A_BODY.up, () => c.trim);
  paintFace(img, A_BODY.down, () => c.shade);
  // --- chestplate: arms: sleeves, shoulder trim, gloves with a bright cuff ---
  for (const k of SIDE_FACES)
    paintFace(img, A_ARM[k], (x, y) => {
      if (y === 0) return c.trim;
      if (y === 8) return c.hi;
      if (y > 8) return c.trim;
      if (k === "xpos" && (x === 1 || x === 2) && y < 8) return c.hi; // stripe on the outside of the arm
      return cloth(x, y, 14);
    });
  paintFace(img, A_ARM.up, () => c.trim);
  paintFace(img, A_ARM.down, () => c.trim);
  // --- boots: bottom 6 rows of the legs + the sole ---
  for (const k of SIDE_FACES)
    paintFace(img, A_LEG[k], (x, y) => {
      if (y < 6) return null;
      if (y === 6) return c.hi; // cuff
      if (y === 11) return c.lining; // sole edge
      if (k === "north" && y === 10 && (x === 1 || x === 2)) return c.hi2; // toe shine
      if (y === 8 && (x + (k === "south" ? 1 : 0)) % 2 === 0) return c.hi; // a row of studs / sparks
      return c.trim;
    });
  paintFace(img, A_LEG.down, () => c.lining);
  return img;
}
export function armorLayer2(el) {
  const c = el.cape;
  const img = new Img(ARMOR_W, ARMOR_H);
  const cloth = (x, y, n) => (speck(x, y, n) % 9 === 0 ? c.shade : c.base);
  // waist: bottom 5 rows of the body (vanilla iron_2 does the same)
  for (const k of SIDE_FACES) paintFace(img, A_BODY[k], (x, y) => (y < 7 ? null : y === 7 ? c.trim : cloth(x, y, 21)));
  paintFace(img, A_BODY.down, () => c.shade);
  // legs: the cape's pattern wrapped around each leg, a stripe down the sides
  paintFace(img, A_LEG.up, (x, y) => cloth(x, y, 22));
  paintFace(img, A_LEG.down, () => c.shade);
  SIDE_FACES.forEach((k, i) =>
    paintFace(img, A_LEG[k], (x, y) => {
      if ((k === "xneg" || k === "xpos") && (x === 1 || x === 2)) return y === 0 ? c.trim : c.hi;
      if (y === 0) return c.trim;
      return el.capePattern((i * 4 + x) % 10, y + 4, c) ?? cloth(x, y, 23);
    }),
  );
  return img;
}

// Item icons (16x16). o outline, b cloth, d fold, t trim, h highlight, w bright highlight, s sole, e emblem
const CHEST_ICON = [
  "................",
  "..ooo......ooo..",
  ".otbbo....obbto.",
  "otbbbboooobbbbto",
  "otbbbbbbbbbbbbto",
  "ottoobewwebootto",
  ".oo.obbeebbo.oo.",
  "....obbbbbbo....",
  "....obbbbbbo....",
  "....otttttto....",
  "....otthhtto....",
  "....obbbbbbo....",
  "....odbbbbdo....",
  "....oooooooo....",
  "................",
  "................",
];
const PANTS_ICON = [
  "................",
  "................",
  "...oooooooooo...",
  "...otttttttto...",
  "...obbbhhbbbo...",
  "...obbbbbbbbo...",
  "...obbboobbbo...",
  "...obhboobhbo...",
  "...obhboobhbo...",
  "...obhboobhbo...",
  "...obhboobhbo...",
  "...oehdooehdo...",
  "...oeeeooeeeo...",
  "...oooooooooo...",
  "................",
  "................",
];
const BOOTS_ICON = [
  "................",
  "................",
  "................",
  "................",
  "................",
  ".oooo....oooo...",
  ".ohho....ohho...",
  ".otto....otto...",
  ".otto....otto...",
  ".otto....otto...",
  ".ottooo..ottooo.",
  ".otttwwo.otttwwo",
  ".ossssso.ossssso",
  ".ooooooo.ooooooo",
  "................",
  "................",
];
/** The three armour pieces and their icon grids, in preview order. */
export const ARMOR_ICON_GRIDS = { chestplate: CHEST_ICON, pants: PANTS_ICON, boots: BOOTS_ICON };
export function armorIcon(grid, el) {
  const c = el.cape;
  const x = el.capeIcon;
  const pal = {
    o: x.outline,
    b: c.base,
    d: c.shade === c.base ? c.lining : c.shade,
    t: c.trim,
    h: c.hi,
    w: c.hi2,
    s: c.lining,
    e: x.badge,
  };
  return fromGrid(grid, pal);
}
