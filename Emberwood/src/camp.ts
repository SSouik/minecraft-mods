// Emberwood: the camp. /emberwood start builds it where you stand (the Ember, a chest, a crafting table),
// moves everyone's spawn to it, sets the game rules and starts at day 1.
import { ItemStack, world, type BlockInventoryComponent, type Dimension, type DimensionLocation, type Player, type Vector3 } from "@minecraft/server";
import {
  CAMP_CLEAR_HEIGHT,
  CAMP_CLEAR_RADIUS,
  CHEST_OFFSET,
  CRAFTING_TABLE_OFFSET,
  EMBER_BLOCK,
  JOB_NAMES,
  LEVEL_THRESHOLDS,
  MAX_LEVEL,
  SPAWN_OFFSET,
  START_CHEST,
  START_FUEL,
} from "./config.js";
import { dayTicks, nightTicks, timeNow } from "./clock.js";
import { giveStartKit, keepAdventure } from "./adventure.js";
import { blockOf, emberPermutation, registerBlock } from "./ember.js";
import { buildHikerCamp, hideHikers } from "./hikers.js";
import { removeMossmaws } from "./mossmaw.js";
import { camp, campFire, fireKey, maxFuelOf, radiusOf, removeFire, saveCamp } from "./state.js";

function add(a: Vector3, b: Vector3): Vector3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

/** Where players respawn: beside the fire. */
export function campSpawn(): DimensionLocation | undefined {
  if (!camp.started || !camp.at) return undefined;
  const at = add(camp.at, SPAWN_OFFSET);
  return { dimension: world.getDimension(camp.at.dim), x: at.x + 0.5, y: at.y, z: at.z + 0.5 };
}

export function setSpawn(player: Player): void {
  const spawn = campSpawn();
  if (spawn) player.setSpawnPoint(spawn);
}

function isSolidGround(typeId: string): boolean {
  return !/air|water|lava|leaves|snow_layer|short_grass|tall_grass|fern|flower|sapling/.test(typeId);
}

/** Clear a round patch, give it a floor, and put down the Ember, the chest and the crafting table. */
function buildCamp(dim: Dimension, base: Vector3): void {
  const r = CAMP_CLEAR_RADIUS;
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      if (dx * dx + dz * dz > r * r + 1) continue;
      for (let dy = 0; dy <= CAMP_CLEAR_HEIGHT; dy++) {
        const b = dim.getBlock({ x: base.x + dx, y: base.y + dy, z: base.z + dz });
        if (b && !b.isAir) b.setType("minecraft:air");
      }
      const floor = dim.getBlock({ x: base.x + dx, y: base.y - 1, z: base.z + dz });
      if (floor && !isSolidGround(floor.typeId)) floor.setType("minecraft:grass_block");
    }
  dim.getBlock(base)?.setPermutation(emberPermutation(1, true));
  const chest = dim.getBlock(add(base, CHEST_OFFSET));
  if (chest) {
    chest.setType("minecraft:chest");
    const container = (chest.getComponent("minecraft:inventory") as BlockInventoryComponent | undefined)?.container;
    for (const [id, n] of START_CHEST) container?.addItem(new ItemStack(id, n));
  }
  dim.getBlock(add(base, CRAFTING_TABLE_OFFSET))?.setType("minecraft:crafting_table");
  buildHikerCamp(dim, base);
}

function setRules(): void {
  const rules = world.gameRules;
  rules.doDayLightCycle = false;
  rules.keepInventory = false;
  rules.doImmediateRespawn = true;
  rules.playersSleepingPercentage = 101; // beds never skip the night (the clock runs it anyway)
}

