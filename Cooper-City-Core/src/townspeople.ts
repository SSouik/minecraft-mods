// The townspeople of Cooper City Life (the furn:townsperson entity lives in ../../Cooper-City-Life/packs).
// Core runs this, like every other furn: behaviour, so Cooper City Life needs no script of its own.
// With Cooper City Life turned off there are no townspeople and nothing here ever runs.
import { system, world, type Entity, type Player } from "@minecraft/server";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
export const TOWNSPERSON = "furn:townsperson";
/**
 * The job of a townsperson: an entity property (see the entity JSON), "none" for everybody for now.
 * Jobs (shops, farms, Cooper Coins) come later; read it with jobOf(), set it with entity.setProperty(JOB_PROPERTY, job).
 */
export const JOB_PROPERTY = "furn:job";
export const JOBS = ["none", "farmer", "barista", "grocer"] as const;
export type Job = (typeof JOBS)[number];
/** First names for new townspeople (one is picked on spawn; a name tag changes it). Friendly, short, made up for nobody in particular. */
const NAMES = [
  "Maya", "Leo", "Zoe", "Sam", "Ruby", "Max", "Ivy", "Noah", "Lily", "Finn", "Ava", "Theo", "Nora", "Eli", "Luna", "Jack",
  "Rosa", "Omar", "Mia", "Hugo", "Ella", "Kai", "Nina", "Otis", "Emma", "Remy", "Tess", "Milo", "Cora", "Abel", "Wren", "Jude",
  "Priya", "Mateo", "Sofia", "Kenji", "Amara", "Diego", "Freya", "Tariq", "Elsa", "Bo", "Pippa", "Gus", "Dot", "Ned", "Fern", "Walt",
];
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
/** Shown above the head and heard when a townsperson says hello. */
const TALK_PARTICLE = "minecraft:heart_particle";
const TALK_SOUND = "random.pop";
/** A new townsperson avoids the names of the others within this many blocks, when it can. */
const UNIQUE_NAME_RANGE = 48;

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

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** The job of a townsperson ("none" until jobs exist). */
export function jobOf(person: Entity): Job {
  const job = person.getProperty(JOB_PROPERTY);
  return (JOBS as readonly unknown[]).includes(job) ? (job as Job) : "none";
}

/** A first name, different from the townspeople nearby when there are names left. */
function newName(person: Entity): string {
  const taken = new Set(person.dimension.getEntities({ type: TOWNSPERSON, location: person.location, maxDistance: UNIQUE_NAME_RANGE }).map((e) => e.nameTag));
  const free = NAMES.filter((n) => !taken.has(n));
  return pick(free.length > 0 ? free : NAMES);
}

/** A townsperson that spawns without a name gets one (an egg or /summon with a name keeps it). */
function nameNewcomer(person: Entity): void {
  if (!person.isValid || person.typeId !== TOWNSPERSON || person.nameTag) return;
  person.nameTag = newName(person);
}

/** Per player: when they were last spoken to, and which line it was. */
const lastTalk = new Map<string, { tick: number; line: number }>();

/** What the townsperson says to this player. */
function nextLine(player: Player, name: string): string {
  const last = lastTalk.get(player.id)?.line ?? -1;
  let line = Math.floor(Math.random() * LINES.length);
  if (line === last) line = (line + 1) % LINES.length;
  lastTalk.set(player.id, { tick: system.currentTick, line });
  return LINES[line]!.replaceAll("{name}", `${NAME_COLOUR}${name}§r`);
}

/** A tap: the townsperson says a line to that player (in chat), turns to them, and a heart pops up. */
function talk(person: Entity, player: Player): void {
  const last = lastTalk.get(player.id);
  if (last && system.currentTick - last.tick < TALK_COOLDOWN_TICKS) return;
  player.sendMessage(nextLine(player, person.nameTag || NO_NAME));
  person.teleport(person.location, { facingLocation: player.getHeadLocation() });
  const { x, y, z } = person.getHeadLocation();
  safe("hello effects", () => {
    person.dimension.spawnParticle(TALK_PARTICLE, { x, y: y + 0.6, z });
    person.dimension.playSound(TALK_SOUND, { x, y, z });
  });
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

/** Called once by main.ts. */
export function registerTownspeople(): void {
  world.afterEvents.entitySpawn.subscribe(({ entity }) => safe("name", () => nameNewcomer(entity)));
  // A tap runs the entity's own event furn:talk (its minecraft:interact component; not with a name tag in hand).
  // That event doesn't say who tapped, so the tap is remembered here first.
  world.beforeEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    if (target.typeId === TOWNSPERSON) lastTap.set(target.id, { player, tick: system.currentTick });
  });
  world.afterEvents.dataDrivenEntityTrigger.subscribe(
    ({ entity, eventId }) =>
      safe("talk", () => {
        if (eventId !== TALK_EVENT || !entity.isValid) return;
        const player = tapperOf(entity);
        if (player) talk(entity, player);
      }),
    { entityTypes: [TOWNSPERSON], eventTypes: [TALK_EVENT] },
  );
  world.afterEvents.playerLeave.subscribe(({ playerId }) => void lastTalk.delete(playerId));
}
