import type { Block, Dimension, Direction, Entity, Player, StartupEvent, Vector3 } from "@minecraft/server";

// ===== The shape of an element. Each element is one file in src/elements/ exporting an Element. =====
export type BlockHit = { block: Block; face: Direction };

/** Sneak + use that throws a ball (fire, ice, wind, poison, water). */
export interface ProjectileSpecial {
  /** The projectile entity (packs/BP/entities), its trail particle and launch sound. */
  projectile: string;
  projectileTrail: string;
  launchSound: string;
  /** Blocks per tick (default FIREBALL_SPEED) and seconds between shots (default FIREBALL_COOLDOWN_SECONDS), both in main.ts. */
  speed?: number;
  cooldownSeconds?: number;
  /** What happens where the projectile lands. `block` is set when it hit a block. */
  impact(dimension: Dimension, at: Vector3, source: Entity | undefined, block?: BlockHit): void;
}

/** Sneak + use that happens at once, without a projectile (lightning). */
export interface InstantSpecial {
  cooldownSeconds?: number;
  /** Does the whole special. `origin` / `dir`: the hand and the look direction. */
  cast(player: Player, origin: Vector3, dir: Vector3): void;
}

export interface Element {
  /** Name shown on the heat bar, with a § colour code. */
  label: string;
  /** Particles sprayed from the hand every tick (they read variable.stream.speed / direction_*). Also the flying jet. */
  streamParticle: string;
  /** Extra particles near the end of the stream every few ticks (smoke, steam...). */
  streamExtraParticle?: string;
  /** Reach of the stream in blocks (default STREAM_RANGE in main.ts). */
  streamRange?: number;
  streamStartSound: string;
  streamSound: string;
  /** Does the stream's damage/effect to one target (only targets canHurt allows). */
  streamHit(target: Entity, player: Player): void;
  /** Optional harmless touch for anyone else in the stream (players, pets), e.g. putting out fire. */
  streamFriendly?(target: Entity, player: Player): void;
  /** Optional block effect where the stream hits a block (world setting "blockeffects"); `at` = just in front of the hit face. */
  streamBlocks?(dimension: Dimension, at: Vector3): void;
  /** Small particle puffed at the hands while the power is held (HAND_FLAMES). */
  handParticle?: string;
  /** Extra particle at the hands, e.g. the see-through middle of the water ball. */
  handCoreParticle?: string;
  /** true = hand particles get variable.spin (turns with time), so a ball keeps spinning smoothly. */
  handSpin?: boolean;
  /** Cloud around the body while flying (ice shards, bubbles, sparks...). */
  flyParticle?: string;
  /** Particle left on the ground (or in the air) behind a moving holder (FIRE_TRAIL). */
  trailParticle?: string;
  /** Sound of the jet while flying. */
  flySound?: string;
  /** Optional weapon item id (e.g. `elem:fire_sword`): a second item that gives exactly the same powers as the power item. See core/items.ts. */
  weapon?: string;
  /** Effect given to whoever holds the power item (refreshed while held). */
  holderEffect?: string;
  /** Anything else done to the holder every half second while held (e.g. cure Poison). */
  holderTick?(player: Player): void;
  /** Optional: registers the element's own custom components at startup (e.g. poison's slime puddle block). Called from main.ts. */
  onStartup?(event: StartupEvent): void;
  /** Sneak + use. */
  special: ProjectileSpecial | InstantSpecial;
}

export const isInstant = (special: ProjectileSpecial | InstantSpecial): special is InstantSpecial => "cast" in special;
