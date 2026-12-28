/* Sound totem: a stack of discs, combs, rings and beads thrown out by each hit in the sound, round a hollow ribbed column.
   After a piece Andy Thomas makes in Houdini: a lathe shape swells with the audio level and throws out particles of
   different stuff (honey, mud, water), and a moving zone sucks them back in and deletes them, which carves the hollows.
   That is a particle simulation of minutes a frame. Here each hit (songHit, 08a1-song.js) is one piece whose shape is a function
   of its age: out in a tenth of a second, then it shrinks, thickens, crumples, sags and is pulled into the middle. So
   it runs live, loops, and an export draws the same moment the same way.
   parts (mesh, 09f1-solids.js): 0 discs and rings, one a hit; 1 the rods of a comb; 2 the column, its outside and its inside;
   3 beads; 4 the grains that cover the gritty pieces. */
const TOTEM_BEADS = 8;
SCENES.totem = {
  name:'Sound totem', kind:'2d', group:'forms', bg:true, song:true,
  params:[
    ['reach','How far a hit throws',.2,2,.01,1], ['tall','Height of the stack',.2,3,.01,1.5], ['spread','Height by pitch → anywhere',0,1,.01,.6], ['off','Off centre',0,1,.01,.35], ['thick','Thickness',.005,.15,.001,.02],
    ['combs','Combs',0,1,.01,.8], ['plates','Plates',0,1,.01,.5], ['rings','Rings',0,1,.01,.25], ['beads','Beads',0,1,.01,.6], ['rods','Rods in a comb',12,120,1,84,I], ['bead','Bead size',.2,3,.01,1],
    ['column','Column',0,1,.005,.2], ['ribs','Ribs on the column',0,30,1,13,I], ['lean','Column bends',0,2,.01,.8], ['hollow','Hollowed out',0,1,.01,.6],
    ['life','Seconds a piece lasts',.5,9,.05,5], ['pull','Pulled back in',0,1,.01,.7], ['crumple','Crumples as it ages',0,1.5,.01,.5], ['drape','Sags as it ages',-1,1,.01,.35], ['swell','Sound swells the column',0,3,.01,1.2], ['travel','Seconds for sound to climb the column',.1,6,.05,1.5],
    ['listen','Use the sound that is playing',0,1,1,1,B], ['call','Made-up song: chirps · trill · warble · whistle · knocks · chorus',0,5,1,5,I], ['calls','Calls / loop',1,16,1,14,I], ['tune','Tune number',0,99,1,3,I],
    ['grit','Gritty pieces',0,1,.01,.6], ['grains','Grains (thousands)',0,300,1,140,I], ['grain','Grain size',.3,3,.01,1], ['dust','Spray (thousands)',0,100,1,16,I], ['dustSize','Spray size',.5,6,.05,1.6], ['haze','Haze',0,1,.01,.1],
    ['scale','Size',.3,2,.01,.88], ['yaw','Turn angle',-3.142,3.142,.01,0], ['tilt','Tilt',-1.571,1.571,.01,.24], ['persp','Perspective',0,1,.01,.4], ['turns','Turns / loop',-3,3,1,0,I], ['sway','Sway',0,1,.01,.2], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['colSpan','Colour span (palette)',0,3,.01,1], ['vary','Colour varies between pieces',0,1,.01,.15], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
    ['gloss','Gloss',0,2,.01,.6], ['shadow','Shadows and dark creases',0,1,.01,.9], ['lens','Blur what is far from the front',0,1,.01,.1], ['glow','Glow',0,2,.01,.35], ['flash','Flash on a hit',0,3,.01,1],
  ],
  groups:{reach:'Shape', tall:'Layout', spread:'Layout', off:'Layout', thick:'Shape', combs:'Shape', plates:'Shape', rings:'Shape', beads:'Shape', rods:'Shape', bead:'Shape', column:'Shape', ribs:'Shape', lean:'Shape', hollow:'Shape',
    life:'Sound', pull:'Animation', crumple:'Animation', drape:'Animation', swell:'Sound', travel:'Sound', listen:'Sound', call:'Sound', calls:'Sound', tune:'Sound', grit:'Details', grains:'Details', grain:'Details', dust:'Dust', dustSize:'Dust', haze:'Dust',
    scale:'Layout', yaw:'Layout', tilt:'Layout', persp:'Layout', turns:'Animation', sway:'Animation', swayCycles:'Animation', flow:'Animation',
    colSpan:'Colour & shading', vary:'Colour & shading', offset:'Colour & shading', gloss:'Colour & shading', shadow:'Colour & shading', lens:'Colour & shading', glow:'Colour & shading', flash:'Sound'},
  mesh: [
    {rows: 36, cols: 97, sunCols: 49, count: () => HITS},
    {rows: 9, cols: 8, count: p => +p.combs > .001 ? HITS*Math.round(+p.rods) : 0},
    {rows: 150, cols: 85, sunCols: 49, count: p => +p.column > .004 ? 2 : 0},
    {rows: 11, cols: 15, sunCols: 9, count: p => +p.beads > .001 ? HITS*TOTEM_BEADS : 0},
    {grains: true, count: p => +p.grit > .001 ? +p.grains*1000 : 0},
  ],
  points: {keys: ['rods', 'grains', 'dust', 'listen', 'call', 'calls', 'tune', 'life'], cpu: ['grains', 'dust', 'listen', 'call', 'calls', 'tune', 'life'], count: p => [+p.dust*1000 + HITS, 1]},
  glsl: SONG_LIB + `
#define PT_MAX (150.*uRes.y/1080.)
#define HITS ${HITS}
#define BEADS ${TOTEM_BEADS}
uniform vec4 uHits[HITS];                                            // age in seconds (under 0: none), pitch, loudness, a number of its own
uniform float uLife;
// where the column's middle is at height y
vec3 spine(float y){ return vec3(.16*sin(y*2.1 + .6) + .05*sin(y*4.7 + T*floor(u_swayCycles + .5))*u_sway, 0., .1*sin(y*1.6 + 2.))*u_lean; }
float meshSize(){ return (max(u_reach*1.5, u_tall*.62) + .35)*u_scale; }
// the zone that eats what is there: over 0 is gone. p: a place before the view; k: how far through its life a piece is; column: the windows down one side of it, crossed by its ribs
float eaten(vec3 p, float k, bool column){
  float n = vnoise3(p*vec3(2.6, 1.7, 2.6) + vec3(2.*cos(T), 0., 2.*sin(T))*.35 + 11.);
  if(column){ vec3 d = p - spine(p.y); float side = dot(normalize(d.xz + 1e-4), normalize(vec2(.55, .85))); return n*.8 + side*.42 - mix(1.25, .42, u_hollow) - .16*smoothstep(.1, .8, sin(p.y/max(u_tall, .1)*u_ribs*TAU)); }
  return u_hollow*.62*smoothstep(.05, .8, k)*(.25 + n) - length(p.xz - spine(p.y).xz);
}
#ifdef POINTS_VS
struct Hit { float age, loud, h, k, R, thick; int kind; bool grit; vec3 c; };
float hs(float h, float salt){ return fract(sin(h*917.3 + salt*61.7)*43758.5453); }
Hit hitAt(int i){
  vec4 e = uHits[i]; Hit H; H.age = e.x; H.loud = e.z; H.h = e.w; H.k = clamp(e.x/uLife, 0., 1.);
  float all = max(u_combs + u_plates + u_rings + u_beads, .001), w = hs(e.w, 1.)*all;
  H.kind = w < u_combs ? 0 : w < u_combs + u_plates ? 1 : w < u_combs + u_plates + u_rings ? 2 : 3;
  H.grit = hs(e.w, 2.) < u_grit*(H.kind == 0 ? 0. : H.kind == 1 ? 1. : 2.);
  float open = 1. - exp(-max(e.x, 0.)*13.), shrink = mix(1., .3, u_pull*smoothstep(.04, .8, H.k)), gone = 1. - smoothstep(.8, 1., H.k);
  H.R = u_reach*(.4 + .75*e.z)*(.55 + .6*hs(e.w, 3.))*open*shrink*gone;
  if(e.x < 0. || all < .002) H.R = 0.;
  H.thick = min(u_thick*(.7 + .7*hs(e.w, 4.))*(1. + 1.6*u_pull*H.k), H.R*.7);
  float y = (mix(e.y, hs(e.w, 5.), u_spread) - .5)*u_tall, a = hs(e.w, 6.)*TAU;
  H.c = vec3(0., y, 0.) + spine(y)*.8 + vec3(cos(a), 0., sin(a))*u_off*.38*hs(e.w, 7.)*(1. - .7*H.k);
  H.c = mix(H.c, spine(y*.5) + vec3(0., y*.5, 0.), u_pull*smoothstep(.7, 1., H.k));
  return H;
}
// a place on hit H's sheet, rho out from its middle and y above it, once it has crumpled, sagged and tipped
vec3 worn(Hit H, float rho, float th, float y){
  vec2 u = vec2(cos(th), sin(th)); float k = smoothstep(.02, .9, H.k), n = vnoise3(vec3(u*rho*5., H.h*40.)) - .5, m = vnoise3(vec3(u*2.2, H.h*70. + 3.)) - .5;
  float fold = sin(th*3. + H.h*20.) + .5*sin(th*7. - H.h*31.), out1 = rho/max(u_reach, .1);
  y += u_crumple*k*(.4*n*min(rho*4., 1.) + .3*m*out1) - u_drape*k*rho*out1*(1.5 + .6*fold);
  rho *= 1. + u_crumple*k*.55*m - abs(u_drape)*k*.25*out1*(1. + .5*fold);
  vec3 p = vec3(u.x*rho, y, u.y*rho); float a = H.h*TAU, t = (hs(H.h, 8.) - .5)*(.22 + .8*u_crumple*k);
  p.xz = rot(a)*p.xz; p.xy = rot(t)*p.xy; p.xz = rot(-a)*p.xz; return H.c + p;
}
// the surface of a disc or a ring: s runs from the middle over the top, round the rim and back underneath
vec3 sheet(Hit H, float s, float th){
  if(H.kind == 2){ float tube = min(H.R*(.02 + u_thick*2.2) + .01, H.R*.5)*(1. + u_pull*H.k), a = s*TAU; return worn(H, H.R - tube*(1. - cos(a)), th, tube*sin(a)); }
  float e = 1. - abs(2.*s - 1.), x = 1. - pow(1. - e, 2.3), R = H.kind == 0 ? H.R*mix(.99, .6, smoothstep(.0, .55, H.age)) : H.R;
  return worn(H, R*x, th, (s < .5 ? 1. : -1.)*H.thick*sqrt(max(0., 1. - pow(x, 5.)))*(H.kind == 0 ? .7 : 1.));
}
vec3 toView(vec3 X){
  X *= u_scale; X.xz = rot(u_yaw + T*floor(u_turns + .5) + u_sway*.3*sin(T*floor(u_swayCycles + .5)))*X.xz; X.yz = rot(u_tilt)*X.yz; return X;
}
vec3 dirView(vec3 X){ return toView(X)/u_scale; }
vec3 project(vec3 X){ float k = 1./max(.3, 1. - X.z*u_persp*.5); return vec3(X.xy*k, X.z*k); }
// which of the palette's colours a piece takes: combs the first, plates the second, beads the third and fourth, rings the fifth
float hue(int kind, float h){ return u_offset + uPhase*floor(u_flow + .5) + (float(kind == 2 ? 4 : kind == 3 ? 2 : kind)/5. + (hs(h, 9.) - .5)*.7*u_vary*u_vary)*u_colSpan; }
// bead j of a hit: where it is, and its size along the way it goes round, up and outwards
void beadAt(Hit H, int i, int j, out vec3 c, out vec3 r, out float a){
  float b = ptHash(int(H.h*8191.)*BEADS + j, 1), d = ptHash(int(H.h*8191.)*BEADS + j, 2), k = H.k;
  a = H.h*TAU*3. + (float(j) - 3.5)*(.2 + .16*d); float rad = H.R*(.75 + 1.*b), z = (.03 + .065*d*d)*(.6 + .8*H.loud)*u_bead*(1. - exp(-H.age*7.))*(1. - smoothstep(.85, 1., k))*(1. + .7*k);
  c = H.c + vec3(cos(a)*rad, (b - .5)*.3 + .12*sin(float(j)*1.7 + H.h*9.) - u_drape*k*.3, sin(a)*rad);
  r = d > .8 ? vec3(1.7, .32, 1.5)*z : vec3(1. + 1.1*k*u_pull, mix(.55, 1., b), 1.)*z;
}
#endif
#ifdef MESH_VS
centroid out vec3 vN, vP, vO, vBase, vEdge; centroid out vec4 vM;    // vM: across the piece, how far through its life, just hit, gritty
vec3 none(){ gMeshAt = vec3(0., 0., -9.); vN = vec3(0., 0., 1.); vP = vO = vBase = vEdge = vec3(0.); vM = vec4(0.); return vec3(9., 9., -9.); }
vec3 done(vec3 P, vec3 N){ vO = P; P = toView(P); vP = gMeshAt = P; vN = dirView(N); return project(P); }
vec3 turnedBy(vec3 v, float a){ return vec3(cos(a)*v.z - sin(a)*v.x, v.y, sin(a)*v.z + cos(a)*v.x); }   // x round, y up, z outwards
void paint(Hit H, float mixTo){ float x = hue(H.kind, H.h); vBase = pal(x); vEdge = pal(x + .2*u_colSpan); if(H.kind == 3) vBase = mix(vBase, vEdge, mixTo); vM = vec4(0., H.k, exp(-H.age*9.)*u_flash, H.grit ? 1. : 0.); }
// the column's radius at height h (0 to 1) and angle a: a slow wave, a few bulges, ribs, and the sound climbing it
float girth(float h, float a){
  float y = h*6., cyc = floor(u_swayCycles + .5), heard = songAt(.5, .03 + h*u_travel).a, r = .62 + .2*sin(y*1.5 - sin(T*cyc)*1.2) + .16*sin(y*2.1 + 1.) + .1*sin(y*.65 + 2.);
  r += .3*(vnoise3(vec3(cos(a)*1.6, sin(a)*1.6, y*1.1)) - .5) + .05*sin(a*3. + y*1.7) + .16*pow(.5 + .5*sin((h - .5)*u_ribs*TAU), .7)*step(.5, u_ribs) + u_swell*.7*heard;
  return u_column*.5*r*sqrt(max(0., 1. - pow(abs(2.*h - 1.), 14.)))*(.75 + .45*sin(h*9.4 + 1.));
}
vec3 columnAt(float h, float a, float in1){ float y = (h - .5)*u_tall*1.05, r = girth(h, a)*in1; return vec3(cos(a)*r, y, sin(a)*r) + spine(y); }
vec3 meshAt(int id, vec2 uv, float count){
  float th = uv.y*TAU, e = .01;
  if(gPart == 2){
    float in1 = id == 0 ? 1. : .84; vec3 P = columnAt(uv.x, th, in1), N = normalize(cross(columnAt(min(uv.x + e, 1.), th, in1) - columnAt(max(uv.x - e, 0.), th, in1), columnAt(uv.x, th + .03, in1) - columnAt(uv.x, th - .03, in1)) + 1e-9);
    if(dot(N.xz, P.xz - spine(P.y).xz) < 0.) N = -N;
    vec3 q = done(P, N); float x = hue(0, .5); vBase = pal(x + (id == 0 ? 0. : .2*u_colSpan)); vEdge = pal(x + .2*u_colSpan); vM = vec4(uv.x, .5, .35*u_flash*songAt(.5, .03).g, 0.); return q;
  }
  int per = gPart == 1 ? int(u_rods + .5) : gPart == 3 ? BEADS : 1, i = gPart == 4 ? id % HITS : id/per, j = id - i*per; if(i >= HITS) return none();
  Hit H = hitAt(i); if(H.R < .002) return none();
  if(gPart == 0){
    if(H.kind == 3) return none();
    float s = uv.x; vec3 P = sheet(H, s, th), a = sheet(H, min(s + e, 1.), th) - sheet(H, max(s - e, 0.), th), b = sheet(H, s, th + .04) - sheet(H, s, th - .04), N = cross(b, a);
    if(H.kind != 2 && (s < .03 || s > .97)) N = vec3(0., s < .5 ? 1. : -1., 0.);
    vec3 q = done(P, normalize(N + 1e-9)); paint(H, 0.); vM.x = H.kind == 2 ? 1. : 1. - abs(2.*s - 1.); return q;
  }
  if(gPart == 1){                                                    // a comb's rods, which stay out while its plate draws in
    if(H.kind != 0) return none();
    float n = floor(u_rods + .5), h1 = ptHash(j + int(H.h*4096.)*128, 3), h2 = ptHash(j + int(H.h*4096.)*128, 4), k = H.k*u_crumple, a = (float(j) + (h1 - .5)*1.2*k)/n*TAU, w = min(TAU*H.R/n*.3, .02 + u_thick*.3);
    float r0 = H.R*(.7 + .2*(h2 - .5)*(.3 + 2.*k)), r1 = H.R*(1.08 - .1*h1*k), s = uv.x, bend = sin(s*5. + h1*TAU)*.05*k, r = w*sqrt(max(0., 1. - pow(abs(2.*s - 1.), 6.)))*mix(.7, 1.1, s);
    vec3 m0 = worn(H, mix(r0, r1, s), a + bend, 0.), m1 = worn(H, mix(r0, r1, s) + .01, a + bend, 0.), t = normalize(m1 - m0 + 1e-6), b = normalize(cross(vec3(0., 1., 0.), t) + 1e-6), n1 = cross(t, b), N = b*cos(th) + n1*sin(th);
    vec3 q = done(m0 + N*r, normalize(N + t*(s < .1 ? -1. : s > .9 ? 1. : 0.)*.9)); paint(H, 0.); vM.x = .9; return q;
  }
  if(gPart == 3){
    if(H.kind != 3) return none();
    vec3 c, r; float a; beadAt(H, i, j, c, r, a); float v = (uv.x - .5)*PI; vec3 d = vec3(cos(v)*cos(th), sin(v), cos(v)*sin(th)); float n = 1. + .25*(vnoise3(d*1.7 + float(id)) - .5)*2.*H.k;
    vec3 q = done(c + turnedBy(d*r*n, a), normalize(turnedBy(d/max(r, 1e-5), a))); paint(H, smoothstep(-.7, .7, d.y + 2.6*(ptHash(id, 8) - .5))); vM.x = .5; return q;
  }
  // a grain, somewhere on a gritty piece
  if(!H.grit) return none();
  float h1 = ptHash(id, 5), h2 = ptHash(id, 6), h3 = ptHash(id, 7); th = h2*TAU; gGrain = .0062*u_grain*(.8 + .4*h3)*u_scale*min(1., H.R*6.); vec3 P, N;
  if(H.kind == 3){
    vec3 c, r; float a, z = h1*2. - 1., g = sqrt(1. - z*z); j = int(h3*float(BEADS)); beadAt(H, i, j, c, r, a); vec3 d = vec3(g*cos(th), z, g*sin(th)); float n = 1. + .25*(vnoise3(d*1.7 + float(i*BEADS + j)) - .5)*2.*H.k;
    vec3 q = done(c + turnedBy(d*r*n, a), normalize(turnedBy(d/max(r, 1e-5), a))); paint(H, smoothstep(-.7, .7, d.y + 2.6*(ptHash(i*BEADS + j, 8) - .5))); vM = vec4(h3, vM.yz, 2.); return q;
  }
  float s = h1; if(H.kind != 2){ float x = sqrt(h1); s = .5*(1. - pow(1. - x, 1./2.3)); if(h3 > .6) s = 1. - s; }
  P = sheet(H, s, th); N = cross(sheet(H, s, th + .04) - P, sheet(H, s + e, th) - P);
  vec3 q = done(P, normalize(N + 1e-9)); paint(H, 0.); vM = vec4(h3, vM.yz, 2.); return q;
}
#endif
#ifdef MESH_FS
centroid in vec3 vN, vP, vO, vBase, vEdge; centroid in vec4 vM;
float missing(){ return gPart == 2 ? eaten(vO, 0., true) : gPart == 0 ? eaten(vO, vM.y, false) : gPart == 4 && dot(gl_PointCoord - .5, gl_PointCoord - .5) > .25 ? 1. : -1.; }
void meshCut(){ if(missing() > 0.) discard; }
vec4 meshShade(){
  float gap = missing(); vec3 V = normalize(vec3(-vP.xy*u_persp*.5, 1.)), N = normalize(vN); if(dot(N, V) < 0. && gPart != 4) N = -N;
  if(gPart == 2 || gPart == 0){                                      // the lip of a hole turns in, so a cut edge reads as thick
    vec3 px = dFdx(vP), py = dFdy(vP), a = cross(py, N), b = cross(N, px); float det = dot(px, a), lip = smoothstep(gPart == 2 ? -.09 : -.05, 0., gap);
    vec3 g = (dFdx(gap)*a + dFdy(gap)*b)*sign(det); N = normalize(N + g/max(length(g), 1e-9)*lip*1.1);
  }
  if(gap > 0.) discard;
  float grit = vM.w, spot = 1.;
  if(gPart == 4){ vec2 d = gl_PointCoord*2. - 1.; vec3 b = vec3(d.x, -d.y, sqrt(max(0., 1. - dot(d, d)))); N = normalize(N*.75 + b); spot = .82 + .3*vM.x; }
  else if(grit > .5){ vec3 k = vO*110./max(u_grain, .3); N = normalize(N + .8*(vec3(vnoise3(k), vnoise3(k + 9.), vnoise3(k + 21.)) - .5)); spot = .72; }
  N = normalize(N - V*min(dot(N, V), 0.)*1.02);
  vec3 base = pow(max(vBase, .004), vec3(2.2)), edge = pow(max(vEdge, .004), vec3(2.2)); base = max(mix(vec3(dot(base, vec3(.3, .55, .15))), base, 1.12), 0.)*spot;
  float nl = dot(N, SUN), nv = clamp(dot(N, V), 0., 1.); vec2 sun = mix(vec2(1., .02), sunlight(vP, N, meshSize()), u_shadow); vec3 soak = pow(max(vBase, .02), vec3(1.1));
  vec3 o = base*vec3(4.4, 4.1, 3.7)*max(nl, 0.)*sun.x + base*soak*.9*max(0., (nl + .45)/1.45 - max(nl, 0.))*mix(.3, 1., sun.x) + base*soak*1.5*max(0., .2 - nl)*exp(-sun.y*14./max(u_scale, .1));
  o += base*mix(vec3(.16, .12, .10) + .1*edge, vec3(.52, .55, .6), .5 + .5*N.y) + base*max(0., dot(N, normalize(vec3(.8, -.05, -.4))))*.8;
  vec3 R = reflect(-V, N), Hh = normalize(SUN + V); float smooth1 = grit > .5 ? .12 : 1., win = smoothstep(.35, .8, dot(R, normalize(vec3(-.45, .8, .35))));
  o += u_gloss*smooth1*((win*.55 + .04)*(.05 + .95*pow(1. - nv, 5.)) + pow(max(dot(N, Hh), 0.), 90.)*sun.x*.9 + win*.05*sun.x);
  o += (base*2.2 + edge*.6)*vM.z;
  float top = max(o.r, max(o.g, o.b)); o = mix(o/(1. + o*.4), o/(1. + top*.4), .75);
  return vec4(pow(o*1.1, vec3(1./2.2)), 1.);
}
#endif
#ifdef POINTS_VS
#ifndef MESH_VS
// the flash of each hit, then the spray that flies off its rim
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  bool flash = id < HITS; Hit H = hitAt(flash ? id : id % HITS); if(H.R < .002) return false;
  float h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4); vec3 X; float a, x = hue(H.kind, H.h);
  if(flash){ a = u_flash*exp(-H.age*8.)*.6*H.loud; if(a < .004) return false; X = toView(H.c); size = 150.; }
  else {
    float life = .5 + 1.8*h4, far = u_reach*(.4 + .75*H.loud)*(.5 + .55*hs(H.h, 3.) + 1.1*h1*h1*(1. - exp(-H.age*3.))); if(H.age > life) return false;
    a = 3.*pow(1. - H.age/life, 1.5)*smoothstep(0., .03, H.age); float th = h2*TAU; far *= 1. - exp(-H.age*13.);
    X = toView(H.c + vec3(cos(th)*far, (h3 - .5)*.25*far*(1. - exp(-H.age*4.)) - .12*H.age*H.age, sin(th)*far)); size = u_dustSize*(.8 + 2.4*h3*h3*h3);
  }
  vec3 Y = project(X); q = Y.xy; gPtZ = X.z; size *= Y.z/(abs(X.z) < 1e-4 ? 1e-4 : X.z);
  col = vec4(pal(x + .1*(h4 - .5))*(flash ? 1. : 1.3), a); return true;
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
