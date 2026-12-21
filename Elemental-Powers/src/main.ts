import {
  EntityDamageCause,
  EquipmentSlot,
  MolangVariableMap,
  Player,
  system,
  world,
  type Block,
  type Dimension,
  type Direction,
  type Entity,
  type ItemStack,
  type Vector3,
} from "@minecraft/server";

// ===== TUNABLES: change these, rebuild, deploy, then /reload in game =====
// --- Flame stream (hold use) ---
/** How far the flames reach, in blocks. Walls stop them sooner. */
const STREAM_RANGE = 7;
/** Width of the flame cone near the hand, and how much wider it gets per block. */
const STREAM_START_RADIUS = 0.6;
const STREAM_SPREAD = 0.2;
/** Damage per hit, and how often a mob in the flames is hit (20 ticks = 1 second). */
const STREAM_DAMAGE = 2;
const STREAM_HIT_EVERY_TICKS = 10;
/** How long a mob touched by the flames keeps burning. */
const STREAM_BURN_SECONDS = 4;
/** Crackle sound every this many ticks while streaming. */
const STREAM_SOUND_EVERY_TICKS = 8;
/** Overheating: the stream stops after this many seconds of flames (0 = never)... */
const STREAM_MAX_SECONDS = 6;
/** ...and needs this long to cool down. */
const STREAM_COOLDOWN_SECONDS = 2;
/** Show the heat bar above the hotbar while streaming. */
const SHOW_HEAT_BAR = true;
/** Backup if holding the button doesn't work on a device: a tap gives a burst this long. */
const STREAM_TAP_SECONDS = 1.5;

// --- Fireball (sneak + use) ---
const FIREBALL_COOLDOWN_SECONDS = 1.5;
/** Speed in blocks per tick (1.6 = 32 blocks a second). */
const FIREBALL_SPEED = 1.6;
/** Blast damage to every mob within FIREBALL_RADIUS (a direct hit adds 2 more: packs/BP/entities/fireball.json). */
const FIREBALL_DAMAGE = 6;
const FIREBALL_RADIUS = 5;
/** Extra explosion puffs in a ring around the hit, so the blast looks as big as FIREBALL_RADIUS. */
const FIREBALL_BLAST_PUFFS = 8;
const FIREBALL_BURN_SECONDS = 5;
/** A fireball that hits nothing fizzles out after this long. */
const FIREBALL_MAX_SECONDS = 5;
/** Kid-world safety. true = the fireball makes a real explosion that breaks blocks. */
const BREAK_BLOCKS = false;
/** true = a fireball that hits a block lights a fire on it. */
const SET_BLOCKS_ON_FIRE = false;

// --- Hand flames (while holding a power) ---
/** true = small flames flicker up from both hands while you hold a power. */
const HAND_FLAMES = true;
/** A new puff of hand flames every this many ticks (lower = more flames). */
const HAND_FLAME_EVERY_TICKS = 2;
/** true = flames on both hands; false = only the hand holding the power. */
const HAND_FLAMES_BOTH_HANDS = true;

// --- Flying (hold jump in the air while holding a power) ---
/** true = holding jump in the air flies: jump alone goes up, jump + forward flies where you look. */
const FLYING = true;
/** Flying speed in blocks per tick (0.7 = 14 blocks a second). */
const FLY_SPEED = 0.7;
/** How fast you rise when holding only jump, and the extra lift while flying forward. */
const FLY_LIFT = 0.45;
const FLY_FORWARD_LIFT = 0.1;
/** Fastest climb and dive while flying forward. */
const FLY_MAX_UP = 0.7;
const FLY_MAX_DOWN = 0.7;
/** After flying you drift down gently until you land: no fall damage. */
const FLY_SAFE_LANDING = true;
/** Roar of the flames while flying, every this many ticks. */
const FLY_SOUND_EVERY_TICKS = 10;

// --- Fire trail (while moving with a power) ---
/** true = flames are left behind you when you walk, run or fly while holding a power. Just for looks: nothing burns. */
const FIRE_TRAIL = true;
/** A new bit of trail every this many ticks (lower = thicker trail). */
const FIRE_TRAIL_EVERY_TICKS = 2;
/** You must move at least this far per tick (blocks) for a trail; walking is about 0.2. */
const FIRE_TRAIL_MIN_MOVE = 0.08;

