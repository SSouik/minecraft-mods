import { system, world, Player, type Block, type BlockPermutation, type Dimension, type Entity, type Vector3 } from "@minecraft/server";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
const SEAT_ENTITY = "furn:seat";
/** How high above the block's floor the invisible seat goes, per block (in blocks). */
const SEAT_HEIGHT: Record<string, number> = {
  "furn:couch_grey": 0.25,
  "furn:couch_red": 0.25,
  "furn:armchair": 0.25,
  "furn:dining_chair": 0.4,
};
const DEFAULT_SEAT_HEIGHT = 0.3;
/** How often empty or orphaned seats are cleaned up (20 ticks = 1 second). */
const SEAT_CHECK_TICKS = 10;
/** Set to true if couch arms show up on the joined side instead of the open ends. */
const SWAP_COUCH_ARMS = false;
const CLICK_SOUND = "random.click";
const SIT_SOUND = "dig.cloth";
/** What the iPad / iPhone says in chat for each screen (index = furn:screen state). */
const DEVICE_MESSAGES = [
  "§7Screen off. Bye bye!",
  "§bHome screen. Tap again to play a game!",
  "§aPlaying Block Jump! Watch out for the green cube!",
  "§dWatching funny pig videos. Oink oink!",
];
const DEVICE_SCREENS = DEVICE_MESSAGES.length; // states 0..3 in the block JSON

// ===== helpers =====
const POWER_STATE = "furn:on";
const SCREEN_STATE = "furn:screen";
const JOIN_LEFT = "furn:join_left";
const JOIN_RIGHT = "furn:join_right";
const DIMENSIONS = ["overworld", "nether", "the_end"];

type Cardinal = "north" | "south" | "east" | "west";
const STEP: Record<Cardinal, Vector3> = {
  north: { x: 0, y: 0, z: -1 },
  south: { x: 0, y: 0, z: 1 },
  east: { x: 1, y: 0, z: 0 },
  west: { x: -1, y: 0, z: 0 },
};
/** The left hand of someone sitting and facing this way. */
const LEFT_OF: Record<Cardinal, Cardinal> = { north: "west", west: "south", south: "east", east: "north" };
const OPPOSITE: Record<Cardinal, Cardinal> = { north: "south", south: "north", east: "west", west: "east" };
/** Entity yaw for facing each way (0 = south). */
const YAW: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };

// Custom block states are not in the vanilla type list, so read/write them loosely.
function getNum(perm: BlockPermutation, state: string): number {
  const v = perm.getState(state as never) as unknown;
  return typeof v === "number" ? v : 0;
}
function withNum(perm: BlockPermutation, state: string, value: number): BlockPermutation {
  return perm.withState(state as never, value as never);
}
function facing(perm: BlockPermutation): Cardinal {
  const v = perm.getState("minecraft:cardinal_direction") as unknown;
  return v === "south" || v === "east" || v === "west" ? v : "north";
}

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };

