// Souls RNG: every element weapon gives the same powers as its power item. One data-driven set of checks, run for
// each weapon in WEAPONS; each test compares the weapon with the power item (the control) and, where it helps, an
// empty hand. Test names: souls-rng:weapon_<check>_<element>, so a failure names the weapon.
import { Entity, EntityComponentTypes, EquipmentSlot, GameMode, ItemStack, Player, Vector3, world } from "@minecraft/server";
import { LookDuration, SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { CONTENT } from "./generated.js";
import { expect, gametest, note, standY } from "./harness.js";

interface Weapon {
  element: string;
  weapon: string;
  power: string;
  /** What holding the element does to the holder (Element.holderEffect / holderTick), checked by weapon_holder_*. */
  holder?: { gives?: string; cures?: string };
  /** The stream blinks the mob away at random (void), sometimes out of the stream: only that the weapon's stream hurts
   *  is checked, not how much or how far it moved the mob. */
  randomStream?: boolean;
  /** Sneak + use with the weapon is its own special (Element.weaponSpecial; no weapon has one now), not the power
   *  item's: weapon_special only checks that it does something. */
  ownSpecial?: string;
  /** Use with the weapon is its own attack (Element.weaponUse: the Soul Staff's soul blast, the thrown Tide Trident), not the stream:
   *  weapon_stream only checks that it hurts. */
  ownUse?: string;
}

// Element.weapon of every element (Souls-RNG/src/elements/*.ts). weapons_table_complete fails when the pack has a
// weapon (an item with the elem:power component that isn't elem:<element>_power) missing here.
const WEAPONS: Weapon[] = [
  { element: "fire", weapon: "elem:fire_sword", power: "elem:fire_power", holder: { gives: "fire_resistance" } },
  { element: "ice", weapon: "elem:ice_spear", power: "elem:ice_power" },
  { element: "wind", weapon: "elem:wind_glaive", power: "elem:wind_power", holder: { gives: "jump_boost" } },
  { element: "poison", weapon: "elem:poison_dagger", power: "elem:poison_power", holder: { cures: "poison" } },
  { element: "lightning", weapon: "elem:lightning_hammer", power: "elem:lightning_power", holder: { gives: "speed" } },
  { element: "water", weapon: "elem:water_trident", power: "elem:water_power", holder: { gives: "water_breathing" }, ownUse: "thrown trident" },
  { element: "earth", weapon: "elem:earth_axe", power: "elem:earth_power" },
  { element: "nature", weapon: "elem:nature_sword", power: "elem:nature_power", holder: { gives: "regeneration" } },
  { element: "light", weapon: "elem:light_lance", power: "elem:light_power", holder: { gives: "night_vision" } },
  { element: "shadow", weapon: "elem:shadow_scythe", power: "elem:shadow_power", holder: { gives: "night_vision" } },
  { element: "lava", weapon: "elem:lava_greatsword", power: "elem:lava_power", holder: { gives: "fire_resistance" } },
  { element: "crystal", weapon: "elem:crystal_blade", power: "elem:crystal_power" },
  { element: "void", weapon: "elem:void_katana", power: "elem:void_power", randomStream: true },
  { element: "soul", weapon: "elem:soul_staff", power: "elem:soul_power", ownUse: "soul blast" },
];

const CLS = "souls-rng";
const ARMOUR: [EquipmentSlot, string][] = [
  [EquipmentSlot.Head, "cape"],
  [EquipmentSlot.Chest, "chestplate"],
  [EquipmentSlot.Legs, "pants"],
  [EquipmentSlot.Feet, "boots"],
];

// ===== Who did what: damage and projectiles per player, from world events =====
/** Damage each player dealt (damageSource.damagingEntity), per target id. */
const dealt = new Map<string, Map<string, number>>();
/** Projectiles each player owns, by type. */
const shotsBy = new Map<string, string[]>();

world.afterEvents.entityHurt.subscribe(({ damage, damageSource, hurtEntity }) => {
  const by = damageSource.damagingEntity;
  if (!(by instanceof Player)) return;
  let to = dealt.get(by.id);
  if (!to) dealt.set(by.id, (to = new Map()));
  try {
    to.set(hurtEntity.id, (to.get(hurtEntity.id) ?? 0) + damage);
  } catch {
    // Target gone.
  }
});

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  try {
    const owner = entity.getComponent(EntityComponentTypes.Projectile)?.owner;
    if (!(owner instanceof Player)) return;
    const list = shotsBy.get(owner.id) ?? [];
    list.push(entity.typeId);
    shotsBy.set(owner.id, list);
  } catch {
    // Gone already.
  }
});