// --- Safety ---
/** true = powers also hurt other players. */
const PVP = false;
/** true = tamed pets (dogs, cats, parrots, horses...) are never hurt. */
const SPARE_PETS = true;
/** true = holding a fire power gives fire resistance, so you can't burn yourself. */
const HOLDER_FIRE_RESISTANCE = true;

// ===== helpers =====
const TICKS = 20;
const NS = "elem";
const POWER_COMPONENT = `${NS}:power`;
/** Particles live ~0.47 s and slow down (drag): they travel speed * 0.41 blocks. */
const STREAM_PARTICLE_TRAVEL_TIME = 0.41;
const NOT_TARGETS = { excludeFamilies: ["inanimate", "projectile"], excludeTypes: ["minecraft:item", "minecraft:xp_orb"] };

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
    console.warn(`[Elemental Powers] ${label}: ${String(err)}`);
  }
}

const add = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a: Vector3, s: number): Vector3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: Vector3, b: Vector3) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (a: Vector3) => Math.sqrt(dot(a, a));

const FACE_STEP: Record<Direction, Vector3> = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 },
};

/** A point just in front of the player's right hand, and the look direction. */
function hand(player: Player): { origin: Vector3; dir: Vector3 } {
  const dir = player.getViewDirection();
  const head = player.getHeadLocation();
  // Right of the view, flat (facing south +z, the right hand is west -x).
  const flat = Math.hypot(dir.x, dir.z);
  const right = flat > 0.01 ? { x: -dir.z / flat, y: 0, z: dir.x / flat } : { x: 0, y: 0, z: 0 };
  const origin = add(add(head, scale(dir, 0.7)), add(scale(right, 0.3), { x: 0, y: -0.35, z: 0 }));
  return { origin, dir };
}

