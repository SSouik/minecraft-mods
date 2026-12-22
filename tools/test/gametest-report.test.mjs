// The markdown GameTest report that CI puts in the run summary and the PR comment.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reportMarkdown } from "../gametest.mjs";

test("all passed: headline, measurements, passes folded away", () => {
  const results = new Map([
    ["content:items", { pass: true, message: "" }],
    ["souls:glaive", { pass: true, message: "" }],
  ]);
  const md = reportMarkdown(["content:items", "souls:glaive"], results, ["souls:glaive  push 1.58 vs 1.22"]);
  assert.match(md, /^### GameTests: 2\/2 passed ✅/);
  assert.match(md, /- souls:glaive: push 1\.58 vs 1\.22/);
  assert.match(md, /<details><summary>2 passed<\/summary>/);
  assert.doesNotMatch(md, /\| Failed/);
});

test("failures and timeouts are listed first, pipes escaped", () => {
  const results = new Map([
    ["a", { pass: true, message: "" }],
    ["b", { pass: false, message: "expected > 1.4 | got 0.61" }],
  ]);
  const md = reportMarkdown(["a", "b", "c"], results, []);
  assert.match(md, /^### GameTests: 1\/3 passed ❌/);
  assert.match(md, /\| `b` \| expected > 1\.4 \\\| got 0\.61 \|/);
  assert.match(md, /\| `c` \| no result \(timed out\) \|/);
  assert.ok(md.indexOf("| Failed") < md.indexOf("<details>"));
});

test("never ran: says so with the server lines", () => {
  const md = reportMarkdown([], new Map(), [], ["ERROR script failed"]);
  assert.match(md, /did not run/);
  assert.match(md, /ERROR script failed/);
});
