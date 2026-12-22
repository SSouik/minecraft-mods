// Souls RNG behaviour with simulated players.
import { EntityComponentTypes, GameMode, ItemStack, Vector3 } from "@minecraft/server";
import { Test } from "@minecraft/server-gametest";
import { expect, gametest, note } from "./harness.js";

const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** A player holding `item` hits a pig (no AI, so it doesn't walk) once; how far the hit moves the pig. */
async function hitDistance(test: Test, item: string, row: number): Promise<number> {
  const player = test.spawnSimulatedPlayer({ x: 3, y: 1, z: row }, `hit_${row}`, GameMode.Survival);
  player.setItem(new ItemStack(item), 0, true);
  const pig = test.spawnWithoutBehaviors("minecraft:pig", { x: 5, y: 1, z: row });
  await test.idle(10);
  player.lookAtEntity(pig);
  const start = pig.location;
  expect(player.attackEntity(pig), `${item}: the attack didn't happen`);
  await test.idle(20);
  return flat(start, pig.location);
}

gametest(
  "souls-rng",
  "wind_glaive_blows_mobs_away",
  async (test) => {
    const sword = await hitDistance(test, "minecraft:iron_sword", 2);
    const glaive = await hitDistance(test, "elem:wind_glaive", 8);
    note(test, "souls-rng:wind_glaive_blows_mobs_away", `iron sword ${sword.toFixed(2)} blocks, Wind Glaive ${glaive.toFixed(2)} blocks`);
    // Measured 2026-12-21 (BDS 1.26.71.1, deterministic): sword 1.22, glaive 1.58. Without the gust the two are equal.
    expect(glaive > sword + 0.2, `the Wind Glaive pushed ${glaive.toFixed(2)} blocks, a plain sword ${sword.toFixed(2)}; expected at least 0.2 more`);
  },
  { maxTicks: 200 },
);

/** A survival player holding `item` (or nothing) drops from 12 blocks up; health lost on landing. */
async function fallDamage(test: Test, item: string | undefined, column: number): Promise<number> {
  const player = test.spawnSimulatedPlayer({ x: column, y: 1, z: 6 }, `fall_${column}`, GameMode.Survival);
  if (item) player.setItem(new ItemStack(item), 0, true);
  await test.idle(15);
  const health = player.getComponent(EntityComponentTypes.Health)!;
  const before = health.currentValue;
  player.teleport(test.worldLocation({ x: column + 0.5, y: 13, z: 6.5 }));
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
