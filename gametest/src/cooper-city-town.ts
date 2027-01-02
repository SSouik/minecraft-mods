// Cooper City Town: build kits. A player holding a kit (furn:kit_<building>) sees its layout on the ground and taps
// to build there (Core's src/kitplacer.ts); a kit block of the old kind is tapped. Either way Core's script
// (src/buildkits.ts) raises the building from its blueprint (Core's src/blueprints/, which the runner copies in as blueprints.js).
// The tests work out where every block should be with their own turning tables (TURN, DIR_AFTER), not Core's maths.
import { BlockPermutation, Direction, type Entity, GameMode, ItemStack, system, Vector3 } from "@minecraft/server";
import { LookDuration, type SimulatedPlayer, type Test } from "@minecraft/server-gametest";
import { BLUEPRINTS, MAX_SIZE, SELFTEST, SELFTEST_BIG, inLayout, layoutOf, pensOf as recordPens, type Blueprint, type Cardinal, type Entry } from "./blueprints.js";
import { BIG_FLOOR, BIG_FLOOR_SIDE, expect, gametest, note } from "./harness.js";

/** Kit builds run apart from the other tests (they place hundreds of blocks), and at most 8 buildings at a time (two
 *  kits, each facing four ways): Core remembers 12 builds at once and tells the next player the builders are busy. */
const BATCH = "cooper-city-kits";
const batchOf = (bp: Blueprint): string => `${BATCH}-${"abcdefgh"[Math.floor(Object.keys(BLUEPRINTS).indexOf(bp.id) / 2)]}`;
/** The Animal Farm's own tests: each builds a whole farm on the big floor. */
const FARM_BATCH = `${BATCH}-animals`;
const FACINGS: Cardinal[] = ["south", "west", "north", "east"];
/** The test area: 13 x 13, its stone floor at relative y = 1. A kit stands on it (y = 2); the ground layer replaces the floor.
 *  A building wider or deeper than that (the Crop Farm, the Animal Farm) gets the big floor, 17 x 17. */
const AREA = 13;
const isBig = (bp: Blueprint): boolean => Math.max(bp.layers[0][0].length, bp.layers[0].length) > AREA;
const areaOf = (bp: Blueprint): number => (isBig(bp) ? BIG_FLOOR_SIDE : AREA);
const FLOOR_Y = 1;

/** Where a cell [columns right of the kit, rows in front of the kit] ends up for a building that faces each way: [x, z]. */
const TURN: Record<Cardinal, (dc: number, dr: number) => [number, number]> = {
  south: (dc, dr) => [dc, dr],
  west: (dc, dr) => [-dr, dc],
  north: (dc, dr) => [-dc, -dr],
  east: (dc, dr) => [dr, -dc],
};
/** DIR_AFTER[building faces][direction in the blueprint] = the direction in the world. */
const DIR_AFTER: Record<Cardinal, Record<Cardinal, Cardinal>> = {
  south: { north: "north", east: "east", south: "south", west: "west" },
  west: { north: "east", east: "south", south: "west", west: "north" },
  north: { north: "south", east: "west", south: "north", west: "east" },
  east: { north: "west", east: "north", south: "east", west: "south" },
};
/** facing_direction (ladders, barrels): 2 north, 3 south, 4 west, 5 east turn with the building; 0 down and 1 up don't. */
const FACING_DIRS: Cardinal[] = ["north", "south", "west", "east"];
const facingDirAfter = (facing: Cardinal, value: number): number =>
  value >= 2 && value <= 5 ? 2 + FACING_DIRS.indexOf(DIR_AFTER[facing][FACING_DIRS[value - 2]]) : value;
/** weirdo_direction (vanilla stairs): the index is the state, the name is the stairs' high side (the Hotel's stairs). */
const WEIRDO_DIRS: Cardinal[] = ["east", "west", "south", "north"];
const weirdoAfter = (facing: Cardinal, value: number): number => WEIRDO_DIRS.indexOf(DIR_AFTER[facing][WEIRDO_DIRS[value]]);

// ===== the "building finished" script event Core sends =====
interface BuiltPen {
  id: string;
  type: string;
  count: number;
  min: Vector3;
  max: Vector3;
}
interface Built {
  blueprint: string;
  kit: Vector3;
  facing: string;
  job: string;
  worker: Vector3;
  /** Only for a building with animals. */
  pens?: BuiltPen[];
}
const built = new Map<string, Built>();
const keyOf = (p: Vector3): string => `${p.x},${p.y},${p.z}`;
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:kit_built") return;
    const m = JSON.parse(e.message) as Built;
    built.set(keyOf(m.kit), m);
  },
  { namespaces: ["furn"] },
);

// ===== helpers =====
type Site = { bp: Blueprint; facing: Cardinal; kit: Vector3; cols: number; rows: number; layers: number };

/** Relative position of a blueprint cell. */
function cellPos(site: Site, col: number, row: number, layer: number): Vector3 {
  const [dx, dz] = TURN[site.facing](col - site.bp.kit[0], row - site.bp.kit[1]);
  return { x: site.kit.x + dx, y: site.kit.y + layer - site.bp.kit[2], z: site.kit.z + dz };
}

/** A site for the building in the test area: the kit placed so the whole footprint fits, as near the middle as it goes. */
/** The map's size, from the blueprint (the tests' own count): a tile per column built in some layer, a bar per side of one with no tile next to it. */
function mapSize(bp: Blueprint): { tiles: number; bars: number } {
  const on = (c: number, r: number): boolean => bp.layers.some((layer) => (layer[r]?.[c] ?? " ") !== " ");
  let tiles = 0;
  let bars = 0;
  for (let r = 0; r < bp.layers[0].length; r++)
    for (let c = 0; c < bp.layers[0][0].length; c++) {
      if (!on(c, r)) continue;
      tiles++;
      bars += [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dc, dr]) => !on(c + dc, r + dr)).length;
    }
  return { tiles, bars };
}

function siteFor(bp: Blueprint, facing: Cardinal, kitY = FLOOR_Y + 1): Site {
  const site: Site = { bp, facing, kit: { x: 0, y: kitY, z: 0 }, cols: bp.layers[0][0].length, rows: bp.layers[0].length, layers: bp.layers.length };
  const xs: number[] = [];
  const zs: number[] = [];
  for (const c of [0, site.cols - 1])
    for (const r of [0, site.rows - 1]) {
      const p = cellPos(site, c, r, 0);
      xs.push(p.x);
      zs.push(p.z);
    }
  const fit = (v: number[]): number => -Math.min(...v) + Math.floor((areaOf(bp) - (Math.max(...v) - Math.min(...v) + 1)) / 2);
  site.kit = { x: fit(xs), y: kitY, z: fit(zs) };
  return site;
}

function eachCell(site: Site, fn: (ch: string, at: Vector3, cell: [number, number, number]) => void): void {
  for (let layer = 0; layer < site.layers; layer++)
    for (let row = 0; row < site.rows; row++) for (let col = 0; col < site.cols; col++) fn(site.bp.layers[layer][row][col], cellPos(site, col, row, layer), [col, row, layer]);
}

function placeKit(test: Test, site: Site): void {
  expect(test.getBlock({ x: 6, y: FLOOR_Y, z: 6 }).typeId === "minecraft:stone", "the test floor isn't at relative y = 1");
  const perm = BlockPermutation.resolve(`furn:kit_${site.bp.id}`).withState("minecraft:cardinal_direction" as never, site.facing as never);
  test.setBlockPermutation(perm, site.kit);
}

/** Taps the kit the way `/scriptevent furn:build_kit <x> <y> <z>` does (no player needed, so it works on every side of the area). */
function tapKit(test: Test, site: Site): void {
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `${w.x} ${w.y} ${w.z}`);
}

/** Waits for Core's "finished" event for the building whose kit stood at the site. Returns it with the ticks it took. */
async function waitBuilt(test: Test, site: Site, maxTicks: number): Promise<{ event: Built | undefined; ticks: number }> {
  const key = keyOf(test.worldBlockLocation(site.kit));
  let ticks = 0;
  while (!built.has(key) && ticks < maxTicks) {
    await test.idle(5);
    ticks += 5;
  }
  return { event: built.get(key), ticks };
}

/** What is in the site's box (and 5 blocks under it) right now, for "nothing changed" checks. */
function snapshot(test: Test, site: Site): string {
  const parts: string[] = [];
  const corners = [cellPos(site, 0, 0, 0), cellPos(site, site.cols - 1, site.rows - 1, 0)];
  const [x0, x1] = [Math.min(corners[0].x, corners[1].x), Math.max(corners[0].x, corners[1].x)];
  const [z0, z1] = [Math.min(corners[0].z, corners[1].z), Math.max(corners[0].z, corners[1].z)];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = FLOOR_Y - 5; y < FLOOR_Y + site.layers; y++) {
        const b = test.getBlock({ x, y, z });
        parts.push(`${b.typeId}${JSON.stringify(b.permutation.getAllStates())}`);
      }
  return parts.join("|");
}

// ===== animal pens (the Animal Farm) =====
/** Core tags the animals a kit brings. */
const ANIMAL_TAG = "furn:farm_animal";
const FARM_ANIMALS = ["minecraft:cow", "minecraft:sheep", "minecraft:pig", "minecraft:chicken"];

/** The pens the built event should name, worked out here (the tests' own turning table): the floor box in world
 *  block coordinates, min and max inclusive, from the kit's level to the block above it. */
function pensOf(test: Test, site: Site): BuiltPen[] {
  return (site.bp.animals ?? []).map((a) => {
    const p = test.worldBlockLocation(cellPos(site, ...a.from));
    const q = test.worldBlockLocation(cellPos(site, ...a.to));
    return { id: a.pen, type: a.type, count: a.count, min: { x: Math.min(p.x, q.x), y: p.y, z: Math.min(p.z, q.z) }, max: { x: Math.max(p.x, q.x), y: p.y + 1, z: Math.max(p.z, q.z) } };
  });
}

/** The animals of a kind whose feet are in a box of blocks (world coordinates, inclusive). */
function animalsIn(test: Test, type: string, min: Vector3, max: Vector3): Entity[] {
  return test.getDimension().getEntities({ type }).filter((e) => {
    const at = e.location;
    return Math.floor(at.x) >= min.x && Math.floor(at.x) <= max.x && Math.floor(at.y) >= min.y && Math.floor(at.y) <= max.y && Math.floor(at.z) >= min.z && Math.floor(at.z) <= max.z;
  });
}

/** Every farm animal on the site, also the ones outside their pen (the footprint, from 3 below the kit to the top). */
function animalsOnSite(test: Test, site: Site): Entity[] {
  const p = test.worldBlockLocation(cellPos(site, 0, 0, 0));
  const q = test.worldBlockLocation(cellPos(site, site.cols - 1, site.rows - 1, site.layers));
  const min = { x: Math.min(p.x, q.x), y: p.y - 3, z: Math.min(p.z, q.z) };
  const max = { x: Math.max(p.x, q.x), y: q.y, z: Math.max(p.z, q.z) };
  return FARM_ANIMALS.flatMap((type) => animalsIn(test, type, min, max));
}

/**
 * In the pen: its open floor (min..max, whole blocks) plus the half of each fence block on the pen's side. A fence
 * only fills the middle quarter of its block, so an animal pressed against it stands partly in the fence's block:
 * a chicken (0.4 wide) gets its middle 0.8 into it and read as outside by whole blocks (seen on CI 2026-12-28,
 * "1 chicken outside" at the fence between the pig and chicken pens). Past the fence's middle it is out.
 */
function inPen(e: Entity, pen: BuiltPen): boolean {
  if (!e.isValid || e.typeId !== pen.type) return false;
  const { x, y, z } = e.location;
  return x >= pen.min.x - 0.5 && x < pen.max.x + 1.5 && z >= pen.min.z - 0.5 && z < pen.max.z + 1.5 && Math.floor(y) >= pen.min.y && Math.floor(y) <= pen.max.y;
}
/** The way a vehicle's nose points, as the game's rotation y. */
const YAW_OF: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };
/** Each vehicle a building parks (Blueprint.vehicles), where it should stand (the tests' own turning) and the
 *  vehicles of its kind found within 1.5 blocks of there. */
function vehiclesAt(test: Test, site: Site): { type: string; dir: Cardinal; found: Entity[] }[] {
  return (site.bp.vehicles ?? []).map((v) => {
    const spot = cellPos(site, v.at[0], v.at[1], v.at[2]);
    const location = test.worldLocation({ x: spot.x + 0.5, y: spot.y, z: spot.z + 0.5 });
    let found: Entity[] = [];
    try {
      found = test.getDimension().getEntities({ type: v.type, location, maxDistance: 1.5 });
    } catch {
      // an entity type the game doesn't know (the selftest hut's car): nothing can be there
    }
    return { type: v.type, dir: DIR_AFTER[site.facing][v.facing], found };
  });
}
const yawOff = (e: Entity, dir: Cardinal): number => Math.abs((((e.getRotation().y - YAW_OF[dir]) % 360) + 540) % 360 - 180);

/** "cows 2, sheep 2, ...": how many animals of its kind each pen holds right now. */
function penCounts(test: Test, pens: BuiltPen[]): { text: string; counts: Record<string, number> } {
  const counts: Record<string, number> = {};
  for (const pen of pens) counts[pen.id] = test.getDimension().getEntities({ type: pen.type }).filter((e) => inPen(e, pen)).length;
  return { text: pens.map((pen) => `${pen.id} ${counts[pen.id]}`).join(", "), counts };
}

/** Puts the area back: the animals gone, air where the building and its foundation were, the stone floor at its level. */
function cleanUp(test: Test, site: Site): void {
  if (site.bp.animals) for (const animal of animalsOnSite(test, site)) animal.remove();
  for (const v of vehiclesAt(test, site)) for (const e of v.found) e.remove();
  const corners = [cellPos(site, 0, 0, 0), cellPos(site, site.cols - 1, site.rows - 1, 0)];
  for (let x = Math.min(corners[0].x, corners[1].x); x <= Math.max(corners[0].x, corners[1].x); x++)
    for (let z = Math.min(corners[0].z, corners[1].z); z <= Math.max(corners[0].z, corners[1].z); z++)
      for (let y = site.kit.y + site.layers; y >= site.kit.y - site.bp.kit[2] - 5; y--) {
        const want = y === FLOOR_Y ? "minecraft:stone" : "minecraft:air";
        if (y < FLOOR_Y && test.getBlock({ x, y, z }).typeId !== "minecraft:cobblestone") continue; // under the floor: only the foundation
        if (test.getBlock({ x, y, z }).typeId !== want) test.setBlockType(want, { x, y, z });
      }
}

/**
 * The map the placement preview draws (Core's layoutOf) against the building that stands there: every tile is on
 * its column (worked out with the tests' own TURN table), and what it says is there, is there.
 */
function compareLayout(test: Test, site: Site): string[] {
  const wrong: string[] = [];
  const cells = layoutOf(site.bp, site.facing);
  // Columns the building leaves alone in every layer (" " all the way up) are not on the map.
  let touched = 0;
  for (let row = 0; row < site.rows; row++) for (let col = 0; col < site.cols; col++) if (inLayout(site.bp, col, row)) touched++;
  if (cells.length !== touched) wrong.push(`the map has ${cells.length} tiles for ${touched} columns the building touches`);
  for (const c of cells) {
    const at = cellPos(site, c.col, c.row, 0);
    const where = `map tile [${c.col},${c.row}] (${c.kind})`;
    if (at.x !== site.kit.x + c.x || at.z !== site.kit.z + c.z) {
      wrong.push(`${where} is drawn ${c.x},${c.z} from the kit, its column is ${at.x - site.kit.x},${at.z - site.kit.z} from it`);
      continue;
    }
    const ids = [0, 1, 2, 3].map((layer) => test.getBlock({ x: at.x, y: at.y + layer, z: at.z }).typeId);
    const ok =
      c.kind === "door" ? /door|fence_gate/.test(ids[1])
      : c.kind === "window" ? ids.slice(1).some((id) => /window|glass/.test(id))
      : c.kind === "wall" ? ids[1] !== "minecraft:air"
      : c.kind === "water" ? ids[0] === "minecraft:water"
      : c.kind === "field" ? ids[0] === "minecraft:farmland"
      : c.kind === "path" ? /grass_path$|_concrete$/.test(ids[0])
      : c.kind === "pen" ? /grass_block|dirt/.test(ids[0]) && !/fence|planks|masonry|concrete/.test(ids[1])
      : c.kind === "floor" ? !["minecraft:air", "minecraft:grass_block", "minecraft:dirt"].includes(ids[0])
      : true;
    if (!ok) wrong.push(`${where}: the building has ${ids.join(" / ")} there (ground first)`);
  }
  return wrong;
}

