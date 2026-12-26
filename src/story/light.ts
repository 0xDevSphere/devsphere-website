// Hours, seasons and festivals: the colours of the sky and the land, and what falls from the sky.
import type { Season } from "./world";

export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// the sky, the air and the light at an hour of the day; night 0..1
const key = (top: string, mid: string, low: string, haze: string, light: number[], night: number, sc: string) => ({
  top: rgb(top),
  mid: rgb(mid),
  low: rgb(low),
  haze: rgb(haze),
  light,
  night: [night],
  sc: rgb(sc),
});
export const NIGHT = key("#1d2c5c", "#36508c", "#7480b4", "#4d5f98", [0.56, 0.62, 0.88], 1, "#f3f0e2");
const DAWN = key("#7f9fc4", "#dcc3cb", "#ffe0bd", "#e3c8cc", [0.96, 0.89, 0.92], 0.3, "#fff0cc");
const DAY = key("#78afcf", "#b0d5e0", "#eef0e4", "#cbdfe6", [1.03, 1.03, 1.0], 0, "#fffbe8");
const LATE = key("#7fa9cb", "#c8d5da", "#f8e8c2", "#dfdccf", [1.04, 0.99, 0.92], 0, "#fff0bd");
const GOLD = key("#7686ba", "#d0aebb", "#fbd5a0", "#dcb9b8", [1.0, 0.87, 0.84], 0.35, "#ffe3a0");
const DUSK = key("#43538f", "#8f78a5", "#e6a3a3", "#937fa9", [0.74, 0.69, 0.87], 0.8, "#ffd2b0");
export const DOOM = key("#07050d", "#22101f", "#5a1a2a", "#2a1523", [0.52, 0.43, 0.56], 1, "#c9343c"); // Halloween: midnight at every hour, under a red moon
export const CLOCK: [number, Hour][] = [
  [0, NIGHT],
  [4.8, NIGHT],
  [6.2, DAWN],
  [8, DAY],
  [14, DAY],
  [16.2, LATE],
  [17.7, GOLD],
  [18.8, DUSK],
  [20, NIGHT],
  [24, NIGHT],
];
export type Hour = typeof NIGHT;
// one family of land colour per season, so the lamps, the raven and the notice are the only bright things
export const FIELDS: Record<Season, string[]> = {
  spring: ["#8fb1b4", "#a2bebb", "#83a5ad", "#c3cdbf"],
  summer: ["#7299a6", "#82a6ac", "#658b9c", "#cbb98d"],
  autumn: ["#d0b687", "#c2a681", "#d8c39a", "#a98f8b"],
  winter: ["#e6ecf3", "#dbe4ee", "#eef2f6", "#ccd8e6"],
};
export const CURSED_FIELDS = ["#4a3f55", "#3b3347", "#54425a", "#2f293c"];
/** What falls: how many, of what, how fast, how far it drifts. A festival has its own; otherwise the season decides. */
export const FALLS: Record<string, [number, string[], number, number]> = {
  winter: [90, ["flake"], 26, 14],
  spring: [44, ["petal", "petal2"], 13, 20],
  autumn: [44, ["leaf", "leaf2"], 17, 26],
  diwali: [40, ["gold", "rose"], 15, 16],
  holi: [54, ["rose", "gold", "sky", "plum"], 14, 24],
  eid: [34, ["flake", "petal"], 11, 16],
  newyear: [70, ["puff0", "puff1", "puff2", "puff3"], 24, 20],
  halloween: [46, ["ash", "feather"], 9, 30],
};
/** Season and festival picked on the page, or null for today's. The page sets `now` from the visitor's date. */
export const dress = {
  now: { season: "summer" as Season, fest: "" },
  season: null as Season | null,
  fest: null as string | null,
};
/** An hour picked on the page's clock, or null to follow the visitor's own. */
export const clock24 = { set: null as number | null };
const asked = parseFloat(new URLSearchParams(location.search).get("hour") ?? "");
/** The hour to show, 0 to 24. `?hour=21` in the address starts at another time. */
export const hourNow = (d = new Date()) =>
  clock24.set ?? (asked >= 0 && asked < 24 ? asked : d.getHours() + d.getMinutes() / 60);
/** Tall screens put the scene above the text. The same rule is in global.css. */
export const STACK = "(max-aspect-ratio: 1/1) and (max-width: 1100px), (max-width: 480px)";
