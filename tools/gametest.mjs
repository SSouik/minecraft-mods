// Runs the GameTests in gametest/ on a Bedrock Dedicated Server (BDS), headless.
// Usage: npm run gametest [-- --keep] [-- --timeout <seconds>] [-- --stall <seconds>] [-- --report <file.md>]
//
// 1. Downloads BDS (BDS_VERSION, same as the game) once into a cache folder
//    (%LOCALAPPDATA%\minecraft-bds or ~/.cache/minecraft-bds; MCMODS_BDS_CACHE overrides).
// 2. Builds every add-on and the test pack.
// 3. Copies BDS into a fresh temp folder with a flat world that has the Beta APIs experiment on
//    (written into level.dat), every add-on's BP and RP, and the test pack.
// 4. Starts the server, runs `/gametest runset`, reads the [GT] lines the test harness prints
//    (gametest/src/harness.ts), stops the server and prints the results. Exit code 1 on any failure.
// --keep: just prints the server folder (it stays until the next run anyway). The server runs from fixed
// folders <cache>/<version>-run-1..3, so Windows Firewall asks at most once per folder. Needs nothing but Node and
// (first time) internet. Downloading BDS means accepting Mojang's EULA and privacy policy.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { findAddons, repoRoot } from "./addons.mjs";
import { readLevelDat, T, tag, write, writeLevelDat } from "./nbt.mjs";

export const BDS_VERSION = "1.26.71.1";
const WIN = platform() === "win32";
const BDS_URL = `https://www.minecraft.net/bedrockdedicatedserver/bin-${WIN ? "win" : "linux"}/bedrock-server-${BDS_VERSION}.zip`;
const LEVEL = "gametest";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const timeoutArg = args.indexOf("--timeout");
// The whole run, server start to last test: only a backstop. The suite took 154 s on CI on 2026-12-26 and 234 s on
// 2026-12-28 and keeps growing with the tests, and a busy PC runs it slower, so a fixed limit near that (300 s until
// 2026-12-28) cut good runs short. What catches a hanging test is STALL_S.
const TIMEOUT_S = timeoutArg >= 0 ? Number(args[timeoutArg + 1]) : 900;
// --stall: stop when no test has finished for this long. The longest test is allowed 2200 ticks (110 s at 20 ticks a
// second); a busy server ticks slower.
const stallArg = args.indexOf("--stall");
const STALL_S = stallArg >= 0 ? Number(args[stallArg + 1]) : 180;
// --report <file>: also write the results as markdown (CI puts it in a PR comment and the run summary).
const reportArg = args.indexOf("--report");
const REPORT = reportArg >= 0 ? args[reportArg + 1] : undefined;

const log = (...m) => console.log(...m);
function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// ---------- 1. BDS ----------
const cacheRoot = process.env.MCMODS_BDS_CACHE ?? (WIN ? join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "minecraft-bds") : join(homedir(), ".cache", "minecraft-bds"));
const bdsDir = join(cacheRoot, BDS_VERSION);
const exe = join(bdsDir, WIN ? "bedrock_server.exe" : "bedrock_server");

async function ensureBds() {
  if (existsSync(exe)) return;
  mkdirSync(bdsDir, { recursive: true });
  log(`Downloading Bedrock Dedicated Server ${BDS_VERSION} (about 90 MB, once)...`);
  const res = await fetch(BDS_URL, { headers: { "User-Agent": "Mozilla/5.0 (minecraft-mods gametest)" } });
  if (!res.ok) fail(`Download failed: HTTP ${res.status} ${BDS_URL}`);
  const zip = join(cacheRoot, `bedrock-server-${BDS_VERSION}.zip`);
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  if (WIN) execFileSync("tar", ["-xf", zip, "-C", bdsDir]);
  else execFileSync("unzip", ["-q", "-o", zip, "-d", bdsDir]);
  rmSync(zip);
  if (!WIN) execFileSync("chmod", ["+x", exe]);
}

// ---------- 2. build ----------
function build() {
  execFileSync(process.execPath, [join(repoRoot, "tools", "build.mjs")], { stdio: "inherit" });
  const tsc = join(repoRoot, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [tsc, "-p", join(repoRoot, "gametest", "tsconfig.json")], { stdio: "inherit" });
}

// ---------- 3. stage ----------
const readJson = (p) => JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, ""));

/** Copies a folder without .md files. */
function copyPack(from, to) {
  cpSync(from, to, { recursive: true, filter: (src) => !src.toLowerCase().endsWith(".md") });
}

