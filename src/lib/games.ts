// The five arcade games: rules only, one step is 1/60 of a second. src/story/arcade.ts paints them and keeps the scores.
export const W = 240,
  H = 150;
/** What the player does in one step. `dx`, `dy`: how far a finger moved. `at`: where the picture was tapped. */
export type Input = {
  x: number;
  y: number;
  hit: boolean;
  hold: boolean;
  dx: number;
  dy: number;
  at?: [number, number];
};
export const still = (): Input => ({ x: 0, y: 0, hit: false, hold: false, dx: 0, dy: 0 });

abstract class Game {
  t = 0;
  score = 0;
  over = false;
  seed: number;
  constructor(seed = Math.random() * 1e6) {
    this.seed = Math.floor(seed);
  }
  /** Chance that can be repeated in the tests. */
  rnd(from = 0, to = 1) {
    this.seed = (this.seed * 48271 + 11) % 2147483647;
    return from + (this.seed / 2147483647) * (to - from);
  }
  step(i: Input) {
    if (this.over) return;
    this.t++;
    this.move(i);
  }
  abstract move(i: Input): void;
  /** Plays by itself, for the picture while nobody plays. */
  abstract bot(): Input;
}

/** The raven flies between the towers: hold to rise, let go to sink. */
export class Glide extends Game {
  x = 52;
  y = 60;
  v = 0;
  far = 0;
  gates: { x: number; w: number; top: number; gap: number; flame: number | null; past: boolean }[] = [];
  get speed() {
    return Math.min(2.6, 1.25 + this.t / 5400);
  }
  move(i: Input) {
    this.v = Math.max(-1.9, Math.min(2.1, this.v + (i.hold ? -0.12 : 0.1)));
    this.y += this.v;
    if (this.y < 6) [this.y, this.v] = [6, 0];
    this.far += this.speed;
    for (const g of this.gates) g.x -= this.speed;
    this.gates = this.gates.filter((g) => g.x > -60);
    const last = this.gates.at(-1);
    if (!last || last.x < W - 78) {
      const gap = Math.max(46, 68 - this.t / 260),
        from = last ? last.top : 45;
      this.gates.push({
        x: last ? last.x + this.rnd(96, 118) : W + 40,
        w: Math.round(this.rnd(24, 36)),
        top: Math.max(14, Math.min(H - gap - 16, from + this.rnd(-42, 42))),
        gap,
        flame: this.rnd(0.24, 0.76),
        past: false,
      });
    }
    for (const g of this.gates) {
      if (g.x < this.x + 9 && g.x + g.w > this.x - 8) {
        if (this.y - 5 < g.top || this.y + 6 > g.top + g.gap) this.over = true;
        if (
          g.flame !== null &&
          Math.abs(g.x + g.w / 2 - this.x) < 9 &&
          Math.abs(g.top + g.gap * g.flame - this.y) < 11
        ) {
          g.flame = null;
          this.score += 5;
        }
      }
      if (!g.past && g.x + g.w < this.x) {
        g.past = true;
        this.score += 10;
      }
    }
    if (this.y > H - 6) this.over = true;
  }
  bot() {
    const g = this.gates.find((g) => g.x + g.w > this.x - 8),
      want = g ? g.top + g.gap * 0.5 : 70;
    return { ...still(), hold: this.y + this.v * 9 > want };
  }
}

