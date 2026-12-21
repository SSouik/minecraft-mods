import { world } from "@minecraft/server";

// ===== WORLD SETTINGS: /elem:settings <setting> <true|false> (operators) =====
// These constants are the defaults; a world can switch each one on or off and it is saved with the world.
// They live here (not in main.ts or an element file) because on() needs them and every module may call on().

/** true = holding jump in the air flies: jump alone goes up, jump + forward flies where you look. */
export const FLYING = true;
/** true = flames are left behind you when you walk, run or fly while holding a power. Just for looks: nothing burns. */
export const FIRE_TRAIL = true;
/** true = small flames flicker up from both hands while you hold a power. */
export const HAND_FLAMES = true;
/** true = wearing the cape of the power you hold gives a small bonus: faster flying and a thicker trail. */
export const CAPE_MATCH_BONUS = true;
/** true = cape + chestplate + pants + boots all of the element of the power you hold give Resistance while you hold it. */
export const FULL_SET_BONUS = true;
/** true = holding a fire power gives fire resistance, so you can't burn yourself. */
export const HOLDER_FIRE_RESISTANCE = true;
/** true = powers also hurt other players. */
export const PVP = false;
/** true = tamed pets (dogs, cats, parrots, horses...) are never hurt. */
export const SPARE_PETS = true;
/** Kid-world safety. true = the fireball makes a real explosion that breaks blocks (it also lights fires if "blockeffects" is on). */
export const BREAK_BLOCKS = false;
/** Kid-world safety. true = powers change blocks: fire lights fires and melts snow, ice freezes water into frosted ice,
 *  poison leaves slime puddles, wind blows plants and snow away, lightning makes glass, water puts out fires and cools lava. */
export const BLOCK_EFFECTS = false;
/** Kid-world safety. true = also a REAL lightning bolt (it lights fires and can hurt players and pets). */
export const REAL_LIGHTNING = false;

export const SETTING_DEFAULTS: Record<string, boolean> = {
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
export const SETTING_HELP: Record<string, string> = {
  flying: "hold jump in the air to fly",
  trail: "trail behind you while moving",
  handeffects: "flames, ice crystals, sparks... at your hands",
  capebonus: "matching cape: faster flying, thicker trail",
  setbonus: "matching full suit: Resistance",
  fireresistance: "Fire and Lava Power keep you from burning",
  pvp: "powers hurt other players",
  sparepets: "powers never hurt tamed pets",
  breakblocks: "fireballs break blocks",
  blockeffects: "powers change blocks: fire (can spread!), frosted ice, slime, glass, stone pillars, flowers, light spots, magma pools, crystal cages, amethyst, warp pads, soul sand and soul fire...",
  reallightning: "lightning strike is a real bolt (fires!)",
};
const settingCache = new Map<string, boolean>();
/** A world setting (saved as world dynamic property elem:setting.<name>), or its default. */
export function on(name: string): boolean {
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
export function setSetting(name: string, value: boolean): void {
  world.setDynamicProperty(`elem:setting.${name}`, value === SETTING_DEFAULTS[name] ? undefined : value);
  settingCache.set(name, value);
}
