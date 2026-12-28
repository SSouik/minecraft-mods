// Cooper City Cars: driving. The vehicles (entities, models, items) are in ../../Cooper-City-Cars; like every
// Cooper City add-on it has no script of its own, so this module drives them. main.ts calls registerCars() once.
//
// How a car moves (measured on a Bedrock Dedicated Server, see gametest/src/cooper-city-cars.ts):
// - The car is a normal entity with gravity and block collision and no AI. Every tick, for each car with a driver,
//   the script reads the driver's movement input (keyboard, controller stick or touch joystick: all arrive as
//   Player.inputInfo.getMovementVector()), works out a speed and a heading, turns the car with setRotation and
//   sets its horizontal velocity with applyImpulse (the difference between the wanted and the current velocity).
// - The game's own physics then moves it: gravity, falling, block collisions, stepping up one block
//   (minecraft:variable_max_auto_step) and floating (minecraft:buoyant). Riders are carried by the engine.
// - Not teleport: a teleport every tick skips the clients' movement smoothing and ignores collisions.
//   Not minecraft:input_ground_controlled: that steers where the rider looks, and we want a steering wheel.
// - A car's collision box is square and smaller than its model, so rays from the car's middle to just past its
//   bumper stop it before the nose (or the tail, in reverse) goes into a wall.
import { system, world, ButtonState, EquipmentSlot, InputButton, Player, type Dimension, type Entity, type Vector3 } from "@minecraft/server";

declare const console: { warn(message: string): void };

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
type Horn = "beep" | "siren" | "truck" | "jingle" | "bus";
interface Vehicle {
  /** Top speed forwards and in reverse, blocks per second (a player sprints at 5.6, a boat does 8). */
  topSpeed: number;
  reverseSpeed: number;
  /** Speeding up, braking (pushing the other way) and rolling to a stop (no input), blocks per second, per second. */
  accel: number;
  brake: number;
  coast: number;
  /** Tightest turning circle (radius in blocks, at low speed) and the fastest the car may turn (degrees per second), which widens the circle at speed. */
  turnRadius: number;
  maxTurn: number;
  /** From the middle of the car to its bumper and to its side, in blocks (the model, not the collision box). */
  halfLength: number;
  halfWidth: number;
  horn: Horn;
  /** Colour names by minecraft:variant: the spawn item is <entity id>_<colour>. None: the item id is the entity id. */
  colours?: string[];
}
const CAR_COLOURS = ["red", "blue", "green", "yellow", "white", "black", "pink", "purple"];
/** Every vehicle of Cooper City Cars, by entity id (tools/test/cooper-city-cars.test.mjs checks none is missing). */
const VEHICLES: Record<string, Vehicle> = {
  "furn:family_car": { topSpeed: 10, reverseSpeed: 4, accel: 6, brake: 16, coast: 5, turnRadius: 3.5, maxTurn: 100, halfLength: 1.75, halfWidth: 0.95, horn: "beep", colours: CAR_COLOURS },
  "furn:police_car": { topSpeed: 12, reverseSpeed: 4, accel: 9, brake: 18, coast: 5, turnRadius: 3.5, maxTurn: 100, halfLength: 1.75, halfWidth: 0.95, horn: "siren" },
  "furn:fire_truck": { topSpeed: 9, reverseSpeed: 3, accel: 5, brake: 14, coast: 4, turnRadius: 5, maxTurn: 70, halfLength: 2.63, halfWidth: 1.06, horn: "truck" },
  "furn:ice_cream_truck": { topSpeed: 7, reverseSpeed: 3, accel: 4, brake: 14, coast: 4, turnRadius: 4, maxTurn: 80, halfLength: 2.0, halfWidth: 1.06, horn: "jingle" },
  "furn:school_bus": { topSpeed: 8, reverseSpeed: 3, accel: 4, brake: 14, coast: 4, turnRadius: 6, maxTurn: 60, halfLength: 3.25, halfWidth: 1.13, horn: "bus" },
};
/** Which way the movement vector's x points: 1 = positive x is LEFT (what the game sends), -1 if steering is mirrored in game. */
const STEER_SIGN = 1;
/** Input smaller than this counts as "not pressed" (touch joysticks rarely rest at exactly 0). */
const DEAD_ZONE = 0.15;
/**
 * The downward speed (blocks per tick) a car on the ground is given every tick; gravity adds about this much a tick.
 * Its speed is cleared every tick, so without it a car driven off an edge never starts to fall: it drove on through
 * the air at the height of the edge, still "on the ground" for the game (measured, see setVelocity()).
 */
