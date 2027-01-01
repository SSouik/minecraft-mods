// Generates every block model (packs/RP/models/blocks/*.geo.json) and the
// invisible seat model (packs/RP/models/entity/seat.geo.json).
// Run from anywhere:  node Cooper-City-Core/art/make-models.mjs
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
import { rpPath } from "./route.mjs";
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

  // Phone standing in a little dock (half size since 2026-12-21). Materials: * body, dock, screen.
  phone: geo("phone", [
    bone("dock", [box([-1.5, 0, -0.5], [1.5, 0.5, 1], "dock")]),
    bone("phone", [
      box([-1.25, 0.5, 0], [1.25, 4.5, 0.5], "*"),
      box([-1, 0.75, -0.05], [1, 4.25, 0], "*", { north: { mat: "screen", win: "phone" } }),
    ]),
  ]),

  // Tablet on a stand. Materials: * bezel, back, screen.
  tablet: geo("tablet", [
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

// ===== Bar stools, small appliances, counter decor, utensils (2026-12-21) =====
// Counter pieces sit on the floor of their block (y 0), so they look right on
// top of a cabinet, counter or stove. Small appliances use furn:step
// 0 ready / 1 working / 2 done to show bones (see the block generator).
const ring = (y, r, t, mat) => [
  box([-r, y, -r], [r, y + t, -r + t], mat),
  box([-r, y, r - t], [r, y + t, r], mat),
  box([-r, y, -r + t], [-r + t, y + t, r - t], mat),
  box([r - t, y, -r + t], [r, y + t, r - t], mat),
];
Object.assign(models, {
  // Wooden bar stool. Materials: * finish.
  bar_stool: geo("bar_stool", [
    bone("legs", legs(4, 4, 11, "*", 1)),
    bone("footrest", ring(4, 4.5, 0.75, "*")),
    bone("seat", [box([-5.5, 11, -5.5], [5.5, 12.5, 5.5], "*")]),
  ]),
  // Metal bar stool on one pole, padded seat and a low back. Materials: * metal, cushion.
  metal_bar_stool: geo("metal_bar_stool", [
    bone("base", [box([-4, 0, -4], [4, 0.5, 4], "*"), box([-0.75, 0.5, -0.75], [0.75, 11, 0.75], "*"), ...ring(5, 4, 0.5, "*")]),
    bone("seat", [box([-5, 11, -5], [5, 12, 5], "*"), box([-5, 12, -5], [5, 13.5, 5], "cushion")]),
    bone("back", [box([-4.5, 13.5, 4], [-3.5, 17, 5], "*"), box([3.5, 13.5, 4], [4.5, 17, 5], "*"), box([-5, 16, 4], [5, 19, 5], "cushion")]),
  ]),

  // Coffee machine. Materials: * body, metal, display, cup, coffee.
  // Bones: stream (step 1), coffee (step 1-2).
  coffee_machine: geo("coffee_machine", [
    bone("body", [
      box([-4, 0, -3], [4, 1, 5], "*"),
      box([-3, 1, -3], [3, 1.25, 0], "metal"),
      box([-4, 1, 1], [4, 11, 5], "*"),
      box([-4, 8, -3], [4, 11, 1], "*"),
      box([-0.75, 7, -1.75], [0.75, 8, -0.25], "metal"),
      box([-2, 9, -3.1], [2, 10.25, -3], "display"),
      box([2.5, 9.25, -3.25], [3.25, 10, -3], "metal"),
    ]),
    bone("cup", [box([-1.5, 1.25, -2.5], [1.5, 4, 0.5], "cup"), box([1.5, 2, -1.5], [2.25, 3.5, -0.5], "cup")]),
    bone("coffee", [box([-1.25, 4, -2.25], [1.25, 4.05, 0.25], "coffee")]),
    bone("stream", [box([-0.25, 4, -1.25], [0.25, 7, -0.75], "coffee")]),
  ]),
  // Toaster, lever on the viewer's right. Materials: * body, slot, metal, bread, toast.
  // Bones: bread (step 0), toast (step 2), lever_up (step 0 / 2), lever_down (step 1).
  toaster: geo("toaster", [
    bone("body", [
      box([-4, 0, -2.5], [4, 6, 2.5], "*"),
      box([-3, 6, -1.5], [3, 6.05, -0.5], "slot"),
      box([-3, 6, 0.5], [3, 6.05, 1.5], "slot"),
      box([4, 2.5, 1], [4.5, 3.5, 2], "metal"),
    ]),
    bone("lever_up", [box([4, 4.5, -0.5], [5, 5.5, 0.5], "metal")]),
    bone("lever_down", [box([4, 1, -0.5], [5, 2, 0.5], "metal")]),
    bone("bread", [box([-2.5, 6, -1.4], [2.5, 8.5, -0.6], "bread"), box([-2.5, 6, 0.6], [2.5, 8.5, 1.4], "bread")]),
    bone("toast", [box([-2.5, 6, -1.4], [2.5, 9.5, -0.6], "toast"), box([-2.5, 6, 0.6], [2.5, 9.5, 1.4], "toast")]),
  ]),
  // Blender with a see-through jug. Materials: * base, metal, glass, lid, fruit, smoothie.
  // Bones: fruit (step 0), smoothie (step 1-2).
  blender: geo("blender", [
    bone("base", [box([-2.5, 0, -2.5], [2.5, 3, 2.5], "*"), box([-1.5, 1, -2.6], [1.5, 2, -2.5], "metal")]),
    bone("jug", [
      box([-2, 3, -2], [2, 10, 2], "glass"),
      box([-2.25, 10, -2.25], [2.25, 11, 2.25], "lid"),
      box([2, 5, -0.5], [3, 9, 0.5], "lid"),
    ]),
    bone("fruit", [box([-1.5, 3, -1.5], [0, 4.5, 0], "fruit"), box([0.25, 3, -1], [1.5, 4, 0.5], "fruit"), box([-1, 4.25, 0], [0.5, 5.5, 1.5], "fruit")]),
    bone("smoothie", [box([-1.75, 3, -1.75], [1.75, 7, 1.75], "smoothie")]),
  ]),
  // Knife block. Materials: * wood, handle, metal.
  knife_block: geo("knife_block", [
    bone("block", [box([-2.5, 0, -1.5], [2.5, 6, 3.5], "*")]),
    bone("knives", [
      ...[[-1.5, 3], [0, 3.5], [1.5, 2.5]].map(([x, h]) => box([x - 0.4, 6, -0.5], [x + 0.4, 6 + h, 0.5], "handle")),
      ...[[-1, 2.5], [1, 2]].map(([x, h]) => box([x - 0.4, 6, 1.5], [x + 0.4, 6 + h, 2.5], "handle")),
      box([2.5, 1, 0], [2.6, 5, 2], "metal"),
    ]),
  ]),

  // ----- counter decor (static). Materials named after what they are. -----
  fruit_bowl: geo("fruit_bowl", [
    bone("bowl", [box([-2, 0, -2], [2, 0.5, 2], "bowl"), box([-4, 0.5, -4], [4, 2.5, 4], "bowl")]),
    bone("fruit", [
      box([-3, 2.5, -2.5], [-0.5, 5, 0], "red"),
      box([0.5, 2.5, -2], [3, 5, 0.5], "orange"),
      box([-2.5, 2.5, 0.5], [0, 4.5, 3], "green"),
      box([-3.5, 2.5, 1.5], [3.5, 3.5, 2.5], "yellow"),
      box([-0.5, 5, -1.75], [0, 5.75, -1.25], "brown"),
    ]),
  ]),
  herb_pots: geo("herb_pots", [
    bone("pots", [-4.5, 0, 4.5].map((x) => box([x - 2, 0, -2], [x + 2, 3.5, 2], "pot"))),
    bone("leaves", [
      box([-6, 3.5, -1.5], [-3, 7, 1.5], "leaf"),
      box([-1.5, 3.5, -1.5], [1.5, 6, 1.5], "leaf"),
      box([-0.5, 6, -0.5], [0.5, 8, 0.5], "leaf"),
      box([3, 3.5, -1.5], [6, 5.5, 1.5], "leaf"),
    ]),
  ]),
  flower_vase: geo("flower_vase", [
    bone("vase", [box([-2, 0, -2], [2, 5, 2], "vase"), box([-1.5, 5, -1.5], [1.5, 6, 1.5], "vase")]),
    bone("stems", [box([-0.25, 6, -0.25], [0.25, 11, 0.25], "leaf"), box([-1.75, 6, -0.25], [-1.25, 10, 0.25], "leaf"), box([1.25, 6, -0.25], [1.75, 9.5, 0.25], "leaf")]),
    bone("flowers", [box([-1, 11, -1], [1, 13, 1], "red"), box([-2.75, 10, -1], [-0.75, 12, 1], "pink"), box([0.5, 9.5, -1], [2.5, 11.5, 1], "yellow")]),
  ]),
  canisters: geo("canisters", [
    bone("jars", [box([-6, 0, -2], [-2, 7, 2], "jar"), box([-1.5, 0, -1.75], [2, 5.5, 1.75], "jar"), box([2.5, 0, -1.5], [5.5, 4, 1.5], "jar")]),
    bone("lids", [box([-6.25, 7, -2.25], [-1.75, 8, 2.25], "wood"), box([-1.75, 5.5, -2], [2.25, 6.5, 2], "wood"), box([2.25, 4, -1.75], [5.75, 5, 1.75], "wood")]),
  ]),
  bread_box: geo("bread_box", [
    bone("box", [box([-5, 0, -3], [5, 5, 4], "wood"), box([-5, 5, -2], [5, 6, 4], "wood"), box([-5, 6, 0], [5, 6.5, 4], "wood")]),
    bone("front", [box([-4.5, 1, -3.1], [4.5, 4.5, -3], "cream"), box([-1.5, 2.5, -3.6], [1.5, 3, -3.1], "metal")]),
  ]),
  cake_stand: geo("cake_stand", [
    bone("stand", [box([-1.5, 0, -1.5], [1.5, 0.5, 1.5], "plate"), box([-0.5, 0.5, -0.5], [0.5, 3, 0.5], "plate"), box([-4.5, 3, -4.5], [4.5, 3.5, 4.5], "plate")]),
    bone("cake", [
      box([-3.5, 3.5, -3.5], [3.5, 7.5, 3.5], "cream"),
      box([-3.5, 7.5, -3.5], [3.5, 8, 3.5], "pink"),
      ...[[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0]].map(([x, z]) => box([x - 0.5, 8, z - 0.5], [x + 0.5, 9, z + 0.5], "red")),
    ]),
  ]),
  paper_towel_holder: geo("paper_towel_holder", [
    bone("stand", [box([-2.5, 0, -2.5], [2.5, 0.5, 2.5], "metal"), box([-0.25, 0.5, -0.25], [0.25, 9, 0.25], "metal")]),
    bone("roll", [box([-2, 0.5, -2], [2, 8, 2], "paper")]),
  ]),
  spice_rack: geo("spice_rack", [
    bone("rack", [box([-6, 0, 2], [6, 9, 3], "wood"), box([-6, 0, -1], [6, 0.5, 2], "wood"), box([-6, 4.5, -1], [6, 5, 2], "wood"), box([-6.5, 0, -1], [-6, 9, 3], "wood"), box([6, 0, -1], [6.5, 9, 3], "wood")]),
    bone("jars", [0.5, 5].flatMap((y, row) =>
      [-4.75, -2.25, 0.25, 2.75].map((x, i) => [
        box([x - 1, y, -0.5], [x + 1, y + 2.75, 1.5], "jar"),
        box([x - 1, y + 2.75, -0.5], [x + 1, y + 3.5, 1.5], ["red", "yellow", "green", "brown"][(i + row) % 4]),
      ]).flat())),
  ]),
  cookbooks: geo("cookbooks", [
    bone("stand", [box([-6, 0, 1], [6, 6, 2], "wood"), box([-6.5, 0, -2.5], [-6, 7, 2], "wood"), box([6, 0, -2.5], [6.5, 7, 2], "wood")]),
    bone("books", [
      box([-6, 0, -2], [-4, 7, 1], "red"),
      box([-4, 0, -2], [-2.5, 6, 1], "green"),
      box([-2.5, 0, -2], [0, 6.5, 1], "yellow"),
      box([0, 0, -2], [1.5, 5.5, 1], "pink"),
      box([1.5, 0, -2], [3.5, 7, 1], "brown"),
      box([3.5, 0, -2], [5.25, 6, 1], "orange"),
    ]),
  ]),

  // ----- utensils -----
  // Frying pan, cooking pot, kettle and mixing bowl cook like the toaster (furn:step 0 -> 1 -> 2):
  // pan bones raw (step 1) / eggs (step 2); pot bones lid (step 0), lid_open + soup (steps 1-2);
  // mixing bowl bones whisk (steps 0, 2), whisk_mix (step 1), batter (steps 1-2).
  utensil_holder: geo("utensil_holder", [
    bone("crock", [box([-2.5, 0, -2.5], [2.5, 6, 2.5], "jar")]),
    bone("tools", [
      box([-1.5, 6, -1], [-1, 11, -0.5], "wood"), box([-2, 11, -1.25], [-0.5, 12.5, -0.25], "wood"),
      box([0.5, 6, -1], [1, 10, -0.5], "handle"), box([0, 10, -1.25], [1.5, 12, -0.25], "handle"),
      box([-0.25, 6, 0.75], [0.25, 9, 1.25], "metal"), box([-1, 9, 0.5], [1, 12, 1.5], "metal"),
    ]),
  ]),
  frying_pan: geo("frying_pan", [
    bone("pan", [box([-4, 0, -4], [4, 0.5, 4], "pan"), ...ring(0.5, 4, 0.5, "pan"), ...ring(1, 4, 0.5, "pan"), box([4, 0.75, -0.5], [8, 1.5, 0.5], "handle")]),
    bone("raw", [box([-3, 0.5, -2.5], [0, 0.6, 0.5], "raw"), box([-2.25, 0.6, -1.75], [-0.75, 1, -0.25], "yellow"), box([0.5, 0.5, -0.5], [3, 0.6, 2.5], "raw"), box([1, 0.6, 0.25], [2.5, 1, 1.75], "yellow")]),
    bone("eggs", [box([-3, 0.5, -2.5], [0, 0.75, 0.5], "white"), box([-2, 0.75, -1.5], [-1, 1.25, -0.5], "yellow"), box([0.5, 0.5, -0.5], [3, 0.75, 2.5], "white"), box([1.25, 0.75, 0.5], [2.25, 1.25, 1.5], "yellow")]),
  ]),
  cooking_pot: geo("cooking_pot", [
    bone("pot", [box([-4, 0, -4], [4, 6, 4], "metal"), box([-5, 4.5, -0.75], [-4, 5.25, 0.75], "handle"), box([4, 4.5, -0.75], [5, 5.25, 0.75], "handle")]),
    bone("lid", [box([-4.25, 6, -4.25], [4.25, 6.5, 4.25], "metal"), box([-0.75, 6.5, -0.75], [0.75, 7.25, 0.75], "handle")]),
    // Lid pushed back and up, leaning on the back edge, so the soup shows.
    bone("lid_open", [box([-4.25, 6, 2.5], [4.25, 6.5, 6.5], "metal"), box([-4.25, 6.5, 4], [4.25, 9, 4.5], "metal"), box([-0.75, 9, 3.75], [0.75, 9.75, 4.75], "handle")]),
    bone("soup", [box([-3.5, 6, -3.5], [3.5, 6.05, 2.5], "soup")]),
  ]),
  kettle: geo("kettle", [
    bone("body", [box([-3, 0, -3], [3, 5.5, 3], "metal"), box([-2, 5.5, -2], [2, 6.25, 2], "metal")]),
    bone("spout", [box([-0.5, 2, -4.5], [0.5, 3, -3], "metal"), box([-0.5, 3, -5.25], [0.5, 4.5, -4.25], "metal")]),
    bone("handle", [box([-0.5, 6.25, -2], [0.5, 8, -1], "handle"), box([-0.5, 6.25, 1], [0.5, 8, 2], "handle"), box([-0.5, 8, -2], [0.5, 8.75, 2], "handle")]),
  ]),
  cutting_board: geo("cutting_board", [
    bone("board", [box([-6, 0, -3.5], [5, 0.75, 3.5], "wood"), box([5, 0, -1], [7, 0.75, 1], "wood")]),
    bone("food", [
      box([-5, 0.75, -2.5], [-1, 1.75, -1.5], "orange"), box([-1, 0.75, -2.25], [0, 1.5, -1.75], "orange"), box([-6, 0.9, -2.5], [-5, 1.6, -1.5], "leaf"),
      box([-4.5, 0.75, 0.5], [-3, 1.25, 2], "orange"), box([-2.75, 0.75, 0.75], [-1.25, 1.25, 2.25], "orange"),
      box([0.5, 0.75, 1], [4.5, 1, 1.75], "metal"), box([-1.5, 0.75, 1.1], [0.5, 1.25, 1.65], "handle"),
    ]),
  ]),
  mixing_bowl: geo("mixing_bowl", [
    bone("bowl", [box([-2, 0, -2], [2, 0.5, 2], "jar"), box([-4, 0.5, -4], [4, 3.5, 4], "jar")]),
    bone("batter", [box([-3.5, 3.5, -3.5], [3.5, 3.55, 3.5], "cream")]),
    bone("whisk", [box([1, 3.5, -0.5], [2, 6, 0.5], "metal"), box([1.25, 6, -0.25], [1.75, 9, 0.25], "handle")]),
    bone("whisk_mix", [box([-0.5, 2.5, -0.5], [0.5, 5.5, 0.5], "metal"), box([-0.25, 5.5, -0.25], [0.25, 9, 0.25], "handle")]),
  ]),
  dish_rack: geo("dish_rack", [
    bone("rack", [box([-6, 0, -3.5], [6, 0.5, 3.5], "metal"), ...[-3.5, 3].map((z) => box([-6, 0.5, z], [6, 2.5, z + 0.5], "metal"))]),
    bone("dishes", [
      ...[-5, -3.5, -2, -0.5].map((x) => box([x - 0.25, 0.5, -3], [x + 0.25, 6, 3], "plate")),
      box([1.5, 0.5, -2.5], [4.5, 3, 0], "cup"), box([2, 0.5, 0.5], [5, 2.5, 2.5], "jar"),
    ]),
  ]),
  mugs: geo("mugs", [
    bone("mugs", [
      box([-5, 0, -2], [-1.5, 4, 1.5], "red"), box([-1.5, 1, -1], [-0.75, 3, 0.5], "red"),
      box([1, 0, -1], [4.5, 4, 2.5], "cup"), box([4.5, 1, 0], [5.25, 3, 1.5], "cup"),
      box([-4.5, 3.9, -1.5], [-2, 3.95, 1], "brown"), box([1.5, 3.9, -0.5], [4, 3.95, 2], "brown"),
    ]),
  ]),
  plate_stack: geo("plate_stack", [
    bone("plates", [0, 0.75, 1.5, 2.25, 3].map((y, i) => box([-4.5 + (i % 2) * 0.25, y, -4.5], [4.5 + (i % 2) * 0.25, y + 0.75, 4.5], i % 2 ? "plate" : "blue"))),
  ]),
});

// ===== Bathroom accessories, towels, plants, spa (2026-12-21) =====
// Wall pieces (toilet paper holder, towel bar) sit at the back (+z) of the
// block, against the wall that was clicked. Plants share a white pot.
const plantPot = (h = 5, r = 3) => bone("pot", [box([-r, 0, -r], [r, h, r], "pot"), box([-r + 0.5, h, -r + 0.5], [r - 0.5, h + 0.05, r - 0.5], "soil")]);
Object.assign(models, {
  toilet_paper_holder: geo("toilet_paper_holder", [
    bone("mount", [box([-3, 5.5, 7.25], [3, 7.5, 8], "*"), box([-3, 6, 4.25], [-2.25, 7, 7.25], "*"), box([2.25, 6, 4.25], [3, 7, 7.25], "*")]),
    bone("roll", [box([-2.25, 4.5, 2.75], [2.25, 8.5, 6.75], "paper")]),
  ]),
  toilet_paper_stand: geo("toilet_paper_stand", [
    bone("stand", [box([-3, 0, -3], [3, 0.5, 3], "*"), box([-0.5, 0.5, -0.5], [0.5, 14, 0.5], "*"), box([-0.5, 13.5, -3], [0.5, 14, 0.5], "*")]),
    bone("rolls", [box([-2, 0.5, -2], [2, 4.5, 2], "paper"), box([-2, 4.5, -2], [2, 8.5, 2], "paper"), box([-2, 10, -5], [2, 14, -1], "paper")]),
  ]),
  towel_bar: geo("towel_bar", [
    bone("bar", [box([-6.5, 10, 6.5], [-5.5, 11, 8], "metal"), box([5.5, 10, 6.5], [6.5, 11, 8], "metal"), box([-6.5, 10.25, 5.75], [6.5, 10.75, 6.5], "metal")]),
    bone("towel", [box([-5, 3, 5], [5, 10.75, 5.5], "towel"), box([-5, 5, 6.5], [5, 10.75, 7], "towel"), box([-5, 10.75, 5], [5, 11.25, 7], "towel")]),
  ]),
  towel_stack: geo("towel_stack", [
    bone("towels", [
      box([-4, 0, -3], [4, 2, 3], "towel_a"),
      box([-3.75, 2, -2.75], [4.25, 4, 3.25], "towel_b"),
      box([-4.25, 4, -3.25], [3.75, 6, 2.75], "towel_c"),
    ]),
  ]),
  bath_mat: geo("bath_mat", [bone("mat", [box([-6, 0, -4], [6, 0.5, 4], "towel")])]),
  soap_set: geo("soap_set", [
    bone("dispenser", [box([-4.5, 0, -0.5], [-1.5, 4, 2.5], "bottle"), box([-3.5, 4, 0.5], [-2.5, 5.5, 1.5], "metal"), box([-3.5, 5, -0.75], [-2.5, 5.5, 0.5], "metal")]),
    bone("cup", [box([1, 0, -0.5], [3.5, 3, 2], "cup"), box([1.75, 3, 0.25], [2.25, 6.5, 0.75], "brush"), box([2.5, 3, 0.75], [3, 6, 1.25], "blue")]),
    bone("soap", [box([-2, 0, -4.5], [2, 0.5, -2], "jar"), box([-1.5, 0.5, -4.25], [1.5, 1.25, -2.25], "pink")]),
  ]),
  hamper: geo("hamper", [
    bone("basket", [
      box([-5, 0, -5], [5, 12, -4.25], "*"),
      box([-5, 0, 4.25], [5, 12, 5], "*"),
      box([-5, 0, -4.25], [-4.25, 12, 4.25], "*"),
      box([4.25, 0, -4.25], [5, 12, 4.25], "*"),
      box([-4.25, 0, -4.25], [4.25, 10.5, 4.25], "clothes"),
    ]),
    bone("lid", [box([-5.25, 12, -5.25], [5.25, 13, 5.25], "*")]),
    bone("lid_open", [box([-5.25, 12, 5.25], [5.25, 22.5, 6.25], "*")]),
  ]),
  bathroom_scale: geo("bathroom_scale", [
    bone("scale", [box([-4, 0, -5], [4, 1, 4], "*"), box([-1.5, 1, -4.25], [1.5, 1.05, -2.75], "display"), box([-3, 1, -1.5], [-0.5, 1.05, 3], "pad"), box([0.5, 1, -1.5], [3, 1.05, 3], "pad")]),
  ]),
  toilet_brush: geo("toilet_brush", [
    bone("holder", [box([-2, 0, -2], [2, 4, 2], "jar")]),
    bone("brush", [box([-0.4, 4, -0.4], [0.4, 10, 0.4], "metal"), box([-0.75, 10, -0.75], [0.75, 10.75, 0.75], "metal")]),
  ]),
  plunger: geo("plunger", [
    bone("cup", [box([-2.5, 0, -2.5], [2.5, 2, 2.5], "red"), box([-1.5, 2, -1.5], [1.5, 3, 1.5], "red")]),
    bone("handle", [box([-0.5, 3, -0.5], [0.5, 13, 0.5], "wood")]),
  ]),
  rubber_duck: geo("rubber_duck", [
    bone("duck", [
      box([-2.5, 0, -2], [2.5, 3, 3], "yellow"),
      box([-1, 2.5, 3], [1, 4, 4], "yellow"),
      box([-1.75, 3, -2], [1.75, 6, 1], "yellow"),
      box([-1, 4, -3.5], [1, 5, -2], "orange"),
      box([-1.8, 5, -1.25], [-1.75, 5.5, -0.75], "black"),
      box([1.75, 5, -1.25], [1.8, 5.5, -0.75], "black"),
    ]),
  ]),

  // ----- plants -----
  monstera: geo("monstera", [
    plantPot(5, 3.5),
    bone("stems", [box([-0.5, 5, -0.5], [0.5, 11, 0.5], "green"), box([-3, 5, 0], [-2, 8, 1], "green"), box([2, 5, -1], [3, 10, 0], "green")]),
    bone("leaves", [
      box([-7, 8, -2], [-1, 8.5, 4], "leaf"),
      box([1, 10, -5], [7, 10.5, 1], "leaf"),
      box([-3, 12, 0], [3, 12.5, 6], "leaf"),
      box([-2, 9.5, -7], [3, 10, -2], "leaf"),
      box([-4, 14, -3], [1, 14.5, 2], "leaf"),
    ]),
  ]),
  snake_plant: geo("snake_plant", [
    plantPot(5, 3),
    bone("blades", [[-1.5, -0.5, 14], [0.5, 0.5, 16], [1.5, -1, 12], [-0.5, 1.5, 13], [-2, 1, 10], [1.75, 1.25, 11]].map(([x, z, h], i) =>
      box([x - 0.75, 5, z - 0.25], [x + 0.75, h, z + 0.25], i % 2 ? "green" : "leaf"))),
  ]),
  fern: geo("fern", [
    plantPot(5, 3),
    bone("fronds", [
      box([-6.5, 5, -1], [6.5, 7.5, 1], "leaf"),
      box([-1, 5, -6.5], [1, 7.5, 6.5], "leaf"),
      box([-4.5, 6, -4.5], [4.5, 9, 4.5], "green"),
      box([-2, 9, -2], [2, 10.5, 2], "leaf"),
    ]),
  ]),
  succulent: geo("succulent", [
    bone("pot", [box([-2, 0, -2], [2, 3, 2], "pot")]),
    bone("rosette", [box([-2.75, 3, -1], [2.75, 4, 1], "green"), box([-1, 3, -2.75], [1, 4, 2.75], "green"), box([-1.5, 3.5, -1.5], [1.5, 5, 1.5], "leaf"), box([-0.5, 5, -0.5], [0.5, 5.75, 0.5], "pink")]),
  ]),
  orchid: geo("orchid", [
    plantPot(4.5, 2.5),
    bone("plant", [
      box([-3.5, 4.5, -0.75], [3.5, 5, 0.75], "leaf"),
      box([-0.75, 4.5, -3], [0.75, 5, 3], "leaf"),
      box([-0.25, 4.5, -0.25], [0.25, 13, 0.25], "green"),
      box([-0.25, 12.5, -2.5], [0.25, 13, -0.25], "green"),
    ]),
    bone("flowers", [
      box([-1, 12.5, -1], [1, 14.5, 1], "pink"),
      box([-1, 10.5, -3.5], [1, 12.5, -1.5], "pink"),
      box([-0.5, 11.5, -1.5], [0.5, 12, -0.5], "cream"),
      box([-1, 8.5, -4.25], [1, 10.5, -2.25], "pink"),
    ]),
  ]),
  bamboo_vase: geo("bamboo_vase", [
    bone("vase", [box([-2.5, 0, -2.5], [2.5, 6, 2.5], "glass"), box([-2.25, 0.05, -2.25], [2.25, 4, 2.25], "water")]),
    bone("stalks", [
      box([-1.5, 0.5, -0.5], [-0.75, 14, 0.25], "green"),
      box([0.25, 0.5, -1.25], [1, 15.5, -0.5], "green"),
      box([0.5, 0.5, 0.75], [1.25, 12, 1.5], "green"),
      box([-3, 13, -0.25], [-1.5, 13.5, 0.25], "leaf"),
      box([1, 14.5, -1], [3, 15, -0.5], "leaf"),
      box([1.25, 11, 1], [3.25, 11.5, 1.5], "leaf"),
    ]),
  ]),
  hanging_plant: geo("hanging_plant", [
    bone("ropes", [box([-0.25, 11, -0.25], [0.25, 16, 0.25], "cream"), box([-2.75, 11, -0.25], [-2.25, 12, 0.25], "cream"), box([2.25, 11, -0.25], [2.75, 12, 0.25], "cream")]),
    bone("pot", [box([-3, 7, -3], [3, 11, 3], "pot"), box([-2.5, 11, -2.5], [2.5, 11.05, 2.5], "soil")]),
    bone("vines", [
      box([-3.5, 3, -2], [-3, 11.5, -1], "leaf"), box([3, 1, 1], [3.5, 11.5, 2], "leaf"),
      box([-1, 4, -3.5], [0, 11.5, -3], "leaf"), box([1, 2, 3], [2, 11.5, 3.5], "leaf"),
      box([-2.5, 11, -2.5], [2.5, 12.5, 2.5], "green"),
    ]),
  ]),

  // ----- spa -----
  candles: geo("candles", [
    bone("wax", [box([-4.5, 0, -1], [-2, 5, 1.5], "cream"), box([-1, 0, -2.5], [1.5, 3.5, 0], "cream"), box([2, 0, 0], [4.5, 4, 2.5], "cream")]),
    bone("flames", [box([-3.5, 5, 0], [-3, 6.25, 0.5], "flame"), box([0, 3.5, -1.5], [0.5, 4.75, -1], "flame"), box([3, 4, 1], [3.5, 5.25, 1.5], "flame")]),
  ]),
  bath_salts: geo("bath_salts", [
    bone("jar", [box([-3, 0, -2], [2, 6, 3], "glass"), box([-2.75, 0.05, -1.75], [1.75, 4, 2.75], "pink"), box([-3.25, 6, -2.25], [2.25, 7, 3.25], "wood")]),
    bone("scoop", [box([2.75, 0, -3.5], [4.5, 1, -1.5], "wood"), box([3.25, 0.25, -1.5], [4, 0.75, 1.5], "wood")]),
  ]),
  spa_stones: geo("spa_stones", [
    bone("stones", [
      box([-4, 0, -3], [4, 1.5, 3], "slate"),
      box([-3, 1.5, -2.5], [3, 2.75, 2.5], "slate"),
      box([-2, 2.75, -1.75], [2, 3.75, 1.75], "slate"),
      box([-1.25, 3.75, -1], [1.25, 4.5, 1], "slate"),
      box([2.5, 1.5, -2], [5, 2, 1], "leaf"),
    ]),
  ]),
  diffuser: geo("diffuser", [
    bone("base", [box([-2, 0, -2], [2, 2, 2], "wood")]),
    bone("top", [box([-1.75, 2, -1.75], [1.75, 4.5, 1.75], "jar"), box([-1, 4.5, -1], [1, 5.25, 1], "jar"), box([-0.25, 1, -2.1], [0.25, 1.5, -2], "display")]),
  ]),
  bath_bombs: geo("bath_bombs", [
    bone("bowl", [box([-2, 0, -2], [2, 0.5, 2], "bowl"), box([-4, 0.5, -4], [4, 2.5, 4], "bowl")]),
    bone("bombs", [
      box([-3, 2.5, -2.5], [-0.5, 5, 0], "pink"), box([0.5, 2.5, -2.5], [3, 5, 0], "blue"),
      box([-2.5, 2.5, 0.5], [0, 5, 3], "yellow"), box([0.5, 2.5, 0.5], [3, 5, 3], "green"),
      box([-1, 4.5, -1], [1.5, 7, 1.5], "orange"),
    ]),
  ]),
  spa_tray: geo("spa_tray", [
    bone("tray", [box([-6, 0, -4], [6, 0.75, 4], "wood"), box([-6, 0.75, -4], [6, 1.5, -3.5], "wood"), box([-6, 0.75, 3.5], [6, 1.5, 4], "wood")]),
    bone("things", [
      box([-5.5, 0.75, -3], [0, 2.75, -1], "towel"), box([-5.5, 0.75, -0.5], [0, 2.75, 1.5], "towel"),
      box([-4.5, 2.75, -1.75], [-3, 3.75, -0.25], "pink"), box([-3.25, 3, -1.25], [-2, 4, 0], "red"),
      box([1.5, 0.75, -2], [3.5, 5, 0], "bottle"), box([2, 5, -1.5], [3, 6, -0.5], "wood"),
      box([1, 0.75, 1], [5, 1.75, 3], "jar"),
    ]),
  ]),
});

// ===== Gaming gear (2026-12-21): all generic, no real brands =====
// Screens use the same windows and screen textures as the PC / tablet.
// Powered pieces: "screen" / "glow" / "led" materials swap when furn:on is 1.
Object.assign(models, {
  // Laptop on a desk. Materials: * body, keys, screen.
  gaming_laptop: geo("gaming_laptop", [
    bone("base", [box([-5, 0, -4], [5, 0.75, 3], "*"), box([-4.5, 0.75, -3.5], [4.5, 0.8, 0], "*", { up: { mat: "keys", win: "full" } })]),
    bone("lid", [box([-5, 0.75, 3], [5, 7.5, 3.75], "*"), box([-4.5, 1.25, 2.9], [4.5, 7, 3], "*", { north: { mat: "screen", win: "pc" } })]),
  ]),
  // Gaming desk, a full block high so a PC fits on top; RGB strip along the
  // front edge and under the top. Materials: * desk, glow.
  gaming_desk: geo("gaming_desk", [
    bone("desk", [
      box([-8, 15, -7], [8, 16, 7], "*"),
      box([-8, 0, -7], [-7, 15, 7], "*"),
      box([7, 0, -7], [8, 15, 7], "*"),
      box([-7, 6, 6], [7, 15, 7], "*"),
    ]),
    bone("rgb", [
      box([-8, 15, -7.1], [8, 16, -7], "*", { north: { mat: "glow", win: "full" } }),
      box([-7, 14.5, -6.5], [7, 15, -6], "*", { down: { mat: "glow", win: "full" } }),
    ]),
  ]),
  // Handheld game console on a little stand. Materials: * body, grip, screen, dock, buttons.
  handheld_console: geo("handheld_console", [
    bone("dock", [box([-2.5, 0, -0.5], [2.5, 1, 2.5], "dock")]),
    bone("console", [
      box([-3.5, 1, 0], [3.5, 5.5, 1.25], "*"),
      box([-3, 1.5, -0.1], [3, 5, 0], "*", { north: { mat: "screen", win: "tablet" } }),
      box([-6, 1, 0], [-3.5, 5.5, 1.5], "grip"),
      box([3.5, 1, 0], [6, 5.5, 1.5], "grip"),
      box([-5.25, 3, -0.25], [-4.25, 4, 0], "buttons"),
      box([4.25, 3.5, -0.25], [4.75, 4, 0], "buttons"),
      box([5, 2.75, -0.25], [5.5, 3.25, 0], "buttons"),
    ]),
  ]),
  // Retro console with a cartridge and a wired controller. Materials: * body, cart, pad, led.
  retro_console: geo("retro_console", [
    bone("console", [box([-5, 0, -3], [5, 2.5, 4], "*"), box([-4, 0.75, -3.1], [-3, 1.5, -3], "led"), box([-3, 2.5, 0.5], [3, 6, 1.5], "cart")]),
    bone("pad", [box([-3, 0, -7.5], [2, 0.75, -5], "*", { up: { mat: "pad", win: "full" } }), box([-0.75, 0, -5], [-0.25, 0.25, -3], "pad")]),
  ]),
  // Arcade machine, 1 wide x 2 high (multi-block like the fridge, furn:cell
  // 0 bottom). Materials: * cabinet, panel, stick, ball, screen, glow.
  arcade_machine_bottom: geo("arcade_machine_bottom", [
    bone("cabinet", [box([-6, 0, -4], [6, 12, 7], "*"), box([-6, 12, -3], [6, 16, 7], "*")]),
    bone("panel", [
      box([-6, 11, -8], [6, 13, -4], "*", { up: { mat: "panel", win: "full" } }),
      box([-3.25, 13, -6.75], [-2.75, 14.5, -6.25], "stick"),
      box([-3.75, 14.5, -7.25], [-2.25, 15.5, -5.75], "ball"),
    ]),
  ]),
  arcade_machine_top: geo("arcade_machine_top", [
    bone("cabinet", [box([-6, 0, -3], [6, 10, 7], "*"), box([-6, 10, -5], [6, 14, 7], "*")]),
    bone("screen", [box([-5, 1, -3.1], [5, 9, -3], "*", { north: { mat: "screen", win: "pc" } })]),
    bone("marquee", [box([-5, 10.5, -5.1], [5, 13.5, -5], "*", { north: { mat: "glow", win: "full" } })]),
  ]),
  // Racing-style gaming chair on wheels. Materials: * fabric, trim, metal.
  gaming_chair: geo("gaming_chair", [
    bone("base", [
      box([-6, 0.5, -0.75], [6, 1.5, 0.75], "metal"),
      box([-0.75, 0.5, -6], [0.75, 1.5, 6], "metal"),
      ...[[-6, 0], [6, 0], [0, -6], [0, 6]].map(([x, z]) => box([x - 0.75, 0, z - 0.75], [x + 0.75, 0.5, z + 0.75], "trim")),
      box([-0.75, 1.5, -0.75], [0.75, 6, 0.75], "metal"),
    ]),
    bone("seat", [box([-5, 6, -5], [5, 8, 4], "*"), box([-5.5, 8, -5], [-4, 9, 3.5], "trim"), box([4, 8, -5], [5.5, 9, 3.5], "trim")]),
    bone("arms", [
      box([-6, 7, -2], [-5, 10, 0], "trim"), box([-6.5, 10, -3], [-4.5, 10.75, 1], "trim"),
      box([5, 7, -2], [6, 10, 0], "trim"), box([4.5, 10, -3], [6.5, 10.75, 1], "trim"),
    ]),
    bone("back", [
      box([-5, 8, 4], [5, 19, 6], "*"),
      box([-5.5, 10, 3.5], [-4.5, 17, 6], "trim"),
      box([4.5, 10, 3.5], [5.5, 17, 6], "trim"),
      box([-1, 9, 3.9], [1, 15, 4], "trim"),
      box([-2.5, 16.5, 3.25], [2.5, 18.5, 4], "trim"),
    ]),
  ]),
  // Headset on a stand. Materials: * headset, cup, stand.
  gaming_headset: geo("gaming_headset", [
    bone("stand", [box([-2.5, 0, -2.5], [2.5, 0.5, 2.5], "stand"), box([-0.5, 0.5, -0.5], [0.5, 9, 0.5], "stand")]),
    bone("headset", [
      box([-2.5, 9, -1], [2.5, 9.75, 1], "*"),
      box([-3.5, 5, -1], [-2.5, 9.75, 1], "*"),
      box([2.5, 5, -1], [3.5, 9.75, 1], "*"),
      box([-4.75, 4, -2], [-3.5, 7.5, 2], "cup"),
      box([3.5, 4, -2], [4.75, 7.5, 2], "cup"),
      box([-5, 4.5, -4.5], [-4.5, 5, -2], "cup"),
    ]),
  ]),
  // Game controller lying on a table. Materials: * body, black, red, blue, green, yellow.
  controller: geo("controller", [
    bone("body", [box([-3, 0, -1.5], [3, 1.25, 1], "*"), box([-4.25, 0, -1], [-2.5, 1, 2.5], "*"), box([2.5, 0, -1], [4.25, 1, 2.5], "*")]),
    bone("buttons", [
      box([-2.5, 1.25, -1], [-1.5, 1.75, 0], "black"),
      box([0.25, 1.25, 0], [1, 1.5, 0.75], "black"),
      box([2.5, 1.25, -1], [3, 1.5, -0.5], "green"),
      box([3, 1.25, -0.5], [3.5, 1.5, 0], "red"),
      box([2, 1.25, -0.5], [2.5, 1.5, 0], "blue"),
      box([2.5, 1.25, 0], [3, 1.5, 0.5], "yellow"),
    ]),
  ]),
});

// ===== Living room (2026-12-21): coffee tables, lamps, plants, trees, flowers, pillows, blankets =====
// Pieces that rest on a couch seat or a coffee table (both 7 px high) get a
// "<id>_low" copy 9 px lower; the script picks it on place (furn:low).
// Lamps: material "shade" glows while on, "bulb" too (furn:off like the lights).
const disc = (y0, y1, r, mat) => [box([-r, y0, -r * 0.6], [r, y1, r * 0.6], mat), box([-r * 0.6, y0, -r], [r * 0.6, y1, r], mat)];
const bigPot = (h = 6, r = 4, mat = "pot") => bone("pot", [box([-r, 0, -r], [r, h, r], mat), box([-r - 0.5, h - 1, -r - 0.5], [r + 0.5, h, r + 0.5], mat), box([-r + 0.5, h, -r + 0.5], [r - 0.5, h + 0.05, r - 0.5], "soil")]);
const canopy = (cx, cy, cz, r, mat) => [box([cx - r, cy - r * 0.7, cz - r], [cx + r, cy + r * 0.7, cz + r], mat), box([cx - r * 0.7, cy + r * 0.7, cz - r * 0.7], [cx + r * 0.7, cy + r, cz + r * 0.7], mat)];
Object.assign(models, {
  // ----- coffee tables (top at 7 px, like the couch seat) -----
  coffee_table: geo("coffee_table", [
    bone("top", [box([-7, 6, -5], [7, 7, 5], "*")]),
    bone("legs", legs(5.5, 3.5, 6, "*", 1)),
    bone("shelf", [box([-6, 2, -4], [6, 2.5, 4], "*")]),
  ]),
  round_coffee_table: geo("round_coffee_table", [
    bone("top", disc(6, 7, 6.5, "*")),
    bone("stand", [box([-1, 1, -1], [1, 6, 1], "*"), ...disc(0, 1, 3.5, "*")]),
  ]),
  // Materials: * metal frame, glass.
  glass_coffee_table: geo("glass_coffee_table", [
    bone("frame", [...legs(6, 4, 6.5, "*", 0.75), box([-6.75, 6, -4.75], [6.75, 6.5, -4], "*"), box([-6.75, 6, 4], [6.75, 6.5, 4.75], "*"), box([-6.75, 6, -4], [-6, 6.5, 4], "*"), box([6, 6, -4], [6.75, 6.5, 4], "*")]),
    bone("glass", [box([-7, 6.5, -5], [7, 7, 5], "glass"), box([-6, 2, -4], [6, 2.4, 4], "glass")]),
  ]),

  // ----- lamps -----
  // Table lamp. Materials: * shade, base, metal, bulb.
  table_lamp: geo("table_lamp", [
    bone("base", [box([-2, 0, -2], [2, 1, 2], "base"), box([-2.5, 1, -2.5], [2.5, 5, 2.5], "base"), box([-1, 5, -1], [1, 6, 1], "base")]),
    bone("stem", [box([-0.5, 6, -0.5], [0.5, 9, 0.5], "metal")]),
    bone("shade", [box([-4.5, 8, -4.5], [4.5, 11, 4.5], "*"), box([-3.5, 11, -3.5], [3.5, 14, 3.5], "*")]),
    bone("bulb", [box([-4, 7.95, -4], [4, 8, 4], "bulb")]),
  ]),
  // Desk lamp with a bent arm. Materials: * metal, bulb.
  desk_lamp: geo("desk_lamp", [
    bone("base", disc(0, 1, 3, "*")),
    bone("arm", [box([-0.5, 1, 1.5], [0.5, 7, 2.5], "*"), box([-0.5, 6, -1], [0.5, 7, 2.5], "*"), box([-0.5, 7, -1.5], [0.5, 11, -0.5], "*"), box([-0.5, 10, -3], [0.5, 11, -0.5], "*")]),
    bone("head", [box([-2, 8, -6], [2, 11, -2.5], "*"), box([-1.5, 7.9, -5.5], [1.5, 8, -3], "bulb")]),
  ]),
  // Floor lamp, up to 29 px. Materials: * metal, shade, bulb.
  floor_lamp: geo("floor_lamp", [
    bone("base", disc(0, 1, 3.5, "*")),
    bone("pole", [box([-0.5, 1, -0.5], [0.5, 22, 0.5], "*")]),
    bone("shade", [box([-5, 21, -5], [5, 25, 5], "shade"), box([-4, 25, -4], [4, 29, 4], "shade")]),
    bone("bulb", [box([-4.5, 20.95, -4.5], [4.5, 21, 4.5], "bulb")]),
  ]),
  // Arc lamp: heavy base at the back, arcs forward over a couch or table.
  arc_lamp: geo("arc_lamp", [
    bone("base", [box([-3, 0, 2], [3, 2, 8], "*")]),
    bone("arc", [
      box([-0.5, 2, 4.5], [0.5, 24, 5.5], "*"),
      box([-0.5, 24, 2], [0.5, 26, 5.5], "*"),
      box([-0.5, 25.5, -3], [0.5, 27.5, 2], "*"),
      box([-0.5, 25, -8], [0.5, 27, -3], "*"),
      box([-0.5, 22, -11], [0.5, 25.5, -8], "*"),
    ]),
    bone("shade", [box([-3, 20, -13], [3, 22, -7], "*"), box([-4, 18, -14], [4, 20, -6], "*")]),
    bone("bulb", [box([-3.5, 17.95, -13.5], [3.5, 18, -6.5], "bulb")]),
  ]),
  // Wooden tripod floor lamp. Materials: * wood, shade, bulb.
  tripod_lamp: geo("tripod_lamp", [
    bone("legs", [
      box([-5, 0, 2.5], [-4, 7, 3.5], "*"), box([-4, 7, 1.75], [-3, 14, 2.75], "*"), box([-3, 14, 1], [-2, 20, 2], "*"),
      box([4, 0, 2.5], [5, 7, 3.5], "*"), box([3, 7, 1.75], [4, 14, 2.75], "*"), box([2, 14, 1], [3, 20, 2], "*"),
      box([-0.5, 0, -5], [0.5, 7, -4], "*"), box([-0.5, 7, -3.5], [0.5, 14, -2.5], "*"), box([-0.5, 14, -2], [0.5, 20, -1], "*"),
    ]),
    bone("shade", [box([-5, 19, -5], [5, 23, 5], "shade"), box([-4, 23, -4], [4, 27, 4], "shade")]),
    bone("bulb", [box([-4.5, 18.95, -4.5], [4.5, 19, 4.5], "bulb")]),
  ]),

  // ----- plants (more for the Plants group) -----
  fiddle_leaf_fig: geo("fiddle_leaf_fig", [
    bigPot(6, 3.5, "white"),
    bone("trunk", [box([-0.5, 6, -0.5], [0.5, 22, 0.5], "bark")]),
    bone("leaves", [[-3, 10, 0], [3, 13, -1], [-2, 16, 2], [2.5, 18, 1.5], [-2.5, 21, -1.5], [0.5, 24, 0], [2, 21, -3], [-3, 14, -2.5]].map(([x, y, z], i) =>
      box([x - 2, y - 2, z - 0.5], [x + 2, y + 2, z + 0.5], i % 2 ? "leaf" : "green"))),
  ]),
  rubber_plant: geo("rubber_plant", [
    plantPot(5, 3),
    bone("stem", [box([-0.5, 5, -0.5], [0.5, 17, 0.5], "bark")]),
    bone("leaves", [[-2.5, 8, 0], [2.5, 10, 0], [0, 12, -2.5], [0, 14, 2.5], [-2, 16, -1], [1.5, 17.5, 1]].map(([x, y, z]) => box([x - 1.5, y - 2.5, z - 1.5], [x + 1.5, y + 2.5, z + 1.5], "slate"))),
  ]),
  peace_lily: geo("peace_lily", [
    plantPot(5, 3),
    bone("leaves", [box([-5, 5, -1], [5, 9, 1], "leaf"), box([-1, 5, -5], [1, 9, 5], "leaf"), box([-3, 7, -3], [3, 11, 3], "green")]),
    bone("flowers", [[-1.5, -1.5], [2, 0.5], [-0.5, 2.5]].map(([x, z]) => box([x - 0.75, 11, z - 0.5], [x + 0.75, 14, z + 0.5], "white"))),
  ]),
  cactus_plant: geo("cactus_plant", [
    plantPot(5, 3, "pot"),
    bone("cactus", [box([-1.5, 5, -1.5], [1.5, 22, 1.5], "green"), box([1.5, 11, -1], [4, 13, 1], "green"), box([3, 13, -1], [5, 18, 1], "green"), box([-4, 14, -1], [-1.5, 16, 1], "green"), box([-5, 16, -1], [-3, 20, 1], "green"), box([-0.5, 22, -0.5], [0.5, 23, 0.5], "pink")]),
  ]),
  areca_palm: geo("areca_palm", [
    bigPot(6, 3.5, "white"),
    bone("stems", [box([-1, 6, -1], [1, 14, 1], "green")]),
    bone("fronds", [
      box([-8, 14, -1], [-1, 15, 1], "leaf"), box([1, 15, -1], [8, 16, 1], "leaf"), box([-1, 16, -8], [1, 17, -1], "leaf"), box([-1, 13, 1], [1, 14, 8], "leaf"),
      box([-6, 18, -6], [-1, 19, -1], "green"), box([1, 19, 1], [6, 20, 6], "green"), box([-1.5, 17, -1.5], [1.5, 24, 1.5], "leaf"),
    ]),
  ]),

  // ----- indoor trees (big pots, up to 30 px) -----
  olive_tree: geo("olive_tree", [
    bigPot(6, 4, "pot"),
    bone("trunk", [box([-1, 6, -1], [1, 18, 1], "bark"), box([0, 16, -0.5], [3, 20, 0.5], "bark")]),
    bone("canopy", [...canopy(0, 22, 0, 6, "olive"), ...canopy(3, 20, 2, 3, "olive")]),
  ]),
  lemon_tree: geo("lemon_tree", [
    bigPot(6, 4, "white"),
    bone("trunk", [box([-1, 6, -1], [1, 17, 1], "bark")]),
    bone("canopy", canopy(0, 22, 0, 6.5, "leaf")),
    bone("fruit", [[-5, 20, -4], [4, 22, -5], [6, 19, 2], [-2, 25, -6], [-6, 23, 3], [1, 18, -6.5]].map(([x, y, z]) => box([x - 1, y - 1, z - 1], [x + 1, y + 1, z + 1], "yellow"))),
  ]),
  cherry_blossom_tree: geo("cherry_blossom_tree", [
    bigPot(6, 4, "slate"),
    bone("trunk", [box([-1, 6, -1], [1, 16, 1], "bark"), box([-4, 15, -0.5], [-1, 19, 0.5], "bark"), box([1, 16, -0.5], [4, 20, 0.5], "bark")]),
    bone("canopy", [...canopy(-3, 22, 0, 5, "blossom"), ...canopy(3, 23, 1, 5, "pink"), ...canopy(0, 26, -1, 3.5, "blossom")]),
  ]),
  palm_tree: geo("palm_tree", [
    bigPot(6, 4, "pot"),
    bone("trunk", [0, 1, 2, 3, 4].map((i) => box([-1.25 + i * 0.25, 6 + i * 4, -1.25], [1.25 + i * 0.25, 10 + i * 4, 1.25], i % 2 ? "bark" : "brown"))),
    bone("fronds", [
      box([-9, 26, -1], [0, 27, 1], "leaf"), box([2, 26, -1], [11, 27, 1], "leaf"), box([0, 26, -10], [2, 27, 0], "green"), box([0, 26, 2], [2, 27, 11], "green"),
      box([-9, 24, -1], [-7, 26, 1], "leaf"), box([9, 24, -1], [11, 26, 1], "leaf"), box([-1, 26, -1], [3, 28, 3], "leaf"),
    ]),
  ]),
  // Small enough for a table (rests on a coffee table).
  bonsai: geo("bonsai", [
    bone("pot", [box([-4, 0, -2.5], [4, 2, 2.5], "slate"), box([-3.5, 2, -2], [3.5, 2.05, 2], "soil")]),
    bone("trunk", [box([-0.5, 2, -0.5], [0.5, 5, 0.5], "bark"), box([0, 4, -0.5], [2.5, 5, 0.5], "bark"), box([-2.5, 5, -0.5], [0, 6, 0.5], "bark")]),
    bone("canopy", [box([-5, 6, -2], [0, 8, 2], "leaf"), box([1, 5, -1.5], [4.5, 7, 1.5], "green"), box([-2, 8, -1.5], [1.5, 9.5, 1.5], "leaf")]),
  ]),
  money_tree: geo("money_tree", [
    bigPot(6, 3.5, "white"),
    bone("trunk", [box([-1, 6, -0.5], [0, 16, 0.5], "bark"), box([0, 6, -0.5], [1, 16, 0.5], "brown"), box([-0.5, 6, 0], [0.5, 16, 1], "bark")]),
    bone("canopy", [...canopy(0, 21, 0, 5.5, "green"), ...canopy(-2, 19, 2, 3, "leaf"), ...canopy(2, 24, -1, 3, "leaf")]),
  ]),

  // ----- flowers (material "bloom" is the flower colour) -----
  // Roses in a glass vase (blend).
  rose_vase: geo("rose_vase", [
    bone("vase", [box([-1.5, 0, -1.5], [1.5, 6, 1.5], "glass"), box([-1, 6, -1], [1, 7, 1], "glass")]),
    bone("stems", [box([-0.25, 3, -0.25], [0.25, 11, 0.25], "green"), box([-1.5, 7, -0.25], [-1, 10, 0.25], "green"), box([1, 7, -0.25], [1.5, 10, 0.25], "green")]),
    bone("blooms", [[0, 11.5, 0], [-1.75, 10.5, 0.5], [1.75, 10.5, -0.5], [0.5, 10, -1.75], [-0.5, 10, 1.75]].map(([x, y, z]) => box([x - 1, y - 1, z - 1], [x + 1, y + 1, z + 1], "bloom"))),
    bone("leaves", [box([-2, 7.5, -0.25], [2, 8, 0.25], "leaf")]),
  ]),
  // Tulips in a white jug.
  tulip_vase: geo("tulip_vase", [
    bone("vase", [box([-2, 0, -2], [2, 5, 2], "white"), box([-1.5, 5, -1.5], [1.5, 6, 1.5], "white")]),
    bone("stems", [[-1.5, 0], [1.5, 0.5], [0, -1.5], [0, 1.5], [0.5, 0]].map(([x, z]) => box([x - 0.25, 6, z - 0.25], [x + 0.25, 11, z + 0.25], "green"))),
    bone("blooms", [[-1.5, 0, 11], [1.5, 0.5, 12], [0, -1.5, 10.5], [0, 1.5, 11.5], [0.5, 0, 13]].map(([x, z, y]) => box([x - 0.75, y, z - 0.75], [x + 0.75, y + 2, z + 0.75], "bloom"))),
    bone("leaves", [box([-2.5, 6, -0.25], [2.5, 8, 0.25], "leaf")]),
  ]),
  // Hydrangea: big round flower heads in a bowl.
  hydrangea: geo("hydrangea", [
    bone("bowl", [box([-3, 0, -3], [3, 4, 3], "white")]),
    bone("leaves", [box([-4, 4, -1.5], [4, 5.5, 1.5], "leaf"), box([-1.5, 4, -4], [1.5, 5.5, 4], "leaf")]),
    bone("blooms", [[-2, 7, -1], [2, 7.5, 1], [0, 9, 0], [-0.5, 7, 2.5], [1, 7, -2.5]].map(([x, y, z]) => box([x - 2, y - 1.75, z - 2], [x + 2, y + 1.75, z + 2], "bloom"))),
  ]),
  sunflower_vase: geo("sunflower_vase", [
    bone("vase", [box([-2, 0, -2], [2, 7, 2], "pot")]),
    bone("stems", [box([-0.25, 7, -0.25], [0.25, 15, 0.25], "green"), box([-2.5, 7, -0.25], [-2, 13, 0.25], "green"), box([2, 7, -0.25], [2.5, 12, 0.25], "green")]),
    bone("blooms", [[0, 15, -0.5], [-2.25, 13, -0.5], [2.25, 12, -0.5]].map(([x, y, z]) => box([x - 2, y - 2, z - 0.5], [x + 2, y + 2, z], "yellow"))),
    bone("centres", [[0, 15], [-2.25, 13], [2.25, 12]].map(([x, y]) => box([x - 0.75, y - 0.75, -1.25], [x + 0.75, y + 0.75, -1], "brown"))),
  ]),
  lavender_pot: geo("lavender_pot", [
    bone("pot", [box([-3, 0, -2], [3, 4, 2], "white")]),
    bone("stems", [-2.25, -1.25, -0.25, 0.75, 1.75].map((x, i) => box([x, 4, -0.25 + (i % 2) - 0.5], [x + 0.5, 9 + (i % 3), 0.25 + (i % 2) - 0.5], "green"))),
    bone("blooms", [-2.25, -1.25, -0.25, 0.75, 1.75].map((x, i) => box([x - 0.25, 9 + (i % 3), -0.5 + (i % 2) - 0.5], [x + 0.75, 12 + (i % 3), 0.5 + (i % 2) - 0.5], "lavender"))),
  ]),
  daisy_pot: geo("daisy_pot", [
    plantPot(4, 2.5),
    bone("leaves", [box([-3, 4, -3], [3, 6, 3], "leaf")]),
    bone("blooms", [[-1.5, 7, -1], [1.5, 6.5, 1], [0, 7.5, 1.5], [1, 7, -2], [-2, 6.5, 1.5]].map(([x, y, z]) => box([x - 1, y, z - 1], [x + 1, y + 0.5, z + 1], "white"))),
    bone("centres", [[-1.5, 7, -1], [1.5, 6.5, 1], [0, 7.5, 1.5], [1, 7, -2], [-2, 6.5, 1.5]].map(([x, y, z]) => box([x - 0.4, y + 0.5, z - 0.4], [x + 0.4, y + 0.75, z + 0.4], "yellow"))),
  ]),
  // Mixed bouquet in a glass vase (blend).
  bouquet: geo("bouquet", [
    bone("vase", [box([-2, 0, -2], [2, 7, 2], "glass")]),
    bone("stems", [box([-1.5, 5, -1.5], [1.5, 10, 1.5], "green")]),
    bone("blooms", [[-2, 11, 0, "red"], [2, 11, 0.5, "yellow"], [0, 12.5, 0, "pink"], [0.5, 10.5, -2, "blue"], [-0.5, 10.5, 2, "orange"], [-2.25, 9.5, -1.75, "white"], [2, 9.5, 2, "purple"]].map(([x, y, z, m]) => box([x - 1.25, y - 1.25, z - 1.25], [x + 1.25, y + 1.25, z + 1.25], m))),
  ]),

  // ----- pillows and blankets -----
  // Throw pillow leaning at the back (against a couch back when it rests on the seat).
  pillow: geo("pillow", [
    bone("pillow", [box([-3.75, 0, 2], [3.75, 7.5, 3.5], "*"), box([-3.25, 0.5, 1.25], [3.25, 7, 4], "*")]),
  ]),
  // Folded blanket (on the floor or a table).
  blanket: geo("blanket", [
    bone("folds", [box([-5, 0, -4], [5, 1.5, 4], "*"), box([-4.75, 1.5, -3.75], [4.75, 3, 3.75], "*"), box([-4.5, 3, -3.5], [4.5, 4, 3.5], "*")]),
  ]),
  // Blanket thrown over a couch seat (the furn:low look): over the seat, down
  // the front, a corner up the back cushion. Already 9 px low.
  blanket_draped: geo("blanket_draped", [
    bone("throw", [
      box([-7, -9, -7.5], [2, -8.5, 4], "*"),
      box([-7, -13.75, -8], [2, -8.5, -7.5], "*"),
      box([-7, -8.5, 3.5], [-1, -3, 4], "*"),
      box([-7.5, -9, -7.5], [-7, -6, 4], "*"),
    ]),
  ]),
});
// "_low" copies for pieces that rest on a couch seat or coffee table: the same
// cubes 9 px lower (UVs unchanged), bounds moved down too.
export const LOW_MODELS = ["table_lamp", "desk_lamp", "rose_vase", "tulip_vase", "hydrangea", "sunflower_vase", "lavender_pot", "daisy_pot", "bouquet", "bonsai", "pillow"];
for (const id of LOW_MODELS) {
  const g = structuredClone(models[id]);
  const d = g["minecraft:geometry"][0];
  d.description.identifier = `geometry.furn_${id}_low`;
  d.description.visible_bounds_offset = [0, 0.25, 0];
  for (const b of d.bones) for (const c of b.cubes) c.origin[1] = r(c.origin[1] - 9);
  models[`${id}_low`] = g;
}
// A rotated block's model must reach into its own block on every axis
// ("not included within the unit cube on axis y"), and no cube may go below
// -14 px. Models that sit wholly below the block get a speck (0.05 px, too
// small to see) at the block's floor.
for (const id of [...LOW_MODELS.map((m) => `${m}_low`), "blanket_draped"]) {
  const d = models[id]["minecraft:geometry"][0];
  const top = Math.max(...d.bones.flatMap((b) => b.cubes.map((c) => c.origin[1] + c.size[1])));
  if (top <= 0) d.bones.push(bone("anchor", [box([-0.025, 0, 6], [0.025, 0.05, 6.05], "*")]));
  if (id === "blanket_draped") d.description.visible_bounds_offset = [0, 0.25, 0];
}
// ===== Bedroom (2026-12-21): beds, nightstands, dressers, wardrobes, clothes racks =====
// Beds are multi-blocks lying down: cell k = 0 is the foot (where the player
// placed it), k = 1 the head, further from the player (+z in the model).
// Double beds are 2 wide: column 0 is on the viewer's left (-x side outside).
// Materials: * frame, mattress, bedding, sheet, pillow.
function bedCell(part, sides = "both", y0 = 0, posts = 0) {
  const L = sides !== "right", R = sides !== "left";
  const x0 = L ? -7.5 : -8, x1 = R ? 7.5 : 8;
  const foot = part === "foot";
  const cubes = { frame: [], mattress: [], bedding: [], pillow: [] };
  const y = (v) => v + y0;
  // frame rails and legs
  cubes.frame.push(box([x0 - (L ? 0.5 : 0), y(2), foot ? -8 : -8], [x1 + (R ? 0.5 : 0), y(5), foot ? 8 : 7], "*"));
  for (const [x, on] of [[-8, L], [7, R]]) if (on) {
    const z = foot ? -8 : 7;
    cubes.frame.push(box([x, y(0), z], [x + 1, y(posts || (foot ? 9 : 16)), z + 1], "*"));
  }
  if (foot) cubes.frame.push(box([x0, y(5), -8], [x1, y(8), -7.5], "*"));
  else cubes.frame.push(box([x0, y(5), 7], [x1, y(15), 8], "*"));
  // mattress and bedding
  cubes.mattress.push(box([x0, y(5), foot ? -7.5 : -8], [x1, y(8), foot ? 8 : 7], "mattress"));
  if (foot) {
    cubes.bedding.push(box([x0 - (L ? 0.25 : 0), y(8), -7.5], [x1 + (R ? 0.25 : 0), y(9), 8], "bedding"));
    if (L) cubes.bedding.push(box([-7.75, y(5), -7.5], [-7.5, y(8), 8], "bedding"));
    if (R) cubes.bedding.push(box([7.5, y(5), -7.5], [7.75, y(8), 8], "bedding"));
  } else {
    cubes.bedding.push(box([x0 - (L ? 0.25 : 0), y(8), -8], [x1 + (R ? 0.25 : 0), y(9), -1], "bedding"));
    cubes.bedding.push(box([x0 - (L ? 0.25 : 0), y(9), -2], [x1 + (R ? 0.25 : 0), y(9.5), -0.5], "sheet"));
    if (L) cubes.bedding.push(box([-7.75, y(5), -8], [-7.5, y(8), -1], "bedding"));
    if (R) cubes.bedding.push(box([7.5, y(5), -8], [7.75, y(8), -1], "bedding"));
    const px0 = L && R ? -5 : L ? -5 : -3, px1 = L && R ? 5 : L ? 3 : 5;
    cubes.pillow.push(box([px0, y(8), 1.5], [px1, y(10.5), 6], "pillow"));
  }
  return Object.entries(cubes).filter(([, c]) => c.length).map(([n, c]) => bone(n, c));
}
// Bunk bed top bunk: on posts that come up from the bed below; a rail on the
// right, a ladder at the front left of the foot.
function bunkTop(part) {
  const bones = bedCell(part, "both", 0, 12).map((b) => ({ ...b, cubes: b.cubes.map((c) => ({ ...c, origin: [c.origin[0], r(c.origin[1] - 2), c.origin[2]] })) }));
  const foot = part === "foot";
  bones.push(bone("rail", [box([7, 7, foot ? -7 : -8], [7.75, 8, foot ? 8 : 7], "*"), box([7, 3, foot ? 0 : -1], [7.75, 7, foot ? 1 : 0], "*")]));
  if (foot) bones.push(bone("ladder", [box([-6.5, 0, -8.75], [-5.5, 7, -8], "*"), box([-2.5, 0, -8.75], [-1.5, 7, -8], "*"), ...[1.5, 4.5].map((yy) => box([-5.5, yy, -8.75], [-2.5, yy + 0.75, -8.25], "*"))]));
  return bones;
}
function bunkBottom(part) {
  const bones = bedCell(part, "both", 0, 16);
  if (part === "foot") bones.push(bone("ladder", [box([-6.5, 0, -8.75], [-5.5, 16, -8], "*"), box([-2.5, 0, -8.75], [-1.5, 16, -8], "*"), ...[3, 7, 11, 15].map((yy) => box([-5.5, yy, -8.75], [-2.5, yy + 0.75, -8.25], "*"))]));
  return bones;
}
// Garments hang from a rail running left-right (x), each one thin in x.
// sets: [[x, top, length, width, material], ...]
const garments = (rail, list) => list.map(([x, len, w, m]) => box([x - 0.4, rail - len, -w / 2], [x + 0.4, rail - 0.5, w / 2], m));
const hangers = (rail, xs) => xs.map((x) => box([x - 0.15, rail - 1, -1.5], [x + 0.15, rail - 0.5, 1.5], "metal"));
Object.assign(models, {
  single_bed_foot: geo("single_bed_foot", bedCell("foot")),
  single_bed_head: geo("single_bed_head", bedCell("head")),
  double_bed_foot_left: geo("double_bed_foot_left", bedCell("foot", "left")),
  double_bed_foot_right: geo("double_bed_foot_right", bedCell("foot", "right")),
  double_bed_head_left: geo("double_bed_head_left", bedCell("head", "left")),
  double_bed_head_right: geo("double_bed_head_right", bedCell("head", "right")),
  bunk_bed_bottom_foot: geo("bunk_bed_bottom_foot", bunkBottom("foot")),
  bunk_bed_bottom_head: geo("bunk_bed_bottom_head", bunkBottom("head")),
  bunk_bed_top_foot: geo("bunk_bed_top_foot", bunkTop("foot")),
  bunk_bed_top_head: geo("bunk_bed_top_head", bunkTop("head")),

  // Nightstand: drawer on top, open shelf below. The drawer slides out when
  // open (furn:open). Materials: * wood, inside, metal (knob).
  nightstand: geo("nightstand", [
    bone("body", [box([-7, 1, 6], [7, 15, 7], "*"), box([-7, 1, -7], [-6, 15, 6], "*"), box([6, 1, -7], [7, 15, 6], "*"), box([-6, 1, -6], [6, 2, 6], "inside"), box([-6, 9, -6], [6, 9.5, 6], "inside"), box([-7.5, 15, -7.5], [7.5, 16, 7.5], "*")]),
    bone("legs", legs(6, 6, 1, "*", 1)),
    bone("drawer", [box([-6, 10, -7], [6, 14.5, -6], "*"), box([-1, 11.75, -7.75], [1, 12.75, -7], "metal")]),
    bone("drawer_open", [box([-6, 10, -13], [6, 14.5, -12], "*"), box([-1, 11.75, -13.75], [1, 12.75, -13], "metal"), box([-6, 10, -12], [-5.5, 13.5, -1], "inside"), box([5.5, 10, -12], [6, 13.5, -1], "inside"), box([-5.5, 10, -12], [5.5, 10.5, -1], "inside")]),
  ]),
  // Dresser: three drawers; the top one slides out (furn:open).
  dresser: geo("dresser", [
    bone("body", [box([-8, 1, -7], [8, 15, 8], "*"), box([-8, 15, -7.5], [8, 16, 8], "*")]),
    bone("legs", legs(6.5, 6, 1, "*", 1.5)),
    bone("drawers", [1.5, 6].map((y) => [box([-7.5, y, -7.5], [7.5, y + 4, -7], "*"), box([-5, y + 1.5, -8], [-3, y + 2.5, -7.5], "metal"), box([3, y + 1.5, -8], [5, y + 2.5, -7.5], "metal")]).flat()),
    bone("drawer", [box([-7.5, 10.5, -7.5], [7.5, 14.5, -7], "*"), box([-5, 12, -8], [-3, 13, -7.5], "metal"), box([3, 12, -8], [5, 13, -7.5], "metal")]),
    bone("drawer_open", [
      box([-7.5, 10.5, -13.5], [7.5, 14.5, -13], "*"), box([-5, 12, -14], [-3, 13, -13.5], "metal"), box([3, 12, -14], [5, 13, -13.5], "metal"),
      box([-7, 10.5, -13], [-6.5, 14, -7], "inside"), box([6.5, 10.5, -13], [7, 14, -7], "inside"), box([-6.5, 10.5, -13], [6.5, 11, -7], "inside"),
      box([-6, 11, -12], [-1, 12.5, -8], "clothes_a"), box([0, 11, -12], [5.5, 12, -8.5], "clothes_b"),
    ]),
  ]),
  // Wardrobe: 1 wide x 2 high (furn:cell 0 bottom, like the fridge), two
  // doors that swing open at the sides; clothes hang inside the top half
  // down into the bottom half. Materials: * wood, inside, metal, clothes_a..c, shoes.
  wardrobe_bottom: geo("wardrobe_bottom", [
    bone("body", [box([-8, 0, 7], [8, 16, 8], "*"), box([-8, 0, -7], [-7, 16, 7], "*"), box([7, 0, -7], [8, 16, 7], "*"), box([-7, 0, -7], [7, 2, 7], "*")]),
    bone("inside", [box([-7, 2, 6.9], [7, 16, 7], "inside"), box([-6, 2, -3], [-4, 3, 2], "shoes"), box([-3, 2, -3], [-1, 3, 2], "shoes"), box([2, 2, -2], [5, 6, 3], "clothes_c")]),
    // The lower ends of the clothes hanging from the rail in the top half (rail at 27.5 here).
    bone("clothes", garments(27.5, [[-5.5, 14, 7, "clothes_a"], [-3.5, 18, 6, "clothes_b"], [-1.5, 12.5, 7, "clothes_c"], [0.5, 16, 6, "clothes_a"], [2.5, 13, 7, "clothes_b"], [4.5, 19, 6, "clothes_c"]]).map((c) => ({ ...c, size: [c.size[0], r(16 - c.origin[1]), c.size[2]] }))),
    bone("door", [box([-8, 0, -8], [0, 16, -7], "*"), box([0, 0, -8], [8, 16, -7], "*"), box([-1.5, 8, -8.75], [-0.5, 14, -8], "metal"), box([0.5, 8, -8.75], [1.5, 14, -8], "metal")]),
    bone("door_open", [box([-9, 0, -16], [-8, 16, -8], "*"), box([8, 0, -16], [9, 16, -8], "*"), box([-9.75, 8, -15], [-9, 14, -14], "metal"), box([9, 8, -15], [9.75, 14, -14], "metal")]),
  ]),
  wardrobe_top: geo("wardrobe_top", [
    bone("body", [box([-8, 0, 7], [8, 16, 8], "*"), box([-8, 0, -7], [-7, 16, 7], "*"), box([7, 0, -7], [8, 16, 7], "*"), box([-8, 15, -8], [8, 16, 8], "*")]),
    bone("inside", [box([-7, 0, 6.9], [7, 15, 7], "inside"), box([-7, 11, -0.25], [7, 11.5, 0.25], "metal"), box([-6, 13, -5], [6, 13.5, 6], "inside"), box([-5, 13.5, -4], [0, 15, 5], "clothes_b")]),
    bone("clothes", [...hangers(11.5, [-5.5, -3.5, -1.5, 0.5, 2.5, 4.5]), ...garments(8, [[-5.5, 6, 7, "clothes_a"], [-3.5, 6, 6, "clothes_b"], [-1.5, 6, 7, "clothes_c"], [0.5, 6, 6, "clothes_a"], [2.5, 6, 7, "clothes_b"], [4.5, 6, 6, "clothes_c"]]).map((c) => ({ ...c, origin: [c.origin[0], 0, c.origin[2]], size: [c.size[0], 11, c.size[2]] }))]),
    bone("door", [box([-8, 0, -8], [0, 15, -7], "*"), box([0, 0, -8], [8, 15, -7], "*")]),
    bone("door_open", [box([-9, 0, -16], [-8, 15, -8], "*"), box([8, 0, -16], [9, 15, -8], "*")]),
  ]),
  // Clothes rack: two uprights and a rail at 25 px; tap cycles what hangs on
  // it (furn:clothes 0 shirts, 1 dresses, 2 jackets, 3 empty).
  // Materials: * metal frame, metal, clothes_a..c.
  clothes_rack: geo("clothes_rack", [
    bone("frame", [box([-8, 0, -3], [-7, 1, 3], "*"), box([7, 0, -3], [8, 1, 3], "*"), box([-8, 1, -0.5], [-7, 25, 0.5], "*"), box([7, 1, -0.5], [8, 25, 0.5], "*"), box([-8, 25, -0.5], [8, 26, 0.5], "*")]),
    bone("hangers", hangers(25, [-5.5, -3.5, -1.5, 0.5, 2.5, 4.5])),
    bone("shirts", garments(24, [[-5.5, 8, 7, "clothes_a"], [-3.5, 8, 7, "clothes_b"], [-1.5, 8, 7, "clothes_c"], [0.5, 8, 7, "clothes_a"], [2.5, 8, 7, "clothes_b"], [4.5, 8, 7, "clothes_c"]])),
    bone("dresses", garments(24, [[-5.5, 16, 6, "clothes_c"], [-3.5, 15, 7, "clothes_a"], [-1.5, 17, 6, "clothes_b"], [0.5, 15, 7, "clothes_c"], [2.5, 16, 6, "clothes_a"], [4.5, 17, 7, "clothes_b"]])),
    bone("jackets", garments(24, [[-5.5, 11, 8, "clothes_b"], [-3.5, 12, 8, "clothes_c"], [-1.5, 11, 8, "clothes_a"], [0.5, 12, 8, "clothes_b"], [2.5, 11, 8, "clothes_c"], [4.5, 12, 8, "clothes_a"]])),
  ]),
});

// ===== Fireplaces (2026-12-21): 2 x 2 fireplaces and a 1 x 2 wood stove =====
// Built in "global" pixels (X 0..16*w from the viewer's left to right, Y 0..16*h)
// and cut into cells in furn:cell order (row by row, left to right; see
// bigTvCells in main.ts). The back (+z) goes against the wall.
// Bones in every cell (some empty, so bone_visibility always finds them): body, logs, fire.
// Materials: * surround, hearth, mantel, inside (soot), log, flame, metal.
function cutCells(parts, w, h) {
  const cells = [];
  for (let rr = 0; rr < h; rr++) for (let c = 0; c < w; c++) {
    const bones = [];
    for (const [name, list] of Object.entries(parts)) {
      const cubes = [];
      for (const [f, t, m] of list) {
        const x0 = Math.max(f[0], c * 16), x1 = Math.min(t[0], c * 16 + 16);
        const y0 = Math.max(f[1], rr * 16), y1 = Math.min(t[1], rr * 16 + 16);
        if (x1 - x0 <= 0 || y1 - y0 <= 0) continue;
        cubes.push(box([x0 - c * 16 - 8, y0 - rr * 16, f[2]], [x1 - c * 16 - 8, y1 - rr * 16, t[2]], m));
      }
      bones.push(bone(name, cubes));
    }
    cells.push(bones);
  }
  return cells;
}
// Blocky flames: [x0, x1, height] standing on y0, between z0 and z1.
const flames = (list, y0, z0, z1) => list.map(([x0, x1, fh]) => [[x0, y0, z0], [x1, y0 + fh, z1], "flame"]);
const FIREPLACE = cutCells({
  body: [
    [[0, 0, -6], [32, 1, 8], "hearth"],
    [[2, 1, 0], [9, 14, 8], "*"], [[23, 1, 0], [30, 14, 8], "*"], [[9, 10, 0], [23, 14, 8], "*"],
    [[9, 1, 6], [23, 10, 8], "inside"], [[9, 1, 0.5], [9.5, 10, 6], "inside"], [[22.5, 1, 0.5], [23, 10, 6], "inside"], [[9.5, 9.5, 0.5], [22.5, 10, 6], "inside"],
    [[0, 14, -2], [32, 16, 8], "mantel"],
    [[4, 16, 2], [28, 32, 8], "*"],
    [[5, 16, -1], [6.5, 19.5, 0.5], "candle"], [[7.5, 16, -1], [9, 18, 0.5], "candle"], [[24, 16, -1.5], [27, 20, 0.5], "metal"],
  ],
  logs: [[[10, 1, 2], [22, 2.5, 4.5], "log"], [[11.5, 2.5, 2.5], [20.5, 4, 5], "log"]],
  fire: [[[10, 1, 1], [22, 1.25, 5.5], "flame"], ...flames([[11, 13, 6], [13, 15, 8], [15, 17.5, 9], [17.5, 19.5, 7.5], [19.5, 21, 5]], 2.5, 2.5, 4.5)],
}, 2, 2);
const WOOD_STOVE = cutCells({
  body: [
    ...[[3, -4], [11.5, -4], [3, 5], [11.5, 5]].map(([x, z]) => [[x, 0, z], [x + 1.5, 2, z + 1.5], "*"]),
    [[3, 2, -4], [13, 3, 6.5], "*"], [[3, 3, -4], [4, 11, 6.5], "*"], [[12, 3, -4], [13, 11, 6.5], "*"], [[4, 3, 5.5], [12, 11, 6.5], "*"],
    [[4, 3, -4], [12, 4, -3], "*"], [[4, 9, -4], [12, 11, -3], "*"], [[4, 4, -4], [5, 9, -3], "*"], [[11, 4, -4], [12, 9, -3], "*"],
    [[4, 3, -3], [12, 3.25, 5.5], "inside"], [[4, 4, 5], [12, 9, 5.5], "inside"], [[4.25, 8.75, -3], [11.75, 9, 5], "inside"],
    [[2.5, 11, -4.5], [13.5, 12, 7], "*"], [[11.5, 6, -4.75], [12.75, 7, -4], "metal"],
    [[6.5, 12, 1], [9.5, 32, 4], "*"], [[6, 30, 0.5], [10, 32, 4.5], "*"],
  ],
  logs: [[[5.5, 3.25, -1], [10.5, 4.5, 3], "log"]],
  fire: [[[5, 3.25, -2], [11, 3.5, 4], "flame"], ...flames([[5.5, 7, 3], [7, 9, 4.5], [9, 10.5, 2.5]], 4.5, -0.5, 2.5)],
}, 1, 2);
Object.assign(models, {
  fireplace_bottom_left: geo("fireplace_bottom_left", FIREPLACE[0]),
  fireplace_bottom_right: geo("fireplace_bottom_right", FIREPLACE[1]),
  fireplace_top_left: geo("fireplace_top_left", FIREPLACE[2]),
  fireplace_top_right: geo("fireplace_top_right", FIREPLACE[3]),
  wood_stove_bottom: geo("wood_stove_bottom", WOOD_STOVE[0]),
  wood_stove_top: geo("wood_stove_top", WOOD_STOVE[1]),
});

const WIDE_CHIMNEY = cutCells({
  body: [[[8, 0, -5], [24, 16, 5], "*"], [[10, 16, -3.5], [22, 16.05, 3.5], "inside"]],
  crown: [[[7, 12, -6], [25, 14, 6], "*"], [[7.5, 14, -5.5], [10, 15, 5.5], "*"], [[22, 14, -5.5], [24.5, 15, 5.5], "*"], [[10, 14, -5.5], [22, 15, -3.5], "*"], [[10, 14, 3.5], [22, 15, 5.5], "*"]],
}, 2, 1);
// Bone "base" (shown by furn:roof = 1, when the block below is a sloped roof, stairs or a bottom slab):
// the stack goes on down into the block below, so it comes up out of the slope instead of floating
// above it. Its bottom is flat and hidden inside the roof; as deep as the 30 px model limit allows
// (the masonry stack's top is at 16.05, the pipe's rain cap at 20).
const WIDE_CHIMNEY_BASE = -13.95;
const PIPE_CHIMNEY_BASE = -10;
// A cube in the block below (y < 0): its UVs are laid out as if it were in that block, so they stay
// inside the 16 px texture (past it they would show the next texture in the atlas).
function boxBelow(from, to, mat) {
  const b = box([from[0], from[1] + 16, from[2]], [to[0], to[1] + 16, to[2]], mat);
  b.origin[1] = r(b.origin[1] - 16);
  return b;
}
// Roof chimneys (stack them; the top one shows its crown / rain cap: bone "crown",
// hidden by furn:under = 1). Materials: * stack, inside (soot flue), metal.
Object.assign(models, {
  // Masonry chimneys are 2 wide like the fireplaces (16 px stack centred on the seam), cut in two cells.
  chimney_left: geo("chimney_left", [...WIDE_CHIMNEY[0], bone("base", [boxBelow([0, WIDE_CHIMNEY_BASE, -5], [8, 0, 5], "*")])]),
  chimney_right: geo("chimney_right", [...WIDE_CHIMNEY[1], bone("base", [boxBelow([-8, WIDE_CHIMNEY_BASE, -5], [0, 0, 5], "*")])]),
  chimney_pipe: geo("chimney_pipe", [
    bone("base", [boxBelow([-2, PIPE_CHIMNEY_BASE, -2], [2, 0, 2], "*")]),
    bone("body", [box([-2, 0, -2], [2, 16, 2], "*"), box([-1.5, 16, -1.5], [1.5, 16.05, 1.5], "inside")]),
    bone("crown", [box([-2.5, 9, -2.5], [2.5, 10, 2.5], "*"), ...[[-2, -2], [1.5, -2], [-2, 1.5], [1.5, 1.5]].map(([x, z]) => box([x, 16, z], [x + 0.5, 18, z + 0.5], "metal")), box([-3.5, 18, -3.5], [3.5, 19, 3.5], "*"), box([-2.5, 19, -2.5], [2.5, 20, 2.5], "*")]),
  ]),
});

// ===== Bricks, stairs and roofs (2026-12-21) matching the fireplaces =====
// Stairs: low step at the front (-z, towards the player), high step at the back.
// Roof: a brick triangle rising from the front edge to the back top, covered by
// a 1 px stepped slope of "shingles" (no rotated cubes, so it can't tilt the wrong way).
Object.assign(models, {
  masonry_stairs: geo("masonry_stairs", [bone("body", [box([-8, 0, -8], [8, 8, 8], "*"), box([-8, 8, 0], [8, 16, 8], "*")])]),
  masonry_roof: geo("masonry_roof", [
    bone("body", Array.from({ length: 15 }, (_, j) => box([-8, j, -7.5 + j], [8, j + 1, 8], "*"))),
    bone("shingles", [...Array.from({ length: 16 }, (_, i) => box([-8.5, i, -8.5 + i], [8.5, i + 1.5, -7.5 + i], "shingles")), box([-8.5, 15, 7.5], [8.5, 16.5, 8], "shingles")]),
  ]),
  // Roof block: a full block with the same shingle layer on top (15 to 16.5 px, like the roof's ridge),
  // for flat stretches between and beside the roof pieces.
  masonry_roof_block: geo("masonry_roof_block", [bone("body", [box([-8, 0, -8], [8, 15, 8], "*")]), bone("shingles", [box([-8, 15, -8], [8, 16.5, 8], "shingles")])]),
});

// ===== Windows (2026-12-21): vinyl, wood, metal =====
// A pane in the middle of the block (z -1..1), like the bathroom window; sill at the front.
// Built in global pixels and cut into cells (see cutCells). Materials: * frame, glass.
// window (1x1) and tall_window (1x2): the lower sash slides up behind the upper one
// (bones lower / lower_open). wide_window (2x1): the left pane slides behind the right
// one (sash / sash_open). picture_window (2x2): one fixed pane.
function windowFrame(W, H) {
  return [
    [[0, 0, -1], [W, 1.5, 1], "*"], [[0, H - 1.5, -1], [W, H, 1], "*"],
    [[0, 1.5, -1], [1.5, H - 1.5, 1], "*"], [[W - 1.5, 1.5, -1], [W, H - 1.5, 1], "*"],
    [[0, 0, -2.5], [W, 0.75, -1], "*"],
  ];
}
function hungWindow(H) {
  const mid = H / 2;
  return {
    frame: [...windowFrame(16, H), [[1.5, mid - 0.5, -0.75], [14.5, mid + 0.5, 0.75], "*"], [[1.5, mid + 0.5, -0.25], [14.5, H - 1.5, 0.25], "glass"]],
    lower: [[[1.5, 1.5, -0.25], [14.5, mid - 0.5, 0.25], "glass"]],
    lower_open: [[[1.5, mid + 0.5, 0.3], [14.5, H - 1.5, 0.7], "glass"], [[1.5, mid + 0.5, 0.3], [14.5, mid + 1.25, 0.75], "*"]],
  };
}
const WIDE_WINDOW = {
  frame: [...windowFrame(32, 16), [[15.25, 1.5, -0.75], [16.75, 14.5, 0.75], "*"], [[16.75, 1.5, 0.3], [30.5, 14.5, 0.7], "glass"]],
  sash: [[[1.5, 1.5, -0.7], [15.25, 14.5, -0.3], "glass"]],
  sash_open: [[[16.75, 1.5, -0.7], [30.5, 14.5, -0.3], "glass"], [[16.75, 1.5, -0.75], [17.5, 14.5, -0.25], "*"]],
};
const PICTURE_WINDOW = { frame: windowFrame(32, 32), glass: [[[1.5, 1.5, -0.25], [30.5, 30.5, 0.25], "glass"]] };
{
  const one = cutCells(hungWindow(16), 1, 1), tall = cutCells(hungWindow(32), 1, 2), wide = cutCells(WIDE_WINDOW, 2, 1), pic = cutCells(PICTURE_WINDOW, 2, 2);
  Object.assign(models, {
    window: geo("window", one[0]),
    tall_window_bottom: geo("tall_window_bottom", tall[0]), tall_window_top: geo("tall_window_top", tall[1]),
    wide_window_left: geo("wide_window_left", wide[0]), wide_window_right: geo("wide_window_right", wide[1]),
    picture_window_bottom_left: geo("picture_window_bottom_left", pic[0]), picture_window_bottom_right: geo("picture_window_bottom_right", pic[1]),
    picture_window_top_left: geo("picture_window_top_left", pic[2]), picture_window_top_right: geo("picture_window_top_right", pic[3]),
  });
}

// ===== Front doors (2026-12-21): 1 x 2, swing open into the house =====
// Leaf in the middle of the block (z -1.5..1.5), global X 0..16, Y 0..32; hinge on
// the viewer's left (X 0). door_open = the same cubes turned 90 degrees about the
// hinge, swinging away from the player (+z, inside). Materials: * leaf, glass, metal.
function doorParts(style) {
  const leaf = [], deco = [];
  const L = (x0, y0, x1, y1) => leaf.push([[x0, y0, -1.5], [x1, y1, 1.5], "*"]);
  if (style === "classic") {
    L(0, 0, 16, 32);
    for (const [x0, x1] of [[2.5, 7], [9, 13.5]]) for (const [y0, y1] of [[2, 11], [13, 21], [23, 30]]) {
      deco.push([[x0, y0, -2], [x1, y1, -1.5], "*"], [[x0, y0, 1.5], [x1, y1, 2], "*"]);
    }
    deco.push([[13, 15, -2.75], [14.5, 16.5, -1.5], "metal"], [[13, 15, 1.5], [14.5, 16.5, 2.75], "metal"]);
  } else if (style === "glass") {
    L(0, 0, 16, 22); L(0, 29, 16, 32); L(0, 22, 3, 29); L(13, 22, 16, 29);
    deco.push([[3, 22, -0.25], [13, 29, 0.25], "glass"], [[7.5, 22, -0.5], [8.5, 29, 0.5], "*"], [[3, 25, -0.5], [13, 26, 0.5], "*"]);
    for (const [y0, y1] of [[3, 10], [12, 20]]) deco.push([[3, y0, -2], [13, y1, -1.5], "*"], [[3, y0, 1.5], [13, y1, 2], "*"]);
    deco.push([[13, 15, -2.75], [14.5, 16.5, -1.5], "metal"], [[13, 15, 1.5], [14.5, 16.5, 2.75], "metal"]);
  } else {
    L(0, 0, 16, 4); L(0, 28, 16, 32); L(0, 4, 3, 28); L(6, 4, 16, 28);
    deco.push([[3, 4, -0.25], [6, 28, 0.25], "glass"]);
    for (const z of [[-3.5, -3], [3, 3.5]]) deco.push([[12.5, 9, z[0]], [13.5, 23, z[1]], "metal"]);
    deco.push([[12.5, 10, -3], [13.5, 11, -1.5], "metal"], [[12.5, 21, -3], [13.5, 22, -1.5], "metal"], [[12.5, 10, 1.5], [13.5, 11, 3], "metal"], [[12.5, 21, 1.5], [13.5, 22, 3], "metal"]);
  }
  const closed = [...leaf, ...deco];
  // Turn about the hinge (X 0): X' = 3.5 - z (handles stay inside the cell), z' = X.
  const open = closed.map(([f, t, m]) => [[3.5 - t[2], f[1], f[0]], [3.5 - f[2], t[1], t[0]], m]);
  return { door: closed, door_open: open };
}
for (const style of ["classic", "glass", "modern"]) {
  const [bottom, top] = cutCells(doorParts(style), 1, 2);
  models[`front_door_${style}_bottom`] = geo(`front_door_${style}_bottom`, bottom);
  models[`front_door_${style}_top`] = geo(`front_door_${style}_top`, top);
}

// ===== Garage door (2026-12-28): 3 x 2, rolls up under the top =====
// Panel in the middle of the block (z -1..1), global X 0..48, Y 0..32, four 8 px sections:
// three of raised panels (front and back), the top one a row of windows. door_open = the
// panel rolled up into a strip at the very top (Y 29..32, above a player's head and a car's
// roof), so the doorway is clear. Materials: * panel, glass, metal (handle), seal (bottom edge).
function garageDoorParts() {
  const door = [[[0, 0.75, -1], [48, 32, 1], "*"], [[0, 0, -1.25], [48, 0.75, 1.25], "seal"]];
  for (let s = 0; s < 4; s++) for (let c = 0; c < 4; c++) {
    const x0 = c * 12 + 1.5, x1 = c * 12 + 10.5, y0 = s * 8 + 1.5, y1 = s * 8 + 6.5;
    if (s === 3) door.push([[x0, y0, -1.25], [x1, y1, 1.25], "glass"]);
    else door.push([[x0, y0, -1.5], [x1, y1, -1], "*"], [[x0, y0, 1], [x1, y1, 1.5], "*"]);
  }
  door.push([[20, 2, -2], [28, 3, -1], "metal"]);
  const door_open = [
    [[0, 29.75, -2], [48, 32, 2], "*"],
    [[0, 29, -2.25], [48, 29.75, 2.25], "seal"],
    [[20, 30.25, -2.75], [28, 31.25, -2], "metal"],
  ];
  return { door, door_open };
}
{
  const cells = cutCells(garageDoorParts(), 3, 2);
  for (const [i, name] of ["bottom_left", "bottom_middle", "bottom_right", "top_left", "top_middle", "top_right"].entries()) models[`garage_door_${name}`] = geo(`garage_door_${name}`, cells[i]);
}

// ===== Kitchen cabinets (2026-12-21): base cabinet + countertop =====
// Full block: countertop (material "top") 14..16 with a half-pixel overhang at the
// front, a drawer front, two doors that swing out (door / door_open), a toe kick.
// Materials: * finish, top, inside, metal, plate, cup.
Object.assign(models, {
  kitchen_cabinet: geo("kitchen_cabinet", [
    bone("body", [
      box([-8, 0, 7], [8, 14, 8], "*"), box([-8, 0, -7], [-7, 14, 7], "*"), box([7, 0, -7], [8, 14, 7], "*"),
      box([-7, 0, -6], [7, 1, 7], "inside"), box([-7, 6, -6], [7, 7, 7], "inside"), box([-7, 10.5, -6.5], [7, 11, 7], "inside"),
      box([-7, 11, -7], [7, 14, -6], "*"), box([-2, 12.25, -7.5], [2, 12.75, -7], "metal"),
    ]),
    bone("top", [box([-8, 14, -8.5], [8, 16, 8], "top")]),
    bone("stuff", [
      box([-6, 1, -2], [-1, 1.5, 3], "plate"), box([-6, 1.5, -2], [-1, 2, 3], "plate"), box([-6, 2, -2], [-1, 2.5, 3], "plate"),
      box([1, 1, -2], [3, 4, 0], "cup"), box([3.5, 1, 0], [5.5, 4, 2], "cup"),
      box([-5, 7, -1], [-2, 9, 2], "cup"), box([1, 7, -2], [6, 8, 3], "plate"),
    ]),
    bone("door", [
      box([-7, 1, -7], [-0.1, 10.5, -6], "*"), box([0.1, 1, -7], [7, 10.5, -6], "*"),
      box([-1.25, 7, -7.5], [-0.75, 9.5, -7], "metal"), box([0.75, 7, -7.5], [1.25, 9.5, -7], "metal"),
    ]),
    bone("door_open", [
      box([-8, 1, -14], [-7, 10.5, -7.1], "*"), box([7, 1, -14], [8, 10.5, -7.1], "*"),
      box([-8.5, 7, -13.25], [-8, 9.5, -12.75], "metal"), box([8, 7, -13.25], [8.5, 9.5, -12.75], "metal"),
    ]),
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

// ===== Cooper City Christmas (2026-12-22): trees, presents, stockings, wreath, lights, snowman, treats =====
// String lights glow while on (furn:off 0, like the lamps): materials bulb_red / bulb_yellow /
// bulb_blue / bulb_green and star. Wall pieces (stockings, wreath, string lights) sit at the back
// (+z) of the block like the wall sconce, so they end up against the wall that was clicked.
const XMAS_BULBS = ["bulb_red", "bulb_yellow", "bulb_blue", "bulb_green"];
const XMAS_BAUBLES = ["red", "gold", "silver"];
// One tier of a tree: a rounded square (two crossed boxes).
const xmasTier = (y0, y1, r, mat = "*") => [box([-r, y0, -r * 0.7], [r, y1, r * 0.7], mat), box([-r * 0.7, y0, -r], [r * 0.7, y1, r], mat)];
// Eight points on a tier's outline (front, front-right, right, ...), on faces that show.
const xmasAround = (r) => [[0, -r], [r * 0.85, -r * 0.7], [r, 0], [r * 0.85, r * 0.7], [0, r], [-r * 0.85, r * 0.7], [-r, 0], [-r * 0.85, -r * 0.7]];
const xmasCube = ([x, y, z], s, mat) => box([x - s / 2, y - s / 2, z - s / 2], [x + s / 2, y + s / 2, z + s / 2], mat);
function xmasStar(y, s = 1) {
  return bone("star", [
    box([-0.5 * s, y, -0.5], [0.5 * s, y + 4 * s, 0.5], "star"),
    box([-2 * s, y + 1.75 * s, -0.5], [2 * s, y + 2.75 * s, 0.5], "star"),
    box([-1.25 * s, y + 0.75 * s, -0.75], [1.25 * s, y + 3.25 * s, 0.75], "star"),
  ]);
}
// tiers: [y0, y1, radius], bottom up; the star sits on the last one.
function xmasTree(tiers, { base, trunkFrom, snow = false, starSize = 1, bauble = 1.6 }) {
  const lights = [], baubles = [], drips = [];
  tiers.forEach(([y0, y1, r], i) => {
    xmasAround(r).forEach(([x, z], k) => {
      if (r < 3 && k % 2) return; // small tiers: four points
      if ((k + i) % 2 === 0) baubles.push(xmasCube([x, y0 + 1.3, z], bauble, XMAS_BAUBLES[(k + i) % 3]));
      else lights.push(xmasCube([x, y0 + (y1 - y0) * 0.65, z], 1, XMAS_BULBS[(k + 2 * i) % 4]));
      if (snow && k % 2 === 0) drips.push(box([x * 0.95 - 0.75, y1 - 0.75, z * 0.95 - 0.75], [x * 0.95 + 0.75, y1 + 0.5, z * 0.95 + 0.75], "snow"));
    });
  });
  const top1 = tiers[tiers.length - 1][1];
  return [
    base,
    bone("trunk", [box([-1, trunkFrom, -1], [1, tiers[0][0] + 1, 1], "bark")]),
    bone("tree", tiers.flatMap(([y0, y1, r]) => xmasTier(y0, y1, r))),
    ...(snow ? [bone("snow", [...tiers.flatMap(([, y1, r]) => xmasTier(y1, y1 + 0.5, r - 0.3, "snow")), ...drips])] : []),
    bone("baubles", baubles),
    bone("lights", lights),
    xmasStar(top1 - 0.25, starSize),
  ];
}
const BIG_TREE = [[3.5, 7.5, 7], [7, 11, 6], [10.5, 14.5, 5], [14, 18, 4], [17.5, 21, 3], [20.5, 24, 2], [23.5, 25.5, 1]];
const LITTLE_TREE = [[4.5, 7, 4.5], [6.5, 9, 3.5], [8.5, 11, 2.5], [10.5, 12.5, 1.5]];
const xmasSkirt = bone("skirt", [...xmasTier(0, 0.5, 7.5, "skirt"), ...xmasTier(0.5, 0.75, 4, "skirt")]);
// A wrapped present: wrap (*), a ribbon band each way and a bow on top. off = [x, y, z] of its bottom centre.
function xmasPresent(w, h, d, off = [0, 0, 0], wrap = "*", ribbon = "ribbon", name = "") {
  const [ox, oy, oz] = off, x = w / 2, z = d / 2, t = 0.75, top = oy + h;
  return [
    bone(`box${name}`, [box([ox - x, oy, oz - z], [ox + x, top, oz + z], wrap)]),
    bone(`ribbon${name}`, [
      box([ox - t, oy, oz - z - 0.1], [ox + t, top + 0.1, oz + z + 0.1], ribbon),
      box([ox - x - 0.1, oy, oz - t], [ox + x + 0.1, top + 0.1, oz + t], ribbon),
    ]),
    bone(`bow${name}`, [
      box([ox - 3, top + 0.1, oz - 0.6], [ox - 0.6, top + 1.9, oz + 0.6], ribbon),
      box([ox + 0.6, top + 0.1, oz - 0.6], [ox + 3, top + 1.9, oz + 0.6], ribbon),
      box([ox - 0.9, top + 0.1, oz - 0.9], [ox + 0.9, top + 1.3, oz + 0.9], ribbon),
    ]),
  ];
}
// A round-ish snowball for the snowman: three crossed boxes.
const xmasBall = (cy, r) => [
  box([-r, cy - r * 0.6, -r * 0.6], [r, cy + r * 0.6, r * 0.6], "*"),
  box([-r * 0.6, cy - r * 0.6, -r], [r * 0.6, cy + r * 0.6, r], "*"),
  box([-r * 0.6, cy - r, -r * 0.6], [r * 0.6, cy + r, r * 0.6], "*"),
];
// The wreath's ring (octagon, outer radius 6.5, centre y 8) on the back wall.
const WREATH_RING = [
  box([-3, 12, 6], [3, 14.5, 8], "*"), box([-3, 1.5, 6], [3, 4, 8], "*"),
  box([-6.5, 5, 5.75], [-4, 11, 8], "*"), box([4, 5, 5.75], [6.5, 11, 8], "*"),
  box([-5.5, 10, 6], [-2.5, 13, 8], "*"), box([2.5, 10, 6], [5.5, 13, 8], "*"),
  box([-5.5, 3, 6], [-2.5, 6, 8], "*"), box([2.5, 3, 6], [5.5, 6, 8], "*"),
];
// String lights: a wire that sags in the middle and meets the next block's wire at y 13 on both edges.
const WIRE = [[-8, -4.5, 13], [-4.5, -1.5, 12.5], [-1.5, 1.5, 12], [1.5, 4.5, 12.5], [4.5, 8, 13]];
const wireY = (x) => WIRE.find(([a, b]) => x >= a && x < b)[2];
Object.assign(models, {
  christmas_tree: geo("christmas_tree", xmasTree(BIG_TREE, { base: xmasSkirt, trunkFrom: 0.5 })),
  snowy_christmas_tree: geo("snowy_christmas_tree", xmasTree(BIG_TREE, { base: xmasSkirt, trunkFrom: 0.5, snow: true })),
  tabletop_christmas_tree: geo("tabletop_christmas_tree", xmasTree(LITTLE_TREE, {
    base: bone("pot", [box([-2.5, 0, -2.5], [2.5, 3.5, 2.5], "pot"), box([-3, 3, -3], [3, 4, 3], "pot")]),
    trunkFrom: 3.5, starSize: 0.75, bauble: 1.2,
  })),
  // Presents: three shapes; materials * wrapping paper, ribbon.
  present_cube: geo("present_cube", xmasPresent(10, 9, 10)),
  present_tall: geo("present_tall", xmasPresent(8, 12, 8)),
  present_flat: geo("present_flat", xmasPresent(13, 6, 11)),
  // Three presents stacked; materials a/b/c wrapping, ra/rb/rc their ribbons.
  present_stack: geo("present_stack", [
    ...xmasPresent(13, 6, 13, [0, 0, 0], "a", "ra", "_a").slice(0, 2),
    ...xmasPresent(9, 5, 9, [0.5, 6, -0.5], "b", "rb", "_b").slice(0, 2),
    ...xmasPresent(6, 4, 6, [-0.5, 11, 0.5], "c", "rc", "_c"),
  ]),
  // Stocking on the wall: a hook, the sock with its foot, a fluffy cuff and a candy cane peeking out.
  // Materials * sock, cuff, hook, treat.
  stocking: geo("stocking", [
    bone("hook", [box([-1.5, 14.5, 7], [-0.5, 15.5, 8], "hook")]),
    bone("sock", [box([-3, 4, 6], [1, 12, 7.75], "*"), box([-3, 1, 5.75], [2.5, 5, 7.75], "*"), box([-2.5, 0.5, 6], [2, 1, 7.5], "*")]),
    bone("toe", [box([2.5, 1, 5.75], [4.5, 5, 7.75], "cuff"), box([2.5, 1.5, 5.6], [4, 4.5, 5.75], "cuff")]),
    bone("cuff", [box([-3.5, 11, 5.5], [1.5, 14.5, 8], "cuff")]),
    bone("treat", [box([-2.5, 14.5, 6.25], [-1.5, 16, 7.25], "treat"), box([-2.5, 15.25, 6.25], [-0.5, 16, 7.25], "treat")]),
  ]),
  // Wreath on the wall. Materials * greenery, bow, berry, and the four bulbs (they light up).
  wreath: geo("wreath", [
    bone("ring", WREATH_RING),
    bone("berries", [[-5, 7.5], [5.25, 8.5], [-2, 13.5], [2.5, 12.75], [-4, 4.5], [4.25, 3.5]].map(([x, y]) => xmasCube([x, y, 5.6], 1, "berry"))),
    bone("lights", [[-5.25, 10], [0, 13.75], [5.25, 6], [-5.25, 6], [4.75, 11], [-1.5, 2.5]].map(([x, y], i) => xmasCube([x, y, 5.5], 1, XMAS_BULBS[i % 4]))),
    bone("bow", [
      box([-1, 1.75, 5], [1, 3.75, 6], "bow"),
      box([-3.5, 2.25, 5.25], [-1, 4.5, 6], "bow"), box([1, 2.25, 5.25], [3.5, 4.5, 6], "bow"),
      box([-2, 0, 5.5], [-1, 2, 6], "bow"), box([1, 0, 5.5], [2, 2, 6], "bow"),
    ]),
  ]),
  // String lights along the wall; several in a row make one strand. Materials * wire, bulbs.
  string_lights: geo("string_lights", [
    bone("wire", [
      ...WIRE.map(([a, b, y]) => box([a, y, 7], [b, y + 0.5, 7.5], "*")),
      ...[-6, -2, 2, 6].map((x) => box([x - 0.5, wireY(x) - 1, 6.75], [x + 0.5, wireY(x), 7.75], "*")),
    ]),
    bone("lights", [-6, -2, 2, 6].map((x, i) => box([x - 0.75, wireY(x) - 3.5, 6.5], [x + 0.75, wireY(x) - 1, 8], XMAS_BULBS[i]))),
  ]),
  // Snowman. Materials * snow, coal, carrot, hat, band, scarf, stick.
  snowman: geo("snowman", [
    bone("body", [...xmasBall(5, 5), ...xmasBall(12.5, 3.8), ...xmasBall(18.5, 3)]),
    bone("face", [xmasCube([-1.25, 19.75, -3.1], 0.9, "coal"), xmasCube([1.25, 19.75, -3.1], 0.9, "coal"), box([-0.5, 18, -6], [0.5, 19, -3], "carrot")]),
    bone("buttons", [xmasCube([0, 13.75, -3.85], 0.9, "coal"), xmasCube([0, 11.5, -3.85], 0.9, "coal"), xmasCube([0, 6.5, -5.05], 1, "coal")]),
    bone("hat", [...xmasTier(21, 21.75, 3.6, "hat"), box([-2.25, 21.75, -2.25], [2.25, 26, 2.25], "hat"), box([-2.35, 21.75, -2.35], [2.35, 22.75, 2.35], "band")]),
    bone("scarf", [...xmasTier(15.25, 16.75, 3.2, "scarf"), box([1, 11, -4.4], [2.5, 15.5, -3.8], "scarf")]),
    bone("arms", [box([3.5, 13, -0.25], [7, 13.5, 0.25], "stick"), box([6.5, 13.5, -0.25], [7, 15.5, 0.25], "stick"), box([-7, 13, -0.25], [-3.5, 13.5, 0.25], "stick"), box([-6, 13.5, -0.25], [-5.5, 15, 0.25], "stick")]),
  ]),
  // Milk and cookies for Santa on a plate. Materials * plate, cookie, milk.
  santa_cookies: geo("santa_cookies", [
    bone("plate", xmasTier(0, 0.5, 4.5, "*").map((c) => ({ ...c, origin: [c.origin[0] - 1.5, c.origin[1], c.origin[2]] }))),
    bone("cookies", [
      ...xmasTier(0.5, 1.25, 1.75, "cookie").map((c) => ({ ...c, origin: [c.origin[0] - 3, c.origin[1], c.origin[2] - 1] })),
      ...xmasTier(0.5, 1.25, 1.75, "cookie").map((c) => ({ ...c, origin: [c.origin[0] + 0.25, c.origin[1], c.origin[2] + 1.25] })),
      ...xmasTier(1.25, 2, 1.75, "cookie").map((c) => ({ ...c, origin: [c.origin[0] - 1.75, c.origin[1], c.origin[2] + 0.25] })),
    ]),
    bone("milk", [box([3.5, 0, -1.5], [6.5, 5, 1.5], "milk"), box([3.75, 5, -1.25], [6.25, 5.25, 1.25], "milk")]),
  ]),
  // Big candy cane for the yard. Material * stripes.
  candy_cane: geo("candy_cane", [
    bone("cane", [box([-4, 0, -1.25], [-1.5, 13.5, 1.25], "*"), box([-4, 13.5, -1.25], [4, 16, 1.25], "*"), box([1.5, 9, -1.25], [4, 13.5, 1.25], "*")]),
  ]),
  // Gingerbread house with icing on the roof and candy. Materials * gingerbread, icing, door, red, green.
  gingerbread_house: geo("gingerbread_house", [
    bone("walls", [box([-4.5, 0, -3.5], [4.5, 5, 3.5], "*"), box([2, 6, 0.5], [3.5, 9.5, 2], "*")]),
    bone("roof", [[5, 6, 4.75], [6, 7, 3.5], [7, 8, 2.25], [8, 9, 1]].map(([y0, y1, z]) => box([-5.25, y0, -z], [5.25, y1, z], "*"))),
    bone("icing", [
      box([-5.5, 4.6, -4.9], [5.5, 5.4, -4.4], "icing"), box([-5.5, 4.6, 4.4], [5.5, 5.4, 4.9], "icing"),
      box([-5.5, 9, -1.1], [5.5, 9.6, 1.1], "icing"),
      box([-3.5, 2, -3.6], [-1.75, 3.75, -3.5], "icing"), box([1.75, 2, -3.6], [3.5, 3.75, -3.5], "icing"),
      box([1.9, 9.5, 0.4], [3.6, 10, 2.1], "icing"),
    ]),
    bone("door", [box([-1, 0, -3.65], [1, 3.25, -3.5], "door")]),
    bone("candy", [[-3.5, 6.4, -4], [0, 6.4, -4], [3.5, 6.4, -4], [-2, 8.4, -1.6], [2, 8.4, -1.6], [-3.5, 6.4, 4], [1, 7.4, 2.8]].map(([x, y, z], i) => xmasCube([x, y, z], 1, i % 2 ? "green" : "red"))),
  ]),
});

// ===== Cooper City Town (2026-12-28): street furniture of the civic build kits =====
Object.assign(models, {
  // A blue street mailbox for the Mail Office on four short legs, a rounded top, the slot flap on the front and a
  // white label with an envelope on it. Materials * body, metal (legs, flap), label (the whole texture).
  mailbox: geo("mailbox", [
    bone("legs", [[-5, -4], [4, -4], [-5, 3], [4, 3]].map(([x, z]) => box([x, 0, z], [x + 1, 3, z + 1], "metal"))),
    bone("body", [box([-5.5, 3, -4.5], [5.5, 14, 4.5], "*"), box([-5, 14, -4.5], [5, 15.5, 4.5], "*"), box([-4, 15.5, -4.5], [4, 16.5, 4.5], "*"), box([-2.5, 16.5, -4.5], [2.5, 17, 4.5], "*")]),
    bone("flap", [box([-3.5, 11, -4.75], [3.5, 12.5, -4.5], "metal")]),
    bone("label", [box([-3, 5.5, -4.6], [3, 9.5, -4.5], "label", { north: { mat: "label", win: "full" } })]),
  ]),
  // A fuel pump for the Gas Station, a block and a half tall: a red body on a dark plinth with a white band, a
  // white top with the price board, a display on the front, the hose and nozzle hanging on its right side.
  // Materials * body, metal (plinth, holster), top (top and band), hose, screen (the display: the whole texture).
  fuel_pump: geo("fuel_pump", [
    bone("base", [box([-6, 0, -4.5], [6, 1, 4.5], "metal")]),
    bone("body", [box([-5, 1, -3.5], [5, 21, 3.5], "*"), box([-5.1, 10, -3.6], [5.1, 11.5, 3.6], "top")]),
    bone("top", [box([-5.5, 21, -4], [5.5, 24, 4], "top")]),
    bone("screen", [box([-3.5, 14, -3.75], [3.5, 19, -3.5], "screen", { north: { mat: "screen", win: "full" } })]),
    bone("hose", [box([5, 13, -1.5], [6.5, 17, 1.5], "metal"), box([5.5, 15, -1], [7.5, 18, 1], "hose"), box([6.25, 4, -0.5], [7.25, 15, 0.5], "hose"), box([5, 4, -0.5], [6.25, 5, 0.5], "hose")]),
  ]),
});

// ===== Rugs (2026-12-22, Cooper City Living Room) =====
// Joining rugs lie flat, RUG_T px thick, in world directions (no rotation: -z north, +x WEST).
// The top is cut into a 3 x 3 grid with no overlaps, so nothing z-fights: the field in the middle,
// four edge strips and four corners, each RUG_BORDER px wide. An edge shows its border (material
// "border") when no rug of the same id is on that side, or the field (`fill_*`, material "*") when
// one is. A corner has four pieces, one shown at a time: `corner_<ns><ew>` (both sides open: the
// frame's corner), `edge_<ns><ew>_<ns>` / `edge_<ns><ew>_<ew>` (one side open: the band of that side
// running straight on, its UV shifted RUG_BAND_SHIFT px along the band so it skips the frame's corner)
// and `fill_<ns><ew>` (both joined: field; so an inside corner of an L misses its little corner of
// border). The block JSON's bone_visibility picks them from the states furn:rug_n/e/s/w. Textures are
// world-aligned: the border texture is a frame (the strips and corners each show their part of it),
// the field tiles across blocks.
// The fringed model (persian) adds tassels sticking 1 px out of the north and south edges.
const RUG_T = 1, RUG_BORDER = 3;
const RUG_EDGES = { n: [-8, -8 + RUG_BORDER], s: [8 - RUG_BORDER, 8] }; // z ranges
const RUG_SIDES_X = { e: [-8, -8 + RUG_BORDER], w: [8 - RUG_BORDER, 8] }; // x ranges (+x = west)
const RUG_IN = [-8 + RUG_BORDER, 8 - RUG_BORDER];
// Band patterns repeat every 4 px or less, so a shift of 4 keeps them in step with the strip next to it.
const RUG_BAND_SHIFT = 4;
function rugTile([x0, x1], [z0, z1], mat, [du, dv] = [0, 0]) {
  const c = box([x0, 0, z0], [x1, RUG_T, z1], mat);
  for (const f of ["up", "down"]) c.uv[f].uv = [c.uv[f].uv[0] + du, c.uv[f].uv[1] + dv];
  return c;
}
function rugBones(fringe = false) {
  const bones = [bone("field", [rugTile(RUG_IN, RUG_IN, "*")])];
  for (const [s, zs] of Object.entries(RUG_EDGES)) {
    bones.push(bone(`border_${s}`, [rugTile(RUG_IN, zs, "border")]), bone(`fill_${s}`, [rugTile(RUG_IN, zs, "*")]));
  }
  for (const [s, xs] of Object.entries(RUG_SIDES_X)) {
    bones.push(bone(`border_${s}`, [rugTile(xs, RUG_IN, "border")]), bone(`fill_${s}`, [rugTile(xs, RUG_IN, "*")]));
  }
  for (const [n, zs] of Object.entries(RUG_EDGES))
    for (const [e, xs] of Object.entries(RUG_SIDES_X)) {
      const du = e === "e" ? RUG_BAND_SHIFT : -RUG_BAND_SHIFT, dv = n === "n" ? RUG_BAND_SHIFT : -RUG_BAND_SHIFT; // towards the middle
      bones.push(
        bone(`corner_${n}${e}`, [rugTile(xs, zs, "border")]),
        bone(`edge_${n}${e}_${n}`, [rugTile(xs, zs, "border", [du, 0])]),
        bone(`edge_${n}${e}_${e}`, [rugTile(xs, zs, "border", [0, dv])]),
        bone(`fill_${n}${e}`, [rugTile(xs, zs, "*")]),
      );
    }
  if (fringe)
    for (const [s, z0, z1] of [["n", -9, -8], ["s", 8, 9]]) {
      const tassels = [];
      for (let x = -8; x < 8; x++) tassels.push(box([x + 0.25, 0, z0], [x + 0.75, 0.4, z1], "fringe"));
      bones.push(bone(`fringe_${s}`, tassels));
    }
  return bones;
}
// Round rug: one block, a disc 14 px across made of 1 px rows; the same circle as roundRug() in make-textures.mjs.
const ROUND_RUG_R = 7;
function roundRugRows() {
  const rows = [];
  for (let v = 0; v < 16; v++) {
    const dz = v + 0.5 - 8;
    let k = 0;
    while (k < 8 && (k + 0.5) ** 2 + dz * dz <= ROUND_RUG_R ** 2) k++;
    if (k > 0) rows.push(box([-k, 0, v - 8], [k, RUG_T, v - 7], "*"));
  }
  return rows;
}
Object.assign(models, {
  rug: geo("rug", rugBones()),
  rug_fringed: geo("rug_fringed", rugBones(true)),
  round_rug: geo("round_rug", [bone("rug", roundRugRows())]),
});

// Rug floors: a full block of wood floor (material "base") whose top RUG_T px is the rug. The rug pieces are
// the same grid as the flat rug (same bones, so the same bone_visibility), lifted onto a 15 px base; their
// sides are wood too, so from the side it is all floor. No fringe: tassels would poke into the next block.
// The round rug floor fills the rest of its top layer with wood, so the top is flat.
const FLOOR_BASE = 16 - RUG_T;
function onFloor(cube) {
  cube.origin[1] = r(cube.origin[1] + FLOOR_BASE);
  for (const f of ["north", "south", "east", "west"]) cube.uv[f].material_instance = "base";
  return cube;
}
function roundFloorTop() {
  const rug = roundRugRows(), wood = [];
  for (let v = 0; v < 16; v++) {
    const row = rug.find((c) => c.origin[2] === v - 8);
    const k = row ? -row.origin[0] : 0;
    if (k === 0) wood.push(box([-8, 0, v - 8], [8, RUG_T, v - 7], "base"));
    else if (k < 8) wood.push(box([-8, 0, v - 8], [-k, RUG_T, v - 7], "base"), box([k, 0, v - 8], [8, RUG_T, v - 7], "base"));
  }
  return [bone("rug", rug.map(onFloor)), bone("top", wood.map(onFloor))];
}
const floorBase = () => bone("base", [box([-8, 0, -8], [8, FLOOR_BASE, 8], "base")]);
Object.assign(models, {
  rug_floor: geo("rug_floor", [floorBase(), ...rugBones().map((b) => ({ ...b, cubes: b.cubes.map(onFloor) }))]),
  round_rug_floor: geo("round_rug_floor", [floorBase(), ...roundFloorTop()]),
});

// ===== Outdoor lights (Cooper City Building, 2026-12-28) =====
// Materials: * metal (black or brass), glow (the lantern glass or lens: lit or dark by furn:on).
// Wall pieces (porch lantern, flood light) have their back plate at +z, against the wall, like the sconce.
// The porch ceiling light hangs from the block above. The lamp post is 1 x 3 (multi-block, furn:cell 0 = bottom),
// built in global pixels (X 0..16, Y 0..48) and cut into cells.
const lanternPosts = (x0, x1, z0, z1, y0, y1, t = 0.5) =>
  [[x0, z0], [x1 - t, z0], [x0, z1 - t], [x1 - t, z1 - t]].map(([x, z]) => box([x, y0, z], [x + t, y1, z + t], "*"));
Object.assign(models, {
  porch_lantern: geo("porch_lantern", [
    bone("bracket", [
      box([-1.5, 3, 7], [1.5, 13, 8], "*"),
      box([-0.5, 3, 5], [0.5, 4, 7], "*"),
      box([-0.5, 10.5, 5.5], [0.5, 11.5, 7], "*"),
    ]),
    bone("lantern", [
      box([-2.5, 3, 0], [2.5, 4, 5], "*"),
      box([-1, 2, 1.5], [1, 3, 3.5], "*"),
      ...lanternPosts(-2.5, 2.5, 0, 5, 4, 10),
      box([-3, 10, -0.5], [3, 11, 5.5], "*"),
      box([-2, 11, 0.5], [2, 12, 4.5], "*"),
      box([-0.5, 12, 2], [0.5, 13.5, 3], "*"),
    ]),
    bone("glow", [box([-2, 4, 0.5], [2, 10, 4.5], "glow")]),
  ]),
  path_light: geo("path_light", [
    bone("post", [box([-2.5, 0, -2.5], [2.5, 1, 2.5], "*"), box([-1.5, 1, -1.5], [1.5, 7, 1.5], "*")]),
    bone("cap", [box([-3, 9.5, -3], [3, 10.5, 3], "*"), box([-2, 10.5, -2], [2, 11, 2], "*")]),
    bone("glow", [box([-2, 7, -2], [2, 9.5, 2], "glow")]),
  ]),
  porch_ceiling_light: geo("porch_ceiling_light", [
    bone("mount", [
      box([-4, 15, -4], [4, 16, 4], "*"),
      box([-3.75, 13.25, -3.75], [3.75, 13.75, 3.75], "*"),
      box([-1, 11, -1], [1, 12, 1], "*"),
    ]),
    bone("glow", [box([-3.5, 12, -3.5], [3.5, 15, 3.5], "glow")]),
  ]),
  flood_light: geo("flood_light", [
    bone("bracket", [
      box([-2, 11, 7], [2, 14, 8], "*"),
      box([-0.5, 12, 4.5], [0.5, 13, 7], "*"),
      box([-6, 12, 3.5], [6, 13, 4.5], "*"),
    ]),
    bone("heads", [box([-6.5, 9, 0.5], [-1, 12, 3.5], "*"), box([1, 9, 0.5], [6.5, 12, 3.5], "*")]),
    // The lenses sit in front of the heads with a half-pixel rim of the head around them.
    bone("glow", [box([-6, 9.5, 0], [-1.5, 11.5, 0.5], "glow", { north: { mat: "glow", win: "full" } }), box([1.5, 9.5, 0], [6, 11.5, 0.5], "glow", { north: { mat: "glow", win: "full" } })]),
  ]),
});
{
  const P = (f, t, m = "*") => [f, t, m];
  const posts = [[4, -4], [11.5, -4], [4, 3.5], [11.5, 3.5]].map(([x, z]) => P([x, 36, z], [x + 0.5, 44, z + 0.5]));
  const LAMP_POST = {
    post: [
      P([5, 0, -3], [11, 2, 3]), P([6, 2, -2], [10, 4, 2]),
      P([7, 4, -1], [9, 33, 1]), P([6, 33, -2], [10, 35, 2]),
    ],
    lantern: [
      P([4, 35, -4], [12, 36, 4]), ...posts,
      P([3.5, 44, -4.5], [12.5, 45, 4.5]), P([5, 45, -3], [11, 46.5, 3]), P([7, 46.5, -1], [9, 48, 1]),
    ],
    glow: [P([4.5, 36, -3.5], [11.5, 44, 3.5], "glow")],
  };
  const [bottom, middle, top] = cutCells(LAMP_POST, 1, 3);
  Object.assign(models, {
    lamp_post_bottom: geo("lamp_post_bottom", bottom),
    lamp_post_middle: geo("lamp_post_middle", middle),
    lamp_post_top: geo("lamp_post_top", top),
  });
}
// ===== Streets (Cooper City Town, 2027-01-01): street lamp, signs, traffic light. Roads and sidewalks are full blocks
// (minecraft:geometry.full_block) with a top texture per joining state, so they have no model here.
// Tall pieces are multi-block (furn:cell 0 at the bottom, MULTI_BLOCKS in src/main.ts): one model per cell.
// A face with its own picture: `mat` with an explicit UV window in 16 units (the sign textures are 32 or 64 texels wide;
// the game scales them). flip mirrors the window (the back of a street name blade reads the right way round).
function faced(cube, face, mat, uv, size, flip = false) {
  cube.uv[face] = { uv: flip ? [uv[0] + size[0], uv[1]] : uv, uv_size: flip ? [-size[0], size[1]] : size, material_instance: mat };
  return cube;
}
const FULL_UV = [[0, 0], [16, 16]];
// The pole stands in the middle; signs hang their plate on its front (-z).
const signPole = (top) => box([-1, 0, 0], [1, top, 2], "*");
// Stop sign plate: an octagon of 5 rows (no overlap, so nothing z-fights): [row from the top, rows, x from the left, width]
// in plate px; the plate is 14 x 14 px from y 1, its picture is the uv window [1, 1] to [15, 15] of furn_stop_sign.
const STOP_ROWS = [[0, 2, 4, 6], [2, 2, 2, 10], [4, 6, 0, 14], [10, 2, 2, 10], [12, 2, 4, 6]];
function lampCell(cell) {
  if (cell === 0) return [bone("pole", [box([-3, 0, -3], [3, 3, 3], "*"), box([-2, 3, -2], [2, 4, 2], "*"), box([-1.5, 4, -1.5], [1.5, 16, 1.5], "*")])];
  if (cell === 1) return [bone("pole", [box([-1.5, 0, -1.5], [1.5, 16, 1.5], "*")])];
  // The arm reaches out over the road in front (-z), the head at its end with the lamp underneath.
  return [
    bone("pole", [box([-1.5, 0, -1.5], [1.5, 12, 1.5], "*"), box([-2, 11, -2], [2, 13, 2], "head"), box([-1, 11, -14], [1, 13, -2], "*")]),
    bone("head", [box([-3, 10, -21], [3, 13, -13], "head")]),
    bone("lamp", [box([-2.5, 9.5, -20.5], [2.5, 10, -13.5], "glow")]),
  ];
}
function trafficCell(cell) {
  if (cell === 0) return [bone("pole", [box([-2.5, 0, -2.5], [2.5, 2, 2.5], "*"), box([-1, 2, -1], [1, 16, 1], "*")])];
  if (cell === 1) return [bone("pole", [box([-1, 0, -1], [1, 16, 1], "*")])];
  // The head: lights on the front and the back (one head serves both ways along a road), a visor over each.
  const lights = [];
  for (const [y, mat] of [[11, "red"], [6.5, "yellow"], [2, "green"]]) {
    lights.push(faced(box([-2, y, -2.1], [2, y + 4, -2], "visor"), "north", mat, ...FULL_UV));
    lights.push(faced(box([-2, y, 2], [2, y + 4, 2.1], "visor"), "south", mat, ...FULL_UV));
    lights.push(box([-2.5, y + 4, -3.6], [2.5, y + 4.5, -2.1], "visor"), box([-2.5, y + 4, 2.1], [2.5, y + 4.5, 3.6], "visor"));
  }
  return [bone("pole", [box([-1, 0, -1], [1, 1, 1], "*")]), bone("body", [box([-3, 1, -2], [3, 16, 2], "body")]), bone("lights", lights)];
}
Object.assign(models, {
  street_lamp_c0: geo("street_lamp_c0", lampCell(0)),
  street_lamp_c1: geo("street_lamp_c1", lampCell(1)),
  street_lamp_c2: geo("street_lamp_c2", lampCell(2)),
  traffic_light_c0: geo("traffic_light_c0", trafficCell(0)),
  traffic_light_c1: geo("traffic_light_c1", trafficCell(1)),
  traffic_light_c2: geo("traffic_light_c2", trafficCell(2)),
  sign_pole: geo("sign_pole", [bone("pole", [signPole(16)])]),
  stop_sign_top: geo("stop_sign_top", [
    bone("pole", [signPole(4)]),
    bone("plate", STOP_ROWS.map(([row, h, x, w]) => faced(faced(box([x - 7, 15 - row - h, -1], [x + w - 7, 15 - row, 0], "edge"), "north", "face", [1 + x, 1 + row], [w, h]), "south", "back", [1 + x, 1 + row], [w, h]))),
  ]),
  speed_limit_sign_top: geo("speed_limit_sign_top", [
    bone("pole", [signPole(4)]),
    bone("plate", [faced(box([-6, 0.5, -1], [6, 15.5, 0], "back"), "north", "face", [2, 0.5], [12, 15])]),
  ]),
  street_name_sign_top: geo("street_name_sign_top", [
    bone("pole", [signPole(11), box([-1.5, 10, -0.5], [1.5, 11, 2.5], "*")]),
    bone("blade", [faced(faced(box([-10, 11, 0.5], [10, 15, 1.5], "edge"), "north", "face", [0, 0], [10, 8]), "south", "face", [0, 0], [10, 8], true)]),
  ]),
});

mkdirSync(join(RP, "models", "blocks"), { recursive: true });
for (const [name, model] of Object.entries(models)) {
  // Into the Cooper City add-on that owns it (art/route.mjs): Core, or a room after the split.
  writeFileSync(rpPath(`models/blocks/${name}.geo.json`), JSON.stringify(model, null, 2) + "\n");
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
