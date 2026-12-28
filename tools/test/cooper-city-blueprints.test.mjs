// Cooper City Town build kits: the blueprints (Cooper-City-Core/src/blueprints/) checked against the real packs,
// without the game. Needs `npm run build` first (it loads the compiled blueprints, which import nothing from the game).
//   - every layer map is a rectangle, uses only its palette, and stays within the size an iPad handles
//   - every block and state a blueprint names exists: furn: ones in a Cooper City pack, minecraft: ones in the game's list
//   - multi-block pieces (fridges, doors, beds, wide windows, ...) have their other cells marked as parts, where
//     Core's script will put them
//   - every kit block has a blueprint and every blueprint a kit block; the kit items can't be placed as blocks
//   - the placement map (layout.ts): one tile per column, on the column the builder builds, for all four facings
//   - animal pens (the Animal Farm): inside the footprint, enough free floor, a gate, and no way out for an animal
// The in-game side (the building really rises, in all four directions) is gametest/src/cooper-city-town.ts.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const { BLUEPRINTS, HOUSE_VARIANTS, SELFTEST, SELFTEST_BIG, MAX_SIZE, UNSUPPORTED_STATES, FRONT, CELL_KINDS, sizeOf, charAt, cellOffset, offsetCell, rotateStates, rotateCardinal, kindOf, layoutOf, inLayout, vehiclesOf } = await import(pathToFileURL(compiled).href);, layoutMap, facingFor, inLayout } = await import(pathToFileURL(compiled).href);

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
/** The size limit (Core's MAX_SIZE), written out here too so a change to it is seen: 17 x 17 until 2027-01-01, 12 layers since the House Kit's 2-story house (2026-12-28). */
const MAX = { cols: 24, rows: 24, layers: 12 };
/** The townspeople's jobs (JOBS in Core's townspeople.ts): a building's worker has one of them. */
const JOBS = JSON.parse(`[${/export const JOBS = \[([^\]]+)\]/.exec(readFileSync(join(repoRoot, "Cooper-City-Core", "src", "townspeople.ts"), "utf8"))[1]}]`);

/** furn: blocks of every Cooper City pack: id -> { states: { name: [min, max] | "cardinal" }, components } */
function packBlocks() {
  const blocks = new Map();
  for (const addon of readdirSync(repoRoot).filter((d) => d.startsWith("Cooper-City-"))) {
    const dir = join(repoRoot, addon, "packs", "BP", "blocks");
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const block = readJson(join(dir, f))["minecraft:block"];
      const states = {};
      for (const [name, def] of Object.entries(block.description.states ?? {})) states[name] = [def.values.min, def.values.max];
      for (const trait of Object.values(block.description.traits ?? {})) for (const name of trait.enabled_states ?? []) states[name] = "cardinal";
      blocks.set(block.description.identifier, { states, components: block.components, addon });
    }
  }
  return blocks;
}

/** The game's blocks from @minecraft/vanilla-data: id -> the names of its states. */
function vanillaBlocks() {
  const text = readFileSync(join(repoRoot, "node_modules", "@minecraft", "vanilla-data", "lib", "mojang-block.d.ts"), "utf8");
  const states = new Map([...text.matchAll(/export type (\w+)States = Pick<BlockStateSuperset, ([^>]+)>/g)].map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((s) => s[1])]));
  return new Map([...text.matchAll(/^\s+(\w+) = "(minecraft:\w+)"/gm)].map((m) => [m[2], states.get(m[1]) ?? []]));
}

/** Multi-block shapes from Core's script: [id prefix or exact TV id, cells wide, high, deep, anchored at the top]. */
function multiBlocks() {
  const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "main.ts"), "utf8");
  const table = script.slice(script.indexOf("const MULTI_BLOCKS"), script.indexOf("function bigTvShape"));
  const shapes = [...table.matchAll(/\["(furn:\w+)", (\d+), (\d+), (\d+)\]/g)].map((m) => ({ prefix: m[1], w: +m[2], h: +m[3], d: +m[4], ceiling: false }));
  const sizes = /const BIG_TV_SIZES[^=]*= \{ medium: \[(\d), (\d)\], large: \[(\d), (\d)\], xl: \[(\d), (\d)\] \}/.exec(script);
  assert.ok(shapes.length >= 10 && sizes, "couldn't read MULTI_BLOCKS / BIG_TV_SIZES from Cooper-City-Core/src/main.ts");
  const tv = { medium: [+sizes[1], +sizes[2]], large: [+sizes[3], +sizes[4]], xl: [+sizes[5], +sizes[6]] };
  return (id) => {
    const m = /^furn:(medium|large|xl)_(stand|wall|ceiling)_tv$/.exec(id);
    if (m) return { w: tv[m[1]][0], h: tv[m[1]][1], d: 1, ceiling: m[2] === "ceiling" };
    return shapes.find((s) => id.startsWith(s.prefix));
  };
}

