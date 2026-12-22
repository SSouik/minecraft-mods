// Tests for tools/preview.mjs: the release tag a branch's preview goes to.
// Must match the "Name the preview" step in .github/workflows/preview.yml.
import assert from "node:assert/strict";
import { test } from "node:test";
import { previewTag } from "../preview.mjs";

test("branch names become lowercase dash tags", () => {
  assert.equal(previewTag("souls-rng/wind-glaive"), "preview-souls-rng-wind-glaive");
  assert.equal(previewTag("Cooper-City/Kitchen_Islands.v2"), "preview-cooper-city-kitchen-islands-v2");
  assert.equal(previewTag("main"), "preview-main");
  assert.equal(previewTag("/odd//name/"), "preview-odd-name");
});