// Log each kind of problem once, so a bug cannot flood the content log.
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] ${label}: ${String(err)}`);
  }
}

// ===== power: TVs, gaming PC, game console =====
function togglePower(block: Block): void {
  const perm = block.permutation;
  block.setPermutation(withNum(perm, POWER_STATE, getNum(perm, POWER_STATE) === 1 ? 0 : 1));
  block.dimension.playSound(CLICK_SOUND, block.center());
}

// ===== iPad / iPhone: off -> home -> game -> pig video -> off =====
function nextScreen(block: Block, player?: Player): void {
  const perm = block.permutation;
  const next = (getNum(perm, SCREEN_STATE) + 1) % DEVICE_SCREENS;
  block.setPermutation(withNum(perm, SCREEN_STATE, next));
  block.dimension.playSound(CLICK_SOUND, block.center());
  player?.sendMessage(DEVICE_MESSAGES[next] ?? "");
}

// ===== sitting =====
function seatsAt(dimension: Dimension, block: Block): Entity[] {
  return dimension.getEntities({ type: SEAT_ENTITY, location: block.center(), maxDistance: 0.9 });
}

function sit(block: Block, player: Player): void {
  if (player.getComponent("minecraft:riding")) return; // already sitting somewhere
  const dim = block.dimension;
  const found = seatsAt(dim, block);
  // Keep at most one seat per block.
  for (const extra of found.slice(1)) extra.remove();
  let seat = found[0];
  if (seat) {
    const riders = seat.getComponent("minecraft:rideable")?.getRiders() ?? [];
    if (riders.length > 0) {
      player.onScreenDisplay.setActionBar("Someone is already sitting here!");
      return;
    }
  } else {
    const floor = block.bottomCenter();
    const y = floor.y + (SEAT_HEIGHT[block.typeId] ?? DEFAULT_SEAT_HEIGHT);
    seat = dim.spawnEntity(SEAT_ENTITY, { x: floor.x, y, z: floor.z });
  }
  seat.setRotation({ x: 0, y: YAW[facing(block.permutation)] });
  const ok = seat.getComponent("minecraft:rideable")?.addRider(player) ?? false;
  if (!ok) {
    seat.remove();
    return;
  }
  dim.playSound(SIT_SOUND, block.center());
}

function removeSeats(dimension: Dimension, block: Block): void {
  for (const seat of seatsAt(dimension, block)) seat.remove();
}

// Every few ticks: remove seats nobody sits on, or whose furniture is gone.
function cleanSeats(): void {
  for (const id of DIMENSIONS) {
    safe("seat cleanup", () => {
      const dim = world.getDimension(id);
      for (const seat of dim.getEntities({ type: SEAT_ENTITY })) {
        const riders = seat.getComponent("minecraft:rideable")?.getRiders() ?? [];
        const under = dim.getBlock(seat.location);
        const onFurniture = under !== undefined && under.typeId in SEAT_HEIGHT;
        if (riders.length === 0 || !onFurniture) seat.remove();
      }
    });
  }
}

// ===== couches join into long sofas =====
function isCouch(block: Block | undefined): block is Block {
  return block !== undefined && block.typeId.startsWith("furn:couch_");
}

function updateCouch(block: Block | undefined): void {
  if (!isCouch(block)) return;
  const perm = block.permutation;
  const face = facing(perm);
  const joined = (dir: Cardinal): number => {
    const n = block.offset(STEP[dir]);
    return isCouch(n) && facing(n.permutation) === face ? 1 : 0;
  };
  let left = joined(LEFT_OF[face]);
  let right = joined(OPPOSITE[LEFT_OF[face]]);
  if (SWAP_COUCH_ARMS) [left, right] = [right, left];
  if (getNum(perm, JOIN_LEFT) === left && getNum(perm, JOIN_RIGHT) === right) return;
  block.setPermutation(withNum(withNum(perm, JOIN_LEFT, left), JOIN_RIGHT, right));
}

function updateCouchesAround(block: Block): void {
  updateCouch(block);
  for (const dir of Object.keys(STEP) as Cardinal[]) updateCouch(block.offset(STEP[dir]));
}

// ===== register the custom components named in packs/BP/blocks/*.json =====
system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent("furn:power", {
    onPlayerInteract: ({ block }) => safe("power", () => togglePower(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:device", {
    onPlayerInteract: ({ block, player }) => safe("device", () => nextScreen(block, player)),
  });
  blockComponentRegistry.registerCustomComponent("furn:seat", {
    onPlayerInteract: ({ block, player }) => {
      if (player) safe("sit", () => sit(block, player));
    },
    onBreak: ({ block, dimension }) => safe("seat break", () => removeSeats(dimension, block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:couch_shape", {
    onPlace: ({ block }) => safe("couch place", () => updateCouchesAround(block)),
    onBreak: ({ block }) => safe("couch break", () => updateCouchesAround(block)),
  });
});

system.runInterval(cleanSeats, SEAT_CHECK_TICKS);
