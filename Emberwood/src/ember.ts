// Emberwood: the Ember. Fuel burns down every second; feeding (by hand or by dropping fuel on it) adds
// fuel and fills the level bar; levels make the safe circle bigger and the fire hungrier. At 0 fuel it
// goes out but keeps its level; feeding relights it.
import {
  BlockPermutation,
  EntityComponentTypes,
  GameMode,
  ItemStack,
  Player,
  type Block,
  type EntityItemComponent,
  type EntityInventoryComponent,
  type Vector3,
} from "@minecraft/server";
import {
  ABSORB_RADIUS,
  COAL_BLOCK_FUEL,
  COAL_FUEL,
  EMBER_BLOCK,
  FEED_SOUND,
  LEVEL_STATE,
  LEVEL_THRESHOLDS,
  LEVEL_UP_SOUND,
  LIT_STATE,
  LOG_FUEL,
  LOW_FUEL_SECONDS,
  LOW_SOUND,
  MAX_LEVEL,
  OUT_SOUND,
  PLANKS_FUEL,
  SPARK_PARTICLE,
  START_FUEL,
  STATUS_EXTRA_DISTANCE,
  STICK_FUEL,
} from "./config.js";
import {
  addFire,
  burnRateOf,
  camp,
  center,
  dimensionOf,
  fireKey,
  fires,
  keyOf,
  maxFuelOf,
  mirrorFire,
  radiusOf,
  removeFire,
  saveFires,
  type Fire,
} from "./state.js";

/** Fuel points of one item, 0 if it doesn't burn. */
export function fuelValue(typeId: string): number {
  const id = typeId.replace(/^minecraft:/, "");
  if (id === "coal" || id === "charcoal") return COAL_FUEL;
  if (id === "coal_block") return COAL_BLOCK_FUEL;
  if (id === "stick") return STICK_FUEL;
  if (/crimson|warped/.test(id)) return 0; // nether wood doesn't burn
  if (/_planks$/.test(id)) return PLANKS_FUEL;
  if (/_(log|wood)$/.test(id)) return LOG_FUEL;
  return 0;
}

export function blockOf(fire: Fire): Block | undefined {
  try {
    return dimensionOf(fire).getBlock({ x: fire.x, y: fire.y, z: fire.z });
  } catch {
    return undefined; // unloaded
  }
}

/** Make the block show the fire's level and lit state. */
export function showFire(fire: Fire): void {
  const block = blockOf(fire);
  if (!block || block.typeId !== EMBER_BLOCK) return;
  const perm = block.permutation;
  if (perm.getState(LEVEL_STATE as never) === fire.level && perm.getState(LIT_STATE as never) === fire.lit) return;
  block.setPermutation(perm.withState(LEVEL_STATE as never, fire.level as never).withState(LIT_STATE as never, fire.lit as never));
}

export function emberPermutation(level: number, lit: boolean): BlockPermutation {
  return BlockPermutation.resolve(EMBER_BLOCK, { [LEVEL_STATE]: level, [LIT_STATE]: lit } as never);
}

/** Start tracking an Ember block (placed by a player, a command or the camp). Already tracked: kept as is. */
export function registerBlock(block: Block, fresh?: { level: number; fuel: number }): Fire {
  const key = fireKey(block.dimension.id, block.location);
  const old = fires.get(key);
  if (old && !fresh) return old;
  const perm = block.permutation;
  const level = fresh?.level ?? Number(perm.getState(LEVEL_STATE as never) ?? 1);
  const lit = fresh ? fresh.fuel > 0 : perm.getState(LIT_STATE as never) === true;
  const fire: Fire = {
    dim: block.dimension.id,
    x: block.location.x,
    y: block.location.y,
    z: block.location.z,
    level: Math.max(1, Math.min(MAX_LEVEL, level)),
    progress: 0,
    fuel: fresh?.fuel ?? (lit ? START_FUEL : 0),
    lit,
  };
  addFire(fire);
  showFire(fire);
  return fire;
}

function playersNear(fire: Fire, extra = STATUS_EXTRA_DISTANCE): Player[] {
  try {
    return dimensionOf(fire).getPlayers({ location: center(fire), maxDistance: radiusOf(fire) + extra });
  } catch {
    return [];
  }
}

function sound(fire: Fire, id: string, pitch = 1): void {
  try {
    dimensionOf(fire).playSound(id, center(fire), { pitch });
  } catch {
    // unloaded
  }
}

export function sparks(fire: Fire, count = 6): void {
  const dim = dimensionOf(fire);
  for (let i = 0; i < count; i++)
    try {
      dim.spawnParticle(SPARK_PARTICLE, { x: fire.x + 0.2 + Math.random() * 0.6, y: fire.y + 0.4 + Math.random() * 0.5, z: fire.z + 0.2 + Math.random() * 0.6 });
    } catch {
      return;
    }
}

function tell(players: Player[], text: string): void {
  for (const p of players) p.sendMessage(text);
}

