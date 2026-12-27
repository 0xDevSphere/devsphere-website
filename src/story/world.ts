import { Art, SHADOW, bayer, hash, mood, ramp } from "./paint";

const WOOD = ["#4b3d55", "#6b566a", "#8b7280", "#ae9596", "#cfbbb0"],
  STONE = ["#5c6485", "#7a84a3", "#9da8bf", "#c3cbd6", "#e2e4e4"];
const ROSE = ["#6d3a58", "#8f4d6c", "#b06a83", "#cb8e9c", "#e3b5b6"],
  SLATE = ["#33436a", "#465a85", "#6179a0", "#87a0bd", "#b0c4d4"],
  STRAW = ["#9b7d4c", "#bd9c5c", "#d9bd7c", "#ecd9a4", "#f7ecc9"],
  CREAM = ["#a4949a", "#c9b7ae", "#e6d8c6", "#f4ead8", "#fdf8ec"];
const TIMBER = ["#5b5168", "#7d7180", "#a2949a", "#bdb0ae", "#d8ccc3"];
export type Season = "winter" | "spring" | "summer" | "autumn";
/** What the painters dress the world for. The engine repaints when it changes. */
export const look = { season: "summer" as Season, fest: "" };
const LEAVES: Record<Season, string[]> = {
  spring: ["#8a5f7e", "#ad7d95", "#cb9dab", "#e2bfc4", "#f3dedb"],
  summer: ["#2f4c69", "#40647f", "#567f94", "#749aa6", "#97b6b8"],
  autumn: ["#573350", "#7c4560", "#9c6270", "#b98c80", "#d6ba94"],
  winter: ["#4b3d55", "#6b566a", "#8b7280", "#c9d3e2", "#f4f7fb"],
};
const DEAD = ["#0b0810", "#17111d", "#251b2b", "#352638", "#4a3546"],
  POWDER = [
    ["#6d2f55", "#97406b", "#c2517a", "#d98aa4", "#efc0cb"],
    ["#8a6a24", "#b88f30", "#e2b23c", "#f0cd74", "#f9e6b0"],
    ["#2f5a72", "#437b93", "#5f9bb2", "#93c1cf", "#c6e0e4"],
    ["#4f3c68", "#6f558c", "#8f6fa3", "#b199c0", "#d6c8dd"],
  ];
const LIGHTS = ["!f7cf6b", "!e0607c", "!8fd6dd"];
/** Snow settles on whatever faces the sky. */
export function snowy(a: Art, deep = 2, always = look.season === "winter"): Art {
  if (always)
    for (let x = 0; x < a.w; x++)
      for (let y = 0; y < a.h - 4; y++)
        if (a.d[(y * a.w + x) * 4 + 3] === 255) {
          const n = deep + (hash(x >> 1) > 0.5 ? 1 : 0);
          for (let k = 0; k < n; k++) a.px(x, y + k, k === n - 1 ? "#cfdaea" : "#f8fafd");
          break;
        }
  return a;
}
const LAMP = "!f7cf6b",
  LAMP2 = "!fbe6a4",
  INK = "#2a3052";

// ---- far layers: tiles that repeat every T px
export const T = 1024;
const pn = (x: number, cells: number, seed: number) => {
  const v = (x / T) * cells,
    i = Math.floor(v),
    f = v - i,
    s = f * f * (3 - 2 * f),
    h = (k: number) => hash((((k % cells) + cells) % cells) + seed * 57);
  return h(i) + (h(i + 1) - h(i)) * s;
};

