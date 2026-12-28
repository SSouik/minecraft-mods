// Cooper City bank (Core's src/bank.ts, 2026-12-28): the banker of a Bank kit keeps players' Cooper Coins. The menu
// can't be shown to a simulated player, so the coins are moved with Core's script event furn:bank {player, keeper,
// action, coins} (answered with furn:bank_result), the same deposit() and withdraw() the menu calls;
// furn:bank_state <player> reads the balance back from the player's dynamic property and how often a tap opened
// the bank. Bankers come the way a kit sends them: furn:kit_built, each test at its own kit place.
// What a script can't see stays an in-game check: the menu, the slider, the "Bank" button text, the banker's line.
import { EntityComponentTypes, GameMode, ItemStack, system, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-bank";
const PERSON = "furn:townsperson";
const COIN = "furn:cooper_coin";

interface BankResult {
  player: string;
  action: string;
  result: string;
  moved: number;
  dropped: number;
  balance: number;
  pocket: number;
}
interface BankState {
  player: string;
  balance: number;
  raw: unknown;
  opened: number;
}
const results = new Map<string, BankResult>();
const states = new Map<string, BankState>();
const banked = new Map<string, number>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:bank_result") {
      const m = JSON.parse(e.message) as BankResult;
      results.set(m.player, m);
    } else if (e.id === "furn:bank_state_result") {
      const m = JSON.parse(e.message) as BankState;
      states.set(m.player, m);
    } else if (e.id === "furn:mayor_report_state") {
      const m = JSON.parse(e.message) as { player: string; banked?: number };
      banked.set(m.player, m.banked ?? -1);
    }
  },
  { namespaces: ["furn"] },
);

async function bank(test: Test, player: Player, keeper: Entity, action: "deposit" | "withdraw", coins: number): Promise<BankResult> {
  results.delete(player.name);
  system.sendScriptEvent("furn:bank", JSON.stringify({ player: player.name, keeper: keeper.id, action, coins }));
  await test.idle(2);
  const result = results.get(player.name);
  expect(result !== undefined, `Core didn't answer furn:bank for ${player.name}`);
  return result!;
}
async function stateOf(test: Test, player: Player): Promise<BankState> {
  states.delete(player.name);
  system.sendScriptEvent("furn:bank_state", player.name);
  await test.idle(2);
  const state = states.get(player.name);
  expect(state !== undefined, `Core didn't answer furn:bank_state for ${player.name}`);
  return state!;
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
function customer(test: Test, at: Vector3, name: string, stacks: [number, string, number][]): SimulatedPlayer {
  const player = test.spawnSimulatedPlayer(at, name, GameMode.Survival);
  const inv = inventoryOf(player);
  for (let slot = 0; slot < inv.size; slot++) inv.setItem(slot, undefined);
  for (const [slot, id, amount] of stacks) inv.setItem(slot, new ItemStack(id, amount));
  return player;
}
async function worker(test: Test, blueprint: string, job: string, kit: Vector3, spot: Vector3): Promise<Entity> {
  const at = test.worldLocation(spot);
  system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint, dimension: test.getDimension().id, kit: test.worldLocation(kit), facing: "north", job, worker: at }));
  await test.idle(4);
  const found = test.getDimension().getEntities({ type: PERSON, location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 1 });
  expect(found.length === 1, `the ${blueprint} brought ${found.length} townspeople, not 1`);
  found[0]!.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  return found[0]!;
}
function coinsOnFloor(test: Test, near: Vector3): number {
  return test
    .getDimension()
    .getEntities({ type: "minecraft:item", location: near, maxDistance: 3 })
    .map((e) => e.getComponent(EntityComponentTypes.Item)?.itemStack)
    .filter((s) => s?.typeId === COIN)
    .reduce((n, s) => n + s!.amount, 0);
}

