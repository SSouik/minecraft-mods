// The Police Station kit: red brick, 9 wide x 8 deep, flat roof with a blue sign board, and a parking spot beside it
// (4 wide, white lines) where a police car is parked when Cooper City Cars is on.
// Inside: the front desk by the door with a phone and the officer behind it, an office at the back left (desk,
// laptop, chair, filing cabinet), a small holding cell at the back right (iron bars, a black door, a bed and a
// toilet), and two chairs and a plant where visitors wait.
import { block, facing, or, part, type Blueprint } from "./types.js";

const GLASS = block("minecraft:glass_pane");

export const POLICE_STATION: Blueprint = {
  id: "police_station",
  name: "Police Station",
  kit: [4, 7, 1],
  foundation: block("minecraft:cobblestone"),
  // Behind the front desk.
  worker: { job: "police", spot: [3, 4, 1] },
  // Parked nose to the street, between the white lines.
  vehicles: [{ type: "furn:police_car", at: [10.5, 4.5, 1], facing: "south" }],
  palette: {
    // shell
    "#": or(block("furn:brick_masonry"), block("minecraft:brick_block")),
    _: block("minecraft:smooth_stone"),
    R: or(block("furn:stone_roof_block"), block("minecraft:smooth_stone")),
    "%": or(block("furn:brick_masonry"), block("minecraft:brick_block")),
    S: block("minecraft:blue_concrete"),
    D: facing("furn:front_door_white", "south"),
    d: part("furn:front_door_white"),
    P: or(facing("furn:wide_window_vinyl", "south"), GLASS),
    v: part("furn:wide_window_vinyl", GLASS),
    w: or(facing("furn:window_vinyl", "east"), GLASS),
    e: facing("furn:wall_sconce_chrome", "south"),
    "*": or(block("furn:ceiling_light_chrome"), block("minecraft:lantern", { hanging: true })),
    // the parking spot
    G: block("minecraft:gray_concrete"),
    L: block("minecraft:white_concrete"),
    // the front desk: cupboard doors on the officer's side, a phone and a lamp on it
    K: or(facing("furn:kitchen_cabinet_grey_white", "north"), block("minecraft:stone_bricks")),
    t: facing("furn:phone", "south", { "furn:screen": 1 }),
    l: facing("furn:desk_lamp_chrome", "south"),
    // the office
    T: facing("furn:gaming_desk_black", "south"),
    c: facing("furn:gaming_chair_black", "north"),
    n: facing("furn:gaming_laptop_silver", "south", { "furn:on": 1 }),
    N: or(facing("furn:dresser_grey", "east"), block("minecraft:bookshelf")),
    // the holding cell
    B: block("minecraft:iron_bars"),
    C: facing("furn:front_door_black", "south"),
    "^": part("furn:front_door_black"),
    b: facing("furn:single_bed_grey", "south"),
    h: part("furn:single_bed_grey"),
    o: facing("furn:toilet", "south"),
    // where visitors wait
    a: facing("furn:armchair_light_blue", "west"),
    p: facing("furn:snake_plant", "south"),
  },
  layers: [
    [
      "#########    ",
      "#_______#GGGG",
      "#_______#LGGL",
      "#_______#LGGL",
      "#_______#LGGL",
      "#_______#LGGL",
      "#_______#LGGL",
      "#########LGGL",
      "         GGGG",
    ],
    [
      "#########    ",
      "#NT.#o.h#....",
      "#.c.#..b#....",
      "#...#BCB#....",
      "#......p#....",
      "#KKK...a#....",
      "#......a#....",
      "####D####....",
      "         ....",
    ],
    [
      "#########    ",
      "#.n.#...#....",
      "#...#...#....",
      "#...#B^B#....",
      "#.......#....",
      "#tl.....w....",
      "#.......#....",
      "#Pv#d#Pv#....",
      "   e e   ....",
    ],
    [
      "#########    ",
      "#.*.#.*.#....",
      "#...#...#....",
      "#...#BBB#....",
      "#.......#....",
      "#..*..*.#....",
      "#.......#....",
      "#########....",
      "         ....",
    ],
    [
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "RRRRRRRRR    ",
      "             ",
    ],
    [
      "%%%%%%%%%    ",
      "%       %    ",
      "%       %    ",
      "%       %    ",
      "%       %    ",
      "%       %    ",
      "%       %    ",
      "%%SSSSS%%    ",
      "             ",
    ],
  ],
};
