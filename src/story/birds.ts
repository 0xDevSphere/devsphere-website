import { Art, ramp, type Pt } from "./paint";
const R = ["#1b2140", "#28325a", "#3a4a7a", "#5871a6", "#8fabd0"], SCARF = ["#a97a22", "#e2b23c", "#f6d678"];
const O = ["#40344f", "#5f4c66", "#857084", "#b39da0", "#dcc7ba"], CREAM = "#f6ead6";

/** The raven's soul lantern: dark steel, cold blue fire. Hangs from the middle of its top edge; `f` 0..2 is the flame. */
export function lantern(w: number, f: number): Art {
  const h = Math.round(w * 1.62), a = new Art(w, h), c = (w - 1) / 2, S = ["#171c33", "#2b3350", "#47527a", "#7381a8"], q = Math.round(w * 0.2), top = Math.round(h * 0.4);
  a.rect(c - 1, 0, 3, 2, S[2]); a.rect(c - 2, 2, 1, 3, S[2]); a.rect(c + 2, 2, 1, 3, S[1]); // the ring
  a.rect(c - w * 0.17, 5, w * 0.4, top - 7, (x) => (x < c ? S[2] : S[1])); a.rect(q, top - 3, w - q * 2, 2, S[3]); a.rect(0, top - 1, w, 2, (x) => (x < c ? S[2] : S[1])); // the cap
  a.rect(0, top + 1, w, h - top - 1, (x, y) => (y >= h - 2 ? S[0] : x < 2 ? S[2] : x >= w - 2 ? S[0] : S[1]));
  a.rect(2, top + 2, w - 4, h - top - 5, (x, y) => { const v = (y - top) / (h - top), d = Math.abs(x - c + (f - 1) * (1 - v) * 1.6) / w; return d < 0.1 + v * 0.12 && v > 0.24 + f * 0.05 ? "!f4fffd" : d < 0.2 + v * 0.1 ? "!9ff5ee" : "!3fbfc6"; });
  return a;
}

export interface RavenLook { hat?: string; hero?: boolean; dip?: number; blink?: boolean; note?: boolean }

/** A festival hat; (x, y) is the crown of the head, in hundredths of the raven. */
function hat(a: Art, kind: string | undefined, x: number, y: number, u: number) {
  const P = (...p: Pt[]) => p.map(([i, j]) => [(x + i) * u, (y + j) * u] as Pt);
  if (kind === "christmas") { a.poly(P([-13, 2], [-6, -13], [-20, -17], [-24, -9], [-14, -8]), "#8f2f52"); a.poly(P([-13, 2], [-7, -14], [6, -10], [11, 2]), "#a83a63"); a.poly(P([-16, 0], [13, 0], [13, 6], [-16, 6]), "#fdf8ec"); a.oval((x - 23) * u, (y - 8) * u, 4.5 * u, 4.5 * u, "#fdf8ec"); }
  if (kind === "halloween") { a.poly(P([-11, 3], [-9, -25], [10, 3]), "#40344f"); a.poly(P([-20, 1], [18, 1], [18, 6], [-20, 6]), "#40344f"); a.poly(P([-11, -4], [7, -4], [9, 1], [-11, 1]), "#e2b23c"); }
}

/** Rows added above a perched raven that wears a hat. */
export const headroom = (s: number) => Math.round(s * 0.2);
/** Perched, facing right. `s` is its size in px. Feet rest at y = 0.88 s. */
export function ravenPerched(s: number, o: RavenLook = {}): Art {
  const a = new Art(s * 1.14, s), u = s / 100, d = (o.dip ?? 0) * 5, P = (...p: Pt[]) => p.map(([x, y]) => [x * u, y * u] as Pt);
  const lit = (base: number, k = 1) => (x: number, y: number) => ramp(R, base + k * (0.42 - (y / s) * 0.45 + (x / s - 0.5) * 0.12), x, y);
  a.poly(P([32, 58], [2, 89], [6, 96], [20, 95], [44, 72]), (x, y) => ((x + y) % 5 === 0 ? R[2] : R[0]));
  for (const [x, f] of [[46, 49], [54, 58]]) { a.line(x * u, 72 * u, f * u, 87 * u, R[0], Math.max(1, Math.round(u * 2.4))); a.rect((f - 4) * u, 86 * u, 13 * u, Math.max(1, 2.4 * u), R[0]); }
  a.poly(P([56, 27], [70, 36], [71, 52], [60, 69], [44, 77], [29, 71], [33, 50], [45, 34]), lit(0.28), true);
  a.poly(P([49, 37], [60, 47], [56, 62], [38, 78], [10, 91], [18, 73], [33, 50]), (x, y) => { const q = (x * 0.75 + y) / u; return q % 13 < 2.2 ? R[0] : ramp(R, 0.52 - (y / s - 0.4) * 0.5, x, y); }, true);
  a.poly(P([54, 32 + d], [55, 18 + d], [63, 9 + d], [75, 10 + d], [82, 18 + d], [80, 28 + d], [71, 37 + d], [60, 38 + d]), lit(0.36), true);
  a.poly(P([78, 14 + d], [89, 16 + d], [98, 23 + d], [97, 30 + d], [90, 25 + d], [78, 25 + d]), (_, y) => (y < (18 + d) * u ? R[3] : R[1]));
  a.poly(P([78, 25 + d], [92, 27 + d], [79, 31 + d]), R[0]);
  const e = Math.max(1, Math.round(u * 5));
  if (o.blink) a.rect(70 * u, (19 + d) * u, e + 1, 1, R[4]); else { a.rect(70 * u, (16.5 + d) * u, e, e, CREAM); a.rect(70 * u + (e >> 1), (16.5 + d) * u, Math.ceil(e / 2), Math.ceil(e / 1.5), R[0]); }
  if (o.hero) {
    a.poly(P([55, 34 + d], [42, 37], [27, 33], [22, 39], [34, 46], [50, 45]), (x, y) => (Math.floor(x / u / 5) % 3 === 0 ? SCARF[0] : y / u < 39 ? SCARF[2] : SCARF[1]));
    a.poly(P([52, 30 + d], [62, 34 + d], [79, 30 + d], [80, 37 + d], [66, 43 + d], [52, 39 + d]), (x, y) => (y / u > 38 + d ? SCARF[0] : x / u > 60 ? SCARF[2] : SCARF[1]));
  }
  if (o.note) { a.rect(88 * u, 25 * u, 24 * u, 17 * u, "#40344f"); a.rect(88 * u + 1, 25 * u + 1, 24 * u - 2, 17 * u - 2, CREAM); a.rect(98 * u, 32 * u, 2, 2, "#b5446b"); }
  if (!o.hat) return a;
  const up = headroom(s), b = new Art(a.w, a.h + up); b.d.set(a.d, up * a.w * 4); hat(b, o.hat, 67, 11 + d + up / u, u); return b;
}

