// Cooper City walking: the way-finding of Core's src/pathfind.ts (the compiled build/pathfind.js, so `npm run build`
// first) on little maps, without the game: round walls, up one step, down three blocks, never through a corner or
// a gap one block high. And that the townsperson's entity JSON has the component group and events walking.ts uses.
// The in-game side (really walking there, doors, the leash) is in gametest/src/cooper-city-walking.ts.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const built = join(repoRoot, "Cooper-City-Core", "build", "pathfind.js");
const skip = existsSync(built) ? false : "Cooper-City-Core/build/pathfind.js is missing: run `npm run build` first";
const { findPath, findPathNow, simplify, clearLine, MAX_DROP, MAX_NODES } = skip ? {} : await import(pathToFileURL(built).href);

/**
 * A little world from rows of characters (row = z, column = x), moved to `at`. Each column of blocks is solid from
 * the bottom up to a height: `.` 0 (the floor, so you stand at y 1), `1`..`8` higher ground (stand at y + 1),
 * `#` a wall (9). `c` is floor with a ceiling right above the head room of one block (a gap 1 high), `C` floor
 * with a ceiling two blocks up (a room 2 high), ` ` nothing at all (a bottomless hole). Around the map: walls.
 * Returns free(x, y, z).
 */
function land(rows, at = { x: 0, y: 0, z: 0 }) {
  return (x, y, z) => {
    const ch = rows[z - at.z]?.[x - at.x];
    const h = y - at.y;
    if (ch === undefined) return false;
    if (ch === " ") return true;
    if (ch === "#") return false;
    if (ch === "c") return h === 1;
    if (ch === "C") return h === 1 || h === 2;
    return h > (ch === "." ? 0 : Number(ch));
  };
}
const cell = (x, y, z) => ({ x, y, z });
const show = (path) => path?.map((p) => `${p.x},${p.y},${p.z}`).join(" ");
const every = { simplify: false };

test("a straight line: every cell of it, or just its two ends", { skip }, () => {
  const free = land(["......"]);
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(5, 1, 0), free, every)), "0,1,0 1,1,0 2,1,0 3,1,0 4,1,0 5,1,0");
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(5, 1, 0), free)), "0,1,0 5,1,0");
  assert.equal(show(findPathNow(cell(2, 1, 0), cell(2, 1, 0), free)), "2,1,0", "already there");
});

test("round a wall, through its gap", { skip }, () => {
  const free = land([
    ".....",
    "####.",
    ".....",
  ]);
  const path = findPathNow(cell(0, 1, 0), cell(0, 1, 2), free, every);
  assert.ok(path, "no way found");
  assert.ok(path.some((p) => p.x === 4 && p.z === 1), `the way doesn't use the gap: ${show(path)}`);
  assert.deepEqual(path.at(-1), cell(0, 1, 2));
  for (const p of path) assert.ok(free(p.x, p.y, p.z) && free(p.x, p.y + 1, p.z) && !free(p.x, p.y - 1, p.z), `nobody can stand at ${show([p])}`);
  // Simplified: still through the gap, and every stretch is walkable in a straight line.
  const short = findPathNow(cell(0, 1, 0), cell(0, 1, 2), free);
  assert.ok(short.length < path.length && short.length >= 3, `simplified to ${show(short)}`);
  for (let i = 1; i < short.length; i++) assert.ok(clearLine(short[i - 1], short[i], free), `${show([short[i - 1], short[i]])} isn't a clear line`);
});

test("up one step, not two", { skip }, () => {
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(3, 2, 0), land(["..11"]), every)), "0,1,0 1,1,0 2,2,0 3,2,0");
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(3, 3, 0), land(["..12"]), every)), "0,1,0 1,1,0 2,2,0 3,3,0", "stairs");
  assert.equal(findPathNow(cell(0, 1, 0), cell(3, 3, 0), land(["..22"])), undefined, "a step of two blocks");
});

