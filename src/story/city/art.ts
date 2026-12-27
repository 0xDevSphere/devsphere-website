// The city: houses on a canal quay. Colours are unlit; "!" marks a lamp or a lit window, which comes on when the city is repaired.
import { Art, hash, ramp, SHADOW, type Pt } from "../paint";

const INK = "#1f1a30",
  WALLS = [
    ["#4a3040", "#6b4350", "#87565c", "#a06d6a"], // brick
    ["#5a4c58", "#85707a", "#a88f90", "#c4aca4"], // plaster
    ["#2f3a5a", "#44527a", "#5b6c94", "#7888aa"], // slate blue
    ["#33505e", "#47697a", "#628694", "#83a3aa"], // old teal
  ],
  ROOF = ["#231f38", "#322d4c", "#443d60", "#5a5276"],
  CLOTH = ["#a83a63", "#e2b23c", "#5f9bb2", "#8f6fa3"],
  LIT = ["!ffd98a", "!f7c066", "!ffe9b8"];

export type House = { art: Art; w: number; h: number; lamps: Pt[]; chimney?: Pt };
/** One house, seen from the front. Its foot is the bottom edge of the picture. */
export function house(seed: number, w: number, floors: number, shop: number): House {
  const R = (k: number) => hash(seed * 13.7 + k),
    wall = WALLS[Math.floor(R(1) * 4)],
    FL = 46, // she is 69 high, others about 57: doors and floors are made for them
    base = 100,
    body = base + floors * FL,
    pitched = R(2) > 0.45,
    top = pitched ? 34 : 24,
    H = body + top,
    a = new Art(w + 8, H),
    x0 = 4,
    lamps: Pt[] = [];
  let chimney: Pt | undefined;
  // roof
  if (pitched) {
    a.poly(
      [
        [x0 - 3, top + 1],
        [x0 + 9, 9],
        [x0 + w - 9, 9],
        [x0 + w + 3, top + 1],
      ],
      (x, y) => (y % 5 === 4 ? ROOF[0] : (x + (Math.floor(y / 5) % 2) * 4) % 8 === 0 ? ROOF[1] : ROOF[y < 14 ? 3 : 2]),
    );
    const c = x0 + w * (0.22 + R(3) * 0.5);
    a.rect(c, 0, 9, 14, (x) => (x < c + 3 ? wall[2] : wall[1]));
    a.rect(c - 1, 0, 11, 3, ROOF[1]);
    chimney = [c + 4, 0];
    if (w > 66) {
      const d = x0 + w * (R(3) > 0.5 ? 0.18 : 0.66);
      a.poly(
        [
          [d - 3, 22],
          [d + 7, 12],
          [d + 17, 22],
        ],
        ROOF[1],
      );
      a.rect(d, 21, 14, 12, wall[1]);
      a.rect(d + 3, 23, 8, 9, R(4) > 0.4 ? LIT[0] : "#28304e");
      a.rect(d + 7, 23, 1, 9, INK);
    }
  } else {
    a.rect(x0, top - 7, w, 8, (_, y) => (y < top - 4 ? wall[3] : wall[2]));
    const t = x0 + w * (0.15 + R(5) * 0.45);
    if (R(6) > 0.5) {
      // water tank
      for (const k of [2, 17]) a.line(t + k, 14, t + k + (k < 9 ? -2 : 2), top - 7, ROOF[1], 2);
      a.rect(t, 3, 21, 12, (x) => ramp(["#4b3346", "#6b4a55", "#8a6262"], 0.9 - (x - t) / 26, x, 0));
      a.poly(
        [
          [t - 2, 4],
          [t + 10, -1],
          [t + 23, 4],
        ],
        ROOF[1],
      );
    } else {
      a.rect(t, 9, 2, top - 15, ROOF[0]);
      for (let k = 0; k < 3; k++) a.rect(t - 5 + k, 9 + k * 3, 12 - k * 2, 1, ROOF[0]);
    }
  }
  // wall: calm, with a few clusters of worn courses
  a.rect(x0, top, w, body, (x, y) => {
    const j = Math.floor((y - top) / 4),
      i = Math.floor((x + (j % 2) * 4) / 8),
      n = hash(i * 7 + j * 31 + seed);
    if (x < x0 + 3) return wall[2];
    if (x > x0 + w - 4) return wall[0];
    if (n > 0.93 && (y - top) % 4 < 3 && (x + (j % 2) * 4) % 8 < 7) return n > 0.97 ? wall[2] : wall[0];
    return wall[1];
  });
  for (let f = 0; f < floors; f++) a.rect(x0, top + (f + 1) * FL - 1, w, 2, (_, y) => (y % 2 ? wall[0] : wall[2]));
  a.rect(x0 - 2, top, w + 4, 3, wall[3]);
  a.rect(x0 - 1, top + 3, w + 2, 2, wall[0]);
  // windows
  const n = Math.max(2, Math.floor(w / 30)),
    gap = w / n;
  for (let f = 0; f < floors; f++)
    for (let k = 0; k < n; k++) {
      const x = Math.round(x0 + gap * (k + 0.5) - 8),
        y = top + f * FL + 11,
        r = R(20 + f * 9 + k),
        on = r > 0.42;
      a.rect(x - 2, y - 2, 20, 29, wall[0]);
      a.rect(x, y, 16, 25, (i, j) =>
        on ? (j < y + 6 ? LIT[1] : LIT[r > 0.8 ? 2 : 0]) : i - x + (j - y) * 0.6 < 13 ? "#28304e" : "#364268",
      );
      if (on && r > 0.86) {
        a.oval(x + 8, y + 12, 3.5, 4, INK); // someone is home
        a.rect(x + 2, y + 16, 12, 9, INK);
      } else if (on && r > 0.7) a.rect(x, y, 5, 25, CLOTH[(k + f) % 4]);
      a.rect(x + 7.5, y, 1, 25, INK);
      a.rect(x, y + 10, 16, 1, INK);
      a.rect(x - 3, y + 26, 22, 2, wall[3]);
      if (r < 0.22) {
        a.rect(x - 1, y + 22, 18, 5, "#6b3f4c"); // a flower box
        for (let q = 0; q < 8; q++) a.rect(x + q * 2.2, y + 19 + (q % 2) * 2, 2, 3, q % 3 ? "#3d6670" : "#c2517a");
      }
      if (f === floors - 1 && k === 1 && w > 90) {
        a.rect(x - 10, y + 29, 36, 3, INK); // a balcony
        for (let q = 0; q <= 34; q += 4) a.rect(x - 10 + q, y + 13, 1, 16, INK);
        a.rect(x - 10, y + 13, 35, 1, INK);
      }
    }
  // street floor
  const g = top + floors * FL;
  a.rect(x0, g + 2, w, base - 2, (x) => (x < x0 + 3 ? ROOF[3] : x > x0 + w - 4 ? ROOF[0] : ROOF[1]));
  const dw = 30,
    dx = shop % 2 ? x0 + 6 : x0 + w - dw - 6;
  a.rect(dx - 3, g + 6, dw + 6, base - 6, ROOF[3]);
  a.rect(dx, g + 9, dw, 11, LIT[1]); // a light over the door
  a.rect(dx + dw / 2, g + 9, 1, 11, ROOF[3]);
  a.rect(dx, g + 24, dw, base - 24, "#53303f");
  a.rect(dx, g + 24, 1, base - 24, "#7a4a55");
  a.rect(dx + 5, g + 30, dw - 10, 26, LIT[1]);
  a.rect(dx + dw / 2, g + 30, 1, 26, "#53303f");
  a.rect(dx + 5, g + 64, dw - 10, 24, "#45283a"); // the panel below the glass
  a.rect(dx + dw - 5, g + 60, 2, 5, "#e2b23c");
  lamps.push([dx + dw / 2, g + 44]);
  const sx = shop % 2 ? dx + dw + 8 : x0 + 6,
    sw = w - dw - 20;
  if (sw > 14) {
    const sh = 56,
      sill = g + 20 + sh; // where the goods stand
    a.rect(sx - 2, g + 18, sw + 4, sh + 5, ROOF[3]);
    a.rect(sx, g + 20, sw, sh, (x, y) => (y > sill - 5 ? LIT[1] : (x - sx) % 25 === 24 ? INK : LIT[2]));
    if (shop === 0)
      for (let k = 0; k < sw - 5; k += 5)
        a.rect(sx + 2 + k, sill - 22 - (k % 3) * 4, 4, 22 + (k % 3) * 4, CLOTH[(k / 5) % 4]); // books
    else if (shop === 1) {
      a.rect(sx, sill - 9, sw, 2, "#8a5a50"); // cups on a shelf
      for (let k = 5; k < sw - 8; k += 15) {
        a.rect(sx + k, sill - 17, 9, 8, "#a87468");
        a.rect(sx + k + 9, sill - 15, 3, 4, "#a87468");
      }
    } else if (shop === 2) {
      for (let k = 3; k < sw - 14; k += 19) {
        a.rect(sx + k, sill - 36, 15, 36, INK); // machines
        a.rect(sx + k + 2, sill - 33, 11, 11, k % 38 < 19 ? "!8fd6dd" : "!e98aa8");
        a.rect(sx + k + 2, sill - 18, 11, 2, "#6d5f7c");
      }
    } else
      for (let k = 4; k < sw - 10; k += 18) {
        a.rect(sx + k, sill - 13, 12, 13, "#7d4a48"); // plants
        a.oval(sx + k + 6, sill - 20, 8, 10, k % 36 < 18 ? "#3d6670" : "#5a8088");
      }
    const c = CLOTH[shop];
    a.poly(
      [
        [sx - 1, g + 3],
        [sx + sw + 1, g + 3],
        [sx + sw + 4, g + 17],
        [sx - 4, g + 17],
      ],
      (x) => (Math.floor((x - sx + 40) / 8) % 2 ? "#e9dcc6" : c),
    );
    for (let k = -4; k < sw + 4; k += 8) a.rect(sx + k, g + 17, 6, 3, Math.floor((k + 40) / 8) % 2 ? "#cdbba8" : c);
    lamps.push([sx + sw / 2, g + 40]);
  }
  a.rect(x0 - 1, H - 3, w + 2, 3, ROOF[0]);
  return { art: a, w, h: H, lamps, chimney };
}

