// Cooper City Life: the townspeople (furn:townsperson, run by Core's script in townspeople.ts) and the Cooper Coin.
// What a script can't see stays an in-game check: the skins and model, the walking animation, the chat line itself
// (another pack can't read a player's chat; the tap test sees the townsperson turn to the player instead), the heart,
// vanilla doors, and whether everybody nearby gets the chat line (16 blocks; the same reason).
import { Direction, EntityComponentTypes, GameMode, ItemStack, type Entity, type EntityVariantComponent, type Vector3 } from "@minecraft/server";
import { Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-life";
const PERSON = "furn:townsperson";
const EGG = "furn:townsperson_spawn_egg";
const COIN = "furn:cooper_coin";
const WAVE = "furn:goodbye_wave";
/** A front door of Cooper City Building (2 blocks high; Core's script fills in the top half). */
const DOOR = "furn:front_door_red";
/** Number of looks (skins): the minecraft:variant values 0 .. LOOKS - 1. tools/test/cooper-city-life.test.mjs checks the packs agree. */
const LOOKS = 12;

const healthOf = (e: Entity): number => e.getComponent(EntityComponentTypes.Health)!.currentValue;
const lookOf = (e: Entity): number => (e.getComponent(EntityComponentTypes.Variant) as EntityVariantComponent | undefined)?.value ?? -1;
/** The townspeople of this test only (tests run side by side, 13 blocks apart). */
function people(test: Test): Entity[] {
  return test.getDimension().getEntities({ type: PERSON, location: test.worldLocation({ x: 6.5, y: standY(test), z: 6.5 }), maxDistance: 9 });
}
/** The yaw (degrees, 0 = south, 90 = west) that looks from one place to another. */
/**
 * A townsperson that stays where it is put. GameTest's spawnWithoutBehaviors refuses custom entities
 * ("onlyWorksWithMobs", BDS 1.26.71), so it keeps its behaviours and is slowed to a stop instead; it can still turn.
 */
function still(test: Test, at: Vector3): Entity {
  const person = test.spawn(PERSON, at);
  person.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
  return person;
}
const yawTo = (from: Vector3, to: Vector3): number => (Math.atan2(-(to.x - from.x), to.z - from.z) * 180) / Math.PI;
const angleBetween = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

gametest(CLS, "spawn_egg_spawns_a_named_townsperson", async (test) => {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 6, y, z: 9 }, "egg", GameMode.Creative);
  await test.idle(5);
  expect(people(test).length === 0, "there is already a townsperson here");
  let egg: ItemStack | undefined;
  try {
    egg = new ItemStack(EGG);
  } catch {
    /* no such item */
  }
  expect(egg !== undefined, `there is no ${EGG} item`);
  player.setItem(egg!, 0, true);
  player.useItemInSlotOnBlock(0, { x: 6, y: y - 1, z: 6 }, Direction.Up);
  await test.idle(10);
  const spawned = people(test);
  note(test, `${CLS}:spawn_egg_spawns_a_named_townsperson`, `the egg spawned ${spawned.length}: "${spawned[0]?.nameTag ?? ""}", look ${spawned[0] ? lookOf(spawned[0]) : "-"}`);
  expect(spawned.length === 1, `using the spawn egg on the floor spawned ${spawned.length} townspeople, not 1`);
  expect(spawned[0]!.nameTag.length > 0, "the townsperson from the egg has no name");
});

