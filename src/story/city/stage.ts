// The picture of the game: sprites sorted by where they stand, lamplight, mirrors in the water, and the damage printed in letters.
import type { Art } from "../paint";
import { facing, startLamplight } from "../lamplight";
import { measure, MARKS } from "../letters";
import { SKY, SPRITE, VS } from "../shaders";
import { NIGHT, rgb, type Hour } from "../light";

const CELL = 3,
  // what the broken world is written in; only letters that SHAPES knows
  WORDS = "MEMORY KERNEL ROOT SIGNAL CIPHER BLOCK HASH NODE CACHE STACK THREAD SUDO NULL DEVSPHERE ",
  HOLES = 10; // the most repaired places at once
// Which letter stands for each cell of a broken picture, worked out once per cell: r the letter, g how bright.
const CHOOSE = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D sScene,sFit; uniform vec2 uSize,uCell,uCam; uniform float uT,uStill; uniform ivec2 uCount;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 at(vec2 p){ ivec2 i=clamp(ivec2(p),ivec2(0),ivec2(uSize)-1); return texelFetch(sScene,ivec2(i.x,int(uSize.y)-1-i.y),0).rgb; }
float haze(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
void main(){ vec2 off=mod(uCam,uCell), cell=floor(gl_FragCoord.xy), wc=cell+floor(uCam/uCell); vec3 sum=vec3(0); float l[6], lo=9., hi=0.;
  for(int i=0;i<6;i++){ vec3 s=at((cell+(vec2(i%2,i/2)+.5)/vec2(2,3))*uCell-off); sum+=s/6.; l[i]=dot(s,vec3(.3,.6,.1)); lo=min(lo,l[i]); hi=max(hi,l[i]); }
  int n=0; if(hi-lo>.07){ for(int i=0;i<6;i++) n|=int((l[i]-lo)/(hi-lo)*3.+.5)<<(i*2); n=int(texelFetch(sFit,ivec2(n&63,n>>6),0).r*255.+.5); }
  else n=uCount.x+int(mod(wc.x+wc.y*37.,float(uCount.y)));
  float turn=h1(wc+floor(uT*(1.+3.*h1(wc+9.))*uStill)); if(turn>.96) n=int(turn*7919.)%uCount.x; // it never settles
  o=vec4(float(n)/255.,dot(sum,vec3(.3,.6,.1)),haze(wc*vec2(.085,.13)+vec2(uT*.05*uStill,0.))*.7+haze(wc*vec2(.3,.42)-uT*.04*uStill)*.3,1); }`;
const FINAL = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D sScene,sLet,sFace; uniform vec2 uSize,uOut,uCell,uCam; uniform vec3 uHeal[${HOLES}],uRot; uniform float uT,uStill,uBase,uWet,uFall,uDay; uniform ivec2 uCount;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec4 at(vec2 p){ ivec2 i=clamp(ivec2(p),ivec2(0),ivec2(uSize)-1); return texelFetch(sScene,ivec2(i.x,int(uSize.y)-1-i.y),0); }
float haze(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
bool wet(vec4 c){ return abs(c.a-.2)<.05; }
vec4 px(vec2 p){ p=floor(p); vec4 c=at(p);
  if(abs(c.a-.35)<.03){ float d=p.y-uBase; if(d<0.) return c; // rain on the street mirrors what stands above it
    vec2 g=p+uCam; float pool=haze(vec2(g.x*.028,g.y*.1))*.7+haze(vec2(g.x*.09,g.y*.3))*.3, k=pool>.52?.62:pool>.44?.4:.2;
    vec3 m=at(vec2(p.x+floor(sin(g.y*1.3+uT*1.7)*(pool>.52?.6:1.6)+.5),uBase-2.-d*2.1)).rgb; float b=dot(m,vec3(.3,.6,.1));
    return vec4(c.rgb*(1.-k*.45)+m*vec3(.8,.84,1.)*k*smoothstep(.02,.4,b)*uWet,1.); }
  if(!wet(c)) return c;
  float d=0.; for(int i=0;i<26;i++){ d+=3.; if(p.y-d<0.||!wet(at(p-vec2(0,d)))) break; } // how far the shore is
  vec2 g=p+uCam; float row=floor(g.y*.5), w=sin(row*1.7+uT*2.1)+sin(row*.63-uT*1.3+floor(g.x/22.)*.9); vec4 m=at(vec2(p.x+floor(w*(.3+d*.02)+.5),p.y-d*2.4-2.));
  if(wet(m)||d>75.) m.rgb=mix(vec3(.11,.14,.3),vec3(.6,.75,.82),uDay);
  float glint=step(.955,h1(vec2(floor(g.x/7.+row*3.),row+floor(uT*1.6))))*step(5.,d);
  return vec4(mix(mix(vec3(.05,.07,.165),vec3(.36,.54,.65),uDay),m.rgb*mix(vec3(.62,.68,.86),vec3(.84,.9,.95),uDay),.72-d*.006)+glint*vec3(.13,.16,.26),1.); }
float whole(vec2 k){ vec2 c=(k+.5)*uCell-mod(uCam,uCell); float r=h1(k+floor(uCam/uCell)), m=-99.; for(int i=0;i<${HOLES};i++) m=max(m,uHeal[i].z-length((c-uHeal[i].xy)*vec2(1.,1.12))); m=min(m,length((c-uRot.xy)*vec2(1.,1.12))-uRot.z); return m/uCell.x-r*r*7.; }
void main(){ vec2 p=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uOut*uSize, off=mod(uCam,uCell), k=floor((p+off)/uCell); float ok=whole(k); vec4 c=at(p); bool fine=ok>1.2||abs(c.a-.5)<.05; if(fine) c=px(p);
  // rain or snow, and darker corners
  vec2 e=p/uSize-.5; float dim=1.-.42*(1.-.7*uDay)*smoothstep(.16,.5,dot(e,e)), fall=0.;
  if(uFall>0.) for(int i=0;i<2;i++){ float z=float(i), snow=step(1.5,uFall), sl=mix(.16,sin(uT*.4+z)*.12,snow), cw=mix(2.,3.+z*2.,snow); vec2 g=p+uCam*(.6+z*.5); float col=floor((g.x+g.y*sl)/cw), h=h1(vec2(col,z*7.)), sp=mix(330.+z*90.,26.+z*16.+h*14.,snow), len=mix(150.,130.,snow), y=mod(g.y-uT*sp+h*997.,len); fall+=step(mix(.72,.8,snow),h)*step(y,mix(7.+z*5.,1.+z*1.5,snow))*step(mod(g.x+g.y*sl,cw),mix(1.,1.+z*1.5,snow))*mix(.07,.42,snow); }
  if(fine){ o=vec4(c.rgb*dim+fall*vec3(.75,.85,1.),1); return; }
  // broken: the picture has lost its colour and its light, and drifts apart into its own source in patches
  vec2 w=k+floor(uCam/uCell); float beat=floor(uT*7.*uStill), slip=step(.972,h1(vec2(w.y,beat))); vec2 q=p; q.x+=slip*floor((h1(vec2(w.y,beat+3.))-.5)*11.)*uCell.x;
  vec3 b=at(q).rgb; // no mirrors where it is broken
  float v=dot(b,vec3(.3,.6,.1)); vec3 grey=mix(vec3(v),b,.22)*vec3(.78,.62,.86)*.62+vec3(.025,.012,.035);
  float rot=texelFetch(sLet,ivec2(k),0).b;
  grey*=dim; o=vec4(grey+fall*.5,1);
  if(rot<.54&&ok<-1.6) return;
  vec2 cell=floor((q+off)/uCell), wc=cell+floor(uCam/uCell); vec4 e2=texelFetch(sLet,clamp(ivec2(cell),ivec2(0),textureSize(sLet,0)-1),0); int n=int(e2.r*255.+.5); float t=e2.g;
  vec2 f=fract((q+off)/uCell); float ink=texture(sFace,vec2((float(n)+f.x)/float(uCount.x+uCount.y),f.y)).a;
  vec3 dead=mix(vec3(.5,.36,.52),vec3(.95,.84,.92),smoothstep(.08,.5,t))*(.42+t); if(h1(wc+floor(uT*.9*uStill)*.7)>.97) dead=vec3(.86,.34,.46);
  o=vec4(mix(grey*.42,dead,ink),1);
  if(ok>-1.6) o.rgb=uRot.z>0.?mix(vec3(.3,.03,.12),vec3(1.,.62,.72),ink):mix(vec3(.05,.13,.17),vec3(.62,.96,.93),ink); // the seam: burning, or being mended
}`;

// Two worlds on the two sides of one ground: it turns half round under the picture.
const TURN = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D sA,sB; uniform vec2 uSize,uOut; uniform float uGo;
void main(){ vec2 p=(floor(gl_FragCoord.xy/uOut*uSize)+.5-vec2(uSize.x*.5,0.))*(1.+.3*sin(uGo*3.14159)); float a=-uGo*3.14159; vec2 q=vec2(cos(a)*p.x-sin(a)*p.y,sin(a)*p.x+cos(a)*p.y);
  bool top=q.y>=0.; if(!top) q=-q; float u=(q.x+uSize.x*.5)/uSize.x; u=1.-abs(1.-mod(u,2.)); vec2 t=vec2(clamp(u,.001,.999),min(q.y/uSize.y,.998));
  vec3 c=top?texture(sA,t).rgb:texture(sB,t).rgb; o=vec4(abs(q.y)<3.&&uGo>0.&&uGo<1.?vec3(.09,.07,.12):c,1); }`;

type Prog = { p: WebGLProgram; u(n: string): WebGLUniformLocation | null };
export type Tex = { t: WebGLTexture; w: number; h: number };
export type Look = { flip?: boolean; on?: number; fog?: number; bright?: number; rim?: number; k?: number };
export const WATER = 1 - 20 / 255 / 0.488, // this much haze marks a px as water, or as wet ground (see LIT in shaders.ts)
  WET = 1 - 110 / 255 / 0.488;

export function createStage(canvas: HTMLCanvasElement, still: boolean) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return null;
  const program = (fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(
        gl
          .getAttachedShaders(p)!
          .map((s) => gl.getShaderInfoLog(s))
          .join("\n"),
      );
    const seen: Record<string, WebGLUniformLocation | null> = {};
    return { p, u: (n) => (n in seen ? seen[n] : (seen[n] = gl.getUniformLocation(p, n))) };
  };
  const pSky = program(SKY),
    pSprite = program(SPRITE),
    pFinal = program(FINAL),
    pTurn = program(TURN),
    pChoose = program(CHOOSE);
  gl.bindVertexArray(gl.createVertexArray());
  const light = startLamplight(gl, program);
  const plain = (set: () => void, wrap: number = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    set();
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, wrap],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const upload = (a: Art, tile = false): Tex => ({
    t: plain(
      () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, a.w, a.h * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, facing(a, tile)),
      tile ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    ),
    w: a.w,
    h: a.h,
  });
  const kept = new Map<string, Tex>();
  const { face, fit, wide, h: high } = measure(CELL, WORDS),
    marks = [
      plain(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, fit)),
      plain(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, face)),
    ];
  const film = [0, 1].map(() => ({ t: gl.createTexture()!, f: gl.createFramebuffer()! })); // the two sides while it turns
  const grid = { t: gl.createTexture()!, f: gl.createFramebuffer()!, w: 1, h: 1 }; // the letters of the broken picture
  let P: Prog;
  const S = {
    day: null as Hour | null, // the hour in the valley; null is the city's night
    turn: 0, // 0 to 1 while the world turns over
    rot: [0, 0, -999], // a circle where the damage spreads
    keep: false, // keep this frame as the side that turns away
    W: 0,
    H: 0,
    px: 3,
    clock: 0,
    base: 0, // where the street meets the fronts, for its mirror; `wet` 0 to 1
    wet: 1,
    fall: 0, // 1 rain, 2 snow
    upload,
    /** Pictures that are drawn when first needed. */
    cached(key: string, make: () => Art): Tex {
      let t = kept.get(key);
      if (!t) kept.set(key, (t = upload(make())));
      return t;
    },
    soft: 0, // steps down for slow devices, see pace.ts
    size(): void {
      S.px = innerWidth < 600 || innerHeight < 560 ? 2 : innerHeight > 1000 && innerWidth > 1900 ? 4 : 3;
      if (S.soft > 1) S.px++;
      S.W = Math.ceil(innerWidth / S.px);
      S.H = Math.ceil(innerHeight / S.px);
      const fine = S.soft ? 1 : 2;
      canvas.width = S.W * fine;
      canvas.height = S.H * fine;
      canvas.style.width = `${S.W * S.px}px`;
      canvas.style.height = `${S.H * S.px}px`;
      light.size(S.W, S.H);
      gl.activeTexture(gl.TEXTURE0);
      grid.w = Math.ceil(S.W / CELL) + 1;
      grid.h = Math.ceil(S.H / (CELL * 1.5)) + 1;
      for (const { t, f, w, h } of [grid, ...film.map((o) => ({ ...o, w: canvas.width, h: canvas.height }))]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      }
    },
    /** Starts a frame with the night sky; `horizon` is where it ends. */
    begin(horizon: number, pan: number): void {
      gl.bindFramebuffer(gl.FRAMEBUFFER, light.target);
      gl.viewport(0, 0, S.W, S.H);
      gl.disable(gl.BLEND);
      if (horizon > 0) {
        use(pSky);
        gl.uniform4f(P.u("uRect"), 0, 0, S.W, Math.min(S.H, horizon + 2));
        gl.uniform4f(P.u("uSrc"), 0, 0, 1, 1);
        gl.uniform3fv(P.u("uTop"), S.day?.top ?? rgb("#141a3c"));
        gl.uniform3fv(P.u("uMid"), S.day?.mid ?? rgb("#2a3466"));
        gl.uniform3fv(P.u("uLow"), S.day?.low ?? rgb("#6a5f8e"));
        gl.uniform3fv(P.u("uSunC"), S.day?.sc ?? rgb("#efe8d0"));
        if (S.day) gl.uniform3f(P.u("uSun"), S.W * 0.24 - pan * 0.03, horizon - 172, 15);
        else gl.uniform3f(P.u("uSun"), S.W * 0.86 - pan * 0.03, horizon - 208, S.W < 300 ? 17 : 22);
        gl.uniform1f(P.u("uStar"), S.day ? 0 : 1);
        gl.uniform1f(P.u("uPhase"), S.day ? -1 : 0.5);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      use(pSprite);
      gl.uniform1i(P.u("sTex"), 0);
      gl.uniform2f(P.u("uKey"), 0.6, -0.8);
      for (const n of ["uSway", "uMist", "uShift"]) gl.uniform1f(P.u(n), 0);
      gl.uniform3fv(P.u("uHaze"), S.day?.haze ?? rgb("#5a5688"));
    },
    draw(t: Tex, x: number, y: number, { flip, on = 0, fog = 0, bright = 1, rim = -1, k = 1 }: Look = {}): void {
      x = Math.round(x);
      y = Math.round(y);
      if (x > S.W || y > S.H || x + t.w * k < 0 || y + t.h * k < 0) return;
      gl.uniform1f(P.u("uFog"), fog);
      gl.uniform1f(P.u("uOn"), on);
      gl.uniform1f(P.u("uRim"), rim);
      shine(bright);
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.uniform4f(P.u("uRect"), x, y, t.w * k, t.h * k);
      gl.uniform4f(P.u("uSrc"), flip ? 1 : 0, 0, flip ? -1 : 1, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** A picture repeated from side to side; `by` is how far it has moved. */
    tile(t: Tex, y: number, by: number, { on = 0, fog = 0, bright = 1 }: Look = {}, x = 0, w = 0): void {
      w ||= S.W;
      if (y > S.H || y + t.h < 0 || w <= 0) return;
      gl.uniform1f(P.u("uFog"), fog);
      gl.uniform1f(P.u("uOn"), on);
      gl.uniform1f(P.u("uRim"), -1);
      shine(bright);
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      gl.uniform4f(P.u("uRect"), Math.round(x), Math.round(y), Math.round(w), t.h);
      gl.uniform4f(P.u("uSrc"), Math.round(by) / t.w, 0, Math.round(w) / t.w, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Lights the picture and shows it. `heal`: circles that are whole. */
    end(
      warm: number[][],
      soul: number[],
      beacon: number[],
      lit: number,
      heal: number[][],
      cx: number,
      cy: number,
    ): void {
      light.light(
        {
          at: warm.filter(([x, y, r]) => x > -r && x < S.W + r && y > -r && y < S.H + r),
          night: S.day ? S.day.night[0] : 1,
          amb: S.day?.light ?? NIGHT.light,
          warm: [1, 0.74, 0.42],
          cold: [0.42, 0.92, 0.95],
          soul,
          beacon,
          lit,
          time: S.clock,
        },
        false,
      );
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, grid.f);
      gl.viewport(0, 0, grid.w, grid.h);
      use(pChoose);
      gl.uniform4f(P.u("uRect"), 0, 0, S.W, S.H);
      [light.done, marks[0]].forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(P.u(i ? "sFit" : "sScene"), i);
      });
      gl.uniform2f(P.u("uSize"), S.W, S.H);
      gl.uniform2f(P.u("uCell"), CELL, CELL * 1.5);
      gl.uniform2f(P.u("uCam"), cx, cy);
      gl.uniform1f(P.u("uStill"), still ? 0 : 1);
      gl.uniform2i(P.u("uCount"), MARKS.length, WORDS.length);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const turning = S.turn > 0 && S.turn < 1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, turning ? film[1].f : null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      use(pFinal);
      gl.uniform1f(P.u("uDay"), S.day ? 1 : 0);
      gl.uniform4f(P.u("uRect"), 0, 0, S.W, S.H);
      [light.done, grid.t, marks[1]].forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(P.u(["sScene", "sLet", "sFace"][i]), i);
      });
      gl.uniform2f(P.u("uSize"), S.W, S.H);
      gl.uniform2f(P.u("uOut"), canvas.width, canvas.height);
      gl.uniform2f(P.u("uCell"), CELL, CELL * 1.5);
      gl.uniform2f(P.u("uCam"), cx, cy);
      gl.uniform1f(P.u("uStill"), still ? 0 : 1);
      gl.uniform1f(P.u("uBase"), S.base);
      gl.uniform1f(P.u("uWet"), S.wet);
      gl.uniform1f(P.u("uFall"), still ? 0 : S.fall);
      gl.uniform2i(P.u("uCount"), MARKS.length, WORDS.length);
      gl.uniform3fv(P.u("uRot"), S.rot);
      gl.uniform3fv(P.u("uHeal"), Array.from({ length: HOLES }, (_, i) => heal[i] ?? [0, 0, -999]).flat());
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (S.keep) {
        S.keep = false;
        gl.bindFramebuffer(gl.FRAMEBUFFER, film[0].f);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (turning) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        use(pTurn);
        gl.uniform4f(P.u("uRect"), 0, 0, S.W, S.H);
        film.forEach(({ t }, i) => {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.uniform1i(P.u(i ? "sB" : "sA"), i);
        });
        gl.uniform2f(P.u("uSize"), S.W, S.H);
        gl.uniform2f(P.u("uOut"), canvas.width, canvas.height);
        gl.uniform1f(P.u("uGo"), S.turn * S.turn * (3 - 2 * S.turn));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      for (const i of [2, 1, 0]) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
    },
  };
  const shine = (b: number) => {
    const l = S.day?.light ?? [NIGHT.light[0] * 1.14, NIGHT.light[1] * 1.07, NIGHT.light[2]];
    gl.uniform3f(P.u("uLight"), l[0] * b, l[1] * b, l[2] * b);
  };
  const use = (p: Prog): void => {
    P = p;
    gl.useProgram(p.p);
    gl.uniform2f(p.u("uArt"), S.W, S.H);
    gl.uniform1f(p.u("uNight"), S.day ? S.day.night[0] : 1);
    gl.uniform1f(p.u("uT"), S.clock);
    gl.uniform1f(p.u("uG"), 290);
  };
  S.size();
  return S;
}
