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
    FL = 34,
    base = 50,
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
  const n = Math.max(2, Math.floor(w / 23)),
    gap = w / n;
  for (let f = 0; f < floors; f++)
    for (let k = 0; k < n; k++) {
      const x = Math.round(x0 + gap * (k + 0.5) - 6),
        y = top + f * FL + 9,
        r = R(20 + f * 9 + k),
        on = r > 0.42;
      a.rect(x - 2, y - 2, 16, 21, wall[0]);
      a.rect(x, y, 12, 17, (i, j) =>
        on ? (j < y + 4 ? LIT[1] : LIT[r > 0.8 ? 2 : 0]) : i - x + (j - y) * 0.6 < 9 ? "#28304e" : "#364268",
      );
      if (on && r > 0.86) {
        a.oval(x + 6, y + 9, 2.5, 3, INK); // someone is home
        a.rect(x + 2, y + 12, 8, 5, INK);
      } else if (on && r > 0.7) a.rect(x, y, 4, 17, CLOTH[(k + f) % 4]);
      a.rect(x + 5.5, y, 1, 17, INK);
      a.rect(x, y + 7, 12, 1, INK);
      a.rect(x - 3, y + 18, 18, 2, wall[3]);
      if (r < 0.22) {
        a.rect(x - 1, y + 15, 14, 4, "#6b3f4c"); // a flower box
        for (let q = 0; q < 6; q++) a.rect(x + q * 2.2, y + 12 + (q % 2) * 2, 2, 3, q % 3 ? "#3d6670" : "#c2517a");
      }
      if (f === 1 && k === 1 && w > 80) {
        a.rect(x - 9, y + 20, 30, 2, INK); // a balcony
        for (let q = 0; q <= 28; q += 4) a.rect(x - 9 + q, y + 11, 1, 9, INK);
        a.rect(x - 9, y + 11, 30, 1, INK);
      }
    }
  // street floor
  const g = top + floors * FL;
  a.rect(x0, g + 2, w, base - 2, (x) => (x < x0 + 3 ? ROOF[3] : x > x0 + w - 4 ? ROOF[0] : ROOF[1]));
  const dw = 17,
    dx = shop % 2 ? x0 + 6 : x0 + w - dw - 6;
  a.rect(dx - 2, g + 11, dw + 4, base - 11, ROOF[3]);
  a.rect(dx, g + 13, dw, base - 13, "#53303f");
  a.rect(dx + 3, g + 16, dw - 6, 13, LIT[1]);
  a.rect(dx + dw - 4, g + 34, 2, 3, "#e2b23c");
  const sx = shop % 2 ? dx + dw + 6 : x0 + 6,
    sw = w - dw - 18;
  a.rect(sx - 1, g + 13, sw + 2, 29, ROOF[3]);
  a.rect(sx, g + 14, sw, 26, (x, y) => (y > g + 36 ? LIT[1] : (x - sx) % 17 === 16 ? INK : LIT[2]));
  if (shop === 0)
    for (let k = 0; k < sw - 4; k += 4)
      a.rect(sx + 2 + k, g + 27 - (k % 3) * 2, 3, 13 + (k % 3) * 2, CLOTH[(k >> 2) % 4]); // books
  else if (shop === 1) {
    for (let k = 5; k < sw - 4; k += 14) {
      a.rect(sx + k, g + 33, 7, 5, "#8a5a50"); // cups
      a.rect(sx + k + 7, g + 34, 2, 2, "#8a5a50");
    }
  } else if (shop === 2) {
    for (let k = 3; k < sw - 9; k += 14) {
      a.rect(sx + k, g + 20, 10, 20, INK); // machines
      a.rect(sx + k + 2, g + 22, 6, 6, k % 28 < 14 ? "!8fd6dd" : "!e98aa8");
    }
  } else
    for (let k = 4; k < sw - 6; k += 12) {
      a.rect(sx + k, g + 31, 8, 9, "#7d4a48"); // plants
      a.oval(sx + k + 4, g + 27, 5, 6, k % 24 < 12 ? "#3d6670" : "#5a8088");
    }
  const c = CLOTH[shop];
  a.poly(
    [
      [sx - 1, g + 4],
      [sx + sw + 1, g + 4],
      [sx + sw + 4, g + 15],
      [sx - 4, g + 15],
    ],
    (x) => (Math.floor((x - sx + 40) / 6) % 2 ? "#e9dcc6" : c),
  );
  for (let k = -4; k < sw + 4; k += 6) a.rect(sx + k, g + 15, 4, 2, Math.floor((k + 40) / 6) % 2 ? "#cdbba8" : c);
  lamps.push([sx + sw / 2, g + 26], [dx + dw / 2, g + 24]);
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

