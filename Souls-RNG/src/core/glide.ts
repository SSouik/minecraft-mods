import { system, type Player, type Vector3 } from "@minecraft/server";
import { add, length, playAt, sub } from "./helpers.js";
import type { GlideSettings } from "./types.js";

// ===== Elytra-style gliding without an elytra (Element.glide: wind) =====
// main.ts calls glideTick every tick for a player holding an element with `glide` (and the "flying" setting on), and
// stopGlide for everyone else. Like flying, it sets the player's speed every tick with applyKnockback (which replaces a
// player's velocity). Our own speed is kept per player (server-side player velocity is unreliable), corrected when the
// player clearly didn't move as fast (a wall). The real elytra pose can't be shown from a stable script: you glide standing.

interface Glide {
  /** Speed along the flight path, blocks per tick. */
  speed: number;
  /** Flat heading (unit x / z): follows the view, kept when looking straight down. */
  heading: { x: number; z: number };
  /** Horizontal speed asked for last tick (to notice a wall). */
  lastFlat: number;
  ticks: number;
}

const glides = new Map<string, Glide>();
/** Y where each player last left the ground (glides start some blocks below it). */
const takeoffY = new Map<string, number>();
/** Ticks in a row each player has been falling. */
const fallingTicks = new Map<string, number>();
/** Ticks in a row each player thrust-flew (holding jump in the air). */
const thrustTicks = new Map<string, number>();
/** Players who sneaked out of a glide: no new glide until they land or thrust again. */
const cancelled = new Set<string>();

export const isGlidingNow = (playerId: string): boolean => glides.has(playerId);

/** Ends a glide and forgets everything about the player (not holding a gliding element, or left the game). */
export function stopGlide(playerId: string): void {
  glides.delete(playerId);
  takeoffY.delete(playerId);
  fallingTicks.delete(playerId);
  thrustTicks.delete(playerId);
  cancelled.delete(playerId);
}

/** True when standing, swimming, climbing, creative-flying, real elytra gliding, riding, or in lava: no glide. */
function notInAir(player: Player): boolean {
  if (player.isOnGround || player.isInWater || player.isFlying || player.isGliding || player.isClimbing) return true;
  if (player.getComponent("minecraft:riding")) return true;
  try {
    const at = player.dimension.getBlock(player.location);
    return !!at && at.isLiquid && at.typeId.includes("lava");
  } catch {
    return false;
  }
}

/**
 * One tick of gliding. `thrusting`: main.ts is thrust-flying this player this tick (holding jump in the air).
 * `before`: where the player was last tick. Returns true when the player glides this tick.
 */
export function glideTick(player: Player, s: GlideSettings, thrusting: boolean, here: Vector3, before: Vector3 | undefined): boolean {
  const id = player.id;
  if (notInAir(player)) {
    takeoffY.set(id, here.y);
    glides.delete(id);
    cancelled.delete(id);
    fallingTicks.delete(id);
    thrustTicks.delete(id);
    return false;
  }
  if (!takeoffY.has(id)) takeoffY.set(id, here.y); // picked up the power mid-air: count from here
  if (thrusting) {
    thrustTicks.set(id, (thrustTicks.get(id) ?? 0) + 1);
    glides.delete(id);
    cancelled.delete(id);
    fallingTicks.delete(id);
    return false;
  }
  const thrustedFor = thrustTicks.get(id) ?? 0;
  thrustTicks.delete(id);
  // Sneak: drop out of the glide (no new one until landing or flying again).
  if (player.isSneaking) {
    if (glides.delete(id)) cancelled.add(id);
    return false;
  }
  if (cancelled.has(id)) return false;
  const falling = !!before && here.y < before.y - 0.01;
  const fell = falling ? (fallingTicks.get(id) ?? 0) + 1 : 0;
  fallingTicks.set(id, fell);

  let g = glides.get(id);
  if (!g) {
    const afterThrust = thrustedFor >= s.afterThrustTicks;
    const dropped = (takeoffY.get(id) ?? here.y) - here.y >= s.startDrop && fell >= s.fallTicks;
    if (!afterThrust && !dropped) return false;
    // Start with the speed you already have.
    const moved = before ? sub(here, before) : { x: 0, y: 0, z: 0 };
    const flat = Math.hypot(moved.x, moved.z);
    const view = player.getViewDirection();
    const viewFlat = Math.hypot(view.x, view.z);
    const heading = flat > 0.05 ? { x: moved.x / flat, z: moved.z / flat } : viewFlat > 0.01 ? { x: view.x / viewFlat, z: view.z / viewFlat } : { x: 0, z: 1 };
    g = { speed: Math.max(s.minSpeed, Math.min(s.maxSpeed, length(moved))), heading, lastFlat: 0, ticks: 0 };
    glides.set(id, g);
  }

  // A wall: we asked for much more speed than the player moved, so slow down to what they really did.
  if (g.ticks > 3 && before) {
    const movedFlat = Math.hypot(here.x - before.x, here.z - before.z);
    if (g.lastFlat > 0.2 && movedFlat < g.lastFlat * 0.35) g.speed = Math.max(s.minSpeed, movedFlat);
  }

  // Steer with the view; look down to dive (speed up), level to keep going, up to trade speed for height.
  const dir = player.getViewDirection();
  const flat = Math.hypot(dir.x, dir.z);
  if (flat > 0.05) g.heading = { x: dir.x / flat, z: dir.z / flat };
  g.speed = (g.speed - dir.y * s.diveAccel) * (1 - s.drag);
  g.speed = Math.max(s.minSpeed, Math.min(s.maxSpeed, g.speed));
  const stalled = dir.y > 0 && g.speed <= s.minSpeed + 0.001;
  let vy = stalled ? -2 * s.sink : dir.y * g.speed - s.sink;
  vy = Math.max(-s.maxFall, vy);
  const horizontal = Math.max(s.minSpeed, g.speed * flat);
  player.applyKnockback({ x: g.heading.x * horizontal, z: g.heading.z * horizontal }, vy);
  g.lastFlat = horizontal;
  g.ticks++;

  // Looks: a swirl of wind behind you, a soft whoosh now and then.
  const now = system.currentTick;
  if (now % s.particleEveryTicks === 0)
    player.dimension.spawnParticle(s.particle, add(here, { x: -g.heading.x * 0.6, y: 0.7, z: -g.heading.z * 0.6 }));
  if (g.ticks % s.soundEveryTicks === 1) playAt(player.dimension, s.sound, here, s.soundVolume, s.soundPitch);
  return true;
}