/** The club's own house: a wide workshop with its name in lamps on the roof. */
export function sign(size: number): Art {
  const probe = new Art(1, 1),
    w = probe.text("DEVSPHERE", 0, 0, size, INK) + 24,
    a = new Art(w, size + 22);
  for (let k = 0; k <= 5; k++) {
    const x = 6 + ((w - 15) * k) / 5;
    a.rect(x, 6, 3, size + 16, ROOF[1]);
    if (k < 5) a.line(x, size + 20, x + (w - 15) / 5, 10, ROOF[0], 1);
  }
  a.rect(2, 9, w - 4, 2, ROOF[2]);
  a.rect(2, size + 6, w - 4, 3, ROOF[2]);
  a.text("DEVSPHERE", 13, 2, size, "#8a5a50");
  a.text("DEVSPHERE", 12, 1, size, "!ffe2a0");
  return a;
}

/** Roofs far away, one tile of the sky line. `near` 0 or 1. */
export function skyline(w: number, h: number, near: number): Art {
  const a = new Art(w, h);
  for (let x = 0, k = 0; x < w; k++) {
    const r = (q: number) => hash(k * 17.3 + q + near * 91),
      bw = Math.min(w - x, Math.round((near ? 34 : 20) + r(1) * (near ? 40 : 26))),
      bh = Math.round(h * (0.36 + r(2) * (near ? 0.4 : 0.55))),
      y = h - bh,
      c = near ? ["#2c3258", "#363d68", "#454d7c"] : ["#36406e", "#3f4a7c", "#4c588c"];
    if (w - x - bw < 18) x = x + 0;
    a.rect(x, y, bw, bh, (i) => (i < x + 2 ? c[2] : i > x + bw - 5 ? c[0] : c[1]));
    if (r(3) > 0.6)
      a.poly(
        [
          [x - 1, y + 1],
          [x + bw / 2, y - bw * 0.35],
          [x + bw + 1, y + 1],
        ],
        c[0],
      );
    else if (r(3) > 0.35) a.rect(x + bw * 0.3, y - 9, 2, 9, c[0]);
    else a.rect(x + 4, y - 5, bw * 0.4, 5, c[0]);
    if (r(4) > 0.86) {
      a.rect(x + bw / 2 - 5, y - 30, 10, 31, c[1]); // a spire
      a.poly(
        [
          [x + bw / 2 - 7, y - 30],
          [x + bw / 2, y - 48],
          [x + bw / 2 + 7, y - 30],
        ],
        c[0],
      );
    }
    for (let j = y + 7; j < h - 4; j += near ? 11 : 9)
      for (let i = x + 5; i < x + bw - 7; i += near ? 9 : 7)
        if (hash(i * 3.1 + j * 7.7 + near) > 0.66)
          a.rect(i, j, near ? 4 : 3, near ? 5 : 3, near ? "!f2bd68" : "!d9b27a");
    x += bw + (r(5) > 0.75 ? 6 : 0);
  }
  return a;
}

