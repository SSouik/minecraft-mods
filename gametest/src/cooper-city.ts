// Cooper City: the room add-ons have no script of their own; Core's script must drive their blocks
// (one custom component registration for every pack, since the room split 2026-12-21).
import { EntityComponentTypes, EntityRidingComponent, GameMode, Vector3 } from "@minecraft/server";
import { expect, gametest, note } from "./harness.js";

/** One block per room add-on whose tap flips a state (an empty-handed tap). */
const TOGGLES: { room: string; block: string; state: string }[] = [
  { room: "Kitchen", block: "furn:microwave_steel", state: "furn:open" },
  { room: "Living Room", block: "furn:table_lamp_white", state: "furn:off" },
  { room: "Bathroom", block: "furn:vanity_cabinet", state: "furn:open" },
  { room: "Bathroom", block: "furn:sink", state: "furn:on" },
  { room: "Bedroom", block: "furn:nightstand_oak", state: "furn:open" },
  { room: "Game Room", block: "furn:gaming_pc", state: "furn:on" },
  { room: "Building", block: "furn:window_vinyl", state: "furn:open" },
];

gametest(
  "cooper-city",
  "room_blocks_work_with_core_script",
  async (test) => {
    const player = test.spawnSimulatedPlayer({ x: 6, y: 1, z: 2 }, "tapper", GameMode.Survival);
    await test.idle(10);
    const broken: string[] = [];
    for (const [i, t] of TOGGLES.entries()) {
      const at: Vector3 = { x: 2 + i, y: 1, z: 4 };
      test.setBlockType(t.block, at);
      const before = test.getBlock(at).permutation.getState(t.state as never);
      player.lookAtBlock(at);
      player.interactWithBlock(at);
      await test.idle(5);
      const after = test.getBlock(at).permutation.getState(t.state as never);
      if (after === before) broken.push(`${t.room} ${t.block} (${t.state} stayed ${String(before)})`);
    }
    note(test, "cooper-city:room_blocks_work_with_core_script", `${TOGGLES.length - broken.length}/${TOGGLES.length} room blocks reacted to a tap`);
    expect(broken.length === 0, `tapping did nothing: ${broken.join(", ")}`);
  },
  { maxTicks: 200 },
);

gametest(
  "cooper-city",
  "sit_on_living_room_couch",
  async (test) => {
    const at: Vector3 = { x: 6, y: 1, z: 6 };
    test.setBlockType("furn:couch_blue", at);
    const player = test.spawnSimulatedPlayer({ x: 6, y: 1, z: 4 }, "sitter", GameMode.Survival);
    await test.idle(10);
    player.lookAtBlock(at);
    player.interactWithBlock(at);
    await test.idle(10);
    const seat = player.getComponent(EntityComponentTypes.Riding) as EntityRidingComponent | undefined;
    const on = seat?.entityRidingOn?.typeId;
    note(test, "cooper-city:sit_on_living_room_couch", `player rides ${on ?? "nothing"}`);
    expect(on === "furn:seat", `tapping a couch didn't seat the player (riding ${on ?? "nothing"})`);
  },
  { maxTicks: 200 },
);
