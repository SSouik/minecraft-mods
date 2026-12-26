// Builds everything of the Cooper City Cars vehicles from one table: models, textures, icons, and the
// entity / item / recipe / catalog / name files that go with them. Writes into ../../Cooper-City-Cars/packs.
// Run from anywhere:  node Cooper-City-Core/art/make-cars.mjs [--preview <folder>]
// No dependencies (a tiny PNG encoder is at the bottom). --preview also writes enlarged pictures of every
// model (3/4 views from the front and the back, drawn from the geometry and its texture), the colours, the
// icons and the pack icon into <folder>.
//
// A vehicle = a row in VEHICLES + a model function (familyCar, fireTruck, ...). To add one, see
// ../../Cooper-City-Cars/AGENTS.md ("Adding a vehicle"); its driving numbers go in ../src/cars.ts.
//
// Model rules (so nothing depends on a guess about how the game maps a face):
// - Units are pixels, 16 = one block. The front of a vehicle is -z, +x is its left side, y = 0 is the road.
// - Every cube face has its own picture in the texture (per-face UV), drawn by a "painter".
// - Every face picture is drawn mirrored left-right (top faces: both ways), so it looks the same whichever
//   way the game flips it. Something lopsided (a door on one side) is its own cube instead.
// - Windows are holes (transparent pixels): riders show through them and can see out in first person.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import { carsPackIcon } from "./pack-icons.mjs";

const CORE = join(dirname(fileURLToPath(import.meta.url)), "..");
const CARS = join(CORE, "..", "Cooper-City-Cars");
const BP = join(CARS, "packs", "BP");
const RP = join(CARS, "packs", "RP");

// ===== COLOURS: change these and re-run =====
export const CAR_COLOURS = {
  red: "#c8302c", blue: "#2f62b5", green: "#3d9140", yellow: "#f2c230",
  white: "#eceef0", black: "#2b2b31", pink: "#f07ab0", purple: "#7a3fb8",
};
const DYES = { red: "red_dye", blue: "blue_dye", green: "green_dye", yellow: "yellow_dye", white: "white_dye", black: "black_dye", pink: "pink_dye", purple: "purple_dye" };
const C = {
  tyre: "#1d1d23", tread: "#2c2c34", hub: "#c3c7cc", hubDark: "#7d8187",
  under: "#26262c", bumper: "#8b9095", grille: "#3a3d42", chrome: "#dde0e4",
  seat: "#4a4d55", seatLight: "#5c606a", wheel: "#1d1d23",
  glassRim: "#bfe6ff", headlight: "#fff3b0", taillight: "#ff3b30", plate: "#f4f4f0",
  policeBlack: "#24242a", policeWhite: "#eceef0", policeBlue: "#2f62b5", badge: "#f2c14e",
  sirenRed: "#8f2420", sirenBlue: "#1f3f8f", sirenRedOn: "#ff4a3d", sirenBlueOn: "#4a8dff",
  fireRed: "#c62a26", fireStripe: "#f4f4f0", steel: "#b9bec6", steelDark: "#8b9095", ladder: "#d6d9de",
  cream: "#fbf3df", icePink: "#f58cb6", iceMint: "#8fdcc4", cone: "#d9a25a", coneDark: "#b9823f", cherry: "#d4252a", awningRed: "#e2463f",
  busYellow: "#f5b915", busBlack: "#24242a",
};
/** How far the front wheels turn on the model (degrees). Negative if they turn the wrong way in game. */
const STEER_ANGLE = 25;
/** Alpha of the glowing parts (headlights, tail lights, lit siren): the entity_emissive_alpha material glows more the lower it is. */
const GLOW_ALPHA = 140;

// ---------- colour helpers ----------
const rgba = (c) => {
  if (c === null || c === undefined) return [0, 0, 0, 0];
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};
const shade = (c, f) => {
  const [r, g, b, a] = rgba(c);
  const k = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
  return [k(r), k(g), k(b), a];
};
const glow = (c) => {
  const [r, g, b] = rgba(c);
  return [r, g, b, GLOW_ALPHA];
};

// ---------- painters: (u, v, w, h) -> colour or null (a hole). u is already mirrored: 0 = an edge, growing to the middle ----------
const solid = (c) => () => c;
/** A body panel: lighter top line, darker bottom line. */
const panel = (c) => (u, v, w, h) => (v === 0 ? shade(c, 0.14) : v === h - 1 ? shade(c, -0.2) : c);
/**
 * A body side. sill: dark rows at the bottom; arch: wheel arch { at: px from the nearest end, r, up: wheel centre above the face's bottom };
 * stripe: { from, to, c } rows; seam: a door line in the middle; handle: door handle row.
 */
const side = (c, { sill = 0, sillC = C.under, arch, stripe, seam = false, handle, extra } = {}) => (u, v, w, h) => {
  if (arch && (u + 0.5 - arch.at) ** 2 + (h - arch.up - (v + 0.5)) ** 2 < arch.r ** 2) return C.tyre;
  if (extra) {
    const e = extra(u, v, w, h);
    if (e !== undefined) return e;
  }
  if (v >= h - sill) return sillC;
  if (seam && u === Math.ceil(w / 2) - 1 && v > 0) return shade(c, -0.22);
  if (handle !== undefined && v === handle && u >= Math.ceil(w / 2) - 5 && u <= Math.ceil(w / 2) - 4) return C.chrome;
  if (stripe && v >= stripe.from && v <= stripe.to) return stripe.c;
  return v === 0 ? shade(c, 0.14) : c;
};
/**
 * A wall with windows: holes between `top` and `bottom` rows, from `edge` px in from each end, split by pillars.
 * every: a pillar (`pillar` px wide) every that many px, counted from the end; centre: a pillar in the middle.
 * The top row of each hole is a pale strip, so a window reads as glass.
 */
const windows = (c, { top = 2, bottom, edge = 2, every, pillar = 2, centre = true, roof = c, below } = {}) => (u, v, w, h) => {
  const frame = v < top ? roof : below && v >= bottom ? below(u, v, w, h) : v === h - 1 ? shade(c, -0.2) : c;
  if (v < top || v >= bottom || u < edge) return frame;
  if (centre && u >= Math.ceil(w / 2) - Math.ceil(pillar / 2)) return frame;
  if (every && (u - edge) % every >= every - pillar) return frame;
  return v === top ? C.glassRim : null;
};
const hubcap = (u, v, w) => (u < 2 ? C.tyre : u < w / 2 - 1 ? C.hub : C.hubDark);
const tyreSide = solid(C.tyre);
const tread = (u, v) => (v % 2 === 0 ? C.tyre : C.tread);