/** Custom identifiers an add-on defines, for the content tests. */
function contentOf(addon) {
  const ids = (dir, key) => {
    const full = join(repoRoot, addon, "packs", "BP", dir);
    if (!existsSync(full)) return [];
    const out = [];
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".json")) {
          try {
            const id = readJson(p)?.[key]?.description?.identifier;
            if (id) out.push(id);
          } catch {
            // npm run check reports broken JSON.
          }
        }
      }
    };
    walk(full);
    return out.sort();
  };
  return { items: ids("items", "minecraft:item"), blocks: ids("blocks", "minecraft:block"), entities: ids("entities", "minecraft:entity") };
}

/** A `side` x `height` x `side` structure: stone floor in its bottom layer, air above (in test coordinates the floor is y = 1). */
function floorStructure(side = 13, height = 8) {
  const [sx, sy, sz] = [side, height, side];
  const indices = [];
  for (let x = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) indices.push(y === 0 ? 0 : 1);
  const block = (name) => tag.compound({ name: tag.string(name), states: tag.compound(), version: tag.int(18168865) }).value;
  return write(
    tag.compound({
      format_version: tag.int(1),
      size: tag.list(T.int, [sx, sy, sz]),
      structure: tag.compound({
        block_indices: tag.list(T.list, [{ type: T.int, items: indices }, { type: T.int, items: indices.map(() => -1) }]),
        entities: tag.list(T.compound, []),
        palette: tag.compound({
          default: tag.compound({ block_palette: tag.list(T.compound, [block("minecraft:stone"), block("minecraft:air")]), block_position_data: tag.compound() }),
        }),
      }),
      structure_world_origin: tag.list(T.int, [0, 0, 0]),
    }),
  );
}

function setProperties(dir, port) {
  const file = join(dir, "server.properties");
  const set = { "level-name": LEVEL, "server-port": port, "server-portv6": port + 1, "enable-lan-visibility": "false", "allow-list": "false", "content-log-console-output-enabled": "true", "online-mode": "true", "allow-cheats": "true" };
  let text = readFileSync(file, "utf8");
  for (const [k, v] of Object.entries(set)) {
    const re = new RegExp(`^${k}=.*$`, "m");
    text = re.test(text) ? text.replace(re, `${k}=${v}`) : `${text}\n${k}=${v}`;
  }
  writeFileSync(file, text);
}

