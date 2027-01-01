// Cooper City Life: the townspeople (furn:townsperson, run by Core's script in townspeople.ts) and the Cooper Coin.
// What a script can't see stays an in-game check: the skins and model, the walking animation, the chat line itself
// (another pack can't read a player's chat; the tap test sees the townsperson turn to the player instead), the heart,
// vanilla doors, and whether everybody nearby gets the chat line (16 blocks; the same reason).
import { Direction, EntityComponentTypes, GameMode, ItemStack, system, type Entity, type EntityMarkVariantComponent, type EntityMovementComponent, type EntityScaleComponent, type EntityVariantComponent, type Vector3 } from "@minecraft/server";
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
    for (const next of ["farmer", "barista", "grocer", "mail_carrier", "doctor", "teacher", "police", "firefighter", "banker", "attendant", "receptionist"]) {
      person.setProperty("furn:job", next);
      await test.idle(3);
      expect(person.getProperty("furn:job") === next, `furn:job didn't become ${next}`);
    }
    // They can't be hurt, so check a grown-up can still take one away.
    const at = test.worldLocation({ x: 6.5, y, z: 6.5 });
    test.getDimension().runCommand(`kill @e[type=${PERSON},x=${at.x},y=${at.y},z=${at.z},r=3]`);
    await test.idle(40);
    note(test, `${CLS}:townsperson_job_and_removal`, `furn:job starts as "${String(job)}" and takes every job; /kill ${person.isValid ? "did NOT remove" : "removed"} the townsperson`);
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
    let opened = -1, both = false, through = -1, closed = -1, far = 0, asked = 1;
    for (let tick = 2; tick <= 400 && closed < 0; tick += 2) {
      await test.idle(2);
      const z = person.location.z - z0;
      // Its own random stroll now and then takes over from walkTo before it gets going (it then strolls off and stands
      // still: seen about 1 in 10 runs). Asked again while it isn't on its way, still short of the door.
      if (opened < 0 && tick % 20 === 0 && z < 4.5 && person.getVelocity().z < 0.02) {
        test.walkTo(person, { x: 6, y, z: 5 }, 1);
        asked++;
      }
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
    note(test, `${CLS}:townsperson_walks_through_a_front_door`, `walking at a closed front door (sent there ${asked} time${asked === 1 ? "" : "s"}): it opened ${s(opened)} (both halves: ${both}), the townsperson was through ${s(through)} (got ${(far - 6.5).toFixed(1)} blocks past the door), the door closed again ${s(closed)}`);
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
    let through = -1, far = 0, asked = 1;
    for (let tick = 2; tick <= 200 && through < 0; tick += 2) {
      await test.idle(2);
      // Its own random stroll now and then takes over from walkTo (it strolls off and stands still): asked again
      // whenever it isn't heading for the door.
      if (tick % 10 === 0 && person.getVelocity().z < 0.02) {
        test.walkTo(person, { x: 8, y, z: 9 }, 1);
        asked++;
      }
      far = Math.max(far, person.location.z - z0);
      if (far > 7.3) through = tick;
    }
    const stillOpen = test.getBlock({ x: 6, y, z: 6 }).permutation.getState("furn:open" as never) === (1 as never);
    person.remove();
    note(test, `${CLS}:townsperson_finds_its_way_through_an_open_front_door`, `sent to the far side of a wall with an open front door: ${through < 0 ? `never got through (reached z ${far.toFixed(1)}, the door is at 6)` : `through after ${(through / 20).toFixed(1)} s`} (sent there ${asked} time${asked === 1 ? "" : "s"}); the door a player left open stayed open: ${stillOpen}`);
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

// ===== Kids and jobs (2026-12-24) =====
/** The other spawn eggs: the item, and what the townsperson it spawns must be. */
const KINDS: { kind: string; kid: boolean; job: string }[] = [
  { kind: "kid", kid: true, job: "none" },
  { kind: "mail_carrier", kid: false, job: "mail_carrier" },
  { kind: "doctor", kid: false, job: "doctor" },
  { kind: "teacher", kid: false, job: "teacher" },
  { kind: "police", kid: false, job: "police" },
  { kind: "firefighter", kid: false, job: "firefighter" },
];
/** Kid looks: the minecraft:variant values LOOKS .. LOOKS + KID_LOOKS - 1. Work outfits per job: minecraft:mark_variant 0 .. OUTFITS - 1. */
const KID_LOOKS = 6;
const OUTFITS = 2;
const KID_SCALE = 0.6;
const outfitOf = (e: Entity): number => (e.getComponent(EntityComponentTypes.MarkVariant) as EntityMarkVariantComponent | undefined)?.value ?? -1;
const scaleOf = (e: Entity): number => (e.getComponent(EntityComponentTypes.Scale) as EntityScaleComponent | undefined)?.value ?? 1;
const spokeAs = (e: Entity): string => e.getTags().filter((t) => t.startsWith("furn_spoke_")).map((t) => t.slice(11)).join("+") || "nobody";
/** A townsperson of one kind that stays put: spawned, then turned into the kind by the same event its egg uses. */
function stillKind(test: Test, kind: string, at: Vector3): Entity {
  const person = still(test, at);
  person.triggerEvent(`furn:spawn_${kind}`);
  return person;
}

gametest(
  CLS,
  "every_spawn_egg_spawns_its_kind",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 9 }, "eggs", GameMode.Creative);
    await test.idle(5);
    const seen: string[] = [];
    for (const { kind, kid, job } of KINDS) {
      const id = `furn:${kind}_spawn_egg`;
      let egg: ItemStack | undefined;
      try {
        egg = new ItemStack(id);
      } catch {
        /* no such item */
      }
      expect(egg !== undefined, `there is no ${id} item`);
      player.setItem(egg!, 0, true);
      player.useItemInSlotOnBlock(0, { x: 6, y: y - 1, z: 6 }, Direction.Up);
      await test.idle(10);
      const spawned = people(test);
      expect(spawned.length === 1, `using ${id} on the floor spawned ${spawned.length} townspeople, not 1`);
      const person = spawned[0]!;
      const look = lookOf(person), outfit = outfitOf(person);
      seen.push(`${kind}: "${person.nameTag}" kid ${String(person.getProperty("furn:kid"))}, job ${String(person.getProperty("furn:job"))}, look ${look}, outfit ${outfit}, scale ${scaleOf(person)}`);
      expect(person.getProperty("furn:kid") === kid, `${id}: furn:kid is ${String(person.getProperty("furn:kid"))}`);
      expect(person.getProperty("furn:job") === job, `${id}: furn:job is ${String(person.getProperty("furn:job"))}, not ${job}`);
      expect(kid ? look >= LOOKS && look < LOOKS + KID_LOOKS : look >= 0 && look < LOOKS, `${id}: look ${look} is not ${kid ? "a kid's" : "a grown-up's"}`);
      expect(outfit >= 0 && outfit < OUTFITS, `${id}: outfit ${outfit} is outside 0..${OUTFITS - 1}`);
      expect(Math.abs(scaleOf(person) - (kid ? KID_SCALE : 1)) < 0.01, `${id}: scale ${scaleOf(person)}`);
      expect(person.nameTag.length > 0, `${id}: the townsperson has no name`);
      person.remove();
      await test.idle(5);
    }
    note(test, `${CLS}:every_spawn_egg_spawns_its_kind`, seen.join("; "));
  },
  { maxTicks: 300 },
);

