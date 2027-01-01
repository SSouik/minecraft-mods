// Emberwood: the four lost hikers. /emberwood start hides them in the woods; a player who finds one and
// talks to it (use / interact) frees it and it follows them; inside the camp's circle it settles in and does
// its job. Hikers need food (from the camp chest), water (the well) and sleep (their bed at night; the Guard
// keeps watch at night and sleeps by day). A hiker that dies comes back at its bed at the next dawn.
import {
  BlockPermutation,
  EntityComponentTypes,
  ItemStack,
  system,
  world,
  type Block,
  type BlockInventoryComponent,
  type Container,
  type Dimension,
  type Entity,
  type EntityHealthComponent,
  type EntityTameableComponent,
  type Player,
  type Vector3,
} from "@minecraft/server";
import {
  BED_SPOTS,
  CHEST_OFFSET,
  CROPS,
  DRINK_BELOW,
  EAT_BELOW,
  FISH_CATCH,
  FISH_CHANCE,
  FISH_MIN_WATER,
  FISH_RADIUS,
  FOOD_DECAY,
  FOOD_VALUES,
  FULL_SPEED_ABOVE,
  GARDEN_CENTER,
  HARVEST,
  HEAL_EVERY_SECONDS,
  HIKER_CALL_DISTANCE,
  HIKER_CALL_SOUND,
  HIKER_LEASH_DISTANCE,
  HIKER_LOST_FALLBACK_MIN,
  HIKER_LOST_MAX_DISTANCE,
  HIKER_LOST_MIN_DISTANCE,
  HIKER_MARKER_EVERY_SECONDS,
  HIKER_SPAWN_TRIES,
  HUNT_FOOD,
  JOB_NAMES,
  JOB_SECONDS,
  JOBS,
  NEED_MAX,
  NO_FOOD_WARN_TICKS,
  REST_DECAY,
  REST_GAIN,
  RESPAWN_NEEDS,
  SPARK_PARTICLE,
  TREE_GROW_CHANCE,
  TREE_HEIGHT,
  TREE_SPOTS,
  WATER_DECAY,
  WELL_OFFSET,
  type Job,
} from "./config.js";
import { insideMap, mapInfo, spawnBand } from "./map.js";
import { fogPuff, groundSpot } from "./mossmaw.js";
import { camp, campFire, mirrorHiker, overrides, radiusOf, saveCamp, type HikerState } from "./state.js";

export const HIKER_PREFIX = "ember:hiker_";
export const hikerType = (job: Job) => `${HIKER_PREFIX}${job}`;
export function jobOf(typeId: string): Job | undefined {
  const job = typeId.startsWith(HIKER_PREFIX) ? typeId.slice(HIKER_PREFIX.length) : "";
  return (JOBS as readonly string[]).includes(job) ? (job as Job) : undefined;
}
export function hikerState(job: Job): HikerState | undefined {
  return camp.hikers.find((h) => h.job === job);
}

function add(a: Vector3, b: Vector3): Vector3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function campDim(): Dimension | undefined {
  return camp.at ? world.getDimension(camp.at.dim) : undefined;
}
function campBlock(offset: Vector3): Block | undefined {
  if (!camp.at) return undefined;
  try {
    return campDim()?.getBlock(add(camp.at, offset));
  } catch {
    return undefined;
  }
}
function entityOf(h: HikerState): Entity | undefined {
  if (!h.entityId) return undefined;
  const e = world.getEntity(h.entityId);
  return e?.isValid ? e : undefined;
}
/** Where a hiker sleeps: on its bed. */
function bedSpot(job: Job): Vector3 | undefined {
  if (!camp.at) return undefined;
  const at = add(camp.at, BED_SPOTS[JOBS.indexOf(job)]);
  return { x: at.x + 0.5, y: at.y + 0.6, z: at.z + 0.5 };
}
function campDistance(at: Vector3): number {
  if (!camp.at) return Infinity;
  return Math.hypot(at.x - (camp.at.x + 0.5), at.z - (camp.at.z + 0.5));
}
function tellAll(text: string): void {
  for (const p of world.getAllPlayers()) p.sendMessage(text);
}

