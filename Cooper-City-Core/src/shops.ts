// The shops of Cooper City (2026-12-28): the barista of a Coffee Shop and the grocer of a Grocery Store (build kit
// workers, Cooper City Town + Cooper City Life) sell Cooper City Food for Cooper Coins.
//
// A tap on a shopkeeper who is at work (isAtWork in townspeople.ts: a kit worker near its work spot) opens the shop
// menu instead of the hello: an ActionFormData with the shop's name, the coins you have and one button per item
// with its icon and price. A shopkeeper away from work, or anybody else, says hello as before.
//
// Buying is buy() (player, shopkeeper, item), which makes no use of the form, so the GameTests can drive it with
// the script event SHOP_BUY_EVENT:
//  - Checks first, nothing changes when one fails: the shopkeeper sells (a barista or grocer at work), the item is
//    on its list and exists (Cooper City Food is on), the player is near and has the coins.
//  - Then the coins are taken out of the inventory, and the item is given with `give` (an item added by script can
//    stay invisible, see cars.ts). With no room for it, it is dropped at the player's feet. Should giving fail
//    anyway, the coins are given back: coins are never taken without the item.
// With Cooper City Food off there is nothing to sell, and the shopkeeper says hello like everybody.
//
// THE CRATE (2026-12-28). A shop with `crate: true` (the grocery store) also sells what the farmers brought to its
// delivery crate (the blueprint's `crate`, a barrel; ../farmer.ts fills it): every CRATE_GOODS item in it, at
// CRATE_PRICE, while the crate has some. The grocer finds the crate from its workplace (WORKPLACE_PROPERTY: the
// building's blueprint, kit place and facing). A sale takes one out of the crate; it is checked to be there before
// the coins are taken, and should anything after paying fail, the coins go back and the item back into the crate.
import { ItemStack, ItemTypes, system, world, type Entity, type Player, type Container } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { showForm } from "./forms.js";
import { BLUEPRINTS, placeOf, type Cardinal } from "./blueprints/index.js";
import { CARDINALS, blockAt } from "./buildkits.js";
import { WORKPLACE_PROPERTY, answerTaps, isAtWork, isKid, jobOf, say, type Job } from "./townspeople.js";
import { coinsText, noteShopSpending } from "./mayor.js";

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
export const COIN = "furn:cooper_coin";
/** A full stack of Cooper Coins. */
const COIN_STACK = 64;
/** One item for sale: its id, its name on the button (as in Cooper City Food's en_US.lang) and its price in Cooper Coins. */
export interface ShopItem {
  item: string;
  name: string;
  price: number;
  /** Sold out of the delivery crate: how many are in it. */
  inCrate?: number;
  /** The menu's icon (default textures/items/<id without namespace>). */
  icon?: string;
}
export interface Shop {
  /** Whose shop it is. */
  job: Job;
  /** The menu's title. */
  title: string;
  /** What they say in chat after a sale; {name} is the shopkeeper, {item} what was bought. */
  thanks: readonly string[];
  items: readonly ShopItem[];
  /** Also sells the CRATE_GOODS in the building's delivery crate. */
  crate?: boolean;
}
/** The shops and their prices. The daily taxes are 3 a worker and 1 a resident, so a small town buys a few things a day. */
export const SHOPS: Record<"coffee_shop" | "grocery_store", Shop> = {
  coffee_shop: {
    job: "barista",
    title: "Coffee Shop",
    thanks: ["{name}: Here's your {item}. Enjoy!", "{name}: One {item}, coming right up!", "{name}: Thank you! Have a lovely day!"],
    items: [
      { item: "furn:takeaway_coffee", name: "Coffee", price: 2 },
      { item: "furn:hot_cocoa", name: "Hot Cocoa", price: 2 },
      { item: "furn:latte", name: "Latte", price: 3 },
      { item: "furn:blueberry_muffin", name: "Blueberry Muffin", price: 2 },
      { item: "furn:chocolate_chip_cookie", name: "Chocolate Chip Cookie", price: 1 },
      { item: "furn:croissant", name: "Croissant", price: 2 },
    ],
  },
  grocery_store: {
    job: "grocer",
    title: "Grocery Store",
    crate: true,
    thanks: ["{name}: Thanks for shopping with us!", "{name}: One {item}. Fresh today!", "{name}: Thank you! Come again soon!"],
    items: [
      { item: "furn:bread_loaf", name: "Bread Loaf", price: 2 },
      { item: "furn:red_apple", name: "Red Apple", price: 1 },
      { item: "furn:banana", name: "Banana", price: 1 },
      { item: "furn:cheese_wedge", name: "Cheese Wedge", price: 2 },
      { item: "furn:milk_carton", name: "Milk Carton", price: 2 },
    ],
  },
};
export type ShopId = keyof typeof SHOPS;
/** What a farmer may bring to the crate that the grocer sells (item -> name and menu icon), and its price. */
export const CRATE_PRICE = 1;
const WOOL_COLOURS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];
const title = (id: string): string => id.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const CRATE_GOODS: Record<string, { name: string; icon: string }> = {
  "minecraft:wheat": { name: "Wheat", icon: "textures/items/wheat" },
  "minecraft:carrot": { name: "Carrot", icon: "textures/items/carrot" },
  "minecraft:potato": { name: "Potato", icon: "textures/items/potato" },
  "minecraft:beetroot": { name: "Beetroot", icon: "textures/items/beetroot" },
  "minecraft:egg": { name: "Egg", icon: "textures/items/egg" },
  "minecraft:milk_bucket": { name: "Milk Bucket", icon: "textures/items/bucket_milk" },
  "minecraft:beef": { name: "Raw Beef", icon: "textures/items/beef_raw" },
  "minecraft:porkchop": { name: "Raw Porkchop", icon: "textures/items/porkchop_raw" },
  "minecraft:chicken": { name: "Raw Chicken", icon: "textures/items/chicken_raw" },
  "minecraft:mutton": { name: "Raw Mutton", icon: "textures/items/mutton_raw" },
  ...Object.fromEntries(WOOL_COLOURS.map((c) => [`minecraft:${c}_wool`, { name: `${title(c)} Wool`, icon: `textures/blocks/wool_colored_${c === "light_gray" ? "silver" : c}` }])),
};
/** How near the shopkeeper a player must be when the sale happens (blocks; a tap reaches about 4, the menu may stay open while they step back). */
const SHOP_REACH = 8;
/** Ticks before the same player's tap opens a shop again (a tap can arrive as two events). */
const SHOP_COOLDOWN_TICKS = 10;
const NAME_COLOUR = "§e";
/**
 * Script events (namespace furn), for the GameTests:
 *  - `furn:shop_buy {"player": name, "keeper": entity id, "item": id}`: buy() as if picked in the menu, answered
 *    with furn:shop_buy_result (JSON BuyResult plus player and item).
 *  - `furn:shop_state <player name>` is answered with furn:shop_state_result: how often a tap opened a shop for
 *    them, and the shop and items of the last one.
 */
