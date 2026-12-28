/* Fever room: a room hung with collaged screens, and in the middle of it a pale idol walking on legs of bone while pills,
   eyes on stalks and syringes drift past. After the crowded glitch rooms people build from scanned objects and photographs;
   here every object is a formula and every picture on the walls is drawn by the shader, or is your own picture.
   Everything is solid geometry with shadows (09f1-solids.js), seen from inside the room, so its corners carry their own
   distance (gW). Nothing is stored between frames. For the blocks that hang on to an old picture, lay Datamosh over it (05f-mosh.js). */
const FEVER_SPURS = 6, FEVER_FINGERS = 5;
const FEVER_LIB = `
#define SPURS ${FEVER_SPURS}
#define FINGERS ${FEVER_FINGERS}
const float ROOM = 3.4, TALL = 3.1, EYE = 1.15;                         // half the room across, its height, and how high the middle of the picture is
float hs(float h, float salt){ return fract(sin(h*917.3 + salt*61.7)*43758.5453); }
float cyc(float n){ return T*floor(n + .5); }
vec3 INKS[8]; void mixInks(){ for(int i = 0; i < 8; i++) INKS[i] = pal(u_offset + float(i)/8.*u_colSpan); }   // the palette's colours, worked out once: each place that calls a big function makes the shader slower to load
vec3 ink(float k){ return INKS[int(k) & 7]; }
// the viewer: where, and which way is across, up and in
void viewer(out vec3 eye, out vec3 across, out vec3 up, out vec3 into){
  float a = u_yaw + cyc(u_turns) + u_sway*.45*sin(cyc(u_swayCycles)), h = u_height + u_sway*.12*sin(cyc(u_swayCycles) + 1.3), d = u_dist*(1. - .12*u_sway*cos(cyc(u_swayCycles)));
  eye = vec3(sin(a)*d, clamp(EYE + h, .12, TALL - .12), cos(a)*d); eye.xz = clamp(eye.xz, -ROOM + .1, ROOM - .1);
  into = normalize(vec3(0., EYE, 0.) - eye); across = normalize(cross(into, vec3(0., 1., 0.))); up = cross(across, into);
}
`;
// the pictures on the walls, and what the floor and the mounds are wrapped in. Every one of them is made from up to nine
// readings of one noise, three rounds of three, each round free to bend the next; so the noise is written in here once
const FEVER_PICTURES = `
const float FACE = -1., TAFFY = 2.;
float gFine = 1.;                                                      // less of the finest detail in a small picture, where it would only shimmer
float bar(vec2 p, vec2 a, vec2 b, float r){ vec2 v = p - a, w = b - a; return length(v - w*clamp(dot(v, w)/dot(w, w), 0., 1.)) - r; }
float hand(vec2 p){ float d = length(p*vec2(1., .85) + vec2(0., .1)) - .2; for(int i = 0; i < 4; i++){ float x = float(i) - 1.5; d = min(d, bar(p, vec2(x*.1, .05), vec2(x*.17, .52 - .05*x*x), .045)); } return min(min(d, bar(p, vec2(-.12, -.1), vec2(-.36, .2), .05)), bar(p, vec2(0., -.2), vec2(0., -.8), .11)); }
// a desktop full of windows, lists and loose wires
vec3 desk(vec2 p, float s){
  vec3 c = ink(0.)*(.86 + .2*step(.5, fract(p.y*24.))); float t = floor(uPhase*8.);
  for(int i = 0; i < 7; i++){
    float k = float(i) + s*13.; vec2 z = vec2(.1 + .34*hs(k, 1.), .08 + .3*hs(k, 2.)), m = (vec2(hs(k, 3.), hs(k, 4.))*2. - 1.)*(1. - z), d = abs(p - m) - z; float e = max(d.x, d.y); if(e > .02) continue;
    vec2 q = (p - m)/z; float kind = hs(k, 5.), row = floor(q.y*7.), on = step(hash12(vec2(floor(q.x*16.*gFine + 3.*hs(k, 6.)), row + k*3.)), .62)*step(.35, fract(q.y*7.)); vec3 a = ink(floor(hs(k, 7.)*8.)), b = ink(floor(hs(k, 8.)*8.));
    vec3 w = kind < .35 ? mix(a, b, on) : kind < .55 ? mix(a*.6, b, .5 + .5*sin(q.x*7. + 5.*sin(q.y*3. + k))) : kind < .75 ? ink(floor(hash12(floor(q*vec2(9., 7.)) + k + t)*8.)) : mix(ink(1.), a, step(.5, fract(max(abs(q.x), abs(q.y))*4. - uPhase*2.)));
    if(q.y > .86) w = ink(3.); c = e > 0. ? ink(1.) : e > -.018 ? mix(vec3(1.), a, .5) : w;
  }
  for(int i = 0; i < 4; i++){ float k = float(i) + s*7., y = p.y - (hs(k, 11.) - .5) - .3*sin(p.x*(2. + 3.*hs(k, 12.)) + k + T) - .2*sin(p.x*7. + k*3.); c = mix(c, ink(floor(2. + hs(k, 13.)*6.)), smoothstep(.022, .012, abs(y)*.6)); }
  return c;
}
// picture k at p (-1 to 1 both ways), a: its width over its height. kind: FACE; 0 to 1 for what may be on a screen; TAFFY
vec3 picture(vec2 p, float a, float k, float kind){
  vec2 q = p*vec2(a, 1.); float t = floor(uPhase*12.);
  if(kind >= 0. && kind < 1. && u_glitch > .001){                                  // a bad signal: rows and blocks that jump
    vec2 b = floor(p*vec2(9., 7.)*(1. + 2.*hs(k, 20.))); float h = hash13(vec3(b, k + t)), r = hash12(vec2(floor(p.y*40.), k*3. + t)); if(h < .3*u_glitch) p += (vec2(hs(h, 1.), hs(h, 2.)) - .5)*.8; if(r < .16*u_glitch) p.x += (hs(r, 3.) - .5)*.7; q = p*vec2(a, 1.); }
  if(kind >= 0. && kind < 1. && uImgOn > .5 && hs(k, 21.) < u_yours){ vec2 u = p*.5 + .5; float ia = uImgSize.x/max(uImgSize.y, 1.); u = (u - .5)*(ia > a ? vec2(a/ia, 1.) : vec2(1., ia/a))*mix(1., .45, hs(k, 22.)) + .5; return textureLod(uImg, vec2(u.x, 1. - u.y), 0.).rgb; }
  if(kind >= 0. && kind < .3) return desk(p, k);
  if(kind >= .9 && kind < 1.){ vec2 g = p*vec2(10., 14.); float row = floor(g.y), run = hash12(vec2(row, k)), cell = floor(g.x*(1. + 3.*run) + uPhase*floor(4.*run)*20.); return ink(floor(hash13(vec3(mod(cell, 20.), row, k))*8.))*(.6 + .5*step(.2, fract(g.y))); }   // a file read as if it were a picture
  bool red = kind < .4, brain = kind >= .3 && kind < .52, heat = kind >= .52 && kind < .74, taffy = kind > 1.5, devil = kind < 0.; vec2 q0 = q, spin = vec2(cos(T), sin(T)), f, m; float n[9];
  if(brain) m = red ? q*2.4 : vec2(abs(q.x) + .04, q.y)*3.2;
  if(taffy){ q.x += .22*sin(p.y*1.9 + k) + .1*sin(p.y*4.3 - p.x*2. + k*2.); }
  if(devil) q.x = abs(q.x);
  for(int j = 0; j < 3; j++){
    vec3 c[3]; c[0] = c[1] = c[2] = vec3(0.);
    if(j == 0){
      if(taffy){ c[0] = vec3(p*1.7, k + 7.); c[1] = vec3(p*1.3 + 3., k); c[2] = vec3(p*1.3 + 11., k); }
      else if(brain){ c[0] = vec3(m*1.1, k); c[1] = vec3(m*1.1 + 8., k); }
      else if(devil){ c[0] = vec3(q*2.2, k + .5*spin.y); c[1] = vec3(q*2.2 + 5., k) + vec3(0., .5*spin.x, 0.); }
      else { vec2 z = heat ? q*.9 + .3*spin : q*2. + .15*spin; c[0] = vec3(z, k); c[1] = vec3(z*2.3 + 4.1, k + 3.); c[2] = vec3(q*7., k + 3.); }
    } else if(j == 1){
      if(taffy){ float g = cyc(u_flow); q.y += .35*n[0]; q += .3*(vec2(n[1], n[2]) - .5) + .04*vec2(sin(g + p.y*3.), cos(g + p.x*2.)); f = q*mix(vec2(4., 4.), vec2(13., 1.1), u_stretch); c[0] = vec3(f, k); c[1] = vec3(f*2.3 + 4.1, k + 3.); c[2] = vec3(f*vec2(4.7, 1.5) + 9., k + 5.); }
      else if(brain){ vec2 z = m*1.6 + vec2(n[0], n[1])*2.6; c[0] = vec3(z, k + 3.); c[1] = vec3(z + vec2(.12, -.16), k + 3.); c[2] = vec3(q.x*2.5 + .6*sin(q.y*5. + T), q.y*2. - 1.3*sin(T + q.x), k); }
      else if(devil){ q += (vec2(n[0], n[1]) - .5)*.8; c[0] = vec3(q*3.4, k + 2.); } else break;
    } else { if(!devil) break; c[0] = vec3(q*9. + n[3]*4., k + 6.); }
    for(int i = 0; i < 3; i++) n[j*3 + i] = c[i] == vec3(0.) ? 0. : vnoise3(c[i]);
  }
  if(taffy){                                                         // drawn out into long threads, as when a row of pixels is pulled down a sheet of cloth
    float v = n[3]*.65 + n[4]*.35, w = n[5], x = mix(v*9. + 2.*w, f.x*1.5 + 5.*v, u_stretch), i = floor(x), e = fract(x), h = hs(i + floor(f.y*.55 + 9.*hs(i, 3.) + v)*7.3, k + 1.), deep = n[0];
    vec3 c = h < .24 ? ink(3.)*.85 : h < .56 ? ink(1.) : h < .7 ? ink(4.)*.55 : h < .77 ? ink(6.)*.9 : h < .84 ? ink(2.) : h < .95 ? ink(0.)*.8 : ink(5.); c = mix(c, mix(ink(3.), ink(1.), w), .3 + .25*step(.6, deep)); c *= (.35 + 1.*w)*(.55 + .75*deep); return mix(c, ink(1.)*.35, smoothstep(.2, .0, min(e, 1. - e))*.7);
  }
  if(brain){                                                         // folds that wander like the ones in a brain, in green fire; or red coral to the edges
    float r1 = abs(fract(n[3]*4.) - .5)*2., r2 = abs(fract(n[4]*4.) - .5)*2.; vec3 lo = red ? ink(5.)*.45 : mix(ink(1.), ink(4.), .3), hi = red ? mix(ink(5.), ink(3.), .55) : mix(ink(3.), vec3(.8), .4), c = mix(lo, hi, smoothstep(.03, .5, r1))*(.5 + .9*clamp(.5 + (r2 - r1)*1.4, 0., 1.));
    if(red) return c; float r = length(q*vec2(.85/max(min(a, 1.2), .6), 1.15) + vec2(0., .03)); c *= smoothstep(0., .06, abs(q.x)); return mix(c*(1.15 - .5*r), ink(0.)*smoothstep(.35, .7, n[5])*1.3, smoothstep(.8, .83, r));
  }
  if(devil){                                                         // half a face found in smoke, folded down the middle
    float v = n[6], hair = .5 + .5*sin(q.x*26. + n[3]*22. + q.y*9.); q = vec2(abs(q0.x), q0.y); vec3 c = mix(ink(1.)*.3, mix(ink(3.)*1.2, vec3(1.), .4), smoothstep(.38, .62, n[3])); c = mix(c, ink(2.)*vec3(.75, .3, 1.), smoothstep(.62, .3, length(q*vec2(1.5, .8)))*.85*smoothstep(.2, .6, v + .2)); c *= .45 + .8*mix(v, hair, .45);
    for(int i = 0; i < 4; i++){ float j = float(i); vec2 o = q - vec2(.24 + .22*j, .12 + .19*j*(j < 2.5 ? 1. : .6) + .1*hs(j, k)); o = rot(-.35 - .1*j)*o; float z = .17 - .015*j, lid = length(o/vec2(z, z*.42*(.8 + .2*sin(T + j*2.)))); c = mix(c, ink(1.)*.2, smoothstep(1.5, 1.1, lid)); c = mix(c, ink(5.)*1.5, smoothstep(1., .7, lid)); c = mix(c, vec3(1., .85, .7), smoothstep(.32, .2, length(o)/z*1.6)); }
    float mouth = length((q - vec2(0., -.42))/vec2(.42, .2)); c = mix(c, ink(1.)*.15, smoothstep(1.05, .9, mouth)); float tooth = abs(fract(q.x*11.) - .5)*2.; c = mix(c, vec3(.95, .9, .82), smoothstep(1., .85, mouth)*smoothstep(.9, .6, tooth + 1.4*abs(abs(q.y + .42) - .1)/.12));
    float w = .13*(1. - smoothstep(.35, 1., q.y))*(1. + .5*sin(q.y*13. - T*3. + n[3]*8.)); return c + (ink(5.) + ink(6.)*.8)*smoothstep(w, 0., q.x)*smoothstep(.2, .45, q.y)*smoothstep(1., .6, q.y)*1.3;
  }
  float v = n[0]*.65 + n[1]*.35;
  if(heat){                                                          // hands on a map of temperatures
    vec2 h = vec2(abs(q.x) - .5*min(a, 1.4), -q.y - .1); float d = hand(rot(.12)*h), x = fract(v*1.9*1.4 + .1)*8.; vec3 c = mix(ink(floor(x)), ink(floor(x) + 1.), smoothstep(.2, .8, fract(x)));
    return d < 0. ? mix(ink(3.)*.7, ink(5.)*.7, n[2])*(.55 + 3.*clamp(-d*4., 0., .3)) : c*(.4 + .6*smoothstep(0., .05, d)); }
  float z = sin(v*46.*gFine + q.y*3.); vec2 d = fract(q*34.*gFine) - .5; return mix(ink(1.), mix(ink(3.), ink(2.), v), smoothstep(-.2, .3, z - 2.6*dot(d, d)));                                                             // stripes breaking up into dots
}
// colours driven past the top, so they come round again from the other side
vec3 pushed(vec3 c, float n){ vec3 k = 1. + u_push*vec3(1.6, 1.35, 1.9)*(.4 + 1.2*n); return mix(c, 1. - abs(1. - mod(c*k, 2.)), clamp(u_push*1.5, 0., 1.)); }
`;
// the shader is a template: 02r-fever-kin.js hands in other creatures and other shapes of room (WHO above 0) and shares the rest
const feverGLSL = (kin = {who: 0}) => FEVER_LIB + `
#define WHO ${kin.who}
float meshSize(){ return 2.6; }
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){ q = vec2(0.); size = 1.; col = vec4(0.); return false; }
#endif
#endif
#ifdef MESH_VS
out vec3 vN, vP, vO, vTone; flat out vec4 vM;                       // vO: a place on the thing itself, vM: numbers of its own, then what it is made of
vec3 seen(vec3 P){
  vec3 eye, across, up, into; viewer(eye, across, up, into); vec3 v = P - eye; float d = dot(v, into); if(abs(d) < 1e-4) d = 1e-4;
  gW = d; return vec3(vec2(dot(v, across), dot(v, up))*1.75/u_wide/d, -3.58 + 3.44/d);
}
vec3 done(vec3 P, vec3 N){ vP = P; gMeshAt = P - vec3(0., .9, 0.); vN = N; return seen(P); }
vec3 none(){ vP = vO = vTone = vec3(0.); vN = vec3(0., 0., 1.); vM = vec4(0.); gMeshAt = vec3(0., 0., -9.); gW = 1.; return vec3(9., 9., -9.); }
vec3 turned(vec3 v, float a){ return vec3(cos(a)*v.x + sin(a)*v.z, v.y, cos(a)*v.z - sin(a)*v.x); }
vec3 stood(vec3 P, float a){ return turned(P, a) + vec3(u_aside, 0., 0.); }                             // turned with the idol, wherever it stands
float bob(){ return .035*u_lift*sin(cyc(u_steps)*2.) + u_stand; }
float turnNow(){ return cyc(u_spin); }
// the face looking along z on a ball: how far it stands out at x round and y up, in radians
float face(float x, float y){
  float ax = abs(x), f = .21*exp(-x*x/.015)*smoothstep(.3, -.13, y)*smoothstep(-.27, -.16, y);                              // nose
  f += .035*exp(-pow((ax - .1)/.05, 2.) - pow((y + .19)/.05, 2.));
  f -= .085*exp(-pow((ax - .36)/.2, 2.) - pow((y - .1)/.13, 2.)); f += .055*exp(-pow((ax - .36)/.13, 2.) - pow((y - .09)/.085, 2.));   // sockets, and the lids in them
  f += .045*exp(-pow((y - .3 + .25*(ax - .35)*(ax - .35))/.075, 2.))*exp(-pow((ax - .32)/.3, 2.)) + .05*exp(-pow((ax - .55)/.22, 2.) - pow((y + .16)/.2, 2.));             // brow, cheeks
  f += exp(-x*x/.045)*(.055*exp(-pow((y + .375)/.045, 2.)) + .06*exp(-pow((y + .485)/.055, 2.)) - .035*exp(-pow((y + .428)/.02, 2.)));          // lips
  return 1.15*f + .09*exp(-x*x/.06 - pow((y + .8)/.15, 2.)) - .03*exp(-x*x/.05 - pow((y + .63)/.06, 2.));
}
// 0: the body, wound in cloth; 1: the head. Between the faces it is overgrown with ornament, and a bandage crosses it on the slant
float bandage(float a, float y){ return smoothstep(.2, .11, abs(y + .28 - .34*sin(a - .5) - .1*sin(a*2.)))*u_wraps; }
float growth(vec3 d){ vec3 q = d*5.; float n = vnoise3(q + 2.*vnoise3(d*3.)), v = 1. - abs(n*2. - 1.); return smoothstep(.45, .7, vnoise3(d*2.2 + 5.))*(v*v*.7 + .4*vnoise3(d*17.))*u_crust; }
vec3 bodyAt(int id, float u, float a){
  if(id == 1){
    float y = (u - .5)*PI, n = max(1., floor(u_faces + .5)), w = TAU/n, x = mod(a + w*.5, w) - w*.5, r = 1. - .24*smoothstep(-.05, -1.1, y), fx = n < 1.5 ? x : x*min(1.3, 1. + n*.07), at = smoothstep(w*.5, w*.5 - .4, abs(x));
    vec3 d = vec3(sin(a)*cos(y), sin(y), cos(a)*cos(y)); float band = bandage(a, y), f = face(fx, y)*at; if(n > 1.5) r *= 1. + .12*cos(x*n*.5)*cos(y);
    r += mix(f, .5*f + .05 + .035*sin(y*34. + 9.*vnoise3(d*3.) + a*3.), clamp(band, 0., 1.)) + .2*growth(d)*(1. - .85*at*smoothstep(.9, .5, abs(fx)));
    float edge = .42 + .16*sin(a - 1.) + .07*sin(a*3.), hood = u_hood*smoothstep(edge - .05, edge + .03, y), q = vnoise3(d*vec3(5., 3., 5.) + 9.); r += hood*(.04 + .16*abs(q*2. - 1.) + .05*sin(a*7. + 6.*q)*cos(y)) - .025*u_hood*exp(-pow((y - edge + .07)/.03, 2.));
    return d*vec3(1., 1.2, 1.)*r*.32*u_head + vec3(0., .98 + .3*u_head, 0.);
  }
  float y = u, r = .36*pow(sin(PI*(.16 + .72*clamp(y, 0., 1.))), .7)*(1. + .08*sin(y*5. + 1.))*sqrt(max(0., 1. - pow(abs(2.*y - 1.), 14.))), wind = y*7. + a*.5 + .7*sin(a*2. + 1.) + .5*vnoise3(vec3(cos(a)*2., y*5., sin(a)*2.));
  float fold = 1. - abs(fract(wind) - .5)*2., deep = vnoise3(vec3(cos(a)*4., y*9. + sin(a*3.)*.6, sin(a)*4.)); r *= 1. + u_wraps*(.1*pow(fold, .6) + .16*(deep - .5)); r *= 1. + .35*growth(vec3(sin(a), y*2. - 1., cos(a)));
  return vec3(sin(a)*r, mix(.6, 1.2, y), cos(a)*r*.92);
}
// where a leg's or an arm's joints are, and one of its spurs or fingers
#if WHO > 0
bool kinJoints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d);
vec3 kinLimb(int id, float s, out float r, out float kind);
#endif
void joints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d){
#if WHO > 0
  if(kinJoints(k, arm, a, b, c, d)) return;
#endif
  float n = floor((arm ? u_arms : u_legs) + .5), f = float(k), h1 = hs(f, arm ? 41. : 1.), h2 = hs(f, arm ? 42. : 2.);
  if(!arm){
    float w = (f + .5 + (h1 - .5)*.35)/n*TAU, st = cyc(u_steps) + PI*mod(f, 2.) + h2*.7, up = max(0., sin(st))*step(.5, u_steps), go = .16*cos(st)*step(.5, u_steps), R = u_stride*(.82 + .4*h2), w2 = w + go; vec3 o = vec3(sin(w), 0., cos(w)), o2 = vec3(sin(w2), 0., cos(w2));
    a = o*.16 + vec3(0., .66, 0.); b = mix(o, o2, .5)*R*.5 + vec3(0., .72 + u_knee*(.35 + .3*h1) + .14*up*u_lift, 0.); c = o2*R*.84 + vec3(0., .34 + .16*h1 + .24*up*u_lift, 0.); d = o2*R + vec3(0., .01 + .32*up*u_lift, 0.);
  } else {
    float w = (f + .5)/n*TAU + .25, wv = sin(cyc(u_swayCycles) + f*2.1)*.12, e = u_reach + (h1 - .5)*.5 + wv; vec3 o = vec3(sin(w), 0., cos(w)), s = vec3(cos(w), 0., -sin(w));
    a = o*.14 + vec3(0., 1., 0.); b = a + o*.33*cos(e*.6) + vec3(0., .2*sin(e*.6) - .03, 0.) + s*.05*(h2 - .5); c = b + (o*cos(e*1.5) + vec3(0., sin(e*1.5), 0.) + s*.3*(h2 - .5))*.3; d = c + (o*cos(e*1.5 + .15) + vec3(0., sin(e*1.5 + .15), 0.))*.085;
  }
}
vec3 bentAt(vec3 a, vec3 b, vec3 c, vec3 d, float s){ float t = s*3.; vec3 p = vec3(0.); for(int i = 0; i < 3; i++){ float x = clamp(t + (float(i) - 1.)*.09, 0., 3.); p += x < 1. ? mix(a, b, x) : x < 2. ? mix(b, c, x - 1.) : mix(c, d, x - 2.); } return p/3.; }
// strip id of the limbs at s along it: its middle, and how thick
vec3 limb(int id, float s, out float r, out float kind){
  int L = int(u_legs + .5), A = int(u_arms + .5), leg = L*(1 + SPURS);
#if WHO > 0
  int most = leg + A*(1 + FINGERS); if(id >= most) return kinLimb(id - most, s, r, kind);
#endif
  vec3 a, b, c, d; bool arm = id >= leg; if(arm) id -= leg; float f = float(id), h = hs(f, 7.); int k = arm ? (id < A ? id : (id - A)/FINGERS) : id < L ? id : (id - L)/SPURS; kind = arm ? 1. : 0.;
  joints(k, arm, a, b, c, d); bool main1 = id < (arm ? A : L); float at = main1 || arm ? s : .1 + .75*(float((id - L) % SPURS) + h)/float(SPURS), t = at*3.; vec3 p = bentAt(a, b, c, d, at);
  if(!arm){
    float knob = exp(-pow((t - 1.)/.16, 2.)) + .8*exp(-pow((t - 2.)/.13, 2.)) + .5*exp(-t*t*8.); r = .045*u_bone*(1. - .62*at)*(1. + .75*knob)*(1. - smoothstep(.93, 1., at)*.95)*(.8 + .4*sin(at*31. + f)*sin(at*13.)); if(main1) return p;
    if(h > u_spurs){ r = 0.; return p; } vec3 q = normalize(vec3(hs(f, 8.) - .5, hs(f, 9.)*.8 - .15, hs(f, 10.) - .5) + 1e-3); float l = (.07 + .2*hs(f, 11.)*hs(f, 11.))*u_bone, r0 = r; r = min(r0*.75, .03*u_bone)*pow(1. - s, .8)*(1. + .4*sin(s*20. + f)); return p + q*(s*l + r0*.4) + vec3(0., -.35, 0.)*l*s*s + cross(q, vec3(0., 1., 0.))*l*.3*s*s;
  }
  if(main1){ r = .062*(1. - .3*s)*(1. + .16*sin(t*2.2))*(1. - .35*exp(-pow((t - 2.)/.22, 2.)))*sqrt(max(0., 1. - pow(max(0., s - .9)/.1, 2.))); return p; }
  float j = float((id - A) % FINGERS) - 2.; vec3 z = normalize(d - c), x = normalize(cross(z, WHO == 1 ? vec3(0., .02, 1.) : vec3(sin(float(k)*2.), .4, cos(float(k)*2.)))), y = cross(x, z); float l = j < -1.5 ? .075 : .115 - .012*abs(j), cl = .5 + .45*sin(cyc(u_swayCycles)*2. + f*1.3);
  p = j < -1.5 ? c + (d - c)*.3 - x*.035 : d - z*.012 + x*j*.019; r = .0135*(1. - .25*s)*sqrt(max(0., 1. - pow(max(0., s - .85)/.15, 2.))); return p + normalize(z + x*(j < -1.5 ? -1. : j*.16))*l*s + y*l*.55*cl*s*s; }
float bodyTurn(){ return WHO == 1 ? 0. : turnNow(); }
#if WHO > 0
${kin.vs}
// a wall, a screen or a cable, moved from the plain box to where this room has it
vec3 set(vec3 P, vec3 N){
  vec3 t = normalize(cross(N, vec3(.31, .87, .13))), b = cross(N, t), Q = place(P), n = cross(place(P + t*.02) - Q, place(P + b*.02) - Q); return done(Q, normalize(n*sign(dot(n, N) + 1e-9) + 1e-9));
}
#else
vec3 place(vec3 P){ return P; }
vec3 set(vec3 P, vec3 N){ return done(P, N); }
#endif
vec3 meshAt(int id, vec2 uv, float count){
  mixInks(); float e = .006, f = float(id);
  if(gPart == 0){                                                    // the room
    vec2 p = uv*2. - 1.; vec3 P, N; float m = 1.;
    if(id < 2){ float y = id == 0 ? 0. : TALL; P = vec3(p.x*ROOM, y, p.y*ROOM); N = vec3(0., id == 0 ? 1. : -1., 0.); vO = vec3(P.xz, 0.); m = id == 0 ? 2. : 1.; }
    else { float a = (f - 2.)*PI*.5; P = turned(vec3(p.x*ROOM, uv.y*TALL, -ROOM), a); N = turned(vec3(0., 0., 1.), a); vO = vec3(p.x*ROOM, uv.y*TALL - TALL*.5, 0.); }
    vM = vec4(f, id == 2 ? u_mural : 0., 0., m); vTone = vec3(1.); return set(P, N);
  }
  if(gPart == 1){                                                    // a screen: the grid's outer ring folds back into its sides
    float n = floor(u_screens + .5);
#if WHO == 1
    float ring = floor(u_halo + .5); if(f < ring - .5){              // the saint's halo: a ring of screens turning behind it
      float w = f/ring*TAU + cyc(u_haloTurns); vec2 p = uv*2. - 1., z = vec2(.24, .18); float side = step(.9, max(abs(p.x), abs(p.y))); p = clamp(p*1.5, -1., 1.);
      vO = vec3(p, z.x/z.y); vM = vec4(f + 3., hs(f, 7.), side, 3.); vTone = vec3(1.); return done(vec3(u_aside, 1.6, -.95 - .1*side) + vec3(sin(w), cos(w), 0.)*1.62 + vec3(rot(-w)*(p*z), 0.), side > .5 ? normalize(vec3(p, .3)) : vec3(0., 0., 1.));
    }
    f -= ring;
#endif
    float wall = mod(f, 4.), row = floor(f/4.), per = ceil(n/4.), h1 = hs(f, 1.), h2 = hs(f, 2.), h3 = hs(f, 3.); vec2 z = vec2(.2 + .34*h1*h1, .17 + .24*h2*h2); float lane = mod(row, 3.), x = ((floor(row/3.) + .5 + (h3 - .5)*.7)/max(1., ceil(per/3.))*2. - 1.)*(ROOM - .35), y = .62 + lane*.86 + (hs(f, 4.) - .5)*.45;
    if(wall < .5 && u_mural > .5 && abs(x) < 2.75) x = sign(x + .001)*(2.75 + .3*h3);
    vec2 p = uv*2. - 1.; float side = step(.9, max(abs(p.x), abs(p.y))); p = clamp(p*1.5, -1., 1.); float out1 = .05 + .3*hs(f, 5.) + .16*row/max(per, 1.), tip = (hs(f, 6.) - .5)*.25, a = wall*PI*.5; vec2 w = rot(tip)*(p*z);
    vec3 P = vec3(x + w.x, clamp(y + w.y, .05, TALL), -ROOM + mix(out1, 0., side) + p.y*.06); vO = vec3(p, z.x/z.y); vM = vec4(f + 3., hs(f, 7.), side, 3.); vTone = vec3(1.); return set(turned(P, a), turned(side > .5 ? normalize(vec3(p, .3)) : vec3(0., 0., 1.), a));
  }
  if(gPart == 2){                                                    // a mound of cloth down each side
    float sd = id == 0 ? -1. : 1., z = (uv.x*2. - 1.)*ROOM; vec3 P[3]; for(int i = 0; i < 3; i++){ float v = uv.y + (i == 1 ? .012 : 0.), zz = z + (i == 2 ? .04 : 0.), x = v*2.35, l = vnoise3(vec3(zz*1.15, x*.9, sd*4.)), l2 = vnoise3(vec3(zz*3.1, x*2.6, sd*9. + 2.)), hump = smoothstep(0., .5, v)*(1. - .45*smoothstep(.6, 1., v)); P[i] = vec3(sd*(ROOM + .1 - 2.35 + x), 0., zz); P[i].x -= sd*.16*(l2 - .5)*smoothstep(.4, 0., v); P[i].y = -.01 + u_mounds*hump*(.18 + 1.15*l*l + .2*l2) + .012*sin(cyc(u_flow) + zz*4. + x*3.)*hump; }
    vec3 N = normalize(cross(P[2] - P[0], P[1] - P[0])); if(N.y < 0.) N = -N; vO = vec3(uv.y*2.35 + P[0].y*.8, z, sd); vM = vec4(f, 0., 0., 4.); vTone = vec3(1.); return set(P[0], N);
  }
#if WHO > 0
  if(gPart == 3) return kinBody(id, uv);
  if(gPart == 7) return kinBit(id, uv);
#else
  if(gPart == 3){
    float a = uv.y*TAU, tn = turnNow() + (id == 1 ? .1*sin(cyc(u_swayCycles)) : 0.), s = clamp(uv.x, .0015, .9985); vec3 Q[5]; for(int i = 0; i < 5; i++) Q[i] = bodyAt(id, s + (i == 1 ? e : i == 2 ? -e : 0.), a + (i == 3 ? .012 : i == 4 ? -.012 : 0.)); vec3 P = Q[0], du = Q[1] - Q[2], da = Q[3] - Q[4], N = normalize(cross(da, du) + 1e-9); if(dot(N, P - vec3(0., id == 1 ? .98 + .3*u_head : .9, 0.)) < 0.) N = -N;
    vO = vec3(a, uv.x, float(id)); vM = vec4(f, 0., 0., 5.); vTone = P; P.y += bob(); return done(stood(P, tn), turned(N, tn));
  }
#endif
  if(gPart == 4){
    float r, r1, k, s = uv.x, a = uv.y*TAU, s1 = s < .97 ? s + .02 : s - .02; vec3 c, t; for(int i = 1; i >= 0; i--){ t = c; r1 = r; c = limb(id, i == 0 ? s : s1, r, k); } t = (t - c)*(s1 > s ? 1. : -1.); if(r <= 0. && s < .5) return none(); float len = length(t); t = normalize(t + 1e-6);
    vec3 b = normalize(cross(t, vec3(.23, .17, .96))), n = cross(t, b), d = b*cos(a) + n*sin(a); float rough = k < .5 ? .5 + .75*vnoise3(vec3(cos(a)*1.4, sin(a)*1.4, s*15. + f*3.)) + .45*pow(1. - abs(vnoise3(vec3(cos(a)*2.4, sin(a)*2.4, s*34. + f))*2. - 1.), 2.) : 1.; float slope = clamp((r1 - r)*(s1 > s ? 1. : -1.)/max(len, 1e-3), -2., 2.);
    vec3 P = c + d*r*rough, N = normalize(d - t*slope); float tn = bodyTurn(); vO = vec3(s, a, f); vTone = P*1.; vM = vec4(f, k, 0., k < .5 ? 6. : 5.); if(k > .5) vO = vec3(a, s, 2.);
#if WHO > 0
    if(k > 1.5){ vM.w = k < 2.5 ? 8. : k < 3.5 ? 12. : 13.; vM.x = f + u_pills + 2.; vO = vec3(k > 3.5 ? .2 : s, a, 0.); if(k < 2.5) vTone = ink(floor(2. + 6.*hs(f, 14.)))*(.55 + .45*step(.5, fract(s*14.))); }
#endif
    P.y += bob()*(k > .5 ? 1. : smoothstep(0., .6, c.y)); return done(stood(P, tn), turned(N, tn));
  }
  if(gPart == 5){                                                    // a cable from the ceiling to a wall or the ceiling again, sagging
    float h1 = hs(f, 1.), h2 = hs(f, 2.), h3 = hs(f, 3.), h4 = hs(f, 4.), wall = mod(f, 4.), x0 = (h1*2. - 1.)*(ROOM - .2), x1 = x0 + (h2 - .5)*2.2; vec3 A = vec3(x0, TALL - .02, -ROOM + .1 + .9*h3*h3), B = h4 < .6 ? vec3(x1, TALL - .1 - 2.2*h2*h1, -ROOM + .22) : vec3(x1, TALL, -ROOM + .1 + h2); float sag = .25 + 1.1*h3*h4, s = uv.x, th = uv.y*TAU, w = .008 + .02*hs(f, 5.)*hs(f, 6.);
    vec3 m0 = mix(A, B, s) - vec3(0., sag*4.*s*(1. - s), 0.) + vec3(.03*sin(T + s*4. + f)*sin(PI*s), 0., .02*sin(s*17. + f)), t = normalize(B - A - vec3(0., sag*4.*(1. - 2.*s), 0.)), b = normalize(cross(t, vec3(.23, .17, .96))), n = cross(t, b), N = b*cos(th) + n*sin(th);
    if(h4 > .8) w *= 2.5; float q = wall*PI*.5; vTone = ink(floor(hs(f, 7.)*8.))*(h4 > .4 ? 1. : .25); vO = vec3(s, th, 0.); vM = vec4(f + u_pills + 2., 0., 0., 8.); return done(place(turned(m0 + N*w, q)), turned(N, q));
  }
  // things in the air, and the gold collar
  float a = uv.y*TAU, s = uv.x; vec3 d = vec3(cos(a), 0., sin(a)); int np = int(u_pills + .5), ne = int(u_eyes + .5);
  if(id == 0){ if(WHO > 0) return none(); float b = s*TAU, w = .35 + .015*sin(a*3.); vec3 P = vec3(d.x*(w + .032*cos(b)), .66 + .045*sin(b) + .012*sin(a*2.), d.z*(w + .032*cos(b))*.95), N = vec3(d.x*cos(b), sin(b), d.z*cos(b)); float tn = turnNow(); vO = vec3(s, a, 0.); vTone = ink(6.); vM = vec4(0., 0., 0., 7.); P.y += bob(); return done(stood(P, tn), turned(N, tn)); }
  bool stalk = id > np + ne && id <= np + 2*ne; int own = stalk ? id - ne : id; f = float(own); float h1 = hs(f, 1.), h2 = hs(f, 2.), h3 = hs(f, 3.), h4 = hs(f, 4.), w = h1*TAU, big = own <= np ? 1. : own <= np + ne ? 1.25 : 1.1; float R = (own <= np ? .5 + 2.3*sqrt(h2) : .75 + 1.2*h2);
  bool dart = own > np + ne && !stalk && h2 < u_stuck; vec3 C = vec3(sin(w)*R, .25 + 2.1*h3, cos(w)*R); float k1 = floor(1. + 2.*h4); C += u_drift*.32*vec3(sin(T*k1 + h1*40.), cos(T + h2*40.), sin(T + h3*40.)); C.y = max(C.y, .09);
  vec3 ax = normalize(vec3(sin(h4*40. + T*floor(1. + 2.*h2)), .35 + cos(h3*30. + T), cos(h4*40. + T*floor(1. + 2.*h2)))), bx = normalize(cross(ax, vec3(.12, .9, .31))), cx = cross(ax, bx); if(dart){ float yy = (h3 - .35)*1.7, tn = turnNow(); vec3 o = vec3(sin(w)*cos(yy), sin(yy), cos(w)*cos(yy)); C = turned(o*vec3(1., 1.2, 1.)*(.32*u_head*(1.02 + .25*h4) + .15*u_prop) + vec3(0., .98 + .3*u_head + bob(), 0.), tn) + vec3(u_aside, 0., 0.); ax = turned(-o, tn); bx = normalize(cross(ax, vec3(.12, .9, .31))); cx = cross(ax, bx); } vec3 eye, ea, eu, ei; viewer(eye, ea, eu, ei); float r, y; vec2 g; float sc = u_prop*big*smoothstep(.55, 1.15, distance(C, eye)); if(!dart && own > np){ float d = dot(C - eye, ei), D = dot(vec3(0., EYE, 0.) - eye, ei); if(d < D) sc *= smoothstep(.45, .8, abs(dot(C - eye, ea))/max(d, .1)*D); } if(sc < .01) return none();
  if(own <= np){ sc *= .6 + .9*h4*h4; float L = .052, q = .021, z = s*2. - 1., t = z*(L + q); y = t; r = abs(t) < L - 0. ? q : q*sqrt(max(0., 1. - pow((abs(t) - L)/q, 2.))); g = vec2(1., abs(t) < L ? 0. : (abs(t) - L)*sign(t)/max(r, 1e-4)); vTone = ink(floor(hs(f, 9.)*7.) + 1.); if(hs(f, 9.) < .15) vTone = ink(7.); vM = vec4(f, 0., 0., 8.);
#if WHO == 2
    float qb = (s - .5)*PI; r = .04*cos(qb); y = .04*sin(qb); g = vec2(cos(qb), sin(qb)); vTone = mix(ink(7.), vec3(.95), .6); vM.x += u_pills + 2.;          // bubbles
#endif
  }
  else if(own <= np + ne && !stalk){ float q = (s - .5)*PI; r = .1*cos(q); y = .1*sin(q) ; g = vec2(cos(q), sin(q)); vTone = vec3(.93, .9, .86); vM = vec4(f, 0., 0., 9.); }
  else if(stalk){ vec3 p0 = -ax*.09; float l = .42 + .3*h4; float q = s*l; vec3 m0 = p0 - ax*q + bx*.16*sin(q*7. + h1*9. + T) *s + vec3(0., -.5, 0.)*q*q, m1 = p0 - ax*(q + .01) + bx*.16*sin((q + .01)*7. + h1*9. + T)*(s + .01/l) + vec3(0., -.5, 0.)*(q + .01)*(q + .01), t = normalize(m1 - m0), b = normalize(cross(t, vec3(.23, .17, .96))), n = cross(t, b), N = b*cos(a) + n*sin(a); r = .026*sqrt(max(0., 1. - pow(max(0., s - .93)/.07, 2.))); vTone = ink(floor(2. + hs(f, 9.)*6.)); vO = vec3(s, a, 0.); vM = vec4(f, 0., 0., 8.); return done(C + (m0 + N*r)*sc, N); }
  else { y = (s - .5)*.42; float b = y + .21; r = b < .012 ? .034*smoothstep(0., .004, b) : b < .1 ? .008 : b < .11 ? .036 : b < .3 ? .025 : b < .32 ? .012 : .0022*(1. - smoothstep(.41, .42, b)); g = vec2(1., 0.); vTone = b > .11 && b < .3 ? mix(ink(7.), vec3(.9), .25) : b < .11 ? vec3(.2) : vec3(.75); vM = vec4(f, 0., 0., 8.); }
  vec3 P = C + (ax*y + (bx*cos(a) + cx*sin(a))*r)*sc, N = normalize((bx*cos(a) + cx*sin(a))*g.x + ax*g.y + 1e-6); vO = vec3(y*10., a, s); return done(P, N);
}
#endif
#ifdef MESH_FS
in vec3 vN, vP, vO, vTone; flat in vec4 vM;
` + FEVER_PICTURES + `
void meshCut(){ if(vM.w < 3.5) discard; }                              // the room itself casts no shadow
vec3 lin(vec3 c){ return pow(max(c, .003), vec3(2.2)); }
vec4 meshShade(){
  mixInks(); vec3 eye, ea, eu, ei; viewer(eye, ea, eu, ei); vec3 V = normalize(eye - vP), N = normalize(vN); float m = vM.w, shine = 0., sharp = 60., own = 0., hollow = 1.; vec3 c = vTone; bool idol = m > 4.5 && m < 5.5, bone = m > 5.5 && m < 6.5; if(idol && dot(N, V) < 0.) N = -N;
  // which picture is here, if any
  vec2 at2 = vec2(0.); float shape = 1., which = 0., kind = 9., rim = 0., over = 0.;
  if(m < 1.5){                                                       // a wall: the face, or pictures laid over one another at three sizes, over something drawn out of shape
    if(vM.y > .5 && abs(vO.x) < 2.6){ at2 = vec2(vO.x/1.75, vO.y/1.4 - .22); shape = 1.15; which = 5.; kind = FACE; over = 1.; own = .55; }
    else {
      kind = TAFFY; at2 = vO.xy*1.3 + vM.x; which = 40.; over = .45; own = .3;
${kin.wall || ''}      for(int i = 0; i < ${kin.sheets ?? 4}; i++){ float z = i == 0 ? 1.35 : i == 1 ? .85 : i == 2 ? .52 : .27; vec2 g = (vO.xy + vec2(3.7, 5.1)*float(i + 1) + vM.x*4.3)/z, c0 = floor(g); float k = hash12(c0 + vec2(float(i)*17., vM.x)); if(k > (i == 0 ? .8 : i == 3 ? .2 : .5)) continue; vec2 h = vec2(.28 + .2*hs(k, 1.), .2 + .28*hs(k, 2.)), q = (g - c0 - .5 - (vec2(hs(k, 3.), hs(k, 4.)) - .5)*(1. - 2.*h))/h; if(max(abs(q.x), abs(q.y)) < 1.){ at2 = q; shape = h.x/h.y; gFine = clamp(z*1.1, .3, 1.); k *= 2.; which = floor(k*97.) + 9.; kind = hs(k, 5.); if(kind < .3 && hs(k, 8.) < .45) kind = .4 + kind; rim = max(abs(q.x), abs(q.y)); over = .5 + .5*hs(k, 7.); if(kind > .9 && kind < .97) kind = TAFFY; } }
    }
  } else if(m < 2.5){ kind = TAFFY; at2 = vO.xy*vec2(.9, .7); which = 2.; }
  else if(m < 3.5){ float fr = .86 + .08*hs(vM.x, 9.); rim = max(abs(vO.x), abs(vO.y)); if(vM.z < .001 && rim < fr){ kind = vM.y; at2 = vO.xy/fr; shape = vO.z; which = vM.x; } rim -= fr; }
  else if(m < 4.5){ vec2 g = vO.xy*vec2(1.3, 1.) + .25*vec2(sin(vO.y*2.), sin(vO.x*3.)); float k = hash12(floor(g) + 3.); kind = TAFFY; at2 = vO.xy*vec2(1.1, .8); which = vO.z*3. + 20.; over = 1.; if(k < .22){ kind = .3 + k*3.2; at2 = fract(g)*2. - 1.; which = 31. + floor(k*50.); over = .6; } }
#if WHO > 0
  if(m > 9.5 && m < 10.5){ kind = vM.y; at2 = vO.xy; which = vM.x; over = 1.; own = .4; }
#endif
  vec3 pic = kind < 8. ? picture(at2, shape, which, kind) : vec3(0.);
  // how a surface leans because of the noises in it (xyz), and the noises (w), at three sizes
  vec4 G[3]; G[0] = G[1] = G[2] = vec4(0.);
  if(idol || bone || m > 11.5) for(int j = 0; j < 3; j++){ vec3 q = vTone*(j == 0 ? (idol ? 30. : 34.) : j == 1 ? (idol ? 7. : 11.) : idol ? 75. : 90.) + float(j)*3.; vec4 v; for(int i = 0; i < 4; i++) v[i] = vnoise3(q + (i == 0 ? vec3(.09, 0., 0.) : i == 1 ? vec3(0., .09, 0.) : i == 2 ? vec3(0., 0., .09) : vec3(0.))); G[j] = vec4((v.xyz - v.w)/.09, v.w); }
  vec4 g = G[0], g2 = G[1], g3 = G[2]; float patchy = 0.; if(m > 1.5 && m < 2.5 || idol || bone || m > 8.5) patchy = vnoise3(m > 9.5 ? vTone*4. : m < 2.5 ? vec3(vO.xy*vec2(2.6, .8), 12.) : m > 8.5 ? vec3(cos(vO.y)*3., sin(vO.y)*3., vO.x*2.) : idol ? vTone*vec3(9., 4., 9.) + 7. : vTone*6. + 9.);
#if WHO > 0
  if(m > 9.5){ ${kin.skin}; } else
#endif
  if(kind < 0.) c = pic; else if(m < 1.5) c = pushed(rim > .95 ? (hs(which, 6.) < .4 ? ink(0.) : ink(1.)*.4) : pic*over, hash12(floor(vO.xy*2.)));
  else if(m < 2.5){                                                  // floor: a green cloth with everything on it smeared
    float edge = abs(abs(vP.x) - 1.12); c = mix(ink(0.), ink(1.), .62)*(.8 + .4*hash12(floor(vO.xy*160.))*patchy + .2*patchy); c = mix(c, pic, abs(vP.x) > 1.12 ? 1. : .85*smoothstep(.54, .7, patchy));
    c = mix(c, ink(0.)*1.2, smoothstep(.022, .012, edge)); own = .12*smoothstep(.022, .012, edge); c = mix(c, ink(1.)*.4, smoothstep(.012, .004, abs(edge - .03))); shine = .25;
  } else if(m < 3.5){                                                // a screen and its case
    if(kind < 8.){ c = pushed(pic, hs(vM.x, 11.)); own = .62; }
    else { float h = hs(vM.x, 10.); c = h < .55 ? ink(0.)*.8 : h < .8 ? ink(3.)*.7 : ink(1.); c *= .65*(1. - .6*step(.5, fract(vO.y*9.))*step(.95, abs(vO.x))*step(vM.z, .001))*(1. - .55*step(.001, vM.z))*(1. - .5*smoothstep(.03, .0, rim)); shine = .5; }
  } else if(m < 4.5){ c = pushed(pic, .5*hash12(floor(vO.xy*.8)))*over; shine = .35; }
  else if(m < 5.5){                                                  // the idol: weathered marble and cloth, with a leather hood and black straps
    float vein = smoothstep(.035, .0, abs(g2.w - .5)), dirt = smoothstep(.42, .72, patchy*.6 + .5*g.w);
    vec3 pale = mix(vec3(.72, .7, .71), vec3(.96, .94, .93), smoothstep(.25, .7, g2.w)); c = mix(ink(floor(3.5 + 4.*g2.w)), pale, u_pale); c = mix(c, vec3(.2, .17, .16), dirt*(.7 - .3*u_pale)); c *= 1. - .3*vein; N = normalize(N - .11*g.xyz - .06*g2.xyz - .05*g3.xyz); shine = .35; sharp = 40.; hollow = .5 + .7*g2.w;
    if(vO.z > .5 && vO.z < 1.5){
      float n = max(1., floor(u_faces + .5)), a = vO.x, y = (vO.y - .5)*PI, wd = TAU/n, x = mod(a + wd*.5, wd) - wd*.5, edge = .42 + .16*sin(a - 1.) + .07*sin(a*3.), fx = n < 1.5 ? x : x*min(1.3, 1. + n*.07), band = smoothstep(.2, .11, abs(y + .28 - .34*sin(a - .5) - .1*sin(a*2.)))*u_wraps;
      if(y > edge && u_hood > .02){ c = vec3(.055, .052, .056)*(.7 + .9*g3.w); N = normalize(vN); if(dot(N, V) < 0.) N = -N; N = normalize(N - .05*g3.xyz - .1*g2.xyz); shine = 2.2; sharp = 22.; float seam = min(abs(y - edge - .06), abs(abs(sin(a*1.5)) - .05)*.6); if(seam < .012) c = fract((a*1.7 + y*2.)*9.) < .5 ? vec3(.5, .46, .4) : vec3(.01); }
      else if(band > .5){ float rib = .5 + .5*sin(y*34. + a*3.); c = mix(c, vec3(.74, .7, .66), .5)*(.55 + .6*rib)*(.8 + .4*step(.5, fract(vTone.y*160.))); if(band < .75) c = vec3(.06); }
      else { vec2 o = vec2(abs(fx) - .36, y - .085); float lid = length(o/vec2(.13, .06)); c *= 1. - .75*exp(-pow(length(o/vec2(.26, .17)), 4.)); float top = .024 - 5.*o.x*o.x; if(lid < .95 && o.y < top){ float ir = length(o); c = (ir < .017 ? vec3(.01) : ir < .042 ? mix(vec3(.3, .36, .38), ink(5.), .2)*(.85 + .3*sin(atan(o.y, o.x)*23.)) : vec3(.66, .62, .6))*smoothstep(top, top - .035, o.y); shine = 2.; sharp = 260.; } else if(lid < 1.) c *= .55;
        c = mix(c, vec3(.33, .16, .17), .65*smoothstep(1.1, .75, length(vec2(fx/.22, (y + .43)/.1)))); c = mix(c, vec3(.05), .9*smoothstep(.02, .008, abs(y + .428 + .1*fx*fx))*smoothstep(.24, .2, abs(fx)));
        float tear = smoothstep(.02, .006, abs(abs(fx) - .37 - .02*sin(y*14.) + .02*g.w))*smoothstep(.03, -.02, y)*smoothstep(-1., -.2, y); c = mix(c, vec3(.04), tear*.75); }
    } else if(vO.z < .5){
      float a = vO.x, y = vO.y, s1 = abs(fract((y*1.6 + a*2./TAU) + .1*sin(a*3.)) - .5), s2 = abs(fract((y*1.3 - a/TAU) + .3) - .5), wind = abs(fract(y*7. + a*.5 + .7*sin(a*2. + 1.)) - .5)*2.; if(s1 > .455 || s2 > .47){ c = vec3(.04); shine = 1.4; } else c *= (1. - .5*pow(wind, 4.)*min(u_wraps, 1.))*(.85 + .3*step(.5, fract(vTone.y*170.)));
    }
  } else if(m < 6.5){                                                // bone and bark
    float n = g2.w, d = smoothstep(.3, .62, g.w*.55 + n*.55); vec3 dark = vec3(.06, .05, .05), mid = vec3(.34, .28, .25), light = vec3(.78, .74, .7); c = mix(dark, mid, d*(.6 + .7*g3.w)); c = mix(c, light, smoothstep(.5, .72, n*.8 + .3*g3.w)*.8); N = normalize(N - .07*g3.xyz); c = mix(c, ink(5.)*.35, smoothstep(.66, .8, patchy)*.35); N = normalize(N - .55*g.xyz*.5 - .5*g2.xyz*.4); hollow = mix(.45, 1.1, d); shine = .45; sharp = 24.;
  } else if(m < 7.5){ float slat = step(.3, fract(vO.y/TAU*30.)); c = mix(vec3(.03), mix(c, vec3(.6, .42, .13), .8), slat); shine = 2.4; sharp = 60.; }
  else if(m < 8.5){ shine = 1.3; sharp = 120.; if(vO.x < 0. && vM.x < u_pills + .5 && hs(vM.x, 12.) < .35) c = mix(c, vec3(.95), .85); }
  else { float up = vO.x/10.; float q = acos(clamp(up/.1, -1., 1.)); c = mix(c, ink(5.)*.8, .5*smoothstep(.55, .75, patchy*smoothstep(.6, 1.6, q))); float fib = .75 + .3*sin(vO.y*23. + 3.*sin(vO.y*7.)); c = q < .2 ? vec3(.015) : q < .46 ? mix(ink(4.), vec3(.35, .4, .42), .5)*fib : q < .5 ? vec3(.1) : c; shine = 2.; sharp = 260.; }
  c = lin(clamp(c, 0., 1.6)); vec3 at = vP - vec3(0., .9, 0.), q = sunSpace(at, meshSize()); vec2 sun = vec2(1., .02); if(all(lessThan(abs(q - .5), vec3(.49))) && m > 1.5) sun = mix(sun, sunlight(at, N, meshSize()), u_shadow);
  float nl = dot(N, SUN), nv = clamp(dot(N, V), 0., 1.), room = u_room < .5 ? 0. : 1.; vec3 fill = mix(vec3(.34, .33, .36), vec3(.62, .62, .66), .5 + .5*N.y) + room*.16*(ink(0.)*max(0., N.x) + ink(2.)*max(0., -N.x));
  vec3 o = c*(vec3(2.3, 2.2, 2.1)*max(nl, 0.)*sun.x + fill*hollow + .5*max(0., dot(N, normalize(vec3(-.7, .1, -.6))))); vec3 Hh = normalize(SUN + V), R = reflect(-V, N); float win = smoothstep(.5, .85, dot(R, normalize(vec3(.45, .75, .45)))) + .6*smoothstep(.08, .0, abs(R.y - .25))*step(0., R.x);
  o += u_gloss*shine*(.35*pow(max(dot(N, Hh), 0.), sharp)*sun.x*2. + win*(.05 + .5*pow(1. - nv, 5.))*.8);
  if(kind < 8.){ own = m < 1.5 || m > 2.5 && m < 3.5 ? mix(own, .92, u_neon) : max(own, .45*u_neon); if(kind >= 0.) c = max(vec3(0.), mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1. + .9*u_neon)); }
  if(own > 0.) o = mix(o, c*(1.35 + 1.9*u_neon*step(0., kind)), own);   // lit pictures, past white light and into neon
  if(m < 5. && u_room > 1.5) o *= mix(1., .8, smoothstep(2.4, 5.6, length(vP - eye)));
#if WHO > 0
  ${kin.air}
#endif
  o = o/(1. + o*.32); o = pow(max(o, 0.)*1.12, vec3(1./2.2)); return vec4(o, 1.);
}
#endif
#ifndef POINTS_VS
#ifndef MESH_FS
vec3 soft(vec2 st, float lod){ vec2 e = exp2(lod)/uRes; vec3 c = vec3(0.); for(int i = 0; i < 9; i++){ vec2 o = vec2(i % 3, i/3) - 1.; c += textureLod(uPts, st + o*e*.8, lod).rgb*(o.x == 0. ? 2. : 1.)*(o.y == 0. ? 2. : 1.); } return c/16.; }
vec3 image(vec2 p){
  vec2 st = ((p*uZoom - uShift)*uRes.y/uRes + 1.)*.5; vec4 a = textureLod(uPts, st, 0.); float l = log2(max(uRes.y, 64.)/1080.); vec3 x = a.rgb;
  if(u_glow > .001){ vec3 g = soft(st, max(l + 4., 0.))*.4 + soft(st, max(l + 6., 0.))*.6; x += u_glow*.7*g*g*(1. - x*.6)*a.a; }
  // the flat light of a phone picture of a screen: blacks lifted, whites held down
  x = mix(x, x*vec3(.76, .74, .77) + vec3(.09, .085, .095)*a.a, u_flat); vec4 c = vec4(background(gl_FragCoord.xy/uRes), 1.); return bgDone(vec4(c.rgb*(1. - a.a) + x, 1. - a.a));
}
#endif
#endif
`;
SCENES.fever = {
  name:'Fever room', kind:'2d', group:'forms', bg:true, image:true, focus:-2.24,
  params:[
    ['faces','Faces round the head',1,4,1,3,I], ['head','Head size',.4,1.8,.01,1.42], ['crust','Crust of ornament',0,1.5,.01,.7], ['hood','Leather hood',0,1,.01,1], ['wraps','Wrapped cloth',0,2,.01,1], ['arms','Arms',0,6,1,4,I], ['reach','Arms raised',-1,1.2,.01,.85],
    ['legs','Legs',0,12,1,8,I], ['stride','Legs spread',.4,1.8,.01,1.25], ['knee','Knees raised',0,1.6,.01,.55], ['stand','How high it stands',-.2,.8,.01,.22], ['bone','Leg thickness',.3,2.5,.01,1.5], ['spurs','Spurs on the legs',0,1,.01,.8],
    ['room','Room: none · floor · whole',0,2,1,2,I], ['screens','Screens on the walls',0,72,1,48,I], ['mounds','Draped mounds',0,1.5,.01,.8], ['mural','Face on the end wall',0,1,1,1,B], ['yours','Your picture on the screens',0,1,.01,.6],
    ['cables','Hanging cables',0,120,1,46,I], ['pills','Pills',0,200,1,80,I], ['eyes','Eyes on stalks',0,20,1,8,I], ['needles','Syringes',0,30,1,14,I], ['stuck','Syringes stuck in the head',0,1,.01,.6], ['prop','Size of what floats',.3,2.5,.01,1], ['drift','How far it drifts',0,2,.01,.7],
    ['aside','Idol stands aside',-2,2,.01,0], ['yaw','Walk round',-3.142,3.142,.01,.25], ['height','Eye height',-1,1.8,.01,.12], ['dist','Distance',1,3.3,.01,2.55], ['wide','Lens: long → wide',.5,2,.01,1.1],
    ['spin','Idol turns / loop',-3,3,1,1,I], ['steps','Steps / loop',0,16,1,4,I], ['lift','How high it steps',0,1,.01,.5], ['turns','Walk round it: turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.4], ['swayCycles','Sway cycles / loop',1,6,1,1,I], ['flow','Cloth flows: cycles / loop',-6,6,1,1,I],
    ['stretch','Pictures pulled into threads',0,1,.01,.8], ['neon','Pictures glow like neon',0,1,.01,.6], ['push','Colours pushed past the top',0,1,.01,.35], ['glitch','Bad signal on the screens',0,1,.01,.5],
    ['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['pale','Idol: stained → pale',0,1,.01,.94], ['gloss','Gloss',0,2,.01,.8], ['flat','Flat grey light',0,1,.01,.45], ['shadow','Shadows and dark creases',0,1,.01,.85], ['lens','Blur what is near or far',0,1,.01,0], ['glow','Glow',0,2,.01,.3],
  ],
  groups:{faces:'Shape', head:'Shape', crust:'Shape', hood:'Shape', wraps:'Shape', arms:'Shape', reach:'Shape', legs:'Shape', stride:'Shape', knee:'Shape', stand:'Shape', bone:'Shape', spurs:'Shape', room:'Wall', screens:'Wall', mounds:'Wall', mural:'Wall', yours:'Wall',
    cables:'Wall', pills:'Details', eyes:'Details', needles:'Details', stuck:'Details', prop:'Details', drift:'Details', aside:'Layout', yaw:'Layout', height:'Layout', dist:'Layout', wide:'Layout',
    spin:'Animation', steps:'Animation', lift:'Animation', turns:'Animation', sway:'Animation', swayCycles:'Animation', flow:'Animation', stretch:'Glow & effects', neon:'Glow & effects', push:'Glow & effects', glitch:'Glow & effects', glow:'Glow & effects',
    colSpan:'Colour & shading', offset:'Colour & shading', pale:'Colour & shading', gloss:'Colour & shading', flat:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading'},
  mesh:[
    {rows:2, cols:2, count: p => +p.room > 1.5 ? 6 : +p.room > .5 ? 1 : 0},                                   // floor, ceiling, walls
    {rows:7, cols:7, count: p => +p.room > 1.5 ? Math.round(+p.screens) : 0},                                 // screens
    {rows:90, cols:60, sunCols:40, count: p => +p.room > .5 && +p.mounds > .01 ? 2 : 0},                      // mounds
    {rows:150, cols:170, sunCols:80, count: () => 2},                                                         // the wrapped body, the head
    {rows:40, cols:14, sunCols:8, count: p => Math.round(+p.legs)*(1 + FEVER_SPURS) + Math.round(+p.arms)*(1 + FEVER_FINGERS)},
    {rows:40, cols:7, count: p => +p.room > 1.5 ? Math.round(+p.cables) : 0},                                // cables
    {rows:26, cols:19, sunCols:10, count: p => 1 + Math.round(+p.pills) + 2*Math.round(+p.eyes) + Math.round(+p.needles)},
  ],
  points:{keys:['legs', 'arms', 'pills', 'eyes', 'needles', 'screens', 'cables', 'room'], cpu:[], count: () => [1, 1]},
  glsl: feverGLSL()
};