test("a step up needs room to jump, and is never taken diagonally", { skip }, () => {
  // The cell before the step has a ceiling two blocks up: standing room, but no room to jump.
  assert.equal(findPathNow(cell(0, 1, 0), cell(2, 2, 0), land([".C1"])), undefined);
  assert.ok(findPathNow(cell(0, 1, 0), cell(2, 2, 0), land(["..1"])));
  // The step is only diagonally next to the start: the way goes beside it first.
  const path = findPathNow(cell(0, 1, 0), cell(1, 2, 1), land(["..", ".1"]), every);
  assert.equal(path.length, 3, show(path));
});

test("down a drop of three blocks, not of four", { skip }, () => {
  assert.equal(MAX_DROP, 3);
  assert.equal(show(findPathNow(cell(0, 4, 0), cell(2, 1, 0), land(["33.."]), every)), "0,4,0 1,4,0 2,1,0");
  assert.equal(findPathNow(cell(0, 5, 0), cell(2, 1, 0), land(["44.."])), undefined, "a drop of four");
  assert.ok(findPathNow(cell(0, 5, 0), cell(2, 1, 0), land(["44.."]), { maxDrop: 4 }), "unless told that four is fine");
  assert.equal(findPathNow(cell(0, 1, 0), cell(2, 1, 0), land([". ."])), undefined, "over a hole");
});

test("no cutting corners", { skip }, () => {
  // Walls on both sides of the diagonal: no way at all.
  assert.equal(findPathNow(cell(0, 1, 0), cell(1, 1, 1), land([".#", "#."])), undefined);
  // A wall on one side: round the other side, three cells instead of the diagonal's two.
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(1, 1, 1), land([".#", ".."]), every)), "0,1,0 0,1,1 1,1,1");
  // ...also when only the head would hit it (a block at head height beside the diagonal).
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(1, 1, 1), land([".c", ".."]), every)), "0,1,0 0,1,1 1,1,1");
  // Open on both sides: the diagonal.
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(1, 1, 1), land(["..", ".."]), every)), "0,1,0 1,1,1");
  // A straight line never clips a corner either: the simplified way keeps the corner point.
  const free = land(["..#", "..."]);
  assert.equal(clearLine(cell(1, 1, 0), cell(2, 1, 1), free), false);
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(2, 1, 1), free)), "0,1,0 1,1,1 2,1,1");
});

test("a gap one block high is a wall, a room two blocks high is fine", { skip }, () => {
  assert.equal(findPathNow(cell(0, 1, 0), cell(4, 1, 0), land(["..c.."])), undefined);
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(4, 1, 0), land(["..C.."]))), "0,1,0 4,1,0");
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(4, 1, 0), land(["CCCCC"]))), "0,1,0 4,1,0");
});

test("water and fences are in the way but no floor (PathOptions.floor)", { skip }, () => {
  // A channel of water across the middle column, level with the floor, with one bridge at z = 2.
  const ground = land([".....", ".....", "....."]);
  const water = (x, y, z) => x === 2 && y === 0 && z < 2;
  const floor = (x, y, z) => !ground(x, y, z) && !water(x, y, z);
  // Without `floor` everything that isn't free is a floor: straight over the water.
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(4, 1, 0), ground)), "0,1,0 4,1,0");
  const round = findPathNow(cell(0, 1, 0), cell(4, 1, 0), ground, { floor, simplify: false });
  assert.ok(round, "no way round the water");
  assert.ok(round.every((p) => !water(p.x, p.y - 1, p.z)), `the way goes over the water: ${show(round)}`);
  assert.ok(round.some((p) => p.x === 2 && p.z === 2), `the way doesn't use the bridge: ${show(round)}`);
  // Simplified: still by the bridge (a straight run is only left out when all of it has a floor).
  const short = findPathNow(cell(0, 1, 0), cell(4, 1, 0), ground, { floor });
  assert.ok(short.length >= 3 && short.some((p) => p.z === 2), `simplified to ${show(short)}`);
  assert.ok(!clearLine(cell(0, 1, 0), cell(4, 1, 0), ground, floor), "a straight line over the water counts as clear");
  assert.equal(findPathNow(cell(0, 1, 0), cell(4, 1, 0), land(["....."]), { floor: (x, y, z) => y === 0 && x !== 2 }), undefined, "no bridge: no way");
  // A fence: a block in the way at feet height that nobody can stand on. Without `floor` the way hops over it.
  const fence = (x, y, z) => x === 2 && y === 1;
  const yard = (x, y, z) => land(["....."])(x, y, z) && !fence(x, y, z);
  assert.equal(show(findPathNow(cell(0, 1, 0), cell(4, 1, 0), yard, every)), "0,1,0 1,1,0 2,2,0 3,1,0 4,1,0");
  assert.equal(findPathNow(cell(0, 1, 0), cell(4, 1, 0), yard, { floor: (x, y, z) => !yard(x, y, z) && !fence(x, y, z) }), undefined, "over the fence");
  // A drop never ends on something that is no floor.
  const ledge = land(["22.."]);
  assert.equal(findPathNow(cell(0, 3, 0), cell(3, 1, 0), ledge, { floor: (x, y, z) => !ledge(x, y, z) && !(x === 2 && y === 0) }), undefined, "dropped onto water");
});