/** Runs the server until `until(line)` is true or it exits; sends `commands` once started. */
function runServer(dir, { onLine, commandsAfterStart = [], timeoutMs }) {
  return new Promise((resolve) => {
    const proc = spawn(join(dir, WIN ? "bedrock_server.exe" : "bedrock_server"), [], { cwd: dir, env: { ...process.env, LD_LIBRARY_PATH: dir } });
    let buf = "";
    let stopping = false;
    const send = (c) => proc.stdin.write(`${c}\n`);
    const stop = () => {
      if (stopping) return;
      stopping = true;
      send("stop");
      setTimeout(() => proc.kill(), 15000).unref();
    };
    const timer = setTimeout(() => {
      log(`Timed out after ${timeoutMs / 1000}s.`);
      stop();
    }, timeoutMs);
    proc.stdout.on("data", (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, "");
        buf = buf.slice(i + 1);
        if (/Server started\./.test(line)) for (const c of commandsAfterStart) send(c);
        onLine(line, { send, stop });
      }
    });
    proc.stderr.on("data", (d) => process.stderr.write(d));
    proc.on("exit", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

// ---------- fixed server folders ----------
// The server always runs from the same few folders (<cache>/<version>-run-<n>), never a new temp folder:
// Windows Firewall asks once per program path, so a new path every run meant a prompt every run.
// Several runs at once (parallel worktrees) each take a free folder, guarded by a lock folder.
const SLOTS = 3;

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

/** Takes a free run folder, fills it with a fresh copy of BDS and returns its path. */
function acquireRunDir() {
  for (let n = 1; n <= SLOTS; n++) {
    const dir = join(cacheRoot, `${BDS_VERSION}-run-${n}`);
    const lock = `${dir}.lock`;
    try {
      mkdirSync(lock);
    } catch {
      const pid = Number(existsSync(join(lock, "pid")) ? readFileSync(join(lock, "pid"), "utf8") : NaN);
      if (pid ? isAlive(pid) : Date.now() - statSync(lock).mtimeMs < 60000) continue;
      rmSync(lock, { recursive: true, force: true }); // left behind by a run that crashed
      try {
        mkdirSync(lock);
      } catch {
        continue;
      }
    }
    writeFileSync(join(lock, "pid"), String(process.pid));
    process.on("exit", () => rmSync(lock, { recursive: true, force: true }));
    resetRunDir(dir);
    return dir;
  }
  fail(`All ${SLOTS} test server folders in ${cacheRoot} are in use by other runs. Wait for one to finish.`);
}

function resetRunDir(dir) {
  rmSync(dir, { recursive: true, force: true });
  cpSync(bdsDir, dir, { recursive: true });
}

/** level.dat with Beta APIs on, a flat world, cheats on, no day cycle, weather or mob spawning. Made once by booting BDS. */
async function templateLevelDat(dir, port) {
  const cached = join(cacheRoot, `${BDS_VERSION}-level.dat`);
  if (existsSync(cached)) return readFileSync(cached);
  log("First run: creating the template world...");
  setProperties(dir, port);
  await runServer(dir, { onLine: (line, { stop }) => /Server started\./.test(line) && stop(), timeoutMs: 120000 });
  const file = join(dir, "worlds", LEVEL, "level.dat");
  if (!existsSync(file)) fail("BDS didn't create a world; see its output above.");
  const level = readLevelDat(readFileSync(file));
  const m = level.root.value;
  const exp = m.get("experiments")?.value ?? new Map();
  for (const k of ["gametest", "experiments_ever_used", "saved_with_toggled_experiments"]) exp.set(k, tag.byte(1));
  m.set("experiments", { type: T.compound, value: exp });
  m.set("Generator", { type: T.int, value: 2 });
  for (const k of ["commandsEnabled", "cheatsEnabled"]) m.set(k, tag.byte(1));
  for (const k of ["dodaylightcycle", "doweathercycle", "domobspawning"]) m.set(k, tag.byte(0));
  const out = writeLevelDat(level);
  writeFileSync(cached, out);
  resetRunDir(dir);
  return out;
}

async function main() {
  await ensureBds();
  build();
  const port = 40000 + Math.floor(Math.random() * 10000) * 2;
  const dir = acquireRunDir();
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(130));
  const level = await templateLevelDat(dir, port);
  setProperties(dir, port);

  const worldBp = [];
  const worldRp = [];
  const content = {};
  for (const addon of findAddons()) {
    const bp = join(repoRoot, addon, "packs", "BP");
    const rp = join(repoRoot, addon, "packs", "RP");
    const bpTo = join(dir, "behavior_packs", `${addon}-BP`);
    copyPack(bp, bpTo);
    if (existsSync(join(repoRoot, addon, "build"))) copyPack(join(repoRoot, addon, "build"), join(bpTo, "scripts"));
    const bpm = readJson(join(bp, "manifest.json"));
    worldBp.push({ pack_id: bpm.header.uuid, version: bpm.header.version });
    if (existsSync(join(rp, "manifest.json"))) {
      copyPack(rp, join(dir, "resource_packs", `${addon}-RP`));
      const rpm = readJson(join(rp, "manifest.json"));
      worldRp.push({ pack_id: rpm.header.uuid, version: rpm.header.version });
    }
    content[addon] = contentOf(addon);
  }
  // The test pack.
  const testTo = join(dir, "behavior_packs", "GameTests-BP");
  copyPack(join(repoRoot, "gametest", "pack"), testTo);
  copyPack(join(repoRoot, "gametest", "build"), join(testTo, "scripts"));
  writeFileSync(join(testTo, "scripts", "generated.js"), `export const CONTENT = ${JSON.stringify(content, null, 2)};\n`);
  // Cooper City build kit blueprints (Core's compiled data, no game imports), for gametest/src/cooper-city-town.ts.
  cpSync(join(repoRoot, "Cooper-City-Core", "build", "blueprints"), join(testTo, "scripts", "blueprints"), { recursive: true });
  writeFileSync(join(testTo, "scripts", "blueprints.js"), `export * from "./blueprints/index.js";\n`);
  mkdirSync(join(testTo, "structures", "mcmods"), { recursive: true });
  writeFileSync(join(testTo, "structures", "mcmods", "floor.mcstructure"), floorStructure());
  // For the build kits that are wider than 13: harness.ts BIG_FLOOR, as big as the biggest kit (24 x 24 x 12, Core's
  // MAX_SIZE) with the air above it, so GameTest keeps the whole building inside the test's own space.
  writeFileSync(join(testTo, "structures", "mcmods", "floor_big.mcstructure"), floorStructure(24, 14));
  const tm = readJson(join(repoRoot, "gametest", "pack", "manifest.json"));
  worldBp.push({ pack_id: tm.header.uuid, version: tm.header.version });

  const world = join(dir, "worlds", LEVEL);
  mkdirSync(world, { recursive: true });
  writeFileSync(join(world, "level.dat"), level);
  writeFileSync(join(world, "levelname.txt"), LEVEL);
  writeFileSync(join(world, "world_behavior_packs.json"), JSON.stringify(worldBp, null, 2));
  writeFileSync(join(world, "world_resource_packs.json"), JSON.stringify(worldRp, null, 2));

  // ---------- 4. run ----------
  let expected = null;
  let startedAt = 0;
  let stallTimer;
  const results = new Map();
  const info = [];
  const problems = [];
  log(`Starting the server in ${dir} ...`);
  await runServer(dir, {
    timeoutMs: TIMEOUT_S * 1000,
    commandsAfterStart: ["tickingarea add circle 0 0 0 4 gametest true"],
    onLine: (line, { send, stop }) => {
      // Restarted by every result: a test that hangs stops the run after STALL_S, a long suite doesn't.
      const armStall = () => {
        clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          log(`No test finished in the last ${STALL_S}s (${results.size}/${expected?.length ?? "?"} done): stopping.`);
          stop();
        }, STALL_S * 1000);
      };
      const gt = /\[GT\] (READY|PASS|FAIL|INFO) (\S+)(?: (.*))?$/.exec(line);
      if (gt) {
        const [, kind, a, rest] = gt;
        if (kind === "READY") {
          expected = (rest ?? "").split(",").filter(Boolean);
          log(`${a} tests registered. Running...`);
          send("gametest runset mcmods");
          startedAt = Date.now();
          armStall();
        } else if (kind === "INFO") info.push(`${a}  ${rest?.replace(/^:: /, "") ?? ""}`);
        else results.set(a, { pass: kind === "PASS", message: rest?.replace(/^:: /, "") ?? "" });
        if (expected && expected.every((n) => results.has(n))) return void (clearTimeout(stallTimer), stop());
        if (kind !== "INFO") armStall();
        return;
      }
      if (/\b(ERROR|WARN)\b/.test(line) && !/allowlist|telemetry/i.test(line)) problems.push(line);
    },
  });

  clearTimeout(stallTimer);

  // ---------- results ----------
  log("");
  for (const p of problems) log(`server: ${p}`);
  if (problems.length) log("");
  if (!expected) {
    if (REPORT) writeFileSync(REPORT, reportMarkdown([], new Map(), info, problems));
    if (keep) log(`Server folder kept until the next run: ${dir}`);
    fail("The test pack never reported READY: its script didn't load (see the server lines above).");
  }
  let failed = 0;
  for (const name of expected) {
    const r = results.get(name);
    if (!r) {
      failed++;
      log(`  TIMEOUT ${name}  (no result)`);
    } else if (r.pass) log(`  pass    ${name}`);
    else {
      failed++;
      log(`  FAIL    ${name}  ${r.message}`);
    }
  }
  if (info.length) log(`\nMeasurements:\n${info.map((l) => `  ${l}`).join("\n")}`);
  const took = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
  log(`\n${expected.length - failed}/${expected.length} GameTests passed in ${took} s.`);
  if (REPORT) writeFileSync(REPORT, reportMarkdown(expected, results, info, problems, took));
  if (keep) log(`Server folder kept until the next run: ${dir}`);
  process.exit(failed ? 1 : 0);
}

