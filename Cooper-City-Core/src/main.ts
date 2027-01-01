import { system, world, Direction, ItemStack, Player, type Block, type BlockPermutation, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { registerTownspeople } from "./townspeople.js";
import { registerCars } from "./cars.js";
import { registerMayor } from "./mayor.js";
import { registerShops } from "./shops.js";
import { registerBank } from "./bank.js";
import { registerForms } from "./forms.js";
import { registerBuildKits } from "./buildkits.js";
import { registerKitPlacer } from "./kitplacer.js";
import { registerHouseOptions } from "./houseoptions.js";
import { registerWrecker } from "./wrecker.js";
import { registerFarmers } from "./farmer.js";
import { registerOutdoorLights } from "./outdoorlights.js";
import { registerDaily } from "./daily.js";
import { placedTrafficLight, registerStreets, useStreetName } from "./streets.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
const SEAT_ENTITY = "furn:seat";
/** How high above the block's floor the invisible seat goes (in blocks): every couch and arm chair colour... */
const SOFA_SEAT_HEIGHT = 0.25;
/** ...and these styles (every colour / finish of the style, see styleOf()). */
const SEAT_HEIGHT: Record<string, number> = {
  dining_chair: 0.4,
  toilet: 0.35,
  modern_toilet: 0.35,
  bathtub: 0.1,
  clawfoot_bathtub: 0.2,
  bar_stool: 0.55,
  metal_bar_stool: 0.6,
  gaming_chair: 0.45,
  single_bed: 0.6,
  double_bed: 0.6,
  bunk_bed: 0.5,
};
const DEFAULT_SEAT_HEIGHT = 0.3;
/** Pillows, blankets, table lamps, flowers and the bonsai placed on top of one of these sink onto its seat / top (furn:low). */
const REST_ON = ["furn:couch_", "furn:armchair", "furn:coffee_table", "furn:round_coffee_table_", "furn:glass_coffee_table_"];
/** How often empty or orphaned seats are cleaned up (20 ticks = 1 second). */
const SEAT_CHECK_TICKS = 10;
/** Set to true if couch arms (and bathtub ends) show up on the joined side instead of the open ends. */
const SWAP_COUCH_ARMS = false;
/**
 * Rugs (Cooper City Living Room): a rug joins the rugs of the SAME id beside it into one big rug, in world
 * directions (rugs don't turn). Each side has a state, 1 = joined there (that side's border is hidden).
 * Round rugs (furn:round_rug_*) don't join. Must match the states and bone_visibility in the rug block JSON.
 */
const RUG_PREFIX = "furn:rug_";
const RUG_SIDES: Record<"north" | "east" | "south" | "west", string> = { north: "furn:rug_n", east: "furn:rug_e", south: "furn:rug_s", west: "furn:rug_w" };
/** Bathroom sounds. */
const FLUSH_SOUND = "bucket.empty_water";
const WATER_ON_SOUND = "bucket.empty_water";
const DRAIN_SOUND = "bucket.fill_water";
const RUNNING_WATER_SOUND = "liquid.water";
/** Roughly how often running water makes its sound (in ticks). */
const RUNNING_SOUND_TICKS = 40;
/** Where the water comes out, per style: [towards the back, up] in blocks from the block's floor centre. */
const SINK_SPOT: Record<string, [back: number, up: number]> = { sink: [2.2 / 16, 0.9], wall_sink: [2.2 / 16, 0.9], vessel_sink: [1.6 / 16, 1.12] };
const SHOWER_SPOT: Record<string, [back: number, up: number]> = { shower_head: [1 / 16, 0.72], rain_shower: [0, 0.72], handheld_shower: [4.5 / 16, 0.68] };
/** Fridge door sounds. */
const FRIDGE_SOUNDS: [open: string, close: string] = ["open.iron_trapdoor", "close.iron_trapdoor"];
/** Open / close sounds for cabinets and windows. */
const OPEN_SOUNDS: Record<string, [open: string, close: string]> = {
  "furn:vanity_cabinet": ["open.wooden_door", "close.wooden_door"],
  "furn:mirror_cabinet": ["open.wooden_door", "close.wooden_door"],
  "furn:wall_cabinet": ["open.wooden_door", "close.wooden_door"],
  "furn:kitchen_cabinet": ["open.wooden_door", "close.wooden_door"],
  "furn:bathroom_window": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:stove": ["open.iron_trapdoor", "close.iron_trapdoor"],
  "furn:cooktop": ["open.wooden_door", "close.wooden_door"],
  "furn:dishwasher": ["open.iron_trapdoor", "close.iron_trapdoor"],
  "furn:microwave": ["open.iron_trapdoor", "random.orb"],
  "furn:garbage_can": ["open.iron_trapdoor", "close.iron_trapdoor"],
  "furn:outdoor_garbage_can": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:hamper": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:nightstand": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:dresser": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:wardrobe": ["open.wooden_door", "close.wooden_door"],
  "furn:window_": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:tall_window_": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:wide_window_": ["open.wooden_trapdoor", "close.wooden_trapdoor"],
  "furn:front_door_black": ["open.iron_door", "close.iron_door"],
  "furn:front_door_": ["open.wooden_door", "close.wooden_door"],
  // Garage doors roll up and down: a rattle of metal (2026-12-28).
  "furn:garage_door_": ["open.iron_trapdoor", "close.iron_trapdoor"],
};
/** Beds: tapping one at night skips to morning (and sets your spawn there); in the day you sit on it. */
const NIGHT_START = 12542;
const NIGHT_END = 23459;
const MORNING_TIME = 0;
const GOOD_MORNING_MESSAGE = "Good morning! Your spawn point is set to this bed.";
const NOT_NIGHT_MESSAGE = "You can only sleep at night. Spawn point set.";
/** Clothes racks: tap to change what hangs on them (furn:clothes 0 shirts, 1 dresses, 2 jackets, 3 empty). */
const CLOTHES_MESSAGES = ["Shirts", "Dresses", "Jackets", "Empty rack"];
const CLOTHES_SOUND = "armor.equip_leather";

/** Fireplaces and the wood stove: tap to light / put out; tap a lit one holding raw food to cook it. */
const FIRE_ON_SOUND = "fire.ignite";
const FIRE_OFF_SOUND = "random.fizz";
const CRACKLE_SOUND = "block.campfire.crackle";
const CRACKLE_CHANCE = 0.3; // per tick of the block (every 10 game ticks)
/** Smoke goes up the chimney: it comes out above the roof (the highest block over the chimney), at most this many blocks up. */
const CHIMNEY_MAX_RISE = 32;
/** Roof chimneys (furn:chimney_*): smoke comes out of one placed on top of the column above the fireplace, or one block behind it. */
const CHIMNEY_PREFIX = "furn:chimney_";
const UNDER_STATE = "furn:under";
/** A roof chimney standing on a sloped roof, stairs or a bottom slab: its base reaches down into it. */
const ROOF_STATE = "furn:roof";
/** How high above the chimney block the smoke starts (the stove pipe's rain cap is taller). */
const CHIMNEY_SMOKE_UP: Record<string, number> = { "furn:chimney_pipe": 1.3 };
const COOK_TICKS = 60;
const COOK_START_SOUND = "random.fizz";
const COOK_DONE_SOUND = "random.pop";
const COOKING_MESSAGE = "Cooking...";
const COOKED: Record<string, string> = {
  "minecraft:beef": "minecraft:cooked_beef",
  "minecraft:porkchop": "minecraft:cooked_porkchop",
  "minecraft:chicken": "minecraft:cooked_chicken",
  "minecraft:mutton": "minecraft:cooked_mutton",
  "minecraft:rabbit": "minecraft:cooked_rabbit",
  "minecraft:cod": "minecraft:cooked_cod",
  "minecraft:salmon": "minecraft:cooked_salmon",
  "minecraft:potato": "minecraft:baked_potato",
  "minecraft:kelp": "minecraft:dried_kelp",
};
/** Where flames and smoke come from, in blocks: [firebox back, firebox up, chimney back]. */
const FIRE_SPOTS: Record<string, [number, number, number]> = { fireplace: [0.2, 0.25, 0.3], wood_stove: [0.05, 0.35, 0.15] };
/**
 * Coffee machine, toaster, blender, and the cooking utensils: frying pan, cooking pot,
 * kettle, mixing bowl (furn:step 0 ready -> 1 working -> 2 done).
 * Tap to start; after `ticks` it is done; tap again to drink / eat it.
 * busy: while working, every BUSY_FX_TICKS a sound (and a particle at [back, up] in blocks).
 * doneSteam: a puff of steam when it is done.
 */
type Gadget = {
  ticks: number;
  start: string;
  done: string;
  finish: string;
  message: string;
  doneSteam?: boolean;
  busy?: { sound: string; volume?: number; particle?: string; at?: [number, number] };
};
const GADGETS: Record<string, Gadget> = {
  coffee_machine: { ticks: 60, start: "bucket.empty_water", done: "random.orb", finish: "random.drink", message: "Ahh, fresh coffee!", doneSteam: true },
  toaster: { ticks: 80, start: "random.click", done: "random.pop", finish: "random.eat", message: "Crunchy toast!", doneSteam: true },
  blender: { ticks: 60, start: "block.grindstone.use", done: "random.click", finish: "random.drink", message: "Yummy smoothie!" },
  frying_pan: {
    ticks: 100, start: "random.fizz", done: "random.pop", finish: "random.eat", message: "Sunny-side up eggs!",
    busy: { sound: "random.fizz", volume: 0.35, particle: "minecraft:basic_smoke_particle", at: [0, 0.15] },
  },
  cooking_pot: {
    ticks: 120, start: "bucket.empty_water", done: "random.orb", finish: "random.drink", message: "Yummy soup!", doneSteam: true,
    busy: { sound: "bubble.pop", volume: 0.6, particle: "furn:steam", at: [0, 0.45] },
  },
  kettle: {
    ticks: 100, start: "bucket.empty_water", done: "note.flute", finish: "random.drink", message: "Tea time!", doneSteam: true,
    busy: { sound: "random.fizz", volume: 0.2 },
  },
  mixing_bowl: {
    ticks: 60, start: "dig.snow", done: "random.pop", finish: "random.eat", message: "Cake batter! Lick the spoon.",
    busy: { sound: "dig.snow", volume: 0.5 },
  },
};
/** How often a working gadget makes its busy sound / particle. */
const BUSY_FX_TICKS = 10;
/** Rubber duck squeak (a high chicken). */
const DUCK_SOUND = "mob.chicken.say";
const DUCK_PITCH = 1.8;
/** What the bathroom scale says (one at random). */
const SCALE_MESSAGES = [
  "The scale says: 12 cookies!",
  "The scale says: 3 pigs and a carrot!",
  "The scale says: 1 enderman (a small one)!",
  "The scale says: 40 rubber ducks!",
  "The scale says: 7 watermelons!",
  "The scale says: lighter than a feather!",
];
/**
 * Kitchen pieces that do something small when tapped: a sound, maybe a particle
 * (at [back, up] in blocks) and a message (one at random).
 */
const KITCHEN_FUN: Record<string, { sound: string; pitch?: number; volume?: number; particle?: string; at?: [number, number]; messages: string[] }> = {
  "furn:cutting_board": { sound: "hit.wood", messages: ["Chop chop!", "Carrots, chopped!"] },
  "furn:mugs": { sound: "random.drink", particle: "furn:steam", at: [0, 0.3], messages: ["Mmm, hot cocoa!", "A cup of tea!"] },
  "furn:cookbooks": {
    sound: "item.book.page_turn",
    messages: ["Recipe: pancakes with extra syrup!", "Recipe: creeper cupcakes (not explosive)!", "Recipe: golden carrot soup!", "Recipe: chocolate chip cookies!", "Recipe: pizza with everything!"],
  },
  "furn:spice_rack": { sound: "dig.sand", pitch: 1.4, messages: ["Achoo! Too much pepper!", "A pinch of salt!", "Cinnamon smells yummy!"] },
  "furn:cake_stand": { sound: "random.eat", messages: ["Yum, a slice of cake!"] },
  "furn:fruit_bowl": { sound: "random.eat", messages: ["Crunch! A juicy apple.", "A sweet orange!", "Banana break!"] },
  "furn:bread_box": { sound: "random.chestopen", pitch: 1.5, volume: 0.5, messages: ["Fresh bread!"] },
  "furn:canisters": { sound: "random.chestopen", pitch: 1.8, volume: 0.4, messages: ["Flour!", "Sugar!", "Cookies!"] },
  "furn:herb_pots": { sound: "bucket.empty_water", volume: 0.4, particle: "minecraft:villager_happy", at: [0, 0.4], messages: ["The herbs smell nice!"] },
  "furn:flower_vase": { sound: "random.pop", pitch: 1.5, volume: 0.5, particle: "minecraft:villager_happy", at: [0, 0.7], messages: ["The flowers smell lovely!"] },
  "furn:dish_rack": { sound: "random.click", pitch: 1.6, messages: ["Clink! The dishes are clean."] },
  "furn:plate_stack": { sound: "random.click", pitch: 1.6, messages: ["Clink! Who's hungry?"] },
  "furn:paper_towel_holder": { sound: "dig.cloth", messages: ["Rrrrip!"] },
  "furn:utensil_holder": { sound: "random.click", pitch: 1.3, messages: ["Spoon, spatula, ladle!"] },
};
/**
 * Cooper City Christmas pieces that do something small when tapped, the same way as KITCHEN_FUN:
 * presents rattle (no peeking!), stockings have something inside, the snowman shivers.
 */
const CHRISTMAS_FUN: typeof KITCHEN_FUN = {
  "furn:present_red": { sound: "dig.cloth", pitch: 1.4, messages: ["It rattles! No peeking until Christmas!", "Shake, shake... what could it be?"] },
  "furn:present_green": { sound: "dig.cloth", pitch: 1.2, messages: ["It's squishy! Maybe cosy socks?", "No peeking until Christmas!"] },
  "furn:present_blue": { sound: "dig.cloth", pitch: 1.6, messages: ["It's flat... a book? A game?", "No peeking until Christmas!"] },
  "furn:present_gold": { sound: "note.chime", messages: ["Ooh, it's heavy! Something special!", "It sparkles! No peeking!"] },
  "furn:present_striped": { sound: "note.bell", pitch: 1.5, messages: ["It jingles! Is it a bell?", "Jingle jingle! No peeking!"] },
  "furn:present_stack": { sound: "dig.cloth", pitch: 1.3, messages: ["So many presents! Wait for Christmas morning!", "One, two, three presents!"] },
  "furn:stocking_red": { sound: "dig.cloth", messages: ["Something's inside!", "A candy cane is peeking out!"] },
  "furn:stocking_green": { sound: "dig.cloth", messages: ["Something's inside!", "An orange in the toe!"] },
  "furn:stocking_blue": { sound: "dig.cloth", messages: ["Something's inside!", "Chocolate coins!"] },
  "furn:stocking_striped": { sound: "dig.cloth", messages: ["Something's inside!", "A lump of coal? Just kidding!"] },
  "furn:snowman": { sound: "dig.snow", particle: "minecraft:snowflake_particle", at: [0, 1.2], messages: ["Brrr! Happy holidays!", "I love the snow!", "Do you want to build a snowman?"] },
  "furn:santa_cookies": { sound: "random.eat", particle: "minecraft:villager_happy", at: [0, 0.4], messages: ["Santa will love these!", "Hey! Those are for Santa!"] },
  "furn:candy_cane": { sound: "random.eat", pitch: 1.4, messages: ["Minty!", "Crunch! Peppermint!"] },
  "furn:gingerbread_house": { sound: "random.eat", messages: ["Yum! Don't eat the roof!", "The gingerbread people live here!"] },
};
/** Aroma diffuser: puffs of steam and a fizz. */
const DIFFUSER_SOUND = "random.fizz";
const DIFFUSER_PUFFS = 4;
/** Stove and cooktop burners: sounds when switched on / off. */
const BURNER_SOUNDS: [on: string, off: string] = ["fire.ignite", "random.click"];
/** The longest row of bathtubs that fills or drains together. */
const MAX_TUB_ROW = 16;
const CLICK_SOUND = "random.click";
/** Chat message when a multi-block TV or fridge doesn't fit where it's placed. */
const NO_ROOM_MESSAGE = "Not enough room here.";
const SIT_SOUND = "dig.cloth";
/** What the tablet / phone says in chat for each screen (index = furn:screen state). */
const DEVICE_MESSAGES = [
  "§7Screen off. Bye bye!",
  "§bHome screen. Tap again to play a game!",
  "§aPlaying Block Jump! Watch out for the green cube!",
  "§dWatching funny pig videos. Oink oink!",
];
const DEVICE_SCREENS = DEVICE_MESSAGES.length; // states 0..3 in the block JSON

// ===== helpers =====
const POWER_STATE = "furn:on";
const SCREEN_STATE = "furn:screen";
const OPEN_STATE = "furn:open";
const CELL_STATE = "furn:cell";
const LAMP_OFF_STATE = "furn:off";

/** Styles that come in several colours / finishes: furn:<style> or furn:<style>_<variant>. */
const STYLES = ["frying_pan", "cooking_pot", "kettle", "mixing_bowl", "single_bed", "double_bed", "bunk_bed", "gaming_chair", "metal_bar_stool", "bar_stool", "coffee_machine", "toaster", "blender", "dining_chair", "modern_toilet", "toilet", "clawfoot_bathtub", "bathtub", "vessel_sink", "wall_sink", "sink", "rain_shower", "handheld_shower", "shower_head"];
function styleOf(typeId: string): string | undefined {
  return STYLES.find((st) => typeId === `furn:${st}` || typeId.startsWith(`furn:${st}_`));
}
const WATER_STATE = "furn:water";
const TICK_INTERVAL: Record<string, number> = { sink: 4, wall_sink: 4, vessel_sink: 4, shower_head: 3, rain_shower: 3, handheld_shower: 3, bathtub: 10, clawfoot_bathtub: 10 }; // = minecraft:tick in the block JSON
const JOIN_LEFT = "furn:join_left";
const JOIN_RIGHT = "furn:join_right";
const CORNER = "furn:corner";
const DIMENSIONS = ["overworld", "nether", "the_end"];

type Cardinal = "north" | "south" | "east" | "west";
const STEP: Record<Cardinal, Vector3> = {
  north: { x: 0, y: 0, z: -1 },
  south: { x: 0, y: 0, z: 1 },
  east: { x: 1, y: 0, z: 0 },
  west: { x: -1, y: 0, z: 0 },
};
/** The left hand of someone sitting and facing this way. */
const LEFT_OF: Record<Cardinal, Cardinal> = { north: "west", west: "south", south: "east", east: "north" };
const OPPOSITE: Record<Cardinal, Cardinal> = { north: "south", south: "north", east: "west", west: "east" };
/** Entity yaw for facing each way (0 = south). */
const YAW: Record<Cardinal, number> = { south: 0, west: 90, north: 180, east: -90 };

// Custom block states are not in the vanilla type list, so read/write them loosely.
function getNum(perm: BlockPermutation, state: string): number {
  const v = perm.getState(state as never) as unknown;
  return typeof v === "number" ? v : 0;
}
function withNum(perm: BlockPermutation, state: string, value: number): BlockPermutation {
  return perm.withState(state as never, value as never);
}
function facing(perm: BlockPermutation): Cardinal {
  const v = perm.getState("minecraft:cardinal_direction") as unknown;
  return v === "south" || v === "east" || v === "west" ? v : "north";
}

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
    console.warn(`[Cooper City] ${label}: ${String(err)}`);
  }
}

