// Cooper City Life: the mayor (Core's src/mayor.ts). Taxes at dawn, paid to every mayor as Cooper Coins, the
// catch-up for a mayor who joins later, the numbers of the Mayor's Report, and the census behind them.
// Core is driven through its script events: furn:mayor_dawn <day> (the town believes it is that day and looks for
// dawn), furn:mayor_recount (count the loaded townspeople afresh) and furn:mayor_report <player> (answered with
// furn:mayor_report_state). gametest/src/main.ts turns taxes off for every player without the tag furn_mayor, so
// the simulated players of other tests get no coins; the tests here tag theirs.
// Both tests have their own batch: taxes, the census and the day are the whole world's, so nothing else may run
// meanwhile. Townspeople that earlier tests left standing are still loaded and pay taxes too, so the tests count
// every loaded townsperson for the numbers they expect (alone: 7 townspeople; in the full run: 57).
// What a script can't see stays an in-game check: the form itself (it can't be shown to a simulated player), the
// chat line, and a real sunrise (the tests name the day; a real night takes 10 minutes).
import { Direction, EntityComponentTypes, GameMode, ItemStack, system, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-mayor";
const PERSON = "furn:townsperson";
const COIN = "furn:cooper_coin";
const WAVE = "furn:goodbye_wave";
/** Core's tunables (mayor.ts): what a worker and anybody else pays, and how often it looks for dawn and pays (ticks). */
const TAX_PER_WORKER = 3;
const TAX_PER_RESIDENT = 1;
const DAWN_CHECK_TICKS = 20;
const MAYOR_TAG = "furn_mayor";

/** What Core answers to furn:mayor_report (its ReportState). */
interface ReportState {
  player: string;
  townspeople: number;
  workers: number;
  taxes: number;
  paid: number;
  round: number;
  opened: number;
  text: string;
}
const reports = new Map<string, ReportState>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:mayor_report_state") return;
    const m = JSON.parse(e.message) as ReportState;
    reports.set(m.player, m);
  },
  { namespaces: ["furn"] },
);

/** Asks Core for a player's Mayor's Report. */
async function reportOf(test: Test, player: Player): Promise<ReportState> {
  reports.delete(player.name);
  system.sendScriptEvent("furn:mayor_report", player.name);
  await test.idle(2);
  const report = reports.get(player.name);
  expect(report !== undefined, `Core didn't answer furn:mayor_report for ${player.name}`);
  return report!;
}

/** Cooper Coins in a player's inventory. */
function coinsOf(player: Player): number {
  const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
  let coins = 0;
  for (let slot = 0; container && slot < container.size; slot++) {
    const item = container.getItem(slot);
    if (item?.typeId === COIN) coins += item.amount;
  }
  return coins;
}

/** A simulated player who is a mayor on the test server (the tag), with empty pockets once the town has paid what it owed. */
function mayor(test: Test, at: Vector3, name: string): SimulatedPlayer {
  const player = test.spawnSimulatedPlayer(at, name, GameMode.Survival);
  player.addTag(MAYOR_TAG);
  return player;
}

function townsperson(test: Test, at: Vector3, kind?: string): Entity {
  const person = test.spawn(PERSON, at);
  person.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  if (kind) person.triggerEvent(`furn:spawn_${kind}`);
  return person;
}

/** The townspeople of this test only (they are slowed to a stop, so they stay on its floor). */
function here(test: Test): Entity[] {
  return test.getDimension().getEntities({ type: PERSON, location: test.worldLocation({ x: 6.5, y: standY(test), z: 6.5 }), maxDistance: 9 });
}

/**
 * Every loaded townsperson of the world (also the ones earlier tests left standing: the census is the whole
 * world's, so the expected numbers are counted, not assumed), the way the town counts: kids have no job.
 */
function loadedTown(test: Test): { townspeople: number; workers: number; taxes: number } {
  const all = test.getDimension().getEntities({ type: PERSON });
  const workers = all.filter((p) => p.getProperty("furn:kid") !== true && p.getProperty("furn:job") !== "none").length;
  return { townspeople: all.length, workers, taxes: workers * TAX_PER_WORKER + (all.length - workers) * TAX_PER_RESIDENT };
}

const dawn = (day: number | "off"): void => system.sendScriptEvent("furn:mayor_dawn", String(day));
/** Longer than two of Core's looks for dawn: whoever would be paid has been. */
const TWO_CHECKS = DAWN_CHECK_TICKS * 2 + 5;