/** The quay: paving, tram rails and the stone edge over the water. */
export function quay(w: number, h: number): Art {
  const a = new Art(w, h),
    S = ["#3a3a58", "#4d4c6c", "#5f5d7e", "#767293"];
  a.rect(0, 0, w, h, (x, y) => {
    if (y < 2) return S[3];
    if (y === 13 || y === 19) return "#8b90ac"; // rails
    if (y === 14 || y === 20) return S[0];
    if (y > h - 14)
      return y < h - 11
        ? S[3]
        : (y - h + 14) % 6 === 5 || (x + Math.floor((y - h + 14) / 6) * 9) % 22 === 0
          ? "#2a2944"
          : S[0];
    const j = Math.floor(y / 6),
      n = hash(Math.floor((x + (j % 2) * 9) / 18) * 5 + j * 37);
    return y % 6 === 5 ? S[0] : n > 0.84 ? S[2] : S[1];
  });
  return a;
}

export const TRAM = 92; // how high it is, from the rails
export function tram(): Art {
  const a = new Art(150, TRAM + 4),
    B = ["#6d2341", "#8f2f52", "#a83a63", "#c2607f"];
  a.line(66, 0, 76, 10, INK, 2);
  a.line(86, 0, 76, 10, INK, 2);
  a.rect(60, 0, 32, 1, INK);
  a.rect(8, 10, 134, 4, ROOF[1]);
  a.poly(
    [
      [4, 14],
      [146, 14],
      [149, 34],
      [149, 86],
      [1, 86],
      [1, 34],
    ],
    (_, y) => (y < 18 ? "#d8c6ae" : y < 55 ? "#efe0c8" : y < 58 ? B[0] : y > 82 ? B[0] : B[y < 63 ? 3 : 2]),
  );
  for (let k = 0; k < 6; k++) {
    const x = 8 + k * 23,
      door = k === 1 || k === 4;
    a.rect(x, 21, 19, door ? 63 : 28, (_, y) => (door && y > 58 ? B[1] : y < 27 ? "!f7c066" : "!ffe2a0"));
    if (door) a.rect(x + 9, 21, 1, 63, INK);
    else if (k % 2 === 0) {
      a.oval(x + 9, 34, 4, 5, INK); // somebody on the way home
      a.rect(x + 3, 40, 13, 9, INK);
    }
  }
  a.rect(145, 66, 4, 6, "!fff2cc");
  a.rect(6, 86, 138, 4, INK);
  for (const x of [22, 38, 112, 128]) a.oval(x, 89, 6, 6, "#15122a");
  return a;
}

