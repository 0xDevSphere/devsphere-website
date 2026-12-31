import { Art, hash, mood, SHADOW } from "./paint";
import * as W0 from "./world";
import { beak, headroom, idle, lantern, owl, ravenFlying, ravenPerched, type Pose } from "./birds";

import {
  FALLS,
  FIELDS,
  CLOCK,
  CURSED_FIELDS,
  DOOM,
  NIGHT,
  STACK,
  clock24,
  dress,
  hourNow,
  rgb,
  type Hour,
} from "./light";
import { GROUND, SKY, SPRITE, VS } from "./shaders";
import { pace } from "./pace";
import { startLetters, type Shade } from "./letters";
import { facing, startLamplight } from "./lamplight";

export { clock24, dress, hourNow };

type Tex = { t: WebGLTexture; w: number; h: number };
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
interface Thing {
  x: number;
  art: Tex;
  i: number;
}
interface Bird {
  x: number;
  y: number;
  s: number;
  flip: boolean;
  note?: boolean;
  away: number;
  seed: number;
}
interface Folk {
  x: number;
  act: W0.Act;
  k: number;
  i: number;
  flip: boolean;
  says: number;
}
interface Owl {
  x: number;
  y: number;
  s: number;
  glasses: boolean;
  i: number;
}

const SUNRISE = 5.9,
  SUNSET = 18.6,
  moonPhase = () => ((Date.now() / 864e5 - 10962.76) / 29.530588) % 1; // from the new moon of 6 January 2000
