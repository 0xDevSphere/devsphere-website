// The people who run the club, small: hair, face and clothes as in their own photos (src/assets/team).
// Somebody added in the admin panel gets a look made from their id, until one is drawn here.
import { type Art, hash, type Pt } from "../paint";

type Three = [string, string, string]; // dark, middle, light
type Cut = "short" | "curls" | "mop" | "waves" | "long";
type Face = { eyes?: "glasses" | "shades"; beard?: "full" | "goatee" | "moustache" };
export type Look = {
  skin: [string, string];
  top: Three;
  legs: string;
  coat?: boolean; // reaches over the hips
  sleeve?: "short" | "none";
  small: number; // px shorter than the tallest
  /** What is worn over or under the top. */
  wears(a: Art, x: number, neck: number, hip: number, foot: number): void;
  head(a: Art, x: number, y: number): void;
};

const INK = "#12132a",
  WHITE = "#f1eef2",
  SUIT: Three = ["#14141f", "#23232f", "#3a3a49"],
  NAVY: Three = ["#141b33", "#212c4d", "#35456e"],
  FAIR: Look["skin"] = ["#b98468", "#e2b294"],
  WARM: Look["skin"] = ["#9a6750", "#c99273"],
  BROWN: Look["skin"] = ["#7f4f3d", "#ab7459"],
  DEEP: Look["skin"] = ["#5c382c", "#875643"],
  BLACK = ["#15121c", "#332c3d"],
  DARK = ["#241a1e", "#46343a"],
  CHESTNUT = ["#4a2f29", "#7d5545"];

/** Hair, then what is on the face. The head's middle is at `x`, `y`; it looks right. */
const head =
  (cut: Cut, [h0, h1]: string[], { eyes, beard }: Face = {}): Look["head"] =>
  (a, x, y) => {
    const lit = (i: number, j: number) => (hash(i * 3.1 + j * 7.7) > 0.72 ? h1 : h0),
      cap: Pt[] = [
        [x - 6, y + 2],
        [x - 6, y - 5],
        [x - 2, y - 8],
        [x + 4, y - 8],
        [x + 6, y - 4],
        [x + 1, y - 4],
        [x - 2, y + 1],
      ];
    if (beard === "full") a.oval(x + 0.5, y + 1, 5.5, 6.5, (i, j) => (j > y + 4 || (i < x && j > y) ? h1 : undefined)); // along the jaw
    if (beard === "goatee") a.rect(x + 2, y + 5, 4, 2, h0);
    if (beard) a.rect(x + 3, y + 3, 3, 1, beard === "full" ? h1 : h0);
    if (cut === "curls" || cut === "mop") {
      const big = cut === "curls" ? 1 : 0;
      for (const [i, j, r] of [
        [-6, -2, 3 + big],
        [-5, -6, 3.5 + big],
        [0, -8 - big, 4 + big],
        [5, -7 - big, 3 + big],
        [-7, 1, 2 + big * 1.5],
      ])
        a.oval(x + i, y + j, r, r, lit);
    } else {
      a.poly(cap, h0);
      a.line(x - 3, y - 7, x + 3, y - 7, h1);
    }
    if (cut === "long") {
      a.poly(
        [
          [x - 7, y - 5],
          [x - 2, y - 6],
          [x - 3, y + 6],
          [x - 4, y + 21],
          [x - 10, y + 20],
          [x - 9, y + 6],
        ],
        (i) => ((i + 60) % 4 < 1 ? h1 : h0),
      );
    }
    if (cut === "waves")
      for (const [i, j, r] of [
        [-6, -2, 3.5],
        [-7, 3, 3.5],
        [-6, 8, 4],
        [-8, 12, 3],
      ])
        a.oval(x + i, y + j, r, r, lit);
    if (eyes === "shades") {
      a.line(x - 2, y - 2, x + 2, y - 2, INK);
      a.rect(x + 1, y - 2, 6, 3, INK);
      a.rect(x + 4, y - 2, 1, 1, "#8fb6d8");
    }
    if (eyes === "glasses") {
      a.line(x - 2, y - 2, x + 1, y - 2, INK);
      a.rect(x + 1, y - 3, 6, 5, INK);
      a.rect(x + 2, y - 2, 4, 3, "#d5e4ec");
      a.rect(x + 4, y - 1, 1, 2, INK);
    }
  };
/** A jacket worn open over a shirt. */
const open =
  (shirt: string, tie?: string): Look["wears"] =>
  (a, x, neck, hip) => {
    a.poly(
      [
        [x, neck],
        [x + 4, neck],
        [x + 5, neck + 7],
        [x + 4, hip - 1],
        [x + 2, hip - 1],
        [x + 1, neck + 8],
      ],
      shirt,
    );
    if (tie) for (let j = neck + 1; j < hip - 4; j++) a.rect(x + 3, j, 2, 1, Math.round(j) % 3 ? tie : "#8b8ba0");
  };

