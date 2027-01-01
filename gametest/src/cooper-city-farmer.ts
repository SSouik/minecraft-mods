// Cooper City Life: the farmers (Core's src/farmer.ts). The farmer a Farm build kit brings picks ripe crops, plants
// bare farmland and takes a full basket to the grocery store's delivery crate.
// The tests lay out only the field cells they need on the big floor, where a Farm kit facing south would put them
// (own arithmetic: column -> x, row -> z, not Core's maths), and report the farm the way a finished kit does
// (furn:kit_built), so the farmer's workplace is the real Farm blueprint. Core's dynamic properties (the basket)
// can't be read from this pack: `/scriptevent furn:farmer_work <id>` makes a farmer do its next thing now and Core
// answers with furn:farmer_report (what it did, the basket); furn:farmer_basket fills the basket.
// The farmers walk (Core's walking.ts): round fences and water, through the fence gate, home again when the work is
// done. No players in these tests (with nobody watching, a walker without a way is put there: the trail() of a test
// shows such a jump), and their own batches.
// Every test farmer gets Core's furn_farmer_paused tag, so it only takes the turns a test asks for.
import { BlockPermutation, ItemStack, system, type Container, type Entity, type Vector3 } from "@minecraft/server";
import type { Test } from "@minecraft/server-gametest";
import { BLUEPRINTS } from "./blueprints.js";
import { BIG_FLOOR, BIG_FLOOR_SIDE, expect, gametest, note } from "./harness.js";

const CLS = "cooper-city-life";
const PERSON = "furn:townsperson";
/** Core's PAUSED_TAG: the farmer takes no turns of its own, only the ones a test asks for. */
const PAUSED = "furn_farmer_paused";
/** Tests with a store run together; the test without one runs apart, after their crates are gone. */
const BATCH = "cooper-city-farmers";
const BATCH_NO_STORE = "cooper-city-farmers-no-store";
/** Core's tunable (farmer.ts): the basket is taken to the store with this many items in it. */
const BASKET_FULL = 16;
/** The floor (stone) is at relative y = 1: farmland replaces it, crops and people stand at y = 2. */
const FLOOR_Y = 1;
const FARM = BLUEPRINTS.farm;
const STORE = BLUEPRINTS.grocery_store;
/** A Farm kit facing south at the front of the big floor (24 x 24): blueprint column = x, row = z. */
const FARM_KIT: Vector3 = { x: FARM.kit[0], y: FLOOR_Y + 1, z: FARM.kit[1] };
const cropAt = (col: number, row: number): Vector3 => ({ x: col, y: FLOOR_Y + 1, z: row });
const soilAt = (col: number, row: number): Vector3 => ({ x: col, y: FLOOR_Y, z: row });
/** A Grocery Store kit facing south in the farm's yard: only its crate is built, on the yard row in front of the
 *  fields (blueprint cell [16, 11]), with the grocer on the path behind it ([15, 10]). */
const STORE_KIT: Vector3 = { x: 10, y: FLOOR_Y + 1, z: 12 };
const storeCell = (cell: [number, number, number]): Vector3 => ({ x: STORE_KIT.x + cell[0] - STORE.kit[0], y: STORE_KIT.y + cell[2] - STORE.kit[2], z: STORE_KIT.z + cell[1] - STORE.kit[1] });

interface Report {
  id: string;
  did: string;
  basket: Record<string, number>;
  at?: Vector3;
  delivered?: Record<string, number>;
  thanked?: string;
}
const reports = new Map<string, Report[]>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:farmer_report") return;
    const r = JSON.parse(e.message) as Report;
    reports.set(r.id, [...(reports.get(r.id) ?? []), r]);
  },
  { namespaces: ["furn"] },
);

const show = (basket: Record<string, number> | undefined): string =>
  Object.entries(basket ?? {}).map(([item, n]) => `${n} ${item.replace("minecraft:", "")}`).sort().join(", ") || "nothing";
const count = (basket: Record<string, number>): number => Object.values(basket).reduce((sum, n) => sum + n, 0);

function field(test: Test, col: number, row: number, crop?: string, growth = 0): void {
  test.setBlockPermutation(BlockPermutation.resolve("minecraft:farmland", { moisturized_amount: 7 }), soilAt(col, row));
  if (crop) test.setBlockPermutation(BlockPermutation.resolve(crop, { growth } as never), cropAt(col, row));
}
/** "wheat 7", "air", ...: what stands at a place. */
function plantAt(test: Test, at: Vector3): string {
  const b = test.getBlock(at);
  const growth = b.permutation.getState("growth" as never) as number | undefined;
  return `${b.typeId.replace("minecraft:", "")}${growth === undefined ? "" : ` ${growth}`}`;
}
const soilOf = (test: Test, col: number, row: number): string => test.getBlock(soilAt(col, row)).typeId.replace("minecraft:", "");