/** Feed up to `count` items worth `value` each. Returns how many went in (0 when the fire is full). */
export function feed(fire: Fire, value: number, count: number): number {
  let used = 0;
  while (used < count && fire.fuel < maxFuelOf(fire)) {
    fire.fuel = Math.min(maxFuelOf(fire), fire.fuel + value);
    used++;
    if (fire.level < MAX_LEVEL) fire.progress += value;
    // Level up (maybe more than once for a coal block).
    while (fire.level < MAX_LEVEL && fire.progress >= LEVEL_THRESHOLDS[fire.level - 1]) {
      fire.progress -= LEVEL_THRESHOLDS[fire.level - 1];
      fire.level++;
      sound(fire, LEVEL_UP_SOUND, 0.8);
      sparks(fire, 20);
      tell(playersNear(fire), `§6The Ember grew to level ${fire.level}!§r The safe circle is bigger now, and the fire is hungrier.`);
    }
    if (fire.level >= MAX_LEVEL) fire.progress = 0;
  }
  if (used === 0) return 0;
  if (!fire.lit) {
    fire.lit = true;
    tell(playersNear(fire), "§6The Ember is burning again!");
  }
  if (fire.fuel >= LOW_FUEL_SECONDS * burnRateOf(fire)) fire.warned = false;
  sound(fire, FEED_SOUND);
  sparks(fire);
  showFire(fire);
  mirrorFire(fire);
  saveFires();
  return used;
}

/** Use an item on the Ember: one item, or the whole stack when sneaking. */
export function feedFromHand(fire: Fire, player: Player): void {
  const inventory = player.getComponent(EntityComponentTypes.Inventory) as EntityInventoryComponent | undefined;
  const container = inventory?.container;
  const slot = player.selectedSlotIndex;
  const item = container?.getItem(slot);
  const value = item ? fuelValue(item.typeId) : 0;
  if (!container || !item || value === 0) {
    player.onScreenDisplay.setActionBar(`${statusLine(fire)}\n§7Feed it wood, coal or charcoal`);
    return;
  }
  const used = feed(fire, value, player.isSneaking ? item.amount : 1);
  if (used === 0) {
    player.onScreenDisplay.setActionBar("§eThe Ember is full. Come back when it has burned down a bit.");
    return;
  }
  if (player.getGameMode() !== GameMode.Creative) {
    if (item.amount > used) {
      item.amount -= used;
      container.setItem(slot, item);
    } else container.setItem(slot);
  }
  player.onScreenDisplay.setActionBar(statusLine(fire));
}

/** Throw in fuel items lying on or next to the Ember. */
export function absorbDropped(fire: Fire): void {
  const dim = dimensionOf(fire);
  let items;
  try {
    items = dim.getEntities({ type: "minecraft:item", location: center(fire), maxDistance: ABSORB_RADIUS });
  } catch {
    return;
  }
  for (const entity of items) {
    const stack = (entity.getComponent(EntityComponentTypes.Item) as EntityItemComponent | undefined)?.itemStack;
    if (!stack) continue;
    const value = fuelValue(stack.typeId);
    if (value === 0) continue;
    const used = feed(fire, value, stack.amount);
    if (used === 0) return; // full
    const rest = stack.amount - used;
    const at: Vector3 = entity.location;
    entity.remove();
    if (rest > 0) {
      // What didn't fit lands just beside the fire, out of reach of the next check.
      const back = new ItemStack(stack.typeId, rest);
      const dx = at.x - (fire.x + 0.5) || 1;
      const dz = at.z - (fire.z + 0.5);
      const len = Math.hypot(dx, dz) || 1;
      dim.spawnItem(back, { x: fire.x + 0.5 + (dx / len) * (ABSORB_RADIUS + 0.8), y: fire.y + 0.5, z: fire.z + 0.5 + (dz / len) * (ABSORB_RADIUS + 0.8) });
    }
  }
}

let burnSeconds = 0;

/** One second of burning for every lit fire; checks the block is still there. */
export function burnAll(): void {
  let changed = false;
  for (const [key, fire] of [...fires]) {
    const block = blockOf(fire);
    if (block && block.typeId !== EMBER_BLOCK) {
      // Broken or replaced without onBreak (e.g. /setblock, a test structure cleared).
      removeFire(key);
      continue;
    }
    if (!fire.lit) continue;
    fire.fuel = Math.max(0, fire.fuel - burnRateOf(fire));
    changed = true;
    if (fire.fuel <= 0) {
      fire.lit = false;
      sound(fire, OUT_SOUND);
      tell(playersNear(fire), "§cThe Ember went out!§r Nothing keeps the monsters away now. Feed it wood or coal to light it again.");
      showFire(fire);
    } else if (!fire.warned && fire.fuel < LOW_FUEL_SECONDS * burnRateOf(fire)) {
      fire.warned = true;
      sound(fire, LOW_SOUND, 0.6);
      for (const p of playersNear(fire)) {
        p.sendMessage("§eThe Ember is burning low! Feed it soon.");
        p.onScreenDisplay.setTitle("", { subtitle: "§eThe Ember is burning low!", fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
      }
    }
    mirrorFire(fire);
  }
  if (changed && burnSeconds++ % 5 === 0) saveFires();
}

/** "The Ember: level 2, fuel 63%, level bar 40%" for the action bar. */
export function statusLine(fire: Fire): string {
  const fuel = Math.round((100 * fire.fuel) / maxFuelOf(fire));
  const bar = fire.level >= MAX_LEVEL ? "max level" : `next level ${Math.floor((100 * fire.progress) / LEVEL_THRESHOLDS[fire.level - 1])}%`;
  const colour = !fire.lit ? "§c" : fire.warned ? "§e" : "§6";
  const state = fire.lit ? `fuel ${fuel}%` : "OUT";
  const night = camp.started && keyOf(fire) === camp.ember ? `  §7|  ${camp.phase === "night" ? `Night ${camp.survived + 1}` : `Day ${camp.survived + 1}`}` : "";
  return `${colour}The Ember§r  level ${fire.level}  ${colour}${state}§r  ${bar}${night}`;
}

/** Players near a fire, for the action bar. */
export function showStatus(fire: Fire): void {
  const line = statusLine(fire);
  for (const p of playersNear(fire)) p.onScreenDisplay.setActionBar(line);
}

