// Tests for tools/beta.mjs: the release tag a branch's beta goes to.
// Must match the "Name the beta" step in .github/workflows/beta.yml.
import assert from "node:assert/strict";
import { test } from "node:test";
import { betaTag } from "../beta.mjs";

test("branch names become lowercase dash tags", () => {
  assert.equal(betaTag("souls-rng/wind-glaive"), "beta-souls-rng-wind-glaive");
  assert.equal(betaTag("Cooper-City/Kitchen_Islands.v2"), "beta-cooper-city-kitchen-islands-v2");
  assert.equal(betaTag("main"), "beta-main");
  assert.equal(betaTag("/odd//name/"), "beta-odd-name");
});
