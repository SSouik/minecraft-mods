// The bank of Cooper City (2026-12-28): the banker of a Bank (Cooper City Town's Bank Kit, Cooper City Life's
// banker) keeps players' Cooper Coins safe. Deposit and withdraw only: no interest, and shops don't take coins from
// the bank (both possible later).
//
// A tap on a banker at work (isAtWork in townspeople.ts) opens the bank instead of the hello: an ActionFormData
// "Cooper City Bank" with your balance and the coins in your pocket, and Deposit, Withdraw and Close. Deposit and
// Withdraw ask how many with a ModalFormData slider (1 up to all you can move, all by default; with just 1 coin to
// move it moves without asking).
//
// THE BALANCE is a player dynamic property (BANK_BALANCE_PROPERTY in mayor.ts, which the Mayor's Report shows), so
// it stays with that player in that world. deposit() and withdraw() do every check first and change nothing when
// one fails; then the coins and the balance move together, in one go (nothing else runs in between):
//  - deposit: the coins come out of the inventory, then the balance goes up. Should saving it fail, the coins go back.
//  - withdraw: the balance goes down first, then the coins are handed over: what fits with `give` (an item added by
//    script can stay invisible, see cars.ts), the rest dropped at the player's feet. Should handing over fail, the
//    balance is put back for every coin that wasn't handed over. So coins are never lost or made twice, and the
//    balance is never below 0.
import { ItemStack, system, world, type Entity, type Player } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { showForm } from "./forms.js";
import { BANK_BALANCE_PROPERTY, coinsText } from "./mayor.js";
import { COIN, coinRoom, coinsOf, takeCoins } from "./shops.js";
import { answerTaps, isAtWork, isKid, jobOf, say } from "./townspeople.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
const BANK_TITLE = "Cooper City Bank";
/** What the banker says in chat after a deposit or a withdrawal; {name} is the banker, {coins} e.g. "5 Cooper Coins". */
const DEPOSIT_LINES = ["{name}: {coins} safe in the vault!", "{name}: Thank you! {coins} saved.", "{name}: Saving {coins}. Well done!"];
const WITHDRAW_LINES = ["{name}: Here are your {coins}. Spend them well!", "{name}: {coins}, counted out for you.", "{name}: There you go: {coins}!"];
/** How near the banker a player must be when coins move (blocks; the menu may stay open while they step back). */
const BANK_REACH = 8;
/** Ticks before the same player's tap opens the bank again (a tap can arrive as two events). */
const BANK_COOLDOWN_TICKS = 10;
const NAME_COLOUR = "§e";
/**
 * Script events (namespace furn), for the GameTests:
 *  - `furn:bank {"player": name, "keeper": entity id, "action": "deposit" | "withdraw", "coins": n}`: deposit() or
 *    withdraw() as if picked in the menu, answered with furn:bank_result (JSON BankResult plus player and action).
 *  - `furn:bank_state <player name>` is answered with furn:bank_state_result: the balance read from the player's
 *    dynamic property, and how often a tap opened the bank for them.
 */
