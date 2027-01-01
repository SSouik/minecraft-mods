// Packages add-ons as .mcaddon files for the iPad (and this repo's GitHub releases).
// Usage: node tools/package.mjs [Addon-Name ...] [--check-against <url-or-path>] [--out <dir>] [--beta <tag>]
//   (no names = all add-ons; default out = dist/ in the repo root)
//
// Writes to <out>/:
//   <Addon>.mcaddon       zip with <Addon>-BP/ and <Addon>-RP/, assembled like deploy.mjs
//   Family-Mods.mcaddon   every packaged add-on in one file
//   versions.json         { version, addons: { <Addon>: { bpUuid, rpUuid, hash } } }
//   release-notes.md      notes for the GitHub release
//   <Addon>.mctemplate    a world template, for an add-on with its own map (<Addon>/map/template.json and
//                         <Addon>/map/world/, made by tools/make-map.mjs): that world with the add-on's packs in it
//
// The whole repo shares one version: "version" in package.json. Every manifest's header,
// module and BP->RP dependency version must equal it (set them with npm run version:set).
// --check-against <previous versions.json>: fails unless the version is higher than the
// previous one. HTTP 404 = first release. Per-add-on hashes say what changed.
//
// --beta <tag>: a test build for a phone or iPad, not a release (see beta.yml). Writes
// <Addon>-Beta.mcaddon, Family-Mods-Beta.mcaddon and beta-notes.md instead. Every pack
// gets its own uuid (derived from the real one), "[Beta] " before its name and a version from
// the current UTC time ([YYYY, MMDD, HHMM]), so it installs next to the released packs and each
// new beta replaces the last one. <tag> is the release tag the files go to (download links).
// --beta-version x.y.z fixes the version (tests). --beta-ref <text> names the source in notes.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { deflateRawSync } from "node:zlib";
import { repoRoot, selectAddons } from "./addons.mjs";
import { checkJson } from "./check.mjs";
import { bundleSection, displayName } from "./changelog.mjs";

const RELEASES_REPO = "SSouik/minecraft-mods";
const IPAD_LINK = `https://github.com/${RELEASES_REPO}/releases/latest/download/Family-Mods.mcaddon`;

function fail(lines) {
  console.error([].concat(lines).join("\n"));
  process.exit(1);
}

// ---------- arguments ----------
const names = [];
let checkAgainst = null;
let outDir = join(repoRoot, "dist");
let betaTag = null;
let betaVersionText = null;
let betaRef = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--check-against") checkAgainst = argv[++i];
  else if (argv[i] === "--out") outDir = resolve(argv[++i] ?? "");
  else if (argv[i] === "--beta") betaTag = argv[++i];
  else if (argv[i] === "--beta-version") betaVersionText = argv[++i];
  else if (argv[i] === "--beta-ref") betaRef = argv[++i];
  else if (argv[i].startsWith("--")) fail(`Unknown option ${argv[i]}`);
  else names.push(argv[i]);
}
if (argv.includes("--check-against") && !checkAgainst) fail("--check-against needs a URL or file path");
if (argv.includes("--beta") && !/^[a-z0-9][a-z0-9._-]*$/.test(betaTag ?? ""))
  fail("--beta needs a release tag: lowercase letters, digits, dots and dashes (e.g. beta-souls-rng-wind-glaive)");
if (betaTag && checkAgainst) fail("--beta and --check-against don't go together: a beta is not a release");
if ((betaVersionText || betaRef) && !betaTag) fail("--beta-version and --beta-ref need --beta");
const addons = selectAddons(names);

// ---------- version ----------
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const parseVersion = (t) => (SEMVER.exec(String(t)) ?? []).slice(1, 4).map(Number);
const cmpVersion = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const version = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).version;
const versionArr = parseVersion(version);
if (versionArr.length !== 3) fail(`package.json version "${version}" is not x.y.z`);

// Beta version: given, or the current UTC time as [YYYY, MMDD, HHMM] (always goes up).
let betaVersion = null;
if (betaTag) {
  if (betaVersionText) {
    betaVersion = parseVersion(betaVersionText);
    if (betaVersion.length !== 3) fail(`--beta-version "${betaVersionText}" is not x.y.z`);
  } else {
    const d = new Date();
    betaVersion = [d.getUTCFullYear(), (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), d.getUTCHours() * 100 + d.getUTCMinutes()];
  }
}

