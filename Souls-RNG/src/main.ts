// Souls RNG: the script entry (manifest entry scripts/main.js). Event loops, streams, specials, flying, commands.
// Each element lives in src/elements/<id>.ts (registry: src/elements/index.ts); shared code in src/core/.
import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  EntityDamageCause,
  EquipmentSlot,
  ItemStack,
  MolangVariableMap,
  Player,
  system,
  world,
  type Dimension,
  type Entity,
  type RawMessage,
  type Vector3,
} from "@minecraft/server";
import { add, canHurt, dot, hand, length, NOT_TARGETS, NS, playAt, safe, scale, sideHands, sub, TICKS } from "./core/helpers.js";
import { anyFallRule, fallSafe, forgetHeld, noteHeld } from "./core/fall.js";
import { glideTick, stopGlide } from "./core/glide.js";
import { giveGuide } from "./core/guide.js";
import { elementOfItemId, powerItemId, registerElementItems } from "./core/items.js";
import { on } from "./core/settings.js";
import { isInstant, type BlockHit, type Element, type InstantSpecial, type ProjectileSpecial } from "./core/types.js";
import { ELEMENTS } from "./elements/index.js";

// ===== TUNABLES: change these, rebuild, deploy, then /reload in game =====
// Element numbers (damage, radius, speed of each ball...) are at the top of src/elements/<id>.ts.
// World setting defaults (FLYING, FIRE_TRAIL, HAND_FLAMES, CAPE_MATCH_BONUS, FULL_SET_BONUS, HOLDER_FIRE_RESISTANCE,
// PVP, SPARE_PETS, BREAK_BLOCKS, BLOCK_EFFECTS, REAL_LIGHTNING) are in src/core/settings.ts;
// BALL_COOLDOWN_SECONDS and STREAM_BLOCK_RADIUS (used by several elements) in src/core/helpers.ts.
// --- Stream (hold use), every element ---
/** How far the flames reach, in blocks. Walls stop them sooner. */
const STREAM_RANGE = 7;
/** Width of the flame cone near the hand, and how much wider it gets per block. */
const STREAM_START_RADIUS = 0.6;
const STREAM_SPREAD = 0.2;
/** How often a mob in the flames is hit (20 ticks = 1 second). Fire's damage per hit: STREAM_DAMAGE in elements/fire.ts. */
const STREAM_HIT_EVERY_TICKS = 10;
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

// --- Power balls (sneak + use): defaults for every projectile special ---
/** Seconds between two fireballs (and any ball without its own cooldownSeconds). */
const FIREBALL_COOLDOWN_SECONDS = 1.5;
/** Speed in blocks per tick (1.6 = 32 blocks a second), for the fireball and any ball without its own speed. */
const FIREBALL_SPEED = 1.6;
/** A ball that hits nothing fizzles out after this long. */
const FIREBALL_MAX_SECONDS = 5;

// --- Hand flames (while holding a power; on/off: HAND_FLAMES in core/settings.ts) ---
/** A new puff of hand flames every this many ticks (lower = more flames). */
const HAND_FLAME_EVERY_TICKS = 2;
/** true = flames on both hands; false = only the hand holding the power. */
const HAND_FLAMES_BOTH_HANDS = true;
/** How fast the water ball in your hands spins (turns per tick, in radians: 0.25 = about a turn a second). */
const HAND_BALL_SPIN = 0.25; // keep packs/RP/particles/hand_water.json "particle_age * 5" equal to this * 20

// --- Flying (hold jump in the air while holding a power; on/off: FLYING in core/settings.ts) ---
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
/** Landing splash: a ring of the element's particles (packs/RP/particles/land_<id>.json) and a sound when you land after flying. */
const LANDING_SPLASH = true;
/** Falls shorter than this (blocks, from the highest point since you took off) give the smallest splash... */
const LANDING_SPLASH_MIN_HEIGHT = 1.5;
/** ...and falls of this many blocks or more the biggest. */
const LANDING_SPLASH_FULL_HEIGHT = 12;
/** Splash size (variable.land_size in the particle files: radius and count) for the smallest and biggest landing. */
const LANDING_SPLASH_SMALL = 0.6;
const LANDING_SPLASH_BIG = 1.5;
/** Landing sound volume for the biggest landing (smaller landings are quieter, down to 60% of it). */
const LANDING_SOUND_VOLUME = 0.7;

// --- Trail (while moving with a power; on/off: FIRE_TRAIL in core/settings.ts) ---
/** A new bit of trail every this many ticks (lower = thicker trail). */
const FIRE_TRAIL_EVERY_TICKS = 2;
/** You must move at least this far per tick (blocks) for a trail; walking is about 0.2. */
const FIRE_TRAIL_MIN_MOVE = 0.08;

// --- Weapon hits (Element.weaponHit, e.g. the Wind Glaive's gust) ---
/** Run the weapon's hit effect this many ticks after the hit. Run in the same tick, its push (applyKnockback) sometimes
 *  replaced the hit's own knockback instead of adding to it, depending on the order the game handled the two in, and
 *  the mob flew less far than with a plain sword. One tick later it always adds (gametest wind_glaive_launches_in_every_row). */
