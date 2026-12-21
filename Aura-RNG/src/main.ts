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
  type Block,
  type Dimension,
  type Direction,
  type Entity,
  type Vector3,
} from "@minecraft/server";

// ===== TUNABLES: change these, rebuild, deploy, then /reload in game =====
// --- Flame stream (hold use) ---
/** How far the flames reach, in blocks. Walls stop them sooner. */
const STREAM_RANGE = 7;
/** Width of the flame cone near the hand, and how much wider it gets per block. */
const STREAM_START_RADIUS = 0.6;
const STREAM_SPREAD = 0.2;
/** Damage per hit, and how often a mob in the flames is hit (20 ticks = 1 second). */
const STREAM_DAMAGE = 2;
const STREAM_HIT_EVERY_TICKS = 10;
/** How long a mob touched by the flames keeps burning. */
const STREAM_BURN_SECONDS = 4;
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

// --- Fireball (sneak + use) ---
const FIREBALL_COOLDOWN_SECONDS = 1.5;
/** Speed in blocks per tick (1.6 = 32 blocks a second). */
const FIREBALL_SPEED = 1.6;
/** Blast damage to every mob within FIREBALL_RADIUS (a direct hit adds 2 more: packs/BP/entities/fireball.json). */
const FIREBALL_DAMAGE = 6;
const FIREBALL_RADIUS = 5;
/** Extra explosion puffs in a ring around the hit, so the blast looks as big as FIREBALL_RADIUS. */
const FIREBALL_BLAST_PUFFS = 8;
const FIREBALL_BURN_SECONDS = 5;
/** A fireball that hits nothing fizzles out after this long. */
const FIREBALL_MAX_SECONDS = 5;
/** Kid-world safety. true = the fireball makes a real explosion that breaks blocks (it also lights fires if "blockeffects" is on). */
const BREAK_BLOCKS = false;

// --- Hand flames (while holding a power) ---
/** true = small flames flicker up from both hands while you hold a power. */
const HAND_FLAMES = true;
/** A new puff of hand flames every this many ticks (lower = more flames). */
const HAND_FLAME_EVERY_TICKS = 2;
/** true = flames on both hands; false = only the hand holding the power. */
const HAND_FLAMES_BOTH_HANDS = true;
/** How fast the water ball in your hands spins (turns per tick, in radians: 0.25 = about a turn a second). */
const HAND_BALL_SPIN = 0.25; // keep packs/RP/particles/hand_water.json "particle_age * 5" equal to this * 20

// --- Flying (hold jump in the air while holding a power) ---
/** true = holding jump in the air flies: jump alone goes up, jump + forward flies where you look. */
const FLYING = true;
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

// --- Fire trail (while moving with a power) ---
/** true = flames are left behind you when you walk, run or fly while holding a power. Just for looks: nothing burns. */
const FIRE_TRAIL = true;
/** A new bit of trail every this many ticks (lower = thicker trail). */
const FIRE_TRAIL_EVERY_TICKS = 2;
/** You must move at least this far per tick (blocks) for a trail; walking is about 0.2. */
const FIRE_TRAIL_MIN_MOVE = 0.08;

// --- Capes (wear one in the helmet slot: Fire Cape, Ice Cape, ...) ---
/** true = wearing the cape of the power you hold gives a small bonus: faster flying and a thicker trail. */
const CAPE_MATCH_BONUS = true;
/** Flying speed with the matching cape, times FLY_SPEED (1.15 = 15% faster). */
const CAPE_FLY_SPEED_BONUS = 1.15;
/** Trail with the matching cape: a new bit every this many ticks (instead of FIRE_TRAIL_EVERY_TICKS; lower = thicker). */
const CAPE_TRAIL_EVERY_TICKS = 1;

// --- Element armour (Fire Chestplate, Fire Pants, Fire Boots, ...) ---
/** true = cape + chestplate + pants + boots all of the element of the power you hold give Resistance while you hold it. */
const FULL_SET_BONUS = true;
/** Resistance level of the full set bonus (1 = Resistance I, 20% less damage). */
const FULL_SET_RESISTANCE_LEVEL = 1;

// --- Power balls of the other elements (ice, wind, poison, water) ---
/** Seconds between two power balls (fire uses FIREBALL_COOLDOWN_SECONDS). All balls fizzle after FIREBALL_MAX_SECONDS. */
const BALL_COOLDOWN_SECONDS = 1.5;

// --- Ice Power ---
/** Frost breath: damage per hit (freezing), and Slowness on the mobs it touches. Level 3 = very slow. */
const ICE_STREAM_DAMAGE = 1;
const ICE_STREAM_SLOW_SECONDS = 3;
const ICE_STREAM_SLOW_LEVEL = 3;
/** Ice ball (sneak + use): speed in blocks per tick, then a frosty blast. */
const ICE_BALL_SPEED = 1.5;
const ICE_BALL_DAMAGE = 4;
const ICE_BALL_RADIUS = 4;
const ICE_BALL_SLOW_SECONDS = 6;
const ICE_BALL_SLOW_LEVEL = 4;
const ICE_BALL_WEAKNESS_SECONDS = 6;

// --- Wind Power ---
/** Gust: pushes mobs away (blocks of push, and a little lift). Damage 0 = just a push. */
const WIND_STREAM_PUSH = 1.2;
const WIND_STREAM_LIFT = 0.25;
const WIND_STREAM_DAMAGE = 0;
/** Wind ball: throws every mob in the radius up and away from where it pops. */
const WIND_BALL_SPEED = 1.8;
const WIND_BALL_RADIUS = 5;
const WIND_BALL_PUSH = 2;
const WIND_BALL_LIFT = 0.9;
const WIND_BALL_DAMAGE = 2;

// --- Poison Power ---
/** Toxic cloud: damage per hit, and Poison on the mobs it touches (level 1). */
const POISON_STREAM_DAMAGE = 1;
const POISON_STREAM_SECONDS = 4;
const POISON_STREAM_LEVEL = 1;
/** Poison ball: a green cloud that poisons and makes mobs dizzy (Nausea). */
const POISON_BALL_SPEED = 1.3;
const POISON_BALL_DAMAGE = 3;
const POISON_BALL_RADIUS = 4.5;
const POISON_BALL_SECONDS = 8;
const POISON_BALL_LEVEL = 2;
const POISON_BALL_NAUSEA_SECONDS = 8;
/** true = holding Poison Power cures you of Poison. */
const HOLDER_POISON_IMMUNE = true;

// --- Lightning Power ---
/** Electric arc: shorter than the other streams, more damage per hit. */
const LIGHTNING_STREAM_RANGE = 5;
const LIGHTNING_STREAM_DAMAGE = 3;
/** Lightning strike (sneak + use): hits where you look, up to this far away. No projectile. */
const LIGHTNING_STRIKE_RANGE = 40;
const LIGHTNING_STRIKE_DAMAGE = 8;
const LIGHTNING_STRIKE_RADIUS = 3;
const LIGHTNING_COOLDOWN_SECONDS = 2.5;
/** How tall the bolt looks, in blocks. */
const LIGHTNING_BOLT_HEIGHT = 16;
/** Kid-world safety. true = also a REAL lightning bolt (it lights fires and can hurt players and pets). */
const REAL_LIGHTNING = false;