gametest(
  CLS,
  "deposit_and_withdraw_move_exact_amounts",
  async (test) => {
    const y = standY(test);
    const banker = await worker(test, "bank", "banker", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    const player = customer(test, { x: 6, y, z: 6 }, "BankSaver", [[0, COIN, 7], [9, COIN, 3], [4, "minecraft:bread", 1]]);
    await test.idle(2);
    const first = await bank(test, player, banker, "deposit", 4);
    const pocket1 = countOf(player, COIN);
    const second = await bank(test, player, banker, "deposit", 6);
    const pocket2 = countOf(player, COIN);
    const out = await bank(test, player, banker, "withdraw", 3);
    const pocket3 = countOf(player, COIN);
    await test.idle(40);
    // Read back from the player's dynamic property, 2 s later.
    const state = await stateOf(test, player);
    banked.delete(player.name);
    system.sendScriptEvent("furn:mayor_report", player.name);
    await test.idle(2);
    const inReport = banked.get(player.name);
    note(test, `${CLS}:deposit_and_withdraw_move_exact_amounts`, `10 coins (7 + 3): deposit 4 -> ${first.result}, pocket ${pocket1}, balance ${first.balance}; deposit 6 -> pocket ${pocket2}, balance ${second.balance}; withdraw 3 -> ${out.result}, pocket ${pocket3}, balance ${out.balance}; 2 s later the property reads ${String(state.raw)}, the Mayor's Report says ${String(inReport)}; the bread stayed: ${countOf(player, "minecraft:bread")}`);
    expect(first.result === "done" && first.moved === 4 && pocket1 === 6 && first.balance === 4, `deposit 4: ${JSON.stringify(first)}, pocket ${pocket1}`);
    expect(second.result === "done" && pocket2 === 0 && second.balance === 10, `deposit 6: ${JSON.stringify(second)}, pocket ${pocket2}`);
    expect(out.result === "done" && out.moved === 3 && out.dropped === 0 && pocket3 === 3 && out.balance === 7, `withdraw 3: ${JSON.stringify(out)}, pocket ${pocket3}`);
    expect(state.raw === 7 && state.balance === 7, `the balance read back is ${String(state.raw)}, not 7`);
    expect(inReport === 7, `the Mayor's Report says ${String(inReport)} coins in the bank, not 7`);
    expect(countOf(player, "minecraft:bread") === 1, "the bank took something else than coins");
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "cannot_overdraw",
  async (test) => {
    const y = standY(test);
    const banker = await worker(test, "bank", "banker", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    const player = customer(test, { x: 6, y, z: 6 }, "BankShort", [[0, COIN, 5]]);
    await test.idle(2);
    const put = await bank(test, player, banker, "deposit", 2);
    const over = await bank(test, player, banker, "withdraw", 3);
    const tooMany = await bank(test, player, banker, "deposit", 4);
    const zero = await bank(test, player, banker, "withdraw", 0);
    const minus = await bank(test, player, banker, "withdraw", -5);
    const half = await bank(test, player, banker, "deposit", 1.5);
    const all = await bank(test, player, banker, "withdraw", 2);
    const again = await bank(test, player, banker, "withdraw", 1);
    const state = await stateOf(test, player);
    const pocket = countOf(player, COIN);
    note(test, `${CLS}:cannot_overdraw`, `5 coins, 2 deposited: withdraw 3 -> ${over.result} (balance ${over.balance}, pocket ${over.pocket}); deposit 4 with 3 in the pocket -> ${tooMany.result}; withdraw 0 -> ${zero.result}, -5 -> ${minus.result}; deposit 1.5 -> ${half.result}; withdraw 2 -> ${all.result}, then 1 more -> ${again.result}; balance ${String(state.raw)}, pocket ${pocket}`);
    expect(put.result === "done" && put.balance === 2, `deposit 2: ${JSON.stringify(put)}`);
    expect(over.result === "short" && over.balance === 2 && over.pocket === 3, `withdraw 3 of 2: ${JSON.stringify(over)}`);
    expect(tooMany.result === "short" && tooMany.balance === 2 && tooMany.pocket === 3, `deposit 4 of 3: ${JSON.stringify(tooMany)}`);
    expect(zero.result === "bad" && minus.result === "bad" && half.result === "bad", `0, -5 and 1.5 coins: ${zero.result}, ${minus.result}, ${half.result}`);
    expect(all.result === "done" && again.result === "short" && state.balance === 0 && pocket === 5, `withdraw all, then 1 more: ${all.result}, ${again.result}, balance ${state.balance}, pocket ${pocket}`);
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "full_inventory_drops_the_coins",
  async (test) => {
    const y = standY(test);
    const banker = await worker(test, "bank", "banker", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    // 60 + 10 coins, every other slot dirt.
    const player = customer(test, { x: 6, y, z: 6 }, "BankFull", [[0, COIN, 60], [1, COIN, 10], ...Array.from({ length: 34 }, (_, i): [number, string, number] => [i + 2, "minecraft:dirt", 64])]);
    await test.idle(2);
    // The 10 go in (the last coin slot first), and that slot fills up with dirt.
    const put = await bank(test, player, banker, "deposit", 10);
    inventoryOf(player).setItem(1, new ItemStack("minecraft:dirt", 64));
    const out = await bank(test, player, banker, "withdraw", 10);
    await test.idle(4);
    const floor = coinsOnFloor(test, player.location), pocket = countOf(player, COIN);
    note(test, `${CLS}:full_inventory_drops_the_coins`, `deposit 10 -> ${put.result}, balance ${put.balance}; with only the 60-coin stack's room left, withdraw 10 -> ${out.result}, ${out.dropped} dropped: ${pocket} in the pocket, ${floor} on the floor, balance ${out.balance}`);
    for (const e of test.getDimension().getEntities({ type: "minecraft:item", location: player.location, maxDistance: 4 })) e.remove();
    expect(put.result === "done" && put.balance === 10 && countOf(player, COIN) <= 64, `deposit 10: ${JSON.stringify(put)}`);
    expect(out.result === "done" && out.dropped === 6 && out.balance === 0, `withdraw 10 into a full bag: ${JSON.stringify(out)}`);
    expect(pocket === 64 && floor === 6, `withdraw 10 into a full bag: ${pocket} in the pocket and ${floor} on the floor, not 64 and 6`);
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "only_a_banker_at_work_banks",
  async (test) => {
    const y = standY(test);
    const banker = await worker(test, "bank", "banker", { x: 3, y, z: 2 }, { x: 3, y, z: 6 });
    const loose = test.spawn(PERSON, { x: 9, y, z: 6 });
    loose.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    loose.setProperty("furn:job", "banker");
    const grocer = await worker(test, "grocery_store", "grocer", { x: 6, y, z: 2 }, { x: 6, y, z: 9 });
    const player = customer(test, { x: 6, y, z: 6 }, "BankWork", [[0, COIN, 20]]);
    await test.idle(4);
    player.interactWithEntity(banker);
    await test.idle(4);
    const tapped = await stateOf(test, player);
    const bankerSpoke = banker.getTags().some((t) => t.startsWith("furn_spoke_"));
    await test.idle(12);
    player.interactWithEntity(loose);
    await test.idle(4);
    const tappedLoose = await stateOf(test, player);
    const looseSpoke = loose.getTags().includes("furn_spoke_banker");
    const atWork = await bank(test, player, banker, "deposit", 5);
    const noWorkplace = await bank(test, player, loose, "deposit", 5);
    const fromGrocer = await bank(test, player, grocer, "deposit", 5);
    banker.addEffect("slow_falling", 20000, { showParticles: false });
    banker.teleport({ x: banker.location.x, y: banker.location.y + 15, z: banker.location.z });
    await test.idle(2);
    const away = await bank(test, player, banker, "withdraw", 5);
    const state = await stateOf(test, player);
    const pocket = countOf(player, COIN);
    note(test, `${CLS}:only_a_banker_at_work_banks`, `a tap on the banker at work opened the bank ${tapped.opened} time, hello said: ${bankerSpoke}; a tap on a banker without a workplace: opened ${tappedLoose.opened} in all, hello said: ${looseSpoke}; deposit 5 at the banker at work: ${atWork.result}, without a workplace: ${noWorkplace.result}, at a grocer: ${fromGrocer.result}, withdraw from the banker 15 blocks from work: ${away.result}; balance ${state.balance}, pocket ${pocket}`);
    expect(tapped.opened === 1 && !bankerSpoke, `a tap on the banker at work: opened ${tapped.opened}, hello said ${bankerSpoke}`);
    expect(tappedLoose.opened === 1 && looseSpoke, `a banker without a workplace opened the bank (${tappedLoose.opened}) or didn't say hello (${looseSpoke})`);
    expect(atWork.result === "done", `the banker at work: ${atWork.result}`);
    expect(noWorkplace.result === "closed" && fromGrocer.result === "closed" && away.result === "closed", `banked with somebody not at a bank: ${noWorkplace.result}, ${fromGrocer.result}, ${away.result}`);
    expect(state.balance === 5 && pocket === 15, `balance ${state.balance} and pocket ${pocket}, not 5 and 15: only one deposit should have happened`);
  },
  { maxTicks: 300 },
);