/** The other cells of a multi-block piece, as Core's bigTvPositions() lays them out: [col, row, layer] in the blueprint. */
function otherCells(shape, [col, row, layer], dir) {
  const f = FRONT[dir];
  const right = { x: f.z, z: -f.x }; // the right hand of someone looking at its front
  const ac = Math.floor((shape.w - 1) / 2), ar = shape.ceiling ? shape.h - 1 : 0;
  const cells = [];
  for (let k = 0; k < shape.d; k++)
    for (let r = 0; r < shape.h; r++)
      for (let c = 0; c < shape.w; c++) {
        if (k === 0 && c === ac && r === ar) continue;
        // blueprint columns run east (+x), rows south (+z) for a building facing south
        cells.push([col + right.x * (c - ac) - f.x * k, row + right.z * (c - ac) - f.z * k, layer + r - ar]);
      }
  return cells;
}

// The kits' buildings, and the House with a garage or a driveway (its options: src/blueprints/house-options.ts).
const all = [...Object.values(BLUEPRINTS), ...Object.values(HOUSE_VARIANTS)];
const eachCell = (bp, fn) => {
  const [cols, rows, layers] = sizeOf(bp);
  for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(charAt(bp, c, r, l), [c, r, l]);
};

test("there is a blueprint for every kit", () => {
  assert.deepEqual(Object.keys(BLUEPRINTS).sort(), ["animal_farm", "bank", "coffee_shop", "farm", "grocery_store", "house", "police_station"]);
  for (const [id, bp] of Object.entries(BLUEPRINTS)) assert.equal(bp.id, id);
});

