/* Rib fan and Clot burst: two solid forms (09f1-solids.js) made to be stacked with others. Neither needs sound.
   Rib fan: one rib, copied along a curve. Each copy is turned, grown and delayed a little more than the last, so a wave runs through
   the fan, and a rib can change from a bone to a claw to a tendril as it passes. Parts: 0 smooth ribs, 1 the strands of wiry ones.
   Clot burst: beads and wet lumps thrown from the middle, over and over. Everything is a function of how far through its flight a
   clot is, so nothing is stored between frames. Parts: 0 beads, 1 lumps. */
const RIB_STRANDS = 7;
const RIBS_LIB = `
vec4 songAt(float a, float b){ return vec4(0.); }                      // no sound here; the picture's glow asks for it (SOLID_IMAGE)
vec3 toView(vec3 X){ X *= u_scale; X.xz = rot(u_yaw + T*floor(u_turns + .5) + u_sway*.3*sin(T*floor(u_swayCycles + .5)))*X.xz; X.yz = rot(u_tilt)*X.yz; return X; }
vec3 dirView(vec3 X){ return toView(X)/u_scale; }
vec3 project(vec3 X){ float k = 1./max(.3, 1. - X.z*u_persp*.5); return vec3(X.xy*k, X.z*k); }
float hueAt(float k){ return u_offset + uPhase*floor(u_flow + .5) + k*u_colSpan; }
#ifdef MESH_VS
centroid out vec3 vN, vP, vBase; centroid out vec4 vM;                // vM: rib: along it, along the fan, round it, which part. Burst: a bead's own number, 0, 0, which part
vec3 none(){ gMeshAt = vec3(0., 0., -9.); vN = vec3(0., 0., 1.); vP = vBase = vec3(0.); vM = vec4(0.); gGrain = 0.; return vec3(9., 9., -9.); }
vec3 done(vec3 P, vec3 N){ P = toView(P); vP = gMeshAt = P; vN = dirView(normalize(N + 1e-6)); return project(P); }
#endif
#ifdef MESH_FS
centroid in vec3 vN, vP, vBase; centroid in vec4 vM;
vec3 lin(vec3 c){ return pow(max(c, .004), vec3(2.2)); }
// lit from above, with one colour of the palette shining up from below and another along the upper edges
vec4 lit(vec3 N, vec3 base, float gloss){
  vec3 V = normalize(vec3(-vP.xy*u_persp*.5, 1.)); N = normalize(N - V*min(dot(N, V), 0.)*1.02);
  vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow); float nl = dot(N, SUN), nv = clamp(dot(N, V), 0., 1.);
  vec3 o = base*vec3(3.6, 3.4, 3.3)*max(nl, 0.)*sun.x + base*.5*max(0., (nl + .5)/1.5 - max(nl, 0.)) + base*(.18 + .3*(.5 + .5*N.y));
  o += lin(pal(u_offset + u_underPos))*.55*u_under*max(0., dot(N, normalize(vec3(.5, -.75, .25)))) + lin(pal(u_offset + u_rimPos))*1.6*u_rim*pow(1. - nv, 2.5)*smoothstep(-.2, .7, N.y)*mix(.4, 1., sun.x);
  o += gloss*(pow(max(dot(N, normalize(SUN + V)), 0.), 70.)*sun.x*1.1 + .25*smoothstep(.35, .8, dot(reflect(-V, N), normalize(vec3(-.45, .8, .35))))*(.1 + .9*pow(1. - nv, 4.)));
  float top = max(o.r, max(o.g, o.b)); o = mix(o/(1. + o*.4), o/(1. + top*.4), .75); return vec4(pow(o*1.12, vec3(1./2.2)), 1.);
}
#endif
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){ return false; }     // solids only
#endif
#endif
`;
const RIBS_IMAGE = `
#ifndef POINTS_VS
#ifndef MESH_FS
` + SOLID_IMAGE + `
#endif
#endif
`;
// the controls both have
const RIBS_VIEW = [
  ['scale','Size',.3,2,.01,.8], ['yaw','Turn angle',-3.142,3.142,.01,0], ['tilt','Tilt',-1.571,1.571,.01,.1], ['persp','Perspective',0,1,.01,.5], ['turns','Turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.2], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
  ['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
  ['rim','Light on the upper edges',0,2,.01,1], ['rimPos','Edge light colour (palette pos)',0,1,.005,.5], ['under','Light from below',0,2,.01,1], ['underPos','Light from below: colour (palette pos)',0,1,.005,.9],
  ['gloss','Gloss',0,2,.01,.6], ['shadow','Shadows and dark creases',0,1,.01,.85], ['lens','Blur what is far from the front',0,1,.01,0], ['glow','Glow',0,2,.01,.15], ['haze','Haze',0,1,.01,0]];
const RIBS_VIEW_GROUPS = {scale:'Layout', yaw:'Layout', tilt:'Layout', persp:'Layout', turns:'Animation', sway:'Animation', swayCycles:'Animation', flow:'Animation',
  colSpan:'Colour & shading', offset:'Colour & shading', rim:'Colour & shading', rimPos:'Colour & shading', under:'Colour & shading', underPos:'Colour & shading', gloss:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading', glow:'Colour & shading', haze:'Colour & shading'};
const ribCount = p => Math.round(+p.ribs)*(+p.mirror > .5 ? 2 : 1);
SCENES.ribs = {
  name:'Rib fan', kind:'2d', group:'forms', bg:true,
  params:[
    ['ribs','Ribs',3,60,1,14,I], ['mirror','Mirror left and right',0,1,1,1,B], ['up','Up or down',-1.5,1.5,.01,-.45], ['rows','Fans, one behind another',1,3,1,1,I],
    ['shape','Shape: bone → claw → tendril',0,2,.01,0], ['len','Rib length',.05,2,.01,.7], ['thick','Thickness',.005,.15,.001,.036], ['curl','Ribs curl',-3,3,.01,.7], ['knob','Knuckles',0,2,.01,.8], ['lumps','Lumps',0,1,.01,.35], ['wiry','Smooth → open strands',0,1,.01,0], ['twine','Strands twine',0,3,.01,.8],
    ['reach','How far the fan reaches',0,2,.01,.75], ['lift','Fan climbs',-1.57,1.57,.01,.25], ['curve','Fan curves',-3,3,.01,.6], ['depth','Fan comes forward',-1.5,1.5,.01,.35], ['grow','Ribs grow along the fan',0,1,.01,.8],
    ['aim','Ribs point',-3.14,3.14,.01,1.4], ['twist','Turn from rib to rib',-3,3,.01,-.5], ['mid','Ribs cross the spine',0,1,.01,0],
    ['wave','Wave through the fan',0,2,.01,.5], ['waves','Waves / loop',1,8,1,2,I], ['delay','Delay from rib to rib',0,2,.01,.7], ['change','Shape changes as it moves',0,2,.01,0], ['fold','Folds away once a loop',0,1,.01,0],
    ['tips','Pale tips',0,1,.01,.6], ...RIBS_VIEW,
  ],
  groups:{ribs:'Layout', mirror:'Layout', up:'Layout', rows:'Layout', shape:'Shape', len:'Shape', thick:'Shape', curl:'Shape', knob:'Shape', lumps:'Shape', wiry:'Shape', twine:'Shape', reach:'Layout', lift:'Layout', curve:'Layout', depth:'Layout', grow:'Layout', aim:'Layout', twist:'Layout', mid:'Layout',
    wave:'Animation', waves:'Animation', delay:'Animation', change:'Animation', fold:'Animation', tips:'Colour & shading', ...RIBS_VIEW_GROUPS},
  mesh: [
    {rows: 52, cols: 21, sunCols: 9, count: p => +p.wiry < .995 ? ribCount(p)*Math.round(+p.rows) : 0},
    {rows: 44, cols: 7, sunCols: 4, count: p => +p.wiry > .005 ? ribCount(p)*Math.round(+p.rows)*RIB_STRANDS : 0},
  ],
  points: {keys: ['ribs', 'mirror', 'rows'], cpu: [], count: () => [1, 1]},
  glsl: `
float meshSize(){ return (max(u_reach + u_len, abs(u_up) + .5) + .3)*1.05*u_scale; }
` + RIBS_LIB + `
#ifdef MESH_VS
#define STRANDS ${RIB_STRANDS}
// how much of a bone, a claw and a tendril the rib at t is just now
vec3 kindAt(float t){ float f = clamp(u_shape + u_change*(.5 - .5*cos(T*floor(u_waves + .5) - t*u_delay*TAU)), 0., 2.); return vec3(max(0., 1. - f), 1. - abs(f - 1.), max(0., f - 1.)); }
// a place on the middle line of the rib at t (0 to 1 along the fan), s along the rib
vec3 along(float t, float s, float row, vec3 kind){
  float cyc = T*floor(u_waves + .5), late = t*u_delay*TAU, w = u_wave*sin(cyc - late - row*1.3), w2 = u_wave*sin(cyc - late + 1.9 - row), shut = mix(1., .5 - .5*cos(T), u_fold);
  float a = u_lift + w*.18 + row*.5, A = a + u_curve*t*.5; vec2 g = vec2(cos(A), sin(A))*u_reach*t*shut;
  float L = u_len*mix(1., .12 + .88*pow(t, .8), u_grow)*(1. + .28*w2)*(1. + .35*kind.z)*shut, d = u_aim + a*.3 + u_twist*t + w*.45, c = u_curl*(1. + .5*w2)*(1. + 1.1*kind.y + .5*kind.z);
  float th = d + c*s*.5, q = (s - u_mid*.5)*L; vec2 r = vec2(cos(th), sin(th))*q*(1. - .04*c*c*s*s), side = vec2(-sin(d), cos(d));
  r += side*L*(.22*c*(s - .5)*(s - .5)*u_mid + .11*kind.z*s*sin(s*9. - cyc + late));                         // a tendril snakes
  return vec3(g + r, u_depth*t - row*.32 + L*(.25*s*s*sin(c) + .09*kind.z*s*cos(s*8. - cyc + late)) + .06*sin(s*3. + t*9.));
}
// how thick it is there, before its lumps
float girth(float s, vec3 kind){
  float bone = .62 + u_knob*(.75*exp(-pow((s - .97)*13., 2.)) + .6*exp(-pow((s - .06)*11., 2.)) + .28*exp(-pow((s - .52)*9., 2.)));
  float claw = 1.35*pow(max(1. - s, 0.), .75) + u_knob*(.3*exp(-pow((s - .1)*10., 2.)) + .22*exp(-pow((s - .38)*9., 2.))), tendril = .5*(1. - .65*s) + .2*u_knob*pow(.5 + .5*sin(s*30.), 3.)*(1. - s) + .34*u_knob*exp(-pow((s - .96)*20., 2.));
  return dot(kind, vec3(bone, claw, tendril))*sqrt(max(0., 1. - pow(abs(2.*s - 1.), 26.)));
}
vec3 meshAt(int id, vec2 uv, float count){
  int strand = 0; if(gPart == 1){ strand = id % STRANDS; id /= STRANDS; }
  int n = int(u_ribs + .5), sides = u_mirror > .5 ? 2 : 1, i = id % n, k = id/n, side = k % sides; float row = float(k/sides), t = (float(i) + .6)/float(n), s = uv.x, th = uv.y*TAU, e = .015; vec3 kind = kindAt(t);
  vec3 c = along(t, s, row, kind), f = normalize(along(t, min(s + e, 1.), row, kind) - along(t, max(s - e, 0.), row, kind) + 1e-6), b = normalize(cross(f, vec3(.1, .15, 1.)) + 1e-6), m = cross(b, f);
  float r = u_thick*mix(1., .35 + .65*t, u_grow)*girth(s, kind);
  if(gPart == 1){                                                    // one strand: it wanders round the rib, and they gather at both ends
    float h = float(strand), own = h*2.39996 + t*17., a = own + s*u_twine*TAU*(strand % 2 == 0 ? 1. : -.7) + 2.2*(vnoise3(vec3(s*4., own, 3.)) - .5), far = r*(.35 + 1.15*vnoise3(vec3(s*5., own, 9.)))*smoothstep(0., .08, s)*smoothstep(1.02, .9, s);
    c += (b*cos(a) + m*sin(a))*far; r *= .3*min(1., u_wiry*2.)*(.6 + .8*vnoise3(vec3(s*9., own, 15.)));
  } else { r *= 1. - u_wiry; r *= 1. + u_lumps*1.1*(vnoise3(vec3(cos(th)*1.3, sin(th)*1.3, s*7. + t*20.)) - .5); }
  vec3 N = b*cos(th) + m*sin(th), P = c + N*r; if(s < .02) N = -f; if(s > .98) N = normalize(f + N*.2);
  if(side == 1){ P.x = -P.x; N.x = -N.x; }
  P.y += u_up; vec3 q = done(P, N); vM = vec4(s, t, uv.y + float(strand), float(gPart)); vBase = pal(hueAt(.05 + .3*t + .1*s)); return q;
}
#endif
#ifdef MESH_FS
void meshCut(){}
vec4 meshShade(){
  vec3 N = normalize(vN); if(!gl_FrontFacing && dot(N, vec3(0., 0., 1.)) < 0.) N = -N; bool wire = vM.w > .5; float vein = vnoise3(vec3(vM.x*(wire ? 5. : 7.) + vM.y*30., cos(vM.z*TAU)*(wire ? .6 : 5.) + floor(vM.z)*3., sin(vM.z*TAU)*(wire ? .6 : 5.)));
  vec3 c = wire ? pal(hueAt(vein*1.1)) : vBase; c = mix(c, pal(u_offset + u_rimPos), u_tips*(smoothstep(.72, .97, vM.x)*.75 + .55*smoothstep(.25, .9, N.y)*smoothstep(.3, .8, vM.x)));
  return lit(N, lin(c)*mix(1., .45 + 1.3*vein, wire ? .5 : .35), u_gloss);
}
#endif
` + RIBS_IMAGE
};
SCENES.burst = {
  name:'Clot burst', kind:'2d', group:'forms', bg:true, kicks:true,
  params:[
    ['grains','Beads (thousands)',0,200,1,48,I], ['size','Bead size',.3,4,.01,1.1], ['clots','Clots',4,120,1,40,I], ['stick','Loose → stuck together',0,1,.01,.8], ['melt','Beads → wet lumps',0,1,.01,.12], ['clot','Clot size',.2,3,.01,1], ['pull','Pulled into strings',0,1,.01,.6],
    ['reach','How far they fly',.1,2,.01,.8], ['flat','Flattened',0,1,.01,.35], ['core','Core',0,1,.01,.35], ['mirror','Mirror left and right',0,1,.01,.7],
    ['bursts','Bursts / loop',1,8,1,2,I], ['together','Spread out → all at once',0,1,.01,0], ['fall','Fall',-1,1,.01,.25], ['punch','Kicked outwards by the beat',0,1,.01,.4], ...RIBS_VIEW,
  ],
  groups:{grains:'Shape', size:'Shape', clots:'Shape', stick:'Shape', melt:'Shape', clot:'Shape', pull:'Shape', reach:'Layout', flat:'Layout', core:'Shape', mirror:'Layout', bursts:'Animation', together:'Animation', fall:'Animation', punch:'Animation', ...RIBS_VIEW_GROUPS},
  mesh: [
    {grains: true, count: p => +p.grains*1000},
    {rows: 24, cols: 31, sunCols: 17, count: p => +p.melt > .005 ? Math.round(+p.clots)*2 : 0},
  ],
  points: {keys: ['grains', 'clots'], cpu: ['grains'], count: () => [1, 1]},
  glsl: `
uniform float uKickAge;                                              // seconds since the last beat heard (a long time without sound)
float meshSize(){ return (u_reach*1.35 + .2)*u_scale; }
` + RIBS_LIB + `
#ifdef MESH_VS
vec3 ball(float a, float b){ float z = a*2. - 1., r = sqrt(max(0., 1. - z*z)); return vec3(r*cos(b*TAU), z, r*sin(b*TAU)); }
struct Clot { vec3 d; float k, far, w, here; bool twin; };                 // the way it flies, how far through its flight, how far out, its size, 0 when it is gone, on both sides
float flight(float own){ return fract(uPhase*floor(u_bursts + .5) + own*(1. - u_together)); }
vec3 aimed(float a, float b){ vec3 d = ball(a, b); d.z *= .7; d.y *= 1. - .5*u_flat; return d; }
float outAt(float k){ return (1. - exp(-k*4.))*(1. + .45*u_punch*exp(-uKickAge*7.)); }
Clot clotAt(int c){
  Clot C; C.k = flight(ptHash(c, 14)); C.d = aimed(ptHash(c, 11), ptHash(c, 12)); C.twin = ptHash(c, 16) < u_mirror; C.far = u_reach*(.35 + .75*ptHash(c, 13))*outAt(C.k);
  C.w = (.03 + .085*ptHash(c, 15))*u_clot; C.here = smoothstep(0., .05, C.k)*(1. - smoothstep(.62, .98, C.k)); return C;
}
// what the air does to anything that flies: knots and strings, and the way down
vec3 blown(vec3 X, float k, float out1){ X += .26*out1*(vec3(vnoise3(X*4. + 3.), vnoise3(X*4. + 13.), vnoise3(X*4. + 23.)) - .5); X.y -= u_fall*k*k*.8*u_reach; return X; }
// a wet lump: drawn out along its flight, thin where it stretches, its skin in slow round bumps
vec3 lumpAt(Clot C, int c, vec3 b){
  float x = dot(b, normalize(C.d + 1e-5)), out1 = 1. - exp(-C.k*4.), n = vnoise3(b*1.7 + float(c)*7.) + .5*vnoise3(b*3.9 + float(c)*3.), w = C.w*(.35 + .95*n)*C.here*sqrt(u_melt)*(1. - .35*u_pull*x*x);
  vec3 X = C.d*(C.far + x*C.far*u_pull*.42*(.4 + .8*ptHash(c, 17))) + b*w; return blown(X, C.k, out1);
}
vec3 meshAt(int id, vec2 uv, float count){
  int N1 = int(u_clots + .5); vec3 q;
  if(gPart == 1){
    int c = id/2; bool other = id % 2 == 1; Clot C = clotAt(c); if(C.here < .01 || other && !C.twin) return none();
    float v = (uv.x - .5)*PI, a = uv.y*TAU, e = .05; vec3 b = vec3(cos(v)*cos(a), sin(v), cos(v)*sin(a)), t = normalize(cross(b, vec3(.31, .9, .27))), u = cross(b, t), P = lumpAt(C, c, b), N = b;
    if(uMeshPass < .5){ N = normalize(cross(lumpAt(C, c, normalize(b + t*e)) - P, lumpAt(C, c, normalize(b + u*e)) - P) + 1e-9); if(dot(N, b) < 0.) N = -N; }
    if(other){ P.x = -P.x; N.x = -N.x; } q = done(P, N); vBase = pal(hueAt(floor(ptHash(c, 15)*5.99)/6.)); vM = vec4(.5 + .5*vnoise3(b*3.), 0., 0., 1.); return q;
  }
  float h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3); int c = int(ptHash(id, 0)*float(N1)); Clot C = clotAt(c); bool loose = ptHash(id, 4) > u_stick, twin = loose ? ptHash(id, 8) < u_mirror : C.twin; float k = C.k, far = C.far, here; vec3 d = C.d, X, b = ball(ptHash(id, 5), ptHash(id, 6))*pow(ptHash(id, 7), .4);
  if(loose){ k = flight(ptHash(id, 9)); d = aimed(h1, h2); far = u_reach*(.2 + 1.1*h3)*outAt(k); }
  float out1 = 1. - exp(-k*4.), slide = (h3 - .5)*u_pull*(.15 + .55*out1); X = blown(d*far*(1. + slide) + b*(loose ? .012 : C.w*(1. - .55*u_pull*abs(h3 - .5)*2.) + .012*u_melt), k, out1); here = smoothstep(0., .04, k)*(1. - smoothstep(.62, 1., k + .2*h3));
  if(ptHash(id, 10) < u_core*.12){ X = b*.2*u_reach*vec3(1.25, .7, 1.); here = 1.; twin = true; }              // the heap in the middle, which stays
  if(twin && ptHash(id, 18) < .5) X.x = -X.x;
  gGrain = .0052*u_size*(.45 + 1.1*h2*h2)*here*u_scale; if(gGrain < 1e-4) return none();
  q = done(X, b + vec3(0., .35, .3)); vBase = pal(hueAt((loose ? floor(h1*5.99) : floor(ptHash(c, 15)*5.99))/6.)); vM = vec4(h3, 0., 0., 0.); return q;
}
#endif
#ifdef MESH_FS
void meshCut(){ if(gPart == 0 && dot(gl_PointCoord - .5, gl_PointCoord - .5) > .25) discard; }
vec4 meshShade(){
  if(gPart == 1) return lit(normalize(vN), lin(vBase)*(.6 + .5*vM.x), u_gloss*1.5);
  vec2 d = gl_PointCoord*2. - 1.; if(dot(d, d) > 1.) discard; return lit(normalize(normalize(vN)*.5 + vec3(d.x, -d.y, sqrt(max(0., 1. - dot(d, d))))), lin(vBase)*(.75 + .4*vM.x), u_gloss*.6);
}
#endif
` + RIBS_IMAGE
};
