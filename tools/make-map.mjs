// Makes Emberwood's Hushwood map, a real Bedrock world, on Bedrock Dedicated Server (the one gametest.mjs uses).
// Usage: node tools/make-map.mjs            plan, picture and world: Emberwood/map/hushwood.png, Emberwood/map/world/
//        node tools/make-map.mjs --png      only the picture (no server)
//        node tools/make-map.mjs verify     package Emberwood.mctemplate and check BDS loads it (the world, its mark,
//                                           the embedded Emberwood pack running)
//
// 1. npm run build for Emberwood (the layout is Emberwood/src/hushwood.ts, compiled).
// 2. Emberwood/map/plan.mjs works out every block from the fixed seed; stops if a check fails (hideouts on dry
//    ground, water near camp for the Hunter, flat camp, enough coal). render.mjs draws hushwood.png.
// 3. BDS starts a void world (flat world with one layer of air, forest biome) with a throwaway generator pack:
//    Emberwood/map/runner.js plus the encoded plan. It builds the map tile by tile, marks the world
//    (scoreboard ember_map, hushwood = map version) and sets the spawn beside camp; stopping the server saves it.
// 4. The world's level.dat (Adventure, cheats off, no experiments, name Hushwood) and db/ go to Emberwood/map/world/,
//    which tools/package.mjs zips into Emberwood.mctemplate with the packs. Never edit that folder by hand.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repoRoot } from "./addons.mjs";
import { acquireRunDir, BDS_VERSION, ensureBds, readJson, runServer, setProperties, templateLevelDat } from "./gametest.mjs";
import { readLevelDat, T, tag, writeLevelDat } from "./nbt.mjs";

const MAP_DIR = join(repoRoot, "Emberwood", "map");
const WORLD_OUT = join(MAP_DIR, "world");
const PNG_OUT = join(MAP_DIR, "hushwood.png");
const LEVEL = "hushwood";
const args = process.argv.slice(2);
const log = (...m) => console.log(...m);
function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// Generator and probe packs: throwaway, never shipped. Fixed uuids so a rerun replaces them.
const GENERATOR_UUIDS = ["5d7f1e4a-8a61-4f0b-9b1e-3c6f8d2a7e10", "9b0c2d31-64e7-4a55-8f2a-1d3e5c7b9a21", "c1e2a3b4-5d6f-4a7b-8c9d-0e1f2a3b4c52"];
const PROBE_UUIDS = ["2a4c6e80-1b3d-4f5a-9c7e-8d0f1a2b3c63", "7e9f0a1b-2c3d-4e5f-a6b7-c8d9e0f1a274", "4b6d8f0a-3c5e-4a7b-9d1f-2e4a6c8e0b85"];
function scriptPack(dir, name, uuids, main, extra = {}) {
  mkdirSync(join(dir, "scripts"), { recursive: true });
  const manifest = {
    format_version: 2,
    header: { name, description: "Emberwood map tool, test servers only", uuid: uuids[0], version: [1, 0, 0], min_engine_version: [1, 26, 70] },
    modules: [
      { type: "data", uuid: uuids[1], version: [1, 0, 0] },
      { type: "script", language: "javascript", entry: "scripts/main.js", uuid: uuids[2], version: [1, 0, 0] },
    ],
    dependencies: [{ module_name: "@minecraft/server", version: "2.12.0" }],
  };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  writeFileSync(join(dir, "scripts", "main.js"), main);
  for (const [file, text] of Object.entries(extra)) writeFileSync(join(dir, "scripts", file), text);
  return { pack_id: uuids[0], version: [1, 0, 0] };
}

