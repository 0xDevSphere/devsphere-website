// The GPU side of the valley. Light is computed, never painted (the method of github.com/xikhar/pixelcore, our own code):
// sky, ground and sprites write their colour, and beside it which way each px faces and how much lamplight it takes;
// LIT adds the lamps from that; only things that shine glow (SHINE, BLUR); LETTERS copies the result to the screen.
export const VS = `#version 300 es
uniform vec4 uRect,uSrc; uniform vec2 uArt; out vec2 uv; out vec2 s;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); uv=uSrc.xy+q*uSrc.zw; s=uRect.xy+q*uRect.zw; gl_Position=vec4(s.x/uArt.x*2.-1.,1.-s.y/uArt.y*2.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; in vec2 s; layout(location=0) out vec4 o; layout(location=1) out vec4 way; uniform vec2 uArt; // way: facing x, y; then 0 to .49 takes lamplight, .5 and up shines; alpha 0 keeps what is there
#define WAY(n,b) vec4((n)*.5+.5,b,1)
 uniform float uNight,uT,uG;
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int v=i.x^i.y; return mix(.5,(float(((v&1)<<3)|((i.y&1)<<2)|(v&2)|((i.y&2)>>1))+.5)/16.,.4); }
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`;
export const SPRITE = `${HEAD}
uniform sampler2D sTex; uniform vec3 uLight,uHaze; uniform vec4 uSrc; uniform vec2 uKey; uniform float uFog,uMist,uShift,uOn,uSway,uRim;
void main(){ vec2 at=vec2(uv.x+uSway*step(uv.y,.5),uv.y*.5); vec4 c=texture(sTex,at); if(c.a<.1) discard; // the lower half of each texture holds the facing, see facing() in lamplight.ts
  if(c.a<.5){ o=vec4(uLight*vec3(.1,.08,.2),.5*(1.-uFog)); way=vec4(0); return; } // a shadow on the ground
  vec2 p=floor(s); p.x+=uShift; bool lamp=c.a<.9;
  vec4 f=texture(sTex,at+vec2(0,.5)); vec2 n=(f.xy-128./255.)*255./127.; n.x*=sign(uSrc.z);
  vec3 k=c.rgb*uLight*(1.+.34*dot(n,uKey)); if(lamp) k=mix(mix(c.rgb,vec3(.36,.44,.6),.82)*uLight,c.rgb,uOn);
  float m=uFog+uMist*floor(smoothstep(.5,1.2,s.y/uG)*6.+bayer(p))/6.; m=clamp(lamp?m*.4:m,0.,1.); o=vec4(mix(k,uHaze,m),1);
  way=WAY(n,lamp&&uOn>.5?.5+.48*uOn*(1.-m):.488*(1.-m));
  if(uRim>0.&&!lamp){ if(f.b>.5) o.rgb=mix(o.rgb,vec3(.78,.88,1.),uRim); }
  if(uRim>=0.) way.b=lamp?1.:127./255.; }`; // uRim: the raven. Light along its top edge, and a mark that keeps it in pixels among the letters
export const SKY = `${HEAD}
uniform vec3 uTop,uMid,uLow,uSunC; uniform vec3 uSun; uniform float uStar,uPhase;
void main(){ vec2 p=floor(s); float y=p.y/uG, b=mix(.5,bayer(p),.4);
  float k=floor(clamp(y,0.,1.)*18.+b)/18.; vec3 c=k<.55?mix(uTop,uMid,k/.55):mix(uMid,uLow,(k-.55)/.45);
  float d=length(p-uSun.xy)/uSun.z; c=mix(c,uSunC,.5*floor(clamp(mix(1.9-d*.5,2.-d*.8,uStar),0.,1.)*4.*step(1.,d)+b*.99)/4.*(1.-uStar*.72)); if(d<1.){ if(uPhase<0.) c=uSunC; else { vec2 v=(p-uSun.xy)/uSun.z; float w=cos(uPhase*6.2832)*sqrt(max(0.,1.-v.y*v.y)); bool on=uPhase<.5?v.x>w:v.x<-w; float sea=h1(floor(v*2.2)+5.); c=on?uSunC*(sea>.72?.88:1.):mix(c,uSunC,.14); } }
  vec2 g=floor(p/9.); float r=h1(g); if(r>.86&&uStar>.02){ vec2 q=floor(vec2(h1(g+3.),h1(g+7.))*8.); if(p==g*9.+q) c=mix(c,vec3(1.,.97,.88),uStar*(.55+.45*step(.3,fract(uT*.35+r*40.)))*step(y,.75)); }
  o=vec4(c,1); way=WAY(vec2(0),d<1.&&uPhase>=0.&&dot(c,vec3(.33))>.6?.56:0.); }`;