// --- Water Power ---
/** Water jet: small damage, a small push back, puts out anything burning (also friends and pets). */
const WATER_STREAM_DAMAGE = 1;
const WATER_STREAM_PUSH = 0.5;
/** Extra damage to fire mobs (blaze, magma cube) from the jet and the water ball. */
const WATER_FIRE_MOB_BONUS = 4;
/** Water ball: a big splash that pushes mobs back and puts out fires. */
const WATER_BALL_SPEED = 1.5;
const WATER_BALL_DAMAGE = 3;
const WATER_BALL_RADIUS = 4;
const WATER_BALL_PUSH = 1.2;
const WATER_BALL_LIFT = 0.4;
/** true = holding Water Power lets you breathe under water. */
const HOLDER_WATER_BREATHING = true;

// --- Safety ---
/** true = powers also hurt other players. */
const PVP = false;
/** true = tamed pets (dogs, cats, parrots, horses...) are never hurt. */
const SPARE_PETS = true;
/** true = holding a fire power gives fire resistance, so you can't burn yourself. */
const HOLDER_FIRE_RESISTANCE = true;

// --- Block effects (world setting "blockeffects": /elem:settings blockeffects true) ---
/** Kid-world safety. true = powers change blocks: fire lights fires and melts snow, ice freezes water and makes snow,
 *  poison leaves slime puddles, wind blows plants and snow away, lightning makes glass, water puts out fires and cools lava. */
const BLOCK_EFFECTS = false;
/** Where a stream hits a block, blocks this close to the end of the stream can change (every STREAM_HIT_EVERY_TICKS). */
const STREAM_BLOCK_RADIUS = 1.5;
/** Fire: chance per stream hit to light one fire, and how many snow layers / ice blocks one hit melts. */
const FIRE_STREAM_FIRE_CHANCE = 0.35;
const FIRE_STREAM_MELT_MAX = 2;
/** Plants (grass, flowers, bushes, saplings, leaves, vines) the flame stream sets alight on every hit (no chance roll), within FIRE_PLANT_RADIUS of where it lands. */
const FIRE_STREAM_PLANTS_MAX = 2;
const FIRE_PLANT_RADIUS = 1.5;
/** Fireball: fires lit at random spots within this radius (the first one where it hit), and most snow/ice melted. */
const FIREBALL_FIRE_RADIUS = 3;
const FIREBALL_FIRES = 6;
const FIREBALL_MELT_MAX = 16;
/** Ice: most blocks one stream hit changes (water -> frosted ice, snow on the ground, fire out). */
const ICE_STREAM_BLOCKS_MAX = 2;
/** Ice ball: radius and most blocks changed; chance that a ground spot gets snow (less than 1 = patchy snow). */
const ICE_BALL_BLOCK_RADIUS = 3.5;
const ICE_BALL_BLOCKS_MAX = 30;
const ICE_SNOW_CHANCE = 0.8;
/** Wind: most plants / snow layers / fires blown away per stream hit, and by a wind ball within its radius. */
const WIND_STREAM_BLOCKS_MAX = 2;
const WIND_BALL_BLOCK_RADIUS = 4;
const WIND_BALL_BLOCKS_MAX = 24;
/** Poison: chance per stream hit to leave a slime puddle; puddles left by a poison ball within this radius. */
const POISON_STREAM_PUDDLE_CHANCE = 0.5;
const POISON_BALL_PUDDLE_RADIUS = 2.5;
const POISON_BALL_PUDDLES = 8;
/** Slime puddles dry up after about this long, and what they do to mobs standing in them. */
const SLIME_PUDDLE_SECONDS = 20;
const SLIME_PUDDLE_POISON_SECONDS = 3;
const SLIME_PUDDLE_POISON_LEVEL = 1;
const SLIME_PUDDLE_SLOW_SECONDS = 2;
const SLIME_PUDDLE_SLOW_LEVEL = 1;
/** Lightning: the electric arc changes at most this many blocks per hit (sand -> glass, old copper scraped clean). */
const LIGHTNING_STREAM_BLOCKS_MAX = 1;
/** Lightning strike: radius and most blocks turned to glass / scraped, plus a few small fires right at the strike. */
const LIGHTNING_BLOCK_RADIUS = 2;
const LIGHTNING_BLOCKS_MAX = 12;
const LIGHTNING_FIRES = 2;
/** Water: most blocks one jet hit changes (fire out, lava -> obsidian / cobblestone, farmland wet). */
const WATER_STREAM_BLOCKS_MAX = 3;
/** Water ball: radius and most blocks changed. */
const WATER_BALL_BLOCK_RADIUS = 3.5;
const WATER_BALL_BLOCKS_MAX = 30;

// ===== WORLD SETTINGS: /elem:settings <setting> <true|false> (operators) =====
// The constants above are the defaults; a world can switch each one on or off and it is saved with the world.
const SETTING_DEFAULTS: Record<string, boolean> = {
  flying: FLYING,
  trail: FIRE_TRAIL,
  handeffects: HAND_FLAMES,
  capebonus: CAPE_MATCH_BONUS,
  setbonus: FULL_SET_BONUS,
  fireresistance: HOLDER_FIRE_RESISTANCE,
  pvp: PVP,
  sparepets: SPARE_PETS,
  breakblocks: BREAK_BLOCKS,
  blockeffects: BLOCK_EFFECTS,
  reallightning: REAL_LIGHTNING,
};
/** What each setting does, shown by /elem:settings. */
const SETTING_HELP: Record<string, string> = {
  flying: "hold jump in the air to fly",
  trail: "trail behind you while moving",
  handeffects: "flames, snow, sparks... at your hands",
  capebonus: "matching cape: faster flying, thicker trail",
  setbonus: "matching full suit: Resistance",
  fireresistance: "Fire Power keeps you from burning",
  pvp: "powers hurt other players",
  sparepets: "powers never hurt tamed pets",
  breakblocks: "fireballs break blocks",
  blockeffects: "powers change blocks: fire (can spread!), snow, ice, slime, glass...",
  reallightning: "lightning strike is a real bolt (fires!)",
};
const settingCache = new Map<string, boolean>();
/** A world setting (saved as world dynamic property elem:setting.<name>), or its default. */
function on(name: string): boolean {
  const cached = settingCache.get(name);
  if (cached !== undefined) return cached;
  let value = SETTING_DEFAULTS[name] ?? false;
  try {
    const saved = world.getDynamicProperty(`elem:setting.${name}`);
    if (typeof saved === "boolean") value = saved;
  } catch {
    return value; // world not ready yet: don't cache
  }
  settingCache.set(name, value);
  return value;
}
function setSetting(name: string, value: boolean): void {
  world.setDynamicProperty(`elem:setting.${name}`, value === SETTING_DEFAULTS[name] ? undefined : value);
  settingCache.set(name, value);
}

// ===== helpers =====
const TICKS = 20;
const NS = "elem";
const POWER_COMPONENT = `${NS}:power`;
/** Particles live ~0.47 s and slow down (drag): they travel speed * 0.41 blocks. */
const STREAM_PARTICLE_TRAVEL_TIME = 0.41;
const NOT_TARGETS = { excludeFamilies: ["inanimate", "projectile"], excludeTypes: ["minecraft:item", "minecraft:xp_orb"] };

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
    console.warn(`[Aura RNG] ${label}: ${String(err)}`);
  }
}

const add = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a: Vector3, b: Vector3): Vector3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a: Vector3, s: number): Vector3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const dot = (a: Vector3, b: Vector3) => a.x * b.x + a.y * b.y + a.z * b.z;
const length = (a: Vector3) => Math.sqrt(dot(a, a));

const FACE_STEP: Record<Direction, Vector3> = {
  Up: { x: 0, y: 1, z: 0 },
  Down: { x: 0, y: -1, z: 0 },
  North: { x: 0, y: 0, z: -1 },
  South: { x: 0, y: 0, z: 1 },
  East: { x: 1, y: 0, z: 0 },
  West: { x: -1, y: 0, z: 0 },
};