gametest(
  CLS,
  "townspeople_get_names_and_looks",
  async (test) => {
    const y = standY(test);
    const crowd: Entity[] = [];
    for (let i = 0; i < 24; i++) crowd.push(still(test, { x: 2 + (i % 6) * 2, y, z: 2 + Math.floor(i / 6) * 2 }));
    await test.idle(10);
    const names = crowd.map((p) => p.nameTag);
    const looks = crowd.map(lookOf);
    note(test, `${CLS}:townspeople_get_names_and_looks`, `24 townspeople: ${new Set(names).size} different names (${names.slice(0, 6).join(", ")}, ...), ${new Set(looks).size} different looks of ${LOOKS} (${looks.join(" ")})`);
    expect(names.every((n) => /^[A-Z][a-z]+$/.test(n)), `a townsperson has no first name: ${JSON.stringify(names)}`);
    expect(new Set(names).size === names.length, `two townspeople next to each other got the same name: ${names.join(", ")}`);
    expect(looks.every((v) => Number.isInteger(v) && v >= 0 && v < LOOKS), `a look is outside 0..${LOOKS - 1}: ${looks.join(" ")}`);
    expect(new Set(looks).size >= 4, `24 townspeople have only ${new Set(looks).size} different looks: ${looks.join(" ")}`);
    // A townsperson that already has a name keeps it.
    const at = test.worldLocation({ x: 6.5, y, z: 11.5 });
    test.getDimension().runCommand(`summon ${PERSON} "Mayor Maple" ${at.x} ${at.y} ${at.z}`);
    await test.idle(10);
    const mayor = people(test).filter((p) => p.nameTag === "Mayor Maple");
    expect(mayor.length === 1, `a townsperson summoned as "Mayor Maple" is called ${people(test).filter((p) => !crowd.includes(p)).map((p) => `"${p.nameTag}"`).join(", ") || "nothing (not found)"}`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "players_cant_hurt_townspeople",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 5, y, z: 6 });
    const pig = test.spawnWithoutBehaviors("minecraft:pig", { x: 8, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 5, y, z: 8 }, "oops", GameMode.Survival);
    player.setItem(new ItemStack("minecraft:iron_sword"), 0, true);
    await test.idle(10);
    const before = { person: healthOf(person), pig: healthOf(pig), at: person.location };
    player.lookAtEntity(person);
    expect(player.attackEntity(person), "the attack on the townsperson didn't happen");
    await test.idle(15);
    player.teleport(test.worldLocation({ x: 8.5, y, z: 8.5 }));
    await test.idle(5);
    player.lookAtEntity(pig);
    expect(player.attackEntity(pig), "the attack on the pig didn't happen");
    await test.idle(15);
    // Nothing else hurts them either (falls, fire, mobs), so a town never loses anybody by accident.
    person.applyDamage(8);
    await test.idle(5);
    const lost = { person: before.person - healthOf(person), pig: before.pig - healthOf(pig) };
    const pushed = Math.hypot(person.location.x - before.at.x, person.location.z - before.at.z);
    note(test, `${CLS}:players_cant_hurt_townspeople`, `an iron sword hit took ${lost.person} from a townsperson (pushed ${pushed.toFixed(2)} blocks) and ${lost.pig} from a pig`);
    expect(lost.pig > 0, "the control pig wasn't hurt, so the hit didn't land");
    expect(lost.person === 0, `the townsperson lost ${lost.person} health`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "tap_says_hello_and_turns_to_you",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 6, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 8, y, z: 8 }, "friend", GameMode.Survival);
    await test.idle(10);
    const want = yawTo(person.location, player.location);
    player.lookAtEntity(person);
    // Measured straight away: a townsperson turns by itself too (it looks at players), but not half a turn in two ticks.
    person.setRotation({ x: 0, y: want + 180 });
    await test.idle(1);
    const before = angleBetween(person.getRotation().y, want);
    const tapped = player.interactWithEntity(person);
    await test.idle(2);
    const after = angleBetween(person.getRotation().y, want);
    // ...and it keeps looking at the player for a few seconds (the entity's furn:chatting group).
    await test.idle(38);
    const later = angleBetween(person.getRotation().y, want);
    note(test, `${CLS}:tap_says_hello_and_turns_to_you`, `tap ${tapped ? "landed" : "didn't land"}: the townsperson looked ${before.toFixed(0)} degrees away from the player before, ${after.toFixed(0)} two ticks after, ${later.toFixed(0)} two seconds after`);
    expect(before > 100, `the townsperson wasn't turned away before the tap (${before.toFixed(0)} degrees)`);
    expect(after < 15, `tapping a townsperson did nothing: it still looks ${after.toFixed(0)} degrees away from the player`);
    expect(later < 45, `the townsperson looked away again at once: ${later.toFixed(0)} degrees from the player after 2 s`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "name_tag_renames_a_townsperson",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 6, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 8 }, "namer", GameMode.Survival);
    await test.idle(10);
    const first = person.nameTag;
    const tag = new ItemStack("minecraft:name_tag");
    tag.nameTag = "Captain Cocoa";
    player.setItem(tag, 0, true);
    await test.idle(5);
    player.lookAtEntity(person);
    // Turned away first: saying hello would turn it to the player at once (see the tap test); by itself it turns 30 degrees a tick.
    const want = yawTo(person.location, player.location);
    person.setRotation({ x: 0, y: want + 180 });
    await test.idle(1);
    player.interactWithEntity(person);
    await test.idle(1);
    const away = angleBetween(person.getRotation().y, want);
    await test.idle(10);
    note(test, `${CLS}:name_tag_renames_a_townsperson`, `"${first}" is now "${person.nameTag}"; a tick after the name tag it still looked ${away.toFixed(0)} degrees away (no hello)`);
    expect(person.nameTag === "Captain Cocoa", `a name tag didn't rename the townsperson: it is called "${person.nameTag}"`);
    expect(away > 100, `naming a townsperson also made it say hello (it turned to the player: ${away.toFixed(0)} degrees away)`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "townsperson_floats_in_water",
  async (test) => {
    const y = standY(test);
    // a glass tube, 1 x 1 and 3 deep, full of water
    for (let up = 0; up < 3; up++) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) test.setBlockType("minecraft:glass", { x: 6 + dx, y: y + up, z: 6 + dz });
      test.setBlockType("minecraft:water", { x: 6, y: y + up, z: 6 });
    }
    await test.idle(10);
    const person = test.spawn(PERSON, { x: 6, y, z: 6 });
    const floor = test.worldLocation({ x: 6, y, z: 6 }).y;
    // The highest it gets in 3 s (once at the top it may climb out and walk off).
    let rose = 0;
    for (let i = 0; i < 12 && person.isValid; i++) {
      await test.idle(5);
      rose = Math.max(rose, person.location.y - floor);
    }
    note(test, `${CLS}:townsperson_floats_in_water`, `dropped to the bottom of 3 blocks of water, it swam up ${rose.toFixed(2)} blocks in 3 s`);
    expect(person.isValid, "the townsperson is gone");
    expect(rose > 1.5, `the townsperson sank: it only got ${rose.toFixed(2)} blocks above the bottom of 3 blocks of water`);
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "townsperson_wanders",
  async (test) => {
    const y = standY(test);
    const person = test.spawn(PERSON, { x: 6, y, z: 6 });
    await test.idle(5);
    const start = person.location;
    let moved = 0, ticks = 0;
    while (moved < 1 && ticks < 900) {
      await test.idle(20);
      ticks += 20;
      moved = Math.hypot(person.location.x - start.x, person.location.z - start.z);
    }
    note(test, `${CLS}:townsperson_wanders`, `walked ${moved.toFixed(1)} blocks from where it spawned within ${ticks / 20} s`);
    person.remove();
    expect(moved >= 1, `the townsperson stood still for ${ticks / 20} s`);
  },
  { maxTicks: 1000 },
);

