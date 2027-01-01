// Cooper City Town, the House Kit's options (2026-12-28): a garage, who lives there (people, kids), a family car. Core's
// src/houseoptions.ts asks in a form and builds with buildHouse(); a form can't be clicked here, so the tests build
// with `/scriptevent furn:build_kit house <x> <y> <z> <facing> [garage] [people=<n>] [kids=<n>] [car=<colour>]` (the same
// buildHouse()) or answer a simulated player's next form with `/scriptevent furn:house_answer <name> cancel|build ...`.
// The blueprints of the garage and driveway houses come from Core's compiled src/blueprints (house-options.ts).
import { Direction, type Entity, GameMode, ItemStack, system, type Vector3 } from "@minecraft/server";
import { LookDuration, type SimulatedPlayer, type Test } from "@minecraft/server-gametest";
import { BLUEPRINTS, DEFAULT_COLOURS, HOUSE_VARIANTS, paintedBlueprint, type Blueprint, type Cardinal, type Entry, type HouseColours } from "./blueprints.js";
import { BIG_FLOOR, BIG_FLOOR_SIDE, expect, gametest, note } from "./harness.js";

const CLS = "cooper-city";
/** Apart from the other kit tests; the garage house is 15 x 11, so every test here is on the big floor. */
const BATCH = "cooper-city-house";
/** The painted and the 2-story houses run in batches of their own: with the rest at once they would be more builds
 *  than Core's builders take (MAX_JOBS in buildkits.ts), and some would be told to wait. */
const PAINT_BATCH = "cooper-city-house-paint";
const FLOORS_BATCH = "cooper-city-house-floors";
const FACINGS: Cardinal[] = ["south", "west", "north", "east"];
const FLOOR_Y = 1;
const TOWNSPERSON = "furn:townsperson";
const FAMILY_CAR = "furn:family_car";
const GARAGE_DOOR = "furn:garage_door_white";
/** The face of a block that looks the way the building faces (its front). */
const FACE: Record<Cardinal, Direction> = { south: Direction.South, west: Direction.West, north: Direction.North, east: Direction.East };
const COLOURS = ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"];
const GARAGE: Blueprint = HOUSE_VARIANTS.house_garage;
const DRIVEWAY: Blueprint = HOUSE_VARIANTS.house_driveway;
const HOUSE: Blueprint = BLUEPRINTS.house;

/** Where a cell [columns right of the kit, rows in front of it] ends up for a building facing each way: [x, z] (the tests' own table). */
const TURN: Record<Cardinal, (dc: number, dr: number) => [number, number]> = {
  south: (dc, dr) => [dc, dr],
  west: (dc, dr) => [-dr, dc],
  north: (dc, dr) => [-dc, -dr],
  east: (dc, dr) => [dr, -dc],
};
/** weirdo_direction of vanilla stairs: the index is the state value, the name is the high side. */
const WEIRDO: Cardinal[] = ["east", "west", "south", "north"];
const DIR_AFTER: Record<Cardinal, Record<Cardinal, Cardinal>> = {
  south: { north: "north", east: "east", south: "south", west: "west" },
  west: { north: "east", east: "south", south: "west", west: "north" },
  north: { north: "south", east: "west", south: "north", west: "east" },
  east: { north: "west", east: "north", south: "east", west: "south" },
};
/** Yaw of something facing each way (0 = south). */
const YAW: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };

// ===== Core's events =====
interface Built {
  blueprint: string;
  kit: Vector3;
  facing: string;
  options?: { garage: boolean; people: number; kids: number; car: string | null };
}
const keyOf = (p: Vector3): string => `${p.x},${p.y},${p.z}`;
const built = new Map<string, Built>();
const removed = new Set<string>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:kit_built") {
      const m = JSON.parse(e.message) as Built;
      built.set(keyOf(m.kit), m);
    } else if (e.id === "furn:kit_removed") removed.add(keyOf((JSON.parse(e.message) as Built).kit));
  },
  { namespaces: ["furn"] },
);

// ===== a site on the big floor =====
type Site = { bp: Blueprint; facing: Cardinal; kit: Vector3; cols: number; rows: number; layers: number };

function cellPos(site: Site, col: number, row: number, layer: number): Vector3 {
  const [dx, dz] = TURN[site.facing](col - site.bp.kit[0], row - site.bp.kit[1]);
  return { x: site.kit.x + dx, y: site.kit.y + layer - site.bp.kit[2], z: site.kit.z + dz };
}

/** The kit placed so the building's whole box fits on the big floor, as near the middle as it goes. */
function siteFor(bp: Blueprint, facing: Cardinal): Site {
  const site: Site = { bp, facing, kit: { x: 0, y: FLOOR_Y + 1, z: 0 }, cols: bp.layers[0][0].length, rows: bp.layers[0].length, layers: bp.layers.length };
  const xs: number[] = [];
  const zs: number[] = [];
  for (const c of [0, site.cols - 1])
    for (const r of [0, site.rows - 1]) {
      const p = cellPos(site, c, r, 0);
      xs.push(p.x);
      zs.push(p.z);
    }
  const fit = (v: number[]): number => -Math.min(...v) + Math.floor((BIG_FLOOR_SIDE - (Math.max(...v) - Math.min(...v) + 1)) / 2);
  site.kit = { x: fit(xs), y: FLOOR_Y + 1, z: fit(zs) };
  return site;
}

