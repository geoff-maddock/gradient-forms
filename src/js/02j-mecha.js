/* Mecha: a raymarched 3D figure from after the age of machines. A lean black frame wears lacquered
   samurai armour that has started to drift off it: laced shoulder plates, a skirt of hanging plates, flared
   sleeves and shins, a mask (kabuto, kitsune, oni or noh), a long curved blade, one-tooth geta, a scarf in the wind, an
   open brush-stroke ring behind the head with drums set around it, a bare core in the split chest, and
   cracks mended in gold. Coloured like Flower (facing ratio, height and a palette step per part); Woodblock
   ink flattens that to two tones with drawn edges.
   Parts: armour 0, lacquer .16, ring and scarf .18, frame .34, gold .7, steel .92.
   Seamless: the march, look, spin, ring and scarf run in whole cycles per loop; cuts land on whole beats. */
SCENES.mecha = {
  name:'Mecha', kind:'3d', steps:220, step:.7,
  cam:{dist:4.6, fov:2.2, target:[0,.04,0]},
  params:[
    ['bulk','Armour bulk',.6,1.6,.01,1.1], ['chestW','Chest width',.6,1.6,.01,1], ['waist','Waist',.3,1.4,.01,.6],
    ['legLen','Leg length',.6,1.8,.01,1.25], ['armLen','Arm length',.5,1.6,.01,1.05],
    ['shoulder','Shoulder plates',0,2.2,.01,1.4], ['lames','Rows in each plate',1,8,1,5,I],
    ['skirt','Skirt plates',0,14,1,7,I], ['skirtLen','Skirt length',.1,1,.01,.42], ['flare','Flare',0,1.2,.01,.5],
    ['drift','Armour drift off the frame',0,1,.01,.2],
    ['mask','Mask: kabuto · kitsune · oni · noh',0,3,1,0,I], ['crest','Crest, ears or horns',0,2,.01,1],
    ['blade','Blade length',0,2,.01,1], ['geta','Geta height',0,.35,.01,.12],
    ['halo','Ring size',0,1.6,.01,.9], ['haloW','Ring brush width',.1,2,.01,1], ['haloGap','Ring opening',0,.8,.01,.14], ['drums','Drums on the ring',0,12,1,0,I],
    ['sash','Scarf length',0,1.8,.01,1], ['seams','Gold-mended cracks',0,1,.01,.3], ['core','Core',0,2,.01,1],
    ['crouch','Crouch',0,.9,.01,.2], ['stance','Stance width',0,1,.01,.45], ['lean','Lean',-.4,.6,.01,.05], ['guard','Raise the blade',0,1,.01,.2], ['turn','Turn',-3.14,3.14,.01,-.45],
    ['walkCycles','Steps / loop',0,8,1,0,I], ['stride','Step height',0,.8,.01,.3], ['look','Head look',0,1.2,.01,.3], ['lookCycles','Head look cycles / loop',0,6,1,1,I],
    ['spinCycles','Spin cycles / loop',-4,4,1,0,I], ['haloCycles','Ring turn cycles / loop',-6,6,1,1,I], ['wind','Scarf wave cycles / loop',0,8,1,2,I],
    ['cut','Blade cut',0,1,.01,.5], ['beats','Cuts / loop',0,16,1,2,I],
    ['panels','Colour bands',0,8,.01,0], ['ink','Woodblock ink',0,1,.01,.75],
  ],
  groups:{drift:'Shape', mask:'Details', crest:'Details', blade:'Details', geta:'Details', halo:'Details', haloW:'Details', haloGap:'Details', drums:'Details',
    sash:'Details', seams:'Details', core:'Details', crouch:'Layout', stance:'Layout', lean:'Layout', guard:'Layout', turn:'Layout',
    look:'Animation', stride:'Animation', cut:'Beat', beats:'Beat', ink:'Colour & shading'},
  glsl: `
#define CUSTOM_SHADE
float mkBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
vec3 mkP;      // the last part's own coordinates, so cracks stay put on moving armour
vec3 mkRes, mkHit; float mkY, mkS, mkV;   // mkS: the scale parts are drawn at; mkV: how far along the last limb
void mkU(float d, float id){ d *= mkS; if(d < mkRes.x){ mkRes = vec3(d, mkY, id); mkHit = mkP; } }
// skip what lies wholly inside a bound that is further than the nearest part so far: it could not be the nearest
bool mkFar(float bound){ return bound*mkS > mkRes.x; }
// armour hung along a -> b and hinged about x: half width w.x across, half depth w.y front to back, tapering from w0 at a to w1 at b
float mkLimb(vec3 p, vec3 a, vec3 b, vec2 w0, vec2 w1, float r){
  vec3 ax = b - a; float L = max(length(ax), 1e-3); ax /= L;
  vec3 fw = normalize(cross(vec3(1., 0., 0.), ax));
  vec3 d = p - a; float t = dot(d, ax);
  vec2 w = mix(w0, w1, clamp(t/L, 0., 1.));
  mkP = vec3(d.x, t, dot(d, fw)) + a.x*3.; mkV = t/L;
  return mkBox(vec3(d.x, t - L*.5, dot(d, fw)), vec3(w.x, L*.5, w.y), r)*.85;
}
// a laced plate hanging from l = 0 (across, up, out), swung out by f: rows overlap like roof tiles; bend curves it round the body
float mkLace;
void mkPlate(vec3 l, float f, float len, float w0, float w1, float bend, float id){
  float c = cos(f), s = sin(f), t = -l.y*c + l.z*s, o = l.z*c + l.y*s + bend*l.x*l.x;
  float v = clamp(t/len, 0., .999), row = fract(v*floor(u_lames + .5));
  mkP = vec3(l.x, t, o) + f*2.;
  float d = mkBox(vec3(l.x, t - len*.5, o - .028*row), vec3(mix(w0, w1, v), len*.5, .013), .007)*.7;
  mkU(d, row < .24 ? .34 : id);                                                                           // a dark line of lacing under each row
}
void mkLeg(vec3 p, float s, float hipY, float lift, float fl){
  float L = u_legLen*.5, c = u_crouch, bw = .098*u_bulk;
  vec3 H = vec3(s*(.1*u_bulk + u_stance*.12), hipY, 0.);
  float a1 = c + lift, a2 = a1 - 2.*c - 1.6*lift;
  vec3 K = H + L*vec3(s*u_stance*.24, -cos(a1), sin(a1));
  vec3 A = K + L*vec3(s*u_stance*.2, -cos(a2), sin(a2));
  float pad = bw*(1.6 + 1.3*u_flare) + fl*.09 + .02;
  if(mkFar(min(min(sdTaper(p, H, K, pad, pad), sdTaper(p, K, A, pad, pad)), length(p - A) - bw*2.7 - .2 - u_geta))) return;
  mkP = p;
  mkU(sdTaper(p, H, K, bw*.75, bw*.45), .34);                                                              // the bare frame
  mkU(sdTaper(p, K, A, bw*.45, bw*.3), .34);
  vec3 kd = normalize(vec3(0., sin(a1)*.5, 1.));
  mkU(mkLimb(p, mix(H, K, .14), mix(H, K, .88), vec2(bw*1.05, bw*1.15), vec2(bw*.8, bw*.85), .03), 0.);      // thigh
  mkU(sdEllipsoid(p - K - kd*(bw*.7 + fl*.05), vec3(bw*.75, bw*1.05, bw*.45)), .7);                        // gold knee
  vec3 off = vec3(s*fl*.05, -fl*.02, fl*.05);
  float sh = mkLimb(p, mix(K, A, .14) + off, mix(K, A, .9) + off, vec2(bw*.8, bw*.9), vec2(bw*(.95 + u_flare*.8), bw*(1. + u_flare)), .025);
  mkU(sh, mkV > .93 ? .7 : (abs(mkV - .86) < .025 || abs(mkV - .16) < .03 ? .34 : .16));                    // shin, flared like a trouser leg, with a gold hem
  // foot: a split-toed boot on a sole, on one tall tooth
  vec3 fp = p - (A + vec3(0., -.06, .05)); fp.yz = rot(-lift*.5)*fp.yz; mkP = fp + s;
  float toe = max(mkBox(fp - vec3(0., .012, 0.), vec3(bw*.72, .035, bw*2.), .025), -mkBox(fp - vec3(-s*bw*.22, .03, bw*1.7), vec3(.006, .06, bw*.9), 0.));
  mkU(toe, 0.);
  mkU(mkBox(fp - vec3(0., -.04, 0.), vec3(bw*.95, .016, bw*2.3), .008), .16);
  if(u_geta > .005) mkU(mkBox(fp - vec3(0., -.05 - u_geta*.5, -.01), vec3(bw*.8, u_geta*.5 + .006, .022), .006), .34);
}
void mkArm(vec3 p, float s, vec3 S, float ua, float fa, float out1, float raise, float fl){
  float L = u_armLen*.42, bw = .078*u_bulk;
  vec3 E = S + L*normalize(vec3(s*out1, -cos(ua), sin(ua)));
  vec3 W = E + L*normalize(vec3(s*out1*.6, -cos(fa), sin(fa))), fd = normalize(W - E);
  float pad = bw*(1.4 + 1.2*u_flare) + fl*.06 + .05;
  if(!mkFar(min(sdTaper(p, S, E, pad, pad), sdTaper(p, E, W, pad, pad)))){
    mkP = p;
    mkU(sdTaper(p, S, E, bw*.7, bw*.5), .34);
    mkU(sdTaper(p, E, W, bw*.5, bw*.4), .34);
    mkU(length(p - E) - bw*.72, .7);
    vec3 off = vec3(s*fl*.05, 0., 0.);
    float sl = mkLimb(p, mix(E, W, .16) + off, mix(E, W, .92) + off, vec2(bw*.75, bw*.8), vec2(bw*(.9 + u_flare*.55), bw*(.95 + u_flare*1.1)), .02);
    mkU(sl, mkV > .84 ? .16 : (abs(mkV - .3) < .035 || abs(mkV - .5) < .035 ? .34 : 0.));                     // forearm, bound with cord and flared like a sleeve
    mkP = p;
    mkU(sdEllipsoid(p - W - fd*.045, vec3(bw*.62)), .34);                                                    // fist
  }
  if(s > 0. && u_blade > 0.){
    vec3 bd = normalize(mix(vec3(.44, -.86, .3), vec3(.3, .95, .1), raise)), e = normalize(cross(vec3(0., 0., 1.), bd));
    vec3 d = p - W - fd*.05;
    float len = u_blade*.95, bow = .11*(len + .1)*(len + .1)/max(len, .3) + .08;
    if(mkFar(sdTaper(d, -.2*bd, (len + .1)*bd, bow, bow))) return;
    float x = dot(d, bd), z = dot(d, cross(bd, e)), y = dot(d, e) - .11*x*x/max(len, .3);
    mkP = vec3(x, y, z);
    mkU(length(vec3(x - clamp(x, -.2, .06), y, z)) - .017, fract(x*22.) < .4 ? .7 : .34);                 // wrapped hilt
    mkU(max(length(vec2(y, z)) - .055, abs(x - .075) - .007), .7);                                         // guard
    float w = .026 - .006*clamp(x/len, 0., 1.);
    float bl = mkBox(vec3(x - .08 - len*.5, y, z), vec3(len*.5, w, .007), .002);
    bl = max(bl, dot(vec2(x - .08 - len, y + w), vec2(.62, .78)));                                       // slanted tip
    mkU(bl*.85, .92);
  }
}
void mkHead(vec3 h, float fl){
  if(mkFar(length(h) - .3 - .32*u_crest - fl*.06)) return;
  float ms = floor(u_mask + .5), sx = abs(h.x); vec3 m = vec3(sx, h.yz);
  mkP = h;
  mkU(sdTaper(h, vec3(0., -.17, -.02), vec3(0., -.02, -.01), .028, .03), .34);                            // neck
  mkU(sdEllipsoid(h - vec3(0., .015, -.015), vec3(.082, .1, .09)), .34);                                   // dark hood behind the mask
  vec3 f = h - vec3(0., 0., .02 + fl*.05); vec3 g = vec3(abs(f.x), f.yz);
  float cr = u_crest;
  if(ms < .5){                                                                                             // kabuto: ridged bowl, brim, neck guard, crescent
    float an = atan(h.x, h.z), up = fl*.05;
    vec3 b = h - vec3(0., .03 + up, -.01);
    mkU(max(sdEllipsoid(b, vec3(.115, .115, .13) + .003*cos(an*16.)), -b.y)*.8, .34);
    mkU(mkBox(vec3(h.x, h.y - .035 - up + 3.*h.x*h.x, h.z - .125), vec3(.085, .008, .04), .006)*.7, .16);
    float t = clamp((.04 + up - h.y)/.15, 0., 1.), row = fract(t*3.99);
    float sk = max(max(abs(length(h.xz + vec2(0., .01)) - .118 - .085*t - .014*row) - .007, abs(h.y - up + .035) - .075), h.z - .04)*.7;
    mkU(sk, row < .25 ? .34 : .16);
    float jaw = mkBox(f - vec3(0., -.05, .045), vec3(.066 + .25*min(f.y + .05, 0.), .05, .05), .03);
    float grin = max(abs(f.x) - .042, abs(f.y + .062 - f.x*f.x*7.) - .008);
    mkU(jaw*.8, grin < 0. ? .7 : .16);                                                                      // half mask, grinning
    mkU(mkBox(vec3(g.x - .036, f.y - .012 - .4*(g.x - .036), f.z - .075), vec3(.026, .008, .014), .004), .7);   // eyes
    if(cr > .02){
      float R = .17*cr; vec2 c = vec2(h.x, h.y - up - .1 - R*.8);
      float moon = max(length(c) - R, R*.93 - length(c - vec2(0., R*.32)));
      mkU(max(moon, abs(h.z - .11) - .007)*.9, .7);
    }
  } else if(ms < 1.5){                                                                                     // kitsune: a fox mask, tall ears, red marks
    float d = smin(sdEllipsoid(f - vec3(0., .015, .03), vec3(.094, .088, .06)), sdTaper(f, vec3(0., -.03, .06), vec3(0., -.066, .155), .05, .016), .04);
    vec2 ey = rot(-.5)*(g.xy - vec2(.042, .022));
    float slit = max(abs(ey.x) - .03, abs(ey.y) - .007), mark = max(abs(g.x - .062) - .004, abs(f.y + .035 - (g.x - .062)*2.) - .025);
    float dot0 = length(f.xy - vec2(0., .068)) - .013;
    mkU(d*.85, slit < 0. ? .34 : (min(mark, dot0) < 0. ? .16 : 0.));
    mkU(length(f - vec3(0., -.06, .168)) - .013, .34);
    if(cr > .02){
      vec3 e1 = vec3(.052, .075, .01), e2 = vec3(.052 + .045*cr, .09 + .2*cr, -.01);
      vec3 q = vec3(m.x, m.y, m.z*1.8 - .01);
      mkU(sdTaper(q, e1, e2, .036, .004)*.55, 0.);
      mkU(sdTaper(q - vec3(0., 0., .03), e1, mix(e1, e2, .8), .02, .002)*.55, .16);
    }
  } else if(ms < 2.5){                                                                                     // oni: a red demon, horns, tusks, a wild mane
    float d = smin(mkBox(f - vec3(0., -.01, .03), vec3(.078, .085, .05), .045), sdEllipsoid(g - vec3(.03, .04, .07), vec3(.04, .02, .025)), .02);
    d = smin(d, length(f - vec3(0., -.005, .085)) - .018, .02);
    float mouth = max(abs(f.x) - .05, abs(f.y + .055 - f.x*f.x*4.) - .012);
    mkU(d*.85, mouth < 0. ? .34 : .16);
    mkU(mkBox(vec3(g.x - .036, f.y - .018 - .4*(g.x - .036), f.z - .082), vec3(.02, .007, .01), .005), .7);
    mkU(sdTaper(g, vec3(.034, -.062, .078), vec3(.04, -.012, .1), .009, .002), 0.);
    float an = atan(h.x, -h.z);
    mkU((sdEllipsoid(h - vec3(0., .0, -.05), vec3(.13, .15, .1)) - .022*sin(an*9.)*sin(h.y*40. + 1.))*.5, .34);
    if(cr > .02){
      vec3 h1 = vec3(.05, .06, .05), h2 = h1 + vec3(.075, .06, .01)*cr, h3 = h2 + vec3(-.015, .15, -.01)*cr;
      mkU(smin(sdTaper(m, h1, h2, .024, .017), sdTaper(m, h2, h3, .017, .002), .015), .7);
    }
  } else {                                                                                                 // noh: a still white face under a tall black cap
    float d = sdEllipsoid(f - vec3(0., -.005, .03), vec3(.074, .108, .055));
    d = smin(d, sdTaper(f, vec3(0., .02, .08), vec3(0., -.018, .092), .006, .011), .02);
    float eye = max(abs(g.x - .031) - .017, abs(f.y - .012) - .0045), brow = length((g.xy - vec2(.03, .062))*vec2(.6, 1.)) - .0075;
    float lip = length((f.xy - vec2(0., -.056))*vec2(.55, 1.)) - .0085;
    mkU(d*.85, lip < 0. ? .16 : (min(eye, brow) < 0. ? .34 : 0.));
    if(cr > .02) mkU(sdTaper(vec3(h.x, h.y, h.z*.8), vec3(0., .09, -.02), vec3(0., .1 + .28*cr, -.07), .068, .045)*.85, .34);
  }
}
vec3 map(vec3 p){
  mkRes = vec3(1e9, 0., 0.); mkHit = vec3(0.); mkS = 1.;
  vec3 q = p;
  q.xz = rot(u_turn + T*floor(u_spinCycles + .5))*q.xz;
  float bb = mkBox(q - vec3(0., .3, 0.), vec3(2.2, 1.7, 1.7), 0.);
  if(bb > .3) return vec3(bb, 0., 0.);
  float G = -1.25, w = T*floor(u_walkCycles + .5), nb = floor(u_beats + .5);
  float liftA = u_stride*max(0., sin(w)), liftB = u_stride*max(0., -sin(w));
  float hipY = G + .116 + u_geta + u_legLen*cos(u_crouch) + .04*u_stride*abs(sin(w));
  float ph = fract(uPhase*nb), kick = nb > .5 ? u_cut*exp(-ph*5.)*smoothstep(0., .04, ph) : 0.;
  float fl = u_drift*(1. + .25*sin(T + 1.));                                                             // the armour breathes on and off the frame
  mkY = (q.y - G)*.3;
  float hw = .12*u_bulk + u_stance*.1;
  mkP = q;
  mkU(mkBox(q - vec3(0., hipY + .02, 0.), vec3(hw, .06, .08*u_bulk), .03), .34);                          // hips
  // upper body, leaned forward about the hips
  vec3 pu = q - vec3(0., hipY, 0.);
  pu.yz = rot(u_lean + .03*u_stride*sin(w*2.))*pu.yz;
  float cw = .2*u_chestW*u_bulk, ch = .17, cd = .13*u_bulk, wr = .13*u_bulk*(.45 + .55*u_waist);
  // the skirt: a ring of plates around the waist
  float ns = floor(u_skirt + .5);
  if(ns > .5){
    float sec = TAU/ns, an = atan(pu.x, pu.z), k = floor(an/sec + .5)*sec;
    vec2 r = rot(-k)*pu.xz;
    float R0 = wr + .03 + fl*.07, f = .12 + u_flare*.75 + .05*sin(T + k*2.) + kick*.12, tn = tan(min(sec*.5, 1.))*.9;
    mkPlate(vec3(r.x, pu.y - .12 + fl*.03, r.y - R0), f, u_skirtLen, min(R0*tn, .16), min((R0 + u_skirtLen*sin(f))*tn, .24), .8, 0.);
  }
  mkP = pu;
  mkU(sdTaper(pu, vec3(0., .02, 0.), vec3(0., .5, -.03), wr*.55, wr*.4), .34);                            // spine
  // a twisted rope belt, knotted in front
  float ra = atan(pu.x, pu.z);
  vec2 rc = vec2(length(pu.xz) - wr - .012, pu.y - .14);
  mkU((length(rc) - .032 - .007*sin(ra*14. + atan(rc.y, rc.x)*2.))*.7, .7);
  // the chest: two shells on either side of the core
  vec3 cp = pu - vec3(0., .43, 0.);
  float side = cp.x < 0. ? -1. : 1.; vec3 c2 = vec3(abs(cp.x), cp.yz);
  float tp = 1. + .28*clamp(cp.y/ch, -1., 1.), op = .012 + fl*.13;
  vec3 cl = vec3(c2.x/tp - cw*.5 - op, cp.y - cp.x*cp.x*.3, cp.z);
  mkP = cl + side*3.;
  float chest = mkBox(cl, vec3(cw*.5, ch, cd*(1. - .25*c2.x/cw)), .04)*.75;
  chest = max(chest, -(length(vec3(cp.xy - vec2(0., .02), (cp.z - cd)*.8)) - .075*u_core)*.8);           // cut round the core
  float yk = fract((cp.y + ch)/(2.*ch)*4.);
  mkU(chest, cp.y > ch*.45 ? .16 : (yk < .12 ? .34 : 0.));
  mkP = cp;
  if(u_core > .02) mkU(length(cp - vec3(0., .02, cd*.7)) - .055*u_core*(1. + .5*kick), .7);
  // the ring behind the head, with drums set around it
  vec3 hc = pu - vec3(0., .66, -cd - .16 - fl*.08);
  if(u_halo > .02){
    float R = u_halo*.72;
    if(!mkFar(max(length(hc.xy) - R - .14, abs(hc.z) - .08))){
      hc.xy = rot(T*floor(u_haloCycles + .5))*hc.xy;
      float an = atan(hc.x, -hc.y), ga = PI*(1. - u_haloGap);                                                 // the opening starts out at the top
      float th = u_haloW*(.012 + .03*(.5 + .5*sin(an*.5 + .4)));                                             // a loaded brush, running dry
      float ac = clamp(an, -ga, ga);
      vec2 on = R*vec2(sin(ac), -cos(ac));
      vec2 dd = hc.xy - on; float ring = abs(an) < ga ? abs(length(hc.xy) - R) : length(dd);
      mkP = hc;
      mkU((length(vec2(max(ring - th + .01, 0.), hc.z)) - .01)*.8, .18);
      float nd = floor(u_drums + .5);
      if(nd > .5){
        float sec = TAU/nd, k = floor(an/sec + .5)*sec, rr = min(.085, R*sin(min(sec*.5, 1.5))*.8)*(1. + .35*kick);
        vec2 c = R*vec2(sin(k), -cos(k)); float dr = length(hc.xy - c);
        mkP = vec3(hc.xy - c, hc.z);
        vec2 e = abs(vec2(dr - .012*(1. - pow(min(abs(hc.z)/.05, 1.), 2.)), hc.z)) - vec2(rr, .05);
        mkU((length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .004)*.85, dr > rr*.86 ? .7 : (dr < rr*.3 ? .16 : 0.));
      }
    }
  }
  // the scarf: a collar and two tails in the wind
  if(u_sash > .02){
    mkP = pu;
    vec3 k = pu - vec3(0., .62, -.01);
    mkU((length(vec2(length(k.xz*vec2(1., 1.1)) - .085, k.y*.8)) - .036 - .006*sin(atan(k.x, k.z)*5.))*.75, .18);
    for(int i = 0; i < 2; i++){
      if(mkFar(length(pu - vec3(-.04, .62, -.09)) - 1.1*u_sash - .3)) break;
      float fi = float(i), len = u_sash*(1. - .25*fi);
      vec3 s = pu - vec3(-.04, .62, -.09); s.xz = rot(.45 + fi*.3)*s.xz;
      float u = -s.x, v = clamp(u/len, 0., 1.), a = T*floor(u_wind + .5) - u*6.5 + fi*1.9;
      s.y += u*(.12 + fi*.3) - .13*v*sin(a); s.z += .1*v*cos(a*1. + .7);
      mkP = vec3(u, s.yz);
      mkU(mkBox(vec3(u - len*.5, s.y, s.z), vec3(len*.5, .055*(1. - .35*v) + .012*fi, .005), .004)*.55, .18);
    }
  }
  // shoulders and arms (the right hand holds the blade)
  for(int i = LOOP0; i < 2; i++){
    float s = i == 0 ? -1. : 1., raise = clamp(u_guard + kick*(u_guard > .5 ? -1. : 1.), 0., 1.);
    vec3 S = vec3(s*(cw*1.28 + .04 + fl*.03), .54, 0.);
    float sw = -s*.35*u_stride*sin(w);
    float ua = s > 0. ? mix(.15, 1.25, raise) : .1 + sw, fa = s > 0. ? mix(.5, 2.75, raise) : ua + .45;
    mkArm(pu, s, S, ua, fa, s > 0. ? .5 : .35, raise, fl);
    if(u_shoulder > .02){
      float so = u_shoulder;
      vec3 l = vec3(pu.z, pu.y - .6 - fl*.06, s*(pu.x - S.x) + .02 - fl*.1);
      mkP = l;
      mkPlate(l, .42 + .25*u_flare + (s > 0. ? raise*.5 : 0.) + .04*sin(T + s), .3*so, .1*so, .135*so, 1.1, .16);
    }
  }
  for(int i = LOOP0; i < 2; i++) mkLeg(q, i == 0 ? -1. : 1., hipY, i == 0 ? liftA : liftB, fl);
  // the scabbard, slung at the left hip
  if(u_blade > 0.){
    mkP = pu;
    vec3 a = vec3(-wr - .04, .16, .12), b = a + vec3(-.28, -.2, -.62)*(.3 + .6*u_blade);
    mkU(sdTaper(pu, a, b, .022, .017), .34);
    mkU(sdTaper(pu, a, mix(a, b, .06), .027, .027), .7);
  }
  vec3 hp = pu - vec3(0., .43 + ch + .215 + fl*.05, .01);
  hp.xz = rot(u_look*sin(T*floor(u_lookCycles + .5)))*hp.xz;
  mkS = 1.18; mkHead(hp/mkS, fl); mkS = 1.;
  // cracks in the armour, mended with gold
  if(u_seams > 0. && mkRes.z < .17 && mkRes.x < .02){
    vec3 c = mkHit*5.;
    c += .35*sin(c.yzx*2.3 + 1.7) + .16*sin(c.zxy*5.1);
    vec3 e = abs(fract(c*vec3(.63, .41, .53) + vec3(.13, .37, .71) + c.yzx*.31) - .5);
    if(min(e.x, e.y) < u_seams*.045) mkRes.z = .7;
  }
  return mkRes;
}
// probes: how open the surface is, from two steps out along the normal, then its slope from a small step and a wider one.
// Edges are where the wider slope falls off: 0 on flat faces, towards 1 on corners and creases
#define PROBES 10
float mkOpen = 0.; vec3 mkWide = vec3(0.), mkNear = vec3(0.);
vec3 mkTet(int k){ k &= 3; return k == 0 ? vec3(1., -1., -1.) : k == 1 ? vec3(-1., -1., 1.) : k == 2 ? vec3(-1., 1., -1.) : vec3(1.); }
int probeCount(bool hit){ return u_ink > 0. ? 10 : 2; }
vec3 probeAt(int k, vec3 p, vec3 n, vec3 rd, bool hit){ return p + (k < 2 ? n*(k == 0 ? .05 : .14) : mkTet(k)*(k < 6 ? .0055 : .0012)); }
void probeTake(inout int k, float d, bool hit){
  if(k < 2) mkOpen += .5*clamp(d/(k == 0 ? .04 : .1), 0., 1.); else if(k < 6) mkWide += mkTet(k)*d; else mkNear += mkTet(k)*d;
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float fr = 1. - clamp(dot(n, -rd), 0., 1.), cyc = uPhase*uPalCycles;
  if(u_panels > 0.) cyc += .17*step(.5, fract(m.y/.3*u_panels));                                         // bands of the next colour up the figure
  vec3 L = normalize(vec3(.5, .8, .6));
  float dif = clamp(dot(n, L), 0., 1.), sp = pow(clamp(dot(reflect(rd, n), L), 0., 1.), 24.);
  float ao = mix(1., mkOpen, uAO);
  vec3 soft = pal((fr*uFres + m.y*uCoord + m.z*uIdMix)*uPalScale + cyc);
  soft = soft*mix(1., .4 + .6*dif, uLight)*ao + uSpec*sp;
  if(u_ink <= 0.) return soft;
  // woodblock: each part one flat colour with a shadow block, hard highlights and inked edges
  vec3 flat0 = pal((m.y*uCoord + m.z*uIdMix)*uPalScale + cyc);
  float lit = smoothstep(.3, .33, dot(n, normalize(vec3(.3, .75, .85)))*ao + .1);
  vec3 wb = flat0*mix(1., mix(.5, 1.04, lit), .35 + .65*uLight) + uSpec*smoothstep(.45, .5, sp);
  float line = smoothstep(.1, .22, 1. - min(length(mkWide)/.0055/max(length(mkNear)/.0012, .01), 1.)) + smoothstep(.74, .84, fr);
  wb = mix(wb, wb*.1, clamp(line, 0., 1.)*.9);
  return mix(soft, wb, u_ink);
}`
};
