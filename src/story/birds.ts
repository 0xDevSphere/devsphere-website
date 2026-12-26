import { Art, mood, ramp, type Pt } from "./paint";
const CREAM = "#f6ead6",
  BONE = ["#6b5a5e", "#a8968c", "#d8cab4", "#efe6d2"];
// living colours, and what is left of the birds at Halloween
const skin = () =>
  mood.cursed
    ? {
        R: ["#07050b", "#120c1a", "#1f1526", "#33213a", "#523449"],
        SCARF: ["#4a0f1c", "#7d1a2a", "#a52a36"],
        O: ["#120d18", "#241a2a", "#3d2d3d", "#5e4a52", "#857068"],
      }
    : {
        R: ["#1b2140", "#28325a", "#3a4a7a", "#5871a6", "#8fabd0"],
        SCARF: ["#a97a22", "#e2b23c", "#f6d678"],
        O: ["#40344f", "#5f4c66", "#857084", "#b39da0", "#dcc7ba"],
      };

/** The raven's soul lantern: dark steel, cold blue fire. Hangs from the middle of its top edge; `f` 0..2 is the flame. */
export function lantern(w: number, f: number): Art {
  const h = Math.round(w * 1.62),
    a = new Art(w, h),
    c = (w - 1) / 2,
    S = ["#171c33", "#2b3350", "#47527a", "#7381a8"],
    q = Math.round(w * 0.2),
    top = Math.round(h * 0.4);
  a.rect(c - 1, 0, 3, 2, S[2]);
  a.rect(c - 2, 2, 1, 3, S[2]);
  a.rect(c + 2, 2, 1, 3, S[1]); // the ring
  a.rect(c - w * 0.17, 5, w * 0.4, top - 7, (x) => (x < c ? S[2] : S[1]));
  a.rect(q, top - 3, w - q * 2, 2, S[3]);
  a.rect(0, top - 1, w, 2, (x) => (x < c ? S[2] : S[1])); // the cap
  a.rect(0, top + 1, w, h - top - 1, (x, y) => (y >= h - 2 ? S[0] : x < 2 ? S[2] : x >= w - 2 ? S[0] : S[1]));
  a.rect(2, top + 2, w - 4, h - top - 5, (x, y) => {
    const v = (y - top) / (h - top),
      d = Math.abs(x - c + (f - 1) * (1 - v) * 1.6) / w;
    return d < 0.1 + v * 0.12 && v > 0.24 + f * 0.05 ? "!f4fffd" : d < 0.2 + v * 0.1 ? "!9ff5ee" : "!3fbfc6";
  });
  return a;
}

export type Pose = "" | "look" | "caw" | "stretch";
export interface RavenLook {
  hat?: string;
  hero?: boolean;
  dip?: number;
  blink?: boolean;
  note?: boolean;
  pose?: Pose;
}
/** What a resting raven does, second by second: nods, looks round, stretches its wings, hops, calls. */
export function idle(t: number): { dip: number; blink: boolean; pose: Pose; hop: number } {
  const q = ((t % 15) + 15) % 15,
    on = (a: number, b: number) => q > a && q < b;
  return {
    dip: on(1.2, 1.5) || on(1.8, 2.1) || on(9.2, 9.5) ? 1 : 0,
    blink: t % 3.3 < 0.13,
    pose: on(3.2, 5)
      ? "look"
      : on(6.4, 7.6) && Math.floor(q * 6) % 2 === 0
        ? "stretch"
        : on(11, 11.4) || on(11.6, 12)
          ? "caw"
          : "",
    hop: on(13, 13.9) ? Math.abs(Math.sin((q - 13) * 7)) * 5 : 0,
  };
}
/** Where the lantern hangs, as a share of the bird's size from its left and top. */
export const beak = (pose: Pose = "", dip = 0): Pt => [pose === "look" ? 0.37 : 0.95, 0.26 + dip * 0.05];

/** A festival hat; (x, y) is the crown of the head, in hundredths of the raven. */
function hat(a: Art, kind: string | undefined, x: number, y: number, u: number) {
  const P = (...p: Pt[]) => p.map(([i, j]) => [(x + i) * u, (y + j) * u] as Pt);
  if (kind === "christmas") {
    a.poly(P([-13, 2], [-6, -13], [-20, -17], [-24, -9], [-14, -8]), "#8f2f52");
    a.poly(P([-13, 2], [-7, -14], [6, -10], [11, 2]), "#a83a63");
    a.poly(P([-16, 0], [13, 0], [13, 6], [-16, 6]), "#fdf8ec");
    a.oval((x - 23) * u, (y - 8) * u, 4.5 * u, 4.5 * u, "#fdf8ec");
  }
}