/** Wait (up to 20 minutes) until one of the GameTest server folders is free: parallel test runs share them. */
async function waitForSlot() {
  const cache = process.env.MCMODS_BDS_CACHE ?? (process.platform === "win32" ? join(process.env.LOCALAPPDATA ?? tmpdir(), "minecraft-bds") : join(process.env.HOME ?? tmpdir(), ".cache", "minecraft-bds"));
  const alive = (pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch (error) {
      return error.code === "EPERM";
    }
  };
  for (let i = 0; i < 120; i++) {
    const busy = [1, 2, 3].filter((n) => {
      const lock = join(cache, `${BDS_VERSION}-run-${n}.lock`);
      if (!existsSync(lock)) return false;
      const pid = Number(existsSync(join(lock, "pid")) ? readFileSync(join(lock, "pid"), "utf8") : NaN);
      return !pid || alive(pid);
    }).length;
    if (busy < 3) return;
    if (i === 0) log("Every test server folder is busy (other test runs); waiting for one...");
    await new Promise((r) => setTimeout(r, 10000));
  }
}

function buildEmberwood() {
  execFileSync(process.execPath, [join(repoRoot, "tools", "build.mjs"), "Emberwood"], { stdio: "inherit" });
}

/** The level.dat the Hushwood ships with. */
function finalLevel(buf) {
  const level = readLevelDat(buf);
  const m = level.root.value;
  const setInt = (k, v) => m.set(k, { type: T.int, value: v });
  const setByte = (k, v) => m.set(k, tag.byte(v));
  m.set("LevelName", { type: T.string, value: "Hushwood" });
  setInt("GameType", 2); // Adventure; the script keeps everyone in it too
  setByte("ForceGameType", 0);
  setInt("Generator", 2);
  m.set("FlatWorldLayers", { type: T.string, value: VOID_LAYERS });
  m.set("experiments", { type: T.compound, value: new Map() });
  for (const k of ["commandsEnabled", "cheatsEnabled", "hasBeenLoadedInCreative", "commandblocksenabled"]) setByte(k, 0);
  setByte("domobspawning", 1);
  setByte("doweathercycle", 1);
  setByte("dodaylightcycle", 0);
  setInt("spawnradius", 0);
  return writeLevelDat(level);
}
/** A flat world with a single layer of air: nothing outside the map. Forest biome (grass colour, animals). */
const VOID_LAYERS = JSON.stringify({ biome_id: 4, block_layers: [{ block_name: "minecraft:air", count: 1 }], encoding_version: 6, structure_options: null, world_version: "version.post_1_18" });

async function loadPlan() {
  buildEmberwood();
  const { planHushwood, encodePlan } = await import(new URL(`file:///${join(MAP_DIR, "plan.mjs").replace(/\\/g, "/")}`).href);
  const { renderMap } = await import(new URL(`file:///${join(MAP_DIR, "render.mjs").replace(/\\/g, "/")}`).href);
  const plan = planHushwood();
  log(`Plan: ${JSON.stringify(plan.stats)}; ${plan.pondNearCamp} water blocks by camp; ${plan.animals.length} animals`);
  if (plan.problems.length) fail(`The map plan has problems:\n  ${plan.problems.join("\n  ")}`);
  writeFileSync(PNG_OUT, renderMap(plan, 3));
  log(`Picture: ${PNG_OUT}`);
  return { plan, encodePlan };
}

