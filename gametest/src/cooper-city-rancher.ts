// Cooper City Life: the farmers of an animal farm (Core's src/rancher.ts, run by farmer.ts). A farmer whose farm has
// pens picks up eggs, shears sheep, milks cows, lets babies be born under the limit and takes one grown animal to the
// butcher when a pen is too full.
// The Animal Farm kit doesn't exist yet: each test fences one pen on the big floor and reports a farm the way the kit
// will (furn:kit_built with `pens`: boxes in world coordinates, the Animal Farm Kit's PenBox shape, read by Core's pens.ts). Like the
// farmer tests: `/scriptevent furn:farmer_work <id>` makes the farmer take its turn and Core answers with
// furn:farmer_report; furn:farmer_reset ends the waits (milking again, the next baby). No players in these tests.
// The farmer walks (Core's walking.ts): into the pen through its gate, which closes behind it, and home again.
import { BlockPermutation, ItemStack, system, type Container, type Entity, type Vector3 } from "@minecraft/server";
import type { Test } from "@minecraft/server-gametest";
import { BLUEPRINTS } from "./blueprints.js";
import { BIG_FLOOR, BIG_FLOOR_SIDE, expect, gametest, note } from "./harness.js";

const CLS = "cooper-city-life";
const PERSON = "furn:townsperson";
const BATCH = "cooper-city-ranchers";
/** Core's tunables (rancher.ts, farmer.ts). */
const MAX_PER_KIND = 5;
const BASKET_FULL = 16;
const PIG = "minecraft:pig", COW = "minecraft:cow", CHICKEN = "minecraft:chicken", SHEEP = "minecraft:sheep";
const KINDS = [PIG, COW, CHICKEN, SHEEP];
/** The floor (stone) is at relative y = 1; everything stands at y = 2. */
const Y = 2;
/** The pen: 5 x 5 blocks inside a fence, in a corner of the 17 x 17 floor. */
const PEN_MIN = 3, PEN_MAX = 7;
/** Core's tunable (pens.ts): an animal leaning on the fence has its middle up to this far in the fence's block, and is in the pen. */
const PEN_EDGE = 0.2;
/** The farm's gate and the block its farmer appears on, away from the pen and from the store of the delivery test. */
const FARM_KIT: Vector3 = { x: 14, y: Y, z: 16 };
const FARM_SPOT: Vector3 = { x: 10, y: Y, z: 8 };
const STORE = BLUEPRINTS.grocery_store;
const STORE_KIT: Vector3 = { x: 8, y: Y, z: 13 };
const storeCell = (cell: [number, number, number]): Vector3 => ({ x: STORE_KIT.x + cell[0] - STORE.kit[0], y: STORE_KIT.y + cell[2] - STORE.kit[2], z: STORE_KIT.z + cell[1] - STORE.kit[1] });