export function mountains(h: number): Art {
  const a = new Art(T, h),
    top = Array.from(
      { length: T + 1 },
      (_, x) => h * (0.95 - 0.55 * pn(x, 7, 1) - 0.26 * Math.abs(pn(x, 23, 2) - 0.5) * 2 - 0.09 * pn(x, 90, 3)),
    );
  for (let x = 0; x < T; x++)
    for (let y = Math.floor(top[x]); y < h; y++) {
      const dep = y - top[x],
        face = pn(x + dep * 0.55, 40, 5) - pn(x - dep * 0.5, 40, 6),
        snow = top[x] < h * 0.5 && dep < (h * 0.5 - top[x]) * 0.55 + pn(x, 120, 4) * 9;
      a.px(
        x,
        y,
        snow
          ? face > 0.05
            ? "#fdf6ee"
            : "#c9d1e0"
          : ramp(["#6c7ba0", "#8391b0", "#9ca8c0", "#b5bccd"], 0.5 + face * 0.7, x, y),
      );
    }
  return a;
}
export function hills(h: number): Art {
  const a = new Art(T, h);
  for (let x = 0; x < T; x++) {
    const t = h * (0.72 - 0.5 * pn(x, 6, 11) - 0.12 * pn(x, 19, 12)),
      sl = pn(x + 6, 6, 11) - pn(x - 6, 6, 11);
    for (let y = Math.floor(t); y < h; y++) {
      const f = pn(x + y * 1.7, 34, 13) * 0.6 + pn(x - y * 2.3, 51, 14) * 0.4;
      a.px(
        x,
        y,
        y < t + 1
          ? "#d3d9e1"
          : f > 0.64
            ? ramp(look.season === "winter" ? ["#dfe6ef", "#f1f4f8"] : ["#a9b0be", "#c3c3c4"], f, x, y)
            : ramp(
                look.season === "winter" ? ["#a9b6cc", "#c3cddd", "#dde4ee"] : ["#7484a6", "#8a98b4", "#a3aec3"],
                0.5 + sl * 3 - (f < 0.35 ? 0.3 : 0),
                x,
                y,
              ),
      );
    }
  }
  for (let i = 0; i < 150; i++) {
    const x = hash(i) * T,
      y = h * (0.75 - 0.5 * pn(x, 6, 11) - 0.12 * pn(x, 19, 12)) + hash(i + 400) * h * 0.4,
      r = 2 + hash(i + 80) * 3;
    a.oval(x, y, r, r * 0.9, (p, q) => (p < x && q < y ? "#7f8fae" : "#5d6c90"));
    a.rect(x, y + r - 1, 1, 2, "#5d6c90");
  }
  return a;
}
export function reeds(h: number): Art {
  const a = new Art(T, h);
  for (let i = 0; i < 230; i++) {
    const g = pn((i / 230) * T, 11, 41);
    if (g < 0.4) continue;
    const x = (i / 230) * T + hash(i) * 5,
      l = h * (0.35 + g * 0.6 * hash(i + 9)),
      b = (hash(i + 5) - 0.5) * 12;
    for (let y = 0; y < l; y++)
      a.rect(x + b * (y / l) ** 2, h - y, y < l * 0.4 ? 2 : 1, 1, i % 3 ? "#54476a" : "#6b5a7c");
    if (i % 4 === 0) a.oval(x + b, h - l, 1.6, 3.6, "#8f7a8d");
  }
  return a;
}
export function cloud(w: number, seed: number): Art {
  const h = w * 0.3,
    a = new Art(w, h),
    puffs = Array.from({ length: 9 }, (_, i) => [
      w * (0.2 + 0.075 * i),
      h * (0.7 - 0.38 * Math.sin((i / 8) * Math.PI) * (0.6 + 0.6 * hash(i + seed))),
      h * (0.2 + 0.2 * hash(i * 3 + seed)),
    ]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (y < h * 0.86 && puffs.some(([a, b, r]) => ((x - a) / 1.5) ** 2 + (y - b) ** 2 < r * r)) {
        const lit = puffs.some(([a, b, r]) => ((x - a - 1) / 1.5) ** 2 + (y - b - 3) ** 2 < r * r * 0.8);
        a.px(x, y, lit ? (y > h * 0.62 + bayer(x, y) * 6 ? "#d3d6e4" : "#f3eeee") : "#ffffff");
      }
  return a;
}

// ---- things on the raven's path. Every one stands on its bottom edge.
const win = (a: Art, x: number, y: number, w: number, h: number) => {
  a.rect(x - 1, y - 1, w + 2, h + 2, WOOD[0]);
  a.rect(x, y, w, h, (i, j) => (i - x === w >> 1 || j - y === h >> 1 ? WOOD[0] : (i + j) % 7 === 0 ? LAMP2 : LAMP));
  a.rect(x - 2, y + h + 1, w + 4, 2, CREAM[3]);
};
const planks = (r: string[], x0: number, w: number) => (x: number, y: number) =>
  (x - x0) % 8 === 0 ? r[1] : (y * 7 + x * 3) % 41 === 0 ? r[1] : ramp(r, 0.72 - ((x - x0) / w) * 0.28, x, y);
const roof = (a: Art, x: number, y: number, w: number, h: number, slope: number, r: string[]) =>
  a.poly(
    [
      [x + slope, y],
      [x + w - slope, y],
      [x + w, y + h],
      [x, y + h],
    ],
    (i, j) => {
      const row = Math.floor((j - y) / 5);
      return (j - y) % 5 === 4
        ? r[0]
        : (i + row * 4) % 9 === 0
          ? r[1]
          : ramp(
              r,
              0.78 -
                ((j - y) / h) * 0.3 -
                ((i - x) / w) * 0.2 +
                (hash(row * 31 + Math.floor((i + row * 4) / 9)) - 0.5) * 0.22,
              i,
              j,
            );
    },
  );

function house(
  w: number,
  wall: number,
  rf: number,
  r: string[],
  skin: string[],
  extra: (a: Art, y: number, x: number) => void,
  pad = 30,
): Art {
  const a = new Art(w + pad * 2, wall + rf + 44),
    y = 44 + rf,
    x = pad;
  a.rect(x + w * 0.72, 22, 11, rf, (i, j) =>
    j % 5 === 0 || (i + (j % 10 < 5 ? 0 : 3)) % 6 === 0 ? STONE[1] : STONE[2],
  );
  a.rect(x + w * 0.72 - 2, 20, 15, 4, STONE[3]);
  a.rect(x, y, w, wall, planks(skin, x, w));
  a.rect(x, y, w, 4, skin[1]);
  a.rect(x, y + wall - 7, w, 7, (i, j) => (j % 4 === 0 || i % 9 === 0 ? STONE[1] : STONE[2]));
  a.rect(x, y, 3, wall, skin[4]);
  a.rect(x + w - 3, y, 3, wall, skin[1]);
  roof(a, x - 8, 44, w + 16, rf + 2, w * 0.12, r);
  a.rect(x - 8, y + 1, w + 16, 2, r[0]);
  extra(a, y, x);
  return a;
}
const door = (a: Art, x: number, y: number, h: number, r = WOOD) => {
  const w = h > 50 ? 28 : 18; // a tall one is also wider
  a.rect(x - 2, y - 2, w + 4, h + 2, WOOD[0]);
  a.rect(x, y, w, h, (i) => (i % 5 === 0 ? r[1] : r[2]));
  a.rect(x + w - 5, y + h / 2, 2, 3, STRAW[3]);
};

/** `up`: how much higher the walls and the doors are where people walk in front of them, in the city. */
export const workshop = (up = 0) =>
  house(136, 58 + up, 40, SLATE, CREAM, (a, y, x) => {
    door(a, x + 12, y + 58 + up - Math.min(76, 38 + up), Math.min(76, 38 + up)); // the walls grow, a door stays a door
    const wall = y;
    y += up * 0.5;
    win(a, x + 50, y + 14 - up * 0.3, 32, 22 + up * 0.3);
    win(a, x + 94, y + 14 - up * 0.3, 26, 22 + up * 0.3);
    for (const [k, c] of [
      [52, INK],
      [68, INK],
    ] as const) {
      a.rect(x + k, y + 28, 9, 6, c);
      a.rect(x + k + 1, y + 29, 7, 4, "!8fe3e8");
    }
    a.text("WORKSHOP", x + 62, 55, 20, SLATE[0], true);
    a.text("WORKSHOP", x + 61, 54, 20, CREAM[4], true);
    a.oval(x + 118, 40, 9, 9, (i, j) => (i + j < x + 156 ? STONE[4] : STONE[2]));
    a.line(x + 118, 40, x + 125, 32, INK);
    a.rect(x + 117, 48, 2, 8, STONE[0]);
    a.rect(x + 126, wall + up + 38, 20, 20, (i, j) => (j % 6 === 0 ? WOOD[1] : WOOD[3]));
    a.rect(x + 40, wall + up + 46, 44, 3, WOOD[3]);
    a.rect(x + 44, wall + up + 49, 2, 9, WOOD[1]);
    a.rect(x + 78, wall + up + 49, 2, 9, WOOD[1]);
  });
export const barn = (up = 0) =>
  house(
    150,
    66 + up,
    46,
    SLATE,
    TIMBER,
    (a, y, x) => {
      a.rect(x + 40, y + 12, 70, 54 + up, CREAM[3]);
      a.rect(x + 43, y + 15, 64, 51 + up, (i, j) =>
        j > y + 50 + up ? "!d9a75c" : (i * 3 + j) % 23 === 0 ? LAMP2 : LAMP,
      );
      for (const k of [48, 66, 86]) {
        a.rect(x + k, y + up + 34, 15, 11, INK);
        a.rect(x + k + 1, y + up + 35, 13, 9, "!8fe3e8");
        a.rect(x + k + 3, y + up + 37, 6, 1, INK);
        a.rect(x + k + 3, y + up + 40, 9, 1, "!8fd6dd");
        a.rect(x + k - 1, y + up + 46, 18, 3, WOOD[1]);
      }
      a.rect(x + 14, y + 18, 16, 16, CREAM[3]);
      win(a, x + 16, y + 20, 12, 12);
      win(a, x + 124, y + 20, 12, 12);
      for (let i = 0; i <= 150; i++) {
        const s = Math.round(9 * 4 * (i / 150) * (1 - i / 150));
        a.px(x + i, y + 2 + s, INK);
        if (i % 12 === 5)
          a.poly(
            [
              [x + i - 3, y + 3 + s],
              [x + i + 5, y + 3 + s],
              [x + i + 1, y + 11 + s],
            ],
            [STRAW[3], SLATE[3], CREAM[4]][((i / 12) | 0) % 3],
          );
      }
      a.text("HACKATHON", x + 73, 59, 20, SLATE[0], true);
      a.text("HACKATHON", x + 72, 58, 20, CREAM[4], true);
    },
    34,
  );
export function village(): Art {
  const a = new Art(330, 176);
  let x = 0;
  const put = (b: Art) => {
    for (let j = 0; j < b.h; j++)
      for (let i = 0; i < b.w; i++) {
        const k = (j * b.w + i) * 4;
        if (b.d[k + 3] && x + i < a.w) a.d.set(b.d.subarray(k, k + 4), ((a.h - b.h + j) * a.w + x + i) * 4);
      }
  };
  for (const [i, [w, wall, rf, r, s]] of (
    [
      [62, 74, 30, SLATE, CREAM],
      [74, 54, 38, SLATE, STONE],
      [56, 88, 26, STRAW, TIMBER],
      [78, 60, 36, SLATE, CREAM],
    ] as [number, number, number, string[], string[]][]
  ).entries()) {
    put(
      house(
        w,
        wall,
        rf,
        r,
        s,
        (b, y, q) => {
          door(b, q + 6, y + wall - 34, 34);
          for (let f = 0; f < Math.floor((wall - 10) / 26); f++)
            for (let c = 0; c < Math.floor((w - 12) / 24); c++)
              if (f < Math.floor((wall - 10) / 26) - 1 || c > 0) win(b, q + 9 + c * 24, y + 9 + f * 27, 13, 14);
        },
        9,
      ),
    );
    x += w + 11;
  }
  return a;
}
export function oak(): Art {
  const W = 230,
    H = 226,
    a = new Art(W, H),
    bark = (x: number, y: number) =>
      (x * 2 + Math.round(Math.sin(y * 0.12) * 4)) % 11 === 0 ? WOOD[0] : ramp(WOOD, 0.62 - (x - 105) / 90, x, y);
  a.poly(
    [
      [92, 90],
      [140, 90],
      [142, 150],
      [150, 196],
      [176, H],
      [60, H],
      [84, 192],
      [92, 150],
    ],
    bark,
  );
  for (const [x0, y0, x1, y1, t] of [
    [100, 130, 34, 92, 9],
    [134, 128, 206, 98, 9],
    [112, 100, 96, 40, 10],
    [128, 100, 158, 48, 8],
  ])
    a.line(x0, y0, x1, y1, WOOD[1], t);
  const L = mood.cursed ? DEAD : LEAVES[look.season];
  for (const [x, y, r] of [
    [42, 70, 34],
    [84, 44, 38],
    [134, 36, 36],
    [182, 62, 36],
    [112, 72, 30],
    [206, 86, 20],
    [20, 88, 18],
  ])
    for (let j = -r; j < r; j++)
      for (let i = -r * 1.15; i < r * 1.15; i++) {
        const X = Math.round(x + i),
          Y = y + j,
          n = hash(Math.floor(X / 5) * 13 + Math.floor(Y / 4) * 57),
          d = Math.hypot(i / 1.15, j) / r;
        if (d < 0.86 + n * 0.16) a.px(X, Y, ramp(L, 0.55 - (i + j * 1.5) / (r * 4) + (n - 0.5) * 0.42, X, Y));
      }
  a.oval(116, 164, 18, 24, WOOD[0]);
  a.oval(116, 165, 15, 21, LAMP);
  for (let k = 0; k < 3; k++) {
    a.rect(102, 158 + k * 10, 28, 2, WOOD[1]);
    for (let b = 0; b < 7; b++)
      a.rect(
        104 + b * 4,
        151 + k * 10 + (hash(b + k * 9) > 0.6 ? 2 : 0),
        3,
        7 - (hash(b + k * 9) > 0.6 ? 2 : 0),
        [STONE[1], SLATE[2], STRAW[3], CREAM[3]][(b + k) % 4],
      );
  }
  for (const [x, y] of [
    [40, 104],
    [202, 112],
  ]) {
    a.rect(x + 3, y - 10, 1, 10, INK);
    a.rect(x, y, 8, 11, INK);
    a.rect(x + 1, y + 2, 6, 7, LAMP2);
  }
  return a;
}
export function books(): Art {
  const a = new Art(104, 66);
  [
    [6, 90, ["#1d2447", "", "#28325a", "", "#465a85"]],
    [12, 84, ["#3a1b33", "", "#6d2f4c", "", "#a8587a"]],
    [2, 92, ["#1b3a48", "", "#2a566a", "", "#5f9bb2"]],
    [14, 76, ["#2b1d2c", "", "#4b3642", "", "#8d6658"]],
  ].forEach(([x, w, r], i) => {
    const X = x as number,
      Wd = w as number,
      c = r as string[],
      y = 50 - i * 16;
    a.rect(X, y, Wd, 16, (p, q) =>
      q === y
        ? c[4]
        : q === y + 15
          ? c[0]
          : p > X + Wd - 14
            ? (q - y) % 3 === 0
              ? CREAM[1]
              : CREAM[4]
            : p - X === 8 || p - X === 10
              ? c[4]
              : c[2],
    );
    a.text(["GIT", "FAQ", "README", "DOCS"][i], X + 18, y - 3, 20, CREAM[4]); // light on dark: they are meant to be read
  });
  return a;
}
export function stump(): Art {
  const a = new Art(76, 40);
  a.poly(
    [
      [8, 8],
      [68, 8],
      [72, 40],
      [2, 40],
    ],
    (x, y) => (x % 7 === 0 ? WOOD[1] : ramp(WOOD, 0.66 - x / 190, x, y)),
  );
  a.oval(38, 8, 31, 7, WOOD[4]);
  a.oval(38, 8, 20, 4, WOOD[3]);
  a.oval(38, 8, 9, 2, WOOD[4]);
  return a;
}
export function bench(): Art {
  const a = new Art(64, 18);
  a.rect(2, 3, 60, 7, (x, y) => (y < 5 ? WOOD[4] : x % 13 === 0 ? WOOD[1] : WOOD[2]));
  a.rect(8, 10, 6, 8, WOOD[1]);
  a.rect(50, 10, 6, 8, WOOD[1]);
  return a;
}
export function tent(r: 0 | 1): Art {
  const c = r ? STRAW : SLATE,
    a = new Art(58, 40);
  a.poly(
    [
      [29, 2],
      [57, 40],
      [1, 40],
    ],
    (x) => (x < 29 ? c[3] : c[2]),
  );
  a.poly(
    [
      [29, 12],
      [39, 40],
      [19, 40],
    ],
    LAMP,
  );
  a.line(29, 2, 29, 12, INK);
  return a;
}
export function pole(h: number): Art {
  const a = new Art(46, h);
  a.rect(20, 0, 5, h, (x, y) => (x === 20 ? WOOD[3] : x === 24 ? WOOD[0] : (y * 3) % 17 === 0 ? WOOD[0] : WOOD[1]));
  for (const y of [8, 24]) {
    a.rect(3, y, 40, 4, (_, j) => (j === y ? WOOD[3] : WOOD[1]));
    for (const x of [5, 38]) {
      a.rect(x, y - 5, 3, 5, "#b0c4d4");
      a.px(x, y - 5, "#ffffff");
    }
  }
  a.rect(26, 34, 9, 13, STONE[2]);
  a.rect(26, 34, 9, 2, STONE[4]);
  a.rect(29, 39, 2, 2, "!7fe0e6");
  return a;
}
export function wires(sp: number, sag: number): Art {
  const a = new Art(sp, sag + 24);
  for (let x = 0; x < sp; x++) {
    const s = 4 * sag * (x / sp) * (1 - x / sp);
    a.px(x, Math.round(s), INK);
    a.px(x, Math.round(s * 0.9 + 16), "#4a5578");
  }
  return a;
}
export function lattice(w: number, h: number, beacon: boolean): Art {
  const a = new Art(w, h),
    at = (y: number) => 4 + ((w - 14) / 2) * ((y - (beacon ? 34 : 0)) / h) ** 1.25,
    c = w / 2,
    y0 = beacon ? 34 : 4;
  for (let y = y0; y < h; y++) {
    const s = at(y);
    a.rect(c - s - 1, y, 2, 1, STONE[3]);
    a.rect(c + s - 1, y, 2, 1, STONE[0]);
  }
  for (let y = y0; y < h - 6;) {
    const s = at(y),
      n = Math.min(h - 1, y + s * 1.7 + 6),
      e = at(n);
    a.line(c - s, y, c + e, n, STONE[1]);
    a.line(c + s, y, c - e, n, STONE[2]);
    a.rect(c - s, y, s * 2, 1, STONE[2]);
    y = n;
  }
  if (!beacon) {
    for (const [y, l] of [
      [16, 0.5],
      [44, 0.42],
      [72, 0.36],
    ]) {
      a.poly(
        [
          [c - w * l, y + 3],
          [c, y - 5],
          [c + w * l, y + 3],
        ],
        (_, j) => (j < y ? STONE[3] : STONE[1]),
      );
      for (const s of [-1, 1]) a.rect(c + s * w * (l - 0.03) - 1, y + 3, 3, 8, "#b0c4d4");
    }
    return a;
  }
  a.rect(c - 15, 30, 30, 4, STONE[1]);
  a.rect(c - 15, 30, 30, 1, STONE[4]);
  a.rect(c - 9, 10, 18, 20, INK);
  a.rect(c - 7, 12, 14, 16, "#8fa3bd");
  a.poly(
    [
      [c, 0],
      [c + 12, 10],
      [c - 12, 10],
    ],
    SLATE[2],
  );
  for (const [x, y, r] of [
    [c - 18, 84, 10],
    [c + 20, 112, 12],
  ]) {
    a.oval(x, y, r, r, (i, j) => (i - x + j - y < 0 ? CREAM[4] : STONE[3]));
    a.oval(x, y, 2, 2, INK);
  }
  a.rect(c - 26, h - 32, 52, 32, planks(CREAM, c - 26, 52));
  a.rect(c - 30, h - 38, 60, 7, SLATE[2]);
  a.rect(c - 30, h - 38, 60, 1, SLATE[4]);
  win(a, c - 20, h - 25, 12, 11);
  a.rect(c + 6, h - 24, 12, 24, WOOD[1]);
  return a;
}

// ---- depth: the same few things painted at the exact size of each distance, never scaled
const shade = (a: Art, cx: number, y: number, r: number) => a.oval(cx, y, r, Math.max(1, r * 0.22), SHADOW);
export function tree(h: number, kind: number): Art {
  const round = kind === 2,
    w = Math.max(3, Math.round(h * (round ? 0.72 : 0.5))),
    a = new Art(w + 4, h + 3),
    c = (w + 4) / 2,
    seed = h * 7 + kind;
  shade(a, c + 1, h, w * 0.42);
  a.rect(c - Math.max(0.5, h * 0.022), h * 0.7, Math.max(1, h * 0.045), h * 0.3, WOOD[0]);
  const glow =
    ["christmas", "diwali", "newyear"].includes(look.fest) && h > 26
      ? (n: number, top: number, low: number, wide: number) => {
          for (let i = 0; i < n; i++) {
            const v = hash(i * 3 + seed),
              y = h * (top + (low - top) * v);
            a.rect(
              c + (hash(i * 7 + seed) - 0.5) * wide * (round ? 1 : 0.25 + v),
              y,
              h > 60 ? 2 : 1,
              h > 60 ? 2 : 1,
              LIGHTS[i % 3],
            );
          }
        }
      : () => {};
  if (round && look.fest === "eid") {
    // date palms
    const L = LEAVES.summer,
      X = c + h * 0.05,
      Y = h * 0.28;
    for (let y = Y; y < h; y++)
      a.rect(
        c + h * 0.05 * (1 - (y - Y) / (h - Y)) ** 2 * 1.4 - h * 0.02,
        y,
        Math.max(1, h * 0.045),
        1,
        Math.floor(y / Math.max(2, h * 0.03)) % 2 ? WOOD[1] : WOOD[2],
      );
    for (let k = 0; k < 9; k++) {
      const t = Math.PI * (0.02 + (k / 8) * 0.96),
        l = h * 0.3;
      for (let q = 0; q <= l; q++) {
        const v = q / l,
          x = X + Math.cos(t) * q,
          y = Y - Math.sin(t) * q * 0.75 + v * v * h * 0.17;
        a.rect(x, y, 1, Math.max(1, h * 0.045 * (1 - v * 0.7)), L[((k + (q >> 2)) % 3) + 1]);
      }
    }
    for (const d of [-1, 0, 1])
      a.rect(X + d * h * 0.03, Y + h * 0.02, Math.max(1, h * 0.025), Math.max(1, h * 0.05), STRAW[1]);
    return a;
  }
  if (round) {
    const L = mood.cursed ? DEAD : look.fest === "holi" ? POWDER[(seed + h) % 4] : LEAVES[look.season];
    if (look.season === "winter" || mood.cursed) {
      const b = (x: number, y: number, l: number, t: number, n: number) => {
        const X = x + Math.cos(t) * l,
          Y = y - Math.sin(t) * l;
        a.line(x, y, X, Y, n > 2 ? L[1] : L[0], n > 2 && h > 30 ? 2 : 1);
        if (l > 5 && !mood.cursed) a.line(x, y - 1, X, Y - 1, L[4]);
        if (n > 0 && l > 2) {
          b(X, Y, l * 0.7, t + 0.5, n - 1);
          b(X, Y, l * 0.72, t - 0.45, n - 1);
        }
      };
      b(c, h * 0.74, h * 0.26, 1.57, 4);
      glow(8, 0.12, 0.55, w * 0.8);
      return a;
    }
    for (const [x, y, r] of [
      [0, 0.3, 0.27],
      [-0.17, 0.46, 0.2],
      [0.18, 0.44, 0.2],
      [0.02, 0.54, 0.24],
    ])
      a.oval(c + x * h, y * h, r * h, r * h * 0.92, (i, j) => {
        const n = hash(Math.floor(i / 4) * 13 + Math.floor(j / 3) * 57 + seed);
        return ramp(L, 0.72 - ((i - c + (j - h * 0.3) * 1.3) / h) * 0.7 + (n - 0.5) * 0.35, i, j);
      });
    glow(9, 0.12, 0.66, w * 0.8);
    return a;
  }
  const L = mood.cursed
    ? DEAD.slice(0, 4)
    : kind
      ? ["#34506f", "#456883", "#5f8599", "#82a4ae"]
      : ["#3a4a72", "#4f638a", "#6c82a2", "#93a8bb"];
  for (let y = 0; y < h * 0.9; y++) {
    const v = y / (h * 0.9),
      tiers = h > 40 ? 7 : h > 16 ? 5 : 3,
      k = (v * tiers) % 1,
      half = (w / 2) * (v * 0.86 + 0.1) * (0.6 + k * 0.46);
    for (let x = -Math.round(half); x <= half; x++)
      a.px(
        c + x,
        y,
        look.season === "winter" && k < 0.34 && hash(x * 5 + y * 3 + seed) > 0.25
          ? x > half * 0.3
            ? "#cfdaea"
            : "#f8fafd"
          : ramp(L, 0.68 - (x / (half + 1)) * 0.42 - k * 0.34 + (hash(x * 3 + y * 17 + seed) - 0.5) * 0.16, x, y),
      );
  }
  glow(9, 0.12, 0.86, w * 0.75);
  return a;
}
/** `lived`: near enough to walk in, with a door for people. */
export function cottage(w: number, kind: number, lived = false): Art {
  const wall = lived ? 106 : Math.max(3, Math.round(w * 0.42)),
    rf = Math.max(3, Math.round(w * 0.4)),
    a = new Art(w + 4, wall + rf + 4),
    y = rf + 2,
    r = [SLATE, STONE, STRAW][kind],
    sk = kind === 1 ? STONE : CREAM;
  shade(a, w / 2 + 3, y + wall, w * 0.5);
  a.rect(3, y, w - 2, wall, (i) => (i > w * 0.62 ? sk[1] : sk[3]));
  a.rect(w * 0.7, 0, Math.max(1, w * 0.1), rf, STONE[1]);
  a.poly(
    [
      [w * 0.2, 2],
      [w * 0.8, 2],
      [w + 2, y + 1],
      [0, y + 1],
    ],
    (i, j) => (j === y ? r[0] : i > w * 0.62 ? r[1] : j & 1 && w > 14 ? r[2] : r[3]),
  );
  if (lived) {
    door(a, w * 0.36, y + wall - 73, 73);
    for (const x of [0.1, 0.74]) win(a, Math.round(w * x), y + 36, 24, 30);
    a.rect(3, y + wall - 5, w - 2, 5, STONE[1]);
    a.rect(w * 0.36 - 6, y + wall - 80, 40, 4, sk[1]); // a small roof over the door
    return a;
  }
  const q = Math.max(1, Math.round(w * 0.13));
  for (const x of w > 10 ? [0.2, 0.44, 0.74] : [0.3, 0.7]) a.rect(w * x, y + wall * 0.32, q, q + 1, LAMP);
  return a;
}
export function streetlamp(h: number): Art {
  const a = new Art(9, h + 1);
  shade(a, 5, h, 3);
  a.rect(4, 3, h > 24 ? 2 : 1, h - 3, INK);
  const q = h > 24 ? 5 : h > 12 ? 3 : 2;
  a.rect(4 - (q >> 1), 0, q, q + 1, INK);
  a.rect(4 - (q >> 1) + (q > 3 ? 1 : 0), q > 3 ? 1 : 0, q > 3 ? 3 : q, q, LAMP2);
  return a;
}
export function litWires(sp: number, sag: number): Art {
  const a = new Art(sp, sag + 24);
  for (let x = 0; x < sp; x++) {
    const s = 4 * sag * (x / sp) * (1 - x / sp);
    a.rect(x, Math.round(s), 1, 2, LAMP);
    a.px(x, Math.round(s * 0.9 + 16), "!8fd6dd");
  }
  return a;
}
export function commit(c: string): Art {
  const a = new Art(11, 11);
  a.rect(0, 0, 11, 11, INK);
  a.rect(2, 2, 7, 7, c);
  a.rect(4, 4, 3, 3, "!fffaf0");
  return a;
}
/** The open-source stop: a repository whose windows are a contribution graph. */
export function repo(up = 0): Art {
  const w = 176,
    h = 134 + up,
    a = new Art(w + 12, h + 34),
    y = 34,
    x = 6,
    shades = ["#4c5a86", "!d9a75c", "!f0bf62", "!fbe6a4"];
  a.rect(x, y, w, h, (i, j) =>
    j % 6 === 0 || (i + (j % 12 < 6 ? 0 : 5)) % 10 === 0 ? SLATE[1] : ramp(SLATE, 0.62 - ((i - x) / w) * 0.25, i, j),
  );
  a.rect(x - 5, y - 4, w + 10, 8, STONE[3]);
  a.rect(x - 5, y + 3, w + 10, 2, STONE[0]);
  a.rect(x, y + 5, 3, h, SLATE[4]);
  a.rect(x + w - 4, y + 5, 4, h, SLATE[0]);
  a.rect(x + 9, y + 11, 159, 79, INK);
  for (let c = 0; c < 14; c++)
    for (let r = 0; r < 7; r++) {
      const v = hash(c * 7 + r) * 0.75 + (c / 14) * 0.42;
      a.rect(x + 12 + c * 11, y + 14 + r * 11, 9, 9, shades[v > 0.88 ? 3 : v > 0.62 ? 2 : v > 0.36 ? 1 : 0]);
    }
  const dh = up ? 76 : 34;
  door(a, x + (up ? 74 : 78), y + h - dh, dh);
  a.rect(x + (up ? 68 : 70), y + h - dh - 6, up ? 40 : 34, 4, CREAM[3]);
  for (const k of [14, 42, 116, 144]) win(a, x + k, y + h - 32 - up * 0.7, 16, 14 + up * 0.3);
  // the sign on the roof
  a.rect(x + 22, 26, 2, 8, INK);
  a.rect(x + 104, 26, 2, 8, INK);
  a.rect(x + 2, 0, 126, 28, INK);
  a.rect(x + 11, 5, 3, 18, LAMP2);
  a.line(x + 13, 18, x + 25, 9, LAMP2, 2);
  for (const [i, j] of [
    [10, 4],
    [10, 19],
    [24, 6],
  ])
    a.rect(x + i, j, 5, 5, "!8fd6dd");
  a.text("OPEN SOURCE", x + 36, 4, 20, "!fbe6a4");
  return a;
}
export function screen(): Art {
  // the talk: slides on a sheet between two posts
  const a = new Art(112, 92);
  a.rect(6, 6, 4, 86, WOOD[1]);
  a.rect(102, 6, 4, 86, WOOD[1]);
  a.rect(8, 4, 96, 62, INK);
  a.rect(11, 7, 90, 56, "!e8f0ee");
  a.line(24, 24, 16, 34, "!2f6f86", 3);
  a.line(16, 34, 24, 44, "!2f6f86", 3);
  a.line(48, 24, 56, 34, "!2f6f86", 3);
  a.line(56, 34, 48, 44, "!2f6f86", 3);
  a.line(40, 20, 32, 48, "!a83a63", 3);
  for (const [y, w, c] of [
    [18, 28, "!28325a"],
    [26, 20, "!a83a63"],
    [34, 30, "!28325a"],
    [42, 16, "!2f6f86"],
    [50, 24, "!28325a"],
  ] as const)
    a.rect(66, y, w, 3, c);
  return a;
}
export const HALL = { door: [62, 84], h: 40 }; // the doorway: left and right edge from the building's left, and its height
/** The arcade from outside: a hall with its doors open. */
export const hall = (up = 0) =>
  house(
    146,
    66 + up,
    40,
    SLATE,
    CREAM,
    (a, y, x) => {
      const [l, r] = HALL.door,
        high = up ? 80 : HALL.h;
      a.rect(x + l - 14, y + 66 + up - high - 4, r - l + 28, high + 4, WOOD[0]);
      a.rect(x + l, y + 66 + up - high, r - l, high, (i, j) =>
        j > y + 58 + up ? "!d9a75c" : (i + j) % 9 ? LAMP : LAMP2,
      );
      for (const d of [l - 12, r + 1]) a.rect(x + d, y + 66 + up - high, 11, high, (i) => (i % 4 ? WOOD[2] : WOOD[1])); // both leaves folded back
      y += up * 0.4;
      for (const k of [12, 104]) {
        win(a, x + k, y + 20, 28, 24);
        a.rect(x + k + 5, y + 29, 7, 15, SLATE[0]);
        a.rect(x + k + 6, y + 31, 5, 5, "!8fd6dd");
        a.rect(x + k + 17, y + 29, 7, 15, SLATE[0]);
        a.rect(x + k + 18, y + 31, 5, 5, LAMP2);
      }
      a.rect(x + 34, 28, 78, 27, INK);
      for (let k = 0; k < 13; k++) {
        a.rect(x + 36 + k * 6, 29, 2, 2, LAMP2);
        a.rect(x + 36 + k * 6, 52, 2, 2, LAMP2);
      }
      a.text("ARCADE", x + 73, 28, 20, "!fbe6a4", true);
    },
    30,
  );
/** What runs on the screen of a machine, 40 x 40 at `x`, `y`; `f` 0..3 moves it. */
const running = (a: Art, n: number, f: number, x: number, y: number, c: string) => {
  const at = (i: number, j: number, w: number, h: number, k: string) => a.rect(x + i, y + j, w, h, k);
  if (n === 0) {
    // a flame in its box, and letters falling
    for (const [i, j, w, h] of [
      [5, 16, 30, 1],
      [5, 36, 30, 1],
      [5, 16, 1, 21],
      [34, 16, 1, 21],
    ])
      at(i, j, w, h, "!fbf4e6");
    at(15, 4, 10, 8, "#a04a4b");
    at(13 + (f % 2) * 8, 28, 4, 5, "!ffe2a0");
    for (let k = 0; k < 4; k++) at(9 + k * 7, 18 + ((k * 5 + f * 4) % 16), 2, 3, "!f08bb0");
  } else if (n === 1) {
    // towers, and the raven between them
    for (let k = 0; k < 2; k++) {
      const i = 34 - ((f * 6 + k * 24) % 48);
      if (i < 0 || i > 32) continue;
      at(i, 0, 8, 10 + k * 5, "#8d86ab");
      at(i, 26 + k * 5, 8, 14 - k * 5, "#8d86ab");
    }
    at(10, 17 + (f % 2), 8, 4, "#0c0d20");
    at(17, 17 + (f % 2), 3, 2, "!ffe2a0");
    at(8, f % 2 ? 14 : 20, 6, 3, "#0c0d20");
  } else if (n === 2) {
    // roofs, and the fox above the gap
    at(0, 28, 14 - f * 2, 12, "#8d86ab");
    at(26 - f * 2, 25, 14 + f * 2, 15, "#8d86ab");
    at(12, 14 + Math.abs(f - 1) * 3, 10, 4, "#c97468");
    at(21, 12 + Math.abs(f - 1) * 3, 4, 4, "#c97468");
  } else if (n === 3) {
    // floors, one on the other
    for (let k = 0; k < 4; k++) at(12 + (k % 2), 34 - k * 6, 18 - k, 5, k % 2 ? "#8d86ab" : c);
    at(4 + f * 5, 6, 15, 5, "!fbf4e6");
  } else {
    // the tram goes round
    const way = [
      [8, 8],
      [16, 8],
      [24, 8],
      [24, 16],
      [24, 24],
      [16, 24],
      [8, 24],
      [8, 16],
    ];
    for (let k = 0; k < 4; k++)
      at(...(way[(f * 2 + k) % 8] as [number, number]), 6, 6, k === 3 ? "!fbf4e6" : "!f08bb0");
    at(33, 31, 4, 5, "!ffe2a0");
  }
};
/** One machine, 64 x 124. `state` 0 waiting, 1 being played, 2 with a score on it; `f` 0..3 moves the picture. */
export function cabinet(n: number, state: number, f: number): Art {
  const a = new Art(70, 128),
    c = state === 2 ? LAMP : "!8fd6dd";
  a.oval(35, 125, 33, 3, "#1b2140");
  a.poly(
    [
      [10, 10],
      [60, 10],
      [60, 70],
      [66, 82],
      [66, 125],
      [4, 125],
      [4, 82],
      [10, 70],
    ],
    (x, y) => (x < 9 || x > 61 ? SLATE[0] : y > 92 && (x + y) % 14 < 3 ? SLATE[2] : SLATE[1]),
  );
  a.rect(6, 0, 58, 20, INK);
  a.rect(8, 2, 54, 16, state ? c : "#4a5a86");
  a.text(["CALM", "GLIDE", "ROOFS", "TOWER", "TRAM"][n], 35, 0, 20, INK, true);
  a.rect(13, 21, 44, 43, INK);
  a.rect(15, 22, 40, 40, (_, y) => (y % 3 === f % 3 && state === 1 ? "!2f4377" : "#1d2750"));
  running(a, n, f, 15, 22, c);
  a.poly(
    [
      [8, 72],
      [62, 72],
      [66, 84],
      [4, 84],
    ],
    SLATE[2],
  );
  a.rect(18, 66, 3, 11, STONE[3]);
  a.rect(16, 62, 7, 6, STONE[4]);
  for (const [x, q] of [
    [36, LAMP],
    [44, "!8fd6dd"],
    [52, LAMP2],
  ] as const)
    a.rect(x, 75, 5, 4, q);
  a.rect(25, 98, 20, 15, INK);
  a.rect(34, 101, 2, 8, STRAW[3]);
  return a;
}
/** Inside walls: panelling, a rail, a poster or a window in turn. Repeats every 160 px. */
export function wall(h: number): Art {
  const a = new Art(160, h),
    rail = h - 46;
  a.rect(0, 0, 160, h, (x, y) =>
    y > rail
      ? x % 16 === 0
        ? "#39436d"
        : y > h - 5
          ? "#2b3358"
          : "#4b5784"
      : (Math.floor(x / 8) + Math.floor(y / 8)) % 2
        ? "#5d6a97"
        : "#64719d",
  );
  a.rect(0, rail, 160, 3, WOOD[3]);
  a.rect(0, rail + 3, 160, 1, WOOD[0]);
  const y = rail - 62;
  a.rect(16, y, 40, 46, WOOD[1]);
  a.rect(19, y + 3, 34, 40, (i, j) => (i === 35 || j === y + 22 ? WOOD[1] : "#27345f"));
  for (const [i, j] of [
    [24, 8],
    [44, 14],
    [29, 31],
    [48, 34],
  ])
    a.rect(i, y + j, 1, 1, "!fbe6a4");
  if (look.season === "winter") a.rect(19, y + 39, 34, 4, "#e6edf6");
  a.rect(96, y + 4, 34, 42, CREAM[4]);
  a.rect(99, y + 7, 28, 28, SLATE[2]);
  a.rect(104, y + 24, 5, 5, STRAW[3]);
  a.rect(117, y + 24, 5, 5, STRAW[3]);
  a.rect(110, y + 12, 5, 5, CREAM[4]);
  a.line(106, y + 26, 119, y + 26, CREAM[4]);
  a.line(107, y + 23, 112, y + 16, CREAM[4]);
  a.rect(101, y + 39, 24, 2, SLATE[1]);
  return a;
}
export function boards(h: number): Art {
  const a = new Art(160, h);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(Math.sqrt(y / h) * 7),
      edge = Math.floor(Math.sqrt((y + 1) / h) * 7) !== row;
    for (let x = 0; x < 160; x++)
      a.px(
        x,
        y,
        edge
          ? WOOD[0]
          : (x + row * 53) % 80 === 0
            ? WOOD[0]
            : ramp(
                WOOD,
                0.34 + (hash(Math.floor((x + row * 53) / 80) + row * 7) - 0.5) * 0.2 - (y < 5 ? 0.15 : 0),
                x,
                y,
              ),
      );
  }
  return a;
}
export function ceilingLamp(): Art {
  const a = new Art(27, 40);
  a.rect(13, 0, 1, 26, INK);
  a.poly(
    [
      [13, 22],
      [20, 26],
      [26, 34],
      [0, 34],
      [7, 26],
    ],
    SLATE[1],
  );
  a.rect(8, 34, 11, 3, "!fff4cf");
  return a;
}
/** The calendar stop: this month on a big board under a little roof. */
export function planner(): Art {
  const a = new Art(136, 124),
    d = new Date(),
    y = 22,
    first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(),
    days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  for (const x of [16, 114]) a.rect(x, 10, 6, 114, (i) => (i === x ? WOOD[3] : WOOD[1]));
  a.rect(10, y, 116, 82, WOOD[1]);
  a.rect(14, y + 4, 108, 74, CREAM[4]);
  a.rect(14, y + 4, 108, 18, SLATE[0]);
  a.text(d.toLocaleDateString("en", { month: "long" }).toUpperCase(), 68, y + 1, 20, CREAM[4], true);
  for (let k = 0; k < days; k++) {
    const q = first + k,
      x = 20 + (q % 7) * 14,
      v = y + 25 + Math.floor(q / 7) * 9;
    a.rect(x, v, 11, 7, k + 1 === d.getDate() ? LAMP : k + 1 < d.getDate() ? CREAM[2] : CREAM[1]);
  }
  roof(a, 0, 4, 136, 16, 14, SLATE);
  return a;
}

