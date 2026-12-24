import { EntityDamageCause, MolangVariableMap, system, world, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, putOutFire, WAVE_WATER } from "../core/blocks.js";
import { add, canHurt, douse, effect, hurt, length, NOT_TARGETS, NS, playAt, push, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import type { Element } from "../core/types.js";

// ===== WATER TUNABLES =====
/** Water jet: small damage, a small push back, puts out anything burning (also friends and pets). */
const WATER_STREAM_DAMAGE = 1;
const WATER_STREAM_PUSH = 0.5;
/** Extra damage to fire mobs (blaze, magma cube) from the jet, the tidal wave and the thrown Tide Trident. */
const WATER_FIRE_MOB_BONUS = 4;
/** Tidal wave (sneak + use with Water Power, was a water ball until 2026-12-23): a wall of water rolls forward along
 *  the ground from your feet, sweeping mobs along, then breaks with a splash. It is built from see-through water blocks
 *  (elem:wave_water, no collision, only ever in air) with a foam crest, so it looks like a real wave. */
const WATER_WAVE_COOLDOWN_SECONDS = 3;
/** How far it rolls (blocks), how fast (blocks per tick), how wide (half of it each side) and how tall. */
const WATER_WAVE_DISTANCE = 14;
const WATER_WAVE_SPEED = 0.6;
const WATER_WAVE_HALF_WIDTH = 2.5;
const WATER_WAVE_HEIGHT = 2.5;
/** It climbs steps this high (blocks) and runs down drops this deep; a higher wall breaks it. */
const WATER_WAVE_STEP_UP = 1;
const WATER_WAVE_STEP_DOWN = 3;
/** Each mob the wave reaches takes this once (plus WATER_FIRE_MOB_BONUS for fire mobs) and is put out... */
const WATER_WAVE_DAMAGE = 3;
/** ...and, every WATER_WAVE_PUSH_EVERY_TICKS while it is in the wave, pushed along with it. */
const WATER_WAVE_PUSH = 0.7;
const WATER_WAVE_LIFT = 0.25;
const WATER_WAVE_PUSH_EVERY_TICKS = 3;
/** Mobs this far behind / ahead of the wave's front are in it. */
const WATER_WAVE_DEPTH_BEHIND = 1.5;
const WATER_WAVE_DEPTH_AHEAD = 0.8;
/** Water drops across the wave every this many blocks, every tick (lower = thicker wave, more particles). */
const WATER_WAVE_PARTICLE_SPACING = 0.8;
/** The wave's water blocks: how tall it is at the front, and each block further back is this much lower (a slope
 *  behind the crest); each block drains away this many ticks after the wave last filled it. */
const WATER_WAVE_BLOCKS_TALL = 3;
const WATER_WAVE_BLOCKS_SLOPE = 1;
const WATER_WAVE_BLOCK_TICKS = 4;
/** Holding Water Power (or the Tide Trident) lets you breathe under water. */
const HOLDER_WATER_BREATHING = true;
// --- Tide Trident (elem:water_trident): a melee hit with it is a wave smack (only mobs canHurt allows) ---
/** Push away from the player and lift (a bit weaker than the Wind Glaive's 0.8 / 0.3). */
const WATER_TRIDENT_HIT_PUSH = 0.6;
const WATER_TRIDENT_HIT_LIFT = 0.2;
/** "Soaked": Slowness for this long, at this level (1 = Slowness I). */
const WATER_TRIDENT_SOAK_SECONDS = 2;
const WATER_TRIDENT_SOAK_LEVEL = 2;
/** Splash sound on the hit. */
const WATER_TRIDENT_SPLASH_VOLUME = 0.7;
const WATER_TRIDENT_SPLASH_PITCH = 1.2;
// --- Thrown Tide Trident (use with the Tide Trident, instead of the stream, 2026-12-23; sneak + use is the tidal wave): flies, hits, then flies back like Loyalty.
// The trident stays in your hand while a copy flies (no item ever leaves the inventory, so none can get lost); you can
// throw again once it is back. ---
/** Damage of the thrown trident (vanilla trident: 8), plus WATER_FIRE_MOB_BONUS on fire mobs, then a wave smack. */
const WATER_TRIDENT_THROW_DAMAGE = 8;
/** Blocks per tick when thrown, and how much it drops per tick each tick (gravity). */
const WATER_TRIDENT_THROW_SPEED = 1.8;
const WATER_TRIDENT_THROW_GRAVITY = 0.03;
/** It hits a mob whose middle is this close to its flight line (blocks): a forgiving aim, like a fat arrow. */
const WATER_TRIDENT_HIT_RADIUS = 0.9;
/** It turns back after this long even if it hits nothing. */
const WATER_TRIDENT_MAX_OUT_TICKS = 25;
/** Flying back: starts at this speed (blocks per tick), speeds up by this much each tick; caught this close to you. */
const WATER_TRIDENT_RETURN_SPEED = 0.8;
const WATER_TRIDENT_RETURN_ACCEL = 0.1;
const WATER_TRIDENT_CATCH_DISTANCE = 1.5;
/** Gives up flying back after this long (you went far away): it just vanishes. */
const WATER_TRIDENT_MAX_RETURN_TICKS = 200;
/** Seconds between throws (the trident also has to be back). */
const WATER_TRIDENT_THROW_COOLDOWN_SECONDS = 0.5;
// --- Block effects (rule "blockeffects", always on) ---
/** Water: most blocks one jet hit changes (fire out, lava -> obsidian / cobblestone, farmland wet). */
const WATER_STREAM_BLOCKS_MAX = 3;
/** Tidal wave: every WATER_WAVE_BLOCKS_EVERY_TICKS, blocks this close to the front change (at most this many). */
const WATER_WAVE_BLOCK_RADIUS = 2;
const WATER_WAVE_BLOCKS_MAX = 6;
const WATER_WAVE_BLOCKS_EVERY_TICKS = 2;

/** Vanilla mobs made of fire, hurt extra by water. */
const FIRE_MOBS = new Set(["minecraft:blaze", "minecraft:magma_cube"]);

// ===== water block effects =====
/** Water: fires out, lava source -> obsidian, flowing lava -> cobblestone, farmland fully wet. */
function waterBlock(block: Block): boolean {
  const id = block.typeId;
  if (putOutFire(block)) return true;
  if (id === "minecraft:lava" || id === "minecraft:flowing_lava") {
    const source = id === "minecraft:lava" && block.permutation.getState("liquid_depth") === 0;
    block.setType(source ? "minecraft:obsidian" : "minecraft:cobblestone");
    return true;
  }
  if (id === "minecraft:farmland" && block.permutation.getState("moisturized_amount") !== 7) {
    block.setPermutation(block.permutation.withState("moisturized_amount", 7));
    return true;
  }
  return false;
}

// ===== Tide Trident hit =====
/** A melee hit with the Tide Trident: a wave smack. Water splashes at the mob, it is pushed away from the player,
 *  put out if burning, and soaked (short Slowness). */
function waveSmack(target: Entity, player: Player): void {
  push(target, sub(target.location, player.location), WATER_TRIDENT_HIT_PUSH, WATER_TRIDENT_HIT_LIFT);
  douse(target);
  effect(target, "slowness", WATER_TRIDENT_SOAK_SECONDS, WATER_TRIDENT_SOAK_LEVEL);
  safe("trident splash", () => {
    const at = add(target.location, { x: 0, y: 0.8, z: 0 });
    // water_spray flies along variable.stream.direction_*: away from the player, falling back down.
    const away = sub(target.location, player.location);
    const flat = Math.hypot(away.x, away.z) || 1;
    const vars = new MolangVariableMap();
    vars.setSpeedAndDirection("variable.stream", 1, { x: away.x / flat, y: 0.3, z: away.z / flat });
    for (let i = 0; i < 4; i++) target.dimension.spawnParticle(`${NS}:water_spray`, at, vars);
    target.dimension.spawnParticle(`${NS}:water_burst`, at);
  });
  playAt(target.dimension, "random.splash", target.location, WATER_TRIDENT_SPLASH_VOLUME, WATER_TRIDENT_SPLASH_PITCH);
}

/** Fire mobs take WATER_FIRE_MOB_BONUS more from water. */
const withFireBonus = (target: Entity, damage: number) => damage + (FIRE_MOBS.has(target.typeId) ? WATER_FIRE_MOB_BONUS : 0);

// ===== Tidal wave (sneak + use with Water Power) =====
/** First solid (or water) block under `at`, within `depth` blocks: the y of its top, or undefined. The wave's own
 *  water blocks don't count. */
function floorUnder(dim: Dimension, at: Vector3, depth: number): number | undefined {
  let from = at;
  let left = depth;
  for (let i = 0; i < 4 && left > 0; i++) {
    const hit = dim.getBlockFromRay(from, { x: 0, y: -1, z: 0 }, { maxDistance: left, includeLiquidBlocks: true, includePassableBlocks: false });
    if (!hit) return undefined;
    const top = hit.block.location.y + hit.faceLocation.y;
    if (hit.block.typeId !== WAVE_WATER) return top;
    left -= from.y - hit.block.location.y;
    from = { x: from.x, y: hit.block.location.y - 0.01, z: from.z };
  }
  return undefined;
}

// ----- the wave's water blocks (packs/BP/blocks/wave_water.json) -----
/** Named tick (scheduled on a wave block) that drains it. */
const WAVE_DRAIN_TICK = `${NS}:drain`;

/** Fills an air block with wave water (or keeps one already there for longer). */
function fillWave(block: Block | undefined): void {
  if (!block) return;
  if (block.typeId === WAVE_WATER) block.removeScheduledNamedTicks(WAVE_DRAIN_TICK);
  else if (block.isAir) block.setType(WAVE_WATER);
  else return;
  block.scheduleNamedTick(WAVE_DRAIN_TICK, WATER_WAVE_BLOCK_TICKS);
}

/** The wave's body this tick: across its width, a slope of water blocks from WATER_WAVE_BLOCKS_TALL at the front down
 *  behind it, standing on the ground of each column. Never behind where the wave started (that is the player). */
function buildWave(dim: Dimension, front: Vector3, f: Vector3, side: Vector3, travelled: number): void {
  for (let back = 0; back * WATER_WAVE_BLOCKS_SLOPE < WATER_WAVE_BLOCKS_TALL; back++) {
    if (travelled - back < 0.5) break;
    const tall = WATER_WAVE_BLOCKS_TALL - back * WATER_WAVE_BLOCKS_SLOPE;
    for (let w = -WATER_WAVE_HALF_WIDTH; w <= WATER_WAVE_HALF_WIDTH + 0.01; w += 1) {
      const at = add(front, add(scale(f, -back), scale(side, w)));
      const ground = floorUnder(dim, add(at, { x: 0, y: 1.5, z: 0 }), WATER_WAVE_STEP_DOWN + 2);
      if (ground === undefined) continue;
      const y0 = Math.floor(ground + 0.01);
      for (let h = 0; h < tall; h++) fillWave(dim.getBlock({ x: Math.floor(at.x), y: y0 + h, z: Math.floor(at.z) }));
    }
  }
}

/** Is there a wall `ahead` blocks along `f` from `at`? */
function wallAhead(dim: Dimension, at: Vector3, f: Vector3, ahead: number): boolean {
  return !!dim.getBlockFromRay(at, f, { maxDistance: ahead, includeLiquidBlocks: false, includePassableBlocks: false });
}

/** A wall of water rolls forward from the player's feet along the ground: every mob it reaches takes
 *  WATER_WAVE_DAMAGE once, is put out and is swept along; friends are only put out. It climbs small steps, runs down
 *  drops, cools lava and puts out fires on its way, and breaks with a splash at the end or against a wall. */
function tidalWave(player: Player): void {
  const look = player.getViewDirection();
  const flat = Math.hypot(look.x, look.z);
  const f = flat > 0.01 ? { x: look.x / flat, y: 0, z: look.z / flat } : { x: 0, y: 0, z: 1 };
  const side = { x: -f.z, y: 0, z: f.x };
  const dim = player.dimension;
  let front = { x: player.location.x + f.x * 0.8, y: player.location.y, z: player.location.z + f.z * 0.8 };
  let travelled = 0;
  let tick = 0;
  const reached = new Set<string>();
  playAt(dim, "bucket.empty_water", front, 1, 0.6);
  playAt(dim, "random.splash", front, 1, 0.7);

  const breakWave = () => {
    safe("wave break", () => {
      for (let w = -WATER_WAVE_HALF_WIDTH; w <= WATER_WAVE_HALF_WIDTH; w += 1.25)
        for (const up of [0.8, 2]) dim.spawnParticle(`${NS}:water_burst`, add(front, add(scale(side, w), { x: 0, y: up, z: 0 })));
    });
    playAt(dim, "random.splash", front, 1, 0.9);
  };

  const run = system.runInterval(() => {
    safe("tidal wave", () => {
      tick++;
      // Move the front, following the ground: climb a small step, run down a drop, break against a wall.
      const step = Math.min(WATER_WAVE_SPEED, WATER_WAVE_DISTANCE - travelled);
      const low = add(front, { x: 0, y: 0.5, z: 0 });
      if (wallAhead(dim, low, f, step + 0.3)) {
        const up = add(front, { x: 0, y: WATER_WAVE_STEP_UP + 0.5, z: 0 });
        if (wallAhead(dim, up, f, step + 0.3)) {
          breakWave();
          system.clearRun(run);
          return;
        }
        front = { x: front.x, y: Math.floor(front.y + 0.01) + WATER_WAVE_STEP_UP, z: front.z };
      }
      front = add(front, scale(f, step));
      travelled += step;
      const floor = floorUnder(dim, add(front, { x: 0, y: 0.5, z: 0 }), WATER_WAVE_STEP_DOWN + 0.5);
      if (floor !== undefined) front = { x: front.x, y: floor, z: front.z };

      // The wall of water (blocks), spray curling over its crest and splashing at its foot.
      blockEffects("tidal wave water", () => buildWave(dim, front, f, side, travelled));
      const curl = new MolangVariableMap();
      curl.setSpeedAndDirection("variable.stream", 1, { x: f.x * 0.9, y: 0.35, z: f.z * 0.9 });
      const foot = new MolangVariableMap();
      foot.setSpeedAndDirection("variable.stream", 1, { x: f.x * 0.6, y: 0.6, z: f.z * 0.6 });
      for (let w = -WATER_WAVE_HALF_WIDTH; w <= WATER_WAVE_HALF_WIDTH; w += WATER_WAVE_PARTICLE_SPACING) {
        const base = add(front, scale(side, w));
        dim.spawnParticle(`${NS}:water_spray`, add(base, { x: f.x * 0.4, y: WATER_WAVE_BLOCKS_TALL + 0.1, z: f.z * 0.4 }), curl);
        if (tick % 2 === 0) dim.spawnParticle(`${NS}:water_spray`, add(base, { x: f.x * 0.6, y: 0.2, z: f.z * 0.6 }), foot);
      }
      if (tick % 3 === 0) dim.spawnParticle(`${NS}:water_burst`, add(front, { x: f.x * 0.8, y: WATER_WAVE_BLOCKS_TALL - 0.5, z: f.z * 0.8 }));
      if (tick % 4 === 0) playAt(dim, "random.swim", front, 1, 0.5);
      if (tick % 8 === 0) playAt(dim, "random.splash", front, 0.6, 0.6);

      // Mobs in the wave: hit once, put out, swept along.
      const centre = add(front, { x: 0, y: WATER_WAVE_HEIGHT / 2, z: 0 });
      for (const target of dim.getEntities({ location: centre, maxDistance: WATER_WAVE_HALF_WIDTH + WATER_WAVE_HEIGHT + 1, ...NOT_TARGETS })) {
        if (!target.isValid || target.id === player.id) continue;
        const rel = sub(target.location, front);
        const along = rel.x * f.x + rel.z * f.z;
        const across = Math.abs(rel.x * side.x + rel.z * side.z);
        if (along < -WATER_WAVE_DEPTH_BEHIND || along > WATER_WAVE_DEPTH_AHEAD || across > WATER_WAVE_HALF_WIDTH + 0.3) continue;
        if (rel.y < -1 || rel.y > WATER_WAVE_HEIGHT) continue;
        douse(target);
        if (!canHurt(target, player.isValid ? player : undefined)) continue;
        if (!reached.has(target.id)) {
          reached.add(target.id);
          hurt(target, player.isValid ? player : undefined, withFireBonus(target, WATER_WAVE_DAMAGE), EntityDamageCause.entityAttack);
          push(target, f, WATER_WAVE_PUSH, WATER_WAVE_LIFT);
        } else if (tick % WATER_WAVE_PUSH_EVERY_TICKS === 0) push(target, f, WATER_WAVE_PUSH, WATER_WAVE_LIFT);
      }

      if (tick % WATER_WAVE_BLOCKS_EVERY_TICKS === 0)
        blockEffects("tidal wave blocks", () => changeBlocks(dim, add(front, { x: 0, y: 0.5, z: 0 }), WATER_WAVE_BLOCK_RADIUS, WATER_WAVE_BLOCKS_MAX, true, waterBlock));

      if (travelled >= WATER_WAVE_DISTANCE - 0.01) {
        breakWave();
        system.clearRun(run);
      }
    });
  }, 1);
}

// ===== Thrown Tide Trident (sneak + use with the Tide Trident) =====
interface Thrown {
  entity: Entity;
  owner: Player;
  pos: Vector3;
  vel: Vector3;
  /** Ticks since the throw, and since it turned back (-1 = still going out). */
  age: number;
  back: number;
}
/** Owner id -> the trident they threw, while it is out. */
const thrown = new Map<string, Thrown>();

/** Turns the thrown trident to point along `dir` (same convention as the projectiles: pitch up positive, yaw atan2(x, z)). */
function pointRotation(dir: Vector3): { x: number; y: number } {
  const len = length(dir) || 1;
  return { x: (Math.asin(Math.max(-1, Math.min(1, dir.y / len))) * 180) / Math.PI, y: (Math.atan2(dir.x, dir.z) * 180) / Math.PI };
}

function throwTrident(player: Player, origin: Vector3, dir: Vector3): void {
  if (thrown.has(player.id)) {
    player.onScreenDisplay.setActionBar("§7your trident is coming back...");
    return;
  }
  const entity = player.dimension.spawnEntity(`${NS}:thrown_trident`, origin);
  entity.setRotation(pointRotation(dir));
  thrown.set(player.id, { entity, owner: player, pos: origin, vel: scale(dir, WATER_TRIDENT_THROW_SPEED), age: 0, back: -1 });
  playAt(player.dimension, "item.trident.throw", origin, 1, 1);
}

/** The thrown trident hits a mob: big damage, then the Tide Trident's wave smack (push, put out, soaked). */
function tridentHit(t: Thrown, target: Entity): void {
  hurt(target, t.owner, withFireBonus(target, WATER_TRIDENT_THROW_DAMAGE), EntityDamageCause.entityAttack);
  if (target.isValid) waveSmack(target, t.owner);
  playAt(target.dimension, "item.trident.hit", target.location, 1, 1);
}

/** The first mob (canHurt) whose middle is within WATER_TRIDENT_HIT_RADIUS of this tick's flight, and how far along. */
function mobAlong(t: Thrown, dir: Vector3, speed: number): { entity: Entity; distance: number } | undefined {
  const middle = add(t.pos, scale(dir, speed / 2));
  let best: { entity: Entity; distance: number } | undefined;
  for (const entity of t.entity.dimension.getEntities({ location: middle, maxDistance: speed / 2 + WATER_TRIDENT_HIT_RADIUS + 1.5, ...NOT_TARGETS })) {
    if (entity.id === t.owner.id || !canHurt(entity, t.owner)) continue;
    let centre = entity.location;
    try {
      const head = entity.getHeadLocation();
      centre = { x: centre.x, y: (centre.y + head.y) / 2, z: centre.z };
    } catch {
      // No head: use the feet.
    }
    const rel = sub(centre, t.pos);
    const along = Math.max(0, Math.min(speed, rel.x * dir.x + rel.y * dir.y + rel.z * dir.z));
    if (length(sub(rel, scale(dir, along))) > WATER_TRIDENT_HIT_RADIUS) continue;
    if (!best || along < best.distance) best = { entity, distance: along };
  }
  return best;
}

/** One tick of a thrown trident: fly out (hit the first mob or block on the way), then fly back to the owner. */
function thrownTick(t: Thrown): boolean {
  const { entity, owner } = t;
  if (!entity.isValid) return false;
  if (!owner.isValid || owner.dimension.id !== entity.dimension.id) return false;
  t.age++;
  const dim = entity.dimension;
  if (t.back < 0) {
    const speed = length(t.vel);
    const dir = scale(t.vel, 1 / (speed || 1));
    const mob = mobAlong(t, dir, speed);
    const wall = dim.getBlockFromRay(t.pos, dir, { maxDistance: speed, includeLiquidBlocks: false, includePassableBlocks: false });
    const wallDistance = wall ? length(sub(add(wall.block.location, wall.faceLocation), t.pos)) : Infinity;
    if (mob && mob.distance <= wallDistance + WATER_TRIDENT_HIT_RADIUS) {
      t.pos = add(t.pos, scale(dir, mob.distance));
      tridentHit(t, mob.entity);
      t.back = 0;
    } else if (wall) {
      t.pos = add(t.pos, scale(dir, Math.max(0, wallDistance - 0.2)));
      playAt(dim, "item.trident.hit_ground", t.pos, 1, 1);
      safe("trident splash", () => dim.spawnParticle(`${NS}:water_burst`, t.pos));
      t.back = 0;
    } else {
      t.pos = add(t.pos, t.vel);
      t.vel = add(t.vel, { x: 0, y: -WATER_TRIDENT_THROW_GRAVITY, z: 0 });
      if (t.age >= WATER_TRIDENT_MAX_OUT_TICKS) t.back = 0;
    }
    entity.teleport(t.pos, { rotation: pointRotation(t.vel) });
    return true;
  }
  // Flying back, straight through anything, to the owner's chest.
  t.back++;
  const target = add(owner.location, { x: 0, y: 1.1, z: 0 });
  const to = sub(target, t.pos);
  const gap = length(to);
  if (gap <= WATER_TRIDENT_CATCH_DISTANCE) {
    playAt(dim, "item.trident.return", owner.location, 1, 1);
    return false;
  }
  if (t.back > WATER_TRIDENT_MAX_RETURN_TICKS) return false;
  const speed = WATER_TRIDENT_RETURN_SPEED + WATER_TRIDENT_RETURN_ACCEL * t.back;
  const move = scale(to, Math.min(1, speed / gap));
  t.pos = add(t.pos, move);
  // Tip away from the owner (it comes back handle first, like a vanilla Loyalty trident).
  entity.teleport(t.pos, { rotation: pointRotation(scale(move, -1)) });
  if (t.back % 2 === 0) safe("trident trail", () => dim.spawnParticle(`${NS}:water_ball_trail`, t.pos));
  return true;
}

system.runInterval(() => {
  for (const [id, t] of thrown) {
    let keep = false;
    safe("thrown trident", () => {
      keep = thrownTick(t);
    });
    if (!keep) {
      thrown.delete(id);
      safe("thrown trident remove", () => {
        if (t.entity.isValid) t.entity.remove();
      });
    }
  }
}, 1);

// Thrown tridents left over from before a /reload or a restart (nobody flies them any more): removed.
system.runInterval(() => {
  safe("stray thrown tridents", () => {
    const flying = new Set([...thrown.values()].map((t) => t.entity.id));
    for (const id of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"])
      for (const e of world.getDimension(id).getEntities({ type: `${NS}:thrown_trident` })) if (!flying.has(e.id)) e.remove();
  });
}, 5 * TICKS);

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  const t = thrown.get(playerId);
  thrown.delete(playerId);
  if (t?.entity.isValid) t.entity.remove();
});