const WEAPON_HIT_DELAY_TICKS = 1;

// --- Capes (wear one in the helmet slot; on/off: CAPE_MATCH_BONUS in core/settings.ts) ---
/** Flying speed with the matching cape, times FLY_SPEED (1.15 = 15% faster). */
const CAPE_FLY_SPEED_BONUS = 1.15;
/** Trail with the matching cape: a new bit every this many ticks (instead of FIRE_TRAIL_EVERY_TICKS; lower = thicker). */
const CAPE_TRAIL_EVERY_TICKS = 1;

// --- /power (equipSuit) ---
/** Hotbar slot (0 = first) the suit puts the power item in; it is selected. */
const POWER_SLOT = 0;
/** Hotbar slot the suit puts the element's weapon in, next to the power. */
const WEAPON_SLOT = 1;

// --- Random power (rollPower): a spin on a player's first join, and /reroll ---
/** Give every player a random element's full set (like /power) the first time they join a world with Souls RNG. */
const ROLL_ON_FIRST_JOIN = true;
/** Wait this long after joining before the spin starts, so the world has loaded on the player's screen. */
const ROLL_JOIN_DELAY_TICKS = 60;
/** The spin: element names flash on screen this many times, one every ROLL_SPIN_EVERY_TICKS, slowing down at the end. */
const ROLL_SPIN_STEPS = 14;
const ROLL_SPIN_EVERY_TICKS = 2;
/** Give the Souls RNG Guide (a book: how to use a power, one page per power; core/guide.ts) after the first-join roll. */
const GUIDE_ON_FIRST_JOIN = true;

// --- Holder effects (Element.holderEffect: Fire / Lava Fire Resistance, Water Breathing) ---
/** Holder effects are given for this long and topped up every half second while held. Kept above 10 s so the effect
 *  never looks about to run out (no blinking timer); taken away as soon as you stop holding the item (only if it is
 *  ours: a longer potion effect is left alone), so it doesn't linger after letting go. */
const HOLDER_EFFECT_SECONDS = 12;
/** Wearing any Water gear piece (Water Cape in the helmet slot, Water Chestplate, Pants or Boots) gives Water Breathing,
 *  whatever is held; given and taken away like the holder effects above. */
const WATER_GEAR_BREATHING = true;

// --- Element armour (on/off: FULL_SET_BONUS in core/settings.ts) ---
/** Resistance level of the full set bonus (1 = Resistance I, 20% less damage). */
const FULL_SET_RESISTANCE_LEVEL = 1;

// ===== constants =====
const POWER_COMPONENT = `${NS}:power`;
/** Particles live ~0.47 s and slow down (drag): they travel speed * 0.41 blocks. */
const STREAM_PARTICLE_TRAVEL_TIME = 0.41;

// Which items give which element: every power item and weapon (core/items.ts). All checks below go through elementOfItem.
registerElementItems(ELEMENTS);

/** The element of a power item or weapon, or undefined for any other item. */
function elementOfItem(item: ItemStack | undefined): string | undefined {
  return elementOfItemId(item?.typeId);
}

function heldElement(player: Player): string | undefined {
  return elementOfItem(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand));
}

/** True when the player wears the cape of this element (`elem:<element>_cape` in the helmet slot). */
function wearsMatchingCape(player: Player, elementId: string): boolean {
  if (!on("capebonus")) return false;
  return player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Head)?.typeId === `${NS}:${elementId}_cape`;
}

/** The four pieces of an element's full set and the slot each is worn in. */
const FULL_SET_PIECES: [EquipmentSlot, string][] = [
  [EquipmentSlot.Head, "cape"],
  [EquipmentSlot.Chest, "chestplate"],
  [EquipmentSlot.Legs, "pants"],
  [EquipmentSlot.Feet, "boots"],
];

/** True when the player wears all four pieces of this element (cape, chestplate, pants, boots). */
function wearsFullSet(player: Player, elementId: string): boolean {
  const gear = player.getComponent("minecraft:equippable");
  if (!gear) return false;
  return FULL_SET_PIECES.every(([slot, piece]) => gear.getEquipment(slot)?.typeId === `${NS}:${elementId}_${piece}`);
}