const BONES = ["#a8968c", "#e3d8c2"];
// ---- festivals: something that hangs from the wires, something that stands by the lane
export function hanging(fest: string, k: number): Art | null {
  const a = new Art(16, 22),
    c = ["!f7cf6b", "!e0607c", "!8fd6dd"][k % 3];
  if (fest === "christmas") {
    a.rect(7, 0, 2, 4, INK);
    a.oval(8, 9, 5, 5, (x, y) => (x < 7 && y < 8 ? "!fffaf0" : c));
    return a;
  }
  if (fest === "diwali") {
    a.rect(7, 0, 1, 4, INK);
    a.poly(
      [
        [8, 3],
        [15, 9],
        [8, 15],
        [1, 9],
      ],
      (x, y) => (Math.abs(x - 8) + Math.abs(y - 9) < 4 ? "!fff4cf" : c),
    );
    for (const x of [4, 8, 11]) a.rect(x, 14, 1, 7, STRAW[2]);
    return a;
  }
  if (fest === "eid") {
    a.rect(7, 0, 2, 3, STRAW[2]);
    a.poly(
      [
        [8, 2],
        [13, 8],
        [3, 8],
      ],
      STRAW[1],
    );
    a.rect(3, 8, 10, 9, (x) => (x % 3 === 0 ? STRAW[1] : k % 2 ? "!fbe6a4" : "!8fd6dd"));
    a.poly(
      [
        [2, 17],
        [14, 17],
        [11, 21],
        [5, 21],
      ],
      STRAW[1],
    );
    return a;
  }
  if (fest === "halloween") {
    a.rect(7, 0, 1, 6, "#0b0810");
    if (k % 3 === 0) {
      a.oval(8, 11, 6, 6, (x) => (x > 9 ? BONES[0] : BONES[1]));
      a.rect(5, 15, 6, 4, BONES[0]);
      a.rect(4, 10, 3, 3, "#0b0810");
      a.rect(9, 10, 3, 3, "#0b0810");
      a.rect(5, 11, 1, 1, LAMP);
      a.rect(10, 11, 1, 1, LAMP);
      for (const x of [6, 8, 10]) a.rect(x, 17, 1, 2, "#0b0810");
    } // a skull
    else if (k % 3 === 1) {
      a.poly(
        [
          [8, 6],
          [13, 9],
          [10, 20],
          [8, 17],
          [6, 20],
          [3, 9],
        ],
        DEAD[1],
      );
      a.rect(7, 16, 1, 1, LAMP);
      a.rect(9, 16, 1, 1, LAMP);
    } // a bat asleep
    else {
      a.oval(8, 12, 7, 6, (x) => (x % 4 === 0 ? DEAD[1] : DEAD[3]));
      a.poly(
        [
          [3, 9],
          [7, 11],
          [4, 12],
        ],
        LAMP,
      );
      a.poly(
        [
          [13, 9],
          [9, 11],
          [12, 12],
        ],
        LAMP,
      );
      for (let x = 4; x < 12; x++) a.rect(x, 14 + (x % 2), 1, 2, LAMP);
    }
    return a;
  }
  if (fest === "holi" || fest === "newyear") {
    a.poly(
      [
        [2, 0],
        [14, 0],
        [8, 12],
      ],
      [STRAW[3], "#a83a63", "#5f8fa8", "#8f6fa3"][k % 4],
    );
    return a;
  }
  return null;
}
export function standing(fest: string, k: number): Art | null {
  if (fest === "christmas") {
    if (k % 3 === 0) {
      const a = tree(74, 0);
      for (let i = 0; i < 26; i++) {
        const y = 10 + hash(i + k) * 54,
          x = a.w / 2 + (hash(i * 3 + k) - 0.5) * y * 0.42;
        a.rect(x, y, 2, 2, ["!f7cf6b", "!e0607c", "!8fd6dd"][i % 3]);
      }
      a.rect(a.w / 2 - 1, 0, 3, 7, "!fff4cf");
      a.rect(a.w / 2 - 3, 2, 7, 3, "!fff4cf");
      return a;
    }
    const a = new Art(30, 16);
    for (const [x, w, h, c] of [
      [0, 14, 11, "#a83a63"],
      [15, 13, 15, SLATE[2]],
    ] as const) {
      a.rect(x, 16 - h, w, h, c);
      a.rect(x + w / 2 - 1, 16 - h, 2, h, STRAW[3]);
      a.rect(x, 16 - h + 3, w, 2, STRAW[3]);
    }
    return a;
  }
  if (fest === "diwali") {
    const a = new Art(13, 13);
    a.poly(
      [
        [0, 7],
        [13, 7],
        [10, 13],
        [3, 13],
      ],
      (_, y) => (y < 9 ? "#b07a58" : "#8a5a44"),
    );
    a.rect(5, 2, 3, 5, LAMP2);
    a.rect(6, 0, 1, 2, LAMP);
    return a;
  }
  if (fest === "eid") {
    const a = new Art(16, 26),
      b = hanging("eid", k)!;
    a.d.set(b.d.subarray(0, 16 * 22 * 4), 16 * 4 * 4);
    return a;
  }
  if (fest === "halloween") {
    if (k % 3 === 0) {
      const a = new Art(26, 32),
        t = k % 2 ? "RIP" : "404";
      a.poly(
        [
          [3, 32],
          [3, 9],
          [8, 2],
          [18, 2],
          [23, 9],
          [23, 32],
        ],
        (x, y) => (x > 19 ? DEAD[2] : hash(x * 3 + y * 7) > 0.9 ? DEAD[2] : DEAD[4]),
      );
      a.text(t, 13, 3, 10, "#0b0810", true);
      a.line(16, 14, 11, 22, DEAD[1]);
      a.line(11, 22, 14, 30, DEAD[1]);
      return a;
    }
    if (k % 3 === 1) {
      const a = new Art(20, 34);
      a.rect(8, 0, 5, 34, (x) => (x > 11 ? DEAD[2] : DEAD[4]));
      a.rect(1, 8, 18, 5, (_, y) => (y > 11 ? DEAD[2] : DEAD[4]));
      return a;
    }
    const a = new Art(24, 20);
    a.rect(11, 0, 3, 5, DEAD[1]);
    a.oval(12, 12, 11, 7.6, (x) => (x % 5 === 0 ? DEAD[1] : DEAD[3]));
    a.poly(
      [
        [4, 7],
        [10, 11],
        [6, 12],
      ],
      LAMP2,
    );
    a.poly(
      [
        [20, 7],
        [14, 11],
        [18, 12],
      ],
      LAMP2,
    );
    for (let x = 5; x < 20; x++) a.rect(x, 14 + (x % 3), 1, 2, LAMP);
    return a;
  }
  if (fest === "holi") {
    const a = new Art(26, 13),
      c = ["#c2517a", "#e2b23c", "#5f8fa8", "#8f6fa3"][k % 4];
    a.poly(
      [
        [13, 0],
        [22, 9],
        [4, 9],
      ],
      c,
    );
    a.rect(2, 9, 22, 3, STONE[2]);
    return a;
  }
  return null;
}
export function bat(f: number): Art {
  const a = new Art(15, 8),
    y = f ? 1 : 5;
  a.poly(
    [
      [7, 3],
      [0, y],
      [3, 6],
      [7, 6],
    ],
    "#241f38",
  );
  a.poly(
    [
      [8, 3],
      [15, y],
      [12, 6],
      [8, 6],
    ],
    "#241f38",
  );
  a.rect(6, 2, 3, 4, "#241f38");
  return a;
}

