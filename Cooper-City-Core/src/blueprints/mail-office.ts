// The Mail Office kit: white masonry, 11 wide x 8 deep plus a white awning, flat roof with a blue sign board, and a
// blue street mailbox out front. Inside: the sorting wall at the back (pigeonholes: barrels and bookshelves, two
// high), a sorting table with letters on it, the counter across the room with a till, letters and a parcel scale,
// a gate at its end, and chairs and plants where the customers wait.
import { block, facing, or, part, stairs, type Blueprint } from "./types.js";

const GLASS = block("minecraft:glass_pane");

export const MAIL_OFFICE: Blueprint = {
  id: "mail_office",
  name: "Mail Office",
  kit: [5, 7, 1],
  foundation: block("minecraft:cobblestone"),
  // Behind the counter, at the till.
  worker: { job: "mail_carrier", spot: [3, 3, 1] },
  palette: {
    // shell
    "#": or(block("furn:white_masonry"), block("minecraft:quartz_block")),
    _: block("minecraft:birch_planks"),
    R: or(block("furn:white_roof_block"), block("minecraft:smooth_stone")),
    "%": or(block("furn:white_masonry"), block("minecraft:quartz_block")),
    S: block("minecraft:blue_concrete"),
    A: or(facing("furn:white_roof", "south"), stairs("minecraft:quartz_stairs", "north")),
    D: facing("furn:front_door_sage", "south"),
    d: part("furn:front_door_sage"),
    P: or(facing("furn:picture_window_vinyl", "south"), GLASS),
    v: part("furn:picture_window_vinyl", GLASS),
    e: facing("furn:wall_sconce_chrome", "south"),
    "*": or(block("furn:ceiling_light_chrome"), block("minecraft:lantern", { hanging: true })),
    // the sorting wall and table
    O: block("minecraft:barrel", { facing_direction: 3 }),
    K: block("minecraft:bookshelf"),
    "=": block("furn:dining_table_oak"),
    l: facing("furn:cookbooks", "south"),
    // the counter: cupboard doors on the clerk's side, the till, letters and a parcel scale on it, a gate
    C: or(facing("furn:kitchen_cabinet_blue_white", "north"), block("minecraft:oak_planks")),
    G: facing("minecraft:fence_gate", "south"),
    T: facing("furn:tablet", "north", { "furn:screen": 1 }),
    s: facing("furn:bathroom_scale", "south"),
    // where the customers wait
    h: facing("furn:dining_chair_oak", "north"),
    p: facing("furn:snake_plant", "south"),
    // out front
    M: facing("furn:mailbox", "south"),
  },
  layers: [
    [
      "###########",
      "#_________#",
      "#_________#",
      "#_________#",
      "#_________#",
      "#_________#",
      "#_________#",
      "###########",
      "           ",
    ],
    [
      "###########",
      "#OKOKOKOKO#",
      "#..===....#",
      "#.........#",
      "#CCCCCCCCG#",
      "#.........#",
      "#p.hh..hhp#",
      "#Pv##D##Pv#",
      "        M  ",
    ],
    [
      "###########",
      "#KOKOKOKOK#",
      "#..l.l....#",
      "#.........#",
      "#..T.s.l..#",
      "#.........#",
      "#.........#",
      "#vv##d##vv#",
      "    e e    ",
    ],
    [
      "###########",
      "#.........#",
      "#..*...*..#",
      "#.........#",
      "#.........#",
      "#....*....#",
      "#.........#",
      "###########",
      "AAAAAAAAAAA",
    ],
    [
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "RRRRRRRRRRR",
      "           ",
    ],
    [
      "%%%%%%%%%%%",
      "%         %",
      "%         %",
      "%         %",
      "%         %",
      "%         %",
      "%         %",
      "%%%SSSSS%%%",
      "           ",
    ],
  ],
};