const SHOP_BUY_EVENT = "furn:shop_buy";
const SHOP_BUY_RESULT_EVENT = "furn:shop_buy_result";
const SHOP_STATE_EVENT = "furn:shop_state";
const SHOP_STATE_RESULT_EVENT = "furn:shop_state_result";

// The game provides console (it writes to the content log); tsconfig has no DOM types.
declare const console: { warn(message: string): void };
const warned = new Set<string>();
function safe(label: string, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    if (warned.has(label)) return;
    warned.add(label);
    console.warn(`[Cooper City] shops ${label}: ${String(err)}`);
  }
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const nameOf = (person: Entity): string => `${NAME_COLOUR}${person.nameTag || "the shopkeeper"}§r`;

// ===== The shop =====
/** The shop this townsperson keeps right now: a barista or grocer at work. Anybody else keeps none. */
export function shopOf(keeper: Entity): ShopId | undefined {
  if (!keeper.isValid || isKid(keeper) || !isAtWork(keeper)) return undefined;
  const job = jobOf(keeper);
  return (Object.keys(SHOPS) as ShopId[]).find((id) => SHOPS[id].job === job);
}

/** What a shop has on its shelves: the items of its list that exist (Cooper City Food is on), then what is in its crate. */
export function onSale(shop: ShopId, keeper?: Entity): ShopItem[] {
  const shelves = SHOPS[shop].items.filter((i) => ItemTypes.get(i.item) !== undefined);
  if (!SHOPS[shop].crate || !keeper) return shelves;
  const crate = crateOf(keeper);
  if (!crate) return shelves;
  const stock = crateStock(crate);
  const fromCrate = Object.entries(CRATE_GOODS)
    .filter(([item]) => (stock.get(item) ?? 0) > 0)
    .map(([item, { name, icon }]) => ({ item, name, price: CRATE_PRICE, inCrate: stock.get(item)!, icon }));
  return [...shelves, ...fromCrate];
}

