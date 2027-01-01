// Writes every Emberwood art file: textures, models, client entities, animations, animation
// controllers, render controllers, particles, terrain_texture.json, blocks.json and both pack icons.
// Run from the repo root:  node Emberwood/art/make-art.mjs [--preview <folder>]
// --preview also writes enlarged check images and simple 3D renders into <folder> (not into the repo).
import path from "node:path";
import { geometryBounds } from "../../tools/geometry.mjs";
import { BP, RP, Img, checker, savePng, saveJson } from "./lib.mjs";
import { renderGeometry } from "./render.mjs";
import { emberGeometry, fireTexture, flamesTexture } from "./ember.mjs";
import { MOSSMAW_RENDER, mossmawAnimations, mossmawControllers, mossmawEntity, mossmawGeometry, mossmawTexture } from "./mossmaw.mjs";
import { HIKER_RENDER, JOBS, hikerAnimations, hikerControllers, hikerEntity, hikerGeometry, hikerTexture } from "./hikers.mjs";
import { packIcon, particleSheet, particles } from "./fx.mjs";

const MAX_BLOCK_PX = 30;
const out = (...p) => path.join(RP, ...p);

// ===== the Ember block =====
const fireTex = fireTexture(), flameTex = flamesTexture();
savePng(fireTex, out("textures", "blocks", "ember", "ember_fire.png"));
savePng(flameTex, out("textures", "blocks", "ember", "ember_flames.png"));
const emberGeo = emberGeometry();
const { min, max } = geometryBounds(emberGeo["minecraft:geometry"][0]);
const extent = max.map((v, i) => v - min[i]);
console.log(`geometry.ember_fire: x ${min[0].toFixed(2)}..${max[0].toFixed(2)}, y ${min[1].toFixed(2)}..${max[1].toFixed(2)}, z ${min[2].toFixed(2)}..${max[2].toFixed(2)}`);
if (extent.some((e) => e > MAX_BLOCK_PX + 1e-6) || min[1] < -1e-6) throw new Error(`geometry.ember_fire is too big or below the floor: ${extent}`);
saveJson(emberGeo, out("models", "blocks", "ember_fire.geo.json"));
saveJson(
  {
    resource_pack_name: "ember",
    texture_name: "atlas.terrain",
    texture_data: {
      ember_fire: { textures: "textures/blocks/ember/ember_fire" },
      ember_flames: { textures: "textures/blocks/ember/ember_flames" },
    },
  },
  out("textures", "terrain_texture.json"),
);
saveJson({ format_version: "1.21.40", "ember:ember": { sound: "stone" } }, out("blocks.json"));

// ===== the Mossmaw =====
const mossTex = mossmawTexture();
savePng(mossTex, out("textures", "entity", "ember", "mossmaw.png"));
const mossGeo = mossmawGeometry();
saveJson(mossGeo, out("models", "entity", "mossmaw.geo.json"));
saveJson(mossmawAnimations(), out("animations", "mossmaw.animation.json"));
saveJson(mossmawControllers(), out("animation_controllers", "mossmaw.animation_controllers.json"));
saveJson(mossmawEntity(), out("entity", "mossmaw.entity.json"));
const mb = geometryBounds(mossGeo["minecraft:geometry"][0]);
console.log(`geometry.ember_mossmaw: ${(mb.max[1] / 16).toFixed(2)} blocks tall, ${((mb.max[0] - mb.min[0]) / 16).toFixed(2)} wide`);

// ===== the hikers =====
const hikerTex = {}, hikerGeo = {};
for (const job of JOBS) {
  hikerTex[job] = hikerTexture(job);
  hikerGeo[job] = hikerGeometry(job);
  savePng(hikerTex[job], out("textures", "entity", "ember", `hiker_${job}.png`));
  saveJson(hikerGeo[job], out("models", "entity", `hiker_${job}.geo.json`));
  saveJson(hikerEntity(job), out("entity", `hiker_${job}.entity.json`));
}
saveJson(hikerAnimations(), out("animations", "hiker.animation.json"));
saveJson(hikerControllers(), out("animation_controllers", "hiker.animation_controllers.json"));