/** Rows added above a perched raven that wears a hat. */
export const headroom = (s: number) => Math.round(s * 0.2);
/** Perched, facing right. `s` is its size in px. Feet rest at y = 0.88 s. */
export function ravenPerched(s: number, o: RavenLook = {}): Art {
  const { R, SCARF } = skin(),
    dead = mood.cursed,
    back = o.pose === "look",
    M = (x: number) => (back ? 132 - x : x),
    H = (...p: Pt[]) => p.map(([x, y]) => [M(x) * u, y * u] as Pt),
    gape = o.pose === "caw" ? 6 : 0;
  const a = new Art(s * 1.14, s),
    u = s / 100,
    d = (o.dip ?? 0) * 5,
    P = (...p: Pt[]) => p.map(([x, y]) => [x * u, y * u] as Pt);
  const lit =
    (base: number, k = 1) =>
    (x: number, y: number) =>
      ramp(R, base + k * (0.42 - (y / s) * 0.45 + (x / s - 0.5) * 0.12), x, y);
  a.poly(P([32, 58], [2, 89], [6, 96], [20, 95], [44, 72]), (x, y) => ((x + y) % 5 === 0 ? R[2] : R[0]));
  for (const [x, f] of [
    [46, 49],
    [54, 58],
  ]) {
    a.line(x * u, 72 * u, f * u, 87 * u, dead ? BONE[1] : R[0], Math.max(1, Math.round(u * 2.4)));
    a.rect((f - 4) * u, 86 * u, 13 * u, Math.max(1, 2.4 * u), dead ? BONE[1] : R[0]);
  }
  if (o.pose === "stretch")
    a.poly(P([38, 58], [24, 34], [14, 6], [20, 9], [24, 2], [31, 10], [37, 4], [43, 16], [50, 14], [56, 40]), (x, y) =>
      ((x * 1.3 - y * 0.4) / u) % 9 < 2 ? R[0] : R[2],
    );
  a.poly(P([56, 27], [70, 36], [71, 52], [60, 69], [44, 77], [29, 71], [33, 50], [45, 34]), lit(0.28), true);
  if (o.pose !== "stretch")
    a.poly(
      P([49, 37], [60, 47], [56, 62], [38, 78], [10, 91], [18, 73], [33, 50]),
      (x, y) => {
        const q = (x * 0.75 + y) / u;
        return q % 13 < 2.2 ? R[0] : ramp(R, 0.52 - (y / s - 0.4) * 0.5, x, y);
      },
      true,
    );
  if (dead) {
    for (let k = 0; k < 4; k++)
      a.line(
        (50 + k) * u,
        (46 + k * 6) * u,
        (67 - k * 2) * u,
        (44 + k * 6.5) * u,
        k % 2 ? BONE[1] : BONE[2],
        Math.max(1, Math.round(u * 2)),
      );
    a.line(62 * u, 40 * u, 61 * u, 68 * u, BONE[1], Math.max(1, Math.round(u * 2))); // ribs
    for (const [x, y] of [
      [9, 88],
      [17, 81],
      [27, 74],
      [34, 82],
      [24, 88],
    ])
      a.poly(P([x, y], [x + 5, y + 2], [x + 1, y + 10]), R[1]); // torn feathers
    a.poly(P([56, 34 + d], [64, 30 + d], [70, 36 + d], [64, 42 + d]), (_, y) =>
      Math.floor(y / u) % 4 < 2 ? BONE[2] : BONE[0],
    ); // the neck
    a.poly(
      H([55, 26 + d], [57, 14 + d], [66, 8 + d], [77, 10 + d], [83, 18 + d], [80, 28 + d], [70, 33 + d], [60, 32 + d]),
      (x, y) => ramp(BONE, 0.95 - (y / u - 8 - d) / 34, x, y),
      true,
    );
    a.poly(
      H(
        [79, 15 + d - gape],
        [91, 17 + d - gape],
        [101, 27 + d - gape],
        [98, 33 + d - gape],
        [90, 26 + d - gape],
        [79, 24 + d],
      ),
      (_, y) => (y < (19 + d) * u ? BONE[3] : BONE[1]),
    );
    a.poly(H([78, 27 + d], [92, 28 + d + gape], [79, 32 + d + gape * 0.5]), BONE[0]);
    a.line(M(60) * u, (12 + d) * u, M(65) * u, (19 + d) * u, BONE[0]);
    for (let k = 0; k < 4; k++) a.rect(M(81 + k * 3) * u, (25 + d) * u, 1, Math.max(1, 3 * u), R[0]); // a crack, and the teeth it should not have
    a.oval(M(72) * u, (18.5 + d) * u, 6 * u, 6 * u, R[0]);
    if (!o.blink) {
      const e = Math.max(1, Math.round(u * 4));
      a.rect(M(72) * u - e / 2, (18.5 + d) * u - e / 2, e, e, "!e0607c");
      a.rect(M(72) * u - e / 4, (18.5 + d) * u - e / 4, Math.ceil(e / 2), Math.ceil(e / 2), "!fffaf0");
    }
  } else {
    a.poly(
      H([54, 32 + d], [55, 18 + d], [63, 9 + d], [75, 10 + d], [82, 18 + d], [80, 28 + d], [71, 37 + d], [60, 38 + d]),
      lit(0.36),
      true,
    );
    a.poly(
      H([78, 14 + d], [89, 16 + d - gape], [98, 23 + d - gape], [97, 30 + d - gape], [90, 25 + d - gape], [78, 25 + d]),
      (_, y) => (y < (18 + d) * u ? R[3] : R[1]),
    );
    a.poly(H([78, 25 + d], [92, 27 + d + gape], [79, 31 + d + gape * 0.5]), R[0]);
    const e = Math.max(1, Math.round(u * 5));
    const ex = back ? M(70) * u - e : 70 * u;
    if (o.blink) a.rect(ex, (19 + d) * u, e + 1, 1, R[4]);
    else {
      a.rect(ex, (16.5 + d) * u, e, e, CREAM);
      a.rect(ex + (back ? 0 : e >> 1), (16.5 + d) * u, Math.ceil(e / 2), Math.ceil(e / 1.5), R[0]);
    }
  }
  if (o.hero) {
    a.poly(P([55, 34 + d], [42, 37], [27, 33], [22, 39], [34, 46], [50, 45]), (x, y) =>
      Math.floor(x / u / 5) % 3 === 0 ? SCARF[0] : y / u < 39 ? SCARF[2] : SCARF[1],
    );
    a.poly(P([52, 30 + d], [62, 34 + d], [79, 30 + d], [80, 37 + d], [66, 43 + d], [52, 39 + d]), (x, y) =>
      y / u > 38 + d ? SCARF[0] : x / u > 60 ? SCARF[2] : SCARF[1],
    );
  }
  if (o.note) {
    a.rect(88 * u, 25 * u, 24 * u, 17 * u, "#40344f");
    a.rect(88 * u + 1, 25 * u + 1, 24 * u - 2, 17 * u - 2, CREAM);
    a.rect(98 * u, 32 * u, 2, 2, "#b5446b");
  }
  if (o.hat !== "christmas") return a;
  const up = headroom(s),
    b = new Art(a.w, a.h + up);
  b.d.set(a.d, up * a.w * 4);
  hat(b, o.hat, back ? 63 : 67, 11 + d + up / u, u);
  return b;
}