/** Where the player's hands hang at their sides (follows where they face, not up/down look). */
function sideHands(player: Player): { right: Vector3; left: Vector3 } {
  const yaw = (player.getRotation().y * Math.PI) / 180;
  const forward = { x: -Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const right = { x: -Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const base = add(player.location, add(scale(forward, 0.15), { x: 0, y: player.isSneaking ? 0.55 : 0.75, z: 0 }));
  return { right: add(base, scale(right, 0.4)), left: add(base, scale(right, -0.4)) };
}

/** Whether a power used by `source` may hurt `target`. */
function canHurt(target: Entity, source: Entity | undefined): boolean {
  if (!target.isValid) return false;
  if (source && target.id === source.id) return false;
  if (target instanceof Player && !PVP) return false;
  if (SPARE_PETS && target.hasComponent("minecraft:is_tamed")) return false;
  return target.hasComponent("minecraft:health");
}

/** Damage and burn, ignoring targets that can't take it. */
function burn(target: Entity, source: Entity | undefined, damage: number, seconds: number): void {
  try {
    target.applyDamage(damage, source ? { cause: EntityDamageCause.fire, damagingEntity: source } : { cause: EntityDamageCause.fire });
    if (target.isValid) target.setOnFire(seconds, true);
  } catch {
    // Target vanished or can't be hurt.
  }
}

function playAt(dimension: Dimension, sound: string, at: Vector3, volume = 1, pitch = 1): void {
  safe(`sound ${sound}`, () => dimension.playSound(sound, at, { volume, pitch }));
}

// ===== ELEMENTS: add a new element here plus one power item with "elem:power": { "element": "<id>" } =====
interface Element {
  /** Name shown on the heat bar, with a § colour code. */
  label: string;
  /** Particles sprayed from the hand every tick (they read variable.stream.speed / direction_*). */
  streamParticle: string;
  /** Extra particles near the end of the stream every few ticks (smoke, steam...). */
  streamExtraParticle?: string;
  streamStartSound: string;
  streamSound: string;
  /** Does the stream's damage/effect to one target. */
  streamHit(target: Entity, player: Player): void;
  /** Small particle puffed at the hands while the power is held (HAND_FLAMES). */
  handParticle?: string;
  /** Particle left on the ground (or in the air) behind a moving holder (FIRE_TRAIL). */
  trailParticle?: string;
  /** Sound of the jet while flying. */
  flySound?: string;
  /** Effect given to whoever holds the power item (refreshed while held). */
  holderEffect?: string;
  /** The special (sneak + use) projectile entity, its trail particle and launch sound. */
  projectile: string;
  projectileTrail: string;
  launchSound: string;
  /** What happens where the projectile lands. `block` is set when it hit a block. */
  impact(dimension: Dimension, at: Vector3, source: Entity | undefined, block?: { block: Block; face: Direction }): void;
}

const ELEMENTS: Record<string, Element> = {
  fire: {
    label: "§6Fire",
    streamParticle: `${NS}:flame_stream`,
    streamExtraParticle: `${NS}:flame_smoke`,
    streamStartSound: "mob.blaze.shoot",
    streamSound: "fire.fire",
    streamHit: (target, player) => burn(target, player, STREAM_DAMAGE, STREAM_BURN_SECONDS),
    handParticle: `${NS}:hand_flame`,
    trailParticle: `${NS}:fire_trail`,
    flySound: "mob.blaze.breathe",
    holderEffect: HOLDER_FIRE_RESISTANCE ? "fire_resistance" : undefined,
    projectile: `${NS}:fireball`,
    projectileTrail: `${NS}:fireball_trail`,
    launchSound: "mob.ghast.fireball",
    impact(dimension, at, source, block) {
      safe("fire burst particles", () => {
        dimension.spawnParticle(`${NS}:fire_burst`, at);
        dimension.spawnParticle("minecraft:large_explosion", at);
        for (let i = 0; i < FIREBALL_BLAST_PUFFS; i++) {
          const angle = (i / FIREBALL_BLAST_PUFFS) * Math.PI * 2;
          const ring = FIREBALL_RADIUS * 0.5;
          const puff = { x: at.x + Math.cos(angle) * ring, y: at.y + 0.5, z: at.z + Math.sin(angle) * ring };
          dimension.spawnParticle("minecraft:large_explosion", puff);
          dimension.spawnParticle(`${NS}:fire_burst`, puff);
        }
      });
      playAt(dimension, "random.explode", at, 1.0, 1.0);
      if (BREAK_BLOCKS) {
        safe("explosion", () => dimension.createExplosion(at, FIREBALL_RADIUS * 0.6, { breaksBlocks: true, causesFire: SET_BLOCKS_ON_FIRE, source }));
      }
      safe("fireball blast", () => {
        for (const target of dimension.getEntities({ location: at, maxDistance: FIREBALL_RADIUS, ...NOT_TARGETS })) {
          if (canHurt(target, source)) burn(target, source, FIREBALL_DAMAGE, FIREBALL_BURN_SECONDS);
        }
      });
      if (SET_BLOCKS_ON_FIRE && block) {
        safe("set block on fire", () => {
          const spot = block.block.offset(FACE_STEP[block.face]);
          if (spot?.isAir) spot.setType("minecraft:fire");
        });
      }
    },
  },
};

/** The element of a power item, or undefined for any other item. */
function elementOfItem(item: ItemStack | undefined): string | undefined {
  if (!item || !item.typeId.startsWith(`${NS}:`)) return undefined;
  const id = item.typeId.slice(NS.length + 1).replace(/_power$/, "");
  return ELEMENTS[id] ? id : undefined;
}

function heldElement(player: Player): string | undefined {
  return elementOfItem(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand));
}

// ===== flame stream =====
interface Stream {
  player: Player;
  element: string;
  /** "hold": until the button is released. "tap": backup burst until endTick. */
  mode: "hold" | "tap";
  endTick: number;
  startTick: number;
}
const streams = new Map<string, Stream>();
/** Ticks of streaming so far (cools down when not streaming). */
const heat = new Map<string, number>();
const cooledAtTick = new Map<string, number>();
/** Last tick each player started holding the use button on a power item. */
const lastStartUse = new Map<string, number>();

function startStream(player: Player, element: string, mode: "hold" | "tap"): void {
  const now = system.currentTick;
  streams.set(player.id, { player, element, mode, startTick: now, endTick: mode === "tap" ? now + Math.round(STREAM_TAP_SECONDS * TICKS) : Infinity });
  if ((cooledAtTick.get(player.id) ?? 0) <= now) playAt(player.dimension, ELEMENTS[element]!.streamStartSound, player.location, 0.8, 1.2);
}

function stopStream(player: Player): void {
  streams.delete(player.id);
}

function heatBar(player: Player, element: Element, value: number, max: number): void {
  if (!SHOW_HEAT_BAR) return;
  const size = 10;
  const filled = Math.min(size, Math.round((value / max) * size));
  const colour = filled >= 8 ? "§c" : filled >= 5 ? "§e" : "§a";
  player.onScreenDisplay.setActionBar(`${element.label} §f[${colour}${"|".repeat(filled)}§8${"|".repeat(size - filled)}§f]`);
}

function streamTick(s: Stream, now: number): boolean {
  const { player } = s;
  if (!player.isValid) return false;
  if (heldElement(player) !== s.element) return false; // switched item
  if (s.mode === "tap" && now >= s.endTick) return false;
  const element = ELEMENTS[s.element]!;
  const maxTicks = STREAM_MAX_SECONDS * TICKS;

  // Overheated: wait, keep the button "held" so it resumes by itself.
  const cooled = cooledAtTick.get(player.id) ?? 0;
  if (now < cooled) {
    if (SHOW_HEAT_BAR && now % 4 === 0) player.onScreenDisplay.setActionBar(`${element.label} §coverheated! cooling down...`);
    return true;
  }

  const { origin, dir } = hand(player);
  const dim = player.dimension;
  // Walls and water stop the flames.
  let range = STREAM_RANGE;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: STREAM_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) range = Math.max(0.5, length(sub(add(wall.block.location, wall.faceLocation), origin)));

  const vars = new MolangVariableMap();
  vars.setSpeedAndDirection("variable.stream", range / STREAM_PARTICLE_TRAVEL_TIME, dir);
  dim.spawnParticle(element.streamParticle, origin, vars);
  if (element.streamExtraParticle && now % 3 === 0) dim.spawnParticle(element.streamExtraParticle, add(origin, scale(dir, range * 0.8)), vars);
  if ((now - s.startTick) % STREAM_SOUND_EVERY_TICKS === 0) playAt(dim, element.streamSound, origin, 0.7, 1.4);

  if ((now - s.startTick) % STREAM_HIT_EVERY_TICKS === 0) {
    const middle = add(origin, scale(dir, range / 2));
    for (const target of dim.getEntities({ location: middle, maxDistance: range / 2 + STREAM_START_RADIUS + range * STREAM_SPREAD + 1, ...NOT_TARGETS })) {
      if (!canHurt(target, player)) continue;
      let aim = target.location;
      try {
        const head = target.getHeadLocation();
        aim = { x: aim.x, y: (aim.y + head.y) / 2, z: aim.z };
      } catch {
        // No head: use the feet.
      }
      const rel = sub(aim, origin);
      const along = dot(rel, dir);
      if (along < 0 || along > range + 0.5) continue;
      const sideways = length(sub(rel, scale(dir, along)));
      if (sideways <= STREAM_START_RADIUS + along * STREAM_SPREAD + 0.4) element.streamHit(target, player);
    }
  }

  // Heat
  if (maxTicks > 0) {
    const h = (heat.get(player.id) ?? 0) + 1;
    if (h >= maxTicks) {
      heat.delete(player.id);
      cooledAtTick.set(player.id, now + STREAM_COOLDOWN_SECONDS * TICKS);
      playAt(dim, "random.fizz", player.location, 0.8, 1);
    } else {
      heat.set(player.id, h);
      if (now % 4 === 0) heatBar(player, element, h, maxTicks);
    }
  }
  return true;
}