const stateOf = (test: Test, at: Vector3, name: string): unknown => test.getBlock(at).permutation.getState(name as never);
const numberOf = (test: Test, at: Vector3, name: string): number => {
  const v = stateOf(test, at, name);
  return typeof v === "number" ? v : -1;
};

/** Every cell of the blueprint against the world: the right block, turned the right way, rooms empty. Returns what's wrong. */
function compare(test: Test, site: Site): { wrong: string[]; blocks: number } {
  const wrong: string[] = [];
  let blocks = 0;
  eachCell(site, (ch, at, cell) => {
    if (ch === " ") return;
    const b = test.getBlock(at);
    const where = `[${cell.join(",")}]`;
    if (ch === ".") {
      if (!b.isAir) wrong.push(`${where} should be empty, is ${b.typeId}`);
      return;
    }
    const entry: Entry = site.bp.palette[ch];
    blocks++;
    // Grass under a hay bale or a barrel may turn to dirt, as it does in any world (and sheep eat it).
    const ok = b.typeId === entry.id || (entry.id === "minecraft:grass_block" && b.typeId === "minecraft:dirt");
    if (!ok) {
      wrong.push(`${where} '${ch}' should be ${entry.id}, is ${b.typeId}`);
      return;
    }
    if (entry.part) return; // filled by its multi-block anchor: its states are the anchor's business
    for (const [name, value] of Object.entries(entry.states ?? {})) {
      const want =
        name === "minecraft:cardinal_direction" ? DIR_AFTER[site.facing][value as Cardinal]
        : name === "facing_direction" ? facingDirAfter(site.facing, value as number)
        : name === "weirdo_direction" ? weirdoAfter(site.facing, value as number)
        : value;
      const got = stateOf(test, at, name);
      if (got !== want) wrong.push(`${where} ${entry.id} ${name} should be ${String(want)}, is ${String(got)}`);
    }
  });
  return { wrong, blocks };
}

// ===== every kit builds its whole blueprint, facing each of the four ways =====
/**
 * Blocks worth naming, per kit, written out by hand (not read from the blueprint): [column, row, layer], the block,
 * and the way it faces in a building that faces south. `cell: true` = the far cell of a multi-block piece.
 */
const KEY_BLOCKS: Record<string, { at: [number, number, number]; id: string; dir?: Cardinal; cell?: boolean }[]> = {
  house: [
    { at: [7, 10, 1], id: "furn:front_door_red", dir: "south" }, // where the kit stood
    { at: [7, 10, 2], id: "furn:front_door_red", cell: true },
    { at: [0, 0, 1], id: "furn:brick_masonry" },
    { at: [1, 8, 1], id: "furn:double_bed_blue", dir: "south" },
    { at: [2, 7, 1], id: "furn:double_bed_blue", cell: true },
    { at: [13, 1, 2], id: "furn:fridge_steel", cell: true },
    { at: [4, 4, 1], id: "furn:medium_stand_tv", dir: "west" },
    { at: [4, 5, 1], id: "furn:medium_stand_tv", cell: true },
    { at: [4, 1, 2], id: "furn:fireplace_brick", cell: true },
    { at: [4, 1, 6], id: "furn:chimney_brick", cell: true },
    { at: [3, 10, 2], id: "furn:wide_window_vinyl", cell: true },
    { at: [13, 7, 1], id: "furn:toilet", dir: "south" },
    { at: [0, 0, 4], id: "furn:brick_roof", dir: "north" },
    { at: [14, 10, 4], id: "furn:brick_roof", dir: "south" },
    { at: [4, 5, 7], id: "furn:chandelier_brass" },
  ],
  coffee_shop: [
    { at: [6, 10, 1], id: "furn:front_door_black", dir: "south" },
    { at: [6, 10, 2], id: "furn:front_door_black", cell: true },
    { at: [2, 10, 2], id: "furn:picture_window_metal", cell: true },
    { at: [0, 6, 2], id: "furn:tall_window_metal", cell: true },
    { at: [2, 3, 2], id: "furn:coffee_machine_steel", dir: "south" },
    { at: [3, 3, 1], id: "furn:kitchen_cabinet_charcoal_bamboo", dir: "north" },
    { at: [2, 6, 1], id: "furn:dining_chair_walnut", dir: "east" },
    { at: [6, 11, 3], id: "furn:brick_roof", dir: "south" }, // the awning
    { at: [0, 0, 4], id: "furn:white_roof_block" },
  ],
  grocery_store: [
    { at: [7, 11, 1], id: "furn:front_door_sage", dir: "south" },
    { at: [9, 1, 2], id: "furn:fridge_white", cell: true },
    { at: [11, 1, 2], id: "furn:fridge_white", cell: true },
    { at: [11, 11, 2], id: "furn:picture_window_vinyl", cell: true },
    { at: [11, 9, 1], id: "furn:kitchen_cabinet_oak_white", dir: "east" },
    { at: [11, 9, 2], id: "furn:tablet", dir: "west" },
    { at: [3, 1, 1], id: "minecraft:melon_block" },
    { at: [1, 1, 2], id: "minecraft:barrel" },
    { at: [13, 10, 1], id: "minecraft:barrel" }, // the delivery crate
    { at: [7, 12, 3], id: "furn:white_roof", dir: "south" },
  ],
  farm: [
    { at: [11, 21, 1], id: "minecraft:fence_gate", dir: "south" },
    { at: [0, 0, 1], id: "minecraft:oak_fence" },
    { at: [5, 14, 0], id: "minecraft:water" },
    { at: [1, 12, 0], id: "minecraft:farmland" },
    { at: [1, 12, 1], id: "minecraft:wheat" },
    { at: [21, 19, 1], id: "minecraft:beetroot" },
    { at: [11, 16, 0], id: "minecraft:grass_path" },
    // the barn
    { at: [14, 2, 2], id: "furn:window_wood", dir: "west" },
    { at: [14, 2, 4], id: "furn:stone_roof", dir: "west" },
    { at: [20, 3, 4], id: "furn:stone_roof", dir: "east" },
    { at: [17, 2, 6], id: "furn:stone_roof_block" },
    // the farmhouse
    { at: [5, 8, 1], id: "furn:front_door_red", dir: "south" },
    { at: [5, 8, 2], id: "furn:front_door_red", cell: true },
    { at: [1, 2, 1], id: "furn:white_masonry" },
    { at: [3, 8, 2], id: "furn:wide_window_wood", cell: true },
    { at: [8, 8, 2], id: "furn:wide_window_wood", cell: true },
    { at: [5, 1, 2], id: "furn:window_wood", dir: "north" },
    { at: [2, 3, 1], id: "furn:single_bed_red", dir: "south" },
    { at: [2, 2, 1], id: "furn:single_bed_red", cell: true },
    { at: [8, 2, 2], id: "furn:wood_stove", cell: true },
    { at: [8, 2, 6], id: "furn:chimney_pipe", dir: "south" },
    { at: [6, 2, 1], id: "minecraft:chest", dir: "south" },
    { at: [6, 5, 1], id: "furn:dining_table_oak" },
    { at: [5, 5, 1], id: "furn:dining_chair_oak", dir: "east" },
    { at: [4, 5, 0], id: "furn:rug_floor_green" },
    { at: [1, 3, 4], id: "furn:stone_roof", dir: "west" },
    { at: [5, 4, 7], id: "furn:stone_roof_block" },
    { at: [5, 4, 6], id: "minecraft:lantern" },
  ],
  animal_farm: [
    { at: [9, 23, 1], id: "minecraft:fence_gate", dir: "south" }, // where the kit stood
    { at: [9, 14, 0], id: "minecraft:grass_path" },
    // the farmhouse
    { at: [4, 7, 1], id: "furn:front_door_red", dir: "south" },
    { at: [4, 7, 2], id: "furn:front_door_red", cell: true },
    { at: [0, 1, 1], id: "furn:white_masonry" },
    { at: [0, 0, 1], id: "minecraft:oak_log" },
    { at: [1, 2, 1], id: "furn:single_bed_red", dir: "south" },
    { at: [1, 1, 1], id: "furn:single_bed_red", cell: true },
    { at: [7, 1, 1], id: "furn:wood_stove", dir: "south" },
    { at: [7, 1, 2], id: "furn:wood_stove", cell: true },
    { at: [7, 1, 6], id: "furn:chimney_pipe", dir: "south" },
    { at: [2, 7, 2], id: "furn:wide_window_wood", cell: true },
    { at: [0, 3, 2], id: "furn:window_wood", dir: "west" },
    { at: [0, 3, 4], id: "furn:stone_roof", dir: "west" },
    { at: [4, 3, 7], id: "furn:stone_roof_block" },
    // the barn: red walls, white corners, a doorway three wide and two high, hay, the ridge three layers above the farmhouse's
    { at: [11, 0, 1], id: "minecraft:white_concrete" },
    { at: [12, 0, 1], id: "minecraft:mangrove_planks" },
    { at: [17, 8, 3], id: "minecraft:white_concrete" },
    { at: [12, 1, 1], id: "minecraft:hay_block" },
    { at: [13, 3, 1], id: "minecraft:cauldron" },
    { at: [23, 3, 2], id: "furn:window_wood", dir: "east" },
    { at: [17, 8, 6], id: "furn:window_wood", dir: "south" },
    { at: [11, 3, 4], id: "furn:stone_roof", dir: "west" },
    { at: [23, 3, 4], id: "furn:stone_roof", dir: "east" },
    { at: [17, 3, 10], id: "furn:stone_roof_block" },
    { at: [17, 4, 8], id: "minecraft:mangrove_planks" }, // the beam the lantern hangs from
    { at: [17, 4, 7], id: "minecraft:lantern" },
    // the pond and its lily pads
    { at: [12, 10, 0], id: "minecraft:water" },
    { at: [16, 12, 0], id: "minecraft:water" },
    { at: [11, 10, 0], id: "minecraft:sand" },
    { at: [12, 10, 1], id: "minecraft:waterlily" },
    { at: [15, 11, 1], id: "minecraft:waterlily" },
    // the pens: a gate each (the cows', the sheep's, the pigs', the chickens'), the coop
    { at: [8, 13, 1], id: "minecraft:fence_gate", dir: "east" },
    { at: [8, 20, 1], id: "minecraft:fence_gate", dir: "east" },
    { at: [10, 19, 1], id: "minecraft:fence_gate", dir: "east" },
    { at: [19, 15, 1], id: "minecraft:fence_gate", dir: "south" },
    { at: [8, 11, 1], id: "minecraft:oak_fence" },
    { at: [16, 18, 1], id: "minecraft:oak_fence" },
    { at: [12, 18, 0], id: "minecraft:coarse_dirt" },
    { at: [21, 22, 1], id: "minecraft:hay_block" },
    { at: [21, 22, 2], id: "furn:stone_roof", dir: "west" },
  ],
  bank: [
    { at: [7, 11, 1], id: "furn:front_door_oak", dir: "south" }, // where the kit stood
    { at: [7, 11, 2], id: "furn:front_door_oak", cell: true },
    { at: [11, 11, 2], id: "furn:picture_window_wood", cell: true },
    // the vault: iron walls, the heavy door (both halves), a chest
    { at: [5, 1, 1], id: "minecraft:iron_block" },
    { at: [1, 5, 2], id: "minecraft:iron_block" },
    { at: [5, 3, 1], id: "furn:front_door_black", dir: "east" },
    { at: [5, 3, 2], id: "furn:front_door_black", cell: true },
    { at: [3, 1, 1], id: "minecraft:chest", dir: "south" },
    // the teller counter, its bars and the window with the till
    { at: [6, 5, 1], id: "furn:kitchen_cabinet_walnut_white_marble", dir: "north" },
    { at: [13, 5, 1], id: "minecraft:fence_gate", dir: "south" },
    { at: [6, 5, 2], id: "minecraft:iron_bars" },
    { at: [9, 5, 2], id: "furn:tablet", dir: "north" },
    { at: [9, 5, 3], id: "minecraft:iron_bars" },
    { at: [3, 8, 1], id: "furn:armchair_green", dir: "north" },
    { at: [7, 8, 3], id: "furn:chandelier_brass" },
    // the porch and the gold sign board
    { at: [3, 12, 2], id: "minecraft:quartz_pillar" },
    { at: [7, 12, 4], id: "furn:stone_roof_block" },
    { at: [7, 11, 5], id: "minecraft:yellow_concrete" },
  ],
  police_station: [
    { at: [6, 11, 1], id: "furn:front_door_white", dir: "south" }, // where the kit stood
    { at: [6, 11, 2], id: "furn:front_door_white", cell: true },
    { at: [3, 11, 2], id: "furn:wide_window_vinyl", cell: true },
    { at: [12, 6, 2], id: "furn:window_vinyl", dir: "east" },
    // the front desk with its phone
    { at: [3, 7, 1], id: "furn:kitchen_cabinet_grey_white", dir: "north" },
    { at: [1, 7, 2], id: "furn:phone", dir: "south" },
    // the office
    { at: [3, 1, 1], id: "furn:gaming_desk_black", dir: "south" },
    { at: [3, 1, 2], id: "furn:gaming_laptop_silver", dir: "south" },
    { at: [3, 2, 1], id: "furn:gaming_chair_black", dir: "north" },
    // the holding cell: bars, its door, the bed and the toilet
    { at: [7, 4, 1], id: "minecraft:iron_bars" },
    { at: [9, 4, 3], id: "minecraft:iron_bars" },
    { at: [9, 4, 1], id: "furn:front_door_black", dir: "south" },
    { at: [9, 4, 2], id: "furn:front_door_black", cell: true },
    { at: [11, 2, 1], id: "furn:single_bed_grey", dir: "south" },
    { at: [11, 1, 1], id: "furn:single_bed_grey", cell: true },
    { at: [7, 1, 1], id: "furn:toilet", dir: "south" },
    // the parking spot's lines, the sign board
    { at: [13, 6, 0], id: "minecraft:white_concrete" },
    { at: [14, 6, 0], id: "minecraft:gray_concrete" },
    { at: [16, 10, 0], id: "minecraft:white_concrete" },
    { at: [5, 11, 5], id: "minecraft:blue_concrete" },
  ],
  fire_station: [
    { at: [14, 14, 1], id: "furn:front_door_red", dir: "south" }, // where the kit stood
    { at: [14, 14, 2], id: "furn:front_door_red", cell: true },
    { at: [18, 4, 2], id: "furn:window_vinyl", dir: "east" },
    { at: [15, 14, 5], id: "furn:wide_window_vinyl", cell: true },
    // the bay: its floor, the apron, the lintel over the door 3 high and the red sign board
    { at: [4, 7, 0], id: "minecraft:light_gray_concrete" },
    { at: [4, 15, 0], id: "minecraft:gray_concrete" },
    { at: [5, 14, 3], id: "minecraft:air" },
    { at: [4, 14, 4], id: "minecraft:white_concrete" },
    { at: [4, 14, 5], id: "minecraft:red_concrete" },
    // downstairs: the lockers, the ladder and the pole up to the rest room
    { at: [12, 1, 1], id: "furn:wardrobe_grey", dir: "south" },
    { at: [12, 1, 2], id: "furn:wardrobe_grey", cell: true },
    { at: [17, 3, 1], id: "minecraft:ladder" },
    { at: [17, 3, 4], id: "minecraft:ladder" },
    { at: [16, 6, 1], id: "minecraft:iron_chain" },
    { at: [16, 6, 6], id: "minecraft:iron_chain" },
    { at: [15, 6, 4], id: "minecraft:spruce_planks" },
    // upstairs: the bunk bed (2 long, 2 high), the TV, the couch
    { at: [11, 2, 5], id: "furn:bunk_bed_oak", dir: "south" },
    { at: [11, 1, 5], id: "furn:bunk_bed_oak", cell: true },
    { at: [11, 2, 6], id: "furn:bunk_bed_oak", cell: true },
    { at: [11, 10, 5], id: "furn:flat_tv", dir: "east" },
    { at: [15, 9, 5], id: "furn:couch_red", dir: "west" },
  ],
  mail_office: [
    { at: [8, 10, 1], id: "furn:front_door_sage", dir: "south" }, // where the kit stood
    { at: [8, 10, 2], id: "furn:front_door_sage", cell: true },
    { at: [2, 10, 2], id: "furn:picture_window_vinyl", cell: true },
    // the mailbox out front, the awning and the blue sign board
    { at: [13, 11, 1], id: "furn:mailbox", dir: "south" },
    { at: [6, 11, 3], id: "furn:white_roof", dir: "south" },
    { at: [8, 10, 5], id: "minecraft:blue_concrete" },
    // the sorting wall (pigeonholes two high) and the table with letters
    { at: [1, 1, 1], id: "minecraft:barrel" },
    { at: [1, 1, 2], id: "minecraft:bookshelf" },
    { at: [5, 3, 1], id: "furn:dining_table_oak" },
    // the counter with the till, the parcel scale, the gate
    { at: [2, 6, 1], id: "furn:kitchen_cabinet_blue_white", dir: "north" },
    { at: [4, 6, 2], id: "furn:tablet", dir: "north" },
    { at: [8, 6, 2], id: "furn:bathroom_scale", dir: "south" },
    { at: [15, 6, 1], id: "minecraft:fence_gate", dir: "south" },
    { at: [4, 9, 1], id: "furn:dining_chair_oak", dir: "north" },
  ],
  gas_station: [
    { at: [4, 15, 1], id: "furn:front_door_white", dir: "south" }, // where the kit stood
    { at: [4, 15, 2], id: "furn:front_door_white", cell: true },
    { at: [2, 15, 2], id: "furn:picture_window_metal", cell: true },
    // the shop: the counter with the till, the fridge (2 high), the snacks, the red sign board
    { at: [3, 10, 1], id: "furn:kitchen_cabinet_white_black", dir: "west" },
    { at: [3, 11, 2], id: "furn:tablet", dir: "west" },
    { at: [7, 9, 1], id: "furn:fridge_steel", dir: "west" },
    { at: [7, 9, 2], id: "furn:fridge_steel", cell: true },
    { at: [6, 11, 2], id: "furn:bread_box", dir: "west" },
    { at: [2, 15, 5], id: "minecraft:red_concrete" },
    // the pumps either side of the island, the garbage can between them
    { at: [13, 7, 1], id: "furn:fuel_pump", dir: "west" },
    { at: [13, 11, 1], id: "furn:fuel_pump", dir: "east" },
    { at: [13, 9, 1], id: "furn:outdoor_garbage_can_grey", dir: "east" },
    { at: [13, 9, 0], id: "minecraft:smooth_stone" },
    // the canopy: its pillars, red edge, lights, and the parking spot's lines
    { at: [9, 4, 1], id: "minecraft:white_concrete" },
    { at: [18, 13, 3], id: "minecraft:white_concrete" },
    { at: [9, 9, 4], id: "minecraft:red_concrete" },
    { at: [15, 7, 4], id: "minecraft:sea_lantern" },
    { at: [3, 3, 0], id: "minecraft:white_concrete" },
  ],
  hotel: [
    { at: [11, 19, 1], id: "furn:front_door_oak", dir: "south" }, // where the kit stood
    { at: [11, 19, 2], id: "furn:front_door_oak", cell: true },
    { at: [3, 19, 2], id: "furn:picture_window_wood", cell: true },
    { at: [0, 5, 6], id: "furn:window_wood", dir: "west" },
    { at: [11, 19, 9], id: "minecraft:purple_concrete" },
    // the lobby: the reception desk with the till, the chandelier, the stairs up (low side to the front)
    { at: [5, 12, 1], id: "furn:kitchen_cabinet_walnut_white_marble", dir: "north" },
    { at: [4, 12, 2], id: "furn:tablet", dir: "north" },
    { at: [11, 14, 3], id: "furn:chandelier_brass" },
    { at: [20, 18, 1], id: "minecraft:dark_oak_stairs" },
    { at: [20, 15, 4], id: "minecraft:dark_oak_stairs" },
    { at: [21, 17, 4], id: "minecraft:air" },
    { at: [8, 14, 4], id: "minecraft:dark_oak_planks" },
    // a back room downstairs: the double bed (2 x 2), the bathroom door, toilet and sink
    { at: [2, 2, 1], id: "furn:double_bed_white", dir: "south" },
    { at: [3, 2, 1], id: "furn:double_bed_white", cell: true },
    { at: [9, 4, 1], id: "furn:front_door_white", dir: "south" },
    { at: [9, 4, 2], id: "furn:front_door_white", cell: true },
    { at: [10, 1, 1], id: "furn:toilet", dir: "south" },
    { at: [14, 1, 1], id: "furn:sink", dir: "south" },
    // upstairs: a front room's bed, nightstand and lamp, a back room's toilet
    { at: [15, 14, 5], id: "furn:double_bed_white", dir: "south" },
    { at: [16, 14, 5], id: "furn:double_bed_white", cell: true },
    { at: [4, 13, 5], id: "furn:nightstand_walnut", dir: "south" },
    { at: [4, 13, 6], id: "furn:table_lamp_yellow", dir: "south" },
    { at: [12, 1, 5], id: "furn:toilet", dir: "south" },
  ],
};

