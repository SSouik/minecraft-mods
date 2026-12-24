// Emberwood: the saved state. Every Ember (fire) and the camp live in world dynamic properties as JSON,
// so they survive saving, /reload and reopening the world. A copy goes to scoreboards (hidden, never
// displayed) because dynamic properties are per pack: the GameTests read the scoreboards.
import { world, type Dimension, type Vector3 } from "@minecraft/server";
import { BURN_PER_SECOND, MAX_FIRES, MAX_FUEL, MAX_LEVEL, SAFE_RADIUS } from "./config.js";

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

/** A future rescued hiker (next PR): its job, needs and where it lives. */
export interface HikerState {
  id: string;
  rescued: boolean;
  [key: string]: unknown;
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
  /** Reserved for the lost hikers (next PR). */
  hikers: HikerState[];
}

const FIRES_PROPERTY = "ember:fires";
const CAMP_PROPERTY = "ember:camp";

export const fires = new Map<string, Fire>();
export let camp: Camp = { started: false, survived: 0, best: 0, phase: "day", phaseTicks: 0, hikers: [] };

/** Test-only overrides (set by /scriptevent ember:test, see main.ts); never saved. */
export const overrides: { radii?: number[]; dayTicks?: number; nightTicks?: number; raidFirst?: number; raidEvery?: number } = {};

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
  for (const f of fires.values()) mirrorFire(f);
  mirrorCamp();
}

export function saveFires(): void {
  world.setDynamicProperty(FIRES_PROPERTY, JSON.stringify([...fires.values()]));
}
export function saveCamp(): void {
  world.setDynamicProperty(CAMP_PROPERTY, JSON.stringify(camp));
  mirrorCamp();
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

export function mirrorCamp(): void {
  setScore(CAMP_OBJECTIVE, "started", camp.started ? 1 : 0);
  setScore(CAMP_OBJECTIVE, "survived", camp.survived);
  setScore(CAMP_OBJECTIVE, "best", camp.best);
  setScore(CAMP_OBJECTIVE, "night", camp.phase === "night" ? 1 : 0);
}
