// The Unrolling Sphere (DESIGN.md 1b). One point cloud, three shapes:
// sphere (the club) -> branch graph (fork/commit/review/merge) -> orbit.
// Sections declare which shape and where via data-stage="<name>".
import {
  BufferAttribute,
  BufferGeometry,
  NormalBlending,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from "three";

type Shape = 0 | 1 | 2; // sphere, graph, orbit
type Stage = { shape: Shape; x: number; y: number; s: number; a: number; explode: number };
type Params = { w: [number, number, number]; x: number; y: number; s: number; a: number; explode: number };

const FOV = 35;
const CAM_Z = 8;

// x/y are fractions of the half-viewport, s is a fraction of the half-height
// (desktop) or half-width (mobile). The renderer resolves them to world units.
const DESKTOP: Record<string, Stage> = {
  hero: { shape: 0, x: 0.55, y: 0.02, s: 0.56, a: 1, explode: 0 },
  "hero-art": { shape: 0, x: 0.55, y: 0.02, s: 0.56, a: 0, explode: 0.8 }, // the illustration holds the hero
  programs: { shape: 0, x: 0.5, y: 0, s: 0.5, a: 0.55, explode: 0.1 },
  track: { shape: 1, x: 0, y: 0.08, s: 0.0, a: 1, explode: 0 },
  voices: { shape: 2, x: 0.64, y: 0, s: 0.48, a: 0.8, explode: 0 },
  faq: { shape: 2, x: 0.62, y: 0, s: 0.52, a: 0.32, explode: 0.12 },
  cta: { shape: 0, x: 0.3, y: 0.38, s: 0.5, a: 0.3, explode: 0 },
  sub: { shape: 0, x: 0.68, y: 0.22, s: 0.4, a: 0.38, explode: 0 },
};
const MOBILE: Record<string, Stage> = {
  hero: { shape: 0, x: 0.62, y: 0.62, s: 0.82, a: 0.5, explode: 0 },
  "hero-art": { shape: 0, x: 0.62, y: 0.62, s: 0.82, a: 0, explode: 0.8 },
  programs: { shape: 0, x: 0, y: 0, s: 0.8, a: 0.16, explode: 0.4 },
  track: { shape: 1, x: 0, y: 0, s: 0.0, a: 0.55, explode: 0 },
  voices: { shape: 2, x: 0, y: 0.1, s: 0.9, a: 0.3, explode: 0 },
  faq: { shape: 2, x: 0, y: 0, s: 0.9, a: 0.14, explode: 0.12 },
  cta: { shape: 0, x: 0, y: 0.05, s: 0.85, a: 0.4, explode: 0 },
  sub: { shape: 0, x: 0.25, y: 0.55, s: 0.62, a: 0.3, explode: 0 },
};

// ---------- deterministic geometry ----------
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());

function sphere(n: number, r: () => number): Float32Array {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const shell = 1 + gauss(r) * 0.012;
    out.set([Math.cos(th) * rad * shell, y * shell, Math.sin(th) * rad * shell], i * 3);
  }
  // Shuffle so neighbouring indices are not neighbours on the sphere: the morph then scatters organically.
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    for (let k = 0; k < 3; k++) [out[i * 3 + k], out[j * 3 + k]] = [out[j * 3 + k], out[i * 3 + k]];
  }
  return out;
}

function orbit(n: number, r: () => number): Float32Array {
  const out = new Float32Array(n * 3);
  const tilt = 0.42;
  for (let i = 0; i < n; i++) {
    const core = i % 9 === 0; // the core team: a small dense nucleus
    const th = r() * 6.2832;
    const R = core ? 0.32 * Math.cbrt(r()) : 1.25 + gauss(r) * 0.1 + (i % 3 === 0 ? 0.32 : 0);
    const x = Math.cos(th) * R;
    const z = Math.sin(th) * R;
    const y = core ? gauss(r) * 0.15 : gauss(r) * 0.035;
    out.set([x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)], i * 3);
  }
  return out;
}