/** A point just in front of the player's right hand, and the look direction. */
function hand(player: Player): { origin: Vector3; dir: Vector3 } {
  const dir = player.getViewDirection();
  const head = player.getHeadLocation();
  // Right of the view, flat (facing south +z, the right hand is west -x).
  const flat = Math.hypot(dir.x, dir.z);
  const right = flat > 0.01 ? { x: -dir.z / flat, y: 0, z: dir.x / flat } : { x: 0, y: 0, z: 0 };
  const origin = add(add(head, scale(dir, 0.7)), add(scale(right, 0.3), { x: 0, y: -0.35, z: 0 }));
  return { origin, dir };
}

/** Where the player's hands hang at their sides (follows where they face, not up/down look). */
function sideHands(player: Player): { right: Vector3; left: Vector3 } {
  const yaw = (player.getRotation().y * Math.PI) / 180;
  const forward = { x: -Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const right = { x: -Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const base = add(player.location, add(scale(forward, 0.15), { x: 0, y: player.isSneaking ? 0.55 : 0.75, z: 0 }));
  return { right: add(base, scale(right, 0.4)), left: add(base, scale(right, -0.4)) };
}

/** Whether a power used by `source` may hurt `target`. */
function canHurt(target: Entity, source: Entity | undefined): boolean {
  if (!target.isValid) return false;
  if (source && target.id === source.id) return false;
  if (target instanceof Player && !on("pvp")) return false;
  if (on("sparepets") && target.hasComponent("minecraft:is_tamed")) return false;
  return target.hasComponent("minecraft:health");
}

/** Damage and burn, ignoring targets that can't take it. */
function burn(target: Entity, source: Entity | undefined, damage: number, seconds: number): void {
  try {
    target.applyDamage(damage, source ? { cause: EntityDamageCause.fire, damagingEntity: source } : { cause: EntityDamageCause.fire });
    if (target.isValid) target.setOnFire(seconds, true);
  } catch {
    // Target vanished or can't be hurt.
  }
}

function playAt(dimension: Dimension, sound: string, at: Vector3, volume = 1, pitch = 1): void {
  safe(`sound ${sound}`, () => dimension.playSound(sound, at, { volume, pitch }));
}

/** Damage with any cause, ignoring targets that vanished or can't take it. */
function hurt(target: Entity, source: Entity | undefined, damage: number, cause: EntityDamageCause): void {
  if (damage <= 0) return;
  try {
    target.applyDamage(damage, source ? { cause, damagingEntity: source } : { cause });
  } catch {
    // Target vanished or can't be hurt.
  }
}

/** Gives an effect; level 1 = amplifier 0. Mobs immune to it (e.g. undead and Poison) just ignore it. */
function effect(target: Entity, id: string, seconds: number, level = 1): void {
  try {
    if (target.isValid) target.addEffect(id, Math.round(seconds * TICKS), { amplifier: Math.max(0, level - 1), showParticles: true });
  } catch {
    // Can't have effects (or vanished).
  }
}

/** Pushes a target along a flat direction (normalized here) with a little lift. */
function push(target: Entity, along: Vector3, strength: number, lift: number): void {
  const flat = Math.hypot(along.x, along.z);
  const x = flat > 0.01 ? (along.x / flat) * strength : 0;
  const z = flat > 0.01 ? (along.z / flat) * strength : 0;
  try {
    if (target.isValid) target.applyKnockback({ x, z }, lift);
  } catch {
    // Some entities can't be knocked back.
  }
}

/** Puts out a burning entity (harmless, so it is fine for friends and pets too). */
function douse(target: Entity): void {
  try {
    if (target.isValid) target.extinguishFire(true);
  } catch {
    // Not burning or can't burn.
  }
}

/** Vanilla mobs made of fire, hurt extra by water. */
const FIRE_MOBS = new Set(["minecraft:blaze", "minecraft:magma_cube"]);

/**
 * Runs `hit` on every mob within `radius` of `at` that the power may hurt (canHurt), and
 * `friendly` (if given) on everyone else nearby except the source: for harmless things like putting out fires.
 */
function areaEffect(
  dimension: Dimension,
  at: Vector3,
  radius: number,
  source: Entity | undefined,
  hit: (target: Entity) => void,
  friendly?: (target: Entity) => void,
): void {
  safe("area effect", () => {
    for (const target of dimension.getEntities({ location: at, maxDistance: radius, ...NOT_TARGETS })) {
      if (canHurt(target, source)) hit(target);
      else if (friendly && target.isValid && target.id !== source?.id) friendly(target);
    }
  });
}

/** Burst particles at the hit plus a ring of them, so a blast looks as big as its radius. */
function ringBurst(dimension: Dimension, at: Vector3, radius: number, particles: string[], puffs = 8): void {
  safe("burst particles", () => {
    for (const p of particles) dimension.spawnParticle(p, at);
    for (let i = 0; i < puffs; i++) {
      const angle = (i / puffs) * Math.PI * 2;
      const ring = radius * 0.5;
      const puff = { x: at.x + Math.cos(angle) * ring, y: at.y + 0.5, z: at.z + Math.sin(angle) * ring };
      for (const p of particles) dimension.spawnParticle(p, puff);
    }
  });
}

// ===== block effects (only with the world setting "blockeffects") =====
// Each element only ever replaces air or the exact blocks listed here, and changes at most a few blocks per hit.
const SLIME_PUDDLE = `${NS}:slime_puddle`;
/** Named tick (scheduled on the puddle block) that dries a slime puddle up. */
const PUDDLE_DRY_TICK = `${NS}:dry`;
const FIRES = new Set(["minecraft:fire", "minecraft:soul_fire"]);
/** Loose plants the wind blows away (dropped like when broken). Ids from vanilla mojang-blocks.json. */
const LOOSE_PLANTS = new Set(
  [
    "short_grass", "tall_grass", "fern", "large_fern", "deadbush", "short_dry_grass", "tall_dry_grass", "bush", "leaf_litter",
    "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip",
    "oxeye_daisy", "cornflower", "lily_of_the_valley", "torchflower", "pink_petals", "wildflowers", "open_eyeblossom", "closed_eyeblossom",
  ].map((id) => `minecraft:${id}`),
);
/** Short plants that fire, snow and slime may replace (burn / cover), like vanilla fire and snow do. Not the two-block-tall ones. */
const REPLACEABLE_PLANTS = new Set([...LOOSE_PLANTS].filter((id) => id !== "minecraft:tall_grass" && id !== "minecraft:large_fern" && id !== "minecraft:tall_dry_grass"));
/** Thin things that are not ground: nothing is put on top of them. */
const NOT_GROUND = new Set([...FIRES, ...LOOSE_PLANTS, "minecraft:snow_layer", SLIME_PUDDLE]);
/** Snow doesn't settle on these. */
const NO_SNOW_ON = new Set(["minecraft:ice", "minecraft:packed_ice", "minecraft:blue_ice", "minecraft:frosted_ice", "minecraft:glass"]);
/** Lightning scrapes old copper back one stage, like a real lightning strike. */
const COPPER_SCRAPE: Record<string, string> = {};
for (const kind of ["copper", "cut_copper", "chiseled_copper"]) {
  const clean = kind === "copper" ? "minecraft:copper_block" : `minecraft:${kind}`;
  COPPER_SCRAPE[`minecraft:exposed_${kind}`] = clean;
  COPPER_SCRAPE[`minecraft:weathered_${kind}`] = `minecraft:exposed_${kind}`;
  COPPER_SCRAPE[`minecraft:oxidized_${kind}`] = `minecraft:weathered_${kind}`;
}
/** Lightning melts sand into glass. */
const SAND_TO_GLASS: Record<string, string> = { "minecraft:sand": "minecraft:glass", "minecraft:red_sand": "minecraft:orange_stained_glass" };

/** Blocks within `radius` of `at` (loaded chunks only): nearest first, or shuffled for a blast. */
function blocksNear(dim: Dimension, at: Vector3, radius: number, shuffled: boolean): Block[] {
  const found: { block: Block; d: number }[] = [];
  const r = Math.ceil(radius);
  const cx = Math.floor(at.x);
  const cy = Math.floor(at.y);
  const cz = Math.floor(at.z);
  for (let dx = -r; dx <= r; dx++)
    for (let dy = -r; dy <= r; dy++)
      for (let dz = -r; dz <= r; dz++) {
        const p = { x: cx + dx, y: cy + dy, z: cz + dz };
        const d = Math.hypot(p.x + 0.5 - at.x, p.y + 0.5 - at.y, p.z + 0.5 - at.z);
        if (d > radius) continue;
        try {
          const block = dim.getBlock(p);
          if (block) found.push({ block, d: shuffled ? Math.random() : d });
        } catch {
          // Unloaded chunk or outside the world.
        }
      }
  return found.sort((a, b) => a.d - b.d).map((f) => f.block);
}

/** Runs `change` on blocks near `at` until it has changed `max` of them (change returns true when it changed one). */
function changeBlocks(dim: Dimension, at: Vector3, radius: number, max: number, shuffled: boolean, change: (block: Block) => boolean): void {
  if (max <= 0) return;
  let changed = 0;
  for (const block of blocksNear(dim, at, radius, shuffled)) {
    let did = false;
    try {
      did = block.isValid && change(block);
    } catch (err) {
      // Block unloaded meanwhile or can't be changed: log the first of each kind to the content log.
      safe("block effect", () => {
        throw err;
      });
    }
    if (did && ++changed >= max) return;
  }
}

/** Ids containing one of these are thin or see-through things you can't stand on: nothing goes on top. */
const NOT_STANDABLE_PARTS = ["torch", "rail", "sign", "button", "lever", "ladder", "vine", "pressure_plate", "banner", "sapling", "flower", "mushroom", "coral", "kelp", "seagrass", "lantern", "chain", "cobweb", "string", "tripwire", "redstone_wire", "carpet", "snow_layer", "fire", "door", "trapdoor", "fence", "wall", "pane", "bars", "head", "skull", "candle", "pot", "bed", "slab", "stairs", "leaves"];

/**
 * The block under an open spot (air or a short plant) if it is ground you can stand on, or undefined.
 * 2026-12-21: a downward getBlockFromRay check here never matched in game, so fire and slime were never placed; now a plain id check.
 */
function groundUnder(spot: Block): Block | undefined {
  if (!spot.isAir && !REPLACEABLE_PLANTS.has(spot.typeId)) return undefined;
  const below = spot.below();
  if (!below || below.isAir || below.isLiquid || NOT_GROUND.has(below.typeId)) return undefined;
  const id = below.typeId.replace("minecraft:", "");
  if (NOT_STANDABLE_PARTS.some((part) => id.includes(part))) return undefined;
  return below;
}

/** Two-block-tall plants: burning one removes both halves. */
const TALL_PLANTS = new Set(["tall_grass", "large_fern", "tall_dry_grass", "sunflower", "lilac", "rose_bush", "peony", "pitcher_plant"].map((id) => `minecraft:${id}`));
/** Plants that catch fire straight away when flames touch them (the block turns into fire). */
function isFlammablePlant(id: string): boolean {
  return (
    LOOSE_PLANTS.has(id) ||
    TALL_PLANTS.has(id) ||
    id.endsWith("_leaves") ||
    id.endsWith("_leaves_flowered") ||
    id.endsWith("_sapling") ||
    ["minecraft:vine", "minecraft:sweet_berry_bush", "minecraft:firefly_bush", "minecraft:azalea", "minecraft:flowering_azalea"].includes(id)
  );
}

/** A plant catches fire: it turns into fire (a tall plant: its bottom half burns, the top half goes). */
function burnPlant(block: Block): boolean {
  const id = block.typeId;
  if (!isFlammablePlant(id)) return false;
  let plant = block;
  if (TALL_PLANTS.has(id)) {
    const below = block.below();
    if (below?.typeId === id) plant = below;
    const top = plant.above();
    if (top?.typeId === id) top.setType("minecraft:air");
  }
  plant.setType("minecraft:fire");
  return true;
}

/** Fire on top of the ground, if the spot is air or a short plant (it burns away). */
function lightFire(spot: Block): boolean {
  if (!groundUnder(spot)) return false;
  spot.setType("minecraft:fire");
  return true;
}

/** Heat melts snow layers away and ice back to water. */
function melt(block: Block): boolean {
  const id = block.typeId;
  if (id === "minecraft:snow_layer") block.setType("minecraft:air");
  else if (id === "minecraft:ice" || id === "minecraft:frosted_ice") block.setType("minecraft:water");
  else return false;
  return true;
}

function putOutFire(block: Block): boolean {
  if (!FIRES.has(block.typeId)) return false;
  block.setType("minecraft:air");
  return true;
}

/** Fire: lights up to `fires` fires (the first at `first` if given) and melts up to `melts` snow / ice blocks. */
function fireBlocks(dim: Dimension, at: Vector3, radius: number, fires: number, melts: number, shuffled: boolean, first?: Block): void {
  let lit = 0;
  let melted = 0;
  if (first && fires > 0 && lightFire(first)) lit++;
  changeBlocks(dim, at, radius, fires - lit + melts, shuffled, (block) => {
    if (melted < melts && melt(block)) {
      melted++;
      return true;
    }
    if (lit < fires && (burnPlant(block) || lightFire(block))) {
      lit++;
      return true;
    }
    return false;
  });
}

/** Ice: still surface water -> frosted ice (melts back by itself, like Frost Walker), snow on the ground, fires out. */
function iceBlock(block: Block, snowChance: number): boolean {
  const id = block.typeId;
  if (putOutFire(block)) return true;
  if (id === "minecraft:water" && block.permutation.getState("liquid_depth") === 0 && block.above()?.isAir) {
    block.setType("minecraft:frosted_ice");
    return true;
  }
  const ground = groundUnder(block);
  if (ground && !NO_SNOW_ON.has(ground.typeId) && Math.random() < snowChance) {
    block.setType("minecraft:snow_layer");
    return true;
  }
  return false;
}

/** Wind: blows loose plants away (they drop like when broken), and snow layers, fires and slime puddles. */
function windBlock(block: Block): boolean {
  const id = block.typeId;
  if (LOOSE_PLANTS.has(id)) {
    const { x, y, z } = block.location;
    block.dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
    return true;
  }
  if (FIRES.has(id) || id === "minecraft:snow_layer" || id === SLIME_PUDDLE) {
    block.setType("minecraft:air");
    return true;
  }
  return false;
}

/** Lightning: sand -> glass, old copper scraped one stage cleaner. */
function lightningBlock(block: Block): boolean {
  const to = SAND_TO_GLASS[block.typeId] ?? COPPER_SCRAPE[block.typeId];
  if (!to) return false;
  block.setType(to);
  return true;
}

/** Water: fires out, lava source -> obsidian, flowing lava -> cobblestone, farmland fully wet. */
function waterBlock(block: Block): boolean {
  const id = block.typeId;
  if (putOutFire(block)) return true;
  if (id === "minecraft:lava" || id === "minecraft:flowing_lava") {
    const source = id === "minecraft:lava" && block.permutation.getState("liquid_depth") === 0;
    block.setType(source ? "minecraft:obsidian" : "minecraft:cobblestone");
    return true;
  }
  if (id === "minecraft:farmland" && block.permutation.getState("moisturized_amount") !== 7) {
    block.setPermutation(block.permutation.withState("moisturized_amount", 7));
    return true;
  }
  return false;
}

/** Poison: a slime puddle on the ground (or a fresh timer for one already there). It dries up by itself. */
function placePuddle(spot: Block): boolean {
  if (spot.typeId === SLIME_PUDDLE) spot.removeScheduledNamedTicks(PUDDLE_DRY_TICK);
  else if (groundUnder(spot)) spot.setType(SLIME_PUDDLE);
  else return false;
  schedulePuddleDrying(spot);
  return true;
}

function schedulePuddleDrying(puddle: Block): void {
  puddle.scheduleNamedTick(PUDDLE_DRY_TICK, Math.max(1, Math.round(SLIME_PUDDLE_SECONDS * TICKS * (0.85 + Math.random() * 0.3))));
}

/** Every half second per puddle (minecraft:tick in packs/BP/blocks/slime_puddle.json): poisons and slows mobs standing in it. */
function puddleTick(puddle: Block): void {
  // Placed by /setblock, or its drying tick got lost: dry it up later anyway.
  if (puddle.getScheduledNamedTickCount() === 0) schedulePuddleDrying(puddle);
  const below = puddle.below();
  if (!below || below.isAir || below.isLiquid) {
    puddle.setType("minecraft:air");
    return;
  }
  for (const target of puddle.dimension.getEntities({ location: puddle.bottomCenter(), maxDistance: 1, ...NOT_TARGETS })) {
    if (Math.abs(target.location.y - puddle.y) > 0.6 || !canHurt(target, undefined)) continue;
    effect(target, "poison", SLIME_PUDDLE_POISON_SECONDS, SLIME_PUDDLE_POISON_LEVEL);
    effect(target, "slowness", SLIME_PUDDLE_SLOW_SECONDS, SLIME_PUDDLE_SLOW_LEVEL);
  }
}

/** Block effects of a special, only when the world setting is on. */
function blockEffects(label: string, fn: () => void): void {
  if (on("blockeffects")) safe(label, fn);
}

// ===== ELEMENTS: add a new element here plus one power item with "elem:power": { "element": "<id>" } =====
type BlockHit = { block: Block; face: Direction };

/** Sneak + use that throws a ball (fire, ice, wind, poison, water). */
interface ProjectileSpecial {
  /** The projectile entity (packs/BP/entities), its trail particle and launch sound. */
  projectile: string;
  projectileTrail: string;
  launchSound: string;
  /** Blocks per tick (default FIREBALL_SPEED) and seconds between shots (default FIREBALL_COOLDOWN_SECONDS). */
  speed?: number;
  cooldownSeconds?: number;
  /** What happens where the projectile lands. `block` is set when it hit a block. */
  impact(dimension: Dimension, at: Vector3, source: Entity | undefined, block?: BlockHit): void;
}

/** Sneak + use that happens at once, without a projectile (lightning). */
interface InstantSpecial {
  cooldownSeconds?: number;
  /** Does the whole special. `origin` / `dir`: the hand and the look direction. */
  cast(player: Player, origin: Vector3, dir: Vector3): void;
}

interface Element {
  /** Name shown on the heat bar, with a § colour code. */
  label: string;
  /** Particles sprayed from the hand every tick (they read variable.stream.speed / direction_*). Also the flying jet. */
  streamParticle: string;
  /** Extra particles near the end of the stream every few ticks (smoke, steam...). */
  streamExtraParticle?: string;
  /** Reach of the stream in blocks (default STREAM_RANGE). */
  streamRange?: number;
  streamStartSound: string;
  streamSound: string;
  /** Does the stream's damage/effect to one target (only targets canHurt allows). */
  streamHit(target: Entity, player: Player): void;
  /** Optional harmless touch for anyone else in the stream (players, pets), e.g. putting out fire. */
  streamFriendly?(target: Entity, player: Player): void;
  /** Optional block effect where the stream hits a block (world setting "blockeffects"); `at` = just in front of the hit face. */
  streamBlocks?(dimension: Dimension, at: Vector3): void;
  /** Small particle puffed at the hands while the power is held (HAND_FLAMES). */
  handParticle?: string;
  /** Extra particle at the hands, e.g. the see-through middle of the water ball. */
  handCoreParticle?: string;
  /** true = hand particles get variable.spin (turns with time), so a ball keeps spinning smoothly. */
  handSpin?: boolean;
  /** Cloud around the body while flying (snow, bubbles, sparks...). */
  flyParticle?: string;
  /** Particle left on the ground (or in the air) behind a moving holder (FIRE_TRAIL). */
  trailParticle?: string;
  /** Sound of the jet while flying. */
  flySound?: string;
  /** Effect given to whoever holds the power item (refreshed while held). */
  holderEffect?: string;
  /** Anything else done to the holder every half second while held (e.g. cure Poison). */
  holderTick?(player: Player): void;
  /** Sneak + use. */
  special: ProjectileSpecial | InstantSpecial;
}

const isInstant = (special: ProjectileSpecial | InstantSpecial): special is InstantSpecial => "cast" in special;

const ELEMENTS: Record<string, Element> = {
  fire: {
    label: "§6Fire",
    streamParticle: `${NS}:flame_stream`,
    streamExtraParticle: `${NS}:flame_smoke`,
    streamStartSound: "mob.blaze.shoot",
    streamSound: "fire.fire",
    streamHit: (target, player) => burn(target, player, STREAM_DAMAGE, STREAM_BURN_SECONDS),
    streamBlocks: (dim, at) => {
      changeBlocks(dim, at, FIRE_PLANT_RADIUS, FIRE_STREAM_PLANTS_MAX, false, burnPlant);
      fireBlocks(dim, at, STREAM_BLOCK_RADIUS, Math.random() < FIRE_STREAM_FIRE_CHANCE ? 1 : 0, FIRE_STREAM_MELT_MAX, false);
    },
    handParticle: `${NS}:hand_flame`,
    trailParticle: `${NS}:fire_trail`,
    flySound: "mob.blaze.breathe",
    holderEffect: "fire_resistance",
    special: {
      projectile: `${NS}:fireball`,
      projectileTrail: `${NS}:fireball_trail`,
      launchSound: "mob.ghast.fireball",
      impact(dimension, at, source, block) {
        safe("fire burst particles", () => {
          dimension.spawnParticle(`${NS}:fire_burst`, at);
          dimension.spawnParticle("minecraft:large_explosion", at);
          for (let i = 0; i < FIREBALL_BLAST_PUFFS; i++) {
            const angle = (i / FIREBALL_BLAST_PUFFS) * Math.PI * 2;
            const ring = FIREBALL_RADIUS * 0.5;
            const puff = { x: at.x + Math.cos(angle) * ring, y: at.y + 0.5, z: at.z + Math.sin(angle) * ring };
            dimension.spawnParticle("minecraft:large_explosion", puff);
            dimension.spawnParticle(`${NS}:fire_burst`, puff);
          }
        });
        playAt(dimension, "random.explode", at, 1.0, 1.0);
        if (on("breakblocks")) {
          safe("explosion", () => dimension.createExplosion(at, FIREBALL_RADIUS * 0.6, { breaksBlocks: true, causesFire: on("blockeffects"), source }));
        }
        safe("fireball blast", () => {
          for (const target of dimension.getEntities({ location: at, maxDistance: FIREBALL_RADIUS, ...NOT_TARGETS })) {
            if (canHurt(target, source)) burn(target, source, FIREBALL_DAMAGE, FIREBALL_BURN_SECONDS);
          }
        });
        // Block effects: the first fire where it hit (in front of the hit face), more at random spots, snow and ice melt.
        blockEffects("fireball blocks", () => {
          const first = block ? block.block.offset(FACE_STEP[block.face]) : undefined;
          fireBlocks(dimension, at, FIREBALL_FIRE_RADIUS, FIREBALL_FIRES, FIREBALL_MELT_MAX, true, first);
        });
      },
    },
  },

  ice: {
    label: "§bIce",
    streamParticle: `${NS}:frost_stream`,
    streamExtraParticle: `${NS}:frost_mist`,
    streamStartSound: "mob.snowgolem.shoot",
    streamSound: "dig.powder_snow",
    streamHit(target, player) {
      hurt(target, player, ICE_STREAM_DAMAGE, EntityDamageCause.freezing);
      effect(target, "slowness", ICE_STREAM_SLOW_SECONDS, ICE_STREAM_SLOW_LEVEL);
      douse(target);
    },
    streamFriendly: (target) => douse(target),
    streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, ICE_STREAM_BLOCKS_MAX, false, (b) => iceBlock(b, 1)),
    handParticle: `${NS}:hand_snow`,
    flyParticle: `${NS}:fly_snow`,
    trailParticle: `${NS}:frost_trail`,
    flySound: "step.powder_snow",
    special: {
      projectile: `${NS}:ice_ball`,
      projectileTrail: `${NS}:ice_ball_trail`,
      launchSound: "mob.snowgolem.shoot",
      speed: ICE_BALL_SPEED,
      cooldownSeconds: BALL_COOLDOWN_SECONDS,
      impact(dimension, at, source) {
        ringBurst(dimension, at, ICE_BALL_RADIUS, [`${NS}:ice_burst`, `${NS}:ice_shards`]);
        playAt(dimension, "random.glass", at, 1, 1.2);
        playAt(dimension, "mob.player.hurt_freeze", at, 1, 1);
        areaEffect(
          dimension,
          at,
          ICE_BALL_RADIUS,
          source,
          (target) => {
            hurt(target, source, ICE_BALL_DAMAGE, EntityDamageCause.freezing);
            effect(target, "slowness", ICE_BALL_SLOW_SECONDS, ICE_BALL_SLOW_LEVEL);
            effect(target, "weakness", ICE_BALL_WEAKNESS_SECONDS);
            douse(target);
          },
          douse,
        );
        blockEffects("ice ball blocks", () =>
          changeBlocks(dimension, at, ICE_BALL_BLOCK_RADIUS, ICE_BALL_BLOCKS_MAX, true, (b) => iceBlock(b, ICE_SNOW_CHANCE)),
        );
      },
    },
  },

  wind: {
    label: "§fWind",
    streamParticle: `${NS}:gust_stream`,
    streamExtraParticle: `${NS}:wind_puff`,
    streamStartSound: "mob.breeze.inhale",
    streamSound: "mob.breeze.idle_air",
    streamHit(target, player) {
      hurt(target, player, WIND_STREAM_DAMAGE, EntityDamageCause.entityAttack);
      push(target, player.getViewDirection(), WIND_STREAM_PUSH, WIND_STREAM_LIFT);
    },
    streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WIND_STREAM_BLOCKS_MAX, false, windBlock),
    handParticle: `${NS}:hand_wind`,
    trailParticle: `${NS}:wind_trail`,
    flySound: "mob.breeze.idle_air",
    special: {
      projectile: `${NS}:wind_ball`,
      projectileTrail: `${NS}:wind_ball_trail`,
      launchSound: "mob.breeze.shoot",
      speed: WIND_BALL_SPEED,
      cooldownSeconds: BALL_COOLDOWN_SECONDS,
      impact(dimension, at, source) {
        ringBurst(dimension, at, WIND_BALL_RADIUS, [`${NS}:wind_burst`]);
        safe("wind explosion particle", () => dimension.spawnParticle("minecraft:wind_explosion_emitter", at));
        playAt(dimension, "wind_charge.burst", at, 1, 1);
        areaEffect(dimension, at, WIND_BALL_RADIUS, source, (target) => {
          hurt(target, source, WIND_BALL_DAMAGE, EntityDamageCause.entityAttack);
          push(target, sub(target.location, at), WIND_BALL_PUSH, WIND_BALL_LIFT);
        });
        blockEffects("wind ball blocks", () => changeBlocks(dimension, at, WIND_BALL_BLOCK_RADIUS, WIND_BALL_BLOCKS_MAX, true, windBlock));
      },
    },
  },

  poison: {
    label: "§aPoison",
    streamParticle: `${NS}:poison_stream`,
    streamExtraParticle: `${NS}:poison_cloud`,
    streamStartSound: "mob.witch.throw",
    streamSound: "bubble.pop",
    streamHit(target, player) {
      hurt(target, player, POISON_STREAM_DAMAGE, EntityDamageCause.magic);
      effect(target, "poison", POISON_STREAM_SECONDS, POISON_STREAM_LEVEL);
    },
    streamBlocks(dim, at) {
      if (Math.random() < POISON_STREAM_PUDDLE_CHANCE) changeBlocks(dim, at, STREAM_BLOCK_RADIUS, 1, false, placePuddle);
    },
    handParticle: `${NS}:hand_poison`,
    flyParticle: `${NS}:fly_bubbles`,
    trailParticle: `${NS}:poison_trail`,
    flySound: "bubble.up",
    holderTick(player) {
      if (HOLDER_POISON_IMMUNE && player.getEffect("poison")) player.removeEffect("poison");
    },
    special: {
      projectile: `${NS}:poison_ball`,
      projectileTrail: `${NS}:poison_ball_trail`,
      launchSound: "mob.slime.jump",
      speed: POISON_BALL_SPEED,
      cooldownSeconds: BALL_COOLDOWN_SECONDS,
      impact(dimension, at, source) {
        ringBurst(dimension, at, POISON_BALL_RADIUS, [`${NS}:poison_burst`]);
        playAt(dimension, "mob.slime.big", at, 1, 0.8);
        playAt(dimension, "mob.slime.squish", at, 1, 0.7);
        areaEffect(dimension, at, POISON_BALL_RADIUS, source, (target) => {
          hurt(target, source, POISON_BALL_DAMAGE, EntityDamageCause.magic);
          effect(target, "poison", POISON_BALL_SECONDS, POISON_BALL_LEVEL);
          effect(target, "nausea", POISON_BALL_NAUSEA_SECONDS);
        });
        blockEffects("poison ball blocks", () => changeBlocks(dimension, at, POISON_BALL_PUDDLE_RADIUS, POISON_BALL_PUDDLES, true, placePuddle));
      },
    },
  },

  lightning: {
    label: "§eLightning",
    streamParticle: `${NS}:spark_stream`,
    streamExtraParticle: `${NS}:spark_pop`,
    streamRange: LIGHTNING_STREAM_RANGE,
    streamStartSound: "block.copper_bulb.turn_on",
    streamSound: "block.copper_bulb.turn_on",
    streamHit(target, player) {
      // Not cause "lightning": vanilla axolotls and turtles take 2000x lightning damage.
      hurt(target, player, LIGHTNING_STREAM_DAMAGE, EntityDamageCause.entityAttack);
      safe("spark hit", () => {
        if (target.isValid) target.dimension.spawnParticle(`${NS}:spark_pop`, target.location);
      });
    },
    streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, LIGHTNING_STREAM_BLOCKS_MAX, false, lightningBlock),
    handParticle: `${NS}:hand_spark`,
    flyParticle: `${NS}:fly_sparks`,
    trailParticle: `${NS}:spark_trail`,
    flySound: "block.copper_bulb.turn_off",
    special: {
      cooldownSeconds: LIGHTNING_COOLDOWN_SECONDS,
      cast: (player) => lightningStrike(player),
    },
  },

  water: {
    label: "§9Water",
    streamParticle: `${NS}:water_stream`,
    streamExtraParticle: `${NS}:water_spray`,
    streamStartSound: "bucket.empty_water",
    streamSound: "random.swim",
    streamHit(target, player) {
      hurt(target, player, WATER_STREAM_DAMAGE + (FIRE_MOBS.has(target.typeId) ? WATER_FIRE_MOB_BONUS : 0), EntityDamageCause.entityAttack);
      push(target, player.getViewDirection(), WATER_STREAM_PUSH, 0.1);
      douse(target);
    },
    streamFriendly: (target) => douse(target),
    streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, WATER_STREAM_BLOCKS_MAX, false, waterBlock),
    handParticle: `${NS}:hand_water`,
    handCoreParticle: `${NS}:hand_water_core`,
    handSpin: true,
    trailParticle: `${NS}:water_trail`,
    flySound: "random.swim",
    holderEffect: HOLDER_WATER_BREATHING ? "water_breathing" : undefined,
    special: {
      projectile: `${NS}:water_ball`,
      projectileTrail: `${NS}:water_ball_trail`,
      launchSound: "entity.splash_potion.throw",
      speed: WATER_BALL_SPEED,
      cooldownSeconds: BALL_COOLDOWN_SECONDS,
      impact(dimension, at, source) {
        ringBurst(dimension, at, WATER_BALL_RADIUS, [`${NS}:water_burst`]);
        playAt(dimension, "random.splash", at, 1, 1);
        playAt(dimension, "entity.generic.splash", at, 1, 0.9);
        areaEffect(
          dimension,
          at,
          WATER_BALL_RADIUS,
          source,
          (target) => {
            hurt(target, source, WATER_BALL_DAMAGE + (FIRE_MOBS.has(target.typeId) ? WATER_FIRE_MOB_BONUS : 0), EntityDamageCause.entityAttack);
            push(target, sub(target.location, at), WATER_BALL_PUSH, WATER_BALL_LIFT);
            douse(target);
          },
          douse,
        );
        blockEffects("water ball blocks", () => changeBlocks(dimension, at, WATER_BALL_BLOCK_RADIUS, WATER_BALL_BLOCKS_MAX, true, waterBlock));
      },
    },
  },
};

