// Cooper City fun taps, read from the real packs: every block in any Cooper City add-on with the furn:fun component
// has something to do in Core's script (an entry in KITCHEN_FUN / CHRISTMAS_FUN or a case in useFun()), so no
// tap is silent. The in-game side (the blocks keep the component and react to a tap) is in gametest/src/cooper-city.ts.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

/** Ids of every furn: block with the furn:fun component, across the Cooper City add-ons. */
function funBlocks() {
  const ids = [];
  for (const addon of readdirSync(repoRoot).filter((d) => d.startsWith("Cooper-City-"))) {
    const dir = join(repoRoot, addon, "packs", "BP", "blocks");
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const block = readJson(join(dir, f))["minecraft:block"];
      if (block?.components?.["furn:fun"]) ids.push(block.description.identifier);
    }
  }
  return ids.sort();
}

/** Fun blocks the script never names (quoted, as a table key or a case). */
const silent = (ids, script) => ids.filter((id) => !script.includes(`"${id}"`));

const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "main.ts"), "utf8");

test("every furn:fun block has something to do in Core's script", () => {
  const ids = funBlocks();
  assert.ok(ids.includes("furn:snowman") && ids.includes("furn:cake_stand"), `expected kitchen and Christmas fun blocks, found ${ids.length}`);
  assert.deepEqual(silent(ids, script), []);
});

test("a fun block the script doesn't name is reported", () => {
  assert.deepEqual(silent(["furn:snowman", "furn:not_a_real_block"], script), ["furn:not_a_real_block"]);
});
