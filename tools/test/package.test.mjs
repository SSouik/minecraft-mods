// Tests for tools/package.mjs on the real Starter-Addon: output is complete and reproducible.
// Needs a build first (npm run build), as package.mjs requires each add-on's build/ folder.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { after, describe, test } from "node:test";
import { repoRoot } from "../addons.mjs";

const ADDON = "Starter-Addon";
const outs = [];
after(() => outs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function packageTo() {
  const out = mkdtempSync(join(tmpdir(), "mcmods-pkg-"));
  outs.push(out);
  execFileSync(process.execPath, [join(repoRoot, "tools", "package.mjs"), ADDON, "--out", out], { cwd: repoRoot, stdio: "pipe" });
  return out;
}

// File names inside a zip, read from its central directory.
function zipEntries(buf) {
  const names = [];
  for (let i = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), at = buf.readUInt32LE(i + 16), n = buf.readUInt16LE(i + 10); n > 0; n--) {
    const nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), comment = buf.readUInt16LE(at + 32);
    names.push(buf.toString("utf8", at + 46, at + 46 + nameLen));
    at += 46 + nameLen + extra + comment;
  }
  return names;
}

describe("package", { skip: !existsSync(join(repoRoot, ADDON, "build")) && "run npm run build first" }, () => {
  const first = packageTo();

  test("writes the add-on, the combined file, versions.json and release notes", () => {
    for (const f of [`${ADDON}.mcaddon`, "Family-Mods.mcaddon", "versions.json", "release-notes.md"])
      assert.ok(existsSync(join(first, f)), `missing ${f}`);
  });

  test("versions.json has package.json's version and the add-on's hash", () => {
    const versions = JSON.parse(readFileSync(join(first, "versions.json"), "utf8"));
    const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
    assert.equal(versions.version, pkg.version);
    assert.match(versions.addons[ADDON].hash, /^[0-9a-f]{16,}$/);
  });

  test(".mcaddon holds both packs with the compiled script and no .md files", () => {
    const names = zipEntries(readFileSync(join(first, `${ADDON}.mcaddon`)));
    assert.ok(names.includes(`${ADDON}-BP/manifest.json`), names.join("\n"));
    assert.ok(names.includes(`${ADDON}-RP/manifest.json`), names.join("\n"));
    assert.ok(names.some((n) => n.startsWith(`${ADDON}-BP/scripts/`) && n.endsWith(".js")), "no compiled script in BP/scripts/");
    assert.deepEqual(names.filter((n) => n.toLowerCase().endsWith(".md")), []);
  });

  test("same input gives byte-identical files", () => {
    const second = packageTo();
    for (const f of [`${ADDON}.mcaddon`, "Family-Mods.mcaddon", "versions.json"])
      assert.ok(readFileSync(join(first, f)).equals(readFileSync(join(second, f))), `${f} differs between runs`);
  });
});

describe("package --beta", { skip: !existsSync(join(repoRoot, ADDON, "build")) && "run npm run build first" }, () => {
  const out = mkdtempSync(join(tmpdir(), "mcmods-beta-"));
  outs.push(out);
  const args = [join(repoRoot, "tools", "package.mjs"), ADDON, "--out", out, "--beta", "beta-test", "--beta-version", "2026.1221.1900", "--beta-ref", "test/branch @ abc1234"];
  execFileSync(process.execPath, args, { cwd: repoRoot, stdio: "pipe" });
  const real = (pack) => JSON.parse(readFileSync(join(repoRoot, ADDON, "packs", pack, "manifest.json"), "utf8"));
  const inZip = (name) => {
    const buf = readFileSync(join(out, `${ADDON}-Beta.mcaddon`));
    assert.ok(zipEntries(buf).includes(name), `missing ${name}`);
    return name;
  };

  test("writes -Beta files and beta notes, no release files", () => {
    for (const f of [`${ADDON}-Beta.mcaddon`, "Family-Mods-Beta.mcaddon", "beta-notes.md"]) assert.ok(existsSync(join(out, f)), `missing ${f}`);
    for (const f of [`${ADDON}.mcaddon`, "Family-Mods.mcaddon", "versions.json", "release-notes.md"]) assert.ok(!existsSync(join(out, f)), `unexpected ${f}`);
    const notes = readFileSync(join(out, "beta-notes.md"), "utf8");
    assert.match(notes, /releases\/download\/beta-test\/Family-Mods-Beta\.mcaddon/);
    assert.match(notes, /test\/branch @ abc1234/);
  });

  test("beta packs get new uuids, the beta version and a [Beta] name", () => {
    inZip(`${ADDON}-BP/manifest.json`);
    const buf = readFileSync(join(out, `${ADDON}-Beta.mcaddon`));
    const manifests = {};
    for (const pack of ["BP", "RP"]) manifests[pack] = JSON.parse(readEntry(buf, `${ADDON}-${pack}/manifest.json`));
    const bp = real("BP"), rp = real("RP");
    assert.notEqual(manifests.BP.header.uuid, bp.header.uuid);
    assert.notEqual(manifests.RP.header.uuid, rp.header.uuid);
    assert.deepEqual(manifests.BP.header.version, [2026, 1221, 1900]);
    assert.ok(manifests.BP.header.name.startsWith("[Beta] "));
    const dep = manifests.BP.dependencies.find((d) => d.uuid === manifests.RP.header.uuid);
    assert.ok(dep, "BP must depend on the beta RP");
    assert.deepEqual(dep.version, [2026, 1221, 1900]);
    assert.ok(manifests.BP.dependencies.some((d) => d.module_name === "@minecraft/server"), "API dependency kept");
  });
});

