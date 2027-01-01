// Souls RNG behaviour with simulated players.
import { Entity, EntityComponentTypes, EntityDamageCause, EquipmentSlot, GameMode, ItemStack, system, Vector3, world } from "@minecraft/server";
import { LookDuration, SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note, standY } from "./harness.js";

const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
/** One Wind gust must move a fox at least this far (set between what push 1.2 and push 1.5 do; see wind_gust_blows_back). */
const GUST_MIN_MOVE = 2.45; // measured 2026-12-22: push 1.2 -> 2.19, push 1.5 -> 2.73

/** A player holding `item` hits a fox (no AI, so it doesn't walk) once; how far the hit moves the fox (flat) and how high it goes. */
async function hitMotion(test: Test, item: string, row: number): Promise<{ flat: number; peak: number }> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 3, y, z: row }, `hit_${row}`, GameMode.Survival);
  player.setItem(new ItemStack(item), 0, true);
  const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 5, y, z: row });
  await test.idle(10);
  player.lookAtEntity(fox);
  const start = fox.location;
  expect(player.attackEntity(fox), `${item}: the attack didn't happen`);
  let peak = 0;
  for (let i = 0; i < 30; i++) {
    await test.idle(1);
    peak = Math.max(peak, fox.location.y - start.y);
  }
  return { flat: flat(start, fox.location), peak };
}

gametest(
  "souls-rng",
  "wind_glaive_launches_mobs_up",
  async (test) => {
    const sword = await hitMotion(test, "minecraft:iron_sword", 2);
    const glaive = await hitMotion(test, "elem:wind_glaive", 8);
    note(test, "souls-rng:wind_glaive_launches_mobs_up", `iron sword up ${sword.peak.toFixed(2)} / away ${sword.flat.toFixed(2)}; Wind Glaive up ${glaive.peak.toFixed(2)} / away ${glaive.flat.toFixed(2)} blocks`);
    // Since 2026-12-22 the glaive launches mobs up (it used to blow them away). Without the updraft both rise under 1 block.
    expect(glaive.peak >= 3, `the Wind Glaive lifted the fox ${glaive.peak.toFixed(2)} blocks, a plain sword ${sword.peak.toFixed(2)}; expected at least 3`);
  },
  { maxTicks: 200 },
);

/** A survival player holding `item` (or nothing) drops from 12 blocks up; health lost on landing. */
async function fallDamage(test: Test, item: string | undefined, column: number): Promise<number> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: column, y, z: 6 }, `fall_${column}`, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  await test.idle(15);
  const health = player.getComponent(EntityComponentTypes.Health)!;
  const before = health.currentValue;
  player.teleport(test.worldLocation({ x: column + 0.5, y: y + 12, z: 6.5 }));
  await test.idle(60);
  return before - health.currentValue;
}

gametest(
  "souls-rng",
  "wind_power_no_fall_damage",
  async (test) => {
    const [none, wind] = await Promise.all([fallDamage(test, undefined, 2), fallDamage(test, "elem:wind_power", 9)]);
    note(test, "souls-rng:wind_power_no_fall_damage", `empty hand lost ${none}, Wind power lost ${wind}`);
    expect(none > 0, `the control player took no fall damage (${none}); the test can't tell anything`);
    expect(wind === 0, `holding Wind still took ${wind} fall damage`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "wind_glaive_launches_in_every_row",
  async (test) => {
    // The updraft must add to the hit's own knockback wherever the mob stands. Before the fix (2026-12-21) the glaive's push
    // replaced it in some rows (the order the game handles the hit and our script in): see WEAPON_HIT_DELAY_TICKS.
    const glaiveRows = [2, 4, 6, 8, 10];
    const [swordA, swordB, ...glaives] = await Promise.all([
      hitMotion(test, "minecraft:iron_sword", 0),
      hitMotion(test, "minecraft:iron_sword", 12),
      ...glaiveRows.map((row) => hitMotion(test, "elem:wind_glaive", row)),
    ]);
    const sword = Math.max(swordA.peak, swordB.peak);
    note(test, "souls-rng:wind_glaive_launches_in_every_row", `iron sword up ${swordA.peak.toFixed(2)} / ${swordB.peak.toFixed(2)}; Wind Glaive up per row ${glaives.map((g) => g.peak.toFixed(2)).join(", ")}`);
    glaives.forEach((glaive, i) =>
      expect(glaive.peak > sword + 2, `row ${glaiveRows[i]}: the Wind Glaive lifted ${glaive.peak.toFixed(2)} blocks, a plain sword ${sword.toFixed(2)}; expected at least 2 more`),
    );
  },
  { maxTicks: 200 },
);

// Wind's gust (2026-12-22: push 1.5, was 1.2): one gust hit on a fox 4 blocks away, how far it moves.
gametest(
  "souls-rng",
  "wind_gust_blows_back",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "gust_blower", GameMode.Survival);
    player.setItem(new ItemStack("elem:wind_power"), 0, true);
    const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 5, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(fox);
    await test.idle(2);
    const start = fox.location;
    expect(player.useItemInSlot(0), "using Wind Power didn't start");
    // Let go as soon as the first gust lands, then let the fox settle.
    for (let t = 0; t < 30 && flat(start, fox.location) < 0.05; t++) await test.idle(1);
    player.stopUsingItem();
    await test.idle(25);
    const moved = flat(start, fox.location);
    note(test, "souls-rng:wind_gust_blows_back", `one gust moved the fox ${moved.toFixed(2)} blocks`);
    expect(moved >= GUST_MIN_MOVE, `one gust moved the fox ${moved.toFixed(2)} blocks; expected at least ${GUST_MIN_MOVE}`);
  },
  { maxTicks: 200 },
);

// The tornado's core hurts 2 a hit (2026-12-22, was 1). An untamed parrot takes no fall damage (parrots are farm animals, spared since 2026-12-23), so every health drop is the tornado.
gametest(
  "souls-rng",
  "wind_tornado_hits_for_two",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "tornado_thrower", GameMode.Survival);
    player.setItem(new ItemStack("elem:wind_power"), 0, true);
    // Several parrots round the landing spot: the funnel wobbles, and one alone is sometimes flung out before a core hit.
    const parrots = [{ x: 6, z: 6 }, { x: 7, z: 6 }, { x: 6, z: 7 }, { x: 6, z: 5 }].map((c) => test.spawnWithoutBehaviors("minecraft:parrot", { x: c.x, y, z: c.z }));
    const healths = parrots.map((c) => c.getComponent(EntityComponentTypes.Health)!);
    await test.idle(10);
    player.lookAtLocation({ x: 6.5, y: y, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Wind Power didn't start");
    const steps: number[] = [];
    const last = healths.map((h) => h.currentValue);
    for (let t = 0; t < 120; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      parrots.forEach((c, i) => {
        if (last[i] <= 0) return;
        const now = c.isValid ? healths[i].currentValue : 0;
        if (now < last[i] - 0.01) steps.push(last[i] - now);
        last[i] = now;
      });
    }
    note(test, "souls-rng:wind_tornado_hits_for_two", `tornado hits on the parrots: ${steps.map((d) => d.toFixed(1)).join(", ") || "none"}`);
    expect(steps.length > 0, "the tornado never hurt any of the parrots");
    expect(steps.every((d) => d >= 1.9), `a tornado hit did less than 2: ${steps.map((d) => d.toFixed(1)).join(", ")}`);
  },
  { maxTicks: 300 },
);

// ===== Element weapons: what one melee hit does to a mob =====

interface WeaponHit {
  player: SimulatedPlayer;
  mob: Entity;
  /** Where the mob stood just before the hit. */
  start: Vector3;
  /** The mob's health just before the hit. */
  health: number;
}

/** A survival player holding `item` (or nothing) hits a `mob` (no AI, so it stays put) once, 2 blocks away along x in row z = `row`. */
async function hitMob(test: Test, item: string | undefined, mob: string, row: number): Promise<WeaponHit> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 3, y, z: row }, `hit_${row}`, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  const target = test.spawnWithoutBehaviors(mob, { x: 5, y, z: row });
  await test.idle(10);
  player.lookAtEntity(target);
  const start = target.location;
  const health = healthOf(target);
  expect(player.attackEntity(target), `${item ?? "empty hand"}: the attack on ${mob} didn't happen`);
  return { player, mob: target, start, health };
}

/** Current health (0 once the entity is gone). */
function healthOf(entity: Entity): number {
  if (!entity.isValid) return 0;
  return entity.getComponent(EntityComponentTypes.Health)?.currentValue ?? 0;
}

/** The effect's level (1 = level I), or 0 without it. */
function effectLevel(entity: Entity, id: string): number {
  if (!entity.isValid) return 0;
  const found = entity.getEffect(id);
  return found ? found.amplifier + 1 : 0;
}

gametest(
  "souls-rng",
  "venom_dagger_poisons",
  async (test) => {
    const [sword, dagger] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:poison_dagger", "minecraft:fox", 8)]);
    await test.idle(5);
    const swordPoison = effectLevel(sword.mob, "poison");
    const daggerPoison = effectLevel(dagger.mob, "poison");
    const left = dagger.mob.isValid ? dagger.mob.getEffect("poison")?.duration ?? 0 : 0;
    note(test, "souls-rng:venom_dagger_poisons", `iron sword: poison level ${swordPoison}; Venom Dagger: poison level ${daggerPoison}, ${left} ticks left`);
    expect(swordPoison === 0, `a fox hit with an iron sword is poisoned (level ${swordPoison}); the test can't tell anything`);
    expect(daggerPoison >= 1, "a fox hit with the Venom Dagger isn't poisoned");
  },
  { maxTicks: 200 },
);

// The Venom Dagger also withers (2026-12-22): Wither hurts undead, which Poison can't. A husk (undead that doesn't burn in
// daylight: a burning zombie's 1-a-second fire hides the Wither, both are 1 damage within the hurt cooldown) hit once with it
// loses more over the next 3 seconds than one hit with an iron sword.
gametest(
  "souls-rng",
  "venom_dagger_withers_undead",
  async (test) => {
    const [sword, dagger] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:husk", 2), hitMob(test, "elem:poison_dagger", "minecraft:husk", 8)]);
    await test.idle(5);
    const withered = effectLevel(dagger.mob, "wither");
    const swordWither = effectLevel(sword.mob, "wither");
    // Health lost after the hit only (both may burn in daylight the same way).
    const now = (h: WeaponHit) => (h.mob.isValid ? healthOf(h.mob) : 0);
    const [swordStart, daggerStart] = [now(sword), now(dagger)];
    await test.idle(60);
    const swordLost = swordStart - now(sword);
    const daggerLost = daggerStart - now(dagger);
    note(test, "souls-rng:venom_dagger_withers_undead", `iron sword: wither ${swordWither}, husk lost ${swordLost.toFixed(1)} after the hit; Venom Dagger: wither level ${withered}, husk lost ${daggerLost.toFixed(1)} after the hit`);
    expect(withered >= 2, `a husk hit with the Venom Dagger has wither level ${withered}; expected Wither II`);
    expect(daggerLost >= swordLost + 1.5, `after the hit the Venom Dagger husk lost ${daggerLost.toFixed(1)}, the iron sword one ${swordLost.toFixed(1)}; expected at least 1.5 more from Wither`);
  },
  { maxTicks: 300 },
);

