import { Art, hash, ramp } from "./paint";
import { headroom, lantern, ravenPerched } from "./birds";
import { hanging, look } from "./world";

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
// The lantern's soul fire eats the wood outwards from the flame. Noise after Ksenia Kondrashova's burning paper (MIT).
const FS = `precision highp float; varying vec2 v; uniform vec2 uArt; uniform vec2 uFlame; uniform float uGo, uT; uniform sampler2D uTex;
float bayer(vec2 q){ q = mod(q, 4.); return mod(q.x * 5. + q.y * 7. + mod(q.x * q.y, 3.) * 3., 16.) / 16.; }
float rnd(vec2 n){ return fract(cos(dot(n, vec2(12.9898, 4.1414))) * 43758.5453); }
float noise(vec2 n){ vec2 b = floor(n), f = smoothstep(0., 1., fract(n)); return mix(mix(rnd(b), rnd(b + vec2(1, 0)), f.x), mix(rnd(b + vec2(0, 1)), rnd(b + 1.), f.x), f.y); }
float fbm(vec2 n){ float t = 0., a = .5; for (int i = 0; i < 4; i++) { t += noise(n) * a; n *= 2.; a *= .55; } return t; }
void main(){ vec2 s = floor(v * uArt); float b = bayer(s); vec4 c = texture2D(uTex, (s + .5) / uArt);
  float far = length(max(uFlame, uArt - uFlame)), d = length(s - uFlame), when = d / far * .72 + fbm(s / 34. + 3.) * .42, t = uGo * 1.3 - .02, left = when - t;
  if (uGo > 0. && left < 0.) { gl_FragColor = vec4(0.); return; }
  vec3 k = c.rgb; if (c.a > .7 && c.a < .82) k = mix(k, vec3(.72, 1., .97), smoothstep(.78, 1., fract(uT * .5 - d / 150.))); else if (c.a > .82 && c.a < .9) k = mix(vec3(.06, .09, .18), k, step(.5, fract(uT))); float lick = noise(vec2(s.x / 7., s.y / 7. + uT * 3.));
  float near = 1. - d / 92.; k += vec3(.1, .52, .54) * floor(max(near, 0.) * 5. + b) / 5. * (.42 + .06 * sin(uT * 9.)); // the lantern lights the boards
  if (uGo > 0.) { k *= smoothstep(.02, .2, left + b * .03) * .92 + .08;
    k += vec3(.1, .6, .62) * step(left, .16) * floor((1. - left / .16) * 4. + b) / 4. * .5;
    if (left < .012 + lick * .035) k = left < .008 + lick * .012 ? vec3(.95, 1., .98) : vec3(.25, .84, .85); }
  gl_FragColor = vec4(min(k, 1.), 1.); }`;

const WOOD = ["#2b2032", "#43303f", "#5d434b", "#765a58", "#927469"];

