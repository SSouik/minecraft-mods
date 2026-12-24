// Emberwood: the script entry (manifest entry scripts/main.js). Survive the nights in the Hushwood by
// keeping the Ember burning. Every tunable number is in src/config.ts.
//   config.ts   numbers           state.ts   saved fires and camp (dynamic properties, scoreboard copies)
//   ember.ts    fuel and feeding  circle.ts  the safe circle, torch bubble, edge sparks
//   clock.ts    day and night     mossmaw.ts the night creature      camp.ts  /emberwood start|reset|status
//   raid.ts     night raids of ordinary monsters on the camp
import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  EntityInitializationCause,
  system,
  world,
  type Dimension,
  type Vector3,
} from "@minecraft/server";
import { holdsLight, removeIfInside, pushOut, ringParticles, torchBubbles, torchScare } from "./circle.js";
import { clockTick } from "./clock.js";
import { campSpawn, resetGame, setSpawn, startGame, statusText } from "./camp.js";
import { ABSORB_EVERY_TICKS, CLOCK_EVERY_TICKS, MOSSMAW, PUSH_EVERY_TICKS, RAID_NUDGE_EVERY_TICKS, RING_EVERY_TICKS } from "./config.js";
import { absorbDropped, burnAll, feedFromHand, registerBlock, showFire, showStatus } from "./ember.js";
import { fogPuff } from "./mossmaw.js";
import { nudgeRaiders } from "./raid.js";
import { camp, campFire, fireKey, fires, load, mirrorFire, overrides, removeFire, saveCamp, saveFires } from "./state.js";

declare const console: { warn(message: string): void };

/** Run fn, and log (not throw) if it fails, so one bad tick never stops the loops. */
function safe(what: string, fn: () => void): void {
  try {
    fn();
  } catch (error) {
    console.warn(`[Emberwood] ${what}: ${String((error as { message?: string })?.message ?? error)}`);
  }
}

// ===== The Ember block =====
system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent("ember:fire", {
    onPlace: ({ block }) => safe("place", () => void registerBlock(block)),
    onBreak: ({ block, dimension }) => safe("break", () => removeFire(fireKey(dimension.id, block.location))),
    onPlayerInteract: ({ block, player }) =>
      safe("feed", () => {
        if (!player) return;
        const fire = fires.get(fireKey(block.dimension.id, block.location)) ?? registerBlock(block);
        feedFromHand(fire, player);
      }),
  });
});

// ===== /emberwood start | reset | status =====
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  customCommandRegistry.registerEnum("ember:action", ["start", "reset", "status"]);
  customCommandRegistry.registerCommand(
    {
      name: "ember:emberwood",
      description: "Emberwood: start a game here (/emberwood start), start over at night 1 (reset), or see the fire and night (status)",
      permissionLevel: CommandPermissionLevel.GameDirectors,
      cheatsRequired: false,
      mandatoryParameters: [{ name: "ember:action", type: CustomCommandParamType.Enum }],
      optionalParameters: [{ name: "position", type: CustomCommandParamType.Location }],
    },
    (origin, action: string, position?: Vector3) => {
      if (action === "status") return { status: CustomCommandStatus.Success, message: statusText() };
      const source = origin.sourceEntity ?? origin.initiator;
      const dim: Dimension | undefined = source?.dimension ?? origin.sourceBlock?.dimension ?? (position ? world.getDimension("minecraft:overworld") : undefined);
      const at = position ?? source?.location ?? origin.sourceBlock?.location;
      if (!dim || !at) return { status: CustomCommandStatus.Failure, message: "Where? Stand where the camp should be, or give a position: /emberwood start ~ ~ ~" };
      // Commands run in read-only mode: build on the next tick.
      system.run(() =>
        safe(`emberwood ${action}`, () => {
          if (action === "start") startGame(dim, at);
          else resetGame(dim, at);
        }),
      );
      return { status: CustomCommandStatus.Success, message: action === "start" ? "Building the camp..." : "Starting over at night 1..." };
    },
  );
});