// A git graph on x in [-2, 2]: main lane plus three branches that fork and merge back.
// Returns positions and which points are commit nodes (accent candidates).
function graph(n: number, r: () => number, vertical: boolean): { pos: Float32Array; node: Uint8Array } {
  const lanes: Array<{ y: number; from: number; to: number; parent: number }> = [
    { y: 0, from: -2, to: 2, parent: 0 },
    { y: 0.55, from: -1.55, to: 0.35, parent: 0 },
    { y: -0.55, from: -0.55, to: 1.45, parent: 0 },
    { y: 1.0, from: -1.0, to: -0.1, parent: 0.55 },
  ];
  const commitsPer = [11, 6, 6, 3];
  const curve = 0.22; // x-length of the fork/merge bend
  const sample = (li: number, t: number): [number, number] => {
    const L = lanes[li];
    const x = L.from + (L.to - L.from) * t;
    if (li === 0) return [x, 0];
    const ease = (u: number) => u * u * (3 - 2 * u);
    let y = L.y;
    if (x < L.from + curve) y = L.parent + (L.y - L.parent) * ease((x - L.from) / curve);
    else if (x > L.to - curve) y = L.parent + (L.y - L.parent) * ease((L.to - x) / curve);
    return [x, y];
  };
  const pos = new Float32Array(n * 3);
  const node = new Uint8Array(n);
  const lineShare = 0.55;
  const totalLen = lanes.reduce((s, L) => s + (L.to - L.from), 0);
  for (let i = 0; i < n; i++) {
    let x: number, y: number, z: number;
    if (i < n * lineShare) {
      // line: choose a lane weighted by length
      let pick = r() * totalLen;
      let li = 0;
      while (pick > lanes[li].to - lanes[li].from) pick -= lanes[li].to - lanes[li].from, li++;
      [x, y] = sample(li, r());
      y += gauss(r) * 0.012;
      z = gauss(r) * 0.03;
    } else {
      // commit node: a small dense ball on a lane
      const li = Math.floor(r() * lanes.length);
      const k = Math.floor(r() * commitsPer[li]);
      [x, y] = sample(li, (k + 0.5) / commitsPer[li]);
      const rad = 0.06 * Math.cbrt(r());
      const th = r() * 6.2832;
      const ph = Math.acos(2 * r() - 1);
      x += rad * Math.sin(ph) * Math.cos(th);
      y += rad * Math.cos(ph);
      z = rad * Math.sin(ph) * Math.sin(th);
      node[i] = li === 0 && k % 4 === 3 ? 2 : 1; // every 4th main-line commit is a release (accent)
    }
    y -= 0.2; // visually centre lanes (y range -0.55..1.0)
    pos.set(vertical ? [-y, -x, z] : [x, y, z], i * 3);
  }
  return { pos, node };
}

// ---------- shaders ----------
const vert = /* glsl */ `
  attribute vec3 aS;
  attribute vec3 aG;
  attribute vec3 aR;
  attribute vec4 aRand; // size, alpha, accent, phase
  uniform vec3 uW;
  uniform float uTime;
  uniform float uExplode;
  uniform float uPx;
  uniform float uScale;
  varying float vA;
  varying float vAcc;
  void main() {
    vec3 p = aS * uW.x + aG * uW.y + aR * uW.z;
    float split = 1.0 - max(uW.x, max(uW.y, uW.z));
    float ph = aRand.w * 6.2832;
    vec3 drift = vec3(sin(ph * 13.0 + uTime * 0.35), cos(ph * 7.0 + uTime * 0.28), sin(ph * 5.0 - uTime * 0.31));
    p += drift * (0.012 + split * 0.55 + uExplode * 0.5);
    p += normalize(aS) * sin(uTime * 0.8 + ph) * 0.01 * uW.x;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.55 + aRand.x * 1.3) * uPx * (1.0 + aRand.z * 0.35) / -mv.z;
    float depth = clamp((world.z / max(uScale, 0.001)) * 0.5 + 0.5, 0.0, 1.0);
    vA = aRand.y * (0.28 + 0.72 * depth);
    vAcc = aRand.z;
  }
`;
const frag = /* glsl */ `
  precision mediump float;
  uniform vec3 uInk;
  uniform vec3 uAccent;
  uniform float uAlpha;
  varying float vA;
  varying float vAcc;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.32, d) * vA * uAlpha;
    gl_FragColor = vec4(mix(uInk, uAccent, vAcc), a);
  }
`;