// ===== power: TVs, gaming PC, game console =====
// ===== Multi-block TVs =====
// A W x H TV is W x H blocks of one type; furn:cell says which slice each is
// (0 = the anchor, where the player placed it). Must match BIG_TV_SIZES and
// bigTvCells() in art/make-models.mjs.
const BIG_TV_SIZES: Record<string, [w: number, h: number]> = { medium: [2, 1], large: [3, 2], xl: [4, 3] };

/** w = blocks to the viewer's right, h = up, d = away from the viewer (beds lie 2 deep: foot, then head). */
type Shape = { w: number; h: number; d: number; ceiling: boolean };
const MULTI_BLOCKS: [prefix: string, w: number, h: number, d: number][] = [
  ["furn:fridge_", 1, 2, 1],
  ["furn:arcade_machine_", 1, 2, 1],
  ["furn:wardrobe_", 1, 2, 1],
  ["furn:single_bed_", 1, 1, 2],
  ["furn:double_bed_", 2, 1, 2],
  ["furn:bunk_bed_", 1, 2, 2],
  ["furn:fireplace_", 2, 2, 1],
  ["furn:wood_stove", 1, 2, 1],
  // Masonry roof chimneys are 2 wide like the fireplaces (the stove pipe is 1 block).
  ["furn:chimney_stone", 2, 1, 1],
  ["furn:chimney_brick", 2, 1, 1],
  ["furn:chimney_white", 2, 1, 1],
  // Windows (the 1x1 one is a plain block).
  ["furn:tall_window_", 1, 2, 1],
  ["furn:wide_window_", 2, 1, 1],
  ["furn:picture_window_", 2, 2, 1],
  ["furn:front_door_", 1, 2, 1],
  // Outdoor lights (Cooper City Building): the lamp post, lantern in the top cell. The rest is in outdoorlights.ts.
  ["furn:lamp_post_", 1, 3, 1],
  // Garage door (2026-12-28): 3 wide, 2 high; the player places the bottom middle.
  ["furn:garage_door_", 3, 2, 1],
  // Streets (Cooper City Town): src/streets.ts.
  ["furn:street_lamp", 1, 3, 1],
  ["furn:traffic_light", 1, 3, 1],
  ["furn:stop_sign", 1, 2, 1],
  ["furn:speed_limit_sign", 1, 2, 1],
  ["furn:street_name_sign", 1, 2, 1],
];
function bigTvShape(typeId: string): Shape | undefined {
  const mb = MULTI_BLOCKS.find(([p]) => typeId.startsWith(p));
  if (mb) return { w: mb[1], h: mb[2], d: mb[3], ceiling: false };
  const m = /^furn:(medium|large|xl)_(stand|wall|ceiling)_tv$/.exec(typeId);
  if (!m) return undefined;
  const [w, h] = BIG_TV_SIZES[m[1]];
  return { w, h, d: 1, ceiling: m[2] === "ceiling" };
}

