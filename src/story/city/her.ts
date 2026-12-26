// The raven and the woman are one character. She keeps its blue-black, its yellow scarf and its lantern; her coat is its wings.
import { Art, hash, ramp, type Pt } from "../paint";
import { lantern, ravenPerched } from "../birds";

const F = ["#141830", "#1f2747", "#2f3c66", "#466092", "#7f9cc8"], // feathers
  SKIN = ["#7a4a40", "#a56a55", "#c68a6c"],
  HAIR = ["#0f1124", "#1b1f3c", "#30406e"],
  SCARF = ["#a97a22", "#e2b23c", "#f6d678"],
  COLD = ["!3fbfc6", "!9ff5ee", "!f4fffd"];
/** Every picture is this big; the feet stand at (CX, FOOT). */
export const BOX = { w: 168, h: 116, cx: 84, foot: 110 };
const { cx: CX, foot: FOOT } = BOX,
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  ease = (t: number) => t * t * (3 - 2 * t),
  part = (t: number, a: number, b: number) => ease(Math.max(0, Math.min(1, (t - a) / (b - a)))),
  blend = (a: Pt[], b: Pt[], t: number) => a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t)] as Pt),
  put = (p: Pt[], y = 0) => p.map(([i, j]) => [CX + i, FOOT + j + y] as Pt);

/** A limb of two parts, from a joint, by its two angles (0 hangs down, positive swings forward). Returns its end. */
function limb(
  a: Art,
  x: number,
  y: number,
  l1: number,
  a1: number,
  l2: number,
  a2: number,
  w: number,
  c1: string,
  c2: string,
): Pt {
  const kx = x + Math.sin(a1) * l1,
    ky = y + Math.cos(a1) * l1,
    ex = kx + Math.sin(a2) * l2,
    ey = ky + Math.cos(a2) * l2;
  a.line(x, y, kx, ky, c1, w);
  a.line(kx, ky, ex, ey, c2, w);
  return [ex, ey];
}