test("the Farm Kit became the Crop Farm Kit in name only: its ids stay, so placed kits and saved builds keep working", () => {
  assert.equal(BLUEPRINTS.farm.name, "Crop Farm");
  assert.equal(BLUEPRINTS.animal_farm.name, "Animal Farm");
  const town = join(repoRoot, "Cooper-City-Town", "packs");
  for (const kind of ["blocks", "items", "recipes"]) assert.ok(existsSync(join(town, "BP", kind, "kit_farm.json")), `Cooper-City-Town lost ${kind}/kit_farm.json`);
  assert.equal(readJson(join(town, "BP", "blocks", "kit_farm.json"))["minecraft:block"].description.identifier, "furn:kit_farm");
  assert.equal(readJson(join(town, "BP", "items", "kit_farm.json"))["minecraft:item"].description.identifier, "furn:kit_farm");
  const names = Object.fromEntries(readFileSync(join(town, "RP", "texts", "en_US.lang"), "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => l.split("=")));
  assert.equal(names["tile.furn:kit_farm.name"], "Crop Farm Kit");
  assert.equal(names["tile.furn:kit_animal_farm.name"], "Animal Farm Kit");
  // Two kits must not share a recipe.
  const recipes = Object.keys(BLUEPRINTS).map((id) => {
    const r = readJson(join(town, "BP", "recipes", `kit_${id}.json`))["minecraft:recipe_shaped"];
    return r.pattern.map((row) => [...row].map((ch) => JSON.stringify(r.key[ch] ?? null)).join()).join("/");
  });
  assert.equal(new Set(recipes).size, recipes.length, "two kits have the same recipe");
});

test("layer maps are rectangles, use only their palette and fit the size limit", () => {
  assert.deepEqual({ ...MAX_SIZE }, MAX, "Core's MAX_SIZE");
  for (const bp of [...all, SELFTEST, SELFTEST_BIG]) {
    const [cols, rows, layers] = sizeOf(bp);
    assert.ok(cols <= MAX.cols && rows <= MAX.rows && layers <= MAX.layers, `${bp.id}: ${cols} x ${rows} x ${layers} is over ${MAX.cols} x ${MAX.rows} x ${MAX.layers}`);
    for (const [l, layer] of bp.layers.entries()) {
      assert.equal(layer.length, rows, `${bp.id} layer ${l}: ${layer.length} rows, not ${rows}`);
      for (const [r, row] of layer.entries()) assert.equal(row.length, cols, `${bp.id} layer ${l} row ${r}: ${row.length} columns, not ${cols}`);
    }
    const used = new Set();
    eachCell(bp, (ch, cell) => {
      used.add(ch);
      assert.ok(ch === "." || ch === " " || bp.palette[ch], `${bp.id} [${cell}]: '${ch}' isn't in the palette`);
    });
    for (const ch of Object.keys(bp.palette)) assert.ok(used.has(ch) && ch.length === 1 && ch !== "." && ch !== " ", `${bp.id}: palette entry '${ch}' is never used (or isn't one character)`);
  }
});

test("the kit stands in the front row on the ground layer's level, and the worker has room to stand", () => {
  for (const bp of all) {
    const [, rows, layers] = sizeOf(bp);
    const [kc, kr, kl] = bp.kit;
    assert.equal(kl, 1, `${bp.id}: the kit is on layer 1 (layer 0 replaces the ground under it)`);
    assert.ok(bp.palette[charAt(bp, kc, kr, 1)], `${bp.id}: the kit cell [${bp.kit}] has no block (put the door or gate there)`);
    // Nobody can stand in front of the kit inside the building: rows in front of the kit are empty at body height.
    for (let r = kr + 1; r < rows; r++) for (const l of [1, 2]) assert.ok(!bp.palette[charAt(bp, kc, r, l)], `${bp.id}: [${kc},${r},${l}] is in front of the kit, where the player stands`);
    assert.ok(layers > 2);
    const [wc, wr, wl] = bp.worker.spot;
    assert.ok(JOBS.includes(bp.worker.job), `${bp.id}: worker job ${bp.worker.job} isn't one of Cooper City Life's jobs (${JOBS.join(", ")})`);
    assert.equal(charAt(bp, wc, wr, wl), ".", `${bp.id}: the worker spot [${bp.worker.spot}] must be an empty cell`);
    assert.ok(!bp.palette[charAt(bp, wc, wr, wl + 1)], `${bp.id}: no head room above the worker spot`);
    assert.ok(bp.palette[charAt(bp, wc, wr, wl - 1)], `${bp.id}: nothing to stand on under the worker spot`);
  }
});

test("every block and state exists: furn: in a Cooper City pack, minecraft: in the game; stand-ins are vanilla", () => {
  const furn = packBlocks();
  const vanilla = vanillaBlocks();
  assert.ok(furn.size > 500 && vanilla.size > 1000, `read ${furn.size} furn: blocks and ${vanilla.size} game blocks`);
  const problems = [];
  const check = (where, spec) => {
    for (const name of Object.keys(spec.states ?? {})) if (UNSUPPORTED_STATES.includes(name)) problems.push(`${where}: ${spec.id} uses ${name}, which rotateStates() can't turn`);
    if (spec.id.startsWith("furn:")) {
      const block = furn.get(spec.id);
      if (!block) return problems.push(`${where}: ${spec.id} is in no Cooper City pack`);
      for (const [name, value] of Object.entries(spec.states ?? {})) {
        const def = block.states[name];
        if (!def) problems.push(`${where}: ${spec.id} has no state ${name}`);
        else if (def === "cardinal" ? !["north", "east", "south", "west"].includes(value) : !(Number.isInteger(value) && value >= def[0] && value <= def[1])) problems.push(`${where}: ${spec.id} ${name} can't be ${value}`);
      }
    } else {
      const states = vanilla.get(spec.id);
      if (!states) return problems.push(`${where}: ${spec.id} isn't a block of the game`);
      for (const name of Object.keys(spec.states ?? {})) if (!states.includes(name)) problems.push(`${where}: ${spec.id} has no state ${name}`);
    }
  };
  for (const bp of all) {
    check(`${bp.id} foundation`, bp.foundation);
    if (!bp.foundation.id.startsWith("minecraft:")) problems.push(`${bp.id}: the foundation must be a block of the game`);
    for (const [ch, entry] of Object.entries(bp.palette)) {
      check(`${bp.id} '${ch}'`, entry);
      if (entry.fallback) {
        check(`${bp.id} '${ch}' stand-in`, entry.fallback);
        if (!entry.fallback.id.startsWith("minecraft:")) problems.push(`${bp.id} '${ch}': the stand-in ${entry.fallback.id} must be a block of the game`);
        if (entry.id.startsWith("minecraft:")) problems.push(`${bp.id} '${ch}': ${entry.id} is in every world, it needs no stand-in`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("multi-block pieces: the cells Core's script fills are marked as parts, and only those", () => {
  const shapeOf = multiBlocks();
  const problems = [];
  for (const bp of all) {
    const expected = new Map(); // "c,r,l" -> id
    eachCell(bp, (ch, cell) => {
      const entry = bp.palette[ch];
      if (!entry || entry.part) return;
      const shape = shapeOf(entry.id);
      if (!shape) return;
      const dir = entry.states?.["minecraft:cardinal_direction"];
      if (!dir) return problems.push(`${bp.id} [${cell}]: ${entry.id} is a multi-block piece and needs a facing`);
      for (const other of otherCells(shape, cell, dir)) {
        if (expected.has(String(other))) problems.push(`${bp.id} [${other}]: two multi-block pieces overlap`);
        expected.set(String(other), entry.id);
      }
    });
    eachCell(bp, (ch, cell) => {
      const entry = bp.palette[ch];
      const want = expected.get(String(cell));
      if (entry?.part) {
        if (want !== entry.id) problems.push(`${bp.id} [${cell}]: '${ch}' is a part of ${entry.id}, but ${want ? `${want} reaches here` : "no anchor reaches here"}`);
        if (!shapeOf(entry.id)) problems.push(`${bp.id} '${ch}': ${entry.id} isn't a multi-block piece`);
      } else if (want) problems.push(`${bp.id} [${cell}]: ${want} needs this cell (mark it part("${want}")), it has '${ch}'`);
      expected.delete(String(cell));
    });
    for (const [cell, id] of expected) problems.push(`${bp.id} [${cell}]: ${id} reaches outside the blueprint`);
  }
  assert.deepEqual(problems, []);
});

test("every kit block has a blueprint and every blueprint a kit block, item and recipe", () => {
  const kits = [...packBlocks()].filter(([, b]) => b.components["furn:build_kit"]).map(([id]) => id).sort();
  assert.deepEqual(kits, Object.keys(BLUEPRINTS).map((id) => `furn:kit_${id}`).sort());
  for (const id of Object.keys(BLUEPRINTS)) for (const kind of ["items", "recipes"]) assert.ok(existsSync(join(repoRoot, "Cooper-City-Town", "packs", "BP", kind, `kit_${id}.json`)), `Cooper-City-Town has no ${kind}/kit_${id}.json`);
});

test("kit items are placed by looking: their block_placer can't put the kit block down", () => {
  for (const id of Object.keys(BLUEPRINTS)) {
    const placer = readJson(join(repoRoot, "Cooper-City-Town", "packs", "BP", "items", `kit_${id}.json`))["minecraft:item"].components["minecraft:block_placer"];
    // Still the block's own item (old kit blocks drop it, same id), but with nothing in the world to use it on.
    assert.equal(placer.block, `furn:kit_${id}`);
    assert.equal(placer.replace_block_item, true);
    assert.deepEqual(placer.use_on, ["minecraft:structure_void"], `kit_${id}: without use_on a tap puts the kit block down`);
  }
});

// ===== the placement map (Core's src/blueprints/layout.ts, drawn by src/kitplacer.ts) =====
/** Where a cell [columns right of the kit, rows in front of the kit] is for a building facing each way: [x, z]. The tests' own table, not Core's maths. */
const TURN = {
  south: (dc, dr) => [dc, dr],
  west: (dc, dr) => [0 - dr, dc],
  north: (dc, dr) => [0 - dc, 0 - dr],
  east: (dc, dr) => [dr, 0 - dc],
};
const FACINGS = ["north", "east", "south", "west"];

test("placement map: one tile per column, exactly on the column the builder builds, for all four facings", () => {
  for (const bp of [...Object.values(BLUEPRINTS), SELFTEST]) {
    const [cols, rows, layers] = sizeOf(bp);
    const kinds = layoutOf(bp, "south").map((c) => c.kind);
    for (const to of FACINGS) {
      const cells = layoutOf(bp, to);
      // Columns left alone in every layer (" " all the way up, like the corners beside the Bank's porch) are not on the map.
      let built = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (inLayout(bp, c, r)) built++;
      assert.equal(cells.length, built, `${bp.id} facing ${to}: one tile per column`);
      assert.equal(new Set(cells.map((c) => `${c.x},${c.z}`)).size, cells.length, `${bp.id} facing ${to}: two tiles on the same block`);
      assert.deepEqual(cells.map((c) => c.kind), kinds, `${bp.id}: turning the building must not change what a tile is`);
      for (const c of cells) {
        assert.deepEqual([c.x, c.z], TURN[to](c.col - bp.kit[0], c.row - bp.kit[1]), `${bp.id} facing ${to}: tile [${c.col},${c.row}]`);
        // The builder puts the block of [col, row, layer] at the kit + cellOffset(): the same column for every layer.
        for (let layer = 0; layer < layers; layer++) {
          const o = cellOffset(bp, [c.col, c.row, layer], to);
          assert.deepEqual([o.x, o.z], [c.x, c.z], `${bp.id} facing ${to}: tile [${c.col},${c.row}] isn't where layer ${layer} is built`);
        }
        assert.ok(CELL_KINDS.includes(c.kind));
      }
      // The kit is the door, drawn on the block the player looks at.
      const kit = cells.find((c) => c.x === 0 && c.z === 0);
      assert.deepEqual([kit.col, kit.row, kit.kind], [bp.kit[0], bp.kit[1], "door"], `${bp.id} facing ${to}: the kit's tile`);
      // The outline: a bar per outer side, each pointing at a block outside the footprint.
      const inside = new Set(cells.map((c) => `${c.x},${c.z}`));
      const bars = cells.flatMap((c) => c.edges.map((e) => [c, e]));
      assert.equal(bars.length, 2 * (cols + rows), `${bp.id} facing ${to}: outline bars`);
      for (const [c, e] of bars) {
        assert.equal(Math.abs(e.x) + Math.abs(e.z), 1);
        assert.ok(!inside.has(`${c.x + e.x},${c.z + e.z}`), `${bp.id} facing ${to}: the outline bar of [${c.col},${c.row}] points inside`);
      }
      // An outline bar on every side whose neighbour is off the map (outside the footprint, or a column left alone).
      const onMap = (col, row) => col >= 0 && col < cols && row >= 0 && row < rows && inLayout(bp, col, row);
      for (const c of cells) {
        const open = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dc, dr]) => !onMap(c.col + dc, c.row + dr)).length;
        assert.equal(c.edges.length, open, `${bp.id} facing ${to}: outline bars of [${c.col},${c.row}]`);
      }
    }
  }
});

test("placement map: what a tile is comes from the blueprint (doors, windows, walls, floors, paths, fields, water)", () => {
  const idsOf = (bp, col, row, layers) => layers.map((l) => bp.palette[charAt(bp, col, row, l)]?.id ?? "");
  const problems = [];
  for (const bp of Object.values(BLUEPRINTS)) {
    const [cols, rows] = sizeOf(bp);
    const seen = new Set();
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const kind = kindOf(bp, col, row);
        seen.add(kind);
        const [ground, body, above, top] = idsOf(bp, col, row, [0, 1, 2, 3]);
        const where = `${bp.id} [${col},${row}] is ${kind}:`;
        const isKit = col === bp.kit[0] && row === bp.kit[1];
        if (/door|fence_gate/.test(body + above) !== (kind === "door") && !isKit) problems.push(`${where} doors and gates, and only those, are doors (${body} / ${above})`);
        if (kind === "window" && !/window|glass/.test(body + above + top)) problems.push(`${where} no window there`);
        if (kind === "wall" && !body) problems.push(`${where} nothing stands there`);
        if (kind === "water" && !/water/.test(ground)) problems.push(`${where} the ground is ${ground}`);
        if (kind === "field" && !/farmland/.test(ground)) problems.push(`${where} the ground is ${ground}`);
        // Paths, and since 2026-12-28 the concrete of parking spots and fire station bays.
        if (kind === "path" && !/grass_path|_concrete$/.test(ground)) problems.push(`${where} the ground is ${ground}`);
        if (kind === "floor" && (!ground || /grass_block|dirt/.test(ground))) problems.push(`${where} the ground is ${ground || "left alone"}`);
        // A fence, a brick or plank wall on the edge of the footprint is never shown as open ground.
        const edge = col === 0 || row === 0 || col === cols - 1 || row === rows - 1;
        if (edge && /masonry|fence$|brick_block|planks$/.test(body) && !["wall", "door", "window"].includes(kind)) problems.push(`${where} a ${body} on the edge should be a wall`);
      }
    const expected = { farm: ["door", "window", "wall", "floor", "path", "field", "water", "yard"], animal_farm: ["door", "window", "wall", "floor", "path", "water", "pen", "yard"] }[bp.id] ?? ["door", "window", "wall", "floor"];
    for (const kind of expected) if (!seen.has(kind)) problems.push(`${bp.id}: no ${kind} tile at all`);
    // Pen tiles are the pens' floor boxes, and nothing else is a pen.
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const inPen = (bp.animals ?? []).some((a) => col >= a.from[0] && col <= a.to[0] && row >= a.from[1] && row <= a.to[1]);
        if ((kindOf(bp, col, row) === "pen") !== inPen) problems.push(`${bp.id} [${col},${row}] is ${kindOf(bp, col, row)}, ${inPen ? "but it is in a pen" : "but no pen is there"}`);
      }
  }
  assert.deepEqual(problems, []);
  // The Crop Farm, as the map shows it (D door or gate, o window, # wall or fence, _ floor, : path, f field, ~ water, . yard).
  assert.deepEqual(layoutMap(BLUEPRINTS.farm), [
    "#######################",
    "#####o####....#######.#",
    "##_______#....o_____o.#",
    "##_______#....#_____#.#",
    "#o_______o....o_____o.#",
    "##_______#....#_____#.#",
    "#o_______o....##___##.#",
    "##_______#......:.....#",
    "##oo#D#oo#......:.....#",
    "#....:..........:.....#",
    "#....::::::::::::.....#",
    "#..........:..........#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#ffff~ffff.:.ffff~ffff#",
    "#..........:..........#",
    "###########D###########",
  ]);
  // The Animal Farm (p = a pen's floor): farmhouse and barn at the back, the cows' and the sheep's pens on the left,
  // the pond, then the pigs' and the chickens' pens on the right. Every pen has a gate (D).
  assert.deepEqual(layoutMap(BLUEPRINTS.animal_farm), [
    "####o############o######",
    "#_______#..#___________#",
    "#_______#..####_____####",
    "o_______o..o___________o",
    "#_______#..####_____####",
    "o_______o..o___________o",
    "#_______#..####_____####",
    "#oo#D#oo#..#___________#",
    "....:......#####___#####",
    "#...::::::::::::::::...#",
    "#########:..~~~~~..:...#",
    "#ppppppp#:..~~~~~..:...#",
    "#ppppppp#:..~~~~~..:...#",
    "#pppppppD:.........:...#",
    "#ppppppp#:.........:...#",
    "#ppppppp#:#########D####",
    "#ppppppp#:#ppppp#pppppp#",
    "#########:#ppppp#pppppp#",
    "#ppppppp#:#ppppp#pppppp#",
    "#ppppppp#:Dppppp#pppppp#",
    "#pppppppD:#ppppp#pppppp#",
    "#ppppppp#:#ppppp#pppppp#",
    "#ppppppp#:#ppppp#pppppp#",
    "#########D##############",
  ]);
  // Furniture against a wall is floor, not wall (the house's fireplace and kitchen along the back wall).
  assert.equal(layoutMap(BLUEPRINTS.house)[1], "#_________#");
});

test("placement map: the front faces the player, a sneak tap turns it a quarter clockwise", () => {
  // yaw: 0 = looking south, 90 = west, 180 / -180 = north, -90 = east
  assert.equal(facingFor(180), "south");
  assert.equal(facingFor(-180), "south");
  assert.equal(facingFor(0), "north");
  assert.equal(facingFor(90), "east");
  assert.equal(facingFor(-90), "west");
  assert.equal(facingFor(-50), "west");
  assert.equal(facingFor(-40), "north");
  assert.equal(facingFor(359), "north");
  assert.deepEqual([0, 1, 2, 3, 4].map((turns) => facingFor(180, turns)), ["south", "west", "north", "east", "south"]);
});

test("placement map: the particle and its texture are in Core, the script sets every variable it uses, and the biggest map fits the cap", () => {
  const rp = join(repoRoot, "Cooper-City-Core", "packs", "RP");
  const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "kitplacer.ts"), "utf8");
  const id = /const PARTICLE = "([^"]+)"/.exec(script)?.[1];
  const file = join(rp, "particles", "kit_grid.json");
  const effect = readJson(file).particle_effect;
  assert.equal(effect.description.identifier, id);
  assert.ok(existsSync(join(rp, `${effect.description.basic_render_parameters.texture}.png`)), "the particle's texture is missing: run Cooper-City-Core/art/make-textures.mjs");
  const used = new Set([...readFileSync(file, "utf8").matchAll(/variable\.(\w+)/g)].map((m) => m[1]));
  const set = new Set([...script.matchAll(/set(?:Float|ColorRGBA)\("variable\.(\w+)"/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), [...set].sort(), "the particle's variables and the ones kitplacer.ts sets");
  const cap = Number(/const MAX_PARTICLES = (\d+);/.exec(script)?.[1]);
  const count = (bp) => layoutOf(bp, "south").reduce((n, c) => n + 1 + c.edges.length, 0);
  assert.equal(count(BLUEPRINTS.farm), 23 * 22 + 2 * (23 + 22)); // 596
  assert.equal(count(BLUEPRINTS.animal_farm), 24 * 24 + 2 * (24 + 24)); // 672: the Animal Farm is as big as a kit may be
  assert.deepEqual(sizeOf(SELFTEST_BIG), [MAX.cols, MAX.rows, MAX.layers], "the GameTests' big test hall is exactly the biggest size allowed");
  assert.equal(count(SELFTEST_BIG), 24 * 24 + 2 * (24 + 24)); // 672, the biggest map there can be
  for (const bp of Object.values(BLUEPRINTS)) assert.ok(count(bp) <= cap, `${bp.id}: ${count(bp)} particles, the cap is ${cap}`);
  assert.ok(MAX.cols * MAX.rows + 2 * (MAX.cols + MAX.rows) <= cap, "the biggest blueprint allowed doesn't fit the cap");
});

// ===== animal pens (Blueprint.animals): the animals a finished farm brings must stay in =====
/**
 * Walks a pen like an animal would and says what is wrong with it. An animal stands on top of a block with air above
 * it; it walks to any of the 8 cells around (down any drop) and jumps up at most JUMP blocks. A fence, gate or wall
 * is 1.5 blocks high, so from the ground it can't be climbed, but from a block next to it (hay, a barrel) it can.
 * Everything else counts as a full block (flowers too: stricter than the game, never laxer).
 */
const JUMP = 1.25;
function penProblems(bp, pen) {
  const [cols, rows, layers] = sizeOf(bp);
  const problems = [];
  const [c0, r0, l0] = pen.from, [c1, r1, l1] = pen.to;
  const where = `${bp.id} pen ${pen.pen}`;
  if (!(c0 <= c1 && r0 <= r1 && l0 === l1 && l0 === bp.kit[2])) return [`${where}: from [${pen.from}] to [${pen.to}] must be a box on the kit's layer, from the back left to the front right`];
  if (c0 < 1 || r0 < 1 || c1 > cols - 2 || r1 > rows - 2) return [`${where}: the box must be inside the footprint with room for a fence around it`];
  if (!/^minecraft:\w+$/.test(pen.type) || !(Number.isInteger(pen.count) && pen.count >= 1)) problems.push(`${where}: ${pen.count} x ${pen.type}`);
  const solid = (c, r, l) => bp.palette[charAt(bp, c, r, l)];
  const inBox = (c, r) => c >= c0 && c <= c1 && r >= r0 && r <= r1;
  // Free floor: ground to stand on (not water), and two blocks of air (a cow is taller than one).
  let free = 0;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solid(c, r, l0 - 1) && !/water/.test(solid(c, r, l0 - 1).id) && !solid(c, r, l0) && !solid(c, r, l0 + 1)) free++;
  if (free < 9 || free < 4 * pen.count) problems.push(`${where}: only ${free} free floor cells (at least 9, and 4 an animal)`);
  // A gate on its edge, so the farmer gets in.
  let gates = 0;
  for (let r = r0 - 1; r <= r1 + 1; r++) for (let c = c0 - 1; c <= c1 + 1; c++) if (!inBox(c, r) && /fence_gate/.test(solid(c, r, l0)?.id ?? "")) gates++;
  if (gates < 1) problems.push(`${where}: no gate`);
  /** The heights an animal can stand at in a column (the top of each block with air above it). */
  const tops = (c, r) => {
    const out = [];
    for (let l = 0; l < layers; l++) {
      const entry = solid(c, r, l);
      if (entry && !solid(c, r, l + 1)) out.push(l + 1 + (/fence|_wall$/.test(entry.id) ? 0.5 : 0));
    }
    return out;
  };
  const seen = new Set();
  const todo = [];
  const visit = (c, r, h) => {
    const key = `${c},${r},${h}`;
    if (seen.has(key)) return;
    seen.add(key);
    todo.push([c, r, h]);
  };
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!solid(c, r, l0)) visit(c, r, l0);
  const out = new Set();
  while (todo.length > 0) {
    const [c, r, h] = todo.pop();
    if (!inBox(c, r)) out.add(`[${c},${r}]`);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc, nr = r + dr;
        if ((dc === 0 && dr === 0) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        for (const top of tops(nc, nr)) if (top <= h + JUMP) visit(nc, nr, top);
      }
  }
  if (out.size > 0) problems.push(`${where}: an animal can get out, to ${[...out].slice(0, 6).join(" ")}${out.size > 6 ? ` and ${out.size - 6} more columns` : ""}`);
  return problems;
}

