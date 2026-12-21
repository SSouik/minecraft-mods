// Builds a small, fully valid add-on in a temp folder for the tool tests.
// Every kind of reference xref.mjs checks appears at least once, so each test can break one.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const ADDON = "Test-Addon";

const FILES = {
  "packs/BP/manifest.json": { format_version: 2, header: { name: "Test", uuid: "00000000-0000-0000-0000-000000000001", version: [0, 0, 1] } },
  "packs/BP/items/wand.json": {
    format_version: "1.21.90",
    "minecraft:item": {
      description: { identifier: "tst:wand" },
      components: {
        "minecraft:icon": "tst_wand",
        "minecraft:display_name": { value: "item.tst:wand" },
        "minecraft:projectile": { projectile_entity: "tst:bolt" },
      },
    },
  },
  "packs/BP/entities/bolt.json": { format_version: "1.21.90", "minecraft:entity": { description: { identifier: "tst:bolt" }, components: {} } },
  "packs/BP/blocks/lamp.json": {
    format_version: "1.21.90",
    "minecraft:block": {
      description: { identifier: "tst:lamp" },
      components: {
        "minecraft:display_name": "tile.tst:lamp.name",
        "minecraft:geometry": "geometry.tst_lamp",
        "minecraft:material_instances": { "*": { texture: "tst_lamp" } },
      },
      permutations: [{ condition: "true", components: { "minecraft:geometry": { identifier: "geometry.tst_lamp" } } }],
    },
  },
  "packs/BP/recipes/wand.json": {
    format_version: "1.21.90",
    "minecraft:recipe_shaped": {
      description: { identifier: "tst:wand_recipe" },
      tags: ["crafting_table"],
      pattern: ["L", "S"],
      key: { L: { item: "tst:lamp" }, S: { item: "minecraft:stick" } },
      result: { item: "tst:wand", count: 1 },
    },
  },
  "packs/RP/manifest.json": { format_version: 2, header: { name: "Test", uuid: "00000000-0000-0000-0000-000000000002", version: [0, 0, 1] } },
  "packs/RP/textures/item_texture.json": { texture_data: { tst_wand: { textures: "textures/items/wand" } } },
  "packs/RP/textures/terrain_texture.json": { texture_data: { tst_lamp: { textures: "textures/blocks/lamp" } } },
  "packs/RP/textures/items/wand.png": "png",
  "packs/RP/textures/blocks/lamp.png": "png",
  "packs/RP/textures/models/wand_held.png": "png",
  "packs/RP/blocks.json": { format_version: "1.21.40", "tst:lamp": { sound: "glass" } },
  "packs/RP/models/blocks/lamp.geo.json": { format_version: "1.21.0", "minecraft:geometry": [{ description: { identifier: "geometry.tst_lamp" } }] },
  "packs/RP/models/entity/wand.geo.json": { format_version: "1.21.0", "minecraft:geometry": [{ description: { identifier: "geometry.tst_wand" } }] },
  "packs/RP/animations/wand.animation.json": { format_version: "1.10.0", animations: { "animation.tst_wand.hold": {} } },
  "packs/RP/attachables/wand.json": {
    format_version: "1.10.0",
    "minecraft:attachable": {
      description: {
        identifier: "tst:wand",
        textures: { default: "textures/models/wand_held", enchanted: "textures/misc/enchanted_item_glint" },
        geometry: { default: "geometry.tst_wand" },
        animations: { hold: "animation.tst_wand.hold", vanilla: "animation.player.first_person.attack_rotation" },
        render_controllers: ["controller.render.item_default"],
      },
    },
  },
  "packs/RP/entity/bolt.entity.json": {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: { identifier: "tst:bolt", textures: { default: "textures/items/fireball" }, geometry: { default: "geometry.item_sprite" } },
    },
  },
  "packs/RP/texts/en_US.lang": "item.tst:wand=Wand\ntile.tst:lamp.name=Lamp\n",
};

// Creates the fixture; returns { root, edit, write, remove, cleanup } helpers on it.
export function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), "mcmods-test-"));
  const path = (rel) => join(root, ADDON, rel);
  const write = (rel, content) => {
    mkdirSync(dirname(path(rel)), { recursive: true });
    writeFileSync(path(rel), typeof content === "string" ? content : JSON.stringify(content, null, 2));
  };
  for (const [rel, content] of Object.entries(FILES)) write(rel, content);
  return {
    root,
    write,
    // Replace text in a fixture file; throws if the text isn't there (keeps tests honest).
    edit(rel, from, to) {
      const text = readFileSync(path(rel), "utf8");
      if (!text.includes(from)) throw new Error(`fixture ${rel} has no "${from}"`);
      writeFileSync(path(rel), text.replace(from, to));
    },
    remove: (rel) => rmSync(path(rel)),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}
