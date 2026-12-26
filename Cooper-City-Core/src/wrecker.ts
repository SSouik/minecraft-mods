// The Wrecking Ball (Cooper City Town): takes a building down that a build kit built. Hold it and look at such a
// building: its whole footprint is drawn in red (the kit's map, ./kitplacer.ts, every tile red). Tap once, and it
// asks; tap again within a few seconds and the building comes down layer by layer, and the kit comes back.
//
// Only buildings in the record of finished builds count (./blueprints/records.ts, kept by ./buildkits.ts), and only
// their own blocks are touched: startDemolition() in ./buildkits.ts does the work. One tap never changes anything.
import { system, world, EquipmentSlot, Player, type Dimension, type Vector3 } from "@minecraft/server";
import { blockAt, buildingAt, buildingCount, forgetFallen, isWildBlock, safe, startDemolition, workAt, type Building } from "./buildkits.js";
import { PREVIEW_REACH, drawStandingMap, measureStandingMap, type StandingMap } from "./kitplacer.js";
import { layoutOf, type Cardinal, type LayoutCell } from "./blueprints/index.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
const BALL_ID = "furn:wrecking_ball";
/** How far away the looked-at block may be: the same as for placing a kit. */
const REACH = PREVIEW_REACH;
/** How often a holder's aim is looked at (20 ticks = 1 second). */
const LOOK_TICKS = 4;
/** The red map and the action bar are drawn again this often. */
const DRAW_TICKS = 8;
/** Where the map lies (the floors, the roof, the ground around the building) is measured again this often. */
const MEASURE_TICKS = 20;
/** The second tap must come within this long after the first (100 ticks = 5 seconds). */
const CONFIRM_TICKS = 100;
/** Taps closer together than this count as one (a tap can arrive as two events). */
const TAP_COOLDOWN_TICKS = 6;
const ASK_SOUND = "random.click";
const MESSAGES = {
  look: "§7Look at a building a kit built.",
  tap: (name: string) => `§cTap to take down the ${name}.`,
  again: (name: string) => `§cTap again to take down the ${name}.`,
  notKit: "§eThis one wasn't built by a kit, so the Wrecking Ball can't take it down.",
  rising: (name: string) => `§eThe builders are still building the ${name}.`,
  falling: (name: string) => `§eThe ${name} is already coming down.`,
};
/** Script events (namespace furn). `/scriptevent furn:demolish <x> <y> <z>`: one Wrecking Ball tap on the block there,
 *  by the player who ran it if any (two within CONFIRM_TICKS, more than TAP_COOLDOWN_TICKS apart, take the building
 *  down). For the GameTests: `/scriptevent furn:wrecker <player name>` is answered with furn:wrecker_state (WreckerState). */
const DEMOLISH_EVENT = "furn:demolish";
const STATE_EVENT = "furn:wrecker";
const STATE_ANSWER_EVENT = "furn:wrecker_state";

/** The message (JSON) of the furn:wrecker_state script event: what that player's Wrecking Ball shows right now. */
export interface WreckerState {
  player: string;
  /** "building": a recorded building is looked at (red map, a tap asks). "rising" / "falling": one that is still being
   *  built / already coming down. "notKit": something built, but not by a kit. "nothing": the ground, the air, or no
   *  Wrecking Ball in the hand. */
  sees: Sight["kind"];
  /** The building looked at: its blueprint, where its kit stood, the way it faces. */
  blueprint?: string;
  kit?: Vector3;
  facing?: Cardinal;
  /** The first tap was made: the next one on this building takes it down. */
  asked: boolean;
  /** Particles of the last red map. */
  particles: number;
  /** Buildings in the record, in all. */
  buildings: number;
}

// ===== what a player looks at =====
type Sight = { kind: "building"; building: Building; key: string } | { kind: "rising" | "falling"; name: string } | { kind: "notKit" } | { kind: "nothing" };
const NOTHING: Sight = { kind: "nothing" };
const keyOf = (b: Building): string => `${b.dimension}|${b.origin.x},${b.origin.y},${b.origin.z}`;