/** One of `n` wing beats, facing right; the body's middle is at (0.55 s, 0.75 s). */
export function ravenFlying(s: number, frame: number, n: number, o: RavenLook = {}): Art {
  const { R, SCARF } = skin(),
    dead = mood.cursed,
    a = new Art(s * 1.16, s * 1.4),
    u = s / 100,
    t = (frame / n) * Math.PI * 2,
    oy = 24,
    P = (p: Pt[]) => p.map(([x, y]) => [x * u, (y + oy) * u] as Pt);
  const bob = Math.sin(t + 1.2) * 2;
  const wing = (dx: number, dark: boolean) => {
    const a1 = Math.sin(t) * 1.05 + 0.18,
      a2 = Math.sin(t - 0.85) * 1.25 + 0.1,
      up = (k: number, l: number): Pt => [-l * 0.22 * (1 + Math.cos(k) * 0.4), -Math.sin(k) * l + 0.12 * l];
    const f: Pt = [64 + dx, 47 + bob],
      b: Pt = [36 + dx, 51 + bob],
      v1 = up(a1, 27),
      v2 = up(a2, 44),
      e: Pt = [f[0] + v1[0] + 6, f[1] + v1[1]],
      g: Pt = [e[0] - 29, e[1] + 5 + Math.cos(a1) * 4],
      tip: Pt = [e[0] + v2[0] - 2, e[1] + v2[1]];
    const c = (k: number) => R[Math.max(0, k - (dark ? 1 : 0))];
    for (let k = 4; k >= 0; k--) {
      if (dead && k % 2) continue;
      const m = k / 4.6,
        q: Pt = [e[0] + (g[0] - e[0]) * m, e[1] + (g[1] - e[1]) * m],
        r: Pt = [tip[0] - k * 7, tip[1] + k * 5.4 * Math.sign(g[1] - tip[1] || 1)];
      a.poly(
        P([
          [q[0] + 4, q[1]],
          [r[0] + 3, r[1]],
          [r[0] - 2, r[1] + 1],
          [q[0] - 6, q[1] + 2],
        ]),
        c(k % 2 ? 1 : 2),
      );
    }
    a.poly(P([f, e, g, b]), (x, y) => (((x + y * 0.5) / u) % 11 < 2 ? c(1) : c(Math.sin(t) > 0 ? 2 : 3)));
    a.line(
      f[0] * u,
      (f[1] + oy) * u,
      e[0] * u,
      (e[1] + oy) * u,
      dead ? BONE[dark ? 0 : 2] : c(4),
      Math.max(1, Math.round(u * 2)),
    );
    if (dead)
      a.line(
        e[0] * u,
        (e[1] + oy) * u,
        tip[0] * u,
        (tip[1] + oy) * u,
        BONE[dark ? 0 : 1],
        Math.max(1, Math.round(u * 2)),
      );
  };
  wing(9, true);
  a.poly(
    P([
      [30, 49 + bob],
      [3, 43],
      [-0, 50],
      [1, 58],
      [8, 64],
      [32, 60 + bob],
    ]),
    (x, y) => (((y - x * 0.1) / u) % 6 < 1.6 ? R[0] : R[1]),
  );
  a.poly(
    P([
      [22, 53 + bob],
      [40, 45 + bob],
      [62, 42 + bob],
      [76, 46 + bob],
      [75, 57 + bob],
      [58, 65 + bob],
      [38, 64 + bob],
    ]),
    (x, y) => ramp(R, 0.72 - ((y / u - oy - 42) / 24) * 0.7, x, y),
    true,
  );
  a.poly(
    P([
      [70, 42 + bob],
      [78, 36 + bob],
      [88, 38 + bob],
      [92, 46 + bob],
      [87, 54 + bob],
      [74, 57 + bob],
    ]),
    (x, y) => ramp(dead ? BONE : R, 0.76 - ((y / u - oy - 36) / 22) * 0.6, x, y),
    true,
  );
  a.poly(
    P([
      [89, 41 + bob],
      [100, 43 + bob],
      [108, 50 + bob],
      [98, 51 + bob],
      [89, 52 + bob],
    ]),
    (_, y) => (y / u - oy < 45 + bob ? (dead ? BONE[3] : R[3]) : dead ? BONE[0] : R[0]),
  );
  const e = Math.max(1, Math.round(u * 5));
  a.rect(83 * u, (42 + bob + oy) * u, e, e, dead ? "!e0607c" : CREAM);
  if (!dead) a.rect(83 * u + (e >> 1), (42 + bob + oy) * u, Math.ceil(e / 2), Math.ceil(e / 1.5), R[0]);
  if (o.hero) {
    const w = Math.sin(t * 2) * 4;
    a.poly(
      P([
        [71, 43 + bob],
        [58, 38 + w],
        [42, 35 - w],
        [40, 42 - w],
        [56, 46 + w],
        [71, 50 + bob],
      ]),
      (x, y) => (Math.floor(x / u / 5) % 3 === 0 ? SCARF[0] : SCARF[1]),
    );
    a.poly(
      P([
        [70, 41 + bob],
        [77, 38 + bob],
        [79, 56 + bob],
        [72, 58 + bob],
      ]),
      (x) => (x / u > 74 ? SCARF[2] : SCARF[1]),
    );
  }
  hat(a, o.hat, 82, 37 + bob + oy, u);
  if (o.note) {
    a.rect(98 * u, (49 + oy) * u, 18 * u, 13 * u, CREAM);
  }
  wing(0, false);
  return a;
}

