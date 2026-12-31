// Outdoor lights (Cooper City Building, 2026-12-28): porch lanterns, the lamp post, path lights, porch ceiling
// lights and the flood light. Block component `furn:outdoor_light`.
//
// STATES. `furn:on` (0-1: lit; the block JSON gives light only then) and `furn:manual` (0 = auto, the default when
// placed). The lamp post is a 1 x 3 multi-block (`furn:cell`, Core's MULTI_BLOCKS in main.ts): every cell carries
// the same states and only the top one gives light.
//  - A tap switches the light on or off and makes it manual: it stays that way, day and night.
//  - Sneak + tap puts it back on auto (and on or off for the time of day at once), with a short message.
//
// AUTO, WITHOUT TICKING BLOCKS. The town keeps a list of the outdoor lights placed in the world: the world dynamic
// property LIGHTS_PROPERTY, JSON ["<dimension>|x|y|z", ...] (the anchor cell of a lamp post). A light is added
// when it is placed (by a player, a command or a build kit: onPlace runs for script placement too) and dropped when
// it is broken. Every CHECK_TICKS the time of day is read; when it crosses DUSK_TIME or DAWN_TIME (and once after
// the world loads) every light on the list is due. Due lights are looked at, at most LOOKS_PER_CHECK per check:
// a loaded auto light is switched for the day part, a manual one is left alone, one whose chunk isn't loaded waits
// at the back of the queue until it is, and a spot that no longer holds an outdoor light (blown up, replaced by a
// command) is dropped from the list. So between dusk and dawn the script does nothing but read the time.
//  - Bounded: at most MAX_LIGHTS on the list (a dynamic property holds at most 32767 bytes). A light placed when
//    the list is full starts manual, and the placer is told.
//
// TEST SEAM. `/scriptevent furn:lights_time <time of day>` makes the lights believe it is that time (0-23999) and
// checks at once; `/scriptevent furn:lights_time off` goes back to the real time. The GameTests use it instead of
// `/time set`, which would change the whole world for the other tests running at the same time.
import { system, world, type Block, type BlockPermutation, type Dimension, type Player, type Vector3 } from "@minecraft/server";

// ===== Tunables =====
/** world.getTimeOfDay(): the lights come on (the sun is going down; vanilla sunset is 12000 to 13000). */
const DUSK_TIME = 12500;
/** And go off again (the sun is coming up; vanilla sunrise is 23000 to 24000). */
const DAWN_TIME = 23500;
/** How often the time of day is read (3 s). */
const CHECK_TICKS = 60;
/** At most this many lights looked at per check; the rest wait for the next. */
const LOOKS_PER_CHECK = 64;
const MAX_LIGHTS = 1200;
const LIGHTS_PROPERTY = "furn:outdoor_lights";
const TIME_EVENT = "furn:lights_time";
const SWITCH_SOUND = "random.click";
const MESSAGES = {
  auto: "§eBack on auto: on at dusk, off at dawn.",
  on: "§7Light on. Sneak + tap: back to auto.",
  off: "§7Light off. Sneak + tap: back to auto.",
  full: "§cThis town has too many auto lights. This one is switched by hand.",
};

const ON_STATE = "furn:on";
const MANUAL_STATE = "furn:manual";
const CELL_STATE = "furn:cell";

/** Core's multi-block helpers (main.ts), handed in so the lamp post places, breaks and switches like the TVs. */
export interface MultiBlocks {
  /** Room for every other cell (always true for a 1-block light). */
  fits(dimension: Dimension, at: Vector3, perm: BlockPermutation): boolean;
  /** Fill the other cells from the anchor. */
  place(block: Block): void;
  /** Remove the rest of the piece. */
  remove(dimension: Dimension, at: Vector3, perm: BlockPermutation): void;
  /** Every cell's position (index = furn:cell), or undefined for a 1-block piece. */
  positions(at: Vector3, perm: BlockPermutation): Vector3[] | undefined;
  /** The blocks of the piece, index = furn:cell (undefined where one is missing); empty for a 1-block piece. */
  blocks(dimension: Dimension, at: Vector3, perm: BlockPermutation): (Block | undefined)[];
  noRoom: string;
  safe(label: string, fn: () => void): void;
}

const num = (perm: BlockPermutation, state: string): number => {
  const v = perm.getState(state as never) as unknown;
  return typeof v === "number" ? v : 0;
};
const isOutdoorLight = (perm: BlockPermutation): boolean => perm.type.id.startsWith("furn:") && perm.getState(MANUAL_STATE as never) !== undefined;

// ===== Time =====
let timeOverride: number | undefined;
const timeOfDay = (): number => timeOverride ?? world.getTimeOfDay();
export const isNight = (t: number): boolean => t >= DUSK_TIME && t < DAWN_TIME;

// ===== The list =====
let lights: Set<string> | undefined;
const keyOf = (dimension: Dimension, p: Vector3): string => `${dimension.id.replace("minecraft:", "")}|${p.x}|${p.y}|${p.z}`;
function theList(): Set<string> {
  if (lights) return lights;
  lights = new Set();
  const raw = world.getDynamicProperty(LIGHTS_PROPERTY);
  if (typeof raw === "string") {
    try {
      for (const k of JSON.parse(raw) as unknown[]) if (typeof k === "string") lights.add(k);
    } catch {
      // A broken list starts again empty; lights come back on it when they are placed or sneak-tapped.
    }
  }
  return lights;
}
function save(): void {
  world.setDynamicProperty(LIGHTS_PROPERTY, JSON.stringify([...theList()]));
}

