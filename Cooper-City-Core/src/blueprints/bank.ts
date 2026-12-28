// The Bank kit: white masonry, 11 wide x 8 deep plus a porch with two pillars, flat roof with a gold sign board.
// Inside: a vault in the back left corner (iron walls, a heavy black door, chests and stacks of "gold" bars: yellow
// concrete, so there is nothing to mine for real gold), the teller counter across the back with iron bars and a
// teller window in the middle, the banker's side with a filing cabinet behind it, and arm chairs, plants and a
// chandelier where the customers wait.
import { block, facing, or, part, type Blueprint } from "./types.js";

const GLASS = block("minecraft:glass_pane");

export const BANK: Blueprint = {
  id: "bank",
  name: "Bank",
  kit: [5, 7, 1],
  foundation: block("minecraft:cobblestone"),
  // Behind the teller window.
  worker: { job: "banker", spot: [7, 3, 1] },
  palette: {
    // shell
    "#": or(block("furn:white_masonry"), block("minecraft:quartz_block")),
    _: block("minecraft:polished_andesite"),
    "-": block("minecraft:smooth_stone"),
    R: or(block("furn:stone_roof_block"), block("minecraft:smooth_stone")),
    "%": or(block("furn:white_masonry"), block("minecraft:quartz_block")),
    G: block("minecraft:yellow_concrete"),
    "|": block("minecraft:quartz_pillar", { pillar_axis: "y" }),
    D: facing("furn:front_door_oak", "south"),
    d: part("furn:front_door_oak"),
    P: or(facing("furn:picture_window_wood", "south"), GLASS),
    v: part("furn:picture_window_wood", GLASS),
    e: facing("furn:wall_sconce_brass", "south"),
    "*": or(block("furn:chandelier_brass"), block("minecraft:lantern", { hanging: true })),
    c: or(block("furn:ceiling_light_brass"), block("minecraft:lantern", { hanging: true })),
    // the vault: iron walls and ceiling, a heavy black door, chests and gold bars
    I: block("minecraft:iron_block"),
    // (A vanilla iron door breaks: the builder puts its two halves down a layer apart.)
    V: or(facing("furn:front_door_black", "east"), block("minecraft:iron_block")),
    W: part("furn:front_door_black", block("minecraft:iron_block")),
    g: block("minecraft:yellow_concrete"),
    C: block("minecraft:chest", { "minecraft:cardinal_direction": "south" }),
    O: block("minecraft:barrel", { facing_direction: 1 }),
    // the teller counter: cupboard doors on the banker's side, bars above, a window in the middle
    K: or(facing("furn:kitchen_cabinet_walnut_white_marble", "north"), block("minecraft:dark_oak_planks")),
    B: block("minecraft:iron_bars"),
    T: facing("furn:tablet", "north", { "furn:screen": 1 }),
    L: facing("furn:desk_lamp_brass", "south"),
    F: facing("minecraft:fence_gate", "south"),
    // the banker's side
    N: or(facing("furn:dresser_walnut", "west"), block("minecraft:bookshelf")),
    k: facing("furn:cookbooks", "west"),
    // where the customers wait
    a: facing("furn:armchair_green", "north"),
    p: facing("furn:fiddle_leaf_fig", "south"),
    q: facing("furn:snake_plant", "south"),
    r: or(block("furn:rug_floor_persian"), block("minecraft:polished_andesite")),
  },
  layers: [
    [
      "###########",
      "#_________#",
      "#_________#",
      "#_________#",
      "#_________#",
      "#___rrr___#",
      "#___rrr___#",
      "###########",
      "  -------  ",
    ],
    [
      "###########",
      "#ggCI.....#",
      "#g..V....N#",
      "#O..I.....#",
      "#IIIIKKKKF#",
      "#p.......q#",
      "#.aa...aa.#",
      "#Pv##D##Pv#",
      "  |     |  ",
    ],
    [
      "###########",
      "#gg.I.....#",
      "#g..W....k#",
      "#...I.....#",
      "#IIIIBLTB.#",
      "#.........#",
      "#.........#",
      "#vv##d##vv#",
      "  | e e |  ",
    ],
    [
      "###########",
      "#IIII.....#",
      "#IIII..c..#",
      "#IIII.....#",
      "#IIIIBBBBB#",
      "#....*....#",
      "#.........#",
      "###########",
      "  |     |  ",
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
      "  RRRRRRR  ",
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
