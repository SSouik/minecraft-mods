// Emberwood: the Ember (fuel, feeding, levels, going out), the safe circle (only the Mossmaw fears it),
// the invincible Mossmaw, night raids and the clock.
// The add-on's state is per pack (dynamic properties), so it mirrors each Ember into hidden scoreboards
// (ember_fuel in tenths, ember_progress in tenths, ember_level, ember_lit; name "x,y,z") and the camp into
// ember_camp (started, survived, best, night). Test hooks: /scriptevent ember:test radii|clock|raid|fuel|stop.
// Every test here is in the emberwood batch, apart from other add-ons: a lit Ember pushes Mossmaws out of other tests' structures.
import { BlockPermutation, GameMode, ItemStack, world, type Entity, type EntityHealthComponent, type Vector3 } from "@minecraft/server";
import type { Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "emberwood";
const BATCH = "emberwood";
/** Small circles (per level) so a circle stays inside its 13 x 13 structure. */
const TEST_RADII = [3, 4, 5, 6, 7];

function hook(test: Test, message: string): void {
  test.getDimension().runCommand(`scriptevent ember:test ${message}`);
}

async function setup(test: Test): Promise<void> {
  hook(test, `radii ${TEST_RADII.join(" ")}`);
  await test.idle(2);
}

/** Put an Ember at (x, standY, z) of the test; returns its world block position. */
async function ember(test: Test, x: number, z: number, level = 1, lit = false): Promise<Vector3> {
  const at = { x, y: standY(test), z };
  test.setBlockPermutation(BlockPermutation.resolve("ember:ember", { "ember:level": level, "ember:lit": lit } as never), at);
  await test.idle(2);
  return test.worldBlockLocation(at);
}

function score(objective: string, at: Vector3): number {
  return world.scoreboard.getObjective(objective)?.getScore(`${at.x},${at.y},${at.z}`) ?? Number.NaN;
}
const fuel = (at: Vector3) => score("ember_fuel", at) / 10;
const progress = (at: Vector3) => score("ember_progress", at) / 10;
const level = (at: Vector3) => score("ember_level", at);
const lit = (at: Vector3) => score("ember_lit", at) === 1;
const campScore = (name: string) => world.scoreboard.getObjective("ember_camp")?.getScore(name) ?? Number.NaN;

function blockState(test: Test, at: Vector3, state: string): unknown {
  return test.getDimension().getBlock(at)?.permutation.getState(state as never);
}

/** Drop items on top of an Ember. */
function drop(test: Test, at: Vector3, id: string, count: number): void {
  test.getDimension().spawnItem(new ItemStack(id, count), { x: at.x + 0.5, y: at.y + 0.6, z: at.z + 0.5 });
}

/** Horizontal distance from an Ember's centre. */
function distance(entity: Entity, at: Vector3): number {
  return Math.hypot(entity.location.x - (at.x + 0.5), entity.location.z - (at.z + 0.5));
}

/** A mob that stays put, spawned outside every circle and then moved to `offset` blocks (z) from the Ember:
 *  spawning inside a lit circle would remove it. */
async function mobNear(test: Test, type: string, at: Vector3, offset: number): Promise<Entity> {
  const rel = test.relativeLocation(at);
  let mob: Entity;
  if (type.startsWith("minecraft:")) mob = test.spawnWithoutBehaviors(type, { x: rel.x, y: rel.y, z: 12 });
  else {
    // spawnWithoutBehaviors only takes vanilla mobs ("onlyWorksWithMobs"): spawn it normally and slow it to a stop.
    mob = test.getDimension().spawnEntity(type, test.worldLocation({ x: rel.x + 0.5, y: rel.y, z: 12.5 }));
    mob.addEffect("slowness", 400, { amplifier: 20, showParticles: false });
  }
  await test.idle(1);
  mob.teleport({ x: at.x + 0.5, y: at.y, z: at.z + 0.5 + offset });
  return mob;
}

// ===== Fuel and feeding =====
gametest(
  CLS,
  "feed_log_by_hand",
  async (test) => {
    await setup(test);
    const at = await ember(test, 6, 6);
    const before = { fuel: fuel(at), progress: progress(at), lit: lit(at) };
    const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 3 }, "ember_feeder", GameMode.Survival);
    await test.idle(10);
    player.setItem(new ItemStack("minecraft:oak_log", 3), 0, true);
    const rel = test.relativeLocation(at);
    player.lookAtBlock(rel);
    player.interactWithBlock(rel);
    await test.idle(4);
    const left = player.getComponent("minecraft:inventory") as unknown as { container: { getItem(slot: number): ItemStack | undefined } };
    const logsLeft = left.container.getItem(0)?.amount ?? 0;
    note(test, `${CLS}:feed_log_by_hand`, `before fuel ${before.fuel} bar ${before.progress} lit ${before.lit}; after one log fuel ${fuel(at)} bar ${progress(at)} lit ${lit(at)}; logs left in hand ${logsLeft}/3`);
    expect(before.fuel === 0 && !before.lit, `a new unlit Ember should have no fuel (had ${before.fuel})`);
    expect(fuel(at) > 19 && fuel(at) <= 20, `one log should add 20 fuel (fuel ${fuel(at)})`);
    expect(progress(at) === 20, `one log should add 20 to the level bar (${progress(at)})`);
    expect(lit(at) && blockState(test, at, "ember:lit") === true, "feeding didn't light the Ember");
    expect(logsLeft === 2, `feeding should take exactly one log (left ${logsLeft})`);
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "coal_worth_more_than_log",
  async (test) => {
    await setup(test);
    const a = await ember(test, 3, 6);
    const b = await ember(test, 9, 6);
    drop(test, a, "minecraft:oak_log", 1);
    drop(test, b, "minecraft:coal", 1);
    await test.idle(30);
    note(test, `${CLS}:coal_worth_more_than_log`, `log: fuel ${fuel(a)} bar ${progress(a)}; coal: fuel ${fuel(b)} bar ${progress(b)}`);
    expect(progress(a) === 20, `a dropped log should go in for 20 (bar ${progress(a)})`);
    expect(progress(b) === 80, `a dropped coal should go in for 80 (bar ${progress(b)})`);
    expect(fuel(b) > fuel(a) * 3, `coal should give much more fuel than a log (${fuel(b)} vs ${fuel(a)})`);
    expect(test.getDimension().getEntities({ type: "minecraft:item", location: { x: a.x + 0.5, y: a.y, z: a.z + 0.5 }, maxDistance: 3 }).length === 0, "the dropped log is still lying there");
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "burns_faster_at_higher_level",
  async (test) => {
    await setup(test);
    const low = await ember(test, 3, 6, 1, true);
    const high = await ember(test, 9, 6, 3, true);
    const start = { low: fuel(low), high: fuel(high) };
    await test.idle(100);
    const used = { low: start.low - fuel(low), high: start.high - fuel(high) };
    note(test, `${CLS}:burns_faster_at_higher_level`, `5 s of burning: level 1 used ${used.low.toFixed(2)} (from ${start.low}), level 3 used ${used.high.toFixed(2)} (from ${start.high})`);
    expect(start.low >= 118 && start.high >= 118, `an Ember placed lit should start with 120 fuel (one burn tick may have passed) (${start.low}, ${start.high})`);
    expect(used.low >= 2 && used.low <= 3, `level 1 should burn about 0.5 a second (used ${used.low} in 5 s)`);
    expect(used.high > used.low * 1.5, `level 3 should burn clearly faster (${used.high} vs ${used.low})`);
  },
  { batch: BATCH, maxTicks: 200 },
);

// ===== Levels =====
gametest(
  CLS,
  "level_up_grows_circle",
  async (test) => {
    await setup(test);
    const at = await ember(test, 6, 6);
    // 3.5 blocks away: outside the level 1 circle (3), inside level 2 (4).
    const zombie = await mobNear(test, "ember:mossmaw", at, 3.5);
    drop(test, at, "minecraft:oak_log", 1);
    await test.idle(30);
    const level1 = { level: level(at), d: distance(zombie, at) };
    drop(test, at, "minecraft:oak_log", 7); // 8 logs = 160 = the level 1 -> 2 bar
    await test.idle(40);
    const level2 = { level: level(at), state: blockState(test, at, "ember:level"), bar: progress(at), d: distance(zombie, at) };
    note(test, `${CLS}:level_up_grows_circle`, `1 log: level ${level1.level}, Mossmaw at ${level1.d.toFixed(2)}; 8 logs: level ${level2.level} (block ${String(level2.state)}), bar ${level2.bar}, Mossmaw at ${level2.d.toFixed(2)}`);
    expect(level1.level === 1 && Math.abs(level1.d - 3.5) < 0.3, `at level 1 a Mossmaw 3.5 away should be left alone (level ${level1.level}, at ${level1.d})`);
    expect(level2.level === 2 && level2.state === 2, `8 logs should reach level 2 (level ${level2.level}, block ${String(level2.state)})`);
    expect(level2.bar === 0, `the level bar should start again at 0 (${level2.bar})`);
    expect(level2.d > 4, `at level 2 the bigger circle should push the Mossmaw out past 4 (at ${level2.d})`);
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "goes_out_keeps_level_relights",
  async (test) => {
    await setup(test);
    const at = await ember(test, 6, 6, 2, true);
    hook(test, `fuel ${at.x} ${at.y} ${at.z} 0.4`);
    await test.idle(45);
    const out = { lit: lit(at), state: blockState(test, at, "ember:lit"), level: level(at), blockLevel: blockState(test, at, "ember:level"), fuel: fuel(at) };
    drop(test, at, "minecraft:oak_planks", 1);
    await test.idle(20);
    const again = { lit: lit(at), state: blockState(test, at, "ember:lit"), level: level(at), fuel: fuel(at) };
    note(test, `${CLS}:goes_out_keeps_level_relights`, `out: lit ${out.lit} (block ${String(out.state)}) level ${out.level} fuel ${out.fuel}; after a plank: lit ${again.lit} level ${again.level} fuel ${again.fuel}`);
    expect(!out.lit && out.state === false && out.fuel === 0, `at 0 fuel the Ember should go out (lit ${out.lit}, block ${String(out.state)}, fuel ${out.fuel})`);
    expect(out.level === 2 && out.blockLevel === 2, `going out should keep level 2 (${out.level}, block ${String(out.blockLevel)})`);
    expect(again.lit && again.state === true && again.level === 2, `feeding should relight it at level 2 (lit ${again.lit}, level ${again.level})`);
  },
  { batch: BATCH },
);

// ===== The safe circle: only the Mossmaw is afraid of it =====
gametest(
  CLS,
  "circle_pushes_mossmaw_out",
  async (test) => {
    await setup(test);
    const litAt = await ember(test, 3, 4, 1, true);
    const outAt = await ember(test, 10, 4, 1, false);
    const inLit = await mobNear(test, "ember:mossmaw", litAt, 1.5);
    const byOut = await mobNear(test, "ember:mossmaw", outAt, 1.5);
    await test.idle(40);
    const d = { lit: distance(inLit, litAt), out: distance(byOut, outAt) };
    note(test, `${CLS}:circle_pushes_mossmaw_out`, `after 2 s: Mossmaw by the lit Ember (radius 3) at ${d.lit.toFixed(2)}, by the unlit one at ${d.out.toFixed(2)} (both started at 1.5)`);
    expect(d.lit > 3, `the lit Ember should push the Mossmaw out past its radius 3 (at ${d.lit})`);
    expect(Math.abs(d.out - 1.5) < 0.3, `an unlit Ember should push nothing (Mossmaw moved to ${d.out})`);
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "circle_lets_raiders_in",
  async (test) => {
    await setup(test);
    const litAt = await ember(test, 6, 6, 1, true);
    const mossmaw = await mobNear(test, "ember:mossmaw", litAt, 1.5);
    const zombie = await mobNear(test, "minecraft:zombie", litAt, -1.5);
    await test.idle(40);
    const d = { mossmaw: distance(mossmaw, litAt), zombie: distance(zombie, litAt) };
    note(test, `${CLS}:circle_lets_raiders_in`, `after 2 s in a lit circle (radius 3): zombie at ${d.zombie.toFixed(2)}, Mossmaw at ${d.mossmaw.toFixed(2)} (both started at 1.5)`);
    expect(Math.abs(d.zombie - 1.5) < 0.3, `ordinary monsters aren't afraid of the fire: the zombie should stay (moved to ${d.zombie})`);
    expect(d.mossmaw > 3, `the Mossmaw in the same circle should be pushed out (at ${d.mossmaw})`);
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "no_mossmaw_appears_inside_circle",
  async (test) => {
    await setup(test);
    const y = standY(test);
    await ember(test, 3, 6, 1, true);
    await ember(test, 10, 6, 1, false);
    const dim = test.getDimension();
    const inLit = dim.spawnEntity("ember:mossmaw", test.worldLocation({ x: 3.5, y, z: 8.5 }));
    const byOut = dim.spawnEntity("ember:mossmaw", test.worldLocation({ x: 10.5, y, z: 8.5 }));
    const zombie = test.spawn("minecraft:zombie", { x: 4, y, z: 7 });
    await test.idle(5);
    const state = (e: Entity) => (e.isValid ? "still there" : "removed");
    note(test, `${CLS}:no_mossmaw_appears_inside_circle`, `Mossmaw spawned in the lit circle: ${state(inLit)}; by the unlit Ember: ${state(byOut)}; zombie in the lit circle: ${state(zombie)}`);
    expect(!inLit.isValid, "a Mossmaw appearing inside a lit circle should be taken away");
    expect(byOut.isValid, "a Mossmaw next to an unlit Ember should stay");
    expect(zombie.isValid, "ordinary monsters may come into the circle (they raid the camp)");
  },
  { batch: BATCH },
);

// ===== The Mossmaw: can't be hurt, but light scares it =====
function health(e: Entity): number {
  return (e.getComponent("minecraft:health") as EntityHealthComponent | undefined)?.currentValue ?? Number.NaN;
}

gametest(
  CLS,
  "mossmaw_is_invincible",
  async (test) => {
    await setup(test);
    const y = standY(test);
    const dim = test.getDimension();
    const mossmaw = dim.spawnEntity("ember:mossmaw", test.worldLocation({ x: 3.5, y, z: 6.5 }));
    mossmaw.addEffect("slowness", 400, { amplifier: 20, showParticles: false });
    const zombie = test.spawnWithoutBehaviors("minecraft:zombie", { x: 9, y, z: 6 });
    await test.idle(2);
    const start = { mossmaw: health(mossmaw), zombie: health(zombie) };
    for (const e of [mossmaw, zombie]) {
      e.applyDamage(6, { cause: "entityAttack" as never });
      e.applyDamage(6, { cause: "magic" as never });
      e.setOnFire(3, true);
    }
    await test.idle(40);
    const end = { mossmaw: health(mossmaw), zombie: zombie.isValid ? health(zombie) : 0 };
    note(test, `${CLS}:mossmaw_is_invincible`, `after a hit, magic and 2 s burning: Mossmaw ${start.mossmaw} -> ${end.mossmaw}, zombie ${start.zombie} -> ${end.zombie}`);
    expect(mossmaw.isValid && end.mossmaw === start.mossmaw, `the Mossmaw should take no damage (${start.mossmaw} -> ${end.mossmaw})`);
    expect(end.zombie < start.zombie, `the zombie control should be hurt (${start.zombie} -> ${end.zombie})`);
  },
  { batch: BATCH },
);

gametest(
  CLS,
  "torch_hit_scares_mossmaw",
  async (test) => {
    await setup(test);
    const y = standY(test);
    const dim = test.getDimension();
    const moved: Record<string, number> = {};
    const rows: [string, string, number][] = [
      ["torch", "minecraft:torch", 3],
      ["stick", "minecraft:stick", 10],
    ];
    for (const [name, item, x] of rows) {
      const m = dim.spawnEntity("ember:mossmaw", test.worldLocation({ x: x + 0.5, y, z: 7.5 }));
      m.addEffect("slowness", 400, { amplifier: 20, showParticles: false });
      const p = test.spawnSimulatedPlayer({ x, y, z: 5 }, `ember_${name}`, GameMode.Survival);
      await test.idle(5);
      p.setItem(new ItemStack(item, 1), 0, true);
      p.lookAtEntity(m);
      await test.idle(2);
      const before = { x: m.location.x, z: m.location.z };
      p.attackEntity(m);
      await test.idle(20);
      moved[name] = Math.hypot(m.location.x - before.x, m.location.z - before.z);
    }
    note(test, `${CLS}:torch_hit_scares_mossmaw`, `Mossmaw thrown ${moved.torch.toFixed(2)} blocks by a torch hit, ${moved.stick.toFixed(2)} by a stick hit`);
    expect(moved.torch > 2, `a torch hit should scare the Mossmaw well back (moved ${moved.torch})`);
    expect(moved.torch > moved.stick + 1.5, `a torch should throw it much further than a stick (${moved.torch} vs ${moved.stick})`);
  },
  { batch: BATCH },
);

// ===== The camp and the clock (own batch: it runs the world's time) =====
gametest(
  CLS,
  "start_camp_and_clock",
  async (test) => {
    const rules = world.gameRules;
    const saved = { cycle: rules.doDayLightCycle, keep: rules.keepInventory, respawn: rules.doImmediateRespawn };
    const DAY = 400;
    const NIGHT = 200;
    hook(test, "anyworld 1"); // the flat test world isn't a Hushwood
    hook(test, `clock ${DAY} ${NIGHT}`);
    hook(test, "raid 20 60");
    await test.idle(2); // script events arrive after this tick
    const at = test.worldBlockLocation({ x: 6, y: standY(test), z: 6 });
    try {
      test.getDimension().runCommand(`emberwood start ${at.x} ${at.y} ${at.z}`);
      await test.idle(5);
      const dim = test.getDimension();
      const block = dim.getBlock(at);
      const chest = dim.getBlock({ x: at.x + 2, y: at.y, z: at.z + 1 });
      const table = dim.getBlock({ x: at.x + 2, y: at.y, z: at.z - 1 });
      const chestItems = (chest?.getComponent("minecraft:inventory") as unknown as { container?: { emptySlotsCount: number; size: number } })?.container;
      const camp = {
        ember: block?.typeId,
        lit: block?.permutation.getState("ember:lit" as never),
        fuel: fuel(at),
        chest: chest?.typeId,
        items: chestItems ? chestItems.size - chestItems.emptySlotsCount : 0,
        table: table?.typeId,
        cycle: rules.doDayLightCycle,
        keep: rules.keepInventory,
        respawn: rules.doImmediateRespawn,
        started: campScore("started"),
        survived: campScore("survived"),
      };
      note(test, `${CLS}:start_camp_and_clock`, `camp: ${JSON.stringify(camp)}`);
      expect(camp.ember === "ember:ember" && camp.lit === true && camp.fuel > 100, `start should put a lit Ember with fuel in the middle (${camp.ember}, lit ${String(camp.lit)}, fuel ${camp.fuel})`);
      expect(camp.chest === "minecraft:chest" && camp.items >= 4, `start should put a chest with starting things (${camp.chest}, ${camp.items} stacks)`);
      expect(camp.table === "minecraft:crafting_table", `start should put a crafting table (${camp.table})`);
      expect(!camp.cycle && !camp.keep && camp.respawn, "start should turn off the daylight cycle and keepInventory and turn on immediate respawn");
      expect(camp.started === 1 && camp.survived === 0, `start should begin at night 0 (started ${camp.started}, survived ${camp.survived})`);

      // By day: time over 40 ticks.
      const d0 = world.getTimeOfDay();
      await test.idle(40);
      const dayRate = (world.getTimeOfDay() - d0) / 40;
      // Wait for nightfall.
      let waited = 0;
      while (campScore("night") !== 1 && waited < DAY + 40) {
        await test.idle(5);
        waited += 5;
      }
      const duskTime = world.getTimeOfDay();
      await test.idle(4);
      const n0 = world.getTimeOfDay();
      await test.idle(40);
      const nightRate = (world.getTimeOfDay() - n0) / 40;
      const mossmaws = dim.getEntities({ type: "ember:mossmaw" }).length;
      await test.idle(40);
      const raiders = dim.getEntities({ tags: ["ember_raider"] }).length;
      waited = 0;
      while (campScore("night") === 1 && waited < NIGHT + 40) {
        await test.idle(5);
        waited += 5;
      }
      await test.idle(4);
      const after = { survived: campScore("survived"), best: campScore("best"), time: world.getTimeOfDay(), mossmaws: dim.getEntities({ type: "ember:mossmaw" }).length, raiders: dim.getEntities({ tags: ["ember_raider"] }).length };
      note(
        test,
        `${CLS}:start_camp_and_clock`,
        `day ${DAY} ticks, night ${NIGHT}: by day +${dayRate.toFixed(1)} time a tick, at night +${nightRate.toFixed(1)}; dusk at time ${duskTime}; Mossmaws at night ${mossmaws}, raiders ${raiders}; after dawn survived ${after.survived}, best ${after.best}, time ${after.time}, Mossmaws ${after.mossmaws}, raiders ${after.raiders}`,
      );
      expect(dayRate > 25 && dayRate < 40, `by day the time should go about 13000/${DAY} a tick (${dayRate})`);
      expect(nightRate > dayRate * 1.4, `the night should go faster than the day (${nightRate} vs ${dayRate})`);
      expect(duskTime >= 13000, `night should start at time 13000 (${duskTime})`);
      expect(after.survived === 1 && after.best === 1, `dawn should count the night (survived ${after.survived}, best ${after.best})`);
      expect(after.time < 2000, `after dawn it should be morning (time ${after.time})`);
      expect(mossmaws === 1, `exactly one Mossmaw should come out at night (${mossmaws})`);
      expect(raiders >= 2, `waves of raiders should come at the camp at night (night 1: waves of 2; saw ${raiders})`);
      expect(after.mossmaws === 0, `dawn should send the Mossmaws away (${after.mossmaws} left)`);
      expect(after.raiders === 0, `dawn should send the raiders away (${after.raiders} left)`);
    } finally {
      hook(test, "stop");
      hook(test, "clock 0 0");
      hook(test, "raid 0 0");
      for (const job of ["lumberjack", "gardener", "guard", "hunter"]) for (const e of test.getDimension().getEntities({ type: `ember:hiker_${job}` })) e.remove();
      rules.doDayLightCycle = saved.cycle;
      rules.keepInventory = saved.keep;
      rules.doImmediateRespawn = saved.respawn;
    }
  },
  { batch: "emberwood_clock", maxTicks: 1200 },
);

// ===== The lost hikers =====
// Each test builds a camp in its own structure (Ember at 6, standY, 6) and runs alone (its own batch): there is
// one camp per world. Camp offsets (src/config.ts): chest +2,0,+1; well 0,0,-4; garden centre +4,-1,+3;
// tree spots -5,0,-3 and -5,0,+3; bed foot per job (lumberjack, gardener, guard, hunter) x -3,-1,+1,+3 at z +5.
const JOBS = ["lumberjack", "gardener", "guard", "hunter"];
const hikerScore = (job: string, key: string) => world.scoreboard.getObjective("ember_hikers")?.getScore(`${job}_${key}`) ?? Number.NaN;

function hikersOf(test: Test, job: string): Entity[] {
  return test.getDimension().getEntities({ type: `ember:hiker_${job}` });
}

function chestCount(test: Test, camp: Vector3, id: string): number {
  const block = test.getDimension().getBlock({ x: camp.x + 2, y: camp.y, z: camp.z + 1 });
  const c = (block?.getComponent("minecraft:inventory") as unknown as { container?: { size: number; getItem(i: number): ItemStack | undefined } })?.container;
  let n = 0;
  if (c) for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === id) n += c.getItem(i)!.amount;
  return n;
}

/** Build a camp in the middle of the test (small circles: level 1 = 3 blocks), run fn, always clean up.
 *  `map`: make the world a pretend Hushwood first, "<edge> <autostart> [hideouts]" round the camp (ember:test map). */
async function withCamp(test: Test, fn: (camp: Vector3) => Promise<void>, map?: string): Promise<void> {
  const rules = world.gameRules;
  const saved = { cycle: rules.doDayLightCycle, keep: rules.keepInventory, respawn: rules.doImmediateRespawn, sleep: rules.playersSleepingPercentage };
  hook(test, `radii ${TEST_RADII.join(" ")}`);
  hook(test, "anyworld 1"); // the flat test world isn't a Hushwood
  const camp = test.worldBlockLocation({ x: 6, y: standY(test), z: 6 });
  if (map) hook(test, `map ${camp.x} ${camp.y} ${camp.z} ${map}`);
  await test.idle(2); // script events arrive after this tick
  try {
    test.getDimension().runCommand(`emberwood start ${camp.x} ${camp.y} ${camp.z}`);
    await test.idle(10);
    await fn(camp);
  } finally {
    for (const h of ["stop", "clock 0 0", "raid 0 0", "needs 0", "work 0", "map off"]) hook(test, h);
    for (const job of JOBS) for (const e of hikersOf(test, job)) e.remove();
    Object.assign(rules, {
      doDayLightCycle: saved.cycle,
      keepInventory: saved.keep,
      doImmediateRespawn: saved.respawn,
      playersSleepingPercentage: saved.sleep,
    });
  }
}

/** Put a hiker at a test-relative spot (rescued = settled at camp; lost = waiting to be found). */
async function placeHiker(test: Test, job: string, status: "lost" | "rescued", rel: Vector3): Promise<Entity> {
  const at = test.worldLocation(rel);
  hook(test, `hiker ${job} ${status} ${at.x} ${at.y} ${at.z}`);
  await test.idle(3);
  const found = hikersOf(test, job);
  expect(found.length === 1, `expected one ${job} after placing it, found ${found.length}`);
  return found[0];
}

// Four batches, one camp each (the full run must stay inside the runner's 180 s).

gametest(
  CLS,
  "start_hides_lost_hikers_freed_one_follows",
  async (test) => {
    await withCamp(test, async (camp) => {
      await test.idle(20);
      const dim = test.getDimension();
      const seen: string[] = [];
      const first = new Map<string, Vector3>();
      for (const job of JOBS) {
        const e = hikersOf(test, job);
        const d = e[0] ? Math.hypot(e[0].location.x - camp.x - 0.5, e[0].location.z - camp.z - 0.5) : -1;
        if (e[0]) first.set(job, { ...e[0].location });
        seen.push(`${job}: status ${hikerScore(job, "status")}, ${e.length} entity, ${d.toFixed(0)} blocks out`);
      }
      await test.idle(40);
      const moved = JOBS.map((job) => {
        const e = hikersOf(test, job)[0];
        const a = first.get(job);
        return e && a ? Math.hypot(e.location.x - a.x, e.location.z - a.z) : 0;
      });
      const block = (dx: number, dy: number, dz: number) => dim.getBlock({ x: camp.x + dx, y: camp.y + dy, z: camp.z + dz })?.typeId;
      let farmland = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (block(4 + dx, -1, 3 + dz) === "minecraft:farmland") farmland++;
      const extras = {
        well: block(0, 0, -4),
        garden: block(4, -1, 3),
        farmland,
        saplings: [block(-5, 0, -3), block(-5, 0, 3)].filter((t) => t === "minecraft:oak_sapling").length,
        beds: [-3, -1, 1, 3].filter((x) => block(x, 0, 5) === "minecraft:bed" && block(x, 0, 6) === "minecraft:bed").length,
      };
      note(test, `${CLS}:start_hides_lost_hikers_freed_one_follows`, `${seen.join("; ")}; moved in 2 s: ${moved.map((m) => m.toFixed(2)).join(", ")}; camp: ${JSON.stringify(extras)}`);
      for (const job of JOBS) {
        expect(hikerScore(job, "status") === 0 && hikersOf(test, job).length === 1, `the ${job} should be placed and lost (status ${hikerScore(job, "status")})`);
        const e = hikersOf(test, job)[0];
        expect(Math.hypot(e.location.x - camp.x, e.location.z - camp.z) >= 15, `the ${job} should be hidden away from camp`);
      }
      expect(moved.every((m) => m < 2.5), `lost hikers should wait where they are (put back within a second if they drift) (moved ${moved.join(", ")})`);
      expect(extras.well === "minecraft:water" && extras.garden === "minecraft:water" && extras.farmland === 8, "the camp needs a well and a watered 3 x 3 garden");
      expect(extras.saplings === 2 && extras.beds === 4, `the camp needs 2 saplings and 4 beds (${extras.saplings}, ${extras.beds})`);

      // Find one (brought next to the player, just outside the small test circle), talk, lead it home.
      const y = standY(test);
      const player = test.spawnSimulatedPlayer({ x: 1, y, z: 8 }, "ember_rescuer", GameMode.Survival);
      const hiker = await placeHiker(test, "lumberjack", "lost", { x: 1.5, y, z: 9.5 });
      await test.idle(10);
      const before = hikerScore("lumberjack", "status");
      player.lookAtEntity(hiker);
      const talked = player.interactWithEntity(hiker);
      await test.idle(5);
      const freed = hikerScore("lumberjack", "status");
      player.teleport(test.worldLocation({ x: 5.5, y, z: 6.5 }));
      const start = { ...hiker.location };
      let ticks = 0;
      while (hikerScore("lumberjack", "status") !== 2 && ticks < 160) {
        await test.idle(5);
        ticks += 5;
      }
      const walked = Math.hypot(hiker.location.x - start.x, hiker.location.z - start.z);
      note(test, `${CLS}:start_hides_lost_hikers_freed_one_follows`, `status before ${before}, talk accepted ${talked}, after talking ${freed}, rescued after ${ticks} ticks (status ${hikerScore("lumberjack", "status")}), walked ${walked.toFixed(2)} blocks`);
      expect(freed === 1, `talking to a lost hiker should free it to follow (${freed})`);
      expect(hikerScore("lumberjack", "status") === 2 && walked > 1, `a following hiker should walk after the player and settle inside the circle (status ${hikerScore("lumberjack", "status")}, walked ${walked})`);
    });
  },
  { batch: "emberwood_hikers_start", maxTicks: 400 },
);

gametest(
  CLS,
  "hiker_needs_drop_refill_and_set_work_speed",
  async (test) => {
    await withCamp(test, async (camp) => {
      const y = standY(test);
      await placeHiker(test, "gardener", "rescued", { x: 7.5, y, z: 9.5 });
      hook(test, "needs 20");
      await test.idle(2);
      const start = { food: hikerScore("gardener", "food"), water: hikerScore("gardener", "water"), rest: hikerScore("gardener", "rest") };
      await test.idle(60);
      const later = { food: hikerScore("gardener", "food"), water: hikerScore("gardener", "water"), rest: hikerScore("gardener", "rest") };
      hook(test, "needs 0");
      const bread = chestCount(test, camp, "minecraft:bread");
      hook(test, "hikerneeds gardener 30 20 100");
      await test.idle(30);
      const refilled = { food: hikerScore("gardener", "food"), water: hikerScore("gardener", "water"), bread: chestCount(test, camp, "minecraft:bread") };
      note(test, `${CLS}:hiker_needs_drop_refill_and_set_work_speed`, `x20 for 3 s: food ${start.food} -> ${later.food}, water ${start.water} -> ${later.water}, rest ${start.rest} -> ${later.rest}; set food 30 water 20: food ${refilled.food}, water ${refilled.water}, bread in chest ${bread} -> ${refilled.bread}`);
      expect(later.food < start.food && later.water < start.water && later.rest < start.rest, "needs should go down over time");
      expect(later.water < later.food, "water should go down faster than food");
      expect(refilled.food >= 55 && refilled.bread === bread - 1, `a hungry hiker should eat one bread from the chest (food ${refilled.food}, bread ${bread} -> ${refilled.bread})`);
      expect(refilled.water >= 95, `a thirsty hiker should drink at the well (water ${refilled.water})`);

      // Work speed: no food in the chest, so a hungry hiker can't eat.
      const block = test.getDimension().getBlock({ x: camp.x + 2, y: camp.y, z: camp.z + 1 });
      (block?.getComponent("minecraft:inventory") as unknown as { container: { clearAll(): void } }).container.clearAll();
      hook(test, "work 1");
      const rounds = async (food: number) => {
        hook(test, `hikerneeds gardener ${food} 100 100`);
        await test.idle(2);
        const a = hikerScore("gardener", "done");
        await test.idle(60);
        return { done: hikerScore("gardener", "done") - a, mode: hikerScore("gardener", "mode") };
      };
      const fed = await rounds(100);
      const hungry = await rounds(15);
      const starving = await rounds(0);
      note(test, `${CLS}:hiker_needs_drop_refill_and_set_work_speed`, `job rounds in 3 s (1 s a round): fed ${fed.done}, food 15 ${hungry.done}, food 0 ${starving.done} (mode ${starving.mode}: 2 = idle)`);
      expect(fed.done >= 2, `a fed hiker should work every second (${fed.done} rounds)`);
      expect(hungry.done < fed.done && hungry.done >= 1, `a hungry hiker should work slower (${hungry.done} vs ${fed.done})`);
      expect(starving.done === 0 && starving.mode === 2, `a starving hiker should stop working (${starving.done} rounds, mode ${starving.mode})`);
    });
  },
  { batch: "emberwood_hikers_needs", maxTicks: 500 },
);

gametest(
  CLS,
  "lumberjack_gardener_hunter_fill_the_chest",
  async (test) => {
    await withCamp(test, async (camp) => {
      const y = standY(test);
      const dim = test.getDimension();
      // A grown tree on the first tree spot, a ripe wheat in the garden corner, a cow near camp.
      const spot = { x: camp.x - 5, y: camp.y, z: camp.z - 3 };
      for (let i = 0; i < 5; i++) dim.getBlock({ x: spot.x, y: spot.y + i, z: spot.z })?.setType("minecraft:oak_log");
      const crop = { x: camp.x + 3, y: camp.y, z: camp.z + 2 };
      dim.getBlock(crop)?.setPermutation(BlockPermutation.resolve("minecraft:wheat", { growth: 7 } as never));
      const before = { logs: chestCount(test, camp, "minecraft:oak_log"), bread: chestCount(test, camp, "minecraft:bread"), beef: chestCount(test, camp, "minecraft:cooked_beef") };
      await placeHiker(test, "lumberjack", "rescued", { x: 4.5, y, z: 3.5 });
      await placeHiker(test, "gardener", "rescued", { x: 7.5, y, z: 9.5 });
      await placeHiker(test, "hunter", "rescued", { x: 4.5, y, z: 9.5 });
      const cow = test.spawnWithoutBehaviors("minecraft:cow", { x: 10, y, z: 2 });
      hook(test, "work 1");
      await test.idle(30);
      const chopped = { logs: chestCount(test, camp, "minecraft:oak_log"), spot: dim.getBlock(spot)?.typeId };
      const harvested = { bread: chestCount(test, camp, "minecraft:bread"), type: dim.getBlock(crop)?.typeId, growth: dim.getBlock(crop)?.permutation.getState("growth" as never) };
      let ticks = 30;
      // Arrows miss now and then: seen taking 250 ticks on a busy server.
      while (cow.isValid && ticks < 600) {
        await test.idle(10);
        ticks += 10;
      }
      await test.idle(5);
      const beef = chestCount(test, camp, "minecraft:cooked_beef");
      note(
        test,
        `${CLS}:lumberjack_gardener_hunter_fill_the_chest`,
        `after 1.5 s: oak logs ${before.logs} -> ${chopped.logs}, tree spot ${chopped.spot}; bread ${before.bread} -> ${harvested.bread}, ripe wheat now ${harvested.type} growth ${String(harvested.growth)}; cow ${cow.isValid ? "still alive" : `brought down by ${ticks} ticks`}, cooked beef ${before.beef} -> ${beef}`,
      );
      expect(chopped.logs >= before.logs + 5, `the 5-log tree should end up in the chest (${before.logs} -> ${chopped.logs})`);
      expect(chopped.spot === "minecraft:oak_sapling" || chopped.spot === "minecraft:oak_log", `the tree spot should be replanted (${chopped.spot})`);
      expect(harvested.bread >= before.bread + 1, `harvesting ripe wheat should put bread in the chest (${before.bread} -> ${harvested.bread})`);
      expect(harvested.type === "minecraft:wheat" && Number(harvested.growth) <= 2, `the wheat should be replanted (${harvested.type}, growth ${String(harvested.growth)})`);
      expect(!cow.isValid, "the Hunter should bring down a cow near camp");
      expect(beef === before.beef + 1, `the cooked beef should go to the camp chest (${before.beef} -> ${beef})`);
    });
  },
  { batch: "emberwood_hikers_jobs", maxTicks: 800 },
);

gametest(
  CLS,
  "guard_fights_and_comes_back_at_dawn",
  async (test) => {
    await withCamp(test, async (camp) => {
      const y = standY(test);
      hook(test, "dusk"); // the Guard keeps watch at night
      hook(test, `fuel ${camp.x} ${camp.y} ${camp.z} 0`); // fire out, so the circle can't be what moves the zombie
      const guard = await placeHiker(test, "guard", "rescued", { x: 9.5, y, z: 2.5 });
      const zombie = test.spawnWithoutBehaviors("minecraft:zombie", { x: 11, y, z: 4 });
      let byGuard = 0;
      const sub = world.afterEvents.entityHurt.subscribe((e) => {
        if (e.hurtEntity.id === zombie.id && e.damageSource.damagingEntity?.id === guard.id) byGuard += e.damage;
      });
      try {
        await test.idle(100);
      } finally {
        world.afterEvents.entityHurt.unsubscribe(sub);
      }
      note(test, `${CLS}:guard_fights_and_comes_back_at_dawn`, `damage the Guard did to a zombie in 5 s: ${byGuard.toFixed(1)} (zombie ${zombie.isValid ? "alive" : "dead"})`);
      expect(byGuard > 0, "the Guard should attack a zombie near camp");

      guard.kill();
      await test.idle(10);
      const dead = { dead: hikerScore("guard", "dead"), entities: hikersOf(test, "guard").length };
      hook(test, "dawn");
      await test.idle(10);
      const back = hikersOf(test, "guard")[0];
      const bed = { x: camp.x + 1.5, z: camp.z + 5.5 };
      const health = (back?.getComponent("minecraft:health") as unknown as { currentValue: number } | undefined)?.currentValue;
      const d = back ? Math.hypot(back.location.x - bed.x, back.location.z - bed.z) : -1;
      note(test, `${CLS}:guard_fights_and_comes_back_at_dawn`, `after dying: dead ${dead.dead}, ${dead.entities} guards; after dawn: dead ${hikerScore("guard", "dead")}, status ${hikerScore("guard", "status")}, ${d.toFixed(2)} from its bed, health ${health}, food ${hikerScore("guard", "food")}`);
      expect(dead.dead === 1 && dead.entities === 0, `the dead Guard should be marked dead and gone (dead ${dead.dead}, ${dead.entities} entities)`);
      expect(back !== undefined && hikerScore("guard", "dead") === 0 && hikerScore("guard", "status") === 2, "the Guard should be back and rescued at dawn");
      expect(d >= 0 && d < 1.5 && health === 20, `the Guard should come back on its bed with full health (${d} away, health ${health})`);
    });
  },
  { batch: "emberwood_hikers_guard", maxTicks: 300 },
);

// ===== The Hushwood: Emberwood worlds only, Adventure mode, the edge, starting by itself, fuel growing back =====
// The flat test world isn't a Hushwood (no ember_map mark), so these tests pretend with the hook
// `map <x> <y> <z> <edge> <autostart> [<x> <z> x4]` (round the test's camp spot) and clean up with `map off`.
// Each runs in its own batch: a map's edge and Adventure mode reach every player in the world.

type Slot = { hasItem(): boolean; typeId: string; getCanDestroy(): string[]; getCanPlaceOn(): string[] };
function slots(player: Entity): Slot[] {
  const c = (player.getComponent("minecraft:inventory") as unknown as { container: { size: number; getSlot(i: number): Slot } }).container;
  const out: Slot[] = [];
  for (let i = 0; i < c.size; i++) out.push(c.getSlot(i));
  return out;
}
/** Block ids as getCanDestroy / getCanPlaceOn give them: without "minecraft:". */
const ids = (list: string[]) => list.map((id) => (id.includes(":") ? id : `minecraft:${id}`));
function findSlot(player: Entity, id: string): Slot | undefined {
  return slots(player).find((s) => s.hasItem() && s.typeId === id);
}
const horizontal = (e: Entity, at: Vector3) => Math.hypot(e.location.x - at.x, e.location.z - at.z);

gametest(
  CLS,
  "start_refused_outside_an_emberwood_world",
  async (test) => {
    hook(test, "stop");
    hook(test, "map off");
    hook(test, "anyworld 0");
    await test.idle(2); // script events arrive after this tick
    const at = test.worldBlockLocation({ x: 6, y: standY(test), z: 6 });
    let answer = "";
    try {
      const r = test.getDimension().runCommand(`emberwood start ${at.x} ${at.y} ${at.z}`);
      answer = `success count ${r.successCount}`;
    } catch (error) {
      answer = String((error as { message?: string })?.message ?? error);
    }
    await test.idle(10);
    const block = test.getDimension().getBlock(at)?.typeId;
    note(test, `${CLS}:start_refused_outside_an_emberwood_world`, `in the flat test world: /emberwood start answered "${answer.slice(0, 160)}"; camp started ${campScore("started")}; block at the spot ${block}`);
    hook(test, "anyworld 1");
    expect(campScore("started") === 0, "outside an Emberwood world /emberwood start should not start a game");
    expect(block !== "ember:ember", "outside an Emberwood world /emberwood start should not build a camp");
  },
  { batch: "emberwood_map_refuse" },
);

gametest(
  CLS,
  "adventure_on_join_start_and_respawn_with_kits",
  async (test) => {
    const y = standY(test);
    const camp = test.worldBlockLocation({ x: 6, y, z: 6 });
    hook(test, `map ${camp.x} ${camp.y} ${camp.z} 200 0`);
    await test.idle(2);
    const player = test.spawnSimulatedPlayer({ x: 3, y, z: 9 }, "ember_adventurer", GameMode.Survival);
    await test.idle(10);
    const onJoin = player.getGameMode();
    player.setGameMode(GameMode.Survival);
    await test.idle(2);
    await withCamp(
      test,
      async () => {
        const onStart = player.getGameMode();
        const axe = findSlot(player, "minecraft:wooden_axe");
        const pick = findSlot(player, "minecraft:wooden_pickaxe");
        const torch = findSlot(player, "minecraft:torch");
        const kit = {
          axe: ids(axe?.getCanDestroy() ?? []),
          pick: ids(pick?.getCanDestroy() ?? []),
          torch: ids(torch?.getCanPlaceOn() ?? []),
        };
        note(test, `${CLS}:adventure_on_join_start_and_respawn_with_kits`, `game mode on join ${onJoin}, after start ${onStart}; start kit: axe breaks [${kit.axe.join(" ")}], pickaxe breaks [${kit.pick.join(" ")}], torches go on [${kit.torch.join(" ")}]`);
        expect(onJoin === GameMode.Adventure, `a player joining a Hushwood should be in Adventure (${onJoin})`);
        expect(onStart === GameMode.Adventure, `the start should put everyone in Adventure (${onStart})`);
        expect(kit.axe.includes("minecraft:oak_log") && kit.axe.includes("minecraft:oak_leaves"), "the start kit's axe should break logs and leaves");
        expect(kit.pick.includes("minecraft:coal_ore") && kit.pick.includes("minecraft:stone"), "the start kit's pickaxe should break coal ore and stone");
        expect(kit.torch.includes("minecraft:grass_block"), "the start kit's torches should go on the ground");

        // The stamper: made or picked-up things get their permissions within a second or so.
        player.setItem(new ItemStack("minecraft:stone_axe", 1), 20);
        player.setItem(new ItemStack("minecraft:bed", 1), 21);
        player.setItem(new ItemStack("minecraft:oak_sapling", 2), 22);
        player.setItem(new ItemStack("minecraft:cobblestone_wall", 4), 23);
        await test.idle(30);
        const s = slots(player);
        const stamped = {
          axe: ids(s[20].getCanDestroy()),
          bed: ids(s[21].getCanPlaceOn()),
          sapling: ids(s[22].getCanPlaceOn()),
          wall: [...s[23].getCanPlaceOn(), ...s[23].getCanDestroy()],
        };
        note(test, `${CLS}:adventure_on_join_start_and_respawn_with_kits`, `after 1.5 s the stamper had: stone axe breaks ${stamped.axe.length} blocks, bed goes on ${stamped.bed.length}, sapling on [${stamped.sapling.join(" ")}], wall ${stamped.wall.length} (walls stay unplaceable)`);
        expect(stamped.axe.includes("minecraft:birch_log"), "the stamper should let a crafted axe break logs");
        expect(stamped.bed.includes("minecraft:grass_block"), "the stamper should let a bed go on the ground");
        expect(stamped.sapling.includes("minecraft:dirt") && !stamped.sapling.includes("minecraft:stone"), "the stamper should let a sapling go on grass and dirt only");
        expect(stamped.wall.length === 0, "a wall should stay unplaceable in Adventure");

        // Dying loses everything; the respawn kit and Adventure come back.
        player.setGameMode(GameMode.Survival);
        // Die away from the spawn point, so the dropped things aren't picked up again at once.
        player.teleport(test.worldLocation({ x: 11.5, y, z: 11.5 }));
        await test.idle(2);
        player.kill();
        await test.idle(10);
        player.respawn();
        await test.idle(20);
        const after = {
          mode: player.getGameMode(),
          axe: findSlot(player, "minecraft:wooden_axe")?.getCanDestroy().length ?? 0,
          torches: slots(player).filter((x) => x.hasItem() && x.typeId === "minecraft:torch").length,
          stoneAxe: findSlot(player, "minecraft:stone_axe") !== undefined,
        };
        note(test, `${CLS}:adventure_on_join_start_and_respawn_with_kits`, `after dying and respawning: ${JSON.stringify(after)}`);
        expect(after.mode === GameMode.Adventure, `respawning should put the player back in Adventure (${after.mode})`);
        expect(after.axe > 0 && after.torches > 0, "respawning should give the respawn kit (a stamped axe, torches)");
        expect(!after.stoneAxe, "dying should lose what you carried (the stone axe)");
      },
      "200 0",
    );
  },
  { batch: "emberwood_map_adventure", maxTicks: 400 },
);

gametest(
  CLS,
  "edge_pushes_players_and_hikers_back",
  async (test) => {
    const y = standY(test);
    const mid = test.worldBlockLocation({ x: 6, y, z: 6 });
    const c = { x: mid.x + 0.5, y: mid.y, z: mid.z + 0.5 };
    const EDGE = 3;
    hook(test, `map ${mid.x} ${mid.y} ${mid.z} ${EDGE} 0`);
    try {
      const player = test.spawnSimulatedPlayer({ x: 11, y, z: 6 }, "ember_wanderer", GameMode.Survival);
      const hiker = test.getDimension().spawnEntity("ember:hiker_hunter", test.worldLocation({ x: 6.5, y, z: 11.5 }), { spawnEvent: "ember:lost" });
      await test.idle(2);
      const before = { player: horizontal(player, c), hiker: horizontal(hiker, c) };
      await test.idle(30);
      const after = { player: horizontal(player, c), hiker: horizontal(hiker, c) };
      // Far out (a fall, a teleport): put straight back inside.
      player.teleport({ x: c.x + 25, y: c.y + 1, z: c.z });
      await test.idle(15);
      const rescued = horizontal(player, c);
      note(test, `${CLS}:edge_pushes_players_and_hikers_back`, `edge ${EDGE}: player ${before.player.toFixed(2)} -> ${after.player.toFixed(2)} blocks out in 1.5 s, hiker ${before.hiker.toFixed(2)} -> ${after.hiker.toFixed(2)}; teleported 25 out -> ${rescued.toFixed(2)}`);
      expect(after.player < before.player - 1, `a player past the edge should be pushed back in (${before.player} -> ${after.player})`);
      expect(after.hiker < before.hiker - 1, `a hiker past the edge should be pushed back in (${before.hiker} -> ${after.hiker})`);
      expect(rescued < EDGE + 1, `a player far past the edge should be put back inside (${rescued})`);
      hiker.remove();
    } finally {
      hook(test, "map off");
    }
  },
  { batch: "emberwood_map_edge" },
);

gametest(
  CLS,
  "starts_by_itself_and_hides_hikers_at_their_hideouts",
  async (test) => {
    const rules = world.gameRules;
    const saved = { cycle: rules.doDayLightCycle, keep: rules.keepInventory, respawn: rules.doImmediateRespawn, sleep: rules.playersSleepingPercentage };
    const y = standY(test);
    const mid = test.worldBlockLocation({ x: 6, y, z: 6 });
    // Hideouts in the test's corners (world x z), lumberjack, gardener, guard, hunter.
    const spots = [
      { x: 1, z: 1 },
      { x: 11, z: 1 },
      { x: 1, z: 11 },
      { x: 11, z: 11 },
    ].map((s) => test.worldBlockLocation({ x: s.x, y, z: s.z }));
    hook(test, "stop");
    hook(test, `radii ${TEST_RADII.join(" ")}`);
    try {
      await test.idle(2);
      const before = campScore("started");
      hook(test, `map ${mid.x} ${mid.y} ${mid.z} 60 1 ${spots.map((s) => `${s.x} ${s.z}`).join(" ")}`);
      await test.idle(30);
      const alone = campScore("started");
      test.spawnSimulatedPlayer({ x: 3, y, z: 3 }, "ember_first", GameMode.Survival);
      let ticks = 0;
      while (campScore("started") !== 1 && ticks < 100) {
        await test.idle(5);
        ticks += 5;
      }
      await test.idle(20);
      const ember = test.getDimension().getBlock(mid)?.typeId;
      const found = JOBS.map((job, i) => {
        const e = hikersOf(test, job)[0];
        return e ? Math.hypot(e.location.x - (spots[i].x + 0.5), e.location.z - (spots[i].z + 0.5)) : -1;
      });
      note(test, `${CLS}:starts_by_itself_and_hides_hikers_at_their_hideouts`, `started before ${before}, with the map and nobody there ${alone}, ${ticks} ticks after a player came ${campScore("started")}; block in the middle ${ember}; hikers from their hideouts: ${found.map((d) => d.toFixed(2)).join(", ")}`);
      expect(alone === 0, "a Hushwood with nobody in it should wait");
      expect(campScore("started") === 1 && ember === "ember:ember", `the game should start by itself with the camp in the middle once a player is there (started ${campScore("started")}, ${ember})`);
      expect(found.every((d) => d >= 0 && d < 1.5), `each lost hiker should wait at its own hideout (${found.join(", ")})`);
    } finally {
      for (const h of ["stop", "map off"]) hook(test, h);
      for (const job of JOBS) for (const e of hikersOf(test, job)) e.remove();
      Object.assign(rules, { doDayLightCycle: saved.cycle, keepInventory: saved.keep, doImmediateRespawn: saved.respawn, playersSleepingPercentage: saved.sleep });
    }
  },
  { batch: "emberwood_map_autostart", maxTicks: 300 },
);

gametest(
  CLS,
  "mossmaw_raiders_and_hikers_stay_inside_the_map",
  async (test) => {
    const EDGE = 26;
    await withCamp(
      test,
      async (camp) => {
        const c = { x: camp.x + 0.5, y: camp.y, z: camp.z + 0.5 };
        await test.idle(10);
        const dim = test.getDimension();
        const hikers = JOBS.map((job) => hikersOf(test, job)[0]).filter((e): e is Entity => e !== undefined);
        const hikerOut = hikers.map((e) => horizontal(e, c));
        hook(test, "raid 10 30");
        hook(test, "dusk");
        await test.idle(80);
        const mossmaws = dim.getEntities({ type: "ember:mossmaw" }).map((e) => horizontal(e, c));
        const raiders = dim.getEntities({ tags: ["ember_raider"] }).map((e) => horizontal(e, c));
        note(
          test,
          `${CLS}:mossmaw_raiders_and_hikers_stay_inside_the_map`,
          `edge ${EDGE}: hikers ${hikerOut.map((d) => d.toFixed(1)).join(", ")}; Mossmaw ${mossmaws.map((d) => d.toFixed(1)).join(", ")}; raiders ${raiders.map((d) => d.toFixed(1)).join(", ")} blocks from the middle`,
        );
        expect(hikers.length === 4 && hikerOut.every((d) => d <= EDGE), `the lost hikers should be hidden inside the edge (${hikerOut.join(", ")})`);
        expect(mossmaws.length === 1 && mossmaws.every((d) => d <= EDGE), `the Mossmaw should come out inside the edge (${mossmaws.join(", ")})`);
        expect(raiders.length >= 2 && raiders.every((d) => d <= EDGE), `raiders should come out inside the edge (${raiders.join(", ")})`);
      },
      `${EDGE} 0`,
    );
  },
  { batch: "emberwood_map_spawns", maxTicks: 300 },
);

gametest(
  CLS,
  "coal_and_stumps_grow_back_at_dawn",
  async (test) => {
    await withCamp(test, async () => {
      const y = standY(test);
      const coal = { x: 11, y, z: 11 };
      const stump = { x: 1, y, z: 11 };
      const onStone = { x: 11, y, z: 1 };
      test.setBlockType("minecraft:coal_ore", coal);
      test.setBlockType("minecraft:dirt", { x: stump.x, y: y - 1, z: stump.z });
      test.setBlockType("minecraft:oak_log", stump);
      test.setBlockType("minecraft:oak_log", { x: stump.x, y: y + 1, z: stump.z });
      test.setBlockType("minecraft:birch_log", onStone);
      const player = test.spawnSimulatedPlayer({ x: 6, y, z: 11 }, "ember_chopper", GameMode.Creative);
      await test.idle(10);
      // One block at a time: a new breakBlock stops the one before.
      const broke: boolean[] = [];
      for (const at of [coal, stump, onStone]) {
        player.lookAtBlock(at);
        broke.push(player.breakBlock(at));
        await test.idle(8);
      }
      const gone = [coal, stump, onStone].map((at) => test.getBlock(at)?.typeId);
      hook(test, "dawn");
      await test.idle(5);
      const back = [coal, stump, onStone].map((at) => test.getBlock(at)?.typeId);
      note(test, `${CLS}:coal_and_stumps_grow_back_at_dawn`, `broken ${broke.join(",")}: coal ore, oak stump, birch log on stone now ${gone.join(", ")}; after dawn ${back.join(", ")}`);
      expect(gone.every((t) => t === "minecraft:air"), `the player should have broken all three (${gone.join(", ")})`);
      expect(back[0] === "minecraft:coal_ore", `mined coal ore should come back at dawn (${back[0]})`);
      expect(back[1] === "minecraft:oak_sapling", `a cut tree's stump should get a sapling at dawn (${back[1]})`);
      expect(back[2] === "minecraft:air", `a log that didn't stand on the ground leaves no sapling (${back[2]})`);
    });
  },
  { batch: "emberwood_map_regrow", maxTicks: 300 },
);