/** The door of the site: a workshop wall, an LED screen fed by circuit traces, the raven and its lantern. Returns the flame's place too. */
function paint(W: number, H: number) {
  const a = new Art(W, H), put = (b: Art, x: number, y: number) => { for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const k = (j * b.w + i) * 4, X = Math.round(x) + i, Y = Math.round(y) + j; if (b.d[k + 3] && X >= 0 && Y >= 0 && X < W && Y < H) a.d.set([b.d[k], b.d[k + 1], b.d[k + 2], 255], (Y * W + X) * 4); } };
  const grain = (r: string[], tall: number, wide: number, seed: number, light: number) => (x: number, y: number) => {
    const row = Math.floor(y / tall), off = Math.floor(hash(row + seed) * wide), col = Math.floor((x + off) / wide), u = (x + off) % wide, v = y % tall; if (v === tall - 1) return r[0]; if (v === 0) return r[4]; if (u === 0) return r[0];
    if ((u === 4 || u === wide - 5) && (v === 5 || v === tall - 7)) return "#1d1626"; // nails
    const kx = u - wide * (0.3 + 0.4 * hash(row * 7 + col + seed)), ky = v - tall / 2, knot = hash(row * 3 + col * 5 + seed) > 0.62 ? Math.hypot(kx / 2.2, ky) : 99, wave = Math.sin((u + row * 40) * 0.03 + v * 0.5) * 2;
    return ramp(r, light + (hash(row * 31 + col * 17 + seed) - 0.5) * 0.24 - (knot < 5 ? 0.3 - knot * 0.03 : 0) - (Math.floor(v * 0.9 + wave + (knot < 12 ? 12 - knot : 0) * 0.4) % 5 === 0 ? 0.16 : 0), x, y); };
  const back = grain(WOOD, 27, 190, 3, 0.52); a.rect(0, 0, W, H, (x, y) => { const c = back(x, y), e = Math.min(x, W - x, y, H - y); return e < 26 && (x * 3 + y * 5) % 7 > e / 4 ? WOOD[0] : c; });

  // an LED screen bolted to the wall, as wide as the name needs
  const size = [120, 100, 80, 60, 40].find((s) => s * 3.5 < W * 0.86 && s < H * 0.36) ?? 40, dot = size / 10, probe = new Art(size * 5, size * 1.6), tw = probe.text("DEVSPHERE", 0, 0, size, "#ffffff"), bw = Math.min(W - 16, tw + 44), bh = Math.round(size * 0.74 + 48), x0 = Math.round((W - bw) / 2), y0 = Math.round(H * (H > W ? 0.36 : 0.37));
  // circuit traces: they leave the screen, turn at 45 degrees and end in a pad. Alpha 200 marks them for the shader.
  const lit2 = (x: number, y: number, c: number[], alpha: number) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) a.d.set([...c, alpha], (y * W + x) * 4); }, run = (p: number[][]) => { for (let i = 1; i < p.length; i++) { const [q, r] = [p[i - 1], p[i]], n = Math.max(Math.abs(r[0] - q[0]), Math.abs(r[1] - q[1])); for (let k = 0; k <= n; k++) { const X = q[0] + ((r[0] - q[0]) * k) / n, Y = q[1] + ((r[1] - q[1]) * k) / n; for (const [i2, j2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lit2(X + i2, Y + j2, [54, 104, 124], 200); } } const [ex, ey] = p[p.length - 1]; for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) lit2(ex + i, ey + j, Math.max(Math.abs(i), Math.abs(j)) > 2 ? [54, 104, 124] : [29, 22, 38], Math.max(Math.abs(i), Math.abs(j)) > 2 ? 200 : 255); };
  for (let k = 0; k < Math.floor(bw / 26); k++) { const x = x0 + 18 + k * 26, up = k % 2 === 0, d = (hash(k + 4) > 0.5 ? 1 : -1) * (10 + hash(k) * 26), l = 16 + hash(k + 9) * (up ? y0 * 0.7 : (H - y0 - bh) * 0.62), y = up ? y0 : y0 + bh, s = up ? -1 : 1; run([[x, y], [x, y + s * l * 0.4], [x + d, y + s * (l * 0.4 + Math.abs(d))], [x + d, y + s * (l + Math.abs(d))]]); }
  for (let k = 0; k < 4; k++) { const y = y0 + 16 + k * (bh / 4), l = x0 * (0.3 + hash(k + 21) * 0.4); if (x0 > 40) { run([[x0, y], [x0 - l * 0.5, y], [x0 - l * 0.5 - 14, y - 14], [x0 - l - 14, y - 14]]); run([[x0 + bw, y], [x0 + bw + l * 0.4, y], [x0 + bw + l * 0.4 + 14, y + 14], [x0 + bw + l + 14, y + 14]]); } }
  a.rect(x0 + 4, y0 + 6, bw, bh, "#1d1626"); a.rect(x0, y0, bw, bh, (x, y) => (y < y0 + 2 ? "#7381a8" : y > y0 + bh - 4 ? "#2b3350" : "#47527a")); a.rect(x0 + 6, y0 + 6, bw - 12, bh - 12, (x, y) => ((x - x0) % 3 === 0 && (y - y0) % 3 === 0 ? "#1d2750" : "#10162f")); for (const [x, y] of [[2, 2], [bw - 5, 2], [2, bh - 5], [bw - 5, bh - 5]]) a.rect(x0 + x, y0 + y, 3, 3, "#1d1626");
  const ty = Math.round(y0 + 10 - size * 0.16), tx = Math.round(W / 2 - tw / 2); // each square of the letters is one LED
  for (let j = 0; j < probe.h; j++) for (let i = 0; i < tw; i++) if (probe.d[(j * probe.w + i) * 4 + 3]) { const edge = dot > 5 && (i % dot < 1 || j % dot < 1), v = j / size; a.px(tx + i, ty + j, edge ? "#2f6f86" : v < 0.45 ? "#f4fffd" : v < 0.72 ? "#bff3ee" : "#8fd6dd"); }
  const line = bw > 300 ? "> open source and web3 club, rv university" : "> open source club", lw0 = a.text(line, x0 + 16, y0 + bh - 36, 20, "#8fd6dd"); for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) lit2(x0 + 20 + lw0 + i, y0 + bh - 29 + j, [143, 214, 221], 220); // the cursor
  if (look.season === "winter") { for (let x = 0; x < W; x++) a.rect(x, 0, 1, 7 + Math.sin(x * 0.05) * 3 + hash(x >> 2) * 3, (_, y) => (y > 7 ? "#cfdaea" : "#f8fafd")); for (let x = x0 - 1; x < x0 + bw + 1; x++) a.rect(x, y0 - 4 - Math.sin((x - x0) * 0.09) * 1.5, 1, 7 + hash(x >> 2) * 3, (_, y) => (y > y0 + 1 ? "#cfdaea" : "#f8fafd")); }
  for (let k = 0, n = Math.floor(W / 26); k < n; k++) { const h = hanging(look.fest, k); if (!h) break; const u = (k + 0.5) / n, y = 14 + 4 * 15 * u * (1 - u); a.line((k * W) / n, 14 + 60 * (k / n) * (1 - k / n), ((k + 1) * W) / n, 14 + 60 * ((k + 1) / n) * (1 - (k + 1) / n), "#1d1626"); put(h, u * W - 8, y); }

  const hat = ["christmas", "halloween"].includes(look.fest) ? look.fest : undefined, s = Math.round(Math.min(92, (y0 - 8) * (hat ? 0.8 : 0.95), W * 0.36)), bird = ravenPerched(s, { hero: true, hat }), bx = Math.round(Math.min(x0 + bw * 0.64, W - s * 1.16)), up = hat ? headroom(s) : 0; put(bird, bx, y0 - s * 0.88 - up - 2);
  const lw = Math.round(s * 0.24) | 1, lx = Math.round(bx + s * 0.95 - lw / 2), ly = Math.round(y0 - 2 - s * 0.62); put(lantern(lw, 1), lx, ly);
  return { art: a, flame: [lx + lw / 2, ly + lw * 1.1], under: (y0 + bh) / H };
}