/** The fox runs over the roofs: jump the gaps and the letters. */
export class Roofs extends Game {
  x = 62;
  y = 100;
  v = 0;
  far = 0;
  down = true;
  roofs: { x: number; w: number; y: number; k: number; junk: number | null }[] = [
    { x: -20, w: 300, y: 100, k: 1, junk: null },
  ];
  get speed() {
    return Math.min(3.5, 1.7 + this.t / 3600);
  }
  under(x: number) {
    return this.roofs.find((r) => x > r.x && x < r.x + r.w);
  }
  move(i: Input) {
    const s = this.speed;
    this.far += s;
    for (const r of this.roofs) r.x -= s;
    this.roofs = this.roofs.filter((r) => r.x + r.w > -20);
    const last = this.roofs.at(-1)!;
    if (last.x + last.w < W + 60) {
      const w = this.rnd(90, 190);
      this.roofs.push({
        x: last.x + last.w + s * this.rnd(12, 22),
        w,
        y: Math.max(72, Math.min(124, last.y + this.rnd(-20, 24))),
        k: Math.floor(this.rnd(2, 999)),
        junk: w > 120 && this.rnd() > 0.45 ? w * this.rnd(0.45, 0.65) : null,
      });
    }
    if (i.hit && this.down) {
      this.v = -3.3;
      this.down = false;
    }
    if (!this.down) this.v += i.hold && this.v < 0 ? 0.13 : 0.26;
    const was = this.y;
    this.y += this.v;
    // it stands on the paws it has over a roof
    const r = this.under(this.x + 8) ?? this.under(this.x - 8);
    if (r && this.v >= 0 && was <= r.y + 5 && this.y >= r.y - (this.down ? 3 : 0)) {
      this.y = r.y;
      this.v = 0;
      this.down = true;
    } else if (this.down) this.down = false;
    if (r && this.y > r.y + 6) this.over = true; // against the wall
    if (this.y > H + 20) this.over = true;
    for (const q of this.roofs)
      if (q.junk !== null && Math.abs(q.x + q.junk - this.x) < 13 && this.y > q.y - 11 && this.y <= q.y + 2)
        this.over = true;
    this.score = Math.floor(this.far / 12);
  }
  bot() {
    const r = this.under(this.x),
      edge = r ? r.x + r.w - this.x : 99,
      junk = this.roofs.find((q) => q.junk !== null && q.x + q.junk > this.x + 8),
      near = junk ? junk.x + junk.junk! - this.x : 999;
    return {
      ...still(),
      hit: this.down && (edge < this.speed * 4 + 4 || near < 16 + this.speed * 8),
      hold: true,
    };
  }
}

/** One floor on the other: what hangs over is cut off. */
export class Tower extends Game {
  floors: { x: number; w: number; even: boolean }[] = [{ x: 78, w: 84, even: false }];
  now = { x: 0, w: 84, dir: 1 };
  drop: { x: number; w: number; y: number; v: number } | null = null; // the piece that was cut
  run = 0; // how many fitted exactly, one after the other
  get speed() {
    return Math.min(3.4, 1.1 + this.floors.length * 0.05);
  }
  move(i: Input) {
    const n = this.now,
      top = this.floors.at(-1)!;
    n.x += n.dir * this.speed;
    if (n.x < 4 || n.x + n.w > W - 4) n.dir = n.x < 4 ? 1 : -1;
    if (this.drop) this.drop.y += this.drop.v += 0.25;
    if (!i.hit) return;
    const off = n.x - top.x;
    if (Math.abs(off) <= 2) {
      this.run++;
      const w = Math.min(84, top.w + (this.run > 2 ? 6 : 0));
      this.floors.push({ x: Math.max(4, top.x - (w - top.w) / 2), w, even: true });
    } else {
      this.run = 0;
      const x = Math.max(n.x, top.x),
        w = Math.min(n.x + n.w, top.x + top.w) - x;
      if (w < 3) {
        this.drop = { x: n.x, w: n.w, y: 0, v: 0 };
        this.over = true;
        return;
      }
      this.floors.push({ x, w, even: false });
      this.drop = { x: off > 0 ? x + w : n.x, w: n.w - w, y: 0, v: 0 };
    }
    this.score++;
    const l = this.floors.at(-1)!;
    this.now = { x: this.score % 2 ? W - 4 - l.w : 4, w: l.w, dir: this.score % 2 ? -1 : 1 };
  }
  slack = 3;
  bot() {
    const off = Math.abs(this.now.x - this.floors.at(-1)!.x),
      hit = off <= this.slack;
    if (hit) this.slack = this.rnd() > 0.6 ? 1.8 : this.rnd(2, 8);
    return { ...still(), hit };
  }
}