// ---------- model building ----------
/** faces: one painter for all, or { north, south, east, west, up, down, sides (east + west), rest }. A face with no painter isn't drawn. */
function cube(o, s, faces, extra = {}) {
  return { o, s, faces, ...extra };
}
const FACES = ["north", "south", "east", "west", "up", "down"];
const painterOf = (faces, face) => {
  if (typeof faces === "function") return faces;
  if (face in faces) return faces[face];
  if ((face === "east" || face === "west") && "sides" in faces) return faces.sides;
  return faces.rest;
};
/** Face picture size in texels (at least 1). */
function faceSize([sx, sy, sz], face) {
  const r = (n) => Math.max(1, Math.round(n));
  if (face === "north" || face === "south") return [r(sx), r(sy)];
  if (face === "east" || face === "west") return [r(sz), r(sy)];
  return [r(sx), r(sz)];
}

/** A round-ish wheel: four slabs through the hub make an octagon; two carry the hubcap, so you see it spin. */
function wheel(bones, name, x0, width, r, z, steer) {
  const edge = 2 * r * Math.tan(Math.PI / 8);
  const pivot = [x0 + width / 2, r, z];
  const cubes = [0, 45, 90, 135].map((angle, i) => {
    const hubbed = i % 2 === 0;
    const out = hubbed ? 0.1 + i * 0.05 : 0; // hubcap slabs stick out a hair, so faces in the same plane don't flicker
    return cube([x0 - out, r - edge / 2, z - r], [width + 2 * out, edge, 2 * r], { sides: hubbed ? hubcap : tyreSide, north: tread, south: tread }, { rotation: [angle, 0, 0], pivot });
  });
  if (steer) bones.push({ name: `steer_${name}`, parent: "car", pivot });
  bones.push({ name: `wheel_${name}`, parent: steer ? `steer_${name}` : "car", pivot, cubes });
}
function wheels(bones, { x, width, r, front, rear }) {
  wheel(bones, "fl", x - width, width, r, front, true);
  wheel(bones, "fr", -x, width, r, front, true);
  wheel(bones, "rl", x - width, width, r, rear, false);
  wheel(bones, "rr", -x, width, r, rear, false);
}
/** Headlights (front) and tail lights (back): thin glowing plates, mirrored left and right. */
function lights(cubes, { x, w, y, h, front, back, tailH = h }) {
  for (const sx of [x, -x - w]) {
    cubes.push(cube([sx, y, front - 0.2], [w, h, 0.2], { north: solid(glow(C.headlight)) }));
    cubes.push(cube([sx, y, back], [w, tailH, 0.2], { south: solid(glow(C.taillight)) }));
  }
}
const frontFace = (c, { grille = true, lampY, lampX, lampW = 4, lampH = 3 } = {}) => (u, v, w, h) => {
  if (v >= h - 2) return C.bumper;
  if (u >= lampX && u < lampX + lampW && v >= lampY && v < lampY + lampH) return C.headlight;
  if (grille && u >= lampX + lampW + 2 && v >= lampY && v < lampY + lampH) return (u + v) % 2 === 0 ? C.grille : shade(C.grille, 0.25);
  return v === 0 ? shade(c, 0.14) : c;
};
const backFace = (c, { lampY, lampX, lampW = 4, lampH = 2 } = {}) => (u, v, w, h) => {
  if (v >= h - 2) return C.bumper;
  if (u >= lampX && u < lampX + lampW && v >= lampY && v < lampY + lampH) return C.taillight;
  if (u >= w / 2 - 3 && v >= lampY + 3 && v < lampY + 6) return C.plate;
  return v === 0 ? shade(c, 0.14) : c;
};
const seatPaint = { rest: solid(C.seat), up: solid(C.seatLight) };

// ===== THE VEHICLES' MODELS =====
/**
 * Family car and police car: 56 long, 28 wide, 28 high. Hood 18, cabin 24 (two rows of seats), boot 14.
 * p: { hood, doors, boot, cabin, roof, stripe? } colours.
 */
function sedan(p, police = false) {
  const body = [];
  const arch = { at: 9, r: 5.3, up: 1 }; // wheels sit 9 px in from each end of the hood and boot cubes
  const doorSide = side(p.doors, {
    sill: 2, seam: true, handle: 3, stripe: p.stripe && { from: 5, to: 6, c: p.stripe },
    extra: police ? (u, v, w) => (u >= w / 2 - 2 && v >= 2 && v <= 4 ? C.badge : undefined) : undefined,
  });
  // hood, doors, boot (y 3..14)
  body.push(cube([-14, 3, -28], [28, 11, 18], { sides: side(p.hood, { sill: 2, arch }), north: frontFace(p.hood, { lampY: 5, lampX: 2 }), up: panel(p.hood), down: solid(C.under) }));
  body.push(cube([-14, 3, -10], [28, 11, 24], { sides: doorSide, up: solid(C.seat), down: solid(C.under) }));
  body.push(cube([-14, 3, 14], [28, 11, 14], { sides: side(p.boot, { sill: 2, arch: { ...arch, at: 7 } }), south: backFace(p.boot, { lampY: 5, lampX: 2 }), up: panel(p.boot), down: solid(C.under) }));
  // cabin (y 14..28): windows all round, 2 px of roof
  const glassSide = windows(p.cabin, { top: 2, bottom: 11, edge: 2, roof: p.roof });
  const glassEnd = windows(p.cabin, { top: 2, bottom: 11, edge: 2, centre: false, roof: p.roof });
  body.push(cube([-13, 14, -10], [26, 14, 24], { sides: glassSide, north: glassEnd, south: glassEnd, up: panel(p.roof) }));
  // seats and steering wheel
  for (const x of [2, -11]) body.push(cube([x, 14, 0], [9, 8, 1.5], seatPaint));
  body.push(cube([-11, 14, 11.5], [22, 8, 1.5], seatPaint));
  body.push(cube([4, 15, -8.5], [5, 5, 1], solid(C.wheel)));
  const glowing = [];
  lights(glowing, { x: 8, w: 4, y: 7, h: 3, front: -28, back: 28, tailH: 2 });
  const bones = [{ name: "car", pivot: [0, 0, 0] }, { name: "body", parent: "car", pivot: [0, 0, 0], cubes: body }, { name: "glow", parent: "car", pivot: [0, 0, 0], cubes: glowing }];
  if (police) {
    // light bar: a red and a blue lamp with a white middle; the lit lamps are their own bones (shown in turn while the siren is on)
    body.push(cube([-1, 28, 0], [2, 2, 4], solid(C.chrome)));
    body.push(cube([1, 28, 0], [7, 2, 4], solid(C.sirenRed)));
    body.push(cube([-8, 28, 0], [7, 2, 4], solid(C.sirenBlue)));
    bones.push({ name: "siren_red", parent: "car", pivot: [0, 0, 0], cubes: [cube([1, 28, 0], [7, 2, 4], solid(glow(C.sirenRedOn)), { inflate: 0.3 })] });
    bones.push({ name: "siren_blue", parent: "car", pivot: [0, 0, 0], cubes: [cube([-8, 28, 0], [7, 2, 4], solid(glow(C.sirenBlueOn)), { inflate: 0.3 })] });
  }
  wheels(bones, { x: 15, width: 4, r: 4, front: -19, rear: 21 });
  return bones;
}
const familyCar = (colour) => sedan({ hood: colour, doors: colour, boot: colour, cabin: colour, roof: shade(colour, -0.12) });
const policeCar = () => sedan({ hood: C.policeBlack, doors: C.policeWhite, boot: C.policeBlack, cabin: C.policeWhite, roof: C.policeWhite, stripe: C.policeBlue }, true);

