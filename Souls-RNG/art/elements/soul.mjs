// Soul: colours and looks for art/make-textures.mjs, plus the Soul Staff's icon and held model. Fields: see AGENTS.md in this folder.
// Ghostly soul fire, the vanilla soul fire / soul lantern colours: deep blue to pale cyan with a white-cyan glow.
import path from "node:path";
import { Img, RP, saveJson, savePng, smallIcon, speck } from "../lib.mjs";

// [outline, outer, middle, inner, core]: dark blue outline, deep blue, soul cyan, pale cyan, white-cyan glow
const COLOURS = ["#0a2a44", "#1a5a8a", "#2fb4d8", "#7fe8ff", "#e6fdff"];
// Dark blue cloth with pale soul flames rising from the hem and little ghostly souls. Extra colour: deep (dark soul blue).
const CAPE = { base: "#10304a", shade: "#0b2336", lining: "#061826", trim: "#2fb4d8", hi: "#7fe8ff", hi2: "#e6fdff", deep: "#1a5a8a" };

// ===== power icon: a small soul flame (a flickering tip, a bent wisp beside it), like the other small power icons =====
// Digits = colour index (1 deep blue, 2 cyan, 3 pale cyan, 4 white glow); smallIcon adds the dark blue outline.
const ICON = {
  outline: true,
  grid: [
    "...1...",
    "...21.1",
    "..121.1",
    ".1231..",
    ".12321.",
    "1233321",
    "1234321",
    "1234421",
    ".12321.",
    "..111..",
  ],
};

// ===== Soul Staff (weapon elem:soul_staff) =====
// A long staff of dark wood with cyan soul-fire wraps, a pale bone butt, collar and cup, topped by a bone claw (four prongs
// curling in) that holds a blue soul-fire flame (teal edge, cyan, pale cyan, white core), like vanilla soul fire.
const STAFF = {
  outline: "#0a2a44",
  bone: "#ece4cc", boneShade: "#b8ab8a", boneDark: "#8a7c60",
  wood: "#5a4436", woodShade: "#3e2c24",
  wrap: "#2fb4d8", wrapShade: "#1a7aa8",
  teal: "#14708a", cyan: "#2fb4d8", pale: "#7fe8ff", core: "#e6fdff",
};

// --- icon (16x16): drawn in diagonal coordinates A = x - y (along the staff, -15 bottom-left .. 15 top-right) and
// P = x + y (across it; the staff's middle is P 14.5), like the Icicle Spear's 2-pixel diagonal shaft. ---
const ICON_FLAME = { 5: 1, 6: 1, 7: 2, 8: 2, 9: 2, 10: 2, 11: 1, 12: 1, 13: 0, 14: 0 }; // A -> half width across (P units)
function staffIconPixel(x, y) {
  const A = x - y, P = x + y, d = P - 14.5, ad = Math.abs(d);
  // flame first (in front of the claw)
  const w = ICON_FLAME[A];
  if (w !== undefined && ad <= w + 0.5) {
    const k = ad / (w + 0.5);
    if (A >= 6 && A <= 9 && k < 0.45) return STAFF.core;
    if (A <= 11 && k < 0.8) return STAFF.pale;
    if (A >= 13) return STAFF.cyan;
    return k >= 0.8 ? STAFF.teal : STAFF.cyan;
  }
  // claw: two prongs beside the flame (the other two are behind it), from the cup out and curling in at the top
  // (prong = distance across; each covers two neighbouring diagonals so the line is solid)
  const prong = A >= 4 && A <= 5 ? 3 : A >= 6 && A <= 9 ? 4 : A >= 10 && A <= 11 ? 3 : undefined;
  if (prong !== undefined && Math.abs(ad - prong) <= 0.5) return d < 0 ? STAFF.bone : STAFF.boneShade;
  // cup and collar (bone, a bit wider than the staff)
  if (A >= 2 && A <= 3 && ad <= 2.5) return d < 0 ? STAFF.bone : STAFF.boneShade;
  if (A >= 0 && A <= 1 && ad <= 1.5) return d < 0 ? STAFF.boneShade : STAFF.boneDark;
  // shaft: 2 px diagonal, butt knob of bone at the bottom-left
  if (ad <= 0.5 && A < 0) {
    if (A <= -13) return d < 0 ? STAFF.bone : STAFF.boneShade;
    // soul-fire wraps: the grip (A -11..-5) wrapped tight, single bands higher up
    const wrapped = (A >= -11 && A <= -5 && (A + 15) % 2 === 0) || A === -2;
    if (wrapped) return d < 0 ? STAFF.wrap : STAFF.wrapShade;
    return d < 0 ? STAFF.wood : STAFF.woodShade;
  }
  if (A === -14 && ad <= 1.5) return STAFF.boneShade; // knob a little wider
  return null;
}
function staffIcon() {
  const img = new Img(16, 16);
  const filled = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && staffIconPixel(x, y) !== null;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const c = staffIconPixel(x, y);
      if (c) img.set(x, y, c);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) img.set(x, y, STAFF.outline);
    }
  return img;
}

