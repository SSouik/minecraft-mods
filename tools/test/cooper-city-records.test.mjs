// Cooper City Town, the Wrecking Ball: the record of finished buildings and where each one's blocks are
// (Cooper-City-Core/src/blueprints/records.ts), without the game. Needs `npm run build` first.
//   - the saved text: garbage is left out, a place is recorded once, the list never outgrows a dynamic property
//   - the footprint: every cell of the blueprint that isn't " ", where the builder puts it, never a " " cell
//   - recordAt: finds the building for every one of its blocks, facing all four ways, and nothing just outside it
//   - pensOf: a recorded farm's animal pens, turned with the building, inside its footprint, none for other buildings
// The in-game side (a building really comes down, and nothing else) is gametest/src/cooper-city-town.ts.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const { BLUEPRINTS, SELFTEST, MAX_RECORDS, MAX_RECORD_CHARS, PEN_HEIGHT, sizeOf, charAt, cellOffset, parseRecords, serializeRecords, addRecord, removeRecord, findRecord, footprintCells, inFootprint, recordAt, recordsAt, pensOf } = await import(
  pathToFileURL(compiled).href
);

const FACINGS = ["south", "west", "north", "east"];
const ALL = [...Object.values(BLUEPRINTS), SELFTEST];
const blueprintOf = (id) => (Object.hasOwn(BLUEPRINTS, id) ? BLUEPRINTS[id] : id === SELFTEST.id ? SELFTEST : undefined);
const OVERWORLD = "minecraft:overworld";
const rec = (b, x, y, z, f = "south", d = OVERWORLD) => ({ b, d, x, y, z, f });
const keyOf = (p) => `${p.x},${p.y},${p.z}`;
/** The tests' own turning table (not Core's maths): [columns right of the kit, rows in front of it] -> [x, z]. */
const TURN = { south: (dc, dr) => [dc, dr], west: (dc, dr) => [-dr, dc], north: (dc, dr) => [-dc, -dr], east: (dc, dr) => [dr, -dc] };

test("garbage in the saved text is left out, sound records are kept", () => {
  for (const raw of [undefined, null, 7, true, "", "not json", "{", "{}", '"text"', "null", "[", "[1, 2"]) assert.deepEqual(parseRecords(raw, blueprintOf), [], `parseRecords(${JSON.stringify(raw)})`);
  const good = [rec("house", 1, 64, -3, "north"), rec("farm", -100, 70, 2000, "east", "minecraft:nether")];
  const bad = [
    null, 5, "house", [], {},
    { ...good[0], b: "castle" }, // a blueprint that doesn't exist (any more)
    { ...good[0], b: 3 },
    { ...good[0], b: "__proto__" },
    { ...good[0], d: "" },
    { ...good[0], d: undefined },
    { ...good[0], x: "1" },
    { ...good[0], y: 64.5 },
    { ...good[0], z: null },
    { ...good[0], f: "up" },
    { b: "house", d: OVERWORLD, x: 1, y: 64 }, // parts missing
  ];
  const text = JSON.stringify([bad[0], good[0], ...bad.slice(1), good[1]]);
  assert.deepEqual(parseRecords(text, blueprintOf), good);
  // Extra parts are dropped, so the saved text can't grow.
  assert.deepEqual(parseRecords(JSON.stringify([{ ...good[0], extra: "x".repeat(50) }]), blueprintOf), [good[0]]);
  // What is saved comes back the same.
  assert.deepEqual(parseRecords(serializeRecords(good), blueprintOf), good);
  // Twice the same place in the text: the later one counts.
  assert.deepEqual(parseRecords(JSON.stringify([good[0], good[1], { ...good[0], b: "farm" }]), blueprintOf), [good[1], { ...good[0], b: "farm" }]);
});

test("a place is recorded once; records are found and removed by where the kit stood", () => {
  let list = [];
  list = addRecord(list, rec("house", 0, 64, 0));
  list = addRecord(list, rec("farm", 30, 64, 0, "west"));
  list = addRecord(list, rec("house", 0, 64, 0, "east", "minecraft:nether")); // the same place in another dimension is another place
  assert.equal(list.length, 3);
  // Built again on the same spot (after the first was cleared away by hand): replaced, and the newest is last.
  const again = addRecord(list, rec("coffee_shop", 0, 64, 0, "north"));
  assert.deepEqual(again.map((r) => r.b), ["farm", "house", "coffee_shop"]);
  assert.equal(list.length, 3, "addRecord changed the list it was given");
  assert.deepEqual(findRecord(again, OVERWORLD, { x: 0, y: 64, z: 0 }), rec("coffee_shop", 0, 64, 0, "north"));
  assert.equal(findRecord(again, OVERWORLD, { x: 0, y: 65, z: 0 }), undefined);
  assert.equal(findRecord(again, "minecraft:the_end", { x: 0, y: 64, z: 0 }), undefined);
  const less = removeRecord(again, OVERWORLD, { x: 0, y: 64, z: 0 });
  assert.deepEqual(less.map((r) => `${r.b}@${r.d}`), ["farm@minecraft:overworld", "house@minecraft:nether"]);
  assert.equal(removeRecord(less, OVERWORLD, { x: 5, y: 5, z: 5 }).length, 2, "removing a place that isn't recorded changed the list");
  assert.equal(again.length, 3, "removeRecord changed the list it was given");
});