const BANK_EVENT = "furn:bank";
const BANK_RESULT_EVENT = "furn:bank_result";
const BANK_STATE_EVENT = "furn:bank_state";
const BANK_STATE_RESULT_EVENT = "furn:bank_state_result";

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] bank ${label}: ${String(err)}`);
  }
}
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

// ===== The balance =====
/** The Cooper Coins a player keeps in the bank (0 when they never used it). */
export function balanceOf(player: Player): number {
  const value = player.getDynamicProperty(BANK_BALANCE_PROPERTY);
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}
function setBalance(player: Player, coins: number): void {
  player.setDynamicProperty(BANK_BALANCE_PROPERTY, Math.max(0, Math.floor(coins)));
}

/** A banker at work, who can be used right now. */
export function isBankerAtWork(keeper: Entity): boolean {
  return keeper.isValid && !isKid(keeper) && jobOf(keeper) === "banker" && isAtWork(keeper);
}

// ===== Deposit and withdraw =====
/**
 * What deposit() or withdraw() did: "done" (`moved` coins; `dropped` of them at the feet), "closed" (not a banker
 * at work), "away" (the player isn't near), "bad" (not a whole number of at least 1), "short" (more than the pocket
 * holds, or more than the balance), "failed" (nothing moved). `balance` and `pocket` are afterwards.
 */
export interface BankResult {
  result: "done" | "closed" | "away" | "bad" | "short" | "failed";
  moved: number;
  dropped: number;
  balance: number;
  pocket: number;
}

function check(player: Player, keeper: Entity, coins: number): BankResult["result"] | undefined {
  if (!isBankerAtWork(keeper)) return "closed";
  if (player.dimension.id !== keeper.dimension.id) return "away";
  const { x, y, z } = player.location, at = keeper.location;
  if (Math.hypot(x - at.x, y - at.y, z - at.z) > BANK_REACH) return "away";
  if (!Number.isInteger(coins) || coins < 1) return "bad";
  return undefined;
}
const resultOf = (player: Player, result: BankResult["result"], moved = 0, dropped = 0): BankResult => ({ result, moved, dropped, balance: balanceOf(player), pocket: coinsOf(player) });

/** Puts coins from the player's inventory into their bank balance. */
export function deposit(player: Player, keeper: Entity, coins: number): BankResult {
  const refused = check(player, keeper, coins);
  if (refused) return resultOf(player, refused);
  if (coinsOf(player) < coins) return resultOf(player, "short");
  const before = balanceOf(player);
  if (!takeCoins(player, coins)) return resultOf(player, "short");
  try {
    setBalance(player, before + coins);
  } catch {
    player.runCommand(`give @s ${COIN} ${coins}`);
    return resultOf(player, "failed");
  }
  safe("deposit line", () => say(keeper, line(DEPOSIT_LINES, keeper, coins)));
  return resultOf(player, "done", coins);
}

/** Takes coins out of the player's bank balance into their inventory (what doesn't fit lands at their feet). */
export function withdraw(player: Player, keeper: Entity, coins: number): BankResult {
  const refused = check(player, keeper, coins);
  if (refused) return resultOf(player, refused);
  const before = balanceOf(player);
  if (coins > before) return resultOf(player, "short");
  const toBag = Math.min(coins, coinRoom(player));
  setBalance(player, before - coins);
  // The coins that don't fit first (dropped), then the rest into the bag; whatever isn't handed over goes back on the balance.
  let handed = 0;
  try {
    for (let left = coins - toBag; left > 0; ) {
      const n = Math.min(64, left);
      player.dimension.spawnItem(new ItemStack(COIN, n), player.location);
      handed += n;
      left -= n;
    }
    if (toBag > 0) {
      const done = player.runCommand(`give @s ${COIN} ${toBag}`);
      if (done.successCount === 0) throw new Error("give failed");
      handed += toBag;
    }
  } catch {
    safe("withdraw undo", () => setBalance(player, before - handed));
    return resultOf(player, "failed", handed, handed);
  }
  safe("withdraw line", () => say(keeper, line(WITHDRAW_LINES, keeper, coins)));
  return resultOf(player, "done", coins, coins - toBag);
}

function line(lines: readonly string[], keeper: Entity, coins: number): string {
  return pick(lines).replaceAll("{name}", `${NAME_COLOUR}${keeper.nameTag || "the banker"}§r`).replaceAll("{coins}", coinsText(coins));
}

// ===== The menu =====
const lastOpened = new Map<string, number>();
const opened = new Map<string, number>();

/** The bank's menu. `note` goes at the top (what just happened). It opens again after Deposit or Withdraw, until closed. */
function showBank(player: Player, keeper: Entity, note = ""): void {
  if (!player.isValid || !keeper.isValid) return;
  const balance = balanceOf(player), pocket = coinsOf(player);
  const body = [note, note ? "" : undefined, `Hi! I'm ${keeper.nameTag || "the banker"}, the banker.`, "", `In the bank: §l${coinsText(balance)}§r`, `In your pocket: §l${coinsText(pocket)}§r`].filter((l) => l !== undefined);
  // showForm() waits while the tap's own screen closes (phones and iPads).
  showForm(player, new ActionFormData().title(BANK_TITLE).body(body.join("\n")).button("Deposit").button("Withdraw").button("Close"))
    .then((response) => {
      if (!response || response.canceled || response.selection === undefined || response.selection > 1) return;
      const depositing = response.selection === 0;
      const most = depositing ? coinsOf(player) : balanceOf(player);
      if (most < 1) return showBank(player, keeper, depositing ? "§cYou have no Cooper Coins with you.§r" : "§cYou have no Cooper Coins in the bank yet.§r");
      howMany(player, depositing, most, (coins) => {
        const done = depositing ? deposit(player, keeper, coins) : withdraw(player, keeper, coins);
        if (done.result !== "done") return showBank(player, keeper, "§cThat didn't work. Try again!§r");
        const what = depositing ? `§aYou put ${coinsText(coins)} in the bank.§r` : `§aYou took out ${coinsText(coins)}.${done.dropped > 0 ? " Your bag is full, so some are on the floor." : ""}§r`;
        showBank(player, keeper, what);
      });
    })
    .catch(() => undefined);
}

