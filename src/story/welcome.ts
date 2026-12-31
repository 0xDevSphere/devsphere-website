import { Art, hash, mood, ramp } from "./paint";
import { beak, headroom, idle, lantern, owl, ravenFlying, ravenPerched } from "./birds";
import { hanging, look } from "./world";

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
// The fire starts where the visitor's pointer is and eats the wood outwards. Noise after Ksenia Kondrashova's burning paper (MIT).
const FS = `precision highp float; varying vec2 v; uniform vec2 uArt; uniform vec2 uFlame, uFrom; uniform vec3 uFire; uniform float uGo, uT; uniform sampler2D uTex;
float bayer(vec2 q){ q = mod(q, 4.); return mod(q.x * 5. + q.y * 7. + mod(q.x * q.y, 3.) * 3., 16.) / 16.; }
float rnd(vec2 n){ return fract(cos(dot(n, vec2(12.9898, 4.1414))) * 43758.5453); }
float noise(vec2 n){ vec2 b = floor(n), f = smoothstep(0., 1., fract(n)); return mix(mix(rnd(b), rnd(b + vec2(1, 0)), f.x), mix(rnd(b + vec2(0, 1)), rnd(b + 1.), f.x), f.y); }
float fbm(vec2 n){ float t = 0., a = .5; for (int i = 0; i < 4; i++) { t += noise(n) * a; n *= 2.; a *= .55; } return t; }
void main(){ vec2 s = floor(v * uArt); float b = bayer(s); vec4 c = texture2D(uTex, (s + .5) / uArt); if (c.a < .1) { gl_FragColor = vec4(0.); return; } // the window
  float far = length(max(uFrom, uArt - uFrom)), d = length(s - uFlame), e = length(s - uFrom), when = e / far * .72 + fbm(s / 34. + 3.) * .42 * min(1., e / 60.), t = uGo * 1.3 - .02, left = when - t;
  if (uGo > 0. && left < 0.) { gl_FragColor = vec4(0.); return; }
  vec3 k = c.rgb; float lick = noise(vec2(s.x / 7., s.y / 7. + uT * 3.));
  float near = 1. - d / 92.; k += uFire * .54 * floor(max(near, 0.) * 5. + b) / 5. * (.42 + .06 * sin(uT * 9.)); // the lantern lights the boards
  if (uGo > 0.) { k *= smoothstep(.02, .2, left + b * .03) * .92 + .08;
    k += uFire * .62 * step(left, .16) * floor((1. - left / .16) * 4. + b) / 4. * .5;
    if (left < .012 + lick * .035) k = left < .008 + lick * .012 ? mix(uFire, vec3(1.), .9) : min(uFire * .86 + .08, 1.); }
  gl_FragColor = vec4(min(k, 1.), 1.); }`;

type Eyes = { x: number; y: number; seed: number };
const LETTERS = [..."DEVSPHERE"];
/** Copies a picture over another. */
const put = (a: Art, b: Art, x: number, y: number, flip = false, rows = b.h) => {
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < b.w; i++) {
      const k = (j * b.w + (flip ? b.w - 1 - i : i)) * 4,
        X = x + i,
        Y = y + j;
      if (b.d[k + 3] && X >= 0 && Y >= 0 && X < a.w && Y < a.h) {
        const q = (Y * a.w + X) * 4;
        a.d[q] = b.d[k];
        a.d[q + 1] = b.d[k + 1];
        a.d[q + 2] = b.d[k + 2];
        a.d[q + 3] = 255;
      }
    }
};