// ===== special: fireball =====
interface Shot {
  id: string;
  entity: Entity;
  element: string;
  source: Player;
  dimension: Dimension;
  /** Where it was last tick, in case it is gone before the hit event can be read. */
  lastLocation: Vector3;
  launchTick: number;
  done: boolean;
}
const shots = new Map<string, Shot>();
const specialReadyAt = new Map<string, number>();

function launchSpecial(player: Player, elementId: string): void {
  const now = system.currentTick;
  const readyAt = specialReadyAt.get(player.id) ?? 0;
  if (now < readyAt) {
    // Also swallows the second trigger of one press (onUse + itemStartUse).
    if (SHOW_HEAT_BAR && readyAt - now < FIREBALL_COOLDOWN_SECONDS * TICKS - 2) player.onScreenDisplay.setActionBar("§7recharging...");
    return;
  }
  specialReadyAt.set(player.id, now + Math.round(FIREBALL_COOLDOWN_SECONDS * TICKS));
  const element = ELEMENTS[elementId]!;
  const { origin, dir } = hand(player);
  const at = add(origin, scale(dir, 0.4));
  const ball = player.dimension.spawnEntity(element.projectile, at);
  const projectile = ball.getComponent("minecraft:projectile");
  if (!projectile) {
    ball.remove();
    return;
  }
  projectile.owner = player;
  projectile.shoot(scale(dir, FIREBALL_SPEED));
  shots.set(ball.id, { id: ball.id, entity: ball, element: elementId, source: player, dimension: player.dimension, lastLocation: at, launchTick: now, done: false });
  playAt(player.dimension, element.launchSound, origin, 1, 1);
}

