// Packages add-ons as .mcaddon files for the iPad (and the public releases repo).
// Usage: node tools/package.mjs [Addon-Name ...] [--check-against <url-or-path>] [--out <dir>] [--preview <tag>]
//   (no names = all add-ons; default out = dist/ in the repo root)
//
// Writes to <out>/:
//   <Addon>.mcaddon       zip with <Addon>-BP/ and <Addon>-RP/, assembled like deploy.mjs
//   Family-Mods.mcaddon   every packaged add-on in one file
//   versions.json         { version, addons: { <Addon>: { bpUuid, rpUuid, hash } } }
//   release-notes.md      notes for the GitHub release
//
// The whole repo shares one version: "version" in package.json. Every manifest's header,
// module and BP->RP dependency version must equal it (set them with npm run version:set).
// --check-against <previous versions.json>: fails unless the version is higher than the
// previous one. HTTP 404 = first release. Per-add-on hashes say what changed.
//
// --preview <tag>: a test build for a phone or iPad, not a release (see preview.yml). Writes
// <Addon>-Preview.mcaddon, Family-Mods-Preview.mcaddon and preview-notes.md instead. Every pack
// gets its own uuid (derived from the real one), "[Preview] " before its name and a version from
// the current UTC time ([YYYY, MMDD, HHMM]), so it installs next to the released packs and each
// new preview replaces the last one. <tag> is the release tag the files go to (download links).
// --preview-version x.y.z fixes the version (tests). --preview-ref <text> names the source in notes.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import { repoRoot, selectAddons } from "./addons.mjs";
import { checkJson } from "./check.mjs";
import { bundleSection, displayName } from "./changelog.mjs";

const RELEASES_REPO = "SSouik/minecraft-mods-releases";
const IPAD_LINK = `https://github.com/${RELEASES_REPO}/releases/latest/download/Family-Mods.mcaddon`;

function fail(lines) {
  console.error([].concat(lines).join("\n"));
  process.exit(1);
}

// ---------- arguments ----------
const names = [];
let checkAgainst = null;
let outDir = join(repoRoot, "dist");
let previewTag = null;
let previewVersionText = null;
let previewRef = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--check-against") checkAgainst = argv[++i];
  else if (argv[i] === "--out") outDir = resolve(argv[++i] ?? "");
  else if (argv[i] === "--preview") previewTag = argv[++i];
  else if (argv[i] === "--preview-version") previewVersionText = argv[++i];
  else if (argv[i] === "--preview-ref") previewRef = argv[++i];
  else if (argv[i].startsWith("--")) fail(`Unknown option ${argv[i]}`);
  else names.push(argv[i]);
}
if (argv.includes("--check-against") && !checkAgainst) fail("--check-against needs a URL or file path");
if (argv.includes("--preview") && !/^[a-z0-9][a-z0-9._-]*$/.test(previewTag ?? ""))
  fail("--preview needs a release tag: lowercase letters, digits, dots and dashes (e.g. preview-souls-rng-wind-glaive)");
if (previewTag && checkAgainst) fail("--preview and --check-against don't go together: a preview is not a release");
if ((previewVersionText || previewRef) && !previewTag) fail("--preview-version and --preview-ref need --preview");
const addons = selectAddons(names);

// ---------- version ----------
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const parseVersion = (t) => (SEMVER.exec(String(t)) ?? []).slice(1, 4).map(Number);
const cmpVersion = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const version = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).version;
const versionArr = parseVersion(version);
if (versionArr.length !== 3) fail(`package.json version "${version}" is not x.y.z`);

// Preview version: given, or the current UTC time as [YYYY, MMDD, HHMM] (always goes up).
let previewVersion = null;
if (previewTag) {
  if (previewVersionText) {
    previewVersion = parseVersion(previewVersionText);
    if (previewVersion.length !== 3) fail(`--preview-version "${previewVersionText}" is not x.y.z`);
  } else {
    const d = new Date();
    previewVersion = [d.getUTCFullYear(), (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), d.getUTCHours() * 100 + d.getUTCMinutes()];
  }
}

