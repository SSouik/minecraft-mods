// Emberwood: night raids. Ordinary monsters are not afraid of the fire: during the night waves of them
// come out of the woods 22-30 blocks from the Ember and head for the camp, a bigger wave every night.
// Raiders wander towards camp on their own (a small nudge while no player is near); at dawn the ones
// left go back into the fog.
import { world, type Dimension, type Entity } from "@minecraft/server";
import {
  RAID_BASE_SIZE,
  RAID_MAX_DISTANCE,
  RAID_MAX_SIZE,
  RAID_MIN_DISTANCE,
  RAID_MOBS,
  RAID_NUDGE_FROM,
  RAID_NUDGE_PLAYER_DISTANCE,
  RAID_NUDGE_STRENGTH,
  RAID_PER_NIGHT,
  RAID_SOUND,
  RAIDER_TAG,
} from "./config.js";
import { insideMap, spawnBand } from "./map.js";
import { fogPuff, groundSpot } from "./mossmaw.js";
import { center, dimensionOf, type Fire } from "./state.js";

/** Monsters in each wave on night n (1 = the first night). */
export function raidSize(night: number): number {
  return Math.min(RAID_MAX_SIZE, RAID_BASE_SIZE + Math.floor((night - 1) * RAID_PER_NIGHT));
}

/** A monster for night n, picked by weight from the ones allowed that night. */
function pickMob(night: number): string {
  const allowed = RAID_MOBS.filter((m) => m.fromNight <= night);
  let roll = Math.random() * allowed.reduce((sum, m) => sum + m.weight, 0);
  for (const m of allowed) {
    roll -= m.weight;
    if (roll <= 0) return m.id;
  }
  return allowed[0]?.id ?? "minecraft:zombie";
}

/** Send a wave at the camp. They come from one side of the woods, spread out a little. Returns how many came. */
export function sendWave(fire: Fire, night: number): number {
  const dim = dimensionOf(fire);
  const from = Math.random() * Math.PI * 2;
  let made = 0;
  // In the Hushwood they come out of the woods inside the edge.
  const [min, max] = spawnBand(fire, RAID_MIN_DISTANCE, RAID_MAX_DISTANCE);
  for (let i = 0; i < raidSize(night); i++) {
    for (let t = 0; t < 8; t++) {
      const a = from + (Math.random() - 0.5) * 1.2;
      const d = min + Math.random() * (max - min);
      const spot = groundSpot(dim, Math.floor(fire.x + Math.cos(a) * d), Math.floor(fire.z + Math.sin(a) * d), fire.y);
      if (!spot || !insideMap(spot, 1)) continue;
      try {
        const mob = dim.spawnEntity(pickMob(night), spot);
        mob.addTag(RAIDER_TAG);
        made++;
        break;
      } catch {
        // try another spot
      }
    }
  }
  if (made > 0)
    for (const p of world.getAllPlayers()) {
      if (p.dimension.id !== fire.dim) continue;
      p.onScreenDisplay.setActionBar("§cMonsters are coming out of the woods!");
      p.playSound(RAID_SOUND);
    }
  return made;
}

export function raiders(dim: Dimension): Entity[] {
  try {
    return dim.getEntities({ tags: [RAIDER_TAG] });
  } catch {
    return [];
  }
}

/** Raiders far from camp with no player near them drift towards the Ember. */
export function nudgeRaiders(fire: Fire): void {
  const dim = dimensionOf(fire);
  const c = center(fire);
  const players = world.getAllPlayers().filter((p) => p.dimension.id === fire.dim);
  for (const mob of raiders(dim)) {
    try {
      const dx = c.x - mob.location.x;
      const dz = c.z - mob.location.z;
      const len = Math.hypot(dx, dz);
      if (len < RAID_NUDGE_FROM) continue;
      if (players.some((p) => Math.hypot(p.location.x - mob.location.x, p.location.z - mob.location.z) < RAID_NUDGE_PLAYER_DISTANCE)) continue;
      mob.applyKnockback({ x: (dx / len) * RAID_NUDGE_STRENGTH, z: (dz / len) * RAID_NUDGE_STRENGTH }, 0.1);
    } catch {
      // gone
    }
  }
}

/** Dawn: raiders still around go back into the fog. */
export function endRaid(dim: Dimension): number {
  let n = 0;
  for (const mob of raiders(dim)) {
    try {
      fogPuff(dim, mob.location);
      mob.remove();
      n++;
    } catch {
      // gone
    }
  }
  return n;
}
