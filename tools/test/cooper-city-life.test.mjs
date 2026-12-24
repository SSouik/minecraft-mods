// Cooper City Life, read from the real packs: what the GameTests can't see from inside the game.
// - The townsperson's looks agree everywhere: one component group and event per look in the entity, one skin
//   file, one texture in the client entity and one entry in the render controller (a look without a skin would
//   show as a missing texture, a skin without a look would never be seen), and the GameTests know the count.
// - Townspeople never despawn and never spawn by themselves.
// - The Cooper Coin can be crafted (1 gold nugget -> 2), so it can be tested before it can be earned.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const life = join(repoRoot, "Cooper-City-Life", "packs");
const entity = readJson(join(life, "BP", "entities", "townsperson.json"))["minecraft:entity"];
const lookGroups = Object.keys(entity.component_groups).filter((g) => /^furn:look_\d+$/.test(g));

test("every townsperson look has a group, an event, a skin and a place in the render controller", () => {
  const n = lookGroups.length;
  assert.ok(n >= 8, `only ${n} looks`);
  const expected = Array.from({ length: n }, (_, i) => i);
  assert.deepEqual(lookGroups.map((g) => entity.component_groups[g]["minecraft:variant"].value), expected, "the look groups set minecraft:variant 0, 1, 2, ...");
  for (const g of lookGroups) assert.ok(entity.events[g], `no event ${g}`);
  const spawned = entity.events["minecraft:entity_spawned"].randomize.map((r) => r.add.component_groups[0]).sort();
  assert.deepEqual(spawned, [...lookGroups].sort(), "a new townsperson can get every look");

  const skins = readdirSync(join(life, "RP", "textures", "entity", "townsperson")).filter((f) => f.endsWith(".png")).sort();
  assert.deepEqual(skins, expected.map((i) => `look_${i}.png`).sort(), "one skin file per look");
  const client = readJson(join(life, "RP", "entity", "townsperson.entity.json"))["minecraft:client_entity"].description;
  assert.deepEqual(Object.keys(client.textures), expected.map((i) => `look_${i}`));
  const controller = readJson(join(life, "RP", "render_controllers", "townsperson.render_controllers.json")).render_controllers["controller.render.furn_townsperson"];
  assert.deepEqual(controller.arrays.textures["Array.looks"], expected.map((i) => `Texture.look_${i}`));

  const gametest = readFileSync(join(repoRoot, "gametest", "src", "cooper-city-life.ts"), "utf8");
  assert.equal(Number(/const LOOKS = (\d+);/.exec(gametest)?.[1]), n, "LOOKS in gametest/src/cooper-city-life.ts");
});

test("townspeople never despawn and never spawn by themselves", () => {
  assert.ok(entity.components["minecraft:persistent"], "minecraft:persistent keeps them when nobody is near");
  const everything = JSON.stringify(entity);
  assert.ok(!everything.includes("minecraft:despawn"), "no despawn component anywhere");
  assert.equal(entity.description.is_spawnable, true, "the spawn egg");
  const rules = join(life, "BP", "spawn_rules");
  assert.ok(!existsSync(rules) || readdirSync(rules).every((f) => !f.endsWith(".json")), "no spawn rules: spawn egg only");
});

test("the townsperson's jobs match Core's script", () => {
  const jobs = entity.description.properties["furn:job"];
  assert.equal(jobs.default, "none");
  const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "townspeople.ts"), "utf8");
  const inScript = JSON.parse(/export const JOBS = (\[[^\]]*\])/.exec(script)[1]);
  assert.deepEqual(jobs.values, inScript, "JOBS in Cooper-City-Core/src/townspeople.ts");
});

test("a gold nugget makes two Cooper Coins", () => {
  const recipe = readJson(join(life, "BP", "recipes", "cooper_coin.json"))["minecraft:recipe_shapeless"];
  assert.deepEqual(recipe.ingredients, [{ item: "minecraft:gold_nugget" }]);
  assert.deepEqual(recipe.result, { item: "furn:cooper_coin", count: 2 });
  assert.equal(recipe.unlock.context, "AlwaysUnlocked");
});
