import { EntityDamageCause, EquipmentSlot, Player, system, world, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { blockEffects, groundUnder, LOOSE_PLANTS, WARP_PAD } from "../core/blocks.js";
import { add, canHurt, hurt, length, NOT_TARGETS, NS, playAt, safe, scale, sub, TICKS } from "../core/helpers.js";
import { elementOfItemId } from "../core/items.js";
import type { Element } from "../core/types.js";

// ===== VOID TUNABLES =====
// --- Rift beam (hold use): small damage, and now and then the mob hit blinks away to a random safe spot nearby. ---
/** Damage per hit (every half second; 3 since 2026-12-23, was 1). */
const VOID_STREAM_DAMAGE = 3;
/** Chance per hit (every STREAM_HIT_EVERY_TICKS in main.ts) that the mob blinks away. */
const VOID_STREAM_BLINK_CHANCE = 0.25;
/** A blinked mob lands within this many blocks (sideways) of where it was, and up to VOID_MOB_BLINK_UP_DOWN up or down. */
const VOID_MOB_BLINK_RADIUS = 4;
const VOID_MOB_BLINK_UP_DOWN = 2;
/** Random spots tried before giving up (then the mob just stays). */
const VOID_MOB_BLINK_TRIES = 12;
// --- Blink / swap (sneak + use): no projectile. ---
/** Looking at a mob this close: swap places with it. */
const VOID_SWAP_RANGE = 16;
/** Otherwise: teleport up to this far where you look (stops before walls and water). */
const VOID_BLINK_RANGE = 16;
/** Stop this far before what the look hits, then search back toward you for a safe spot, every VOID_BLINK_SEARCH_STEP blocks. */
const VOID_BLINK_WALL_GAP = 0.5;
const VOID_BLINK_SEARCH_STEP = 0.5;
/** Closer than this, a blink isn't worth it (fizzles). */
const VOID_BLINK_MIN_DISTANCE = 1.5;
const VOID_COOLDOWN_SECONDS = 2;
// --- Holder: no fall damage. ---
/** true = no fall damage while holding Void Power (blinks may end in mid-air). */
const VOID_NO_FALL_DAMAGE = true;
/** Fall damage also stays off this long after a blink or swap, even if you switch item while falling. */
const VOID_SAFE_FALL_SECONDS = 6;
// --- Warp pads (rule "blockeffects", always on): each blink leaves a linked pad where you left and where you arrived. ---
/** How long a pad stays (both of a pair fade together); linked pads teleport players and pets standing on them. */
const VOID_PAD_SECONDS = 20;
/** After a pad teleport (or a blink onto a pad), pads ignore that player or pet this long. They also must step off first. */
const VOID_PAD_ARRIVAL_COOLDOWN_SECONDS = 1.5;
/** Most pad pairs per player; the oldest pair goes early when a new one is made. */
const VOID_PAD_PAIRS_PER_PLAYER = 3;
/** Chance per pad tick (every 4 ticks) that a linked pad sends up a little sparkle. */
const VOID_PAD_MOTE_CHANCE = 0.35;
// --- Rift Katana (elem:void_katana): every hit throws void sparks; now and then a hit warps the mob away from you. ---
/** Seconds between two katana warps, per player (hits in between only spark). */
const VOID_KATANA_WARP_COOLDOWN_SECONDS = 4;
/** How far (blocks, sideways) the mob is warped straight away from the player; shorter if a wall is in the way. */
const VOID_KATANA_WARP_DISTANCE = 4;
/** Closer than this, the warp isn't worth it (the mob stays and the cooldown isn't used). */
const VOID_KATANA_WARP_MIN_DISTANCE = 1.5;
/** Search step back toward the mob for a safe spot, and how far up or down the landing spot may be. */
const VOID_KATANA_WARP_SEARCH_STEP = 0.5;
const VOID_KATANA_WARP_UP_DOWN = 2;

/** Ender perk (2026-12-23): endermen within this many blocks of a player holding Void Power or the Rift Katana stay
 *  calm (an angry one is calmed within VOID_ENDER_CALM_EVERY_TICKS), so looking at them or even hitting them is safe. */
const VOID_ENDER_CALM = true;
const VOID_ENDER_CALM_RADIUS = 32;
const VOID_ENDER_CALM_EVERY_TICKS = 5;
/** An angry enderman walks at 0.45, a calm one at 0.3 (vanilla enderman.json): above this it is angry. */
const ENDERMAN_ANGRY_SPEED = 0.38;

/** Never blinked or swapped: bosses. */
const NO_TELEPORT = new Set(["minecraft:ender_dragon", "minecraft:wither"]);
/** Named tick (scheduled on each pad block) that fades it away. */
const PAD_FADE_TICK = `${NS}:warp_fade`;
/** Thin things you can stand in (feet or head): besides air and loose plants. */
const PASSABLE = new Set([`${NS}:slime_puddle`, `${NS}:light_spot`, `${NS}:magma_pool`, WARP_PAD, `${NS}:wave_water`, `${NS}:ice_spike`]);
/** Never stand a blinked mob on these. */
const BAD_FLOOR_PARTS = ["lava", "magma", "fire", "cactus", "campfire", "sweet_berry", "powder_snow", "pointed_dripstone", "water"];

// ===== small helpers =====
const blockKey = (dim: Dimension, p: Vector3) => `${dim.id}|${Math.floor(p.x)},${Math.floor(p.y)},${Math.floor(p.z)}`;

/** A block at a spot, or undefined when unloaded / outside the world. */
function blockAt(dim: Dimension, p: Vector3): Block | undefined {
  try {
    return dim.getBlock({ x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) });
  } catch {
    return undefined;
  }
}

