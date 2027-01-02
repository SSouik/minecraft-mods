// The townspeople of Cooper City Life (the furn:townsperson entity lives in ../../Cooper-City-Life/packs).
// Core runs this, like every other furn: behaviour, so Cooper City Life needs no script of its own.
// With Cooper City Life turned off there are no townspeople and nothing here ever runs.
import { EntityTypes, system, world, type Block, type Dimension, type Entity, type Player, type Vector3 } from "@minecraft/server";
import { LOOKS_BY_GENDER, type Gender } from "./blueprints/index.js";
import { parsePens } from "./pens.js";
import { isWalking, registerWalking, stopWalking } from "./walking.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
export const TOWNSPERSON = "furn:townsperson";
/**
 * The job of a townsperson: an entity property (see the entity JSON). Read it with jobOf(), set it with setJob().
 * For now a job is an outfit (the render controller reads the property; every job has one) and what they say
 * when tapped (JOB_LINES).
 * What they do all day (deliver mail, patrol, sell) comes with the jobs PR.
 */
export const JOB_PROPERTY = "furn:job";
export const JOBS = ["none", "farmer", "barista", "grocer", "mail_carrier", "doctor", "teacher", "police", "firefighter", "banker", "attendant", "receptionist"] as const;
/** Kids are townspeople with this property on (the entity's furn:kid component group makes them small and quick). They have no job. */
export const KID_PROPERTY = "furn:kid";
export type Job = (typeof JOBS)[number];
/**
 * First names for new townspeople (one is picked on spawn; a name tag changes it). Friendly, short, made up for nobody
 * in particular. Girls' and women's names, boys' and men's names: a House Kit's woman or girl gets one of the first.
 */
const GIRL_NAMES = [
  "Maya", "Zoe", "Ruby", "Ivy", "Lily", "Ava", "Nora", "Luna", "Rosa", "Mia", "Ella", "Nina",
  "Emma", "Tess", "Cora", "Wren", "Priya", "Sofia", "Amara", "Freya", "Elsa", "Pippa", "Dot", "Fern",
];
const BOY_NAMES = [
  "Leo", "Sam", "Max", "Noah", "Finn", "Theo", "Eli", "Jack", "Omar", "Hugo", "Kai", "Otis",
  "Remy", "Milo", "Abel", "Jude", "Mateo", "Kenji", "Diego", "Tariq", "Bo", "Gus", "Ned", "Walt",
];
const NAMES = [...GIRL_NAMES, ...BOY_NAMES];
/** What a townsperson says when tapped; {name} is its name. One is picked at random, never the same twice in a row for a player. */
const LINES = [
  "Hi, I'm {name}! Nice day in Cooper City.",
  "Hello! {name} here. Have you built anything new today?",
  "Oh, hello! My name is {name}. What's yours?",
  "{name} says hi! I love what you did with the town.",
  "I'm {name}. I'm going for a walk. Want to come?",
  "Hey there! {name} waves at you. Have a great day!",
  "Good to see you! I'm {name}. Is that a new house over there?",
  "Hi hi! It's me, {name}. I heard there will be shops here soon!",
];
/** What a kid says when tapped. */
const KID_LINES = [
  "I'm {name}! Wanna play tag?",
  "Hi! I'm {name}. Bet you can't catch me!",
  "{name} found a really cool rock today. Wanna see?",
  "I'm {name}! Is there a playground here yet?",
  "Hello! {name} is six and three quarters. How old are you?",
  "{name} wants ice cream. Do you have ice cream?",
];
/** What somebody with a job says when tapped, instead of LINES. */
const JOB_LINES: Record<Exclude<Job, "none">, readonly string[]> = {
  farmer: ["Howdy! Farmer {name} here. The carrots are coming up nicely!", "I'm {name}. Up with the chickens every morning!"],
  barista: ["Hi, I'm {name}! One hot cocoa, coming right up!", "{name} here. Smell that? Fresh from the coffee machine!"],
  grocer: ["Welcome! I'm {name}. Fresh apples today!", "{name} here. Need anything from the shop?"],
  mail_carrier: ["Mail's here! I'm {name}. Any letters for Cooper City?", "I'm {name}. Rain or shine, the mail gets through!", "{name} here. I have a parcel for... hmm, is this your house?"],
  doctor: ["Dr. {name} here. An apple a day!", "I'm Dr. {name}. Say aaah! You look very healthy.", "Dr. {name} says: wash your hands and eat your veggies!"],
  teacher: ["Good morning, class! I'm {name}.", "I'm {name}, the teacher. What did you learn today?", "{name} here. Reading is my favourite. What's yours?"],
  police: ["I'm Officer {name}. Keeping Cooper City safe!", "Officer {name} here. Look both ways before you cross!", "All quiet today. Officer {name} says hello!"],
  firefighter: ["Firefighter {name}, ready to help!", "I'm {name}. Our fire truck is the shiniest in town!", "{name} here. Remember: never play with fire!"],
  banker: ["Welcome to the bank! I'm {name}. Your coins are safe with us.", "{name} here. The vault is locked up tight!", "I'm {name}, the banker. Saving a little every day adds up!"],
  attendant: ["Hi, I'm {name}! Fill up and grab a snack.", "{name} here. The pumps are ready, drive right in!", "I'm {name}, the attendant. Drive safe out there!"],
  receptionist: ["Welcome to the Cooper City Hotel! I'm {name}.", "{name} here. Your room is up the stairs, sleep well!", "I'm {name}, at the front desk. Breakfast is at sunrise!"],
};
/** What a townsperson says when it is waved goodbye (the Wave Goodbye item), before it goes. */
const GOODBYE_LINES = [
  "Bye bye! {name} is off on a new adventure.",
  "{name} waves goodbye. See you around, Cooper City!",
  "Time to go! {name} had a lovely time here. Bye!",
  "Goodbye, friends! {name} is moving to another town.",
];
/** Tag on a townsperson that has spoken: this plus "kid", "none" or its job (whose lines it used last). */
const SPOKE_TAG = "furn_spoke_";
/** A townsperson without a name (a name tag that was wiped) calls itself this. */
const NO_NAME = "your neighbour";
/** Colour of the name in the chat line (a Minecraft colour code). */
const NAME_COLOUR = "§e";
/** Ticks before the same player gets another line (20 = 1 second), so holding the button doesn't fill the chat. */
const TALK_COOLDOWN_TICKS = 20;
/** The entity event a tap runs (minecraft:interact in the entity JSON; a tap with a name tag names it instead). */
const TALK_EVENT = "furn:talk";
/** A tap is matched to that event for this many ticks; after that the nearest player within TALK_REACH blocks is answered. */
const TAP_MEMORY_TICKS = 2;
const TALK_REACH = 8;
/** Everybody within this many blocks of the townsperson reads what it says. */
export const CHAT_RANGE = 16;
/** The entity event the Wave Goodbye item runs (it also starts the wave: the furn:waving property). */
const GOODBYE_EVENT = "furn:goodbye";
/** How long a townsperson waves before it goes (ticks), and what its going looks and sounds like. */
const GOODBYE_WAVE_TICKS = 30;
const GOODBYE_PARTICLE = "minecraft:large_explosion";
const GOODBYE_SOUND = "random.pop";
/**
 * Cooper City Building's front doors. A townsperson walking at a closed one opens it, walks through and it closes
 * behind them. The game's pathfinder only knows its own doors and takes a custom block with any collision for a
 * wall. So the open door has no collision (the block JSON), which lets them plan a way through a door that is open;
 * a closed one they only meet when they happen to walk at it, and then this script opens it and walks them straight
 * through the doorway (a steady push each tick, facing forward; never a teleport). Stable scripts can't give a mob
 * a place to walk to, and minecraft:behavior.move_to_block starts late or not at all (measured), so it isn't used.
 */
