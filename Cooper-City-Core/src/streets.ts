// Streets (Cooper City Town, 2027-01-01): roads and sidewalks that pick their markings from their neighbours,
// traffic lights that change on one clock for the whole world, and the street-name sign you tap through names.
// The tall pieces (street lamp, traffic light, signs) are multi-block pieces of main.ts (MULTI_BLOCKS);
// main.ts hands in its cell code, as it does for the townspeople.
import { system, world, type Block, type Player } from "@minecraft/server";

// ===== TUNABLES =====
/**
 * Joining. Road (furn:road) and Sidewalk (furn:sidewalk): a side's state is 1 where a block of ROAD_FAMILY is next to
 * it (the road draws no edge line there, the sidewalk draws its kerb there). Road Centre Line: 1 where another centre
 * line is (its dashes run that way). World directions, the blocks don't turn. Textures: road_<nesw>, road_centre_<nesw>,
 * sidewalk_<nesw> in Core (art/make-textures.mjs); the states must match the block JSON.
 */
export const ROAD_FAMILY = ["furn:asphalt", "furn:road", "furn:road_centre_line", "furn:crosswalk"];
const JOINS_FAMILY = ["furn:road", "furn:sidewalk"];
const JOINS_SAME = ["furn:road_centre_line"];
export const ROAD_SIDES = { north: "furn:road_n", east: "furn:road_e", south: "furn:road_s", west: "furn:road_w" } as const;
/**
 * Traffic lights: every light follows the same clock (system ticks), so lights never need wiring and stay in step.
 * Lights facing north or south show one colour while lights facing east or west show the other: green, then yellow,
 * while the others are red. Red lasts as long as green and yellow together.
 */
export const GREEN_TICKS = 200;
export const YELLOW_TICKS = 60;
export const SIGNAL_CYCLE = 2 * (GREEN_TICKS + YELLOW_TICKS);
/** How often the lights are looked at (they change on the first look after their time). */
const TRAFFIC_TICKS = 10;
export const SIGNAL_STATE = "furn:signal"; // 0 green, 1 yellow, 2 red
const TRAFFIC_LIGHT = "furn:traffic_light";
const TRAFFIC_HEAD = 2; // furn:cell of the head
/** Where the placed traffic lights are (their heads), so the clock needs no ticking blocks. */
const LIGHTS_PROPERTY = "furn:traffic_lights";
/** The street-name sign's names, one per furn:name state. Keep equal to STREET_NAMES in art/make-textures.mjs. */
export const STREET_NAMES = ["Main St", "Oak Ave", "Elm St", "Park Rd", "Maple Ln", "Pine St", "Lake Dr", "Cooper St"];
const NAME_STATE = "furn:name";
const NAME_SOUND = "random.click";

type Cardinal = keyof typeof ROAD_SIDES;
const STEP: Record<Cardinal, { x: number; y: number; z: number }> = { north: { x: 0, y: 0, z: -1 }, east: { x: 1, y: 0, z: 0 }, south: { x: 0, y: 0, z: 1 }, west: { x: -1, y: 0, z: 0 } };

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    console.warn(`[Cooper City] ${label}: ${String(err)}`);
  }
}
const numOf = (block: Block, state: string): number => {
  const v = block.permutation.getState(state as never) as unknown;
  return typeof v === "number" ? v : -1;
};

// ===== roads and sidewalks =====
function neighbour(block: Block, dir: Cardinal): string | undefined {
  try {
    return block.offset(STEP[dir])?.typeId;
  } catch {
    return undefined; // an unloaded chunk or outside the world
  }
}

/** What a road piece's sides should be, from its neighbours (undefined: it doesn't join). */
export function roadSides(typeId: string, around: Record<Cardinal, string | undefined>): Record<Cardinal, number> | undefined {
  const family = JOINS_FAMILY.includes(typeId), same = JOINS_SAME.includes(typeId);
  if (!family && !same) return undefined;
  const joins = (id: string | undefined) => (id !== undefined && (family ? ROAD_FAMILY.includes(id) : id === typeId) ? 1 : 0);
  return { north: joins(around.north), east: joins(around.east), south: joins(around.south), west: joins(around.west) };
}

function updateRoad(block: Block | undefined): void {
  if (block === undefined) return;
  const around = Object.fromEntries((Object.keys(STEP) as Cardinal[]).map((d) => [d, neighbour(block, d)])) as Record<Cardinal, string | undefined>;
  const sides = roadSides(block.typeId, around);
  if (!sides) return;
  let perm = block.permutation;
  const before = perm;
  for (const d of Object.keys(sides) as Cardinal[]) if (numOf(block, ROAD_SIDES[d]) !== sides[d]) perm = perm.withState(ROAD_SIDES[d] as never, sides[d] as never);
  if (perm !== before) block.setPermutation(perm);
}

