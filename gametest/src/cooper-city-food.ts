// Cooper City Food: every item is real food (the minecraft:food component with the nutrition from the table below),
// and a hungry simulated player who holds use really eats or drinks it: hunger goes up by the nutrition and the
// stack shrinks by one, after 1.6 s and not before.
import { EntityComponentTypes, GameMode, ItemFoodComponent, ItemStack } from "@minecraft/server";
import { CONTENT } from "./generated.js";
import { expect, gametest, note, standY } from "./harness.js";

/** Every food: its id without `furn:`, the hunger points it gives (2 = one drumstick), and whether a full player can still have it (drinks). */
const FOODS: { id: string; nutrition: number; drink: boolean }[] = [
  { id: "takeaway_coffee", nutrition: 2, drink: true },
  { id: "hot_cocoa", nutrition: 4, drink: true },
  { id: "latte", nutrition: 3, drink: true },
  { id: "blueberry_muffin", nutrition: 5, drink: false },
  { id: "chocolate_chip_cookie", nutrition: 2, drink: false },
  { id: "croissant", nutrition: 4, drink: false },
  { id: "bread_loaf", nutrition: 6, drink: false },
  { id: "red_apple", nutrition: 4, drink: false },
  { id: "banana", nutrition: 4, drink: false },
  { id: "cheese_wedge", nutrition: 4, drink: false },
  { id: "milk_carton", nutrition: 2, drink: true },
];
/** Hunger the eaters start with (20 = full), low enough that every food fits. */
const HUNGRY = 6;
/** Ticks of holding use: eating takes 1.6 s (32 ticks). */
const EAT_TICKS = 40;
/** Not done yet at this tick: nothing may be eaten. */
const HALFWAY = 20;

gametest("cooper-city-food", "every_item_is_food", async () => {
  const inPack = [...CONTENT["Cooper-City-Food"].items].sort();
  expect(inPack.join() === FOODS.map((f) => `furn:${f.id}`).sort().join(), `the pack's items and the FOODS table differ: pack has ${inPack.join(", ")}`);
  for (const f of FOODS) {
    const stack = new ItemStack(`furn:${f.id}`); // kept in a variable: the component stops working once its stack is gone
    const food = stack.getComponent(ItemFoodComponent.componentId);
    expect(food !== undefined, `furn:${f.id} has no minecraft:food component`);
    expect(food!.nutrition === f.nutrition, `furn:${f.id}: nutrition ${food!.nutrition}, expected ${f.nutrition}`);
    expect(food!.saturationModifier > 0, `furn:${f.id}: saturation modifier ${food!.saturationModifier}`);
    expect(food!.canAlwaysEat === f.drink, `furn:${f.id}: can always eat ${food!.canAlwaysEat}, expected ${f.drink}`);
  }
});

gametest(
  "cooper-city-food",
  "hungry_players_eat_every_food",
  async (test) => {
    const y = standY(test);
    const eaters = FOODS.map((f, i) => {
      const player = test.spawnSimulatedPlayer({ x: 1 + i, y, z: 6 }, f.id.slice(0, 12), GameMode.Survival);
      return { f, player };
    });
    await test.idle(10);
    for (const { f, player } of eaters) {
      player.getComponent(EntityComponentTypes.Hunger)!.setCurrentValue(HUNGRY);
      player.getComponent(EntityComponentTypes.Saturation)!.setCurrentValue(0);
      player.setItem(new ItemStack(`furn:${f.id}`, 2), 0, true);
    }
    await test.idle(5);
    for (const { f, player } of eaters) expect(player.useItemInSlot(0), `furn:${f.id}: using it didn't start`);
    const amountOf = (player: (typeof eaters)[number]["player"]) => player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0)?.amount ?? 0;
    await test.idle(HALFWAY);
    const early = eaters.filter(({ player }) => amountOf(player) !== 2).map(({ f }) => f.id);
    expect(early.length === 0, `eaten after only ${HALFWAY} ticks (eating takes 32): ${early.join(", ")}`);
    await test.idle(EAT_TICKS - HALFWAY);
    const wrong: string[] = [];
    const measured: string[] = [];
    for (const { f, player } of eaters) {
      player.stopUsingItem();
      const hunger = player.getComponent(EntityComponentTypes.Hunger)!.currentValue;
      const saturation = player.getComponent(EntityComponentTypes.Saturation)!.currentValue;
      const left = player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0);
      const count = left?.typeId === `furn:${f.id}` ? left.amount : 0;
      measured.push(`${f.id} ${HUNGRY}->${hunger} (sat ${saturation.toFixed(1)})`);
      if (hunger !== HUNGRY + f.nutrition) wrong.push(`furn:${f.id}: hunger ${HUNGRY} -> ${hunger}, expected ${HUNGRY + f.nutrition}`);
      if (count !== 1) wrong.push(`furn:${f.id}: ${count} left of 2, expected 1`);
    }
    note(test, "cooper-city-food:hungry_players_eat_every_food", `hunger after one of each (stack 2 -> 1): ${measured.join(", ")}`);
    expect(wrong.length === 0, wrong.join("; "));
  },
  { maxTicks: 200 },
);

// A full player: in the game the muffin can't be eaten and the coffee can. A simulated player skips that check for
// items in the current format (a full one eats a vanilla apple too, but not vanilla bread, an old-format item;
// measured 2026-12-26), so this only checks that the muffin does what the vanilla apple does and that the drink works.
gametest("cooper-city-food", "full_players_like_vanilla_apple", async (test) => {
  const y = standY(test);
  const items = ["furn:blueberry_muffin", "minecraft:apple", "minecraft:bread", "furn:takeaway_coffee"];
  const players = items.map((_, i) => test.spawnSimulatedPlayer({ x: 3 + i * 2, y, z: 6 }, `full_${i}`, GameMode.Survival));
  await test.idle(10);
  players.forEach((p, i) => p.setItem(new ItemStack(items[i], 2), 0, true));
  const hunger = players.map((p) => p.getComponent(EntityComponentTypes.Hunger)!.currentValue);
  await test.idle(5);
  for (const p of players) p.useItemInSlot(0);
  await test.idle(EAT_TICKS);
  for (const p of players) p.stopUsingItem();
  const left = players.map((p) => p.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0)?.amount ?? 0);
  note(test, "cooper-city-food:full_players_like_vanilla_apple", `hunger ${hunger.join(", ")}; left of 2: muffin ${left[0]}, vanilla apple ${left[1]}, vanilla bread ${left[2]}, coffee ${left[3]}`);
  expect(left[0] === left[1], `a full player has ${left[0]} of 2 muffins left but ${left[1]} of 2 vanilla apples`);
  expect(left[3] === 1, `a full player couldn't drink a coffee (${left[3]} left of 2)`);
});