/** Air, a loose plant or a thin elem: layer: a body can be in it. Never liquids (so never lava). */
function passable(block: Block | undefined): boolean {
  if (!block) return false;
  return block.isAir || LOOSE_PLANTS.has(block.typeId) || PASSABLE.has(block.typeId);
}

/** Feet block and the one above are passable, inside the world's height. */
function bodyFits(dim: Dimension, feet: Vector3): boolean {
  const range = dim.heightRange;
  if (feet.y < range.min || feet.y + 2 > range.max) return false;
  return passable(blockAt(dim, feet)) && passable(blockAt(dim, add(feet, { x: 0, y: 1, z: 0 })));
}

/** Something solid-looking to stand on (not air, liquid, a thin layer or a hurting block). */
function solidFloor(block: Block | undefined): boolean {
  if (!block || block.isAir || block.isLiquid || passable(block)) return false;
  const id = block.typeId.replace("minecraft:", "");
  return !BAD_FLOOR_PARTS.some((part) => id.includes(part));
}

/** Warp swirl and sound at a spot (feet height). */
function warpFx(dim: Dimension, feet: Vector3, pitch = 1): void {
  safe("void warp particles", () => dim.spawnParticle(`${NS}:void_warp`, feet));
  playAt(dim, "mob.endermen.portal", feet, 0.8, pitch);
}

function teleportTo(entity: Entity, feet: Vector3): boolean {
  try {
    if (!entity.isValid) return false;
    entity.teleport(feet, { dimension: entity.dimension, rotation: entity.getRotation() });
    return true;
  } catch {
    return false;
  }
}

// ===== no fall damage =====
// Holding Void: `noFallDamage` below (shared code in core/fall.ts, subscribed by main.ts). Here only the extra rule:
// no fall damage for a while after a blink, swap or pad trip, even holding something else.
/** Tick of the last blink / swap per player (fall damage stays off a while after). */
const lastBlinkTick = new Map<string, number>();

function blinkedRecently(player: Player): boolean {
  return system.currentTick - (lastBlinkTick.get(player.id) ?? -100000) <= VOID_SAFE_FALL_SECONDS * TICKS;
}

