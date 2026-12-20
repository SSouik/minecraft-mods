import { world, system, EquipmentSlot, Player, type Entity } from "@minecraft/server";

// ===== FISH POWERS! Change these numbers and see what happens =====
const COD_PUSH = 2;             // how far the Cod Sword slaps mobs back
const SALMON_LAUNCH = 0.9;      // how high the Salmon Hammer throws mobs
const PUFFER_POISON_SECONDS = 5;
const TROPICAL_SPEED_SECONDS = 4;
const SWORDFISH_DASH = 3;       // how far you dash on right-click / use
const DASH_COOLDOWN_SECONDS = 2;

// What happens when each weapon hits something
const hitPowers: Record<string, (player: Player, target: Entity) => void> = {
  "fishy:cod_sword": (player, target) => {
    const look = player.getViewDirection();
    target.applyKnockback({ x: look.x * COD_PUSH, z: look.z * COD_PUSH }, 0.3);
  },
  "fishy:salmon_hammer": (player, target) => {
    target.applyKnockback({ x: 0, z: 0 }, SALMON_LAUNCH);
  },
  "fishy:puffer_mace": (player, target) => {
    target.addEffect("poison", PUFFER_POISON_SECONDS * 20, { amplifier: 1 });
  },
  "fishy:tropical_dagger": (player) => {
    player.addEffect("speed", TROPICAL_SPEED_SECONDS * 20, { amplifier: 1 });
  },
};

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity: target }) => {
  if (!(damagingEntity instanceof Player)) return;
  const player = damagingEntity;
  const item = player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
  if (!item?.typeId.startsWith("fishy:")) return;
  try {
    player.dimension.playSound("mob.slime.small", player.location);
    hitPowers[item.typeId]?.(player, target);
  } catch {
    // Some things cannot be pushed or poisoned. That is fine.
  }
});

// Swordfish Blade: use it to dash forward
const nextDash = new Map<string, number>();
world.afterEvents.itemUse.subscribe(({ source: player, itemStack }) => {
  if (itemStack.typeId !== "fishy:swordfish_blade") return;
  if (system.currentTick < (nextDash.get(player.id) ?? 0)) return;
  nextDash.set(player.id, system.currentTick + DASH_COOLDOWN_SECONDS * 20);
  const look = player.getViewDirection();
  player.applyKnockback({ x: look.x * SWORDFISH_DASH, z: look.z * SWORDFISH_DASH }, 0.35);
  player.dimension.playSound("random.splash", player.location);
});
