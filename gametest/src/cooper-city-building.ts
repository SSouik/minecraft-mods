// Cooper City Building: the garage doors (2026-12-28), driven by Core's multi-block code (MULTI_BLOCKS and the
// furn:fridge component in Cooper-City-Core/src/main.ts). A 3 x 2 door: placed as one piece from its bottom
// middle, a tap on any part rolls the whole door up or down, breaking any part removes all of it and drops one item.
// Open, the doorway has no collision: players and Cooper City cars go through.
import { BlockPermutation, Direction, Entity, EntityComponentTypes, GameMode, ItemStack, Vector3 } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const CLS = "cooper-city-building";
const DOORS = ["furn:garage_door_white", "furn:garage_door_oak"];
const DOOR = DOORS[0];
type Facing = "north" | "south" | "east" | "west";
/** Unit vectors, test coordinates (+x east, +z south). */
const FRONT: Record<Facing, Vector3> = { north: { x: 0, y: 0, z: -1 }, south: { x: 0, y: 0, z: 1 }, east: { x: 1, y: 0, z: 0 }, west: { x: -1, y: 0, z: 0 } };
/** The viewer stands in front of the door, looking at it: their left hand, worked out by hand (not Core's maths). */
const VIEWER_LEFT: Record<Facing, Vector3> = { south: { x: -1, y: 0, z: 0 }, north: { x: 1, y: 0, z: 0 }, east: { x: 0, y: 0, z: 1 }, west: { x: 0, y: 0, z: -1 } };
/** furn:cell of each part, by [column from the viewer's left, row]: the anchor (bottom middle) is 0. Must match the block's geometry slices. */
const CELL_AT = [[1, 0, 2], [3, 4, 5]];

const f2 = (n: number): string => n.toFixed(2);
const add = (a: Vector3, b: Vector3, k = 1): Vector3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const num = (test: Test, p: Vector3, state: string): number => {
  const v = test.getBlock(p).permutation.getState(state as never) as unknown;
  return typeof v === "number" ? v : -1;
};
function fill(test: Test, block: string, from: Vector3, to: Vector3, except: (p: Vector3) => boolean = () => false): void {
  for (let x = from.x; x <= to.x; x++) for (let y = from.y; y <= to.y; y++) for (let z = from.z; z <= to.z; z++) if (!except({ x, y, z })) test.setBlockType(block, { x, y, z });
}

/** Where every part of a door at `anchor` facing `facing` must be: [column, row] -> position. */
function partsOf(anchor: Vector3, facing: Facing): { pos: Vector3; col: number; row: number }[] {
  const out: { pos: Vector3; col: number; row: number }[] = [];
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) out.push({ pos: add(add(anchor, VIEWER_LEFT[facing], 1 - col), { x: 0, y: row, z: 0 }), col, row });
  return out;
}
/** Every block of this type in the test area. */
function cellsOf(test: Test, id: string): Vector3[] {
  const found: Vector3[] = [];
  for (let x = 0; x < 13; x++) for (let y = 1; y < 9; y++) for (let z = 0; z < 13; z++) if (test.getBlock({ x, y, z }).typeId === id) found.push({ x, y, z });
  return found;
}
/** Sets a door facing a way, as a player would place it (Core's onPlace runs for script placement too). */
async function put(test: Test, id: string, p: Vector3, facing: Facing): Promise<void> {
  test.setBlockPermutation(BlockPermutation.resolve(id).withState("minecraft:cardinal_direction" as never, facing as never), p);
  await test.idle(3);
}
async function tap(test: Test, player: SimulatedPlayer, p: Vector3, face?: Direction): Promise<void> {
  player.lookAtBlock(p);
  await test.idle(2);
  player.interactWithBlock(p, face);
  await test.idle(3);
}
const openStates = (test: Test, parts: Vector3[]): string => parts.map((p) => num(test, p, "furn:open")).join("");
/** Dropped items of this type near the middle of the test area. */
function dropped(test: Test, id: string): number {
  let n = 0;
  for (const e of test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation({ x: 6.5, y: 2, z: 6.5 }), maxDistance: 10 })) {
    const item = e.getComponent(EntityComponentTypes.Item)?.itemStack;
    if (item?.typeId === id) n += item.amount;
  }
  return n;
}