/** Day 1 again: counter at 0, fire at level 1 with its starting fuel, no Mossmaws, everyone's spawn at camp. */
function newGame(dim: Dimension, emberAt: Vector3): void {
  const block = dim.getBlock(emberAt);
  if (!block) throw new Error("The camp's spot isn't loaded");
  if (block.typeId !== EMBER_BLOCK) block.setPermutation(emberPermutation(1, true));
  registerBlock(block, { level: 1, fuel: START_FUEL });
  camp.started = true;
  camp.ember = fireKey(dim.id, emberAt);
  camp.at = { dim: dim.id, x: emberAt.x, y: emberAt.y, z: emberAt.z };
  camp.survived = 0;
  camp.phase = "day";
  camp.phaseTicks = 0;
  camp.game = (camp.game ?? 0) + 1;
  saveCamp();
  setRules();
  world.setTimeOfDay(timeNow());
  world.setDefaultSpawnLocation(add(emberAt, SPAWN_OFFSET));
  for (const p of world.getAllPlayers()) {
    setSpawn(p);
    // In the Hushwood: Adventure and the start kit.
    keepAdventure(p);
    giveStartKit(p);
    p.onScreenDisplay.setTitle("§6Emberwood", { subtitle: "Keep the Ember burning. Survive the nights.", fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 });
    p.sendMessage(
      `§6Welcome to the Hushwood.§r Feed the Ember wood, coal or charcoal (use it on the fire, or drop it in). ` +
        `Stay inside its light at night: the Mossmaw can't come in. Day ${Math.round(dayTicks() / 1200)} min, night ${Math.round(nightTicks() / 1200)} min.`,
    );
  }
  removeMossmaws(dim);
  hideHikers();
}

/** /emberwood start: a new camp at this spot (the old camp's Ember goes). */
export function startGame(dim: Dimension, at: Vector3): void {
  const base = { x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) };
  const old = campFire();
  if (old && fireKey(dim.id, base) !== camp.ember) {
    const block = blockOf(old);
    if (block?.typeId === EMBER_BLOCK) block.setType("minecraft:air");
    if (camp.ember) removeFire(camp.ember);
  }
  buildCamp(dim, base);
  newGame(dim, base);
}

/** /emberwood reset: start over at night 1 at the camp (rebuilt if its Ember is gone); no camp yet = start here. */
export function resetGame(dim: Dimension, at: Vector3): void {
  if (!camp.at) return startGame(dim, at);
  const campDim = world.getDimension(camp.at.dim);
  const spot = { x: camp.at.x, y: camp.at.y, z: camp.at.z };
  const block = campDim.getBlock(spot);
  if (block && block.typeId !== EMBER_BLOCK) buildCamp(campDim, spot);
  newGame(campDim, spot);
}

/** /emberwood status */
export function statusText(): string {
  if (!camp.started) return "No Emberwood game here yet. In a world made from the Emberwood template it starts by itself (or type /emberwood start).";
  const fire = campFire();
  const now = camp.phase === "night" ? `night ${camp.survived + 1}` : `day ${camp.survived + 1}`;
  const lines = [`§6Emberwood§r: it is ${now}. Nights survived: ${camp.survived} (best ${camp.best}).`];
  if (fire) {
    const bar = fire.level >= MAX_LEVEL ? "max level" : `level bar ${Math.floor(fire.progress)}/${LEVEL_THRESHOLDS[fire.level - 1]}`;
    lines.push(
      `The Ember: level ${fire.level}, ${fire.lit ? "burning" : "§cOUT§r"}, fuel ${Math.ceil(fire.fuel)}/${maxFuelOf(fire)}, ${bar}, safe circle ${radiusOf(fire)} blocks. At ${fire.x} ${fire.y} ${fire.z}.`,
    );
  } else lines.push("The camp's Ember is missing: /emberwood reset builds it again.");
  if (camp.hikers.length > 0)
    lines.push(
      "Hikers: " +
        camp.hikers
          .map((h) => `${JOB_NAMES[h.job]} ${h.dead ? "(back at dawn)" : h.status === "rescued" ? `(food ${Math.round(h.food)}, water ${Math.round(h.water)}, rest ${Math.round(h.rest)})` : `(${h.status})`}`)
          .join(", "),
    );
  return lines.join("\n");
}
