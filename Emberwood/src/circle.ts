// Emberwood: the safe circle. While an Ember burns, the Mossmaw is pushed out of its radius and never
// appears inside it. A torch in hand keeps it a few blocks away, and a hit with a torch scares it off.
// Other monsters are not afraid of the fire: they raid the camp at night (raid.ts).
import { EntityComponentTypes, EquipmentSlot, world, type Entity, type EntityEquippableComponent, type Vector3 } from "@minecraft/server";
import { MOSSMAW, PUSH_LIFT, PUSH_STRENGTH, RING_POINTS, SAFE_RING_PARTICLE, TORCH_BUBBLE_RADIUS, TORCH_SCARE_LIFT, TORCH_SCARE_STRENGTH } from "./config.js";
import { center, dimensionOf, fires, radiusOf, type Fire } from "./state.js";

const AFRAID = { type: MOSSMAW };

/** Push an entity away from a point, horizontally. */
function pushAway(entity: Entity, from: Vector3, strength = PUSH_STRENGTH, lift = PUSH_LIFT): void {
  let dx = entity.location.x - from.x;
  let dz = entity.location.z - from.z;
  let len = Math.hypot(dx, dz);
  if (len < 0.05) {
    const a = Math.random() * Math.PI * 2;
    dx = Math.cos(a);
    dz = Math.sin(a);
    len = 1;
  }
  entity.applyKnockback({ x: (dx / len) * strength, z: (dz / len) * strength }, lift);
}

/** A Mossmaw inside a lit circle is pushed outwards. */
export function pushOut(): void {
  for (const fire of fires.values()) {
    if (!fire.lit) continue;
    const at = center(fire);
    let mobs: Entity[];
    try {
      mobs = dimensionOf(fire).getEntities({ ...AFRAID, location: at, maxDistance: radiusOf(fire) });
    } catch {
      continue;
    }
    for (const mob of mobs)
      try {
        pushAway(mob, at);
      } catch {
        // gone
      }
  }
}

/** The lit fire whose circle covers this spot, if any. */
export function litCircleAt(dimensionId: string, at: Vector3): Fire | undefined {
  for (const fire of fires.values()) {
    if (!fire.lit || fire.dim !== dimensionId) continue;
    const c = center(fire);
    const r = radiusOf(fire);
    if (Math.abs(at.y - c.y) <= r && Math.hypot(at.x - c.x, at.z - c.z) <= r) return fire;
  }
  return undefined;
}

/** A Mossmaw that appears inside a lit circle (a spawn egg, a command) is taken away at once. */
export function removeIfInside(entity: Entity): void {
  if (!entity.isValid || entity.typeId !== MOSSMAW) return;
  if (litCircleAt(entity.dimension.id, entity.location)) entity.remove();
}

const LIGHTS = /(torch|lantern)$/;
export function holdsLight(player: { getComponent(id: string): unknown }): boolean {
  const eq = player.getComponent(EntityComponentTypes.Equippable) as EntityEquippableComponent | undefined;
  if (!eq) return false;
  for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
    const id = eq.getEquipment(slot)?.typeId;
    if (id && LIGHTS.test(id) && !id.includes("unlit")) return true;
  }
  return false;
}

/** A player holding a torch or lantern keeps the Mossmaw out of a small bubble. */
export function torchBubbles(): void {
  for (const player of world.getAllPlayers()) {
    if (!holdsLight(player)) continue;
    let near: Entity[];
    try {
      near = player.dimension.getEntities({ type: MOSSMAW, location: player.location, maxDistance: TORCH_BUBBLE_RADIUS });
    } catch {
      continue;
    }
    for (const m of near)
      try {
        pushAway(m, player.location);
      } catch {
        // gone
      }
  }
}

/** A Mossmaw hit by someone holding a light is scared off: thrown back hard. */
export function torchScare(mossmaw: Entity, from: Vector3): void {
  pushAway(mossmaw, from, TORCH_SCARE_STRENGTH, TORCH_SCARE_LIFT);
}

// Ring sparks march round the edge with the golden angle, so a few per pulse cover it evenly.
let ringStep = 0;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export function ringParticles(): void {
  for (const fire of fires.values()) {
    if (!fire.lit) continue;
    const dim = dimensionOf(fire);
    const c = center(fire);
    const r = radiusOf(fire);
    for (let i = 0; i < RING_POINTS; i++) {
      const a = (ringStep + i) * GOLDEN;
      try {
        dim.spawnParticle(SAFE_RING_PARTICLE, { x: c.x + Math.cos(a) * r, y: c.y, z: c.z + Math.sin(a) * r });
      } catch {
        break; // unloaded, or the particle isn't there yet
      }
    }
  }
  ringStep += RING_POINTS;
}
