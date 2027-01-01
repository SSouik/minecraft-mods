// Emberwood: builds the Hushwood on Bedrock Dedicated Server. Not part of the add-on: tools/make-map.mjs
// puts it in a throwaway generator pack (scripts/main.js) next to plan-data.js, the map plan worked out
// in Node (plan.mjs encodePlan). Stable @minecraft/server only. Prints [MAP] lines for the tool:
//   [MAP] INFO <text>   progress
//   [MAP] DONE <json>   the world is built (the tool then stops the server, which saves it)
//   [MAP] FAIL <text>
import { BlockPermutation, BlockVolume, system, world } from "@minecraft/server";
import { PLAN } from "./plan-data.js";

const log = (kind, text) => console.warn(`[MAP] ${kind} ${text}`);
const TILE = 64;
/** Loaded round each tile, so a tree's leaves across the tile's edge land in a loaded chunk. */
const MARGIN = 8;

world.afterEvents.worldLoad.subscribe(() => {
  system.runTimeout(() => {
    generate().then(
      (summary) => log("DONE", JSON.stringify(summary)),
      (error) => log("FAIL", String(error?.stack ?? error)),
    );
  }, 40);
});

/** Run a generator as a job (a slice every tick) and wait for it. */
function runJob(work) {
  return new Promise((resolve, reject) => {
    system.runJob(
      (function* () {
        try {
          yield* work();
          resolve();
        } catch (error) {
          reject(error);
        }
      })(),
    );
  });
}

async function generate() {
  const dim = world.getDimension("minecraft:overworld");
  const perms = PLAN.palette.map((p) => BlockPermutation.resolve(p.id, p.states ?? {}));
  const passOf = PLAN.palette.map((p) => p.pass ?? "solid");
  const half = PLAN.half;
  const manager = world.tickingAreaManager;
  log("INFO", `ticking chunks allowed: ${manager.maxChunkCount}`);
  const counts = { solid: 0, water: 0, plants: 0, fills: 0, animals: 0 };

  const tiles = [];
  for (let x0 = -half; x0 < half; x0 += TILE) for (let z0 = -half; z0 < half; z0 += TILE) tiles.push({ x0, z0 });
  let n = 0;
  // The whole map loaded at once when the pack may (16 x 16 chunks), else one tile (and a margin) at a time.
  const all = { dimension: dim, from: { x: -half, y: 0, z: -half }, to: { x: half - 1, y: 0, z: half - 1 } };
  const whole = manager.hasCapacity(all);
  if (whole) {
    const t0 = Date.now();
    await manager.createTickingArea("hushwood_all", all);
    log("INFO", `whole map loaded in ${Date.now() - t0} ms`);
  }
  for (const pass of ["solid", "water", "plants"]) {
    for (const { x0, z0 } of tiles) {
      const id = `hushwood_${n++}`;
      const t0 = Date.now();
      if (!whole) await manager.createTickingArea(id, { dimension: dim, from: { x: x0 - MARGIN, y: 0, z: z0 - MARGIN }, to: { x: x0 + TILE - 1 + MARGIN, y: 0, z: z0 + TILE - 1 + MARGIN } });
      const t1 = Date.now();
      await runJob(function* () {
        for (let x = x0; x < x0 + TILE; x++) {
          const row = PLAN.rows[x + half];
          for (let z = z0; z < z0 + TILE; z++) {
            const runs = row[z + half];
            for (let i = 0; i < runs.length; i += 3) {
              const y = PLAN.bottom + runs.charCodeAt(i) - 0x100;
              const len = runs.charCodeAt(i + 1) - 0x100;
              const b = runs.charCodeAt(i + 2) - 0x100;
              if (passOf[b] !== pass) continue;
              if (len === 1) dim.setBlockPermutation({ x, y, z }, perms[b]);
              else {
                dim.fillBlocks(new BlockVolume({ x, y, z }, { x, y: y + len - 1, z }), perms[b]);
                counts.fills++;
              }
              counts[pass] += len;
            }
          }
          yield;
        }
      });
      if (pass === "plants")
        for (const a of PLAN.animals) {
          if (a.x < x0 || a.x >= x0 + TILE || a.z < z0 || a.z >= z0 + TILE) continue;
          dim.spawnEntity(a.type, { x: a.x + 0.5, y: a.y, z: a.z + 0.5 }, { initialPersistence: true });
          counts.animals++;
        }
      if (!whole) manager.removeTickingArea(id);
      log("INFO", `${pass} tile ${x0},${z0}: loaded in ${t1 - t0} ms, built in ${Date.now() - t1} ms`);
    }
    log("INFO", `${pass}: ${counts[pass]} blocks`);
  }

  // The mark the game script looks for (scoreboards are shared by every pack in a world).
  const { objective: id, participant } = PLAN.marker;
  const objective = world.scoreboard.getObjective(id) ?? world.scoreboard.addObjective(id, "Emberwood map");
  objective.setScore(participant, PLAN.version);
  world.setDefaultSpawnLocation(PLAN.spawn);
  world.gameRules.doDayLightCycle = false;
  world.setTimeOfDay(1000);
  return counts;
}