gametest(
  "souls-rng",
  "thunder_hammer_stuns_and_strikes",
  async (test) => {
    // Turtles: 30 health, plenty for the hammer plus its bolt.
    const [sword, hammer] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:turtle", 2), hitMob(test, "elem:lightning_hammer", "minecraft:turtle", 8)]);
    await test.idle(5);
    const swordSlow = effectLevel(sword.mob, "slowness");
    const hammerSlow = effectLevel(hammer.mob, "slowness");
    const swordHit = sword.health - healthOf(sword.mob);
    const hammerHit = hammer.health - healthOf(hammer.mob);
    // The bolt comes 10 ticks after the hit (THUNDER_HAMMER_BOLT_DELAY_TICKS); wait well past it.
    await test.idle(25);
    const swordLost = sword.health - healthOf(sword.mob);
    const hammerLost = hammer.health - healthOf(hammer.mob);
    const swordPush = flat(sword.start, sword.mob.location);
    const hammerPush = flat(hammer.start, hammer.mob.location);
    note(
      test,
      "souls-rng:thunder_hammer_stuns_and_strikes",
      `iron sword: slowness ${swordSlow}, lost ${swordHit} then ${swordLost}, pushed ${swordPush.toFixed(2)}; Thunder Hammer: slowness ${hammerSlow}, lost ${hammerHit} then ${hammerLost}, pushed ${hammerPush.toFixed(2)}`,
    );
    expect(swordSlow === 0, `a turtle hit with an iron sword is slowed (level ${swordSlow}); the test can't tell anything`);
    expect(hammerSlow >= 1, "a turtle hit with the Thunder Hammer isn't stunned (no slowness)");
    // Measured 2026-12-21: sword 7 (all at the hit); hammer 8 at the hit, then the bolt 8 more (LIGHTNING_STRIKE_DAMAGE).
    // The smack's push adds to the hit's knockback (never less than a plain sword).
    expect(hammerPush >= swordPush, `the Thunder Hammer pushed ${hammerPush.toFixed(2)} blocks, an iron sword ${swordPush.toFixed(2)}; expected at least as far`);
    expect(hammerLost >= swordLost + 6, `the Thunder Hammer took ${hammerLost} health, an iron sword ${swordLost}; expected the bolt to add at least 6`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "tide_trident_soaks_and_pushes",
  async (test) => {
    const [sword, trident] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:water_trident", "minecraft:fox", 8)]);
    await test.idle(5);
    const swordSlow = effectLevel(sword.mob, "slowness");
    const tridentSlow = effectLevel(trident.mob, "slowness");
    await test.idle(15);
    const swordPush = flat(sword.start, sword.mob.location);
    const tridentPush = flat(trident.start, trident.mob.location);
    note(test, "souls-rng:tide_trident_soaks_and_pushes", `iron sword: slowness ${swordSlow}, pushed ${swordPush.toFixed(2)} blocks; Tide Trident: slowness ${tridentSlow}, pushed ${tridentPush.toFixed(2)} blocks`);
    expect(swordSlow === 0, `a fox hit with an iron sword is slowed (level ${swordSlow}); the test can't tell anything`);
    expect(tridentSlow === 2, `a fox hit with the Tide Trident has slowness level ${tridentSlow}, expected 2 (WATER_TRIDENT_SOAK_LEVEL)`);
    // Without the push the two are equal; before weapon hits waited a tick, the push could even make it less (1.77 vs 2.07).
    expect(tridentPush > swordPush + 0.5, `the Tide Trident pushed ${tridentPush.toFixed(2)} blocks, an iron sword ${swordPush.toFixed(2)}; expected at least 0.5 more`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "tide_trident_water_breathing",
  async (test) => {
    const holder = test.spawnSimulatedPlayer({ x: 3, y: standY(test), z: 3 }, "trident_holder", GameMode.Survival);
    const control = test.spawnSimulatedPlayer({ x: 9, y: standY(test), z: 3 }, "sword_holder", GameMode.Survival);
    holder.setItem(new ItemStack("elem:water_trident"), 0, true);
    control.setItem(new ItemStack("minecraft:iron_sword"), 0, true);
    await test.idle(30);
    const held = holder.getEffect("water_breathing")?.duration ?? 0;
    const controlHas = effectLevel(control, "water_breathing");
    // Put it down (an empty hotbar slot): the effect should go at the next half-second check.
    holder.selectedSlotIndex = 1;
    await test.idle(20);
    const after = holder.getEffect("water_breathing")?.duration ?? 0;
    note(test, "souls-rng:tide_trident_water_breathing", `holding the Tide Trident: ${held} ticks of water breathing left; 1 s after putting it down: ${after}; iron sword: level ${controlHas}`);
    expect(controlHas === 0, "a player holding an iron sword has water breathing; the test can't tell anything");
    // HOLDER_EFFECT_SECONDS = 12, topped up every half second: always more than 10 s (no blinking timer).
    expect(held > 200, `holding the Tide Trident gives ${held} ticks of water breathing, expected more than 200 (10 s)`);
    expect(after === 0, `water breathing is still there (${after} ticks) after putting the Tide Trident down`);
  },
  { maxTicks: 200 },
);

/** Watches mobs for `ticks` ticks; how high each rose above its start at the peak. */
async function peakRise(test: Test, hits: WeaponHit[], ticks: number): Promise<number[]> {
  const peaks = hits.map(() => 0);
  for (let t = 0; t < ticks; t++) {
    await test.idle(1);
    hits.forEach((hit, i) => {
      if (hit.mob.isValid) peaks[i] = Math.max(peaks[i], hit.mob.location.y - hit.start.y);
    });
  }
  return peaks;
}

gametest(
  "souls-rng",
  "boulder_axe_knocks_up_and_slows",
  async (test) => {
    const [sword, axe] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:earth_axe", "minecraft:fox", 8)]);
    const [swordRise, axeRise] = await peakRise(test, [sword, axe], 5);
    const swordSlow = effectLevel(sword.mob, "slowness");
    const axeSlow = effectLevel(axe.mob, "slowness");
    const [swordRest, axeRest] = await peakRise(test, [sword, axe], 15);
    const swordPeak = Math.max(swordRise, swordRest);
    const axePeak = Math.max(axeRise, axeRest);
    const swordPush = flat(sword.start, sword.mob.location);
    const axePush = flat(axe.start, axe.mob.location);
    note(
      test,
      "souls-rng:boulder_axe_knocks_up_and_slows",
      `iron sword: rose ${swordPeak.toFixed(2)}, pushed ${swordPush.toFixed(2)}, slowness ${swordSlow}; Boulder Axe: rose ${axePeak.toFixed(2)}, pushed ${axePush.toFixed(2)}, slowness ${axeSlow}`,
    );
    expect(swordSlow === 0, `a fox hit with an iron sword is slowed (level ${swordSlow}); the test can't tell anything`);
    expect(axeSlow >= 1, "a fox hit with the Boulder Axe isn't slowed");
    expect(axePeak > swordPeak + 0.3, `the Boulder Axe lifted a fox ${axePeak.toFixed(2)} blocks, an iron sword ${swordPeak.toFixed(2)}; expected at least 0.3 more`);
    // Its push adds to the hit's knockback (never less than a plain sword).
    expect(axePush >= swordPush, `the Boulder Axe pushed ${axePush.toFixed(2)} blocks, an iron sword ${swordPush.toFixed(2)}; expected at least as far`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "thorn_sword_roots_and_heals",
  async (test) => {
    const [sword, thorn] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:nature_sword", "minecraft:fox", 8)]);
    // Both players hurt to 10 right at the hit (same tick: the heal comes a tick later, WEAPON_HIT_DELAY_TICKS).
    const swordHealth = sword.player.getComponent(EntityComponentTypes.Health)!;
    const thornHealth = thorn.player.getComponent(EntityComponentTypes.Health)!;
    swordHealth.setCurrentValue(10);
    thornHealth.setCurrentValue(10);
    await test.idle(5);
    const swordGain = swordHealth.currentValue - 10;
    const thornGain = thornHealth.currentValue - 10;
    const swordSlow = effectLevel(sword.mob, "slowness");
    const thornSlow = effectLevel(thorn.mob, "slowness");
    note(test, "souls-rng:thorn_sword_roots_and_heals", `iron sword: slowness ${swordSlow}, holder healed ${swordGain}; Thorn Whip-Sword: slowness ${thornSlow}, holder healed ${thornGain}`);
    expect(swordSlow === 0, `a fox hit with an iron sword is slowed (level ${swordSlow}); the test can't tell anything`);
    expect(thornSlow === 5, `a fox hit with the Thorn Whip-Sword has slowness level ${thornSlow}, expected 5 (THORN_SWORD_ROOT_LEVEL)`);
    // THORN_SWORD_HEAL = 2; the control shows what natural regeneration adds meanwhile.
    expect(thornGain >= swordGain + 1.5, `the Thorn Whip-Sword healed its holder ${thornGain}, an iron sword's holder ${swordGain}; expected about 2 more`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "sun_lance_weakens_and_burns_undead",
  async (test) => {
    // Husks: undead that don't burn in daylight, so only the hits count.
    const [swordHusk, lanceHusk, lancePig] = await Promise.all([
      hitMob(test, "minecraft:iron_sword", "minecraft:husk", 2),
      hitMob(test, "elem:light_lance", "minecraft:husk", 6),
      hitMob(test, "elem:light_lance", "minecraft:fox", 10),
    ]);
    await test.idle(5);
    const weak = effectLevel(lancePig.mob, "weakness");
    const swordWeak = effectLevel(swordHusk.mob, "weakness");
    // The undead bonus comes SUN_LANCE_UNDEAD_DELAY_TICKS (10) after the hit; wait well past it.
    await test.idle(20);
    const swordLost = swordHusk.health - healthOf(swordHusk.mob);
    const lanceLost = lanceHusk.health - healthOf(lanceHusk.mob);
    const pigLost = lancePig.health - healthOf(lancePig.mob);
    note(test, "souls-rng:sun_lance_weakens_and_burns_undead", `husk: iron sword lost ${swordLost}, Sun Lance lost ${lanceLost}; fox: Sun Lance lost ${pigLost}, weakness ${weak} (sword on husk: ${swordWeak})`);
    expect(swordWeak === 0, `a husk hit with an iron sword is weakened (level ${swordWeak}); the test can't tell anything`);
    expect(weak >= 1, "a fox hit with the Sun Lance isn't weakened");
    // SUN_LANCE_UNDEAD_BONUS = 4 (magic, armour doesn't stop it).
    expect(lanceLost >= swordLost + 3, `the Sun Lance took ${lanceLost} from a husk, an iron sword ${swordLost}; expected the undead bonus to add about 4`);
    expect(lanceLost >= pigLost + 3, `the Sun Lance took ${lanceLost} from a husk but ${pigLost} from a fox; expected undead to lose about 4 more`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "shadow_scythe_blinds_and_weakens",
  async (test) => {
    const [sword, scythe] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:shadow_scythe", "minecraft:fox", 8)]);
    await test.idle(5);
    const effects = (hit: WeaponHit) => `blindness ${effectLevel(hit.mob, "blindness")}, weakness ${effectLevel(hit.mob, "weakness")}`;
    note(test, "souls-rng:shadow_scythe_blinds_and_weakens", `iron sword: ${effects(sword)}; Shadow Scythe: ${effects(scythe)}`);
    expect(effectLevel(sword.mob, "blindness") === 0 && effectLevel(sword.mob, "weakness") === 0, "a fox hit with an iron sword is blinded or weakened; the test can't tell anything");
    expect(effectLevel(scythe.mob, "blindness") >= 1, "a fox hit with the Shadow Scythe isn't blinded");
    expect(effectLevel(scythe.mob, "weakness") >= 1, "a fox hit with the Shadow Scythe isn't weakened");
  },
  { maxTicks: 200 },
);

/** Fire ticks left on an entity (0 when not burning). */
function fireTicks(entity: Entity): number {
  if (!entity.isValid) return 0;
  return entity.getComponent(EntityComponentTypes.OnFire)?.onFireTicksRemaining ?? 0;
}

gametest(
  "souls-rng",
  "magma_greatsword_sets_on_fire",
  async (test) => {
    const [sword, magma, blaze] = await Promise.all([
      hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2),
      hitMob(test, "elem:lava_greatsword", "minecraft:fox", 6),
      hitMob(test, "elem:lava_greatsword", "minecraft:blaze", 10),
    ]);
    await test.idle(5);
    const swordFire = fireTicks(sword.mob);
    const magmaFire = fireTicks(magma.mob);
    const blazeFire = fireTicks(blaze.mob);
    // The burn afterwards: a fox keeps losing health, a blaze (fire immune) doesn't, even if it shows as burning.
    const pigAt = healthOf(magma.mob);
    const blazeAt = healthOf(blaze.mob);
    await test.idle(60);
    const pigBurn = pigAt - healthOf(magma.mob);
    const blazeBurn = blazeAt - healthOf(blaze.mob);
    note(
      test,
      "souls-rng:magma_greatsword_sets_on_fire",
      `fire ticks left: iron sword on a fox ${swordFire}, Magma Greatsword on a fox ${magmaFire}, on a blaze ${blazeFire}; burn damage over 3 s: fox ${pigBurn}, blaze ${blazeBurn}`,
    );
    expect(swordFire === 0, `a fox hit with an iron sword is burning (${swordFire} ticks); the test can't tell anything`);
    // MAGMA_GREATSWORD_BURN_SECONDS = 4 (80 ticks).
    expect(magmaFire > 40, `a fox hit with the Magma Greatsword burns ${magmaFire} ticks, expected most of 4 s`);
    expect(pigBurn >= 1, `a fox set on fire by the Magma Greatsword lost ${pigBurn} to the burn`);
    expect(blazeBurn === 0, `a blaze (fire immune) lost ${blazeBurn} to the Magma Greatsword's burn`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "fire_sword_sets_on_fire",
  async (test) => {
    const [sword, fire, blaze] = await Promise.all([
      hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2),
      hitMob(test, "elem:fire_sword", "minecraft:fox", 6),
      hitMob(test, "elem:fire_sword", "minecraft:blaze", 10),
    ]);
    await test.idle(5);
    const swordFire = fireTicks(sword.mob);
    const fireFire = fireTicks(fire.mob);
    const blazeFire = fireTicks(blaze.mob);
    const pigAt = healthOf(fire.mob);
    const blazeAt = healthOf(blaze.mob);
    await test.idle(60);
    const pigBurn = pigAt - healthOf(fire.mob);
    const blazeBurn = blazeAt - healthOf(blaze.mob);
    note(
      test,
      "souls-rng:fire_sword_sets_on_fire",
      `fire ticks left: iron sword on a fox ${swordFire}, Fire Sword on a fox ${fireFire}, on a blaze ${blazeFire}; burn damage over 3 s: fox ${pigBurn}, blaze ${blazeBurn}`,
    );
    expect(swordFire === 0, `a fox hit with an iron sword is burning (${swordFire} ticks); the test can't tell anything`);
    // FIRE_SWORD_BURN_SECONDS = 5 (100 ticks).
    expect(fireFire > 60, `a fox hit with the Fire Sword burns ${fireFire} ticks, expected most of 5 s`);
    expect(pigBurn >= 1, `a fox set on fire by the Fire Sword lost ${pigBurn} to the burn`);
    expect(blazeBurn === 0, `a blaze (fire immune) lost ${blazeBurn} to the Fire Sword's burn`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "icicle_spear_freezes",
  async (test) => {
    const [sword, spear] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:ice_spear", "minecraft:fox", 8)]);
    await test.idle(5);
    const swordSlow = effectLevel(sword.mob, "slowness");
    const spearSlow = effectLevel(spear.mob, "slowness");
    note(test, "souls-rng:icicle_spear_freezes", `slowness level: iron sword ${swordSlow}, Icicle Spear ${spearSlow}`);
    expect(swordSlow === 0, "a fox hit with an iron sword is slowed; the test can't tell anything");
    // ICE_SPEAR_FREEZE_LEVEL = 4.
    expect(spearSlow >= 4, `a fox hit with the Icicle Spear has slowness ${spearSlow}, expected 4 (frozen)`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "amethyst_blade_slows",
  async (test) => {
    const [sword, blade] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:crystal_blade", "minecraft:fox", 8)]);
    await test.idle(5);
    const swordSlow = effectLevel(sword.mob, "slowness");
    const bladeSlow = effectLevel(blade.mob, "slowness");
    note(test, "souls-rng:amethyst_blade_slows", `slowness level: iron sword ${swordSlow}, Amethyst Blade ${bladeSlow}`);
    expect(swordSlow === 0, `a fox hit with an iron sword is slowed (level ${swordSlow}); the test can't tell anything`);
    expect(bladeSlow === 2, `a fox hit with the Amethyst Blade has slowness level ${bladeSlow}, expected 2 (CRYSTAL_BLADE_SLOW_LEVEL)`);
  },
  { maxTicks: 200 },
);

/** Watches mobs for `ticks` ticks; the biggest distance each moved in one tick (a teleport shows as a jump). */
async function biggestStep(test: Test, hits: WeaponHit[], ticks: number): Promise<number[]> {
  const steps = hits.map(() => 0);
  let last = hits.map((hit) => hit.start);
  for (let t = 0; t < ticks; t++) {
    await test.idle(1);
    const now = hits.map((hit, i) => (hit.mob.isValid ? hit.mob.location : last[i]));
    now.forEach((at, i) => (steps[i] = Math.max(steps[i], flat(at, last[i]))));
    last = now;
  }
  return steps;
}

gametest(
  "souls-rng",
  "rift_katana_warps_mobs_away",
  async (test) => {
    const [sword, katana] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:fox", 2), hitMob(test, "elem:void_katana", "minecraft:fox", 8)]);
    const [swordStep, katanaStep] = await biggestStep(test, [sword, katana], 20);
    const swordMoved = flat(sword.start, sword.mob.location);
    const katanaMoved = flat(katana.start, katana.mob.location);
    note(test, "souls-rng:rift_katana_warps_mobs_away", `iron sword: moved ${swordMoved.toFixed(2)}, biggest step ${swordStep.toFixed(2)}; Rift Katana: moved ${katanaMoved.toFixed(2)}, biggest step ${katanaStep.toFixed(2)}`);
    expect(swordStep < 1, `a fox hit with an iron sword jumped ${swordStep.toFixed(2)} blocks in one tick; the test can't tell anything`);
    // VOID_KATANA_WARP_DISTANCE = 4: a jump of several blocks in one tick, and it ends beyond a sword's knockback
    // (measured 2026-12-21: 4.00 vs 2.07; the teleport stops the knockback).
    expect(katanaStep > 2, `a fox hit with the Rift Katana moved at most ${katanaStep.toFixed(2)} blocks in one tick; expected a warp of more than 2`);
    expect(katanaMoved > swordMoved + 1, `the Rift Katana moved a fox ${katanaMoved.toFixed(2)} blocks, an iron sword ${swordMoved.toFixed(2)}; expected at least 1 more`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "soul_staff_drains_health",
  async (test) => {
    // Turtles (30 health): the hit and the drain never kill them, so the full drain shows.
    const [sword, staff] = await Promise.all([hitMob(test, "minecraft:iron_sword", "minecraft:turtle", 2), hitMob(test, "elem:soul_staff", "minecraft:turtle", 8)]);
    // Both players hurt to 10 right at the hit; the drain comes about 12 ticks later.
    const swordHealth = sword.player.getComponent(EntityComponentTypes.Health)!;
    const staffHealth = staff.player.getComponent(EntityComponentTypes.Health)!;
    swordHealth.setCurrentValue(10);
    staffHealth.setCurrentValue(10);
    await test.idle(5);
    const swordHit = sword.health - healthOf(sword.mob);
    const staffHit = staff.health - healthOf(staff.mob);
    // SOUL_STAFF_DRAIN_DELAY_TICKS = 11 after the weapon hit; wait well past it.
    await test.idle(20);
    const swordLost = sword.health - healthOf(sword.mob);
    const staffLost = staff.health - healthOf(staff.mob);
    const swordGain = swordHealth.currentValue - 10;
    const staffGain = staffHealth.currentValue - 10;
    note(
      test,
      "souls-rng:soul_staff_drains_health",
      `iron sword: turtle lost ${swordHit} then ${swordLost}, holder healed ${swordGain}; Soul Staff: turtle lost ${staffHit} then ${staffLost}, holder healed ${staffGain}`,
    );
    // SOUL_STAFF_DRAIN = 2: the mob loses 2 more after the hit, and the holder gets them back.
    expect(staffLost - staffHit >= swordLost - swordHit + 1.5, `after the hit the Soul Staff's turtle lost ${staffLost - staffHit} more, the sword's ${swordLost - swordHit}; expected the drain to take about 2`);
    expect(staffGain >= swordGain + 1.5, `the Soul Staff healed its holder ${staffGain}, an iron sword's holder ${swordGain}; expected about 2 more`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "water_gear_breathing",
  async (test) => {
    const y = standY(test);
    // Empty hands: only the gear can give it.
    const chest = test.spawnSimulatedPlayer({ x: 2, y, z: 3 }, "water_chestplate", GameMode.Survival);
    const cape = test.spawnSimulatedPlayer({ x: 6, y, z: 3 }, "water_cape", GameMode.Survival);
    const none = test.spawnSimulatedPlayer({ x: 10, y, z: 3 }, "no_gear", GameMode.Survival);
    chest.getComponent(EntityComponentTypes.Equippable)!.setEquipment(EquipmentSlot.Chest, new ItemStack("elem:water_chestplate"));
    cape.getComponent(EntityComponentTypes.Equippable)!.setEquipment(EquipmentSlot.Head, new ItemStack("elem:water_cape"));
    await test.idle(30);
    const left = (player: SimulatedPlayer) => player.getEffect("water_breathing")?.duration ?? 0;
    const chestLeft = left(chest);
    const capeLeft = left(cape);
    const noneLeft = left(none);
    // Take the chestplate off: the effect should go at the next half-second check.
    chest.getComponent(EntityComponentTypes.Equippable)!.setEquipment(EquipmentSlot.Chest, undefined);
    await test.idle(20);
    const afterLeft = left(chest);
    note(test, "souls-rng:water_gear_breathing", `water breathing ticks left: Water Chestplate ${chestLeft}, Water Cape ${capeLeft}, no gear ${noneLeft}; 1 s after taking the chestplate off ${afterLeft}`);
    expect(noneLeft === 0, `a player with no gear has water breathing (${noneLeft} ticks); the test can't tell anything`);
    expect(chestLeft > 200, `a player wearing the Water Chestplate (empty hand) has ${chestLeft} ticks of water breathing, expected more than 200`);
    expect(capeLeft > 200, `a player wearing the Water Cape (empty hand) has ${capeLeft} ticks of water breathing, expected more than 200`);
    expect(afterLeft === 0, `water breathing is still there (${afterLeft} ticks) after taking the Water Chestplate off`);
  },
  { maxTicks: 200 },
);

/** Stone floor blocks of the test structure (at y - 1) that are gone, and scorched (blackstone / magma) ones: the meteor crater. */
function craterOf(test: Test, y: number): { dug: number; scorched: number } {
  let dug = 0;
  let scorched = 0;
  for (let x = 0; x < 13; x++)
    for (let z = 0; z < 13; z++) {
      const id = test.getBlock({ x, y: y - 1, z })?.typeId;
      if (id === "minecraft:air") dug++;
      else if (id === "minecraft:blackstone" || id === "minecraft:magma") scorched++;
    }
  return { dug, scorched };
}

// Block effects are always on since 2026-12-22 (no /elem:settings any more): Earth's meteor digs a real crater.
gametest(
  "souls-rng",
  "block_effects_always_on",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 2, y, z: 6 }, "earth_blocks", GameMode.Survival);
    player.setItem(new ItemStack("elem:earth_power"), 0, true);
    const turtle = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(turtle);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Earth Power didn't start");
    let dug = 0;
    for (let t = 0; t < 40 && dug === 0; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      dug = craterOf(test, y).dug;
    }
    note(test, "souls-rng:block_effects_always_on", `Earth special: crater dug ${dug} floor blocks`);
    expect(dug > 0, "Earth's meteor dug no crater: block effects are off");
  },
  { maxTicks: 200 },
);

// ===== Random power (rollPower in Souls-RNG/src/main.ts): a spin on first join, and /reroll =====
const SUIT = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
/** The element of the power item in hotbar slot 0 (e.g. "fire"), or what is there instead. */
function slot0Element(player: SimulatedPlayer): string {
  const id = player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0)?.typeId ?? "empty";
  return /^elem:(\w+)_power$/.exec(id)?.[1] ?? id;
}
/** How many items of `element` (any elem:<element>_ item, plus its weapon) the player has, inventory and worn. */
/** The Souls RNG Guide books in `player`'s inventory: slot, title and pages (core/guide.ts). */
function guidesOf(player: SimulatedPlayer): { slot: number; title: string; pages: string[] }[] {
  const inv = player.getComponent(EntityComponentTypes.Inventory)!.container;
  const found: { slot: number; title: string; pages: string[] }[] = [];
  for (let i = 0; i < inv.size; i++) {
    const item = inv.getItem(i);
    const book = item?.getComponent("minecraft:book");
    if (!item || !book) continue;
    const pages: string[] = [];
    for (let p = 0; p < book.pageCount; p++) {
      const page = book.getPageContent(p);
      pages.push(typeof page === "string" ? page : JSON.stringify(page ?? ""));
    }
    found.push({ slot: i, title: book.title ?? "", pages });
  }
  return found;
}

const ELEMENT_IDS = ["fire", "ice", "wind", "poison", "lightning", "water", "earth", "nature", "light", "shadow", "lava", "crystal", "void", "soul"];
const ELEMENT_NAMES = ["Fire", "Ice", "Wind", "Poison", "Lightning", "Water", "Earth", "Nature", "Light", "Shadow", "Lava", "Crystal", "Void", "Soul"];

/** What's wrong with a guide (empty = right): a cover, how to use, then one page per element, each with its name and text. */
function guideProblems(guide: { title: string; pages: string[] }): string[] {
  const problems: string[] = [];
  if (guide.title !== "Souls RNG Guide") problems.push(`title "${guide.title}"`);
  if (guide.pages.length !== 2 + ELEMENT_IDS.length) problems.push(`${guide.pages.length} pages, expected ${2 + ELEMENT_IDS.length}`);
  ELEMENT_NAMES.forEach((name, i) => {
    const page = guide.pages[2 + i] ?? "";
    const firstLine = page.split("\n")[0].replace(/§./g, "");
    if (firstLine !== name) problems.push(`page ${3 + i} is "${firstLine}", expected ${name}`);
    if (!page.includes("Stream:") || !page.includes("Special:") || !page.includes("Weapon")) problems.push(`the ${name} page misses its stream, special or weapon`);
  });
  for (const [i, page] of guide.pages.entries()) if (page.length > 256) problems.push(`page ${i + 1} has ${page.length} characters (256 at most)`);
  return problems;
}

function countOf(player: SimulatedPlayer, element: string, weapon: string): number {
  const mine = (id?: string) => !!id && (id.startsWith(`elem:${element}_`) || id === weapon);
  const inv = player.getComponent(EntityComponentTypes.Inventory)!.container;
  const gear = player.getComponent(EntityComponentTypes.Equippable)!;
  let n = 0;
  for (let i = 0; i < inv.size; i++) if (mine(inv.getItem(i)?.typeId)) n++;
  for (const s of SUIT) if (mine(gear.getEquipment(s)?.typeId)) n++;
  return n;
}
/** Every worn piece is of `element`. */
const wearsSetOf = (player: SimulatedPlayer, element: string) =>
  SUIT.every((s) => player.getComponent(EntityComponentTypes.Equippable)!.getEquipment(s)?.typeId?.startsWith(`elem:${element}_`));
/** The weapon item id of an element: the item in hotbar slot 1 right after a roll. */
const slot1 = (player: SimulatedPlayer) => player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(1)?.typeId ?? "empty";

gametest(
  "souls-rng",
  "random_power_on_first_join",
  async (test) => {
    // Two players join: one with the test tag gets a roll, one without (like every other test's players) doesn't.
    const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 6 }, "first_join", GameMode.Survival);
    player.addTag("souls_roll");
    const other = test.spawnSimulatedPlayer({ x: 9, y: standY(test), z: 6 }, "no_roll", GameMode.Survival);
    await test.idle(220); // join delay (60) + the spin (~70)
    const element = slot0Element(player);
    const guides = guidesOf(player);
    const guide = guides[0];
    note(test, "souls-rng:random_power_on_first_join", `slot 0 ${element}, slot 1 ${slot1(player)}, selected ${player.selectedSlotIndex}, full set worn ${wearsSetOf(player, element)}; guide in slot ${guide?.slot ?? "none"}: "${guide?.title ?? ""}", ${guide?.pages.length ?? 0} pages, longest ${Math.max(0, ...(guide?.pages ?? []).map((p) => p.length))} characters; untagged player's slot 0 ${slot0Element(other)}, guides ${guidesOf(other).length}`);
    expect(!element.includes(":") && element !== "empty", `no power in slot 0 after joining (${element})`);
    expect(player.selectedSlotIndex === 0, `slot ${player.selectedSlotIndex} is selected, expected 0 (the power)`);
    expect(wearsSetOf(player, element), `not wearing the ${element} cape and armour after the roll`);
    expect(slot0Element(other) === "empty", `a test player without the tag got a roll too (${slot0Element(other)})`);
    expect(guides.length === 1, `${guides.length} guide books after joining, expected 1`);
    expect(guide.slot > 1, `the guide is in slot ${guide.slot}, where the power or weapon belongs`);
    const problems = guideProblems(guide);
    expect(problems.length === 0, `the guide is wrong: ${problems.join("; ")}`);
  },
  { maxTicks: 300 },
);

gametest(
  "souls-rng",
  "reroll_swaps_the_power",
  async (test) => {
    const name = "reroller";
    const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 6 }, name, GameMode.Survival);
    player.addTag("souls_roll");
    await test.idle(220); // the first-join roll
    const first = slot0Element(player);
    const firstWeapon = slot1(player);
    const result = test.getDimension().runCommand(`reroll "${name}"`);
    await test.idle(120);
    const second = slot0Element(player);
    const left = countOf(player, first, firstWeapon);
    note(test, "souls-rng:reroll_swaps_the_power", `command success ${result.successCount}; first ${first} (${firstWeapon}), then ${second}: slot 0 ${slot0Element(player)}, slot 1 ${slot1(player)}; ${left} ${first} items left`);
    expect(result.successCount === 1, "/reroll failed");
    expect(!first.includes(":") && first !== "empty", `no first roll to swap (slot 0 ${first})`);
    expect(!second.includes(":") && second !== "empty", `no power in slot 0 after the reroll (${second})`);
    expect(second !== first, `the reroll gave the same element again (${first})`);
    expect(wearsSetOf(player, second), `not wearing the ${second} set after the reroll`);
    expect(left === 0, `${left} items of the old ${first} set are still there`);
  },
  { maxTicks: 400 },
);

// /guide hands out another copy of the Souls RNG Guide (core/guide.ts), with no cheats needed.
gametest(
  "souls-rng",
  "guide_command_gives_the_book",
  async (test) => {
    const name = "reader";
    const player = test.spawnSimulatedPlayer({ x: 6, y: standY(test), z: 6 }, name, GameMode.Survival);
    await test.idle(5);
    const result = test.getDimension().runCommand(`execute as "${name}" run guide`);
    await test.idle(5);
    const guides = guidesOf(player);
    note(test, "souls-rng:guide_command_gives_the_book", `command success ${result.successCount}; ${guides.length} guide, "${guides[0]?.title ?? ""}", ${guides[0]?.pages.length ?? 0} pages`);
    expect(guides.length === 1, `${guides.length} guide books after /guide, expected 1`);
    const problems = guideProblems(guides[0]);
    expect(problems.length === 0, `the guide is wrong: ${problems.join("; ")}`);
  },
  { maxTicks: 100 },
);

// Lava's special is a volcano (2026-12-22, was an eruption from the ground): it rises out of the ground, shoots magma
// bombs at mobs round it for a few seconds, then crumbles away.
gametest(
  "souls-rng",
  "lava_volcano_rises_shoots_and_crumbles",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "volcano_maker", GameMode.Survival);
    player.setItem(new ItemStack("elem:lava_power"), 0, true);
    const target = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 6 });
    const bystander = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 11 });
    const health = bystander.getComponent(EntityComponentTypes.Health)!;
    await test.idle(10);
    player.lookAtEntity(target);
    player.isSneaking = true;
    await test.idle(2);
    const start = health.currentValue;
    expect(player.useItemInSlot(0), "using Lava Power didn't start");
    const rocks = (): number => {
      let n = 0;
      for (let x = 0; x < 13; x++) for (let z = 0; z < 13; z++) for (let dy = 0; dy < 4; dy++) if (test.getBlock({ x, y: y + dy, z })?.typeId === "elem:volcano_rock") n++;
      return n;
    };
    let most = 0;
    let tallest = -1;
    let hitTick = -1;
    let burning = false;
    let goneTick = -1;
    for (let t = 0; t < 220; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      const n = rocks();
      most = Math.max(most, n);
      if (n > 0) for (let dy = 3; dy >= 0; dy--) if (test.getBlock({ x: 8, y: y + dy, z: 6 })?.typeId === "elem:volcano_rock" || test.getBlock({ x: 7, y: y + dy, z: 6 })?.typeId === "elem:volcano_rock") tallest = Math.max(tallest, dy);
      if (bystander.isValid && hitTick < 0 && health.currentValue < start) hitTick = t;
      if (bystander.isValid && bystander.getComponent(EntityComponentTypes.OnFire)) burning = true;
      if (most > 0 && n === 0 && goneTick < 0) goneTick = t;
    }
    const lost = start - (bystander.isValid ? health.currentValue : 0);
    note(test, "souls-rng:lava_volcano_rises_shoots_and_crumbles", `most volcano rocks ${most}, ${tallest + 1} high; bystander 5 blocks away hit after ${hitTick} ticks, lost ${lost.toFixed(1)}, on fire ${burning}; crumbled away after ${goneTick} ticks`);
    expect(most >= 15, `only ${most} volcano rock blocks rose`);
    expect(tallest >= 2, `the volcano is only ${tallest + 1} blocks high`);
    expect(hitTick > 0 && lost >= 4, `the magma bombs didn't hit the mob 5 blocks away (lost ${lost.toFixed(1)})`);
    expect(burning, "the magma bombs didn't set the mob on fire");
    expect(goneTick > 60, `the volcano was gone after ${goneTick} ticks: it should erupt for a few seconds first`);
  },
  { maxTicks: 400 },
);

// Holding Ice (2026-12-22): water freezes under your feet as you walk (frost walking); an empty hand sinks in.
gametest(
  "souls-rng",
  "ice_holder_frost_walks",
  async (test) => {
    const y = standY(test);
    // A pool: the floor (y - 1) from x 3 to 11 is still water, in two rows.
    for (let x = 3; x <= 11; x++) for (const z of [3, 4, 5, 8, 9, 10]) test.setBlockType("minecraft:water", { x, y: y - 1, z });
    const walker = test.spawnSimulatedPlayer({ x: 1, y, z: 4 }, "frost_walker", GameMode.Survival);
    walker.setItem(new ItemStack("elem:ice_power"), 0, true);
    const control = test.spawnSimulatedPlayer({ x: 1, y, z: 9 }, "no_ice", GameMode.Survival);
    await test.idle(10);
    walker.moveToLocation({ x: 10, y, z: 4 });
    control.moveToLocation({ x: 10, y, z: 9 });
    let walkerLow = 99;
    let controlLow = 99;
    for (let t = 0; t < 80; t++) {
      await test.idle(1);
      walkerLow = Math.min(walkerLow, walker.location.y);
      controlLow = Math.min(controlLow, control.location.y);
    }
    let frozen = 0;
    for (let x = 3; x <= 11; x++) for (const z of [3, 4, 5]) if (test.getBlock({ x, y: y - 1, z })?.typeId === "minecraft:frosted_ice") frozen++;
    const startY = test.worldLocation({ x: 1, y, z: 4 }).y;
    const far = (p: SimulatedPlayer) => test.relativeLocation(p.location).x;
    note(test, "souls-rng:ice_holder_frost_walks", `Ice holder: lowest ${(walkerLow - startY).toFixed(2)} below the floor top, got to x ${far(walker).toFixed(1)}, frosted ice ${frozen}; empty hand: lowest ${(controlLow - startY).toFixed(2)}, got to x ${far(control).toFixed(1)}`);
    expect(controlLow < startY - 0.3, `the empty-handed player didn't sink into the water (lowest ${(controlLow - startY).toFixed(2)}); the test can't tell anything`);
    expect(far(walker) > 7, `the Ice holder only got to x ${far(walker).toFixed(1)}`);
    expect(walkerLow > startY - 0.2, `the Ice holder sank into the water (lowest ${(walkerLow - startY).toFixed(2)})`);
    expect(frozen >= 10, `only ${frozen} water blocks froze`);
  },
  { maxTicks: 200 },
);

// Holding Ice (2026-12-22): Speed on ice and snow, and no freezing damage.
gametest(
  "souls-rng",
  "ice_holder_skates_and_never_freezes",
  async (test) => {
    const y = standY(test);
    test.setBlockType("minecraft:packed_ice", { x: 2, y: y - 1, z: 2 });
    test.setBlockType("minecraft:packed_ice", { x: 2, y: y - 1, z: 6 });
    const onIce = test.spawnSimulatedPlayer({ x: 2, y, z: 2 }, "skater", GameMode.Survival);
    onIce.setItem(new ItemStack("elem:ice_power"), 0, true);
    const onStone = test.spawnSimulatedPlayer({ x: 2, y, z: 10 }, "ice_on_stone", GameMode.Survival);
    onStone.setItem(new ItemStack("elem:ice_power"), 0, true);
    const emptyOnIce = test.spawnSimulatedPlayer({ x: 2, y, z: 6 }, "empty_on_ice", GameMode.Survival);
    await test.idle(30);
    const speed = (p: SimulatedPlayer) => effectLevel(p, "speed");
    const before = [healthOf(onStone), healthOf(emptyOnIce)];
    onStone.applyDamage(4, { cause: EntityDamageCause.freezing });
    emptyOnIce.applyDamage(4, { cause: EntityDamageCause.freezing });
    await test.idle(2);
    const lost = [before[0]! - healthOf(onStone), before[1]! - healthOf(emptyOnIce)];
    note(test, "souls-rng:ice_holder_skates_and_never_freezes", `speed level: Ice on ice ${speed(onIce)}, Ice on stone ${speed(onStone)}, empty hand on ice ${speed(emptyOnIce)}; freezing damage 4 taken: Ice holder ${lost[0]}, empty hand ${lost[1]}`);
    expect(speed(onIce) >= 2, `holding Ice on packed ice gives speed ${speed(onIce)}, expected 2`);
    expect(speed(onStone) === 0, `holding Ice on stone gives speed ${speed(onStone)}`);
    expect(speed(emptyOnIce) === 0, `an empty hand on ice gets speed ${speed(emptyOnIce)}`);
    expect(lost[1]! > 0, "the empty-handed player took no freezing damage; the test can't tell anything");
    expect(lost[0] === 0, `the Ice holder took ${lost[0]} freezing damage`);
  },
  { maxTicks: 200 },
);

// Ice's special is a line of ice spikes bursting out of the ground (2026-12-23, was a thrown icicle): they start at the
// player's feet and run the way they look, one after another. Foxes 3 and 7 blocks ahead are hit (the far one later),
// frozen and tossed up; a fox 4 blocks to the side is left alone; the spike blocks grow, then all shatter.
gametest(
  "souls-rng",
  "ice_spikes_burst_in_a_line",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "spike_caller", GameMode.Survival);
    player.setItem(new ItemStack("elem:ice_power"), 0, true);
    const near = test.spawnWithoutBehaviors("minecraft:fox", { x: 4, y, z: 6 });
    const far = test.spawnWithoutBehaviors("minecraft:fox", { x: 8, y, z: 6 });
    const aside = test.spawnWithoutBehaviors("minecraft:fox", { x: 6, y, z: 10 });
    await test.idle(10);
    const foxes = [near, far, aside];
    const before = foxes.map(healthOf);
    const startY = foxes.map((f) => f.location.y);
    const hitAt = [-1, -1, -1];
    const rose = [0, 0, 0];
    const slow = [0, 0, 0];
    let most = 0;
    let fullGrown = 0;
    const count = (): { n: number; full: number } => {
      let n = 0;
      let full = 0;
      for (let x = 0; x <= 12; x++)
        for (let z = 0; z <= 12; z++)
          for (let dy = -1; dy <= 2; dy++) {
            const b = test.getBlock({ x, y: y + dy, z });
            if (b?.typeId !== "elem:ice_spike") continue;
            n++;
            if (b.permutation.getState("elem:grow" as never) === 2) full++;
          }
      return { n, full };
    };
    player.lookAtLocation({ x: 12.5, y: y + 0.5, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Ice Power didn't start");
    for (let t = 0; t < 30; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      foxes.forEach((f, i) => {
        if (!f.isValid) return;
        if (hitAt[i] < 0 && healthOf(f) < before[i]) hitAt[i] = t;
        rose[i] = Math.max(rose[i], f.location.y - startY[i]);
        slow[i] = Math.max(slow[i], effectLevel(f, "slowness"));
      });
      const c = count();
      most = Math.max(most, c.n);
      fullGrown = Math.max(fullGrown, c.full);
    }
    await test.idle(40);
    const left = count().n;
    const lost = foxes.map((f, i) => before[i] - healthOf(f));
    note(test, "souls-rng:ice_spikes_burst_in_a_line", `lost: near ${lost[0]}, far ${lost[1]}, aside ${lost[2]}; hit at tick near ${hitAt[0]}, far ${hitAt[1]}; tossed up near ${rose[0].toFixed(2)}, far ${rose[1].toFixed(2)}; slowness near ${slow[0]}, far ${slow[1]}; spike blocks up to ${most} (${fullGrown} full grown), ${left} left after`);
    expect(lost[0] >= 4 && lost[1] >= 4, `the spikes did ${lost[0]} and ${lost[1]} to the foxes in the line; expected 4 each`);
    expect(hitAt[1] > hitAt[0], `the far fox was hit at tick ${hitAt[1]}, the near one at ${hitAt[0]}: the spikes should run outwards`);
    expect(lost[2] === 0, `the fox 4 blocks to the side lost ${lost[2]}`);
    expect(slow[0] >= 4 && slow[1] >= 4, `the hit foxes have slowness ${slow[0]} and ${slow[1]}; expected the freeze (4)`);
    expect(rose[0] >= 0.5 && rose[1] >= 0.5, `the spikes tossed the foxes up only ${rose[0].toFixed(2)} and ${rose[1].toFixed(2)}`);
    expect(most >= 6, `only ${most} spike blocks were seen at once`);
    expect(fullGrown >= 1, "no spike grew to full size");
    expect(left === 0, `${left} spike blocks were left behind`);
  },
  { maxTicks: 200 },
);

// Light's special is a thrown ball of light (2026-12-22, was a flash around the player): it bursts where it lands,
// so a husk 9 blocks away (out of reach of the old flash, LIGHT_FLASH_RADIUS 6) is hurt, burnt and blinded.
gametest(
  "souls-rng",
  "light_ball_flashes_where_it_lands",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "light_thrower", GameMode.Survival);
    player.setItem(new ItemStack("elem:light_power"), 0, true);
    const husk = test.spawnWithoutBehaviors("minecraft:husk", { x: 10, y, z: 6 });
    const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 10, y, z: 9 });
    const huskHealth = husk.getComponent(EntityComponentTypes.Health)!;
    const pigHealth = fox.getComponent(EntityComponentTypes.Health)!;
    await test.idle(10);
    player.lookAtEntity(husk);
    player.isSneaking = true;
    await test.idle(2);
    const huskStart = huskHealth.currentValue;
    const pigStart = pigHealth.currentValue;
    expect(player.useItemInSlot(0), "using Light Power didn't start");
    let ballSeen = false;
    let hitTick = -1;
    let burning = false;
    for (let t = 0; t < 40; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      if (!ballSeen && test.getDimension().getEntities({ type: "elem:light_ball" }).length > 0) ballSeen = true;
      if (husk.isValid && hitTick < 0 && huskHealth.currentValue < huskStart) hitTick = t;
      if (husk.isValid && husk.getComponent(EntityComponentTypes.OnFire)) burning = true;
    }
    const huskLost = huskStart - (husk.isValid ? huskHealth.currentValue : 0);
    const pigLost = pigStart - (fox.isValid ? pigHealth.currentValue : 0);
    const blind = (e: Entity) => e.isValid && !!e.getEffect("blindness");
    note(
      test,
      "souls-rng:light_ball_flashes_where_it_lands",
      `ball seen ${ballSeen}; husk 9 blocks away hit after ${hitTick} ticks, lost ${huskLost.toFixed(1)}, burning ${burning}, blind ${blind(husk)}; fox 3 blocks from it lost ${pigLost.toFixed(1)}, blind ${blind(fox)}; thrower blind ${blind(player)}`,
    );
    expect(ballSeen, "no elem:light_ball was thrown");
    expect(hitTick > 0, "the light ball's flash didn't reach the husk 9 blocks away");
    // LIGHT_FLASH_DAMAGE 2 + LIGHT_FLASH_UNDEAD_BONUS 6 for undead, 2 for the fox.
    expect(huskLost >= 6, `the husk (undead) lost only ${huskLost.toFixed(1)}`);
    expect(huskLost > pigLost, `the husk lost ${huskLost.toFixed(1)}, the fox ${pigLost.toFixed(1)}: undead should take more`);
    expect(burning, "the flash didn't set the husk on fire");
    expect(blind(husk) && blind(fox), "the flash didn't blind the mobs near it");
    expect(!blind(player), "the flash blinded its own thrower");
  },
  { maxTicks: 200 },
);

