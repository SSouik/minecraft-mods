// Cooper City Life's farmers (Cooper-City-Core/src/farmer.ts), without the game. Needs `npm run build` first (it
// loads the compiled blueprints, which import nothing from the game).
//   - the fields of the Farm (blueprints/fields.ts): one per crop of the blueprint, each on farmland, each on its own
//     block inside the farm's footprint, for all four facings
//   - the farmer knows every crop the Farm grows
//   - the Grocery Store's delivery crate is a barrel inside the store with a free cell to stand on next to it
//   - the swing the script plays is an animation of the Cooper City Life pack
//   - farmers move by walking (walking.ts), never by teleport, and can walk between the crops they know
// The in-game side (picking, planting, delivering) is gametest/src/cooper-city-farmer.ts.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const { BLUEPRINTS, FARMLAND, fieldsOf, fieldPlacesOf, placeOf, cellOffset } = await import(pathToFileURL(compiled).href);
const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "farmer.ts"), "utf8");

const FARM = BLUEPRINTS.farm;
const FACINGS = ["south", "west", "north", "east"];
/** The tests' own turning table: where [columns right of the kit, rows in front of it] ends up, as [x, z]. */
const TURN = { south: (dc, dr) => [dc, dr], west: (dc, dr) => [-dr, dc], north: (dc, dr) => [-dc, -dr], east: (dc, dr) => [dr, -dc] };
const KIT = { x: 100, y: 64, z: -40 };
/** The crops the farmer knows, from the script's CROPS table: block id -> item id. */
const CROPS = new Map([...script.slice(script.indexOf("const CROPS"), script.indexOf("const GROWTH_STATE")).matchAll(/"(minecraft:\w+)": \{ item: "(minecraft:\w+)"/g)].map((m) => [m[1], m[2]]));

test("the Farm's fields are its crops on farmland", () => {
  const fields = fieldsOf(FARM);
  // Counted the plain way: every character of the kit's layer whose palette entry is a crop.
  let crops = 0;
  for (const row of FARM.layers[1]) for (const ch of row) if (CROPS.has(FARM.palette[ch]?.id)) crops++;
  assert.equal(crops, 128, "the Farm has 4 fields of 4 x 8");
  assert.equal(fields.length, crops);
  for (const { cell, crop } of fields) {
    const [col, row, layer] = cell;
    assert.equal(layer, 1, "crops grow on the kit's level");
    assert.equal(FARM.palette[FARM.layers[0][row][col]].id, FARMLAND, `the cell under the crop at ${cell} is farmland`);
    assert.equal(FARM.palette[FARM.layers[1][row][col]].id, crop);
    assert.equal(FARM.palette[FARM.layers[1][row][col]].states.growth, 7, "the kit plants grown crops, so 7 is ripe");
  }
  assert.deepEqual([...new Set(fields.map((f) => f.crop))].sort(), ["minecraft:beetroot", "minecraft:carrots", "minecraft:potatoes", "minecraft:wheat"]);
});

test("the farmer knows every crop of the Farm, and what it yields", () => {
  assert.equal(CROPS.size, 4, "couldn't read CROPS from Cooper-City-Core/src/farmer.ts");
  for (const { crop } of fieldsOf(FARM)) assert.ok(CROPS.has(crop), `farmer.ts has no CROPS entry for ${crop}`);
  assert.deepEqual(Object.fromEntries(CROPS), { "minecraft:wheat": "minecraft:wheat", "minecraft:carrots": "minecraft:carrot", "minecraft:potatoes": "minecraft:potato", "minecraft:beetroot": "minecraft:beetroot" });
});

for (const facing of FACINGS)
  test(`the fields of a Farm facing ${facing} are inside its footprint, on the blocks the builder plants`, () => {
    const places = fieldPlacesOf(FARM, KIT, facing);
    const cells = fieldsOf(FARM);
    assert.equal(places.length, 128);
    assert.equal(new Set(places.map((p) => `${p.x},${p.y},${p.z}`)).size, 128, "every field cell is its own block");
    // The footprint, from the blueprint's corners with the tests' own table.
    const [cols, rows] = [FARM.layers[0][0].length, FARM.layers[0].length];
    const corners = [[0, 0], [cols - 1, rows - 1]].map(([c, r]) => TURN[facing](c - FARM.kit[0], r - FARM.kit[1]));
    const [x0, x1] = [Math.min(corners[0][0], corners[1][0]), Math.max(corners[0][0], corners[1][0])];
    const [z0, z1] = [Math.min(corners[0][1], corners[1][1]), Math.max(corners[0][1], corners[1][1])];
    places.forEach((p, i) => {
      const [col, row] = cells[i].cell;
      const [dx, dz] = TURN[facing](col - FARM.kit[0], row - FARM.kit[1]);
      assert.deepEqual(p, { x: KIT.x + dx, y: KIT.y, z: KIT.z + dz, crop: cells[i].crop }, `the ${cells[i].crop} of cell ${col}, ${row}`);
      assert.ok(dx >= x0 && dx <= x1 && dz >= z0 && dz <= z1, `field cell ${col}, ${row} is outside the footprint`);
      // Not on the outline either: the fence stands there.
      assert.ok(dx > x0 && dx < x1 && dz > z0 && dz < z1, `field cell ${col}, ${row} is on the fence line`);
    });
  });

test("placeOf is the builder's transform", () => {
  for (const facing of FACINGS) {
    const o = cellOffset(FARM, [3, 2, 4], facing);
    assert.deepEqual(placeOf(FARM, KIT, facing, [3, 2, 4]), { x: KIT.x + o.x, y: KIT.y + o.y, z: KIT.z + o.z });
  }
  assert.deepEqual(placeOf(FARM, KIT, "south", FARM.kit), KIT);
});

test("buildings without farmland have no fields", () => {
  for (const id of ["house", "coffee_shop", "grocery_store"]) assert.equal(fieldsOf(BLUEPRINTS[id]).length, 0, id);
});

test("the Grocery Store has a delivery crate the farmer can stand next to", () => {
  const store = BLUEPRINTS.grocery_store;
  assert.ok(store.crate, "the Grocery Store has no crate");
  const id = (cell) => store.palette[store.layers[cell[2]]?.[cell[1]]?.[cell[0]]]?.id;
  const { at, from } = store.crate;
  assert.equal(id(at), "minecraft:barrel", "the crate is a plain barrel the kids can open");
  assert.equal(store.layers[at[2] + 1][at[1]][at[0]], ".", "nothing on top of the crate");
  assert.equal(store.layers[from[2]][from[1]][from[0]], ".", "the place to stand is free");
  assert.equal(store.layers[from[2] + 1][from[1]][from[0]], ".", "and has headroom");
  assert.notEqual(id([from[0], from[1], from[2] - 1]), undefined, "and a floor");
  assert.equal(Math.abs(at[0] - from[0]) + Math.abs(at[1] - from[1]), 1, "the place to stand is next to the crate");
  assert.equal(at[2], from[2]);
  assert.notDeepEqual(from, store.worker.spot, "not on the grocer's own block");
  // Every other blueprint's crate, if it ever gets one, must be a container too.
  for (const bp of Object.values(BLUEPRINTS)) if (bp.crate) assert.match(bp.palette[bp.layers[bp.crate.at[2]][bp.crate.at[1]][bp.crate.at[0]]].id, /^minecraft:(barrel|chest)$/, bp.id);
});

test("the farmer's swing is an animation of Cooper City Life", () => {
  const name = /const SWING_ANIMATION = "([\w.]+)"/.exec(script)?.[1];
  assert.ok(name, "couldn't read SWING_ANIMATION from farmer.ts");
  const file = JSON.parse(readFileSync(join(repoRoot, "Cooper-City-Life", "packs", "RP", "animations", "townsperson.animation.json"), "utf8"));
  assert.ok(file.animations[name], `${name} is not in townsperson.animation.json`);
  assert.ok(file.animations[name].animation_length > 0 && !file.animations[name].loop, "the swing ends by itself");
});

test("farmers walk: every move is walkTo, and their crops are no walls", () => {
  assert.match(script, /export async function goTo\(person: Entity, target: Vector3, reach = ARRIVE\): Promise<boolean>/, "goTo() is the seam rancher.ts is lent");
  assert.match(script, /return walkTo\(person, target, \{ reach \}\);/, "goTo() doesn't walk (walking.ts walkTo)");
  assert.ok(!/[tT]eleport\(/.test(script), "farmer.ts teleports somebody");
  const walking = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "walking.ts"), "utf8");
  const through = new RegExp(/const WALK_THROUGH = \/(.+)\/;/.exec(walking)?.[1] ?? "^$");
  for (const crop of CROPS.keys()) assert.ok(through.test(crop), `a walker takes ${crop} for a wall: the farmer can't get to it`);
  const rancher = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "rancher.ts"), "utf8");
  assert.ok(!/[tT]eleport\(/.test(rancher) && /tools\.goTo\(/.test(rancher), "rancher.ts moves the farmer by itself");
});