/** The last tram: everybody who gets in makes it longer. */
export class Tram extends Game {
  static cols = 20;
  static rows = 11;
  dir: [number, number] = [1, 0];
  next: [number, number][] = [];
  cars: [number, number][] = [
    [6, 5],
    [5, 5],
    [4, 5],
  ];
  guest: [number, number] = [13, 5];
  junk: [number, number][] = [];
  got = 0; // step in which somebody got in
  get pace() {
    return Math.max(5, 10 - Math.floor(this.score / 5));
  }
  taken(x: number, y: number, tail = 0) {
    return (
      this.junk.some((c) => c[0] === x && c[1] === y) ||
      this.cars.slice(0, this.cars.length - tail).some((c) => c[0] === x && c[1] === y)
    );
  }
  free(): [number, number] {
    for (;;) {
      const x = Math.floor(this.rnd(0, Tram.cols)),
        y = Math.floor(this.rnd(0, Tram.rows)),
        [hx, hy] = this.cars[0];
      if (!this.taken(x, y) && (x !== this.guest[0] || y !== this.guest[1]) && Math.abs(x - hx) + Math.abs(y - hy) > 4)
        return [x, y];
    }
  }
  move(i: Input) {
    const turn: [number, number] = i.x ? [i.x, 0] : [0, i.y],
      from = this.next.at(-1) ?? this.dir;
    if ((turn[0] || turn[1]) && this.next.length < 2 && turn[0] !== -from[0] && turn[1] !== -from[1])
      if (turn[0] !== from[0] || turn[1] !== from[1]) this.next.push(turn);
    if (this.t % this.pace) return;
    this.dir = this.next.shift() ?? this.dir;
    const x = (this.cars[0][0] + this.dir[0] + Tram.cols) % Tram.cols,
      y = (this.cars[0][1] + this.dir[1] + Tram.rows) % Tram.rows;
    if (this.taken(x, y, 1)) {
      this.over = true;
      return;
    }
    this.cars.unshift([x, y]);
    if (x === this.guest[0] && y === this.guest[1]) {
      this.score++;
      this.got = this.t;
      this.guest = this.free();
      if (this.score % 3 === 0) this.junk.push(this.free());
    } else this.cars.pop();
  }
  bot() {
    // the shortest way to the guest, over the edges too; without one, any way that is free
    const key = (x: number, y: number) => y * Tram.cols + x,
      seen = new Set([key(...this.cars[0])]),
      list: { at: [number, number]; first: [number, number] | null }[] = [{ at: this.cars[0], first: null }],
      ways: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
    let any: [number, number] | null = null;
    for (const c of list)
      for (const w of ways) {
        const x = (c.at[0] + w[0] + Tram.cols) % Tram.cols,
          y = (c.at[1] + w[1] + Tram.rows) % Tram.rows;
        if (seen.has(key(x, y)) || this.taken(x, y, 1)) continue;
        seen.add(key(x, y));
        const first = c.first ?? w;
        any ??= first;
        if (x === this.guest[0] && y === this.guest[1]) return { ...still(), x: first[0], y: first[1] };
        list.push({ at: [x, y], first });
      }
    return { ...still(), x: any?.[0] ?? 0, y: any?.[1] ?? 0 };
  }
}

