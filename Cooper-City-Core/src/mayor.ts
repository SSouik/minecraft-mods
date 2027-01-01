// The mayor of Cooper City (Cooper City Life): every player is a mayor. Each Minecraft morning the town collects
// taxes from the townspeople and pays them to the mayors as Cooper Coins, and using a Cooper Coin opens the
// Mayor's Report. With Cooper City Life turned off there are no townspeople and no coins: nothing here runs.
//
// THE CENSUS (who lives here). Townspeople far from every player are not loaded and a script can't count them, so
// the town keeps a list: the world dynamic property CENSUS_PROPERTY, JSON [[entity id, job number, round last
// seen], ...], oldest seen first.
//  - Added and refreshed whenever a townsperson is seen: when it spawns or its chunk loads (entitySpawn), when it
//    gets a job (setJob), and every CENSUS_TICKS for every loaded one (which also picks up a job set by a spawn egg
//    or a command). Townspeople of worlds from before this are added the first time they are loaded.
//  - Dropped only when we know they are gone: they died (entityDie: /kill) or left through our own way out (the
//    Wave Goodbye item, moving out of a building that came down). NOT on world.afterEvents.entityRemove: that event
//    also fires when an entity is merely unloaded with its chunk ("for example, the entity is unloaded because it
//    is not close to players", index.d.ts) and it only gives an id, so it can't tell the two apart.
//  - A townsperson removed some other way (a despawn command, the void) would stay on the list for ever. So an
//    entry nobody has seen for CENSUS_FORGET_ROUNDS tax collections is dropped; it comes back when it is seen again.
//  - Bounded: the newest seen MAX_CENSUS entries (a dynamic property holds at most 32767 bytes).
//  - `/scriptevent furn:mayor_recount` forgets everybody and counts the loaded townspeople again (a repair for a
//    grown-up, and what the GameTests start from).
//
// DAWN. Every DAWN_CHECK_TICKS the day number (world.getDay(), which goes up at sunrise) is compared with the day
// of the last collection (world dynamic property TAX_DAY_PROPERTY). Different: collect, once. So sleeping through
// the night or a /time jump over several days is one collection, and jumping around inside one day is none.
// The very first time (no day stored yet) nothing is collected: taxes start the next morning.
//
// PAY. A collection is a "round": the round number and its total are world dynamic properties. Each mayor carries
// the round they were last paid for. The same check that looks for dawn pays every online player whose round is
// behind the town's: the newest round's total, once. That is also the catch-up for a player who was away: within a
// second of joining they get the last collection (one day's worth, never a backlog). Rounds, not day numbers, so a
// /time jump backwards can't pay twice or lock anybody out.
import { EntityTypes, Player, system, world, type Entity } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { showForm } from "./forms.js";
import { builtCount } from "./buildkits.js";
import { JOBS, TOWNSPERSON, jobOf, watchTownspeople } from "./townspeople.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** Cooper Coins a townsperson with a job pays each morning, and what everybody else (no job, kids) pays. */
export const TAX_PER_WORKER = 3;
export const TAX_PER_RESIDENT = 1;
/** The coin: what taxes are paid in, and the item that opens the Mayor's Report when used. */
const COIN = "furn:cooper_coin";
/** How often dawn is looked for and mayors that are behind are paid (ticks; 20 = 1 second). */
const DAWN_CHECK_TICKS = 20;
/** How often every loaded townsperson is counted again (ticks). */
const CENSUS_TICKS = 40;
/** The census keeps at most this many townspeople (the ones seen last). */
const MAX_CENSUS = 1000;
/** A townsperson nobody has seen for this many tax collections is taken off the census (until it is seen again). */
const CENSUS_FORGET_ROUNDS = 60;
/** Chat line when the taxes arrive; {name} is the player, {coins} e.g. "12 Cooper Coins". Nothing is said when the town paid nothing. */
const TAXES_IN_LINE = "§6Mayor {name}, taxes are in!§r The town paid you §e{coins}§r.";
/** The Mayor's Report (the form a Cooper Coin opens). */
const REPORT_TITLE = "Mayor's Report";
const REPORT_BUTTON = "Thank you!";
const REPORT_NOBODY = "Nobody lives in Cooper City yet. Bring some townspeople!";
/** The report's last line when the town has a bank (a Bank Kit of Cooper City Town), or more than one. */
const REPORT_BANK = "Cooper City has a bank. Your coins are safe!";
const REPORT_BANKS = (n: number): string => `Cooper City has ${n} banks. Your coins are safe!`;
/** Ticks before the same player's coin opens the report again (a tap can arrive as two events). */
const REPORT_COOLDOWN_TICKS = 10;

