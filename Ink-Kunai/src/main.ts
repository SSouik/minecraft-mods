import { ItemStack, world, type Dimension, type Entity, type Vector3 } from "@minecraft/server";

// ===== Tunables: change these and run the deploy, then /reload in game =====
const INKED_SECONDS = 4; // how long a mob hit by a kunai stays inked (slow + can't see)
const INK_SLOWNESS_LEVEL = 1; // 0 = Slowness I, 1 = Slowness II
const SPLASH_RADIUS = 2.5; // mobs this close to the hit get splashed too
const SPLASH_SECONDS = 2; // how long splashed mobs stay slowed
const SPLAT_BURSTS = 3; // more bursts = bigger ink splatter
const RETURN_CHANCE = 0.75; // chance a kunai that hits a block drops so you can pick it up
// Damage, speed and gravity live in packs/BP/entities/ink_kunai.json.

const KUNAI = "inkk:ink_kunai";
const TICKS_PER_SECOND = 20;

function isKunai(projectile: Entity): boolean {
  try {
    return projectile.typeId === KUNAI;
  } catch {
    return false; // the projectile is already gone
  }
}

function splatter(dimension: Dimension, at: Vector3): void {
  for (let i = 0; i < SPLAT_BURSTS; i++) {
    const spot = { x: at.x + (Math.random() - 0.5) * 0.4, y: at.y + Math.random() * 0.3, z: at.z + (Math.random() - 0.5) * 0.4 };
    dimension.spawnParticle("inkk:ink_splat", spot);
  }
  dimension.playSound("mob.squid.ink_squirt", at);
}

function ink(target: Entity, seconds: number, blind: boolean): void {
  try {
    target.addEffect("slowness", seconds * TICKS_PER_SECOND, { amplifier: INK_SLOWNESS_LEVEL });
    if (blind) target.addEffect("blindness", seconds * TICKS_PER_SECOND, { amplifier: 0 });
  } catch {
    // Some entities (items, boats) can't take effects.
  }
}

world.afterEvents.projectileHitEntity.subscribe((event) => {
  if (!isKunai(event.projectile)) return;
  const target = event.getEntityHit().entity;
  splatter(event.dimension, event.location);
  if (target) ink(target, INKED_SECONDS, true);

  const nearby = event.dimension.getEntities({ location: event.location, maxDistance: SPLASH_RADIUS });
  for (const other of nearby) {
    if (other.id === target?.id || other.id === event.source?.id) continue;
    if (!other.getComponent("minecraft:health")) continue;
    ink(other, SPLASH_SECONDS, false);
  }
});

world.afterEvents.projectileHitBlock.subscribe((event) => {
  const kunai = event.projectile;
  if (!isKunai(kunai)) return;
  splatter(event.dimension, event.location);

  if (Math.random() < RETURN_CHANCE) {
    const back = event.hitVector;
    const drop = { x: event.location.x - back.x * 0.3, y: event.location.y - back.y * 0.3 + 0.1, z: event.location.z - back.z * 0.3 };
    event.dimension.spawnItem(new ItemStack(KUNAI, 1), drop);
  }
  if (kunai.isValid) kunai.remove();
});
