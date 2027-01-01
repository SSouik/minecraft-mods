// Cooper City Building's outdoor lights (2026-12-28), run by Core's src/outdoorlights.ts: a tap switches a light and
// makes it manual, sneak + tap puts it back on auto, auto lights come on at dusk and go off at dawn, and the lamp post
// is a 1 x 3 multi-block. The time of day comes from Core's seam `/scriptevent furn:lights_time <t>` (`off` = the
// real time again), never `/time set`: other tests run at the same time. The auto tests have their own batch, so
// nothing else has auto lights while they move the lights' clock.
import { BlockPermutation, Direction, GameMode, ItemStack, system, Vector3 } from "@minecraft/server";
import { SimulatedPlayer, Test } from "@minecraft/server-gametest";
import { expect, gametest, note } from "./harness.js";

type Facing = "north" | "south" | "east" | "west";
/** Relative positions: the stone floor is at y = 1, things stand at y = 2. */
const at = (x: number, z: number, up = 0): Vector3 => ({ x, y: 2 + up, z });
const num = (test: Test, p: Vector3, state: string): number => {
  const v = test.getBlock(p).permutation.getState(state as never) as unknown;
  return typeof v === "number" ? v : -1;
};
async function put(test: Test, id: string, p: Vector3, facing: Facing = "south"): Promise<void> {
  let perm = BlockPermutation.resolve(id);
  if (perm.getState("minecraft:cardinal_direction" as never) !== undefined) perm = perm.withState("minecraft:cardinal_direction" as never, facing as never);
  test.setBlockPermutation(perm, p);
  await test.idle(3);
}
async function tap(test: Test, player: SimulatedPlayer, p: Vector3, sneak = false): Promise<void> {
  player.isSneaking = sneak;
  player.lookAtBlock(p);
  await test.idle(2);
  player.interactWithBlock(p);
  await test.idle(3);
  player.isSneaking = false;
  await test.idle(1);
}
/** A closed stone room, inside x 5..7, y 2..4, z 5..7 (no sky light: what the lights give off is the only light). */
function stoneRoom(test: Test): void {
  for (let x = 4; x <= 8; x++)
    for (let y = 2; y <= 5; y++)
      for (let z = 4; z <= 8; z++) if (x === 4 || x === 8 || z === 4 || z === 8 || y === 5) test.setBlockType("minecraft:stone", { x, y, z });
}
const lightsTime = (t: number | "off"): void => system.sendScriptEvent("furn:lights_time", String(t));
const NOON = 6000, DUSK = 13000, DAWN = 23700;

/**
 * Every outdoor light, where it goes in the stone room and where its light is measured. Wall pieces face south with
 * their back on the north wall (z = 4); the porch ceiling light hangs under the ceiling (y = 5); the lamp post stands
 * 3 high (y 2..4) and lights only from its top cell. light = minecraft:light_emission when on.
 */
const LIGHTS: { id: string; place: Vector3; top: Vector3; measure: Vector3; light: number }[] = [
  { id: "furn:porch_lantern_black", place: at(6, 5, 1), top: at(6, 5, 1), measure: at(6, 6, 1), light: 13 },
  { id: "furn:porch_lantern_brass", place: at(6, 5, 1), top: at(6, 5, 1), measure: at(6, 6, 1), light: 13 },
  { id: "furn:lamp_post_black", place: at(6, 6), top: at(6, 6, 2), measure: at(6, 5, 2), light: 15 },
  // Cooper City Town's street lamp (2027-01-01): 3 high like the lamp post, the lamp in the top cell.
  { id: "furn:street_lamp", place: at(6, 6), top: at(6, 6, 2), measure: at(6, 5, 2), light: 15 },
  { id: "furn:path_light_black", place: at(6, 6), top: at(6, 6), measure: at(6, 6, 1), light: 11 },
  { id: "furn:path_light_brass", place: at(6, 6), top: at(6, 6), measure: at(6, 6, 1), light: 11 },
  { id: "furn:porch_ceiling_light_black", place: at(6, 6, 2), top: at(6, 6, 2), measure: at(6, 6, 1), light: 13 },
  { id: "furn:porch_ceiling_light_brass", place: at(6, 6, 2), top: at(6, 6, 2), measure: at(6, 6, 1), light: 13 },
  { id: "furn:flood_light_black", place: at(6, 5, 1), top: at(6, 5, 1), measure: at(6, 6, 1), light: 15 },
];