// ===== The crate =====
/** The delivery crate of a shopkeeper's building (its workplace's blueprint `crate`), when it is there and loaded. */
export function crateOf(keeper: Entity): Container | undefined {
  try {
    const place = JSON.parse(String(keeper.getDynamicProperty(WORKPLACE_PROPERTY) ?? "null")) as { blueprint?: unknown; dimension?: unknown; kit?: { x?: unknown; y?: unknown; z?: unknown }; facing?: unknown } | null;
    if (!place || typeof place.blueprint !== "string" || !Object.hasOwn(BLUEPRINTS, place.blueprint) || place.dimension !== keeper.dimension.id) return undefined;
    const bp = BLUEPRINTS[place.blueprint]!;
    const { x, y, z } = place.kit ?? {};
    if (!bp.crate || typeof x !== "number" || typeof y !== "number" || typeof z !== "number" || !CARDINALS.includes(place.facing as Cardinal)) return undefined;
    const block = blockAt(keeper.dimension, placeOf(bp, { x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }, place.facing as Cardinal, bp.crate.at));
    return block?.getComponent("minecraft:inventory")?.container ?? undefined;
  } catch {
    return undefined;
  }
}
/** How many of each item are in a crate. */
function crateStock(crate: Container): Map<string, number> {
  const stock = new Map<string, number>();
  for (let slot = 0; slot < crate.size; slot++) {
    const stack = crate.getItem(slot);
    if (stack) stock.set(stack.typeId, (stock.get(stack.typeId) ?? 0) + stack.amount);
  }
  return stock;
}
/** Takes one of an item out of the crate (the last slot first). False when there is none. */
function takeFromCrate(crate: Container, item: string): boolean {
  for (let slot = crate.size - 1; slot >= 0; slot--) {
    const stack = crate.getItem(slot);
    if (stack?.typeId !== item) continue;
    if (stack.amount <= 1) crate.setItem(slot, undefined);
    else {
      stack.amount -= 1;
      crate.setItem(slot, stack);
    }
    return true;
  }
  return false;
}

// ===== Coins =====
const inventoryOf = (player: Player): Container | undefined => player.getComponent("minecraft:inventory")?.container;

/** The Cooper Coins in a player's inventory. */
export function coinsOf(player: Player): number {
  const inv = inventoryOf(player);
  if (!inv) return 0;
  let coins = 0;
  for (let slot = 0; slot < inv.size; slot++) {
    const stack = inv.getItem(slot);
    if (stack?.typeId === COIN) coins += stack.amount;
  }
  return coins;
}

/** Takes exactly this many coins out of the inventory, from the last slot backwards (the hotbar last). False, and nothing taken, without enough. */
export function takeCoins(player: Player, coins: number): boolean {
  const inv = inventoryOf(player);
  if (!inv || coinsOf(player) < coins) return false;
  let left = coins;
  for (let slot = inv.size - 1; slot >= 0 && left > 0; slot--) {
    const stack = inv.getItem(slot);
    if (stack?.typeId !== COIN) continue;
    if (stack.amount <= left) {
      left -= stack.amount;
      inv.setItem(slot, undefined);
    } else {
      stack.amount -= left;
      left = 0;
      inv.setItem(slot, stack);
    }
  }
  return true;
}

