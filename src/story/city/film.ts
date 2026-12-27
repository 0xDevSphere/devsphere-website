// The film before the game. scripts/film.mjs records it shot by shot into public/video/film.mp4; its sound is film() in scripts/score.py.
import LINES from "./film.json";

type Two = [number, number];
export type Shot = {
  at: number; // second it begins
  row: number; // the street in view
  side?: 0; // the living city, before it all; otherwise the valley, and after the turn the broken city
  cam: Two; // middle of the view, from and to
  zoom: Two;
  look: Two; // height of the middle of the view, in art pixels of a 270 high picture
  bird?: [x: number, y: number, up: number, x1: number, y1: number, up1: number];
  rot?: [x: number, y: number, from: number, to: number]; // the damage: where it comes from, and how far it reaches
  crowd?: number; // people in this shot
  beasts?: Two; // the fox and the wolf run here, from and to
  form?: Two; // 0 raven, 1 herself
  home?: Two; // how far her light reaches in the city
  shake?: number;
  out?: boolean; // fast at first, then slower
};
export const STUDENT = { x: 1078, y: 398 };
export const FILM = { screen: 26, blast: 30, dark: 38, turn: 40.8, light: 56, title: 61, end: 64.8 };
const ALIVE: Two = [4000, 4000];
export const SHOTS: Shot[] = [
  // the city as it was, and the one who keeps its light
  {
    at: 0,
    row: 1,
    side: 0,
    cam: [1250, 1010],
    zoom: [1, 1.12],
    look: [132, 128],
    bird: [1420, 384, 88, 860, 384, 80],
    crowd: 6,
    home: ALIVE,
  },
  {
    at: 9.6,
    row: 0,
    side: 0,
    cam: [908, 900],
    zoom: [1.7, 2.3],
    look: [186, 208],
    bird: [900, 62, 0, 900, 62, 0],
    home: ALIVE,
  },
  // the valley, its backup
  {
    at: 15.6,
    row: 2,
    cam: [2170, 1960],
    zoom: [1, 1.2],
    look: [134, 124],
    bird: [2290, 700, 92, 1930, 700, 78],
    crowd: 4,
  },
  { at: 22.9, row: 1, cam: [1090, 1084], zoom: [1.38, 1.6], look: [166, 172] },
  // from FILM.screen on the screen of the laptop, drawn by scripts/film.mjs
  {
    at: 30,
    row: 1,
    cam: [1084, 1080],
    zoom: [3.2, 1],
    look: [200, 140],
    rot: [1090, 398, 0, 215],
    shake: 1,
    out: true,
  },
  {
    at: 32.5,
    row: 0,
    cam: [1440, 1520],
    zoom: [1, 1.15],
    look: [140, 136],
    rot: [1130, 70, 90, 380],
    crowd: 8,
    shake: 0.3,
  },
  {
    at: 34.9,
    row: 0,
    cam: [700, 1010],
    zoom: [1.9, 1.7],
    look: [186, 184],
    rot: [200, 70, 340, 806],
    shake: 0.35,
    beasts: [790, 1078],
  },
  { at: 37, row: 2, cam: [2262, 2268], zoom: [1.1, 1.6], look: [112, 74], rot: [2020, 700, 150, 520], shake: 0.4 },
  {
    at: 38.9,
    row: 1,
    cam: [1520, 900],
    zoom: [1.5, 1],
    look: [128, 135],
    bird: [1500, 384, 78, 880, 384, 84],
    rot: [2050, 384, 440, 1130],
    shake: 0.4,
  },
  {
    at: 43.1,
    row: 0,
    cam: [900, 900],
    zoom: [1, 1.2],
    look: [140, 156],
    bird: [936, 62, 120, 900, 62, 0],
    form: [0, 0],
  },
  {
    at: 47.6,
    row: 0,
    cam: [900, 902],
    zoom: [2.2, 2.7],
    look: [206, 212],
    bird: [900, 62, 0, 900, 62, 0],
    form: [0, 0],
  },
  { at: 51.4, row: 0, cam: [902, 906], zoom: [2.7, 2], look: [212, 190], bird: [900, 62, 0, 900, 62, 0], form: [0, 1] },
  {
    at: 56,
    row: 0,
    cam: [912, 990],
    zoom: [1.8, 1],
    look: [186, 152],
    bird: [900, 62, 0, 1010, 62, 0],
    form: [1, 1],
    home: [30, 420],
    shake: 0.3,
    out: true,
  },
];
/** What is said at a second of the film, for those who read it. A line stays a moment after it was spoken. */
export const line = (t: number) =>
  LINES.findLast((l, i) => t >= l.at && t < Math.min(l.at + 1.6 + l.text.length * 0.062, LINES[i + 1]?.at ?? 1e9));
