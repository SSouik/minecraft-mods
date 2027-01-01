// Placing build kits (Cooper City Town): hold a kit, look at the ground, and the building's layout is drawn there as
// a 2D map: the outline of the whole footprint, one tile per block (so it can be counted and lined up with roads
// and other buildings), walls, doors, windows, paths, fields, water and animal pens in their own colours, and red where
// something is in the way. A tap builds it right there; a tap while sneaking turns it a quarter.
//
// The preview and the build ask the same questions (aim() for the spot, checkSpot() in ./buildkits.ts for what is in
// the way), and the map uses the builder's own offsets (layoutOf() in ./blueprints/layout.ts), so what is drawn is
// what gets built. Only players holding a kit cost anything, and only they see the particles.
import { system, world, Direction, EquipmentSlot, GameMode, MolangVariableMap, Player, type Block, type Dimension, type RawMessage, type RGBA, type Vector3 } from "@minecraft/server";
import { CARDINALS, KIT_PREFIX, blockAt, blueprintOf, checkSpot, isSoftBlock, safe, startBuild, type Spot } from "./buildkits.js";
import { chooseAndBuildHouse, mapBlueprint } from "./houseoptions.js";
import { BLUEPRINTS, facingFor, layoutOf, offsetCell, type Blueprint, type Cardinal, type CellKind, type LayoutCell } from "./blueprints/index.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** How far away the looked-at block may be. A whole number: the game only finds a block when the whole-number part
 *  of the distance reaches past it. (A tap needs a block within the game's own reach; the building then goes where
 *  the map is.) */
export const PREVIEW_REACH = 24;
/** How often a kit holder's aim is looked at (20 ticks = 1 second). */
const LOOK_TICKS = 2;
/** While the aim moves, only the outline is drawn, this often. */
const MOVE_TICKS = 4;
/** The aim must rest this long before the whole map is drawn (and the spot is checked). */
const STEADY_TICKS = 4;
/** The whole map is drawn again this often. */
const PREVIEW_TICKS = 8;
/** The spot is checked again this often (what is in the way, how high the ground is): the costly part. */
const SURVEY_TICKS = 20;
/** Particles per drawing, at most: one tile per column and a bar per outer side. The biggest building allowed
 *  (MAX_SIZE in ./blueprints/index.ts, 24 x 24 since 2027-01-01) needs 576 tiles + 96 bars = 672. Over the cap,
 *  the yard dots go first. */
