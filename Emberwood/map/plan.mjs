// Emberwood: the Hushwood map plan. Works out every block of the map in Node from a fixed seed (same
// seed, same map), so the world made on Bedrock Dedicated Server (runner.js) and the top-down picture
// (render.mjs) come from the same data. No game imports. The layout numbers (centre, radii, hideouts,
// pond, stream, cliff) live in ../src/hushwood.ts, shared with the game script; build it first
// (npm run build), this imports ../build/hushwood.js.
//
// Only integer hashing, + - * / and Math.sqrt / floor / round: no sin, cos or Math.random.
import * as L from "../build/hushwood.js";

/** Lowest block of the map (bedrock) and the highest a tree can reach. */
export const BOTTOM_Y = 54;
export const TOP_Y = 96;
/** The grid covers x and z from -HALF to HALF - 1. */
export const HALF = 128;
const SIDE = HALF * 2;
const HEIGHT = TOP_Y - BOTTOM_Y + 1;

// ===== Blocks =====
/** Every block the map uses. Index 0 is air. `pass`: solid first, then water, then plants (they need ground under them). */
export const PALETTE = [
  { id: "minecraft:air" },
  { id: "minecraft:bedrock" },
  { id: "minecraft:stone" },
  { id: "minecraft:dirt" },
  { id: "minecraft:grass_block" },
  { id: "minecraft:podzol" },
  { id: "minecraft:coarse_dirt" },
  { id: "minecraft:coal_ore" },
  { id: "minecraft:gravel" },
  { id: "minecraft:sand" },
  { id: "minecraft:mossy_cobblestone" },
  { id: "minecraft:water", pass: "water" },
  { id: "minecraft:oak_log" },
  { id: "minecraft:birch_log" },
  { id: "minecraft:spruce_log" },
  { id: "minecraft:dark_oak_log" },
  { id: "minecraft:oak_leaves" },
  { id: "minecraft:birch_leaves" },
  { id: "minecraft:spruce_leaves" },
  { id: "minecraft:dark_oak_leaves" },
  { id: "minecraft:short_grass", pass: "plants" },
  { id: "minecraft:fern", pass: "plants" },
  { id: "minecraft:dandelion", pass: "plants" },
  { id: "minecraft:poppy", pass: "plants" },
  { id: "minecraft:cornflower", pass: "plants" },
  { id: "minecraft:oxeye_daisy", pass: "plants" },
  { id: "minecraft:azure_bluet", pass: "plants" },
  { id: "minecraft:sweet_berry_bush", states: { growth: 3 }, pass: "plants" },
  { id: "minecraft:brown_mushroom", pass: "plants" },
  { id: "minecraft:red_mushroom", pass: "plants" },
];
const B = Object.fromEntries(PALETTE.map((p, i) => [p.id.replace("minecraft:", ""), i]));
const LOG = { oak: B.oak_log, birch: B.birch_log, spruce: B.spruce_log, dark_oak: B.dark_oak_log };
const LEAVES = { oak: B.oak_leaves, birch: B.birch_leaves, spruce: B.spruce_leaves, dark_oak: B.dark_oak_leaves };
const FLOWERS = [B.dandelion, B.poppy, B.cornflower, B.oxeye_daisy, B.azure_bluet];

// ===== Seeded numbers =====
/** A number 0..1 for a grid spot and a salt: the same inputs always give the same number. */
function hash(x, z, salt) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul((salt + L.HUSHWOOD_SEED) | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
/** Smooth value noise 0..1 with features about `scale` blocks across. */
function noise(x, z, scale, salt) {
  const gx = Math.floor(x / scale);
  const gz = Math.floor(z / scale);
  const fx = smooth(x / scale - gx);
  const fz = smooth(z / scale - gz);
  const a = hash(gx, gz, salt);
  const b = hash(gx + 1, gz, salt);
  const c = hash(gx, gz + 1, salt);
  const d = hash(gx + 1, gz + 1, salt);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
const ramp = (v, from, to) => (v <= from ? 0 : v >= to ? 1 : smooth((v - from) / (to - from)));
const dist = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));

/** Distance from a point to the stream's line. */
function streamDistance(x, z) {
  let best = Infinity;
  const pts = L.STREAM;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, dist(x, z, a.x + vx * t, a.z + vz * t));
  }
  return best;
}