// ===== The camp chest =====
export function chest(): Container | undefined {
  const block = campBlock(CHEST_OFFSET);
  if (block?.typeId !== "minecraft:chest") return undefined;
  return (block.getComponent("minecraft:inventory") as BlockInventoryComponent | undefined)?.container;
}
/** Put things in the camp chest (what doesn't fit lands on top of it). */
export function toChest(id: string, amount: number): void {
  if (amount <= 0) return;
  const stack = new ItemStack(id, amount);
  const rest = chest()?.addItem(stack) ?? stack;
  const block = campBlock(CHEST_OFFSET);
  if (rest && block) block.dimension.spawnItem(rest, { x: block.location.x + 0.5, y: block.location.y + 1.2, z: block.location.z + 0.5 });
}
function foodValue(id: string): number {
  return FOOD_VALUES[id] ?? 0;
}
/** Take one food item from the chest; returns how much it fills, 0 when there is none. */
function eatFromChest(): number {
  const c = chest();
  if (!c) return 0;
  for (let slot = 0; slot < c.size; slot++) {
    const item = c.getItem(slot);
    if (!item) continue;
    const value = foodValue(item.typeId);
    if (value === 0) continue;
    if (item.amount > 1) {
      item.amount--;
      c.setItem(slot, item);
    } else c.setItem(slot);
    return value;
  }
  return 0;
}

// ===== Building the hikers' part of the camp =====
function setBed(dim: Dimension, foot: Vector3): void {
  // Head one block south (+z): direction 0.
  const head = { x: foot.x, y: foot.y, z: foot.z + 1 };
  for (const [at, isHead] of [[foot, false], [head, true]] as [Vector3, boolean][])
    dim.getBlock(at)?.setPermutation(BlockPermutation.resolve("minecraft:bed", { direction: 0, head_piece_bit: isHead } as never));
}

/** The well, the garden, the tree farm and four beds, round the Ember at `base`. */
export function buildHikerCamp(dim: Dimension, base: Vector3): void {
  // Well: water with a cobblestone ring and floor.
  const well = add(base, WELL_OFFSET);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const at = { x: well.x + dx, y: well.y, z: well.z + dz };
      dim.getBlock({ x: at.x, y: at.y - 1, z: at.z })?.setType("minecraft:cobblestone");
      dim.getBlock(at)?.setType(dx === 0 && dz === 0 ? "minecraft:water" : "minecraft:cobblestone_wall");
    }
  // Garden: farmland round a water source, crops on top.
  const garden = add(base, GARDEN_CENTER);
  let i = 0;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const at = { x: garden.x + dx, y: garden.y, z: garden.z + dz };
      dim.getBlock({ x: at.x, y: at.y - 1, z: at.z })?.setType("minecraft:dirt");
      if (dx === 0 && dz === 0) {
        dim.getBlock(at)?.setType("minecraft:water");
        continue;
      }
      dim.getBlock(at)?.setType("minecraft:farmland");
      dim.getBlock({ x: at.x, y: at.y + 1, z: at.z })?.setPermutation(BlockPermutation.resolve(CROPS[i++ % CROPS.length], { growth: 0 } as never));
    }
  // Tree farm: saplings on dirt.
  for (const spot of TREE_SPOTS) {
    const at = add(base, spot);
    dim.getBlock({ x: at.x, y: at.y - 1, z: at.z })?.setType("minecraft:dirt");
    dim.getBlock(at)?.setType("minecraft:oak_sapling");
  }
  for (const spot of BED_SPOTS) setBed(dim, add(base, spot));
}

// ===== Hiding the hikers =====
const COMPASS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
function direction(dx: number, dz: number): string {
  const a = Math.atan2(dz, dx); // 0 = east, +z = south
  return COMPASS[(Math.round(a / (Math.PI / 4)) + 8) % 8];
}
function nearTree(dim: Dimension, at: Vector3): boolean {
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      try {
        if (dim.getBlock({ x: at.x + dx, y: at.y, z: at.z + dz })?.typeId.endsWith("_log")) return true;
      } catch {
        return false;
      }
  return false;
}