/** What the block at `at` is to the Wrecking Ball. */
function sightAt(dimension: Dimension, at: Vector3): Sight {
  const building = buildingAt(dimension, at);
  // A recorded building with the builders at it: coming down (or, built again on the same spot, going up).
  const work = building ? workAt(dimension, { origin: building.origin }) : workAt(dimension, { at });
  if (work) return { kind: work.demolishing ? "falling" : "rising", name: work.bp.name };
  if (building) return { kind: "building", building, key: keyOf(building) };
  const b = blockAt(dimension, at);
  // Something built that no kit built (or one from before buildings were recorded, or of which too little is left):
  // say so. The ground, a tree: nothing.
  return b && !b.isAir && !isWildBlock(b) ? { kind: "notKit" } : NOTHING;
}

/** What the player looks at (plants are looked through, like with a kit). */
function sightOf(player: Player): Sight {
  let hit: ReturnType<Player["getBlockFromViewDirection"]>;
  try {
    hit = player.getBlockFromViewDirection({ maxDistance: REACH, includeLiquidBlocks: true, includePassableBlocks: false });
  } catch {
    return NOTHING;
  }
  return hit ? sightAt(player.dimension, hit.block.location) : NOTHING;
}

function statusOf(sight: Sight, asked: boolean): string {
  if (sight.kind === "building") return asked ? MESSAGES.again(sight.building.bp.name) : MESSAGES.tap(sight.building.bp.name);
  if (sight.kind === "rising" || sight.kind === "falling") return MESSAGES[sight.kind](sight.name);
  return sight.kind === "notKit" ? MESSAGES.notKit : MESSAGES.look;
}

// ===== every few ticks, for every player holding the Wrecking Ball =====
interface Holder {
  sight: Sight;
  /** The red map of the building looked at: its tiles, where they lie, and when that was last measured and drawn. */
  key?: string;
  cells: LayoutCell[];
  map?: StandingMap;
  measuredAt: number;
  drawnAt: number;
  particles: number;
}
const holders = new Map<string, Holder>();
/** The first tap, per player id (a script event without a player: per building, "#" + its key): which building, and when. */
const asked = new Map<string, { key: string; tick: number }>();
const tappedAt = new Map<string, number>();

const holdsBall = (player: Player): boolean => player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId === BALL_ID;
const hasAsked = (who: string, sight: Sight, now: number): boolean => {
  const a = asked.get(who);
  return a !== undefined && sight.kind === "building" && a.key === sight.key && now - a.tick <= CONFIRM_TICKS;
};

function update(player: Player, now: number): void {
  let h = holders.get(player.id);
  if (!h) {
    h = { sight: NOTHING, cells: [], measuredAt: -100, drawnAt: -100, particles: 0 };
    holders.set(player.id, h);
  }
  const sight = sightOf(player);
  h.sight = sight;
  if (sight.kind !== "building") {
    h.key = undefined;
    h.map = undefined;
    h.particles = 0;
  } else {
    const { building } = sight;
    if (h.key !== sight.key) {
      h.key = sight.key;
      h.cells = layoutOf(building.bp, building.facing);
      h.map = undefined;
      h.drawnAt = -100; // a new building: show it at once
    }
    if (!h.map || now - h.measuredAt >= MEASURE_TICKS) {
      h.map = measureStandingMap(player.dimension, building.origin, h.cells);
      h.measuredAt = now;
    }
  }
  if (now - h.drawnAt < DRAW_TICKS) return;
  h.drawnAt = now;
  if (sight.kind === "building" && h.map) h.particles = drawStandingMap(player, player.dimension, sight.building.origin, h.cells, h.map);
  player.onScreenDisplay.setActionBar(statusOf(sight, hasAsked(player.id, sight, now)));
}

function tick(): void {
  const now = system.currentTick;
  const holding = new Set<string>();
  for (const player of world.getAllPlayers()) {
    if (!holdsBall(player)) continue;
    holding.add(player.id);
    safe("wrecker map", () => update(player, now));
  }
  // Put away: the map goes, and a first tap is forgotten. A first tap also runs out by itself.
  for (const id of holders.keys())
    if (!holding.has(id)) {
      holders.delete(id);
      asked.delete(id);
      tappedAt.delete(id);
    }
  for (const [who, a] of asked) if (now - a.tick > CONFIRM_TICKS) asked.delete(who);
}