for (const bp of Object.values(BLUEPRINTS))
  for (const facing of FACINGS) {
    const name = `kit_${bp.id}_faces_${facing}`;
    gametest(
      "cooper-city",
      name,
      async (test) => {
        const site = siteFor(bp, facing);
        placeKit(test, site);
        await test.idle(2);
        tapKit(test, site);
        await test.idle(2);
        expect(test.getBlock(site.kit).typeId !== `furn:kit_${bp.id}`, "the kit block is still there after the tap: the build didn't start");
        const { event, ticks } = await waitBuilt(test, site, 2600);
        expect(event !== undefined, `the ${bp.name} wasn't finished after ${ticks} ticks`);
        await test.idle(5);

        // every block of the blueprint
        const { wrong, blocks } = compare(test, site);
        // the map the placement preview draws, against the same blocks
        wrong.push(...compareLayout(test, site));
        // the hand-written key blocks
        for (const k of KEY_BLOCKS[bp.id] ?? []) {
          const at = cellPos(site, ...k.at);
          const b = test.getBlock(at);
          if (b.typeId !== k.id) wrong.push(`key block [${k.at.join(",")}] should be ${k.id}, is ${b.typeId}`);
          else if (k.dir && stateOf(test, at, "minecraft:cardinal_direction") !== DIR_AFTER[facing][k.dir]) wrong.push(`key block ${k.id} should face ${DIR_AFTER[facing][k.dir]}, faces ${String(stateOf(test, at, "minecraft:cardinal_direction"))}`);
          else if (k.cell && numberOf(test, at, "furn:cell") < 1) wrong.push(`key block [${k.at.join(",")}] ${k.id} isn't the far cell of its piece (furn:cell ${numberOf(test, at, "furn:cell")})`);
        }
        if (bp.id === "house") {
          // Placed like a player would: the three couches joined into one sofa (the middle one on both sides), the four
          // rug floor blocks into one rug.
          const joins = [3, 4, 5].map((row) => numberOf(test, cellPos(site, 1, row, 1), "furn:join_left") + numberOf(test, cellPos(site, 1, row, 1), "furn:join_right"));
          if (joins.join() !== "1,2,1") wrong.push(`the three couches didn't join (joined sides: ${joins.join()})`);
          for (const [c, r] of [[2, 4], [3, 4], [2, 5], [3, 5]]) {
            const sides = ["furn:rug_n", "furn:rug_e", "furn:rug_s", "furn:rug_w"].reduce((n, s) => n + numberOf(test, cellPos(site, c, r, 0), s), 0);
            if (sides !== 2) wrong.push(`rug floor [${c},${r}] joined on ${sides} sides, not 2`);
          }
          // The chimney stands on the sloped roof: both its cells reach down into it.
          const sunk = [3, 4].map((c) => numberOf(test, cellPos(site, c, 1, 6), "furn:roof"));
          if (sunk.join() !== "1,1") wrong.push(`the chimney doesn't reach down into the roof (furn:roof ${sunk.join()})`);
        }
        // the hook for the townspeople: the job and where the worker stands
        const spot = test.worldBlockLocation(cellPos(site, ...bp.worker.spot));
        if (event!.blueprint !== bp.id || event!.facing !== facing || event!.job !== bp.worker.job) wrong.push(`the built event says ${event!.blueprint} / ${event!.facing} / ${event!.job}`);
        if (keyOf(event!.worker) !== keyOf(spot)) wrong.push(`the worker spot is ${keyOf(event!.worker)}, should be ${keyOf(spot)}`);
        const standing = test.getBlock(cellPos(site, ...bp.worker.spot));
        if (!standing.isAir) wrong.push(`the worker spot is inside ${standing.typeId}`);
        // a farm's pens: the event names each with its box (turned with the building), and its animals are in it
        const pens = pensOf(test, site);
        let animals = "";
        if (JSON.stringify(event!.pens ?? []) !== JSON.stringify(pens)) wrong.push(`the built event's pens are ${JSON.stringify(event!.pens)}, should be ${JSON.stringify(pens)}`);
        if (pens.length > 0) {
          const { text, counts } = penCounts(test, pens);
          animals = `; animals in their pens: ${text}`;
          for (const pen of pens) if (counts[pen.id] !== pen.count) wrong.push(`${counts[pen.id]} ${pen.type} in the ${pen.id} pen, should be ${pen.count}`);
          const all = animalsOnSite(test, site).length;
          if (all !== pens.reduce((n, pen) => n + pen.count, 0)) wrong.push(`${all} farm animals on the farm, some outside their pen`);
        } else if (event!.pens !== undefined) wrong.push("a building without animals should send no pens");
        // Its vehicles (the police car, the fire truck): one each on its spot, nose the right way (Cooper City Cars is on here).
        for (const v of vehiclesAt(test, site)) {
          animals += `; ${v.found.length} ${v.type} parked${v.found[0] ? `, nose ${v.dir} (${yawOff(v.found[0], v.dir).toFixed(0)} degrees off)` : ""}`;
          if (v.found.length !== 1) wrong.push(`${v.found.length} ${v.type} on its spot, should be 1`);
          else if (yawOff(v.found[0], v.dir) > 5) wrong.push(`the ${v.type} faces ${v.found[0].getRotation().y}, should face ${v.dir}`);
        }

        note(test, `cooper-city:${name}`, `${blocks} blocks right in ${ticks} ticks after the tap (waiting its turn included)${animals}${wrong.length > 0 ? `; ${wrong.length} wrong` : ""}`);
        cleanUp(test, site);
        expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
      },
      { maxTicks: 3000, batch: batchOf(bp), structure: isBig(bp) ? BIG_FLOOR : undefined },
    );
  }

// ===== placing a kit: the map on the ground, a tap builds there =====
/** What a player's placement map shows (Core's furn:kit_preview_state event). */
interface PreviewState {
  player: string;
  blueprint: string | null;
  name?: string;
  origin?: Vector3;
  facing?: string;
  turns?: number;
  problem?: string;
  cells?: number;
  red?: number;
  redAt?: [number, number][];
  particles?: number;
}
const previews = new Map<string, PreviewState>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:kit_preview_state") return;
    const m = JSON.parse(e.message) as PreviewState;
    previews.set(m.player, m);
  },
  { namespaces: ["furn"] },
);

/** Asks Core what the player's map shows right now. */
async function previewOf(test: Test, player: SimulatedPlayer): Promise<PreviewState> {
  previews.delete(player.name);
  system.sendScriptEvent("furn:kit_preview", player.name);
  await test.idle(2);
  return previews.get(player.name) ?? { player: player.name, blueprint: null };
}

/** How long Core takes to notice a new aim, check the spot and draw the map (its STEADY_TICKS + SURVEY_TICKS, with room). */
const MAP_TICKS = 30;
/** A simulated player's second use straight after the first is ignored. */
const BETWEEN_TAPS = 25;

/** A player holding a House Kit in slot 0, standing `from` the kit's place and looking at the floor block under it. */
async function kitHolder(test: Test, site: Site, from: { x: number; z: number }, name: string, mode: GameMode): Promise<{ player: SimulatedPlayer; floor: Vector3 }> {
  const player = test.spawnSimulatedPlayer({ x: site.kit.x + from.x, y: site.kit.y, z: site.kit.z + from.z }, name, mode);
  await test.idle(10);
  player.setItem(new ItemStack(`furn:kit_${site.bp.id}`, 1), 0, true);
  const floor = { x: site.kit.x, y: FLOOR_Y, z: site.kit.z };
  lookAtTop(player, floor);
  await test.idle(MAP_TICKS);
  return { player, floor };
}
/** Looks at the middle of a block's top (lookAtBlock aims at its corner: from the side that is the block in front of it). */
const lookAtTop = (player: SimulatedPlayer, block: Vector3): void => player.lookAtLocation({ x: block.x + 0.5, y: block.y + 1, z: block.z + 0.5 }, LookDuration.Continuous);
const heldId = (player: SimulatedPlayer): string => player.getComponent("minecraft:inventory")?.container.getItem(0)?.typeId ?? "nothing";

gametest(
  "cooper-city",
  "kit_map_shows_the_spot_and_a_tap_builds_there",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    // The player stands south of the spot (in front) and looks at the ground: the map is drawn there, front towards them.
    const { player, floor } = await kitHolder(test, site, { x: 0, z: 2 }, "kit_placer", GameMode.Survival);
    const map = await previewOf(test, player);
    const want = test.worldBlockLocation(site.kit);
    expect(map.blueprint === "house", `no map for a player holding a House Kit (${JSON.stringify(map)})`);
    expect(keyOf(map.origin!) === keyOf(want), `the map is at ${keyOf(map.origin!)}, should be on the block the player looks at: ${keyOf(want)}`);
    expect(map.facing === "south", `the map's front should face the player (south), faces ${String(map.facing)}`);
    expect(map.problem === "none" && map.red === 0, `a free spot should show no problem, shows ${String(map.problem)} with ${String(map.red)} red tiles`);
    // One tile per column of the footprint (the House and its 2 porch lanterns) and an outline bar per outer side.
    const { tiles, bars } = mapSize(bp);
    expect(map.cells === tiles && map.particles === tiles + bars, `the map should be ${tiles} tiles and ${tiles + bars} particles, is ${String(map.cells)} and ${String(map.particles)}`);
    // The map follows the eyes: two blocks to the right, the map is there.
    lookAtTop(player, { x: floor.x + 1, y: floor.y, z: floor.z });
    await test.idle(MAP_TICKS);
    const moved = await previewOf(test, player);
    expect(moved.origin?.x === want.x + 1 && moved.origin?.z === want.z, `looking one block to the east should move the map one block east, it is at ${keyOf(moved.origin!)}`);
    lookAtTop(player, floor);
    await test.idle(MAP_TICKS);

    // A tap on the ground: no kit block, the house rises where the map was, and the kit is used up (survival).
    built.delete(keyOf(want));
    // The House Kit asks for its options in a form first; a simulated player can't click one, so it is answered ahead.
    system.sendScriptEvent("furn:house_answer", `${player.name} build`);
    await test.idle(2); // script events arrive a tick later: the answer must be there before the tap
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    await test.idle(3);
    const placed = test.getBlock(site.kit).typeId;
    expect(placed !== "furn:kit_house", "the tap put a kit block down: kits are placed by looking now");
    const { event, ticks } = await waitBuilt(test, site, 400);
    expect(event !== undefined, `the house wasn't finished ${ticks} ticks after the tap`);
    const { wrong, blocks } = compare(test, site);
    wrong.push(...compareLayout(test, site));
    const door = stateOf(test, site.kit, "minecraft:cardinal_direction");
    const left = heldId(player);
    note(test, "cooper-city:kit_map_shows_the_spot_and_a_tap_builds_there", `map of ${String(map.cells)} tiles, ${String(map.particles)} particles; house of ${blocks} blocks up ${ticks} ticks after the tap, front door faces ${String(door)}; survival player then holds ${left}`);
    cleanUp(test, site);
    expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
    expect(door === "south" && event?.facing === "south", `the front door should face the player (south), faces ${String(door)}`);
    expect(left === "nothing", `the kit should be used up in survival, the player still holds ${left}`);
  },
  { maxTicks: 900, batch: BATCH, structure: BIG_FLOOR },
);