/** Cell offsets [column, row, depth] relative to the anchor, index = furn:cell. Must match the block generators. */
function bigTvCells(w: number, h: number, ceiling: boolean, d = 1): [number, number, number][] {
  const ac = Math.floor((w - 1) / 2);
  const ar = ceiling ? h - 1 : 0;
  const cells: [number, number, number][] = [[0, 0, 0]];
  for (let k = 0; k < d; k++) for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (k !== 0 || c !== ac || r !== ar) cells.push([c - ac, r - ar, k]);
  return cells;
}

const FRONT: Record<string, Vector3> = {
  north: { x: 0, y: 0, z: -1 },
  south: { x: 0, y: 0, z: 1 },
  west: { x: -1, y: 0, z: 0 },
  east: { x: 1, y: 0, z: 0 },
};

/** World positions of every cell of the TV that `perm` (at `at`) belongs to, index = furn:cell. */
function bigTvPositions(at: Vector3, perm: BlockPermutation): Vector3[] | undefined {
  const shape = bigTvShape(perm.type.id);
  if (!shape) return undefined;
  const f = FRONT[String(perm.getState("minecraft:cardinal_direction" as never))] ?? FRONT.north;
  // The viewer stands in front, looking back at the screen: their right hand.
  const right = { x: f.z, z: -f.x };
  const cells = bigTvCells(shape.w, shape.h, shape.ceiling, shape.d);
  const [mc, mr, mk] = cells[getNum(perm, CELL_STATE)] ?? [0, 0, 0];
  // Depth goes away from the viewer: against the front.
  const anchor = { x: at.x - right.x * mc + f.x * mk, y: at.y - mr, z: at.z - right.z * mc + f.z * mk };
  return cells.map(([c, r, k]) => ({ x: anchor.x + right.x * c - f.x * k, y: anchor.y + r, z: anchor.z + right.z * c - f.z * k }));
}

