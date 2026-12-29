// Cooper City Town, the House Kit's options (Cooper-City-Core/src/blueprints/house-options.ts), without the game.
// Needs `npm run build` first.
//   - the garage and driveway houses: the House itself unchanged and in the same place, the garage on its right with
//     a door the car fits through, the driveway in front of it; a parking spot with room for the car
//   - the placement map of each (golden maps), with no tiles for the ground the building leaves alone
//   - options: saved text and words back to options, which blueprint they build
//   - the record keeps the options, and nothing else changes for records without them
// Block ids, states and multi-block cells of the two houses are checked with the kits' (cooper-city-blueprints.test.mjs).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const m = await import(pathToFileURL(compiled).href);
const { BLUEPRINTS, HOUSE_VARIANTS, HOUSE_GARAGE, HOUSE_DRIVEWAY, CAR_COLOURS, DEFAULT_HOUSE_OPTIONS, sizeOf, charAt, layoutMap, layoutOf, footprintCells } = m;
const HOUSE = BLUEPRINTS.house;
const FACINGS = ["south", "west", "north", "east"];

test("the garage and driveway houses are the House Kit's, not kits of their own", () => {
  assert.deepEqual(Object.keys(HOUSE_VARIANTS).sort(), ["house_2", "house_2_driveway", "house_2_garage", "house_driveway", "house_garage"]);
  for (const [id, bp] of Object.entries(HOUSE_VARIANTS)) {
    assert.equal(bp.id, id);
    assert.equal(bp.variantOf, "house");
    assert.equal(bp.name, "House");
    assert.ok(!Object.hasOwn(BLUEPRINTS, id), `${id} must not be a kit`);
    assert.deepEqual(bp.kit, HOUSE.kit);
    assert.deepEqual(bp.worker, HOUSE.worker);
  }
});

test("the house itself is the same block for block, in the same place, except the window that would look into the garage", () => {
  const [cols, rows, layers] = sizeOf(HOUSE);
  for (const bp of [HOUSE_GARAGE, HOUSE_DRIVEWAY]) {
    const changed = [];
    for (let l = 0; l < layers; l++)
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const ch = charAt(HOUSE, c, r, l);
          if (charAt(bp, c, r, l) !== ch) changed.push(`[${c},${r},${l}] ${ch} -> ${charAt(bp, c, r, l)}`);
          else if (ch !== "." && ch !== " ") assert.deepEqual(bp.palette[ch], HOUSE.palette[ch], `${bp.id}: '${ch}' isn't the House's`);
        }
    assert.deepEqual(changed, bp === HOUSE_GARAGE ? ["[10,3,2] > -> #"] : []);
  }
});

test("the garage: 3 wide inside, its door open 3 wide and 2 high to the driveway, a roof, a car fits", () => {
  const [cols, rows, layers] = sizeOf(HOUSE_GARAGE);
  assert.deepEqual([cols, rows, layers], [15, 11, 8]);
  // Inside (columns 11 to 13, rows 1 to 6) and the door (row 7): air two high on a floor.
  for (let c = 11; c <= 13; c++) {
    for (let r = 1; r <= 7; r++) {
      assert.equal(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, c, r, 0)]?.id, "minecraft:polished_andesite", `garage floor [${c},${r}]`);
      for (const l of [1, 2]) assert.equal(charAt(HOUSE_GARAGE, c, r, l), ".", `garage [${c},${r},${l}] should be open`);
    }
    // the driveway: three rows in front, cleared for the car
    for (let r = 8; r <= 10; r++) {
      assert.equal(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, c, r, 0)]?.id, "minecraft:gray_concrete", `driveway [${c},${r}]`);
      for (const l of [1, 2]) assert.equal(charAt(HOUSE_GARAGE, c, r, l), ".");
    }
    assert.equal(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, c, 7, 3)]?.id, "minecraft:white_concrete", "the frame over the door");
    for (let r = 0; r <= 7; r++) assert.equal(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, c, r, 4)]?.id, "furn:brick_roof_block", `roof [${c},${r}]`);
  }
  // Walls: the house's right wall on the left, its own on the right and at the back.
  for (const l of [1, 2, 3]) {
    for (let r = 0; r <= 7; r++) assert.ok(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, 14, r, l)], `garage right wall [14,${r},${l}]`);
    for (let c = 10; c <= 14; c++) assert.ok(HOUSE_GARAGE.palette[charAt(HOUSE_GARAGE, c, 0, l)], `garage back wall [${c},0,${l}]`);
  }
  // The house's own columns are left alone in front of the house.
  for (let r = 8; r <= 10; r++) for (let c = 0; c <= 10; c++) for (let l = 0; l < layers; l++) assert.equal(charAt(HOUSE_GARAGE, c, r, l), " ");
});