gametest(
  CLS,
  "taxes_at_dawn_pay_every_mayor",
  async (test) => {
    const y = standY(test);
    const id = `${CLS}:taxes_at_dawn_pay_every_mayor`;
    try {
      const a = mayor(test, { x: 2, y, z: 10 }, "mayor_a");
      const b = mayor(test, { x: 4, y, z: 10 }, "mayor_b");
      // A day of its own first: whatever the town still owed these two is paid now, and their pockets emptied.
      dawn(7000);
      await test.idle(TWO_CHECKS);
      for (const p of [a, b]) p.getComponent(EntityComponentTypes.Inventory)?.container?.clearAll();
      // The town: 3 workers (a doctor and a police officer from their eggs' events, a farmer by the property), 2
      // grown-ups without a job, and 2 kids, one of them with a job set (kids don't work: a resident).
      townsperson(test, { x: 2, y, z: 3 }, "doctor");
      townsperson(test, { x: 4, y, z: 3 }, "police");
      townsperson(test, { x: 6, y, z: 3 }).setProperty("furn:job", "farmer");
      const neighbour = townsperson(test, { x: 8, y, z: 3 });
      townsperson(test, { x: 10, y, z: 3 });
      townsperson(test, { x: 4, y, z: 5 }, "kid");
      townsperson(test, { x: 6, y, z: 5 }, "kid").setProperty("furn:job", "teacher");
      await test.idle(10);
      system.sendScriptEvent("furn:mayor_recount", "");
      await test.idle(2);
      const town = loadedTown(test);
      expect(town.townspeople >= 7 && town.workers >= 3, `the test's 7 townspeople (3 workers) aren't all there: ${JSON.stringify(town)}`);
      const before = await reportOf(test, a);
      expect(before.townspeople === town.townspeople && before.workers === town.workers, `the report counts ${before.townspeople} townspeople and ${before.workers} workers; loaded are ${town.townspeople} and ${town.workers}`);
      expect(before.taxes === town.taxes, `the report says tomorrow's taxes are ${before.taxes}; ${town.workers} workers and ${town.townspeople - town.workers} others pay ${town.taxes}`);
      for (const part of [`Mayor mayor_a`, `Townspeople: §l${town.townspeople}§r`, `Workers: §l${town.workers}§r`, `Tomorrow's taxes: §l${town.taxes} Cooper Coins§r`, `Paid to you so far: §l${before.paid} Cooper Coin`]) {
        expect(before.text.includes(part), `the report's text has no "${part}": ${JSON.stringify(before.text)}`);
      }
      expect(coinsOf(a) === 0 && coinsOf(b) === 0, `before dawn the mayors hold ${coinsOf(a)} and ${coinsOf(b)} coins`);

      // Dawn: every mayor online gets the whole total.
      dawn(7001);
      await test.idle(5);
      const first = [coinsOf(a), coinsOf(b)];
      expect(first[0] === town.taxes && first[1] === town.taxes, `at dawn the two mayors got ${first.join(" and ")} coins, not ${town.taxes} each (${town.workers} workers, ${town.townspeople - town.workers} others)`);
      const paid = await reportOf(test, a);
      expect(paid.paid === before.paid + town.taxes, `the report says ${paid.paid} coins were paid so far, not ${before.paid} + ${town.taxes}`);
      // The same day again, and time passing: nothing more.
      dawn(7001);
      await test.idle(TWO_CHECKS);
      const second = [coinsOf(a), coinsOf(b)];
      expect(second[0] === town.taxes && second[1] === town.taxes, `after a second dawn on the same day the mayors hold ${second.join(" and ")} coins, not ${town.taxes}`);

      // A mayor who joins after the collection gets it once.
      const late = mayor(test, { x: 6, y, z: 10 }, "mayor_late");
      let caughtUp = -1;
      for (let tick = 2; tick <= TWO_CHECKS && caughtUp < 0; tick += 2) {
        await test.idle(2);
        if (coinsOf(late) > 0) caughtUp = tick;
      }
      const lateFirst = coinsOf(late);
      await test.idle(TWO_CHECKS);
      const lateThen = coinsOf(late);
      expect(lateFirst === town.taxes, `a mayor who joined after the collection got ${lateFirst} coins, not ${town.taxes}`);
      expect(lateThen === town.taxes, `... and ${lateThen} coins a little later: paid again for the same day`);
      expect(coinsOf(a) === town.taxes, `the first mayor holds ${coinsOf(a)} coins after somebody joined`);

      // The next day a neighbour has a job: 2 more. Everybody gets the new total; who joins after two collections
      // gets the last one only.
      neighbour.setProperty("furn:job", "grocer");
      await test.idle(2); // a property set by script is there on the next tick
      dawn(7002);
      await test.idle(5);
      const next = town.taxes + TAX_PER_WORKER - TAX_PER_RESIDENT;
      const third = [coinsOf(a), coinsOf(b), coinsOf(late)];
      expect(third.every((c) => c === town.taxes + next), `after the next dawn the three mayors hold ${third.join(", ")} coins, not ${town.taxes} + ${next} each`);
      const later = mayor(test, { x: 8, y, z: 10 }, "mayor_later");
      await test.idle(TWO_CHECKS * 2);
      const laterCoins = coinsOf(later);
      expect(laterCoins === next, `a mayor who joined after two collections got ${laterCoins} coins, not the last collection's ${next}`);

      // A player who isn't a mayor on the test server (no tag) gets nothing: the other tests' players keep their hands empty.
      const visitor = test.spawnSimulatedPlayer({ x: 10, y, z: 10 }, "visitor", GameMode.Survival);
      await test.idle(TWO_CHECKS);
      expect(coinsOf(visitor) === 0, `a player without the ${MAYOR_TAG} tag got ${coinsOf(visitor)} coins on the test server`);

      // The Cooper Coin opens the report (Core counts the openings; the form can't be seen) and isn't used up.
      const container = a.getComponent(EntityComponentTypes.Inventory)!.container!;
      let slot = 0;
      while (slot < container.size && container.getItem(slot)?.typeId !== COIN) slot++;
      expect(slot < 9, `the mayor's coins are in slot ${slot}, not in the hotbar`);
      const opened0 = (await reportOf(test, a)).opened;
      a.useItemInSlotOnBlock(slot, { x: 2, y: y - 1, z: 9 }, Direction.Up);
      await test.idle(25);
      const opened1 = (await reportOf(test, a)).opened;
      a.useItemInSlot(slot);
      await test.idle(25);
      const opened2 = (await reportOf(test, a)).opened;
      const kept = coinsOf(a);
      note(
        test,
        id,
        `${town.workers} workers and ${town.townspeople - town.workers} others loaded (this test's 3 workers, 2 grown-ups and 2 kids, one with a job set, plus what earlier tests left): dawn paid 2 mayors ${first.join(" and ")} coins; the same day again: ${second.join(" and ")}; a mayor who joined later had ${lateFirst} after ${caughtUp < 0 ? "never" : `${(caughtUp / 20).toFixed(1)} s`} and ${lateThen} later; next day, one more worker: ${third.join(", ")}; joined after two collections: ${laterCoins}; no tag: ${coinsOf(visitor)}; report: ${paid.townspeople} townspeople, ${paid.workers} workers, taxes ${paid.taxes}, paid so far ${paid.paid}; a coin used on the ground opened the report ${opened1 - opened0} time(s), used at the air ${opened2 - opened1}, coins kept ${kept}`,
      );
      expect(opened1 === opened0 + 1, `using a Cooper Coin on the ground opened the report ${opened1 - opened0} times, not once`);
      expect(opened2 === opened1 + 1, `using a Cooper Coin at the air opened the report ${opened2 - opened1} times, not once`);
      expect(kept === town.taxes + next, `after opening the report the mayor holds ${kept} coins, not ${town.taxes + next}`);
    } finally {
      dawn("off");
      for (const p of here(test)) p.remove();
      // The census forgets this test's townspeople (townspeople other tests left behind stay on it).
      system.sendScriptEvent("furn:mayor_recount", "");
    }
  },
  { maxTicks: 600, batch: "cooper-city-mayor-a" },
);

