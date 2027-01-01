// Emberwood: the Hushwood map's layout, shared by the game script and the map generator (map/plan.mjs
// imports the compiled build/hushwood.js). Pure data, no game imports. Change a number here, then
// regenerate the map: node tools/make-map.mjs (see map/AGENTS.md).
//
// The map is a round forest about 250 blocks across, centred on x 0, z 0, with the camp in the middle.
// Outside it there is nothing (a void world). Offsets below are from the map centre; +x east, +z south.

/** Bumped whenever the map changes; the generator writes it into the world (scoreboard ember_map, participant hushwood). */
export const HUSHWOOD_VERSION = 1;
/** The seed the generator uses: same seed, same map. */
export const HUSHWOOD_SEED = 20270101;
/** Scoreboard objective and participant that mark a world as the Hushwood (set by the generator). */
export const MAP_OBJECTIVE = "ember_map";
export const MAP_PARTICIPANT = "hushwood";

/** Map centre: the camp's Ember stands on the ground here. */
export const MAP_CENTER = { x: 0, z: 0 };
/** Height of the ground block at camp (players stand one higher). */
export const GROUND_Y = 64;
/** The ground ends here (blocks from the centre); past it is the void. */
export const MAP_RADIUS = 124;
/** The dense dark treeline ring starts here. */
export const TREELINE_RADIUS = 110;
/** Past this players, hikers and monsters are pushed back ("The Hushwood won't let you go further."). */
export const EDGE_RADIUS = 106;

/** Where the four lost hikers wait, in JOBS order (lumberjack, gardener, guard, hunter), and what is there. */
export const HIDEOUTS: { x: number; z: number; where: string }[] = [
  { x: 72, z: 6, where: "by the great old oak" },
  { x: -8, z: 66, where: "in the flower meadow" },
  { x: -52, z: -24, where: "up on the rocky cliff" },
  { x: 25, z: -72, where: "on a rock in the stream" },
];

/** The pond next to camp (the Hunter fishes in it) and the stream that runs north out of it. */
export const POND = { x: 9, z: -7, r: 3.6 };
export const STREAM: { x: number; z: number }[] = [
  { x: 10, z: -10 },
  { x: 20, z: -24 },
  { x: 17, z: -42 },
  { x: 24, z: -58 },
  { x: 25, z: -72 },
  { x: 19, z: -88 },
  { x: 22, z: -98 },
];
/** The rocky cliff with coal ore (its steep face looks towards camp). */
export const CLIFF = { x: -48, z: -22, r: 9, top: 8 };
