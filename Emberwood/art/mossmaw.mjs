// The Mossmaw (ember:mossmaw): geometry, 128x64 texture, animations, controllers, client entity,
// render controller. A tall hunched shape of wet moss and roots, about 2.8 blocks tall, with a wide
// hollow-log mouth, two pale green lantern eyes and long root arms.
// The eyes glow through entity_emissive_alpha: their pixels have alpha 3 (like the vanilla enderman's
// eyes); every other painted pixel is fully opaque, so nothing else glows.
import { Img, hex, mix, paintBox, rnd, shade } from "./lib.mjs";

export const TEX_W = 128, TEX_H = 64;
const EYE_ALPHA = 3;

// Box-UV cubes, by part: [uv, size]. Kept in one place so the painter and the geometry agree.
const PART = {
  body: [[0, 0], [16, 20, 10]],
  hump: [[52, 0], [18, 8, 12]],
  head: [[0, 30], [12, 11, 9]],
  jaw: [[86, 30], [12, 4, 9]],
  leg: [[42, 30], [6, 16, 6]],
  arm: [[66, 20], [5, 28, 5]],
  finger: [[86, 20], [1, 5, 1]],
  eye: [[90, 20], [2, 2, 1]],
  strand: [[96, 20], [1, 4, 1]],
  shawl: [[0, 50], [14, 12, 1]],
};

// ===== texture =====
const MOSS = ["#1b2c1c", "#263f26", "#33532f", "#43693a", "#5a8549"];
const BARK = ["#241a12", "#36281b", "#4a3826", "#5f4a33"];
const FOG = "#93ab8c";
const pick = (list, v) => list[Math.max(0, Math.min(list.length - 1, Math.floor(v * list.length)))];

function moss(x, y, n, light = 0) {
  let v = rnd(x, y, n) * 0.7 + 0.15 + light;
  if (rnd(x, 0, n + 50) > 0.72 && rnd(x, Math.floor(y / 3), n + 51) > 0.3) v -= 0.3; // wet drips
  const c = pick(MOSS, v);
  return rnd(x, y, n + 52) > 0.965 ? FOG : c;
}
function bark(x, y, n) {
  const v = rnd(Math.floor(x / 2), y, n) * 0.8 + (x % 3 === 0 ? -0.2 : 0.15);
  return rnd(x, y, n + 9) > 0.95 ? "#6f5a3e" : pick(BARK, v);
}
// Woody limb: bark with moss hanging from the top.
const limb = (n, mossRows) => (face, x, y, w, h) => (face === "up" || y < mossRows + Math.floor(rnd(x, 0, n) * 4) ? moss(x, y, n) : bark(x, y, n));

// The hollow-log mouth, across the head's front (rows 0..10) and the jaw's front (rows 11..14).
function face(x, y) {
  const dx = (x - 5.5) / 4.8, dy = (y - 10.5) / 3.6;
  const r = Math.hypot(dx, dy);
  if (r < 0.78) {
    if (y <= 7.5 && x % 2 === 1 && x > 1 && x < 10) return "#b9a27a"; // splinter teeth on the top lip
    if (y >= 13 && x % 3 === 0 && x > 1 && x < 10) return "#a48e66"; // and the bottom lip
    return mix("#050806", "#16221a", Math.max(0, 0.78 - r));
  }
  if (r < 1.12) return Math.floor(r * 9) % 2 ? "#5e4630" : "#8d6c45"; // log rim with growth rings
  // eye sockets
  if (y >= 2 && y <= 5 && (Math.abs(x - 3) <= 2 || Math.abs(x - 8) <= 2)) return y === 2 || y === 5 ? "#14201a" : "#0e1611";
  return moss(x, y, 31, y < 2 ? 0.15 : 0);
}

export function mossmawTexture() {
  const img = new Img(TEX_W, TEX_H);
  // body: moss, roots running down the front like ribs
  paintBox(img, ...PART.body, (f, x, y, w, h) => {
    if (f === "north" && (x === 3 || x === 12 || (x === 7 && y > 6)) && y > 2) return y % 4 === 0 ? BARK[3] : BARK[2];
    if (f === "north" && (x + y) % 9 === 0 && y > 10) return BARK[1];
    return moss(x, y, f.length + 1, f === "up" ? 0.15 : 0);
  });
  paintBox(img, ...PART.hump, (f, x, y) => moss(x, y, 7 + f.length, f === "up" ? 0.25 : f === "down" ? -0.15 : 0.05));
  paintBox(img, ...PART.head, (f, x, y) => {
    if (f === "north") return face(x, y);
    if (f === "down") return "#0a0f0b"; // inside of the mouth, seen when the jaw opens
    return moss(x, y, 20 + f.length, f === "up" ? 0.2 : 0);
  });
  paintBox(img, ...PART.jaw, (f, x, y) => {
    if (f === "north") return face(x, y + 11);
    if (f === "up") return "#0c130e";
    return f === "down" ? bark(x, y, 40) : y < 1 ? moss(x, y, 41) : bark(x, y, 42);
  });
  paintBox(img, ...PART.leg, limb(50, 4));
  paintBox(img, ...PART.arm, limb(60, 6));
  paintBox(img, ...PART.finger, (f, x, y) => (y >= 3 ? "#7a6244" : BARK[2]));
  paintBox(img, ...PART.strand, (f, x, y) => (y === 3 ? MOSS[0] : MOSS[1 + ((x + y) % 2)]));
  paintBox(img, ...PART.shawl, (f, x, y) => moss(x, y, 70, -0.1));
  // eyes: pale green lanterns, alpha EYE_ALPHA = glowing
  paintBox(img, ...PART.eye, (f, x, y) => {
    const c = f === "north" ? (x === 0 && y === 0 ? "#f4ffe8" : "#bfff9e") : "#7ee06a";
    return [...hex(c).slice(0, 3), EYE_ALPHA];
  });
  return img;
}

