// Tests for tools/changelog.mjs: format check, release step, PR title and changelog rules.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { checkPr, displayName, lint, lintAll, parse, release } from "../changelog.mjs";

const ADDON_LOG = `# Test Addon changelog

Intro text.

## Unreleased

### Added

- A wand.
- A lamp
  that glows.

### Fixed

- The wand no longer breaks.

## 1.0.0 - 2026-12-24

### Added

- First release.
`;

const BUNDLE_LOG = `# Family Mods changelog

## Unreleased

### Removed

- Old Add-on.

## 1.0.0 - 2026-12-24

### Family Mods

#### Added

- The first release.

### Test Addon

#### Added

- First release.
`;

const addonProblems = (text) => lint(text, { file: "X/CHANGELOG.md", name: "Test Addon" });
const bundleProblems = (text) => lint(text, { file: "CHANGELOG.md", name: "Family Mods", kind: "bundle" });

describe("changelog format", () => {
  test("display name is the folder name with spaces", () => {
    assert.equal(displayName("Cooper-City"), "Cooper City");
    assert.equal(displayName("Souls-RNG"), "Souls RNG");
  });

  test("valid add-on and bundle changelogs pass", () => {
    assert.deepEqual(addonProblems(ADDON_LOG), []);
    assert.deepEqual(bundleProblems(BUNDLE_LOG), []);
  });

  test("an empty Unreleased is fine", () => {
    assert.deepEqual(addonProblems("# Test Addon changelog\n\n## Unreleased\n"), []);
  });

  const broken = [
    ["wrong title", ADDON_LOG.replace("# Test Addon changelog", "# Changelog"), 'first line must be "# Test Addon changelog"'],
    ["no Unreleased first", ADDON_LOG.replace("## Unreleased", "## 1.1.0 - 2026-12-25"), '"## Unreleased"'],
    ["bad version heading", ADDON_LOG.replace("## 1.0.0 - 2026-12-24", "## v1.0.0"), "must be \"## x.y.z - YYYY-MM-DD\""],
    ["unknown category", ADDON_LOG.replace("### Fixed", "### Bugs"), '"### Bugs" is not a category'],
    ["categories out of order", ADDON_LOG.replace("### Added", "### Removed"), "out of order"],
    ["text outside a category", ADDON_LOG.replace("## Unreleased\n", "## Unreleased\n\nSome words.\n"), "must be under a ### category"],
    ["line that isn't a list item", ADDON_LOG.replace("- First release.", "First release."), 'must be a "- " list item'],
    ["older version above newer", ADDON_LOG + "\n## 1.2.0 - 2026-12-26\n\n### Added\n\n- Later.\n", "newest first"],
    ["duplicate version", ADDON_LOG + "\n## 1.0.0 - 2026-12-20\n\n### Added\n\n- Again.\n", "appears twice"],
  ];
  for (const [name, text, expected] of broken)
    test(`reports: ${name}`, () => {
      const problems = addonProblems(text);
      assert.ok(problems.some((p) => p.includes(expected)), `expected "${expected}" in:\n${problems.join("\n")}`);
    });

  test("bundle releases need add-on groups with #### categories", () => {
    const flat = BUNDLE_LOG.replace("### Family Mods\n\n#### Added", "### Added");
    assert.ok(bundleProblems(flat).some((p) => p.includes('"### Added"') || p.includes("must be under")), bundleProblems(flat).join("\n"));
  });
});