function eachCell(site: Site, fn: (ch: string, at: Vector3, cell: [number, number, number]) => void): void {
  for (let layer = 0; layer < site.layers; layer++)
    for (let row = 0; row < site.rows; row++) for (let col = 0; col < site.cols; col++) fn(site.bp.layers[layer][row][col], cellPos(site, col, row, layer), [col, row, layer]);
}

/** Every cell of the blueprint against the world (block, facing, empty rooms). Returns what's wrong. */
function compare(test: Test, site: Site): { wrong: string[]; blocks: number } {
  const wrong: string[] = [];
  let blocks = 0;
  eachCell(site, (ch, at, cell) => {
    if (ch === " ") return;
    const b = test.getBlock(at);
    const where = `[${cell.join(",")}]`;
    if (ch === ".") {
      if (!b.isAir) wrong.push(`${where} should be empty, is ${b.typeId}`);
      return;
    }
    const entry: Entry = site.bp.palette[ch];
    blocks++;
    if (b.typeId !== entry.id) return void wrong.push(`${where} '${ch}' should be ${entry.id}, is ${b.typeId}`);
    if (entry.part) return;
    for (const [name, value] of Object.entries(entry.states ?? {})) {
      const want =
        name === "minecraft:cardinal_direction" ? DIR_AFTER[site.facing][value as Cardinal]
        : name === "weirdo_direction" ? WEIRDO.indexOf(DIR_AFTER[site.facing][WEIRDO[value as number]])
        : value;
      const got = b.permutation.getState(name as never);
      if (got !== want) wrong.push(`${where} ${entry.id} ${name} should be ${String(want)}, is ${String(got)}`);
    }
  });
  return { wrong, blocks };
}

/** The site's box in world coordinates, from below the foundation to the top. */
function boxOf(test: Test, site: Site): { min: Vector3; max: Vector3 } {
  const p = test.worldBlockLocation(cellPos(site, 0, 0, 0));
  const q = test.worldBlockLocation(cellPos(site, site.cols - 1, site.rows - 1, site.layers));
  return { min: { x: Math.min(p.x, q.x), y: p.y - 3, z: Math.min(p.z, q.z) }, max: { x: Math.max(p.x, q.x), y: q.y, z: Math.max(p.z, q.z) } };
}

/** Entities of a type standing in the site's box. */
function entitiesOnSite(test: Test, site: Site, type: string): Entity[] {
  const { min, max } = boxOf(test, site);
  return test.getDimension().getEntities({ type }).filter((e) => {
    const at = e.location;
    return e.isValid && at.x >= min.x && at.x < max.x + 1 && at.z >= min.z && at.z < max.z + 1 && at.y >= min.y && at.y < max.y + 1;
  });
}

/** Puts the floor back: no townspeople or cars on it, air where the building and its foundation were, stone at floor level. */
function cleanUp(test: Test, site: Site): void {
  for (const type of [TOWNSPERSON, FAMILY_CAR]) for (const e of entitiesOnSite(test, site, type)) e.remove();
  const { min, max } = boxOf(test, site);
  for (let x = min.x; x <= max.x; x++)
    for (let z = min.z; z <= max.z; z++)
      for (let y = max.y; y >= min.y - 3; y--) {
        const at = test.relativeBlockLocation({ x, y, z });
        const want = at.y === FLOOR_Y ? "minecraft:stone" : "minecraft:air";
        if (at.y < FLOOR_Y && test.getBlock(at).typeId !== "minecraft:cobblestone") continue;
        if (test.getBlock(at).typeId !== want) test.setBlockType(want, at);
      }
  for (const item of test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation({ x: 8, y: 2, z: 8 }), maxDistance: 20 })) item.remove();
}

/** `/scriptevent furn:build_kit house ... <words>`: the House Kit's buildHouse() with these options. */
function buildHouse(test: Test, site: Site, words: string): void {
  const w = test.worldBlockLocation(site.kit);
  built.delete(keyOf(w));
  removed.delete(keyOf(w));
  system.sendScriptEvent("furn:build_kit", `house ${w.x} ${w.y} ${w.z} ${site.facing} ${words}`.trim());
}

async function waitFor(test: Test, ready: () => boolean, maxTicks: number): Promise<number> {
  let ticks = 0;
  while (!ready() && ticks < maxTicks) {
    await test.idle(5);
    ticks += 5;
  }
  return ticks;
}
const builtAt = (test: Test, site: Site): Built | undefined => built.get(keyOf(test.worldBlockLocation(site.kit)));

/** Two Wrecking Ball taps on a wall of the house (no player: the kit is dropped where it stood), then waits until it is down. */
async function demolish(test: Test, site: Site): Promise<number> {
  const w = test.worldBlockLocation(cellPos(site, 0, 0, 1));
  system.sendScriptEvent("furn:demolish", `${w.x} ${w.y} ${w.z}`);
  await test.idle(10);
  system.sendScriptEvent("furn:demolish", `${w.x} ${w.y} ${w.z}`);
  const key = keyOf(test.worldBlockLocation(site.kit));
  return waitFor(test, () => removed.has(key), 1200);
}

