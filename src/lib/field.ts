// The page background is a sheet that burns from one tone to the next: when a section
// with another [data-tone] takes the viewport (from a random spot), or when something
// asks for a tone (programs hover, from the cursor). Same paper-burn idea as the intro.

const TONES = {
  dark: { base: "#0c0c0b", navy: "#0c1322", oxblood: "#1b0e11", violet: "#13101d", graphite: "#181817" },
  light: { base: "#e6e6e2", navy: "#dce1ea", oxblood: "#ebdfdd", violet: "#e3dfeb", graphite: "#d9d9d4" },
} as const;
export type Tone = keyof (typeof TONES)["dark"];

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `
precision mediump float;
varying vec2 v;
uniform vec2 u_res;
uniform vec2 u_origin;
uniform float u_t;
uniform float u_seed;
uniform vec3 u_from;
uniform vec3 u_to;
uniform vec3 u_edge;
float rand(vec2 n) { return fract(cos(dot(n, vec2(12.9898, 4.1414))) * 43758.5453); }
float noise(vec2 n) {
  const vec2 d = vec2(0., 1.);
  vec2 b = floor(n), f = smoothstep(vec2(0.), vec2(1.), fract(n));
  return mix(mix(rand(b), rand(b + d.yx), f.x), mix(rand(b + d.xy), rand(b + d.yy), f.x), f.y);
}
float fbm(vec2 n) {
  float t = 0., a = .5;
  for (int i = 0; i < 5; i++) { t += noise(n) * a; n += n; a *= .5; }
  return t;
}
void main() {
  vec2 px = (v * .5 + .5) * u_res;
  px.y = u_res.y - px.y;
  vec2 far = max(u_origin, u_res - u_origin);
  float d = length(px - u_origin) / length(far);
  vec2 uv = px / u_res.y;
  float edge = d + (fbm(uv * 3.2 + u_seed) - .5) * .5;
  float front = u_t * 1.5 - .2;
  float burned = smoothstep(front + .004, front - .004, edge);
  vec3 color = mix(u_from, u_to, burned);
  // Char band at the front, flecked with ash.
  float band = smoothstep(.045, 0., abs(front - edge)) * step(.001, u_t) * step(u_t, .999);
  float ash = smoothstep(.45, .8, fbm(uv * 26. + u_seed));
  color = mix(color, u_edge, band * (.55 + .45 * ash));
  gl_FragColor = vec4(color, 1.);
}`;

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

export function mountField(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) return canvas.remove();
  const sh = (src: string, type: number) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(VERT, gl.VERTEX_SHADER));
  gl.attachShader(prog, sh(FRAG, gl.FRAGMENT_SHADER));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return canvas.remove();
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const [uRes, uOrigin, uT, uSeed, uFrom, uTo, uEdge] = ["u_res", "u_origin", "u_t", "u_seed", "u_from", "u_to", "u_edge"].map(u);

  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = () => TONES[root.dataset.theme === "light" ? "light" : "dark"];
  let from: Tone = "base";
  let to: Tone = "base";
  let t = 1;
  let start = 0;
  let origin = [0, 0];
  let seed = 0;
  let raf = 0;
  let dpr = 1;
  const DURATION = 1500;

  const render = () => {
    const p = palette();
    gl.uniform3f(uFrom, ...rgb(p[from]));
    gl.uniform3f(uTo, ...rgb(p[to]));
    gl.uniform3f(uEdge, ...rgb(root.dataset.theme === "light" ? "#3a3a38" : "#8a8a86"));
    gl.uniform2f(uOrigin, origin[0] * dpr, origin[1] * dpr);
    gl.uniform1f(uSeed, seed);
    gl.uniform1f(uT, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (now: number) => {
    const lin = Math.min(1, (now - start) / DURATION);
    t = 1 - Math.pow(1 - lin, 2.2); // fast catch, slow creep to the corners
    render();
    raf = lin < 1 ? requestAnimationFrame(frame) : 0;
  };

  /** Burn to `tone`, starting at (x, y) in viewport px (random when omitted). */
  const burnTo = (tone: Tone, x?: number, y?: number) => {
    if (tone === to) return;
    from = t < 0.5 ? from : to; // mid-burn: keep whichever covers most of the screen
    to = tone;
    origin = [x ?? innerWidth * (0.15 + Math.random() * 0.7), y ?? innerHeight * (0.15 + Math.random() * 0.7)];
    seed = Math.random() * 100;
    if (reduced.matches) {
      t = 1;
      render();
      return;
    }
    t = 0;
    start = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.25); // a soft noise field: low resolution is invisible
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    render();
  };

  // Section tones: the block under the viewport's centre line wins.
  let override: Tone | null = null;
  const sectionTone = (): Tone => {
    const mid = innerHeight / 2;
    let tone: Tone = "base";
    for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
      const r = el.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) tone = el.dataset.tone as Tone;
    }
    return tone;
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!override) burnTo(sectionTone());
    });
  };
  const onTone = (e: Event) => {
    const d = (e as CustomEvent<{ tone: Tone | null; x?: number; y?: number }>).detail;
    override = d.tone;
    burnTo(d.tone ?? sectionTone(), d.x, d.y);
  };

  resize();
  // A fresh page starts on its own tone without a burn.
  from = to = sectionTone();
  render();
  canvas.classList.add("is-ready");
  addEventListener("resize", resize);
  addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("tone", onTone);
  document.addEventListener("themechange", render);
  document.addEventListener("astro:page-load", () => {
    override = null;
    onScroll();
  });
}