export interface OutdoorLights {
  /** Read the time and switch what's due (also what the seam and the interval call). */
  check(): void;
}

export function registerOutdoorLights(multi: MultiBlocks): OutdoorLights {
  const { safe } = multi;

  /** Every block of the light (the lamp post's three cells, or just this one). */
  function cellsOf(block: Block): Block[] {
    const cells = multi.blocks(block.dimension, block.location, block.permutation);
    return cells.length ? cells.filter((b): b is Block => b !== undefined) : [block];
  }
  const anchorOf = (at: Vector3, perm: BlockPermutation): Vector3 => multi.positions(at, perm)?.[0] ?? at;

  /** Set the states on every cell (only where they change, so onPlace never runs again for nothing). */
  function setLight(cells: Block[], on: number, manual: number): void {
    for (const b of cells) {
      const p = b.permutation;
      if (num(p, ON_STATE) === on && num(p, MANUAL_STATE) === manual) continue;
      b.setPermutation(p.withState(ON_STATE as never, on as never).withState(MANUAL_STATE as never, manual as never));
    }
  }

  /** On the list. False when the list is full. */
  function track(dimension: Dimension, at: Vector3): boolean {
    const list = theList(), key = keyOf(dimension, at);
    if (list.has(key)) return true;
    if (list.size >= MAX_LIGHTS) return false;
    list.add(key);
    save();
    return true;
  }

  function placed(block: Block): void {
    const perm = block.permutation;
    if (num(perm, CELL_STATE) > 0) return; // the other cells are filled from the anchor
    multi.place(block);
    const now = block.dimension.getBlock(block.location);
    if (!now || now.typeId !== perm.type.id) return;
    const cells = cellsOf(now);
    if (num(perm, MANUAL_STATE) === 1) return; // placed manual on purpose (a command): keep its states
    if (track(block.dimension, block.location)) {
      setLight(cells, isNight(timeOfDay()) ? 1 : 0, 0);
    } else {
      setLight(cells, num(perm, ON_STATE), 1);
      const near = block.dimension.getPlayers({ location: block.center(), maxDistance: 8 });
      for (const p of near) p.sendMessage(MESSAGES.full);
    }
  }

  function broken(dimension: Dimension, at: Vector3, perm: BlockPermutation): void {
    const key = keyOf(dimension, anchorOf(at, perm));
    if (theList().delete(key)) save();
    multi.remove(dimension, at, perm);
  }

  function tapped(block: Block, player?: Player): void {
    const cells = cellsOf(block);
    if (player?.isSneaking) {
      if (!track(block.dimension, anchorOf(block.location, block.permutation))) {
        player.sendMessage(MESSAGES.full);
        return;
      }
      setLight(cells, isNight(timeOfDay()) ? 1 : 0, 0);
      player.onScreenDisplay.setActionBar(MESSAGES.auto);
    } else {
      const on = num(block.permutation, ON_STATE) === 1 ? 0 : 1;
      setLight(cells, on, 1);
      player?.onScreenDisplay.setActionBar(on ? MESSAGES.on : MESSAGES.off);
    }
    block.dimension.playSound(SWITCH_SOUND, block.center());
  }

  // ===== Dusk and dawn =====
  let lastNight: boolean | undefined;
  let due: string[] = [];

  /** Look at one light on the list: true when done with it (switched, manual or gone), false when not loaded. */
  function look(key: string, night: boolean): boolean {
    const [dim, xs, ys, zs] = key.split("|");
    let block: Block | undefined;
    try {
      block = world.getDimension(dim).getBlock({ x: Number(xs), y: Number(ys), z: Number(zs) });
    } catch {
      block = undefined; // out of the world, or not loaded
    }
    if (!block) return false;
    if (!isOutdoorLight(block.permutation)) {
      if (theList().delete(key)) save();
      return true;
    }
    if (num(block.permutation, MANUAL_STATE) === 0) setLight(cellsOf(block), night ? 1 : 0, 0);
    return true;
  }

  function check(): void {
    const night = isNight(timeOfDay());
    if (night !== lastNight) {
      lastNight = night;
      due = [...theList()];
    }
    const waiting: string[] = [];
    let looks = 0;
    for (const key of due) {
      if (looks >= LOOKS_PER_CHECK || !theList().has(key)) {
        if (theList().has(key)) waiting.push(key);
        continue;
      }
      looks++;
      if (!look(key, night)) waiting.push(key);
    }
    due = waiting;
  }

  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("furn:outdoor_light", {
      beforeOnPlayerPlace: (e) =>
        safe("outdoor light check", () => {
          if (multi.fits(e.block.dimension, e.block.location, e.permutationToPlace)) return;
          e.cancel = true;
          const player = e.player;
          if (player) system.run(() => player.sendMessage(multi.noRoom));
        }),
      onPlace: ({ block }) => safe("outdoor light place", () => placed(block)),
      onBreak: ({ block, dimension, brokenBlockPermutation }) => safe("outdoor light break", () => broken(dimension, block.location, brokenBlockPermutation)),
      onPlayerInteract: ({ block, player }) => safe("outdoor light tap", () => tapped(block, player)),
    });
  });
  system.runInterval(() => safe("outdoor lights", check), CHECK_TICKS);
  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message }) => {
      if (id !== TIME_EVENT) return;
      safe("lights time", () => {
        const t = Number(message.trim());
        timeOverride = message.trim() !== "" && Number.isFinite(t) ? ((Math.floor(t) % 24000) + 24000) % 24000 : undefined;
        check();
      });
    },
    { namespaces: ["furn"] },
  );
  return { check };
}