/** Facing the reader. `look` -2..2 and `tilt` -1..1 aim the eyes. Feet at y = 1.18 s. */
export function owl(s: number, look: number, tilt: number, blink: boolean, glasses: boolean): Art {
  const { O } = skin(),
    a = new Art(s, s * 1.24),
    u = s / 100,
    h = look * 2.6,
    P = (...p: Pt[]) => p.map(([x, y]) => [x * u, y * u] as Pt);
  for (const x of [36, 58]) for (const k of [-5, 0, 5]) a.rect((x + k) * u, 112 * u, 3.4 * u, 7 * u, "#e2b23c");
  a.poly(P([38, 104], [62, 104], [58, 122], [42, 122]), O[0]);
  a.poly(
    P([50, 34], [78, 46], [86, 74], [76, 104], [50, 114], [24, 104], [14, 74], [22, 46]),
    (x, y) => ramp(O, 0.62 - (x / s - 0.5) * 0.5 - (y / s - 0.7) * 0.2, x, y),
    true,
  );
  a.poly(
    P([50, 50], [67, 60], [69, 84], [60, 106], [50, 110], [40, 106], [31, 84], [33, 60]),
    (x, y) => {
      const v = Math.floor(y / u / 8),
        m = Math.abs(((x / u + v * 6) % 12) - 6);
      return Math.abs(((y / u) % 8) - 2 - m * 0.55) < 1.1 ? O[2] : CREAM;
    },
    true,
  );
  for (const m of [0, 1]) {
    const f = (x: number) => (m ? 100 - x : x);
    a.poly(
      P([f(22), 48], [f(34), 58], [f(33), 86], [f(24), 108], [f(13), 92], [f(11), 68]),
      (x, y) =>
        (y / u + Math.abs(x / u - 50) * 0.5) % 11 < 2.2 ? O[0] : ramp(O, (m ? 0.3 : 0.5) - (y / s - 0.8) * 0.3, x, y),
      true,
    );
  }
  a.poly(
    P(
      [17 + h * 0.4, 3],
      [31 + h, 14],
      [50 + h, 16],
      [69 + h, 14],
      [83 + h * 0.4, 3],
      [86 + h * 0.6, 32],
      [77 + h * 0.6, 50],
      [50 + h * 0.6, 58],
      [23 + h * 0.6, 50],
      [14 + h * 0.6, 32],
    ),
    (x, y) => ramp(O, 0.66 - (x / s - 0.5) * 0.45 - (y / s) * 0.3, x, y),
  );
  a.poly(P([44 + h, 14], [56 + h, 14], [50 + h, 36]), O[4]);
  for (const x of [33, 67]) {
    a.oval((x + h) * u, 34 * u, 17 * u, 16 * u, (i, j) =>
      (i / u - x - h) ** 2 + (j / u - 34) ** 2 > 190 ? O[3] : CREAM,
    );
    if (blink) {
      a.rect((x + h - 9) * u, 34 * u, 18 * u, Math.max(1, 2.4 * u), O[0]);
      continue;
    }
    a.oval((x + h) * u, 34 * u, 10.5 * u, 10.5 * u, mood.cursed ? "!e0607c" : "#eeb93f");
    a.oval((x + h * 1.7) * u, (34 + tilt * 3) * u, 6 * u, 6 * u, "#1b2140");
    a.rect((x + h * 1.7 - 4) * u, (30 + tilt * 3) * u, Math.max(1, 3 * u), Math.max(1, 3 * u), "#ffffff");
  }
  if (glasses) {
    for (const x of [33, 67])
      a.oval((x + h) * u, 34 * u, 17.5 * u, 17 * u, (i, j) =>
        ((i + 0.5) / u - x - h) ** 2 / 15 ** 2 + ((j + 0.5) / u - 34) ** 2 / 14.4 ** 2 > 1 ? "#1b2140" : undefined,
      );
    a.rect((49 + h) * u, 31 * u, 3 * u, 2 * u, "#1b2140");
  }
  a.poly(P([45 + h * 1.2, 40], [55 + h * 1.2, 40], [50 + h * 1.3, 53]), (x) =>
    x / u > 50 + h * 1.2 ? "#a97a22" : "#e2b23c",
  );
  return a;
}
