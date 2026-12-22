// Tests for tools/lifecycle.mjs: PR kinds, playtest labels and the playtest check.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { classify, nextLabels, playtestStatus } from "../lifecycle.mjs";

const ADDONS = ["Cooper-City-Core", "Souls-RNG"];

describe("classify", () => {
  test("an add-on's packs or src need a playtest and get its labels", () => {
    const r = classify(["Souls-RNG/src/main.ts", "Souls-RNG/CHANGELOG.md", "gametest/src/souls-rng.ts"], ADDONS);
    assert.equal(r.playtest, true);
    assert.deepEqual(r.addons, ["Souls-RNG"]);
    assert.deepEqual(r.labels, ["kind:addon", "kind:tests", "addon:souls-rng"]);
  });

  test("tools, tests, CI and docs need no playtest", () => {
    const r = classify(["tools/package.mjs", "tools/test/x.test.mjs", ".github/workflows/ci.yml", "AGENTS.md", "Souls-RNG/AGENTS.md"], ADDONS);
    assert.equal(r.playtest, false);
    assert.deepEqual(r.kinds, ["ci", "docs", "tests", "tools"]);
  });

  test("an add-on's changelog alone is not player-visible", () => {
    assert.equal(classify(["Souls-RNG/CHANGELOG.md"], ADDONS).playtest, false);
  });
});

describe("nextLabels", () => {
  const run = (o) => nextLabels({ draft: false, labels: [], playtest: true, ...o });

  test("ready PRs wait for the playtest", () => {
    assert.deepEqual(run({ action: "opened" }), { add: ["needs-playtest"], remove: [] });
    assert.deepEqual(run({ action: "ready_for_review" }), { add: ["needs-playtest"], remove: [] });
  });

  test("drafts don't ask for a playtest", () => {
    assert.deepEqual(run({ action: "opened", draft: true }), { add: [], remove: [] });
    assert.deepEqual(run({ action: "converted_to_draft", draft: true, labels: ["needs-playtest"] }), { add: [], remove: ["needs-playtest"] });
  });

  test("Samuel's label replaces the others", () => {
    assert.deepEqual(run({ action: "labeled", label: "playtest-ok", labels: ["needs-playtest", "playtest-ok"] }), { add: [], remove: ["needs-playtest"] });
    assert.deepEqual(run({ action: "labeled", label: "changes-requested", labels: ["needs-playtest", "changes-requested"] }), { add: [], remove: ["needs-playtest"] });
  });

  test("a new commit takes back the OK and asks again", () => {
    assert.deepEqual(run({ action: "synchronize", labels: ["playtest-ok"] }), { add: ["needs-playtest"], remove: ["playtest-ok"] });
  });

  test("fixes after changes-requested don't ping Samuel until handed back", () => {
    assert.deepEqual(run({ action: "synchronize", labels: ["changes-requested"] }), { add: [], remove: [] });
    assert.deepEqual(run({ action: "labeled", label: "needs-playtest", labels: ["changes-requested", "needs-playtest"] }), { add: [], remove: ["changes-requested"] });
  });

  test("PRs without player-visible changes lose the waiting labels", () => {
    assert.deepEqual(nextLabels({ action: "synchronize", draft: false, labels: ["needs-playtest"], playtest: false }), { add: [], remove: ["needs-playtest"] });
  });
});

describe("playtestStatus", () => {
  test("passes without a playtest need or with playtest-ok, fails otherwise", () => {
    assert.equal(playtestStatus({ playtest: false, labels: [] }).ok, true);
    assert.equal(playtestStatus({ playtest: true, labels: ["playtest-ok"] }).ok, true);
    assert.equal(playtestStatus({ playtest: true, labels: ["needs-playtest"] }).ok, false);
    assert.match(playtestStatus({ playtest: true, labels: ["changes-requested"] }).message, /agent/);
  });
});