// Earth's special is a meteor (2026-12-22, was stone pillars): it falls from the sky for about a second, then hits.
gametest(
  "souls-rng",
  "earth_meteor_falls_then_hits",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "meteor_caller", GameMode.Survival);
    player.setItem(new ItemStack("elem:earth_power"), 0, true);
    const turtle = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 6 });
    const health = turtle.getComponent(EntityComponentTypes.Health)!;
    await test.idle(10);
    player.lookAtEntity(turtle);
    player.isSneaking = true;
    await test.idle(2);
    const start = health.currentValue;
    const startY = turtle.location.y;
    expect(player.useItemInSlot(0), "using Earth Power didn't start");
    let hitTick = -1;
    let burning = false;
    let rose = 0;
    const before = craterOf(test, y).dug;
    for (let t = 0; t < 40; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      if (!turtle.isValid) break;
      if (hitTick < 0 && health.currentValue < start) hitTick = t;
      if (turtle.getComponent(EntityComponentTypes.OnFire)) burning = true;
      rose = Math.max(rose, turtle.location.y - startY);
    }
    const crater = craterOf(test, y);
    const lost = start - (turtle.isValid ? health.currentValue : 0);
    note(test, "souls-rng:earth_meteor_falls_then_hits", `hit after ${hitTick} ticks, damage ${lost.toFixed(1)}, on fire ${burning}, thrown up ${rose.toFixed(2)}, crater dug ${crater.dug - before} floor blocks, ${crater.scorched} scorched`);
    expect(hitTick >= 12, `the turtle was hurt after ${hitTick} ticks: the meteor should fall for about a second first`);
    expect(lost >= 6, `the meteor took only ${lost.toFixed(1)} health`);
    expect(burning, "the meteor didn't set the turtle on fire");
    expect(rose > 0.5, `the meteor threw the turtle up only ${rose.toFixed(2)}`);
    expect(crater.dug - before >= 5, `the meteor dug only ${crater.dug - before} floor blocks: no crater`);
  },
  { maxTicks: 200 },
);

