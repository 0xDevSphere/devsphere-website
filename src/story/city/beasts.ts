// The fox and the wolf. One is saved and walks with her; the other falls apart into the letters it was written in.
import { Art, hash, SHADOW } from "../paint";

export type Beast = "fox" | "wolf";
export type Pose = "run" | "stand" | "sit" | "lie";
export const BOX = { w: 78, h: 60, cx: 38, foot: 55 };
type Pt = [number, number];
const INK = "#15132a",
  // dark, middle, light, belly, legs
  FUR: Record<Beast, string[]> = {
    fox: ["#6a2c38", "#a04a4b", "#c97468", "#f3e2d3", "#2c1d2e"],
    wolf: ["#2f3654", "#56628a", "#8d9abb", "#dde3ee", "#2a3050"],
  };

/** One of them, facing right. `f` 0..7 is the step, or the breath while it rests. */
export function beast(kind: Beast, pose: Pose, f: number): Art {
  const a = new Art(BOX.w, BOX.h),
    [dark, mid, light, belly, sock] = FUR[kind],
    k = kind === "wolf" ? 1.18 : 1, // the wolf is bigger
    { cx: x, foot } = BOX,
    s = (f / 8) * Math.PI * 2,
    run = pose === "run",
    breath = run ? Math.round(Math.sin(s * 2) * 1.2) : f > 3 && pose !== "lie" ? 1 : 0,
    at = (dx: number, dy: number): Pt => [x + dx * k, foot - dy * k + breath],
    // fur is lighter where the light falls, with a rough edge between the tones
    fur = (top: number) => (i: number, j: number) => {
      const d = (foot - j + breath) / k - top + hash(i * 3.1 + (j >> 1) * 7) * 2.4;
      return d > 0 ? light : d > -7 ? mid : dark;
    };
  a.oval(x, foot, 21 * k, 2.4, SHADOW);

  /** A leg from the body to the ground: upper part, then the paw. */
  const leg = (dx: number, top: number, phase: number, far: boolean, hind: boolean) => {
    const sw = run ? Math.sin(s + phase) * 7.5 : 0,
      up = run ? Math.max(0, Math.cos(s + phase)) * 5 : 0,
      [hx, hy] = at(dx, top),
      px = hx + sw * k,
      py = foot - 1 - up,
      jx = (hx + px) / 2 + (hind ? -2.4 : 1.2) * k,
      jy = (hy + py) / 2;
    a.line(hx, hy, jx, jy, far ? dark : mid, 4);
    a.line(jx, jy, px, py - 1, far ? INK : sock, 3);
    a.rect(px, py - 1, 5, 2, far ? INK : sock);
  };
  /** The head, its neck at `p`; `drop` lowers the nose. */
  const head = ([hx, hy]: Pt, drop = 0) => {
    const q = (dx: number, dy: number): Pt => [hx + dx * k, hy - dy * k + (dx > 3 ? drop : 0)],
      long = kind === "fox" ? 15 : 16;
    a.poly([q(-2, 6), q(-1, 15), q(4, 7)], dark); // far ear
    a.poly([q(-6, -5), q(-6, 4), q(-2, 8), q(4, 7), q(8, 3), q(long, 1), q(long, -1.5), q(8, -4), q(2, -6)], (_, j) =>
      j < hy - 4.5 * k ? light : mid,
    );
    a.poly([q(-4, -6), q(1, -2), q(8, -1), q(long, -1), q(long - 1, -3), q(7, -5), q(1, -7)], belly); // cheek and jaw
    a.poly([q(-5, 5), q(-3, 15), q(2, 7)], mid);
    a.poly([q(-3.6, 6), q(-2.6, 12), q(0.4, 7)], INK);
    const [nx, ny] = q(long, 1);
    a.rect(nx - 1, ny - 1, 3, 3, INK);
    const [ex, ey] = q(5, 3.4);
    if (pose === "lie") a.rect(ex - 1, ey + 1, 4, 1, INK);
    else {
      a.rect(ex, ey, 2, 2, INK);
      a.px(ex + 1, ey, kind === "fox" ? "!ffe2a0" : "!bff3f0");
    }
  };
  /** The tail as a row of circles along a curve; its end is pale. */
  const tail = (p: Pt[], fat: number) => {
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = (m: 0 | 1) => (1 - t) ** 2 * p[0][m] + 2 * t * (1 - t) * p[1][m] + t * t * p[2][m],
        r = (1.6 + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.9) * fat) * k,
        cy = c(1);
      a.oval(c(0), cy, r, r, t > 0.76 ? (kind === "fox" ? belly : dark) : (_, j) => (j < cy - r * 0.3 ? light : mid));
    }
  };
  const fat = kind === "fox" ? 4.2 : 3;

  if (pose === "lie") {
    const y = f > 3 ? 1 : 0;
    tail([at(-15, 5), at(-25, 3), at(-27, 3)], fat - 0.8);
    a.poly([at(-18, 1), at(-18, 9 + y), at(-9, 14 + y), at(4, 12 + y), at(12, 8), at(13, 1)], fur(9), true);
    a.line(...at(-10, 2), ...at(-3, 1.5), sock, 3);
    a.line(...at(8, 3), ...at(23, 1.5), sock, 3);
    head(at(15, 6), 2);
    return a;
  }
  if (pose === "sit") {
    tail([at(-10, 3), at(-22, 2), at(-23, 9 + (f > 3 ? 1 : 0))], fat);
    leg(7, 14, 0, true, false);
    a.poly([at(-13, 0), at(-14, 9), at(-7, 19), at(3, 28), at(10, 26), at(10, 14), at(4, 5), at(3, 0)], fur(18), true);
    a.poly([at(5, 26), at(11, 25), at(10, 14), at(6, 12)], belly, true);
    a.oval(...at(-6, 6), 7 * k, 6 * k, mid);
    a.rect(...at(-5, 1.6), 9, 2, sock);
    leg(8, 15, 0, false, false);
    head(at(7, 31));
    return a;
  }
  const wag = Math.sin(s) * (run ? 2 : 1.4);
  leg(9, 14, Math.PI * 0.9, true, false);
  leg(-11, 14, Math.PI * 1.9, true, true);
  tail(
    run ? [at(-14, 19), at(-24, 21 + wag), at(-31, 17 - wag)] : [at(-14, 18), at(-23, 15), at(-26 - wag * 0.5, 7)],
    fat,
  );
  a.poly(
    [at(-16, 13), at(-16, 20), at(-8, 23), at(3, 22), at(11, 25), at(14, 19), at(10, 11), at(0, 13), at(-8, 11)],
    fur(18),
    true,
  );
  a.poly([at(6, 12), at(8, 21), at(13, 22), at(14, 17), at(10, 10)], belly, true); // chest
  leg(-10, 14, Math.PI, false, true);
  leg(9, 13, 0, false, false);
  head(run ? at(15, 25) : at(14, 28));
  return a;
}