const DOOR_PREFIX = "furn:front_door_";
const DOOR_OPEN_STATE = "furn:open";
const DOOR_CELL_STATE = "furn:cell";
/** How often the townspeople are checked for a door ahead (ticks), and only those walking at least this fast (blocks a tick). */
const DOOR_CHECK_TICKS = 5;
const DOOR_MIN_SPEED = 0.02;
/** How far ahead of a walking townsperson a door is noticed (blocks). */
const DOOR_LOOK_AHEAD = [0.8, 1.6];
/** A door a townsperson opened closes this many ticks after the last townsperson within DOOR_NEAR blocks of its middle (in the doorway) left. */
const DOOR_CLOSE_AFTER_TICKS = 20;
const DOOR_NEAR = 0.9;
/** Walking through: speed (blocks a tick), how far past the middle of the door it goes (blocks), and when it gives up (ticks). */
const DOOR_WALK_SPEED = 0.1;
const DOOR_WALK_PAST = 1.4;
const DOOR_WALK_TICKS = 60;
/** How hard it is pulled back to the middle of the doorway (part of its sideways distance, each tick). */
const DOOR_WALK_CENTRING = 0.15;
/** Shown above the head and heard when a townsperson says hello. */
const TALK_PARTICLE = "minecraft:heart_particle";
const TALK_SOUND = "random.pop";
/** A new townsperson avoids the names of the others within this many blocks, when it can. */
const UNIQUE_NAME_RANGE = 48;
/**
 * Workers for the build kits (Cooper City Town; buildkits.ts sends this script event when a building is finished).
 * The message is JSON: { blueprint, dimension, kit: {x,y,z}, facing, job, worker: {x,y,z} }: job is one of JOBS
 * ("none" for a house: somebody moves in) and worker the block they stand in. One townsperson is spawned there,
 * once per building: buildings that got theirs are remembered in a world dynamic property (dimension + kit place),
 * the newest MAX_STAFFED_BUILDINGS of them, so building on the same spot again, or waving the worker goodbye,
 * never brings a second one. The worker remembers its building (WORKPLACE_PROPERTY).
 *
 * When a kit building comes down (Town's Wrecking Ball) Town sends KIT_REMOVED_EVENT, JSON:
 * { blueprint, dimension, kit: {x,y,z}, facing }, the same dimension and kit place, so the same building key.
 * The building is forgotten (building there again brings a new worker) and its worker moves out: it says
 * MOVING_OUT_LINE, waves and is gone in a puff, like after the Wave Goodbye item.
 * A worker in a chunk that isn't loaded can't be found then. So every worker carries its building's key and its
 * number (WORKER_NUMBER_PROPERTY: workers are numbered 1, 2, 3, ... as they move in), and a building whose worker
 * wasn't found is put on a "moved out" list (MOVED_OUT_PROPERTY) as [key, the newest worker number of that moment].
 * The check that keeps workers at work sees every loaded townsperson every WORK_CHECK_TICKS: a worker of a
 * building on that list with a number up to the listed one moves out then. A worker who moved into a building
 * built there again has a higher number and stays. One entry per building, the newest MAX_MOVED_OUT of them.
 * Entries are not dropped when a worker goes (the worker may have been waved goodbye long before, and a spot
 * built and knocked down twice can have two workers waiting): they fall off the end of the list.
 * Workers that moved in before this was added carry no key: they stay when their building comes down.
 */