/** Fire truck: 84 long, 34 wide, 36 high. A crew cab with two rows of seats, a body with lockers, a ladder on top. */
function fireTruck() {
  const red = C.fireRed;
  const body = [];
  const stripe = { from: 9, to: 10, c: C.fireStripe };
  // cab (z -42..-12): lower part and windows
  body.push(cube([-17, 4, -42], [34, 18, 30], { sides: side(red, { sill: 2, seam: true, handle: 4, stripe }), north: frontFace(red, { lampY: 9, lampX: 3, lampW: 5 }), up: solid(C.seat), down: solid(C.under) }));
  const cabSide = windows(red, { top: 2, bottom: 11, edge: 2, roof: shade(red, -0.12) });
  const cabEnd = windows(red, { top: 2, bottom: 11, edge: 2, centre: false, roof: shade(red, -0.12) });
  body.push(cube([-16, 22, -42], [32, 14, 30], { sides: cabSide, north: cabEnd, south: solid(red), up: panel(shade(red, -0.12)) }));
  for (const x of [2, -13]) body.push(cube([x, 22, -29], [11, 8, 1.5], seatPaint));
  body.push(cube([-13, 22, -15.5], [26, 8, 1.5], seatPaint));
  body.push(cube([5, 23, -40.5], [6, 6, 1], solid(C.wheel)));
  // body (z -12..42): lockers along the sides, a hose reel at the back
  const lockers = (u, v, w, h) => {
    if (v < 4 || v > 16 || u < 3) return undefined;
    const col = (u - 3) % 12;
    if (col >= 10) return undefined;
    return col === 0 || col === 9 || v === 4 || v === 16 ? C.steelDark : v % 2 === 0 ? C.steel : shade(C.steel, -0.08);
  };
  body.push(cube([-17, 4, -12], [34, 24, 54], {
    sides: side(red, { sill: 2, extra: lockers }),
    south: (u, v, w, h) => (u >= w / 2 - 5 && v >= 5 && v <= 14 ? ((u + v) % 3 === 0 ? C.steelDark : C.steel) : backFace(red, { lampY: 16, lampX: 2 })(u, v, w, h)),
    north: solid(red), up: panel(shade(red, -0.12)), down: solid(C.under),
  }));
  // ladder: two rails and rungs, resting on two supports
  for (const x of [5, -7]) body.push(cube([x, 31, -38], [2, 2, 78], solid(C.ladder)));
  for (let z = -34; z <= 36; z += 7) body.push(cube([-5, 31.5, z], [10, 1, 1], solid(C.steelDark)));
  for (const z of [-30, 30]) body.push(cube([-8, 28, z], [16, 3, 3], solid(C.steelDark)));
  body.push(cube([-1.5, 36, -36], [3, 2, 5], solid(C.chrome)));
  body.push(cube([1.5, 36, -36], [8, 2, 5], solid(C.sirenRed)));
  body.push(cube([-9.5, 36, -36], [8, 2, 5], solid(C.sirenRed)));
  const glowing = [];
  lights(glowing, { x: 9, w: 5, y: 11, h: 3, front: -42, back: 42, tailH: 2 });
  const bones = [{ name: "car", pivot: [0, 0, 0] }, { name: "body", parent: "car", pivot: [0, 0, 0], cubes: body }, { name: "glow", parent: "car", pivot: [0, 0, 0], cubes: glowing }];
  wheels(bones, { x: 18, width: 5, r: 6, front: -30, rear: 28 });
  return bones;
}

/** Ice cream truck: 64 long, 34 wide, 38 high (plus the cone). A small cab, a box with a serving window and an awning, a giant cone on the roof. */
function iceCreamTruck() {
  const body = [];
  const cream = C.cream;
  const pinkStripe = { from: 9, to: 11, c: C.icePink };
  // cab (z -32..-12)
  body.push(cube([-17, 4, -32], [34, 16, 20], { sides: side(cream, { sill: 2, stripe: pinkStripe, arch: { at: 10, r: 5.8, up: 0.5 } }), north: frontFace(cream, { lampY: 8, lampX: 3 }), up: solid(C.seat), down: solid(C.under) }));
  const cabSide = windows(cream, { top: 2, bottom: 11, edge: 2, centre: false, roof: C.icePink });
  body.push(cube([-16, 20, -32], [32, 14, 20], { sides: cabSide, north: cabSide, up: panel(C.icePink) }));
  for (const x of [2, -13]) body.push(cube([x, 20, -19], [11, 8, 1.5], seatPaint));
  body.push(cube([5, 21, -30.5], [6, 6, 1], solid(C.wheel)));
  // box (z -12..32): sprinkles on the lower half, the serving window (a hole) in the middle of each side
  const sprinkle = (u, v) => ((u * 7 + v * 13) % 23 === 0 ? C.icePink : (u * 5 + v * 11) % 29 === 0 ? C.iceMint : undefined);
  const boxSide = (u, v, w, h) => {
    if (u >= 9 && v >= 8 && v < 20) return v === 8 ? C.glassRim : null; // serving window
    if (u >= 8 && v >= 7 && v <= 20) return C.icePink; // its frame
    if (v >= 22 && v <= 24) return C.icePink;
    if (v > 24 && v < h - 2) return sprinkle(u, v) ?? cream;
    return side(cream, { sill: 2 })(u, v, w, h);
  };
  body.push(cube([-17, 4, -12], [34, 34, 44], { sides: boxSide, north: solid(cream), south: backFace(cream, { lampY: 24, lampX: 2 }), up: panel(C.icePink), down: solid(C.under) }));
  body.push(cube([-16, 20, -11.5], [32, 0.2, 43], { up: solid(C.seat) })); // the floor you see through the window
  // awnings over both windows: red and white stripes
  const awning = (u, v) => (Math.floor(u / 3) % 2 === 0 ? C.awningRed : C.fireStripe);
  for (const x of [17, -22]) body.push(cube([x, 31, -3], [5, 1.5, 26], { up: awning, down: awning, north: solid(C.awningRed), south: solid(C.awningRed), sides: awning }));
  // the giant cone on the roof: cone, scoop, cherry
  body.push(cube([-2, 38, 6], [4, 4, 4], solid(C.coneDark)));
  body.push(cube([-3, 42, 5], [6, 4, 6], (u, v) => ((u + v) % 2 === 0 ? C.cone : C.coneDark)));
  body.push(cube([-5, 46, 3], [10, 7, 10], { rest: (u, v, w, h) => (v === h - 1 ? shade(C.icePink, -0.15) : (u * 3 + v * 5) % 11 === 0 ? C.fireStripe : C.icePink), up: solid(shade(C.icePink, 0.15)) }));
  body.push(cube([-1.5, 53, 6.5], [3, 3, 3], solid(C.cherry)));
  const glowing = [];
  lights(glowing, { x: 9, w: 4, y: 10, h: 3, front: -32, back: 32, tailH: 2 });
  const bones = [{ name: "car", pivot: [0, 0, 0] }, { name: "body", parent: "car", pivot: [0, 0, 0], cubes: body }, { name: "glow", parent: "car", pivot: [0, 0, 0], cubes: glowing }];
  wheels(bones, { x: 18, width: 5, r: 4.5, front: -22, rear: 20 });
  return bones;
}