/** World dynamic properties: the census, the day and number of the last collection and what it paid each mayor. */
const CENSUS_PROPERTY = "furn:census";
const TAX_DAY_PROPERTY = "furn:tax_day";
const TAX_ROUND_PROPERTY = "furn:tax_round";
const TAX_TOTAL_PROPERTY = "furn:tax_total";
/** Player dynamic properties: the round this mayor was last paid for, and all the coins paid to them so far. */
const MAYOR_ROUND_PROPERTY = "furn:mayor_round";
const MAYOR_COINS_PROPERTY = "furn:mayor_coins";
/** World dynamic property: Cooper Coins spent in the town's shops since the last collection, JSON [round, coins] (shops.ts tells). */
const SHOP_SPENT_PROPERTY = "furn:shop_spent";
/** Player dynamic property: the Cooper Coins this player keeps in the bank (bank.ts moves them; the report shows them). */
export const BANK_BALANCE_PROPERTY = "furn:bank_balance";
/**
 * Test servers only: while this scoreboard objective exists, only players with the tag MAYOR_TEST_TAG are paid
 * (gametest/src/main.ts adds it, so simulated players in other tests keep their empty hands).
 */
const NO_TAXES_OBJECTIVE = "furn_no_taxes";
const MAYOR_TEST_TAG = "furn_mayor";
/**
 * Script events (namespace furn), for the GameTests and for a grown-up:
 *  - `furn:mayor_dawn <day>`: from now on the town believes it is day <day>, and looks for dawn at once (so a
 *    number that isn't the last collection's day collects, the same number again doesn't). `furn:mayor_dawn off`
 *    goes back to the real day, without collecting for it.
 *  - `furn:mayor_recount`: forget the census and count the loaded townspeople again.
 *  - `furn:mayor_report <player name>` is answered with furn:mayor_report_state (JSON, see ReportState).
 */
const DAWN_EVENT = "furn:mayor_dawn";
const RECOUNT_EVENT = "furn:mayor_recount";
const REPORT_EVENT = "furn:mayor_report";
const REPORT_STATE_EVENT = "furn:mayor_report_state";

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] mayor ${label}: ${String(err)}`);
  }
}

const numberProperty = (holder: { getDynamicProperty(id: string): unknown }, id: string): number | undefined => {
  const value = holder.getDynamicProperty(id);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
};

// ===== The numbers (no game calls: the tools tests and the GameTests check them) =====
/** What the town looks like to the mayor. */
export interface TownCount {
  /** Everybody on the census. */
  townspeople: number;
  /** Those with a job. */
  workers: number;
  /** What the next collection brings each mayor. */
  taxes: number;
  /** Banks a kit built (Cooper City Town's Bank Kit). Only a line in the report: banks change no money rules. */
  banks?: number;
}

/** The taxes of a town with this many workers and other residents. */
export function taxesOf(workers: number, residents: number): number {
  return workers * TAX_PER_WORKER + residents * TAX_PER_RESIDENT;
}

/** "1 Cooper Coin", "12 Cooper Coins". */
export function coinsText(coins: number): string {
  return `${coins} Cooper Coin${coins === 1 ? "" : "s"}`;
}

/** The text of the Mayor's Report. */
export function reportText(mayor: string, town: TownCount, paidSoFar: number, spentToday = 0, inTheBank = 0): string {
  const lines = [`Good day, Mayor ${mayor}!`, ""];
  if (town.townspeople === 0) lines.push(REPORT_NOBODY, "");
  lines.push(
    `Townspeople: §l${town.townspeople}§r`,
    `Workers: §l${town.workers}§r`,
    "",
    `Tomorrow's taxes: §l${coinsText(town.taxes)}§r`,
    `(${TAX_PER_WORKER} from every worker, ${TAX_PER_RESIDENT} from everybody else)`,
    "",
    `Paid to you so far: §l${coinsText(paidSoFar)}§r`,
  );
  if (spentToday > 0) lines.push(`Spent in the shops today: §l${coinsText(spentToday)}§r`);
  if (inTheBank > 0) lines.push(`Your coins in the bank: §l${coinsText(inTheBank)}§r`);
  if (town.banks) lines.push("", town.banks === 1 ? REPORT_BANK : REPORT_BANKS(town.banks));
  return lines.join("\n");
}

