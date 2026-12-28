// Cooper City: walking a townsperson to a chosen block (Core's src/walking.ts and src/pathfind.ts; the entity's
// furn:walking group is in Cooper City Life). The tests can't call Core's walkTo(), so they send the script event
// furn:walk_to, which Core answers by tagging the walker furn_walk_done or furn_walk_failed when the walk is over.
// The way-finding rules themselves (corners, steps, drops) are in tools/test/cooper-city-walking.test.mjs.
// What a script can't see stays an in-game check: whether the legs swing while the script pushes, and how a hop looks.
import { BlockVolume, GameMode, system, type Entity, type Vector3 } from "@minecraft/server";
import { Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-walking";
/** The walks run apart from the other tests: nobody else's simulated player may be near (see the fallback test). */
const BATCH = "cooper-city-walking";
/** The walk past the end of the leash builds outside its structure and needs a player to keep that loaded. */
const FAR_BATCH = "cooper-city-walking-far";
const PERSON = "furn:townsperson";
const DOOR = "furn:front_door_red";
const STONE = "minecraft:stone";
/** Core's tunables (walking.ts): there within this many blocks of the middle of the target block; blocks per tick. */
const REACH = 0.4;
const WALK_SPEED = 0.1;
/** Core's tunables (townspeople.ts): how often workers are checked (ticks), and how far from work is always too far (blocks). */
const WORK_CHECK_TICKS = 40;
const WORK_FAR_RANGE = 24;
const WALKING_TAG = "furn_walking";
const DONE_TAG = "furn_walk_done";
const FAILED_TAG = "furn_walk_failed";

/** Stone (or another block) in a box of the test's own coordinates; cells that are it already are left alone. */
function box(test: Test, from: Vector3, to: Vector3, block = STONE): void {
  for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++)
    for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++)
      for (let z = Math.min(from.z, to.z); z <= Math.max(from.z, to.z); z++) if (test.getBlock({ x, y, z }).typeId !== block) test.setBlockType(block, { x, y, z });
}

/** Tells Core to walk somebody to a block of this test (furn:walk_to). */
function send(test: Test, person: Entity, target: Vector3, extra: Record<string, number> = {}): void {
  system.sendScriptEvent("furn:walk_to", JSON.stringify({ id: person.id, ...test.worldBlockLocation(target), ...extra }));
}
/** How far (blocks, flat) somebody is from the middle of a block of this test. */
function off(test: Test, person: Entity, block: Vector3): number {
  const spot = test.worldBlockLocation(block);
  return Math.hypot(person.location.x - (spot.x + 0.5), person.location.z - (spot.z + 0.5));
}

interface Watched {
  /** true: Core said it arrived; false: Core said it failed; undefined: no answer in time. */
  arrived: boolean | undefined;
  ticks: number;
  /** Blocks walked (flat, summed every 2 ticks), the biggest move in 2 ticks (a teleport shows as a jump), and the highest the feet got (test y). */
  walked: number;
  jump: number;
  top: number;
  /** Where it was when the answer was seen (afterwards it wanders again, and others push it). */
  at: Vector3;
}
/** How far (blocks, flat) a place in the world is from the middle of a block of this test. */
function offBlock(test: Test, at: Vector3, block: Vector3): number {
  const spot = test.worldBlockLocation(block);
  return Math.hypot(at.x - (spot.x + 0.5), at.z - (spot.z + 0.5));
}
/** Watches walkers until Core has answered for every one (or maxTicks are over). */
async function watch(test: Test, people: Entity[], maxTicks: number, each?: (tick: number) => void): Promise<Watched[]> {
  const seen: Watched[] = people.map((p) => ({ arrived: undefined, ticks: -1, walked: 0, jump: 0, top: -99, at: p.location }));
  const last = people.map((p) => p.location);
  for (let tick = 2; tick <= maxTicks && seen.some((s) => s.arrived === undefined); tick += 2) {
    await test.idle(2);
    people.forEach((person, i) => {
      const s = seen[i]!;
      if (s.arrived !== undefined || !person.isValid) return;
      const at = person.location;
      s.at = at;
      if (person.hasTag(DONE_TAG)) s.arrived = true;
      else if (person.hasTag(FAILED_TAG)) s.arrived = false;
      if (s.arrived !== undefined) return void (s.ticks = tick); // what moves it from now on isn't the walk
      const moved = Math.hypot(at.x - last[i]!.x, at.z - last[i]!.z);
      s.walked += moved;
      s.jump = Math.max(s.jump, moved);
      s.top = Math.max(s.top, test.relativeLocation(at).y);
      last[i] = at;
    });
    each?.(tick);
  }
  return seen;
}
const said = (w: Watched): string => (w.arrived === undefined ? "no answer" : `${w.arrived ? "arrived" : "failed"} after ${(w.ticks / 20).toFixed(1)} s`);

