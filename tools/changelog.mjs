// Changelogs and PR titles: one pattern for every add-on.
//
//   <Addon>/CHANGELOG.md   one per add-on: "# <Name> changelog", then "## Unreleased", then
//                          "## x.y.z - YYYY-MM-DD" sections, newest first. Inside a section only
//                          "### Added", "### Changed", "### Fixed", "### Removed" (in that order),
//                          each a list of "- " lines written for players.
//   CHANGELOG.md (root)    the Family Mods bundle. Its "## Unreleased" holds bundle-level news
//                          (an add-on added, removed or renamed), same categories. At release,
//                          `release` builds one "## x.y.z - date" section from it and from every
//                          add-on's Unreleased: "### <Name>" per add-on, categories as "####".
//
//   PR titles (= the squash commit on main): "<Scope>: <summary>"
//     Scope = an add-on's name (folder name with spaces: Cooper-City -> "Cooper City"),
//     or one of OTHER_SCOPES. A PR that changes an add-on's packs/ or src/ must add to that
//     add-on's "## Unreleased" (label `no-changelog` to skip, for changes players can't notice).
//
// Usage:
//   node tools/changelog.mjs lint                 check every changelog's format (npm run check does this)
//   node tools/changelog.mjs release [--date D]   move Unreleased to a section for package.json's version
//   node tools/changelog.mjs pr                   CI: env TITLE, BASE, HEAD (commits), NO_CHANGELOG=true|false
//   node tools/changelog.mjs notes <version>      print the root section for that version (release notes)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { findAddons, repoRoot } from "./addons.mjs";

export const BUNDLE = "Family Mods";
export const CATEGORIES = ["Added", "Changed", "Fixed", "Removed"];
// Scopes for PRs that aren't one add-on. "Family Mods": the bundle itself (add, remove or rename an add-on).
export const OTHER_SCOPES = [BUNDLE, "Tools", "CI", "Docs", "Release"];
const VERSION_HEADING = /^## (\d+)\.(\d+)\.(\d+) - (\d{4}-\d{2}-\d{2})$/;
const TITLE = /^([^:]+): (\S.*)$/;
const MAX_TITLE = 72;

export const displayName = (folder) => folder.replaceAll("-", " ");

// ---------- parse ----------
// { title, intro: [lines], sections: [{ heading, version: "x.y.z" | null, date, lines: [...] }] }
export function parse(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const doc = { title: null, intro: [], sections: [] };
  for (const line of lines) {
    if (doc.title === null && line.startsWith("# ")) doc.title = line.slice(2).trim();
    else if (line.startsWith("## ")) {
      const m = line.match(VERSION_HEADING);
      doc.sections.push({ heading: line.slice(3).trim(), version: m ? `${+m[1]}.${+m[2]}.${+m[3]}` : null, date: m?.[4] ?? null, lines: [] });
    } else if (doc.sections.length) doc.sections.at(-1).lines.push(line);
    else doc.intro.push(line);
  }
  for (const s of doc.sections) while (s.lines.length && s.lines.at(-1).trim() === "") s.lines.pop();
  return doc;
}

export function format(doc) {
  const out = [`# ${doc.title}`, ...trimBlank(doc.intro)];
  for (const s of doc.sections) out.push("", `## ${s.heading}`, ...(s.lines.length ? ["", ...trimBlank(s.lines)] : []));
  return out.join("\n") + "\n";
}

function trimBlank(lines) {
  let a = 0, b = lines.length;
  while (a < b && lines[a].trim() === "") a++;
  while (b > a && lines[b - 1].trim() === "") b--;
  return lines.slice(a, b);
}

const hasEntries = (section) => section.lines.some((l) => /^\s*- \S/.test(l));
const cmp = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

// ---------- lint ----------
// kind "addon": sections hold ### categories. kind "bundle": Unreleased holds ### categories,
// released sections hold "### <Name>" groups with #### categories.
export function lint(text, { file, name, kind = "addon" }) {
  const problems = [];
  const say = (msg) => problems.push(`${file}: ${msg}`);
  const doc = parse(text);
  if (doc.title !== `${name} changelog`) say(`first line must be "# ${name} changelog"`);
  if (doc.sections[0]?.heading !== "Unreleased") say('the first section must be "## Unreleased" (keep it, even when empty)');

  let prev = null;
  const seen = new Set();
  for (const [i, s] of doc.sections.entries()) {
    if (i > 0 || s.heading !== "Unreleased") {
      if (!s.version) {
        say(`"## ${s.heading}" must be "## x.y.z - YYYY-MM-DD"${s.heading === "Unreleased" ? " (only the first section is Unreleased)" : ""}`);
        continue;
      }
      if (seen.has(s.version)) say(`version ${s.version} appears twice`);
      if (prev && cmp(s.version, prev) >= 0) say(`## ${s.version} must be below a higher version (newest first)`);
      seen.add(s.version);
      prev = s.version;
    }
    const grouped = kind === "bundle" && s.version;
    lintBody(s, grouped, (msg) => say(`## ${s.heading}: ${msg}`));
  }
  return problems;
}

