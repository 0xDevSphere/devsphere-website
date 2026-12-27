// The contribution card: a small scene and a few words, every part of it chosen by its owner. All of it is painted here.
import { Art, hash, toCanvas } from "./paint";
import { beak, lantern, owl, ravenFlying, ravenPerched, type Pose } from "./birds";
import { beast, BOX as PAW, type Beast, type Pose as Rest } from "./city/beasts";
import { her, BOX as HER } from "./city/her";
import * as C from "./city/art";
import { cottage, hills, mountains, snowy, tree } from "./world";

/** Every choice there is, and its answers in order. The first one is what a new card starts with. */
export const CHOICES = {
  Title: [
    "Contributor",
    "Backup keeper",
    "Lamp lighter",
    "Friend of the fox",
    "Friend of the wolf",
    "Explorer",
    "None",
  ],
  Letters: ["Pixel", "Plain", "Capitals"],
  Date: ["Shown", "Hidden"],
  Who: ["Raven", "Her", "Fox", "Wolf", "Owl"],
  Pose: ["Rest", "Look", "Move", "Greet"],
  Facing: ["Right", "Left"],
  Friend: ["Nobody", "Fox", "Wolf", "Owl", "Raven", "Her"],
  "Friend’s pose": ["Rest", "Look", "Move", "Greet"],
  Place: ["Street", "Valley", "Harbour", "Rooftop", "Tram", "Lost code", "Forest", "Open sky"],
  Sky: ["Night", "Dusk", "Dawn", "Day", "Aurora", "Storm"],
  Moon: ["Full", "Big", "Crescent", "None"],
  Weather: ["Clear", "Snow", "Rain", "Stars", "Petals", "Fireflies", "Sky lanterns", "Falling letters"],
  Layout: ["Left", "Right", "Wide", "Poster"],
  Paper: ["Cream", "Navy", "Plum", "Rose", "Sky", "Slate", "Lilac", "Ink", "Sand", "Wine", "Steel", "White", "My own"],
  Accent: ["Gold", "Cyan", "Pink", "Violet", "Blue", "White", "Red", "Lilac", "Navy", "My own"],
  Frame: ["Line", "Double", "Corners", "Stitched", "Film", "None", "Dashes", "Ticket"],
  Mark: ["Blocks", "My pattern", "Hash", "None", "Stars", "Paw prints"],
} as const;
export type Choice = keyof typeof CHOICES;
/** The maker shows one group at a time. */
export const GROUPS: [string, Choice[]][] = [
  ["Words", ["Title", "Letters", "Date"]],
  ["Characters", ["Who", "Pose", "Facing", "Friend", "Friend’s pose"]],
  ["Scene", ["Place", "Sky", "Moon", "Weather"]],
  ["Style", ["Layout", "Paper", "Accent", "Frame", "Mark"]],
];
/** `paper` and `accent`: the visitor's own colours, used when "My own" is picked. */
export type Card = Record<Choice, number> & { who: string; line: string; paper: string; accent: string };
export const PAPER = [
  ["#fbf4e6", "#28325a"],
  ["#28325a", "#fbf4e6"],
  ["#4a2a4e", "#fdeef4"],
  ["#eec6cf", "#4a2140"],
  ["#b7d0dc", "#1f2c4e"],
  ["#55608a", "#fbf4e6"],
  ["#cdc3e6", "#2f2752"],
  ["#17121f", "#e9e4f5"],
  ["#e3d3b4", "#3a2c3e"],
  ["#5e2338", "#fbe9e4"],
  ["#a9b4c2", "#1c2440"],
  ["#ffffff", "#1c1a2a"],
];
export const ACCENT = [
  "#e2b23c",
  "#5fc4cc",
  "#d4648c",
  "#8f6fc3",
  "#4f86d0",
  "#ffffff",
  "#c23b4e",
  "#b9a4e4",
  "#28325a",
];
/** The ink that can be read on a paper of any colour. */
const inkOn = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 130 ? "#1f1a30" : "#fbf4e6";
};
// for each sky: its bands from the top, and how much of its own colour a thing keeps in that light
const SKY: [string[], number[]][] = [
  [
    ["#141a38", "#1d2650", "#2a3568", "#3d4a82"],
    [0.5, 0.56, 0.86],
  ],
  [
    ["#3a2f62", "#694a80", "#a2658f", "#dc96a0"],
    [0.8, 0.64, 0.8],
  ],
  [
    ["#7f8fc0", "#aba6cc", "#dab9cb", "#f6d8cf"],
    [0.96, 0.88, 0.94],
  ],
  [
    ["#7fb0d4", "#9cc4de", "#bcd8e6", "#dbeaf0"],
    [1, 1, 1],
  ],
  [
    ["#101638", "#1f3a6a", "#3f8f9f", "#7a6fb8"],
    [0.52, 0.62, 0.88],
  ],
  [
    ["#2b2f44", "#434962", "#5f6780", "#8089a0"],
    [0.62, 0.64, 0.74],
  ],
];