/** Find a spot for a lost hiker roughly in its own direction; next to a tree if one can be found. */
function hideSpot(dim: Dimension, index: number): Vector3 | undefined {
  if (!camp.at) return undefined;
  // In the Hushwood each hiker waits at its own hideout (undefined while it isn't loaded: tried again later).
  const hideout = mapInfo()?.hideouts[index];
  if (hideout) return groundSpot(dim, hideout.x, hideout.z, camp.at.y);
  let any: Vector3 | undefined;
  for (let t = 0; t < HIKER_SPAWN_TRIES; t++) {
    // Later tries come closer, in case the far woods aren't loaded.
    const far = t < HIKER_SPAWN_TRIES / 2;
    // Inside the map's edge in a Hushwood without hideouts (a test map).
    const [min, max] = spawnBand(camp.at, far ? HIKER_LOST_MIN_DISTANCE : HIKER_LOST_FALLBACK_MIN, far ? HIKER_LOST_MAX_DISTANCE : HIKER_LOST_MIN_DISTANCE);
    const a = (index * Math.PI) / 2 + (Math.random() - 0.5) * (Math.PI / 3);
    const d = min + Math.random() * (max - min);
    const spot = groundSpot(dim, Math.floor(camp.at.x + Math.cos(a) * d), Math.floor(camp.at.z + Math.sin(a) * d), camp.at.y);
    if (!spot || !insideMap(spot, 2)) continue;
    if (nearTree(dim, { x: Math.floor(spot.x), y: spot.y, z: Math.floor(spot.z) })) return spot;
    any ??= spot;
    if (!far) return any;
  }
  return any;
}

function placeLost(h: HikerState, index: number): boolean {
  const dim = campDim();
  if (!dim || !camp.at) return false;
  const spot = hideSpot(dim, index);
  if (!spot) return false;
  const e = dim.spawnEntity(hikerType(h.job), spot, { spawnEvent: "ember:lost", initialPersistence: true });
  h.entityId = e.id;
  h.lostAt = { x: Math.floor(spot.x), y: spot.y, z: Math.floor(spot.z) };
  // In the Hushwood hideHikers already said where.
  if (!mapInfo()?.hideouts[index]) tellAll(`§eThe ${JOB_NAMES[h.job]} is lost ${whereIs(spot)}.`);
  mirrorHiker(h);
  return true;
}

function whereIs(spot: { x: number; z: number }): string {
  if (!camp.at) return "somewhere";
  const dx = spot.x - camp.at.x;
  const dz = spot.z - camp.at.z;
  return `somewhere ${direction(dx, dz)} of camp, about ${Math.round(Math.hypot(dx, dz) / 10) * 10} blocks away`;
}

/** Hushwood: load each hideout for a moment so its hiker can be put there now, not only once someone walks near. */
function loadHideouts(): void {
  const m = mapInfo();
  const dim = campDim();
  if (!m || !dim) return;
  camp.hikers.forEach((h, index) => {
    const spot = m.hideouts[index];
    if (!spot || h.entityId) return;
    const id = `ember_hideout_${index}`;
    const manager = world.tickingAreaManager;
    try {
      if (manager.hasTickingArea(id)) manager.removeTickingArea(id);
      const area = { dimension: dim, from: { x: spot.x - 2, y: 0, z: spot.z - 2 }, to: { x: spot.x + 2, y: 0, z: spot.z + 2 } };
      if (!manager.hasCapacity(area)) return;
      manager.createTickingArea(id, area).then(
        () => {
          if (!h.entityId && h.status === "lost" && placeLost(h, index)) saveCamp();
          system.runTimeout(() => manager.hasTickingArea(id) && manager.removeTickingArea(id), 40);
        },
        () => undefined,
      );
    } catch {
      // no ticking areas: the hiker is placed once a player comes near
    }
  });
}

function removeHikerEntities(): void {
  for (const h of camp.hikers) entityOf(h)?.remove();
  const dim = campDim();
  if (dim) for (const job of JOBS) for (const e of dim.getEntities({ type: hikerType(job) })) e.remove();
}

/** New game: every hiker lost again, hidden in the woods. */
export function hideHikers(): void {
  removeHikerEntities();
  camp.hikers = JOBS.map((job) => ({ job, status: "lost", dead: false, food: NEED_MAX, water: NEED_MAX, rest: NEED_MAX, work: 0, done: 0, mode: "work" }));
  camp.hikers.forEach((h, i) => placeLost(h, i));
  tellAll("§eFour hikers are lost in the Hushwood. Find them, talk to them, and lead them back to the fire.");
  const m = mapInfo();
  if (m)
    camp.hikers.forEach((h, i) => {
      const spot = m.hideouts[i];
      if (spot) tellAll(`§eThe ${JOB_NAMES[h.job]} is lost${"where" in spot && spot.where ? ` ${spot.where},` : ""} ${whereIs(spot)}.`);
    });
  loadHideouts();
  saveCamp();
}

