// Emberwood: every tunable number. Change one, `npm run deploy -- Emberwood`, then /reload in game.
// 20 ticks = 1 second.

// ===== Day and night (the script runs the clock; doDaylightCycle is off) =====
/** How long a day lasts, in ticks (10 minutes). */
export const DAY_TICKS = 10 * 60 * 20;
/** How long a night lasts, in ticks (5 minutes). */
export const NIGHT_TICKS = 5 * 60 * 20;
/** Minecraft time of day where night starts (day is 0..12999, night 13000..23999). */
export const NIGHT_START_TIME = 13000;
/** Length of a whole Minecraft day in time units. */
export const FULL_DAY_TIME = 24000;
/** How often the clock moves the sun (ticks). Every 2 ticks keeps the sky smooth. */
export const CLOCK_EVERY_TICKS = 2;

// ===== The Ember (fuel is in points; a log is LOG_FUEL points) =====
/** Fuel points per item. Coal and charcoal are worth much more than wood. */
export const LOG_FUEL = 20; // every *_log, *_wood and stripped one (crimson / warped stems don't burn)
export const PLANKS_FUEL = 5;
export const STICK_FUEL = 1;
export const COAL_FUEL = 80; // coal and charcoal
export const COAL_BLOCK_FUEL = 720;
/** Fuel the fire burns per second, per level (index 0 = level 1). Bigger fires are hungrier. */
export const BURN_PER_SECOND = [0.5, 0.7, 0.9, 1.15, 1.4];
/** Most fuel the fire holds, per level. */
export const MAX_FUEL = [240, 360, 480, 600, 720];
/** Level bar: fuel points fed to go from level n to n + 1 (index 0 = level 1 -> 2). Every fuel point counts. */
export const LEVEL_THRESHOLDS = [160, 400, 800, 1400];
/** The highest level. */
export const MAX_LEVEL = 5;
/** Safe circle radius in blocks, per level. */
export const SAFE_RADIUS = [8, 11, 14, 17, 20];
/** Fuel the camp's Ember starts with (and an Ember placed already lit). */
export const START_FUEL = 120;
/** Warn when the fire has less than this many seconds of fuel left. */
export const LOW_FUEL_SECONDS = 30;
/** Dropped fuel items this close to the Ember's centre are thrown in (blocks). */
export const ABSORB_RADIUS = 1.4;
/** How often dropped items are checked (ticks). */
export const ABSORB_EVERY_TICKS = 10;
/** Most Embers tracked at once (the camp's plus any placed in creative). */
export const MAX_FIRES = 32;

// ===== The safe circle (only the Mossmaw is afraid of it; other monsters raid the camp) =====
/** How often a Mossmaw inside a lit circle is pushed out (ticks). */
export const PUSH_EVERY_TICKS = 4;
/** Sideways push strength, and the little hop with it. */
export const PUSH_STRENGTH = 0.9;
export const PUSH_LIFT = 0.15;
/** A torch, soul torch or lantern in a player's hand keeps the Mossmaw this far away (blocks). */
export const TORCH_BUBBLE_RADIUS = 3;
/** Edge sparks: how often, and how many points round the circle each time. */
export const RING_EVERY_TICKS = 10;
export const RING_POINTS = 6;
/** Players this far outside the circle still see the fire's status in the action bar. */
export const STATUS_EXTRA_DISTANCE = 24;

// ===== The Mossmaw (one, invincible; light and fire scare it) =====
/** How many Mossmaws come out each night. Samuel: always just one. */
export const MOSSMAW_COUNT = 1;
/** Hitting it with a torch, soul torch or lantern scares it off: push strength and hop. */
export const TORCH_SCARE_STRENGTH = 3;
export const TORCH_SCARE_LIFT = 0.4;
/** Speed: one Speed level more every this many nights, at most MOSSMAW_MAX_SPEED_LEVEL. */
export const MOSSMAW_NIGHTS_PER_SPEED = 3;
export const MOSSMAW_MAX_SPEED_LEVEL = 3;
/** They come out of the forest this far from the Ember (blocks). */
export const MOSSMAW_MIN_DISTANCE = 30;
export const MOSSMAW_MAX_DISTANCE = 45;
/** ...never closer than this to a player. */
export const MOSSMAW_MIN_PLAYER_DISTANCE = 16;
/** Spots tried per Mossmaw before giving up for now. */
export const MOSSMAW_SPAWN_TRIES = 12;
/** During the night, a missing Mossmaw (not placed yet, /kill) comes back this often (ticks). */
export const MOSSMAW_TOPUP_TICKS = 45 * 20;