/** Where the blueprint's parking spot is, in the world (the middle of the car). */
function parkingOf(test: Test, site: Site): Vector3 {
  const [col, row] = site.bp.parking!;
  const [dx, dz] = TURN[site.facing](col - site.bp.kit[0], row - site.bp.kit[1]);
  return test.worldLocation({ x: site.kit.x + dx + 0.5, y: site.kit.y, z: site.kit.z + dz + 0.5 });
}

// ===== the house with a garage, facing every way =====
for (const facing of FACINGS)
  gametest(
    CLS,
    `house_with_garage_faces_${facing}`,
    async (test) => {
      const site = siteFor(GARAGE, facing);
      buildHouse(test, site, "garage");
      const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
      const event = builtAt(test, site);
      expect(event !== undefined, `the house with a garage wasn't finished after ${ticks} ticks`);
      await test.idle(10);
      const { wrong, blocks } = compare(test, site);
      if (event!.blueprint !== "house_garage" || event!.facing !== facing) wrong.push(`the built event says ${event!.blueprint} facing ${event!.facing}`);
      if (JSON.stringify(event!.options) !== JSON.stringify({ floors: 1, garage: true, people: 0, kids: 0, car: null, ...DEFAULT_COLOURS })) wrong.push(`the built event's options are ${JSON.stringify(event!.options)}`);
      // The garage door (Cooper City Building's, 3 wide and 2 high, in the front row right of the house): built closed,
      // six cells of one door; a tap from the driveway rolls all of it up.
      const houseCols = HOUSE.layers[0][0].length;
      const front = HOUSE.kit[1];
      const door = [houseCols, houseCols + 1, houseCols + 2].flatMap((c) => [1, 2].map((l) => cellPos(site, c, front, l)));
      const doorState = (name: string): string => door.map((p) => { const b = test.getBlock(p); return b.typeId === GARAGE_DOOR ? String(b.permutation.getState(name as never)) : "-"; }).join("");
      const cells = [...doorState("furn:cell")].sort().join("");
      const closed = doorState("furn:open");
      if (cells !== "012345") wrong.push(`the garage door's cells are ${doorState("furn:cell")}, not one door`);
      if (closed !== "000000") wrong.push(`the garage door isn't closed: furn:open ${closed}`);
      const tapper = test.spawnSimulatedPlayer(cellPos(site, houseCols + 1, front + 2, 1), `garage_opener_${facing}`, GameMode.Survival);
      await test.idle(5);
      tapper.lookAtBlock(door[2]);
      await test.idle(2);
      tapper.interactWithBlock(door[2], FACE[facing]);
      await test.idle(5);
      const opened = doorState("furn:open");
      if (opened !== "111111") wrong.push(`a tap didn't open the garage door: furn:open ${opened}`);
      tapper.remove();
      const people = entitiesOnSite(test, site, TOWNSPERSON).length;
      const cars = entitiesOnSite(test, site, FAMILY_CAR).length;
      if (people !== 0) wrong.push(`${people} townspeople moved in, nobody was chosen`);
      if (cars !== 0) wrong.push(`${cars} cars came, none was chosen`);
      note(test, `${CLS}:house_with_garage_faces_${facing}`, `${blocks} blocks right in ${ticks} ticks${wrong.length > 0 ? `; ${wrong.length} wrong` : ""}; garage door cells ${cells}, furn:open ${closed}, after a tap ${opened}; ${people} townspeople, ${cars} cars`);
      cleanUp(test, site);
      expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
    },
    { maxTicks: 2800, batch: BATCH, structure: BIG_FLOOR },
  );

// ===== colours: walls, roof and front door, facing every way; the Wrecking Ball takes a painted house down =====
/** One painted house per facing; together they use every roof, both kinds of shingles' materials, and four doors. */
const PAINTS: Record<Cardinal, HouseColours> = {
  south: { walls: "blue_painted", roof: "grey_tiles", door: "sage" },
  west: { walls: "white_brick", roof: "slate", door: "white" },
  north: { walls: "spruce_wood", roof: "brown_wood", door: "black" },
  east: { walls: "fieldstone", roof: "red_clay", door: "oak" },
};
for (const facing of FACINGS)
  gametest(
    CLS,
    `house_painted_faces_${facing}`,
    async (test) => {
      const colours = PAINTS[facing];
      const site = siteFor(paintedBlueprint(GARAGE, colours), facing);
      buildHouse(test, site, `garage walls=${colours.walls} roof=${colours.roof} door=${colours.door}`);
      const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
      const event = builtAt(test, site);
      expect(event !== undefined, `the painted house wasn't finished after ${ticks} ticks`);
      await test.idle(10);
      const { wrong, blocks } = compare(test, site);
      if (event!.blueprint !== site.bp.id) wrong.push(`the built event says ${event!.blueprint}, not ${site.bp.id}`);
      const o = event!.options as unknown as HouseColours | undefined;
      if (o?.walls !== colours.walls || o.roof !== colours.roof || o.door !== colours.door) wrong.push(`the built event's options are ${JSON.stringify(event!.options)}`);
      // The Wrecking Ball knows it: everything comes down, the House Kit comes back.
      const down = await demolish(test, site);
      await test.idle(10);
      let left = 0;
      eachCell(site, (ch, at, cell) => {
        if (ch !== " " && ch !== "." && cell[2] > 0 && !test.getBlock(at).isAir) left++;
      });
      const kits = test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation(site.kit), maxDistance: 4 })
        .filter((e) => e.getComponent("minecraft:item")?.itemStack.typeId === "furn:kit_house").length;
      // The garage door goes with the rest, and doesn't fall out as an item either.
      const doors = test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation(cellPos(site, HOUSE.layers[0][0].length + 1, HOUSE.kit[1], 1)), maxDistance: 6 })
        .filter((e) => e.getComponent("minecraft:item")?.itemStack.typeId.startsWith("furn:garage_door_")).length;
      note(test, `${CLS}:house_painted_faces_${facing}`, `${site.bp.id} (${colours.walls}, ${colours.roof}, ${colours.door} door): ${blocks} blocks right in ${ticks} ticks${wrong.length > 0 ? `; ${wrong.length} wrong` : ""}; down after ${down} ticks, ${left} blocks left, ${kits} House Kit back, ${doors} garage doors dropped`);
      cleanUp(test, site);
      expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
      expect(removed.has(keyOf(test.worldBlockLocation(site.kit))) && left === 0, `the Wrecking Ball left ${left} blocks of the painted house (down: ${removed.has(keyOf(test.worldBlockLocation(site.kit)))})`);
      expect(kits === 1, `${kits} House Kits came back, should be 1`);
      expect(doors === 0, `${doors} garage doors fell out as items`);
    },
    { maxTicks: 4400, batch: PAINT_BATCH, structure: BIG_FLOOR },
  );