const MAX_PARTICLES = 700;
/** How long a particle stays, in seconds: a little longer than the time to the next drawing, so the map doesn't blink. */
const MAP_LIFE = (PREVIEW_TICKS + 2) / 20;
const OUTLINE_LIFE = (MOVE_TICKS + 2) / 20;
/** A kit aimed at a wall or a ledge drops to the ground below, at most this far. */
const DROP_DOWN = 8;
/** The map follows the ground: up to this far above the building's floor (a hill, something in the way) and below it. */
const DRAPE_UP = 6;
const DRAPE_DOWN = 4;
/** How far above the ground the map floats, in blocks. */
const LIFT = 0.04;
/** Half sizes in blocks: a layout tile (the gap between two tiles is the grid), a yard dot, a red tile, an outline bar. */
const TILE = 0.42;
const DOT = 0.13;
const BLOCKED_TILE = 0.47;
const BAR_WIDTH = 0.07;
/** Taps closer together than this count as one (a tap can arrive as two events). */
const TAP_COOLDOWN_TICKS = 6;
const TURN_SOUND = "random.click";
const PARTICLE = "furn:kit_grid";
/** The colours of the map (red, green, blue, alpha: 0 to 1). */
const COLOURS: Record<CellKind | "blocked" | "outlineOk" | "outlineBad", RGBA> = {
  wall: { red: 1, green: 1, blue: 1, alpha: 1 },
  door: { red: 1, green: 0.82, blue: 0.1, alpha: 1 },
  window: { red: 0.3, green: 0.9, blue: 1, alpha: 1 },
  floor: { red: 0.8, green: 0.5, blue: 0.22, alpha: 1 },
  path: { red: 0.95, green: 0.88, blue: 0.6, alpha: 1 },
  field: { red: 0.3, green: 0.8, blue: 0.2, alpha: 1 },
  water: { red: 0.15, green: 0.4, blue: 1, alpha: 1 },
  pen: { red: 1, green: 0.55, blue: 0.75, alpha: 1 },
  yard: { red: 0.85, green: 0.85, blue: 0.85, alpha: 0.9 },
  blocked: { red: 1, green: 0.1, blue: 0.1, alpha: 1 },
  outlineOk: { red: 0.2, green: 1, blue: 0.3, alpha: 1 },
  outlineBad: { red: 1, green: 0.1, blue: 0.1, alpha: 1 },
};
const MESSAGES = {
  look: (name: string) => `§7Look at the ground where the ${name} should go.`,
  ok: (name: string) => `§aTap to build the ${name} here. §7Sneak and tap to turn it.`,
  blockedBefore: (name: string) => `§cNo room for the ${name}: `,
  blockedAfter: (more: number) => ` is in the way${more > 0 ? ` (and ${more} more)` : ""}. §7Red on the map.`,
  tree: " §7Only whole trees are cleared.",
  player: (name: string, who: string) => `§eStep back! ${who} standing where the ${name} goes.`,
  notLoaded: (name: string) => `§eThe ${name} reaches too far away from here. Walk closer.`,
  outOfWorld: (name: string) => `§eThe ${name} doesn't fit here: too close to the top or the bottom of the world.`,
  underway: (name: string) => `§eThe builders are already building the ${name} here.`,
};
/** Script events (namespace furn), for the GameTests: `/scriptevent furn:kit_preview <player name>` is answered with
 *  furn:kit_preview_state (JSON, see PreviewState): what that player's map shows right now. */
const PREVIEW_EVENT = "furn:kit_preview";
const PREVIEW_STATE_EVENT = "furn:kit_preview_state";

/** The message (JSON) of the furn:kit_preview_state script event. `blueprint` is null while the player has no map. */
export interface PreviewState {
  player: string;
  blueprint: string | null;
  /** The building's name as the action bar and chat say it ("Crop Farm"). */
  name?: string;
  /** Where the building would go: the kit's place (the front door or gate) and the way the front faces. */
  origin?: Vector3;
  facing?: Cardinal;
  /** Quarter turns the player added by tapping while sneaking. */
  turns?: number;
  /** "none" when a tap would build; otherwise why not (see Spot in buildkits.ts). "unknown": not checked yet. */
  problem?: string;
  /** Tiles of the map (one per column of the footprint), how many are red and where (world x, z; at most 64). */
  cells?: number;
  red?: number;
  redAt?: [number, number][];
  /** Particles of the last whole map. */
  particles?: number;
}

// ===== the map of one player =====
interface Preview {
  bp: Blueprint;
  turns: number;
  /** Where the building would go; undefined while the player looks at nothing. */
  dimension?: Dimension;
  origin?: Vector3;
  facing?: Cardinal;
  cells: LayoutCell[];
  /** Ticks: the aim last changed, something was last drawn, the spot was last checked, the last tap. */
  movedAt: number;
  drawnAt: number;
  surveyedAt: number;
  tappedAt: number;
  /** What the last check found (undefined: not checked since the aim changed). */
  problem?: Spot["problem"];
  status?: RawMessage | string;
  /** Per cell of `cells`: the y the tile is drawn at (undefined: not loaded), and whether it is red. */
  heights: (number | undefined)[];
  red: boolean[];
  particles: number;
}
const previews = new Map<string, Preview>();

const kitBlueprint = (typeId: string | undefined): Blueprint | undefined => (typeId?.startsWith(KIT_PREFIX) && Object.hasOwn(BLUEPRINTS, typeId.slice(KIT_PREFIX.length)) ? blueprintOf(typeId.slice(KIT_PREFIX.length)) : undefined);