// ===== A tap switches each light (state and light) and makes it manual =====
for (const l of LIGHTS) {
  const name = `${l.id.slice(5)}_switches`;
  gametest(
    "cooper-city",
    name,
    async (test) => {
      expect(test.getBlock({ x: 6, y: 1, z: 6 }).typeId === "minecraft:stone", "the test floor isn't at relative y = 1");
      stoneRoom(test);
      const player = test.spawnSimulatedPlayer(at(6, 7), name.slice(0, 14), GameMode.Creative);
      await put(test, l.id, l.place);
      await test.idle(10);
      const seen: string[] = [];
      const read = () => ({ on: num(test, l.top, "furn:on"), manual: num(test, l.top, "furn:manual"), light: test.getBlock(l.measure).getLightLevel() });
      const first = read();
      seen.push(`placed on ${first.on} manual ${first.manual} light ${first.light}`);
      const states: { on: number; manual: number; light: number }[] = [];
      for (let i = 0; i < 2; i++) {
        await tap(test, player, l.place);
        await test.idle(15);
        const s = read();
        states.push(s);
        seen.push(`tap ${i + 1}: on ${s.on} manual ${s.manual} light ${s.light}`);
      }
      const text = seen.join("; ");
      note(test, `cooper-city:${name}`, `${text} (emits ${l.light})`);
      expect(first.manual === 0, `a light should start on auto: ${text}`);
      expect(states[0].on === 1 - first.on && states[1].on === first.on, `each tap should switch the light: ${text}`);
      expect(states.every((s) => s.manual === 1), `a tap should make the light manual: ${text}`);
      const lit = states.find((s) => s.on === 1)!, dark = states.find((s) => s.on === 0)!;
      expect(lit.light >= l.light - 2, `lit, the block next to it should get about ${l.light - 1} light: ${text}`);
      expect(dark.light <= 1, `switched off, the room should go dark: ${text}`);
    },
    { maxTicks: 160 },
  );
}

