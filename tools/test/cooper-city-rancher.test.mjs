// Cooper City Life's animal farms (Cooper-City-Core/src/pens.ts and rancher.ts), without the game. Needs
// `npm run build` first (it loads the compiled pens.js, which imports nothing from the game).
//   - parsePens reads the `pens` (the Animal Farm kit's PenBox list) of a furn:kit_built message and drops what isn't a pen
//   - inPen: only the pen's own blocks, and an animal leaning on its fence
//   - tooMany / roomForBaby: the limit rules (one goes at limit + 1, never below the parents; a baby only under the limit)
//   - rancher.ts has a limit, meat and a line for every kind
// The in-game side (collecting, shearing, milking, babies, the butcher) is gametest/src/cooper-city-rancher.ts.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repoRoot } from "../addons.mjs";

const compiled = join(repoRoot, "Cooper-City-Core", "build", "pens.js");
assert.ok(existsSync(compiled), "Cooper-City-Core/build/pens.js is missing: run npm run build first");
const { KINDS, parsePens, kindOf, inPen, tooMany, roomForBaby, PEN_EDGE } = await import(pathToFileURL(compiled).href);
const script = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "rancher.ts"), "utf8");

test("parsePens reads the Animal Farm kit's PenBox shape (type, count)", () => {
  const pens = parsePens([
    { id: "cows", type: "minecraft:cow", count: 2, min: { x: 10, y: 64, z: 5 }, max: { x: 14, y: 65, z: 8 } },
    { id: "pen2", type: "minecraft:sheep", count: 2, min: { x: 3, y: 64, z: 3 }, max: { x: 1, y: 65, z: 1 } },
  ]);
  assert.deepEqual(pens, [
    { id: "cows", animal: "minecraft:cow", min: { x: 10, y: 64, z: 5 }, max: { x: 14, y: 65, z: 8 } },
    { id: "pen2", animal: "minecraft:sheep", min: { x: 1, y: 64, z: 1 }, max: { x: 3, y: 65, z: 3 } },
  ]);
});

test("parsePens reads the pens of a kit_built message", () => {
  const pens = parsePens([
    { id: "pigs", animal: "minecraft:pig", min: { x: 1, y: 64, z: 2 }, max: { x: 5, y: 64, z: 6 } },
    // No animal: read from the id. Corners in any order, and not whole numbers.
    { id: "sheep_pen", min: { x: 9.7, y: 66, z: -3.2 }, max: { x: 6, y: 64, z: -8 } },
    { id: "meadow", animal: "cows", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
    { id: "yard", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
  ]);
  assert.deepEqual(pens, [
    { id: "pigs", animal: "minecraft:pig", min: { x: 1, y: 64, z: 2 }, max: { x: 5, y: 64, z: 6 } },
    { id: "sheep_pen", animal: "minecraft:sheep", min: { x: 6, y: 64, z: -8 }, max: { x: 9, y: 66, z: -4 } },
    { id: "meadow", animal: "minecraft:cow", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
    { id: "yard", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } },
  ]);
  // What a saved workplace holds comes back the same.
  assert.deepEqual(parsePens(JSON.parse(JSON.stringify(pens))), pens);
});

test("parsePens drops what isn't a pen", () => {
  for (const raw of [undefined, null, "pens", 7, {}, { pig: {} }]) assert.deepEqual(parsePens(raw), []);
  const pens = parsePens([null, "pig", 3, {}, { id: "pig" }, { id: "pig", min: { x: 0, y: 0, z: 0 } }, { id: "pig", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: "2", z: 3 } }, { id: "pig", min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: Infinity, z: 3 } }, { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2, z: 3 } }]);
  assert.equal(pens.length, 1, "only the last one has two corners");
  assert.equal(pens[0].animal, undefined);
  assert.equal(typeof pens[0].id, "string");
  assert.equal(parsePens(Array.from({ length: 100 }, (_, i) => ({ id: `pig${i}`, min: { x: i, y: 0, z: 0 }, max: { x: i, y: 0, z: 0 } }))).length, 16, "a farm keeps at most 16 pens");
});

