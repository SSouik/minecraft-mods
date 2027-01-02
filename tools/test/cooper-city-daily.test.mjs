// Cooper City Life, a day in town: the places of the townspeople's day (Cooper-City-Core/src/blueprints/places.ts),
// without the game. Needs `npm run build` first.
//   - every blueprint's visit spots (Blueprint.visits) are somewhere a townsperson stands: air for feet and head,
//     a solid floor below, inside the walls
//   - a recorded building as a place: its kind, door, outside / inside the door, visit spots, facing all four ways
//   - inside a building (shop workers stay in by day): the worker's spot and the visit spots are, the doorway and
//     the pavement aren't; a farm is its whole footprint
//   - a house's own townspeople, and the free house a kit worker moves into (never the players' own, never a full one)
//   - the day parts, the pick of a place (never a house, never too far, businesses more often), the free visit spot
// The in-game side (they walk there and back) is gametest/src/cooper-city-daily.ts.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const { BLUEPRINTS, BUSINESSES, charAt, cellOffset, sizeOf, placeKindOf, townPlaceOf, placeKey, parseKey, dayPartOf, pickPlace, visitSpot, isInside, pickHouse, HOUSE_CAPACITY } = await import(pathToFileURL(compiled).href);

const FACINGS = ["south", "west", "north", "east"];
const OVERWORLD = "minecraft:overworld";
const EDGES = { dayStarts: 1000, eveningStarts: 11000, nightStarts: 12500 };
/** The tests' own turning table (not Core's maths): [columns right of the kit, rows in front of it] -> [x, z]. */
const TURN = { south: (dc, dr) => [dc, dr], west: (dc, dr) => [-dr, dc], north: (dc, dr) => [-dc, -dr], east: (dc, dr) => [dr, -dc] };
const FRONT = { south: [0, 1], west: [-1, 0], north: [0, -1], east: [1, 0] };
const isOpen = (bp, col, row, layer) => charAt(bp, col, row, layer) === ".";
const isSolid = (bp, col, row, layer) => {
  const ch = charAt(bp, col, row, layer);
  return ch !== "." && ch !== " " && bp.palette[ch] !== undefined;
};

test("the shops have visit spots", () => {
  for (const id of ["coffee_shop", "grocery_store", "bank"]) assert.ok((BLUEPRINTS[id].visits ?? []).length >= 2, `${id} has fewer than 2 visit spots`);
});

test("every visit spot is a place to stand: air for feet and head, a floor below, inside the walls", () => {
  for (const bp of Object.values(BLUEPRINTS)) {
    const [cols, rows] = sizeOf(bp);
    for (const [col, row, layer] of bp.visits ?? []) {
      const at = `${bp.id} visit [${col}, ${row}, ${layer}]`;
      assert.ok(col > 0 && col < cols - 1 && row > 0 && row < rows - 1, `${at} is on the edge of the blueprint`);
      assert.ok(isOpen(bp, col, row, layer), `${at}: the feet's cell is ${JSON.stringify(charAt(bp, col, row, layer))}, not air`);
      assert.ok(isOpen(bp, col, row, layer + 1), `${at}: the head's cell is ${JSON.stringify(charAt(bp, col, row, layer + 1))}, not air`);
      assert.ok(isSolid(bp, col, row, layer - 1), `${at}: no floor below`);
      assert.notDeepEqual([col, row], [bp.worker.spot[0], bp.worker.spot[1]], `${at} is the worker's own spot`);
    }
    const keys = (bp.visits ?? []).map((v) => v.join(","));
    assert.equal(new Set(keys).size, keys.length, `${bp.id} has a visit spot twice`);
  }
});

test("blueprint ids give their kind; unknown ones are 'other'", () => {
  assert.equal(placeKindOf("house"), "home");
  assert.equal(placeKindOf("coffee_shop"), "coffee_shop");
  assert.equal(placeKindOf("grocery_store"), "grocery");
  assert.equal(placeKindOf("farm"), "farm");
  assert.equal(placeKindOf("animal_farm"), "farm");
  assert.equal(placeKindOf("bank"), "bank");
  assert.equal(placeKindOf("police_station"), "police");
  assert.equal(placeKindOf("fire_station"), "fire");
  assert.equal(placeKindOf("mail_office"), "mail");
  assert.equal(placeKindOf("gas_station"), "gas");
  assert.equal(placeKindOf("hotel"), "other");
  assert.equal(placeKindOf("selftest"), "other");
  // Every kit but the Hotel has a kind of its own (a new kit gets one here, or is "other" on purpose).
  for (const id of Object.keys(BLUEPRINTS)) if (id !== "hotel") assert.notEqual(placeKindOf(id), "other", `${id} has no kind`);
  assert.deepEqual(BUSINESSES.sort(), ["bank", "coffee_shop", "grocery", "mail"]);
});