// ===== rift beam blink (mobs) =====
/** A random safe spot near the mob: body fits, solid floor. */
function randomSpotNear(dim: Dimension, from: Vector3): Vector3 | undefined {
  for (let i = 0; i < VOID_MOB_BLINK_TRIES; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.5 + Math.random() * (VOID_MOB_BLINK_RADIUS - 1.5);
    const x = Math.floor(from.x + Math.cos(angle) * r);
    const z = Math.floor(from.z + Math.sin(angle) * r);
    const y0 = Math.floor(from.y);
    for (let dy = VOID_MOB_BLINK_UP_DOWN; dy >= -VOID_MOB_BLINK_UP_DOWN; dy--) {
      const feet = { x, y: y0 + dy, z };
      if (bodyFits(dim, feet) && solidFloor(blockAt(dim, { x, y: feet.y - 1, z }))) return { x: x + 0.5, y: feet.y, z: z + 0.5 };
    }
  }
  return undefined;
}

function blinkMob(target: Entity): void {
  if (!target.isValid || NO_TELEPORT.has(target.typeId)) return;
  const dim = target.dimension;
  const from = target.location;
  const to = randomSpotNear(dim, from);
  if (!to) return;
  warpFx(dim, from, 1.4);
  if (teleportTo(target, to)) warpFx(dim, to, 1.6);
}

// ===== Rift Katana hit =====
/** Tick of the last katana warp per player. */
const lastKatanaWarpTick = new Map<string, number>();

/** A safe spot (body fits, solid floor) up to VOID_KATANA_WARP_DISTANCE straight away from the player, not through walls. */
function spotAwayFrom(dim: Dimension, from: Vector3, player: Player): Vector3 | undefined {
  const away = sub(from, player.location);
  const flat = Math.hypot(away.x, away.z);
  if (flat < 0.01) return undefined;
  const dir = { x: away.x / flat, y: 0, z: away.z / flat };
  // Stop before a wall at the mob's middle height.
  const eye = add(from, { x: 0, y: 0.5, z: 0 });
  const wall = dim.getBlockFromRay(eye, dir, { maxDistance: VOID_KATANA_WARP_DISTANCE, includeLiquidBlocks: true, includePassableBlocks: false });
  let far = wall ? length(sub(add(wall.block.location, wall.faceLocation), eye)) - VOID_BLINK_WALL_GAP : VOID_KATANA_WARP_DISTANCE;
  far = Math.min(far, VOID_KATANA_WARP_DISTANCE);
  for (let d = far; d >= VOID_KATANA_WARP_MIN_DISTANCE; d -= VOID_KATANA_WARP_SEARCH_STEP) {
    const x = Math.floor(from.x + dir.x * d);
    const z = Math.floor(from.z + dir.z * d);
    const y0 = Math.floor(from.y);
    // Same height first, then a little up or down (steps, slopes).
    for (const dy of [0, 1, -1, 2, -2].filter((v) => Math.abs(v) <= VOID_KATANA_WARP_UP_DOWN)) {
      const feet = { x, y: y0 + dy, z };
      if (bodyFits(dim, feet) && solidFloor(blockAt(dim, { x, y: feet.y - 1, z }))) return { x: x + 0.5, y: feet.y, z: z + 0.5 };
    }
  }
  return undefined;
}

/** A melee hit with the Rift Katana (main.ts already checked canHurt): sparks, and on cooldown a warp away from the player. */
function katanaHit(target: Entity, player: Player): void {
  if (!target.isValid) return;
  const dim = target.dimension;
  safe("rift katana sparks", () => {
    const at = add(target.location, { x: 0, y: 0.9, z: 0 });
    dim.spawnParticle(`${NS}:void_specks`, at);
    dim.spawnParticle(`${NS}:hand_void`, at);
  });
  // Never players or pets (canHurt lets them through with pvp on / sparepets off), never bosses.
  if (target instanceof Player || target.hasComponent("minecraft:is_tamed") || NO_TELEPORT.has(target.typeId)) return;
  const now = system.currentTick;
  if (now - (lastKatanaWarpTick.get(player.id) ?? -100000) < VOID_KATANA_WARP_COOLDOWN_SECONDS * TICKS) return;
  const from = target.location;
  const to = spotAwayFrom(dim, from, player);
  if (!to) return;
  warpFx(dim, from, 1.4);
  if (!teleportTo(target, to)) return;
  lastKatanaWarpTick.set(player.id, now);
  warpFx(dim, to, 1.6);
}