/** Blocks of the same TV (same type, same direction, right cell), index = furn:cell. */
function bigTvBlocks(dimension: Dimension, at: Vector3, perm: BlockPermutation): (Block | undefined)[] {
  const dir = perm.getState("minecraft:cardinal_direction" as never);
  return (bigTvPositions(at, perm) ?? []).map((pos, i) => {
    const b = dimension.getBlock(pos);
    if (!b || b.typeId !== perm.type.id) return undefined;
    const p = b.permutation;
    return p.getState("minecraft:cardinal_direction" as never) === dir && getNum(p, CELL_STATE) === i ? b : undefined;
  });
}

function bigTvFits(dimension: Dimension, at: Vector3, perm: BlockPermutation): boolean {
  return (bigTvPositions(at, perm) ?? []).slice(1).every((pos) => {
    const b = dimension.getBlock(pos);
    return b !== undefined && (b.isAir || b.typeId === "minecraft:short_grass" || b.typeId === "minecraft:snow_layer");
  });
}

function placeBigTv(block: Block): void {
  const perm = block.permutation;
  if (getNum(perm, CELL_STATE) !== 0) return;
  const positions = bigTvPositions(block.location, perm) ?? [];
  if (!bigTvFits(block.dimension, block.location, perm)) {
    // Shouldn't happen (checked before placing), but never leave half a TV.
    block.setType("minecraft:air");
    return;
  }
  positions.forEach((pos, i) => {
    if (i > 0) block.dimension.getBlock(pos)?.setPermutation(withNum(perm, CELL_STATE, i));
  });
  // Chimney stacks: crown only on the top.
  for (const pos of positions) {
    const b = block.dimension.getBlock(pos);
    capChimney(b);
    capChimney(b?.below());
  }
}

function breakBigTv(dimension: Dimension, at: Vector3, perm: BlockPermutation): void {
  const cells = bigTvBlocks(dimension, at, perm);
  for (const b of cells) b?.setType("minecraft:air");
  if (perm.type.id.startsWith(CHIMNEY_PREFIX))
    system.run(() => safe("chimney uncap", () => (bigTvPositions(at, perm) ?? []).forEach((pos) => capChimney(dimension.getBlock({ ...pos, y: pos.y - 1 })))));
}

function toggleBigTv(block: Block): void {
  const on = getNum(block.permutation, POWER_STATE) === 1 ? 0 : 1;
  for (const b of bigTvBlocks(block.dimension, block.location, block.permutation)) b?.setPermutation(withNum(b.permutation, POWER_STATE, on));
  block.dimension.playSound(CLICK_SOUND, block.center());
}

function toggleFridge(block: Block): void {
  const open = getNum(block.permutation, OPEN_STATE) === 1 ? 0 : 1;
  for (const b of bigTvBlocks(block.dimension, block.location, block.permutation)) b?.setPermutation(withNum(b.permutation, OPEN_STATE, open));
  const sounds = Object.entries(OPEN_SOUNDS).find(([id]) => block.typeId.startsWith(id))?.[1] ?? FRIDGE_SOUNDS;
  block.dimension.playSound(sounds[open ? 0 : 1], block.center());
}

/** Beds: sleep through the night (and set the spawn point), or sit on it in the day. */
function useBed(block: Block, player?: Player): void {
  if (!player) return;
  const { x, y, z } = block.location;
  player.setSpawnPoint({ dimension: block.dimension, x, y, z });
  const t = world.getTimeOfDay();
  if (t >= NIGHT_START && t <= NIGHT_END) {
    world.setTimeOfDay(MORNING_TIME);
    player.sendMessage(GOOD_MORNING_MESSAGE);
    return;
  }
  player.onScreenDisplay.setActionBar(NOT_NIGHT_MESSAGE);
  sit(block, player);
}

const CLOTHES_STATE = "furn:clothes";
function nextClothes(block: Block, player?: Player): void {
  const next = (getNum(block.permutation, CLOTHES_STATE) + 1) % CLOTHES_MESSAGES.length;
  block.setPermutation(withNum(block.permutation, CLOTHES_STATE, next));
  block.dimension.playSound(CLOTHES_SOUND, block.center());
  player?.onScreenDisplay.setActionBar(CLOTHES_MESSAGES[next]);
}

const LOW_STATE = "furn:low";
const restsOn = (typeId: string): boolean => REST_ON.some((p) => typeId.startsWith(p));
/** A resting piece sinks onto a couch seat or coffee table below it. */
function settle(block: Block): void {
  const below = block.below();
  const low = below && restsOn(below.typeId) ? 1 : 0;
  if (getNum(block.permutation, LOW_STATE) !== low) block.setPermutation(withNum(block.permutation, LOW_STATE, low));
}