/** What Core's walking has cost so far (furn:walk_stats -> furn:walk_stats_state). */
interface Stats {
  walkers: number;
  steerMs: number;
  steerTicks: number;
  planMs: number;
  plans: number;
  planMaxMs: number;
}
let lastStats: Stats | undefined;
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:walk_stats_state") lastStats = JSON.parse(e.message) as Stats;
  },
  { namespaces: ["furn"] },
);
async function stats(test: Test): Promise<Stats> {
  lastStats = undefined;
  system.sendScriptEvent("furn:walk_stats", "");
  for (let i = 0; i < 10 && !lastStats; i++) await test.idle(1);
  expect(lastStats !== undefined, "Core didn't answer furn:walk_stats");
  return lastStats!;
}

// ===== a long way: about 40 blocks, round two walls, over a platform, up two steps and down a drop =====
gametest(
  CLS,
  "walks_40_blocks_over_steps",
  async (test) => {
    const id = `${CLS}:walks_40_blocks_over_steps`;
    const y = standY(test);
    // Three lanes across the floor (z 0-3, 5-7, 9-12), joined at alternating ends.
    box(test, { x: 0, y, z: 4 }, { x: 11, y: y + 3, z: 4 });
    box(test, { x: 1, y, z: 8 }, { x: 12, y: y + 3, z: 8 });
    // Lane 2: a platform one block high, the whole width. Lane 3: a step, a second step, then a drop of two.
    box(test, { x: 4, y, z: 5 }, { x: 8, y, z: 7 });
    box(test, { x: 3, y, z: 9 }, { x: 6, y, z: 12 });
    box(test, { x: 4, y: y + 1, z: 9 }, { x: 6, y: y + 1, z: 12 });
    const start = { x: 0, y, z: 1 }, target = { x: 11, y, z: 11 };
    const person = test.spawn(PERSON, start);
    await test.idle(10);
    const before = await stats(test);
    send(test, person, target);
    await test.idle(2);
    const tagged = person.hasTag(WALKING_TAG);
    const [w] = await watch(test, [person], 900);
    const after = await stats(test);
    const end = offBlock(test, w!.at, target);
    const speed = w!.ticks > 0 ? (w!.walked / w!.ticks) * 20 : 0;
    note(
      test,
      id,
      `${said(w!)}: walked ${w!.walked.toFixed(1)} blocks (${speed.toFixed(2)} blocks/s), feet up to ${(w!.top - y).toFixed(1)} above the floor, biggest move in 2 ticks ${w!.jump.toFixed(2)}, stopped ${end.toFixed(2)} from the middle of the target block; ` +
        `finding the way took ${(after.planMs - before.planMs).toFixed(0)} ms of script in ${after.plans - before.plans} searches by all walkers of this batch (longest so far ${after.planMaxMs} ms)`,
    );
    person.remove();
    expect(tagged, "a walker doesn't carry the furn_walking tag while it walks");
    expect(w!.arrived === true, `the townsperson ${said(w!)} (${end.toFixed(1)} blocks from the target)`);
    expect(end <= REACH + 0.05, `it stopped ${end.toFixed(2)} blocks from the middle of the target block (reach ${REACH})`);
    expect(w!.walked >= 36, `it only walked ${w!.walked.toFixed(1)} blocks: the course is about 40`);
    expect(w!.top - y >= 1.9, `its feet never got higher than ${(w!.top - y).toFixed(1)}: it didn't climb the two steps`);
    expect(w!.jump < 1, `it moved ${w!.jump.toFixed(2)} blocks in 2 ticks: that is a teleport, not a walk`);
    // 2 blocks a second, less the hops and corners: measured 1.83. Faster than the push means its own strolling is
    // still on and adds to it (measured 2.55 without the entity's furn:walking group).
    expect(speed > (WALK_SPEED * 20) / 2, `it walked at ${speed.toFixed(2)} blocks/s, under half of ${WALK_SPEED * 20}`);
    expect(speed < WALK_SPEED * 20 * 1.1, `it walked at ${speed.toFixed(2)} blocks/s, faster than the ${WALK_SPEED * 20} the script pushes: its own strolling is still on (the furn:walking group)`);
  },
  { maxTicks: 1000, batch: BATCH },
);