gametest(
  "cooper-city",
  "kit_map_is_red_where_something_is_in_the_way",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    const cases: { what: string; at: Vector3; block: string; restore: string }[] = [
      { what: "planks in a room", at: cellPos(site, 5, 4, 1), block: "minecraft:oak_planks", restore: "minecraft:air" },
      { what: "a cobblestone floor block", at: cellPos(site, 2, 2, 0), block: "minecraft:cobblestone", restore: "minecraft:stone" },
      { what: "glass where the roof goes", at: cellPos(site, 0, 3, 7), block: "minecraft:glass", restore: "minecraft:air" },
    ];
    for (const c of cases) test.setBlockType(c.block, c.at);
    const { player, floor } = await kitHolder(test, site, { x: 0, z: 2 }, "kit_blocked", GameMode.Survival);
    const map = await previewOf(test, player);
    const wantRed = cases.map((c) => test.worldBlockLocation(c.at)).map((w) => `${w.x},${w.z}`).sort();
    const red = (map.redAt ?? []).map(([x, z]) => `${x},${z}`).sort();
    expect(map.problem === "blocked", `with three blocks in the way the map should say blocked, says ${String(map.problem)}`);
    expect(red.join(" ") === wantRed.join(" "), `the red tiles should be the three columns with something in the way (${wantRed.join(" ")}), are ${red.join(" ")}`);
    // A tap changes nothing and keeps the kit.
    const before = snapshot(test, site);
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    await test.idle(60);
    const same = snapshot(test, site) === before;
    const kept = heldId(player);
    // Cleared: the red goes by itself.
    for (const c of cases) test.setBlockType(c.restore, c.at);
    await test.idle(MAP_TICKS);
    const clear = await previewOf(test, player);
    note(test, "cooper-city:kit_map_is_red_where_something_is_in_the_way", `${String(map.red)} red tiles at ${red.join(" ")} (${String(map.problem)}); tap: spot ${same ? "untouched" : "CHANGED"}, still holding ${kept}; spot cleared: ${String(clear.red)} red (${String(clear.problem)})`);
    expect(same, "a tap on a blocked spot changed the spot");
    expect(kept === "furn:kit_house", `a refused tap used the kit up (holding ${kept})`);
    expect(clear.problem === "none" && clear.red === 0, `with the spot cleared the map should be free again, says ${String(clear.problem)} with ${String(clear.red)} red tiles`);
  },
  { maxTicks: 600, batch: BATCH, structure: BIG_FLOOR },
);

gametest(
  "cooper-city",
  "kit_sneak_tap_turns_the_building",
  async (test) => {
    const bp = BLUEPRINTS.house;
    // The house will face north; the player stands north-west of its door, looking mostly east: the front faces them (west).
    const site = siteFor(bp, "north");
    const { player, floor } = await kitHolder(test, site, { x: -3, z: -2 }, "kit_turner", GameMode.Creative);
    const before = await previewOf(test, player);
    const want = test.worldBlockLocation(site.kit);
    built.delete(keyOf(want));
    // Sneak + tap: a quarter turn clockwise (west -> north), nothing is built.
    player.isSneaking = true;
    await test.idle(2);
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    await test.idle(MAP_TICKS);
    const turned = await previewOf(test, player);
    const nothing = test.getBlock(floor).typeId === "minecraft:stone" && !built.has(keyOf(want));
    expect(before.facing === "west" && before.turns === 0, `before the turn the map should face the player (west), faces ${String(before.facing)}`);
    expect(turned.facing === "north" && turned.turns === 1, `after a sneak tap the map should face north (1 turn), faces ${String(turned.facing)} (${String(turned.turns)} turns)`);
    expect(nothing, "a sneak tap started a build");
    expect(turned.problem === "none", `the turned map should be free, says ${String(turned.problem)}`);
    // Standing up, a tap builds it the way the map shows.
    player.isSneaking = false;
    await test.idle(BETWEEN_TAPS);
    system.sendScriptEvent("furn:house_answer", `${player.name} build`); // the House Kit's form, answered ahead
    await test.idle(2);
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    const { event, ticks } = await waitBuilt(test, site, 400);
    expect(event !== undefined, `the house wasn't finished ${ticks} ticks after the tap`);
    const { wrong, blocks } = compare(test, site);
    const held = heldId(player);
    note(test, "cooper-city:kit_sneak_tap_turns_the_building", `map faced ${String(before.facing)}, after a sneak tap ${String(turned.facing)}; house of ${blocks} blocks built facing ${String(event?.facing)}; creative player still holds ${held}`);
    cleanUp(test, site);
    expect(event?.facing === "north" && wrong.length === 0, `built facing ${String(event?.facing)}, ${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
    expect(held === "furn:kit_house", `a creative player keeps the kit, holds ${held}`);
  },
  { maxTicks: 900, batch: BATCH, structure: BIG_FLOOR },
);

// ===== two farms: the Farm Kit is the Crop Farm Kit now (same ids), the Animal Farm Kit is new =====
gametest(
  "cooper-city",
  "crop_farm_kit_is_still_furn_kit_farm",
  async (test) => {
    // The old id still makes the item and the block, and the block still builds when tapped (its component).
    const item = new ItemStack("furn:kit_farm", 1);
    test.setBlockPermutation(BlockPermutation.resolve("furn:kit_farm"), { x: 2, y: FLOOR_Y + 1, z: 2 });
    const block = test.getBlock({ x: 2, y: FLOOR_Y + 1, z: 2 });
    const tappable = block.typeId === "furn:kit_farm" && block.getComponent("furn:build_kit") !== undefined;
    test.setBlockType("minecraft:air", { x: 2, y: FLOOR_Y + 1, z: 2 });
    // In the hand it is the Crop Farm: Core's map says which building and its name (the one in the action bar and chat).
    const player = test.spawnSimulatedPlayer({ x: 6, y: FLOOR_Y + 1, z: 9 }, "two_farms", GameMode.Creative);
    await test.idle(10);
    const maps: PreviewState[] = [];
    for (const id of ["furn:kit_farm", "furn:kit_animal_farm"]) {
      player.setItem(new ItemStack(id, 1), 0, true);
      lookAtTop(player, { x: 6, y: FLOOR_Y, z: 7 });
      await test.idle(MAP_TICKS);
      maps.push(await previewOf(test, player));
    }
    const [crop, animal] = maps;
    note(
      test,
      "cooper-city:crop_farm_kit_is_still_furn_kit_farm",
      `${item.typeId} in the hand: blueprint ${String(crop.blueprint)}, "${String(crop.name)}", map of ${String(crop.cells)} tiles and ${String(crop.particles)} particles; furn:kit_animal_farm: blueprint ${String(animal.blueprint)}, "${String(animal.name)}", ${String(animal.cells)} tiles and ${String(animal.particles)} particles; old kit block ${tappable ? "still builds when tapped" : "LOST its furn:build_kit component"}`,
    );
    expect(tappable, "a furn:kit_farm block of the old kind should still have the furn:build_kit component");
    expect(crop.blueprint === "farm" && crop.name === "Crop Farm", `furn:kit_farm should be the Crop Farm (blueprint farm), is ${String(crop.blueprint)} "${String(crop.name)}"`);
    expect(BLUEPRINTS.farm.name === "Crop Farm" && BLUEPRINTS.farm.id === "farm", `the blueprint farm is named ${BLUEPRINTS.farm.name}`);
    expect(crop.cells === 23 * 22 && crop.particles === 23 * 22 + 2 * (23 + 22), `the Crop Farm's map should be 506 tiles and 596 particles, is ${String(crop.cells)} and ${String(crop.particles)}`);
    expect(animal.blueprint === "animal_farm" && animal.name === "Animal Farm", `furn:kit_animal_farm should be the Animal Farm, is ${String(animal.blueprint)} "${String(animal.name)}"`);
    // The biggest map there is: 24 x 24 tiles and 96 outline bars, under Core's cap of 700.
    expect(animal.cells === 24 * 24 && animal.particles === 24 * 24 + 2 * (24 + 24), `the Animal Farm's map should be 576 tiles and 672 particles, is ${String(animal.cells)} and ${String(animal.particles)}`);
  },
  { maxTicks: 300, batch: BATCH },
);

// ===== the Animal Farm: two of each animal move into their pens, and stay there =====
/** Builds the Animal Farm facing south on the big floor. */
async function buildAnimalFarm(test: Test): Promise<{ site: Site; event: Built | undefined; ticks: number; pens: BuiltPen[] }> {
  const site = siteFor(BLUEPRINTS.animal_farm, "south");
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `animal_farm ${w.x} ${w.y} ${w.z} south`);
  const { event, ticks } = await waitBuilt(test, site, 1200);
  return { site, event, ticks, pens: pensOf(test, site) };
}

gametest(
  "cooper-city",
  "animal_farm_animals_move_in_and_stay",
  async (test) => {
    // Farm animals other tests left loose in the shared world (seen in full runs only: counts one off) are taken off
    // the site first, and the farm's own herd is followed by id, so a stray walking by later doesn't count either.
    const strays = animalsOnSite(test, siteFor(BLUEPRINTS.animal_farm, "south"));
    for (const stray of strays) stray.remove();
    const { site, event, ticks, pens } = await buildAnimalFarm(test);
    expect(event !== undefined, `the Animal Farm wasn't finished after ${ticks} ticks`);
    // The moment the farm is finished the animals are there: the event comes after they moved in.
    const atOnce = penCounts(test, pens);
    const sent = JSON.stringify(event!.pens);
    // Grown animals, tagged as the kit's own.
    const herd = animalsOnSite(test, site);
    const babies = herd.filter((e) => e.getComponent("minecraft:is_baby") !== undefined).length;
    const tagged = herd.filter((e) => e.hasTag(ANIMAL_TAG)).length;
    // Half a minute of wandering: nobody gets over a fence, through a gate or onto the coop.
    await test.idle(600);
    const later = { counts: {} as Record<string, number>, text: "" };
    for (const pen of pens) later.counts[pen.id] = herd.filter((e) => inPen(e, pen)).length;
    later.text = pens.map((pen) => `${pen.id} ${later.counts[pen.id]}`).join(", ");
    // Every animal of the herd that isn't in its own pen any more, wherever it went (also off the site).
    const out = herd.filter((e) => !pens.some((pen) => inPen(e, pen)));
    const outside = out.length;
    const where = out.map((e) => (e.isValid ? `${e.typeId.replace("minecraft:", "")} at ${e.location.x.toFixed(2)} ${e.location.y.toFixed(2)} ${e.location.z.toFixed(2)}` : "one gone")).join(", ");
    note(
      test,
      "cooper-city:animal_farm_animals_move_in_and_stay",
      `farm up ${ticks} ticks after the tap; at once: ${atOnce.text} (${herd.length} animals, ${babies} babies, ${tagged} tagged ${ANIMAL_TAG}); 600 ticks later: ${later.text}, ${outside} outside a pen${where ? ` (${where})` : ""}; ${strays.length} strays taken off the site first; pens in the event: ${sent}`,
    );
    // What a later add-on works out from the building's record (blueprint, where the kit stood, facing): the same pens.
    const fromRecord = JSON.stringify(recordPens(site.bp, event!.kit, "south"));
    cleanUp(test, site);
    expect(sent === JSON.stringify(pens), `the built event's pens are ${sent}, should be ${JSON.stringify(pens)}`);
    expect(fromRecord === sent, `pensOf() from the building's record gives ${fromRecord}, the built event said ${sent}`);
    expect(pens.map((p) => `${p.id}:${p.type}`).join() === "cows:minecraft:cow,sheep:minecraft:sheep,pigs:minecraft:pig,chickens:minecraft:chicken", `the pens are ${pens.map((p) => p.id).join()}`);
    for (const pen of pens) expect(atOnce.counts[pen.id] === 2, `${atOnce.counts[pen.id]} ${pen.type} in the ${pen.id} pen when the farm was finished, should be 2`);
    expect(herd.length === 8 && babies === 0 && tagged === 8, `the farm should bring 8 grown, tagged animals: ${herd.length} animals, ${babies} babies, ${tagged} tagged`);
    for (const pen of pens) expect(later.counts[pen.id] === 2, `after 600 ticks ${later.counts[pen.id]} ${pen.type} are in the ${pen.id} pen, should still be 2`);
    expect(outside === 0, `${outside} animals got out of their pen`);
  },
  { maxTicks: 2200, batch: FARM_BATCH, structure: BIG_FLOOR },
);

gametest(
  "cooper-city",
  "animal_farm_tops_up_animals_already_there",
  async (test) => {
    // Animals are already standing where the pens will be (a farm that is built again on its old spot, a finish that
    // comes twice): one pig, two chickens, three cows, no sheep. They stay put (no behaviours) while the farm rises.
    const site = siteFor(BLUEPRINTS.animal_farm, "south");
    const before: Record<string, number> = { pigs: 1, chickens: 2, cows: 3, sheep: 0 };
    for (const a of BLUEPRINTS.animal_farm.animals ?? []) for (let i = 0; i < before[a.pen]; i++) test.spawnWithoutBehaviors(a.type, cellPos(site, a.from[0] + i, a.from[1] + 1, a.from[2]));
    await test.idle(5);
    const had = penCounts(test, pensOf(test, site));
    const { event, ticks, pens } = await buildAnimalFarm(test);
    expect(event !== undefined, `the Animal Farm wasn't finished after ${ticks} ticks`);
    const now = penCounts(test, pens);
    const brought = animalsOnSite(test, site).filter((e) => e.hasTag(ANIMAL_TAG)).length;
    note(test, "cooper-city:animal_farm_tops_up_animals_already_there", `before the build: ${had.text}; after: ${now.text}; the kit brought ${brought} (a pen is topped up to 2, never more)`);
    cleanUp(test, site);
    expect(had.text === "cows 3, sheep 0, pigs 1, chickens 2", `the test's own animals should be in the pens' places before the build: ${had.text}`);
    expect(now.counts.pigs === 2, `a pen with 1 pig should be topped up to 2, has ${now.counts.pigs}`);
    expect(now.counts.chickens === 2, `a pen with 2 chickens should get no more, has ${now.counts.chickens}`);
    expect(now.counts.cows === 3, `a pen with 3 cows should get no more (and lose none), has ${now.counts.cows}`);
    expect(now.counts.sheep === 2, `an empty pen should get 2 sheep, has ${now.counts.sheep}`);
    expect(brought === 3, `the kit should bring 3 animals (1 pig, 2 sheep), brought ${brought}`);
  },
  { maxTicks: 1600, batch: FARM_BATCH, structure: BIG_FLOOR },
);

// ===== kit blocks from before kits were placed by looking: a tap still builds them =====
gametest(
  "cooper-city",
  "old_kit_block_still_builds_when_tapped",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    placeKit(test, site);
    // The player holds a kit as well: the tap is for the kit block, not a new building.
    const player = test.spawnSimulatedPlayer({ x: site.kit.x, y: site.kit.y, z: site.kit.z + 2 }, "kit_tapper", GameMode.Survival);
    await test.idle(10);
    player.setItem(new ItemStack("furn:kit_house", 1), 0, true);
    const kit = test.getBlock(site.kit);
    expect(kit.typeId === "furn:kit_house" && kit.getComponent("furn:build_kit") !== undefined, "the kit block has no furn:build_kit component: a tap does nothing");
    built.delete(keyOf(test.worldBlockLocation(site.kit)));
    player.lookAtBlock(site.kit, LookDuration.Continuous);
    await test.idle(5);
    player.interactWithBlock(site.kit);
    await test.idle(3);
    expect(test.getBlock(site.kit).typeId !== "furn:kit_house", "tapping the kit block didn't start the build (the kit is still there)");
    const { event, ticks } = await waitBuilt(test, site, 1200);
    expect(event !== undefined, `the house wasn't finished after ${ticks} ticks`);
    const { wrong, blocks } = compare(test, site);
    const held = heldId(player);
    note(test, "cooper-city:old_kit_block_still_builds_when_tapped", `house of ${blocks} blocks up ${ticks} ticks after the tap; the player still holds ${held}`);
    cleanUp(test, site);
    expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
    expect(held === "furn:kit_house", `tapping a kit block shouldn't use up the kit in the hand (holding ${held})`);
  },
  { maxTicks: 1500, batch: BATCH, structure: BIG_FLOOR },
);

