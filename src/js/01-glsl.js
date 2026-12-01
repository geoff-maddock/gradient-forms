/* ============================================================================
   GLSL
   ========================================================================== */
const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uPhase, uTime, uSeed;
uniform int uPalMode, uNStops;
uniform float uPalSpace;   // 1: uStops hold OKLab and are blended perceptually
uniform vec3 uPa, uPb, uPc, uPd;
uniform vec3 uStops[8];
uniform float uStopSoft;
uniform float uPalCycles, uPalScale, uFres, uCoord, uIdMix, uLight, uAO, uSpec, uGlow, uGrain;
uniform float uZoom, uElev, uAzim, uOrbit, uCamDist, uFov;
uniform vec3 uTarget;
uniform float uInvert;
uniform int uBgMode; uniform vec3 uBg0, uBg1; uniform float uBgShift, uBgCycles;
uniform float uMRoll, uMSwirl, uMRipple, uMRippleF, uMKal, uMZoom, uMHue, uMBright, uMBulge, uMPixel, uMOrbit;
uniform vec2 uMPan;
uniform float uTransp, uMatte;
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
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec3 background(vec2 u){
  if(uTransp > .5) return vec3(uMatte);
  vec3 a=uBg0, b=uBg1;
  if(uBgMode==1){ a=pal(uPhase*uBgCycles+uBgShift); b=pal(uPhase*uBgCycles+uBgShift+.3); }
  return mix(b, a, smoothstep(0.,1.,u.y));
}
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
vec3 calcNormal(vec3 p){
  const vec2 e = vec2(1.,-1.)*NEPS;
  return normalize(e.xyy*map(p+e.xyy).x + e.yyx*map(p+e.yyx).x + e.yxy*map(p+e.yxy).x + e.xxx*map(p+e.xxx).x);
}
void main(){
  T = uPhase*TAU;
  vec2 fc = gl_FragCoord.xy + uJitter;
  vec2 uv = motionUV((2.*fc - uRes)/uRes.y);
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
  for(int i=0;i<MAX_STEPS;i++){
    vec3 p = ro + rd*t; gMarchT = t; float d = map(p).x;
    minD = min(minD, d);
#ifdef SCENE_GLOW
    glowAcc += exp(-gGlowD*sceneGlowFall()) * min(d*STEP, .08);
#endif
#ifdef SCENE_GLOW_CUSTOM
    sceneGlowStep(min(d*STEP, .08));
#endif
    if(d < .0004*t){ hit = t; break; }
    t += d*STEP; if(t > tmax) break;
  }
  if(hit > 0.){
    cover = 1.;
    vec3 p = ro + rd*hit; gMarchT = hit; vec3 n = calcNormal(p); vec3 m = map(p);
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
    if(uAO > 0.){
      float ao = .5*clamp(map(p+n*.05).x/.05,0.,1.) + .5*clamp(map(p+n*.14).x/.14,0.,1.);
      col *= mix(1., ao, uAO);
    }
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
  vec2 uv = motionUV((2.*fc - uRes)/uRes.y);
  fragColor = vec4(clamp(finishColor(image(uv/uZoom), fc), 0., 1.), 1.);
}
`;