test("kindOf knows the four animals by id or pen name", () => {
  assert.deepEqual(KINDS, ["minecraft:pig", "minecraft:cow", "minecraft:chicken", "minecraft:sheep"]);
  assert.equal(kindOf("minecraft:chicken"), "minecraft:chicken");
  assert.equal(kindOf("Pig Pen"), "minecraft:pig");
  assert.equal(kindOf("cow_pasture_2"), "minecraft:cow");
  for (const other of ["minecraft:wolf", "barn", "", undefined, 4]) assert.equal(kindOf(other), undefined);
});

test("inPen is the pen's blocks, and leaning on its fence", () => {
  const pen = { id: "p", min: { x: -3, y: 64, z: 10 }, max: { x: 1, y: 64, z: 12 } };
  for (const at of [{ x: -3, y: 64, z: 10 }, { x: 1.99, y: 64, z: 12.99 }, { x: -0.5, y: 64.5, z: 11 }, { x: 0, y: 65.5, z: 11 }, { x: 0, y: 63.9, z: 11 }]) assert.ok(inPen(pen, at), `${JSON.stringify(at)} is in the pen`);
  // A baby pushed at the fence has its middle 0.15 blocks in the fence's block: still in the pen.
  for (const at of [{ x: -3.15, y: 64, z: 11 }, { x: 2.15, y: 64, z: 11 }, { x: 0, y: 64, z: 9.85 }, { x: 0, y: 64, z: 13.15 }]) assert.ok(inPen(pen, at), `${JSON.stringify(at)} leans on the fence: in the pen`);
  assert.ok(PEN_EDGE >= 0.15 && PEN_EDGE < 0.5, "an animal on the other side of the fence must stay outside");
  // The nearest an animal outside the fence gets: 0.85 from the pen's edge.
  for (const at of [{ x: -3.85, y: 64, z: 11 }, { x: 2.85, y: 64, z: 11 }, { x: 0, y: 64, z: 9.15 }, { x: 0, y: 64, z: 13.85 }, { x: 0, y: 66, z: 11 }, { x: 0, y: 63, z: 11 }]) assert.ok(!inPen(pen, at), `${JSON.stringify(at)} is outside the pen`);
});

test("one goes only over the limit, and a baby is born only under it", () => {
  // tooMany(adults, babies, limit, keepAdults)
  assert.equal(tooMany(5, 0, 5, 2), false, "5 of 5: nobody goes");
  assert.equal(tooMany(6, 0, 5, 2), true, "6 of 5: one goes");
  assert.equal(tooMany(3, 3, 5, 2), true);
  assert.equal(tooMany(2, 4, 5, 2), false, "the two parents stay, however many babies there are");
  assert.equal(tooMany(0, 9, 5, 2), false, "never a baby");
  // roomForBaby(adults, babies, limit)
  assert.equal(roomForBaby(2, 0, 5), true);
  assert.equal(roomForBaby(1, 3, 5), false, "one grown animal has no baby");
  assert.equal(roomForBaby(2, 2, 5), true);
  assert.equal(roomForBaby(2, 3, 5), false, "at the limit");
  assert.equal(roomForBaby(4, 3, 5), false);
  // Breeding never pushes a pen over the limit: after a birth nobody is too many.
  for (let adults = 0; adults <= 6; adults++) for (let babies = 0; babies <= 6; babies++) if (roomForBaby(adults, babies, 5)) assert.equal(tooMany(adults, babies + 1, 5, 2), false);
});

test("rancher.ts has a limit, meat and a butcher line for every animal", () => {
  const table = (name, next) => script.slice(script.indexOf(`const ${name}`), script.indexOf(next));
  for (const [name, next] of [["MAX_PER_KIND", "const KEEP_ADULTS"], ["MEAT", "const BUTCHER_LINES"], ["BUTCHER_LINES", "const BREED_COOLDOWN_TICKS"]]) {
    const body = table(name, next);
    assert.ok(body.length > 0, `couldn't read ${name} from Cooper-City-Core/src/rancher.ts`);
    for (const kind of KINDS) assert.ok(body.includes(`"${kind}":`), `${name} has no entry for ${kind}`);
  }
  for (const [, limit] of table("MAX_PER_KIND", "const KEEP_ADULTS").matchAll(/"minecraft:\w+": (\d+)/g)) assert.ok(Number(limit) >= 2, "a limit under 2 would leave no parents");
});