/** The wooden welcome screen. Scrolling (or the button) burns it away once per visit; it calls `gone` when nothing is left. */
export async function startWelcome(box: HTMLElement, gone: () => void): Promise<boolean> {
  const root = document.documentElement, canvas = box.querySelector("canvas")!, gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  await document.fonts.load('20px "Jersey 10"', "A");
  const p = gl.createProgram()!; for (const [t, c] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, c); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p), gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s))); return false; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, "p"); const at = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const u = (n: string) => gl.getUniformLocation(p, n), uGo = u("uGo"), uT = u("uT");
  const size = () => {
    const w = innerWidth, h = innerHeight, px = w < 600 || h < 560 ? (devicePixelRatio >= 2 ? 1.5 : 2) : h > 1300 && w > 1900 ? 4 : 3, W = Math.ceil(w / px), H = Math.ceil(h / px), { art, flame, under } = paint(W, H);
    canvas.width = W; canvas.height = H; canvas.style.width = `${W * px}px`; canvas.style.height = `${H * px}px`; box.style.setProperty("--under", `${under * 100}%`);
    gl.viewport(0, 0, W, H); gl.uniform2f(u("uArt"), W, H); gl.uniform2f(u("uFlame"), flame[0], flame[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, art.d);
  };
  size();

  const rest = [...document.querySelectorAll<HTMLElement>("header.top, main, footer")], still = rest.map((e) => e.inert); rest.forEach((e) => (e.inert = true));
  let want = 0, go = 0, last = performance.now(), auto = false, touch = 0; const stop = new AbortController(), on = { signal: stop.signal, passive: false } as const;
  const push = (v: number) => { want = Math.max(0, Math.min(1, want + v)); };
  addEventListener("wheel", (e) => { e.preventDefault(); push((e.deltaMode ? e.deltaY * 30 : e.deltaY) / 1500); }, on);
  addEventListener("touchstart", (e) => { touch = e.touches[0].clientY; }, on);
  addEventListener("touchmove", (e) => { e.preventDefault(); push((touch - e.touches[0].clientY) / (innerHeight * 0.75)); touch = e.touches[0].clientY; }, on);
  addEventListener("keydown", (e) => { const v = { ArrowDown: 0.12, PageDown: 0.4, End: 1, ArrowUp: -0.12, PageUp: -0.4 }[e.key] ?? (e.key === " " && !(e.target as Element).closest("button") ? 0.4 : 0); if (v) { e.preventDefault(); push(v); } }, on);
  addEventListener("resize", size, { signal: stop.signal });
  box.querySelector("button")!.addEventListener("click", () => { auto = true; });
  const tick = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t; if (auto) push(dt * 0.62); go += (want - go) * (1 - Math.exp(-dt * 5));
    box.style.setProperty("--go", go.toFixed(3)); root.dataset.burning = go > 0.01 ? "1" : "";
    gl.uniform1f(uGo, go < 0.004 ? 0 : go); gl.uniform1f(uT, t / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (go < 0.93) return void requestAnimationFrame(tick);
    stop.abort(); box.remove(); root.classList.remove("welcome"); delete root.dataset.burning; rest.forEach((e, i) => (e.inert = still[i])); gl.getExtension("WEBGL_lose_context")?.loseContext(); gone();
  };
  requestAnimationFrame(tick);
  return true;
}
