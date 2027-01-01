// Cooper City Town's streets (2027-01-01): roads, centre lines and sidewalks join by themselves (Core's src/streets.ts),
// the crosswalk's bars follow the way it was placed, traffic lights change on one clock, the street-name sign is
// tapped through its names. The tall pieces placing and breaking whole are in cooper-city.ts (MULTI).
// Test coordinates: +x east, +z south; the floor is at y = 1, blocks stand at y = 2.
import { BlockPermutation, Direction, GameMode, ItemStack, type Vector3 } from "@minecraft/server";
import { type SimulatedPlayer, type Test } from "@minecraft/server-gametest";
import { expect, gametest, note } from "./harness.js";

const at = (x: number, z: number, up = 0): Vector3 => ({ x, y: 2 + up, z });
const SIDES = ["n", "e", "s", "w"] as const;
const STEP: Record<(typeof SIDES)[number], [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
/** A block's furn:road_n/e/s/w as "nesw", e.g. "1010" = joined north and south. */
const sides = (test: Test, p: Vector3): string =>
  SIDES.map((s) => {
    const v = test.getBlock(p).permutation.getState(`furn:road_${s}` as never) as unknown;
    return typeof v === "number" ? String(v) : "?";
  }).join("");
const num = (test: Test, p: Vector3, state: string): number => {
  const v = test.getBlock(p).permutation.getState(state as never) as unknown;
  return typeof v === "number" ? v : -1;
};
function set(test: Test, id: string, p: Vector3, facing?: string): void {
  let perm = BlockPermutation.resolve(id);
  if (facing) perm = perm.withState("minecraft:cardinal_direction" as never, facing as never);
  test.setBlockPermutation(perm, p);
}
const combos = Array.from({ length: 16 }, (_, i) => SIDES.map((_, k) => (i >> (3 - k)) & 1).join(""));

// For each piece: what stands on a side that should join (1) and on one that shouldn't (0). Road and sidewalk join
// every road piece (asphalt, road, centre line, crosswalk: taken in turn); the centre line only other centre lines.
const ROAD_PIECES = ["furn:asphalt", "furn:road", "furn:road_centre_line", "furn:crosswalk"];
const JOINING: { id: string; yes: string[]; no: string }[] = [
  { id: "furn:road", yes: ROAD_PIECES, no: "furn:sidewalk" },
  { id: "furn:sidewalk", yes: ROAD_PIECES, no: "furn:sidewalk" },
  { id: "furn:road_centre_line", yes: ["furn:road_centre_line"], no: "furn:road" },
];

for (const j of JOINING) {
  const short = j.id.slice(5);
  gametest(
    "cooper-city-streets",
    `${short}_joins_every_way`,
    async (test) => {
      const c = at(6, 6);
      const wrong: string[] = [];
      let k = 0;
      for (const want of combos) {
        // Neighbours first, then the piece: it looks round when it is placed.
        SIDES.forEach((s, i) => set(test, want[i] === "1" ? j.yes[k++ % j.yes.length] : j.no, at(6 + STEP[s][0], 6 + STEP[s][1])));
        await test.idle(1);
        set(test, j.id, c);
        await test.idle(2);
        const got = sides(test, c);
        if (got !== want) wrong.push(`${want}->${got}`);
        for (const s of SIDES) test.setBlockType("minecraft:air", at(6 + STEP[s][0], 6 + STEP[s][1]));
        test.setBlockType("minecraft:air", c);
        await test.idle(1);
      }
      note(test, `cooper-city-streets:${short}_joins_every_way`, `${16 - wrong.length}/16 neighbour combinations gave the right sides${wrong.length ? ` (wrong, want->got: ${wrong.join(" ")})` : ""}`);
      expect(wrong.length === 0, `${j.id}: wrong sides for ${wrong.join(", ")}`);
    },
    { maxTicks: 200 },
  );
}

gametest(
  "cooper-city-streets",
  "road_updates_when_neighbours_change",
  async (test) => {
    // A road first, then a crosswalk and a sidewalk beside it: the road looks again. Breaking the crosswalk: again.
    const player = test.spawnSimulatedPlayer(at(6, 10), "road_fix", GameMode.Creative);
    await test.idle(5);
    set(test, "furn:road", at(6, 6));
    set(test, "furn:sidewalk", at(5, 6));
    await test.idle(2);
    const first = sides(test, at(6, 6));
    set(test, "furn:crosswalk", at(6, 5), "north");
    await test.idle(2);
    const joined = sides(test, at(6, 6));
    const kerb = sides(test, at(5, 6));
    player.breakBlock(at(6, 5));
    await test.idle(5);
    const after = sides(test, at(6, 6));
    note(test, "cooper-city-streets:road_updates_when_neighbours_change", `road nesw alone ${first}, with a crosswalk to the north ${joined}, after breaking it ${after}; sidewalk to the west ${kerb}`);
    expect(first === "0000", `a road with only a sidewalk beside it should join nothing (${first})`);
    expect(joined === "1000", `the road didn't join the crosswalk placed north of it (${joined})`);
    expect(kerb === "0100", `the sidewalk west of the road should have its kerb on the east (${kerb})`);
    expect(after === "0000", `after breaking the crosswalk the road stayed joined (${after})`);
  },
  { maxTicks: 100 },
);

gametest(
  "cooper-city-streets",
  "crosswalk_bars_follow_the_player",
  async (test) => {
    // A player looking north places a crosswalk, then looking east another: the bars run north-south, then east-west.
    const player = test.spawnSimulatedPlayer(at(6, 8), "zebra", GameMode.Creative);
    await test.idle(5);
    player.setItem(new ItemStack("furn:crosswalk", 4), 0, true);
    const facings: string[] = [];
    for (const [x, z] of [[6, 5], [9, 8]]) {
      player.lookAtBlock({ x, y: 1, z });
      await test.idle(2);
      player.useItemInSlotOnBlock(0, { x, y: 1, z }, Direction.Up);
      await test.idle(10);
      facings.push(String(test.getBlock(at(x, z)).permutation.getState("minecraft:cardinal_direction" as never)));
    }
    note(test, "cooper-city-streets:crosswalk_bars_follow_the_player", `placed looking north: ${facings[0]}; looking east: ${facings[1]}`);
    expect(test.getBlock(at(6, 5)).typeId === "furn:crosswalk" && test.getBlock(at(9, 8)).typeId === "furn:crosswalk", "the player couldn't place the crosswalks");
    expect(facings[0] === "north" || facings[0] === "south", `looking north gave ${facings[0]}: the bars would run east-west`);
    expect(facings[1] === "east" || facings[1] === "west", `looking east gave ${facings[1]}: the bars would run north-south`);
  },
  { maxTicks: 100 },
);

// Must match GREEN_TICKS / YELLOW_TICKS in Cooper-City-Core/src/streets.ts.
const GREEN = 200, YELLOW = 60, CYCLE = 2 * (GREEN + YELLOW);
gametest(
  "cooper-city-streets",
  "traffic_lights_cycle_in_step",
  async (test) => {
    // Two lights facing north-south (one each way) and two facing east-west. Every 10 ticks for a cycle and a bit:
    // each goes green, yellow, red in that order; north-south lights agree; never both ways not red.
    const heads: [string, Vector3][] = [["south", at(3, 3)], ["north", at(9, 3)], ["east", at(3, 9)], ["west", at(9, 9)]];
    for (const [f, p] of heads) set(test, "furn:traffic_light", p, f);
    await test.idle(5);
    const head = (p: Vector3) => ({ ...p, y: p.y + 2 });
    const built = heads.filter(([, p]) => test.getBlock(head(p)).typeId === "furn:traffic_light" && num(test, head(p), "furn:cell") === 2).length;
    const runs: number[][] = heads.map(() => []);
    const seen: string[] = [];
    let clashes = 0, disagree = 0, badOrder = 0;
    const last: number[] = heads.map(() => -1);
    for (let t = 0; t <= CYCLE + 60; t += 10) {
      const s = heads.map(([, p]) => num(test, head(p), "furn:signal"));
      seen.push(s.join(""));
      if (s[0] !== s[1] || s[2] !== s[3]) disagree++;
      if (s[0] !== 2 && s[2] !== 2) clashes++;
      s.forEach((v, i) => {
        if (last[i] !== -1 && v !== last[i] && v !== (last[i] + 1) % 3) badOrder++;
        if (v !== last[i]) runs[i].push(0);
        if (runs[i].length) runs[i][runs[i].length - 1] += 10;
        last[i] = v;
      });
      await test.idle(10);
    }
    const colours = (i: number) => new Set(seen.map((x) => x[i])).size;
    note(test, "cooper-city-streets:traffic_lights_cycle_in_step", `${built}/4 lights built; samples (S N E W, 0 green 1 yellow 2 red) every 10 ticks: ${seen.join(" ")}; run lengths north-south ${runs[0].join(",")} east-west ${runs[2].join(",")}`);
    expect(built === 4, `only ${built} of 4 traffic lights were built whole`);
    expect([0, 1, 2, 3].every((i) => colours(i) === 3), `not every light showed green, yellow and red in a cycle (${seen.join(" ")})`);
    expect(badOrder === 0, `a light skipped a colour ${badOrder} times (${seen.join(" ")})`);
    expect(disagree === 0, `lights facing the same way showed different colours ${disagree} times`);
    expect(clashes === 0, `both ways were not red at once ${clashes} times (${seen.join(" ")})`);
  },
  { maxTicks: CYCLE + 200 },
);

async function tap(test: Test, player: SimulatedPlayer, p: Vector3): Promise<void> {
  player.lookAtBlock(p);
  await test.idle(2);
  player.interactWithBlock(p);
  await test.idle(4);
}
gametest(
  "cooper-city-streets",
  "street_name_sign_taps_through_names",
  async (test) => {
    // Tap the blade, then the pole: each tap is the next name on both cells; after all 8 it is Main St again.
    set(test, "furn:street_name_sign", at(6, 6), "south");
    await test.idle(3);
    const player = test.spawnSimulatedPlayer(at(6, 9), "namer", GameMode.Survival);
    await test.idle(5);
    const names = () => [num(test, at(6, 6), "furn:name"), num(test, at(6, 6, 1), "furn:name")].join("/");
    const seen = [names()];
    await tap(test, player, at(6, 6, 1));
    seen.push(names());
    await tap(test, player, at(6, 6));
    seen.push(names());
    for (let i = 0; i < 6; i++) await tap(test, player, at(6, 6, 1));
    seen.push(names());
    note(test, "cooper-city-streets:street_name_sign_taps_through_names", `furn:name pole/blade: placed ${seen[0]}, blade tap ${seen[1]}, pole tap ${seen[2]}, 6 more taps ${seen[3]}`);
    expect(seen[0] === "0/0", `a new sign should say the first name on both cells (${seen[0]})`);
    expect(seen[1] === "1/1", `tapping the blade didn't go to the next name on both cells (${seen[1]})`);
    expect(seen[2] === "2/2", `tapping the pole didn't go to the next name on both cells (${seen[2]})`);
    expect(seen[3] === "0/0", `after 8 taps the sign should be back at the first name (${seen[3]})`);
  },
  { maxTicks: 200 },
);
