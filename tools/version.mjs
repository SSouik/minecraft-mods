// Sets the one version shared by the whole repo.
// Usage: node tools/version.mjs <x.y.z | patch | minor | major>
// Rewrites package.json, package-lock.json (root entries) and every add-on's BP and RP
// manifest: header, module and BP->RP dependency versions. Number arrays are edited in
// place so each file keeps its own formatting. The "@minecraft/server" dependency
// version (a string) is never touched.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findAddons, repoRoot } from "./addons.mjs";

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function parseVersion(text) {
  const m = SEMVER.exec(String(text));
  return m ? m.slice(1, 4).map(Number) : null;
}

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: npm run version:set -- <x.y.z | patch | minor | major>");
  process.exit(1);
}

const pkgPath = join(repoRoot, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const current = parseVersion(pkg.version);
if (!current) {
  console.error(`package.json version "${pkg.version}" is not x.y.z`);
  process.exit(1);
}

let next;
if (arg === "patch") next = [current[0], current[1], current[2] + 1];
else if (arg === "minor") next = [current[0], current[1] + 1, 0];
else if (arg === "major") next = [current[0] + 1, 0, 0];
else next = parseVersion(arg);
if (!next) {
  console.error(`Not a version: "${arg}". Use x.y.z, patch, minor or major.`);
  process.exit(1);
}
const nextText = next.join(".");

// package.json and package-lock.json: npm writes both as 2-space JSON with a trailing newline.
function setJsonVersion(path, edit) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  edit(data);
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}
setJsonVersion(pkgPath, (d) => (d.version = nextText));
const lockPath = join(repoRoot, "package-lock.json");
const hasLock = existsSync(lockPath);
if (hasLock) {
  setJsonVersion(lockPath, (d) => {
    d.version = nextText;
    if (d.packages?.[""]) d.packages[""].version = nextText;
  });
}

// Manifests: replace the three numbers of every "version": [a, b, c], keep the whitespace.
const versionArray = /("version"\s*:\s*\[\s*)(\d+)(\s*,\s*)(\d+)(\s*,\s*)(\d+)(\s*\])/g;
let files = 0;
for (const addon of findAddons()) {
  for (const pack of ["BP", "RP"]) {
    const path = join(repoRoot, addon, "packs", pack, "manifest.json");
    if (!existsSync(path)) continue;
    const before = readFileSync(path, "utf8");
    const after = before.replace(versionArray, (_m, a, _x, b, _y, c, _z, d) => `${a}${next[0]}${b}${next[1]}${c}${next[2]}${d}`);
    JSON.parse(after.replace(/^\uFEFF/, "")); // never write a broken manifest
    if (after !== before) {
      writeFileSync(path, after);
      files++;
    }
  }
}

console.log(`Version ${current.join(".")} -> ${nextText}: package.json${hasLock ? ", package-lock.json" : ""} and ${files} manifest(s) updated.`);
console.log(`Next: npm run changelog:release, npm run build, test, commit and PR "Release: v${nextText}", merging it publishes v${nextText} (the Release button does all of this: Actions -> Start a release)`);