test("the car's parking spot has room for a family car (2 x 4 blocks) on a floor, nose to the front", () => {
  for (const bp of [HOUSE_GARAGE, HOUSE_DRIVEWAY]) {
    const [col, row] = bp.parking;
    // The car's middle is at the middle of cell [col, row]; it is 4 rows long and 2 columns wide at most.
    for (let r = Math.floor(row + 0.5 - 2); r < row + 0.5 + 2; r++)
      for (let c = col - 1; c <= col + 1; c++) {
        assert.ok(bp.palette[charAt(bp, c, r, 0)], `${bp.id}: no floor under the car at [${c},${r}]`);
        for (const l of [1, 2]) assert.equal(charAt(bp, c, r, l), ".", `${bp.id}: the car at [${c},${r},${l}] would be in a block`);
      }
  }
});

test("placement maps: the garage and the driveway, and no tile where the building leaves the ground alone", () => {
  assert.deepEqual(layoutMap(HOUSE_GARAGE), [
    "###############",
    "#_________#___#",
    "#_________#___#",
    "#_________#___o",
    "#_________#___#",
    "o_________#___#",
    "#_________#___#",
    "##oo#D#oo##___#",
    "           ::: ",
    "           ::: ",
    "           ::: ",
  ]);
  assert.deepEqual(layoutMap(HOUSE_DRIVEWAY), [
    "###########   ",
    "#_________#:::",
    "#_________#:::",
    "#_________o:::",
    "#_________#:::",
    "o_________#:::",
    "#_________#:::",
    "##oo#D#oo##:::",
  ]);
  // The map's tiles are the building's columns, and its outline runs around them, not around the whole box.
  for (const bp of [HOUSE_GARAGE, HOUSE_DRIVEWAY])
    for (const to of FACINGS) {
      const cells = layoutOf(bp, to);
      const columns = new Set(footprintCells(bp, { x: 0, y: 0, z: 0 }, to).map((c) => `${c.x},${c.z}`));
      assert.equal(cells.length, columns.size, `${bp.id} facing ${to}: ${cells.length} tiles for ${columns.size} columns`);
      const tiles = new Set(cells.map((c) => `${c.x},${c.z}`));
      for (const c of cells) {
        assert.ok(columns.has(`${c.x},${c.z}`));
        for (const e of c.edges) assert.ok(!tiles.has(`${c.x + e.x},${c.z + e.z}`), `${bp.id} facing ${to}: an outline bar between two tiles at ${c.x},${c.z}`);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (!tiles.has(`${c.x + dx},${c.z + dz}`)) assert.ok(c.edges.some((e) => e.x === dx && e.z === dz), `${bp.id} facing ${to}: no outline bar on the open side of ${c.x},${c.z}`);
      }
    }
});

