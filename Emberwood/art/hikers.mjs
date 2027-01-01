// The four lost hikers (ember:hiker_lumberjack, _gardener, _guard, _hunter): 64x64 textures in the
// player-skin layout, one geometry each (the vanilla humanoid bones and pivots, so the vanilla
// animation.humanoid.* animations move them like a player or zombie, plus a few cubes for each job's
// hat or gear), client entities and one shared render controller. Held items show on the rightItem /
// leftItem bones (enable_attachables). Pants overlay cubes are left out, so that part of the skin
// layout (x 0..16, y 32..64) holds the per-face UV of the job cubes instead.
import { Img, alpha, hex, mix, paintBox, paintRect, rnd, shade } from "./lib.mjs";

export const JOBS = ["lumberjack", "gardener", "guard", "hunter"];

// Player-skin layout: [uv, size] per part.
const P = {
  head: [[0, 0], [8, 8, 8]],
  hat: [[32, 0], [8, 8, 8]],
  body: [[16, 16], [8, 12, 4]],
  jacket: [[16, 32], [8, 12, 4]],
  rarm: [[40, 16], [4, 12, 4]],
  rsleeve: [[40, 32], [4, 12, 4]],
  larm: [[32, 48], [4, 12, 4]],
  lsleeve: [[48, 48], [4, 12, 4]],
  rleg: [[0, 16], [4, 12, 4]],
  lleg: [[16, 48], [4, 12, 4]],
};

// ===== looks =====
const knit = (base) => (x, y) => (x % 2 ? base : shade(base, -0.12));
const LOOKS = {
  lumberjack: {
    skin: "#e0a77f", hair: "#8a4a22", eyes: "#2b5d8a",
    beard: true,
    shirt: (x, y) => {
      const a = Math.floor(x / 2) % 2, b = Math.floor(y / 2) % 2;
      return a && b ? "#1e1c22" : a || b ? "#7e1f1a" : "#c8352b";
    },
    pants: "#3b5f9a", boots: "#5b3a22",
    hat: (f, x, y) => (f === "up" ? knit("#c8322b")(x, y) : f === "down" ? null : y < 2 ? knit("#c8322b")(x, y) : y === 2 ? knit("#9e231d")(x, y) : null),
    egg: ["#c8352b", "#1e1c22"],
  },
  gardener: {
    skin: "#8d5a3b", hair: "#1d1410", eyes: "#3a2414",
    shirt: () => "#f2df9c", sleeveRows: 5,
    pants: "#8c7650", boots: "#2f6b35", bootRows: 4,
    jacket: (f, x, y, w, h) => {
      const G = "#4f9a3e", GD = "#3d7c2f";
      if (f === "north") {
        if (y < 3) return x === 1 || x === 6 ? G : null; // straps
        if (y >= 7 && y <= 9 && x >= 2 && x <= 5) return y === 7 ? shade(GD, -0.1) : x === 4 && y === 8 ? "#e0c04a" : GD; // pocket with a seed packet
        return y === 11 ? GD : G;
      }
      if (f === "south") return (x === y - 1 || x === 8 - y) && y < 5 ? G : y === 5 ? G : null; // crossed straps and the tie
      if (f === "xneg" || f === "xpos") return y === 5 ? G : null;
      return null;
    },
    hat: (f, x, y) => {
      const straw = (x + y) % 2 ? "#e5c56a" : "#d1ad4e";
      if (f === "up") return straw;
      if (f === "down") return null;
      return y < 2 ? straw : y === 2 ? "#c8463a" : null;
    },
    egg: ["#4f9a3e", "#e5c56a"],
  },
  guard: {
    skin: "#f1c9a5", hair: "#5a3a22", eyes: "#2d6a3a",
    shirt: (x, y, f) => {
      if (y === 8) return f === "north" && (x === 3 || x === 4) ? "#e3c35a" : "#4a3324"; // belt and buckle
      if (f === "north" && (x === 3 || x === 4) && y < 8) return x === 3 ? "#35546f" : y % 3 === 1 ? "#e3c35a" : "#46698c";
      return y === 0 && f !== "up" ? "#35546f" : "#46698c";
    },
    sleeve: (x, y) => (y === 8 ? "#35546f" : "#46698c"), // cuffs
    pants: "#3a3f47", boots: "#1f2226",
    hat: (f, x, y) => {
      const steel = rnd(x, y, 3) > 0.85 ? "#d6dde3" : "#b9c3cc";
      if (f === "up") return steel;
      if (f === "down") return null;
      return y < 2 ? steel : y === 2 ? "#8a959f" : null;
    },
    egg: ["#46698c", "#b9c3cc"],
  },
  hunter: {
    skin: "#c68642", hair: "#3b2516", eyes: "#3d2a1a",
    shirt: (x, y, f) => {
      const strap = f === "north" ? Math.abs(x - y * (7 / 11)) < 0.75 : f === "south" ? Math.abs(7 - x - y * (7 / 11)) < 0.75 : false;
      if (strap) return "#4a2f1a";
      if (f === "north" && y >= 6 && y <= 8 && (x === 1 || x === 6)) return "#7a5230"; // pocket flaps
      return rnd(x, y, 8) > 0.88 ? "#55622f" : "#5f6e35";
    },
    sleeve: (x, y) => (y >= 4 && y <= 6 ? "#7a5230" : "#5f6e35"), // leather elbow patches
    pants: "#5a4126", boots: "#2e2015",
    hat: (f, x, y) => (f === "up" ? (x === 3 && y === 3 ? "#7a8a45" : "#5d6b33") : f === "down" ? null : y < 3 ? "#5d6b33" : null),
    egg: ["#5f6e35", "#7a5230"],
  },
};