// ===== geometry =====
const cube = (part, origin, extra = {}) => ({ origin, size: PART[part][1], uv: PART[part][0], ...extra });
export function mossmawGeometry() {
  // three root fingers hanging from the bottom of an arm (x0 = the arm's low x), splayed a little
  const fingers = (x0) =>
    [0.4, 2, 3.6].map((dx, i) => cube("finger", [x0 + dx, 5, i === 1 ? -2.2 : -0.6], { pivot: [x0 + dx + 0.5, 10, 0], rotation: [i === 1 ? -12 : 8, 0, (dx - 2) * -6] }));
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: "geometry.ember_mossmaw",
          texture_width: TEX_W,
          texture_height: TEX_H,
          visible_bounds_width: 3,
          visible_bounds_height: 3.5,
          visible_bounds_offset: [0, 1.5, 0],
        },
        bones: [
          { name: "root", pivot: [0, 0, 0] },
          { name: "leg_left", parent: "root", pivot: [4, 16, 0], cubes: [cube("leg", [1, 0, -3])] },
          { name: "leg_right", parent: "root", pivot: [-4, 16, 0], cubes: [cube("leg", [-7, 0, -3], { mirror: true })] },
          { name: "waist", parent: "root", pivot: [0, 16, 0] },
          {
            name: "body",
            parent: "waist",
            pivot: [0, 16, 0],
            rotation: [22, 0, 0],
            cubes: [
              cube("body", [-8, 16, -5]),
              cube("shawl", [-7, 22, 5]),
              cube("strand", [-6.5, 12.5, -5.3]),
              cube("strand", [-2, 13, -5.3]),
              cube("strand", [3.5, 12, -5.3]),
              cube("strand", [6.5, 13, -5.3]),
              cube("strand", [-7.5, 18.5, 5.4]),
              cube("strand", [0.5, 18, 5.4]),
              cube("strand", [5.5, 19, 5.4]),
            ],
          },
          { name: "hump", parent: "body", pivot: [0, 36, 0], cubes: [cube("hump", [-9, 33, -6]), cube("strand", [-9.6, 31, -2]), cube("strand", [8.6, 30.5, 1])] },
          { name: "head", parent: "body", pivot: [0, 37, -5], rotation: [-24, 0, 0], cubes: [cube("head", [-6, 34, -13]), cube("strand", [-6.4, 31, -13.4]), cube("strand", [5.4, 31.5, -13.4])] },
          { name: "jaw", parent: "head", pivot: [0, 34, -5], cubes: [cube("jaw", [-6, 30, -13])] },
          { name: "eyes", parent: "head", pivot: [0, 41, -13], cubes: [cube("eye", [1.5, 40, -13.6]), cube("eye", [-3.5, 40, -13.6])] },
          {
            name: "arm_left",
            parent: "body",
            pivot: [10, 38, 0],
            rotation: [-20, 0, -6],
            cubes: [cube("arm", [9, 10, -2.5]), cube("strand", [13.6, 26, -1]), cube("strand", [13.6, 33, 1]), ...fingers(9)],
          },
          {
            name: "arm_right",
            parent: "body",
            pivot: [-10, 38, 0],
            rotation: [-20, 0, 6],
            cubes: [cube("arm", [-14, 10, -2.5], { mirror: true }), cube("strand", [-14.6, 28, 0]), cube("strand", [-14.6, 35, -1.5]), ...fingers(-14)],
          },
        ],
      },
    ],
  };
}

