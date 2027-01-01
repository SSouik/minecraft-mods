// Emberwood: the Mossmaw. One comes out of the forest at nightfall, 30-45 blocks from the Ember, and
// goes back into the fog at dawn. It can't be hurt; light and fire scare it. A bit faster every few nights.
import { world, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import {
  FOG_PUFF_PARTICLE,
  MOSSMAW,
  MOSSMAW_COUNT,
  MOSSMAW_MAX_DISTANCE,
  MOSSMAW_MAX_SPEED_LEVEL,
  MOSSMAW_MIN_DISTANCE,
  MOSSMAW_MIN_PLAYER_DISTANCE,
  MOSSMAW_NIGHTS_PER_SPEED,
  MOSSMAW_SPAWN_TRIES,
  NIGHT_TICKS,
} from "./config.js";
import { litCircleAt } from "./circle.js";
import { insideMap, spawnBand } from "./map.js";
import { center, dimensionOf, type Fire } from "./state.js";

/** How many Mossmaws come out on a night: always MOSSMAW_COUNT (one). */
export function mossmawCount(): number {
  return MOSSMAW_COUNT;
}

/** Speed effect level on night n (0 = none). */
export function mossmawSpeed(night: number): number {
  return Math.min(MOSSMAW_MAX_SPEED_LEVEL, Math.floor((night - 1) / MOSSMAW_NIGHTS_PER_SPEED));
}

export function fogPuff(dim: Dimension, at: Vector3): void {
  try {
    dim.spawnParticle(FOG_PUFF_PARTICLE, { x: at.x, y: at.y + 1.2, z: at.z });
  } catch {
    // unloaded or no particle
  }
}

function isGround(typeId: string): boolean {
  return !/air|water|lava|leaves|log|fire|ember:/.test(typeId);
}

/** A spot on the ground (not on the leaves), with room for a 3-block-tall body, or undefined. */
export function groundSpot(dim: Dimension, x: number, z: number, nearY: number): Vector3 | undefined {
  for (let y = nearY + 12; y >= nearY - 12; y--) {
    try {
      const block = dim.getBlock({ x, y, z });
      if (!block) return undefined; // not loaded
      if (!block.isAir) continue;
      const below = block.below();
      if (!below || !isGround(below.typeId) || below.isLiquid) continue;
      if (!block.above()?.isAir || !block.above(2)?.isAir) continue;
      return { x: x + 0.5, y, z: z + 0.5 };
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function mossmawsNear(fire: Fire): Entity[] {
  try {
    return dimensionOf(fire).getEntities({ type: MOSSMAW, location: center(fire), maxDistance: MOSSMAW_MAX_DISTANCE * 2 });
  } catch {
    return [];
  }
}

/** Bring the Mossmaws round this fire up to the night's count. Returns how many came out. */
export function spawnMossmaws(fire: Fire, night: number): number {
  const dim = dimensionOf(fire);
  const want = mossmawCount() - mossmawsNear(fire).length;
  const players = world.getAllPlayers().filter((p) => p.dimension.id === fire.dim);
  let made = 0;
  // In the Hushwood it comes out of the woods inside the edge.
  const [min, max] = spawnBand(fire, MOSSMAW_MIN_DISTANCE, MOSSMAW_MAX_DISTANCE);
  for (let i = 0; i < want; i++) {
    for (let t = 0; t < MOSSMAW_SPAWN_TRIES; t++) {
      const a = Math.random() * Math.PI * 2;
      const d = min + Math.random() * (max - min);
      const spot = groundSpot(dim, Math.floor(fire.x + Math.cos(a) * d), Math.floor(fire.z + Math.sin(a) * d), fire.y);
      if (!spot || litCircleAt(fire.dim, spot) || !insideMap(spot, 1)) continue;
      if (players.some((p) => Math.hypot(p.location.x - spot.x, p.location.z - spot.z) < MOSSMAW_MIN_PLAYER_DISTANCE)) continue;
      try {
        const m = dim.spawnEntity(MOSSMAW, spot);
        const speed = mossmawSpeed(night);
        if (speed > 0) m.addEffect("speed", NIGHT_TICKS + 200, { amplifier: speed - 1, showParticles: false });
        fogPuff(dim, spot);
        made++;
        break;
      } catch {
        // try another spot
      }
    }
  }
  return made;
}

/** Dawn: every Mossmaw in the dimension goes back into the fog. */
export function removeMossmaws(dim: Dimension): number {
  let n = 0;
  for (const m of dim.getEntities({ type: MOSSMAW })) {
    fogPuff(dim, m.location);
    m.remove();
    n++;
  }
  return n;
}
