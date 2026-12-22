// Souls RNG weapon recipes, read from the real pack: every weapon (an item with the elem:power component that isn't
// its element's power item elem:<element>_power) has exactly one recipe that makes it, uses its element's power item
// and is unlocked by it. The in-game side (the weapon gives the same powers) is in gametest/src/souls-rng-weapons.ts.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { repoRoot } from "../addons.mjs";

const BP = join(repoRoot, "Souls-RNG", "packs", "BP");

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const jsonFiles = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ file: f, json: readJson(join(dir, f)) }));

/** An ingredient, result or unlock entry: "id", { item: "id" } (or a list of them) -> the item ids. */
const idsOf = (entry) => (Array.isArray(entry) ? entry.flatMap(idsOf) : typeof entry === "string" ? [entry] : entry?.item ? [entry.item] : []);

/** Weapons in the items: [{ weapon, element, power }]. */
function weaponsOf(items) {
  const out = [];
  for (const { json } of items) {
    const item = json["minecraft:item"];
    const id = item?.description?.identifier;
    const element = item?.components?.["elem:power"]?.element;
    if (!id || !element || id === `elem:${element}_power`) continue;
    out.push({ weapon: id, element, power: `elem:${element}_power` });
  }
  return out.sort((a, b) => a.weapon.localeCompare(b.weapon));
}

/** Every rule a weapon's recipe breaks, as messages (empty = all fine). */
function weaponRecipeProblems(items, recipes) {
  const problems = [];
  const itemIds = new Set(items.map(({ json }) => json["minecraft:item"]?.description?.identifier));
  for (const { weapon, power } of weaponsOf(items)) {
    if (!itemIds.has(power)) problems.push(`${weapon}: its power item ${power} doesn't exist`);
    const making = recipes.filter(({ json }) =>
      Object.entries(json)
        .filter(([key]) => key.startsWith("minecraft:recipe_"))
        .some(([, recipe]) => idsOf(recipe.result).includes(weapon)),
    );
    if (making.length !== 1) {
      problems.push(`${weapon}: ${making.length} recipes make it (${making.map((r) => r.file).join(", ") || "none"}), expected exactly 1`);
      continue;
    }
    const { file, json } = making[0];
    const recipe = Object.entries(json).find(([key]) => key.startsWith("minecraft:recipe_"))[1];
    // Shaped: the key letters the pattern really uses; shapeless: the ingredients.
    const used = recipe.pattern ? [...new Set(recipe.pattern.join(""))].filter((c) => c !== " ").flatMap((c) => idsOf(recipe.key?.[c])) : idsOf(recipe.ingredients);
    if (!used.includes(power)) problems.push(`${weapon}: its recipe ${file} doesn't use ${power} (uses ${used.join(", ")})`);
    const unlock = idsOf(recipe.unlock);
    if (!unlock.includes(power)) problems.push(`${weapon}: its recipe ${file} isn't unlocked by ${power} (unlock: ${unlock.join(", ") || "none"})`);
  }
  return problems;
}

describe("Souls RNG weapon recipes", () => {
  const items = jsonFiles(join(BP, "items"));
  const recipes = jsonFiles(join(BP, "recipes"));

  test("the pack has weapons", () => {
    // 14 on 2026-12-21, one per element; more is fine, fewer means the weapon lookup broke.
    assert.ok(
      weaponsOf(items).length >= 14,
      `found only: ${weaponsOf(items)
        .map((w) => w.weapon)
        .join(", ")}`,
    );
  });

  test("every weapon has one recipe, with its power item, unlocked by it", () => {
    assert.deepEqual(weaponRecipeProblems(items, recipes), []);
  });

  // The rules catch what they are for (on copies, the pack isn't touched).
  const copy = (list) => structuredClone(list);
  const recipeOf = (list, file) => list.find((r) => r.file === file).json["minecraft:recipe_shaped"];

  test("a weapon without a recipe is reported", () => {
    const broken = copy(recipes).filter((r) => r.file !== "fire_sword.json");
    assert.deepEqual(weaponRecipeProblems(items, broken), ["elem:fire_sword: 0 recipes make it (none), expected exactly 1"]);
  });

  test("two recipes for one weapon are reported", () => {
    const broken = copy(recipes);
    broken.push({ file: "extra.json", json: structuredClone(recipes.find((r) => r.file === "ice_spear.json").json) });
    assert.match(weaponRecipeProblems(items, broken).join("\n"), /elem:ice_spear: 2 recipes make it/);
  });

  test("a recipe without the power item, or not unlocked by it, is reported", () => {
    const broken = copy(recipes);
    const recipe = recipeOf(broken, "soul_staff.json");
    for (const k of Object.keys(recipe.key)) if (idsOf(recipe.key[k]).includes("elem:soul_power")) recipe.key[k] = { item: "minecraft:diamond" };
    recipe.unlock = [{ item: "minecraft:diamond" }];
    const found = weaponRecipeProblems(items, broken);
    assert.equal(found.length, 2, found.join("\n"));
    assert.match(found[0], /elem:soul_staff: its recipe soul_staff.json doesn't use elem:soul_power/);
    assert.match(found[1], /elem:soul_staff: its recipe soul_staff.json isn't unlocked by elem:soul_power/);
  });
});