gametest(
  CLS,
  "census_follows_the_townspeople",
  async (test) => {
    const y = standY(test);
    const id = `${CLS}:census_follows_the_townspeople`;
    const dimension = test.getDimension();
    try {
      const player = mayor(test, { x: 6, y, z: 8 }, "mayor_c");
      player.setItem(new ItemStack(WAVE), 0, true);
      dawn(7100);
      await test.idle(TWO_CHECKS);
      // A neighbour to wave goodbye, one to /kill, a doctor who goes far away, a farmer whose farm comes down,
      // and a neighbour who stays.
      const waved = townsperson(test, { x: 6, y, z: 6 });
      const killed = townsperson(test, { x: 2, y, z: 3 });
      const doctor = townsperson(test, { x: 4, y, z: 3 }, "doctor");
      townsperson(test, { x: 10, y, z: 3 });
      const kit = test.worldLocation({ x: 9, y, z: 9 });
      const farm = { blueprint: "farm", dimension: dimension.id, kit, facing: "north" };
      system.sendScriptEvent("furn:kit_built", JSON.stringify({ ...farm, job: "farmer", worker: test.worldLocation({ x: 10, y, z: 10 }) }));
      await test.idle(10);
      system.sendScriptEvent("furn:mayor_recount", "");
      await test.idle(2);
      const town = loadedTown(test);
      const start = await reportOf(test, player);
      expect(town.townspeople >= 5 && town.workers >= 2, `the test's 5 townspeople (2 workers) aren't all there: ${JSON.stringify(town)}`);
      expect(start.townspeople === town.townspeople && start.workers === town.workers && start.taxes === town.taxes, `the census says ${start.townspeople} townspeople, ${start.workers} workers, taxes ${start.taxes}; loaded are ${JSON.stringify(town)}`);

      // The Wave Goodbye item: off the census once it is gone.
      player.lookAtEntity(waved);
      player.interactWithEntity(waved);
      await test.idle(50);
      const afterWave = await reportOf(test, player);
      expect(!waved.isValid, "the Wave Goodbye item didn't send the townsperson away");
      expect(afterWave.townspeople === start.townspeople - 1 && afterWave.taxes === start.taxes - TAX_PER_RESIDENT, `after a wave goodbye the census says ${afterWave.townspeople} townspeople and taxes ${afterWave.taxes}, not ${start.townspeople - 1} and ${start.taxes - TAX_PER_RESIDENT}`);

      // The farm comes down: its farmer moves out, and off the census.
      system.sendScriptEvent("furn:kit_removed", JSON.stringify(farm));
      await test.idle(50);
      const afterMove = await reportOf(test, player);
      expect(afterMove.townspeople === start.townspeople - 2 && afterMove.workers === start.workers - 1, `after the farmer moved out the census says ${afterMove.townspeople} townspeople and ${afterMove.workers} workers, not ${start.townspeople - 2} and ${start.workers - 1}`);

      // /kill: off the census.
      const at = killed.location;
      dimension.runCommand(`kill @e[type=${PERSON},x=${at.x},y=${at.y},z=${at.z},r=0.5]`);
      await test.idle(45);
      const afterKill = await reportOf(test, player);
      expect(!killed.isValid, "/kill didn't remove the townsperson");
      expect(afterKill.townspeople === start.townspeople - 3, `after /kill the census says ${afterKill.townspeople} townspeople, not ${start.townspeople - 3}`);

      // Far away, where nothing is loaded: the doctor is no longer there for a script, but still lives in town and pays.
      doctor.teleport({ x: doctor.location.x + 4096, y: doctor.location.y + 40, z: doctor.location.z });
      let unloaded = -1;
      for (let tick = 5; tick <= 100 && unloaded < 0; tick += 5) {
        await test.idle(5);
        if (!doctor.isValid) unloaded = tick;
      }
      // Longer than Core's count of the loaded townspeople (every 40 ticks).
      await test.idle(45);
      const afterFar = await reportOf(test, player);
      const expected = start.taxes - 2 * TAX_PER_RESIDENT - TAX_PER_WORKER;
      expect(afterFar.townspeople === start.townspeople - 3 && afterFar.workers === start.workers - 1 && afterFar.taxes === expected, `with the doctor ${unloaded < 0 ? "far away" : "unloaded"} the census says ${afterFar.townspeople} townspeople, ${afterFar.workers} workers, taxes ${afterFar.taxes}, not ${start.townspeople - 3}, ${start.workers - 1} and ${expected}`);
      player.getComponent(EntityComponentTypes.Inventory)?.container?.clearAll();
      dawn(7101);
      await test.idle(5);
      const got = coinsOf(player);
      note(
        test,
        id,
        `census ${start.townspeople} townspeople, ${start.workers} workers, taxes ${start.taxes}; after a wave goodbye ${afterWave.townspeople} and ${afterWave.taxes}; after the farmer moved out ${afterMove.townspeople} (${afterMove.workers} workers); after /kill ${afterKill.townspeople}; the doctor sent 4096 blocks away ${unloaded < 0 ? "was still loaded after 5 s" : `was unloaded after ${(unloaded / 20).toFixed(2)} s`} and still counts: ${afterFar.townspeople} townspeople, ${afterFar.workers} worker, taxes ${afterFar.taxes}; dawn paid the mayor ${got} coins`,
      );
      expect(unloaded >= 0, "the doctor sent 4096 blocks away was still loaded: the test can't show that an unloaded townsperson stays on the census");
      expect(got === expected, `dawn paid the mayor ${got} coins, not ${expected} (the unloaded doctor's ${TAX_PER_WORKER} and the neighbour's ${TAX_PER_RESIDENT})`);
    } finally {
      dawn("off");
      for (const p of here(test)) p.remove();
      // The census forgets this test's townspeople (townspeople other tests left behind stay on it).
      system.sendScriptEvent("furn:mayor_recount", "");
    }
  },
  { maxTicks: 600, batch: "cooper-city-mayor-b" },
);
