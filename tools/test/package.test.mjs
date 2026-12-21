// Tests for tools/package.mjs on the real Starter-Addon: output is complete and reproducible.
// Needs a build first (npm run build), as package.mjs requires each add-on's build/ folder.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