// ===== Talking to a hiker =====
function needsLine(h: HikerState): string {
  const pct = (n: number) => `${Math.round(n)}%`;
  const what = h.mode === "rest" ? "sleeping" : h.mode === "idle" ? "§ctoo worn out to work§r" : speed(h) < 1 ? "working slowly" : "working";
  return `§6${JOB_NAMES[h.job]}§r  food ${pct(h.food)}  water ${pct(h.water)}  rest ${pct(h.rest)}  - ${what}`;
}

function free(h: HikerState, e: Entity, player: Player): void {
  (e.getComponent(EntityComponentTypes.Tameable) as EntityTameableComponent | undefined)?.tame(player);
  e.triggerEvent("ember:follow");
  h.status = "following";
  player.dimension.playSound("random.orb", e.location);
  tellAll(`§a${player.name} found the ${JOB_NAMES[h.job]}!§r Lead them back to the Ember.`);
  mirrorHiker(h);
  saveCamp();
}

export function onInteract(player: Player, e: Entity): void {
  const job = jobOf(e.typeId);
  const h = job && hikerState(job);
  if (!h || h.entityId !== e.id) return;
  if (h.status === "lost") free(h, e, player);
  else player.onScreenDisplay.setActionBar(needsLine(h));
}

// ===== Living at camp =====
function speed(h: HikerState): number {
  const low = Math.min(h.food, h.water, h.rest);
  return low <= 0 ? 0 : Math.min(1, low / FULL_SPEED_ABOVE);
}

function setMode(h: HikerState, e: Entity, mode: HikerState["mode"]): void {
  if (h.mode === mode) return;
  h.mode = mode;
  if (mode === "rest") {
    const bed = bedSpot(h.job);
    if (bed) e.teleport(bed);
    e.triggerEvent("ember:rest");
  } else if (mode === "idle") e.triggerEvent("ember:lost");
  else e.triggerEvent("ember:settle");
}

function settle(h: HikerState, e: Entity): void {
  h.status = "rescued";
  h.mode = "work";
  e.triggerEvent("ember:settle");
  e.dimension.playSound("random.levelup", e.location);
  for (const p of world.getAllPlayers()) p.onScreenDisplay.setTitle(`§a${JOB_NAMES[h.job]} rescued!`, { subtitle: "They will help at camp", fadeInDuration: 10, stayDuration: 50, fadeOutDuration: 20 });
  tellAll(`§aThe ${JOB_NAMES[h.job]} is safe at camp.§r They need food in the chest, water from the well and their bed at night.`);
}

/** Should this hiker be in bed now? Everyone sleeps at night; the Guard keeps watch at night and sleeps by day. */
function bedtime(h: HikerState): boolean {
  return h.job === "guard" ? camp.phase === "day" : camp.phase === "night";
}

let lastNoFoodWarning = -NO_FOOD_WARN_TICKS;
let water: { tick: number; count: number } = { tick: -100000, count: 0 };

/** Water blocks near the Ember, not counting the well (scanned at most once a minute). */
function waterNearCamp(): number {
  if (system.currentTick - water.tick < 1200) return water.count;
  water = { tick: system.currentTick, count: 0 };
  const dim = campDim();
  if (!dim || !camp.at) return 0;
  const well = add(camp.at, WELL_OFFSET);
  for (let dx = -FISH_RADIUS; dx <= FISH_RADIUS; dx++)
    for (let dz = -FISH_RADIUS; dz <= FISH_RADIUS; dz++)
      for (let dy = -3; dy <= 1; dy++) {
        const at = { x: camp.at.x + dx, y: camp.at.y + dy, z: camp.at.z + dz };
        if (at.x === well.x && at.z === well.z) continue;
        try {
          if (dim.getBlock(at)?.typeId === "minecraft:water") water.count++;
        } catch {
          // unloaded
        }
      }
  return water.count;
}
function wellHasWater(): boolean {
  return campBlock(WELL_OFFSET)?.typeId === "minecraft:water";
}

