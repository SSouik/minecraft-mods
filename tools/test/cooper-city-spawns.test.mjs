// Cooper City Core: every entity a script spawns stays in the world.
// A vanilla mob spawned by a script (a farm animal, a baby born on the farm) is not persistent and despawns
// (minecraft:despawn / despawn_from_distance) once the player goes far away: Samuel came back to an Animal Farm with
// every pen empty (2026-12-28). A GameTest can't see this (no player can be 128 blocks away from a loaded test), so
// this reads the source: every spawnEntity call in Core's src/ passes `initialPersistence: true`, unless it spawns
// one of Cooper City's own entities (furn:seat has no minecraft:despawn; furn:townsperson and the cars, e.g. the House Kit's furn:family_car, have minecraft:persistent).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "Cooper-City-Core", "src");
const OWN = new Set(["SEAT_ENTITY", "TOWNSPERSON", "FAMILY_CAR"]);

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []));
}

/** Every spawnEntity( call: the file, its first argument and the whole call (up to the closing parenthesis). */
function spawnCalls() {
  const calls = [];
  for (const file of sources(SRC)) {
    const text = readFileSync(file, "utf8");
    for (let i = text.indexOf("spawnEntity("); i >= 0; i = text.indexOf("spawnEntity(", i + 1)) {
      let depth = 0, end = i + "spawnEntity".length;
      for (; end < text.length; end++) {
        if (text[end] === "(") depth++;
        else if (text[end] === ")" && --depth === 0) break;
      }
      const call = text.slice(i, end + 1);
      calls.push({ file: file.slice(SRC.length + 1), first: call.slice("spawnEntity(".length).split(",")[0].trim(), call });
    }
  }
  return calls;
}

test("Core spawns entities somewhere", () => {
  assert.ok(spawnCalls().length >= 3, "found no spawnEntity calls: has the code moved?");
});

test("every mob a Core script spawns is persistent (or one of Cooper City's own)", () => {
  const bad = spawnCalls().filter((c) => !OWN.has(c.first) && !/initialPersistence:\s*true/.test(c.call));
  assert.deepEqual(bad.map((c) => `${c.file}: ${c.call}`), []);
});

test("the farm animals are spawned persistent", () => {
  const animals = spawnCalls().filter((c) => /buildkits\.ts|rancher\.ts/.test(c.file) && !OWN.has(c.first));
  assert.ok(animals.length >= 2, `${animals.length} spawns in buildkits.ts and rancher.ts`);
  for (const c of animals) assert.match(c.call, /initialPersistence:\s*true/, `${c.file}: ${c.call}`);
});
