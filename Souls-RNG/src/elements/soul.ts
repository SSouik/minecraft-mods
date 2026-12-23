import { EntityDamageCause, EquipmentSlot, MolangVariableMap, Player, system, world, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { changeBlocks, FIRES, LOOSE_PLANTS, SLIME_PUDDLE } from "../core/blocks.js";
import { add, areaEffect, canHurt, hurt, length, NOT_TARGETS, NS, playAt, push, ringBurst, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import { elementOfItemId } from "../core/items.js";
import type { Element } from "../core/types.js";

// ===== SOUL TUNABLES =====
// --- Soul fire stream (hold use): small magic damage, and each hit drains a little health back to you. ---
const SOUL_STREAM_DAMAGE = 1;
/** Health you get back per stream hit (1 = half a heart)... */
const SOUL_STREAM_DRAIN = 0.5;
/** ...but never more than this per second from the stream (hits come every STREAM_HIT_EVERY_TICKS in main.ts, on every mob in the stream). */
const SOUL_STREAM_DRAIN_MAX_PER_SECOND = 1;
// --- Spirit wolves (sneak + use): no projectile. Ghost wolves made of particles (not real entities) hunt mobs near you. ---
const SOUL_COOLDOWN_SECONDS = 2;
/** Wolves per cast; a new cast sends the old pack away (one pack per player). */
const SOUL_WOLVES = 3;
/** Each wolf lasts this long, then fades (no bite limit since 2026-12-23, was 8 s or 3 bites). Mobs can attack a wolf:
 *  it has an invisible body (entity elem:spirit_wolf, 16 health, packs/BP/entities/spirit_wolf.json) that mobs hunting
 *  iron golems go for; when the body dies the wolf fades. Players and the powers never hurt it. */
const SOUL_WOLF_SECONDS = 10;
/** They hunt mobs (only ones powers may hurt) within this many blocks of you. */
const SOUL_WOLF_SEEK_RANGE = 16;
/** Running speed, blocks per tick, low along the ground. */
const SOUL_WOLF_SPEED = 0.45;
/** A bite: this close (flat), the mob's feet at most SOUL_WOLF_BITE_HEIGHT above the wolf. Magic damage, a small push, and it heals you. */
const SOUL_WOLF_BITE_RANGE = 1.3;
const SOUL_WOLF_BITE_HEIGHT = 2.5;
const SOUL_WOLF_DAMAGE = 3;
const SOUL_WOLF_PUSH = 0.4;
const SOUL_WOLF_LIFT = 0.2;
const SOUL_WOLF_DRAIN = 1;
/** After a bite the wolf waits this many ticks before it runs at its next mob. */
const SOUL_WOLF_BITE_REST_TICKS = 10;
/** Wolves share out the mobs: a mob another wolf already hunts counts as this many blocks farther away. */
const SOUL_WOLF_SHARE_PENALTY = 8;
/** Mobs flying higher than this above the wolf are left alone (wolves run on the ground). */
const SOUL_WOLF_REACH_UP = 3;
/** With no mob to hunt, the wolves circle you at this distance (radians per tick round you). */
const SOUL_WOLF_CIRCLE_RADIUS = 2.5;
const SOUL_WOLF_CIRCLE_SPEED = 0.1;
/** Ground following: a wolf steps up 1 block, runs down drops of up to SOUL_WOLF_DROP blocks, and glides down deeper ones
 *  SOUL_WOLF_FALL blocks per tick. A higher wall: it climbs (it's a ghost) SOUL_WOLF_CLIMB blocks per tick. */
const SOUL_WOLF_DROP = 3;
const SOUL_WOLF_FALL = 0.5;
const SOUL_WOLF_CLIMB = 0.35;
/** Stuck this many ticks (no progress sideways): it gives up that mob, or (with no mob) jumps back to you. */
const SOUL_WOLF_STUCK_TICKS = 40;
/** Farther than this from you (flat, e.g. you flew off): it jumps back to you. */
const SOUL_WOLF_LEASH = 24;
/** Mobs around you are looked up every this many ticks. Ghostly trail every SOUL_WOLF_TRAIL_EVERY_TICKS. */
const SOUL_WOLF_SCAN_EVERY_TICKS = 5;
const SOUL_WOLF_TRAIL_EVERY_TICKS = 2;
/** A new wolf grows from a puff of souls over this many ticks. */
const SOUL_WOLF_APPEAR_TICKS = 6;
// --- Giant soul wolf (2026-12-23): every mob you kill while holding Soul gives you a soul (saved on the player,
// dynamic property elem:souls); with SOUL_GIANT_COST souls your next sneak + use with Soul Power calls one giant wolf
// instead of the pack, and uses them up. ---
const SOUL_GIANT_COST = 10;
const SOUL_GIANT_SECONDS = 15;
/** How big it looks (the wolf particles times this) and its bite: damage, reach, push, lift, health back to you. */
const SOUL_GIANT_SIZE = 2.5;
const SOUL_GIANT_DAMAGE = 8;
const SOUL_GIANT_BITE_RANGE = 2.6;
const SOUL_GIANT_BITE_HEIGHT = 4;
const SOUL_GIANT_PUSH = 1;
const SOUL_GIANT_LIFT = 0.5;
const SOUL_GIANT_DRAIN = 2;
const SOUL_GIANT_SPEED = 0.5;
// --- Soul speed (2026-12-23): holding Soul on soul sand or soul soil gives Speed at this level (like the Soul Speed
// enchantment: soul sand no longer slows you, it speeds you up). ---
const SOUL_SPEED_LEVEL = 4;
// --- Soul blast (use with the Soul Staff, instead of the soul fire stream; 2026-12-23): a ball of souls flies where you
// look and bursts on the first mob or block (or at the end of its range): every mob near it is hurt and drained, health
// back to you. A tap fires one; holding use fires one every SOUL_BLAST_COOLDOWN_SECONDS. Sneak + use is the wolves. ---
const SOUL_BLAST_COOLDOWN_SECONDS = 1;
const SOUL_BLAST_SPEED = 1.2;
const SOUL_BLAST_RANGE = 24;
/** It bursts on a mob whose middle is this close to its path. */
const SOUL_BLAST_HIT_RADIUS = 0.8;
const SOUL_BLAST_RADIUS = 3.5;
const SOUL_BLAST_DAMAGE = 5;
/** Health back per mob hurt, at most SOUL_BLAST_DRAIN_MAX per blast. */
const SOUL_BLAST_DRAIN = 1;
const SOUL_BLAST_DRAIN_MAX = 4;
// --- Soul Staff (weapon, elem:soul_staff): a melee hit drains health from the mob back to you. ---
/** Extra magic damage the hit drains from the mob; you get back what it really took (never above max health). */
const SOUL_STAFF_DRAIN = 2;
/** The drain lands this many ticks after the hit, so the mob's hurt cooldown (10 ticks) doesn't swallow it. */
const SOUL_STAFF_DRAIN_DELAY_TICKS = 11;
/** Soul wisps that drift from the mob to you along the way, one every SOUL_STAFF_WISP_EVERY_TICKS. */
const SOUL_STAFF_WISPS = 4;
const SOUL_STAFF_WISP_EVERY_TICKS = 2;
/** The soft soul / sculk sound of the drain (volume, pitch). */
const SOUL_STAFF_SOUND_VOLUME = 0.8;
const SOUL_STAFF_SOUND_PITCH = 0.8;
// --- Block effects (rule "blockeffects", always on) ---
/** Stream: at most this many blocks per hit: sand -> soul sand, soul fire on top of soul sand / soul soil (only into air). */
const SOUL_STREAM_BLOCKS_MAX = 2;

const SOUL_GROUND = new Set(["minecraft:soul_sand", "minecraft:soul_soil"]);

// ===== drain: health back to the caster =====
/** Per player: the second (tick / 20) and how much the stream drained in it. */
const drained = new Map<string, { second: number; amount: number }>();

/** Gives health back (not above max) with a little rising sparkle. Returns how much it healed. */
function heal(player: Entity, amount: number): number {
  try {
    if (!player.isValid || amount <= 0) return 0;
    const health = player.getComponent("minecraft:health");
    if (!health || health.currentValue <= 0 || health.currentValue >= health.effectiveMax) return 0;
    const healed = Math.min(amount, health.effectiveMax - health.currentValue);
    health.setCurrentValue(health.currentValue + healed);
    player.dimension.spawnParticle(`${NS}:soul_drain`, { x: player.location.x, y: player.location.y + 0.2, z: player.location.z });
    return healed;
  } catch {
    return 0; // vanished
  }
}

function streamDrain(player: Player): void {
  const second = Math.floor(system.currentTick / TICKS);
  const d = drained.get(player.id);
  const used = d && d.second === second ? d.amount : 0;
  const healed = heal(player, Math.min(SOUL_STREAM_DRAIN, SOUL_STREAM_DRAIN_MAX_PER_SECOND - used));
  drained.set(player.id, { second, amount: used + healed });
}

// ===== Soul Staff hit: drain =====
/** Melee hit with the Soul Staff (main.ts checks canHurt): soul fire at the mob, then the drain a little later, with soul wisps
 *  drifting from the mob to you and health back for what the drain really took. */
function staffDrain(target: Entity, player: Player): void {
  const dim = target.dimension;
  safe("soul staff hit particles", () => dim.spawnParticle(`${NS}:soul_bite`, { x: target.location.x, y: target.location.y + 0.6, z: target.location.z }));
  playAt(dim, "particle.soul_escape", target.location, SOUL_STAFF_SOUND_VOLUME, SOUL_STAFF_SOUND_PITCH);
  system.runTimeout(
    () =>
      safe("soul staff drain", () => {
        if (!target.isValid || !player.isValid || target.dimension.id !== player.dimension.id) return;
        const health = target.getComponent("minecraft:health");
        if (!health || health.currentValue <= 0) return;
        const before = health.currentValue;
        const from = { x: target.location.x, y: target.location.y + 0.8, z: target.location.z };
        hurt(target, player, SOUL_STAFF_DRAIN, EntityDamageCause.magic);
        const after = target.isValid ? health.currentValue : 0;
        const taken = Math.min(SOUL_STAFF_DRAIN, Math.max(0, before - after));
        dim.spawnParticle(`${NS}:soul_bite`, from);
        playAt(dim, "charge.sculk", from, SOUL_STAFF_SOUND_VOLUME, SOUL_STAFF_SOUND_PITCH);
        if (taken > 0) heal(player, taken);
        // Wisps drift from the mob to you (spawned further along the line each time).
        for (let i = 1; i <= SOUL_STAFF_WISPS; i++)
          system.runTimeout(
            () =>
              safe("soul staff wisp", () => {
                if (!player.isValid || player.dimension.id !== dim.id) return;
                const t = i / (SOUL_STAFF_WISPS + 1);
                const to = { x: player.location.x, y: player.location.y + 1, z: player.location.z };
                dim.spawnParticle(`${NS}:soul_wisp`, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t });
              }),
            i * SOUL_STAFF_WISP_EVERY_TICKS,
          );
      }),
    SOUL_STAFF_DRAIN_DELAY_TICKS,
  );
}

// ===== soul block effects =====
/** Stream: sand turns into soul sand; air on soul sand / soul soil catches soul fire (it doesn't spread, like vanilla). */
function soulBlock(block: Block): boolean {
  if (block.typeId === "minecraft:sand") {
    block.setType("minecraft:soul_sand");
    return true;
  }
  if (block.isAir) {
    const below = block.below();
    if (below && SOUL_GROUND.has(below.typeId)) {
      block.setType("minecraft:soul_fire");
      return true;
    }
  }
  return false;
}

// ===== spirit wolves =====
interface Wolf {
  pos: Vector3;
  /** Flat heading (radians) and gait angle (degrees) for the particles. */
  heading: number;
  step: number;
  target: Entity | undefined;
  chaseTicks: number;
  /** Its invisible body (mobs can attack it); undefined if it couldn't be made. */
  body: Entity | undefined;
  /** Normal pack wolf or the giant. */
  kind: WolfKind;
  restUntil: number;
  stuckTicks: number;
  /** Mobs this wolf gave up on (couldn't reach). */
  ignored: Set<string>;
  circleAngle: number;
  done: boolean;
}
interface WolfKind {
  body: string;
  size: number;
  damage: number;
  biteRange: number;
  biteHeight: number;
  push: number;
  lift: number;
  drain: number;
  speed: number;
  seconds: number;
}
const PACK_WOLF: WolfKind = {
  body: `${NS}:spirit_wolf`,
  size: 1,
  damage: SOUL_WOLF_DAMAGE,
  biteRange: SOUL_WOLF_BITE_RANGE,
  biteHeight: SOUL_WOLF_BITE_HEIGHT,
  push: SOUL_WOLF_PUSH,
  lift: SOUL_WOLF_LIFT,
  drain: SOUL_WOLF_DRAIN,
  speed: SOUL_WOLF_SPEED,
  seconds: SOUL_WOLF_SECONDS,
};
const GIANT_WOLF: WolfKind = {
  body: `${NS}:giant_spirit_wolf`,
  size: SOUL_GIANT_SIZE,
  damage: SOUL_GIANT_DAMAGE,
  biteRange: SOUL_GIANT_BITE_RANGE,
  biteHeight: SOUL_GIANT_BITE_HEIGHT,
  push: SOUL_GIANT_PUSH,
  lift: SOUL_GIANT_LIFT,
  drain: SOUL_GIANT_DRAIN,
  speed: SOUL_GIANT_SPEED,
  seconds: SOUL_GIANT_SECONDS,
};
const WOLF_BODIES = new Set([PACK_WOLF.body, GIANT_WOLF.body]);

interface Pack {
  owner: Player;
  ownerId: string;
  dimension: Dimension;
  wolves: Wolf[];
  startTick: number;
  run: number;
  mobs: Entity[];
  seconds: number;
}
/** Packs by owner (player id): one per player. */
const packs = new Map<string, Pack>();

/** Thin things a wolf runs through (it stands on what is under them). */
const isOpen = (b: Block) => b.isAir || LOOSE_PLANTS.has(b.typeId) || FIRES.has(b.typeId) || b.typeId === "minecraft:snow_layer" || b.typeId === SLIME_PUDDLE;

/**
 * Feet height of the ground in the column at (x, z), searching from block `top` down to `bottom`: an open spot over anything
 * solid, or over water or lava (spirits run on liquids). "unloaded" when the chunk is gone, undefined when there is no ground in range.
 * No downward getBlockFromRay (it missed in game, see core/blocks.ts groundUnder).
 */
function groundAt(dim: Dimension, x: number, z: number, top: number, bottom: number): number | "unloaded" | undefined {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  try {
    if (!dim.isChunkLoaded({ x, y: top, z })) return "unloaded";
    const range = dim.heightRange;
    for (let y = Math.min(top, range.max - 1); y >= Math.max(bottom, range.min + 1); y--) {
      const spot = dim.getBlock({ x: bx, y, z: bz });
      if (!spot) return "unloaded";
      if (!isOpen(spot)) continue;
      const below = spot.below();
      if (below && (below.isLiquid || !isOpen(below))) return y;
    }
  } catch {
    return "unloaded";
  }
  return undefined;
}

/** True if a wolf's body can't be at feet height y in this column (a wall). */
function walled(dim: Dimension, x: number, y: number, z: number): boolean {
  try {
    const b = dim.getBlock({ x: Math.floor(x), y: Math.floor(y + 0.5), z: Math.floor(z) });
    return !!b && !isOpen(b) && !b.isLiquid;
  } catch {
    return true;
  }
}

function puff(dim: Dimension, at: Vector3, pitch: number): void {
  safe("soul puff", () => dim.spawnParticle(`${NS}:soul_puff`, at));
  playAt(dim, "particle.soul_escape", at, 0.8, pitch);
}

function fadeWolf(pack: Pack, w: Wolf): void {
  if (w.done) return;
  w.done = true;
  puff(pack.dimension, w.pos, 1.2);
  safe("soul wolf body", () => {
    if (w.body?.isValid) w.body.remove();
  });
}

/** False once mobs have killed the wolf's body. */
function bodyAlive(w: Wolf): boolean {
  if (!w.body) return true;
  if (!w.body.isValid) return false;
  return (w.body.getComponent("minecraft:health")?.currentValue ?? 0) > 0;
}

/** A spot near the owner on the ground (or at their feet if there is none), for a new wolf or one jumping back. */
function spotNearOwner(owner: Player, angle: number, radius: number): Vector3 {
  const at = owner.location;
  const x = at.x + Math.cos(angle) * radius;
  const z = at.z + Math.sin(angle) * radius;
  const ground = groundAt(owner.dimension, x, z, Math.floor(at.y) + 1, Math.floor(at.y) - 12);
  if (typeof ground === "number" && !walled(owner.dimension, x, ground, z)) return { x, y: ground, z };
  return { x: at.x, y: at.y, z: at.z };
}

function targetOk(pack: Pack, w: Wolf, e: Entity | undefined): e is Entity {
  if (!e || !e.isValid || w.ignored.has(e.id) || !canHurt(e, pack.owner)) return false;
  const health = e.getComponent("minecraft:health");
  if (!health || health.currentValue <= 0) return false;
  const o = pack.owner.location;
  return Math.hypot(e.location.x - o.x, e.location.z - o.z) <= SOUL_WOLF_SEEK_RANGE + 4;
}

/** Nearest mob for this wolf, preferring ones no other wolf hunts. */
function pickTarget(pack: Pack, w: Wolf): Entity | undefined {
  let best: Entity | undefined;
  let bestScore = Infinity;
  for (const e of pack.mobs) {
    if (!targetOk(pack, w, e) || e.location.y - w.pos.y > SOUL_WOLF_REACH_UP * w.kind.size) continue;
    const hunters = pack.wolves.filter((o) => o !== w && !o.done && o.target?.id === e.id).length;
    const score = Math.hypot(e.location.x - w.pos.x, e.location.z - w.pos.z) + hunters * SOUL_WOLF_SHARE_PENALTY;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

function bite(pack: Pack, w: Wolf, target: Entity, now: number): void {
  const dim = pack.dimension;
  const at = { x: target.location.x, y: target.location.y + 0.6, z: target.location.z };
  hurt(target, pack.owner, w.kind.damage, EntityDamageCause.magic);
  push(target, { x: target.location.x - w.pos.x, y: 0, z: target.location.z - w.pos.z }, w.kind.push, w.kind.lift);
  safe("soul bite particles", () => dim.spawnParticle(`${NS}:soul_bite`, at));
  playAt(dim, "mob.wolf.bark", at, 0.8, w.kind.size > 1 ? 0.35 : 0.6);
  heal(pack.owner, w.kind.drain);
  w.target = undefined;
  w.chaseTicks = 0;
  w.restUntil = now + SOUL_WOLF_BITE_REST_TICKS;
}

/** One wolf, one tick: pick a mob, run toward it (or circle the owner) along the ground, bite, draw it. */
function wolfTick(pack: Pack, w: Wolf, age: number, now: number): void {
  const { owner, dimension: dim } = pack;
  if (!bodyAlive(w)) {
    fadeWolf(pack, w);
    return;
  }
  // Too far from the owner (they flew off): jump back.
  const o = owner.location;
  if (Math.hypot(w.pos.x - o.x, w.pos.z - o.z) > SOUL_WOLF_LEASH) {
    puff(dim, w.pos, 1.4);
    w.pos = spotNearOwner(owner, w.circleAngle, SOUL_WOLF_CIRCLE_RADIUS);
    w.target = undefined;
    w.stuckTicks = 0;
  }
  // Target: keep a good one, else pick the next.
  if (!targetOk(pack, w, w.target)) {
    w.target = undefined;
    w.chaseTicks = 0;
  }
  if (!w.target && now >= w.restUntil) w.target = pickTarget(pack, w);
  // Where to run.
  let goal: Vector3;
  if (w.target) {
    goal = w.target.location;
    w.chaseTicks++;
  } else {
    w.circleAngle += SOUL_WOLF_CIRCLE_SPEED;
    goal = { x: o.x + Math.cos(w.circleAngle) * SOUL_WOLF_CIRCLE_RADIUS, y: o.y, z: o.z + Math.sin(w.circleAngle) * SOUL_WOLF_CIRCLE_RADIUS };
  }
  const dx = goal.x - w.pos.x;
  const dz = goal.z - w.pos.z;
  const dist = Math.hypot(dx, dz);
  let moved = 0;
  if (dist > 0.05) {
    w.heading = Math.atan2(dz, dx);
    // Stop just short of a mob (bite range), run all the way to a circle spot.
    const go = Math.min(w.kind.speed, w.target ? Math.max(0, dist - w.kind.biteRange * 0.6) : dist);
    const x = w.pos.x + (dx / dist) * go;
    const z = w.pos.z + (dz / dist) * go;
    const y0 = Math.floor(w.pos.y + 0.01);
    const ground = groundAt(dim, x, z, y0 + 1, y0 - SOUL_WOLF_DROP);
    if (ground === "unloaded") {
      fadeWolf(pack, w);
      return;
    }
    if (typeof ground === "number") {
      w.pos = { x, y: ground, z };
      moved = go;
    } else if (walled(dim, x, w.pos.y, z) || walled(dim, x, w.pos.y + 1, z)) {
      // A wall higher than a step: climb it like a ghost.
      w.pos = { x: w.pos.x, y: w.pos.y + SOUL_WOLF_CLIMB, z: w.pos.z };
    } else {
      // A deep drop: glide down while running on.
      w.pos = { x, y: w.pos.y - SOUL_WOLF_FALL, z };
      moved = go;
      if (w.pos.y < dim.heightRange.min) {
        fadeWolf(pack, w);
        return;
      }
    }
  }
  // Stuck, or chasing too long: give up that mob, or come back to the owner.
  if (moved < 0.02 && dist > w.kind.biteRange) w.stuckTicks++;
  else w.stuckTicks = 0;
  if (w.stuckTicks >= SOUL_WOLF_STUCK_TICKS || w.chaseTicks >= SOUL_WOLF_STUCK_TICKS * 2) {
    if (w.target) w.ignored.add(w.target.id);
    else {
      puff(dim, w.pos, 1.4);
      w.pos = spotNearOwner(owner, w.circleAngle, SOUL_WOLF_CIRCLE_RADIUS);
    }
    w.target = undefined;
    w.stuckTicks = 0;
    w.chaseTicks = 0;
  }
  // Bite.
  const t = w.target;
  if (t && now >= w.restUntil) {
    const up = t.location.y - w.pos.y;
    if (Math.hypot(t.location.x - w.pos.x, t.location.z - w.pos.z) <= w.kind.biteRange && up >= -1.5 && up <= w.kind.biteHeight) bite(pack, w, t, now);
  }
  // Draw: body + eyes every tick, a ghostly trail behind.
  w.step = (w.step + (moved / w.kind.speed) * 40 / w.kind.size + 4) % 360;
  // The body follows (mobs that want to bite it run here).
  safe("soul wolf body", () => {
    if (w.body?.isValid) w.body.teleport(w.pos, { rotation: { x: 0, y: (Math.atan2(-Math.cos(w.heading), Math.sin(w.heading)) * 180) / Math.PI } });
  });
  safe("soul wolf particles", () => {
    const vars = new MolangVariableMap();
    vars.setFloat("variable.wolf_dx", Math.cos(w.heading));
    vars.setFloat("variable.wolf_dz", Math.sin(w.heading));
    vars.setFloat("variable.wolf_step", w.step);
    vars.setFloat("variable.wolf_fade", Math.min(1, (age + 1) / SOUL_WOLF_APPEAR_TICKS));
    vars.setFloat("variable.wolf_size", w.kind.size);
    dim.spawnParticle(`${NS}:soul_wolf`, w.pos, vars);
    dim.spawnParticle(`${NS}:soul_wolf_eyes`, w.pos, vars);
    if (moved > 0 && age % SOUL_WOLF_TRAIL_EVERY_TICKS === 0) dim.spawnParticle(`${NS}:soul_wolf_trail`, { x: w.pos.x, y: w.pos.y + 0.4, z: w.pos.z });
  });
}

function endPack(pack: Pack): void {
  system.clearRun(pack.run);
  if (packs.get(pack.ownerId) === pack) packs.delete(pack.ownerId);
  for (const w of pack.wolves) safe("soul wolf fade", () => fadeWolf(pack, w));
}

function packTick(pack: Pack, age: number): boolean {
  const { owner } = pack;
  // The owner left the game or changed dimension: the pack goes.
  if (!owner.isValid || owner.dimension.id !== pack.dimension.id || age >= pack.seconds * TICKS) return false;
  const now = system.currentTick;
  if (age % SOUL_WOLF_SCAN_EVERY_TICKS === 0)
    pack.mobs = pack.dimension.getEntities({ location: owner.location, maxDistance: SOUL_WOLF_SEEK_RANGE, ...NOT_TARGETS }).filter((e) => canHurt(e, owner));
  for (const w of pack.wolves) if (!w.done) safe("soul wolf", () => wolfTick(pack, w, age, now));
  return pack.wolves.some((w) => !w.done);
}

/** Makes a wolf at `pos` with its invisible body. */
function newWolf(dim: Dimension, pos: Vector3, heading: number, step: number, angle: number, kind: WolfKind): Wolf {
  let body: Entity | undefined;
  safe("soul wolf body spawn", () => {
    body = dim.spawnEntity(kind.body, pos);
  });
  safe("soul puff", () => dim.spawnParticle(`${NS}:soul_puff`, pos));
  return { pos, heading, step, target: undefined, chaseTicks: 0, body, kind, restUntil: 0, stuckTicks: 0, ignored: new Set(), circleAngle: angle, done: false };
}

/** Sneak + use: a pack of spirit wolves appears around you (a new pack sends the old one away); with SOUL_GIANT_COST
 *  souls collected, one giant soul wolf instead. */
function summon(player: Player): void {
  const old = packs.get(player.id);
  if (old) endPack(old);
  const dim = player.dimension;
  const yaw = (player.getRotation().y * Math.PI) / 180;
  // Facing direction in x/z (yaw 0 = south +z), the wolves start in a fan around you.
  const facing = Math.atan2(Math.cos(yaw), -Math.sin(yaw));
  const wolves: Wolf[] = [];
  const giant = soulsOf(player) >= SOUL_GIANT_COST;
  if (giant) {
    setSouls(player, soulsOf(player) - SOUL_GIANT_COST);
    wolves.push(newWolf(dim, spotNearOwner(player, facing, 2.5), facing, 0, facing, GIANT_WOLF));
    playAt(dim, "mob.wolf.growl", player.location, 1, 0.4);
    playAt(dim, "mob.warden.roar", player.location, 0.6, 1.2);
    player.onScreenDisplay.setActionBar("§bThe giant soul wolf answers!");
  } else
    for (let i = 0; i < SOUL_WOLVES; i++) {
      const angle = facing + ((i - (SOUL_WOLVES - 1) / 2) * Math.PI * 2) / Math.max(3, SOUL_WOLVES);
      wolves.push(newWolf(dim, spotNearOwner(player, angle, 1.3), facing, i * 90, angle, PACK_WOLF));
    }
  // Howl: a low wolf whine and the soul escape whisper.
  playAt(dim, "mob.wolf.whine", player.location, 1, 0.5);
  playAt(dim, "particle.soul_escape", player.location, 1, 0.7);
  const kind = giant ? GIANT_WOLF : PACK_WOLF;
  const pack: Pack = { owner: player, ownerId: player.id, dimension: dim, wolves, startTick: system.currentTick, run: 0, mobs: [], seconds: kind.seconds };
  packs.set(player.id, pack);
  pack.run = system.runInterval(() => {
    let keep = false;
    safe("soul pack", () => {
      keep = packTick(pack, system.currentTick - pack.startTick);
    });
    if (!keep) endPack(pack);
  }, 1);
}

// A hurt wolf body shows it: a soul burst and a yelp.
world.afterEvents.entityHurt.subscribe(({ hurtEntity }) => {
  safe("soul wolf hurt", () => {
    if (!hurtEntity.isValid || !WOLF_BODIES.has(hurtEntity.typeId)) return;
    hurtEntity.dimension.spawnParticle(`${NS}:soul_bite`, add(hurtEntity.location, { x: 0, y: 0.5, z: 0 }));
    playAt(hurtEntity.dimension, "mob.wolf.hurt", hurtEntity.location, 0.8, 0.6);
  });
});

// Wolf bodies left over from before a /reload (no pack moves them any more): removed.
system.runInterval(() => {
  safe("stray soul wolves", () => {
    const live = new Set<string>();
    for (const pack of packs.values()) for (const w of pack.wolves) if (w.body) live.add(w.body.id);
    for (const id of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"])
      for (const type of WOLF_BODIES) for (const e of world.getDimension(id).getEntities({ type })) if (!live.has(e.id)) e.remove();
  });
}, 5 * TICKS);

// ===== Souls: collected from kills, spent on the giant wolf =====
const SOULS_PROPERTY = `${NS}:souls`;

function soulsOf(player: Player): number {
  const n = player.getDynamicProperty(SOULS_PROPERTY);
  return typeof n === "number" ? n : 0;
}

function setSouls(player: Player, n: number): void {
  player.setDynamicProperty(SOULS_PROPERTY, Math.max(0, Math.min(SOUL_GIANT_COST, n)));
}

const holdsSoul = (player: Player) => elementOfItemId(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId) === "soul";

/** A mob killed by a player holding Soul: a soul flies from it to them (up to SOUL_GIANT_COST). */
function collectSoul(player: Player, from: Vector3): void {
  const before = soulsOf(player);
  if (before >= SOUL_GIANT_COST) return;
  setSouls(player, before + 1);
  const dim = player.dimension;
  for (let i = 1; i <= SOUL_STAFF_WISPS; i++)
    system.runTimeout(
      () =>
        safe("soul collect wisp", () => {
          if (!player.isValid || player.dimension.id !== dim.id) return;
          const t = i / (SOUL_STAFF_WISPS + 1);
          const to = add(player.location, { x: 0, y: 1, z: 0 });
          dim.spawnParticle(`${NS}:soul_wisp`, add(from, scale(sub(to, from), t)));
        }),
      i * SOUL_STAFF_WISP_EVERY_TICKS,
    );
  playAt(dim, "particle.soul_escape", player.location, 0.8, 1.5);
  const now = before + 1;
  player.onScreenDisplay.setActionBar(now >= SOUL_GIANT_COST ? "§bSouls: 10/10 §f- sneak + use to call the giant soul wolf!" : `§bSouls: ${now}/${SOUL_GIANT_COST}`);
}

world.afterEvents.entityDie.subscribe(({ damageSource, deadEntity }) => {
  const killer = damageSource.damagingEntity;
  if (!(killer instanceof Player) || deadEntity instanceof Player) return;
  safe("soul collect", () => {
    if (WOLF_BODIES.has(deadEntity.typeId) || !holdsSoul(killer)) return;
    let at = killer.location;
    try {
      at = add(deadEntity.location, { x: 0, y: 0.8, z: 0 });
    } catch {
      // Gone already: the wisps start at the player.
    }
    collectSoul(killer, at);
  });
});

// ===== Soul speed (holding Soul on soul sand / soul soil) =====
function soulSpeed(player: Player): void {
  const at = player.location;
  const below = player.dimension.getBlock({ x: at.x, y: at.y - 0.2, z: at.z });
  if (below && SOUL_GROUND.has(below.typeId)) player.addEffect("speed", 15, { amplifier: SOUL_SPEED_LEVEL - 1, showParticles: false });
}

// ===== Soul blast (sneak + use with the Soul Staff) =====
/** The first mob (canHurt) whose middle is within SOUL_BLAST_HIT_RADIUS of this tick's path. */
function blastHitsMob(dim: Dimension, owner: Player, pos: Vector3, dir: Vector3, step: number): boolean {
  const middle = add(pos, scale(dir, step / 2));
  for (const e of dim.getEntities({ location: middle, maxDistance: step / 2 + SOUL_BLAST_HIT_RADIUS + 1.5, ...NOT_TARGETS })) {
    if (e.id === owner.id || !canHurt(e, owner)) continue;
    let centre = e.location;
    try {
      const head = e.getHeadLocation();
      centre = { x: centre.x, y: (centre.y + head.y) / 2, z: centre.z };
    } catch {
      // No head: the feet.
    }
    const rel = sub(centre, pos);
    const along = Math.max(0, Math.min(step, rel.x * dir.x + rel.y * dir.y + rel.z * dir.z));
    if (length(sub(rel, scale(dir, along))) <= SOUL_BLAST_HIT_RADIUS) return true;
  }
  return false;
}

function blastBurst(dim: Dimension, owner: Player, at: Vector3): void {
  ringBurst(dim, at, SOUL_BLAST_RADIUS, [`${NS}:soul_puff`, `${NS}:soul_bite`]);
  playAt(dim, "random.explode", at, 0.6, 1.4);
  playAt(dim, "particle.soul_escape", at, 1, 0.6);
  let drained = 0;
  areaEffect(dim, at, SOUL_BLAST_RADIUS, owner.isValid ? owner : undefined, (target) => {
    hurt(target, owner.isValid ? owner : undefined, SOUL_BLAST_DAMAGE, EntityDamageCause.magic);
    if (drained < SOUL_BLAST_DRAIN_MAX && owner.isValid) drained += heal(owner, Math.min(SOUL_BLAST_DRAIN, SOUL_BLAST_DRAIN_MAX - drained));
  });
}

function soulBlast(player: Player, origin: Vector3, dir: Vector3): void {
  const dim = player.dimension;
  let pos = origin;
  let travelled = 0;
  playAt(dim, "mob.wither.shoot", origin, 0.7, 1.3);
  const run = system.runInterval(() => {
    let done = true;
    safe("soul blast", () => {
      const step = Math.min(SOUL_BLAST_SPEED, SOUL_BLAST_RANGE - travelled);
      const wall = dim.getBlockFromRay(pos, dir, { maxDistance: step, includeLiquidBlocks: false, includePassableBlocks: false });
      if (player.isValid && blastHitsMob(dim, player, pos, dir, step)) {
        pos = add(pos, scale(dir, step / 2));
        blastBurst(dim, player, pos);
        return;
      }
      if (wall) {
        pos = sub(add(wall.block.location, wall.faceLocation), scale(dir, 0.3));
        blastBurst(dim, player, pos);
        return;
      }
      pos = add(pos, scale(dir, step));
      travelled += step;
      dim.spawnParticle(`${NS}:soul_wisp`, pos);
      dim.spawnParticle(`${NS}:hand_soul_core`, pos);
      if (travelled >= SOUL_BLAST_RANGE - 0.01) {
        blastBurst(dim, player, pos);
        return;
      }
      done = false;
    });
    if (done) system.clearRun(run);
  }, 1);
}

// ===== the element =====
export const soul: Element = {
  label: "§bSoul",
  streamParticle: `${NS}:soul_stream`,
  streamExtraParticle: `${NS}:soul_wisp`,
  streamStartSound: "fire.ignite",
  streamSound: "particle.soul_escape",
  streamHit(target, player) {
    hurt(target, player, SOUL_STREAM_DAMAGE, EntityDamageCause.magic);
    streamDrain(player);
  },
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, SOUL_STREAM_BLOCKS_MAX, false, soulBlock),
  handParticle: `${NS}:hand_soul`,
  handCoreParticle: `${NS}:hand_soul_core`,
  flyParticle: `${NS}:fly_soul`,
  trailParticle: `${NS}:soul_trail`,
  flySound: "particle.soul_escape",
  weapon: `${NS}:soul_staff`,
  weaponHit: staffDrain,
  holderTick: (player) => soulSpeed(player),
  onStartup() {
    // A player who leaves: their pack fades, their drain count is forgotten.
    world.afterEvents.playerLeave.subscribe(({ playerId }) => {
      drained.delete(playerId);
      const pack = packs.get(playerId);
      if (pack) safe("soul pack leave", () => endPack(pack));
    });
  },
  special: {
    cooldownSeconds: SOUL_COOLDOWN_SECONDS,
    cast: (player) => safe("soul wolves", () => summon(player)),
  },
  weaponUse: {
    cooldownSeconds: SOUL_BLAST_COOLDOWN_SECONDS,
    cast: (player, origin, dir) => safe("soul blast", () => soulBlast(player, origin, dir)),
  },
};