export type Pose = { stride: number; pace: number; wind: number; blink: boolean; raise: number };
/** She faces right. `stride` 0..1 is one full step cycle, `pace` 0 stands, 1 walks, 2 runs; `wind` 0..1 loops. */
export function her(o: Pose, into = new Art(BOX.w, BOX.h)): Art {
  const a = into,
    s = o.stride * Math.PI * 2,
    p = Math.min(1, o.pace),
    run = Math.max(0, o.pace - 1),
    breath = o.pace ? 0 : Math.sin(o.wind * Math.PI * 2) > 0.3 ? 1 : 0,
    bob = Math.round(Math.abs(Math.cos(s)) * (1 + run * 1.6) * p) - breath * 0,
    lean = run * 4 + p,
    hipY = FOOT - 29 + bob - run,
    hipX = CX,
    neckX = CX + lean,
    neckY = FOOT - 52 + bob + (breath ? 1 : 0),
    wave = (k: number, amp: number) => Math.sin(o.wind * Math.PI * 2 - k) * amp,
    drag = p * 3 + run * 9; // cloth and hair trail behind
  // legs
  const leg = (ph: number, far: boolean) => {
    const sw = Math.sin(ph) * (0.42 + run * 0.4) * p,
      bend = Math.max(0, Math.cos(ph)) * (0.55 + run * 0.9) * p,
      c = far ? [F[0], "#17142a"] : [F[1], "#2b2140"],
      x = hipX + (far ? 2 : -2) * (1 - p * 0.6) + (far ? 1 : -1),
      [ex, ey] = limb(a, x, hipY, 14, sw, 13, sw - bend, 4, c[0], c[1]);
    const y = Math.min(ey, FOOT - 3);
    a.rect(ex - 1, y, 5, 3, c[1]);
    a.rect(ex + 4, y + 1, 3, 2, c[1]); // boot
  };
  leg(s + Math.PI, true);
  // far arm
  limb(
    a,
    neckX + 2,
    neckY + 6,
    10,
    Math.sin(s) * 0.5 * p + 0.05,
    9,
    Math.sin(s) * 0.6 * p + 0.25 + run * 0.6,
    3,
    F[1],
    F[1],
  );
  // hair behind
  const hair: Pt[] = [
    [neckX - 2, neckY - 13],
    [neckX - 8, neckY - 9],
    [neckX - 9 - drag * 0.3, neckY],
    [neckX - 11 - drag * 0.7 + wave(1, 1.2), neckY + 9 - run * 4],
    [neckX - 13 - drag * 1.3 + wave(2, 2), neckY + 18 - run * 11],
    [neckX - 8 - drag + wave(2, 2), neckY + 16 - run * 9],
    [neckX - 5 - drag * 0.4, neckY + 8],
    [neckX + 1, neckY + 1],
  ];
  a.poly(hair, (x, y) => ((x + y * 0.35 + 60) % 6 < 1.4 ? HAIR[2] : HAIR[1]), true);
  leg(s, false);
  // the coat: wings folded round her, its hem is feathers
  const hem = FOOT - 13 + bob * 0.5,
    back = hipX - 11 - drag * 0.9 + wave(2.4, 1.6),
    front = hipX + 8 + p * Math.max(0, Math.sin(s)) * 4,
    shape: Pt[] = [
      [neckX + 5, neckY + 2],
      [neckX + 7, neckY + 9],
      [hipX + 5 + lean * 0.4, hipY - 6],
      [front, hem - 6],
    ];
  for (let k = 0; k <= 5; k++) {
    const x = mix(front, back, k / 5),
      y = hem - 6 - (k / 5) * run * 5;
    shape.push(
      [x + 0.5, y + (k % 2 ? 1 : 0)],
      [mix(front, back, Math.min(1, (k + 0.5) / 5)) - 1, y + 6 + (k === 5 ? 3 : (k * 7) % 4)],
    );
  }
  shape.push([hipX - 6 - drag * 0.3, hipY - 5], [neckX - 7, neckY + 9], [neckX - 5, neckY + 2]);
  a.poly(shape, (x, y) => {
    const u = (x - neckX + (y - neckY) * 0.14 + 40) % 5,
      v = (y - neckY) / 44;
    return y > hipY && u < 1.2 ? F[0] : ramp(F, 0.5 - v * 0.24 + (x - hipX) * 0.012, 0, 0);
  });
  a.line(neckX + 4, neckY + 5, hipX + 5 + lean * 0.3, hem - 8, F[0]); // the opening
  a.rect(hipX - 6 + lean * 0.4, hipY - 8, 12, 2, F[0]);
  a.rect(hipX + 3 + lean * 0.4, hipY - 8, 2, 2, SCARF[1]);
  // head
  const hx = neckX + 1,
    hy = neckY - 7;
  a.rect(hx - 1, hy + 5, 4, 4, SKIN[0]);
  a.oval(hx + 1, hy, 6, 7, (x, y) => (x < hx - 1 || y > hy + 5 ? SKIN[1] : SKIN[2]));
  a.rect(hx + 7, hy + 1, 1, 2, SKIN[2]); // nose
  if (o.blink) a.rect(hx + 3, hy + 1, 3, 1, SKIN[0]);
  else {
    a.rect(hx + 3, hy - 1, 2, 3, "#fdf8ec");
    a.rect(hx + 4, hy - 1, 2, 3, INK);
  }
  a.rect(hx + 3, hy - 3, 4, 1, HAIR[0]);
  a.rect(hx + 4, hy + 4, 2, 1, "#8a4048");
  a.poly(
    [
      [hx - 6, hy + 3],
      [hx - 7, hy - 4],
      [hx - 3, hy - 9],
      [hx + 4, hy - 9],
      [hx + 8, hy - 5],
      [hx + 7, hy - 3],
      [hx + 3, hy - 5],
      [hx - 1, hy - 3],
      [hx - 1, hy + 4],
      [hx - 3, hy + 8],
    ],
    (x, y) => (y < hy - 6 && x > hx - 2 ? HAIR[2] : HAIR[1]),
  );
  a.poly(
    [
      [hx - 5, hy - 3],
      [hx - 12, hy + 1 + wave(0, 1)],
      [hx - 14, hy + 5 + wave(0, 1)],
      [hx - 6, hy + 1],
    ],
    F[4],
  ); // one feather in her hair
  // scarf
  for (let k = 0; k < 5; k++) {
    const x = neckX - 5 - k * (3 + run * 1.4),
      y = neckY + 1 + k * (3.4 - p * 1.2 - run * 1.6) + wave(k * 0.9, 1.6);
    a.rect(x, y, 5, 5, SCARF[k % 2 ? 0 : 1]);
  }
  a.poly(
    [
      [neckX - 6, neckY],
      [neckX + 6, neckY - 1],
      [neckX + 7, neckY + 4],
      [neckX - 5, neckY + 5],
    ],
    (_, y) => SCARF[y < neckY + 1 ? 2 : 1],
  );
  // near arm and the lantern
  const up = o.raise,
    [ex, ey] = limb(
      a,
      neckX - 1,
      neckY + 7,
      10,
      mix(0.35 - Math.sin(s) * 0.22 * p, 2.1, up),
      10,
      mix(1.25, 2.7, up),
      4,
      F[3],
      F[3],
    );
  a.rect(ex, ey, 4, 4, SKIN[2]);
  hang(a, ex + 2, ey + 3, o.wind, 1);
  return a;
}
/** She walks towards you, or away when `back`. Same clock as `her`. */
export function herFacing(o: Pose, back: boolean): Art {
  const a = new Art(BOX.w, BOX.h),
    s = o.stride * Math.PI * 2,
    p = Math.min(1, o.pace),
    bob = Math.round(Math.abs(Math.cos(s)) * p),
    y0 = FOOT - 52 + bob, // the neck
    hip = FOOT - 29 + bob,
    wave = (k: number, amp: number) => Math.round(Math.sin(o.wind * Math.PI * 2 - k) * amp),
    sway = Math.round(Math.sin(s) * 1.4 * p);
  const leg = (d: number) => {
    const up = Math.max(0, Math.sin(s) * d) * 5 * p;
    a.rect(CX + d * 4 - 2, hip, 4, FOOT - hip - 3 - up, F[0]);
    a.rect(CX + d * 4 - 2, FOOT - 14 - up * 0.6, 4, 12 - up * 0.4, "#2b2140");
    a.rect(CX + d * 4 - 3, FOOT - 3 - up, 6, 3, "#17142a");
  };
  leg(-1);
  leg(1);
  const hair = () =>
    a.poly(
      [
        [CX - 7, y0 - 11],
        [CX, y0 - 16],
        [CX + 7, y0 - 11],
        [CX + 8, y0 + 2],
        [CX + 7 + wave(1, 1), y0 + (back ? 16 : 8)],
        [CX + 2, y0 + (back ? 20 : 8)],
        [CX - 4, y0 + (back ? 18 : 8)],
        [CX - 8 + wave(2, 1), y0 + (back ? 14 : 9)],
        [CX - 8, y0 + 1],
      ],
      (x, y) => ((x * 1.0 + 60 + (y > y0 ? wave(1, 1) : 0)) % 5 < 1 ? HAIR[2] : HAIR[1]),
      true,
    );
  if (!back) hair();
  // the coat
  const hem = FOOT - 13 + bob,
    l = CX - 12 - p + sway + wave(2, 1),
    r = CX + 12 + p + sway + wave(3, 1),
    shape: Pt[] = [
      [CX + 6, y0 + 2],
      [CX + 8, y0 + 8],
      [CX + 6, hip - 7],
      [r, hem - 5],
    ];
  for (let k = 0; k <= 6; k++)
    shape.push([mix(r, l, k / 6), hem - 5 + (k % 2)], [mix(r, l, Math.min(1, (k + 0.5) / 6)), hem + 1 + ((k * 7) % 4)]);
  shape.push([CX - 6, hip - 7], [CX - 8, y0 + 8], [CX - 6, y0 + 2]);
  a.poly(shape, (x, y) =>
    y > hip && (x + 60 - sway) % 5 < 1 ? F[0] : ramp(F, 0.47 - ((y - y0) / 44) * 0.22 + (x - CX) * 0.012, 0, 0),
  );
  if (!back) a.line(CX, y0 + 6, CX + sway * 0.6, hem - 5, F[0]);
  a.rect(CX - 6, hip - 8, 12, 2, F[0]);
  if (!back) a.rect(CX - 1, hip - 8, 2, 2, SCARF[1]);
  // arms
  const swing = Math.sin(s) * 2 * p,
    side = back ? -1 : 1; // the lantern stays in the same hand
  a.line(CX - side * 8, y0 + 5, CX - side * 10, y0 + 22 + swing, F[side > 0 ? 1 : 2], 3);
  a.rect(CX - side * 10, y0 + 23 + swing, 3, 3, SKIN[1]);
  a.line(CX + side * 7, y0 + 5, CX + side * 11, y0 + 14, F[3], 3);
  a.line(CX + side * 11, y0 + 14, CX + side * 13, y0 + 21, F[3], 3);
  a.rect(CX + side * 13, y0 + 22, 3, 3, SKIN[2]);
  hang(a, CX + side * 13 + 2, y0 + 25, o.wind, 1);
  // head
  if (back) {
    hair();
    a.poly(
      [
        [CX - 5, y0 - 6],
        [CX - 11, y0 - 1],
        [CX - 12, y0 + 4],
        [CX - 5, y0 - 2],
      ],
      F[4],
    );
  } else {
    a.rect(CX - 2, y0 - 2, 4, 4, SKIN[0]);
    a.oval(CX, y0 - 7, 6.5, 7, (x) => (x < CX - 3 ? SKIN[1] : SKIN[2]));
    for (const d of [-1, 1]) {
      const x = CX + d * 3 - 1;
      if (o.blink) a.rect(x, y0 - 6, 2, 1, SKIN[0]);
      else a.rect(x, y0 - 8, 2, 3, INK);
      if (!o.blink) a.px(x + (d > 0 ? 1 : 0), y0 - 8, "#fdf8ec");
    }
    a.rect(CX - 1, y0 - 3, 2, 1, "#8a4048");
    a.poly(
      [
        [CX - 7, y0 - 3],
        [CX - 8, y0 - 10],
        [CX - 3, y0 - 16],
        [CX + 4, y0 - 16],
        [CX + 8, y0 - 10],
        [CX + 7, y0 - 3],
        [CX + 5, y0 - 9],
        [CX + 1, y0 - 11],
        [CX - 3, y0 - 9],
        [CX - 5, y0 - 8],
      ],
      (_, y) => (y < y0 - 13 ? HAIR[2] : HAIR[1]),
    );
    a.poly(
      [
        [CX - 6, y0 - 8],
        [CX - 12, y0 - 3],
        [CX - 13, y0 + 2],
        [CX - 6, y0 - 4],
      ],
      F[4],
    );
  }
  // scarf
  a.rect(CX - 7, y0, 14, 5, (_, y) => SCARF[y < y0 + 1 ? 2 : y > y0 + 3 ? 0 : 1]);
  for (let k = 0; k < 4; k++) a.rect(CX - 7 + (back ? 9 : 0) - wave(k, 1), y0 + 4 + k * 4, 4, 4, SCARF[k % 2 ? 0 : 1]);
  return a;
}
/** Where the light is in that view. */
export const lightFacing = (back: boolean): Pt => [back ? -13 : 15, -17];
const INK = "#1f1a30";
/** Where the light is, from her feet. */
export const light = (raise: number): Pt => [mix(18, 14, raise), mix(-29, -54, raise)];
const lamps = [0, 1, 2].map((f) => lantern(11, f));
function hang(a: Art, x: number, y: number, t: number, k: number) {
  if (k <= 0) return;
  const l = lamps[Math.floor(t * 6) % 3];
  stamp(a, l, x - l.w / 2, y);
}
function stamp(a: Art, b: Art, x: number, y: number) {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < b.h; j++)
    for (let i = 0; i < b.w; i++) {
      const k = (j * b.w + i) * 4;
      if (b.d[k + 3] && x + i >= 0 && x + i < a.w && y + j >= 0 && y + j < a.h)
        a.d.set(b.d.subarray(k, k + 4), ((y + j) * a.w + x + i) * 4);
    }
}

