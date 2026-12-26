// Cooper City Town build kits: the blueprints (Cooper-City-Core/src/blueprints/) checked against the real packs,
// without the game. Needs `npm run build` first (it loads the compiled blueprints, which import nothing from the game).
//   - every layer map is a rectangle, uses only its palette, and stays within the size an iPad handles
//   - every block and state a blueprint names exists: furn: ones in a Cooper City pack, minecraft: ones in the game's list
//   - multi-block pieces (fridges, doors, beds, wide windows, ...) have their other cells marked as parts, where
//     Core's script will put them
//   - every kit block has a blueprint and every blueprint a kit block; the kit items can't be placed as blocks
//   - the placement map (layout.ts): one tile per column, on the column the builder builds, for all four facings
// The in-game side (the building really rises, in all four directions) is gametest/src/cooper-city-town.ts.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "blueprints", "index.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/blueprints/index.js is missing: run npm run build first");
const { BLUEPRINTS, SELFTEST, UNSUPPORTED_STATES, FRONT, CELL_KINDS, sizeOf, charAt, cellOffset, offsetCell, rotateStates, rotateCardinal, kindOf, layoutOf, layoutMap, facingFor } = await import(pathToFileURL(compiled).href);

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const MAX = { cols: 17, rows: 17, layers: 10 };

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

const all = Object.values(BLUEPRINTS);
const eachCell = (bp, fn) => {
  const [cols, rows, layers] = sizeOf(bp);
  for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(charAt(bp, c, r, l), [c, r, l]);
};

test("there are blueprints for the four kits", () => {
  assert.deepEqual(Object.keys(BLUEPRINTS).sort(), ["coffee_shop", "farm", "grocery_store", "house"]);
  for (const [id, bp] of Object.entries(BLUEPRINTS)) assert.equal(bp.id, id);
});

test("layer maps are rectangles, use only their palette and fit the size limit", () => {
  for (const bp of [...all, SELFTEST]) {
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
    assert.ok(["none", "farmer", "barista", "grocer"].includes(bp.worker.job), `${bp.id}: worker job ${bp.worker.job}`);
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
      assert.equal(cells.length, cols * rows, `${bp.id} facing ${to}: one tile per column`);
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
      assert.ok(cells.every((c) => c.edges.length === (c.col === 0 || c.col === cols - 1 ? 1 : 0) + (c.row === 0 || c.row === rows - 1 ? 1 : 0)));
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
        if (kind === "path" && !/grass_path/.test(ground)) problems.push(`${where} the ground is ${ground}`);
        if (kind === "floor" && (!ground || /grass_block|dirt/.test(ground))) problems.push(`${where} the ground is ${ground || "left alone"}`);
        // A fence, a brick or plank wall on the edge of the footprint is never shown as open ground.
        const edge = col === 0 || row === 0 || col === cols - 1 || row === rows - 1;
        if (edge && /masonry|fence$|brick_block|planks$/.test(body) && !["wall", "door", "window"].includes(kind)) problems.push(`${where} a ${body} on the edge should be a wall`);
      }
    for (const kind of bp.id === "farm" ? ["door", "window", "wall", "floor", "path", "field", "water", "yard"] : ["door", "window", "wall", "floor"]) if (!seen.has(kind)) problems.push(`${bp.id}: no ${kind} tile at all`);
  }
  assert.deepEqual(problems, []);
  // The Farm, as the map shows it (D door or gate, o window, # wall or fence, _ floor, : path, f field, ~ water, . yard).
  assert.deepEqual(layoutMap(BLUEPRINTS.farm), [
    "#################",
    "####o###..#####.#",
    "##_____#..o___o.#",
    "##_____#..#___#.#",
    "#o_____o..##_##.#",
    "##_____#....:...#",
    "##_____#....:...#",
    "##ooDoo#....:...#",
    "#...:::::::::...#",
    "#fff~fff:fff~fff#",
    "#fff~fff:fff~fff#",
    "#fff~fff:fff~fff#",
    "#fff~fff:fff~fff#",
    "#fff~fff:fff~fff#",
    "########D########",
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
  assert.equal(count(BLUEPRINTS.farm), 17 * 15 + 2 * (17 + 15)); // 319
  for (const bp of Object.values(BLUEPRINTS)) assert.ok(count(bp) <= cap, `${bp.id}: ${count(bp)} particles, the cap is ${cap}`);
  assert.ok(MAX.cols * MAX.rows + 2 * (MAX.cols + MAX.rows) <= cap, "the biggest blueprint allowed doesn't fit the cap");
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