/** Asks how many coins (a slider from 1 to `most`, all by default); with only 1 there is nothing to ask. */
function howMany(player: Player, depositing: boolean, most: number, then: (coins: number) => void): void {
  if (most === 1) return then(1);
  const form = new ModalFormData()
    .title(depositing ? "Deposit" : "Withdraw")
    .slider(depositing ? "Cooper Coins to put in the bank" : "Cooper Coins to take out", 1, most, { valueStep: 1, defaultValue: most })
    .submitButton(depositing ? "Deposit" : "Withdraw");
  showForm(player, form)
    .then((response) => {
      if (!response) return;
      const coins = response.formValues?.[0];
      if (response.canceled || typeof coins !== "number") return;
      then(Math.round(coins));
    })
    .catch(() => undefined);
}

/** A tap on a townsperson: a banker at work opens the bank (true: no hello). */
function tapped(keeper: Entity, player: Player): boolean {
  if (!isBankerAtWork(keeper)) return false;
  const now = system.currentTick;
  if (now - (lastOpened.get(player.id) ?? -BANK_COOLDOWN_TICKS) < BANK_COOLDOWN_TICKS) return true;
  lastOpened.set(player.id, now);
  opened.set(player.id, (opened.get(player.id) ?? 0) + 1);
  safe("turn", () => keeper.teleport(keeper.location, { facingLocation: player.getHeadLocation() }));
  showBank(player, keeper);
  return true;
}

/** Called once by main.ts. */
export function registerBank(): void {
  answerTaps((keeper, player) => {
    let took = false;
    safe("tap", () => void (took = tapped(keeper, player)));
    return took;
  });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    lastOpened.delete(playerId);
    opened.delete(playerId);
  });
  system.afterEvents.scriptEventReceive.subscribe(
    ({ id, message }) => {
      if (id === BANK_EVENT) {
        safe("bank event", () => {
          const ask = JSON.parse(message) as { player?: unknown; keeper?: unknown; action?: unknown; coins?: unknown };
          const player = world.getAllPlayers().find((p) => p.name === ask.player);
          if (!player || (ask.action !== "deposit" && ask.action !== "withdraw")) return;
          const keeper = typeof ask.keeper === "string" ? world.getEntity(ask.keeper) : undefined;
          const coins = typeof ask.coins === "number" ? ask.coins : NaN;
          const done = !keeper ? resultOf(player, "closed") : ask.action === "deposit" ? deposit(player, keeper, coins) : withdraw(player, keeper, coins);
          system.sendScriptEvent(BANK_RESULT_EVENT, JSON.stringify({ ...done, player: player.name, action: ask.action }));
        });
      } else if (id === BANK_STATE_EVENT) {
        safe("state event", () => {
          const player = world.getAllPlayers().find((p) => p.name === message.trim());
          if (player) system.sendScriptEvent(BANK_STATE_RESULT_EVENT, JSON.stringify({ player: player.name, balance: balanceOf(player), raw: player.getDynamicProperty(BANK_BALANCE_PROPERTY) ?? null, opened: opened.get(player.id) ?? 0 }));
        });
      }
    },
    { namespaces: ["furn"] },
  );
}