function explode(shot: Shot, dimension: Dimension, at: Vector3, block?: { block: Block; face: Direction }): void {
  if (shot.done) return;
  shot.done = true;
  shots.delete(shot.id);
  ELEMENTS[shot.element]!.impact(dimension, at, shot.source.isValid ? shot.source : undefined, block);
  if (shot.entity.isValid) shot.entity.remove();
}

function shotOf(projectile: Entity): Shot | undefined {
  try {
    return shots.get(projectile.id);
  } catch {
    return undefined;
  }
}

function shotsTick(now: number): void {
  for (const shot of [...shots.values()]) {
    const ball = shot.entity;
    if (!ball.isValid) {
      // Removed by its own on_hit before the hit event was handled: blast where it was.
      explode(shot, shot.dimension, shot.lastLocation);
      continue;
    }
    if (now - shot.launchTick >= FIREBALL_MAX_SECONDS * TICKS) {
      playAt(ball.dimension, "random.fizz", ball.location, 0.6, 1.2);
      shot.done = true;
      shots.delete(shot.id);
      ball.remove();
      continue;
    }
    shot.lastLocation = ball.location;
    safe("fireball trail", () => ball.dimension.spawnParticle(ELEMENTS[shot.element]!.projectileTrail, ball.location));
    // Backup: a fireball that stopped moving has hit something the hit events missed.
    if (now - shot.launchTick > 3 && length(ball.getVelocity()) < 0.05) explode(shot, ball.dimension, ball.location);
  }
}

/** Removes power projectiles left flying from before a /reload or world restart. */
function removeStrayShots(): void {
  const types = new Set(Object.values(ELEMENTS).map((e) => e.projectile));
  for (const id of ["overworld", "nether", "the_end"]) {
    const dim = world.getDimension(id);
    for (const type of types) {
      for (const ball of dim.getEntities({ type })) if (!shots.has(ball.id)) ball.remove();
    }
  }
}

// ===== wiring =====
system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  // Tap (any device). Sneaking = special; otherwise a backup burst if holding didn't start a stream.
  itemComponentRegistry.registerCustomComponent(POWER_COMPONENT, {
    onUse: ({ source }, { params }) => {
      const elementId = (params as { element?: string } | undefined)?.element ?? "";
      if (!ELEMENTS[elementId]) return;
      if (source.isSneaking) {
        safe("special", () => launchSpecial(source, elementId));
        return;
      }
      const usedAt = system.currentTick;
      system.runTimeout(() => {
        safe("tap stream", () => {
          if (!source.isValid || streams.has(source.id)) return;
          if ((lastStartUse.get(source.id) ?? -1) >= usedAt) return; // holding works; the release already ended it
          startStream(source, elementId, "tap");
        });
      }, 3);
    },
  });
});

world.afterEvents.itemStartUse.subscribe(({ itemStack, source }) => {
  const elementId = elementOfItem(itemStack);
  if (!elementId) return;
  lastStartUse.set(source.id, system.currentTick);
  if (source.isSneaking) safe("special", () => launchSpecial(source, elementId));
  else safe("start stream", () => startStream(source, elementId, "hold"));
});

function endHold({ source }: { source: Player }): void {
  if (streams.get(source.id)?.mode === "hold") stopStream(source);
}
world.afterEvents.itemStopUse.subscribe(endHold);
world.afterEvents.itemReleaseUse.subscribe(endHold);
world.afterEvents.itemCompleteUse.subscribe(endHold);

world.afterEvents.projectileHitEntity.subscribe((event) => {
  const shot = shotOf(event.projectile);
  if (shot) safe("fireball hit entity", () => explode(shot, event.dimension, event.location));
});

world.afterEvents.projectileHitBlock.subscribe((event) => {
  const shot = shotOf(event.projectile);
  if (!shot) return;
  safe("fireball hit block", () => {
    const hit = event.getBlockHit();
    explode(shot, event.dimension, event.location, { block: hit.block, face: hit.face });
  });
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  streams.delete(playerId);
  heat.delete(playerId);
  cooledAtTick.delete(playerId);
  specialReadyAt.delete(playerId);
  lastStartUse.delete(playerId);
  lastPos.delete(playerId);
  airborne.delete(playerId);
});

