// Creates or updates one PR comment, found by a hidden marker, so a PR keeps a single
// Beta (marker "preview") or "GameTests" comment instead of a new one per push.
// Usage (GitHub Actions): node tools/pr-comment.mjs <marker> <markdown-file>
// Env: GH_TOKEN (pull-requests: write), REPO (owner/name), PR (number).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [marker, file] = process.argv.slice(2);
const { REPO, PR } = process.env;
if (!marker || !file || !REPO || !PR) {
  console.error("Usage: REPO=owner/name PR=<n> node tools/pr-comment.mjs <marker> <file>");
  process.exit(1);
}
const tag = `<!-- mcmods:${marker} -->`;
const body = `${tag}\n${readFileSync(file, "utf8")}`;
const gh = (args, input) => execFileSync("gh", args, { encoding: "utf8", input, stdio: [input ? "pipe" : "ignore", "pipe", "inherit"] });

const comments = JSON.parse(gh(["api", "--paginate", "--slurp", `repos/${REPO}/issues/${PR}/comments`])).flat();
const mine = comments.find((c) => c.body?.startsWith(tag));
const payload = JSON.stringify({ body });
if (mine) gh(["api", "-X", "PATCH", `repos/${REPO}/issues/comments/${mine.id}`, "--input", "-"], payload);
else gh(["api", "-X", "POST", `repos/${REPO}/issues/${PR}/comments`, "--input", "-"], payload);
console.log(`${mine ? "Updated" : "Added"} the ${marker} comment on #${PR}.`);
