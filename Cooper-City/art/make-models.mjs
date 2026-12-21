// Generates every block model (packs/RP/models/blocks/*.geo.json) and the
// invisible seat model (packs/RP/models/entity/seat.geo.json).
// Run from anywhere:  node Cooper-City/art/make-models.mjs
//
// Coordinates are block pixels: x and z from -8 to 8, y from 0 to 16.
// The FRONT of every model is -z (the "north" face). Placement rotates it to
// face the player. Geometry +x is world WEST when the block faces north
// (Bedrock geometry mirrors x; see vanilla icicle_base.geo.json bone names).
//
// Every face gets a "material_instance" name. The block JSON maps names to
// textures, so one model can be grey or red, on or off.
// Normal faces use world-aligned UVs (a window of the 16x16 texture the same
// size as the face), so wood/fabric textures tile naturally.
// Screen faces use an explicit UV window (see SCREEN_WINDOWS).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const RP = join(here, "..", "packs", "RP");

// UV windows inside a 16x16 screen texture (must match make-textures.mjs).
export const SCREEN_WINDOWS = {
  tv: { uv: [1, 4], size: [14, 8] }, // 14x8 face, 1 texel per pixel
  pc: { uv: [0, 3], size: [16, 10] }, // 8x5 face, 2 texels per pixel
  phone: { uv: [4, 1], size: [8, 14] }, // 4x7 face
  tablet: { uv: [0, 2], size: [16, 12] }, // 8x6 face
  full: { uv: [0, 0], size: [16, 16] },
};

const FACES = ["north", "south", "east", "west", "up", "down"];
const r = (n) => Math.round(n * 1000) / 1000;

// World-aligned UV for one face of a box [x0,y0,z0]-[x1,y1,z1].
function alignedUv(face, [x0, y0, z0], [x1, y1, z1]) {
  const clamp = (v) => Math.min(16, Math.max(0, v));
  switch (face) {
    case "north":
    case "south":
      return { uv: [clamp(x0 + 8), clamp(16 - y1)], uv_size: [r(x1 - x0), r(y1 - y0)] };
    case "east":
    case "west":
      return { uv: [clamp(z0 + 8), clamp(16 - y1)], uv_size: [r(z1 - z0), r(y1 - y0)] };
    default:
      return { uv: [clamp(x0 + 8), clamp(z0 + 8)], uv_size: [r(x1 - x0), r(z1 - z0)] };
  }
}

/**
 * box(from, to, material, special?)
 * special: { north: { mat: "screen", win: "tv" } } overrides single faces
 * with a named material and a fixed UV window.
 */
function box(from, to, mat, special = {}) {
  const uv = {};
  for (const face of FACES) {
    const s = special[face];
    if (s) {
      const w = SCREEN_WINDOWS[s.win];
      uv[face] = { uv: w.uv, uv_size: w.size, material_instance: s.mat };
    } else {
      uv[face] = { ...alignedUv(face, from, to), material_instance: mat };
    }
  }
  return {
    origin: from.map(r),
    size: to.map((v, i) => r(v - from[i])),
    uv,
  };
}

function bone(name, cubes) {
  return { name, pivot: [0, 0, 0], cubes };
}

function geo(id, bones) {
  return {
    format_version: "1.21.0",
    "minecraft:geometry": [
      {
        description: {
          identifier: `geometry.furn_${id}`,
          texture_width: 16,
          texture_height: 16,
          visible_bounds_width: 2,
          visible_bounds_height: 2.5,
          visible_bounds_offset: [0, 0.75, 0],
        },
        bones,
      },
    ],
  };
}

const legs = (x, z, h, mat, w = 1) => [
  box([-x - w, 0, -z - w], [-x, h, -z], mat),
  box([x, 0, -z - w], [x + w, h, -z], mat),
  box([-x - w, 0, z], [-x, h, z + w], mat),
  box([x, 0, z], [x + w, h, z + w], mat),
];

