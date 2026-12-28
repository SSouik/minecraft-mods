// Cooper City Cars: the vehicles of Cooper-City-Cars, driven by Cooper City Core's script (src/cars.ts).
// A simulated player gets in by tapping the car, like a real one. It has no movement input a script can read
// (inputInfo.getMovementVector() stays 0, 0 while it "walks"), so the tests hold the stick for it with
// `/scriptevent furn:car_input <x> <y>` (x: 1 = left, y: 1 = forward), which cars.ts reads in place of the
// driver's own input, and honk with `/scriptevent furn:car_horn` (a real player's Jump button).
import { Direction, Entity, EntityComponentTypes, EntityDamageCause, GameMode, ItemStack, Vector3, world } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-cars";
/** What each vehicle should be: seats (make-cars.mjs VEHICLES), top / reverse speed in blocks per second and middle-to-bumper length (cars.ts VEHICLES). */
const CARS: Record<string, { seats: number; top: number; reverse: number; halfLength: number }> = {
  "furn:family_car": { seats: 4, top: 10, reverse: 4, halfLength: 1.75 },
  "furn:police_car": { seats: 4, top: 12, reverse: 4, halfLength: 1.75 },
  "furn:fire_truck": { seats: 4, top: 9, reverse: 3, halfLength: 2.63 },
  "furn:ice_cream_truck": { seats: 3, top: 7, reverse: 3, halfLength: 2.0 },
  "furn:school_bus": { seats: 9, top: 8, reverse: 3, halfLength: 3.25 },
};
const COLOURS = ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"];
const LIGHT_BLOCK = "furn:car_light";

// ===== helpers =====
/** A car on the test floor, pointing along +z (yaw 0). Removed when the test ends. */
function park(test: Test, id: string, x = 6.5, z = 1.5, spawnEvent?: string, up = 0): Entity {
  const car = test.getDimension().spawnEntity(id, test.worldLocation({ x, y: standY(test) + up, z }), { initialRotation: 0, spawnEvent });
  test.runOnFinish(() => {
    if (car.isValid) car.remove();
  });
  return car;
}
const ridersOf = (car: Entity): Entity[] => car.getComponent(EntityComponentTypes.Rideable)?.getRiders() ?? [];
/** A player who taps the car and so gets in (the first one in drives). */
async function getIn(test: Test, car: Entity, name: string, mode = GameMode.Survival, up = 0): Promise<SimulatedPlayer> {
  const at = test.relativeLocation(car.location);
  const player = test.spawnSimulatedPlayer({ x: Math.floor(at.x) - 2, y: standY(test) + up, z: Math.floor(at.z) }, name, mode);
  await test.idle(5);
  player.interactWithEntity(car);
  await test.idle(5);
  expect(ridersOf(car).some((r) => r.id === player.id), `${name} tapped the ${car.typeId} but isn't in it`);
  return player;
}
const hold = (player: SimulatedPlayer, x: number, y: number): void => void player.runCommand(`scriptevent furn:car_input ${x} ${y}`);
const letGo = (player: SimulatedPlayer): void => void player.runCommand("scriptevent furn:car_input off");
const honk = (player: SimulatedPlayer): void => void player.runCommand("scriptevent furn:car_horn");
/** The car's place every tick for `ticks` ticks (relative to the test), stopping early when stop() says so. */
async function follow(test: Test, car: Entity, ticks: number, stop?: (at: Vector3) => boolean): Promise<Vector3[]> {
  const path = [test.relativeLocation(car.location)];
  for (let i = 0; i < ticks; i++) {
    await test.idle(1);
    const at = test.relativeLocation(car.location);
    path.push(at);
    if (stop?.(at)) break;
  }
  return path;
}
/** Blocks covered per tick along the path. */
const steps = (path: Vector3[]): number[] => path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.z - path[i].z));
const f2 = (n: number): string => n.toFixed(2);
function fill(test: Test, block: string, from: Vector3, to: Vector3): void {
  for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) for (let z = from.z; z <= to.z; z++) test.setBlockType(block, { x, y, z });
}
function lightsIn(test: Test): number {
  let n = 0;
  for (let x = 0; x < 13; x++) for (let y = 2; y < 8; y++) for (let z = 0; z < 13; z++) if (test.getBlock({ x, y, z }).typeId === LIGHT_BLOCK) n++;
  return n;
}

// ===== the vehicles =====
gametest(CLS, "vehicles_have_their_seats", async (test) => {
  const got: string[] = [];
  for (const [id, want] of Object.entries(CARS)) {
    const car = park(test, id, 6.5, 6.5);
    await test.idle(2);
    const rideable = car.getComponent(EntityComponentTypes.Rideable);
    const seats = rideable?.getSeats().length ?? 0;
    got.push(`${id.slice(5)} ${seats}`);
    expect(seats === want.seats && rideable?.seatCount === want.seats, `${id} has ${seats} seats (${rideable?.seatCount}), expected ${want.seats}`);
    car.remove();
  }
  note(test, `${CLS}:vehicles_have_their_seats`, `seats: ${got.join(", ")}`);
});