// ---- things that live here
const SKIN = ["#8a5a44", "#b07a58", "#d3a07a", "#6b4436"],
  SHIRT = [
    ["#7d8fb5", "#5f7097"],
    ["#e2b23c", "#b0862a"],
    ["#f4ead8", "#c9b7ae"],
    ["#5f8fa8", "#446d86"],
    ["#8f6fa3", "#6c5282"],
    ["#33436a", "#26335a"],
  ];
export type Act = "walk" | "stand" | "wave" | "cheer" | "sit" | "phone" | "point";
/** A student facing right. `f` 0..3 moves them, `act` is what they are doing. `h` is their height in px. */
export function person(h: number, f: number, look0: number, act: Act = "walk"): Art {
  const up = Math.round(h * 0.3),
    a = new Art(h * 0.95, h + 2 + up),
    u = h / 32,
    c = h * 0.4,
    [t, td] = SHIRT[look0 % 6],
    sk = SKIN[(look0 * 7) % 4],
    leg = look0 % 2 ? "#33436a" : "#4b3d55",
    w = Math.max(1, Math.round(2.6 * u)),
    sit = act === "sit";
  const lift = act === "cheer" ? (f % 2 ? 4 : 0) : act === "walk" ? (f % 2 ? 0 : -1) : f === 2 ? -0.6 : 0,
    drop = sit ? 7 : 0,
    Y = (y: number) => up + (y - lift + drop) * u,
    R = (x: number, y: number, W: number, k: number, q: string) =>
      a.rect(c + x * u, Y(y), Math.max(1, W * u), Math.max(1, k * u), q),
    arm = (...p: [number, number][]) => {
      for (let i = 1; i < p.length; i++)
        a.line(c + p[i - 1][0] * u, Y(p[i - 1][1]), c + p[i][0] * u, Y(p[i][1]), i === 1 ? t : td, w);
      const [x, y] = p[p.length - 1];
      a.rect(c + (x - 0.6) * u, Y(y - 0.6), 2.6 * u, 2.6 * u, sk);
    };
  a.oval(c, up + h, 7 * u, 1.6 * u, SHADOW);
  if (mood.cursed) {
    // the hooded ones
    const s = Math.sin(f * 1.57) * 1.2;
    a.poly(
      [
        [c - 3 * u, Y(2)],
        [c + 4 * u, Y(2)],
        [c + 7 * u, Y(16)],
        [c + (9 + s) * u, Y(32)],
        [c + 4 * u, Y(30)],
        [c, Y(32)],
        [c - 4 * u, Y(30)],
        [c + (-9 + s) * u, Y(32)],
        [c - 6 * u, Y(14)],
      ],
      (x) => (x < c ? DEAD[1] : DEAD[2]),
    );
    a.oval(c + 0.5 * u, Y(3), 5 * u, 5.4 * u, DEAD[2]);
    a.oval(c + 1.6 * u, Y(4), 3.2 * u, 3.8 * u, "#050308");
    if (f !== 3) for (const x of [0.4, 3]) a.rect(c + x * u, Y(3.4), Math.max(1, u), Math.max(1, u), LAMP);
    a.line(c + 3 * u, Y(14), c + 9 * u, Y(13), DEAD[1], w);
    a.rect(c + 9 * u, Y(9), Math.max(1, 1.6 * u), 5 * u, BONES[1]);
    a.rect(c + 9 * u, Y(6.5 - (f % 2)), Math.max(1, 1.6 * u), 2.4 * u, "!fbe6a4");
    return a;
  }
  if (sit) {
    a.line(c, Y(20), c + 8 * u, Y(20), leg, w);
    a.line(c + 8 * u, Y(20), c + 8 * u, up + 31 * u, leg, w);
    a.rect(c + 7 * u, up + 30 * u, 5 * u, 2 * u, INK);
  } else {
    const s = act === "walk" ? [5, 1, -5, -1][f] : act === "cheer" && f % 2 ? 3 : 1.4,
      by = act === "cheer" ? Y(30) : up + 30 * u;
    a.line(c + 0.5 * u, Y(20), c + (0.5 - s) * u, by, "#26305a", w);
    a.line(c - 1 * u, Y(20), c + (-1 + s) * u, by, leg, w);
    a.rect(c + (s - 1) * u, by, 5 * u, 2 * u, INK);
    a.rect(c + -s * u, by, 5 * u, 2 * u, INK);
  }
  if (act === "walk" || act === "stand" || act === "wave") {
    R(-7, 10, 5, 9, look0 % 3 ? WOOD[2] : SLATE[1]);
    R(-7, 10, 5, 2, look0 % 3 ? WOOD[4] : SLATE[3]);
  } // the backpack
  R(-4, 9, 8, 12, t);
  R(-4, 9, 2, 12, td);
  const n = act === "phone" || sit ? 0.6 : 0;
  R(-3 + n, 1 + n, 7, 8, sk);
  R(-4 + n, -1 + n, 8, 4, "#241f38");
  R(-4 + n, 1 + n, 3, look0 % 2 ? 11 : 5, "#241f38");
  if (f !== 3 || act === "walk") R(2 + n, 4 + n, 1.4, 1.4, INK);
  if (act === "cheer") R(1.6, 6.6, 2, 1.2, "#8f4d6c");
  if (look.season === "winter") {
    R(-4 + n, -2 + n, 8, 4, look0 % 2 ? "#a9b7cf" : ROSE[1]);
    R(-0.8 + n, -4 + n, 2, 2, CREAM[4]);
    R(-4, 8, 8, 2.4, look0 % 2 ? ROSE[2] : STRAW[2]);
  } // a hat and scarf
  if (act === "walk") {
    const s = [5, 1, -5, -1][f];
    arm([0, 11], [s * 0.8, 18]);
  } else if (act === "wave") arm([1, 11], [5.5, 9], [f % 2 ? 9 : 5.5, 1]);
  else if (act === "cheer") {
    arm([1, 11], [6, 6], [f % 2 ? 8 : 6, -2]);
    arm([-2, 11], [-6, 6], [f % 2 ? -8 : -6, -2]);
  } else if (act === "phone") {
    arm([0, 11], [2, 15], [6, 11]);
    R(6.4, 7.6, 2.4, 4, INK);
    R(6.4, 8.4, 1, 2.4, "!8fd6dd");
  } else if (act === "point") arm([1, 11], [9, f % 2 ? 7 : 8]);
  else if (sit) {
    a.poly(
      [
        [c + 5 * u, Y(18)],
        [c + 12 * u, Y(18)],
        [c + 14 * u, Y(11)],
        [c + 13 * u, Y(11)],
        [c + 11 * u, Y(17)],
        [c + 5 * u, Y(17)],
      ],
      SLATE[3],
    );
    a.rect(c + 11.4 * u, Y(12), Math.max(1, u), 4 * u, "!8fd6dd");
    arm([0, 11], [2, 15.5], [f % 2 ? 6 : 7.4, 15.4]);
  } else arm([0, 11], [1, 18]);
  return a;
}
/** A small thought over someone's head: heart, call, code, tune, question. */
export function emote(k: number): Art {
  const a = new Art(15, 15),
    P = [
      [".#.#.", "#####", "#####", ".###.", "..#.."],
      ["..#..", "..#..", "..#..", ".....", "..#.."],
      [".#.#.", "#...#", "#...#", ".#.#.", "....."],
      ["..##.", "..#.#", "..#..", "###..", "##..."],
      [".##..", "...#.", "..#..", ".....", "..#.."],
    ][k % 5],
    c = [ROSE[1], INK, SLATE[1], INK, INK][k % 5];
  a.rect(0, 0, 15, 12, INK);
  a.rect(1, 1, 13, 10, CREAM[4]);
  a.rect(5, 12, 4, 1, INK);
  a.rect(6, 11, 2, 2, CREAM[4]);
  a.rect(6, 13, 2, 1, INK);
  P.forEach((r, y) =>
    [...r].forEach((q, x) => {
      if (q === "#") a.rect(3 + x * (k % 5 === 2 ? 1.9 : 1.8), 2 + y * 1.6, 2, 2, c);
    }),
  );
  return a;
}
/** Paper lantern that rises on Eid and Diwali nights. */
export function skyLantern(): Art {
  const a = new Art(9, 12);
  a.poly(
    [
      [2, 0],
      [7, 0],
      [9, 8],
      [0, 8],
    ],
    (x, y) => (y > 5 ? "!fffaf0" : x % 3 ? "!f7cf6b" : "!e0607c"),
  );
  a.rect(3, 9, 3, 2, "!fbe6a4");
  return a;
}
/** Christmas Eve: the club's ravens pull it. */
export function sleigh(): Art {
  const a = new Art(34, 22);
  a.poly(
    [
      [2, 7],
      [7, 6],
      [9, 12],
      [25, 12],
      [28, 5],
      [31, 6],
      [28, 17],
      [6, 17],
    ],
    (_, y) => (y < 9 ? "#c04a76" : "#8f2f52"),
  );
  a.rect(5, 19, 24, 1, STRAW[2]);
  a.line(29, 19, 33, 16, STRAW[2]);
  a.rect(9, 17, 1, 2, STRAW[1]);
  a.rect(24, 17, 1, 2, STRAW[1]);
  a.oval(14, 7, 6, 6, WOOD[2]);
  a.rect(11, 1, 5, 2, STRAW[3]);
  a.rect(19, 5, 6, 7, SLATE[2]);
  a.rect(21, 5, 2, 7, STRAW[3]);
  return a;
}
export function sheep(h: number, head: number): Art {
  const w = h * 1.7,
    a = new Art(w, h + 1);
  if (h < 5) {
    a.rect(1, 0, w - 2, h - 1, CREAM[4]);
    a.rect(w - 2, 1, 2, 2, INK);
    return a;
  }
  for (const x of [0.22, 0.36, 0.62, 0.74]) a.rect(w * x, h * 0.66, Math.max(1, h * 0.1), h * 0.34, INK);
  a.oval(w * 0.46, h * 0.44, w * 0.38, h * 0.36, (x, y) =>
    hash((x >> 1) * 7 + (y >> 1) * 31) > 0.7 ? CREAM[2] : y > h * 0.6 ? CREAM[1] : CREAM[4],
  );
  a.oval(w * 0.86, h * (head ? 0.72 : 0.36), w * 0.12, h * 0.2, INK);
  return a;
}
/** A row of solar panels on legs. */
export function solar(h: number): Art {
  const w = h * 1.9,
    a = new Art(w, h + 1),
    t = h * 0.62;
  for (const x of [0.2, 0.76]) a.rect(w * x, t * 0.8, Math.max(1, h * 0.07), h - t * 0.8, STONE[1]);
  a.poly(
    [
      [w * 0.2, 0],
      [w - 1, 0],
      [w * 0.82, t],
      [0, t],
    ],
    (x, y) => {
      const u = x + (y * w * 0.2) / t;
      return h > 9 && (y % Math.max(3, Math.round(t / 3)) === 0 || Math.round(u) % Math.max(4, Math.round(w / 6)) === 0)
        ? STONE[3]
        : u + y * 2 < w * 0.55
          ? "#4a6a9c"
          : "#2f4675";
    },
  );
  return a;
}
/** A wind turbine, `f` 0..11 through a third of a turn. */
export function turbine(h: number, f: number): Art {
  const a = new Art(h * 0.84, h + 2),
    c = h * 0.42,
    y = h * 0.4,
    r = h * 0.38,
    n = Math.max(1, Math.round(h * 0.028));
  shade(a, c, h, h * 0.1);
  a.poly(
    [
      [c - n * 0.6, y],
      [c + n * 0.8, y],
      [c + n * 1.6, h],
      [c - n * 1.4, h],
    ],
    (x) => (x < c + 0.5 ? CREAM[4] : STONE[3]),
  );
  for (let k = 0; k < 3; k++) {
    const t = ((k + f / 12) * Math.PI * 2) / 3,
      X = Math.cos(t),
      Y = Math.sin(t),
      w = h * 0.045;
    a.poly(
      [
        [c, y],
        [c + X * r * 0.3 - Y * w, y + Y * r * 0.3 + X * w],
        [c + X * r, y + Y * r],
        [c + X * r * 0.2, y + Y * r * 0.2],
      ],
      CREAM[4],
    );
    a.line(c, y, c + X * r, y + Y * r, STONE[3]);
  }
  a.rect(c - n, y - n, n * 2 + 1, n * 2, STONE[1]);
  a.rect(c, y - n - 1, 1, 1, "!8fd6dd");
  return a;
}
/** A radio mast with a light on top. */
export function mast(h: number): Art {
  const a = new Art(h * 0.24, h + 2),
    c = h * 0.12;
  for (let y = 4; y < h; y++) {
    const s = (y / h) * h * 0.09;
    a.px(c - s, y, STONE[2]);
    a.px(c + s, y, STONE[0]);
    if (y % Math.max(4, Math.round(h / 9)) === 0) a.rect(c - s, y, s * 2, 1, STONE[1]);
  }
  a.rect(c, 1, 1, h * 0.12, STONE[1]);
  a.rect(c - 1, 0, 2, 2, LAMP2);
  if (h > 26) a.oval(c + h * 0.05, h * 0.3, h * 0.05, h * 0.05, CREAM[4]);
  return a;
}
/** A delivery drone, `f` 0 or 1 for the blades. */
export function drone(f: number): Art {
  const a = new Art(23, 13);
  a.rect(3, 3, 17, 1, INK);
  for (const x of [0, 14]) {
    a.rect(x + (f ? 2 : 0), 1, f ? 5 : 9, 1, STONE[3]);
    a.rect(x + 4, 2, 1, 2, INK);
  }
  a.rect(8, 3, 7, 4, SLATE[1]);
  a.rect(8, 3, 7, 1, SLATE[3]);
  a.rect(10, 5, 2, 1, "!8fd6dd");
  a.rect(9, 7, 5, 5, CREAM[3]);
  a.rect(11, 7, 1, 5, STRAW[2]);
  return a;
}
/** A server cabinet that hums by the lane. */
export function rack(): Art {
  const a = new Art(28, 50);
  a.rect(0, 0, 28, 50, SLATE[0]);
  a.rect(0, 0, 28, 2, SLATE[3]);
  a.rect(3, 4, 22, 42, "#1d2750");
  for (let k = 0; k < 7; k++) {
    a.rect(4, 5 + k * 6, 20, 4, SLATE[1]);
    a.rect(5, 6 + k * 6, 7, 1, SLATE[3]);
    for (let q = 0; q < 3; q++)
      if (hash(k * 5 + q) > 0.3) a.rect(15 + q * 3, 6 + k * 6, 2, 2, hash(k + q * 9) > 0.5 ? "!8fd6dd" : LAMP);
  }
  return a;
}
export function boat(h: number, k: number): Art {
  const a = new Art(h * 0.95, h + 1),
    c = h * 0.42;
  a.rect(c, 0, 1, h * 0.8, WOOD[1]);
  a.poly(
    [
      [c + 1, h * 0.06],
      [h * 0.9, h * 0.7],
      [c + 1, h * 0.7],
    ],
    k % 2 ? SLATE[3] : CREAM[4],
  );
  a.poly(
    [
      [c - 1, h * 0.16],
      [c - 1, h * 0.7],
      [h * 0.1, h * 0.7],
    ],
    k % 2 ? CREAM[3] : STRAW[3],
  );
  a.poly(
    [
      [h * 0.02, h * 0.76],
      [h * 0.94, h * 0.76],
      [h * 0.78, h + 1],
      [h * 0.16, h + 1],
    ],
    WOOD[2],
  );
  a.rect(h * 0.02, h * 0.76, h * 0.9, 1, WOOD[4]);
  return a;
}
export function viaduct(): Art {
  const a = new Art(32, 34);
  a.rect(0, 0, 32, 34, (x, y) =>
    y < 2
      ? STONE[4]
      : y > 6 && ((x - 16) / 12) ** 2 + ((Math.min(y, 18) - 18) / 11) ** 2 < 1
        ? undefined
        : y < 4
          ? STONE[2]
          : x < 5 || (y + x) % 5 === 0
            ? STONE[2]
            : STONE[3],
  );
  return a;
}
export function train(): Art {
  // engine on the right
  const a = new Art(134, 13);
  for (let k = 0; k < 6; k++) {
    a.rect(k * 19, 2, 18, 8, (_, y) => (y < 4 ? CREAM[3] : k % 2 ? STONE[1] : SLATE[1]));
    for (let q = 0; q < 4; q++) a.rect(k * 19 + 2 + q * 4, 4, 3, 3, LAMP);
    a.rect(k * 19 + 2, 10, 3, 2, INK);
    a.rect(k * 19 + 12, 10, 3, 2, INK);
    a.rect(k * 19 + 18, 8, 1, 1, INK);
  }
  a.rect(114, 4, 16, 7, INK);
  a.rect(114, 1, 7, 9, SLATE[0]);
  a.rect(116, 3, 3, 3, LAMP);
  a.rect(125, 1, 2, 3, INK);
  a.rect(130, 6, 2, 2, LAMP2);
  for (const x of [115, 121, 126]) a.rect(x, 10, 4, 3, "#171c33");
  return a;
}
export function gull(f: number): Art {
  const a = new Art(7, 4);
  f ? (a.line(0, 0, 3, 2, INK), a.line(3, 2, 6, 0, INK)) : (a.line(0, 3, 3, 1, INK), a.line(3, 1, 6, 3, INK));
  return a;
}
/** The balloon that carries the notice. The cloth below it is a real link in the page. */
export function balloon(w: number): Art {
  const h = Math.round(w * 1.42),
    a = new Art(w, h),
    c = w / 2,
    r = w / 2,
    T = mood.cursed ? [["#2a0c16", "#4a0f1c", "#6d1626", "#8d2230", "#a8323a"], DEAD] : [ROSE, CREAM];
  const half = (y: number) =>
    (y < r ? Math.sqrt(1 - ((y - r) / r) ** 2) : 1 - 0.76 * Math.min(1, (y - r) / (w * 0.62)) ** 1.5) * r;
  for (let y = 0; y < w * 1.12; y++) {
    const s = half(y);
    for (let x = Math.ceil(c - s); x < c + s; x++) {
      const q = Math.asin(Math.max(-1, Math.min(1, (x - c) / s))) / Math.PI + 0.5,
        k = Math.floor(q * 7),
        z = T[k % 2];
      a.px(x, y, ramp(z.slice(1), 0.92 - q * 0.62 - (y / w) * 0.2, x, y));
    }
  }
  a.rect(c - w * 0.13, w * 1.1, w * 0.26, 2, ROSE[0]);
  for (const s of [-1, 1]) a.line(c + s * w * 0.11, w * 1.12, c + s * w * 0.09, h * 0.88, INK);
  a.rect(c - 1, w * 1.14, 2, 2, LAMP2);
  a.rect(c - w * 0.12, h * 0.87, w * 0.24, h * 0.13, (x, y) => ((x + y) % 3 ? WOOD[2] : WOOD[1]));
  a.rect(c - w * 0.14, h * 0.86, w * 0.28, 2, WOOD[4]);
  return a;
}
