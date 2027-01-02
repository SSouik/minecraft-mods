// A day in Cooper City: townspeople go out to the shops and the other places of town by day, and home at night.
// Workers walk from home to work in the morning and home again in the evening (once they have a home: furn:home).
//
// The places are the kit buildings on record (buildkits.ts keeps furn:built_buildings; blueprints/places.ts says what
// each one is and where its door and visit spots are). The walking is walking.ts (walkTo). The rule from there: whoever
// sends somebody away owns the trip back. So every trip here is a chain of legs that always ends at home:
// out to a place -> stay a while -> on to another place, or home. A leg that fails is tried again, a few times, and
// then the next leg is home; the leg home is tried until it works (walking.ts puts them there when nobody watches).
//
// Kept small for the iPad: only townspeople within ACTIVE_RANGE of a player are planned for (so loaded ones), at most
// MAX_WALKERS of them walk at once, and the planning is one system.runJob pass every PLAN_TICKS.
import { system, world, type Entity, type Vector3 } from "@minecraft/server";
import { blueprintOf } from "./buildkits.js";
import { dayPartOf, isInside, parseKey, parseRecords, pickHouse, pickPlace, townPlaceOf, visitSpot, type DayPart, type Place, type PlaceKind } from "./blueprints/index.js";
import { isKid, isLeaving, jobOf, say, TOWNSPERSON, watchTownspeople, workersOnErrand } from "./townspeople.js";
import { isWalking, stopWalking, walkTo } from "./walking.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** Only townspeople this close (blocks) to a player get trips. */
const ACTIVE_RANGE = 64;
/** At most this many townspeople walk for the day at once (others wait their turn). */
const MAX_WALKERS = 6;
/** The planner runs this often (ticks; 40 = 2 s), spread over ticks by system.runJob. */
const PLAN_TICKS = 40;
/** On average an idle townsperson goes out once in this many seconds of daytime (a chance at every plan). */
const OUTING_EVERY_SECONDS = 180;
/** After coming home from an outing they stay at least this long (seconds) before the next one. */
const REST_AFTER_OUTING_SECONDS = 60;
/** How long a visit lasts (seconds, from .. to). */
const STAY_SECONDS: [number, number] = [15, 40];
/** After a visit: the chance to walk on to another place instead of home. */
const ON_TO_NEXT_PLACE_CHANCE = 0.3;
/** Places further than this (blocks, flat) from somebody aren't picked (the way-finding covers about that). */
const MAX_TRIP_DISTANCE = 48;
/** A kit worker without a home moves into a free House Kit house at most this far (blocks, flat) from its work spot. */
const MOVE_IN_RANGE = 64;
/** How much more likely a business (coffee shop, grocery, bank, mail) is picked than any other place. */
const BUSINESS_WEIGHT = 4;
const OTHER_WEIGHT = 1;
/** Within this many blocks of home (or of work) counts as there; in a house, this close to one of its home spots (its walls are near). */
const HOME_NEAR = 3;
const HOUSE_SPOT_NEAR = 1.2;
/** A failed leg waits this long (seconds) and is tried again, at most MAX_LEG_TRIES times (the leg home: always). */
const RETRY_SECONDS = 10;
const MAX_LEG_TRIES = 3;
/** Day parts by time of day (0 = sunrise): morning (to work) until DAY_STARTS, outings until EVENING_STARTS, then home; night from NIGHT_STARTS. */
const DAY_STARTS = 1000;
const EVENING_STARTS = 11000;
const NIGHT_STARTS = 12500;
/** At most one line every this many seconds per townsperson. */
const SPEECH_COOLDOWN_SECONDS = 30;
const NAME_COLOUR = "§e";
/** What the place is called in what they say. */
const PLACE_NAMES: Record<PlaceKind, string> = {
  home: "home",
  coffee_shop: "the coffee shop",
  grocery: "the grocery store",
  bank: "the bank",
  police: "the police station",
  fire: "the fire station",
  mail: "the post office",
  gas: "the gas station",
  farm: "the farm",
  other: "town",
};
/** Lines; {place} is the place's name. */
const OUT_LINES: Partial<Record<PlaceKind, readonly string[]>> = {
  coffee_shop: ["Off to the coffee shop!", "I could really use a hot cocoa.", "Coffee time!"],
  grocery: ["I need some bread. Off to the grocery store!", "Shopping time!", "We're out of apples. Back soon!"],
  bank: ["Off to the bank.", "Time to save some Cooper Coins."],
  mail: ["I have a letter to post!", "Off to the post office."],
  farm: ["I'm going to see the animals at the farm.", "Fresh air at the farm!"],
};
const STROLL_LINES = ["What a nice day for a walk!", "Let's see what's new in town.", "Off for a stroll to {place}."];
const KID_OUT_LINES = ["Race you to {place}!", "Mum said I can go to {place}!", "I'm going to {place}! Bye!"];
const HOME_LINES = ["Time to head home.", "That was fun. Home I go!"];
const EVENING_LINES = ["Getting late. Off home!", "What a day! Home time."];
const TO_WORK_LINES = ["Morning! I'm off to work.", "Good morning! Work time."];
const FROM_WORK_LINES = ["Work's done for today. Home I go!", "See you tomorrow, work!"];
/** Entity events of Cooper City Life's townsperson (walking.ts uses them while it walks): stand still, and wander again. */
const HOLD_EVENT = "furn:start_walking";
const RELEASE_EVENT = "furn:stop_walking";
/** How long a hold's slowness lasts at most (ticks; a whole night is 11500): it is taken away when they go on. */
const HOLD_TICKS = 24000;
/**
 * Kit workers stay at work by day (their building's floor; a farmer: the farm) and, without a home, at night too.
 * While at work a shop worker has the entity's furn:at_work group (its strolls stay within a few blocks of its work
 * spot; Cooper City Life's townsperson JSON), switched with these events and remembered by AT_WORK_TAG (the entity's
 * furn:stop_walking puts the group back after a walk when it has the tag). Farmers don't get it: farmer.ts walks them all over the farm.
 */