// ===== The lamp post: one piece, 3 high =====
const FACINGS: Facing[] = ["north", "east", "south", "west"];
gametest(
  "cooper-city",
  "lamp_post_places_in_all_four_facings",
  async (test) => {
    const player = test.spawnSimulatedPlayer(at(6, 11), "lamp_posts", GameMode.Creative);
    await test.idle(5);
    const seen: string[] = [];
    for (const [i, facing] of FACINGS.entries()) {
      const base = at(3 + i * 2, 6);
      await put(test, "furn:lamp_post_black", base, facing);
      const cells = [0, 1, 2].map((up) => ({ ...base, y: base.y + up }));
      const ok = cells.every((p, k) => test.getBlock(p).typeId === "furn:lamp_post_black" && num(test, p, "furn:cell") === k && test.getBlock(p).permutation.getState("minecraft:cardinal_direction" as never) === facing);
      const above = test.getBlock({ ...base, y: base.y + 3 }).typeId;
      // Break a different part each time: the bottom, the middle, the top, the middle.
      const hit = [0, 1, 2, 1][i];
      player.breakBlock(cells[hit]);
      await test.idle(5);
      const left = cells.filter((p) => test.getBlock(p).typeId === "furn:lamp_post_black").length;
      seen.push(`${facing}: 3 cells ${ok ? "ok" : "WRONG"}, above ${above}, broke cell ${hit}, ${left} left`);
      expect(ok, `facing ${facing}: the lamp post should be cells 0, 1, 2 straight up, all facing ${facing}`);
      expect(above === "minecraft:air", `facing ${facing}: something was placed above the lamp post (${above})`);
      expect(left === 0, `facing ${facing}: breaking cell ${hit} left ${left} cells standing`);
    }
    note(test, "cooper-city:lamp_post_places_in_all_four_facings", seen.join("; "));
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "lamp_post_needs_room",
  async (test) => {
    // A player places a lamp post 2 blocks under a block: it doesn't fit, nothing is placed. Control: in the open it is.
    const player = test.spawnSimulatedPlayer(at(6, 10), "lamp_no_room", GameMode.Creative);
    await test.idle(5);
    test.setBlockType("minecraft:stone", at(4, 6, 2));
    player.setItem(new ItemStack("furn:lamp_post_black", 2), 0, true);
    for (const x of [8, 4]) {
      player.lookAtBlock({ x, y: 1, z: 6 });
      await test.idle(2);
      player.useItemInSlotOnBlock(0, { x, y: 1, z: 6 }, Direction.Up);
      await test.idle(20);
    }
    const count = (x: number) => [0, 1, 2].filter((up) => test.getBlock(at(x, 6, up)).typeId === "furn:lamp_post_black").length;
    const low = count(4), open = count(8);
    note(test, "cooper-city:lamp_post_needs_room", `lamp post cells under a low ceiling: ${low}; in the open: ${open}`);
    expect(open === 3, `control: a lamp post placed in the open should have 3 cells (got ${open})`);
    expect(low === 0, `a lamp post was placed with no room above it (${low} cells)`);
    expect(test.getBlock(at(4, 6, 2)).typeId === "minecraft:stone", "the block above was replaced");
  },
  { maxTicks: 100 },
);

// ===== Auto: on at dusk, off at dawn; a tap makes it manual, sneak + tap brings auto back =====
gametest(
  "cooper-city",
  "outdoor_lights_come_on_at_dusk",
  async (test) => {
    expect(test.getBlock({ x: 6, y: 1, z: 6 }).typeId === "minecraft:stone", "the test floor isn't at relative y = 1");
    lightsTime(NOON);
    await test.idle(2);
    // The porch lantern in the dark stone room (its light is measured), every other kind on the floor outside it.
    stoneRoom(test);
    const lantern = at(6, 5, 1), beside = at(6, 6, 1);
    const outside: [string, Vector3, Vector3][] = [
      ["furn:porch_lantern_brass", at(1, 1), at(1, 1)],
      ["furn:lamp_post_black", at(3, 1), at(3, 1, 2)],
      ["furn:path_light_black", at(5, 1), at(5, 1)],
      ["furn:path_light_brass", at(7, 1), at(7, 1)],
      ["furn:porch_ceiling_light_black", at(9, 1, 2), at(9, 1, 2)],
      ["furn:porch_ceiling_light_brass", at(11, 1, 2), at(11, 1, 2)],
      ["furn:flood_light_black", at(1, 11), at(1, 11)],
      ["furn:street_lamp", at(11, 11), at(11, 11, 2)],
    ];
    const player = test.spawnSimulatedPlayer(at(6, 7), "auto_lights", GameMode.Creative);
    await put(test, "furn:porch_lantern_black", lantern);
    for (const [id, p] of outside) await put(test, id, p);
    await test.idle(10);
    const ons = () => [num(test, lantern, "furn:on"), ...outside.map(([, , top]) => num(test, top, "furn:on"))];
    const manuals = () => [num(test, lantern, "furn:manual"), ...outside.map(([, , top]) => num(test, top, "furn:manual"))];
    const lit = () => test.getBlock(beside).getLightLevel();
    const steps: string[] = [];
    const record = (label: string) => steps.push(`${label}: on ${ons().join("")} manual ${manuals().join("")} light ${lit()}`);
    /** Wait until every light's furn:on matches (the check looks at 64 lights at a time, every 3 s). */
    const settle = async (want: number[]) => {
      for (let i = 0; i < 16 && ons().join("") !== want.join(""); i++) await test.idle(5);
      await test.idle(5);
    };
    const all = (v: number) => ons().map(() => v);
    try {
      record("placed at noon");
      expect(ons().every((v) => v === 0) && manuals().every((v) => v === 0), `placed at noon, every light should be off and on auto: ${steps.join("; ")}`);
      expect(lit() <= 1, `placed at noon, the room should be dark: ${steps.join("; ")}`);

      lightsTime(DUSK);
      await settle(all(1));
      record("dusk");
      expect(ons().every((v) => v === 1), `at dusk every auto light should come on: ${steps.join("; ")}`);
      expect(lit() >= 11, `at dusk the lantern should light the room (about 12): ${steps.join("; ")}`);

      lightsTime(DAWN);
      await settle(all(0));
      record("dawn");
      expect(ons().every((v) => v === 0), `at dawn every auto light should go off: ${steps.join("; ")}`);
      expect(lit() <= 1, `at dawn the room should go dark again: ${steps.join("; ")}`);

      // A tap at dusk: the lantern goes off and is manual. The next dawn and dusk leave it alone.
      lightsTime(DUSK);
      await settle(all(1));
      await tap(test, player, lantern);
      await test.idle(5);
      record("dusk, lantern tapped");
      expect(num(test, lantern, "furn:on") === 0 && num(test, lantern, "furn:manual") === 1, `a tap at dusk should switch the lantern off and make it manual: ${steps.join("; ")}`);
      lightsTime(DAWN);
      await settle([0, ...outside.map(() => 0)]);
      lightsTime(DUSK);
      await settle([0, ...outside.map(() => 1)]);
      record("next dusk");
      expect(num(test, lantern, "furn:on") === 0 && num(test, lantern, "furn:manual") === 1, `a manual light should stay as it was tapped through dawn and dusk: ${steps.join("; ")}`);
      expect(ons().slice(1).every((v) => v === 1), `the other auto lights should still come on at dusk: ${steps.join("; ")}`);

      // Sneak + tap: back on auto, and at dusk that is on at once. Then dawn switches it off again.
      await tap(test, player, lantern, true);
      await test.idle(5);
      record("sneak-tapped");
      expect(num(test, lantern, "furn:manual") === 0 && num(test, lantern, "furn:on") === 1, `sneak + tap should put the lantern back on auto and, at dusk, on: ${steps.join("; ")}`);
      lightsTime(DAWN);
      await settle(all(0));
      record("dawn again");
      expect(num(test, lantern, "furn:on") === 0, `back on auto, dawn should switch the lantern off: ${steps.join("; ")}`);
    } finally {
      lightsTime("off");
      note(test, "cooper-city:outdoor_lights_come_on_at_dusk", steps.join("; "));
    }
  },
  { maxTicks: 900, batch: "cooper-city-outdoor-lights" },
);
