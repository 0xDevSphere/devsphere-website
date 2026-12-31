// A tiny pixel painter: whole px only. A colour starting with "!" is a lamp: it lights up as night falls. SHADOW darkens what is under it.
export const SHADOW = "~000000";
export type Pt = [number, number];
type Shade = string | ((x: number, y: number) => string | undefined);
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (B4[(x & 3) + (y & 3) * 4] + 0.5) / 16;
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};
export const ramp = (r: string[], v: number, x = 0, y = 0) =>
  r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length + (bayer(x, y) - 0.5) * 0.45)))];
const cache = new Map<string, number[]>();
/** Halloween: every lamp burns red. Set before painting. */
export const mood = { cursed: false };
const blood = ([r, g, b]: number[]) => {
  const l = r * 0.3 + g * 0.6 + b * 0.1;
  return l > 225 ? [255, 214, 200] : l > 165 ? [236, 58, 62] : l > 110 ? [176, 30, 50] : [92, 15, 32];
};
const rgba = (c: string) => {
  const id = mood.cursed ? `x${c}` : c;
  let v = cache.get(id);
  if (!v) {
    const h = c.replace(/[!~]/, "#").replace("##", "#");
    v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (mood.cursed && c[0] === "!") v = blood(v);
    v.push(c[0] === "!" ? 180 : c === SHADOW ? 90 : 255);
    cache.set(id, v);
  }
  return v;
};

export class Art {
  w: number;
  h: number;
  d: Uint8Array;
  constructor(w: number, h: number) {
    this.w = Math.ceil(w);
    this.h = Math.ceil(h);
    this.d = new Uint8Array(this.w * this.h * 4);
  }
  px(x: number, y: number, c: string) {
    x |= 0;
    y |= 0;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d.set(rgba(c), (y * this.w + x) * 4);
  }
  rect(x: number, y: number, w: number, h: number, c: Shade) {
    for (let j = Math.round(y); j < Math.round(y + h); j++)
      for (let i = Math.round(x); i < Math.round(x + w); i++) {
        const k = typeof c === "string" ? c : c(i, j);
        if (k) this.px(i, j, k);
      }
  }
  /** Filled outline; `soft` rounds it through its points. */
  poly(p: Pt[], c: Shade, soft = false) {
    if (soft)
      p = p.flatMap((_, i) => {
        const n = p.length,
          [a, b, d, e] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
        return [0, 0.2, 0.4, 0.6, 0.8].map(
          (t) =>
            [0, 1].map(
              (k) =>
                0.5 *
                (2 * b[k] +
                  (d[k] - a[k]) * t +
                  (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t +
                  (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3),
            ) as Pt,
        );
      });
    const ys = p.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const hit: number[] = [];
      p.forEach((a, i) => {
        const b = p[(i + 1) % p.length];
        if (a[1] > y + 0.5 !== b[1] > y + 0.5) hit.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      });
      hit.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hit.length; i += 2)
        for (let x = Math.round(hit[i]); x < Math.round(hit[i + 1]); x++) {
          const k = typeof c === "string" ? c : c(x, y);
          if (k) this.px(x, y, k);
        }
    }
  }
  oval(cx: number, cy: number, rx: number, ry: number, c: Shade) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) {
          const k = typeof c === "string" ? c : c(x, y);
          if (k) this.px(x, y, k);
        }
  }
  /** Words in Jersey 10, crisp at 10 px and its multiples. The font must be loaded. Returns the width. */
  text(s: string, x: number, y: number, size: number, c: string, centre = false) {
    const g = new OffscreenCanvas(s.length * size + 4, size * 2).getContext("2d", { willReadFrequently: true })!;
    g.font = `${size}px "Jersey 10"`;
    g.textBaseline = "top";
    g.fillText(s, 0, 0);
    const w = Math.ceil(g.measureText(s).width),
      d = g.getImageData(0, 0, w, size * 2).data;
    if (centre) x -= w / 2;
    for (let j = 0; j < size * 2; j++)
      for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 127) this.px(Math.round(x) + i, y + j, c);
    return w;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string, t = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++)
      this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), t, t, c);
  }
}

/** A painting as a canvas, for pictures outside the scene. Lamps are lit there. */
export const toCanvas = (a: Art) => {
  const c = document.createElement("canvas"),
    d = new Uint8ClampedArray(a.d);
  for (let i = 3; i < d.length; i += 4) if (d[i] === 180) d[i] = 255;
  [c.width, c.height] = [a.w, a.h];
  c.getContext("2d")!.putImageData(new ImageData(d, a.w, a.h), 0, 0);
  return c;
};
