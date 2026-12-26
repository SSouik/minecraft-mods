// The fields of a build kit blueprint: every farmland cell with the crop that grows on it, and where those cells are
// in the world once the building stands. Cooper City Life's farmers tend exactly these cells and nothing else
// (../farmer.ts). Pure maths, no game imports: Node tests it (tools/test/cooper-city-farmer.test.mjs).
import { AIR, KEEP, charAt, placeOf, sizeOf, type Blueprint, type Cardinal, type Cell } from "./types.js";

export const FARMLAND = "minecraft:farmland";

/** A crop cell of a blueprint: the cell of the crop itself (the farmland is the cell below) and the crop's block id. */
export interface FieldCell {
  cell: Cell;
  crop: string;
}

/** A crop cell of a building that stands: the crop's block (the farmland is the block below). */
export interface FieldPlace {
  x: number;
  y: number;
  z: number;
  crop: string;
}

function idAt(bp: Blueprint, col: number, row: number, layer: number): string | undefined {
  const ch = charAt(bp, col, row, layer);
  return ch === KEEP || ch === AIR ? undefined : bp.palette[ch]?.id;
}

/** Every cell of the blueprint that has a block on farmland: the fields, rows from the back, columns from the left. */
export function fieldsOf(bp: Blueprint): FieldCell[] {
  const [cols, rows, layers] = sizeOf(bp);
  const cells: FieldCell[] = [];
  for (let layer = 1; layer < layers; layer++)
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const crop = idAt(bp, col, row, layer);
        if (crop && idAt(bp, col, row, layer - 1) === FARMLAND) cells.push({ cell: [col, row, layer], crop });
      }
  return cells;
}

/** The fields of a building whose kit stood at `kit` and whose front faces `to`, placed with the builder's own transform. */
export function fieldPlacesOf(bp: Blueprint, kit: { x: number; y: number; z: number }, to: Cardinal): FieldPlace[] {
  return fieldsOf(bp).map(({ cell, crop }) => ({ ...placeOf(bp, kit, to, cell), crop }));
}
