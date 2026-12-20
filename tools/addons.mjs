// Finds the add-ons in this repo: any top-level folder with packs/BP/manifest.json.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export function findAddons() {
  return readdirSync(repoRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(repoRoot, d.name, "packs", "BP", "manifest.json")))
    .map((d) => d.name)
    .sort();
}

// Names given on the command line, or every add-on when none are given.
export function selectAddons(args) {
  const all = findAddons();
  if (args.length === 0) return all;
  const unknown = args.filter((a) => !all.includes(a));
  if (unknown.length > 0) {
    console.error(`Unknown add-on: ${unknown.join(", ")}\nAdd-ons here: ${all.join(", ")}`);
    process.exit(1);
  }
  return args;
}
