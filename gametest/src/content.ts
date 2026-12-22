// Every add-on's custom content loads on a real server: each item can be made, each block
// resolved, each entity spawned. Catches JSON the game rejects that the file checks can't see.
import { BlockPermutation, ItemStack } from "@minecraft/server";
import { CONTENT } from "./generated.js";
import { expect, gametest, note } from "./harness.js";

for (const [addon, { items, blocks, entities }] of Object.entries(CONTENT)) {
  const cls = addon.toLowerCase();

  if (items.length > 0)
    gametest(cls, "items_load", async (test) => {
      const bad = items.filter((id) => {
        try {
          return new ItemStack(id).typeId !== id;
        } catch {
          return true;
        }
      });
      note(test, `${cls}:items_load`, `${items.length - bad.length}/${items.length} items`);
      expect(bad.length === 0, `items that don't load: ${bad.join(", ")}`);
    });

  if (blocks.length > 0)
    gametest(cls, "blocks_load", async (test) => {
      const bad = blocks.filter((id) => {
        try {
          BlockPermutation.resolve(id);
          return false;
        } catch {
          return true;
        }
      });
      note(test, `${cls}:blocks_load`, `${blocks.length - bad.length}/${blocks.length} blocks`);
      expect(bad.length === 0, `blocks that don't load: ${bad.join(", ")}`);
    });

  if (entities.length > 0)
    gametest(cls, "entities_spawn", async (test) => {
      const bad: string[] = [];
      // Spawned like the add-ons do (dimension.spawnEntity): projectiles and seats aren't mobs.
      const at = test.worldLocation({ x: 6.5, y: 2, z: 6.5 });
      for (const id of entities) {
        try {
          const e = test.getDimension().spawnEntity(id, at);
          if (!e.isValid || e.typeId !== id) bad.push(id);
          else e.remove();
        } catch (error) {
          bad.push(`${id} (${String((error as { message?: string })?.message ?? error)})`);
        }
      }
      note(test, `${cls}:entities_spawn`, `${entities.length - bad.length}/${entities.length} entities`);
      expect(bad.length === 0, `entities that don't spawn: ${bad.join(", ")}`);
    });
}
