// The House Kit's 2-story house (2026-12-28, an option of the House Kit: ./house-options.ts). The same footprint as
// the House (11 wide x 8 deep, the same front door, windows and kit cell), four layers taller: downstairs a big living
// room (couch for three, TV, fireplace), the kitchen and the dining table, and a staircase up the right wall;
// upstairs, under the gable roof, a bathroom (toilet, sink, bathtub), the parents' bedroom (double bed) and the kids'
// room (a bunk bed and a single bed), with a railing round the stairs. Windows on both floors. Its id is "house_2";
// with a garage or a driveway it is "house_2_garage" / "house_2_driveway" (house-options.ts).
// Characters of its own must not be the garage's (house-options.ts, GARAGE_PALETTE: G V R Q K and ")").
import { HOUSE } from "./house.js";
import { block, facing, part, stairs, type Blueprint } from "./types.js";

const TWO_STORY: Blueprint = {
  ...HOUSE,
  id: "house_2",
  name: "House",
  variantOf: "house",
  palette: {
    ...HOUSE.palette,
    // the staircase: oak stairs, high side towards the front (you walk up from the dining table to the front)
    "^": stairs("minecraft:oak_stairs", "south"),
    // the railing round the stairs upstairs
    I: block("minecraft:oak_fence"),
    // the walls between the rooms upstairs (white plaster, whatever the outside is)
    P: block("minecraft:white_concrete"),
    // the bathroom
    U: facing("furn:bathtub", "south"),
    O: facing("furn:toilet", "south"),
    k: facing("furn:sink", "east"),
    // the kids' room: a bunk bed (2 deep, 2 high) and a single bed (2 deep), feet to the front
    Z: facing("furn:bunk_bed_oak", "south"),
    z: part("furn:bunk_bed_oak"),
    J: facing("furn:single_bed_light_blue", "south"),
    i: part("furn:single_bed_light_blue"),
    // the parents' room: a dresser by the window
    M: facing("furn:dresser_oak", "south"),
  },
  layers: [
    // 0: the ground floor
    [
      "###########",
      "#_________#",
      "#_________#",
      "#_________#",
      "#_rr______#",
      "#_rr______#",
      "#_________#",
      "###########",
    ],
    // 1: downstairs. No bed any more: a couch for three, the TV, the fireplace, the kitchen, the dining table; the
    // stairs start by the table (row 3) and go up to the front.
    [
      "###########",
      "#p..HhCSCF#",
      "#.........#",
      "#c....[=]^#",
      "#co.T.....#",
      "#c..u.....#",
      "#L.......a#",
      "#####D#####",
    ],
    [
      "###########",
      "#...hhm.tf#",
      "#.........#",
      "#.........>",
      "#........^#",
      "<.........#",
      "#.........#",
      "##Ww#d#Ww##",
    ],
    [
      "###########",
      "#.........#",
      "#.........#",
      "#e........#",
      "#...*.....#",
      "#........^#",
      "#.........#",
      "###########",
    ],
    // 4: the upstairs floor, open over the top of the stairs; the stairs come out at the front right
    [
      "###########",
      "#_________#",
      "#_________#",
      "#_________#",
      "#________.#",
      "#________.#",
      "#_________#",
      "###########",
    ],
    // 5: upstairs. Back left the bathroom, back right the parents' room, front left the kids' room; the railing
    // round the stairs; the landing at the front right.
    [
      "###########",
      "#UUOPbbN.M#",
      "#k..PBb...#",
      "#P.PPPP.PI#",
      "#.......I.#",
      "#z.iP...I.#",
      "#Z.JP.....#",
      "###########",
    ],
    [
      "###########",
      "#...P..l..#",
      "#...P.....>",
      "#P.PPPP.P.#",
      "#.........#",
      "<z..P.....#",
      "#z..P.....#",
      "##Ww###Ww##",
    ],
    [
      "###########",
      "#...P.....#",
      "#...P.....#",
      "#PPPPPPPP.#",
      "#.........#",
      "#...P....x#",
      "#e..P.....#",
      "###########",
    ],
    // 8-11: the roof, as the House's
    ...HOUSE.layers.slice(4),
  ],
};

/** The 2-story house, its palette cut down to the characters its layers use. */
export const HOUSE_TWO_STORY: Blueprint = (() => {
  const used = new Set(TWO_STORY.layers.flat().join(""));
  return { ...TWO_STORY, palette: Object.fromEntries(Object.entries(TWO_STORY.palette).filter(([ch]) => used.has(ch))) };
})();