/** A road piece or sidewalk was placed or broken here: it and its four neighbours look again. */
function updateRoadsAround(block: Block): void {
  updateRoad(block);
  for (const d of Object.keys(STEP) as Cardinal[]) safe("road neighbour", () => updateRoad(block.offset(STEP[d])));
}

// ===== traffic lights =====
/** The colour a light facing `facing` shows at `tick`: 0 green, 1 yellow, 2 red. */
export function signalAt(facing: string, tick: number): number {
  const across = facing === "east" || facing === "west" ? GREEN_TICKS + YELLOW_TICKS : 0;
  const t = (((tick + across) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  return t < GREEN_TICKS ? 0 : t < GREEN_TICKS + YELLOW_TICKS ? 1 : 2;
}

type Spot = [dimension: string, x: number, y: number, z: number];
let lights: Spot[] | undefined;
const key = ([d, x, y, z]: Spot) => `${d}|${x}|${y}|${z}`;
function loadLights(): Spot[] {
  if (lights) return lights;
  try {
    const raw = world.getDynamicProperty(LIGHTS_PROPERTY);
    lights = typeof raw === "string" ? (JSON.parse(raw) as Spot[]) : [];
  } catch {
    lights = [];
  }
  return lights;
}
function saveLights(): void {
  safe("save traffic lights", () => world.setDynamicProperty(LIGHTS_PROPERTY, JSON.stringify(loadLights())));
}

function showSignal(block: Block): void {
  const facing = String(block.permutation.getState("minecraft:cardinal_direction" as never));
  const want = signalAt(facing, system.currentTick);
  if (numOf(block, SIGNAL_STATE) !== want) block.setPermutation(block.permutation.withState(SIGNAL_STATE as never, want as never));
}

/** A traffic light's head was placed: remember it and show the right colour at once. */
function addLight(block: Block): void {
  if (block.typeId !== TRAFFIC_LIGHT || numOf(block, "furn:cell") !== TRAFFIC_HEAD) return;
  const spot: Spot = [block.dimension.id, block.location.x, block.location.y, block.location.z];
  const list = loadLights();
  if (!list.some((s) => key(s) === key(spot))) {
    list.push(spot);
    saveLights();
  }
  showSignal(block);
}

function tickLights(): void {
  const list = loadLights();
  let changed = false;
  for (let i = list.length - 1; i >= 0; i--) {
    const [d, x, y, z] = list[i];
    let block: Block | undefined;
    try {
      block = world.getDimension(d).getBlock({ x, y, z });
    } catch {
      continue; // not loaded: it catches up when it is
    }
    if (block === undefined) continue;
    if (block.typeId !== TRAFFIC_LIGHT || numOf(block, "furn:cell") !== TRAFFIC_HEAD) {
      list.splice(i, 1); // broken
      changed = true;
      continue;
    }
    safe("traffic light", () => showSignal(block));
  }
  if (changed) saveLights();
}

// ===== street-name sign =====
function nextName(cells: (Block | undefined)[], block: Block, player?: Player): void {
  const next = (numOf(block, NAME_STATE) + 1) % STREET_NAMES.length;
  for (const b of cells) b?.setPermutation(b.permutation.withState(NAME_STATE as never, next as never));
  block.dimension.playSound(NAME_SOUND, block.center());
  player?.onScreenDisplay.setActionBar(STREET_NAMES[next]);
}

// ===== registration =====
export type StreetHooks = {
  /** Every cell of the multi-block piece `block` belongs to (main.ts: bigTvBlocks). */
  cellsOf: (block: Block) => (Block | undefined)[];
};
let hooks: StreetHooks | undefined;

/** For main.ts's multi-block registration: what a tap on a street-name sign does. */
export function useStreetName(block: Block, player?: Player): void {
  if (hooks) nextName(hooks.cellsOf(block), block, player);
}
/** For main.ts's multi-block registration: a cell of a traffic light was placed. */
export function placedTrafficLight(block: Block): void {
  addLight(block);
}

export function registerStreets(h: StreetHooks): void {
  hooks = h;
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("furn:road_join", {
      onPlace: ({ block }) => safe("road place", () => updateRoadsAround(block)),
      onBreak: ({ block }) => safe("road break", () => updateRoadsAround(block)),
    });
  });
  system.runInterval(() => safe("traffic lights", tickLights), TRAFFIC_TICKS);
}