/** Somebody a finished building brought, on the worker's block; kept from wandering (a farmer still moves: Core's script walks it). */
async function worker(test: Test, blueprint: string, job: string, kit: Vector3, spot: Vector3): Promise<Entity> {
  const message = { blueprint, dimension: test.getDimension().id, kit: test.worldBlockLocation(kit), facing: "south", job, worker: test.worldBlockLocation(spot) };
  system.sendScriptEvent("furn:kit_built", JSON.stringify(message));
  await test.idle(5);
  const w = test.worldBlockLocation(spot);
  const who = test.getDimension().getEntities({ type: PERSON, location: { x: w.x + 0.5, y: w.y, z: w.z + 0.5 }, maxDistance: 2, closest: 1 })[0];
  expect(who !== undefined && who.getProperty("furn:job") === job, `the finished ${blueprint} brought no ${job}`);
  who!.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  // Its turns only when the test says so (Core's PAUSED_TAG): a turn of its own between the test's would plant or pick one more.
  who!.addTag(PAUSED);
  return who!;
}
const farmerOf = (test: Test): Promise<Entity> => worker(test, "farm", "farmer", FARM_KIT, { x: FARM.worker.spot[0], y: FLOOR_Y + 1, z: FARM.worker.spot[1] });

/** The farmer does its next thing now; returns Core's report of it. */
async function step(test: Test, farmer: Entity, event = "furn:farmer_work", extra = ""): Promise<Report> {
  const seen = reports.get(farmer.id)?.length ?? 0;
  system.sendScriptEvent(event, `${farmer.id}${extra}`);
  for (let ticks = 0; ticks < 400; ticks += 2) {
    await test.idle(2);
    const list = reports.get(farmer.id) ?? [];
    if (list.length > seen) return list[list.length - 1]!;
  }
  throw new Error(`Core never answered ${event}`);
}
const fillBasket = (test: Test, farmer: Entity, basket: Record<string, number>): Promise<Report> => step(test, farmer, "furn:farmer_basket", ` ${JSON.stringify(basket)}`);
/** Works until there is nothing left to do (at most `max` things); returns what it did. */
async function workUntilIdle(test: Test, farmer: Entity, max: number): Promise<Report[]> {
  const done: Report[] = [];
  for (let i = 0; i < max; i++) {
    const r = await step(test, farmer);
    done.push(r);
    if (r.did !== "harvest" && r.did !== "plant") break;
  }
  return done;
}

/** The delivery crate of the store (a barrel), and the grocer behind the counter. */
async function store(test: Test): Promise<{ crate: Container; grocer: Entity }> {
  expect(STORE.crate !== undefined, "the Grocery Store blueprint has no delivery crate");
  test.setBlockPermutation(BlockPermutation.resolve("minecraft:barrel", { facing_direction: 1 }), storeCell(STORE.crate!.at));
  const grocer = await worker(test, "grocery_store", "grocer", STORE_KIT, storeCell(STORE.worker.spot));
  return { crate: test.getBlock(storeCell(STORE.crate!.at)).getComponent("minecraft:inventory")!.container!, grocer };
}
function contents(crate: Container): Record<string, number> {
  const all: Record<string, number> = {};
  for (let slot = 0; slot < crate.size; slot++) {
    const item = crate.getItem(slot);
    if (item) all[item.typeId] = (all[item.typeId] ?? 0) + item.amount;
  }
  return all;
}

/** Puts the floor back and sends the test's people away, so nothing is left for the tests after it. */
function tidy(test: Test, people: (Entity | undefined)[], height = 1): void {
  for (const p of people) if (p?.isValid) p.remove();
  for (let x = 0; x < BIG_FLOOR_SIDE; x++)
    for (let z = 0; z < BIG_FLOOR_SIDE; z++) {
      for (let y = FLOOR_Y + height; y > FLOOR_Y; y--) if (test.getBlock({ x, y, z }).typeId !== "minecraft:air") test.setBlockType("minecraft:air", { x, y, z });
      if (test.getBlock({ x, y: FLOOR_Y, z }).typeId !== "minecraft:stone") test.setBlockType("minecraft:stone", { x, y: FLOOR_Y, z });
    }
}
const OPTIONS = { maxTicks: 1500, batch: BATCH, structure: BIG_FLOOR };