const GROUND_PUSH_DOWN = 0.08;
/** In water a car floats and only paddles along at this share of its top speed. */
const WATER_SPEED = 0.25;
/** The bumper rays run this high above the wheels (above a one-block step, so steps aren't walls) and this far past the bumper. */
const BUMPER_HEIGHT = 1.2;
const BUMPER_MARGIN = 0.15;
/** Blocks a bumper ray is cast further than it needs to see: getBlockFromRay misses blocks near the end of its range (see clearance()). */
const RAY_EXTRA = 2;
/** A car that should be moving but covers less than this share of the distance, this many ticks in a row, has hit something: it stops. */
const STUCK_RATIO = 0.25;
const STUCK_TICKS = 3;
const BUMP_SOUND = "random.anvil_land";
const BUMP_MIN_SPEED = 4; // blocks per second: slower bumps are silent
/** Horn: the driver's Jump button (space bar, A on a controller, the jump button on touch), or using the Car Key while driving. At most one honk per this many ticks. */
const HORN_COOLDOWN_TICKS = 8;
/** Notes: [ticks after the honk, sound, pitch, volume]. Vanilla note block sounds, so the pack ships no audio. */
type Note = [at: number, sound: string, pitch: number, volume: number];
const HORN_NOTES: Record<Exclude<Horn, "siren" | "jingle">, Note[]> = {
  beep: [[0, "note.bit", 0.84, 1], [0, "note.bit", 1.06, 1], [5, "note.bit", 0.84, 1], [5, "note.bit", 1.06, 1]],
  truck: [[0, "note.didgeridoo", 0.75, 1], [0, "note.bit", 0.5, 1], [3, "note.didgeridoo", 0.75, 1], [3, "note.bit", 0.5, 1], [6, "note.didgeridoo", 0.75, 1], [6, "note.bit", 0.5, 1]],
  bus: [[0, "note.bit", 0.63, 1], [0, "note.bit", 0.75, 1], [4, "note.bit", 0.63, 1], [4, "note.bit", 0.75, 1]],
};
/** Police siren (the horn switches it and the roof lights on and off): two notes, swapping every SIREN_TICKS while someone drives. */
const SIREN_PROPERTY = "furn:siren";
const SIREN_SOUND = "note.bit";
const SIREN_PITCHES = [1.19, 0.89];
const SIREN_TICKS = 8;
const SIREN_VOLUME = 0.8;
/** Ice cream truck jingle ("Pop Goes the Weasel", a traditional tune): [semitones from the sample's own note, length in beats]. */
const JINGLE_SOUND = "note.bell";
const JINGLE_BEAT_TICKS = 3;
const JINGLE_VOLUME = 1;
const JINGLE: [semitone: number, beats: number][] = [
  [-5, 1], [0, 2], [0, 1], [2, 2], [2, 1], [4, 1], [7, 1], [4, 1], [0, 2],
  [-5, 1], [0, 2], [0, 1], [2, 2], [2, 1], [4, 3], [0, 2],
  [-5, 1], [0, 2], [0, 1], [2, 2], [2, 1], [4, 1], [7, 1], [4, 1], [0, 3],
  [9, 3], [2, 2], [5, 1], [4, 3], [0, 3],
];
/** Front wheels turn left / right on the model: an entity property the resource pack reads (-1, 0, 1). */
const STEER_PROPERTY = "furn:steer";
/** Headlights: at night a driven car carries an invisible light block (Cooper City Cars' furn:car_light) with it. */
const LIGHT_BLOCK = "furn:car_light";
const NIGHT_START = 12542;
const NIGHT_END = 23459;
/** The light moves once the car is this far (blocks) from it; checked every LIGHT_CHECK_TICKS. */
const LIGHT_MOVE_DISTANCE = 2;
const LIGHT_CHECK_TICKS = 5;
/** A light block with no driven car within this many blocks removes itself (its own block tick, once a second). */
const LIGHT_KEEP_DISTANCE = 6;
/** Car Key: use it on a car to put the car back in your inventory. */
const CAR_KEY = "furn:car_key";
const PICK_UP_EVENT = "furn:pick_up";
const KEY_REACH = 8;
const PICK_UP_SOUND = "random.pop";
const CAR_BUSY_MESSAGE = "Someone is in it!";
/** Shown to a player who hits a car without the key: nothing breaks a car, so say how to take it away. */
const CAR_HIT_MESSAGE = "Tap the car with a Car Key to pick it up";
/** /scriptevent furn:car_input <x> <y> (run by, or as, the driver) holds the stick for them; "furn:car_input off" lets go.
 *  The GameTests drive with it: a simulated player has no movement input the script could read. */