// ===== The plan =====
export function planHushwood() {
  const grid = new Uint8Array(SIDE * SIDE * HEIGHT);
  const idx = (x, y, z) => ((x + HALF) * SIDE + (z + HALF)) * HEIGHT + (y - BOTTOM_Y);
  const inGrid = (x, y, z) => x >= -HALF && x < HALF && z >= -HALF && z < HALF && y >= BOTTOM_Y && y <= TOP_Y;
  const get = (x, y, z) => (inGrid(x, y, z) ? grid[idx(x, y, z)] : 0);
  const set = (x, y, z, b) => {
    if (inGrid(x, y, z)) grid[idx(x, y, z)] = b;
  };
  const heights = new Int16Array(SIDE * SIDE).fill(-1);
  const hIdx = (x, z) => (x + HALF) * SIDE + (z + HALF);
  const heightAt = (x, z) => (x >= -HALF && x < HALF && z >= -HALF && z < HALF ? heights[hIdx(x, z)] : -1);
  const cx = L.MAP_CENTER.x;
  const cz = L.MAP_CENTER.z;
  const G = L.GROUND_Y;
  const stats = { columns: 0, trees: { oak: 0, birch: 0, spruce: 0, dark_oak: 0, great_oak: 0 }, coal: 0, water: 0, plants: 0 };

  const radiusOf = (x, z) => dist(x, z, cx, cz);
  const waterDistance = (x, z) => Math.min(streamDistance(x, z), dist(x, z, L.POND.x, L.POND.z) - L.POND.r);
  const meadow = L.HIDEOUTS[1];
  const rock = L.HIDEOUTS[3];
  const inDisc = (x, z) => radiusOf(x, z) <= L.MAP_RADIUS - (noise(x, z, 7, 91) * 3 - 1.5);

  // 1. Heights: gentle rolling ground, flat round camp, meadow and water; the cliff rises out of it.
  const cliffHeight = (x, z) => {
    const d = dist(x, z, L.CLIFF.x, L.CLIFF.z);
    // Steep on the side that faces camp, a gentle slope up the back.
    const tx = cx - L.CLIFF.x;
    const tz = cz - L.CLIFF.z;
    const facing = d > 0 ? ((x - L.CLIFF.x) * tx + (z - L.CLIFF.z) * tz) / (d * Math.sqrt(tx * tx + tz * tz)) : 0;
    const slope = 0.55 + 2.6 * Math.max(0, facing);
    const bumpy = noise(x, z, 4, 17) * 2;
    return G + L.CLIFF.top + bumpy - slope * Math.max(0, d - L.CLIFF.r);
  };
  const isCliff = new Uint8Array(SIDE * SIDE);
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      if (!inDisc(x, z)) continue;
      const r = radiusOf(x, z);
      let n = (noise(x, z, 30, 1) * 2 - 1) * 3.2 + (noise(x, z, 11, 2) * 2 - 1) * 1.3;
      const flat = Math.min(ramp(r, 15, 30), ramp(waterDistance(x, z), 4, 9), ramp(dist(x, z, meadow.x, meadow.z), 9, 15));
      let h = Math.round(G + n * flat);
      const c = Math.round(cliffHeight(x, z));
      if (c >= h + 2) {
        h = c;
        isCliff[hIdx(x, z)] = 1;
      }
      heights[hIdx(x, z)] = h;
    }

  // 2. Ground columns: bedrock, stone, dirt, and grass (podzol in the dark treeline, bare stone on the cliff).
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      const h = heightAt(x, z);
      if (h < 0) continue;
      stats.columns++;
      const cliff = isCliff[hIdx(x, z)] === 1;
      const r = radiusOf(x, z);
      set(x, BOTTOM_Y, z, B.bedrock);
      for (let y = BOTTOM_Y + 1; y <= h; y++) set(x, y, z, B.stone);
      if (!cliff) {
        for (let y = h - 3; y < h; y++) set(x, y, z, B.dirt);
        const patch = noise(x, z, 6, 23);
        set(x, h, z, r > L.TREELINE_RADIUS - 2 ? (patch > 0.55 ? B.coarse_dirt : B.podzol) : patch > 0.82 && r > 20 ? B.coarse_dirt : B.grass_block);
      } else if (noise(x, z, 3, 29) > 0.78 && h < G + L.CLIFF.top) {
        // Grassy tufts on the cliff's lower slopes.
        set(x, h - 1, z, B.dirt);
        set(x, h, z, B.grass_block);
      }
    }
  // Coal in the cliff: plenty in the faces you can see, a little inside for digging.
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      if (!isCliff[hIdx(x, z)]) continue;
      const h = heightAt(x, z);
      for (let y = G - 3; y <= h; y++) {
        if (get(x, y, z) !== B.stone) continue;
        const exposed = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => heightAt(x + dx, z + dz) < y) || y === h;
        if (hash(x * 7 + y, z * 13 - y, 41) < (exposed ? 0.2 : 0.045)) {
          set(x, y, z, B.coal_ore);
          stats.coal++;
        }
      }
    }

  // 3. Water: the pond by camp (two deep), the stream (one deep, in a flat bed), a pool at its end, the Hunter's rock.
  const last = L.STREAM[L.STREAM.length - 1];
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      if (heightAt(x, z) < 0) continue;
      const pond = dist(x, z, L.POND.x, L.POND.z) < L.POND.r + (noise(x, z, 3, 51) - 0.5) * 1.2;
      const pool = dist(x, z, last.x, last.z) < 2.8 || dist(x, z, rock.x, rock.z) < 3.4;
      const stream = streamDistance(x, z) < 1.25;
      if (!pond && !pool && !stream) continue;
      const deep = pond || pool;
      set(x, G, z, B.air);
      set(x, G - 1, z, B.water);
      if (deep) set(x, G - 2, z, B.water);
      set(x, deep ? G - 3 : G - 2, z, hash(x, z, 53) < 0.5 ? B.gravel : B.sand);
      heights[hIdx(x, z)] = deep ? G - 3 : G - 2;
      stats.water += deep ? 2 : 1;
    }
  for (let x = rock.x - 2; x <= rock.x + 2; x++)
    for (let z = rock.z - 2; z <= rock.z + 2; z++)
      if (dist(x, z, rock.x, rock.z) < 1.5) {
        for (let y = G - 3; y <= G + 1; y++) set(x, y, z, y === G + 1 ? B.mossy_cobblestone : B.stone);
        heights[hIdx(x, z)] = G + 1;
      }
  // Sand round the pond's edge.
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      if (get(x, G, z) !== B.grass_block) continue;
      const nearWater = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dz]) => get(x + dx, G - 1, z + dz) === B.water);
      if (nearWater && dist(x, z, L.POND.x, L.POND.z) < L.POND.r + 3 && hash(x, z, 57) < 0.6) set(x, G, z, B.sand);
    }

  // 4. Trees.
  const treeFree = (x, z) => {
    const top = get(x, heightAt(x, z), z);
    return top === B.grass_block || top === B.podzol || top === B.coarse_dirt || top === B.dirt || top === B.stone;
  };
  const putLog = (x, y, z, b) => {
    const at = get(x, y, z);
    if (at === B.air || at === LEAVES.oak || at === LEAVES.birch || at === LEAVES.spruce || at === LEAVES.dark_oak) set(x, y, z, b);
  };
  const putLeaf = (x, y, z, b) => {
    if (get(x, y, z) === B.air) set(x, y, z, b);
  };
  const blob = (x, y, z, r, b, salt) => {
    const ri = Math.ceil(r);
    for (let dx = -ri; dx <= ri; dx++)
      for (let dz = -ri; dz <= ri; dz++) {
        const d2 = dx * dx + dz * dz;
        if (d2 > r * r) continue;
        // Ragged edges: drop some corner leaves.
        if (d2 > (r - 1) * (r - 1) && hash(x + dx * 3, z + dz * 5 + y, salt) < 0.35) continue;
        putLeaf(x + dx, y, z + dz, b);
      }
  };
  function oakLike(kind, x, y, z, height, salt) {
    const log = LOG[kind];
    const leaf = LEAVES[kind];
    for (let i = 0; i < height; i++) putLog(x, y + i, z, log);
    blob(x, y + height - 3, z, 2.5, leaf, salt);
    blob(x, y + height - 2, z, 2.5, leaf, salt + 1);
    blob(x, y + height - 1, z, 1.5, leaf, salt + 2);
    blob(x, y + height, z, 1.2, leaf, salt + 3);
  }
  function spruce(x, y, z, height, salt) {
    for (let i = 0; i < height; i++) putLog(x, y + i, z, LOG.spruce);
    const radii = [0, 1, 1, 2, 1, 2, 2.5, 1.5, 2.5, 3];
    for (let i = 0; i <= height - 2 && i < radii.length; i++) {
      const r = radii[i];
      if (r === 0) putLeaf(x, y + height, z, LEAVES.spruce);
      else blob(x, y + height - i, z, r + 0.3, LEAVES.spruce, salt + i);
    }
  }
  /** A 2 x 2 trunk (x..x+1, z..z+1) with a wide flat canopy: dark oak, or oak for the great old oak. */
  function wide(kind, x, y, z, height, canopy, salt) {
    for (let i = 0; i < height; i++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) putLog(x + dx, y + i, z + dz, LOG[kind]);
    const leaf = LEAVES[kind];
    const blob2 = (yy, r, s) => {
      const ri = Math.ceil(r) + 1;
      for (let dx = -ri; dx <= ri + 1; dx++)
        for (let dz = -ri; dz <= ri + 1; dz++) {
          const d = dist(dx, dz, 0.5, 0.5);
          if (d > r + 0.7) continue;
          if (d > r - 0.5 && hash(x + dx * 3, z + dz * 5 + yy, s) < 0.4) continue;
          putLeaf(x + dx, yy, z + dz, leaf);
        }
    };
    blob2(y + height - 2, canopy, salt);
    blob2(y + height - 1, canopy, salt + 1);
    blob2(y + height, canopy - 1.2, salt + 2);
  }
  const sameHeight2x2 = (x, z) => {
    const h = heightAt(x, z);
    return [[1, 0], [0, 1], [1, 1]].every(([dx, dz]) => heightAt(x + dx, z + dz) === h && treeFree(x + dx, z + dz));
  };

  // The great old oak by the Lumberjack's hideout.
  const great = { x: L.HIDEOUTS[0].x + 3, z: L.HIDEOUTS[0].z - 1 };
  const treeSpots = [];
  {
    const h = Math.max(heightAt(great.x, great.z), heightAt(great.x + 1, great.z), heightAt(great.x, great.z + 1), heightAt(great.x + 1, great.z + 1));
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let y = heightAt(great.x + dx, great.z + dz) + 1; y <= h; y++) set(great.x + dx, y, great.z + dz, B.dirt);
    wide("oak", great.x, h + 1, great.z, 10, 4, 301);
    stats.trees.great_oak++;
  }
  const hideoutNear = (x, z, r) => L.HIDEOUTS.some((hd) => dist(x, z, hd.x, hd.z) < r);
  for (const ring of ["forest", "treeline"]) {
    const cell = ring === "forest" ? 5 : 3;
    for (let gx = -HALF; gx < HALF; gx += cell)
      for (let gz = -HALF; gz < HALF; gz += cell) {
        const x = gx + Math.floor(hash(gx, gz, ring === "forest" ? 101 : 103) * cell);
        const z = gz + Math.floor(hash(gz, gx, ring === "forest" ? 107 : 109) * cell);
        const h = heightAt(x, z);
        if (h < 0 || !treeFree(x, z)) continue;
        const r = radiusOf(x, z);
        const outer = r >= L.TREELINE_RADIUS;
        if ((ring === "treeline") !== outer) continue;
        if (r > L.MAP_RADIUS - 2) continue;
        let p = outer ? 0.97 : 0.78 * ramp(r, 15, 27);
        if (waterDistance(x, z) < 3.5) continue;
        if (dist(x, z, meadow.x, meadow.z) < 11) continue;
        if (hideoutNear(x, z, 3.5) || dist(x, z, great.x, great.z) < 6) continue;
        if (isCliff[hIdx(x, z)]) p *= 0.12;
        const roll = hash(x, z, 111);
        if (roll >= p) continue;
        const pick = hash(x, z, 113);
        const salt = 200 + ((x * 31 + z * 17) & 1023);
        const tall = hash(x, z, 117);
        let kind = outer ? (pick < 0.62 ? "dark_oak" : "spruce") : pick < 0.45 ? "oak" : pick < 0.7 ? "birch" : pick < 0.85 ? "spruce" : "dark_oak";
        if (kind === "dark_oak" && !sameHeight2x2(x, z)) kind = outer ? "spruce" : "oak";
        if (kind === "oak") oakLike("oak", x, h + 1, z, 4 + Math.floor(tall * 3), salt);
        else if (kind === "birch") oakLike("birch", x, h + 1, z, 5 + Math.floor(tall * 3), salt);
        else if (kind === "spruce") spruce(x, h + 1, z, (outer ? 8 : 6) + Math.floor(tall * 4), salt);
        else wide("dark_oak", x, h + 1, z, (outer ? 7 : 5) + Math.floor(tall * 3), outer ? 3.6 : 3.2, salt);
        stats.trees[kind]++;
        treeSpots.push({ x, z, kind });
      }
  }

  // 5. Plants on the grass: tall grass and ferns, flowers (lots in the Gardener's meadow), berry bushes, mushrooms in the dark.
  for (let x = -HALF; x < HALF; x++)
    for (let z = -HALF; z < HALF; z++) {
      const h = heightAt(x, z);
      if (h < 0) continue;
      const top = get(x, h, z);
      if (get(x, h + 1, z) !== B.air) continue;
      const r = radiusOf(x, z);
      const roll = hash(x, z, 131);
      const which = hash(x, z, 137);
      let plant = 0;
      if (top === B.grass_block) {
        if (dist(x, z, meadow.x, meadow.z) < 10) plant = roll < 0.45 ? FLOWERS[Math.floor(which * FLOWERS.length)] : roll < 0.7 ? B.short_grass : 0;
        else if (r < 14) plant = roll < 0.06 ? B.short_grass : 0;
        else if (roll < 0.2) plant = B.short_grass;
        else if (roll < 0.25) plant = B.fern;
        else if (roll < 0.27) plant = FLOWERS[Math.floor(which * FLOWERS.length)];
        else if (roll < 0.278 && r > 24) plant = B.sweet_berry_bush;
      } else if (top === B.podzol && roll < 0.04) plant = which < 0.5 ? B.brown_mushroom : B.red_mushroom;
      if (plant) {
        set(x, h + 1, z, plant);
        stats.plants++;
      }
    }

  // 6. Animals for the Hunter (spawned by the runner, they walk about from there).
  const animals = [];
  const kinds = ["minecraft:pig", "minecraft:cow", "minecraft:sheep", "minecraft:chicken", "minecraft:rabbit"];
  for (let i = 0, tries = 0; animals.length < 30 && tries < 2000; tries++) {
    const x = Math.floor(hash(tries, 7, 151) * 180) - 90;
    const z = Math.floor(hash(7, tries, 157) * 180) - 90;
    const r = radiusOf(x, z);
    const h = heightAt(x, z);
    if (r < 22 || r > 92 || h < 0 || get(x, h, z) !== B.grass_block || isCliff[hIdx(x, z)]) continue;
    if (get(x, h + 1, z) !== B.air && PALETTE[get(x, h + 1, z)].pass !== "plants") continue;
    if (get(x, h + 2, z) !== B.air) continue;
    animals.push({ type: kinds[i++ % kinds.length], x, y: h + 1, z });
  }

  // 7. Checks: the things the game counts on.
  const problems = [];
  for (const [i, hd] of L.HIDEOUTS.entries()) {
    const h = heightAt(hd.x, hd.z);
    if (h < 0 || get(hd.x, h + 1, hd.z) === B.water || get(hd.x, h, hd.z) === B.water) problems.push(`hideout ${i} has no dry ground`);
    if (dist(hd.x, hd.z, cx, cz) > L.EDGE_RADIUS - 8) problems.push(`hideout ${i} is too close to the edge`);
  }
  let pondNearCamp = 0;
  for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) if (dist(x, z, 0, 0) <= 11 && get(x, G - 1, z) === B.water) pondNearCamp++;
  if (pondNearCamp < 6) problems.push(`only ${pondNearCamp} water blocks within 11 of camp: the Hunter needs at least 3`);
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) if (dist(x, z, 0, 0) <= 7 && heightAt(x, z) !== G) problems.push(`camp ground not flat at ${x},${z}`);
  if (stats.coal < 40) problems.push(`only ${stats.coal} coal ore`);

  return { grid, get, heightAt, idx, stats, animals, treeSpots, problems, pondNearCamp, great };
}