// ===== Night raids: ordinary monsters come out of the woods and attack the camp =====
/** First wave this long after dusk, then one every RAID_WAVE_EVERY_TICKS until dawn. */
export const RAID_FIRST_WAVE_TICKS = 20 * 20;
export const RAID_WAVE_EVERY_TICKS = 80 * 20;
/** Monsters per wave on night n: BASE + (n - 1) * PER_NIGHT (rounded down), never more than MAX. */
export const RAID_BASE_SIZE = 2;
export const RAID_PER_NIGHT = 1;
export const RAID_MAX_SIZE = 10;
/** Who comes, from which night on, and how often (weight). Add or remove rows to change the raids. */
export const RAID_MOBS: { id: string; fromNight: number; weight: number }[] = [
  { id: "minecraft:zombie", fromNight: 1, weight: 4 },
  { id: "minecraft:skeleton", fromNight: 2, weight: 2 },
  { id: "minecraft:spider", fromNight: 3, weight: 2 },
  { id: "minecraft:husk", fromNight: 5, weight: 1 },
];
/** They come out this far from the Ember (blocks). */
export const RAID_MIN_DISTANCE = 22;
export const RAID_MAX_DISTANCE = 30;
/** Raiders farther than this from the Ember (blocks) with no player near are nudged towards camp. */
export const RAID_NUDGE_FROM = 6;
export const RAID_NUDGE_PLAYER_DISTANCE = 10;
export const RAID_NUDGE_STRENGTH = 0.35;
export const RAID_NUDGE_EVERY_TICKS = 20;
/** Tag on every raider (dawn sends the ones left back into the fog). */
export const RAIDER_TAG = "ember_raider";
export const RAID_SOUND = "mob.zombie.say";

// ===== The camp =====
/** Blocks cleared round the camp (radius), and how high. */
export const CAMP_CLEAR_RADIUS = 6;
export const CAMP_CLEAR_HEIGHT = 5;
/** Where the chest, crafting table and spawn point go, from the Ember. */
export const CHEST_OFFSET = { x: 2, y: 0, z: 1 };
export const CRAFTING_TABLE_OFFSET = { x: 2, y: 0, z: -1 };
export const SPAWN_OFFSET = { x: -2, y: 0, z: 0 };
/** What is in the camp chest at the start: [item, count]. */
export const START_CHEST: [string, number][] = [
  ["minecraft:wooden_axe", 1],
  ["minecraft:wooden_pickaxe", 1],
  ["minecraft:wooden_sword", 1],
  ["minecraft:torch", 8],
  ["minecraft:bread", 6],
  ["minecraft:oak_log", 4],
];

// ===== Sounds and particles =====
export const DUSK_SOUND = "raid.horn";
export const DAWN_SOUND = "random.levelup";
export const FEED_SOUND = "fire.ignite";
export const LEVEL_UP_SOUND = "random.levelup";
export const OUT_SOUND = "random.fizz";
export const LOW_SOUND = "note.bass";
export const SAFE_RING_PARTICLE = "ember:safe_ring";
export const FOG_PUFF_PARTICLE = "ember:fog_puff";
export const SPARK_PARTICLE = "ember:ember_spark";

// ===== Ids =====
export const EMBER_BLOCK = "ember:ember";
export const MOSSMAW = "ember:mossmaw";
export const LEVEL_STATE = "ember:level";
export const LIT_STATE = "ember:lit";
/** Future hikers' family; the Mossmaw already hunts it. */
export const HIKER_FAMILY = "ember_hiker";

// ===== Camp extras for the hikers (offsets from the Ember; all inside the level 1 circle) =====
/** The well: a water source in a stone ring. */
export const WELL_OFFSET = { x: 0, y: 0, z: -4 };
/** The garden: 3 x 3 farmland round a water source at this spot (one block down). */
export const GARDEN_CENTER = { x: 4, y: -1, z: 3 };
/** The tree farm: a sapling on each spot. */
export const TREE_SPOTS = [
  { x: -5, y: 0, z: -3 },
  { x: -5, y: 0, z: 3 },
];
/** Beds (foot block; the head is one further south), one per hiker in JOBS order. */
export const BED_SPOTS = [
  { x: -3, y: 0, z: 5 },
  { x: -1, y: 0, z: 5 },
  { x: 1, y: 0, z: 5 },
  { x: 3, y: 0, z: 5 },
];