// Name-based uuid (RFC 4122 version 5) in a fixed namespace: the same real uuid always gives the
// same preview uuid, so a new preview updates the previous one on the device.
const PREVIEW_NAMESPACE = "6f1d2c8e-3a57-4b0e-9d41-7c2b5e8a9f30";
function previewUuid(uuid) {
  const ns = Buffer.from(PREVIEW_NAMESPACE.replace(/-/g, ""), "hex");
  const h = createHash("sha1").update(ns).update(String(uuid).toLowerCase()).digest().subarray(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

// The preview copy of a manifest: new uuids (header, modules, and dependencies on our own packs),
// preview version everywhere a pack version was, "[Preview] " name, and the source in the description.
function previewManifest(m, ownUuids) {
  const out = structuredClone(m);
  out.header.uuid = previewUuid(out.header.uuid);
  out.header.version = previewVersion;
  out.header.name = `[Preview] ${out.header.name}`;
  if (previewRef) out.header.description = `Preview of ${previewRef}. ${out.header.description ?? ""}`.trim();
  for (const mod of out.modules ?? []) {
    mod.uuid = previewUuid(mod.uuid);
    mod.version = previewVersion;
  }
  for (const dep of out.dependencies ?? [])
    if (dep.uuid && ownUuids.has(dep.uuid)) {
      dep.uuid = previewUuid(dep.uuid);
      dep.version = previewVersion;
    }
  return out;
}

// ---------- strict JSON check ----------
const json = checkJson(addons);
if (json.problems.length > 0) fail(["JSON check FAILED:", ...json.problems.map((p) => `  ${p}`)]);

// ---------- manifest validation ----------
const readJson = (p) => JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const vText = (v) => (Array.isArray(v) ? v.join(".") : JSON.stringify(v));
const sameVersion = (v) => Array.isArray(v) && v.length === 3 && cmpVersion(v, versionArr) === 0;

const errors = [];
const info = {};
for (const addon of addons) {
  const bpDir = join(repoRoot, addon, "packs", "BP");
  const rpDir = join(repoRoot, addon, "packs", "RP");
  const bpPath = `${addon}/packs/BP/manifest.json`;
  const rpPath = `${addon}/packs/RP/manifest.json`;
  const bp = readJson(join(bpDir, "manifest.json"));
  const rp = existsSync(join(rpDir, "manifest.json")) ? readJson(join(rpDir, "manifest.json")) : null;

  const want = (v, where) => {
    if (!sameVersion(v)) errors.push(`${addon}: ${where} is ${vText(v)}, expected ${version} (package.json)`);
  };
  want(bp.header?.version, `${bpPath} header.version`);
  (bp.modules ?? []).forEach((m, i) => want(m.version, `${bpPath} modules[${i}] (${m.type}) version`));
  if (rp) {
    want(rp.header?.version, `${rpPath} header.version`);
    (rp.modules ?? []).forEach((m, i) => want(m.version, `${rpPath} modules[${i}] (${m.type}) version`));
    const dep = (bp.dependencies ?? []).find((d) => d.uuid === rp.header?.uuid);
    if (!dep) errors.push(`${addon}: ${bpPath} has no dependency on the RP uuid ${rp.header?.uuid}`);
    else if (cmpVersion(dep.version ?? [], rp.header.version ?? []) !== 0 || !Array.isArray(dep.version))
      errors.push(`${addon}: ${bpPath} depends on RP version ${vText(dep.version)} but the RP header is ${vText(rp.header.version)}`);
  }
  for (const m of bp.modules ?? []) {
    if (m.type !== "script") continue;
    const rel = String(m.entry ?? "scripts/main.js").replace(/^scripts\//, "");
    if (!existsSync(join(repoRoot, addon, "build", rel)))
      errors.push(`${addon}: script module entry ${m.entry} needs ${addon}/build/${rel}, which is missing. Run npm run build.`);
  }
  info[addon] = { bpDir, rpDir: rp ? rpDir : null, bpUuid: bp.header?.uuid, rpUuid: rp?.header?.uuid ?? null };
}
if (errors.length > 0) {
  fail(["Manifest check FAILED:", ...errors.map((e) => `  ${e}`), "", `Version mismatches: npm run version:set -- ${version} puts every manifest on package.json's version.`]);
}

// ---------- assemble files (same rules as deploy.mjs) ----------
function* walk(dir, prefix, skipMd) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (skipMd && e.name.toLowerCase().endsWith(".md")) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) yield* walk(full, `${prefix}${e.name}/`, skipMd);
    else if (e.isFile()) yield { path: `${prefix}${e.name}`, data: readFileSync(full) };
  }
}

