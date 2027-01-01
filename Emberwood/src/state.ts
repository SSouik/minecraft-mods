// Emberwood: the saved state. Every Ember (fire) and the camp live in world dynamic properties as JSON,
// so they survive saving, /reload and reopening the world. A copy goes to scoreboards (hidden, never
// displayed) because dynamic properties are per pack: the GameTests read the scoreboards.
import { world, type Dimension, type Vector3 } from "@minecraft/server";
import { BURN_PER_SECOND, MAX_FIRES, MAX_FUEL, MAX_LEVEL, SAFE_RADIUS, type Job } from "./config.js";

/** One Ember block in the world. */
export interface Fire {
  dim: string;
  x: number;
  y: number;
  z: number;
  level: number;
  /** Fuel points fed since the last level up (the level bar). */
  progress: number;
  fuel: number;
  lit: boolean;
  /** The low-fuel warning was given (cleared once there is enough fuel again). */
  warned?: boolean;
}

/** One of the four hikers: lost in the woods, following a player, or rescued and living at camp. */
export interface HikerState {
  job: Job;
  /** The entity (Entity.id); missing while not placed yet. */
  entityId?: string;
  status: "lost" | "following" | "rescued";
  /** Died after being rescued; comes back at the next dawn. */
  dead: boolean;
  food: number;
  water: number;
  rest: number;
  /** Seconds of work done towards the next job round, and job rounds done. */
  work: number;
  done: number;
  /** Lying in bed (night; the Guard by day) or standing idle because a need is empty. */
  mode: "work" | "rest" | "idle";
  /** Where it was hidden. */
  lostAt?: { x: number; y: number; z: number };
}

/** The game: where the camp's Ember is and how far you got. */
export interface Camp {
  started: boolean;
  /** Key of the camp's Ember in the fire list (fireKey). */
  ember?: string;
  /** Where the camp's Ember stands (kept when the block is gone, so reset can rebuild it there). */
  at?: { dim: string; x: number; y: number; z: number };
  /** Nights lived through since the start; the current or next night is survived + 1. */
  survived: number;
  best: number;
  phase: "day" | "night";
  /** Ticks into the current day or night. */
  phaseTicks: number;
  /** The four hikers. */
  hikers: HikerState[];
  /** Counts games started in this world (the start kit is handed out once a game). */
  game?: number;
}

/** A spot that grows back at dawn: mined coal ore, or a sapling on a cut tree's stump. */
export interface Regrow {
  x: number;
  y: number;
  z: number;
  id: string;
}

/** A pretend Hushwood for the GameTests (ember:test map): where its middle is, its edge, and the hideouts. */
export interface TestMap {
  center: Vector3;
  edge: number;
  autoStart: boolean;
  hideouts: { x: number; z: number }[];
}

const FIRES_PROPERTY = "ember:fires";
const CAMP_PROPERTY = "ember:camp";
const REGROW_PROPERTY = "ember:regrow";

export const fires = new Map<string, Fire>();
export let camp: Camp = { started: false, survived: 0, best: 0, phase: "day", phaseTicks: 0, hikers: [] };
/** What grows back at the next dawn (own property: it can get long). */
export let regrow: Regrow[] = [];

/** Test-only overrides (set by /scriptevent ember:test, see main.ts); never saved. */
export const overrides: {
  radii?: number[];
  dayTicks?: number;
  nightTicks?: number;
  raidFirst?: number;
  raidEvery?: number;
  needScale?: number;
  jobSeconds?: number;
  /** /emberwood start works in any world (the GameTests' flat world). */
  anyWorld?: boolean;
  /** This world counts as a Hushwood with this middle, edge and hideouts. */
  map?: TestMap;
} = {};

export function fireKey(dim: string, at: Vector3): string {
  return `${dim}|${Math.floor(at.x)},${Math.floor(at.y)},${Math.floor(at.z)}`;
}
export function keyOf(fire: Fire): string {
  return fireKey(fire.dim, fire);
}
/** Scoreboard name of a fire: "x,y,z". */
export function scoreName(fire: Fire): string {
  return `${fire.x},${fire.y},${fire.z}`;
}
export function center(fire: Fire): Vector3 {
  return { x: fire.x + 0.5, y: fire.y + 0.5, z: fire.z + 0.5 };
}
export function dimensionOf(fire: Fire): Dimension {
  return world.getDimension(fire.dim);
}
export function levelIndex(fire: Fire): number {
  return Math.max(0, Math.min(MAX_LEVEL, fire.level) - 1);
}
export function radiusOf(fire: Fire): number {
  return (overrides.radii ?? SAFE_RADIUS)[levelIndex(fire)];
}
export function maxFuelOf(fire: Fire): number {
  return MAX_FUEL[levelIndex(fire)];
}
export function burnRateOf(fire: Fire): number {
  return BURN_PER_SECOND[levelIndex(fire)];
}
export function campFire(): Fire | undefined {
  return camp.ember ? fires.get(camp.ember) : undefined;
}

