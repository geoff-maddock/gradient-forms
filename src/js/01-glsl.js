/* ============================================================================
   GLSL
   ========================================================================== */
const DRAWN_N = 48;   // points the Gradient brush gets for each stroke drawn on the canvas (09h1-drawn-paths.js)
const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uPhase, uTime, uSeed;
// 0, but the compiler can't tell. Windows compiles through Direct3D, which copies a function out at every call and unrolls short
// loops: a big function called from one place, in a loop that starts here, compiles once instead of many times over
#define LOOP0 min(0, int(uPhase*.5))
uniform int uPalMode, uNStops;
uniform float uPalSpace;   // 1: uStops hold OKLab and are blended perceptually
uniform vec3 uPa, uPb, uPc, uPd;
uniform vec3 uStops[8];
uniform float uStopSoft, uPositions[8];
uniform bool uCustomStops;
uniform float uPalCycles, uPalScale, uFres, uCoord, uIdMix, uLight, uAO, uSpec, uGlow, uGrain;
uniform float uZoom, uElev, uAzim, uOrbit, uCamDist, uFov;
uniform vec3 uTarget;
uniform float uInvert;
uniform int uBgMode; uniform vec3 uBg0, uBg1; uniform float uBgShift, uBgCycles;
uniform float uMRoll, uMSwirl, uMRipple, uMRippleF, uMKal, uMZoom, uMHue, uMBright, uMBulge, uMPixel, uMOrbit;
uniform vec2 uMPan;
uniform float uTransp, uMatte;
uniform vec2 uShift;    // moves the picture under the frame, in half frame heights (a focal point held across formats); backgrounds stay
uniform vec2 uJitter;   // sub-pixel sample offset (anti-aliasing passes); zero for a normal frame
uniform float uSingleTr, uOpaqueOut;   // single-pass transparency (3D scenes without their own background)
#define PI 3.14159265359
#define TAU 6.28318530718
float T;
float gMask = 0.;      // scenes may paint separators: mix toward pal(gMaskShift)
float gMaskShift = 0.;
float gMarchT = 0.;     // distance along the current ray (scenes may use it for fog)

