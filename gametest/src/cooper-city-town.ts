// Cooper City Town: build kits. A player holding a kit (furn:kit_<building>) sees its layout on the ground and taps
// to build there (Core's src/kitplacer.ts); a kit block of the old kind is tapped. Either way Core's script
// (src/buildkits.ts) raises the building from its blueprint (Core's src/blueprints/, which the runner copies in as blueprints.js).
// The tests work out where every block should be with their own turning tables (TURN, DIR_AFTER), not Core's maths.
import { BlockPermutation, Direction, GameMode, ItemStack, system, Vector3 } from "@minecraft/server";
import { LookDuration, type SimulatedPlayer, type Test } from "@minecraft/server-gametest";
import { BLUEPRINTS, SELFTEST, layoutOf, type Blueprint, type Cardinal, type Entry } from "./blueprints.js";
import { BIG_FLOOR, BIG_FLOOR_SIDE, expect, gametest, note } from "./harness.js";

/** Kit builds run apart from the other tests (they place hundreds of blocks), and at most 8 buildings at a time: Core
 *  remembers 12 builds at once and tells the next player the builders are busy. */
const BATCH = "cooper-city-kits";
const batchOf = (bp: Blueprint): string => `${BATCH}-${Object.keys(BLUEPRINTS).indexOf(bp.id) < 2 ? "a" : "b"}`;
const FACINGS: Cardinal[] = ["south", "west", "north", "east"];
/** The test area: 13 x 13, its stone floor at relative y = 1. A kit stands on it (y = 2); the ground layer replaces the floor.
 *  A building wider or deeper than that (the Farm) gets the big floor, 17 x 17. */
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