/** The kit the player holds: the building its map shows (the House Kit's with the player's last options, see ./houseoptions.ts). */
function heldKit(player: Player): Blueprint | undefined {
  const kit = kitBlueprint(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId);
  return kit ? mapBlueprint(player, kit) : undefined;
}

function previewOf(player: Player, bp: Blueprint): Preview {
  let p = previews.get(player.id);
  if (!p || p.bp !== bp) {
    p = { bp, turns: 0, cells: [], movedAt: 0, drawnAt: -100, surveyedAt: -100, tappedAt: -100, heights: [], red: [], particles: 0 };
    previews.set(player.id, p);
  }
  return p;
}

// ===== where the building would go =====
const STEP: Record<string, Vector3> = {
  [Direction.Up]: { x: 0, y: 1, z: 0 },
  [Direction.Down]: { x: 0, y: -1, z: 0 },
  [Direction.North]: { x: 0, y: 0, z: -1 },
  [Direction.South]: { x: 0, y: 0, z: 1 },
  [Direction.West]: { x: -1, y: 0, z: 0 },
  [Direction.East]: { x: 1, y: 0, z: 0 },
};
/** Nothing to stand on: air, plants, a layer of snow. Water counts as ground (the map lies on it). */
const isOpen = (b: Block): boolean => b.isAir || (isSoftBlock(b) && !b.isLiquid);

/**
 * Where the kit would stand (the building's front door or gate) for the block the player looks at: on top of it,
 * like a block placed there. Plants are looked through and stood in; next to a wall or under a ledge it drops to the
 * ground. Undefined: looking at nothing within reach, or at a kit block of the old kind (a tap builds that one).
 */
function aim(player: Player, turns: number): { origin: Vector3; facing: Cardinal } | undefined {
  let hit: ReturnType<Player["getBlockFromViewDirection"]>;
  try {
    hit = player.getBlockFromViewDirection({ maxDistance: PREVIEW_REACH, includeLiquidBlocks: true, includePassableBlocks: false });
  } catch {
    return undefined;
  }
  if (!hit || hit.block.typeId.startsWith(KIT_PREFIX)) return undefined;
  const { x, y, z } = hit.block.location;
  const step = isOpen(hit.block) ? { x: 0, y: 0, z: 0 } : (STEP[hit.face] ?? STEP[Direction.Up]);
  const origin = { x: x + step.x, y: y + step.y, z: z + step.z };
  for (let d = 0; d < DROP_DOWN; d++) {
    const below = blockAt(player.dimension, { x: origin.x, y: origin.y - 1, z: origin.z });
    if (!below || !isOpen(below)) break;
    origin.y--;
  }
  return { origin, facing: facingFor(player.getRotation().y, turns) };
}

/** The y a tile is drawn at in the column x, z: on the ground, from DRAPE_DOWN below the kit's level to DRAPE_UP above. */
function surfaceY(dimension: Dimension, x: number, z: number, level: number): number | undefined {
  const at = blockAt(dimension, { x, y: level, z });
  if (!at) return undefined;
  let y = level;
  if (isOpen(at)) {
    // Down to the ground.
    while (y > level - DRAPE_DOWN) {
      const below = blockAt(dimension, { x, y: y - 1, z });
      if (!below || !isOpen(below)) break;
      y--;
    }
  } else {
    // A hill or something built: up to its top.
    while (y < level + DRAPE_UP) {
      y++;
      const above = blockAt(dimension, { x, y, z });
      if (!above || isOpen(above)) break;
    }
  }
  return y;
}