/** What a frightened animal does, and what helps. */
export const SIGNS: [string, string][] = [
  ["It growls.", "Step back"],
  ["It shivers.", "Give light"],
  ["It looks at you.", "Say hello"],
  ["It covers its eyes.", "Wait"],
  ["It sniffs the air.", "Offer bread"],
];
export const BOXED = { x: 60, y: 84, w: 120, h: 60 };
/** Letters have hold of an animal. Dodge them, and find what calms it. */
export class Calm extends Game {
  x = BOXED.x + BOXED.w / 2;
  y = BOXED.y + BOXED.h / 2;
  lives = 3;
  level = 0;
  fear = 2;
  most = 2;
  part: "ask" | "dodge" | "calm" = "ask";
  left = 0; // steps until this part is over
  sign = 0;
  picks: string[] = [];
  pick = 0;
  helped: boolean | null = null;
  safe = 0;
  kind = 0;
  bits: { x: number; y: number; vx: number; vy: number; k: number }[] = [];
  constructor(seed?: number) {
    super(seed);
    this.ask();
  }
  get who() {
    return this.level % 2 ? "wolf" : "fox";
  }
  ask() {
    this.part = "ask";
    this.bits = [];
    const was = this.sign;
    while (this.sign === was) this.sign = Math.floor(this.rnd(0, SIGNS.length));
    const others = SIGNS.map((s) => s[1]).filter((_, i) => i !== this.sign);
    while (others.length > 2) others.splice(Math.floor(this.rnd(0, others.length)), 1);
    others.splice(Math.floor(this.rnd(0, 3)), 0, SIGNS[this.sign][1]);
    this.picks = others;
    this.pick = 1;
  }
  private was = 0;
  move(i: Input) {
    this.safe = Math.max(0, this.safe - 1);
    if (this.part === "ask") {
      if (i.x && !this.was) this.pick = Math.max(0, Math.min(2, this.pick + i.x));
      this.was = i.x;
      if (i.at) this.pick = Math.max(0, Math.min(2, Math.floor(i.at[0] / (W / 3))));
      if (!i.hit || this.t < 12) return;
      this.helped = this.picks[this.pick] === SIGNS[this.sign][1];
      if (this.helped) {
        this.fear--;
        this.score += 25;
      }
      if (this.fear <= 0) {
        this.part = "calm";
        this.left = 120;
        this.score += 50;
        return;
      }
      this.part = "dodge";
      this.left = 330 + this.level * 30;
      this.kind = Math.floor(this.rnd(0, 3));
      [this.x, this.y] = [BOXED.x + BOXED.w / 2, BOXED.y + BOXED.h / 2];
      return;
    }
    this.left--;
    if (this.part === "calm") {
      if (this.left > 0) return;
      this.level++;
      this.fear = this.most = Math.min(5, 2 + this.level);
      this.helped = null;
      this.ask();
      return;
    }
    const l = Math.hypot(i.x, i.y) || 1;
    this.x = Math.max(BOXED.x + 5, Math.min(BOXED.x + BOXED.w - 5, this.x + (i.x / l) * 1.6 + i.dx));
    this.y = Math.max(BOXED.y + 6, Math.min(BOXED.y + BOXED.h - 9, this.y + (i.y / l) * 1.6 + i.dy));
    this.rain();
    for (const b of this.bits) {
      b.x += b.vx;
      b.y += b.vy;
      if (!this.safe && Math.abs(b.x - this.x) < 5 && Math.abs(b.y - this.y) < 6) {
        this.lives--;
        this.safe = 70;
        if (!this.lives) this.over = true;
      }
    }
    this.bits = this.bits.filter(
      (b) => b.x > BOXED.x - 14 && b.x < BOXED.x + BOXED.w + 14 && b.y > 20 && b.y < BOXED.y + BOXED.h + 12,
    );
    if (this.left <= 0) {
      this.score += 10 + this.level * 5;
      this.ask();
    }
  }
  /** Three ways the letters come. */
  private rain() {
    const s = 0.75 + this.level * 0.1,
      t = this.left,
      add = (x: number, y: number, vx: number, vy: number) =>
        this.bits.push({ x, y, vx, vy, k: Math.floor(this.rnd(0, 20)) });
    if (t < 50) return; // the last ones may leave
    if (this.kind === 0 && t % Math.max(9, 17 - this.level * 2) === 0)
      add(this.rnd(BOXED.x + 4, BOXED.x + BOXED.w - 4), BOXED.y - 8, this.rnd(-0.2, 0.2), s * this.rnd(0.8, 1.3));
    if (this.kind === 1 && t % Math.max(44, 66 - this.level * 5) === 0) {
      const side = this.rnd() > 0.5 ? 1 : -1,
        hole = Math.floor(this.rnd(0, 4));
      for (let k = 0; k < 6; k++)
        if (k !== hole && k !== hole + 1)
          add(side > 0 ? BOXED.x - 8 : BOXED.x + BOXED.w + 8, BOXED.y + 6 + k * 10, side * s, 0);
    }
    if (this.kind === 2 && t % Math.max(34, 56 - this.level * 5) === 0) {
      const x = this.rnd(BOXED.x + 20, BOXED.x + BOXED.w - 20),
        a = Math.atan2(this.y - 50, this.x - x);
      for (const d of [-0.5, 0, 0.5]) add(x, 50, Math.cos(a + d) * s * 1.1, Math.sin(a + d) * s * 1.1);
    }
  }
  bot() {
    if (this.part === "ask") {
      // it reads for a while first
      if (this.t % 90 !== 89) return still();
      const want = this.picks.indexOf(SIGNS[this.sign][1]);
      if (want === this.pick || this.rnd() > 0.8) return { ...still(), hit: true };
      return { ...still(), x: Math.sign(want - this.pick) };
    }
    let best = still(),
      least = 1e9;
    for (const x of [0, -1, 1])
      for (const y of [0, -1, 1]) {
        let bad = 0;
        for (const n of [4, 12, 22]) {
          const px = Math.max(BOXED.x + 5, Math.min(BOXED.x + BOXED.w - 5, this.x + x * 1.4 * n)),
            py = Math.max(BOXED.y + 6, Math.min(BOXED.y + BOXED.h - 9, this.y + y * 1.4 * n));
          for (const b of this.bits) bad += 1 / (6 + (b.x + b.vx * n - px) ** 2 + (b.y + b.vy * n - py) ** 2);
          bad += (Math.abs(px - BOXED.x - BOXED.w / 2) + Math.abs(py - BOXED.y - BOXED.h / 2)) * 4e-5;
        }
        if (bad < least) [best, least] = [{ ...still(), x, y }, bad];
      }
    return best;
  }
}