// ===== 2 floors: every facing, with the other options; the room check covers the upstairs =====
/** One 2-story house per facing, each with other options: together a garage, a driveway, a car, people and colours. */
const TWO_STORY: Record<Cardinal, { words: string; bp: string; colours: HouseColours; people: number; kids: number; car: string | null }> = {
  south: { words: "floors=2", bp: "house_2", colours: DEFAULT_COLOURS, people: 0, kids: 0, car: null },
  west: { words: "floors=2 garage car=red people=2 kids=1", bp: "house_2_garage", colours: DEFAULT_COLOURS, people: 2, kids: 1, car: "red" },
  north: { words: "floors=2 car=blue walls=white_painted roof=red_clay door=black", bp: "house_2_driveway", colours: { walls: "white_painted", roof: "red_clay", door: "black" }, people: 0, kids: 0, car: "blue" },
  east: { words: "floors=2 garage people=4 kids=2 walls=fieldstone door=sage", bp: "house_2_garage", colours: { walls: "fieldstone", roof: "slate", door: "sage" }, people: 4, kids: 2, car: null },
};
for (const facing of FACINGS)
  gametest(
    CLS,
    `house_two_story_faces_${facing}`,
    async (test) => {
      const want = TWO_STORY[facing];
      const site = siteFor(paintedBlueprint(HOUSE_VARIANTS[want.bp], want.colours), facing);
      buildHouse(test, site, want.words);
      const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 3000);
      const event = builtAt(test, site);
      expect(event !== undefined, `the 2-story house wasn't finished after ${ticks} ticks`);
      await test.idle(20);
      const { wrong, blocks } = compare(test, site);
      if (event!.blueprint !== site.bp.id) wrong.push(`the built event says ${event!.blueprint}, not ${site.bp.id}`);
      const options = event!.options as unknown as { floors?: number } | undefined;
      if (options?.floors !== 2) wrong.push(`the built event's options are ${JSON.stringify(event!.options)}`);
      const people = entitiesOnSite(test, site, TOWNSPERSON);
      const kids = people.filter((p) => p.getProperty("furn:kid") === true).length;
      const cars = entitiesOnSite(test, site, FAMILY_CAR);
      const variant = cars[0]?.getComponent("minecraft:variant")?.value ?? -1;
      const off = cars[0] && site.bp.parking ? Math.hypot(cars[0].location.x - parkingOf(test, site).x, cars[0].location.z - parkingOf(test, site).z) : -1;
      // Taken down: every block of both floors and the roof, the House Kit back, everyone moves out.
      const down = await demolish(test, site);
      await test.idle(40);
      let left = 0;
      eachCell(site, (ch, at, cell) => {
        if (ch !== " " && ch !== "." && cell[2] > 0 && !test.getBlock(at).isAir) left++;
      });
      const kits = test.getDimension().getEntities({ type: "minecraft:item", location: test.worldLocation(site.kit), maxDistance: 4 })
        .filter((e) => e.getComponent("minecraft:item")?.itemStack.typeId === "furn:kit_house").length;
      const stayed = people.filter((p) => p.isValid).length;
      note(test, `${CLS}:house_two_story_faces_${facing}`, `${site.bp.id}: ${blocks} blocks right in ${ticks} ticks${wrong.length > 0 ? `; ${wrong.length} wrong` : ""}; ${people.length} people (${kids} kids), ${cars.length} car ${COLOURS[variant] ?? ""}${off >= 0 ? ` ${off.toFixed(2)} from its spot` : ""}; down after ${down} ticks, ${left} blocks left, ${kits} House Kit back, ${stayed} still there`);
      cleanUp(test, site);
      expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
      expect(people.length === want.people && kids === want.kids, `${people.length} people (${kids} kids) moved in, ${want.people} (${want.kids}) were chosen`);
      expect(want.car ? cars.length === 1 && COLOURS[variant] === want.car && off < 0.6 : cars.length === 0, `cars: ${cars.length} (${COLOURS[variant]}, ${off.toFixed(2)} off), wanted ${want.car ?? "none"}`);
      expect(removed.has(keyOf(test.worldBlockLocation(site.kit))) && left === 0, `the Wrecking Ball left ${left} blocks of the 2-story house`);
      expect(kits === 1, `${kits} House Kits came back, should be 1`);
      expect(stayed === 0, `${stayed} townspeople didn't move out`);
    },
    { maxTicks: 6000, batch: FLOORS_BATCH, structure: BIG_FLOOR },
  );