/** The wall: old boards with knotholes. Something lives behind them. Also says where the sign, the letters and the holes are. */
function wall(W: number, H: number, room: number) {
  const dead = mood.cursed,
    WOOD = dead
      ? ["#08060c", "#150f19", "#221824", "#30222e", "#402d38"]
      : ["#2b2032", "#43303f", "#5d434b", "#765a58", "#927469"],
    a = new Art(W, H),
    tall = 27,
    wide = 190;
  a.rect(0, 0, W, H, (x, y) => {
    const row = Math.floor(y / tall),
      off = Math.floor(hash(row + 3) * wide),
      col = Math.floor((x + off) / wide),
      u = (x + off) % wide,
      v = y % tall,
      e = Math.min(x, W - x, y, H - y);
    if (v === tall - 1 || u === 0 || (e < 26 && (x * 3 + y * 5) % 7 > e / 4)) return WOOD[0];
    if (v === 0) return WOOD[4];
    if ((u === 4 || u === wide - 5) && (v === 5 || v === tall - 7)) return "#1d1626"; // nails
    return ramp(
      WOOD,
      0.52 +
        (hash(row * 31 + col * 17 + 3) - 0.5) * 0.24 -
        (Math.floor(v * 0.9 + Math.sin((u + row * 40) * 0.03 + v * 0.5) * 2) % 5 === 0 ? 0.16 : 0),
      x,
      y,
    );
  });
  const size =
      [120, 100, 80, 60, 40].find((s) => s * 3.5 < W * 0.86 && s < H * 0.36 && H - room - s * 0.74 - 48 > 66) ?? 40,
    probe = new Art(size * 5, size * 1.6),
    tw = probe.text("DEVSPHERE", 0, 0, size, "#ffffff"),
    bw = Math.min(W - 16, tw + 44),
    bh = Math.round(size * 0.74 + 48),
    x0 = Math.round((W - bw) / 2),
    y0 = Math.round(Math.min(H * (H > W ? 0.36 : 0.37), H - room - bh));
  let at = Math.round((bw - tw) / 2);
  const letters = LETTERS.map((c) => {
    const g = new Art(size, size * 1.6),
      w = g.text(c, 0, 0, size, "#ffffff"),
      l = { x: at, w, g };
    at += w;
    return l;
  });
  // a window onto the real valley behind the page: it shows the hour, the season and the festival
  const wx = Math.round(Math.max(14, W * 0.07)),
    wy = 40,
    ww = Math.round(Math.min(W * (H > W ? 0.42 : 0.3), 190)),
    wh = Math.round(Math.min(y0 - wy - 18, ww * 0.72)),
    pane = wh > 26;
  const holes: Eyes[] = [];
  for (let k = 0; k < 60 && holes.length < Math.max(4, Math.min(9, Math.round(W / 55))); k++) {
    const x = 24 + hash(k * 3 + 5) * (W - 48),
      y = (Math.floor((38 + hash(k * 7 + 2) * (H - 62)) / tall) + 0.5) * tall;
    if (x > x0 - 20 && x < x0 + bw + 20 && y > y0 - (Math.abs(x - x0 - bw * 0.64) < 80 ? 90 : 22) && y < y0 + bh + 20)
      continue;
    if (Math.abs(x - W / 2) < (H > W ? W : 190) && y > y0 + bh) continue;
    if (pane && x > wx - 26 && x < wx + ww + 26 && y > wy - 22 && y < wy + wh + 26) continue;
    if (holes.some((h) => Math.hypot(h.x - x, h.y - y) < 52)) continue;
    holes.push({ x: Math.round(x), y: Math.round(y), seed: hash(k) });
  }
  for (const h of holes) {
    a.oval(h.x, h.y, 15, 10, WOOD[1]);
    a.oval(h.x, h.y, 13, 8.6, WOOD[4]);
    a.oval(h.x, h.y, 12, 7.6, WOOD[2]);
    a.oval(h.x, h.y + 0.5, 10.5, 6.4, "#0c0813");
  }
  if (pane) {
    a.rect(wx - 7, wy - 7, ww + 14, wh + 14, WOOD[0]);
    a.rect(wx - 6, wy - 6, ww + 12, wh + 12, (x, y) =>
      x < wx - 4 || y < wy - 4 ? WOOD[4] : x > wx + ww + 3 || y > wy + wh + 3 ? WOOD[1] : WOOD[3],
    );
    a.rect(wx - 11, wy + wh + 5, ww + 22, 5, (_, y) => (y < wy + wh + 7 ? WOOD[4] : WOOD[2]));
    for (let y = wy; y < wy + wh; y++)
      for (let x = wx; x < wx + ww; x++)
        if (Math.abs(x - wx - ww / 2) > 2 && Math.abs(y - wy - wh * 0.45) > 2)
          a.d.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 4);
        else a.px(x, y, WOOD[3]);
  }
  if (dead)
    for (const [cx, cy, l] of [
      [W * 0.1, H * 0.74, 60],
      [W * 0.86, H * 0.16, 60],
    ])
      for (let k = 0; k < 4; k++) {
        const x = cx + k * 9,
          y = cy + Math.abs(k - 1.5) * 5;
        a.poly(
          [
            [x, y],
            [x + 3, y + 2],
            [x - l * 0.28 + 1, y + l],
            [x - l * 0.3, y + l],
          ],
          "#050308",
        );
        a.line(x + 3, y + 3, x - l * 0.28 + 2, y + l - 2, WOOD[4]);
      } // something wanted to get in
  a.rect(x0 + 4, y0 + 6, bw, bh, "#0f0a16");
  a.rect(x0, y0, bw, bh, (_, y) =>
    dead ? (y < y0 + 2 ? "#4a3546" : "#251b2b") : y < y0 + 2 ? "#7381a8" : y > y0 + bh - 4 ? "#2b3350" : "#47527a",
  );
  for (const [x, y] of [
    [2, 2],
    [bw - 5, 2],
    [2, bh - 5],
    [bw - 5, bh - 5],
  ])
    a.rect(x0 + x, y0 + y, 3, 3, "#1d1626");
  if (look.season === "winter") {
    for (let x = 0; x < W; x++)
      a.rect(x, 0, 1, 7 + Math.sin(x * 0.05) * 3 + hash(x >> 2) * 3, (_, y) => (y > 7 ? "#cfdaea" : "#f8fafd"));
    for (let x = x0 - 1; x < x0 + bw + 1; x++)
      a.rect(x, y0 - 4 - Math.sin((x - x0) * 0.09) * 1.5, 1, 7 + hash(x >> 2) * 3, (_, y) =>
        y > y0 + 1 ? "#cfdaea" : "#f8fafd",
      );
  }
  for (let k = 0, n = Math.floor(W / 26); k < n; k++) {
    const h = hanging(look.fest, k);
    if (!h) break;
    const u = (k + 0.5) / n;
    a.line(
      (k * W) / n,
      14 + 60 * (k / n) * (1 - k / n),
      ((k + 1) * W) / n,
      14 + 60 * ((k + 1) / n) * (1 - (k + 1) / n),
      "#1d1626",
    );
    put(a, h, u * W - 8, 14 + 60 * u * (1 - u));
  }
  const hat = look.fest === "christmas" ? "christmas" : undefined,
    s = Math.round(Math.min(92, (y0 - 8) * (hat ? 0.8 : 0.95), W * 0.36));
  return { a, size, x0, y0, bw, bh, letters, holes, hat, s, bx: Math.round(Math.min(x0 + bw * 0.64, W - s * 1.16)) };
}
type Wall = ReturnType<typeof wall>;

