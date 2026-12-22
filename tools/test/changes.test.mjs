// Tests for tools/changes.mjs: which changes skip the code jobs in CI.
import assert from "node:assert/strict";
import { test } from "node:test";
import { needsCode } from "../changes.mjs";

test("docs-only changes skip the code jobs", () => {
  assert.equal(needsCode(["AGENTS.md", "Souls-RNG/AGENTS.md", "tools/test/AGENTS.md", "docs/guide.MD"]), false);
});

test("changelogs, code, packs, workflows and package files need the code jobs", () => {
  for (const f of ["CHANGELOG.md", "Souls-RNG/CHANGELOG.md", "Souls-RNG/src/main.ts", "Souls-RNG/packs/BP/items/x.json", ".github/workflows/ci.yml", "package.json", "gametest/src/harness.ts", "tools/gametest.mjs"])
    assert.equal(needsCode(["AGENTS.md", f]), true, f);
});

test("no files (unknown range) runs everything", () => {
  assert.equal(needsCode([]), true);
});