gametest(
  CLS,
  "house_two_story_room_check_covers_the_upstairs",
  async (test) => {
    const two = siteFor(HOUSE_VARIANTS.house_2, "south");
    // Planks where the 2-story house's roof goes, above the top of the 1-story one.
    const high = cellPos(two, 3, 1, 9);
    test.setBlockType("minecraft:oak_planks", high);
    buildHouse(test, two, "floors=2");
    await waitFor(test, () => builtAt(test, two) !== undefined, 400);
    const refused = builtAt(test, two) === undefined && test.getBlock(cellPos(two, 0, 0, 1)).isAir;
    // The 1-story house on the same spot fits under the planks.
    const one: Site = { ...two, bp: HOUSE, cols: HOUSE.layers[0][0].length, rows: HOUSE.layers[0].length, layers: HOUSE.layers.length };
    buildHouse(test, one, "");
    const ticks = await waitFor(test, () => builtAt(test, one) !== undefined, 1500);
    const event = builtAt(test, one);
    await test.idle(5);
    const { wrong } = compare(test, one);
    const planks = test.getBlock(high).typeId;
    note(test, `${CLS}:house_two_story_room_check_covers_the_upstairs`, `planks where the upstairs roof goes: 2 floors ${refused ? "refused, nothing built" : "BUILT"}; 1 floor: ${event?.blueprint ?? "nothing"} after ${ticks} ticks (${wrong.length} wrong), the planks are ${planks}`);
    cleanUp(test, two);
    expect(refused, "a 2-story house was built through planks where its roof goes");
    expect(event?.blueprint === "house" && wrong.length === 0, `the 1-story house should fit: ${event?.blueprint ?? "nothing"}, ${wrong.slice(0, 4).join("; ")}`);
    expect(planks === "minecraft:oak_planks", `the planks above the house became ${planks}`);
  },
  { maxTicks: 2200, batch: FLOORS_BATCH, structure: BIG_FLOOR },
);

// ===== the stairs of the 2-story house: a player walks up them, facing every way (2027-01-01: Samuel couldn't) =====
/** Its own batch: four more 2-story houses would be more builds at once than Core's builders take. */
const STAIRS_BATCH = "cooper-city-house-stairs";
for (const facing of FACINGS)
  gametest(
    CLS,
    `house_two_story_stairs_walk_up_${facing}`,
    async (test) => {
      const site = siteFor(HOUSE_VARIANTS.house_2, facing);
      const { bottom, top } = site.bp.stairs!;
      buildHouse(test, site, "floors=2");
      const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 3000);
      expect(builtAt(test, site) !== undefined, `the 2-story house wasn't finished after ${ticks} ticks`);
      await test.idle(10);
      // A survival player at the foot of the stairs walks straight to the landing (moveToLocation: no pathfinding,
      // no jumping, so only stairs a player can walk up get it there).
      const from = cellPos(site, ...bottom);
      const to = cellPos(site, ...top);
      const player = test.spawnSimulatedPlayer({ x: from.x + 0.5, y: from.y, z: from.z + 0.5 }, `stairs_${facing}_${system.currentTick % 100000}`, GameMode.Survival);
      await test.idle(20);
      player.moveToLocation({ x: to.x + 0.5, y: to.y, z: to.z + 0.5 });
      const want = test.worldBlockLocation(to);
      const at = (): Vector3 => ({ x: Math.floor(player.location.x), y: Math.floor(player.location.y + 0.01), z: Math.floor(player.location.z) });
      const walked = await waitFor(test, () => keyOf(at()) === keyOf(want), 200);
      const got = at();
      const up = got.y - test.worldBlockLocation(from).y;
      const stuck = `stuck at [${got.x - want.x}, ${got.y - want.y}, ${got.z - want.z}] from the landing, ${up} blocks up`;
      const there = keyOf(got) === keyOf(want);
      note(test, `${CLS}:house_two_story_stairs_walk_up_${facing}`, `${site.bp.id} facing ${facing}: ${there ? `on the landing after ${walked} ticks, ${up} blocks up` : stuck}`);
      player.disconnect();
      cleanUp(test, site);
      expect(there, `a player can't walk up the stairs: ${stuck}`);
    },
    { maxTicks: 4000, batch: STAIRS_BATCH, structure: BIG_FLOOR },
  );

