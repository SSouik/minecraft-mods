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
    const base = id.startsWith("house_2") ? HOUSE_VARIANTS.house_2 : HOUSE;
    assert.deepEqual(bp.kit, base.kit);
    assert.deepEqual(bp.worker, base.worker);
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
    // its windows on the garage side: the kitchen's and the bathroom's
    assert.deepEqual(changed, bp === HOUSE_GARAGE ? ["[14,3,2] > -> #", "[14,8,2] > -> #"] : []);
  }
});

test("the garage: 3 wide inside, its door open 3 wide and 2 high to the driveway, a roof, a car fits", () => {
  for (const [bp, house] of [[HOUSE_GARAGE, HOUSE], [HOUSE_VARIANTS.house_2_garage, HOUSE_VARIANTS.house_2]]) {
    const [hc, hr] = sizeOf(house);
    const [cols, rows, layers] = sizeOf(bp);
    assert.deepEqual([cols, rows, layers], [hc + 4, hr + 3, sizeOf(house)[2]], bp.id);
    const front = hr - 1;
    // Inside (3 columns right of the house, rows 1 to the front) and the door (the front row): air two high on a floor.
    for (let c = hc; c <= hc + 2; c++) {
      for (let r = 1; r <= front; r++) {
        assert.equal(bp.palette[charAt(bp, c, r, 0)]?.id, "minecraft:polished_andesite", `${bp.id}: garage floor [${c},${r}]`);
        for (const l of [1, 2]) assert.equal(charAt(bp, c, r, l), ".", `${bp.id}: garage [${c},${r},${l}] should be open`);
      }
      // the driveway: three rows in front, cleared for the car
      for (let r = hr; r < hr + 3; r++) {
        assert.equal(bp.palette[charAt(bp, c, r, 0)]?.id, "minecraft:gray_concrete", `driveway [${c},${r}]`);
        for (const l of [1, 2]) assert.equal(charAt(bp, c, r, l), ".");
      }
      assert.equal(bp.palette[charAt(bp, c, front, 3)]?.id, "minecraft:white_concrete", "the frame over the door");
      for (let r = 0; r <= front; r++) assert.equal(bp.palette[charAt(bp, c, r, 4)]?.id, "furn:brick_roof_block", `roof [${c},${r}]`);
    }
    // Walls: the house's right wall on the left, its own on the right and at the back.
    for (const l of [1, 2, 3]) {
      for (let r = 0; r <= front; r++) assert.ok(bp.palette[charAt(bp, hc + 3, r, l)], `garage right wall [${hc + 3},${r},${l}]`);
      for (let c = hc - 1; c <= hc + 3; c++) assert.ok(bp.palette[charAt(bp, c, 0, l)], `garage back wall [${c},0,${l}]`);
    }
    // The house's own columns are left alone in front of the house.
    for (let r = hr; r < rows; r++) for (let c = 0; c < hc; c++) for (let l = 0; l < layers; l++) assert.equal(charAt(bp, c, r, l), " ");
  }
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
    "###################",
    "#_____________#___#",
    "#_____________#___#",
    "o_____________#___#",
    "#_____________#___#",
    "#_____________#___o",
    "######___######___#",
    "#____#___#____#___#",
    "o_____________#___#",
    "#____#___#____#___#",
    "##oo###D###oo##___#",
    "               ::: ",
    "               ::: ",
    "               ::: ",
  ]);
  assert.deepEqual(layoutMap(HOUSE_DRIVEWAY), [
    "###############   ",
    "#_____________#:::",
    "#_____________#:::",
    "o_____________o:::",
    "#_____________#:::",
    "#_____________#:::",
    "######___######:::",
    "#____#___#____#:::",
    "o_____________o:::",
    "#____#___#____#:::",
    "##oo###D###oo##:::",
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
  const none = { floors: 1, garage: false, people: 0, kids: 0, genders: "", car: "none", walls: "red_brick", roof: "slate", door: "red" };
  assert.deepEqual(DEFAULT_HOUSE_OPTIONS, none);
  assert.equal(m.MAX_PEOPLE, 6);
  assert.equal(m.maxPeople(1), 4);
  assert.equal(m.maxPeople(2), 6);
  assert.deepEqual(m.parseHouseOptions(undefined), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.parseHouseOptions("not json"), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.parseHouseOptions('{"garage":true,"people":"two","car":"teal"}'), { ...none, garage: true });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 3, kids: 2, car: "random" })), { ...none, people: 3, kids: 2, genders: "???", car: "random" });
  // Too many people, more kids than people, halves: clamped and rounded; a 1-floor house leaves the kids out first.
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 9, kids: 7 })), { ...none, people: 4, kids: 0, genders: "????" });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ floors: 2, people: 9, kids: 7 })), { ...none, floors: 2, people: 6, kids: 2, genders: "??????" });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 2, kids: 3 })), { ...none, people: 2, kids: 2, genders: "??" });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: -1, kids: 1 })), none);
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 1.6, kids: 0.4 })), { ...none, people: 2, genders: "??" });
  // Genders: grown-ups m / w, kids b / g; a wrong one is ?, extra letters are dropped.
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 3, kids: 1, genders: "mwb" })), { ...none, people: 3, kids: 1, genders: "mwb" });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 3, kids: 1, genders: "bWmgg" })), { ...none, people: 3, kids: 1, genders: "?w?" });
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ people: 2, kids: 0, genders: 7 })), { ...none, people: 2, genders: "??" });
  // Saved before the people count: a resident was one grown-up.
  assert.deepEqual(m.parseHouseOptions(JSON.stringify({ garage: false, resident: true, car: "random" })), { ...none, people: 1, genders: "?", car: "random" });
  assert.deepEqual(m.houseOptionsFromWords([]), DEFAULT_HOUSE_OPTIONS);
  assert.deepEqual(m.houseOptionsFromWords(["garage", "RESIDENT", "car=pink", "jetpack"]), { ...none, garage: true, people: 1, genders: "?", car: "pink" });
  assert.deepEqual(m.houseOptionsFromWords(["people=3", "kids=2"]), { ...none, people: 3, kids: 2, genders: "???" });
  // Grown-ups and kids, as the form and its GameTests answer: a man, a woman and a boy.
  assert.deepEqual(m.houseOptionsFromWords(["adults=2", "children=1", "genders=mwb"]), { ...none, people: 3, kids: 1, genders: "mwb" });
  assert.deepEqual(m.houseOptionsFromWords(["kids=2", "adults=0", "genders=gb"]), { ...none, people: 2, kids: 2, genders: "gb" });
  assert.deepEqual(m.houseOptionsFromWords(["adults=4", "kids=4", "floors=2", "genders=mwmwbgbg"]), { ...none, floors: 2, people: 6, kids: 2, genders: "mwmwbg" });
  assert.deepEqual(m.houseOptionsFromWords(["adults=4", "kids=4", "genders=mwmwbgbg"]), { ...none, people: 4, kids: 0, genders: "mwmw" });
  assert.deepEqual(m.houseOptionsFromWords(["adults=9", "kids=1", "floors=2"]), { ...none, floors: 2, people: 5, kids: 1, genders: "?????" });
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