/** School bus: 104 long, 36 wide, 40 high. A short hood, then one long cabin: the driver and four rows of two. */
function schoolBus() {
  const yellow = C.busYellow;
  const body = [];
  const stripes = (u, v) => (v === 5 || v === 11 ? C.busBlack : undefined);
  // hood (z -52..-40)
  body.push(cube([-17, 4, -52], [34, 16, 12], { sides: side(yellow, { sill: 2 }), north: frontFace(yellow, { lampY: 7, lampX: 3, lampW: 5 }), up: panel(yellow), down: solid(C.under) }));
  // cabin lower part (z -40..52) and window band
  body.push(cube([-18, 4, -40], [36, 18, 92], { sides: side(yellow, { sill: 2, extra: stripes, arch: { at: 14, r: 7.3, up: 2 } }), north: side(yellow, { extra: stripes }), south: backFace(yellow, { lampY: 4, lampX: 3, lampW: 5 }), up: solid(C.seat), down: solid(C.under) }));
  const roof = shade(yellow, -0.1);
  const busSide = windows(yellow, { top: 4, bottom: 14, edge: 3, every: 12, pillar: 2, centre: false, roof });
  const busEnd = windows(yellow, { top: 4, bottom: 14, edge: 3, centre: false, roof });
  body.push(cube([-18, 22, -40], [36, 18, 92], { sides: busSide, north: busEnd, south: busEnd, up: panel(roof) }));
  // seats: the driver's, then four benches each side of the aisle
  body.push(cube([4, 22, -27], [11, 8, 1.5], seatPaint));
  body.push(cube([6, 23, -38.5], [6, 6, 1], solid(C.wheel)));
  for (const z of [-9, 9, 27, 45]) for (const x of [4, -15]) body.push(cube([x, 22, z], [11, 8, 1.5], seatPaint));
  const glowing = [];
  lights(glowing, { x: 9, w: 5, y: 10, h: 3, front: -52, back: 52, tailH: 2 });
  const bones = [{ name: "car", pivot: [0, 0, 0] }, { name: "body", parent: "car", pivot: [0, 0, 0], cubes: body }, { name: "glow", parent: "car", pivot: [0, 0, 0], cubes: glowing }];
  wheels(bones, { x: 19, width: 5, r: 6, front: -26, rear: 38 });
  return bones;
}

// ===== THE VEHICLES =====
// seats: [x, seat height, z] in model pixels (x + = left, z - = front); the first is the driver's. A rider's seat
//   is about 3.5 px above "seat height" and their head 23.5 px above it (measured: see Cooper-City-Cars/AGENTS.md).
// box: collision [width, height] in blocks (square, so narrower than the model is long; cars.ts guards the ends).
// recipe: 3 rows + what each letter is. Family cars put their dye where D is.
export const VEHICLES = {
  family_car: {
    name: "Family Car", colours: CAR_COLOURS, model: familyCar, wheel: 4, box: [1.8, 1.75], bounds: [5, 3],
    seats: [[6.5, 2.5, -3], [-6.5, 2.5, -3], [6.5, 2.5, 8], [-6.5, 2.5, 8]],
    recipe: [["IGI", "IDI", "BRB"], { I: "minecraft:iron_ingot", G: "minecraft:glass_pane", B: "minecraft:black_concrete", R: "minecraft:redstone" }],
  },
  police_car: {
    name: "Police Car", model: policeCar, wheel: 4, box: [1.8, 1.75], bounds: [5, 3],
    seats: [[6.5, 2.5, -3], [-6.5, 2.5, -3], [6.5, 2.5, 8], [-6.5, 2.5, 8]],
    recipe: [["UGE", "IWI", "BRB"], { U: "minecraft:blue_dye", E: "minecraft:red_dye", W: "minecraft:white_dye", I: "minecraft:iron_ingot", G: "minecraft:glass_pane", B: "minecraft:black_concrete", R: "minecraft:redstone" }],
  },
  fire_truck: {
    name: "Fire Truck", model: fireTruck, wheel: 6, box: [2.1, 2.25], bounds: [7, 4],
    seats: [[7.5, 10.5, -32], [-7.5, 10.5, -32], [7.5, 10.5, -19], [-7.5, 10.5, -19]],
    recipe: [["ILI", "IEI", "BRB"], { L: "minecraft:ladder", E: "minecraft:red_dye", I: "minecraft:iron_ingot", B: "minecraft:black_concrete", R: "minecraft:redstone" }],
  },
  ice_cream_truck: {
    name: "Ice Cream Truck", model: iceCreamTruck, wheel: 4.5, box: [2.1, 2.4], bounds: [6, 5],
    seats: [[7.5, 8.5, -22], [-7.5, 8.5, -22], [0, 8.5, 10]],
    recipe: [["ISI", "IPI", "BRB"], { S: "minecraft:snowball", P: "minecraft:pink_dye", I: "minecraft:iron_ingot", B: "minecraft:black_concrete", R: "minecraft:redstone" }],
  },
  school_bus: {
    name: "School Bus", model: schoolBus, wheel: 6, box: [2.2, 2.5], bounds: [8, 4],
    seats: [[9.5, 10.5, -30], ...[-12, 6, 24, 42].flatMap((z) => [[9.5, 10.5, z], [-9.5, 10.5, z]])],
    recipe: [["GGG", "XYX", "BRB"], { G: "minecraft:glass_pane", X: "minecraft:iron_block", Y: "minecraft:yellow_dye", B: "minecraft:black_concrete", R: "minecraft:redstone" }],
  },
};
const variantsOf = (v) => (v.colours ? Object.keys(v.colours) : [undefined]);
const itemId = (id, colour) => `furn:${id}${colour ? `_${colour}` : ""}`;
const itemName = (v, colour) => (colour ? `${colour[0].toUpperCase()}${colour.slice(1)} ${v.name}` : v.name);