/** The screen on the wall: nine letters that can be pressed out, and a prompt that can be typed at. */
function sign(m: Wall, off: Set<number>, line: string, caret: boolean): Art {
  const { size, bw, bh } = m,
    a = new Art(bw - 12, bh - 12),
    dot = size / 10,
    dead = mood.cursed,
    ty = Math.round(4 - size * 0.16);
  a.rect(0, 0, a.w, a.h, (x, y) =>
    x % 3 === 0 && y % 3 === 0 ? (dead ? "#1d0a14" : "#1d2750") : dead ? "#0a050b" : "#10162f",
  );
  const all = off.size === 9,
    tone = dead ? ["#ff8a7a", "#ec3a3e", "#9c1a2c", "#5a0f1e"] : ["#f4fffd", "#bff3ee", "#8fd6dd", "#2f6f86"];
  let nx = 0;
  if (all) {
    const g = new Art(size * 5, size * 1.6),
      w = g.text("DEV/NULL", 0, 0, size, "#ffffff");
    nx = Math.round((a.w - w) / 2);
    draw(g, nx, w, false);
  } else m.letters.forEach((l, i) => draw(l.g, l.x - 6, l.w, off.has(i)));
  function draw(g: Art, x: number, w: number, out: boolean) {
    for (let j = 0; j < g.h; j++)
      for (let i = 0; i < w; i++)
        if (g.d[(j * g.w + i) * 4 + 3]) {
          const v = j / size;
          a.px(
            x + i,
            ty + j,
            out
              ? dead
                ? "#1f0b14"
                : "#1f2a55"
              : dot > 5 && (i % dot < 1 || j % dot < 1)
                ? tone[3]
                : v < 0.45
                  ? tone[0]
                  : v < 0.72
                    ? tone[1]
                    : tone[2],
          );
          if (dead && !out && !g.d[((j + 1) * g.w + i) * 4 + 3] && hash(i + x) > 0.9 && v > 0.7)
            a.rect(x + i, ty + j, 2, 3 + hash(i) * 14, tone[1]);
        }
  } // at Halloween the letters drip
  const w = a.text(line, 10, bh - 42, 20, tone[2]);
  if (caret) a.rect(14 + w, bh - 35, 8, 12, tone[2]);
  return a;
}