/** One of `n` wing beats, facing right; the body's middle is at (0.55 s, 0.75 s). */
export function ravenFlying(s: number, frame: number, n: number, o: RavenLook = {}): Art {
  const a = new Art(s * 1.16, s * 1.4), u = s / 100, t = (frame / n) * Math.PI * 2, oy = 24, P = (p: Pt[]) => p.map(([x, y]) => [x * u, (y + oy) * u] as Pt);
  const bob = Math.sin(t + 1.2) * 2;
  const wing = (dx: number, dark: boolean) => {
    const a1 = Math.sin(t) * 1.05 + 0.18, a2 = Math.sin(t - 0.85) * 1.25 + 0.1, up = (k: number, l: number): Pt => [-l * 0.22 * (1 + Math.cos(k) * 0.4), -Math.sin(k) * l + 0.12 * l];
    const f: Pt = [64 + dx, 47 + bob], b: Pt = [36 + dx, 51 + bob], v1 = up(a1, 27), v2 = up(a2, 44), e: Pt = [f[0] + v1[0] + 6, f[1] + v1[1]], g: Pt = [e[0] - 29, e[1] + 5 + Math.cos(a1) * 4], tip: Pt = [e[0] + v2[0] - 2, e[1] + v2[1]];
    const c = (k: number) => R[Math.max(0, k - (dark ? 1 : 0))];
    for (let k = 4; k >= 0; k--) { const m = k / 4.6, q: Pt = [e[0] + (g[0] - e[0]) * m, e[1] + (g[1] - e[1]) * m], r: Pt = [tip[0] - k * 7, tip[1] + k * 5.4 * Math.sign(g[1] - tip[1] || 1)]; a.poly(P([[q[0] + 4, q[1]], [r[0] + 3, r[1]], [r[0] - 2, r[1] + 1], [q[0] - 6, q[1] + 2]]), c(k % 2 ? 1 : 2)); }
    a.poly(P([f, e, g, b]), (x, y) => ((x + y * 0.5) / u % 11 < 2 ? c(1) : c(Math.sin(t) > 0 ? 2 : 3)));
    a.line(f[0] * u, (f[1] + oy) * u, e[0] * u, (e[1] + oy) * u, c(4), Math.max(1, Math.round(u * 2)));
  };
  wing(9, true);
  a.poly(P([[30, 49 + bob], [3, 43], [-0, 50], [1, 58], [8, 64], [32, 60 + bob]]), (x, y) => ((y - x * 0.1) / u % 6 < 1.6 ? R[0] : R[1]));
  a.poly(P([[22, 53 + bob], [40, 45 + bob], [62, 42 + bob], [76, 46 + bob], [75, 57 + bob], [58, 65 + bob], [38, 64 + bob]]), (x, y) => ramp(R, 0.72 - ((y / u - oy - 42) / 24) * 0.7, x, y), true);
  a.poly(P([[70, 42 + bob], [78, 36 + bob], [88, 38 + bob], [92, 46 + bob], [87, 54 + bob], [74, 57 + bob]]), (x, y) => ramp(R, 0.76 - ((y / u - oy - 36) / 22) * 0.6, x, y), true);
  a.poly(P([[89, 41 + bob], [100, 43 + bob], [108, 50 + bob], [98, 51 + bob], [89, 52 + bob]]), (_, y) => (y / u - oy < 45 + bob ? R[3] : R[0]));
  const e = Math.max(1, Math.round(u * 5)); a.rect(83 * u, (42 + bob + oy) * u, e, e, CREAM); a.rect(83 * u + (e >> 1), (42 + bob + oy) * u, Math.ceil(e / 2), Math.ceil(e / 1.5), R[0]);
  if (o.hero) {
    const w = Math.sin(t * 2) * 4;
    a.poly(P([[71, 43 + bob], [58, 38 + w], [42, 35 - w], [40, 42 - w], [56, 46 + w], [71, 50 + bob]]), (x, y) => (Math.floor(x / u / 5) % 3 === 0 ? SCARF[0] : SCARF[1]));
    a.poly(P([[70, 41 + bob], [77, 38 + bob], [79, 56 + bob], [72, 58 + bob]]), (x) => (x / u > 74 ? SCARF[2] : SCARF[1]));
  }
  hat(a, o.hat, 82, 37 + bob + oy, u);
  if (o.note) { a.rect(98 * u, (49 + oy) * u, 18 * u, 13 * u, CREAM); }
  wing(0, false);
  return a;
}

