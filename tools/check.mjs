// Checks that every .json file under each add-on's packs/ parses as strict JSON
// (no comments, no trailing commas). Minecraft is more forgiving, but strict JSON
// keeps the tools able to read the files and catches typos before the game does.
// Then runs the cross-reference check in xref.mjs (missing items, textures, models, translations),
// the block model size check in geometry.mjs (30 px per axis), the changelog check, and prints the size report (size.mjs; over budget is a warning, not a failure).
// Usage: node tools/check.mjs [Addon-Name ...]   (no names = all add-ons)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot, selectAddons } from "./addons.mjs";
import { checkRefs } from "./xref.mjs";
import { checkBlockModels, MAX_BLOCK_MODEL_PX } from "./geometry.mjs";
import { lintAll } from "./changelog.mjs";
import { printReport, sizeReport } from "./size.mjs";

function* jsonFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* jsonFiles(full);
    else if (entry.name.toLowerCase().endsWith(".json")) yield full;
  }
}

// Returns a list of "path: error" strings; empty means every file parsed.
// root: the folder holding the add-on folders (the repo; tests pass a fixture folder).
export function checkJson(addons, root = repoRoot) {
  const problems = [];
  let count = 0;
  for (const addon of addons) {
    const packs = join(root, addon, "packs");
    if (!existsSync(packs)) continue;
    for (const file of jsonFiles(packs)) {
      count++;
      const text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
      try {
        JSON.parse(text);
      } catch (err) {
        problems.push(`${relative(root, file).replaceAll("\\", "/")}: ${err.message}`);
      }
    }
  }
  return { count, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const addons = selectAddons(process.argv.slice(2));
  const { count, problems } = checkJson(addons);
  if (problems.length > 0) {
    console.error(`JSON check FAILED (${problems.length} of ${count} files):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`JSON check: ${count} files OK`);

  // Then the cross-reference check (tools/xref.mjs): IDs, textures, models and translations exist.
  const refs = checkRefs(addons);
  if (refs.problems.length > 0) {
    console.error(`Cross-reference check FAILED (${refs.problems.length} problems in ${refs.refs} references):`);
    for (const p of refs.problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Cross-reference check: ${refs.refs} references OK`);

  // Then the block model sizes (tools/geometry.mjs): the game drops a block whose model is over 30 px on an axis.
  const models = checkBlockModels(addons);
  if (models.problems.length > 0) {
    console.error(`Block model size check FAILED (${models.problems.length}):`);
    for (const p of models.problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Block model size check: ${models.models} block models fit in ${MAX_BLOCK_MODEL_PX} px`);

  // Then the changelogs (tools/changelog.mjs): every add-on has one, all in the agreed format.
  const changelogs = lintAll(repoRoot, addons);
  if (changelogs.length > 0) {
    console.error(`Changelog check FAILED (${changelogs.length}):`);
    for (const p of changelogs) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log("Changelog check: OK");

  // Last, the size report (tools/size.mjs): warnings only, never fails the check.
  printReport(sizeReport(addons));
}