// ===== Test hooks: /scriptevent ember:test <what> ... (GameTests; harmless in a normal world) =====
//   radii 3 4 5 6 7     safe circle per level (no numbers = back to normal)
//   clock <day> <night> day and night length in ticks (0 0 = back to normal)
//   fuel <x> <y> <z> <n> set an Ember's fuel (overworld)
//   raid <first> <every> ticks to the first raid wave and between waves (0 0 = back to normal)
//   stop                end the game (no camp: the clock stops)
system.afterEvents.scriptEventReceive.subscribe(
  ({ id, message }) => {
    if (id !== "ember:test") return;
    const [what, ...rest] = message.trim().split(/\s+/);
    const nums = rest.map(Number);
    safe(`test ${what}`, () => {
      if (what === "radii") overrides.radii = nums.length === 5 ? nums : undefined;
      else if (what === "clock") {
        overrides.dayTicks = nums[0] > 0 ? nums[0] : undefined;
        overrides.nightTicks = nums[1] > 0 ? nums[1] : undefined;
      } else if (what === "raid") {
        overrides.raidFirst = nums[0] > 0 ? nums[0] : undefined;
        overrides.raidEvery = nums[1] > 0 ? nums[1] : undefined;
      } else if (what === "fuel") {
        const fire = fires.get(fireKey("minecraft:overworld", { x: nums[0], y: nums[1], z: nums[2] }));
        if (!fire) return;
        fire.fuel = nums[3];
        fire.lit = fire.fuel > 0;
        showFire(fire);
        mirrorFire(fire);
        saveFires();
      } else if (what === "stop") {
        camp.started = false;
        saveCamp();
      }
    });
  },
  { namespaces: ["ember"] },
);

// ===== Players =====
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  // Players joining later respawn at the camp too.
  if (initialSpawn && campSpawn()) safe("join", () => setSpawn(player));
});

world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
  // Caught by the Mossmaw: a puff of fog (the player respawns at the fire with nothing; vanilla drops).
  if (deadEntity.typeId === "minecraft:player" && damageSource.damagingEntity?.typeId === MOSSMAW)
    safe("caught", () => fogPuff(deadEntity.dimension, deadEntity.location));
});

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
  // The Mossmaw can't be hurt, but a hit with a torch or lantern scares it off.
  if (hitEntity.typeId !== MOSSMAW || damagingEntity.typeId !== "minecraft:player") return;
  safe("scare", () => {
    if (!holdsLight(damagingEntity)) return;
    torchScare(hitEntity, damagingEntity.location);
    fogPuff(hitEntity.dimension, hitEntity.location);
  });
});

world.afterEvents.entitySpawn.subscribe(({ entity, cause }) => {
  if (cause === EntityInitializationCause.Loaded || fires.size === 0) return;
  safe("spawn", () => removeIfInside(entity));
});

// ===== The loops =====
world.afterEvents.worldLoad.subscribe(() => {
  load();
  // Embers that were lit before saving show it again.
  for (const fire of fires.values()) safe("show", () => showFire(fire));

  system.runInterval(() => safe("clock", clockTick), CLOCK_EVERY_TICKS);
  system.runInterval(() => {
    safe("burn", burnAll);
    const fire = campFire();
    if (fire) safe("status", () => showStatus(fire));
  }, 20);
  system.runInterval(() => {
    if (fires.size === 0) return;
    safe("push", pushOut);
    safe("torch", torchBubbles);
  }, PUSH_EVERY_TICKS);
  system.runInterval(() => {
    for (const fire of fires.values()) safe("absorb", () => absorbDropped(fire));
  }, ABSORB_EVERY_TICKS);
  system.runInterval(() => safe("ring", ringParticles), RING_EVERY_TICKS);
  system.runInterval(() => {
    const fire = campFire();
    if (fire && camp.started && camp.phase === "night") safe("raid", () => nudgeRaiders(fire));
  }, RAID_NUDGE_EVERY_TICKS);
});