// ===== The lost hikers =====
export const JOBS = ["lumberjack", "gardener", "guard", "hunter"] as const;
export type Job = (typeof JOBS)[number];
export const JOB_NAMES: Record<Job, string> = { lumberjack: "Lumberjack", gardener: "Gardener", guard: "Guard", hunter: "Hunter" };
/** Where /emberwood start hides them (blocks from the Ember); closer if the far ground isn't loaded. */
export const HIKER_LOST_MIN_DISTANCE = 40;
export const HIKER_LOST_MAX_DISTANCE = 90;
export const HIKER_LOST_FALLBACK_MIN = 16;
export const HIKER_SPAWN_TRIES = 30;
/** A hiker that couldn't be placed yet is tried again this often (ticks). */
export const HIKER_RETRY_TICKS = 200;
/** A lost hiker sparkles this often, and calls out when a player is this close. */
export const HIKER_MARKER_EVERY_SECONDS = 3;
export const HIKER_CALL_DISTANCE = 32;
export const HIKER_CALL_SOUND = "mob.villager.idle";
/** A rescued hiker further than this from the Ember is brought back to its bed. */
export const HIKER_LEASH_DISTANCE = 20;

// ===== Hiker needs (0..100) =====
export const NEED_MAX = 100;
/** Lost per second (food ~17 min, water ~12 min, rest ~21 min awake). */
export const FOOD_DECAY = 0.1;
export const WATER_DECAY = 0.14;
export const REST_DECAY = 0.08;
/** Rest gained per second while sleeping. */
export const REST_GAIN = 0.6;
/** Eat from the chest / drink at the well below this. */
export const EAT_BELOW = 50;
export const DRINK_BELOW = 50;
/** Needs after coming back from death. */
export const RESPAWN_NEEDS = 50;
/** Full work speed while every need is at least this; slower below; 0 = stops. */
export const FULL_SPEED_ABOVE = 30;
/** Healing: 1 health every this many seconds while fed (food at least EAT_BELOW). */
export const HEAL_EVERY_SECONDS = 5;
/** "No food in the chest" warning at most this often (ticks). */
export const NO_FOOD_WARN_TICKS = 2 * 60 * 20;
/** How much a food item fills (anything else edible: DEFAULT_FOOD_VALUE). */
export const FOOD_VALUES: Record<string, number> = {
  "minecraft:bread": 30,
  "minecraft:cooked_beef": 45,
  "minecraft:cooked_porkchop": 45,
  "minecraft:cooked_mutton": 40,
  "minecraft:cooked_chicken": 35,
  "minecraft:cooked_rabbit": 30,
  "minecraft:cooked_cod": 30,
  "minecraft:cooked_salmon": 35,
  "minecraft:baked_potato": 30,
  "minecraft:apple": 20,
  "minecraft:carrot": 15,
  "minecraft:potato": 10,
  "minecraft:beetroot": 10,
  "minecraft:beef": 20,
  "minecraft:porkchop": 20,
  "minecraft:mutton": 20,
  "minecraft:chicken": 15,
  "minecraft:rabbit": 15,
  "minecraft:cod": 15,
  "minecraft:salmon": 15,
  "minecraft:sweet_berries": 10,
  "minecraft:melon_slice": 10,
};

// ===== Hiker jobs =====
/** Seconds of work (at full speed) per job round. */
export const JOB_SECONDS: Record<Job, number> = { lumberjack: 20, gardener: 15, guard: 10, hunter: 60 };
/** Lumberjack: chance per round that a sapling grows into a tree, and the tree's trunk height. */
export const TREE_GROW_CHANCE = 0.34;
export const TREE_HEIGHT = 5;
/** Gardener: crops planted round the garden in turn, and what a ripe one gives. */
export const CROPS = ["minecraft:wheat", "minecraft:carrots", "minecraft:potatoes"];
export const HARVEST: Record<string, [string, number][]> = {
  "minecraft:wheat": [["minecraft:bread", 1]],
  "minecraft:carrots": [["minecraft:carrot", 2]],
  "minecraft:potatoes": [["minecraft:potato", 2]],
  "minecraft:beetroot": [["minecraft:beetroot", 2]],
};
/** Hunter: cooked food for each animal it brings down. */
export const HUNT_FOOD: Record<string, string> = {
  "minecraft:cow": "minecraft:cooked_beef",
  "minecraft:mooshroom": "minecraft:cooked_beef",
  "minecraft:pig": "minecraft:cooked_porkchop",
  "minecraft:sheep": "minecraft:cooked_mutton",
  "minecraft:chicken": "minecraft:cooked_chicken",
  "minecraft:rabbit": "minecraft:cooked_rabbit",
};
/** Hunter: fishes when at least FISH_MIN_WATER water blocks (not the well) are this close to the Ember. */
export const FISH_RADIUS = 12;
export const FISH_MIN_WATER = 3;
export const FISH_CHANCE = 0.6;
export const FISH_CATCH = ["minecraft:cooked_cod", "minecraft:cooked_salmon"];