// ===== warp pads =====
/** Linked pads, both ways: key -> partner key. Empty after /reload (old pads do nothing and fade). */
const links = new Map<string, string>();
/** Pad pairs per player, oldest first. */
const pairsByOwner = new Map<string, [string, string][]>();
/** Players and pets that arrived on a pad (key) and haven't stepped off yet. */
const restingOn = new Map<string, string>();
/** Tick before which pads ignore an entity. */
const padReadyAt = new Map<string, number>();

function padBlock(key: string): Block | undefined {
  const [dimId, pos] = key.split("|");
  const [x, y, z] = (pos ?? "").split(",").map(Number);
  try {
    return world.getDimension(dimId!).getBlock({ x: x!, y: y!, z: z! });
  } catch {
    return undefined;
  }
}

/** Forget a pad's link (its partner becomes a plain pad that just fades). */
function unlink(key: string): void {
  const partner = links.get(key);
  links.delete(key);
  if (partner && links.get(partner) === key) links.delete(partner);
}

function scheduleFade(pad: Block): void {
  pad.removeScheduledNamedTicks(PAD_FADE_TICK);
  pad.scheduleNamedTick(PAD_FADE_TICK, Math.max(1, Math.round(VOID_PAD_SECONDS * TICKS)));
}

function fadePad(pad: Block): void {
  unlink(blockKey(pad.dimension, pad.location));
  if (pad.typeId !== WARP_PAD) return;
  const at = pad.bottomCenter();
  pad.setType("minecraft:air");
  safe("warp pad fade particles", () => pad.dimension.spawnParticle(`${NS}:void_fizzle`, at));
  playAt(pad.dimension, "block.end_portal_frame.fill", at, 0.4, 0.6);
}

/** True if a pad can go in this spot: an existing pad, or air / a short plant on ground. */
function padFits(spot: Block | undefined): spot is Block {
  return !!spot && (spot.typeId === WARP_PAD || !!groundUnder(spot));
}

function placePad(spot: Block): string {
  const key = blockKey(spot.dimension, spot.location);
  if (spot.typeId === WARP_PAD) unlink(key);
  else spot.setType(WARP_PAD);
  scheduleFade(spot);
  return key;
}

/** Each blink: a pad where you left and one where you arrived, linked. Both ends need ground, else no pads. */
function placePads(player: Player, dim: Dimension, from: Vector3, to: Vector3): void {
  const a = blockAt(dim, from);
  const b = blockAt(dim, to);
  if (!padFits(a) || !padFits(b)) return;
  const keyA = placePad(a);
  const keyB = placePad(b);
  if (keyA === keyB) return;
  links.set(keyA, keyB);
  links.set(keyB, keyA);
  // You stand on the arrival pad: step off first before it takes you back.
  restingOn.set(player.id, keyB);
  padReadyAt.set(player.id, system.currentTick + Math.round(VOID_PAD_ARRIVAL_COOLDOWN_SECONDS * TICKS));
  // At most VOID_PAD_PAIRS_PER_PLAYER pairs: the oldest goes now.
  const pairs = (pairsByOwner.get(player.id) ?? []).filter(([p, q]) => links.get(p) === q);
  pairs.push([keyA, keyB]);
  while (pairs.length > VOID_PAD_PAIRS_PER_PLAYER) {
    const [p, q] = pairs.shift()!;
    for (const k of [p, q]) {
      const pad = padBlock(k);
      if (pad && k !== keyA && k !== keyB) fadePad(pad);
      else unlink(k);
    }
  }
  pairsByOwner.set(player.id, pairs);
}

/** Players and tamed pets (not riding, not ridden) whose feet are in this pad block. */
function travellersOn(pad: Block): Entity[] {
  const out: Entity[] = [];
  for (const e of pad.dimension.getEntities({ location: pad.center(), maxDistance: 1.5, ...NOT_TARGETS })) {
    if (!e.isValid) continue;
    const p = e.location;
    if (Math.floor(p.x) !== pad.x || Math.floor(p.z) !== pad.z || p.y < pad.y - 0.1 || p.y > pad.y + 0.6) continue;
    if (!(e instanceof Player) && !e.hasComponent("minecraft:is_tamed")) continue;
    if (e.hasComponent("minecraft:riding")) continue;
    if ((e.getComponent("minecraft:rideable")?.getRiders().length ?? 0) > 0) continue;
    out.push(e);
  }
  return out;
}

