import { EntityDamageCause, EquipmentSlot, MolangVariableMap, Player, system, world, type Block, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { blockEffects, changeBlocks, ICE_SPIKE, putOutFire } from "../core/blocks.js";
import { add, canHurt, douse, effect, hurt, NOT_TARGETS, NS, playAt, push, safe, scale, STREAM_BLOCK_RADIUS, sub, TICKS } from "../core/helpers.js";
import { elementOfItemId } from "../core/items.js";
import type { Element } from "../core/types.js";

// ===== ICE TUNABLES =====
// Ice, not snow (reworked 2026-12-21): a stream of ice shards, a thrown icicle that shatters, frozen-looking mobs.
/** Ice shard stream: damage per hit (freezing), and Slowness on the mobs it touches. Level 3 = very slow. */
const ICE_STREAM_DAMAGE = 1;
const ICE_STREAM_SLOW_SECONDS = 3;
const ICE_STREAM_SLOW_LEVEL = 3;
/** Ice spikes (sneak + use, since 2026-12-23; was a thrown icicle): a line of spikes bursts out of the ground, starting
 *  at your feet and running the way you look, one after another. Each mob a spike bursts under is hurt once, frozen
 *  (Slowness, ice shell, Weakness) and tossed up. */
const ICE_SPIKE_DISTANCE = 10;
/** Blocks between spikes along the line, and ticks between one spike and the next (1 = 20 blocks a second at spacing 1). */
const ICE_SPIKE_SPACING = 1;
const ICE_SPIKE_EVERY_TICKS = 1;
/** A mob this close to the line (blocks, sideways) and near a new spike gets hit. */
const ICE_SPIKE_HIT_HALF_WIDTH = 1.2;
const ICE_SPIKE_DAMAGE = 4;
const ICE_SPIKE_TOSS = 0.7;
const ICE_SPIKE_COOLDOWN_SECONDS = 1.5;
/** How the line follows the ground: up a step of at most this many blocks, down a drop of at most this many. */
const ICE_SPIKE_STEP_UP = 1;
const ICE_SPIKE_STEP_DOWN = 3;
/** The spike blocks (elem:ice_spike): grow a stage every ICE_SPIKE_GROW_TICKS (3 stages), shatter after this long. */
const ICE_SPIKE_GROW_TICKS = 1;
const ICE_SPIKE_LIFE_TICKS = 30;
/** Every other spike gets a smaller one beside it (this far to the side), so the line looks jagged. */
const ICE_SPIKE_SIDE_OFFSET = 1;
/** Freeze on the mobs hit (also used by the ice shell). */
const ICE_BALL_SLOW_SECONDS = 4;
const ICE_BALL_SLOW_LEVEL = 4;
const ICE_BALL_WEAKNESS_SECONDS = 4;
/** Mobs the icicle hits look frozen: a shell of ice crystals shows on them every this many ticks while they are slowed. */
const ICE_SHELL_EVERY_TICKS = 10;
/** Shatter sounds (volume, pitch). */
const ICE_SHATTER_VOLUME = 1;
const ICE_SHATTER_PITCH = 1.2;
// --- Icicle Spear hit (Element.weaponHit): the mob freezes ---
/** Slowness on the mob hit (level 4 = nearly frozen still), seconds; it shows the ice shell meanwhile. */
const ICE_SPEAR_FREEZE_SECONDS = 2.5;
const ICE_SPEAR_FREEZE_LEVEL = 4;
/** The crack of ice on a hit (volume, pitch). */
const ICE_SPEAR_SOUND_VOLUME = 0.8;
const ICE_SPEAR_SOUND_PITCH = 1.4;
// --- While holding Ice (power or spear) ---
/** Frost walking: still water round your feet freezes into frosted ice (melts back by itself) while you walk on it,
 *  like Frost Walker boots. Radius in blocks, checked every FROST_WALK_EVERY_TICKS. */
const FROST_WALK_RADIUS = 2.5;
const FROST_WALK_EVERY_TICKS = 2;
/** Skating: Speed on ice and snow (level 2), topped up every half second while you stand on them. */
const ICE_SKATE_SPEED_LEVEL = 2;
/** true = no freezing damage (powder snow, the cold) while holding Ice. */
const ICE_NO_FREEZE_DAMAGE = true;
// --- Block effects (rule "blockeffects", always on) ---
/** Ice: most blocks one stream hit changes (still water -> frosted ice, fire out). */
const ICE_STREAM_BLOCKS_MAX = 2;
/** Each spike: radius and most blocks changed round its foot (water -> frosted ice, fire out). */
const ICE_SPIKE_BLOCK_RADIUS = 1.5;
const ICE_SPIKE_BLOCKS_MAX = 4;

// ===== ice block effects =====
/** Ice: still surface water -> frosted ice (melts back by itself, like Frost Walker), fires out. No snow. */
function iceBlock(block: Block): boolean {
  if (putOutFire(block)) return true;
  if (block.typeId === "minecraft:water" && block.permutation.getState("liquid_depth") === 0 && block.above()?.isAir) {
    block.setType("minecraft:frosted_ice");
    return true;
  }
  return false;
}

// ===== frozen look =====
/** A shell of ice crystals on a mob's box, renewed while it is slowed (particle elem:ice_shell). */
function iceShell(target: Entity, seconds = ICE_BALL_SLOW_SECONDS): void {
  const times = Math.max(1, Math.floor((seconds * TICKS) / ICE_SHELL_EVERY_TICKS));
  for (let i = 0; i < times; i++)
    system.runTimeout(
      () =>
        safe("ice shell", () => {
          if (!target.isValid) return;
          let w = 0.35;
          let h = 0.9;
          try {
            const { extent } = target.getAABB();
            w = Math.max(extent.x, extent.z) + 0.05;
            h = extent.y;
          } catch {
            // No box: a player-sized shell.
          }
          const vars = new MolangVariableMap();
          vars.setFloat("variable.shell_w", w);
          vars.setFloat("variable.shell_h", h);
          target.dimension.spawnParticle(`${NS}:ice_shell`, target.location, vars);
        }),
      i * ICE_SHELL_EVERY_TICKS,
    );
}

// ===== ice spikes (the special) =====
/** Named ticks on a spike block: grow to stage 1, to stage 2 (its own names, so one never replaces the other), shatter. */
const SPIKE_GROW_TICKS = [`${NS}:grow1`, `${NS}:grow2`];
const SPIKE_SHATTER_TICK = `${NS}:shatter`;

/** The top of the ground (y) under `at`, searching down `depth` blocks; undefined over a drop or the void. */
function groundUnder(dim: Dimension, at: Vector3, depth: number): number | undefined {
  const hit = dim.getBlockFromRay(at, { x: 0, y: -1, z: 0 }, { maxDistance: depth, includeLiquidBlocks: true, includePassableBlocks: false });
  if (!hit || hit.block.typeId === ICE_SPIKE) return undefined;
  // The top of the block hit (faceLocation.y came back 0 for a top face on BDS, 2026-12-23: not used).
  return hit.block.location.y + 1;
}

/** A spike block in the air block at `at` (nothing if it isn't air): it grows, then shatters by itself. */
function placeSpike(dim: Dimension, at: Vector3): void {
  const block = dim.getBlock({ x: at.x, y: Math.floor(at.y + 0.01), z: at.z });
  if (!block?.isAir) return;
  block.setType(ICE_SPIKE);
  SPIKE_GROW_TICKS.forEach((name, i) => block.scheduleNamedTick(name, (i + 1) * ICE_SPIKE_GROW_TICKS));
  block.scheduleNamedTick(SPIKE_SHATTER_TICK, ICE_SPIKE_LIFE_TICKS);
}

/** Shatters a spike block: shards and the crack of ice. */
function shatterSpike(block: Block): void {
  const at = { x: block.location.x + 0.5, y: block.location.y + 0.8, z: block.location.z + 0.5 };
  block.setType("minecraft:air");
  safe("ice spike shards", () => block.dimension.spawnParticle(`${NS}:ice_shards`, at));
  playAt(block.dimension, "random.glass", at, 0.35, 1.5);
}

/** Sneak + use: spikes burst up one after another from your feet along the ground the way you look, up a step and
 *  down a drop, until ICE_SPIKE_DISTANCE or a wall. */
function iceSpikes(player: Player): void {
  const look = player.getViewDirection();
  const flat = Math.hypot(look.x, look.z);
  const f = flat > 0.01 ? { x: look.x / flat, y: 0, z: look.z / flat } : { x: 0, y: 0, z: 1 };
  const side = { x: -f.z, y: 0, z: f.x };
  const dim = player.dimension;
  const hit = new Set<string>();
  const start = player.location;
  let ground = start.y;
  let step = 0;
  playAt(dim, "block.ice.break", player.location, 1, 0.7);
  playAt(dim, "mob.player.hurt_freeze", player.location, 0.8, 0.8);
  const run = system.runInterval(() => {
    safe("ice spikes", () => {
      step++;
      const d = step * ICE_SPIKE_SPACING;
      const base = { x: start.x + f.x * d, y: ground, z: start.z + f.z * d };
      // follow the ground: from a step up above, look down past a drop
      const floor = groundUnder(dim, add(base, { x: 0, y: ICE_SPIKE_STEP_UP + 0.5, z: 0 }), ICE_SPIKE_STEP_UP + 0.5 + ICE_SPIKE_STEP_DOWN);
      if (floor === undefined || floor > ground + ICE_SPIKE_STEP_UP + 0.01 || d > ICE_SPIKE_DISTANCE) {
        system.clearRun(run);
        return;
      }
      ground = floor;
      const foot = { x: base.x, y: ground, z: base.z };
          blockEffects("ice spike", () => {
        placeSpike(dim, foot);
        if (step % 2 === 0) {
          const off = add(foot, scale(side, (step % 4 === 0 ? 1 : -1) * ICE_SPIKE_SIDE_OFFSET));
          const sideFloor = groundUnder(dim, add(off, { x: 0, y: 1.5, z: 0 }), 3);
          if (sideFloor !== undefined && Math.abs(sideFloor - ground) <= 1.01) placeSpike(dim, { x: off.x, y: sideFloor, z: off.z });
        }
        changeBlocks(dim, foot, ICE_SPIKE_BLOCK_RADIUS, ICE_SPIKE_BLOCKS_MAX, false, iceBlock);
      });
      const burst = add(foot, { x: 0, y: 0.6, z: 0 });
      dim.spawnParticle(`${NS}:ice_shards`, burst);
      dim.spawnParticle(`${NS}:ice_burst`, burst);
      playAt(dim, "random.glass", burst, 0.5, 1.8 - Math.min(0.6, step * 0.05));
      // mobs at this spike: hurt once, frozen, tossed up
      for (const target of dim.getEntities({ location: burst, maxDistance: ICE_SPIKE_SPACING + ICE_SPIKE_HIT_HALF_WIDTH + 1, ...NOT_TARGETS })) {
        if (!target.isValid || target.id === player.id || hit.has(target.id)) continue;
        const rel = sub(target.location, foot);
        const along = rel.x * f.x + rel.z * f.z;
        const across = Math.abs(rel.x * side.x + rel.z * side.z);
        if (Math.abs(along) > ICE_SPIKE_SPACING * 0.75 || across > ICE_SPIKE_HIT_HALF_WIDTH || rel.y < -1 || rel.y > 2.5) continue;
        hit.add(target.id);
        douse(target);
        if (!canHurt(target, player.isValid ? player : undefined)) continue;
        hurt(target, player.isValid ? player : undefined, ICE_SPIKE_DAMAGE, EntityDamageCause.freezing);
        effect(target, "slowness", ICE_BALL_SLOW_SECONDS, ICE_BALL_SLOW_LEVEL);
        effect(target, "weakness", ICE_BALL_WEAKNESS_SECONDS);
        push(target, f, 0, ICE_SPIKE_TOSS);
        if (target.isValid) iceShell(target);
        playAt(dim, "mob.player.hurt_freeze", burst, 1, 1.1);
      }
    });
  }, ICE_SPIKE_EVERY_TICKS);
}

// ===== Icicle Spear hit =====
/** A melee hit with the Icicle Spear: the mob freezes (very slow, in an ice shell) with a crack of ice. */
function spearFreeze(target: Entity): void {
  effect(target, "slowness", ICE_SPEAR_FREEZE_SECONDS, ICE_SPEAR_FREEZE_LEVEL);
  douse(target);
  if (!target.isValid) return;
  iceShell(target, ICE_SPEAR_FREEZE_SECONDS);
  const at = { x: target.location.x, y: target.location.y + 0.8, z: target.location.z };
  safe("icicle spear shards", () => target.dimension.spawnParticle(`${NS}:ice_shards`, at));
  playAt(target.dimension, "random.glass", at, ICE_SPEAR_SOUND_VOLUME, ICE_SPEAR_SOUND_PITCH);
  playAt(target.dimension, "mob.player.hurt_freeze", at, ICE_SPEAR_SOUND_VOLUME * 0.6, 1.2);
}

// ===== holding Ice: frost walking, skating, no freezing =====
const ICE_FLOOR = new Set(["ice", "packed_ice", "blue_ice", "frosted_ice", "snow", "snow_layer", "powder_snow"].map((id) => `minecraft:${id}`));

function holdsIce(player: Player): boolean {
  try {
    return elementOfItemId(player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId) === "ice";
  } catch {
    return false;
  }
}

/** Still surface water in a disc under the player's feet -> frosted ice; frosted ice there starts melting again from fresh. */
function frostWalk(player: Player): void {
  if (!player.isOnGround) return;
  const dim = player.dimension;
  const { x, z } = player.location;
  const y = Math.floor(player.location.y + 0.01) - 1;
  const r = Math.ceil(FROST_WALK_RADIUS);
  for (let dx = -r; dx <= r; dx++)
    for (let dz = -r; dz <= r; dz++) {
      const bx = Math.floor(x) + dx;
      const bz = Math.floor(z) + dz;
      if (Math.hypot(bx + 0.5 - x, bz + 0.5 - z) > FROST_WALK_RADIUS) continue;
      const block = dim.getBlock({ x: bx, y, z: bz });
      if (!block || !block.above()?.isAir) continue;
      if (block.typeId === "minecraft:frosted_ice" || (block.typeId === "minecraft:water" && block.permutation.getState("liquid_depth") === 0)) block.setType("minecraft:frosted_ice");
    }
}

/** On ice or snow (the block under the feet, or snow layers / powder snow at them): Speed. */
function skate(player: Player): void {
  const dim = player.dimension;
  const { x, y, z } = player.location;
  const at = dim.getBlock({ x, y: y + 0.01, z })?.typeId;
  const under = dim.getBlock({ x, y: y - 0.5, z })?.typeId;
  if ((at && ICE_FLOOR.has(at)) || (under && ICE_FLOOR.has(under))) player.addEffect("speed", 20, { amplifier: ICE_SKATE_SPEED_LEVEL - 1, showParticles: false });
}

// ===== the element =====
export const ice: Element = {
  label: "§bIce",
  streamParticle: `${NS}:frost_stream`,
  streamExtraParticle: `${NS}:frost_mist`,
  // Sound ids checked in vendor/bedrock-samples/resource_pack/sounds/sound_definitions.json (1.26.70).
  streamStartSound: "block.ice.place",
  streamSound: "block.ice.hit",
  streamHit(target, player) {
    hurt(target, player, ICE_STREAM_DAMAGE, EntityDamageCause.freezing);
    effect(target, "slowness", ICE_STREAM_SLOW_SECONDS, ICE_STREAM_SLOW_LEVEL);
    douse(target);
  },
  streamFriendly: (target) => douse(target),
  streamBlocks: (dim, at) => changeBlocks(dim, at, STREAM_BLOCK_RADIUS, ICE_STREAM_BLOCKS_MAX, false, iceBlock),
  handParticle: `${NS}:hand_ice`,
  flyParticle: `${NS}:fly_ice`,
  trailParticle: `${NS}:frost_trail`,
  flySound: "block.ice.step",
  // The Icicle Spear (packs/BP/items/ice_spear.json): a real spear made of ice that also gives every Ice power.
  weapon: `${NS}:ice_spear`,
  weaponHit: spearFreeze,
  holderTick: (player) => safe("ice skating", () => skate(player)),
  onStartup({ blockComponentRegistry }) {
    // The special's spike blocks grow and shatter by themselves.
    blockComponentRegistry.registerCustomComponent(ICE_SPIKE, {
      // Backup (placed by /setblock, left from before a /reload, or the tick got lost): shatter now.
      onTick: ({ block }) =>
        safe("ice spike", () => {
          if (block.getScheduledNamedTickCount() === 0) shatterSpike(block);
        }),
      onNamedTick: (event) =>
        safe("ice spike growing", () => {
          const block = event.block;
          if (block.typeId !== ICE_SPIKE) return;
          if (event.name === SPIKE_SHATTER_TICK) shatterSpike(block);
          else {
            const stage = SPIKE_GROW_TICKS.indexOf(event.name) + 1;
            if (stage > 0) block.setPermutation(block.permutation.withState("elem:grow" as never, stage as never));
          }
        }),
    });
    system.runInterval(() => {
      for (const player of world.getAllPlayers()) if (holdsIce(player)) safe("frost walk", () => frostWalk(player));
    }, FROST_WALK_EVERY_TICKS);
    if (ICE_NO_FREEZE_DAMAGE)
      world.beforeEvents.entityHurt.subscribe(
        (event) => {
          if (event.hurtEntity instanceof Player && holdsIce(event.hurtEntity)) event.cancel = true;
        },
        { allowedDamageCauses: [EntityDamageCause.freezing], entityFilter: { type: "minecraft:player" } },
      );
  },
  special: { cooldownSeconds: ICE_SPIKE_COOLDOWN_SECONDS, cast: (player) => iceSpikes(player) },
};