test("the list never outgrows a world dynamic property (32767 characters)", () => {
  assert.ok(MAX_RECORD_CHARS < 32767, "MAX_RECORD_CHARS must stay under the dynamic property limit");
  let list = [];
  // Far from the middle of the world, the longest ids: the longest records there are.
  const longest = Object.keys(BLUEPRINTS).reduce((a, b) => (b.length > a.length ? b : a));
  for (let i = 0; i < MAX_RECORDS + 50; i++) list = addRecord(list, rec(longest, -29999000 - i, -64, -29999000, "south", OVERWORLD));
  assert.equal(list.length, MAX_RECORDS, "the list is capped at MAX_RECORDS");
  assert.equal(list[0].x, -29999000 - 50, "the oldest records are the ones dropped");
  assert.equal(list.at(-1).x, -29999000 - (MAX_RECORDS + 49), "the newest record is kept");
  const text = serializeRecords(list);
  assert.ok(text.length <= MAX_RECORD_CHARS, `${MAX_RECORDS} of the longest records are ${text.length} characters, over MAX_RECORD_CHARS`);
  // Whatever the ids are (a dimension of another add-on with a long name): the text still fits, the newest are kept.
  let long = [];
  const far = `custom:${"a".repeat(180)}`;
  for (let i = 0; i < MAX_RECORDS; i++) long = addRecord(long, rec("grocery_store", i, 64, 0, "south", far));
  assert.ok(serializeRecords(long).length <= MAX_RECORD_CHARS, "long ids pushed the saved text over MAX_RECORD_CHARS");
  assert.ok(long.length > 50 && long.length < MAX_RECORDS && long.at(-1).x === MAX_RECORDS - 1, `with long ids ${long.length} records are kept`);
  assert.equal(parseRecords(serializeRecords(list), blueprintOf).length, MAX_RECORDS, "a full list doesn't come back whole");
});

for (const bp of ALL)
  test(`${bp.id}: the footprint is every cell that isn't " ", where the builder puts it`, () => {
    const [cols, rows, layers] = sizeOf(bp);
    for (const facing of FACINGS) {
      const origin = { x: 100, y: 70, z: -40 };
      const cells = footprintCells(bp, origin, facing);
      const byKey = new Map(cells.map((c) => [keyOf(c), c]));
      assert.equal(byKey.size, cells.length, `${facing}: two cells on one block`);
      let want = 0;
      for (let layer = 0; layer < layers; layer++)
        for (let row = 0; row < rows; row++)
          for (let col = 0; col < cols; col++) {
            const ch = bp.layers[layer][row][col];
            // Where this cell is, by the tests' own table.
            const [dx, dz] = TURN[facing](col - bp.kit[0], row - bp.kit[1]);
            const at = { x: origin.x + dx, y: origin.y + layer - bp.kit[2], z: origin.z + dz };
            const got = byKey.get(keyOf(at));
            if (ch === " ") {
              assert.equal(got, undefined, `${facing}: cell [${col},${row},${layer}] is left alone by the blueprint but is in the footprint`);
              assert.equal(inFootprint(bp, origin, facing, at), false, `${facing}: inFootprint says yes for the " " cell [${col},${row},${layer}]`);
              continue;
            }
            want++;
            assert.ok(got, `${facing}: cell [${col},${row},${layer}] '${ch}' is missing from the footprint`);
            assert.deepEqual([got.cell, got.ch], [[col, row, layer], ch], `${facing}: the footprint has another cell at ${keyOf(at)}`);
            assert.deepEqual(cellOffset(bp, [col, row, layer], facing), { x: dx + 0, y: layer - bp.kit[2], z: dz + 0 }); // + 0: never -0
            assert.equal(inFootprint(bp, origin, facing, at), true, `${facing}: inFootprint says no for cell [${col},${row},${layer}]`);
          }
      assert.equal(cells.length, want, `${facing}: the footprint has cells the blueprint doesn't`);
      assert.ok(byKey.has(keyOf(origin)), `${facing}: where the kit stood isn't in the footprint`);
      assert.equal(charAt(bp, ...byKey.get(keyOf(origin)).cell), bp.layers[bp.kit[2]][bp.kit[1]][bp.kit[0]]);
    }
  });