/** How much room the letters need above it while they rise. */
export const RISE = 34;
/** The same picture falling apart into letters that rise and go out: `u` 0 whole, 1 gone. */
export function burn(a: Art, u: number, seed: number): Art {
  const b = new Art(a.w, a.h + RISE),
    W = "memorynullsudolost0<>=#",
    TONE = ["!fff6f8", "!ffc4d6", "!f08bb0", "!a8557f"];
  for (let j = 0; j < a.h; j += 6)
    for (let i = 0; i < a.w; i += 5) {
      const h = hash(i * 1.3 + j * 7.7 + seed),
        v = (u * 1.5 - (h * 0.6 + (1 - j / a.h) * 0.4) * 0.92) / 0.56; // it begins at the feet
      let ink = 0;
      for (let y = j; y < Math.min(j + 6, a.h); y++)
        for (let x = i; x < Math.min(i + 5, a.w); x++) {
          const q = (y * a.w + x) * 4;
          if (!a.d[q + 3]) continue;
          ink++;
          if (v <= 0) b.d.set(a.d.subarray(q, q + 4), ((y + RISE) * a.w + x) * 4);
        }
      if (v <= 0 || v >= 1 || ink < 9 || j > a.h - 6) continue;
      b.text(
        W[Math.floor(hash(h * 91 + Math.floor(v * 6)) * W.length)],
        i + Math.sin(h * 40 + v * 5) * 3 * v,
        j + RISE - 3 - v * v * (20 + h * 14),
        11,
        TONE[Math.floor(v * 4)],
      );
    }
  return b;
}