/** How many Cooper Coins still fit in the inventory (space on coin stacks, and empty slots). */
export function coinRoom(player: Player): number {
  const inv = inventoryOf(player);
  if (!inv) return 0;
  let room = 0;
  for (let slot = 0; slot < inv.size; slot++) {
    const stack = inv.getItem(slot);
    if (!stack) room += COIN_STACK;
    else if (stack.typeId === COIN) room += Math.max(0, stack.maxAmount - stack.amount);
  }
  return room;
}

/** Room for one more of this item: an empty slot, or a stack of it that isn't full. */
function hasRoomFor(player: Player, item: string): boolean {
  const inv = inventoryOf(player);
  if (!inv) return false;
  if (inv.emptySlotsCount > 0) return true;
  for (let slot = 0; slot < inv.size; slot++) {
    const stack = inv.getItem(slot);
    if (stack?.typeId === item && stack.amount < stack.maxAmount) return true;
  }
  return false;
}

// ===== Buying =====
/**
 * What buy() did: "bought" (paid `price`, the item given or `dropped` at the feet), "short" (`need` more coins),
 * "closed" (not a shopkeeper at work), "unknown" (not sold here, Cooper City Food is off, or none left in the crate), "away" (the player
 * isn't near the shopkeeper), "failed" (the item couldn't be given; the coins were given back).
 * `coins` is what the player holds afterwards.
 */
export interface BuyResult {
  result: "bought" | "short" | "closed" | "unknown" | "away" | "failed";
  price: number;
  need: number;
  coins: number;
  dropped: boolean;
}

/** A player buys one item from a shopkeeper. Everything is checked before anything changes. */
export function buy(player: Player, keeper: Entity, item: string): BuyResult {
  const answer = (result: BuyResult["result"], price = 0, need = 0, dropped = false): BuyResult => ({ result, price, need, coins: coinsOf(player), dropped });
  const shop = shopOf(keeper);
  if (!shop) return answer("closed");
  const ware = onSale(shop, keeper).find((i) => i.item === item);
  if (!ware) return answer("unknown");
  if (player.dimension.id !== keeper.dimension.id) return answer("away");
  const { x, y, z } = player.location, at = keeper.location;
  if (Math.hypot(x - at.x, y - at.y, z - at.z) > SHOP_REACH) return answer("away");
  const have = coinsOf(player);
  if (have < ware.price) return answer("short", ware.price, ware.price - have);
  if (!takeCoins(player, ware.price)) return answer("short", ware.price, ware.price - coinsOf(player));
  // Paid: now the item. Room is looked at after paying (the coins may have freed a slot).
  let dropped = false;
  let crate: Container | undefined;
  try {
    if (ware.inCrate !== undefined) {
      crate = crateOf(keeper);
      if (!crate || !takeFromCrate(crate, ware.item)) {
        crate = undefined;
        throw new Error("not in the crate");
      }
    }
    if (hasRoomFor(player, ware.item)) {
      const done = player.runCommand(`give @s ${ware.item} 1`);
      if (done.successCount === 0) throw new Error("give failed");
    } else {
      player.dimension.spawnItem(new ItemStack(ware.item, 1), player.location);
      dropped = true;
    }
  } catch {
    // Never coins without the item: they go back (and what came out of the crate goes back in).
    player.runCommand(`give @s ${COIN} ${ware.price}`);
    if (crate) safe("back in the crate", () => void crate!.addItem(new ItemStack(ware.item, 1)));
    return answer("failed", ware.price);
  }
  safe("spending", () => noteShopSpending(ware.price));
  safe("thanks", () => say(keeper, pick(SHOPS[shop].thanks).replaceAll("{name}", nameOf(keeper)).replaceAll("{item}", ware.name)));
  return answer("bought", ware.price, 0, dropped);
}