const KIT_BUILT_EVENT = "furn:kit_built";
const KIT_REMOVED_EVENT = "furn:kit_removed";
const STAFFED_PROPERTY = "furn:staffed_buildings";
const MAX_STAFFED_BUILDINGS = 500;
/** World dynamic properties: the number of the newest worker, and the buildings that came down while their worker wasn't loaded. */
const WORKER_COUNT_PROPERTY = "furn:worker_count";
const MOVED_OUT_PROPERTY = "furn:moved_out_buildings";
const MAX_MOVED_OUT = 200;
/** What a worker says when its building comes down, before it goes; {name} is its name. */
const MOVING_OUT_LINE = "{name} is moving out. Bye!";
/** The entity property that makes a townsperson wave (the Wave Goodbye item's event sets it too). */
const WAVING_PROPERTY = "furn:waving";
/** On a worker (entity dynamic properties): the place it works (or lives) and the dimension of it. */
export const WORK_SPOT_PROPERTY = "furn:work_spot";
const WORK_DIMENSION_PROPERTY = "furn:work_dimension";
/** On a worker (entity dynamic properties): its building's key (dimension and kit place) and its number. */
const BUILDING_PROPERTY = "furn:building";
const WORKER_NUMBER_PROPERTY = "furn:worker_number";
/** On a worker too: its building, the JSON `{ blueprint, dimension, kit, facing }` of the furn:kit_built message
 *  (what the job does there is the job's own file: farmer.ts reads the farm's fields from it). */
export const WORKPLACE_PROPERTY = "furn:workplace";
/**
 * On a townsperson who lives in a kit's house (entity dynamic property): that house's key (dimension and kit place,
 * as BUILDING_PROPERTY). Read it with homeOf(). For now only the House Kit's residents have one (2026-12-28); jobs will
 * give workers a home as well. A house built with the House Kit's options (`options` in the built event) gets
 * `options.people` townspeople (`options.kids` of them kids); 0: the players live there.
 */
const HOME_PROPERTY = "furn:home";
/**
 * Workers stay at their job. Every WORK_CHECK_TICKS each one's distance from its work spot is looked at:
 * further than WORK_RANGE blocks and no player within WORK_SEEN_RANGE blocks of it or of its work spot: it is put
 * back (nobody sees the jump); further than WORK_FAR_RANGE (or in another dimension): put back whoever is looking.
 * In between it is left alone, and the entity's own home (where it spawned, 24 blocks) walks it back.
 * Stable scripts can't tell a mob where to walk, so putting back is a teleport.
 * Somebody on a script walk (walking.ts: walkTo) is left alone until the walk is over.
 */