// --- held model (packs/RP/attachables/soul_staff.json): the staff in 3D, in the hand ---
// Same frame as the Icicle Spear (art/elements/ice.mjs) and vanilla geometry.trident: one bone "weapon", pivot 0, 24, 0,
// staff along +y, head at the top, the hand round the wrapped grip y 2..10; it shares animations/elem_weapon.animation.json.
// Symmetric (round staff, claw all round), so no "turn" bone. Butt tip y -7, flame tip y 34: 41 px, about 2.6 blocks.
// Round parts: [part, bottom y, height, thickness (x = z), paint].
const STAFF_ROUND = [
  ["butt_tip", -7, 1, 0.5, "bone"],
  ["butt_knob", -6, 2, 1.75, "bone"],
  ["staff", -4, 28, 1, "wood"],
  ["grip", 2, 8, 1.5, "grip"],
  ["band_1", 13, 1, 1.25, "band"],
  ["band_2", 16, 1, 1.25, "band"],
  ["band_3", 19, 1, 1.25, "band"],
  ["collar", 21, 2, 1.75, "bone"],
  ["cup", 23, 1, 2.5, "bone"],
  ["core", 24, 1.5, 1, "core"],
];
// The claw: four bone prongs on the diagonals (turned 45 degrees round the staff), each a stack of short bars
// [bottom y, height, from, to] = distance out from the staff's middle; out first, then curling in over the flame.
const STAFF_PRONG = [
  [24, 2, 1.1, 1.6],
  [26, 3, 1.7, 2.2],
  [29, 2, 1.5, 2.0],
  [31, 1, 1.0, 1.5],
];
const STAFF_PRONG_THICK = 0.5;
// The flame: two crossed flat planes (x and z), cut out with transparent pixels, drawn at 3 texture px per model px.
const FLAME_W = 3, FLAME_H = 10, FLAME_Y = 24, FLAME_RES = 3;
const STAFF_SHADES = {
  // [north, east, south, west] sides, [up, down]
  bone: [[STAFF.bone, "#ddd3b6", STAFF.boneShade, STAFF.boneDark], ["#f6f0dc", STAFF.boneDark]],
  wood: [[STAFF.wood, "#4c3a2e", STAFF.woodShade, "#30221c"], ["#6a5242", "#30221c"]],
  grip: [[STAFF.wrap, "#28a0c8", STAFF.wrapShade, "#155f86"], [STAFF.pale, "#155f86"]],
  band: [[STAFF.pale, STAFF.cyan, STAFF.cyan, STAFF.wrapShade], [STAFF.core, STAFF.wrapShade]],
  core: [[STAFF.core, STAFF.core, STAFF.pale, STAFF.pale], [STAFF.core, STAFF.pale]],
};
const STAFF_TEX_W = 64, STAFF_TEX_H = 128;
function staffCubes() {
  const round = STAFF_ROUND.map(([name, y, h, s, paint]) => ({ name, origin: [-s / 2, y, -s / 2], size: [s, h, s], paint }));
  // Prongs: built along +x, then turned 45, 135, 225, 315 degrees round the staff (cube rotation, pivot on the axis).
  const prongs = [45, 135, 225, 315].flatMap((turn, p) =>
    STAFF_PRONG.map(([y, h, from, to], i) => ({
      name: `prong_${p}_${i}`,
      origin: [from, y, -STAFF_PRONG_THICK / 2],
      size: [to - from, h, STAFF_PRONG_THICK],
      paint: "bone",
      rotation: [0, turn, 0],
      pivot: [0, y, 0],
    })),
  );
  // Flame planes: zero thickness, only their two big faces (north + south, or east + west), alpha cut-out.
  const flames = [
    { name: "flame_x", origin: [-FLAME_W / 2, FLAME_Y, 0], size: [FLAME_W, FLAME_H, 0], paint: "flame", only: ["north", "south"] },
    { name: "flame_z", origin: [0, FLAME_Y, -FLAME_W / 2], size: [0, FLAME_H, FLAME_W], paint: "flame", only: ["east", "west"] },
  ];
  return [...round, ...prongs, ...flames];
}
// Every cube's faces on the texture: four side strips, then the top and bottom squares (as the spear); flame planes get
// only their two faces, at FLAME_RES texture pixels per model pixel.
function staffLayout() {
  let u = 0, v = 0, rowH = 0;
  return staffCubes().map((cube) => {
    const [sx, h, sz] = cube.size;
    const r = cube.paint === "flame" ? FLAME_RES : 1;
    const wx = Math.max(1, Math.round(sx * r)), wz = Math.max(1, Math.round(sz * r)), hh = Math.max(1, Math.round(h * r));
    let faces;
    if (cube.only) {
      const w = Math.max(wx, wz);
      const width = 2 * w;
      if (u + width > STAFF_TEX_W) (u = 0), (v += rowH), (rowH = 0);
      faces = { [cube.only[0]]: [u, v, w, hh], [cube.only[1]]: [u + w, v, w, hh] };
      u += width;
      rowH = Math.max(rowH, hh);
    } else {
      const width = 2 * (wx + wz) + wx * 2;
      if (u + width > STAFF_TEX_W) (u = 0), (v += rowH), (rowH = 0);
      faces = {
        north: [u, v, wx, hh],
        east: [u + wx, v, wz, hh],
        south: [u + wx + wz, v, wx, hh],
        west: [u + 2 * wx + wz, v, wz, hh],
        up: [u + 2 * (wx + wz), v, wx, wz],
        down: [u + 2 * (wx + wz) + wx, v, wx, wz],
      };
      u += width;
      rowH = Math.max(rowH, hh, wz);
    }
    if (v + rowH > STAFF_TEX_H) throw new Error("soul staff model texture too small");
    return { cube, faces };
  });
}
function staffGeometry() {
  return {
    format_version: "1.16.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.elem_soul_staff", texture_width: STAFF_TEX_W, texture_height: STAFF_TEX_H },
        bones: [
          {
            name: "weapon",
            binding: "q.item_slot_to_bone_name(c.item_slot)",
            pivot: [0, 24, 0],
            cubes: staffLayout().map(({ cube, faces }) => ({
              origin: cube.origin,
              size: cube.size,
              ...(cube.rotation ? { pivot: cube.pivot, rotation: cube.rotation } : {}),
              uv: Object.fromEntries(Object.entries(faces).map(([f, [u, v, w, h]]) => [f, { uv: [u, v], uv_size: [w, h] }])),
            })),
          },
        ],
      },
    ],
  };
}
// The flame's look on a w x h face (row 0 = top): a teardrop rising to a flickering point, a lick on each side,
// teal edge, cyan, pale cyan, a white core low in the middle. null = transparent.
function flamePixel(x, y, w, h) {
  const fy = (h - 1 - y) / (h - 1); // 0 bottom .. 1 top
  // flicker: the upper part sways a little to the side
  const cx = (x + 0.5) / w - 0.5 + (fy > 0.5 ? 0.07 * Math.sin(fy * 11) : 0); // -0.5 .. 0.5
  // teardrop: round at the bottom, widest a third of the way up, drawn out to a point at the top
  const half = 0.5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, fy ** 0.65))));
  // two side tongues licking up beside the upper body
  const lick = fy > 0.5 && fy < 0.72 && Math.abs(Math.abs(cx) - (0.3 + (0.72 - fy) * 0.5)) < 0.07;
  const k = Math.abs(cx) / Math.max(0.01, half);
  if (k > 1) return lick ? STAFF.teal : null;
  if (k > 0.72) return STAFF.teal;
  if (fy < 0.55 && k < 0.42) return STAFF.core;
  if (fy < 0.8 && k < 0.62) return STAFF.pale;
  return STAFF.cyan;
}
// Paint: shades per face; the grip gets a spiral wrap stripe, the staff a little wood grain, the bone a few dark specks.
function staffTexture() {
  const img = new Img(STAFF_TEX_W, STAFF_TEX_H);
  staffLayout().forEach(({ cube, faces }, i) => {
    if (cube.paint === "flame") {
      for (const [u, v, w, h] of Object.values(faces)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.set(u + x, v + y, flamePixel(x, y, w, h));
      return;
    }
    const [sides, [up, down]] = STAFF_SHADES[cube.paint];
    ["north", "east", "south", "west", "up", "down"].forEach((f, k) => {
      const [u, v, w, h] = faces[f];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          let c = k < 4 ? sides[k] : k === 4 ? up : down;
          const n = speck(u + x, v + y, 11 + i);
          if (k < 4 && cube.paint === "grip" && (y + k) % 3 === 0) c = k < 2 ? STAFF.pale : STAFF.cyan;
          else if (k < 4 && cube.paint === "wood" && n % 5 === 0) c = k < 2 ? "#6a5242" : "#2a1e18";
          else if (k < 4 && cube.paint === "bone" && n % 9 === 0) c = STAFF.boneDark;
          img.set(u + x, v + y, c);
        }
    });
  });
  return img;
}
// For checking the art: the texture, a flat front view of the model (seen from the north, rotated prongs projected
// onto x) and the icon.
export function staffPreview(scale = 8) {
  const tex = staffTexture();
  const X0 = -4, X1 = 4, Y0 = -8, Y1 = 35;
  const view = new Img((X1 - X0) * scale, (Y1 - Y0) * scale);
  const layout = staffLayout();
  // back to front: thinner first, the flame, then the prongs (one on each side is in front of the flame)
  const depth = ({ cube }) => (cube.rotation ? 2 : cube.size[2] === 0 ? 0.5 : cube.size[2] * 0.1);
  for (const { cube, faces } of [...layout].sort((a, b) => depth(a) - depth(b))) {
    const face = faces.north ?? faces.east;
    const [u, v, w, h] = face;
    let [ox, oy] = cube.origin;
    let [sx, sy] = cube.size;
    if (cube.rotation) {
      // x of the bar's ends after turning round the y axis (cos 45 or -cos 45)
      const c = Math.cos((cube.rotation[1] * Math.PI) / 180);
      const a = cube.origin[0] * c, b = (cube.origin[0] + cube.size[0]) * c;
      const t = (STAFF_PRONG_THICK / 2) * Math.SQRT1_2; // the bar's thickness, turned 45 degrees, adds this on each side
      ox = Math.min(a, b) - t;
      sx = Math.abs(b - a) + 2 * t;
    }
    if (sx === 0) (ox = -FLAME_W / 2), (sx = FLAME_W); // the z flame plane seen edge-on is the same shape
    for (let py = 0; py < sy * scale; py++)
      for (let px = 0; px < sx * scale; px++) {
        const c = tex.get(u + Math.min(w - 1, Math.floor((px / (sx * scale)) * w)), v + Math.min(h - 1, Math.floor((py / (sy * scale)) * h)));
        if (c[3] === 0) continue;
        view.set(Math.round((ox - X0) * scale + px), Math.round((Y1 - oy - sy) * scale + py), c);
      }
  }
  const big = new Img(tex.w * scale, tex.h * scale);
  big.blit(tex, 0, 0, scale);
  return { texture: big, front: view, icon: staffIcon() };
}