const damageTo = (player: Player, target: Entity) => dealt.get(player.id)?.get(target.id) ?? 0;

// ===== small helpers =====
const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const dist = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const r2 = (n: number) => Math.round(n * 100) / 100;

function healthOf(entity: Entity): number {
  if (!entity.isValid) return 0;
  return entity.getComponent(EntityComponentTypes.Health)?.currentValue ?? 0;
}

function setHealth(entity: Entity, value: number): void {
  entity.getComponent(EntityComponentTypes.Health)!.setCurrentValue(value);
}

/** The entity's effects as sorted ids without the namespace ("poison", "slowness"...); `skip` leaves some out. */
function effectIds(entity: Entity, skip: string[] = []): string[] {
  if (!entity.isValid) return [];
  return entity
    .getEffects()
    .map((e) => e.typeId.replace(/^minecraft:/, ""))
    .filter((id) => !skip.includes(id))
    .sort();
}

function effectLevel(entity: Entity, id: string): number {
  if (!entity.isValid) return 0;
  const found = entity.getEffect(id);
  return found ? found.amplifier + 1 : 0;
}

function fireTicks(entity: Entity): number {
  if (!entity.isValid) return 0;
  return entity.getComponent(EntityComponentTypes.OnFire)?.onFireTicksRemaining ?? 0;
}

const same = (a: string[], b: string[]) => a.join(",") === b.join(",");
const list = (a: string[]) => (a.length ? a.join("+") : "none");