function lintBody(section, grouped, say) {
  const catLevel = grouped ? "####" : "###";
  let order = -1;
  let inCategory = false;
  let groups = new Set();
  for (const line of section.lines) {
    if (line.trim() === "") continue;
    if (grouped && /^### /.test(line)) {
      const g = line.slice(4).trim();
      if (groups.has(g)) say(`"### ${g}" appears twice`);
      groups.add(g);
      order = -1;
      inCategory = false;
      continue;
    }
    if (line.startsWith(`${catLevel} `)) {
      const c = line.slice(catLevel.length + 1).trim();
      const at = CATEGORIES.indexOf(c);
      if (at < 0) say(`"${line}" is not a category; use ${CATEGORIES.map((x) => `${catLevel} ${x}`).join(", ")}`);
      else if (at <= order) say(`"${line}" is out of order or repeated (order: ${CATEGORIES.join(", ")})`);
      order = Math.max(order, at);
      inCategory = true;
      continue;
    }
    if (/^#/.test(line)) {
      say(`"${line}" is not allowed here${grouped ? ` (use "### <Add-on name>" and "#### <Category>")` : ` (use "### <Category>")`}`);
      continue;
    }
    if (!inCategory) say(`"${line.trim()}" must be under a ${catLevel} category`);
    else if (!/^- \S/.test(line) && !/^\s{2,}\S/.test(line)) say(`"${line.trim()}" must be a "- " list item`);
  }
}

// Every changelog in the repo; also reports add-ons with no CHANGELOG.md.
export function lintAll(root = repoRoot, addons = findAddons()) {
  const problems = [];
  const rootFile = join(root, "CHANGELOG.md");
  if (!existsSync(rootFile)) problems.push("CHANGELOG.md: missing (the Family Mods changelog)");
  else problems.push(...lint(readFileSync(rootFile, "utf8"), { file: "CHANGELOG.md", name: BUNDLE, kind: "bundle" }));
  for (const addon of addons) {
    const file = join(root, addon, "CHANGELOG.md");
    if (!existsSync(file)) problems.push(`${addon}/CHANGELOG.md: missing (every add-on has one; copy Starter-Addon's)`);
    else problems.push(...lint(readFileSync(file, "utf8"), { file: `${addon}/CHANGELOG.md`, name: displayName(addon) }));
  }
  return problems;
}

// ---------- release ----------
// Moves every Unreleased into a "## <version> - <date>" section and builds the bundle section.
// Returns { changed: [names], files: { path: newText } }; writes nothing itself.
export function release(version, date, root = repoRoot, addons = findAddons()) {
  const files = {};
  const changed = [];
  const read = (p) => parse(readFileSync(p, "utf8"));
  const bundlePath = join(root, "CHANGELOG.md");
  const bundle = read(bundlePath);
  const bundleBody = [];
  const demote = (lines) => trimBlank(lines).map((l) => (l.startsWith("### ") ? `#${l}` : l));

  const take = (doc, path) => {
    if (doc.sections.some((s) => s.version === version)) throw new Error(`${path} already has a ${version} section`);
    const unreleased = doc.sections[0];
    if (unreleased?.heading !== "Unreleased") throw new Error(`${path} has no "## Unreleased" section first`);
    if (!hasEntries(unreleased)) return null;
    const lines = unreleased.lines;
    doc.sections.splice(1, 0, { heading: `${version} - ${date}`, version, date, lines });
    unreleased.lines = [];
    return lines;
  };

  const own = take(bundle, "CHANGELOG.md");
  if (own) {
    bundleBody.push(`### ${BUNDLE}`, "", ...demote(own), "");
    changed.push(BUNDLE);
  }
  for (const addon of addons) {
    const path = join(root, addon, "CHANGELOG.md");
    if (!existsSync(path)) throw new Error(`${addon}/CHANGELOG.md is missing`);
    const doc = read(path);
    const lines = take(doc, `${addon}/CHANGELOG.md`);
    if (!lines) continue;
    files[path] = format(doc);
    bundleBody.push(`### ${displayName(addon)}`, "", ...demote(lines), "");
    changed.push(displayName(addon));
  }
  if (!changed.length) throw new Error("Nothing to release: every ## Unreleased is empty");
  if (!own) bundle.sections.splice(1, 0, { heading: `${version} - ${date}`, version, date, lines: [] });
  bundle.sections[1].lines = trimBlank(bundleBody);
  files[bundlePath] = format(bundle);
  return { changed, files };
}

// The bundle's section for a version, as markdown lines (for release notes); null if none.
export function bundleSection(version, root = repoRoot) {
  const p = join(root, "CHANGELOG.md");
  if (!existsSync(p)) return null;
  const s = parse(readFileSync(p, "utf8")).sections.find((x) => x.version === version);
  return s ? trimBlank(s.lines) : null;
}