// ===== The Hushwood map (layout: hushwood.ts; only in a world made from the Emberwood template) =====
/** How often players, hikers, the Mossmaw and raiders past the edge are pushed back (ticks). */
export const EDGE_EVERY_TICKS = 10;
/** Push back towards the middle, and the little hop with it. */
export const EDGE_PUSH_STRENGTH = 1.2;
export const EDGE_PUSH_LIFT = 0.25;
/** Further out than this past the edge (a fall, a teleport) = put back inside, this far from the edge. */
export const EDGE_RESCUE_DISTANCE = 12;
export const EDGE_RESCUE_INSIDE = 6;
export const EDGE_MESSAGE = "§7The Hushwood won't let you go further.";
/** The Mossmaw and raiders come out at least this far inside the edge. */
export const EDGE_SPAWN_MARGIN = 4;
/** The Hushwood's fog (RP fogs/hushwood_fog.json), pushed on every player in the map. */
export const HUSHWOOD_FOG = "ember:hushwood_fog";
/** How often the game checks whether to start by itself (first player in a new Hushwood), ticks. */
export const AUTO_START_EVERY_TICKS = 20;

// ===== Adventure mode (in the Hushwood everyone plays in Adventure: only camp things go down) =====
/** Blocks an axe can break, a pickaxe can break, and the ground camp things can be put on. */
export const LOG_BLOCKS = ["minecraft:oak_log", "minecraft:birch_log", "minecraft:spruce_log", "minecraft:dark_oak_log"];
export const LEAF_BLOCKS = ["minecraft:oak_leaves", "minecraft:birch_leaves", "minecraft:spruce_leaves", "minecraft:dark_oak_leaves"];
export const MINE_BLOCKS = ["minecraft:coal_ore", "minecraft:stone"];
export const GROUND_BLOCKS = [
  "minecraft:grass_block",
  "minecraft:dirt",
  "minecraft:coarse_dirt",
  "minecraft:podzol",
  "minecraft:stone",
  "minecraft:gravel",
  "minecraft:sand",
  "minecraft:mossy_cobblestone",
];
/** What the stamper writes on items in players' inventories (about once a second), by item id pattern.
 *  Items with nothing here can't break or place anything in Adventure: no walls, no fences. */
export const STAMPS: { items: RegExp; canDestroy?: string[]; canPlaceOn?: string[] }[] = [
  { items: /^minecraft:\w+_axe$/, canDestroy: [...LOG_BLOCKS, ...LEAF_BLOCKS] },
  { items: /^minecraft:\w+_pickaxe$/, canDestroy: MINE_BLOCKS },
  { items: /^minecraft:(bed|chest|crafting_table|furnace|lantern|soul_lantern)$/, canPlaceOn: GROUND_BLOCKS },
  // Torches also go on trees.
  { items: /^minecraft:(torch|soul_torch)$/, canPlaceOn: [...GROUND_BLOCKS, ...LOG_BLOCKS] },
  { items: /^minecraft:\w+_sapling$/, canPlaceOn: ["minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:podzol"] },
  { items: /^minecraft:(wheat_seeds|beetroot_seeds|pumpkin_seeds|melon_seeds|carrot|potato)$/, canPlaceOn: ["minecraft:farmland"] },
];
/** Handed to every player when the game starts (and to a player who joins later), and after dying. */
export const START_KIT: [string, number][] = [
  ["minecraft:wooden_axe", 1],
  ["minecraft:wooden_pickaxe", 1],
  ["minecraft:torch", 4],
];
export const RESPAWN_KIT: [string, number][] = [
  ["minecraft:wooden_axe", 1],
  ["minecraft:wooden_pickaxe", 1],
  ["minecraft:torch", 2],
];
/** How often the stamper looks through inventories (ticks). */
export const STAMP_EVERY_TICKS = 20;

// ===== Renewable fuel (the map is finite) =====
/** Coal ore a player mines comes back at dawn; a wild tree cut down to its stump gets a sapling there at dawn. */
export const REGROW_ORE = ["minecraft:coal_ore"];
export const SAPLING_FOR_LOG: Record<string, string> = {
  "minecraft:oak_log": "minecraft:oak_sapling",
  "minecraft:birch_log": "minecraft:birch_sapling",
  "minecraft:spruce_log": "minecraft:spruce_sapling",
  "minecraft:dark_oak_log": "minecraft:dark_oak_sapling",
  "minecraft:jungle_log": "minecraft:jungle_sapling",
  "minecraft:acacia_log": "minecraft:acacia_sapling",
  "minecraft:cherry_log": "minecraft:cherry_sapling",
};
/** A stump: the cut log stood on one of these. */
export const STUMP_GROUND = ["minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:podzol"];
/** Most spots remembered at once (the oldest go first). */
export const REGROW_MAX = 600;