/** Checks the spot (the same check as the build) and measures the ground under every tile. */
function look(p: Preview, player: Player): void {
  const { bp, origin, facing, dimension } = p;
  if (!origin || !facing || !dimension) return;
  const spot = checkSpot(bp, dimension, origin, facing);
  p.problem = spot.problem;
  p.red = p.cells.map(() => false);
  p.heights = p.cells.map((c) => surfaceY(dimension, origin.x + c.x, origin.z + c.z, origin.y));
  if (spot.problem === "none") p.status = MESSAGES.ok(bp.name);
  else if (spot.problem === "player") p.status = MESSAGES.player(bp.name, spot.who === player ? "You're" : `${spot.who.name} is`);
  else if (spot.problem !== "blocked") p.status = MESSAGES[spot.problem](bp.name);
  else {
    for (const b of spot.blockers) {
      const [col, row] = offsetCell(bp, { x: b.location.x - origin.x, y: 0, z: b.location.z - origin.z }, facing);
      // A tree that touches something built: the built block can be just outside the footprint.
      // (A house with a garage has no tile for the ground it leaves alone: the tile is looked up.)
      const i = p.cells.findIndex((c) => c.col === col && c.row === row);
      if (i >= 0) p.red[i] = true;
    }
    const first = spot.blockers[0];
    const more = spot.blockers.length - 1;
    p.status = { rawtext: [{ text: MESSAGES.blockedBefore(bp.name) }, spot.building ? { text: spot.building } : { translate: first.localizationKey }, { text: MESSAGES.blockedAfter(more) + (spot.tree ? MESSAGES.tree : "") }] };
  }
}

// ===== drawing =====
const molangs = new Map<string, MolangVariableMap>();
/** The particle's variables for a colour, a size (half, in blocks: along x and along z), a lifetime and a look (true: a tile with a frame; false: plain). */
function molangFor(colour: keyof typeof COLOURS, halfX: number, halfZ: number, life: number, framed: boolean): MolangVariableMap {
  const key = `${colour}|${halfX}|${halfZ}|${life}|${framed}`;
  let m = molangs.get(key);
  if (!m) {
    m = new MolangVariableMap();
    m.setColorRGBA("variable.color", COLOURS[colour]);
    m.setFloat("variable.half_x", halfX);
    m.setFloat("variable.half_z", halfZ);
    m.setFloat("variable.life", life);
    m.setFloat("variable.u", framed ? 0 : 16);
    molangs.set(key, m);
  }
  return m;
}

/** What draw() needs of a map. `barHeights` (the Wrecking Ball's map of a building that stands, see drawStandingMap):
 *  per cell and edge, the y of the ground just outside the footprint; the outline is then drawn there, around the
 *  building, instead of on the edge tiles (which lie on top of its walls). */
type Drawing = Pick<Preview, "origin" | "dimension" | "problem" | "heights" | "cells" | "red"> & { barHeights?: (number | undefined)[][] };

/** Draws the outline (and, when `whole`, every tile) for one player. Returns the number of particles. */
function draw(player: Player, p: Drawing, whole: boolean): number {
  const { origin, dimension } = p;
  if (!origin || !dimension) return 0;
  const life = whole ? MAP_LIFE : OUTLINE_LIFE;
  const bad = whole && p.problem !== undefined && p.problem !== "none";
  let count = 0;
  const put = (x: number, y: number, z: number, molang: MolangVariableMap): void => {
    if (count >= MAX_PARTICLES) return;
    try {
      player.spawnParticle(PARTICLE, { x, y, z }, molang);
      count++;
    } catch {
      // that place isn't loaded
    }
  };
  const heightOf = (i: number): number | undefined => (whole ? p.heights[i] : surfaceY(dimension, origin.x + p.cells[i].x, origin.z + p.cells[i].z, origin.y));
  // 1. The outline: a bar on every outer side of the cells on the edge.
  p.cells.forEach((c, i) => {
    if (c.edges.length === 0) return;
    const own = p.barHeights ? undefined : heightOf(i);
    for (const [j, e] of c.edges.entries()) {
      const y = p.barHeights ? p.barHeights[i]?.[j] : own;
      if (y === undefined) continue;
      const along = p.barHeights ? 0.5 + BAR_WIDTH : 0.5 - BAR_WIDTH;
      put(origin.x + c.x + 0.5 + e.x * along, y + LIFT * 2, origin.z + c.z + 0.5 + e.z * along, molangFor(bad ? "outlineBad" : "outlineOk", e.x !== 0 ? BAR_WIDTH : 0.5, e.x !== 0 ? 0.5 : BAR_WIDTH, life, false));
    }
  });
  if (!whole) return count;
  // 2. The layout, then 3. the yard dots (the first to go when there are too many particles).
  for (const yard of [false, true])
    p.cells.forEach((c, i) => {
      const y = p.heights[i];
      const isYard = c.kind === "yard" && !p.red[i];
      if (y === undefined || isYard !== yard) return;
      const size = p.red[i] ? BLOCKED_TILE : isYard ? DOT : TILE;
      put(origin.x + c.x + 0.5, y + LIFT, origin.z + c.z + 0.5, molangFor(p.red[i] ? "blocked" : c.kind, size, size, life, !isYard));
    });
  return count;
}