// ---------- PR check ----------
// title: PR title. files: changed paths (forward slashes). addons: folder names.
// unreleased(addon): does that add-on's CHANGELOG.md have Unreleased entries on the PR head?
export function checkPr({ title, files, addons, unreleased, noChangelog = false, version = null }) {
  const problems = [];
  const names = new Map(addons.map((a) => [displayName(a), a]));
  const scopes = [...names.keys(), ...OTHER_SCOPES];
  const m = title.match(TITLE);
  if (!m) problems.push(`PR title "${title}" must look like "<Scope>: <summary>", e.g. "Cooper City: kitchen islands"`);
  else {
    const [, scope, summary] = m;
    if (!scopes.includes(scope)) problems.push(`PR title scope "${scope}" is not one of: ${scopes.join(", ")}`);
    if (/\.$/.test(summary)) problems.push("PR title: no full stop at the end");
    if (title.length > MAX_TITLE) problems.push(`PR title is ${title.length} characters; keep it to ${MAX_TITLE}`);
    if (scope === "Release" && version && summary !== `v${version}`) problems.push(`Release PR title must be "Release: v${version}" (package.json version)`);
    const touched = addons.filter((a) => files.some((f) => f.startsWith(`${a}/`)));
    const own = names.get(scope);
    if (own && touched.some((a) => a !== own))
      problems.push(`"${scope}:" PR also changes ${touched.filter((a) => a !== own).join(", ")}: one add-on per PR (split it), or scope "${BUNDLE}" for a change to several`);
  }
  if (!noChangelog)
    for (const a of addons) {
      const gameplay = files.filter((f) => f.startsWith(`${a}/packs/`) || f.startsWith(`${a}/src/`));
      if (!gameplay.length) continue;
      if (!files.includes(`${a}/CHANGELOG.md`) || !unreleased(a))
        problems.push(`${a} changed (${gameplay.length} file(s) in packs/ or src/) but ${a}/CHANGELOG.md has no new "## Unreleased" entry. Add one, or label the PR no-changelog if players can't notice the change`);
    }
  return problems;
}

// ---------- CLI ----------
function fail(lines) {
  console.error([].concat(lines).join("\n"));
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...args] = process.argv.slice(2);
  const version = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).version;

  if (cmd === "lint") {
    const problems = lintAll();
    if (problems.length) fail([`Changelog check FAILED (${problems.length}):`, ...problems.map((p) => `  ${p}`)]);
    console.log("Changelog check: OK");
  } else if (cmd === "release") {
    const i = args.indexOf("--date");
    const date = i >= 0 ? args[i + 1] : new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) fail(`--date must be YYYY-MM-DD, got ${date}`);
    let result;
    try {
      result = release(version, date);
    } catch (err) {
      fail(err.message);
    }
    for (const [path, text] of Object.entries(result.files)) writeFileSync(path, text);
    console.log(`Changelogs released as ${version} - ${date}: ${result.changed.join(", ")}`);
  } else if (cmd === "notes") {
    const lines = bundleSection(args[0] ?? version);
    if (!lines) fail(`CHANGELOG.md has no section for ${args[0] ?? version}`);
    console.log(lines.join("\n"));
  } else if (cmd === "pr") {
    const { TITLE: title = "", BASE: base, HEAD: head = "HEAD", NO_CHANGELOG } = process.env;
    if (!base) fail("pr needs env BASE (base commit) and TITLE");
    const files = execFileSync("git", ["diff", "--name-only", `${base}...${head}`], { cwd: repoRoot, encoding: "utf8" })
      .split("\n").filter(Boolean);
    const unreleased = (a) => {
      try {
        const text = execFileSync("git", ["show", `${head}:${a}/CHANGELOG.md`], { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
        const before = (() => {
          try {
            return execFileSync("git", ["show", `${base}:${a}/CHANGELOG.md`], { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
          } catch {
            return "";
          }
        })();
        const entries = (t) => (parse(t).sections[0]?.heading === "Unreleased" ? parse(t).sections[0].lines.filter((l) => /^\s*- \S/.test(l)) : []);
        const now = entries(text), was = new Set(entries(before));
        return now.some((l) => !was.has(l)); // at least one new entry
      } catch {
        return false;
      }
    };
    const problems = checkPr({ title, files, addons: findAddons(), unreleased, noChangelog: NO_CHANGELOG === "true", version });
    if (problems.length) fail([`PR check FAILED (${problems.length}):`, ...problems.map((p) => `  - ${p}`)]);
    console.log(`PR check: OK (${files.length} changed files)`);
  } else {
    fail("Usage: node tools/changelog.mjs <lint | release [--date YYYY-MM-DD] | notes [version] | pr>");
  }
}
