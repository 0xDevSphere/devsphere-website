// Build-time line portraits, after Javier Bórquez's Pintr (javier.xyz/pintr): one
// continuous pen line. Each step tries random end points and keeps the segment whose
// path is darkest on average, then lightens the image under it so later lines go
// where ink is still missing. Runs in Node (sharp) while the site builds.
import sharp from "sharp";

const W = 180;
const H = 240; // 3:4, the portrait box
const LINES = 2600;
const CANDIDATES = 40;
const REACH = 22; // max segment length: strokes stay local, like a pen hatching
const LIFT = 0.06; // below this average darkness the pen lifts and moves to fresh ink

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Same crop as CSS `object-fit: cover; object-position: 50% <posY>` in a 3:4 box. */
async function pixels(file: string, posY: number) {
  const img = sharp(file);
  const { width = W, height = H } = await img.metadata();
  const scale = Math.max(W / width, H / height);
  const sw = Math.round(width * scale);
  const sh = Math.round(height * scale);
  const { data } = await img
    .resize(sw, sh)
    .extract({ left: Math.round((sw - W) * 0.5), top: Math.round((sh - H) * posY), width: W, height: H })
    .greyscale()
    .clahe({ width: 24, height: 24, maxSlope: 4 }) // local contrast: eyes and mouths survive
    .normalise()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // Ink needed per pixel: the lightest fifth gets none, so faces and walls stay open.
  return Float32Array.from(data, (v) => Math.pow(Math.max(0, 1 - v / 255 - 0.18) / 0.82, 1.6));
}

const cache = new Map<string, string>();

/** Returns SVG path data in a 180 x 240 viewBox. */
export async function pintr(file: string, seed: number, posY = 0.22): Promise<string> {
  const key = `${file}:${seed}:${posY}`;
  if (cache.has(key)) return cache.get(key)!;
  const ink = await pixels(file, posY);
  const rand = rng(seed);
  const at = (x: number, y: number) => ink[(y | 0) * W + (x | 0)];
  const clampX = (v: number) => Math.min(W - 2, Math.max(1, v));
  const clampY = (v: number) => Math.min(H - 2, Math.max(1, v));

  const walk = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) fn(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    return n + 1;
  };
  const darkest = () => {
    let best = -1;
    let p = [W / 2, H / 2];
    for (let i = 0; i < 120; i++) {
      const cx = clampX(rand() * W);
      const cy = clampY(rand() * H);
      if (at(cx, cy) > best) [best, p] = [at(cx, cy), [cx, cy]];
    }
    return p;
  };
  const f = (v: number) => v.toFixed(1);

  let [x, y] = darkest();
  let d = `M${f(x)} ${f(y)}`;
  for (let l = 0; l < LINES; l++) {
    let bx = x;
    let by = y;
    let bs = -1;
    for (let c = 0; c < CANDIDATES; c++) {
      const a = rand() * Math.PI * 2;
      const r = 4 + rand() * REACH;
      const tx = clampX(x + Math.cos(a) * r);
      const ty = clampY(y + Math.sin(a) * r);
      let sum = 0;
      const n = walk(x, y, tx, ty, (px, py) => (sum += at(px, py)));
      if (sum / n > bs) [bs, bx, by] = [sum / n, tx, ty];
    }
    if (bs < LIFT) {
      [x, y] = darkest();
      if (at(x, y) < LIFT) break; // nothing left to draw
      d += `M${f(x)} ${f(y)}`;
      continue;
    }
    // Lighten under the stroke (and a little beside it).
    walk(x, y, bx, by, (px, py) => {
      const i = (py | 0) * W + (px | 0);
      ink[i] = Math.max(0, ink[i] - 0.4);
      ink[i + 1] = Math.max(0, ink[i + 1] - 0.15);
      ink[i + W] = Math.max(0, ink[i + W] - 0.15);
    });
    x = bx;
    y = by;
    d += `L${f(x)} ${f(y)}`;
  }
  cache.set(key, d);
  return d;
}

/** Every team member's portrait line, by id (from the same files and crop as the photos). */
export async function teamPlots(): Promise<Record<string, string>> {
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const { hash } = await import("./hash");
  const raw: { id: string; photo: string }[] = JSON.parse(readFileSync("src/content/data/team.json", "utf8"));
  return Object.fromEntries(
    await Promise.all(raw.map(async (m) => [m.id, await pintr(resolve("src/content/data", m.photo), parseInt(hash(m.id), 16))] as const)),
  );
}