// ===== texture =====
export function hikerTexture(job) {
  const L = LOOKS[job];
  const img = new Img(64, 64);
  const hair = L.hair, skin = L.skin;
  // head: skin, hair on top/back/sides, a friendly face on the front
  paintBox(img, ...P.head, (f, x, y) => {
    if (f === "up") return hair;
    if (f === "down") return shade(skin, -0.1);
    if (f === "south") return y < 6 ? hair : skin;
    if (f === "xneg" || f === "xpos") {
      const back = f === "xneg" ? x < 3 : x > 4;
      if (y < 2 || (back && y < 6)) return hair;
      if (L.beard && y >= 5 && (f === "xneg" ? x >= 4 : x <= 3)) return L.hair;
      return skin;
    }
    // front
    if (y < 2) return hair;
    if (y === 2 && (x === 1 || x === 2 || x === 5 || x === 6)) return shade(hair, 0.05); // eyebrows
    if (y === 3 || y === 4) {
      if (x === 2 || x === 5) return y === 3 ? "#ffffff" : L.eyes;
      if (x === 1 || x === 6) return y === 4 ? "#ffffff" : skin;
    }
    if (L.beard) {
      if (y === 5 && x >= 2 && x <= 5) return shade(hair, -0.1); // moustache
      if (y >= 6) return x >= 3 && x <= 4 && y === 6 ? "#7a3b2e" : hair;
      if (y === 5 && (x === 0 || x === 7)) return hair;
    } else {
      if (y === 5 && (x === 1 || x === 6)) return mix(skin, "#e05a5a", 0.35); // rosy cheeks
      if ((y === 5 && (x === 2 || x === 5)) || (y === 6 && (x === 3 || x === 4))) return "#7a3b2e"; // smile
    }
    return skin;
  });
  // body and arms
  const shirt = (f, x, y) => (typeof L.shirt === "function" ? L.shirt(x, y, f) : L.shirt);
  paintBox(img, ...P.body, (f, x, y) => shirt(f, x, y));
  const arm = (f, x, y) => {
    if (f === "down") return skin;
    if (f === "up") return L.sleeve ? L.sleeve(x, 0) : shirt(f, x, 0);
    const rows = L.sleeveRows ?? 9;
    if (y >= rows) return y === rows && rows < 9 ? shade(L.shirt(0, 0, f), -0.12) : skin; // rolled-up sleeve cuff, then skin; hands at the bottom
    return L.sleeve ? L.sleeve(x, y) : shirt(f, x, y + 3);
  };
  paintBox(img, ...P.rarm, arm);
  paintBox(img, ...P.larm, arm);
  const leg = (f, x, y) => {
    const boot = L.bootRows ?? 3;
    if (f === "down") return shade(L.boots, -0.3);
    if (f === "up") return L.pants;
    if (y >= 12 - boot) return y === 11 ? shade(L.boots, -0.25) : L.boots;
    return rnd(x, y, 12) > 0.9 ? shade(L.pants, 0.08) : L.pants;
  };
  paintBox(img, ...P.rleg, leg);
  paintBox(img, ...P.lleg, leg);
  // overlay layers (transparent where not used)
  if (L.hat) paintBox(img, ...P.hat, (f, x, y) => L.hat(f, x, y));
  if (L.jacket) paintBox(img, ...P.jacket, (f, x, y, w, h) => L.jacket(f, x, y, w, h));
  // job cubes (per-face UV in the free part of the layout)
  EXTRA_PAINT[job]?.(img);
  return img;
}