// ===== the room check covers the garage =====
gametest(
  CLS,
  "house_room_check_covers_the_garage",
  async (test) => {
    const site = siteFor(GARAGE, "south");
    // Planks where the garage goes, nothing where the house goes.
    const inGarage = cellPos(site, HOUSE.layers[0][0].length + 1, 4, 1);
    test.setBlockType("minecraft:oak_planks", inGarage);
    buildHouse(test, site, "garage");
    // Long enough for a whole house to rise (about 100 ticks): nothing may come.
    await waitFor(test, () => builtAt(test, site) !== undefined, 400);
    const kitCell = test.getBlock(cellPos(site, ...site.bp.kit)).typeId;
    const garageRefused = builtAt(test, site) === undefined && kitCell === "minecraft:air" && test.getBlock(cellPos(site, 0, 0, 1)).isAir;
    // The same spot without a garage: the house fits, and the planks stay.
    buildHouse(test, siteFor(GARAGE, "south"), "");
    const houseSite: Site = { ...site, bp: HOUSE, cols: HOUSE.layers[0][0].length, rows: HOUSE.layers[0].length };
    const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 1500);
    const event = builtAt(test, site);
    await test.idle(5);
    const { wrong } = compare(test, houseSite);
    const planks = test.getBlock(inGarage).typeId;
    note(test, `${CLS}:house_room_check_covers_the_garage`, `planks where the garage goes: with a garage ${garageRefused ? "refused, nothing built" : "BUILT"}; without: ${event?.blueprint ?? "nothing"} after ${ticks} ticks (${wrong.length} wrong), the planks are ${planks}`);
    cleanUp(test, site);
    expect(garageRefused, "a house with a garage was built over planks in the garage's spot");
    expect(event?.blueprint === "house" && wrong.length === 0, `without the garage the house should be built: ${event?.blueprint ?? "nothing"}, ${wrong.slice(0, 4).join("; ")}`);
    expect(planks === "minecraft:oak_planks", `the planks next to the house became ${planks}`);
  },
  { maxTicks: 2200, batch: BATCH, structure: BIG_FLOOR },
);

// ===== who lives here: as many people and kids as chosen, and they all move out when the house comes down =====
gametest(
  CLS,
  "house_residents_as_many_as_chosen",
  async (test) => {
    const site = siteFor(HOUSE, "west");
    buildHouse(test, site, "");
    await waitFor(test, () => builtAt(test, site) !== undefined, 1500);
    expect(builtAt(test, site) !== undefined, "the house where nobody lives wasn't built");
    await test.idle(20);
    const nobody = entitiesOnSite(test, site, TOWNSPERSON).length;
    const down1 = await demolish(test, site);
    expect(removed.has(keyOf(test.worldBlockLocation(site.kit))), `the empty house wasn't down after ${down1} ticks`);
    cleanUp(test, site);
    await test.idle(5);

    // The most there can be: 4 people, 2 of them kids.
    buildHouse(test, site, "people=4 kids=2");
    const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 1500);
    const event = builtAt(test, site);
    expect(event !== undefined, `the house with 4 people wasn't built after ${ticks} ticks`);
    await test.idle(20);
    const residents = entitiesOnSite(test, site, TOWNSPERSON);
    const kids = residents.filter((p) => p.getProperty("furn:kid") === true).length;
    const jobs = [...new Set(residents.map((p) => String(p.getProperty("furn:job"))))].join(",");
    const names = new Set(residents.map((p) => p.nameTag)).size;
    const down2 = await demolish(test, site);
    // They say goodbye, wave and are gone in a puff.
    const gone = await waitFor(test, () => residents.every((p) => !p.isValid), 200);
    note(test, `${CLS}:house_residents_as_many_as_chosen`, `nobody chosen: ${nobody} townspeople; 4 people, 2 kids chosen: ${residents.length} moved in, ${kids} kids, jobs ${jobs}, ${names} different names, options ${JSON.stringify(event!.options)}; house down after ${down2} ticks, all gone ${gone} ticks later`);
    cleanUp(test, site);
    expect(nobody === 0, `${nobody} townspeople moved into a house where nobody was chosen`);
    expect(residents.length === 4 && kids === 2 && jobs === "none", `4 people without a job, 2 of them kids, should move in, found ${residents.length} (${kids} kids, jobs ${jobs})`);
    expect(event!.options?.people === 4 && event!.options.kids === 2, `the built event's options say ${JSON.stringify(event!.options)}`);
    expect(residents.every((p) => !p.isValid), `${residents.filter((p) => p.isValid).length} of them didn't move out when the house came down`);
  },
  { maxTicks: 4000, batch: BATCH, structure: BIG_FLOOR },
);