export function lampPost(h: number): Art {
  const a = new Art(17, h);
  a.rect(7, 12, 3, h - 12, (x) => (x < 8 ? "#5a5276" : INK));
  a.rect(5, h - 6, 7, 6, INK);
  a.rect(4, 11, 9, 2, INK);
  a.poly(
    [
      [3, 3],
      [14, 3],
      [12, 12],
      [5, 12],
    ],
    "!ffe2a0",
  );
  a.rect(2, 1, 13, 2, INK);
  a.rect(7, 0, 3, 1, INK);
  return a;
}

export function bench(): Art {
  const a = new Art(38, 18);
  for (const y of [1, 5, 10]) a.rect(1, y, 36, 3, y < 9 ? "#7d4a48" : "#94695b");
  for (const x of [4, 31]) a.rect(x, 1, 2, 17, INK);
  return a;
}

export function plane(h: number, seed: number): Art {
  const w = h * 0.8,
    a = new Art(w, h),
    G = ["#24384a", "#33505e", "#47697a", "#6b8f96"];
  a.poly(
    [
      [w / 2 - 3, h],
      [w / 2 - 2, h * 0.45],
      [w / 2 + 2, h * 0.45],
      [w / 2 + 3, h],
    ],
    "#4b3346",
  );
  a.line(w / 2, h * 0.62, w * 0.28, h * 0.42, "#4b3346", 2);
  a.line(w / 2, h * 0.58, w * 0.74, h * 0.38, "#4b3346", 2);
  for (let k = 0; k < 9; k++) {
    const x = w / 2 + (hash(k + seed) - 0.5) * w * 0.62,
      y = h * (0.14 + hash(k * 3 + seed) * 0.32),
      r = h * (0.1 + hash(k * 5 + seed) * 0.06);
    a.oval(x, y, r * 1.25, r, (i, j) =>
      ramp(G, 0.62 - (j - y) / r / 3 - (i - x) / r / 7 - ((Math.floor(i / 3) * 5 + Math.floor(j / 3) * 3) % 7) / 30),
    );
  }
  return a;
}

