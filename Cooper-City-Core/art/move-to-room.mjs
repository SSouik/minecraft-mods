// Moves whole creative-menu groups of blocks from Cooper City Core into a room add-on
// (Cooper-City-Kitchen, -Bathroom, ...). Block IDs (furn:) never change, so placed blocks stay.
//
// Moves, for every block whose item is in one of the groups:
//   BP: blocks/<block>.json, items/<item>.json, recipes that make it, its catalog group
//   RP: its blocks.json entry, item_texture.json entry and icon PNG, its en_US.lang lines
//       (and the group names), and block models no block left in Core uses
// Stays in Core: terrain textures (terrain_texture.json and textures/blocks; shared by every
// room), the script (registers every furn: block behaviour) and the seat entity.
//
// Usage (from the repo root): node Cooper-City-Core/art/move-to-room.mjs <Target-Addon> <group> [group ...]
//   A block that is in no creative group can be named by its ID instead of a group (furn:shower_tray).
//   e.g.  node Cooper-City-Core/art/move-to-room.mjs Cooper-City-Kitchen furn:stoves furn:fridges
// The target needs its manifests already (see "Rooms" in Cooper-City-Core/AGENTS.md).
// Run make-models.mjs and make-textures.mjs afterwards: they route their output by these files.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CORE = join(dirname(fileURLToPath(import.meta.url)), "..");
const [target, ...groups] = process.argv.slice(2);
if (!target || groups.length === 0) {
  console.error("Usage: node Cooper-City-Core/art/move-to-room.mjs <Target-Addon> <group> [group ...]");
  process.exit(1);
}
const ROOM = join(CORE, "..", target);
if (!existsSync(join(ROOM, "packs", "BP", "manifest.json"))) {
  console.error(`${target}/packs/BP/manifest.json is missing: make the add-on's manifests first.`);
  process.exit(1);
}

const read = (p) => JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const write = (p, j) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(j, null, 2) + "\n");
};
const move = (from, to) => {
  mkdirSync(dirname(to), { recursive: true });
  renameSync(from, to);
};
const jsonFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : []);
const pack = (root, side, ...rest) => join(root, "packs", side, ...rest);

// ---- catalog: take the groups out of Core's, add them to the room's ----
const catalogPath = (root) => pack(root, "BP", "item_catalog", "crafting_item_catalog.json");
// Core has no catalog once every room is split off (2026-12-21); new groups generated into Core bring one back.
const coreCatalog = existsSync(catalogPath(CORE))
  ? read(catalogPath(CORE))
  : { format_version: "1.26.50", "minecraft:crafting_items_catalog": { categories: [] } };
const roomCatalog = existsSync(catalogPath(ROOM))
  ? read(catalogPath(ROOM))
  : { format_version: coreCatalog.format_version, "minecraft:crafting_items_catalog": { categories: [] } };
const ids = new Set();
for (const cat of coreCatalog["minecraft:crafting_items_catalog"].categories) {
  const taking = cat.groups.filter((g) => groups.includes(g.group_identifier?.name));
  if (taking.length === 0) continue;
  cat.groups = cat.groups.filter((g) => !taking.includes(g));
  let dest = roomCatalog["minecraft:crafting_items_catalog"].categories.find((c) => c.category_name === cat.category_name);
  if (!dest) roomCatalog["minecraft:crafting_items_catalog"].categories.push((dest = { category_name: cat.category_name, groups: [] }));
  for (const g of taking) {
    dest.groups.push(g);
    for (const item of g.items) ids.add(typeof item === "string" ? item : item.name);
  }
}
// Items that are in no creative group (e.g. furn:shower_tray) can be named by their own ID.
const coreItemIds = new Set(jsonFiles(pack(CORE, "BP", "items")).map((f) => read(pack(CORE, "BP", "items", f))["minecraft:item"]?.description?.identifier));
const singles = groups.filter((g) => coreItemIds.has(g) && !ids.has(g));
for (const id of singles) ids.add(id);
const missing = groups.filter((g) => !singles.includes(g) && !roomCatalog["minecraft:crafting_items_catalog"].categories.some((c) => c.groups.some((x) => x.group_identifier?.name === g)));
if (missing.length) {
  console.error(`Not in Core's item catalog: ${missing.join(", ")}`);
  process.exit(1);
}