test("a recorded building as a place, facing all four ways", () => {
  for (const bp of Object.values(BLUEPRINTS))
    for (const f of FACINGS) {
      const r = { b: bp.id, d: OVERWORLD, x: 100, y: 64, z: -50, f };
      const p = townPlaceOf(bp, r);
      const turn = (cell) => {
        const [dx, dz] = TURN[f](cell[0] - bp.kit[0], cell[1] - bp.kit[1]);
        return { x: r.x + dx, y: r.y + cell[2] - bp.kit[2], z: r.z + dz };
      };
      assert.equal(p.key, `${OVERWORLD} 100 64 -50`);
      assert.deepEqual(parseKey(p.key), { dimension: OVERWORLD, at: { x: 100, y: 64, z: -50 } });
      assert.deepEqual(p.door, { x: 100, y: 64, z: -50 });
      assert.deepEqual(p.outside, { x: 100 + FRONT[f][0], y: 64, z: -50 + FRONT[f][1] }, `${bp.id} ${f}: outside`);
      assert.deepEqual(p.inside, { x: 100 - FRONT[f][0], y: 64, z: -50 - FRONT[f][1] }, `${bp.id} ${f}: inside`);
      assert.deepEqual(p.worker, turn(bp.worker.spot), `${bp.id} ${f}: worker`);
      assert.deepEqual(p.visits, bp.visits?.length ? bp.visits.map(turn) : [p.inside], `${bp.id} ${f}: visits`);
      // Core's own cellOffset agrees with the table.
      for (const v of bp.visits ?? []) assert.deepEqual(cellOffset(bp, v, f), { x: turn(v).x - r.x, y: turn(v).y - r.y, z: turn(v).z - r.z });
    }
});

test("keys that aren't a building are no key", () => {
  for (const k of [undefined, 3, "", "overworld", "overworld 1 2", "overworld 1 2 z", "overworld 1.5 2 3", "a 1 2 3 4"]) assert.equal(parseKey(k), undefined, JSON.stringify(k));
  assert.equal(placeKey("minecraft:overworld", { x: 1, y: -2, z: 3 }), "minecraft:overworld 1 -2 3");
});

test("the day parts", () => {
  const cases = [[0, "morning"], [999, "morning"], [1000, "day"], [6000, "day"], [10999, "day"], [11000, "evening"], [12499, "evening"], [12500, "night"], [18000, "night"], [23999, "night"], [24000, "morning"], [-1, "night"], [30000, "day"]];
  for (const [t, part] of cases) assert.equal(dayPartOf(t, EDGES), part, `time ${t}`);
});

test("picking a place: never a house, never too far, never where they are; businesses more often", () => {
  const at = (b, x, z, f = "south") => townPlaceOf(BLUEPRINTS[b], { b, d: OVERWORLD, x, y: 64, z, f });
  const house = at("house", 0, 0), shop = at("coffee_shop", 20, 0), store = at("grocery_store", 0, 30), farm = at("farm", -30, 0), far = at("coffee_shop", 200, 0);
  const all = [house, shop, store, farm, far];
  const from = { x: 0, y: 64, z: 0 };
  const weights = { business: 4, other: 1 };
  const counts = new Map();
  for (let i = 0; i < 1000; i++) {
    const p = pickPlace(all, from, OVERWORLD, 48, weights, i / 1000);
    counts.set(p.key, (counts.get(p.key) ?? 0) + 1);
  }
  assert.equal(counts.get(house.key), undefined, "a house was picked");
  assert.equal(counts.get(far.key), undefined, "a place 200 blocks away was picked");
  assert.equal(counts.get(shop.key), 445);
  assert.equal(counts.get(store.key), 444);
  assert.equal(counts.get(farm.key), 111);
  assert.equal(pickPlace(all, from, "minecraft:nether", 48, weights, 0.5), undefined, "another dimension");
  assert.equal(pickPlace([house], from, OVERWORLD, 48, weights, 0.5), undefined, "only houses");
  for (let i = 0; i < 20; i++) assert.notEqual(pickPlace([shop, store], from, OVERWORLD, 48, weights, i / 20, shop.key).key, shop.key, "picked the place they are at");
});