function needsTick(h: HikerState, e: Entity, resting: boolean, seconds = 1): void {
  const scale = (overrides.needScale ?? 1) * seconds;
  h.food = Math.max(0, h.food - FOOD_DECAY * scale);
  h.water = Math.max(0, h.water - WATER_DECAY * scale);
  h.rest = resting ? Math.min(NEED_MAX, h.rest + REST_GAIN * scale) : Math.max(0, h.rest - REST_DECAY * scale);
  if (h.food < EAT_BELOW) {
    const value = eatFromChest();
    if (value > 0) {
      h.food = Math.min(NEED_MAX, h.food + value);
      e.dimension.playSound("random.eat", e.location);
    } else if (system.currentTick - lastNoFoodWarning >= NO_FOOD_WARN_TICKS) {
      lastNoFoodWarning = system.currentTick;
      tellAll("§eThe hikers are hungry, and there is no food in the camp chest!");
    }
  }
  if (h.water < DRINK_BELOW && (wellHasWater() || waterNearCamp() > 0)) {
    h.water = NEED_MAX;
    e.dimension.playSound("random.drink", e.location);
  }
}

function heal(e: Entity): void {
  const health = e.getComponent(EntityComponentTypes.Health) as EntityHealthComponent | undefined;
  if (health && health.currentValue < health.effectiveMax) health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + 1));
}

// ----- Jobs -----
function workParticles(at: Vector3): void {
  try {
    campDim()?.spawnParticle(SPARK_PARTICLE, { x: at.x + 0.5, y: at.y + 1, z: at.z + 0.5 });
  } catch {
    // no particle
  }
}