// An add-on with its own world (Emberwood's Hushwood): the .mctemplate is the world with the packs in it.
const WORLD = "Emberwood";
const hasWorld = existsSync(join(repoRoot, WORLD, "build")) && existsSync(join(repoRoot, WORLD, "map", "world", "level.dat"));
describe("package world template", { skip: !hasWorld && "needs npm run build and Emberwood/map/world (node tools/make-map.mjs)" }, () => {
  const out = mkdtempSync(join(tmpdir(), "mcmods-tpl-"));
  outs.push(out);
  execFileSync(process.execPath, [join(repoRoot, "tools", "package.mjs"), WORLD, "--out", out], { cwd: repoRoot, stdio: "pipe" });
  const buf = existsSync(join(out, `${WORLD}.mctemplate`)) ? readFileSync(join(out, `${WORLD}.mctemplate`)) : Buffer.alloc(0);

  test("writes <Addon>.mctemplate with the world, its packs and a world_template manifest", () => {
    assert.ok(buf.length > 0, "no .mctemplate");
    const names = zipEntries(buf);
    for (const n of ["manifest.json", "level.dat", "levelname.txt", "world_behavior_packs.json", "world_resource_packs.json", `behavior_packs/${WORLD}-BP/manifest.json`, `behavior_packs/${WORLD}-BP/scripts/main.js`, `resource_packs/${WORLD}-RP/manifest.json`])
      assert.ok(names.includes(n), `missing ${n}`);
    assert.ok(names.includes("db/CURRENT") && names.some((n) => /^db\/MANIFEST-/.test(n)), "no world db");
    assert.deepEqual(names.filter((n) => n.toLowerCase().endsWith(".md")), []);
    const manifest = JSON.parse(readEntry(buf, "manifest.json"));
    assert.equal(manifest.modules[0].type, "world_template");
    assert.equal(manifest.header.lock_template_options, false);
    const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
    assert.equal(manifest.header.version.join("."), pkg.version);
  });

  test("the world switches on the add-on's own packs", () => {
    const bp = JSON.parse(readFileSync(join(repoRoot, WORLD, "packs", "BP", "manifest.json"), "utf8"));
    const rp = JSON.parse(readFileSync(join(repoRoot, WORLD, "packs", "RP", "manifest.json"), "utf8"));
    assert.deepEqual(JSON.parse(readEntry(buf, "world_behavior_packs.json")), [{ pack_id: bp.header.uuid, version: bp.header.version }]);
    assert.deepEqual(JSON.parse(readEntry(buf, "world_resource_packs.json")), [{ pack_id: rp.header.uuid, version: rp.header.version }]);
    assert.match(readFileSync(join(out, "release-notes.md"), "utf8"), /Emberwood\.mctemplate/);
  });
});

// One file's content from a zip (stored or deflated), found through the central directory.
function readEntry(buf, wanted) {
  for (let i = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), at = buf.readUInt32LE(i + 16), n = buf.readUInt16LE(i + 10); n > 0; n--) {
    const nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), comment = buf.readUInt16LE(at + 32);
    if (buf.toString("utf8", at + 46, at + 46 + nameLen) === wanted) {
      const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), local = buf.readUInt32LE(at + 42);
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const body = buf.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(body) : body).toString("utf8");
    }
    at += 46 + nameLen + extra + comment;
  }
  throw new Error(`${wanted} not in zip`);
}