for (const bp of ALL)
  test(`${bp.id}: recordAt finds the building for each of its blocks, and nothing around it`, () => {
    const [cols, rows, layers] = sizeOf(bp);
    for (const facing of FACINGS) {
      const origin = { x: -7, y: 64, z: 12 };
      // Other buildings around, far enough away, and one at the same place in another dimension.
      const records = [rec("house", origin.x + 60, 64, origin.z), rec(bp.id, origin.x, origin.y, origin.z, facing), rec("farm", origin.x, 64, origin.z - 80, "north"), rec("house", origin.x, origin.y, origin.z, "south", "minecraft:nether")];
      const own = new Set(footprintCells(bp, origin, facing).map(keyOf));
      for (const key of own) {
        const [x, y, z] = key.split(",").map(Number);
        assert.equal(recordAt(records, OVERWORLD, { x, y, z }, blueprintOf), records[1], `${facing}: the block ${key} of the building isn't found`);
      }
      // The whole box around the building, 2 blocks further on every side, above and below: only its own blocks are found.
      const reach = Math.max(cols, rows) + 2;
      let outside = 0;
      for (let x = origin.x - reach; x <= origin.x + reach; x++)
        for (let z = origin.z - reach; z <= origin.z + reach; z++)
          for (let y = origin.y - bp.kit[2] - 2; y <= origin.y - bp.kit[2] + layers + 1; y++) {
            if (own.has(`${x},${y},${z}`)) continue;
            outside++;
            assert.equal(recordAt(records, OVERWORLD, { x, y, z }, blueprintOf), undefined, `${facing}: the block ${x},${y},${z} outside the building is taken for part of it`);
          }
      assert.ok(outside > own.size, "the test looked at too few blocks around the building");
      // A blueprint that no longer exists owns nothing.
      assert.equal(recordAt(records, OVERWORLD, origin, () => undefined), undefined);
    }
  });

test("two buildings share a block (a hut in the yard of a farm): the newer one has it", () => {
  const farm = rec("farm", 0, 64, 0);
  // A yard cell of the farm: air above the ground layer.
  const yard = footprintCells(BLUEPRINTS.farm, farm, "south").find((c) => c.ch === "." && c.cell[2] === 1);
  const hut = rec("selftest", yard.x, yard.y, yard.z);
  assert.equal(recordAt([farm, hut], OVERWORLD, yard, blueprintOf), hut);
  assert.deepEqual(recordsAt([farm, hut], OVERWORLD, yard, blueprintOf), [hut, farm], "recordsAt gives every building there, the newest first");
  assert.deepEqual(recordsAt([farm, hut], OVERWORLD, farm, blueprintOf), [farm]);
  assert.deepEqual(recordsAt([farm, hut], "minecraft:nether", yard, blueprintOf), []);
  assert.equal(recordAt([hut, farm], OVERWORLD, yard, blueprintOf), farm);
  assert.equal(recordAt([farm, hut], OVERWORLD, farm, blueprintOf), farm, "the farm's gate is still the farm's");
});

test("pensOf: a recorded farm's pens are where its pen floors are, facing every way; no pens for other buildings", () => {
  for (const bp of ALL) {
    if (!bp.animals) assert.deepEqual(pensOf(bp, { x: 5, y: 70, z: -9 }, "east"), [], `${bp.id} has no pens`);
  }
  const bp = BLUEPRINTS.animal_farm;
  assert.equal(PEN_HEIGHT, 2);
  for (const facing of FACINGS) {
    const record = rec(bp.id, 100, 64, -200, facing);
    const pens = pensOf(blueprintOf(record.b), { x: record.x, y: record.y, z: record.z }, record.f);
    assert.deepEqual(pens.map((p) => [p.id, p.type, p.count]), bp.animals.map((a) => [a.pen, a.type, a.count]));
    const cells = footprintCells(bp, record, facing);
    for (const [i, pen] of pens.entries()) {
      const a = bp.animals[i];
      // The tests' own turning table: the pen's two corners, from the kit.
      const corners = [a.from, a.to].map(([c, r]) => TURN[facing](c - bp.kit[0], r - bp.kit[1]));
      assert.deepEqual([pen.min.x, pen.max.x], [100 + Math.min(corners[0][0], corners[1][0]), 100 + Math.max(corners[0][0], corners[1][0])], `${a.pen} ${facing} x`);
      assert.deepEqual([pen.min.z, pen.max.z], [-200 + Math.min(corners[0][1], corners[1][1]), -200 + Math.max(corners[0][1], corners[1][1])], `${a.pen} ${facing} z`);
      assert.deepEqual([pen.min.y, pen.max.y], [64, 64 + PEN_HEIGHT - 1], `${a.pen} ${facing} y: from the kit's level, ${PEN_HEIGHT} high`);
      // The same number of floor blocks whichever way it faces, and every one of them is a cell of the building.
      const floor = cells.filter((c) => c.y === 64 && c.x >= pen.min.x && c.x <= pen.max.x && c.z >= pen.min.z && c.z <= pen.max.z);
      assert.equal(floor.length, (a.to[0] - a.from[0] + 1) * (a.to[1] - a.from[1] + 1), `${a.pen} ${facing}: every pen block is in the footprint`);
    }
  }
});