// ===== the map of a building that stands (the Wrecking Ball, ./wrecker.ts) =====
/** Where the map of a standing building is drawn: per tile its y (on the floor of a room, on top of a wall or the
 *  roof), and per edge of the footprint the y of the ground just outside. */
export interface StandingMap {
  heights: (number | undefined)[];
  barHeights: (number | undefined)[][];
}

/** Measures the map of the building whose kit stood at `origin` (`cells` = layoutOf(its blueprint, its facing)). */
export function measureStandingMap(dimension: Dimension, origin: Vector3, cells: LayoutCell[]): StandingMap {
  return {
    heights: cells.map((c) => surfaceY(dimension, origin.x + c.x, origin.z + c.z, origin.y)),
    barHeights: cells.map((c) => c.edges.map((e) => surfaceY(dimension, origin.x + c.x + e.x, origin.z + c.z + e.z, origin.y))),
  };
}

/**
 * Draws a standing building's footprint for one player, everything red: every tile, and the outline on the ground
 * around the building. The same particle and tiles as the kit's map. Returns the number of particles.
 */
export function drawStandingMap(player: Player, dimension: Dimension, origin: Vector3, cells: LayoutCell[], map: StandingMap): number {
  return draw(player, { origin, dimension, cells, heights: map.heights, barHeights: map.barHeights, red: cells.map(() => true), problem: "blocked" }, true);
}

// ===== every few ticks, for every player holding a kit =====
function update(player: Player, bp: Blueprint, now: number): void {
  const p = previewOf(player, bp);
  const target = aim(player, p.turns);
  if (!target) {
    p.origin = undefined;
    p.problem = undefined;
    if (now - p.drawnAt >= PREVIEW_TICKS) {
      p.drawnAt = now;
      player.onScreenDisplay.setActionBar(MESSAGES.look(bp.name));
    }
    return;
  }
  const { origin, facing } = target;
  if (!p.origin || p.origin.x !== origin.x || p.origin.y !== origin.y || p.origin.z !== origin.z || p.facing !== facing || p.dimension?.id !== player.dimension.id) {
    if (p.facing !== facing || p.cells.length === 0) p.cells = layoutOf(bp, facing);
    p.origin = origin;
    p.facing = facing;
    p.dimension = player.dimension;
    p.movedAt = now;
    p.problem = undefined;
  }
  if (now - p.movedAt < STEADY_TICKS) {
    // Still moving: just the outline, so it follows quickly and cheaply.
    if (now - p.drawnAt >= MOVE_TICKS) {
      p.drawnAt = now;
      draw(player, p, false);
    }
    return;
  }
  const fresh = p.problem === undefined;
  if (fresh || now - p.surveyedAt >= SURVEY_TICKS) {
    p.surveyedAt = now;
    look(p, player);
  }
  if (fresh || now - p.drawnAt >= PREVIEW_TICKS) {
    p.drawnAt = now;
    p.particles = draw(player, p, true);
    if (p.status) player.onScreenDisplay.setActionBar(p.status);
  }
}

function tick(): void {
  const now = system.currentTick;
  const holding = new Set<string>();
  for (const player of world.getAllPlayers()) {
    const bp = heldKit(player);
    if (!bp) continue;
    holding.add(player.id);
    safe("kit preview", () => update(player, bp, now));
  }
  // Put away: the map goes, and the turns with it.
  for (const id of previews.keys()) if (!holding.has(id)) previews.delete(id);
}