async function generate() {
  const { plan, encodePlan } = await loadPlan();
  if (args.includes("--png")) return;
  await ensureBds();
  await waitForSlot();
  const port = 40000 + Math.floor(Math.random() * 10000) * 2;
  const dir = acquireRunDir();
  const base = await templateLevelDat(dir, port); // BDS's own flat level.dat, made once by gametest.mjs
  setProperties(dir, port, LEVEL);
  const world = join(dir, "worlds", LEVEL);
  mkdirSync(world, { recursive: true });
  // Start from the test template but without its experiments, as a void world.
  const start = readLevelDat(base);
  start.root.value.set("experiments", { type: T.compound, value: new Map() });
  start.root.value.set("FlatWorldLayers", { type: T.string, value: VOID_LAYERS });
  writeFileSync(join(world, "level.dat"), writeLevelDat(start));
  writeFileSync(join(world, "levelname.txt"), LEVEL);
  const data = `export const PLAN = ${JSON.stringify(encodePlan(plan))};\n`;
  const gen = scriptPack(join(dir, "behavior_packs", "Hushwood-Generator-BP"), "Hushwood generator", GENERATOR_UUIDS, readFileSync(join(MAP_DIR, "runner.js"), "utf8"), { "plan-data.js": data });
  writeFileSync(join(world, "world_behavior_packs.json"), JSON.stringify([gen], null, 2));

  log(`Building the Hushwood on BDS ${BDS_VERSION} in ${dir} (a few minutes)...`);
  let done = null;
  const problems = [];
  await runServer(dir, {
    timeoutMs: 15 * 60 * 1000,
    onLine: (line, { stop }) => {
      const m = /\[MAP\] (INFO|DONE|FAIL) (.*)$/.exec(line);
      if (m) {
        log(`  ${m[1]} ${m[2]}`);
        if (m[1] !== "INFO") {
          done = m[1] === "DONE" ? JSON.parse(m[2]) : false;
          stop();
        }
      } else if (/\b(ERROR|WARN)\b/.test(line) && !/allowlist|telemetry/i.test(line)) problems.push(line);
    },
  });
  for (const p of problems) log(`server: ${p}`);
  if (!done) fail("The map was not built (see above).");

  rmSync(WORLD_OUT, { recursive: true, force: true });
  mkdirSync(join(WORLD_OUT, "db"), { recursive: true });
  writeFileSync(join(WORLD_OUT, "level.dat"), finalLevel(readFileSync(join(world, "level.dat"))));
  for (const f of readdirSync(join(world, "db"))) if (f !== "LOCK") cpSync(join(world, "db", f), join(WORLD_OUT, "db", f));
  const size = readdirSync(join(WORLD_OUT, "db")).reduce((n, f) => n + readFileSync(join(WORLD_OUT, "db", f)).length, 0);
  log(`World: ${WORLD_OUT} (${(size / 1024).toFixed(0)} KB)`);
}

// ---------- verify: BDS opens the packaged template ----------
const PROBE = `import { system, world } from "@minecraft/server";
import { HIDEOUTS } from "./hushwood.js";
world.afterEvents.worldLoad.subscribe(() => {
  const dim = world.getDimension("minecraft:overworld");
  world.tickingAreaManager.createTickingArea("probe", { dimension: dim, from: { x: -128, y: 0, z: -128 }, to: { x: 127, y: 0, z: 127 } }).then(() =>
    system.runTimeout(() => {
      const type = (x, y, z) => dim.getBlock({ x, y, z })?.typeId ?? "unloaded";
      const top = (x, z) => { for (let y = 96; y >= 54; y--) { const t = type(x, y, z); if (t !== "minecraft:air") return y + " " + t; } return "nothing"; };
      let logs = 0, water = 0, ground = 0;
      for (let x = -124; x <= 124; x += 3) for (let z = -124; z <= 124; z += 3) for (let y = 60; y < 90; y++) { const t = type(x, y, z); if (t.endsWith("_log")) logs++; else if (t === "minecraft:water") water++; else if (t === "minecraft:grass_block") ground++; }
      const out = {
        marker: world.scoreboard.getObjective("ember_map")?.getScore("hushwood") ?? null,
        emberwoodRunning: world.scoreboard.getObjective("ember_camp") !== undefined,
        campGround: type(0, 64, 0),
        aboveCamp: type(0, 65, 0),
        logs, water, ground,
        hideouts: HIDEOUTS.map((h) => top(h.x, h.z)),
        pastTheRim: top(127, 0),
        spawn: world.getDefaultSpawnLocation(),
      };
      console.warn("[MAP] VERIFY " + JSON.stringify(out));
    }, 60),
  );
});
`;