// The crater on grassy ground (2026-12-22: it dug on the bare stone test floor but not in a real world): grass blocks
// with short grass on top, aimed at the ground, no mob.
gametest(
  "souls-rng",
  "earth_meteor_crater_in_grass",
  async (test) => {
    const y = standY(test);
    for (let x = 0; x < 13; x++)
      for (let z = 0; z < 13; z++) {
        test.setBlockType("minecraft:grass_block", { x, y: y - 1, z });
        if ((x + z) % 2 === 0) test.setBlockType("minecraft:short_grass", { x, y, z });
      }
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "crater_maker", GameMode.Survival);
    player.setItem(new ItemStack("elem:earth_power"), 0, true);
    await test.idle(10);
    player.lookAtBlock({ x: 8, y: y - 1, z: 6 });
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Earth Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(40);
    const crater = craterOf(test, y);
    note(test, "souls-rng:earth_meteor_crater_in_grass", `crater dug ${crater.dug} grass blocks, ${crater.scorched} scorched`);
    expect(crater.dug >= 5, `the meteor dug only ${crater.dug} grass blocks: no crater`);
  },
  { maxTicks: 200 },
);

// Poison's ball leaves a lingering cloud (2026-12-22): a fox walked into it 1.5 s after the burst still gets poisoned and hurt.
gametest(
  "souls-rng",
  "poison_ball_leaves_cloud",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "cloud_thrower", GameMode.Survival);
    player.setItem(new ItemStack("elem:poison_power"), 0, true);
    // Out of reach of the burst (POISON_BALL_RADIUS 4.5) where the ball lands.
    const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 11, y, z: 12 });
    const health = fox.getComponent(EntityComponentTypes.Health)!;
    await test.idle(10);
    player.lookAtLocation({ x: 7.5, y: y + 0.5, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    // The ball, caught as it spawns, and where it was on its last tick (polling between test ticks can miss a short flight).
    let ball: Entity | undefined;
    let landed: Vector3 | undefined;
    const sub = world.afterEvents.entitySpawn.subscribe(({ entity }) => {
      if (entity.typeId === "elem:poison_ball" && entity.getComponent(EntityComponentTypes.Projectile)?.owner?.id === player.id) ball = entity;
    });
    const watch = system.runInterval(() => {
      if (ball?.isValid) landed = ball.location;
    }, 1);
    expect(player.useItemInSlot(0), "using Poison Power didn't start");
    for (let t = 0; t < 60 && !(ball && !ball.isValid); t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
    }
    world.afterEvents.entitySpawn.unsubscribe(sub);
    system.clearRun(watch);
    expect(!!ball && !!landed, "no elem:poison_ball was thrown");
    await test.idle(30);
    const poisonedByBurst = !!fox.getEffect("poison");
    const before = health.currentValue;
    fox.teleport(landed!);
    await test.idle(25);
    const lost = before - health.currentValue;
    const poisoned = !!fox.getEffect("poison");
    note(test, "souls-rng:poison_ball_leaves_cloud", `fox poisoned by the burst ${poisonedByBurst}; walked into the cloud 1.5 s later: poisoned ${poisoned}, lost ${lost.toFixed(1)}`);
    expect(!poisonedByBurst, "the burst reached the fox; the test can't tell the cloud from the burst");
    // The slime puddles round the landing spot poison too (no damage this soon), so the damage is what proves the cloud.
    expect(poisoned, "the lingering cloud didn't poison the fox that walked in");
    expect(lost > 0, "the lingering cloud didn't hurt the fox that walked in");
  },
  { maxTicks: 300 },
);

