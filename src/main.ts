import { system, type Player } from "@minecraft/server";

const FORWARD_STRENGTH = 1.5;
const UP_STRENGTH = 0.9;
const COOLDOWN_TICKS = 30; // 20 ticks = 1 second
const SLOW_FALL_TICKS = 80;

const readyAtTick = new Map<string, number>();

function leap(player: Player): void {
  if (system.currentTick < (readyAtTick.get(player.id) ?? 0)) return;
  readyAtTick.set(player.id, system.currentTick + COOLDOWN_TICKS);

  const look = player.getViewDirection();
  player.applyKnockback(
    { x: look.x * FORWARD_STRENGTH, z: look.z * FORWARD_STRENGTH },
    UP_STRENGTH,
  );
  player.addEffect("slow_falling", SLOW_FALL_TICKS, { showParticles: false });
  player.dimension.playSound("mob.enderdragon.flap", player.location);
}

// Links the "starter:leap" component in items/leap_wand.json to the code above.
system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent("starter:leap", {
    onUse: ({ source }) => leap(source),
  });
});