// ===== a house with the door at the back: round the house, open the door, in; the room is two blocks high =====
gametest(
  CLS,
  "walks_round_a_house_and_in_through_the_back_door",
  async (test) => {
    const id = `${CLS}:walks_round_a_house_and_in_through_the_back_door`;
    const y = standY(test);
    // Walls x 4..8, z 3..8, two high, a roof on top: inside 3 x 4 and two blocks high. The front (z 3) has no door.
    box(test, { x: 4, y, z: 3 }, { x: 8, y: y + 2, z: 8 });
    box(test, { x: 5, y, z: 4 }, { x: 7, y: y + 1, z: 7 }, "minecraft:air");
    box(test, { x: 6, y, z: 8 }, { x: 6, y: y + 1, z: 8 }, "minecraft:air");
    test.setBlockType(DOOR, { x: 6, y, z: 8 });
    await test.idle(5);
    const open = (up: number): unknown => test.getBlock({ x: 6, y: y + up, z: 8 }).permutation.getState("furn:open" as never);
    expect(test.getBlock({ x: 6, y: y + 1, z: 8 }).typeId === DOOR && open(0) === 0 && open(1) === 0, "the closed two-block door isn't there");
    const target = { x: 6, y, z: 4 }; // inside, by the front wall
    const person = test.spawn(PERSON, { x: 6, y, z: 0 });
    await test.idle(10);
    send(test, person, target);
    let opened = -1, both = false;
    const [w] = await watch(test, [person], 500, (tick) => {
      if (opened < 0 && open(0) === 1) {
        opened = tick;
        both = open(1) === 1;
      }
    });
    const end = off(test, person, target);
    const inside = test.relativeLocation(person.location);
    let closed = -1;
    for (let tick = 2; tick <= 100 && closed < 0; tick += 2) {
      await test.idle(2);
      if (open(0) === 0 && open(1) === 0) closed = tick;
    }
    const s = (t: number, what: string): string => (t < 0 ? "never" : `${(t / 20).toFixed(1)} s ${what}`);
    note(test, id, `${said(w!)}: walked ${w!.walked.toFixed(1)} blocks round the house, the back door opened ${s(opened, "after the start")} (both halves: ${both}), it stopped ${end.toFixed(2)} from the middle of the target block inside (room 2 high), the door closed ${s(closed, "after it arrived")}`);
    person.remove();
    expect(w!.arrived === true, `the townsperson ${said(w!)} (${end.toFixed(1)} blocks from the target inside the house)`);
    expect(opened >= 0 && both, opened < 0 ? "the walker never opened the back door" : "only the bottom half of the door opened");
    expect(end <= REACH + 0.05 && inside.x > 5 && inside.x < 8 && inside.z > 4 && inside.z < 8, `it is not inside the house: ${inside.x.toFixed(1)}, ${inside.z.toFixed(1)}`);
    expect(w!.jump < 1, `it moved ${w!.jump.toFixed(2)} blocks in 2 ticks: that is a teleport, not a walk`);
    expect(w!.walked > 15, `it only walked ${w!.walked.toFixed(1)} blocks: round the house is about 20`);
    expect(closed >= 0, "the door never closed behind the walker");
  },
  { maxTicks: 800, batch: BATCH },
);