// ---------- texture atlas + geometry ----------
/** Lays every face picture out in one texture. Faces with the same painter and size share their spot. */
function layout(bones) {
  const spots = new Map(); // painter -> Map("wxh" -> spot)
  const list = [];
  for (const bone of bones)
    for (const c of bone.cubes ?? []) {
      c.uv = {};
      for (const face of FACES) {
        const painter = painterOf(c.faces, face);
        if (!painter) continue;
        const [w, h] = faceSize(c.s, face);
        let bySize = spots.get(painter);
        if (!bySize) spots.set(painter, (bySize = new Map()));
        const both = face === "up" || face === "down";
        const key = `${w}x${h}${both ? "b" : ""}`;
        let spot = bySize.get(key);
        if (!spot) {
          spot = { w, h, painter, both };
          bySize.set(key, spot);
          list.push(spot);
        }
        c.uv[face] = spot;
      }
    }
  list.sort((a, b) => b.h - a.h || b.w - a.w);
  // rows of pictures, tallest first; the narrowest power-of-two texture that ends up no taller than wide
  for (let width = 64; ; width *= 2) {
    if (list.some((s) => s.w > width)) continue;
    let x = 0, y = 0, row = 0;
    for (const s of list) {
      if (x + s.w > width) (x = 0), (y += row), (row = 0);
      s.x = x;
      s.y = y;
      x += s.w;
      row = Math.max(row, s.h);
    }
    let height = 16;
    while (height < y + row) height *= 2;
    if (height <= width) return { width, height, list };
  }
}
/** Colour of a face picture's texel (mirrored: see the model rules at the top). */
function texel(spot, u, v) {
  const mu = Math.min(u, spot.w - 1 - u);
  const mv = spot.both ? Math.min(v, spot.h - 1 - v) : v;
  return rgba(spot.painter(mu, mv, spot.w, spot.h));
}
function paint({ width, height, list }) {
  const img = image(width, height);
  for (const s of list)
    for (let v = 0; v < s.h; v++)
      for (let u = 0; u < s.w; u++) {
        const c = texel(s, u, v);
        if (c[3] > 0) img.data.set(c, ((s.y + v) * width + s.x + u) * 4); // holes stay 0,0,0,0
      }
  return img;
}
function geometry(id, bones, { width, height }, bounds) {
  const r = (n) => Math.round(n * 1000) / 1000;
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: { identifier: `geometry.furn_${id}`, texture_width: width, texture_height: height, visible_bounds_width: bounds[0], visible_bounds_height: bounds[1], visible_bounds_offset: [0, bounds[1] / 2, 0] },
        bones: bones.map((b) => ({
          name: b.name,
          ...(b.parent ? { parent: b.parent } : {}),
          pivot: b.pivot.map(r),
          ...(b.cubes
            ? {
                cubes: b.cubes.map((c) => ({
                  origin: c.o.map(r),
                  size: c.s.map(r),
                  ...(c.inflate ? { inflate: c.inflate } : {}),
                  ...(c.rotation ? { pivot: c.pivot.map(r), rotation: c.rotation } : {}),
                  uv: Object.fromEntries(Object.entries(c.uv).map(([face, s]) => [face, { uv: [s.x, s.y], uv_size: [s.w, s.h] }])),
                })),
              }
            : {}),
        })),
      },
    ],
  };
}

// ---------- 3/4 view of a model, for previews ----------
/** Draws the model as the game would (same cubes, same face pictures), seen from the front left, `scale` screen px per model px. */
export function render(bones, scale = 5, yawDeg = 38, pitchDeg = 24) {
  const yaw = (yawDeg * Math.PI) / 180, pitch = (pitchDeg * Math.PI) / 180;
  const project = ([x, y, z]) => {
    const x1 = x * Math.cos(yaw) - z * Math.sin(yaw), z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
    return [x1, y * Math.cos(pitch) + z1 * Math.sin(pitch), -y * Math.sin(pitch) + z1 * Math.cos(pitch)]; // [right, up, away]
  };
  const quads = [];
  for (const bone of bones)
    for (const c of bone.cubes ?? []) {
      const g = c.inflate ?? 0;
      const [x0, y0, z0] = c.o.map((n) => n - g);
      const [sx, sy, sz] = c.s.map((n) => n + 2 * g);
      const turn = (p) => {
        if (!c.rotation) return p;
        const a = (c.rotation[0] * Math.PI) / 180;
        const [px, py, pz] = c.pivot;
        const y = p[1] - py, z = p[2] - pz;
        return [p[0], py + y * Math.cos(a) - z * Math.sin(a), pz + y * Math.sin(a) + z * Math.cos(a)];
      };
      // each face: a corner, the edge along the picture's u and the edge along its v, and how bright it is
      const faces = {
        north: [[x0, y0 + sy, z0], [sx, 0, 0], [0, -sy, 0], 0.86],
        south: [[x0, y0 + sy, z0 + sz], [sx, 0, 0], [0, -sy, 0], 0.7],
        east: [[x0, y0 + sy, z0], [0, 0, sz], [0, -sy, 0], 0.74],
        west: [[x0 + sx, y0 + sy, z0], [0, 0, sz], [0, -sy, 0], 0.62],
        up: [[x0, y0 + sy, z0], [sx, 0, 0], [0, 0, sz], 1],
        down: [[x0, y0, z0], [sx, 0, 0], [0, 0, sz], 0.5],
      };
      for (const [face, spot] of Object.entries(c.uv)) quads.push({ spot, at: faces[face], turn });
    }
  // screen bounds
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const corners = [];
  for (const q of quads)
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const [o, eu, ev] = q.at;
      corners.push(project(q.turn([o[0] + eu[0] * a + ev[0] * b, o[1] + eu[1] * a + ev[1] * b, o[2] + eu[2] * a + ev[2] * b])));
    }
  for (const [x, y] of corners) (minX = Math.min(minX, x)), (maxX = Math.max(maxX, x)), (minY = Math.min(minY, y)), (maxY = Math.max(maxY, y));
  const pad = 6;
  const img = image(Math.ceil((maxX - minX) * scale) + 2 * pad, Math.ceil((maxY - minY) * scale) + 2 * pad);
  const depth = new Float32Array(img.w * img.h).fill(Infinity);
  const step = 1 / (scale * 1.6);
  for (const { spot, at: [o, eu, ev, light], turn } of quads) {
    for (let v = 0; v < spot.h; v++)
      for (let u = 0; u < spot.w; u++) {
        const c = texel(spot, u, v);
        if (c[3] === 0) continue;
        const lit = [Math.round(c[0] * light), Math.round(c[1] * light), Math.round(c[2] * light), 255];
        for (let a = 0; a < 1; a += step)
          for (let b = 0; b < 1; b += step) {
            const fu = (u + a) / spot.w, fv = (v + b) / spot.h;
            const [x, y, z] = project(turn([o[0] + eu[0] * fu + ev[0] * fv, o[1] + eu[1] * fu + ev[1] * fv, o[2] + eu[2] * fu + ev[2] * fv]));
            const sx = Math.floor((x - minX) * scale) + pad, sy = Math.floor((maxY - y) * scale) + pad;
            const i = sy * img.w + sx;
            if (z < depth[i]) (depth[i] = z), img.data.set(lit, i * 4);
          }
      }
  }
  return img;
}