const START_WORK_EVENT = "furn:start_work";
const STOP_WORK_EVENT = "furn:stop_work";
const AT_WORK_TAG = "furn_at_work";
/** What a worker says when they notice they are outside their shop by day. */
const BACK_TO_WORK_LINES = ["Oops, back to work!", "The shop's open, I'd better get back."];
const MOVE_IN_LINES = ["I found a home nearby. I'm moving in!", "A house with room for me? I'm moving in!"];
const HOUSE_GONE_LINES = ["Oh no, my house is gone! I'll sleep at work for now.", "My house came down! Back to living at work."];
const CLOSING_LINES = ["Closing time! See you tomorrow.", "The shop's closed. Home time!"];
/** On somebody who is out (on a trip, or held at home at night). One that still has it after a reload is walked home. */
const OUT_TAG = "furn_out";
/** Entity dynamic properties: a house (a building key, written by the House Kit: "<dimension> x y z"), the work spot (townspeople.ts). */
const HOME_PROPERTY = "furn:home";
const WORK_SPOT_PROPERTY = "furn:work_spot";
const WORK_DIMENSION_PROPERTY = "furn:work_dimension";
/** The building a kit worker works in (townspeople.ts): its key, "<dimension> x y z" of the kit. */
const BUILDING_PROPERTY = "furn:building";
/** Where somebody without a home or a workplace was first seen (their spawn, more or less): where they go back to. */
const SPAWN_PROPERTY = "furn:daily_spawn";
const SPAWN_DIMENSION_PROPERTY = "furn:daily_spawn_dim";
/** World dynamic property: true while the day is switched off (/scriptevent furn:daily off). */
const OFF_PROPERTY = "furn:daily_off";
const RECORDS_PROPERTY = "furn:built_buildings";
/**
 * World dynamic property: the kit workers who moved into a House Kit house, JSON { house key: [entity ids] }. The
 * house's own townspeople aren't in it (their number is in the house's record). An entry goes when its house comes
 * down; an id when its townsperson dies or leaves for good.
 */
const MOVERS_PROPERTY = "furn:house_movers";
/** The places are read again this often (ticks), and at once after a kit building went up or came down. */
const PLACES_REFRESH_TICKS = 600;
/**
 * Test servers: while this scoreboard objective exists only townspeople tagged PARTICIPANT_TAG take part (gametest's
 * main.ts adds it, so other tests' townspeople are left alone).
 */