// ===== placing: all six parts, the right way round, every facing =====
for (const id of DOORS)
  for (const facing of ["south", "west", "north", "east"] as Facing[]) {
    const name = `${id.slice(5)}_places_every_part_facing_${facing}`;
    gametest(CLS, name, async (test) => {
      const y = standY(test);
      const anchor = { x: 6, y, z: 6 };
      await put(test, id, anchor, facing);
      const want = partsOf(anchor, facing);
      const got = cellsOf(test, id);
      const wrong = want.filter(({ pos, col, row }) => {
        const b = test.getBlock(pos);
        return b.typeId !== id || num(test, pos, "furn:cell") !== CELL_AT[row][col] || b.permutation.getState("minecraft:cardinal_direction" as never) !== facing || num(test, pos, "furn:open") !== 0;
      });
      const map = [1, 0].map((row) => [0, 1, 2].map((col) => num(test, want.find((w) => w.col === col && w.row === row)!.pos, "furn:cell")).join(" ")).join(" / ");
      note(test, `${CLS}:${name}`, `${got.length}/6 parts; furn:cell seen from the front, top row / bottom row: ${map}`);
      expect(got.length === 6, `placed ${got.length} parts, expected 6`);
      expect(wrong.length === 0, `${wrong.length} parts are missing, turned the wrong way, open or have the wrong furn:cell (front view ${map}; expected 3 4 5 / 1 0 2)`);
    });
  }

gametest(CLS, "garage_door_needs_room", async (test) => {
  // A player places two doors: one in the open (control), one where a block stands in its top right corner.
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 6, y, z: 11 }, "garage_placer", GameMode.Creative);
  await test.idle(5);
  const blocker = { x: 10, y: y + 1, z: 6 };
  test.setBlockType("minecraft:stone", blocker);
  player.setItem(new ItemStack(DOOR, 2), 0, true);
  const counts: number[] = [];
  for (const x of [3, 9]) { // the open spot first; a use straight after another is ignored
    player.lookAtBlock({ x, y: y - 1, z: 6 });
    await test.idle(2);
    player.useItemInSlotOnBlock(0, { x, y: y - 1, z: 6 }, Direction.Up);
    await test.idle(20);
    counts.push(cellsOf(test, DOOR).filter((p) => Math.abs(p.x - x) <= 1).length);
  }
  note(test, `${CLS}:garage_door_needs_room`, `parts placed in the open: ${counts[0]}; with a block where the top right goes: ${counts[1]}`);
  expect(counts[0] === 6, `control: a door placed in the open should have 6 parts (got ${counts[0]})`);
  expect(counts[1] === 0, `a door was placed with no room for it (${counts[1]} parts)`);
  expect(test.getBlock(blocker).typeId === "minecraft:stone", "the block in the way was replaced");
}, { maxTicks: 120 });

// ===== tapping: any part opens or closes the whole door; open, the doorway is clear =====
/** A stone wall across the test area at z = 6, 3 high, with the door's 3 x 2 hole at x 5..7. */
function wallWithDoorway(test: Test): void {
  const y = standY(test);
  fill(test, "minecraft:stone", { x: 0, y, z: 6 }, { x: 12, y: y + 2, z: 6 }, (p) => p.x >= 5 && p.x <= 7 && p.y <= y + 1);
}
/** Walks a player straight at the doorway from the south for `ticks` ticks: the furthest north (smallest z) reached. */
async function walkNorth(test: Test, player: SimulatedPlayer, ticks: number): Promise<number> {
  const y = standY(test);
  const z0 = test.worldLocation({ x: 0, y, z: 0 }).z;
  player.moveToLocation({ x: 6.5, y, z: 1.5 });
  let least = Infinity;
  for (let i = 0; i < ticks; i += 2) {
    await test.idle(2);
    least = Math.min(least, player.location.z - z0);
  }
  player.stopMoving();
  return least;
}

gametest(CLS, "garage_door_taps_open_and_shut", async (test) => {
  const y = standY(test);
  wallWithDoorway(test);
  const anchor = { x: 6, y, z: 6 };
  await put(test, DOOR, anchor, "south");
  const parts = partsOf(anchor, "south").map((p) => p.pos);
  const player = test.spawnSimulatedPlayer({ x: 6, y, z: 10 }, "garage_tapper", GameMode.Survival);
  await test.idle(5);
  // Closed it is solid: the player walks into it and stays south of it.
  const closedReach = await walkNorth(test, player, 40);
  // A tap on the bottom left part (not the one placed) opens all six.
  await tap(test, player, { x: 5, y, z: 6 }, Direction.South);
  const opened = openStates(test, parts);
  const throughAt = await walkNorth(test, player, 60);
  // From the far side, a tap on the rolled-up strip at the top closes it again.
  await tap(test, player, { x: 6, y: y + 1, z: 6 }, Direction.North);
  const shut = openStates(test, parts);
  note(test, `${CLS}:garage_door_taps_open_and_shut`, `closed: the player got to z ${f2(closedReach)} (door at 6..7); a tap on the bottom left: furn:open ${opened}; walked to z ${f2(throughAt)}; a tap on the top strip from inside: furn:open ${shut}`);
  expect(closedReach > 6.5, `the closed door let the player into the doorway (z ${f2(closedReach)})`);
  expect(opened === "111111", `a tap on one part left the door as ${opened}, expected all six open`);
  expect(throughAt < 4, `the open door didn't let the player through (got to z ${f2(throughAt)}, the door is at 6)`);
  expect(shut === "000000", `a tap on the top strip of the open door left it as ${shut}, expected all six shut`);
}, { maxTicks: 300 });