test("animal pens: inside the footprint, enough free floor, a gate, fenced so no animal gets out; the worker stands outside", () => {
  const farm = BLUEPRINTS.animal_farm;
  assert.deepEqual(farm.animals.map((a) => `${a.pen}: ${a.count} x ${a.type}`).sort(), ["chickens: 2 x minecraft:chicken", "cows: 2 x minecraft:cow", "pigs: 2 x minecraft:pig", "sheep: 2 x minecraft:sheep"]);
  assert.equal(farm.worker.job, "farmer");
  for (const bp of all) {
    const pens = bp.animals ?? [];
    assert.deepEqual(pens.flatMap((pen) => penProblems(bp, pen)), []);
    assert.equal(new Set(pens.map((a) => a.pen)).size, pens.length, `${bp.id}: two pens with the same name`);
    const cells = pens.flatMap((a) => { const list = []; for (let r = a.from[1]; r <= a.to[1]; r++) for (let c = a.from[0]; c <= a.to[0]; c++) list.push(`${c},${r}`); return list; });
    assert.equal(new Set(cells).size, cells.length, `${bp.id}: two pens overlap`);
    assert.ok(!cells.includes(`${bp.worker.spot[0]},${bp.worker.spot[1]}`), `${bp.id}: the worker spot is inside a pen`);
    if (pens.length > 0) assert.equal(charAt(bp, bp.worker.spot[0], bp.worker.spot[1], 0), ":", `${bp.id}: the farmer stands on the path`);
  }
  // The check itself: a pen with a hole, with a hay bale by the fence, without a gate, or too small is reported.
  const broken = (edit) => {
    const layers = farm.layers.map((layer) => [...layer]);
    edit((col, row, layer, ch) => { layers[layer][row] = layers[layer][row].slice(0, col) + ch + layers[layer][row].slice(col + 1); });
    return { ...farm, layers };
  };
  const cows = farm.animals.find((a) => a.pen === "cows");
  // The cows' gate: in the fence on the right of their pen.
  const gc = cows.to[0] + 1;
  const gr = [...Array(cows.to[1] - cows.from[1] + 1).keys()].map((i) => cows.from[1] + i).find((r) => charAt(farm, gc, r, 1) === "E") ?? -1;
  assert.match(charAt(farm, gc, gr, 1), /E/, "the cows' gate moved: update this test");
  assert.match(penProblems(broken((set) => set(gc, gr - 1, 1, ".")), cows).join(), /an animal can get out/, "a gap in the fence");
  assert.match(penProblems(broken((set) => set(cows.to[0], cows.from[1], 1, "H")), cows).join(), /an animal can get out/, "a hay bale next to the fence");
  assert.match(penProblems(broken((set) => set(gc, gr, 1, "|")), cows).join(), /no gate/);
  assert.match(penProblems(farm, { ...cows, to: [cows.from[0] + 1, cows.from[1] + 2, 1] }).join(), /only 6 free floor cells/);
  assert.match(penProblems(farm, { ...cows, to: [sizeOf(farm)[0], cows.to[1], 1] }).join(), /inside the footprint/);
  // The chickens' coop is hay with a roof on it: with the roof off, a chicken hops on the hay and over the fence.
  const chickens = farm.animals.find((a) => a.pen === "chickens");
  assert.deepEqual(penProblems(farm, chickens), []);
  assert.match(penProblems(broken((set) => { set(21, 22, 2, "."); set(22, 22, 2, "."); }), chickens).join(), /an animal can get out/, "the coop without its roof");
});