/** A survival simulated player at (x, z) holding `item` (or nothing) in hotbar slot 0, selected. */
function holder(test: Test, item: string | undefined, x: number, z: number, name: string): SimulatedPlayer {
  const player = test.spawnSimulatedPlayer({ x, y: standY(test), z }, name, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  return player;
}

function wearSet(player: Player, element: string): void {
  const gear = player.getComponent(EntityComponentTypes.Equippable)!;
  for (const [slot, piece] of ARMOUR) gear.setEquipment(slot, new ItemStack(`elem:${element}_${piece}`));
}

/** One test per weapon for a check: souls-rng:weapon_<check>_<element>. Each check kind is its own batch. */
function perWeapon(check: string, fn: (test: Test, w: Weapon) => Promise<void>, maxTicks = 200, only?: (w: Weapon) => boolean): void {
  for (const w of WEAPONS) {
    if (only && !only(w)) continue;
    gametest(CLS, `weapon_${check}_${w.element}`, (test) => fn(test, w), { maxTicks, batch: `weapon_${check}` });
  }
}

// ===== 0. The table above lists every weapon in the pack =====
gametest(CLS, "weapons_table_complete", async (test) => {
  const items = CONTENT["Souls-RNG"]?.items ?? [];
  const found: string[] = [];
  for (const id of items) {
    const params = new ItemStack(id).getComponent("elem:power")?.customComponentParameters.params as { element?: string } | undefined;
    if (!params?.element || id === `elem:${params.element}_power`) continue;
    found.push(`${params.element}=${id}`);
  }
  found.sort();
  const listed = WEAPONS.map((w) => `${w.element}=${w.weapon}`).sort();
  note(test, `${CLS}:weapons_table_complete`, `${found.length} weapons in the pack: ${found.join(", ")}`);
  expect(found.length > 0, "found no weapons in the pack (items with elem:power that aren't a power item); the test can't tell anything");
  const missing = found.filter((f) => !listed.includes(f));
  const extra = listed.filter((l) => !found.includes(l));
  expect(missing.length === 0, `weapons in Souls-RNG/packs/BP/items missing from WEAPONS in gametest/src/souls-rng-weapons.ts: ${missing.join(", ")}`);
  expect(extra.length === 0, `WEAPONS lists weapons the pack doesn't have (or with another element): ${extra.join(", ")}`);
});

// ===== 1. Stream (hold use) =====
interface StreamResult {
  damage: number;
  moved: number;
  effects: string[];
  burning: boolean;
  healed: number;
}

/** Holds use for 30 ticks aimed at a turtle (30 health, no AI) 4 blocks away; what happened to the turtle. */
async function streamRun(test: Test, item: string, z: number, name: string): Promise<StreamResult> {
  const player = holder(test, item, 1, z, name);
  const mob = test.spawnWithoutBehaviors("minecraft:turtle", { x: 5, y: standY(test), z });
  await test.idle(10);
  player.lookAtEntity(mob, LookDuration.Continuous);
  await test.idle(2);
  setHealth(player, 10); // soul's stream drains health back
  const start = mob.location;
  expect(player.useItemInSlot(0), `${item}: using it didn't start`);
  await test.idle(30);
  player.stopUsingItem();
  await test.idle(3);
  return {
    damage: damageTo(player, mob),
    moved: mob.isValid ? flat(start, mob.location) : 0,
    effects: effectIds(mob),
    burning: fireTicks(mob) > 0,
    healed: healthOf(player) - 10,
  };
}

const streamText = (r: StreamResult) => `damage ${r2(r.damage)}, moved ${r2(r.moved)}, effects ${list(r.effects)}, burning ${r.burning}, holder healed ${r2(r.healed)}`;

perWeapon("stream", async (test, w) => {
  const [power, weapon] = await Promise.all([streamRun(test, w.power, 1, `stream_power_${w.element}`), streamRun(test, w.weapon, 11, `stream_weapon_${w.element}`)]);
  note(test, `${CLS}:weapon_stream_${w.element}`, `power item: ${streamText(power)}; weapon: ${streamText(weapon)}`);
  const did = (r: StreamResult) => r.damage > 0 || r.moved > 0.5 || r.effects.length > 0 || r.burning;
  expect(did(power), `the ${w.power} stream did nothing to the turtle; the test can't tell anything`);
  expect(did(weapon), `the ${w.weapon} stream did nothing to the turtle (power item: ${streamText(power)})`);
  if (w.ownUse) {
    expect(weapon.damage > 0, `the ${w.weapon} use (${w.ownUse}) didn't hurt the turtle: ${streamText(weapon)}`);
    return;
  }
  if (w.randomStream) expect(weapon.damage > 0, `the ${w.weapon} stream did no damage, the power item ${r2(power.damage)}`);
  else expect(Math.abs(weapon.damage - power.damage) <= Math.max(1, power.damage * 0.25), `the ${w.weapon} stream did ${r2(weapon.damage)} damage, the power item ${r2(power.damage)}`);
  expect(same(weapon.effects, power.effects), `the ${w.weapon} stream gave ${list(weapon.effects)}, the power item ${list(power.effects)}`);
  expect(weapon.burning === power.burning, `the ${w.weapon} stream: burning ${weapon.burning}, the power item ${power.burning}`);
  if (!w.randomStream && power.moved > 1) expect(weapon.moved > power.moved * 0.6, `the ${w.weapon} stream moved the turtle ${r2(weapon.moved)} blocks, the power item ${r2(power.moved)}`);
  if (power.healed >= 0.5) expect(weapon.healed >= power.healed - 0.5, `the ${w.weapon} stream healed its holder ${r2(weapon.healed)}, the power item ${r2(power.healed)}`);
});

// ===== 2. Special (sneak + use) =====
interface SpecialResult {
  damage: number;
  shots: string[];
  /** Biggest distance the player moved in one tick (a teleport: void). */
  playerJump: number;
  /** How high the turtle got above where it stood (pillars, eruptions and tornadoes throw it up). */
  mobRise: number;
  mobEffects: string[];
  playerEffects: string[];
}

/** Sneak + use aimed at a turtle 4 blocks away; damage the player dealt to it (anyone else's, e.g. the other row's
 *  soul wolves, doesn't count), projectiles the player owns, effects. */
async function specialRun(test: Test, item: string, z: number, name: string): Promise<SpecialResult> {
  const player = holder(test, item, 1, z, name);
  const mob = test.spawnWithoutBehaviors("minecraft:turtle", { x: 5, y: standY(test), z });
  await test.idle(10);
  player.lookAtEntity(mob, LookDuration.Continuous);
  player.isSneaking = true;
  await test.idle(2);
  expect(player.useItemInSlot(0), `${item}: using it didn't start`);
  let last = player.location;
  let playerJump = 0;
  let mobRise = 0;
  const startY = mob.location.y;
  const mobEffects = new Set<string>();
  for (let t = 0; t < 40; t++) {
    await test.idle(1);
    if (t === 3) player.stopUsingItem();
    playerJump = Math.max(playerJump, dist(last, player.location));
    last = player.location;
    if (mob.isValid) mobRise = Math.max(mobRise, mob.location.y - startY);
    for (const e of effectIds(mob)) mobEffects.add(e);
  }
  return { damage: damageTo(player, mob), shots: [...(shotsBy.get(player.id) ?? [])].sort(), playerJump, mobRise, mobEffects: [...mobEffects].sort(), playerEffects: effectIds(player) };
}

const specialText = (r: SpecialResult) =>
  `damage ${r2(r.damage)}, projectiles ${list(r.shots)}, player jump ${r2(r.playerJump)}, mob rose ${r2(r.mobRise)}, mob effects ${list(r.mobEffects)}, player effects ${list(r.playerEffects)}`;

perWeapon(
  "special",
  async (test, w) => {
    const [power, weapon] = await Promise.all([specialRun(test, w.power, 1, `special_power_${w.element}`), specialRun(test, w.weapon, 11, `special_weapon_${w.element}`)]);
    note(test, `${CLS}:weapon_special_${w.element}`, `power item: ${specialText(power)}; weapon: ${specialText(weapon)}`);
    const did = (r: SpecialResult) => r.damage > 0 || r.shots.length > 0 || r.playerJump > 2 || r.mobRise > 0.5;
    expect(did(power), `the ${w.power} special did nothing; the test can't tell anything`);
    expect(did(weapon), `the ${w.weapon} special did nothing (power item: ${specialText(power)})`);
    if (w.ownSpecial) {
      expect(weapon.damage > 0, `the ${w.weapon} special (${w.ownSpecial}) didn't hurt the turtle: ${specialText(weapon)}`);
      await test.idle(130);
      return;
    }
    expect(same(weapon.shots, power.shots), `the ${w.weapon} special shot ${list(weapon.shots)}, the power item ${list(power.shots)}`);
    // Some damage is a matter of luck (whether the wind tornado's wobbling core passes over the turtle: 0 or 1).
    expect(weapon.damage >= power.damage * 0.5 - 1, `the ${w.weapon} special did ${r2(weapon.damage)} damage, the power item ${r2(power.damage)}`);
    expect(power.playerJump > 2 === weapon.playerJump > 2, `the ${w.weapon} special moved its holder ${r2(weapon.playerJump)} in one tick, the power item ${r2(power.playerJump)}`);
    expect(same(weapon.mobEffects, power.mobEffects), `the ${w.weapon} special gave the turtle ${list(weapon.mobEffects)}, the power item ${list(power.mobEffects)}`);
    expect(same(weapon.playerEffects, power.playerEffects), `the ${w.weapon} special gave its holder ${list(weapon.playerEffects)}, the power item ${list(power.playerEffects)}`);
    // Black holes (5 s) and tornadoes (6 s) outlive the measurement: let them end before the next batch uses this spot.
    await test.idle(130);
  },
  320,
);

// ===== 3. Flying (hold jump in the air; rule "flying", on) =====
// A simulated player can't hold jump: jump() presses it for one tick (there is no hold-jump call, and isJumping is
// read-only), so it gets the first tick of thrust only (FLY_LIFT), not a whole flight. Still: that tick lifts it
// higher than a plain jump, it counts as flying (the safe-landing slow falling; Wind glides instead) and Shadow's
// invisibility shows.
interface FlyResult {
  rise: number;
  effects: string[];
}

/** One jump; how high the player got, and every effect it had in the 30 ticks after. */
async function flyRun(test: Test, item: string | undefined, z: number, name: string): Promise<FlyResult> {
  const player = holder(test, item, 6, z, name);
  await test.idle(15);
  const startY = player.location.y;
  let rise = 0;
  const effects = new Set<string>();
  player.jump();
  for (let t = 0; t < 30; t++) {
    await test.idle(1);
    rise = Math.max(rise, player.location.y - startY);
    for (const e of effectIds(player)) effects.add(e);
  }
  return { rise, effects: [...effects].sort() };
}

perWeapon("flying", async (test, w) => {
  const [power, none, weapon] = await Promise.all([
    flyRun(test, w.power, 1, `fly_power_${w.element}`),
    flyRun(test, undefined, 6, `fly_none_${w.element}`),
    flyRun(test, w.weapon, 11, `fly_weapon_${w.element}`),
  ]);
  const text = (r: FlyResult) => `rose ${r2(r.rise)}, effects ${list(r.effects)}`;
  note(test, `${CLS}:weapon_flying_${w.element}`, `one jump: power item ${text(power)}; empty hand ${text(none)}; weapon ${text(weapon)}`);
  // Measured 2026-12-21: a plain jump 1.25, with a power 1.84 (2.04 with Wind's jump boost).
  expect(power.rise > none.rise + 0.3, `a jump with the ${w.power} rose ${r2(power.rise)}, with an empty hand ${r2(none.rise)}; the test can't tell anything`);
  expect(Math.abs(weapon.rise - power.rise) < 0.1, `a jump with the ${w.weapon} rose ${r2(weapon.rise)}, with the power item ${r2(power.rise)} (empty hand ${r2(none.rise)}): it doesn't fly the same`);
  // Effects meanwhile (the safe-landing slow falling, Shadow's invisibility, holder effects): the same.
  expect(same(weapon.effects, power.effects), `flying with the ${w.weapon} gave ${list(weapon.effects)}, with the power item ${list(power.effects)}`);
});

// ===== 4. Holder effects (Element.holderEffect / holderTick) =====
/** Hurt to 10 health and poisoned, then holds `item` (or nothing) for 30 ticks; its effects. */
async function holdRun(test: Test, item: string | undefined, z: number, name: string): Promise<string[]> {
  const player = holder(test, item, 6, z, name);
  await test.idle(5);
  setHealth(player, 10);
  player.addEffect("poison", 400, { amplifier: 0 });
  await test.idle(30);
  return effectIds(player);
}

perWeapon("holder", async (test, w) => {
  const [power, none, weapon] = await Promise.all([
    holdRun(test, w.power, 1, `hold_power_${w.element}`),
    holdRun(test, undefined, 6, `hold_none_${w.element}`),
    holdRun(test, w.weapon, 11, `hold_weapon_${w.element}`),
  ]);
  note(test, `${CLS}:weapon_holder_${w.element}`, `effects (all hurt and poisoned first): power item ${list(power)}; empty hand ${list(none)}; weapon ${list(weapon)}`);
  if (w.holder?.gives) {
    const id = w.holder.gives;
    expect(power.includes(id) && !none.includes(id), `the ${w.power} doesn't give ${id} (or an empty hand does too); the test can't tell anything`);
    expect(weapon.includes(id), `holding the ${w.weapon} doesn't give ${id}`);
  }
  if (w.holder?.cures) {
    const id = w.holder.cures;
    expect(!power.includes(id) && none.includes(id), `the ${w.power} doesn't cure ${id} (or an empty hand does too); the test can't tell anything`);
    expect(!weapon.includes(id), `holding the ${w.weapon} doesn't cure ${id}`);
  }
  expect(same(weapon, power), `holding the ${w.weapon} gives ${list(weapon)}, the power item ${list(power)}`);
});

// ===== 5. Full set bonus: cape, chestplate, pants and boots of the element + its power in hand = Resistance =====
async function setRun(test: Test, item: string | undefined, element: string, z: number, name: string): Promise<number> {
  const player = holder(test, item, 6, z, name);
  wearSet(player, element);
  await test.idle(30);
  return effectLevel(player, "resistance");
}

perWeapon("fullset", async (test, w) => {
  const [power, none, weapon] = await Promise.all([
    setRun(test, w.power, w.element, 1, `set_power_${w.element}`),
    setRun(test, undefined, w.element, 6, `set_none_${w.element}`),
    setRun(test, w.weapon, w.element, 11, `set_weapon_${w.element}`),
  ]);
  note(test, `${CLS}:weapon_fullset_${w.element}`, `resistance level with the full ${w.element} set: power item ${power}, empty hand ${none}, weapon ${weapon}`);
  expect(none === 0, `the full set with an empty hand gives resistance ${none}; the test can't tell anything`);
  expect(power >= 1, `the full set with the ${w.power} gives no resistance; the test can't tell anything`);
  expect(weapon === power, `the full set with the ${w.weapon} gives resistance ${weapon}, with the power item ${power}`);
});

// ===== 6. /power <element> <player> (registered as /souls:power, typed without the namespace as the kids do) =====
perWeapon("suit", async (test, w) => {
  const name = `suit_${w.element}`;
  const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 6 }, name, GameMode.Survival);
  player.setItem(new ItemStack("minecraft:stick"), 0, false);
  player.setItem(new ItemStack("minecraft:apple"), 1, false);
  player.selectedSlotIndex = 4;
  await test.idle(5);
  const result = test.getDimension().runCommand(`power ${w.element} "${name}"`);
  await test.idle(5);
  const inv = player.getComponent(EntityComponentTypes.Inventory)!.container;
  const gear = player.getComponent(EntityComponentTypes.Equippable)!;
  const slot = (i: number) => inv.getItem(i)?.typeId ?? "empty";
  const worn = ARMOUR.map(([s]) => gear.getEquipment(s)?.typeId ?? "nothing");
  const where = (id: string) => {
    for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.typeId === id) return i;
    return -1;
  };
  const stick = where("minecraft:stick");
  const apple = where("minecraft:apple");
  note(
    test,
    `${CLS}:weapon_suit_${w.element}`,
    `command success ${result.successCount}; slot 0 ${slot(0)}, slot 1 ${slot(1)}, selected ${player.selectedSlotIndex}; wearing ${worn.join(", ")}; stick in slot ${stick}, apple in slot ${apple}`,
  );
  expect(slot(0) === w.power, `after /power ${w.element}, slot 0 holds ${slot(0)}, expected ${w.power}`);
  expect(slot(1) === w.weapon, `after /power ${w.element}, slot 1 holds ${slot(1)}, expected ${w.weapon}`);
  expect(player.selectedSlotIndex === 0, `after /power ${w.element}, slot ${player.selectedSlotIndex} is selected, expected 0 (the power)`);
  ARMOUR.forEach(([, piece], i) => expect(worn[i] === `elem:${w.element}_${piece}`, `after /power ${w.element}, wearing ${worn[i]} instead of elem:${w.element}_${piece}`));
  expect(stick > 1 && apple > 1, `what was in slots 0 and 1 didn't move to other slots (stick in ${stick}, apple in ${apple})`);
});

