// The light of the valley: the scene is drawn as colour and facing (`target`), then `light` adds the lamps and the glow.
import { BLUR, LAMP, LIT, SHINE } from "./shaders";
import type { Art } from "./paint";

/** A picture with its facing below it: the outline says how a shape turns, its edges face away from its middle. Blue marks a top edge. */
export function facing(a: Art, tile: boolean) {
  const { w, h, d } = a,
    out = new Uint8Array(w * h * 8);
  out.set(d);
  const solid = (x: number, y: number) => {
    if (y < 0 || y >= h) return 0;
    x = tile ? (x + w) % w : Math.max(0, Math.min(w - 1, x));
    return d[(y * w + x) * 4 + 3] > 127 ? 1 : 0;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 128) continue;
      let nx = 0,
        ny = 0;
      for (const k of [2, 5]) {
        nx += (solid(x - k, y) - solid(x + k, y)) * 0.42;
        ny += (solid(x, y - k) - solid(x, y + k)) * 0.42;
      }
      const l = Math.max(1, Math.hypot(nx, ny));
      out[w * h * 4 + i] = 128 + (nx / l) * 127;
      out[w * h * 4 + i + 1] = 128 + (ny / l) * 127;
      out[w * h * 4 + i + 2] = solid(x, y - 1) ? 0 : 255;
      out[w * h * 4 + i + 3] = 255;
    }
  return out;
}

type Prog = { p: WebGLProgram; u(n: string): WebGLUniformLocation | null };
export type Lamps = {
  at: number[][]; // x, y, radius, and how near (1 here, 0 in the haze), so a far lamp does not light a near wall
  night: number;
  amb: number[];
  warm: number[];
  cold: number[];
  soul: number[];
  beacon: number[];
  lit: number;
  time: number;
};

export function startLamplight(gl: WebGL2RenderingContext, program: (fs: string) => Prog) {
  const pShine = program(SHINE),
    pBlur = program(BLUR),
    pLamp = program(LAMP),
    pLit = program(LIT);
  const texture = (filter: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    },
    frame = (...into: WebGLTexture[]) => {
      const f = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      into.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      gl.drawBuffers(into.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      return f;
    };
  const colour = texture(gl.NEAREST),
    way = texture(gl.NEAREST),
    done = texture(gl.NEAREST),
    lamps = texture(gl.NEAREST),
    glowA = texture(gl.LINEAR),
    glowB = texture(gl.LINEAR);
  const target = frame(colour, way),
    fDone = frame(done),
    fLamps = frame(lamps),
    fA = frame(glowA),
    fB = frame(glowB);
  let W = 0,
    H = 0;
  const bind = (unit: number, t: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  const pass = (p: Prog, into: WebGLFramebuffer, w: number, h: number, scene: WebGLTexture) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.p);
    gl.uniform2f(p.u("uArt"), w, h);
    gl.uniform4f(p.u("uRect"), 0, 0, w, h);
    gl.uniform4f(p.u("uSrc"), 0, 0, 1, 1);
    gl.uniform1i(p.u("sScene"), 0);
    gl.uniform1i(p.u("sWay"), 3);
    gl.uniform1i(p.u("sGlow"), 4);
    bind(3, way);
    bind(0, scene);
  };
  const draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return {
    target,
    done,
    fDone,
    size(w: number, h: number) {
      if (w === W && h === H) return;
      W = w;
      H = h;
      for (const [t, k] of [
        [colour, 1],
        [way, 1],
        [done, 1],
        [lamps, 1],
        [glowA, 4],
        [glowB, 4],
      ] as const) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          Math.ceil(w / k),
          Math.ceil(h / k),
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
      }
    },
    /** Lights what is in `target`. `cut` when only part of the picture (the arcade's door) may change. */
    light(L: Lamps, cut: boolean) {
      const w = Math.ceil(W / 4),
        h = Math.ceil(H / 4);
      gl.disable(gl.BLEND);
      if (cut) gl.disable(gl.SCISSOR_TEST);
      pass(pShine, fA, w, h, colour);
      draw();
      for (const [into, from, x, y] of [
        [fB, glowA, 1, 0],
        [fA, glowB, 0, 1],
      ] as const) {
        pass(pBlur, into, w, h, from);
        gl.uniform2f(pBlur.u("uStep"), x, y);
        draw();
      }
      pass(pLamp, fLamps, W, H, colour);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const lamp = ([x, y, r, near]: number[], tint: number[], by: number) => {
        gl.uniform4f(pLamp.u("uRect"), x - r, y - r, r * 2, r * 2);
        gl.uniform4f(pLamp.u("uAt"), x, y, r, near);
        gl.uniform3f(pLamp.u("uTint"), tint[0] * by, tint[1] * by, tint[2] * by);
        draw();
      };
      const dark = (day: number, night: number) => day + (night - day) * L.night;
      for (const a of L.at) lamp(a, L.warm, dark(0.2, 0.95));
      if (L.soul[2]) lamp([L.soul[0], L.soul[1], 46, 1], L.cold, L.soul[2] * dark(0.35, 1.25));
      if (L.lit) lamp([L.beacon[0], L.beacon[1], 110, 1], L.cold, L.lit * 1.6);
      gl.disable(gl.BLEND);
      if (cut) gl.enable(gl.SCISSOR_TEST);
      bind(4, glowA);
      bind(5, lamps);
      pass(pLit, fDone, W, H, colour);
      gl.uniform1i(pLit.u("sLamps"), 5);
      gl.uniform1f(pLit.u("uNight"), L.night);
      gl.uniform1f(pLit.u("uT"), L.time);
      gl.uniform1f(pLit.u("uLit"), L.lit);
      gl.uniform3fv(pLit.u("uAmb"), L.amb);
      gl.uniform3fv(pLit.u("uCold"), L.cold);
      gl.uniform3fv(pLit.u("uBeacon"), L.beacon);
      draw();
      // back to painting the scene
      bind(5, null as unknown as WebGLTexture);
      bind(4, null as unknown as WebGLTexture);
      bind(3, null as unknown as WebGLTexture);
      bind(0, null as unknown as WebGLTexture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, W, H);
    },
  };
}