/** True when the player wears at least one piece of this element (cape, chestplate, pants or boots). */
function wearsAnyPiece(player: Player, elementId: string): boolean {
  const gear = player.getComponent("minecraft:equippable");
  if (!gear) return false;
  return FULL_SET_PIECES.some(([slot, piece]) => gear.getEquipment(slot)?.typeId === `${NS}:${elementId}_${piece}`);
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
/** Last tick each player started holding the use button on a power item or weapon. */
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
  const maxRange = element.streamRange ?? STREAM_RANGE;
  let range = maxRange;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: maxRange, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) range = Math.max(0.5, length(sub(add(wall.block.location, wall.faceLocation), origin)));

  const vars = new MolangVariableMap();
  vars.setSpeedAndDirection("variable.stream", range / STREAM_PARTICLE_TRAVEL_TIME, dir);
  dim.spawnParticle(element.streamParticle, origin, vars);
  if (element.streamExtraParticle && now % 3 === 0) dim.spawnParticle(element.streamExtraParticle, add(origin, scale(dir, range * 0.8)), vars);
  if ((now - s.startTick) % STREAM_SOUND_EVERY_TICKS === 0) playAt(dim, element.streamSound, origin, 0.7, 1.4);

  if ((now - s.startTick) % STREAM_HIT_EVERY_TICKS === 0) {
    const middle = add(origin, scale(dir, range / 2));
    for (const target of dim.getEntities({ location: middle, maxDistance: range / 2 + STREAM_START_RADIUS + range * STREAM_SPREAD + 1, ...NOT_TARGETS })) {
      const hurtable = canHurt(target, player);
      // Friends (players, pets) only matter to elements with a harmless streamFriendly touch.
      if (!hurtable && !(element.streamFriendly && target.isValid && target.id !== player.id)) continue;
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
      if (sideways > STREAM_START_RADIUS + along * STREAM_SPREAD + 0.4) continue;
      if (hurtable) element.streamHit(target, player);
      else element.streamFriendly?.(target, player);
    }
    // Block effects where the stream hits a block: centred just in front of the hit face.
    if (wall && element.streamBlocks && on("blockeffects")) {
      const end = sub(add(wall.block.location, wall.faceLocation), scale(dir, 0.3));
      safe("stream blocks", () => element.streamBlocks!(dim, end));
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

// ===== special (sneak + use): a power ball, or an instant special like the lightning strike =====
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
/** Tick of each player's last special, to tell a real second press from the double trigger of one press. */
const specialUsedAt = new Map<string, number>();

/** The projectile special of an element, or undefined if its special is instant. */
function projectileOf(elementId: string): ProjectileSpecial | undefined {
  const special = ELEMENTS[elementId]?.special;
  return special && !isInstant(special) ? special : undefined;
}

/** True when use (not sneaking) with this item is the element's weaponUse instead of the stream. */
function usesWeaponUse(elementId: string, itemId: string | undefined): boolean {
  const element = ELEMENTS[elementId];
  return !!element?.weaponUse && itemId === element.weapon;
}

/** Players holding use on a weapon with a weaponUse: fired again every cooldown while held (player id -> element). */
const weaponUseHeld = new Map<string, { player: Player; elementId: string }>();

/** Sneak + use with `itemId`: the element's special, or its weaponSpecial when the item is its weapon (own cooldown).
 *  `use` = plain use with a weapon that has a weaponUse (own cooldown too). */
function launchSpecial(player: Player, elementId: string, itemId: string | undefined, use = false): void {
  const now = system.currentTick;
  const element = ELEMENTS[elementId]!;
  const fromWeapon = !use && !!element.weaponSpecial && itemId === element.weapon;
  const special: ProjectileSpecial | InstantSpecial = use ? element.weaponUse! : fromWeapon ? element.weaponSpecial! : element.special;
  const key = use ? `${player.id}:use` : fromWeapon ? `${player.id}:weapon` : player.id;
  const readyAt = specialReadyAt.get(key) ?? 0;
  if (now < readyAt) {
    // Also swallows the second trigger of one press (onUse + itemStartUse).
    if (SHOW_HEAT_BAR && now - (specialUsedAt.get(key) ?? 0) > 2) player.onScreenDisplay.setActionBar("§7recharging...");
    return;
  }
  specialReadyAt.set(key, now + Math.round((special.cooldownSeconds ?? FIREBALL_COOLDOWN_SECONDS) * TICKS));
  specialUsedAt.set(key, now);
  const { origin, dir } = hand(player);
  if (isInstant(special)) {
    special.cast(player, origin, dir);
    return;
  }
  const at = add(origin, scale(dir, 0.4));
  const ball = player.dimension.spawnEntity(special.projectile, at);
  const projectile = ball.getComponent("minecraft:projectile");
  if (!projectile) {
    ball.remove();
    return;
  }
  projectile.owner = player;
  projectile.shoot(scale(dir, special.speed ?? FIREBALL_SPEED));
  if (special.pointAlongFlight) pointAlong(ball, dir);
  shots.set(ball.id, { id: ball.id, entity: ball, element: elementId, source: player, dimension: player.dimension, lastLocation: at, launchTick: now, done: false });
  playAt(player.dimension, special.launchSound, origin, 1, 1);
}

/** Turns a projectile to face along `dir`, the way vanilla arrows store it (GameTest icicle_points_where_it_flies measured
 *  an arrow 2026-12-22: pitch = up is positive, yaw = atan2(x, z)); the icicle's look (animation.elem.icicle.fly) reads
 *  it like vanilla animation.arrow.move. Not the player look convention (pitch down positive, yaw atan2(-x, z)). */
function pointAlong(entity: Entity, dir: Vector3): void {
  const len = length(dir);
  if (len < 0.01) return;
  safe("point projectile", () =>
    entity.setRotation({ x: (Math.asin(Math.max(-1, Math.min(1, dir.y / len))) * 180) / Math.PI, y: (Math.atan2(dir.x, dir.z) * 180) / Math.PI }),
  );
}

function explode(shot: Shot, dimension: Dimension, at: Vector3, block?: BlockHit): void {
  if (shot.done) return;
  shot.done = true;
  shots.delete(shot.id);
  projectileOf(shot.element)?.impact(dimension, at, shot.source.isValid ? shot.source : undefined, block);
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
    if (projectileOf(shot.element)?.pointAlongFlight) pointAlong(ball, ball.getVelocity());
    const trail = projectileOf(shot.element)?.projectileTrail;
    if (trail) safe("fireball trail", () => ball.dimension.spawnParticle(trail, ball.location));
    // Backup: a fireball that stopped moving has hit something the hit events missed.
    if (now - shot.launchTick > 3 && length(ball.getVelocity()) < 0.05) explode(shot, ball.dimension, ball.location);
  }
}

/** Removes power projectiles left flying from before a /reload or world restart. */
function removeStrayShots(): void {
  const types = new Set(Object.keys(ELEMENTS).flatMap((id) => projectileOf(id)?.projectile ?? []));
  for (const id of ["overworld", "nether", "the_end"]) {
    const dim = world.getDimension(id);
    for (const type of types) {
      for (const ball of dim.getEntities({ type })) if (!shots.has(ball.id)) ball.remove();
    }
  }
}

// ===== wiring =====
// ===== /power <element> [player] (registered as /souls:power; the namespace is optional when typing it): the power,
// its weapon, the cape and the armour (cheats on). Was /elem:suit until 2026-12-22. =====
const SUIT_PIECES: [EquipmentSlot, string][] = [
  [EquipmentSlot.Head, "cape"],
  [EquipmentSlot.Chest, "chestplate"],
  [EquipmentSlot.Legs, "pants"],
  [EquipmentSlot.Feet, "boots"],
];

/** Gives `item` to the player, dropping it at their feet if the inventory is full. */
function giveOrDrop(player: Player, item: ItemStack): boolean {
  const left = player.getComponent("minecraft:inventory")?.container.addItem(item);
  if (left) player.dimension.spawnItem(left, player.location);
  return !!left;
}

/** Puts on the cape, chestplate, pants and boots of an element (old armour goes to the inventory), puts its power item in hotbar slot POWER_SLOT (selected) and its weapon, if it has one, next to it in WEAPON_SLOT. */
function equipSuit(player: Player, elementId: string): void {
  const gear = player.getComponent("minecraft:equippable");
  if (!gear) return;
  for (const [slot, piece] of SUIT_PIECES) {
    const old = gear.getEquipment(slot);
    gear.setEquipment(slot, new ItemStack(`${NS}:${elementId}_${piece}`));
    if (old) giveOrDrop(player, old);
  }
  // Power item in hotbar slot POWER_SLOT, the weapon next to it in WEAPON_SLOT, the power selected. Whatever sat in
  // those two slots moves to a free inventory slot (dropped at the feet if the inventory is full); an old copy of
  // this element's power or weapon there is just replaced.
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return;
  const weapon = ELEMENTS[elementId]?.weapon;
  const mine = [powerItemId(elementId), weapon];
  let dropped = false;
  for (const slot of [POWER_SLOT, WEAPON_SLOT]) {
    const old = inv.getItem(slot);
    if (!old) continue;
    if (mine.includes(old.typeId)) {
      inv.setItem(slot, undefined);
      continue;
    }
    // Move the existing stack (not a new copy: script-made copies of new items can show invisible, see below).
    let free: number | undefined;
    for (let i = 0; i < inv.size; i++) if (i !== POWER_SLOT && i !== WEAPON_SLOT && !inv.getItem(i)) { free = i; break; }
    if (free !== undefined) inv.moveItem(slot, free, inv);
    else {
      player.dimension.spawnItem(old, player.location);
      inv.setItem(slot, undefined);
      dropped = true;
    }
  }
  inv.setItem(POWER_SLOT, new ItemStack(powerItemId(elementId)));
  player.selectedSlotIndex = POWER_SLOT;
  if (weapon) {
    // Placed with a command, not container.setItem / addItem: a weapon made by script showed up invisible (no icon,
    // no name) until the world was reopened, while /give and the creative menu showed it at once (user test 2026-12-21).
    player.runCommand(`replaceitem entity @s slot.hotbar ${WEAPON_SLOT} ${weapon} 1`);
    // The weapon's own name from en_US.lang (e.g. "Icicle Spear", not "Ice Spear"), in the element's label colour.
    const name: RawMessage = { rawtext: [{ text: ELEMENTS[elementId].label.slice(0, 2) }, { translate: `item.${weapon}` }] };
    player.sendMessage(["§7The ", name, "§7 is next to your power."]);
  }
  if (dropped) player.sendMessage("§7Your inventory is full: what was in your first two slots is at your feet.");
  playAt(player.dimension, "random.levelup", player.location, 0.6, 1.4);
}

// ===== Random power: the RNG in Souls RNG =====
/** Player dynamic property: the element the player last rolled (saved with the world). No property = never rolled. */
const ROLLED_PROPERTY = `${NS}:rolled`;

/** The element `player` last rolled, if any. */
function rolledElement(player: Player): string | undefined {
  const id = player.getDynamicProperty(ROLLED_PROPERTY);
  return typeof id === "string" && ELEMENTS[id] ? id : undefined;
}

/** Takes away an element's whole set: its power item and weapon anywhere in the inventory, its cape and armour if worn. */
function takeSet(player: Player, elementId: string): void {
  const ids = new Set([powerItemId(elementId), ELEMENTS[elementId]?.weapon ?? "", ...SUIT_PIECES.map(([, piece]) => `${NS}:${elementId}_${piece}`)]);
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) for (let i = 0; i < inv.size; i++) if (ids.has(inv.getItem(i)?.typeId ?? "-")) inv.setItem(i, undefined);
  const gear = player.getComponent("minecraft:equippable");
  if (gear) for (const [slot] of SUIT_PIECES) if (ids.has(gear.getEquipment(slot)?.typeId ?? "-")) gear.setEquipment(slot, undefined);
}