gametest(
  CLS,
  "kids_are_smaller_and_have_kid_looks",
  async (test) => {
    const y = standY(test);
    const adult = still(test, { x: 3, y, z: 3 });
    const kids: Entity[] = [];
    for (let i = 0; i < 12; i++) kids.push(stillKind(test, "kid", { x: 2 + (i % 6) * 2, y, z: 6 + Math.floor(i / 6) * 2 }));
    await test.idle(10);
    const head = (e: Entity): number => e.getHeadLocation().y - e.location.y;
    const speed = (e: Entity): number => (e.getComponent(EntityComponentTypes.Movement) as EntityMovementComponent).defaultValue;
    const looks = kids.map(lookOf);
    note(test, `${CLS}:kids_are_smaller_and_have_kid_looks`, `kid: scale ${scaleOf(kids[0]!)}, head ${head(kids[0]!).toFixed(2)} blocks up, speed ${speed(kids[0]!).toFixed(2)}; grown-up: scale ${scaleOf(adult)}, head ${head(adult).toFixed(2)} blocks up, speed ${speed(adult).toFixed(2)}; 12 kids have ${new Set(looks).size} of the ${KID_LOOKS} kid looks (${looks.join(" ")}) and outfits ${kids.map(outfitOf).join("")}`);
    expect(kids.every((k) => k.getProperty("furn:kid") === true), "a kid's furn:kid property is not true");
    expect(adult.getProperty("furn:kid") === false, "a grown-up's furn:kid property is true");
    expect(Math.abs(scaleOf(kids[0]!) - KID_SCALE) < 0.01, `a kid's scale is ${scaleOf(kids[0]!)}, not ${KID_SCALE}`);
    expect(head(kids[0]!) < head(adult) * 0.7, `a kid's head is ${head(kids[0]!).toFixed(2)} blocks up, a grown-up's ${head(adult).toFixed(2)}: not smaller`);
    expect(speed(kids[0]!) > speed(adult), "kids are not quicker than grown-ups");
    expect(looks.every((v) => v >= LOOKS && v < LOOKS + KID_LOOKS), `a kid has a look outside ${LOOKS}..${LOOKS + KID_LOOKS - 1}: ${looks.join(" ")}`);
    expect(new Set(looks).size >= 3, `12 kids have only ${new Set(looks).size} different looks`);
    // Which of a job's two outfits somebody would wear is picked on spawn too (1 in 2048 that 12 get the same).
    expect(new Set(kids.map(outfitOf)).size === OUTFITS, `12 townspeople all got outfit ${outfitOf(kids[0]!)}`);
    expect(new Set(kids.map((k) => k.nameTag)).size === 12 && kids.every((k) => /^[A-Z][a-z]+$/.test(k.nameTag)), `kids' names: ${kids.map((k) => k.nameTag).join(", ")}`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "lines_follow_the_job_and_kids_talk_like_kids",
  async (test) => {
    const y = standY(test);
    const person = still(test, { x: 5, y, z: 6 });
    const kid = stillKind(test, "kid", { x: 8, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 8 }, "chatty", GameMode.Survival);
    await test.idle(10);
    const heard: string[] = [];
    const tap = async (who: Entity): Promise<string> => {
      player.lookAtEntity(who);
      player.interactWithEntity(who);
      await test.idle(25); // one line a second per player
      return spokeAs(who);
    };
    for (const job of ["none", "mail_carrier", "doctor", "teacher", "police", "firefighter", "farmer", "none"]) {
      person.setProperty("furn:job", job);
      await test.idle(2);
      const spoke = await tap(person);
      heard.push(`${job}: ${spoke}`);
      expect(spoke === job, `with furn:job ${job} the townsperson spoke the lines of ${spoke}`);
      expect(outfitOf(person) >= 0 && outfitOf(person) < OUTFITS, `outfit ${outfitOf(person)} is outside 0..${OUTFITS - 1}`);
    }
    const kidSpoke = await tap(kid);
    // A kid has no job: even with the property set it stays a kid.
    kid.setProperty("furn:job", "police");
    const kidCop = await tap(kid);
    note(test, `${CLS}:lines_follow_the_job_and_kids_talk_like_kids`, `whose lines were spoken, by furn:job: ${heard.join(", ")}; a kid: ${kidSpoke}; a kid with furn:job police: ${kidCop}`);
    expect(kidSpoke === "kid", `a kid spoke the lines of ${kidSpoke}`);
    expect(kidCop === "kid", `a kid with a job spoke the lines of ${kidCop}`);
  },
  { maxTicks: 400 },
);

gametest(
  CLS,
  "kids_and_workers_are_safe_and_wave_goodbye",
  async (test) => {
    const y = standY(test);
    const kid = stillKind(test, "kid", { x: 5, y, z: 6 });
    const doctor = stillKind(test, "doctor", { x: 8, y, z: 6 });
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 8 }, "visitor", GameMode.Survival);
    player.setItem(new ItemStack("minecraft:iron_sword"), 0, true);
    await test.idle(10);
    const names = [kid.nameTag, doctor.nameTag];
    const before = [healthOf(kid), healthOf(doctor)];
    for (const who of [kid, doctor]) {
      player.lookAtEntity(who);
      expect(player.attackEntity(who), "the attack didn't happen");
      who.applyDamage(8);
      await test.idle(15);
    }
    const lost = [before[0]! - healthOf(kid), before[1]! - healthOf(doctor)];
    player.setItem(new ItemStack(WAVE), 0, true);
    await test.idle(5);
    for (const who of [kid, doctor]) {
      player.lookAtEntity(who);
      player.interactWithEntity(who);
      await test.idle(5);
    }
    const waving = [kid, doctor].map((who) => who.isValid && who.getProperty("furn:waving") === true);
    await test.idle(50);
    const drops = test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation({ x: 6.5, y, z: 6.5 }), maxDistance: 8 }).length;
    note(test, `${CLS}:kids_and_workers_are_safe_and_wave_goodbye`, `a kid ("${names[0]}") and a doctor ("${names[1]}"): a sword hit and 8 damage took ${lost[0]} and ${lost[1]} health; waved goodbye: waving ${waving.join(" and ")}, then ${kid.isValid ? "the kid is still there" : "the kid is gone"}, ${doctor.isValid ? "the doctor is still there" : "the doctor is gone"}; ${drops} dropped items`);
    expect(names.every((n) => /^[A-Z][a-z]+$/.test(n)), `no first name: ${JSON.stringify(names)}`);
    expect(lost[0] === 0 && lost[1] === 0, `they lost ${lost[0]} and ${lost[1]} health`);
    expect(waving[0] === true && waving[1] === true, "they didn't wave first");
    expect(!kid.isValid && !doctor.isValid, "the Wave Goodbye item didn't send both away");
    expect(drops === 0, `${drops} items were dropped`);
  },
  { maxTicks: 300 },
);