/** Shadow under anything that stands on the quay. */
export function pool(w: number): Art {
  const a = new Art(w, 5);
  a.oval(w / 2, 2.5, w / 2, 2.5, SHADOW);
  return a;
}

// ---- the ground, seen from above, and what stands in the squares ----
const PAVE = ["#34334f", "#454463", "#525074", "#646189"];
export function paving(w: number, h: number): Art {
  const a = new Art(w, h);
  a.rect(0, 0, w, h, (x, y) => {
    const j = Math.floor(y / 8),
      i = Math.floor(((x + (j % 2) * 8) % w) / 16),
      n = hash(i * 5.3 + j * 37.7);
    if (y % 8 === 7 || (x + (j % 2) * 8) % 16 === 15) return n > 0.4 ? "#3c3b59" : PAVE[1];
    return n > 0.93 ? PAVE[2] : n < 0.05 ? "#3f3e5d" : PAVE[1];
  });
  return a;
}
/** A road with kerbs and tram rails. */
export function road(w: number, h: number, rails: boolean): Art {
  const a = new Art(w, h);
  a.rect(0, 0, w, h, (x, y) => {
    if (y < 2 || y > h - 3) return y === 0 || y === h - 1 ? PAVE[3] : PAVE[0];
    if (rails)
      for (const r of [h / 2 - 9, h / 2 + 7])
        if (y === Math.floor(r)) return "#8b90ac";
        else if (y === Math.floor(r) + 1) return "#232238";
    const j = Math.floor(y / 5),
      n = hash(Math.floor(((x + (j % 2) * 4) % w) / 8) * 3.1 + j * 17.9);
    return n > 0.9 ? "#3b3a57" : y % 5 === 4 && n < 0.6 ? "#2a2942" : "#312f4b";
  });
  return a;
}
export function edge(w: number): Art {
  const a = new Art(w, 24);
  a.rect(0, 0, w, 24, (x, y) =>
    y < 3 ? PAVE[3] : y < 5 ? PAVE[0] : y % 7 === 4 || (x + Math.floor(y / 7) * 11) % 22 === 0 ? "#23213a" : "#2d2b47",
  );
  return a;
}
export function lawn(w: number, h: number): Art {
  const a = new Art(w, h);
  a.oval(w / 2, h / 2, w / 2, h / 2, PAVE[3]);
  a.oval(w / 2, h / 2 - 1, w / 2 - 3, h / 2 - 3, (x, y) => {
    const n = hash(Math.floor(x / 3) * 7 + Math.floor(y / 2) * 31);
    return n > 0.93 ? "#5a8088" : n < 0.08 ? "#2b4753" : "#365764";
  });
  return a;
}
export function deck(w: number, h: number): Art {
  const a = new Art(w, h + 10);
  a.rect(0, 0, w, h, (x, y) =>
    x < 3 || x > w - 4
      ? "#7d5b55"
      : y % 9 === 8
        ? "#3a2836"
        : hash(Math.floor(y / 9) * 7 + Math.floor(x / 40)) > 0.7
          ? "#6b4a4d"
          : "#5f4146",
  );
  a.rect(0, h, w, 4, "#3a2836");
  for (let x = 4; x < w; x += 28) a.rect(x, h, 5, 10, "#2b1d2c");
  return a;
}
/** A block of memory: a node of light, `f` 0..3 turns it. */
export function node(f: number): Art {
  const a = new Art(15, 15),
    w = [6, 4, 2, 4][f];
  a.poly(
    [
      [7.5, 0],
      [7.5 + w, 7.5],
      [7.5, 15],
      [7.5 - w, 7.5],
    ],
    "!3fbfc6",
  );
  a.poly(
    [
      [7.5, 3],
      [7.5 + w * 0.6, 7.5],
      [7.5, 12],
      [7.5 - w * 0.6, 7.5],
    ],
    "!f4fffd",
  );
  return a;
}
export function label(s: string): Art {
  const probe = new Art(1, 1),
    w = probe.text(s, 0, 0, 20, INK) + 16,
    a = new Art(w, 30);
  a.rect(0, 0, w, 24, INK);
  a.rect(2, 2, w - 4, 20, "#2b3350");
  a.text(s, 8, 1, 20, "!9ff5ee");
  a.rect(w / 2 - 1, 24, 3, 6, INK);
  return a;
}
/** The signal tower at the end of the pier. */
export function beacon(): Art {
  const a = new Art(74, 190),
    S = ["#2f3a5a", "#44527a", "#5b6c94", "#7888aa"];
  a.poly(
    [
      [18, 60],
      [56, 60],
      [66, 186],
      [8, 186],
    ],
    (x, y) =>
      y % 26 === 25
        ? S[0]
        : x < 24
          ? S[3]
          : x > 50
            ? S[0]
            : (Math.floor(x / 9) * 7 + Math.floor(y / 13) * 3) % 11 === 0
              ? S[2]
              : S[1],
  );
  a.rect(10, 54, 54, 6, S[3]);
  a.rect(10, 60, 54, 3, INK);
  for (let x = 12; x < 62; x += 7) a.rect(x, 44, 2, 10, INK);
  a.rect(11, 43, 52, 2, INK);
  a.rect(22, 20, 30, 34, INK);
  a.rect(25, 23, 24, 28, "!9ff5ee");
  a.rect(33, 27, 8, 20, "!f4fffd");
  a.rect(36, 20, 2, 34, INK);
  a.poly(
    [
      [17, 21],
      [37, 2],
      [57, 21],
    ],
    ROOF[2],
  );
  a.rect(36, 0, 2, 4, INK);
  a.rect(23, 114, 28, 72, "#53303f");
  a.rect(28, 121, 18, 20, "!f7c066");
  a.rect(45, 150, 2, 5, "#e2b23c");
  a.rect(33, 78, 8, 16, "!f7c066");
  return a;
}