/** A fox hit once with `item`, then killed; what happens to a fox 2 blocks behind it. */
async function deathSpread(test: Test, item: string, row: number): Promise<{ poisoned: boolean; lost: number }> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 1, y, z: row }, `spread_${row}`, GameMode.Survival);
  player.setItem(new ItemStack(item), 0, true);
  const first = test.spawnWithoutBehaviors("minecraft:fox", { x: 3, y, z: row });
  const next = test.spawnWithoutBehaviors("minecraft:fox", { x: 8, y, z: row });
  const health = next.getComponent(EntityComponentTypes.Health)!;
  await test.idle(10);
  player.lookAtEntity(first);
  expect(player.attackEntity(first), `${item}: the attack didn't happen`);
  await test.idle(15);
  // Bring it next to the other fox and finish it off.
  first.teleport(test.worldLocation({ x: 6.5, y, z: row + 0.5 }));
  await test.idle(2);
  const before = health.currentValue;
  first.applyDamage(100);
  await test.idle(10);
  return { poisoned: !!next.getEffect("poison"), lost: before - health.currentValue };
}

// Spreading poison (2026-12-22): a mob that dies poisoned by a Poison power bursts and poisons the mobs around it.
gametest(
  "souls-rng",
  "poison_spreads_on_death",
  async (test) => {
    const [dagger, sword] = await Promise.all([deathSpread(test, "elem:poison_dagger", 3), deathSpread(test, "minecraft:iron_sword", 9)]);
    note(test, "souls-rng:poison_spreads_on_death", `after a Venom Dagger hit: neighbour poisoned ${dagger.poisoned}, lost ${dagger.lost.toFixed(1)}; after an iron sword hit: poisoned ${sword.poisoned}, lost ${sword.lost.toFixed(1)}`);
    expect(dagger.poisoned, "the fox that died poisoned didn't spread its poison to the fox next to it");
    expect(dagger.lost >= 2, `the poison burst did ${dagger.lost.toFixed(1)} damage to the neighbour; expected 2`);
    expect(!sword.poisoned && sword.lost === 0, "a fox that died without poison spread something anyway");
  },
  { maxTicks: 200 },
);


