// Tests for tools/geometry.mjs: block models must fit in 30 px per axis (rotated corners count).
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { checkBlockModels, geometryBounds } from "../geometry.mjs";
import { ADDON, makeFixture } from "./fixture.mjs";

let fx;
beforeEach(() => (fx = makeFixture()));
afterEach(() => fx.cleanup());

const MODEL = "packs/RP/models/blocks/lamp.geo.json";
const ITEM_MODEL = "packs/RP/models/entity/wand.geo.json";
const geometry = (id, cubes, bone = {}) => ({
  format_version: "1.21.0",
  "minecraft:geometry": [{ description: { identifier: id }, bones: [{ name: "root", pivot: [0, 0, 0], ...bone, cubes }] }],
});
const problems = () => checkBlockModels([ADDON], fx.root).problems;

describe("block model size", () => {
  test("a model that fits passes, exactly 30 px included", () => {
    fx.write(MODEL, geometry("geometry.tst_lamp", [{ origin: [-8, 0, -8], size: [16, 16, 16] }, { origin: [-1, 16, -1], size: [2, 14, 2] }]));
    const result = checkBlockModels([ADDON], fx.root);
    assert.deepEqual(result.problems, []);
    assert.equal(result.models, 1);
  });

  test("a plain cube over 30 px is reported with block, geometry, axis and length", () => {
    fx.write(MODEL, geometry("geometry.tst_lamp", [{ origin: [-8, 0, -8], size: [16, 31, 16] }]));
    const found = problems();
    assert.equal(found.length, 1, found.join("\n"));
    assert.ok(found[0].startsWith(`${ADDON}/packs/BP/blocks/lamp.json: `), found[0]);
    for (const text of ["tst:lamp", "geometry.tst_lamp", "axis y", "31 px"]) assert.ok(found[0].includes(text), found[0]);
  });

  test("a rotated cube whose corners go past 30 px is reported", () => {
    // 0..30 high, plus a cube tilted 22.5 degrees on its bottom pivot: one bottom edge dips below 0.
    fx.write(
      MODEL,
      geometry("geometry.tst_lamp", [
        { origin: [-1, 0, -1], size: [2, 30, 2] },
        { origin: [2, 0, 1], size: [4, 10, 4], pivot: [4, 0, 3], rotation: [22.5, 0, 0] },
      ]),
    );
    const found = problems();
    assert.equal(found.length, 1, found.join("\n"));
    assert.ok(found[0].includes("axis y"), found[0]);
    // Without the tilt it fits.
    fx.write(MODEL, geometry("geometry.tst_lamp", [{ origin: [-1, 0, -1], size: [2, 30, 2] }, { origin: [2, 0, 1], size: [4, 10, 4] }]));
    assert.deepEqual(problems(), []);
  });

  test("bone rotation and inflate count", () => {
    // A 30 px cube on its side through a 90 degree bone rotation is 30 px on z (or y) and fits; inflate pushes it over.
    fx.write(MODEL, geometry("geometry.tst_lamp", [{ origin: [-1, 0, -1], size: [2, 30, 2], inflate: 0.5 }]));
    assert.equal(problems().length, 1);
    const { min, max } = geometryBounds(geometry("g", [{ origin: [0, 0, 0], size: [2, 30, 2] }], { rotation: [90, 0, 0] })["minecraft:geometry"][0]);
    assert.ok(Math.abs(max[2] - min[2] - 30) < 1e-6 && max[1] - min[1] < 2 + 1e-6, `${min} ${max}`);
  });

  test("item and entity models may be bigger", () => {
    fx.write(ITEM_MODEL, geometry("geometry.tst_wand", [{ origin: [0, 0, 0], size: [1, 48, 1] }]));
    assert.deepEqual(problems(), []);
  });
});