interface Report {
  id: string;
  did: string;
  basket: Record<string, number>;
  delivered?: Record<string, number>;
  pen?: string;
  animal?: string;
  adults?: number;
  babies?: number;
  got?: Record<string, number>;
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
const short = (id: string): string => id.replace("minecraft:", "");

/** The pen's gate, in the middle of its south fence. */
const GATE: Vector3 = { x: 5, y: Y, z: PEN_MAX + 1 };
/** The fence around the pen, with the gate (closed). */
function fence(test: Test): void {
  for (let x = PEN_MIN - 1; x <= PEN_MAX + 1; x++)
    for (let z = PEN_MIN - 1; z <= PEN_MAX + 1; z++)
      if (x < PEN_MIN || x > PEN_MAX || z < PEN_MIN || z > PEN_MAX) test.setBlockType("minecraft:oak_fence", { x, y: Y, z });
  test.setBlockPermutation(BlockPermutation.resolve("minecraft:fence_gate", { "minecraft:cardinal_direction": "south" }), GATE);
}
const gateIsOpen = (test: Test): boolean => test.getBlock(GATE).permutation.getState("open_bit" as never) === (true as never);
/** Is somebody inside the pen's fence? */
function inThePen(test: Test, who: Entity): boolean {
  const at = test.relativeLocation(who.location);
  return at.x >= PEN_MIN - PEN_EDGE && at.x < PEN_MAX + 1 + PEN_EDGE && at.z >= PEN_MIN - PEN_EDGE && at.z < PEN_MAX + 1 + PEN_EDGE;
}

/** The farmer of an animal farm with this one pen, as the finished kit will report it; kept from wandering. */
async function rancher(test: Test, penId: string, animal?: string): Promise<{ farmer: Entity; message: string }> {
  fence(test);
  const pens = [{ id: penId, ...(animal ? { animal } : {}), min: test.worldBlockLocation({ x: PEN_MIN, y: Y, z: PEN_MIN }), max: test.worldBlockLocation({ x: PEN_MAX, y: Y, z: PEN_MAX }) }];
  const message = JSON.stringify({ blueprint: "animal_farm", dimension: test.getDimension().id, kit: test.worldBlockLocation(FARM_KIT), facing: "south", job: "farmer", worker: test.worldBlockLocation(FARM_SPOT), pens });
  system.sendScriptEvent("furn:kit_built", message);
  await test.idle(5);
  const w = test.worldBlockLocation(FARM_SPOT);
  const who = test.getDimension().getEntities({ type: PERSON, location: { x: w.x + 0.5, y: w.y, z: w.z + 0.5 }, maxDistance: 2, closest: 1 })[0];
  expect(who !== undefined && who.getProperty("furn:job") === "farmer", "the finished animal farm brought no farmer");
  who!.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  // It takes its turns only when the test says so (Core's PAUSED_TAG).
  who!.addTag("furn_farmer_paused");
  return { farmer: who!, message };
}

/** An animal at a block of the floor: grown, or a baby the vanilla way (born). */
function animal(test: Test, kind: string, x: number, z: number, baby = false): Entity {
  const at = test.worldBlockLocation({ x, y: Y, z });
  const where = { x: at.x + 0.5, y: at.y, z: at.z + 0.5 };
  if (baby) return test.getDimension().spawnEntity(kind, where, { spawnEvent: "minecraft:entity_born" });
  // A plain spawn is a baby one time in twenty: grown up right away.
  const grown = test.getDimension().spawnEntity(kind, where);
  grown.triggerEvent("minecraft:ageable_grow_up");
  return grown;
}
const isBaby = (e: Entity): boolean => e.getComponent("minecraft:is_baby") !== undefined;
/** Everything of a type standing on the test's floor; `penOnly`: inside the fence. */
function onFloor(test: Test, type: string, penOnly = false): Entity[] {
  const lo = test.worldBlockLocation({ x: 0, y: Y, z: 0 }), hi = test.worldBlockLocation({ x: BIG_FLOOR_SIDE - 1, y: Y, z: BIG_FLOOR_SIDE - 1 });
  const pMin = test.worldBlockLocation({ x: PEN_MIN, y: Y, z: PEN_MIN }), pMax = test.worldBlockLocation({ x: PEN_MAX, y: Y, z: PEN_MAX });
  const [x0, x1, z0, z1] = penOnly ? [Math.min(pMin.x, pMax.x) - PEN_EDGE, Math.max(pMin.x, pMax.x) + 1 + PEN_EDGE, Math.min(pMin.z, pMax.z) - PEN_EDGE, Math.max(pMin.z, pMax.z) + 1 + PEN_EDGE] : [Math.min(lo.x, hi.x), Math.max(lo.x, hi.x) + 1, Math.min(lo.z, hi.z), Math.max(lo.z, hi.z) + 1];
  return test.getDimension().getEntities({ type }).filter((e) => e.isValid && e.location.x >= x0 && e.location.x < x1 && e.location.z >= z0 && e.location.z < z1 && Math.abs(e.location.y - lo.y) < 6);
}
/** "3 grown + 2 babies". */
function herd(test: Test, kind: string): { adults: number; babies: number; text: string } {
  const all = onFloor(test, kind, true);
  const babies = all.filter(isBaby).length;
  return { adults: all.length - babies, babies, text: `${all.length - babies} grown + ${babies} babies` };
}
/** The things lying on the floor, as a basket. */
function lying(test: Test, penOnly: boolean): Record<string, number> {
  const all: Record<string, number> = {};
  for (const item of onFloor(test, "minecraft:item", penOnly)) {
    const stack = item.getComponent("minecraft:item")?.itemStack;
    if (stack) all[stack.typeId] = (all[stack.typeId] ?? 0) + stack.amount;
  }
  return all;
}
function drop(test: Test, item: string, amount: number, x: number, z: number): void {
  const at = test.worldBlockLocation({ x, y: Y, z });
  // spawnItem tosses it a little: it is to lie where it was put.
  test.getDimension().spawnItem(new ItemStack(item, amount), { x: at.x + 0.5, y: at.y + 0.2, z: at.z + 0.5 }).clearVelocity();
}

/** The farmer takes its turn now (or another request); returns Core's report. */
async function step(test: Test, farmer: Entity, event = "furn:farmer_work", extra = ""): Promise<Report> {
  const seen = reports.get(farmer.id)?.length ?? 0;
  system.sendScriptEvent(event, `${farmer.id}${extra}`);
  for (let ticks = 0; ticks < 400; ticks += 2) {
    await test.idle(2);
    const list = reports.get(farmer.id) ?? [];
    if (list.length > seen) {
      await test.idle(3); // what was born or shorn is there a tick later
      return list[list.length - 1]!;
    }
  }
  throw new Error(`Core never answered ${event}`);
}
const reset = (test: Test, farmer: Entity): Promise<Report> => step(test, farmer, "furn:farmer_reset");

/** Puts the floor back and takes the test's people, animals and things away. */
function tidy(test: Test, people: (Entity | undefined)[]): void {
  for (const p of people) if (p?.isValid) p.remove();
  for (const type of [...KINDS, "minecraft:item"]) for (const e of onFloor(test, type)) e.remove();
  for (let x = 0; x < BIG_FLOOR_SIDE; x++)
    for (let z = 0; z < BIG_FLOOR_SIDE; z++) if (test.getBlock({ x, y: Y, z }).typeId !== "minecraft:air") test.setBlockType("minecraft:air", { x, y: Y, z });
}
const OPTIONS = { maxTicks: 1800, batch: BATCH, structure: BIG_FLOOR };

gametest(
  CLS,
  "rancher_collects_eggs_lying_in_the_pen",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      ({ farmer } = await rancher(test, "chicken_pen", CHICKEN));
      animal(test, CHICKEN, 5, 5);
      // Eggs and feathers in the pen; a diamond in the pen (not the farm's); eggs outside the fence.
      drop(test, "minecraft:egg", 3, 4, 4);
      drop(test, "minecraft:egg", 1, 6, 6);
      drop(test, "minecraft:feather", 2, 4, 6);
      drop(test, "minecraft:diamond", 1, 6, 4);
      drop(test, "minecraft:egg", 2, 12, 4);
      await test.idle(10);
      const before = lying(test, true);
      const turn = await step(test, farmer);
      const inPen = lying(test, true), all = lying(test, false);
      const next = await step(test, farmer);
      note(test, `${CLS}:rancher_collects_eggs_lying_in_the_pen`, `in the chicken pen lay ${show(before)}, and 2 eggs outside it: the farmer did "${turn.did}" and got ${show(turn.got)}; basket: ${show(turn.basket)}; left in the pen: ${show(inPen)}, on the whole floor: ${show(all)}; then it did "${next.did}"`);
      expect(turn.did === "collect", `with eggs lying in the pen the farmer did "${turn.did}"`);
      expect((turn.basket["minecraft:egg"] ?? 0) >= 4 && (turn.basket["minecraft:egg"] ?? 0) <= 5 && turn.basket["minecraft:feather"] === 2, `the basket holds ${show(turn.basket)}, not the pen's 4 eggs and 2 feathers`);
      expect(turn.basket["minecraft:diamond"] === undefined && inPen["minecraft:diamond"] === 1, `the diamond in the pen: basket ${show(turn.basket)}, pen ${show(inPen)}`);
      expect((inPen["minecraft:egg"] ?? 0) === 0 && (inPen["minecraft:feather"] ?? 0) === 0, `still lying in the pen: ${show(inPen)}`);
      expect(all["minecraft:egg"] === 2, `the 2 eggs outside the pen: ${show(all)} is on the floor now`);
      expect(next.did === "idle" || next.did === "collect", `after picking everything up the farmer did "${next.did}"`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_shears_the_sheep",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      // No `animal` in the message: the kind comes from the pen's id.
      ({ farmer } = await rancher(test, "sheep_pen"));
      const red = animal(test, SHEEP, 4, 4);
      const lamb = animal(test, SHEEP, 6, 6, true);
      const outside = animal(test, SHEEP, 12, 4);
      outside.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
      await test.idle(5);
      red.getComponent("minecraft:color")!.value = 14;
      const sheared = (e: Entity): boolean => e.getComponent("minecraft:is_sheared") !== undefined;
      const before = [red, lamb, outside].map(sheared);
      const turn = await step(test, farmer);
      const after = [red, lamb, outside].map(sheared);
      const next = await step(test, farmer);
      const wool = turn.basket["minecraft:red_wool"] ?? 0;
      note(test, `${CLS}:rancher_shears_the_sheep`, `a red sheep and a lamb in the pen, a sheep outside it (shorn before: ${before.join(", ")}): the farmer did "${turn.did}" (${short(turn.animal ?? "?")}), basket: ${show(turn.basket)}; shorn now: ${after.join(", ")}; then it did "${next.did}", basket: ${show(next.basket)}`);
      expect(before.every((s) => !s), `a sheep was shorn before the farmer came: ${before.join(", ")}`);
      expect(turn.did === "shear" && turn.animal === SHEEP, `with a woolly sheep in the pen the farmer did "${turn.did}"`);
      expect(after[0] === true, "the sheep in the pen is not shorn (no minecraft:is_sheared)");
      expect(wool >= 1 && wool <= 3 && Object.keys(turn.basket).length === 1, `the basket holds ${show(turn.basket)}, not 1 to 3 red wool`);
      expect(after[1] === false && after[2] === false, `the lamb or the sheep outside the pen was shorn: ${after.join(", ")}`);
      expect(next.did === "idle" && show(next.basket) === show(turn.basket), `with the sheep shorn the farmer did "${next.did}", basket: ${show(next.basket)}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_milks_a_cow_once_until_it_has_milk_again",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      ({ farmer } = await rancher(test, "cows", COW));
      animal(test, COW, 5, 5);
      animal(test, COW, 6, 4, true);
      await test.idle(5);
      const home = { ...farmer.location };
      const first = await step(test, farmer);
      await test.idle(10);
      // It walked in through the gate (the fence is closed all round), and the gate is shut behind it.
      const wentIn = inThePen(test, farmer), openIn = gateIsOpen(test);
      const second = await step(test, farmer);
      await test.idle(10);
      // Nothing more to do: it walked home, and the gate is shut again.
      const fromHome = Math.hypot(farmer.location.x - home.x, farmer.location.z - home.z), openOut = gateIsOpen(test);
      await reset(test, farmer);
      const third = await step(test, farmer);
      const cows = herd(test, COW);
      note(test, `${CLS}:rancher_milks_a_cow_once_until_it_has_milk_again`, `a cow and a calf: the farmer did "${first.did}" (basket ${show(first.basket)}; inside the pen: ${wentIn}, gate open: ${openIn}), right after it "${second.did}" (basket ${show(second.basket)}; ${fromHome.toFixed(1)} blocks from its work spot, gate open: ${openOut}), and with the wait over "${third.did}" (basket ${show(third.basket)}); the pen still has ${cows.text}`);
      expect(wentIn && !openIn, `after milking the farmer is ${wentIn ? "in" : "not in"} the pen and the gate is ${openIn ? "open" : "closed"}`);
      expect(fromHome <= 3 && !openOut, `with nothing more to do the farmer is ${fromHome.toFixed(1)} blocks from its work spot and the gate is ${openOut ? "open" : "closed"}`);
      expect(first.did === "milk" && show(first.basket) === "1 milk_bucket", `with a cow in the pen the farmer did "${first.did}", basket: ${show(first.basket)}`);
      expect(second.did === "idle" && show(second.basket) === "1 milk_bucket", `right after milking the farmer did "${second.did}", basket: ${show(second.basket)}`);
      expect(third.did === "milk" && show(third.basket) === "2 milk_bucket", `with the wait over the farmer did "${third.did}", basket: ${show(third.basket)}`);
      expect(cows.adults === 1 && cows.babies === 1, `the pen now has ${cows.text}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_lets_a_baby_be_born_below_the_limit",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      ({ farmer } = await rancher(test, "pig_pen", PIG));
      // One pig alone: no baby.
      animal(test, PIG, 4, 4);
      await test.idle(5);
      const alone = await step(test, farmer);
      animal(test, PIG, 6, 6);
      await test.idle(5);
      // A pen the farmer has just seen (a farm just built) waits BREED_COOLDOWN_TICKS for its first baby.
      const fresh = await step(test, farmer);
      const unbred = herd(test, PIG);
      await reset(test, farmer);
      const before = herd(test, PIG);
      const first = await step(test, farmer);
      const after = herd(test, PIG);
      const second = await step(test, farmer);
      const waited = herd(test, PIG);
      await reset(test, farmer);
      const third = await step(test, farmer);
      const end = herd(test, PIG);
      note(test, `${CLS}:rancher_lets_a_baby_be_born_below_the_limit`, `1 pig: "${alone.did}"; a new pen with 2: "${fresh.did}" -> ${unbred.text}; after the wait ${before.text}: the farmer did "${first.did}" -> ${after.text} (reported ${first.adults} + ${first.babies}); right after it "${second.did}" -> ${waited.text}; with the wait over "${third.did}" -> ${end.text}; basket: ${show(third.basket)}`);
      expect(alone.did === "idle", `with one pig the farmer did "${alone.did}"`);
      expect(fresh.did === "idle" && unbred.adults + unbred.babies === 2, `a pen just seen bred straight away: the farmer did "${fresh.did}" and the pen has ${unbred.text}`);
      expect(first.did === "breed" && first.animal === PIG, `with 2 grown pigs the farmer did "${first.did}"`);
      expect(after.adults === 2 && after.babies === 1, `2 grown pigs became ${after.text}, not 2 grown + 1 baby`);
      expect(second.did === "idle" && waited.adults + waited.babies === 3, `right after a baby the farmer did "${second.did}" and the pen has ${waited.text}`);
      expect(third.did === "breed" && end.adults === 2 && end.babies === 2, `with the wait over the farmer did "${third.did}" and the pen has ${end.text}`);
      expect(show(third.basket) === "nothing", `the basket holds ${show(third.basket)}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_butchers_a_grown_animal_only_over_the_limit",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      ({ farmer } = await rancher(test, "pig_pen", PIG));
      // Exactly the limit: 3 grown pigs and 2 piglets. Nobody goes, and no baby is born.
      for (const [x, z] of [[3, 3], [5, 3], [7, 3]]) animal(test, PIG, x!, z!);
      const piglets = [animal(test, PIG, 4, 6, true), animal(test, PIG, 6, 6, true)];
      await test.idle(5);
      const atLimit = herd(test, PIG);
      const calm = await step(test, farmer);
      const stillAtLimit = herd(test, PIG);
      // Two more (a grown one and a piglet): 7, so one goes on each of the next two turns.
      animal(test, PIG, 5, 5);
      piglets.push(animal(test, PIG, 3, 7, true));
      await test.idle(5);
      const over = herd(test, PIG);
      const first = await step(test, farmer);
      const six = herd(test, PIG);
      const second = await step(test, farmer);
      const five = herd(test, PIG);
      const third = await step(test, farmer);
      const end = herd(test, PIG);
      const pork = third.basket["minecraft:porkchop"] ?? 0;
      note(test, `${CLS}:rancher_butchers_a_grown_animal_only_over_the_limit`, `${atLimit.text} (the limit, ${MAX_PER_KIND}): the farmer did "${calm.did}" -> ${stillAtLimit.text}; ${over.text}: "${first.did}" -> ${six.text}, "${second.did}" -> ${five.text}, "${third.did}" -> ${end.text}; piglets still there: ${piglets.filter((p) => p.isValid).length} of ${piglets.length}; basket: ${show(third.basket)}`);
      expect(atLimit.adults === 3 && atLimit.babies === 2, `the pen started with ${atLimit.text}`);
      expect(calm.did === "idle" && stillAtLimit.adults === 3 && stillAtLimit.babies === 2, `with ${MAX_PER_KIND} pigs the farmer did "${calm.did}" and the pen has ${stillAtLimit.text}`);
      expect(first.did === "butcher" && first.animal === PIG && six.adults === 3 && six.babies === 3, `with 7 pigs the farmer did "${first.did}" and the pen has ${six.text}`);
      expect(second.did === "butcher" && five.adults === 2 && five.babies === 3, `with 6 pigs the farmer did "${second.did}" and the pen has ${five.text}`);
      expect(third.did === "idle" && end.adults + end.babies === MAX_PER_KIND, `with ${MAX_PER_KIND} pigs left the farmer did "${third.did}" and the pen has ${end.text}`);
      expect(piglets.every((p) => p.isValid && isBaby(p)), "a piglet went to the butcher");
      expect(pork >= 2 && pork <= 6 && Object.keys(third.basket).length === 1, `the basket holds ${show(third.basket)}, not 2 to 6 raw porkchops`);
      expect(lying(test, false)["minecraft:porkchop"] === undefined, `something was dropped: ${show(lying(test, false))}`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_leaves_named_and_outside_animals_alone",
  async (test) => {
    let farmer: Entity | undefined;
    try {
      ({ farmer } = await rancher(test, "pig_pen", PIG));
      // The limit of grown pigs, plus: a pig with a name in the pen, a pig just outside the fence, and a cow in the pig pen.
      for (const [x, z] of [[3, 3], [5, 3], [7, 3], [3, 5], [7, 5]]) animal(test, PIG, x!, z!);
      const bacon = animal(test, PIG, 5, 5);
      bacon.nameTag = "Bacon";
      const outside = animal(test, PIG, 9, 5);
      outside.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
      const cow = animal(test, COW, 5, 7);
      await test.idle(5);
      const calm = await step(test, farmer);
      const pigsThen = onFloor(test, PIG).length;
      // One more pig without a name: now one is too many, and it is not Bacon who goes.
      animal(test, PIG, 4, 6);
      await test.idle(5);
      const first = await step(test, farmer);
      const second = await step(test, farmer);
      const pigsNow = onFloor(test, PIG).length;
      const kept = [bacon.isValid, outside.isValid, cow.isValid];
      note(test, `${CLS}:rancher_leaves_named_and_outside_animals_alone`, `5 pigs, "Bacon", a pig outside the fence and a cow in the pig pen: the farmer did "${calm.did}" (${pigsThen} pigs on the floor); one more pig: "${first.did}" (it counted ${first.adults} grown pigs afterwards), then "${second.did}"; ${pigsNow} pigs on the floor; Bacon, the pig outside and the cow still there: ${kept.join(", ")}; basket: ${show(second.basket)}`);
      expect(calm.did === "idle" && pigsThen === 7, `with 5 pigs of its own the farmer did "${calm.did}" and ${pigsThen} of 7 pigs are there`);
      expect(first.did === "butcher" && first.adults === MAX_PER_KIND, `with 6 pigs of its own the farmer did "${first.did}" and counted ${String(first.adults)} afterwards`);
      expect(second.did === "idle" && pigsNow === 7, `afterwards the farmer did "${second.did}" and ${pigsNow} pigs are there, not 7`);
      expect(kept.every((k) => k), `Bacon, the pig outside the pen and the cow are still there: ${kept.join(", ")}`);
      expect(Object.keys(second.basket).join() === "minecraft:porkchop", `the basket holds ${show(second.basket)} (the cow in the pig pen is not milked)`);
    } finally {
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_gate_lets_no_animal_out",
  async (test) => {
    let farmer: Entity | undefined;
    let run: number | undefined;
    try {
      ({ farmer } = await rancher(test, "pig_pen", PIG));
      // A pig and a piglet just inside the gate that run for it the whole time (pushed at it every tick, far harder
      // than an animal wanders), and an egg at the back of the pen for the farmer to fetch.
      const runners = [animal(test, PIG, GATE.x, PEN_MAX), animal(test, PIG, GATE.x - 1, PEN_MAX, true)];
      drop(test, "minecraft:egg", 1, 4, 4);
      await test.idle(10);
      const outside = test.worldBlockLocation({ x: GATE.x, y: Y, z: GATE.z + 2 });
      const gateLine = GATE.z + 0.5;
      let furthest = -99, opened = 0;
      run = system.runInterval(() => {
        try {
          for (const pig of runners) {
            if (!pig.isValid) continue;
            const dx = outside.x + 0.5 - pig.location.x, dz = outside.z + 0.5 - pig.location.z, d = Math.hypot(dx, dz) || 1;
            pig.clearVelocity();
            pig.applyImpulse({ x: (dx / d) * 0.15, y: 0, z: (dz / d) * 0.15 });
            furthest = Math.max(furthest, test.relativeLocation(pig.location).z);
          }
          if (gateIsOpen(test)) opened++;
        } catch {
          // the test is over
        }
      }, 1);
      await test.idle(20);
      const pressed = furthest;
      const home = { ...farmer.location };
      const inTurn = await step(test, farmer);
      await test.idle(10);
      const wentIn = inThePen(test, farmer), openedIn = opened;
      const outTurn = await step(test, farmer);
      await test.idle(20);
      const fromHome = Math.hypot(farmer.location.x - home.x, farmer.location.z - home.z);
      const stillIn = runners.filter((pig) => pig.isValid && inThePen(test, pig)).length;
      note(test, `${CLS}:rancher_gate_lets_no_animal_out`, `a pig and a piglet pushed at the pen's gate every tick (against the closed gate they got to z ${pressed.toFixed(2)}; the middle of the gate is ${gateLine}): the farmer did "${inTurn.did}" (inside the pen: ${wentIn}; the gate was open for ${openedIn} ticks), then "${outTurn.did}" (${fromHome.toFixed(1)} blocks from its work spot; the gate open for another ${opened - openedIn} ticks, open now: ${gateIsOpen(test)}); the runners got to z ${furthest.toFixed(2)} at most and ${stillIn} of 2 are in the pen`);
      expect(inTurn.did === "collect" && wentIn && openedIn > 0, `the farmer did "${inTurn.did}", is ${wentIn ? "in" : "not in"} the pen and the gate was open for ${openedIn} ticks: it never went in through the gate, so the test proves nothing`);
      expect(outTurn.did === "idle" && fromHome <= 3 && opened > openedIn, `the farmer did "${outTurn.did}", is ${fromHome.toFixed(1)} blocks from its work spot and the gate was open for ${opened - openedIn} ticks on its way out`);
      expect(furthest < gateLine - 0.1 && stillIn === 2, `an animal got out through the gate the farmer opened: the runners got to z ${furthest.toFixed(2)} (the gate is at ${gateLine}) and ${stillIn} of 2 are in the pen`);
      expect(!gateIsOpen(test), "the gate is still open");
    } finally {
      if (run !== undefined) system.clearRun(run);
      tidy(test, [farmer]);
    }
  },
  OPTIONS,
);

gametest(
  CLS,
  "rancher_delivers_to_the_store_and_forgets_a_removed_farm",
  async (test) => {
    let farmer: Entity | undefined, grocer: Entity | undefined;
    try {
      // The store's delivery crate (a barrel) and its grocer, as in the farmer tests.
      expect(STORE.crate !== undefined, "the Grocery Store blueprint has no delivery crate");
      test.setBlockPermutation(BlockPermutation.resolve("minecraft:barrel", { facing_direction: 1 }), storeCell(STORE.crate!.at));
      const spot = storeCell(STORE.worker.spot);
      system.sendScriptEvent("furn:kit_built", JSON.stringify({ blueprint: "grocery_store", dimension: test.getDimension().id, kit: test.worldBlockLocation(STORE_KIT), facing: "south", job: "grocer", worker: test.worldBlockLocation(spot) }));
      await test.idle(5);
      const w = test.worldBlockLocation(spot);
      grocer = test.getDimension().getEntities({ type: PERSON, location: { x: w.x + 0.5, y: w.y, z: w.z + 0.5 }, maxDistance: 2, closest: 1 })[0];
      grocer?.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
      const crate: Container = test.getBlock(storeCell(STORE.crate!.at)).getComponent("minecraft:inventory")!.container!;
      const made = await rancher(test, "chicken_pen", CHICKEN);
      farmer = made.farmer;
      animal(test, CHICKEN, 5, 5);
      drop(test, "minecraft:egg", 2, 4, 4);
      await test.idle(5);
      // A full basket goes to the store before anything else; the eggs in the pen wait.
      const full = { "minecraft:egg": BASKET_FULL - 2, "minecraft:milk_bucket": 2 };
      await step(test, farmer, "furn:farmer_basket", ` ${JSON.stringify(full)}`);
      const trip = await step(test, farmer);
      const inCrate: Record<string, number> = {};
      for (let slot = 0; slot < crate.size; slot++) {
        const item = crate.getItem(slot);
        if (item) inCrate[item.typeId] = (inCrate[item.typeId] ?? 0) + item.amount;
      }
      const next = await step(test, farmer);
      // The farm is taken down: its farmer forgets it.
      system.sendScriptEvent("furn:kit_removed", made.message);
      await test.idle(5);
      drop(test, "minecraft:egg", 1, 6, 6);
      await test.idle(5);
      const gone = await step(test, farmer);
      note(test, `${CLS}:rancher_delivers_to_the_store_and_forgets_a_removed_farm`, `a basket of ${show(full)}: the farmer did "${trip.did}", crate: ${show(inCrate)}, basket: ${show(trip.basket)}; then "${next.did}" (basket ${show(next.basket)}); after furn:kit_removed: "${gone.did}", ${show(lying(test, true))} still lying in the pen`);
      expect(trip.did === "deliver" && show(inCrate) === show(full) && show(trip.basket) === "nothing", `with a full basket the farmer did "${trip.did}", crate: ${show(inCrate)}, basket: ${show(trip.basket)}`);
      expect(next.did === "collect" && (next.basket["minecraft:egg"] ?? 0) >= 2, `after the delivery the farmer did "${next.did}", basket: ${show(next.basket)}`);
      expect(gone.did === "not_a_farmer" && (lying(test, true)["minecraft:egg"] ?? 0) >= 1, `after furn:kit_removed the farmer did "${gone.did}" and ${show(lying(test, true))} lies in the pen`);
    } finally {
      tidy(test, [farmer, grocer]);
    }
  },
  OPTIONS,
);