// ===== Workers of the build kits (2026-12-25) =====
// Cooper City Town's build kits send the script event furn:kit_built when a building is finished; Core's
// townspeople.ts spawns its worker. The tests send the same event, so they need no kit and no building.
const KIT_BUILT = "furn:kit_built";
/** Core's tunables (townspeople.ts): how often workers are checked (ticks), and how far from work is always too far (blocks). */
const WORK_CHECK_TICKS = 40;
const WORK_FAR_RANGE = 24;
/** The message a finished building sends: kit and worker are places in this test's structure. */
function builtMessage(test: Test, blueprint: string, job: string, kit: Vector3, worker: Vector3): string {
  return JSON.stringify({ blueprint, dimension: test.getDimension().id, kit: test.worldLocation(kit), facing: "north", job, worker: test.worldLocation(worker) });
}
/** How far (blocks, on the floor) somebody is from the middle of a block of this test's structure. */
function offSpot(test: Test, person: Entity, block: Vector3): number {
  const spot = test.worldLocation(block);
  return Math.hypot(person.location.x - (spot.x + 0.5), person.location.z - (spot.z + 0.5));
}

gametest(
  CLS,
  "kit_built_brings_one_worker",
  async (test) => {
    const y = standY(test);
    const jobsOf = (): string => people(test).map((p) => String(p.getProperty("furn:job"))).sort().join(" ") || "nobody";
    expect(people(test).length === 0, "there is already a townsperson here");
    // A farm is finished: its farmer stands on the worker's block.
    const farm = builtMessage(test, "farm", "farmer", { x: 3, y, z: 2 }, { x: 3, y, z: 5 });
    system.sendScriptEvent(KIT_BUILT, farm);
    await test.idle(5);
    const first = people(test);
    expect(first.length === 1, `a finished farm brought ${first.length} townspeople, not 1`);
    const farmer = first[0]!;
    farmer.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    const name = farmer.nameTag, off = offSpot(test, farmer, { x: 3, y, z: 5 });
    expect(farmer.getProperty("furn:job") === "farmer", `the farm's worker has the job ${String(farmer.getProperty("furn:job"))}`);
    expect(/^[A-Z][a-z]+$/.test(name), `the farmer has no first name: "${name}"`);
    expect(off < 0.6, `the farmer is ${off.toFixed(2)} blocks from the worker's block`);
    // The same building again (built again on the same spot), the way a command sends it: nobody new.
    system.sendScriptEvent(KIT_BUILT, farm);
    test.getDimension().runCommand(`scriptevent ${KIT_BUILT} ${farm}`);
    await test.idle(5);
    const again = people(test).length;
    expect(again === 1, `the same farm finished again and now there are ${again} townspeople`);
    // Other buildings: a coffee shop (sent as the /scriptevent command), a grocery store, and a house, where a neighbour without a job moves in.
    test.getDimension().runCommand(`scriptevent ${KIT_BUILT} ${builtMessage(test, "coffee_shop", "barista", { x: 6, y, z: 2 }, { x: 6, y, z: 5 })}`);
    system.sendScriptEvent(KIT_BUILT, builtMessage(test, "grocery_store", "grocer", { x: 9, y, z: 2 }, { x: 9, y, z: 5 }));
    system.sendScriptEvent(KIT_BUILT, builtMessage(test, "house", "none", { x: 6, y, z: 8 }, { x: 6, y, z: 10 }));
    await test.idle(5);
    for (const p of people(test)) p.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    const all = jobsOf();
    const names = people(test).map((p) => p.nameTag);
    expect(all === "barista farmer grocer none", `after a farm, a coffee shop, a grocery store and a house the townspeople's jobs are: ${all}`);
    expect(new Set(names).size === 4 && names.every((n) => /^[A-Z][a-z]+$/.test(n)), `the workers' names: ${names.join(", ")}`);
    // Sent away (the Wave Goodbye item removes them the same way): the farm stays without a farmer, also when it reports again.
    farmer.remove();
    await test.idle(2);
    system.sendScriptEvent(KIT_BUILT, farm);
    await test.idle(5);
    const after = jobsOf();
    note(test, `${CLS}:kit_built_brings_one_worker`, `a finished farm brought 1 farmer ("${name}", ${off.toFixed(2)} blocks from the worker's block); the same farm twice more: ${again} townsperson; with a coffee shop, a grocery store and a house: ${all} (${names.join(", ")}); the farmer sent away and the farm reported again: ${after}`);
    expect(after === "barista grocer none", `a farmer that was sent away came back when its farm reported again: ${after}`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "worker_far_from_work_is_brought_back",
  async (test) => {
    const y = standY(test);
    system.sendScriptEvent(KIT_BUILT, builtMessage(test, "grocery_store", "grocer", { x: 4, y, z: 2 }, { x: 4, y, z: 6 }));
    await test.idle(5);
    const grocer = people(test)[0];
    expect(grocer !== undefined && people(test).length === 1, `a finished grocery store brought ${people(test).length} townspeople, not 1`);
    // A townsperson without a workplace, for comparison.
    const neighbour = still(test, { x: 8, y, z: 6 });
    const floor = grocer!.location.y;
    // Both lifted further from the floor than WORK_FAR_RANGE; slow falling keeps them up there for the test.
    const lift = WORK_FAR_RANGE + 8;
    for (const who of [grocer!, neighbour]) {
      who.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
      who.addEffect("slow_falling", 20000, { showParticles: false });
    }
    // Lift both, and wait until they really are up there before timing: a teleport in the tick the new grocer is still
    // being placed can be undone (CI, 2027-01-01: "lifted 0.0", back after 0.1 s). Teleported again until it holds.
    const up = (who: Entity): boolean => who.isValid && who.location.y - floor > WORK_FAR_RANGE;
    let lifting = 0;
    for (; lifting <= 40 && !(up(grocer!) && up(neighbour)); lifting += 2) {
      for (const who of [grocer!, neighbour]) if (who.isValid && !up(who)) who.teleport({ x: who.location.x, y: floor + lift, z: who.location.z });
      await test.idle(2);
    }
    const lifted = grocer!.location.y - floor;
    expect(up(grocer!) && up(neighbour), `the grocer (${lifted.toFixed(1)} blocks) or the other (${(neighbour.location.y - floor).toFixed(1)}) didn't stay lifted within ${lifting / 20} s`);
    let back = -1;
    for (let tick = 2; tick <= WORK_CHECK_TICKS * 2 && back < 0; tick += 2) {
      await test.idle(2);
      if (grocer!.isValid && grocer!.location.y - floor < 1 && offSpot(test, grocer!, { x: 4, y, z: 6 }) < 0.6) back = tick;
    }
    const neighbourUp = neighbour.isValid ? neighbour.location.y - floor : NaN;
    note(test, `${CLS}:worker_far_from_work_is_brought_back`, `a grocer lifted ${lifted.toFixed(1)} blocks from work (more than ${WORK_FAR_RANGE}) was ${back < 0 ? "never back" : `back on the worker's block after ${(back / 20).toFixed(1)} s`}; a townsperson without a workplace lifted the same way was still ${neighbourUp.toFixed(1)} blocks up`);
    if (neighbour.isValid) neighbour.remove();
    expect(lifted > WORK_FAR_RANGE, `the grocer was only lifted ${lifted.toFixed(1)} blocks`);
    expect(back >= 0, `a worker ${lift} blocks from work wasn't brought back within ${(WORK_CHECK_TICKS * 2) / 20} s`);
    expect(neighbourUp > WORK_FAR_RANGE / 2, `the townsperson without a workplace is only ${neighbourUp.toFixed(1)} blocks up: it came down by itself, so the test proves nothing`);
  },
  { maxTicks: 200 },
);

// Town's Wrecking Ball sends furn:kit_removed when a kit building comes down (the same dimension and kit place).
// Not tested: a worker in a chunk that isn't loaded when its building comes down (it moves out when it is seen
// again). Tried 2026-12-26: a worker teleported 4096 blocks away does unload, but nothing here loads that chunk
// again (/tickingarea add fails while the tests run, a simulated player sent there loads nothing), and another
// pack can't read or write Core's dynamic properties to fake it.
const KIT_REMOVED = "furn:kit_removed";
/** The message a building that came down sends. */
function removedMessage(test: Test, blueprint: string, kit: Vector3): string {
  return JSON.stringify({ blueprint, dimension: test.getDimension().id, kit: test.worldLocation(kit), facing: "north" });
}

gametest(
  CLS,
  "kit_removed_moves_the_worker_out",
  async (test) => {
    const y = standY(test);
    const kit = { x: 3, y, z: 2 }, spot = { x: 3, y, z: 5 };
    const farm = builtMessage(test, "farm", "farmer", kit, spot);
    expect(people(test).length === 0, "there is already a townsperson here");
    system.sendScriptEvent(KIT_BUILT, farm);
    await test.idle(5);
    const first = people(test);
    expect(first.length === 1, `a finished farm brought ${first.length} townspeople, not 1`);
    const farmer = first[0]!;
    const firstId = farmer.id, firstName = farmer.nameTag;
    farmer.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    // Messages that are about no building here: not JSON, no kit place, a kit place that isn't one, no dimension,
    // a dimension that doesn't exist, and a building nobody built. Nothing may happen (the runner fails on a script error).
    const dimension = test.getDimension();
    dimension.runCommand(`scriptevent ${KIT_REMOVED} this is {not json`);
    system.sendScriptEvent(KIT_REMOVED, "");
    system.sendScriptEvent(KIT_REMOVED, "null");
    system.sendScriptEvent(KIT_REMOVED, JSON.stringify({ blueprint: "farm", dimension: dimension.id, facing: "north" }));
    system.sendScriptEvent(KIT_REMOVED, JSON.stringify({ blueprint: "farm", dimension: dimension.id, kit: "here", facing: "north" }));
    system.sendScriptEvent(KIT_REMOVED, JSON.stringify({ blueprint: "farm", kit: test.worldLocation(kit), facing: "north" }));
    system.sendScriptEvent(KIT_REMOVED, JSON.stringify({ blueprint: "farm", dimension: "furn:nowhere", kit: test.worldLocation(kit), facing: "north" }));
    dimension.runCommand(`scriptevent ${KIT_REMOVED} ${removedMessage(test, "farm", { x: 9, y, z: 9 })}`);
    // Longer than the wave and one check of the workers.
    await test.idle(WORK_CHECK_TICKS + 40);
    const afterJunk = people(test).length;
    expect(farmer.isValid && afterJunk === 1, `after kit_removed messages about no building here the farmer is ${farmer.isValid ? "there" : "gone"} and there are ${afterJunk} townspeople`);
    expect(farmer.getProperty("furn:waving") !== true, "the farmer waves after messages about no building here");
    // ... and the farm is still remembered: reported again, nobody new.
    system.sendScriptEvent(KIT_BUILT, farm);
    await test.idle(5);
    expect(people(test).length === 1, `the farm reported again and now there are ${people(test).length} townspeople`);
    // The farm comes down (sent as the /scriptevent command): the farmer waves and is gone.
    dimension.runCommand(`scriptevent ${KIT_REMOVED} ${removedMessage(test, "farm", kit)}`);
    await test.idle(5);
    const waved = farmer.isValid && farmer.getProperty("furn:waving") === true;
    let gone = -1;
    for (let tick = 5; tick <= 100 && gone < 0; tick += 5) {
      if (!farmer.isValid) gone = tick;
      else await test.idle(5);
    }
    const left = people(test).length;
    const drops = dimension.getEntities({ type: "minecraft:item", location: test.worldLocation({ x: 6.5, y, z: 6.5 }), maxDistance: 8 }).length;
    expect(gone >= 0 && left === 0, `the farm came down and after 5 s its farmer is ${farmer.isValid ? "still there" : "gone"} (${left} townspeople here)`);
    expect(drops === 0, `${drops} items were dropped`);
    // Built again on the same spot: a new farmer, who stays (also after the next checks of the workers).
    system.sendScriptEvent(KIT_BUILT, farm);
    await test.idle(5);
    const second = people(test);
    expect(second.length === 1, `the farm built again brought ${second.length} townspeople, not 1`);
    const newcomer = second[0]!;
    newcomer.addEffect("slowness", 20000, { amplifier: 255, showParticles: false });
    const secondName = newcomer.nameTag, off = offSpot(test, newcomer, spot);
    await test.idle(WORK_CHECK_TICKS * 2 + 40);
    note(
      test,
      `${CLS}:kit_removed_moves_the_worker_out`,
      `a farm's farmer ("${firstName}") after 8 kit_removed messages about no building here: ${afterJunk} townsperson; the farm came down: ${waved ? "waving" : "not waving"} after 0.25 s, gone after ${(gone / 20).toFixed(2)} s, ${drops} dropped items; built again: ${second.length} new farmer ("${secondName}", ${newcomer.id === firstId ? "the same entity" : "another entity"}, ${off.toFixed(2)} blocks from the worker's block), ${newcomer.isValid ? "still there" : "gone"} ${((WORK_CHECK_TICKS * 2 + 40) / 20).toFixed(0)} s later`,
    );
    expect(waved, "the farmer didn't wave before going");
    expect(newcomer.id !== firstId, "the farmer of the farm built again is the old farmer");
    expect(newcomer.getProperty("furn:job") === "farmer", `the new worker has the job ${String(newcomer.getProperty("furn:job"))}`);
    expect(newcomer.isValid && newcomer.getProperty("furn:waving") !== true, "the new farmer moved out too");
  },
  { maxTicks: 500 },
);

// ===== Looking at players after a hello (2026-12-26) =====
// Removing a component group takes its components away for good, also ones the entity's base components (or the
// kid group) have. The hello's group must not hold minecraft:behavior.look_at_player, or after its first hello a
// townsperson never looks at a player again. A script can't read behaviours, so this measures what they do: the
// player stands on a pillar, and only somebody looking at the player looks up (strolling and looking around
// turn the body, which is why facing the player proves nothing).
/** Ticks the townspeople are watched for, and how far up (degrees) counts as looking at the player on the pillar. */
const LOOK_WATCH_TICKS = 600;
const LOOK_UP = 20;

gametest(
  CLS,
  "still_looks_at_players_after_a_hello",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 6 }, "neighbour", GameMode.Survival);
    // Round the player, 3 to 4 blocks away (grown-ups look 6 blocks far, kids 8). The first half of each say hello.
    const adults = [[3, 6], [9, 6], [4, 4], [8, 8], [6, 3], [6, 9], [4, 8], [8, 4]].map(([x, z]) => still(test, { x: x!, y, z: z! }));
    const kids = [[3, 3], [9, 9], [3, 9], [9, 3]].map(([x, z]) => stillKind(test, "kid", { x: x!, y, z: z! }));
    await test.idle(10);
    for (const who of [...adults.slice(0, 4), ...kids.slice(0, 2)]) {
      player.lookAtEntity(who);
      expect(player.interactWithEntity(who), "the tap didn't land");
      await test.idle(25); // one line a second per player
      expect(spokeAs(who) !== "nobody", "a tapped townsperson didn't say hello");
    }
    // The hello's stare is over 4 s after the tap, and its look 5 s after at most.
    await test.idle(120);
    player.teleport(test.worldLocation({ x: 6.5, y: y + 3, z: 6.5 }));
    for (let up = 0; up < 3; up++) test.setBlockType("minecraft:stone", { x: 6, y: y + up, z: 6 });
    await test.idle(5);
    const everybody = [...adults, ...kids];
    const up = everybody.map(() => 0);
    for (let tick = 0; tick < LOOK_WATCH_TICKS; tick += 5) {
      await test.idle(5);
      everybody.forEach((who, i) => {
        const pitch = -who.getRotation().x;
        if (pitch > LOOK_UP) up[i]!++;
      });
    }
    // The hello's own stare, from the pillar: two that never said hello look up at the player for the 3 s after their tap.
    const stare = [adults[4]!, adults[5]!];
    const stared = [0, 0];
    for (const who of stare) expect(player.interactWithEntity(who), "the tap from the pillar didn't land");
    await test.idle(10);
    for (let tick = 0; tick < 60; tick += 5) {
      await test.idle(5);
      stare.forEach((who, i) => void (-who.getRotation().x > LOOK_UP && stared[i]!++));
    }
    const list = (from: number, to: number): string => up.slice(from, to).map((n) => (n / 4).toFixed(1)).join(" ");
    note(test, `${CLS}:still_looks_at_players_after_a_hello`, `seconds of ${LOOK_WATCH_TICKS / 20} spent looking up at a player on a pillar (more than ${LOOK_UP} degrees up), starting 6 s after a hello: grown-ups that said hello ${list(0, 4)}, grown-ups that never did ${list(4, 8)}; kids that said hello ${list(8, 10)}, kids that never did ${list(10, 12)}; tapped from the pillar, two looked up at the player for ${stared.map((n) => (n / 4).toFixed(1)).join(" and ")} of the 3 s from half a second after`);
    const hello = [...up.slice(0, 4), ...up.slice(8, 10)], never = [...up.slice(4, 8), ...up.slice(10, 12)];
    // Looks are random (look_at_player probability 0.08, kids 0.15), so one townsperson can look up for under a second
    // by chance (0.8 s seen once). The bug gives every one that said hello exactly 0.0, so the groups are compared:
    // with the bug all six are 0; without it at most one may be, and together they look up at least a quarter as long.
    const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
    const zeros = (list: number[]): number => list.filter((n) => n === 0).length;
    expect(zeros(never) <= 1 && sum(never) >= 24, `the townspeople that never said hello looked at the player for only ${(sum(never) / 4).toFixed(1)} s in all (${zeros(never)} never did), so the test proves nothing`);
    expect(zeros(hello) <= 1 && sum(hello) * 4 >= sum(never), `the townspeople that said hello looked at the player for ${(sum(hello) / 4).toFixed(1)} s in all afterwards and ${zeros(hello)} of 6 never did (those that never said hello: ${(sum(never) / 4).toFixed(1)} s): the hello took their look_at_player away`);
    expect(Math.min(...stared) >= 11, `after a tap a townsperson looked at the player for only ${(Math.min(...stared) / 4).toFixed(1)} of 3 s`);
  },
  { maxTicks: 1200, batch: "cooper-city-life-looks" },
);