/**
 * Rolls a random element for `player`: element names flash on screen, slowing down, then it lands on one and they get its
 * full set like /power. On a reroll the last rolled element's set is taken away first and the new roll is always a
 * different element. The roll is saved straight away (ROLLED_PROPERTY), so joining twice quickly can't roll twice.
 */
function rollPower(player: Player, reroll: boolean): void {
  const ids = Object.keys(ELEMENTS);
  const before = rolledElement(player);
  const choices = ids.length > 1 && before ? ids.filter((id) => id !== before) : ids;
  const picked = choices[Math.floor(Math.random() * choices.length)];
  player.setDynamicProperty(ROLLED_PROPERTY, picked);
  let at = 0;
  for (let step = 0; step < ROLL_SPIN_STEPS; step++) {
    at += ROLL_SPIN_EVERY_TICKS * (1 + Math.floor(step / 4)); // slows down like a wheel
    const shown = step === ROLL_SPIN_STEPS - 1 ? picked : ids[(Math.floor(Math.random() * ids.length) + step) % ids.length];
    system.runTimeout(() => {
      if (!player.isValid) return;
      player.onScreenDisplay.setActionBar(`§l» ${ELEMENTS[shown].label} §r§l«`);
      playAt(player.dimension, "random.click", player.location, 0.5, 1 + step / ROLL_SPIN_STEPS);
    }, at);
  }
  system.runTimeout(() => {
    safe("roll power", () => {
      if (!player.isValid) return;
      if (reroll && before) takeSet(player, before);
      equipSuit(player, picked);
      // After the suit, so the book takes a free slot instead of the power's or weapon's.
      if (!reroll && GUIDE_ON_FIRST_JOIN) giveGuide(player, ELEMENTS);
      player.onScreenDisplay.setTitle(ELEMENTS[picked].label, { subtitle: "§7is your Souls power!", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 15 });
      world.sendMessage([{ text: `§e${player.name}§7 rolled ` }, { text: `${ELEMENTS[picked].label}§7!` }]);
    });
  }, at + ROLL_SPIN_EVERY_TICKS * 4);
}

