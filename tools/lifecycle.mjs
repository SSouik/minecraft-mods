// PR lifecycle: what kind of change a PR is, its playtest state, and the "playtest" check.
// Used by .github/workflows/lifecycle.yml (and preview.yml for "does this PR need a preview").
//
// Kinds (labels kind:*) come from the changed files; addon:<folder> labels name the add-ons whose
// packs/ or src/ changed. Those PRs are player-visible and need Samuel's playtest.
//
// Playtest labels (only one at a time):
//   needs-playtest     ready for review, waiting for Samuel     (set automatically)
//   changes-requested  Samuel found something; the agent's turn (Samuel sets it)
//   playtest-ok        Samuel approves the PR                   (Samuel, or an agent on his say-so in chat)
// A new commit removes playtest-ok: Samuel approves what he played, not what came after.
// The "playtest" check passes for PRs without player-visible changes, or with playtest-ok.
//
// CLI (GitHub Actions; prints key=value lines for $GITHUB_OUTPUT):
//   node tools/lifecycle.mjs classify <base> <head>
//   node tools/lifecycle.mjs state     (env: ACTION, LABEL, DRAFT, LABELS = JSON array, PLAYTEST)
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { findAddons } from "./addons.mjs";

export const STATE_LABELS = ["needs-playtest", "changes-requested", "playtest-ok"];
export const KIND_PREFIX = "kind:";
export const ADDON_PREFIX = "addon:";

/** Kinds, touched add-ons and whether a playtest is needed, from the changed files. */
export function classify(files, addons) {
  const touched = addons.filter((a) => files.some((f) => f.startsWith(`${a}/packs/`) || f.startsWith(`${a}/src/`)));
  const kinds = new Set();
  for (const f of files) {
    if (addons.some((a) => f.startsWith(`${a}/`)) && (!/\.md$/i.test(f) || /\/CHANGELOG\.md$/i.test(f))) kinds.add("addon");
    else if (f.startsWith("gametest/") || f.startsWith("tools/test/")) kinds.add("tests");
    else if (f.startsWith(".github/")) kinds.add("ci");
    else if (/\.md$/i.test(f)) kinds.add("docs");
    else kinds.add("tools");
  }
  const labels = [...[...kinds].sort().map((k) => KIND_PREFIX + k), ...touched.map((a) => ADDON_PREFIX + a.toLowerCase())];
  return { addons: touched, kinds: [...kinds].sort(), labels, playtest: touched.length > 0 };
}

/**
 * Playtest labels to add and remove after a pull_request event.
 * action: opened | reopened | synchronize | ready_for_review | converted_to_draft | labeled | unlabeled | edited
 */
export function nextLabels({ action, label = "", draft, labels, playtest }) {
  const has = new Set(labels);
  const add = new Set();
  const remove = new Set();
  const only = (keep) => {
    for (const l of STATE_LABELS) if (l !== keep && has.has(l)) remove.add(l);
    if (keep && !has.has(keep)) add.add(keep);
  };
  if (!playtest) {
    for (const l of ["needs-playtest", "changes-requested"]) if (has.has(l)) remove.add(l);
  } else if (action === "labeled" && STATE_LABELS.includes(label)) {
    only(label); // Samuel's (or the automation's) choice wins; drop the other two
  } else if (action === "synchronize") {
    // New code: an earlier OK doesn't cover it. "changes-requested" stays until the agent hands the PR
    // back (label needs-playtest, or draft -> ready), so Samuel isn't pinged for half-done fixes.
    if (has.has("playtest-ok")) remove.add("playtest-ok");
    if (!draft && !has.has("changes-requested")) only("needs-playtest");
  } else if (action === "converted_to_draft") {
    if (has.has("needs-playtest")) remove.add("needs-playtest");
  } else if (["opened", "reopened", "ready_for_review"].includes(action) && !draft) {
    if (!has.has("playtest-ok")) only("needs-playtest");
  }
  return { add: [...add], remove: [...remove].filter((l) => !add.has(l)) };
}

/** The "playtest" check's result for a PR's labels (after nextLabels). */
export function playtestStatus({ playtest, labels }) {
  if (!playtest) return { ok: true, message: "No player-visible changes: no playtest needed." };
  if (labels.includes("playtest-ok")) return { ok: true, message: "Approved by Samuel (playtest-ok)." };
  if (labels.includes("changes-requested")) return { ok: false, message: "Changes requested after the playtest: the agent's turn." };
  return { ok: false, message: "Waiting for Samuel's playtest: install the preview (see the PR comment), then add the label playtest-ok or changes-requested." };
}

function changedFiles(base, head) {
  const out = execFileSync("git", ["diff", "--name-only", `${base}...${head}`], { encoding: "utf8" });
  return out.split("\n").map((s) => s.trim()).filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, base, head = "HEAD"] = process.argv.slice(2);
  if (cmd === "classify") {
    const r = classify(changedFiles(base, head), findAddons());
    console.error(`Kinds: ${r.kinds.join(", ") || "none"}; add-ons: ${r.addons.join(", ") || "none"}`);
    console.log(`playtest=${r.playtest}`);
    console.log(`labels=${JSON.stringify(r.labels)}`);
  } else if (cmd === "state") {
    const labels = JSON.parse(process.env.LABELS || "[]");
    const playtest = process.env.PLAYTEST === "true";
    const { add, remove } = nextLabels({ action: process.env.ACTION, label: process.env.LABEL, draft: process.env.DRAFT === "true", labels, playtest });
    const after = labels.filter((l) => !remove.includes(l)).concat(add);
    const status = playtestStatus({ playtest, labels: after });
    console.log(`add=${JSON.stringify(add)}`);
    console.log(`remove=${JSON.stringify(remove)}`);
    console.log(`ok=${status.ok}`);
    console.log(`message=${status.message}`);
  } else {
    console.error("Usage: node tools/lifecycle.mjs classify <base> <head> | state");
    process.exit(1);
  }
}
