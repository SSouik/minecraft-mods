// ===== RULES: fixed switches for how the powers behave =====
// Change them here (there is no in-game settings command since 2026-12-22: the kids found it confusing).
// They live here (not in main.ts or an element file) because on() needs them and every module may call on().
// Worlds may still hold values saved by the old /elem:settings command (dynamic properties elem:setting.<name>):
// they are ignored.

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
/** true = villagers, wandering traders, iron golems and farm animals (SPARED_FRIENDS) are friends too: never hurt, and
 *  the friendly powers (healing, putting out fire) work on them (2026-12-23). */
export const SPARE_VILLAGERS_AND_FARM = true;
/** Who SPARE_VILLAGERS_AND_FARM spares, tamed or not. */
export const SPARED_FRIENDS = new Set(
  [
    // villagers and the golem that guards them
    "villager", "villager_v2", "wandering_trader", "iron_golem",
    // farm animals
    "cow", "mooshroom", "pig", "sheep", "chicken", "goat", "rabbit", "horse", "donkey", "mule", "llama", "camel",
  ].map((id) => `minecraft:${id}`),
);
/** Kid-world safety. true = the fireball makes a real explosion that breaks blocks (it also lights fires, as block effects are on). */
export const BREAK_BLOCKS = false;
/** Kid-world safety. true = powers change blocks: fire lights fires and melts snow, ice freezes water into frosted ice,
 *  poison leaves slime puddles, wind blows plants and snow away, lightning makes glass, water puts out fires and cools lava. */
export const BLOCK_EFFECTS = true;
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
  sparevillagers: SPARE_VILLAGERS_AND_FARM,
  breakblocks: BREAK_BLOCKS,
  blockeffects: BLOCK_EFFECTS,
  reallightning: REAL_LIGHTNING,
};
/** Whether a rule is on (its constant above). */
export function on(name: string): boolean {
  return SETTING_DEFAULTS[name] ?? false;
}
