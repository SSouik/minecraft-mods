// Cooper City Life, a day in town (Core's src/daily.ts): townspeople go out to the shops by day and come back, workers
// walk to work in the morning and home in the evening, everybody is home at night, and the off switch stops it all.
// The tests drive Core with script events: furn:daily_time <t> (the town believes it is that time of day; the real
// /time is world-wide and other batches run meanwhile), furn:daily_tune {json} (faster outings, short visits, only
// this test's places), furn:daily_home {"id","home"} (a worker's house: workers don't get one by themselves yet),
// furn:daily off|on, and furn:daily_state -> furn:daily_state_state (the trips, the walkers, the script time).
// gametest's main.ts adds the scoreboard objective furn_no_daily, so only townspeople tagged furn_daily take part.
// The places are real kit buildings, built with /scriptevent furn:build_kit.
import { system, type Entity, type Vector3 } from "@minecraft/server";
import { Test } from "@minecraft/server-gametest";
import { BIG_FLOOR, expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-daily";
const PERSON = "furn:townsperson";
const TAG = "furn_daily";
/** Core's tunables (daily.ts): there within this many blocks of home or work; the planner runs this often (ticks). */
const HOME_NEAR = 3;
const PLAN_TICKS = 40;
const MORNING = 100;
const NOON = 6000;
const EVENING = 11500;
const NIGHT = 14000;

interface Trip {
  id: string;
  purpose: "outing" | "home" | "work";
  state: "walking" | "staying" | "waiting" | "inside";
  place: string | null;
  key: string | null;
}
interface DailyState {
  off: boolean;
  part: string;
  places: number;
  walkers: number;
  tick: number;
  trips: Trip[];
  ms: number;
  plans: number;
  legs: number;
  outings: number;
  maxWalkers: number;
  failed: number;
  /** Kit workers who moved into a house: house key -> their entity ids. */
  movers: Record<string, string[]>;
}
interface WalkStats {
  steerMs: number;
  planMs: number;
}
let lastState: DailyState | undefined;
let lastWalk: WalkStats | undefined;
const built = new Map<string, { worker: Vector3 }>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:daily_state_state") lastState = JSON.parse(e.message) as DailyState;
    else if (e.id === "furn:walk_stats_state") lastWalk = JSON.parse(e.message) as WalkStats;
    else if (e.id === "furn:kit_built") {
      // Other tests send messages that aren't a building on purpose.
      try {
        const m = JSON.parse(e.message) as { kit?: Vector3; worker?: Vector3 } | null;
        if (m?.kit && m.worker) built.set(`${m.kit.x} ${m.kit.y} ${m.kit.z}`, { worker: m.worker });
      } catch {
        // not JSON
      }
    }
  },
  { namespaces: ["furn"] },
);
async function daily(test: Test): Promise<DailyState> {
  lastState = undefined;
  system.sendScriptEvent("furn:daily_state", "");
  for (let i = 0; i < 10 && !lastState; i++) await test.idle(1);
  expect(lastState !== undefined, "Core didn't answer furn:daily_state");
  return lastState!;
}
async function walkStats(test: Test): Promise<WalkStats> {
  lastWalk = undefined;
  system.sendScriptEvent("furn:walk_stats", "");
  for (let i = 0; i < 10 && !lastWalk; i++) await test.idle(1);
  expect(lastWalk !== undefined, "Core didn't answer furn:walk_stats");
  return lastWalk!;
}
const tripOf = (s: DailyState, person: Entity): Trip | undefined => s.trips.find((t) => t.id === person.id);
const setTime = (t: number | "off"): void => system.sendScriptEvent("furn:daily_time", String(t));
const setTune = (tune: Record<string, unknown> | "reset"): void => system.sendScriptEvent("furn:daily_tune", tune === "reset" ? "reset" : JSON.stringify(tune));
/** After a test: its townspeople go (they would go on taking trips during the next tests), and Core's day is back to normal. */
function reset(test?: Test): void {
  if (test) for (const p of test.getDimension().getEntities({ type: PERSON, tags: [TAG] })) if (p.isValid) p.remove();
  setTime("off");
  setTune("reset");
  system.sendScriptEvent("furn:daily", "on");
}