const models = {
  // Flat-screen TV on a small stand. Materials: * frame, stand, screen.
  flat_tv: geo("flat_tv", [
    bone("stand", [
      box([-4, 0, -2], [4, 1, 2], "stand"),
      box([-1, 1, 0], [1, 4, 1], "stand"),
    ]),
    bone("panel", [box([-8, 4, -0.5], [8, 14, 1], "*")]),
    bone("screen", [box([-7, 5, -0.6], [7, 13, -0.5], "*", { north: { mat: "screen", win: "tv" } })]),
  ]),

  // Wall TV: hangs at the back (+z) of the block space, which ends up against
  // the wall the player clicked. Materials: * frame, screen.
  wall_tv: geo("wall_tv", [
    bone("panel", [box([-8, 3, 6.5], [8, 13, 8], "*")]),
    bone("screen", [box([-7, 4, 6.4], [7, 12, 6.5], "*", { north: { mat: "screen", win: "tv" } })]),
  ]),

  // Small ceiling TV: the 1x1 wall TV hanging from the block above on a pole
  // (place it under a ceiling). Bigger TVs are multi-block, see BIG_TVS below.
  // Materials: * frame, stand (metal), screen.
  small_ceiling_tv: geo("small_ceiling_tv", [
    bone("mount", [box([-2, 15.5, -1.5], [2, 16, 1.5], "stand"), box([-0.5, 13, 0], [0.5, 15.5, 1], "stand")]),
    bone("panel", [box([-8, 3, 0], [8, 13, 1], "*")]),
    bone("screen", [box([-7, 4, -0.1], [7, 12, 0], "*", { north: { mat: "screen", win: "tv" } })]),
  ]),

  // One couch section. Rows of couches join into one long sofa: the script
  // hides the arm (and shows the cushion end) on a side that has a neighbour.
  // Materials: * fabric, cushion, legs.
  couch: geo("couch", [
    bone("legs", legs(6, 5, 1, "legs")),
    bone("base", [box([-8, 1, -6], [8, 5, 8], "*")]),
    bone("back", [box([-8, 5, 5], [8, 13, 8], "*")]),
    bone("seat", [box([-6, 5, -7], [6, 7, 5], "cushion"), box([-5, 7, 4], [5, 12, 5], "cushion")]),
    bone("arm_left", [box([6, 5, -6], [8, 10, 5], "*")]),
    bone("seat_left", [box([6, 5, -7], [8, 7, 5], "cushion")]),
    bone("arm_right", [box([-8, 5, -6], [-6, 10, 5], "*")]),
    bone("seat_right", [box([-8, 5, -7], [-6, 7, 5], "cushion")]),
    // Corner pieces (L and U sofas): a second backrest along one side, the
    // base filled out to the front, and a back pillow along the new backrest.
    bone("corner_left", [
      box([5, 5, -8], [8, 13, 5], "*"),
      box([-8, 1, -8], [8, 5, -6], "*"),
      box([-6, 5, -8], [5, 7, -7], "cushion"),
      box([4, 7, -7], [5, 12, 4], "cushion"),
    ]),
    bone("corner_right", [
      box([-8, 5, -8], [-5, 13, 5], "*"),
      box([-8, 1, -8], [8, 5, -6], "*"),
      box([-5, 5, -8], [6, 7, -7], "cushion"),
      box([-5, 7, -7], [-4, 12, 4], "cushion"),
    ]),
  ]),

  // Arm chair: chunky arms, tall back. Materials: * fabric, cushion, legs.
  armchair: geo("armchair", [
    bone("legs", legs(6, 5, 1, "legs")),
    bone("base", [box([-8, 1, -6], [8, 5, 8], "*")]),
    bone("back", [box([-8, 5, 5], [8, 15, 8], "*")]),
    bone("arms", [box([5, 5, -6], [8, 11, 5], "*"), box([-8, 5, -6], [-5, 11, 5], "*")]),
    bone("seat", [box([-5, 5, -7], [5, 7.5, 5], "cushion"), box([-4, 7.5, 4], [4, 13, 5], "cushion")]),
  ]),

  // Dining table: thick top, four legs. Material: * wood.
  dining_table: geo("dining_table", [
    bone("top", [box([-8, 14, -8], [8, 16, 8], "*")]),
    bone("apron", [box([-7, 12, -7], [7, 14, 7], "*")]),
    bone("legs", legs(5, 5, 12, "*", 2)),
  ]),

  // Dining chair: wooden, with a cushion. Materials: * wood, cushion.
  dining_chair: geo("dining_chair", [
    bone("legs", legs(5, 5, 7, "*", 1)),
    bone("seat", [box([-6, 7, -6], [6, 9, 6], "*")]),
    bone("cushion", [box([-5, 9, -5], [5, 10, 4], "cushion")]),
    bone("back", [
      box([-6, 9, 4.5], [-4.5, 16, 6], "*"),
      box([4.5, 9, 4.5], [6, 16, 6], "*"),
      box([-4.5, 12, 4.75], [4.5, 15.5, 5.75], "*"),
    ]),
  ]),

  // Gaming PC: monitor, tower with RGB glass, keyboard and mouse on one block.
  // Materials: * plastic, screen, glow, keys.
  gaming_pc: geo("gaming_pc", [
    bone("monitor", [
      box([-5, 0, 2], [1, 0.5, 6], "*"),
      box([-2.5, 0.5, 4], [-1.5, 3, 5], "*"),
      box([-7, 3, 3], [3, 10, 4], "*"),
      box([-6, 4, 2.9], [2, 9, 3], "*", { north: { mat: "screen", win: "pc" } }),
    ]),
    bone("tower", [
      box([4, 0, -3], [8, 11, 7], "*"),
      box([5, 1, -3.1], [7, 10, -3], "*", { north: { mat: "glow", win: "full" } }),
      box([3.9, 1, -2], [4, 10, 6], "*", { east: { mat: "glow", win: "full" }, west: { mat: "glow", win: "full" } }),
    ]),
    bone("desk_stuff", [
      box([-7, 0, -5], [1, 0.75, -2], "*", { up: { mat: "keys", win: "full" } }),
      box([2, 0, -4.5], [3, 0.5, -2.5], "*"),
    ]),
  ]),

  // Game console with a controller. Materials: * plastic, led, pad.
  game_console: geo("game_console", [
    bone("console", [
      box([-6, 0, -2], [3, 2, 5], "*"),
      box([-5, 0.75, -2.1], [2, 1.25, -2], "*", { north: { mat: "led", win: "full" } }),
      box([-5, 2, -1], [2, 2.25, 4], "led"),
    ]),
    bone("controller", [
      box([4, 0, -6], [7.5, 1, -3], "*", { up: { mat: "pad", win: "full" } }),
      box([4, 0, -3], [5, 0.75, -2], "*"),
      box([6.5, 0, -3], [7.5, 0.75, -2], "*"),
    ]),
  ]),

  // iPhone standing in a little dock. Materials: * body, dock, screen.
  iphone: geo("iphone", [
    bone("dock", [box([-3, 0, -1], [3, 1, 2], "dock")]),
    bone("phone", [
      box([-2.5, 1, 0], [2.5, 9, 1], "*"),
      box([-2, 1.5, -0.1], [2, 8.5, 0], "*", { north: { mat: "screen", win: "phone" } }),
    ]),
  ]),

  // iPad on a stand. Materials: * bezel, back, screen.
  ipad: geo("ipad", [
    bone("stand", [box([-3, 0, -0.5], [3, 1, 3], "back"), box([-1, 1, 2], [1, 4, 3], "back")]),
    bone("tablet", [
      box([-5, 1, 1], [5, 9, 1.6], "*"),
      box([-5, 1, 1.6], [5, 9, 2], "back"),
      box([-4, 2, 0.9], [4, 8, 1], "*", { north: { mat: "screen", win: "tablet" } }),
    ]),
  ]),

  // ===== Bathroom =====

  // Toilet: bowl with a seat ring around the water, tank at the back.
  // Materials: * porcelain, seat, water, metal (flush handle).
  toilet: geo("toilet", [
    bone("base", [box([-3, 0, -4], [3, 6, 4], "*")]),
    bone("bowl", [box([-5, 6, -7], [5, 10, 4], "*")]),
    bone("water", [box([-3.5, 10, -5.5], [3.5, 10.05, 2.5], "water")]),
    bone("seat", [
      box([-5, 10, -7], [5, 11, -5.5], "seat"),
      box([-5, 10, 2.5], [5, 11, 4], "seat"),
      box([3.5, 10, -5.5], [5, 11, 2.5], "seat"),
      box([-5, 10, -5.5], [-3.5, 11, 2.5], "seat"),
    ]),
    bone("tank", [box([-6, 7, 4.5], [6, 15, 8], "*"), box([-6.5, 15, 4], [6.5, 16, 8], "*")]),
    bone("handle", [box([3, 13, 3.9], [5, 13.6, 4.5], "metal")]),
  ]),

  // Pedestal sink with a tap. Bones water/stream show when the tap is on.
  // Materials: * porcelain, metal, water.
  sink: geo("sink", [
    bone("pedestal", [box([-2, 0, -1], [2, 10, 3], "*")]),
    bone("basin", [
      box([-7, 10, -6], [7, 11, 6], "*"),
      box([-7, 11, -6], [7, 14, -5], "*"),
      box([-7, 11, 5], [7, 15, 7], "*"),
      box([5, 11, -5], [7, 14, 5], "*"),
      box([-7, 11, -5], [-5, 14, 5], "*"),
    ]),
    bone("tap", [
      box([-0.5, 15, 4], [0.5, 16, 6], "metal"),
      box([-0.5, 15, 1.5], [0.5, 16, 4], "metal"),
      box([2.5, 15, 5], [3.5, 16, 6], "metal"),
      box([-3.5, 15, 5], [-2.5, 16, 6], "metal"),
    ]),
    bone("water", [box([-5, 11, -5], [5, 12, 5], "water")]),
    bone("stream", [box([-0.4, 12, 1.8], [0.4, 15, 2.6], "water")]),
  ]),

  // One bathtub section. A row of tubs facing the same way joins into one long
  // bath (the script hides the end wall on a joined side, like couches).
  // Materials: * porcelain, metal (feet, tap), water.
  bathtub: geo("bathtub", [
    bone("feet", legs(6, 5, 2, "metal", 1.5)),
    bone("tub", [
      box([-8, 2, -7], [8, 3, 7], "*"),
      box([-8, 3, -7], [8, 10, -5], "*"),
      box([-8, 3, 5], [8, 10, 7], "*"),
    ]),
    bone("end_left", [box([6, 3, -5], [8, 10, 5], "*")]),
    bone("end_right", [box([-8, 3, -5], [-6, 10, 5], "*")]),
    bone("tap", [box([4, 10, 5], [5, 13, 6], "metal"), box([4, 12, 2], [5, 13, 5], "metal")]),
    bone("water", [box([-6, 3, -5], [6, 8, 5], "water")]),
    bone("water_left", [box([6, 3, -5], [8, 8, 5], "water")]),
    bone("water_right", [box([-8, 3, -5], [-6, 8, 5], "water")]),
  ]),

  // Shower head on the wall at the back (+z) of the block, with a tap lower
  // down. Put it one block above the floor. Materials: * chrome, nozzles.
  shower_head: geo("shower_head", [
    bone("plate", [box([-2, 10, 7], [2, 14, 8], "*")]),
    bone("arm", [box([-0.5, 13, 2], [0.5, 14, 7], "*")]),
    bone("head", [box([-2.5, 12, -1], [2.5, 13, 3], "*", { down: { mat: "nozzles", win: "full" } })]),
    bone("knob", [box([-1.5, 4, 7], [1.5, 7, 8], "*"), box([-0.5, 5, 6], [0.5, 6, 7], "*")]),
  ]),

  // Shower tray: a low floor slab with a drain. Materials: * porcelain, drain.
  shower_tray: geo("shower_tray", [
    bone("tray", [box([-8, 0, -8], [8, 1.5, 8], "*")]),
    bone("drain", [box([-1.5, 1.5, -1.5], [1.5, 1.6, 1.5], "drain")]),
  ]),

  // Shower glass: a see-through wall panel in a chrome frame, in the middle
  // of the block like a glass pane. Materials: * chrome frame, glass.
  shower_glass: geo("shower_glass", [
    bone("frame", [
      box([-8, 0, -0.5], [8, 1, 0.5], "*"),
      box([-8, 15, -0.5], [8, 16, 0.5], "*"),
      box([-8, 1, -0.5], [-7, 15, 0.5], "*"),
      box([7, 1, -0.5], [8, 15, 0.5], "*"),
    ]),
    bone("glass", [box([-7, 1, -0.25], [7, 15, 0.25], "glass")]),
  ]),

  // Vanity cabinet with a stone top. Doors hide when open, showing towels,
  // toilet paper and bottles. Materials: * painted wood, top, inside, metal,
  // towel, paper, bottle.
  vanity_cabinet: geo("vanity_cabinet", [
    bone("body", [
      box([-8, 0, 7], [8, 14, 8], "*"),
      box([-8, 0, -7], [-7, 14, 7], "*"),
      box([7, 0, -7], [8, 14, 7], "*"),
      box([-7, 0, -7], [7, 1, 7], "inside"),
      box([-7, 6.5, -6], [7, 7.5, 7], "inside"),
    ]),
    bone("top", [box([-8, 14, -8], [8, 16, 8], "top")]),
    bone("stuff", [
      box([-6, 1, -3], [-1, 5, 5], "towel"),
      box([1, 1, -3], [4, 4, 0], "paper"),
      box([1, 1, 1], [4, 4, 4], "paper"),
      box([-5, 7.5, -2], [-3, 11, 0], "bottle"),
      box([2, 7.5, -2], [5, 10, 1], "towel"),
    ]),
    bone("doors", [
      box([0, 1, -7], [7, 14, -6], "*"),
      box([-7, 1, -7], [0, 14, -6], "*"),
      box([0.5, 9, -7.5], [1, 12, -7], "metal"),
      box([-1, 9, -7.5], [-0.5, 12, -7], "metal"),
    ]),
  ]),

  // Wall (overhead) cabinet: hangs against the wall at the back (+z) of the
  // block, half a block deep, matching the vanity cabinet's finishes. Doors
  // hide when open, showing two shelves of towels, bottles and paper.
  // Materials: * finish, inside, metal, towel, paper, bottle, cup.
  wall_cabinet: geo("wall_cabinet", [
    bone("body", [
      box([-8, 2, 7], [8, 16, 8], "inside"),
      box([-8, 2, 0], [-7, 16, 7], "*"),
      box([7, 2, 0], [8, 16, 7], "*"),
      box([-7, 15, 0], [7, 16, 7], "*"),
      box([-7, 2, 0], [7, 3, 7], "*"),
      box([-7, 8.5, 0.5], [7, 9.5, 7], "inside"),
    ]),
    bone("stuff", [
      box([-6, 3, 2], [-1, 6, 6], "towel"),
      box([1, 3, 3], [3, 7, 5], "bottle"),
      box([4, 3, 3], [6, 6, 5], "cup"),
      box([-6, 9.5, 2], [-3, 12.5, 5], "paper"),
      box([-2, 9.5, 3], [0, 12, 5], "bottle"),
      box([2, 9.5, 2], [6, 11, 6], "towel"),
    ]),
    bone("doors", [
      box([0, 2, -1], [8, 16, 0], "*"),
      box([-8, 2, -1], [0, 16, 0], "*"),
      box([0.5, 3, -1.5], [1, 6, -1], "metal"),
      box([-1, 3, -1.5], [-0.5, 6, -1], "metal"),
    ]),
  ]),

  // Mirror cabinet on the wall at the back (+z) of the block. The mirror door
  // hides when open, showing a cup with toothbrushes and bottles.
  // Materials: * painted wood, mirror, inside, cup, brush, bottle.
  mirror_cabinet: geo("mirror_cabinet", [
    bone("body", [
      box([-6, 2, 7.5], [6, 14, 8], "inside"),
      box([-6, 2, 4], [-5, 14, 7.5], "*"),
      box([5, 2, 4], [6, 14, 7.5], "*"),
      box([-6, 13, 4], [6, 14, 7.5], "*"),
      box([-6, 2, 4], [6, 3, 7.5], "*"),
      box([-5, 7.5, 4.5], [5, 8, 7.5], "inside"),
    ]),
    bone("stuff", [
      box([-4, 3, 5], [-2, 5.5, 7], "cup"),
      box([-3.6, 5.5, 5.6], [-3.2, 7, 6], "brush"),
      box([-2.8, 5.5, 6], [-2.4, 7, 6.4], "bottle"),
      box([1, 3, 5], [3, 6, 7], "bottle"),
      box([2.5, 8, 5], [4, 11, 6.5], "cup"),
      box([-4, 8, 5.5], [-1, 9.5, 7], "brush"),
    ]),
    bone("door", [box([-6, 2, 3.5], [6, 14, 4], "*", { north: { mat: "mirror", win: "full" } })]),
  ]),

  // Bathroom window: frosted glass in a white frame, in the middle of the
  // block like a pane. Open = the lower pane slides up behind the upper one.
  // Materials: * frame, glass.
  bathroom_window: geo("bathroom_window", [
    bone("frame", [
      box([-8, 0, -1], [8, 1.5, 1], "*"),
      box([-8, 14.5, -1], [8, 16, 1], "*"),
      box([-8, 1.5, -1], [-6.5, 14.5, 1], "*"),
      box([6.5, 1.5, -1], [8, 14.5, 1], "*"),
      box([-6.5, 7.5, -0.75], [6.5, 8.5, 0.75], "*"),
    ]),
    bone("upper", [box([-6.5, 8.5, -0.25], [6.5, 14.5, 0.25], "glass")]),
    bone("lower", [box([-6.5, 1.5, -0.25], [6.5, 7.5, 0.25], "glass")]),
    bone("lower_open", [box([-6.5, 8.5, 0.3], [6.5, 14.5, 0.7], "glass")]),
  ]),
};