// ===== fireplaces =====
function fireSpots(typeId: string): [number, number, number] {
  return typeId.startsWith("furn:wood_stove") ? FIRE_SPOTS.wood_stove : FIRE_SPOTS.fireplace;
}
/** Middle of a row of cells, at floor level. */
function rowCenter(cells: Vector3[]): Vector3 {
  const n = cells.length;
  return { x: cells.reduce((a, c) => a + c.x, 0) / n + 0.5, y: cells[0].y, z: cells.reduce((a, c) => a + c.z, 0) / n + 0.5 };
}
/** Raw food in the hand of someone at a lit fire: take one, give back the cooked one after a moment. */
function cook(block: Block, player: Player): boolean {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return false;
  const slot = player.selectedSlotIndex;
  const held = inv.getItem(slot);
  const cooked = held ? COOKED[held.typeId] : undefined;
  if (!held || !cooked) return false;
  if (held.amount <= 1) inv.setItem(slot, undefined);
  else {
    held.amount -= 1;
    inv.setItem(slot, held);
  }
  const dimension = block.dimension;
  const at = block.center();
  dimension.playSound(COOK_START_SOUND, at);
  player.onScreenDisplay.setActionBar(COOKING_MESSAGE);
  system.runTimeout(
    () =>
      safe("cooked", () => {
        const food = new ItemStack(cooked, 1);
        const left = player.isValid ? player.getComponent("minecraft:inventory")?.container?.addItem(food) : food;
        if (left) dimension.spawnItem(left, player.isValid ? player.location : at);
        dimension.playSound(COOK_DONE_SOUND, player.isValid ? player.location : at);
      }),
    COOK_TICKS,
  );
  return true;
}
/** Tap: cook raw food on a lit fire, otherwise light it / put it out (every cell together). */
function useFireplace(block: Block, player?: Player): void {
  const on = getNum(block.permutation, POWER_STATE) === 1;
  if (on && player && cook(block, player)) return;
  for (const b of bigTvBlocks(block.dimension, block.location, block.permutation)) b?.setPermutation(withNum(b.permutation, POWER_STATE, on ? 0 : 1));
  block.dimension.playSound(on ? FIRE_OFF_SOUND : FIRE_ON_SOUND, block.center());
}
/** Y of the highest block over the chimney (the roof, or a real chimney built above), else the fireplace's own top. */
function roofAbove(dimension: Dimension, at: { x: number; z: number }, topY: number): number {
  try {
    const roof = dimension.getTopmostBlock(at, topY + CHIMNEY_MAX_RISE);
    return roof && roof.location.y > topY ? roof.location.y : topY;
  } catch {
    return topY; // unloaded or outside the world
  }
}
/** A roof chimney at the top of a column above the fireplace's top row (or one block further back). */
function roofChimney(dimension: Dimension, topCells: Vector3[], back: Vector3, topY: number): { x: number; y: number; z: number; typeId: string } | undefined {
  for (const k of [0, 1])
    for (const c of topCells) {
      try {
        const b = dimension.getTopmostBlock({ x: c.x + back.x * k, z: c.z + back.z * k }, topY + CHIMNEY_MAX_RISE);
        if (b && b.location.y > topY && b.typeId.startsWith(CHIMNEY_PREFIX)) {
          // A 2-wide chimney smokes from its middle.
          const all = bigTvPositions(b.location, b.permutation);
          const mid = all ? rowCenter(all) : { x: b.location.x + 0.5, z: b.location.z + 0.5 };
          return { x: mid.x - 0.5, y: b.location.y, z: mid.z - 0.5, typeId: b.typeId };
        }
      } catch {
        // unloaded or outside the world
      }
    }
  return undefined;
}
/** Does the block under a chimney have a low top it should reach down into? A sloped roof, stairs, a bottom slab. */
function sinksChimney(below: Block | undefined): boolean {
  if (!below) return false;
  const id = below.typeId;
  if (id.startsWith("furn:") && id.endsWith("_roof")) return true;
  if (id.endsWith("_stairs")) return below.permutation.getState("upside_down_bit" as never) !== (true as never);
  if (id.endsWith("_slab")) return below.permutation.getState("minecraft:vertical_half" as never) === ("bottom" as never);
  return false;
}
/**
 * Stacked chimneys: only the top one shows its crown (furn:under 0). A chimney on a sloped roof (or stairs, a bottom
 * slab) reaches down into it (furn:roof 1, bone "base"), so it comes up out of the roof instead of floating over it.
 */
function capChimney(block: Block | undefined): void {
  if (!block?.typeId.startsWith(CHIMNEY_PREFIX)) return;
  const under = block.above()?.typeId.startsWith(CHIMNEY_PREFIX) ? 1 : 0;
  const roof = sinksChimney(block.below()) ? 1 : 0;
  let perm = block.permutation;
  if (getNum(perm, UNDER_STATE) !== under) perm = withNum(perm, UNDER_STATE, under);
  if (getNum(perm, ROOF_STATE) !== roof) perm = withNum(perm, ROOF_STATE, roof);
  if (perm !== block.permutation) block.setPermutation(perm);
}
/** The anchor of a lit fire: flames in the firebox, smoke out of the chimney (above the roof indoors), crackling. */
function fireplaceTick(block: Block): void {
  const perm = block.permutation;
  if (getNum(perm, CELL_STATE) !== 0 || getNum(perm, POWER_STATE) !== 1) return;
  const shape = bigTvShape(perm.type.id);
  const cells = bigTvPositions(block.location, perm);
  if (!shape || !cells) return;
  const back = STEP[OPPOSITE[facing(perm)]];
  const [fireBack, fireUp, chimneyBack] = fireSpots(perm.type.id);
  const bottom = rowCenter(cells.slice(0, shape.w));
  const top = rowCenter(cells.slice(-shape.w));
  const firebox = { x: bottom.x + back.x * fireBack, y: bottom.y + fireUp, z: bottom.z + back.z * fireBack };
  const dimension = block.dimension;
  dimension.spawnParticle("furn:fire_flame", firebox);
  const chimney = { x: top.x + back.x * chimneyBack, z: top.z + back.z * chimneyBack };
  const stack = roofChimney(dimension, cells.slice(-shape.w), back, top.y);
  if (stack) dimension.spawnParticle("furn:chimney_smoke", { x: stack.x + 0.5, y: stack.y + (CHIMNEY_SMOKE_UP[stack.typeId] ?? 1.05), z: stack.z + 0.5 });
  else dimension.spawnParticle("furn:chimney_smoke", { ...chimney, y: roofAbove(dimension, chimney, top.y) + 1.05 });
  if (Math.random() < CRACKLE_CHANCE) dimension.playSound(CRACKLE_SOUND, firebox, { volume: 0.6 });
}

/** Lights start on (furn:off 0); a tap switches them off and on. */
function toggleLamp(block: Block): void {
  const perm = block.permutation;
  block.setPermutation(withNum(perm, LAMP_OFF_STATE, getNum(perm, LAMP_OFF_STATE) === 1 ? 0 : 1));
  block.dimension.playSound(CLICK_SOUND, block.center());
}

/** Stoves and cooktops: tapping the top switches the burners (furn:on), any other side opens the oven / cupboard. */
function useStove(block: Block, face: Direction): void {
  if (face !== Direction.Up) return toggleOpen(block);
  const perm = block.permutation;
  const on = getNum(perm, POWER_STATE) === 1 ? 0 : 1;
  block.setPermutation(withNum(perm, POWER_STATE, on));
  block.dimension.playSound(BURNER_SOUNDS[on ? 0 : 1], block.center());
}

