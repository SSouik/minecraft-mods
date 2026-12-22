// Decides which CI jobs a change needs (used by the "changes" job in .github/workflows/ci.yml).
// Usage: node tools/changes.mjs <base> <head>   -> prints "code=true|false" (append to $GITHUB_OUTPUT)
//
// code=false only when every changed file is documentation: *.md other than CHANGELOG.md
// (changelogs are checked by `npm run check`). Then build, test and gametest are skipped; a job
// skipped by its `if` counts as passed for the ruleset's required checks.
// No usable base (first push, force-push, unknown commit) -> code=true: run everything.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const isDocsOnly = (path) => /\.md$/i.test(path) && !/(^|\/)CHANGELOG\.md$/i.test(path);

/** True when the files need the code jobs (build, test, gametest). An empty list runs everything. */
export const needsCode = (files) => files.length === 0 || files.some((f) => !isDocsOnly(f));

function changedFiles(base, head) {
  if (!base || /^0+$/.test(base)) return null;
  try {
    execFileSync("git", ["cat-file", "-e", `${base}^{commit}`], { stdio: "ignore" });
    const out = execFileSync("git", ["diff", "--name-only", `${base}...${head}`], { encoding: "utf8" });
    return out.split("\n").map((s) => s.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head = "HEAD"] = process.argv.slice(2);
  const files = changedFiles(base, head);
  if (files === null) console.error(`No usable base (${base || "none"}): running every job.`);
  else console.error(`Changed files:\n${files.map((f) => `  ${f}`).join("\n") || "  (none)"}`);
  console.log(`code=${files === null ? true : needsCode(files)}`);
}