// ===== a car: in the driveway, or in the garage =====
async function carTest(test: Test, bp: Blueprint, facing: Cardinal, words: string, colour: string): Promise<void> {
  const id = `${CLS}:house_car_in_the_${bp === GARAGE ? "garage" : "driveway"}`;
  const site = siteFor(bp, facing);
  buildHouse(test, site, words);
  const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
  const event = builtAt(test, site);
  expect(event !== undefined, `the house wasn't built after ${ticks} ticks`);
  await test.idle(20);
  const { wrong } = compare(test, site);
  const cars = entitiesOnSite(test, site, FAMILY_CAR);
  const car = cars[0];
  const spot = parkingOf(test, site);
  const off = car ? Math.hypot(car.location.x - spot.x, car.location.z - spot.z) : -1;
  const variant = car?.getComponent("minecraft:variant")?.value ?? -1;
  const yaw = car ? car.getRotation().y : NaN;
  const turned = Math.abs((((yaw - YAW[facing]) % 360) + 540) % 360 - 180);
  // Building it again on the same spot (taken down first: the car stays) brings no second car.
  const down = await demolish(test, site);
  await test.idle(5);
  const stayed = car?.isValid === true;
  buildHouse(test, site, words);
  await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
  await test.idle(20);
  const again = entitiesOnSite(test, site, FAMILY_CAR).length;
  note(test, id, `${event!.blueprint} facing ${facing}: ${cars.length} car, ${COLOURS[variant] ?? "no colour"}, ${off.toFixed(2)} blocks from the parking spot, nose ${turned.toFixed(0)} degrees off the front; options ${JSON.stringify(event!.options)}; taken down in ${down} ticks: the car ${stayed ? "stayed" : "WENT"}; built again: ${again} car`);
  cleanUp(test, site);
  expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
  expect(event!.blueprint === bp.id && event!.options?.car === colour, `built ${event!.blueprint} with ${JSON.stringify(event!.options)}`);
  expect(cars.length === 1, `${cars.length} family cars on the site, should be 1`);
  expect(off >= 0 && off < 0.6, `the car is ${off.toFixed(2)} blocks from its parking spot`);
  expect(COLOURS[variant] === colour, `the car is ${COLOURS[variant]}, should be ${colour}`);
  expect(turned < 5, `the car's nose is ${turned.toFixed(0)} degrees off the front (yaw ${yaw})`);
  expect(stayed, "the car went with the house");
  expect(again === 1, `building the house again brought a second car (${again} on the site)`);
}

gametest(CLS, "house_car_in_the_driveway", (test) => carTest(test, DRIVEWAY, "west", "car=red", "red"), { maxTicks: 6000, batch: BATCH, structure: BIG_FLOOR });
gametest(CLS, "house_car_in_the_garage", (test) => carTest(test, GARAGE, "north", "garage car=blue", "blue"), { maxTicks: 6000, batch: BATCH, structure: BIG_FLOOR });

gametest(
  CLS,
  "house_without_a_car_has_none",
  async (test) => {
    const site = siteFor(GARAGE, "east");
    buildHouse(test, site, "garage car=none");
    await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
    const event = builtAt(test, site);
    await test.idle(20);
    const cars = entitiesOnSite(test, site, FAMILY_CAR).length;
    note(test, `${CLS}:house_without_a_car_has_none`, `${event?.blueprint ?? "nothing"} with ${JSON.stringify(event?.options)}: ${cars} cars`);
    cleanUp(test, site);
    expect(event?.blueprint === "house_garage" && cars === 0, `${event?.blueprint ?? "nothing"} built, ${cars} cars`);
  },
  { maxTicks: 2800, batch: BATCH, structure: BIG_FLOOR },
);

// ===== the form: cancel builds nothing; Build builds the choice, and the map remembers it =====
interface Preview {
  player: string;
  blueprint: string | null;
  problem?: string;
  cells?: number;
}
const previews = new Map<string, Preview>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id === "furn:kit_preview_state") {
      const m = JSON.parse(e.message) as Preview;
      previews.set(m.player, m);
    }
  },
  { namespaces: ["furn"] },
);
async function previewOf(test: Test, player: SimulatedPlayer): Promise<Preview> {
  previews.delete(player.name);
  system.sendScriptEvent("furn:kit_preview", player.name);
  await test.idle(2);
  return previews.get(player.name) ?? { player: player.name, blueprint: null };
}
const heldId = (player: SimulatedPlayer): string => player.getComponent("minecraft:inventory")?.container.getItem(0)?.typeId ?? "nothing";