// ===== something a player built is in the way: nothing is touched =====
gametest(
  "cooper-city",
  "kit_refuses_when_a_build_is_in_the_way",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    placeKit(test, site);
    const cases: { what: string; at: Vector3; block: string; restore: string }[] = [
      { what: "planks in a room", at: cellPos(site, 5, 4, 1), block: "minecraft:oak_planks", restore: "minecraft:air" },
      { what: "a cobblestone floor block", at: cellPos(site, 2, 2, 0), block: "minecraft:cobblestone", restore: "minecraft:stone" },
      { what: "glass where the roof goes", at: cellPos(site, 0, 3, 7), block: "minecraft:glass", restore: "minecraft:air" },
    ];
    const kept: string[] = [];
    for (const c of cases) {
      test.setBlockType(c.block, c.at);
      await test.idle(2);
      const before = snapshot(test, site);
      tapKit(test, site);
      await test.idle(60);
      const same = snapshot(test, site) === before;
      kept.push(`${c.what}: ${same ? "untouched" : "CHANGED"}`);
      expect(test.getBlock(site.kit).typeId === "furn:kit_house", `with ${c.what} in the way the kit was used up`);
      expect(same, `with ${c.what} in the way the spot was changed`);
      test.setBlockType(c.restore, c.at);
    }
    // Control: with the spot clear the same tap builds the house, so the taps above did arrive.
    await test.idle(2);
    tapKit(test, site);
    const { event, ticks } = await waitBuilt(test, site, 1200);
    note(test, "cooper-city:kit_refuses_when_a_build_is_in_the_way", `${kept.join("; ")}; spot cleared: built in ${ticks} ticks`);
    cleanUp(test, site);
    expect(event !== undefined, "control: with the spot clear the house should build");
  },
  { maxTicks: 1800, batch: BATCH, structure: BIG_FLOOR },
);

gametest(
  "cooper-city",
  "kit_waits_for_a_player_in_the_way",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    placeKit(test, site);
    // Standing where the front wall goes.
    const wall = cellPos(site, 2, bp.kit[1], 1);
    const player = test.spawnSimulatedPlayer(wall, "kit_in_the_way", GameMode.Creative);
    await test.idle(10);
    const before = snapshot(test, site);
    tapKit(test, site);
    await test.idle(40);
    const refused = test.getBlock(site.kit).typeId === "furn:kit_house" && snapshot(test, site) === before;
    // Control: once the player steps out of the spot, the tap builds.
    player.teleport(test.worldLocation({ x: site.kit.x + 0.5, y: site.kit.y, z: site.kit.z + 2.5 }));
    await test.idle(10);
    tapKit(test, site);
    const { event, ticks } = await waitBuilt(test, site, 1200);
    note(test, "cooper-city:kit_waits_for_a_player_in_the_way", `player in the wall: ${refused ? "nothing built" : "BUILT ANYWAY"}; player stepped out: built in ${ticks} ticks`);
    cleanUp(test, site);
    expect(refused, "the house was built on top of a player standing in its wall");
    expect(event !== undefined, "control: with the player out of the way the house should build");
  },
  { maxTicks: 1500, batch: BATCH, structure: BIG_FLOOR },
);

// ===== a Cooper City room add-on is off: unknown blocks become their vanilla stand-in =====
/** Builds Core's little test hut (blueprint "selftest", which uses blocks that don't exist) with its kit cell at `kit`. */
async function buildHut(test: Test, kitY: number): Promise<{ site: Site; done: boolean; ticks: number }> {
  const site = siteFor(SELFTEST, "south", kitY);
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `selftest ${w.x} ${w.y} ${w.z} south`);
  const { event, ticks } = await waitBuilt(test, site, 600);
  return { site, done: event !== undefined, ticks };
}

gametest(
  "cooper-city",
  "kit_falls_back_for_unknown_blocks",
  async (test) => {
    const { site, done, ticks } = await buildHut(test, FLOOR_Y + 1);
    expect(done, `the test hut wasn't finished after ${ticks} ticks`);
    const got = [0, 1, 2].map((c) => test.getBlock(cellPos(site, c, 0, 1)).typeId);
    const floor = test.getBlock(cellPos(site, 1, 1, 0)).typeId;
    note(test, "cooper-city:kit_falls_back_for_unknown_blocks", `unknown block with a stand-in: ${got[0]}; without: ${got[1]}; unknown multi-block cell: ${got[2]}; floor: ${floor}`);
    cleanUp(test, site);
    expect(floor === "minecraft:stone_bricks", `the hut's floor should be stone bricks, is ${floor}`);
    expect(got[0] === "minecraft:gold_block", `an unknown block should become its stand-in (gold block), is ${got[0]}`);
    expect(got[1] === "minecraft:air", `an unknown block without a stand-in should be left out, is ${got[1]}`);
    expect(got[2] === "minecraft:glass", `an unknown multi-block cell should become its stand-in (glass), is ${got[2]}`);
  },
  { maxTicks: 800, batch: BATCH },
);

// ===== on a slope: the gaps under the floor are filled down to the ground, at most 4 deep =====
gametest(
  "cooper-city",
  "kit_foundation_fills_under_the_floor",
  async (test) => {
    // The hut's 3 x 3 floor goes at y = 7. Under its left column the ground reaches the floor, under the middle
    // one it is 2 lower, under the right one 5 lower (only the test floor at y = 1).
    const kitY = 8;
    const site = siteFor(SELFTEST, "south", kitY);
    const floorY = kitY - 1;
    const column = (c: number): Vector3[] => [0, 1, 2].map((r) => cellPos(site, c, r, 0));
    for (const p of column(0)) for (let y = FLOOR_Y + 1; y < floorY; y++) test.setBlockType("minecraft:stone", { x: p.x, y, z: p.z });
    for (const p of column(1)) for (let y = FLOOR_Y + 1; y < floorY - 2; y++) test.setBlockType("minecraft:stone", { x: p.x, y, z: p.z });
    await test.idle(2);
    const { done, ticks } = await buildHut(test, kitY);
    expect(done, `the test hut wasn't finished after ${ticks} ticks`);
    const under = (c: number): string[] => {
      const p = column(c)[1];
      const ids: string[] = [];
      for (let y = floorY - 1; y > FLOOR_Y; y--) ids.push(test.getBlock({ x: p.x, y, z: p.z }).typeId.replace("minecraft:", ""));
      return ids;
    };
    const all = [0, 1, 2].map((c) => column(c).map((p) => [1, 2, 3, 4, 5].map((d) => test.getBlock({ x: p.x, y: floorY - d, z: p.z }).typeId.replace("minecraft:", "")).join(",")));
    note(test, "cooper-city:kit_foundation_fills_under_the_floor", `under the floor, top down: ground at the floor [${under(0).join(", ")}]; 2 lower [${under(1).join(", ")}]; 5 lower [${under(2).join(", ")}]`);
    cleanUp(test, site); // the hut, the foundation and the hills under it
    for (const row of all[0]) expect(row === "stone,stone,stone,stone,stone", `ground that reaches the floor should stay as it is, is ${row}`);
    for (const row of all[1]) expect(row === "cobblestone,cobblestone,stone,stone,stone", `a gap of 2 under the floor should be filled with 2 cobblestone, is ${row}`);
    for (const row of all[2]) expect(row === "cobblestone,cobblestone,cobblestone,cobblestone,air", `a gap of 5 should be filled 4 deep and no further, is ${row}`);
  },
  { maxTicks: 800, batch: BATCH },
);

// ===== trees are natural: a kit clears them, the whole tree, also what sticks out of the spot =====
gametest(
  "cooper-city",
  "kit_clears_a_tree_in_the_way",
  async (test) => {
    // The hut is 3 x 3 and 1 high. A tree stands in its middle: the trunk grows out of the top of the spot, a branch
    // and the leaves reach out beside it. Next to it stands a second tree whose leaves touch the first one's.
    const site = siteFor(SELFTEST, "south");
    const at = (c: number, r: number, l: number): Vector3 => cellPos(site, c, r, l);
    const tree: Vector3[] = [];
    const put = (id: string, p: Vector3, list?: Vector3[]): void => {
      if (test.getBlock(p).typeId !== id) test.setBlockType(id, p);
      list?.push(p);
    };
    for (let l = 1; l <= 5; l++) put("minecraft:oak_log", at(1, 1, l), tree);
    put("minecraft:oak_log", at(2, 1, 5), tree);
    put("minecraft:oak_log", at(3, 1, 6), tree); // a branch, only touching at a corner
    const logs = tree.length;
    put("minecraft:bee_nest", at(0, 1, 3), tree);
    const leaf = (c: number, r: number, l: number): void => {
      if (test.getBlock(at(c, r, l)).isAir) put("minecraft:oak_leaves", at(c, r, l), tree);
    };
    for (let c = -1; c <= 3; c++) for (let r = -1; r <= 3; r++) leaf(c, r, 5);
    for (let c = -1; c <= 5; c++) for (let r = 0; r <= 2; r++) leaf(c, r, 6);
    for (let c = 0; c <= 2; c++) for (let r = 0; r <= 2; r++) leaf(c, r, 7);
    const outside = tree.filter((p) => { const dx = p.x - site.kit.x, dz = p.z - at(1, 1, 1).z; return Math.abs(dx) > 1 || Math.abs(dz) > 1; }).length;
    // Not this tree: the neighbour's trunk, and things a player put near the tree (not touching it).
    const neighbour: Vector3[] = [];
    for (let l = 1; l <= 6; l++) put("minecraft:oak_log", at(6, 1, l), neighbour);
    const placedLeaves = at(-3, 1, 5);
    test.setBlockPermutation(BlockPermutation.resolve("minecraft:oak_leaves", { persistent_bit: true } as never), placedLeaves);
    const stripped = at(1, -1, 3);
    put("minecraft:stripped_oak_log", stripped);
    await test.idle(2);

    const { done, ticks } = await buildHut(test, FLOOR_Y + 1);
    const left = tree.filter((p) => !test.getBlock(p).isAir).map((p) => `${test.getBlock(p).typeId} at ${p.x},${p.y},${p.z}`);
    const neighbourLeft = neighbour.filter((p) => test.getBlock(p).typeId === "minecraft:oak_log").length;
    const placedId = test.getBlock(placedLeaves).typeId;
    const strippedId = test.getBlock(stripped).typeId;
    const floor = test.getBlock(at(1, 1, 0)).typeId;
    note(
      test,
      "cooper-city:kit_clears_a_tree_in_the_way",
      `tree of ${tree.length} blocks (${logs} logs, ${outside} beside the spot): ${left.length} left; hut ${done ? `built in ${ticks} ticks` : "NOT built"}; neighbour tree ${neighbourLeft}/${neighbour.length} logs; placed leaves: ${placedId}; stripped log: ${strippedId}`,
    );
    for (const p of [...tree, ...neighbour, placedLeaves, stripped]) if (!test.getBlock(p).isAir) test.setBlockType("minecraft:air", p);
    cleanUp(test, site);
    expect(done, `with a tree in the way the hut wasn't built (${ticks} ticks)`);
    expect(floor === "minecraft:stone_bricks", `the hut's floor should be stone bricks, is ${floor}`);
    expect(left.length === 0, `${left.length} of the tree's ${tree.length} blocks were left: ${left.slice(0, 6).join("; ")}`);
    expect(neighbourLeft === neighbour.length, `the tree next door lost ${neighbour.length - neighbourLeft} of its ${neighbour.length} logs`);
    expect(placedId === "minecraft:oak_leaves", `leaves a player placed near the tree should stay, is ${placedId}`);
    expect(strippedId === "minecraft:stripped_oak_log", `a stripped log a player placed near the tree should stay, is ${strippedId}`);
  },
  { maxTicks: 900, batch: BATCH },
);

gametest(
  "cooper-city",
  "kit_refuses_placed_leaves_and_stripped_logs",
  async (test) => {
    const site = siteFor(SELFTEST, "south");
    const room = cellPos(site, 1, 1, 1);
    const w = test.worldBlockLocation(site.kit);
    const cases: { what: string; perm: BlockPermutation }[] = [
      { what: "leaves a player placed", perm: BlockPermutation.resolve("minecraft:oak_leaves", { persistent_bit: true } as never) },
      { what: "a stripped log", perm: BlockPermutation.resolve("minecraft:stripped_oak_log") },
      { what: "oak wood", perm: BlockPermutation.resolve("minecraft:oak_wood") },
    ];
    const kept: string[] = [];
    for (const c of cases) {
      test.setBlockPermutation(c.perm, room);
      await test.idle(2);
      const before = snapshot(test, site);
      built.delete(keyOf(w));
      system.sendScriptEvent("furn:build_kit", `selftest ${w.x} ${w.y} ${w.z} south`);
      await test.idle(40);
      const same = snapshot(test, site) === before && !built.has(keyOf(w));
      kept.push(`${c.what}: ${same ? "untouched" : "BUILT"}`);
      if (!test.getBlock(room).isAir) test.setBlockType("minecraft:air", room);
      expect(same, `with ${c.what} in the way the hut was built anyway`);
      await test.idle(40); // in case it was built after all: let it finish before the next try
    }
    // Control: the same blocks as a tree grows them (a log, leaves that weren't placed) are cleared and the hut builds.
    test.setBlockType("minecraft:oak_log", room);
    test.setBlockType("minecraft:oak_leaves", cellPos(site, 1, 2, 1));
    await test.idle(2);
    const { done, ticks } = await buildHut(test, FLOOR_Y + 1);
    const after = [room, cellPos(site, 1, 2, 1)].map((p) => test.getBlock(p).typeId);
    note(test, "cooper-city:kit_refuses_placed_leaves_and_stripped_logs", `${kept.join("; ")}; a grown log and leaves: ${done ? `cleared, built in ${ticks} ticks` : "NOT built"}`);
    cleanUp(test, site);
    expect(done, "control: a grown log and leaves in the way should be cleared and the hut built");
    expect(after.every((id) => id === "minecraft:air"), `control: the log and the leaves should be gone, are ${after.join(", ")}`);
  },
  { maxTicks: 900, batch: BATCH },
);

// ===== never wreck a log cabin: wood is only cleared when it surely is a whole tree =====
/** Asks for the test hut at the site and says whether it was refused with nothing changed (the spot and the `watched` blocks). */
async function hutRefused(test: Test, site: Site, watched: Vector3[]): Promise<{ refused: boolean; changed: number }> {
  const look = (): string[] => watched.map((p) => { const b = test.getBlock(p); return b.typeId + JSON.stringify(b.permutation.getAllStates()); });
  await test.idle(2);
  const before = look();
  const spot = snapshot(test, site);
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `selftest ${w.x} ${w.y} ${w.z} south`);
  await test.idle(60);
  const after = look();
  const changed = after.filter((id, i) => id !== before[i]).length;
  return { refused: !built.has(keyOf(w)) && changed === 0 && snapshot(test, site) === spot, changed };
}
function clearBlocks(test: Test, site: Site, placed: Vector3[]): void {
  for (const p of placed) if (!test.getBlock(p).isAir) test.setBlockType("minecraft:air", p);
  cleanUp(test, site);
}

gametest(
  "cooper-city",
  "kit_refuses_a_tree_that_touches_a_log_cabin",
  async (test) => {
    // A tree in the hut's spot, and right beside the spot a log wall with a window and a plank in it; a branch of the tree touches the wall.
    const site = siteFor(SELFTEST, "south");
    const placed: Vector3[] = [];
    const put = (id: string, c: number, r: number, l: number): void => {
      const p = cellPos(site, c, r, l);
      test.setBlockType(id, p);
      placed.push(p);
    };
    for (let l = 1; l <= 4; l++) put("minecraft:oak_log", 1, 1, l);
    put("minecraft:oak_log", 2, 1, 3);
    for (let r = 0; r <= 2; r++) for (let l = 1; l <= 3; l++) put(r === 1 && l === 2 ? "minecraft:glass" : r === 0 && l === 1 ? "minecraft:oak_planks" : "minecraft:oak_log", 3, r, l);
    for (let c = 0; c <= 2; c++) for (let r = 0; r <= 2; r++) if (c !== 1 || r !== 1) put("minecraft:oak_leaves", c, r, 4);
    put("minecraft:oak_leaves", 1, 1, 5);
    const { refused, changed } = await hutRefused(test, site, placed);
    note(test, "cooper-city:kit_refuses_a_tree_that_touches_a_log_cabin", `tree and log wall of ${placed.length} blocks: ${refused ? "refused, every block stayed" : `NOT refused, ${changed} blocks changed`}`);
    clearBlocks(test, site, placed);
    expect(refused, `a tree that touches a log wall with a window was cleared or built over (${changed} of ${placed.length} blocks changed)`);
  },
  { maxTicks: 600, batch: BATCH },
);

gametest(
  "cooper-city",
  "kit_refuses_logs_without_leaves",
  async (test) => {
    const site = siteFor(SELFTEST, "south");
    const placed: Vector3[] = [];
    for (let l = 1; l <= 4; l++) {
      placed.push(cellPos(site, 1, 1, l));
      test.setBlockType("minecraft:oak_log", cellPos(site, 1, 1, l));
    }
    const { refused, changed } = await hutRefused(test, site, placed);
    // Control: the same pillar with leaves on top is a tree, and is cleared.
    const top = cellPos(site, 1, 1, 5);
    test.setBlockType("minecraft:oak_leaves", top);
    placed.push(top);
    await test.idle(2);
    const { done, ticks } = await buildHut(test, FLOOR_Y + 1);
    const left = placed.filter((p) => !test.getBlock(p).isAir).length;
    note(test, "cooper-city:kit_refuses_logs_without_leaves", `pillar of 4 logs: ${refused ? "refused, untouched" : `NOT refused, ${changed} changed`}; with leaves on top: ${done ? `cleared (${left} left), built in ${ticks} ticks` : "NOT built"}`);
    clearBlocks(test, site, placed);
    expect(refused, "a pillar of logs without leaves was cleared or built over");
    expect(done && left === 0, `control: the same pillar with leaves on top should be cleared and the hut built (${left} blocks left)`);
  },
  { maxTicks: 900, batch: BATCH },
);

