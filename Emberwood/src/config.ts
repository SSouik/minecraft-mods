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
export const CAMP_CLEAR_RADIUS = 4;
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
