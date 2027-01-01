// Cooper City: the room add-ons have no script of their own; Core's script must drive their blocks
// (one custom component registration for every pack, since the room split 2026-12-21).
import { BlockPermutation, Direction, Entity, EntityComponentTypes, EntityRidingComponent, GameMode, ItemStack, Player, Vector3, world } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note } from "./harness.js";

/** One block per room add-on whose tap flips a state (an empty-handed tap). */
const TOGGLES: { room: string; block: string; state: string }[] = [
  { room: "Kitchen", block: "furn:microwave_steel", state: "furn:open" },
  { room: "Living Room", block: "furn:table_lamp_white", state: "furn:off" },
  { room: "Bathroom", block: "furn:vanity_cabinet", state: "furn:open" },
  { room: "Bathroom", block: "furn:sink", state: "furn:on" },
  { room: "Bedroom", block: "furn:nightstand_oak", state: "furn:open" },
  { room: "Game Room", block: "furn:gaming_pc", state: "furn:on" },
  { room: "Building", block: "furn:window_vinyl", state: "furn:open" },
];

gametest(
  "cooper-city",
  "room_blocks_work_with_core_script",
  async (test) => {
    const player = test.spawnSimulatedPlayer({ x: 6, y: 1, z: 2 }, "tapper", GameMode.Survival);
    await test.idle(10);
    const broken: string[] = [];
    for (const [i, t] of TOGGLES.entries()) {
      const at: Vector3 = { x: 2 + i, y: 1, z: 4 };
      test.setBlockType(t.block, at);
      const before = test.getBlock(at).permutation.getState(t.state as never);
      player.lookAtBlock(at);
      player.interactWithBlock(at);
      await test.idle(5);
      const after = test.getBlock(at).permutation.getState(t.state as never);
      if (after === before) broken.push(`${t.room} ${t.block} (${t.state} stayed ${String(before)})`);
    }
    note(test, "cooper-city:room_blocks_work_with_core_script", `${TOGGLES.length - broken.length}/${TOGGLES.length} room blocks reacted to a tap`);
    expect(broken.length === 0, `tapping did nothing: ${broken.join(", ")}`);
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "sit_on_living_room_couch",
  async (test) => {
    const at: Vector3 = { x: 6, y: 1, z: 6 };
    test.setBlockType("furn:couch_blue", at);
    const player = test.spawnSimulatedPlayer({ x: 6, y: 1, z: 4 }, "sitter", GameMode.Survival);
    await test.idle(10);
    player.lookAtBlock(at);
    player.interactWithBlock(at);
    await test.idle(10);
    const seat = player.getComponent(EntityComponentTypes.Riding) as EntityRidingComponent | undefined;
    const on = seat?.entityRidingOn?.typeId;
    note(test, "cooper-city:sit_on_living_room_couch", `player rides ${on ?? "nothing"}`);
    expect(on === "furn:seat", `tapping a couch didn't seat the player (riding ${on ?? "nothing"})`);
  },
  { maxTicks: 200 },
);

// ===== helpers =====
// Relative coordinates: the structure's stone floor is at y = 1 (GameTest counts from one block below
// the structure), so furniture stands at y = 2. ground() checks that instead of trusting it.
type Facing = "north" | "south" | "east" | "west";
const at = (x: number, z: number, up = 0): Vector3 => ({ x, y: 2 + up, z });
const ANCHOR = at(6, 6);
const num = (test: Test, p: Vector3, state: string): number => {
  const v = test.getBlock(p).permutation.getState(state as never) as unknown;
  return typeof v === "number" ? v : -1;
};
function ground(test: Test): void {
  expect(test.getBlock({ x: 6, y: 1, z: 6 }).typeId === "minecraft:stone" && test.getBlock(ANCHOR).isAir, "the test floor isn't at relative y = 1");
}

/** A creative player standing south of the anchor (z = 10), so the front of furniture facing south is towards it. */
async function helper(test: Test, name: string, x = 6, z = 10): Promise<SimulatedPlayer> {
  ground(test);
  const player = test.spawnSimulatedPlayer(at(x, z), name, GameMode.Creative);
  await test.idle(5);
  return player;
}

/** Sets a block facing a way, as a player would place it (Core's onPlace runs for script placement too). */
async function put(test: Test, id: string, p: Vector3, facing: Facing = "south"): Promise<void> {
  let perm = BlockPermutation.resolve(id);
  if (perm.getState("minecraft:cardinal_direction" as never) !== undefined) perm = perm.withState("minecraft:cardinal_direction" as never, facing as never);
  test.setBlockPermutation(perm, p);
  await test.idle(3);
}

async function tap(test: Test, player: SimulatedPlayer, p: Vector3, face?: Direction): Promise<void> {
  player.lookAtBlock(p);
  await test.idle(2);
  player.interactWithBlock(p, face);
  await test.idle(3);
}

/** Every block of this type in the test area. */
function cellsOf(test: Test, id: string): Vector3[] {
  const found: Vector3[] = [];
  for (let x = 0; x < 13; x++)
    for (let y = 2; y < 9; y++)
      for (let z = 0; z < 13; z++) if (test.getBlock({ x, y, z }).typeId === id) found.push({ x, y, z });
  return found;
}

const ridingOn = (player: Player): Entity | undefined => (player.getComponent(EntityComponentTypes.Riding) as EntityRidingComponent | undefined)?.entityRidingOn;

/** Stand up from a seat (what sneaking does). */
function standUp(player: Player): void {
  ridingOn(player)?.getComponent(EntityComponentTypes.Rideable)?.ejectRiders();
}

function seatsIn(test: Test): Entity[] {
  return test.getDimension().getEntities({ type: "furn:seat", location: test.worldLocation({ x: 6.5, y: 2, z: 6.5 }), maxDistance: 9 });
}

function count(player: Player, id: string): number {
  const inv = player.getComponent(EntityComponentTypes.Inventory)!.container!;
  let n = 0;
  for (let i = 0; i < inv.size; i++) {
    const it = inv.getItem(i);
    if (it?.typeId === id) n += it.amount;
  }
  return n;
}

// ===== multi-block furniture: placing fills every cell, a tap reaches every cell, breaking one removes all =====
const MULTI: { id: string; room: string; cells: number; toggle?: string }[] = [
  { id: "furn:medium_stand_tv", room: "Living Room", cells: 2, toggle: "furn:on" },
  { id: "furn:large_wall_tv", room: "Living Room", cells: 6, toggle: "furn:on" },
  { id: "furn:xl_ceiling_tv", room: "Living Room", cells: 12, toggle: "furn:on" },
  { id: "furn:fireplace_stone", room: "Living Room", cells: 4, toggle: "furn:on" },
  { id: "furn:wood_stove", room: "Living Room", cells: 2, toggle: "furn:on" },
  { id: "furn:chimney_brick", room: "Living Room", cells: 2 },
  { id: "furn:fridge_steel", room: "Kitchen", cells: 2, toggle: "furn:open" },
  { id: "furn:arcade_machine_red", room: "Game Room", cells: 2, toggle: "furn:on" },
  { id: "furn:wardrobe_oak", room: "Bedroom", cells: 2, toggle: "furn:open" },
  { id: "furn:single_bed_blue", room: "Bedroom", cells: 2 },
  { id: "furn:double_bed_blue", room: "Bedroom", cells: 4 },
  { id: "furn:bunk_bed_oak", room: "Bedroom", cells: 4 },
  { id: "furn:tall_window_vinyl", room: "Building", cells: 2, toggle: "furn:open" },
  { id: "furn:wide_window_wood", room: "Building", cells: 2, toggle: "furn:open" },
  { id: "furn:picture_window_metal", room: "Building", cells: 4 },
  { id: "furn:front_door_red", room: "Building", cells: 2, toggle: "furn:open" },
  // Streets (Town, 2027-01-01): the tap on a street-name sign goes to the next name (0 -> 1).
  { id: "furn:street_lamp", room: "Town", cells: 3, toggle: "furn:on" },
  { id: "furn:traffic_light", room: "Town", cells: 3 },
  { id: "furn:stop_sign", room: "Town", cells: 2 },
  { id: "furn:speed_limit_sign", room: "Town", cells: 2 },
  { id: "furn:street_name_sign", room: "Town", cells: 2, toggle: "furn:name" },
];

for (const m of MULTI) {
  const name = `multi_block_${m.id.slice(5)}`;
  gametest(
    "cooper-city",
    name,
    async (test) => {
      const player = await helper(test, `mb_${m.id.slice(5, 20)}`);
      // A ceiling TV hangs down from its anchor: place it high enough.
      const anchor = m.id.includes("ceiling") ? at(6, 6, 3) : ANCHOR;
      await put(test, m.id, anchor);
      const placed = cellsOf(test, m.id);
      note(test, `cooper-city:${name}`, `${m.room}: ${placed.length}/${m.cells} cells`);
      expect(placed.length === m.cells, `${m.id}: placed ${placed.length} cells, expected ${m.cells}`);
      expect(new Set(placed.map((p) => num(test, p, "furn:cell"))).size === m.cells, `${m.id}: the cells don't each have their own furn:cell`);
      if (m.toggle) {
        await tap(test, player, anchor);
        const off = placed.filter((p) => num(test, p, m.toggle!) !== 1);
        expect(off.length === 0, `${m.id}: a tap left ${off.length} of ${m.cells} cells without ${m.toggle} = 1`);
      }
      // Break a cell that isn't the anchor: the whole piece goes.
      const other = placed.find((p) => p.x !== anchor.x || p.y !== anchor.y || p.z !== anchor.z)!;
      player.breakBlock(other);
      await test.idle(5);
      const left = cellsOf(test, m.id).length;
      expect(left === 0, `${m.id}: breaking one cell left ${left} cells standing`);
    },
    { maxTicks: 200 },
  );
}

gametest(
  "cooper-city",
  "multi_block_needs_room",
  async (test) => {
    // A player places a fridge (2 high) under a block: it doesn't fit, so nothing is placed. Control: in the open it is.
    const player = await helper(test, "no_room");
    test.setBlockType("minecraft:stone", at(4, 6, 1));
    player.setItem(new ItemStack("furn:fridge_steel", 2), 0, true);
    for (const x of [8, 4]) { // the open one first; a use straight after another is ignored
      player.lookAtBlock({ x, y: 1, z: 6 });
      await test.idle(2);
      player.useItemInSlotOnBlock(0, { x, y: 1, z: 6 }, Direction.Up);
      await test.idle(20);
    }
    const low = [at(4, 6), at(4, 6, 1)].filter((p) => test.getBlock(p).typeId === "furn:fridge_steel").length;
    const open = [at(8, 6), at(8, 6, 1)].filter((p) => test.getBlock(p).typeId === "furn:fridge_steel").length;
    note(test, "cooper-city:multi_block_needs_room", `fridge cells under a low ceiling: ${low}; in the open: ${open}`);
    expect(open === 2, `control: a fridge placed in the open should have 2 cells (got ${open})`);
    expect(low === 0, `a fridge was placed with no room above it (${low} cells)`);
    expect(test.getBlock(at(4, 6, 1)).typeId === "minecraft:stone", "the block above was replaced");
  },
  { maxTicks: 100 },
);

// ===== couches and bathtubs =====
gametest(
  "cooper-city",
  "couches_join_into_a_row",
  async (test) => {
    const player = await helper(test, "couch_row");
    for (const x of [5, 6, 7]) await put(test, "furn:couch_red", at(x, 6));
    const sides = (x: number) => [num(test, at(x, 6), "furn:join_left"), num(test, at(x, 6), "furn:join_right")];
    const row = [5, 6, 7].map((x) => sides(x).join("")).join(" ");
    note(test, "cooper-city:couches_join_into_a_row", `join left/right per couch: ${row}`);
    expect(sides(6)[0] === 1 && sides(6)[1] === 1, `the middle couch didn't join on both sides (${row})`);
    expect(sides(5)[0] + sides(5)[1] === 1 && sides(7)[0] + sides(7)[1] === 1, `each end couch should join on one side (${row})`);
    player.breakBlock(at(6, 6));
    await test.idle(5);
    const after = [5, 7].map((x) => sides(x)[0] + sides(x)[1]);
    expect(after[0] === 0 && after[1] === 0, `after breaking the middle couch the ends stayed joined (${after.join(",")})`);
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "couch_corner",
  async (test) => {
    // A faces south; B stands in front of A facing sideways (east): A becomes a corner, B joins it. Control: B facing south.
    await helper(test, "corner");
    await put(test, "furn:couch_blue", at(6, 5), "south");
    await put(test, "furn:couch_blue", at(6, 6), "east");
    const corner = num(test, at(6, 5), "furn:corner");
    await put(test, "furn:couch_blue", at(9, 5), "south");
    await put(test, "furn:couch_blue", at(9, 6), "south");
    const control = num(test, at(9, 5), "furn:corner");
    note(test, "cooper-city:couch_corner", `furn:corner with a sideways couch in front ${corner}; with one facing the same way ${control}`);
    expect(corner === 1 || corner === 2, `the couch with a sideways couch in front didn't become a corner (${corner})`);
    expect(control === 0, `a couch with a same-facing couch in front became a corner (${control})`);
  },
  { maxTicks: 150 },
);

// ===== rugs (Living Room, 2026-12-22): same-id rugs join in world directions (no facing) =====
// furn:rug_n/e/s/w = 1 where a rug of the same id is beside it (that border hidden). Test coordinates: +x east, +z south.
/** A rug's sides as "nesw", e.g. "0110" = joined east and south. */
const rugSides = (test: Test, p: Vector3): string => ["n", "e", "s", "w"].map((s) => num(test, p, `furn:rug_${s}`)).join("");

gametest(
  "cooper-city",
  "rug_2x2_borders_outside",
  async (test) => {
    ground(test);
    for (const [x, z] of [[5, 5], [6, 5], [5, 6], [6, 6]]) await put(test, "furn:rug_persian", at(x, z));
    // nesw per block: the NW block joins east and south, and so on; each keeps a border on its two outer sides only.
    const want: [number, number, string][] = [[5, 5, "0110"], [6, 5, "0011"], [5, 6, "1100"], [6, 6, "1001"]];
    const seen = want.map(([x, z]) => `${x},${z}:${rugSides(test, at(x, z))}`).join(" ");
    note(test, "cooper-city:rug_2x2_borders_outside", `nesw per rug: ${seen}`);
    for (const [x, z, sides] of want) expect(rugSides(test, at(x, z)) === sides, `rug at ${x},${z} should be ${sides} (n e s w), is ${rugSides(test, at(x, z))} (${seen})`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city",
  "rug_row_middle_joins",
  async (test) => {
    ground(test);
    for (const x of [5, 6, 7]) await put(test, "furn:rug_red", at(x, 6));
    const row = [5, 6, 7].map((x) => rugSides(test, at(x, 6)));
    note(test, "cooper-city:rug_row_middle_joins", `nesw per rug, west to east: ${row.join(" ")}`);
    expect(row[1] === "0101", `the middle rug should join east and west only (${row.join(" ")})`);
    expect(row[0] === "0100" && row[2] === "0001", `the end rugs should join only towards the middle (${row.join(" ")})`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city",
  "rug_break_restores_border",
  async (test) => {
    const player = await helper(test, "rug_break");
    for (const x of [5, 6, 7]) await put(test, "furn:rug_striped", at(x, 6));
    const before = [5, 7].map((x) => rugSides(test, at(x, 6)));
    player.breakBlock(at(6, 6));
    await test.idle(5);
    const after = [5, 7].map((x) => rugSides(test, at(x, 6)));
    note(test, "cooper-city:rug_break_restores_border", `ends before ${before.join(" ")}, after breaking the middle ${after.join(" ")}`);
    expect(test.getBlock(at(6, 6)).isAir, "the middle rug wasn't broken");
    expect(before[0] === "0100" && before[1] === "0001", `the ends should join the middle first (${before.join(" ")})`);
    expect(after[0] === "0000" && after[1] === "0000", `after breaking the middle rug the ends kept a hidden border (${after.join(" ")})`);
  },
  { maxTicks: 150 },
);

gametest(
  "cooper-city",
  "rug_styles_dont_join",
  async (test) => {
    ground(test);
    // Red beside blue (different styles) and red beside a round rug: no joins. Control: red beside red joins.
    await put(test, "furn:rug_red", at(4, 6));
    await put(test, "furn:rug_blue", at(5, 6));
    await put(test, "furn:rug_red", at(8, 6));
    await put(test, "furn:round_rug_blue", at(9, 6));
    await put(test, "furn:rug_red", at(8, 7));
    const red = rugSides(test, at(4, 6)), blue = rugSides(test, at(5, 6)), redByRound = rugSides(test, at(8, 6));
    note(test, "cooper-city:rug_styles_dont_join", `red beside blue ${red}, blue ${blue}; red beside a round rug and a red rug to the south ${redByRound}`);
    expect(red === "0000" && blue === "0000", `rugs of different styles joined (red ${red}, blue ${blue})`);
    expect(redByRound === "0010", `a rug should join only the same rug (south), not the round rug east of it (${redByRound})`);
  },
  { maxTicks: 100 },
);

// Rug floors: full wood blocks with the rug on top. They join like rugs, only with rug floors of the same id
// (not with the flat rug of their style: that lies a block higher, on top of a floor).
gametest(
  "cooper-city",
  "rug_floor_2x2_joins",
  async (test) => {
    ground(test);
    for (const [x, z] of [[5, 5], [6, 5], [5, 6], [6, 6]]) await put(test, "furn:rug_floor_persian", at(x, z));
    const want: [number, number, string][] = [[5, 5, "0110"], [6, 5, "0011"], [5, 6, "1100"], [6, 6, "1001"]];
    const seen = want.map(([x, z]) => `${x},${z}:${rugSides(test, at(x, z))}`).join(" ");
    note(test, "cooper-city:rug_floor_2x2_joins", `nesw per rug floor: ${seen}`);
    for (const [x, z, sides] of want) expect(rugSides(test, at(x, z)) === sides, `rug floor at ${x},${z} should be ${sides} (n e s w), is ${rugSides(test, at(x, z))} (${seen})`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city",
  "rug_floor_styles_dont_join",
  async (test) => {
    ground(test);
    // A red rug floor between a blue rug floor (west) and a flat red rug (east), with a red rug floor south of it (control).
    await put(test, "furn:rug_floor_blue", at(5, 6));
    await put(test, "furn:rug_floor_red", at(6, 6));
    await put(test, "furn:rug_red", at(7, 6));
    await put(test, "furn:rug_floor_red", at(6, 7));
    const red = rugSides(test, at(6, 6)), blue = rugSides(test, at(5, 6)), flat = rugSides(test, at(7, 6));
    note(test, "cooper-city:rug_floor_styles_dont_join", `red floor ${red} (blue floor west, flat red rug east, red floor south), blue floor ${blue}, flat red rug ${flat}`);
    expect(red === "0010", `a red rug floor should join only the red rug floor south of it (${red})`);
    expect(blue === "0000" && flat === "0000", `a blue rug floor or a flat red rug joined a red rug floor (blue ${blue}, flat ${flat})`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city",
  "rug_floor_is_solid",
  async (test) => {
    ground(test);
    // Players dropped just above a rug floor, a round rug floor and a flat rug: the floors hold them up a block
    // higher; the flat rug has no collision, so its player stands on the stone floor (control).
    const spots: [string, Vector3][] = [["furn:rug_floor_red", at(3, 6)], ["furn:round_rug_floor_blue", at(6, 6)], ["furn:rug_red", at(9, 6)]];
    const heights: number[] = [];
    for (const [id, p] of spots) await put(test, id, p);
    const players = spots.map(([, p], i) => test.spawnSimulatedPlayer({ x: p.x, y: p.y + 1.2, z: p.z }, `stand_${i}`, GameMode.Survival));
    await test.idle(30);
    for (const [i, [, p]] of spots.entries()) heights.push(Math.round((players[i].location.y - test.worldLocation(p).y) * 100) / 100);
    note(test, "cooper-city:rug_floor_is_solid", `feet above the block's bottom: rug floor ${heights[0]}, round rug floor ${heights[1]}, flat rug ${heights[2]}`);
    expect(heights[0] > 0.95 && heights[1] > 0.95, `a player should stand on top of a rug floor (feet ${heights[0]}, ${heights[1]} above its bottom)`);
    expect(heights[2] < 0.2, `the flat rug control should let the player through to the floor (feet ${heights[2]})`);
  },
  { maxTicks: 120 },
);

const ROUND_RUGS = ["blue", "pink", "grey", "yellow"].map((c) => `furn:round_rug_${c}`);
gametest(
  "cooper-city",
  "round_rugs_place",
  async (test) => {
    ground(test);
    const bad: string[] = [];
    for (const [i, id] of ROUND_RUGS.entries()) {
      await put(test, id, at(4 + i, 6));
      if (test.getBlock(at(4 + i, 6)).typeId !== id) bad.push(id);
    }
    note(test, "cooper-city:round_rugs_place", `${ROUND_RUGS.length - bad.length}/${ROUND_RUGS.length} round rugs placed`);
    expect(bad.length === 0, `round rugs that didn't place: ${bad.join(", ")}`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city",
  "bathtub_fill_bathe_drain",
  async (test) => {
    const player = await helper(test, "bather");
    for (const x of [6, 7]) await put(test, "furn:bathtub", at(x, 6));
    const water = () => [num(test, at(6, 6), "furn:water"), num(test, at(7, 6), "furn:water")];
    expect(num(test, ANCHOR, "furn:join_left") + num(test, ANCHOR, "furn:join_right") === 1, "two bathtubs side by side didn't join");
    await tap(test, player, ANCHOR);
    const filled = water().join(",");
    expect(filled === "1,1", `one tap should fill the whole row (water ${filled})`);
    await tap(test, player, ANCHOR);
    await test.idle(5);
    expect(ridingOn(player)?.typeId === "furn:seat", "a second tap on a full tub didn't put the player in it");
    standUp(player);
    await test.idle(25);
    note(test, "cooper-city:bathtub_fill_bathe_drain", `water: filled ${filled}, after getting out ${water().join(",")}`);
    expect(water().every((w) => w === 0), "getting out didn't drain the row");
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "toilet_stand_up_clears_seat",
  async (test) => {
    // Standing up is what flushes (the flush itself is a sound and a splash: in-game check).
    const player = await helper(test, "toilet");
    await put(test, "furn:toilet", ANCHOR);
    await tap(test, player, ANCHOR);
    await test.idle(5);
    expect(ridingOn(player)?.typeId === "furn:seat", "tapping a toilet didn't seat the player");
    standUp(player);
    await test.idle(25);
    const seats = seatsIn(test).length;
    note(test, "cooper-city:toilet_stand_up_clears_seat", `seats left after standing up: ${seats}`);
    expect(seats === 0, `the empty seat wasn't cleaned up (${seats} left)`);
  },
  { maxTicks: 150 },
);

// ===== bedroom =====
gametest(
  "cooper-city",
  "bed_sit_by_day_sleep_at_night",
  async (test) => {
    const player = await helper(test, "sleeper");
    await put(test, "furn:single_bed_blue", ANCHOR);
    world.setTimeOfDay(6000);
    await tap(test, player, ANCHOR);
    await test.idle(5);
    const sat = ridingOn(player)?.typeId;
    standUp(player);
    await test.idle(15);
    world.setTimeOfDay(18000);
    await tap(test, player, ANCHOR);
    const t = world.getTimeOfDay();
    note(test, "cooper-city:bed_sit_by_day_sleep_at_night", `by day riding ${sat ?? "nothing"}; time after sleeping at 18000: ${t}`);
    expect(sat === "furn:seat", "by day, tapping a bed should sit the player on it");
    expect(t < 1000, `sleeping at night didn't skip to morning (time ${t})`);
    expect(player.getSpawnPoint() !== undefined, "the bed didn't set the spawn point");
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "clothes_rack_and_tablet_cycle",
  async (test) => {
    const player = await helper(test, "cycler");
    await put(test, "furn:clothes_rack_oak", at(5, 6));
    await put(test, "furn:tablet", at(7, 6));
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      await tap(test, player, at(5, 6));
      await tap(test, player, at(7, 6));
      seen.push(`${num(test, at(5, 6), "furn:clothes")}/${num(test, at(7, 6), "furn:screen")}`);
    }
    note(test, "cooper-city:clothes_rack_and_tablet_cycle", `clothes/screen after each tap: ${seen.join(" ")}`);
    expect(seen.join(" ") === "1/1 2/2 3/3 0/0", `expected 1/1 2/2 3/3 0/0, got ${seen.join(" ")}`);
  },
  { maxTicks: 200 },
);

// ===== living room =====
gametest(
  "cooper-city",
  "fireplace_cooks_food",
  async (test) => {
    const player = await helper(test, "cook");
    await put(test, "furn:fireplace_stone", ANCHOR);
    await tap(test, player, ANCHOR); // light it, empty-handed
    expect(num(test, ANCHOR, "furn:on") === 1, "the fireplace didn't light");
    player.setItem(new ItemStack("minecraft:beef", 2), 0, true);
    await tap(test, player, ANCHOR); // cook one
    const raw = count(player, "minecraft:beef");
    await test.idle(70);
    note(test, "cooper-city:fireplace_cooks_food", `raw beef 2 -> ${raw}; cooked after 70 ticks: ${count(player, "minecraft:cooked_beef")}`);
    expect(raw === 1, `cooking should take one raw beef (left ${raw})`);
    expect(count(player, "minecraft:cooked_beef") === 1, "no cooked beef came back");
    expect(num(test, ANCHOR, "furn:on") === 1, "cooking put the fire out");
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "chimney_stack_crown_on_top",
  async (test) => {
    await helper(test, "chimney");
    await put(test, "furn:chimney_stone", ANCHOR);
    await put(test, "furn:chimney_stone", at(6, 6, 1));
    const low = num(test, ANCHOR, "furn:under"), high = num(test, at(6, 6, 1), "furn:under");
    const cells = cellsOf(test, "furn:chimney_stone").length;
    note(test, "cooper-city:chimney_stack_crown_on_top", `${cells} cells; furn:under bottom ${low}, top ${high}`);
    expect(cells === 4, `two 2-wide chimneys should make 4 cells (got ${cells})`);
    expect(low === 1 && high === 0, `only the top chimney should show its crown (under: bottom ${low}, top ${high})`);
  },
  { maxTicks: 150 },
);

gametest(
  "cooper-city",
  "chimney_sinks_into_roof",
  async (test) => {
    ground(test);
    // One row per thing to stand on: a 2-wide brick chimney over x 1..3, a stove pipe at x 9.
    const rows: { what: string; under?: string; dir?: Facing; want: number }[] = [
      { what: "roof facing north", under: "furn:brick_roof", dir: "north", want: 1 },
      { what: "roof facing south", under: "furn:brick_roof", dir: "south", want: 1 },
      { what: "roof facing east", under: "furn:brick_roof", dir: "east", want: 1 },
      { what: "roof facing west", under: "furn:brick_roof", dir: "west", want: 1 },
      { what: "stairs", under: "minecraft:brick_stairs", want: 1 },
      { what: "roof block", under: "furn:brick_roof_block", want: 0 },
      { what: "the floor", want: 0 },
    ];
    const seen: string[] = [];
    for (const [i, row] of rows.entries()) {
      const z = i * 2;
      if (row.under) for (const x of [1, 2, 3, 9]) await put(test, row.under, at(x, z), row.dir);
      const up = row.under ? 1 : 0;
      await put(test, "furn:chimney_brick", at(2, z, up));
      await put(test, "furn:chimney_pipe", at(9, z, up));
      const cells = [1, 2, 3].filter((x) => test.getBlock(at(x, z, up)).typeId === "furn:chimney_brick");
      const wide = cells.map((x) => num(test, at(x, z, up), "furn:roof"));
      const pipe = num(test, at(9, z, up), "furn:roof");
      seen.push(`${row.what}: ${wide.join("/")} pipe ${pipe}`);
      expect(cells.length === 2, `the brick chimney on ${row.what} should fill 2 cells (got ${cells.length})`);
      expect(wide.every((v) => v === row.want) && pipe === row.want, `chimneys on ${row.what} should have furn:roof ${row.want} (brick ${wide.join("/")}, pipe ${pipe})`);
    }
    // A chimney stacked on a sunk one stands on chimney, not roof; the one below keeps its base.
    await put(test, "furn:chimney_pipe", at(9, 0, 2));
    const low = num(test, at(9, 0, 1), "furn:roof"), high = num(test, at(9, 0, 2), "furn:roof");
    seen.push(`stack: bottom ${low}, top ${high}`);
    note(test, "cooper-city:chimney_sinks_into_roof", `furn:roof per cell: ${seen.join("; ")}`);
    expect(low === 1 && high === 0, `stacked pipes: bottom should reach into the roof, top not (bottom ${low}, top ${high})`);
  },
  { maxTicks: 300 },
);

gametest(
  "cooper-city",
  "pillow_rests_on_couch",
  async (test) => {
    const player = await helper(test, "pillows");
    await put(test, "furn:couch_red", ANCHOR);
    await put(test, "furn:pillow_blue", at(6, 6, 1));
    await put(test, "furn:pillow_blue", at(4, 6)); // control: on the floor
    const onCouch = num(test, at(6, 6, 1), "furn:low"), onFloor = num(test, at(4, 6), "furn:low");
    player.breakBlock(ANCHOR); // the couch goes: the pillow stands up again
    await test.idle(5);
    const after = num(test, at(6, 6, 1), "furn:low");
    note(test, "cooper-city:pillow_rests_on_couch", `furn:low on the couch ${onCouch}, on the floor ${onFloor}, after the couch broke ${after}`);
    expect(onCouch === 1, `a pillow on a couch should sit low (furn:low ${onCouch})`);
    expect(onFloor === 0, `a pillow on the floor should stand normally (furn:low ${onFloor})`);
    expect(after === 0, `the pillow stayed low after its couch was broken (${after})`);
  },
  { maxTicks: 150 },
);

// ===== bathroom =====
gametest(
  "cooper-city",
  "sink_fills_bucket_shower_runs",
  async (test) => {
    const player = await helper(test, "washer");
    await put(test, "furn:sink", at(5, 6));
    await put(test, "furn:shower_head", at(7, 6));
    player.setItem(new ItemStack("minecraft:bucket"), 0, true);
    await tap(test, player, at(5, 6));
    const held = player.getComponent(EntityComponentTypes.Inventory)!.container!.getItem(0)?.typeId;
    const tapOn = num(test, at(5, 6), "furn:on");
    player.setItem(new ItemStack("minecraft:stick"), 0, true);
    await tap(test, player, at(7, 6));
    const shower = num(test, at(7, 6), "furn:on");
    note(test, "cooper-city:sink_fills_bucket_shower_runs", `bucket -> ${held}, tap on ${tapOn}, shower on ${shower}`);
    expect(held === "minecraft:water_bucket", `a bucket at the sink should fill (holding ${held})`);
    expect(tapOn === 0, "filling a bucket shouldn't turn the tap on");
    expect(shower === 1, "the shower didn't turn on");
  },
  { maxTicks: 150 },
);

// ===== kitchen =====
gametest(
  "cooper-city",
  "stove_top_burners_front_oven",
  async (test) => {
    const player = await helper(test, "chef");
    await put(test, "furn:stove_steel", ANCHOR);
    await tap(test, player, ANCHOR, Direction.Up);
    const on = num(test, ANCHOR, "furn:on"), open1 = num(test, ANCHOR, "furn:open");
    await tap(test, player, ANCHOR, Direction.South);
    const open2 = num(test, ANCHOR, "furn:open");
    note(test, "cooper-city:stove_top_burners_front_oven", `top tap: on ${on} open ${open1}; front tap: open ${open2}`);
    expect(on === 1 && open1 === 0, "tapping the top should light the burners only");
    expect(open2 === 1, "tapping the front should open the oven");
  },
  { maxTicks: 150 },
);

// Gadgets and cooking utensils: tap starts (step 1), a tap while it works does nothing,
// after its time it is done (step 2), a tap serves it (step 0).
const GADGET_TESTS: [name: string, id: string, ticks: number][] = [
  ["coffee_machine", "furn:coffee_machine_steel", 60],
  ["toaster", "furn:toaster_steel", 80],
  ["blender", "furn:blender_steel", 60],
  ["frying_pan", "furn:frying_pan", 100],
  ["cooking_pot", "furn:cooking_pot", 120],
  ["kettle", "furn:kettle", 100],
  ["mixing_bowl", "furn:mixing_bowl", 60],
];
for (const [gadget, id, ticks] of GADGET_TESTS) {
  gametest(
    "cooper-city",
    `${gadget}_start_done_serve`,
    async (test) => {
      const player = await helper(test, gadget.slice(0, 12));
      await put(test, id, ANCHOR);
      await tap(test, player, ANCHOR);
      const started = num(test, ANCHOR, "furn:step");
      await test.idle(Math.floor(ticks / 2));
      await tap(test, player, ANCHOR);
      const busy = num(test, ANCHOR, "furn:step");
      await test.idle(Math.ceil(ticks / 2) + 10);
      const done = num(test, ANCHOR, "furn:step");
      await tap(test, player, ANCHOR);
      const served = num(test, ANCHOR, "furn:step");
      const seen = `${started} -> ${busy} -> ${done} -> ${served}`;
      note(test, `cooper-city:${gadget}_start_done_serve`, `steps ${seen} (start, tapped while working, done, served)`);
      expect(seen === "1 -> 1 -> 2 -> 0", `expected steps 1 -> 1 -> 2 -> 0, got ${seen}`);
    },
    { maxTicks: 260 },
  );
}

// Kitchen pieces with a fun tap (sound, particle, message): tapping each one keeps the block
// as it is, and a bad sound or particle name would show as a "[Cooper City] fun" warning in the log.
const KITCHEN_FUN_IDS = ["cutting_board", "mugs", "cookbooks", "spice_rack", "cake_stand", "fruit_bowl", "bread_box", "canisters", "herb_pots", "flower_vase", "dish_rack", "plate_stack", "paper_towel_holder", "utensil_holder"];
gametest(
  "cooper-city",
  "kitchen_fun_taps",
  async (test) => {
    const player = await helper(test, "fun_taps");
    for (const id of KITCHEN_FUN_IDS) {
      await put(test, `furn:${id}`, ANCHOR);
      await tap(test, player, ANCHOR);
      expect(test.getBlock(ANCHOR).typeId === `furn:${id}`, `tapping furn:${id} changed the block`);
    }
    note(test, "cooper-city:kitchen_fun_taps", `${KITCHEN_FUN_IDS.length} pieces tapped`);
  },
  { maxTicks: 400 },
);

// ===== Cooper City Christmas (2026-12-22) =====
// Lights that switch with a tap (furn:lamp: furn:off 0 = lit, they start lit): the tree, snowy tree, little tree,
// wreath and string lights. Each is sealed in a stone room (no sky light) with a player, so the light the block
// gives off is the only light: measured on the air block above it, lit, after a tap (off) and after a second tap.
const CHRISTMAS_LIGHTS: [name: string, id: string, light: number][] = [
  ["christmas_tree", "furn:christmas_tree", 12],
  ["snowy_christmas_tree", "furn:snowy_christmas_tree", 12],
  ["tabletop_christmas_tree", "furn:tabletop_christmas_tree", 9],
  ["wreath", "furn:wreath", 8],
  ["string_lights", "furn:string_lights", 10],
];
/** A closed stone room, inside x 5..7, y 2..4, z 5..7 (the structure's floor is the room's floor; inside is already air). */
function stoneRoom(test: Test): void {
  for (let x = 4; x <= 8; x++)
    for (let y = 2; y <= 5; y++)
      for (let z = 4; z <= 8; z++) if (x === 4 || x === 8 || z === 4 || z === 8 || y === 5) test.setBlockType("minecraft:stone", { x, y, z });
}
for (const [name, id, light] of CHRISTMAS_LIGHTS) {
  gametest(
    "cooper-city",
    `${name}_lights_switch`,
    async (test) => {
      ground(test);
      stoneRoom(test);
      const lamp = at(6, 5), above = at(6, 5, 1);
      const player = test.spawnSimulatedPlayer(at(6, 7), name.slice(0, 12), GameMode.Creative);
      await put(test, id, lamp, "south"); // back against the room's north wall, like a wall piece
      await test.idle(20);
      const lightAt = () => test.getBlock(above).getLightLevel();
      const on = [num(test, lamp, "furn:off"), lightAt()];
      await tap(test, player, lamp);
      await test.idle(20);
      const off = [num(test, lamp, "furn:off"), lightAt()];
      await tap(test, player, lamp);
      await test.idle(20);
      const again = [num(test, lamp, "furn:off"), lightAt()];
      const seen = `furn:off ${on[0]} -> ${off[0]} -> ${again[0]}, light above ${on[1]} -> ${off[1]} -> ${again[1]}`;
      note(test, `cooper-city:${name}_lights_switch`, `${seen} (emits ${light})`);
      expect(on[0] === 0 && off[0] === 1 && again[0] === 0, `a tap should switch the lights off and on again: ${seen}`);
      expect(on[1] >= light - 2 && again[1] >= light - 2, `lit, the block above should get about ${light - 1} light: ${seen}`);
      expect(off[1] <= 1, `switched off, the room should go dark: ${seen}`);
    },
    { maxTicks: 160 },
  );
}

// Christmas pieces with a fun tap (CHRISTMAS_FUN in Core's script): each has the furn:fun component and a tap keeps it
// as it is. That Core's script has an entry for each one is checked by tools/test/cooper-city-fun.test.mjs.
const CHRISTMAS_FUN_IDS = ["present_red", "present_green", "present_blue", "present_gold", "present_striped", "present_stack", "stocking_red", "stocking_green", "stocking_blue", "stocking_striped", "snowman", "santa_cookies", "candy_cane", "gingerbread_house"];
gametest(
  "cooper-city",
  "christmas_fun_taps",
  async (test) => {
    const player = await helper(test, "xmas_taps");
    const noFun: string[] = [];
    for (const id of CHRISTMAS_FUN_IDS) {
      await put(test, `furn:${id}`, ANCHOR);
      if (!test.getBlock(ANCHOR).getComponent(`furn:fun`)) noFun.push(id);
      await tap(test, player, ANCHOR);
      expect(test.getBlock(ANCHOR).typeId === `furn:${id}`, `tapping furn:${id} changed the block`);
    }
    note(test, "cooper-city:christmas_fun_taps", `${CHRISTMAS_FUN_IDS.length - noFun.length}/${CHRISTMAS_FUN_IDS.length} pieces have furn:fun and were tapped`);
    expect(noFun.length === 0, `no furn:fun component (a tap does nothing): ${noFun.join(", ")}`);
  },
  { maxTicks: 400 },
);
