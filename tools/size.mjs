// Size report: how big each add-on is, measured the ways that make Bedrock slow (most of all on the iPad),
// with a budget per add-on and for everything loaded together (Family-Mods.mcaddon). Over budget is a
// WARNING, not a failure: it means "think before adding more here, or split it", not "broken".
//
// What it counts, per add-on:
//   blocks    custom blocks (packs/BP/blocks)
//   variants  block permutations: every combination of a block's states and placement traits
//             (4 rotations x open/closed = 8). The game tracks each one; load time and memory grow with it
//   ticking   blocks with minecraft:tick (they run code on a timer while placed)
//   items     custom items;  entities: custom entities (each placed one runs AI and physics)
//   cubes     boxes in all block models (detail; only what's placed and in view costs frames)
//   textures  image files and their total size;  files: every file under packs/ (load time)
//
// The budgets are rules of thumb (Mojang publishes no limits), set 2026-12-21. Change them here if the
// iPad stress test says otherwise.
//
// Usage: node tools/size.mjs [Addon-Name ...]   (no names = all add-ons; `npm run size`). Also run by check.mjs.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot, selectAddons } from "./addons.mjs";

export const BUDGET = { blocks: 500, variants: 5000, ticking: 40, items: 600, entities: 25, cubes: 4000, textureKB: 2048, files: 3500 };
export const TOTAL_BUDGET = { blocks: 1500, variants: 15000, ticking: 100, items: 1500, entities: 60, cubes: 10000, textureKB: 6144, files: 9000 };

// Variants each placement trait adds, by the state it enables (docs: block traits).
const TRAIT_STATES = {
  "minecraft:cardinal_direction": 4,
  "minecraft:facing_direction": 6,
  "minecraft:block_face": 6,
  "minecraft:vertical_half": 2,
  "minecraft:corner_and_cardinal_direction": 12,
};

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null; // check.mjs reports parse errors
  }
}

const jsonIn = (dir) => [...walk(dir)].filter((f) => f.endsWith(".json")).map(readJson).filter(Boolean);

// Number of values a state can take: ["a","b"] / [true,false] / { values: { min, max } }.
function stateCount(def) {
  if (Array.isArray(def)) return def.length;
  if (def && def.values && Number.isInteger(def.values.min) && Number.isInteger(def.values.max)) return def.values.max - def.values.min + 1;
  return 1;
}

export function blockVariants(block) {
  const description = block?.["minecraft:block"]?.description ?? {};
  let n = 1;
  for (const def of Object.values(description.states ?? {})) n *= stateCount(def);
  for (const trait of Object.values(description.traits ?? {}))
    for (const state of trait.enabled_states ?? []) n *= TRAIT_STATES[state] ?? 1;
  return n;
}

// Measures one add-on. root: the folder holding the add-on folders (tests pass a fixture folder).
export function measure(addon, root = repoRoot) {
  const packs = join(root, addon, "packs");
  const blocks = jsonIn(join(packs, "BP", "blocks")).filter((j) => j["minecraft:block"]);
  const size = {
    blocks: blocks.length,
    variants: blocks.reduce((sum, b) => sum + blockVariants(b), 0),
    ticking: blocks.filter((b) => JSON.stringify(b).includes('"minecraft:tick"')).length,
    items: jsonIn(join(packs, "BP", "items")).filter((j) => j["minecraft:item"]).length,
    entities: jsonIn(join(packs, "BP", "entities")).filter((j) => j["minecraft:entity"]).length,
    cubes: 0,
    textures: 0,
    textureKB: 0,
    files: 0,
  };
  for (const model of jsonIn(join(packs, "RP", "models", "blocks")))
    for (const geo of model["minecraft:geometry"] ?? []) for (const bone of geo.bones ?? []) size.cubes += (bone.cubes ?? []).length;
  let bytes = 0;
  for (const file of walk(packs)) {
    if (file.endsWith(".md")) continue; // docs aren't shipped
    size.files++;
    if (/\.(png|tga|jpe?g)$/i.test(file)) {
      size.textures++;
      bytes += statSync(file).size;
    }
  }
  size.textureKB = Math.round(bytes / 1024);
  return size;
}

// "Cooper-City: 542 blocks (budget 500)" for every number over its budget.
export function overBudget(name, size, budget) {
  return Object.entries(budget)
    .filter(([key, limit]) => size[key] > limit)
    .map(([key, limit]) => `${name}: ${size[key]} ${key} (budget ${limit})`);
}

export function sizeReport(addons, root = repoRoot) {
  const rows = addons.map((addon) => ({ name: addon, size: measure(addon, root) }));
  const total = {};
  for (const { size } of rows) for (const [key, value] of Object.entries(size)) total[key] = (total[key] ?? 0) + value;
  const warnings = rows.flatMap(({ name, size }) => overBudget(name, size, BUDGET));
  if (addons.length > 1) warnings.push(...overBudget("All add-ons together", total, TOTAL_BUDGET));
  return { rows, total, warnings };
}

export function formatReport({ rows, total }) {
  const keys = ["blocks", "variants", "ticking", "items", "entities", "cubes", "textures", "textureKB", "files"];
  const table = [["add-on", ...keys], ...rows.map(({ name, size }) => [name, ...keys.map((k) => String(size[k]))])];
  if (rows.length > 1) table.push(["(all)", ...keys.map((k) => String(total[k]))]);
  const widths = table[0].map((_, i) => Math.max(...table.map((r) => r[i].length)));
  return table.map((r) => r.map((cell, i) => (i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i]))).join("  ")).join("\n");
}

// Prints the report and the warnings; GitHub Actions also shows each warning on the PR (::warning).
export function printReport(report) {
  console.log(`Size report (budgets in tools/size.mjs):\n${formatReport(report)}`);
  for (const w of report.warnings) {
    console.warn(`  WARNING over budget: ${w}`);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Size budget::${w}`);
  }
  if (report.warnings.length === 0) console.log("Size check: every add-on within budget");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  printReport(sizeReport(selectAddons(process.argv.slice(2))));
}