gametest(
  CLS,
  "townsperson_job_and_removal",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 6, y, z: 6 });
    await test.idle(10);
    const job = person.getProperty("furn:job");
    expect(job === "none", `a new townsperson's furn:job is ${JSON.stringify(job)}, not "none"`);
    for (const next of ["farmer", "barista", "grocer"]) {
      person.setProperty("furn:job", next);
      await test.idle(3);
      expect(person.getProperty("furn:job") === next, `furn:job didn't become ${next}`);
    }
    // They can't be hurt, so check a grown-up can still take one away.
    const at = test.worldLocation({ x: 6.5, y, z: 6.5 });
    test.getDimension().runCommand(`kill @e[type=${PERSON},x=${at.x},y=${at.y},z=${at.z},r=3]`);
    await test.idle(40);
    note(test, `${CLS}:townsperson_job_and_removal`, `furn:job starts as "${String(job)}" and takes farmer, barista, grocer; /kill ${person.isValid ? "did NOT remove" : "removed"} the townsperson`);
    expect(!person.isValid, "/kill didn't remove the townsperson");
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "townsperson_walks_through_a_front_door",
  async (test) => {
    const y = standY(test);
    // A stone wall across the test with a closed Cooper City front door in the middle.
    for (let x = 0; x <= 12; x++) for (let up = 0; up < 3; up++) if (!(x === 6 && up < 2)) test.setBlockType("minecraft:stone", { x, y: y + up, z: 6 });
    test.setBlockType(DOOR, { x: 6, y, z: 6 });
    await test.idle(5);
    const open = (up: number): unknown => test.getBlock({ x: 6, y: y + up, z: 6 }).permutation.getState("furn:open" as never);
    expect(test.getBlock({ x: 6, y: y + 1, z: 6 }).typeId === DOOR && open(0) === 0 && open(1) === 0, "the closed two-block door isn't there");
    const person = test.spawn(PERSON, { x: 6, y, z: 3 });
    await test.idle(5);
    // Walk up to the door only (the block in front of it): going through is the townsperson's own doing.
    test.walkTo(person, { x: 6, y, z: 5 }, 1);
    const z0 = test.worldLocation({ x: 0, y, z: 0 }).z;
    let opened = -1, both = false, through = -1, closed = -1, far = 0;
    for (let tick = 2; tick <= 400 && closed < 0; tick += 2) {
      await test.idle(2);
      const z = person.location.z - z0;
      far = Math.max(far, z);
      if (opened < 0 && open(0) === 1) {
        opened = tick;
        both = open(1) === 1;
      }
      if (through < 0 && z > 7.3) through = tick;
      if (opened >= 0 && through >= 0 && open(0) === 0 && open(1) === 0) closed = tick;
    }
    person.remove();
    const s = (t: number): string => (t < 0 ? "never" : `after ${(t / 20).toFixed(1)} s`);
    note(test, `${CLS}:townsperson_walks_through_a_front_door`, `walking at a closed front door: it opened ${s(opened)} (both halves: ${both}), the townsperson was through ${s(through)} (got ${(far - 6.5).toFixed(1)} blocks past the door), the door closed again ${s(closed)}`);
    expect(opened >= 0, "the townsperson never opened the front door it walked up to");
    expect(both, "only the bottom half of the door opened");
    expect(through >= 0, `the door opened but the townsperson never walked through (it got to ${(far - 6.5).toFixed(1)} blocks past the door)`);
    // Straight through, not by wandering in later: measured 1.7 s after the door opens.
    expect(through - opened <= 60, `the townsperson took ${((through - opened) / 20).toFixed(1)} s to get through the door it opened (it should walk straight through, in under 3 s)`);
    expect(closed >= 0, "the door never closed behind the townsperson");
  },
  { maxTicks: 500 },
);