test("no way: undefined, also when the search runs out of cells", { skip }, () => {
  const sealed = land([
    ".....",
    ".###.",
    ".#.#.",
    ".###.",
    ".....",
  ]);
  assert.equal(findPathNow(cell(0, 1, 0), cell(2, 1, 2), sealed), undefined, "into a sealed room");
  assert.equal(findPathNow(cell(2, 1, 2), cell(0, 1, 0), sealed), undefined, "out of a sealed room");
  assert.equal(findPathNow(cell(0, 1, 0), cell(2, 1, 0), land([".#."])), undefined);
  const field = Array.from({ length: 40 }, () => ".".repeat(40));
  assert.ok(findPathNow(cell(0, 1, 0), cell(39, 1, 39), land(field)));
  assert.equal(findPathNow(cell(0, 1, 0), cell(39, 1, 39), land(field), { maxNodes: 10 }), undefined, "more cells than allowed");
  assert.ok(MAX_NODES >= 5000, "a walk across town needs a few thousand cells");
});

test("the target can be the floor block under the feet", { skip }, () => {
  const free = land(["...."]);
  assert.deepEqual(findPathNow(cell(0, 1, 0), cell(3, 0, 0), free).at(-1), cell(3, 1, 0));
  assert.deepEqual(findPathNow(cell(0, 1, 0), cell(3, 2, 0), free).at(-1), cell(3, 1, 0));
  assert.equal(findPathNow(cell(0, 1, 0), cell(3, 3, 0), free), undefined, "two blocks above the ground is not there");
});

test("simplify drops the points of a straight run and keeps corners and steps", { skip }, () => {
  const flat = land(["....", "....", "...."]);
  const line = [cell(0, 1, 0), cell(1, 1, 0), cell(2, 1, 0), cell(3, 1, 0)];
  assert.equal(show(simplify(line, flat)), "0,1,0 3,1,0");
  assert.equal(show(simplify([cell(0, 1, 0), cell(1, 1, 1), cell(2, 1, 2)], flat)), "0,1,0 2,1,2", "a diagonal run");
  assert.equal(show(simplify([cell(0, 1, 0), cell(1, 1, 0)], flat)), "0,1,0 1,1,0", "two points stay");
  // Round a block: the corner stays.
  const post = land(["...", ".#.", "..."]);
  const round = [cell(0, 1, 1), cell(0, 1, 0), cell(1, 1, 0), cell(2, 1, 0), cell(2, 1, 1)];
  assert.equal(show(simplify(round, post)), show(round.filter((p) => !(p.x === 1 && p.z === 0))));
  // A step: the points on both sides of it stay, the flat runs before and after collapse.
  const step = land(["...111"]);
  const up = [0, 1, 2, 3, 4, 5].map((x) => cell(x, x < 3 ? 1 : 2, 0));
  assert.equal(show(simplify(up, step)), "0,1,0 2,1,0 3,2,0 5,2,0");
  // Not over a hole in the floor.
  assert.equal(clearLine(cell(0, 1, 0), cell(2, 1, 0), land([". ."])), false);
});

