// Cooper City Cars, read from the real packs: every vehicle entity has its driving numbers in Core's script
// (src/cars.ts VEHICLES), or nobody could drive it; every colour and vehicle has a spawn item that places it, a
// recipe and a name; and the script's colour list matches the entity's variants, so the Car Key hands back the
// right colour. The in-game side (driving, seats, the key) is in gametest/src/cooper-city-cars.ts.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const BP = join(repoRoot, "Cooper-City-Cars", "packs", "BP");
const RP = join(repoRoot, "Cooper-City-Cars", "packs", "RP");
const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "cars.ts"), "utf8");
const lang = readFileSync(join(RP, "texts", "en_US.lang"), "utf8");

const entities = readdirSync(join(BP, "entities"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => readJson(join(BP, "entities", f))["minecraft:entity"]);
const items = Object.fromEntries(
  readdirSync(join(BP, "items"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson(join(BP, "items", f))["minecraft:item"])
    .map((item) => [item.description.identifier, item]),
);
/** Colour names of an entity, in minecraft:variant order (none: []). */
const coloursOf = (entity) =>
  Object.entries(entity.component_groups ?? {})
    .sort(([, a], [, b]) => a["minecraft:variant"].value - b["minecraft:variant"].value)
    .map(([name]) => name.replace("furn:", ""));
/** Vehicles the script can't drive: no `"<id>": {` row in VEHICLES. */
const undriven = (ids, source) => ids.filter((id) => !source.includes(`"${id}": {`));

test("there are vehicles, and all are cars to the script", () => {
  assert.ok(entities.length >= 5, `expected at least 5 vehicles, found ${entities.length}`);
  for (const e of entities) assert.ok(e.components["minecraft:type_family"].family.includes("furn_car"), `${e.description.identifier} isn't in the furn_car family`);
});

test("every vehicle has its driving numbers in Core's cars.ts", () => {
  assert.deepEqual(undriven(entities.map((e) => e.description.identifier), script), []);
});

test("a vehicle the script doesn't know is reported", () => {
  assert.deepEqual(undriven(["furn:family_car", "furn:not_a_real_car"], script), ["furn:not_a_real_car"]);
});

test("the script's colours are the family car's variants, in order", () => {
  const colours = coloursOf(entities.find((e) => e.description.identifier === "furn:family_car"));
  assert.equal(colours.length, 8);
  const inScript = script.match(/const CAR_COLOURS = \[([^\]]*)\]/)?.[1].replace(/["\s]/g, "").split(",");
  assert.deepEqual(inScript, colours);
});

test("every vehicle and colour has a spawn item that places it, a recipe, an icon and a name", () => {
  for (const e of entities) {
    const id = e.description.identifier;
    const colours = coloursOf(e);
    const wanted = colours.length > 0 ? colours.map((c) => [`${id}_${c}`, `${id}<furn:${c}>`]) : [[id, id]];
    for (const [itemId, places] of wanted) {
      const item = items[itemId];
      assert.ok(item, `no spawn item ${itemId}`);
      assert.equal(item.components["minecraft:entity_placer"].entity, places, `${itemId} places the wrong thing`);
      const file = itemId.replace("furn:", "");
      assert.ok(existsSync(join(BP, "recipes", `${file}.json`)), `no recipe for ${itemId}`);
      assert.ok(existsSync(join(RP, "textures", "items", `${file}.png`)), `no icon for ${itemId}`);
      assert.ok(lang.includes(`item.${itemId}=`), `no name for ${itemId}`);
    }
    for (const c of colours) assert.ok(e.events[`furn:${c}`], `${id} has no spawn event furn:${c}`);
    assert.ok(lang.includes(`entity.${id}.name=`), `no name for the entity ${id}`);
  }
});

test("every vehicle can be picked up with the Car Key and can't be hurt", () => {
  assert.ok(items["furn:car_key"], "no furn:car_key item");
  for (const e of entities) {
    const c = e.components;
    const id = e.description.identifier;
    assert.equal(c["minecraft:interact"].interactions[0].on_interact.event, "furn:pick_up", `${id}: the key does nothing`);
    assert.ok("furn:pick_up" in e.events, `${id} has no furn:pick_up event`);
    assert.deepEqual(c["minecraft:damage_sensor"].triggers, { cause: "all", deals_damage: "no" }, `${id} can be hurt`);
    assert.ok(c["minecraft:persistent"], `${id} may despawn`);
    assert.equal(c["minecraft:rideable"].seats.length, c["minecraft:rideable"].seat_count, `${id}: seats and seat_count differ`);
  }
});
