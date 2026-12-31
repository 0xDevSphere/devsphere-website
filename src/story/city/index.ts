// The Last Backup: the game. Walk the city, bring back five blocks of its memory, and find the person who lost them.
import { pace } from "../pace";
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
import { lookOf } from "./crew";
import { ASKS, BYE, callName, chatsOf, HELLO, PROFILE } from "./chats";
import * as C from "./art";
import * as H from "./her";
import { createStage, WATER, WET, type Look, type Tex } from "./stage";
import * as T from "./words";
import { beast, BOX, burn, RISE, type Beast } from "./beasts";
import { FILM, SHOTS, STUDENT } from "./film";
import type { Cue, Mood } from "./music";
import type { startTalk } from "./talk";

export type Facts = {
  team: { id: string; name: string; role: string; photo: string; group: string }[];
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
  cue(name: Cue, loud?: number, pitch?: number): void;
  mood(m: Mood): void;
  goal(g: { step: number; text: string; turn: boolean } | null): void;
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
  way?: boolean; // a sign to the next street
};
/** `step`: the part of the story it belongs to. Everything else waits until the story is over. `stays`: also after its part. */
type Spot = {
  side?: number;
  x: number;
  y: number;
  name: string;
  step?: Step;
  stays?: boolean;
  off?(): boolean;
  run(): void;
};
type Step = "workshops" | "choice" | "archive" | "oak" | "arcade" | "crew" | "pier";

const KEY = "devsphere-save", // written by Save in the menu, and at the end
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
  PIER = 1930, // the quay ends here until all five blocks are back
  END = 2420,
  HOME = { x: 900, y: 62 },
  // the five places to repair, in the order of the story: centre and reach
  ZONES: Record<string, [number, number, number]> = {
    workshops: [280, 40, 500],
    archive: [1560, 40, 540],
    oak: [1010, 380, 420],
    arcade: [230, 380, 410],
    crew: [860, 690, 700],
  },
  RIFTS = [648], // where Main Street is gone until the workshops are repaired
  LYING: Record<Beast, [number, number]> = { fox: [1120, 58], wolf: [1226, 80] },
  HEAL = 2, // seconds until a freed animal stands up
  LIVES: Beast[] = ["fox", "wolf"], // the fox in the city, the wolf in the valley
  FLOOR: Record<Step, number> = { workshops: 0, choice: 0, archive: 0, oak: 1, arcade: 1, crew: 2, pier: 2 }, // streets open one after the other
  ORDER = ["hash", "sign", "send", "verify"];