// ===== Variant styles (2026-12-21) =====
// Lights: * metal finish, bulb (glows; swapped off by the furn:off state).
// Ceiling lights hang from the block above; the sconce sits on the wall at
// the back (+z) of the block.
Object.assign(models, {
  pendant_light: geo("pendant_light", [
    bone("cord", [box([-0.5, 10, -0.5], [0.5, 16, 0.5], "*")]),
    bone("shade", [box([-2, 8, -2], [2, 10, 2], "*"), box([-4, 6, -4], [4, 8, 4], "*")]),
    bone("bulb", [box([-3.5, 5.9, -3.5], [3.5, 6, 3.5], "bulb"), box([-1, 5, -1], [1, 5.9, 1], "bulb")]),
  ]),
  ceiling_light: geo("ceiling_light", [
    bone("rim", [box([-5, 15, -5], [5, 16, 5], "*")]),
    bone("bulb", [box([-4, 13.5, -4], [4, 15, 4], "bulb")]),
  ]),
  chandelier: geo("chandelier", [
    bone("stem", [box([-0.5, 8, -0.5], [0.5, 16, 0.5], "*"), box([-1.5, 6, -1.5], [1.5, 8, 1.5], "*")]),
    bone("arms", [box([-6, 6.5, -0.5], [6, 7.5, 0.5], "*"), box([-0.5, 6.5, -6], [0.5, 7.5, 6], "*")]),
    bone("cups", [[-5.5, 0], [5.5, 0], [0, -5.5], [0, 5.5]].map(([x, z]) => box([x - 1, 7.5, z - 1], [x + 1, 8, z + 1], "*"))),
    bone("bulb", [[-5.5, 0], [5.5, 0], [0, -5.5], [0, 5.5]].map(([x, z]) => box([x - 0.5, 8, z - 0.5], [x + 0.5, 10, z + 0.5], "bulb"))),
  ]),
  wall_sconce: geo("wall_sconce", [
    bone("plate", [box([-1.5, 5, 7], [1.5, 10, 8], "*")]),
    bone("arm", [box([-0.5, 7, 4], [0.5, 8, 7], "*")]),
    bone("cup", [box([-2.5, 8, 1.5], [2.5, 9, 6.5], "*")]),
    bone("bulb", [box([-2, 9, 2], [2, 13, 6], "bulb")]),
  ]),

  // Fridge: 1 wide x 2 high (multi-block like the big TVs, furn:cell 0 =
  // bottom). Doors hide when open (furn:open), the swung door shows at the
  // hinge (viewer's left = -x) and the shelves inside show.
  // Materials: * body, metal (handle), inside, food, bottle.
  fridge_bottom: geo("fridge_bottom", [
    bone("body", [
      box([-7, 0, 6], [7, 16, 8], "*"),
      box([-7, 0, -6], [-6, 16, 6], "*"),
      box([6, 0, -6], [7, 16, 6], "*"),
      box([-6, 0, -6], [6, 1, 6], "*"),
    ]),
    bone("inside", [
      box([-6, 1, 5], [6, 16, 6], "inside"),
      box([-6, 6, -5], [6, 6.5, 5], "inside"),
      box([-6, 11, -5], [6, 11.5, 5], "inside"),
      box([-5, 1, -3], [-1, 4, 1], "food"),
      box([1, 1, -2], [3, 5, 0], "bottle"),
      box([-4, 6.5, -2], [0, 9, 2], "food"),
      box([2, 6.5, -3], [5, 8.5, 0], "food"),
      box([-5, 11.5, -1], [-3, 15, 1], "bottle"),
      box([0, 11.5, -3], [4, 13, 1], "food"),
    ]),
    bone("door", [box([-7, 0, -7], [7, 16, -6], "*"), box([4.5, 6, -8], [5.5, 15, -7], "metal")]),
    bone("door_open", [box([-8, 0, -20], [-7, 16, -6], "*"), box([-7, 6, -18], [-6, 15, -17], "metal")]),
  ]),
  fridge_top: geo("fridge_top", [
    bone("body", [
      box([-7, 0, 6], [7, 14, 8], "*"),
      box([-7, 0, -6], [-6, 14, 6], "*"),
      box([6, 0, -6], [7, 14, 6], "*"),
      box([-7, 13, -6], [7, 14, 6], "*"),
      box([-6, 0, -6], [6, 1, 6], "*"),
    ]),
    bone("inside", [
      box([-6, 1, 5], [6, 13, 6], "inside"),
      box([-6, 7, -5], [6, 7.5, 5], "inside"),
      box([-5, 1, -3], [-1, 3, 1], "food"),
      box([1, 1, -2], [5, 4, 2], "food"),
      box([-3, 7.5, -2], [1, 10, 2], "food"),
    ]),
    bone("door", [box([-7, 0.5, -7], [7, 14, -6], "*"), box([4.5, 1.5, -8], [5.5, 7, -7], "metal")]),
    bone("door_open", [box([-8, 0.5, -20], [-7, 14, -6], "*"), box([-7, 1.5, -18], [-6, 7, -17], "metal")]),
  ]),

  // Rain shower: a square head on a pipe from the ceiling. Materials: * metal, nozzles.
  rain_shower: geo("rain_shower", [
    bone("pipe", [box([-0.5, 13, -0.5], [0.5, 16, 0.5], "*")]),
    bone("head", [box([-4, 12, -4], [4, 13, 4], "*", { down: { mat: "nozzles", win: "full" } })]),
  ]),
  // Handheld shower: slide bar on the wall at the back, the head in its holder.
  handheld_shower: geo("handheld_shower", [
    bone("bar", [box([-0.5, 4, 7], [0.5, 15, 8], "*"), box([-1, 11, 6], [1, 12, 7], "*")]),
    bone("head", [
      box([-1.5, 11, 3], [1.5, 12, 6], "*", { down: { mat: "nozzles", win: "full" } }),
      box([-0.5, 12, 5], [0.5, 15, 6], "*"),
    ]),
    bone("knob", [box([-1.5, 4, 7], [1.5, 7, 8], "*"), box([-0.5, 5, 6], [0.5, 6, 7], "*")]),
  ]),

  // Wall sink: the pedestal sink's basin and tap, hung on the wall with a pipe.
  // Materials: * porcelain, metal, water. Bones water/stream like the sink.
  wall_sink: geo("wall_sink", [
    bone("pipe", [box([-1, 4, 3], [1, 10, 5], "metal"), box([-1, 4, 5], [1, 5, 8], "metal")]),
    bone("basin", [
      box([-7, 10, -6], [7, 11, 6], "*"),
      box([-7, 11, -6], [7, 14, -5], "*"),
      box([-7, 9, 5], [7, 15, 8], "*"),
      box([5, 11, -5], [7, 14, 5], "*"),
      box([-7, 11, -5], [-5, 14, 5], "*"),
    ]),
    bone("tap", [
      box([-0.5, 15, 4], [0.5, 16, 6], "metal"),
      box([-0.5, 15, 1.5], [0.5, 16, 4], "metal"),
      box([2.5, 15, 5], [3.5, 16, 6], "metal"),
      box([-3.5, 15, 5], [-2.5, 16, 6], "metal"),
    ]),
    bone("water", [box([-5, 11, -5], [5, 12, 5], "water")]),
    bone("stream", [box([-0.4, 12, 1.8], [0.4, 15, 2.6], "water")]),
  ]),
  // Vessel sink: a bowl on a counter cabinet with a tall tap.
  // Materials: * cabinet finish, top (marble), bowl (porcelain), metal, water.
  vessel_sink: geo("vessel_sink", [
    bone("cabinet", [
      box([-8, 0, -7], [8, 11, 8], "*"),
      box([-1.5, 5, -7.5], [-0.5, 8, -7], "metal"),
      box([0.5, 5, -7.5], [1.5, 8, -7], "metal"),
    ]),
    bone("top", [box([-8, 11, -8], [8, 12, 8], "top")]),
    bone("bowl", [
      box([-5, 12, -5], [5, 13, 4], "bowl"),
      box([-5, 13, -5], [5, 16, -4], "bowl"),
      box([-5, 13, 3], [5, 16, 4], "bowl"),
      box([-5, 13, -4], [-4, 16, 3], "bowl"),
      box([4, 13, -4], [5, 16, 3], "bowl"),
    ]),
    bone("tap", [box([-0.5, 12, 5.5], [0.5, 19, 6.5], "metal"), box([-0.5, 18, 1], [0.5, 19, 5.5], "metal")]),
    bone("water", [box([-4, 13, -4], [4, 14, 3], "water")]),
    bone("stream", [box([-0.4, 14, 1.2], [0.4, 18, 2], "water")]),
  ]),

  // Modern toilet: wall-hung bowl, hidden tank, flush plate on the wall.
  // Materials: * porcelain, seat, water, metal.
  modern_toilet: geo("modern_toilet", [
    bone("bowl", [box([-4.5, 4, -6], [4.5, 10, 8], "*")]),
    bone("water", [box([-3, 10, -4.5], [3, 10.05, 5], "water")]),
    bone("seat", [
      box([-4.5, 10, -6], [4.5, 10.75, -4.5], "seat"),
      box([-4.5, 10, 5], [4.5, 10.75, 6.5], "seat"),
      box([3, 10, -4.5], [4.5, 10.75, 5], "seat"),
      box([-4.5, 10, -4.5], [-3, 10.75, 5], "seat"),
      box([-4.5, 10.75, 6.5], [4.5, 16, 7.5], "seat"),
    ]),
    bone("handle", [box([-2, 12, 7.5], [2, 15, 8], "metal")]),
  ]),

  // Clawfoot bathtub: raised on claw feet, rolled rim, tap on the rim. Same
  // bones as the bathtub so rows join the same way.
  clawfoot_bathtub: geo("clawfoot_bathtub", [
    bone("feet", [...legs(6, 5, 3, "metal", 1.5), ...legs(6.5, 5.5, 1, "metal", 2)]),
    bone("tub", [
      box([-8, 3, -6], [8, 4, 6], "*"),
      box([-8, 4, -7], [8, 11, -5], "*"),
      box([-8, 4, 5], [8, 11, 7], "*"),
      box([-8, 11, -7.5], [8, 12, -5], "*"),
      box([-8, 11, 5], [8, 12, 7.5], "*"),
    ]),
    bone("end_left", [box([6, 4, -5], [8, 12, 5], "*")]),
    bone("end_right", [box([-8, 4, -5], [-6, 12, 5], "*")]),
    bone("tap", [box([4, 12, 5], [5, 15, 6], "metal"), box([4, 14, 2], [5, 15, 5], "metal")]),
    bone("water", [box([-6, 4, -5], [6, 10, 5], "water")]),
    bone("water_left", [box([6, 4, -5], [8, 10, 5], "water")]),
    bone("water_right", [box([-8, 4, -5], [-6, 10, 5], "water")]),
  ]),
});