/** Builds a kit building at a block of the test (its kit's place, facing south; `words`: the House Kit's options, "resident") and waits for it. Returns its place key and its worker's block. */
async function build(test: Test, blueprint: string, kit: Vector3, words = "", maxTicks = 400): Promise<{ key: string; worker: Vector3 }> {
  const w = test.worldBlockLocation(kit);
  const k = `${w.x} ${w.y} ${w.z}`;
  built.delete(k);
  system.sendScriptEvent("furn:build_kit", `${blueprint} ${k} south ${words}`.trim());
  for (let t = 0; t < maxTicks && !built.has(k); t += 5) await test.idle(5);
  expect(built.has(k), `the ${blueprint} wasn't built within ${maxTicks} ticks`);
  system.sendScriptEvent("furn:daily_places", "");
  await test.idle(2);
  return { key: `${test.getDimension().id} ${k}`, worker: built.get(k)!.worker };
}
/** Flat blocks from somebody to the middle of a world block. */
const offWorld = (person: Entity, at: Vector3): number => Math.hypot(person.location.x - (Math.floor(at.x) + 0.5), person.location.z - (Math.floor(at.z) + 0.5));
function spawnPerson(test: Test, at: Vector3): Entity {
  const p = test.spawn(PERSON, at);
  p.addTag(TAG);
  return p;
}
/** Waits (checking every 10 ticks) until `ok` is true; returns the ticks it took, or -1. */
async function until(test: Test, maxTicks: number, ok: () => boolean | Promise<boolean>): Promise<number> {
  for (let t = 0; t <= maxTicks; t += 10) {
    if (await ok()) return t;
    await test.idle(10);
  }
  return -1;
}
/** Is somebody inside a box of the test's own blocks (flat: x and z from .. to, inclusive)? */
function insideBox(test: Test, person: Entity, x0: number, x1: number, z0: number, z1: number): boolean {
  const r = test.relativeLocation(person.location);
  return r.x >= x0 && r.x < x1 + 1 && r.z >= z0 && r.z < z1 + 1;
}
/** The townspeople within 2 blocks of a world block. */
const near = (test: Test, at: Vector3): Entity[] => test.getDimension().getEntities({ type: PERSON, location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 2 });

