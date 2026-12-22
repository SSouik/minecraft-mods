// Tests for tools/xref.mjs: a valid fixture passes, and each kind of broken reference is reported.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { checkRefs } from "../xref.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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

  // A second add-on that uses the fixture's texture, model and block through a pack dependency
  // (like Cooper City Kitchen on Cooper City Core).
  describe("dependencies", () => {
    const ROOM = "Room-Addon";
    const put = (rel, json) => {
      const p = join(fx.root, ROOM, rel);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, typeof json === "string" ? json : JSON.stringify(json));
    };
    const makeRoom = (deps) => {
      put("packs/BP/manifest.json", { format_version: 2, header: { name: "Room", uuid: "00000000-0000-0000-0000-000000000003", version: [0, 0, 1] }, dependencies: deps });
      put("packs/BP/blocks/shelf.json", {
        format_version: "1.21.90",
        "minecraft:block": {
          description: { identifier: "tst:shelf" },
          components: { "minecraft:display_name": "tile.tst:shelf.name", "minecraft:geometry": "geometry.tst_lamp", "minecraft:material_instances": { "*": { texture: "tst_lamp" } } },
        },
      });
      put("packs/BP/recipes/shelf.json", { format_version: "1.21.90", "minecraft:recipe_shapeless": { description: { identifier: "tst:shelf_recipe" }, tags: ["crafting_table"], ingredients: [{ item: "tst:lamp" }], result: { item: "tst:shelf" } } });
      put("packs/RP/texts/en_US.lang", "tile.tst:shelf.name=Shelf\n");
    };

    test("an add-on can use what the add-on it depends on defines", () => {
      makeRoom([{ uuid: "00000000-0000-0000-0000-000000000001", version: [0, 0, 1] }]);
      assert.deepEqual(checkRefs([ROOM], fx.root).problems, []);
    });

    test("without the dependency, the same references are missing", () => {
      makeRoom([]);
      const found = checkRefs([ROOM], fx.root).problems;
      assert.ok(found.some((p) => p.includes('texture "tst_lamp"')), found.join("\n"));
      assert.ok(found.some((p) => p.includes('"tst:lamp" is not a defined item or block')), found.join("\n"));
    });

    test("a recipe can't use another add-on's item without depending on it, even when both are checked", () => {
      makeRoom([]);
      const found = checkRefs([ADDON, ROOM], fx.root).problems;
      assert.ok(found.some((p) => p.includes("recipes") && p.includes('"tst:lamp" is in another add-on')), found.join("\n"));
    });
  });
});