gametest(
  CLS,
  "house_form_cancel_builds_nothing_and_build_builds_the_choice",
  async (test) => {
    const site = siteFor(GARAGE, "south");
    // A new name every run: the last choices are remembered per player.
    const player = test.spawnSimulatedPlayer({ x: site.kit.x, y: site.kit.y, z: site.kit.z + 2 }, `house_chooser_${system.currentTick % 100000}`, GameMode.Survival);
    await test.idle(10);
    player.setItem(new ItemStack("furn:kit_house", 2), 0, true);
    const floor = { x: site.kit.x, y: FLOOR_Y, z: site.kit.z };
    player.lookAtLocation({ x: floor.x + 0.5, y: floor.y + 1, z: floor.z + 0.5 }, LookDuration.Continuous);
    await test.idle(30);
    // A tap on a spot with a block in the house's way: no form, nothing built (startBuild says why in chat).
    const blocker = cellPos(site, 5, 4, 1);
    test.setBlockType("minecraft:oak_planks", blocker);
    await test.idle(30);
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    await test.idle(30);
    const refusedFirst = builtAt(test, site) === undefined && heldId(player) === "furn:kit_house";
    test.setBlockType("minecraft:air", blocker);
    await test.idle(30);
    const before = await previewOf(test, player);

    // Cancel: nothing is built, the kit stays.
    system.sendScriptEvent("furn:house_answer", `${player.name} cancel`);
    await test.idle(2); // the answer arrives a tick later
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    await waitFor(test, () => builtAt(test, site) !== undefined, 400);
    const kitCell = test.getBlock(cellPos(site, ...site.bp.kit)).typeId;
    const cancelled = builtAt(test, site) === undefined && kitCell === "minecraft:air" && test.getBlock(cellPos(site, 0, 0, 1)).isAir;
    const kits = player.getComponent("minecraft:inventory")?.container.getItem(0)?.amount ?? 0;

    // Build with a garage and 3 people, 1 of them a kid: the house with its garage rises, one kit is used.
    await test.idle(25);
    system.sendScriptEvent("furn:house_answer", `${player.name} build garage people=3 kids=1`);
    await test.idle(2);
    player.useItemInSlotOnBlock(0, floor, Direction.Up);
    const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
    const event = builtAt(test, site);
    await test.idle(20);
    const left = player.getComponent("minecraft:inventory")?.container.getItem(0)?.amount ?? 0;
    const people = entitiesOnSite(test, site, TOWNSPERSON);
    const residents = people.length;
    const kids = people.filter((p) => p.getProperty("furn:kid") === true).length;
    // The map now shows the last choice: the house with a garage.
    player.lookAtLocation({ x: floor.x + 0.5, y: floor.y + 1, z: floor.z + 3.5 }, LookDuration.Continuous);
    await test.idle(30);
    const after = await previewOf(test, player);
    note(
      test,
      `${CLS}:house_form_cancel_builds_nothing_and_build_builds_the_choice`,
      `blocked spot: ${refusedFirst ? "no form, nothing built" : "BUILT"}; map before: ${before.blueprint} (${String(before.cells)} tiles); cancel: ${cancelled ? "nothing built" : "BUILT"}, ${kits} kits kept; build garage + 3 people (1 kid): ${event?.blueprint ?? "nothing"} in ${ticks} ticks, ${residents} moved in (${kids} kids), ${left} kit left; map afterwards: ${after.blueprint} (${String(after.cells)} tiles)`,
    );
    cleanUp(test, site);
    expect(refusedFirst, "a tap on a blocked spot built something or used the kit");
    expect(before.blueprint === "house", `with no choices the map should show the house, shows ${before.blueprint}`);
    expect(cancelled && kits === 2, `cancelling the form should build nothing and keep both kits (${cancelled ? "nothing built" : "built"}, ${kits} kits)`);
    expect(event?.blueprint === "house_garage" && event.options?.garage === true && event.options.people === 3 && event.options.kids === 1, `the form's choice built ${event?.blueprint} with ${JSON.stringify(event?.options)}`);
    expect(left === 1, `building should use up one kit, ${left} left`);
    expect(residents === 3 && kids === 1, `${residents} townspeople (${kids} kids) moved in, 3 (1 kid) were chosen`);
    expect(after.blueprint === "house_garage", `the map should show the last choice (house_garage), shows ${after.blueprint}`);
  },
  { maxTicks: 3600, batch: BATCH, structure: BIG_FLOOR },
);

// ===== porch lanterns by the front door, on auto (Cooper City Building's outdoor lights, Core's src/outdoorlights.ts) =====
/** Core's test seam for the time the outdoor lights go by ("off": the real time again); the same as cooper-city-outdoor-lights.ts. */
const lightsTime = (t: number | "off"): void => system.sendScriptEvent("furn:lights_time", String(t));
for (const [name, bp, words, facing] of [
  ["house", HOUSE, "", "west"],
  ["house_2", HOUSE_VARIANTS.house_2, "floors=2", "north"],
] as [string, Blueprint, string, Cardinal][])
gametest(
  CLS,
  `${name}_porch_lanterns_come_on_at_dusk`,
  async (test) => {
    const site = siteFor(bp, facing);
    // Either side of the front door (the kit cell), in the row in front of the front wall, a layer up.
    const [kc, kr] = bp.kit;
    const lanterns = [kc - 1, kc + 1].map((col) => cellPos(site, col, kr + 1, 2));
    const states = (): string => lanterns.map((p) => {
      const b = test.getBlock(p);
      return b.typeId === "furn:porch_lantern_black" ? `${String(b.permutation.getState("furn:on" as never))}${String(b.permutation.getState("furn:manual" as never))}` : "--";
    }).join(" ");
    const waitStates = async (want: string): Promise<string> => {
      for (let i = 0; i < 40 && states() !== want; i++) await test.idle(5);
      return states();
    };
    try {
      lightsTime(6000);
      await test.idle(2);
      buildHouse(test, site, words);
      const ticks = await waitFor(test, () => builtAt(test, site) !== undefined, 2400);
      await test.idle(10);
      const { wrong } = compare(test, site);
      const noon = states();
      lightsTime(13000);
      const dusk = await waitStates("10 10");
      const light = test.getBlock(cellPos(site, kc, kr + 1, 2)).getLightLevel();
      lightsTime(23800);
      const dawn = await waitStates("00 00");
      note(test, `${CLS}:${name}_porch_lanterns_come_on_at_dusk`, `${bp.id} built in ${ticks} ticks (${wrong.length} wrong); lanterns (on, manual) at noon ${noon}, dusk ${dusk} (light ${light} in front of the door), dawn ${dawn}`);
      cleanUp(test, site);
      expect(wrong.length === 0, `${wrong.length} wrong: ${wrong.slice(0, 6).join("; ")}`);
      expect(noon === "00 00", `at noon the porch lanterns should be off and on auto: ${noon}`);
      expect(dusk === "10 10", `at dusk the porch lanterns should come on by themselves: ${dusk}`);
      expect(dawn === "00 00", `at dawn the porch lanterns should go off by themselves: ${dawn}`);
    } finally {
      lightsTime("off");
    }
  },
  // Each its own batch: the lights' time is the whole world's.
  { maxTicks: 3200, batch: `${BATCH}-porch-${name}`, structure: BIG_FLOOR },
);
