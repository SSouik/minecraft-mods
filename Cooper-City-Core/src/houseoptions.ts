// The House Kit's options (Cooper City Town, 2026-12-28): before a house is built the player chooses, in a form,
// 1 or 2 floors, a garage, how many people live there (and how many of them are kids), the colours of the walls, the roof and the
// front door, and a family car (only with Cooper City Cars). The choices are remembered per
// player and the next form starts from them; the placement map (./kitplacer.ts) already shows the last choices'
// footprint (a garage is wider). The data (the garage and driveway blueprints, the options) is ./blueprints/house-options.ts.
//
// buildHouse() is the one way a house is built: the form's Build button, a House Kit block of the old kind
// (./buildkits.ts: the player's last choices), `/scriptevent furn:build_kit house <x> <y> <z> <facing> [floors=<1|2>] [garage]
// [people=<0-4>] [kids=<n>] [car=<none|random|colour>] [walls=..] [roof=..] [door=..]`, and the GameTests. A form can't be clicked in a GameTest, so
// `/scriptevent furn:house_answer <player name> cancel|build [garage] [people=..] [kids=..] [car=...]` answers that player's next
// House form instead of showing it.
import { EntityTypes, Player, system, world, type Dimension, type Vector3 } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";
import { showForm } from "./forms.js";
import { blueprintOf, safe, setHouseBuilder, startBuild } from "./buildkits.js";
import {
  CAR_CHOICES, CAR_COLOURS, DEFAULT_HOUSE_OPTIONS, DOOR_COLOURS, MAX_PEOPLE, ROOF_COLOURS, WALL_COLOURS, houseOptionsFromWords, houseVariantId,
  paintedId, parseHouseOptions, residents,
  type Blueprint, type BuiltOptions, type CarChoice, type Cardinal, type HouseOptions,
} from "./blueprints/index.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** Player dynamic property: the last choices (JSON HouseOptions). */
const OPTIONS_PROPERTY = "furn:house_options";
/** Cooper City Cars is loaded when the game knows this entity. */
const FAMILY_CAR = "furn:family_car";
const FORM = {
  title: "Build a House",
  floors: "Floors",
  floorChoices: ["1 floor", "2 floors (bedrooms upstairs)"],
  garage: "Garage (with a driveway)",
  people: "People who live here\n§70: it's your own house",
  kids: "How many of them are kids",
  car: "Car",
  walls: "Walls",
  roof: "Roof",
  door: "Front door",
  build: "Build",
};
/** The Car dropdown, one line per CAR_CHOICES entry. */
const CAR_LABELS: Record<CarChoice, string> = {
  none: "No car",
  random: "Family car, any colour",
  red: "Red family car",
  blue: "Blue family car",
  green: "Green family car",
  yellow: "Yellow family car",
  white: "White family car",
  black: "Black family car",
  pink: "Pink family car",
  purple: "Purple family car",
};
/** Script event for the GameTests (see the top of this file). */
const ANSWER_EVENT = "furn:house_answer";

// ===== the player's last choices =====
const lastChoices = new Map<string, HouseOptions>();

export function lastHouseOptions(player: Player): HouseOptions {
  let options = lastChoices.get(player.id);
  if (!options) {
    try {
      options = parseHouseOptions(player.getDynamicProperty(OPTIONS_PROPERTY));
    } catch {
      options = { ...DEFAULT_HOUSE_OPTIONS };
    }
    lastChoices.set(player.id, options);
  }
  return options;
}

function remember(player: Player, options: HouseOptions): void {
  lastChoices.set(player.id, options);
  safe("house options save", () => player.setDynamicProperty(OPTIONS_PROPERTY, JSON.stringify(options)));
}

const carsLoaded = (): boolean => EntityTypes.get(FAMILY_CAR) !== undefined;

/** The blueprint the options build, in their colours (a car only counts with Cooper City Cars). */
function variantOf(options: HouseOptions): Blueprint | undefined {
  return blueprintOf(paintedId(houseVariantId({ floors: options.floors, garage: options.garage, car: carsLoaded() ? options.car : "none" }), options));
}
/** The keys of a colour list, in the form's order, and their labels. */
const WALL_KEYS = Object.keys(WALL_COLOURS) as (keyof typeof WALL_COLOURS)[];
const ROOF_KEYS = Object.keys(ROOF_COLOURS) as (keyof typeof ROOF_COLOURS)[];
const DOOR_KEYS = Object.keys(DOOR_COLOURS) as (keyof typeof DOOR_COLOURS)[];
const pick = <K extends string>(keys: K[], value: unknown, last: K): K => (typeof value === "number" ? (keys[value] ?? last) : last);

/** What the placement map shows for a player holding `kit`: for the House Kit, the house of their last choices (with its garage). */
export function mapBlueprint(player: Player, kit: Blueprint): Blueprint {
  if (kit.id !== "house") return kit;
  return variantOf(lastHouseOptions(player)) ?? kit;
}

