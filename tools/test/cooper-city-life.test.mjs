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
  const spawned = entity.events["minecraft:entity_spawned"].sequence[0].randomize.map((r) => r.add.component_groups[0]).sort();
  assert.deepEqual(spawned, [...lookGroups].sort(), "a new townsperson can get every look");

  const skins = readdirSync(join(life, "RP", "textures", "entity", "townsperson")).filter((f) => f.endsWith(".png")).sort();
  assert.deepEqual(skins.filter((f) => f.startsWith("look_")), expected.map((i) => `look_${i}.png`).sort(), "one skin file per look");
  const client = readJson(join(life, "RP", "entity", "townsperson.entity.json"))["minecraft:client_entity"].description;
  assert.deepEqual(Object.keys(client.textures).slice(0, n), expected.map((i) => `look_${i}`));
  assert.deepEqual(Object.keys(client.textures).map((t) => `${t}.png`).sort(), skins, "every skin file is in the client entity, and nothing else");
  for (const [name, path] of Object.entries(client.textures)) assert.equal(path, `textures/entity/townsperson/${name}`);
  const controller = readJson(join(life, "RP", "render_controllers", "townsperson.render_controllers.json")).render_controllers["controller.render.furn_townsperson"];
  assert.deepEqual(controller.arrays.textures["Array.looks"], Object.keys(client.textures).map((t) => `Texture.${t}`), "the render controller lists the skins in the client entity's order");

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

test("paper and a feather make the Wave Goodbye item, and waving it runs the townsperson's goodbye", () => {
  const recipe = readJson(join(life, "BP", "recipes", "goodbye_wave.json"))["minecraft:recipe_shapeless"];
  assert.deepEqual(recipe.ingredients, [{ item: "minecraft:paper" }, { item: "minecraft:feather" }]);
  assert.deepEqual(recipe.result, { item: "furn:goodbye_wave", count: 1 });
  assert.equal(recipe.unlock.context, "AlwaysUnlocked");
  const item = readJson(join(life, "BP", "items", "goodbye_wave.json"))["minecraft:item"];
  assert.equal(item.description.identifier, "furn:goodbye_wave");
  const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "townspeople.ts"), "utf8");
  const event = /const GOODBYE_EVENT = "([^"]+)"/.exec(script)[1];
  assert.ok(entity.events[event], `the entity has no event ${event}`);
  const waves = entity.components["minecraft:interact"].interactions.filter((i) => i.on_interact.event === event);
  assert.equal(waves.length, 1, "one interaction runs the goodbye");
  assert.ok(JSON.stringify(waves[0].on_interact.filters).includes("furn:goodbye_wave"), "only with the Wave Goodbye item in hand");
  // Not used up: no use_item / swing that would take it out of the hand.
  assert.ok(!waves[0].use_item, "waving doesn't use the item up");
});

test("an open Cooper City front door has no collision, so townspeople can find a way through it", () => {
  // The pathfinder takes a custom block with any collision box for a wall, even an open door's side panel.
  const blocks = join(repoRoot, "Cooper-City-Building", "packs", "BP", "blocks");
  const doors = readdirSync(blocks).filter((f) => f.startsWith("front_door_"));
  assert.ok(doors.length >= 5, `only ${doors.length} front doors`);
  for (const file of doors) {
    const block = readJson(join(blocks, file))["minecraft:block"];
    const open = block.permutations.filter((p) => /furn:open'\) == 1/.test(p.condition) && "minecraft:collision_box" in p.components);
    assert.ok(open.length >= 1, `${file}: no open permutation sets the collision box`);
    for (const p of open) assert.equal(p.components["minecraft:collision_box"], false, `${file}: ${p.condition}`);
    assert.notEqual(block.components["minecraft:collision_box"], false, `${file}: a closed door stays solid`);
  }
});

// ----- kids and jobs -----
const client = readJson(join(life, "RP", "entity", "townsperson.entity.json"))["minecraft:client_entity"].description;
const skinNames = Object.keys(client.textures);
const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "townspeople.ts"), "utf8");
const gametests = readFileSync(join(repoRoot, "gametest", "src", "cooper-city-life.ts"), "utf8");
const lang = readFileSync(join(life, "RP", "texts", "en_US.lang"), "utf8");
/** Jobs that have a work outfit: a skin <job>_0. */
const outfitJobs = entity.description.properties["furn:job"].values.filter((job) => skinNames.includes(`${job}_0`));
/** Jobs without a spawn egg: their people come with Cooper City Town's build kits. */
const EGGLESS_JOBS = ["farmer", "barista", "grocer", "banker", "attendant", "receptionist"];