// ===== Kitchen (2026-12-21): stove, cooktop, dishwasher, microwave, garbage cans =====
// Doors / lids: bone "door" (or "lid") shows when furn:open is 0, "door_open"
// ("lid_open") when 1. The cooking surface's up face uses material "burner",
// which the block swaps for the glowing texture when furn:on is 1.
const knobs = (y, z) => [-5.5, -3, 3, 5.5].map((x) => box([x - 0.5, y, z - 0.6], [x + 0.5, y + 1, z], "metal"));
Object.assign(models, {
  // Freestanding stove: oven below, 4 burners on top, knobs on the front.
  // Materials: * body, metal, inside, food, window, display, burner.
  stove: geo("stove", [
    bone("body", [
      box([-8, 1.5, -8], [-7, 15, 8], "*"),
      box([7, 1.5, -8], [8, 15, 8], "*"),
      box([-7, 1.5, 7], [7, 15, 8], "*"),
      box([-7, 0, -7], [7, 1.5, 7], "metal"),
      box([-8, 0, -6], [-7, 1.5, 8], "*"),
      box([7, 0, -6], [8, 1.5, 8], "*"),
      box([-7, 12, -8], [7, 15, 7], "*"),
      box([-1, 13, -8.1], [1, 14, -8], "display"),
      ...knobs(13, -8),
    ]),
    bone("oven", [
      box([-7, 1.5, -7], [7, 2.5, 7], "inside"),
      box([-7, 2.5, 6], [7, 12, 7], "inside"),
      box([-7, 6, -6], [7, 6.3, 6], "metal"),
      box([-3, 6.3, -2], [3, 8, 2], "food"),
    ]),
    bone("top", [box([-8, 15, -8], [8, 16, 6], "*", { up: { mat: "burner", win: "full" } }), box([-8, 15, 6], [8, 18, 8], "*")]),
    bone("door", [
      box([-7, 2.5, -8], [7, 12, -7], "*"),
      box([-5, 4.5, -8.1], [5, 9.5, -8], "window"),
      box([-6, 10.25, -9], [6, 11, -8], "metal"),
    ]),
    bone("door_open", [
      box([-7, 1.5, -17.5], [7, 2.5, -8], "*"),
      box([-5, 2.5, -15.5], [5, 2.6, -10.5], "window"),
      box([-6, 2.5, -17.5], [6, 3.25, -16.5], "metal"),
    ]),
  ]),

  // Cooktop: a base cabinet (cabinet finishes) with a stone counter and a
  // glass cooktop. Doors open to show pots and pans.
  // Materials: * finish, top, glass, burner, inside, metal, pan.
  cooktop: geo("cooktop", [
    bone("body", [
      box([-8, 0, 7], [8, 14, 8], "*"),
      box([-8, 0, -7], [-7, 14, 7], "*"),
      box([7, 0, -7], [8, 14, 7], "*"),
      box([-7, 0, -7], [7, 1, 7], "inside"),
      box([-7, 6.5, -6], [7, 7.5, 7], "inside"),
      box([-7, 11, -7], [7, 14, -6], "*"),
      ...knobs(12, -7),
    ]),
    bone("top", [box([-8, 14, -8], [8, 16, 8], "top"), box([-6.5, 16, -6.5], [6.5, 16.25, 5.5], "glass", { up: { mat: "burner", win: "full" } })]),
    bone("stuff", [
      box([-6, 1, -3], [-1, 5, 2], "metal"),
      box([1, 1, -3], [6, 2, 2], "pan"),
      box([1, 2, -3], [6, 3, 2], "pan"),
      box([-5, 7.5, -2], [0, 10, 3], "metal"),
      box([2, 7.5, -2], [5, 9, 1], "pan"),
    ]),
    bone("door", [
      box([0, 1, -7], [7, 11, -6], "*"),
      box([-7, 1, -7], [0, 11, -6], "*"),
      box([0.5, 7, -7.5], [1, 10, -7], "metal"),
      box([-1, 7, -7.5], [-0.5, 10, -7], "metal"),
    ]),
  ]),

  // Dishwasher: fits under the counter (stone top like the cabinets). The
  // door folds down to show plates and cups in the racks.
  // Materials: * body, top, inside, metal, plate, cup, display.
  dishwasher: geo("dishwasher", [
    bone("body", [
      box([-8, 0, 7], [8, 14, 8], "*"),
      box([-8, 0, -8], [-7, 14, 7], "*"),
      box([7, 0, -8], [8, 14, 7], "*"),
      box([-7, 0, -7.5], [7, 1, 7], "metal"),
      box([-7, 1, -7], [7, 1.5, 7], "inside"),
      box([-7, 1.5, 6], [7, 14, 7], "inside"),
    ]),
    bone("top", [box([-8, 14, -8], [8, 16, 8], "top")]),
    bone("racks", [
      box([-6.5, 2.5, -6], [6.5, 3, 6], "metal"),
      ...[-5, -3, -1, 1, 3, 5].map((x) => box([x - 0.25, 3, -3.5], [x + 0.25, 8, 3.5], "plate")),
      box([-6.5, 9, -6], [6.5, 9.5, 6], "metal"),
      ...[[-4.5, -2], [-1, 1], [2.5, -2.5], [4.5, 2]].map(([x, z]) => box([x - 1, 9.5, z - 1], [x + 1, 12, z + 1], "cup")),
    ]),
    bone("door", [
      box([-7, 1, -8], [7, 14, -7], "*"),
      box([-7, 13, -8.1], [7, 14, -8], "metal"),
      box([4, 13.25, -8.15], [5.5, 13.75, -8.1], "display"),
      box([-5, 11.25, -9], [5, 12, -8], "metal"),
    ]),
    bone("door_open", [
      box([-7, 0.5, -21], [7, 1.5, -8], "*"),
      box([-6.5, 1.5, -20.5], [6.5, 1.6, -8.5], "inside"),
      box([-5, 0.5, -20.5], [5, 1.5, -19.5], "metal"),
    ]),
  ]),

  // Microwave: sits on a counter. The door hinges on the viewer's left.
  // Materials: * body, inside, plate, food, window, panel, metal, display.
  microwave: geo("microwave", [
    bone("body", [
      box([-6, 0, 4], [6, 7, 5], "*"),
      box([-6, 0, -4], [-5, 7, 4], "*"),
      box([2, 0, -4], [6, 7, 4], "*"),
      box([-5, 6, -4], [2, 7, 4], "*"),
      box([-5, 0, -4], [2, 1, 4], "inside"),
      box([-5, 1, 3.5], [2, 6, 4], "inside"),
      box([-4, 1, -3], [1, 1.25, 2], "plate"),
      box([-2.5, 1.25, -1.5], [-0.5, 2.75, 0.5], "food"),
      box([2, 0, -4.5], [6, 7, -4], "panel"),
      box([3, 1.5, -4.75], [5, 4, -4.5], "metal"),
      box([2.75, 5, -4.6], [5.25, 6, -4.5], "display"),
    ]),
    bone("door", [
      box([-6, 0, -4.5], [2, 7, -4], "*"),
      box([-5, 1.5, -4.6], [0.5, 5.5, -4.5], "window"),
      box([1, 1.5, -5.25], [1.5, 5.5, -4.5], "metal"),
    ]),
    bone("door_open", [box([-6.5, 0, -12.5], [-6, 7, -4.5], "*"), box([-7.25, 1.5, -12], [-6.5, 5.5, -11.5], "metal")]),
  ]),

  // Kitchen garbage can with a foot pedal; the lid stands up at the back
  // when open. Materials: * body, metal, bag.
  garbage_can: geo("garbage_can", [
    bone("body", [
      box([-4, 0, -4], [4, 11, -3.5], "*"),
      box([-4, 0, 3.5], [4, 11, 4], "*"),
      box([-4, 0, -3.5], [-3.5, 11, 3.5], "*"),
      box([3.5, 0, -3.5], [4, 11, 3.5], "*"),
      box([-3.5, 0, -3.5], [3.5, 10, 3.5], "bag"),
      box([-2, 0, -5.5], [2, 1, -4], "metal"),
    ]),
    bone("lid", [box([-4.25, 11, -4.25], [4.25, 12, 4.25], "*"), box([-1, 12, -4.25], [1, 12.5, -3], "metal")]),
    bone("lid_open", [box([-4.25, 11, 4.25], [4.25, 19.5, 5.25], "*")]),
  ]),

  // Outdoor garbage can on two wheels, lid hinged at the back by the handle.
  // Materials: * body, wheel, bag.
  outdoor_garbage_can: geo("outdoor_garbage_can", [
    bone("body", [
      box([-6, 1, -5.5], [6, 2, 6], "*"),
      box([-6, 2, -5.5], [6, 14, -4.75], "*"),
      box([-6, 2, 5.25], [6, 14, 6], "*"),
      box([-6, 2, -4.75], [-5.25, 14, 5.25], "*"),
      box([5.25, 2, -4.75], [6, 14, 5.25], "*"),
      box([-6.5, 13, -6], [6.5, 14, -5.5], "*"),
      box([-5.25, 2, -4.75], [5.25, 13, 5.25], "bag"),
      box([-5, 13, 6], [5, 14, 7.5], "*"),
    ]),
    bone("wheels", [box([-7.5, 0, 4], [-6, 3, 7], "wheel"), box([6, 0, 4], [7.5, 3, 7], "wheel"), box([-6, 1, 5], [6, 2, 6], "wheel")]),
    bone("lid", [box([-6.5, 14, -6], [6.5, 15, 6.5], "*")]),
    bone("lid_open", [box([-6.5, 14, 6.5], [6.5, 26.5, 7.5], "*")]),
  ]),
});

