// A tiny software renderer for check images: draws a Bedrock geometry (box UV and per-face UV cubes,
// bone and cube rotations) with its textures, from a chosen angle, as a PNG. Point-splatting with a
// depth buffer; good enough to see shapes and colours, not a copy of the game's renderer.
import { rotate } from "../../tools/geometry.mjs";
import { Img, boxFaces, PER_FACE, hex, mix } from "./lib.mjs";

const LIGHT = { up: 1, north: 0.92, xneg: 0.78, xpos: 0.78, south: 0.7, down: 0.55 };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Texture top-left corner, u direction and v direction of each face of the box lo..hi.
function faceFrame(face, lo, hi) {
  const [dx, dy, dz] = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
  switch (face) {
    case "north": return [[lo[0], hi[1], lo[2]], [dx, 0, 0], [0, -dy, 0]];
    case "south": return [[hi[0], hi[1], hi[2]], [-dx, 0, 0], [0, -dy, 0]];
    case "xneg": return [[lo[0], hi[1], hi[2]], [0, 0, -dz], [0, -dy, 0]];
    case "xpos": return [[hi[0], hi[1], lo[2]], [0, 0, dz], [0, -dy, 0]];
    case "up": return [[lo[0], hi[1], hi[2]], [dx, 0, 0], [0, 0, -dz]];
    default: return [[lo[0], lo[1], hi[2]], [dx, 0, 0], [0, 0, -dz]];
  }
}

/**
 * geo: one "minecraft:geometry" entry. textures: { "*": Img, <material_instance>: Img }.
 * opts: yaw, pitch (degrees), scale (screen px per model px), size [w, h], center [x, y, z] (model px
 * at the image centre), hide (bone names), pose ({ bone: [rx, ry, rz] } added to the bone's rotation),
 * modes ({ material: "opaque" | "blend" | "glow" }; glow draws alpha < 255 pixels as full-bright),
 * bg (colour or function(x, y)).
 */
export function renderGeometry(geo, textures, opts = {}) {
  const { yaw = 0, pitch = 0, scale = 8, size = [256, 256], center = [0, 8, 0], hide = [], pose = {}, modes = {}, bg = "#101418" } = opts;
  const [W, H] = size;
  const img = new Img(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img.set(x, y, typeof bg === "function" ? bg(x, y) : hex(bg));
  const depth = new Float32Array(W * H).fill(Infinity);
  const tw = geo.description.texture_width ?? 64, th = geo.description.texture_height ?? 64;
  const bones = new Map(geo.bones.map((b) => [b.name, b]));
  const chain = (b) => { const out = []; for (; b; b = bones.get(b.parent)) out.push(b); return out; };
  const ry = (yaw * Math.PI) / 180, rx = (pitch * Math.PI) / 180;
  const view = (p) => {
    let [x, y, z] = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
    [x, z] = [x * Math.cos(ry) - z * Math.sin(ry), x * Math.sin(ry) + z * Math.cos(ry)];
    [y, z] = [y * Math.cos(rx) + z * Math.sin(rx), -y * Math.sin(rx) + z * Math.cos(rx)]; // pitch > 0 looks down from above
    return [W / 2 + x * scale, H / 2 - y * scale, z];
  };
  for (const pass of [0, 1]) for (const bone of geo.bones) {
    const parents = chain(bone);
    if (parents.some((b) => hide.includes(b.name))) continue;
    const toWorld = (p, cube) => {
      if (cube.rotation) p = rotate(p, cube.pivot ?? cube.origin.map((o, i) => o + cube.size[i] / 2), cube.rotation);
      for (const b of parents) p = rotate(p, b.pivot ?? [0, 0, 0], add(b.rotation ?? [0, 0, 0], pose[b.name] ?? [0, 0, 0]));
      return p;
    };
    for (const cube of bone.cubes ?? []) {
      const g = cube.inflate ?? 0;
      const lo = cube.origin.map((o) => o - g), hi = cube.origin.map((o, i) => o + cube.size[i] + g);
      const faces = [];
      if (Array.isArray(cube.uv)) for (const [f, win] of Object.entries(boxFaces(cube.uv, cube.size))) faces.push([f, win, "*"]);
      else for (const [name, f] of Object.entries(cube.uv ?? {})) faces.push([PER_FACE[name], [...f.uv, ...f.uv_size], f.material_instance ?? "*"]);
      for (const [face, [u0, v0, uw, vh], mat] of faces) {
        const tex = textures[mat] ?? textures["*"];
        const mode = modes[mat] ?? "opaque";
        if ((mode === "blend") !== (pass === 1)) continue;
        const [p0, U, V] = faceFrame(face, lo, hi);
        const lenU = Math.hypot(...U), lenV = Math.hypot(...V);
        const nu = Math.max(1, Math.ceil(lenU * scale * 1.6)), nv = Math.max(1, Math.ceil(lenV * scale * 1.6));
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const s = (i + 0.5) / nu, t = (j + 0.5) / nv;
            const c = tex.get(((u0 + s * uw) * tex.w) / tw, ((v0 + t * vh) * tex.h) / th);
            if (!c[3]) continue;
            const p = toWorld([p0[0] + s * U[0] + t * V[0], p0[1] + s * U[1] + t * V[1], p0[2] + s * U[2] + t * V[2]], cube);
            const [sx, sy, sz] = view(p);
            const X = Math.floor(sx), Y = Math.floor(sy);
            if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const k = Y * W + X;
            if (sz >= depth[k]) continue;
            const glow = mode === "glow" && c[3] < 255;
            const lit = glow ? c : mix([0, 0, 0, 255], [c[0], c[1], c[2], 255], mode === "blend" ? 1 : LIGHT[face]);
            if (mode === "blend" && c[3] < 255) {
              img.over(X, Y, [lit[0], lit[1], lit[2], c[3]]);
              continue;
            }
            depth[k] = sz;
            img.set(X, Y, [lit[0], lit[1], lit[2], 255]);
          }
      }
    }
  }
  return img;
}