// Regions for the job cubes (x 0..16, y 32..64 are free: no pants overlay).
const EXTRA_PAINT = {
  lumberjack: (img) => paintRect(img, [0, 32, 2, 2], (x, y) => ((x + y) % 2 ? "#f4f1ea" : "#d9d4ca")), // pompom
  gardener: (img) => {
    paintRect(img, [0, 32, 14, 14], (x, y) => {
      const d = Math.max(Math.abs(x - 6.5), Math.abs(y - 6.5));
      if (d < 4.5) return (x + y) % 2 ? "#c9a548" : "#b8933c"; // under the crown (hidden on top)
      return (x + y) % 2 ? "#e5c56a" : "#d1ad4e";
    });
    paintRect(img, [0, 46, 14, 1], (x) => (x % 2 ? "#b8933c" : "#a8853a"));
  },
  guard: (img) => {
    paintRect(img, [0, 48, 6, 6], (x, y) => ((x === 1 || x === 4) && (y === 1 || y === 4) ? "#7d8791" : y < 2 ? "#d6dde3" : "#b9c3cc")); // plate top with rivets
    paintRect(img, [0, 54, 6, 2], (x, y) => (y === 1 ? "#7d8791" : "#a3adb6"));
  },
  hunter: (img) => {
    paintRect(img, [0, 32, 8, 4], (x, y) => (y === 3 ? "#4b5729" : "#5d6b33")); // cap bill top
    paintRect(img, [0, 36, 8, 4], () => "#434e25"); // bill underside
    paintRect(img, [0, 40, 8, 1], () => "#4b5729");
    const leather = (x, y) => (y === 0 || y === 9 ? "#4a2f1a" : y === 2 ? "#b89b5e" : (x + y) % 5 === 0 ? "#6a4426" : "#7a5230");
    paintRect(img, [8, 32, 3, 10], leather);
    paintRect(img, [11, 32, 3, 10], leather);
    paintRect(img, [0, 48, 3, 10], leather);
    paintRect(img, [3, 48, 3, 10], leather);
    paintRect(img, [6, 48, 3, 3], () => "#4a2f1a");
    paintRect(img, [9, 48, 3, 3], () => "#4a2f1a");
    paintRect(img, [12, 48, 1, 3], (x, y) => (y === 2 ? "#8a6a42" : "#e04a3a")); // red fletching
    paintRect(img, [13, 48, 1, 3], (x, y) => (y === 2 ? "#8a6a42" : "#f2efe6")); // white fletching
  },
};