test("options: from saved text, from words, and the blueprint they build", () => {
  const none = { floors: 1, garage: false, people: 0, kids: 0, car: "none", walls: "red_brick", roof: "slate", door: "red" };
  assert.deepEqual(DEFAULT_HOUSE_OPTIONS, none);
  assert.equal(m.MAX_PEOPLE, 4);
  assert.deepEqual(m.parseHouseOptions(undefined), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.parseHouseOptions("not json"), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.parseHouseOptions('{"garage":true,"people":"two","car":"teal"}'), { ...none, garage: true });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 3, kids: 2, car: "random" })), { ...none, people: 3, kids: 2, car: "random" });
  // Too many people, more kids than people, halves: clamped and rounded.
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 9, kids: 7 })), { ...none, people: 4, kids: 4 });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 2, kids: 3 })), { ...none, people: 2, kids: 2 });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: -1, kids: 1 })), none);
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 1.6, kids: 0.4 })), { ...none, people: 2 });
  // Saved before the people count: a resident was one grown-up.
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ garage: false, resident: true, car: "random" })), { ...none, people: 1, car: "random" });
  assert.deepEqual(m.houseOptionsFromWords([]), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.houseOptionsFromWords(["garage", "RESIDENT", "car=pink", "jetpack"]), { ...none, garage: true, people: 1, car: "pink" });
  assert.deepEqual(m.houseOptionsFromWords(["people=3", "kids=2"]), { ...none, people: 3, kids: 2 });
  assert.deepEqual(m.houseOptionsFromWords(["kids=2"]), none);
  assert.deepEqual(m.houseOptionsFromWords(["people=lots", "kids=1"]), none);
  assert.deepEqual(m.houseOptionsFromWords(["car=teal"]), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(CAR_COLOURS, ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"]);
  assert.equal(m.houseVariantId({ garage: false, car: "none" }), "house");
  assert.equal(m.houseVariantId({ garage: true, car: "none" }), "house_garage");
  assert.equal(m.houseVariantId({ garage: true, car: "red" }), "house_garage");
  assert.equal(m.houseVariantId({ garage: false, car: "random" }), "house_driveway");
  assert.equal(m.houseVariantId({ floors: 2, garage: false, car: "none" }), "house_2");
  assert.equal(m.houseVariantId({ floors: 2, garage: true, car: "red" }), "house_2_garage");
  assert.equal(m.houseVariantId({ floors: 2, garage: false, car: "red" }), "house_2_driveway");
  assert.equal(m.houseOptionsFromWords(["floors=2"]).floors, 2);
  assert.equal(m.parseHouseOptions('{"floors":3}').floors, 1);
  assert.equal(m.parseHouseOptions('{"floors":2}').floors, 2);
});

test("the record keeps a house's options; other records stay as they were", () => {
  const lookup = (id) => BLUEPRINTS[id] ?? HOUSE_VARIANTS[id];
  const house = { b: "house_garage", d: "minecraft:overworld", x: 1, y: 64, z: 2, f: "west", o: m.shortOptions({ garage: true, people: 3, kids: 1, car: "blue" }) };
  const shop = { b: "coffee_shop", d: "minecraft:overworld", x: 40, y: 64, z: 2, f: "south" };
  const text = m.serializeRecords([house, shop]);
  assert.ok(!text.includes('"o":{}') && text.includes('"o":{"g":1,"p":3,"k":1,"c":"blue"}'), text);
  const back = m.parseRecords(text, lookup);
  assert.deepEqual(back, [house, shop]);
  assert.deepEqual(m.recordOptions(back[0]), { floors: 1, garage: true, people: 3, kids: 1, car: "blue", walls: "red_brick", roof: "slate", door: "red" });
  assert.equal(m.recordOptions(back[1]), undefined);
  // Nonsense in the options is left out, the record stays.
  const odd = m.parseRecords(JSON.stringify([{ ...shop, o: { g: 2, p: 7, k: 9, c: "teal" } }]), lookup);
  assert.deepEqual(odd[0].o, { p: 4, k: 4 });
  // A record from before the people count: r = 1 was one person.
  const old = m.parseRecords(JSON.stringify([{ ...shop, o: { g: 1, r: 1 } }]), lookup);
  assert.deepEqual(old[0].o, { g: 1, p: 1 });
  assert.deepEqual(m.recordOptions(old[0]), { floors: 1, garage: true, people: 1, kids: 0, car: null, walls: "red_brick", roof: "slate", door: "red" });
  assert.deepEqual(m.shortOptions({ garage: false, people: 0, kids: 0, car: null }), {});
  assert.deepEqual(m.recordOptions({ ...shop, o: m.shortOptions({ garage: false, people: 0, kids: 0, car: null }) }), { floors: 1, garage: false, people: 0, kids: 0, car: null, walls: "red_brick", roof: "slate", door: "red" });
});