const hex = (css: string): [number, number, number] => {
  const m = css.trim().replace("#", "");
  const v = parseInt(m.length === 3 ? m.replace(/./g, "$&$&") : m, 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

// ---------- runtime ----------
export function mountSphere(canvas: HTMLCanvasElement): () => void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(pointer: fine)").matches;
  let mobile = innerWidth < 768;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowEnd = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  const n = mobile || lowEnd ? 3600 : 7200;
  const r = rng(0xd5f3);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = CAM_Z;

  const geo = new BufferGeometry();
  const s = sphere(n, r);
  const o = orbit(n, r);
  const g = graph(n, rng(0x9e37), mobile);
  const rand = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const acc = g.node[i] === 2 ? 1 : g.node[i] === 1 && r() < 0.3 ? 1 : 0;
    rand.set([r() * r(), 0.45 + r() * 0.55, acc, r()], i * 4);
  }
  geo.setAttribute("position", new BufferAttribute(s, 3)); // for bounds; shader reads aS/aG/aR
  geo.setAttribute("aS", new BufferAttribute(s, 3));
  geo.setAttribute("aG", new BufferAttribute(g.pos, 3));
  geo.setAttribute("aR", new BufferAttribute(o, 3));
  geo.setAttribute("aRand", new BufferAttribute(rand, 4));

  const uniforms = {
    uW: { value: new Vector3(1, 0, 0) },
    uTime: { value: 0 },
    uExplode: { value: 0 },
    uPx: { value: 1 },
    uScale: { value: 1 },
    uAlpha: { value: 1 },
    uInk: { value: new Vector3() },
    uAccent: { value: new Vector3() },
  };
  const mat = new ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    // Monochrome: commit nodes in full ink, the cloud in the softer tone.
    uniforms.uInk.value.set(...hex(cs.getPropertyValue("--color-ink-soft")));
    uniforms.uAccent.value.set(...hex(cs.getPropertyValue("--color-ink")));
  };
  readColors();

  // viewport in world units at z=0
  let halfW = 1;
  let halfH = 1;
  const resize = () => {
    const w = innerWidth;
    const h = innerHeight;
    const wasMobile = mobile;
    mobile = w < 768;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan((FOV * Math.PI) / 360) * CAM_Z;
    halfW = halfH * camera.aspect;
    uniforms.uPx.value = (mobile ? 26 : 34) * Math.min(devicePixelRatio, 2) * Math.min(1.25, Math.max(0.7, h / 900));
    if (wasMobile !== mobile) {
      (geo.getAttribute("aG") as BufferAttribute).copyArray(graph(n, rng(0x9e37), mobile).pos).needsUpdate = true;
    }
    anchors = scan();
  };

  // ---------- stages ----------
  type Anchor = { el: Element; name: string };
  let anchors: Anchor[] = [];
  const scan = (): Anchor[] =>
    [...document.querySelectorAll("[data-stage]")].map((el) => ({ el, name: (el as HTMLElement).dataset.stage! }));

  const resolve = (name: string): Params => resolveStage((mobile ? MOBILE : DESKTOP)[name] ?? (mobile ? MOBILE : DESKTOP).sub);
  const resolveStage = (st: Stage, compact = false): Params => {
    let scale: number;
    if (compact) {
      // A program hover: the shape stays in the right half, beside the list.
      scale = (mobile ? halfW * st.s : Math.min(halfH * st.s, halfW * 0.42)) * (st.shape === 1 ? 0.55 : 1);
    } else if (st.shape === 1) {
      // graph: fit its long axis (4 units) to 86% of the long viewport axis
      scale = mobile ? (halfH * 0.86) / 2 : Math.min((halfW * 0.78) / 2, (halfH * 0.72) / 0.8);
    } else {
      scale = mobile ? halfW * st.s : Math.min(halfH * st.s, halfW * 0.42);
    }
    const w: [number, number, number] = [0, 0, 0];
    w[st.shape] = 1;
    return { w, x: st.x * halfW, y: st.y * halfH, s: scale, a: st.a, explode: st.explode };
  };

  // Blend between the two anchors around the viewport's centre line.
  // An anchor's position is its block's centre (capped at one viewport for tall blocks).
  // Programs list: hovering (or, on touch, scrolling to) a program shows its own shape.
  let hint: { shape: Shape; explode: number } | null = null;
  const onHint = (e: Event) => {
    hint = (e as CustomEvent).detail;
    poke();
  };
  const target = (): Params => {
    if (hint) {
      const base = (mobile ? MOBILE : DESKTOP).programs;
      return resolveStage({ ...base, shape: hint.shape, explode: hint.explode, a: Math.max(base.a, mobile ? 0.3 : 0.85), x: mobile ? base.x : 0.5 }, true);
    }
    if (!anchors.length) return resolve("sub");
    const mid = innerHeight * 0.5;
    const tops = anchors.map((a) => {
      const r = a.el.getBoundingClientRect();
      return r.top + Math.min(r.height, innerHeight) / 2;
    });
    let i = 0;
    while (i < anchors.length - 1 && tops[i + 1] <= mid) i++;
    const A = resolve(anchors[i].name);
    if (i === anchors.length - 1) {
      // Past the last stage block (sub-page content, footer): fade the scene out.
      const bottom = anchors[i].el.getBoundingClientRect().bottom;
      A.a *= Math.min(1, Math.max(0, bottom / mid));
      return A;
    }
    if (tops[i] > mid) return A;
    const B = resolve(anchors[i + 1].name);
    let t = (mid - tops[i]) / Math.max(1, tops[i + 1] - tops[i]);
    t = Math.min(1, Math.max(0, (t - 0.45) / 0.55)); // hold each shape, morph in the last stretch
    t = t * t * (3 - 2 * t);
    const L = (a: number, b: number) => a + (b - a) * t;
    return {
      w: [L(A.w[0], B.w[0]), L(A.w[1], B.w[1]), L(A.w[2], B.w[2])],
      x: L(A.x, B.x),
      y: L(A.y, B.y),
      s: L(A.s, B.s),
      a: L(A.a, B.a),
      explode: L(A.explode, B.explode),
    };
  };

  const cur: Params = { ...resolve("hero") };
  let first = true;
  let pointer = { x: 0, y: 0 };
  let tilt = { x: 0, y: 0 };
  let rotY = 0;
  let inkKick = 0;
  let last = performance.now();
  let raf = 0;
  let running = false;

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const still = reduced.matches;
    const T = target();
    const k = first || still ? 1 : 1 - Math.exp(-dt * 3.2);
    first = false;
    for (let j = 0; j < 3; j++) cur.w[j] += (T.w[j] - cur.w[j]) * k;
    cur.x += (T.x - cur.x) * k;
    cur.y += (T.y - cur.y) * k;
    cur.s += (T.s - cur.s) * k;
    cur.a += (T.a - cur.a) * k;
    cur.explode += (T.explode - cur.explode) * k;

    if (!still) {
      uniforms.uTime.value += dt;
      rotY += dt * 0.07 * (1 - cur.w[1] * 0.9); // the graph holds still so it stays readable
      tilt.x += (pointer.y * 0.18 - tilt.x) * (1 - Math.exp(-dt * 2.5));
      tilt.y += (pointer.x * 0.25 - tilt.y) * (1 - Math.exp(-dt * 2.5));
    }
    // Graph faces the camera; sphere/orbit spin.
    const spin = rotY * (1 - cur.w[1]);
    points.rotation.set(tilt.x + 0.12 * cur.w[0], spin + tilt.y, 0);
    points.position.set(cur.x, cur.y, 0);
    points.scale.setScalar(cur.s);
    uniforms.uW.value.set(cur.w[0], cur.w[1], cur.w[2]);
    // The cloud gathers as the intro sheet burns away, and the theme ink pushes it outward.
    const burn = parseFloat(document.documentElement.style.getPropertyValue("--burn") || "1");
    inkKick *= Math.exp(-dt * 2.2);
    uniforms.uExplode.value = cur.explode + (1 - burn) * 1.6 + inkKick * 0.5;
    uniforms.uScale.value = cur.s;
    uniforms.uAlpha.value = cur.a * (document.documentElement.dataset.theme === "light" ? 0.85 : 1);
    if (document.documentElement.dataset.sheet !== "covered") renderer.render(scene, camera);

    if (!canvas.classList.contains("is-ready")) canvas.classList.add("is-ready");
    raf = still ? 0 : requestAnimationFrame(frame);
  };

  const start = () => {
    if (running || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame((t) => {
      running = !reduced.matches;
      frame(t);
    });
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    running = false;
  };
  // Reduced motion renders on demand only.
  const poke = () => (reduced.matches ? requestAnimationFrame(frame) : start());

  const onVis = () => (document.hidden ? stop() : start());
  const onMove = (e: PointerEvent) => {
    pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
  };
  const onTheme = () => {
    inkKick = 1;
    readColors();
    poke();
  };
  const onPage = () => {
    hint = null;
    anchors = scan();
    poke();
  };

  resize();
  addEventListener("resize", resize);
  addEventListener("scroll", poke, { passive: true });
  if (finePointer) addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  document.addEventListener("themechange", onTheme);
  document.addEventListener("stagehint", onHint);
  document.addEventListener("astro:page-load", onPage);
  reduced.addEventListener("change", poke);
  start();

  return () => {
    stop();
    removeEventListener("resize", resize);
    removeEventListener("scroll", poke);
    removeEventListener("pointermove", onMove);
    document.removeEventListener("visibilitychange", onVis);
    document.removeEventListener("themechange", onTheme);
    document.removeEventListener("stagehint", onHint);
    document.removeEventListener("astro:page-load", onPage);
    reduced.removeEventListener("change", poke);
    geo.dispose();
    mat.dispose();
    renderer.dispose();
  };
}
