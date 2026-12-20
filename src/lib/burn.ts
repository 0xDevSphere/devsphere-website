// Burn intro (DESIGN.md 6), ported from StartUp01's burn-intro.
// Burning-paper shader: Ksenia Kondrashova, CodePen (MIT), as adapted in
// StartUp01: monochrome ash edge, premultiplied alpha. Changes here: the
// sheet colour is a uniform (the inverse of the current theme), the GSAP scrub
// is replaced by the same exponential catch-up done by hand, and the burn is
// tied to scroll in both directions instead of finishing and collapsing.

const VERT = `
precision mediump float;
varying vec2 vUv;
attribute vec2 a_position;
void main() {
  vUv = a_position;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform vec2 u_resolution;
uniform float u_progress;
uniform float u_time;
uniform vec3 u_sheet;
uniform vec3 u_char;
uniform vec3 u_ink;
uniform sampler2D u_hud;

float rand(vec2 n) { return fract(cos(dot(n, vec2(12.9898, 4.1414))) * 43758.5453); }
float noise(vec2 n) {
  const vec2 d = vec2(0., 1.);
  vec2 b = floor(n), f = smoothstep(vec2(0.0), vec2(1.0), fract(n));
  return mix(mix(rand(b), rand(b + d.yx), f.x), mix(rand(b + d.xy), rand(b + d.yy), f.x), f.y);
}
float fbm(vec2 n) {
  float total = 0.0, amplitude = .4;
  for (int i = 0; i < 4; i++) { total += noise(n) * amplitude; n += n; amplitude *= 0.6; }
  return total;
}
void main() {
  vec2 uv = vUv;
  uv.x *= min(1., u_resolution.x / u_resolution.y);
  uv.y *= min(1., u_resolution.y / u_resolution.x);
  float t = u_progress;
  float main_noise = 1. - fbm(.75 * uv + 10. - vec2(.3, .9 * t));
  float paper_darkness = smoothstep(main_noise - .1, main_noise, t);
  // The HUD is printed on the sheet, so it chars and burns with it.
  float printed = texture2D(u_hud, vUv * .5 + .5).a;
  vec3 color = mix(mix(u_sheet, u_ink, printed), u_char, paper_darkness * .9);
  // Ash smoulder instead of fire (monochrome).
  vec3 ash = fbm(6. * uv - vec2(0., .005 * u_time)) * vec3(2.4);
  float show = smoothstep(.4, .9, fbm(10. * uv + 2. - vec2(0., .005 * u_time)));
  show += smoothstep(.7, .8, fbm(.5 * uv + 5. - vec2(0., .001 * u_time)));
  float border = .02 * show;
  float edge = smoothstep(main_noise - border, main_noise - .5 * border, t);
  edge *= (1. - smoothstep(main_noise - .5 * border, main_noise, t));
  color += ash * edge;
  float opacity = 1. - smoothstep(main_noise - .0005, main_noise, t);
  gl_FragColor = vec4(clamp(color, 0., 1.) * opacity, opacity);
}`;

import { createHud } from "./hud";

const T_START = 0.12;
const T_END = 1.06;