// ===== lightning strike (Lightning Power special, no projectile) =====
/** Where the player is looking: the first mob or block on the line of sight, else the ground below the far end. */
function strikePoint(player: Player): Vector3 {
  const dim = player.dimension;
  const origin = player.getHeadLocation();
  const dir = player.getViewDirection();
  let best = LIGHTNING_STRIKE_RANGE;
  let point: Vector3 | undefined;
  const wall = dim.getBlockFromRay(origin, dir, { maxDistance: LIGHTNING_STRIKE_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  if (wall) {
    point = add(wall.block.location, wall.faceLocation);
    best = length(sub(point, origin));
  }
  for (const hit of dim.getEntitiesFromRay(origin, dir, { maxDistance: LIGHTNING_STRIKE_RANGE, ...NOT_TARGETS })) {
    if (hit.entity.id === player.id || hit.distance >= best) continue;
    best = hit.distance;
    point = hit.entity.location;
  }
  if (point) return point;
  // Looking at the sky: strike the ground under the far end of the look.
  const far = add(origin, scale(dir, LIGHTNING_STRIKE_RANGE));
  const ground = dim.getBlockFromRay(far, { x: 0, y: -1, z: 0 }, { maxDistance: LIGHTNING_STRIKE_RANGE, includeLiquidBlocks: true, includePassableBlocks: false });
  return ground ? add(ground.block.location, ground.faceLocation) : far;
}

function lightningStrike(player: Player): void {
  const dim = player.dimension;
  const at = strikePoint(player);
  // The bolt: a jagged column of bright segments from the sky down to the target.
  safe("lightning bolt particles", () => {
    let x = 0;
    let z = 0;
    for (let h = LIGHTNING_BOLT_HEIGHT; h >= 0; h -= 0.5) {
      x = Math.max(-0.8, Math.min(0.8, x + (Math.random() - 0.5) * 0.5));
      z = Math.max(-0.8, Math.min(0.8, z + (Math.random() - 0.5) * 0.5));
      const fade = h / LIGHTNING_BOLT_HEIGHT; // ends exactly on the target
      dim.spawnParticle(`${NS}:lightning_segment`, { x: at.x + x * fade, y: at.y + h, z: at.z + z * fade });
    }
  });
  ringBurst(dim, at, LIGHTNING_STRIKE_RADIUS, [`${NS}:lightning_burst`], 6);
  safe("lightning flash", () => dim.spawnParticle(`${NS}:lightning_flash`, add(at, { x: 0, y: 0.5, z: 0 })));
  playAt(dim, "ambient.weather.lightning.impact", at, 1, 1);
  playAt(dim, "ambient.weather.thunder", at, 0.6, 1.2);
  if (on("reallightning")) safe("real lightning", () => dim.spawnEntity("minecraft:lightning_bolt", at));
  // Not cause "lightning": vanilla axolotls and turtles take 2000x lightning damage.
  areaEffect(dim, at, LIGHTNING_STRIKE_RADIUS, player, (target) => hurt(target, player, LIGHTNING_STRIKE_DAMAGE, EntityDamageCause.entityAttack));
  // Block effects: glass and clean copper around the strike, and a few small fires right where it hit.
  blockEffects("lightning blocks", () => {
    changeBlocks(dim, at, LIGHTNING_BLOCK_RADIUS, LIGHTNING_BLOCKS_MAX, true, lightningBlock);
    changeBlocks(dim, add(at, { x: 0, y: 0.5, z: 0 }), 1.5, LIGHTNING_FIRES, true, lightFire);
  });
}

/** The element of a power item, or undefined for any other item. */
function elementOfItem(item: ItemStack | undefined): string | undefined {
  if (!item || !item.typeId.startsWith(`${NS}:`)) return undefined;
  const id = item.typeId.slice(NS.length + 1).replace(/_power$/, "");
  return ELEMENTS[id] ? id : undefined;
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
/** Last tick each player started holding the use button on a power item. */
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

function launchSpecial(player: Player, elementId: string): void {
  const now = system.currentTick;
  const special = ELEMENTS[elementId]!.special;
  const readyAt = specialReadyAt.get(player.id) ?? 0;
  if (now < readyAt) {
    // Also swallows the second trigger of one press (onUse + itemStartUse).
    if (SHOW_HEAT_BAR && now - (specialUsedAt.get(player.id) ?? 0) > 2) player.onScreenDisplay.setActionBar("§7recharging...");
    return;
  }
  specialReadyAt.set(player.id, now + Math.round((special.cooldownSeconds ?? FIREBALL_COOLDOWN_SECONDS) * TICKS));
  specialUsedAt.set(player.id, now);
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
  shots.set(ball.id, { id: ball.id, entity: ball, element: elementId, source: player, dimension: player.dimension, lastLocation: at, launchTick: now, done: false });
  playAt(player.dimension, special.launchSound, origin, 1, 1);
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
// ===== /elem:suit <element> [player]: equip a whole aura set (cheats on) =====
const SUIT_PIECES: [EquipmentSlot, string][] = [
  [EquipmentSlot.Head, "cape"],
  [EquipmentSlot.Chest, "chestplate"],
  [EquipmentSlot.Legs, "pants"],
  [EquipmentSlot.Feet, "boots"],
];

/** Gives `item` to the player, dropping it at their feet if the inventory is full. */
function giveOrDrop(player: Player, item: ItemStack): void {
  const left = player.getComponent("minecraft:inventory")?.container.addItem(item);
  if (left) player.dimension.spawnItem(left, player.location);
}

/** Puts on the cape, chestplate, pants and boots of an element and hands over its power. Old armour goes to the inventory. */
function equipSuit(player: Player, elementId: string): void {
  const gear = player.getComponent("minecraft:equippable");
  if (!gear) return;
  for (const [slot, piece] of SUIT_PIECES) {
    const old = gear.getEquipment(slot);
    gear.setEquipment(slot, new ItemStack(`${NS}:${elementId}_${piece}`));
    if (old) giveOrDrop(player, old);
  }
  const power = new ItemStack(`${NS}:${elementId}_power`);
  const held = gear.getEquipment(EquipmentSlot.Mainhand);
  if (!held) gear.setEquipment(EquipmentSlot.Mainhand, power);
  else if (!(elementOfItem(held) === elementId)) giveOrDrop(player, power);
  playAt(player.dimension, "random.levelup", player.location, 0.6, 1.4);
}

system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerEnum(`${NS}:setting`, Object.keys(SETTING_DEFAULTS));
  customCommandRegistry.registerCommand(
    {
      name: `${NS}:settings`,
      description: "Aura RNG: list the world settings, or switch one on (true) or off (false)",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: false,
      optionalParameters: [
        { name: `${NS}:setting`, type: CustomCommandParamType.Enum },
        { name: "on", type: CustomCommandParamType.Boolean },
      ],
    },
    (_origin, name?: string, value?: boolean) => {
      if (name === undefined || value === undefined) {
        const names = name !== undefined ? [name] : Object.keys(SETTING_DEFAULTS);
        const lines = names.map((n) => `${on(n) ? "§aON " : "§cOFF"}§r ${n}: ${SETTING_HELP[n] ?? ""}`);
        return { status: CustomCommandStatus.Success, message: `Aura RNG settings:\n${lines.join("\n")}` };
      }
      if (!(name in SETTING_DEFAULTS)) return { status: CustomCommandStatus.Failure, message: `Unknown setting: ${name}` };
      // Commands run in read-only mode: save on the next tick.
      system.run(() => safe("settings command", () => setSetting(name, value)));
      return { status: CustomCommandStatus.Success, message: `Aura RNG: ${name} is now ${value ? "ON" : "OFF"}` };
    },
  );
  customCommandRegistry.registerEnum(`${NS}:element`, Object.keys(ELEMENTS));
  customCommandRegistry.registerCommand(
    {
      name: `${NS}:suit`,
      description: "Aura RNG: put on a full aura set (cape, chestplate, pants, boots) and get its power",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: true,
      mandatoryParameters: [{ name: `${NS}:element`, type: CustomCommandParamType.Enum }],
      optionalParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
    },
    (origin, element: string, targets?: Player[]) => {
      const players = targets ?? (origin.sourceEntity instanceof Player ? [origin.sourceEntity] : []);
      if (!ELEMENTS[element]) return { status: CustomCommandStatus.Failure, message: `Unknown element: ${element}` };
      if (players.length === 0) return { status: CustomCommandStatus.Failure, message: "No player to dress: name one, e.g. /elem:suit fire @s" };
      // Commands run in read-only mode: change equipment on the next tick.
      system.run(() => {
        for (const player of players) if (player.isValid) safe("suit command", () => equipSuit(player, element));
      });
      return { status: CustomCommandStatus.Success, message: `Suited up: ${element} (${players.length} player${players.length === 1 ? "" : "s"})` };
    },
  );
});

// Slime puddle block (packs/BP/blocks/slime_puddle.json): poisons mobs standing in it, dries up by itself.
system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent(SLIME_PUDDLE, {
    onTick: ({ block }) => safe("slime puddle", () => puddleTick(block)),
    onNamedTick: (event) =>
      safe("slime puddle drying", () => {
        if (event.name === PUDDLE_DRY_TICK && event.block.typeId === SLIME_PUDDLE) event.block.setType("minecraft:air");
      }),
  });
});

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  // Tap (any device). Sneaking = special; otherwise a backup burst if holding didn't start a stream.
  itemComponentRegistry.registerCustomComponent(POWER_COMPONENT, {
    onUse: ({ source }, { params }) => {
      const elementId = (params as { element?: string } | undefined)?.element ?? "";
      if (!ELEMENTS[elementId]) return;
      if (source.isSneaking) {
        safe("special", () => launchSpecial(source, elementId));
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
  if (source.isSneaking) safe("special", () => launchSpecial(source, elementId));
  else safe("start stream", () => startStream(source, elementId, "hold"));
});

function endHold({ source }: { source: Player }): void {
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

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  streams.delete(playerId);
  heat.delete(playerId);
  cooledAtTick.delete(playerId);
  specialReadyAt.delete(playerId);
  specialUsedAt.delete(playerId);
  lastStartUse.delete(playerId);
  lastPos.delete(playerId);
  airborne.delete(playerId);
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

function moveTick(player: Player, now: number): void {
  const elementId = heldElement(player);
  const here = player.location;
  const before = lastPos.get(player.id);
  lastPos.set(player.id, here);

  const grounded = player.isOnGround || player.isInWater || player.isFlying || player.isGliding;
  if (grounded) airborne.delete(player.id);
  // Safe landing even if they switched away from the power mid-air.
  if (FLY_SAFE_LANDING && airborne.has(player.id) && !(elementId && player.isJumping) && now % 10 === 0) {
    player.addEffect("slow_falling", 20, { showParticles: false });
  }
  if (!elementId) return;
  const element = ELEMENTS[elementId]!;
  // Matching cape: a little faster flying and a thicker trail.
  const caped = wearsMatchingCape(player, elementId);

  // Flying: hold jump while in the air.
  let thrusting = false;
  if (on("flying") && !grounded && player.isJumping) {
    thrusting = true;
    airborne.add(player.id);
    const dir = player.getViewDirection();
    const flat = Math.hypot(dir.x, dir.z);
    const forward = player.inputInfo.getMovementVector().y > 0.1;
    if (forward && flat > 0.01) {
      const speed = caped ? FLY_SPEED * CAPE_FLY_SPEED_BONUS : FLY_SPEED;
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

// Every half second: holder effects and the full set bonus. Every 5 seconds: stray power balls.
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    safe("holder effect", () => {
      const elementId = heldElement(player);
      const element = elementId ? ELEMENTS[elementId] : undefined;
      if (element?.holderEffect && (element.holderEffect !== "fire_resistance" || on("fireresistance"))) player.addEffect(element.holderEffect, 40, { showParticles: false });
      // Full set of the held power's element: Resistance while held (refreshed every half second, lasts 2 s).
      if (on("setbonus") && elementId && wearsFullSet(player, elementId))
        player.addEffect("resistance", 40, { amplifier: Math.max(0, FULL_SET_RESISTANCE_LEVEL - 1), showParticles: false });
      element?.holderTick?.(player);
    });
  }
  if (system.currentTick % (5 * TICKS) < 10) safe("stray fireballs", removeStrayShots);
}, 10);