// Name-based uuid (RFC 4122 version 5) in a fixed namespace: the same real uuid always gives the
// same beta uuid, so a new beta updates the previous one on the device.
// Unchanged since betas were called previews, so a beta replaces an old preview on the device.
const BETA_NAMESPACE = "6f1d2c8e-3a57-4b0e-9d41-7c2b5e8a9f30";
function betaUuid(uuid) {
  const ns = Buffer.from(BETA_NAMESPACE.replace(/-/g, ""), "hex");
  const h = createHash("sha1").update(ns).update(String(uuid).toLowerCase()).digest().subarray(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

// The beta copy of a manifest: new uuids (header, modules, and dependencies on our own packs),
// beta version everywhere a pack version was, "[Beta] " name, and the source in the description.
function betaManifest(m, ownUuids) {
  const out = structuredClone(m);
  out.header.uuid = betaUuid(out.header.uuid);
  out.header.version = betaVersion;
  out.header.name = `[Beta] ${out.header.name}`;
  if (betaRef) out.header.description = `Beta of ${betaRef}. ${out.header.description ?? ""}`.trim();
  for (const mod of out.modules ?? []) {
    mod.uuid = betaUuid(mod.uuid);
    mod.version = betaVersion;
  }
  for (const dep of out.dependencies ?? [])
    if (dep.uuid && ownUuids.has(dep.uuid)) {
      dep.uuid = betaUuid(dep.uuid);
      dep.version = betaVersion;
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
  if (betaVersion) {
    const own = new Set(Object.values(info).flatMap((x) => [x.bpUuid, x.rpUuid]).filter(Boolean));
    for (const p of [`${addon}-BP/manifest.json`, `${addon}-RP/manifest.json`])
      if (files.has(p)) files.set(p, Buffer.from(JSON.stringify(betaManifest(readJson(join(p.endsWith("-BP/manifest.json") ? bpDir : rpDir, "manifest.json")), own), null, 2) + "\n"));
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

// ---------- world template (an add-on that comes with its own world: Emberwood's Hushwood) ----------
// <Addon>/map/template.json names it; <Addon>/map/world/ holds level.dat and db/ (tools/make-map.mjs).
// The .mctemplate is that world with the add-on's packs inside it, switched on.
function templateFor(addon) {
  const dir = join(repoRoot, addon, "map");
  const worldDir = join(dir, "world");
  if (!existsSync(join(dir, "template.json")) || !existsSync(join(worldDir, "level.dat"))) return null;
  const meta = readJson(join(dir, "template.json"));
  const files = [];
  const packs = { behavior_packs: [], resource_packs: [] };
  for (const f of packFiles(addon)) {
    const [top, ...rest] = f.path.split("/");
    const kind = top.endsWith("-BP") ? "behavior_packs" : "resource_packs";
    files.push({ path: `${kind}/${top}/${rest.join("/")}`, data: f.data });
    if (rest.join("/") === "manifest.json") {
      const m = JSON.parse(f.data.toString("utf8").replace(/^\uFEFF/, ""));
      packs[kind].push({ pack_id: m.header.uuid, version: m.header.version });
    }
  }
  const tv = betaVersion ?? versionArr;
  const uuid = (u) => (betaVersion ? betaUuid(u) : u);
  const name = betaVersion ? `[Beta] ${meta.name}` : meta.name;
  const manifest = {
    format_version: 2,
    header: {
      name,
      description: betaRef ? `Beta of ${betaRef}. ${meta.description}` : meta.description,
      uuid: uuid(meta.uuid),
      version: tv,
      lock_template_options: false,
      base_game_version: meta.baseGameVersion,
      allow_random_seed: false,
    },
    modules: [{ type: "world_template", uuid: uuid(meta.moduleUuid), version: tv }],
  };
  const json = (o) => Buffer.from(JSON.stringify(o, null, 2) + "\n");
  files.push({ path: "manifest.json", data: json(manifest) });
  files.push({ path: "world_behavior_packs.json", data: json(packs.behavior_packs) });
  files.push({ path: "world_resource_packs.json", data: json(packs.resource_packs) });
  files.push({ path: "levelname.txt", data: Buffer.from(betaVersion ? `[Beta] ${meta.levelName}` : meta.levelName) });
  for (const f of walk(worldDir, "", false)) files.push(f);
  return { name, files: files.sort((a, b) => (a.path < b.path ? -1 : 1)) };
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
const suffix = betaVersion ? "-Beta" : "";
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
  const template = templateFor(addon);
  let templateSize = 0;
  if (template) {
    const t = zip(template.files);
    templateSize = t.length;
    writeFileSync(join(outDir, `${addon}${suffix}.mctemplate`), t);
  }
  rows.push({ addon, status, files: files.length, size: bytes.length, template: template ? { name: template.name, size: templateSize } : null });
}
all.sort((a, b) => (a.path < b.path ? -1 : 1));
const family = zip(all);
writeFileSync(join(outDir, `Family-Mods${suffix}.mcaddon`), family);
const removed = compared && previous?.addons ? Object.keys(previous.addons).filter((a) => !addons.includes(a)) : [];

/** Notes lines for the world templates: they are worlds to create, not packs to switch on. */
function templateNotes(link, suffix) {
  const worlds = rows.filter((r) => r.template);
  if (worlds.length === 0) return [];
  return [
    "**Worlds** (open the file with Minecraft, then Create New > Templates; the packs are already in the world):",
    "",
    ...worlds.map((r) => `- ${r.template.name}: [${r.addon}${suffix}.mctemplate](${link(`${r.addon}${suffix}.mctemplate`)})`),
    "",
  ];
}

// ---------- beta notes ----------
if (betaVersion) {
  const pv = betaVersion.join(".");
  const url = (file) => `https://github.com/${RELEASES_REPO}/releases/download/${betaTag}/${file}`;
  const notes = [
    `**Test build, not a release.** Beta ${pv}${betaRef ? ` of ${betaRef}` : ""}. Replaced by the next beta of the same branch and deleted after a while.`,
    "",
    `Everything: [Family-Mods-Beta.mcaddon](${url("Family-Mods-Beta.mcaddon")})`,
    "",
    "| Add-on | Download |",
    "|---|---|",
    ...rows.map((r) => `| ${displayName(r.addon)} | [${r.addon}-Beta.mcaddon](${url(`${r.addon}-Beta.mcaddon`)}) |`),
    "",
    ...templateNotes(url, "-Beta"),
    "## Install on a phone or iPad",
    "",
    "1. Tap the link above in Safari (or Chrome on Android), then open the downloaded file with **Minecraft**. It imports packs named **[Beta] ...**.",
    "2. Use a **test world**: edit it, and under **Behavior Packs** and **Resource Packs** turn on the [Beta] packs. Don't turn on the released pack of the same add-on in that world too (same items twice).",
    "3. A newer beta of the same branch replaces this one when you import it (higher version, same beta pack id). Worlds keep the packs they had.",
    "",
    "Beta packs are separate packs from the released ones, so what an add-on saves in a world (like a rolled power) may not carry over between them.",
    "",
  ].join("\n");
  writeFileSync(join(outDir, "beta-notes.md"), notes);
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`\nPackaged beta ${pv} (repo version ${version}) -> ${outDir}`);
  for (const r of rows) console.log(`  ${r.addon}-Beta.mcaddon  ${kb(r.size)}${r.template ? `, ${r.addon}-Beta.mctemplate ${kb(r.template.size)}` : ""}`);
  console.log(`  Family-Mods-Beta.mcaddon  ${kb(family.length)}`);
  console.log(`Download after upload: ${url("Family-Mods-Beta.mcaddon")}`);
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
  ...templateNotes(download, ""),
  ...(whatsNew ? ["## What's new", "", ...whatsNew, ""] : []),
  "## Install on the iPad",
  "",
  `1. In Safari, open ${IPAD_LINK} (bookmark it: it always points at the newest release).`,
  "2. Safari downloads it (tap **Download** if asked). Open the file from **Files > Downloads** and share or open it with **Minecraft**. Minecraft imports every pack.",
  "3. In Minecraft, edit the world (or create a new one) and turn on the packs under **Behavior Packs** and **Resource Packs**.",
  "",
  "One add-on only: download its own `.mcaddon` from the table above instead. Each \"Always the newest\" link can be bookmarked too.",
  "",
  "Fish Weapons is no longer part of Family Mods (it will come back in a Fisherman add-on): you can delete its old packs in Minecraft (**Settings > Storage**).",
  "",
].join("\n");
writeFileSync(join(outDir, "release-notes.md"), notes);

// ---------- summary ----------
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const w = Math.max(...rows.map((r) => r.addon.length), "Family-Mods".length);
console.log(`\nPackaged version ${version} -> ${outDir}`);
console.log(`${"Add-on".padEnd(w)}  ${"Version".padEnd(8)} ${"Status".padEnd(10)} ${"Files".padStart(5)} ${"Size".padStart(10)}`);
for (const r of rows) {
  console.log(`${r.addon.padEnd(w)}  ${version.padEnd(8)} ${r.status.padEnd(10)} ${String(r.files).padStart(5)} ${kb(r.size).padStart(10)}`);
  if (r.template) console.log(`${"".padEnd(w)}  world template ${r.addon}.mctemplate ${kb(r.template.size)}`);
}
console.log(`${"Family-Mods".padEnd(w)}  ${version.padEnd(8)} ${"".padEnd(10)} ${String(all.length).padStart(5)} ${kb(family.length).padStart(10)}`);
for (const a of removed) console.log(`${a.padEnd(w)}  removed since the last release`);
