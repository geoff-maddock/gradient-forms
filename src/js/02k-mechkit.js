/* Mech kit: a raymarched robot put together from swappable parts. The order is the one mech designers
   describe: a silhouette first (four body plans, borrowed from people, birds, crabs and tanks), a working frame of
   joints and pistons, armour shells over it, then detail bunched in places with plain areas left to rest on.
   One main colour and shape language lead; a second colour and an accent are rationed.
   Geometry holds only the big forms. Panel lines, vents, hatches, stripes, the unit number, chips and
   brushwork are drawn on each part's faces when it is shaded, from the kit number.
   Parts: main 0, second .175, accent .35, frame .526, lenses and flame .702, bare metal .877.
   Seamless: the march, look, spin and barrels run in whole cycles per loop; shots land on whole beats. */
SCENES.mechkit = {
  name:'Mech kit', kind:'3d', steps:200, step:.75,
  cam:{dist:4.3, fov:2.2, target:[0,-.14,0]},
  params:[
    ['legs','Legs: walker · strider · crab · tracks',0,3,1,1,I], ['body','Body: torso · turret · pod · slab',0,3,1,1,I],
    ['head','Head: lens · visor · cluster · beak',0,3,1,0,I], ['armR','Right arm: none · claw · cannon · gatling · shield',0,4,1,2,I],
    ['armL','Left arm: none · claw · cannon · gatling · shield',0,4,1,1,I], ['back','Back: none · jets · missile racks · mast',0,3,1,2,I], ['kit','Kit number',0,99,1,7,I],
    ['hullW','Hull width',.5,1.8,.01,1], ['hullH','Hull height',.5,1.8,.01,1], ['hullD','Hull depth',.5,1.8,.01,1],
    ['legLen','Leg length',.4,1.8,.01,1], ['limb','Limb bulk',.4,2,.01,1], ['taper','Limb flare',0,1.5,.01,.6], ['armLen','Arm length',.5,1.8,.01,1],
    ['shoulder','Shoulder armour',0,2,.01,.9], ['angular','Round to angular',0,1,.01,.6], ['shell','Armour over the frame',0,1,.01,.75], ['asym','Lopsided',0,1,.01,.2],
    ['cables','Hoses',0,4,1,2,I], ['aerials','Aerials',0,4,1,2,I],
    ['panels','Panel lines',0,1,.01,.6], ['greeble','Vents and hatches',0,1,.01,.5], ['marks','Stripes and numbers',0,1,.01,.6], ['wear','Chipped paint',0,1,.01,.35],
    ['crouch','Crouch',0,1,.01,.35], ['stance','Stance width',0,1,.01,.35], ['lean','Lean',-.4,.6,.01,.05], ['aim','Raise the arms',0,1,.01,.7], ['turn','Turn',-3.14,3.14,.01,-.6],
    ['walkCycles','Steps / loop',0,8,1,2,I], ['stride','Step height',0,1,.01,.4], ['look','Head look',0,1.2,.01,.4], ['lookCycles','Head look cycles / loop',0,6,1,1,I], ['spinCycles','Spin cycles / loop',-4,4,1,0,I],
    ['recoil','Recoil',0,1,.01,.6], ['beats','Shots / loop',0,16,1,4,I],
    ['accent','Second colour',0,1,.01,.3], ['ink','Ink line',0,1,.01,.7], ['paint','Brushwork',0,1,.01,.5], ['shadow','Ground shadow',0,1,.01,.5],
  ],
  groups:{legs:'Layout', body:'Layout', head:'Layout', armR:'Layout', armL:'Layout', back:'Layout', kit:'Layout',
    hullW:'Shape', hullH:'Shape', hullD:'Shape', angular:'Shape', shell:'Shape', asym:'Shape', cables:'Details', aerials:'Details', panels:'Details', greeble:'Details', marks:'Details', wear:'Details',
    crouch:'Animation', stance:'Animation', lean:'Animation', aim:'Animation', turn:'Animation', look:'Animation', stride:'Animation', recoil:'Beat', beats:'Beat',
    accent:'Colour & shading', ink:'Colour & shading', paint:'Colour & shading', shadow:'Colour & shading'},
  glsl: `
#define CUSTOM_SHADE
#define SCENE_BG
#define SCENE_BG_COVER
float gBgCover = 0.;                                                                                       // set by the ground shadow, so a transparent layer needs one pass
#define MK_GROUND -1.15
// the nearest part: distance, id, and (for drawing on its faces) its own coordinates, half size and seed
vec3 mR, mP, mB, mHP, mHB; float mS, mHS, mKit;
void put(float d, float id){ if(d < mR.x){ mR = vec3(d, 0., id); mHP = mP; mHB = mB; mHS = mS; } }
// skip what lies wholly inside a bound that is further than the nearest part so far: it could not be the nearest
bool far(float bound){ return bound > mR.x; }
void bare(vec3 p){ mP = p; mB = vec3(0.); mS = 0.; }                                                       // a part with nothing drawn on it
// an armour block: a pill at 0, a box with cut corners at 1
float hull(vec3 p, vec3 b, float seed){
  mP = p; mB = b; mS = seed;
  float m = min(b.x, min(b.y, b.z)), c = m*.42*u_angular;
  vec3 q = abs(p) - b;
  float r = m*mix(.92, .06, u_angular);
  vec3 k = q + r; float d = length(max(k, 0.)) + min(max(k.x, max(k.y, k.z)), 0.) - r;
  return max(d, (max(q.x + q.y, max(q.y + q.z, q.x + q.z)) + c)*.7071);
}
// a block along a -> b, side pointing out of the hinge, w0 wide at a and w1 at b
float limb(vec3 p, vec3 a, vec3 b, vec3 side, vec2 w0, vec2 w1, float seed){
  vec3 ax = b - a; float L = max(length(ax), 1e-3); ax /= L;
  vec3 fw = cross(side, ax), d = p - a; float t = dot(d, ax);
  vec2 w = mix(w0, w1, clamp(t/L, 0., 1.)), wm = max(w0, w1);
  vec3 l = vec3(dot(d, side), t - L*.5, dot(d, fw));
  float r = hull(l, vec3(w.x, L*.5, w.y), seed)*.88;
  mP = vec3(l.xz/w*wm, l.y).xzy; mB = vec3(wm.x, L*.5, wm.y);                                              // drawn on as if it did not taper
  return r;
}
// a disc joint across the hinge, with a hub
void joint(vec3 p, vec3 c, vec3 side, float r, float h){
  vec3 d = p - c; float x = abs(dot(d, side)), y = length(d - side*dot(d, side));
  bare(d);
  put(max(y - r, x - h), .526);
  put(max(y - r*.55, x - h - .012), .877);
}
// two bones from H to F, bent towards B
vec3 bend(vec3 H, vec3 F, float l1, float l2, vec3 B){
  vec3 d = F - H; float D = min(length(d), (l1 + l2)*.998); d = normalize(d);
  float a = (l1*l1 - l2*l2 + D*D)/(2.*D);
  return H + d*a + normalize(B - d*dot(B, d))*sqrt(max(l1*l1 - a*a, 0.));
}
// one leg: s is its side, sz front or back (a crab has both)
void leg(vec3 q, int lt, float s, float sz, float hw, float hd, float hipY, float w, float G){
  float L = u_legLen, bw = .1*u_limb;
  vec3 p = vec3(q.x*s, q.yz);
  if(lt == 3){                                                                                             // tracks: a pod each side, wheels and treads
    float R = .13 + .06*u_limb, len = .28 + .2*L, tw = .09 + .05*u_limb;
    vec3 c = p - vec3(hw + tw + .03 + u_stance*.12, G + R, 0.);
    if(far(length(c) - len*1.25 - R - tw*1.2 - .06)) return;
    float along = clamp(c.z, -len, len), rr = length(vec2(c.y, c.z - along));
    float ang = abs(c.z) < len ? c.z : along + sign(c.z)*atan(abs(c.z) - len, abs(c.y))*R;
    float tread = .012*smoothstep(-.2, .2, sin(ang*sign(c.y)*TAU/.075 + w*4.));
    bare(c);
    put(max(rr - R + .012 - tread, abs(c.x) - tw)*.7, .526);
    float wz = clamp(floor(c.z/(R*1.35) + .5), -floor(len/(R*1.35)), floor(len/(R*1.35)))*R*1.35;
    put(max(length(c.yz - vec2(0., wz)) - R*.62, abs(c.x) - tw - .012), .877);
    put(max(length(c.yz - vec2(0., wz)) - R*.28, abs(c.x) - tw - .03), .35);
    put(limb(c, vec3(0., R*.9, -len*.95), vec3(0., R*.9, len*1.1), vec3(1., 0., 0.), vec2(tw*1.12, .035), vec2(tw*1.12, .035), 3.), 0.);
    return;
  }
  bool crab = lt == 2, bird = lt == 1;
  float ph = w + (s > 0. ? 0. : PI) + (crab && sz < 0. ? PI : 0.);
  float up = u_stride*.4*L*max(0., sin(ph)), fwd = u_stride*.22*L*max(0., sin(ph));
  vec3 side = vec3(1., 0., 0.), H, F, B;
  if(crab){
    p.z = q.z*sz;
    vec3 o = normalize(vec3(1., 0., .75));
    H = vec3(hw*.8, hipY, hd*.6); F = H + o*L*(.62 + u_stance*.35); F.y = G + .03 + up; B = vec3(0., 1., 0.) + o*.15;
    side = normalize(cross(o, vec3(0., 1., 0.)));
  } else {
    H = vec3(hw, hipY, 0.); F = vec3(hw + u_stance*.3, G + (bird ? .16*L : .1) + up, (bird ? -.06 : .02) + fwd); B = vec3(.06, 0., bird ? -1. : 1.);
  }
  float l1 = L*(crab ? .52 : bird ? .5 : .5), l2 = L*(crab ? .78 : .52);
  vec3 K = bend(H, F, l1, l2, B);
  float pad = bw*(1.9 + 1.1*u_taper) + .02, legD = min(sdTaper(p, H, K, pad, pad), sdTaper(p, K, F, pad, pad));
  if(far(crab ? legD : min(legD, length(p - F) - bw*3.3 - .16*L - .1))) return;
  bare(p);
  put(sdTaper(p, H, K, bw*.55, bw*.42), .526);
  put(sdTaper(p, K, F, bw*.42, bw*.3), .526);
  joint(p, H, side, bw*1.05, bw*.95);
  joint(p, K, side, bw*.8, bw*1.02);
  vec3 bk = normalize(cross(side, F - H))*(bird || crab ? 1. : -1.);
  bare(p);
  put(sdTaper(p, mix(H, K, .45) + bk*bw*1.3, mix(K, F, .4) + bk*bw*.9, bw*.2, bw*.2), .877);              // a piston behind the knee
  float sh = u_shell, fl = 1. + u_taper;
  if(sh > .02){
    vec2 t0 = bw*vec2(1.05, 1.25), t1 = bw*vec2(.85, .9);
    if(bird){ t0 = bw*vec2(1.1, 1.1 + u_taper*.9); t1 = bw*vec2(.75, .75); }
    put(limb(p, mix(H, K, .5 - .42*sh), mix(H, K, .5 + .36*sh), side, t0, t1, 11.), .175);
    vec2 c0 = bw*vec2(.9, 1.), c1 = bw*vec2(.95*fl, 1.05*fl);
    if(bird){ c0 = bw*vec2(.85, 1.); c1 = bw*vec2(.6, .6); }
    if(crab){ c0 = bw*vec2(1. + u_taper*.5, 1.1 + u_taper*.6); c1 = bw*vec2(.3, .3); }
    put(limb(p, mix(K, F, .5 - .38*sh), mix(K, F, .5 + (crab ? .45 : .38)*sh), side, c0, c1, 12.), 0.);
    if(!crab){ vec3 kf = normalize(K - (H + F)*.5), kp = K + kf*bw*.85; put(limb(p, kp + vec3(0., bw*.75, 0.), kp - vec3(0., bw*.75, 0.) + kf*bw*.1, side, bw*vec2(.7, .28), bw*vec2(.5, .3), 16.), .35); }   // kneecap
  }
  if(crab){ bare(p); put(sdTaper(p, mix(K, F, .7), F, bw*.45, .012), .877); }
  else {
    vec3 f = p - F; float tip = up*.6;
    if(bird){                                                                                             // three toes, sprung on a raised ankle
      vec3 g = vec3(F.xy, F.z) - vec3(0., .16*L - .045, 0.);
      joint(p, F, side, bw*.6, bw*.75);
      bare(p); put(sdTaper(p, F, g, bw*.5, bw*.55), .526);
      vec3 e = p - g; float ax = abs(e.x);
      put(limb(e, vec3(0.), vec3(0., -.01 - tip*.2, bw*3.), side, vec2(bw*.6, .045), vec2(bw*.45, .025), 13.), 0.);
      put(limb(vec3(ax, e.yz), vec3(bw*.3, 0., 0.), vec3(bw*1.7, -.01 - tip*.2, bw*2.2), normalize(vec3(.85, 0., -.53)), vec2(bw*.45, .04), vec2(bw*.35, .022), 14.), 0.);
      put(limb(e, vec3(0.), vec3(0., -.01, -bw*1.7), side, vec2(bw*.4, .04), vec2(bw*.35, .022), 15.), .526);
    } else {                                                                                               // a split boot
      f.yz = rot(-tip*1.2)*f.yz;
      joint(p, F, side, bw*.7, bw*.9);
      vec3 e = f - vec3(0., -.05, bw*.7);
      put(hull(vec3(abs(e.x) - bw*.62, e.y, e.z - bw*.5), vec3(bw*.55, .05, bw*1.25), 13.), 0.);
      put(hull(e - vec3(0., .005, -bw*1.3), vec3(bw*.95, .055, bw*.8), 14.), .175);
    }
  }
}
// what an arm ends in, along +z from the wrist
void tool(vec3 p, int k, float kick, float seed){
  float a = .1*u_limb; bool on = kick > .02;
  if(k == 1){                                                                                              // claw: three fingers opening and closing
    joint(p, vec3(0., 0., .02), vec3(0., 0., 1.), a*.8, .03);
    float an = atan(p.y, p.x), k3 = floor(an/(TAU/3.) + .5)*TAU/3.; vec3 f = p; f.xy = rot(-k3)*f.xy; f.xy = vec2(f.x*1., f.y);
    vec2 r = vec2(cos(k3)*p.x + sin(k3)*p.y, -sin(k3)*p.x + cos(k3)*p.y); f = vec3(r, p.z);
    float op = .55 + .35*sin(T*2. + seed);
    vec3 e = vec3(a*(.7 + op), 0., .14), t = vec3(a*(.25 + op*.5), 0., .27);
    put(limb(f, vec3(a*.6, 0., .03), e, vec3(0., 1., 0.), vec2(a*.32), vec2(a*.3), 21.), 0.);
    put(limb(f, e, t, vec3(0., 1., 0.), vec2(a*.3), vec2(a*.12), 22.), .877);
  } else if(k == 2){                                                                                       // cannon: a sleeved barrel and a muzzle brake
    p.z += kick*.12;
    put(hull(p - vec3(0., .02, .1), vec3(a*1.15, a*1.3, .17), 23.), 0.);
    bare(p);
    float r = length(p.xy);
    put(max(r - a*.62, abs(p.z - .36) - .14), .526);
    put(max(max(r - a*.85, abs(p.z - .56) - .07), max(a*.42 - r, -(p.z - .5)))*.9, .877);
    put(max(abs(r - a*.72) - .012, abs(p.z - .33) - .025), .35);
    if(on) put(sdEllipsoid(p - vec3(0., 0., .66 + kick*.1), vec3(a*1.3, a*1.3, .16)*kick), .702);
  } else if(k == 3){                                                                                       // gatling: six barrels
    put(hull(p - vec3(0., .02, .06), vec3(a*1.2, a*1.2, .13), 24.), .175);
    vec3 g = p; g.xy = rot(T*3.)*g.xy;
    float an = floor(atan(g.y, g.x)/(TAU/6.))*TAU/6. + TAU/12.;
    bare(p);
    put(max(length(g.xy - a*.62*vec2(cos(an), sin(an))) - a*.24, abs(g.z - .36) - .2), .877);
    float r = length(p.xy);
    put(max(r - a*.95, min(abs(p.z - .24) - .015, abs(p.z - .5) - .02)), .526);
    if(on) put(sdEllipsoid(p - vec3(0., 0., .6), vec3(a, a, .12)*kick), .702);
  } else if(k == 4){                                                                                       // shield: a leaning slab
    vec3 s = p - vec3(sign(seed)*a*1.6, -.02, .04); s.xz = rot(-sign(seed)*.25)*s.xz;
    float d = hull(s, vec3(.03, .42, .26), 25.);
    put(max(d, (abs(s.z) + abs(s.y)*.7 - .42)*.8), 0.);
    put(hull(s - vec3(sign(seed)*.03, 0., 0.), vec3(.02, .2, .07), 26.), .35);
  }
}
void arm(vec3 p, float s, vec3 S, int k, float kick, float sw){
  if(k == 0) return;
  float L = .4*u_armLen, bw = .085*u_limb, up = u_aim + (s > 0. ? 0. : -.12);
  float ua = mix(.05, .7, up) + sw - kick*.15, fa = mix(.35, 1.57, up) + sw*.5 + kick*.12;
  vec3 X = vec3(1., 0., 0.), E = S + L*normalize(vec3(s*.22, -cos(ua), -.25 + sin(ua)*.6)), W = E + L*.9*vec3(0., -cos(fa), sin(fa));
  float pad = bw*(1.7 + .8*u_taper) + .02;
  bool noArm = far(min(sdTaper(p, S, E, pad, pad), sdTaper(p, E, W, pad, pad)));
  if(!noArm){
    bare(p);
    put(sdTaper(p, S, E, bw*.6, bw*.5), .526);
    put(sdTaper(p, E, W, bw*.5, bw*.45), .526);
    joint(p, E, X, bw*.95, bw*1.05);
    if(u_shell > .02){
      put(limb(p, mix(S, E, .2), mix(S, E, .5 + .3*u_shell), X, vec2(bw*.95), vec2(bw*.9), 31. + s), .175);
      float g = 1. + u_taper*.45;
      put(limb(p, mix(E, W, .5 - .35*u_shell), mix(E, W, .55 + .4*u_shell), X, vec2(bw*1.1), vec2(bw*1.15*g, bw*1.2*g), 33. + s), 0.);
    }
  }
  if(far(length(p - W) - (k == 1 ? .36 : k == 4 ? .6 : .66 + .3*kick) - .2*u_limb)) return;
  vec3 t = p - W, d = normalize(W - E); t.yz = vec2(t.y*d.z - t.z*d.y, t.y*d.y + t.z*d.z);
  tool(t, k, kick, s);
}
void heads(vec3 h, int k){
  float bk = .8 + .35*u_hullW;
  if(far(length(h - vec3(0., .07*bk, 0.)) - .34*bk)) return;
  h /= bk; float R0 = mR.x; mR.x /= bk;
  bare(h);
  put(sdTaper(h, vec3(0., -.12, 0.), vec3(0., .02, 0.), .05, .045), .526);
  if(k == 0){                                                                                              // one big camera eye
    put(hull(h - vec3(0., .07, -.02), vec3(.1, .085, .11), 41.), 0.);
    bare(h);
    float r = length(h.xy - vec2(0., .07));
    put(max(max(r - .078, .058 - r), abs(h.z - .1) - .045), .526);
    put(length(h - vec3(0., .07, .065)) - .066, .702);
    put(hull(h - vec3(0., .165, .06), vec3(.085, .012, .08), 42.), .35);
  } else if(k == 1){                                                                                       // a helmet and a slit
    put(hull(h - vec3(0., .07, 0.), vec3(.1, .1, .12), 43.), 0.);
    put(hull(h - vec3(0., .08, .1), vec3(.085, .02, .035), 0.), .702);
    put(hull(h - vec3(0., -.005, .09), vec3(.05, .035, .06), 44.), .175);
    vec3 e = vec3(abs(h.x) - .115, h.y - .07, h.z + .01);
    put(hull(e, vec3(.022, .06, .06), 45.), .526);
    put(hull(h - vec3(0., .18, -.02), vec3(.014, .035, .1), 0.), .35);
  } else if(k == 2){                                                                                       // a cluster of mismatched lenses
    put(hull(h - vec3(0., .06, -.02), vec3(.13, .075, .09), 46.), .526);
    vec3 c[4]; c[0] = vec3(-.06, .085, .06); c[1] = vec3(.055, .1, .05); c[2] = vec3(.075, .025, .06); c[3] = vec3(-.015, .02, .065);
    for(int i = 0; i < 4; i++){
      float r = i == 0 ? .055 : i == 1 ? .034 : i == 2 ? .026 : .022;
      vec3 d = h - c[i]; float y = length(d.xy);
      bare(d);
      put(max(max(y - r, r*.7 - y), abs(d.z - .02) - .045), i == 1 ? .35 : .877);
      put(length(d - vec3(0., 0., .02)) - r*.8, .702);
    }
    put(hull(h - vec3(-.02, .15, -.02), vec3(.1, .02, .08), 47.), 0.);
  } else {                                                                                                 // a long beak, eyes set back
    float n = clamp((h.z + .1)/.4, 0., 1.);
    vec3 b = h - vec3(0., .07 - n*.03, .08); b.xy /= mix(1., .45, n);
    put(hull(b, vec3(.1, .09, .2), 48.)*.5, 0.);
    put(hull(h - vec3(0., -.015, .08), vec3(.05, .02, .13), 49.), .526);
    vec3 e = vec3(abs(h.x) - .085, h.y - .085, h.z - .02);
    bare(e); put(length(e) - .034, .702);
    put(hull(h - vec3(0., .165, -.06), vec3(.016, .06, .1), 0.), .35);
  }
  mR.x = min(mR.x*bk, R0);
}
vec3 map(vec3 p){
  mR = vec3(1e9, 0., 0.); mHP = vec3(0.); mHB = vec3(0.); mHS = 0.; mKit = floor(u_kit + .5);
  vec3 q = p;
  q.xz = rot(u_turn + T*floor(u_spinCycles + .5))*q.xz;
  vec3 bb = abs(q - vec3(0., .25, 0.)) - vec3(1.9, 1.5, 1.9); float bd = max(bb.x, max(bb.y, bb.z));
  if(bd > .3) return vec3(bd, 0., 0.);
  int lt = int(u_legs + .5), bt = int(u_body + .5), hk = int(u_head + .5), bp = int(u_back + .5);
  float G = MK_GROUND, w = T*floor(u_walkCycles + .5), nb = floor(u_beats + .5), ph = fract(uPhase*nb);
  float kick = nb > .5 ? u_recoil*exp(-ph*6.)*smoothstep(0., .02, ph) : 0.;
  float bob = .05*u_stride*abs(sin(w));
  float hipY = lt == 3 ? G + .34 + .12*u_limb : lt == 2 ? G + u_legLen*(.62 - .4*u_crouch) + .05 + bob : G + .08 + u_legLen*(1. - .42*u_crouch) + bob;
  vec3 b = bt == 0 ? vec3(.24, .2, .17) : bt == 1 ? vec3(.34, .17, .36) : bt == 2 ? vec3(.3, .3, .3) : vec3(.3, .46, .19);
  b *= vec3(u_hullW, u_hullH, u_hullD);
  float hw = lt == 2 ? b.x : max(.12 + .06*u_limb, b.x*.55), waist = bt == 0 ? .24 : bt == 2 ? .02 : .07;
  if(lt < 2 || lt == 3) put(hull(q - vec3(0., hipY, 0.), vec3(hw + .02, .07, .09 + .03*u_limb), 1.), .526);
  else put(hull(q - vec3(0., hipY, 0.), vec3(b.x*.85, .07, b.z*.8), 1.), .526);
  vec3 u = q - vec3(0., hipY, 0.);
  u.yz = rot(u_lean + .02*u_stride*sin(w*2.) - kick*.06)*u.yz;
  u.xy = rot(.03*u_stride*sin(w))*u.xy;
  vec3 c = u - vec3(0., waist + b.y, 0.);                                                                  // from the middle of the hull
  vec3 C = vec3(0., waist + b.y, 0.);
  bare(u);
  put(sdTaper(u, vec3(0.), vec3(0., waist + .1, 0.), .09, .1), .526);
  float topY = b.y; vec3 S = vec3(b.x + .06, b.y*.5, 0.), nk = vec3(0., b.y + .06, .03);
  if(bt == 0){                                                                                             // torso: a wedge chest on a ribbed waist
    vec3 r = u - vec3(0., waist*.5, 0.); float rb = .012*smoothstep(-.3, .3, sin(r.y*75.));
    put(hull(r, vec3(b.x*.45 + rb, waist*.55, b.z*.6 + rb), 0.)*.8, .526);
    float k = 1. + .3*clamp(c.y/b.y, -1., 1.); vec3 e = vec3(c.x/k, c.y, c.z/mix(1., k, .5));
    put(hull(e, b, 2.)*.72, 0.);
    put(hull(vec3(abs(c.x) - b.x*.52, c.y - b.y*.2, c.z - b.z*1.05), vec3(b.x*.36, b.y*.5, b.z*.22), 3.), .175);
    put(hull(c - vec3(0., -b.y*.35, b.z*.95), vec3(b.x*.16, b.y*.45, b.z*.25), 4.), .35);
    S = vec3(b.x*1.25 + .05, b.y*.62, 0.);
  } else if(bt == 1){                                                                                      // turret: a low hull with a sloped nose
    float d = hull(c, b, 2.);
    d = max(d, dot(c - vec3(0., b.y*.1, b.z), normalize(vec3(0., 1., .75))));
    d = max(d, dot(c - vec3(0., -b.y*.3, b.z), normalize(vec3(0., -.8, .7))));
    put(d, 0.);
    put(hull(vec3(abs(c.x) - b.x - .02, c.y + b.y*.25, c.z + b.z*.1), vec3(.035, b.y*.62, b.z*.85), 3.), .175);   // side skirts
    bare(c); put(max(length(c.xz + vec2(0., b.z*.25)) - b.x*.55, abs(c.y - b.y - .012) - .02), .526);
    vec3 e = vec3(abs(c.x) - b.x*.6, c.y - b.y*.55, c.z + b.z*1.05);
    put(sdTaper(e, vec3(0.), vec3(0., .16, -.06), .035, .04), .877);                                      // exhausts
    nk = vec3(0., b.y + .1, -b.z*.25);
  } else if(bt == 2){                                                                                      // pod: a shell with a hatch
    mP = c; mB = b; mS = 2.;
    float d = mix(sdEllipsoid(c, b), hull(c, b*.92, 2.), u_angular*.6);
    put(d*.9, 0.);
    bare(c);
    float rr = length(c.xy/b.xy);
    put((length(vec2((rr - .62)*min(b.x, b.y), c.z - b.z*.76)) - .026)*.8, .35);
    put(sdEllipsoid(c - vec3(0., 0., b.z*.5), vec3(b.x*.56, b.y*.56, b.z*.44)), .702);
    put(hull(vec3(abs(c.x) - b.x*.98, c.y, c.z), vec3(.05, b.y*.42, b.z*.42), 4.), .175);
    nk = vec3(0., b.y + .05, -.02);
  } else {                                                                                                 // slab: a tower with a slot
    put(hull(c, b, 2.), 0.);
    put(hull(c - vec3(0., b.y*.62, b.z), vec3(b.x*.7, .03, .03), 0.), .702);
    put(hull(c - vec3(0., -b.y*.25, b.z), vec3(b.x*.62, b.y*.42, .035), 3.), .175);
    put(hull(vec3(abs(c.x) - b.x, c.y + b.y*.2, c.z), vec3(.05, b.y*.6, b.z*.6), 4.), .526);
    S.y = b.y*.45;
  }
  // shoulders and arms
  float sw = .25*u_stride*sin(w);
  for(int i = LOOP0; i < 2; i++){
    float s = i == 0 ? -1. : 1.; int k = int((i == 0 ? u_armL : u_armR) + .5);
    vec3 Sh = C + vec3(s*S.x, S.yz);
    if(k > 0){ joint(u, Sh, vec3(1., 0., 0.), .085*u_limb + .02, .06); arm(u, s, Sh + vec3(s*.06, 0., 0.), k, k == 2 || k == 3 ? kick : 0., s*sw); }
    float sz = u_shoulder*(1. + s*u_asym*.7);
    if(sz > .02){
      vec3 e = u - Sh - vec3(s*(.05 + .05*sz), .05 + .03*sz, 0.); e.xy = rot(-s*.18)*e.xy;
      put(hull(e, vec3(.12, .1, .16)*sz, 51. + s), s > 0. ? 0. : .175);
      put(hull(e - vec3(0., -.03*sz, .15*sz), vec3(.07, .035, .03)*sz, 0.), .35);
    }
  }
  // the back
  vec3 k = c - vec3(0., b.y*.35, -b.z); float ax = abs(k.x);
  if(bp > 0 && far(length(k) - (bp == 1 ? .7 + .6*b.x : bp == 2 ? .5 + .75*b.x + .65*b.y : 1.25 + .4*b.x))) bp = 0;
  if(bp == 1){                                                                                             // jets
    put(hull(k - vec3(0., 0., -.06), vec3(b.x*.7, .14, .08), 61.), .175);
    vec3 a0 = vec3(b.x*.45, -.05, -.12), a1 = vec3(b.x*.55, -.24, -.2), e = vec3(ax, k.yz);
    bare(e); put(max(sdTaper(e, a0, a1, .06, .085), -sdTaper(e, a1, a1 + (a1 - a0)*.4, .06, .08)), .877);
    float f = .22*(1. + .2*sin(T*17.)) + .1*kick;
    put(sdTaper(e, a1, a1 + normalize(a1 - a0)*f, .055, .004), .702);
  } else if(bp == 2){                                                                                      // missile racks over the shoulders
    vec3 e = vec3(ax - b.x*.72, k.y - b.y*.65 - .16, k.z - .06); e.yz = rot(.22)*e.yz;
    vec3 rb = vec3(.13, .11, .17); float d = hull(e, rb, 62.);
    vec2 g = (e.xy + rb.xy)/(2.*rb.xy)*3., f = (fract(g) - .5)*2.*rb.xy/3.;
    bool inside = g.x > 0. && g.y > 0. && g.x < 3. && g.y < 3.;
    float hole = inside ? length(f) - .028 : 1.;
    put(max(d, -max(hole, rb.z - .05 - e.z)), 0.);
    bare(e); if(inside) put(sdTaper(vec3(f, e.z), vec3(0., 0., .05), vec3(0., 0., .13), .024, .008), .35);
    put(sdTaper(vec3(ax, k.yz), vec3(b.x*.5, -.05, 0.), vec3(b.x*.72, b.y*.65 + .1, .02), .035, .03), .526);
  } else if(bp == 3){                                                                                      // a lattice mast with a dish
    vec3 e = k - vec3(-b.x*.4, 0., -.05);
    float H = .75; vec3 l = vec3(abs(e.x) - .035, e.y - H*.5, abs(e.z) - .035);
    bare(e);
    put(max(length(l.xz) - .009, abs(l.y) - H*.5), .877);
    put(max(length(vec2(fract(e.y*9.) - .5, 0.))/9. - .008, max(max(abs(e.x), abs(e.z)) - .04, abs(l.y) - H*.5))*.8, .877);
    vec3 d = e - vec3(0., H + .02, 0.); d.xz = rot(T*max(1., floor(u_lookCycles + .5)))*d.xz;
    put(max(abs(length(d - vec3(0., .04, .2)) - .2) - .008, max(length(d.xy - vec2(0., .04)) - .13, d.z - .1))*.9, .35);
    put(length(d - vec3(0., .04, .1)) - .02, .702);
  }
  // hoses looping from the hull, two a side
  float nc = floor(u_cables + .5);
  for(int i = 0; i < 4; i++){
    if(float(i) >= nc) break;
    float s = mod(float(i), 2.) < .5 ? -1. : 1., f = floor(float(i)*.5), r = .11 + .03*f + .02*hash11(mKit + float(i));
    vec3 e = c - vec3(s*b.x*(.7 - .4*f), -b.y*(.75 + .1*f), b.z*(.55 - .4*f)); e.xz = rot(s*.5)*e.xz;
    if(far(length(e) - r - .025)) continue;
    bare(e);
    put(length(vec2(length(e.yz) - r, e.x)) - .017 - .003*sin(atan(e.y, e.z)*28.), .526);
  }
  float na = floor(u_aerials + .5);
  for(int i = 0; i < 4; i++){
    if(float(i) >= na) break;
    float s = mod(float(i), 2.) < .5 ? -1. : 1., hh = .25 + .3*hash11(mKit*1.7 + float(i)*3.1);
    vec3 a = vec3(s*b.x*(.75 - .3*floor(float(i)*.5)), b.y*.85, -b.z*.7), t = a + vec3(s*.05 + .015*sin(T*2. + float(i)), hh, -.08);
    bare(c); put(sdTaper(c, a, t, .009, .004), .877); put(length(c - t) - .013, .35);
  }
  vec3 h = c - nk;
  h.xz = rot(u_look*sin(T*floor(u_lookCycles + .5)))*h.xz;
  heads(h, hk);
  for(int i = 0; i < 4; i++){
    if(i >= (lt == 2 ? 4 : 2)) break;
    leg(q, lt, (i & 1) == 0 ? -1. : 1., i < 2 ? 1. : -1., hw, b.z, hipY, w, G);
  }
  mR.y = (q.y - G)*.3;
  return mR;
}
// probes on a hit: the slope from a small step and a wider one (edges are where the wider one falls off: 0 on flat faces,
// towards 1 on corners and creases), then how open the surface is from two steps out along the normal.
// Probes on a miss: from the ground towards the light. The ground is only a cast shadow, so the background stays the
// user's own (and still exports transparent)
#define PROBES 18
#define SCENE_MISS
const vec3 SUN = vec3(.5, 1., .45);
vec3 mkNear = vec3(0.), mkWide = vec3(0.), mkFloor = vec3(0.); float mkOpen = 0., mkSun = 1., mkSunT = .02, mkFade = 0.;
vec3 mkTet(int k){ k &= 3; return k == 0 ? vec3(1., -1., -1.) : k == 1 ? vec3(-1., -1., 1.) : k == 2 ? vec3(-1., 1., -1.) : vec3(1.); }
int probeCount(bool hit){ return hit ? 10 : mkFade > 0. ? 18 : 0; }
vec3 probeAt(int k, vec3 p, vec3 n, vec3 rd, bool hit){
  if(!hit) return mkFloor + normalize(SUN)*mkSunT;
  return p + (k < 4 ? mkTet(k)*.0012 : k < 8 ? mkTet(k)*.006 : n*(k == 8 ? .05 : .16));
}
void probeTake(inout int k, float d, bool hit){
  if(!hit){ mkSun = min(mkSun, 14.*d/mkSunT); if(mkSun < .02 || mkSunT > 2.8) k = 17; mkSunT += clamp(d*.9, .025, .6); }
  else if(k < 4) mkNear += mkTet(k)*d; else if(k < 8) mkWide += mkTet(k)*d;
  else mkOpen += .5*clamp(d/(k == 8 ? .04 : .12), 0., 1.);
}
vec3 sceneBackground(vec2 uv, vec3 rd){
  vec3 c = background(gl_FragCoord.xy/uRes);
  if(u_shadow <= 0. || rd.y > -.01) return c;
  float az = uAzim + T*uOrbit + uMOrbit;
  vec3 ro = uTarget + uCamDist/uZoom*vec3(sin(az)*cos(uElev), sin(uElev), cos(az)*cos(uElev));
  mkFloor = ro + rd*(MK_GROUND - ro.y)/rd.y;
  if(ro.y >= MK_GROUND) mkFade = smoothstep(2.6, 1.8, length(mkFloor.xz));                                 // where the ray meets the ground, and the shadow's soft end
  return c;
}
vec3 sceneMiss(vec3 c){
  if(mkFade > 0.) gBgCover = u_shadow*.55*(1. - smoothstep(.1, .6, mkSun))*mkFade;
  return c*(1. - gBgCover);
}
float digit(int n, vec2 c){                                                                                // a 3 x 5 numeral, c in 0..1
  const int F[10] = int[10](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695);
  if(c.x < 0. || c.y < 0. || c.x >= 1. || c.y >= 1.) return 0.;
  int i = int(c.x*3.) + 3*int((1. - c.y)*4.999);
  return float((F[n] >> (14 - i)) & 1);
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  vec3 l = mHP, b = mHB; float seed = mHS, id = m.z, kit = mKit;                                           // read before map runs again
  float fr = 1. - clamp(dot(n, -rd), 0., 1.), cyc = uPhase*uPalCycles, ys = m.y;
  float edge = 1. - min(length(mkWide)/.006/max(length(mkNear)/.0012, .01), 1.);
  float line = smoothstep(.12, .25, edge), dark = 0., chip = 0., tone = 0.;
  if(seed > .5 && b.x > 0.){
    // the face this point is on, and where on it
    vec3 a = abs(l)/b; vec2 uv, h; float face;
    if(a.z > a.x && a.z > a.y){ uv = vec2(l.x*sign(l.z), l.y); h = b.xy; face = 1. + sign(l.z); }
    else if(a.x > a.y){ uv = vec2(-l.z*sign(l.x), l.y); h = b.zy; face = 4. + sign(l.x); }
    else { uv = l.xz; h = b.xz; face = 7. + sign(l.y); }
    float hs = seed*7.3 + face*31.7 + kit*3.1, busy = hash11(hs*1.9 + 4.);                                      // how busy this face is
    // split the face into panels, longest side first; some stop early, so detail bunches up beside plain areas
    vec2 lo = -h, hi = h; float cell = hash11(hs);
    if(u_panels > 0.){
      for(int i = 0; i < 6; i++){
        vec2 z = hi - lo; float r = hash11(cell*91.7 + hs + float(i));
        if(max(z.x, z.y) < mix(.34, .1, u_panels) || (i > 0 && r > .3 + .45*u_panels)) break;
        float t = .3 + .4*fract(r*17.3); bool vx = z.x > z.y; float cut = vx ? mix(lo.x, hi.x, t) : mix(lo.y, hi.y, t);
        bool hiSide = (vx ? uv.x : uv.y) > cut;
        if(vx){ if(hiSide) lo.x = cut; else hi.x = cut; } else { if(hiSide) lo.y = cut; else hi.y = cut; }
        cell = fract(cell*13.7 + (hiSide ? .37 : .11) + r);
      }
      vec2 e = min(uv - lo, hi - uv); float gap = min(e.x, e.y);
      float big = smoothstep(.06, .2, min(hi.x - lo.x, hi.y - lo.y)), lw = mix(.0011, .0026, big);             // main seams heavier than small ones
      dark = max(dark, (1. - smoothstep(lw, lw + .0022, gap))*mix(.6, 1., big));
      tone = (cell - .5)*.16;
      chip = smoothstep(.02, 0., gap);
    }
    vec2 z = hi - lo, mid = (lo + hi)*.5, o = uv - mid; float small = min(z.x, z.y), r1 = fract(cell*57.3), r2 = fract(cell*113.9);
    bool main = id < .3;
    if(main && r2 < u_accent*.4) id = id < .1 ? .175 : 0.;
    if(main && r1 < u_greeble*1.1*smoothstep(.25, .8, busy) && small > .035 && small < .2){
      vec2 in0 = z*.5 - abs(o);
      if(r2 < .4){ float f = fract(o.y/.016); if(min(in0.x, in0.y) > .011) dark = max(dark, step(.5, f)*.85); }        // louvres
      else if(r2 < .7){ float d = abs(length(o) - small*.3); dark = max(dark, 1. - smoothstep(.002, .004, d)); if(length(o) < small*.13) id = .877; }   // a filler cap
      else { vec2 q = abs(o) - z*.5 + .014; dark = max(dark, 1. - smoothstep(.002, .004, length(q))); if(min(in0.x, in0.y) > .02 && r2 > .85) id = .526; }   // bolts, or an open bay
    } else if(main && u_marks > 0. && small > .06){
      if(r1 > 1. - .28*u_marks && small < .2){ if(abs(o.y) < small*.22) id = fract((o.x + o.y)/.05) < .5 ? .35 : .526; }   // hazard stripes
    }
    if(u_marks > .25 && ((seed == 2. && face == 2.) || (abs(seed - 51.) == 1. && face > 2.5 && face < 6.))){                  // the unit number, large, on the hull and shoulders
      vec2 g = uv/min(h.y*.62, h.x*.5) + vec2(1.07, .65); g.y /= 1.3; int kn = int(kit);
      float ink2 = max(digit(kn/10, g), digit(kn - (kn/10)*10, g - vec2(1.15, 0.)));
      if(ink2 > .5){ id = .35; dark = min(dark, .3); }
    }
  }
  float nz = vnoise3(p*26. + kit), nf = vnoise3(p*70. + 9.);
  if(id < .4 && u_wear > 0. && max(line, chip*.7)*(.35 + nz) + .12*nf > 1.12 - .62*u_wear) id = .877;       // paint worn off edges and seams
  float grime = u_wear*.35*smoothstep(.25, .0, ys)*nz;
  // brushwork: strokes along each form shift the colour and break up the edge of the shadow
  vec3 st = p*vec3(9., 30., 9.); st.xy = rot(.6)*st.xy;
  float br = (vnoise3(st) - .5)*2.*u_paint;
  vec3 L = normalize(vec3(.35, .8, .7));
  float ao = mix(1., mkOpen, uAO);
  float dif = dot(n, L), sp = pow(clamp(dot(reflect(rd, n), L), 0., 1.), id > .8 || abs(id - .702) < .01 ? 30. : 10.);
  vec3 base = pal((fr*uFres*.6 + ys*uCoord + id*uIdMix)*uPalScale + cyc);
  float lit = smoothstep(-.03, .03 + .25*(1. - u_ink), dif*.8 + .12 - (1. - ao)*.55 + br*.16);
  float top = smoothstep(.72, .76, dif + br*.12);
  vec3 col = base*mix(1., mix(.42, 1., lit)*(1. + .14*top), .35 + .65*uLight);
  col = mix(col, col*vec3(.82, .88, 1.1), (1. - lit)*.5);                                                 // cool shadows
  col *= 1. + tone + br*.1;
  col *= 1. - grime;
  col += uSpec*smoothstep(.35, .6, sp)*(id > .6 ? 1. : .35);
  if(abs(id - .702) < .01) col = base*(.75 + .5*(1. - fr)) + uSpec*smoothstep(.4, .5, sp);                 // lenses glow a little
  float inkA = max(u_ink*clamp(line + smoothstep(.78, .9, fr)*.8, 0., 1.), dark*.85);
  return mix(col, col*.12, inkA);
}`
};