const INPUT_EVENT = "furn:car_input";
const HORN_EVENT = "furn:car_horn";

// ===== driving =====
interface Driving {
  car: Entity;
  /** Blocks per tick along the heading; negative = reversing. */
  speed: number;
  /** Heading in degrees, Minecraft yaw: 0 = south (+z), 90 = west (-x). */
  yaw: number;
  last: Vector3;
  stuck: number;
  steer: number;
  siren: boolean;
  light?: Vector3;
  lightDimension?: Dimension;
}
const driven = new Map<string, Driving>();
const heldInput = new Map<string, { x: number; y: number }>(); // by player id (INPUT_EVENT)
const lastHonk = new Map<string, number>();
const jingles = new Map<string, number>(); // car id -> which jingle is playing (a newer honk stops the older one)

const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City Cars] ${label}: ${String(err)}`);
  }
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const toward = (v: number, target: number, step: number): number => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;
/** Unit vector a car with this yaw points along. */
function heading(yaw: number): { x: number; z: number } {
  const r = (yaw * Math.PI) / 180;
  return { x: -Math.sin(r), z: Math.cos(r) };
}

/** The car this player sits in, if any. */
function carOf(player: Player): Entity | undefined {
  try {
    const on = player.getComponent("minecraft:riding")?.entityRidingOn;
    return on && VEHICLES[on.typeId] ? on : undefined;
  } catch {
    return undefined; // the car was removed this tick
  }
}
/** The car this player drives (first seat), if any. */
function drivenBy(player: Player): Entity | undefined {
  const car = carOf(player);
  if (!car) return undefined;
  const riders = car.getComponent("minecraft:rideable")?.getRiders() ?? [];
  return riders[0]?.id === player.id ? car : undefined;
}

/**
 * How far (blocks) the nearest solid thing is from the car's middle, towards its front (dir 1) or back (-1), if within `reach`; else Infinity.
 * Three rays (middle, left, right) at bumper height; grass, flowers and water don't count.
 * Measured: getBlockFromRay finds a block only when the whole number in maxDistance is past it: a wall 2.5
 * blocks away is missed with 2.6 and found with 3.1; one met at a shallow angle 1.80 away needs 3.0, 2.87 away
 * needs 4.0. So the ray is cast RAY_EXTRA blocks longer than needed and the real distance is worked out here, as
 * where the ray enters the hit block's cube (the hit's faceLocation is a spot on the face, not a distance).
 * A fence or a slab on its side therefore counts from its block's edge: the car stops a little early, never late.
 */
function clearance(car: Entity, at: Vector3, yaw: number, spec: Vehicle, dir: 1 | -1, reach: number): number {
  const f = heading(yaw);
  const direction = { x: f.x * dir, y: 0, z: f.z * dir };
  const inset = spec.halfWidth - 0.1;
  let nearest = Infinity;
  for (const side of [0, inset, -inset]) {
    const origin = { x: at.x - f.z * side, y: at.y + BUMPER_HEIGHT, z: at.z + f.x * side };
    const hit = car.dimension.getBlockFromRay(origin, direction, { maxDistance: Math.ceil(reach) + RAY_EXTRA, includePassableBlocks: false, includeLiquidBlocks: false });
    if (!hit) continue;
    const corner = hit.block.location;
    // Where the ray enters that block's cube (0 when it starts inside it).
    let distance = 0;
    for (const axis of ["x", "z"] as const) {
      if (direction[axis] === 0) continue;
      const near = direction[axis] > 0 ? corner[axis] : corner[axis] + 1;
      distance = Math.max(distance, (near - origin[axis]) / direction[axis]);
    }
    if (distance <= reach) nearest = Math.min(nearest, distance);
  }
  return nearest;
}

/**
 * Makes the car's horizontal velocity exactly this (blocks per tick).
 * Measured: getVelocity() is what the car moved last tick, not what friction left of it (the ground keeps about
 * half), so "add the difference" settles at 69% of the wanted speed. On the ground the script clears the velocity
 * and sets it whole instead, with GROUND_PUSH_DOWN downwards: clearing also takes the bit of falling speed gravity
 * gives each tick, and a car with none never leaves the ground. Driven off a 2 or 3 block edge it drove on in the
 * air, isOnGround still true, to the end of the test. In the air or afloat it only corrects the flat speed, so
 * falling and floating stay the game's own.
 */
function setVelocity(car: Entity, x: number, z: number): void {
  if (car.isOnGround) {
    car.clearVelocity();
    car.applyImpulse({ x, y: -GROUND_PUSH_DOWN, z });
  } else {
    const v = car.getVelocity();
    car.applyImpulse({ x: x - v.x, y: 0, z: z - v.z });
  }
}

function drive(car: Entity, driver: Player): void {
  const spec = VEHICLES[car.typeId];
  const at = car.location;
  let st = driven.get(car.id);
  if (!st) {
    st = { car, speed: 0, yaw: car.getRotation().y, last: at, stuck: 0, steer: 0, siren: car.getProperty(SIREN_PROPERTY) === true };
    driven.set(car.id, st);
  }
  const input = heldInput.get(driver.id) ?? driver.inputInfo.getMovementVector();
  const throttle = Math.abs(input.y) < DEAD_ZONE ? 0 : clamp(input.y, -1, 1);
  const steer = Math.abs(input.x) < DEAD_ZONE ? 0 : clamp(input.x * STEER_SIGN, -1, 1);

  // Hit something? The car covered much less ground than its speed says.
  let f = heading(st.yaw);
  const covered = (at.x - st.last.x) * f.x + (at.z - st.last.z) * f.z;
  if (Math.abs(st.speed) > 0.05 && Math.abs(covered) < Math.abs(st.speed) * STUCK_RATIO) {
    if (++st.stuck >= STUCK_TICKS) {
      if (Math.abs(st.speed) * 20 >= BUMP_MIN_SPEED) car.dimension.playSound(BUMP_SOUND, at, { volume: 0.3, pitch: 1.6 });
      st.speed = 0;
      st.stuck = 0;
    }
  } else st.stuck = 0;
  st.last = at;

  // Speed: towards what the stick asks for.
  const slow = car.isInWater ? WATER_SPEED : 1;
  const target = (throttle > 0 ? spec.topSpeed : spec.reverseSpeed) * throttle * slow / 20;
  if (throttle === 0) st.speed = toward(st.speed, 0, spec.coast / 400);
  else if (st.speed !== 0 && Math.sign(st.speed) !== Math.sign(target)) st.speed = toward(st.speed, 0, spec.brake / 400);
  else st.speed = toward(st.speed, target, (Math.abs(target) > Math.abs(st.speed) ? spec.accel : spec.brake) / 400);

  // Steering: a turning circle, like a real car (no turning on the spot), wider when fast. Reversing steers the other way.
  let turn = 0;
  if (steer !== 0 && Math.abs(st.speed) > 0.002) {
    const perTick = Math.min((Math.abs(st.speed) / spec.turnRadius) * (180 / Math.PI), spec.maxTurn / 20);
    turn = -steer * Math.sign(st.speed) * perTick;
    const yaw = wrap(st.yaw + turn);
    // The nose or the tail would swing (further) into a wall: no turn. Turning away from one is always allowed.
    const swingsIn = (dir: 1 | -1): boolean => {
      const after = clearance(car, at, yaw, spec, dir, spec.halfLength);
      return after !== Infinity && after < clearance(car, at, st.yaw, spec, dir, spec.halfLength);
    };
    if (swingsIn(1) || swingsIn(-1)) turn = 0;
  }
  st.yaw = wrap(st.yaw + turn);
  f = heading(st.yaw);

  // Bumper: stop before the nose (or the tail, reversing) goes into a wall.
  if (st.speed !== 0) {
    const dir = st.speed > 0 ? 1 : -1;
    if (clearance(car, at, st.yaw, spec, dir, spec.halfLength + Math.abs(st.speed) + BUMPER_MARGIN) !== Infinity) {
      if (Math.abs(st.speed) * 20 >= BUMP_MIN_SPEED) car.dimension.playSound(BUMP_SOUND, at, { volume: 0.3, pitch: 1.6 });
      st.speed = 0;
    }
  }

  car.setRotation({ x: 0, y: st.yaw });
  setVelocity(car, f.x * st.speed, f.z * st.speed);

  const shown = steer > 0.3 ? 1 : steer < -0.3 ? -1 : 0;
  if (shown !== st.steer) {
    st.steer = shown;
    car.setProperty(STEER_PROPERTY, shown);
  }
  if (st.siren && system.currentTick % SIREN_TICKS === 0)
    car.dimension.playSound(SIREN_SOUND, at, { pitch: SIREN_PITCHES[Math.floor(system.currentTick / SIREN_TICKS) % SIREN_PITCHES.length], volume: SIREN_VOLUME });
  if (system.currentTick % LIGHT_CHECK_TICKS === 0) headlights(st, at);
}

/** The driver got out (or the car is gone): it rolls to a stop by itself; put the wheels straight and the light out. */
function park(st: Driving): void {
  removeLight(st);
  if (st.car.isValid && st.steer !== 0) st.car.setProperty(STEER_PROPERTY, 0);
}

function tick(): void {
  const seen = new Set<string>();
  for (const player of world.getAllPlayers()) {
    safe("driving", () => {
      const car = drivenBy(player);
      if (!car) return;
      seen.add(car.id);
      drive(car, player);
    });
  }
  for (const [id, st] of driven) {
    if (seen.has(id)) continue;
    driven.delete(id);
    safe("parking", () => park(st));
  }
}

// ===== headlights =====
function isNight(): boolean {
  const t = world.getTimeOfDay();
  return t >= NIGHT_START && t <= NIGHT_END;
}
function removeLight(st: Driving): void {
  const { light, lightDimension } = st;
  st.light = undefined;
  if (!light || !lightDimension) return;
  try {
    const block = lightDimension.getBlock(light);
    if (block?.typeId === LIGHT_BLOCK) block.setType("minecraft:air");
  } catch {
    // Unloaded: the light block removes itself on its next tick.
  }
}
function headlights(st: Driving, at: Vector3): void {
  if (!isNight()) return removeLight(st);
  const spot = { x: Math.floor(at.x), y: Math.floor(at.y + 1), z: Math.floor(at.z) };
  if (st.light && st.lightDimension?.id === st.car.dimension.id) {
    const d = Math.hypot(spot.x - st.light.x, spot.y - st.light.y, spot.z - st.light.z);
    if (d < LIGHT_MOVE_DISTANCE) return;
  }
  const block = st.car.dimension.getBlock(spot);
  if (!block?.isAir) return; // under water or inside something: keep the old light until there is room
  removeLight(st);
  block.setType(LIGHT_BLOCK);
  st.light = spot;
  st.lightDimension = st.car.dimension;
}
/** The light block's own tick: gone unless a car with someone in it is near (covers reloads, crashes and lost script state). */
function lightTick(block: { dimension: Dimension; center(): Vector3; setType(id: string): void }): void {
  const near = block.dimension.getEntities({ families: ["furn_car"], location: block.center(), maxDistance: LIGHT_KEEP_DISTANCE });
  const used = isNight() && near.some((car) => (car.getComponent("minecraft:rideable")?.getRiders().length ?? 0) > 0);
  if (!used) block.setType("minecraft:air");
}

// ===== horn, siren, jingle =====
function playNotes(car: Entity, notes: Note[]): void {
  for (const [at, sound, pitch, volume] of notes)
    system.runTimeout(() => {
      if (car.isValid) car.dimension.playSound(sound, car.location, { pitch, volume });
    }, at);
}
function honk(car: Entity): void {
  const now = system.currentTick;
  if (now - (lastHonk.get(car.id) ?? -1000) < HORN_COOLDOWN_TICKS) return;
  lastHonk.set(car.id, now);
  const horn = VEHICLES[car.typeId].horn;
  if (horn === "siren") {
    const on = car.getProperty(SIREN_PROPERTY) !== true;
    car.setProperty(SIREN_PROPERTY, on);
    const st = driven.get(car.id);
    if (st) st.siren = on;
    car.dimension.playSound("random.click", car.location);
  } else if (horn === "jingle") {
    // A honk while it plays stops it; the next one starts it again.
    const playing = jingles.get(car.id);
    jingles.delete(car.id);
    if (playing !== undefined && now < playing) return;
    let at = 0;
    const end = now + JINGLE.reduce((sum, [, beats]) => sum + beats, 0) * JINGLE_BEAT_TICKS;
    jingles.set(car.id, end);
    for (const [semitone, beats] of JINGLE) {
      system.runTimeout(() => {
        if (car.isValid && jingles.get(car.id) === end) car.dimension.playSound(JINGLE_SOUND, car.location, { pitch: 2 ** (semitone / 12), volume: JINGLE_VOLUME });
      }, at);
      at += beats * JINGLE_BEAT_TICKS;
    }
  } else playNotes(car, HORN_NOTES[horn]);
}

// ===== car key =====
function spawnItemOf(car: Entity): string {
  const colours = VEHICLES[car.typeId].colours;
  if (!colours) return car.typeId;
  const variant = car.getComponent("minecraft:variant")?.value ?? 0;
  return `${car.typeId}_${colours[variant] ?? colours[0]}`;
}
const holdsKey = (player: Player): boolean => player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId === CAR_KEY;

function pickUp(car: Entity, by?: Player): void {
  if (!car.isValid || !VEHICLES[car.typeId]) return;
  const player = by ?? car.dimension.getPlayers({ location: car.location, maxDistance: KEY_REACH, closest: 4 }).find(holdsKey);
  if (!player) return;
  if ((car.getComponent("minecraft:rideable")?.getRiders().length ?? 0) > 0) {
    player.onScreenDisplay.setActionBar(CAR_BUSY_MESSAGE);
    return;
  }
  const item = spawnItemOf(car);
  const at = car.location;
  const st = driven.get(car.id);
  if (st) {
    driven.delete(car.id);
    park(st);
  }
  car.remove();
  // `give`, not container.addItem: an item added by script can stay invisible until the world is reopened.
  player.runCommand(`give @s ${item} 1`);
  player.dimension.playSound(PICK_UP_SOUND, at);
}

export function registerCars(): void {
  system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("furn:car_light", {
      onTick: ({ block }) => safe("car light", () => lightTick(block)),
    });
  });
  system.runInterval(tick, 1);

  world.afterEvents.playerButtonInput.subscribe(({ player, button, newButtonState }) => {
    if (button !== InputButton.Jump || newButtonState !== ButtonState.Pressed) return;
    safe("horn", () => {
      const car = drivenBy(player);
      if (car) honk(car);
    });
  });

  // A second horn for touch players, in case the jump button is hard to reach: use the Car Key while driving.
  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (itemStack.typeId !== CAR_KEY) return;
    safe("horn", () => {
      const car = drivenBy(source);
      if (car) honk(car);
    });
  });

  // The key: the car's minecraft:interact fires furn:pick_up when someone holding a key taps it...
  world.afterEvents.dataDrivenEntityTrigger.subscribe(({ entity, eventId }) => {
    if (eventId === PICK_UP_EVENT) safe("car key", () => pickUp(entity));
  });
  // ...and if the game offers "ride" first instead, catch the tap here.
  world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (event.itemStack?.typeId !== CAR_KEY || !VEHICLES[event.target.typeId]) return;
    event.cancel = true;
    const { target, player } = event;
    system.run(() => safe("car key", () => pickUp(target, player)));
  });
  // Hitting a car: nothing breaks it, so the key picks it up on a hit too, and without the key a hint says how.
  world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
    if (!(damagingEntity instanceof Player) || !VEHICLES[hitEntity.typeId]) return;
    safe("car hit", () => {
      if (holdsKey(damagingEntity)) pickUp(hitEntity, damagingEntity);
      else damagingEntity.onScreenDisplay.setActionBar(CAR_HIT_MESSAGE);
    });
  });

  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message, sourceEntity }) => {
      if (!(sourceEntity instanceof Player)) return;
      if (id === INPUT_EVENT) {
        const [x, y] = message.trim().split(/\s+/).map(Number);
        if (Number.isFinite(x) && Number.isFinite(y)) heldInput.set(sourceEntity.id, { x, y });
        else heldInput.delete(sourceEntity.id);
      } else if (id === HORN_EVENT) {
        const car = drivenBy(sourceEntity);
        if (car) safe("horn", () => honk(car));
      }
    },
    { namespaces: ["furn"] },
  );
  world.afterEvents.playerLeave.subscribe(({ playerId }) => heldInput.delete(playerId));
}
