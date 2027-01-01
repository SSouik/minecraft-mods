// Emberwood: the script entry (manifest entry scripts/main.js). Survive the nights in the Hushwood by
// keeping the Ember burning. Every tunable number is in src/config.ts.
//   config.ts   numbers           state.ts   saved fires and camp (dynamic properties, scoreboard copies)
//   ember.ts    fuel and feeding  circle.ts  the safe circle, torch bubble, edge sparks
//   clock.ts    day and night     mossmaw.ts the night creature      camp.ts  /emberwood start|reset|status
//   raid.ts     night raids of ordinary monsters on the camp
//   map.ts      the Hushwood: Emberwood worlds only, the edge, starting by itself   hushwood.ts its layout
//   adventure.ts Adventure mode, the stamper, start and respawn kits               regrow.ts coal and saplings at dawn
import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  EntityInitializationCause,
  system,
  world,
  type Dimension,
  type Entity,
  type Player,
  type Vector3,
} from "@minecraft/server";
import { holdsLight, removeIfInside, pushOut, ringParticles, torchBubbles, torchScare } from "./circle.js";
import { clockTick, dawn, dusk } from "./clock.js";
import { HIKER_PREFIX, hikerSecond, jobOf, onAnimalKilled, onHikerDied, onInteract, testPlaceHiker, testSetNeeds } from "./hikers.js";
import { giveRespawnKit, giveStartKit, keepAdventure, stampEveryone } from "./adventure.js";
import { campSpawn, resetGame, setSpawn, startGame, statusText } from "./camp.js";
import {
  ABSORB_EVERY_TICKS,
  AUTO_START_EVERY_TICKS,
  CLOCK_EVERY_TICKS,
  EDGE_EVERY_TICKS,
  MOSSMAW,
  PUSH_EVERY_TICKS,
  RAID_NUDGE_EVERY_TICKS,
  RING_EVERY_TICKS,
  STAMP_EVERY_TICKS,
  type Job,
} from "./config.js";
import { absorbDropped, burnAll, feedFromHand, registerBlock, showFire, showStatus } from "./ember.js";
import { fogPuff } from "./mossmaw.js";
import { autoStartTick, canPlayHere, edgeTick } from "./map.js";
import { nudgeRaiders } from "./raid.js";
import { onBlockBroken } from "./regrow.js";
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
      if (!canPlayHere())
        return {
          status: CustomCommandStatus.Failure,
          message: "Emberwood is played in its own world, the Hushwood: create a new world from the Emberwood template (Create New, then Templates). The game starts there by itself.",
        };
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
//   dusk | dawn         night falls / morning comes now
//   needs <scale>       hikers' needs drop <scale> times faster (1 = normal)
//   work <seconds>      every hiker job round takes this long (0 = normal)
//   hiker <job> <lost|rescued> <x> <y> <z>   put that hiker there (replaces its entity)
//   hikerneeds <job> <food> <water> <rest>
//   anyworld 1|0        /emberwood start works in any world (the GameTests' flat world)
//   map <x> <y> <z> <edge> <autostart 0|1> [<x> <z> x4]   pretend this world is a Hushwood (middle, edge, hideouts); map off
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
      } else if (what === "dusk") dusk();
      else if (what === "dawn") dawn();
      else if (what === "needs") overrides.needScale = nums[0] > 0 ? nums[0] : undefined;
      else if (what === "work") overrides.jobSeconds = nums[0] > 0 ? nums[0] : undefined;
      else if (what === "hiker" && jobOf(`ember:hiker_${rest[0]}`))
        testPlaceHiker(rest[0] as Job, rest[1] === "rescued" ? "rescued" : "lost", { x: nums[2], y: nums[3], z: nums[4] });
      else if (what === "hikerneeds" && jobOf(`ember:hiker_${rest[0]}`)) testSetNeeds(rest[0] as Job, nums[1], nums[2], nums[3]);
      else if (what === "anyworld") overrides.anyWorld = nums[0] === 1;
      else if (what === "map") {
        if (rest[0] === "off" || nums.length < 5) overrides.map = undefined;
        else {
          const hideouts: { x: number; z: number }[] = [];
          for (let i = 5; i + 1 < nums.length; i += 2) hideouts.push({ x: nums[i], z: nums[i + 1] });
          overrides.map = { center: { x: nums[0], y: nums[1], z: nums[2] }, edge: nums[3], autoStart: nums[4] === 1, hideouts };
        }
      }
    });
  },
  { namespaces: ["ember"] },
);

// ===== Players =====
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  // Players joining later respawn at the camp too.
  if (initialSpawn && campSpawn()) safe("join", () => setSpawn(player));
  // In the Hushwood: Adventure every time, the start kit once a game, a new axe, pickaxe and torches after dying.
  safe("adventure", () => {
    keepAdventure(player);
    if (initialSpawn) giveStartKit(player);
    else giveRespawnKit(player);
  });
});

world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => safe("regrow", () => onBlockBroken(block, brokenBlockPermutation)));

// Talking to a hiker. Three ways in, once per tick: GameTest's simulated players fire neither interact event, only the entity's own interact event.
let lastTalk = "";
function talk(player: Player, target: Entity): void {
  const key = `${player.id}|${target.id}|${system.currentTick}`;
  if (key === lastTalk || !target.isValid || !target.typeId.startsWith(HIKER_PREFIX)) return;
  lastTalk = key;
  safe("talk", () => onInteract(player, target));
}
world.beforeEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
  if (target.typeId.startsWith(HIKER_PREFIX)) system.run(() => talk(player, target));
});
world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => talk(player, target));
// The hiker's minecraft:interact runs its event ember:interacted: the nearest player talked to it.
world.afterEvents.dataDrivenEntityTrigger.subscribe(
  ({ entity }) => {
    if (!entity.isValid) return;
    const [player] = entity.dimension.getPlayers({ location: entity.location, maxDistance: 8, closest: 1 });
    if (player) talk(player, entity);
  },
  { eventTypes: ["ember:interacted"] },
);

world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
  if (deadEntity.typeId.startsWith(HIKER_PREFIX)) safe("hiker died", () => onHikerDied(deadEntity));
  else if (camp.started) safe("hunt", () => onAnimalKilled(damageSource.damagingEntity, deadEntity));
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
    safe("hikers", hikerSecond);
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
  system.runInterval(() => safe("stamp", stampEveryone), STAMP_EVERY_TICKS);
  system.runInterval(() => safe("edge", edgeTick), EDGE_EVERY_TICKS);
  system.runInterval(() => safe("auto start", () => autoStartTick(startGame)), AUTO_START_EVERY_TICKS);
  system.runInterval(() => {
    const fire = campFire();
    if (fire && camp.started && camp.phase === "night") safe("raid", () => nudgeRaiders(fire));
  }, RAID_NUDGE_EVERY_TICKS);
});