gametest(
  "cooper-city",
  "kit_refuses_a_tree_that_is_too_big",
  async (test) => {
    // Core clears trees of at most 300 blocks (TREE_BLOCKS). This one has a 6-log trunk in a 9 x 9 x 5 block of leaves, about 400 blocks.
    const site = siteFor(SELFTEST, "south");
    const placed: Vector3[] = [];
    for (let l = 1; l <= 6; l++) {
      placed.push(cellPos(site, 1, 1, l));
      test.setBlockType("minecraft:oak_log", cellPos(site, 1, 1, l));
    }
    for (let l = 3; l <= 7; l++)
      for (let c = -3; c <= 5; c++)
        for (let r = -3; r <= 5; r++) {
          const p = cellPos(site, c, r, l);
          if (!test.getBlock(p).isAir) continue;
          test.setBlockType("minecraft:oak_leaves", p);
          placed.push(p);
        }
    const { refused, changed } = await hutRefused(test, site, placed);
    note(test, "cooper-city:kit_refuses_a_tree_that_is_too_big", `tree of ${placed.length} blocks: ${refused ? "refused, every block stayed" : `NOT refused, ${changed} blocks changed`}`);
    clearBlocks(test, site, placed);
    expect(placed.length > 300, `the test tree should have more than 300 blocks, has ${placed.length}`);
    expect(refused, `a tree of ${placed.length} blocks was cleared or built over (${changed} blocks changed)`);
  },
  { maxTicks: 600, batch: BATCH },
);

// ===== the Wrecking Ball: a building a kit built comes down again, and nothing else does =====
/** Run apart from the other kit tests: Core remembers 12 jobs at once, and each of these is a build and then a take-down. */
const WRECK_BATCH = "cooper-city-wrecker";
/** The town's civic buildings (the Bank and the kits after it, 2026-12-28) are taken down in a batch of their own: the
 *  wrecker batch would hold more builds at once than Core remembers (MAX_JOBS 12). */
const CIVIC_BATCH = `${WRECK_BATCH}-civic`;
const CIVIC_KITS = ["bank", "police_station", "fire_station", "mail_office", "gas_station"];
const BALL = "furn:wrecking_ball";
/** Core's CONFIRM_TICKS: the second tap must come within this long. */
const CONFIRM_TICKS = 100;

/** Core's "building taken down" script event, per kit position: the last message and how often it came. */
interface Removed {
  blueprint: string;
  dimension: string;
  kit: Vector3;
  facing: string;
}
const removed = new Map<string, { message: Removed; count: number }>();
/** What a player's Wrecking Ball shows (Core's furn:wrecker_state event). */
interface WreckerState {
  player: string;
  sees: string;
  blueprint?: string;
  kit?: Vector3;
  facing?: string;
  asked: boolean;
  particles: number;
  buildings: number;
}
const wreckers = new Map<string, WreckerState>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:kit_removed") {
      const m = JSON.parse(e.message) as Removed;
      removed.set(keyOf(m.kit), { message: m, count: (removed.get(keyOf(m.kit))?.count ?? 0) + 1 });
    } else if (e.id === "furn:wrecker_state") {
      const m = JSON.parse(e.message) as WreckerState;
      wreckers.set(m.player, m);
    }
  },
  { namespaces: ["furn"] },
);

/** Asks Core what the player's Wrecking Ball shows right now. */
async function wreckerOf(test: Test, name: string): Promise<WreckerState> {
  wreckers.delete(name);
  system.sendScriptEvent("furn:wrecker", name);
  await test.idle(2);
  return wreckers.get(name) ?? { player: name, sees: "no answer", asked: false, particles: 0, buildings: -1 };
}

/** Builds a blueprint at its site without a kit block (`/scriptevent furn:build_kit <blueprint> ...`) and waits for it. */
async function buildAt(test: Test, bp: Blueprint, facing: Cardinal): Promise<{ site: Site; ticks: number }> {
  const site = siteFor(bp, facing);
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  removed.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `${bp.id} ${w.x} ${w.y} ${w.z} ${facing}`);
  const { event, ticks } = await waitBuilt(test, site, 1500);
  expect(event !== undefined, `the ${bp.name} wasn't built after ${ticks} ticks`);
  await test.idle(5);
  return { site, ticks };
}

/** One Wrecking Ball tap on a block, without a player (`/scriptevent furn:demolish <x> <y> <z>`). */
function tapBall(test: Test, at: Vector3): void {
  const w = test.worldBlockLocation(at);
  system.sendScriptEvent("furn:demolish", `${w.x} ${w.y} ${w.z}`);
}

/** Waits for Core's "taken down" event for the building whose kit stood at the site. */
async function waitRemoved(test: Test, site: Site, maxTicks: number): Promise<{ event: Removed | undefined; count: number; ticks: number }> {
  const key = keyOf(test.worldBlockLocation(site.kit));
  let ticks = 0;
  while (!removed.has(key) && ticks < maxTicks) {
    await test.idle(5);
    ticks += 5;
  }
  return { event: removed.get(key)?.message, count: removed.get(key)?.count ?? 0, ticks };
}

/** The building's own blocks: every cell of the blueprint that isn't " " (the tests' own turning table). */
function ownCells(site: Site): Set<string> {
  const own = new Set<string>();
  eachCell(site, (ch, at) => {
    if (ch !== " ") own.add(keyOf(at));
  });
  return own;
}

/** What is left of a building that was taken down: the ground layer must be grass, every other cell of it air. */
function leftOf(test: Test, site: Site): { wrong: string[]; cells: number } {
  const wrong: string[] = [];
  let cells = 0;
  eachCell(site, (ch, at, cell) => {
    if (ch === " ") return;
    cells++;
    const id = test.getBlock(at).typeId;
    const want = cell[2] === 0 ? "minecraft:grass_block" : "minecraft:air";
    if (id !== want) wrong.push(`[${cell.join(",")}] '${ch}' is ${id}, should be ${want}`);
  });
  return { wrong, cells };
}

/** Everything around the building that isn't the building: a box 1 block wider on every side, 2 higher, 5 under the
 *  floor (the foundation), without the building's own cells. For "nothing else was touched". */
function around(test: Test, site: Site): string[] {
  const own = ownCells(site);
  const corners = [cellPos(site, 0, 0, 0), cellPos(site, site.cols - 1, site.rows - 1, 0)];
  const [x0, x1] = [Math.min(corners[0].x, corners[1].x) - 1, Math.max(corners[0].x, corners[1].x) + 1];
  const [z0, z1] = [Math.min(corners[0].z, corners[1].z) - 1, Math.max(corners[0].z, corners[1].z) + 1];
  const out: string[] = [];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++)
      for (let y = FLOOR_Y - 5; y <= FLOOR_Y + site.layers + 1; y++) {
        if (own.has(keyOf({ x, y, z }))) continue;
        const b = test.getBlock({ x, y, z });
        out.push(`${x},${y},${z} ${b.typeId}${JSON.stringify(b.permutation.getAllStates())}`);
      }
  return out;
}
const changedAround = (before: string[], after: string[]): string[] => after.filter((line, i) => line !== before[i]).map((line, i) => `${line} (was ${before[after.indexOf(line)] ?? i})`);

/**
 * Gold blocks right against the building that aren't part of it: outside the middle of each side, above its top,
 * and on a cell the blueprint leaves alone (" ") if it has one above the ground. Returns where they are.
 */
function placeMarkers(test: Test, site: Site): Vector3[] {
  const midC = Math.floor(site.cols / 2);
  const midR = Math.floor(site.rows / 2);
  const spots = [cellPos(site, -1, midR, 1), cellPos(site, site.cols, midR, 1), cellPos(site, midC, -1, 1), cellPos(site, midC - 2, site.rows, 1), cellPos(site, midC, midR, site.layers)];
  let keep: Vector3 | undefined;
  eachCell(site, (ch, at, cell) => {
    if (!keep && ch === " " && cell[2] > 0 && test.getBlock(at).isAir) keep = at;
  });
  if (keep) spots.push(keep);
  for (const p of spots) test.setBlockType("minecraft:gold_block", p);
  return spots;
}

/** The items lying in and around the site (2 blocks around it), counted per item id. `remove` takes them away. */
function itemsAt(test: Test, site: Site, remove = false): Record<string, number> {
  const corners = [cellPos(site, 0, 0, 0), cellPos(site, site.cols - 1, site.rows - 1, 0)].map((p) => test.worldBlockLocation(p));
  const [x0, x1] = [Math.min(corners[0].x, corners[1].x) - 2, Math.max(corners[0].x, corners[1].x) + 3];
  const [z0, z1] = [Math.min(corners[0].z, corners[1].z) - 2, Math.max(corners[0].z, corners[1].z) + 3];
  const counts: Record<string, number> = {};
  for (const e of test.getDimension().getEntities({ type: "minecraft:item" })) {
    const { x, z } = e.location;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const stack = e.getComponent("minecraft:item")?.itemStack;
    if (stack) counts[stack.typeId] = (counts[stack.typeId] ?? 0) + stack.amount;
    if (remove) e.remove();
  }
  return counts;
}
const listOf = (counts: Record<string, number>): string => Object.entries(counts).map(([id, n]) => `${n} ${id.replace("minecraft:", "")}`).sort().join(", ") || "none";

/** Puts the area back after a Wrecking Ball test: the markers, the items, the site. */
function cleanUpWreck(test: Test, site: Site, markers: Vector3[]): void {
  for (const p of markers) if (!test.getBlock(p).isAir) test.setBlockType("minecraft:air", p);
  itemsAt(test, site, true);
  cleanUp(test, site);
}

gametest(
  "cooper-city",
  "wrecking_ball_two_taps_take_a_house_down",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const { site } = await buildAt(test, bp, "south");
    const kitAt = test.worldBlockLocation(site.kit);
    const markers = placeMarkers(test, site);
    // A survival player in front of the house, the Wrecking Ball in the hand, looking at the wall beside the door.
    const player = test.spawnSimulatedPlayer({ x: site.kit.x, y: site.kit.y, z: site.kit.z + 2 }, "wrecker", GameMode.Survival);
    await test.idle(10);
    player.setItem(new ItemStack(BALL, 1), 0, true);
    const wall = cellPos(site, 4, 7, 1);
    player.lookAtLocation({ x: wall.x + 0.5, y: wall.y + 0.5, z: wall.z + 0.5 }, LookDuration.Continuous);
    await test.idle(MAP_TICKS);
    const before = around(test, site);
    const sees = await wreckerOf(test, player.name);
    // The red map: one tile per column and a bar per outer side, like the kit's map.
    const { tiles, bars } = mapSize(site.bp);
    expect(sees.sees === "building" && sees.blueprint === "house" && keyOf(sees.kit!) === keyOf(kitAt) && sees.facing === "south", `looking at the house with the Wrecking Ball should show it, shows ${JSON.stringify(sees)}`);
    expect(sees.particles === tiles + bars, `the red map should be ${tiles + bars} particles, is ${sees.particles}`);
    expect(!sees.asked, "no tap yet, but the Wrecking Ball already waits for the second one");

    // The first tap only asks.
    player.useItemInSlotOnBlock(0, wall, Direction.South);
    await test.idle(BETWEEN_TAPS);
    const asked = await wreckerOf(test, player.name);
    const standing = compare(test, site);
    expect(asked.asked, `after one tap the Wrecking Ball should wait for the second, shows ${JSON.stringify(asked)}`);
    expect(standing.wrong.length === 0 && !removed.has(keyOf(kitAt)), `one tap changed the house: ${standing.wrong.slice(0, 4).join("; ")}`);

    // The second tap takes it down.
    player.useItemInSlotOnBlock(0, wall, Direction.South);
    const { event, count, ticks } = await waitRemoved(test, site, 600);
    expect(event !== undefined, `the house wasn't down ${ticks} ticks after the second tap`);
    await test.idle(20); // a second event would have come by now
    const again = removed.get(keyOf(kitAt))?.count ?? count;
    const { wrong, cells } = leftOf(test, site);
    const changed = changedAround(before, around(test, site));
    const lostMarkers = markers.filter((p) => test.getBlock(p).typeId !== "minecraft:gold_block").length;
    const inventory = player.getComponent("minecraft:inventory")!.container;
    let kits = 0;
    for (let slot = 0; slot < inventory.size; slot++) if (inventory.getItem(slot)?.typeId === "furn:kit_house") kits += inventory.getItem(slot)!.amount;
    const litter = itemsAt(test, site);
    const after = await wreckerOf(test, player.name);
    note(
      test,
      "cooper-city:wrecking_ball_two_taps_take_a_house_down",
      `red map of ${sees.particles} particles; first tap: asked, house whole (${standing.blocks} blocks); second tap: down in ${ticks} ticks, ${cells} cells clean (${wrong.length} wrong); ${markers.length} markers around it: ${lostMarkers} lost, ${changed.length} blocks around it changed; kit_removed sent ${again}x; the player has ${kits} House Kit; items left lying: ${listOf(litter)}; looking at the same spot afterwards the Wrecking Ball sees "${after.sees}"`,
    );
    cleanUpWreck(test, site, markers);
    expect(wrong.length === 0, `${wrong.length} of the house's ${cells} cells weren't cleared: ${wrong.slice(0, 6).join("; ")}`);
    expect(lostMarkers === 0 && changed.length === 0, `${changed.length} blocks around the house changed (${lostMarkers} markers lost): ${changed.slice(0, 4).join("; ")}`);
    expect(again === 1, `furn:kit_removed should be sent once, came ${again} times`);
    expect(event!.blueprint === "house" && event!.facing === "south" && keyOf(event!.kit) === keyOf(kitAt) && event!.dimension === test.getDimension().id, `furn:kit_removed says ${JSON.stringify(event)}`);
    expect(kits === 1, `the player should have the House Kit back, has ${kits}`);
    expect(Object.keys(litter).length === 0, `the house left items lying around: ${listOf(litter)}`);
    expect(after.sees !== "building" && after.particles === 0, `the house should be off the record, but the Wrecking Ball still shows ${JSON.stringify(after)}`);
  },
  { maxTicks: 2600, batch: WRECK_BATCH, structure: BIG_FLOOR },
);