// The valley floor in true perspective: each px finds its own place on the ground, so roads, furrows and the river run to the horizon.
export const GROUND = `${HEAD}
uniform vec3 uLight,uHaze,uMid,uLow; uniform vec4 uCam; uniform vec3 uSlice,uField[4]; uniform float uSnow; // centre x, horizon, base, step; near z, far z, the sun's side; field colours
float river(float X){ return 3.1+.9*sin(X*.0023)+.4*sin(X*.0061); }
float hill(float X,float z){ if(z<1.25) return 0.; float L=log2(z), n=.5+.28*sin(X*.0105/(1.+.1*z)+L*2.6)+.22*sin(X*.0046/(1.+.06*z)-L*4.1+1.3);
  return z*HILL*smoothstep(1.25,3.,z)*n*smoothstep(.4,1.5,abs(z-river(X))); }
void main(){ vec2 p=floor(s); float eye=uCam.z-uCam.y, b=bayer(p), z0=uSlice.x, z=z0, ok=0., g=pow(uSlice.y/max(uSlice.x,1.2),1./5.), X;
  #define OVER(q) (uCam.y+(eye-hill(uCam.x+(p.x-uArt.x*.5)*(q),q))/(q)<=p.y+.5)
  float flat_=eye/(p.y-uCam.y+.5);
  if(uSlice.x<.6&&flat_<1.25){ if(flat_<=0.) discard; z=flat_; } else { // near ground is flat: no search needed
  if(uSlice.x>.6&&OVER(uSlice.x)) discard; // a nearer strip covers it
  if(uSlice.x<.6) z=z0=1.2;
  for(int i=0;i<5;i++){ z=z0*g; if(OVER(z)){ ok=1.; break; } z0=z; }
  if(ok<.5) discard;
  for(int i=0;i<4;i++){ float m=(z0+z)*.5; if(OVER(m)) z=m; else z0=m; } }
  X=uCam.x+(p.x-uArt.x*.5)*z; float dy=eye/z;
  float band=floor(log2(z)*1.7+.5*sin(X*.0041)+.3*sin(X*.0113)+9.), cell=floor((X+band*137.)/250.), r=h1(vec2(cell,band)), k=h1(vec2(band,cell+7.));
  vec3 c=r<.4?uField[0]:r<.66?uField[1]:r<.88?uField[2]:uField[3];
  float lod=exp2(floor(log2(max(z,1.)))), t=h1(floor(vec2(X/(3.*lod),dy*.5)));
  if(k>.42) c*=1.-mix(.17,.0,uSnow)*step(.5,fract(X/14.))*(1.-smoothstep(3.,5.5,z));
  c*=t>.87?mix(.84,.96,uSnow):t<.09?mix(1.12,1.,uSnow):1.;
  c*=1.+mix(.09,.02,uSnow)*step(.75,sin(X*.021+z*2.4-uT*1.7+sin(X*.004)*2.)); // wind runs over the grass
  float h=hill(X,z), gx=(hill(X+9.,z)-hill(X-9.,z))/18., gz=(hill(X,z*1.05)-h)/(z*9.), l=1.-gx*uSlice.z*2.4+gz*.9+.16*(h/(z*HILL)-.4); // hills have a sunny and a shaded side
  c*=floor(clamp(l,.62,1.3)*11.+mix(.5,b,.5))/11.;
  float zr=river(X), v=abs(z-zr);
  if(v<.44) c=v>.36?vec3(.86,.78,.66):mix(mix(uMid,uLow,.35),vec3(1.),step(.94,h1(vec2(floor(X/(5.*z)+floor(uT*1.5)*.37),floor(dy))))*.7)/max(uLight,vec3(.2))*.93;
  float road=uCam.w*.5+70.*sin(z*.62), q=abs(mod(X-road+uCam.w*.5,uCam.w)-uCam.w*.5);
  if(z>.9&&z<16.&&q<19.) c=q>15.5?mix(vec3(.62,.54,.52),vec3(.72,.74,.82),uSnow):mix(vec3(.9,.84,.74),vec3(.84,.85,.89),uSnow)*(t>.8?.94:1.);
  float lane=abs(z-.86-.02*sin(X*.02)); if(lane<.075) c=mix(vec3(.89,.82,.71),vec3(.83,.84,.88),uSnow)*(t>.82?.93:1.); else if(lane<.086) c*=.78;
  if(sin(X*.0052+uT*.05)+sin(z*1.4+X*.0021)>1.05+b*.12) c*=.87;
  c*=uLight*mix(1.,.8,uSnow*uNight)*mix(1.,mix(.82,mix(.94,.72,uNight),uSnow),smoothstep(1.,.62,z));
  float f=1.-exp(-max(0.,z-1.)*.115); f=floor(f*14.+b)/14.; o=vec4(mix(c,uHaze,min(1.,f)),1); way=WAY(vec2(-gx*3.,-.8),.488*(1.-min(1.,f))); }`.replaceAll(
  "HILL",
  "32.",
);
const PASS = `#version 300 es
precision highp float; in vec2 uv; in vec2 s; out vec4 o; uniform vec2 uArt; uniform sampler2D sScene,sWay,sGlow;`;
/** What shines, at a quarter of the size. */
export const SHINE = `${PASS}
void main(){ ivec2 q=ivec2(gl_FragCoord.xy)*4, top=textureSize(sScene,0)-1; vec3 c=vec3(0);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){ ivec2 p=min(q+ivec2(x,y),top); c+=texelFetch(sScene,p,0).rgb*max(0.,texelFetch(sWay,p,0).b-.5)*2.; }
  o=vec4(c/16.,1); }`;