// OKLab (Björn Ottosson) to display sRGB; the CPU converts the stops the other way (rgbToOklab)
vec3 oklabToSrgb(vec3 c){
  float l_ = c.x + .3963377774*c.y + .2158037573*c.z;
  float m_ = c.x - .1055613458*c.y - .0638541728*c.z;
  float s_ = c.x - .0894841775*c.y - 1.2914855480*c.z;
  float l = l_*l_*l_, m = m_*m_*m_, s = s_*s_*s_;
  vec3 lin = clamp(vec3(4.0767416621*l - 3.3077115913*m + .2309699292*s,
                        -1.2684380046*l + 2.6097574011*m - .3413193965*s,
                        -.0041960863*l - .7034186147*m + 1.7076147010*s), 0., 1.);
  return mix(12.92*lin, 1.055*pow(lin, vec3(1./2.4)) - .055, step(.0031308, lin));
}
vec3 pal(float t){
  t += uMHue;
  if(uPalMode==0) return clamp(uPa + uPb*cos(TAU*(uPc*t + uPd)), 0., 1.);
  float n = float(uNStops);
  float x = fract(t)*n; float i = floor(x); float f = x - i;
  if(uCustomStops){
    float u = fract(t), lo = 0., hi = 1.;
    for(int j=1; j<8; j++){
      if(j>=uNStops) break;
      if(u<uPositions[j]){ hi=uPositions[j]; break; }
      lo=uPositions[j]; i=float(j);
    }
    f=(u-lo)/max(.000001,hi-lo);
  }
  f = mix(f, smoothstep(0.,1.,f), uStopSoft);
  int i0 = int(i) % uNStops; int i1 = (i0+1) % uNStops;
  vec3 c = mix(uStops[i0], uStops[i1], f);
  return uPalSpace > .5 ? oklabToSrgb(c) : c;
}
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
// motion layer: screen-space camera / lens transforms (all zero = identity)
vec2 motionUV(vec2 uv){
  uv += uMPan;
  uv = rot(uMRoll)*uv;
  uv *= exp(-uMZoom);
  float r2 = dot(uv, uv);
  uv *= 1. + uMBulge*.3*r2;
  uv = rot(uMSwirl*exp(-r2*.8))*uv;
  if(uMRipple != 0.){ float r = length(uv); uv += uv/max(r, 1e-4)*uMRipple*sin(r*uMRippleF - T*2.); }
  float n = floor(uMKal + .5);
  if(n >= 2.){ float sec = TAU/n; float a = mod(atan(uv.y, uv.x) + sec*.5, sec) - sec*.5; uv = length(uv)*vec2(cos(abs(a)), sin(abs(a))); }
  if(uMPixel > .0005) uv = (floor(uv/uMPixel) + .5)*uMPixel;
  return uv;
}
mat3 axisRot(vec3 ax, float a){
  ax = normalize(ax); float s=sin(a), c=cos(a), oc=1.-c;
  return mat3(oc*ax.x*ax.x+c,      oc*ax.x*ax.y-ax.z*s, oc*ax.z*ax.x+ax.y*s,
              oc*ax.x*ax.y+ax.z*s, oc*ax.y*ax.y+c,      oc*ax.y*ax.z-ax.x*s,
              oc*ax.z*ax.x-ax.y*s, oc*ax.y*ax.z+ax.x*s, oc*ax.z*ax.z+c);
}
float hash11(float p){ p=fract(p*.1031+uSeed*.0137); p*=p+33.33; p*=p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031+uSeed*.0173); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
// brightness motion, invert and grain: the last steps before output, shared by both mains
vec3 finishColor(vec3 c, vec2 fc){
  c *= 1. + uMBright;
  if(uInvert > .5){
    bool inv = uInvert < 1.5 || (uInvert < 2.5 ? fc.x < uRes.x*.5 : fc.x >= uRes.x*.5);
    if(inv) c = 1. - clamp(c, 0., 1.);
  }
  return c + (hash12(gl_FragCoord.xy + fract(uTime*7.13)*311.) - .5)*uGrain;   // unjittered, so grain survives averaging
}
float hash13(vec3 p3){ p3=fract(p3*.1031+uSeed*.0191); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)+uSeed*.011); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise3(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y), f.z);
}
// seamless-in-time 1D noise: x along the pattern, loops once per uPhase cycle
float lnoise(float x, float evolve, float salt){
  return vnoise3(vec3(x, cos(T)*evolve + salt, sin(T)*evolve - salt*1.7));
}
float sdEllipsoid(vec3 p, vec3 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-6); }
float sdCapsuleY(vec3 p, float h, float r){ p.y -= clamp(p.y,-h,h); return length(p)-r; }
float sdBoxR(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,max(q.y,q.z)),0.) - r; }
float noise1(float x, float s){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(hash11(i + s*57.3), hash11(i + 1. + s*57.3), f); }
float sdTaper(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r1,r2,h); }
// smooth minimum. Written round min() so that a 1e9 "nothing here yet" costs the other distance no precision (mix() may compute b + (a - b)*h)
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.); return min(a, b) - h*h*.25/max(k, 1e-6); }
vec3 background(vec2 u){
  if(uTransp > .5) return vec3(uMatte);
  vec3 a=uBg0, b=uBg1;
  if(uBgMode==1){ a=pal(uPhase*uBgCycles+uBgShift); b=pal(uPhase*uBgCycles+uBgShift+.3); }
  return mix(b, a, smoothstep(0.,1.,u.y));
}
// A clear layer in one pass: a 2D scene that keeps its colour as a vec4, with the share of the background still
// showing in .a, and returns bgDone(colour) needs no second pass to find its transparency. Start from
// vec4(background(...), 1.), lay paint over it with bgOver, add light with .rgb += (MAIN2D, uSingleTr)
float gBgLeft = 0.;
vec4 bgOver(vec4 a, vec3 b, float k){ return vec4(mix(a.rgb, b, k), a.a*(1. - k)); }
vec4 bgOver(vec4 a, vec4 b, float k){ return mix(a, b, k); }
vec4 bgOver(vec3 a, vec4 b, float k){ return vec4(mix(a, b.rgb, k), b.a*k); }
vec3 bgDone(vec4 c){ gBgLeft = c.a; return c.rgb; }
`;

// Flower head: rings of ellipsoid petals by polar repetition (3 neighbours so overlaps stay correct)
const HEAD_LIB = `
float petalRing(vec3 q, float N, float R0, float L, float W, float Tk, float cup){
  float r = length(q.xz);
  float a = atan(q.z, q.x);
  float sec = TAU/N;
  float id0 = floor(a/sec + .5);
  float d = 1e9;
  for(int k=-1;k<=1;k++){
    float la = a - (id0+float(k))*sec;
    vec3 lp = vec3(r*cos(la), q.y, r*sin(la));
    lp.x -= R0;
    lp.xy = rot(cup)*lp.xy;
    lp.x -= L*.5;
    d = min(d, sdEllipsoid(lp, vec3(L*.5, Tk, W)));
  }
  return d;
}
// returns (dist, coord, id)
vec3 flowerHead(vec3 q, float N, float R0, float L, float W, float Tk, float cup,
                float inner, float innerScale, float sepals, float center){
  float rad = R0 + L + .25;
  float lq = length(q);
  if(lq > rad + .35) return vec3(lq - rad, 0., 0.);
  float rr = length(q.xz);
  vec3 res = vec3(petalRing(q, N, R0, L, W, Tk, cup), rr, 0.);
  if(inner > .5){
    float d = petalRing(q - vec3(0., Tk*.7, 0.), floor(N*.8), R0*.55, L*innerScale, W*.85, Tk*.9, cup + .6);
    if(d < res.x) res = vec3(d, rr, .33);
  }
  if(sepals > .5){
    float d = petalRing(q + vec3(0., Tk*.9, 0.), N, R0*.9, L*.6, W*.3, Tk*.28, -.45);
    if(d < res.x) res = vec3(d, rr + .25, .66);
  }
  if(center > 0.){
    float d = sdEllipsoid(q - vec3(0., Tk*.15, 0.), vec3(R0*center, R0*center*.45, R0*center));
    if(d < res.x) res = vec3(d, rr*.6, .5);
  }
  return res;
}
`;

const MAIN3D = `
#ifndef FAR
#define FAR 8.
#endif
#ifndef NEPS
#define NEPS .0008
#endif
/* Probes: extra looks at the distance field round the point a ray found, for soft shadows, occlusion or edges. A scene with
   CUSTOM_SHADE says how many it wants, where each one goes and what to keep of the answer; it can move k on to skip the rest of a
   kind. sceneShade then reads what it kept. That way map is called from one place only, in main's loop. Direct3D's compiler
   copies a function out at every call, and with a big map each copy more than doubles its time: minutes, on Windows.
   n is the normal; with SCENE_MISS, rays that find nothing get probes too (hit is false), then sceneMiss for the background. */