// Every tick: streams, cooling, flying fireballs.
system.runInterval(() => {
  const now = system.currentTick;
  for (const [id, s] of [...streams]) {
    let keep = false;
    safe("stream tick", () => {
      keep = streamTick(s, now);
    });
    if (!keep) streams.delete(id);
  }
  for (const [id, h] of [...heat]) {
    if (streams.has(id) && now >= (cooledAtTick.get(id) ?? 0)) continue;
    if (h <= 2) heat.delete(id);
    else heat.set(id, h - 2); // cools twice as fast as it heats
  }
  safe("fireballs", () => shotsTick(now));
  if (HAND_FLAMES && now % HAND_FLAME_EVERY_TICKS === 0) safe("hand flames", handFlamesTick);
  for (const player of world.getAllPlayers()) safe("flying and trail", () => moveTick(player, now));
}, 1);

// ===== flying and fire trail =====
/** Where each player was last tick, to see how fast they move (player velocity isn't reliable). */
const lastPos = new Map<string, Vector3>();
/** Players who flew and haven't landed yet (they drift down safely). */
const airborne = new Set<string>();

function moveTick(player: Player, now: number): void {
  const elementId = heldElement(player);
  const here = player.location;
  const before = lastPos.get(player.id);
  lastPos.set(player.id, here);

  const grounded = player.isOnGround || player.isInWater || player.isFlying || player.isGliding;
  if (grounded) airborne.delete(player.id);
  // Safe landing even if they switched away from the power mid-air.
  if (FLY_SAFE_LANDING && airborne.has(player.id) && !(elementId && player.isJumping) && now % 10 === 0) {
    player.addEffect("slow_falling", 20, { showParticles: false });
  }
  if (!elementId) return;
  const element = ELEMENTS[elementId]!;

  // Flying: hold jump while in the air.
  let thrusting = false;
  if (FLYING && !grounded && player.isJumping) {
    thrusting = true;
    airborne.add(player.id);
    const dir = player.getViewDirection();
    const flat = Math.hypot(dir.x, dir.z);
    const forward = player.inputInfo.getMovementVector().y > 0.1;
    if (forward && flat > 0.01) {
      const up = Math.max(-FLY_MAX_DOWN, Math.min(FLY_MAX_UP, dir.y * FLY_SPEED + FLY_FORWARD_LIFT));
      player.applyKnockback({ x: dir.x * FLY_SPEED, z: dir.z * FLY_SPEED }, up);
    } else {
      player.applyKnockback({ x: 0, z: 0 }, FLY_LIFT);
    }
    // Jet of flames out of the feet, pointing down.
    const vars = new MolangVariableMap();
    vars.setSpeedAndDirection("variable.stream", 3, { x: 0, y: -1, z: 0 });
    player.dimension.spawnParticle(element.streamParticle, add(here, { x: 0, y: 0.1, z: 0 }), vars);
    if (element.flySound && now % FLY_SOUND_EVERY_TICKS === 0) playAt(player.dimension, element.flySound, here, 0.5, 1.3);
  }

  // Trail of flames behind you while moving.
  if (FIRE_TRAIL && element.trailParticle && before && now % FIRE_TRAIL_EVERY_TICKS === 0) {
    const moved = length(sub(here, before));
    if (thrusting || moved >= FIRE_TRAIL_MIN_MOVE) player.dimension.spawnParticle(element.trailParticle, add(here, { x: 0, y: 0.05, z: 0 }));
  }
}

function handFlamesTick(): void {
  for (const player of world.getAllPlayers()) {
    const elementId = heldElement(player);
    const particle = elementId ? ELEMENTS[elementId]!.handParticle : undefined;
    if (!particle) continue;
    const { right, left } = sideHands(player);
    player.dimension.spawnParticle(particle, right);
    if (HAND_FLAMES_BOTH_HANDS) player.dimension.spawnParticle(particle, left);
  }
}

// Every half second: holder effects. Every 5 seconds: stray fireballs.
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    safe("holder effect", () => {
      const elementId = heldElement(player);
      const effect = elementId ? ELEMENTS[elementId]!.holderEffect : undefined;
      if (effect) player.addEffect(effect, 40, { showParticles: false });
    });
  }
  if (system.currentTick % (5 * TICKS) < 10) safe("stray fireballs", removeStrayShots);
}, 10);