test("genders: the looks are split by gender, the form's defaults, and ? picked at random", () => {
  const all = [...m.LOOKS_BY_GENDER.m, ...m.LOOKS_BY_GENDER.w].sort((a, b) => a - b);
  assert.deepEqual(all, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], "every grown-up look is a man's or a woman's, once");
  assert.deepEqual([...m.LOOKS_BY_GENDER.b, ...m.LOOKS_BY_GENDER.g].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5], "every kid look is a boy's or a girl's, once");
  assert.equal(m.genderOfVariant(2), "w");
  assert.equal(m.genderOfVariant(0), "m");
  assert.equal(m.genderOfVariant(12), "g");
  assert.equal(m.genderOfVariant(13), "b");
  assert.equal(m.genderOfVariant(18), undefined);
  assert.deepEqual([0, 1, 2, 3].map((i) => m.defaultGender(i, false)).join(""), "mwmw");
  assert.deepEqual([0, 1, 2, 3].map((i) => m.defaultGender(i, true)).join(""), "bgbg");
  assert.equal(m.pickGenders("m?b?", 2, () => 0.9), "mwbg");
  assert.equal(m.pickGenders("??", 0, () => 0.1), "mm");
  assert.equal(m.pickGenders("", 0), "");
});

test("the record keeps a house's options; other records stay as they were", () => {
  const lookup = (id) => BLUEPRINTS[id] ?? HOUSE_VARIANTS[id];
  const house = { b: "house_garage", d: "minecraft:overworld", x: 1, y: 64, z: 2, f: "west", o: m.shortOptions({ garage: true, people: 3, kids: 1, genders: "wmg", car: "blue" }) };
  const shop = { b: "coffee_shop", d: "minecraft:overworld", x: 40, y: 64, z: 2, f: "south" };
  const text = m.serializeRecords([house, shop]);
  assert.ok(!text.includes('"o":{}') && text.includes('"o":{"g":1,"p":3,"k":1,"s":"wmg","c":"blue"}'), text);
  const back = m.parseRecords(text, lookup);
  assert.deepEqual(back, [house, shop]);
  assert.deepEqual(m.recordOptions(back[0]), { floors: 1, garage: true, people: 3, kids: 1, genders: "wmg", car: "blue", walls: "red_brick", roof: "slate", door: "red" });
  assert.equal(m.recordOptions(back[1]), undefined);
  // Nonsense in the options is left out, the record stays.
  const odd = m.parseRecords(JSON.stringify([{ ...shop, o: { g: 2, p: 7, k: 9, s: "xyz", c: "teal" } }]), lookup);
  assert.deepEqual(odd[0].o, { p: 6, k: 3 });
  // A house from before genders reads its old residents: nobody chose, any look.
  const before = m.parseRecords(JSON.stringify([{ ...house, o: { g: 1, p: 3, k: 1 } }]), lookup);
  assert.deepEqual(before[0].o, { g: 1, p: 3, k: 1 });
  assert.equal(m.recordOptions(before[0]).genders, "???");
  // A record from before the people count: r = 1 was one person.
  const old = m.parseRecords(JSON.stringify([{ ...shop, o: { g: 1, r: 1 } }]), lookup);
  assert.deepEqual(old[0].o, { g: 1, p: 1 });
  assert.deepEqual(m.recordOptions(old[0]), { floors: 1, garage: true, people: 1, kids: 0, genders: "?", car: null, walls: "red_brick", roof: "slate", door: "red" });
  assert.deepEqual(m.shortOptions({ garage: false, people: 0, kids: 0, genders: "", car: null }), {});
  assert.deepEqual(m.recordOptions({ ...shop, o: m.shortOptions({ garage: false, people: 0, kids: 0, genders: "", car: null }) }), { floors: 1, garage: false, people: 0, kids: 0, genders: "", car: null, walls: "red_brick", roof: "slate", door: "red" });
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

test("the 2-story house: as wide as the House, a row deeper, taller, a staircase a player can walk up", () => {
  const two = HOUSE_VARIANTS.house_2;
  const [cols, rows, layers] = sizeOf(two);
  assert.deepEqual([cols, rows, layers], [15, 12, 12]);
  assert.deepEqual(two.kit, [7, rows - 1, 1], "the kit is the front door");
  // Its garage and driveway houses: the same garage and driveway beside the taller, deeper house.
  for (const [a, b] of [["house_2_garage", "house_garage"], ["house_2_driveway", "house_driveway"]]) {
    const [c2, r2] = sizeOf(HOUSE_VARIANTS[a]);
    const [c1, r1] = sizeOf(HOUSE_VARIANTS[b]);
    assert.deepEqual([c2 - cols, r2 - rows], [c1 - sizeOf(HOUSE)[0], r1 - sizeOf(HOUSE)[1]], `${a}: as much added as to ${b}`);
    assert.deepEqual(HOUSE_VARIANTS[a].stairs, two.stairs, `${a} has the stairs`);
  }
  // Walk up the stairs, from the foot (feet in layer 1) to the landing upstairs (feet in layer 5), straight along a
  // column: one step per layer, the last one in the upstairs floor, no full block to climb.
  const solid = (c, r, l) => !". ".includes(charAt(two, c, r, l));
  const air = (c, r, l) => charAt(two, c, r, l) === ".";
  const { bottom, top } = two.stairs;
  assert.equal(bottom[0], top[0], "a straight staircase");
  assert.ok(air(...bottom) && air(bottom[0], bottom[1], 2) && solid(bottom[0], bottom[1], 0), "the foot of the stairs is free floor");
  assert.ok(solid(top[0], top[1], top[2] - 1) && air(...top) && air(top[0], top[1], top[2] + 1), "the landing upstairs");
  const way = Math.sign(top[1] - bottom[1]);
  const steps = [];
  for (let r = bottom[1] + way; r !== top[1]; r += way) steps.push(r);
  assert.equal(steps.length, top[2] - bottom[2], "one step per layer");
  // A player is 1.8 high and 0.6 wide: stepping up, half of them is still over the cell behind. So over each step and
  // over the cell behind it there are 2 blocks of air above the step's top, for both columns of the stairs.
  steps.forEach((r, i) => {
    const l = bottom[2] + i;
    for (const c of [top[0], top[0] + 1]) {
      assert.match(two.palette[charAt(two, c, r, l)]?.id ?? "", /oak_stairs/, `the step at ${c},${r},${l}`);
      for (const [rr, ll] of [[r, l + 1], [r, l + 2], [r - way, l + 1], [r - way, l + 2]]) assert.ok(air(c, rr, ll), `head room over the step at ${c},${r},${l}: ${c},${rr},${ll} is '${charAt(two, c, rr, ll)}'`);
    }
  });
  // Every room upstairs is reached from the landing: feet in layer 5 on a floor in layer 4, the doorways 2 high.
  const seen = new Set();
  const todo = [[top[0], top[1]]];
  while (todo.length) {
    const [c, r] = todo.pop();
    const key = `${c},${r}`;
    if (seen.has(key) || c < 1 || r < 1 || c > cols - 2 || r > rows - 2) continue;
    if (!solid(c, r, 4)) continue; // the stairwell
    const furniture = !air(c, r, 5) && two.palette[charAt(two, c, r, 5)]?.id.startsWith("furn:");
    if (!furniture && !(air(c, r, 5) && air(c, r, 6))) continue; // walls
    seen.add(key);
    if (furniture) continue; // reached, not walked through
    todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
  }
  for (const id of ["furn:toilet", "furn:bathtub", "furn:sink", "furn:double_bed_blue", "furn:bunk_bed_oak", "furn:single_bed_light_blue", "furn:dresser_oak"]) {
    const cells = [];
    for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) if (two.palette[charAt(two, c, r, 5)]?.id === id) cells.push(`${c},${r}`);
    assert.ok(cells.length > 0, `${id} upstairs`);
    assert.ok(cells.some((k) => seen.has(k)), `${id} can't be reached from the landing`);
  }
  // The kids' room has two beds, and the guest room one: 3 single or bunk beds upstairs besides the double bed.
  let beds = 0;
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) if (/^furn:(bunk|single)_bed/.test(two.palette[charAt(two, c, r, 5)]?.id ?? "") && !two.palette[charAt(two, c, r, 5)].part) beds++;
  assert.equal(beds, 3, "beds upstairs besides the parents'");
  // No bed downstairs any more.
  for (let l = 1; l <= 3; l++) for (const row of two.layers[l]) for (const ch of row) assert.ok(!/bed/.test(two.palette[ch]?.id ?? ""), "a bed downstairs");
});