export function tram(): Art {
  const a = new Art(150, 52),
    B = ["#6d2341", "#8f2f52", "#a83a63", "#c2607f"];
  a.line(66, 0, 76, 8, INK, 2);
  a.line(86, 0, 76, 8, INK, 2);
  a.rect(60, 0, 32, 1, INK);
  a.rect(8, 8, 134, 3, ROOF[1]);
  a.poly(
    [
      [4, 11],
      [146, 11],
      [149, 24],
      [149, 45],
      [1, 45],
      [1, 24],
    ],
    (_, y) => (y < 14 ? "#d8c6ae" : y < 31 ? "#efe0c8" : y < 33 ? B[0] : y > 42 ? B[0] : B[y < 36 ? 3 : 2]),
  );
  for (let k = 0; k < 7; k++) {
    const x = 9 + k * 19.5,
      door = k === 2 || k === 5;
    a.rect(x, door ? 15 : 16, 15, door ? 28 : 13, (_, y) => (door && y > 30 ? B[1] : y < 19 ? "!f7c066" : "!ffe2a0"));
    if (door) a.rect(x + 7, 15, 1, 28, INK);
    else if (k % 2 === 0) {
      a.oval(x + 7, 23, 2.5, 3, INK);
      a.rect(x + 3, 26, 9, 3, INK);
    }
  }
  a.rect(146, 34, 3, 4, "!fff2cc");
  a.rect(6, 45, 138, 3, INK);
  for (const x of [22, 36, 112, 126]) a.oval(x, 47, 4.5, 4.5, "#15122a");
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
/** A lost commit: a node of light, `f` 0..3 turns it. */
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
/** A bug: letters that learnt to walk. */
export function bug(f: number): Art {
  const a = new Art(26, 18);
  for (const [k, x] of [5, 12, 19].entries()) {
    const d = (k + f) % 2 ? 2 : -1;
    a.line(x, 11, x - 3 + d, 17, "#15101f", 2);
  }
  a.oval(13, 9, 11, 7, (x, y) => ((Math.floor(x / 2) * 3 + Math.floor(y / 3) * 5) % 7 < 2 ? "#6d5f7c" : "#2a2036"));
  a.rect(19, 6, 3, 3, "!e0607c");
  a.rect(14, 6, 3, 3, "!e0607c");
  a.line(21, 3, 25, 0, "#6d5f7c");
  return a;
}
/** A lit board with a person's pixel portrait. */
export function poster(pic?: { d: Uint8ClampedArray; w: number; h: number }): Art {
  const W = 60,
    a = new Art(W, 86);
  a.rect(8, 60, 4, 26, "#4b3346");
  a.rect(W - 12, 60, 4, 26, "#4b3346");
  a.rect(0, 4, W, 64, "#4b3346");
  a.rect(2, 6, W - 4, 60, "#94695b");
  a.rect(4, 8, W - 8, 56, "#e0bfa8");
  a.rect(W / 2 - 9, 0, 18, 4, INK);
  a.rect(W / 2 - 7, 4, 14, 2, "!ffe2a0");
  if (pic) {
    const s = pic.w / 72, // portraits are 72 px faces, stored larger
      x0 = 10,
      y0 = 6;
    for (let y = 0; y < 56; y++)
      for (let x = 0; x < W - 8; x++) {
        const k = (Math.floor((y + y0) * s + s / 2) * pic.w + Math.floor((x + x0) * s + s / 2)) * 4;
        if (pic.d[k + 3] > 127)
          a.px(4 + x, 8 + y, `#${[0, 1, 2].map((q) => pic.d[k + q].toString(16).padStart(2, "0")).join("")}`);
      }
  }
  a.rect(0, 64, W, 4, "#6f4d49");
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
  a.rect(28, 150, 18, 36, "#53303f");
  a.rect(31, 154, 12, 9, "!f7c066");
  for (const y of [80, 112]) a.rect(33, y, 8, 13, "!f7c066");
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
      a.rect(x + 11, y + 28, bw - 32, 36, "#2b4560"); // a screen with the city's history on it: a branch that comes back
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
    rows = ["force", "HEAD", "<<<<", "null", "push", "====", ">>>>", "0000", "lost"];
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