test("kids are a small, quick kind of townsperson with their own looks", () => {
  const kid = entity.component_groups["furn:kid"];
  assert.ok(kid["minecraft:scale"].value > 0.4 && kid["minecraft:scale"].value < 0.8, "kid size");
  assert.equal(Number(/const KID_SCALE = ([\d.]+);/.exec(gametests)?.[1]), kid["minecraft:scale"].value, "KID_SCALE in the GameTests");
  assert.ok(kid["minecraft:movement"].value > entity.components["minecraft:movement"].value, "kids are quicker");
  assert.deepEqual(entity.description.properties["furn:kid"], { type: "bool", default: false, client_sync: true });
  assert.ok(new RegExp(`KID_PROPERTY = "furn:kid"`).test(script), "KID_PROPERTY in Core's script");

  // Kid looks follow the grown-up looks in the skin list: minecraft:variant 12, 13, ...
  const kidSkins = skinNames.filter((t) => /^kid_\d+$/.test(t));
  assert.ok(kidSkins.length >= 6, `only ${kidSkins.length} kid looks`);
  assert.equal(Number(/const KID_LOOKS = (\d+);/.exec(gametests)?.[1]), kidSkins.length, "KID_LOOKS in the GameTests");
  kidSkins.forEach((_, i) => assert.equal(entity.component_groups[`furn:kid_look_${i}`]["minecraft:variant"].value, skinNames.indexOf(`kid_${i}`), `furn:kid_look_${i} shows kid_${i}`));
  // The House Kit picks a boy's or a girl's look with these events (Core's townspeople.ts): each one leaves exactly its own kid look.
  const kidGroups = kidSkins.map((_, i) => `furn:kid_look_${i}`);
  for (const g of kidGroups) assert.deepEqual(entity.events[g]?.sequence, [{ remove: { component_groups: kidGroups.filter((o) => o !== g) } }, { add: { component_groups: [g] } }], `the event ${g}`);
  const [become, looks] = entity.events["furn:spawn_kid"].sequence;
  assert.deepEqual(become.add.component_groups, ["furn:kid"]);
  assert.deepEqual(become.set_property, { "furn:kid": true });
  assert.deepEqual(looks.randomize.map((r) => r.add.component_groups[0]), kidSkins.map((_, i) => `furn:kid_look_${i}`), "a new kid can get every kid look and no grown-up look");
  assert.ok(client.scripts.animate.some((a) => a.kid === "query.property('furn:kid')"), "the kid animation (bigger head, skip) plays for kids");
  assert.ok(readJson(join(life, "RP", "animations", "townsperson.animation.json")).animations["animation.furn_townsperson.kid"].bones.head.scale > 1);
});

