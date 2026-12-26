/* Guardian: a raymarched face that fills the frame, mirrored left to right: glass eyes in deep sockets, a brow, a beak,
   trunk, tusks, grin or breathing mask, side lamps and a mane of blades behind, all in glossy painted shells.
   One half is modelled and mirrored. The shells join smoothly but keep their own colour, like moulded vinyl.
   A face is its sliders, nudged by its face number; the look morphs from face A to face B and back.
   Parts: main 0, second .175, accent .35, dark .526, iris .702, ivory .877.
   Seamless: morph, breath, gaze and sway run in whole cycles per loop, and blinks and bites land on whole beats. */
SCENES.guardian = {
  name:'Guardian', kind:'3d', steps:150, step:.8,
  cam:{dist:5, fov:4.05, target:[0,0,0]},
  params:[
    ['eyes','Eyes: one · two · three · four',1,4,1,2,I], ['muzzle','Mouth: beak · trunk · tusks · grin · breathing mask',0,4,1,0,I], ['crown','Crown: none · horns · crest · ears',0,3,1,1,I], ['face','Face number',0,99,1,7,I],
    ['faces','Faces in the chain: A, B, then more by number',2,4,1,2,I], ['changes','Times round the faces / loop',0,4,1,0,I], ['change','How it changes: melt · wave · retract · turning slabs',0,3,1,0,I], ['hold','Time held on each face',0,.9,.01,.45],
    ['morph','Blend by hand into face B',0,1,.01,0], ['eyesB','Face B eyes: one · two · three · four',1,4,1,2,I], ['muzzleB','Face B mouth: beak · trunk · tusks · grin · breathing mask',0,4,1,3,I], ['crownB','Face B crown: none · horns · crest · ears',0,3,1,2,I], ['faceB','Face B number',0,99,1,23,I],
    ['headW','Head width',.6,1.6,.01,1], ['headH','Head height',.6,1.6,.01,1], ['vary','Face number changes the shape',0,1.5,.01,.8], ['hard','Soft to armoured',0,1,.01,.45], ['join','Smooth joins',0,1,.01,.5],
    ['eyeSize','Eye size',.5,1.7,.01,1], ['eyeSep','Eye spacing',.6,1.6,.01,1], ['eyeY','Eye height',-.4,.5,.01,.1], ['rim','Eye rims',0,2,.01,1], ['lids','Heavy lids',0,.9,.01,.3], ['mood','Mood: sad · angry',-1,1,.01,.45], ['brow','Brow',0,2,.01,1],
    ['cheek','Cheeks',0,2,.01,1], ['muzzleSize','Mouth size',.5,1.7,.01,1], ['jaw','Mouth open',0,1,.01,.35], ['crownSize','Crown size',.4,2,.01,1],
    ['mane','Mane rings',0,3,1,2,I], ['blades','Blades per ring',8,40,1,18,I], ['bladeLen','Blade length',.3,1.6,.01,.8], ['pods','Side lamps',0,2,1,1,I],
    ['pupil','Pupil size',.1,.9,.01,.42], ['look','Gaze',0,1,.01,.5], ['lookCycles','Gaze cycles / loop',0,6,1,1,I], ['blinks','Blinks / loop',0,8,1,2,I],
    ['open','Open the head',0,1,.01,0], ['opens','Openings / loop (0: held open)',0,8,1,1,I], ['twist','Twist',-1,1,.01,0], ['twistCycles','Twist cycles / loop',1,6,1,1,I], ['squash','Squash on the beat',0,1,.01,0],
    ['breath','Breathing',0,1,.01,.4], ['breathCycles','Breaths / loop',1,8,1,2,I], ['sway','Head sway',0,1,.01,.35], ['swayCycles','Sway cycles / loop',1,4,1,1,I],
    ['bite','Bite',0,1,.01,0], ['beats','Bites / loop',1,16,1,4,I], ['ruffle','Mane ruffle',0,1,.01,.4],
    ['seams','Seams',0,1,.01,.55], ['folds','Folds',0,1,.01,.35], ['vents','Vents',0,1,.01,.4], ['bolts','Bolts',0,1,.01,.6], ['pattern','Paint: plain · spots · stripes · veins',0,3,1,1,I], ['patternAmt','Paint amount',0,1,.01,.4],
    ['lacquer','Lacquer',0,1.5,.01,1], ['sub','Light through the skin',0,1,.01,.35], ['rimLight','Coloured rim light',0,2,.01,.9], ['eyeGlow','Eye glow',0,2,.01,.15], ['deep','Dark hollows',0,1.5,.01,1],
  ],
  groups:{eyes:'Layout', muzzle:'Layout', crown:'Layout', face:'Layout', mane:'Layout', blades:'Layout', pods:'Layout',
    faces:'Transform', changes:'Transform', change:'Transform', hold:'Transform', morph:'Transform', eyesB:'Transform', open:'Transform', opens:'Transform', twist:'Transform', twistCycles:'Transform', squash:'Beat', muzzleB:'Transform', crownB:'Transform', faceB:'Transform', look:'Animation', breath:'Animation', sway:'Animation', ruffle:'Animation', bite:'Beat', beats:'Beat',
    headW:'Shape', headH:'Shape', vary:'Shape', hard:'Shape', join:'Shape', eyeSize:'Shape', eyeSep:'Shape', eyeY:'Shape', rim:'Shape', lids:'Shape', mood:'Shape', brow:'Shape', cheek:'Shape', muzzleSize:'Shape', jaw:'Shape', crownSize:'Shape', bladeLen:'Shape', pupil:'Shape',
    seams:'Details', bolts:'Details', folds:'Details', vents:'Details', pattern:'Details', patternAmt:'Details',
    lacquer:'Colour & shading', sub:'Colour & shading', rimLight:'Colour & shading', eyeGlow:'Colour & shading', deep:'Colour & shading'},
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW
#define NEPS .0014
float gGlowD = 1e9;
vec3 gR;                       // distance, coordinate, id of the nearest part so far
vec3 gEye; float gEyeR = 0.;   // on an eye: the point from its centre, turned with the gaze, and its radius
vec3 gQ; float gSide, gK, gW, gBite;
float gV[8];                   // this face's own proportions, -1 to 1
/* Changing face. The chain is face A, face B, then up to two more worked out from face B's number. gGo runs 0 to 1 while
   one face becomes the next; each way of changing turns it into gW, how far this point has got:
   melt: everywhere at once. wave: a glowing front spreads from the middle. retract: parts fold away, swap and come
   back out. slabs: the head is cut into slabs that each make a full turn and come round as the next face. */
bool gReady = false, gMove = false, gLit = false;   // gLit: shading now, so distances are the true ones
 int gHow, gMa, gMb, gCa, gCb; float gGo, gForm, gTuck, gOpen, gCut, gFront, gEa, gEb, gSq, gVa[8], gVb[8];
float slabGo(float j){ return smoothstep(0., 1., clamp(gGo*1.7 - j*.14, 0., 1.)); }
void faceOf(int k, out float seed, out int m, out int c, out float e){
  int B = int(u_faceB + .5);
  if(k == 0){ seed = floor(u_face + .5); m = int(u_muzzle + .5); c = int(u_crown + .5); e = floor(u_eyes + .5); }
  else { seed = float(B + (k - 1)*31); m = (int(u_muzzleB + .5) + (k - 1)*2) % 5; c = (int(u_crownB + .5) + k - 1) % 4; e = float(1 + (int(u_eyesB + .5) - 1 + (k - 1)*(1 + B % 3)) % 4); }
}
void setup(){
  int n = int(u_faces + .5), k = 0; float ch = floor(u_changes + .5);
  gHow = int(u_change + .5); gGo = clamp(u_morph, 0., 1.);
  if(ch > .5){ float s = fract(uPhase*ch)*float(n); k = min(int(s), n - 1); gGo = clamp((fract(s) - u_hold)/(1. - u_hold), 0., 1.); }
  if(gGo > .9995){ k = (k + 1) % n; gGo = 0.; }
  float sa, sb; faceOf(k, sa, gMa, gCa, gEa); faceOf((k + 1) % n, sb, gMb, gCb, gEb);
  for(int i = 0; i < 8; i++){ gVa[i] = u_vary*(2.*hash11(sa*7.13 + float(i)*3.7) - 1.); gVb[i] = u_vary*(2.*hash11(sb*7.13 + float(i)*3.7) - 1.); }
  gMove = gGo > .0005; gW = 0.; gTuck = 0.;
  float x = smoothstep(0., 1., gGo);
  if(gHow == 0) gW = x;
  gFront = -.2 + 2.9*x;
  gForm = smoothstep(.3, .7, gGo);
  if(gHow == 2){ gW = step(.5, gGo); gTuck = gMove ? smoothstep(0., .42, .5 - abs(gGo - .5)) : 0.; }
  float f = fract(uPhase*floor(u_beats + .5)); gBite = exp(-f*5.)*smoothstep(0., .04, f);
  gSq = u_squash*.34*exp(-f*4.)*cos(f*16.)*smoothstep(1., .7, f)*smoothstep(0., .03, f);
  float o = floor(u_opens + .5); gOpen = u_open*(o < .5 ? 1. : smoothstep(.25, .75, .5 - .5*cos(T*o)));
  gReady = true;
}
void hard(float d, float id){ if(d < gR.x) gR = vec3(d, 0., id); }
void soft(float d, float id, float k){ k *= gK; float o = gR.x; gR.x = k > .001 ? smin(o, d, k) : min(o, d); if(d < o) gR.z = id; }
void carve(float d, float k){ float h = clamp(.5 - .5*(gR.x + d)/k, 0., 1.); gR.x = mix(gR.x, -d, h) + k*h*(1. - h); if(-d > gR.x - k*.35) gR.z = .526; }
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
// round at 0, a block with cut corners at 1
float shell(vec3 p, vec3 b){
  float e = sdEllipsoid(p, b); if(u_hard < .01) return e;
  float m = min(b.x, min(b.y, b.z)); vec3 q = abs(p) - b*.92;
  float c = max(box(p, b*.92, m*.25), (max(q.x + q.y, max(q.y + q.z, q.x + q.z)) + m*.55)*.7071);
  return mix(e, c, u_hard*.75);
}
// a horn or tusk: part of a ring in the plane of x and y, a0 to a1, thinning from r0 to r1
float curl(vec3 p, float R, float a0, float a1, float r0, float r1){
  float a = atan(p.y, p.x), mid = (a0 + a1)*.5; a = mod(a - mid + PI, TAU) - PI + mid;
  float t = clamp((a - a0)/(a1 - a0), 0., 1.), c = mix(a0, a1, t);
  return (length(p - R*vec3(cos(c), sin(c), 0.)) - mix(r0, r1, t))*.85;
}
/* the mouths. p is from the middle of the mouth, x already mirrored */
void mouth(vec3 p, int k, float open){
  float s = u_muzzleSize*(1. + .18*gV[4])*(1. - .6*gTuck);
  if(length(p - (k == 1 ? vec3(0., -.35, .1) : vec3(0.))) - (k == 1 ? 1. : .85)*s > gR.x) return;           // too far off to matter
  p /= s; float R0 = gR.x, id0 = gR.z; vec3 keep = gR; gR.x /= s;
  if(k == 0){                                                                                              // beak: a hooked upper half over a smaller lower one
    vec3 q = p; q.x *= .86;
    float up = sdTaper(q, vec3(0., .2, -.02), vec3(0., .1, .3), .2, .16);
    up = smin(up, sdTaper(q, vec3(0., .1, .3), vec3(0., -.17, .42), .16, .055), .06);
    up = smin(up, sdTaper(q, vec3(0., -.17, .42), vec3(0., -.33, .36), .055, .006), .03);
    up = smin(up, sdTaper(q, vec3(.0, .3, .1), vec3(0., .1, .47), .03, .03), .06);                          // the ridge
    up = max(up, -(length(vec2(q.y + .3, q.z - .02)) - .235));                                              // cut away underneath
    float lo = sdTaper(q, vec3(0., -.1 - open*.1, 0.), vec3(0., -.17 - open*.2, .27), .15, .03);
    lo = max(lo, -(length(q - vec3(0., .02 - open*.1, .2)) - .15));
    soft(sdEllipsoid(p - vec3(0., .02, -.05), vec3(.32, .27 + open*.05, .12)), .175, .06);
    hard(sdEllipsoid(p - vec3(0., -.08 - open*.05, .03), vec3(.17, .1 + open*.08, .14)), .526);
    hard(lo*.8, .35); hard(up*.8, .877);
    hard(length((vec3(abs(q.x) - .115, q.y - .17, q.z - .24))/vec3(1., .7, 1.)) - .026, .526);
  } else if(k == 1){                                                                                       // trunk: a ribbed chain that swings
    vec3 a = vec3(0., .12, -.04); float r = .2, d = 1e9;
    float sw = u_look*.14*sin(T*max(1., floor(u_lookCycles + .5)))*gSide;
    for(int i = 0; i < 5; i++){
      float f = float(i); vec3 b = a + vec3(sw*f*.35, -.2, .16 - f*.05 - (i > 2 ? .06 : 0.)); float r1 = r*.83;
      float t = clamp(dot(p - a, b - a)/dot(b - a, b - a), 0., 1.);
      d = smin(d, sdTaper(p, a, b, r, r1) - .006*sin(t*TAU*2.), .03); a = b; r = r1;
    }
    soft(d*.85, 0., .1);
    hard(sdEllipsoid(p - a - vec3(0., -.02, .02), vec3(r*1.25, r*.6, r*1.25)), .35);
    vec3 t = p - vec3(.3, -.08, .06); t = vec3(t.z, t.y, t.x - .1*t.z);
    hard(curl(t - vec3(.0, .3, 0.), .32, -1.7, -.25, .062, .008), .877);
  } else if(k == 2){                                                                                       // tusks: a heavy lower jaw with two pairs
    soft(shell(p - vec3(0., .06, .04), vec3(.34, .19, .26)), .175, .08);
    float y = -.17 - open*.16;
    hard(sdEllipsoid(p - vec3(0., -.1 - open*.06, .1), vec3(.33, .06 + open*.12, .2)), .526);
    soft(shell(p - vec3(0., y - .06, .02), vec3(.42, .13, .3)), 0., .06);
    vec3 t = p - vec3(.31, y + .02, .19); t.xz = rot(.45)*t.xz;                                              // rooted in the lower jaw, sweeping out and up
    hard(curl(t - vec3(0., .21, 0.), .21, -1.85, .35, .068, .008), .877);
    hard(length(vec2(length(t.yz) - .062, t.x + .02)) - .018, .35);
    vec3 e = p - vec3(.11, -.06, .27);
    hard(sdTaper(e, vec3(0., .02, 0.), vec3(0., -.12, .03), .035, .006), .877);
    hard(length((p - vec3(.09, .13, .28))/vec3(1., .6, 1.)) - .035, .526);
  } else if(k == 3){                                                                                       // grin: lips round two rows of teeth
    vec3 q = p; q.y += .1 - .42*q.x*q.x*(1. + .4*gV[5]); float h = .06 + .15*open, w = .44, zc = .17 - .42*min(q.x*q.x, .3);
    float in2 = length(vec2(max(q.x - w + h, 0.), q.y)) - h, z = q.z - zc;
    soft((length(vec2(max(abs(in2 - .1) - .03, 0.), z)) - .082)*.8, 0., .05);
    hard(max(in2 - .03, abs(z + .16) - .09)*.8, .526);
    float n = .1, id = clamp(floor(q.x/n), 0., floor(w/n)), sz = .6 + .4*hash11(id*3.1 + floor(u_face + .5)), up = step(0., q.y);
    vec3 t = vec3(q.x - (id + .5)*n, abs(q.y) - h - .02, z + .02); t.x *= 1. + .5*clamp(-t.y*4., -.2, 1.)*(1. - .5*u_hard);
    hard(box(t, vec3(n*.46, .03 + .09*sz*(.45 + .55*open)*mix(.7, 1., up), .04), .022)*.75, .877);
    if(open > .5) soft(sdEllipsoid(q - vec3(0., -h*.9, zc - .06), vec3(.24, h*.5, .12)), .35, .02);         // tongue
    soft(sdEllipsoid(p - vec3(0., .2, .12), vec3(.12, .09, .12)), 0., .08);
  } else {                                                                                                 // breathing mask: a dome, a grille and two canisters
    soft(shell(p - vec3(0., 0., 0.), vec3(.34, .3, .26)), .175, .03);
    float r = length(p.xy), a = floor(r/.045 + .5)*.045;
    hard(max(max(r - .17, abs(p.z - .24) - .05), -max(.012 - abs(r - a), .26 - p.z)), .526);
    hard(length(vec2(r - .18, p.z - .25)) - .028, .35);
    vec3 e = p - vec3(.36, -.1, .12); e.xz = rot(-.6)*e.xz; e.yz = rot(.25)*e.yz;
    float er = length(e.xy);
    hard(max(er - .13, abs(e.z - .08) - .11) - .012, 0.);
    hard(max(er - .1, abs(e.z - .2) - .015), .877);
    hard(length(vec2(er - .13, e.z - .08)) - .016, .526);
  }
  gR.x *= s; if(gR.x >= keep.x && gR.z == id0) gR = keep;
}
void crown(vec3 p, int k){
  float s = u_crownSize*(1. + .2*gV[6]);
  if(.2 - p.y > gR.x) return;
  if(k == 1){                                                                                              // horns, sweeping out and up
    vec3 q = (p - vec3(.42, .62, -.12))/s; q.xz = rot(.35)*q.xz;
    hard(curl(q - vec3(.05, .42, 0.), .42, -1.75, .55 + .5*gV[3], .125, .008)*s, .877);
    hard((length(vec2(length(q.yz) - .125, q.x + .02)) - .035)*s, .35);
  } else if(k == 2){                                                                                       // crest: blades fanned over the skull
    vec3 q = (p - vec3(0., .45, -.1))/s; float a = atan(q.x, q.y), n = .32, id = clamp(floor(a/n + .5), 0., 3.);
    for(int i = 0; i < 2; i++){
      float j = clamp(id + float(i), 0., 3.), L = .72 - .11*j; vec3 e = q; e.xy = rot(j*n)*e.xy;
      hard(sdEllipsoid(e - vec3(0., .3 + L*.42, -.05*j), vec3(.085, L*.6, .15 - .02*j))*s*.8, mod(j, 2.) < .5 ? .35 : .175);
    }
  } else if(k == 3){                                                                                       // ears: hollow cups
    vec3 q = (p - vec3(.55, .72, -.12))/s; q.xy = rot(.38 + .25*gV[3])*q.xy;
    float d = sdEllipsoid(q - vec3(0., .18, 0.), vec3(.2, .42, .13));
    float in3 = sdEllipsoid(q - vec3(0., .16, .1), vec3(.135, .33, .12));
    if(max(d, -in3)*s < gR.x) gR = vec3(max(d, -in3)*s*.85, 0., in3 < .012 ? .35 : 0.);
  }
}
void eyeAt(vec3 p, vec3 c, float r, float tilt, float n){
  vec3 q = p - c; q.xz = rot(c.x*.42)*q.xz;                                                                // each eye faces a little outwards
  float sd = length(q);
  gGlowD = min(gGlowD, sd - r*.9);
  if(sd - r*(1.45 + .35*u_rim) - .04 > gR.x) return;
  float R = r*(1.2 + .16*u_rim);
  if(u_rim > .02){                                                                                         // a rim like a lens mount, with bolts round it
    float rr = length(q.xy), w = r*.17*u_rim, fl = mix(1., .8, u_hard);
    float tor = mix(length(vec2(rr - R, q.z - r*.38)) - w, box(vec3(rr - R, q.z - r*.36, 0.), vec3(w, w*1.15, 1.), w*.4), u_hard);
    soft(tor*fl, .175, .02);
    if(u_bolts > .01){
      float a = atan(q.y, q.x), st = TAU/8.; a = mod(a, st) - st*.5;
      hard(box(vec3(rr*cos(a) - R, rr*sin(a), q.z - r*.36 - w*1.0), vec3(r*.055, r*.055, r*.05)*u_bolts, r*.03), .877);
    }
  }
  if(sd - r < gR.x){
    float g = T*floor(u_lookCycles + .5); vec3 e = q;
    e.xz = rot(-gSide*u_look*.42*sin(g) - (n < .5 ? .0 : .06))*e.xz; e.yz = rot(u_look*.22*sin(g*2. + 1.))*e.yz;
    gR = vec3(sd - r, 0., .702); gEye = e; gEyeR = r;
  }
  // lids: a shell round the ball, open between two leaning planes
  float bl = 0.;
  if(u_blinks > .5){ float f = fract(uPhase*floor(u_blinks + .5) + .37); bl = smoothstep(.09, .03, abs(f - .5)); }
  bl = max(bl, smoothstep(.3, .9, gTuck));
  float up = mix(.95 - 1.15*u_lids, -.35, bl), lo = mix(-.72 + .3*u_lids, -.35, bl);
  vec3 l = q; l.xy = rot(-tilt)*l.xy;
  float sh = sd - r*1.09, cutU = (l.y - up*r)*.9 - .12*(l.z - r*.5), cutL = (lo*r - l.y)*.9;
  hard(max(sh, max(-cutU, -l.z)), .003); hard(max(sh, max(-cutL, -l.z)), .178);   // ids of their own, so the shading knows a lid
}
vec3 map(vec3 p){
  if(!gReady) setup();
  gR = vec3(1e9, 0., 0.); gGlowD = 1e9; gEyeR = 0.;
  float bd = max(length(p.xy) - 2.6, abs(p.z + .3) - 1.9); if(bd > .25) return vec3(bd, 0., 0.);
  float sw = T*floor(u_swayCycles + .5), br = u_breath*sin(T*floor(u_breathCycles + .5));
  p.xz = rot(u_sway*.32*sin(sw))*p.xz; p.yz = rot(u_sway*.12*sin(sw*2. + .6))*p.yz;
  // one part of the head has got as far as gW; slabs also turn, and end in a cut
  float slab = -1e9, near = 1e9; vec3 w0 = p; gCut = 0.;
  if(gMove && gHow == 1) gW = smoothstep(.16, -.16, length(p.xy - vec2(0., -.05)) - gFront);
  if(gMove && gHow == 3){
    float h = .44, j = clamp(floor((p.y + 1.32)/h), 0., 5.), go = slabGo(j), y = p.y + 1.32 - (j + .5)*h;
    gW = step(.5, go);
    float bd = (y > 0. && j < 5.) || (y <= 0. && j > 0.) ? h*.5 - abs(y) : 1e9;
    float other = slabGo(clamp(j + sign(y), 0., 5.)), mv = max(sin(PI*go), sin(PI*other));
    if(mv > .002 && bd < 1e8){ slab = .016*mv - bd; near = bd + .03; }                                      // a cut between slabs while either turns
    vec3 c = p - vec3(0., 0., -.36); c.xz = rot((mod(j, 2.) < .5 ? 1. : -1.)*TAU*go)*c.xz; p = c + vec3(0., 0., -.36);
  }
  float form = gHow == 2 ? gForm : gW;                                                                     // retract swaps its parts in a moment, but its shape and eyes take longer
  if(gMove || gW > 0.) for(int i = 0; i < 8; i++) gV[i] = mix(gVa[i], gVb[i], form); else for(int i = 0; i < 8; i++) gV[i] = gVa[i];
  if(u_twist != 0.){ vec3 c = p - vec3(0., 0., -.36); c.xz = rot(u_twist*1.5*c.y*(cos(T*floor(u_twistCycles + .5))))*c.xz; p = c + vec3(0., 0., -.36); }
  p.y = (p.y + 1.)/(1. - gSq) - 1.; p.xz *= 1. - gSq*.45;                                                  // squash down on to the chin, and bulge
  gSide = p.x < 0. ? -1. : 1.;
  float sa = .025*(1. - u_hard); p.x = sqrt(p.x*p.x + sa*sa) - sa*.6;
  vec3 pw = p; pw.xz = w0.xz; pw.x = abs(pw.x);                                                            // lamps and mane stay behind, and don't turn with the slabs
  if(gOpen > .001){ vec3 c = p - vec3(1.02, 0., -.75); c.xz = rot(-gOpen*1.15)*c.xz; p = c + vec3(1.02 - gOpen*.12, 0., -.75); }   // the head opens on hinges behind the ears
  gK = u_join*2.; gQ = p;
  float W = u_headW*(1. + .16*gV[0]), H = u_headH*(1. + .14*gV[1]);
  vec3 q = p; q.y -= .02*br;
  // skull, crown plate, cheeks and brow
  gR = vec3(shell(q - vec3(0., .02, -.36), vec3(.86*W, 1.*H, .7 + .02*br)), 0., 0.);
  soft(shell(q - vec3(0., .72*H, -.12), vec3(.36*W, .42, .46)), .175, .06);
  float ch = u_cheek*(1. + .3*gV[2]);
  if(ch > .02) soft(shell(q - vec3(.5*W, -.3, .08 + .02*br), vec3(.3, .26, .3)*(.55 + .45*ch)), .35, .1);
  // eyes by weight, so one can split in two and a third can grow
  float one = mix(step(gEa, 1.5), step(gEb, 1.5), form), tri = mix(step(2.5, gEa), step(2.5, gEb), form), quad = mix(step(3.5, gEa), step(3.5, gEb), form);
  float er = .235*u_eyeSize*(1. + .2*gV[3])*(1. + .65*one - .18*quad), ey = u_eyeY + .05*gV[5], ex = .4*u_eyeSep*(1. + .13*gV[7])*sqrt(W)*(1. - one);
  float md = u_mood*.55;
  vec3 e0 = vec3(ex, ey + .06*one, .16 + .04*one);
  if(u_brow > .02){
    vec3 a = vec3(.07*(1. - one), ey + er*1.25 - md*.16, .43), b = vec3(ex + er*1.35, ey + er*(1.45 - .2*one) + md*.24, .1), m = (a + b)*.5 + vec3(0., .09*(1. - abs(md)), .06);
    float w = .085*u_brow, d = smin(sdTaper(q, a, m, w*.9, w*1.15), sdTaper(q, m, b, w*1.15, w*.45), .05);
    soft(d, .175, .045);
  }
  if(u_folds > .01){                                                                                       // skin gathered in rings round the eyes and mouth
    float re = length((q - e0).xy), rm = length(vec2(q.x, q.y + .42)*vec2(.8, 1.));
    float a = sin(re*34.)*smoothstep(er*1.2, er*1.7, re)*smoothstep(er*3.4, er*2., re), b = sin(rm*30.)*smoothstep(.34, .46, rm)*smoothstep(.85, .55, rm);
    gR.x -= .0095*u_folds*(a + b*.8)*step(-.1, q.z);
  }
  // sockets, then everything that sits in or on the shells
  carve(length(q - e0 - vec3(0., 0., .12)) - er*1.28, .06);
  if(tri > .05) carve(length(q - vec3(0., ey + er*1.75 + .16, .33)) - er*.8*tri, .05*tri);
  float jw = clamp(u_jaw + .06*br + gBite*u_bite*.8, 0., 1.);
  vec3 mp = q - vec3(0., -.38 - .06*gV[4] - .1*one, .26 - .62*gTuck);
  int ma = gMa, mb = gMb;
  bool only = ma == mb || gW < .002, both = !only && gW <= .998; vec3 o = gR, a0;
  for(int i = LOOP0; i < 2; i++){
    if(i == 1){ if(!both) break; a0 = gR; gR = o; }
    mouth(mp, only || (both && i == 0) ? ma : mb, jw);
  }
  if(both) gR = vec3(mix(a0.x, gR.x, gW), 0., a0.x + (gW - .5)*.5 < gR.x ? a0.z : gR.z);                   // half way, one mouth melts into the other
  int ca = gCa, cb = gCb; vec3 q0 = q; q.y += .75*gTuck; q.z += .35*gTuck;
  only = ca == cb || gW < .002; both = !only && gW <= .998; o = gR;
  for(int i = LOOP0; i < 2; i++){
    if(i == 1){ if(!both) break; a0 = gR; gR = o; }
    crown(q, only || (both && i == 0) ? ca : cb);
  }
  if(both) gR = vec3(mix(a0.x, gR.x, gW), 0., a0.x + (gW - .5)*.5 < gR.x ? a0.z : gR.z);
  q = q0;
  for(int i = LOOP0; i < 3; i++){
    if((i == 1 && tri <= .05) || (i == 2 && quad <= .05)) continue;
    eyeAt(q, i == 0 ? e0 : i == 1 ? vec3(0., ey + er*1.75 + .16, .24 - .1*(1. - tri)) : vec3(ex*1.72, ey - er*1.5, -.04),
      i == 0 ? er : i == 1 ? er*.6*tri : er*.62*quad, i == 0 ? md*(1. - one) : i == 1 ? 0. : md, i == 0 ? 0. : 1.);
  }
  // the open head: each half is cut along the middle and hollow, round one large eye
  if(gOpen > .001){
    float cut = max(-p.x, .74 - length((p - vec3(0., .02, -.32))*vec3(1., .86, 1.)));
    if(cut > gR.x){ gR = vec3(cut, 0., .72); gEyeR = 0.; }
    vec3 c = vec3(pw.x, pw.y, pw.z) - vec3(0., .02, -.34); float s = .3 + .12*gOpen, rr = length(c.xy);
    vec3 g = c; g.xy = rot(T)*g.xy; float an = atan(g.y, g.x), n = TAU/12.; an = mod(an, n) - n*.5;
    hard(box(vec3(rr*cos(an) - s*1.42, rr*sin(an), c.z + .02), vec3(.05, .045, .06), .012), .877);          // a toothed ring turning round it
    hard(length(vec2(rr - s*1.28, c.z + .02)) - .05, .35);
    hard((length(c - vec3(0., 0., -.24)) - .5)*.9, .526);
    eyeAt(vec3(c.x, c.y, c.z), vec3(0., 0., .08*gOpen), s, 0., 0.);
  }
  if(slab > gR.x){ gR = vec3(slab, 0., .72); gEyeR = 0.; }
  float head = gR.x; p = pw;
  // side lamps
  p.x -= .25*gOpen; p.z += .5*gTuck;
  int np = int(u_pods + .5);
  for(int i = 0; i < 2; i++){
    if(i >= np || length(p.xy - vec2(.95*W, -.14)) - .85 > gR.x) break;
    vec3 c = p - (i == 0 ? vec3(.98*W, .34, -.12) : vec3(.92*W, -.62, -.1)); c.xz = rot(.3)*c.xz; float r = length(c.xy), s = i == 0 ? 1. : .72; r /= s; float z = c.z/s;
    hard((max(r - .17, abs(z) - .3) - .02)*s, i == 0 ? 0. : .175);
    hard((length(vec2(r - .165, z - .31)) - .035)*s, .35);
    hard((length(vec2(r - .185, z + .02)) - .022)*s, .526);
    float ld = (sdEllipsoid(vec3(c.xy/s, z - .3), vec3(.135, .135, .07)))*s; hard(ld, .71);
  }
  p = pw;
  // the mane: rings of blades, each set between the last one's and further back
  int nm = p.z + .1 - .62*u_bladeLen - .16*u_ruffle > gR.x ? 0 : int(u_mane + .5); float nb = floor(u_blades + .5), st = TAU/nb, a = atan(p.x, p.y), rr = length(p.xy);
  for(int j = 0; j < 3; j++){
    if(j >= nm) break;
    float f = float(j), r0 = .72 + .36*f, L = u_bladeLen*(.62 + .1*f)*(1. - .55*gTuck), off = mod(f, 2.)*.5, id = floor(a/st + off + .5) - off;
    float z0 = -.42 - .24*f;
    for(int k = -1; k < 2; k += 2){
      float g = id + (k < 0 ? 0. : (a/st > id ? 1. : -1.)), la = a - g*st, rf = u_ruffle*(.16*sin(T*floor(u_breathCycles + .5) - f*1.1 + abs(g)*1.3));
      vec3 e = vec3(rr*sin(la), rr*cos(la) - r0*mix(1., H, .5), p.z - z0); e.yz = rot(-.42 + rf - .5*gTuck + .35*gOpen)*e.yz;
      float w = st*(r0 + L*.4)*.56, u = clamp(e.y/L, 0., 1.);
      e.z -= .16*u*u; float ln = 1. + .22*sin(g*2.4 + 1.);
      float ex = e.x/(1.12 - .62*u);                                                                        // drawn to a point, with a rib down it
      float d = sdEllipsoid(vec3(ex, e.y - L*.4*ln, e.z), vec3(w, L*.62*ln, .045 + .035*(1. - u_hard)));
      d -= .014*exp(-ex*ex/(w*w)*mix(14., 60., u_hard));
      if(u_hard > .4) d = max(d, abs(ex)*.62 + abs(e.z) - w*.6);
      hard(d*.6, u > .72 ? .35 : j == 1 ? .175 : 0.);
    }
  }
  if(gR.x < head) gQ = pw;
  if(gLit) return gR;
  if(near < gR.x) gR.x = near;                                                                             // never step past a slab into the next one
  gR.x *= (1. - abs(gSq))*(1. - .3*abs(u_twist))*(gMove && gHow == 1 ? .8 : 1.);
  return gR;
}
float sceneGlowFall(){ return 9.; }
vec3 sceneGlowColor(){ return pal(.702 + uPhase*uPalCycles)*u_eyeGlow*2.; }
/* A photo studio to reflect: a big soft box overhead, a tall strip each side and a dim floor. sharp: 0 for a dull coat, 1 for glass */
vec3 studio(vec3 d, float sharp, vec3 ca, vec3 cb){
  float s = mix(.3, .035, sharp);
  float top = smoothstep(-s, s, .34 - abs(d.x*.8))*smoothstep(-s, s, d.y - .42)*smoothstep(-s, s, .93 - d.y);
  float l = smoothstep(-s, s, .13 - abs(d.x + .78))*smoothstep(-s, s, .62 - abs(d.y - .08));
  float r = smoothstep(-s, s, .11 - abs(d.x - .84))*smoothstep(-s, s, .7 - abs(d.y + .02));
  return vec3(1., .98, .94)*top*1.5 + ca*l*1.5 + cb*r*1.5 + vec3(.05, .055, .07)*(1.2 + d.y);
}
vec3 eyeCol(vec3 e, float r, vec3 rd, vec3 n, float cyc, vec3 L){
  // look through the cornea to the iris behind it
  vec3 q = e/r, col; float ir = .56, pu = ir*u_pupil;
  vec2 u = q.xy*(1. - .12*q.z); float d = length(u), a = atan(u.y, u.x);
  float f = .5 + .5*sin(a*46. + 5.*vnoise3(vec3(u*7., 1.))) , f2 = vnoise3(vec3(cos(a)*7., sin(a)*7., d*4.));
  vec3 c0 = pal(.702 + cyc), c1 = pal(.35 + cyc);
  float t = clamp((d - pu)/(ir - pu), 0., 1.);
  vec3 iris = mix(c1*1.1, c0, smoothstep(.0, .5, t))*(.45 + .55*f*f2 + .35*(1. - t)); iris *= 1. - .85*smoothstep(.72, 1., t);
  iris += c0*.7*pow(clamp(dot(normalize(vec3(u, .3)), normalize(vec3(-L.xy, .3))), 0., 1.), 5.)*smoothstep(0., .35, t)*(1. - t);   // light gathered on the far side
  iris *= smoothstep(pu - .02, pu + .035, d);
  vec3 white = mix(vec3(.93, .9, .86), pal(.35 + cyc), .1 + .35*smoothstep(.62, 1., d));
  float v = abs(vnoise3(vec3(a*5., d*3., 4.)) - .5); white = mix(white, vec3(.65, .12, .1), .35*smoothstep(.035, .0, v)*smoothstep(.6, .95, d));
  return mix(iris, white, smoothstep(ir - .015, ir + .02, d))*(q.z > 0. ? 1. : .5);
}
// probes: four for shells close by, twelve towards the lamp, and one for how much of the room the coat can see
#define PROBES 17
const vec3 LAMP = vec3(-.35, .8, .62);
float gNearS = 0., gNearW = 1., gShade = 1., gShadeT = .03, gRoom = 0.;
int probeCount(bool hit){ return 17; }
vec3 probeAt(int k, vec3 p, vec3 n, vec3 rd, bool hit){
  gLit = true;
  return p + (k < 4 ? n*.035*float((k + 1)*(k + 1)) : k < 16 ? n*.012 + normalize(LAMP)*gShadeT : reflect(rd, n)*.16);
}
void probeTake(inout int k, float d, bool hit){
  gLit = false;
  if(k < 4){ float h = .035*float((k + 1)*(k + 1)); gNearS += max(0., h - d)*gNearW/h; gNearW *= .62; }
  else if(k < 16){ gShade = min(gShade, 9.*d/gShadeT); gShadeT += clamp(d, .03, .22); if(gShade < .02) k = 15; }   // dark already: on to the last one
  else gRoom = clamp(d/.13, 0., 1.);
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  gLit = true;
  vec3 q = gQ, e = gEye; float id = m.z, er = gEyeR, cyc = uPhase*uPalCycles, side = gSide;                 // read before map runs again
  float front = gFront;
  bool core = abs(id - .72) < .002, eye = abs(id - .702) < .002 && er > 0., lamp = abs(id - .71) < .002, dark = abs(id - .526) < .002, ivory = abs(id - .877) < .002, paint = !eye && !lamp && !dark && !ivory && !core;
  vec3 L = normalize(LAMP), base = eye ? vec3(0.) : pal((lamp ? .702 : id) + cyc);
  // light held off by nearby shells
  float ao = 1., sh = 1.;
  vec3 rf = reflect(rd, n); float occ = gRoom;
  ao = clamp(1. - .5*gNearS*u_deep, 0., 1.); sh = clamp(gShade, 0., 1.);
  if(abs(id - .003) < .001 || abs(id - .178) < .001){ ao = max(ao, .7); sh = max(sh, .45); }                  // lids sit deep in the sockets: keep them readable
  float bump = 0.;
  if(paint){
    vec3 c2 = pal((abs(id - .35) < .01 ? .175 : .35) + cyc);
    int pt = int(u_pattern + .5); float am = u_patternAmt;
    if(pt == 1 && am > 0.){ float v = vnoise3(q*5.5 + 3.) + .35*vnoise3(q*13.); base = mix(base, c2, smoothstep(0., .02, v - 1.12 + .72*am)); }
    else if(pt == 2 && am > 0.){ float v = abs(fract(q.y*5. + 1.6*vnoise3(q*3.2) - q.x*1.3) - .5)*2.; base = mix(base, c2, smoothstep(0., .05, am*.95 - v)*smoothstep(.15, .5, q.x + .25)); }
    else if(pt == 3 && am > 0.){ float v = abs(vnoise3(q*3.4 + 7.) - .5) + .4*abs(vnoise3(q*8. + 2.) - .5); base = mix(base, c2, smoothstep(.09*am + .02, .09*am, v)); }
    // seams: arcs round the eyes, a line down the middle and spokes, cut into the surface with a lit edge
    if(u_seams > .01 && q.z > -.45){
      vec2 z = q.xy - vec2(.4*u_eyeSep, u_eyeY); float r = length(z), a = atan(z.y, z.x), w = .0022 + .0028*u_seams, g = 1e9;
      g = abs(r - .5);
      if(q.y > .3 && q.x < .62) g = min(g, abs(q.x - .1 - .12*q.y));
      float sp = TAU/7.; if(r > .5) g = min(g, abs(mod(a + .35, sp) - sp*.5)*r + 9.*step(.3, q.y)*step(q.x, .62));
      float ln = smoothstep(w + .0022, w, g); base *= 1. - .8*ln*u_seams; bump = smoothstep(w*3.4, w*1.6, g)*(1. - ln)*u_seams*clamp(-n.x*.4 + n.y + .2, 0., 1.);
    }
    if(u_vents > .01){                                                                                      // slots in the cheeks and beside the crown
      vec2 v = q.xy - vec2(.62*u_headW, -.36), c = q.xy - vec2(.36*u_headW, .78); v = rot(.35)*v; c = rot(-.5)*c;
      vec2 k = vec2(abs(v.x) - .075, abs(v.y - clamp(floor(v.y/.052 + .5), -1., 1.)*.052) - .012);
      vec2 l = vec2(abs(c.x - clamp(floor(c.x/.045 + .5), -1., 1.)*.045) - .01, abs(c.y) - .06);
      float d = min(length(max(k, 0.)), length(max(l, 0.)));
      if(q.z > -.3){ base *= 1. - u_vents*(1. - smoothstep(.004, .008, d)); bump = max(bump, u_vents*smoothstep(.008, .011, d)*smoothstep(.02, .012, d)*.8); }
    }
  }
  vec3 ca = mix(vec3(1.), pal(.702 + cyc), .55*min(u_rimLight, 1.)), cb = mix(vec3(1.), pal(.35 + cyc), .55*min(u_rimLight, 1.));
  if(eye) base = eyeCol(e, er, rd, n, cyc, L);
  if(core) base = pal(.35 + cyc)*(.3 + .7*smoothstep(.35, .65, fract(length(q.xz + vec2(0., .36))*7.)))*(.75 + .25*smoothstep(.4, .6, fract(q.y*9.)));   // what the cuts show: layers, like a sliced onion
  if(ivory) base = mix(base, vec3(.96, .92, .84), .35);
  if(dark) base *= .35;
  float dif = clamp(dot(n, L), 0., 1.), wrap = clamp(dot(n, L)*.6 + .4, 0., 1.), fr = pow(1. - clamp(dot(n, -rd), 0., 1.), 5.);
  vec3 col = base*(dif*sh*.95 + .24*(.6 + .4*n.y)*ao + .2*mix(.45, 1., ao)*clamp(n.z, 0., 1.));
  if(eye) col = base*(.5 + .5*sh)*mix(.6, 1., ao);
  col += base*base*u_sub*.55*wrap*(1. - dif)*mix(.4, 1., sh)*ao*(eye || dark ? 0. : 1.);                      // skin glows where light only grazes it
  col = mix(base, col, clamp(uLight, 0., 1.5));
  // lacquer: a clear coat over the colour
  float coat = eye || lamp ? 1. : dark ? .25 : .82;
  occ *= mix(.35, 1., ao);
  float kr = (.085 + .85*fr)*u_lacquer*(eye ? 1.5 : 1.)*mix(1., .35, u_deep*.3);
  col += studio(rf, coat, ca, cb)*kr*occ*2.1*(dark ? .3 : 1.);
  col += vec3(1., .97, .92)*pow(clamp(dot(rf, L), 0., 1.), eye ? 420. : 130.)*(eye ? 1.6 : .75)*min(u_lacquer, 1.2)*sh*(uSpec*2. + .35);
  col += bump*(.16 + .3*dif*sh);
  // coloured light from behind, one hue a side
  float edge = pow(1. - clamp(dot(n, -rd), 0., 1.), 2.6), sx = n.x*side;
  col += mix(ca, cb, smoothstep(-.35, .35, sx))*mix(pal(.702 + cyc), pal(.35 + cyc), smoothstep(-.35, .35, sx))*edge*u_rimLight*.75*mix(.25, 1., ao)*(eye ? .3 : 1.);
  if(core) col += pal(.702 + cyc)*.3*smoothstep(.75, .2, length(q.xz + vec2(0., .36)));
  if(gMove && gHow == 1){ float g = length(q.xy - vec2(0., -.05)) - front; col += pal(.702 + cyc)*(1.6*exp(-g*g*900.) + .35*exp(-g*g*60.)); }   // the wave's bright edge
  if(lamp) col += pal(.702 + cyc)*(.55 + .5*clamp(dot(n, -rd), 0., 1.));
  if(eye) col += pal(.702 + cyc)*u_eyeGlow*.5*smoothstep(.75, .2, length(e.xy)/er);
  col = mix(col, col*exp(-max(0., -p.z - .35)*1.1*u_deep), 1.);                                              // the mane falls away into the dark
  return col/(1. + max(0., max(col.r, max(col.g, col.b)) - .8)*.45);
}`
};
