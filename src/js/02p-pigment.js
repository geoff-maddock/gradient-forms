/* Pigment tower and Gilded bloom: two more forms after Andy Thomas's sound pieces, built from softer stuff than Sound totem's
   (02o-totem.js). Everything thrown out belongs to one hit in the sound (songHit, 08a1-song.js) and is a function of that hit's
   age, so nothing is stored between frames.
   Pigment tower: heaps of coloured powder on a soft mound, smoke, and white wires that light the powder up for a moment.
   Gilded bloom: a grainy trunk with nuggets of metal, splashes that tear into webs, ruffled petals, trails of light, dust, smoke.
   Powder is drawn as solid grains with shadows (09f1-solids.js); dust and smoke are points (09f-points.js, points.smoke). */
const PIGMENT_WIRES = 14, PIGMENT_LIT = 6, BLOOM_TRAILS = 26, BLOOM_LIT = 5;
const PIGMENT_LIB = SONG_LIB + `
#define PT_MAX (460.*uRes.y/1080.)
#define PT_SMOKE
#define HITS ${HITS}
#define SLOTS ${HIT_SLOTS}
uniform vec4 uHits[HITS];                                            // age in seconds (under 0: none), pitch, loudness, a number of its own
uniform float uLife, uHitAt[SLOTS];                                    // and which hit has each slot, or -1: particles belong to a slot, so they stay with their hit
float hs(float h, float salt){ return fract(sin(h*917.3 + salt*61.7)*43758.5453); }
float swayT(){ return T*floor(u_swayCycles + .5); }
vec3 spine(float y){ return u_lean*vec3(.13*sin(y*2.3 + .6) + .05*u_sway*sin(y*3. + swayT()), 0., .1*sin(y*1.7 + 2.)); }
vec3 toView(vec3 X){ X *= u_scale; X.xz = rot(u_yaw + T*floor(u_turns + .5) + u_sway*.25*sin(swayT()))*X.xz; X.yz = rot(u_tilt)*X.yz; return X; }
vec3 dirView(vec3 X){ return toView(X)/u_scale; }
vec3 project(vec3 X){ float k = 1./max(.3, 1. - X.z*u_persp*.5); return vec3(X.xy*k, X.z*k); }
float hueAt(float k){ return u_offset + uPhase*floor(u_flow + .5) + k/6.*u_colSpan; }   // the palette's colours, by number
vec3 ball(float a, float b){ float z = a*2. - 1., r = sqrt(max(0., 1. - z*z)); return vec3(r*cos(b*TAU), z, r*sin(b*TAU)); }
// round bumps with sharp creases between them, as on a cauliflower or a cloud, 0 to about 1
float billow(vec3 p){ float s = 0., a = .62; for(int i = 0; i < 3; i++){ s += a*abs(vnoise3(p)*2. - 1.); p = p*2.13 + 3.7; a *= .46; } return s; }
vec3 churn(){ return vec3(cos(T), sin(T), -cos(T))*.22; }
// a push towards the walls between the cells of a noise, which gathers scattered dust into threads and knots
vec3 gather(vec3 p){ float e = .06, a = vnoise3(p); return vec3(vnoise3(p + vec3(e, 0., 0.)) - a, vnoise3(p + vec3(0., e, 0.)) - a, vnoise3(p + vec3(0., 0., e)) - a)/e; }
#ifdef MESH_VS
centroid out vec3 vN, vP, vO, vBase; centroid out vec4 vM;           // vM: along or a grain's own number, how far through its life, light of its own, what it is made of
vec3 none(){ gMeshAt = vec3(0., 0., -9.); vN = vec3(0., 0., 1.); vP = vO = vBase = vec3(0.); vM = vec4(0.); gGrain = 0.; return vec3(9., 9., -9.); }
vec3 done(vec3 P, vec3 N){ vO = P; P = toView(P); vP = gMeshAt = P; vN = dirView(normalize(N + 1e-6)); return project(P); }
#endif
#ifdef MESH_FS
centroid in vec3 vN, vP, vO, vBase; centroid in vec4 vM;
// powder: no gloss, light that soaks in a little, and dark hollows
vec3 powder(vec3 N, vec3 base, vec2 sun){
  float nl = dot(N, SUN); vec3 soak = pow(max(vBase, .02), vec3(1.1));
  vec3 o = base*vec3(4.3, 4., 3.6)*max(nl, 0.)*sun.x + base*soak*1.1*max(0., (nl + .5)/1.5 - max(nl, 0.))*mix(.25, 1., sun.x) + base*soak*1.2*max(0., .2 - nl)*exp(-sun.y*12./max(u_scale, .1));
  return o + base*mix(vec3(.14, .11, .12), vec3(.5, .55, .66), .5 + .5*N.y) + base*max(0., dot(N, normalize(vec3(.8, .05, -.5))))*.9;
}
// metal: nothing but what it mirrors, a bright window, a strip and a dark floor, in its own colour
vec3 metal(vec3 N, vec3 V, vec3 base, vec2 sun){
  vec3 R = reflect(-V, N); float win = smoothstep(.55, .8, dot(R, normalize(vec3(-.45, .8, .35)))), strip = smoothstep(.2, .04, abs(R.x - .62))*smoothstep(-.6, .1, R.y), low = smoothstep(.1, -.7, R.y), nv = clamp(dot(N, V), 0., 1.);
  vec3 o = base*mix(.3, 1., sun.x)*(.05 + 3.4*win + 1.8*strip + .32*smoothstep(.1, .9, R.y) + .22*low) + pow(1. - nv, 4.)*.35*(base + .25);
  return o + pow(max(dot(N, normalize(SUN + V)), 0.), 160.)*sun.x*2.5*u_gloss;
}
vec4 shown(vec3 o){ float top = max(o.r, max(o.g, o.b)); o = mix(o/(1. + o*.38), o/(1. + top*.38), .75); return vec4(pow(o*1.1, vec3(1./2.2)), 1.); }
vec3 lin(vec3 c){ c = pow(max(c, .004), vec3(2.25)); return max(mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.04), 0.); }
#endif
`;
// the controls both have, and what they are called; each form adds its own
const PIGMENT_SHARED = {
  sound: [['listen','Use the sound that is playing',0,1,1,1,B], ['call','Made-up song: chirps · trill · warble · whistle · knocks · chorus',0,5,1,5,I], ['calls','Calls / loop',1,16,1,11,I], ['tune','Tune number',0,99,1,3,I]],
  view: [['scale','Size',.3,2,.01,.68], ['yaw','Turn angle',-3.142,3.142,.01,0], ['tilt','Tilt',-1.571,1.571,.01,.22], ['persp','Perspective',0,1,.01,.4], ['turns','Turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.3], ['swayCycles','Sway cycles / loop',1,6,1,1,I]],
  look: [['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I], ['gloss','Gloss',0,2,.01,.8], ['shadow','Shadows and dark creases',0,1,.01,.85], ['lens','Blur what is far from the front',0,1,.01,.2], ['glow','Glow',0,2,.01,.6]],
  groups: {listen:'Sound', call:'Sound', calls:'Sound', tune:'Sound', life:'Sound', scale:'Layout', yaw:'Layout', tilt:'Layout', persp:'Layout', turns:'Animation', sway:'Animation', swayCycles:'Animation', flow:'Animation', colSpan:'Colour & shading', offset:'Colour & shading', gloss:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading', glow:'Colour & shading'},
  keys: ['listen', 'call', 'calls', 'tune', 'life'],
};
SCENES.pigment = {
  name:'Pigment tower', kind:'2d', group:'forms', bg:true, song:true,
  params:[
    ['tall','Height',.3,2.5,.01,1.25], ['wide','Width',.1,1.5,.01,.5], ['taper','Narrower at the top',0,1,.01,.55], ['lump','Lumps',0,1.5,.01,.8], ['lumpSize','Lump size',.4,3,.01,1], ['lean','Tower bends',0,2,.01,.8], ['band','Ribbon wound round it',0,1,.01,.6],
    ['heaps','Clumps',0,1,.01,.7], ['fingers','Fingers',0,1,.01,.35], ['sparks','Flying dots',0,1,.01,.3], ['reach','How far a hit throws',.2,2,.01,1], ['wires','Glowing wires',0,1,.01,.45], ['light','Wires light the powder',0,3,.01,1],
    ['life','Seconds a piece lasts',.5,9,.05,5], ['swell','Sound swells the tower',0,2,.01,.6], ['travel','Seconds for sound to climb the tower',.1,6,.05,1.2],
    ['grains','Grains (thousands)',10,500,1,360,I], ['grain','Grain size',.3,3,.01,1], ['fuzz','Loose powder',0,1,.01,.25],
    ['smoke','Smoke',0,1,.01,.45], ['fans','Fans of light',0,1,.01,.5], ['ground','Soft mound',0,1,.01,1], ['haze','Haze',0,1,.01,.1],
    ...PIGMENT_SHARED.sound, ...PIGMENT_SHARED.view, ...PIGMENT_SHARED.look, ['mix','Colours mixed together',0,1,.01,.65],
  ],
  groups: {tall:'Shape', wide:'Shape', taper:'Shape', lump:'Shape', lumpSize:'Shape', lean:'Shape', band:'Shape', heaps:'Shape', fingers:'Shape', sparks:'Shape', reach:'Shape', wires:'Shape', light:'Colour & shading', swell:'Sound', travel:'Sound', grains:'Dust', grain:'Dust', fuzz:'Dust', smoke:'Dust', fans:'Dust', ground:'Layout', haze:'Dust', mix:'Colour & shading', ...PIGMENT_SHARED.groups},
  mesh: [
    {grains: true, count: p => +p.grains*1000 + (+p.heaps + +p.fingers + +p.sparks > .002 ? HIT_SLOTS*Math.round(+p.grains*38) : 0)},
    {rows: 34, cols: 5, sunCols: 3, count: p => +p.wires > .001 ? PIGMENT_LIT*PIGMENT_WIRES : 0},
  ],
  points: {smoke: true, keys: ['grains', 'smoke', 'fans', ...PIGMENT_SHARED.keys], cpu: ['smoke', 'fans', ...PIGMENT_SHARED.keys], count: p => [HITS + +p.smoke*1600 + +p.fans*140000, 1]},
  glsl: PIGMENT_LIB + `
#define WIRES ${PIGMENT_WIRES}
float meshSize(){ return (max(u_tall*.75, u_wide*1.5) + .35*u_reach + .25)*u_scale; }
#ifdef POINTS_VS
// how wide the tower is at height h (0 to 1), before its lumps
float girth(float h){ float heard = songAt(.5, .03 + h*u_travel).a; return u_wide*mix(1., mix(1., .22, u_taper), pow(h, .8))*(.8 + .16*sin(h*9. + 1.) + u_swell*.45*heard)*sqrt(max(0., 1. - pow(abs(2.*h - 1.), 9.))); }
float gDeep = 1.;                                                    // how far out of a hollow a grain is: 0 at the bottom
vec3 towerAt(float h, float a){
  vec3 d = vec3(cos(a), 0., sin(a)), q = vec3(d.x*1.35, h*u_tall*4.6, d.z*1.35)*u_lumpSize*.95 + .5*vnoise3(d*2. + h*5.) + churn() + 7.;
  float y = (h - .5)*u_tall, b = billow(q); gDeep = smoothstep(.12, .62, b); return spine(y) + vec3(0., y + (b - .4)*.12*u_lump, 0.) + d*girth(h)*(1. - .5*u_lump + 1.3*u_lump*b);
}
struct Hit { float age, k, loud, h, open, gone; int kind; vec3 c, d; };                                  // d: out from the tower
Hit hitAt(int i){
  vec4 e = uHits[i]; Hit H; H.age = e.x; H.k = clamp(e.x/uLife, 0., 1.); H.loud = .45 + .55*e.z; H.h = e.w; float all = max(u_heaps + u_fingers + u_sparks, .001), w = hs(e.w, 1.)*all;
  H.kind = w < u_heaps ? 0 : w < u_heaps + u_fingers ? 1 : 2; H.open = e.x < 0. || all < .002 ? 0. : 1. - exp(-e.x*7.); H.gone = 1. - smoothstep(.55, 1., H.k);
  float h = clamp(mix(e.y, hs(e.w, 2.), .7), .06, .94), a = hs(e.w, 3.)*TAU; if(H.kind == 1) h = max(h, .7); H.d = vec3(cos(a), 0., sin(a));
  float y = (h - .5)*u_tall; H.c = spine(y) + vec3(0., y, 0.) + H.d*girth(h)*mix(1.05, .35, smoothstep(.1, 1., H.k)); return H;
}
bool wired(vec4 e){ return e.x >= 0. && e.x < 1.1 && hs(e.w, 12.) < u_wires; }
// light from the wires of the newest hits on a place
vec3 lamp(vec3 P){ vec3 s = vec3(0.); for(int i = 0; i < 4; i++){ vec4 e = uHits[i]; if(!wired(e)) continue; Hit H = hitAt(i); vec3 v = P - H.c - H.d*.12*u_reach; s += exp(-e.x*4.5)*e.z*H.loud*.1/(dot(v, v) + .02)*mix(vec3(.75, .8, 1.), pal(hueAt(4.)), .35); } return s*u_light; }
#endif
#ifdef MESH_VS
vec3 tint(vec3 q, float r, float h){                                 // which pigment lies where on the tower: patches of each, their edges mixed grain by grain
  float n = vnoise3(q*2.1 + 5.) + (r - .5)*u_mix*.5, m = vnoise3(q*2.7 + 21.) + (fract(r*7.) - .5)*u_mix*.5;
  vec3 c = pal(hueAt(n < .42 ? 0. : n < .6 ? 4. : 1.)); return mix(c, pal(hueAt(2.)), smoothstep(.02, 0., .8 - .24*h - m)); }
vec3 meshAt(int id, vec2 uv, float count){
  if(gPart == 1){                                                    // a wire: a bowed line between two of the knots round a hit
    int i = id/WIRES, j = id - i*WIRES; vec4 e = uHits[i]; if(!wired(e)) return none(); Hit H = hitAt(i);
    float R = u_reach*.24*H.loud*(.7 + .6*H.open), a = floor(ptHash(j + int(e.w*4096.)*32, 1)*7.), b = mod(a + 1. + floor(ptHash(j + int(e.w*4096.)*32, 2)*5.), 7.), s = uv.x*min(1., e.x*9. + .15);
    vec3 A = ball(hs(e.w, 20. + a), hs(e.w, 30. + a))*R*(a < 1. ? 1.5 : .85), B = ball(hs(e.w, 20. + b), hs(e.w, 30. + b))*R*(b < 1. ? 1.5 : .85), M = (A + B)*.5 + ball(ptHash(j, 3), ptHash(j, 4))*R*1.25, C = H.c + H.d*.12*u_reach;
     vec3 P = C + mix(mix(A, M, s), mix(M, B, s), s), t = normalize(mix(M - A, B - M, s) + 1e-5), n1 = normalize(cross(t, vec3(.3, .9, .2)) + 1e-5), n2 = cross(t, n1); float th = uv.y*TAU, w = .003*exp(-e.x*1.6)*(1. - smoothstep(.75, 1.1, e.x))*(.6 + 1.6*pow(abs(2.*s - 1.), 4.));
    vec3 N = n1*cos(th) + n2*sin(th), q = done(P + N*w, N); vBase = mix(vec3(1.), pal(hueAt(4.)), .18); vM = vec4(uv.x, H.k, 1., 3.); return q;
  }
  // a grain of powder: on the tower, on the ribbon round it, or on what a hit threw out
  float r0 = ptHash(id, 0), h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4), loose = u_fuzz*.1*(.1 + pow(h4, 6.)*(h3 < .3 ? 3.5 : 1.)); vec3 P, N, col; float e = .02, deep = 1.;
  gGrain = .0036*u_grain*(.6 + .6*h3)*u_scale; int own = int(u_grains*1000. + .5); float ribbon = u_band*.12;
  if(id < own && r0 > ribbon){
    float h = pow(h1, 1.25), a = h2*TAU; P = towerAt(h, a); deep = gDeep; N = cross(towerAt(min(h + e, 1.), a) - P, towerAt(h, a + .05) - P); if(dot(N, vec3(cos(a), .15, sin(a))) < 0.) N = -N; N = normalize(N + 1e-6);
    col = tint(vec3(cos(a)*.75, h*u_tall*2.3, sin(a)*.75), h3, h); P += N*loose + (ball(h3, h4) - vec3(0., .3, 0.))*loose*.7; vM = vec4(h3, 0., 0., 1.);
  } else if(id < own){                                            // the ribbon: a thin band climbing half way round, bright above and dark below
    float s = h1, w = h2*2. - 1., a = 2.4 + s*3.6 + .6*sin(swayT()), h = .2 + s*.32 + w*.05*sin(s*PI), y = (h - .5)*u_tall; vec3 d = vec3(cos(a), 0., sin(a)); P = spine(y) + vec3(0., y, 0.) + d*(girth(h)*(1.12 + .2*u_lump) + .1*w*sin(s*PI)) + ball(h3, h4)*loose;
    N = normalize(d*.7 + vec3(0., w > 0. ? .8 : -.4, 0.)); col = pal(hueAt(w + (h3 - .5)*.5 > -.15 ? 3. : 4.)); vM = vec4(h3, 0., 0., 1.);
  } else {
    int i = int(uHitAt[id % SLOTS]); if(i < 0) return none(); Hit H = hitAt(i); float grow = H.open*H.gone, f = hs(H.h, 7.), u = f < .5 ? 2. : f < .85 ? 1. : 3.; if(grow < .02) return none();
    vec3 b = ball(h1, h2);
    if(H.kind == 0){                                                 // a clump: a cloud of lumps, flattened as it settles
      float R = u_reach*.23*H.loud*grow*(.7 + .6*hs(H.h, 8.)); vec3 q = b*1.5 + H.h*30. + H.age*.05, sq = vec3(1.15, mix(1., .7, H.k), 1.15);
      float n = billow(q); deep = smoothstep(.1, .55, n); vec3 t = normalize(cross(b, vec3(.31, .9, .27))), c = cross(b, t); float nt = billow(q + t*.12), nc = billow(q + c*.12); P = H.c + H.d*R*.35 + b*sq*R*(.45 + n); N = normalize(b - (t*(nt - n) + c*(nc - n))/.12*.8 + 1e-5); P += N*loose*1.4;
    } else if(H.kind == 1){                                          // a finger: straight up, thick at the foot, falling back into the heap
      float R = u_reach*.075*(.8 + .7*hs(H.h, 8.)), L = u_reach*.62*H.loud*H.open*(1. - .75*smoothstep(.15, .9, H.k)), y = pow(h1, .8), a = h2*TAU; vec3 d = vec3(cos(a), 0., sin(a));
      float n = billow(vec3(d.xz*1.4, y*5. + H.h*20.)); P = H.c + vec3((hs(H.h, 9.) - .5)*.3*y*y, y*L, 0.) + d*R*(1.5 - .8*y)*(.5 + n)*sqrt(max(0., 1. - pow(y, 8.)))*min(1., grow*2.); N = normalize(d + vec3(0., y > .9 ? 1.5 : .1, 0.)); P += b*loose*1.2;
    } else {                                                         // flying dots: a ball that floats off, or a comet's tail
      if(h3 > .16) return none(); float up = u_reach*(.35 + .6*hs(H.h, 8.))*(1. - exp(-H.age*.9)); gGrain *= 1.25;
      if(f < .5) P = H.c + H.d*up*.7 + vec3(0., up, 0.) + b*u_reach*(.05 + .05*H.loud)*pow(h4, .33)*min(1., grow*2.);
      else { float s = h1, a = atan(H.d.z, H.d.x) + (1. - s)*1.8 - up*.5; P = spine(H.c.y) + vec3(cos(a), 0., sin(a))*(length(H.c.xz) + .28*u_reach*(1. - s*s)) + vec3(0., H.c.y + up*1.15*s + .1, 0.) + b*(.012 + .05*(1. - s))*h4; }
      N = normalize(b + vec3(0., .5, .4)); u = mod(u + hs(H.h, 10.)*3., 4.) < 2. ? 3. : 1.; vM.w = 1.;
    }
    col = pal(hueAt(h3*1.0 < u_mix*.35 ? (u == 2. ? 4. : 0.) : u)); vM = vec4(h3, H.k, .35*exp(-H.age*6.)*H.loud, 1.); gGrain *= min(1., grow*3.);
  }
  vec3 q = done(P, N); vBase = col*mix(1., .3 + .7*deep, u_shadow); vO = lamp(P) + col*vM.z*u_light; return q;                              // powder has no use for its own place, so vO brings the light of the wires
}
#endif
#ifdef MESH_FS
void meshCut(){ if(gPart == 1 || dot(gl_PointCoord - .5, gl_PointCoord - .5) > .25) discard; }              // a wire casts no shadow
vec4 meshShade(){
  if(gPart == 1) return vec4(vBase*2.6, 1.);
  vec2 d = gl_PointCoord*2. - 1.; if(dot(d, d) > 1.) discard;
  vec3 N = normalize(normalize(vN) + .45*vec3(d.x, -d.y, sqrt(max(0., 1. - dot(d, d))))), base = lin(vBase)*(.75 + .45*vM.x); vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow);
  return shown(powder(N, base, sun) + (base*1.3 + .06)*vO*2.2);
}
#endif
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  float h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4), r0 = ptHash(id, 5), all = u_smoke*1600. + u_fans*140000.; vec3 X;
  if(id < HITS){                                                     // the glare behind the wires
    vec4 e = uHits[id]; if(!wired(e)) return false; Hit H = hitAt(id); X = H.c + H.d*.12*u_reach; size = 440.*u_reach*u_scale*H.loud; col = vec4(mix(vec3(.75, .8, 1.), pal(hueAt(4.)), .4), exp(-e.x*2.2)*2.2*H.loud*min(u_light, 1.5)); gPuff = vec4(0.);
  } else if(r0*all < u_smoke*1600.){                                 // smoke: off the sides and up from the top, each puff once or more a loop
    float turns = max(1., floor(uLoopSec/5. + .5)), k = fract(h1 + uPhase*turns), h = h2 < .4 ? .92 : h2, a = h3*TAU, wisp = smoothstep(.3, .7, vnoise3(vec3(h1*7., h3*3., 2.))), y = (h - .5)*u_tall, rise = h2 < .4 ? 1. : .22; vec3 d = vec3(cos(a), 0., sin(a));
    X = spine(y) + vec3(0., y + k*.75*rise*u_tall*.6, 0.) + d*girth(h)*(h2 < .4 ? .5 : 1.02 + .25*k); X += (vec3(vnoise3(X*2.2 + churn()), vnoise3(X*2.2 + 9.), vnoise3(X*2.2 + 19.)) - .5)*.8*k;
    size = (60. + 130.*k)*(.6 + .7*h4)*u_scale; col = vec4(pal(hueAt(h2 < .4 ? 0. : h4 < .3 ? 1. : h4 < .4 ? 2. : 4.)), .13*wisp*sin(PI*k)*(.4 + songAt(.5, k*2.).a)); gPuff = vec4(1., h1*40., .75, 0.);
  } else {                                                           // a fan: streaks spreading level from the top of the tower, curling up at their ends
    int i = int(uHitAt[int(h1*float(SLOTS))]); if(i < 0) return false; vec4 e = uHits[i]; if(hs(e.w, 14.) > .34) return false; float R = u_reach*(.45 + .5*e.z)*(1. - exp(-e.x*3.))*pow(h2, .7), a = h3*TAU, st = pow(vnoise3(vec3(cos(a)*14., sin(a)*14., e.w*50.)), 2.5)*3., b = R/max(u_reach, .1);
    float y = u_tall*(.28 + .3*hs(e.w, 15.)); X = spine(y) + vec3(cos(a)*R, y + .35*u_reach*b*b*(hs(e.w, 16.) - .25) + (h4 - .5)*.02, sin(a)*R); size = 30.*u_scale*(.35 + b); col = vec4(pal(hueAt(1.))*1.1, .085*st*exp(-e.x*.6)*(1. - smoothstep(.6, 1., e.x/uLife))*smoothstep(0., .25, b)); gPuff = vec4(0.);
  }
  X = toView(X); vec3 Y = project(X); q = Y.xy; gPtZ = X.z + (id < HITS ? .25 : gPuff.x > .5 ? .06 : 0.); size *= Y.z/(abs(X.z) < 1e-4 ? 1e-4 : X.z); return col.a > .002;
}
#endif
#endif
#ifndef POINTS_VS
#ifndef MESH_FS
// a soft mound under the tower, its edge frayed into another colour, and the tower's shadow on it
vec3 ground(vec2 p, vec3 c){
  if(uTransp > .5) return c;
  vec2 b = project(toView(vec3(0., -u_tall*.5, 0.))).xy, q = (p - b)/u_scale; float n = vnoise3(vec3(q*3.2, 4.)) + .5*vnoise3(vec3(q*8., 9.)) - .75, d = length((q + vec2(0., 1.3))/vec2(1.95, 1.75)) + n*.06, m = smoothstep(1.02, .9, d);
  vec3 g = pal(hueAt(5.))*(.62 + .16*n + .3*smoothstep(-1.4, .2, q.y)*smoothstep(1., .4, d)); c = mix(c, mix(g, pal(hueAt(4.))*.6, smoothstep(.93, 1., d)*.5), m*.92*u_ground);
  vec2 s = (q - vec2(.12, -.02))/vec2(.42 + u_wide*.75, .17 + u_wide*.16); return c*(1. - .72*u_shadow*exp(-dot(s, s)*1.1));
}
#define GROUND(p, c) ground(p, c)
` + SOLID_IMAGE + `
#endif
#endif
`
};
SCENES.bloom = {
  name:'Gilded bloom', kind:'2d', group:'forms', bg:true, song:true,
  params:[
    ['tall','Height of the trunk',.3,2.5,.01,1.15], ['wide','Trunk width',.02,.6,.005,.06], ['lump','Lumps',0,1.5,.01,.9], ['broken','Trunk broken up',0,1,.01,.7], ['lean','Trunk bends',0,2,.01,.7], ['nuggets','Nuggets of metal',0,60,1,24,I], ['nugget','Nugget size',.2,3,.01,1],
    ['splash','Splashes',0,1,.01,.17], ['petals','Petals',0,1,.01,.55], ['ruffle','Ruffles',0,2,.01,1], ['tear','Splashes tear',0,1,.01,.9], ['reach','How far a hit throws',.2,2,.01,.9], ['trails','Trails of light',0,1,.01,.5], ['rainbow','Rainbow in the trails',0,1,.01,.7], ['curl','Trails curl',-3,3,.01,1.3],
    ['life','Seconds a piece lasts',.5,9,.05,3.2], ['swell','Sound swells the trunk',0,2,.01,.35], ['travel','Seconds for sound to climb the trunk',.1,6,.05,1.2],
    ['grains','Grains (thousands)',0,400,1,260,I], ['grain','Grain size',.3,3,.01,1], ['fuzz','Loose grains',0,1,.01,.4],
    ['dust','Drifting dust (thousands)',0,150,1,60,I], ['dustSize','Dust size',.5,6,.05,1.6], ['web','Dust gathers into threads',0,2,.01,1.5], ['spread','How far dust drifts',.2,2,.01,1], ['smoke','Smoke',0,1,.01,.6], ['haze','Haze',0,1,.01,.05],
    ...PIGMENT_SHARED.sound, ...PIGMENT_SHARED.view.map(d => d[0] === 'scale' ? [...d.slice(0, 5), .76] : d), ...PIGMENT_SHARED.look,
  ],
  groups: {tall:'Shape', wide:'Shape', lump:'Shape', broken:'Shape', lean:'Shape', nuggets:'Shape', nugget:'Shape', splash:'Shape', petals:'Shape', ruffle:'Shape', tear:'Animation', reach:'Shape', trails:'Shape', rainbow:'Colour & shading', curl:'Shape', swell:'Sound', travel:'Sound', grains:'Dust', grain:'Dust', fuzz:'Dust', dust:'Dust', dustSize:'Dust', web:'Dust', spread:'Dust', smoke:'Dust', haze:'Dust', ...PIGMENT_SHARED.groups},
  mesh: [
    {grains: true, count: p => +p.grains*1000},
    {rows: 44, cols: 129, sunCols: 65, count: p => +p.splash > .001 ? HITS : 0},
    {rows: 22, cols: 73, sunCols: 37, count: p => +p.petals > .001 ? HITS*3 : 0},
    {rows: 20, cols: 25, sunCols: 13, count: p => Math.round(+p.nuggets)},
    {rows: 44, cols: 5, sunCols: 3, count: p => +p.trails > .001 ? BLOOM_LIT*BLOOM_TRAILS : 0},
  ],
  points: {smoke: true, keys: ['grains', 'nuggets', 'dust', 'smoke', ...PIGMENT_SHARED.keys], cpu: ['grains', 'nuggets', 'dust', 'smoke', ...PIGMENT_SHARED.keys], count: p => [HITS + +p.dust*1000 + +p.smoke*8000, 1]},
  glsl: PIGMENT_LIB + `
#define TRAILS ${BLOOM_TRAILS}
float meshSize(){ return (max(u_tall*.6, u_reach*.95) + .3)*u_scale; }
// where a splash has torn: over 0 is gone. It starts whole, opens in holes, and ends as threads
float torn(vec3 u, float k){ float n = vnoise3(u*5.2 + 1.5*vnoise3(u*3. + 9.)) + .4*vnoise3(u*13. + 4.) - .2; return abs(n - .5)*2. - mix(1.25, .13, smoothstep(-.12, .4, k)*u_tear) - (1. - u_tear)*.3*(1. - k); }
#ifdef POINTS_VS
float girth(float h){ float heard = songAt(.5, .03 + h*u_travel).a; return u_wide*(.85 + .3*sin(h*11. + 2.) + .22*sin(h*23. + swayT()) + u_swell*.9*heard)*sqrt(max(0., 1. - pow(abs(2.*h - 1.), 10.))); }
float gDeep = 1.;
vec3 trunkAt(float h, float a){ vec3 d = vec3(cos(a), 0., sin(a)), q = vec3(d.x*.8, h*u_tall*4.2, d.z*.8) + churn() + 3.; float y = (h - .5)*u_tall, b = billow(q); gDeep = smoothstep(.12, .6, b); return spine(y) + vec3(0., y, 0.) + d*girth(h)*(1. - .5*u_lump + 1.3*u_lump*b); }
struct Hit { float age, k, loud, h, open, gone; int kind; vec3 c, d, u, v; };                              // d: the way it faces, u and v across that
Hit hitAt(int i){
  vec4 e = uHits[i]; Hit H; H.age = e.x; H.k = clamp(e.x/uLife, 0., 1.); H.loud = .5 + .5*e.z; H.h = e.w; float all = max(u_splash + u_petals, .001), a = hs(e.w, 3.)*TAU, h = mix(e.y, hs(e.w, 2.), .75), y = (clamp(h, .05, .95) - .5)*u_tall;
  H.kind = hs(e.w, 1.)*all < u_splash ? 0 : 1; H.open = e.x < 0. || all < .002 ? 0. : 1. - exp(-e.x*(H.kind == 0 ? 9. : 7.)); H.gone = 1. - smoothstep(.75, 1., H.k);
  H.d = normalize(vec3(cos(a), (hs(e.w, 4.) - .35)*(H.kind == 0 ? 2.4 : 1.1), sin(a))); H.c = spine(y) + vec3(0., y, 0.) + H.d*u_wide*(H.kind == 0 ? .2 : 1.1);
  H.u = normalize(cross(H.d, vec3(.21, .95, .17))); H.v = cross(H.d, H.u); return H;
}
bool trailed(vec4 e){ return e.x >= 0. && e.x < 1.9 && hs(e.w, 12.) < u_trails; }
#endif
#ifdef MESH_VS
vec3 splashAt(Hit H, float s, float th){
  vec2 w = vec2(cos(th), sin(th)); float R = u_reach*.5*H.loud*H.open*(1. + .25*H.k), fing = pow(vnoise3(vec3(w*3., H.h*50.)), 2.)*1.2 + 1.1*pow(vnoise3(vec3(w*11., H.h*70.)), 3.), rho = R*s*(.72 + .45*fing*s*s);
  float n = vnoise3(vec3(w*s*3., H.h*40.)) - .5, m = vnoise3(vec3(w*s*8., H.h*20. + H.age*.3)) - .5, cup = mix(.25, .85, hs(H.h, 6.));
  vec3 P = H.c + (H.u*w.x + H.v*w.y)*rho + H.d*(R*cup*s*s + .36*R*n + .13*R*m); P.y -= .035*H.age*H.age*s*u_reach; return mix(P, H.c, (1. - H.gone)*.6);
}
// a flower is three ruffled discs, one in another; a leaf is the same disc drawn out long and rolled
vec3 petalAt(Hit H, int j, float s, float th){
  float f = float(j), leaf = step(.62, hs(H.h, 9.)), R = u_reach*mix(.17, .2, leaf)*H.loud*H.open*(1. - .2*f)*(.75 + .6*hs(H.h, 8.))*(1. - .5*smoothstep(.3, 1., H.k)); vec2 w = vec2(cos(th), sin(th));
  float frill = sin(th*(4. + f) + H.h*30. + f*2.) + .55*sin(th*(9. + 2.*f) - H.h*50.), n = vnoise3(vec3(w*s*2.2, H.h*60. + f*3.)) - .5, up = mix(.35, 1.25, f/2.)*(1. - leaf) + leaf*.4 + .25*H.k;
  if(leaf > .5){
    vec2 q = w*s*vec2(1.9, .5)*(1. - .25*f); float bend = q.x*(.9 + hs(H.h, 10.)) + f*2.09; vec3 a = H.u*cos(f*2.09) + H.v*sin(f*2.09), b = cross(H.d, a);
    return H.c + R*(a*sin(q.x + .9) + H.d*(1.1 - cos(q.x*1.3 + .9)) + b*(q.y + .3*n) + H.d*.5*n + H.d*(1.2*q.y*q.y + .1*u_ruffle*frill*s*s*abs(w.y)));
  }
  float rho = R*s*cos(up*s)*(1. + .12*frill*s*u_ruffle); return H.c + (H.u*w.x + H.v*w.y)*rho + H.d*(R*(sin(up*s)*s + .24*u_ruffle*frill*s*s + .8*n*s) + R*.1*f);
}
vec3 meshAt(int id, vec2 uv, float count){
  float th = uv.y*TAU, e = .012;
  if(gPart == 0){                                                    // a grain of the trunk; the trunk is eaten through in places
    float h = ptHash(id, 1), a = ptHash(id, 2)*TAU, h3 = ptHash(id, 3), h4 = ptHash(id, 4), y = (h - .5)*u_tall, gap = vnoise3(vec3(0., y*3.1, 0.) + churn() + 31.) + .35*vnoise3(vec3(cos(a), y*5., sin(a))*1.4 + 8.) - .17;
    if(gap < u_broken*.52) return none(); vec3 P = trunkAt(h, a); float deep = gDeep; vec3 N = cross(trunkAt(min(h + e, 1.), a) - P, trunkAt(h, a + .06) - P); if(dot(N, vec3(cos(a), 0., sin(a))) < 0.) N = -N; N = normalize(N + 1e-6);
    float loose = u_fuzz*.16*pow(h4, 5.); P += (N + ball(h3, fract(h4*31.)))*loose; gGrain = .0032*u_grain*(.7 + .7*h3)*u_scale;
    vec3 q = done(P, N); vBase = pal(hueAt(0.) + (h3 - .5)*.04)*mix(1., .3 + .7*deep, u_shadow); vM = vec4(h3, 0., .5*songAt(.5, .03 + h*u_travel).g, 1.); return q;
  }
  if(gPart == 3){                                                    // a nugget, half sunk in the trunk, swelling with its own band of pitch
    float a = ptHash(id, 1)*TAU, h = .04 + .92*ptHash(id, 2), y = (h - .5)*u_tall, band = ptHash(id, 3), R = u_nugget*(.028 + .05*ptHash(id, 4)*ptHash(id, 5))*(.7 + .9*songSwell(band)), v = (uv.x - .5)*PI; vec3 d = vec3(cos(v)*cos(th), sin(v), cos(v)*sin(th)), k = d*1.3 + float(id)*3.7 + churn();
    float n = vnoise3(k)*1.5 + .3; vec3 t = normalize(cross(d, vec3(.31, .9, .27))), b = cross(d, t); float nt = vnoise3(k + t*.13)*1.5 + .3, nb = vnoise3(k + b*.13)*1.5 + .3;
    vec3 P = spine(y) + vec3(0., y, 0.) + vec3(cos(a), 0., sin(a))*girth(h)*.95 + d*R*n*vec3(1., 1.3, 1.), q = done(P, d*n - (t*(nt - n) + b*(nb - n))/.13); vBase = pal(hueAt(1.)); vM = vec4(uv.x, 0., 0., 2.); return q;
  }
  if(gPart == 4){                                                    // a trail: a fan of threads that curl away from a hit, drawn on and then rubbed out from its root
    int i = id/TRAILS, j = id - i*TRAILS; vec4 f = uHits[i]; if(!trailed(f)) return none(); Hit H = hitAt(i); float g = float(j)/float(TRAILS) - .5, side = hs(H.h, 13.) < .5 ? 1. : -1., s0 = smoothstep(.35, 1.9, f.x), s1 = 1. - exp(-f.x*5.), s = mix(s0, s1, uv.x), c = side*u_curl*(1. + g*1.1) + .001;
    float L = u_reach*1.05*H.loud*(1. + .35*sin(g*9. + H.h*20.)); vec3 a = normalize(H.d + H.u*g*.9 + H.v*.12*sin(g*17.)), b = normalize(cross(a, H.u) + H.v*g); vec3 P = H.c + L*(a*sin(c*s) + b*(1. - cos(c*s)))/c + H.v*L*.12*g*s*s*sin(s*6.), t = normalize(a*cos(c*s) + b*sin(c*s)), n1 = normalize(cross(t, vec3(.2, .3, .9))), n2 = cross(t, n1);
    float w = .0034*pow(max(sin(PI*uv.x), 0.), .5)*(1. - .5*abs(g))*(1. - s0); vec3 N = n1*cos(th) + n2*sin(th), q = done(P + N*w, N); vec3 hue = .5 + .5*cos(TAU*(g*.9 + s*.8 + H.h*3. + vec3(0., .33, .67))); vBase = mix(pal(hueAt(4.)), hue, u_rainbow); vM = vec4(uv.x, H.k, exp(-f.x*2.), 3.); return q;
  }
  int i = gPart == 2 ? id/3 : id, j = id - i*3; Hit H = hitAt(i); if(H.open*H.gone < .01 || H.kind != gPart - 1) return none(); float s = uv.x; vec3 P, a, b;
  if(gPart == 1){ s = mix(.02, 1., s); P = splashAt(H, s, th); a = splashAt(H, s + e, th) - splashAt(H, s - e, th); b = splashAt(H, s, th + .03) - splashAt(H, s, th - .03); }
  else { P = petalAt(H, j, s, th); a = petalAt(H, j, min(s + e, 1.), th) - petalAt(H, j, max(s - e, 0.), th); b = petalAt(H, j, s, th + .05) - petalAt(H, j, s, th - .05); P = mix(P, H.c, 1. - H.gone); }
  vec3 N = cross(b, a); if(s < .03) N = H.d; vec3 q = done(P, normalize(N + 1e-8)); float f = hs(H.h, 7.);
  vBase = gPart == 1 ? pal(hueAt(1.)) : mix(pal(hueAt(f < .4 ? 2. : f < .75 ? 3. : 4.)), pal(hueAt(3.)), .25*(1. - s)); vM = vec4(s, H.k, .5*exp(-H.age*6.), gPart == 1 ? 2. : 0.); if(gPart == 1) vO = vec3(cos(th)*s, sin(th)*s, H.h*30.); return q;
}
#endif
#ifdef MESH_FS
void meshCut(){ if(gPart == 4 || (gPart == 0 && dot(gl_PointCoord - .5, gl_PointCoord - .5) > .25) || (gPart == 1 && torn(vO, vM.y) > 0.)) discard; }
vec4 meshShade(){
  if(gPart == 4) return vec4(vBase*(1.1 + 1.6*vM.z) + .5*vM.z, 1.);
  float gap = gPart == 1 ? torn(vO, vM.y) : -1.; vec3 V = normalize(vec3(-vP.xy*u_persp*.5, 1.)), N = normalize(vN); if(gPart != 0 && dot(N, V) < 0.) N = -N;
  if(gPart == 1){                                                    // liquid is drawn up thick along a torn edge, so the edge is round
    vec3 px = dFdx(vP), py = dFdy(vP), a = cross(py, N), b = cross(N, px); float det = dot(px, a), lip = smoothstep(-.16, 0., gap); vec3 g = (dFdx(gap)*a + dFdy(gap)*b)*sign(det); N = normalize(N + g/max(length(g), 1e-9)*lip*1.3);
    N = normalize(N + .5*(vec3(vnoise3(vO*9.), vnoise3(vO*9. + 7.), vnoise3(vO*9. + 17.)) - .5));
  }
  if(gap > 0.) discard;
  vec3 base = lin(vBase);
  if(gPart == 0){ vec2 d = gl_PointCoord*2. - 1.; if(dot(d, d) > 1.) discard; N = normalize(N + .7*vec3(d.x, -d.y, sqrt(max(0., 1. - dot(d, d))))); base *= .75 + .5*vM.x; }
  N = normalize(N - V*min(dot(N, V), 0.)*1.02); vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow);
  if(gPart == 1 || gPart == 3) return shown(metal(N, V, base, sun) + base*vM.z*2.);
  vec3 o = powder(N, base, sun) + base*vM.z*(gPart == 0 ? 1.2 : 2.5);
  if(gPart == 2){ float nv = clamp(dot(N, V), 0., 1.); o += u_gloss*(.045 + .3*pow(1. - nv, 5.))*smoothstep(.35, .8, dot(reflect(-V, N), normalize(vec3(-.45, .8, .35))))*1.2 + u_gloss*.5*pow(max(dot(N, normalize(SUN + V)), 0.), 60.)*sun.x; }
  return shown(o);
}
#endif
#ifdef POINTS_VS
#ifndef MESH_VS
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  float h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4), r0 = ptHash(id, 5), all = u_dust*1000. + u_smoke*8000.; vec3 X;
  if(id < HITS){                                                     // the glare where a trail starts
    vec4 e = uHits[id]; if(!trailed(e)) return false; Hit H = hitAt(id); X = H.c + H.d*.1*u_reach; size = 300.*u_reach*u_scale*H.loud; col = vec4(mix(vec3(1., .95, .85), pal(hueAt(4.)), .4), exp(-e.x*4.5)*.75*H.loud); gPuff = vec4(0.);
  } else if(r0*all > u_smoke*8000.){                                 // dust: thrown wide by a loud moment, then gathered into threads as it hangs there
    float turns = max(1., floor(uLoopSec/7. + .5)), k = fract(h1 + uPhase*turns), age = k*uLoopSec/turns, h = h2; float then = songAt(.5, age).g; vec3 d = ball(h3, h4);
    float cloud = floor(h1*7.), lean1 = hs(cloud*.137 + .05, 3.)*TAU; d = normalize(d + 1.1*vec3(cos(lean1), hs(cloud*.137 + .05, 4.) - .4, sin(lean1))); float y = (hs(cloud*.137 + .05, 5.) - .5)*u_tall*.8;
    X = spine(y) + vec3(0., y, 0.) + d*u_spread*(.12 + .95*pow(h2, .6)*(1. - exp(-age*.9))); X += gather(X*2.6 + 40.)*-.3*u_web*smoothstep(0., .5, k) + gather(X*6. + 11.)*-.075*u_web; X.y -= .02*age;
    size = u_dustSize*(.8 + 1.5*h4*h4); col = vec4(pal(hueAt(cloud < 4. ? 2. : 5.))*.95, .8*(1. - smoothstep(.65, 1., k))*smoothstep(0., .03, k)*(.15 + .85*smoothstep(.05, .5, then))); gPuff = vec4(1., 0., 0., 0.);
  } else {                                                           // a plume: puffs that leave a hit one after another, slow down, spread and thin out
    int i = int(uHitAt[int(h1*float(SLOTS))]); if(i < 0) return false; vec4 e = uHits[i]; if(hs(e.w, 14.) > .15 + .4*u_smoke) return false; Hit H = hitAt(i); float s = h2, a = e.x - s*.5; if(a < 0.) return false; float k = clamp(a/(uLife*.9), 0., 1.), far = (1. - exp(-a*1.1))*(1. - .55*s);
    vec3 d = normalize(H.d + vec3(0., hs(H.h, 15.) - .3, 0.)), b = ball(h3, h4); X = H.c + d*u_reach*.95*far + b*u_reach*(.05 + .24*far)*(.5 + .5*h4) + (vec3(vnoise3(b*1.7 + H.h*9.), vnoise3(b*1.7 + 5.), vnoise3(b*1.7 + 15.)) - .5)*.3*far; X.y += .05*a*(hs(H.h, 17.) - .3)*2.;
    size = u_reach*(45. + 130.*sqrt(far))*(.55 + .7*h4)*u_scale; col = vec4(pal(hueAt(hs(H.h, 16.) < .5 ? 2. : 3.)), .2*u_smoke*(1. - k)*(1. - k)*smoothstep(0., .08, a)*(1. - smoothstep(.7, 1., H.k))); gPuff = vec4(1., h1*40., 1., 0.);
  }
  X = toView(X); vec3 Y = project(X); q = Y.xy; gPtZ = X.z; size *= Y.z/(abs(X.z) < 1e-4 ? 1e-4 : X.z); return col.a > .002;
}
#endif
#endif
#ifndef POINTS_VS
#ifndef MESH_FS
` + SOLID_IMAGE + `
#endif
#endif
`
};