describe("release", () => {
  let root;
  const write = (rel, text) => {
    mkdirSync(join(root, rel, ".."), { recursive: true });
    writeFileSync(join(root, rel), text);
  };
  const read = (rel) => readFileSync(join(root, rel), "utf8");
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "mcmods-changelog-"));
    write("CHANGELOG.md", BUNDLE_LOG);
    write("Test-Addon/CHANGELOG.md", ADDON_LOG);
    write("Quiet-Addon/CHANGELOG.md", "# Quiet Addon changelog\n\n## Unreleased\n");
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const apply = (version) => {
    const r = release(version, "2026-12-25", root, ["Quiet-Addon", "Test-Addon"]);
    for (const [p, t] of Object.entries(r.files)) writeFileSync(p, t);
    return r;
  };

  test("moves Unreleased into the version and builds the bundle section", () => {
    const r = apply("1.1.0");
    assert.deepEqual(r.changed, ["Family Mods", "Test Addon"]);

    const addon = parse(read("Test-Addon/CHANGELOG.md"));
    assert.equal(addon.sections[0].heading, "Unreleased");
    assert.deepEqual(addon.sections[0].lines, []);
    assert.equal(addon.sections[1].heading, "1.1.0 - 2026-12-25");
    assert.ok(addon.sections[1].lines.includes("- A wand."));
    assert.equal(addon.intro.join("\n").trim(), "Intro text.");

    const bundle = parse(read("CHANGELOG.md")).sections[1];
    assert.equal(bundle.heading, "1.1.0 - 2026-12-25");
    const text = bundle.lines.join("\n");
    assert.match(text, /### Family Mods\n\n#### Removed\n\n- Old Add-on\./);
    assert.match(text, /### Test Addon\n\n#### Added\n\n- A wand\.\n- A lamp\n  that glows\.\n\n#### Fixed/);
    assert.ok(!text.includes("Quiet Addon"), "add-ons without changes are left out");

    // The results still pass the format check.
    assert.deepEqual(lintAll(root, ["Quiet-Addon", "Test-Addon"]), []);
    // The quiet add-on's file is untouched.
    assert.equal(read("Quiet-Addon/CHANGELOG.md"), "# Quiet Addon changelog\n\n## Unreleased\n");
  });

  test("refuses a version that's already there, and an empty release", () => {
    assert.throws(() => release("1.0.0", "2026-12-25", root, ["Test-Addon"]), /already has a 1\.0\.0 section/);
    apply("1.1.0");
    assert.throws(() => release("1.2.0", "2026-12-26", root, ["Quiet-Addon", "Test-Addon"]), /Nothing to release/);
  });

  test("lintAll reports an add-on without a changelog", () => {
    mkdirSync(join(root, "New-Addon"));
    assert.ok(lintAll(root, ["New-Addon"]).some((p) => p.startsWith("New-Addon/CHANGELOG.md: missing")));
  });
});

describe("PR check", () => {
  const addons = ["Cooper-City", "Souls-RNG"];
  const pr = (title, files, opts = {}) => checkPr({ title, files, addons, unreleased: () => opts.entry ?? true, noChangelog: opts.noChangelog, version: "1.0.0" });

  test("an add-on change with its changelog entry passes", () => {
    assert.deepEqual(pr("Cooper City: kitchen islands", ["Cooper-City/packs/BP/blocks/island.json", "Cooper-City/CHANGELOG.md"]), []);
  });

  test("other scopes pass", () => {
    for (const t of ["Tools: faster build", "CI: cache npm", "Docs: release steps", "Family Mods: remove Ink Kunai", "Release: v1.0.0"])
      assert.deepEqual(pr(t, ["tools/build.mjs"]), [], t);
  });

  for (const [title, expected] of [
    ["kitchen islands", 'must look like "<Scope>: <summary>"'],
    ["Cooper-City: kitchen islands", 'scope "Cooper-City" is not one of'],
    ["Furniture: kitchen islands", 'scope "Furniture"'],
    ["Cooper City: kitchen islands.", "no full stop"],
    [`Cooper City: ${"x".repeat(80)}`, "keep it to 72"],
    ["Release: 1.0.0", '"Release: v1.0.0"'],
  ])
    test(`title "${title.slice(0, 40)}" is rejected`, () => {
      const problems = pr(title, []);
      assert.ok(problems.some((p) => p.includes(expected)), problems.join("\n"));
    });

  test("gameplay change without a changelog entry fails, unless labelled no-changelog", () => {
    const files = ["Souls-RNG/src/main.ts"];
    assert.ok(pr("Souls RNG: faster wind", files).some((p) => p.includes("Souls-RNG/CHANGELOG.md has no new")));
    assert.ok(pr("Souls RNG: faster wind", [...files, "Souls-RNG/CHANGELOG.md"], { entry: false }).length === 1);
    assert.deepEqual(pr("Souls RNG: faster wind", files, { noChangelog: true }), []);
  });

  test("docs-only change to an add-on needs no changelog entry", () => {
    assert.deepEqual(pr("Souls RNG: document the tornado", ["Souls-RNG/AGENTS.md", "Souls-RNG/art/elements/wind.mjs"]), []);
  });

  test("one add-on per PR", () => {
    const problems = pr("Cooper City: shared lamp", ["Cooper-City/CHANGELOG.md", "Cooper-City/packs/x.json", "Souls-RNG/CHANGELOG.md", "Souls-RNG/packs/y.json"]);
    assert.ok(problems.some((p) => p.includes("one add-on per PR")), problems.join("\n"));
    assert.deepEqual(pr("Family Mods: shared lamp", ["Cooper-City/CHANGELOG.md", "Cooper-City/packs/x.json", "Souls-RNG/CHANGELOG.md", "Souls-RNG/packs/y.json"]), []);
  });
});
