// The Grocery Store kit: fieldstone, 11 wide x 8 deep plus an awning, flat roof with a green sign board.
// Inside: crates, melons, pumpkins and hay along the walls, two fridges, an island of crates and one of
// counters with food on display, and a checkout counter with a till (a tablet) by the door. Behind the checkout, in
// the front corner, stands the delivery crate (a barrel): the farmers put their crops in it (../farmer.ts).
import { block, facing, or, part, stairs, type Blueprint } from "./types.js";

const GLASS = block("minecraft:glass_pane");

export const GROCERY_STORE: Blueprint = {
  id: "grocery_store",
  name: "Grocery Store",
  kit: [5, 7, 1],
  foundation: block("minecraft:cobblestone"),
  // Behind the checkout counter.
  worker: { job: "grocer", spot: [8, 5, 1] },
  // The barrel in the corner behind the checkout; the farmer stands next to the grocer to fill it.
  crate: { at: [9, 6, 1], from: [9, 5, 1] },
  palette: {
    // shell
    "#": or(block("furn:stone_masonry"), block("minecraft:stone_bricks")),
    _: block("minecraft:smooth_stone"),
    R: or(block("furn:stone_roof_block"), block("minecraft:smooth_stone")),
    "%": or(block("furn:stone_masonry"), block("minecraft:stone_bricks")),
    G: block("minecraft:lime_concrete"),
    A: or(facing("furn:white_roof", "south"), stairs("minecraft:quartz_stairs", "north")),
    D: facing("furn:front_door_sage", "south"),
    d: part("furn:front_door_sage"),
    P: or(facing("furn:picture_window_vinyl", "south"), GLASS),
    v: part("furn:picture_window_vinyl", GLASS),
    e: facing("furn:wall_sconce_chrome", "south"),
    "*": or(block("furn:ceiling_light_chrome"), block("minecraft:lantern", { hanging: true })),
    // produce and crates (vanilla)
    O: block("minecraft:barrel", { facing_direction: 1 }),
    M: block("minecraft:melon_block"),
    U: block("minecraft:pumpkin", { "minecraft:cardinal_direction": "south" }),
    H: block("minecraft:hay_block"),
    // fridges and counters
    F: facing("furn:fridge_white", "south"),
    f: part("furn:fridge_white"),
    C: or(facing("furn:kitchen_cabinet_oak_white", "south"), block("minecraft:oak_planks")),
    K: or(facing("furn:kitchen_cabinet_oak_white", "east"), block("minecraft:oak_planks")),
    // food on display
    b: facing("furn:bread_box", "south"),
    B: facing("furn:fruit_bowl", "south"),
    1: facing("furn:cake_stand", "south"),
    2: facing("furn:fruit_bowl", "south"),
    3: facing("furn:herb_pots", "south"),
    4: facing("furn:canisters", "south"),
    5: facing("furn:spice_rack", "south"),
    6: facing("furn:cookbooks", "south"),
    // checkout
    T: facing("furn:tablet", "west", { "furn:screen": 1 }),
    j: facing("furn:flower_vase", "west"),
    L: facing("furn:bouquet", "east"),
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
      "#OOMUHFFCC#",
      "#.........#",
      "#H.OOO.CCC#",
      "#U........#",
      "#M.....K..#",
      "#O.....K.O#",
      "#Pv##D##Pv#",
      "           ",
    ],
    [
      "###########",
      "#OMU.HffbB#",
      "#.........#",
      "#..123.456#",
      "#.........#",
      "#......T..#",
      "#L.....j..#",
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
      "%%%GGGGG%%%",
      "           ",
    ],
  ],
};