test("every job has a work outfit: skins, the render controller, lines and a count the GameTests know", () => {
  assert.deepEqual(outfitJobs, entity.description.properties["furn:job"].values.filter((job) => job !== "none"), "every job but none has a skin <job>_0");
  assert.deepEqual(outfitJobs, ["farmer", "barista", "grocer", "mail_carrier", "doctor", "teacher", "police", "firefighter", "banker", "attendant", "receptionist"]);
  const controller = readJson(join(life, "RP", "render_controllers", "townsperson.render_controllers.json")).render_controllers["controller.render.furn_townsperson"];
  const pick = controller.textures[0];
  const outfits = Number(/const OUTFITS = (\d+);/.exec(gametests)?.[1]);
  for (const job of outfitJobs) {
    const count = skinNames.filter((t) => new RegExp(`^${job}_\\d+$`).test(t)).length;
    assert.equal(count, outfits, `${job}: ${count} outfits, the GameTests expect ${outfits}`);
    // "job is x ? <index of its first skin> + mod(mark_variant, <its outfits>)"
    assert.ok(pick.includes(`query.property('furn:job') == '${job}' ? ${skinNames.indexOf(`${job}_0`)} + math.mod(query.mark_variant, ${count})`), `the render controller doesn't dress a ${job}: ${pick}`);
  }
  assert.ok(pick.endsWith(`query.variant${")".repeat(outfitJobs.length)}]`), "everybody else wears their own look");
  assert.ok(!pick.includes("== 'none'"), "no job: the everyday look");
  // No skin is left over, and none is missing: the client entity and the render controller list the same ones, in the same order.
  assert.deepEqual(controller.arrays.textures["Array.looks"], skinNames.map((name) => `Texture.${name}`));
  for (const name of skinNames) assert.ok(existsSync(join(life, "RP", "textures", "entity", "townsperson", `${name}.png`)), `no skin file ${name}.png`);
  // Which outfit: minecraft:mark_variant, picked on spawn.
  const marks = entity.events["minecraft:entity_spawned"].sequence[1].randomize.map((r) => entity.component_groups[r.add.component_groups[0]]["minecraft:mark_variant"].value);
  assert.deepEqual(marks, Array.from({ length: outfits }, (_, i) => i));
  // Every job has its own lines.
  const jobs = entity.description.properties["furn:job"].values.filter((job) => job !== "none");
  for (const job of jobs) assert.ok(new RegExp(`^  ${job}: \\[".*\\{name\\}`, "m").test(script), `JOB_LINES has no lines with {name} for ${job}`);
});

test("one spawn egg for kids and for every job that has one", () => {
  const items = join(life, "BP", "items");
  const eggs = readdirSync(items).filter((f) => f.endsWith("_spawn_egg.json")).map((f) => f.replace("_spawn_egg.json", "")).sort();
  assert.deepEqual(eggs, ["kid", ...outfitJobs.filter((job) => !EGGLESS_JOBS.includes(job))].sort());
  const icons = readJson(join(life, "RP", "textures", "item_texture.json")).texture_data;
  for (const kind of eggs) {
    const item = readJson(join(items, `${kind}_spawn_egg.json`))["minecraft:item"];
    const id = `furn:${kind}_spawn_egg`;
    assert.equal(item.description.identifier, id);
    assert.equal(item.components["minecraft:entity_placer"].entity, `furn:townsperson<furn:spawn_${kind}>`);
    const event = entity.events[`furn:spawn_${kind}`];
    assert.ok(event, `the entity has no event furn:spawn_${kind}`);
    if (kind !== "kid") assert.deepEqual(event.sequence, [{ trigger: "minecraft:entity_spawned" }, { set_property: { "furn:job": kind } }], `furn:spawn_${kind}: an everyday look, then the job`);
    assert.equal(icons[item.components["minecraft:icon"].textures.default].textures, `textures/items/${kind}_spawn_egg`);
    assert.ok(existsSync(join(life, "RP", "textures", "items", `${kind}_spawn_egg.png`)), `${kind}: no icon file`);
    assert.ok(new RegExp(`^item\\.${id}=.+ Spawn Egg\\r?$`, "m").test(lang), `no name for ${id}`);
    assert.ok(gametests.includes(`kind: "${kind}"`), `the GameTests don't use ${id}`);
  }
});