// ===== The census =====
/** Per townsperson (entity id): its job as a number in JOBS (0 = none, also kids) and the round it was last seen in. Oldest seen first. */
let census: Map<string, { job: number; seen: number }> | undefined;
let censusDirty = false;
/** Townspeople we know are gone (this session), so a body that is still there for a moment isn't counted again. */
const gone = new Set<string>();

function theCensus(): Map<string, { job: number; seen: number }> {
  if (census) return census;
  census = new Map();
  try {
    const list: unknown = JSON.parse(String(world.getDynamicProperty(CENSUS_PROPERTY) ?? "[]"));
    if (Array.isArray(list)) {
      for (const entry of list as unknown[]) {
        if (!Array.isArray(entry)) continue;
        const [id, job, seen] = entry as unknown[];
        if (typeof id === "string" && typeof job === "number" && typeof seen === "number") census.set(id, { job, seen });
      }
    }
  } catch {
    // Not readable: start again; everybody loaded is counted at the next check.
  }
  return census;
}

function saveCensus(): void {
  if (!censusDirty || !census) return;
  while (census.size > MAX_CENSUS) census.delete(census.keys().next().value!);
  let text = JSON.stringify([...census].map(([id, { job, seen }]) => [id, job, seen]));
  // A dynamic property holds 32767 bytes: with very long ids, the oldest go first.
  while (text.length > 30000) {
    for (const id of [...census.keys()].slice(0, 50)) census.delete(id);
    text = JSON.stringify([...census].map(([id, { job, seen }]) => [id, job, seen]));
  }
  world.setDynamicProperty(CENSUS_PROPERTY, text);
  censusDirty = false;
}

const round = (): number => numberProperty(world, TAX_ROUND_PROPERTY) ?? 0;

/** A townsperson is there: on the census, with the job it has now. */
function see(person: Entity, now: number = round()): void {
  if (!person.isValid || person.typeId !== TOWNSPERSON || gone.has(person.id)) return;
  const list = theCensus();
  const job = Math.max(0, JOBS.indexOf(jobOf(person)));
  const known = list.get(person.id);
  if (known && known.job === job && known.seen === now) return;
  // Put at the end again: the list stays in the order they were last seen.
  list.delete(person.id);
  list.set(person.id, { job, seen: now });
  censusDirty = true;
}

/** A townsperson is gone for good. */
function forget(id: string): void {
  if (gone.size > 4 * MAX_CENSUS) gone.clear();
  gone.add(id);
  if (theCensus().delete(id)) censusDirty = true;
}

/** Every loaded townsperson is counted (again). */
function countLoaded(): void {
  const now = round();
  for (const id of ["overworld", "nether", "the_end"]) {
    safe("census", () => {
      for (const person of world.getDimension(id).getEntities({ type: TOWNSPERSON })) see(person, now);
    });
  }
  saveCensus();
}

function townCount(): TownCount {
  let workers = 0;
  const list = theCensus();
  for (const { job } of list.values()) if (job > 0) workers++;
  return { townspeople: list.size, workers, taxes: taxesOf(workers, list.size - workers), banks: builtCount("bank") };
}