const ONLY_TAGGED_OBJECTIVE = "furn_no_daily";
const PARTICIPANT_TAG = "furn_daily";

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] daily ${label}: ${String(err)}`);
  }
}

/** The tunables the GameTests may change (furn:daily_tune). */
interface Tune {
  maxWalkers: number;
  outingEverySeconds: number;
  restSeconds: number;
  staySeconds: [number, number];
  nextPlaceChance: number;
  maxTripDistance: number;
  retrySeconds: number;
  moveInRange: number;
  /** Only these places (keys), or all of them: to visit, and to move into. */
  onlyPlaces?: string[];
}
const DEFAULT_TUNE: Tune = {
  maxWalkers: MAX_WALKERS,
  outingEverySeconds: OUTING_EVERY_SECONDS,
  restSeconds: REST_AFTER_OUTING_SECONDS,
  staySeconds: STAY_SECONDS,
  nextPlaceChance: ON_TO_NEXT_PLACE_CHANCE,
  maxTripDistance: MAX_TRIP_DISTANCE,
  retrySeconds: RETRY_SECONDS,
  moveInRange: MOVE_IN_RANGE,
};
let tune: Tune = { ...DEFAULT_TUNE };
/** The time of day the GameTests say it is (furn:daily_time), or undefined for the world's. */
let timeOverride: number | undefined;

type Purpose = "outing" | "home" | "work";
/** What somebody is doing for the day. */
interface Trip {
  person: Entity;
  id: string;
  purpose: Purpose;
  /** walking: on a leg; staying: at a place (held still) until `until`; waiting: a leg to start at `until`; inside: home for the night, held. */
  state: "walking" | "staying" | "waiting" | "inside";
  /** Where the current (or next) leg goes, its dimension, and the place it is at (an outing). */
  target: Vector3;
  dimension: string;
  place?: Place;
  until: number;
  tries: number;
  /** Bumped every leg, so the answer of an older walk is ignored. */
  leg: number;
  /** Did this trip take a worker off the leash (workersOnErrand)? */
  errand: boolean;
}
const trips = new Map<string, Trip>();
/** Ticks before somebody may go out again, by id. */
const restUntil = new Map<string, number>();
/** When somebody last spoke (tick), by id. */
const lastSpoke = new Map<string, number>();
let places: Place[] = [];
let placesTick = -Infinity;
let planning = false;
/** For furn:daily_state: script time spent (ms) and over how many ticks; legs started, the most walkers at once. */
const stats = { ms: 0, since: 0, plans: 0, legs: 0, outings: 0, maxWalkers: 0, failed: 0 };

const flat = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
const centre = (at: Vector3): Vector3 => ({ x: Math.floor(at.x) + 0.5, y: Math.floor(at.y), z: Math.floor(at.z) + 0.5 });
const isVector = (v: unknown): v is Vector3 => typeof v === "object" && v !== null && ["x", "y", "z"].every((k) => typeof (v as Record<string, unknown>)[k] === "number");
const between = (range: [number, number]): number => range[0] + Math.random() * (range[1] - range[0]);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const isOff = (): boolean => world.getDynamicProperty(OFF_PROPERTY) === true;
const walkers = (): number => [...trips.values()].filter((t) => t.state === "walking").length;

function timeOfDay(): number {
  return timeOverride ?? world.getTimeOfDay();
}
function dayPart(): DayPart {
  return dayPartOf(timeOfDay(), { dayStarts: DAY_STARTS, eveningStarts: EVENING_STARTS, nightStarts: NIGHT_STARTS });
}
/** Ticks until the next morning (for somebody who is home for the night). */
const ticksToMorning = (): number => (24000 - (((timeOfDay() % 24000) + 24000) % 24000)) % 24000;

function loadPlaces(): void {
  safe("places", () => {
    const records = parseRecords(world.getDynamicProperty(RECORDS_PROPERTY), blueprintOf);
    places = records.flatMap((r) => {
      const bp = blueprintOf(r.b);
      return bp ? [townPlaceOf(bp, r)] : [];
    });
    // A house that came down has nobody living in it any more.
    const all = movers();
    const left = Object.fromEntries(Object.entries(all).filter(([key]) => placeByKey(key)?.kind === "home"));
    if (Object.keys(left).length !== Object.keys(all).length) saveMovers(left);
  });
  placesTick = system.currentTick;
}

// ===== kit workers move into a house =====
let moversCache: Record<string, string[]> | undefined;
function movers(): Record<string, string[]> {
  if (moversCache) return moversCache;
  let out: Record<string, string[]> = {};
  try {
    const raw: unknown = JSON.parse(String(world.getDynamicProperty(MOVERS_PROPERTY) ?? "{}"));
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw))
      out = Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((e): e is [string, string[]] => parseKey(e[0]) !== undefined && Array.isArray(e[1]) && e[1].every((id) => typeof id === "string")));
  } catch {
    // Broken: nobody has moved in.
  }
  return (moversCache = out);
}
function saveMovers(next: Record<string, string[]>): void {
  moversCache = next;
  world.setDynamicProperty(MOVERS_PROPERTY, Object.keys(next).length > 0 ? JSON.stringify(next) : undefined);
}
/** Somebody no longer lives in the house they moved into. */
function leaveHouse(id: string): void {
  const all = movers();
  if (!Object.values(all).some((ids) => ids.includes(id))) return;
  saveMovers(Object.fromEntries(Object.entries(all).map(([key, ids]) => [key, ids.filter((i) => i !== id)] as const).filter(([, ids]) => ids.length > 0)));
}
/**
 * A kit worker without a home moves into the nearest House Kit house with room (pickHouse): from then on it walks
 * there after work and back in the morning. One whose house came down (the Wrecking Ball) is homeless again and
 * lives at work until a house has room. True when its home changed.
 */
function findHome(person: Entity, work: { at: Vector3; dimension: string }): boolean {
  // Not before the places are known (a house missing from them would look like one that came down).
  if (placesTick === -Infinity) return false;
  const key = person.getDynamicProperty(HOME_PROPERTY);
  if (typeof key === "string") {
    if (placeByKey(key)?.kind === "home") return false;
    person.setDynamicProperty(HOME_PROPERTY, undefined);
    leaveHouse(person.id);
    speak(person, HOUSE_GONE_LINES);
    return true;
  }
  const only = tune.onlyPlaces;
  const house = pickHouse(only ? places.filter((p) => only.includes(p.key)) : places, movers(), work.at, work.dimension, tune.moveInRange);
  if (!house) return false;
  const all = movers();
  saveMovers({ ...all, [house.key]: [...(all[house.key] ?? []).filter((i) => i !== person.id), person.id] });
  person.setDynamicProperty(HOME_PROPERTY, house.key);
  speak(person, MOVE_IN_LINES);
  return true;
}
const placeByKey = (key: string): Place | undefined => places.find((p) => p.key === key);

// ===== who somebody is =====
function workSpot(person: Entity): { at: Vector3; dimension: string } | undefined {
  const at = person.getDynamicProperty(WORK_SPOT_PROPERTY);
  return isVector(at) ? { at, dimension: String(person.getDynamicProperty(WORK_DIMENSION_PROPERTY) ?? person.dimension.id) } : undefined;
}
/** A worker has a job and a workplace (a kit's barista, grocer, farmer). */
const isWorker = (person: Entity): boolean => jobOf(person) !== "none" && workSpot(person) !== undefined;
/** The place a kit worker works at, when its building is on record. */
function workplaceOf(person: Entity): Place | undefined {
  const key = person.getDynamicProperty(BUILDING_PROPERTY);
  return typeof key === "string" ? placeByKey(key) : undefined;
}
/** Is somebody inside their workplace (a shop's floor, a farm's footprint)? Unknown building: yes (nothing to keep them in). */
function insideWork(person: Entity, place: Place | undefined): boolean {
  if (!place) return true;
  const bp = blueprintOf(place.blueprint);
  return !bp || (person.dimension.id === place.dimension && isInside(place, bp, person.location));
}
/** The shop worker's small strolls at work on or off (only when it changes; farmers never get it). */
function atWork(person: Entity, on: boolean, place: Place | undefined): void {
  if (on && place?.kind === "farm") on = false;
  if (person.hasTag(AT_WORK_TAG) === on) return;
  safe("at work", () => {
    if (on) person.addTag(AT_WORK_TAG);
    else person.removeTag(AT_WORK_TAG);
    person.triggerEvent(on ? START_WORK_EVENT : STOP_WORK_EVENT);
  });
}

/**
 * Where somebody lives: `house` is true for a house (they are held inside at night).
 * furn:home (a House Kit house) -> its worker spot, where its resident moved in; a townsperson without a job who
 * moved into a kit building (the House Kit's neighbour) -> that spot; a worker -> work (they live at work until they
 * get a house); anybody else -> where they were first seen.
 */
interface Home {
  at: Vector3;
  dimension: string;
  house: boolean;
  /** Where at home somebody may be: the house's worker spot and its visit spots (so housemates don't stand on one block), or just `at`. */
  spots: Vector3[];
}
const same = (a: Vector3, b: Vector3): boolean => a.x === b.x && a.y === b.y && a.z === b.z;
const spotsOf = (house: Place): Vector3[] => [house.worker, ...house.visits.filter((v) => !same(v, house.worker))];
function homeOf(person: Entity): Home | undefined {
  const key = person.getDynamicProperty(HOME_PROPERTY);
  const house = typeof key === "string" ? placeByKey(key) : undefined;
  if (house) return { at: house.worker, dimension: house.dimension, house: true, spots: spotsOf(house) };
  const work = workSpot(person);
  if (work) {
    if (jobOf(person) !== "none") return { ...work, house: false, spots: [work.at] };
    // The House Kit's neighbour lives where it moved in.
    const where = { x: Math.floor(work.at.x), y: Math.floor(work.at.y + 0.01), z: Math.floor(work.at.z) };
    const own = places.find((p) => p.kind === "home" && p.dimension === work.dimension && same(p.worker, where));
    return { ...work, house: true, spots: own ? spotsOf(own) : [work.at] };
  }
  const spawn = person.getDynamicProperty(SPAWN_PROPERTY);
  if (isVector(spawn)) return { at: spawn, dimension: String(person.getDynamicProperty(SPAWN_DIMENSION_PROPERTY) ?? person.dimension.id), house: false, spots: [spawn] };
  return undefined;
}
/** Where at home to go: the first spot that no one else is going to or standing on. */
function homeTarget(person: Entity, home: Home): Vector3 {
  if (home.spots.length === 1) return home.at;
  const free = home.spots.find((spot) => {
    if ([...trips.values()].some((t) => t.id !== person.id && same(t.target, spot))) return false;
    try {
      const c = centre(spot);
      return !world.getDimension(home.dimension).getEntities({ type: TOWNSPERSON, location: { x: c.x, y: spot.y, z: c.z }, maxDistance: 0.8 }).some((e) => e.id !== person.id);
    } catch {
      return true;
    }
  });
  return free ?? home.at;
}
/** Somebody with no home, no workplace and no spawn yet: here is where they belong. */
function rememberSpawn(person: Entity): void {
  if (person.getDynamicProperty(SPAWN_PROPERTY) !== undefined || workSpot(person)) return;
  const at = person.location;
  person.setDynamicProperty(SPAWN_PROPERTY, { x: Math.floor(at.x), y: Math.floor(at.y + 0.01), z: Math.floor(at.z) });
  person.setDynamicProperty(SPAWN_DIMENSION_PROPERTY, person.dimension.id);
}

function takesPart(person: Entity): boolean {
  if (world.scoreboard.getObjective(ONLY_TAGGED_OBJECTIVE) && !person.hasTag(PARTICIPANT_TAG)) return false;
  return !isLeaving(person);
}

// ===== speech =====
function speak(person: Entity, lines: readonly string[], place?: Place): void {
  const last = lastSpoke.get(person.id);
  if (last !== undefined && system.currentTick - last < SPEECH_COOLDOWN_SECONDS * 20) return;
  lastSpoke.set(person.id, system.currentTick);
  const line = pick(lines).replaceAll("{place}", place ? PLACE_NAMES[place.kind] : "town");
  safe("speak", () => say(person, `${NAME_COLOUR}${person.nameTag || "A neighbour"}§r: ${line}`));
}

// ===== holding still (at a place, at home for the night) =====
function hold(person: Entity, on: boolean): void {
  safe("hold", () => {
    if (!person.isValid) return;
    // The walking group stops their own wandering; slowness (no particles) keeps them on the spot against any push from it.
    if (on) {
      person.clearVelocity();
      person.triggerEvent(HOLD_EVENT);
      person.addEffect("slowness", HOLD_TICKS, { amplifier: 255, showParticles: false });
    } else {
      person.triggerEvent(RELEASE_EVENT);
      person.removeEffect("slowness");
    }
  });
}

// ===== trips =====
function newTrip(person: Entity, purpose: Purpose, target: Vector3, dimension: string, place?: Place): Trip {
  const trip: Trip = { person, id: person.id, purpose, state: "waiting", target, dimension, place, until: 0, tries: 0, leg: 0, errand: false };
  trips.set(trip.id, trip);
  person.addTag(OUT_TAG);
  // Anybody with a workplace (also the House Kit's neighbour) is off the leash while out.
  if (workSpot(person)) {
    workersOnErrand.add(trip.id);
    trip.errand = true;
  }
  return trip;
}

/** The trip is over: they are home (or at work) and wander again, or the day was switched off. */
function endTrip(trip: Trip, rest = 0): void {
  if (trips.get(trip.id) !== trip) return;
  trips.delete(trip.id);
  if (trip.errand) workersOnErrand.delete(trip.id);
  if (rest > 0) restUntil.set(trip.id, system.currentTick + rest);
  safe("end", () => {
    if (!trip.person.isValid) return;
    if (isWalking(trip.person)) stopWalking(trip.person);
    if (trip.state === "staying" || trip.state === "inside") hold(trip.person, false);
    trip.person.removeTag(OUT_TAG);
  });
}

/** The next leg: walk to `target` now, or wait for a free walker slot. */
function setLeg(trip: Trip, purpose: Purpose, target: Vector3, dimension: string, place?: Place): void {
  if (trip.state === "staying" || trip.state === "inside") hold(trip.person, false);
  trip.purpose = purpose;
  trip.target = target;
  trip.dimension = dimension;
  trip.place = place;
  trip.tries = 0;
  trip.state = "waiting";
  trip.until = 0;
  startLeg(trip);
}

function startLeg(trip: Trip): void {
  if (trip.state !== "waiting" || system.currentTick < trip.until) return;
  if (walkers() >= tune.maxWalkers) return; // the next plan tries again
  const { person } = trip;
  if (!person.isValid) return endTrip(trip);
  if (person.dimension.id !== trip.dimension) return endTrip(trip); // walking is one dimension only; the leash / home brings them back
  const leg = ++trip.leg;
  trip.state = "walking";
  stats.legs++;
  stats.maxWalkers = Math.max(stats.maxWalkers, walkers());
  void walkTo(person, trip.target).then((arrived) => safe("arrived", () => legOver(trip, leg, arrived)));
}

function legOver(trip: Trip, leg: number, arrived: boolean): void {
  if (trips.get(trip.id) !== trip || trip.leg !== leg || trip.state !== "walking") return; // stale
  const { person } = trip;
  if (!person.isValid) return endTrip(trip);
  if (!arrived) {
    stats.failed++;
    trip.tries++;
    trip.state = "waiting";
    trip.until = system.currentTick + tune.retrySeconds * 20;
    // Given up on a place: home instead. The leg home (or to work) is tried until it works.
    if (trip.purpose === "outing" && trip.tries >= MAX_LEG_TRIES) goHome(trip);
    return;
  }
  if (trip.purpose === "outing") {
    trip.state = "staying";
    trip.until = system.currentTick + Math.round(between(tune.staySeconds) * 20);
    hold(person, true);
    return;
  }
  if (trip.purpose === "work" && dayPart() === "night") {
    // A worker without a home, back at its spot for the night.
    trip.state = "inside";
    trip.until = system.currentTick + ticksToMorning();
    hold(person, true);
    return;
  }
  if (trip.purpose === "home" && (dayPart() === "night" || dayPart() === "evening")) {
    const home = homeOf(person);
    if (home?.house) {
      // Home for the night: they stay in.
      trip.state = "inside";
      trip.until = system.currentTick + ticksToMorning();
      hold(person, true);
      return;
    }
    // No house: back where they belong, and no going out until the morning.
    return endTrip(trip, ticksToMorning());
  }
  endTrip(trip, trip.purpose === "home" ? tune.restSeconds * 20 : 0);
}

/** The leg home (or, for somebody with nowhere to go, the end of the trip). */
function goHome(trip: Trip): void {
  const home = homeOf(trip.person);
  if (!home) return endTrip(trip);
  const evening = dayPart() === "evening" || dayPart() === "night";
  speak(trip.person, isWorker(trip.person) && trip.purpose === "work" ? FROM_WORK_LINES : evening ? EVENING_LINES : HOME_LINES);
  setLeg(trip, "home", homeTarget(trip.person, home), home.dimension);
}

/** Visit over: on to another place, or home. */
function visitOver(trip: Trip): void {
  if (dayPart() === "day" && Math.random() < tune.nextPlaceChance) {
    const next = choosePlace(trip.person, trip.place?.key);
    if (next) {
      speak(trip.person, outLines(trip.person, next.place), next.place);
      return setLeg(trip, "outing", next.spot, next.place.dimension, next.place);
    }
  }
  goHome(trip);
}

function outLines(person: Entity, place: Place): readonly string[] {
  if (isKid(person)) return KID_OUT_LINES;
  return OUT_LINES[place.kind] ?? STROLL_LINES;
}

/** A place to go to from where somebody stands, and the spot there (one nobody else on a trip is going to, if there is one). */
function choosePlace(person: Entity, except?: string): { place: Place; spot: Vector3 } | undefined {
  const candidates = tune.onlyPlaces ? places.filter((p) => tune.onlyPlaces!.includes(p.key)) : places;
  const place = pickPlace(candidates, person.location, person.dimension.id, tune.maxTripDistance, { business: BUSINESS_WEIGHT, other: OTHER_WEIGHT }, Math.random(), except);
  if (!place) return undefined;
  // A kid or a grown-up stroll to an "other" place or a farm goes to its door, not inside.
  const inside = place.kind !== "farm" && place.kind !== "other";
  const taken = (at: Vector3): boolean => [...trips.values()].some((t) => t.place === place && t.target.x === at.x && t.target.y === at.y && t.target.z === at.z);
  return { place, spot: inside ? visitSpot(place, Math.random(), taken) : place.outside };
}

// ===== the plan: every PLAN_TICKS, in a job =====
/** One townsperson: start, move on or end their day's trip. */
function planFor(person: Entity, part: DayPart, outingChance: number): void {
  if (!person.isValid) return;
  const trip = trips.get(person.id);
  const now = system.currentTick;
  if (!takesPart(person)) {
    if (trip) endTrip(trip);
    return;
  }
  // A kit worker finds a house, or has lost one: whatever it was doing for its old home is over.
  const workAt = isWorker(person) ? workSpot(person) : undefined;
  if (workAt && findHome(person, workAt) && trip && trip.purpose === "home") return endTrip(trip);
  if (trip) {
    if (trip.state === "waiting") return startLeg(trip);
    if (trip.state === "walking") return;
    if (trip.state === "staying") {
      // Evening: visits are over. Otherwise at the end of the visit.
      if (part !== "day" || now >= trip.until) visitOver(trip);
      return;
    }
    // Inside for the night: out again in the morning.
    if (trip.state === "inside" && (part === "morning" || part === "day" || now >= trip.until)) endTrip(trip);
    return;
  }
  // Somebody walking for another reason (a farmer's errand, a command) is left alone.
  if (isWalking(person)) return;
  rememberSpawn(person);
  const home = homeOf(person);
  const work = isWorker(person) ? workSpot(person) : undefined;
  // Back after a reload in the middle of a trip: home first.
  if (person.hasTag(OUT_TAG)) {
    if (!home) return void person.removeTag(OUT_TAG);
    hold(person, false);
    const t = newTrip(person, "home", homeTarget(person, home), home.dimension);
    return startLeg(t);
  }
  const awayFrom = (near: number) => (at: Vector3): boolean => flat(person.location, centre(at)) > near || Math.abs(person.location.y - at.y) > 2;
  const away = (spot: { at: Vector3; dimension: string; spots?: Vector3[]; house?: boolean }): boolean =>
    spot.dimension !== person.dimension.id || (spot.spots ?? [spot.at]).every(awayFrom(spot.house ? HOUSE_SPOT_NEAR : HOME_NEAR));
  if (work) {
    // Workers: at work by day, inside their building. Closed (evening, night): home if they have one, otherwise they
    // stay in the shop, and at night they stand at their work spot, out of the way, until the morning.
    const place = workplaceOf(person);
    const hasHome = home !== undefined && !same(home.at, work.at);
    // A farmer taking crops to the store (farmer.ts) is away on purpose.
    const onErrand = workersOnErrand.has(person.id);
    // At work: inside the building on record, or (a building that isn't on record) near the work spot.
    const atWorkNow = place ? insideWork(person, place) : !away(work);
    if (part === "morning" || part === "day") {
      if (!atWorkNow && !onErrand) {
        atWork(person, false, place);
        speak(person, hasHome && home!.house && !away(home!) ? TO_WORK_LINES : BACK_TO_WORK_LINES);
        return startLeg(newTrip(person, "work", work.at, work.dimension));
      }
      if (atWorkNow) atWork(person, true, place);
      return;
    }
    if (hasHome) {
      atWork(person, false, place);
      if (away(home)) {
        speak(person, CLOSING_LINES);
        return startLeg(newTrip(person, "home", homeTarget(person, home!), home!.dimension));
      }
      if (part === "night" && home!.house) return holdInside(person);
      return;
    }
    if (onErrand) return;
    if (!atWorkNow || (part === "night" && away(work))) return startLeg(newTrip(person, "work", work.at, work.dimension));
    atWork(person, true, place);
    if (part === "night") holdAtWork(person, work);
    return;
  }
  if (part === "evening" || part === "night") {
    if (!home) return;
    if (away(home)) {
      if ((restUntil.get(person.id) ?? 0) > now && !home.house) return; // home already tonight
      speak(person, EVENING_LINES);
      return startLeg(newTrip(person, "home", homeTarget(person, home), home.dimension));
    }
    if (part === "night" && home.house) holdInside(person);
    return;
  }
  if (part !== "day" || (restUntil.get(person.id) ?? 0) > now || Math.random() >= outingChance) return;
  if (walkers() >= tune.maxWalkers) return;
  const next = choosePlace(person);
  if (!next) return;
  stats.outings++;
  speak(person, outLines(person, next.place), next.place);
  startLeg(newTrip(person, "outing", next.spot, next.place.dimension, next.place));
}

/** A worker without a home, at its work spot for the night: stays there until the morning. */
function holdAtWork(person: Entity, work: { at: Vector3; dimension: string }): void {
  const trip = newTrip(person, "work", work.at, work.dimension);
  trip.state = "inside";
  trip.until = system.currentTick + ticksToMorning();
  hold(person, true);
}

/** Home for the night already: stay in until the morning. */
function holdInside(person: Entity): void {
  const home = homeOf(person);
  if (!home) return;
  const trip = newTrip(person, "home", home.at, home.dimension);
  trip.state = "inside";
  trip.until = system.currentTick + ticksToMorning();
  hold(person, true);
}

function* planJob(): Generator<void, void, void> {
  const started = Date.now();
  let ms = 0;
  try {
    if (system.currentTick - placesTick >= PLACES_REFRESH_TICKS) loadPlaces();
    const part = dayPart();
    const outingChance = Math.min(1, PLAN_TICKS / 20 / Math.max(0.05, tune.outingEverySeconds));
    // Trips of people who are gone (removed, unloaded) end; they are walked home after loading again (OUT_TAG).
    for (const trip of [...trips.values()]) if (!trip.person.isValid) endTrip(trip);
    const seen = new Map<string, Entity>();
    for (const player of world.getAllPlayers()) {
      safe("near", () => {
        for (const person of player.dimension.getEntities({ type: TOWNSPERSON, location: player.location, maxDistance: ACTIVE_RANGE })) seen.set(person.id, person);
      });
    }
    // Somebody on a trip who is now far from every player: still looked after (their trip ends cleanly or goes on).
    for (const trip of trips.values()) if (trip.person.isValid) seen.set(trip.id, trip.person);
    ms += Date.now() - started;
    for (const person of seen.values()) {
      yield;
      const t = Date.now();
      safe("plan", () => planFor(person, part, outingChance));
      ms += Date.now() - t;
    }
  } finally {
    stats.ms += ms;
    stats.plans++;
    planning = false;
  }
}

function plan(): void {
  if (planning || isOff()) return;
  planning = true;
  system.runJob(planJob());
}

/** Switched off: every trip ends where they are (workers' leash and the townspeople's own home bring them back). */
function stopAll(): void {
  for (const trip of [...trips.values()]) endTrip(trip);
}

// ===== script events (commands and the GameTests) =====
function state(): string {
  return JSON.stringify({
    off: isOff(),
    part: dayPart(),
    time: timeOfDay(),
    places: places.length,
    walkers: walkers(),
    tick: system.currentTick,
    movers: movers(),
    trips: [...trips.values()].map((t) => ({ id: t.id, purpose: t.purpose, state: t.state, place: t.place?.kind ?? null, key: t.place?.key ?? null, tries: t.tries })),
    ...stats,
  });
}

function onScriptEvent(id: string, message: string): void {
  const words = message.trim();
  if (id === "furn:daily") {
    if (words === "off") {
      world.setDynamicProperty(OFF_PROPERTY, true);
      stopAll();
    } else if (words === "on") world.setDynamicProperty(OFF_PROPERTY, undefined);
  } else if (id === "furn:daily_time") {
    const n = Number(words);
    timeOverride = words === "off" || words === "" || !Number.isFinite(n) ? undefined : n;
  } else if (id === "furn:daily_tune") {
    if (words === "reset" || words === "") tune = { ...DEFAULT_TUNE };
    else tune = { ...tune, ...(JSON.parse(words) as Partial<Tune>) };
  } else if (id === "furn:daily_home") {
    const want = JSON.parse(words) as { id?: unknown; home?: unknown };
    const person = typeof want.id === "string" ? world.getEntity(want.id) : undefined;
    if (person) person.setDynamicProperty(HOME_PROPERTY, typeof want.home === "string" && parseKey(want.home) ? want.home : undefined);
  } else if (id === "furn:daily_places") loadPlaces();
  else if (id === "furn:daily_state") system.sendScriptEvent("furn:daily_state_state", state());
  else if (id === "furn:kit_built" || id === "furn:kit_removed") system.runTimeout(loadPlaces, 2);
}

/** Called once by main.ts. */
export function registerDaily(): void {
  stats.since = system.currentTick;
  system.runInterval(() => safe("plan start", plan), PLAN_TICKS);
  world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    const trip = trips.get(removedEntityId);
    if (trip) {
      trips.delete(removedEntityId);
      if (trip.errand) workersOnErrand.delete(removedEntityId);
    }
  });
  system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => safe(id, () => onScriptEvent(id, message)), { namespaces: ["furn"] });
  // Whoever is gone for good frees their place in the house they moved into (an unloaded one keeps it).
  watchTownspeople({ gone: (id) => safe("moved out", () => leaveHouse(id)) });
  world.afterEvents.entityDie.subscribe(({ deadEntity }) => safe("died", () => leaveHouse(deadEntity.id)), { entityTypes: [TOWNSPERSON] });
}