// ===== The menu =====
/** Per player: when a tap last opened a shop, how often it did, and what it showed (for the GameTests). */
const lastOpened = new Map<string, number>();
const opened = new Map<string, { count: number; shop: ShopId; items: string[] }>();

/** The shop menu. `note` goes at the top (what just happened). After a choice it opens again, until closed. */
function showShop(player: Player, keeper: Entity, shop: ShopId, note = ""): void {
  if (!player.isValid || !keeper.isValid) return;
  const items = onSale(shop, keeper);
  const coins = coinsOf(player);
  const lines = [note, note ? "" : undefined, `Hi! I'm ${keeper.nameTag || "the shopkeeper"}. What would you like?`, "", `You have §l${coinsText(coins)}§r.`].filter((l) => l !== undefined);
  const form = new ActionFormData().title(SHOPS[shop].title).body(lines.join("\n"));
  for (const ware of items) form.button(`${ware.name}${ware.inCrate !== undefined ? ` (${ware.inCrate} fresh from the farm)` : ""}\n${coinsText(ware.price)}`, ware.icon ?? `textures/items/${ware.item.split(":")[1]}`);
  // showForm() waits while the tap's own screen closes (phones and iPads). Closed, or not a real player: nothing to do.
  showForm(player, form)
    .then((response) => {
      if (!response || response.canceled || response.selection === undefined) return;
      const ware = items[response.selection];
      if (!ware) return;
      const done = buy(player, keeper, ware.item);
      if (done.result === "bought") showShop(player, keeper, shop, `§aThank you! Here is your ${ware.name}.${done.dropped ? " Your bag is full, so it's on the floor." : ""}§r`);
      else if (done.result === "short") showShop(player, keeper, shop, `§cYou need ${done.need} more Cooper Coin${done.need === 1 ? "" : "s"} for the ${ware.name}.§r`);
    })
    .catch(() => undefined);
}

/** A tap on a townsperson: a shopkeeper at work opens the shop (true: no hello). */
function tapped(keeper: Entity, player: Player): boolean {
  const shop = shopOf(keeper);
  if (!shop) return false;
  const items = onSale(shop, keeper);
  if (items.length === 0) return false;
  const now = system.currentTick;
  if (now - (lastOpened.get(player.id) ?? -SHOP_COOLDOWN_TICKS) < SHOP_COOLDOWN_TICKS) return true;
  lastOpened.set(player.id, now);
  opened.set(player.id, { count: (opened.get(player.id)?.count ?? 0) + 1, shop, items: items.map((i) => i.item) });
  safe("turn", () => keeper.teleport(keeper.location, { facingLocation: player.getHeadLocation() }));
  showShop(player, keeper, shop);
  return true;
}

/** Called once by main.ts. */
export function registerShops(): void {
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
      if (id === SHOP_BUY_EVENT) {
        safe("buy event", () => {
          const ask = JSON.parse(message) as { player?: unknown; keeper?: unknown; item?: unknown };
          const player = world.getAllPlayers().find((p) => p.name === ask.player);
          const keeper = typeof ask.keeper === "string" ? world.getEntity(ask.keeper) : undefined;
          if (!player || typeof ask.item !== "string") return;
          const done: BuyResult = keeper ? buy(player, keeper, ask.item) : { result: "closed", price: 0, need: 0, coins: coinsOf(player), dropped: false };
          system.sendScriptEvent(SHOP_BUY_RESULT_EVENT, JSON.stringify({ ...done, player: player.name, item: ask.item }));
        });
      } else if (id === SHOP_STATE_EVENT) {
        safe("state event", () => {
          const player = world.getAllPlayers().find((p) => p.name === message.trim());
          if (player) system.sendScriptEvent(SHOP_STATE_RESULT_EVENT, JSON.stringify({ player: player.name, opened: 0, shop: "", items: [], ...opened.get(player.id) }));
        });
      }
    },
    { namespaces: ["furn"] },
  );
}