test("coordinates far from zero work the same (no wrapped keys)", { skip }, () => {
  const rows = [
    ".....",
    "####.",
    ".....",
  ];
  const near = findPathNow(cell(0, 1, 0), cell(0, 1, 2), land(rows), every);
  for (const at of [cell(30000, -60, -30000), cell(1020, 250, 1020), cell(-5, 0, -5)]) {
    const far = findPathNow(cell(at.x, at.y + 1, at.z), cell(at.x, at.y + 1, at.z + 2), land(rows, at), every);
    assert.equal(show(far), show(near.map((p) => cell(p.x + at.x, p.y + at.y, p.z + at.z))));
  }
  // A corridor longer than 1024 blocks with a wall beside it 1024 blocks in: with keys that wrap at 1024 (the
  // spike's packing) the far end would look like the start.
  const long = [".".repeat(1100)];
  const path = findPathNow(cell(10, 1, 0), cell(1090, 1, 0), land(long), every);
  assert.equal(path.length, 1081);
  assert.equal(new Set(path.map((p) => p.x)).size, 1081);
});

test("the search pauses every few cells, so it can be spread over ticks", { skip }, () => {
  const field = Array.from({ length: 30 }, (_, z) => (z === 15 ? "#".repeat(29) + "." : ".".repeat(30)));
  const count = (options) => {
    const search = findPath(cell(0, 1, 0), cell(0, 1, 29), land(field), options);
    let pauses = 0;
    for (;;) {
      const step = search.next();
      if (step.done) return { pauses, path: step.value };
      pauses++;
    }
  };
  const fine = count({ nodesPerStep: 10 });
  const coarse = count({});
  assert.ok(fine.path && coarse.path);
  assert.equal(show(fine.path), show(coarse.path), "the same way however it is spread");
  assert.ok(fine.pauses > coarse.pauses && fine.pauses >= 10, `${fine.pauses} pauses with 10 cells a step, ${coarse.pauses} with the default`);
});

// ===== the entity JSON and the script agree =====
const walking = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "walking.ts"), "utf8");
const pathfind = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "pathfind.ts"), "utf8");
const entity = JSON.parse(readFileSync(join(repoRoot, "Cooper-City-Life", "packs", "BP", "entities", "townsperson.json"), "utf8").replace(/^\uFEFF/, ""))["minecraft:entity"];
const constant = (name) => walking.match(new RegExp(`const ${name} = "([^"]+)"`))?.[1];

