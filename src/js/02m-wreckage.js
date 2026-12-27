/* Wreckage: three pieces drawn from the habits of early glitch collage (pictures torn, cropped, pushed and gridded by hand).
   gridWreck: flat slabs of colour with torn edges lying on, and showing, bent wire grids.
   splinters: hundreds of shards, each cut from a different part of the same marbled sheet.
   taffy: a square of picture pulled out into tongues with a smear tool.
   Seamless: fields wander round a circle once or a whole number of times a loop, held steps are whole numbers a loop,
   and shards that fly outwards repeat after as many cells as they travel. */
const WRECK_LIB = `
float wn(vec2 p, float s){ return vnoise3(vec3(p, s*7.31 + .5)); }
float wf(vec2 p, float s){ return wn(p, s)*.55 + wn(p*2.03 + 5.2, s + 1.)*.29 + wn(p*4.1 + 1.7, s + 2.)*.16; }
vec3 stopCol(float i){ return pal((i + .02)/float(uNStops) + uPhase*uPalCycles); }                         // a flat palette colour by number
// the loop's clock, held still between steps when there are any
float heldT(float steps, float cycles){ float n = floor(steps + .5); return TAU*floor(cycles + .5)*(n > .5 ? floor(uPhase*n)/n : uPhase); }
`;
SCENES.gridWreck = {
  name:'Grid wreck', kind:'2d', bg:true,
  params:[
    ['slabs','Slabs',1,6,1,4,I], ['cover','Cover',0,1,.01,.5], ['scale','Slab scale',.3,4,.01,1.1], ['rake','Rake angle',-1.571,1.571,.01,.6], ['stretch','Stretch along the rake',1,8,.05,2.6],
    ['tear','Torn edges',0,1,.01,.5], ['shift','Slipped slices',0,1,.01,.35], ['slices','Slices across',2,60,1,16,I], ['chips','Loose chips',0,1,.01,.5], ['chipSize','Chip size',.2,2,.01,.7],
    ['grid','Grid lines across',4,80,1,26,I], ['gridW','Grid line width',.02,.5,.005,.09], ['gridAngle','Grid angle',-1.571,1.571,.01,.22], ['gridTilt','Grid tilts away',0,1,.01,.35], ['gridBend','Grid bends with the paint',0,1,.01,.4], ['gridOn','Grid shows through slabs',0,1,.01,.6], ['dots','Halftone dots',0,1,.01,.3],
    ['streak','Dragged streaks',0,1,.01,.35], ['relief','Thick paint',0,1,.01,.4], ['rimW','Coloured rims',0,1,.01,.4], ['fringe','Colour fringe',0,1,.01,.25],
    ['steps','Held steps / loop (0: smooth)',0,96,1,48,I], ['roam','Wander',0,1,.01,.35], ['roamCycles','Wander cycles / loop',1,6,1,1,I], ['flood','Flood of one colour',0,1,.01,0], ['floods','Floods / loop',1,8,1,1,I],
    ['colours','Colour order',0,40,1,0,I],
  ],
  groups:{slabs:'Layout', cover:'Layout', rake:'Layout', grid:'Details', gridW:'Details', gridAngle:'Details', gridTilt:'Details', gridBend:'Details', gridOn:'Details', dots:'Details', steps:'Animation', roam:'Animation', roamCycles:'Animation', flood:'Animation', floods:'Animation',
    streak:'Colour & shading', relief:'Colour & shading', rimW:'Colour & shading', fringe:'Colour & shading', colours:'Colour & shading'},
  glsl: WRECK_LIB + `
float gT, gPx, gFl;
// slide thin slices along the rake, then stretch: the space the slabs are cut in
vec2 wreck(vec2 p, float k){
  vec2 q = rot(u_rake + .25*sin(k*2.4))*p;
  float y = q.y*u_slices*.5 + 1.6*wn(q*1.3, k + 9.), id = floor(y), on = step(.45, hash12(vec2(id, k*3.1)));
  q.x += u_shift*on*(hash12(vec2(id*1.7, k + 4.)) - .5)*.9;
  q.x /= u_stretch;
  return q*u_scale*1.7;
}
float slab(vec2 p, float k){
  vec2 q = wreck(p, k) + k*vec2(3.7, 1.9) + u_roam*.9*vec2(cos(gT + k*1.9), sin(gT + k*1.9));
  float h = wf(q, k);
  float r = abs(wn(q*vec2(9., 26.), k + 20.) - .5)*2.;                                                      // ragged along the pull
  h += u_tear*((wn(q*7., k + 30.) - .5)*.16 + (r - .5)*.09);
  return h - (.72 - .36*u_cover + .02*k);
}
vec3 gridAt(vec2 p, vec3 ground, vec3 line, float bend, float mult, inout float ink){
  vec2 g = rot(u_gridAngle)*p; float z = 1. + u_gridTilt*.55*(g.y + .15*sin(g.x*1.3)); g = g/max(z, .25) + bend;
  float n = u_grid*.5*mult; vec2 c = g*n, f = abs(fract(c) - .5), aa = vec2(gPx*n/max(z, .25)*1.1);
  vec2 l = 1. - smoothstep(u_gridW*.5 - aa, u_gridW*.5 + aa, .5 - f);
  float w = max(l.x, l.y)*smoothstep(.75, .25, aa.x);
  float r = length(fract(c + .5) - .5), dt = (1. - smoothstep(.13 - aa.x, .13 + aa.x, r))*step(.5, wn(p*1.4, 77.))*u_dots*(1. - l.x)*(1. - l.y);
  ink = max(w, dt);
  return mix(ground, line, ink);
}
vec3 wreckage(vec2 p, vec2 s01){
  float N = float(uNStops), o = floor(u_colours + .5), ink;
  vec2 bend = (vec2(wn(p*1.6 + .4*vec2(cos(gT), sin(gT)), 50.), wn(p*1.6 + 9., 51.)) - .5)*u_gridBend*.8;
  vec3 col = background(s01);
  float up = dot(col, vec3(.333)) > .5 ? 0. : 1.;
  vec3 lineC = mix(stopCol(o + 1.), stopCol(o + 3.), smoothstep(-1., 1., p.x + p.y*.5));
  col = gridAt(p, col, lineC, bend.x, 1., ink);
  if(uTransp > .5) col = background(s01)*(1. - ink) + lineC*ink;
  int n = int(u_slabs + .5);
  for(int i = 0; i < 6; i++){
    if(i >= n) break;
    float k = float(i), h = slab(p, k), aa = .012 + gPx*2.;
    float m = smoothstep(0., aa, h);
    if(m > .001){
      vec2 q = rot(u_rake + .25*sin(k*2.4))*p; vec3 c = stopCol(o + k);
      float st = wn(vec2(q.x*2.2, q.y*70.), k + 60.), st2 = wn(vec2(q.x*.8, q.y*19.), k + 61.);
      c = mix(c, stopCol(o + k + 1.), u_streak*smoothstep(.5, .72, st2)*(.5 + .5*st));
      float e = .012, hx, hy;
      for(int j = LOOP0; j < 2; j++){ float s = slab(p + (j == 0 ? vec2(e, 0.) : vec2(0., e)), k) - h; if(j == 0) hx = s; else hy = s; }
      vec3 nn = normalize(vec3(-hx, -hy, e*2.2)); float lit = dot(nn, normalize(vec3(-.5, .7, .6)));
      c *= mix(1., .62 + .62*lit + .12*(st - .5), u_relief); c += u_relief*.35*pow(clamp(lit, 0., 1.), 14.);
      if(hash11(k*5.3 + o) < u_gridOn){ float k2; c = gridAt(p, c, mix(c, stopCol(o + k + 3.), .75), bend.y, mod(k, 2.) < .5 ? 1. : 2., k2); }
      c = mix(c, stopCol(o + k + 2.), u_rimW*smoothstep(.055, .02, h)*step(.4, wn(p*3., k + 70.)));          // a rim of another colour, here and there
      col = mix(col, c, m);
    }
  }
  // chips: crumbs of the brighter colours, thickest along the slabs' edges
  if(u_chips > 0.){
    vec2 q = rot(u_rake)*p; q.x /= mix(1., 2.2, step(.5, wn(p*2., 80.)));
    float f = 15./u_chipSize, h = wf(q*f + 2.*vec2(cos(gT), sin(gT))*u_roam, 81.), near = smoothstep(.13, .0, abs(slab(p, 1.) + .02)) + .6*smoothstep(.55, .75, wn(p*2.3, 82.));
    float m = smoothstep(0., .03 + gPx*f*.5, h - (.74 - .3*u_chips*near));
    float ci = floor(wn(q*f*.35, 83.)*3.99); vec3 c = stopCol(o + 2. + ci);
    c = mix(c, stopCol(o + ci), smoothstep(.05, .0, h - (.74 - .3*u_chips*near))*.8);
    col = mix(col, c, m*step(.01, near));
  }
  if(gFl > .001){                                                                                          // one flat colour pours over everything but the chips' islands
    float h = wf(p*1.3 + 4., 90.) + .12*wn(p*9., 91.) - 1.15 + 1.35*gFl; col = mix(col, stopCol(o + 4.), smoothstep(0., .01 + gPx*3., h));
  }
  return col;
}
vec3 image(vec2 p){
  gT = heldT(u_steps, u_roamCycles); gPx = 2./uRes.y/uZoom;
  float f = fract(uPhase*floor(u_floods + .5)); float n = floor(u_steps + .5); if(n > .5) f = floor(f*n)/n;
  gFl = u_flood*smoothstep(.0, .3, f)*smoothstep(.75, .45, f);
  vec2 s = (p*uZoom*vec2(uRes.y/uRes.x, 1.))*.5 + .5;
  // the fringe: each colour channel from its own copy, a little along the rake
  vec2 d = vec2(cos(u_rake), -sin(u_rake))*u_fringe*.012; vec3 col = vec3(0.);
  for(int i = LOOP0; i < 3; i++){
    bool flat1 = u_fringe < .01; vec3 c = wreckage(flat1 ? p : p + d*float(1 - i), s);
    if(flat1) return c;
    col += c*(i == 0 ? vec3(1., 0., 0.) : i == 1 ? vec3(0., 1., 0.) : vec3(0., 0., 1.));
  }
  return col;
}`
};
SCENES.splinters = {
  name:'Splinters', kind:'2d', bg:true,
  params:[
    ['mode','Shards: burst · raked · whirl',0,2,1,0,I], ['count','Shards round or across',6,90,1,34,I], ['layers','Layers',1,6,1,5,I], ['fill','How full',0,1,.01,.85],
    ['length','Length',.3,4,.01,1.5], ['width','Width',.2,2,.01,1], ['jag','Jagged',0,1,.01,.6], ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0], ['core','Open centre',0,1,.01,0], ['angle','Angle',-3.142,3.142,.01,.7],
    ['crop','Jump between shards',0,2,.01,.8], ['sheet','Marbling scale',.3,5,.01,1.4], ['swirl','Marbling swirl',0,2,.01,.9], ['bands','Bands in the marbling',0,20,.1,5], ['span','Colour span',.1,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0],
    ['drag','Picture dragged along each shard',0,1,.01,.75], ['facet','Two faces a shard',0,1,.01,.7], ['bevel','Bright edges',0,1,.01,.6], ['gloss','Gloss',0,1.5,.01,.6], ['fringe','Colour fringe',0,1,.01,.45], ['mesh','Fine mesh on some',0,1,.01,.3], ['depth','Dark between',0,1,.01,.55],
    ['block','Held to a square',0,1,1,0,B], ['blockSize','Square size',.3,1.4,.01,.68], ['ragged','Shards past its edge',0,1,.01,.4],
    ['fly','Flying outwards (cells / loop)',0,12,1,4,I], ['spin','Turns / loop',-2,2,1,0,I], ['flow','Marbling drift',0,1,.01,.35], ['flowCycles','Drift cycles / loop',1,6,1,1,I], ['kick','Kick outwards',0,1,.01,0], ['beats','Kicks / loop',1,16,1,4,I],
  ],
  groups:{mode:'Layout', count:'Layout', layers:'Layout', fill:'Layout', cx:'Layout', cy:'Layout', core:'Layout', angle:'Layout', block:'Layout', blockSize:'Layout', ragged:'Layout', crop:'Paint', sheet:'Paint', swirl:'Paint', bands:'Paint', span:'Paint', offset:'Paint',
    fly:'Animation', spin:'Animation', flow:'Animation', flowCycles:'Animation', kick:'Beat', beats:'Beat', bevel:'Colour & shading', drag:'Paint', facet:'Colour & shading', gloss:'Colour & shading', fringe:'Colour & shading', mesh:'Details', depth:'Colour & shading'},
  glsl: WRECK_LIB + `
float gPx;
// the sheet every shard is cut from
float sheet(vec2 p){
  vec2 o = u_flow*.8*vec2(cos(T*floor(u_flowCycles + .5)), sin(T*floor(u_flowCycles + .5))), q = p*u_sheet;
  vec2 w = vec2(wf(q + o, 1.), wf(q + 7.7 - o, 2.)) - .5; q += w*u_swirl*3.;
  return wf(q*.8 + 3., 3.) + .12*sin((q.x*.6 + q.y)*u_bands + w.x*9.);
}
struct Shard { float d; vec2 l; vec2 c; float id; float lay; vec2 ax; };
vec3 shade(Shard s, vec2 p){
  vec2 h = vec2(hash11(s.id + 2.3), hash11(s.id + 8.1)) - .5; float side = s.l.x > .25*h.x ? 1. : -1.;       // a ridge runs down each shard, so it has two faces
  vec2 e0 = p - s.c, n = vec2(-s.ax.y, s.ax.x); float al = dot(e0, s.ax), ac = dot(e0, n);
  float still = mix(1., .16 + .5*hash11(s.id + 5.), u_drag);                                               // the picture dragged out along the shard
  vec2 q = s.ax*al*still + n*ac*mix(1., 1.5, u_drag); q = rot((h.x*1.7 + s.lay*.4 + side*.35)*u_crop)*q;
  vec2 c = q + s.c*.6 + h*u_crop*3. + side*u_facet*vec2(.21, -.13);
  float v = sheet(c), f = u_fringe*.05;
  vec3 k = vec3(v - f*(1. + h.x), v, v + f*(1. - h.x))*u_span*1.5 + u_offset + h.y*.45*u_crop, col = vec3(pal(k.r).r, pal(k.g).g, pal(k.b).b);
  float lit = dot(normalize(n*side*.8 + s.ax*(h.y*1.4)), normalize(vec2(-.5, .85)));                        // which way this face leans to the light
  col *= mix(1., .5 + .62*lit + .25*h.x + .12, u_facet); col += u_gloss*(.2*pow(clamp(lit, 0., 1.), 7.) + .35*pow(clamp(.5 + 6.*(sheet(c + .012) - v), 0., 1.), 8.));
  float ed = abs(s.l.x); col += u_bevel*.55*smoothstep(1. - .16, 1., ed)*step(ed, 1.)*max(lit + .15, 0.) + u_bevel*.3*smoothstep(.07, .0, abs(s.l.x - .25*h.x))*smoothstep(1., .5, abs(s.l.y));
  if(hash11(s.id + 11.) < u_mesh){ vec2 g = abs(fract(rot(h.x*1.7)*p*34.) - .5); float a = gPx*34.; col = mix(col, pal(u_offset + .5 + h.x), .6*(1. - smoothstep(.07 - a, .07 + a, .5 - max(g.x, g.y)))); }
  float dp = (s.lay + 1.)/floor(u_layers + .5); col = max(col, 0.); col /= 1. + max(0., max(col.r, max(col.g, col.b)) - .85)*.7; return col*mix(1., .18 + .82*dp, u_depth);
}
vec3 image(vec2 uv){
  gPx = 2./uRes.y/uZoom; vec2 p = uv - vec2(u_cx, u_cy);
  vec3 ground = background((uv*uZoom*vec2(uRes.y/uRes.x, 1.))*.5 + .5);
  float f = fract(uPhase*floor(u_beats + .5)), kick = u_kick*exp(-f*5.)*smoothstep(0., .05, f);
  p = rot(T*floor(u_spin + .5))*p*(1. - .18*kick);
  int mode = int(u_mode + .5), L = int(u_layers + .5); float N = floor(u_count + .5), K = floor(u_fly + .5);
  Shard a, b; a.d = b.d = 1e3; a.id = b.id = 0.; a.l = b.l = a.c = b.c = a.ax = b.ax = vec2(0.); a.lay = b.lay = 0.;
  for(int i = L - 1; i >= 0; i--){                                                                         // nearest layer first
    float li = float(i), n = max(4., floor(N*mix(1.35, .6, li/6.))), len = u_length*(.8 + .35*li), kv = (mode == 1 ? 1.3 : 1.7)/len;
    float r = length(p); vec2 q, dir; float u, v, jac;
    if(mode == 1){ q = rot(u_angle + .22*(hash11(li*3.1) - .5))*p; u = q.y*n*.32; v = q.x*kv; }
    else { float an = atan(p.y, p.x) + u_angle + (mode == 2 ? .75*log(r + .04) : 0.); u = an/TAU*n; v = log(r + .03)*kv; }
    u += hash11(li*7.7)*(mode == 1 ? 1. : 0.); v += li*.37 - uPhase*K - kick*.5;
    vec2 ci = floor(vec2(u, v));
    for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec2 c = ci + vec2(x, y); float vid = K > .5 ? mod(c.y, K) : c.y, uid = mode == 1 ? c.x : mod(c.x, n);
      float id = hash12(vec2(uid*1.31 + li*17.3, vid*2.17 + li*5.9))*913.;
      if(hash11(id + 1.) > (i == 0 ? u_fill*1.4 : u_fill)) continue;
      vec2 j = vec2(hash11(id + 2.), hash11(id + 3.)) - .5, l = vec2(u, v) - c - .5 - j*vec2(.7, .5);
      l.y /= i == 0 ? 1. : .35 + .6*hash11(id + 4.)*hash11(id + 14.) + .1; float side = l.x > 0. ? 1. : -1.;
      l.x += l.y*(.25 + u_jag*1.3)*(hash11(id + 6.) - .5);
      float pk = -.75 + .9*hash11(id + 12.), tp = l.y < pk ? (l.y + 1.)/(pk + 1.) : (1. - l.y)/(1. - pk);     // a splinter: widest somewhere along it, a point at each end
      float w = i == 0 ? 1.3 : u_width*(.35 + .75*hash11(id + 7.))*mix(sqrt(max(tp, 0.)), tp, .4 + .6*u_jag)*(1. + .55*side*(hash11(id + 15.) - .5)*2.);   // the furthest layer is packed solid
      if(i > 0) w *= 1. + u_jag*.5*(abs(fract(l.y*2.3 + hash11(id + 9. + side)) - .5)*2. - .5);
      float d = max(abs(l.x)/max(w, .01) - 1., abs(l.y + .1*side*u_jag) - 1.);
      if(d < 0.){
        if(d < 0. && a.d > 1e2 || (a.lay == li && id > a.id && a.d < 1e2)){ if(a.d < 1e2) b = a;
          a.d = d*w*(mode == 1 ? 1./(n*.32) : max(r, .05)*TAU/n); a.id = id; a.lay = li; a.l = vec2(l.x/max(w, .01), l.y);
          float cv = c.y + .5 + j.y - li*.37 + uPhase*K + kick*.5, cu = c.x + .5 + j.x - hash11(li*7.7)*(mode == 1 ? 1. : 0.);
          if(mode == 1){ a.c = vec2(cv/kv, cu/(n*.32)); a.c = a.c*rot(u_angle + .22*(hash11(li*3.1) - .5)); a.ax = normalize(vec2(1., 0.)*rot(u_angle)); }
          else { float cr = exp(cv/kv) - .03, an = cu/n*TAU - u_angle - (mode == 2 ? .75*log(cr + .04) : 0.); a.ax = vec2(cos(an), sin(an)); a.c = cr*a.ax; }
        }
      }
    }
    if(a.d < 1e2) break;
  }
  vec3 col = ground; float hit = a.d < 1e2 ? 1. : 0.;
  if(mode != 1 && length(p) < u_core*.8*(1. + .3*kick)) hit = 0.;
  if(u_block > .5){                                                                                        // a square picture, with some shards let past its edge
    float bd = max(abs(p.x), abs(p.y)) - u_blockSize, cd = max(abs(a.c.x), abs(a.c.y)) - u_blockSize; bool past = hash11(a.id + 21.) < u_ragged && cd < -.03 && bd < .22 + .3*u_length*hash11(a.id + 22.);
    if(bd > 0. && !past) hit = 0.;
  }
  if(hit > .5){ col = shade(a, p); col *= mix(1., smoothstep(0., -.004 - gPx*1.5, a.d)*.6 + .4, .8); }
  return col;
}`
};
SCENES.taffy = {
  name:'Taffy pull', kind:'2d', bg:true,
  params:[
    ['pulls','Pulls',0,12,1,7,I], ['reach','How far',0,2.4,.01,1.2], ['finger','Finger size',.05,.5,.005,.13], ['curl','Curl of each pull',-3,3,.01,.7], ['zig','Sharp turns',0,1,.01,.6], ['vary','Uneven pulls',0,1,.01,.6], ['seed','Pull number',0,99,1,4,I],
    ['size','Picture size',.1,1,.005,.42], ['round','Rounded corners',0,1,.01,.15], ['tilt','Picture angle',-3.142,3.142,.01,0], ['x','Position X',-1,1,.005,0], ['y','Position Y',-1,1,.005,0],
    ['fill','Picture: marbled · stripes · tiles · burst',0,3,1,0,I], ['detail','Picture scale',.3,5,.01,1.4], ['bands','Colour bands',0,24,.1,7], ['span','Colour span',.1,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['hard','Flat colours',0,1,.01,.35],
    ['outline','Nested outlines',0,8,1,3,I], ['outGap','Outline spacing',.004,.06,.001,.018], ['outPos','Outline colour (palette pos)',0,1,.005,.85],
    ['echoes','Echoes',1,9,1,1,I], ['echoX','Echo step X',-.3,.3,.005,.05], ['echoY','Echo step Y',-.3,.3,.005,-.06], ['echoSize','Echo grows',-.2,.2,.005,.03], ['echoTurn','Echo turns',-.5,.5,.005,.04],
    ['gloss','Wet sheen',0,1.5,.01,.6], ['fringe','Colour fringe',0,1,.01,.3], ['keep','Unpulled square on top',0,1,.01,0],
    ['breathe','Pull in and out',0,1,.01,.6], ['breatheCycles','Pulls / loop',1,8,1,1,I], ['wander','Fingers wander',0,1,.01,.35], ['wanderCycles','Wander cycles / loop',1,6,1,1,I], ['flow','Picture slides through',-6,6,1,1,I], ['snap','Snap back on the beat',0,1,.01,0], ['beats','Snaps / loop',1,16,1,4,I],
  ],
  groups:{pulls:'Shape', reach:'Shape', finger:'Shape', curl:'Shape', zig:'Shape', vary:'Shape', seed:'Shape', size:'Layout', round:'Layout', tilt:'Layout', x:'Layout', y:'Layout', fill:'Paint', detail:'Paint', bands:'Paint', span:'Paint', offset:'Paint', hard:'Paint', outline:'Details', outGap:'Details', outPos:'Details',
    echoes:'Details', echoX:'Details', echoY:'Details', echoSize:'Details', echoTurn:'Details', keep:'Details', gloss:'Colour & shading', fringe:'Colour & shading', breathe:'Animation', breatheCycles:'Animation', wander:'Animation', wanderCycles:'Animation', flow:'Animation', snap:'Beat', beats:'Beat'},
  glsl: WRECK_LIB + `
float gPx, gAmt;
/* a smear tool, run backwards. Each pull is a dozen dabs along a path that curls and doubles back; a dab moves what is under the finger one step on.
   Undoing the dabs, last first, finds which bit of the picture has ended up here. A step is kept shorter than the finger, so it never folds. */
vec2 unpull(vec2 p){
  int n = int(u_pulls + .5); float sd = floor(u_seed + .5)*3.7;
  for(int k = 11; k >= 0; k--){
    if(k >= n) continue;
    float fk = float(k), a = TAU*(fk + .75*(hash11(sd + fk) - .5))/max(float(n), 1.) + u_wander*.55*sin(T*floor(u_wanderCycles + .5) + fk*2.1);
    float r = u_finger*mix(1., .55 + .9*hash11(sd + fk + 20.), u_vary), len = u_reach*mix(1., .3 + 1.25*hash11(sd + fk + 40.), u_vary);
    len *= mix(1., .5 - .5*cos(T*floor(u_breatheCycles + .5) + (hash11(sd + fk + 60.) - .5)*2.6), u_breathe)*gAmt;
    float s = min(len/14., r*.9), sg = hash11(sd + fk + 80.) > .5 ? 1. : -1., bend = u_curl*sg/14., zg = u_zig*sg*2.1; int t1 = 4 + int(3.9*hash11(sd + fk + 90.)), t2 = t1 + 4;
    vec2 c = u_size*mix(.55, 1.1*hash11(sd + fk + 30.) - .1, u_vary)*vec2(cos(a), sin(a)), path[15]; float h = a - bend*3. - zg*.3 + u_vary*1.6*(hash11(sd + fk + 50.) - .5);
    for(int j = 0; j < 15; j++){ path[j] = c; c += s*vec2(cos(h), sin(h)); h += bend + (j == t1 ? zg : j == t2 ? -zg*.9 : 0.); }
    for(int j = 13; j >= 0; j--){ vec2 d = path[j + 1] - path[j], e = p - path[j + 1]; float rr = r*(1. - .03*float(j)); p -= d*exp(-dot(e, e)/(rr*rr)); }
  }
  return p;
}
float inPicture(vec2 q){ q = rot(u_tilt)*q; float r = u_round*u_size; vec2 e = abs(q) - u_size + r; return length(max(e, 0.)) + min(max(e.x, e.y), 0.) - r; }
float field(vec2 q, float k){
  q = rot(u_tilt)*q*u_detail + k*.13; int m = int(u_fill + .5);
  if(m == 1) return (q.x*.9 + .35*q.y)*.5*max(u_bands, .5)*.3 + .06*wf(q*3., 5.);
  if(m == 2){ vec2 c = floor(q*3.2); return hash12(c + 3.) + .5*(fract(q.x*3.2) - .5)*step(.5, hash12(c + 9.)); }
  if(m == 3) return .16*log(length(q) + .05)*u_bands*.4 + .22*sin(atan(q.y, q.x)*7. + 5.*length(q));
  vec2 w = vec2(wf(q*1.6, 1.), wf(q*1.6 + 5., 2.)) - .5; q += w*2.4; return (wf(q*1.3, 3.) - .5)*1.9 + .1*sin((q.x + q.y*.6)*u_bands);
}
vec3 paintAt(float v){
  float x = v*u_span*1.6 + u_offset + uPhase*floor(u_flow + .5), n = float(uNStops);
  float fl = (floor(x*n) + .5)/n, w = fract(x*n), aa = clamp(fwidth(v)*u_span*1.6*n, .001, .5);
  vec3 hardC = mix(pal(fl), pal(fl + 1./n), smoothstep(1. - aa, 1., w));
  return mix(pal(x), hardC, u_hard);
}
vec4 taffy(vec2 p, float k){
  vec2 q = unpull(p); float d = inPicture(q), v = field(q, k), aa = max(fwidth(d), gPx*.5);
  float in1 = 1. - smoothstep(-aa, aa, d);
  if(in1 <= 0.) return vec4(0.);
  float f = u_fringe*.03; vec3 col = vec3(paintAt(v - f).r, paintAt(v).g, paintAt(v + f).b);
  int no = int(u_outline + .5);
  if(no > 0){ float x = -d/u_outGap, b = floor(x); if(b < float(no)*2. - 1.) col = mix(col, mod(b, 2.) < .5 ? pal(u_outPos) : pal(u_outPos + .5), .92); }
  vec2 st = vec2(dFdx(v), dFdy(v)); float sh = .5 + .5*dot(st/(length(st) + gPx*1.5), vec2(-.6, .8));
  col *= mix(1., .7 + .5*sh, min(u_gloss, 1.)); col += u_gloss*.55*pow(sh, 12.)*smoothstep(0., .03, -d);
  return vec4(clamp(col, 0., 1.), in1);
}
vec3 image(vec2 uv){
  gPx = 2./uRes.y/uZoom; vec4 col = vec4(background((uv*uZoom*vec2(uRes.y/uRes.x, 1.))*.5 + .5), 1.); vec2 p = uv - vec2(u_x, u_y);
  float f = fract(uPhase*floor(u_beats + .5)); gAmt = 1. - u_snap*exp(-f*5.)*cos(f*17.)*smoothstep(1., .8, f)*smoothstep(0., .03, f);
  int n = int(u_echoes + .5);
  for(int i = 8; i >= 0; i--){                                                                             // the last echo lies at the bottom
    if(i >= n) continue;
    float k = float(i); vec2 e = rot(k*u_echoTurn)*(p - k*vec2(u_echoX, u_echoY))/(1. + k*u_echoSize);
    vec4 c = taffy(e, k); c.rgb *= 1. - .07*k; col = bgOver(col, c.rgb, c.a);
  }
  if(u_keep > .01){ float d = inPicture(p); float v = field(p, 0.); col = bgOver(col, paintAt(v), u_keep*(1. - smoothstep(-gPx, gPx, d))); }
  return bgDone(col);
}`
};
