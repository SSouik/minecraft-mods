// Cross-reference check: every ID, texture, model and translation a pack file points to must exist.
// Catches the mistakes that strict JSON parsing can't: a recipe for an item that was renamed, an icon
// with no entry in item_texture.json, a texture path with no .png behind it, a block whose geometry
// was never generated. Minecraft shows these as missing textures or silently drops the recipe.
//
// What it checks, per add-on (and IDs across all add-ons, since Family-Mods.mcaddon loads them together):
//   - item / block / entity identifiers are unique
//   - recipes and the crafting item catalog only use items and blocks that exist
//   - item components (icon, projectile, ...) point at things that exist
//   - block geometry and material textures, and RP/blocks.json, point at things that exist
//   - item_texture.json / terrain_texture.json paths have an image file behind them
//   - attachables, client entities and particles: textures, models, animations and render controllers exist
//   - display names that are translation keys ("item.ns:x", "tile.ns:x.name") are in texts/en_US.lang
//
// An add-on can also use what the add-ons it depends on define (its BP manifest lists their BP uuid):
// Cooper City rooms use Cooper City Core's block textures, shared models and blocks. Those are
// loaded too, even when only the room is checked.
//
// References to the game's own content (minecraft:*, vanilla textures, models and animations) are
// allowed: a model, animation or render controller counts as the add-on's own when its name contains
// one of the add-on's namespaces (e.g. geometry.elem_cape, animation.elem_weapon.hold), and texture
// paths outside the add-on must be listed in VANILLA_TEXTURES below.
//
// Usage: node tools/xref.mjs [Addon-Name ...]   (no names = all add-ons). Also run by check.mjs.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { repoRoot, selectAddons } from "./addons.mjs";

// Vanilla texture paths the add-ons use, each confirmed in 04-Reference/Minecraft-Bedrock/vendor/bedrock-samples.
// Add to this list when you point at a new game texture.
const VANILLA_TEXTURES = new Set([
  "textures/blocks/cobblestone", // Souls RNG: the Earth stream rock chips (particles/earth_stream.json)
  "textures/blocks/magma", // Souls RNG: the Earth meteor rock (particles/meteor_rock.json)
  "textures/entity/wind_charge",
  "textures/items/amethyst_shard",
  "textures/items/fireball",
  "textures/items/slimeball",
  "textures/misc/enchanted_actor_glint",
  "textures/misc/enchanted_item_glint",
  "textures/particle/biome_tinted_leaves_atlas",
  "textures/particle/particles",
  "textures/particle/pixel",
  "textures/particle/soul",
  "textures/blocks/basalt_side", // Souls RNG: the Lava volcano rock (blocks/volcano_rock.json)
  "textures/blocks/basalt_top",
]);

const IMAGE_EXTENSIONS = [".png", ".tga", ".jpg", ".jpeg"];
const ID = /^([a-z0-9_]+):([a-z0-9_.]+)$/;

function* walkFiles(dir, ext) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full, ext);
    else if (entry.name.toLowerCase().endsWith(ext)) yield full;
  }
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null; // check.mjs reports parse errors
  }
}

// Calls fn(value, key, path) for every string in a JSON value.
function eachString(value, fn, key = "", path = []) {
  if (typeof value === "string") fn(value, key, path);
  else if (Array.isArray(value)) value.forEach((v) => eachString(v, fn, key, path));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) eachString(v, fn, k, [...path, k]);
}