#ifndef PROBES
#ifdef CUSTOM_SHADE
#define PROBES 0
int probeCount(bool hit){ return 0; }
vec3 probeAt(int k, vec3 p, vec3 n, vec3 rd, bool hit){ return p; }
void probeTake(inout int k, float d, bool hit){}
#else
#define PROBES 2
float gAO = 0.;
int probeCount(bool hit){ return uAO > 0. ? 2 : 0; }
vec3 probeAt(int k, vec3 p, vec3 n, vec3 rd, bool hit){ return p + n*(k == 0 ? .05 : .14); }
void probeTake(inout int k, float d, bool hit){ gAO += .5*clamp(d/(k == 0 ? .05 : .14), 0., 1.); }
#endif
#endif
void main(){
  T = uPhase*TAU;
  vec2 fc = gl_FragCoord.xy + uJitter;
  vec2 uv = motionUV((2.*fc - uRes)/uRes.y + uShift);
  vec3 col;
  float az = uAzim + T*uOrbit + uMOrbit;
  float dist = uCamDist/uZoom;
  vec3 ro = uTarget + dist*vec3(sin(az)*cos(uElev), sin(uElev), cos(az)*cos(uElev));
  vec3 ww = normalize(uTarget-ro), uu = normalize(cross(ww, vec3(0,1,0))), vv = cross(uu, ww);
  vec3 rd = normalize(uv.x*uu + uv.y*vv + uFov*ww);
#ifdef SCENE_BG
  col = sceneBackground(uv, rd);
#else
  col = background(fc/uRes);
#endif
  float cover = 0.;   // 1 where the ray hit a surface (the background can't show through)
  float t = max(0., dist-6.), hit = -1., minD = 1e9, tmax = dist + FAR;
#ifdef SCENE_GLOW
  float glowAcc = 0.;
#endif
  // the march; then, round the point it found, four looks for the normal, the scene's probes and the point itself. That one
  // comes last, because sceneShade reads what map left in the scene's globals
  const vec2 e = vec2(1.,-1.)*NEPS;
  vec3 p = vec3(0.), n = vec3(0.), m = vec3(0.); int k = -1, last = 0;
  for(int i = 0; i < MAX_STEPS + PROBES + 5; i++){
    bool found = hit > 0.; vec3 q;
    if(k < 0){ q = ro + rd*t; gMarchT = t; }
    else if(k < 4) q = p + (k == 0 ? e.xyy : k == 1 ? e.yyx : k == 2 ? e.yxy : e.xxx);
    else if(k < last) q = probeAt(k - 4, p, n, rd, found);
    else if(found) q = p;
    else break;
    vec3 r = map(q); float d = r.x;
    if(k < 0){
      minD = min(minD, d);
#ifdef SCENE_GLOW
      glowAcc += exp(-gGlowD*sceneGlowFall()) * min(d*STEP, .08);
#endif
#ifdef SCENE_GLOW_CUSTOM
      sceneGlowStep(min(d*STEP, .08));
#endif
      if(d < .0004*t){ hit = t; p = q; k = 0; last = 4 + probeCount(true); continue; }
      t += d*STEP;
      if(t > tmax || i == MAX_STEPS - 1){
#ifdef SCENE_MISS
        k = 4; last = 4 + probeCount(false); continue;
#else
        break;
#endif
      }
    } else if(k < 4){
      n += (k == 0 ? e.xyy : k == 1 ? e.yyx : k == 2 ? e.yxy : e.xxx)*d;
      if(++k == 4) n = normalize(n);
    } else if(k < last){ int j = k - 4; probeTake(j, d, found); k = j + 5; }
    else { m = r; break; }
  }
#ifdef SCENE_MISS
  if(hit <= 0.){ col = sceneMiss(col); cover = gBgCover; }   // a background darkened by a cast shadow: how much of it the shadow hides
#endif
  if(hit > 0.){
    cover = 1.;
#ifdef CUSTOM_SHADE
    col = sceneShade(p, n, rd, m);
#else
    float fr = 1. - clamp(dot(n, -rd), 0., 1.);
    float k = (fr*uFres + m.y*uCoord + m.z*uIdMix)*uPalScale + uPhase*uPalCycles;
    col = pal(k);
    if(gMask > 0.) col = mix(col, pal(gMaskShift + uPhase*uPalCycles), gMask);
    vec3 L = normalize(vec3(.5,.8,.6));
    float dif = clamp(dot(n,L),0.,1.);
    col *= mix(1., .4+.6*dif, uLight);
    if(uAO > 0.) col *= mix(1., gAO, uAO);
    col += uSpec*pow(clamp(dot(reflect(rd,n),L),0.,1.), 24.);
#endif
  } else if(uGlow > 0.){
    col += pal(uPhase*uPalCycles + .15)*uGlow*exp(-minD*10.);
  }
#ifdef SCENE_GLOW
  col += sceneGlowColor()*glowAcc;
#endif
#ifdef SCENE_GLOW_CUSTOM
  col += gGlowSum;
#endif
  vec3 a = clamp(finishColor(col, fc), 0., 1.);
  if(uSingleTr > .5){
    // transparent background in one pass: col was drawn over black (uMatte = 0); the same pixel over
    // white differs only where no surface was hit. Alpha and premultiplied colour then follow exactly
    // as in the two-pass matte (MATTE_FS), without rendering the scene twice.
    vec3 b = clamp(finishColor(col + (1. - cover), fc), 0., 1.);
    float al = clamp(1. - dot(b - a, vec3(1./3.)), 0., 1.);
    fragColor = vec4(min(a, vec3(al)), uOpaqueOut > .5 ? 1. : al);
    return;
  }
  fragColor = vec4(a, 1.);
}
`;

const MAIN2D = `
void main(){
  T = uPhase*TAU;
  vec2 fc = gl_FragCoord.xy + uJitter;
  vec2 uv = motionUV((2.*fc - uRes)/uRes.y + uShift);
  vec3 col = image(uv/uZoom), a = clamp(finishColor(col, fc), 0., 1.);
  if(uSingleTr > .5){   // as in MAIN3D: the same pixel over white, from how much of the background still shows
    vec3 b = clamp(finishColor(col + gBgLeft, fc), 0., 1.);
    float al = clamp(1. - dot(b - a, vec3(1./3.)), 0., 1.);
    fragColor = vec4(min(a, vec3(al)), uOpaqueOut > .5 ? 1. : al);
    return;
  }
  fragColor = vec4(a, 1.);
}
`;


/* The glyph kit (#225): mirrored mechanical glyphs built from a kit of parts, for any 2D scene to include
   (glsl: GLYPH_LIB + `...`). Set gkPx (a pixel in scene units) and gkLw (half a line's width) first; lines
   are measured in pixels, so glyphs stay crisp at any size. Each part draws in a box (u from its centre,
   b its half size) and returns ink: 1 for lines and fills, about .45 for grey panels, 0 for nothing.
   glyph(u, b, seed) stacks two to five parts down its height and mirrors them left to right. */
const GLYPH_LIB = `
float gkPx = .002, gkLw = .001;
float gkStroke(float d, float w){ return 1. - smoothstep(w - gkPx, w + gkPx, abs(d)); }
float gkFill(float d){ return 1. - smoothstep(-gkPx, gkPx, d); }
float gkBox(vec2 u, vec2 b, float r){ vec2 q = abs(u) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float gkH(float s, float k){ return hash11(s*.1317 + k*7.31); }
// a rounded frame round a grey panel, sometimes with a mark in it
float gpFrame(vec2 u, vec2 b, float s){
  float r = min(b.x, b.y)*(.08 + .3*gkH(s, 1.));
  float ink = gkStroke(gkBox(u, b - gkLw, r), gkLw);
  vec2 ib = b*vec2(.5 + .3*gkH(s, 2.), .4 + .35*gkH(s, 3.));
  ink = max(ink, .45*gkFill(gkBox(u, ib, 0.)));
  if(gkH(s, 4.) > .35) ink = max(ink, gkFill(gkBox(u, ib*vec2(.3, .55), ib.y*.25)));
  return ink;
}
// two rails with rungs between them
float gpRails(vec2 u, vec2 b, float s){
  float x0 = b.x*(.45 + .45*gkH(s, 1.)), n = 3. + floor(gkH(s, 2.)*8.), cell = 2.*b.y/n;
  float rail = gkStroke(abs(u.x) - x0, gkLw*1.3);
  float rung = gkStroke(mod(u.y + b.y, cell) - cell*.5, gkLw)*step(abs(u.x), x0);
  return max(rail, rung)*step(abs(u.y), b.y);
}
// concentric rings, every other one dashed, round a hub
float gpRings(vec2 u, vec2 b, float s){
  float R = min(b.x, b.y) - gkLw*2., r = length(u), a = atan(u.y, u.x);
  float n = 2. + floor(gkH(s, 1.)*3.), dash = 8. + 4.*floor(gkH(s, 2.)*6.), ink = 0.;
  for(int k = 0; k < 4; k++){
    if(float(k) >= n) break;
    float rr = R*(1. - float(k)*.75/n), dsh = mod(float(k), 2.) > .5 ? step(.45, fract(a/TAU*dash)) : 1.;
    ink = max(ink, gkStroke(r - rr, gkLw*(k == 0 ? 1.6 : 1.))*dsh);
  }
  return max(ink, gkFill(r - R*.14));
}
// a grille of bars between two caps
float gpGrille(vec2 u, vec2 b, float s){
  float n = 3. + floor(gkH(s, 1.)*6.), cw = 2.*b.x/n, x = mod(u.x + b.x, cw) - cw*.5;
  float bar = gkFill(abs(x) - cw*(.12 + .22*gkH(s, 2.)))*step(abs(u.y), b.y*.84)*step(abs(u.x), b.x);
  float caps = gkFill(abs(abs(u.y) - b.y*.92) - b.y*.06)*step(abs(u.x), b.x);
  return max(bar, caps);
}
// beads or rings along the box's long side
float gpChain(vec2 u, vec2 b, float s){
  vec2 v = b.y >= b.x ? u : u.yx, bb = b.y >= b.x ? b : b.yx;
  float n = max(1., floor(bb.y/max(bb.x, 1e-4) + .5)), cell = 2.*bb.y/n, y = mod(v.y + bb.y, cell) - cell*.5;
  float rr = min(bb.x, cell*.5)*.8, d = length(vec2(v.x, y));
  float ink = gkH(s, 1.) < .5 ? gkFill(d - rr*.55) : gkStroke(d - rr*.7, gkLw*1.4);
  return ink*step(abs(v.y), bb.y);
}
// an X of struts in a box, sometimes crossed by a bar
float gpStruts(vec2 u, vec2 b, float s){
  vec2 q = abs(u)/b;
  float ink = gkStroke((q.x - q.y)*min(b.x, b.y)*.7, gkLw*1.3)*step(q.x, 1.)*step(q.y, 1.);
  ink = max(ink, gkStroke(gkBox(u, b - gkLw, 0.), gkLw));
  if(gkH(s, 1.) > .5) ink = max(ink, gkStroke(u.y, gkLw)*step(abs(u.x), b.x));
  return ink;
}
// a drum: a rounded outline with ribs across it and a grey core
float gpBarrel(vec2 u, vec2 b, float s){
  float d = gkBox(u, b - gkLw, min(b.x, b.y)*.6), n = 5. + floor(gkH(s, 1.)*7.), cell = 2.*b.y/n;
  float ink = max(gkStroke(d, gkLw*1.5), gkStroke(mod(u.y + b.y, cell) - cell*.5, gkLw)*step(d, 0.)*step(abs(u.x), b.x*.8));
  return max(ink, .45*gkFill(gkBox(u, b*vec2(.3, .18), b.y*.05)));
}
// stacked chevrons
float gpChevrons(vec2 u, vec2 b, float s){
  float n = 3. + floor(gkH(s, 1.)*5.), k = .3 + gkH(s, 2.), cell = 2.*b.y/n;
  float y = mod(u.y + abs(u.x)*k + b.y, cell) - cell*.5;
  return gkFill(abs(y) - cell*.18)*step(abs(u.x), b.x)*step(abs(u.y), b.y);
}
// a crest: tapering horns curving out from a body (the biomechanical look)
float gpHorn(vec2 u, vec2 b, float s){
  float x = abs(u.x)/b.x;
  if(x > 1.) return 0.;
  float ink = gkFill(gkBox(u, vec2(b.x*.16, b.y*.8), b.x*.08));
  for(int k = 0; k < 3; k++){
    float fk = float(k), y0 = (gkH(s, 3. + fk)*2. - 1.)*b.y*.55, bend = (gkH(s, 7. + fk)*2. - 1.)*b.y*.9;
    float w = b.y*(.16 - .04*fk)*(1. - x) + gkLw;
    ink = max(ink, gkFill(abs(u.y - y0 - bend*x*x) - w));
  }
  return ink;
}
// barcode ticks of mixed heights
float gpTicks(vec2 u, vec2 b, float s){
  float n = 6. + floor(gkH(s, 1.)*12.), x = abs(u.x)/b.x*n, i = floor(x);
  float on = step(.4, gkH(s, 9. + i)), tall = mix(.35, 1., gkH(s, 31. + i));
  return on*step(abs(fract(x) - .5), .28)*step(abs(u.y), b.y*tall)*step(abs(u.x), b.x);
}
// a capsule, sometimes with a grey core
float gpPill(vec2 u, vec2 b, float s){
  float r = min(b.x, b.y), ink = gkStroke(gkBox(u, b - gkLw, r), gkLw*1.3);
  if(gkH(s, 1.) > .5) ink = max(ink, .45*gkFill(gkBox(u, b - r*.5, r*.5)));
  return ink;
}
float gkPart(float t, vec2 u, vec2 b, float s){
  if(t < 1.) return gpFrame(u, b, s);
  if(t < 2.) return gpRails(u, b, s);
  if(t < 3.) return gpRings(u, b, s);
  if(t < 4.) return gpGrille(u, b, s);
  if(t < 5.) return gpChain(u, b, s);
  if(t < 6.) return gpStruts(u, b, s);
  if(t < 7.) return gpBarrel(u, b, s);
  if(t < 8.) return gpChevrons(u, b, s);
  if(t < 9.) return gpHorn(u, b, s);
  if(t < 10.) return gpTicks(u, b, s);
  return gpPill(u, b, s);
}
const float GK_PARTS = 11.;
// a glyph: parts stacked down its height (each its own width), mirrored left to right, sometimes on a spine
float glyph(vec2 u, vec2 b, float s){
  u.x = abs(u.x);
  if(u.y < -b.y || u.y > b.y || u.x > b.x) return 0.;
  float n = 2. + floor(gkH(s, 0.)*4.), tot = 0.;
  for(int k = 0; k < 5; k++){ if(float(k) >= n) break; tot += .4 + gkH(s, 20. + float(k)); }
  float y = (u.y + b.y)/(2.*b.y)*tot, acc = 0., ink = 0.;
  for(int k = 0; k < 5; k++){
    if(float(k) >= n) break;
    float wk = .4 + gkH(s, 20. + float(k));
    if(y < acc + wk || float(k) >= n - 1.){
      float y0 = (acc/tot*2. - 1.)*b.y, y1 = ((acc + wk)/tot*2. - 1.)*b.y, ps = s*1.37 + float(k)*3.1;
      vec2 pb = vec2(b.x*(.3 + .7*gkH(ps, 41.)), (y1 - y0)*.5*.88);
      ink = gkPart(floor(gkH(ps, 42.)*GK_PARTS), vec2(u.x, u.y - (y0 + y1)*.5), pb, ps);
      break;
    }
    acc += wk;
  }
  if(gkH(s, 50.) < .55) ink = max(ink, gkStroke(u.x, gkLw));   // a spine through it
  return ink;
}
`;
