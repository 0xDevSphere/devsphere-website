export type View = { zoom: number; x: number; y: number; cut: number };

/** Turns a square of the photo into the site's 72 px portrait: soft shrink, sharper edges, 22 colours. Runs here, so the photo never leaves this device. */
export const pixels = (pic: ImageBitmap, view: View) => {
  const N = 72,
    canvas = (n: number) => Object.assign(document.createElement("canvas"), { width: n, height: n }),
    s = Math.min(pic.width, pic.height) / view.zoom,
    mid = canvas(288),
    g = mid.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(pic, (pic.width - s) * view.x, (pic.height - s) * view.y, s, s, 0, 0, 288, 288);
  const c = canvas(N),
    k = c.getContext("2d")!;
  k.imageSmoothingQuality = "high";
  k.drawImage(mid, 0, 0, N, N);
  const img = k.getImageData(0, 0, N, N),
    src = Float32Array.from(img.data),
    px: number[][] = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      px.push(
        [0, 1, 2].map((q) => {
          let sum = 0,
            n = 0;
          for (let j = -1; j < 2; j++)
            for (let i = -1; i < 2; i++) {
              const X = x + i,
                Y = y + j;
              if (X >= 0 && Y >= 0 && X < N && Y < N) {
                sum += src[(Y * N + X) * 4 + q];
                n++;
              }
            }
          const v = src[(y * N + x) * 4 + q];
          return Math.max(0, Math.min(255, v + 0.9 * (v - sum / n)));
        }),
      );
  const by = [...px].sort((a, b) => a[0] + a[1] * 2 + a[2] - b[0] - b[1] * 2 - b[2]),
    near = (p: number[]) => {
      let best = 0,
        d = 1e9;
      tones.forEach((t, i) => {
        const e = (t[0] - p[0]) ** 2 + 2 * (t[1] - p[1]) ** 2 + (t[2] - p[2]) ** 2;
        if (e < d) {
          d = e;
          best = i;
        }
      });
      return best;
    };
  let tones = Array.from({ length: 22 }, (_, i) => by[Math.floor(((i + 0.5) / 22) * by.length)]);
  for (let r = 0; r < 8; r++) {
    const sum = tones.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      const t = sum[near(p)];
      t[0] += p[0];
      t[1] += p[1];
      t[2] += p[2];
      t[3]++;
    }
    tones = sum.map((t, i) => (t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : tones[i]));
  }
  // clear what is behind the person: spread in from the edges over colours that change little
  const out = new Set<number>();
  if (view.cut) {
    const far = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((q) => src[a * 4 + q] - src[b * 4 + q])),
      todo: [number, number][] = [];
    for (let k = 0; k < N; k++) for (const e of [k, ...(k < N * 0.6 ? [k * N, k * N + N - 1] : [])]) todo.push([e, e]);
    while (todo.length) {
      const [i, seed] = todo.pop()!;
      if (out.has(i)) continue;
      out.add(i);
      const x = i % N;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N])
        if (j >= 0 && j < N * N && !out.has(j) && far(i, j) < view.cut * 60 && far(seed, j) < view.cut * 160)
          todo.push([j, seed]);
    }
    const me = Math.round(N * 0.72) * N + N / 2,
      keep = new Set<number>(),
      next = out.has(me) ? [] : [me];
    while (next.length) {
      const i = next.pop()!;
      if (keep.has(i)) continue;
      keep.add(i);
      const x = i % N;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N])
        if (j >= 0 && j < N * N && !out.has(j)) next.push(j);
    }
    if (keep.size) for (let i = 0; i < N * N; i++) if (!keep.has(i)) out.add(i);
  } // loose flakes go too
  px.forEach((p, i) => {
    const t = tones[near(p)];
    img.data.set([t[0], t[1], t[2], out.has(i) ? 0 : 255], i * 4);
  });
  k.putImageData(img, 0, 0);
  return c;
};