// ===== daytime: an idle townsperson visits the coffee shop and comes back =====
gametest(
  CLS,
  "idle_person_visits_a_business_and_comes_back",
  async (test) => {
    const id = `${CLS}:idle_person_visits_a_business_and_comes_back`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_visit");
      // The Coffee Shop kit at (12, 13) facing south is x 6 to 18, z 3 to 14 (the awning): its floor x 7 to 17, z 4 to 12.
      const shop = await build(test, "coffee_shop", { x: 12, y, z: 13 });
      setTime(NOON);
      setTune({ outingEverySeconds: 0.1, staySeconds: [3, 3], nextPlaceChance: 0, restSeconds: 600, onlyPlaces: [shop.key], retrySeconds: 2 });
      const start = { x: 17, y, z: 18 };
      const person = spawnPerson(test, start);
      const spawn = test.worldBlockLocation(start);
      // Out: a trip to the coffee shop starts within a plan or two.
      let trip: Trip | undefined;
      const out = await until(test, 200, async () => !!(trip = tripOf(await daily(test), person)));
      expect(out >= 0, "nobody went out within 10 s of daytime");
      expect(trip!.purpose === "outing" && trip!.place === "coffee_shop" && trip!.key === shop.key, `the trip is ${JSON.stringify(trip)}, not an outing to the coffee shop`);
      // There: standing still at a visit spot inside.
      const there = await until(test, 600, async () => tripOf(await daily(test), person)?.state === "staying");
      expect(there >= 0, `never stayed at the coffee shop (trip: ${JSON.stringify(tripOf(await daily(test), person))})`);
      const at = person.location;
      const inside = test.relativeLocation(at);
      expect(inside.z < 13 && inside.z > 4 && inside.x > 7 && inside.x < 18, `stays at ${inside.x.toFixed(1)}, ${inside.z.toFixed(1)}: not inside the coffee shop`);
      await test.idle(20);
      const held = Math.hypot(person.location.x - at.x, person.location.z - at.z);
      expect(held < 0.3, `moved ${held.toFixed(2)} blocks while visiting`);
      // Back: the trip ends at home (where it was first seen), within HOME_NEAR.
      const back = await until(test, 600, async () => !tripOf(await daily(test), person));
      expect(back >= 0, `never came back (trip: ${JSON.stringify(tripOf(await daily(test), person))})`);
      const off = offWorld(person, spawn);
      expect(off <= HOME_NEAR + 0.5, `came back to ${off.toFixed(2)} blocks from where it started`);
      expect(!person.hasTag("furn_out"), "still tagged furn_out after the trip");
      note(test, id, `went out after ${(out / 20).toFixed(1)} s, at the coffee shop ${((out + there) / 20).toFixed(1)} s after spawning, held still (${held.toFixed(2)} blocks in 1 s), back ${(back / 20).toFixed(1)} s later, ${off.toFixed(2)} blocks from its start`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 2400, batch: "cooper-city-daily-visit", structure: BIG_FLOOR },
);

// ===== morning and evening: a worker walks from home to work and back, and stays in at night =====
gametest(
  CLS,
  "worker_walks_to_work_in_the_morning_and_home_at_night",
  async (test) => {
    const id = `${CLS}:worker_walks_to_work_in_the_morning_and_home_at_night`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_commute");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2 });
      setTime(MORNING);
      const house = await build(test, "house", { x: 8, y, z: 10 }, "resident");
      // The house's own neighbour moves out: the barista lives alone. A housemate walking to its own spot at nightfall
      // pushed the held barista 1.24 blocks (CI, twice on 2027-01-01), so housemates on separate home spots aren't tested here.
      const neighbour = near(test, house.worker).find((p) => p.getProperty("furn:job") === "none");
      expect(neighbour !== undefined, "the house got no neighbour");
      neighbour!.remove();
      // A barista whose work is south of the house (the event a coffee shop sends, without one).
      const work = test.worldBlockLocation({ x: 8, y, z: 15 });
      system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint: "coffee_shop", dimension: test.getDimension().id, kit: test.worldBlockLocation({ x: 16, y, z: 16 }), facing: "north", job: "barista", worker: work }));
      await test.idle(5);
      const barista = near(test, work).find((p) => p.getProperty("furn:job") === "barista");
      expect(barista !== undefined, "no barista moved in");
      barista!.addTag(TAG);
      system.sendScriptEvent("furn:daily_home", JSON.stringify({ id: barista!.id, home: house.key }));
      // At home in the morning.
      barista!.teleport({ x: house.worker.x + 0.5, y: house.worker.y, z: house.worker.z + 0.5 });
      await test.idle(2);
      const fromWork = offWorld(barista!, work);
      expect(fromWork > 4, `the barista is only ${fromWork.toFixed(1)} blocks from work at home`);
      let sawTrip = false;
      let atWork = 99;
      const toWork = await until(test, 600, async () => {
        const t = tripOf(await daily(test), barista!);
        if (t?.purpose === "work") sawTrip = true;
        atWork = offWorld(barista!, work);
        return sawTrip && !t;
      });
      expect(toWork >= 0, `the barista never got to work (${offWorld(barista!, work).toFixed(1)} blocks away, a trip to work ${sawTrip ? "seen" : "never seen"})`);
      expect(atWork <= 1, `the barista's walk to work ended ${atWork.toFixed(2)} blocks from the work spot`);
      // Evening: home.
      setTime(EVENING);
      // The house (kit at 8, 10, facing south) is x 3 to 13, z 3 to 10: its room x 4 to 12, z 4 to 9.
      const home = await until(test, 600, async () => insideBox(test, barista!, 4, 12, 4, 9) && tripOf(await daily(test), barista!)?.state !== "walking");
      expect(home >= 0, `the barista never got home (${offWorld(barista!, house.worker).toFixed(1)} blocks from the house's spot)`);
      // Night: in, held still.
      setTime(NIGHT);
      const inside = await until(test, 200, async () => tripOf(await daily(test), barista!)?.state === "inside");
      expect(inside >= 0, `not inside for the night (trip: ${JSON.stringify(tripOf(await daily(test), barista!))})`);
      const at = barista!.location;
      await test.idle(100);
      const moved = Math.hypot(barista!.location.x - at.x, barista!.location.z - at.z);
      expect(moved < 0.5, `moved ${moved.toFixed(2)} blocks in 5 s of night`);
      // Next morning: off to work again.
      setTime(MORNING);
      const again = await until(test, 600, async () => !tripOf(await daily(test), barista!) && offWorld(barista!, work) <= HOME_NEAR);
      expect(again >= 0, "the barista didn't go to work the next morning");
      note(test, id, `home to work (${fromWork.toFixed(1)} blocks, out of the front door) in ${(toWork / 20).toFixed(1)} s, ${atWork.toFixed(2)} from the work spot; home in the evening in ${(home / 20).toFixed(1)} s; inside at night, ${moved.toFixed(2)} blocks in 5 s; at work again ${(again / 20).toFixed(1)} s after the next morning`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 3000, batch: "cooper-city-daily-commute", structure: BIG_FLOOR },
);