// ---- the layers behind and in front of the streets ----
/** Giant towers in the haze, with a few long lit signs. */
export function towers(w: number, h: number): Art {
  const a = new Art(w, h),
    C3 = ["#262c52", "#2f3763", "#3b4576"];
  for (let k = 0, x = 6; x < w - 60; k++) {
    const r = (q: number) => hash(k * 23.1 + q),
      bw = Math.round(52 + r(1) * 58),
      y = Math.round(h * (0.04 + r(2) * 0.42));
    a.rect(x, y, bw, h - y, (i) => (i < x + 4 ? C3[2] : i > x + bw - 12 ? C3[0] : (i - x) % 13 === 0 ? C3[0] : C3[1]));
    if (r(3) > 0.5) a.rect(x + 10, y - 16, bw - 26, 17, C3[1]);
    a.rect(x + bw * 0.5, y - (r(3) > 0.5 ? 44 : 26), 2, 30, C3[0]);
    a.rect(x + bw * 0.5, y - (r(3) > 0.5 ? 46 : 28), 2, 2, "!e0607c");
    for (let j = y + 10; j < h; j += 8)
      for (let i = x + 6; i < x + bw - 14; i += 6)
        if (hash(i * 1.7 + Math.floor(j / 24) * 9.1 + k) > 0.72 && hash(i + j * 3.3) > 0.35)
          a.rect(i, j, 4, 3, hash(i * j) > 0.8 ? "!8fd6dd" : "!d9a869");
    if (k % 2) {
      const s = ["!e98aa8", "!8fd6dd", "!f2bd68"][k % 3];
      a.rect(x + bw - 11, y + 22, 8, 96, C3[0]);
      a.rect(x + bw - 9, y + 25, 4, 90, (_, j) => ((j - y) % 18 < 13 ? s : undefined)); // a long sign
    } else {
      a.rect(x + 9, y + 26, bw - 28, 40, INK);
      a.rect(x + 11, y + 28, bw - 32, 36, "#2b4560"); // a screen with the city's history on it
      const l = x + 15,
        e = x + bw - 25;
      a.rect(l, y + 53, e - l, 2, "!6fa7ad");
      a.line(l + 5, y + 53, l + 12, y + 40, "!c98aa0", 2);
      a.line(l + 12, y + 40, e - 12, y + 40, "!c98aa0", 2);
      a.line(e - 12, y + 40, e - 5, y + 53, "!c98aa0", 2);
      for (let i = l; i < e; i += 9) a.rect(i, y + 51, 5, 6, "!a9d3d6");
    }
    x += bw + Math.round(r(5) * 44) - 6;
  }
  return a;
}
/** A lit sign that hangs from a front, its word read from top to bottom. */
export function banner(word: string, c: string): Art {
  const a = new Art(24, word.length * 17 + 12);
  a.rect(0, 5, 4, 2, INK);
  a.rect(0, a.h - 8, 4, 2, INK);
  a.rect(3, 0, 21, a.h, INK);
  a.rect(4, 1, 19, a.h - 2, "#2c2440");
  [...word].forEach((l, i) => a.text(l, 14, 1 + i * 17, 20, c, true));
  return a;
}
export function rail(w: number): Art {
  const a = new Art(w, 90),
    S3 = ["#262b4f", "#353c68", "#47507f"];
  a.rect(0, 0, w, 4, S3[2]);
  a.rect(0, 4, w, 9, (x) => (x % 16 < 2 ? S3[0] : S3[1]));
  for (let x = 20; x < w; x += 128) {
    a.rect(x, 13, 16, 77, (i) => (i < x + 4 ? S3[2] : i > x + 11 ? S3[0] : S3[1]));
    a.poly(
      [
        [x - 12, 13],
        [x + 28, 13],
        [x + 16, 26],
        [x, 26],
      ],
      S3[1],
    );
  }
  return a;
}
const NEAR = "#0b0914";
/** Dark shapes that pass close to the camera. */
export function near(kind: number): Art {
  if (kind === 0) {
    const a = new Art(190, 70); // a railing
    a.rect(0, 24, 190, 5, NEAR);
    a.rect(0, 58, 190, 12, NEAR);
    for (let x = 2; x < 190; x += 14) a.rect(x, 24, 4, 46, NEAR);
    return a;
  }
  if (kind === 1) {
    const a = new Art(70, 420); // a post with cables
    a.rect(30, 0, 11, 420, NEAR);
    a.rect(6, 60, 60, 6, NEAR);
    a.rect(12, 66, 5, 14, NEAR);
    a.rect(54, 66, 5, 14, NEAR);
    a.rect(24, 250, 23, 44, NEAR);
    return a;
  }
  const a = new Art(240, 92); // a branch from above
  a.line(0, 4, 210, 26, NEAR, 5);
  for (let k = 0; k < 46; k++) {
    const x = 10 + hash(k * 1.3) * 215;
    a.oval(x, 8 + x * 0.09 + hash(k * 3) * 38 * Math.sin((x / 240) * 3), 7 + hash(k) * 6, 4 + hash(k * 5) * 3, NEAR);
  }
  return a;
}
export function wire(w: number): Art {
  const a = new Art(w, 26);
  for (let x = 0; x < w; x++) a.rect(x, 2 + Math.sin((x / w) * Math.PI) * 20, 1, 1, INK);
  return a;
}
/** Bars painted on the road where an alley leads on. */
export function crossing(): Art {
  const a = new Art(64, 66);
  for (let y = 4; y < 62; y += 10) a.rect(4, y, 56, 5, (x, j) => (hash(x * 3 + j * 7) > 0.12 ? "#8d88a8" : undefined));
  return a;
}
export function plaque(): Art {
  const a = new Art(18, 26);
  a.rect(8, 12, 3, 14, INK);
  a.rect(0, 0, 18, 13, INK);
  a.rect(1, 1, 16, 11, "#a97a22");
  a.rect(1, 1, 16, 1, "#f6d678");
  for (const [y, w] of [
    [4, 11],
    [6, 9],
    [8, 11],
  ])
    a.rect(3, y, w, 1, "#5a4116");
  return a;
}