// The values of every key named `name`, at any depth.
function findKey(value, name, out = []) {
  if (Array.isArray(value)) value.forEach((v) => findKey(v, name, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (k === name) out.push(v);
      findKey(v, name, out);
    }
  return out;
}

function loadAddon(root, addon) {
  const bp = join(root, addon, "packs", "BP");
  const rp = join(root, addon, "packs", "RP");
  const rel = (f) => relative(root, f).replaceAll("\\", "/");
  const files = (pack, sub) =>
    [...walkFiles(join(pack, sub), ".json")].map((f) => ({ file: rel(f), json: readJson(f) })).filter((f) => f.json);

  const manifest = readJson(join(bp, "manifest.json"));
  const a = {
    name: addon,
    uuid: manifest?.header?.uuid,
    dependsOn: (manifest?.dependencies ?? []).map((d) => d.uuid).filter(Boolean),
    bp,
    rp,
    items: new Map(),
    blocks: new Map(),
    entities: new Map(),
    namespaces: new Set(),
    itemTextures: new Set(),
    terrainTextures: new Set(),
    geometries: new Set(),
    animations: new Set(),
    renderControllers: new Set(),
    lang: new Set(),
    files: {
      items: files(bp, "items"),
      blocks: files(bp, "blocks"),
      entities: files(bp, "entities"),
      recipes: files(bp, "recipes"),
      catalog: files(bp, "item_catalog"),
      attachables: files(rp, "attachables"),
      clientEntities: files(rp, "entity"),
      particles: files(rp, "particles"),
    },
  };

  for (const [kind, root] of [["items", "minecraft:item"], ["blocks", "minecraft:block"], ["entities", "minecraft:entity"]])
    for (const { file, json } of a.files[kind]) {
      const id = json[root]?.description?.identifier;
      if (typeof id !== "string") continue;
      (a[kind].get(id) ?? a[kind].set(id, []).get(id)).push(file);
      const ns = id.split(":")[0];
      if (ns !== "minecraft") a.namespaces.add(ns);
    }

  for (const [set, name] of [[a.itemTextures, "item_texture.json"], [a.terrainTextures, "terrain_texture.json"]]) {
    const json = existsSync(join(rp, "textures", name)) && readJson(join(rp, "textures", name));
    for (const key of Object.keys(json?.texture_data ?? {})) set.add(key);
  }

  for (const f of walkFiles(join(rp, "models"), ".json")) {
    const json = readJson(f);
    if (!json) continue;
    for (const g of json["minecraft:geometry"] ?? []) if (g?.description?.identifier) a.geometries.add(g.description.identifier);
    for (const key of Object.keys(json)) if (key.startsWith("geometry.")) a.geometries.add(key.split(":")[0]);
  }
  for (const sub of ["animations", "animation_controllers"])
    for (const f of walkFiles(join(rp, sub), ".json")) {
      const json = readJson(f);
      for (const key of Object.keys(json?.animations ?? {})) a.animations.add(key);
      for (const key of Object.keys(json?.animation_controllers ?? {})) a.animations.add(key);
    }
  for (const f of walkFiles(join(rp, "render_controllers"), ".json"))
    for (const key of Object.keys(readJson(f)?.render_controllers ?? {})) a.renderControllers.add(key);

  const langFile = join(rp, "texts", "en_US.lang");
  if (existsSync(langFile))
    for (const line of readFileSync(langFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=\s][^=]*)=/);
      if (m) a.lang.add(m[1].trim());
    }

  return a;
}

// Does a model / animation / render controller name belong to this add-on (vs. the game)?
const isOwnName = (a, name) => [...a.namespaces].some((ns) => name.includes(`.${ns}_`) || name.includes(`.${ns}.`));

function imageExists(a, path) {
  return IMAGE_EXTENSIONS.some((ext) => existsSync(join(a.rp, path + ext)));
}

// root: the folder holding the add-on folders (the repo; tests pass a fixture folder).
// Every add-on folder under root (the repo, or a test fixture folder).
const addonsIn = (root) =>
  readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, "packs", "BP", "manifest.json")))
    .map((d) => d.name);

const SHARED = ["itemTextures", "terrainTextures", "geometries", "animations", "renderControllers", "lang"];