/**
 * Results as markdown for the run summary and the PR comment: the headline, then a table of the
 * failed tests (why, and the numbers each noted), then every passing test's numbers folded away.
 */
export function reportMarkdown(expected, results, info, problems = [], seconds = 0) {
  const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  if (!expected.length) {
    return [
      "### GameTests: did not run",
      "",
      "The test pack never reported READY (its script didn't load).",
      ...(problems.length ? ["", "```", ...problems.slice(0, 30), "```"] : []),
      "",
    ].join("\n");
  }
  // Each info line is "<test id>  <message>": group the messages by test.
  const notes = new Map();
  for (const line of info) {
    const at = line.search(/\s{2,}/);
    const id = at < 0 ? line : line.slice(0, at);
    const msg = at < 0 ? "" : line.slice(at).trim();
    if (!notes.has(id)) notes.set(id, []);
    notes.get(id).push(msg);
  }
  const bad = expected.filter((n) => !results.get(n)?.pass);
  const good = expected.filter((n) => results.get(n)?.pass);
  const lines = [`### GameTests: ${good.length}/${expected.length} passed ${bad.length ? "❌" : "✅"}`, ""];
  if (seconds) lines.push(`The tests took ${seconds} s.`, "");
  if (bad.length) {
    lines.push("| Failed test | Why | Measured |", "|---|---|---|");
    for (const n of bad) {
      const why = esc(results.get(n)?.message || "no result (timed out)");
      const measured = (notes.get(n) ?? []).map(esc).join("<br>") || "-";
      lines.push(`| \`${n}\` | ${why} | ${measured} |`);
    }
    lines.push("");
  }
  if (good.length) {
    const measured = good.flatMap((n) => (notes.get(n) ?? []).map((m) => `- \`${n}\`: ${esc(m)}`));
    lines.push(
      `<details><summary>Measured numbers (${good.length} passing test${good.length === 1 ? "" : "s"})</summary>`,
      "",
      ...(measured.length ? measured : ["No numbers noted."]),
      "",
      "</details>",
      "",
    );
  }
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