const STEP_STATE = "furn:step";
function useGadget(block: Block, player?: Player): void {
  const g = GADGETS[styleOf(block.typeId) ?? ""];
  if (!g) return;
  const perm = block.permutation;
  const step = getNum(perm, STEP_STATE);
  if (step === 1) return; // still working
  if (step === 2) {
    block.setPermutation(withNum(perm, STEP_STATE, 0));
    block.dimension.playSound(g.finish, block.center());
    player?.onScreenDisplay.setActionBar(g.message);
    return;
  }
  block.setPermutation(withNum(perm, STEP_STATE, 1));
  block.dimension.playSound(g.start, block.center());
  const { dimension, location, typeId } = block;
  const busy = g.busy;
  if (busy) {
    // Sizzle / bubble / whisk while it works (stops once the step moves on).
    for (let t = BUSY_FX_TICKS; t < g.ticks; t += BUSY_FX_TICKS)
      system.runTimeout(
        () =>
          safe("gadget busy", () => {
            const b = dimension.getBlock(location);
            if (!b || b.typeId !== typeId || getNum(b.permutation, STEP_STATE) !== 1) return;
            dimension.playSound(busy.sound, b.center(), { volume: busy.volume ?? 1 });
            if (busy.particle) particle(b, busy.particle, inBlock(b, ...(busy.at ?? [0, 0.4])));
          }),
        t,
      );
  }
  system.runTimeout(
    () =>
      safe("gadget done", () => {
        const b = dimension.getBlock(location);
        if (!b || b.typeId !== typeId || getNum(b.permutation, STEP_STATE) !== 1) return;
        b.setPermutation(withNum(b.permutation, STEP_STATE, 2));
        dimension.playSound(g.done, b.center());
        if (g.doneSteam) particle(b, "furn:steam", inBlock(b, 0, 0.45));
      }),
    g.ticks,
  );
}

/** Rubber duck, bathroom scale, aroma diffuser, and the pieces in KITCHEN_FUN and CHRISTMAS_FUN. */
function useFun(block: Block, player?: Player): void {
  const at = block.center();
  const fun = KITCHEN_FUN[block.typeId] ?? CHRISTMAS_FUN[block.typeId];
  if (fun) {
    block.dimension.playSound(fun.sound, at, { pitch: fun.pitch ?? 1, volume: fun.volume ?? 1 });
    if (fun.particle) particle(block, fun.particle, inBlock(block, ...(fun.at ?? [0, 0.4])));
    player?.onScreenDisplay.setActionBar(fun.messages[Math.floor(Math.random() * fun.messages.length)]);
    return;
  }
  switch (block.typeId) {
    case "furn:rubber_duck":
      block.dimension.playSound(DUCK_SOUND, at, { pitch: DUCK_PITCH });
      break;
    case "furn:bathroom_scale":
      block.dimension.playSound(CLICK_SOUND, at);
      player?.onScreenDisplay.setActionBar(SCALE_MESSAGES[Math.floor(Math.random() * SCALE_MESSAGES.length)]);
      break;
    case "furn:diffuser":
      block.dimension.playSound(DIFFUSER_SOUND, at, { volume: 0.4 });
      for (let i = 0; i < DIFFUSER_PUFFS; i++) system.runTimeout(() => safe("diffuser puff", () => particle(block, "furn:steam", inBlock(block, 0, 0.4))), i * 5);
      break;
  }
}

function togglePower(block: Block): void {
  const perm = block.permutation;
  block.setPermutation(withNum(perm, POWER_STATE, getNum(perm, POWER_STATE) === 1 ? 0 : 1));
  block.dimension.playSound(CLICK_SOUND, block.center());
}

// ===== tablet / phone: off -> home -> game -> pig video -> off =====
function nextScreen(block: Block, player?: Player): void {
  const perm = block.permutation;
  const next = (getNum(perm, SCREEN_STATE) + 1) % DEVICE_SCREENS;
  block.setPermutation(withNum(perm, SCREEN_STATE, next));
  block.dimension.playSound(CLICK_SOUND, block.center());
  player?.sendMessage(DEVICE_MESSAGES[next] ?? "");
}

// ===== sitting =====
/** Seat height for a block you can sit on, undefined for anything else. */
function seatHeight(typeId: string): number | undefined {
  if (typeId.startsWith("furn:couch_") || typeId === "furn:armchair" || typeId.startsWith("furn:armchair_")) return SOFA_SEAT_HEIGHT;
  const style = styleOf(typeId);
  return style === undefined ? undefined : SEAT_HEIGHT[style];
}
function seatsAt(dimension: Dimension, block: Block): Entity[] {
  return dimension.getEntities({ type: SEAT_ENTITY, location: block.center(), maxDistance: 0.9 });
}

function sit(block: Block, player: Player): void {
  if (player.getComponent("minecraft:riding")) return; // already sitting somewhere
  const dim = block.dimension;
  const found = seatsAt(dim, block);
  // Keep at most one seat per block.
  for (const extra of found.slice(1)) extra.remove();
  let seat = found[0];
  if (seat) {
    const riders = seat.getComponent("minecraft:rideable")?.getRiders() ?? [];
    if (riders.length > 0) {
      player.onScreenDisplay.setActionBar("Someone is already sitting here!");
      return;
    }
  } else {
    const floor = block.bottomCenter();
    const y = floor.y + (seatHeight(block.typeId) ?? DEFAULT_SEAT_HEIGHT);
    seat = dim.spawnEntity(SEAT_ENTITY, { x: floor.x, y, z: floor.z });
  }
  seat.setRotation({ x: 0, y: YAW[facing(block.permutation)] });
  const ok = seat.getComponent("minecraft:rideable")?.addRider(player) ?? false;
  if (!ok) {
    seat.remove();
    return;
  }
  dim.playSound(SIT_SOUND, block.center());
}

function removeSeats(dimension: Dimension, block: Block): void {
  for (const seat of seatsAt(dimension, block)) seat.remove();
}

// Every few ticks: remove seats nobody sits on, or whose furniture is gone.
function cleanSeats(): void {
  for (const id of DIMENSIONS) {
    safe("seat cleanup", () => {
      const dim = world.getDimension(id);
      for (const seat of dim.getEntities({ type: SEAT_ENTITY })) {
        const riders = seat.getComponent("minecraft:rideable")?.getRiders() ?? [];
        const under = dim.getBlock(seat.location);
        const onFurniture = under !== undefined && seatHeight(under.typeId) !== undefined;
        if (riders.length === 0 || !onFurniture) {
          seat.remove();
          // Standing up from the toilet flushes it; getting out of the bath drains it.
          const style = under === undefined ? undefined : styleOf(under.typeId);
          if (riders.length === 0 && under && (style === "toilet" || style === "modern_toilet")) flush(under);
          if (riders.length === 0 && under && (style === "bathtub" || style === "clawfoot_bathtub")) setTubWater(under, 0);
        }
      }
    });
  }
}

// ===== couches join into long sofas, bathtubs into long baths =====
/** Blocks that join with neighbours of the same group facing the same way. */
function joinGroup(typeId: string): string | undefined {
  if (typeId.startsWith("furn:couch_")) return "couch";
  // Bathtubs join only the same style and colour (the models must line up).
  const style = styleOf(typeId);
  if (style === "bathtub" || style === "clawfoot_bathtub") return typeId;
  return undefined;
}
function sameRow(a: Block, b: Block | undefined): boolean {
  const g = joinGroup(a.typeId);
  return g !== undefined && b !== undefined && joinGroup(b.typeId) === g && facing(b.permutation) === facing(a.permutation);
}

function isCouch(block: Block | undefined): block is Block {
  return block !== undefined && joinGroup(block.typeId) === "couch";
}

/**
 * Corners (like stairs): a couch whose FRONT neighbour is a couch facing
 * sideways becomes a corner piece, with a second backrest on the side that
 * neighbour turns its back to. 0 = no corner, 1 = backrest on the left, 2 = on the right.
 */
function cornerOf(block: Block, face: Cardinal): number {
  const front = block.offset(STEP[face]);
  if (!isCouch(front)) return 0;
  const f = facing(front.permutation);
  if (f === OPPOSITE[LEFT_OF[face]]) return 1; // it faces my right, so its back is on my left
  if (f === LEFT_OF[face]) return 2;
  return 0;
}