// ===== a tunnel two blocks high =====
gametest(
  CLS,
  "walks_through_a_room_two_blocks_high",
  async (test) => {
    const id = `${CLS}:walks_through_a_room_two_blocks_high`;
    const y = standY(test);
    // A block of stone across the whole floor, 5 thick and 3 high, with one tunnel through it: 1 wide, 2 high.
    box(test, { x: 4, y, z: 0 }, { x: 8, y: y + 2, z: 12 });
    box(test, { x: 4, y, z: 9 }, { x: 8, y: y + 1, z: 9 }, "minecraft:air");
    const target = { x: 11, y, z: 3 };
    const person = test.spawn(PERSON, { x: 1, y, z: 3 });
    await test.idle(10);
    send(test, person, target);
    let inTunnel = false;
    const [w] = await watch(test, [person], 400, () => {
      const at = test.relativeLocation(person.location);
      if (at.x > 5 && at.x < 8 && Math.abs(at.z - 9.5) < 0.5 && at.y < y + 0.5) inTunnel = true;
    });
    const end = off(test, person, target);
    note(test, id, `${said(w!)}: walked ${w!.walked.toFixed(1)} blocks, through the tunnel: ${inTunnel}, stopped ${end.toFixed(2)} from the middle of the target block`);
    person.remove();
    expect(w!.arrived === true, `the townsperson ${said(w!)} (${end.toFixed(1)} blocks from the target)`);
    expect(inTunnel && w!.jump < 1, "it didn't walk through the tunnel");
    expect(end <= REACH + 0.05, `it stopped ${end.toFixed(2)} blocks from the middle of the target block`);
  },
  { maxTicks: 600, batch: BATCH },
);

// ===== five at once, their ways crossing =====
gametest(
  CLS,
  "five_walk_at_once_each_to_its_own_block",
  async (test) => {
    const id = `${CLS}:five_walk_at_once_each_to_its_own_block`;
    const y = standY(test);
    const people: Entity[] = [];
    const targets: Vector3[] = [];
    for (let i = 0; i < 5; i++) {
      people.push(test.spawn(PERSON, { x: 2 + 2 * i, y, z: 1 }));
      targets.push({ x: 10 - 2 * i, y, z: 11 });
    }
    await test.idle(10);
    const before = await stats(test);
    people.forEach((p, i) => send(test, p, targets[i]!));
    const seen = await watch(test, people, 500);
    const after = await stats(test);
    const ends = seen.map((s, i) => offBlock(test, s.at, targets[i]!));
    const ticks = Math.max(1, after.steerTicks - before.steerTicks);
    note(
      test,
      id,
      `${seen.filter((s) => s.arrived === true).length} of 5 arrived (${seen.map(said).join(", ")}) after walking ${seen.map((s) => s.walked.toFixed(1)).join(" / ")} blocks, ${ends.map((e) => e.toFixed(2)).join(" / ")} from the middle of their own blocks; ` +
        `steering every walker of this batch took ${((after.steerMs - before.steerMs) / ticks).toFixed(3)} ms of script a tick`,
    );
    for (const p of people) p.remove();
    seen.forEach((s, i) => expect(s.arrived === true, `walker ${i} ${said(s)} (${ends[i]!.toFixed(1)} blocks from its block)`));
    ends.forEach((e, i) => expect(e <= REACH + 0.05, `walker ${i} stopped ${e.toFixed(2)} blocks from the middle of its block`));
    // Walked, not put there: with no player near, a walker that can't get on is teleported to its block.
    seen.forEach((s, i) => expect(s.walked > 9 && s.jump < 1, `walker ${i} walked ${s.walked.toFixed(1)} blocks of at least 10 (biggest move in 2 ticks ${s.jump.toFixed(1)}): it was put there`));
  },
  { maxTicks: 700, batch: BATCH },
);

