// The Souls RNG Guide: a signed book every player gets on first join (after the random power roll) and from /guide.
// Page 1 is the cover, page 2 how to use a power, then one page per element in ELEMENTS order.
// Bedrock limits: at most 256 characters a page (colour codes count), 50 pages, a 16-character title.
// The kids read this: what each power does for them, no numbers they can't see in game.

import { ItemStack, type Player } from "@minecraft/server";
import type { Element } from "./types.js";

export const GUIDE_ITEM = "minecraft:writable_book";
export const GUIDE_TITLE = "Souls RNG Guide";
export const GUIDE_AUTHOR = "Souls RNG";
export const GUIDE_PAGE_LIMIT = 256;

/** What each power does, by element id. Every element needs a page (a GameTest checks it). */
const POWER_PAGES: Record<string, string> = {
  fire: "Stream: flames that set mobs on fire\nSpecial: a fireball\nPerks: Fire Resistance, a fire trail when you move\nWeapon: Fire Sword, sets mobs on fire",
  ice: "Stream: ice shards that slow mobs and put out fires\nSpecial: ice spikes burst out of the ground in a line and toss mobs up\nPerks: walk on water as frost, skate fast on ice and snow, no freezing\nWeapon: Icicle Spear, freezes mobs",
  wind: "Stream: a gust that pushes mobs away\nSpecial: a wind ball that makes a tornado\nPerks: no fall damage, Jump Boost, glide like an elytra, faster flying\nWeapon: Wind Glaive, launches mobs up into the air",
  poison: "Stream: a toxic cloud\nSpecial: a poison ball that leaves a poison cloud\nSpreading poison: a poisoned mob that dies bursts and poisons mobs near it\nPerk: cures your Poison\nWeapon: Venom Dagger, poisons and withers",
  lightning: "Stream: an electric arc that jumps on to more mobs\nSpecial: a lightning storm where you look (it charges creepers!)\nPerk: Speed\nWeapon: Thunder Hammer, stuns mobs and sometimes calls down lightning",
  water: "Stream: a water jet that puts out fires\nSpecial: a big wave that sweeps mobs away\nPerk: breathe underwater (any Water gear too)\nWeapon: Tide Trident. Use throws it and it flies back. Sneak + use is still the wave",
  earth: "Stream: a blast of rocks\nSpecial: a meteor falls from the sky where you look and leaves a crater\nWeapon: Boulder Axe, a ground slam that knocks mobs up",
  nature: "Stream: leaves and vines that slow mobs and heal friends\nSpecial: a seed ball, then vines grab mobs and hold them\nPerk: heal fast when hurt\nWeapon: Thorn Whip-Sword, roots mobs and heals you. Swing at a mob a few blocks away to whip it",
  light: "Stream: a golden beam, extra strong on undead, heals friends\nSpecial: a ball of light that bursts in a flash\nPerk: Night Vision\nWeapon: Sun Lance, weakens mobs, extra hurt to undead\nHealer of friends, destroyer of undead!",
  shadow: "Stream: shadow smoke that withers mobs\nSpecial: a black hole that pulls mobs in, then blows up\nPerks: Night Vision, invisible while flying\nWeapon: Shadow Scythe, blinds and weakens mobs",
  lava: "Stream: blobs of lava that burn\nSpecial: a volcano rises out of the ground and shoots magma bombs\nPerk: Fire Resistance\nWeapon: Magma Greatsword, sets mobs on fire",
  crystal: "Stream: a solid amethyst beam\nSpecial: a crystal ball that traps mobs in a crystal cage\nWeapon: Amethyst Blade, slows mobs with crystal shards",
  void: "Stream: a rift beam, mobs it hits may blink away\nSpecial: blink to where you look, or swap places with a mob\nPerks: no fall damage, endermen stay calm\nWeapon: Rift Katana, warps mobs away from you",
  soul: "Stream: soul fire that heals you\nSpecial: three spirit wolves hunt mobs for you\nSouls: kill 10 mobs while holding it, then call a giant wolf\nPerk: run fast on soul sand\nWeapon: Soul Staff. Use fires a soul blast",
};

const COVER =
  "§l§5Souls RNG§r\n§8The Guide§r\n\nFourteen elemental powers. You rolled one when you joined!\n\nNext page: how to use a power.\nThen one page for each power.\n\n/guide gives you a new copy.";

const HOW_TO =
  "§lHow to use§r\nHold use: stream\nSneak + use: special\nHold jump in the air: fly\nHold it: its perks\nWeapon: the same powers, plus its own hit\nCape + armour: a bonus\nFriends are safe: players, pets, villagers, golems, farm animals\n/reroll: a new power";

/** The pages, in order: cover, how to use, then one page per element (title in the element's colour). */
export function guidePages(elements: Record<string, Element>): string[] {
  const pages = [COVER, HOW_TO];
  for (const [id, element] of Object.entries(elements)) pages.push(`§l${element.label}§r\n\n${POWER_PAGES[id] ?? ""}`);
  return pages;
}

/** Element ids that have no page text yet (the GameTest expects none). */
export function missingGuidePages(elements: Record<string, Element>): string[] {
  return Object.keys(elements).filter((id) => !POWER_PAGES[id]);
}

/** A signed Souls RNG Guide. */
export function makeGuide(elements: Record<string, Element>): ItemStack {
  const book = new ItemStack(GUIDE_ITEM);
  const pages = book.getComponent("minecraft:book");
  if (!pages) throw new Error(`${GUIDE_ITEM} has no book component`);
  pages.setContents(guidePages(elements));
  pages.signBook(GUIDE_TITLE, GUIDE_AUTHOR);
  return book;
}

/** Puts a guide in the first free inventory slot (dropped at their feet if the inventory is full). */
export function giveGuide(player: Player, elements: Record<string, Element>): void {
  const book = makeGuide(elements);
  const inv = player.getComponent("minecraft:inventory")?.container;
  const left = inv ? inv.addItem(book) : book;
  if (left) player.dimension.spawnItem(left, player.location);
}