// ---------- icons (16 x 16, side view, facing left) ----------
function carIcon(kind, colour) {
  const g = image(16, 16);
  const R = (x, y, w, h, c) => rect(g, x, y, w, h, c);
  const wheelAt = (x, y = 11) => { R(x, y, 3, 3, C.tyre); R(x + 1, y + 1, 1, 1, C.hub); };
  const glass = "#9fd8ff";
  if (kind === "family_car" || kind === "police_car") {
    const police = kind === "police_car";
    const c = police ? C.policeWhite : colour;
    R(4, 5, 8, 4, c); R(5, 5, 6, 1, shade(c, -0.15));
    R(5, 6, 2, 2, glass); R(8, 6, 3, 2, glass);
    R(0, 9, 16, 3, c); R(0, 9, 16, 1, shade(c, 0.2));
    if (police) { R(0, 9, 4, 3, C.policeBlack); R(12, 9, 4, 3, C.policeBlack); R(4, 10, 8, 1, C.policeBlue); R(6, 4, 2, 1, C.sirenBlueOn); R(8, 4, 2, 1, C.sirenRedOn); }
    R(0, 12, 16, 1, C.under); R(0, 10, 1, 1, C.headlight); R(15, 10, 1, 1, C.taillight);
    wheelAt(2); wheelAt(11);
  } else if (kind === "fire_truck") {
    const c = C.fireRed;
    R(0, 4, 5, 8, c); R(1, 5, 3, 3, glass); R(5, 6, 11, 6, c);
    R(6, 7, 9, 3, C.steel); R(8, 7, 1, 3, C.steelDark); R(11, 7, 1, 3, C.steelDark);
    R(0, 10, 16, 1, C.fireStripe); R(0, 12, 16, 1, C.under);
    R(4, 4, 12, 1, C.ladder); for (let x = 5; x < 16; x += 2) R(x, 5, 1, 1, C.ladder);
    R(1, 3, 2, 1, C.sirenRedOn); R(0, 9, 1, 1, C.headlight);
    wheelAt(2); wheelAt(11);
  } else if (kind === "ice_cream_truck") {
    R(0, 7, 4, 5, C.cream); R(1, 8, 2, 2, glass); R(0, 7, 4, 1, C.icePink);
    R(4, 4, 12, 8, C.cream); R(4, 4, 12, 1, C.icePink); R(4, 10, 12, 1, C.icePink);
    R(7, 6, 6, 3, glass); for (let x = 6; x < 14; x++) R(x, 5, 1, 1, x % 2 ? C.awningRed : C.fireStripe);
    R(9, 3, 2, 1, C.cone); R(8, 1, 4, 2, C.icePink); R(9, 0, 2, 1, C.icePink); R(10, 0, 1, 1, C.cherry);
    R(0, 12, 16, 1, C.under); R(0, 10, 1, 1, C.headlight);
    wheelAt(2); wheelAt(11);
  } else if (kind === "school_bus") {
    const c = C.busYellow;
    R(0, 7, 2, 5, c); R(2, 3, 14, 9, c); R(2, 3, 14, 1, shade(c, -0.12));
    for (let x = 3; x < 15; x += 3) R(x, 5, 2, 3, glass);
    R(2, 9, 14, 1, C.busBlack); R(0, 12, 16, 1, C.under); R(0, 9, 1, 1, C.headlight); R(15, 10, 1, 1, C.taillight);
    wheelAt(3); wheelAt(11);
  } else if (kind === "car_key") {
    // a silver key on a ring, with a black fob and a red button
    for (let i = 0; i < 7; i++) R(8 + i, 8 - i, 2, 1, i < 6 ? C.chrome : C.hubDark);
    R(13, 4, 1, 1, C.chrome); R(12, 5, 1, 1, C.chrome);
    R(2, 8, 7, 6, C.tyre); R(3, 9, 5, 4, C.grille); R(4, 10, 2, 2, C.taillight); R(6, 11, 1, 1, C.chrome);
    R(1, 9, 1, 4, C.tyre); R(3, 14, 5, 1, C.tyre);
  }
  return g;
}

// ---------- pack files ----------
const json = (file, data) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};

