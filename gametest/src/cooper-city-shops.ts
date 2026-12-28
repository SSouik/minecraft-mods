// Cooper City shops (Core's src/shops.ts, 2026-12-28): the barista and the grocer of the build kits sell Cooper City
// Food for Cooper Coins. A form can't be shown to (or clicked by) a simulated player, so buying is driven with
// Core's script event furn:shop_buy {player, keeper, item} (answered with furn:shop_buy_result), the same buy() the
// menu calls; furn:shop_state <player> says how often a tap opened a shop for them and what it listed.
// Shopkeepers come the way a kit sends them: the script event furn:kit_built, each test at its own kit place.
// What a script can't see stays an in-game check: the menu itself (title, icons, prices, the notes), the "Shop"
// button text, the thank-you line in chat.
import { BlockPermutation, EntityComponentTypes, GameMode, ItemStack, system, type Container, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { BLUEPRINTS } from "./blueprints.js";
import { BIG_FLOOR, expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-shops";
const PERSON = "furn:townsperson";
const COIN = "furn:cooper_coin";

/** What Core answers to furn:shop_buy (its BuyResult). */
interface BuyResult {
  player: string;
  item: string;
  result: string;
  price: number;
  need: number;
  coins: number;
  dropped: boolean;
}
interface ShopState {
  player: string;
  count?: number;
  shop: string;
  items: string[];
}
const results = new Map<string, BuyResult>();
const states = new Map<string, ShopState>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:shop_buy_result") {
      const m = JSON.parse(e.message) as BuyResult;
      results.set(m.player, m);
    } else if (e.id === "furn:shop_state_result") {
      const m = JSON.parse(e.message) as ShopState;
      states.set(m.player, m);
    } else if (e.id === "furn:mayor_report_state") {
      spent = (JSON.parse(e.message) as { spent?: number }).spent ?? -1;
    }
  },
  { namespaces: ["furn"] },
);
let spent = -1;

/** Buys through Core's buy(), as if picked in the menu. */
async function buy(test: Test, player: Player, keeper: Entity, item: string): Promise<BuyResult> {
  results.delete(player.name);
  system.sendScriptEvent("furn:shop_buy", JSON.stringify({ player: player.name, keeper: keeper.id, item }));
  await test.idle(2);
  const result = results.get(player.name);
  expect(result !== undefined, `Core didn't answer furn:shop_buy for ${player.name}`);
  return result!;
}
async function shopState(test: Test, player: Player): Promise<ShopState> {
  states.delete(player.name);
  system.sendScriptEvent("furn:shop_state", player.name);
  await test.idle(2);
  const state = states.get(player.name);
  expect(state !== undefined, `Core didn't answer furn:shop_state for ${player.name}`);
  return state!;
}
/** Coins spent in the shops today, from the Mayor's Report. */
async function spentToday(test: Test, player: Player): Promise<number> {
  spent = -1;
  system.sendScriptEvent("furn:mayor_report", player.name);
  await test.idle(2);
  return spent;
}

const inventoryOf = (player: Player) => player.getComponent(EntityComponentTypes.Inventory)!.container;
function countOf(player: Player, id: string): number {
  const inv = inventoryOf(player);
  let n = 0;
  for (let slot = 0; slot < inv.size; slot++) {
    const item = inv.getItem(slot);
    if (item?.typeId === id) n += item.amount;
  }
  return n;
}
/** The whole inventory as text, to see that nothing changed. */
function snapshot(player: Player): string {
  const inv = inventoryOf(player);
  const slots: string[] = [];
  for (let slot = 0; slot < inv.size; slot++) {
    const item = inv.getItem(slot);
    slots.push(item ? `${item.typeId}x${item.amount}` : "-");
  }
  return slots.join(",");
}
/** A simulated shopper with these stacks in these slots. */
function shopper(test: Test, at: Vector3, name: string, stacks: [number, string, number][]): SimulatedPlayer {
  const player = test.spawnSimulatedPlayer(at, name, GameMode.Survival);
  const inv = inventoryOf(player);
  for (let slot = 0; slot < inv.size; slot++) inv.setItem(slot, undefined);
  for (const [slot, id, amount] of stacks) inv.setItem(slot, new ItemStack(id, amount));
  return player;
}

/** A kit worker: the building's furn:kit_built message, as a real kit sends it. */
async function worker(test: Test, blueprint: string, job: string, kit: Vector3, spot: Vector3): Promise<Entity> {
  const at = test.worldLocation(spot);
  system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint, dimension: test.getDimension().id, kit: test.worldLocation(kit), facing: "north", job, worker: at }));
  await test.idle(4);
  const found = test.getDimension().getEntities({ type: PERSON, location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 1 });
  expect(found.length === 1, `the ${blueprint} brought ${found.length} townspeople, not 1`);
  found[0]!.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  return found[0]!;
}
/** Food items lying near a place (dropped). */
function dropped(test: Test, near: Vector3, id: string): number {
  return test
    .getDimension()
    .getEntities({ type: "minecraft:item", location: near, maxDistance: 3 })
    .map((e) => e.getComponent(EntityComponentTypes.Item)?.itemStack)
    .filter((s) => s?.typeId === id)
    .reduce((n, s) => n + s!.amount, 0);
}

