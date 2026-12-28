/* Four more rooms in the mould of Fever room (02q-fever.js): the same collaged pictures, light, props and heads, each with
   another creature in another shape of room.
     Static saint     a tower of heads with a fan of arms, in a tall round well
     Drowned signal   a jellyfish with a head hanging in its bell, in a flooded hall
     Signal moth      a furred moth whose wings are pictures, in a hive
     Gullet           a worm with rings of teeth and a head on its tongue, in a ribbed throat
   Each hands feverGLSL its own GLSL: place() bends the plain box into the room, kinBody() draws the big surfaces, kinLimb()
   the tubes, kinBit() the small things, kinJoints() says where shared arms and legs go. */
// what every one of them needs: a surface from kinAt(id, along, round), leaning the way its neighbours do
const KIN_BODY = `
vec3 kinAt(int id, float u, float a); vec3 kinCore(int id); void kinLook(int id, float u, float a);
vec3 kinBody(int id, vec2 uv){
  float a = uv.y*TAU, s = clamp(uv.x, .002, .998); vec3 Q[5]; for(int i = 0; i < 5; i++) Q[i] = kinAt(id, s + (i == 1 ? .006 : i == 2 ? -.006 : 0.), a + (i == 3 ? .012 : i == 4 ? -.012 : 0.));
  vec3 N = normalize(cross(Q[3] - Q[4], Q[1] - Q[2]) + 1e-9); if(dot(N, Q[0] - kinCore(id)) < 0.) N = -N; kinLook(id, uv.x, a); return done(Q[0], N);
}
// a head as Fever room has it, about its own middle, and how it is painted
vec3 headAt(float u, float a){ return bodyAt(1, u, a) - vec3(0., .98 + .3*u_head, 0.); }
void headLook(int id, float u, float a){ float y = (u - .5)*PI; vO = vec3(a, u, 1.); vM = vec4(float(id), 0., 0., 5.); vTone = vec3(sin(a)*cos(y), sin(y), cos(a)*cos(y))*.42 + float(id)*3.; }
// a small ball at C that looks along z, painted as an eye
vec3 eyeball(vec3 C, vec3 z, float r, vec2 uv, float f){ float q = (uv.x - .5)*PI, a = uv.y*TAU; vec3 x = normalize(cross(z, vec3(.12, .9, .31))), y = cross(z, x), n = z*sin(q) + (x*cos(a) + y*sin(a))*cos(q); vO = vec3(sin(q), a, uv.x); vM = vec4(f, 0., 0., 9.); vTone = vec3(.93, .9, .86); return done(C + n*r, n); }
// a tooth or a thorn from C along z
vec3 tooth(vec3 C, vec3 z, float l, float w, vec2 uv, float f){ float s = uv.x, a = uv.y*TAU; vec3 x = normalize(cross(z, vec3(.12, .9, .31))), y = cross(z, x), d = x*cos(a) + y*sin(a); float r = w*pow(1. - s, .65)*(.75 + .5*s*(1. - s)*4.*.5); vO = vec3(s, a, 0.); vM = vec4(f + u_pills + 2., 0., 0., 8.); vTone = mix(ink(6.)*.55 + .2, vec3(.96, .93, .86), smoothstep(0., .35, s)); return done(C + z*l*s + d*r + x*l*.18*s*s, normalize(d + z*w/l)); }
`;
const KIN_SKIN = extra => `
    if(m < 10.5){ c = pushed(pic, .3); shine = .7; sharp = 50.; ${extra || ''} }
    else if(m < 12.5){                                               // wet flesh, veined
      float vein = smoothstep(.05, 0., abs(g2.w - .5)); c = mix(mix(ink(5.), vec3(.55, .16, .2), .45), mix(ink(2.), vec3(.95, .7, .68), .5), smoothstep(.3, .75, g2.w*.7 + .3*g.w)); c = mix(c, ink(4.)*.5, vein*.75); c *= .6 + .6*g3.w; N = normalize(N - .1*g.xyz - .22*g2.xyz); shine = 2.; sharp = 45.; hollow = .55 + .7*g2.w;
    } else {                                                         // fur, in bands
      float band = sin(vO.x*34. + 3.*g2.w); c = mix(ink(1.)*.7 + .05, mix(ink(3.), vec3(.9, .85, .78), .4), smoothstep(-.3, .5, band)); c = mix(c, ink(5.), .7*smoothstep(.55, .75, patchy)); c *= .35 + 1.1*g.w; N = normalize(N - .5*g.xyz*.6); shine = .3; hollow = .5 + .8*g.w; }
`;
const SAINT_GLSL = KIN_BODY + `
vec3 place(vec3 P){ float m = max(abs(P.x), abs(P.z)), l = length(P.xz); P.xz *= 1.06*m/max(l, 1e-3); P.y *= 1. + .55*smoothstep(1., TALL, P.y); return P; }
float swing(float k){ return .1*sin(cyc(u_swayCycles) - k*.45); }
bool kinJoints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d){
  float f = float(k), n = max(1., floor(u_arms + .5)), ring = mod(f, 3.), w = mix(-.62, PI + .62, (f + .5)/n) + swing(f), L = (.8 + .3*ring)*(.45 + .75*u_reach); vec3 o = vec3(cos(w), sin(w), 0.), q = vec3(-o.y, o.x, 0.);
  a = o*.16 + vec3(0., 1.16, -.12); b = a + o*L*.45 - vec3(0., .06, .1 + .04*ring) + q*.07*sin(f*2.4); c = a + o*L + vec3(0., 0., -.02 - .06*ring); d = c + o*.085 + vec3(0., 0., .02); return true;
}
vec3 kinLimb(int id, float s, out float r, out float kind){ r = 0.; kind = 2.; return vec3(0.); }
vec3 kinCore(int id){ float y = .5, z = 1.; if(id > 0){ y = .98 + .3*u_head; for(int i = 1; i < id; i++){ y += .55*u_head*z; z *= .78; } } return vec3(u_aside, y + bob(), 0.); }
vec3 kinAt(int id, float u, float a){
  if(id == 0){                                                       // a seated robe, its folds running down and out
    float y = u, fold = sin(a*9. + 2.5*sin(y*3.) + 2.*vnoise3(vec3(cos(a)*2., y*2., sin(a)*2.))), r = mix(.2, .92, pow(1. - y, 1.5))*sqrt(max(0., 1. - pow(abs(2.*y - 1.), 24.)));
    r += .2*exp(-pow((y - .2)/.16, 2.))*pow(abs(sin(a)), 3.); r *= 1. + .13*u_wraps*fold*(1. - .7*y) + .3*growth(vec3(sin(a), y*2. - 1., cos(a)))*smoothstep(.2, .5, y); return vec3(sin(a)*r + u_aside, y*1.08, cos(a)*r*.85 - .05);
  }
  float z = pow(.78, float(id - 1)), t = cyc(u_spin)*(id % 2 == 1 ? 1. : -1.) + float(id - 1)*.55 + .18*sin(cyc(u_swayCycles) + float(id)); return turned(headAt(u, a)*z, t) + kinCore(id);
}
void kinLook(int id, float u, float a){ if(id > 0){ headLook(id, u, a); return; } vO = vec3(a, u, 0.); vM = vec4(0., 0., 0., 5.); vTone = vec3(sin(a)*(1.1 - u), u, cos(a)*(1.1 - u))*.7; }
vec3 kinBit(int id, vec2 uv){ vec3 a, b, c, d; kinJoints(id, true, a, b, c, d); vec3 look = normalize(vec3(.35*sin(cyc(u_swayCycles) + float(id)), .25*cos(cyc(u_swayCycles) + float(id)*2.), 1.)); return eyeball(d + vec3(u_aside, bob(), .055), look, .052, uv, float(id)); }
`;
const JELLY_GLSL = KIN_BODY + `
vec3 place(vec3 P){ float up = smoothstep(TALL - .3, TALL, P.y); P.x += .16*sin(P.y*2.1 + P.z*1.2 + T); P.z += .12*sin(P.y*2.6 - P.x*1.1 - T); P.y += up*(.2 + .16*sin(P.x*2.3 + T) + .1*sin(P.z*3.4 - T + P.x)); return P; }
float beat(float lag){ return sin(cyc(u_pulses) - lag); }
vec3 heart(){ return vec3(u_aside + .1*sin(cyc(u_swayCycles)), 1.72 + .1*beat(1.2) + u_stand*.4, 0.); }
// the bell: over the top, round the rim and back up inside
vec3 bell(float u, float a, float R, float lag){
  float th = u < .72 ? u/.72*1.95 : 1.95 - (u - .72)/.28*1.2, in1 = smoothstep(.72, .8, u), p = beat(lag + th*.8), r = R*sin(th)*(1. + .15*p*sin(th))*(1. - .1*in1)*(1. + .035*cos(a*16.)*smoothstep(.4, 1.6, th)), y = R*.8*cos(th)*(1. - .13*p) - .05*R*in1;
  y -= R*.13*abs(sin(a*8.))*smoothstep(1.35, 1.95, th); return vec3(sin(a)*r, y, cos(a)*r);
}
vec3 childAt(float f){ float h = hs(f, 1.), w = h*TAU + T, R = 1.35 + .9*hs(f, 2.); return vec3(sin(w)*R, .8 + 1.7*hs(f, 3.) + .22*sin(T*2. + f*2.), cos(w)*R*.8 - .5); }
float childSize(float f){ return .12 + .17*hs(f, 4.); }
bool kinJoints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d){ a = b = c = d = vec3(0.); return true; }
vec3 kinLimb(int id, float s, out float r, out float kind){
  int n = int(u_tentacles + .5), m = int(u_frills + .5); float f = float(id), R = .85*u_bell; vec3 C = heart();
  if(id < n){                                                        // a long one, from the rim
    float w = (f + .5)/float(n)*TAU, h = hs(f, 5.), l = u_trail*(.6 + .8*h)*(cos(w) > .93 ? .3 : 1.), g = s*l; vec3 p = C + bell(.71, w, R, 0.), o = vec3(sin(w), 0., cos(w)), q = vec3(o.z, 0., -o.x);
    p += -vec3(0., g, 0.) + (o*.16*sin(g*4.5 - cyc(u_pulses) + f*1.7) + q*.2*sin(g*3.1 - cyc(u_pulses) + f*2.9))*min(1., g*1.6)*u_curl; p.xz += o.xz*max(0., .05 - p.y)*.8; p.y = max(p.y, .03 + .02*h); kind = 2.; r = (.012 + .02*h)*(1. - .7*s)*(1. + .45*pow(.5 + .5*sin(s*60.), 3.))*smoothstep(1., .97, s); return p - vec3(u_aside*0., bob(), 0.);
  }
  id -= n; f = float(id);
  if(id < m){                                                        // a fleshy frill, from the middle
    float w = PI + ((f + .5)/float(m) - .5)*4.4, g = s*u_trail*(.55 + .25*hs(f, 6.)); vec3 o = vec3(sin(w), 0., cos(w)), q = vec3(o.z, 0., -o.x); vec3 p = C - vec3(0., .1 + g, 0.) + o*(.2 + .24*s + .09*sin(g*7. - cyc(u_pulses) + f)) + q*.12*sin(g*9. - cyc(u_pulses)*1. + f*2.); p.y = max(p.y, .05); kind = 3.; r = .05*(1. - .75*s)*(1. + .55*sin(s*46. + f))*smoothstep(1., .95, s) + .001; return p - vec3(0., bob(), 0.);
  }
  id -= m; f = float(id/6); float k = float(id % 6), z = childSize(f), w = k/6.*TAU, g = s*z*4.; vec3 o = vec3(sin(w), 0., cos(w)); kind = 2.; r = z*.05*(1. - .8*s); return childAt(f) + o*z*.75 - vec3(0., z*.2 + g + bob(), 0.) + o.zyx*z*.4*sin(g*9. - cyc(u_pulses) + k)*s;
}
vec3 kinCore(int id){ return heart() - vec3(0., id == 1 ? .62*u_bell : .1, 0.); }
vec3 kinAt(int id, float u, float a){ if(id == 1) return turned(headAt(u, a)*.72, cyc(u_spin) + .25*sin(cyc(u_swayCycles))) + kinCore(1); return heart() + bell(u, a, .85*u_bell, 0.); }
void kinLook(int id, float u, float a){ if(id == 1){ headLook(id, u, a); return; } vO = vec3(sin(a), cos(a), 0.)*u*1.75; vM = vec4(7., .62, 0., 10.); vTone = vO; }
vec3 kinBit(int id, vec2 uv){ float f = float(id), a = uv.y*TAU, z = childSize(f), u = clamp(uv.x, .01, .99); vec3 P = bell(u, a, z, f), N = normalize(P + vec3(0., z*.1, 0.)); vO = vec3(sin(a), cos(a), 0.)*u*1.4; vM = vec4(20. + f, .3 + .4*hs(f, 7.), 0., 10.); vTone = vO; return done(childAt(f) + P, N); }
`;
const MOTH_GLSL = KIN_BODY + `
vec3 place(vec3 P){ P.x *= 1.22 - .3*abs(P.y/TALL - .5)*2.; if(P.z < 0.) P.z *= 1.45; return P; }
float flapAt(float lag){ return u_fold + u_beat*(.5 + .5*sin(cyc(u_flaps) - lag)); }
vec3 middle(){ return vec3(u_aside, 1.18 + u_stand*.5 - .07*u_beat*sin(cyc(u_flaps) - .5), 0.); }
bool kinJoints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d){
  float sd = k % 2 == 0 ? -1. : 1., j = float(k/2), q = .06*sin(cyc(u_swayCycles)*2. + float(k)); vec3 M = middle() - vec3(u_aside, bob(), 0.); a = M + vec3(sd*.08, .08 - .12*j, .1); b = M + vec3(sd*(.34 + .08*j), .2 - .3*j + q, .34); c = M + vec3(sd*(.48 + .1*j), -.12 - .36*j, .46 + q); d = M + vec3(sd*(.44 + .12*j), -.34 - .42*j + q, .56); return true;
}
// two feelers like feathers: a shaft, and barbs along it
vec3 feeler(float sd, float s){ return middle() + vec3(-0., .5 + .22*u_head, .1) + vec3(sd*(.08 + .55*s + .12*s*s), .62*s - .28*s*s + .03*sin(cyc(u_swayCycles) + s*3.), .18*s + .05*sin(cyc(u_swayCycles) + sd)); }
vec3 kinLimb(int id, float s, out float r, out float kind){
  float sd = id % 2 == 0 ? -1. : 1.; int k = id/2; kind = 4.; vec3 back = vec3(u_aside, bob(), 0.); if(k == 0){ r = .022*(1. - .6*s); return feeler(sd, s) - back; }
  float side = k % 2 == 0 ? -1. : 1., at = .1 + .88*float((k + 1)/2)/16.; vec3 p = feeler(sd, at), z = normalize(feeler(sd, at + .02) - p), q = normalize(vec3(-z.y, z.x, .25)); r = .012*(1. - .5*s); return p + (q*side + z*.7)*s*.17*sin(PI*(.12 + .8*at)) - back;
}
vec3 kinCore(int id){ return middle() + vec3(0., id == 1 ? .38 + .2*u_head : -.1, id == 1 ? .06 : 0.); }
// a wing in its own flat plane, u out from the root and v along the edge
vec2 wing(int id, float u, float v){
  bool hind = id > 3; float w = hind ? mix(-1.35, .12, v) : mix(-.05, 1.12, v), R = hind ? .98 + .3*exp(-pow((v - .28)/.13, 2.)) - .16*pow(abs(v - .5)*2., 4.) : 1.55 - .42*pow(1. - v, 1.6) - .22*pow(max(0., v - .72)/.28, 2.); R *= 1. + .022*sin(v*40.)*smoothstep(1., .9, abs(v - .5)*2.); return vec2(cos(w), sin(w))*R*u*u_wing;
}
vec3 kinAt(int id, float u, float a){
  if(id == 0){ float y = u*2. - 1., r = (.07 + .17*exp(-pow((y - .42)/.42, 2.)) + .1*exp(-pow((y + .35)/.45, 2.)))*sqrt(max(0., 1. - pow(abs(y), 6.)))*(1. + .1*sin(y*30.)); r *= 1. + .22*vnoise3(vec3(cos(a)*7., y*16., sin(a)*7.)); return middle() + vec3(sin(a)*r, y*.62 - .1, cos(a)*r*.9 + .1*sin(cyc(u_flaps) - 1.5)*u_beat*max(0., -y)); }
  if(id == 1) return turned(headAt(u, a)*.66, cyc(u_spin) + .3*sin(cyc(u_swayCycles))) + kinCore(1);
  float sd = id % 2 == 0 ? -1. : 1., v = a/TAU; vec2 q = wing(id, u, v); float g = flapAt(u*1.1 + (id > 3 ? .5 : 0.)); return middle() + vec3(sd*(.05 + q.x*cos(g)), q.y + .1, q.x*sin(g) + (id > 3 ? -.05 : 0.) - .06 + .03*sin(v*26.)*u);
}
void kinLook(int id, float u, float a){ if(id == 1){ headLook(id, u, a); return; } if(id == 0){ vO = vec3(u, a, 0.); vM = vec4(0., 0., 0., 13.); vTone = vec3(sin(a)*.2, u*1.2, cos(a)*.2); return; } vec2 q = wing(id, u, a/TAU)/max(u_wing, .1); vO = vec3(q, u); vM = vec4(id > 3 ? 12. : 9., id > 3 ? .33 : u_skin < .5 ? .62 : u_skin < 1.5 ? .4 : 2., id > 3 ? 2. : 1., 10.); vTone = vec3(q, 0.); }
vec3 kinBit(int id, vec2 uv){                                        // a small one: a sheet folded down its middle
  float f = float(id), h = hs(f, 1.), w = h*TAU + T*(hs(f, 5.) < .5 ? 1. : -1.), R = .9 + 1.7*hs(f, 2.), z = .08 + .1*hs(f, 3.), x = uv.y*2. - 1., y = uv.x*2. - 1., g = .9*sin(cyc(u_flaps)*3. + f*2.) + .2; vec3 C = vec3(sin(w)*R, .4 + 2.3*hs(f, 4.) + .2*sin(T*2. + f), cos(w)*R*.9);
  float wide = abs(x)*(1. - .35*y*y)*(.75 + .4*y); vec3 P = vec3(sign(x)*wide*cos(g), y*.62*(.35 + .65*abs(x)), wide*sin(g)), N = vec3(-sign(x)*sin(g), 0., cos(g)), eye, ea, eu, ei; viewer(eye, ea, eu, ei); z *= smoothstep(.7, 1.6, distance(C, eye)); if(z < .004) return none(); float tilt = h*20. + T; vO = vec3(x*.8, y*.8, 0.); vM = vec4(30. + mod(f, 7.), .4 + .3*hs(f, 6.), 0., 10.); vTone = vO; return done(C + turned(P, tilt)*z*2., turned(N, tilt));
}
`;
const WORM_GLSL = KIN_BODY + `
float ribs(float z){ return pow(.5 + .5*sin(z*4.2 + cyc(u_gulps)), 3.); }
vec3 place(vec3 P){ vec2 q = P.xy/vec2(ROOM, TALL*.5) - vec2(0., 1.); float m = max(abs(q.x), abs(q.y)); q *= m/max(length(q), 1e-3); q *= 1. - .16*ribs(P.z)*m; q *= 1. - .3*smoothstep(0., -ROOM, P.z); P.xy = (q + vec2(0., 1.))*vec2(ROOM*.86, TALL*.56); P.y -= .1; if(P.z < 0.) P.z *= 1.9; return P; }
float gape(){ return u_gape*(.62 + .38*sin(cyc(u_bites))); }
vec3 spine(float t){ float b = 1. - t; return vec3(u_aside + (1.1*sin(t*8. + cyc(u_swayCycles)) + .3*sin(t*17.))*b*min(1., b*2.5)*u_coil, 1.28 + (.55*cos(t*7. + cyc(u_swayCycles)) - .2)*b*u_coil, mix(-5.6, .2, t)); }
float lip(){ return (.4 + .42*gape())*u_girth; }
bool kinJoints(int k, bool arm, out vec3 a, out vec3 b, out vec3 c, out vec3 d){
  float f = float(k), w = (f + .5)/max(1., floor(u_arms + .5))*TAU + .3, e = .35*sin(cyc(u_swayCycles) + f*2.1); vec3 o = vec3(sin(w), cos(w), 0.), q = vec3(o.y, -o.x, 0.), M = spine(1.) - vec3(u_aside, bob(), 0.); a = M + o*(lip() + .04); b = a + o*.3*u_reach + vec3(0., 0., .06); c = b + (o*(.24 - .2*e) + q*.22*e)*u_reach + vec3(0., 0., .24*u_reach); d = c + (o*-.02 + q*e*.05) + vec3(0., 0., .085); return true;
}
// the tongue, out of the mouth and up
vec3 tongue(float s){ float w = cyc(u_swayCycles); return spine(1.) + vec3(.24*sin(w + s*2.4)*s, -.3*u_girth + .2*s*s + .06*sin(w*1. - s*5.), -.75 + s*(.75 + .75*u_lick)); }
vec3 kinLimb(int id, float s, out float r, out float kind){ r = 0.; kind = 3.; return vec3(0.); }
vec3 kinCore(int id){ return id == 1 ? tongue(1.) + vec3(0., .3*u_head*.62 + .02, .06) : id == 2 ? tongue(.5) : spine(.5); }
vec3 kinAt(int id, float u, float a){
  if(id == 1) return turned(headAt(u, a)*.62, cyc(u_spin) + .35*sin(cyc(u_swayCycles) + 1.)) + kinCore(1);
  if(id == 2){ float w = (.19 - .05*u)*u_girth*sqrt(max(0., 1. - pow(max(0., u - .82)/.18, 2.))); return tongue(u) + vec3(sin(a)*w*1.5, cos(a)*w*.55 + .04*exp(-pow(sin(a)/.3, 2.))*-step(0., cos(a)), 0.); }
  float t = min(1., u/.7), in1 = max(0., u - .8)/.2, R = lip(), r = mix(.5*u_girth, R, smoothstep(.72, 1., t))*(1. + .07*sin(t*70. + 2.*sin(a*3.)))*(.35 + .65*smoothstep(0., .25, t)); vec3 C = spine(t);
  if(u > .7){ float q = min(1., (u - .7)/.1)*PI; r = R + .09*u_girth*(1. - cos(q))*.5 - .17*u_girth*step(1e-6, in1)*in1 - .14*u_girth*smoothstep(0., PI, q)*step(in1, 1.); r *= 1. - .55*in1*in1; C.z += .12*sin(q) - 1.3*in1; r *= 1. + .05*sin(in1*26. + a*2.); }
  r *= 1. + .05*sin(a*7. + t*9.); return C + vec3(sin(a)*r, cos(a)*r, 0.);
}
void kinLook(int id, float u, float a){ if(id == 1){ headLook(id, u, a); return; } vO = vec3(u, a, 0.); vM = vec4(float(id), 0., 0., 12.); vTone = vec3(sin(a)*.4, cos(a)*.4, u*(id == 0 ? 6. : 1.2)); }
vec3 kinBit(int id, vec2 uv){
  int n = int(u_teeth + .5); float f = float(id), h = hs(f, 1.); if(id < 3*n){ float ring = float(id/n), w = (float(id % n) + .5*ring + .3*(h - .5))/float(n)*TAU, R = lip()*(1. - .1*ring) - .03; vec3 o = vec3(sin(w), cos(w), 0.); return tooth(spine(1.) + o*R + vec3(0., 0., .07 - .2*ring), normalize(-o*(.75 + .3*gape()) + vec3(0., 0., .75 - .3*ring)), (.16 + .1*h)*u_girth*(1. - .15*ring), .035, uv, f); }
  id -= 3*n; float ring = float(id/14), w = (float(id % 14) + .5*mod(ring, 2.) + .4*(h - .5))/14.*TAU, z = 1.6 - ring*1.05; vec3 o = vec3(sin(w), cos(w), 0.), box = vec3(o.xy/max(abs(o.x), abs(o.y))*vec2(ROOM, TALL*.5) + vec2(0., TALL*.5), z), P = place(box); vec3 in0 = normalize(vec3(0., 1.5, P.z + .25) - P); vec3 eye, ea, eu, ei; viewer(eye, ea, eu, ei); float big = smoothstep(.8, 1.7, distance(P, eye)); if(big < .02) return none(); return tooth(P - in0*.12, in0, (.45 + .35*h)*big, .12*big, uv, f);
}
`;
// the same controls as Fever room, less the ones a creature has no use for (they become constants), plus its own
function feverKin(o){
  const base = SCENES.fever, params = o.params.concat(base.params.filter(d => !(d[0] in o.drop)).map(d => { const e = d.slice(); if(o.names?.[d[0]]) e[1] = o.names[d[0]]; if(o.tops?.[d[0]]) e[3] = o.tops[d[0]]; if(d[0] in o.set) e[5] = o.set[d[0]]; return e; })), groups = {...o.groups};
  for(const d of params) if(!groups[d[0]]) groups[d[0]] = base.groups[d[0]];
  const fixed = Object.entries(o.drop).map(([k, v]) => `#define u_${k} ${Number.isInteger(v) ? v + '.' : v}\n`).join(''), n = (p, k) => Math.round(+(p[k] ?? o.drop[k] ?? 0));
  const mesh = base.mesh.map((m, i) => i === 0 ? {...m, rows:44, cols:44} : i === 1 && o.screens ? {...m, count: o.screens} : i === 2 ? {...m, count: p => n(p, 'room') > .5 && +(p.mounds ?? o.drop.mounds) > .01 ? 2 : 0}
    : i === 3 ? {rows:o.fine?.[0] ?? 130, cols:o.fine?.[1] ?? 120, sunCols:60, count: o.bodies} : i === 4 ? {...m, count: p => n(p, 'legs')*(1 + FEVER_SPURS) + n(p, 'arms')*(1 + FEVER_FINGERS) + (o.limbs ? o.limbs(p) : 0)} : i === 6 ? {...m, count: p => base.mesh[6].count({...o.drop, ...p})} : m).concat({rows:22, cols:18, sunCols:9, count: o.bits});
  return {...base, name:o.name, params, groups, mesh, glsl: fixed + feverGLSL({who:o.who, vs:o.vs, skin:KIN_SKIN(o.skin), air:o.air || '', wall:o.wall, sheets:o.sheets})};
}
Object.assign(SCENES, {
staticSaint: feverKin({who:1, name:'Static saint', vs:SAINT_GLSL,
  params:[['tiers','Heads in the tower',1,5,1,3,I], ['halo','Screens in the halo',0,30,1,18,I], ['haloTurns','Halo turns / loop',-3,3,1,1,I], ['palms','Eyes in the palms',0,1,1,1,B]],
  groups:{tiers:'Shape', halo:'Wall', haloTurns:'Animation', palms:'Details'}, drop:{legs:0, stride:1, knee:0, bone:1, spurs:0, stand:0, steps:0, lift:0, stuck:0},
  names:{arms:'Arms in the fan', reach:'Arms: short → long', wraps:'Folds of the robe', spin:'Heads turn / loop', aside:'Saint stands aside', mural:'Face on the far wall', pale:'Saint: stained → pale'}, tops:{arms:48}, set:{arms:30, reach:.8, faces:3, head:1.1, crust:.55, hood:1, eyes:4, needles:0, pills:46, mural:0, yaw:0, height:.42, dist:2.95, wide:1.18, cables:30, mounds:.55, screens:54, sway:.25},
  bodies: p => 1 + Math.round(+p.tiers), bits: p => +p.palms ? Math.round(+p.arms) : 0, screens: p => (+p.room > 1.5 ? Math.round(+p.screens) : 0) + Math.round(+p.halo)}),
drowned: feverKin({who:2, name:'Drowned signal', vs:JELLY_GLSL,
  params:[['bell','Bell size',.4,1.5,.01,1], ['pulses','Beats of the bell / loop',1,12,1,4,I], ['tentacles','Tentacles',0,60,1,30,I], ['frills','Frills',0,12,1,7,I], ['trail','How long they trail',.3,3,.01,1.7], ['curl','Tentacles curl',0,2,.01,1], ['young','Small jellyfish',0,24,1,9,I], ['deep','Murky water',0,1,.01,.5], ['ripple','Light through the water',0,1,.01,.6]],
  groups:{bell:'Shape', tentacles:'Shape', frills:'Shape', trail:'Shape', curl:'Shape', young:'Details', pulses:'Animation', deep:'Glow & effects', ripple:'Glow & effects'}, drop:{legs:0, arms:0, reach:1, stride:1, knee:0, bone:1, spurs:0, steps:0, lift:0, stuck:0, wraps:.6, needles:0},
  names:{pills:'Bubbles', eyes:'Eyes on stalks, like eels', stand:'How high it floats', aside:'Jellyfish floats aside', spin:'Head turns / loop', pale:'Head: stained → pale'}, set:{faces:2, head:1.3, hood:0, crust:.7, eyes:7, pills:120, cables:20, mounds:1.1, screens:34, yaw:.1, height:.15, dist:2.9, wide:1.15, glow:.7, flat:.2, sway:.5, drift:1.2, stand:0},
  bodies: () => 2, limbs: p => Math.round(+p.tentacles) + Math.round(+p.frills) + 6*Math.round(+p.young), bits: p => Math.round(+p.young),
  air:'if(u_room > .5){ float away = length(vP - eye); vec2 w = vP.xz*2.2 + vP.y*.7; for(int i = 0; i < 3; i++) w += .55*vec2(sin(w.y*1.5 + T + float(i)), cos(w.x*1.7 - T)); float net = pow(1. - abs(sin(w.x)*cos(w.y)), 7.); o *= 1. + 2.2*u_ripple*net*(.35 + .65*max(0., N.y)); o = mix(o, lin(mix(ink(0.), ink(4.), .5))*.55, u_deep*(1. - exp(-.26*away))); }',
  skin:'float rib = abs(fract(atan(vO.x, vO.y)*8./PI) - .5); c = mix(c, ink(7.), .6*smoothstep(.07, .02, rib)*step(2., vM.x)); own = .7; c += .25*ink(2.)*pow(1. - clamp(abs(dot(N, V)), 0., 1.), 2.);'}),
signalMoth: feverKin({who:3, name:'Signal moth', vs:MOTH_GLSL,
  params:[['wing','Wing size',.3,1.6,.01,1], ['flaps','Wing beats / loop',0,16,1,4,I], ['beat','How far they beat',0,1.2,.01,.6], ['fold','Wings held forward',-.6,1.2,.01,-.1], ['skin','Wings: heat map · brain · threads',0,2,1,0,I], ['swarm','Small moths',0,60,1,18,I]],
  groups:{wing:'Shape', fold:'Shape', skin:'Wall', swarm:'Details', flaps:'Animation', beat:'Animation'}, drop:{arms:0, reach:1, stride:1, knee:0, steps:0, lift:0, stuck:0, wraps:.5},
  names:{legs:'Legs (6 is right)', stand:'How high it hovers', aside:'Moth hovers aside', spin:'Head turns / loop', pale:'Head: stained → pale'}, tops:{legs:8}, set:{legs:6, bone:.45, spurs:.35, faces:1, head:.95, crust:.9, hood:0, eyes:3, pills:24, needles:4, cables:26, mounds:.7, screens:14, mural:0, spin:0, yaw:0, height:.1, dist:2.95, wide:1.2, stand:.1, stretch:.6, sway:.35},
  bodies: () => 6, limbs: () => 66, bits: p => Math.round(+p.swarm), sheets:0,
  wall:'{ float z = .62; vec2 g = vO.xy/z + vM.x*3.7; vec2 s1 = vec2(1., 1.732), a1 = mod(g, s1) - s1*.5, a2 = mod(g - s1*.5, s1) - s1*.5; at2 = dot(a1, a1) < dot(a2, a2) ? a1 : a2; vec2 cell = floor((g - at2)*2. + .5); float k = hash12(cell + vM.x*7.); vec2 e = abs(at2); rim = max(e.x, dot(e, vec2(.5, .866)))*2.; which = floor(k*97.) + 9.; kind = k < .16 ? TAFFY : hs(k, 5.)*.98; if(kind < .3 && hs(k, 8.) < .5) kind += .4; gFine = .6; at2 *= 2.; shape = 1.; over = .65 + .6*hs(k, 7.)*step(.3, hs(k, 9.)); }',
  skin:'if(vM.z > .5){ vec2 q = vec2(abs(vO.x), vO.y) - (vM.z > 1.5 ? vec2(.6, -.42) : vec2(.98, .62)); float z = vM.z > 1.5 ? .19 : .25, d = length(q)/z; if(d < 1.){ c = d < .28 ? vec3(.01) : d < .55 ? mix(ink(4.), ink(7.), .5 + .5*sin(atan(q.y, q.x)*21.)) : d < .72 ? ink(6.) : d < .88 ? ink(1.)*.3 : ink(5.); if(length(q/z - vec2(-.12, .14)) < .09) c = vec3(1.); } float ray = atan(vO.y, abs(vO.x) + .02)*9.; c *= .45 + .55*smoothstep(.03, .1, abs(fract(ray) - .5)); c = mix(c, ink(1.)*.25, smoothstep(.88, .93, vO.z)); c = mix(c, ink(3.), smoothstep(.025, .012, abs(vO.z - .955))); own = .55; }'}),
gullet: feverKin({who:4, name:'Gullet', vs:WORM_GLSL, 
  params:[['gape','Mouth open',0,1.3,.01,.95], ['bites','Bites / loop',0,16,1,4,I], ['teeth','Teeth in each ring',0,40,1,22,I], ['fangs','Rings of teeth in the throat',0,6,1,5,I], ['girth','Worm thickness',.5,1.6,.01,1.3], ['coil','Worm winds about',0,1.5,.01,1], ['lick','Tongue out',0,1.4,.01,.6], ['gulps','Throat swallows / loop',-6,6,1,2,I]],
  groups:{gape:'Shape', teeth:'Shape', girth:'Shape', coil:'Shape', lick:'Shape', fangs:'Wall', bites:'Animation', gulps:'Animation'}, drop:{legs:0, stride:1, knee:0, bone:1, spurs:0, stand:0, steps:0, lift:0, stuck:0, wraps:.7, mounds:0, mural:0},
  names:{arms:'Arms round the mouth', reach:'Arms: short → long', aside:'Worm lies aside', spin:'Head turns / loop', pale:'Head: stained → pale'}, tops:{arms:16}, set:{arms:9, reach:.9, faces:1, head:1.15, crust:.6, hood:1, eyes:5, needles:4, pills:70, cables:18, screens:22, spin:0, yaw:.12, height:.15, dist:3, wide:1.2, gloss:1.1, flat:.25, sway:.4},
  bodies: () => 3, fine:[190, 120], bits: p => 3*Math.round(+p.teeth) + (+p.room > 1.5 ? 14*Math.round(+p.fangs) : 0), sheets:3,
  air:'if(u_room > .5 && m < 4.5) { if(kind > 1.5) { o = mix(o, lin(mix(ink(5.), ink(2.), .35 + .4*sin(vP.z*9.)))*(.25 + .6*max(0., dot(N, normalize(vec3(.2, .8, .6))))), .55); } } if(u_room > .5) o *= mix(1., .16, smoothstep(3.2, 8., length(vP - eye)));'}),
});