export function checkRefs(addonNames, root = repoRoot) {
  const addons = addonNames.map((name) => loadAddon(root, name));
  // Add-ons the checked ones depend on (by BP uuid, transitively): for lookups, not checked themselves.
  const byUuid = new Map();
  const loaded = new Map(addons.map((a) => [a.name, a]));
  const pool = () => [...loaded.values()];
  for (const name of addonsIn(root)) {
    const m = readJson(join(root, name, "packs", "BP", "manifest.json"));
    if (m?.header?.uuid) byUuid.set(m.header.uuid, name);
  }
  const depsOf = (a, seen = new Set()) => {
    for (const uuid of a.dependsOn) {
      const name = byUuid.get(uuid);
      if (!name || seen.has(name) || name === a.name) continue;
      seen.add(name);
      if (!loaded.has(name)) loaded.set(name, loadAddon(root, name));
      depsOf(loaded.get(name), seen);
    }
    return [...seen].map((n) => loaded.get(n));
  };
  // What each checked add-on can see: its own definitions plus its dependencies'.
  for (const a of addons) {
    const deps = depsOf(a);
    a.see = Object.fromEntries(SHARED.map((k) => [k, new Set([a, ...deps].flatMap((x) => [...x[k]]))]));
  }
  const problems = [];
  let refs = 0;
  const report = (file, msg) => problems.push(`${file}: ${msg}`);

  // All custom namespaces in the repo: a reference to "ninja:x" from another add-on is still ours to check.
  const allNamespaces = new Set(pool().flatMap((a) => [...a.namespaces]));
  const defined = (kinds) => (id) => pool().some((a) => kinds.some((k) => a[k].has(id)));
  const isItemOrBlock = defined(["items", "blocks"]);
  const isAnything = defined(["items", "blocks", "entities"]);
  const isCustomId = (s) => {
    const m = s.match(ID);
    return m && allNamespaces.has(m[1]);
  };

  // Unique identifiers across every add-on.
  for (const kind of ["items", "blocks", "entities"]) {
    const seen = new Map();
    for (const a of addons)
      for (const [id, files] of a[kind]) seen.set(id, [...(seen.get(id) ?? []), ...files]);
    for (const [id, files] of seen) if (files.length > 1) report(files[0], `${kind.slice(0, -1)} "${id}" is also defined in ${files.slice(1).join(", ")}`);
  }

  for (const a of addons) {
    const langKey = (file, value) => {
      if (typeof value !== "string" || !/^(item|tile|entity|action|elem)\.[^ ]*:/.test(value)) return;
      refs++;
      if (!a.see.lang.has(value) && !a.see.lang.has(`${value}.name`)) report(file, `translation key "${value}" is not in RP/texts/en_US.lang`);
    };
    const ownRef = (file, what, name, known) => {
      if (typeof name !== "string" || name.startsWith("minecraft:")) return;
      refs++;
      if (!known.has(name) && isOwnName(a, name)) report(file, `${what} "${name}" is not defined in RP`);
    };
    const texturePath = (file, path) => {
      if (typeof path !== "string" || !path.startsWith("textures/")) return;
      refs++;
      if (!imageExists(a, path) && !VANILLA_TEXTURES.has(path))
        report(file, `texture "${path}" has no image file in RP (if it's a game texture, add it to VANILLA_TEXTURES in tools/xref.mjs)`);
    };

    // Recipes and the crafting item catalog: every custom ID must be an item or block, from this add-on or one it depends on.
    const usable = new Set([a, ...depsOf(a)].flatMap((x) => [...x.items.keys(), ...x.blocks.keys()]));
    const canUse = (id) => usable.has(id);
    for (const { file, json } of [...a.files.recipes, ...a.files.catalog])
      eachString(json, (s, key, path) => {
        if (key === "identifier" || key === "name" || path.includes("tags")) return; // the recipe's own ID, catalog group names
        if (!isCustomId(s)) return;
        refs++;
        if (!isItemOrBlock(s)) report(file, `"${s}" is not a defined item or block`);
        else if (!canUse(s))
          report(file, `"${s}" is in another add-on that this one doesn't depend on (it fails to load when that add-on is off)`);
      });

    // Items.
    for (const { file, json } of a.files.items) {
      const c = json["minecraft:item"]?.components ?? {};
      const icon = c["minecraft:icon"];
      const iconKey = typeof icon === "string" ? icon : icon?.textures?.default ?? icon?.texture;
      if (typeof iconKey === "string") {
        refs++;
        if (!a.see.itemTextures.has(iconKey)) report(file, `icon "${iconKey}" is not in RP/textures/item_texture.json`);
      }
      const dn = c["minecraft:display_name"];
      langKey(file, typeof dn === "string" ? dn : dn?.value);
      for (const [name, comp] of Object.entries(c)) {
        if (name === "minecraft:tags" || name === "minecraft:cooldown" || !name.startsWith("minecraft:")) continue;
        eachString(comp, (s) => {
          if (!isCustomId(s)) return;
          refs++;
          if (!isAnything(s)) report(file, `${name} uses "${s}", which is not a defined item, block or entity`);
        });
      }
    }

    // Blocks: geometry, material textures, translation keys (base components and every permutation).
    for (const { file, json } of a.files.blocks) {
      const block = json["minecraft:block"] ?? {};
      for (const g of findKey(block, "minecraft:geometry")) ownRef(file, "geometry", typeof g === "string" ? g : g?.identifier, a.see.geometries);
      for (const mi of findKey(block, "minecraft:material_instances"))
        for (const inst of Object.values(mi ?? {})) {
          if (typeof inst?.texture !== "string") continue;
          refs++;
          if (!a.see.terrainTextures.has(inst.texture)) report(file, `texture "${inst.texture}" is not in RP/textures/terrain_texture.json`);
        }
      for (const dn of findKey(block, "minecraft:display_name")) langKey(file, typeof dn === "string" ? dn : dn?.value);
    }

    // RP/blocks.json: entries must be defined blocks, their textures in terrain_texture.json.
    const blocksJsonPath = join(a.rp, "blocks.json");
    const blocksJson = existsSync(blocksJsonPath) && readJson(blocksJsonPath);
    const blocksFile = relative(root, blocksJsonPath).replaceAll("\\", "/");
    for (const [id, entry] of Object.entries(blocksJson || {})) {
      if (id === "format_version" || id.startsWith("minecraft:")) continue;
      refs++;
      if (!a.blocks.has(id)) report(blocksFile, `"${id}" is not a block defined in BP/blocks`);
      eachString(entry?.textures ?? {}, (t) => {
        refs++;
        if (!a.see.terrainTextures.has(t)) report(blocksFile, `texture "${t}" (for ${id}) is not in RP/textures/terrain_texture.json`);
      });
    }

    // item_texture.json / terrain_texture.json: every path has an image.
    for (const name of ["item_texture.json", "terrain_texture.json"]) {
      const p = join(a.rp, "textures", name);
      const json = existsSync(p) && readJson(p);
      if (!json) continue;
      const file = relative(root, p).replaceAll("\\", "/");
      for (const entry of Object.values(json.texture_data ?? {}))
        eachString(entry?.textures, (s, key) => {
          if (key === "overlay_color" || key === "tint_color") return;
          texturePath(file, s);
        });
    }

    // Attachables and client entities.
    for (const { file, json } of [...a.files.attachables, ...a.files.clientEntities]) {
      const d = (json["minecraft:attachable"] ?? json["minecraft:client_entity"])?.description;
      if (!d) continue;
      if (json["minecraft:attachable"] && isCustomId(d.identifier ?? "") && !isItemOrBlock(d.identifier))
        report(file, `attachable "${d.identifier}" is not a defined item`), refs++;
      eachString(d.textures ?? {}, (s) => texturePath(file, s));
      eachString(d.geometry ?? {}, (s) => ownRef(file, "geometry", s, a.see.geometries));
      eachString(d.animations ?? {}, (s) => ownRef(file, "animation", s, a.see.animations));
      for (const rc of d.render_controllers ?? []) {
        const name = typeof rc === "string" ? rc : Object.keys(rc ?? {})[0];
        ownRef(file, "render controller", name, a.see.renderControllers);
      }
    }

    // Particles: texture paths.
    for (const { file, json } of a.files.particles)
      for (const t of findKey(json, "texture")) texturePath(file, typeof t === "string" ? t : t?.texture);
  }

  return { addons: addons.length, refs, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { refs, problems } = checkRefs(selectAddons(process.argv.slice(2)));
  if (problems.length > 0) {
    console.error(`Cross-reference check FAILED (${problems.length} problems in ${refs} references):`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Cross-reference check: ${refs} references OK`);
}