// ===== there is there: it stops, lets go, and a wider reach stops sooner =====
gametest(
  CLS,
  "stops_within_reach_and_stays",
  async (test) => {
    const id = `${CLS}:stops_within_reach_and_stays`;
    const y = standY(test);
    const target = { x: 10, y, z: 6 };
    const person = test.spawn(PERSON, { x: 2, y, z: 6 });
    const wide = test.spawn(PERSON, { x: 2, y, z: 2 });
    const wideTarget = { x: 10, y, z: 2 };
    await test.idle(10);
    send(test, person, target);
    send(test, wide, wideTarget, { reach: 2 });
    await test.idle(4);
    const walking = person.hasTag(WALKING_TAG) && wide.hasTag(WALKING_TAG);
    // Once there they can't stroll off (their own wandering is back on at once), but a script that kept pushing,
    // or a walker still sliding, would move them all the same.
    const [w, ww] = await watch(test, [person, wide], 300, () => {
      for (const p of [person, wide]) if (p.hasTag(DONE_TAG) && !p.getEffect("slowness")) p.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    });
    const atStop = [offBlock(test, w!.at, target), offBlock(test, ww!.at, wideTarget)];
    const letGo = !person.hasTag(WALKING_TAG) && !wide.hasTag(WALKING_TAG);
    await test.idle(40);
    const later = [off(test, person, target), off(test, wide, wideTarget)];
    note(test, id, `${said(w!)}, ${atStop[0]!.toFixed(2)} blocks from the middle of the target block, ${later[0]!.toFixed(2)} two seconds later; with a reach of 2: ${said(ww!)}, ${atStop[1]!.toFixed(2)} blocks away, ${later[1]!.toFixed(2)} two seconds later`);
    person.remove();
    wide.remove();
    expect(walking, "a walker doesn't carry the furn_walking tag while it walks");
    expect(w!.arrived === true && ww!.arrived === true, `the walkers: ${said(w!)}, ${said(ww!)}`);
    expect(letGo, "the furn_walking tag is still there after the walk");
    expect(atStop[0]! <= REACH + 0.05, `it stopped ${atStop[0]!.toFixed(2)} blocks from the middle of the target block (reach ${REACH})`);
    expect(later[0]! <= REACH + 0.1, `two seconds after it arrived it is ${later[0]!.toFixed(2)} blocks from the target`);
    expect(atStop[1]! <= 2.05 && atStop[1]! > 1.5, `with a reach of 2 it stopped ${atStop[1]!.toFixed(2)} blocks away`);
    expect(later[1]! <= 2.15, `two seconds after it arrived the reach-2 walker is ${later[1]!.toFixed(2)} blocks from its target`);
    expect(ww!.ticks < w!.ticks, "the walker with the wider reach didn't stop sooner");
  },
  { maxTicks: 500, batch: BATCH },
);