/** Every log connected to the tree on this spot (up to 12 up, 2 sideways). */
function treeLogs(dim: Dimension, base: Vector3): Block[] {
  const found: Block[] = [];
  const seen = new Set<string>();
  const queue: Vector3[] = [base];
  while (queue.length > 0 && found.length < 64) {
    const at = queue.shift()!;
    const k = `${at.x},${at.y},${at.z}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (Math.abs(at.x - base.x) > 2 || Math.abs(at.z - base.z) > 2 || at.y < base.y || at.y > base.y + 12) continue;
    const b = dim.getBlock(at);
    if (!b?.typeId.endsWith("_log")) continue;
    found.push(b);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1]])
      queue.push({ x: at.x + dx, y: at.y + dy, z: at.z + dz });
  }
  return found;
}

function growTree(dim: Dimension, base: Vector3): void {
  for (let y = 0; y < TREE_HEIGHT; y++) dim.getBlock({ x: base.x, y: base.y + y, z: base.z })?.setType("minecraft:oak_log");
  for (let dy = TREE_HEIGHT - 2; dy <= TREE_HEIGHT; dy++) {
    const r = dy === TREE_HEIGHT ? 1 : 2;
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        const b = dim.getBlock({ x: base.x + dx, y: base.y + dy, z: base.z + dz });
        if (b?.isAir) b.setType("minecraft:oak_leaves");
      }
  }
}

function lumberjack(): void {
  const dim = campDim();
  if (!dim || !camp.at) return;
  for (const spot of TREE_SPOTS) {
    const at = add(camp.at, spot);
    const block = dim.getBlock(at);
    if (!block) continue;
    if (block.typeId.endsWith("_log")) {
      const logs = treeLogs(dim, at);
      const counts = new Map<string, number>();
      for (const log of logs) {
        counts.set(log.typeId, (counts.get(log.typeId) ?? 0) + 1);
        log.setType("minecraft:air");
      }
      for (const [id, n] of counts) toChest(id, n);
      dim.getBlock(at)?.setType("minecraft:oak_sapling");
      dim.playSound("dig.wood", at);
      workParticles(at);
      return; // one tree a round
    }
    if (block.typeId.endsWith("_sapling")) {
      if (Math.random() < TREE_GROW_CHANCE) {
        growTree(dim, at);
        workParticles(at);
        return;
      }
    } else if (block.isAir) {
      const below = block.below()?.typeId ?? "";
      if (/dirt|grass_block|podzol/.test(below)) block.setType("minecraft:oak_sapling");
    }
  }
}

function gardener(): void {
  const dim = campDim();
  if (!dim || !camp.at) return;
  const garden = add(camp.at, GARDEN_CENTER);
  let i = 0;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      if (dx === 0 && dz === 0) continue;
      const soil = dim.getBlock({ x: garden.x + dx, y: garden.y, z: garden.z + dz });
      const crop = soil?.above();
      const kind = CROPS[i++ % CROPS.length];
      if (!soil || !crop) continue;
      if (soil.typeId === "minecraft:dirt" || soil.typeId === "minecraft:grass_block") soil.setType("minecraft:farmland");
      if (soil.typeId !== "minecraft:farmland") continue;
      if (crop.isAir) {
        crop.setPermutation(BlockPermutation.resolve(kind, { growth: 0 } as never));
        continue;
      }
      const growth = crop.permutation.getState("growth" as never) as number | undefined;
      if (growth === undefined) continue;
      if (growth >= 7) {
        for (const [id, n] of HARVEST[crop.typeId] ?? []) toChest(id, n);
        crop.setPermutation(crop.permutation.withState("growth" as never, 0 as never));
        dim.playSound("dig.grass", crop.location);
        workParticles(crop.location);
      } else crop.setPermutation(crop.permutation.withState("growth" as never, Math.min(7, growth + 1) as never)); // tending
    }
}

function hunterFishing(): void {
  if (camp.phase !== "day" || waterNearCamp() < FISH_MIN_WATER) return;
  if (Math.random() < FISH_CHANCE) toChest(FISH_CATCH[Math.floor(Math.random() * FISH_CATCH.length)], 1);
}

function doJob(job: Job): void {
  if (job === "lumberjack") lumberjack();
  else if (job === "gardener") gardener();
  else if (job === "hunter") hunterFishing();
  // The Guard's work is fighting (its entity behaviours).
}

/** A hunter's kill: the cooked meat goes to the chest (and the raw drops are taken away). */
export function onAnimalKilled(killer: Entity | undefined, dead: Entity): void {
  if (killer?.typeId !== hikerType("hunter")) return;
  const food = HUNT_FOOD[dead.typeId];
  if (!food) return;
  const at = dead.location;
  const dim = dead.dimension;
  toChest(food, 1);
  const h = hikerState("hunter");
  if (h) {
    h.done++;
    mirrorHiker(h);
  }
  system.runTimeout(() => {
    try {
      for (const item of dim.getEntities({ type: "minecraft:item", location: at, maxDistance: 2.5 })) item.remove();
    } catch {
      // unloaded
    }
  }, 2);
}

/** A hiker died: rescued ones come back at dawn; lost or following ones are lost again at dawn. */
export function onHikerDied(e: Entity): void {
  const job = jobOf(e.typeId);
  const h = job && hikerState(job);
  if (!h || h.entityId !== e.id) return;
  fogPuff(e.dimension, e.location);
  if (h.status !== "rescued") {
    // Not at camp yet: lost again somewhere else in the woods.
    h.status = "lost";
    h.entityId = undefined;
    tellAll(`§cThe ${JOB_NAMES[h.job]} got lost again in the fog.`);
    mirrorHiker(h);
    saveCamp();
    return;
  }
  h.dead = true;
  tellAll(`§cThe ${JOB_NAMES[h.job]} was hurt and ran off into the fog.§r They'll be back at the fire in the morning.`);
  mirrorHiker(h);
  saveCamp();
}

/** Dawn: dead hikers come back on their bed with full health and half their needs. */
export function hikersAtDawn(): void {
  const dim = campDim();
  if (!dim) return;
  for (const h of camp.hikers) {
    if (!h.dead) continue;
    const bed = bedSpot(h.job);
    if (!bed) continue;
    try {
      const e = dim.spawnEntity(hikerType(h.job), bed, { spawnEvent: "ember:settle", initialPersistence: true });
      h.entityId = e.id;
      h.dead = false;
      h.food = h.water = h.rest = RESPAWN_NEEDS;
      h.mode = "work";
      fogPuff(dim, bed);
      tellAll(`§aThe ${JOB_NAMES[h.job]} is back at camp.`);
      mirrorHiker(h);
    } catch {
      // camp not loaded: try next dawn
    }
  }
  saveCamp();
}

let seconds = 0;

/** Every second. */
export function hikerSecond(): void {
  if (!camp.started || camp.hikers.length === 0) return;
  seconds++;
  const fire = campFire();
  let changed = false;
  camp.hikers.forEach((h, index) => {
    if (h.dead) return;
    const e = entityOf(h);
    if (!e) {
      if (!h.entityId && h.status === "lost" && seconds % 10 === 0) changed = placeLost(h, index) || changed;
      return;
    }
    if (h.status === "lost") {
      // Lost hikers wait where they were hidden: one that drifted away with nobody near (pushed, knocked,
      // or its "lost" group didn't take, seen once on CI) is put back and told to wait again.
      if (
        h.lostAt &&
        Math.hypot(e.location.x - (h.lostAt.x + 0.5), e.location.z - (h.lostAt.z + 0.5)) > 1 &&
        e.dimension.getPlayers({ location: e.location, maxDistance: 8 }).length === 0
      )
        try {
          e.teleport({ x: h.lostAt.x + 0.5, y: h.lostAt.y, z: h.lostAt.z + 0.5 });
          e.triggerEvent("ember:lost");
        } catch {
          // unloaded
        }
      if (seconds % HIKER_MARKER_EVERY_SECONDS === 0) {
        try {
          e.dimension.spawnParticle(SPARK_PARTICLE, { x: e.location.x, y: e.location.y + 2.3, z: e.location.z });
        } catch {
          // no particle
        }
        if (seconds % (HIKER_MARKER_EVERY_SECONDS * 2) === 0 && e.dimension.getPlayers({ location: e.location, maxDistance: HIKER_CALL_DISTANCE }).length > 0)
          e.dimension.playSound(HIKER_CALL_SOUND, e.location);
      }
      return;
    }
    if (h.status === "following") {
      if (fire && campDistance(e.location) <= radiusOf(fire)) {
        settle(h, e);
        changed = true;
      }
      mirrorHiker(h);
      return;
    }
    // Rescued.
    const sleeping = bedtime(h);
    needsTick(h, e, sleeping);
    const s = speed(h);
    setMode(h, e, sleeping ? "rest" : s <= 0 ? "idle" : "work");
    if (h.mode === "work") {
      if (s < 1 && (h.job === "guard" || h.job === "hunter")) e.addEffect("slowness", 30, { amplifier: 1, showParticles: false });
      h.work += s;
      if (h.work >= (overrides.jobSeconds ?? JOB_SECONDS[h.job])) {
        h.work = 0;
        h.done++;
        doJob(h.job);
      }
      // Wandered off (chasing something): back to its bed.
      if (campDistance(e.location) > HIKER_LEASH_DISTANCE) {
        const bed = bedSpot(h.job);
        if (bed) e.teleport(bed);
      }
    } else if (h.mode === "rest") {
      // Stay in bed.
      const bed = bedSpot(h.job);
      if (bed && Math.hypot(e.location.x - bed.x, e.location.z - bed.z) > 1.5) e.teleport(bed);
    }
    if (h.food >= EAT_BELOW && seconds % HEAL_EVERY_SECONDS === 0) heal(e);
    mirrorHiker(h);
  });
  if (changed || seconds % 5 === 0) saveCamp();
}

/** Test hook: put a hiker at a spot, rescued (or lost/following), with fresh needs. */
export function testPlaceHiker(job: Job, status: HikerState["status"], at: Vector3): void {
  const dim = campDim();
  if (!dim) return;
  let h = hikerState(job);
  if (!h) {
    h = { job, status, dead: false, food: NEED_MAX, water: NEED_MAX, rest: NEED_MAX, work: 0, done: 0, mode: "work" };
    camp.hikers.push(h);
  }
  entityOf(h)?.remove();
  const e = dim.spawnEntity(hikerType(job), at, { spawnEvent: status === "rescued" ? "ember:settle" : "ember:lost", initialPersistence: true });
  Object.assign(h, { entityId: e.id, status: status === "following" ? "lost" : status, dead: false, food: NEED_MAX, water: NEED_MAX, rest: NEED_MAX, work: 0, done: 0, mode: "work" });
  mirrorHiker(h);
  saveCamp();
}
export function testSetNeeds(job: Job, food: number, water: number, rest: number): void {
  const h = hikerState(job);
  if (!h) return;
  Object.assign(h, { food, water, rest });
  mirrorHiker(h);
}