// ===== geometry =====
const box = (part, origin, extra = {}) => ({ origin, size: P[part][1], uv: P[part][0], ...extra });
// Per-face cube: all four sides use `side`, top `up`, bottom `down` ([u, v, w, h] each).
const pf = (origin, size, { up, down = up, side, north = side, south = side, east = side, west = side }) => {
  const f = ([u, v, w, h]) => ({ uv: [u, v], uv_size: [w, h] });
  return { origin, size, uv: { north: f(north), south: f(south), east: f(east), west: f(west), up: f(up), down: f(down) } };
};
const EXTRA_BONES = {
  lumberjack: [{ name: "pompom", parent: "head", pivot: [0, 32, 0], cubes: [pf([-1, 32.5, -1], [2, 2, 2], { up: [0, 32, 2, 2], side: [0, 32, 2, 2] })] }],
  gardener: [{ name: "hat_brim", parent: "head", pivot: [0, 29, 0], cubes: [pf([-7, 29, -7], [14, 0.75, 14], { up: [0, 32, 14, 14], side: [0, 46, 14, 1] })] }],
  guard: [
    { name: "plate_right", parent: "rightArm", pivot: [-6, 23, 0], rotation: [0, 0, 8], cubes: [pf([-8.75, 21.5, -2.75], [5.5, 2.5, 5.5], { up: [0, 48, 6, 6], side: [0, 54, 6, 2] })] },
    { name: "plate_left", parent: "leftArm", pivot: [6, 23, 0], rotation: [0, 0, -8], cubes: [pf([3.25, 21.5, -2.75], [5.5, 2.5, 5.5], { up: [0, 48, 6, 6], side: [0, 54, 6, 2] })] },
  ],
  hunter: [
    { name: "cap_bill", parent: "head", pivot: [0, 30, -4], rotation: [-8, 0, 0], cubes: [pf([-4, 29.5, -7.5], [8, 0.75, 3.5], { up: [0, 32, 8, 4], down: [0, 36, 8, 4], side: [0, 40, 8, 1] })] },
    {
      name: "quiver",
      parent: "body",
      pivot: [0, 19, 3.8],
      rotation: [0, 0, -28],
      cubes: [
        pf([-1.5, 14, 2.3], [3, 10, 3], { up: [6, 48, 3, 3], down: [9, 48, 3, 3], north: [8, 32, 3, 10], south: [11, 32, 3, 10], east: [0, 48, 3, 10], west: [3, 48, 3, 10] }),
        pf([-1.2, 24, 3.3], [1, 3, 1], { up: [12, 48, 1, 1], side: [12, 48, 1, 3] }),
        pf([0.3, 24, 2.8], [1, 3, 1], { up: [13, 48, 1, 1], side: [13, 48, 1, 3] }),
        pf([0.1, 23.5, 4.2], [1, 3, 1], { up: [12, 48, 1, 1], side: [12, 48, 1, 3] }),
      ],
    },
  ],
};

export function hikerGeometry(job) {
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: `geometry.ember_hiker_${job}`,
          texture_width: 64,
          texture_height: 64,
          visible_bounds_width: 2,
          visible_bounds_height: 2.5,
          visible_bounds_offset: [0, 1.25, 0],
        },
        // The vanilla geometry.humanoid.custom bones (same names and pivots), without the pants overlay.
        bones: [
          { name: "root", pivot: [0, 0, 0] },
          { name: "waist", parent: "root", pivot: [0, 12, 0] },
          { name: "body", parent: "waist", pivot: [0, 24, 0], cubes: [box("body", [-4, 12, -2])] },
          { name: "jacket", parent: "body", pivot: [0, 24, 0], cubes: [box("jacket", [-4, 12, -2], { inflate: 0.25 })] },
          { name: "cape", parent: "body", pivot: [0, 24, 3] },
          { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [box("head", [-4, 24, -4])] },
          { name: "hat", parent: "head", pivot: [0, 24, 0], cubes: [box("hat", [-4, 24, -4], { inflate: 0.5 })] },
          { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [box("larm", [4, 12, -2])] },
          { name: "leftSleeve", parent: "leftArm", pivot: [5, 22, 0], cubes: [box("lsleeve", [4, 12, -2], { inflate: 0.25 })] },
          { name: "leftItem", parent: "leftArm", pivot: [6, 15, 1] },
          { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [box("rarm", [-8, 12, -2])] },
          { name: "rightSleeve", parent: "rightArm", pivot: [-5, 22, 0], cubes: [box("rsleeve", [-8, 12, -2], { inflate: 0.25 })] },
          { name: "rightItem", parent: "rightArm", pivot: [-6, 15, 1], locators: { lead_hold: [-6, 15, 1] } },
          { name: "leftLeg", parent: "root", pivot: [1.9, 12, 0], cubes: [box("lleg", [-0.1, 0, -2])] },
          { name: "rightLeg", parent: "root", pivot: [-1.9, 12, 0], cubes: [box("rleg", [-3.9, 0, -2])] },
          ...(EXTRA_BONES[job] ?? []),
        ],
      },
    ],
  };
}

