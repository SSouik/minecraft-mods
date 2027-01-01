// Test harness: registers GameTests and prints one machine-readable line per result, which
// tools/gametest.mjs reads from the server console:
//   [GT] READY <count> <class:name,...>   once the world has loaded
//   [GT] PASS <class:name>                test passed
//   [GT] FAIL <class:name> :: <message>   test failed (assertion or error)
//   [GT] INFO <class:name> :: <message>   a measurement worth seeing (note())
// A test that never finishes gets no line; the runner reports it as timed out.
import { system } from "@minecraft/server";
import { registerAsync, Test } from "@minecraft/server-gametest";

declare const console: { warn(message: string): void };

/** Every test uses this structure: a stone floor, 13 x 13, with room above. tools/gametest.mjs writes it. */
export const FLOOR = "mcmods:floor";
/** The same with a 24 x 24 floor (17 x 17 until 2027-01-01) and 13 blocks of air above, for tests that need more
 *  ground: the build kits wider than 13, up to the biggest allowed (Core's MAX_SIZE, 24 x 24 x 12). `structure: BIG_FLOOR`. */
export const BIG_FLOOR = "mcmods:floor_big";
export const BIG_FLOOR_SIDE = 24;
/** Tag of every test: tools/gametest.mjs runs `/gametest runset mcmods`. */
export const TAG = "mcmods";

const names: string[] = [];

export interface Options {
  /** Ticks before GameTest gives up (20 = one second). Default 200. */
  maxTicks?: number;
  /** Tests run batch by batch (same name = run together); a separate batch keeps far-reaching effects away from other tests. Default: GameTest's own. */
  batch?: string;
  /** Blocks of space around the test's structure (GameTest's default otherwise). */
  padding?: number;
  /** The structure the test runs on. Default FLOOR (13 x 13). */
  structure?: string;
}

export function gametest(cls: string, name: string, fn: (test: Test) => Promise<void>, options: Options = {}): void {
  const id = `${cls}:${name}`;
  names.push(id);
  const builder = registerAsync(cls, name, async (test) => {
    try {
      await fn(test);
      console.warn(`[GT] PASS ${id}`);
      test.succeed();
    } catch (error) {
      const message = String((error as { message?: string })?.message ?? error).replace(/\s+/g, " ");
      console.warn(`[GT] FAIL ${id} :: ${message}`);
      test.fail(message);
    }
  })
    .tag(TAG)
    .maxTicks(options.maxTicks ?? 200)
    .structureName(options.structure ?? FLOOR);
  if (options.batch) builder.batch(options.batch);
  if (options.padding !== undefined) builder.padding(options.padding);
}

/** A measurement for the runner's output (also when the test passes). */
export function note(test: Test, id: string, message: string): void {
  void test;
  console.warn(`[GT] INFO ${id} :: ${message}`);
}

/** The y (relative to the test) to stand things on: just above the stone floor. On BDS 1.26.71 the floor block reads
 *  as relative y = 1, not 0, and things spawned at y = 1 end up under it (in the flat world's air gap), where a mob
 *  can't rise more than 0.1 and tall mobs suffocate. Checks the block, so it stays right if that ever changes. */
export function standY(test: Test): number {
  return test.getBlock({ x: 6, y: 1, z: 6 })?.typeId === "minecraft:stone" ? 2 : 1;
}

/** Throws (fails the test) unless ok. */
export function expect(ok: boolean, message: string): void {
  if (!ok) throw new Error(message);
}

system.runTimeout(() => console.warn(`[GT] READY ${names.length} ${names.join(",")}`), 20);