// ===== a tap =====
/** In survival the kit is used up, like a block that was placed. */
function useUp(player: Player, bp: Blueprint): void {
  if (player.getGameMode() === GameMode.Creative) return;
  const hands = player.getComponent("minecraft:equippable");
  const held = hands?.getEquipment(EquipmentSlot.Mainhand);
  if (!hands || held?.typeId !== KIT_PREFIX + (bp.variantOf ?? bp.id)) return;
  // A House Kit's building may be the house with a garage (blueprint house_garage): the kit is still furn:kit_house.
  if (held.amount > 1) {
    held.amount--;
    hands.setEquipment(EquipmentSlot.Mainhand, held);
  } else hands.setEquipment(EquipmentSlot.Mainhand, undefined);
}

/** The player tapped with a kit in their hand: build where the map is, or (sneaking) turn the building a quarter. */
function tap(player: Player): void {
  const bp = heldKit(player);
  if (!bp) return;
  const p = previewOf(player, bp);
  const now = system.currentTick;
  if (now - p.tappedAt < TAP_COOLDOWN_TICKS) return;
  p.tappedAt = now;
  if (player.isSneaking) {
    p.turns = (p.turns + 1) % CARDINALS.length;
    safe("kit turn sound", () => player.playSound(TURN_SOUND));
    return;
  }
  const target = aim(player, p.turns);
  if (!target) {
    player.onScreenDisplay.setActionBar(MESSAGES.look(bp.name));
    return;
  }
  // The House Kit asks for its options first (./houseoptions.ts), but only on a free spot: otherwise startBuild()
  // below says what is in the way, as for every kit.
  if ((bp.variantOf ?? bp.id) === "house" && checkSpot(bp, player.dimension, target.origin, target.facing).problem === "none") {
    chooseAndBuildHouse(player, target.origin, target.facing, () => useUp(player, bp));
    p.problem = undefined;
    return;
  }
  // startBuild() checks the spot again and tells the player in chat what is in the way.
  if (startBuild(bp, player.dimension, target.origin, target.facing, player)) useUp(player, bp);
  p.problem = undefined; // look again at the next drawing
}

function stateOf(name: string): PreviewState {
  const player = world.getAllPlayers().find((pl) => pl.name === name);
  const p = player ? previews.get(player.id) : undefined;
  if (!p?.origin) return { player: name, blueprint: null };
  const origin = p.origin;
  const redAt = p.cells.filter((_, i) => p.red[i]).map((c): [number, number] => [origin.x + c.x, origin.z + c.z]);
  return { player: name, blueprint: p.bp.id, name: p.bp.name, origin, facing: p.facing, turns: p.turns, problem: p.problem ?? "unknown", cells: p.cells.length, red: redAt.length, redAt: redAt.slice(0, 64), particles: p.particles };
}

/** Called once by main.ts. */
export function registerKitPlacer(): void {
  world.afterEvents.worldLoad.subscribe(() => {
    system.runInterval(tick, LOOK_TICKS);
  });
  // A tap on a block with a kit in the hand. The kit item can't be placed as a block any more (its block_placer
  // only works on a block nobody has); cancelling makes sure of it and keeps doors and chests shut.
  world.beforeEvents.playerInteractWithBlock.subscribe((e) => {
    if (!kitBlueprint(e.itemStack?.typeId) || e.block.typeId.startsWith(KIT_PREFIX)) return;
    e.cancel = true;
    if (!e.isFirstEvent) return;
    const player = e.player;
    system.run(() => safe("kit tap", () => tap(player)));
  });
  // A tap at the air (where the game sends one): the building still goes where the map is.
  world.afterEvents.itemUse.subscribe((e) => {
    if (kitBlueprint(e.itemStack.typeId)) safe("kit use", () => tap(e.source));
  });
  system.afterEvents.scriptEventReceive.subscribe(
    (e) => {
      if (e.id === PREVIEW_EVENT) safe("kit preview event", () => system.sendScriptEvent(PREVIEW_STATE_EVENT, JSON.stringify(stateOf(e.message.trim()))));
    },
    { namespaces: ["furn"] },
  );
}