function packFiles(addon) {
  const { bpDir, rpDir } = info[addon];
  const files = new Map();
  for (const f of walk(bpDir, `${addon}-BP/`, true)) files.set(f.path, f.data);
  const build = join(repoRoot, addon, "build");
  if (existsSync(build)) for (const f of walk(build, `${addon}-BP/scripts/`, false)) files.set(f.path, f.data);
  if (rpDir) for (const f of walk(rpDir, `${addon}-RP/`, true)) files.set(f.path, f.data);
  if (previewVersion) {
    const own = new Set(Object.values(info).flatMap((x) => [x.bpUuid, x.rpUuid]).filter(Boolean));
    for (const p of [`${addon}-BP/manifest.json`, `${addon}-RP/manifest.json`])
      if (files.has(p)) files.set(p, Buffer.from(JSON.stringify(previewManifest(readJson(join(p.endsWith("-BP/manifest.json") ? bpDir : rpDir, "manifest.json")), own), null, 2) + "\n"));
  }
  return [...files].map(([path, data]) => ({ path, data })).sort((a, b) => (a.path < b.path ? -1 : 1));
}

// Content hash for "changed / unchanged". Ignores the pack version numbers (they change every
// release) and CRLF vs LF (Windows checkout vs CI), so it only moves when content moves.
function contentHash(files) {
  const h = createHash("sha256");
  for (const { path, data } of files) {
    let body = data;
    if (/^[^/]+-(BP|RP)\/manifest\.json$/.test(path)) {
      const m = JSON.parse(data.toString("utf8").replace(/^\uFEFF/, ""));
      if (m.header) m.header.version = null;
      for (const x of m.modules ?? []) x.version = null;
      for (const x of m.dependencies ?? []) if (x.uuid) x.version = null;
      body = Buffer.from(JSON.stringify(m));
    } else if (!data.includes(0)) {
      body = Buffer.from(data.toString("latin1").replace(/\r\n/g, "\n"), "latin1");
    }
    h.update(`${path}\0${createHash("sha256").update(body).digest("hex")}\n`);
  }
  return h.digest("hex");
}

// ---------- minimal deterministic zip writer ----------
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const DOS_TIME = 0; // 00:00:00
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01: fixed, so equal input gives equal bytes

function zip(files) {
  // Add folder entries so every unzip tool shows the pack folders.
  const dirs = new Set();
  for (const { path } of files) {
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/") + "/");
  }
  const entries = [...[...dirs].map((path) => ({ path, data: Buffer.alloc(0) })), ...files].sort((a, b) =>
    a.path < b.path ? -1 : 1,
  );

  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { path, data } of entries) {
    const name = Buffer.from(path, "utf8");
    const isDir = path.endsWith("/");
    const crc = crc32(data);
    let method = 0;
    let body = data;
    if (!isDir && data.length > 0) {
      const deflated = deflateRawSync(data, { level: 9 });
      if (deflated.length < data.length) {
        method = 8;
        body = deflated;
      }
    }
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4); // made by (MS-DOS, 2.0)
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(name.length, 28);
    // extra len, comment len, disk start, internal attrs = 0
    cd.writeUInt32LE(isDir ? 0x10 : 0, 38); // external attrs: directory flag
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);
    offset += local.length + name.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  if (entries.length > 0xffff || offset > 0xffffffff) fail("Package too large for a plain zip");
  return Buffer.concat([...chunks, cdBuf, end]);
}

