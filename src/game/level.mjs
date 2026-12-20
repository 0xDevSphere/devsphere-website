// The level as a brief, in scene px (3840×270), converted to shares. Writes brief-night.json and brief-day.json.
import fs from "node:fs";
const SW = 3840, SH = 270, G = 240; // scene size, ground top
const bx = (x, y, w, h) => [+(x / SW).toFixed(5), +(y / SH).toFixed(5), +(w / SW).toFixed(5), +(h / SH).toFixed(5)];
const ol = (pts, lw = SW) => pts.map(([x, y]) => [+(x / lw).toFixed(5), +(y / SH).toFixed(5)]);
// Planes behind (and in front of) the play plane scroll at their own rate: their shapes are placed in layer px.
const LW = { sky: 648, far: 1110, mid: 3000, play: 3840, fore: 4176 };
const lb = (pl, x, y, w, h) => [+(x / LW[pl]).toFixed(5), +(y / SH).toFixed(5), +(w / LW[pl]).toFixed(5), +(h / SH).toFixed(5)];
// A ridge line: deterministic bumps.
const ridge = (lw, y0, amp, step, seed, yb, from = 0) => {
  const p = [[from, yb]];
  for (let x = from; x <= lw; x += step) p.push([x, y0 - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + seed) * Math.cos(x * 0.017 + seed * 2))]);
  p.push([lw, yb]);
  return ol(p, lw);
};
export function brief(mood) {
  const night = mood === "night", g = (d, n) => (night ? n : d);
  const S = [];
  const add = (s) => S.push(s);
  // the chasm behind the camp: two walls and the falls between them
  add({ id: "chasmL", plane: "far", outline: ol([[0, 70], [40, 74], [80, 96], [104, 140], [118, 200], [126, 240], [0, 240]], 1110), tone: g("#9a9ea3", "#4a4d55"), form: "relief", pattern: { kind: "courses", cell: 0.03 } });
  add({ id: "chasmR", plane: "far", outline: ol([[372, 240], [380, 186], [402, 128], [446, 100], [520, 90], [600, 104], [640, 240]], 1110), tone: g("#9a9ea3", "#4a4d55"), form: "relief", pattern: { kind: "courses", cell: 0.03 } });
  [[104, 96, 6, 144], [232, 150, 3, 90], [384, 150, 5, 90]].forEach(([x, y, w, h], i) =>
    add({ id: `fall${i}`, plane: "far", box: lb("far", x, y, w, h), tone: g("#d8dadc", "#6e7177"), form: "flat", pattern: { kind: "streaks", cell: 0.01 }, gloss: 0.3, cast: "none", moves: { op: "flow", amp: 0.012, period: 1 }, group: "falls" }));
  // ground and the branch ledges (collision)
  add({ id: "ground", plane: "play", box: bx(0, G, SW, SH - G), tone: g("#7a7d80", "#3b3d40"), form: "relief", pattern: { kind: "courses", cell: 0.03 }, cast: "slab" });
  [[1240, 216, 140], [1420, 192, 140], [1600, 200, 130], [1770, 218, 110]].forEach(([x, y, w], i) =>
    add({ id: `ledge${i}`, plane: "play", box: bx(x, y, w, 14), tone: g("#8a8d90", "#45474a"), form: "relief", pattern: { kind: "courses", cell: 0.02 }, cast: "slab", group: "ledges" }));
  // camp (opening view)
  add({ id: "awning", plane: "play", outline: ol([[300, 178], [470, 168], [478, 186], [310, 194]]), tone: g("#b3b5b7", "#5a5c60"), form: { kind: "plane", pitch: 30 }, pattern: { kind: "weave", cell: 0.02 }, cast: "none" });
  add({ id: "post0", plane: "play", box: bx(312, 192, 4, 48), tone: g("#5c5f62", "#28292b"), form: { kind: "round", of: "cylinder" }, pattern: { kind: "grain", cell: 0.01 }, cast: "none" });
  add({ id: "post1", plane: "play", box: bx(466, 184, 4, 56), tone: g("#5c5f62", "#28292b"), form: { kind: "round", of: "cylinder" }, pattern: { kind: "grain", cell: 0.01 }, cast: "none" });
  add({ id: "rail", plane: "play", box: bx(160, 226, 130, 3), tone: g("#5c5f62", "#2c2d2f"), form: { kind: "round", of: "cylinderX" }, pattern: "none", cast: "none" });
  add({ id: "lantern", plane: "play", box: bx(388, 196, 5, 9), tone: "#f2ecdf", form: { kind: "round", of: "cylinder" }, role: "light", emis: g(90, 120), cast: "none", moves: { op: "flicker", period: 2 } });
  // workshop hall: one window per program
  add({ id: "hall", plane: "play", box: bx(600, 130, 470, 110), tone: g("#8b8e91", "#404246"), form: { kind: "flat", ridged: { along: "v", period: 0.03, profile: "step" } }, pattern: { kind: "courses", cell: 0.022 }, cast: "none" });
  add({ id: "roof", plane: "play", outline: ol([[584, 132], [835, 92], [1086, 132]]), tone: g("#6c6f72", "#2e3033"), form: { kind: "plane", pitch: 40 }, pattern: { kind: "courses", cell: 0.02 }, cast: "none" });
  [650, 762, 874, 986].forEach((x, i) => add({ id: `window${i}`, plane: "play", box: bx(x, 158 + (i % 2) * 4, 40, 28), tone: "#ece6d8", form: "flat", pattern: { kind: "panels", cell: 0.04 }, role: "light", emis: g(40, 72), cast: "none", group: "windows" }));
  // the fork: review post and merge sign
  add({ id: "review", plane: "play", box: bx(1660, 168, 10, 32), tone: g("#9a9da0", "#505256"), form: "flat", pattern: { kind: "boards", cell: 0.02 }, cast: "none" });
  add({ id: "mergeSign", plane: "play", box: bx(1930, 208, 26, 32), tone: g("#9a9da0", "#505256"), form: "flat", pattern: { kind: "boards", cell: 0.02 }, cast: "none" });
  // team camp
  add({ id: "fire", plane: "play", box: bx(2290, 230, 12, 10), tone: "#f2ecdf", form: { kind: "round", of: "dome" }, role: "light", emis: g(80, 120), cast: "none", moves: { op: "flicker", period: 1 } });
  add({ id: "bench", plane: "play", box: bx(2230, 232, 40, 8), tone: g("#6c6f72", "#323437"), form: { kind: "round", of: "cylinderX" }, pattern: { kind: "grain", cell: 0.01 }, cast: "none" });
  // signboards (members' words)
  [[2660, 196, 46, 26], [2790, 188, 54, 30], [2920, 200, 40, 22]].forEach(([x, y, w, h], i) => {
    add({ id: `board${i}`, plane: "play", box: bx(x, y, w, h), tone: g("#a2a5a8", "#4d4f53"), form: "flat", pattern: { kind: "boards", cell: 0.02 }, cast: "none", group: "boards" });
    add({ id: `boardPost${i}`, plane: "play", box: bx(x + w / 2 - 2, y + h, 4, G - y - h), tone: g("#5c5f62", "#28292b"), form: { kind: "round", of: "cylinder" }, pattern: "none", cast: "none", group: "boardPosts" });
  });
  // partner banners
  [[3040, 150], [3130, 140], [3220, 156]].forEach(([x, y], i) => {
    add({ id: `pole${i}`, plane: "play", box: bx(x, y, 3, G - y), tone: g("#5c5f62", "#28292b"), form: { kind: "round", of: "cylinder" }, pattern: "none", cast: "none", group: "poles" });
    add({ id: `banner${i}`, plane: "play", box: bx(x + 3, y + 2, 22 + i * 3, 40 - i * 4), tone: g("#c6c8ca", "#6a6c70"), form: "flat", pattern: { kind: "weave", cell: 0.015 }, cast: "none", moves: { op: "warp", amp: 0.012, period: 4 }, group: "banners" });
  });
  // issues kiosk
  add({ id: "kiosk", plane: "play", box: bx(3380, 176, 96, 64), tone: g("#8b8e91", "#3e4044"), form: "flat", pattern: { kind: "boards", cell: 0.025 }, cast: "none" });
  add({ id: "kioskSign", plane: "play", box: bx(3392, 162, 72, 10), tone: "#ece6d8", form: "flat", pattern: "none", role: "light", emis: g(36, 60), cast: "none" });
  // the main gate
  add({ id: "pillarL", plane: "play", box: bx(3640, 120, 18, 120), tone: g("#8b8e91", "#404246"), form: { kind: "round", of: "cylinder" }, pattern: { kind: "courses", cell: 0.025 }, cast: "none", group: "pillars" });
  add({ id: "pillarR", plane: "play", box: bx(3742, 120, 18, 120), tone: g("#8b8e91", "#404246"), form: { kind: "round", of: "cylinder" }, pattern: { kind: "courses", cell: 0.025 }, cast: "none", group: "pillars" });
  add({ id: "lintel", plane: "play", box: bx(3628, 106, 144, 16), tone: g("#7b7e81", "#35373a"), form: "relief", pattern: { kind: "courses", cell: 0.025 }, cast: "none" });
  add({ id: "core", plane: "play", box: bx(3662, 128, 76, 112), tone: "#ece6d8", form: "flat", pattern: "none", role: "light", emis: g(30, 46), cast: "none", transl: 0.4 });
  // fore: tufts with a jagged top over a low base, each its own width and height (layer px)
  for (let x = 30, i = 0; x < 4176; x += 120 + ((i * 53) % 110), i++) {
    const w = 40 + ((i * 29) % 60), h = 10 + ((i * 13) % 9), top = [];
    for (let t = 0; t <= w; t += 4) top.push([x + t, 270 - h * (t % 8 ? 0.55 : 1) * (1 - Math.abs(t / w - 0.5))]);
    add({ id: `grass${i}`, plane: "fore", outline: ol([[x, 270], ...top, [x + w, 270]], 4176), tone: g("#55585a", "#141517"), form: "relief", pattern: { kind: "streaks", cell: 0.01 }, cast: "none", group: "grass", moves: i % 3 ? undefined : { op: "warp", amp: 0.006, period: 4 } });
  }
  const lamp = (x, y, r) => ({ x: +(x / SW).toFixed(5), y: +(y / SH).toFixed(5), radius: night ? r : r * 0.55, color: "#f2ecdf", plane: "play" });
  return {
    size: [480, 270], scene: [8, 1], start: [0.06, 0.88], planes: ["mid", "far"], backdrop: true, shapes: S,
    light: {
      ...(night
        ? { key: { azimuth: 60, elevation: 35, color: "#c8ccd4", intensity: 0.55 }, fill: { near: 0.3, far: 0.4 }, haze: { color: "#3a3d46", from: 0.15, to: 0.55 } }
        : { key: { azimuth: 120, elevation: 55, color: "#ffffff", intensity: 1.1 }, fill: { near: 0.5, far: 0.6 }, haze: { color: "#d4d6d8", from: 0.15, to: 0.6 } }),
      lamps: [lamp(390, 204, 0.16), lamp(780, 176, 0.18), lamp(990, 176, 0.18), lamp(2296, 230, 0.2), lamp(3428, 170, 0.14), lamp(3700, 180, 0.22)],
      mirrors: [],
    },
    motion: [],
    regions: [
      { name: "ground", box: bx(0, G, 480, 30), shape: "ground" },
      { name: "hall", box: bx(600, 130, 470, 110), shape: "hall" },
      { name: "ledges", box: bx(1240, 190, 650, 40), shape: "ledge1" },
      { name: "gate", box: bx(3628, 106, 144, 134), shape: "lintel" },
    ],
  };
}
for (const m of ["night", "day"]) fs.writeFileSync(`brief-${m}.json`, JSON.stringify(brief(m), null, 1));
