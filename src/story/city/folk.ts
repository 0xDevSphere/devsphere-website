// The people of the city, in the same proportions as the woman: slim, in coats, each a little different.
import { Art, hash, SHADOW } from "../paint";

const COAT = [
    ["#23304f", "#35507a", "#5278a6"],
    ["#4a2740", "#743b59", "#a05a76"],
    ["#5a4526", "#8c6c38", "#b89351"],
    ["#1f4149", "#2f656c", "#4d9096"],
    ["#3d3457", "#5b4d7e", "#8272a8"],
    ["#5b5668", "#8a8598", "#b9b3c4"],
  ],
  SKIN = [
    ["#6b4338", "#8f5f4b"],
    ["#8a5a48", "#b57f64"],
    ["#a0705a", "#cf9d80"],
    ["#553429", "#76503f"],
  ],
  HAIR = ["#17142a", "#2a1d28", "#3b2a2c", "#20243f"],
  LEGS = ["#1d2140", "#2b2540", "#262c4c"],
  INK = "#12132a";
export type Do = "walk" | "stand" | "phone" | "wave" | "cheer" | "sit";
export const FOLK = { w: 60, h: 84, cx: 28, foot: 80 };

/** One person facing right. `f` 0..7 is the step; `wear` is what the weather asks for. */
export function citizen(k: number, f: number, act: Do, wear: "rain" | "snow" | "", crew = false): Art {
  const a = new Art(FOLK.w, FOLK.h),
    r = (q: number) => hash(k * 17.3 + q),
    [c0, c1, c2] = crew ? ["#5a2c47", "#8f4d6c", "#b06a83"] : COAT[Math.floor(r(1) * 6)],
    [s0, s1] = crew ? SKIN[2] : SKIN[Math.floor(r(2) * 4)],
    hair = HAIR[Math.floor(r(3) * 4)],
    leg = LEGS[Math.floor(r(4) * 3)],
    long = !crew && r(5) > 0.5, // hair
    coat = r(6) > 0.45, // a long coat, otherwise a jacket
    small = Math.round(r(7) * 6), // not everybody is as tall
    walk = act === "walk",
    sit = act === "sit",
    s = (f / 8) * Math.PI * 2,
    p = walk ? 1 : 0,
    bob = walk ? Math.round(Math.abs(Math.cos(s))) : act === "cheer" ? (f % 4 < 2 ? -3 : 0) : f > 4 ? 1 : 0,
    x = FOLK.cx,
    foot = FOLK.foot,
    hip = foot - 28 + small * 0.4 + bob + (sit ? 13 : 0),
    neck = hip - 21 + small * 0.6;
  a.oval(x, foot, 10, 2, SHADOW);
  const step = (ph: number, c: string, dx: number) => {
    const sw = Math.sin(ph) * 0.46 * p,
      bend = Math.max(0, Math.cos(ph)) * 0.6 * p,
      l = (foot - 3 - hip) / 2,
      kx = x + dx + Math.sin(sw) * l,
      ky = hip + Math.cos(sw) * l,
      ex = kx + Math.sin(sw - bend) * l,
      ey = Math.min(foot - 3, ky + Math.cos(sw - bend) * l) + (act === "cheer" ? bob : 0);
    a.line(x + dx, hip, kx, ky, c, 4);
    a.line(kx, ky, ex, ey, c, 4);
    a.rect(ex - 2, ey, 7, 3, INK);
  };
  const arm = (x1: number, y1: number, x2: number, y2: number, c: string) => {
    a.line(x, neck + 5, x + x1, neck + y1, c, 4);
    a.line(x + x1, neck + y1, x + x2, neck + y2, c, 3);
    a.rect(x + x2 - 1, neck + y2 - 1, 3, 3, s1);
  };
  if (sit) {
    a.line(x, hip, x + 11, hip - 1, leg, 5);
    a.line(x + 11, hip, x + 12, foot - 2, leg, 4);
    a.rect(x + 10, foot - 3, 7, 3, INK);
  } else {
    step(s + Math.PI, INK, 2);
    step(s, leg, -1);
  }
  // far arm
  if (walk) arm(Math.sin(s) * 5, 13, Math.sin(s) * 8 + 2, 21, c0);
  if (act === "cheer") arm(-7, 0, -8 - (f % 2), -12, c0);
  if (r(8) > 0.55) {
    a.rect(x - 11, neck + 3, 7, 14, c0); // a backpack
    a.rect(x - 11, neck + 3, 7, 3, HAIR[3]);
  }
  // the coat: light from the right, folds below the belt
  const hem = hip + (coat && !sit ? 11 : 3),
    sway = walk ? Math.sin(s * 2) * 1.2 : 0;
  a.poly(
    [
      [x - 4, neck],
      [x + 4, neck],
      [x + 6, neck + 6],
      [x + 5, hip - 4],
      [x + 7 + sway, hem],
      [x - 8 - sway - p, hem + 1],
      [x - 6, hip - 4],
      [x - 6, neck + 5],
    ],
    (i, j) => (i > x + 3 ? c2 : i < x - 3 || (j > hip - 2 && (i + 50) % 5 < 1) ? c0 : c1),
  );
  a.rect(x - 6, hip - 4, 12, 1, c0);
  a.line(x + 3, neck + 3, x + 4, hem - 1, c0);
  // near arm
  if (walk) arm(-Math.sin(s) * 5 - 1, 13, -Math.sin(s) * 8 + 1, 21, c0);
  else if (act === "phone") arm(1, 13, 9, 8, c0);
  else if (act === "wave") arm(7, 3, f % 4 < 2 ? 11 : 7, -9, c0);
  else if (act === "cheer") arm(7, 0, 8 + (f % 2), -12, c0);
  else if (sit) arm(1, 12, 9, 14, c0);
  else arm(-2, 12, -1, 21, c0);
  if (act === "phone") {
    a.rect(x + 9, neck + 3, 3, 6, INK);
    a.rect(x + 9, neck + 4, 1, 4, "!8fd6dd");
  }
  // head
  const hx = x + 1,
    hy = neck - 6 + (act === "phone" || sit ? 1 : 0);
  if (long) a.rect(hx - 7, hy - 3, 5, 15, hair);
  a.rect(hx - 1, hy + 4, 4, 4, s0);
  a.oval(hx + 0.5, hy, 5.5, 6.5, (i, j) => (i < hx - 1 || j > hy + 4 ? s0 : s1));
  a.rect(hx + 6, hy + 1, 1, 2, s1);
  a.rect(hx + 3, hy - 1, 2, 2, INK);
  a.poly(
    [
      [hx - 6, hy + 3],
      [hx - 6, hy - 5],
      [hx - 2, hy - 8],
      [hx + 4, hy - 7],
      [hx + 6, hy - 3],
      [hx, hy - 3],
      [hx - 2, hy + 2],
    ],
    hair,
  );
  if (crew) {
    // the club hood and the raven's yellow scarf
    a.poly(
      [
        [hx - 8, hy + 7],
        [hx - 8, hy - 5],
        [hx - 3, hy - 10],
        [hx + 4, hy - 9],
        [hx + 6, hy - 4],
        [hx + 1, hy - 4],
        [hx - 1, hy + 6],
      ],
      (i) => (i < hx - 5 ? c0 : c1),
    );
    a.rect(x - 5, neck - 1, 11, 4, "#e2b23c");
    a.rect(x - 9, neck + 1, 5, 3, "#a97a22");
  } else if (wear === "snow") {
    const [h0, h1] = COAT[Math.floor(r(9) * 6)].slice(1);
    a.rect(hx - 6, hy - 8, 12, 5, h1);
    a.rect(hx - 6, hy - 4, 12, 2, h0);
    a.rect(x - 5, neck - 1, 10, 4, h0); // hat and scarf
    a.rect(x - 7, neck + 1, 3, 9, h0);
  } else if (r(10) > 0.7) a.rect(x - 5, neck - 1, 10, 3, COAT[Math.floor(r(9) * 6)][2]);
  if (!crew && wear === "rain" && (walk || act === "stand") && r(11) > 0.45) {
    const u = COAT[Math.floor(r(12) * 6)];
    a.line(x + 6, neck + 9, x + 6, hy - 14, INK);
    a.poly(
      [
        [x - 13, hy - 9],
        [x - 7, hy - 16],
        [x + 5, hy - 20],
        [x + 17, hy - 16],
        [x + 23, hy - 9],
      ],
      (i, j) => (j < hy - 15 ? u[2] : (i + 40) % 9 < 1 ? u[0] : u[1]),
    );
    a.rect(x + 4, neck + 8, 4, 3, s1);
  }
  return a;
}