function updateCouch(block: Block | undefined): void {
  if (block === undefined || joinGroup(block.typeId) === undefined) return;
  const perm = block.permutation;
  const face = facing(perm);
  const couch = isCouch(block);
  const joined = (dir: Cardinal): number => {
    const n = block.offset(STEP[dir]);
    if (sameRow(block, n)) return 1;
    // A corner piece beside me whose front points at me: join into it (no arm on that side).
    return couch && isCouch(n) && facing(n.permutation) === OPPOSITE[dir] && cornerOf(n, OPPOSITE[dir]) !== 0 ? 1 : 0;
  };
  let left = joined(LEFT_OF[face]);
  let right = joined(OPPOSITE[LEFT_OF[face]]);
  let corner = couch ? cornerOf(block, face) : 0;
  if (SWAP_COUCH_ARMS) {
    [left, right] = [right, left];
    if (corner !== 0) corner = 3 - corner;
  }
  if (getNum(perm, JOIN_LEFT) === left && getNum(perm, JOIN_RIGHT) === right && (!couch || getNum(perm, CORNER) === corner)) return;
  let next = withNum(withNum(perm, JOIN_LEFT, left), JOIN_RIGHT, right);
  if (couch) next = withNum(next, CORNER, corner);
  block.setPermutation(next);
}

function updateCouchesAround(block: Block): void {
  updateCouch(block);
  for (const dir of Object.keys(STEP) as Cardinal[]) updateCouch(block.offset(STEP[dir]));
}

// ===== rugs join into big rugs of any size or shape =====
/** Sets a rug's side states from its four neighbours: 1 where a rug of the same id is (no facing, world directions). */
function updateRug(block: Block | undefined): void {
  if (block === undefined || !block.typeId.startsWith(RUG_PREFIX)) return;
  const same = (dir: Cardinal): number => {
    try {
      return block.offset(STEP[dir])?.typeId === block.typeId ? 1 : 0;
    } catch {
      return 0; // the neighbour is in an unloaded chunk or outside the world
    }
  };
  const perm = block.permutation;
  const sides = (Object.keys(RUG_SIDES) as Cardinal[]).map((dir) => [RUG_SIDES[dir], same(dir)] as const);
  if (sides.every(([state, v]) => getNum(perm, state) === v)) return;
  block.setPermutation(sides.reduce((p, [state, v]) => withNum(p, state, v), perm));
}

/** A rug was placed or broken here: update it and its four neighbours. */
function updateRugsAround(block: Block): void {
  updateRug(block);
  for (const dir of Object.keys(STEP) as Cardinal[]) safe("rug neighbour", () => updateRug(block.offset(STEP[dir])));
}

// ===== bathroom =====
/** A point inside the block: `back` blocks towards the back of the model, `up` blocks above the floor. */
function inBlock(block: Block, back: number, up: number): Vector3 {
  const b = STEP[OPPOSITE[facing(block.permutation)]];
  const f = block.bottomCenter();
  return { x: f.x + b.x * back, y: f.y + up, z: f.z + b.z * back };
}
function particle(block: Block, id: string, at: Vector3): void {
  block.dimension.spawnParticle(id, at);
}
/** Running water sounds now and then, not every tick. */
function maybeRunningSound(block: Block): void {
  const interval = TICK_INTERVAL[styleOf(block.typeId) ?? ""] ?? 4;
  if (Math.random() < interval / RUNNING_SOUND_TICKS) block.dimension.playSound(RUNNING_WATER_SOUND, block.center(), { volume: 0.5 });
}

function flush(block: Block): void {
  block.dimension.playSound(FLUSH_SOUND, block.center());
  particle(block, "furn:splash", inBlock(block, 0, 0.65));
}

/** Sink and shower: tap on / off. */
function toggleWater(block: Block): boolean {
  const perm = block.permutation;
  const on = getNum(perm, POWER_STATE) === 1 ? 0 : 1;
  block.setPermutation(withNum(perm, POWER_STATE, on));
  block.dimension.playSound(on ? WATER_ON_SOUND : CLICK_SOUND, block.center());
  return on === 1;
}

/** Holding an empty bucket at the sink fills it with water. */
function fillBucket(block: Block, player: Player): boolean {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return false;
  const slot = player.selectedSlotIndex;
  const held = inv.getItem(slot);
  if (held?.typeId !== "minecraft:bucket") return false;
  const full = new ItemStack("minecraft:water_bucket", 1);
  if (held.amount <= 1) {
    inv.setItem(slot, full);
  } else {
    held.amount -= 1;
    inv.setItem(slot, held);
    const left = inv.addItem(full);
    if (left) block.dimension.spawnItem(left, player.location);
  }
  block.dimension.playSound("bucket.fill_water", block.center());
  return true;
}

function sinkTick(block: Block): void {
  if (getNum(block.permutation, POWER_STATE) !== 1) return;
  const [back, up] = SINK_SPOT[styleOf(block.typeId) ?? "sink"] ?? SINK_SPOT.sink;
  particle(block, "furn:tap_drops", inBlock(block, back, up));
  maybeRunningSound(block);
}

function showerTick(block: Block): void {
  if (getNum(block.permutation, POWER_STATE) !== 1) return;
  const [back, up] = SHOWER_SPOT[styleOf(block.typeId) ?? "shower_head"] ?? SHOWER_SPOT.shower_head;
  particle(block, "furn:shower_drops", inBlock(block, back, up));
  maybeRunningSound(block);
}

/** This bathtub and the tubs joined to it, left and right. */
function tubRow(block: Block): Block[] {
  const row = [block];
  const face = facing(block.permutation);
  for (const dir of [LEFT_OF[face], OPPOSITE[LEFT_OF[face]]]) {
    let next = block.offset(STEP[dir]);
    while (row.length < MAX_TUB_ROW && next !== undefined && sameRow(block, next)) {
      row.push(next);
      next = next.offset(STEP[dir]);
    }
  }
  return row;
}

function setTubWater(block: Block, water: number): void {
  for (const tub of tubRow(block)) {
    if (getNum(tub.permutation, WATER_STATE) !== water) tub.setPermutation(withNum(tub.permutation, WATER_STATE, water));
  }
  block.dimension.playSound(water ? WATER_ON_SOUND : DRAIN_SOUND, block.center());
}

/** Empty tub: fill it. Full tub: get in. */
function useBathtub(block: Block, player?: Player): void {
  if (getNum(block.permutation, WATER_STATE) === 0) {
    setTubWater(block, 1);
    particle(block, "furn:splash", inBlock(block, 0, 0.5));
    player?.onScreenDisplay.setActionBar("Bath is ready! Tap again to get in.");
  } else if (player) {
    sit(block, player);
  }
}

function bathtubTick(block: Block): void {
  if (getNum(block.permutation, WATER_STATE) !== 1) return;
  if (Math.random() < 0.5) particle(block, "furn:steam", inBlock(block, 0, 0.55));
}

/** Cabinets and the window: open / close. */
function toggleOpen(block: Block): void {
  const perm = block.permutation;
  const open = getNum(perm, OPEN_STATE) === 1 ? 0 : 1;
  block.setPermutation(withNum(perm, OPEN_STATE, open));
  // Finishes (e.g. furn:vanity_cabinet_sage) share the sounds of their base block.
  const sounds = Object.entries(OPEN_SOUNDS).find(([id]) => block.typeId.startsWith(id))?.[1];
  block.dimension.playSound(sounds ? sounds[open ? 0 : 1] : CLICK_SOUND, block.center());
}