test("colours: painted ids, and a painted house swaps only walls, roof and door", () => {
  const D = m.DEFAULT_COLOURS;
  assert.deepEqual(D, { walls: "red_brick", roof: "slate", door: "red" });
  assert.equal(m.paintedId("house", D), "house");
  const blue = { walls: "blue_painted", roof: "grey_tiles", door: "white" };
  assert.equal(m.paintedId("house_garage", blue), "house_garage~bp.gt.w");
  assert.deepEqual(m.parsePaintedId("house_garage~bp.gt.w"), { id: "house_garage", colours: blue });
  assert.deepEqual(m.parsePaintedId("house"), { id: "house", colours: D });
  // A wrong code, too many parts, or the default colours written as a code: not an id.
  for (const bad of ["house~zz.gt.w", "house~bp.gt", "house~bp.gt.w.x", "house~rb.sl.r"]) assert.equal(m.parsePaintedId(bad), undefined, bad);
  // Every code is unique in its list.
  for (const list of [m.WALL_COLOURS, m.ROOF_COLOURS, m.DOOR_COLOURS]) {
    const codes = Object.values(list).map((c) => c.code);
    assert.equal(new Set(codes).size, codes.length);
    for (const c of codes) assert.ok(/^[a-z]+$/.test(c), c);
  }
  assert.deepEqual(m.houseColours({ walls: "fieldstone", roof: "lava", door: 3 }), { ...D, walls: "fieldstone" });
  assert.deepEqual(m.houseOptionsFromWords(["walls=oak_wood", "roof=red_clay", "door=black"]).walls, "oak_wood");
  assert.equal(m.paintedBlueprint(HOUSE, D), HOUSE);
  const changed = new Set(["#", "n", "s", "R", "D", "d"]);
  for (const base of [HOUSE, ...Object.values(HOUSE_VARIANTS)])
    for (const walls of Object.keys(m.WALL_COLOURS))
      for (const roof of Object.keys(m.ROOF_COLOURS))
        for (const door of Object.keys(m.DOOR_COLOURS)) {
          const colours = { walls, roof, door };
          const bp = m.paintedBlueprint(base, colours);
          assert.equal(bp.id, m.paintedId(base.id, colours));
          assert.equal(bp.variantOf ?? bp.id, "house");
          assert.deepEqual(bp.layers, base.layers);
          assert.deepEqual(Object.keys(bp.palette).sort(), Object.keys(base.palette).sort());
          for (const [ch, entry] of Object.entries(bp.palette)) if (!changed.has(ch)) assert.deepEqual(entry, base.palette[ch], `${bp.id} ${ch}`);
          // The map is the same: the walls are still walls, the door still a door.
          assert.deepEqual(m.layoutOf(bp, "south"), m.layoutOf(base, "south"), bp.id);
        }
  const white = m.paintedBlueprint(m.HOUSE_GARAGE, { walls: "white_brick", roof: "slate", door: "sage" });
  assert.equal(white.palette["#"].id, "furn:white_masonry");
  assert.equal(white.palette.n.id, "furn:white_roof");
  assert.equal(white.palette.R.id, "furn:white_roof_block");
  assert.equal(white.palette.D.id, "furn:front_door_sage");
  assert.equal(white.palette.d.part, true);
  const tiles = m.paintedBlueprint(HOUSE, { walls: "oak_wood", roof: "grey_tiles", door: "red" });
  assert.equal(tiles.palette.n.id, "minecraft:deepslate_tile_stairs");
  assert.equal(tiles.palette.n.states.weirdo_direction, HOUSE.palette.n.fallback.states.weirdo_direction);
  assert.equal(tiles.palette.s.states.weirdo_direction, HOUSE.palette.s.fallback.states.weirdo_direction);
});

test("colours: every Cooper City block a painted house uses is a real block", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const known = new Set();
  for (const addon of readdirSync(repoRoot)) {
    const dir = join(repoRoot, addon, "packs", "BP", "blocks");
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")))
      known.add(JSON.parse(readFileSync(join(dir, f), "utf8"))["minecraft:block"].description.identifier);
  }
  for (const base of [HOUSE, ...Object.values(HOUSE_VARIANTS)])
    for (const walls of Object.keys(m.WALL_COLOURS))
      for (const roof of Object.keys(m.ROOF_COLOURS))
        for (const door of Object.keys(m.DOOR_COLOURS))
          for (const entry of Object.values(m.paintedBlueprint(base, { walls, roof, door }).palette))
            if (entry.id.startsWith("furn:")) assert.ok(known.has(entry.id), `${entry.id} (${walls}, ${roof}, ${door})`);
});

