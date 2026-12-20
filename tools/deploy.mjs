// Copies add-ons into Minecraft's development pack folders.
// Usage: node tools/deploy.mjs [Addon-Name ...]   (no names = all add-ons)
// Each add-on is copied as <Addon-Name>-BP and <Addon-Name>-RP; only those folders are replaced.
import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { repoRoot, selectAddons } from "./addons.mjs";

const mojang =
  process.env.MOJANG_DIR ??
  join(process.env.APPDATA ?? "", "Minecraft Bedrock", "Users", "Shared", "games", "com.mojang");

if (!existsSync(mojang)) {
  console.error(`Minecraft folder not found: ${mojang}\nSet MOJANG_DIR to your com.mojang folder.`);
  process.exit(1);
}

// Notes like AGENTS.md stay in the repo, not in the game.
const notMarkdown = (src) => !src.toLowerCase().endsWith(".md");

for (const addon of selectAddons(process.argv.slice(2))) {
  const src = join(repoRoot, addon);
  const bp = join(mojang, "development_behavior_packs", `${addon}-BP`);
  const rp = join(mojang, "development_resource_packs", `${addon}-RP`);

  for (const dir of [bp, rp]) rmSync(dir, { recursive: true, force: true });
  cpSync(join(src, "packs", "BP"), bp, { recursive: true, filter: notMarkdown });
  if (existsSync(join(src, "build"))) {
    cpSync(join(src, "build"), join(bp, "scripts"), { recursive: true });
  }
  if (existsSync(join(src, "packs", "RP"))) {
    cpSync(join(src, "packs", "RP"), rp, { recursive: true, filter: notMarkdown });
  }
  console.log(`${addon}: deployed\n  ${bp}\n  ${rp}`);
}