// ---- the valley, the other side of the city ----
/** Meadow that repeats; `c` is the season's land: two tones, a dark one, and the path. */
export function meadow(w: number, h: number, c: string[]): Art {
  const a = new Art(w, h);
  a.rect(0, 0, w, h, (x, y) => (hash(Math.floor(x / 16) * 3.1 + Math.floor(y / 6) * 17) > 0.62 ? c[1] : c[0]));
  for (let k = 0; k < 90; k++) {
    const x = 3 + hash(k * 1.9) * (w - 8),
      y = 3 + hash(k * 3.7) * (h - 7);
    a.rect(x, y, 1, 3, c[2]);
    a.rect(x + 2, y - 1, 1, 4, c[2]);
    if (k % 7 === 0) a.rect(x + 1, y - 2, 2, 2, ["#fdf8ec", "#e3b5b6", "#f0cd74"][k % 3]);
  }
  return a;
}
/** A trodden path with ruts and stones. */
export function lane(w: number, h: number, c: string[]): Art {
  const a = new Art(w, h);
  for (let x = 0; x < w; x++) {
    const n = Math.round(Math.sin((x / w) * Math.PI * 6) * 1.5 + 2);
    a.rect(x, n, 1, h - n * 2, (i, j) =>
      j === n
        ? c[2]
        : Math.abs(j - h * 0.34) < 1.5 || Math.abs(j - h * 0.72) < 1.5
          ? c[1]
          : hash(i * 5 + j * 71) > 0.985
            ? "#fdf8ec"
            : c[0],
    );
  }
  return a;
}
export function bank(w: number, c: string[]): Art {
  const a = new Art(w, 15);
  for (let x = 0; x < w; x++) {
    const d = 9 + Math.round(Math.sin((x / w) * Math.PI * 8) * 2);
    a.rect(x, 0, 1, d, (_, y) => (y < 3 ? c[1] : y < 5 ? c[2] : "#6b566a"));
  }
  for (let k = 0; k < 14; k++)
    a.oval(hash(k * 5) * (w - 12) + 6, 10, 4 + hash(k) * 3, 2.5, (_, y) => (y < 9 ? "#c3cbd6" : "#7a84a3"));
  return a;
}
/** The lantern's ring, bright enough to be seen over the beak it hangs from. */
export function ring(): Art {
  const a = new Art(7, 8);
  a.rect(2, 0, 3, 1, "#d6dcea");
  a.rect(1, 1, 1, 5, "#a9b7cf");
  a.rect(5, 1, 1, 5, "#7f8fb0");
  a.rect(2, 6, 3, 1, "#a9b7cf");
  return a;
}
/** Where the street is gone: a curtain of its own source, `f` 0 or 1. */
export function rift(k: number, f: number): Art {
  const a = new Art(30, 150),
    rows = ["sudo", "0xff", "<<<<", "null", "free", "====", ">>>>", "0000", "lost"];
  for (let j = 0; j < 15; j++) {
    const s = rows[Math.floor(hash(k * 9 + j * 3.1 + (j % 4 ? 0 : f)) * rows.length)];
    a.text(
      s,
      1 + Math.floor(hash(k + j * 1.7) * 8),
      j * 10 - 1,
      13,
      j % 5 === f * 2 ? "!fbe4ee" : j % 3 ? "!a8648a" : "!d58aa8",
    );
  }
  return a;
}
/** The laptop on somebody's knees, seen from the side; its screen shines on them. */
export function laptop(): Art {
  const a = new Art(18, 14);
  a.line(12, 11, 16, 1, "#3b3557", 2);
  a.line(11, 10, 15, 1, "!d9f3ff", 1);
  a.rect(0, 11, 13, 2, "#4b4468");
  a.rect(1, 11, 10, 1, "#8d86ab");
  return a;
}
/** Shows the way, `an` in radians. */
export function arrow(an: number): Art {
  const a = new Art(23, 23),
    p = (r: number, t: number): [number, number] => [11.5 + Math.cos(an + t) * r, 11.5 + Math.sin(an + t) * r],
    head = (k: number): [number, number][] => [p(10 + k, 0), p(9 + k, 2.35), p(3.5, Math.PI), p(9 + k, -2.35)];
  a.poly(head(1.4), "#0d1b2c");
  a.poly(head(-0.8), "!9ff5ee");
  return a;
}
/** A column of light over the thing she looks for. */
export function pillar(): Art {
  const a = new Art(18, 170);
  a.rect(0, 0, 18, 170, (x, y) => {
    const d = Math.abs(x - 8.5) / 9,
      v = (1 - d * d) * 0.62;
    return v > (((x & 1) * 2 + (y & 1) * 3 + ((x >> 1) & 1) + ((y >> 1) & 1) * 0.5) % 4) / 4 + 0.12 ? "!9ff5ee" : "";
  });
  return a;
}
/** Painted on the ground: this way to the next street. */
export function chevron(): Art {
  const a = new Art(25, 9);
  for (let x = 0; x < 25; x++) a.rect(x, 4 - Math.abs(12 - x) / 3, 1, 4, "!9ff5ee");
  return a;
}
/** The copy a member of the crew keeps, held up to be compared: five marks. One mark of a changed copy is wrong. */
export function copy(changed: boolean): Art {
  const a = new Art(48, 18);
  a.rect(0, 0, 48, 18, INK);
  a.rect(1, 1, 46, 16, "#2b3350");
  ["!ffe2a0", "!9ff5ee", "!f0a3b8", "!9ff5ee", "!fbf4e6"].forEach((c, i) => {
    const bad = changed && i === 2;
    a.rect(4 + i * 8.4, 4 + (bad ? 3 : 0), 6, bad ? 4 : 10, bad ? "#6b2440" : c);
    if (bad) a.rect(3 + i * 8.4, 3, 8, 1, "!e0607c");
  });
  if (changed)
    for (const [x, y, w, h] of [
      [0, 0, 48, 1],
      [0, 17, 48, 1],
      [0, 0, 1, 18],
      [47, 0, 1, 18],
    ])
      a.rect(x, y, w, h, "!e0607c");
  return a;
}