const rgb = (hex: string): [number, number, number] => {
  const v = parseInt(hex.trim().replace("#", ""), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

function compile(gl: WebGLRenderingContext, src: string, type: number) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

/**
 * Scroll-scrubbed burn. It is reversible: scrolling back up re-forms the sheet, and the
 * runway never collapses, so it behaves like ordinary scroll. Returns a cleanup function.
 */
export function runBurn(overlay: HTMLElement, spacer: HTMLElement, skipBtn: HTMLButtonElement | null): () => void {
  const root = document.documentElement;
  const off = () => (root.dataset.intro = "off");
  const canvas = overlay.querySelector("canvas")!;
  const labels = overlay.querySelector<HTMLElement>("[data-burn-labels]");
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: true });
  if (!gl) {
    off();
    return () => {};
  }
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, VERT, gl.VERTEX_SHADER));
    gl.attachShader(prog, compile(gl, FRAG, gl.FRAGMENT_SHADER));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  } catch {
    off();
    return () => {};
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(prog, "a_position");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, "u_resolution");
  const uProg = gl.getUniformLocation(prog, "u_progress");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uSheet = gl.getUniformLocation(prog, "u_sheet");
  const uChar = gl.getUniformLocation(prog, "u_char");
  const uInk = gl.getUniformLocation(prog, "u_ink");

  const hud = createHud();
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.uniform1i(gl.getUniformLocation(prog, "u_hud"), 0);

  // The sheet is the inverse of the page: paper over a dark site, ink over a light one.
  const colors = () => {
    const dark = root.dataset.theme !== "light";
    gl.uniform3f(uSheet, ...rgb(dark ? "#e6e6e2" : "#0c0c0b"));
    gl.uniform3f(uChar, ...rgb(dark ? "#0c0c0b" : "#4a4a48"));
    gl.uniform3f(uInk, ...rgb(dark ? "#0c0c0b" : "#e6e6e2"));
    kick();
  };

  // 1.25x is visually identical for a noise field and roughly halves GPU work on retina.
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.25);
    // The sheet fills the TV's glass, not the window.
    const w = overlay.clientWidth || innerWidth, h = overlay.clientHeight || innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    hud.size(w, h, dpr);
    kick();
  };

  // While the sheet covers the page, the page under it is out of the tab order.
  const inert = [...document.querySelectorAll<HTMLElement>("[data-intro-inert]")];
  let shown = -1; // smoothed progress
  let state = "";
  let raf = 0;
  let last = performance.now();
  let first = true;
  let alive = true;
  let hudAt = 0;
  let hudShown = -1;

  const runway = () => Math.max(1, spacer.offsetHeight - innerHeight);
  const target = () => Math.min(1, Math.max(0, scrollY / runway()));

  const setState = (s: "covered" | "burning" | "open") => {
    if (s === state) return;
    state = s;
    root.dataset.sheet = s;
    const open = s === "open";
    overlay.style.visibility = open ? "hidden" : "visible";
    inert.forEach((el) => (el.inert = s === "covered"));
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.25, (now - last) / 1000); // real elapsed time: slow devices still keep up
    last = now;
    const t = target();
    // Scrub catch-up (StartUp01 used GSAP scrub: 1.1): absorbs stepped wheel input.
    shown = shown < 0 ? t : shown + (t - shown) * (1 - Math.exp(-dt * 3.2));
    if (Math.abs(t - shown) < 0.0015) shown = t;
    root.style.setProperty("--burn", shown.toFixed(3));
    setState(shown >= 0.999 ? "open" : shown < 0.02 ? "covered" : "burning");
    if (state !== "open") {
      if (now - hudAt > 33 || hudShown !== shown) {
        // The HUD animates at up to 30 fps; the burn itself runs every frame.
        hud.draw(shown);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hud.canvas);
        hudAt = now;
        hudShown = shown;
      }
      gl.uniform1f(uTime, now);
      gl.uniform1f(uProg, T_START + (T_END - T_START) * shown);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (first) {
        overlay.style.background = "transparent"; // the CSS sheet covered the page until WebGL drew the same paper
        first = false;
      }
    }
    if (labels) labels.style.opacity = String(Math.max(0, 1 - shown * 10));
    // Animate while the sheet is up (the HUD is live) or still catching up.
    if (alive && (shown !== t || state !== "open")) raf = requestAnimationFrame(frame);
  };
  function kick() {
    if (alive && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  const onSkip = () => scrollTo({ top: runway(), behavior: "smooth" });
  colors();
  resize();
  addEventListener("resize", resize);
  addEventListener("scroll", kick, { passive: true });
  document.addEventListener("themechange", colors);
  skipBtn?.addEventListener("click", onSkip);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("scroll", kick);
    document.removeEventListener("themechange", colors);
    skipBtn?.removeEventListener("click", onSkip);
    inert.forEach((el) => (el.inert = false));
    root.style.removeProperty("--burn");
    delete root.dataset.sheet;
    gl.deleteBuffer(buf);
    gl.deleteTexture(tex);
    gl.deleteProgram(prog);
  };
}