/** The machines, from left to right. */
export const GAMES = [
  {
    id: "calm",
    name: "Calm",
    make: Calm,
    about:
      "Letters have bitten a fox, and now it is afraid of everybody. Dodge them. Then look at it, and do what helps.",
    keys: [
      ["Arrows", "move, choose"],
      ["Space", "do it"],
    ],
    touch: "Drag to move. Tap an answer.",
    unit: "points",
  },
  {
    id: "glide",
    name: "Glide",
    make: Glide,
    about: "Midnight, and the raven is late. Fly between the towers and pick up the flames on the way.",
    keys: [["Space", "hold to rise, let go to sink"]],
    touch: "Hold to rise. Let go to sink.",
    unit: "points",
  },
  {
    id: "roofs",
    name: "Roofs",
    make: Roofs,
    about: "The fox is home again, and it does not take the street. The city gets faster and the gaps get wider.",
    keys: [["Space", "jump, hold to jump further"]],
    touch: "Tap to jump. Hold to jump further.",
    unit: "metres",
  },
  {
    id: "tower",
    name: "Tower",
    make: Tower,
    about: "Put one floor on the other. What hangs over falls off. Three that fit exactly make the tower wider again.",
    keys: [["Space", "let the floor go"]],
    touch: "Tap to let the floor go.",
    unit: "floors",
  },
  {
    id: "tram",
    name: "Last Tram",
    make: Tram,
    about:
      "Everybody wants to go home, and every guest is one more carriage. Do not drive into yourself, or into the letters.",
    keys: [["Arrows", "steer"]],
    touch: "Swipe to steer.",
    unit: "guests",
  },
] as const;
export type Kind = (typeof GAMES)[number]["id"];
export type Row = { who: string; score: number };
/** A score in its place among the five best. `at`: which place, or -1. */
export const rank = (rows: Row[], row: Row): { rows: Row[]; at: number } => {
  const i = rows.findIndex((r) => row.score > r.score),
    at = i < 0 ? rows.length : i;
  if (row.score <= 0 || at >= 5) return { rows, at: -1 };
  return { rows: [...rows.slice(0, at), row, ...rows.slice(at)].slice(0, 5), at };
};
/** What was kept in this browser, or nothing if it is broken. */
export const boards = (raw: string | null): Record<string, Row[]> => {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? "{}");
  } catch {}
  return Object.fromEntries(
    GAMES.map(({ id }) => {
      const rows = v && typeof v === "object" ? (v as Record<string, unknown>)[id] : null;
      return [
        id,
        (Array.isArray(rows) ? rows : [])
          .filter((r): r is Row => typeof r?.who === "string" && Number.isFinite(r?.score) && r.score > 0)
          .map((r) => ({ who: r.who.slice(0, 10), score: Math.floor(r.score) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 5),
      ];
    }),
  );
};