/** Test servers only: while this scoreboard objective exists, the first-join roll skips players without the tag
 *  ROLL_TEST_TAG (gametest/src/main.ts adds it, so simulated players in other tests keep their hotbar). */
const NO_JOIN_ROLL_OBJECTIVE = "souls_no_join_roll";
const ROLL_TEST_TAG = "souls_roll";

// First join: a random power for every player who never rolled in this world.
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!ROLL_ON_FIRST_JOIN || !initialSpawn) return;
  system.runTimeout(() => {
    safe("first join roll", () => {
      if (!player.isValid || rolledElement(player)) return;
      if (world.scoreboard.getObjective(NO_JOIN_ROLL_OBJECTIVE) && !player.hasTag(ROLL_TEST_TAG)) return;
      rollPower(player, false);
    });
  }, ROLL_JOIN_DELAY_TICKS);
});

/** Namespace of the chat commands: the add-on's name, so /souls:power reads well (items keep elem:). */
const CMD_NS = "souls";

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerEnum(`${CMD_NS}:element`, Object.keys(ELEMENTS));
  customCommandRegistry.registerCommand(
    {
      name: `${CMD_NS}:power`,
      description: "Souls RNG: get an element's power and weapon and put on its cape and armour, e.g. /power fire",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: true,
      mandatoryParameters: [{ name: `${CMD_NS}:element`, type: CustomCommandParamType.Enum }],
      optionalParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
    },
    (origin, element: string, targets?: Player[]) => {
      const players = targets ?? (origin.sourceEntity instanceof Player ? [origin.sourceEntity] : []);
      if (!ELEMENTS[element]) return { status: CustomCommandStatus.Failure, message: `Unknown element: ${element}` };
      if (players.length === 0) return { status: CustomCommandStatus.Failure, message: "No player to give it to: name one, e.g. /power fire @s" };
      // Commands run in read-only mode: change equipment on the next tick.
      system.run(() => {
        for (const player of players) if (player.isValid) safe("suit command", () => equipSuit(player, element));
      });
      return { status: CustomCommandStatus.Success, message: `You have the ${element} power (${players.length} player${players.length === 1 ? "" : "s"})` };
    },
  );
  customCommandRegistry.registerCommand(
    {
      name: `${CMD_NS}:guide`,
      description: "Souls RNG: get the Souls RNG Guide, a book with a page for every power, e.g. /guide",
      permissionLevel: CommandPermissionLevel.Any,
      cheatsRequired: false,
    },
    (origin) => {
      const player = origin.sourceEntity;
      if (!(player instanceof Player)) return { status: CustomCommandStatus.Failure, message: "Only a player can get the guide" };
      system.run(() => safe("guide command", () => player.isValid && giveGuide(player, ELEMENTS)));
      return { status: CustomCommandStatus.Success, message: "Here is your Souls RNG Guide" };
    },
  );
  customCommandRegistry.registerCommand(
    {
      name: `${CMD_NS}:reroll`,
      description: "Souls RNG: spin for a new random power (your last rolled one is swapped for it), e.g. /reroll",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: true,
      optionalParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
    },
    (origin, targets?: Player[]) => {
      const players = targets ?? (origin.sourceEntity instanceof Player ? [origin.sourceEntity] : []);
      if (players.length === 0) return { status: CustomCommandStatus.Failure, message: "No player to roll for: name one, e.g. /reroll @s" };
      system.run(() => {
        for (const player of players) if (player.isValid) safe("reroll command", () => rollPower(player, true));
      });
      return { status: CustomCommandStatus.Success, message: `Rolling a new power (${players.length} player${players.length === 1 ? "" : "s"})` };
    },
  );
});

