// Where a generated file goes: the Cooper City add-on that already has it, else Core.
// Rooms (Cooper-City-Kitchen, ...) own the models and icons of their blocks since the split
// (2026-12-21; art/move-to-room.mjs moves them). New art starts in Core until its group is moved.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const CORE = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(CORE, "..");
export const ROOMS = readdirSync(REPO, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name.startsWith("Cooper-City-") && d.name !== "Cooper-City-Core" && existsSync(join(REPO, d.name, "packs", "RP")))
  .map((d) => join(REPO, d.name));

// rel: a path inside packs/RP, e.g. "models/blocks/stove.geo.json" or "textures/items/stove_white.png".
export function rpPath(rel) {
  const room = ROOMS.find((r) => existsSync(join(r, "packs", "RP", rel)));
  return join(room ?? CORE, "packs", "RP", rel);
}