test("turning: directions, stairs, barrels and logs follow the building; four quarter turns come back", () => {
  assert.equal(rotateCardinal("south", "west"), "west");
  assert.equal(rotateCardinal("east", "west"), "south");
  assert.equal(rotateCardinal("north", "east"), "west");
  // stairs with the high side north (3), on a building turned to face west: the high side is east (0)
  assert.deepEqual(rotateStates({ weirdo_direction: 3, upside_down_bit: false }, "west"), { weirdo_direction: 0, upside_down_bit: false });
  assert.deepEqual(rotateStates({ facing_direction: 3 }, "west"), { facing_direction: 4 });
  assert.deepEqual(rotateStates({ facing_direction: 1 }, "east"), { facing_direction: 1 });
  assert.deepEqual(rotateStates({ pillar_axis: "x" }, "east"), { pillar_axis: "z" });
  assert.deepEqual(rotateStates({ pillar_axis: "x" }, "north"), { pillar_axis: "x" });
  assert.deepEqual(rotateStates({ "minecraft:cardinal_direction": "east", "furn:on": 1 }, "south"), { "minecraft:cardinal_direction": "east", "furn:on": 1 });
  const bp = BLUEPRINTS.house;
  // The kit is the front door: the back wall is behind it, the right-hand wall to the right of someone facing the door.
  assert.deepEqual(cellOffset(bp, [5, 0, 1], "south"), { x: 0, y: 0, z: -7 });
  assert.deepEqual(cellOffset(bp, [5, 0, 1], "west"), { x: 7, y: 0, z: 0 });
  assert.deepEqual(cellOffset(bp, [10, 7, 3], "south"), { x: 5, y: 2, z: 0 });
  assert.deepEqual(cellOffset(bp, [10, 7, 3], "north"), { x: -5, y: 2, z: 0 });
  assert.deepEqual(cellOffset(bp, [10, 7, 3], "east"), { x: 0, y: 2, z: -5 });
  for (const to of ["north", "east", "south", "west"]) for (const cell of [[0, 0, 0], [10, 7, 7], [3, 5, 2]]) assert.deepEqual(offsetCell(bp, cellOffset(bp, cell, to), to), cell);
});