export function load(): void {
  try {
    const raw = world.getDynamicProperty(FIRES_PROPERTY);
    if (typeof raw === "string") for (const f of JSON.parse(raw) as Fire[]) fires.set(keyOf(f), f);
  } catch {
    // A broken save starts empty.
  }
  try {
    const raw = world.getDynamicProperty(CAMP_PROPERTY);
    if (typeof raw === "string") camp = { ...camp, ...(JSON.parse(raw) as Partial<Camp>) };
  } catch {
    // Keep the default.
  }
  try {
    const raw = world.getDynamicProperty(REGROW_PROPERTY);
    // Saved short: [x, y, z, "coal_ore"] (a dynamic property holds about 32 000 characters).
    if (typeof raw === "string" && raw) regrow = (JSON.parse(raw) as [number, number, number, string][]).map(([x, y, z, id]) => ({ x, y, z, id: `minecraft:${id}` }));
  } catch {
    regrow = [];
  }
  for (const f of fires.values()) mirrorFire(f);
  for (const h of camp.hikers) mirrorHiker(h);
  mirrorCamp();
}

export function saveFires(): void {
  world.setDynamicProperty(FIRES_PROPERTY, JSON.stringify([...fires.values()]));
}
export function saveCamp(): void {
  world.setDynamicProperty(CAMP_PROPERTY, JSON.stringify(camp));
  mirrorCamp();
}

export function saveRegrow(): void {
  world.setDynamicProperty(REGROW_PROPERTY, JSON.stringify(regrow.map((r) => [r.x, r.y, r.z, r.id.replace("minecraft:", "")])));
}
export function setRegrow(list: Regrow[]): void {
  regrow = list;
  saveRegrow();
}

export function addFire(fire: Fire): void {
  const key = keyOf(fire);
  fires.set(key, fire);
  // Too many: forget the oldest that isn't the camp's.
  for (const k of fires.keys()) {
    if (fires.size <= MAX_FIRES) break;
    if (k !== camp.ember && k !== key) removeFire(k);
  }
  mirrorFire(fire);
  saveFires();
}

export function removeFire(key: string): void {
  const fire = fires.get(key);
  if (!fire) return;
  fires.delete(key);
  for (const id of FIRE_OBJECTIVES) objective(id).removeParticipant(scoreName(fire));
  saveFires();
}

// ===== Scoreboard copies (for the GameTests and anyone curious with /scoreboard) =====
const FUEL_OBJECTIVE = "ember_fuel"; // tenths of a fuel point
const PROGRESS_OBJECTIVE = "ember_progress"; // tenths of a point on the level bar
const LEVEL_OBJECTIVE = "ember_level";
const LIT_OBJECTIVE = "ember_lit";
const CAMP_OBJECTIVE = "ember_camp"; // started, survived, best, night (1 at night), phase_ticks
const FIRE_OBJECTIVES = [FUEL_OBJECTIVE, PROGRESS_OBJECTIVE, LEVEL_OBJECTIVE, LIT_OBJECTIVE];

function objective(id: string) {
  return world.scoreboard.getObjective(id) ?? world.scoreboard.addObjective(id);
}

const lastScores = new Map<string, number>();
function setScore(id: string, name: string, value: number): void {
  const k = `${id}|${name}`;
  if (lastScores.get(k) === value) return;
  lastScores.set(k, value);
  objective(id).setScore(name, value);
}

export function mirrorFire(fire: Fire): void {
  const name = scoreName(fire);
  setScore(FUEL_OBJECTIVE, name, Math.round(fire.fuel * 10));
  setScore(PROGRESS_OBJECTIVE, name, Math.round(fire.progress * 10));
  setScore(LEVEL_OBJECTIVE, name, fire.level);
  setScore(LIT_OBJECTIVE, name, fire.lit ? 1 : 0);
}

const HIKERS_OBJECTIVE = "ember_hikers"; // <job>_status (0 lost, 1 following, 2 rescued; -1 not placed), _dead, _food, _water, _rest, _done, _mode (0 work, 1 rest, 2 idle)
export function mirrorHiker(h: HikerState): void {
  const status = h.status === "rescued" ? 2 : h.status === "following" ? 1 : h.entityId ? 0 : -1;
  setScore(HIKERS_OBJECTIVE, `${h.job}_status`, status);
  setScore(HIKERS_OBJECTIVE, `${h.job}_dead`, h.dead ? 1 : 0);
  setScore(HIKERS_OBJECTIVE, `${h.job}_food`, Math.round(h.food));
  setScore(HIKERS_OBJECTIVE, `${h.job}_water`, Math.round(h.water));
  setScore(HIKERS_OBJECTIVE, `${h.job}_rest`, Math.round(h.rest));
  setScore(HIKERS_OBJECTIVE, `${h.job}_done`, h.done);
  setScore(HIKERS_OBJECTIVE, `${h.job}_mode`, h.mode === "work" ? 0 : h.mode === "rest" ? 1 : 2);
}

export function mirrorCamp(): void {
  setScore(CAMP_OBJECTIVE, "started", camp.started ? 1 : 0);
  setScore(CAMP_OBJECTIVE, "survived", camp.survived);
  setScore(CAMP_OBJECTIVE, "best", camp.best);
  setScore(CAMP_OBJECTIVE, "night", camp.phase === "night" ? 1 : 0);
}