/** Twenty-five squares, the same on both sides, that belong to one name. */
export function pattern(name: string): boolean[] {
  let n = 7;
  for (const c of name.toLowerCase()) n = (n * 31 + c.charCodeAt(0)) % 100003;
  const half = Array.from({ length: 15 }, () => (n = (n * 48271 + 11) % 2147483647) / 2147483647 > 0.48);
  return Array.from({ length: 25 }, (_, i) => half[Math.floor(i / 5) * 3 + Math.min(i % 5, 4 - (i % 5))]);
}

/** Paints the card on a canvas of 320 x 180. The pixel font must be loaded. */
export function paintCard(c: HTMLCanvasElement, k: Card, day: string) {
  const g = c.getContext("2d", { willReadFrequently: true })!,
    is = (what: Choice) => CHOICES[what][k[what]] as string,
    [paper, ink] = PAPER[k.Paper] ?? [k.paper, inkOn(k.paper)],
    accent = ACCENT[k.Accent] ?? k.accent,
    dark = is("Sky") === "Night" || is("Sky") === "Aurora",
    [bands, light] = SKY[k.Sky],
    wide = is("Layout") === "Wide",
    poster = is("Layout") === "Poster",
    // the scene's window, and the words' column
    v =
      wide || poster
        ? { x: 0, y: 0, w: 320, h: wide ? 112 : 180 }
        : { x: is("Layout") === "Left" ? 0 : 190, y: 0, w: 130, h: 180 },
    ground = v.y + v.h - (wide ? 9 : poster ? 66 : 16);
  g.imageSmoothingEnabled = false;
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  box(0, 0, 320, 180, paper);
  g.save();
  g.beginPath();
  g.rect(v.x, v.y, v.w, v.h);
  g.clip();
  /** A painting in the light of this sky; its lamps keep their own. `far` lets the sky through. */
  const put = (a: Art, x: number, y: number, o: { flip?: boolean; far?: number; own?: number } = {}) => {
    const t = new Art(a.w, a.h),
      haze = [1, 3, 5].map((i) => parseInt(bands[2].slice(i, i + 2), 16));
    for (let i = 0; i < a.d.length; i += 4) {
      const lamp = a.d[i + 3] === 180;
      for (let q = 0; q < 3; q++) {
        const col = a.d[i + q] * (lamp ? 1 : light[q] + (1 - light[q]) * (o.own ?? 0));
        t.d[i + q] = col + (haze[q] - col) * (o.far ?? 0);
      }
      t.d[i + 3] = a.d[i + 3];
    }
    g.save();
    g.translate(Math.round(x) + (o.flip ? a.w : 0), Math.round(y));
    if (o.flip) g.scale(-1, 1);
    g.drawImage(toCanvas(t), 0, 0);
    g.restore();
  };
  const row = (a: Art, y: number, o = {}) => {
    for (let x = v.x; x < v.x + v.w; x += a.w) put(a, x, y, o);
  };

  // the sky
  const high = ground - v.y;
  for (let y = 0; y < v.h; y++)
    for (let x = 0; x < v.w; x += 2) {
      const at = Math.min(3.99, (y / high) * 4),
        up = at % 1 > 0.72 && (x / 2 + y) % 2 === 0 ? 1 : 0;
      box(v.x + x, v.y + y, 2, 1, bands[Math.min(3, Math.floor(at) + up)]);
    }
  const size = is("Moon") === "Big" ? 26 : 13,
    moon = new Art(size * 2, size * 2);
  moon.oval(size, size, size - 1, size - 1, (x, y) =>
    is("Moon") === "Crescent" && Math.hypot(x - 8, y - 10) < 10 ? undefined : dark ? "!f4f1ff" : "!fff3d6",
  );
  if (dark && is("Moon") === "Full")
    for (const [x, y, r] of [
      [9, 9, 3],
      [16, 15, 4],
      [10, 18, 2],
    ])
      moon.oval(x, y, r, r, "!d5d3ee");
  if (is("Moon") !== "None") put(moon, v.x + v.w * (wide || poster ? 0.8 : 0.66) - size + 13, v.y + 14);
  if (is("Weather") === "Stars" || dark)
    for (let i = 0; i < (is("Weather") === "Stars" ? 90 : 22) * (v.w / 130); i++) {
      const big = is("Weather") === "Stars" && i % 9 === 0 ? 2 : 1;
      box(v.x + hash(i * 3.3) * v.w, v.y + hash(i * 7.9) * high * 0.7, big, big, i % 4 ? "#dfe4ff" : "#9ff5ee");
    }

  // the place
  const place = is("Place"),
    snow = is("Weather") === "Snow",
    cap = (a: Art) => (snow ? snowy(a, 3, true) : a),
    base = (cols: string[], h = 40) => {
      const a = new Art(64, h);
      a.rect(0, 0, 64, h, (x, y) =>
        y < 2 ? cols[2] : hash(Math.floor(x / 8) * 3.1 + Math.floor(y / 4) * 17) > 0.66 ? cols[1] : cols[0],
      );
      return a;
    };
  if (place === "Valley") {
    row(mountains(80), ground - 92, { far: 0.45 });
    row(hills(60), ground - 58, { far: 0.2 });
    put(cap(cottage(92, 1, true)), v.x + v.w * 0.42, ground - 143);
    put(cap(tree(96, 0)), v.x - 12, ground - 95);
    if (v.w > 200) put(cap(tree(110, 1)), v.x + 262, ground - 108);
  } else if (place === "Forest") {
    row(hills(60), ground - 58, { far: 0.4 });
    for (let x = v.x - 30, i = 0; x < v.x + v.w; x += 34, i++) put(cap(tree(84, i % 2)), x, ground - 84, { far: 0.35 });
    for (let x = v.x - 40, i = 1; x < v.x + v.w; x += v.w - 34, i++) put(cap(tree(118, i % 2)), x, ground - 116);
  } else if (place === "Open sky") {
    row(mountains(80), ground - 62, { far: 0.5 });
  } else if (place === "Harbour") {
    row(C.skyline(320, 78, 0), ground - 84, { far: 0.4 });
    row(C.skyline(320, 58, 1), ground - 60, { far: 0.15 });
  } else if (place === "Rooftop") {
    row(C.skyline(320, 96, 0), ground - 70, { far: 0.4 });
    row(C.skyline(320, 70, 1), ground - 38, { far: 0.15 });
  } else {
    row(C.skyline(320, 150, 0), ground - 152, { far: 0.45 });
    for (let x = v.x - 14, i = 3; x < v.x + v.w; i++) {
      const h = C.house(i, 74, 1, i % 4);
      put(cap(h.art), x, ground - h.art.h);
      x += h.art.w - 6;
    }
  }
  if (place === "Tram") put(C.tram(), v.x + v.w / 2 - 75, ground - C.TRAM - 1);
  if (place === "Lost code")
    for (let x = v.x + 2, i = 0; x < v.x + v.w; x += 32, i++)
      if (hash(i * 4.7 + 1) > 0.3) put(C.rift(i, i % 2), x, ground - 148 + hash(i) * 14);
  if (place === "Rooftop") {
    const roof = new Art(320, 70);
    roof.rect(0, 0, 320, 70, (x, y) =>
      y < 3 ? "#7d739c" : y % 8 === 2 || (x + (y >> 3) * 7) % 14 === 0 ? "#322d4c" : "#4f476e",
    );
    roof.rect(0, 0, 320, 3, "#8b82aa");
    put(roof, 0, ground - 3);
  } else if (snow) row(base(["#dfe6f0", "#cdd8e8", "#fbfdff"], 70), ground - 3);
  else if (["Valley", "Forest", "Open sky"].includes(place))
    row(base(["#8f7fa0", "#a08fb0", "#b7a6c2"], 70), ground - 3);
  else if (place === "Harbour") row(C.quay(160, 70), ground - 3);
  else row(base(["#4d4c6c", "#5f5d7e", "#767293"], 70), ground - 3);

  // who stands there
  /** Its feet are at `x` on the ground. `small` is the friend. */
  const stand = (who: string, x: number, pose: number, flip: boolean) => {
    const own = { flip, own: 0.55 },
      hang = (px: number, py: number) => {
        // light falls from the lantern in three steps
        for (const [r, a] of [
          [30, 0.1],
          [20, 0.13],
          [11, 0.2],
        ]) {
          g.fillStyle = `rgb(120 235 230 / ${a})`;
          for (let y = -r; y <= r; y++) {
            const w = Math.round(Math.sqrt(r * r - y * y));
            g.fillRect(Math.round(px) - w, Math.round(py) + y + 14, w * 2, 1);
          }
        }
        put(lantern(13, 1), px - 6, py);
      };
    if (who === "Raven") {
      const s = 62;
      if (pose === 2) {
        const a = ravenFlying(s, 1, 8, { hero: true });
        put(a, x - a.w / 2, ground - a.h - 26, own);
        return;
      }
      const look = (["", "look", "", "stretch"] as Pose[])[pose],
        a = ravenPerched(s, { hero: true, pose: look }),
        [bx, by] = beak(look),
        left = x - a.w / 2,
        mouth = left + (flip ? a.w - bx * s : bx * s);
      put(a, left, ground - s * 0.88, own);
      hang(mouth, ground - s * 0.88 + by * s);
    } else if (who === "Her") {
      const a = her({ stride: 0.12, pace: [0, 1, 1.6, 0][pose], wind: 0.3, blink: false, raise: pose === 3 ? 1 : 0 });
      put(a, x - (flip ? HER.w - HER.cx : HER.cx), ground - HER.foot, own);
    } else if (who === "Owl") {
      const a = owl(46, [0, 2, -2, 0][pose], pose === 2 ? 1 : 0, false, pose === 3);
      put(a, x - 23, ground - 54, own);
    } else {
      const a = beast(who.toLowerCase() as Beast, (["sit", "stand", "run", "lie"] as Rest[])[pose], 2);
      put(a, x - (flip ? PAW.w - PAW.cx : PAW.cx), ground - PAW.foot, own);
    }
  };
  const mate = is("Friend") !== "Nobody" && is("Friend") !== is("Who"),
    mid = v.x + v.w / 2,
    apart = v.w > 200 ? 34 : 29,
    room = v.w < 200 && [is("Who"), is("Friend")].includes("Raven") ? 5 : 0; // for its lantern
  if (mate) stand(is("Friend"), mid + apart + room, k["Friend’s pose"], true);
  stand(is("Who"), mate ? mid - apart - room : mid - 4, k.Pose, is("Facing") === "Left");

  // the weather is in front
  const n = v.w * v.h;
  if (snow)
    for (let i = 0; i < n / 260; i++)
      box(
        v.x + hash(i * 1.7) * v.w,
        v.y + hash(i * 5.1) * v.h,
        1 + (i % 4 === 0 ? 1 : 0),
        1 + (i % 4 === 0 ? 1 : 0),
        "#ffffff",
      );
  if (is("Weather") === "Rain")
    for (let i = 0; i < n / 300; i++) {
      const [x, y] = [v.x + hash(i * 1.7) * v.w, v.y + hash(i * 5.1) * v.h];
      box(x, y, 1, 4, "#a9c4ec");
      box(x - 1, y + 4, 1, 3, "#a9c4ec");
    }
  if (is("Weather") === "Petals")
    for (let i = 0; i < n / 420; i++)
      box(v.x + hash(i * 1.7) * v.w, v.y + hash(i * 5.1) * v.h, 2 + (i % 2), 2, i % 3 ? "#f0a3b8" : "#fbdde4");
  if (is("Weather") === "Fireflies")
    for (let i = 0; i < n / 700; i++) {
      const [x, y] = [v.x + hash(i * 1.7) * v.w, ground - hash(i * 5.1) * 70];
      box(x - 1, y - 1, 4, 4, "rgb(255 226 130 / 0.3)");
      box(x, y, 2, 2, "#fff0ae");
    }
  if (is("Weather") === "Sky lanterns")
    for (let i = 0; i < n / 1100; i++) {
      const [x, y, s] = [v.x + hash(i * 1.7) * v.w, v.y + hash(i * 5.1) * high * 0.75, 3 + (i % 3)];
      box(x - 2, y - 2, s + 4, s + 5, "rgb(255 205 110 / 0.22)");
      box(x, y, s, s + 1, "#ffd98a");
      box(x, y + s, s, 1, "#c2607a");
    }
  if (is("Weather") === "Falling letters") {
    g.font = '10px "Jersey 10"';
    for (let i = 0; i < n / 380; i++) {
      g.fillStyle = i % 4 ? "rgb(120 214 222 / 0.55)" : "#c9f6f4";
      g.fillText(
        "01{}<>#/;=+*"[i % 12],
        v.x + Math.floor((hash(i * 1.7) * v.w) / 8) * 8,
        Math.round(v.y + hash(i * 5.1) * v.h),
      );
    }
  }
  g.restore();

  // the words
  const font = is("Letters") === "Plain" ? getComputedStyle(document.body).fontFamily : '"Jersey 10"',
    t = wide
      ? { x: 16, y: 112, w: 196 }
      : poster
        ? { x: 16, y: 116, w: 196 }
        : { x: is("Layout") === "Left" ? 144 : 14, y: 14, w: 162 };
  if (poster) box(0, 118, 320, 62, paper);
  const words = (s: string, y: number, size: number, col: string, bold = false) => {
    if (is("Letters") === "Capitals") s = s.toUpperCase();
    g.fillStyle = col;
    const plain = font !== '"Jersey 10"';
    size = plain ? size * 0.8 : size;
    do g.font = `${bold && plain ? 700 : plain ? 500 : 400} ${size}px ${font}`;
    while (g.measureText(s).width > t.w && --size > 7);
    g.fillText(s, t.x, y);
  };
  // a long line breaks once
  const cut = k.line.length > 24 ? k.line.lastIndexOf(" ", Math.ceil(k.line.length / 2) + 4) : -1,
    lines = cut > 0 && !wide && !poster ? [k.line.slice(0, cut), k.line.slice(cut + 1)] : [k.line],
    name = k.who || "New contributor",
    title = is("Title") === "None" ? "" : is("Title"),
    when = is("Date") === "Shown" ? day : "";
  if (wide || poster) {
    const y = poster ? 118 : 112;
    words(name, y + 25, 28, ink, true);
    words(k.line, y + 39, 15, ink);
    words([title ? "DevSphere" : "DevSphere, RV University", title, when].filter(Boolean).join("   "), y + 51, 12, ink);
    box(0, y, 320, 3, accent);
  } else {
    words("DevSphere, RV University", 32, 16, ink);
    box(t.x, 39, 34, 3, accent);
    words(name, 72, 34, ink, true);
    lines.forEach((l, i) => words(l, 91 + i * 16, 18, ink));
    words(title, when ? 152 : 164, 15, ink);
    words(when, 166, 15, ink);
  }
  const mx = wide || poster ? 226 : t.x,
    my = wide || poster ? (poster ? 130 : 126) : 115;
  if (is("Mark") === "Blocks")
    for (let i = 0; i < (wide || poster ? 4 : 5); i++) {
      if (i) box(mx + i * 22 - 7, my + 10, 8, 2, ink);
      box(mx + i * 22, my + 3, 15, 15, ink);
      box(mx + 2 + i * 22, my + 5, 11, 11, accent);
    }
  if (is("Mark") === "My pattern")
    pattern(k.who || "you").forEach((on, i) => {
      const s = wide || poster ? 7 : 5;
      box(mx + (i % 5) * s, my + Math.floor(i / 5) * s - 1, s, s, on ? accent : ink);
    });
  if (is("Mark") === "Hash") {
    let h = "0x";
    for (let i = 0; i < 10; i++)
      h += Math.floor(
        hash(i * 9.1 + k.who.length * 3 + (k.who.charCodeAt(i % (k.who.length || 1)) || 7)) * 16,
      ).toString(16);
    g.font = '20px "Jersey 10"';
    g.fillStyle = ink;
    g.fillText(h, mx, my + 18);
    box(mx, my + 22, g.measureText(h).width, 2, accent);
  }

  if (is("Mark") === "Stars")
    for (let i = 0; i < 4; i++)
      for (const [x, y, w, h] of [
        [6, 0, 3, 15],
        [0, 6, 15, 3],
        [3, 3, 9, 9],
      ])
        box(mx + i * 21 + x, my + 3 + y, w, h, accent);
  if (is("Mark") === "Paw prints")
    for (let i = 0; i < 4; i++) {
      const [x, y] = [mx + i * 22, my + (i % 2 ? 2 : 8)];
      box(x + 3, y + 6, 8, 6, accent);
      for (const [dx, dy] of [
        [0, 4],
        [3, 1],
        [8, 1],
        [11, 4],
      ])
        box(x + dx, y + dy, 3, 3, accent);
    }

  // the frame
  const edge = (d: number, w: number, col: string) => {
    box(d, d, 320 - d * 2, w, col);
    box(d, 180 - d - w, 320 - d * 2, w, col);
    box(d, d, w, 180 - d * 2, col);
    box(320 - d - w, d, w, 180 - d * 2, col);
  };
  const frame = is("Frame");
  if (frame === "Line") edge(0, 4, ink);
  if (frame === "Double") {
    edge(0, 3, ink);
    edge(5, 1, accent);
  }
  if (frame === "Corners")
    for (const [x, y] of [
      [3, 3],
      [297, 3],
      [3, 157],
      [297, 157],
    ]) {
      box(x, y < 90 ? y : y + 17, 20, 3, accent);
      box(x < 160 ? x : x + 17, y, 3, 20, accent);
    }
  if (frame === "Stitched") {
    edge(0, 7, ink);
    for (let x = 6; x < 312; x += 10) for (const y of [3, 176]) box(x, y, 5, 1, accent);
    for (let y = 8; y < 172; y += 10) for (const x of [3, 316]) box(x, y, 1, 5, accent);
  }
  if (frame === "Dashes") {
    for (let x = 4; x < 312; x += 12) for (const y of [4, 174]) box(x, y, 7, 2, ink);
    for (let y = 4; y < 172; y += 12) for (const x of [4, 314]) box(x, y, 2, 7, ink);
  }
  if (frame === "Ticket") {
    edge(0, 3, accent);
    for (let y = 8; y < 176; y += 14) for (const x of [0, 314]) box(x, y, 6, 7, accent);
  }
  if (frame === "Film") {
    for (const y of [0, 169]) {
      box(0, y, 320, 11, "#17121f");
      for (let x = 5; x < 320; x += 14) box(x, y + 3, 7, 5, accent);
    }
  }
}

/** The finished card, four times as large, as a picture to keep. */
export function bigCard(c: HTMLCanvasElement) {
  const big = document.createElement("canvas");
  [big.width, big.height] = [1280, 720];
  const b = big.getContext("2d")!;
  b.imageSmoothingEnabled = false;
  b.drawImage(c, 0, 0, 1280, 720);
  return big.toDataURL("image/png");
}