// Chain lightning (2026-12-23): the arc (5 blocks) jumps from the mob it hits to the next mob within 4, and on again.
// Foxes 3 blocks apart in a line across the arc: only the first is in the arc; the other two are reached by the chain.
gametest(
  "souls-rng",
  "lightning_arc_chains",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 2 }, "chain_caster", GameMode.Survival);
    player.setItem(new ItemStack("elem:lightning_power"), 0, true);
    const foxes = [2, 5, 8].map((z) => test.spawnWithoutBehaviors("minecraft:fox", { x: 4, y, z }));
    const start = foxes.map((p) => healthOf(p));
    await test.idle(10);
    player.lookAtEntity(foxes[0], LookDuration.Continuous);
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Lightning Power didn't start");
    await test.idle(12);
    player.stopUsingItem();
    await test.idle(5);
    const lost = foxes.map((p, i) => start[i] - (p.isValid ? healthOf(p) : 0));
    note(test, "souls-rng:lightning_arc_chains", `fox in the arc lost ${lost[0].toFixed(1)}; next fox (3 away) ${lost[1].toFixed(1)}; last fox (6 away) ${lost[2].toFixed(1)}`);
    expect(lost[0] > 0, "the arc didn't hit the fox in front; the test can't tell anything");
    expect(lost[1] > 0, "the chain didn't jump to the second fox");
    expect(lost[2] > 0, "the chain didn't jump on to the third fox");
  },
  { maxTicks: 200 },
);

/** Sneak + use Lightning Power aimed at `target`; then waits `ticks`. */
async function castStorm(test: Test, player: SimulatedPlayer, target: Entity, ticks: number): Promise<void> {
  await test.idle(10);
  player.lookAtEntity(target, LookDuration.Continuous);
  player.isSneaking = true;
  await test.idle(2);
  expect(player.useItemInSlot(0), "using Lightning Power didn't start");
  for (let t = 0; t < ticks; t++) {
    await test.idle(1);
    if (t === 3) player.stopUsingItem();
  }
}

// The special is a storm (2026-12-23): 5 strikes, the first where you look, the rest each on a mob in the storm.
// A turtle (30 health) there is struck again and again (each bolt 8; the fires they light do 1 now and then).
gametest(
  "souls-rng",
  "lightning_storm_strikes_again",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "storm_caller", GameMode.Survival);
    player.setItem(new ItemStack("elem:lightning_power"), 0, true);
    const turtle = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 6 });
    // No fire damage from the small fires the bolts light: every drop is a bolt.
    turtle.addEffect("fire_resistance", 400, { showParticles: false });
    const start = healthOf(turtle);
    const drops: number[] = [];
    let last = start;
    const home = turtle.location;
    let far = 0;
    const watch = system.runInterval(() => {
      const now = turtle.isValid ? healthOf(turtle) : 0;
      if (turtle.isValid) far = Math.max(far, flat(home, turtle.location));
      if (now < last - 0.01) drops.push(last - now);
      last = now;
    }, 1);
    await castStorm(test, player, turtle, 70);
    system.clearRun(watch);
    const lost = start - (turtle.isValid ? healthOf(turtle) : 0);
    note(test, "souls-rng:lightning_storm_strikes_again", `turtle hits ${drops.map((d) => d.toFixed(1)).join(", ")}; lost ${lost.toFixed(1)} in all; knocked up to ${far.toFixed(1)} blocks from where it stood`);
    // Bolts do 8; the small fires they light do 1 now and then, so only big drops count.
    const bolts = drops.filter((d) => d >= 4).length;
    // Every later bolt seeks a mob in the storm, and the turtle is the only one: all 5 bolts should find it.
    expect(bolts >= 4, `the turtle was struck by ${bolts} bolt(s); the storm's 5 bolts should all find the only mob in it`);
  },
  { maxTicks: 300 },
);

// Lightning charges creepers (2026-12-23), like real lightning.
gametest(
  "souls-rng",
  "lightning_charges_creepers",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "creeper_charger", GameMode.Survival);
    player.setItem(new ItemStack("elem:lightning_power"), 0, true);
    const creeper = test.spawnWithoutBehaviors("minecraft:creeper", { x: 7, y, z: 6 });
    const before = creeper.hasComponent("minecraft:is_charged");
    await castStorm(test, player, creeper, 15);
    const after = creeper.isValid && creeper.hasComponent("minecraft:is_charged");
    note(test, "souls-rng:lightning_charges_creepers", `creeper charged before ${before}, after the strike ${after}`);
    expect(!before, "the creeper was charged before the strike; the test can't tell anything");
    expect(after, "the lightning strike didn't charge the creeper");
    if (creeper.isValid) creeper.remove();
  },
  { maxTicks: 200 },
);

// ===== Nature (2026-12-23): grabbing vines, faster holder healing, the whip lash =====
// The seed ball's vines grab a fox: knocked hard a second later it stays put, and the thorns keep hurting it.
gametest(
  "souls-rng",
  "nature_vines_grab",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "vine_thrower", GameMode.Survival);
    player.setItem(new ItemStack("elem:nature_power"), 0, true);
    const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 6, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(fox, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    const before = healthOf(fox);
    expect(player.useItemInSlot(0), "using Nature Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(20);
    const afterBurst = healthOf(fox);
    const held = fox.location;
    fox.applyKnockback({ x: 2, z: 0 }, 0.6);
    await test.idle(15);
    const moved = flat(held, fox.location);
    await test.idle(50);
    const lost = before - healthOf(fox);
    note(test, "souls-rng:nature_vines_grab", `fox lost ${(before - afterBurst).toFixed(1)} from the burst, ${lost.toFixed(1)} in all after 4 s; knocked hard while grabbed it moved ${moved.toFixed(2)} blocks`);
    expect(before - afterBurst >= 3, `the seed ball's burst did ${(before - afterBurst).toFixed(1)}; expected 3`);
    expect(moved < 1, `the grabbed fox was knocked ${moved.toFixed(2)} blocks away; the vines should hold it`);
    expect(lost >= 5, `the grabbed fox lost ${lost.toFixed(1)} in 4 s; expected the burst's 3 plus thorns every second`);
  },
  { maxTicks: 200 },
);

/** A hurt player (10 health) holding `item` for 5 s: health gained. */
async function healOver(test: Test, item: string | undefined, row: number): Promise<number> {
  const player = test.spawnSimulatedPlayer({ x: 2, y: standY(test), z: row }, `heal_${row}`, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  await test.idle(5);
  const health = player.getComponent(EntityComponentTypes.Health)!;
  health.setCurrentValue(10);
  await test.idle(100);
  return health.currentValue - 10;
}

gametest(
  "souls-rng",
  "nature_holder_heals_fast",
  async (test) => {
    const [nature, none] = await Promise.all([healOver(test, "elem:nature_power", 3), healOver(test, undefined, 9)]);
    note(test, "souls-rng:nature_holder_heals_fast", `hurt to 10, 5 s later: holding Nature Power +${nature}, empty hand +${none}`);
    // Regeneration II: about 1 health every 1.25 s, so about 4 in 5 s (the old Regeneration I every 10 s: about 2).
    expect(nature >= none + 3, `holding Nature Power healed ${nature} in 5 s, an empty hand ${none}; expected at least 3 more`);
  },
  { maxTicks: 200 },
);

/** A player swings `item` (at the air, out of sword reach) at a fox 5 blocks away; what happened to the fox. */
async function lashRun(test: Test, item: string, row: number): Promise<{ lost: number; pulled: number; slow: number }> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 1, y, z: row }, `lash_${row}`, GameMode.Survival);
  player.setItem(new ItemStack(item), 0, true);
  const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 6, y, z: row });
  await test.idle(10);
  player.lookAtLocation({ x: 6.5, y: y + 0.5, z: row + 0.5 }, LookDuration.Continuous);
  await test.idle(3);
  const start = fox.location;
  const before = healthOf(fox);
  player.attack();
  let slow = 0;
  for (let t = 0; t < 20; t++) {
    await test.idle(1);
    slow = Math.max(slow, effectLevel(fox, "slowness"));
  }
  return { lost: before - healthOf(fox), pulled: start.x - fox.location.x, slow };
}

gametest(
  "souls-rng",
  "thorn_whip_lashes_far",
  async (test) => {
    const [whip, sword] = await Promise.all([lashRun(test, "elem:nature_sword", 3), lashRun(test, "minecraft:iron_sword", 9)]);
    note(test, "souls-rng:thorn_whip_lashes_far", `swung at a fox 5 blocks away: Thorn Whip-Sword lost ${whip.lost.toFixed(1)}, pulled ${whip.pulled.toFixed(2)} closer, slowness ${whip.slow}; iron sword lost ${sword.lost.toFixed(1)}, pulled ${sword.pulled.toFixed(2)}`);
    expect(sword.lost === 0, `an iron sword reached a fox 5 blocks away (lost ${sword.lost}); the test can't tell anything`);
    expect(whip.lost >= 4, `the whip lash did ${whip.lost.toFixed(1)}; expected 4`);
    expect(whip.pulled >= 1, `the whip lash pulled the fox ${whip.pulled.toFixed(2)} blocks closer; expected at least 1`);
    expect(whip.slow >= 5, `the lashed fox has slowness ${whip.slow}; expected the root (5)`);
  },
  { maxTicks: 200 },
);