const WORK_CHECK_TICKS = 40;
const WORK_RANGE = 10;
const WORK_SEEN_RANGE = 24;
const WORK_FAR_RANGE = 24;

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] townspeople ${label}: ${String(err)}`);
  }
}

/**
 * For the rest of Core that keeps track of who lives in town (the mayor's census, mayor.ts):
 * `seen` when a townsperson spawns, is loaded again with its chunk or gets a job; `gone` (its entity id) when it
 * leaves for good through this script (the Wave Goodbye item, moving out). A townsperson that dies is not reported
 * here (world.afterEvents.entityDie says so), and one that is only unloaded is not gone.
 */
export interface TownspeopleWatcher {
  seen?(person: Entity): void;
  gone?(id: string): void;
}
const watchers: TownspeopleWatcher[] = [];
export function watchTownspeople(watcher: TownspeopleWatcher): void {
  watchers.push(watcher);
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** The job of a townsperson ("none": an everyday neighbour, and every kid). */
export function jobOf(person: Entity): Job {
  const job = person.getProperty(JOB_PROPERTY);
  return (JOBS as readonly unknown[]).includes(job) && !isKid(person) ? (job as Job) : "none";
}
/** A kid? */
export function isKid(person: Entity): boolean {
  return person.getProperty(KID_PROPERTY) === true;
}
/**
 * Gives a townsperson a job (or "none" to take it away): its outfit and its lines follow by themselves.
 * Kids don't take jobs: returns false and changes nothing. The jobs PR starts and stops the job's behaviour here.
 */
export function setJob(person: Entity, job: Job): boolean {
  if (isKid(person)) return false;
  person.setProperty(JOB_PROPERTY, job);
  for (const watcher of watchers) watcher.seen?.(person);
  return true;
}
/** A townsperson's name the way it is written in chat. */
export const nameOf = (person: Entity): string => `${NAME_COLOUR}${person.nameTag || NO_NAME}§r`;
/**
 * Workers that are away from their work on purpose (a farmer taking crops to the store, farmer.ts; an outing of daily.ts): keepWorkersAtWork
 * leaves them alone. By entity id; in memory only, so nobody stays "away" after the world was closed.
 */
export const workersOnErrand = new Set<string>();
/** Is this townsperson waving goodbye (about to go)? */
export const isLeaving = (person: Entity): boolean => leaving.has(person.id);

/** Whose lines a townsperson speaks: "kid", its job, or "none" (LINES). */
function voiceOf(person: Entity): Job | "kid" {
  return isKid(person) ? "kid" : jobOf(person);
}

/** A first name, different from the townspeople nearby when there are names left. */
function newName(person: Entity, gender?: Gender): string {
  const names = gender === "w" || gender === "g" ? GIRL_NAMES : gender === "m" || gender === "b" ? BOY_NAMES : NAMES;
  const taken = new Set(person.dimension.getEntities({ type: TOWNSPERSON, location: person.location, maxDistance: UNIQUE_NAME_RANGE }).map((e) => e.nameTag));
  const free = names.filter((n) => !taken.has(n));
  return pick(free.length > 0 ? free : names);
}

/** A house's resident gets a look of their gender (the entity's furn:look_<n> and furn:kid_look_<n> events) and a name to match. */
function giveGender(person: Entity, gender: Gender): void {
  const look = pick(LOOKS_BY_GENDER[gender]);
  person.triggerEvent(gender === "b" || gender === "g" ? `furn:kid_look_${look}` : `furn:look_${look}`);
  person.nameTag = newName(person, gender);
}

/** A townsperson that spawns without a name gets one (an egg or /summon with a name keeps it). */
function nameNewcomer(person: Entity): void {
  if (!person.isValid || person.typeId !== TOWNSPERSON || person.nameTag) return;
  person.nameTag = newName(person);
}

/** Per player: when they were last spoken to, and which line it was. */
const lastTalk = new Map<string, { tick: number; line: number }>();

/** What the townsperson says to this player. */
function nextLine(player: Player, person: Entity): string {
  const voice = voiceOf(person);
  const lines = voice === "kid" ? KID_LINES : voice === "none" ? LINES : JOB_LINES[voice];
  const last = lastTalk.get(player.id)?.line ?? -1;
  let line = Math.floor(Math.random() * lines.length);
  if (line === last) line = (line + 1) % lines.length;
  lastTalk.set(player.id, { tick: system.currentTick, line });
  // Chat can't be read by a script, so the townsperson also carries a tag saying whose lines it last spoke (for the GameTests).
  for (const tag of person.getTags()) if (tag.startsWith(SPOKE_TAG)) person.removeTag(tag);
  person.addTag(SPOKE_TAG + voice);
  return lines[line]!.replaceAll("{name}", nameOf(person));
}

/** Everybody near the townsperson reads the line. */
export function say(person: Entity, line: string): void {
  for (const listener of person.dimension.getPlayers({ location: person.location, maxDistance: CHAT_RANGE })) listener.sendMessage(line);
}

/** A tap: the townsperson says a line (in chat, to everybody near), turns to the player, and a heart pops up. */
function talk(person: Entity, player: Player): void {
  // Somebody else answers this tap instead (a shopkeeper at work opens the shop: shops.ts).
  if (tapAnswers.some((answer) => answer(person, player))) return;
  const last = lastTalk.get(player.id);
  if (last && system.currentTick - last.tick < TALK_COOLDOWN_TICKS) return;
  say(person, nextLine(player, person));
  person.teleport(person.location, { facingLocation: player.getHeadLocation() });
  const { x, y, z } = person.getHeadLocation();
  safe("hello effects", () => {
    person.dimension.spawnParticle(TALK_PARTICLE, { x, y: y + 0.6, z });
    person.dimension.playSound(TALK_SOUND, { x, y, z });
  });
}

/** Townspeople that are waving goodbye, so a second wave doesn't start again. */
const leaving = new Set<string>();

/**
 * The Wave Goodbye item: the townsperson says goodbye, waves for a moment (the entity's furn:waving property), then is gone in a puff. No drops.
 * A worker whose building came down goes the same way, with its own line and nobody to turn to.
 */
function goodbye(person: Entity, player: Player | undefined, line: string = pick(GOODBYE_LINES)): void {
  if (leaving.has(person.id)) return;
  leaving.add(person.id);
  stopWalking(person); // it stands still to wave
  const id = person.id;
  say(person, line.replaceAll("{name}", `${NAME_COLOUR}${person.nameTag || NO_NAME}§r`));
  person.addEffect("slowness", GOODBYE_WAVE_TICKS + 20, { amplifier: 255, showParticles: false });
  if (player) person.teleport(person.location, { facingLocation: player.getHeadLocation() });
  system.runTimeout(() => {
    leaving.delete(id);
    safe("goodbye", () => {
      if (!person.isValid) return;
      const { x, y, z } = person.location;
      const dimension = person.dimension;
      for (const watcher of watchers) watcher.gone?.(id);
      person.remove();
      safe("goodbye effects", () => {
        dimension.spawnParticle(GOODBYE_PARTICLE, { x, y: y + 1, z });
        dimension.playSound(GOODBYE_SOUND, { x, y: y + 1, z });
      });
    });
  }, GOODBYE_WAVE_TICKS);
}

// ===== Front doors =====
/** Doors a townsperson opened (by the place of the bottom half), to close them again. */
const openedDoors = new Map<string, { dimension: Dimension; at: Vector3; lastNear: number; opener: string }>();
/** Townspeople on their way through a door: the middle of the door, which way (a unit step along x or z), and the tick they give up. */
const walkingThrough = new Map<string, { person: Entity; from: Vector3; dx: number; dz: number; until: number }>();
const isDoor = (block: Block | undefined): block is Block => block !== undefined && block.typeId.startsWith(DOOR_PREFIX);
const doorOpen = (door: Block): boolean => door.permutation.getState(DOOR_OPEN_STATE as never) === (1 as never);
const doorKey = (door: Block): string => `${door.dimension.id} ${door.x} ${door.y} ${door.z}`;
/** main.ts's door toggle (TownspeopleHooks), from registerTownspeople(). */
let toggleFrontDoor: ((door: Block) => void) | undefined;

/**
 * A front door on somebody's way (walking.ts calls this for the doors just ahead of a script walk, every tick it
 * is near one): a closed one is opened, and a door a townsperson opened stays open while this keeps being called.
 * `block` is either half of the door. It closes behind them like every door a townsperson opened (closeDoorsBehind).
 */
export function openDoorFor(person: Entity, block: Block): void {
  if (!isDoor(block) || !toggleFrontDoor) return;
  const door = block.permutation.getState(DOOR_CELL_STATE as never) === (1 as never) ? block.below() : block;
  if (!isDoor(door)) return;
  const key = doorKey(door);
  const now = system.currentTick;
  if (!doorOpen(door)) {
    toggleFrontDoor(door);
    openedDoors.set(key, { dimension: door.dimension, at: door.location, lastNear: now, opener: person.id });
    return;
  }
  // Already open: one a townsperson opened is held open; one a player left open is none of our business.
  const opened = openedDoors.get(key);
  if (opened) opened.lastNear = now;
}

/** A walking townsperson with a closed front door ahead, across its way: open it and walk through. */
function useDoorAhead(person: Entity, toggleDoor: (door: Block) => void): void {
  const now = system.currentTick;
  // Somebody on a script walk opens its own doors (walking.ts), and must not be pushed straight through one.
  if (walkingThrough.has(person.id) || leaving.has(person.id) || isWalking(person)) return;
  const v = person.getVelocity();
  const speed = Math.hypot(v.x, v.z);
  if (speed < DOOR_MIN_SPEED) return;
  const { x, y, z } = person.location;
  for (const ahead of DOOR_LOOK_AHEAD) {
    const found = person.dimension.getBlock({ x: x + (v.x / speed) * ahead, y: y + 0.5, z: z + (v.z / speed) * ahead });
    if (!isDoor(found)) continue;
    const door = found.permutation.getState(DOOR_CELL_STATE as never) === (1 as never) ? found.below() : found;
    if (!isDoor(door) || doorOpen(door)) return;
    // The way through: across the door (a door facing north or south is walked through along z).
    const facing = String(door.permutation.getState("minecraft:cardinal_direction" as never));
    const alongZ = facing === "north" || facing === "south";
    if (Math.abs(alongZ ? v.z : v.x) < speed * 0.5) return;
    const centre = door.center();
    toggleDoor(door);
    openedDoors.set(doorKey(door), { dimension: door.dimension, at: door.location, lastNear: now, opener: person.id });
    walkingThrough.set(person.id, {
      person,
      from: centre,
      dx: alongZ ? 0 : Math.sign(centre.x - x),
      dz: alongZ ? Math.sign(centre.z - z) : 0,
      until: now + DOOR_WALK_TICKS,
    });
    return;
  }
}

/** Every tick, and only while somebody is in a doorway: keep them walking straight through the door they opened. */
function walkThroughDoors(): void {
  if (walkingThrough.size === 0) return;
  const now = system.currentTick;
  for (const [id, walk] of walkingThrough) {
    safe("door walk", () => {
      const { person, from, dx, dz } = walk;
      if (!person.isValid || now >= walk.until || leaving.has(id) || isWalking(person)) return void walkingThrough.delete(id);
      const { x, z } = person.location;
      if ((x - from.x) * dx + (z - from.z) * dz >= DOOR_WALK_PAST) return void walkingThrough.delete(id); // through
      // Forward at walking speed, and back to the middle of the doorway; the push is what its own speed lacks.
      const v = person.getVelocity();
      const wantX = dx * DOOR_WALK_SPEED + (dx === 0 ? (from.x - x) * DOOR_WALK_CENTRING : 0);
      const wantZ = dz * DOOR_WALK_SPEED + (dz === 0 ? (from.z - z) * DOOR_WALK_CENTRING : 0);
      person.applyImpulse({ x: wantX - v.x, y: 0, z: wantZ - v.z });
      person.setRotation({ x: 0, y: (Math.atan2(-dx, dz) * 180) / Math.PI });
    });
  }
}

/** Doors the townspeople opened close once nobody is in the doorway any more. A door a player closed or broke is forgotten. */
function closeDoorsBehind(toggleDoor: (door: Block) => void): void {
  const now = system.currentTick;
  for (const [key, opened] of openedDoors) {
    safe("door close", () => {
      const door = opened.dimension.getBlock(opened.at);
      if (!door) return; // not loaded right now
      if (!isDoor(door) || !doorOpen(door)) return void openedDoors.delete(key);
      // Open while the townsperson that opened it is still on its way through, and while anybody stands in the doorway.
      if (walkingThrough.has(opened.opener) || opened.dimension.getEntities({ type: TOWNSPERSON, location: door.center(), maxDistance: DOOR_NEAR }).length > 0) opened.lastNear = now;
      else if (now - opened.lastNear >= DOOR_CLOSE_AFTER_TICKS) {
        toggleDoor(door);
        openedDoors.delete(key);
      }
    });
  }
}

function doorTick(toggleDoor: (door: Block) => void): void {
  for (const id of ["overworld", "nether", "the_end"]) {
    safe("doors", () => {
      for (const person of world.getDimension(id).getEntities({ type: TOWNSPERSON })) safe("door ahead", () => useDoorAhead(person, toggleDoor));
    });
  }
  closeDoorsBehind(toggleDoor);
}

/**
 * Other parts of Core that answer a tap on a townsperson instead of the hello (shops.ts: a shopkeeper at work opens
 * the shop). An answer returns true when it took the tap; the first one that does wins, and then nothing is said.
 */
type TapAnswer = (person: Entity, player: Player) => boolean;
const tapAnswers: TapAnswer[] = [];
export function answerTaps(answer: TapAnswer): void {
  tapAnswers.push(answer);
}

/**
 * Is this townsperson a worker of a build kit, at work right now: it has a work spot (it came with a kit building)
 * and stands within WORK_RANGE of it, in that dimension, and isn't on its way out.
 */
export function isAtWork(person: Entity): boolean {
  if (!person.isValid || leaving.has(person.id)) return false;
  const spot = person.getDynamicProperty(WORK_SPOT_PROPERTY);
  if (!isVector(spot)) return false;
  if (String(person.getDynamicProperty(WORK_DIMENSION_PROPERTY) ?? person.dimension.id) !== person.dimension.id) return false;
  const at = person.location;
  return Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z) <= WORK_RANGE;
}

/** Who tapped which townsperson, and when (from the tap itself, just before the townsperson's own event). */
const lastTap = new Map<string, { player: Player; tick: number }>();

/** The player a townsperson answers: the one who just tapped it, else the nearest one within reach. */
function tapperOf(person: Entity): Player | undefined {
  const tap = lastTap.get(person.id);
  lastTap.delete(person.id);
  if (tap && tap.player.isValid && system.currentTick - tap.tick <= TAP_MEMORY_TICKS) return tap.player;
  return person.dimension.getPlayers({ location: person.location, maxDistance: TALK_REACH, closest: 1 })[0];
}

// ===== Workers of the build kits =====
const isVector = (v: unknown): v is Vector3 => typeof v === "object" && v !== null && (["x", "y", "z"] as const).every((k) => Number.isFinite((v as Record<string, unknown>)[k]));

/** The buildings that already got their worker (keys: dimension and kit place), oldest first. */
function staffedBuildings(): string[] {
  try {
    const list: unknown = JSON.parse(String(world.getDynamicProperty(STAFFED_PROPERTY) ?? "[]"));
    return Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

/** A house can have at most this many townspeople (the House Kit's: 4 grown-ups and 4 kids, at most 6 together; house-options.ts). */
const MAX_RESIDENTS = 6;

/**
 * A build kit finished a building: its worker moves in, once. A house built with the House Kit's options gets
 * `options.people` townspeople instead (none: the players live there), `options.kids` of them kids, all without a job; `options.genders` says
 * who each one is (m, w, b, g: a look and a name to match; anything else: any look).
 */
function kitBuilt(message: string): void {
  // Without Cooper City Life there are no townspeople: nothing happens, and nothing is remembered.
  if (!EntityTypes.get(TOWNSPERSON)) return;
  let built: { blueprint?: unknown; dimension?: unknown; kit?: unknown; facing?: unknown; job?: unknown; worker?: unknown; pens?: unknown; options?: { people?: unknown; kids?: unknown; genders?: unknown } };
  try {
    built = JSON.parse(message) as typeof built;
  } catch {
    return;
  }
  if (typeof built !== "object" || built === null || typeof built.dimension !== "string" || !isVector(built.kit) || !isVector(built.worker)) return;
  const whole = (n: unknown, max: number): number => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0);
  // Without options (every other kit, and a house built the old way): one townsperson.
  const chose = typeof built.options === "object" && built.options !== null;
  const people = chose ? whole(built.options!.people, MAX_RESIDENTS) : 1;
  const kids = chose ? whole(built.options!.kids, people) : 0;
  const genders = chose && typeof built.options!.genders === "string" ? built.options!.genders : "";
  // A house whose builder chose nobody: it is the players' own.
  if (people === 0) return;
  const key = `${built.dimension} ${Math.floor(built.kit.x)} ${Math.floor(built.kit.y)} ${Math.floor(built.kit.z)}`;
  const staffed = staffedBuildings();
  if (staffed.includes(key)) return;
  const count = world.getDynamicProperty(WORKER_COUNT_PROPERTY);
  const first = (typeof count === "number" ? count : 0) + 1;
  const job: Job = (JOBS as readonly unknown[]).includes(built.job) ? (built.job as Job) : "none";
  const dimension = world.getDimension(built.dimension);
  // The worker's block: they stand in the middle of it.
  const spot = { x: Math.floor(built.worker.x) + 0.5, y: Math.floor(built.worker.y), z: Math.floor(built.worker.z) + 0.5 };
  const home = typeof built.blueprint === "string" && built.blueprint.startsWith("house");
  // The grown-ups first, then the kids (the entity's furn:spawn_kid event makes a kid with a kid's look).
  const everyone = Array.from({ length: people }, (_, i) => (i < people - kids ? dimension.spawnEntity(TOWNSPERSON, spot) : dimension.spawnEntity(TOWNSPERSON, spot, { spawnEvent: "furn:spawn_kid" })));
  // Remembered as soon as somebody is there, so nothing below can make a second lot.
  world.setDynamicProperty(STAFFED_PROPERTY, JSON.stringify([...staffed, key].slice(-MAX_STAFFED_BUILDINGS)));
  world.setDynamicProperty(WORKER_COUNT_PROPERTY, first + people - 1);
  // An animal farm also says where its pens are (pens.ts): its farmer looks after the animals in them (rancher.ts).
  const pens = parsePens(built.pens);
  everyone.forEach((person, i) => {
    person.setDynamicProperty(BUILDING_PROPERTY, key);
    person.setDynamicProperty(WORKER_NUMBER_PROPERTY, first + i);
    // A wrong letter (a grown-up "b") is left out: that one gets any look, like a house without genders.
    const gender = genders[i];
    if (gender && (i < people - kids ? "mw" : "bg").includes(gender)) safe("resident look", () => giveGender(person, gender as Gender));
    nameNewcomer(person);
    // Kids have no job; a kit's worker has the building's.
    setJob(person, i < people - kids ? job : "none");
    person.setDynamicProperty(WORK_SPOT_PROPERTY, spot);
    person.setDynamicProperty(WORK_DIMENSION_PROPERTY, dimension.id);
    if (typeof built.blueprint === "string" && typeof built.facing === "string")
      person.setDynamicProperty(WORKPLACE_PROPERTY, JSON.stringify({ blueprint: built.blueprint, dimension: dimension.id, kit: built.kit, facing: built.facing, ...(pens.length > 0 ? { pens } : {}) }));
    if (home) person.setDynamicProperty(HOME_PROPERTY, key);
  });
}

/** The key (dimension and kit place) of the kit house a townsperson lives in, if any. */
export function homeOf(person: Entity): string | undefined {
  const home = person.getDynamicProperty(HOME_PROPERTY);
  return typeof home === "string" ? home : undefined;
}

/** Buildings that came down while their worker wasn't loaded: [key, the newest worker number then], oldest first. */
function movedOutBuildings(): [string, number][] {
  try {
    const list: unknown = JSON.parse(String(world.getDynamicProperty(MOVED_OUT_PROPERTY) ?? "[]"));
    return Array.isArray(list) ? list.filter((e): e is [string, number] => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "number") : [];
  } catch {
    return [];
  }
}

/** A worker whose building came down says so, waves and goes. */
function moveOut(person: Entity): void {
  // The wave is only for show: the townsperson goes either way.
  safe("moving out wave", () => person.setProperty(WAVING_PROPERTY, true));
  goodbye(person, undefined, MOVING_OUT_LINE);
}

/** A kit building came down: it is forgotten (building there again brings a new worker) and its worker moves out. */
function kitRemoved(message: string): void {
  let removed: { dimension?: unknown; kit?: unknown };
  try {
    removed = JSON.parse(message) as typeof removed;
  } catch {
    return;
  }
  if (typeof removed !== "object" || removed === null || typeof removed.dimension !== "string" || !isVector(removed.kit)) return;
  const key = `${removed.dimension} ${Math.floor(removed.kit.x)} ${Math.floor(removed.kit.y)} ${Math.floor(removed.kit.z)}`;
  const staffed = staffedBuildings();
  const known = staffed.includes(key);
  if (known) world.setDynamicProperty(STAFFED_PROPERTY, JSON.stringify(staffed.filter((k) => k !== key)));
  // Its worker, when it is loaded (wherever in that dimension it walked to).
  let workers: Entity[] = [];
  try {
    workers = world.getDimension(removed.dimension).getEntities({ type: TOWNSPERSON }).filter((p) => p.getDynamicProperty(BUILDING_PROPERTY) === key);
  } catch {
    // Not a dimension, or no townspeople (Cooper City Life is off): nobody to send off.
  }
  for (const worker of workers) moveOut(worker);
  // Not found (not loaded, or gone already): remembered, so the worker check sends it off when it is seen again.
  if (!known || workers.length > 0) return;
  const count = world.getDynamicProperty(WORKER_COUNT_PROPERTY);
  const entry: [string, number] = [key, typeof count === "number" ? count : 0];
  world.setDynamicProperty(MOVED_OUT_PROPERTY, JSON.stringify([...movedOutBuildings().filter(([k]) => k !== key), entry].slice(-MAX_MOVED_OUT)));
}

/** A worker seen again after its building came down while it wasn't loaded: it moves out now. True when it did. */
function movesOutLate(person: Entity, movedOut: readonly [string, number][]): boolean {
  if (movedOut.length === 0) return false;
  const key = person.getDynamicProperty(BUILDING_PROPERTY);
  const number = person.getDynamicProperty(WORKER_NUMBER_PROPERTY);
  if (typeof key !== "string" || typeof number !== "number") return false;
  // A worker with a higher number moved in after the building was built again: it stays.
  if (!movedOut.some(([k, upTo]) => k === key && number <= upTo)) return false;
  moveOut(person);
  return true;
}

/**
 * Every WORK_CHECK_TICKS: workers that strayed too far from their work spot are put back (see WORK_RANGE), and
 * workers whose building came down while they weren't loaded move out (see KIT_REMOVED_EVENT).
 */
function keepWorkersAtWork(): void {
  const movedOut = movedOutBuildings();
  for (const id of ["overworld", "nether", "the_end"]) {
    safe("workers", () => {
      for (const person of world.getDimension(id).getEntities({ type: TOWNSPERSON })) {
        safe("worker", () => {
          if (!leaving.has(person.id) && movesOutLate(person, movedOut)) return;
          const spot = person.getDynamicProperty(WORK_SPOT_PROPERTY);
          if (!isVector(spot) || leaving.has(person.id) || walkingThrough.has(person.id) || workersOnErrand.has(person.id) || isWalking(person)) return;
          const home = String(person.getDynamicProperty(WORK_DIMENSION_PROPERTY) ?? person.dimension.id);
          const at = person.location;
          const away = home === person.dimension.id ? Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z) : Infinity;
          if (away <= WORK_RANGE) return;
          if (away <= WORK_FAR_RANGE) {
            const watched = (where: Vector3): boolean => person.dimension.getPlayers({ location: where, maxDistance: WORK_SEEN_RANGE }).length > 0;
            if (watched(at) || watched(spot)) return;
          }
          // Not loaded right now: tryTeleport says no, and the next check tries again.
          person.tryTeleport(spot, { dimension: world.getDimension(home) });
        });
      }
    });
  }
}

/** What townspeople need from the rest of Core's script. */
export interface TownspeopleHooks {
  /** Opens or closes a Cooper City front door, both halves, with its sound: the same as a player's tap. */
  toggleDoor(door: Block): void;
}

/** Called once by main.ts. */
export function registerTownspeople(hooks: TownspeopleHooks): void {
  toggleFrontDoor = hooks.toggleDoor;
  // Walking somewhere on purpose (walking.ts) uses the same doors, so they close behind those walkers too.
  registerWalking({ useDoor: openDoorFor });
  world.afterEvents.entitySpawn.subscribe(({ entity }) =>
    safe("name", () => {
      nameNewcomer(entity);
      // Also when it is loaded again with its chunk: whoever counts the townspeople hears of it.
      if (entity.isValid && entity.typeId === TOWNSPERSON) for (const watcher of watchers) watcher.seen?.(entity);
    }),
  );
  // A tap runs the entity's own event furn:talk (its minecraft:interact component; not with a name tag in hand),
  // or furn:goodbye with the Wave Goodbye item.
  // That event doesn't say who tapped, so the tap is remembered here first.
  world.beforeEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    if (target.typeId === TOWNSPERSON) lastTap.set(target.id, { player, tick: system.currentTick });
  });
  world.afterEvents.dataDrivenEntityTrigger.subscribe(
    ({ entity, eventId }) =>
      safe("talk", () => {
        if (!entity.isValid) return;
        const player = tapperOf(entity);
        if (eventId === GOODBYE_EVENT) goodbye(entity, player);
        else if (eventId === TALK_EVENT && player) talk(entity, player);
      }),
    { entityTypes: [TOWNSPERSON], eventTypes: [TALK_EVENT, GOODBYE_EVENT] },
  );
  system.runInterval(() => doorTick(hooks.toggleDoor), DOOR_CHECK_TICKS);
  system.runInterval(walkThroughDoors, 1);
  // Build kits (Cooper City Town) say when a building is finished: its worker moves in and stays near it.
  system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => void (id === KIT_BUILT_EVENT && safe("kit built", () => kitBuilt(message))), { namespaces: ["furn"] });
  // ... and when one comes down (the Wrecking Ball): its worker moves out.
  system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => void (id === KIT_REMOVED_EVENT && safe("kit removed", () => kitRemoved(message))), { namespaces: ["furn"] });
  system.runInterval(keepWorkersAtWork, WORK_CHECK_TICKS);
  world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => void walkingThrough.delete(removedEntityId));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => void lastTalk.delete(playerId));
}