gametest(
  CLS,
  "townsperson_finds_its_way_through_an_open_front_door",
  async (test) => {
    const y = standY(test);
    for (let x = 0; x <= 12; x++) for (let up = 0; up < 3; up++) if (!(x === 6 && up < 2)) test.setBlockType("minecraft:stone", { x, y: y + up, z: 6 });
    test.setBlockType(DOOR, { x: 6, y, z: 6 });
    await test.idle(5);
    // Opened the way a player leaves it open. The pathfinder only plans a way through if the open door has no collision.
    for (const up of [0, 1]) {
      const half = test.getBlock({ x: 6, y: y + up, z: 6 });
      half.setPermutation(half.permutation.withState("furn:open" as never, 1 as never));
    }
    await test.idle(5);
    const person = test.spawn(PERSON, { x: 4, y, z: 3 });
    await test.idle(5);
    test.walkTo(person, { x: 8, y, z: 9 }, 1);
    const z0 = test.worldLocation({ x: 0, y, z: 0 }).z;
    let through = -1, far = 0;
    for (let tick = 2; tick <= 200 && through < 0; tick += 2) {
      await test.idle(2);
      far = Math.max(far, person.location.z - z0);
      if (far > 7.3) through = tick;
    }
    const stillOpen = test.getBlock({ x: 6, y, z: 6 }).permutation.getState("furn:open" as never) === (1 as never);
    person.remove();
    note(test, `${CLS}:townsperson_finds_its_way_through_an_open_front_door`, `sent to the far side of a wall with an open front door: ${through < 0 ? `never got through (reached z ${far.toFixed(1)}, the door is at 6)` : `through after ${(through / 20).toFixed(1)} s`}; the door a player left open stayed open: ${stillOpen}`);
    expect(through >= 0, `the townsperson found no way through the open front door (it reached z ${far.toFixed(1)}, the door is at 6)`);
    expect(stillOpen, "a townsperson closed a door it didn't open");
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "wave_goodbye_sends_a_townsperson_away",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 6, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 8 }, "waver", GameMode.Survival);
    player.setItem(new ItemStack(WAVE), 0, true);
    await test.idle(10);
    const name = person.nameTag;
    const wavingBefore = person.getProperty("furn:waving");
    player.lookAtEntity(person);
    player.interactWithEntity(person);
    await test.idle(5);
    const waving = person.isValid && person.getProperty("furn:waving");
    const stillThere = person.isValid;
    await test.idle(45);
    const centre = test.worldLocation({ x: 6.5, y, z: 6.5 });
    const drops = test.getDimension().getEntities({ type: "minecraft:item", location: centre, maxDistance: 8 }).length;
    const held = player.getComponent(EntityComponentTypes.Inventory)?.container?.getItem(0);
    note(test, `${CLS}:wave_goodbye_sends_a_townsperson_away`, `${name}: waving ${String(waving)} a quarter second after the wave, ${person.isValid ? "still there" : "gone"} 2.5 s after; ${drops} dropped items; the player still holds ${held?.amount ?? 0} ${held?.typeId ?? "nothing"}`);
    expect(wavingBefore === false, "a townsperson waves before anybody waved goodbye");
    expect(stillThere && waving === true, "the townsperson didn't wave first (furn:waving) or was gone at once");
    expect(!person.isValid, "the Wave Goodbye item didn't send the townsperson away");
    expect(drops === 0, `the townsperson dropped ${drops} items`);
    expect(held?.typeId === WAVE && held.amount === 1, "the Wave Goodbye item was used up");
  },
  { maxTicks: 200 },
);

gametest(CLS, "cooper_coin_stacks_to_64", async (test) => {
  const coins = new ItemStack(COIN, 64);
  note(test, `${CLS}:cooper_coin_stacks_to_64`, `${COIN}: stack of ${coins.amount}, max ${coins.maxAmount}`);
  expect(coins.maxAmount === 64 && coins.amount === 64, `Cooper Coins stack to ${coins.maxAmount}, not 64`);
  const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 6 }, "rich", GameMode.Survival);
  await test.idle(5);
  expect(player.giveItem(coins), "a player couldn't be given Cooper Coins");
});