// ===== For the runner: every column as runs of blocks =====
/** Columns, x-major from -HALF, z from -HALF; each a string of runs, 3 characters a run (y offset, length, block),
 *  each character 0x100 + the number. Empty string = nothing in that column. */
export function encodePlan(plan) {
  const rows = [];
  for (let x = -HALF; x < HALF; x++) {
    const cols = [];
    for (let z = -HALF; z < HALF; z++) {
      let s = "";
      let y = BOTTOM_Y;
      while (y <= TOP_Y) {
        const b = plan.get(x, y, z);
        let n = 1;
        while (y + n <= TOP_Y && plan.get(x, y + n, z) === b) n++;
        if (b !== 0) s += String.fromCharCode(0x100 + (y - BOTTOM_Y), 0x100 + n, 0x100 + b);
        y += n;
      }
      cols.push(s);
    }
    rows.push(cols);
  }
  return {
    version: L.HUSHWOOD_VERSION,
    marker: { objective: L.MAP_OBJECTIVE, participant: L.MAP_PARTICIPANT },
    // Beside the Ember, like the game's SPAWN_OFFSET.
    spawn: { x: L.MAP_CENTER.x - 2, y: L.GROUND_Y + 1, z: L.MAP_CENTER.z },
    bottom: BOTTOM_Y,
    half: HALF,
    palette: PALETTE,
    rows,
    animals: plan.animals,
  };
}