// ===== animations: vanilla humanoid ones, plus our sleeping pose =====
export function hikerAnimations() {
  return {
    format_version: "1.8.0",
    animations: {
      // Lying on the back in a bed (like the vanilla villager's get_in_bed), when q.is_sleeping.
      "animation.ember_hiker.sleep": {
        loop: true,
        override_previous_animation: true,
        bones: {
          root: { rotation: [-90, 0, 0], position: [0, 2, -15] },
          head: { rotation: [0, 0, 0] },
        },
      },
    },
  };
}
export function hikerControllers() {
  return {
    format_version: "1.10.0",
    animation_controllers: {
      "controller.animation.ember_hiker.sleep": {
        initial_state: "awake",
        states: {
          awake: { transitions: [{ sleeping: "q.is_sleeping || q.property('ember:resting')" }] },
          sleeping: { animations: ["sleep"], transitions: [{ awake: "!q.is_sleeping && !q.property('ember:resting')" }] },
        },
      },
    },
  };
}
export function hikerEntity(job) {
  return {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: `ember:hiker_${job}`,
        materials: { default: "entity_alphatest" },
        textures: { default: `textures/entity/ember/hiker_${job}` },
        geometry: { default: `geometry.ember_hiker_${job}` },
        scripts: {
          pre_animation: [
            "v.tcos0 = math.cos(q.modified_distance_moved * 38.17) * q.modified_move_speed * 57.3;",
            "v.is_holding_right = q.is_item_equipped(0);",
            "v.is_holding_left = q.is_item_equipped(1);",
          ],
          animate: ["look_at_target_controller", "move_controller", "holding_controller", "attack_controller", "bob_controller", "sleep_controller"],
        },
        animations: {
          look_at_target_default: "animation.humanoid.look_at_target.default",
          look_at_target_gliding: "animation.humanoid.look_at_target.gliding",
          look_at_target_swimming: "animation.humanoid.look_at_target.swimming",
          move: "animation.humanoid.move",
          holding: "animation.humanoid.holding",
          "attack.rotations": "animation.humanoid.attack.rotations",
          bob: "animation.humanoid.bob",
          sleep: "animation.ember_hiker.sleep",
          look_at_target_controller: "controller.animation.humanoid.look_at_target",
          move_controller: "controller.animation.humanoid.move",
          holding_controller: "controller.animation.humanoid.holding",
          attack_controller: "controller.animation.humanoid.attack",
          bob_controller: "controller.animation.humanoid.bob",
          sleep_controller: "controller.animation.ember_hiker.sleep",
        },
        render_controllers: ["controller.render.ember_hiker"],
        enable_attachables: true,
        spawn_egg: { base_color: LOOKS[job].egg[0], overlay_color: LOOKS[job].egg[1] },
      },
    },
  };
}
export const HIKER_RENDER = {
  "controller.render.ember_hiker": {
    geometry: "Geometry.default",
    materials: [{ "*": "Material.default" }],
    textures: ["Texture.default"],
  },
};