gametest(CLS, "bus_carries_three_riders", async (test) => {
  // Every simulated player who taps the bus gets a seat of their own; only the first is the driver.
  const bus = park(test, "furn:school_bus", 6.5, 6.5);
  await test.idle(5);
  const names = ["driver", "kid1", "kid2"];
  const players: SimulatedPlayer[] = [];
  for (const name of names) players.push(await getIn(test, bus, name));
  const riders = ridersOf(bus);
  const spots = new Set(players.map((p) => `${f2(p.location.x - bus.location.x)},${f2(p.location.z - bus.location.z)}`));
  note(test, `${CLS}:bus_carries_three_riders`, `${riders.length} riders in ${spots.size} different seats: ${[...spots].join(" | ")}`);
  expect(riders.length === 3 && riders[0].id === players[0].id, `the bus has ${riders.length} riders, first one ${riders[0]?.nameTag}`);
  expect(spots.size === 3, `riders share a seat: ${[...spots].join(" | ")}`);
});

gametest(CLS, "spawn_items_place_each_colour", async (test) => {
  const player = test.spawnSimulatedPlayer({ x: 1, y: standY(test), z: 1 }, "placer", GameMode.Creative);
  await test.idle(5);
  const placed: string[] = [];
  const items = [...COLOURS.map((c, i) => ({ item: `furn:family_car_${c}`, type: "furn:family_car", variant: i })), ...Object.keys(CARS).slice(1).map((type) => ({ item: type, type, variant: 0 }))];
  for (const { item, type, variant } of items) {
    player.setItem(new ItemStack(item), 0, true);
    await test.idle(2);
    player.useItemInSlotOnBlock(0, { x: 6, y: 1, z: 6 }, Direction.Up);
    await test.idle(22); // a second use straight after the first is ignored
    const cars = test.getDimension().getEntities({ families: ["furn_car"], location: test.worldLocation({ x: 6.5, y: 2, z: 6.5 }), maxDistance: 4 });
    const car = cars[0];
    const got = car?.getComponent(EntityComponentTypes.Variant)?.value ?? 0;
    if (cars.length === 1 && car.typeId === type && got === variant) placed.push(item);
    for (const c of cars) c.remove();
    expect(cars.length === 1 && car.typeId === type, `${item} placed ${cars.length} cars (${car?.typeId ?? "none"}), expected one ${type}`);
    expect(got === variant, `${item} placed colour ${COLOURS[got]}, expected ${COLOURS[variant]}`);
  }
  note(test, `${CLS}:spawn_items_place_each_colour`, `${placed.length}/${items.length} spawn items place their vehicle in their colour`);
}, { maxTicks: 500 });

// ===== driving =====
for (const [id, want] of Object.entries(CARS)) {
  const name = `top_speed_${id.slice(5)}`;
  gametest(CLS, name, async (test) => {
    const car = park(test, id, 6.5, 1.3);
    await test.idle(5);
    const driver = await getIn(test, car, "driver");
    const before = follow(test, car, 5);
    expect(Math.max(...steps(await before)) < 0.001, "the car moves before anyone touches the stick");
    hold(driver, 0, 1);
    const path = await follow(test, car, 80, (at) => at.z > 11.6);
    letGo(driver);
    const s = steps(path);
    const top = Math.max(...s) * 20;
    const firstFull = s.findIndex((v) => v * 20 > want.top * 0.99);
    const drift = Math.max(...path.map((p) => Math.abs(p.x - 6.5)));
    note(test, `${CLS}:${name}`, `top speed ${f2(top)} blocks/s (wanted ${want.top}), reached after ${firstFull} ticks and ${f2(path[Math.max(firstFull, 0)].z - 1.3)} blocks; drifted ${f2(drift)} sideways`);
    expect(Math.abs(top - want.top) < want.top * 0.03, `top speed ${f2(top)} blocks/s, expected ${want.top}`);
    expect(s[1] < s[10] && s[10] < s[20], `it doesn't speed up smoothly: ${f2(s[1] * 20)}, ${f2(s[10] * 20)}, ${f2(s[20] * 20)} blocks/s after 1, 10 and 20 ticks`);
    expect(drift < 0.05, `driving straight it drifted ${f2(drift)} blocks sideways`);
  }, { maxTicks: 300 });
}