test("the 2-story house: the House's footprint, map and ground, four layers taller, a staircase you can walk up", () => {
  const two = HOUSE_VARIANTS.house_2;
  const [cols, rows, layers] = sizeOf(two);
  assert.deepEqual([cols, rows, layers], [11, 8, 12]);
  assert.deepEqual(layoutMap(two), layoutMap(HOUSE));
  assert.deepEqual(two.layers[0], HOUSE.layers[0]);
  assert.deepEqual(two.layers.slice(8), HOUSE.layers.slice(4), "the roof is the House's, 4 layers up");
  // Its garage and driveway houses are the 1-story ones with the house taller: same map, same new cells.
  for (const [a, b] of [["house_2_garage", "house_garage"], ["house_2_driveway", "house_driveway"]]) {
    assert.deepEqual(layoutMap(HOUSE_VARIANTS[a]), layoutMap(HOUSE_VARIANTS[b]), a);
    assert.deepEqual(HOUSE_VARIANTS[a].parking, HOUSE_VARIANTS[b].parking);
    for (let l = 0; l < 5; l++)
      for (let r = 0; r < sizeOf(HOUSE_VARIANTS[b])[1]; r++)
        assert.equal(HOUSE_VARIANTS[a].layers[l][r].slice(11), HOUSE_VARIANTS[b].layers[l][r].slice(11), `${a} layer ${l} row ${r}`);
  }
  // Walk up the stairs: from the floor by the table (feet in layer 1) to the landing upstairs (feet in layer 5),
  // one block up per step, with 2 blocks of air for the player all the way.
  const solid = (c, r, l) => !". ".includes(charAt(two, c, r, l));
  const air = (c, r, l) => charAt(two, c, r, l) === ".";
  // Each step (and the landing) has 2 blocks of air above it for the player.
  for (const [c, r, l] of [[9, 3, 1], [9, 4, 2], [9, 5, 3]]) {
    assert.match(two.palette[charAt(two, c, r, l)].id, /oak_stairs/, `the step at ${c},${r},${l}`);
    assert.ok(air(c, r, l + 1) && air(c, r, l + 2), `head room over the step at ${c},${r},${l}`);
  }
  assert.ok(air(9, 6, 5) && air(9, 6, 6), "head room on the landing");
  assert.ok(solid(9, 6, 4), "the landing upstairs");
  assert.ok(air(9, 2, 1) && air(9, 2, 2) && solid(9, 2, 0), "the foot of the stairs is free floor");
  // Every room upstairs is reached from the landing (feet layer 5, walking on layer 4).
  const seen = new Set();
  const todo = [[9, 6]];
  while (todo.length) {
    const [c, r] = todo.pop();
    const key = `${c},${r}`;
    if (seen.has(key) || c < 1 || r < 1 || c > 9 || r > 6) continue;
    if (!air(c, r, 5) && !two.palette[charAt(two, c, r, 5)]?.id.startsWith("furn:")) continue; // walls, the railing
    if (charAt(two, c, r, 4) === ".") continue; // the stairwell
    seen.add(key);
    if (!air(c, r, 5)) continue; // furniture: reached, not walked through
    todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
  }
  for (const id of ["furn:toilet", "furn:bathtub", "furn:sink", "furn:double_bed_blue", "furn:bunk_bed_oak", "furn:single_bed_light_blue"]) {
    const cells = [];
    for (let r = 1; r <= 6; r++) for (let c = 1; c <= 9; c++) if (two.palette[charAt(two, c, r, 5)]?.id === id) cells.push(`${c},${r}`);
    assert.ok(cells.length > 0, `${id} upstairs`);
    assert.ok(cells.some((k) => seen.has(k)), `${id} can't be reached from the landing`);
  }
  // No bed downstairs any more.
  for (let l = 1; l <= 3; l++) for (const row of two.layers[l]) for (const ch of row) assert.ok(!/bed/.test(two.palette[ch]?.id ?? ""), "a bed downstairs");
});
