// The House Kit's 2-story house (2026-12-28, an option of the House Kit: ./house-options.ts; 2027-01-01 made roomier,
// with stairs a player can walk up). 15 wide x 12 deep, one row deeper than the House for the stairs. Downstairs one
// big room: the living room (couch, TV, fireplace, a reading corner), the kitchen and the dining table, and a straight
// staircase, 2 wide, up the right wall from the front to the back. Upstairs a hall from the top of the stairs, at the
// back the parents' bedroom (double bed) and the bathroom (toilet, sink, bathtub), at the front the kids' room (a bunk
// bed and a single bed) and a guest room. The rooms upstairs are 3 high under the roof. Its id is "house_2"; with a
// garage or a driveway it is "house_2_garage" / "house_2_driveway" (house-options.ts).
// The stairs: four steps, one per layer (rows 9, 8, 7, 6 at layers 1 to 4; the last step is in the upstairs floor),
// you stand at row 10 before the first and come out on the hall at row 5. A player is 1.8 high and half in the cell
// behind while stepping up, so the floor is open over the steps below layer 4 (rows 7 to 9 at layer 4) and the rooms
// are clear over the top steps (rows 5 to 8 at layer 5, rows 5 to 7 at layer 6).
// Characters of its own must not be the garage's (house-options.ts, GARAGE_PALETTE: G V Q K and ")"; R is the same).
// The front wall beside the front door (columns 6 and 8) stays plain wall: the porch lanterns hang on it, in a row of
// their own in front of the front wall (nothing else is built there).
import { HOUSE } from "./house.js";
import { block, facing, part, stairs, type Blueprint } from "./types.js";

const TWO_STORY: Blueprint = {
  ...HOUSE,
  id: "house_2",
  name: "House",
  variantOf: "house",
  kit: [7, 11, 1],
  worker: { job: "none", spot: [7, 10, 1] },
  stairs: { bottom: [12, 10, 1], top: [12, 5, 5] },
  palette: {
    ...HOUSE.palette,
    // the staircase: oak stairs, high side towards the back (you walk up from the front door side to the back)
    "^": stairs("minecraft:oak_stairs", "north"),
    // the reading corner
    A: facing("furn:armchair_red", "east"),
    // the kids' room: a bunk bed (2 deep, 2 high) and single beds (2 deep), feet to the front
    Z: facing("furn:bunk_bed_oak", "south"),
    z: part("furn:bunk_bed_oak"),
    J: facing("furn:single_bed_light_blue", "south"),
    i: part("furn:single_bed_light_blue"),
    // a dresser
    M: facing("furn:dresser_oak", "south"),
  },
  layers: [
    // 0: the ground floor
    [
      "###############",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#_rr__________#",
      "#_rr__________#",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "###############",
      "               ",
    ],
    // 1: downstairs. The living room, the kitchen and the dining table as in the House, a reading corner at the
    // front left; the stairs at the front right, walled on their left, the space under them closed.
    [
      "###############",
      "#p.Hh....CSCCF#",
      "#L............#",
      "#c.......[==].#",
      "#co.T.........#",
      "#c..u.........#",
      "#..........PPP#",
      "#..........PPP#",
      "#A.........PPP#",
      "#L.........P^^#",
      "#p............#",
      "#######D#######",
      "               ",
    ],
    [
      "###############",
      "#..hh....m.t.f#",
      "#.............#",
      "<.............>",
      "#.............#",
      "#.............#",
      "#..........PPP#",
      "#..........PPP#",
      "<..........P^^#",
      "#..........P..>",
      "#.............#",
      "##Ww###d###Ww##",
      "      j j      ",
    ],
    [
      "###############",
      "#.............#",
      "#.........*...#",
      "#e...*........#",
      "#............x#",
      "#.............#",
      "#..........PPP#",
      "#..........P^^#",
      "#..........P..#",
      "#..........P..#",
      "#.............#",
      "###############",
      "               ",
    ],
    // 4: the upstairs floor: the last step in it, open over the steps below
    [
      "###############",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#_____________#",
      "#___________^^#",
      "#___________..#",
      "#___________..#",
      "#___________..#",
      "#_____________#",
      "###############",
      "               ",
    ],
    // 5: upstairs. The hall (row 5) from the top of the stairs; behind it the parents' room and the bathroom, in
    // front the kids' room and the guest room, a doorway off the hall into each.
    [
      "###############",
      "#M.bbN..P.UU.O#",
      "#..Bb...Pk....#",
      "#.......P.....#",
      "#PPP.PPPPP.PPP#",
      "#.............#",
      "#PP.PPPP.PPP..#",
      "#z..iNPi..MP..#",
      "#Z..J.PJ...P..#",
      "#.....P....PPP#",
      "#p....P...pPPP#",
      "###############",
      "               ",
    ],
    [
      "###############",
      "#....l..P.....#",
      "<.......P.....>",
      "#.......P.....#",
      "#PPP.PPPPP.PPP#",
      "#e............#",
      "#PP.PPPP.PPP..#",
      "#z...lP....P..#",
      "<z....P....P..#",
      "#.....P....PPP#",
      "#.....P....PPP#",
      "##Ww####Ww#####",
      "               ",
    ],
    // 7: under the roof: the eaves, the rooms still 3 high inside
    [
      "nnnnnnnnnnnnnnn",
      "#.......P.....#",
      "#.......P.....#",
      "#.......P.....#",
      "#PPPPPPPPPPPPP#",
      "#.............#",
      "#PPPPPPPPPPP..#",
      "#.....P....P..#",
      "#.....P....P..#",
      "#.....P....PPP#",
      "#.....P....PPP#",
      "sssssssssssssss",
      "               ",
    ],
    // 8-11: the roof
    [
      "               ",
      "nnnnnnnnnnnnnnn",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "sssssssssssssss",
      "               ",
      "               ",
    ],
    [
      "               ",
      "   Yy          ",
      "nnnnnnnnnnnnnnn",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "sssssssssssssss",
      "               ",
      "               ",
      "               ",
    ],
    [
      "               ",
      "               ",
      "               ",
      "nnnnnnnnnnnnnnn",
      "#.............#",
      "#.............#",
      "#.............#",
      "#.............#",
      "sssssssssssssss",
      "               ",
      "               ",
      "               ",
      "               ",
    ],
    [
      "               ",
      "               ",
      "               ",
      "               ",
      "nnnnnnnnnnnnnnn",
      "RRRRRRRRRRRRRRR",
      "RRRRRRRRRRRRRRR",
      "sssssssssssssss",
      "               ",
      "               ",
      "               ",
      "               ",
      "               ",
    ],
  ],
};

/** The 2-story house, its palette cut down to the characters its layers use. */
export const HOUSE_TWO_STORY: Blueprint = (() => {
  const used = new Set(TWO_STORY.layers.flat().join(""));
  return { ...TWO_STORY, palette: Object.fromEntries(Object.entries(TWO_STORY.palette).filter(([ch]) => used.has(ch))) };
})();