gametest(CLS, "steers_like_a_car", async (test) => {
  const id = `${CLS}:steers_like_a_car`;
  const car = park(test, "furn:family_car", 4.5, 2.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  const yaw = (): number => car.getRotation().y;
  // Standing still, the wheel alone turns nothing.
  hold(driver, 1, 0);
  await test.idle(10);
  expect(Math.abs(yaw()) < 0.01, `it turned on the spot: yaw ${f2(yaw())}`);
  // Forward and left: heading +z (south), left is +x (east), yaw goes down.
  hold(driver, 1, 1);
  const leftPath = await follow(test, car, 16);
  const leftYaw = yaw();
  const leftRate = (leftYaw / 16) * 20;
  expect(leftYaw < -15, `forward + left turned it ${f2(leftYaw)} degrees (left = negative)`);
  expect(leftPath[16].x > leftPath[0].x + 0.15 && leftPath[16].z > leftPath[0].z + 1, `forward + left went from ${f2(leftPath[0].x)}, ${f2(leftPath[0].z)} to ${f2(leftPath[16].x)}, ${f2(leftPath[16].z)}`);
  // Forward and right brings it back.
  hold(driver, -1, 1);
  await test.idle(8);
  const rightYaw = yaw();
  expect(rightYaw > leftYaw + 15, `forward + right turned it from ${f2(leftYaw)} to ${f2(rightYaw)}`);
  // Stop, then reverse with the wheel left: the tail goes left, so the nose swings right (yaw up).
  hold(driver, 0, -1);
  await test.idle(14);
  const y0 = yaw();
  const before = test.relativeLocation(car.location);
  hold(driver, 1, -1);
  await test.idle(20);
  const y1 = yaw();
  const after = test.relativeLocation(car.location);
  letGo(driver);
  note(test, id, `forward + left from a standstill: ${f2(leftYaw)} degrees in 0.8 s (${f2(leftRate)} degrees/s on average); forward + right: back to ${f2(rightYaw)}; reverse + left: ${f2(y1 - y0)} degrees, moved ${f2(Math.hypot(after.x - before.x, after.z - before.z))} blocks`);
  expect(y1 > y0 + 5, `reverse + left turned it ${f2(y1 - y0)} degrees (expected the other way from forward + left)`);
  // The riders turn with it: the driver sits to the left of the middle, wherever the car points.
  const f = { x: -Math.sin((y1 * Math.PI) / 180), z: Math.cos((y1 * Math.PI) / 180) };
  const off = { x: driver.location.x - car.location.x, z: driver.location.z - car.location.z };
  const left = off.x * f.z - off.z * f.x;
  expect(left > 0.3 && left < 0.5, `the driver sits ${f2(left)} blocks to the left of the middle after turning (expected about 0.41)`);
}, { maxTicks: 300 });

gametest(CLS, "turning_circle_widens_at_speed", async (test) => {
  // Full lock at low speed and at top speed: degrees per block driven (a tighter circle = more degrees per block).
  const perBlock = async (z: number, warmUp: number): Promise<{ rate: number; speed: number }> => {
    const car = park(test, "furn:family_car", 3.5, z);
    await test.idle(5);
    const driver = await getIn(test, car, `driver${warmUp}`);
    hold(driver, 0, 1);
    await test.idle(warmUp);
    const y0 = car.getRotation().y;
    hold(driver, -1, 1);
    const path = await follow(test, car, 4);
    letGo(driver);
    const turned = car.getRotation().y - y0;
    const driven = steps(path).reduce((a, b) => a + b, 0);
    car.remove();
    return { rate: turned / driven, speed: (driven / 4) * 20 };
  };
  const slow = await perBlock(1.5, 6);
  const fast = await perBlock(1.5, 30);
  note(test, `${CLS}:turning_circle_widens_at_speed`, `full lock at ${f2(slow.speed)} blocks/s: ${f2(slow.rate)} degrees per block (a ${f2(180 / Math.PI / slow.rate)}-block circle); at ${f2(fast.speed)} blocks/s: ${f2(fast.rate)} (a ${f2(180 / Math.PI / fast.rate)}-block circle)`);
  expect(slow.rate > 10 && fast.rate > 3, `it hardly turns: ${f2(slow.rate)} and ${f2(fast.rate)} degrees per block`);
  expect(fast.rate < slow.rate * 0.8, `steering doesn't ease at speed: ${f2(slow.rate)} degrees per block slow, ${f2(fast.rate)} fast`);
}, { maxTicks: 300 });

gametest(CLS, "reverses_slowly", async (test) => {
  const car = park(test, "furn:family_car", 6.5, 10.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  hold(driver, 0, -1);
  const path = await follow(test, car, 40);
  letGo(driver);
  const top = Math.max(...steps(path)) * 20;
  const went = path[path.length - 1].z - path[0].z;
  note(test, `${CLS}:reverses_slowly`, `reverse: ${f2(top)} blocks/s at most, ${f2(-went)} blocks back in 2 s, still facing ${f2(car.getRotation().y)} degrees`);
  expect(went < -3, `holding back for 2 s moved it ${f2(went)} blocks along +z (expected backwards)`);
  expect(Math.abs(top - CARS["furn:family_car"].reverse) < 0.15, `reverse speed ${f2(top)}, expected ${CARS["furn:family_car"].reverse}`);
  expect(Math.abs(car.getRotation().y) < 0.01, "reversing turned the car round");
});

gametest(CLS, "brakes_and_rolls_to_a_stop", async (test) => {
  /** Speeds up for 15 ticks, then does `then`; returns ticks and blocks until it stands still. */
  const stopping = async (x: number, name: string, then: (driver: SimulatedPlayer) => void): Promise<{ ticks: number; blocks: number; speed: number }> => {
    const car = park(test, "furn:family_car", x, 1.5);
    await test.idle(5);
    const driver = await getIn(test, car, name);
    hold(driver, 0, 1);
    const up = await follow(test, car, 15);
    then(driver);
    const path = await follow(test, car, 60);
    const s = steps(path);
    const ticks = s.findIndex((v, i) => i > 0 && v < 0.001);
    if (name === "braker") letGo(driver);
    return { ticks, blocks: path[Math.max(ticks, 0)].z - path[0].z, speed: steps(up)[14] * 20 };
  };
  const coast = await stopping(3.5, "coaster", (d) => letGo(d));
  // Braking = pushing the stick back. Let go once it stands, or it would start reversing.
  const brake = await stopping(9.5, "braker", (d) => hold(d, 0, -1));
  note(test, `${CLS}:brakes_and_rolls_to_a_stop`, `from ${f2(coast.speed)} blocks/s: rolls to a stop in ${coast.ticks} ticks and ${f2(coast.blocks)} blocks; braking stops it in ${brake.ticks} ticks and ${f2(brake.blocks)} blocks`);
  expect(coast.ticks > 0 && coast.ticks < 40, `letting go of the stick didn't stop it within 2 s (${coast.ticks} ticks)`);
  expect(brake.ticks > 0 && brake.ticks < coast.ticks / 2, `braking took ${brake.ticks} ticks, rolling ${coast.ticks}`);
}, { maxTicks: 300 });

gametest(CLS, "only_the_driver_drives", async (test) => {
  const car = park(test, "furn:family_car", 6.5, 3.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  const passenger = await getIn(test, car, "passenger");
  expect(ridersOf(car)[0].id === driver.id, "the first one in isn't the driver");
  hold(passenger, 0, 1);
  const still = await follow(test, car, 15);
  const passengerMoved = still[15].z - still[0].z;
  letGo(passenger);
  hold(driver, 0, 1);
  const going = await follow(test, car, 15);
  letGo(driver);
  note(test, `${CLS}:only_the_driver_drives`, `the passenger's stick moved it ${f2(passengerMoved)} blocks, the driver's ${f2(going[15].z - going[0].z)}; the passenger came along ${f2(passenger.location.z - test.worldLocation(still[0]).z)} blocks`);
  expect(Math.abs(passengerMoved) < 0.01, `the passenger drove the car ${f2(passengerMoved)} blocks`);
  expect(going[15].z - going[0].z > 1, "the driver's stick didn't move the car");
  expect(ridersOf(car).length === 2 && Math.abs(passenger.location.z - car.location.z) < 1.5, "the passenger was left behind");
});

// ===== the world around it =====
gametest(CLS, "stops_at_a_wall", async (test) => {
  // A wall across the track at z = 10. The car's collision box is only 1.8 wide, its nose 1.75 from its middle:
  // without the bumper rays the box would let the nose 0.85 blocks into the wall.
  const y = standY(test);
  fill(test, "minecraft:stone", { x: 2, y, z: 10 }, { x: 10, y: y + 2, z: 10 });
  const car = park(test, "furn:family_car", 6.5, 1.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  hold(driver, 0, 1);
  const path = await follow(test, car, 70);
  letGo(driver);
  const furthest = Math.max(...path.map((p) => p.z));
  const nose = furthest + CARS["furn:family_car"].halfLength;
  const fastest = Math.max(...steps(path)) * 20;
  note(test, `${CLS}:stops_at_a_wall`, `hit the wall at up to ${f2(fastest)} blocks/s: the nose stopped ${f2(10 - nose)} blocks before it (middle at z = ${f2(furthest)}), standing still after: ${f2(steps(path).slice(-10).reduce((a, b) => a + b, 0))} blocks in the last 10 ticks`);
  expect(fastest > 5, `it never got going (${f2(fastest)} blocks/s)`);
  expect(nose <= 10.02, `the nose went ${f2(nose - 10)} blocks into the wall`);
  expect(nose > 9, `it stopped ${f2(10 - nose)} blocks short of the wall`);
  expect(test.getBlock({ x: 6, y, z: 10 }).typeId === "minecraft:stone", "the wall is gone");
  // Reversing away from the wall still works, and backing into a wall behind stops the tail the same way.
  fill(test, "minecraft:stone", { x: 2, y, z: 2 }, { x: 10, y: y + 2, z: 2 });
  hold(driver, 0, -1);
  const back = await follow(test, car, 70);
  letGo(driver);
  const tail = Math.min(...back.map((p) => p.z)) - CARS["furn:family_car"].halfLength;
  note(test, `${CLS}:stops_at_a_wall`, `reversing into a wall: the tail stopped ${f2(tail - 3)} blocks before it`);
  expect(tail >= 2.98 && tail < 4, `reversing, the tail ended ${f2(tail - 3)} blocks from the wall behind`);
}, { maxTicks: 300 });

gametest(CLS, "wont_swing_into_a_wall", async (test) => {
  // Driving along a wall on its left: steering left must not swing the nose into it.
  const y = standY(test);
  fill(test, "minecraft:stone", { x: 8, y, z: 0 }, { x: 8, y: y + 2, z: 12 });
  const car = park(test, "furn:family_car", 6.9, 2.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  hold(driver, 1, 1);
  await follow(test, car, 30);
  letGo(driver);
  const yaw = car.getRotation().y;
  const at = test.relativeLocation(car.location);
  // nose corner nearest the wall
  const r = (yaw * Math.PI) / 180;
  const noseX = at.x - Math.sin(r) * 1.75 + Math.cos(r) * 0.95;
  note(test, `${CLS}:wont_swing_into_a_wall`, `full left lock beside a wall for 1.5 s: turned ${f2(yaw)} degrees then stopped (z = ${f2(at.z)}); nose corner ${f2(8 - noseX)} blocks from the wall`);
  expect(noseX <= 8.15, `the nose corner is ${f2(noseX - 8)} blocks inside the wall (turned ${f2(yaw)} degrees)`);
}, { maxTicks: 200 });

gametest(CLS, "steps_up_one_block", async (test) => {
  // A slab to bump over at z = 4, then a platform one full block up from z = 8 on: the car climbs both without a jump.
  const y = standY(test);
  fill(test, "minecraft:stone", { x: 3, y, z: 8 }, { x: 9, y, z: 12 });
  fill(test, "minecraft:smooth_stone_slab", { x: 3, y, z: 4 }, { x: 9, y, z: 4 });
  const car = park(test, "furn:family_car", 6.5, 1.5);
  await test.idle(5);
  const driver = await getIn(test, car, "driver");
  hold(driver, 0, 1);
  const path = await follow(test, car, 80, (at) => at.z > 10.5);
  letGo(driver);
  const end = path[path.length - 1];
  const heights = [...new Set(path.map((p) => f2(p.y - y)))];
  note(test, `${CLS}:steps_up_one_block`, `drove over a slab and up a full block: ended ${f2(end.y - y)} blocks higher at z = ${f2(end.z)} after ${path.length - 1} ticks (heights on the way: ${heights.join(", ")})`);
  expect(end.z > 10 && Math.abs(end.y - (y + 1)) < 0.05, `it ended at z = ${f2(end.z)}, ${f2(end.y - y)} blocks up (expected past z = 10, 1 block up)`);
}, { maxTicks: 300 });

gametest(CLS, "floats_and_paddles_in_water", async (test) => {
  // A pool two blocks deep. The car must float (not sink to the bottom) and only paddle along.
  const y = standY(test);
  fill(test, "minecraft:stone", { x: 2, y, z: 1 }, { x: 10, y: y + 2, z: 11 });
  fill(test, "minecraft:water", { x: 3, y, z: 2 }, { x: 9, y: y + 1, z: 10 });
  fill(test, "minecraft:air", { x: 3, y: y + 2, z: 2 }, { x: 9, y: y + 2, z: 10 });
  await test.idle(10);
  const car = park(test, "furn:family_car", 6.5, 4.5, undefined, 2.2);
  await test.idle(60);
  const floatY = test.relativeLocation(car.location).y - y;
  const driver = await getIn(test, car, "driver");
  hold(driver, 0, 1);
  const path = await follow(test, car, 40);
  letGo(driver);
  const top = Math.max(...steps(path)) * 20;
  const endY = test.relativeLocation(car.location).y - y;
  note(test, `${CLS}:floats_and_paddles_in_water`, `in a pool 2 deep it floats ${f2(floatY)} blocks above the bottom (${f2(endY)} with a driver, in water: ${car.isInWater}) and paddles at ${f2(top)} blocks/s (10 on land)`);
  expect(floatY > 0.8 && endY > 0.8, `it sank: ${f2(floatY)} blocks above the bottom, ${f2(endY)} with a driver`);
  expect(top > 0.5 && top < 4, `in water it does ${f2(top)} blocks/s (expected a slow paddle)`);
  expect(ridersOf(car).length === 1, "the driver fell out in the water");
}, { maxTicks: 400 });

// Driving off an edge: the car must drop like anything else (gravity is the game's own), not float on at the
// height of the edge or rise. A platform `drop` blocks high from z = 0 to 5, its edge at z = 6; the floor below.
// "letGo": the driver lets go of the stick the moment the car leaves the edge.
const OFF_EDGE_MAX_AIR_TICKS = 30; // 1.5 s; a free fall of 3 blocks takes about 10 ticks
const OFF_EDGE_MAX_RISE = 0.1;
for (const [vehicle, drop, release] of [
  ["family_car", 2, false],
  ["family_car", 3, false],
  ["family_car", 3, true],
  ["school_bus", 2, false],
  ["school_bus", 3, false],
] as const) {
  const name = `drops_off_a_${drop}_block_edge_${vehicle}${release ? "_stick_let_go" : ""}`;
  gametest(CLS, name, async (test) => {
    const y = standY(test);
    const top = y + drop;
    fill(test, "minecraft:stone", { x: 2, y, z: 0 }, { x: 10, y: top - 1, z: 5 });
    const car = park(test, `furn:${vehicle}`, 6.5, 1.5, undefined, drop);
    await test.idle(5);
    const driver = await getIn(test, car, "driver", GameMode.Survival, drop);
    const startY = test.relativeLocation(car.location).y;
    expect(Math.abs(startY - top) < 0.01, `the car starts at y = ${f2(startY)}, not on the platform (${top})`);
    hold(driver, 0, 1);
    // Every tick: where it is and whether it stands on something.
    const path: { at: Vector3; ground: boolean }[] = [];
    let left = -1;
    let landed = -1;
    for (let i = 0; i < 120; i++) {
      await test.idle(1);
      const at = test.relativeLocation(car.location);
      path.push({ at, ground: car.isOnGround });
      if (left < 0 && at.z > 5 && (!car.isOnGround || at.y < top - 0.01)) {
        left = i;
        if (release) letGo(driver);
      } else if (left >= 0 && landed < 0 && car.isOnGround && at.y < y + 0.05) landed = i;
      if (landed >= 0 && i >= landed + 5) break;
      if (at.z > 11.8) break;
    }
    letGo(driver);
    const ys = path.map((p) => p.at.y);
    const highest = Math.max(...ys);
    const end = path[path.length - 1].at;
    const edge = path[Math.max(left, 0)].at;
    const touch = path[Math.max(landed, 0)].at;
    const speedAtEdge = left > 0 ? Math.hypot(edge.x - path[left - 1].at.x, edge.z - path[left - 1].at.z) * 20 : 0;
    const fall = left >= 0 ? path.slice(left, (landed < 0 ? path.length : landed) + 1).map((p) => f2(p.at.y - y)).join(" ") : "";
    note(test, `${CLS}:${name}`, `left the ${drop}-block edge at z = ${f2(edge.z)} doing ${f2(speedAtEdge)} blocks/s (tick ${left}); ${landed < 0 ? "never landed" : `landed ${landed - left} ticks later at z = ${f2(touch.z)}, ${f2(touch.z - edge.z)} blocks on`}; highest ${f2(highest - top)} above the platform, lowest ${f2(Math.min(...ys) - y)} above the floor; 5 ticks after landing at z = ${f2(end.z)}; heights while falling: ${fall}`);
    expect(left >= 0, `it never left the platform (ended at z = ${f2(end.z)}, y = ${f2(end.y)})`);
    expect(highest <= top + OFF_EDGE_MAX_RISE, `it rose ${f2(highest - top)} blocks above the platform`);
    expect(landed >= 0, `it never landed: ${path.length - 1 - left} ticks after the edge it is ${f2(end.y - y)} blocks above the floor at z = ${f2(end.z)}`);
    expect(landed - left <= OFF_EDGE_MAX_AIR_TICKS, `it took ${landed - left} ticks to come down ${drop} blocks (at most ${OFF_EDGE_MAX_AIR_TICKS})`);
    expect(ys.slice(left).every((v, i, all) => i === 0 || v <= all[i - 1] + 0.001), `it went up again on the way down: ${fall}`);
    expect(touch.z > edge.z + 0.5, `it only moved ${f2(touch.z - edge.z)} blocks forward while falling`);
    if (!release) expect(end.z > touch.z + 1, `after landing it drove ${f2(end.z - touch.z)} blocks in ${path.length - 1 - landed} ticks`);
    expect(Math.abs(end.x - 6.5) < 0.05, `it drifted ${f2(end.x - 6.5)} blocks sideways`);
    expect(ridersOf(car)[0]?.id === driver.id, "the driver fell out");
  }, { maxTicks: 300 });
}

// ===== looking after the car =====
gametest(CLS, "nothing_hurts_a_car", async (test) => {
  const car = park(test, "furn:police_car", 6.5, 6.5);
  await test.idle(5);
  const health = (): number => car.getComponent(EntityComponentTypes.Health)?.currentValue ?? -1;
  const before = health();
  const at0 = test.relativeLocation(car.location);
  const player = test.spawnSimulatedPlayer({ x: 4, y: standY(test), z: 6 }, "hitter", GameMode.Survival);
  player.setItem(new ItemStack("minecraft:diamond_sword"), 0, true);
  await test.idle(5);
  for (let i = 0; i < 4; i++) {
    player.attackEntity(car);
    await test.idle(12);
  }
  const zombie = test.spawn("minecraft:zombie", { x: 8, y: standY(test), z: 6 });
  car.applyDamage(15, { cause: EntityDamageCause.entityAttack, damagingEntity: zombie });
  car.applyDamage(15);
  test.getDimension().createExplosion(test.worldLocation({ x: 6.5, y: standY(test) + 0.5, z: 8.5 }), 3, { breaksBlocks: false });
  await test.idle(20);
  const at1 = test.relativeLocation(car.location);
  const moved = Math.hypot(at1.x - at0.x, at1.z - at0.z);
  note(test, `${CLS}:nothing_hurts_a_car`, `4 sword hits, 2 x 15 damage and an explosion beside it: health ${before} -> ${car.isValid ? health() : "gone"}, pushed ${f2(moved)} blocks`);
  expect(car.isValid, "the car was destroyed");
  expect(health() === before && before > 0, `its health went from ${before} to ${health()}`);
  expect(moved < 0.5, `hits pushed it ${f2(moved)} blocks`);
}, { maxTicks: 300 });

gametest(CLS, "car_key_picks_up_the_colour", async (test) => {
  const id = `${CLS}:car_key_picks_up_the_colour`;
  const has = (player: SimulatedPlayer, item: string): number => {
    const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
    let n = 0;
    for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId === item) n += inv.getItem(i)?.amount ?? 0;
    return n;
  };
  const owner = test.spawnSimulatedPlayer({ x: 3, y: standY(test), z: 6 }, "owner", GameMode.Survival);
  await test.idle(5);
  const pink = park(test, "furn:family_car", 6.5, 6.5, "furn:pink");
  await test.idle(5);
  // With someone in it the key does nothing.
  const sitter = await getIn(test, pink, "sitter");
  owner.setItem(new ItemStack("furn:car_key"), 0, true);
  await test.idle(3);
  owner.interactWithEntity(pink);
  await test.idle(10);
  expect(pink.isValid && has(owner, "furn:family_car_pink") === 0, "the key took a car with someone in it");
  pink.getComponent(EntityComponentTypes.Rideable)?.ejectRider(sitter);
  await test.idle(10);
  // Empty car: the key puts it in the inventory, in its colour, and the owner doesn't end up riding.
  owner.interactWithEntity(pink);
  await test.idle(10);
  const gotPink = has(owner, "furn:family_car_pink");
  expect(!pink.isValid, "the key left the pink car standing");
  expect(gotPink === 1, `the owner has ${gotPink} furn:family_car_pink (and ${COLOURS.map((c) => `${has(owner, `furn:family_car_${c}`)} ${c}`).join(", ")})`);
  // A vehicle with no colours comes back as itself.
  const bus = park(test, "furn:school_bus", 6.5, 6.5);
  await test.idle(20);
  owner.interactWithEntity(bus);
  await test.idle(10);
  note(test, id, `key on a pink family car: ${gotPink} furn:family_car_pink in the inventory, car gone; on a school bus: ${has(owner, "furn:school_bus")} furn:school_bus; with someone inside: left alone`);
  expect(!bus.isValid && has(owner, "furn:school_bus") === 1, `the key on the bus gave ${has(owner, "furn:school_bus")} furn:school_bus (bus still there: ${bus.isValid})`);
  expect(owner.getComponent(EntityComponentTypes.Riding) === undefined, "the owner ended up riding");
}, { maxTicks: 300 });

gametest(CLS, "hitting_a_car_without_the_key_leaves_it", async (test) => {
  const car = park(test, "furn:family_car", 6.5, 6.5, "furn:pink");
  await test.idle(5);
  const health = (): number => car.getComponent(EntityComponentTypes.Health)?.currentValue ?? -1;
  const before = health();
  const hits: string[] = [];
  const seen = world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
    if (hitEntity.id === car.id) hits.push(damagingEntity.id);
  });
  test.runOnFinish(() => world.afterEvents.entityHitEntity.unsubscribe(seen));
  const player = test.spawnSimulatedPlayer({ x: 4, y: standY(test), z: 6 }, "hitter", GameMode.Survival);
  await test.idle(5);
  // Empty hand, then something that isn't the key.
  player.attackEntity(car);
  await test.idle(12);
  player.setItem(new ItemStack("minecraft:stick"), 0, true);
  await test.idle(3);
  player.attackEntity(car);
  await test.idle(12);
  const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
  let cars = 0;
  for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId.startsWith("furn:family_car")) cars++;
  note(test, `${CLS}:hitting_a_car_without_the_key_leaves_it`, `2 hits without the key (empty hand, a stick): ${hits.filter((h) => h === player.id).length} hit events reached the script (each shows the hint), car ${car.isValid ? "still there" : "gone"}, health ${before} -> ${car.isValid ? health() : "gone"}, ${cars} cars in the inventory`);
  expect(hits.filter((h) => h === player.id).length === 2, `the script saw ${hits.length} of the 2 hits, so the hint can't show`);
  expect(car.isValid, "a hit without the key removed the car");
  expect(health() === before && before > 0, `its health went from ${before} to ${health()}`);
  expect(cars === 0, "a hit without the key gave the car as an item");
}, { maxTicks: 200 });

gametest(CLS, "hitting_a_car_with_the_key_picks_it_up", async (test) => {
  const id = `${CLS}:hitting_a_car_with_the_key_picks_it_up`;
  const has = (player: SimulatedPlayer, item: string): number => {
    const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
    let n = 0;
    for (let i = 0; inv && i < inv.size; i++) if (inv.getItem(i)?.typeId === item) n += inv.getItem(i)?.amount ?? 0;
    return n;
  };
  const owner = test.spawnSimulatedPlayer({ x: 3, y: standY(test), z: 6 }, "owner", GameMode.Survival);
  await test.idle(5);
  const blue = park(test, "furn:family_car", 6.5, 6.5, "furn:blue");
  await test.idle(5);
  // With someone in it a hit with the key does nothing.
  const sitter = await getIn(test, blue, "sitter");
  owner.setItem(new ItemStack("furn:car_key"), 0, true);
  await test.idle(3);
  owner.attackEntity(blue);
  await test.idle(10);
  const busy = blue.isValid && has(owner, "furn:family_car_blue") === 0;
  expect(busy, "a hit with the key took a car with someone in it");
  blue.getComponent(EntityComponentTypes.Rideable)?.ejectRider(sitter);
  await test.idle(10);
  // Empty car: a hit with the key puts it in the inventory, in its colour.
  owner.attackEntity(blue);
  await test.idle(10);
  const got = has(owner, "furn:family_car_blue");
  note(test, id, `hit with the key on a blue family car: ${got} furn:family_car_blue in the inventory, car ${blue.isValid ? "still there" : "gone"}; with someone inside: left alone`);
  expect(!blue.isValid, "a hit with the key left the car standing");
  expect(got === 1, `the owner has ${got} furn:family_car_blue`);
  expect(owner.getComponent(EntityComponentTypes.Riding) === undefined, "the owner ended up riding");
}, { maxTicks: 300 });

gametest(CLS, "horn_switches_the_police_siren", async (test) => {
  const car = park(test, "furn:police_car", 6.5, 6.5);
  await test.idle(5);
  const siren = (): boolean => car.getProperty("furn:siren") === true;
  expect(!siren(), "a new police car has its siren on");
  const driver = await getIn(test, car, "driver");
  const passenger = await getIn(test, car, "passenger");
  honk(passenger);
  await test.idle(5);
  expect(!siren(), "the passenger's horn switched the siren");
  honk(driver);
  await test.idle(5);
  const on = siren();
  await test.idle(15);
  honk(driver);
  await test.idle(5);
  const off = !siren();
  // The other horn: using the Car Key while driving.
  await test.idle(15);
  driver.setItem(new ItemStack("furn:car_key"), 0, true);
  await test.idle(3);
  driver.useItemInSlot(0);
  await test.idle(5);
  const byKey = siren();
  driver.stopUsingItem();
  await test.idle(15);
  honk(driver);
  await test.idle(5);
  expect(byKey, "using the Car Key while driving didn't honk");
  expect(ridersOf(car)[0]?.id === driver.id, "using the key threw the driver out");
  // A real player honks with Jump; see whether a simulated player's jump reaches the script too.
  await test.idle(15);
  driver.jump();
  await test.idle(5);
  note(test, `${CLS}:horn_switches_the_police_siren`, `driver's horn: siren ${on ? "on" : "still off"}, again: ${off ? "off" : "still on"}; using the Car Key while driving: ${byKey ? "on" : "nothing"}; a simulated jump ${siren() ? "also honks (siren on)" : "doesn't reach the horn"}; passenger's horn: nothing`);
  expect(on, "the driver's horn didn't switch the siren on");
  expect(off, "the second honk didn't switch it off");
  // Other vehicles honk without a siren.
  const bus = park(test, "furn:school_bus", 6.5, 2.5);
  await test.idle(5);
  const busDriver = await getIn(test, bus, "busdriver");
  honk(busDriver);
  await test.idle(5);
  expect(bus.getProperty("furn:siren") === false, "the bus has a siren");
}, { maxTicks: 300 });

gametest(
  CLS,
  "headlights_at_night",
  async (test) => {
    // Own batch: it changes the time of day.
    const id = `${CLS}:headlights_at_night`;
    const was = world.getTimeOfDay();
    test.runOnFinish(() => world.setTimeOfDay(was));
    const car = park(test, "furn:family_car", 6.5, 2.5);
    await test.idle(5);
    const driver = await getIn(test, car, "driver");
    world.setTimeOfDay(6000);
    hold(driver, 0, 0.3); // a gentle push on the stick: 3 blocks/s
    await test.idle(12);
    const byDay = lightsIn(test);
    world.setTimeOfDay(18000);
    const seen: number[] = [];
    let most = 0;
    for (let i = 0; i < 6; i++) {
      await test.idle(5);
      const n = lightsIn(test);
      seen.push(n);
      most = Math.max(most, n);
    }
    letGo(driver);
    await test.idle(20);
    const parked = lightsIn(test);
    // Getting out puts the light out...
    car.getComponent(EntityComponentTypes.Rideable)?.ejectRiders();
    await test.idle(8);
    const afterOut = lightsIn(test);
    // ...and a light block left behind (a crash, a reload) removes itself.
    test.setBlockType(LIGHT_BLOCK, { x: 2, y: standY(test) + 1, z: 11 });
    const stray = lightsIn(test);
    await test.idle(45);
    const strayAfter = lightsIn(test);
    note(test, id, `light blocks by day: ${byDay}; at night while driving (every 5 ticks): ${seen.join(", ")}; standing still with the driver in: ${parked}; after getting out: ${afterOut}; a stray one: ${stray} -> ${strayAfter} after 2 s`);
    expect(byDay === 0, `${byDay} light blocks by day`);
    expect(seen.slice(1).every((n) => n === 1), `at night a driven car should carry exactly one light block: ${seen.join(", ")}`);
    expect(parked === 1, `${parked} light blocks while the driver sits in the parked car`);
    expect(afterOut === 0, `${afterOut} light blocks left after the driver got out`);
    expect(stray === 1 && strayAfter === 0, `a stray light block didn't remove itself (${stray} -> ${strayAfter})`);
  },
  { maxTicks: 300, batch: "cars_night" },
);