// ===== a tap =====
/**
 * One tap of the Wrecking Ball at what `sight` is. The first tap on a building only asks; the second tap on the same
 * building within CONFIRM_TICKS starts taking it down. A tap on another building asks again, for that one.
 */
function tapOn(dimension: Dimension, sight: Sight, player?: Player): void {
  const who = player?.id ?? `#${sight.kind === "building" ? sight.key : ""}`;
  const now = system.currentTick;
  if (now - (tappedAt.get(who) ?? -100) < TAP_COOLDOWN_TICKS) return;
  tappedAt.set(who, now);
  if (sight.kind !== "building") {
    asked.delete(who);
    player?.onScreenDisplay.setActionBar(statusOf(sight, false));
    return;
  }
  if (hasAsked(who, sight, now)) {
    asked.delete(who);
    // startDemolition() checks again and tells the player in chat what happens.
    startDemolition(dimension, sight.building.origin, player);
    return;
  }
  asked.set(who, { key: sight.key, tick: now });
  if (!player) return;
  const message = MESSAGES.again(sight.building.bp.name);
  player.onScreenDisplay.setActionBar(message);
  player.sendMessage(message);
  safe("wrecker ask sound", () => player.playSound(ASK_SOUND));
}

/** The player tapped with the Wrecking Ball: it is for the building shown in red (the one they look at); looking at
 *  none, for the building the tapped block belongs to. */
function tap(player: Player, tapped?: Vector3): void {
  if (tapped) forgetFallen(player.dimension, tapped);
  let sight = sightOf(player);
  if (sight.kind !== "building" && tapped) {
    const there = sightAt(player.dimension, tapped);
    if (there.kind !== "nothing") sight = there;
  }
  tapOn(player.dimension, sight, player);
}

function stateOf(name: string): WreckerState {
  const player = world.getAllPlayers().find((pl) => pl.name === name);
  const h = player ? holders.get(player.id) : undefined;
  const state: WreckerState = { player: name, sees: h?.sight.kind ?? "nothing", asked: false, particles: h?.particles ?? 0, buildings: buildingCount() };
  if (player && h?.sight.kind === "building") {
    const { building } = h.sight;
    state.blueprint = building.bp.id;
    state.kit = building.origin;
    state.facing = building.facing;
    state.asked = hasAsked(player.id, h.sight, system.currentTick);
  }
  return state;
}

/** `/scriptevent furn:demolish <x> <y> <z>`: one tap on the block there. */
function onDemolishEvent(message: string, source?: { dimension: Dimension }): void {
  const [x, y, z] = message.trim().split(/\s+/).map((w) => Math.floor(Number(w)));
  if (![x, y, z].every(Number.isFinite)) return;
  const dimension = source?.dimension ?? world.getDimension("overworld");
  forgetFallen(dimension, { x, y, z });
  tapOn(dimension, sightAt(dimension, { x, y, z }), source instanceof Player ? source : undefined);
}

/** Called once by main.ts. */
export function registerWrecker(): void {
  world.afterEvents.worldLoad.subscribe(() => {
    system.runInterval(tick, LOOK_TICKS);
  });
  // A tap on a block with the Wrecking Ball in the hand: never opens the door or the chest that was tapped.
  world.beforeEvents.playerInteractWithBlock.subscribe((e) => {
    if (e.itemStack?.typeId !== BALL_ID) return;
    e.cancel = true;
    if (!e.isFirstEvent) return;
    const player = e.player;
    const tapped = e.block.location;
    system.run(() => safe("wrecker tap", () => tap(player, tapped)));
  });
  // A tap at the air (where the game sends one): for the building the player looks at.
  world.afterEvents.itemUse.subscribe((e) => {
    if (e.itemStack.typeId === BALL_ID) safe("wrecker use", () => tap(e.source));
  });
  system.afterEvents.scriptEventReceive.subscribe(
    (e) => {
      if (e.id === DEMOLISH_EVENT) safe("wrecker event", () => onDemolishEvent(e.message, e.sourceEntity ?? e.sourceBlock));
      else if (e.id === STATE_EVENT) safe("wrecker state event", () => system.sendScriptEvent(STATE_ANSWER_EVENT, JSON.stringify(stateOf(e.message.trim()))));
    },
    { namespaces: ["furn"] },
  );
}