// ===== Multi-block TVs =====
// A W x H TV is W x H blocks of the same type; state furn:cell says which
// slice a block is. The whole TV is described in "TV space" (x 0..16W to the
// viewer's right, y 0..16H up, z block-local) and clipped into one model per
// cell: geometry.furn_<id>_c<col>_r<row>. The screen picture is one texture
// (tv_show_<size>, see make-textures.mjs) whose pixels match block pixels 1:1;
// each slice's screen face shows its own part of it.
// Anchor cell (furn:cell 0, where the player clicked): bottom row (stand, wall)
// or top row (ceiling), column floor((W-1)/2). Must match BIG_TV_* in main.ts.
export const BIG_TV_SIZES = {
  medium: { w: 2, h: 1, tex: [32, 16] },
  large: { w: 3, h: 2, tex: [64, 32] },
  xl: { w: 4, h: 3, tex: [64, 64] },
};
export const BIG_TV_MOUNTS = ["stand", "wall", "ceiling"];
export function bigTvCells(w, h, mount) {
  const ac = Math.floor((w - 1) / 2);
  const ar = mount === "ceiling" ? h - 1 : 0;
  const cells = [[ac, ar]];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (c !== ac || r !== ar) cells.push([c, r]);
  return cells;
}
// Boxes of a whole TV in TV space: [from, to, material, isScreen]
function bigTvBoxes(w, h, mount) {
  const W = 16 * w, H = 16 * h;
  const feet = [W * 0.25, W * 0.75];
  if (mount === "wall")
    return [[[1, 1, 6.75], [W - 1, H - 1, 8], "*"], [[2, 2, 6.65], [W - 2, H - 2, 6.75], "*", true]];
  if (mount === "stand")
    return [
      [[1, 2, -0.5], [W - 1, H, 0.75], "*"],
      [[2, 3, -0.6], [W - 2, H - 1, -0.5], "*", true],
      ...feet.flatMap((f) => [[[f - 3, 0, -2.5], [f + 3, 0.5, 2.5], "stand"], [[f - 0.5, 0.5, 0], [f + 0.5, 2, 0.5], "stand"]]),
    ];
  return [
    [[1, 0, 0], [W - 1, H - 2, 1], "*"],
    [[2, 1, -0.1], [W - 2, H - 3, 0], "*", true],
    ...feet.flatMap((f) => [[[f - 2, H - 0.5, -1.5], [f + 2, H, 1.5], "stand"], [[f - 0.5, H - 2, 0], [f + 0.5, H - 0.5, 1], "stand"]]),
  ];
}
// Per cell: the clipped model plus a collision box (cell-local, inside the block).
export const bigTvCollision = {};
for (const [size, { w, h, tex }] of Object.entries(BIG_TV_SIZES)) {
  for (const mount of BIG_TV_MOUNTS) {
    const id = `${size}_${mount}_tv`;
    const boxes = bigTvBoxes(w, h, mount);
    const screen = boxes.find((b) => b[3]);
    for (const [c, r] of bigTvCells(w, h, mount)) {
      const cubes = [];
      let lo = [99, 99, 99], hi = [-99, -99, -99];
      for (const [from, to, mat, isScreen] of boxes) {
        const x0 = Math.max(from[0], 16 * c), x1 = Math.min(to[0], 16 * c + 16);
        const y0 = Math.max(from[1], 16 * r), y1 = Math.min(to[1], 16 * r + 16);
        if (x1 <= x0 || y1 <= y0) continue;
        const f = [x0 - 16 * c - 8, y0 - 16 * r, from[2]], t = [x1 - 16 * c - 8, y1 - 16 * r, to[2]];
        const cube = box(f, t, mat);
        if (isScreen) {
          const [sx0, , ] = screen[0];
          const sy1 = screen[1][1];
          cube.uv.north = { uv: [r3(x0 - sx0), r3(sy1 - y1)], uv_size: [r3(x1 - x0), r3(y1 - y0)], material_instance: "screen" };
        }
        cubes.push(cube);
        f.forEach((v, i) => (lo[i] = Math.min(lo[i], v)));
        t.forEach((v, i) => (hi[i] = Math.max(hi[i], v)));
      }
      const name = `${id}_c${c}_r${r}`;
      const model = geo(name, [bone("tv", cubes)]);
      model["minecraft:geometry"][0].description.texture_width = tex[0];
      model["minecraft:geometry"][0].description.texture_height = tex[1];
      models[name] = model;
      // Collision inside the block, at least 2 px thick so it can be clicked.
      lo = lo.map((v, i) => Math.max(i === 1 ? 0 : -8, v));
      hi = hi.map((v, i) => Math.min(i === 1 ? 16 : 8, v));
      if (hi[2] - lo[2] < 2) lo[2] = Math.max(-8, hi[2] - 2);
      bigTvCollision[name] = { origin: lo.map(r3), size: hi.map((v, i) => r3(v - lo[i])) };
    }
  }
}
function r3(n) { return Math.round(n * 1000) / 1000; }

mkdirSync(join(RP, "models", "blocks"), { recursive: true });
for (const [name, model] of Object.entries(models)) {
  writeFileSync(join(RP, "models", "blocks", `${name}.geo.json`), JSON.stringify(model, null, 2) + "\n");
}

// The seat entity is invisible: one bone, no cubes.
const seat = {
  format_version: "1.12.0",
  "minecraft:geometry": [
    {
      description: { identifier: "geometry.furn_seat", texture_width: 16, texture_height: 16 },
      bones: [{ name: "root", pivot: [0, 0, 0] }],
    },
  ],
};
mkdirSync(join(RP, "models", "entity"), { recursive: true });
writeFileSync(join(RP, "models", "entity", "seat.geo.json"), JSON.stringify(seat, null, 2) + "\n");
console.log(`Wrote ${Object.keys(models).length} block models + seat model`);