saveJson({ format_version: "1.8.0", render_controllers: { ...MOSSMAW_RENDER, ...HIKER_RENDER } }, out("render_controllers", "ember.render_controllers.json"));

// ===== particles =====
const sheet = particleSheet();
savePng(sheet, out("textures", "particle", "ember", "ember_particles.png"));
for (const [name, json] of Object.entries(particles())) saveJson(json, out("particles", `${name}.json`));

// ===== pack icons =====
const icon = packIcon();
savePng(icon, path.join(RP, "pack_icon.png"));
savePng(icon, path.join(BP, "pack_icon.png"));

// ===== check images =====
const pi = process.argv.indexOf("--preview");
if (pi > 0) {
  const dir = path.resolve(process.argv[pi + 1] ?? "preview");
  const save = (img, name) => savePng(img, path.join(dir, name), true);
  save(fireTex.scaled(8, checker), "tex_ember_fire_8x.png");
  save(flameTex.scaled(8, checker), "tex_ember_flames_8x.png");
  save(mossTex.scaled(6, checker), "tex_mossmaw_6x.png");
  for (const job of JOBS) save(hikerTex[job].scaled(8, checker), `tex_hiker_${job}_8x.png`);
  save(sheet.scaled(8, checker), "tex_particles_8x.png");
  save(icon.scaled(3), "pack_icon_3x.png");
  const night = (x, y) => [16 + (y >> 4), 20 + (y >> 4), 34 + (y >> 3), 255];
  // The Ember at every level, plus out (coals only)
  const geo = emberGeo["minecraft:geometry"][0];
  const views = [["out", ["flame_1", "flame_2", "flame_3", "flame_4", "flame_5"]], ...[1, 2, 3, 4, 5].map((n) => [`level${n}`, [1, 2, 3, 4, 5].filter((k) => k !== n).map((k) => `flame_${k}`).concat("coals")])];
  const strip = new Img(260 * views.length, 300);
  views.forEach(([name, hide], i) => {
    const r = renderGeometry(geo, { "*": fireTex, flames: flameTex }, { yaw: 25, pitch: 18, scale: 8, size: [260, 300], center: [0, 13, 0], hide, modes: { flames: "blend" }, bg: night });
    save(r, `render_ember_${name}.png`);
    strip.blit(r, i * 260, 0);
  });
  save(strip, "render_ember_all_levels.png");
  // The Mossmaw: front and three-quarter
  const mg = mossGeo["minecraft:geometry"][0];
  const m2 = new Img(640, 480);
  m2.blit(renderGeometry(mg, { "*": mossTex }, { yaw: 0, pitch: 5, scale: 9, size: [320, 480], center: [0, 23, 0], modes: { "*": "glow" }, bg: night }), 0, 0);
  m2.blit(renderGeometry(mg, { "*": mossTex }, { yaw: 35, pitch: 8, scale: 9, size: [320, 480], center: [0, 23, 0], modes: { "*": "glow" }, bg: night }), 320, 0);
  save(m2, "render_mossmaw.png");
  // The hikers side by side, plus one from three-quarter
  const h4 = new Img(200 * JOBS.length + 220, 360);
  JOBS.forEach((job, i) => h4.blit(renderGeometry(hikerGeo[job]["minecraft:geometry"][0], { "*": hikerTex[job] }, { yaw: 0, pitch: 5, scale: 9, size: [200, 360], center: [0, 16, 0], bg: night }), i * 200, 0));
  h4.blit(renderGeometry(hikerGeo.hunter["minecraft:geometry"][0], { "*": hikerTex.hunter }, { yaw: 145, pitch: 12, scale: 9, size: [220, 360], center: [0, 16, 0], bg: night }), 800, 0);
  save(h4, "render_hikers.png");
  console.log("check images in", dir);
}