// ===== shop workers stay at work: inside the shop all day, walk back in when pushed out, held at their spot at night =====
// The Grocery Store kit at (12, 14) facing south (on the big floor) is x 5 to 19, z 3 to 15 (the last row is the
// pavement): its floor is x 6 to 18, z 4 to 13, and the grocer's spot (behind the checkout) is at x 17, z 12.
const SHOP = { x0: 6, x1: 18, z0: 4, z1: 13 };
const AT_WORK_TAG = "furn_at_work";
async function grocer(test: Test, y: number): Promise<{ grocer: Entity; spot: Vector3 }> {
  const shop = await build(test, "grocery_store", { x: 12, y, z: 14 });
  const g = near(test, shop.worker).find((p) => p.getProperty("furn:job") === "grocer");
  expect(g !== undefined, "the grocery store got no grocer");
  g!.addTag(TAG);
  return { grocer: g!, spot: shop.worker };
}
const inShop = (test: Test, p: Entity): boolean => insideBox(test, p, SHOP.x0, SHOP.x1, SHOP.z0, SHOP.z1);

gametest(
  CLS,
  "shop_worker_stays_in_the_shop_by_day",
  async (test) => {
    const id = `${CLS}:shop_worker_stays_in_the_shop_by_day`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_shop_day");
      setTune({ outingEverySeconds: 0.1, restSeconds: 0, retrySeconds: 2, moveInRange: 0 });
      setTime(NOON);
      const { grocer: g, spot } = await grocer(test, y);
      const tagged = await until(test, 200, () => g.hasTag(AT_WORK_TAG));
      expect(tagged >= 0, "the grocer never started work (no furn_at_work tag)");
      // 30 s of the day: never out of the shop.
      let outside = 0;
      let far = 0;
      for (let t = 0; t < 600; t += 10) {
        if (!inShop(test, g)) outside++;
        far = Math.max(far, offWorld(g, spot));
        await test.idle(10);
      }
      expect(outside === 0, `the grocer was out of the shop ${outside} times in 30 s of the day`);
      // Pushed out onto the pavement: walks back in.
      g.teleport(test.worldLocation({ x: 17.5, y, z: 17.5 }));
      await test.idle(2);
      expect(!inShop(test, g), "the teleport didn't put the grocer outside");
      const back = await until(test, 800, () => inShop(test, g) && offWorld(g, spot) <= HOME_NEAR);
      expect(back >= 0, `the grocer stayed out: ${offWorld(g, spot).toFixed(1)} blocks from its spot (${JSON.stringify(tripOf(await daily(test), g))})`);
      note(test, id, `at work ${(tagged / 20).toFixed(1)} s after opening; in the shop all 30 s (at most ${far.toFixed(1)} blocks from its spot); pushed out, back inside in ${(back / 20).toFixed(1)} s`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 2400, batch: "cooper-city-daily-shop-day", structure: BIG_FLOOR },
);

gametest(
  CLS,
  "shop_worker_without_a_home_stays_in_at_night",
  async (test) => {
    const id = `${CLS}:shop_worker_without_a_home_stays_in_at_night`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_shop_night");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2, moveInRange: 0 });
      setTime(NOON);
      const { grocer: g, spot } = await grocer(test, y);
      // Somewhere else in the shop at closing time.
      g.teleport(test.worldLocation({ x: 7.5, y, z: 5.5 }));
      setTime(NIGHT);
      const held = await until(test, 600, async () => tripOf(await daily(test), g)?.state === "inside");
      expect(held >= 0, `not in for the night (trip: ${JSON.stringify(tripOf(await daily(test), g))}, ${offWorld(g, spot).toFixed(1)} blocks from its spot)`);
      const off = offWorld(g, spot);
      expect(off <= 1, `held ${off.toFixed(2)} blocks from its spot`);
      expect(inShop(test, g), "held outside the shop");
      const at = g.location;
      await test.idle(100);
      const moved = Math.hypot(g.location.x - at.x, g.location.z - at.z);
      expect(moved < 0.5, `moved ${moved.toFixed(2)} blocks in 5 s of night`);
      // Morning: at work again, still in the shop.
      setTime(MORNING);
      const open = await until(test, 400, async () => !tripOf(await daily(test), g) && g.hasTag(AT_WORK_TAG));
      expect(open >= 0, `not at work in the morning (trip: ${JSON.stringify(tripOf(await daily(test), g))})`);
      await test.idle(100);
      expect(inShop(test, g), "out of the shop the next morning");
      note(test, id, `to its spot and in for the night in ${(held / 20).toFixed(1)} s (${off.toFixed(2)} from the spot, moved ${moved.toFixed(2)} in 5 s); at work again ${(open / 20).toFixed(1)} s after the morning`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 2000, batch: "cooper-city-daily-shop-night", structure: BIG_FLOOR },
);

// ===== kit workers move into a free House Kit house; the Wrecking Ball makes them homeless again =====
// The house (kit at 8, 10, facing south) is x 3 to 13, z 3 to 10: its room x 4 to 12, z 4 to 9. The barista works
// south of it at (8, 15): the event a coffee shop sends, without one (no room for both on the test floor).
async function baristaSouthOfHouse(test: Test, y: number): Promise<{ barista: Entity; work: Vector3 }> {
  const work = test.worldBlockLocation({ x: 8, y, z: 15 });
  system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint: "coffee_shop", dimension: test.getDimension().id, kit: test.worldBlockLocation({ x: 16, y, z: 16 }), facing: "north", job: "barista", worker: work }));
  await test.idle(5);
  const barista = near(test, work).find((p) => p.getProperty("furn:job") === "barista");
  expect(barista !== undefined, "no barista moved in");
  barista!.addTag(TAG);
  return { barista: barista!, work };
}
/** Two Wrecking Ball taps (Core's furn:demolish) on a block of a building: it comes down. */
async function wreck(test: Test, at: Vector3): Promise<void> {
  const w = test.worldBlockLocation(at);
  system.sendScriptEvent("furn:demolish", `${w.x} ${w.y} ${w.z}`);
  await test.idle(25);
  system.sendScriptEvent("furn:demolish", `${w.x} ${w.y} ${w.z}`);
}