test("the townsperson has the walking group and the events walking.ts triggers", () => {
  const start = constant("START_EVENT"), stop = constant("STOP_EVENT");
  assert.ok(start && stop, "walking.ts has no START_EVENT / STOP_EVENT");
  const group = "furn:walking";
  // Removing a component group takes its components away for good, also the ones the entity has from the start
  // (measured: nobody wandered any more after a walk). So stopping puts the wandering back with groups of its own,
  // and starting takes those off again first.
  // A shop worker at work (daily.ts, tag furn_at_work) strolls only near its spot: furn:at_work, off while walking,
  // back on after it.
  const wander = ["furn:wandering", "furn:kid_wandering"];
  const atWork = "furn:at_work";
  assert.deepEqual(entity.events[start], { sequence: [{ remove: { component_groups: [...wander, atWork] } }, { add: { component_groups: [group] } }] });
  assert.deepEqual(entity.events[stop], {
    sequence: [
      { remove: { component_groups: [group, atWork] } },
      { add: { component_groups: [wander[0]] } },
      { filters: { test: "bool_property", domain: "furn:kid", value: true }, add: { component_groups: [wander[1]] } },
      { filters: { test: "has_tag", subject: "self", value: "furn_at_work" }, add: { component_groups: [atWork] } },
    ],
  });
  const g = entity.component_groups[group];
  assert.ok(g, `no component group ${group}`);
  const base = entity.components;
  // While walking: no home to be pulled back to, no strolling off, no turning to players.
  assert.ok(g["minecraft:home"].restriction_radius >= 1000);
  assert.ok(g["minecraft:behavior.random_stroll"].interval >= 100000, "strolls must (almost) never start while walking");
  assert.equal(g["minecraft:behavior.random_stroll"].priority, base["minecraft:behavior.random_stroll"].priority);
  assert.equal(g["minecraft:behavior.look_at_player"].probability, 0);
  assert.equal(g["minecraft:behavior.look_at_player"].priority, base["minecraft:behavior.look_at_player"].priority);
  assert.ok(g["minecraft:follow_range"].value >= 64);
  // Kids override the same two behaviours: the walking group must cover both, or a walking kid wanders off.
  for (const c of Object.keys(entity.component_groups["furn:kid"]).filter((k) => k.startsWith("minecraft:behavior."))) assert.ok(g[c], `furn:kid sets ${c}, furn:walking doesn't override it`);
  // After a walk everything the walking group replaced is as it was: grown-ups as in the base components, kids as in furn:kid.
  for (const c of Object.keys(g).filter((k) => k !== "minecraft:follow_range")) assert.deepEqual(entity.component_groups[wander[0]][c], base[c], `furn:wandering ${c} differs from the base components`);
  assert.deepEqual(Object.keys(entity.component_groups[wander[0]]).sort(), Object.keys(g).filter((k) => k !== "minecraft:follow_range").sort());
  const kidBehaviours = Object.fromEntries(Object.entries(entity.component_groups["furn:kid"]).filter(([k]) => k.startsWith("minecraft:behavior.")));
  assert.deepEqual(entity.component_groups[wander[1]], kidBehaviours, "furn:kid_wandering differs from furn:kid's behaviours");
  assert.ok(walking.includes(`"${entity.description.identifier}"`), "walking.ts doesn't know the townsperson has the group");
});

test("walkers go through fence gates and crops, and never stand on a fence, a wall or a gate", () => {
  const regex = (name) => {
    const source = new RegExp(`const ${name} = /(.+)/;`).exec(walking)?.[1];
    assert.ok(source, `walking.ts has no ${name}`);
    return new RegExp(source);
  };
  const through = regex("WALK_THROUGH"), noFooting = regex("NO_FOOTING"), gate = regex("GATE");
  for (const id of ["minecraft:fence_gate", "minecraft:spruce_fence_gate", "minecraft:wheat", "minecraft:carrots", "minecraft:potatoes", "minecraft:beetroot", "minecraft:air"]) assert.ok(through.test(id), `${id} is a wall for walkers`);
  for (const id of ["minecraft:oak_fence", "minecraft:nether_brick_fence", "minecraft:cobblestone_wall", "minecraft:farmland", "minecraft:water", "minecraft:hay_block"]) assert.ok(!through.test(id), `walkers go through ${id}`);
  for (const id of ["minecraft:oak_fence", "minecraft:nether_brick_fence", "minecraft:cobblestone_wall"]) assert.ok(noFooting.test(id), `walkers step onto ${id}`);
  for (const id of ["minecraft:fence_gate", "minecraft:farmland", "minecraft:stone", "furn:wall_cabinet_oak"]) assert.ok(!noFooting.test(id), `${id} is no floor for walkers`);
  for (const id of ["minecraft:fence_gate", "minecraft:spruce_fence_gate"]) assert.ok(gate.test(id) && through.test(id), `${id} isn't opened`);
  assert.ok(!gate.test("minecraft:oak_fence") && !gate.test("furn:front_door_red"));
});

test("the way-finding never touches the game", () => {
  assert.ok(!/from "@minecraft\//.test(pathfind.replace(/import type [^;]+;/g, "")), "pathfind.ts imports a game module at run time");
});
