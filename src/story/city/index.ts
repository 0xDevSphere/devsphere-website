// The Lost Commit: the game. Walk the city, find five commits, and the person who lost them.
import { CLOCK, FIELDS, hourNow } from "../light";
import { hash, mood, type Art } from "../paint";
import { beak, idle, lantern, owl, ravenFlying, ravenPerched } from "../birds";
import {
  barn,
  cottage,
  hills,
  mountains,
  streetlamp,
  tree,
  books,
  cloud,
  gull,
  hall,
  hanging,
  look,
  snowy,
  train,
  type Season,
  oak,
  planner,
  repo,
  screen,
  stump,
  workshop,
} from "../world";
import { citizen, FOLK, type Do } from "./folk";
import * as C from "./art";
import * as H from "./her";
import { createStage, WATER, WET, type Look, type Tex } from "./stage";
import * as T from "./words";
import { FILM, left, line, way } from "./film";
import type { Cue, Mood } from "./music";
import type { startTalk } from "./talk";

export type Facts = {
  team: { id: string; name: string; photo: string; group: string }[];
  programs: { id: string; title: string; body: string; points: string[] }[];
  faq: { question: string; answer: string }[];
  voices: { name: string; quote: string }[];
  apply: string;
  season: string;
  fest: string;
};
type Hooks = {
  talk: ReturnType<typeof startTalk>;
  open(id: string): void;
  cue(name: Cue, loud?: number): void;
  mood(m: Mood): void;
  film(t: number | null): number | null;
  caption(line?: { who: string; text: string }): void;
  goal(g: { text: string; n?: number; of?: number; turn: boolean } | null): void;
  prompt(at: { x: number; y: number; name: string } | null): void;
  place(name: string): void;
};
type Thing = {
  x: number;
  y: number;
  w: number;
  tex: Tex;
  look?: Look;
  lamps?: number[][];
  dy?: number;
  key?: number;
  smoke?: number[];
  side?: number;
};
type Spot = { side?: number; x: number; y: number; name: string; zone?: string; off?(): boolean; run(): void };

const KEY = "devsphere-city",
  // three streets, one behind the other; this is where the fronts of each stand
  ROW = [0, 330, 640],
  DEEP = 104, // how deep a street is
  LOW = 0.62, // the camera is low: depth looks shorter than it is
  // alleys to the next street: left and right side
  ALLEYS = [
    [
      [660, 724],
      [1340, 1400],
    ],
    [
      [320, 384],
      [1360, 1424],
    ],
  ],
  PIER = 1930, // the quay ends here until all five commits are back
  END = 2420,
  HOME = { x: 900, y: 62 },
  // the five places to repair: centre and reach. The order is up to the player.
  ZONES: Record<string, [number, number, number]> = {
    workshops: [280, 40, 500],
    archive: [1560, 40, 540],
    oak: [1010, 380, 420],
    arcade: [230, 380, 410],
    crew: [860, 690, 700],
  },
  RIFTS = [104, 530, 648], // where Main Street is gone until the workshops are repaired
  ORDER = ["fork", "commit", "review", "merge"];
export const PLACES: [string, string, number, number][] = [
  ["Workshops and hackathons", "workshops", 300, 40],
  ["Open source and events", "archive", 1500, 40],
  ["Apprenticeship and questions", "oak", 990, 380],
  ["Git arcade", "arcade", 224, 380],
  ["The team, in the valley", "crew", 640, 700],
  ["The pier", "pier", 1900, 700],
];
/** Which street a place belongs to (between two streets: in an alley), and how far it is from the fronts. */
const street = (y: number): [number, number] => {
  for (const k of [0, 1]) {
    const from = ROW[k] + DEEP,
      to = ROW[k + 1] + 12;
    if (y <= from) return [k, y - ROW[k]];
    if (y < to) {
      const u = (y - from) / (to - from);
      return [k + u, DEEP + (12 - DEEP) * u];
    }
  }
  return [2, y - ROW[2]];
};