// ===== parked vehicles (Blueprint.vehicles, 2026-12-28: the police car, the fire truck) =====
/** Half the length and width of Cooper City Cars' vehicles, from Core's cars.ts. */
function carSizes() {
  const cars = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "cars.ts"), "utf8");
  return new Map([...cars.matchAll(/"(furn:\w+)": \{[^}]*halfLength: ([\d.]+), halfWidth: ([\d.]+)/g)].map((m) => [m[1], { half: +m[2], side: +m[3] }]));
}

test("parked vehicles are Cooper City cars on a clear spot inside the footprint, and turn with the building", () => {
  const sizes = carSizes();
  const problems = [];
  for (const bp of all) {
    const [cols, rows] = sizeOf(bp);
    for (const v of bp.vehicles ?? []) {
      const size = sizes.get(v.type);
      if (!size) { problems.push(`${bp.id}: ${v.type} isn't a car of Cooper City Cars`); continue; }
      // The car's box, in cells: along its facing (rows for north / south) half its length, across it half its width.
      const alongRows = v.facing === "north" || v.facing === "south";
      const [hc, hr] = alongRows ? [size.side, size.half] : [size.half, size.side];
      const [cx, cy, layer] = v.at;
      for (let r = Math.floor(cy - hr + 0.5); r <= Math.floor(cy + hr - 0.5 + 0.999); r++)
        for (let c = Math.floor(cx - hc + 0.5); c <= Math.floor(cx + hc - 0.5 + 0.999); c++) {
          if (c < 0 || r < 0 || c >= cols || r >= rows) { problems.push(`${bp.id}: ${v.type} sticks out of the footprint at [${c},${r}]`); continue; }
          for (const l of [layer, layer + 1]) if (charAt(bp, c, r, l) !== ".") problems.push(`${bp.id}: ${v.type} has '${charAt(bp, c, r, l)}' in its way at [${c},${r},${l}]`);
          if (!bp.palette[charAt(bp, c, r, layer - 1)]) problems.push(`${bp.id}: ${v.type} has no ground under it at [${c},${r}]`);
        }
    }
  }
  assert.deepEqual(problems, []);
  // Turned with the building: the police car's nose points the building's way, and it stays on its spot.
  const bp = BLUEPRINTS.police_station;
  for (const to of FACINGS) {
    const [car] = vehiclesOf(bp, { x: 0, y: 0, z: 0 }, to);
    const [dx, dz] = TURN[to](bp.vehicles[0].at[0] - bp.kit[0], bp.vehicles[0].at[1] - bp.kit[1]);
    assert.deepEqual([car.location.x, car.location.z], [dx + 0.5, dz + 0.5], `facing ${to}`);
    assert.equal(car.facing, to, "a car parked nose to the street faces the way the building does");
    assert.equal(car.yaw, { south: 0, west: 90, north: 180, east: -90 }[to]);
  }
});