/** Facing the reader. `look` -2..2 and `tilt` -1..1 aim the eyes. Feet at y = 1.18 s. */
export function owl(s: number, look: number, tilt: number, blink: boolean, glasses: boolean): Art {
  const a = new Art(s, s * 1.24), u = s / 100, h = look * 2.6, P = (...p: Pt[]) => p.map(([x, y]) => [x * u, y * u] as Pt);
  for (const x of [36, 58]) for (const k of [-5, 0, 5]) a.rect((x + k) * u, 112 * u, 3.4 * u, 7 * u, "#e2b23c");
  a.poly(P([38, 104], [62, 104], [58, 122], [42, 122]), O[0]);
  a.poly(P([50, 34], [78, 46], [86, 74], [76, 104], [50, 114], [24, 104], [14, 74], [22, 46]), (x, y) => ramp(O, 0.62 - (x / s - 0.5) * 0.5 - (y / s - 0.7) * 0.2, x, y), true);
  a.poly(P([50, 50], [67, 60], [69, 84], [60, 106], [50, 110], [40, 106], [31, 84], [33, 60]), (x, y) => { const v = Math.floor(y / u / 8), m = Math.abs(((x / u + v * 6) % 12) - 6); return Math.abs((y / u) % 8 - 2 - m * 0.55) < 1.1 ? O[2] : CREAM; }, true);
  for (const m of [0, 1]) { const f = (x: number) => (m ? 100 - x : x); a.poly(P([f(22), 48], [f(34), 58], [f(33), 86], [f(24), 108], [f(13), 92], [f(11), 68]), (x, y) => ((y / u + Math.abs(x / u - 50) * 0.5) % 11 < 2.2 ? O[0] : ramp(O, (m ? 0.3 : 0.5) - (y / s - 0.8) * 0.3, x, y)), true); }
  a.poly(P([17 + h * 0.4, 3], [31 + h, 14], [50 + h, 16], [69 + h, 14], [83 + h * 0.4, 3], [86 + h * 0.6, 32], [77 + h * 0.6, 50], [50 + h * 0.6, 58], [23 + h * 0.6, 50], [14 + h * 0.6, 32]), (x, y) => ramp(O, 0.66 - (x / s - 0.5) * 0.45 - (y / s) * 0.3, x, y));
  a.poly(P([44 + h, 14], [56 + h, 14], [50 + h, 36]), O[4]);
  for (const x of [33, 67]) {
    a.oval((x + h) * u, 34 * u, 17 * u, 16 * u, (i, j) => (((i / u - x - h) ** 2 + (j / u - 34) ** 2) > 190 ? O[3] : CREAM));
    if (blink) { a.rect((x + h - 9) * u, 34 * u, 18 * u, Math.max(1, 2.4 * u), O[0]); continue; }
    a.oval((x + h) * u, 34 * u, 10.5 * u, 10.5 * u, "#eeb93f");
    a.oval((x + h * 1.7) * u, (34 + tilt * 3) * u, 6 * u, 6 * u, "#1b2140");
    a.rect((x + h * 1.7 - 4) * u, (30 + tilt * 3) * u, Math.max(1, 3 * u), Math.max(1, 3 * u), "#ffffff");
  }
  if (glasses) { for (const x of [33, 67]) a.oval((x + h) * u, 34 * u, 17.5 * u, 17 * u, (i, j) => (((i + 0.5) / u - x - h) ** 2 / 15 ** 2 + ((j + 0.5) / u - 34) ** 2 / 14.4 ** 2 > 1 ? "#1b2140" : undefined)); a.rect((49 + h) * u, 31 * u, 3 * u, 2 * u, "#1b2140"); }
  a.poly(P([45 + h * 1.2, 40], [55 + h * 1.2, 40], [50 + h * 1.3, 53]), (x) => (x / u > 50 + h * 1.2 ? "#a97a22" : "#e2b23c"));
  return a;
}
