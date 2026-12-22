// Publishes a preview build of the current branch (or the branch given) for a phone or iPad:
// runs the Preview workflow on GitHub, waits for it, prints the download link.
// Usage: npm run preview [-- <branch>]
// Only what is pushed gets built: the branch must be on GitHub and match the local commit.
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { repoRoot } from "./addons.mjs";

const RELEASES_REPO = "SSouik/minecraft-mods-releases";
const WORKFLOW = "preview.yml";

const run = (cmd, args) => execFileSync(cmd, args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
function fail(msg) {
  console.error(msg);
  process.exit(1);
}

export const previewTag = (branch) =>
  "preview-" + branch.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function main() {
  const branch = process.argv[2] ?? run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (branch === "HEAD") fail("Not on a branch. Check out the branch to preview, or name it: npm run preview -- <branch>");

  run("git", ["fetch", "--quiet", "origin", branch]);
  const remote = run("git", ["rev-parse", "FETCH_HEAD"]);
  if (!process.argv[2]) {
    const local = run("git", ["rev-parse", "HEAD"]);
    if (local !== remote) fail(`origin/${branch} is at ${remote.slice(0, 7)} but you are at ${local.slice(0, 7)}. Push first: git push origin ${branch}`);
    if (run("git", ["status", "--porcelain", "--untracked-files=no"]))
      console.warn("Note: uncommitted changes are not in the preview (only the pushed commit is built).");
  }

  const started = new Date(Date.now() - 5000).toISOString();
  run("gh", ["workflow", "run", WORKFLOW, "--ref", branch]);
  console.log(`Started the Preview workflow on ${branch} (${remote.slice(0, 7)}). Waiting for it to show up...`);

  let id = null;
  for (let i = 0; i < 30 && !id; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const runs = JSON.parse(run("gh", ["run", "list", "--workflow", WORKFLOW, "--branch", branch, "--event", "workflow_dispatch", "--limit", "5", "--json", "databaseId,createdAt"]));
    id = runs.find((r) => r.createdAt >= started)?.databaseId ?? null;
  }
  if (!id) fail("The run didn't show up within a minute. Look at: gh run list --workflow preview.yml");

  const watch = spawnSync("gh", ["run", "watch", String(id), "--exit-status", "--interval", "10"], { cwd: repoRoot, stdio: "inherit" });
  if (watch.status !== 0) fail(`The preview failed. Logs: gh run view ${id} --log-failed`);

  const tag = previewTag(branch);
  console.log(`\nPreview of ${branch} is up. On the phone or iPad, open:`);
  console.log(`  https://github.com/${RELEASES_REPO}/releases/download/${tag}/Family-Mods-Preview.mcaddon`);
  console.log(`One add-on at a time: https://github.com/${RELEASES_REPO}/releases/tag/${tag}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
