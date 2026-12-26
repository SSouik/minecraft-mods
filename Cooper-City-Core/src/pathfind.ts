// Finding a way over the blocks for somebody two blocks tall (a townsperson): A* on the block grid.
// Pure: it never touches the game. The caller says which cells are free (walking.ts asks the world;
// tools/test/cooper-city-walking.test.mjs uses little maps), so `npm test` checks the rules without Minecraft.
//
// The rules:
// - Somebody stands in a cell when it and the cell above are free and the cell below is not (or, when the caller
//   says what a floor is (PathOptions.floor): the cell below is a floor. Water and fences are neither free nor a floor).
// - Eight directions on one level. A diagonal step needs both cells beside it free at feet and head height,
//   so nobody cuts a corner.
// - A step up of one block, only straight, and only with room to jump (the cell above the head free).
// - A drop of at most MAX_DROP blocks, only straight.
// - There: the target's column, at most GOAL_Y_SLACK blocks above or below the target.

// ===== TUNABLES: change these, rebuild, deploy, /reload =====
/** At most this many cells are looked at per search (a 60-block walk through a town needs a few hundred; a sealed-off target uses them all). */
export const MAX_NODES = 12000;
/** The search pauses (yields) after this many cells, so system.runJob spreads a long one over several ticks. */
export const NODES_PER_STEP = 400;
/** Falls of up to this many blocks are fine. */
export const MAX_DROP = 3;
/** The way ends in the target's column, this many blocks above or below the target at most (so the floor block under the feet works as a target too). */
export const GOAL_Y_SLACK = 1;
/** What a step costs (a flat step is 1, a diagonal one DIAGONAL_COST): a step up, and each block of a drop, cost this much more. */
const DIAGONAL_COST = 1.414;
const STEP_UP_COST = 0.5;
const DROP_COST = 0.2;
/** simplify(): half the walker's width plus a little (blocks), and how often along a straight line its footprint is checked (blocks). */
const HALF_WIDTH = 0.31;
const LINE_SAMPLE = 0.25;

/** A block position (whole numbers): where the feet are. */
export interface Cell {
  x: number;
  y: number;
  z: number;
}
/** Is this cell open for a walker (air, grass, an open doorway)? Everything else is a wall or a floor. */
export type Free = (x: number, y: number, z: number) => boolean;
export interface PathOptions {
  /** Instead of MAX_NODES. */
  maxNodes?: number;
  /** Instead of NODES_PER_STEP. */
  nodesPerStep?: number;
  /** Instead of MAX_DROP. */
  maxDrop?: number;
  /** false: every cell of the way is returned; otherwise the points a straight walk skips are left out (simplify()). */
  simplify?: boolean;
  /**
   * Can somebody stand on the block in this cell? Without it every cell that isn't free is a floor. For blocks that
   * are in the way but nothing to stand on: water, and fences and walls (a block and a half high: no step up onto them).
   */
  floor?: Free;
}

/**
 * Remembers every answer of `free`, so each cell is asked once however often the search looks at it.
 * The key is a number that is different for every cell within 4096 blocks (flat) and 256 (up and down) of the start;
 * further out a cell counts as a wall (a search never gets there: MAX_NODES).
 */
function remember(free: Free, origin: Cell): { free: Free; key: (x: number, y: number, z: number) => number } {
  const key = (x: number, y: number, z: number): number => ((x - origin.x + 4096) * 8192 + (z - origin.z + 4096)) * 512 + (y - origin.y + 256);
  const inside = (x: number, y: number, z: number): boolean => Math.abs(x - origin.x) < 4096 && Math.abs(z - origin.z) < 4096 && Math.abs(y - origin.y) < 256;
  const known = new Map<number, boolean>();
  return {
    key,
    free: (x, y, z) => {
      if (!inside(x, y, z)) return false;
      const k = key(x, y, z);
      let answer = known.get(k);
      if (answer === undefined) {
        answer = free(x, y, z) === true;
        known.set(k, answer);
      }
      return answer;
    },
  };
}

interface Node {
  x: number;
  y: number;
  z: number;
  /** Cost from the start, and that plus the guess for the rest. */
  g: number;
  f: number;
  parent?: Node;
}

/**
 * The way from `from` to `to` (the cells the feet are in), first cell `from`, last cell in the target's column.
 * A generator: it yields every NODES_PER_STEP cells (hand it to system.runJob through a wrapper, or drain it with
 * findPathNow()), and returns the way, or undefined when there is none (or it is longer than MAX_NODES allows).
 */
