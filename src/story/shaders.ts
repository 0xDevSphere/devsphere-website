// The GPU side of the valley: sky, ground, sprites and lamplight.
export const VS = `#version 300 es
uniform vec4 uRect,uSrc; uniform vec2 uArt; out vec2 uv; out vec2 s;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); uv=uSrc.xy+q*uSrc.zw; s=uRect.xy+q*uRect.zw; gl_Position=vec4(s.x/uArt.x*2.-1.,1.-s.y/uArt.y*2.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; in vec2 s; out vec4 o; uniform vec2 uArt; uniform float uNight,uT,uG;
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int v=i.x^i.y; return (float(((v&1)<<3)|((i.y&1)<<2)|(v&2)|((i.y&2)>>1))+.5)/16.; }
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`;
export const SPRITE = `${HEAD}
uniform sampler2D sTex; uniform vec3 uLight,uHaze; uniform float uFog,uMist,uShift,uOn,uSway;
void main(){ vec4 c=texture(sTex,vec2(uv.x+uSway*step(uv.y,.5),uv.y)); if(c.a<.1) discard; vec2 p=floor(s); p.x+=uShift;
  bool lamp=c.a<.9; vec3 k=c.rgb*uLight; if(lamp) k=mix(mix(c.rgb,vec3(.36,.44,.6),.82)*uLight,c.rgb,uOn);
  float m=uFog+uMist*floor(smoothstep(.5,1.2,s.y/uG)*6.+bayer(p))/6.; o=vec4(mix(k,uHaze,clamp(lamp?m*.4:m,0.,1.)),1); }`;
export const SKY = `${HEAD}
uniform vec3 uTop,uMid,uLow,uSunC; uniform vec3 uSun; uniform float uStar,uPhase;
void main(){ vec2 p=floor(s); float y=p.y/uG, b=bayer(p);
  float k=floor(clamp(y,0.,1.)*18.+b)/18.; vec3 c=k<.55?mix(uTop,uMid,k/.55):mix(uMid,uLow,(k-.55)/.45);
  float d=length(p-uSun.xy)/uSun.z; c=mix(c,uSunC,.5*floor(clamp(1.9-d*.5,0.,1.)*4.*step(1.,d)+b*.99)/4.*(1.-uStar*.6)); if(d<1.){ if(uPhase<0.) c=uSunC; else { vec2 v=(p-uSun.xy)/uSun.z; float w=cos(uPhase*6.2832)*sqrt(max(0.,1.-v.y*v.y)); bool on=uPhase<.5?v.x>w:v.x<-w; float sea=h1(floor(v*2.2)+5.); c=on?uSunC*(sea>.72?.88:1.):mix(c,uSunC,.14); } }
  vec2 g=floor(p/9.); float r=h1(g); if(r>.86&&uStar>.02){ vec2 q=floor(vec2(h1(g+3.),h1(g+7.))*8.); if(p==g*9.+q) c=mix(c,vec3(1.,.97,.88),uStar*(.55+.45*step(.3,fract(uT*.35+r*40.)))*step(y,.75)); }
  o=vec4(c,1); }`;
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
  if(k>.42) c*=1.-mix(.17,.06,uSnow)*step(.5,fract(X/14.))*(1.-smoothstep(3.,5.5,z));
  c*=t>.87?mix(.84,.95,uSnow):t<.09?1.12:1.;
  c*=1.+mix(.09,.02,uSnow)*step(.75,sin(X*.021+z*2.4-uT*1.7+sin(X*.004)*2.)); // wind runs over the grass
  float h=hill(X,z), gx=(hill(X+9.,z)-hill(X-9.,z))/18., gz=(hill(X,z*1.05)-h)/(z*9.), l=1.-gx*uSlice.z*2.4+gz*.9+.16*(h/(z*HILL)-.4); // hills have a sunny and a shaded side
  c*=floor(clamp(l,.62,1.3)*11.+b)/11.;
  float zr=river(X), v=abs(z-zr);
  if(v<.44) c=v>.36?vec3(.86,.78,.66):mix(mix(uMid,uLow,.35),vec3(1.),step(.94,h1(vec2(floor(X/(5.*z)+floor(uT*1.5)*.37),floor(dy))))*.7)/max(uLight,vec3(.2))*.93;
  float road=uCam.w*.5+70.*sin(z*.62), q=abs(mod(X-road+uCam.w*.5,uCam.w)-uCam.w*.5);
  if(z>.9&&z<16.&&q<19.) c=q>15.5?mix(vec3(.62,.54,.52),vec3(.72,.74,.82),uSnow):mix(vec3(.9,.84,.74),vec3(.84,.85,.89),uSnow)*(t>.8?.94:1.);
  float lane=abs(z-.86-.02*sin(X*.02)); if(lane<.075) c=mix(vec3(.89,.82,.71),vec3(.83,.84,.88),uSnow)*(t>.82?.93:1.); else if(lane<.086) c*=.78;
  if(sin(X*.0052+uT*.05)+sin(z*1.4+X*.0021)>1.05+b*.12) c*=.87;
  c*=uLight*mix(1.,mix(.82,.96,uSnow),smoothstep(1.,.62,z));
  float f=1.-exp(-max(0.,z-1.)*.115); f=floor(f*14.+b)/14.; o=vec4(mix(c,uHaze,min(1.,f)),1); }`.replaceAll(
  "HILL",
  "32.",
);
export const GLOW = `${HEAD}
uniform vec3 uLamp[24]; uniform int uN; uniform vec3 uBeacon,uSoul,uWarm,uCold; uniform float uLit;
void main(){ vec2 p=floor(s); float b=bayer(p), g=0.;
  for(int i=0;i<uN;i++){ float d=length((p-uLamp[i].xy)*vec2(1.,1.15))/uLamp[i].z; g=max(g,1.-d); }
  g=floor(max(g,0.)*5.+b)/5.*mix(.13,.46,uNight); vec3 c=uWarm*g;
  { float d=1.-length(p-uSoul.xy)/34.; c+=uCold*floor(max(d,0.)*5.+b)/5.*uSoul.z*mix(.34,.72,uNight); }
  if(uLit>0.){ vec2 v=p-uBeacon.xy; float d=length(v), r=1.-d/64.; c+=mix(uCold,vec3(1.),.45)*floor(max(r,0.)*6.+b)/6.*.8*uLit;
    for(int i=0;i<2;i++){ float a=uT*.55+3.14159*float(i), sw=cos(a); vec2 q=vec2(v.x*sign(sw),v.y+abs(v.x)*.1); float wd=3.+q.x*.13; float f=step(0.,q.x)*step(abs(q.y),wd)*smoothstep(1.05,.1,q.x/(uArt.x*abs(sw)*1.1+1.)); c+=mix(uCold,vec3(1.),.5)*floor(f*4.+b)/4.*mix(.3,.46,uNight)*uLit; } }
  o=vec4(c,1); }`;