gametest(
  CLS,
  "buying_takes_the_price_and_gives_the_item",
  async (test) => {
    const y = standY(test);
    const barista = await worker(test, "coffee_shop", "barista", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    // 5 coins in two stacks: the Latte (3) takes from both.
    const player = shopper(test, { x: 6, y, z: 6 }, "ShopLatte", [[0, COIN, 2], [9, COIN, 3], [4, "minecraft:bread", 1]]);
    await test.idle(2);
    const before = await spentToday(test, player);
    const latte = await buy(test, player, barista, "furn:latte");
    const coinsAfterLatte = countOf(player, COIN), lattes = countOf(player, "furn:latte");
    const croissant = await buy(test, player, barista, "furn:croissant");
    const coinsAfterCroissant = countOf(player, COIN);
    // Not sold here: a grocery from the barista.
    const wrong = await buy(test, player, barista, "furn:banana");
    const after = await spentToday(test, player);
    note(test, `${CLS}:buying_takes_the_price_and_gives_the_item`, `5 coins (2 + 3 in two stacks): a Latte ${latte.result} for ${latte.price} -> ${coinsAfterLatte} coins, ${lattes} Latte; a Croissant ${croissant.result} -> ${coinsAfterCroissant} coins; a Banana from the barista: ${wrong.result}; spent in the shops today ${before} -> ${after}; the bread stayed: ${countOf(player, "minecraft:bread")}`);
    expect(latte.result === "bought" && latte.price === 3, `the Latte: ${JSON.stringify(latte)}`);
    expect(coinsAfterLatte === 2 && lattes === 1, `after the Latte: ${coinsAfterLatte} coins and ${lattes} Lattes, not 2 and 1`);
    expect(croissant.result === "bought" && coinsAfterCroissant === 0 && countOf(player, "furn:croissant") === 1, `the Croissant: ${JSON.stringify(croissant)}, ${coinsAfterCroissant} coins left`);
    expect(wrong.result === "unknown" && countOf(player, "furn:banana") === 0, `the barista sold a Banana: ${JSON.stringify(wrong)}`);
    expect(countOf(player, "minecraft:bread") === 1, "the shop took something else than coins");
    expect(after - before === 5, `spent in the shops today went up by ${after - before}, not 5`);
  },
  // Its own batch: what was spent today is the whole town's, and the other shop tests buy too.
  { maxTicks: 200, batch: "cooper-city-shops-spent" },
);

gametest(
  CLS,
  "not_enough_coins_changes_nothing",
  async (test) => {
    const y = standY(test);
    const grocer = await worker(test, "grocery_store", "grocer", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    const player = shopper(test, { x: 6, y, z: 6 }, "ShopShort", [[0, COIN, 1], [3, "minecraft:apple", 2]]);
    await test.idle(2);
    const before = snapshot(player);
    const cheese = await buy(test, player, grocer, "furn:cheese_wedge");
    const unchanged = snapshot(player) === before;
    // With nothing at all.
    inventoryOf(player).setItem(0, undefined);
    const empty = snapshot(player);
    const bread = await buy(test, player, grocer, "furn:bread_loaf");
    note(test, `${CLS}:not_enough_coins_changes_nothing`, `1 coin for a Cheese Wedge (2): ${cheese.result}, need ${cheese.need}, inventory unchanged: ${unchanged}; 0 coins for a Bread Loaf: ${bread.result}, need ${bread.need}`);
    expect(cheese.result === "short" && cheese.need === 1, `1 coin for a Cheese Wedge: ${JSON.stringify(cheese)}`);
    expect(unchanged, `the inventory changed: ${before} -> ${snapshot(player)}`);
    expect(bread.result === "short" && bread.need === 2 && snapshot(player) === empty, `0 coins for a Bread Loaf: ${JSON.stringify(bread)}`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "full_inventory_drops_the_item",
  async (test) => {
    const y = standY(test);
    const grocer = await worker(test, "grocery_store", "grocer", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    // Every slot full: dirt, and 3 coins in slot 0, so paying 2 leaves a coin there and no room.
    const full = (coins: number): [number, string, number][] => [[0, COIN, coins], ...Array.from({ length: 35 }, (_, i): [number, string, number] => [i + 1, "minecraft:dirt", 64])];
    const player = shopper(test, { x: 6, y, z: 6 }, "ShopFull", full(3));
    await test.idle(2);
    const bread = await buy(test, player, grocer, "furn:bread_loaf");
    await test.idle(4);
    const onFloor = dropped(test, player.location, "furn:bread_loaf");
    const coins = countOf(player, COIN), inBag = countOf(player, "furn:bread_loaf");
    // The bread on the floor goes, so the next shopper can't pick it up.
    for (const e of test.getDimension().getEntities({ type: "minecraft:item", location: player.location, maxDistance: 4 })) e.remove();
    // Exactly 2 coins: paying empties their slot, so the bread goes in there.
    const player2 = shopper(test, { x: 6, y, z: 10 }, "ShopFull2", full(2));
    await test.idle(2);
    const bread2 = await buy(test, player2, grocer, "furn:bread_loaf");
    const inBag2 = countOf(player2, "furn:bread_loaf");
    note(test, `${CLS}:full_inventory_drops_the_item`, `full inventory with 3 coins: ${bread.result}, dropped ${bread.dropped}, ${onFloor} Bread Loaf on the floor, ${inBag} in the bag, ${coins} coin left; with 2 coins (their slot frees up): dropped ${bread2.dropped}, ${inBag2} in the bag`);
    expect(bread.result === "bought" && bread.dropped, `full inventory: ${JSON.stringify(bread)}`);
    expect(onFloor === 1 && inBag === 0 && coins === 1, `full inventory: ${onFloor} on the floor, ${inBag} in the bag, ${coins} coins`);
    expect(bread2.result === "bought" && !bread2.dropped && inBag2 === 1, `2 coins in a full inventory: ${JSON.stringify(bread2)}, ${inBag2} in the bag`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "only_a_shopkeeper_at_work_sells",
  async (test) => {
    const y = standY(test);
    const grocer = await worker(test, "grocery_store", "grocer", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    // A grocer without a workplace (the job set by hand), and a farmer at work.
    const loose = test.spawn(PERSON, { x: 9, y, z: 6 });
    loose.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    loose.setProperty("furn:job", "grocer");
    const farmer = await worker(test, "farm", "farmer", { x: 6, y, z: 2 }, { x: 6, y, z: 9 });
    const player = shopper(test, { x: 6, y, z: 6 }, "ShopWork", [[0, COIN, 20]]);
    await test.idle(4);
    // Tapping: the grocer at work opens the shop (no hello), the one without a workplace says hello.
    player.interactWithEntity(grocer);
    await test.idle(4);
    const tapped = await shopState(test, player);
    const grocerSpoke = grocer.getTags().some((t) => t.startsWith("furn_spoke_"));
    await test.idle(12);
    player.interactWithEntity(loose);
    await test.idle(4);
    const tappedLoose = await shopState(test, player);
    const looseSpoke = loose.getTags().includes("furn_spoke_grocer");
    const atWork = await buy(test, player, grocer, "furn:banana");
    const noWorkplace = await buy(test, player, loose, "furn:banana");
    const fromFarmer = await buy(test, player, farmer, "furn:banana");
    // The grocer away from work: lifted 15 blocks (within 24 and watched, so not put back yet).
    grocer.addEffect("slow_falling", 20000, { showParticles: false });
    grocer.teleport({ x: grocer.location.x, y: grocer.location.y + 15, z: grocer.location.z });
    await test.idle(2);
    const away = await buy(test, player, grocer, "furn:banana");
    const coins = countOf(player, COIN), bananas = countOf(player, "furn:banana");
    note(test, `${CLS}:only_a_shopkeeper_at_work_sells`, `a tap on the grocer at work opened the ${tapped.shop} (${tapped.count ?? 0} time, ${tapped.items.length} items), hello said: ${grocerSpoke}; a tap on a grocer without a workplace opened ${tappedLoose.count ?? 0} shops in all, hello said: ${looseSpoke}; a Banana from the grocer at work: ${atWork.result}, without a workplace: ${noWorkplace.result}, from a farmer: ${fromFarmer.result}, from the grocer 15 blocks from work: ${away.result}; 20 coins -> ${coins}, ${bananas} Banana`);
    expect(tapped.count === 1 && tapped.shop === "grocery_store" && tapped.items.length === 5, `a tap on the grocer at work: ${JSON.stringify(tapped)}`);
    expect(!grocerSpoke, "the grocer at work said hello instead of opening the shop");
    expect(tappedLoose.count === 1 && looseSpoke, `a grocer without a workplace opened a shop (${tappedLoose.count}) or didn't say hello (${looseSpoke})`);
    expect(atWork.result === "bought", `the grocer at work: ${atWork.result}`);
    expect(noWorkplace.result === "closed" && fromFarmer.result === "closed" && away.result === "closed", `sold by somebody not at a shop: ${noWorkplace.result}, ${fromFarmer.result}, ${away.result}`);
    expect(coins === 19 && bananas === 1, `20 coins -> ${coins}, ${bananas} Bananas: only one sale should have happened`);
  },
  { maxTicks: 300 },
);

// The grocery store's delivery crate (the farmers fill it, Core's farmer.ts): the grocer sells what is in it, 1 coin
// each. Like the farmer tests, only the crate of a Grocery Store kit facing south is built, on the big floor, with
// the tests' own arithmetic (column -> x, row -> z).
const STORE = BLUEPRINTS.grocery_store;
const STORE_KIT: Vector3 = { x: 8, y: 2, z: 13 };
const storeCell = (cell: [number, number, number]): Vector3 => ({ x: STORE_KIT.x + cell[0] - STORE.kit[0], y: STORE_KIT.y + cell[2] - STORE.kit[2], z: STORE_KIT.z + cell[1] - STORE.kit[1] });
function crateCount(crate: Container, id: string): number {
  let n = 0;
  for (let slot = 0; slot < crate.size; slot++) {
    const item = crate.getItem(slot);
    if (item?.typeId === id) n += item.amount;
  }
  return n;
}

gametest(
  CLS,
  "grocer_sells_what_the_farmers_brought",
  async (test) => {
    expect(STORE.crate !== undefined, "the Grocery Store blueprint has no delivery crate");
    const crateAt = storeCell(STORE.crate!.at);
    test.setBlockPermutation(BlockPermutation.resolve("minecraft:barrel", { facing_direction: 1 }), crateAt);
    const crate = test.getBlock(crateAt).getComponent("minecraft:inventory")!.container!;
    crate.setItem(0, new ItemStack("minecraft:carrot", 3));
    crate.setItem(5, new ItemStack("minecraft:egg", 1));
    crate.setItem(9, new ItemStack("minecraft:cobblestone", 2));
    const spot = storeCell(STORE.worker.spot);
    const at = test.worldBlockLocation(spot);
    system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint: "grocery_store", dimension: test.getDimension().id, kit: test.worldBlockLocation(STORE_KIT), facing: "south", job: "grocer", worker: at }));
    await test.idle(5);
    const grocer = test.getDimension().getEntities({ type: PERSON, location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 2, closest: 1 })[0];
    expect(grocer !== undefined && grocer.getProperty("furn:job") === "grocer", "the finished grocery store brought no grocer");
    grocer!.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    const player = shopper(test, { x: spot.x + 2, y: spot.y, z: spot.z }, "ShopCrate", [[0, COIN, 5]]);
    await test.idle(4);
    player.interactWithEntity(grocer!);
    await test.idle(4);
    const menu = await shopState(test, player);
    const carrot = await buy(test, player, grocer!, "minecraft:carrot");
    const carrotsLeft = crateCount(crate, "minecraft:carrot");
    const egg = await buy(test, player, grocer!, "minecraft:egg");
    const eggAgain = await buy(test, player, grocer!, "minecraft:egg");
    const cobble = await buy(test, player, grocer!, "minecraft:cobblestone");
    const coins = countOf(player, COIN);
    const got = `${countOf(player, "minecraft:carrot")} carrot, ${countOf(player, "minecraft:egg")} egg, ${countOf(player, "minecraft:cobblestone")} cobblestone`;
    note(test, `${CLS}:grocer_sells_what_the_farmers_brought`, `crate with 3 carrots, 1 egg, 2 cobblestone: the menu lists ${menu.items.length} items (${menu.items.filter((i) => i.startsWith("minecraft:")).join(", ")} from the crate); a carrot: ${carrot.result} for ${carrot.price} -> ${carrotsLeft} carrots in the crate; the egg: ${egg.result}, again: ${eggAgain.result}; cobblestone: ${cobble.result}; 5 coins -> ${coins}, player has ${got}, crate eggs ${crateCount(crate, "minecraft:egg")}, cobblestone ${crateCount(crate, "minecraft:cobblestone")}`);
    test.setBlockType("minecraft:air", crateAt);
    expect(menu.items.includes("minecraft:carrot") && menu.items.includes("minecraft:egg") && !menu.items.includes("minecraft:cobblestone") && menu.items.length === 7, `the grocer's menu: ${menu.items.join(", ")}`);
    expect(carrot.result === "bought" && carrot.price === 1 && carrotsLeft === 2, `a carrot from the crate: ${JSON.stringify(carrot)}, ${carrotsLeft} left in the crate`);
    expect(egg.result === "bought" && eggAgain.result === "unknown" && cobble.result === "unknown", `the egg: ${egg.result}, again: ${eggAgain.result}, cobblestone: ${cobble.result}`);
    expect(coins === 3 && got === "1 carrot, 1 egg, 0 cobblestone", `5 coins -> ${coins}, ${got}`);
  },
  { maxTicks: 300, structure: BIG_FLOOR, batch: "cooper-city-shops-crate" },
);