// ===== Shadow (2026-12-23): the smoke withers =====
// Half a second of shadow smoke on a turtle: it gets Wither II, which keeps hurting it after the smoke stops.
gametest(
  "souls-rng",
  "shadow_smoke_withers",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "smoker", GameMode.Survival);
    player.setItem(new ItemStack("elem:shadow_power"), 0, true);
    const turtle = test.spawnWithoutBehaviors("minecraft:turtle", { x: 5, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(turtle, LookDuration.Continuous);
    expect(player.useItemInSlot(0), "using Shadow Power didn't start");
    await test.idle(12);
    player.stopUsingItem();
    await test.idle(5);
    const withered = effectLevel(turtle, "wither");
    const after = healthOf(turtle);
    await test.idle(60);
    const later = after - healthOf(turtle);
    note(test, "souls-rng:shadow_smoke_withers", `after the smoke: wither level ${withered}; lost ${later.toFixed(1)} more in the next 3 s`);
    expect(withered === 2, `the smoked turtle has wither level ${withered}, expected 2`);
    expect(later >= 2, `the turtle lost ${later.toFixed(1)} in the 3 s after the smoke stopped; expected the Wither to keep hurting it (about 1 a second)`);
  },
  { maxTicks: 200 },
);

// ===== Void (2026-12-23): stronger rift beam, endermen leave Void holders alone =====
gametest(
  "souls-rng",
  "void_stream_hits_for_three",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "rifter", GameMode.Survival);
    player.setItem(new ItemStack("elem:void_power"), 0, true);
    const turtle = test.spawnWithoutBehaviors("minecraft:turtle", { x: 5, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(turtle, LookDuration.Continuous);
    const hits: number[] = [];
    const sub = world.afterEvents.entityHurt.subscribe(({ damage, damageSource, hurtEntity }) => {
      if (hurtEntity.id === turtle.id && damageSource.damagingEntity?.id === player.id) hits.push(damage);
    });
    expect(player.useItemInSlot(0), "using Void Power didn't start");
    await test.idle(25);
    player.stopUsingItem();
    await test.idle(5);
    world.afterEvents.entityHurt.unsubscribe(sub);
    note(test, "souls-rng:void_stream_hits_for_three", `rift beam hits on the turtle: ${hits.join(", ") || "none"}`);
    expect(hits.length > 0, "the rift beam never hit the turtle");
    expect(Math.max(...hits) >= 3, `the rift beam hits did ${hits.join(", ")}; expected 3 each`);
  },
  { maxTicks: 100 },
);

/** An enderman's walk speed: 0.45 angry, 0.3 calm (vanilla enderman.json). */
const endermanSpeed = (e: Entity) => (e.isValid ? (e.getComponent(EntityComponentTypes.Movement)?.currentValue ?? 0) : 0);

// The enderman is made really angry by a hit (it then targets the player); an angry one walks at 0.45, a calm one at 0.3.
// Its own batch: a Void holder in a test running alongside could calm this one (radius 32), or this one's the others'.
gametest(
  "souls-rng",
  "void_calms_endermen",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 4, y, z: 6 }, "ender_friend", GameMode.Survival);
    player.setItem(new ItemStack("minecraft:stick"), 0, true);
    const enderman = test.spawn("minecraft:enderman", { x: 6, y, z: 6 });
    await test.idle(10);
    player.lookAtEntity(enderman);
    expect(player.attackEntity(enderman), "the hit on the enderman didn't happen");
    let angryTicks = 0;
    for (let t = 0; t < 20; t++) {
      await test.idle(1);
      if (endermanSpeed(enderman) > 0.4) angryTicks++;
    }
    // A hit enderman teleports away, now and then more than 32 blocks (measured up to 42), past the calm radius: brought
    // back beside the player (still angry), so the test is about calming one nearby.
    if (enderman.isValid) enderman.teleport(test.worldLocation({ x: 6.5, y, z: 6.5 }));
    const angryBack = endermanSpeed(enderman);
    player.setItem(new ItemStack("elem:void_power"), 0, true);
    await test.idle(12);
    const holding = endermanSpeed(enderman);
    const where = enderman.isValid ? enderman.location : player.location;
    const away = Math.hypot(where.x - player.location.x, where.y - player.location.y, where.z - player.location.z);
    note(test, "souls-rng:void_calms_endermen", `hit by an empty-handed player the enderman was angry ${angryTicks} of 20 ticks (${angryBack.toFixed(2)} when put back beside the player); 12 ticks after the player takes out Void Power it walks at ${holding.toFixed(2)}, ${away.toFixed(0)} blocks away`);
    expect(angryBack > 0.4, `the enderman was calm (${angryBack.toFixed(2)}) before the player took out Void Power; the test can't tell anything`);
    expect(angryTicks >= 15, `the hit enderman was angry only ${angryTicks} of 20 ticks; the test can't tell anything`);
    expect(holding < 0.35, `the enderman still walks at ${holding.toFixed(2)} (angry) ${away.toFixed(0)} blocks from a player holding Void Power; expected calm (0.3)`);
  },
  { maxTicks: 150, batch: "void_ender_calm" },
);

// ===== Water (2026-12-23): the tidal wave, the thrown Tide Trident =====
// The tidal wave: a wall of water rolls forward along the ground, hits every mob in its path once, sweeps it along,
// never hurts tamed pets, and leaves mobs beside its path alone.
gametest(
  "souls-rng",
  "water_wave_sweeps_mobs",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 0, y, z: 6 }, "wave_maker", GameMode.Survival);
    player.setItem(new ItemStack("elem:water_power"), 0, true);
    const owner = test.spawnSimulatedPlayer({ x: 0, y, z: 12 }, "wave_pet_owner", GameMode.Survival);
    const near = test.spawnWithoutBehaviors("minecraft:fox", { x: 4, y, z: 6 });
    const far = test.spawnWithoutBehaviors("minecraft:fox", { x: 8, y, z: 7 });
    const beside = test.spawnWithoutBehaviors("minecraft:fox", { x: 6, y, z: 11 });
    const wolf = test.spawnWithoutBehaviors("minecraft:wolf", { x: 6, y, z: 5 });
    await test.idle(2);
    wolf.getComponent(EntityComponentTypes.Tameable)?.tame(owner);
    await test.idle(10);
    expect(wolf.hasComponent("minecraft:is_tamed"), "the wolf didn't get tamed; the test can't tell anything");
    const mobs = [near, far, beside, wolf];
    const start = mobs.map((m) => m.location);
    const before = mobs.map((m) => healthOf(m));
    player.lookAtLocation({ x: 12.5, y: y + 1, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Water Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    // The wave is made of water blocks: count them while it rolls, then they all drain away.
    const waveBlocks = () => {
      let n = 0;
      for (let x = 0; x <= 12; x++) for (let z = 0; z <= 12; z++) for (let dy = 0; dy <= 4; dy++) if (test.getBlock({ x, y: y + dy, z })?.typeId === "elem:wave_water") n++;
      return n;
    };
    let most = 0;
    for (let t = 0; t < 40; t++) {
      await test.idle(1);
      if (t % 2 === 0) most = Math.max(most, waveBlocks());
    }
    await test.idle(30);
    const left = waveBlocks();
    const lost = mobs.map((m, i) => before[i]! - healthOf(m));
    const forward = mobs.map((m, i) => (m.isValid ? m.location.x - start[i]!.x : 0));
    note(
      test,
      "souls-rng:water_wave_sweeps_mobs",
      `lost / swept forward: fox 4 ahead ${lost[0]!.toFixed(1)} / ${forward[0]!.toFixed(2)}, fox 8 ahead ${lost[1]!.toFixed(1)} / ${forward[1]!.toFixed(2)}, fox beside ${lost[2]!.toFixed(1)} / ${forward[2]!.toFixed(2)}, tamed wolf ${lost[3]!.toFixed(1)}; wave water blocks: up to ${most} at once, ${left} left after`,
    );
    expect(most >= 12, `the wave was only ${most} water blocks at its biggest; expected a wall of them`);
    expect(left === 0, `${left} wave water blocks were left behind after the wave`);
    expect(lost[0]! >= 3 && lost[1]! >= 3, `the wave did ${lost[0]!.toFixed(1)} and ${lost[1]!.toFixed(1)} to the foxes in its path; expected 3 each`);
    expect(forward[0]! >= 3 && forward[1]! >= 3, `the wave swept the foxes ${forward[0]!.toFixed(2)} and ${forward[1]!.toFixed(2)} blocks forward; expected at least 3`);
    expect(lost[2] === 0 && Math.abs(forward[2]!) < 0.3, "the wave reached the fox 5 blocks to the side");
    expect(lost[3] === 0, `the wave hurt the tamed wolf (${lost[3]!.toFixed(1)})`);
  },
  { maxTicks: 200 },
);

// The Tide Trident thrown (plain use, instead of the stream, since 2026-12-23): it flies, hits the fox hard and soaks it, then flies back and is gone; the
// trident never leaves the thrower's hand.
gametest(
  "souls-rng",
  "tide_trident_throw_returns",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "trident_thrower", GameMode.Survival);
    player.setItem(new ItemStack("elem:water_trident"), 0, true);
    const fox = test.spawnWithoutBehaviors("minecraft:fox", { x: 9, y, z: 6 });
    await test.idle(10);
    const before = healthOf(fox);
    let flying: Entity | undefined;
    const sub = world.afterEvents.entitySpawn.subscribe(({ entity }) => {
      if (entity.typeId === "elem:thrown_trident") flying = entity;
    });
    let farthest = 0;
    let gone = -1;
    let slowed = 0;
    const watch = system.runInterval(() => {
      if (flying?.isValid) farthest = Math.max(farthest, flat(flying.location, player.location));
      slowed = Math.max(slowed, effectLevel(fox, "slowness"));
    }, 1);
    player.lookAtLocation({ x: 9.5, y: y + 0.5, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = false;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using the Tide Trident didn't start");
    for (let t = 0; t < 80; t++) {
      await test.idle(1);
      if (t === 3) player.stopUsingItem();
      if (flying && !flying.isValid && gone < 0) gone = t;
    }
    world.afterEvents.entitySpawn.unsubscribe(sub);
    system.clearRun(watch);
    const lost = before - healthOf(fox);
    const held = player.getComponent(EntityComponentTypes.Inventory)!.container.getItem(0)?.typeId ?? "empty";
    note(test, "souls-rng:tide_trident_throw_returns", `fox lost ${lost.toFixed(1)}, slowness ${slowed}; the trident flew ${farthest.toFixed(1)} blocks out, back after ${gone} ticks; slot 0 holds ${held}`);
    expect(!!flying, "use with the Tide Trident threw nothing (still the stream?)");
    expect(lost >= 8, `the thrown trident did ${lost.toFixed(1)} damage; expected 8`);
    expect(slowed >= 1, "the thrown trident didn't soak the fox (no Slowness)");
    expect(farthest >= 5, `the thrown trident only got ${farthest.toFixed(1)} blocks away`);
    expect(gone >= 0, "the thrown trident never came back");
    expect(held === "elem:water_trident", `the thrower's slot 0 holds ${held} after the throw`);
  },
  { maxTicks: 200 },
);

// ===== Soul (2026-12-23): wolves without a bite limit that mobs can attack, soul speed, the staff's soul blast, souls
// from kills and the giant soul wolf =====
/** Damage `player` dealt to `targets` from now until stop() (entityHurt with the player as the damager). */
function damageMeter(player: Entity, targets: Entity[]): { total: () => number; stop: () => void } {
  const ids = new Set(targets.map((t) => t.id));
  let total = 0;
  const sub = world.afterEvents.entityHurt.subscribe(({ damage, damageSource, hurtEntity }) => {
    if (damageSource.damagingEntity?.id === player.id && ids.has(hurtEntity.id)) total += damage;
  });
  return { total: () => total, stop: () => world.afterEvents.entityHurt.unsubscribe(sub) };
}

const bodiesNear = (test: Test, type: string) => test.getDimension().getEntities({ type, location: test.worldLocation({ x: 6, y: 2, z: 6 }), maxDistance: 30 });