export async function startCity(canvas: HTMLCanvasElement, facts: Facts, ui: Hooks) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  await document.fonts.load('40px "Jersey 10"', "A");
  mood.cursed = false;
  look.season = facts.season as Season;
  look.fest = facts.fest;
  const made = createStage(canvas, still);
  if (!made) return null;
  const S = made;
  S.fall = facts.season === "winter" ? 2 : 1;
  addEventListener("resize", S.size);
  const { talk } = ui;

  // ---------------------------------------------------------------- what has been done
  let saved: { done: string[]; end: boolean } = { done: [], end: false };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && Array.isArray(v.done))
      saved = { done: Object.keys(ZONES).filter((k) => v.done.includes(k)), end: v.end === true };
  } catch {} // storage blocked or broken: a new game
  const done = new Set(saved.done);
  let ended = saved.end;
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ done: [...done], end: ended }));
    } catch {}
  };

  // ---------------------------------------------------------------- the map
  const things: Thing[] = [],
    walls: [number, number, number, number][][] = [[], []], // of each side // left, top, right, bottom
    spots: Spot[] = [];
  let side = 0; // 0 the city, 1 the valley; first the side being built, then the one she is on
  const stand = (a: Art, x: number, y: number, o: Partial<Thing> & { wall?: number } = {}) => {
    things.push({ x, y, w: a.w, tex: S.upload(a), side, ...o });
    if (o.wall !== undefined) walls[side].push([x + 4, y - o.wall, x + a.w - 4, y + 3]);
  };
  const WORDS = ["GIT", "WEB3", "AI", "BUILD", "CODE", "SHIP", "LEARN"],
    GLOW = ["!ffe2a0", "!9fdfe4", "!f0a3b8"];
  const houses = (from: number, to: number, y: number, seed: number) => {
    for (let x = from, k = seed; to - x > 56; k++) {
      const left = to - x,
        w = left < 122 ? left - 2 : Math.min(left - 64, 62 + Math.round(hash(k * 3.3) * 50)),
        b = C.house(k, w, 2 + Math.floor(hash(k * 7.1) * 2.8), k % 4);
      stand(snowy(b.art), x - 4, y, {
        lamps: b.lamps.map(([i, j]) => [i, j - b.h + 8, 40]),
        key: k,
        smoke: b.chimney && [b.chimney[0], b.chimney[1] - b.h],
      });
      if (k % 2 === 0) {
        const word = WORDS[(k >> 1) % WORDS.length],
          t = C.banner(word, GLOW[(k >> 1) % 3]);
        stand(t, x + w - 9, y + 0.4, { dy: -Math.min(b.h - 40 - t.h * 0.2, 62), lamps: [[12, -70, 40]] });
      }
      x += w + 1;
    }
  };
  const [A, B, Q] = ROW;
  // the first street: what the club does
  const sign = C.sign(40),
    club = C.house(9, sign.w + 12, 2, 2);
  houses(-420, 80, A, 3);
  stand(snowy(workshop(), 4), 90, A, {
    lamps: [
      [84, -34, 50],
      [140, -34, 40],
    ],
  });
  stand(snowy(barn(), 4), 304, A, { lamps: [[109, -30, 66]] });
  houses(530, 830, A, 12);
  stand(club.art, 830, A, { lamps: club.lamps.map(([i, j]) => [i, j - club.h + 8, 40]) });
  stand(sign, 840, A + 0.5, { dy: -club.h + 28, lamps: [0.2, 0.5, 0.8].map((k) => [sign.w * k, -club.h + 8, 56]) });
  houses(838 + club.w, 1290, A, 21);
  stand(snowy(repo(), 3), 1300, A, {
    lamps: [
      [60, -110, 60],
      [130, -110, 60],
      [94, -20, 44],
    ],
  });
  stand(snowy(planner()), 1512, A + 6, { wall: 4, lamps: [[68, -50, 54]] });
  houses(1656, 2300, A, 30);
  // the second street: the oak, and the arcade
  houses(-420, 110, B, 40);
  stand(snowy(hall(), 4), 120, B, {
    lamps: [
      [103, -20, 60],
      [60, -106, 40],
    ],
  });
  houses(340, 652, B, 47);
  stand(snowy(oak(), 4), 880, B + 8, {
    lamps: [
      [116, -56, 40],
      [44, -112, 34],
      [206, -106, 34],
    ],
  });
  stand(snowy(stump()), 1116, B + 14, { wall: 10 });
  stand(books(), 762, B + 12, { wall: 10 });
  stand(screen(), 1212, B + 8, { wall: 6, lamps: [[56, -60, 60]] });
  houses(1410, 2300, B, 60);
  // the third street: the quay, and the people
  houses(-420, 312, Q, 71);
  houses(392, 1352, Q, 80);
  houses(1432, 1900, Q, 95);
  // the people who run the club live in the valley, in club hoods
  const met = new Set<string>(),
    crew = facts.team.map((m, i) => {
      const core = m.group === "core",
        n = facts.team.slice(0, i).filter((o) => o.group === m.group).length;
      return { ...m, core, x: (core ? 460 : 1000) + n * 104, y: Q + 34 + ((n * 23) % 44), k: i };
    });
  for (const m of crew)
    spots.push({
      side: 1,
      x: m.x,
      y: m.y,
      name: m.name,
      run: () => {
        met.add(m.id);
        ui.cue("lamp");
        ui.open(`who-${m.id}`);
      },
    });
  const clear = (x: number, k: number) =>
    ![...(ALLEYS[k] ?? []), ...(ALLEYS[k - 1] ?? [])].some(([a, b]) => x > a - 30 && x < b + 30);
  for (const k of [0, 1, 2])
    for (let x = -400 + k * 50; x < (k === 2 ? 1900 : 2200); x += 176) {
      if (!clear(x, k)) continue;
      stand(C.lampPost(78), x - 8, ROW[k] + 26, {
        wall: 4,
        lamps: [
          [8, -66, 78],
          [8, -4, 44],
        ],
      });
      if (hash(x + k) > 0.5 && k !== 2 && clear(x + 86, k)) {
        stand(snowy(C.plane(58 + hash(x) * 22, x + k)), x + 60, ROW[k] + 24, { wall: 5 });
        if (hash(x * 3 + k) > 0.4) stand(C.bench(), x + 98, ROW[k] + 24, { wall: 6 });
      }
    }
  stand(C.beacon(), 2240, Q + 10, { wall: 8 });
  // the valley: the same places before there was a city
  side = 1;
  const country = (from: number, to: number, y: number, seed: number) => {
    for (let x = from, k = seed; x < to - 50; k++) {
      const home = hash(k * 5.3) > 0.45,
        h = home ? 74 + hash(k) * 30 : 84 + hash(k * 3) * 50,
        a = home ? cottage(h, k % 3) : tree(h, k % 3);
      if (x + a.w > to) break;
      stand(snowy(a, 3), x, y + (home ? 0 : 4), home ? { key: k, smoke: [h * 0.74, -a.h] } : {});
      x += a.w + 6 + hash(k * 7) * 34;
    }
  };
  country(-420, 80, A, 5);
  stand(snowy(workshop(), 4), 90, A);
  stand(snowy(barn(), 4), 304, A);
  country(530, 1290, A, 14);
  stand(snowy(repo(), 3), 1300, A);
  stand(snowy(planner()), 1512, A + 6);
  country(1660, 2300, A, 33);
  country(-420, 110, B, 41);
  stand(snowy(hall(), 4), 120, B);
  country(340, 740, B, 52);
  stand(snowy(oak(), 4), 880, B + 8);
  stand(snowy(stump()), 1116, B + 14);
  stand(books(), 762, B + 12);
  stand(screen(), 1212, B + 8);
  country(1430, 2300, B, 63);
  country(-420, 2300, Q, 75);
  for (const k of [0, 1, 2]) for (let x = -400 + k * 50; x < 2200; x += 176) stand(streetlamp(78), x - 4, ROW[k] + 26);
  stand(C.beacon(), 2240, Q + 10, { wall: 8 });
  const posts = [66, 252, 430].map((x) => ({ x, y: B + 50, on: false }));
  for (const p of posts) stand(streetlamp(62), p.x - 4, p.y);
  side = 0;
  things.sort((a, b) => a.y - b.y);

  // ---------------------------------------------------------------- what can be done there
  const tell = (p: Facts["programs"][number]) => () =>
    talk.say(
      [
        [p.title, p.body],
        [p.title, `${p.points.join(". ")}.`],
      ],
      true,
    );
  const program = (id: string) => facts.programs.find((p) => p.id === id);
  for (const [id, x, y, zone] of [
    ["workshops", 112, 16, "workshops"],
    ["hackathons", 412, 16, "workshops"],
    ["open-source", 1394, 16, "archive"],
    ["talks", 1268, 346, "oak"],
  ] as const) {
    const p = program(id);
    if (p) spots.push({ x, y, name: p.title, zone, run: tell(p) });
  }
  spots.push(
    { x: 1580, y: 18, name: "What’s on", zone: "archive", run: () => ui.open("events") },
    {
      x: 223,
      y: 344,
      name: "Git arcade",
      side: 0,
      run: () => (power() ? ui.open("arcade") : talk.say([T.DARK], true)),
    },
    {
      x: 994,
      y: 348,
      name: "Apprenticeship",
      zone: "oak",
      run: () =>
        talk.say(
          [
            ["Apprenticeship", "Three months of real tasks with a mentor. Fork: any member can apply with one form."],
            ["Apprenticeship", "Commit: tasks matched to what you want to learn. Review: every task earns points."],
          ],
          true,
          () =>
            talk.ask(
              ["Apprenticeship", "Merge: after three months, apply for the core team."],
              [
                ["Apply", facts.apply],
                ["Later", () => talk.close()],
              ],
            ),
        ),
    },
    { x: 1154, y: 356, name: "Ask the owl", zone: "oak", run: () => ask() },
  );
  const power = () => done.has("arcade") || posts.every((p) => p.on);
  for (const p of posts)
    spots.push({
      side: 1,
      x: p.x,
      y: p.y + 6,
      name: "Light",
      off: () => p.on || done.has("arcade"),
      run: () => {
        p.on = true;
        flash = 1;
        ui.cue("lamp");
      },
    });
  const ask = () =>
    talk.ask(
      ["Owl", "Ask me anything."],
      [
        ...facts.faq.map((f) => [f.question, () => talk.say([["Owl", f.answer]], true, ask)] as [string, () => void]),
        ["Nothing now", () => talk.close()],
      ],
    );

  // people. Each keeps to a street; members have something to say
  const wear = facts.season === "winter" ? "snow" : "rain";
  const acts: Do[] = ["walk", "walk", "stand", "phone", "walk", "wave", "walk", "sit"];
  const folk = Array.from({ length: 60 }, (_, k) => {
    const y0 = ROW[k % 3] + 34,
      y1 = ROW[k % 3] + 98;
    return {
      x: -120 + hash(k * 1.7) * 2000,
      y: y0 + hash(k * 2.9) * (y1 - y0),
      v: (hash(k * 4.1) > 0.5 ? 1 : -1) * (12 + hash(k * 9) * 10),
      act: acts[Math.floor(hash(k * 2.3) * acts.length)],
      k,
      t: 0,
      says: "",
    };
  }).filter(
    (f) =>
      Math.hypot(f.x - HOME.x, f.y - HOME.y) > 60 &&
      !walls[side].some((w) => f.x > w[0] - 12 && f.x < w[2] + 12 && f.y > w[1] - 6 && f.y < w[3] + 6),
  );
  facts.voices.forEach((v, i) => {
    const [x, y] = [
      [770, 60],
      [560, 44],
      [700, 380],
      [1190, 420],
      [1700, 60],
      [470, 410],
      [1390, 712],
      [1120, 56],
    ][i % 8];
    folk.push({ x, y, v: 0, act: i % 2 ? "stand" : "wave", k: 50 + i, t: 0, says: v.name });
    spots.push({ x, y: y + 4, name: v.name, run: () => talk.say([[v.name, v.quote]], true) });
  });

  for (const [x, k, line] of T.PLAQUES) {
    stand(C.plaque(), x - 9, ROW[k] + 15);
    spots.push({ side: 0, x, y: ROW[k] + 18, name: "Read", run: () => talk.say([line], true) });
  }
  things.sort((a, b) => a.y - b.y);

  // what is to be found

  const nodes = (
      [
        ["workshops", 590, 72, 0, 0],
        ["workshops", 412, 30, 150, 0],
        ["workshops", 30, 72, 0, 0],
        ["archive", 1250, 76, 0, 0],
        ["archive", 1690, 80, 0, 0],
        ["archive", 1880, 54, 0, 0],
        ["archive", 1250, 76, 0, 1],
        ["archive", 1690, 80, 0, 1],
        ["archive", 1880, 54, 0, 1],
      ] as const
    ).map(([zone, x, y, up, on], i) => ({ zone, x, y, up, on, i, got: false })),
    signs = ORDER.map((s, i) => ({
      s,
      tex: S.upload(C.label(s)),
      torn: S.upload(C.label(["#o?k", "c%m#it", "r&v/ew", "?er#e"][i])),
      x: [1190, 800, 1076, 930][i],
      y: [418, 376, 424, 412][i],
      got: false,
    })),
    bugs = [
      [1330, 84],
      [1640, 60],
      [1820, 80],
      [500, 410],
      [700, 700],
      [1180, 712],
    ].map(([x, y], i) => ({ x, y, hx: x, hy: y, a: i, gone: 0 }));

  // ---------------------------------------------------------------- pictures used many times
  const land = FIELDS[look.season],
    path = look.season === "winter" ? ["#c9d3e2", "#a9b7cf", "#b0c4d4"] : ["#d9c6a8", "#bda488", "#a98f8b"];
  const art = {
    far: S.upload(C.skyline(1024, 120, 0), true),
    mid: S.upload(C.skyline(1024, 128, 1), true),
    pave: S.upload(C.paving(256, 128), true),
    road: S.upload(C.road(256, 34, false), true),
    rails: S.upload(C.road(256, 38, true), true),
    edge: S.upload(C.edge(264), true),
    mountains: S.upload(mountains(150), true),
    hills: S.upload(snowy(hills(110)), true),
    meadow: S.upload(C.meadow(256, 128, land), true),
    lane: S.upload(C.lane(256, 34, path), true),
    bank: S.upload(C.bank(256, land), true),
    towers: S.upload(C.towers(1100, 300), true),
    viaduct: S.upload(C.rail(256), true),
    train: S.upload(train()),
    crossing: S.upload(C.crossing()),
    wire: S.upload(C.wire(176)),
    deck: S.upload(C.deck(280, 66), true),
    near: [0, 1, 2].map((k) => S.upload(C.near(k))),
    tram: S.upload(C.tram()),
    rift: [0, 1, 2, 3, 4, 5].map((k) => S.upload(C.rift(k >> 1, k % 2))),
    shade: S.upload(C.pool(30)),
    cloudA: S.upload(cloud(150, 1)),
    cloudB: S.upload(cloud(96, 7)),
    gull: [0, 1].map((f) => S.upload(gull(f))),
    soul: [0, 1, 2].map((f) => S.upload(lantern(11, f))),
    ring: S.upload(C.ring()),
    node: [0, 1, 2, 3].map((f) => S.upload(C.node(f))),
    bug: [0, 1].map((f) => S.upload(C.bug(f))),
    dot: S.cached("dot", () => {
      const a = C.pool(3);
      a.d.fill(0);
      a.rect(0, 1, 3, 3, "!9ff5ee");
      return a;
    }),
    puff: S.cached("puff", () => {
      const a = C.pool(7);
      a.d.fill(0);
      a.oval(3.5, 2.5, 3, 2.5, "#8d88a8");
      return a;
    }),
    water: S.cached("water", () => {
      const a = C.pool(4);
      a.rect(0, 0, 4, 5, "#1a2148");
      return a;
    }),
  };

  // ---------------------------------------------------------------- the player
  const me = {
    x: HOME.x,
    y: HOME.y,
    vx: 0,
    vy: 0,
    up: 0,
    form: 0,
    goal: 0,
    stride: 0,
    face: 1,
    dir: "side" as "side" | "down" | "up",
    fly: false,
  };
  const heal = new Map<string, number>(); // how far each repaired place reaches now
  let mode: "title" | "film" | "play" | "end" = "title",
    ruin = 1500, // the whole city, before it breaks
    home = 0,
    flash = 0,
    rest = 0, // the lantern needs a moment between flashes
    hurt = 0,
    shake = 0,
    cx = 0,
    deep = 0, // which street the camera looks at
    tramX = 1100,
    lit = 0,
    reel = 0, // the second of the film
    read = false, // the signs at the oak have been read in the valley
    auto: { x: number; y: number; map?: boolean; then?: () => void } | null = null, // where a click or the map sends her
    stuck = 0,
    ping = 0, // the mark where she was sent
    near: Spot | null = null,
    cheer = 0;
  const said = new Set<string>();
  const keys = new Set<string>();
  if (done.size || ended) {
    mode = "play"; // an earlier visit
    ruin = -999;
    me.form = me.goal = 1;
    home = 190;
    for (const z of done) heal.set(z, ZONES[z][2]);
    if (ended) ruin = 4000;
    lit = ended ? 1 : 0;
  }
  const closed = (x: number) => side === 0 && !done.has("workshops") && RIFTS.some((r) => Math.abs(x - r) < 16),
    whole = (x: number, y: number) =>
      (side === 1 && (mode !== "film" || Math.hypot(x - me.x, (y - me.y) * 1.12) < left(reel, S.W / 2))) ||
      Math.hypot(x - HOME.x, (y - HOME.y) * 1.12) < Math.max(ruin, home) - 12 ||
      [...heal].some(([z, r]) => Math.hypot(x - ZONES[z][0], (y - ZONES[z][1]) * 1.12) < r - 12),
    free = (x: number, y: number) => {
      const [k, z] = street(y),
        row = Math.floor(k),
        all = done.size === 5;
      const open =
        k === row
          ? z >= 12 && z <= DEEP && x > -300 && x < (row === 2 ? (all ? END : PIER) : 2180)
          : ALLEYS[row].some(([a, b]) => x > a + 8 && x < b - 8);
      return (
        open &&
        !(k < 1 && z < DEEP + 8 && closed(x)) &&
        !walls[side].some((w) => x > w[0] - 7 && x < w[2] + 7 && y > w[1] && y < w[3])
      );
    };
  /** Can this be used now, on this side? */
  const ready = (s: Spot) =>
    (s.side === undefined || s.side === side) &&
    !s.off?.() &&
    (side === 1 || !s.zone || done.has(s.zone)) &&
    (s.zone || s.name === "Git arcade" || whole(s.x, s.y) || s.x > PIER);
  const restore = (z: string) => {
    if (done.has(z)) return;
    done.add(z);
    heal.set(z, 1);
    save();
    ui.cue("restore");
    cheer = 4;
    shake = 0.5;
    talk.say(T.CLUES[done.size - 1], true);
  };

  /** The one button: talk, open, or flash the lantern. */
  const act = () => {
    if (talk.busy) return talk.press();
    if (mode !== "play" && mode !== "end") return;
    if (near) {
      keys.clear();
      return near.run();
    }
    if (talk.open) return talk.press();
    if (rest <= 0) {
      flash = 1;
      rest = 0.8;
      ui.cue("flash");
      for (const b of bugs) if (!b.gone && Math.hypot(b.x - me.x, b.y - me.y) < 96) b.gone = 1;
    }
  };
  const wing = () => {
    if (mode !== "play" || talk.busy) return;
    me.fly = !me.fly;
    auto = null;
    ui.cue("wing");
  };
  /** Turns the world over: the city on one side, the valley on the other. */
  const turn = () => {
    if (!["play", "film"].includes(mode) || talk.busy || S.turn) return;
    keys.clear();
    S.keep = true;
    S.turn = 0.001;
    if (mode === "play") ui.cue("turn");
  };
  const arrive = () => {
    side = 1 - side;
    root.dataset.side = side ? "valley" : "city";
    where = -1;
    near = null;
    // nobody lands inside a wall
    if (!me.fly) for (let l = 0; l < 160 && !free(me.x, me.y); l += 4) me.x += (l / 4) % 2 ? l : -l;
    if (still) S.turn = 0;
  };
  const root = document.documentElement;
  const begin = () => {
    if (mode !== "title") return;
    if (still) return finish(); // no moving picture for those who asked for none
    mode = root.dataset.mode = "film";
    side = 1;
    root.dataset.side = "valley";
    ruin = -999;
    lit = 1;
    [me.x, me.y] = way(0);
    vx = me.x - 40;
    deep = 2;
  };
  /** The film is over, or was skipped: she stands in the broken city. */
  const finish = () => {
    ui.film(null);
    ui.caption();
    S.turn = 0;
    S.keep = false;
    side = lit = 0;
    root.dataset.side = "city";
    mode = root.dataset.mode = "play";
    ruin = -999;
    home = Math.max(home, 60);
    me.form = me.goal = 1;
    me.fly = false;
    me.up = me.vx = me.vy = 0;
    [me.x, me.y] = [HOME.x, HOME.y];
    where = 0;
    talk.say(T.AFTER, true);
  };
  /** One moment of the film. The music, when it plays, keeps the time. */
  const show = (dt: number) => {
    const was = reel;
    reel = ui.film(reel) ?? reel + dt;
    const past = (t: number) => was < t && reel >= t;
    ui.caption(line(reel));
    const [x, y, up] = way(reel);
    me.vx = dt ? Math.max(-120, Math.min(120, (x - me.x) / dt)) : 0;
    me.vy = 0;
    [me.x, me.y, me.up] = [x, y, up];
    me.fly = up > 0;
    me.face = reel > FILM.turn ? 1 : -1;
    if (past(FILM.push)) shake = 1.8;
    if (reel >= FILM.push) lit = Math.max(0, lit - dt * 1.5);
    if (reel > FILM.spread && reel < FILM.turn) shake = Math.max(shake, 0.12 + ((reel - FILM.spread) / 10) * 0.35);
    if (side && reel >= FILM.turn && !S.turn) turn();
    me.form = me.goal = Math.max(0, Math.min(1, (reel - FILM.change) / (FILM.light - FILM.change)));
    if (past(FILM.light)) [flash, shake] = [1, 0.4];
    if (reel >= FILM.light) home = Math.min(190, home + dt * 120);
    if (reel >= FILM.end) finish();
  };
  /** What to do now, where, and in which of the two worlds. */
  const plan = () => {
    const z = Object.keys(ZONES).find(
        (k) => !done.has(k) && Math.hypot(me.x - ZONES[k][0], me.y - ZONES[k][1]) < ZONES[k][2] * 0.7,
      ),
      id = (z ?? Object.keys(ZONES).find((k) => !done.has(k)) ?? "pier") as keyof typeof T.GOAL,
      close = <P extends { x: number; y: number }>(l: P[]) =>
        l.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0],
      of = <P>(all: P[], got: (p: P) => boolean) => ({ n: all.filter(got).length, of: all.length }),
      words = T.GOAL[id];
    let to: { x: number; y: number },
      need = 0,
      text = words.go,
      count: { n?: number; of?: number } = {};
    if (id === "workshops") {
      const all = nodes.filter((n) => n.zone === id),
        n = all.filter((n) => !n.got).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0],
        way = Math.sign(n.x - me.x);
      to = n;
      count = of(all, (n) => n.got);
      need = +RIFTS.some((r) => (r - me.x) * way > (side ? -26 : 0) && (r - n.x) * way < 0);
      text = need ? T.GOAL.workshops.past : n.up ? T.GOAL.workshops.roof : text;
    } else if (id === "archive") {
      const all = nodes.filter((n) => n.zone === id),
        open = all.filter((n) => !n.got),
        here = open.filter((n) => n.on === side);
      need = here.length ? side : 1 - side;
      to = close(here.length ? here : open);
      count = of(all, (n) => n.got);
    } else if (id === "oak") {
      need = read ? 0 : 1;
      to = read ? signs.find((s) => !s.got)! : { x: 1000, y: B + 70 };
      if (read) count = of(signs, (s) => s.got);
      else text = T.GOAL.oak.read;
    } else if (id === "arcade") {
      need = power() ? 0 : 1;
      to = need ? close(posts.filter((p) => !p.on)) : { x: 223, y: 350 };
      if (need) [text, count] = [T.GOAL.arcade.light, of(posts, (p) => p.on)];
    } else if (id === "crew") {
      const core = crew.filter((m) => m.core);
      need = 1;
      to = close(core.filter((m) => !met.has(m.id)));
      count = of(core, (m) => met.has(m.id));
    } else to = newbie;
    return { id, to, turn: need !== side, text: need === side ? text : words.turn[side], ...count };
  };
  // the last scene
  const newbie = { x: 2356, y: ROW[2] + 50 };
  spots.push({
    side: 0,
    x: newbie.x,
    y: newbie.y,
    name: "Talk",
    run: () => {
      if (ended) return talk.say([["Someone", "I am writing a new guide. The first line says: ask."]], true);
      const question = () =>
        talk.ask(
          ["Raven", "…"],
          [
            [T.ASK[0][0], () => talk.say(T.HARSH, true, question)],
            [T.ASK[1][0], () => talk.say(T.KIND, true, finale)],
          ],
        );
      talk.say(T.MEET, true, question);
    },
  });
  const finale = () => {
    ended = true;
    mode = "end";
    ruin = 20;
    cheer = 9;
    shake = 1;
    save();
    ui.cue("restore");
    talk.say(T.END, true, () => {
      mode = "play";
      ui.open("card");
    });
  };

  // ---------------------------------------------------------------- time
  const step = (dt: number) => {
    S.clock += dt;
    rest -= dt;
    if (S.turn && !S.keep) {
      // the frame that turns away has been kept: now the other side can be drawn
      if (S.turn === 0.001) arrive();
      if (S.turn) S.turn += dt / 2.2;
      if (S.turn >= 1) {
        S.turn = 0;
        if (mode === "play" && side && !said.has("valley")) {
          said.add("valley");
          talk.say([T.VALLEY], true);
        }
      }
    }
    flash = Math.max(0, flash - dt * 1.7);
    shake = Math.max(0, shake - dt);
    hurt = Math.max(0, hurt - dt);
    cheer = Math.max(0, cheer - dt);
    ping = Math.max(0, ping - dt * 2);
    if (ended) {
      ruin = Math.min(4000, ruin + dt * (300 + ruin * 0.8));
      lit = Math.min(1, lit + dt * 0.6);
    }
    for (const [z, r] of heal) heal.set(z, r + (ZONES[z][2] - r) * Math.min(1, dt * 1.6));

    // she changes, walks and flies
    const playing = mode === "play" && !talk.busy && !S.turn && !document.querySelector("dialog[open]");
    if (mode === "play") {
      if (me.fly) me.goal = 0;
      else if (me.up > 0 && me.up < 3 && free(me.x, me.y)) me.goal = 1;
      else if (me.up === 0) me.goal = 1;
    }
    if (mode === "film") {
      /* the film moves her */
    } else if (still) me.form = me.goal;
    else if (me.form !== me.goal) {
      const s = dt / (me.goal ? 0.75 : 0.5);
      me.form = me.goal ? Math.min(1, me.form + s) : Math.max(0, me.form - s);
    }
    let dx = 0,
      dy = 0;
    if (playing) {
      dx = +(keys.has("d") || keys.has("arrowright")) - +(keys.has("a") || keys.has("arrowleft"));
      dy = +(keys.has("s") || keys.has("arrowdown")) - +(keys.has("w") || keys.has("arrowup"));
      if (dx || dy) auto = null;
      if (auto) {
        const l = Math.hypot(auto.x - me.x, auto.y - me.y);
        // there, or something is in the way
        stuck = !me.fly && Math.hypot(me.vx, me.vy) < 12 ? stuck + dt : 0;
        if (l < (me.fly ? 10 : 5) || stuck > 0.5) {
          const { then } = auto;
          auto = null;
          stuck = 0;
          me.fly = false;
          if (l < 40) then?.();
        } else {
          const slow = me.fly ? 60 : 14;
          [dx, dy] = [(auto.x - me.x) / Math.max(l, slow), (auto.y - me.y) / Math.max(l, slow)];
        }
      }
      const l = Math.max(1, Math.hypot(dx, dy));
      dx /= l;
      dy /= l;
    }
    const air = me.form < 0.5,
      landing = !me.fly && me.up > 0,
      over = landing && !free(me.x, me.y),
      pace = air ? (auto ? 420 : 250) : me.form === 1 ? (keys.has("shift") ? 165 : 118) : 40;
    if (over && Math.hypot(dx, dy) < 0.2) {
      dx = me.face * 0.2; // a roof: glide on to the street
      dy = 0.6;
    }
    me.vx += (dx * pace - me.vx) * Math.min(1, dt * 11);
    me.vy += (dy * pace * 0.86 - me.vy) * Math.min(1, dt * 11);
    if (Math.hypot(me.vx, me.vy) < 2) me.vx = me.vy = 0;
    let nx = me.x + me.vx * dt;
    const ny = me.y + me.vy * dt;
    if (air || me.up > 2) {
      if (!auto?.map && me.y < B - 60 && closed(nx) && !closed(me.x)) nx = me.x; // the break reaches up into the sky
      me.x = Math.max(-300, Math.min(ny < ROW[2] ? 2180 : done.size === 5 ? END - 6 : PIER - 6, nx));
      me.y = Math.max(12, Math.min(ROW[2] + DEEP, ny));
    } else {
      if (free(nx, me.y)) me.x = nx;
      if (free(me.x, ny)) me.y = ny;
    }
    if (playing && done.size < 5 && me.y > ROW[2] && me.x > PIER - 60 && !said.has("bridge")) {
      said.add("bridge");
      talk.say([T.SHORT]);
    }
    me.up +=
      ((air && (me.fly || over) ? 92 + 120 * Math.sin((street(me.y)[0] % 1) * Math.PI) : 0) - me.up) *
      Math.min(1, dt * 4);
    if (me.up < 1 && !me.fly) me.up = 0;
    const v = Math.hypot(me.vx, me.vy);
    if (Math.abs(me.vx) > 8) me.face = Math.sign(me.vx);
    if (v > 8) me.dir = Math.abs(me.vx) > Math.abs(me.vy) * 0.8 ? "side" : me.vy > 0 ? "down" : "up";
    const trod = Math.floor(me.stride * 2);
    me.stride = (me.stride + (v * dt) / (v > 140 ? 62 : 44)) % 1;
    if (mode === "film") show(dt);
    else if (me.form === 1 && v > 8 && Math.floor(me.stride * 2) !== trod)
      ui.cue(`step${Math.floor(hash(S.clock) * 4) as 0 | 1 | 2 | 3}`, side ? 0.5 : 0.8);
    ui.mood(
      mode === "film"
        ? {}
        : {
            valley: side || ended ? 0.8 : 0,
            city: side ? 0 : ended ? 0.5 : 0.8,
            broken: side || ended ? 0 : 0.7 * (1 - done.size / 5),
            rain: side || look.season === "winter" ? 0 : 0.32,
          },
    );

    // people go on with their lives where the city is whole
    for (const f of folk) {
      if (!whole(f.x, f.y)) {
        f.t = 0;
        continue;
      }
      f.t += dt;
      if (f.act !== "walk" || f.t < 0.5 || cheer > 0) continue;
      const x = f.x + f.v * dt;
      if (
        x < -280 ||
        x > (f.y > ROW[2] ? PIER - 20 : 2160) ||
        !whole(x + Math.sign(f.v) * 14, f.y) ||
        walls[side].some((w) => x > w[0] - 9 && x < w[2] + 9 && f.y > w[1] - 2 && f.y < w[3] + 2)
      )
        f.v = -f.v;
      else f.x = x;
    }
    // the tram waits for whoever stands on its rails
    if (
      !side &&
      whole(tramX + 150, 402) &&
      whole(tramX, 402) &&
      !(me.up < 20 && Math.abs(me.y - 402) < 20 && me.x > tramX + 120 && me.x < tramX + 215)
    )
      tramX += 62 * dt;
    if (tramX > 2300) tramX = -560;

    if (mode !== "play") return ui.goal(null);
    // places
    for (const z in ZONES)
      if (
        !side &&
        !S.turn &&
        !done.has(z) &&
        !said.has(z) &&
        !talk.open &&
        Math.hypot(me.x - ZONES[z][0], me.y - ZONES[z][1]) < 250
      ) {
        said.add(z);
        talk.say([T.INTRO[z]]);
      }
    const reach = (x: number, y: number, up = 0) => Math.hypot(me.x - x, me.y - y) < 26 && Math.abs(me.up - up) < 84;
    for (const n of nodes)
      if (side === n.on && !n.got && !done.has(n.zone) && reach(n.x, n.y, n.up)) {
        n.got = true;
        ui.cue(`piece${(nodes.filter((o) => o.zone === n.zone && o.got).length % 5) as 0 | 1 | 2 | 3 | 4}`);
        if (nodes.every((o) => o.zone !== n.zone || o.got)) restore(n.zone);
      }
    if (side && !read && Math.hypot(me.x - 1000, me.y - B - 70) < 130) {
      read = true;
      ui.cue("lamp");
    }
    if (!side && !done.has("oak") && read)
      signs.forEach((s, i) => {
        if (s.got || !reach(s.x, s.y)) return;
        if (signs.slice(0, i).every((o) => o.got)) {
          s.got = true;
          ui.cue(`piece${i as 0 | 1 | 2 | 3}`);
          if (i === 3) restore("oak");
        } else if (hurt <= 0) {
          hurt = 1.2;
          signs.forEach((o) => (o.got = false));
          ui.cue("no");
          talk.say([T.WRONG]);
        }
      });
    if (playing && !done.has("crew") && crew.every((m) => !m.core || met.has(m.id))) restore("crew");
    if (!side)
      for (const b of bugs) {
        if (b.gone) {
          b.gone += dt;
          continue;
        }
        const d = Math.hypot(me.x - b.x, me.y - b.y);
        if (whole(b.x, b.y)) b.gone = 1;
        else if (d < 120 && me.up < 20 && me.form === 1 && playing) {
          b.x += ((me.x - b.x) / d) * 46 * dt;
          b.y += ((me.y - b.y) / d) * 46 * dt;
          if (d < 15 && hurt <= 0) {
            hurt = 1;
            shake = 0.3;
            ui.cue("hurt");
            me.vx = ((me.x - b.x) / d) * 420;
            me.vy = ((me.y - b.y) / d) * 420;
            if (!said.has("hurt")) {
              said.add("hurt");
              talk.say([T.HURT]);
            }
          }
        } else {
          b.x = b.hx + Math.sin(S.clock * 0.5 + b.a) * 40;
          b.y = b.hy + Math.cos(S.clock * 0.7 + b.a) * 14;
        }
      }
    todo = ended ? null : plan();
    ui.goal(todo && !talk.open ? todo : null);
    near = null;
    if (playing && me.form === 1) {
      let best = 38;
      for (const s of spots) {
        const d = Math.hypot(me.x - s.x, (me.y - s.y) * 1.2);
        if (d < best && ready(s)) [best, near] = [d, s];
      }
      if (!near)
        for (const f of folk)
          if (!f.says && f.t > 0.5 && Math.hypot(me.x - f.x, me.y - f.y) < 24) {
            const from = ended ? T.AFTERWARDS : T.TALK;
            near = { x: f.x, y: f.y, name: "Talk", run: () => talk.say([from[f.k % from.length]], true) };
            break;
          }
    }
    // a name on the screen when she comes into another street
    const k = Math.round(street(me.y)[0]);
    if (k !== where) {
      where = k;
      ui.place((side ? T.LANES : T.STREETS)[k]);
    }
  };
  let where = -1,
    todo: ReturnType<typeof plan> | null = null;

  // ---------------------------------------------------------------- the picture
  let vx = 0, // the middle of the view
    vs = 0; // how far the picture is lifted, for the words below it
  const hour = Math.max(8, Math.min(17.7, hourNow())),
    sky = CLOCK.filter(([h]) => h <= hour).pop()![1]; // it is never night in the valley
  const frame = (dt: number) => {
    const { W, H: HH, clock } = S,
      title = mode === "title",
      narrow = W < 300;
    // the camera: follows her along the street, and into the next one
    const aim = title
        ? narrow
          ? 840 + sign.w / 2
          : 950
        : me.x + (mode === "film" ? 0 : me.vx * 0.32) + (me.form === 1 ? me.face * 18 : 0),
      ease = vx === 0 ? 1 : Math.min(1, dt * (title ? 1.3 : mode === "film" ? 5 : 3.6)),
      band = document.querySelector<HTMLElement>(mode === "title" ? ".front" : ".talk"),
      lift = band && band.offsetHeight ? band.offsetHeight / S.px : 0;
    vx += (Math.max(-300 + W / 2, Math.min((me.y > ROW[2] ? END + 60 : 2240) - W / 2, aim)) - vx) * ease;
    if (W > 2500) vx = 950;
    deep += (street(title ? 60 : me.y)[0] - deep) * (still ? 1 : Math.min(1, dt * (mode === "film" ? 2.4 : 7)));
    vs += (lift * 0.8 - vs) * (vs === 0 && title ? 1 : Math.min(1, dt * 5));
    cx = vx - W / 2;
    const jolt = still ? 0 : shake * 3,
      jx = Math.sin(clock * 47) * jolt,
      jy = Math.cos(clock * 53) * jolt,
      last = Math.max(0, deep - 1), // the quay sits higher: the canal is in front of it
      floor = Math.round(HH * (narrow ? 0.7 : 0.75) - last * HH * 0.1 - vs * 0.62 + me.up * 0.16 + jy),
      ox = Math.round(cx + jx),
      // places on the street in view, on those behind it (smaller steps, higher up) and on those the camera has passed
      at = (x: number, y: number): [number, number, number] => {
        const [k, z] = street(y),
          d = deep - k;
        return d >= 0
          ? [(x - vx) / (1 + 0.3 * d) + W / 2 - jx, floor + z * LOW - 42 * d, d]
          : [(x - vx) * (1 - 0.5 * d) + W / 2 - jx, floor + z * LOW - d * HH * 0.9, d];
      },
      sx = (x: number) => x - ox,
      warm: number[][] = [],
      lamp = (x: number, y: number) => {
        if (side) return sky.night[0];
        if (!whole(x, y)) return 0;
        return 1;
      },
      alive = mode === "title" || ended ? 1 : 0.35 + done.size * 0.12;
    S.day = side ? sky : null;
    S.fall = facts.season === "winter" ? 2 : side ? 0 : 1;
    S.base = floor;
    S.wet = 1 - Math.min(1, Math.abs(deep - Math.round(deep)) * 4);
    // each layer behind has its own pace
    const pan = vx - 950,
      horizon = floor - 22;
    S.begin(horizon, pan);
    const drift = clock * 2.4;
    for (const [k, x, y] of [
      [0, 60, 250],
      [1, 330, 205],
      [0, 620, 190],
    ] as const) {
      const w = W + 260;
      S.draw(k ? art.cloudB : art.cloudA, ((((x + drift * (1 + k) - pan * 0.05) % w) + w) % w) - 160, horizon - y, {
        fog: 0.5,
      });
    }
    if (side) {
      S.tile(art.mountains, horizon - 146, pan * 0.07 + 420, { fog: 0.45 });
      S.tile(art.mountains, horizon - 108, pan * 0.13, { fog: 0.3 });
      S.tile(art.hills, horizon - 74, pan * 0.26, { fog: 0.16 });
    } else {
      S.tile(art.far, horizon - 150, pan * 0.08 + 200, { fog: 0.6, on: alive });
      S.tile(art.towers, horizon - 300, pan * 0.16 + 420, { fog: 0.42, on: alive });
      S.tile(art.far, horizon - 112, pan * 0.24, { fog: 0.44, on: alive });
      S.tile(art.mid, horizon - 128, pan * 0.34, { fog: 0.24, on: alive });
    }
    S.tile(art.viaduct, horizon - 82, pan * 0.48, { fog: 0.16 });
    S.draw(
      art.train,
      ((clock * 80 * (side || alive > 0.9 ? 1 : 0) - pan * 0.48) % (W + 900)) - 400,
      horizon - 82 - art.train.h + 3,
      { fog: 0.16, on: 1 },
    );

    // everything that stands, from far to near
    const list: [number, () => void][] = [];
    const add = (y: number, f: () => void, z = 0) => {
      const [k, l] = street(y);
      list.push([k * 1000 + l + z, f]);
    };
    // the ground of each street
    for (const k of [0, 1, 2]) {
      const d = deep - k;
      if (d > 2.2 || d <= -1) continue;
      list.push([
        k * 1000 - 500,
        () => {
          const y = d >= 0 ? floor - 42 * d : floor - d * HH * 0.9,
            by = Math.round((vx - 950) / (d >= 0 ? 1 + 0.3 * d : 1 - 0.5 * d)) - Math.round(W / 2),
            here = Math.abs(d) < 0.5,
            o: Look = {
              fog: side ? Math.max(0, 0.2 * d) : here ? WET : Math.max(WET, 0.2 * d),
              bright: d < 0 ? 1 + d * 0.6 : 1,
            };
          for (let g = 0; g < HH - y; g += 128) S.tile(side ? art.meadow : art.pave, y - 1 + g, by + g * 0.5, o);
          if (k < 2 || side) S.tile(side ? art.lane : k === 1 ? art.rails : art.road, y + 26, by, o);
          if (!side) for (const [a] of ALLEYS[k] ?? []) S.draw(art.crossing, at(a, ROW[k])[0], y + 14, o);
          if (k === 2) {
            const shore = y + DEEP * LOW + 5;
            for (let g = shore; g < HH; g += 5) S.tile(art.water, g, 0, { fog: WATER });
            S.tile(side ? art.bank : art.edge, shore, by);
            const from = at(PIER, ROW[2])[0];
            if (from < W && !side) {
              // past the last house the quay is a wooden pier, once it is back
              for (let g = y - 26; g < HH; g += 5)
                S.tile(art.water, g, 0, { fog: WATER }, Math.max(0, from), W - Math.max(0, from));
              if (done.size === 5)
                S.tile(
                  art.deck,
                  y,
                  by,
                  {},
                  Math.max(0, from),
                  Math.min(W, at(END + 10, ROW[2])[0]) - Math.max(0, from),
                );
            }
          }
        },
      ]);
    }
    for (const t of things) {
      if (t.side !== undefined && t.side !== side) continue;
      const [px, py, d] = at(t.x + t.w / 2, t.y);
      if (d > 2.2 || d <= -1) continue;
      if (t.x === 2240 && !t.side && done.size < 5) continue; // the tower
      const x = px - t.w / 2,
        y = py - t.tex.h + (t.dy ?? 0);
      if (x > W + 60 || x + t.w < -60 || y > HH) continue;
      const on = t.x === 2240 ? lit : lamp(t.x + t.w / 2, t.y);
      if (on > 0.5 && d < 1.4)
        for (const [i, j, r] of t.lamps ?? []) warm.push([x + i, py + j, r, 1 - Math.min(0.9, Math.max(0, d) * 0.4)]);
      add(t.y, () => {
        S.draw(t.tex, x, y, {
          on,

          fog: Math.max(0, Math.min(0.5, d * 0.24)),
          bright: d < 0 ? Math.max(0.1, 1 + d * 1.6) : 1,
        });
        if (t.smoke && (side || on > 0.5) && d >= 0)
          for (let k = 0; k < 5; k++) {
            const u = (clock * 0.22 + k / 5 + hash(t.key!)) % 1;
            S.draw(art.puff, x + t.smoke[0] - 3 + Math.sin(u * 5 + k) * 3 + u * 16, py + t.smoke[1] - 6 - u * 40, {
              fog: 0.35 + u * 0.55,
              k: u > 0.5 ? 2 : 1,
            });
          }
      });
    }
    // festival lights from lamp to lamp
    if (look.fest) {
      const k = Math.round(deep),
        y = at(0, ROW[k] + 26)[1] - 74;
      for (let x = -400 + k * 50; x < 2200; x += 176) {
        if (sx(x) > W || sx(x) < -180) continue;
        add(ROW[k] + 13, () => {
          S.draw(art.wire, sx(x), y);
          for (let q = 1; q < 6; q++) {
            const g =
              hanging(look.fest, q + Math.floor(x / 176)) &&
              S.cached(`g${(q + 60 + Math.round(x / 176)) % 3}`, () =>
                hanging(look.fest, (q + 60 + Math.round(x / 176)) % 3)!,
              );
            if (g)
              S.draw(g, sx(x) + q * 29 - g.w / 2, y + 2 + Math.sin((q / 6) * Math.PI) * 20, {
                on: lamp(x + q * 29, ROW[k] + 26),
              });
          }
        });
      }
    }
    const feet = (x: number, y: number) => at(x, y);
    const dressed = side && wear === "rain" ? "" : wear; // the sun is out in the valley
    for (const f of folk) {
      const [x, y, d] = feet(f.x, f.y);
      if (x < -30 || x > W + 30 || d < -0.4 || d > 1.3) continue;
      const live = f.t > 0.4,
        a: Do = live && cheer > 0 ? "cheer" : f.act,
        n = live ? Math.floor((clock + f.k * 0.37) * (a === "walk" ? 8 : 4)) % 8 : f.k % 8,
        t = S.cached(`p${f.k % 24}|${n}|${a}|${dressed}`, () => citizen(f.k % 24, n, a, dressed)),
        o: Look = { fog: Math.max(0, d * 0.24), bright: 0.82 };
      add(f.y, () => {
        S.draw(art.shade, x - 15, y - 3);
        S.draw(t, x - (f.v < 0 ? FOLK.w - FOLK.cx : FOLK.cx), y - FOLK.foot, { ...o, flip: f.v < 0 });
      });
    }
    if (!side) {
      const [x, y, d] = feet(tramX, 402),
        on = lamp(tramX + 70, 402);
      if (d > -0.5 && d < 1.4) {
        if (on > 0.5) warm.push([x + 40, y - 6, 46, 1], [x + 110, y - 6, 46, 1]);
        add(402, () => S.draw(art.tram, x, y - 48, { on, fog: Math.max(0, d * 0.24) }));
      }
    }
    {
      const awakeNow = whole(1154, 344),
        [x, y, d] = feet(1154, 344.5),
        q = awakeNow ? Math.max(-2, Math.min(2, Math.round((me.x - 1154) / 45))) : 0,
        blink = awakeNow && clock % 4.3 < 0.13,
        t = S.cached(`o${q}|${blink}`, () => owl(52, q, 0, blink, false)); // the owl never sleeps
      if (d > -0.5 && d < 1.4)
        add(344.5, () => S.draw(t, x - t.w / 2, y - 34 - t.h, { rim: awakeNow ? -1 : 0, fog: Math.max(0, d * 0.24) }));
    }
    if (side)
      for (const m of crew) {
        const [x, y, d] = feet(m.x, m.y);
        if (x < -40 || x > W + 40 || d < -0.4 || d > 1.3) continue;
        const n = Math.floor(clock * 4 + m.k * 2.3) % 8,
          a: Do =
            Math.hypot(me.x - m.x, me.y - m.y) < 60 && !met.has(m.id) ? "wave" : m.k % 3 === 1 ? "phone" : "stand",
          left = me.x < m.x,
          t = S.cached(`m${m.k}|${n}|${a}`, () => citizen(m.k, n, a, wear, true));
        add(m.y, () => {
          S.draw(art.shade, x - 15, y - 3);
          S.draw(t, x - (left ? FOLK.w - FOLK.cx : FOLK.cx), y - FOLK.foot, { flip: left, fog: Math.max(0, d * 0.24) });
        });
      }
    if (!side && done.size === 5) {
      const n = Math.floor(clock * 3) % 8,
        a: Do = ended ? (cheer > 0 ? "cheer" : "stand") : "sit",
        t = S.cached(`n${n}|${a}`, () => citizen(4, n, a, wear)),
        [x, y, d] = feet(newbie.x, newbie.y);
      if (d > -0.5 && d < 0.6) {
        add(newbie.y, () => {
          S.draw(art.shade, x - 15, y - 3);
          S.draw(t, x - FOLK.w + FOLK.cx, y - FOLK.foot, { flip: true });
        });
        if (!ended) warm.push([x, y - 14, 50, 1]);
      }
    }
    const float = (k: number) => Math.round(Math.sin(clock * 2.2 + k) * 2.5),
      gone = title || mode === "film";
    if (!gone && !side && !done.has("workshops"))
      for (const [i, r] of RIFTS.entries())
        for (let k = 0; k < 5; k++) {
          const y = 14 + k * 21,
            [px, py, d] = feet(r + ((k * 7) % 11) - 5, y);
          if (d > -0.4 && d < 0.6 && px > -40 && px < W + 40)
            add(y, () =>
              S.draw(
                art.rift[((i + k) % 3) * 2 + (Math.floor((still ? 0 : clock) * 3 + k * 0.7) % 2)],
                px - 15,
                py - 146,
                {
                  on: 1,
                  rim: 0,
                },
              ),
            );
        }
    if (!gone)
      for (const n of nodes) {
        if (n.on !== side) continue;
        const [x, y, d] = feet(n.x, n.y);
        if (!done.has(n.zone) && !n.got && d > -0.4 && d < 0.6)
          add(
            n.y,
            () =>
              S.draw(art.node[Math.floor(clock * 7 + n.i) % 4], x - 7, y - n.up - 26 + float(n.i), { on: 1, rim: 0 }),
            n.up,
          );
      }
    if (!gone && side) {
      if (!done.has("oak"))
        for (const [i, s] of signs.entries()) {
          const [x, y, d] = feet(880 + i * 84, B + 34); // here they still stand in their order
          if (d > -0.4 && d < 0.6) add(B + 34, () => S.draw(s.tex, x - s.tex.w / 2, y - 34, { on: 1, rim: 0 }));
        }
      for (const p of posts) {
        const [x, y, d] = feet(p.x, p.y);
        if ((p.on || done.has("arcade")) && d > -0.4 && d < 0.6) {
          warm.push([x, y - 58, 60, 1]);
          add(p.y + 1, () => S.draw(art.soul[Math.floor(clock * 6) % 3], x - 5, y - 66, { on: 1, rim: 0 }));
        }
      }
    }
    if (!gone && !side) {
      if (!done.has("oak"))
        for (const [i, s] of signs.entries()) {
          const [x, y, d] = feet(s.x, s.y);
          if (d > -0.4 && d < 0.6)
            add(s.y, () =>
              S.draw(read ? s.tex : s.torn, x - (read ? s.tex : s.torn).w / 2, y - 34 + (s.got ? 0 : float(i)), {
                on: s.got ? 1 : 0.55,
                rim: 0,
                bright: s.got ? 1.2 : 0.9,
              }),
            );
        }
      for (const b of bugs) {
        const [x, y, d] = feet(b.x, b.y);
        if (d > -0.4 && d < 0.6 && b.gone < 1.4 && (b.gone === 0 || Math.floor(b.gone * 16) % 2))
          add(b.y, () =>
            S.draw(art.bug[Math.floor(clock * 8 + b.a) % 2], x - 13, y - 17, { on: 1, rim: 0, flip: b.x > me.x }),
          );
      }
    }

    // she
    const [x, foot] = feet(me.x, me.y),
      y = foot - me.up;
    let soul = [x, y, 1];
    const lookHer: Look = { on: 1, bright: 1.2, rim: 0.3, flip: me.face < 0 };
    add(
      me.y,
      () => {
        S.draw(art.shade, x - 15, foot - 3);
        if (hurt > 0.4 && Math.floor(clock * 18) % 2) return;
        if (me.form > 0 && me.form < 1) {
          const n = Math.round(me.form * 42) / 42,
            [lx, ly, k] = H.changeLight(me.form);
          S.draw(
            S.cached(`c${n}`, () => H.change(n)),
            x - H.BOX.cx,
            y - H.BOX.foot,
            lookHer,
          );
          soul = [x + lx * me.face, y + ly, k];
        } else if (me.form === 1) {
          const v = Math.hypot(me.vx, me.vy),
            pace = v < 6 ? 0 : v < 140 ? 1 : 2,
            n = pace ? Math.floor(me.stride * 12) : 0,
            wind = Math.floor(clock * (pace ? 8 : 4)) % 6,
            blink = clock % 3.7 < 0.13,
            up = flash > 0.3 && !pace ? 1 : 0,
            pose = { stride: n / 12, pace, wind: wind / 6, blink, raise: up };
          const side = me.dir === "side" || up;
          const t = side
            ? S.cached(`h${n}|${pace}|${wind}|${blink}|${up}`, () => H.her(pose))
            : S.cached(`h${me.dir}${n}|${pace}|${wind}|${blink}`, () => H.herFacing(pose, me.dir === "up"));
          S.draw(t, x - H.BOX.cx, y - H.BOX.foot, { ...lookHer, flip: side ? me.face < 0 : false });
          const [lx, ly] = side ? H.light(up) : H.lightFacing(me.dir === "up");
          soul = [x + lx * (side ? me.face : 1), y + ly, 1 + flash * 1.4];
        } else {
          const R = H.RAVEN;
          let lx: number, ly: number;
          if (me.up > 3) {
            const n = Math.floor(clock * 14) % 8,
              t = S.cached(`f${n}`, () => ravenFlying(R, n, 8, { hero: true }));
            S.draw(t, x - t.w / 2, y - R * 0.7, lookHer);
            [lx, ly] = [R * 0.4 * me.face, R * (0.03 + 0.02 * Math.sin((n / 8) * Math.PI * 2 + 1.2))]; // the ring sits in its beak
          } else {
            const q = idle(still ? 0 : clock),
              t = S.cached(`r${q.dip}|${q.blink}|${q.pose === "caw" ? "caw" : ""}`, () =>
                ravenPerched(R, { hero: true, dip: q.dip, blink: q.blink, pose: q.pose === "caw" ? "caw" : "" }),
              );
            S.draw(t, me.face < 0 ? x - t.w + R * 0.52 : x - R * 0.52, y - R * 0.88, lookHer);
            const [bx, by] = beak("", q.dip);
            [lx, ly] = [(R * (bx - 0.52) - 1) * me.face, R * (by - 0.88) - 1];
          }
          S.draw(art.soul[Math.floor(clock * 6) % 3], x + lx - 5, y + ly + 2, { on: 1, rim: 0 });
          S.draw(art.ring, x + lx - 3, y + ly - 2);
          soul = [x + lx, y + ly + 11, 1];
        }
        // a spark of her light leans towards the nearest lost thing
        if (mode === "play" && !ended) {
          const g = todo && !todo.turn && [todo.to.x, todo.to.y];
          if (g && Math.hypot(g[0] - me.x, g[1] - me.y) > 50) {
            const an = Math.atan2(g[1] - me.y, g[0] - me.x);
            for (const k of [0, 1, 2])
              S.draw(
                art.dot,
                x + Math.cos(an) * (34 + k * 7 + ((clock * 9) % 7)) - 1,
                y - 26 + Math.sin(an) * (34 + k * 7 + ((clock * 9) % 7)),
                { on: 1, rim: 0 },
              );
          }
        }
      },
      me.up > 20 ? 400 : 0,
    );
    list.sort((a, b) => a[0] - b[0]);
    for (const [, f] of list) f();
    for (let k = 0; k < 5; k++)
      S.draw(
        art.gull[Math.floor(clock * 5 + k * 1.7) % 2],
        ((clock * (17 + k) + k * 151 - pan * 0.3) % (W + 300)) - 60,
        floor - 190 + Math.sin(clock + k * 2) * 12 + k * 9,
        { fog: 0.3 },
      );
    if (ping && auto) {
      const [px, py] = at(auto.x, auto.y);
      for (const [i, j] of [
        [-1, 0],
        [1, 0],
        [0, -0.5],
        [0, 0.5],
      ])
        S.draw(art.dot, px - 1 + i * (4 + ping * 12), py - 1 + j * (4 + ping * 12), { on: 1, rim: 0 });
    }
    // dark shapes close to the camera
    for (let k = -3; k < 12; k++) {
      const kind = ((k % 3) + 3) % 3,
        t = art.near[kind],
        x = (k * 330 + 90 - pan) * 1.6 + W / 2;
      if (x > W || x + t.w < 0 || side || (kind === 1 && title)) continue;
      S.draw(t, x, kind === 0 ? HH - vs * 0.9 - 34 - last * 6 : kind === 1 ? HH - t.h + 40 : -14, {
        bright: 0.35,
      });
    }

    const c = (px: number, py: number, r: number) => {
        const [x, y, d] = at(px, py);
        return [x, y - 20, Math.abs(d) < 0.5 ? r : -999];
      },
      holes = side
        ? [[x, y - 26, mode === "film" ? left(reel, S.W / 2) : 9999]]
        : [
            [x, y - 26, title ? 0 : me.form > 0.45 || mode !== "film" ? 74 + Math.sin(clock * 2) * 2 + flash * 60 : 34],
            title || ended
              ? [...(ended ? at(newbie.x, newbie.y) : at(HOME.x, HOME.y)).slice(0, 2), ruin]
              : [0, 0, -999],
            c(HOME.x, HOME.y, home),
            ...[...heal].map(([z, r]) => c(ZONES[z][0], ZONES[z][1], r)),
            done.size === 5 ? c(newbie.x, newbie.y, 60) : [0, 0, -999],
          ],
      top = at(2277, ROW[2] + 10);
    if (side) soul[2] *= 0.25; // daylight
    S.end(
      warm,
      soul,
      [top[0], top[1] - 153, 0],
      lit && (side || done.size === 5) && Math.abs(top[2]) < 0.6 ? lit : 0,
      holes,
      ox,
      0,
    );
    const n = near && at(near.x, near.y);
    ui.prompt(near && n ? { x: n[0] * S.px, y: (n[1] - 66) * S.px, name: near.name } : null);
    onGround = at;
  };
  let onGround = (_x: number, _y: number): [number, number, number] => [0, 0, 9]; // from the map to the screen

  // ---------------------------------------------------------------- hands
  const typing = (e: Event) => (e.target as Element).closest?.("input, select, textarea, dialog, button, a, summary");
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const move = /^(arrow(up|down|left|right)|[wasd])$/.test(k);
    const button = (e.target as Element).closest?.("button, a, summary");
    if (typing(e) && !move && !(button && (k === "q" || k === "e"))) return; // a button keeps Enter and Space
    if (move && talk.busy && (e.target as Element).closest?.("[data-picks]")) {
      // answers are chosen with the same keys
      const all = [...document.querySelectorAll<HTMLElement>("[data-picks] > *")],
        i = all.indexOf(document.activeElement as HTMLElement);
      all[(i + (/^(arrowup|arrowleft|w|a)$/.test(k) ? all.length - 1 : 1)) % all.length]?.focus();
      e.preventDefault();
      return;
    }
    if (move || k === " " || k === "enter" || k === "e") e.preventDefault();
    if (mode === "film" && !e.repeat && (k === "escape" || k === "enter")) return finish();
    if (move || k === "shift") keys.add(k);
    if (e.repeat) return;
    if (k === "q") turn();
    if (k === "e" || k === "enter") act();
    if (k === " ") talk.busy ? act() : wing();
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  // a click or a tap sends her there; on a person, a door or a sign she goes and uses it
  const send = (e: PointerEvent) => {
    if (mode !== "play" || S.turn) return;
    const px = e.clientX / S.px,
      py = e.clientY / S.px,
      hit = spots
        .filter(ready)
        .map((s) => ({ s, p: onGround(s.x, s.y) }))
        .filter(({ p }) => Math.abs(p[2]) < 0.4 && Math.abs(p[0] - px) < 26 && py < p[1] + 8 && py > p[1] - 84)
        .sort((a, b) => Math.abs(a.p[0] - px) - Math.abs(b.p[0] - px))[0]?.s;
    ping = 1;
    stuck = 0;
    if (hit) {
      const y = [hit.y, hit.y + 8, hit.y + 16, hit.y + 26].find((v) => free(hit.x, v)) ?? hit.y + 8;
      auto = { x: hit.x + (hit.x > me.x ? -14 : 14), y, then: hit.run };
      if (!free(auto.x, y)) auto.x = hit.x;
      return;
    }
    const k = Math.round(deep),
      [ox, oy] = onGround(0, ROW[k]),
      x = px - ox,
      z = (py - oy) / LOW,
      alley = (q: number) => ALLEYS[q]?.find(([a, b]) => x > a - 10 && x < b + 10);
    // an alley leads to the street behind, or to the one in front
    const back = z < 6 && alley(k - 1),
      on = z > DEEP - 12 && alley(k);
    if (back) auto = { x: (back[0] + back[1]) / 2, y: ROW[k - 1] + DEEP - 16 };
    else if (on) auto = { x: (on[0] + on[1]) / 2, y: ROW[k + 1] + 30 };
    else auto = { x, y: ROW[k] + Math.max(32, Math.min(DEEP - 6, z)) };
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (talk.busy) return talk.press();
    send(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" && e.buttons) send(e); // a finger can keep leading her
  });

  root.dataset.mode = mode;
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // the first frame may carry an earlier time
    last = now;
    step(dt);
    frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return {
    begin,
    act,
    wing,
    turn,
    /** The arcade was won. */
    won: () => {
      if (mode === "play") restore("arcade");
    },
    /** Flies to a place on the map. */
    go(id: string) {
      const p = PLACES.find((q) => q[1] === id);
      if (!p || mode !== "play" || S.turn) return;
      if ((id === "crew") !== (side === 1)) turn();
      auto = { x: p[2], y: p[3], map: true };
      if (Math.hypot(p[2] - me.x, p[3] - me.y) > 160) me.fly = true;
    },
    /** For visitors who only want to look round: the whole city, repaired. */
    skip() {
      if (mode === "film") return finish();
      for (const z in ZONES) {
        done.add(z);
        heal.set(z, 1);
      }
      ended = true;
      mode = "play";
      root.dataset.mode = "play";
      ruin = 20;
      me.goal = 1;
      home = 190;
      talk.close();
      save();
    },
    again() {
      localStorage.removeItem(KEY);
      location.reload();
    },
    state: () => ({
      mode,
      side,
      turning: S.turn > 0,
      reel,
      goal: todo && { id: todo.id, turn: todo.turn, text: todo.text, n: todo.n, x: todo.to.x, y: todo.to.y },
      met: met.size,
      x: me.x,
      y: me.y,
      up: me.up,
      form: me.form,
      done: [...done],
      ended,
      near: near?.name,
      bugs: bugs.filter((b) => !b.gone).length,
    }),
    /** For the tests: another moment of the film. */
    seek(t: number) {
      reel = t;
    },
    place(x: number, y: number) {
      [me.x, me.y] = [x, y];
    },
  };
}