// ---- BP: blocks, items, recipes ----
const moved = { blocks: 0, items: 0, recipes: 0, icons: 0, models: 0, lang: 0 };
const icons = new Set();
const geometries = new Set();
for (const f of jsonFiles(pack(CORE, "BP", "blocks"))) {
  const j = read(pack(CORE, "BP", "blocks", f));
  const id = j["minecraft:block"]?.description?.identifier;
  if (!ids.has(id)) continue;
  for (const m of JSON.stringify(j).matchAll(/"(geometry\.furn_[a-z0-9_]+)"/g)) geometries.add(m[1]);
  move(pack(CORE, "BP", "blocks", f), pack(ROOM, "BP", "blocks", f));
  moved.blocks++;
}
for (const f of jsonFiles(pack(CORE, "BP", "items"))) {
  const j = read(pack(CORE, "BP", "items", f));
  const item = j["minecraft:item"];
  if (!ids.has(item?.description?.identifier)) continue;
  const icon = item.components?.["minecraft:icon"];
  icons.add(typeof icon === "string" ? icon : icon?.textures?.default ?? icon?.texture);
  move(pack(CORE, "BP", "items", f), pack(ROOM, "BP", "items", f));
  moved.items++;
}
for (const f of jsonFiles(pack(CORE, "BP", "recipes"))) {
  const j = read(pack(CORE, "BP", "recipes", f));
  const body = Object.entries(j).find(([k]) => k.startsWith("minecraft:recipe_"))?.[1];
  const results = [].concat(body?.result ?? []).map((r) => (typeof r === "string" ? r : r.item));
  if (!results.some((r) => ids.has(r))) continue;
  move(pack(CORE, "BP", "recipes", f), pack(ROOM, "BP", "recipes", f));
  moved.recipes++;
}
// An empty catalog is dropped rather than shipped.
if (coreCatalog["minecraft:crafting_items_catalog"].categories.some((c) => c.groups.length)) write(catalogPath(CORE), coreCatalog);
else if (existsSync(catalogPath(CORE))) rmSync(catalogPath(CORE));
write(catalogPath(ROOM), roomCatalog);

// ---- RP: blocks.json, item icons, models, lang ----
const blocksJson = (root) => pack(root, "RP", "blocks.json");
const coreBlocks = read(blocksJson(CORE));
const roomBlocks = existsSync(blocksJson(ROOM)) ? read(blocksJson(ROOM)) : { format_version: coreBlocks.format_version };
for (const id of Object.keys(coreBlocks))
  if (ids.has(id)) {
    roomBlocks[id] = coreBlocks[id];
    delete coreBlocks[id];
  }
write(blocksJson(CORE), coreBlocks);
write(blocksJson(ROOM), roomBlocks);

const itemTex = (root) => pack(root, "RP", "textures", "item_texture.json");
const coreTex = read(itemTex(CORE));
const roomTex = existsSync(itemTex(ROOM)) ? read(itemTex(ROOM)) : { ...coreTex, texture_data: {} };
for (const key of icons) {
  const entry = coreTex.texture_data[key];
  if (!entry) continue;
  roomTex.texture_data[key] = entry;
  delete coreTex.texture_data[key];
  for (const path of [].concat(entry.textures)) {
    const png = pack(CORE, "RP", `${path}.png`);
    if (existsSync(png)) {
      move(png, pack(ROOM, "RP", `${path}.png`));
      moved.icons++;
    }
  }
}
write(itemTex(CORE), coreTex);
write(itemTex(ROOM), roomTex);

// A model moves only when no block left in Core still uses it.
const stillUsed = new Set();
for (const f of jsonFiles(pack(CORE, "BP", "blocks")))
  for (const m of readFileSync(pack(CORE, "BP", "blocks", f), "utf8").matchAll(/"(geometry\.furn_[a-z0-9_]+)"/g)) stillUsed.add(m[1]);
const modelDir = (root) => pack(root, "RP", "models", "blocks");
for (const f of jsonFiles(modelDir(CORE))) {
  const ids2 = (read(join(modelDir(CORE), f))["minecraft:geometry"] ?? []).map((g) => g.description?.identifier);
  if (ids2.length && ids2.every((g) => geometries.has(g) && !stillUsed.has(g))) {
    move(join(modelDir(CORE), f), join(modelDir(ROOM), f));
    moved.models++;
  }
}

const langPath = (root) => pack(root, "RP", "texts", "en_US.lang");
const nl = readFileSync(langPath(CORE), "utf8").includes("\r\n") ? "\r\n" : "\n";
const coreLang = readFileSync(langPath(CORE), "utf8").split(/\r?\n/);
const roomLang = existsSync(langPath(ROOM)) ? readFileSync(langPath(ROOM), "utf8").split(/\r?\n/).filter(Boolean) : [];
const keep = [];
for (const line of coreLang) {
  const key = line.split("=")[0].trim();
  const bare = key.replace(/^(tile|item)\./, "").replace(/\.name$/, "");
  if (line && (ids.has(bare) || groups.includes(key))) {
    roomLang.push(line);
    moved.lang++;
  } else keep.push(line);
}
writeFileSync(langPath(CORE), keep.join(nl));
mkdirSync(dirname(langPath(ROOM)), { recursive: true });
writeFileSync(langPath(ROOM), roomLang.join(nl) + nl);

console.log(`Moved ${groups.length} groups (${ids.size} items) to ${target}:`, moved);