gametest(
  "cooper-city",
  "wrecking_ball_pops_what_a_player_added",
  async (test) => {
    // A grocery store, and what a player did to it: a chest with diamonds, a gold block and a fridge (2 blocks high)
    // in the room, a floor block swapped for a diamond block, and emeralds in one of the store's own barrels.
    const bp = BLUEPRINTS.grocery_store;
    const { site } = await buildAt(test, bp, "west");
    const kitAt = test.worldBlockLocation(site.kit);
    const chest = cellPos(site, 2, 2, 1);
    const gold = cellPos(site, 4, 3, 1);
    const fridge = cellPos(site, 5, 5, 1);
    const floor = cellPos(site, 3, 2, 0);
    const barrel = cellPos(site, 1, 1, 1);
    for (const p of [chest, gold, fridge, cellPos(site, 5, 5, 2)]) expect(test.getBlock(p).isAir, `the test wants an empty cell in the store at ${keyOf(p)}, found ${test.getBlock(p).typeId}`);
    test.setBlockType("minecraft:chest", chest);
    test.setBlockType("minecraft:gold_block", gold);
    test.setBlockPermutation(BlockPermutation.resolve("furn:fridge_steel"), fridge);
    test.setBlockType("minecraft:diamond_block", floor);
    await test.idle(2);
    test.getBlock(chest).getComponent("minecraft:inventory")!.container!.setItem(0, new ItemStack("minecraft:diamond", 3));
    expect(test.getBlock(barrel).typeId === "minecraft:barrel", `the store's barrel isn't at ${keyOf(barrel)}`);
    test.getBlock(barrel).getComponent("minecraft:inventory")!.container!.setItem(4, new ItemStack("minecraft:emerald", 2));
    expect(test.getBlock(cellPos(site, 5, 5, 2)).typeId === "furn:fridge_steel", "the player's fridge didn't get its top cell");
    const before = itemsAt(test, site);

    // Two taps (no player: the kit comes back as an item where it stood).
    tapBall(test, chest);
    await test.idle(10);
    tapBall(test, chest);
    const { event, ticks } = await waitRemoved(test, site, 900);
    expect(event !== undefined, `the store wasn't down after ${ticks} ticks`);
    await test.idle(10);
    const { wrong, cells } = leftOf(test, site);
    const items = itemsAt(test, site);
    note(test, "cooper-city:wrecking_ball_pops_what_a_player_added", `store down in ${ticks} ticks, ${cells} cells clean (${wrong.length} wrong); items lying there before: ${listOf(before)}; after: ${listOf(items)}`);
    cleanUpWreck(test, site, []);
    expect(wrong.length === 0, `${wrong.length} cells weren't cleared: ${wrong.slice(0, 6).join("; ")}`);
    expect(keyOf(event!.kit) === keyOf(kitAt) && event!.facing === "west", `furn:kit_removed says ${JSON.stringify(event)}`);
    const want: Record<string, number> = {
      "minecraft:chest": 1, // the player's chest
      "minecraft:diamond": 3, // and what was in it
      "minecraft:gold_block": 1,
      "furn:fridge_steel": 1, // one fridge, not one per cell
      "minecraft:diamond_block": 1, // the floor block the player put in
      "minecraft:emerald": 2, // what the player kept in the store's barrel
      "furn:kit_grocery_store": 1, // the kit, on the ground
    };
    for (const [id, n] of Object.entries(want)) expect(items[id] === n, `${n} ${id} should be lying there, found ${items[id] ?? 0} (all: ${listOf(items)})`);
    const extra = Object.keys(items).filter((id) => !(id in want));
    expect(extra.length === 0, `the store's own blocks should leave nothing behind, found ${listOf(Object.fromEntries(extra.map((id) => [id, items[id]])))}`);
  },
  { maxTicks: 2600, batch: WRECK_BATCH },
);

gametest(
  "cooper-city",
  "wrecking_ball_one_tap_does_nothing",
  async (test) => {
    const { site } = await buildAt(test, SELFTEST, "south");
    const key = keyOf(test.worldBlockLocation(site.kit));
    const block = cellPos(site, 0, 0, 1); // the hut's gold block
    const whole = snapshot(test, site);
    // One tap, then longer than the second tap may take: nothing.
    tapBall(test, block);
    await test.idle(CONFIRM_TICKS + 20);
    const afterOne = snapshot(test, site) === whole && !removed.has(key);
    // A tap now is a first tap again: still nothing.
    tapBall(test, block);
    await test.idle(40);
    const afterLate = snapshot(test, site) === whole && !removed.has(key);
    // A tap on the ground beside the hut in between doesn't count as the second tap either.
    tapBall(test, cellPos(site, -1, 1, 0));
    await test.idle(10);
    const afterBeside = snapshot(test, site) === whole && !removed.has(key);
    // Control: the hut is still on the record, and two taps in time take it down.
    tapBall(test, block);
    await test.idle(10);
    tapBall(test, block);
    const { event, ticks } = await waitRemoved(test, site, 300);
    const { wrong, cells } = leftOf(test, site);
    note(
      test,
      "cooper-city:wrecking_ball_one_tap_does_nothing",
      `one tap, ${CONFIRM_TICKS + 20} ticks: ${afterOne ? "untouched" : "CHANGED"}; a late second tap: ${afterLate ? "untouched" : "CHANGED"}; a tap beside it: ${afterBeside ? "untouched" : "CHANGED"}; two taps 10 ticks apart: ${event ? `down in ${ticks} ticks, ${cells} cells clean (${wrong.length} wrong)` : "NOT down"}`,
    );
    cleanUpWreck(test, site, []);
    expect(afterOne, "a single tap changed the hut or took it down");
    expect(afterLate, `a second tap more than ${CONFIRM_TICKS} ticks after the first took the hut down`);
    expect(afterBeside, "a tap beside the hut changed it");
    expect(event !== undefined && wrong.length === 0, `control: two taps in time should take the hut down (${wrong.slice(0, 4).join("; ")})`);
  },
  { maxTicks: 1200, batch: WRECK_BATCH },
);

gametest(
  "cooper-city",
  "wrecking_ball_leaves_what_no_kit_built",
  async (test) => {
    // The hut's blocks put there by hand, exactly as a kit builds them: it isn't on the record. (Three blocks up, where
    // no other test builds a hut: the test world remembers the huts of earlier tests.)
    const site = siteFor(SELFTEST, "south", FLOOR_Y + 4);
    const key = keyOf(test.worldBlockLocation(site.kit));
    removed.delete(key);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) test.setBlockType("minecraft:stone_bricks", cellPos(site, c, r, 0));
    const gold = cellPos(site, 0, 0, 1);
    test.setBlockType("minecraft:gold_block", gold);
    test.setBlockType("minecraft:glass", cellPos(site, 2, 0, 1));
    const player = test.spawnSimulatedPlayer({ x: gold.x, y: FLOOR_Y + 1, z: site.kit.z + 2 }, "wrecker_no_kit", GameMode.Survival);
    await test.idle(10);
    player.setItem(new ItemStack(BALL, 1), 0, true);
    player.lookAtLocation({ x: gold.x + 0.5, y: gold.y + 0.5, z: gold.z + 0.5 }, LookDuration.Continuous);
    await test.idle(MAP_TICKS);
    const sees = await wreckerOf(test, player.name);
    const whole = snapshot(test, site);
    // Two real taps and two taps by script event.
    player.useItemInSlotOnBlock(0, gold, Direction.South);
    await test.idle(BETWEEN_TAPS);
    player.useItemInSlotOnBlock(0, gold, Direction.South);
    await test.idle(BETWEEN_TAPS);
    tapBall(test, gold);
    await test.idle(10);
    tapBall(test, gold);
    await test.idle(80);
    const same = snapshot(test, site) === whole && !removed.has(key);
    const held = heldId(player);
    note(test, "cooper-city:wrecking_ball_leaves_what_no_kit_built", `a hut built by hand: the Wrecking Ball sees "${sees.sees}", ${sees.particles} particles; four taps: ${same ? "untouched" : "CHANGED"}; the player holds ${held}`);
    cleanUpWreck(test, site, []);
    expect(sees.sees === "notKit" && sees.particles === 0, `a building no kit built should show as not a kit's, shows ${JSON.stringify(sees)}`);
    expect(same, "the Wrecking Ball took down (or changed) a building that no kit built");
    expect(held === BALL, `the Wrecking Ball isn't used up, the player holds ${held}`);
  },
  { maxTicks: 600, batch: WRECK_BATCH },
);

gametest(
  "cooper-city",
  "wrecking_ball_leaves_what_replaced_a_broken_building",
  async (test) => {
    // A hut a kit built, then broken down by hand and something else built in its place: it is still on the record,
    // but it no longer stands, so the Wrecking Ball must leave the new blocks alone.
    const { site } = await buildAt(test, SELFTEST, "south");
    const key = keyOf(test.worldBlockLocation(site.kit));
    for (let c = 0; c < 3; c++) if (!test.getBlock(cellPos(site, c, 0, 1)).isAir) test.setBlockType("minecraft:air", cellPos(site, c, 0, 1));
    const mine = [cellPos(site, 0, 0, 1), cellPos(site, 1, 1, 1), cellPos(site, 2, 2, 1), cellPos(site, 1, 1, 0)];
    for (const p of mine) test.setBlockType("minecraft:diamond_block", p);
    await test.idle(2);
    const whole = snapshot(test, site);
    tapBall(test, mine[0]);
    await test.idle(10);
    tapBall(test, mine[0]);
    await test.idle(80);
    const same = snapshot(test, site) === whole;
    const items = itemsAt(test, site);
    const events = removed.get(key)?.count ?? 0;
    // And again: it is off the record now, nothing more happens.
    tapBall(test, mine[1]);
    await test.idle(10);
    tapBall(test, mine[1]);
    await test.idle(40);
    const still = snapshot(test, site) === whole;
    const eventsAfter = removed.get(key)?.count ?? 0;
    note(test, "cooper-city:wrecking_ball_leaves_what_replaced_a_broken_building", `hut broken by hand, 4 diamond blocks in its place: two taps: ${same ? "untouched" : "CHANGED"}, items lying there: ${listOf(items)}; furn:kit_removed sent ${events}x (it is off the record); two more taps: ${still ? "untouched" : "CHANGED"}, ${eventsAfter}x`);
    cleanUpWreck(test, site, []);
    expect(same && still, "the Wrecking Ball changed what a player built where a kit's building used to stand");
    expect(Object.keys(items).length === 0, `nothing should have been popped, found ${listOf(items)}`);
    expect(events === 1 && eventsAfter === 1, `a building that is gone goes off the record once (furn:kit_removed came ${events}, then ${eventsAfter} times)`);
  },
  { maxTicks: 900, batch: WRECK_BATCH },
);

// Every kit's building comes down clean: nothing of it left, nothing dropped, nothing around it touched.
for (const [i, bp] of Object.values(BLUEPRINTS).entries()) {
  const facing = FACINGS[(i + 1) % FACINGS.length];
  const name = `wrecking_ball_takes_the_${bp.id}_down_clean`;
  gametest(
    "cooper-city",
    name,
    async (test) => {
      const { site, ticks: up } = await buildAt(test, bp, facing);
      const markers = placeMarkers(test, site);
      await test.idle(2);
      const before = around(test, site);
      const tapAt = site.kit; // the front door or gate
      tapBall(test, tapAt);
      await test.idle(10);
      tapBall(test, tapAt);
      const { event, count, ticks } = await waitRemoved(test, site, 1500);
      expect(event !== undefined, `the ${bp.name} wasn't down after ${ticks} ticks`);
      // A farm's animals aren't part of the building: they all stay, alive, where the pens were. (The test takes them
      // away right after counting: a sheep that eats the new grass would turn it into dirt.)
      const herd = bp.animals ? animalsOnSite(test, site) : [];
      const alive = herd.filter((e) => e.isValid && e.hasTag(ANIMAL_TAG)).length;
      const brought = (bp.animals ?? []).reduce((n, a) => n + a.count, 0);
      for (const animal of herd) animal.remove();
      // Its vehicles stay too, where they were parked.
      const parked = vehiclesAt(test, site);
      const cars = parked.reduce((n, v) => n + v.found.filter((e) => e.isValid).length, 0);
      for (const v of parked) for (const e of v.found) e.remove();
      await test.idle(10);
      const { wrong, cells } = leftOf(test, site);
      const changed = changedAround(before, around(test, site));
      const items = itemsAt(test, site);
      note(test, `cooper-city:${name}`, `facing ${facing}: up in ${up} ticks, down in ${ticks} ticks (waiting its turn included); ${cells} cells clean (${wrong.length} wrong); ${changed.length} blocks around it changed; items lying there: ${listOf(items)}${bp.animals ? `; ${alive} of its ${brought} animals still there` : ""}${parked.length ? `; ${cars} of its ${parked.length} vehicles still parked` : ""}`);
      expect(cars === parked.length, `${cars} of the ${bp.name}'s ${parked.length} vehicles were still there after it came down`);
      cleanUpWreck(test, site, markers);
      expect(alive === brought, `${alive} of the ${bp.name}'s ${brought} animals were still there after it came down`);
      expect(wrong.length === 0, `${wrong.length} of ${cells} cells weren't cleared: ${wrong.slice(0, 6).join("; ")}`);
      expect(changed.length === 0, `${changed.length} blocks around the ${bp.name} changed: ${changed.slice(0, 4).join("; ")}`);
      expect(count === 1 && event!.blueprint === bp.id && event!.facing === facing, `furn:kit_removed came ${count} times and says ${JSON.stringify(event)}`);
      // No player took it down: the kit lies where it stood, and nothing else does.
      expect(items[`furn:kit_${bp.id}`] === 1 && Object.keys(items).length === 1, `only the kit should be lying there, found ${listOf(items)}`);
    },
    // A building with animals runs with the Animal Farm's tests: the wrecker batch has 9 tests already, and a 10th at
    // once gets no ticking area of its own from the game, so its animals would be asleep (not there for a script).
    { maxTicks: 4000, batch: bp.animals ? FARM_BATCH : CIVIC_KITS.includes(bp.id) ? CIVIC_BATCH : WRECK_BATCH, structure: isBig(bp) ? BIG_FLOOR : undefined },
  );
}

// ===== the Bank and the Mayor's Report (Core's mayor.ts counts the banks a kit built) =====
interface BankReport {
  player: string;
  banks?: number;
  text: string;
}
const bankReports = new Map<string, BankReport>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:mayor_report_state") return;
    const m = JSON.parse(e.message) as BankReport;
    bankReports.set(m.player, m);
  },
  { namespaces: ["furn"] },
);
async function bankReportOf(test: Test, player: SimulatedPlayer): Promise<BankReport> {
  bankReports.delete(player.name);
  system.sendScriptEvent("furn:mayor_report", player.name);
  await test.idle(2);
  const report = bankReports.get(player.name);
  expect(report !== undefined, `Core didn't answer furn:mayor_report for ${player.name}`);
  return report!;
}

gametest(
  "cooper-city",
  "bank_shows_in_the_mayors_report",
  async (test) => {
    // Other tests may have left banks on the record: count from what the report says before.
    // High above the spot, flying: never in the builders' way.
    const mayor = test.spawnSimulatedPlayer({ x: 0, y: 12, z: 0 }, "bank_mayor", GameMode.Creative);
    mayor.fly();
    const before = await bankReportOf(test, mayor);
    const { site } = await buildAt(test, BLUEPRINTS.bank, "west");
    const after = await bankReportOf(test, mayor);
    tapBall(test, site.kit);
    await test.idle(10);
    tapBall(test, site.kit);
    const { event } = await waitRemoved(test, site, 1500);
    await test.idle(5);
    const down = await bankReportOf(test, mayor);
    const b0 = before.banks ?? 0, b1 = after.banks ?? 0, b2 = down.banks ?? 0;
    const line = after.text.split("\n").find((l) => l.startsWith("Cooper City has")) ?? "(no bank line)";
    note(test, "cooper-city:bank_shows_in_the_mayors_report", `banks in the report: ${b0} before, ${b1} with the Bank built, ${b2} after the Wrecking Ball; the report says "${line}"`);
    cleanUpWreck(test, site, []);
    expect(b1 === b0 + 1, `the report counted ${b1} banks with one more built (was ${b0})`);
    expect(/Cooper City has (a|\d+) banks?\. Your coins are safe!/.test(after.text), `the report doesn't mention the bank: ${after.text}`);
    expect(event !== undefined && b2 === b0, `after the Bank came down the report counted ${b2} banks, not ${b0}`);
    if (b0 === 0) expect(!/Your coins are safe/.test(before.text) && !/Your coins are safe/.test(down.text), "a town without a bank shouldn't have the bank line");
  },
  // Its own batch: the count is the whole world's, so no other test may build a bank meanwhile.
  { maxTicks: 2400, batch: `${CIVIC_BATCH}-report` },
);

// ===== a kit never builds into another building (2026-12-28: two houses tapped one after the other ran into each other) =====
/** Its own batch: each test raises two houses on the big floor (8 at most, under Core's 12 builds). */
const OVERLAP_BATCH = `${BATCH}-overlap`;
/** The map's columns (world x,z) of some cells of a site, sorted: what the red tiles should be. */
const columnsOf = (test: Test, site: Site, cells: [number, number][]): string[] =>
  [...new Set(cells.map(([c, r]) => test.worldBlockLocation(cellPos(site, c, r, 0))).map((w) => `${w.x},${w.z}`))].sort();
const redOf = (map: PreviewState): string[] => (map.redAt ?? []).map(([x, z]) => `${x},${z}`).sort();

