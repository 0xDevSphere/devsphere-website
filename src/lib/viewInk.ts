// Ink-bleed theme switch, after codemure-official/ink-bleed-theme-changer (MIT,
// see LICENSE-codemure.txt), ported from MNEMOS-ZERO's src/ink/viewInk.ts.
// The View Transitions API snapshots the old and new theme; the new one is
// revealed through a polygon clip animated from JS. The polygon is built from
// codemure's shader terms: directional lobes, a boiling domain warp, branching
// tendrils, paper-fibre grit, and the cleanup soak that reaches the far corner.

export type Theme = "light" | "dark";
export type Point = { x: number; y: number };
type VT = { finished: Promise<void>; ready: Promise<void>; skipTransition(): void };

const DURATION = 2200; // ms: slow ink soak
const GROWTH = 0.7; // body reaches ~70% of the far corner; the cleanup soak covers the rest
const VERTS = 160;
const FRAMES = 90;
const THEME_COLOR = { dark: "#0C0C0B", light: "#E6E6E2" } as const;

const root = document.documentElement;
const getTheme = (): Theme => (root.dataset.theme === "light" ? "light" : "dark");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function applyTheme(theme: Theme): void {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* storage blocked: the theme still applies for this page view */
  }
  document.querySelectorAll("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(theme === "dark")));
  document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smootherstep: zero velocity and acceleration at both ends, so the drop eases in and settles.
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/** Clip-path keyframes for one ink drop at `c` covering a w*h snapshot. */
export function inkFrames(c: Point, w = innerWidth, h = innerHeight, seed = (Math.random() * 1e9) | 0): string[] {
  const far = Math.max(Math.hypot(c.x, c.y), Math.hypot(w - c.x, c.y), Math.hypot(c.x, h - c.y), Math.hypot(w - c.x, h - c.y));
  const r = rand(seed);
  const seedRot = r() * Math.PI * 2;
  const lobe1 = { p: r() * 6.283, a: 0.22 };
  const lobe2 = { p: r() * 6.283, a: 0.12 };
  const harmonics = Array.from({ length: 5 }, (_, i) => ({
    k: i + 2 + Math.floor(r() * 3),
    a: 0.04 + r() * 0.07,
    p: r() * 6.283,
    speed: (r() - 0.5) * 1.6,
  }));
  const tendrils = Array.from({ length: 12 + Math.floor(r() * 6) }, () => ({
    angle: r() * Math.PI * 2,
    width: 0.04 + r() * 0.08,
    length: 0.22 + r() * 0.45,
    curl: (r() - 0.5) * 0.6,
    lag: r() * 0.25,
    jag: r() * 6.283,
  }));
  // Paper fibres, smoothed so neighbours agree: a wet edge, not a saw-tooth.
  const raw = Array.from({ length: VERTS }, () => (r() - 0.5) * 0.03);
  const fibres = raw.map((_, i) => (raw[(i + VERTS - 1) % VERTS] + 2 * raw[i] + raw[(i + 1) % VERTS]) / 4);

  const frames: string[] = [];
  for (let f = 0; f <= FRAMES; f++) {
    const lin = f / FRAMES;
    const t = ease(lin);
    const tendrilGrow = Math.sin(Math.min(1, lin * 1.2) * Math.PI); // tendrils lead, then merge
    const ramp = Math.max(0, (lin - 0.45) / 0.55);
    const sweep = Math.max(0, (lin - 0.88) / 0.12);
    const cleanup = ramp * ramp * far * 0.4 + sweep * sweep * far * 0.6; // full cover at t=1
    const pts: string[] = [];
    for (let i = 0; i < VERTS; i++) {
      const th = (i / VERTS) * Math.PI * 2;
      const dirTh = th + seedRot;
      let blob = 1 + Math.sin(dirTh * 2 + lobe1.p) * lobe1.a + Math.sin(dirTh * 3 + lobe2.p) * lobe2.a;
      for (const hm of harmonics) blob += hm.a * Math.sin(hm.k * th + hm.p + lin * hm.speed);
      blob += 0.014 * Math.sin(11 * th - lin * 4) + 0.008 * Math.sin(19 * th + lin * 5);
      let filament = 0;
      for (const td of tendrils) {
        let d = Math.abs(th - (td.angle + td.curl * t));
        d = Math.min(d, Math.PI * 2 - d);
        if (d >= td.width) continue;
        const s = 1 - d / td.width;
        const g0 = Math.max(0, Math.min(1, (lin - td.lag) / 0.5));
        const grow = g0 * g0 * (3 - 2 * g0);
        filament = Math.max(filament, td.length * grow * s * s * (3 - 2 * s) * (0.92 + 0.08 * Math.sin(th * 9 + td.jag + lin * 2)));
      }
      const rad = far * GROWTH * t * (blob + fibres[i] + filament * tendrilGrow * 0.55) + cleanup;
      pts.push(`${(c.x + Math.cos(th) * rad).toFixed(1)}px ${(c.y + Math.sin(th) * rad).toFixed(1)}px`);
    }
    frames.push(`polygon(${pts.join(",")})`);
  }
  return frames;
}

function crossFade(to: Theme) {
  root.classList.add("theme-fade");
  applyTheme(to);
  setTimeout(() => root.classList.remove("theme-fade"), 520);
}

/** Where viewport point `c` sits inside the transition snapshot (mobile URL bars shift it). */
function snapshotPoint(c: Point): Point {
  try {
    const t = getComputedStyle(root, "::view-transition-group(ink-probe)").transform;
    const m = t && t !== "none" ? new DOMMatrixReadOnly(t) : null;
    if (m && Number.isFinite(m.m41) && Number.isFinite(m.m42)) return { x: m.m41, y: m.m42 };
  } catch {
    /* pseudo-element styles not readable: assume snapshot == viewport */
  }
  return c;
}

function snapshotBox(at: Point, c: Point) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;height:100lvh;width:1px;visibility:hidden;pointer-events:none";
  document.body.append(probe);
  const lvh = probe.getBoundingClientRect().height || innerHeight;
  probe.remove();
  return { w: innerWidth + Math.max(0, at.x - c.x), h: Math.max(innerHeight, lvh) + Math.max(0, at.y - c.y) };
}