export const BLUR = `${PASS}
uniform vec2 uStep; void main(){ vec2 t=1./vec2(textureSize(sScene,0)), p=gl_FragCoord.xy*t; vec3 c=vec3(0); float w=0.;
  for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.09); c+=texture(sScene,p+uStep*t*float(i)).rgb*k; w+=k; } o=vec4(c/w,1); }`;
/** One lamp, drawn as a square of its own size: it lights what is beside it, stronger on the sides that face it. */
export const LAMP = `${PASS}
uniform vec4 uAt; uniform vec3 uTint;
void main(){ vec4 w=texelFetch(sWay,ivec2(gl_FragCoord.xy),0); if(w.b>=.5) discard; float take=min(1.,w.b/.488), a=1.-abs(take-uAt.w)*2.5; vec2 v=s-uAt.xy, n=w.rg*2.-1.;
  float f=1.-length(v*vec2(1.,1.25))/uAt.z; if(f<=0.||a<=0.||take<.02) discard;
  o=vec4(uTint*f*f*(.35+.95*max(0.,dot(n,-v/max(6.,length(v)))+.35))*a*take*.5,1); }`;
/** Puts the lamps, the glow and the beacon's beams on the scene. Then the picture is set to whole steps of light. */
export const LIT = `${PASS}
uniform sampler2D sLamps; uniform vec3 uAmb,uBeacon,uCold; uniform float uLit,uNight,uT;
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int v=i.x^i.y; return (float(((v&1)<<3)|((i.y&1)<<2)|(v&2)|((i.y&2)>>1))+.5)/16.; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec2 p=vec2(gl_FragCoord.x,uArt.y-gl_FragCoord.y); vec4 c=texelFetch(sScene,q,0), w=texelFetch(sWay,q,0);
  bool raven=abs(w.b-127./255.)<.001||w.b>.999;
  vec3 k=c.rgb+min(c.rgb/max(uAmb,vec3(.3)),vec3(1.))*texelFetch(sLamps,q,0).rgb*2.;
  k+=texture(sGlow,gl_FragCoord.xy/uArt).rgb*mix(.25,.8,uNight);
  if(uLit>0.){ vec2 v=p-uBeacon.xy;
    for(int i=0;i<2;i++){ float a=uT*.55+3.14159*float(i), sw=cos(a); vec2 e=vec2(v.x*sign(sw),v.y+abs(v.x)*.1); float f=step(0.,e.x)*step(abs(e.y),3.+e.x*.13)*smoothstep(1.05,.1,e.x/(uArt.x*abs(sw)*1.1+1.)); k+=mix(uCold,vec3(1.),.5)*floor(f*4.+.5)/4.*mix(.2,.3,uNight)*uLit; } }
  float l=dot(k,vec3(.3,.6,.1)), v=sqrt(max(l,1e-4)), to=(floor(v*26.+mix(.47,.53,bayer(p)))+.5)/26.; // whole steps, so shapes stay crisp clusters
  o=vec4(k*clamp(to*to/max(l,1e-4),.5,1.6),raven?.5:abs(w.b-20./255.)<.001?.2:abs(w.b-110./255.)<.001?.35:1.); }`; // .5 stays in pixels among letters, .2 is water, .35 wet ground