// ===== 7. Safety: with the rules (pvp off, sparepets on) the weapon's hit extras spare players and pets =====
// The control hits with the power item: the same element held (so the same holder effects, e.g. Nature's regeneration
// for its hurt holder) but no weapon hit. Only what comes after the hit's own damage is compared.
interface SafetyResult {
  /** Health lost after the hit's own damage (5 ticks on): extras like the bolt or the drain. */
  laterLoss: number;
  moved: number;
  biggestStep: number;
  effects: string[];
  fire: number;
  holderHealed: number;
  hitLoss: number;
}

async function safetyRun(test: Test, item: string, target: Entity, z: number, name: string): Promise<SafetyResult> {
  const attacker = holder(test, item, 3, z, name);
  await test.idle(10);
  attacker.lookAtEntity(target);
  const start = target.location;
  const before = healthOf(target);
  expect(attacker.attackEntity(target), `${item}: the attack on ${target.typeId} didn't happen`);
  setHealth(attacker, 10); // the hit's heal (thorn sword, soul staff) comes later
  let last = start;
  let biggestStep = 0;
  let atFive = before;
  for (let t = 0; t < 40; t++) {
    await test.idle(1);
    if (!target.isValid) break;
    biggestStep = Math.max(biggestStep, flat(last, target.location));
    last = target.location;
    if (t === 4) atFive = healthOf(target);
  }
  return {
    hitLoss: before - atFive,
    laterLoss: atFive - healthOf(target),
    moved: target.isValid ? flat(start, target.location) : 0,
    biggestStep,
    effects: effectIds(target),
    fire: fireTicks(target),
    holderHealed: healthOf(attacker) - 10,
  };
}