export default {
  id: "soul",
  colours: COLOURS,
  powerIcon: () => smallIcon(ICON, COLOURS),
  // Weapon: item elem:soul_staff ("<id>_<weapon>"), icon textures/items/soul_staff.png.
  weapon: "staff",
  weaponIcon: staffIcon,
  cape: CAPE,
  // Pale soul flames licking up from the hem, two little ghost souls (round head, two dark eyes) floating above, faint specks.
  capePattern(x, y, c) {
    const H = [6, 9, 5, 8, 10, 6, 9, 5, 8, 6][x];
    const up = 15 - y;
    if (up < H * 0.4) return c.hi;
    if (up < H * 0.75) return c.trim;
    if (up < H) return (x + y) % 2 ? c.deep : c.base;
    // ghost souls: a 3x3 head with two eye holes and a wavy tail below
    for (const [gx, gy] of [[2, 1], [6, 4]]) {
      const dx = x - gx;
      const dy = y - gy;
      if (dy === 1 && (dx === -1 || dx === 1)) return c.lining;
      if (dy >= 0 && dy <= 2 && Math.abs(dx) <= 1) return c.hi2;
      if (dy === 3 && (dx === -1 || dx === 1)) return c.hi;
    }
    if (speck(x, y, 31) % 17 === 0) return c.trim;
    return null;
  },
  capeIcon: { outline: "#4fc8ec", badge: COLOURS[3], hem: [CAPE.trim, CAPE.hi] },
  // a little ghost soul with two dark eyes and a flame-tipped tail
  emblem: ["...22...", "..2332..", ".233332.", ".3.33.3.", ".333333.", ".33333..", "..3.3.3."],
  eyes: ["#7fe8ff", "#e6fdff"],
  // Extra files only Soul has: the Soul Staff's held model (attachable elem:soul_staff).
  extras() {
    savePng(staffTexture(), path.join(RP, "textures", "models", "elem_soul_staff.png"));
    saveJson(staffGeometry(), path.join(RP, "models", "entity", "elem_soul_staff.geo.json"));
  },
};