function entityJson(id, v) {
  const colours = v.colours ? Object.keys(v.colours) : [];
  const [width, height] = v.box;
  return {
    format_version: "1.26.70",
    "minecraft:entity": {
      description: {
        identifier: `furn:${id}`,
        is_summonable: true,
        is_spawnable: false,
        properties: {
          "furn:siren": { type: "bool", default: false, client_sync: true },
          "furn:steer": { type: "int", range: [-1, 1], default: 0, client_sync: true },
        },
      },
      // One entity for every colour: the spawn item places "furn:family_car<furn:blue>", and that event picks the colour.
      component_groups: Object.fromEntries(colours.map((c, i) => [`furn:${c}`, { "minecraft:variant": { value: i } }])),
      events: {
        ...Object.fromEntries(colours.map((c) => [`furn:${c}`, { add: { component_groups: [`furn:${c}`] } }])),
        "furn:pick_up": {},
      },
      components: {
        "minecraft:type_family": { family: ["furn_car", "inanimate"] },
        "minecraft:collision_box": { width, height },
        "minecraft:physics": {},
        "minecraft:health": { value: 20, max: 20 },
        "minecraft:damage_sensor": { triggers: { cause: "all", deals_damage: "no" } },
        "minecraft:knockback_resistance": { value: 1.0 },
        "minecraft:fire_immune": {},
        "minecraft:persistent": {},
        "minecraft:body_rotation_always_follows_head": {},
        "minecraft:variable_max_auto_step": { base_value: 1.0625, controlled_value: 1.0625, jump_prevented_value: 1.0625 },
        "minecraft:buoyant": { apply_gravity: true, base_buoyancy: 1.0, movement_type: "none", can_auto_step_from_liquid: true, liquid_blocks: ["minecraft:water", "minecraft:flowing_water"] },
        "minecraft:interact": {
          interactions: [
            {
              on_interact: { filters: { test: "has_equipment", subject: "other", domain: "hand", value: "furn:car_key" }, event: "furn:pick_up", target: "self" },
              interact_text: "action.interact.furn.pick_up",
              swing: true,
            },
          ],
        },
        "minecraft:rideable": {
          seat_count: v.seats.length,
          family_types: ["player"],
          crouching_skip_interact: true,
          pull_in_entities: false,
          rider_can_interact: false,
          controlling_seat: 0,
          interact_text: "action.interact.furn.drive",
          dismount_mode: "default",
          seats: v.seats.map(([x, y, z]) => ({ position: [x / 16, y / 16, -z / 16] })),
        },
      },
    },
  };
}
function clientEntityJson(id, v) {
  const colours = v.colours ? Object.keys(v.colours) : undefined;
  return {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: `furn:${id}`,
        materials: { default: "entity_alphatest", glow: "entity_emissive_alpha" },
        textures: colours ? Object.fromEntries(colours.map((c) => [c, `textures/entity/cars/${id}_${c}`])) : { default: `textures/entity/cars/${id}` },
        geometry: { default: `geometry.furn_${id}` },
        animations: { drive: `animation.furn_car.drive_${String(v.wheel).replace(".", "_")}` },
        scripts: { animate: ["drive"] },
        render_controllers: [colours ? `controller.render.furn_car_${id}` : "controller.render.furn_car"],
      },
    },
  };
}
function renderControllers() {
  const base = (textures, arrays) => ({
    ...(arrays ? { arrays } : {}),
    geometry: "Geometry.default",
    materials: [{ "*": "Material.default" }, { glow: "Material.glow" }, { "siren_*": "Material.glow" }],
    textures,
    part_visibility: [
      { "*": true },
      { siren_red: "query.property('furn:siren') && math.mod(query.life_time, 0.6) < 0.3" },
      { siren_blue: "query.property('furn:siren') && math.mod(query.life_time, 0.6) >= 0.3" },
    ],
  });
  const all = { "controller.render.furn_car": base(["Texture.default"]) };
  for (const [id, v] of Object.entries(VEHICLES))
    if (v.colours) all[`controller.render.furn_car_${id}`] = base(["Array.skins[query.variant]"], { textures: { "Array.skins": Object.keys(v.colours).map((c) => `Texture.${c}`) } });
  return { format_version: "1.10.0", render_controllers: all };
}
function animations() {
  const all = {};
  for (const r of new Set(Object.values(VEHICLES).map((v) => v.wheel))) {
    // a wheel of radius r px turns 360 degrees every 2 * pi * r / 16 blocks
    const spin = [`query.modified_distance_moved * ${(-360 / ((2 * Math.PI * r) / 16)).toFixed(1)}`, 0, 0];
    const steer = [0, `query.property('furn:steer') * ${STEER_ANGLE}`, 0];
    all[`animation.furn_car.drive_${String(r).replace(".", "_")}`] = {
      loop: true,
      bones: { wheel_fl: { rotation: spin }, wheel_fr: { rotation: spin }, wheel_rl: { rotation: spin }, wheel_rr: { rotation: spin }, steer_fl: { rotation: steer }, steer_fr: { rotation: steer } },
    };
  }
  return { format_version: "1.8.0", animations: all };
}
function itemJson(id, entity, extra = {}) {
  return {
    format_version: "1.26.70",
    "minecraft:item": {
      description: { identifier: id, menu_category: { category: "items", group: "furn:cars" } },
      components: {
        "minecraft:icon": { textures: { default: id.replace(":", "_") } },
        "minecraft:display_name": { value: `item.${id}` },
        "minecraft:max_stack_size": 1,
        ...(entity ? { "minecraft:entity_placer": { entity } } : {}),
        ...extra,
      },
    },
  };
}
function recipeJson(id, [pattern, key]) {
  return {
    format_version: "1.20.10",
    "minecraft:recipe_shaped": {
      description: { identifier: id },
      tags: ["crafting_table"],
      pattern,
      key: Object.fromEntries(Object.entries(key).map(([k, item]) => [k, { item }])),
      unlock: { context: "AlwaysUnlocked" },
      result: { item: id, count: 1 },
    },
  };
}
/** The invisible block that is a driven car's headlights at night (Core's script moves it along and it removes itself). */
function lightBlock() {
  json(join(BP, "blocks", "car_light.json"), {
    format_version: "1.26.60",
    "minecraft:block": {
      description: { identifier: "furn:car_light", menu_category: { category: "none" } },
      components: {
        "minecraft:display_name": "tile.furn:car_light.name",
        "minecraft:geometry": "geometry.furn_car_light",
        "minecraft:material_instances": { "*": { texture: "furn_car_light", render_method: "alpha_test", ambient_occlusion: 0.0, face_dimming: false } },
        "minecraft:collision_box": false,
        "minecraft:selection_box": false,
        "minecraft:destructible_by_mining": { seconds_to_destroy: 0.0 },
        "minecraft:destructible_by_explosion": { explosion_resistance: 0.0 },
        "minecraft:loot": "loot_tables/blocks/car_light.json",
        "minecraft:replaceable": {},
        "minecraft:liquid_detection": { detection_rules: [{ liquid_type: "water", can_contain_liquid: false, on_liquid_touches: "broken" }] },
        "minecraft:movable": { movement_type: "popped" },
        "minecraft:light_emission": 13,
        "minecraft:light_dampening": 0,
        "minecraft:tick": { interval_range: [20, 20], looping: true },
        "furn:car_light": {},
      },
    },
  });
  json(join(BP, "loot_tables", "blocks", "car_light.json"), { pools: [] });
  json(join(RP, "models", "blocks", "car_light.geo.json"), {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: { identifier: "geometry.furn_car_light", texture_width: 16, texture_height: 16, visible_bounds_width: 1, visible_bounds_height: 1, visible_bounds_offset: [0, 0.5, 0] },
        bones: [{ name: "light", pivot: [0, 0, 0], cubes: [{ origin: [-0.5, 7.5, -0.5], size: [1, 1, 1], uv: { up: { uv: [0, 0], uv_size: [1, 1] } } }] }],
      },
    ],
  });
  writePng(join(RP, "textures", "blocks", "car_light.png"), image(16, 16));
  json(join(RP, "textures", "terrain_texture.json"), { resource_pack_name: "furniture", texture_name: "atlas.terrain", texture_data: { furn_car_light: { textures: "textures/blocks/car_light" } } });
}