// ---------- previous release ----------
async function loadPrevious(source) {
  if (/^https?:\/\//i.test(source)) {
    let res;
    try {
      res = await fetch(source, { redirect: "follow" });
    } catch (err) {
      fail(`Could not fetch ${source}: ${err.cause?.message ?? err.message}`);
    }
    if (res.status === 404) return null;
    if (!res.ok) fail(`Could not fetch ${source}: HTTP ${res.status} ${res.statusText}`);
    try {
      return JSON.parse(await res.text());
    } catch {
      fail(`${source} is not valid JSON`);
    }
  }
  if (!existsSync(source)) fail(`Previous versions file not found: ${source}`);
  return readJson(source);
}

let previous = null;
let compared = false;
if (checkAgainst) {
  previous = await loadPrevious(checkAgainst);
  compared = true;
  if (previous === null) {
    console.log(`Note: no previous release at ${checkAgainst} (404). Treating ${version} as the first release.`);
  } else {
    const prevArr = parseVersion(previous.version);
    if (prevArr.length !== 3) fail(`Previous versions.json has no usable "version" (got ${JSON.stringify(previous.version)})`);
    const diff = cmpVersion(versionArr, prevArr);
    if (diff <= 0) {
      fail([
        `Version check FAILED: package.json version ${version} is ${diff < 0 ? "LOWER than" : "the same as"} the last release ${previous.version}; it must be higher.`,
        "Bump it first: npm run version:set -- patch   (or minor / major), then rebuild, commit and tag.",
      ]);
    }
  }
}

// ---------- write ----------
mkdirSync(outDir, { recursive: true });
const suffix = previewVersion ? "-Preview" : "";
const all = [];
const versions = { version, addons: {} };
const rows = [];
for (const addon of addons) {
  const files = packFiles(addon);
  all.push(...files);
  const hash = contentHash(files);
  const bytes = zip(files);
  writeFileSync(join(outDir, `${addon}${suffix}.mcaddon`), bytes);
  versions.addons[addon] = { bpUuid: info[addon].bpUuid, rpUuid: info[addon].rpUuid, hash };

  let status = "-";
  if (compared) {
    const prev = previous?.addons?.[addon];
    status = !prev ? "new" : prev.hash === hash ? "unchanged" : "changed";
  }
  rows.push({ addon, status, files: files.length, size: bytes.length });
}
all.sort((a, b) => (a.path < b.path ? -1 : 1));
const family = zip(all);
writeFileSync(join(outDir, `Family-Mods${suffix}.mcaddon`), family);
const removed = compared && previous?.addons ? Object.keys(previous.addons).filter((a) => !addons.includes(a)) : [];

// ---------- preview notes ----------
if (previewVersion) {
  const pv = previewVersion.join(".");
  const url = (file) => `https://github.com/${RELEASES_REPO}/releases/download/${previewTag}/${file}`;
  const notes = [
    `**Test build, not a release.** Preview ${pv}${previewRef ? ` of ${previewRef}` : ""}. Replaced by the next preview of the same branch and deleted after a while.`,
    "",
    `Everything: [Family-Mods-Preview.mcaddon](${url("Family-Mods-Preview.mcaddon")})`,
    "",
    "| Add-on | Download |",
    "|---|---|",
    ...rows.map((r) => `| ${displayName(r.addon)} | [${r.addon}-Preview.mcaddon](${url(`${r.addon}-Preview.mcaddon`)}) |`),
    "",
    "## Install on a phone or iPad",
    "",
    "1. Tap the link above in Safari (or Chrome on Android), then open the downloaded file with **Minecraft**. It imports packs named **[Preview] ...**.",
    "2. Use a **test world**: edit it, and under **Behavior Packs** and **Resource Packs** turn on the [Preview] packs. Don't turn on the released pack of the same add-on in that world too (same items twice).",
    "3. A newer preview of the same branch replaces this one when you import it (higher version, same preview pack id). Worlds keep the packs they had.",
    "",
    "Preview packs are separate packs from the released ones, so what an add-on saves in a world (like a rolled power) may not carry over between them.",
    "",
  ].join("\n");
  writeFileSync(join(outDir, "preview-notes.md"), notes);
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`\nPackaged preview ${pv} (repo version ${version}) -> ${outDir}`);
  for (const r of rows) console.log(`  ${r.addon}-Preview.mcaddon  ${kb(r.size)}`);
  console.log(`  Family-Mods-Preview.mcaddon  ${kb(family.length)}`);
  console.log(`Download after upload: ${url("Family-Mods-Preview.mcaddon")}`);
  process.exit(0);
}
writeFileSync(join(outDir, "versions.json"), JSON.stringify(versions, null, 2) + "\n");