/** Where somebody went, looked at every tick until stop(). */
interface Trail {
  /** The floor cells ("x,z", the test's own coordinates) its feet were in. */
  cells: Set<string>;
  /** Ticks with its feet in a column with a fence or wall, and ticks in water. */
  onFence: number;
  inWater: number;
  /** Blocks walked (flat), and the biggest move in one tick (walking is 0.1; a teleport shows as a jump). */
  walked: number;
  jump: number;
  /** Ticks the gate (if one is watched) was open. */
  gateOpen: number;
  stop(): void;
}
function trail(test: Test, who: Entity, gate?: Vector3): Trail {
  let last = who.location;
  const level = test.worldBlockLocation({ x: 0, y: FLOOR_Y + 1, z: 0 }).y;
  const t: Trail = { cells: new Set(), onFence: 0, inWater: 0, walked: 0, jump: 0, gateOpen: 0, stop: () => system.clearRun(run) };
  const run = system.runInterval(() => {
    try {
      if (!who.isValid) return;
      const at = who.location;
      const rel = test.relativeLocation(at);
      t.cells.add(`${Math.floor(rel.x)},${Math.floor(rel.z)}`);
      if (/fence$|_wall$/.test(who.dimension.getBlock({ x: at.x, y: level, z: at.z })?.typeId ?? "")) t.onFence++;
      if (who.dimension.getBlock({ x: at.x, y: at.y + 0.2, z: at.z })?.isLiquid || who.isInWater) t.inWater++;
      const moved = Math.hypot(at.x - last.x, at.z - last.z);
      t.walked += moved;
      t.jump = Math.max(t.jump, moved);
      last = at;
      if (gate && test.getBlock(gate).permutation.getState("open_bit" as never) === (true as never)) t.gateOpen++;
    } catch {
      // the test is over
    }
  }, 1);
  return t;
}