// ===== afterwards they wander again, kids too (and a kid's own quicker stroll doesn't carry it off the way) =====
gametest(
  CLS,
  "wanders_again_after_a_walk",
  async (test) => {
    const id = `${CLS}:wanders_again_after_a_walk`;
    const y = standY(test);
    const targets = [{ x: 10, y, z: 10 }, { x: 10, y, z: 2 }];
    const kid = test.spawn(PERSON, { x: 2, y, z: 2 });
    kid.triggerEvent("furn:spawn_kid");
    const adult = test.spawn(PERSON, { x: 2, y, z: 10 });
    const both = [kid, adult];
    await test.idle(10);
    expect(kid.getProperty("furn:kid") === true, "the kid isn't a kid");
    both.forEach((p, i) => send(test, p, targets[i]!));
    const seen = await watch(test, both, 400);
    const ends = seen.map((s, i) => offBlock(test, s.at, targets[i]!));
    // Their own wandering is back (the entity's furn:wandering groups): within 30 s both have strolled off.
    const wandered = [-1, -1], far = [0, 0];
    for (let tick = 2; tick <= 600 && wandered.some((w) => w < 0); tick += 2) {
      await test.idle(2);
      both.forEach((p, i) => {
        far[i] = Math.max(far[i]!, off(test, p, targets[i]!));
        if (wandered[i]! < 0 && far[i]! > 2) wandered[i] = tick;
      });
    }
    const then = (i: number): string => (wandered[i]! < 0 ? `never strolled off (${far[i]!.toFixed(1)} blocks in 30 s)` : `strolled off again ${(wandered[i]! / 20).toFixed(1)} s later`);
    note(test, id, `a kid ${said(seen[0]!)}, walked ${seen[0]!.walked.toFixed(1)} blocks, stopped ${ends[0]!.toFixed(2)} from the middle of the target block, then ${then(0)}; a grown-up ${said(seen[1]!)}, walked ${seen[1]!.walked.toFixed(1)} blocks, then ${then(1)}`);
    for (const p of both) p.remove();
    seen.forEach((s, i) => expect(s.arrived === true && ends[i]! <= REACH + 0.05, `${i === 0 ? "the kid" : "the grown-up"} ${said(s)}, ${ends[i]!.toFixed(2)} blocks from the target`));
    seen.forEach((s, i) => expect(s.walked < 16 && s.walked > 10, `${i === 0 ? "the kid" : "the grown-up"} walked ${s.walked.toFixed(1)} blocks for a way of 11: its own stroll carried it off, or it was put there`));
    expect(wandered[0]! >= 0, `after the walk the kid ${then(0)}: its wandering didn't come back`);
    expect(wandered[1]! >= 0, `after the walk the grown-up ${then(1)}: its wandering didn't come back`);
  },
  { maxTicks: 1200, batch: BATCH },
);

// ===== no way there: it fails while somebody watches, and is put there when nobody does =====
gametest(
  CLS,
  "no_way_fails_when_watched_and_teleports_when_not",
  async (test) => {
    const id = `${CLS}:no_way_fails_when_watched_and_teleports_when_not`;
    const y = standY(test);
    // A sealed stone box round the target, and a rim round the floor so the search can't leave the test.
    const target = { x: 6, y, z: 9 };
    box(test, { x: 5, y, z: 8 }, { x: 7, y: y + 2, z: 10 });
    box(test, target, { ...target, y: y + 1 }, "minecraft:air");
    for (const [a, b] of [[{ x: 0, z: 0 }, { x: 12, z: 0 }], [{ x: 0, z: 12 }, { x: 12, z: 12 }], [{ x: 0, z: 0 }, { x: 0, z: 12 }], [{ x: 12, z: 0 }, { x: 12, z: 12 }]] as const) box(test, { ...a, y }, { ...b, y: y + 3 });
    const person = test.spawn(PERSON, { x: 6, y, z: 3 });
    const player = test.spawnSimulatedPlayer({ x: 3, y, z: 3 }, "watcher", GameMode.Creative);
    await test.idle(10);
    send(test, person, target);
    const [watched] = await watch(test, [person], 300);
    const outside = off(test, person, target);
    const letGo = !person.hasTag(WALKING_TAG);
    // Nobody near any more (this batch has no other players): now the walker is put there.
    test.removeSimulatedPlayer(player);
    await test.idle(10);
    send(test, person, target);
    const [unwatched] = await watch(test, [person], 300);
    const inside = off(test, person, target);
    note(test, id, `a sealed box with a player 3 blocks away: ${said(watched!)}, the walker stayed ${outside.toFixed(1)} blocks from the target; with nobody near: ${said(unwatched!)}, ${inside.toFixed(2)} blocks from the middle of the target block (biggest move in 2 ticks ${unwatched!.jump.toFixed(1)})`);
    person.remove();
    expect(watched!.arrived === false, `walking into a sealed box with a player watching: ${said(watched!)} (it should fail)`);
    expect(outside > 1.5, `the walker is ${outside.toFixed(1)} blocks from the target in the sealed box: it was teleported in front of a player`);
    expect(letGo, "the furn_walking tag is still there after the failed walk");
    expect(unwatched!.arrived === true && inside < 0.3, `with nobody watching: ${said(unwatched!)}, ${inside.toFixed(1)} blocks from the target (it should be put there)`);
  },
  { maxTicks: 800, batch: BATCH },
);