const safetyText = (r: SafetyResult) =>
  `hit ${r2(r.hitLoss)} then ${r2(r.laterLoss)} more, moved ${r2(r.moved)} (biggest step ${r2(r.biggestStep)}), effects ${list(r.effects)}, fire ${r.fire}, holder healed ${r2(r.holderHealed)}`;

perWeapon("safety", async (test, w) => {
  const y = standY(test);
  const owner = test.spawnSimulatedPlayer({ x: 12, y, z: 6 }, `owner_${w.element}`, GameMode.Survival);
  const victimW = test.spawnSimulatedPlayer({ x: 5, y, z: 0 }, `victim_w_${w.element}`, GameMode.Survival);
  const victimS = test.spawnSimulatedPlayer({ x: 5, y, z: 4 }, `victim_s_${w.element}`, GameMode.Survival);
  const wolfW = test.spawnWithoutBehaviors("minecraft:wolf", { x: 5, y, z: 8 });
  const wolfS = test.spawnWithoutBehaviors("minecraft:wolf", { x: 5, y, z: 12 });
  await test.idle(2);
  for (const wolf of [wolfW, wolfS]) wolf.getComponent(EntityComponentTypes.Tameable)?.tame(owner);
  await test.idle(2);
  expect(wolfW.hasComponent("minecraft:is_tamed") && wolfS.hasComponent("minecraft:is_tamed"), "the wolves didn't get tamed; the test can't tell anything");
  const [pw, ps, ww, ws] = await Promise.all([
    safetyRun(test, w.weapon, victimW, 0, `safe_pw_${w.element}`),
    safetyRun(test, w.power, victimS, 4, `safe_ps_${w.element}`),
    safetyRun(test, w.weapon, wolfW, 8, `safe_ww_${w.element}`),
    safetyRun(test, w.power, wolfS, 12, `safe_ws_${w.element}`),
  ]);
  note(
    test,
    `${CLS}:weapon_safety_${w.element}`,
    `player hit with the weapon: ${safetyText(pw)}; with the power item: ${safetyText(ps)}; tamed wolf with the weapon: ${safetyText(ww)}; with the power item: ${safetyText(ws)}`,
  );
  const check = (who: string, weapon: SafetyResult, power: SafetyResult) => {
    expect(
      power.hitLoss > 0 && weapon.hitLoss > 0,
      `the ${who} wasn't hurt by the hit (weapon ${r2(weapon.hitLoss)}, power item ${r2(power.hitLoss)}); the hit didn't land, the test can't tell anything`,
    );
    expect(weapon.laterLoss <= power.laterLoss + 0.5, `the ${who} hit with the ${w.weapon} lost ${r2(weapon.laterLoss)} more after the hit (power item: ${r2(power.laterLoss)})`);
    expect(same(weapon.effects, power.effects), `the ${who} hit with the ${w.weapon} has effects ${list(weapon.effects)} (power item: ${list(power.effects)})`);
    expect(weapon.fire <= power.fire, `the ${who} hit with the ${w.weapon} burns (${weapon.fire} ticks; power item: ${power.fire})`);
    expect(weapon.biggestStep < 1, `the ${who} hit with the ${w.weapon} jumped ${r2(weapon.biggestStep)} blocks in one tick (teleported)`);
    expect(weapon.moved <= power.moved + 0.3, `the ${who} hit with the ${w.weapon} moved ${r2(weapon.moved)} blocks, with the power item ${r2(power.moved)}`);
    expect(weapon.holderHealed <= power.holderHealed + 0.5, `hitting the ${who} healed the ${w.weapon} holder ${r2(weapon.holderHealed)} (power item: ${r2(power.holderHealed)})`);
  };
  check("player", pw, ps);
  check("tamed wolf", ww, ws);
});