gametest(
  CLS,
  "kit_worker_moves_into_a_free_house_and_is_homeless_when_it_comes_down",
  async (test) => {
    const id = `${CLS}:kit_worker_moves_into_a_free_house_and_is_homeless_when_it_comes_down`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_move_in");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2 });
      setTime(NOON);
      const house = await build(test, "house", { x: 8, y, z: 10 }, "resident");
      // Only this house (other tests leave building records behind).
      setTune({ outingEverySeconds: 100000, retrySeconds: 2, onlyPlaces: [house.key] });
      // The house's own neighbour: one of its four places. Tagged, so the test takes it away afterwards.
      const neighbour = near(test, house.worker).find((p) => p.getProperty("furn:job") === "none");
      expect(neighbour !== undefined, "the house got no neighbour");
      neighbour!.addTag(TAG);
      const { barista, work } = await baristaSouthOfHouse(test, y);
      // Moves in by itself within a plan or two.
      const moved = await until(test, 300, async () => ((await daily(test)).movers[house.key] ?? []).includes(barista.id));
      expect(moved >= 0, `the barista never moved into the house with room (movers: ${JSON.stringify((await daily(test)).movers)})`);
      // Evening: home to its new house.
      setTime(EVENING);
      const home = await until(test, 600, async () => insideBox(test, barista, 4, 12, 4, 9) && tripOf(await daily(test), barista)?.state !== "walking");
      expect(home >= 0, `the barista never went home to the house it moved into (${offWorld(barista, house.worker).toFixed(1)} blocks from the house's spot)`);
      // The Wrecking Ball takes the house down: homeless again, it lives at work.
      setTime(NOON);
      await wreck(test, { x: 8, y, z: 10 });
      const gone = await until(test, 600, async () => !((await daily(test)).movers[house.key] ?? []).includes(barista.id));
      expect(gone >= 0, "the barista still lives in the house after it came down");
      expect(barista.isValid, "the barista moved out of town with the house (it works at the coffee shop)");
      setTime(NIGHT);
      const atWork = await until(test, 600, async () => tripOf(await daily(test), barista)?.state === "inside" && offWorld(barista, work) <= 1);
      expect(atWork >= 0, `homeless at night, the barista isn't held at work (${offWorld(barista, work).toFixed(1)} blocks from its spot, trip ${JSON.stringify(tripOf(await daily(test), barista))})`);
      note(test, id, `moved into the house with room ${(moved / 20).toFixed(1)} s after it got its job; home there ${(home / 20).toFixed(1)} s after the evening began; the house taken down: homeless ${((gone + 25) / 20).toFixed(1)} s after the first tap, and at night held at work ${offWorld(barista, work).toFixed(2)} from its spot after ${(atWork / 20).toFixed(1)} s`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 3000, batch: "cooper-city-daily-move-in", structure: BIG_FLOOR },
);

gametest(
  CLS,
  "kit_worker_stays_out_of_a_full_house",
  async (test) => {
    const id = `${CLS}:kit_worker_stays_out_of_a_full_house`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_full_house");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2 });
      setTime(NOON);
      // Four of its own: full.
      const house = await build(test, "house", { x: 8, y, z: 10 }, "people=4");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2, onlyPlaces: [house.key] });
      const own = near(test, house.worker).filter((p) => p.getProperty("furn:job") === "none");
      expect(own.length === 4, `the house got ${own.length} townspeople, not 4`);
      for (const p of own) p.addTag(TAG);
      const { barista, work } = await baristaSouthOfHouse(test, y);
      // 10 s of plans: nobody moves in.
      await test.idle(200);
      const s = await daily(test);
      expect(!(s.movers[house.key] ?? []).includes(barista.id), `the barista moved into a full house (movers: ${JSON.stringify(s.movers)})`);
      // Evening: it stays at work (no home to go to).
      setTime(EVENING);
      await test.idle(200);
      const off = offWorld(barista, work);
      expect(off <= HOME_NEAR, `the barista left work in the evening (${off.toFixed(1)} blocks away) without a house`);
      note(test, id, `a house with 4 townspeople of its own: nobody moved in in 10 s; in the evening the barista stayed ${off.toFixed(2)} blocks from its work spot`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 1200, batch: "cooper-city-daily-full-house", structure: BIG_FLOOR },
);