export const RAVEN = 46;
// outlines with the same points, so one flows into the next: the bird, the bird drawn together, and wings closed round someone standing
const BIRD: Pt[] = [
    [8, -35],
    [15, -33],
    [23, -28],
    [15, -26],
    [14, -18],
    [10, -9],
    [5, -3],
    [0, -1],
    [-4, -2],
    [-12, 0],
    [-19, 1],
    [-20, -3],
    [-11, -15],
    [-6, -24],
    [-1, -31],
    [3, -35],
  ],
  EGG: Pt[] = [
    [1, -32],
    [7, -30],
    [11, -25],
    [13, -19],
    [13, -12],
    [10, -5],
    [5, -1],
    [1, 0],
    [-3, 0],
    [-8, -2],
    [-12, -7],
    [-13, -13],
    [-12, -20],
    [-9, -26],
    [-5, -30],
    [-2, -32],
  ],
  TALL: Pt[] = [
    [2, -70],
    [7, -63],
    [11, -53],
    [13, -42],
    [13, -28],
    [11, -14],
    [6, -3],
    [2, 2],
    [-2, 1],
    [-6, -4],
    [-11, -13],
    [-13, -27],
    [-13, -41],
    [-11, -53],
    [-7, -63],
    [-2, -69],
  ];
/** The closed wings: rows of overlapping feathers that turn round her. Light escapes between them. */
function feathers(a: Art, p: Pt[], turn: number, glow: number) {
  const ys = p.map((q) => q[1]),
    top = Math.min(...ys);
  a.poly(
    p,
    (x, y) => {
      const j = Math.floor((y - top) / 8),
        u = (((x + turn + (j % 2) * 5) % 10) + 10) % 10,
        v = (y - top) % 8,
        tip = v - (6.5 - Math.abs(u - 4.5) * 1.1); // each feather ends in a point
      if (tip > 0 && tip < 1.6)
        return glow > 0.15 + hash(j * 5 + Math.floor((x + turn) / 10)) * 0.8 ? COLD[glow > 0.8 ? 1 : 0] : F[0];
      const side = (x - CX) / 13;
      return F[Math.abs(u - 4.5) < 0.6 ? 3 : side > 0.35 ? 3 : side < -0.45 ? 1 : 2];
    },
    true,
  );
  // feathers stand off the outline
  for (let i = 1; i < p.length; i += 2) {
    const [x, y] = p[i],
      d = x > CX ? 1 : -1;
    a.poly(
      [
        [x - d * 4, y - 5],
        [x + d * 3, y + 3],
        [x - d * 3, y + 4],
      ],
      F[d > 0 ? 3 : 1],
    );
  }
}
/** One wing, feather by feather. `open` 0 closed round her to 1 thrown up and wide; `fold` lets it hang as the back of her coat. */
function wing(a: Art, side: number, open: number, fold: number) {
  const sx = CX + side * 3,
    sy = FOOT - 47,
    lift = open * (1 - fold),
    quill = (ang: number, from: number, len: number, w: number, c: string, edge: string) => {
      const dx = Math.sin(ang) * side,
        dy = -Math.cos(ang),
        at = (r: number, o: number) => [sx + dx * r - dy * o * side, sy + dy * r + dx * o * side] as Pt;
      a.poly(
        [at(from, -w * 0.5), at(len * 0.8, -w * 0.62), at(len, -w * 0.1), at(len * 0.88, w * 0.6), at(from, w * 0.5)],
        c,
      );
      const [x0, y0] = at(from, w * 0.5),
        [x1, y1] = at(len * 0.88, w * 0.55);
      a.line(x0, y0, x1, y1, edge);
    };
  // angles from straight up: open wings reach from high above her down to her hip
  for (const [n, long, w, c] of [
    [10, 1, 7.5, 1],
    [8, 0.66, 7, 2],
    [6, 0.38, 6, 3],
  ] as const)
    for (let i = n - 1; i >= 0; i--) {
      const u = i / (n - 1),
        wide = mix(0.62, 2.45, u),
        shut = mix(2.75, 3.12, u),
        l = mix(38, mix(76, 36, u ** 1.3), lift) * mix(1, 0.86, fold);
      quill(mix(shut, wide, lift), 2, l * long, w, F[Math.max(0, c - (side < 0 ? 1 : 0))], F[c === 3 ? 1 : 0]);
    }
}