// Element startup hooks, e.g. the slime puddle block (packs/BP/blocks/slime_puddle.json, elements/poison.ts).
system.beforeEvents.startup.subscribe((event) => {
  for (const element of Object.values(ELEMENTS)) element.onStartup?.(event);
  // No fall damage (core/fall.ts): holding an element with noFallDamage (wind, void), or an element's fallSafe rule
  // (void: a while after a blink). One stable before-event that can cancel the damage; players only.
  if (anyFallRule(ELEMENTS))
    world.beforeEvents.entityHurt.subscribe(
      (event) => {
        const hurtEntity = event.hurtEntity;
        if (hurtEntity instanceof Player && fallSafe(hurtEntity, ELEMENTS)) event.cancel = true;
      },
      { allowedDamageCauses: [EntityDamageCause.fall], entityFilter: { type: "minecraft:player" } },
    );
});

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  // Tap (any device). Sneaking = special; otherwise a backup burst if holding didn't start a stream.
  itemComponentRegistry.registerCustomComponent(POWER_COMPONENT, {
    onUse: ({ itemStack, source }, { params }) => {
      const elementId = (params as { element?: string } | undefined)?.element ?? "";
      if (!ELEMENTS[elementId]) return;
      if (source.isSneaking) {
        safe("special", () => launchSpecial(source, elementId, itemStack?.typeId));
        return;
      }
      if (usesWeaponUse(elementId, itemStack?.typeId)) {
        safe("weapon use", () => launchSpecial(source, elementId, itemStack?.typeId, true));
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
  if (source.isSneaking) safe("special", () => launchSpecial(source, elementId, itemStack?.typeId));
  else if (usesWeaponUse(elementId, itemStack?.typeId)) {
    weaponUseHeld.set(source.id, { player: source, elementId });
    safe("weapon use", () => launchSpecial(source, elementId, itemStack?.typeId, true));
  } else safe("start stream", () => startStream(source, elementId, "hold"));
});

// Holding use on a weapon with a weaponUse: fire again whenever its cooldown is over (launchSpecial checks it, quietly).
system.runInterval(() => {
  for (const [id, h] of weaponUseHeld) {
    if (!h.player.isValid || h.player.isSneaking) {
      weaponUseHeld.delete(id);
      continue;
    }
    const itemId = h.player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId;
    if (!usesWeaponUse(h.elementId, itemId)) {
      weaponUseHeld.delete(id);
      continue;
    }
    if (system.currentTick >= (specialReadyAt.get(`${id}:use`) ?? 0)) safe("weapon use", () => launchSpecial(h.player, h.elementId, itemId, true));
  }
}, 1);

function endHold({ source }: { source: Player }): void {
  weaponUseHeld.delete(source.id);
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

// Melee hit with an element's weapon: the element's weaponHit (e.g. the Wind Glaive's gust), only on targets canHurt
// allows, WEAPON_HIT_DELAY_TICKS later so its push adds to the hit's own knockback.
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (!(damagingEntity instanceof Player)) return;
  safe("weapon hit", () => {
    const typeId = damagingEntity.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId;
    const elementId = elementOfItemId(typeId);
    const element = elementId ? ELEMENTS[elementId] : undefined;
    if (!element?.weaponHit || typeId !== element.weapon || !canHurt(hitEntity, damagingEntity)) return;
    const weaponHit = element.weaponHit;
    system.runTimeout(() => {
      safe("weapon hit", () => {
        if (hitEntity.isValid && damagingEntity.isValid && canHurt(hitEntity, damagingEntity)) weaponHit(hitEntity, damagingEntity);
      });
    }, WEAPON_HIT_DELAY_TICKS);
  });
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  streams.delete(playerId);
  heat.delete(playerId);
  cooledAtTick.delete(playerId);
  weaponUseHeld.delete(playerId);
  for (const key of [playerId, `${playerId}:weapon`, `${playerId}:use`]) {
    specialReadyAt.delete(key);
    specialUsedAt.delete(key);
  }
  lastStartUse.delete(playerId);
  lastPos.delete(playerId);
  airborne.delete(playerId);
  flewWith.delete(playerId);
  flyPeakY.delete(playerId);
  stopGlide(playerId);
  forgetHeld(playerId);
  holderGiven.delete(playerId);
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
  if (on("handeffects") && now % HAND_FLAME_EVERY_TICKS === 0) safe("hand flames", handFlamesTick);
  for (const player of world.getAllPlayers()) safe("flying and trail", () => moveTick(player, now));
}, 1);

// ===== flying and fire trail =====
/** Where each player was last tick, to see how fast they move (player velocity isn't reliable). */
const lastPos = new Map<string, Vector3>();
/** Players who flew and haven't landed yet (they drift down safely). */
const airborne = new Set<string>();
/** The element each airborne player last flew with (their landing splash), even if they switch item mid-air. */
const flewWith = new Map<string, string>();
/** Highest y each airborne player reached, to size the landing splash. */
const flyPeakY = new Map<string, number>();

/** Landing splash sound and pitch per element (vanilla ids, resource_pack/sounds/sound_definitions.json). */
const LANDING_SOUNDS: Record<string, [string, number]> = {
  fire: ["mob.blaze.shoot", 0.8],
  ice: ["random.glass", 1.5],
  wind: ["wind_charge.burst", 1.1],
  poison: ["mob.slime.big", 0.9],
  lightning: ["firework.twinkle", 1.3],
  water: ["random.splash", 1],
  earth: ["mace.smash_ground", 0.9],
  nature: ["break.cherry_leaves", 0.9],
  light: ["random.orb", 0.6],
  shadow: ["charge.sculk", 0.7],
  lava: ["mob.magmacube.big", 0.8],
  crystal: ["break.amethyst_cluster", 1.2],
  void: ["mob.shulker.teleport", 1],
  soul: ["dig.soul_sand", 0.8],
};
/** Extra splash particles for some elements, on top of `elem:land_<id>`. */
const LANDING_EXTRA_PARTICLES: Record<string, string> = {
  crystal: `${NS}:land_crystal_shards`,
};

/** Splash of the element the player flew with, sized by how far they fell. */
function landingSplash(player: Player, at: Vector3, fall: number): void {
  const elementId = flewWith.get(player.id);
  if (!LANDING_SPLASH || !on("flying") || !elementId || !ELEMENTS[elementId]) return;
  const t = Math.max(0, Math.min(1, (fall - LANDING_SPLASH_MIN_HEIGHT) / (LANDING_SPLASH_FULL_HEIGHT - LANDING_SPLASH_MIN_HEIGHT)));
  const vars = new MolangVariableMap();
  vars.setFloat("variable.land_size", LANDING_SPLASH_SMALL + (LANDING_SPLASH_BIG - LANDING_SPLASH_SMALL) * t);
  const ground = add(at, { x: 0, y: 0.05, z: 0 });
  player.dimension.spawnParticle(`${NS}:land_${elementId}`, ground, vars);
  const extra = LANDING_EXTRA_PARTICLES[elementId];
  if (extra) player.dimension.spawnParticle(extra, ground, vars);
  const sound = LANDING_SOUNDS[elementId];
  if (sound) playAt(player.dimension, sound[0], at, LANDING_SOUND_VOLUME * (0.6 + 0.4 * t), sound[1]);
}

function moveTick(player: Player, now: number): void {
  const elementId = heldElement(player);
  const here = player.location;
  const before = lastPos.get(player.id);
  lastPos.set(player.id, here);

  const grounded = player.isOnGround || player.isInWater || player.isFlying || player.isGliding;
  if (airborne.has(player.id)) {
    const peak = flyPeakY.get(player.id);
    if (peak === undefined || here.y > peak) flyPeakY.set(player.id, here.y);
    if (grounded) {
      // Landed: splash on the ground only (water makes its own splash; creative flight and gliding are not landings).
      const fall = (flyPeakY.get(player.id) ?? here.y) - here.y;
      if (player.isOnGround && !player.isInWater) safe("landing splash", () => landingSplash(player, here, fall));
      flewWith.delete(player.id);
      flyPeakY.delete(player.id);
    }
  }
  if (grounded) airborne.delete(player.id);
  // Safe landing even if they switched away from the power mid-air. Not while holding a gliding element (wind):
  // it glides instead, and has no fall damage anyway.
  const glider = elementId ? ELEMENTS[elementId]!.glide : undefined;
  if (FLY_SAFE_LANDING && airborne.has(player.id) && !(elementId && player.isJumping) && !glider && now % 10 === 0) {
    player.addEffect("slow_falling", 20, { showParticles: false });
  }
  if (!glider || !on("flying")) stopGlide(player.id);
  if (!elementId) return;
  const element = ELEMENTS[elementId]!;
  // Matching cape: a little faster flying and a thicker trail.
  const caped = wearsMatchingCape(player, elementId);

  // Flying: hold jump while in the air.
  let thrusting = false;
  if (on("flying") && !grounded && player.isJumping) {
    thrusting = true;
    airborne.add(player.id);
    flewWith.set(player.id, elementId);
    const dir = player.getViewDirection();
    const flat = Math.hypot(dir.x, dir.z);
    const forward = player.inputInfo.getMovementVector().y > 0.1;
    if (forward && flat > 0.01) {
      // Bonuses multiply: matching cape, and the element's own (wind flies faster).
      const speed = FLY_SPEED * (caped ? CAPE_FLY_SPEED_BONUS : 1) * (element.flySpeedBonus ?? 1);
      const up = Math.max(-FLY_MAX_DOWN, Math.min(FLY_MAX_UP, dir.y * speed + FLY_FORWARD_LIFT));
      player.applyKnockback({ x: dir.x * speed, z: dir.z * speed }, up);
    } else {
      player.applyKnockback({ x: 0, z: 0 }, FLY_LIFT);
    }
    // Jet of flames out of the feet, pointing down.
    const vars = new MolangVariableMap();
    vars.setSpeedAndDirection("variable.stream", 3, { x: 0, y: -1, z: 0 });
    player.dimension.spawnParticle(element.streamParticle, add(here, { x: 0, y: 0.1, z: 0 }), vars);
    if (element.flyParticle && now % 2 === 0) player.dimension.spawnParticle(element.flyParticle, add(here, { x: 0, y: 0.9, z: 0 }));
    if (element.flySound && now % FLY_SOUND_EVERY_TICKS === 0) playAt(player.dimension, element.flySound, here, 0.5, 1.3);
  }

  // Gliding (wind): elytra-style, when falling or right after flying, not holding jump (core/glide.ts).
  if (glider && on("flying") && glideTick(player, glider, thrusting, here, before)) {
    airborne.add(player.id);
    flewWith.set(player.id, elementId);
  }

  // Trail of flames behind you while moving.
  const trailEvery = caped ? CAPE_TRAIL_EVERY_TICKS : FIRE_TRAIL_EVERY_TICKS;
  if (on("trail") && element.trailParticle && before && now % trailEvery === 0) {
    const moved = length(sub(here, before));
    if (thrusting || moved >= FIRE_TRAIL_MIN_MOVE) player.dimension.spawnParticle(element.trailParticle, add(here, { x: 0, y: 0.05, z: 0 }));
  }
}

function handFlamesTick(): void {
  for (const player of world.getAllPlayers()) {
    const elementId = heldElement(player);
    const element = elementId ? ELEMENTS[elementId] : undefined;
    if (!element?.handParticle) continue;
    const { right, left } = sideHands(player);
    const hands = HAND_FLAMES_BOTH_HANDS ? [right, left] : [right];
    const vars = new MolangVariableMap();
    if (element.handSpin) vars.setFloat("variable.spin", system.currentTick * HAND_BALL_SPIN);
    for (const at of hands) {
      player.dimension.spawnParticle(element.handParticle, at, vars);
      if (element.handCoreParticle) player.dimension.spawnParticle(element.handCoreParticle, at, vars);
    }
  }
}

/** Player id -> the holder effects we last gave them (to take each away when it is no longer wanted). */
const holderGiven = new Map<string, Set<string>>();

/** The effects a player should have now: the held element's holder effect, and Water Breathing from Water gear. */
function wantedHolderEffects(player: Player, element: Element | undefined): Set<string> {
  const wanted = new Set<string>();
  for (const id of [element?.holderEffect ?? []].flat()) if (id !== "fire_resistance" || on("fireresistance")) wanted.add(id);
  if (WATER_GEAR_BREATHING && wearsAnyPiece(player, "water")) wanted.add("water_breathing");
  return wanted;
}

/** Tops up every wanted effect, and removes the ones given before that are no longer wanted. */
function holderEffectTick(player: Player, wanted: Set<string>): void {
  for (const given of holderGiven.get(player.id) ?? []) {
    if (wanted.has(given)) continue;
    const left = player.getEffect(given);
    if (left && left.duration <= HOLDER_EFFECT_SECONDS * TICKS) player.removeEffect(given);
  }
  for (const effect of wanted) player.addEffect(effect, HOLDER_EFFECT_SECONDS * TICKS, { showParticles: false });
  if (wanted.size) holderGiven.set(player.id, wanted);
  else holderGiven.delete(player.id);
}

// Every half second: holder effects and the full set bonus. Every 5 seconds: stray power balls.
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    safe("holder effect", () => {
      const elementId = heldElement(player);
      noteHeld(player, elementId); // backup for the no-fall-damage check (core/fall.ts)
      const element = elementId ? ELEMENTS[elementId] : undefined;
      holderEffectTick(player, wantedHolderEffects(player, element));
      // Full set of the held power's element: Resistance while held (refreshed every half second, lasts 2 s).
      if (on("setbonus") && elementId && wearsFullSet(player, elementId))
        player.addEffect("resistance", 40, { amplifier: Math.max(0, FULL_SET_RESISTANCE_LEVEL - 1), showParticles: false });
      element?.holderTick?.(player);
    });
  }
  if (system.currentTick % (5 * TICKS) < 10) safe("stray fireballs", removeStrayShots);
}, 10);