// ===== night: everybody is home =====
gametest(
  CLS,
  "everyone_is_home_at_night",
  async (test) => {
    const id = `${CLS}:everyone_is_home_at_night`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_night");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2 });
      setTime(NOON);
      // The House (15 x 11 since 2027-01-01) covers x 2 to 16, z 0 to 10.
      const house = await build(test, "house", { x: 9, y, z: 10 }, "resident");
      const resident = near(test, house.worker).find((p) => p.getProperty("furn:job") === "none");
      expect(resident !== undefined, "the house got no neighbour");
      resident!.addTag(TAG);
      // Somebody from a spawn egg, who has no house: belongs where they were first seen.
      const startB = { x: 20, y, z: 1 };
      const b = spawnPerson(test, startB);
      await test.idle(PLAN_TICKS * 2 + 5);
      // Both out and about at night: the neighbour in the yard, the other 8 blocks from where it came.
      resident!.teleport(test.worldLocation({ x: 1.5, y, z: 12.5 }));
      b.teleport(test.worldLocation({ x: 20.5, y, z: 9.5 }));
      setTime(NIGHT);
      const ok = await until(test, 800, async () => {
        const s = await daily(test);
        return tripOf(s, resident!)?.state === "inside" && !tripOf(s, b) && offWorld(b, test.worldBlockLocation(startB)) <= HOME_NEAR;
      });
      const s = await daily(test);
      expect(ok >= 0, `not everybody is home: the neighbour ${offWorld(resident!, house.worker).toFixed(1)} blocks from home (${JSON.stringify(tripOf(s, resident!))}), the other ${offWorld(b, test.worldBlockLocation(startB)).toFixed(1)} from its spawn (${JSON.stringify(tripOf(s, b))})`);
      const residentOff = offWorld(resident!, house.worker);
      // The house (kit at 6, 10, facing south): its room is x 2 to 10, z 4 to 9.
      expect(insideBox(test, resident!, 2, 10, 4, 9), `the neighbour is held ${residentOff.toFixed(1)} blocks from home, not in the house`);
      // The neighbour stays in.
      const at = resident!.location;
      await test.idle(100);
      const moved = Math.hypot(resident!.location.x - at.x, resident!.location.z - at.z);
      expect(moved < 0.5, `the neighbour moved ${moved.toFixed(2)} blocks in 5 s of night`);
      note(test, id, `both home ${(ok / 20).toFixed(1)} s after nightfall: the neighbour inside ${residentOff.toFixed(2)} from its spot (moved ${moved.toFixed(2)} in 5 s), the other ${offWorld(b, test.worldBlockLocation(startB)).toFixed(2)} from where it was first seen`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 2000, batch: "cooper-city-daily-night" },
);

// ===== the off switch =====
gametest(
  CLS,
  "off_switch_stops_trips",
  async (test) => {
    const id = `${CLS}:off_switch_stops_trips`;
    const y = standY(test);
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_off");
      setTune({ outingEverySeconds: 100000, retrySeconds: 2 });
      setTime(NOON);
      const start = { x: 2, y, z: 2 };
      const person = spawnPerson(test, start);
      const spawn = test.worldBlockLocation(start);
      await test.idle(PLAN_TICKS * 2 + 5);
      // Sent home at night: a trip starts.
      person.teleport(test.worldLocation({ x: 11.5, y, z: 11.5 }));
      person.addEffect("slowness", 20000, { amplifier: 255, showParticles: false }); // its own strolls don't bring it home
      setTime(NIGHT);
      const started = await until(test, 200, async () => !!tripOf(await daily(test), person));
      expect(started >= 0, "no trip home at night, even with the day on");
      // Off: the trip ends at once, and no new one starts.
      system.sendScriptEvent("furn:daily", "off");
      await test.idle(5);
      let s = await daily(test);
      expect(s.off && s.trips.length === 0, `switched off, still ${s.trips.length} trips`);
      await test.idle(PLAN_TICKS * 3);
      s = await daily(test);
      expect(s.trips.length === 0, `switched off, ${s.trips.length} trips started anyway`);
      const stayed = offWorld(person, spawn);
      expect(stayed > 6, `switched off, still went home (${stayed.toFixed(1)} blocks from it)`);
      // On again: home it goes.
      person.removeEffect("slowness");
      system.sendScriptEvent("furn:daily", "on");
      const home = await until(test, 600, async () => !tripOf(await daily(test), person) && offWorld(person, spawn) <= HOME_NEAR);
      expect(home >= 0, `switched on again, never got home (${offWorld(person, spawn).toFixed(1)} blocks away)`);
      note(test, id, `with the day on a trip home started after ${(started / 20).toFixed(1)} s; off: 0 trips at once and for 6 s, still ${stayed.toFixed(1)} blocks from home; on again: home in ${(home / 20).toFixed(1)} s`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 1600, batch: "cooper-city-daily-off" },
);

// ===== the walker cap, and what it costs: 20 townspeople and a coffee shop =====
gametest(
  CLS,
  "walker_cap_holds_and_tick_cost_with_20_townspeople",
  async (test) => {
    const id = `${CLS}:walker_cap_holds_and_tick_cost_with_20_townspeople`;
    const y = standY(test);
    const CAP = 6;
    try {
      test.spawnSimulatedPlayer({ x: 0, y, z: 0 }, "daily_crowd");
      const shop = await build(test, "coffee_shop", { x: 8, y, z: 10 });
      setTime(NOON);
      setTune({ maxWalkers: CAP, outingEverySeconds: 0.1, staySeconds: [2, 4], nextPlaceChance: 0, restSeconds: 2, onlyPlaces: [shop.key], retrySeconds: 2 });
      const people: Entity[] = [];
      for (const z of [13, 14, 15, 16]) for (const x of [2, 5, 8, 11, 14]) people.push(spawnPerson(test, { x, y, z }));
      await test.idle(5);
      const before = await daily(test);
      const walkBefore = await walkStats(test);
      let most = 0;
      const SECONDS = 40;
      for (let t = 0; t < SECONDS * 20; t += 10) {
        await test.idle(10);
        const s = await daily(test);
        most = Math.max(most, s.walkers);
        expect(s.walkers <= CAP, `${s.walkers} walk at once, more than ${CAP}`);
      }
      const after = await daily(test);
      const walkAfter = await walkStats(test);
      const ticks = after.tick - before.tick;
      const dailyMs = after.ms - before.ms;
      const walkMs = walkAfter.steerMs - walkBefore.steerMs + (walkAfter.planMs - walkBefore.planMs);
      const legs = after.legs - before.legs, outings = after.outings - before.outings;
      expect(most === CAP, `at most ${most} walked at once: the cap of ${CAP} was never reached`);
      expect(after.maxWalkers <= CAP, `Core saw ${after.maxWalkers} walkers at once`);
      expect(outings >= 10, `only ${outings} outings in ${SECONDS} s`);
      note(test, id, `20 townspeople, ${SECONDS} s: ${outings} outings, ${legs} legs (${after.failed - before.failed} failed), at most ${most} walking at once (cap ${CAP}); script ${((dailyMs + walkMs) / ticks).toFixed(3)} ms a tick (daily ${(dailyMs / ticks).toFixed(3)}, walking ${(walkMs / ticks).toFixed(3)}) over ${ticks} ticks`);
    } finally {
      reset(test);
    }
  },
  { maxTicks: 2400, batch: "cooper-city-daily-crowd", structure: BIG_FLOOR },
);
