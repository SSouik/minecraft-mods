// Types for build/blueprints.js, which tools/gametest.mjs writes before each run: it re-exports Cooper City Core's
// compiled build kit blueprints (Cooper-City-Core/src/blueprints/, copied next to it). Only what the tests use.
export type Cardinal = "north" | "east" | "south" | "west";
export interface Spec {
  id: string;
  states?: Record<string, string | number | boolean>;
}
export interface Entry extends Spec {
  fallback?: Spec;
  part?: boolean;
}
export interface Blueprint {
  id: string;
  name: string;
  kit: [number, number, number];
  foundation: Spec;
  worker: { job: string; spot: [number, number, number] };
  /** Animal pens (the Animal Farm): `count` of `type` move into the box of cells from `from` to `to`. */
  animals?: { pen: string; type: string; count: number; from: [number, number, number]; to: [number, number, number] }[];
  /** The delivery crate of a shop: the container, and where the one delivering stands. */
  crate?: { at: [number, number, number]; from: [number, number, number] };
  vehicles?: { type: string; at: [number, number, number]; facing: Cardinal }[];
  palette: Record<string, Entry>;
  layers: string[][];
  /** The House with its options (house-options.ts): the kit it belongs to, and where the car parks ([column, row], halves allowed). */
  variantOf?: string;
  parking?: [number, number];
  /** A staircase (the 2-story house): the cell before the first step and the landing at the top, feet cells. */
  stairs?: { bottom: [number, number, number]; top: [number, number, number] };
}
export declare const BLUEPRINTS: Record<string, Blueprint>;
/** The House with a garage (house_garage) or a driveway (house_driveway): the House Kit's options. */
export declare const HOUSE_VARIANTS: Record<string, Blueprint>;
export declare const SELFTEST: Blueprint;
/** The House Kit's colours (house-options.ts): a house blueprint with its walls, roof and front door swapped, and its painted id. */
export interface HouseColours {
  walls: string;
  roof: string;
  door: string;
}
export declare const DEFAULT_COLOURS: HouseColours;
export declare function paintedBlueprint(bp: Blueprint, colours: HouseColours): Blueprint;
/** The gender a townsperson look (minecraft:variant) shows (house-options.ts): m, w (grown-ups), b, g (kids). */
export declare function genderOfVariant(variant: number): "m" | "w" | "b" | "g" | undefined;
/** The biggest building a kit may build (columns x rows x layers), and a test hall exactly that big. */
export declare const MAX_SIZE: { readonly cols: number; readonly rows: number; readonly layers: number };
export declare const SELFTEST_BIG: Blueprint;
/** The placement map (Core's src/blueprints/layout.ts): one cell per column of the footprint, x / z in blocks from the kit. */
export interface LayoutCell {
  col: number;
  row: number;
  kind: "door" | "window" | "wall" | "floor" | "path" | "field" | "water" | "pen" | "yard";
  x: number;
  z: number;
  edges: { x: number; z: number }[];
}
export declare function layoutOf(bp: Blueprint, to: Cardinal): LayoutCell[];
export declare function inLayout(bp: Blueprint, col: number, row: number): boolean;
/** A building's animal pens in world blocks (Core's src/blueprints/records.ts): from its record, or from the built event's kit and facing. */
export interface PenBox {
  id: string;
  type: string;
  count: number;
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}
export declare function pensOf(bp: Blueprint, origin: { x: number; y: number; z: number }, facing: Cardinal): PenBox[];
