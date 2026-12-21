// Tests for checkJson in tools/check.mjs: strict JSON only.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { checkJson } from "../check.mjs";
import { ADDON, makeFixture } from "./fixture.mjs";

let fx;
beforeEach(() => (fx = makeFixture()));
afterEach(() => fx.cleanup());

describe("checkJson", () => {
  test("valid files pass and are counted", () => {
    const { count, problems } = checkJson([ADDON], fx.root);
    assert.deepEqual(problems, []);
    assert.ok(count >= 10);
  });

  test("a UTF-8 byte order mark is allowed", () => {
    fx.write("packs/BP/items/bom.json", '\uFEFF{"ok": true}');
    assert.deepEqual(checkJson([ADDON], fx.root).problems, []);
  });

  for (const [name, text] of [
    ["trailing comma", '{"a": 1,}'],
    ["comment", '{"a": 1 // note\n}'],
    ["unclosed object", '{"a": 1'],
  ])
    test(`rejects a ${name}`, () => {
      fx.write("packs/BP/items/bad.json", text);
      const { problems } = checkJson([ADDON], fx.root);
      assert.equal(problems.length, 1);
      assert.ok(problems[0].startsWith(`${ADDON}/packs/BP/items/bad.json: `), problems[0]);
    });
});