test("visit spots: a free one first, any when all are taken", () => {
  const shop = townPlaceOf(BLUEPRINTS.coffee_shop, { b: "coffee_shop", d: OVERWORLD, x: 0, y: 64, z: 0, f: "south" });
  const [a, b, c] = shop.visits;
  const takenAB = (v) => (v.x === a.x && v.z === a.z) || (v.x === b.x && v.z === b.z);
  for (let i = 0; i < 10; i++) assert.deepEqual(visitSpot(shop, i / 10, takenAB), c);
  assert.ok(shop.visits.some((v) => JSON.stringify(v) === JSON.stringify(visitSpot(shop, 0.5, () => true))));
  const seen = new Set();
  for (let i = 0; i < 30; i++) seen.add(JSON.stringify(visitSpot(shop, i / 30)));
  assert.equal(seen.size, shop.visits.length, "every spot gets used");
});

test("inside a building: the worker's spot and the visit spots are, the doorway, the pavement and the roof aren't", () => {
  for (const bp of Object.values(BLUEPRINTS))
    for (const f of FACINGS) {
      const r = { b: bp.id, d: OVERWORLD, x: 100, y: 64, z: -50, f };
      const p = townPlaceOf(bp, r);
      const feet = (at) => ({ x: at.x + 0.5, y: at.y, z: at.z + 0.5 });
      assert.ok(isInside(p, bp, feet(p.worker)), `${bp.id} ${f}: the worker's spot`);
      for (const v of p.visits) assert.ok(isInside(p, bp, feet(v)), `${bp.id} ${f}: visit ${JSON.stringify(v)}`);
      assert.ok(!isInside(p, bp, feet({ ...p.outside, x: p.outside.x + FRONT[f][0] * 3, z: p.outside.z + FRONT[f][1] * 3 })), `${bp.id} ${f}: 4 blocks out of the door`);
      assert.ok(!isInside(p, bp, feet({ ...p.worker, y: p.worker.y + 6 })), `${bp.id} ${f}: on the roof`);
      if (placeKindOf(bp.id) !== "farm") {
        assert.ok(!isInside(p, bp, feet(p.door)), `${bp.id} ${f}: the doorway`);
        assert.ok(!isInside(p, bp, feet(p.outside)), `${bp.id} ${f}: the pavement`);
      }
    }
});

test("a house's own townspeople: the House Kit's people, 1 for an old house, 0 for the players' own", () => {
  const r = (o) => ({ b: "house", d: OVERWORLD, x: 0, y: 64, z: 0, f: "south", ...(o ? { o } : {}) });
  assert.equal(townPlaceOf(BLUEPRINTS.house, r()).residents, 1);
  assert.equal(townPlaceOf(BLUEPRINTS.house, r({ p: 3, k: 1 })).residents, 3);
  assert.equal(townPlaceOf(BLUEPRINTS.house, r({ g: 1 })).residents, 0);
  assert.equal(townPlaceOf(BLUEPRINTS.grocery_store, { ...r(), b: "grocery_store" }).residents, 0);
  assert.equal(HOUSE_CAPACITY, 4);
});

test("a free house for a kit worker: the nearest with room, never full, never the players' own, not too far", () => {
  const house = (x, o, d = OVERWORLD) => townPlaceOf(BLUEPRINTS.house, { b: "house", d, x, y: 64, z: 0, f: "south", ...(o ? { o } : {}) });
  const shop = townPlaceOf(BLUEPRINTS.coffee_shop, { b: "coffee_shop", d: OVERWORLD, x: 5, y: 64, z: 0, f: "south" });
  const near = house(10, { p: 1 }), far = house(40, { p: 1 }), players = house(3, { g: 1 }), full = house(6, { p: 4 }), nether = house(2, { p: 1 }, "minecraft:nether");
  const all = [shop, players, full, nether, far, near];
  const work = { x: 0, y: 64, z: 0 };
  assert.equal(pickHouse(all, {}, work, OVERWORLD, 64)?.key, near.key);
  // Three workers already moved in: with its own one it is full, so the next nearest.
  assert.equal(pickHouse(all, { [near.key]: ["a", "b", "c"] }, work, OVERWORLD, 64)?.key, far.key);
  assert.equal(pickHouse(all, { [near.key]: ["a", "b"] }, work, OVERWORLD, 64)?.key, near.key);
  assert.equal(pickHouse(all, { [near.key]: ["a", "b", "c"] }, work, OVERWORLD, 30), undefined);
  assert.equal(pickHouse(all, {}, work, "minecraft:nether", 64)?.key, nether.key);
  assert.equal(pickHouse([shop, players, full], {}, work, OVERWORLD, 64), undefined);
});
