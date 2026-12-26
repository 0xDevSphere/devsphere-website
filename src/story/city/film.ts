// The film before the game, played live by the game's own picture. Its times are those of film() in scripts/score.py.
import LINES from "./film.json";

export const FILM = { push: 20, spread: 23, turn: 33, change: 47.5, light: 53.5, end: 63 };
/** What is said at a second of the film, for those who read it. A line stays a moment after it was spoken. */
export const line = (t: number) =>
  LINES.findLast((l, i) => t >= l.at && t < Math.min(l.at + 1.6 + l.text.length * 0.062, LINES[i + 1]?.at ?? 1e9));
// where the raven is: second, place along the street, how near, how high
const WAY = [
  [0, 2190, 700, 0],
  [2.5, 2190, 700, 0],
  [6, 2010, 700, 80],
  [12, 1500, 690, 100],
  [16, 1240, 400, 110],
  [20, 1040, 384, 80],
  [23, 1010, 384, 74],
  [33, 960, 384, 66],
  [36, 930, 360, 90],
  [39.6, 900, 62, 60],
  [41.4, 900, 62, 0],
];
/** Where the raven is at a second of the film. */
export function way(t: number): [x: number, y: number, up: number] {
  const i = Math.max(
      1,
      WAY.findIndex((w) => w[0] > t),
    ),
    a = t >= WAY.at(-1)![0] ? WAY.at(-1)! : WAY[i - 1],
    b = t >= WAY.at(-1)![0] ? a : WAY[i],
    u = a === b ? 0 : (t - a[0]) / (b[0] - a[0]),
    s = u * u * (3 - 2 * u);
  return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, a[3] + (b[3] - a[3]) * s];
}
/** How far the picture is still whole around the raven in the valley; `wide` is half the screen, so the damage comes in from its edges. */
export const left = (t: number, wide: number): number =>
  t < FILM.spread ? 9999 : 46 + wide * (1 - Math.min(1, (t - FILM.spread) / (FILM.turn - 1 - FILM.spread))) ** 1.3;