function main() {
  const previewAt = process.argv.indexOf("--preview");
  const previewDir = previewAt >= 0 ? process.argv[previewAt + 1] : undefined;
  const itemTextures = {};
  const lang = ["## Cooper City Cars. Written by Cooper-City-Core/art/make-cars.mjs: change names there.", "furn:cars=Cars", "action.interact.furn.drive=Drive", "action.interact.furn.pick_up=Pick Up", "tile.furn:car_light.name=Car Headlights"];
  const catalog = [];
  const views = [];
  const icons = [];
  let cubes = 0;

  for (const [id, v] of Object.entries(VEHICLES)) {
    const variants = variantsOf(v);
    let atlas;
    const strip = [];
    for (const colour of variants) {
      const bones = v.model(colour ? v.colours[colour] : undefined);
      atlas = layout(bones);
      writePng(join(RP, "textures", "entity", "cars", `${id}${colour ? `_${colour}` : ""}.png`), paint(atlas));
      if (colour === variants[0]) {
        json(join(RP, "models", "entity", `${id}.geo.json`), geometry(id, bones, atlas, v.bounds));
        cubes += bones.reduce((n, b) => n + (b.cubes?.length ?? 0), 0);
        if (previewDir) views.push([id, render(bones, 6)], [`${id}_back`, render(bones, 4, 218)]);
      }
      if (previewDir && v.colours) strip.push(render(bones, 3));
      // item, icon, recipe, name
      const item = itemId(id, colour);
      const short = item.slice(5);
      const icon = carIcon(id, colour ? v.colours[colour] : undefined);
      icons.push([short, icon]);
      writePng(join(RP, "textures", "items", `${short}.png`), icon);
      itemTextures[`furn_${short}`] = { textures: `textures/items/${short}` };
      json(join(BP, "items", `${short}.json`), itemJson(item, `furn:${id}${colour ? `<furn:${colour}>` : ""}`));
      const [pattern, key] = v.recipe;
      json(join(BP, "recipes", `${short}.json`), recipeJson(item, [pattern, colour ? { ...key, D: `minecraft:${DYES[colour]}` } : key]));
      lang.push(`item.${item}=${itemName(v, colour)}`);
      catalog.push(item);
    }
    json(join(BP, "entities", `${id}.json`), entityJson(id, v));
    json(join(RP, "entity", `${id}.entity.json`), clientEntityJson(id, v));
    lang.push(`entity.furn:${id}.name=${v.name}`);
    if (previewDir && strip.length > 0) writePng(join(previewDir, `colours_${id}.png`), row(strip, 8, "#8fb8d8"));
  }
  json(join(RP, "render_controllers", "car.render_controllers.json"), renderControllers());
  json(join(RP, "animations", "car.animation.json"), animations());

  // the car key
  const key = carIcon("car_key");
  icons.push(["car_key", key]);
  writePng(join(RP, "textures", "items", "car_key.png"), key);
  itemTextures.furn_car_key = { textures: "textures/items/car_key" };
  json(join(BP, "items", "car_key.json"), itemJson("furn:car_key"));
  json(join(BP, "recipes", "car_key.json"), {
    format_version: "1.20.10",
    "minecraft:recipe_shapeless": {
      description: { identifier: "furn:car_key" },
      tags: ["crafting_table"],
      ingredients: [{ item: "minecraft:iron_ingot" }, { item: "minecraft:gold_nugget" }],
      unlock: { context: "AlwaysUnlocked" },
      result: { item: "furn:car_key", count: 1 },
    },
  });
  lang.push("item.furn:car_key=Car Key");
  catalog.push("furn:car_key");

  lightBlock();
  json(join(RP, "textures", "item_texture.json"), { resource_pack_name: "furniture", texture_name: "atlas.items", texture_data: Object.fromEntries(Object.entries(itemTextures).sort(([a], [b]) => a.localeCompare(b))) });
  json(join(BP, "item_catalog", "crafting_item_catalog.json"), {
    format_version: "1.26.50",
    "minecraft:crafting_items_catalog": { categories: [{ category_name: "items", groups: [{ group_identifier: { icon: "furn:family_car_red", name: "furn:cars" }, items: catalog }] }] },
  });
  mkdirSync(join(RP, "texts"), { recursive: true });
  writeFileSync(join(RP, "texts", "en_US.lang"), `${lang.join("\n")}\n`);

  if (previewDir) {
    for (const [id, img] of views) writePng(join(previewDir, `view_${id}.png`), onBackground(img, "#8fb8d8"));
    writePng(join(previewDir, "icons.png"), row(icons.map(([, icon]) => scaled(icon, 8)), 8, "#3b3e46"));
    writePng(join(previewDir, "pack_icon.png"), scaled(carsPackIcon(), 3));
  }
  console.log(`Cooper City Cars: ${Object.keys(VEHICLES).length} vehicles (${cubes} cubes), ${catalog.length} items${previewDir ? `, previews in ${previewDir}` : ""}`);
}

// ---------- images ----------
function image(w, h, fill) {
  const data = new Uint8Array(w * h * 4);
  const img = { w, h, data };
  if (fill) rect(img, 0, 0, w, h, fill);
  return img;
}
function rect(img, x, y, w, h, c) {
  const p = rgba(c);
  for (let j = Math.max(0, y); j < Math.min(img.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(img.w, x + w); i++) img.data.set(p, (j * img.w + i) * 4);
}
function blit(to, from, x, y) {
  for (let j = 0; j < from.h; j++)
    for (let i = 0; i < from.w; i++) {
      const o = (j * from.w + i) * 4;
      if (from.data[o + 3] > 0 && x + i < to.w && y + j < to.h) to.data.set([from.data[o], from.data[o + 1], from.data[o + 2], 255], ((y + j) * to.w + x + i) * 4);
    }
}
function scaled(img, k) {
  const out = image(img.w * k, img.h * k);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) out.data.set(img.data.subarray((Math.floor(y / k) * img.w + Math.floor(x / k)) * 4, (Math.floor(y / k) * img.w + Math.floor(x / k)) * 4 + 4), (y * out.w + x) * 4);
  return out;
}
function onBackground(img, c) {
  const out = image(img.w, img.h, c);
  blit(out, img, 0, 0);
  return out;
}
/** Images side by side (wrapping after `perRow`), on a background. */
function row(images, perRow, background) {
  const cw = Math.max(...images.map((i) => i.w)) + 8, ch = Math.max(...images.map((i) => i.h)) + 8;
  const out = image(Math.min(images.length, perRow) * cw + 8, Math.ceil(images.length / perRow) * ch + 8, background);
  images.forEach((img, i) => blit(out, img, 8 + (i % perRow) * cw, 8 + Math.floor(i / perRow) * ch));
  return out;
}
export function writePng(file, img) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, encodePng(img));
}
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
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
