// Cooper City shops (Core's src/shops.ts), read from the source and the real packs: what the GameTests can't see.
// - Every item a shop sells is a Cooper City Food item, its button name is the item's name in Food's en_US.lang,
//   and the menu's icon (textures/items/<id>) is a texture Food ships. Prices are whole coins, at least 1.
// - The prices Samuel agreed (2026-12-28).
// - The townsperson shows "Shop" for a barista or grocer: an interaction before the hello, running the same
//   furn:talk event the script answers.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const source = readFileSync(join(repoRoot, "Cooper-City-Core", "src", "shops.ts"), "utf8").replace(/\r\n/g, "\n");
const food = join(repoRoot, "Cooper-City-Food", "packs");
const foodLang = readFileSync(join(food, "RP", "texts", "en_US.lang"), "utf8").replace(/\r\n/g, "\n");

/** The shops in shops.ts: { coffee_shop: { job, items: [{ item, name, price }] }, ... }. */
function shops() {
  const out = {};
  for (const m of source.matchAll(/^ {2}(\w+): \{\n {4}job: "(\w+)",([\s\S]*?)\n {2}\},/gm)) {
    out[m[1]] = { job: m[2], items: [...m[3].matchAll(/\{ item: "([^"]+)", name: "([^"]+)", price: (\d+) \}/g)].map((i) => ({ item: i[1], name: i[2], price: Number(i[3]) })) };
  }
  return out;
}

test("the shops sell Cooper City Food at the agreed prices", () => {
  const found = shops();
  const prices = (shop) => Object.fromEntries(found[shop].items.map((i) => [i.name, i.price]));
  assert.equal(found.coffee_shop?.job, "barista");
  assert.equal(found.grocery_store?.job, "grocer");
  assert.deepEqual(prices("coffee_shop"), { Coffee: 2, "Hot Cocoa": 2, Latte: 3, "Blueberry Muffin": 2, "Chocolate Chip Cookie": 1, Croissant: 2 });
  assert.deepEqual(prices("grocery_store"), { "Bread Loaf": 2, "Red Apple": 1, Banana: 1, "Cheese Wedge": 2, "Milk Carton": 2 });
});

test("every shop item is a Food item with its name and icon", () => {
  for (const [shop, { items }] of Object.entries(shops())) {
    for (const { item, name, price } of items) {
      const short = item.split(":")[1];
      assert.ok(Number.isInteger(price) && price >= 1, `${shop} ${item}: price ${price}`);
      assert.equal(readJson(join(food, "BP", "items", `${short}.json`))["minecraft:item"].description.identifier, item, `${shop}: ${item} is not a Food item`);
      assert.ok(foodLang.includes(`item.${item}.name=${name}\n`), `${shop}: ${item} is not called "${name}" in Food's en_US.lang`);
      assert.ok(existsSync(join(food, "RP", "textures", "items", `${short}.png`)), `${shop}: no icon textures/items/${short}.png`);
    }
  }
});

test("a barista or grocer shows Shop, which runs the same tap event as the hello", () => {
  const life = join(repoRoot, "Cooper-City-Life", "packs");
  const entity = readJson(join(life, "BP", "entities", "townsperson.json"))["minecraft:entity"];
  const interactions = entity.components["minecraft:interact"].interactions;
  const shop = interactions.findIndex((i) => i.interact_text === "action.interact.furn_shop");
  const hello = interactions.findIndex((i) => i.interact_text === "action.interact.furn_talk");
  assert.ok(shop >= 0 && shop < hello, "the Shop interaction comes before the hello (the first that matches wins)");
  assert.equal(interactions[shop].on_interact.event, interactions[hello].on_interact.event, "Shop runs furn:talk too: the script decides");
  const filters = JSON.stringify(interactions[shop].on_interact.filters);
  for (const job of Object.values(shops()).map((s) => s.job)) assert.ok(filters.includes(`"value":"${job}"`), `Shop isn't shown for the ${job}`);
  for (const item of ["name_tag", "furn:goodbye_wave"]) assert.ok(filters.includes(item), `Shop would hide the ${item} interaction`);
  assert.ok(filters.includes("furn:kid"), "kids never keep shop");
  assert.ok(readFileSync(join(life, "RP", "texts", "en_US.lang"), "utf8").replace(/\r\n/g, "\n").includes("action.interact.furn_shop=Shop\n"));
});
