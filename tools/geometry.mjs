// Block model size check: every geometry a block uses must fit in 30 px (1 + 14/16 blocks) per axis.
// The game rejects a bigger block at load with a content-log error like
//   Total length of parts for schematic 'geometry.x' on axis y is greater than 1 + 14/16ths
// and the block doesn't load. BDS (GameTests) never reports it, since geometry is client-side.
//
// Measured over all cubes of all bones of the geometry: each cube's 8 corners (grown by `inflate`),
// turned by the cube's rotation about its pivot (default: the cube's centre), then by its bone's and
// every parent bone's rotation about their pivots. The length on an axis is max - min of those corners.
// Rotations follow Blockbench's Bedrock convention (Euler order Z, Y, X; x mirrored). Only geometries
// named in a block's minecraft:geometry count (base components and permutations); item, attachable
// and entity models may be bigger. A block may use a geometry from any add-on (Cooper City rooms use
// Core's models), so every add-on's models are loaded for lookups.
//
// Usage: node tools/geometry.mjs [--list] [Addon-Name ...]   (no names = all add-ons; --list prints every
// block model's extent). Also run by check.mjs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot, selectAddons } from "./addons.mjs";

export const MAX_BLOCK_MODEL_PX = 30;
const EPSILON = 1e-6;
const AXES = ["x", "y", "z"];

function* walkFiles(dir, ext) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full, ext);
    else if (entry.name.toLowerCase().endsWith(ext)) yield full;
  }
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null; // check.mjs reports parse errors
  }
}

// The values of every key named `name`, at any depth.
function findKey(value, name, out = []) {
  if (Array.isArray(value)) value.forEach((v) => findKey(v, name, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (k === name) out.push(v);
      findKey(v, name, out);
    }
  return out;
}

const vec = (v, fallback = [0, 0, 0]) => (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number") ? v : fallback);

// Rotates point p about pivot by Bedrock Euler angles [rx, ry, rz] in degrees.
// Bedrock -> Blockbench: x is mirrored and rotation becomes [-rx, -ry, rz], applied X first, then Y, then Z.
// Folded back into Bedrock's own axes that is: about x by -rx, then about y by ry, then about z by -rz.
export function rotate(p, pivot, [rx, ry, rz]) {
  if (!rx && !ry && !rz) return p;
  const rad = Math.PI / 180;
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const a = -rx * rad, b = ry * rad, c = -rz * rad;
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

// Bounding box { min, max, cubes } of one geometry (a "minecraft:geometry" array entry), in model px.
export function geometryBounds(geo) {
  const bones = geo?.bones ?? [];
  const byName = new Map(bones.map((b) => [b.name, b]));
  // The bone and its parents, innermost first (stops on a loop).
  const chain = (bone) => {
    const out = [];
    for (let b = bone; b && !out.includes(b); b = byName.get(b.parent)) out.push(b);
    return out;
  };
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let cubes = 0;
  for (const bone of bones) {
    const parents = chain(bone);
    for (const cube of bone.cubes ?? []) {
      const origin = vec(cube.origin);
      const size = vec(cube.size);
      const grow = typeof cube.inflate === "number" ? cube.inflate : typeof bone.inflate === "number" ? bone.inflate : 0;
      const lo = origin.map((o) => o - grow);
      const hi = origin.map((o, i) => o + size[i] + grow);
      const pivot = vec(cube.pivot, origin.map((o, i) => o + size[i] / 2));
      const rotation = vec(cube.rotation);
      cubes++;
      for (let corner = 0; corner < 8; corner++) {
        let p = [0, 1, 2].map((i) => (corner >> i) & 1 ? hi[i] : lo[i]);
        p = rotate(p, pivot, rotation);
        for (const b of parents) p = rotate(p, vec(b.pivot), vec(b.rotation));
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], p[i]);
          max[i] = Math.max(max[i], p[i]);
        }
      }
    }
  }
  return { min, max, cubes };
}

const round = (n) => Math.round(n * 100) / 100;

// Every geometry defined under packs/RP/models of each add-on in root: id -> [{ file, geo }].
function loadGeometries(root) {
  const geos = new Map();
  const addons = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(root, d.name, "packs", "RP")));
  for (const { name } of addons)
    for (const f of walkFiles(join(root, name, "packs", "RP", "models"), ".json")) {
      const json = readJson(f);
      for (const geo of Array.isArray(json?.["minecraft:geometry"]) ? json["minecraft:geometry"] : []) {
        const id = geo?.description?.identifier;
        if (typeof id !== "string") continue;
        const entry = { addon: name, file: relative(root, f).replaceAll("\\", "/"), geo };
        (geos.get(id) ?? geos.set(id, []).get(id)).push(entry);
      }
    }
  return geos;
}

// Returns { models, problems, sizes }: models = block geometries measured; problems = "file: message"
// strings (empty = all fit); sizes = [{ addon, block, geometry, file, min, max }] for reporting.
// root: the folder holding the add-on folders (the repo; tests pass a fixture folder).
export function checkBlockModels(addonNames, root = repoRoot, limit = MAX_BLOCK_MODEL_PX) {
  const geos = loadGeometries(root);
  const problems = [];
  const sizes = [];
  for (const addon of addonNames)
    for (const f of walkFiles(join(root, addon, "packs", "BP", "blocks"), ".json")) {
      const block = readJson(f)?.["minecraft:block"];
      if (!block) continue;
      const id = block.description?.identifier ?? "?";
      const used = new Set(findKey(block, "minecraft:geometry").map((g) => (typeof g === "string" ? g : g?.identifier)).filter((g) => typeof g === "string"));
      for (const geoId of used) {
        // Prefer the add-on's own definition; missing geometry is xref.mjs's job.
        const defs = geos.get(geoId) ?? [];
        const def = defs.find((d) => d.addon === addon) ?? defs[0];
        if (!def) continue;
        const { min, max, cubes } = geometryBounds(def.geo);
        if (cubes === 0) continue;
        sizes.push({ addon, block: id, geometry: geoId, file: def.file, min, max });
        for (let i = 0; i < 3; i++) {
          const length = max[i] - min[i];
          if (length > limit + EPSILON)
            problems.push(
              `${relative(root, f).replaceAll("\\", "/")}: block ${id} (${addon}) uses ${geoId} (${def.file}), ` +
                `${round(length)} px long on axis ${AXES[i]} (${round(min[i])} to ${round(max[i])}); the game allows at most ${limit} px (1 + 14/16 blocks) and drops the block`,
            );
        }
      }
    }
  return { models: sizes.length, problems, sizes };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const addons = selectAddons(args.filter((a) => !a.startsWith("--")));
  const { models, problems, sizes } = checkBlockModels(addons);
  if (args.includes("--list"))
    for (const s of sizes) console.log(`${s.block} ${s.geometry}: ${AXES.map((a, i) => `${a} ${round(s.min[i])}..${round(s.max[i])}`).join(", ")}`);
  if (problems.length > 0) {
    console.error(`Block model size check FAILED (${problems.length}):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Block model size check: ${models} block models fit in ${MAX_BLOCK_MODEL_PX} px`);
}