/** Every 4 ticks per pad (minecraft:tick in the block file). */
function padTick(pad: Block): void {
  // Placed by /setblock, or its fade tick got lost: fade later anyway.
  if (pad.getScheduledNamedTickCount() === 0) scheduleFade(pad);
  const dim = pad.dimension;
  const below = pad.below();
  if (!below || below.isAir || below.isLiquid) {
    fadePad(pad);
    return;
  }
  const key = blockKey(dim, pad.location);
  const travellers = travellersOn(pad);
  // Whoever rested here and is gone now has stepped off.
  const here = new Set(travellers.map((e) => e.id));
  for (const [id, k] of restingOn) if (k === key && !here.has(id)) restingOn.delete(id);
  const partnerKey = links.get(key);
  if (!partnerKey) return;
  if (Math.random() < VOID_PAD_MOTE_CHANCE) safe("warp pad mote", () => dim.spawnParticle(`${NS}:warp_pad_mote`, pad.bottomCenter()));
  const now = system.currentTick;
  const ready = travellers.filter((e) => restingOn.get(e.id) !== key && now >= (padReadyAt.get(e.id) ?? 0));
  if (ready.length === 0) return;
  const partner = padBlock(partnerKey);
  if (!partner || partner.typeId !== WARP_PAD) {
    unlink(key); // partner broken or gone
    return;
  }
  const to = partner.bottomCenter();
  warpFx(dim, pad.bottomCenter(), 1.2);
  for (const e of ready) {
    if (!teleportTo(e, to)) continue;
    restingOn.set(e.id, partnerKey);
    padReadyAt.set(e.id, now + Math.round(VOID_PAD_ARRIVAL_COOLDOWN_SECONDS * TICKS));
    if (e instanceof Player) lastBlinkTick.set(e.id, now);
  }
  warpFx(partner.dimension, to, 1.5);
}

// ===== blink and swap (the special, no projectile) =====
/** The first mob on the line of sight that the power may hurt, before any wall. */
function swapTarget(player: Player): Entity | undefined {
  const dim = player.dimension;
  const head = player.getHeadLocation();
  const dir = player.getViewDirection();
  const wall = dim.getBlockFromRay(head, dir, { maxDistance: VOID_SWAP_RANGE, includeLiquidBlocks: false, includePassableBlocks: false });
  const wallDistance = wall ? length(sub(add(wall.block.location, wall.faceLocation), head)) : VOID_SWAP_RANGE;
  const hits = dim.getEntitiesFromRay(head, dir, { maxDistance: VOID_SWAP_RANGE, ...NOT_TARGETS }).sort((a, b) => a.distance - b.distance);
  for (const hit of hits) {
    if (hit.distance > wallDistance) break;
    const e = hit.entity;
    if (e.id === player.id || NO_TELEPORT.has(e.typeId) || !canHurt(e, player)) continue;
    return e;
  }
  return undefined;
}

function swap(player: Player, mob: Entity): void {
  const dim = player.dimension;
  const playerFeet = player.location;
  const mobFeet = mob.location;
  if (!teleportTo(mob, playerFeet)) return;
  teleportTo(player, mobFeet);
  lastBlinkTick.set(player.id, system.currentTick);
  warpFx(dim, playerFeet, 1);
  warpFx(dim, mobFeet, 1.3);
  playAt(dim, "mob.shulker.teleport", mobFeet, 1, 1);
}