async function verify() {
  buildEmberwood();
  const out = join(tmpdir(), "emberwood-template-check");
  rmSync(out, { recursive: true, force: true });
  execFileSync(process.execPath, [join(repoRoot, "tools", "package.mjs"), "Emberwood", "--out", out], { stdio: "inherit" });
  const file = join(out, "Emberwood.mctemplate");
  if (!existsSync(file)) fail(`No ${file}: is Emberwood/map/world/ there? Run node tools/make-map.mjs first.`);
  await ensureBds();
  await waitForSlot();
  const port = 40000 + Math.floor(Math.random() * 10000) * 2;
  const dir = acquireRunDir();
  setProperties(dir, port, LEVEL);
  const world = join(dir, "worlds", LEVEL);
  mkdirSync(world, { recursive: true });
  // Windows' own tar (bsdtar) reads zips; Git's GNU tar on the PATH would take "C:" for a remote host.
  if (process.platform === "win32") execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", file, "-C", world]);
  else execFileSync("unzip", ["-q", "-o", file, "-d", world]);
  for (const need of ["manifest.json", "level.dat", "db", "world_behavior_packs.json", "world_resource_packs.json", "behavior_packs/Emberwood-BP/manifest.json", "behavior_packs/Emberwood-BP/scripts/main.js", "resource_packs/Emberwood-RP/manifest.json"])
    if (!existsSync(join(world, need))) fail(`The template has no ${need}`);
  const manifest = readJson(join(world, "manifest.json"));
  if (manifest.modules?.[0]?.type !== "world_template") fail("The template's manifest is not a world_template");
  const level = readLevelDat(readFileSync(join(world, "level.dat"))).root.value;
  log(`Template: ${manifest.header.name} ${manifest.header.version.join(".")}, game mode ${level.get("GameType")?.value} (2 = Adventure), cheats ${level.get("cheatsEnabled")?.value}`);
  // The test server needs cheats to run script commands of its own; the probe pack reads what is there.
  const packs = readJson(join(world, "world_behavior_packs.json"));
  packs.push(scriptPack(join(dir, "behavior_packs", "Hushwood-Probe-BP"), "Hushwood probe", PROBE_UUIDS, PROBE, { "hushwood.js": readFileSync(join(repoRoot, "Emberwood", "build", "hushwood.js"), "utf8") }));
  writeFileSync(join(world, "world_behavior_packs.json"), JSON.stringify(packs, null, 2));

  let result = null;
  const problems = [];
  await runServer(dir, {
    timeoutMs: 180 * 1000,
    onLine: (line, { stop }) => {
      const m = /\[MAP\] VERIFY (.*)$/.exec(line);
      if (m) {
        result = JSON.parse(m[1]);
        stop();
      } else if (/\b(ERROR|WARN)\b/.test(line) && !/allowlist|telemetry/i.test(line)) problems.push(line);
    },
  });
  for (const p of problems) log(`server: ${p}`);
  if (!result) fail("BDS did not report the world (see above).");
  log(`BDS opened the template: ${JSON.stringify(result)}`);
  const bad = [];
  if (result.marker == null) bad.push("no Hushwood mark (scoreboard ember_map)");
  if (!result.emberwoodRunning) bad.push("the embedded Emberwood pack did not run (no ember_camp scoreboard)");
  if (result.campGround !== "minecraft:grass_block") bad.push(`camp ground is ${result.campGround}`);
  if (result.logs < 2000) bad.push(`only ${result.logs} logs (every third column)`);
  if (result.water < 20) bad.push(`only ${result.water} water blocks (every third column)`);
  if (result.hideouts.some((h) => h === "nothing" || h.includes("water"))) bad.push(`a hideout has no ground: ${result.hideouts.join(", ")}`);
  if (result.pastTheRim !== "nothing") bad.push(`past the rim there is ${result.pastTheRim}, not the void`);
  if (bad.length) fail(`Template check FAILED:\n  ${bad.join("\n  ")}`);
  log("Template check passed.");
}

if (args[0] === "verify") await verify();
else await generate();
