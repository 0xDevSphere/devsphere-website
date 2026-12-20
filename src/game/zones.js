// The level's map in world px (3840 × 270), shared by the game (quest.js) and the page (index.astro):
// where each part of the club stands, where the commits lie and where the team waits.
// Keep in step with level.mjs, which paints these places.

export const WORLD = 3840;
export const GROUND = 240;
export const START = 230;
export const GOAL = 3700;

/** Zones, left to right: [id, from x, to x]. The page shows a zone's panel while the hero is in it. */
export const ZONES = [
  ["camp", 0, 560],
  ["programs", 560, 1120],
  ["track", 1120, 1990],
  ["team", 1990, 2620],
  ["voices", 2620, 3000],
  ["partners", 3000, 3300],
  ["faq", 3300, 3600],
  ["gate", 3600, WORLD],
];

/** Program windows of the workshop hall (centre x), in programs.json order. */
export const WINDOWS = [670, 782, 894, 1006];

/** The apprenticeship along the branch: where each step is reached. */
export const STEPS = [1240, 1420, 1600, 1930];

/** The team stands round the fire, left of it then right of it. The tech lead is the hero, so is not among them. */
export const CREW = ["amith", "priyanka", "maziha", "rabiya", "merin", "taufeeq", "samarth", "ritam", "yashas"];
export const NPCS = [2040, 2100, 2160, 2220, 2340, 2400, 2460, 2520, 2580];
export const HERO_ID = "harshul";

/** Signboards of the members' notes (centre x). */
export const BOARDS = [2683, 2817, 2940];

/** 21 commits: three weeks of a contribution graph. [x, y] is the token's centre. */
export const COMMITS = [
  [420, 228], [660, 228], [790, 228], [900, 228], [1010, 228],
  [1290, 204], [1340, 204], [1470, 180], [1520, 180], [1640, 188], [1700, 188], [1820, 206],
  [2120, 228], [2420, 228], [2740, 228], [2880, 228], [3080, 228], [3180, 228], [3430, 228], [3540, 228], [3660, 228],
];

export const zoneAt = (x) => ZONES.find(([, a, b]) => x >= a && x < b)?.[0] ?? "gate";
/** Index of the nearest of xs to x, or -1 when none is within reach. */
export const nearest = (xs, x, reach = 40) => {
  let best = -1;
  xs.forEach((v, i) => Math.abs(v - x) <= reach && (best < 0 || Math.abs(v - x) < Math.abs(xs[best] - x)) && (best = i));
  return best;
};