// ===== animations =====
const WALK = "math.cos(q.modified_distance_moved * 18) * math.clamp(q.modified_move_speed * 2.5, 0, 1)";
const SIDE = "math.sin(q.modified_distance_moved * 18) * math.clamp(q.modified_move_speed * 2.5, 0, 1)";
export function mossmawAnimations() {
  return {
    format_version: "1.8.0",
    animations: {
      // slow sway and breathing while it stands and watches
      "animation.ember_mossmaw.idle": {
        loop: true,
        bones: {
          body: { rotation: ["math.sin(q.anim_time * 40) * 2.5", 0, "math.sin(q.anim_time * 27) * 1.5"] },
          hump: { scale: ["1 + math.sin(q.anim_time * 65) * 0.025", "1 + math.sin(q.anim_time * 65) * 0.04", "1 + math.sin(q.anim_time * 65) * 0.025"] },
          head: { rotation: ["math.sin(q.anim_time * 23) * 3", "math.sin(q.anim_time * 13) * 7", 0] },
          jaw: { rotation: ["3 + math.sin(q.anim_time * 65) * 3", 0, 0] },
          arm_left: { rotation: ["math.sin(q.anim_time * 38) * 4", 0, "-1.5 - math.sin(q.anim_time * 31) * 2"] },
          arm_right: { rotation: ["-math.sin(q.anim_time * 38) * 4", 0, "1.5 + math.sin(q.anim_time * 31) * 2"] },
        },
      },
      // heavy steps: legs and arms swing slowly, the body rolls and dips with each step
      "animation.ember_mossmaw.walk": {
        loop: true,
        bones: {
          leg_left: { rotation: [`${WALK} * 32`, 0, 0] },
          leg_right: { rotation: [`${WALK} * -32`, 0, 0] },
          arm_left: { rotation: [`${WALK} * -24`, 0, `-3 - math.abs(${SIDE}) * 4`] },
          arm_right: { rotation: [`${WALK} * 24`, 0, `3 + math.abs(${SIDE}) * 4`] },
          waist: { position: [0, `-math.abs(${SIDE}) * 1.2`, 0] },
          body: { rotation: [`4 + math.abs(${SIDE}) * 3`, `${WALK} * 5`, `${SIDE} * 5`] },
          head: { rotation: [`math.abs(${SIDE}) * -4`, `${WALK} * -6`, `${SIDE} * -3`] },
          jaw: { rotation: ["3 + math.sin(q.anim_time * 65) * 3", 0, 0] },
        },
      },
      // a big swipe with the right arm (left follows), mouth opens, body lunges; 0.8 s, ends at rest
      "animation.ember_mossmaw.attack": {
        loop: false,
        animation_length: 0.8,
        bones: {
          arm_right: { rotation: { "0.0": [0, 0, 0], "0.3": [-150, -15, 30], "0.45": [-35, 25, -20], "0.8": [0, 0, 0] } },
          arm_left: { rotation: { "0.0": [0, 0, 0], "0.35": [-60, 10, -15], "0.55": [-20, -10, 5], "0.8": [0, 0, 0] } },
          body: { rotation: { "0.0": [0, 0, 0], "0.3": [-6, -10, 0], "0.45": [14, 12, 0], "0.8": [0, 0, 0] } },
          head: { rotation: { "0.0": [0, 0, 0], "0.3": [-12, 0, 0], "0.5": [8, 0, 0], "0.8": [0, 0, 0] } },
          jaw: { rotation: { "0.0": [0, 0, 0], "0.3": [32, 0, 0], "0.55": [20, 0, 0], "0.8": [0, 0, 0] } },
        },
      },
      "animation.ember_mossmaw.look_at_target": {
        loop: true,
        bones: { head: { rotation: ["q.target_x_rotation * 0.5", "q.target_y_rotation * 0.7", 0] } },
      },
    },
  };
}
export function mossmawControllers() {
  return {
    format_version: "1.10.0",
    animation_controllers: {
      "controller.animation.ember_mossmaw.move": {
        initial_state: "idle",
        states: {
          idle: { animations: ["idle"], blend_transition: 0.3, transitions: [{ walking: "q.modified_move_speed > 0.03" }] },
          walking: { animations: ["walk"], blend_transition: 0.3, transitions: [{ idle: "q.modified_move_speed <= 0.03" }] },
        },
      },
      "controller.animation.ember_mossmaw.attack": {
        initial_state: "default",
        states: {
          default: { transitions: [{ attacking: "v.attack_time > 0.0 || q.is_delayed_attacking" }] },
          attacking: { animations: ["attack"], transitions: [{ default: "q.all_animations_finished" }] },
        },
      },
    },
  };
}
export function mossmawEntity() {
  return {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: "ember:mossmaw",
        materials: { default: "entity_emissive_alpha" },
        textures: { default: "textures/entity/ember/mossmaw" },
        geometry: { default: "geometry.ember_mossmaw" },
        animations: {
          idle: "animation.ember_mossmaw.idle",
          walk: "animation.ember_mossmaw.walk",
          attack: "animation.ember_mossmaw.attack",
          look_at_target: "animation.ember_mossmaw.look_at_target",
          move_controller: "controller.animation.ember_mossmaw.move",
          attack_controller: "controller.animation.ember_mossmaw.attack",
        },
        scripts: { scale: "1.07", animate: ["look_at_target", "move_controller", "attack_controller"] },
        render_controllers: ["controller.render.ember_mossmaw"],
        spawn_egg: { base_color: "#263f26", overlay_color: "#bfff9e" },
      },
    },
  };
}
export const MOSSMAW_RENDER = {
  "controller.render.ember_mossmaw": {
    geometry: "Geometry.default",
    materials: [{ "*": "Material.default" }],
    textures: ["Texture.default"],
  },
};
