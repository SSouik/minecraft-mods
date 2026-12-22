// Tests for tools/size.mjs: counting block variants and the rest, and budget warnings.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { BUDGET, blockVariants, measure, overBudget, sizeReport } from "../size.mjs";
import { ADDON, makeFixture } from "./fixture.mjs";

let fx;
beforeEach(() => (fx = makeFixture()));
afterEach(() => fx.cleanup());

const block = (description) => ({ "minecraft:block": { description } });

describe("size", () => {
  test("a block with no states is one variant", () => {
    assert.equal(blockVariants(block({ identifier: "tst:a" })), 1);
  });

  test("states and placement traits multiply", () => {
    const b = block({
      identifier: "tst:a",
      states: { "tst:open": [false, true], "tst:level": { values: { min: 0, max: 2 } } },
      traits: { "minecraft:placement_direction": { enabled_states: ["minecraft:cardinal_direction"] } },
    });
    assert.equal(blockVariants(b), 2 * 3 * 4);
  });

  test("measures the fixture add-on", () => {
    const size = measure(ADDON, fx.root);
    assert.equal(size.blocks, 1);
    assert.equal(size.variants, 1);
    assert.equal(size.ticking, 0);
    assert.equal(size.items, 1);
    assert.equal(size.entities, 1);
    assert.equal(size.textures, 3);
    assert.ok(size.files >= 15, `only ${size.files} files`);
  });

  test("ticking blocks are counted", () => {
    fx.edit("packs/BP/blocks/lamp.json", '"minecraft:display_name"', '"minecraft:tick": { "interval_range": [20, 20] }, "minecraft:display_name"');
    assert.equal(measure(ADDON, fx.root).ticking, 1);
  });

  test("model cubes are counted", () => {
    fx.write("packs/RP/models/blocks/lamp.geo.json", {
      format_version: "1.21.0",
      "minecraft:geometry": [{ description: { identifier: "geometry.tst_lamp" }, bones: [{ name: "b", cubes: [{}, {}, {}] }] }],
    });
    assert.equal(measure(ADDON, fx.root).cubes, 3);
  });

  test("within budget: no warnings", () => {
    assert.deepEqual(sizeReport([ADDON], fx.root).warnings, []);
  });

  test("over budget: one warning per number over", () => {
    const size = { ...measure(ADDON, fx.root), blocks: BUDGET.blocks + 1 };
    assert.deepEqual(overBudget(ADDON, size, BUDGET), [`${ADDON}: ${BUDGET.blocks + 1} blocks (budget ${BUDGET.blocks})`]);
  });
});
