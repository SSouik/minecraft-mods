import { EntityDamageCause, Player, type Dimension, type Direction, type Entity, type Vector3 } from "@minecraft/server";
import { on, SPARED_FRIENDS } from "./settings.js";

// ===== SHARED TUNABLES (used by several element files) =====
/** Seconds between two power balls of ice, wind, poison and water (fire uses FIREBALL_COOLDOWN_SECONDS in main.ts). All balls fizzle after FIREBALL_MAX_SECONDS. */
export const BALL_COOLDOWN_SECONDS = 1.5;
/** Where a stream hits a block, blocks this close to the end of the stream can change (every STREAM_HIT_EVERY_TICKS). */
export const STREAM_BLOCK_RADIUS = 1.5;

// ===== helpers =====
export const TICKS = 20;
export const NS = "elem";
/** Never targets of a power: things, projectiles, and the Soul wolves' invisible bodies (family elem_spirit). */
export const NOT_TARGETS = { excludeFamilies: ["inanimate", "projectile", "elem_spirit"], excludeTypes: ["minecraft:item", "minecraft:xp_orb"] };

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };

// Log each kind of problem once, so a bug cannot flood the content log.
const warned = new Set<string>();
export function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Souls RNG] ${label}: ${String(err)}`);
  }
}

export const add = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vector3, s: number): Vector3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vector3, b: Vector3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vector3) => Math.sqrt(dot(a, a));

export const FACE_STEP: Record<Direction, Vector3> = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 },
};

/** A point just in front of the player's right hand, and the look direction. */
export function hand(player: Player): { origin: Vector3; dir: Vector3 } {
  const dir = player.getViewDirection();
  const head = player.getHeadLocation();
  // Right of the view, flat (facing south +z, the right hand is west -x).
  const flat = Math.hypot(dir.x, dir.z);
  const right = flat > 0.01 ? { x: -dir.z / flat, y: 0, z: dir.x / flat } : { x: 0, y: 0, z: 0 };
  const origin = add(add(head, scale(dir, 0.7)), add(scale(right, 0.3), { x: 0, y: -0.35, z: 0 }));
  return { origin, dir };
}

/** Where the player's hands hang at their sides (follows where they face, not up/down look). */
export function sideHands(player: Player): { right: Vector3; left: Vector3 } {
  const yaw = (player.getRotation().y * Math.PI) / 180;
  const forward = { x: -Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const right = { x: -Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const base = add(player.location, add(scale(forward, 0.15), { x: 0, y: player.isSneaking ? 0.55 : 0.75, z: 0 }));
  return { right: add(base, scale(right, 0.4)), left: add(base, scale(right, -0.4)) };
}

/** Whether a power used by `source` may hurt `target`: never yourself, other players (unless PVP), tamed pets, villagers,
 *  iron golems or farm animals (SPARE_PETS, SPARE_VILLAGERS_AND_FARM in settings.ts). The rest are friends. */
export function canHurt(target: Entity, source: Entity | undefined): boolean {
  if (!target.isValid) return false;
  if (source && target.id === source.id) return false;
  if (target instanceof Player && !on("pvp")) return false;
  if (on("sparepets") && target.hasComponent("minecraft:is_tamed")) return false;
  if (on("sparevillagers") && SPARED_FRIENDS.has(target.typeId)) return false;
  return target.hasComponent("minecraft:health");
}

/** Damage and burn, ignoring targets that can't take it. */
export function burn(target: Entity, source: Entity | undefined, damage: number, seconds: number): void {
  try {
    target.applyDamage(damage, source ? { cause: EntityDamageCause.fire, damagingEntity: source } : { cause: EntityDamageCause.fire });
    if (target.isValid) target.setOnFire(seconds, true);
  } catch {
    // Target vanished or can't be hurt.
  }
}

export function playAt(dimension: Dimension, sound: string, at: Vector3, volume = 1, pitch = 1): void {
  safe(`sound ${sound}`, () => dimension.playSound(sound, at, { volume, pitch }));
}

/** Damage with any cause, ignoring targets that vanished or can't take it. */
export function hurt(target: Entity, source: Entity | undefined, damage: number, cause: EntityDamageCause): void {
  if (damage <= 0) return;
  try {
    target.applyDamage(damage, source ? { cause, damagingEntity: source } : { cause });
  } catch {
    // Target vanished or can't be hurt.
  }
}

/** Gives an effect; level 1 = amplifier 0. Mobs immune to it (e.g. undead and Poison) just ignore it. */
export function effect(target: Entity, id: string, seconds: number, level = 1): void {
  try {
    if (target.isValid) target.addEffect(id, Math.round(seconds * TICKS), { amplifier: Math.max(0, level - 1), showParticles: true });
  } catch {
    // Can't have effects (or vanished).
  }
}

/** Pushes a target along a flat direction (normalized here) with a little lift. */
export function push(target: Entity, along: Vector3, strength: number, lift: number): void {
  const flat = Math.hypot(along.x, along.z);
  const x = flat > 0.01 ? (along.x / flat) * strength : 0;
  const z = flat > 0.01 ? (along.z / flat) * strength : 0;
  try {
    if (target.isValid) target.applyKnockback({ x, z }, lift);
  } catch {
    // Some entities can't be knocked back.
  }
}

/** Puts out a burning entity (harmless, so it is fine for friends and pets too). */
export function douse(target: Entity): void {
  try {
    if (target.isValid) target.extinguishFire(true);
  } catch {
    // Not burning or can't burn.
  }
}

/**
 * Runs `hit` on every mob within `radius` of `at` that the power may hurt (canHurt), and
 * `friendly` (if given) on everyone else nearby except the source: for harmless things like putting out fires.
 */
export function areaEffect(
  dimension: Dimension,
  at: Vector3,
  radius: number,
  source: Entity | undefined,
  hit: (target: Entity) => void,
  friendly?: (target: Entity) => void,
): void {
  safe("area effect", () => {
    for (const target of dimension.getEntities({ location: at, maxDistance: radius, ...NOT_TARGETS })) {
      if (canHurt(target, source)) hit(target);
      else if (friendly && target.isValid && target.id !== source?.id) friendly(target);
    }
  });
}

/** Burst particles at the hit plus a ring of them, so a blast looks as big as its radius. */
export function ringBurst(dimension: Dimension, at: Vector3, radius: number, particles: string[], puffs = 8): void {
  safe("burst particles", () => {
    for (const p of particles) dimension.spawnParticle(p, at);
    for (let i = 0; i < puffs; i++) {
      const angle = (i / puffs) * Math.PI * 2;
      const ring = radius * 0.5;
      const puff = { x: at.x + Math.cos(angle) * ring, y: at.y + 0.5, z: at.z + Math.sin(angle) * ring };
      for (const p of particles) dimension.spawnParticle(p, puff);
    }
  });
}