// ===== the element =====
export const water: Element = {
  label: "§9Water",
  streamParticle: `${NS}:water_stream`,
  streamExtraParticle: `${NS}:water_spray`,
  streamStartSound: "bucket.empty_water",
  streamSound: "random.swim",
  streamHit(target, player) {
    hurt(target, player, withFireBonus(target, WATER_STREAM_DAMAGE), EntityDamageCause.entityAttack);
    push(target, player.getViewDirection(), WATER_STREAM_PUSH, 0.1);
    douse(target);
  },
  streamFriendly: (target) => douse(target),
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WATER_STREAM_BLOCKS_MAX, false, waterBlock),
  handParticle: `${NS}:hand_water`,
  handCoreParticle: `${NS}:hand_water_core`,
  handSpin: true,
  trailParticle: `${NS}:water_trail`,
  flySound: "random.swim",
  holderEffect: HOLDER_WATER_BREATHING ? "water_breathing" : undefined,
  // The tidal wave's water blocks drain by themselves.
  onStartup({ blockComponentRegistry }) {
    blockComponentRegistry.registerCustomComponent(WAVE_WATER, {
      // Backup (placed by /setblock, left from before a /reload, or the tick got lost): drain now.
      onTick: ({ block }) =>
        safe("wave water", () => {
          if (block.getScheduledNamedTickCount() === 0) block.setType("minecraft:air");
        }),
      onNamedTick: (event) =>
        safe("wave water draining", () => {
          if (event.name === WAVE_DRAIN_TICK && event.block.typeId === WAVE_WATER) event.block.setType("minecraft:air");
        }),
    });
  },
  weapon: `${NS}:water_trident`,
  weaponHit: waveSmack,
  special: { cooldownSeconds: WATER_WAVE_COOLDOWN_SECONDS, cast: (player) => tidalWave(player) },
  weaponUse: { cooldownSeconds: WATER_TRIDENT_THROW_COOLDOWN_SECONDS, cast: (player, origin, dir) => throwTrident(player, origin, dir) },
};