/** The change, `t` from 0 (raven) to 1 (woman). The bird draws its wings in, rises inside them, and throws them open. */
export function change(t: number): Art {
  const a = new Art(BOX.w, BOX.h),
    draw = part(t, 0.1, 0.26),
    rise = part(t, 0.24, 0.44),
    open = part(t, 0.46, 0.6),
    fold = part(t, 0.7, 0.92),
    pose: Pose = { stride: 0, pace: 0, wind: (t * 3) % 1, blink: t < 0.62, raise: 1 - part(t, 0.8, 1) };
  const swirl = (behind: boolean) => {
    const life = part(t, 0.12, 0.3) * (1 - part(t, 0.78, 1));
    for (let k = 0; k < 22; k++) {
      const an = k * 2.4 + t * 15,
        d = Math.sin(an) < 0;
      if (d !== behind || hash(k * 3) > life) continue;
      const u = (hash(k) + t * 1.6) % 1,
        r = (15 + 16 * hash(k + 5)) * (0.7 + open * 1.1),
        x = CX + Math.cos(an) * r,
        y = FOOT - 4 - u * 84,
        up = Math.cos(an * 1.3) > 0 ? 1 : -1;
      a.poly(
        [
          [x - 3, y + up],
          [x, y - 2],
          [x + 4, y - up * 2],
          [x, y + 2],
        ],
        F[k % 3 ? 2 : 3],
      );
    }
  };
  if (t < 0.1) {
    const dip = t > 0.04;
    stamp(
      a,
      ravenPerched(RAVEN, { hero: true, dip: dip ? 1 : 0, pose: t > 0.06 ? "stretch" : "" }),
      CX - RAVEN * 0.52,
      FOOT - RAVEN * 0.88,
    );
    hang(a, CX + RAVEN * 0.43, FOOT - RAVEN * 0.6, t * 9, 1);
    return a;
  }
  swirl(true);
  if (t < 0.46) {
    const twist = Math.round(t * 95),
      p = blend(blend(BIRD, EGG, draw), TALL, rise).map(
        ([x, y], i) =>
          [x * (1 - 0.1 * Math.sin(t * 60 + i * 0.4) * rise) + Math.sin(y * 0.08 + t * 40) * 2 * rise, y] as Pt,
      );
    feathers(a, put(p), twist, part(t, 0.16, 0.44));
    if (draw < 0.8) hang(a, CX + mix(20, 4, draw), FOOT - mix(28, 18, draw), t * 9, 1);
  } else {
    if (fold < 0.96) {
      wing(a, -1, open, fold);
      wing(a, 1, open, fold);
    }
    const body = new Art(BOX.w, BOX.h);
    her(pose, body);
    // colour runs up her from the ground; above it she is still a shape of feathers and light
    const up = FOOT + 4 - part(t, 0.5, 0.72) * 84;
    for (let i = 0; i < body.d.length; i += 4) {
      if (!body.d[i + 3] || body.d[i + 3] === 180) continue;
      const y = Math.floor(i / 4 / body.w),
        x = (i / 4) % body.w;
      if (y < up + (hash(Math.floor(x / 2) * 7 + Math.floor(y / 2) * 3) - 0.5) * 7) {
        const e = y > up - 5;
        body.px(x, y, e ? COLD[1] : F[1]);
      }
    }
    stamp(a, body, 0, 0);
    // the closed wings part down the middle and slide off her
    if (open < 0.5)
      for (const side of [-1, 1]) {
        const half = TALL.filter(([x]) => x * side >= -1).map(
          ([x, y]) => [x * (1 - open * 0.5) + side * open * 26, y + open * 16] as Pt,
        );
        feathers(a, put(half), 44, 1 - open);
      }
  }
  swirl(false);
  return a;
}
/** Where the light is during the change, from the feet, and how strong. */
export function changeLight(t: number): [number, number, number] {
  if (t < 0.1) return [20, -20, 1];
  const [x, y] = light(1 - part(t, 0.8, 1)),
    k = part(t, 0.46, 0.56);
  return [mix(4, x, k), mix(-26, y, k), 1 + 1.2 * part(t, 0.2, 0.46) * (1 - part(t, 0.6, 0.85))];
}
