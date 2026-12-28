// The 2D layout of a build kit blueprint: what every column of its footprint is at ground level (a wall, the door,
// a window, a field, ...). The placement preview draws it on the ground before the building is built
// (../kitplacer.ts). Pure maths, no game imports: Node tests it (tools/test/cooper-city-blueprints.test.mjs).
import { AIR, CLOCKWISE, KEEP, cellOffset, charAt, sizeOf, type Blueprint, type Cardinal } from "./types.js";

/**
 * What a column of the footprint is, seen from above:
 * door (the front door or gate: where the kit goes), window, wall (walls and fences), floor (inside a building),
 * path, field (farmland), water, pen (the open floor of an animal pen: Blueprint.animals), yard (everything else:
 * grass, or ground the building leaves alone).
 */
export type CellKind = "door" | "window" | "wall" | "floor" | "path" | "field" | "water" | "pen" | "yard";
export const CELL_KINDS: CellKind[] = ["door", "window", "wall", "floor", "path", "field", "water", "pen", "yard"];

/** Layers (above the ground layer) looked at for doors and walls / for windows, which often sit one block higher. */
const BODY_LAYERS = [1, 2];
const WINDOW_LAYERS = [1, 2, 3];
/** Block ids, tested in this order. */
const DOOR = /door|fence_gate/;
const WINDOW = /window|glass/;
const WALL = /masonry$|planks$|_log$|fence$|_wall$|bricks$|brick_block$|concrete$|quartz_block$|iron_block$/;
/** Ground layer ids. */
const PATH = /grass_path|gravel|cobblestone$|gray_concrete$/;
const FIELD = /farmland/;
const WATER = /water/;
const NOT_FLOOR = /grass_block|dirt|sand$/;

function idAt(bp: Blueprint, col: number, row: number, layer: number): string | undefined {
  const ch = charAt(bp, col, row, layer);
  return ch === KEEP || ch === AIR ? undefined : bp.palette[ch]?.id;
}

/** What the column [col, row] of a blueprint is (see CellKind). The kit's own column is always the door. */
export function kindOf(bp: Blueprint, col: number, row: number): CellKind {
  if (col === bp.kit[0] && row === bp.kit[1]) return "door";
  const body = BODY_LAYERS.map((layer) => idAt(bp, col, row, layer));
  if (body.some((id) => id && DOOR.test(id))) return "door";
  if (WINDOW_LAYERS.some((layer) => WINDOW.test(idAt(bp, col, row, layer) ?? ""))) return "window";
  if (body[0] && WALL.test(body[0])) return "wall";
  if (bp.animals?.some((a) => col >= a.from[0] && col <= a.to[0] && row >= a.from[1] && row <= a.to[1])) return "pen";
  const ground = idAt(bp, col, row, 0);
  if (!ground) return "yard";
  if (WATER.test(ground)) return "water";
  if (FIELD.test(ground)) return "field";
  if (PATH.test(ground)) return "path";
  return NOT_FLOOR.test(ground) ? "yard" : "floor";
}

/** One column of the footprint, placed: where it is from the kit (blocks), and which of its sides are the footprint's edge. */
export interface LayoutCell {
  col: number;
  row: number;
  kind: CellKind;
  /** Blocks from the kit, for a building whose front faces the given way. */
  x: number;
  z: number;
  /** Unit steps towards the outside, one per side of this cell that is on the outline (none inside the footprint). */
  edges: { x: number; z: number }[];
}

/** Is the column part of the building at all: not " " (left alone) in every layer? The House with a garage leaves the
 *  ground in front of the house alone (the driveway is only in front of the garage): those columns are not on the map. */
export function inLayout(bp: Blueprint, col: number, row: number): boolean {
  return bp.layers.some((layer) => (layer[row]?.[col] ?? KEEP) !== KEEP);
}

/**
 * Every column of the footprint (rows from the back to the front, columns from the left) for a building whose front
 * faces `to`. The offsets are the builder's own (cellOffset), so the preview is where the blocks will go.
 */
export function layoutOf(bp: Blueprint, to: Cardinal): LayoutCell[] {
  const [cols, rows] = sizeOf(bp);
  const cells: LayoutCell[] = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      if (!inLayout(bp, col, row)) continue;
      const at = cellOffset(bp, [col, row, bp.kit[2]], to);
      const edges: { x: number; z: number }[] = [];
      for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (col + dc >= 0 && col + dc < cols && row + dr >= 0 && row + dr < rows && inLayout(bp, col + dc, row + dr)) continue;
        const out = cellOffset(bp, [col + dc, row + dr, bp.kit[2]], to);
        edges.push({ x: out.x - at.x, z: out.z - at.z });
      }
      cells.push({ col, row, kind: kindOf(bp, col, row), x: at.x, z: at.z, edges });
    }
  return cells;
}

/** The layout as text, one character per column (a map with the player standing below it), for tests and previews. */
export const KIND_LETTERS: Record<CellKind, string> = { door: "D", window: "o", wall: "#", floor: "_", path: ":", field: "f", water: "~", pen: "p", yard: "." };
export function layoutMap(bp: Blueprint): string[] {
  const [cols, rows] = sizeOf(bp);
  return Array.from({ length: rows }, (_, row) => Array.from({ length: cols }, (_, col) => (inLayout(bp, col, row) ? KIND_LETTERS[kindOf(bp, col, row)] : " ")).join(""));
}

/**
 * The way a building's front faces for a player looking along `yaw` (degrees: 0 = south, 90 = west, 180 or -180 =
 * north, -90 = east): towards the player, the opposite of where they look, plus `turns` quarter turns clockwise.
 */
export function facingFor(yaw: number, turns = 0): Cardinal {
  const looks = (["south", "west", "north", "east"] as Cardinal[])[((Math.round(yaw / 90) % 4) + 4) % 4];
  return CLOCKWISE[(((CLOCKWISE.indexOf(looks) + 2 + turns) % 4) + 4) % 4];
}