// ===== the "building finished" script event Core sends =====
interface Built {
  blueprint: string;
  kit: Vector3;
  facing: string;
  job: string;
  worker: Vector3;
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

/** Puts the area back: air where the building and its foundation were, the stone floor at its level. */
function cleanUp(test: Test, site: Site): void {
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
  if (cells.length !== site.cols * site.rows) wrong.push(`the map has ${cells.length} tiles for ${site.cols} x ${site.rows} columns`);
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
      : c.kind === "path" ? ids[0] === "minecraft:grass_path"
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
    // Grass under a hay bale or a barrel may turn to dirt, as it does in any world.
    const ok = b.typeId === entry.id || (entry.id === "minecraft:grass_block" && b.typeId === "minecraft:dirt");
    if (!ok) {
      wrong.push(`${where} '${ch}' should be ${entry.id}, is ${b.typeId}`);
      return;
    }
    if (entry.part) return; // filled by its multi-block anchor: its states are the anchor's business
    for (const [name, value] of Object.entries(entry.states ?? {})) {
      const want = name === "minecraft:cardinal_direction" ? DIR_AFTER[site.facing][value as Cardinal] : value;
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
    { at: [5, 7, 1], id: "furn:front_door_red", dir: "south" }, // where the kit stood
    { at: [5, 7, 2], id: "furn:front_door_red", cell: true },
    { at: [0, 0, 1], id: "furn:brick_masonry" },
    { at: [1, 2, 1], id: "furn:double_bed_blue", dir: "south" },
    { at: [2, 1, 1], id: "furn:double_bed_blue", cell: true },
    { at: [9, 1, 2], id: "furn:fridge_steel", cell: true },
    { at: [4, 4, 1], id: "furn:medium_stand_tv", dir: "west" },
    { at: [4, 5, 1], id: "furn:medium_stand_tv", cell: true },
    { at: [5, 1, 2], id: "furn:fireplace_brick", cell: true },
    { at: [5, 1, 6], id: "furn:chimney_brick", cell: true },
    { at: [3, 7, 2], id: "furn:wide_window_vinyl", cell: true },
    { at: [0, 0, 4], id: "furn:brick_roof", dir: "north" },
    { at: [10, 7, 4], id: "furn:brick_roof", dir: "south" },
    { at: [5, 3, 6], id: "furn:chandelier_brass" },
  ],
  coffee_shop: [
    { at: [4, 7, 1], id: "furn:front_door_black", dir: "south" },
    { at: [4, 7, 2], id: "furn:front_door_black", cell: true },
    { at: [2, 7, 2], id: "furn:picture_window_metal", cell: true },
    { at: [0, 5, 2], id: "furn:tall_window_metal", cell: true },
    { at: [2, 3, 2], id: "furn:coffee_machine_steel", dir: "south" },
    { at: [3, 3, 1], id: "furn:kitchen_cabinet_charcoal_bamboo", dir: "north" },
    { at: [1, 5, 1], id: "furn:dining_chair_walnut", dir: "east" },
    { at: [4, 8, 3], id: "furn:brick_roof", dir: "south" }, // the awning
    { at: [0, 0, 4], id: "furn:white_roof_block" },
  ],
  grocery_store: [
    { at: [5, 7, 1], id: "furn:front_door_sage", dir: "south" },
    { at: [6, 1, 2], id: "furn:fridge_white", cell: true },
    { at: [7, 1, 2], id: "furn:fridge_white", cell: true },
    { at: [9, 7, 2], id: "furn:picture_window_vinyl", cell: true },
    { at: [7, 5, 1], id: "furn:kitchen_cabinet_oak_white", dir: "east" },
    { at: [7, 5, 2], id: "furn:tablet", dir: "west" },
    { at: [3, 1, 1], id: "minecraft:melon_block" },
    { at: [1, 1, 2], id: "minecraft:barrel" },
    { at: [5, 8, 3], id: "furn:white_roof", dir: "south" },
  ],
  farm: [
    { at: [8, 14, 1], id: "minecraft:fence_gate", dir: "south" },
    { at: [0, 0, 1], id: "minecraft:oak_fence" },
    { at: [4, 11, 0], id: "minecraft:water" },
    { at: [1, 9, 0], id: "minecraft:farmland" },
    { at: [1, 9, 1], id: "minecraft:wheat" },
    { at: [15, 13, 1], id: "minecraft:beetroot" },
    { at: [8, 11, 0], id: "minecraft:grass_path" },
    // the barn
    { at: [10, 2, 2], id: "furn:window_wood", dir: "west" },
    { at: [10, 2, 4], id: "furn:stone_roof", dir: "west" },
    { at: [14, 3, 4], id: "furn:stone_roof", dir: "east" },
    { at: [12, 2, 5], id: "furn:stone_roof_block" },
    // the farmhouse
    { at: [4, 7, 1], id: "furn:front_door_red", dir: "south" },
    { at: [4, 7, 2], id: "furn:front_door_red", cell: true },
    { at: [1, 2, 1], id: "furn:white_masonry" },
    { at: [3, 7, 2], id: "furn:wide_window_wood", cell: true },
    { at: [6, 7, 2], id: "furn:wide_window_wood", cell: true },
    { at: [4, 1, 2], id: "furn:window_wood", dir: "north" },
    { at: [2, 3, 1], id: "furn:single_bed_red", dir: "south" },
    { at: [2, 2, 1], id: "furn:single_bed_red", cell: true },
    { at: [6, 2, 2], id: "furn:wood_stove", cell: true },
    { at: [6, 2, 6], id: "furn:chimney_pipe", dir: "south" },
    { at: [5, 2, 1], id: "minecraft:chest", dir: "south" },
    { at: [6, 4, 1], id: "furn:dining_table_oak" },
    { at: [5, 4, 1], id: "furn:dining_chair_oak", dir: "east" },
    { at: [3, 4, 0], id: "furn:rug_floor_green" },
    { at: [1, 3, 4], id: "furn:stone_roof", dir: "west" },
    { at: [4, 4, 6], id: "furn:stone_roof_block" },
    { at: [4, 4, 5], id: "minecraft:lantern" },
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
          // Placed like a player would: the two couches joined into one sofa, the four rug floor blocks into one rug.
          const joins = [4, 5].map((row) => numberOf(test, cellPos(site, 1, row, 1), "furn:join_left") + numberOf(test, cellPos(site, 1, row, 1), "furn:join_right"));
          if (joins.join() !== "1,1") wrong.push(`the two couches didn't join (joined sides: ${joins.join()})`);
          for (const [c, r] of [[2, 4], [3, 4], [2, 5], [3, 5]]) {
            const sides = ["furn:rug_n", "furn:rug_e", "furn:rug_s", "furn:rug_w"].reduce((n, s) => n + numberOf(test, cellPos(site, c, r, 0), s), 0);
            if (sides !== 2) wrong.push(`rug floor [${c},${r}] joined on ${sides} sides, not 2`);
          }
        }
        // the hook for the townspeople: the job and where the worker stands
        const spot = test.worldBlockLocation(cellPos(site, ...bp.worker.spot));
        if (event!.blueprint !== bp.id || event!.facing !== facing || event!.job !== bp.worker.job) wrong.push(`the built event says ${event!.blueprint} / ${event!.facing} / ${event!.job}`);
        if (keyOf(event!.worker) !== keyOf(spot)) wrong.push(`the worker spot is ${keyOf(event!.worker)}, should be ${keyOf(spot)}`);
        const standing = test.getBlock(cellPos(site, ...bp.worker.spot));
        if (!standing.isAir) wrong.push(`the worker spot is inside ${standing.typeId}`);

        note(test, `cooper-city:${name}`, `${blocks} blocks right in ${ticks} ticks after the tap (waiting its turn included)${wrong.length > 0 ? `; ${wrong.length} wrong` : ""}`);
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
    // One tile per column of the footprint and an outline bar per outer side: 11 x 8 + 2 x (11 + 8).
    const tiles = site.cols * site.rows;
    expect(map.cells === tiles && map.particles === tiles + 2 * (site.cols + site.rows), `the map should be ${tiles} tiles and ${tiles + 2 * (site.cols + site.rows)} particles, is ${String(map.cells)} and ${String(map.particles)}`);
    // The map follows the eyes: two blocks to the right, the map is there.
    lookAtTop(player, { x: floor.x + 1, y: floor.y, z: floor.z });
    await test.idle(MAP_TICKS);
    const moved = await previewOf(test, player);
    expect(moved.origin?.x === want.x + 1 && moved.origin?.z === want.z, `looking one block to the east should move the map one block east, it is at ${keyOf(moved.origin!)}`);
    lookAtTop(player, floor);
    await test.idle(MAP_TICKS);

    // A tap on the ground: no kit block, the house rises where the map was, and the kit is used up (survival).
    built.delete(keyOf(want));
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
  { maxTicks: 900, batch: BATCH },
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
  { maxTicks: 600, batch: BATCH },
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
  { maxTicks: 900, batch: BATCH },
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
  { maxTicks: 1500, batch: BATCH },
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
  { maxTicks: 1800, batch: BATCH },
);

gametest(
  "cooper-city",
  "kit_waits_for_a_player_in_the_way",
  async (test) => {
    const bp = BLUEPRINTS.house;
    const site = siteFor(bp, "south");
    placeKit(test, site);
    // Standing where the front wall goes.
    const wall = cellPos(site, 2, 7, 1);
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
  { maxTicks: 1500, batch: BATCH },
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