// ===== the newest walk counts, and a walk can be stopped =====
gametest(
  CLS,
  "a_new_walk_replaces_the_old_one_and_stop_stops",
  async (test) => {
    const id = `${CLS}:a_new_walk_replaces_the_old_one_and_stop_stops`;
    const y = standY(test);
    const first = { x: 11, y, z: 2 }, second = { x: 2, y, z: 11 };
    const person = test.spawn(PERSON, { x: 2, y, z: 2 });
    const stopped = test.spawn(PERSON, { x: 2, y, z: 6 });
    await test.idle(10);
    send(test, person, first);
    send(test, stopped, { x: 11, y, z: 6 });
    await test.idle(40);
    const onTheWay = off(test, person, first);
    send(test, person, second);
    system.sendScriptEvent("furn:walk_stop", JSON.stringify({ id: stopped.id }));
    await test.idle(4);
    const stopAnswer = stopped.hasTag(FAILED_TAG) && !stopped.hasTag(WALKING_TAG);
    const noOldAnswer = !person.hasTag(FAILED_TAG) && !person.hasTag(DONE_TAG) && person.hasTag(WALKING_TAG);
    stopped.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    const stoppedAt = stopped.location;
    const [w] = await watch(test, [person], 400);
    const slid = Math.hypot(stopped.location.x - stoppedAt.x, stopped.location.z - stoppedAt.z);
    const end = off(test, person, second);
    note(test, id, `2 s into a walk (${onTheWay.toFixed(1)} blocks to go) sent somewhere else: ${said(w!)}, ${end.toFixed(2)} blocks from the second target; a walk stopped after 2 s: answered failed ${stopAnswer}, moved ${slid.toFixed(2)} blocks afterwards`);
    person.remove();
    stopped.remove();
    expect(onTheWay < 8 && onTheWay > 2, `after 2 s the first walk had ${onTheWay.toFixed(1)} blocks to go (9 at the start)`);
    expect(noOldAnswer, "the replaced walk's failure was tagged on the walker, or it stopped walking");
    expect(w!.arrived === true && end <= REACH + 0.05, `the second walk ${said(w!)}, ${end.toFixed(2)} blocks from its target`);
    expect(stopAnswer, "a stopped walk isn't answered with furn_walk_failed, or the walker still has the furn_walking tag");
    expect(slid < 0.3, `the stopped walker moved ${slid.toFixed(2)} blocks after it was stopped`);
  },
  { maxTicks: 600, batch: BATCH },
);

