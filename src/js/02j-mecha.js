/* Mecha: a raymarched 3D robot in the style of 1980s anime mecha, built and coloured like Flower (one
   figure, default facing-ratio shading, a palette step per part). Blocky armour on a dark frame: a chest
   with intake vents and a canopy, big calves, shoulder armour that can open into missile hatches, a gun
   pod, swing wings and back thrusters with flames, and one of four heads (visor, crest, horns, mono-eye).
   Parts: armour 0, second armour .15, frame .33, lights and flames .66, weapon .9.
   Seamless: the march, the head's look and the spin run in whole cycles per loop; shots land on whole
   beats; the flames flicker 17 times a loop. */
SCENES.mecha = {
  name:'Mecha', kind:'3d', steps:200, step:.7,
  cam:{dist:4.3, fov:2.2, target:[0,-.3,0]},
  params:[
    ['bulk','Armour bulk',.6,1.6,.01,1], ['chestW','Chest width',.6,1.6,.01,1], ['waist','Waist',.4,1.4,.01,.8],
    ['legLen','Leg length',.6,1.6,.01,1.05], ['armLen','Arm length',.5,1.6,.01,1], ['shoulder','Shoulder armour',.4,2.2,.01,1],
    ['headStyle','Head: visor · crest · horns · mono-eye',0,3,1,0,I], ['antennae','Antennae',0,4,1,2,I], ['canopy','Chest canopy',0,1.5,.01,.8],
    ['pods','Missile pods on the shoulders',0,1,1,0,B], ['podCells','Missile hatches across',2,6,1,3,I],
    ['gun','Gun pod',0,1.6,.01,1], ['wings','Wing span',0,1.6,.01,.6], ['wingSweep','Wing sweep',0,1,.01,.6],
    ['thrusters','Back thrusters',0,4,1,2,I], ['thrust','Thruster flame',0,1.2,.01,.3],
    ['crouch','Crouch',0,.9,.01,.25], ['stance','Stance width',0,1,.01,.3], ['lean','Lean',-.4,.6,.01,.08], ['aim','Aim the gun',0,1,.01,.7], ['turn','Turn',-3.14,3.14,.01,.5],
    ['walkCycles','Steps / loop',0,8,1,2,I], ['stride','Step height',0,.8,.01,.35], ['look','Head look',0,1.2,.01,.4], ['lookCycles','Head look cycles / loop',0,6,1,1,I],
    ['spinCycles','Spin cycles / loop',-4,4,1,0,I], ['recoil','Gun recoil',0,1,.01,.6], ['beats','Shots / loop',0,16,1,4,I],
    ['panels','Colour bands',0,8,.01,1.5],
  ],
  groups:{headStyle:'Details', antennae:'Details', canopy:'Details', pods:'Details', podCells:'Details', gun:'Details', wings:'Details', wingSweep:'Details',
    thrusters:'Details', thrust:'Details', crouch:'Layout', stance:'Layout', lean:'Layout', aim:'Layout', turn:'Layout', recoil:'Beat', beats:'Beat'},
  glsl: `
float mkBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
// armour hung along a -> b and hinged about x: half width w.x across, half depth w.y front to back, tapering from w0 at a to w1 at b
float mkLimb(vec3 p, vec3 a, vec3 b, vec2 w0, vec2 w1, float r){
  vec3 ax = b - a; float L = max(length(ax), 1e-3); ax /= L;
  vec3 fw = normalize(cross(vec3(1., 0., 0.), ax));
  vec3 d = p - a; float t = dot(d, ax);
  vec2 w = mix(w0, w1, clamp(t/L, 0., 1.));
  return mkBox(vec3(d.x, t - L*.5, dot(d, fw)), vec3(w.x, L*.5, w.y), r);
}
vec3 mkRes; float mkY;
void mkU(float d, float id){ if(d < mkRes.x) mkRes = vec3(d, mkY, id); }
void mkLeg(vec3 p, float s, float hipY, float lift){
  float L = u_legLen*.5, c = u_crouch, bw = .1*u_bulk;
  vec3 H = vec3(s*(.15*u_bulk + u_stance*.25), hipY, 0.);
  float a1 = c + lift, a2 = a1 - 2.*c - 1.6*lift;
  vec3 K = H + L*vec3(s*u_stance*.15, -cos(a1), sin(a1));
  vec3 A = K + L*vec3(s*u_stance*.1, -cos(a2), sin(a2));
  mkU(mkLimb(p, H, K, vec2(bw*1.1, bw*1.2), vec2(bw*.9, bw), .025), 0.);                                   // thigh
  mkU(length(p - K) - bw*.9, .33);                                                                        // knee
  mkU(mkLimb(p, K, A + vec3(0., .04, 0.), vec2(bw*1.1, bw*1.2), vec2(bw*1.6, bw*1.7), .035), .15);       // shin: a big calf
  vec3 fp = p - (A + vec3(0., -.06, .06)); fp.yz = rot(-lift*.5)*fp.yz;
  mkU(mkBox(fp, vec3(bw*1.4, .06, bw*2.5), .025), .33);                                                  // foot
}
void mkArm(vec3 p, float s, vec3 S, float ua, float fa, float gun, float kick){
  float L = u_armLen*.45, bw = .08*u_bulk;
  vec3 E = S + L*vec3(s*.05, -cos(ua), sin(ua));
  vec3 W = E + L*1.05*vec3(0., -cos(fa), sin(fa)), fd = normalize(W - E);
  mkU(mkLimb(p, S, E, vec2(bw*.8), vec2(bw*.75), .02), .33);                                            // upper arm (frame)
  mkU(length(p - E) - bw*.85, .33);                                                                       // elbow
  mkU(mkLimb(p, E, W, vec2(bw*1.1, bw*1.15), vec2(bw*1.4, bw*1.45), .03), 0.);                          // forearm armour
  mkU(mkLimb(p, W - fd*.01, W + fd*.11, vec2(bw*.9), vec2(bw*.85), .03), .33);                          // fist
  if(gun > .5 && u_gun > 0.){
    vec3 g0 = W - fd*.12 + vec3(s*bw*.9, 0., 0.), g1 = g0 + fd*(.12 + u_gun*.32);
    mkU(mkLimb(p, g0, g1, vec2(.045, .075), vec2(.04, .065), .015), .9);                                 // gun pod
    vec3 mz = g1 + fd*u_gun*.14;
    mkU(sdTaper(p, g1, mz, .022, .018), .9);                                                              // barrel
    if(kick > .02) mkU(sdEllipsoid(p - mz - fd*.08*kick, vec3(.07, .07, .07)*kick + fd*fd*.1*kick), .66); // muzzle flash
  }
}
vec3 map(vec3 p){
  mkRes = vec3(1e9, 0., 0.);
  vec3 q = p;
  q.xz = rot(u_turn + T*floor(u_spinCycles + .5))*q.xz;
  float bb = mkBox(q - vec3(0., -.3, 0.), vec3(1.7, 1.2, 1.5), 0.);
  if(bb > .3) return vec3(bb, 0., 0.);
  float G = -1.25, w = T*floor(u_walkCycles + .5);
  float liftA = u_stride*max(0., sin(w)), liftB = u_stride*max(0., -sin(w));
  float hipY = G + .115 + u_legLen*cos(u_crouch) + .04*u_stride*abs(sin(w));
  float nb = floor(u_beats + .5);
  float kick = nb > .5 ? u_recoil*exp(-fract(uPhase*nb)*8.) : 0.;
  mkY = (q.y - G)*.3 + (u_panels > 0. ? .3*step(.5, fract(q.y*u_panels)) : 0.);
  mkLeg(q, -1., hipY, liftA);
  mkLeg(q, 1., hipY, liftB);
  float hw = .15*u_bulk + u_stance*.22;
  mkU(mkBox(q - vec3(0., hipY + .02, 0.), vec3(hw, .08, .12*u_bulk), .03), 0.);                           // pelvis
  mkU(mkBox(vec3(abs(q.x) - hw - .03, q.y - hipY + .03, q.z), vec3(.035, .1, .1*u_bulk), .015), .15);      // hip skirt armour
  mkU(mkBox(q - vec3(0., hipY - .05, .12*u_bulk), vec3(.07*u_bulk, .07, .02), .015), .15);                 // codpiece plate
  // upper body, leaned forward about the hips
  vec3 pu = q - vec3(0., hipY, 0.);
  pu.yz = rot(u_lean + .03*u_stride*sin(w*2.))*pu.yz;
  float cw = .19*u_chestW*u_bulk, ch = .17, cd = .15*u_bulk;
  mkU(mkBox(pu - vec3(0., .19, 0.), vec3(cw*u_waist*.7, .09, cd*.7), .03), .33);                          // waist
  vec3 cp = pu - vec3(0., .42, 0.);
  float tp = 1. + .2*clamp(cp.y/ch, -1., 1.);                                                             // chest widens to the top
  float chest = mkBox(vec3(cp.x/tp, cp.y, cp.z), vec3(cw, ch, cd), .035)*.85;
  chest = max(chest, -mkBox(vec3(abs(cp.x) - cw*.55, cp.y + .03, cp.z - cd), vec3(cw*.22, ch*.42, .03), .01));   // intake vents
  mkU(chest, 0.);
  if(u_canopy > 0.) mkU(sdEllipsoid(cp - vec3(0., ch*.3, cd*.92), vec3(.09, .06, .06)*u_canopy), .66);
  // backpack, thrusters and their flames
  vec3 bp = pu - vec3(0., .45, -cd - .08);
  mkU(mkBox(bp, vec3(cw*.75, .16, .09), .03), .15);
  float nt = floor(u_thrusters + .5);
  for(int i = 0; i < 4; i++){
    if(float(i) >= nt) break;
    float x = (float(i) - (nt - 1.)*.5)*.12*u_bulk;
    vec3 n0 = vec3(x, .29, -cd - .11), n1 = n0 + vec3(0., -.1, -.03);
    mkU(sdTaper(pu, n0, n1, .035, .05), .33);
    if(u_thrust > 0.){
      float fl = u_thrust*.5*(1. + .2*sin(T*17. + float(i)*2.1));
      mkU(sdEllipsoid(pu - n1 - vec3(0., -fl*.5, -fl*.12), vec3(.045, fl*.5 + .01, .045)), .66);
    }
  }
  // swing wings from the top of the backpack
  if(u_wings > 0.){
    for(int i = 0; i < 2; i++){
      float s = i == 0 ? -1. : 1.;
      vec3 wp = pu - vec3(s*cw*.6, .55, -cd - .12);
      wp.x *= s;
      wp.xy = rot(-.75)*wp.xy;                                                                          // raised in a V, like fins on the backpack
      wp.xz = rot(-u_wingSweep)*wp.xz;                                                                   // swept back about the root
      float span = u_wings*.9, chord = .3*(1. - .55*clamp(wp.x/span, 0., 1.));
      mkU(mkBox(wp - vec3(span*.5, 0., -chord*.5), vec3(span*.5, .012, chord*.5), .006)*.8, .15);
    }
  }
  // shoulders and arms (the right arm holds the gun)
  for(int i = 0; i < 2; i++){
    float s = i == 0 ? -1. : 1.;
    vec3 S = vec3(s*(cw*1.2 + .07), .52, 0.);
    vec3 sp = pu - (S + vec3(s*.06*u_shoulder, .05, 0.));
    vec3 hb = u_shoulder*vec3(.13, .12, .15);
    float sd = mkBox(sp, hb, .03);
    if(u_pods > .5){                                                                                      // missile hatches on the front face
      float n = floor(u_podCells + .5);
      vec2 g = (sp.xy + hb.xy)/(2.*hb.xy)*n, c = (fract(g) - .5)*2.*hb.xy/n;
      float hole = length(c) - .32*min(2.*hb.x, 2.*hb.y)/n;
      if(g.x > 0. && g.y > 0. && g.x < n && g.y < n) sd = max(sd, -max(hole, hb.z - .03 - sp.z));
    }
    mkU(sd, .15);
    float sw = -s*.3*u_stride*sin(w), gun = s > 0. ? 1. : 0.;
    float ua = gun > .5 ? mix(.12, 1.25, u_aim) - kick*.25 : .12 + sw;
    float fa = gun > .5 ? mix(ua + .35, 1.57, u_aim) + kick*.45 : ua + .35;
    mkArm(pu, s, S, ua, fa, gun, kick);
  }
  // head
  vec3 hp = pu - vec3(0., .42 + ch + .05, 0.);
  hp.xz = rot(u_look*sin(T*floor(u_lookCycles + .5)))*hp.xz;
  mkU(sdTaper(hp, vec3(0., -.06, 0.), vec3(0., .02, 0.), .04, .035), .33);                               // neck
  vec3 h = hp - vec3(0., .08, .01);
  float hs = floor(u_headStyle + .5);
  if(hs < 2.5){
    mkU(mkBox(h, vec3(.075, .07, .085), .03), .15);
    mkU(mkBox(h - vec3(0., .01, .08), vec3(.06, .014, .012), .008), .66);                                 // visor
    if(hs > .5 && hs < 1.5) mkU(mkBox(h - vec3(0., .09, -.01), vec3(.012, .05, .09), .01), .15);          // crest
    if(hs > 1.5){                                                                                         // horns
      vec3 hh = vec3(abs(h.x), h.yz);
      mkU(sdTaper(hh, vec3(.05, .05, .05), vec3(.14, .2, .02), .02, .004), .66);
    }
  } else {                                                                                                // mono-eye dome
    mkU(sdEllipsoid(h - vec3(0., .01, 0.), vec3(.1, .085, .1)), .15);
    mkU(max(sdEllipsoid(h - vec3(0., .01, 0.), vec3(.103, .088, .103)), abs(h.y - .005) - .018), .33);   // eye slit
    float ea = .5*sin(T*floor(u_lookCycles + .5)*2.);
    mkU(length(h - vec3(.085*sin(ea), .005, .085*cos(ea))) - .022, .66);
  }
  float na = floor(u_antennae + .5);
  for(int i = 0; i < 4; i++){
    if(float(i) >= na) break;
    float s = mod(float(i), 2.) < .5 ? -1. : 1., k = floor(float(i)*.5);
    vec3 a = vec3(s*.06, .12, -.03 - k*.04);
    mkU(sdTaper(h, a, a + vec3(s*(.05 + k*.05), .2 - k*.05, -.08), .008, .003), .33);
  }
  return mkRes;
}`
};
