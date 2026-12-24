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
    hook(test, `clock ${DAY} ${NIGHT}`);
    hook(test, "raid 20 60");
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
      rules.doDayLightCycle = saved.cycle;
      rules.keepInventory = saved.keep;
      rules.doImmediateRespawn = saved.respawn;
    }
  },
  { batch: "emberwood_clock", maxTicks: 1200 },
);