// ===== Shops =====
/** Cooper Coins spent in the shops since this morning's collection (the round now). */
function spentToday(): number {
  try {
    const value: unknown = JSON.parse(String(world.getDynamicProperty(SHOP_SPENT_PROPERTY) ?? "[]"));
    return Array.isArray(value) && value[0] === round() && typeof value[1] === "number" ? value[1] : 0;
  } catch {
    return 0;
  }
}
/** A shop sold something for this many coins (shops.ts): it goes on today's line of the Mayor's Report. */
export function noteShopSpending(coins: number): void {
  if (!(coins > 0)) return;
  world.setDynamicProperty(SHOP_SPENT_PROPERTY, JSON.stringify([round(), spentToday() + coins]));
}

// ===== Dawn and pay =====
/** The day the GameTests told the town it is (DAWN_EVENT), instead of the real one. */
let dayOverride: number | undefined;
const today = (): number => dayOverride ?? world.getDay();

/** The town collects taxes: a new round, with what every mayor gets for it. */
function collect(day: number): void {
  const now = round() + 1;
  world.setDynamicProperty(TAX_ROUND_PROPERTY, now);
  world.setDynamicProperty(TAX_DAY_PROPERTY, day);
  // Everybody loaded is seen in this round; those not seen for a long time are forgotten.
  countLoaded();
  const list = theCensus();
  for (const [id, { seen }] of list) {
    if (now - seen <= CENSUS_FORGET_ROUNDS) continue;
    list.delete(id);
    censusDirty = true;
  }
  saveCensus();
  world.setDynamicProperty(TAX_TOTAL_PROPERTY, townCount().taxes);
}

/** Every online mayor who hasn't been paid for the newest round is paid now: at dawn, or when they come back. */
function payMayors(): void {
  const now = round();
  if (now === 0) return;
  const total = numberProperty(world, TAX_TOTAL_PROPERTY) ?? 0;
  const testServer = world.scoreboard.getObjective(NO_TAXES_OBJECTIVE) !== undefined;
  for (const player of world.getAllPlayers()) {
    safe("pay", () => {
      if (!player.isValid || (numberProperty(player, MAYOR_ROUND_PROPERTY) ?? 0) >= now) return;
      if (testServer && !player.hasTag(MAYOR_TEST_TAG)) return;
      // Marked as paid first, so nothing below can pay the same round twice.
      player.setDynamicProperty(MAYOR_ROUND_PROPERTY, now);
      if (total <= 0) return;
      player.setDynamicProperty(MAYOR_COINS_PROPERTY, (numberProperty(player, MAYOR_COINS_PROPERTY) ?? 0) + total);
      // `give`, not container.addItem: an item added by script can stay invisible until the world is reopened
      // (see cars.ts). It also splits the coins into stacks and drops what doesn't fit at the player's feet.
      player.runCommand(`give @s ${COIN} ${total}`);
      player.sendMessage(TAXES_IN_LINE.replaceAll("{name}", player.name).replaceAll("{coins}", coinsText(total)));
    });
  }
}

/** Is it a new day? Then the town collects. Then everybody who is behind is paid. */
function dawnCheck(): void {
  // Without Cooper City Life there are no townspeople and no coins.
  if (!EntityTypes.get(TOWNSPERSON)) return;
  const day = today();
  const last = numberProperty(world, TAX_DAY_PROPERTY);
  // The first morning of all (or a day set by the GameTests): only a day the town has a last collection to compare
  // with is collected; a world that just got this starts with tomorrow's dawn.
  if (last === undefined && dayOverride === undefined) world.setDynamicProperty(TAX_DAY_PROPERTY, day);
  else if (day !== last) collect(day);
  payMayors();
}

// ===== The Mayor's Report =====
/** Per player: when their coin last opened the report, and how often it did (for the GameTests). */
const lastReport = new Map<string, number>();
const reportsOpened = new Map<string, number>();

/** The message (JSON) of the furn:mayor_report_state script event: the numbers of the report and its text. */
export interface ReportState extends TownCount {
  player: string;
  /** Coins paid to this mayor so far, and the round they were last paid for. */
  paid: number;
  round: number;
  /** How many times this player's coin opened the report (since the script started). */
  opened: number;
  /** Coins spent in the shops since this morning (everybody's). */
  spent: number;
  /** This player's coins in the bank. */
  banked: number;
  text: string;
}