export const PLACES: [string, string, number, number][] = [
  ["Workshops and hackathons", "workshops", 300, 40],
  ["Open source and events", "archive", 1500, 40],
  ["Apprenticeship and questions", "oak", 990, 380],
  ["Arcade", "arcade", 224, 380],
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
  const speed = pace();
  S.soft = speed.soft;
  if (S.soft) S.size();
  addEventListener("resize", S.size);
  const { talk } = ui;

  // ---------------------------------------------------------------- what has been done
  let saved: { done: string[]; end: boolean; pals: Beast[] } = { done: [], end: false, pals: [] };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && Array.isArray(v.done))
      saved = {
        done: Object.keys(ZONES).filter((k) => v.done.includes(k)),
        end: v.end === true,
        pals: LIVES.filter((k) => v.end === true || (Array.isArray(v.pals) && v.pals.includes(k))),
      };
  } catch {} // storage blocked or broken: a new game
  const done = new Set(saved.done);
  let ended = saved.end,
    unsaved = false;
  const pals = new Set<Beast>(saved.pals); // who is free, and walks with her in its own world
  /** The part of the story she is in. */
  const step = (): Step => {
    const k = Object.keys(ZONES).find((z) => !done.has(z)) as Step | undefined;
    return !k ? "pier" : k === "archive" && pals.size < 2 ? "choice" : k;
  };
  /** Only when she asks for it. False if this browser keeps nothing. */
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ done: [...done], end: ended, pals: [...pals] }));
      unsaved = false;
      return true;
    } catch {
      return false;
    }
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
  const WORDS = ["DATA", "WEB3", "AI", "BUILD", "CODE", "SHIP", "LEARN"],
    GLOW = ["!ffe2a0", "!9fdfe4", "!f0a3b8"];
  const houses = (from: number, to: number, y: number, seed: number) => {
    for (let x = from, k = seed; to - x > 60; k++) {
      const left = to - x,
        w = left < 150 ? left - 2 : Math.min(left - 66, 84 + Math.round(hash(k * 3.3) * 46)),
        b = C.house(k, w, 1 + Math.floor(hash(k * 7.1) * 2.8), k % 4);
      stand(snowy(b.art), x - 4, y, {
        lamps: b.lamps.map(([i, j]) => [i, j - b.h + 8, 40]),
        key: k,
        smoke: b.chimney && [b.chimney[0], b.chimney[1] - b.h],
      });
      if (k % 2 === 0) {
        const word = WORDS[(k >> 1) % WORDS.length],
          t = C.banner(word, GLOW[(k >> 1) % 3]);
        stand(t, x + w - 9, y + 0.4, { dy: -Math.min(b.h - 40 - t.h * 0.2, 110), lamps: [[12, -70, 40]] });
      }
      x += w + 1;
    }
  };
  const [A, B, Q] = ROW;
  // the first street: what the club does
  const sign = C.sign(40),
    club = C.house(9, sign.w + 12, 1, 2);
  houses(-420, 80, A, 3);
  stand(snowy(workshop(52), 4), 90, A, {
    lamps: [
      [84, -54, 50],
      [140, -54, 40],
    ],
  });
  stand(snowy(barn(44), 4), 304, A, { lamps: [[109, -30, 66]] });
  houses(530, 830, A, 12);
  stand(club.art, 830, A, { lamps: club.lamps.map(([i, j]) => [i, j - club.h + 8, 40]) });
  stand(sign, 840, A + 0.5, { dy: -club.h + 28, lamps: [0.2, 0.5, 0.8].map((k) => [sign.w * k, -club.h + 8, 56]) });
  houses(838 + club.w, 1290, A, 21);
  stand(snowy(repo(46), 3), 1300, A, {
    lamps: [
      [60, -144, 60],
      [130, -144, 60],
      [94, -20, 44],
    ],
  });
  stand(snowy(planner()), 1512, A + 6, { wall: 4, lamps: [[68, -50, 54]] });
  houses(1656, 2300, A, 30);
  // the second street: the oak, and the arcade
  houses(-420, 110, B, 40);
  stand(snowy(hall(48), 4), 120, B, {
    lamps: [
      [103, -20, 60],
      [60, -140, 40],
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
  // the people who run the club live in the valley
  const chats = chatsOf(facts.team.map((m) => m.role)),
    asked: string[] = [], // who has shown her their copy, in this order
    crew = facts.team.map((m, i) => {
      const core = m.group === "core",
        n = facts.team.slice(0, i).filter((o) => o.group === m.group).length;
      return {
        ...m,
        core,
        x: (core ? 460 : 1000) + n * 104,
        y: Q + 34 + ((n * 23) % 44),
        k: i,
        look: lookOf(m.name),
        called: callName(m.name),
      };
    });
  /** A few questions, each asked once; the next ones stand under the answer. */
  const chat = (m: (typeof crew)[number], says = HELLO[ended ? "after" : "before"](m.called), left = [0, 1, 2]) =>
    talk.ask(
      [m.name, says],
      [
        ...left.map((q): [string, () => void] => [
          ASKS[q],
          () =>
            chat(
              m,
              chats[m.k][q],
              left.filter((o) => o !== q),
            ),
        ]),
        [PROFILE, () => (talk.close(), ui.open(`who-${m.id}`))],
        [BYE, () => talk.close()],
      ],
    );
  for (const m of crew)
    spots.push({
      side: 1,
      step: "crew",
      stays: true,
      x: m.x,
      y: m.y,
      get name() {
        return `${ended || done.has("crew") ? "Talk to" : "Ask"} ${m.called}`;
      },
      off: () => !ended && !done.has("crew") && asked.includes(m.id),
      run: () => {
        if (ended || done.has("crew")) return chat(m);
        asked.push(m.id);
        ui.cue(`piece${asked.length as 1 | 2 | 3}`);
        talk.say([T.COPIES[asked.length - 1](m.called)], true, () => {
          if (asked.length < COPIES) return;
          COPIES < 3 ? restore("crew") : trust();
        });
      },
    });
  const COPIES = Math.min(3, crew.length);
  /** Three copies, and one of them was changed: she takes what two of them say. */
  const trust = () =>
    talk.ask(T.TRUST, [
      [T.TRUSTS[0], () => restore("crew")],
      [T.TRUSTS[1], () => talk.say([T.ALONE], true, trust)],
    ]);
  const clear = (x: number, k: number) =>
    ![...(ALLEYS[k] ?? []), ...(ALLEYS[k - 1] ?? [])].some(([a, b]) => x > a - 30 && x < b + 30);
  for (const k of [0, 1, 2])
    for (let x = -400 + k * 50; x < (k === 2 ? 1900 : 2200); x += 176) {
      if (!clear(x, k)) continue;
      stand(C.lampPost(104), x - 8, ROW[k] + 26, {
        wall: 4,
        lamps: [
          [8, -92, 78],
          [8, -4, 44],
        ],
      });
      if (hash(x + k) > 0.5 && k !== 2 && clear(x + 86, k)) {
        stand(snowy(C.plane(92 + hash(x) * 26, x + k)), x + 60, ROW[k] + 24, { wall: 5 });
        if (hash(x * 3 + k) > 0.4) stand(C.bench(), x + 98, ROW[k] + 24, { wall: 6 });
      }
    }
  stand(C.beacon(), 2240, Q + 10, { wall: 8 });
  // the valley: the same places before there was a city
  side = 1;
  const country = (from: number, to: number, y: number, seed: number) => {
    for (let x = from, k = seed; x < to - 50; k++) {
      const home = hash(k * 5.3) > 0.45,
        h = home ? 158 + hash(k) * 36 : 120 + hash(k * 3) * 70,
        a = home ? cottage(h, k % 3, true) : tree(h, k % 3);
      if (x + a.w > to) break;
      stand(snowy(a, 3), x, y + (home ? 0 : 4), home ? { key: k, smoke: [h * 0.74, -a.h] } : {});
      x += a.w + 6 + hash(k * 7) * 34;
    }
  };
  country(-420, 80, A, 5);
  stand(snowy(workshop(52), 4), 90, A);
  stand(snowy(barn(44), 4), 304, A);
  country(530, 1290, A, 14);
  stand(snowy(repo(46), 3), 1300, A);
  stand(snowy(planner()), 1512, A + 6);
  country(1660, 2300, A, 33);
  country(-420, 110, B, 41);
  stand(snowy(hall(48), 4), 120, B);
  country(340, 740, B, 52);
  stand(snowy(oak(), 4), 880, B + 8);
  stand(snowy(stump()), 1116, B + 14);
  stand(books(), 762, B + 12);
  stand(screen(), 1212, B + 8);
  country(1430, 2300, B, 63);
  country(-420, 2300, Q, 75);
  for (const k of [0, 1, 2]) for (let x = -400 + k * 50; x < 2200; x += 176) stand(streetlamp(104), x - 4, ROW[k] + 26);
  stand(C.beacon(), 2240, Q + 10, { wall: 8 });
  const posts = [252].map((x) => ({ x, y: B + 50, on: false }));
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
  for (const [id, x, y] of [
    ["workshops", 112, 16],
    ["hackathons", 412, 16],
    ["open-source", 1394, 16],
    ["talks", 1268, 346],
  ] as const) {
    const p = program(id);
    if (p) spots.push({ x, y, name: p.title, run: tell(p) });
  }
  spots.push(
    { x: 1580, y: 18, name: "What’s on", run: () => ui.open("events") },
    {
      x: 223,
      y: 344,
      name: "Arcade",
      side: 0,
      step: "arcade",
      run: () => (power() ? ui.open("circuit") : talk.say([T.DARK], true)),
    },
    {
      x: 994,
      y: 348,
      name: "Apprenticeship",
      run: () =>
        talk.say(
          [
            ["Apprenticeship", "Three months of real tasks with a mentor. Any member can apply with one form."],
            ["Apprenticeship", "Tasks matched to what you want to learn. Every task earns points."],
          ],
          true,
          () =>
            talk.ask(
              ["Apprenticeship", "After three months, apply for the core team."],
              [
                ["Apply", facts.apply],
                ["Later", () => talk.close()],
              ],
            ),
        ),
    },
    { x: 1154, y: 356, name: "FAQ", run: () => ask() },
  );
  const power = () => done.has("arcade") || posts.every((p) => p.on);
  for (const p of posts)
    spots.push({
      side: 1,
      step: "arcade",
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
      ["Owl", "Which one?"],
      [
        ...facts.faq.map((f) => [f.question, () => talk.say([["Owl", f.answer]], true, ask)] as [string, () => void]),
        ["Nothing now", () => talk.close()],
      ],
    );

  // where an alley leads on, a sign says to which street
  for (side of [0, 1])
    for (const k of [0, 1])
      for (const [a, b] of ALLEYS[k]) {
        const names = side ? T.LANES : T.STREETS,
          on = C.label(names[k + 1]),
          back = C.label(names[k]);
        stand(on, a - on.w - 2, ROW[k] + 66, { way: true });
        stand(back, b + 4, ROW[k + 1] + 13, { way: true });
      }
  side = 0;

  // people. Each keeps to a street; members have something to say
  const wear = facts.season === "winter" ? "snow" : "rain";
  const acts: Do[] = ["walk", "walk", "stand", "phone", "walk", "wave", "walk", "sit"];
  const folk = Array.from({ length: 27 }, (_, k) => {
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
      !(f.y < ROW[1] && f.x > 1020 && f.x < 1330) && // room for the fox and the wolf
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
        ["workshops", 590, 72, 0],
        ["archive", 1470, 76, 0],
        ["archive", 1470, 76, 1],
      ] as const
    ).map(([zone, x, y, on], i) => ({ zone, x, y, on, i, got: false })),
    signs = ORDER.map((s, i) => ({
      s,
      tex: S.upload(C.label(s)),
      torn: S.upload(C.label(["#o?k", "c%m#it", "r&v/ew", "?er#e"][i])),
      x: [1190, 800, 1076, 930][i],
      y: [418, 376, 424, 412][i],
      got: false,
    }));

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
    pillar: S.upload(C.pillar()),
    seat: S.upload(C.bench()),
    laptop: S.upload(C.laptop()),
    chevron: S.upload(C.chevron()),
    copy: [S.upload(C.copy(false)), S.upload(C.copy(true))],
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
    trodden = 0, // which recorded step was last
    cheer = 0;
  // the animal of the world she is in
  const mate = { x: HOME.x - 40, y: HOME.y, vx: 0, vy: 0, face: 1, stride: 0, idle: 0 };
  let freed = -99; // when the last one was freed
  const save1 = (k: Beast) => {
    pals.add(k);
    freed = S.clock;
    [mate.x, mate.y] = LYING[k];
    mate.vx = mate.vy = 0;
    flash = 1;
    unsaved = true;
    ui.cue("restore");
  };
  for (const k of ["fox", "wolf"] as const)
    spots.push({
      side: LIVES.indexOf(k),
      step: "choice",
      x: LYING[k][0],
      y: LYING[k][1] + 6,
      name: `Free the ${k}`,
      off: () => pals.has(k),
      run: () => save1(k),
    });
  signs.forEach((s, i) =>
    spots.push({
      side: 0,
      step: "oak",
      x: s.x,
      y: s.y,
      name: `Touch “${ORDER[i]}”`,
      off: () => !read || s.got || hurt > 0 || step() !== "oak",
      run() {
        if (signs.slice(0, i).every((o) => o.got)) {
          s.got = true;
          ui.cue(`piece${i as 0 | 1 | 2 | 3}`);
          if (i === 3) restore("oak");
          return;
        }
        hurt = 1.2;
        signs.forEach((o) => (o.got = false));
        ui.cue("no");
        talk.say([T.WRONG]);
      },
    }),
  );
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
      (side === 1 && Math.hypot(x - rot[0], (y - rot[1]) * 1.12) > rot[2]) ||
      Math.hypot(x - HOME.x, (y - HOME.y) * 1.12) < Math.max(ruin, home) - 12 ||
      [...heal].some(([z, r]) => Math.hypot(x - ZONES[z][0], (y - ZONES[z][1]) * 1.12) < r - 12),
    free = (x: number, y: number) => {
      const [k, z] = street(y),
        row = Math.floor(k),
        all = done.size === 5,
        last = ended ? 2 : FLOOR[step()]; // the streets behind are not open yet
      const open =
        k === row
          ? k <= last && z >= 12 && z <= DEEP && x > -300 && x < (row === 2 ? (all ? END : PIER) : 2180)
          : row < last && ALLEYS[row].some(([a, b]) => x > a + 8 && x < b - 8);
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
    (ended || s.step === step() || (!!s.stays && done.has(s.step!)));
  let peek: { x: number; row: number; t: number } | null = null; // a look at the street that has just opened
  const restore = (z: string) => {
    if (done.has(z)) return;
    const was = FLOOR[step()];
    done.add(z);
    heal.set(z, 1);
    unsaved = true;
    ui.cue("restore");
    cheer = 4;
    shake = 0.5;
    talk.say(T.CLUES[done.size - 1], true, () => {
      const row = FLOOR[step()];
      if (row === was) return;
      const near = [...ALLEYS[row - 1]].sort((p, q) => Math.abs(p[0] - me.x) - Math.abs(q[0] - me.x))[0];
      peek = { x: (near[0] + near[1]) / 2, row, t: 0 };
    });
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
    [mate.x, mate.y, mate.vx, mate.vy] = [me.x - me.face * 34, me.y, 0, 0]; // the other one was waiting here
    // nobody lands inside a wall
    if (!me.fly) for (let l = 0; l < 160 && !free(me.x, me.y); l += 4) me.x += (l / 4) % 2 ? l : -l;
    if (still) S.turn = 0;
  };
  const root = document.documentElement;
  /** The film itself, which scripts/film.mjs turns into the video that visitors see. */
  const begin = () => {
    if (mode !== "title") return;
    mode = root.dataset.mode = "film";
    side = 1;
    root.dataset.side = "valley";
    ruin = -999;
    lit = 1;
  };
  /** The film is over, or was skipped: she stands in the broken city. */
  const finish = () => {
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
  /** One moment of the film. */
  let take = -1,
    cam: { x: number; row: number; zoom: number; look: number; shake: number; beasts: number } | null = null,
    rot = [0, 0, -999];
  const show = (dt: number) => {
    reel += dt;
    const i = SHOTS.findLastIndex((s) => reel >= s.at),
      s = SHOTS[i],
      u = Math.min(1, (reel - s.at) / ((SHOTS[i + 1]?.at ?? FILM.end) - s.at)),
      e = s.out ? 1 - (1 - u) ** 3 : u,
      mix = ([a, b]: [number, number], t = e) => a + (b - a) * t;
    if (take !== i) {
      take = i;
      side = s.side ?? +(reel < FILM.turn + 2);
      if (s.side === 0) tramX = s.cam[1] - 420;
      // those who are in this shot; once it has begun they run from it
      for (let k = 0; k < (s.crowd ?? 0); k++) {
        const f = folk[k];
        f.x =
          (s.rot ? s.rot[0] + s.rot[2] + 80 : s.cam[0] - 200) + (k + hash(k + i)) * ((s.rot ? 300 : 400) / s.crowd!);
        f.y = ROW[s.row] + 36 + hash(k * 3 + i) * 26; // whole in the picture, down to their boots
        f.act = s.rot || k % 3 ? "walk" : "wave";
        f.v = s.rot ? 124 + hash(k) * 26 : (k % 2 ? 1 : -1) * 14;
        f.t = 1;
      }
    }
    cam = {
      x: mix(s.cam),
      row: s.row,
      zoom: mix(s.zoom),
      look: mix(s.look),
      shake: (s.shake ?? 0) * (s.out ? (1 - u) ** 2 : 1), // the recorder moves the picture, so it moves smoothly
      beasts: s.beasts ? mix(s.beasts, u) : 0,
    };
    rot = s.rot ? [s.rot[0], s.rot[1], mix([s.rot[2], s.rot[3]], s.out ? e : u ** 1.3)] : [0, 0, -999];
    const b = s.bird ?? [-9999, 700, 0, -9999, 700, 0],
      fall = s.bird && b[2] && !b[5] ? u * u * (3 - 2 * u) : u;
    [me.x, me.y, me.up] = [mix([b[0], b[3]], u), mix([b[1], b[4]], u), mix([b[2], b[5]], fall)];
    me.vx = s.form?.[0] ? ((b[3] - b[0]) / (FILM.title - s.at)) * +(b[3] !== b[0]) : 0; // she walks into the dark
    me.vy = 0;
    me.fly = me.up > 0;
    me.face = b[3] < b[0] && !s.form ? -1 : 1;
    me.form = me.goal = s.form ? Math.min(1, mix(s.form, u) * 1.25) : 0;
    home = s.home ? mix(s.home) : 0;
    shake = 0;
    lit = reel < FILM.dark ? 1 : 0;
    if (reel - dt < FILM.light && reel >= FILM.light) flash = 1;
    if (side && reel >= FILM.turn && !S.turn) turn();
  };
  /** What to do now, where, and in which of the two worlds. There is only ever one thing. */
  const plan = () => {
    const id = step(),
      words: { go: string; turn: string[] } = T.GOAL[id];
    let to: { x: number; y: number } = newbie,
      need = 0,
      text = words.go;
    if (id === "workshops") {
      [to] = nodes;
      need = +(me.x > RIFTS[0] - (side ? 26 : 0));
      if (need) text = T.GOAL.workshops.past;
    } else if (id === "choice") {
      const k = LIVES.find((q, i) => !pals.has(q) && (i === side || pals.has(LIVES[side])))!;
      need = LIVES.indexOf(k);
      to = { x: LYING[k][0], y: LYING[k][1] + 6 };
      if (need) text = T.GOAL.choice.wolf;
    } else if (id === "archive") {
      to = nodes[1];
      need = nodes[1 + side].got ? 1 - side : side;
    } else if (id === "oak") {
      need = read ? 0 : 1;
      to = read ? signs.find((s) => !s.got)! : { x: 1000, y: B + 70 };
      if (!read) text = T.GOAL.oak.read;
    } else if (id === "arcade") {
      need = power() ? 0 : 1;
      to = need ? { x: posts[0].x, y: posts[0].y + 10 } : { x: 223, y: B + 20 };
      if (need) text = T.GOAL.arcade.light;
    } else if (id === "crew") {
      need = 1;
      to = crew.find((m) => m.core && !asked.includes(m.id)) ?? crew.find((m) => !asked.includes(m.id)) ?? crew[0];
      text = `${words.go}, ${asked.length} of ${COPIES}`;
    }
    const mine = Math.round(street(me.y)[0]),
      goal = Math.round(street(to.y)[0]);
    if (mine !== goal) text = T.WAY((side ? T.LANES : T.STREETS)[goal > mine ? mine + 1 : mine - 1]);
    return {
      id,
      to,
      step: Math.min(5, done.size + 1),
      turn: need !== side,
      text: need === side ? text : words.turn[side],
    };
  };
  /** The next point on the way: straight on in the same street, otherwise the nearest alley first. */
  const route = (to: { x: number; y: number }) => {
    const k = street(me.y)[0],
      goal = Math.round(street(to.y)[0]);
    if (k === goal) return to;
    const down = goal > k;
    if (k % 1) return { x: me.x, y: down ? ROW[Math.ceil(k)] + 34 : ROW[Math.floor(k)] + DEEP - 20 };
    const [a, b] = [...ALLEYS[down ? k : k - 1]].sort(
        (p, q) => Math.abs(p[0] - me.x) + Math.abs(p[0] - to.x) - Math.abs(q[0] - me.x) - Math.abs(q[0] - to.x),
      )[0],
      x = (a + b) / 2;
    if (Math.abs(me.x - x) < 20) return { x, y: down ? ROW[k + 1] + 34 : ROW[k - 1] + DEEP - 20 };
    return { x, y: ROW[k] + (down ? DEEP - 8 : 24) };
  };
  /** The companion runs ahead and waits, so there is always someone to follow. */
  const lead = (dt: number) => {
    if (!pals.has(LIVES[side]) || S.clock - freed < HEAL || mode === "film" || mode === "title") return;
    const g = todo && !todo.turn ? route(todo.to) : null,
      d = g ? Math.hypot(g.x - me.x, g.y - me.y) : 0,
      u = g ? Math.min(1, 84 / Math.max(d, 1)) : 0,
      side1 = -me.face * 34,
      tx = g ? me.x + (g.x - me.x) * u + (d < 84 ? 22 : 0) : me.x + side1,
      ty = g ? me.y + (g.y - me.y) * u : me.y + 3,
      dx = tx - mate.x,
      dy = ty - mate.y,
      l = Math.hypot(dx, dy);
    if (l > 420) [mate.x, mate.y] = [me.x + side1, me.y];
    const v = l < 9 || (mate.idle > 0 && l < 40) ? 0 : Math.min(230, 60 + l * 2.2);
    mate.vx += ((dx / (l || 1)) * v - mate.vx) * Math.min(1, dt * 9);
    mate.vy += ((dy / (l || 1)) * v - mate.vy) * Math.min(1, dt * 9);
    mate.x += mate.vx * dt;
    mate.y += mate.vy * dt;
    const w = Math.hypot(mate.vx, mate.vy);
    mate.stride = (mate.stride + (w * dt) / 58) % 1;
    mate.idle = v ? 0 : mate.idle + dt;
    if (w > 14 && Math.abs(mate.vx) > 6) mate.face = Math.sign(mate.vx);
    else if (mate.idle > 0.3) mate.face = Math.sign(me.x - mate.x) || 1; // it looks back at her
  };

  // the last scene
  const newbie = { x: 2356, y: ROW[2] + 50 };
  spots.push({
    side: 0,
    step: "pier",
    x: newbie.x,
    y: newbie.y,
    name: "Talk",
    run: () => {
      if (ended) return talk.say([["Student", "I am writing a new guide. The first line says: ask."]], true, more);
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
  const again = () => {
    localStorage.removeItem(KEY);
    location.reload();
  };
  const more = () =>
    talk.ask(T.AGAIN, [
      [T.AGAINS[0], again],
      [T.AGAINS[1], () => (talk.close(), ui.open("card"))],
      [T.AGAINS[2], () => talk.close()],
    ]);
  const finale = () => {
    ended = true;
    mode = "end";
    root.dataset.free = "";
    ruin = 20;
    cheer = 9;
    shake = 1;
    unsaved = true;
    save(); // the end is kept by itself: next time she starts here
    ui.cue("restore");
    talk.say(T.END, true, () => {
      mode = "play";
      ui.open("card");
    });
  };

  // ---------------------------------------------------------------- time
  const tick = (dt: number) => {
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
    if (peek) {
      if (peek.t < 0.7 && peek.t + dt >= 0.7) ui.place((side ? T.LANES : T.STREETS)[peek.row]);
      if ((peek.t += dt) > 2.8) peek = null;
    }
    if (ended) {
      ruin = Math.min(4000, ruin + dt * (300 + ruin * 0.8));
      lit = Math.min(1, lit + dt * 0.6);
    }
    for (const [z, r] of heal) heal.set(z, r + (ZONES[z][2] - r) * Math.min(1, dt * 1.6));

    // she changes, walks and flies
    const scene = S.clock - freed < HEAL,
      playing = mode === "play" && !scene && !peek && !talk.busy && !S.turn && !document.querySelector("dialog[open]");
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
      if (dy && !auto && !me.fly) {
        // at the edge of a street she finds the alley by herself
        const [k, z] = street(me.y),
          way = dy > 0 ? (z > DEEP - 12 && k < (ended ? 2 : FLOOR[step()]) ? ALLEYS[k] : 0) : z < 20 && ALLEYS[k - 1],
          gap = way && way.map(([a, b]) => (a + b) / 2 - me.x).sort((p, q) => Math.abs(p) - Math.abs(q))[0];
        if (gap && Math.abs(gap) < 130 && Math.abs(gap) > 14) dx = Math.sign(gap);
      }
      const l = Math.max(1, Math.hypot(dx, dy));
      dx /= l;
      dy /= l;
    }
    const air = me.form < 0.5,
      landing = !me.fly && me.up > 0,
      over = landing && !free(me.x, me.y),
      pace = air ? (auto ? 420 : 250) : me.form === 1 ? (keys.has("shift") ? 165 : 112) : 40;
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
      me.y = Math.max(12, Math.min(ROW[ended ? 2 : FLOOR[step()]] + DEEP, ny));
    } else {
      if (free(nx, me.y)) me.x = nx;
      if (free(me.x, ny)) me.y = ny;
    }
    me.up +=
      ((air && (me.fly || over) ? 92 + 120 * Math.sin((street(me.y)[0] % 1) * Math.PI) : 0) - me.up) *
      Math.min(1, dt * 4);
    if (me.up < 1 && !me.fly) me.up = 0;
    const v = Math.hypot(me.vx, me.vy);
    if (Math.abs(me.vx) > 8) me.face = Math.sign(me.vx);
    if (v > 8) me.dir = Math.abs(me.vx) > Math.abs(me.vy) * 0.8 ? "side" : me.vy > 0 ? "down" : "up";
    const trod = Math.floor(me.stride * 2);
    me.stride = (me.stride + (v * dt) / (v > 140 ? 100 : 72)) % 1; // three steps a second, as people walk
    if (mode === "film") show(dt);
    else if (me.form === 1 && v > 8 && Math.floor(me.stride * 2) !== trod) {
      // one of eight takes, never the same twice running; one foot falls a little lighter than the other
      trodden = (trodden + 1 + Math.floor(Math.random() * 7)) % 8;
      ui.cue(
        `${side ? "snow" : "stone"}${trodden as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`,
        (v > 140 ? 0.95 : 0.7) * (me.stride < 0.5 ? 1 : 0.8) + Math.random() * 0.12,
        0.95 + Math.random() * 0.1,
      );
    }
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

    if (scene) me.face = Math.sign(LYING[LIVES[side]][0] - me.x) || 1;
    lead(dt);
    // people go on with their lives where the city is whole
    for (const f of folk) {
      if (!whole(f.x, f.y)) {
        f.t = 0;
        continue;
      }
      f.t += dt;
      if (mode === "film" && side && rot[2] > 0) {
        f.x += f.v * dt; // they only run, a little faster than the damage
        continue;
      }
      if (f.act !== "walk" || f.t < 0.5 || cheer > 0) continue;
      const x = f.x + f.v * dt;
      if (
        x < -280 ||
        x > (f.y > ROW[2] ? PIER - 20 : 2160) ||
        (!ended && f.y < ROW[1] && x > 1020 && x < 1330) ||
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
    if (scene) {
      near = null;
      return ui.goal(null);
    }
    if (freed > 0) {
      freed = -99;
      talk.say(T.SAVED[LIVES[side]](pals.size === 2), true);
    }
    // each place is introduced once, when its turn has come
    const now = step(),
      own = LIVES[side],
      word = now === "choice" ? own : now,
      home1 = now !== "choice" ? !side && ZONES[now] : !pals.has(own) && LYING[own];
    if (home1 && !S.turn && !said.has(word) && !talk.open && Math.hypot(me.x - home1[0], me.y - home1[1]) < 330) {
      said.add(word);
      talk.say([T.INTRO[word]], true);
    }
    const reach = (x: number, y: number) => Math.hypot(me.x - x, me.y - y) < 28 && me.up < 84;
    for (const n of nodes)
      if (playing && side === n.on && !n.got && n.zone === now && reach(n.x, n.y)) {
        n.got = true;
        ui.cue(`piece${n.i as 0 | 1 | 2}`);
        if (nodes.every((o) => o.zone !== n.zone || o.got)) restore(n.zone);
      }
    if (side && !read && now === "oak" && Math.hypot(me.x - 1000, me.y - B - 70) < 130) {
      read = true;
      ui.cue("lamp");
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
      if (!near && ended)
        for (const f of folk)
          if (!f.says && f.t > 0.5 && Math.hypot(me.x - f.x, me.y - f.y) < 24) {
            const from = f.k % 3 ? T.AFTERWARDS : T.TALK;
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
  const dusk = new URLSearchParams(location.search).has("film") ? 18.8 : 17.7, // the film has its lamps lit
    hour = Math.max(8, Math.min(dusk, hourNow())),
    sky = CLOCK.filter(([h]) => h <= hour).pop()![1]; // it is never night in the valley
  const frame = (dt: number) => {
    const { W, H: HH, clock } = S,
      title = mode === "title",
      narrow = W < 300;
    // the camera: follows her along the street, and into the next one
    const aim = peek
        ? peek.x
        : title
          ? narrow
            ? 840 + sign.w / 2
            : 950
          : me.x + me.vx * 0.32 + (me.form === 1 ? me.face * 18 : 0),
      ease = vx === 0 ? 1 : Math.min(1, dt * (title ? 1.3 : 3.6)),
      band = document.querySelector<HTMLElement>(mode === "title" ? ".front" : ".talk"),
      lift = band && band.offsetHeight ? band.offsetHeight / S.px : 0;
    vx += (Math.max(-300 + W / 2, Math.min((me.y > ROW[2] ? END + 60 : 2240) - W / 2, aim)) - vx) * ease;
    if (W > 2500) vx = 950;
    deep +=
      ((peek && peek.t < 2.2 ? peek.row : street(title ? 60 : me.y)[0]) - deep) *
      (still ? 1 : Math.min(1, dt * (peek ? 3 : 7)));
    vs += (lift * 0.8 - vs) * (vs === 0 && title ? 1 : Math.min(1, dt * 5));
    if (cam && mode === "film") [vx, deep, vs] = [cam.x, cam.row, 0];
    cx = vx - W / 2;
    const jolt = still ? 0 : shake * 3,
      jx = Math.sin(clock * 47) * jolt,
      jy = Math.cos(clock * 53) * jolt,
      last = Math.max(0, deep - 1), // the quay sits higher: the canal is in front of it
      floor = Math.round(HH * (narrow ? 0.7 : 0.75) - last * HH * 0.1 - vs * 0.62 + (cam ? 0 : me.up * 0.16) + jy),
      ox = Math.round(cx + jx),
      eye = ox + W / 2, // whole pixels, so nobody trembles against the ground
      // places on the street in view, on those behind it (smaller steps, higher up) and on those the camera has passed
      at = (x: number, y: number): [number, number, number] => {
        const [k, z] = street(y),
          d = deep - k;
        return d >= 0
          ? [(x - eye) / (1 + 0.3 * d) + W / 2, floor + z * LOW - 42 * d, d]
          : [(x - eye) * (1 - 0.5 * d) + W / 2, floor + z * LOW - d * HH * 0.9, d];
      },
      sx = (x: number) => x - ox,
      warm: number[][] = [],
      lamp = (x: number, y: number) => {
        if (side) return sky.night[0];
        if (!whole(x, y)) return 0;
        return 1;
      },
      alive = mode === "title" || ended || home > 1000 ? 1 : 0.35 + done.size * 0.12;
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
    const down = !!todo && !todo.turn && street(todo.to.y)[0] > street(me.y)[0] + 0.4;
    for (const k of [0, 1, 2]) {
      const d = deep - k;
      if (d > 2.2 || d <= (mode === "film" ? -0.5 : -1)) continue;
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
          if (k < (ended ? 2 : FLOOR[step()]) && here)
            for (const [a, b] of ALLEYS[k])
              for (let q = 0; q < 4; q++) {
                // light runs along the ground to the next street, brighter when she has to go there
                const [px, py] = at((a + b) / 2, ROW[k] + 46 + q * 15),
                  wave = Math.floor((still ? 0 : clock) * 5 - q) % 4 === 0;
                S.draw(art.chevron, px - 12, py - 4, { on: 1, rim: 0, fog: wave ? 0 : down ? 0.2 : 0.6 });
              }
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
      if ((t.side !== undefined && t.side !== side) || (t.way && mode !== "play")) continue; // no signs in the film
      const [px, py, d] = at(t.x + t.w / 2, t.y);
      if (d > 2.2 || d <= (mode === "film" ? -0.5 : -1)) continue;
      if (t.x === 2240 && !t.side && done.size < 5) continue; // the tower
      const x = px - t.w / 2,
        high = py - t.tex.h + (t.dy ?? 0),
        [hx, hy] = at(me.x, me.y),
        near =
          mode === "play" && d < -0.1 && !t.way
            ? Math.min(1, Math.max(0, 1.6 - Math.abs(px - hx) / (t.w / 2 + 14)))
            : 0,
        y = high + near * Math.max(0, hy - 6 - high); // what stands in front sinks away as she comes, so she is always seen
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
        y = at(0, ROW[k] + 26)[1] - 100;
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
      if (mode === "film" && folk.indexOf(f) >= (SHOTS[take]?.crowd ?? 0)) continue; // only those the shot asks for
      const live = f.t > 0.4,
        a: Do = live && cheer > 0 ? "cheer" : f.act,
        run = Math.abs(f.v) > 60,
        n = run
          ? Math.floor(Math.abs(f.x) / 8) % 8 // a step for every bit of ground, so no foot slides
          : live
            ? Math.floor((clock + f.k * 0.37) * (a === "walk" ? 8 : 4)) % 8
            : f.k % 8,
        t = S.cached(`p${f.k % 24}|${n}|${a}|${dressed}`, () => citizen(f.k % 24, n, a, dressed)),
        o: Look = { fog: Math.max(0, d * 0.24), bright: 0.82 };
      add(f.y, () => {
        S.draw(art.shade, x - 15, y - 3);
        S.draw(t, x - (f.v < 0 ? FOLK.w - FOLK.cx : FOLK.cx), y - FOLK.foot, { ...o, flip: f.v < 0 });
      });
    }
    if (cam?.beasts)
      for (const k of ["wolf", "fox"] as const) {
        const wx = cam.beasts - (k === "wolf" ? 62 : 0),
          [x, y] = feet(wx, k === "wolf" ? 60 : 78),
          f = Math.floor(clock * 15 + (k === "wolf" ? 3 : 0)) % 8,
          near = Math.hypot(wx - rot[0], 0) - rot[2], // it takes hold of them from behind
          u = Math.max(0, Math.min(0.3, 0.3 - (near + 10) * 0.012)),
          n = Math.round(u * 40) / 40,
          t = S.cached(`j${k}${f}|${n}`, () => burn(beast(k, "run", f), n, k === "fox" ? 3 : 8));
        add(k === "wolf" ? 60 : 78, () =>
          S.draw(t, x - BOX.cx, y - BOX.foot - RISE, { rim: 0.4, bright: 1.1, on: 0.5 }),
        );
      }
    if (mode === "film" && side) {
      const [x, y, d] = feet(STUDENT.x, STUDENT.y),
        n = Math.floor(clock * 4) % 8,
        t = S.cached(`w${n}`, () => citizen(9, n, "sit", dressed));
      if (d > -0.4 && d < 0.6)
        add(STUDENT.y, () => {
          S.draw(art.seat, x - 18, y - 15);
          S.draw(t, x - FOLK.cx, y - FOLK.foot);
          S.draw(art.laptop, x + 5, y - 31, { on: 1, rim: 0 });
        });
    }
    if (!side) {
      const [x, y, d] = feet(tramX, 402),
        on = lamp(tramX + 70, 402);
      if ((mode !== "film" || SHOTS[take]?.side === 0) && d > -0.5 && d < 1.4) {
        if (on > 0.5) warm.push([x + 40, y - 30, 56, 1], [x + 110, y - 30, 56, 1]);
        add(402, () => S.draw(art.tram, x, y - C.TRAM, { on, fog: Math.max(0, d * 0.24) }));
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
            Math.hypot(me.x - m.x, me.y - m.y) < 60 && (done.has("crew") || !asked.includes(m.id))
              ? "wave"
              : m.k % 3 === 1
                ? "phone"
                : "stand",
          left = me.x < m.x,
          t = S.cached(`m${m.k}|${n}|${a}`, () => citizen(m.k, n, a, wear, m.look));
        add(m.y, () => {
          S.draw(art.shade, x - 15, y - 3);
          S.draw(t, x - (left ? FOLK.w - FOLK.cx : FOLK.cx), y - FOLK.foot, { flip: left, fog: Math.max(0, d * 0.24) });
          const n = asked.indexOf(m.id); // the second one was changed
          if (n >= 0 && !ended) S.draw(art.copy[+(n === 1)], x - 24, y - FOLK.foot - 14 + float(n), { on: 1, rim: 0 });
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
    if (!gone && !done.has("workshops"))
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
                  fog: side ? 0.72 : 0, // in the valley only its shadow
                },
              ),
            );
        }
    if (!gone)
      for (const n of nodes) {
        if (n.on !== side) continue;
        const [x, y, d] = feet(n.x, n.y);
        if (n.zone === step() && !n.got && d > -0.4 && d < 0.6)
          add(n.y, () =>
            S.draw(art.node[Math.floor(clock * 7 + n.i) % 4], x - 7, y - 26 + float(n.i), { on: 1, rim: 0 }),
          );
      }
    if (!gone && side) {
      if (step() === "oak")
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
      if (step() === "oak")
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
    }

    // the fox in the city and the wolf in the valley, until they are freed; the letters gnaw at them
    const own = LIVES[side],
      rising = pals.has(own) && clock - freed < HEAL;
    if (!gone && !ended && done.has("workshops") && (rising || (step() === "choice" && !pals.has(own)))) {
      const [x, y, d] = feet(...LYING[own]),
        f = Math.floor(clock * 2) % 8,
        u = rising ? Math.max(0, 0.24 * (1 - (clock - freed) / HEAL)) : 0.21 + 0.03 * Math.sin(clock * 3),
        n = Math.round(u * 50) / 50,
        t = S.cached(`b${own}${n}|${f > 3}`, () => burn(beast(own, "lie", f), n, own === "fox" ? 3 : 8));
      if (d > -0.5 && d < 0.6) {
        warm.push([x, y - 12, 46, 0.8]);
        add(LYING[own][1], () =>
          S.draw(t, x - BOX.cx, y - BOX.foot - RISE, { on: 0.4, rim: 0, bright: 1.15, flip: own === "wolf" }),
        );
      }
    }
    if (pals.has(own) && clock - freed >= HEAL && !gone) {
      const [x, y, d] = feet(mate.x, mate.y),
        w = Math.hypot(mate.vx, mate.vy),
        pose = w > 14 ? "run" : mate.idle > 0.9 ? "sit" : "stand",
        f = pose === "run" ? Math.floor(mate.stride * 8) : Math.floor(clock * 3) % 8,
        t = S.cached(`m${own}${pose}${f}`, () => beast(own, pose, f));
      if (d > -0.5 && d < 1.3)
        add(mate.y, () =>
          S.draw(t, x - (mate.face < 0 ? BOX.w - BOX.cx : BOX.cx), y - BOX.foot, {
            flip: mate.face < 0,
            rim: 0.4,
            bright: 1.1,
          }),
        );
    }
    // a column of light stands where she has to go
    if (mode === "play" && todo && !todo.turn && todo.id !== "choice" && !talk.busy) {
      const [x, y, d] = feet(todo.to.x, todo.to.y);
      if (d > -0.4 && d < 1.2)
        for (let k = 0; k < 2; k++) S.draw(art.pillar, x - 9, y - 170 - k * 170, { on: 1, rim: 0, fog: k ? 0.3 : 0 });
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
        // an arrow beside her shows the way
        if (mode === "play" && todo && !todo.turn && !talk.busy) {
          const next = route(todo.to),
            g = at(next.x, next.y),
            [gx, gy] = [g[0] - x, g[1] - foot];
          if (Math.hypot(gx, gy) > 56) {
            const n = Math.round((Math.atan2(gy, gx) / Math.PI) * 8),
              an = (n / 8) * Math.PI,
              far = 46 + (still ? 0 : Math.abs(Math.sin(clock * 3.2)) * 7);
            S.draw(
              S.cached(`arrow${n}`, () => C.arrow(an)),
              x + Math.cos(an) * far - 11,
              y - 58 + Math.sin(an) * far * 0.7 - 11,
              {
                on: 1,
                rim: 0,
              },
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
      holes =
        side || home > 1000
          ? [[W / 2, HH / 2, 9999]]
          : [
              [
                x,
                y - 26,
                title ? 0 : me.form > 0.45 || mode !== "film" ? 74 + Math.sin(clock * 2) * 2 + flash * 60 : 34,
              ],
              title || ended
                ? [...(ended ? at(newbie.x, newbie.y) : at(HOME.x, HOME.y)).slice(0, 2), ruin]
                : [0, 0, -999],
              c(HOME.x, HOME.y, home),
              ...[...heal].map(([z, r]) => c(ZONES[z][0], ZONES[z][1], r)),
              done.size === 5 ? c(newbie.x, newbie.y, 60) : [0, 0, -999],
              ...(step() === "choice" ? [c(...LYING.fox, 46)] : []),
            ],
      top = at(2277, ROW[2] + 10);
    if (side) soul[2] *= 0.25; // daylight
    if (side && rot[2] > 0) {
      const [rx, ry] = at(rot[0], rot[1]);
      S.rot = [rx, ry, rot[2]];
    } else S.rot = [0, 0, -999];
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
  if (ended) root.dataset.free = "";
  let last = performance.now();
  const loop = (now: number) => {
    const took = (now - last) / 1000,
      dt = Math.max(0, Math.min(0.05, took)); // the first frame may carry an earlier time
    last = now;
    if (root.hasAttribute("data-watch")) return requestAnimationFrame(loop); // the film is on
    tick(dt);
    frame(dt);
    if (speed.slow(took)) {
      S.soft = speed.soft;
      S.size();
    }
    requestAnimationFrame(loop);
  };
  if (ended) {
    [me.x, me.y] = [newbie.x - 40, newbie.y]; // where the card was made
    if (!root.hasAttribute("data-watch")) more();
  }
  requestAnimationFrame(loop);
  return {
    begin,
    /** From the film into the city. */
    enter: () => {
      if (mode === "title") finish();
    },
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
      if (!p || mode !== "play" || S.turn || !ended) return;
      if ((id === "crew") !== (side === 1)) turn();
      auto = { x: p[2], y: p[3], map: true };
      if (Math.hypot(p[2] - me.x, p[3] - me.y) > 160) me.fly = true;
    },
    /** For visitors who only want to look round: the whole city, repaired. */
    skip() {
      for (const z in ZONES) {
        done.add(z);
        heal.set(z, 1);
      }
      LIVES.forEach((k) => pals.add(k));
      ended = unsaved = true;
      mode = "play";
      root.dataset.free = "";
      root.dataset.mode = "play";
      ruin = 20;
      me.goal = 1;
      home = 190;
      talk.close();
    },
    save,
    again,
    state: () => ({
      mode,
      side,
      turning: S.turn > 0,
      reel,
      peek: !!peek,
      cam,
      goal: todo && {
        id: todo.id,
        turn: todo.turn,
        text: todo.text,
        next: Object.values(route({ x: todo.to.x, y: todo.to.y })),
      },
      pals: [...pals],
      unsaved,
      mate: [Math.round(mate.x), Math.round(mate.y)],
      met: asked.length,
      x: me.x,
      y: me.y,
      up: me.up,
      form: me.form,
      done: [...done],
      ended,
      near: near?.name,
    }),
    place(x: number, y: number) {
      [me.x, me.y] = [x, y];
    },
  };
}
