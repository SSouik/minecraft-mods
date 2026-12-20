// Type-checks and compiles each add-on's src/ to its build/ folder.
// Usage: node tools/build.mjs [Addon-Name ...]   (no names = all add-ons)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { repoRoot, selectAddons } from "./addons.mjs";

const tsc = join(repoRoot, "node_modules", "typescript", "bin", "tsc");
if (!existsSync(tsc)) {
  console.error("TypeScript not installed. Run: npm install");
  process.exit(1);
}

let failed = false;
for (const addon of selectAddons(process.argv.slice(2))) {
  const project = join(repoRoot, addon, "tsconfig.json");
  if (!existsSync(project)) {
    console.log(`${addon}: no tsconfig.json, nothing to build`);
    continue;
  }
  try {
    execFileSync(process.execPath, [tsc, "-p", project], { stdio: "inherit" });
    console.log(`${addon}: built`);
  } catch {
    console.error(`${addon}: build FAILED`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