export function* findPath(from: Cell, to: Cell, isFree: Free, options: PathOptions = {}): Generator<void, Cell[] | undefined, void> {
  const maxNodes = options.maxNodes ?? MAX_NODES;
  const perStep = Math.max(1, options.nodesPerStep ?? NODES_PER_STEP);
  const maxDrop = options.maxDrop ?? MAX_DROP;
  const { free, key } = remember(isFree, from);
  const floor: Free = options.floor ? remember(options.floor, from).free : (x, y, z) => !free(x, y, z);
  const stand = (x: number, y: number, z: number): boolean => free(x, y, z) && free(x, y + 1, z) && floor(x, y - 1, z);
  // The guess for the rest: diagonal steps as far as they go, then straight ones, plus the height.
  const guess = (x: number, y: number, z: number): number => {
    const dx = Math.abs(x - to.x), dz = Math.abs(z - to.z);
    return Math.max(dx, dz) + (DIAGONAL_COST - 1) * Math.min(dx, dz) + Math.abs(y - to.y);
  };

  // The cells still to look at: a binary heap, the most promising (smallest f) on top.
  const open: Node[] = [];
  const push = (node: Node): void => {
    open.push(node);
    let i = open.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (open[p]!.f <= open[i]!.f) break;
      [open[p], open[i]] = [open[i]!, open[p]!];
      i = p;
    }
  };
  const pop = (): Node => {
    const top = open[0]!;
    const last = open.pop()!;
    if (open.length > 0) {
      open[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < open.length && open[l]!.f < open[m]!.f) m = l;
        if (r < open.length && open[r]!.f < open[m]!.f) m = r;
        if (m === i) break;
        [open[m], open[i]] = [open[i]!, open[m]!];
        i = m;
      }
    }
    return top;
  };

  const best = new Map<number, number>();
  const closed = new Set<number>();
  push({ x: from.x, y: from.y, z: from.z, g: 0, f: guess(from.x, from.y, from.z) });
  best.set(key(from.x, from.y, from.z), 0);
  let nodes = 0;
  let found: Node | undefined;
  while (open.length > 0 && nodes < maxNodes) {
    const n = pop();
    const k = key(n.x, n.y, n.z);
    if (closed.has(k)) continue;
    closed.add(k);
    nodes++;
    if (n.x === to.x && n.z === to.z && Math.abs(n.y - to.y) <= GOAL_Y_SLACK) {
      found = n;
      break;
    }
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        const nx = n.x + dx, nz = n.z + dz;
        const diagonal = dx !== 0 && dz !== 0;
        // No cutting corners: both cells beside a diagonal step are open at feet and head height.
        if (diagonal && !(free(nx, n.y, n.z) && free(nx, n.y + 1, n.z) && free(n.x, n.y, nz) && free(n.x, n.y + 1, nz))) continue;
        let ny: number | undefined;
        let cost = diagonal ? DIAGONAL_COST : 1;
        if (stand(nx, n.y, nz)) ny = n.y;
        else if (!diagonal && free(n.x, n.y + 2, n.z) && stand(nx, n.y + 1, nz)) {
          ny = n.y + 1; // a step up: with room to jump
          cost += STEP_UP_COST;
        } else if (!diagonal && free(nx, n.y, nz) && free(nx, n.y + 1, nz)) {
          for (let d = 1; d <= maxDrop; d++) {
            if (stand(nx, n.y - d, nz)) {
              ny = n.y - d;
              cost += DROP_COST * d;
              break;
            }
            if (!free(nx, n.y - d, nz)) break;
          }
        }
        if (ny === undefined) continue;
        const nk = key(nx, ny, nz);
        if (closed.has(nk)) continue;
        const g = n.g + cost;
        if (g >= (best.get(nk) ?? Infinity)) continue;
        best.set(nk, g);
        push({ x: nx, y: ny, z: nz, g, f: g + guess(nx, ny, nz), parent: n });
      }
    }
    if (nodes % perStep === 0) yield;
  }
  if (!found) return undefined;
  const path: Cell[] = [];
  for (let n: Node | undefined = found; n; n = n.parent) path.push({ x: n.x, y: n.y, z: n.z });
  path.reverse();
  return options.simplify === false ? path : simplify(path, free, floor);
}

/** findPath() in one go, for tests and short searches. */
export function findPathNow(from: Cell, to: Cell, free: Free, options: PathOptions = {}): Cell[] | undefined {
  const search = findPath(from, to, free, options);
  for (;;) {
    const step = search.next();
    if (step.done) return step.value;
  }
}

/**
 * Leaves out the points of a way that a straight walk skips anyway: runs on one level with nothing in the way
 * (clearLine()). Corners, steps up and drops keep their points.
 */
export function simplify(path: Cell[], free: Free, floor?: Free): Cell[] {
  if (path.length < 3) return path;
  const out: Cell[] = [path[0]!];
  let anchor = path[0]!;
  for (let i = 2; i < path.length; i++) {
    const cell = path[i]!, before = path[i - 1]!;
    if (cell.y !== anchor.y || before.y !== anchor.y || !clearLine(anchor, cell, free, floor)) {
      out.push(before);
      anchor = before;
    }
  }
  out.push(path[path.length - 1]!);
  return out;
}

/** Can a walker go straight from the middle of one cell to the middle of another on the same level? Every block its footprint touches on the way is open at feet and head height and has a floor. */
export function clearLine(a: Cell, b: Cell, free: Free, floor: Free = (x, y, z) => !free(x, y, z)): boolean {
  if (a.y !== b.y) return false;
  const ax = a.x + 0.5, az = a.z + 0.5, bx = b.x + 0.5, bz = b.z + 0.5;
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / LINE_SAMPLE);
  for (let s = 0; s <= steps; s++) {
    const t = steps > 0 ? s / steps : 0;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    for (const ox of [-HALF_WIDTH, HALF_WIDTH]) {
      for (const oz of [-HALF_WIDTH, HALF_WIDTH]) {
        const cx = Math.floor(x + ox), cz = Math.floor(z + oz);
        if (!free(cx, a.y, cz) || !free(cx, a.y + 1, cz) || !floor(cx, a.y - 1, cz)) return false;
      }
    }
  }
  return true;
}
