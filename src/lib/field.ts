// Page backdrop, after Dogstudio's project list: each tone is a deep gradient with a soft
// light behind the scene, and changing tone cross-fades the whole backdrop slowly.
// Tones come from [data-tone] blocks (the one under the viewport's centre line) or from
// a "tone" event (programs hover).

type Grad = [bg: string, glow: string, glow2: string];
const TONES: Record<"dark" | "light", Record<string, Grad>> = {
  dark: {
    base: ["#0c0c0b", "#131312", "#0c0c0b"],
    blue: ["#090e1c", "#1b2f61", "#1c1640"],
    wine: ["#11070c", "#4b1532", "#1f0a1a"],
    indigo: ["#0c0a1b", "#33246e", "#0f193b"],
    slate: ["#091016", "#1f3649", "#13192d"],
  },
  light: {
    base: ["#e6e6e2", "#e6e6e2", "#e6e6e2"],
    blue: ["#e2e6ef", "#c3cfea", "#dad4ea"],
    wine: ["#eee2e6", "#e2bfcd", "#eadae3"],
    indigo: ["#e6e2f0", "#cbc0ea", "#d5dbec"],
    slate: ["#e1e6ea", "#c4d1de", "#d8dbe6"],
  },
};
export type Tone = keyof (typeof TONES)["dark"];

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `
precision mediump float;
varying vec2 v;
uniform vec2 u_res;
uniform float u_k;
uniform vec3 u_a[3];
uniform vec3 u_b[3];
vec3 grad(vec3 bg, vec3 glow, vec3 glow2, vec2 uv, float ar) {
  // Main light behind the scene (right of centre), a second faint one top left.
  float d1 = length((uv - vec2(.7, .48)) * vec2(ar, 1.));
  float d2 = length((uv - vec2(.06, .9)) * vec2(ar, 1.));
  vec3 c = mix(bg, glow, smoothstep(.95, 0., d1) * .85);
  return mix(c, glow2, smoothstep(.75, 0., d2) * .8);
}
void main() {
  vec2 uv = v * .5 + .5;
  float ar = u_res.x / u_res.y;
  vec3 a = grad(u_a[0], u_a[1], u_a[2], uv, ar);
  vec3 b = grad(u_b[0], u_b[1], u_b[2], uv, ar);
  vec3 c = mix(a, b, u_k);
  // Dither so the long gradients do not band.
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c + (n - .5) / 255., 1.);
}`;

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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
  const uRes = gl.getUniformLocation(prog, "u_res");
  const uK = gl.getUniformLocation(prog, "u_k");
  const uA = gl.getUniformLocation(prog, "u_a");
  const uB = gl.getUniformLocation(prog, "u_b");

  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const DURATION = 1200;
  // The fade blends whatever is on screen (a, possibly mid-fade) into the new tone (b).
  let a = new Float32Array(9);
  let b = new Float32Array(9);
  let k = 1;
  let to: Tone = "base";
  let start = 0;
  let raf = 0;

  const flat = (tone: Tone) => new Float32Array(TONES[root.dataset.theme === "light" ? "light" : "dark"][tone].flatMap(rgb));
  const render = () => {
    gl.uniform3fv(uA, a);
    gl.uniform3fv(uB, b);
    gl.uniform1f(uK, k);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (now: number) => {
    const lin = Math.min(1, (now - start) / DURATION);
    k = lin < 0.5 ? 4 * lin * lin * lin : 1 - Math.pow(-2 * lin + 2, 3) / 2; // ease in-out
    render();
    raf = lin < 1 ? requestAnimationFrame(frame) : 0;
  };

  const fadeTo = (tone: Tone) => {
    if (tone === to) return;
    to = tone;
    a = a.map((v, i) => v + (b[i] - v) * k); // freeze the current mix as the start
    b = flat(tone);
    if (reduced.matches) {
      k = 1;
      render();
      return;
    }
    k = 0;
    start = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1); // smooth gradients: 1x is plenty
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    render();
  };

  let override: Tone | null = null;
  const sectionTone = (): Tone => {
    const mid = innerHeight / 2;
    for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
      const r = el.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) return el.dataset.tone as Tone;
    }
    return "base";
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!override) fadeTo(sectionTone());
    });
  };
  const onTone = (e: Event) => {
    override = (e as CustomEvent<{ tone: Tone | null }>).detail.tone;
    fadeTo(override ?? sectionTone());
  };
  const onTheme = () => {
    a = b = flat(to);
    k = 1;
    render();
  };

  to = sectionTone();
  a = b = flat(to);
  resize();
  addEventListener("resize", resize);
  addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("tone", onTone);
  document.addEventListener("themechange", onTheme);
  document.addEventListener("astro:page-load", () => {
    override = null;
    onScroll();
  });
}