const FESTS: Record<string, string> = {
  halloween: "halloween",
  christmas: "christmas",
  xmas: "christmas",
  diwali: "diwali",
  holi: "holi",
  eid: "eid",
  newyear: "newyear",
  "new year": "newyear",
};
/** What the prompt answers. "burn" opens the door. */
function answer(q: string): string {
  if (/^(enter|start|open|git push|cd valley|burn)$/.test(q)) return "burn";
  if (/^sudo/.test(q)) return "the raven is root here";
  if (/^(vim?|emacs|nano)\b/.test(q)) return "now nobody can leave";
  if (/^rm\b/.test(q)) return "nice try";
  return (
    (
      {
        help: "try: caw, lights, ls, git blame, diwali",
        ls: "lamps  ravens  1 owl  you",
        caw: "caw",
        hello: "caw",
        hi: "caw",
        whoami: "the next contributor",
        "git blame": "it was the raven",
        "git status": "nothing to commit, yet",
        "git log": "it starts with one small commit",
        exit: "there is no exit, only scroll",
        gm: "gm. wagmi",
        lights: "lights",
      } as Record<string, string>
    )[q] ?? `${q.slice(0, 14)}: not found. try help`
  );
}

/** The wooden welcome screen. Scrolling (or the button) burns it away once per visit; it calls `gone` when nothing is left. `wear` dresses the site for a festival. */
export async function startWelcome(box: HTMLElement, gone: () => void, wear: (fest: string) => void): Promise<boolean> {
  const root = document.documentElement,
    canvas = box.querySelector("canvas")!,
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  await document.fonts.load('20px "Jersey 10"', "A");
  const p = gl.createProgram()!;
  for (const [t, c] of [
    [gl.VERTEX_SHADER, VS],
    [gl.FRAGMENT_SHADER, FS],
  ] as const) {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, c);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error(
      gl.getProgramInfoLog(p),
      gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)),
    );
    return false;
  }
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(p, 0, "p");
  const at = gl.getAttribLocation(p, "p");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
    [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = (n: string) => gl.getUniformLocation(p, n),
    uGo = u("uGo"),
    uT = u("uT");
  let m!: Wall,
    W = 0,
    H = 0,
    px = 3,
    worn = "",
    view!: Art;
  const line0 = () => (m.bw > 300 ? "> open source and web3 club, rv university" : "> open source club");
  // the third number is the room the buttons under the sign need
  const size = () => {
    const w = innerWidth,
      h = innerHeight;
    px = w < 600 || h < 560 ? (devicePixelRatio >= 2 ? 1.5 : 2) : h > 1300 && w > 1900 ? 4 : 3;
    W = Math.ceil(w / px);
    H = Math.ceil(h / px);
    worn = `${look.season}${look.fest}`;
    m = wall(W, H, Math.ceil((h <= 760 && w >= h ? 70 : 150) / px));
    view = new Art(W, H);
    pics.clear();
    drawn = "";
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${H * px}px`;
    box.style.setProperty("--under", `${((m.y0 + m.bh) / H) * 100}%`);
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u("uArt"), W, H);
    if (go < 0.01) from = null;
  };
  // what is alive on the wall
  const pics = new Map<string, Art>(),
    pic = (id: string, make: () => Art) => {
      let v = pics.get(id);
      if (!v) pics.set(id, (v = make()));
      return v;
    };
  const mouse = { x: -999, y: -999 },
    off = new Set<number>();
  let typed = "",
    said = "",
    saidAt = -99,
    popped = -1,
    popAt = -99,
    loopAt = -99,
    dark = -99,
    drawn = "",
    from: number[] | null = null,
    go = 0,
    screen!: Art;
  const poke = () => {
      const t = performance.now() / 1000;
      if (t - loopAt > 1.8) loopAt = t;
    },
    tellMe = (v: string) => {
      said = v;
      saidAt = performance.now() / 1000;
    };
  const run = (q: string) => {
    const v = answer(q);
    if (FESTS[q]) {
      wear(FESTS[q]);
      tellMe(`dressing up for ${q}`);
    } else if (v === "burn") auto = true;
    else {
      if (v === "caw") poke();
      if (v === "lights") {
        LETTERS.forEach((_, i) => (off.has(i) ? off.delete(i) : off.add(i)));
        dark = performance.now() / 1000;
      }
      tellMe(v === "lights" ? "click" : v);
    }
  };
  const compose = (t: number) => {
    view.d.set(m.a.d);
    if (off.size === 9 && t - dark > 2.4) off.clear();
    const idleLine =
        Math.floor(t / 7) % 3 === 2 && m.bw > 300 && matchMedia("(pointer: fine)").matches
          ? "> psst. type help"
          : line0(),
      text = typed ? `> ${typed}` : t - saidAt < 3.6 ? `> ${said.slice(0, Math.floor((t - saidAt) * 32))}` : idleLine,
      caret = t % 1 < 0.5,
      id = `${[...off].join()}|${text}|${caret}`;
    if (id !== drawn) {
      drawn = id;
      screen = sign(m, off, text, caret);
    }
    put(view, screen, m.x0 + 6, m.y0 + 6);
    m.holes.forEach((h, i) => {
      // eyes follow the pointer; pressed, whoever is in there looks out
      const pop = i === popped ? Math.min(1, (t - popAt) * 5, (popAt + 2.4 - t) * 5) : 0;
      if (pop > 0) {
        const o = pic(`owl${Math.floor(t * 3) % 2}${(t * 1.3) % 1 < 0.12}`, () =>
          owl(40, 0, Math.floor(t * 3) % 2 ? 1 : -1, (t * 1.3) % 1 < 0.12, false),
        );
        put(view, o, h.x - 20, h.y + 6 - 25 * pop, false, Math.round(25 * pop));
        return;
      }
      if ((t * 0.07 + h.seed * 3) % 1 > 0.74 || (t + h.seed * 9) % 4.1 < 0.14) return;
      const dx = Math.max(-2, Math.min(2, Math.round((mouse.x - h.x) / 40))),
        dy = Math.max(-1, Math.min(1, Math.round((mouse.y - h.y) / 40))),
        seen = mouse.x > -900;
      for (const e of [-4, 4]) {
        view.oval(h.x + e, h.y + 0.5, 3.4, 3.4, mood.cursed ? "#d2303a" : "#eeb93f");
        view.rect(
          h.x + e - 1 + (seen ? dx : Math.round(Math.sin(t * 0.7 + h.seed * 9))),
          h.y - 1 + (seen ? dy : 0),
          2,
          3,
          "#0c0813",
        );
      }
    });
    // the raven: idles, looks at the pointer, takes a turn when pressed
    const q = idle(t + 1),
      l = (t - loopAt) / 1.8,
      up = m.hat ? headroom(m.s) : 0,
      fly = l >= 0 && l < 1,
      a = l * Math.PI * 2,
      left = !fly && mouse.x > -900 && mouse.x < m.bx + m.s * 0.4 && q.pose !== "stretch",
      pose = left ? ("look" as const) : q.pose,
      fx = fly ? Math.sin(a) * m.s * 0.9 : 0,
      fy = fly ? -(1 - Math.cos(a)) * m.s * 0.22 : -q.hop,
      away = fly && Math.cos(a) < 0,
      lw = Math.round(m.s * 0.24) | 1,
      hang = beak(pose, q.dip);
    if (fly) {
      const f = Math.floor(t * 14) % 10;
      put(
        view,
        pic(`f${f}`, () => ravenFlying(m.s, f, 10, { hero: true, hat: m.hat })),
        m.bx + fx,
        m.y0 - m.s + fy,
        away,
      );
    } else
      put(
        view,
        pic(`p${q.dip}${q.blink}${pose}`, () =>
          ravenPerched(m.s, { hero: true, hat: m.hat, dip: q.dip, blink: q.blink, pose }),
        ),
        m.bx,
        m.y0 - m.s * 0.88 - up - 2 + fy,
      );
    const lx = fly ? m.bx + fx + m.s * (away ? 0.11 : 1.05) - lw / 2 : m.bx + m.s * hang[0] - lw / 2,
      ly = (fly ? m.y0 - m.s * 0.25 : m.y0 - 2 - m.s * (0.88 - hang[1])) + fy,
      fl = Math.floor(t * 7) % 3;
    put(
      view,
      pic(`l${fl}`, () => lantern(lw, fl)),
      lx + Math.sin(t * 2.1) * (fly ? 3 : 1),
      ly,
    );
    gl.uniform2f(u("uFlame"), lx + lw / 2, ly + lw * 1.1);
    if (!from) gl.uniform2f(u("uFrom"), lx + lw / 2, ly + lw * 1.1);
    gl.uniform3fv(u("uFire"), mood.cursed ? [1, 0.12, 0.12] : [0.18, 0.96, 1]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, view.d);
  };
  /** What a point of the wall is: a letter, a hole, the raven, or nothing. */
  const spot = (): (() => void) | null => {
    const { x, y } = mouse,
      i = m.letters.findIndex((l) => x >= m.x0 + l.x && x < m.x0 + l.x + l.w),
      h = m.holes.findIndex((h) => Math.abs(h.x - x) < 14 && Math.abs(h.y - y) < 11);
    if (Math.abs(x - m.bx - m.s * 0.55) < m.s * 0.5 && y < m.y0 && y > m.y0 - m.s)
      return () => {
        poke();
        tellMe("caw");
      };
    if (h >= 0)
      return () => {
        popped = h;
        popAt = performance.now() / 1000;
      };
    if (i >= 0 && y > m.y0 + 6 && y < m.y0 + m.size * 0.8 + 6)
      return () => {
        off.has(i) ? off.delete(i) : off.add(i);
        if (off.size === 9) dark = performance.now() / 1000;
      };
    return null;
  };
  size();

  const rest = [...document.querySelectorAll<HTMLElement>("header.top, main, footer")],
    still = rest.map((e) => e.inert);
  rest.forEach((e) => (e.inert = true));
  let want = 0,
    last = performance.now(),
    auto = false,
    touch = 0,
    beat = 0;
  const stop = new AbortController(),
    on = { signal: stop.signal, passive: false } as const;
  const push = (v: number) => {
    if (v > 0 && !from && go < 0.01) {
      from = mouse.x > -900 ? [mouse.x, mouse.y] : null;
      if (from) gl.uniform2f(u("uFrom"), from[0], from[1]);
    }
    want = Math.max(0, Math.min(1, want + v));
  };
  const seen = (x: number, y: number) => {
    mouse.x = x / px;
    mouse.y = y / px;
  };
  addEventListener(
    "pointermove",
    (e) => {
      seen(e.clientX, e.clientY);
      canvas.style.cursor = spot() ? "pointer" : "";
    },
    on,
  );
  canvas.addEventListener(
    "click",
    (e) => {
      seen(e.clientX, e.clientY);
      spot()?.();
    },
    on,
  );
  addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      seen(e.clientX, e.clientY);
      push((e.deltaMode ? e.deltaY * 30 : e.deltaY) / 1500);
    },
    on,
  );
  addEventListener(
    "touchstart",
    (e) => {
      touch = e.touches[0].clientY;
      seen(e.touches[0].clientX, touch);
    },
    on,
  );
  addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      push((touch - e.touches[0].clientY) / (innerHeight * 0.75));
      touch = e.touches[0].clientY;
    },
    on,
  );
  addEventListener(
    "keydown",
    (e) => {
      if (e.target instanceof HTMLSelectElement) return; // choosing an hour or a season
      if (go > 0.01 || e.ctrlKey || e.metaKey || e.altKey) {
        /* burning, or a browser shortcut */
      } else if (e.key === "Enter" && typed) {
        e.preventDefault();
        run(typed.trim().toLowerCase());
        typed = "";
        return;
      } else if (e.key === "Backspace" && typed) {
        typed = typed.slice(0, -1);
        return;
      } else if (e.key.length === 1 && (typed || e.key !== " ")) {
        e.preventDefault();
        if (typed.length < (m.bw > 300 ? 34 : 16)) typed += e.key;
        return;
      }
      const v =
        { ArrowDown: 0.12, PageDown: 0.4, End: 1, ArrowUp: -0.12, PageUp: -0.4 }[e.key] ??
        (e.key === " " && !(e.target as Element).closest("button") ? 0.4 : 0);
      if (v) {
        e.preventDefault();
        push(v);
      }
    },
    on,
  );
  addEventListener("resize", size, { signal: stop.signal });
  box.querySelector("button")!.addEventListener("click", (e) => {
    if (e.clientX) seen(e.clientX, e.clientY);
    auto = true;
  });
  const tick = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (auto) push(dt * 0.62);
    go += (want - go) * (1 - Math.exp(-dt * 5));
    if (go < 0.01 && want < 0.01) from = null;
    if (worn !== `${look.season}${look.fest}`) size();
    if (t - beat > 80) {
      beat = t;
      compose(t / 1000);
    } // twelve pictures a second, like the birds
    box.style.setProperty("--go", go.toFixed(3));
    root.dataset.burning = go > 0.01 ? "1" : "";
    gl.uniform1f(uGo, go < 0.004 ? 0 : go);
    gl.uniform1f(uT, t / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (go < 0.93) return void requestAnimationFrame(tick);
    stop.abort();
    box.remove();
    root.classList.remove("welcome");
    delete root.dataset.burning;
    rest.forEach((e, i) => (e.inert = still[i]));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    gone();
  };
  requestAnimationFrame(tick);
  return true;
}