let running: VT | null = null;

function toggleCenter(): Point {
  const r = document.querySelector("[data-theme-toggle]")?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth - 40, y: 32 };
}

/** Flip the theme. `point` is the click; omit it (keyboard) to spread from the toggle. */
export function switchTheme(point?: Point): void {
  const to: Theme = getTheme() === "dark" ? "light" : "dark";
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (!doc.startViewTransition || reduced()) return crossFade(to);

  running?.skipTransition();
  const c = point ?? toggleCenter();
  root.style.setProperty("--ink-x", `${c.x}px`);
  root.style.setProperty("--ink-y", `${c.y}px`);
  root.style.setProperty("--ink-duration", `${DURATION}ms`);
  root.classList.add("ink-vt");

  // A 1px named probe at the tap point tells us where that point sits in the snapshot.
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = `position:fixed;left:${c.x}px;top:${c.y}px;width:1px;height:1px;pointer-events:none;view-transition-name:ink-probe`;
  document.body.append(probe);

  const vt = doc.startViewTransition(() => applyTheme(to));
  running = vt;
  vt.ready
    .then(() => {
      const at = snapshotPoint(c);
      const box = snapshotBox(at, c);
      root.animate(
        { clipPath: inkFrames(at, box.w, box.h) },
        { duration: DURATION, easing: "linear", pseudoElement: "::view-transition-new(root)", fill: "both" },
      );
    })
    .catch(() => undefined);
  vt.finished.finally(() => {
    probe.remove();
    if (running === vt) running = null;
    root.classList.remove("ink-vt");
  });
}