/** Where a blink lands: feet position, or undefined if there is no safe spot on the line of sight. */
function blinkSpot(player: Player): Vector3 | undefined {
  const dim = player.dimension;
  const head = player.getHeadLocation();
  const dir = player.getViewDirection();
  const hit = dim.getBlockFromRay(head, dir, { maxDistance: VOID_BLINK_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  let far = hit ? length(sub(add(hit.block.location, hit.faceLocation), head)) - VOID_BLINK_WALL_GAP : VOID_BLINK_RANGE;
  far = Math.min(far, VOID_BLINK_RANGE);
  for (let d = far; d >= VOID_BLINK_MIN_DISTANCE; d -= VOID_BLINK_SEARCH_STEP) {
    const p = add(head, scale(dir, d));
    // Prefer the point at head height (feet one block lower), else feet at the point (looking down at the ground).
    for (const feetY of [Math.floor(p.y - 1), Math.floor(p.y)]) {
      const feet = { x: Math.floor(p.x), y: feetY, z: Math.floor(p.z) };
      if (bodyFits(dim, feet)) return { x: feet.x + 0.5, y: feet.y, z: feet.z + 0.5 };
    }
  }
  return undefined;
}

function blink(player: Player): void {
  const dim = player.dimension;
  const from = player.location;
  const to = blinkSpot(player);
  if (!to) {
    safe("void fizzle particles", () => dim.spawnParticle(`${NS}:void_fizzle`, add(player.getHeadLocation(), scale(player.getViewDirection(), 1))));
    playAt(dim, "random.fizz", from, 0.5, 1.6);
    return;
  }
  warpFx(dim, from, 1);
  if (!teleportTo(player, to)) return;
  lastBlinkTick.set(player.id, system.currentTick);
  warpFx(dim, to, 1.3);
  playAt(dim, "mob.shulker.teleport", to, 1, 1);
  blockEffects("void warp pads", () => placePads(player, dim, from, to));
}

function cast(player: Player): void {
  const mob = swapTarget(player);
  if (mob) swap(player, mob);
  else blink(player);
}

// ===== Ender perk: endermen leave Void holders alone =====
/** Calms every angry enderman near a player holding Void (vanilla event minecraft:on_calm: back to the calm group,
 *  no melee attack). The angry state isn't readable, so its walk speed tells (angry 0.45, calm 0.3). */
function calmEndermen(player: Player): void {
  const held = player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId;
  if (elementOfItemId(held) !== "void") return;
  for (const enderman of player.dimension.getEntities({ type: "minecraft:enderman", location: player.location, maxDistance: VOID_ENDER_CALM_RADIUS })) {
    const speed = enderman.getComponent("minecraft:movement")?.currentValue ?? 0;
    if (speed > ENDERMAN_ANGRY_SPEED) enderman.triggerEvent("minecraft:on_calm");
  }
}

if (VOID_ENDER_CALM)
  system.runInterval(() => {
    for (const player of world.getAllPlayers()) safe("ender calm", () => calmEndermen(player));
  }, VOID_ENDER_CALM_EVERY_TICKS);

// ===== the element =====
export const voidElement: Element = {
  label: "§3Void",
  streamParticle: `${NS}:void_stream`,
  streamExtraParticle: `${NS}:void_specks`,
  streamStartSound: "entity.ender_eye.launch",
  streamSound: "block.end_portal_frame.fill",
  streamHit(target, player) {
    hurt(target, player, VOID_STREAM_DAMAGE, EntityDamageCause.magic);
    if (Math.random() < VOID_STREAM_BLINK_CHANCE) safe("void mob blink", () => blinkMob(target));
  },
  handParticle: `${NS}:hand_void`,
  handCoreParticle: `${NS}:hand_void_core`,
  handSpin: true,
  flyParticle: `${NS}:fly_void`,
  trailParticle: `${NS}:void_trail`,
  flySound: "note.chime",
  weapon: `${NS}:void_katana`,
  weaponHit: (target, player) => safe("rift katana hit", () => katanaHit(target, player)),
  noFallDamage: VOID_NO_FALL_DAMAGE,
  fallSafe: (player) => VOID_NO_FALL_DAMAGE && blinkedRecently(player),
  onStartup({ blockComponentRegistry }) {
    // Warp pad block: links to its partner, fades away by itself.
    blockComponentRegistry.registerCustomComponent(WARP_PAD, {
      onTick: ({ block }) => safe("warp pad", () => padTick(block)),
      onNamedTick: (event) =>
        safe("warp pad fade", () => {
          if (event.name === PAD_FADE_TICK) fadePad(event.block);
        }),
    });
  },
  special: {
    cooldownSeconds: VOID_COOLDOWN_SECONDS,
    cast: (player) => safe("void blink", () => cast(player)),
  },
};