// ===== building =====
/**
 * Builds the house with these options where the kit is: the garage (or, for a car without a garage, a driveway) is
 * part of the building, so the room check covers it; "random" picks the car's colour now. Without Cooper City Cars
 * there is no car. Returns whether the build started (startBuild() tells the player what is in the way otherwise).
 */
export function buildHouse(dimension: Dimension, origin: Vector3, facing: Cardinal, options: HouseOptions, player?: Player): boolean {
  const bp = variantOf(options);
  if (!bp) return false;
  const car = !carsLoaded() || options.car === "none" ? null : options.car === "random" ? CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)] : options.car;
  const built: BuiltOptions = { floors: options.floors, garage: options.garage, ...residents(options.people, options.kids), car, walls: options.walls, roof: options.roof, door: options.door };
  return startBuild(bp, dimension, origin, facing, player, built);
}

// ===== the form =====
/** Answers waiting for a player's next form (GameTests: ANSWER_EVENT), by player name. undefined = cancel. */
const answers = new Map<string, HouseOptions | undefined>();

/**
 * The player tapped with the House Kit where the map is (`origin`, `facing`): the form asks for the options, then the
 * house is built (`started` runs when it started: the kit is used up). Cancel (or closing the form) builds nothing.
 */
export function chooseAndBuildHouse(player: Player, origin: Vector3, facing: Cardinal, started: () => void): void {
  const dimension = player.dimension;
  const answer = (options: HouseOptions | undefined): void => {
    if (!options || !player.isValid) return;
    remember(player, options);
    if (buildHouse(dimension, origin, facing, options, player)) started();
  };
  if (answers.has(player.name)) {
    const queued = answers.get(player.name);
    answers.delete(player.name);
    answer(queued);
    return;
  }
  const last = lastHouseOptions(player);
  const cars = carsLoaded();
  const form = new ModalFormData()
    .title(FORM.title)
    .dropdown(FORM.floors, FORM.floorChoices, { defaultValueIndex: last.floors - 1 })
    .toggle(FORM.garage, { defaultValue: last.garage })
    .slider(FORM.people, 0, MAX_PEOPLE, { defaultValue: last.people, valueStep: 1 })
    .slider(FORM.kids, 0, MAX_PEOPLE, { defaultValue: last.kids, valueStep: 1 })
    .dropdown(FORM.walls, WALL_KEYS.map((k) => WALL_COLOURS[k].label), { defaultValueIndex: Math.max(0, WALL_KEYS.indexOf(last.walls)) })
    .dropdown(FORM.roof, ROOF_KEYS.map((k) => ROOF_COLOURS[k].label), { defaultValueIndex: Math.max(0, ROOF_KEYS.indexOf(last.roof)) })
    .dropdown(FORM.door, DOOR_KEYS.map((k) => DOOR_COLOURS[k].label), { defaultValueIndex: Math.max(0, DOOR_KEYS.indexOf(last.door)) });
  if (cars) form.dropdown(FORM.car, CAR_CHOICES.map((c) => CAR_LABELS[c]), { defaultValueIndex: Math.max(0, CAR_CHOICES.indexOf(last.car)) });
  form.submitButton(FORM.build);
  // showForm() waits while the tap's own screen closes (phones and iPads).
  showForm(player, form)
    .then((r) => {
      if (!r || r.canceled || !r.formValues) return;
      const [floors, garage, people, kids, walls, roof, door, car] = r.formValues;
      // Without Cooper City Cars the last car choice is kept for a world where it is on.
      const choice = cars && typeof car === "number" ? (CAR_CHOICES[car] ?? "none") : last.car;
      safe("house build", () => answer({
            floors: floors === 1 ? 2 : 1,
            garage: garage === true,
            ...residents(people, kids),
            car: choice,
            walls: pick(WALL_KEYS, walls, last.walls),
            roof: pick(ROOF_KEYS, roof, last.roof),
            door: pick(DOOR_KEYS, door, last.door),
          }));
    })
    .catch(() => undefined);
}

/** `/scriptevent furn:house_answer <player name> cancel|build [garage] [people=..] [kids=..] [car=...]`: answers that player's next House form. */
function onAnswerEvent(message: string): void {
  const [name, what, ...words] = message.trim().split(/\s+/);
  if (!name || (what !== "cancel" && what !== "build")) return;
  answers.set(name, what === "cancel" ? undefined : houseOptionsFromWords(words));
}

/** Called once by main.ts. */
export function registerHouseOptions(): void {
  setHouseBuilder((dimension, origin, facing, player, words) => {
    const options = words ? houseOptionsFromWords(words) : player ? lastHouseOptions(player) : { ...DEFAULT_HOUSE_OPTIONS };
    return buildHouse(dimension, origin, facing, options, player);
  });
  system.afterEvents.scriptEventReceive.subscribe(
    (e) => {
      if (e.id === ANSWER_EVENT) safe("house answer", () => onAnswerEvent(e.message));
    },
    { namespaces: ["furn"] },
  );
  world.afterEvents.playerLeave.subscribe(({ playerId }) => void lastChoices.delete(playerId));
}