/** The last pass: copies the scene to the screen. Inside uRing (the raven's light) it prints the letters the scene is made of. */
export const LETTERS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D sScene,sFit,sFace; uniform vec2 uSize,uOut,uCell; uniform vec3 uRing; uniform float uNight; uniform ivec2 uCount; uniform vec4 uShade[4]; uniform float uEnd[4]; uniform vec3 uVeil[3]; uniform float uBar,uHor; uniform int uN; // uCount: marks, letters
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int v=i.x^i.y; return (float(((v&1)<<3)|((i.y&1)<<2)|(v&2)|((i.y&2)>>1))+.5)/16.; }
vec3 px(vec2 p){ ivec2 i=clamp(ivec2(p),ivec2(0),ivec2(uSize)-1); return texelFetch(sScene,ivec2(i.x,int(uSize.y)-1-i.y),0).rgb; }
vec3 scene(vec2 p){ vec4 c4=texelFetch(sScene,ivec2(int(p.x),int(uSize.y)-1-int(p.y)),0); vec3 c=c4.rgb;
  if(uRing.z<1.||c4.a<.75) return c; // the raven stays in pixels
  vec2 cell=floor(p/uCell); if((1.-length((cell+.5)*uCell-uRing.xy)/uRing.z)*5.<=bayer(cell)) return c;
  vec3 sum=vec3(0); float l[6], lo=9., hi=0.;
  for(int i=0;i<6;i++){ vec3 q=px((cell+(vec2(i%2,i/2)+.5)/vec2(2,3))*uCell); sum+=q/6.; l[i]=dot(q,vec3(.3,.6,.1)); lo=min(lo,l[i]); hi=max(hi,l[i]); }
  int n=0; if(hi-lo>.09){ for(int i=0;i<6;i++) n|=int((l[i]-lo)/(hi-lo)*3.+.5)<<(i*2); n=int(texelFetch(sFit,ivec2(n&63,n>>6),0).r*255.+.5); }
  else n=uCount.x+int(cell.x+cell.y*37.+8600.)%uCount.y; // an even patch spells out Git words
  float ink=texture(sFace,vec2((float(n)+fract(p.x/uCell.x))/float(uCount.x+uCount.y),fract(p.y/uCell.y))).a;
  return uNight>.5?mix(c*.5,min(sum*1.45+.1,1.),ink):mix(c,sum*vec3(.42,.46,.62),ink*.85); }
// Words stand in the scene without a box: behind them is nothing but clear sky, in the colours of the hour. uShade: where it begins, which way it grows (0: down), how soft, how strong; uEnd: where the valley comes back below
void main(){ vec2 p=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uOut*uSize; float v=smoothstep(46.,0.,p.y)*uBar;
  for(int i=0;i<uN;i++){ vec4 r=uShade[i]; float d=r.y==0.?p.y-r.x:(p.x-r.x)*r.y; v=max(v,smoothstep(-r.z,0.,d)*r.w*smoothstep(uEnd[i]+34.,uEnd[i],p.y)); }
  float k=floor(clamp(p.y/uHor,0.,1.)*18.+bayer(floor(p)))/18.; vec3 sky=k<.55?mix(uVeil[0],uVeil[1],k/.55):mix(uVeil[1],uVeil[2],(k-.55)/.45);
  o=vec4(mix(scene(p),sky,floor(v*20.+bayer(floor(p)))/20.),1); }`;