// ===== 8. Never breaks: 20 hits, no durability lost =====
/** A simulated player's attacks land about every 12 ticks (one every 3 ticks: only every 4th landed). */
const HIT_EVERY_TICKS = 12;

async function wearRun(test: Test, item: string, z: number, name: string): Promise<{ id: string; damage: number; hits: number }> {
  const player = holder(test, item, 2, z, name);
  // A turtle (30 health) healed before every hit, so it outlives all 20 (the Rift Katana warps it, the Wind Glaive
  // blows it away: attackEntity reaches any distance).
  const mob = test.spawnWithoutBehaviors("minecraft:turtle", { x: 4, y: standY(test), z });
  await test.idle(10);
  let hits = 0;
  for (let i = 0; i < 20 && mob.isValid; i++) {
    mob.getComponent(EntityComponentTypes.Health)?.resetToMaxValue();
    player.lookAtEntity(mob);
    if (player.attackEntity(mob)) hits++;
    await test.idle(HIT_EVERY_TICKS);
  }
  const held = player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0);
  return { id: held?.typeId ?? "nothing", damage: held?.getComponent("minecraft:durability")?.damage ?? 0, hits };
}

perWeapon(
  "durability",
  async (test, w) => {
    const [sword, weapon] = await Promise.all([wearRun(test, "minecraft:iron_sword", 2, `wear_sword_${w.element}`), wearRun(test, w.weapon, 10, `wear_weapon_${w.element}`)]);
    note(
      test,
      `${CLS}:weapon_durability_${w.element}`,
      `after 20 hits: iron sword ${sword.hits} hits, durability damage ${sword.damage}; ${w.weapon} ${weapon.hits} hits, held ${weapon.id}, durability damage ${weapon.damage}`,
    );
    expect(sword.damage > 0, `an iron sword lost no durability in ${sword.hits} hits; the test can't tell anything`);
    expect(weapon.hits >= 18, `only ${weapon.hits} of 20 hits with the ${w.weapon} landed`);
    expect(weapon.id === w.weapon, `after 20 hits the player holds ${weapon.id}, not the ${w.weapon}`);
    expect(weapon.damage === 0, `the ${w.weapon} lost ${weapon.damage} durability in 20 hits`);
  },
  400,
);