gametest(
  CLS,
  "farmer_picks_ripe_crops_and_replants",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // One ripe crop in each of the four fields, and wheat that is only half grown.
      const ripe: [number, number, string, string, number, number][] = [
        [1, 12, "minecraft:wheat", "minecraft:wheat", 1, 1],
        [6, 13, "minecraft:carrots", "minecraft:carrot", 2, 3],
        [13, 16, "minecraft:potatoes", "minecraft:potato", 2, 3],
        [21, 12, "minecraft:beetroot", "minecraft:beetroot", 1, 1],
      ];
      for (const [col, row, crop] of ripe) field(test, col, row, crop, 7);
      field(test, 2, 12, "minecraft:wheat", 3);
      farmer = await farmerOf(test);
      const done = await workUntilIdle(test, farmer, 8);
      const picked = done.filter((r) => r.did === "harvest").length;
      const basket = done[done.length - 1]!.basket;
      const now = ripe.map(([col, row]) => plantAt(test, cropAt(col, row)));
      const soil = [...ripe.map(([col, row]) => soilOf(test, col, row)), soilOf(test, 2, 12)];
      const young = plantAt(test, cropAt(2, 12));
      note(test, `${CLS}:farmer_picks_ripe_crops_and_replants`, `4 ripe crops and a half-grown wheat: the farmer did ${done.map((r) => r.did).join(", ")}; the crops are now ${now.join(", ")}, the young wheat ${young}; basket: ${show(basket)}; soil: ${[...new Set(soil)].join(", ")}`);
      expect(picked === 4, `the farmer picked ${picked} of the 4 ripe crops (it did: ${done.map((r) => r.did).join(", ")})`);
      ripe.forEach(([, , crop, item, min, max], i) => {
        const [id, growth] = now[i]!.split(" ");
        // Replanted as a seedling (it may have grown a step since).
        expect(`minecraft:${id}` === crop && Number(growth) <= 1, `the picked ${crop} is now ${now[i]}, not a seedling of it`);
        expect((basket[item] ?? 0) >= min && (basket[item] ?? 0) <= max, `the basket has ${basket[item] ?? 0} ${item}, not ${min} to ${max}`);
      });
      expect(Object.keys(basket).length === 4, `the basket holds something else: ${show(basket)}`);
      expect(young === "wheat 3" || young === "wheat 4", `the half-grown wheat is now ${young}`);
      expect(soil.every((s) => s === "farmland"), `the soil under the crops is now ${soil.join(", ")}`);
      expect(done[done.length - 1]!.did === "idle", `with nothing ripe left the farmer did: ${done[done.length - 1]!.did}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_plants_bare_farmland",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // Bare farmland in each field; a field cell that is dirt now; one with something a player put there.
      const bare: [number, number, string][] = [
        [1, 14, "wheat"],
        [7, 15, "carrots"],
        [13, 12, "potatoes"],
        [18, 13, "beetroot"],
      ];
      for (const [col, row] of bare) field(test, col, row);
      test.setBlockType("minecraft:dirt", soilAt(2, 14));
      field(test, 3, 14);
      test.setBlockType("minecraft:oak_planks", cropAt(3, 14));
      farmer = await farmerOf(test);
      const done = await workUntilIdle(test, farmer, 8);
      const now = bare.map(([col, row]) => plantAt(test, cropAt(col, row)));
      const onDirt = plantAt(test, cropAt(2, 14)), dirt = soilOf(test, 2, 14), planks = plantAt(test, cropAt(3, 14));
      const basket = done[done.length - 1]!.basket;
      note(test, `${CLS}:farmer_plants_bare_farmland`, `4 bare field cells: the farmer did ${done.map((r) => r.did).join(", ")}; they now hold ${now.join(", ")}; the cell that is dirt holds ${onDirt} on ${dirt}, the cell with planks ${planks}; basket: ${show(basket)}`);
      bare.forEach(([, , crop], i) => {
        const [id, growth] = now[i]!.split(" ");
        expect(id === crop && Number(growth) <= 1, `the bare ${crop} cell now holds ${now[i]}`);
      });
      expect(done.filter((r) => r.did === "plant").length === 4 && done[done.length - 1]!.did === "idle", `the farmer did: ${done.map((r) => r.did).join(", ")}`);
      expect(onDirt === "air" && dirt === "dirt", `the field cell that turned to dirt now holds ${onDirt} on ${dirt}`);
      expect(planks === "oak_planks", `the planks on a field cell are now ${planks}`);
      expect(count(basket) === 0, `planting put something in the basket: ${show(basket)}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_leaves_everything_outside_the_fields_alone",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // Ripe wheat on farmland in front of the gate (outside the farm), on the farm's path, in its yard and beside
      // the outer field; bare farmland outside as well. One ripe wheat in a field, to see the farmer at work.
      const outside: [number, number][] = [[3, 22], [11, 23], [11, 15], [2, 11], [0, 12], [22, 16]];
      for (const [col, row] of outside) field(test, col, row, "minecraft:wheat", 7);
      field(test, 5, 22);
      field(test, 3, 16, "minecraft:wheat", 7);
      farmer = await farmerOf(test);
      const done = await workUntilIdle(test, farmer, 10);
      const now = outside.map(([col, row]) => plantAt(test, cropAt(col, row)));
      const bare = plantAt(test, cropAt(5, 22)), inField = plantAt(test, cropAt(3, 16));
      note(test, `${CLS}:farmer_leaves_everything_outside_the_fields_alone`, `ripe wheat on 6 cells that are no field cells (2 in front of the gate, the path, the yard, 2 beside the fields) and 1 in a field: the farmer did ${done.map((r) => r.did).join(", ")}; outside: ${[...new Set(now)].join(", ")}, bare farmland outside: ${bare}; the field's wheat: ${inField}; basket: ${show(done[done.length - 1]!.basket)}`);
      expect(inField === "wheat 0" || inField === "wheat 1", `the ripe wheat in the field is ${inField}: the farmer isn't working, so the test proves nothing`);
      expect(now.every((p) => p === "wheat 7"), `wheat outside the fields was touched: ${now.join(", ")}`);
      expect(bare === "air", `bare farmland outside the farm now holds ${bare}`);
      expect(count(done[done.length - 1]!.basket) === 1, `the basket holds ${show(done[done.length - 1]!.basket)}, not the field's 1 wheat`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_delivers_a_full_basket_to_the_store",
  async (test) => {
    let farmer: Entity | undefined, grocer: Entity | undefined;
    try {
      field(test, 1, 12, "minecraft:wheat", 2);
      const shop = await store(test);
      grocer = shop.grocer;
      farmer = await farmerOf(test);
      const home = { ...farmer.location };
      // Not full yet: it stays in the basket.
      const few = { "minecraft:carrot": BASKET_FULL - 1 };
      await fillBasket(test, farmer, few);
      const early = await step(test, farmer);
      const before = contents(shop.crate);
      const full = { "minecraft:carrot": 12, "minecraft:wheat": 5, "minecraft:beetroot": 2 };
      const filled = await fillBasket(test, farmer, full);
      const trip = await step(test, farmer);
      const after = contents(shop.crate);
      const back = Math.hypot(farmer.location.x - home.x, farmer.location.z - home.z);
      note(test, `${CLS}:farmer_delivers_a_full_basket_to_the_store`, `${BASKET_FULL - 1} items in the basket: the farmer did "${early.did}", crate: ${show(before)}; with ${show(filled.basket)}: "${trip.did}", crate: ${show(after)}, basket: ${show(trip.basket)}, thanked by ${trip.thanked === grocer.nameTag ? "the grocer" : String(trip.thanked)}; then ${back.toFixed(1)} blocks from where it started`);
      expect(early.did === "idle" && count(before) === 0 && count(early.basket) === BASKET_FULL - 1, `with ${BASKET_FULL - 1} items the farmer did "${early.did}", crate: ${show(before)}, basket: ${show(early.basket)}`);
      expect(show(filled.basket) === show(full), `the basket was filled with ${show(filled.basket)}`);
      expect(trip.did === "deliver", `with a full basket the farmer did "${trip.did}"`);
      expect(show(after) === show(full), `the crate holds ${show(after)}, not ${show(full)}`);
      expect(show(trip.delivered) === show(full) && count(trip.basket) === 0, `delivered ${show(trip.delivered)}, basket afterwards: ${show(trip.basket)}`);
      expect(trip.thanked === grocer.nameTag && grocer.nameTag !== "", `thanked by "${String(trip.thanked)}", the grocer is "${grocer.nameTag}"`);
      expect(back <= 3, `after the delivery the farmer is ${back.toFixed(1)} blocks from its work spot`);
    } finally {
      tidy(test, [farmer, grocer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_keeps_what_the_crate_cannot_hold",
  async (test) => {
    let farmer: Entity | undefined, grocer: Entity | undefined;
    try {
      field(test, 1, 12, "minecraft:wheat", 2);
      const shop = await store(test);
      grocer = shop.grocer;
      // The crate is full but for room for 4 carrots.
      for (let slot = 0; slot < shop.crate.size - 1; slot++) shop.crate.setItem(slot, new ItemStack("minecraft:cobblestone", 64));
      shop.crate.setItem(shop.crate.size - 1, new ItemStack("minecraft:carrot", 60));
      farmer = await farmerOf(test);
      await fillBasket(test, farmer, { "minecraft:carrot": 12, "minecraft:wheat": 5 });
      const trip = await step(test, farmer);
      const carrots = contents(shop.crate)["minecraft:carrot"] ?? 0;
      // Now nothing fits at all.
      await fillBasket(test, farmer, { "minecraft:carrot": 8, "minecraft:wheat": 9 });
      const again = await step(test, farmer);
      const end = contents(shop.crate);
      note(test, `${CLS}:farmer_keeps_what_the_crate_cannot_hold`, `a crate with room for 4 carrots and a basket of 12 carrots, 5 wheat: "${trip.did}" of ${show(trip.delivered)}, basket then ${show(trip.basket)}, ${carrots} carrots in the crate; the crate full: "${again.did}", basket ${show(again.basket)}, crate ${show(end)}`);
      expect(trip.did === "deliver" && show(trip.delivered) === "4 carrot", `the farmer did "${trip.did}" and delivered ${show(trip.delivered)}`);
      expect(show(trip.basket) === "5 wheat, 8 carrot" && carrots === 64, `basket ${show(trip.basket)}, ${carrots} carrots in the crate`);
      expect(again.did === "crate_full" && show(again.basket) === "8 carrot, 9 wheat", `with a full crate the farmer did "${again.did}", basket ${show(again.basket)}`);
      expect((end["minecraft:carrot"] ?? 0) === 64 && (end["minecraft:wheat"] ?? 0) === 0, `the full crate now holds ${show(end)}`);
    } finally {
      tidy(test, [farmer, grocer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_keeps_a_full_basket_without_a_store",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // No grocery store anywhere near. Ripe wheat and a bare cell: with a full basket nothing is picked, bare soil is still planted.
      field(test, 1, 12, "minecraft:wheat", 7);
      field(test, 6, 12);
      farmer = await farmerOf(test);
      const full = { "minecraft:carrot": BASKET_FULL };
      await fillBasket(test, farmer, full);
      const first = await step(test, farmer);
      const second = await step(test, farmer);
      const wheat = plantAt(test, cropAt(1, 12)), sown = plantAt(test, cropAt(6, 12));
      note(test, `${CLS}:farmer_keeps_a_full_basket_without_a_store`, `a full basket (${show(full)}) and no grocery store: the farmer did "${first.did}", then "${second.did}"; basket: ${show(second.basket)}; the ripe wheat: ${wheat}; the bare cell: ${sown}`);
      expect(first.did === "no_store" && second.did === "no_store", `without a store the farmer did "${first.did}", then "${second.did}"`);
      expect(show(first.basket) === show(full) && show(second.basket) === show(full), `the basket is now ${show(second.basket)}`);
      expect(wheat === "wheat 7", `with a full basket the ripe wheat was picked: ${wheat}`);
      expect(sown === "carrots 0" || sown === "carrots 1", `the bare cell holds ${sown}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  { ...OPTIONS, batch: BATCH_NO_STORE },
);

gametest(
  CLS,
  "farmer_walks_round_the_fence_and_through_the_gate",
  async (test) => {
    let farmer: Entity | undefined;
    let there: Trail | undefined, back: Trail | undefined;
    try {
      // The Farm's wheat field with a fence all round it and one gate, in the south fence. The farmer appears on its
      // work spot east of the fence; the one ripe wheat is at the north end of the field, 7 blocks away, the fence between.
      const y = FLOOR_Y + 1;
      const GATE: Vector3 = { x: 2, y, z: 14 };
      for (let x = 0; x <= 4; x++) for (let z = 8; z <= 14; z++) if (x === 0 || x === 4 || z === 8 || z === 14) test.setBlockType("minecraft:oak_fence", { x, y, z });
      test.setBlockPermutation(BlockPermutation.resolve("minecraft:fence_gate", { "minecraft:cardinal_direction": "south" }), GATE);
      field(test, 1, 12, "minecraft:wheat", 7);
      const gateIsOpen = (): boolean => test.getBlock(GATE).permutation.getState("open_bit" as never) === (true as never);
      const inField = (at: Vector3): boolean => {
        const rel = test.relativeLocation(at);
        return rel.x > 1 && rel.x < 4 && rel.z > 9 && rel.z < 14;
      };
      farmer = await farmerOf(test);
      const home = { ...farmer.location };
      const openBefore = gateIsOpen();
      // The way there.
      there = trail(test, farmer, GATE);
      const started = system.currentTick;
      const picked = await step(test, farmer);
      const took = system.currentTick - started;
      await test.idle(10);
      there.stop();
      const wheat = plantAt(test, cropAt(1, 12));
      const inside = inField(farmer.location), openThen = gateIsOpen();
      // Nothing more to do: the farmer walks home, out through the gate.
      back = trail(test, farmer, GATE);
      const next = await step(test, farmer);
      await test.idle(10);
      back.stop();
      const fromHome = Math.hypot(farmer.location.x - home.x, farmer.location.z - home.z), openAfter = gateIsOpen();
      const gateCell = `${GATE.x},${GATE.z}`;
      note(test, `${CLS}:farmer_walks_round_the_fence_and_through_the_gate`, `ripe wheat 7 blocks away behind a fence with one gate: the farmer did "${picked.did}" after ${(took / 20).toFixed(1)} s and ${there.walked.toFixed(1)} blocks (biggest move in a tick ${there.jump.toFixed(2)}), through the gate: ${there.cells.has(gateCell)}, ticks on a fence: ${there.onFence}, gate open for ${there.gateOpen} ticks and open afterwards: ${openThen}, the farmer inside the fence: ${inside}, the wheat: ${wheat}; then "${next.did}" and home: ${back.walked.toFixed(1)} blocks (biggest move ${back.jump.toFixed(2)}), through the gate: ${back.cells.has(gateCell)}, ticks on a fence: ${back.onFence}, gate open for ${back.gateOpen} ticks and open afterwards: ${openAfter}, ${fromHome.toFixed(1)} blocks from where it started`);
      expect(!openBefore, "the gate was open before the farmer set off");
      expect(picked.did === "harvest" && (wheat === "wheat 0" || wheat === "wheat 1"), `the farmer did "${picked.did}" and the wheat is ${wheat}`);
      expect(there.cells.has(gateCell), `the farmer never passed the gate on its way to the wheat (it was in ${there.cells.size} cells; biggest move in a tick ${there.jump.toFixed(2)} blocks)`);
      expect(there.onFence === 0, `the farmer was on or in a fence for ${there.onFence} ticks on its way to the wheat`);
      expect(there.jump < 0.3, `the farmer moved ${there.jump.toFixed(2)} blocks in one tick on its way to the wheat: that is no walk`);
      expect(there.gateOpen > 0 && there.gateOpen <= 60, `the gate was open for ${there.gateOpen} ticks while the farmer went in`);
      expect(!openThen, "the gate is still open after the farmer went in");
      expect(inside, "after picking the wheat the farmer isn't inside the fence");
      expect(next.did === "idle", `with nothing ripe left the farmer did "${next.did}"`);
      expect(back.cells.has(gateCell) && back.onFence === 0 && back.jump < 0.3, `on the way home: through the gate: ${back.cells.has(gateCell)}, ticks on a fence: ${back.onFence}, biggest move in a tick ${back.jump.toFixed(2)}`);
      expect(fromHome <= 3, `after its work the farmer is ${fromHome.toFixed(1)} blocks from its work spot`);
      expect(back.gateOpen > 0 && !openAfter, `the gate was open for ${back.gateOpen} ticks on the way home and is ${openAfter ? "still open" : "closed"} now`);
    } finally {
      there?.stop();
      back?.stop();
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "farmer_tends_a_farm_a_kit_built",
  async (test) => {
    let farmer: Entity | undefined;
    let walk: Trail | undefined;
    try {
      // A real Farm kit builds the farm (fences, water channels, the farmhouse) and reports it itself; its farmer goes to work.
      const kit = test.worldBlockLocation(FARM_KIT);
      const spot = test.worldBlockLocation({ x: FARM.worker.spot[0], y: FLOOR_Y + 1, z: FARM.worker.spot[1] });
      system.sendScriptEvent("furn:build_kit", `farm ${kit.x} ${kit.y} ${kit.z} south`);
      let waited = 0;
      for (; waited < 900 && !farmer; waited += 2) {
        await test.idle(2);
        farmer = test.getDimension().getEntities({ type: PERSON, location: { x: spot.x + 0.5, y: spot.y, z: spot.z + 0.5 }, maxDistance: 3, closest: 1 })[0];
        farmer?.addTag(PAUSED);
      }
      expect(farmer !== undefined && farmer.getProperty("furn:job") === "farmer", `no farmer ${waited} ticks after the Farm kit was started`);
      const cells: [number, number][] = [];
      FARM.layers[0]!.forEach((line, row) => [...line].forEach((ch, col) => void (FARM.palette[ch]?.id === "minecraft:farmland" && cells.push([col, row]))));
      const ripeNow = (): number => cells.filter(([col, row]) => plantAt(test, cropAt(col, row)).endsWith(" 7")).length;
      const fences = (): number => {
        let n = 0;
        for (let x = 0; x < 23; x++) for (let z = 0; z < 22; z++) if (/fence/.test(test.getBlock({ x, y: FLOOR_Y + 1, z }).typeId)) n++;
        return n;
      };
      const ripeBefore = ripeNow(), fencesBefore = fences();
      // The two fields beside the path are picked already (seedlings): the ripe crops are in the outer fields, behind
      // the water channels, so the farmer has to walk there, round the water.
      for (const [col, row] of cells) {
        if (col < 6 || col > 16) continue;
        const crop = test.getBlock(cropAt(col, row));
        test.setBlockPermutation(crop.permutation.withState("growth" as never, 0 as never), cropAt(col, row));
      }
      const ripeOuter = ripeNow();
      // Five crops: at most 15 items, so the basket never gets full here.
      const done: Report[] = [];
      const stoodOn: string[] = [];
      walk = trail(test, farmer!);
      for (let i = 0; i < 5; i++) {
        done.push(await step(test, farmer!));
        const at = farmer!.location;
        stoodOn.push(test.getDimension().getBlock({ x: at.x, y: at.y - 0.5, z: at.z })?.typeId.replace("minecraft:", "") ?? "?");
      }
      walk.stop();
      const soils = new Set(cells.map(([col, row]) => soilOf(test, col, row)));
      const picked = done.filter((r) => r.did === "harvest");
      const far = Math.max(...picked.map((r) => (r.at ? Math.hypot(r.at.x + 0.5 - farmer!.location.x, r.at.z + 0.5 - farmer!.location.z) : 99)));
      const basket = done[done.length - 1]!.basket;
      note(test, `${CLS}:farmer_tends_a_farm_a_kit_built`, `a Farm kit's farmer was there ${waited} ticks after the kit started; ${ripeBefore} ripe crops, ${ripeOuter} with the two fields by the path picked; then the farmer did ${done.map((r) => r.did).join(", ")}: ${ripeNow()} ripe left, basket ${show(basket)}; it walked ${walk.walked.toFixed(1)} blocks (biggest move in a tick ${walk.jump.toFixed(2)}), ticks in water: ${walk.inWater}, on a fence: ${walk.onFence}; it stood on ${[...new Set(stoodOn)].join(", ")}; soil of the ${cells.length} field cells: ${[...soils].join(", ")}; fence blocks ${fencesBefore} -> ${fences()}`);
      expect(cells.length === 128 && ripeBefore === 128, `the built farm has ${ripeBefore} ripe crops on ${cells.length} field cells`);
      expect(ripeOuter === 64, `with the two fields by the path picked ${ripeOuter} crops are ripe, not 64`);
      expect(picked.length === 5 && ripeNow() === 59, `the farmer did ${done.map((r) => r.did).join(", ")} and ${ripeNow()} crops are still ripe`);
      expect(walk.walked > 3 && walk.jump < 0.3, `the farmer walked ${walk.walked.toFixed(1)} blocks to the outer field, biggest move in a tick ${walk.jump.toFixed(2)}`);
      expect(walk.inWater === 0 && walk.onFence === 0, `the farmer was in the water for ${walk.inWater} ticks and on a fence for ${walk.onFence}`);
      expect(count(basket) >= 5 && count(basket) < BASKET_FULL, `the basket holds ${show(basket)}`);
      expect(soils.size === 1 && soils.has("farmland"), `the soil of the fields is now ${[...soils].join(", ")}`);
      expect(fences() === fencesBefore && fencesBefore > 50, `the farm had ${fencesBefore} fence blocks and now has ${fences()}`);
      expect(far <= 6, `the farmer ended ${far.toFixed(1)} blocks from a crop it picked`);
    } finally {
      walk?.stop();
      tidy(test, [farmer], FARM.layers.length);
    }
  },
  { maxTicks: 2400, batch: BATCH_NO_STORE, structure: BIG_FLOOR },
);

gametest(
  CLS,
  "farmer_keeps_off_a_farm_coming_down",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // A real Farm kit, then the Wrecking Ball (two taps). A crop the farmer planted on farmland the builders are
      // about to take away would pop off and lie where the farm was, so while they work the farmer keeps off.
      const kit = test.worldBlockLocation(FARM_KIT);
      const spot = test.worldBlockLocation({ x: FARM.worker.spot[0], y: FLOOR_Y + 1, z: FARM.worker.spot[1] });
      system.sendScriptEvent("furn:build_kit", `farm ${kit.x} ${kit.y} ${kit.z} south`);
      let waited = 0;
      for (; waited < 900 && !farmer; waited += 10) {
        await test.idle(10);
        farmer = test.getDimension().getEntities({ type: PERSON, location: { x: spot.x + 0.5, y: spot.y, z: spot.z + 0.5 }, maxDistance: 3, closest: 1 })[0];
        farmer?.addTag(PAUSED);
      }
      expect(farmer !== undefined, `no farmer ${waited} ticks after the Farm kit was started`);
      const cells: [number, number][] = [];
      FARM.layers[0]!.forEach((line, row) => [...line].forEach((ch, col) => void (FARM.palette[ch]?.id === "minecraft:farmland" && cells.push([col, row]))));
      // Every crop picked bare, so a farmer that works plants at once.
      for (const [col, row] of cells) test.setBlockType("minecraft:air", cropAt(col, row));
      const wreck = (): void => system.sendScriptEvent("furn:demolish", `${kit.x} ${kit.y} ${kit.z}`);
      wreck();
      await test.idle(20);
      wreck();
      await test.idle(4);
      const during = await step(test, farmer!);
      const planted = cells.filter(([col, row]) => plantAt(test, cropAt(col, row)) !== "air").length;
      // Then wait for the farm to be gone and look for anything left lying there (the kit itself is given back).
      let gone = 0;
      for (; gone < 1500; gone += 20) {
        await test.idle(20);
        if (cells.every(([col, row]) => soilOf(test, col, row) !== "farmland")) break;
      }
      await test.idle(40);
      const centre = test.worldLocation({ x: 11, y: FLOOR_Y + 1, z: 10 });
      const lying = test.getDimension().getEntities({ type: "minecraft:item", location: centre, maxDistance: 18 })
        .map((e) => e.getComponent("minecraft:item")?.itemStack.typeId ?? "?").filter((id) => id !== "furn:kit_farm");
      note(test, `${CLS}:farmer_keeps_off_a_farm_coming_down`, `farmer there after ${waited} ticks; during the wrecking the farmer did "${during.did}", ${planted} of ${cells.length} bare field cells planted; farm gone after ${gone} ticks; lying there besides the kit: ${lying.join(", ") || "nothing"}`);
      expect(during.did === "builders" && planted === 0, `while the farm came down the farmer did "${during.did}" and planted ${planted} field cells`);
      expect(lying.length === 0, `left lying where the farm was: ${lying.join(", ")}`);
    } finally {
      for (const e of test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation({ x: 11, y: FLOOR_Y + 1, z: 10 }), maxDistance: 20 })) e.remove();
      tidy(test, [farmer], FARM.layers.length);
    }
  },
  { maxTicks: 3600, batch: BATCH_NO_STORE, structure: BIG_FLOOR },
);