gametest(
  "souls-rng",
  "soul_wolves_keep_biting",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 6, y, z: 2 }, "wolf_caller", GameMode.Survival);
    player.setItem(new ItemStack("elem:soul_power"), 0, true);
    const turtles = [3, 6, 9].map((x) => test.spawnWithoutBehaviors("minecraft:turtle", { x, y, z: 8 }));
    await test.idle(10);
    const meter = damageMeter(player, turtles);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Soul Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(180);
    meter.stop();
    note(test, "souls-rng:soul_wolves_keep_biting", `3 wolves did ${meter.total().toFixed(1)} to 3 turtles in 9 s (with the old 3-bite limit at most 27)`);
    expect(meter.total() > 27, `the wolves did ${meter.total().toFixed(1)}; more than 3 bites each (27) means no bite limit`);
  },
  { maxTicks: 300, batch: "soul_wolves_bite" },
);

gametest(
  "souls-rng",
  "soul_wolves_can_be_attacked",
  async (test) => {
    const y = standY(test);
    // Creative: the husk leaves the player alone and goes for the wolves (they count as iron golems).
    const player = test.spawnSimulatedPlayer({ x: 3, y, z: 6 }, "wolf_owner", GameMode.Creative);
    player.setItem(new ItemStack("elem:soul_power"), 0, true);
    // The husk stands in cobweb: each bite knocks a mob away from the wolves, and in the open the husk was pushed up to
    // 10 blocks, off the structure's edge, before it hit back, so sometimes it never did ("the husk never attacked a
    // wolf", 2026-12-23). The web stops the knockback; the husk still swings at wolves next to it.
    for (const dy of [0, 1]) test.setBlockType("minecraft:web", { x: 9, y: y + dy, z: 6 });
    const husk = test.spawn("minecraft:husk", { x: 9, y, z: 6 });
    husk.addEffect("resistance", 600, { amplifier: 4, showParticles: false }); // the wolves can't kill it
    await test.idle(10);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Soul Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(5);
    const bodies = bodiesNear(test, "elem:spirit_wolf");
    let huskHits = 0;
    let playerDamage = 0;
    const ids = new Set(bodies.map((b) => b.id));
    const sub = world.afterEvents.entityHurt.subscribe(({ damage, damageSource, hurtEntity }) => {
      if (!ids.has(hurtEntity.id)) return;
      if (damageSource.damagingEntity?.id === husk.id) huskHits++;
      if (damageSource.damagingEntity?.id === player.id) playerDamage += damage;
    });
    // A player's hit never hurts a wolf. Counted from the player's own hurt events, not the wolf's health: the husk
    // may bite the same wolf in those 2 ticks ("a player's hit hurt a wolf (16 -> 13)" was a husk bite, 2026-12-25).
    const first = bodies[0]!;
    const before = healthOf(first);
    first.applyDamage(5, { cause: EntityDamageCause.entityAttack, damagingEntity: player });
    await test.idle(2);
    const afterPlayer = healthOf(first);
    let firstHit = -1;
    for (let t = 0; t < 160 && huskHits === 0; t++) {
      await test.idle(1);
      if (huskHits > 0) firstHit = t;
    }
    world.afterEvents.entityHurt.unsubscribe(sub);
    // A wolf whose body is killed fades (its body goes).
    const living = bodies.filter((b) => b.isValid);
    living[0]?.applyDamage(100, { cause: EntityDamageCause.entityAttack, damagingEntity: husk });
    await test.idle(5);
    const left = bodiesNear(test, "elem:spirit_wolf").length;
    note(test, "souls-rng:soul_wolves_can_be_attacked", `${bodies.length} wolf bodies; a player's hit did ${playerDamage} (wolf health ${before} -> ${afterPlayer}); the husk hit a wolf ${huskHits > 0 ? `after ${firstHit} ticks` : "never"}; after one body was killed ${left} left (of ${living.length})`);
    expect(bodies.length === 3, `found ${bodies.length} wolf bodies, expected 3`);
    expect(playerDamage === 0, `a player's hit hurt a wolf by ${playerDamage} (${before} -> ${afterPlayer})`);
    expect(huskHits > 0, "the husk never attacked a wolf in 8 s");
    expect(left === living.length - 1, `after killing one wolf body ${left} are left, expected ${living.length - 1}`);
  },
  { maxTicks: 300, batch: "soul_wolves_attacked" },
);

/** A player holding `item` (or nothing) sprints forward 1 s over soul sand; how far they got. */
async function soulSandRun(test: Test, item: string | undefined, row: number): Promise<number> {
  const y = standY(test);
  const player = test.spawnSimulatedPlayer({ x: 1, y, z: row }, `soul_run_${row}`, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  await test.idle(15);
  player.lookAtLocation({ x: 12.5, y: y + 1.5, z: row + 0.5 }, LookDuration.Continuous);
  const start = player.location;
  for (let t = 0; t < 20; t++) {
    player.moveRelative(0, 1);
    await test.idle(1);
  }
  player.stopMoving();
  return player.location.x - start.x;
}

gametest(
  "souls-rng",
  "soul_speed_on_soul_sand",
  async (test) => {
    const y = standY(test);
    for (let x = 0; x <= 12; x++) for (const z of [2, 3, 4, 8, 9, 10]) test.setBlockType("minecraft:soul_sand", { x, y: y - 1, z });
    const [soul, none] = await Promise.all([soulSandRun(test, "elem:soul_power", 3), soulSandRun(test, undefined, 9)]);
    note(test, "souls-rng:soul_speed_on_soul_sand", `1 s on soul sand: holding Soul Power ${soul.toFixed(2)} blocks, empty hand ${none.toFixed(2)}`);
    expect(none > 0.3, `the empty-handed player didn't move (${none.toFixed(2)}); the test can't tell anything`);
    expect(soul >= none * 1.5, `holding Soul Power went ${soul.toFixed(2)} on soul sand, an empty hand ${none.toFixed(2)}; expected at least 1.5 times as far`);
  },
  { maxTicks: 200 },
);

gametest(
  "souls-rng",
  "soul_staff_blast",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 1, y, z: 6 }, "blaster", GameMode.Survival);
    player.setItem(new ItemStack("elem:soul_staff"), 0, true);
    const hit = test.spawnWithoutBehaviors("minecraft:turtle", { x: 10, y, z: 6 });
    const near = test.spawnWithoutBehaviors("minecraft:turtle", { x: 10, y, z: 8 });
    await test.idle(10);
    const health = player.getComponent(EntityComponentTypes.Health)!;
    health.setCurrentValue(10);
    const [a, b] = [healthOf(hit), healthOf(near)];
    player.lookAtLocation({ x: 10.5, y: y + 0.4, z: 6.5 }, LookDuration.Continuous);
    await test.idle(2);
    // A tap (plain use, not sneaking): one blast.
    expect(player.useItemInSlot(0), "using the Soul Staff didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(20);
    const lostHit = a - healthOf(hit);
    const lostNear = b - healthOf(near);
    const healed = health.currentValue - 10;
    // Holding use 2.5 s: a blast every second, at a fresh turtle straight ahead (the blasts knock it back along the same line).
    hit.remove();
    near.remove();
    const target = test.spawnWithoutBehaviors("minecraft:turtle", { x: 7, y, z: 6 });
    const blastTicks = new Set<number>();
    const sub = world.afterEvents.entityHurt.subscribe(({ damageSource, hurtEntity }) => {
      if (hurtEntity.id === target.id && damageSource.damagingEntity?.id === player.id) blastTicks.add(system.currentTick);
    });
    player.lookAtLocation({ x: 7.5, y: y + 0.4, z: 6.5 }, LookDuration.Continuous);
    await test.idle(5);
    expect(player.useItemInSlot(0), "holding use on the Soul Staff didn't start");
    await test.idle(50);
    player.stopUsingItem();
    await test.idle(25);
    world.afterEvents.entityHurt.unsubscribe(sub);
    const blasts = blastTicks.size;
    note(test, "souls-rng:soul_staff_blast", `a tap: turtle hit lost ${lostHit.toFixed(1)}, turtle 2 blocks from it ${lostNear.toFixed(1)}, the hurt thrower healed ${healed.toFixed(1)}; holding use 2.5 s: ${blasts} blasts hit`);
    expect(lostHit >= 5 && lostNear >= 5, `the soul blast did ${lostHit.toFixed(1)} and ${lostNear.toFixed(1)}; expected 5 each`);
    expect(healed >= 2, `the soul blast healed its thrower ${healed.toFixed(1)}; expected 1 per mob it hurt (2)`);
    expect(blasts >= 2, `holding use on the Soul Staff for 2.5 s hit with ${blasts} blasts; expected one a second`);
  },
  { maxTicks: 150 },
);

// Souls are saved in Souls RNG's own dynamic property, which this test pack can't read: counted by what a call makes.
gametest(
  "souls-rng",
  "soul_collect_giant_wolf",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 2, y, z: 6 }, "soul_collector", GameMode.Survival);
    player.setItem(new ItemStack("minecraft:stick"), 0, true);
    await test.idle(5);
    const kill = async (i: number) => {
      test.spawnWithoutBehaviors("minecraft:fox", { x: 4 + (i % 5), y, z: 9 + Math.floor(i / 5) }).applyDamage(100, { cause: EntityDamageCause.entityAttack, damagingEntity: player });
      await test.idle(1);
    };
    const call = async () => {
      player.isSneaking = true;
      await test.idle(2);
      expect(player.useItemInSlot(0), "using Soul Power didn't start");
      await test.idle(3);
      player.stopUsingItem();
      player.isSneaking = false;
      await test.idle(5);
      const made = `${bodiesNear(test, "elem:giant_spirit_wolf").length} giant, ${bodiesNear(test, "elem:spirit_wolf").length} pack`;
      await test.idle(40); // the 2 s cooldown
      return made;
    };
    await kill(0); // holding a stick: no soul
    player.setItem(new ItemStack("elem:soul_power"), 0, true);
    await test.idle(2);
    for (let i = 1; i <= 9; i++) await kill(i);
    const afterNine = await call();
    await kill(10);
    const afterTen = await call();
    const afterSpent = await call();
    note(test, "souls-rng:soul_collect_giant_wolf", `a stick kill, then 9 kills holding Soul: ${afterNine}; one more kill: ${afterTen}; called again: ${afterSpent}`);
    expect(afterNine === "0 giant, 3 pack", `after 9 soul kills (and a stick kill) the call made ${afterNine}; expected the pack (a stick kill gives no soul)`);
    expect(afterTen === "1 giant, 0 pack", `after the 10th soul kill the call made ${afterTen}; expected the giant wolf`);
    expect(afterSpent === "0 giant, 3 pack", `called again the souls should be used up, but it made ${afterSpent}`);
  },
  { maxTicks: 400, batch: "soul_giant" },
);

// ===== Friends (2026-12-23): villagers, iron golems and farm animals are spared like pets =====
// A tidal wave rolls through a villager, an iron golem, a cow, a sheep and a fox: only the fox (a wild mob) is hurt.
gametest(
  "souls-rng",
  "villagers_and_farm_animals_spared",
  async (test) => {
    const y = standY(test);
    const player = test.spawnSimulatedPlayer({ x: 0, y, z: 6 }, "friend_waver", GameMode.Survival);
    player.setItem(new ItemStack("elem:water_power"), 0, true);
    const kinds = ["minecraft:villager_v2", "minecraft:iron_golem", "minecraft:cow", "minecraft:sheep", "minecraft:fox"];
    const mobs = kinds.map((id, i) => test.spawnWithoutBehaviors(id, { x: 3 + i * 2, y, z: 6 }));
    await test.idle(10);
    const before = mobs.map((m) => healthOf(m));
    player.lookAtLocation({ x: 12.5, y: y + 1, z: 6.5 }, LookDuration.Continuous);
    player.isSneaking = true;
    await test.idle(2);
    expect(player.useItemInSlot(0), "using Water Power didn't start");
    await test.idle(3);
    player.stopUsingItem();
    await test.idle(40);
    const lost = mobs.map((m, i) => (m.isValid ? before[i]! - healthOf(m) : before[i]!));
    note(test, "souls-rng:villagers_and_farm_animals_spared", kinds.map((id, i) => `${id.slice(10)} lost ${lost[i]!.toFixed(1)}`).join(", "));
    expect(lost[4]! >= 3, `the wave did ${lost[4]!.toFixed(1)} to the fox; expected 3 (the test can't tell anything)`);
    for (let i = 0; i < 4; i++) expect(lost[i] === 0, `the wave hurt the ${kinds[i]!.slice(10)} (${lost[i]!.toFixed(1)}); villagers, iron golems and farm animals are friends`);
  },
  { maxTicks: 200 },
);