// ===== workers: the leash (they are put back when further than 24 blocks from work) leaves a walker alone =====
const KIT_BUILT = "furn:kit_built";
gametest(
  CLS,
  "leash_leaves_a_walking_worker_alone",
  async (test) => {
    const id = `${CLS}:leash_leaves_a_walking_worker_alone`;
    const y = standY(test);
    const dimension = test.getDimension();
    // A walkway out of the structure: 18 more blocks of floor along x, 5 wide. A player in the middle keeps it loaded.
    const walkway = new BlockVolume(test.worldBlockLocation({ x: 13, y: y - 1, z: 4 }), test.worldBlockLocation({ x: 30, y: y - 1, z: 8 }));
    const player = test.spawnSimulatedPlayer({ x: 12, y, z: 3 }, "far", GameMode.Creative);
    await test.idle(20);
    dimension.fillBlocks(walkway, STONE);
    try {
      const spot = { x: 1, y, z: 6 }, target = { x: 28, y, z: 6 };
      const neighbourTarget = { x: 28, y, z: 7 };
      system.sendScriptEvent(KIT_BUILT, JSON.stringify({ blueprint: "grocery_store", dimension: dimension.id, kit: test.worldBlockLocation({ x: 1, y, z: 2 }), facing: "north", job: "grocer", worker: test.worldBlockLocation(spot) }));
      await test.idle(5);
      const grocer = dimension.getEntities({ type: PERSON, location: test.worldLocation({ x: 1.5, y, z: 6.5 }), maxDistance: 2 })[0];
      expect(grocer !== undefined, "the finished grocery store brought no grocer");
      // For comparison, somebody without a workplace walks the same way.
      const neighbour = test.spawn(PERSON, { x: 1, y, z: 8 });
      const neighbourHome = { x: 1, y, z: 8 };
      await test.idle(10);
      send(test, grocer!, target);
      send(test, neighbour, neighbourTarget);
      let back = 0, farthest = 0, was = off(test, grocer!, spot), frozen = false;
      const [w, n] = await watch(test, [grocer!, neighbour], 500, () => {
        if (!grocer!.isValid) return;
        if (grocer!.hasTag(DONE_TAG) || grocer!.hasTag(FAILED_TAG)) {
          // Held where the walk ended: otherwise its own home pull can walk it back under WORK_FAR_RANGE before the
          // next leash check, and with the player in sight the leash then rightly leaves it (seen: 15.5 blocks off).
          if (!frozen) grocer!.addEffect("slowness", 400, { amplifier: 255, showParticles: false });
          frozen = true;
          return;
        }
        const now = off(test, grocer!, spot);
        back = Math.max(back, was - now);
        farthest = Math.max(farthest, now);
        was = now;
      });
      // (How far it got is measured during the walk: the leash can have it back in the very tick it arrives.)
      // The walk is over: now the leash has it again (further than WORK_FAR_RANGE: put back whoever is looking).
      let home = -1;
      // Three leash checks.
      for (let tick = 2; tick <= WORK_CHECK_TICKS * 3 + 10 && home < 0; tick += 2) {
        await test.idle(2);
        if (grocer!.isValid && off(test, grocer!, spot) < 0.6) home = tick;
      }
      const after = grocer!.isValid ? `${off(test, grocer!, spot).toFixed(1)} blocks from work` : "gone (moved out?)";
      const neighbourEnd = offBlock(test, n!.at, neighbourTarget);
      const fromHome = offBlock(test, n!.at, neighbourHome);
      await test.idle(160);
      const fromHomeLater = off(test, neighbour, neighbourHome);
      note(
        test,
        id,
        `a grocer sent 27 blocks from work (the leash is ${WORK_FAR_RANGE}): ${said(w!)}, walked ${w!.walked.toFixed(1)} blocks, got ${farthest.toFixed(1)} blocks from work, was never moved back more than ${back.toFixed(2)} blocks on the way; ` +
          `after the walk the leash ${home < 0 ? "never put it back" : `had it back at work within ${(home / 20).toFixed(1)} s`}. A townsperson without a workplace on the same way: ${said(n!)}, ${neighbourEnd.toFixed(2)} blocks from the middle of its target block, ${fromHome.toFixed(1)} blocks from where it spawned then and ${fromHomeLater.toFixed(1)} about 12 s later`,
      );
      if (grocer!.isValid) grocer!.remove();
      neighbour.remove();
      expect(w!.arrived === true, `the grocer ${said(w!)}: it got ${farthest.toFixed(1)} blocks from work and was moved back ${back.toFixed(1)} blocks on the way`);
      expect(farthest > WORK_FAR_RANGE + 1.5, `the grocer only got ${farthest.toFixed(1)} blocks from work`);
      expect(back < 1 && w!.jump < 1, `the walking grocer was moved back ${back.toFixed(1)} blocks (biggest move in 2 ticks ${w!.jump.toFixed(1)})`);
      expect(home >= 0, `after the walk the leash didn't put the grocer back at work (it is ${after}): this test proves nothing about the leash`);
      expect(n!.arrived === true, `the townsperson without a workplace ${said(n!)}`);
    } finally {
      test.removeSimulatedPlayer(player);
      dimension.fillBlocks(walkway, "minecraft:air");
    }
  },
  { maxTicks: 1000, batch: FAR_BATCH, padding: 40 },
);