for (const facing of FACINGS)
  gametest(
    "cooper-city",
    `kit_never_builds_into_a_rising_house_${facing}`,
    async (test) => {
      const bp = BLUEPRINTS.house;
      // House A, and in front of it house B one row into A (B's back row on A's front row: its roof eave and gable
      // where A's front wall and roof go, and its back room where A's porch lanterns hang), or just touching A's
      // lanterns. The player stands in front of both, between B's lanterns.
      // Rows in A's blueprint (W rows of walls, then the porch lanterns' row W): A 0..W, B overlapping W-1..2W-1,
      // B touching W+1..2W+1 (its lanterns on 2W+1), the player on row 2W+1 (24 rows, the big floor).
      const R = bp.layers[0].length;
      const W = bp.kit[1] + 1;
      const a: Site = { bp, facing, kit: { x: 0, y: FLOOR_Y + 1, z: 0 }, cols: bp.layers[0][0].length, rows: R, layers: bp.layers.length };
      const corners = [cellPos(a, 0, 0, 0), cellPos(a, a.cols - 1, 2 * W + 1, 0)];
      const fit = (v: number[]): number => -Math.min(...v) + Math.floor((BIG_FLOOR_SIDE - (Math.max(...v) - Math.min(...v) + 1)) / 2);
      a.kit = { x: fit(corners.map((p) => p.x)), y: a.kit.y, z: fit(corners.map((p) => p.z)) };
      const kitCol = bp.kit[0];
      const into: Site = { ...a, kit: cellPos(a, kitCol, bp.kit[1] + W - 1, 1) };
      const touching: Site = { ...a, kit: cellPos(a, kitCol, bp.kit[1] + W + 1, 1) };
      const stand = cellPos(a, kitCol, 2 * W + 1, 1);
      const player = test.spawnSimulatedPlayer({ x: stand.x, y: stand.y, z: stand.z }, `overlap_${facing}`, GameMode.Survival);
      await test.idle(10);
      player.setItem(new ItemStack("furn:kit_house", 1), 0, true);
      const floorOf = (s: Site): Vector3 => ({ x: s.kit.x, y: FLOOR_Y, z: s.kit.z });
      lookAtTop(player, floorOf(into));
      await test.idle(MAP_TICKS);
      const free = await previewOf(test, player);

      // A starts rising (no kit block: the script event), and the player taps B straight away, before A's blocks are there.
      const wa = test.worldBlockLocation(a.kit);
      built.delete(keyOf(wa));
      built.delete(keyOf(test.worldBlockLocation(into.kit)));
      system.sendScriptEvent("furn:build_kit", `house ${wa.x} ${wa.y} ${wa.z} ${facing}`);
      await test.idle(1);
      player.useItemInSlotOnBlock(0, floorOf(into), Direction.Up);
      await test.idle(MAP_TICKS);
      const red = await previewOf(test, player);
      const keptKit = heldId(player);
      const wantRed = columnsOf(test, a, [...Array.from({ length: a.cols }, (_, c): [number, number] => [c, W - 1]), [kitCol - 1, W], [kitCol + 1, W]]);

      // Just touching (B's back wall against A's porch lanterns), tapped while A is still rising: built.
      lookAtTop(player, floorOf(touching));
      await test.idle(MAP_TICKS);
      const next = await previewOf(test, player);
      built.delete(keyOf(test.worldBlockLocation(touching.kit)));
      // A free spot opens the House Kit's form first (a refused tap opens none): answered ahead, the plain house.
      system.sendScriptEvent("furn:house_answer", `${player.name} build`);
      await test.idle(2);
      player.useItemInSlotOnBlock(0, floorOf(touching), Direction.Up);
      const doneA = await waitBuilt(test, a, 600);
      const doneB = await waitBuilt(test, touching, 600);
      const intoBuilt = built.has(keyOf(test.worldBlockLocation(into.kit)));
      const wrongA = compare(test, a).wrong;
      const wrongB = compare(test, touching).wrong;
      note(
        test,
        `cooper-city:kit_never_builds_into_a_rising_house_${facing}`,
        `before A: map ${String(free.problem)}; tap 1 tick after A started, one row into A: ${intoBuilt ? "BUILT" : "refused"}, kit ${keptKit === "furn:kit_house" ? "kept" : "used up"}, map ${String(red.problem)} with ${String(red.red)} red tiles (want the ${wantRed.length} of A's front row and lanterns); touching A: map ${String(next.problem)} with ${String(next.red)} red, built ${doneB.event ? "yes" : "NO"}; A ${wrongA.length} wrong, B ${wrongB.length} wrong`,
      );
      cleanUp(test, a);
      cleanUp(test, touching);
      cleanUp(test, into);
      expect(free.problem === "none", `before A the spot should be free, says ${String(free.problem)}`);
      expect(!intoBuilt, "a house tapped one row into a rising house was built into it");
      expect(keptKit === "furn:kit_house", `a refused tap used the kit up (holding ${keptKit})`);
      expect(red.problem === "blocked" && redOf(red).join(" ") === wantRed.join(" "), `the map should be red on A's front row and porch lanterns (${wantRed.join(" ")}), is ${String(red.problem)}: ${redOf(red).join(" ")}`);
      expect(next.problem === "none" && next.red === 0, `a house just touching A should be free, says ${String(next.problem)} with ${String(next.red)} red`);
      expect(doneA.event !== undefined && doneB.event !== undefined, `both houses should be finished (A ${doneA.event ? "yes" : "no"}, B ${doneB.event ? "yes" : "no"})`);
      expect(wrongA.length === 0 && wrongB.length === 0, `A: ${wrongA.slice(0, 4).join("; ")} | B: ${wrongB.slice(0, 4).join("; ")}`);
    },
    { maxTicks: 1500, batch: OVERLAP_BATCH, structure: BIG_FLOOR },
  );

for (const facing of FACINGS)
  gametest(
    "cooper-city",
    `kit_refuses_a_wall_where_the_gable_goes_${facing}`,
    async (test) => {
      const bp = BLUEPRINTS.house;
      const site = siteFor(bp, facing);
      // A player's brick wall where the house's left gable goes: column 0, rows 2 to 5, layers 5 and 6 (roof height only).
      const wall: Vector3[] = [];
      for (let row = 2; row <= 5; row++) for (const layer of [5, 6]) wall.push(cellPos(site, 0, row, layer));
      for (const at of wall) test.setBlockType("minecraft:brick_block", at);
      const [dx, dz] = TURN[facing](0, 2);
      const { player, floor } = await kitHolder(test, site, { x: dx, z: dz }, `gable_${facing}`, GameMode.Survival);
      const map = await previewOf(test, player);
      const before = snapshot(test, site);
      built.delete(keyOf(test.worldBlockLocation(site.kit)));
      player.useItemInSlotOnBlock(0, floor, Direction.Up);
      await test.idle(60);
      const same = snapshot(test, site) === before && !built.has(keyOf(test.worldBlockLocation(site.kit)));
      const kept = heldId(player);
      const wantRed = columnsOf(test, site, [2, 3, 4, 5].map((r): [number, number] => [0, r]));
      note(test, `cooper-city:kit_refuses_a_wall_where_the_gable_goes_${facing}`, `map faces ${String(map.facing)}, ${String(map.problem)} with ${String(map.red)} red tiles; tap: ${same ? "nothing built" : "BUILT / CHANGED"}, holding ${kept}`);
      for (const at of wall) test.setBlockType("minecraft:air", at);
      expect(map.facing === facing, `the map should face ${facing}, faces ${String(map.facing)}`);
      expect(map.problem === "blocked" && redOf(map).join(" ") === wantRed.join(" "), `the map should be red on the wall's 4 columns (${wantRed.join(" ")}), is ${String(map.problem)}: ${redOf(map).join(" ")}`);
      expect(same, "a house was built into a player's wall at roof height");
      expect(kept === "furn:kit_house", `a refused tap used the kit up (holding ${kept})`);
    },
    { maxTicks: 600, batch: OVERLAP_BATCH, structure: BIG_FLOOR },
  );

// ===== the biggest building a kit may build (Core's MAX_SIZE, 24 x 24 x 12 since 2027-01-01) =====
/** Its own batch: the test hall fills the big floor, and the longest tick it measures should be its own. */
const BIGGEST_BATCH = `${BATCH}-biggest`;

/** Runs `work` and measures the server's ticks meanwhile: the longest one in ms (every script of every pack, the
 *  builder, the map, the game itself), and how many ticks went by. */
async function timed<T>(work: () => Promise<T>): Promise<{ result: T; longest: number; ticks: number }> {
  let last = Date.now();
  let longest = 0;
  let ticks = 0;
  const id = system.runInterval(() => {
    const now = Date.now();
    longest = Math.max(longest, now - last);
    last = now;
    ticks++;
  }, 1);
  try {
    return { result: await work(), longest, ticks };
  } finally {
    system.clearRun(id);
  }
}

gametest(
  "cooper-city",
  "kit_biggest_building_allowed",
  async (test) => {
    const bp = SELFTEST_BIG;
    const site = siteFor(bp, "south");
    expect(site.cols === MAX_SIZE.cols && site.rows === MAX_SIZE.rows && site.layers === MAX_SIZE.layers, `the test hall is ${site.cols} x ${site.rows} x ${site.layers}, not the biggest size allowed`);
    // 0. The baseline: the longest tick of the server while nothing of this test happens.
    const idle = await timed(() => test.idle(60));
    // 1. It rises: the room check of all 24 x 24 x 12 cells, then the layers.
    const up = await timed(async () => {
      const w = test.worldBlockLocation(site.kit);
      built.delete(keyOf(w));
      removed.delete(keyOf(w));
      system.sendScriptEvent("furn:build_kit", `${bp.id} ${w.x} ${w.y} ${w.z} south`);
      return waitBuilt(test, site, 1500);
    });
    expect(up.result.event !== undefined, `the ${bp.name} wasn't finished ${up.result.ticks} ticks after the tap`);
    const { wrong, blocks } = compare(test, site);
    // 2. The Wrecking Ball's red map of it: every column and every outer side, as many particles as a kit's map.
    const player = test.spawnSimulatedPlayer({ x: site.kit.x - 6, y: site.kit.y, z: site.kit.z - 3 }, "biggest", GameMode.Creative);
    await test.idle(10);
    player.setItem(new ItemStack(BALL, 1), 0, true);
    const wall = cellPos(site, 5, Math.floor(site.rows / 2), 1);
    player.lookAtLocation({ x: wall.x + 0.5, y: wall.y + 0.5, z: wall.z + 0.5 }, LookDuration.Continuous);
    const map = await timed(async () => {
      await test.idle(MAP_TICKS + 30);
      return wreckerOf(test, player.name);
    });
    player.setItem(new ItemStack("minecraft:air", 1), 0, true);
    player.remove();
    // 3. It comes down again.
    const down = await timed(async () => {
      tapBall(test, wall);
      await test.idle(10);
      tapBall(test, wall);
      return waitRemoved(test, site, 1500);
    });
    const left = leftOf(test, site);
    const want = site.cols * site.rows + 2 * (site.cols + site.rows);
    note(
      test,
      "cooper-city:kit_biggest_building_allowed",
      `longest tick with nothing to do ${idle.longest} ms; ${site.cols} x ${site.rows} x ${site.layers} hall of ${blocks} blocks: up in ${up.result.ticks} ticks (longest tick ${up.longest} ms), ${wrong.length} wrong; Wrecking Ball map ${map.result.particles} particles (longest tick ${map.longest} ms over ${map.ticks} ticks); down in ${down.result.ticks} ticks (longest tick ${down.longest} ms), ${left.cells} cells clean (${left.wrong.length} wrong)`,
    );
    cleanUpWreck(test, site, []);
    expect(wrong.length === 0, `${wrong.length} cells of the hall are wrong: ${wrong.slice(0, 6).join("; ")}`);
    expect(map.result.sees === "building" && map.result.blueprint === bp.id, `the Wrecking Ball should see the hall, sees ${JSON.stringify(map.result)}`);
    expect(map.result.particles === want, `the red map of the biggest building should be ${want} particles (under Core's cap), is ${map.result.particles}`);
    expect(down.result.event !== undefined && left.wrong.length === 0, `the hall wasn't taken down cleanly: ${left.wrong.slice(0, 6).join("; ")}`);
  },
  { maxTicks: 3600, batch: BIGGEST_BATCH, structure: BIG_FLOOR },
);

// ===== a build always finishes: after a script reload, with another build started meanwhile, with a cell that fails =====
/** Their own batch: `furn:kit_jobs forget` drops every build from Core's memory, also those of other tests. */
const RESUME_BATCH = `${BATCH}-resume`;
/** The test hut with its kit at `kit` (relative), facing south. */
const hutAt = (kit: Vector3): Site => ({ ...siteFor(SELFTEST, "south"), kit });
function buildHutAt(test: Test, site: Site): void {
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `selftest ${w.x} ${w.y} ${w.z} south`);
}

gametest(
  "cooper-city",
  "kit_build_finishes_after_a_reload",
  async (test) => {
    // A house is rising when the script reloads (what /reload or leaving the world does to Core's memory). It must carry on by itself.
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    placeKit(test, site);
    await test.idle(2);
    tapKit(test, site);
    // Wait for the walls (layer 2) to be going up, then reload.
    const walls = (): number => {
      let n = 0;
      eachCell(site, (ch, at, cell) => {
        if (cell[2] === 2 && ch !== " " && ch !== "." && !test.getBlock(at).isAir) n++;
      });
      return n;
    };
    let waited = 0;
    while (walls() === 0 && waited < 600) {
      await test.idle(1);
      waited++;
    }
    const before = walls();
    system.sendScriptEvent("furn:kit_jobs", "forget");
    const { event, ticks } = await waitBuilt(test, site, 1500);
    await test.idle(5);
    const { wrong, blocks } = event ? compare(test, site) : { wrong: ["not built"], blocks: 0 };
    note(test, "cooper-city:kit_build_finishes_after_a_reload", `reloaded ${waited} ticks after the tap with ${before} wall blocks up; ${event ? `finished ${ticks} ticks later, ${blocks} blocks, ${wrong.length} wrong` : `NOT finished after ${ticks} ticks`}`);
    cleanUp(test, site);
    expect(before > 0, "the walls never started going up: the reload came too early to show anything");
    expect(event !== undefined, `the house that was rising when the script reloaded wasn't finished ${ticks} ticks later`);
    expect(wrong.length === 0, `the house finished after the reload has ${wrong.length} wrong blocks: ${wrong.slice(0, 5).join("; ")}`);
  },
  { maxTicks: 2400, batch: RESUME_BATCH },
);

gametest(
  "cooper-city",
  "kit_reload_keeps_a_build_when_another_starts",
  async (test) => {
    // Right after a reload, before Core has looked at its saved builds, a second build starts. It must not wipe the first.
    const first = hutAt({ x: 2, y: FLOOR_Y + 1, z: 2 });
    const second = hutAt({ x: 9, y: FLOOR_Y + 1, z: 9 });
    buildHutAt(test, first);
    system.sendScriptEvent("furn:kit_jobs", "forget");
    buildHutAt(test, second);
    const a = await waitBuilt(test, first, 400);
    const b = await waitBuilt(test, second, 100);
    note(test, "cooper-city:kit_reload_keeps_a_build_when_another_starts", `hut rising at the reload: ${a.event ? `finished after ${a.ticks} ticks` : "NOT finished"}; hut started right after it: ${b.event ? "finished" : "NOT finished"}`);
    cleanUp(test, first);
    cleanUp(test, second);
    expect(a.event !== undefined, "the hut that was rising at the reload was forgotten when the next build started");
    expect(b.event !== undefined, "control: the hut started after the reload should be finished too");
  },
  { maxTicks: 700, batch: RESUME_BATCH },
);

gametest(
  "cooper-city",
  "kit_leaves_out_a_cell_that_fails",
  async (test) => {
    // Placing one floor block of the hut throws every time: the hut is finished without it.
    const site = hutAt({ x: 6, y: FLOOR_Y + 1, z: 6 });
    const bad = cellPos(site, 0, 0, 0);
    const w = test.worldBlockLocation(bad);
    system.sendScriptEvent("furn:kit_jobs", `fail ${w.x} ${w.y} ${w.z}`);
    buildHutAt(test, site);
    const { event, ticks } = await waitBuilt(test, site, 600);
    system.sendScriptEvent("furn:kit_jobs", "fail off");
    const badId = test.getBlock(bad).typeId;
    const floor = [0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => test.getBlock(cellPos(site, c, r, 0)).typeId));
    const bricks = floor.filter((id) => id === "minecraft:stone_bricks").length;
    note(test, "cooper-city:kit_leaves_out_a_cell_that_fails", `one floor cell fails every time: hut ${event ? `finished after ${ticks} ticks` : `NOT finished after ${ticks} ticks`}, ${bricks}/9 floor blocks placed, the failing cell is ${badId}`);
    cleanUp(test, site);
    expect(event !== undefined, `with one cell that can't be placed the hut wasn't finished after ${ticks} ticks`);
    expect(bricks === 8 && badId !== "minecraft:stone_bricks", `the other 8 floor blocks should be placed and the failing one left out: ${bricks} placed, the failing cell is ${badId}`);
  },
  { maxTicks: 800, batch: RESUME_BATCH },
);