// what the shader draws on the floor, so nothing grows on it
const HILL = 32,
  stream = (X: number) => 3.1 + 0.9 * Math.sin(X * 0.0023) + 0.4 * Math.sin(X * 0.0061),
  river = (X: number, z: number) => Math.abs(z - stream(X)) < 0.75,
  soft = (a: number, b: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const hill = (X: number, z: number) =>
  z < 1.25
    ? 0
    : z *
      HILL *
      soft(1.25, 3, z) *
      (0.5 +
        0.28 * Math.sin((X * 0.0105) / (1 + 0.1 * z) + Math.log2(z) * 2.6) +
        0.22 * Math.sin((X * 0.0046) / (1 + 0.06 * z) - Math.log2(z) * 4.1 + 1.3)) *
      soft(0.4, 1.5, Math.abs(z - stream(X)));
const fog = (z: number) => 1 - Math.exp(-Math.max(0, z - 1) * 0.115);

/** Starts the valley behind the page. Returns false when the browser cannot run it. */
export async function startStory(canvas: HTMLCanvasElement, progress: (p: number) => void) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false })!;
  if (!gl) return false;
  const root = document.documentElement,
    breathe = () => new Promise((r) => setTimeout(r));
  const program = (fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(
        gl
          .getAttachedShaders(p)!
          .map((s) => gl.getShaderInfoLog(s))
          .join("\n"),
      );
    const at: Record<string, WebGLUniformLocation | null> = {};
    return { p, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const pSky = program(SKY),
    pGround = program(GROUND),
    pSprite = program(SPRITE);
  gl.bindVertexArray(gl.createVertexArray());
  const upload = (a: Art, tile = false): Tex => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, a.w, a.h * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, facing(a, tile));
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, tile ? gl.REPEAT : gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { t, w: a.w, h: a.h };
  };
  progress(0.15);
  await breathe();

  await document.fonts.load('20px "Jersey 10"', "A");
  const letters = startLetters(gl, program),
    lamplight = startLamplight(gl, program),
    ring = { x: 0, y: 0, r: 0 }, // the raven's light, where the scene shows its letters
    allLetters = new URLSearchParams(location.search).get("letters") === "all"; // an experiment: ?letters=all prints the whole scene

  // sizes: one art px is `px` CSS px, always whole
  let px = 3,
    W = 0,
    H = 0,
    ground = 0,
    rise = 0,
    POLE = 132,
    narrow = false,
    high0 = 0; // rise: eye height, so the horizon sits that far above the feet
  const speed = pace();
  // the tallest the screen gets once a phone's address bar has slid away: the picture always reaches the bottom
  const tallest = Object.assign(document.createElement("div"), { hidden: false });
  tallest.style.cssText = "position:fixed;top:0;width:0;height:100lvh;visibility:hidden";
  document.body.append(tallest);
  /** True when the picture has another size than before. */
  const size = () => {
    const w = innerWidth,
      touch = matchMedia("(pointer: coarse)").matches,
      sharp = devicePixelRatio >= 2 ? 1.5 : 2;
    high0 = touch ? Math.max(innerHeight, tallest.offsetHeight) : innerHeight;
    narrow = matchMedia(STACK).matches;
    px = (narrow ? w < 600 : high0 < 560) ? sharp : high0 > 1300 && w > 1900 ? 4 : 3;
    if (speed.soft > 1) px += narrow ? 0.5 : 1;
    W = Math.ceil(w / px);
    H = Math.ceil(high0 / px);
    ground = narrow ? Math.round(H * 0.6) : H - Math.round(Math.min(H * 0.17, 60)); // tall screens: the scene sits above the text
    rise = Math.round(narrow ? Math.min(H * 0.2, 92) : H * 0.3);
    POLE = Math.round(Math.max(64, Math.min(132, narrow ? ground * 0.32 : Math.min(ground * 0.5, ground - 152)))); // room above the raven for its words
    const fine = speed.soft ? 1 : 2; // two px for each art px: enough for the letters, and no more to fill
    if (canvas.width === W * fine && canvas.height === H * fine && canvas.style.width === `${W * px}px`) return false;
    canvas.width = W * fine;
    canvas.height = H * fine;
    lamplight.size(W, H);
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${H * px}px`;
    return true;
  };
  size();

  const paintAs = () => {
    W0.look.fest = dress.fest ?? dress.now.fest;
    mood.cursed = W0.look.fest === "halloween";
    W0.look.season = mood.cursed ? "autumn" : (dress.season ?? dress.now.season);
    root.dataset.season = W0.look.season;
    root.dataset.fest = W0.look.fest;
  };
  paintAs();
  const SP = 172,
    SAG = 20,
    makers: [string, () => Art, boolean?][] = [
      ["mountains", () => W0.mountains(150), true],
      ["hills", () => W0.hills(110), true],
      ["reeds", () => W0.reeds(46), true],
      ["workshop", () => W0.snowy(W0.workshop(), 4)],
      ["barn", () => W0.snowy(W0.barn(), 4)],
      ["repo", () => W0.snowy(W0.repo(), 3)],
      ["screen", W0.screen],
      ["hall", () => W0.snowy(W0.hall(), 4)],
      ["planner", () => W0.snowy(W0.planner(), 4)],
      ["bat0", () => W0.bat(0)],
      ["bat1", () => W0.bat(1)],
      ["boards", () => W0.boards(90)],
      ["ceiling", W0.ceilingLamp],
      ["skyLantern", W0.skyLantern],
      ["sleigh", W0.sleigh],
      ...[0, 1, 2, 3, 4].map((k) => [`emote${k}`, () => W0.emote(k)] as [string, () => Art]),
      ["drone0", () => W0.drone(0)],
      ["drone1", () => W0.drone(1)],
      ["rack", () => W0.snowy(W0.rack())],
      ["viaduct", W0.viaduct, true],
      ["train", W0.train],
      ["gull0", () => W0.gull(0)],
      ["gull1", () => W0.gull(1)],
      ["village", () => W0.snowy(W0.village(), 4)],
      ["oak", () => W0.snowy(W0.oak(), 4)],
      ["books", W0.books],
      ["stump", () => W0.snowy(W0.stump())],
      ["bench", () => W0.snowy(W0.bench())],
      ["tentA", () => W0.snowy(W0.tent(0))],
      ["tentB", () => W0.snowy(W0.tent(1))],
      ["wires", () => W0.wires(SP, SAG)],
      ["litWires", () => W0.litWires(SP, SAG)],
      ["node", () => W0.commit("!f7cf6b")],
      ["branch", () => W0.commit("!8fd6dd")],
      ["pylon", () => W0.lattice(70, 176, false)],
      ["farTower", () => W0.lattice(34, 92, true)],
      ["cloudA", () => W0.cloud(156, 1)],
      ["cloudB", () => W0.cloud(104, 7)],
      ["cloudC", () => W0.cloud(72, 12)],
      ["cloudD", () => W0.cloud(38, 5)],
      [
        "dot",
        () => {
          const a = new Art(1, 1);
          a.px(0, 0, "!fbe6a4");
          return a;
        },
      ],
      ...[
        ["petal", "#f3d3d9"],
        ["petal2", "#dba6b5"],
        ["leaf", "#a15f69"],
        ["leaf2", "#cfae74"],
        ["flake", "#ffffff"],
        ["gold", "#e2b23c"],
        ["rose", "#c2517a"],
        ["sky", "#5f9bb2"],
        ["plum", "#8f6fa3"],
        ["ash", "#8a7f88"],
        ["feather", "#120c1a"],
        ["eye", "!e0607c"],
        ["puff0", "!e0607c"],
        ["puff1", "!f2c14e"],
        ["puff2", "!8fd6dd"],
        ["puff3", "!b79ad0"],
        ["spark", "!9ff5ee"],
      ].map(
        ([n, c]) =>
          [
            n,
            () => {
              const a = new Art(1, 1);
              a.px(0, 0, c);
              return a;
            },
          ] as [string, () => Art],
      ),
      [
        "seed",
        () => {
          const a = new Art(1, 1);
          a.px(0, 0, "#fdf6ea");
          return a;
        },
      ],
      [
        "lamp",
        () => {
          const a = new Art(14, 16);
          a.rect(0, 0, 14, 16, (x) => (Math.abs(x - 7) < 2 ? "!ffffff" : "!9ff5ee"));
          return a;
        },
      ],
    ];
  const art: Record<string, Tex> = {};
  const paint = async (tell?: (p: number) => void) => {
    const fresh: Record<string, Tex> = {};
    for (const [i, [name, make, tile]] of makers.entries()) {
      fresh[name] = upload(make(), tile);
      tell?.((i + 1) / makers.length);
      if (i % 3 === 0) await breathe();
    }
    return fresh;
  };
  Object.assign(art, await paint((v) => progress(0.15 + 0.6 * v)));
  const memo = new Map<string, Tex>();
  const cached = (id: string, make: () => Art) => {
    let t = memo.get(id);
    if (!t) memo.set(id, (t = upload(make())));
    return t;
  };
  const cachedOr = (id: string, make: () => Art | null) => {
    const t = memo.get(id);
    if (t) return t;
    const a = make();
    return a && cached(id, () => a);
  };
  const BEATS = 10;
  type Wear = { hero?: boolean; note?: boolean; hat?: string; pose?: Pose };
  const wears = (): Wear => ({ hero: true, hat: W0.look.fest === "christmas" ? "christmas" : undefined });
  const flying = (s: number, f: number, o: Wear) =>
    cached(`f${s}|${f}|${!!o.hero}${!!o.note}${o.hat}`, () => ravenFlying(s, f, BEATS, o));
  const perched = (s: number, dip: number, blink: boolean, o: Wear) =>
    cached(`p${s}|${dip}${blink}|${!!o.hero}${!!o.note}${o.hat}${o.pose}`, () => ravenPerched(s, { ...o, dip, blink }));

  // the valley: one stop per section
  let step = 0,
    things: Thing[] = [],
    birds: Bird[] = [],
    folk: Folk[] = [],
    owls: Owl[] = [],
    lamps: number[][] = [],
    flag = 0,
    perch: { x: number; y: number; face: number }[] = [],
    doorway = 0,
    trunk = 0,
    tower = 0,
    tall = 226,
    path: { y: number; x: number; i: number }[] = [],
    lead = 74;
  const CAL = 5,
    ARC = 7,
    OWL = 11; // stops the code has to know by name
  function build() {
    const small = narrow,
      off = small ? 0.68 : 0.78,
      at = (i: number, f: number) => Math.round(i * step + W * (small ? (i ? 0.5 : f) : f));
    step = Math.round(Math.max(W * 0.98, 340));
    lead = Math.round(Math.max(40, Math.min(small ? 62 : 76, ground * (small ? 0.24 : 0.32))));
    art.pole = cached(`pole${POLE}`, () => W0.pole(POLE));
    art.balloon = cached(`balloon${small ? 40 : 54}`, () => W0.balloon(small ? 40 : 54));
    tall = Math.max(100, Math.min(226, ground - lead - 16)); // room for the raven above the tower on any screen
    things = [];
    birds = [];
    folk = [];
    owls = [];
    lamps = [];
    perch = [];
    const put = (name: string, x: number) => {
      things.push({ x, art: art[name], i: flag });
      return x;
    };
    const lamp = (x: number, up: number, r: number) => lamps.push([x, up, r, flag]);
    const bird = (x: number, y: number, o: Partial<Bird> = {}) =>
      birds.push({ x, y, s: small ? 22 : 26, flip: hash(x) > 0.5, away: 0, seed: hash(x + y) * 9, ...o });
    const people = (...list: [number, W0.Act, boolean?, number?][]) =>
      list
        .slice(0, small ? 2 : 9)
        .forEach(([x, act, flip = false, says = -1]) =>
          folk.push({ x, act, flip, says, k: folk.length * 5 + flag, i: flag }),
        );
    const wire = (x: number) => {
      const t = ((((x - at(0, off)) % SP) + SP) % SP) / SP;
      return POLE - 4 - 4 * SAG * t * (1 - t);
    };
    const x0 = at(0, off);
    perch.push({ x: x0, y: POLE + 1, face: -1 });
    for (const d of [52, 80, 131]) bird(x0 + d, wire(x0 + d));
    flag = 1;
    let x = put("workshop", at(1, 0.27));
    perch.push({ x: x - 24, y: 98, face: 1 });
    lamp(x - 6, 34, 46);
    lamp(x + 40, 34, 40);
    people([x + 88, "sit", true, 2], [x - 90, "point", false, 1], [x + 52, "phone"]);
    if (!small) put("rack", x + 104);
    flag = 2;
    x = put("barn", at(2, 0.72));
    if (!small) {
      put("tentA", x + 122);
      put("tentB", x - 128);
      lamp(x + 122, 14, 30);
      lamp(x - 128, 14, 30);
    }
    perch.push({ x: x + 34, y: 112, face: -1 });
    lamp(x, 30, 70);
    bird(x - 40, 112);
    people([x - 24, "sit", false, 2], [x + 30, "sit", true, 2], [x - 84, "cheer", false, 1], [x + 84, "wave", true]);
    flag = 3;
    x = put("repo", at(3, 0.27));
    perch.push({ x: x + 80, y: 137, face: 1 });
    lamp(x - 30, 84, 70);
    lamp(x + 40, 84, 70);
    lamp(x, 150, 34);
    bird(x - 66, 165, { note: true, flip: false });
    bird(x - 40, 165, { flip: true });
    people([x - 14, "cheer", false, 0], [x + 12, "cheer", true, 0], [x + 118, "phone", true]);
    flag = 4;
    x = put("stump", at(4, 0.8));
    owls.push({ x, y: 32, s: small ? 60 : 74, glasses: false, i: 4 });
    if (!small) {
      put("screen", x - 112);
      lamp(x - 112, 56, 76);
      put("bench", x - 196);
      for (const d of [-180, -208]) bird(x + d, 15, { flip: false });
    }
    people([x - 58, "sit", true, 4], [x - 230, "sit", false, 4], [x - 256, "stand", false]);
    perch.push({ x: x - (small ? 60 : 118), y: small ? 15 : 85, face: 1 });
    flag = CAL;
    x = put("planner", at(CAL, 0.24));
    perch.push({ x: x + 34, y: 120, face: 1 });
    lamp(x, 70, 70);
    bird(x - 48, 118);
    people([x - 82, "point", false, 1], [x + 72, "phone", true]);
    if (!small) put("rack", x + 98);
    flag = 6;
    x = trunk = put("oak", at(6, 0.24));
    owls.push({ x: x - (small ? 50 : 66), y: 122, s: small ? 52 : 64, glasses: true, i: 6 });
    perch.push({ x: x + 62, y: 130, face: -1 });
    lamp(x + 2, 62, 58);
    lamp(x - 71, 118, 44);
    lamp(x + 91, 110, 44);
    people([x + 44, "sit", false, 2], [x + 78, "point", true, 4], [x - 56, "sit", true]);
    flag = ARC;
    x = put("hall", at(ARC, 0.72));
    doorway = x;
    if (!small) put("bench", x - 128);
    perch.push({ x: x + 40, y: 107, face: -1 });
    lamp(x, 24, 60);
    lamp(x - 48, 34, 34);
    lamp(x + 46, 34, 34);
    lamp(x, 88, 48);
    bird(x - 40, 107);
    people([x + 16, "cheer", true, 1], [x - 28, "wave", false], [x - 92, "phone", false]);
    flag = 8;
    x = put("village", at(8, 0.7));
    perch.push({ x: x - 60, y: 92, face: -1 });
    for (const d of [-125, -50, 30, 105]) lamp(x + d, 40, 58);
    bird(x + 24, 114);
    bird(x + 100, 96);
    bird(x - 118, 104);
    people([x - 88, "wave", false, 0], [x + 8, "stand", false, 3], [x + 34, "wave", true, 0], [x + 128, "phone", true]);
    flag = 9;
    x = at(9, 0.7);
    perch.push({ x: x - 10, y: wire(x - 10), face: -1 });
    for (let k = -4; k < 6; k++) if (k) bird(x + k * 37, wire(x + k * 37), { note: k % 2 !== 0 });
    flag = 10;
    x = put("pylon", at(10, 0.2));
    put("pylon", at(10, 0.82));
    perch.push({ x: ground < 215 + lead ? x + 12 : x, y: ground > 190 + lead * 0.9 ? 180 : 105, face: 1 });
    if (!small) for (const d of [-20, 18]) bird(at(10, 0.82) + d, 164);
    people([x + 54, "point", true, 1], [at(10, 0.82) - 50, "stand", false]);
    flag = OWL;
    x = put("books", at(OWL, 0.24));
    owls.push({ x: x + 4, y: 62, s: small ? 60 : 82, glasses: true, i: OWL });
    put("bench", x + (small ? 64 : 92));
    perch.push({ x: x + (small ? 62 : 90), y: 15, face: -1 });
    lamp(x - 60, 60, 70);
    people([x + 48, "wave", true, 4], [x + 132, "phone", true]);
    flag = 12;
    tower = at(12, 0.76);
    things.push({ x: tower, i: 12, art: cached(`tower${tall}`, () => W0.lattice(84, tall, true)) });
    perch.push({ x: tower, y: tall, face: -1 });
    lamp(tower - 14, 20, 46);
    people(
      [tower - 58, "cheer", false, 0],
      [tower - 34, "wave", false],
      [tower + 40, "cheer", true, 0],
      [tower + 66, "cheer", true, 3],
    );
  }
  let clear = 0; // where the balloon's notice clears the headline, in art px
  function layout() {
    if (size() || !path.length) build();
    clear =
      (document.querySelector(".hero .card")!.getBoundingClientRect().right +
        14 +
        (document.querySelector<HTMLElement>("[data-cloth]")?.offsetWidth ?? 0) / 2) /
      px;
    const vh = high0;
    path = [];
    [...document.querySelectorAll<HTMLElement>("[data-stop]")].forEach((el, i) => {
      const r = el.getBoundingClientRect(),
        top = r.top + scrollY,
        a = top + Math.min(r.height / 2, vh * 0.55),
        b = top + r.height - Math.min(r.height / 2, vh * 0.55);
      path.push({ y: a, x: i, i });
      if (b > a + 40) path.push({ y: b, x: i + 0.06, i });
    });
  }
  const stops = [...document.querySelectorAll<HTMLElement>("[data-stop]")];
  /** Goes to a stop, to where the raven sits and all its words can be read. */
  const land = (i: number) => {
    const own = path.filter((q) => q.i === i),
      card = stops[i]?.querySelector(".house") ?? stops[i]?.querySelector(".card");
    if (!own.length) return;
    let top = own[0].y - innerHeight / 2;
    if (card && !narrow) {
      const r = card.getBoundingClientRect(),
        full = r.height > innerHeight - 130 ? r.top - innerHeight * 0.4 : r.bottom + 30 - innerHeight;
      top = Math.max(top, Math.min(own.at(-1)!.y - innerHeight / 2, full + scrollY));
    }
    scrollTo({ top: i ? top : 0, behavior: "smooth" });
  };
  const along = (y: number) => {
    let k = path.findIndex((p) => p.y > y);
    if (k < 0) return path[path.length - 1].x;
    if (!k) return path[0].x;
    const a = path[k - 1],
      b = path[k],
      t = (y - a.y) / (b.y - a.y);
    return a.x + (b.x - a.x) * (a.i === b.i ? t : t * (0.6 + 0.4 * t * (3 - 2 * t)));
  };
  await document.fonts.ready;
  root.classList.add("story"); // before measuring: it changes the size of the sections
  layout();
  for (let f = 0; f < BEATS; f++) {
    flying(lead, f, { hero: true });
    flying(birds[0].s, f, {});
  }
  progress(0.95);

  const mouse = { x: -999, y: -999 };
  addEventListener(
    "pointermove",
    (e) => {
      mouse.x = e.clientX / px;
      mouse.y = e.clientY / px;
    },
    { passive: true },
  );
  addEventListener(
    "pointerdown",
    (e) => {
      mouse.x = e.clientX / px;
      mouse.y = e.clientY / px;
    },
    { passive: true },
  );

  // the raven can be flown by hand: A and D along the valley, W and S up and down. The up and down arrows keep scrolling the page.
  const held = new Set<string>(),
    WAY: Record<string, string> = { a: "back", arrowleft: "back", d: "on", arrowright: "on", w: "up", s: "down" };
  let high = 0, // how far above its lamp it is held
    calm = 0, // since a key was last held
    flown = false;
  addEventListener("keydown", (e) => {
    const k = WAY[e.key.toLowerCase()];
    if (!k || e.ctrlKey || e.metaKey || e.altKey || inside > 0 || root.classList.contains("welcome")) return;
    if ((e.target as Element).closest?.("input, select, textarea, dialog") || document.querySelector("dialog[open]"))
      return;
    e.preventDefault();
    held.add(k);
  });
  addEventListener("keyup", (e) => held.delete(WAY[e.key.toLowerCase()]));
  addEventListener("blur", () => held.clear());

  let at = along(scrollY + innerHeight / 2),
    cam = 0,
    prev = at * step,
    clock = 0,
    lit = 0,
    face = -1;
  const hero = { x: perch[0].x, y: 0, vx: 0, vy: 0, down: true, since: 0 };
  const near = Math.round(at);
  hero.x = perch[near].x;
  hero.y = ground + 6 - perch[near].y;

  const LAST = perch.length - 1,
    on = perch.map((_, i) => (i < at - 0.4 ? 1 : 0)),
    flock: { x: number; y: number; vx: number; vy: number }[] = [];
  let P = pSprite,
    hour: Hour = NIGHT,
    now = hourNow(),
    checked = 0,
    mx = 0,
    my = 0,
    nod = -9,
    party = -9,
    poked = -9,
    shown = "",
    trainAt = 0;
  let words: { x: number; y: number; w: number; h: number }[] = []; // where words stand on the screen, in CSS px
  const pins = {
    raven: [...document.querySelectorAll<HTMLElement>('[data-say="raven"]')],
    owl: document.querySelector<HTMLElement>('[data-say="owl"]'),
    cloth: document.querySelector<HTMLElement>("[data-cloth]"),
  };
  /** Holds a piece of the page beside something in the scene. x, y in art px: where its bottom middle goes (or top middle). */
  const pin = (el: HTMLElement | null, show: boolean, x = 0, y = 0, under = false) => {
    if (!el) return;
    if (!show) {
      if (el.dataset.on) delete el.dataset.on;
      return;
    }
    const w = el.offsetWidth,
      h = el.offsetHeight,
      X = Math.max(10, Math.min(innerWidth - w - 10, x * px - w / 2));
    let Y = under ? y * px : y * px - h;
    // speech keeps clear of the header, and never covers other words
    if (!under && Y < 92) Y = Y > 40 ? 92 : -1;
    if (Y < 0 || (!under && words.some((c) => Y + h > c.y && Y < c.y + c.h && X + w > c.x && X < c.x + c.w))) {
      delete el.dataset.on;
      return;
    }
    el.style.transform = `translate(${Math.round(X)}px, ${Math.round(Y)}px)`;
    el.style.setProperty("--tail", `${Math.round(Math.max(18, Math.min(w - 18, x * px - X)))}px`);
    el.dataset.on = "1";
  };
  const ROWS = [13, 9.5, 7, 5.2, 3.9, 2.9, 2.2, 1.65, 1.3]; // how far away each line of trees and houses stands
  let key = [0.6, -0.8]; // towards the sun or the moon
  const homes: number[][] = []; // the lamps and windows of the countryside, gathered while it is drawn
  const use = (p: Prog) => {
    P = p;
    gl.useProgram(p.p);
    gl.uniform2f(p.u("uArt"), W, H);
    gl.uniform1f(p.u("uNight"), hour.night[0]);
    gl.uniform1f(p.u("uT"), clock);
    gl.uniform1f(p.u("uG"), ground);
    if (p === pSprite) {
      gl.uniform1f(p.u("uOn"), 1);
      gl.uniform1f(p.u("uRim"), -1);
      gl.uniform2f(p.u("uKey"), key[0], key[1]);
    }
  };
  const power = (v: number) => gl.uniform1f(P.u("uOn"), v);
  const quad = (x: number, y: number, w: number, h: number, u = 0, v = 0, uw = 1, vh = 1) => {
    gl.uniform4f(P.u("uRect"), x, y, w, h);
    gl.uniform4f(P.u("uSrc"), u, v, uw, vh);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const air = (fog: number, mist: number, shift = 0) => {
    gl.uniform1f(P.u("uFog"), fog);
    gl.uniform1f(P.u("uMist"), mist);
    gl.uniform1f(P.u("uShift"), shift);
  };
  const sprite = (t: Tex, x: number, y: number, flip = false, w = t.w, h = t.h) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x > W || x + w < 0 || y > H || y + h < 0) return;
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    flip ? quad(x, y, w, h, 1, 0, -1, 1) : quad(x, y, w, h);
  };
  const tile = (t: Tex, y: number, par: number, off = 0) => {
    const o = Math.floor(cam * par) + off;
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.uniform1f(P.u("uShift"), o % 4);
    quad(0, Math.round(y), W, t.h, (o % t.w) / t.w, 0, W / t.w, 1);
  };

  /** The view glides after the page, never faster than PACE stops a second. */
  const PACE = 0.8,
    follow = (goal: number, dt: number) => {
      if (Math.abs(goal - at) > 1.4) at = goal - Math.sign(goal - at) * 1.4;
      const v = (goal - at) * (1 - Math.exp(-dt * 4.5));
      at += Math.sign(v) * Math.min(Math.abs(v), PACE * dt);
    };
  const pulse = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.4 : 1; // less motion: wind, snow and people are slow
  function frame(dt: number) {
    clock += dt * pulse;
    calm = held.size ? 0 : calm + dt;
    if (flown && !held.has("on") && !held.has("back")) land(Math.round(at)); // let go: on to the nearest lamp
    flown = held.has("on") || held.has("back");
    const push = +held.has("on") - +held.has("back"),
      lift = +held.has("up") - +held.has("down");
    if (push) scrollBy({ top: push * innerHeight * 1.05 * dt, behavior: "instant" });
    if (lift || calm > 2.5) high = Math.max(0, Math.min(ground * 0.7, high + (lift ? lift * 150 : -110) * dt)); // left alone, it lands again
    const goal = along(scrollY + innerHeight / 2);
    follow(goal, dt);
    const pos = at * step,
      speed = (pos - prev) / dt;
    prev = pos;
    const base = ground + 6;
    {
      const want = hourNow(),
        gap = ((want - now + 36) % 24) - 12;
      now = checked ? (now + gap * (1 - Math.exp(-dt * 3.2)) + 24) % 24 : want;
      checked = 1;
      if (Math.abs(gap) < 0.004) now = want % 24;
    } // a new hour is travelled to, not jumped to
    const sky = mood.cursed || now < 5.6 || now >= 18.3 ? "night" : "day";
    if (root.dataset.sky !== sky) root.dataset.sky = sky;
    const c1 = Math.max(
        1,
        CLOCK.findIndex(([h]) => h > now),
      ),
      [h0, A] = CLOCK[c1 - 1],
      [h1, B] = CLOCK[c1],
      t = (now - h0) / (h1 - h0);
    hour = Object.fromEntries(
      Object.keys(NIGHT).map((k) => [
        k,
        A[k as keyof Hour].map((v: number, n: number) => v + (B[k as keyof Hour][n] - v) * t),
      ]),
    ) as Hour;
    if (mood.cursed) {
      const q = (clock % 19) - 12,
        f = q > 0 && q < 0.7 ? 1 - q / 0.7 : 0;
      hour = { ...DOOM, light: DOOM.light.map((v) => v + f * 0.35), top: DOOM.top.map((v) => v + f * 0.16) };
    } // now and then, far lightning
    // the view leans a little with the pointer: near things move more than far ones
    const ease = Math.min(1, dt * 3),
      seen0 = mouse.x > -900;
    mx += ((seen0 ? (mouse.x / W - 0.5) * 26 : 0) - mx) * ease;
    my += ((seen0 ? (mouse.y / H - 0.5) * 9 : 0) - my) * ease;
    cam = Math.floor(pos + mx);
    const mid = cam + W / 2,
      hor = Math.round(base - rise - my),
      eye = base - hor;

    // the raven: rides along while the valley moves, lands when it rests
    const stop = Math.max(0, Math.min(perch.length - 1, Math.round(at))),
      still = Math.abs(speed) < 30 && Math.abs(at - stop) < 0.2 && !push,
      rest = still && high < 1;
    const i0 = Math.max(0, Math.min(LAST - 1, Math.floor(at))),
      leg = 0.35 * soft(0.05, 0.92, at - i0) + 0.65 * Math.max(0, Math.min(1, (at - i0 - 0.05) / 0.87)),
      p0 = perch[i0],
      p1 = perch[i0 + 1]; // from lamp to lamp, never back and forth
    const tx = still ? perch[stop].x : p0.x + (p1.x - p0.x) * leg,
      ty = rest
        ? base - perch[stop].y
        : Math.max(
            26,
            (still
              ? base - perch[stop].y + Math.sin(clock * 1.4) * 5
              : Math.min(base - p0.y + (p0.y - p1.y) * leg, ground * 0.62) -
                Math.sin(Math.PI * leg) * 26 +
                Math.sin(clock * 1.4) * 5) - high,
          );
    const dx = tx - hero.x,
      dy = ty - hero.y,
      d = Math.hypot(dx, dy);
    if (hero.down && (!rest || d > 6)) {
      hero.down = false;
      hero.vy = -90;
    }
    if (!hero.down) {
      const v = Math.min(rest ? 260 : 900, d * (rest ? 2.8 : 4)) + (rest ? 14 : 0),
        arc = rest && d > 50 ? -40 : 0;
      hero.vx += ((dx / (d || 1)) * v - hero.vx) * Math.min(1, dt * (rest ? 9 : 16));
      hero.vy += ((dy / (d || 1)) * v + arc - hero.vy) * Math.min(1, dt * (rest ? 9 : 16));
      hero.x += hero.vx * dt;
      hero.y += hero.vy * dt;
      if (Math.abs(hero.vx) > 26) face = Math.sign(hero.vx);
      if (rest && d < 4) {
        hero.down = true;
        hero.x = tx;
        hero.y = ty;
        face = perch[stop].face;
        hero.since = clock;
      }
      if (Math.abs(hero.x - cam - W / 2) > W * 1.5) hero.x = cam + W / 2 - Math.sign(dx || 1) * W * 0.7;
    }
    for (let i = 0; i <= LAST; i++) {
      const g = i < at - 0.4 || (i === stop && hero.down && clock - hero.since > 0.45) ? 1 : 0;
      on[i] += (g - on[i]) * Math.min(1, dt * (g ? 3 : 2));
      if (on[i] < 0.01) on[i] = 0;
    }
    // one more bird follows after every stop
    const many = Math.max(0, Math.min(LAST, Math.floor(at + 0.25)));
    while (flock.length < many) {
      const p = perch[flock.length + 1];
      flock.push({ x: p.x, y: base - 20, vx: 0, vy: -60 });
    }
    flock.length = many;
    for (const [k, f] of flock.entries()) {
      const a = clock * (0.42 + 0.03 * (k % 3)) + k * 2.4,
        wide = clock - party < 4 ? 0.5 : 1,
        dir = Math.sign(hero.vx) || 1;
      const gx = hero.down ? cam + W * 0.5 + Math.cos(a) * W * (0.2 + 0.03 * k) * wide : hero.x - dir * (22 + 15 * k),
        gy = hero.down ? ground * 0.2 + Math.sin(a) * 15 + (k % 4) * 9 : hero.y + (k % 2 ? -1 : 1) * (8 + 5 * k) - 6;
      if (Math.abs(f.x - mid) > W) f.x = mid - dir * W * 0.6;
      f.vx += ((gx - f.x) * 1.9 - f.vx) * Math.min(1, dt * 3);
      f.vy += ((gy - f.y) * 1.9 - f.vy) * Math.min(1, dt * 3);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    if (shown !== `${stop}`) root.dataset.at = shown = `${stop}`;
    const home = stop === LAST && hero.down;
    lit += ((stop === LAST && (home || lit > 0.5) ? 1 : 0) - lit) * Math.min(1, dt * 1.6);
    if (lit < 0.002) lit = 0;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // only shadows are see-through
    use(pSky);
    gl.uniform3fv(P.u("uTop"), hour.top);
    gl.uniform3fv(P.u("uMid"), hour.mid);
    gl.uniform3fv(P.u("uLow"), hour.low);
    gl.uniform3fv(P.u("uSunC"), hour.sc);
    const sun = !mood.cursed && now > SUNRISE && now < SUNSET,
      u0 = mood.cursed
        ? 0.42
        : sun
          ? (now - SUNRISE) / (SUNSET - SUNRISE)
          : ((now - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE);
    gl.uniform3f(
      P.u("uSun"),
      Math.round(W * (sun ? 0.1 + 0.8 * u0 : 0.86 + 0.1 * u0)), // the moon keeps to the edge, clear of the raven and its words
      Math.round(hor + 14 - Math.sin(Math.PI * u0) * (hor * 0.84)),
      Math.round(Math.min(H, 300) * (sun ? 0.055 : mood.cursed ? 0.12 : 0.062)),
    );
    gl.uniform1f(P.u("uPhase"), sun ? -1 : mood.cursed ? 0.5 : W0.look.fest === "eid" ? 0.12 : moonPhase());
    key = [W * 0.5 < W * (sun ? 0.1 + 0.8 * u0 : 0.86) ? 0.75 : -0.75, -0.66];
    homes.length = 0;
    gl.uniform1f(P.u("uStar"), Math.max(0, hour.night[0] * 1.6 - 0.75));
    quad(0, 0, W, H);

    use(pSprite);
    gl.uniform1i(P.u("sTex"), 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3fv(P.u("uLight"), hour.light);
    gl.uniform3fv(P.u("uHaze"), hour.haze);
    gl.uniform1f(P.u("uSway"), 0);
    if (hour.night[0] > 0.5 && (W0.look.fest === "diwali" || W0.look.fest === "newyear"))
      for (let k = 0; k < 4; k++) {
        // fireworks behind the hills
        const T = clock / 2.8 + k * 0.27,
          n = Math.floor(T),
          u = T - n,
          sd = n * 13 + k * 101,
          x = W * (0.12 + 0.76 * hash(sd)),
          y = hor * (0.14 + 0.36 * hash(sd + 1)),
          c = art[`puff${Math.floor(hash(sd + 2) * 4)}`];
        air(0, 0);
        if (u < 0.25) sprite(c, x, hor - (hor - y) * (u / 0.25), false, 1, 4);
        else
          for (let q = 0; q < 34; q++) {
            const t = (u - 0.25) / 0.75,
              a = q * 2.4,
              l = (0.35 + 0.65 * Math.sqrt(hash(q + sd))) * H * 0.16 * (1 - (1 - t) ** 3),
              m = t < 0.5 ? 2 : 1;
            if (t < 0.7 || hash(q + Math.floor(clock * 12)) > 0.5)
              sprite(q % 5 ? c : art.dot, x + Math.cos(a) * l, y + Math.sin(a) * l + t * t * 16, false, m, m);
          }
      }
    if (hour.night[0] > 0.3 && (W0.look.fest === "diwali" || W0.look.fest === "eid"))
      for (let k = 0; k < 9; k++) {
        const u = (clock * 0.021 + k / 9) % 1,
          far = hash(k + 2);
        air(far * 0.4, 0);
        sprite(
          art.skyLantern,
          W * hash(k * 3 + 1) + Math.sin(clock * 0.4 + k) * 8 - ((cam * 0.02) % 40),
          hor * (1.02 - u * 1.15),
          false,
          far > 0.5 ? 5 : 9,
          far > 0.5 ? 7 : 12,
        );
      }
    if (W0.look.fest === "christmas") {
      const u = (clock % 38) / 16,
        x = -90 + u * (W + 240),
        y = hor * (0.34 - 0.14 * Math.sin(u * 3));
      air(0.1, 0);
      if (u < 1) {
        sprite(art.sleigh, x - 70, y - 6 + Math.sin(clock * 2) * 2);
        for (let k = 0; k < 3; k++) {
          sprite(art.dot, x - 38 + k * 10, y + 8, false, 24, 1);
          sprite(
            flying(20, Math.floor(clock * 11 + k * 3) % BEATS, {}),
            x - 36 + k * 22,
            y - 8 + Math.sin(clock * 3 + k) * 2,
          );
        }
      }
    }
    // clouds: big and quick overhead, small and slow near the horizon
    for (let k = 0; k < 8; k++) {
      const far = 1 - k / 7,
        n = k < 3 ? "cloudD" : k < 6 ? "cloudC" : k < 7 ? "cloudB" : "cloudA",
        c = art[n],
        span = W + 420;
      air(Math.min(0.9, 0.08 + far * 0.5 + hour.night[0] * 0.42), 0);
      sprite(
        c,
        ((((hash(k) * span + clock * (0.5 + 2.4 * (1 - far)) - cam * (0.015 + 0.07 * (1 - far))) % span) + span) %
          span) -
          210,
        hor * (0.04 + 0.62 * far + 0.12 * hash(k + 20)),
      );
    }
    const lean = (z: number) => Math.round(mx / z);
    air(0.68, 0.2, 0);
    tile(art.mountains, hor - 128, 0.018, 420);
    air(0.46, 0.3);
    tile(art.mountains, hor - 96, 0.04);
    air(0.4, 0.3);
    tile(art.hills, hor - 62, 0.075);
    air(0.3, 0);
    power(lit);
    sprite(art.farTower, W * (narrow ? 0.16 : 0.56) - pos * 0.1 - lean(9), hor - 90);
    power(1);
    const side = sun ? Math.sign(W * 0.5 - W * (0.1 + 0.8 * u0)) || 1 : -1;
    const strip = (za: number, zb: number) => {
      // the ground between two distances; what stands behind a hill is covered by it
      use(pGround);
      gl.uniform3fv(P.u("uLight"), hour.light);
      gl.uniform3fv(P.u("uHaze"), hour.haze);
      gl.uniform3fv(P.u("uMid"), hour.mid);
      gl.uniform3fv(P.u("uLow"), hour.low);
      gl.uniform4f(P.u("uCam"), mid, hor, base, step);
      gl.uniform3fv(P.u("uField"), (mood.cursed ? CURSED_FIELDS : FIELDS[W0.look.season]).flatMap(rgb));
      gl.uniform1f(P.u("uSnow"), W0.look.season === "winter" ? 1 : 0);
      gl.uniform3f(P.u("uSlice"), za, zb, side);
      const y0 = Math.floor(hor + eye / zb - HILL) - 1,
        y1 = za < 0.6 ? H : Math.ceil(hor + eye / za) + 1;
      quad(0, y0, W, y1 - y0);
      use(pSprite);
      gl.uniform3fv(P.u("uLight"), hour.light);
      gl.uniform3fv(P.u("uHaze"), hour.haze);
    };
    const feet = (X: number, Z: number) => hor + (eye - hill(X, Z)) / Z,
      free = (X: number, Z: number, w: number) =>
        !river(X, Z) && Math.abs(((((X - 70 * Math.sin(Z * 0.62)) % step) + step) % step) - step / 2) > w + 5 * Z;
    {
      const all = W + 420,
        u = ((((clock * 11 + 40 - cam * 0.03) % all) + all) % all) - 120;
      for (let k = 0; k < 7; k++)
        sprite(
          art[
            (W0.look.fest === "halloween" ? "bat" : "gull") +
              (Math.floor(clock * (W0.look.fest === "halloween" ? 9 : 4) + k * 0.7) % 3 ? 0 : 1)
          ],
          u - Math.abs(k - 3) * 9,
          hor * 0.42 + (k - 3) * 5 + Math.sin(clock + k) * 2,
        );
    }
    strip(13, 60);
    for (let k = 0; k < (hour.night[0] > 0.5 ? 0 : 1); k++) {
      const all = W + 160,
        u = ((((clock * (17 + k * 9) + k * 300 - cam * 0.2) % all) + all) % all) - 60;
      power((clock + k) % 1 < 0.5 ? 1 : 0.3);
      air(0.12, 0);
      sprite(art[`drone${Math.floor(clock * 14) & 1}`], u, hor * (0.5 + 0.2 * k) + Math.sin(clock * 1.7 + k * 2) * 5);
    }
    power(1);
    // the evening train, on its viaduct behind the hills
    air(fog(9), 0);
    {
      const all = W * 2.6 + 400,
        t = (trainAt = (((clock * 40 + 200 - cam * 0.05) % all) + all) % all) - 220,
        y = hor - 27; // faster than the rails ever slide by, so it never seems to run backwards
      sprite(art.train, t, y - 11);
      for (let k = 0; k < 5; k++) {
        const u = (clock * 0.5 + k / 5) % 1;
        sprite(art.seed, t + 125 - u * 46, y - 14 - u * 13, false, 2 + ((u * 5) | 0), 2 + ((u * 4) | 0));
      }
      tile(art.viaduct, y, 0.05);
    }

    // trees, houses, mills, animals and street lamps, line by line towards us. More windows are lit the further the raven has come.
    const shed = FALLS[W0.look.fest]?.[1] ?? FALLS[W0.look.season]?.[1] ?? null,
      fogs = mood.cursed ? 0.3 : 0,
      got = 0.45 + 0.55 * (at / LAST), // homes are awake; more light up the further the raven has come
      wind = (X: number) => (Math.sin(clock * 1.3 + X * 0.011) > 0.55 ? 1 : 0);
    for (const [r, z] of ROWS.entries()) {
      if (r) strip(z, ROWS[r - 1]);
      const gap = z > 6 ? 17 * z : z > 2 ? 24 * z : 34 * z,
        span = (g: number) => [
          Math.floor((mid - (W / 2 + 50) * z * 1.1) / g),
          Math.ceil((mid + (W / 2 + 50) * z * 1.1) / g),
        ],
        [from, to] = span(gap);
      air(fog(z), fogs);
      for (let k = from; k <= to; k++) {
        const n = hash(k * 3.1 + r * 71),
          X = (k + 0.8 * hash(k + r * 37)) * gap,
          Z = z * (1 + 0.1 * hash(k * 1.7 + r));
        if (!free(X, Z, 26) || hash(Math.floor(X / 330) + r * 13) > (z < 2 ? 0.36 : 0.52)) continue; // groves with open ground between them
        const x = W / 2 + (X - mid) / Z,
          y = feet(X, Z);
        if (n > 0.87 && z > 1.5) {
          const w = Math.round(104 / z),
            kd = Math.floor(n * 1000) % 3,
            c = cached(`h${w}${kd}`, () => W0.snowy(W0.cottage(w, kd), z < 4 ? 2 : 1));
          const awake = hash(k * 5 + r) < got;
          power(awake ? 1 : 0);
          sprite(c, x - c.w / 2, y - c.h + 2);
          power(1);
          if (z < 6 && awake && x > -60 && x < W + 60) homes.push([x, y - w * 0.18, w * 1.1, 1 - fog(z)]);
          if (z < 5.5)
            for (let q = 0; q < 3; q++) {
              const u = (clock * 0.17 + q / 3 + n * 9) % 1,
                m = Math.max(1, Math.round((2 + u * 4) / z));
              sprite(
                art.seed,
                x + w * 0.27 + (u * 22 + Math.sin(u * 6) * 4) / z,
                y - c.h + 2 - (u * 46) / z,
                false,
                m,
                m,
              );
            }
        } else {
          const h = Math.round((n > 0.45 ? 118 : 92) / z),
            kd = n < 0.2 ? 2 : n < 0.6 ? 0 : 1,
            c = cached(`t${h}${kd}`, () => W0.tree(h, kd));
          if (h > 14) gl.uniform1f(P.u("uSway"), wind(X) / c.w);
          sprite(c, x - c.w / 2, y - c.h + 2);
          gl.uniform1f(P.u("uSway"), 0);
          if (shed && kd === 2 && z < 4)
            for (let q = 0; q < 4; q++) {
              const u = (clock * (0.09 + 0.05 * hash(q + k)) + hash(q * 5 + k)) % 1,
                m = z < 1.6 ? 2 : 1;
              sprite(
                art[shed[(q + Math.abs(k)) % shed.length]],
                x + (hash(q + k * 3) - 0.5) * h * 0.6 + (Math.sin(u * 9 + q) * 5) / z + (u * 14) / z,
                y - h * 0.55 + u * h * 0.55,
                false,
                m,
                Math.floor(clock * 3 + q) % 2 ? m : 1,
              );
            }
          if (mood.cursed && z < 5 && n < 0.34 && (clock * 0.4 + n * 40) % 3 > 0.2)
            for (const d of [0, 1])
              sprite(
                art.eye,
                x + h * 0.2 + d * Math.max(2, Math.round(5 / z)),
                y - Math.round(12 / z),
                false,
                z < 2 ? 2 : 1,
                z < 2 ? 2 : 1,
              );
        }
      }
      if (z > 1.4 && z < 8) {
        const g = 260,
          [a, b] = span(g);
        for (let k = a; k <= b; k++) {
          const n = hash(k * 9.7 + r * 5.3),
            X = (k + 0.5 * hash(k + r)) * g;
          if (n > 0.8 && z > 2) {
            const Z = z * 1.02,
              tower2 = n > 0.94,
              h = Math.round((tower2 ? 150 : 190) / z),
              f = Math.floor(clock * 9 + k * 5) % 12,
              c = tower2 ? cached(`a${h}`, () => W0.mast(h)) : cached(`m${h}|${f}`, () => W0.turbine(h, f));
            power(tower2 && (clock + k) % 1.6 < 0.8 ? 1 : 0.2);
            if (free(X, Z, 40)) sprite(c, W / 2 + (X - mid) / Z - c.w / 2, feet(X, Z) - c.h + 2);
            power(1);
          } else if (n < 0.34 && z < 5)
            for (let q = 0; q < 4; q++) {
              const Z = z * (1.01 + 0.02 * q),
                w = Math.sin(clock * 0.13 + q * 2 + k),
                x = X + q * 34 + w * 16,
                h = Math.max(3, Math.round(19 / z)),
                eat = (clock * 0.3 + hash(q + k)) % 1 > 0.35 ? 1 : 0;
              if (free(x, Z, 24)) {
                const c = cached(`s${h}|${eat}`, () => W0.sheep(h, eat));
                sprite(c, W / 2 + (x - mid) / Z, feet(x, Z) - h, Math.cos(clock * 0.13 + q * 2 + k) < 0);
              }
            }
          else if (n < 0.5 && z < 5)
            for (let q = 0; q < 3; q++) {
              const Z = z * 1.03,
                x = X + q * 58,
                h = Math.round(28 / z),
                c = cached(`b${h}`, () => W0.snowy(W0.solar(h), 1));
              if (free(x, Z, 24)) sprite(c, W / 2 + (x - mid) / Z, feet(x, Z) - h);
            }
        }
      }
      for (let k = Math.floor((mid - W * 3) / 520); k <= (mid + W * 3) / 520; k++) {
        const X = k * 520 + 180 + Math.sin(clock * 0.05 + k * 2) * 90,
          Z = stream(X),
          h = Math.round(46 / Z);
        if (Z >= z && Z < (ROWS[r - 1] ?? 60)) {
          const c = cached(`y${h}${k & 1}`, () => W0.boat(h, k & 1));
          air(fog(Z), 0);
          sprite(
            c,
            W / 2 + (X - mid) / Z - c.w / 2,
            hor + eye / Z - h + (Math.sin(clock * 1.4 + k) > 0 ? 1 : 0),
            Math.cos(clock * 0.05 + k * 2) < 0,
          );
          air(fog(z), 0);
        }
      }
      const lz = z * 1.02,
        lh = Math.round(56 / lz),
        c = cached(`l${lh}`, () => W0.streetlamp(lh));
      for (let k = Math.floor((mid - W * lz) / step) - 1; r % 2 && k <= Math.ceil((mid + W * lz) / step); k++)
        for (const d of [r % 4 === 1 ? -24 : 24]) {
          // one lamp at a time, on alternate sides of the road
          const X = (k + 0.5) * step + 70 * Math.sin(lz * 0.62) + d;
          const x = W / 2 + (X - mid) / lz;
          sprite(c, x - 4, feet(X, lz) - lh);
          if (z < 6 && x > -60 && x < W + 60) homes.push([x, feet(X, lz) - lh + 2, lh * 1.3, 1 - fog(lz)]);
        }
      power(1);
    }
    strip(0.25, ROWS[ROWS.length - 1]);

    air(0, 0);
    const sx = (x: number) => x - cam;
    const first = Math.max(0, Math.floor((cam - perch[0].x) / SP) - 1); // the line starts at the raven's pole
    for (let k = first; k < first + Math.ceil(W / SP) + 3; k++) {
      const x = perch[0].x + k * SP;
      sprite(art.wires, sx(x), base - POLE + 3);
      const run = Math.min(SP, Math.round(hero.x - x));
      if (run > 0) {
        gl.bindTexture(gl.TEXTURE_2D, art.litWires.t);
        quad(sx(x), base - POLE + 3, run, art.litWires.h, 0, 0, run / SP, 1);
      }
      sprite(art.pole, sx(x) - 22, base - POLE);
      power(hero.x >= x - 2 ? 1 : 0);
      sprite(art.node, sx(x) - 5, base - POLE - 2);
      if (k % 2) {
        power(hero.x >= x + SP / 2 ? 1 : 0);
        sprite(art.branch, sx(x) + SP / 2 - 5, base - POLE + 32);
      }
      power(1);
      for (let q = 1; q < 6; q += 2) {
        const h =
          W0.look.fest &&
          cachedOr(`hang${W0.look.fest}${(k * 5 + q) % 12}`, () =>
            W0.hanging(W0.look.fest, (((k * 5 + q) % 12) + 12) % 12),
          );
        if (h) {
          const u = q / 6;
          power(hero.x > x + u * SP ? 1 : 0.25);
          sprite(h, sx(x) + u * SP - 8, base - POLE + 3 + 4 * SAG * u * (1 - u));
        }
      }
      power(1);
      for (const s of [0.13, 0.63]) {
        const u = (clock * 0.16 + s + hash(k)) % 1;
        sprite(art.dot, sx(x) + u * SP, base - POLE + 2 + 4 * SAG * u * (1 - u), false, 3, 2);
      }
    }
    for (const q of things) {
      power(on[q.i]);
      sprite(
        cached(`s${q.art.w}`, () => {
          const a = new Art(q.art.w + 20, 9);
          a.oval(a.w / 2, 4.5, a.w / 2, 4.5, SHADOW);
          return a;
        }),
        sx(q.x) - q.art.w / 2 - 4,
        base - 2,
      );
      sprite(q.art, sx(q.x) - q.art.w / 2, base - q.art.h + 3);
    }
    power(1);
    if (W0.look.fest)
      for (let k = Math.floor(cam / 86) - 1; k <= (cam + W) / 86 + 1; k++) {
        const g = (((k * 7) % 12) + 12) % 12,
          t = cachedOr(`stand${W0.look.fest}${g}`, () => W0.standing(W0.look.fest, g));
        if (t && (W0.look.fest === "diwali" || hash(k + 3) > 0.55)) {
          const x = sx(k * 86 + hash(k) * 40);
          if (!things.some((q) => Math.abs(sx(q.x) - x) < q.art.w / 2 + t.w / 2)) sprite(t, x, base + 3 - t.h + 2); // never in front of a building
        }
      }
    if (lit > 0.3) {
      gl.uniform1f(P.u("uRim"), 0); // stays in pixels, like the raven
      sprite(art.lamp, sx(tower) - 7, base - tall + 15);
      gl.uniform1f(P.u("uRim"), -1);
    }
    for (const [x, up] of [[step + W * (narrow ? 0.5 : 0.27) + 36, 128]])
      for (let k = 0; k < 6; k++) {
        const u = (clock * 0.13 + k / 6) % 1;
        if (u < 0.85)
          sprite(
            art.seed,
            sx(x) + Math.sin(u * 5 + k) * 3 + u * 16,
            base - up - u * 34,
            false,
            2 + ((u * 5) | 0),
            2 + ((u * 4) | 0),
          );
      }

    gl.uniform3fv(
      P.u("uLight"),
      hour.light.map((v) => 0.45 + v * 0.55),
    ); // the birds stay readable at night
    // the balloon with the notice drifts over the first stretch of the valley
    {
      const w = art.balloon.w,
        x = (narrow ? W * 0.24 : Math.max(W * 0.63, clear)) - pos * 0.8 - mx * 0.4 + Math.sin(clock * 0.23) * 5,
        y = (narrow ? H * 0.255 : Math.max(28, H * 0.12)) + Math.sin(clock * 0.6) * 3,
        near = x > -w && x < W + w;
      if (near) sprite(art.balloon, x - w / 2, y);
      pin(pins.cloth, near && x > 0, x, Math.round(y) + art.balloon.h - 1, true);
    }
    for (const [k, f] of flock.entries()) {
      const x = sx(f.x);
      if (x > -40 && x < W + 40)
        sprite(flying(birds[0].s, Math.floor(clock * 13 + k * 3.3) % BEATS, {}), x - 14, f.y - 14, f.vx < 0);
    }
    for (const o of owls) {
      const x = sx(o.x),
        since = clock - nod,
        y = base - o.y - o.s * 1.19 - (since < 0.5 && Math.floor(since * 8) % 2 === 0 ? 3 : 0);
      if (x < -80 || x > W + 80) continue;
      const look = Math.max(-2, Math.min(2, Math.round((mouse.x < -900 ? sx(hero.x) - x : mouse.x - x) / 55))),
        tilt =
          since < 1.4
            ? Math.floor(since * 3) % 2
              ? 1
              : -1
            : Math.max(-1, Math.min(1, Math.round(((mouse.x < -900 ? hero.y : mouse.y) - y - o.s * 0.3) / 60))),
        blink = since < 0.9 ? Math.floor(since * 7) % 3 === 1 : (clock + o.x * 0.37) % 4.3 < 0.13;
      sprite(
        cached(`o${o.s}|${look}|${tilt}|${blink}|${o.glasses}`, () => owl(o.s, look, tilt, blink, o.glasses)),
        x - o.s / 2,
        y,
      );
    }
    for (const b of birds) {
      const x = sx(b.x),
        y = base - b.y;
      if (x < -160 || x > W + 160) continue;
      if (!b.away && Math.hypot(mouse.x - x, mouse.y - y + b.s * 0.4) < b.s * 0.9) b.away = 0.001;
      if (b.away) {
        b.away += dt / 3.4;
        if (b.away >= 1) b.away = 0;
      }
      if (b.away) {
        const u = b.away * Math.PI * 2,
          dir = b.flip ? -1 : 1,
          back = Math.sin(u / 2) * dir;
        sprite(
          flying(b.s, Math.floor(clock * 15 + b.seed) % BEATS, { note: b.note }),
          x + dir * Math.sin(u) * 62 - b.s * 0.55,
          y - (1 - Math.cos(u)) * 42 - b.s * 0.9,
          Math.cos(u) * back < 0 !== b.flip,
        );
      } else {
        const q = idle(clock + b.seed * 7);
        sprite(
          perched(b.s, q.dip, q.blink, { note: b.note, pose: q.pose }),
          x - b.s * (b.flip ? 0.62 : 0.52),
          y - b.s * 0.88 - q.hop * 0.5,
          b.flip,
        );
      }
    }
    gl.uniform3fv(P.u("uLight"), hour.light);
    air(0, 0);
    {
      const S = W0.look.season,
        [n, kinds, fall, wide] = FALLS[W0.look.fest] ?? FALLS[S] ?? [22, [hour.night[0] > 0.5 ? "dot" : "seed"], 0, 7]; // summer: seeds by day, fireflies by night
      const count = narrow ? n * 0.6 : n,
        wd = W * 1.4,
        hh = H + 20;
      for (let k = 0; k < count; k++) {
        const v = 0.6 + hash(k + 3),
          x =
            (((hash(k) * wd +
              clock * (5 + wide * 0.5 * v) +
              Math.sin(clock * v + k) * wide * 0.4 -
              cam * (0.7 + 0.5 * hash(k + 11))) %
              wd) +
              wd) %
            wd,
          y = fall
            ? ((((hash(k + 50) * hh + clock * fall * v) % hh) + hh) % hh) - 10
            : H * (0.3 + 0.6 * hash(k + 50)) + Math.sin(clock * 0.9 + k) * 7,
          m = fall ? 1 + (k % 3 ? 1 : 0) + (k % 9 ? 0 : 1) : 1 + (k % 2);
        sprite(
          art[kinds[k % kinds.length]],
          x,
          y,
          false,
          m,
          kinds[0] !== "flake" ? Math.max(1, m - (Math.floor(clock * 3 * v + k) % 2)) : m,
        );
      }
      if (W0.look.fest === "holi")
        for (let k = 0; k < 5; k++) {
          const T = clock / 3.6 + k * 0.23,
            c = Math.floor(T),
            u = T - c,
            x = W * hash(c * 17 + k * 5),
            z = 1 - u;
          for (let q = 0; q < 26; q++) {
            const a = -Math.PI * hash(q + 7),
              l = (14 + 42 * hash(q + c)) * (1 - z ** 3),
              m = Math.max(1, Math.round(5 * z));
            if (hash(q * 3 + c) < z * 1.6)
              sprite(art[`puff${(c + k) & 3}`], x + Math.cos(a) * l * 1.3, base - 20 + Math.sin(a) * l, false, m, m);
          }
        }
    }

    gl.uniform3fv(
      P.u("uLight"),
      hour.light.map((v) => 0.45 + v * 0.55),
    );
    // people with something to do at each stop; they cheer when its lamp catches, and wave when the pointer comes near
    const h = 34,
      tall0 = Math.round(h * 0.3),
      figure = (act: W0.Act, f: number, k: number) =>
        cached(`w${act}${f}|${k % 12}`, () => W0.person(h, f, k % 12, act)),
      near2 = (x: number, y: number) => Math.abs(mouse.x - x) < 15 && Math.abs(mouse.y - y + h / 2) < 26;
    for (const q of folk) {
      const x = sx(q.x),
        y = base + 7;
      if (x < -40 || x > W + 40) continue;
      const glad =
          (q.i === stop && hero.down && clock - hero.since > 0.5 && clock - hero.since < 3.2) ||
          (lit > 0.5 && q.i === LAST),
        hi = near2(x, y),
        act = hi ? "wave" : glad ? "cheer" : q.act,
        t = clock * (act === "cheer" ? 5 : act === "sit" ? 6 : 2.6) + q.k,
        f = act === "stand" ? ((t * 0.3) % 5 < 0.2 ? 3 : 0) : Math.floor(t) & 3,
        a = figure(act, f, q.k);
      sprite(a, x - (q.flip ? a.w - h * 0.4 : h * 0.4), y - h - tall0, q.flip);
      const say = hi ? 0 : glad ? (q.k % 3 ? -1 : 0) : (clock * 0.21 + q.k * 0.37) % 1 < 0.3 ? q.says : -1;
      if (say >= 0 && !mood.cursed) sprite(art[`emote${say}`], x - 7, y - h - 15 - (Math.floor(clock * 2 + q.k) & 1));
    }
    // students on the lane: they walk a while, stop to do something, and walk on
    {
      const Z = 0.86,
        y = Math.round(hor + eye / Z),
        n = narrow ? 3 : 6,
        all = W * 1.7 + 80,
        ACTS: W0.Act[] = ["phone", "wave", "stand", "point", "cheer"];
      for (let k = 0; k < n; k++) {
        const d = k % 3 === 1 ? -1 : 1,
          v = 9 + 7 * hash(k + 4),
          P2 = 13 + 6 * hash(k + 8),
          go2 = P2 * 0.68,
          T = clock + 20 * hash(k),
          c = Math.floor(T / P2),
          u = T - c * P2,
          path2 = v * (c * go2 + Math.min(u, go2)),
          x = ((((hash(k * 5 + 2) * all + path2 * d - cam / Z) % all) + all) % all) - 40,
          yy = y - (k % 2) * 3;
        if (x > W + 30) continue;
        const rest2 = u > go2,
          hi = near2(x, yy),
          act = rest2 ? (hi ? "wave" : ACTS[Math.floor(hash(c * 3 + k) * 5)]) : "walk",
          f = act === "walk" ? Math.floor(path2 / 6 + k) & 3 : Math.floor(clock * (act === "cheer" ? 5 : 2.6)) & 3,
          a = figure(act, act === "stand" ? 0 : f, k),
          flip = d < 0;
        sprite(a, x - (flip ? a.w - h * 0.4 : h * 0.4), yy - h - tall0, flip);
        if (!mood.cursed && (hi || (rest2 && hash(c + k * 7) > 0.45)))
          sprite(art[`emote${hi ? 0 : Math.floor(hash(c * 5 + k) * 5)}`], x - 7, yy - h - 15);
      }
    }
    gl.uniform3fv(
      P.u("uLight"),
      hour.light.map((v) => 0.7 + v * 0.3),
    );
    gl.uniform1f(P.u("uRim"), 0.75 * hour.night[0]);
    const o = wears(),
      up = o.hat ? headroom(lead) : 0,
      q = idle(clock - hero.since),
      jig = (clock - poked) / 1.9,
      turn = hero.down && jig < 1,
      ox = turn ? Math.sin(jig * Math.PI * 2) * 46 * face : 0,
      oy = turn ? -(1 - Math.cos(jig * Math.PI * 2)) * 30 : hero.down ? -q.hop : 0,
      away = turn && Math.cos(jig * Math.PI * 2) < 0 ? -face : face;
    if (hero.down && !turn)
      sprite(
        perched(lead, q.dip, q.blink, { ...o, pose: q.pose }),
        sx(hero.x) - lead * (face < 0 ? 0.62 : 0.52),
        hero.y - lead * 0.88 - up + oy,
        face < 0,
      );
    else
      sprite(
        flying(lead, Math.floor(clock * (turn ? 14 : rest ? 12 : 8)) % BEATS, o),
        sx(hero.x) + ox - lead * 0.58,
        hero.y + oy - lead * 0.95,
        away < 0,
      );
    if (turn)
      for (let k = 0; k < 7; k++)
        sprite(
          art[mood.cursed ? "ash" : "feather"],
          sx(hero.x) + Math.sin(k * 2.4) * 30 * jig,
          hero.y - lead * 0.5 + jig * 70 * (0.5 + hash(k)),
          false,
          3,
          2,
        );

    // the soul lantern swings from its beak, until it hangs in the tower
    const lw = Math.max(9, Math.round(lead * 0.2)) | 1,
      right = away > 0,
      sit = hero.down && !turn,
      hang = beak(q.pose, q.dip),
      bx = sit
        ? sx(hero.x) - lead * (right ? 0.52 : 0.62) + lead * (right ? hang[0] : 1.14 - hang[0])
        : sx(hero.x) + ox - lead * 0.58 + lead * (right ? 1.05 : 0.11),
      by = (sit ? hero.y - lead * (0.88 - hang[1]) : hero.y - lead * 0.2) + oy;
    const sw =
        Math.max(-6, Math.min(6, -hero.vx * (hero.down ? 0 : 0.03))) + Math.sin(clock * 2.1) * (hero.down ? 1 : 2),
      soulY = by + lw * 1.2;
    if (lit < 0.3) {
      const fl = Math.floor(clock * 7) % 3;
      sprite(
        cached(`soul${lw}|${fl}`, () => lantern(lw, fl)),
        bx - lw / 2 + sw,
        by,
      );
    }
    gl.uniform1f(P.u("uRim"), -1);
    // landing: fire leaps from the lantern to every lamp of the place, and they catch
    {
      const u = (clock - hero.since) / 0.8;
      if (hero.down && u < 1 && stop < LAST) {
        gl.uniform3fv(P.u("uLight"), [1, 1, 1]);
        const to = lamps.filter((l) => l[3] === stop).slice(0, 5);
        if (!to.length) to.push([perch[stop].x - 1, POLE - 2, 0, 0]);
        for (const [n, [lx, ly]] of to.entries())
          for (let q = 0; q < 7; q++) {
            const t = Math.max(0, Math.min(1, u * 1.5 - q * 0.05 - n * 0.04));
            if (t <= 0 || t >= 1) continue;
            const e = t * t * (3 - 2 * t);
            sprite(
              art.spark,
              bx + sw + (sx(lx) - bx - sw) * e,
              soulY + (base - ly - soulY) * e - Math.sin(Math.PI * t) * 26,
              false,
              q ? 2 : 4,
              q ? 2 : 4,
            );
          }
        gl.uniform3fv(
          P.u("uLight"),
          hour.light.map((v) => 0.45 + v * 0.55),
        );
      }
    }
    // speech: the raven where it has something to say, the owl over its books
    for (const el of pins.raven)
      pin(el, inside < 0.02 && hero.down && !turn && +el.dataset.at! === stop, sx(hero.x), hero.y - lead * 0.94);
    {
      const q = owls[owls.length - 1],
        x = sx(q.x);
      pin(pins.owl, stop === OWL && Math.abs(at - OWL) < 0.3 && x > 0 && x < W, x, base - q.y - q.s * 1.24);
    }
    gl.uniform3fv(
      P.u("uLight"),
      hour.light.map((v) => v * (0.8 - 0.35 * hour.night[0])),
    ); // the nearest plants are a dark edge to the picture
    air(0.04, 0);
    tile(art.reeds, H - 34 + Math.round(my * 0.6), 1.25);

    glow(
      [
        ...lamps
          .filter(([x, , r, i]) => on[i] > 0.02 && sx(x) > -r && sx(x) < W + r)
          .map(([x, up, r, i]) => [sx(x), base - up, r * 1.25 * on[i], 1]),
        ...Array.from({ length: Math.ceil(W / SP) + 2 }, (_, k) => perch[0].x + (first + k) * SP)
          .filter((x) => hero.x >= x - 2 && sx(x) > -60 && sx(x) < W + 60)
          .map((x) => [sx(x), base - POLE + 4, 44, 1]),
        ...homes,
      ],
      hour.night[0],
      hour.light,
      bx + sw,
      soulY,
      lit < 0.3 ? 0.9 + 0.1 * Math.sin(clock * 9) : 0,
      lit,
      false,
    );
  }
  function glow(
    at: number[][],
    night: number,
    amb: number[],
    x: number,
    y: number,
    soul: number,
    beacon: number,
    cut: boolean,
  ) {
    const top = [tower - cam, ground + 6 - tall + 23, 0];
    lamplight.light(
      {
        at,
        night,
        amb,
        warm: mood.cursed ? [1, 0.2, 0.2] : [1, 0.68, 0.34],
        cold: mood.cursed ? [1, 0.12, 0.14] : [0.22, 0.86, 0.9],
        soul: [x, y, soul],
        beacon: top,
        lit: beacon,
        time: clock,
      },
      cut,
    );
    if (beacon > 0.3) Object.assign(ring, { x: top[0], y: top[1], r: 64 * beacon });
    else Object.assign(ring, { x, y, r: soul ? (narrow ? 32 : 40) : 0 });
  }

  // inside the arcade: five machines in a row. The raven flies to the one being played and works the keys.
  const GAP = 80,
    room = { sel: 0, won: [] as boolean[], x: 0, view: 0, peck: -9, joy: -9 },
    machine = (i: number) => i * GAP,
    focus = () => Math.round(W * (narrow ? 0.5 : 0.76));
  let inside = 0,
    entered = false; // only the visitor opens the door
  function arcade(dt: number) {
    room.view += (machine(room.sel) - room.view) * Math.min(1, dt * 4);
    const fly = machine(room.sel) - room.x,
      busy2 = Math.abs(fly) > 3;
    room.x += Math.sign(fly) * Math.min(Math.abs(fly), dt * Math.max(40, Math.abs(fly) * 3.4));
    const fx = focus() - Math.round(room.view),
      floor = ground - 6,
      X = (x: number) => fx + x,
      play = clock - room.peck < 0.5,
      joy = clock - room.joy < 3;
    use(pSprite);
    gl.uniform1i(P.u("sTex"), 0);
    air(0, 0);
    gl.uniform1f(P.u("uSway"), 0);
    gl.uniform3fv(P.u("uLight"), [0.8, 0.78, 0.94]);
    gl.uniform3fv(P.u("uHaze"), hour.haze);
    const wall = cached(`wall${floor}`, () => W0.wall(floor));
    gl.bindTexture(gl.TEXTURE_2D, wall.t);
    for (let x = ((((fx * 0.8) % 160) + 160) % 160) - 160; x < W; x += 160) sprite(wall, x, 0);
    for (let x = (((fx % 160) + 160) % 160) - 160; x < W; x += 160)
      for (let y = floor; y < H; y += art.boards.h) sprite(art.boards, x, y);
    const lampsIn: number[][] = [];
    for (let k = Math.floor(-fx / GAP) - 1; k * GAP + fx < W + 40; k++) {
      const x = X(k * GAP + GAP / 2);
      sprite(art.ceiling, x - 13, narrow ? 34 : 0);
      lampsIn.push([x, narrow ? 72 : 38, 84, 1]);
    }
    for (let i = 0; i < 5; i++) {
      const now2 = i === room.sel && !busy2,
        c = cached(`cab${i}|${room.won[i] ? 2 : now2 ? 1 : 0}|${now2 ? Math.floor(clock * 2.2) & 3 : 0}`, () =>
          W0.cabinet(i, room.won[i] ? 2 : now2 ? 1 : 0, Math.floor(clock * 2.2) & 3),
        );
      power(room.won[i] || now2 ? 1 : 0.12);
      sprite(c, X(machine(i)) - 35, floor + 10 - c.h);
      power(1);
      if (room.won[i] || now2) lampsIn.push([X(machine(i)), floor - 72, 60, 1]);
      if (i !== room.sel) {
        const q = (clock + i * 1.7) % 4;
        sprite(
          perched(26, q < 0.3 ? 1 : 0, q > 3 && q < 3.12, {}),
          X(machine(i)) - 13,
          floor + 10 - c.h - 23,
          i % 2 > 0,
        );
      }
    }
    gl.uniform3fv(P.u("uLight"), [0.95, 0.93, 1]);
    const s = 46,
      hat = wears(),
      up = hat.hat ? headroom(s) : 0,
      y = floor - 42 - (joy ? Math.abs(Math.sin(clock * 9)) * 9 : 0),
      x = X(room.x) - 30;
    if (busy2 || (joy && Math.floor(clock) % 2))
      sprite(flying(s, Math.floor(clock * 13) % BEATS, hat), x - s * 0.58, y - s * 0.95 - 8, fly < 0);
    else
      sprite(perched(s, play ? Math.floor(clock * 9) % 2 : 0, clock % 4 < 0.12, hat), x - s * 0.52, y - s * 0.88 - up);
    const lw = 13;
    sprite(
      cached(`soul${lw}|${Math.floor(clock * 7) % 3}`, () => lantern(lw, Math.floor(clock * 7) % 3)),
      X(room.x) - 48,
      floor - lw * 1.62 + 14,
    ); // set down on the floor: both wings are busy
    if (joy)
      for (let k = 0; k < 40; k++) {
        const u = ((clock - room.joy) * (0.5 + 0.5 * hash(k)) + hash(k + 9) * 0.3) % 1.4;
        sprite(
          art[`puff${k % 4}`],
          X(machine(room.sel)) + (hash(k + 2) - 0.5) * 130 * Math.min(1, u * 2),
          floor - 120 + u * 130 - Math.sin(Math.min(1, u * 2) * Math.PI) * 40,
          false,
          3,
          2,
        );
      }
    for (let k = 0; k < 3; k++) {
      const all = GAP * 6,
        d = k % 2 ? -1 : 1,
        u = (((k * 170 + clock * (10 + k * 3) * d) % all) + all) % all,
        f = Math.floor(clock * 2 + k) & 3;
      sprite(
        cached(`g${f}|${k}`, () => W0.person(44, f, k * 3 + 1)),
        X(u - GAP) - 14,
        floor + 34 - 44 - 13 + k * 3,
        d < 0,
      );
    }
    glow(lampsIn, 0.9, [0.8, 0.78, 0.94], X(room.x) - 48 + lw / 2, floor + 8 - lw * 0.5, 0.9, 0, true);
  }
  /** One frame: the valley, the arcade, or the arcade opening out of its own door. */
  function draw(dt: number) {
    const want = entered ? 1 : 0;
    inside += Math.sign(want - inside) * Math.min(Math.abs(want - inside), dt * 1.5);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lamplight.target);
    gl.viewport(0, 0, W, H);
    drawScene(dt);
    letters.print(
      lamplight,
      W,
      H,
      ring.x,
      ring.y,
      allLetters ? 9999 : ring.r,
      px < 3 ? 4 : 3,
      inside > 0.5 ? 1 : hour.night[0],
      shades(),
      heaven(),
      ground + 6 - rise,
      root.classList.contains("welcome") ? 0 : 0.8 * (1 - inside),
    );
  }
  // the words of the page have no boxes: on their side there is only clear sky while they are on the screen
  const places = [...document.querySelectorAll<HTMLElement>("main .card, #arcade .card")],
    rest = document.querySelector<HTMLElement>(".hero .rest")!;
  /** The sky of this hour, a little lighter by day and darker by night, so that words read on all of it. */
  const heaven = () => {
    if (inside > 0.5)
      return Array(3)
        .fill(rgb(root.dataset.sky === "night" ? "#0f1634" : "#dfe9ee"))
        .flat();
    const pale = [0.98, 0.96, 0.95];
    return [hour.top, hour.mid, hour.haze].flatMap((c) =>
      c.map((v, i) => (root.dataset.sky === "night" ? v * 0.6 : v + (pale[i] - v) * 0.5)),
    );
  };
  let airs = "";
  function shades() {
    // on a phone the fade behind the words is part of the words (phone.css): the finger moves both at once
    const [, , , , , , ...low] = heaven().map((v) => Math.round(Math.min(1, v) * 255)),
      top = heaven()
        .slice(0, 3)
        .map((v) => Math.round(Math.min(1, v) * 255));
    if (narrow && airs !== `${low}|${top}`) {
      airs = `${low}|${top}`;
      root.style.setProperty("--air", `rgb(${low})`);
      root.style.setProperty("--air-top", `rgb(${top})`);
    }
    const bar = inside > 0.5 ? 0 : document.querySelector("header.top")!.getBoundingClientRect().bottom,
      // on a phone the open arcade moves the whole picture up: the fade behind the card moves with it
      lift = inside > 0 ? document.querySelector("#valley")!.getBoundingClientRect().top : 0,
      out: Shade[] = [];
    words = [];
    if (root.classList.contains("welcome")) return out;
    for (const el of places) {
      const first = narrow && el.contains(rest), // on a phone the headline stands in the sky, the rest at the bottom
        b = (first ? rest : el).getBoundingClientRect(),
        seen = Math.min(b.bottom, innerHeight) - Math.max(b.top, bar),
        k = b.width > 1 ? Math.max(0, Math.min(1, seen / Math.min(b.height, innerHeight * (narrow ? 0.1 : 0.4)))) : 0;
      el.toggleAttribute("data-lit", k > 0.3);
      const own = (q: DOMRect) => words.push({ x: q.left, y: q.top, w: q.width, h: q.height });
      if (first) own(el.firstElementChild!.getBoundingClientRect());
      if (narrow && inside <= 0.5) {
        if (k) own(b);
        el.style.setProperty("--lit", "1");
        continue;
      }
      if (!k) {
        el.style.setProperty("--lit", "0"); // after a jump it would still stand behind the menu
        continue;
      }
      own(b);
      el.style.setProperty("--lit", String(first ? 1 : Math.round(k * 20) / 20));
      el.style.setProperty("--cut", `${Math.round(Math.max(0, bar - el.getBoundingClientRect().top))}px`); // nothing shows behind the menu
      const mid = (b.left + b.width / 2) / innerWidth,
        end = inside > 0.5 ? 9999 : (b.bottom + 14) / px;
      if (narrow || el.matches(".house") || Math.abs(mid - 0.5) < 0.1)
        out.push([(b.top - lift - 6) / px, 0, narrow ? 34 : 70, 0.96 * k, end]);
      else if (mid < 0.5) out.push([(b.right - b.width * 0.12) / px, -1, W * 0.16, 0.96 * k, end]);
      else out.push([(b.left + b.width * 0.02) / px, 1, W * 0.12, 0.96 * k, end]);
    }
    return out;
  }
  function drawScene(dt: number) {
    if (inside < 1) frame(dt);
    else {
      clock += dt;
      follow(along(scrollY + innerHeight / 2), dt);
      prev = at * step;
      for (const el of [...pins.raven, pins.owl, pins.cloth]) pin(el, false);
    }
    if (inside <= 0) return;
    const t = inside * inside * (3 - 2 * inside),
      base = ground + 6,
      l = doorway - 73 + W0.HALL.door[0] - cam,
      w = W0.HALL.door[1] - W0.HALL.door[0],
      x0 = l * (1 - t),
      x1 = (l + w) * (1 - t) + W * t,
      y0 = (base - W0.HALL.h) * (1 - t),
      y1 = base * (1 - t) + H * t; // grows from the doorway to the whole screen
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.round(x0), Math.round(H - y1), Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(y1 - y0)));
    arcade(dt);
    gl.disable(gl.SCISSOR_TEST);
  }
  // another season or festival: paint it off screen, then swap
  let wearing = `${W0.look.season}|${W0.look.fest}`,
    changing = false;
  async function redress() {
    const want = () => `${dress.season ?? dress.now.season}|${dress.fest ?? dress.now.fest}`;
    if (changing || want() === wearing) return;
    changing = true;
    wearing = want();
    paintAs();
    const fresh = await paint(),
      old = [...Object.values(art), ...memo.values()];
    memo.clear();
    Object.assign(art, fresh);
    build();
    const live = new Set([...Object.values(art), ...memo.values()]);
    for (const t of old) if (!live.has(t)) gl.deleteTexture(t.t);
    changing = false;
    redress();
  }

  let last = 0,
    raf = 0,
    frames = 0,
    busy = 0;
  const tick = (t: number) => {
    raf = requestAnimationFrame(tick);
    const dt = (t - last) / 1000;
    last = t;
    if (dt <= 0 || "away" in root.dataset) return; // story mode lies over the page
    const a = performance.now();
    draw(Math.min(0.04, dt));
    if (!inside && speed.slow(dt)) layout();
    redress();
    busy += performance.now() - a;
    frames++;
  };
  const play = (on: boolean) => {
    cancelAnimationFrame(raf);
    last = performance.now();
    if (on) raf = requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange", () => play(!document.hidden));
  // a phone short of memory takes the picture away, often while another app is open: start again when it gives it back
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    play(false);
    root.classList.remove("story");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    if (!("away" in root.dataset)) location.reload();
    else addEventListener("popstate", () => location.reload()); // after story mode, which lies over the page
  });
  let wait = 0;
  const again = () => {
    clearTimeout(wait);
    wait = window.setTimeout(layout, 120);
  };
  new ResizeObserver(again).observe(document.body);
  addEventListener("resize", again);
  draw(1 / 60);
  play(true);
  progress(1);
  return {
    nod: () => {
      nod = clock;
    },
    /** The machines tell the arcade which one is on, which have a score, and when a key is pressed. */
    arcade: (sel: number, won: boolean[], did: "pick" | "move" | "win") => {
      room.sel = sel;
      room.won = won;
      if (did !== "pick") room.peck = clock;
      if (did === "win") room.joy = clock;
    },
    /** Which machine is under a point of the window, or -1. */
    machineAt: (x: number, y: number) => {
      if (inside < 0.9 || y / px > ground + 12 || y / px < ground - 135) return -1;
      const i = Math.round((x / px - focus() + room.view) / GAP);
      return i >= 0 && i < 5 && Math.abs(x / px - focus() + room.view - i * GAP) < 36 ? i : -1;
    },
    enter: (yes: boolean) => {
      entered = yes;
    },
    /** True when a point of the window is on the arcade building. */
    doorAt: (x: number, y: number) =>
      !entered &&
      inside === 0 &&
      Math.round(at) === ARC &&
      Math.abs(x / px - doorway + cam) < 74 &&
      Math.abs(y / px - (ground - 48)) < 54,
    /** True when a point of the window is on the books in the old tree, once they are lit. */
    booksAt: (x: number, y: number) =>
      inside === 0 && on[6] > 0.5 && Math.abs(x / px - trunk + cam) < 20 && Math.abs(y / px - (ground - 58)) < 28,
    /** Press the raven and it takes off, turns a loop and lands again. */
    ravenAt: (x: number, y: number) =>
      inside === 0 &&
      hero.down &&
      Math.abs(x / px - hero.x + cam) < lead * 0.5 &&
      y / px < hero.y &&
      y / px > hero.y - lead,
    poke: () => {
      if (clock - poked > 2) poked = clock;
    },
    /** For the sound: where the visitor is. */
    place: () => ({ hour: now, inside, stop: Math.round(at), season: W0.look.season, fest: W0.look.fest }),
    /** Flies to the next stop. */
    next: () => land(Math.round(at) + 1),
    /** Goes to the stop that holds this part of the page. False if it is not at one. */
    go: (el: Element) => {
      const i = stops.findIndex((s) => s.contains(el) || el.contains(s));
      if (i >= 0) land(i);
      return i >= 0;
    },
    cheer: () => {
      party = nod = clock;
      for (const b of birds) if (Math.abs(b.x - cam - W / 2) < W) b.away ||= 0.001;
    },
    stats: () => ({
      frames,
      ms: +(busy / frames).toFixed(2),
      W,
      H,
      at: +at.toFixed(2),
      raven: Math.round(hero.x),
      train: Math.round(trainAt),
      lit: +lit.toFixed(2),
      down: hero.down,
      high: Math.round(high),
      flock: flock.length,
      on: on.filter((v) => v > 0.9).length,
      hour: +now.toFixed(2),
      inside: +inside.toFixed(2),
      letters: Math.round(ring.r),
      season: W0.look.season,
      fest: W0.look.fest,
    }),
  };
}