gametest(CLS, "family_car_drives_through_an_open_garage_door", async (test) => {
  // The car drives north at the doorway twice: shut, it stops before the door; open, its nose comes out the other side.
  const y = standY(test);
  wallWithDoorway(test);
  const anchor = { x: 6, y, z: 6 };
  await put(test, DOOR, anchor, "south");
  const parts = partsOf(anchor, "south").map((p) => p.pos);
  const run = async (open: number): Promise<number> => {
    for (const p of parts) if (num(test, p, "furn:open") !== open) test.setBlockPermutation(test.getBlock(p).permutation.withState("furn:open" as never, open as never), p);
    const car = test.getDimension().spawnEntity("furn:family_car", test.worldLocation({ x: 6.5, y, z: 11 }), { initialRotation: 180 });
    test.runOnFinish(() => {
      if (car.isValid) car.remove();
    });
    await test.idle(5);
    const driver = test.spawnSimulatedPlayer({ x: 4, y, z: 11 }, `garage_driver_${open}`, GameMode.Survival);
    await test.idle(5);
    driver.interactWithEntity(car);
    await test.idle(5);
    expect((car.getComponent(EntityComponentTypes.Rideable)?.getRiders() ?? []).some((r: Entity) => r.id === driver.id), "the driver didn't get in");
    driver.runCommand("scriptevent furn:car_input 0 1");
    let least = Infinity;
    // Let go once the nose is 2 blocks past the wall, so the car stays near this test.
    for (let i = 0; i < 60 && least - 1.75 > 4; i++) {
      await test.idle(1);
      least = Math.min(least, test.relativeLocation(car.location).z);
    }
    driver.runCommand("scriptevent furn:car_input off");
    car.clearVelocity();
    car.getComponent(EntityComponentTypes.Rideable)?.ejectRiders();
    car.remove();
    driver.remove();
    await test.idle(2);
    return least - 1.75; // the nose, 1.75 blocks ahead of the middle
  };
  const shutNose = await run(0);
  const openNose = await run(1);
  note(test, `${CLS}:family_car_drives_through_an_open_garage_door`, `the family car's nose got to z ${f2(shutNose)} with the door shut (the closed panel is at 6.4 to 6.6) and to z ${f2(openNose)} with it open`);
  expect(shutNose > 6.3, `the car drove into the shut door (nose at z ${f2(shutNose)})`);
  expect(openNose < 5, `the car didn't get through the open door (nose at z ${f2(openNose)}, the far side of the wall is 6)`);
}, { maxTicks: 400, batch: "cooper-city-building-car" });

// ===== breaking: any part takes the whole door and drops one item =====
for (const [col, row, open] of [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0], [1, 1, 1]] as [number, number, number][]) {
  const name = `garage_door_breaks_whole_from_${["bottom", "top"][row]}_${["left", "middle", "right"][col]}${open ? "_open" : ""}`;
  gametest(CLS, name, async (test) => {
    const y = standY(test);
    const anchor = { x: 6, y, z: 6 };
    await put(test, DOOR, anchor, "south");
    const parts = partsOf(anchor, "south");
    if (open) for (const { pos } of parts) test.setBlockPermutation(test.getBlock(pos).permutation.withState("furn:open" as never, 1 as never), pos);
    const target = parts.find((p) => p.col === col && p.row === row)!.pos;
    // A survival player breaks it by hand, so the game drops what it drops.
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 9 }, `garage_breaker_${col}${row}`, GameMode.Survival);
    await test.idle(5);
    player.lookAtBlock(target);
    await test.idle(2);
    player.breakBlock(target, Direction.South);
    let ticks = 0;
    while (test.getBlock(target).typeId === DOOR && ticks < 300) {
      await test.idle(5);
      ticks += 5;
    }
    player.stopBreakingBlock();
    await test.idle(20);
    const left = cellsOf(test, DOOR).length;
    // Counted on the ground and in the breaker's pockets, in case it picked the item up.
    const inv = player.getComponent(EntityComponentTypes.Inventory)?.container;
    let picked = 0;
    if (inv) for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.typeId === DOOR) picked += inv.getItem(i)!.amount;
    const items = dropped(test, DOOR) + picked;
    note(test, `${CLS}:${name}`, `broken by hand in about ${f2(ticks / 20)} s: ${left} parts left standing, ${items} garage door item(s) dropped`);
    expect(test.getBlock(target).typeId !== DOOR, "the player couldn't break the part");
    expect(left === 0, `breaking one part left ${left} parts standing`);
    expect(items === 1, `breaking the door dropped ${items} garage door items, expected 1`);
  }, { maxTicks: 400 });
}
