// Copies the packs and compiled script into Minecraft's development folders.
// Only the two Starter-Addon folders there are replaced.
import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const mojang =
  process.env.MOJANG_DIR ??
  join(process.env.APPDATA ?? "", "Minecraft Bedrock", "Users", "Shared", "games", "com.mojang");

if (!existsSync(mojang)) {
  console.error(`Minecraft folder not found: ${mojang}\nSet MOJANG_DIR to your com.mojang folder.`);
  process.exit(1);
}

const bp = join(mojang, "development_behavior_packs", "Starter-Addon-BP");
const rp = join(mojang, "development_resource_packs", "Starter-Addon-RP");

// Notes like AGENTS.md stay in the repo, not in the game.
const notMarkdown = (src) => !src.toLowerCase().endsWith(".md");

for (const dir of [bp, rp]) rmSync(dir, { recursive: true, force: true });
cpSync(join(root, "packs", "BP"), bp, { recursive: true, filter: notMarkdown });
cpSync(join(root, "build"), join(bp, "scripts"), { recursive: true });
cpSync(join(root, "packs", "RP"), rp, { recursive: true, filter: notMarkdown });

console.log(`Deployed:\n  ${bp}\n  ${rp}`);