function reportOf(player: Player): ReportState {
  countLoaded();
  const town = townCount();
  const paid = numberProperty(player, MAYOR_COINS_PROPERTY) ?? 0;
  const spent = spentToday();
  const banked = numberProperty(player, BANK_BALANCE_PROPERTY) ?? 0;
  return { ...town, player: player.name, paid, round: numberProperty(player, MAYOR_ROUND_PROPERTY) ?? 0, opened: reportsOpened.get(player.id) ?? 0, spent, banked, text: reportText(player.name, town, paid, spent, banked) };
}

/**
 * A player used a Cooper Coin: the Mayor's Report opens. The coin is not used up.
 * The shops' menu (shops.ts) is a form like this one, opened by a tap on the barista or the grocer.
 */
function openReport(player: Player): void {
  if (!player.isValid) return;
  const now = system.currentTick;
  if (now - (lastReport.get(player.id) ?? -REPORT_COOLDOWN_TICKS) < REPORT_COOLDOWN_TICKS) return;
  lastReport.set(player.id, now);
  reportsOpened.set(player.id, (reportsOpened.get(player.id) ?? 0) + 1);
  const report = reportOf(player);
  // showForm() waits while the tap's own screen closes (phones and iPads). Closed, or not a real player: nothing to do.
  showForm(player, new ActionFormData().title(REPORT_TITLE).body(report.text).button(REPORT_BUTTON)).catch(() => undefined);
}

/** Called once by main.ts. */
export function registerMayor(): void {
  // The census follows the townspeople: townspeople.ts says when one is seen (spawned, loaded, got a job) or left.
  watchTownspeople({
    seen: (person) => {
      safe("seen", () => see(person));
      // A job set by script (setJob) can be read on the next tick only.
      system.runTimeout(() => safe("seen", () => see(person)), 2);
    },
    gone: (id) => safe("gone", () => forget(id)),
  });
  world.afterEvents.entityDie.subscribe(({ deadEntity }) => safe("died", () => forget(deadEntity.id)), { entityTypes: [TOWNSPERSON] });
  system.runInterval(() => safe("census check", countLoaded), CENSUS_TICKS);
  system.runInterval(() => safe("dawn", dawnCheck), DAWN_CHECK_TICKS);

  // The report: using a Cooper Coin (at the air, or a tap on a block: on touch a tap on the ground is the easy one).
  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (itemStack.typeId === COIN) safe("report", () => openReport(source));
  });
  world.beforeEvents.playerInteractWithBlock.subscribe(({ player, itemStack, block, isFirstEvent }) => {
    if (!isFirstEvent || itemStack?.typeId !== COIN) return;
    // Not on things a tap is for (furniture, chests): the tap does its own work there. Never cancelled.
    if (block.typeId.startsWith("furn:") || block.getComponent("minecraft:inventory")) return;
    system.run(() => safe("report", () => openReport(player)));
  });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    lastReport.delete(playerId);
    reportsOpened.delete(playerId);
  });

  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message }) => {
      if (id === DAWN_EVENT) {
        safe("dawn event", () => {
          const day = Number(message.trim());
          if (message.trim() !== "" && Number.isFinite(day)) {
            dayOverride = day;
            dawnCheck();
          } else {
            // Back to the real day, which counts as collected: nobody is paid for coming back.
            dayOverride = undefined;
            world.setDynamicProperty(TAX_DAY_PROPERTY, world.getDay());
          }
        });
      } else if (id === RECOUNT_EVENT) {
        safe("recount", () => {
          theCensus().clear();
          censusDirty = true;
          countLoaded();
        });
      } else if (id === REPORT_EVENT) {
        safe("report event", () => {
          const player = world.getAllPlayers().find((p) => p.name === message.trim());
          if (player) system.sendScriptEvent(REPORT_STATE_EVENT, JSON.stringify(reportOf(player)));
        });
      }
    },
    { namespaces: ["furn"] },
  );
}