// ===== register the custom components named in packs/BP/blocks/*.json =====
system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent("furn:power", {
    onPlayerInteract: ({ block }) => safe("power", () => togglePower(block)),
  });
  // Multi-block TVs and fridges: room check, fill, break together; tap = power / doors.
  for (const [name, interact, tick, placed] of [
    ["furn:big_tv", toggleBigTv],
    ["furn:fridge", toggleFridge],
    ["furn:bed", useBed],
    ["furn:fireplace", useFireplace, fireplaceTick],
    ["furn:chimney_wide", undefined],
    ["furn:multi", undefined], // multi-block with nothing to tap (picture windows, stop and speed limit signs)
    // Streets (src/streets.ts): tap a street-name sign for the next name; a traffic light's head joins the clock.
    ["furn:street_name", useStreetName],
    ["furn:traffic_light", undefined, undefined, placedTrafficLight],
  ] as [string, ((block: Block, player?: Player) => void) | undefined, ((block: Block) => void)?, ((block: Block) => void)?][]) {
    blockComponentRegistry.registerCustomComponent(name, {
      beforeOnPlayerPlace: (e) =>
        safe(`${name} check`, () => {
          if (bigTvFits(e.block.dimension, e.block.location, e.permutationToPlace)) return;
          e.cancel = true;
          const player = e.player;
          if (player) system.run(() => player.sendMessage(NO_ROOM_MESSAGE));
        }),
      onPlace: ({ block }) =>
        safe(`${name} place`, () => {
          placeBigTv(block);
          placed?.(block);
        }),
      onBreak: ({ block, dimension, brokenBlockPermutation }) => safe(`${name} break`, () => breakBigTv(dimension, block.location, brokenBlockPermutation)),
      ...(interact ? { onPlayerInteract: ({ block, player }: { block: Block; player?: Player }) => safe(`${name} use`, () => interact(block, player)) } : {}),
      ...(tick ? { onTick: ({ block }: { block: Block }) => safe(`${name} tick`, () => tick(block)) } : {}),
    });
  }
  blockComponentRegistry.registerCustomComponent("furn:chimney", {
    onPlace: ({ block }) =>
      safe("chimney place", () => {
        capChimney(block);
        capChimney(block.below());
      }),
    onBreak: ({ block }) => safe("chimney break", () => system.run(() => safe("chimney uncap", () => capChimney(block.below())))),
  });
  blockComponentRegistry.registerCustomComponent("furn:clothes", {
    onPlayerInteract: ({ block, player }) => safe("clothes", () => nextClothes(block, player)),
  });
  blockComponentRegistry.registerCustomComponent("furn:rest", {
    onPlace: ({ block }) => safe("rest", () => settle(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:lamp", {
    onPlayerInteract: ({ block }) => safe("lamp", () => toggleLamp(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:device", {
    onPlayerInteract: ({ block, player }) => safe("device", () => nextScreen(block, player)),
  });
  blockComponentRegistry.registerCustomComponent("furn:seat", {
    onPlayerInteract: ({ block, player }) => {
      if (player) safe("sit", () => sit(block, player));
    },
    onBreak: ({ block, dimension }) => safe("seat break", () => removeSeats(dimension, block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:couch_shape", {
    onPlace: ({ block }) => safe("couch place", () => updateCouchesAround(block)),
    onBreak: ({ block }) => safe("couch break", () => updateCouchesAround(block)),
  });
  // Same joining for bathtubs.
  blockComponentRegistry.registerCustomComponent("furn:join_shape", {
    onPlace: ({ block }) => safe("join place", () => updateCouchesAround(block)),
    onBreak: ({ block }) => safe("join break", () => updateCouchesAround(block)),
  });
  // Rugs of the same id join into one big rug (borders only on the outside edges).
  blockComponentRegistry.registerCustomComponent("furn:rug_join", {
    onPlace: ({ block }) => safe("rug place", () => updateRugsAround(block)),
    onBreak: ({ block }) => safe("rug break", () => updateRugsAround(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:tap", {
    onPlayerInteract: ({ block, player }) =>
      safe("sink", () => {
        if (player && fillBucket(block, player)) return;
        toggleWater(block);
      }),
    onTick: ({ block }) => safe("sink tick", () => sinkTick(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:shower", {
    onPlayerInteract: ({ block }) => safe("shower", () => void toggleWater(block)),
    onTick: ({ block }) => safe("shower tick", () => showerTick(block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:bathtub", {
    onPlayerInteract: ({ block, player }) => safe("bathtub", () => useBathtub(block, player)),
    onTick: ({ block }) => safe("bathtub tick", () => bathtubTick(block)),
    onBreak: ({ block, dimension }) => safe("bathtub break", () => removeSeats(dimension, block)),
  });
  blockComponentRegistry.registerCustomComponent("furn:fun", {
    onPlayerInteract: ({ block, player }) => safe("fun", () => useFun(block, player)),
  });
  blockComponentRegistry.registerCustomComponent("furn:gadget", {
    onPlayerInteract: ({ block, player }) => safe("gadget", () => useGadget(block, player)),
  });
  blockComponentRegistry.registerCustomComponent("furn:stove", {
    onPlayerInteract: ({ block, face }) => safe("stove", () => useStove(block, face)),
  });
  blockComponentRegistry.registerCustomComponent("furn:open", {
    onPlayerInteract: ({ block }) => safe("open", () => toggleOpen(block)),
  });
});

system.runInterval(cleanSeats, SEAT_CHECK_TICKS);
// A couch or coffee table broken from under a resting piece: it stands up again.
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) =>
  safe("rest break", () => {
    if (!restsOn(brokenBlockPermutation.type.id)) return;
    const above = block.above();
    if (above && above.permutation.getState(LOW_STATE as never) !== undefined) settle(above);
  }),
);

// Cooper City Life: the townspeople (names, saying hello, front doors). All of it is in townspeople.ts.
registerTownspeople({ toggleDoor: toggleFridge });
// The mayor (Cooper City Life): taxes every morning, paid to the players, and the Mayor's Report (src/mayor.ts).
registerForms();
registerMayor();
registerShops();
registerBank();
// Cooper City Cars: driving, horns, headlights and the car key (src/cars.ts).
registerCars();
// Build kits (Cooper City Town): hold a kit, see its layout on the ground, tap and the building rises. All of it is
// in kitplacer.ts (the map and the tap), buildkits.ts (the builder) and blueprints/ (the buildings).
registerBuildKits();
registerKitPlacer();
registerHouseOptions();
// The Wrecking Ball takes a kit's building down again: wrecker.ts (the red map and the two taps); buildkits.ts does the work.
registerWrecker();
// Cooper City Life: the farmers tend their farm and bring the crops to the grocery store. All of it is in farmer.ts.
registerFarmers();
// Cooper City Building: outdoor lights that come on at dusk and go off at dawn by themselves (src/outdoorlights.ts).
registerOutdoorLights({ fits: bigTvFits, place: placeBigTv, remove: breakBigTv, positions: bigTvPositions, blocks: bigTvBlocks, noRoom: NO_ROOM_MESSAGE, safe });
// A day in Cooper City Life: townspeople go out to the shops by day and home at night (daily.ts).
registerDaily();
// Cooper City Town's streets: roads and sidewalks join, traffic lights change on one clock (src/streets.ts).
registerStreets({ cellsOf: (block) => bigTvBlocks(block.dimension, block.location, block.permutation) });
