// ===== The element registry =====
// Adding an element: create src/elements/<id>.ts exporting `export const <id>: Element = {...}`,
// then add ONE import line and ONE entry below. The key is the element id: the power item is elem:<id>_power
// and its "elem:power": { "element": "<id>" }. An optional weapon (Element.weapon, e.g. elem:fire_sword) carries the same
// "elem:power" component and gives the same powers (core/items.ts).
// Order matters only for lists shown to players: /elem:suit's element choices follow it. Keep new elements at the end
// (the eye colour index variable.elem_eye in the cape attachables counts 1..n in the same order).
import type { Element } from "../core/types.js";
import { fire } from "./fire.js";
import { ice } from "./ice.js";
import { wind } from "./wind.js";
import { poison } from "./poison.js";
import { lightning } from "./lightning.js";
import { water } from "./water.js";
import { earth } from "./earth.js";
import { nature } from "./nature.js";
import { light } from "./light.js";
import { shadow } from "./shadow.js";
import { lava } from "./lava.js";
import { crystal } from "./crystal.js";
import { voidElement } from "./void.js";
import { soul } from "./soul.js";

export const ELEMENTS: Record<string, Element> = {
  fire,
  ice,
  wind,
  poison,
  lightning,
  water,
  earth,
  nature,
  light,
  shadow,
  lava,
  crystal,
  void: voidElement,
  soul,
};
