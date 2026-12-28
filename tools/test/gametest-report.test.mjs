// The markdown GameTest report that CI puts in the run summary and the PR comment.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reportMarkdown } from "../gametest.mjs";

test("all passed: just the headline and the numbers folded away", () => {
  const results = new Map([
    ["content:items", { pass: true, message: "" }],
    ["souls:glaive", { pass: true, message: "" }],
  ]);
  const info = ["content:items  12/12 items loaded", "souls:glaive  push 1.58 vs 1.22"];
  const md = reportMarkdown(["content:items", "souls:glaive"], results, info);
  assert.match(md, /^### GameTests: 2\/2 passed ✅\n\n<details><summary>Measured numbers \(2 passing tests\)<\/summary>/);
  assert.match(md, /- `souls:glaive`: push 1\.58 vs 1\.22/);
  assert.match(md, /- `content:items`: 12\/12 items loaded/);
  assert.doesNotMatch(md, /Failed test/);
  assert.equal(md.match(/<details>/g).length, 1);
});

test("failures first, with their reason and their own numbers; passes folded away", () => {
  const results = new Map([
    ["a:ok", { pass: true, message: "" }],
    ["b:push", { pass: false, message: "expected > 1.4 | got 0.61" }],
  ]);
  const info = ["a:ok  speed 10.0", "b:push  push 0.61", "b:push  control 1.22"];
  const md = reportMarkdown(["a:ok", "b:push", "c:slow"], results, info);
  assert.match(md, /^### GameTests: 1\/3 passed ❌\n\n\| Failed test \| Why \| Measured \|/);
  assert.match(md, /\| `b:push` \| expected > 1\.4 \\\| got 0\.61 \| push 0\.61<br>control 1\.22 \|/);
  assert.match(md, /\| `c:slow` \| no result \(timed out\) \| - \|/);
  assert.ok(md.indexOf("Failed test") < md.indexOf("<details>"));
  // The passing test's numbers are inside the folded block, the failing test's are not.
  const folded = md.slice(md.indexOf("<details>"));
  assert.match(folded, /Measured numbers \(1 passing test\)/);
  assert.match(folded, /- `a:ok`: speed 10\.0/);
  assert.doesNotMatch(folded, /b:push/);
});

test("never ran: says so with the server lines", () => {
  const md = reportMarkdown([], new Map(), [], ["ERROR script failed"]);
  assert.match(md, /did not run/);
  assert.match(md, /ERROR script failed/);
});

test("says how long the tests took, under the headline", () => {
  const results = new Map([["a:ok", { pass: true, message: "" }]]);
  const md = reportMarkdown(["a:ok"], results, [], [], 241);
  assert.match(md, /^### GameTests: 1\/1 passed ✅\n\nThe tests took 241 s\.\n\n<details>/);
});
