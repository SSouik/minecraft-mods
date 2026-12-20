import {
  EquipmentSlot,
  ItemStack,
  Player,
  system,
  world,
  type Dimension,
  type Entity,
  type Vector3,
} from "@minecraft/server";

// ===== NINJA TUNABLES: change these, deploy, then /reload in game =====
// Ink: slows and blinds
const INK_SECONDS = 4;
const INK_SLOWNESS_LEVEL = 1; // 0 = Slowness I, 1 = Slowness II
// Poison: poisons
const POISON_SECONDS = 5;
const POISON_LEVEL = 1; // 0 = Poison I, 1 = Poison II
// Fire: sets on fire
const FIRE_SECONDS = 4;
// Ice: freezes in place (very slow, weak) and puts out fire
const ICE_SECONDS = 3;
const ICE_SLOWNESS_LEVEL = 3;

// Katana hits use the same powers, times this (1 = same as kunai)
const KATANA_POWER = 0.75;
// Chance a kunai that hits a block drops back so you can pick it up
const KUNAI_RETURN_CHANCE = 0.75;
// Wearing all four outfit pieces gives these (0 = Level I)
const OUTFIT_SPEED_LEVEL = 0;
const OUTFIT_JUMP_LEVEL = 0;
// Damage, speed and gravity of kunai: packs/BP/entities/*_kunai.json. Katana damage: packs/BP/items/*_katana.json.

const NS = "ninja";
const TICKS = 20;

type Element = "ink" | "poison" | "fire" | "ice";

interface Power {
  sound: string;
  apply(target: Entity, strength: number): void;
}

const seconds = (s: number, strength: number) => Math.max(1, Math.round(s * strength * TICKS));

const POWERS: Record<Element, Power> = {
  ink: {
    sound: "mob.squid.ink_squirt",
    apply(target, strength) {
      target.addEffect("slowness", seconds(INK_SECONDS, strength), { amplifier: INK_SLOWNESS_LEVEL });
      target.addEffect("blindness", seconds(INK_SECONDS, strength), { amplifier: 0 });
    },
  },
  poison: {
    sound: "mob.slime.small",
    apply(target, strength) {
      target.addEffect("poison", seconds(POISON_SECONDS, strength), { amplifier: POISON_LEVEL });
    },
  },
  fire: {
    sound: "mob.ghast.fireball",
    apply(target, strength) {
      target.setOnFire(Math.max(1, Math.round(FIRE_SECONDS * strength)), true);
    },
  },
  ice: {
    sound: "random.glass",
    apply(target, strength) {
      target.extinguishFire(false);
      target.addEffect("slowness", seconds(ICE_SECONDS, strength), { amplifier: ICE_SLOWNESS_LEVEL });
      target.addEffect("weakness", seconds(ICE_SECONDS, strength), { amplifier: 0 });
    },
  },
};

// "ninja:fire_kunai" -> "fire"; anything else -> undefined
function elementOf(typeId: string, kind: "kunai" | "katana"): Element | undefined {
  const match = new RegExp(`^${NS}:(ink|poison|fire|ice)_${kind}$`).exec(typeId);
  return match ? (match[1] as Element) : undefined;
}

function safeTypeId(entity: Entity): string {
  try {
    return entity.typeId;
  } catch {
    return ""; // already gone
  }
}

function splat(dimension: Dimension, element: Element, at: Vector3): void {
  try {
    dimension.spawnParticle(`${NS}:${element}_splat`, at);
    dimension.playSound(POWERS[element].sound, at);
  } catch {
    // Location unloaded; skip the effect.
  }
}

function strike(element: Element, target: Entity, strength: number): void {
  try {
    POWERS[element].apply(target, strength);
  } catch {
    // Some entities (items, boats, minecarts) can't take effects or burn.
  }
}

// ----- Kunai: thrown -----
world.afterEvents.projectileHitEntity.subscribe((event) => {
  const element = elementOf(safeTypeId(event.projectile), "kunai");
  if (!element) return;
  const target = event.getEntityHit().entity;
  splat(event.dimension, element, event.location);
  if (target) strike(element, target, 1);
});

world.afterEvents.projectileHitBlock.subscribe((event) => {
  const kunai = event.projectile;
  const typeId = safeTypeId(kunai);
  const element = elementOf(typeId, "kunai");
  if (!element) return;
  splat(event.dimension, element, event.location);

  if (Math.random() < KUNAI_RETURN_CHANCE) {
    const back = event.hitVector;
    const drop = { x: event.location.x - back.x * 0.3, y: event.location.y - back.y * 0.3 + 0.1, z: event.location.z - back.z * 0.3 };
    event.dimension.spawnItem(new ItemStack(typeId, 1), drop);
  }
  if (kunai.isValid) kunai.remove();
});

// ----- Katana: melee -----
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  if (!(damagingEntity instanceof Player)) return;
  const held = damagingEntity.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
  const element = held ? elementOf(held.typeId, "katana") : undefined;
  if (!element) return;
  const at = { x: hitEntity.location.x, y: hitEntity.location.y + 1, z: hitEntity.location.z };
  splat(hitEntity.dimension, element, at);
  strike(element, hitEntity, KATANA_POWER);
});

// ----- Outfit: full set bonus -----
const OUTFIT: [EquipmentSlot, string][] = [
  [EquipmentSlot.Head, `${NS}:ninja_hood`],
  [EquipmentSlot.Chest, `${NS}:ninja_gi`],
  [EquipmentSlot.Legs, `${NS}:ninja_pants`],
  [EquipmentSlot.Feet, `${NS}:ninja_tabi`],
];

function wearsFullOutfit(player: Player): boolean {
  const gear = player.getComponent("minecraft:equippable");
  if (!gear) return false;
  return OUTFIT.every(([slot, id]) => gear.getEquipment(slot)?.typeId === id);
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    if (!wearsFullOutfit(player)) continue;
    // Refreshed every second, lasts 3 seconds, so it fades soon after taking a piece off.
    player.addEffect("speed", 3 * TICKS, { amplifier: OUTFIT_SPEED_LEVEL, showParticles: false });
    player.addEffect("jump_boost", 3 * TICKS, { amplifier: OUTFIT_JUMP_LEVEL, showParticles: false });
  }
}, TICKS);