const LOOKS: Record<string, Look> = {
  // black suit, white shirt, dotted tie
  amith: {
    skin: DEEP,
    top: SUIT,
    legs: "#1a1a26",
    small: 0,
    wears: open(WHITE, INK),
    head: head("mop", BLACK, { beard: "full" }),
  },
  // navy blazer, open collar, glasses
  harshul: {
    skin: WARM,
    top: NAVY,
    legs: "#1a2340",
    small: 2,
    wears: open("#dfe0f4"),
    head: head("short", BLACK, { eyes: "glasses", beard: "full" }),
  },
  // light blue sleeveless top, jeans, a brown strap
  priyanka: {
    skin: WARM,
    top: ["#56779f", "#7fa3cb", "#a9c6e2"],
    legs: "#222c48",
    sleeve: "none",
    small: 6,
    wears(a, x, neck, hip) {
      a.line(x - 4, neck + 1, x + 4, hip - 3, "#6f4636");
      a.rect(x + 1, neck, 4, 2, "#c3d8ec");
    },
    head: head("long", CHESTNUT),
  },
  // white T-shirt with black edges
  maziha: {
    skin: BROWN,
    top: ["#b9b4c4", "#e6e2ea", "#ffffff"],
    legs: "#2b3558",
    sleeve: "short",
    small: 6,
    wears(a, x, neck, hip) {
      a.rect(x - 4, neck, 9, 2, INK);
      a.rect(x - 6, hip + 1, 12, 1, "#cfcad8");
    },
    head: head("waves", BLACK),
  },
  // black top, a gold chain for a belt, a skirt in black and white
  aishwarya: {
    skin: DEEP,
    top: ["#0f0e17", "#1d1b29", "#322f42"],
    legs: DEEP[0],
    sleeve: "none",
    small: 4,
    wears(a, x, neck, hip, foot) {
      a.poly(
        [
          [x - 5, hip - 3],
          [x + 5, hip - 3],
          [x + 8, foot - 9],
          [x - 9, foot - 9],
        ],
        (i, j) => ((j + Math.abs(((i + 60) % 6) - 3)) % 4 < 2 ? WHITE : INK),
      );
      for (let i = -6; i < 6; i++) a.rect(x + i, hip - 5 + (i & 1), 1, 2, "#d9b14a");
      a.rect(x + 3, neck + 5, 2, 2, WHITE);
    },
    head: head("long", BLACK),
  },
  // black blazer over a white top
  merin: {
    skin: FAIR,
    top: SUIT,
    legs: "#1a1a26",
    coat: true,
    small: 5,
    wears: open(WHITE),
    head: head("long", BLACK),
  },
  // black T-shirt with white letters, blue lenses
  taufeeq: {
    skin: WARM,
    top: ["#17171f", "#2a2a35", "#41414f"],
    legs: "#39415f",
    sleeve: "short",
    small: 1,
    wears(a, x, neck) {
      for (const i of [-3, -1, 0, 2, 4]) a.rect(x + i, neck + 8, 1, 2, WHITE);
    },
    head: head("mop", CHESTNUT, { eyes: "shades", beard: "full" }),
  },
  // grey shirt, a dark ribbon for the pass
  samarth: {
    skin: BROWN,
    top: ["#6d6a70", "#98949a", "#bdb8ba"],
    legs: "#23263a",
    small: 2,
    wears(a, x, neck, hip) {
      a.line(x - 1, neck + 1, x + 2, hip - 7, INK, 2);
      a.rect(x + 1, hip - 7, 4, 5, WHITE);
    },
    head: head("short", DARK, { eyes: "shades", beard: "goatee" }),
  },
  // long blue kurta, a dark scarf hanging down, big curls
  ritam: {
    skin: BROWN,
    top: ["#24365f", "#3a5287", "#5a75ab"],
    legs: "#1b2138",
    coat: true,
    small: 3,
    wears(a, x, neck, hip) {
      a.rect(x - 5, neck - 1, 10, 4, "#2b2230");
      a.rect(x - 4, neck + 2, 3, hip - neck + 5, "#2b2230");
      a.rect(x + 3, neck + 2, 3, hip - neck + 2, "#3d3142");
    },
    head: head("curls", BLACK, { eyes: "shades" }),
  },
  // white shirt, dark trousers, clear glasses
  yashas: {
    skin: WARM,
    top: ["#b4b6cc", "#dfe0ee", "#ffffff"],
    legs: "#20222f",
    small: 1,
    wears(a, x, neck, hip) {
      for (let j = neck + 4; j < hip - 4; j += 4) a.rect(x + 3, j, 1, 1, "#8d8fa8");
      a.rect(x - 6, hip - 4, 12, 2, INK);
    },
    head: head("short", BLACK, { eyes: "glasses", beard: "moustache" }),
  },
};

const pick = <T>(from: readonly T[], v: number) => from[Math.floor(v * from.length)];
/** Always the same for the same id. */
export const lookOf = (id: string): Look => {
  if (Object.hasOwn(LOOKS, id)) return LOOKS[id];
  let n = 7;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 100003;
  const r = (q: number) => hash(n * 0.37 + q),
    TOPS: Three[] = [
      ["#4a2740", "#743b59", "#a05a76"],
      ["#1f4149", "#2f656c", "#4d9096"],
      ["#3d3457", "#5b4d7e", "#8272a8"],
      ["#23304f", "#35507a", "#5278a6"],
      ["#5b5668", "#8a8598", "#b9b3c4"],
    ];
  return {
    skin: pick([FAIR, WARM, BROWN, DEEP], r(1)),
    top: pick(TOPS, r(2)),
    legs: pick(["#1d2140", "#2b2540", "#39415f"], r(3)),
    coat: r(4) > 0.6,
    sleeve: r(4) < 0.3 ? "short" : undefined,
    small: Math.round(r(5) * 6),
    wears: r(6) > 0.5 ? open(pick([WHITE, "#cdd8ee", "#2a2a35"], r(7))) : () => {},
    head: head(pick(["short", "curls", "mop", "waves", "long"], r(8)), pick([BLACK, DARK, CHESTNUT], r(9)), {
      eyes: r(10) > 0.65 ? "glasses" : undefined,
    }),
  };
};
