// Tests for tools/xref.mjs: a valid fixture passes, and each kind of broken reference is reported.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { checkRefs } from "../xref.mjs";
import { ADDON, makeFixture } from "./fixture.mjs";

let fx;
beforeEach(() => (fx = makeFixture()));
afterEach(() => fx.cleanup());

const problems = () => checkRefs([ADDON], fx.root).problems;

// Asserts exactly one problem, in `file`, whose message contains `text`.
function expectOne(file, text) {
  const found = problems();
  assert.equal(found.length, 1, `expected 1 problem, got:\n${found.join("\n")}`);
  assert.ok(found[0].startsWith(`${ADDON}/packs/${file}: `), found[0]);
  assert.ok(found[0].includes(text), found[0]);
}

describe("xref", () => {
  test("a valid add-on has no problems", () => {
    const result = checkRefs([ADDON], fx.root);
    assert.deepEqual(result.problems, []);
    assert.ok(result.refs >= 15, `only ${result.refs} references checked`);
  });

  test("recipe result that isn't an item", () => {
    fx.edit("packs/BP/recipes/wand.json", '"tst:wand"', '"tst:wnad"');
    expectOne("BP/recipes/wand.json", '"tst:wnad" is not a defined item or block');
  });

  test("recipe ingredient that isn't a block", () => {
    fx.edit("packs/BP/recipes/wand.json", '"tst:lamp"', '"tst:lmap"');
    expectOne("BP/recipes/wand.json", '"tst:lmap"');
  });

  test("vanilla recipe ingredients are allowed", () => {
    fx.edit("packs/BP/recipes/wand.json", '"minecraft:stick"', '"minecraft:anything_at_all"');
    assert.deepEqual(problems(), []);
  });

  test("item icon missing from item_texture.json", () => {
    fx.edit("packs/BP/items/wand.json", '"tst_wand"', '"tst_wnad"');
    expectOne("BP/items/wand.json", 'icon "tst_wnad" is not in RP/textures/item_texture.json');
  });

  test("projectile entity that doesn't exist", () => {
    fx.edit("packs/BP/items/wand.json", '"tst:bolt"', '"tst:blot"');
    expectOne("BP/items/wand.json", 'minecraft:projectile uses "tst:blot"');
  });

  test("translation key missing from en_US.lang", () => {
    fx.edit("packs/RP/texts/en_US.lang", "item.tst:wand=", "item.tst:other=");
    expectOne("BP/items/wand.json", 'translation key "item.tst:wand"');
  });

  test("block geometry that isn't defined (also inside permutations)", () => {
    fx.edit("packs/RP/models/blocks/lamp.geo.json", "geometry.tst_lamp", "geometry.tst_lump");
    const found = problems();
    assert.equal(found.length, 2, found.join("\n")); // base components + the permutation
    assert.ok(found.every((p) => p.includes('geometry "geometry.tst_lamp" is not defined in RP')));
  });

  test("block texture missing from terrain_texture.json", () => {
    fx.edit("packs/BP/blocks/lamp.json", '"texture": "tst_lamp"', '"texture": "tst_lmap"');
    expectOne("BP/blocks/lamp.json", 'texture "tst_lmap" is not in RP/textures/terrain_texture.json');
  });

  test("RP/blocks.json entry for a block that doesn't exist", () => {
    fx.edit("packs/RP/blocks.json", '"tst:lamp"', '"tst:lmap"');
    expectOne("RP/blocks.json", '"tst:lmap" is not a block defined in BP/blocks');
  });

  test("texture path with no image file", () => {
    fx.remove("packs/RP/textures/items/wand.png");
    expectOne("RP/textures/item_texture.json", 'texture "textures/items/wand" has no image file');
  });

  test("attachable texture with no image file", () => {
    fx.remove("packs/RP/textures/models/wand_held.png");
    expectOne("RP/attachables/wand.json", 'texture "textures/models/wand_held" has no image file');
  });

  test("unknown game texture paths are reported, listed ones are allowed", () => {
    fx.edit("packs/RP/entity/bolt.entity.json", "textures/items/fireball", "textures/items/not_a_game_texture");
    expectOne("RP/entity/bolt.entity.json", "VANILLA_TEXTURES");
  });

  test("attachable geometry and animation of the add-on's own must exist", () => {
    fx.edit("packs/RP/attachables/wand.json", '"geometry.tst_wand"', '"geometry.tst_wnad"');
    fx.edit("packs/RP/attachables/wand.json", '"animation.tst_wand.hold"', '"animation.tst_wand.hlod"');
    const found = problems();
    assert.equal(found.length, 2, found.join("\n"));
    assert.ok(found.some((p) => p.includes('geometry "geometry.tst_wnad"')));
    assert.ok(found.some((p) => p.includes('animation "animation.tst_wand.hlod"')));
  });

  test("attachable for an item that doesn't exist", () => {
    fx.edit("packs/RP/attachables/wand.json", '"identifier": "tst:wand"', '"identifier": "tst:wnad"');
    expectOne("RP/attachables/wand.json", 'attachable "tst:wnad" is not a defined item');
  });

  test("duplicate item identifier", () => {
    fx.write("packs/BP/items/wand_copy.json", {
      format_version: "1.21.90",
      "minecraft:item": { description: { identifier: "tst:wand" }, components: { "minecraft:icon": "tst_wand" } },
    });
    expectOne("BP/items/wand.json", 'item "tst:wand" is also defined in Test-Addon/packs/BP/items/wand_copy.json');
  });

  test("broken JSON is left to check.mjs, not reported twice", () => {
    fx.write("packs/BP/items/broken.json", "{ not json");
    assert.deepEqual(problems(), []);
  });
});
