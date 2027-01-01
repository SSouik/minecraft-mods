// Emberwood: day and night. With a camp, the script runs the clock (doDaylightCycle is off): a day is
// Minecraft time 0..12999 over DAY_TICKS, a night 13000..23999 over NIGHT_TICKS. Dusk sounds the horn and
// brings out the Mossmaw and, through the night, waves of raiders; dawn sends them away and counts the night.
import { world } from "@minecraft/server";
import { CLOCK_EVERY_TICKS, DAWN_SOUND, DAY_TICKS, DUSK_SOUND, FULL_DAY_TIME, MOSSMAW_TOPUP_TICKS, NIGHT_START_TIME, NIGHT_TICKS, RAID_FIRST_WAVE_TICKS, RAID_WAVE_EVERY_TICKS } from "./config.js";
import { hikersAtDawn } from "./hikers.js";
import { removeMossmaws, spawnMossmaws } from "./mossmaw.js";
import { endRaid, sendWave } from "./raid.js";
import { regrowAtDawn } from "./regrow.js";
import { camp, campFire, dimensionOf, overrides, saveCamp } from "./state.js";

export function dayTicks(): number {
  return overrides.dayTicks ?? DAY_TICKS;
}
export function nightTicks(): number {
  return overrides.nightTicks ?? NIGHT_TICKS;
}

/** The Minecraft time for where the camp is in its day or night. */
export function timeNow(): number {
  if (camp.phase === "day") return Math.min(NIGHT_START_TIME - 1, Math.floor((NIGHT_START_TIME * camp.phaseTicks) / dayTicks()));
  const span = FULL_DAY_TIME - NIGHT_START_TIME;
  return Math.min(FULL_DAY_TIME - 1, NIGHT_START_TIME + Math.floor((span * camp.phaseTicks) / nightTicks()));
}

function everyone(title: string, subtitle: string, soundId: string): void {
  for (const p of world.getAllPlayers()) {
    p.onScreenDisplay.setTitle(title, { subtitle, fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20 });
    p.playSound(soundId);
  }
}

export function dusk(): void {
  camp.phase = "night";
  camp.phaseTicks = 0;
  const night = camp.survived + 1;
  everyone(`§cNight ${night}`, "Get back to the fire!", DUSK_SOUND);
  const fire = campFire();
  if (fire) spawnMossmaws(fire, night);
  saveCamp();
}

export function dawn(): void {
  camp.phase = "day";
  camp.phaseTicks = 0;
  camp.survived++;
  camp.best = Math.max(camp.best, camp.survived);
  everyone(`§6Night ${camp.survived} survived!`, camp.survived >= camp.best ? "Your best yet" : `Best: ${camp.best} nights`, DAWN_SOUND);
  const fire = campFire();
  if (fire) {
    removeMossmaws(dimensionOf(fire));
    endRaid(dimensionOf(fire));
  }
  hikersAtDawn();
  regrowAtDawn();
  saveCamp();
}

/** Is a raid wave due at this many ticks into the night? */
export function waveDue(ticks: number): boolean {
  const first = overrides.raidFirst ?? RAID_FIRST_WAVE_TICKS;
  const every = overrides.raidEvery ?? RAID_WAVE_EVERY_TICKS;
  return ticks >= first && (ticks - first) % every < CLOCK_EVERY_TICKS;
}

let ticksSinceSave = 0;

/** Called every CLOCK_EVERY_TICKS ticks. */
export function clockTick(): void {
  if (!camp.started) return;
  camp.phaseTicks += CLOCK_EVERY_TICKS;
  if (camp.phase === "day" && camp.phaseTicks >= dayTicks()) dusk();
  else if (camp.phase === "night" && camp.phaseTicks >= nightTicks()) dawn();
  world.setTimeOfDay(timeNow());
  const fire = campFire();
  // At night missing Mossmaws come back now and then; by day any left over (a spawn egg, a reload) go.
  if (fire && camp.phase === "night" && camp.phaseTicks % MOSSMAW_TOPUP_TICKS === 0) spawnMossmaws(fire, camp.survived + 1);
  if (fire && camp.phase === "night" && waveDue(camp.phaseTicks)) sendWave(fire, camp.survived + 1);
  ticksSinceSave += CLOCK_EVERY_TICKS;
  if (ticksSinceSave >= 100) {
    ticksSinceSave = 0;
    if (fire && camp.phase === "day") {
      removeMossmaws(dimensionOf(fire));
      endRaid(dimensionOf(fire));
    }
    saveCamp();
  }
}