// ---------- release notes ----------
// What's new comes from CHANGELOG.md (built by `node tools/changelog.mjs release`). A real release
// (--check-against) must have that section; a changed add-on without its own entry only warns.
const whatsNew = bundleSection(version);
if (compared && !whatsNew)
  fail(`CHANGELOG.md has no "## ${version} - <date>" section. Run: node tools/changelog.mjs release   (moves every ## Unreleased into ${version}), commit, then tag.`);
const inChangelog = new Set((whatsNew ?? []).filter((l) => l.startsWith("### ")).map((l) => l.slice(4).trim()));
for (const r of rows)
  if ((r.status === "new" || r.status === "changed") && !inChangelog.has(displayName(r.addon)))
    console.warn(`Warning: ${r.addon} is ${r.status} since the last release but has no ${version} entry in CHANGELOG.md`);
const download = (file) => `https://github.com/${RELEASES_REPO}/releases/download/v${version}/${file}`;
const latest = (file) => `https://github.com/${RELEASES_REPO}/releases/latest/download/${file}`;
const notes = [
  `Family Mods ${version}: every add-on in one file: [Family-Mods.mcaddon](${download("Family-Mods.mcaddon")}).`,
  "",
  "| Add-on | Download this version | Always the newest | Since last release |",
  "|---|---|---|---|",
  `| **Family Mods** (all of them) | [Family-Mods.mcaddon](${download("Family-Mods.mcaddon")}) | [link](${IPAD_LINK}) | |`,
  ...rows.map((r) => `| ${displayName(r.addon)} | [${r.addon}.mcaddon](${download(`${r.addon}.mcaddon`)}) | [link](${latest(`${r.addon}.mcaddon`)}) | ${r.status === "-" ? "not compared" : r.status} |`),
  ...removed.map((a) => `| ${displayName(a)} | - | - | removed |`),
  "",
  ...(whatsNew ? ["## What's new", "", ...whatsNew, ""] : []),
  "## Install on the iPad",
  "",
  `1. In Safari, open ${IPAD_LINK} (bookmark it: it always points at the newest release).`,
  "2. Safari downloads it (tap **Download** if asked). Open the file from **Files > Downloads** and share or open it with **Minecraft**. Minecraft imports every pack.",
  "3. In Minecraft, edit the world (or create a new one) and turn on the packs under **Behavior Packs** and **Resource Packs**.",
  "",
  "One add-on only: download its own `.mcaddon` from the table above instead. Each \"Always the newest\" link can be bookmarked too.",
  "",
  "If Fish Weapons won't update: delete the old Fish Weapons packs in Minecraft (**Settings > Storage**), then import again; an old hand-made 1.0.0 copy counts as newer than this release.",
  "",
].join("\n");
writeFileSync(join(outDir, "release-notes.md"), notes);

// ---------- summary ----------
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const w = Math.max(...rows.map((r) => r.addon.length), "Family-Mods".length);
console.log(`\nPackaged version ${version} -> ${outDir}`);
console.log(`${"Add-on".padEnd(w)}  ${"Version".padEnd(8)} ${"Status".padEnd(10)} ${"Files".padStart(5)} ${"Size".padStart(10)}`);
for (const r of rows)
  console.log(`${r.addon.padEnd(w)}  ${version.padEnd(8)} ${r.status.padEnd(10)} ${String(r.files).padStart(5)} ${kb(r.size).padStart(10)}`);
console.log(`${"Family-Mods".padEnd(w)}  ${version.padEnd(8)} ${"".padEnd(10)} ${String(all.length).padStart(5)} ${kb(family.length).padStart(10)}`);
for (const a of removed) console.log(`${a.padEnd(w)}  removed since the last release`);
