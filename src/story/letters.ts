// Prints the scene as letters inside a circle of light. One world, two materials: painted in pixels, and in source code.
import { LETTERS } from "./shaders";

export const WORDS = "GIT COMMIT PUSH BRANCH MERGE PULL REVIEW CLONE FORK REBASE SHIP OPEN SOURCE DEVSPHERE ",
  MARKS = "/\\|_-=()<>[]'\",;:!^*+~LJTFPY7#%&MW";
// A 5 x 7 px alphabet: one digit for each row, its five bits are the px. At this size a real font runs together.
export const SHAPES: Record<string, string> = {
  A: "ehhvhhh",
  B: "uhhuhhu",
  C: "ehggghe",
  D: "uhhhhhu",
  E: "vgguggv",
  F: "vgguggg",
  G: "ehgnhhf",
  H: "hhhvhhh",
  I: "e44444e",
  J: "72222ic",
  K: "hikokih",
  L: "ggggggv",
  M: "hrllhhh",
  N: "hhpljhh",
  O: "ehhhhhe",
  P: "uhhuggg",
  R: "uhhukih",
  S: "fgge11u",
  T: "v444444",
  U: "hhhhhhe",
  V: "hhhhha4",
  W: "hhhllla",
  Y: "hhha444",
  " ": "0000000",
  "/": "01248g0",
  "\\": "0g84210",
  "|": "4444444",
  _: "000000v",
  "-": "000v000",
  "=": "00v0v00",
  "(": "2488842",
  ")": "8422248",
  "<": "248g842",
  ">": "8421248",
  "[": "e88888e",
  "]": "e22222e",
  "'": "4480000",
  '"': "aaa0000",
  ",": "0000c48",
  ";": "0cc0c48",
  ":": "0cc0cc0",
  "!": "4444004",
  "^": "4ah0000",
  "*": "04lel40",
  "+": "044v440",
  "~": "008l200",
  "7": "v124888",
  "#": "aavavaa",
  "%": "op248j3",
  "&": "cik8lid",
};

/** How many letters deep the edge of a clearing is; the same number is in the shader. */
const EDGE = 9;
/** A place cleared for words, in art px. `wave`: where the light came from, and how far it has reached. */
export type Clearing = { x: number; y: number; w: number; h: number; wave: number[] };

/** The characters in a row, and for each pattern of light in a 2 x 3 cell (four levels each) the mark whose ink is nearest. */
export function measure(cell: number) {
  const w = cell * 2,
    h = cell * 3,
    all = [...MARKS, ...WORDS],
    wide = all.length * w,
    face = new Uint8Array(wide * h * 4);
  all.forEach((m, i) =>
    [...SHAPES[m]].forEach((row, y) => {
      for (let x = 0; x < 5; x++)
        if (parseInt(row, 32) & (16 >> x))
          face[((y + ((h - 7) >> 1)) * wide + i * w + x + ((w - 5) >> 1)) * 4 + 3] = 255;
    }),
  );
  const ink = [...MARKS].map((_, i) => {
    const v = [0, 0, 0, 0, 0, 0];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        v[Math.floor((y * 3) / h) * 2 + Math.floor((x * 2) / w)] += face[(y * wide + i * w + x) * 4 + 3];
    const top = Math.max(...v, 1);
    return v.map((q) => q / top);
  });
  const fit = new Uint8Array(4096).map((_, n) => {
    let best = 0,
      least = Infinity;
    ink.forEach((v, i) => {
      const e = v.reduce((sum, q, j) => sum + (q - ((n >> (j * 2)) & 3) / 3) ** 2, 0);
      if (e < least) [least, best] = [e, i];
    });
    return best;
  });
  return { face, fit, wide, h };
}

/** `print` puts the finished scene on the canvas. */
export function startLetters(
  gl: WebGL2RenderingContext,
  program: (fs: string) => { p: WebGLProgram; u(n: string): WebGLUniformLocation | null },
) {
  const P = program(LETTERS),
    sets = [3, 4].map((cell) => [cell, measure(cell)] as const),
    texture = (unit: number, filter: number) => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
  const faces = new Map(
    sets.map(([cell, { face, fit, wide, h }]) => {
      const table = texture(1, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, fit);
      const marks = texture(2, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, face);
      return [cell, [table, marks]] as const;
    }),
  );
  gl.activeTexture(gl.TEXTURE0);
  return {
    /** `cell` is the width of a letter in art px, 3 or 4; `r` the radius of the lantern's circle, 0 for none; `open` the places cleared for words. */
    print(
      from: { done: WebGLTexture; fDone: WebGLFramebuffer },
      w: number,
      h: number,
      x: number,
      y: number,
      r: number,
      cell: number,
      night: number,
      open: Clearing[],
      paper: number[],
      rot: boolean,
    ) {
      const { width, height } = gl.canvas;
      // the picture as it is, made larger in whole px; letters only where the circle is
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fDone);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (r < 1 && !open.length) return;
      gl.viewport(0, 0, width, height);
      gl.useProgram(P.p);
      gl.uniform2f(P.u("uArt"), w, h);
      gl.uniform1i(P.u("sScene"), 0);
      gl.uniform1i(P.u("sFit"), 1);
      gl.uniform1i(P.u("sFace"), 2);
      gl.uniform2f(P.u("uSize"), w, h);
      gl.uniform2f(P.u("uOut"), width, height);
      gl.uniform2f(P.u("uCell"), cell, cell * 1.5);
      gl.uniform3f(P.u("uRing"), x, y, Math.max(r, 0.001));
      gl.uniform1f(P.u("uNight"), night); // light letters in the dark, dark ones by day
      gl.uniform2i(P.u("uCount"), MARKS.length, WORDS.length);
      faces.get(cell)!.forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
      });
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.done);
      gl.uniform3fv(P.u("uPaper"), paper);
      const list = open.slice(0, 4);
      gl.uniform1i(P.u("uN"), list.length);
      gl.uniform1f(P.u("uRot"), rot ? 1 : 0);
      if (list.length) {
        gl.uniform4fv(
          P.u("uClear"),
          list.flatMap((c) => [c.x, c.y, c.w, c.h]),
        );
        gl.uniform3fv(
          P.u("uWave"),
          list.flatMap((c) => c.wave),
        );
      }
      // one square for the lantern and one for each clearing; where they overlap they agree
      const edge = EDGE * cell + cell;
      for (const [a, b, c, d] of [
        [x - r - cell, y - r - cell * 2, r * 2 + cell * 2, r * 2 + cell * 4],
        ...list.map((c) => [c.x - edge, c.y - edge * 1.5, c.w + edge * 2, c.h + edge * 3]),
      ]) {
        gl.uniform4f(P.u("uRect"), a, b, c, d);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
  };
}
