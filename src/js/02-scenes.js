/* ============================================================================
   Scenes: geometry + their own parameters (each param becomes uniform u_<id>)
   ========================================================================== */
const B = 'bool', I = 'int', BUILT = 'built';   // built: the page works something out from it once, so nothing moves it during a loop
const SCENES = {
flower: {
  name:'Flower', kind:'3d', steps:150, step:.8,
  cam:{dist:4.6, fov:2.2, target:[0,.15,0]},
  params:[
    ['petals','Petals',6,40,1,13,I], ['hole','Ring radius',.04,.7,.005,.24], ['petalLen','Petal length',.08,1.3,.005,.5],
    ['petalWid','Petal width',.03,.5,.005,.21], ['petalThk','Petal thickness',.02,.4,.005,.16], ['cup','Cup (petal lift)',-1,1.4,.01,.3],
    ['inner','Inner ring',0,1,1,0,B], ['innerScale','Inner length',.25,1,.01,.6], ['sepals','Spiky sepals',0,1,1,0,B],
    ['center','Centre dome',0,1.5,.01,.7], ['headY','Head height',-.6,1.6,.01,.85], ['headTilt','Head tilt to camera',-1.6,1.6,.01,.55],
    ['lockHead','Keep head centred',0,1,.01,.7], ['nod','Nod amount',0,.9,.01,.2], ['nodCycles','Nod cycles / loop',0,8,1,1,I], ['spinCycles','Spin cycles / loop',-6,6,1,0,I],
    ['stemWave','Stem curve',0,.7,.005,.22], ['stemFreq','Stem frequency',.2,4,.01,1.3], ['swayCycles','Sway cycles / loop',0,6,1,1,I],
    ['stemThk','Stem thickness',.015,.16,.001,.065], ['stemBand','Stem colour bands',0,4,.01,.8],
    ['thorns','Thorns',0,1,1,0,B], ['thornLen','Thorn length',.04,.4,.005,.16], ['thornSp','Thorn spacing',.12,.9,.005,.38],
  ],
  glsl: HEAD_LIB + `
float rawX(float y){ return u_stemWave*sin(y*u_stemFreq + T*u_swayCycles + .7)*smoothstep(-2.8,.9,y); }
float stemX(float y){ return rawX(y) - u_lockHead*rawX(u_headY); }
vec3 map(vec3 p){
  float hy = u_headY;
  float hx = stemX(hy);
  float dx = (stemX(hy+.01)-stemX(hy-.01))/.02;
  vec3 q = p - vec3(hx, hy, 0.);
  q.xy = rot(-atan(dx))*q.xy;
  q.yz = rot(u_headTilt + u_nod*sin(T*u_nodCycles))*q.yz;
  q.xz = rot(T*u_spinCycles)*q.xz;
  vec3 res = flowerHead(q - vec3(0.,.02,0.), u_petals, u_hole, u_petalLen, u_petalWid, u_petalThk, u_cup,
                        u_inner, u_innerScale, u_sepals, u_center);
  // stem: tube around x = stemX(y)
  float sx = stemX(p.y);
  float sl = (stemX(p.y+.01)-stemX(p.y-.01))/.02;
  float ds = length(vec2((p.x-sx)/sqrt(1.+sl*sl), p.z)) - u_stemThk;
  ds = max(ds, p.y - (hy - u_petalThk*1.2));
  if(u_thorns > .5){
    float id = round(p.y/u_thornSp);
    float yc = id*u_thornSp;
    if(yc < hy - .2){
      float ang = id*2.39996;
      vec3 dir = normalize(vec3(cos(ang), .5, sin(ang)));
      vec3 a = vec3(stemX(yc), yc, 0.);
      ds = smin(ds, sdTaper(p, a, a + dir*u_thornLen, u_stemThk*.9, .003), .025);
    }
  }
  if(ds < res.x) res = vec3(ds, (hy-p.y)*u_stemBand, .15);
  return res;
}`
},
stack: {
  name:'Stacked heads', kind:'3d', steps:150, step:.8,
  cam:{dist:4.6, fov:3.0, target:[0,0,0]},
  params:[
    ['heads','Heads',1,4,1,3,I], ['spacing','Spacing',.3,1.2,.005,.64], ['petals','Petals',6,30,1,12,I],
    ['hole','Ring radius',.05,.6,.005,.27], ['petalLen','Petal length',.1,.9,.005,.42], ['petalWid','Petal width',.05,.4,.005,.2],
    ['petalThk','Petal thickness',.04,.35,.005,.17], ['cup','Cup',-.8,1.2,.01,.12], ['center','Centre dome',0,1.4,.01,0],
    ['flipCycles','Flip cycles / loop',-4,4,1,1,I], ['spinCycles','Spin cycles / loop',-4,4,1,1,I],
    ['phase','Phase between heads',0,3.2,.01,1.15], ['headShift','Colour shift per head',0,1,.005,.21],
  ],
  glsl: HEAD_LIB + `
vec3 map(vec3 p){
  vec3 res = vec3(1e9,0.,0.);
  int n = int(u_heads);
  for(int i=0;i<4;i++){
    if(i>=n) break;
    float fi = float(i);
    float y = ((float(n)-1.)*.5 - fi)*u_spacing;
    vec3 q = p - vec3(0., y, 0.);
    q.yz = rot(T*u_flipCycles + fi*u_phase)*q.yz;
    q.xz = rot(T*u_spinCycles + fi*1.3)*q.xz;
    vec3 h = flowerHead(q, u_petals, u_hole, u_petalLen, u_petalWid, u_petalThk, u_cup, 0., 1., 0., u_center);
    h.z += fi*u_headShift/max(uIdMix,.001);
    if(h.x < res.x) res = h;
  }
  return res;
}`
},
shell: {
  name:'Twisted ribbon', kind:'3d', steps:200, step:.55,
  cam:{dist:5.8, fov:3.0, target:[0,0,0]},
  params:[
    ['slatMode','Separate slats',0,1,1,0,B], ['slices','Slats (slat mode)',12,140,1,64,I], ['gap','Slat gap',0,.9,.01,.35],
    ['height','Half height',.5,2.2,.01,1.5], ['width','Blade width',.2,1.4,.005,.62],
    ['depth','Blade depth',.05,.8,.005,.36], ['offset','Off-axis offset',0,.8,.005,.28], ['twist','Twist (turns)',0,4,.01,.75],
    ['taper','Taper',.1,2,.01,.7], ['spinCycles','Spin cycles / loop',-4,4,1,1,I],
    ['shellThk','Sheet thickness (0 = solid)',0,.1,.001,0], ['cut','Open the sheet',-1,1,.01,1],
    ['stripes','Stripes around',0,80,1,34,I], ['stripesY','Stripes along height',0,80,1,0,I], ['stripeShift','Colour step per stripe',0,1,.005,.14],
    ['sep','Separator strength',0,1,.01,.85], ['sepW','Separator width',0,1,.01,.42], ['sepShift','Separator colour',0,1,.005,.15],
    ['along','Colour along stripe',0,4,.01,.6],
  ],
  glsl: `
vec3 map(vec3 p){
  float H = u_height;
  float R = u_width + u_offset + .1;
  float bb = max(length(p.xz) - R, abs(p.y) - H - .05);
  if(bb > .1) return vec3(bb, 0., 0.);
  float n = u_slices, sp = 2.*H/n;
  float yc = u_slatMode > .5 ? clamp(round(p.y/sp), -floor(n*.5), floor(n*.5))*sp : p.y;
  float u = clamp((yc+H)/(2.*H), 0., 1.);
  float env = pow(max(sin(PI*u), 0.), u_taper) + .002;
  float th = u_twist*TAU*u + T*u_spinCycles;
  vec3 lp = p; lp.xz = rot(th)*lp.xz;
  lp.x -= u_offset*env;
  vec2 ab = vec2(u_width, u_depth)*env;
  float k0 = length(lp.xz/ab), k1 = length(lp.xz/(ab*ab));
  float e2 = k0*(k0-1.)/max(k1,1e-5);
  float d;
  if(u_slatMode > .5){
    float h = max(sp*(1.-u_gap)*.5, .002);
    vec2 w = vec2(e2 + h, abs(p.y - yc));
    d = length(max(w, 0.)) + min(max(w.x, w.y), 0.) - h;
    d = min(d, sp*.5);
  } else {
    d = u_shellThk > 0. ? abs(e2) - u_shellThk*env : e2;
    if(u_cut < 1.) d = max(d, (lp.z - u_cut*ab.y)*.7);
    d = max(d, abs(p.y) - H);
  }
  float around = atan(lp.z/ab.y, lp.x/ab.x)/TAU + .5;
  float s = around*u_stripes + u*u_stripesY;
  float f = fract(s);
  float aa = .06;
  gMask = u_sep*(1. - smoothstep(u_sepW - aa, u_sepW + aa, f))*step(.5, u_stripes + u_stripesY);
  gMaskShift = u_sepShift;
  return vec3(d, floor(s)*u_stripeShift/max(uCoord,.001) + u*u_along, u);
}`
},
chains: {
  name:'Chains', kind:'3d', steps:150, step:.8,
  cam:{dist:9.5, fov:4.0, target:[0,0,0]},
  params:[
    ['columns','Columns',1,6,1,3,I], ['colSpace','Column spacing',.4,1.6,.005,.78], ['linkR','Link radius',.12,.6,.005,.3],
    ['linkr','Wire radius',.03,.25,.005,.1], ['elong','Link elongation',0,.5,.005,.06], ['pitch','Link pitch',.7,1.3,.005,1],
    ['scrollCycles','Scroll cycles / loop',-6,6,1,1,I], ['altDir','Alternate direction',0,1,1,1,B],
    ['spinCycles','Spin cycles / loop',-4,4,1,1,I], ['colTwist','Twist per column',0,3.2,.01,.9],
    ['colOffset','Column offset',0,1,.01,.5], ['linkShift','Colour per link',0,1,.005,.13],
  ],
  glsl: `
vec3 map(vec3 p){
  float nc = u_columns, cs = u_colSpace;
  float ci = clamp(round(p.x/cs + (nc-1.)*.5), 0., nc-1.);
  vec3 q = p - vec3((ci - (nc-1.)*.5)*cs, 0., 0.);
  float R = u_linkR, r = u_linkr, e = u_elong;
  float pitch = max(2.*(R+e) - 2.*r, .05)*u_pitch;
  float dir = (u_altDir > .5 && mod(ci,2.) > .5) ? -1. : 1.;
  q.y += uPhase*u_scrollCycles*2.*pitch*dir + ci*u_colOffset*pitch;
  q.xz = rot(T*u_spinCycles*dir + ci*u_colTwist)*q.xz;
  float gone = uPhase*u_scrollCycles*2.*dir;   // links scrolled past so far: the colour goes by where a link is, so it closes with the loop
  float id0 = round(q.y/pitch);
  vec3 res = vec3(1e9, 0., 0.);
  for(int k=-1;k<=1;k++){
    float id = id0 + float(k);
    vec3 lp = q - vec3(0., id*pitch, 0.);
    if(mod(id,2.) > .5) lp.xz = lp.zx;
    float d2 = length(vec2(lp.x, max(abs(lp.y)-e, 0.))) - R;
    float d = length(vec2(d2, lp.z)) - r;
    if(d < res.x) res = vec3(d, (id - gone)*u_linkShift, ci*.17);
  }
  return res;
}`
},
pills: {
  name:'Tumbling capsules', kind:'3d', steps:120, step:.85,
  cam:{dist:12, fov:5.6, target:[0,0,0]},
  params:[
    ['cell','Cell size',.3,1.2,.005,.62], ['len','Capsule half-length',.04,.4,.005,.15], ['rad','Capsule radius',.04,.3,.005,.11],
    ['stagger','Row stagger',0,1,.01,.5], ['tumbleCycles','Tumble cycles / loop',0,4,1,1,I],
    ['scrollCycles','Scroll (2 rows) / loop',-4,4,1,1,I], ['along','Colour along capsule',0,2,.01,.55], ['rand','Colour per capsule',0,1,.01,.6],
  ],
  glsl: `
vec3 map(vec3 p){
  float s = u_cell;
  vec2 g = p.xy;
  g.y += uPhase*u_scrollCycles*2.*s;
  float row = round(g.y/s);
  g.x += mod(row,2.)*s*u_stagger;
  float col = round(g.x/s);
  vec2 lc = g - vec2(col,row)*s;
  vec3 lp = vec3(lc, p.z);
  // over the loop each capsule turns into the one whose place it takes at the end, so the rows can stay random
  vec3 h3 = hash33(vec3(col, row, 3.1)), g3 = hash33(vec3(col, row - 2.*floor(u_scrollCycles + .5), 3.1));
  float s1 = smoothstep(0., 1., uPhase), h = mix(h3.x, g3.x, s1);
  vec3 ax = mix(normalize(h3 - .5 + vec3(0.,0.,.001)), normalize(g3 - .5 + vec3(0.,0.,.001)), s1) + vec3(0.,0.,1e-4);
  vec2 turns = vec2(h3.x > .5 ? 1. : -1., g3.x > .5 ? 1. : -1.)*floor(1. + vec2(h3.y, g3.y)*1.99);
  lp = axisRot(ax, T*u_tumbleCycles*mix(turns.x, turns.y, s1) + h*TAU)*lp;
  lp = axisRot(vec3(1.,.3,.2), mix(h3.z, g3.z, s1)*TAU)*lp;
  float d = sdCapsuleY(lp, u_len, u_rad);
  vec2 edge = s*.5 - abs(lc);
  d = min(d, max(min(edge.x, edge.y), 0.) + .02);
  return vec3(d, lp.y/max(u_len+u_rad,.01)*u_along, h*u_rand/max(uIdMix,.001));
}`
},
hug: {
  name:'Racetrack ring', kind:'3d', steps:120, step:.8,
  cam:{dist:4.4, fov:4.0, target:[0,0,0]},
  params:[
    ['len','Straight length',0,1.2,.005,.5], ['ringR','Ring radius',.1,.8,.005,.36], ['tubeR','Tube radius',.04,.5,.005,.2],
    ['flat','Tube flattening',.3,3,.01,1], ['band','Vertical colour bands',0,3,.01,.55],
    ['wobble','Wobble',0,1,.01,.12], ['wobbleCycles','Wobble cycles / loop',0,4,1,1,I],
  ],
  glsl: `
vec3 map(vec3 p){
  p.xz = rot(sin(T*u_wobbleCycles)*u_wobble)*p.xz;
  float d2 = length(vec2(p.x, max(abs(p.y)-u_len, 0.))) - u_ringR;
  float d = length(vec2(d2, p.z*u_flat))/max(u_flat,1.) - u_tubeR;
  return vec3(d, p.y*u_band, 0.);
}`
},
disco: {
  name:'Pulsing sphere grid', kind:'3d', steps:110, step:.85,
  cam:{dist:14, fov:7.0, target:[0,0,0]},
  params:[
    ['cols','Columns',1,10,1,4,I], ['rows','Rows',1,16,1,8,I], ['cell','Cell size',.2,.9,.005,.5],
    ['size','Max size',.2,1,.005,.98], ['minR','Min size',0,1,.01,.35], ['pulseCycles','Pulse cycles / loop',0,8,1,2,I],
    ['waveY','Wave per row',0,2,.01,.55], ['waveX','Wave per column',0,2,.01,0], ['small','Interstitial spheres',0,1,1,1,B],
    ['along','Colour across sphere',0,2,.01,.5], ['rowShift','Colour per row',0,.5,.005,.08],
  ],
  glsl: `
vec3 map(vec3 p){
  float s = u_cell, nc = u_cols, nr = u_rows;
  vec2 g = p.xy + vec2(nc-1., nr-1.)*.5*s;
  vec2 id = clamp(round(g/s), vec2(0.), vec2(nc-1., nr-1.));
  vec2 lc = g - id*s;
  float ph = T*u_pulseCycles - (id.y*u_waveY + id.x*u_waveX)*PI;
  float r = s*.5*u_size*mix(u_minR, 1., .5+.5*sin(ph));
  vec3 res = vec3(length(vec3(lc, p.z)) - r, lc.y/max(r,.01)*u_along, id.y*u_rowShift/max(uIdMix,.001));
  if(u_small > .5 && nc > 1. && nr > 1.){
    vec2 id2 = clamp(floor(g/s), vec2(0.), vec2(nc-2., nr-2.));
    vec2 lc2 = g - (id2+.5)*s;
    float r2 = s*.5*u_size*.32*mix(u_minR, 1., .5+.5*sin(ph + PI));
    float d2 = length(vec3(lc2, p.z)) - r2;
    if(d2 < res.x) res = vec3(d2, lc2.y/max(r2,.01)*u_along + .5, id2.y*u_rowShift/max(uIdMix,.001));
  }
  return res;
}`
},
bubbles: {
  name:'Radial sphere disc', kind:'3d', steps:140, step:.9,
  cam:{dist:11, fov:5.4, target:[0,0,0]},
  params:[
    ['extent','Disc radius',.6,3,.01,2.1], ['cell','Cell size',.12,.6,.005,.3], ['freq','Wave frequency',.5,12,.05,3.2],
    ['waveCycles','Wave cycles / loop',-6,6,1,2,I], ['minR','Min size',0,1,.01,.08], ['maxR','Max size',.1,1.3,.01,1.08],
    ['sharp','Wave sharpness',.2,6,.05,1.4], ['depth','Depth ripple',0,1,.01,.25], ['ringBand','Colour per ring',0,2,.01,.32],
  ],
  glsl: `
vec3 map(vec3 p){
  float c = u_cell, rh = c*.8660254;
  float bound = max(length(p.xy) - u_extent - c, abs(p.z) - c*1.5);
  if(bound > c*.5) return vec3(bound, 0., 0.);
  // the colour rides outward with the wave, by the nearest whole number of palettes per loop
  float cs = uCoord*uPalScale, band = u_ringBand*3.;
  float ride = abs(cs) > 1e-3 ? uPhase*floor(u_waveCycles*band*cs + .5)/cs : 0.;
  vec3 res = vec3(1e9, 0., 0.);
  float row0 = round(p.y/rh);
  for(int j=-1;j<=1;j++){
    float row = row0 + float(j);
    float off = mod(row, 2.)*.5;
    float col0 = round(p.x/c - off);
    for(int i=-1;i<=1;i++){
      float col = col0 + float(i);
      vec2 cp = vec2((col + off)*c, row*rh);
      float cd = length(cp);
      if(cd > u_extent) continue;
      float ph = cd*u_freq - T*u_waveCycles;
      float w = pow(.5+.5*cos(ph), u_sharp);
      float r = c*.5*mix(u_minR, u_maxR, w);
      vec3 q = p - vec3(cp, sin(ph)*u_depth*c);
      float d = length(q) - r;
      if(d < res.x) res = vec3(d, cd*u_freq/TAU*band - ride, 0.);
    }
  }
  return vec3(min(res.x, max(bound, 0.) + c*.5), res.yz);
}`
},
ribbonTorus: {
  name:'Ribbon torus', kind:'3d', custom:true, steps:190, step:.7,
  cam:{dist:7.8, fov:2.6, target:[0,0,0]},
  params:[
    ['count','Ribbons around',6,90,1,36,I], ['majorR','Torus radius',.4,2,.01,1.05], ['tubeR','Tube radius',.1,1,.005,.48],
    ['layers','Layers',1,3,1,1,I], ['layerGap','Layer spacing',.03,.4,.005,.12],
    ['width','Ribbon width',.02,.4,.002,.11], ['thick','Ribbon thickness',.003,.06,.001,.012],
    ['arcMin','Shortest arc (turns)',.05,1,.01,.3], ['arcMax','Longest arc (turns)',.05,1,.01,.85],
    ['tilt','Ribbon tilt',-1.2,1.2,.01,.35], ['tiltRand','Tilt randomness',0,1,.01,.2],
    ['maxSpeed','Fastest spin (cycles / loop)',0,8,1,2,I], ['torusSpin','Torus spin cycles / loop',-4,4,1,1,I],
    ['redFrac','Accent ribbons',0,1,.01,.2], ['accentGlow','Accent glow',0,3,.01,1.2], ['glowFall','Glow tightness',4,40,.5,16],
    ['bands','Striped bands',0,1,.01,0], ['bandFreq','Bands per ribbon',1,40,.1,14], ['bandRand','Band randomness',0,1,.01,.6],
    ['bandScroll','Band scroll cycles / loop',-8,8,1,2,I],
    ['baseShift','Base colour (palette pos)',0,1,.005,0], ['accentShift','Accent colour (palette pos)',0,1,.005,.5],
    ['keyLight','Key light',0,2,.01,1.1], ['ambient','Ambient',0,.6,.005,.05], ['occlusion','Occlusion',0,1,.01,.6],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW
float gGlowD = 1e9;
float sdArcH(vec2 p, float halfA, float ra, float rb){
  vec2 sc = vec2(sin(halfA), cos(halfA)); p.x = abs(p.x);
  return ((sc.y*p.x > sc.x*p.y) ? length(p - sc*ra) : abs(length(p) - ra)) - rb;
}
bool isAccent(float hid){ return fract(hid*7.13) < u_redFrac; }
vec3 map(vec3 p){
  p.xz = rot(T*u_torusSpin)*p.xz;
  float R = u_majorR, reach = u_tubeR + u_layerGap*(u_layers-1.) + u_width + .08;
  float bound = length(vec2(length(p.xz) - R, p.y)) - reach;
  gGlowD = 1e9;
  if(bound > .15) return vec3(bound, 0., 0.);
  float N = u_count, sec = TAU/N;
  float id0 = floor(atan(p.z, p.x)/sec + .5);
  vec3 res = vec3(1e9, 0., 0.);
  for(int k=-1;k<=1;k++){
    float ang = (id0 + float(k))*sec, id = mod(id0 + float(k), N);
    vec2 cs = vec2(cos(ang), sin(ang));
    vec3 q = p - vec3(cs.x*R, 0., cs.y*R);
    float u = q.x*cs.x + q.z*cs.y;      // radial
    float w = -q.x*cs.y + q.z*cs.x;     // along the torus
    for(int L=0; L<3; L++){
      if(float(L) >= u_layers) break;
      vec3 h = hash33(vec3(id, float(L)*17.1, 3.3)), h2 = hash33(vec3(id, float(L)*17.1, 9.1));
      vec2 vw = rot(u_tilt + (h.x-.5)*2.*u_tiltRand)*vec2(q.y, w);
      float ra = u_tubeR + float(L)*u_layerGap;
      float halfA = PI*min(mix(u_arcMin, u_arcMax, h.y), .999);
      float spd = floor((h.z*2.-1.)*(u_maxSpeed + .999));
      if(spd == 0. && u_maxSpeed > 0.) spd = h.z > .5 ? 1. : -1.;
      vec2 a = rot(h2.x*TAU + T*spd)*vec2(u, vw.x);
      float d2 = sdArcH(a, halfA, ra, u_thick);
      float dw = abs(vw.y) - u_width*.5;
      float d = length(max(vec2(d2, dw), 0.)) + min(max(d2, dw), 0.);
      float hid = fract(h2.y + id*.0137 + float(L)*.31);
      if(d < res.x) res = vec3(d, atan(a.x, a.y)/(2.*halfA) + .5, hid);
      if(isAccent(hid)) gGlowD = min(gGlowD, d);
    }
  }
  return res;
}
float sceneGlowFall(){ return u_glowFall; }
vec3 sceneGlowColor(){ return pal(u_accentShift + uPhase*uPalCycles)*u_accentGlow*.9; }
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float hid = m.z;
  vec3 base = pal(u_baseShift + uPhase*uPalCycles), acc = pal(u_accentShift + uPhase*uPalCycles);
  vec3 L = normalize(vec3(.55,.8,.45));
  float dif = abs(dot(n, L));
  float fill = abs(dot(n, normalize(vec3(-.7,.15,-.5))))*.22;
  float ao = .5*clamp(map(p+n*.04).x/.04,0.,1.) + .5*clamp(map(p+n*.12).x/.12,0.,1.);
  ao = mix(1., ao, u_occlusion);
  bool accent = isAccent(hid);
  vec3 col = base*(u_ambient + u_keyLight*dif*.85 + fill)*ao + pow(clamp(dot(reflect(rd,n),L),0.,1.),30.)*.35*ao;
  if(accent) col = acc*(1.05 + .35*dif);
  if(u_bands > 0.){
    float f = floor(u_bandFreq*(1. + (fract(hid*3.71)-.5)*2.*u_bandRand)) + 1.;
    float wv = .5 + .5*sin(m.y*f*TAU + fract(hid*5.3)*TAU + T*u_bandScroll);
    float mask = smoothstep(.42, .58, wv);
    vec3 emis = accent ? acc*1.5 : base*1.3;
    col = mix(col*(1. - .92*u_bands), emis, mask*u_bands);
  }
  return col;
}`
},
petalVortex: {
  name:'Petal vortex', kind:'3d', groups:{rings:'Shape'}, custom:true, steps:190, step:.7,
  cam:{dist:.01, fov:1.3, target:[0,0,0]},
  params:[
    ['rings','Rings per loop',4,40,1,14,I], ['spacing','Ring spacing',.2,1.5,.01,.5], ['petals','Petals per ring',5,32,1,13,I],
    ['ringR','Ring radius',.4,2,.01,1.0], ['petalLen','Petal length',.1,1.4,.01,.66], ['petalWid','Petal width',.04,.5,.005,.19],
    ['petalThk','Petal thickness',.02,.3,.005,.08], ['cup','Petal lean',-1.2,1.2,.01,.3],
    ['inward','Petals point inward',0,1,1,1,B], ['alternate','Alternate with flowers',0,1,1,1,B],
    ['breathe','Breathing',0,1,.01,.3], ['breatheCycles','Breaths per loop',0,8,1,2,I], ['waves','Breath waves down the tunnel',0,6,1,2,I],
    ['maxSpin','Fastest ring spin (cycles / loop)',0,8,1,2,I], ['twist','Twist between rings',0,3.2,.01,.35], ['rollCycles','Tunnel roll cycles / loop',-4,4,1,1,I],
    ['accentFrac','Glowing rings',0,1,.01,.22], ['glow','Glow',0,3,.01,1.4], ['glowFall','Glow tightness',3,40,.5,9],
    ['fres','Facing ratio → colour',-3,3,.01,.85], ['ringColorCycles','Colour cycles down the tunnel',0,8,1,2,I],
    ['accentShift','Glow colour (palette pos)',0,1,.005,.5], ['light','Shading',0,1,.01,.3], ['rim','Rim light',0,1.5,.01,.35], ['fog','Depth fade',0,.4,.005,.07],
    ['beats','Beats per loop',0,32,1,8,I], ['pop','Petal pop on beat',0,.6,.01,.16], ['kickDecay','Beat decay',1,20,.1,6],
    ['flash','Flash wave',0,2,.01,1], ['flashSharp','Flash wave sharpness',.2,4,.01,1.1], ['waveRange','Flash wave reach',2,30,.1,13],
    ['core','End-of-tunnel light',0,2,.01,.9], ['streaks','Warp streaks',0,200,1,90,I], ['streakAmt','Streak brightness',0,2,.01,.8],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW
#define FAR 30.
#define SCENE_BG
float gGlowD = 1e9;
float gFlare = 0.;
float beatKick(){ return u_beats > 0. ? exp(-fract(uPhase*u_beats)*u_kickDecay) : 0.; }
// petal ring around the y axis; dir = -1 points petals toward the axis (an iris), +1 outward (a flower)
float petalRingD(vec3 q, float N, float R0, float L, float W, float Tk, float cup, float dir){
  float r = length(q.xz), a = atan(q.z, q.x), sec = TAU/N, id0 = floor(a/sec + .5), d = 1e9;
  for(int k=-1;k<=1;k++){
    float la = a - (id0 + float(k))*sec;
    vec3 lp = vec3(dir*(r*cos(la) - R0), q.y, r*sin(la));
    lp.xy = rot(cup)*lp.xy;
    lp.x -= L*.5;
    d = min(d, sdEllipsoid(lp, vec3(L*.5, Tk, W)));
  }
  return d;
}
vec3 map(vec3 p){
  float sp = u_spacing, M = u_rings;
  p.xy = rot(T*u_rollCycles)*p.xy;
  float z = p.z - uPhase*M*sp;          // rings travel toward the camera, M rings per loop
  float id0 = round(z/sp);
  vec3 res = vec3(1e9, 0., 0.);
  gGlowD = 1e9;
  float kick = beatKick();
  float front = -fract(uPhase*max(u_beats,1.))*u_waveRange;   // flash wave races away from the camera on every beat
  for(int k=-1;k<=1;k++){
    float id = id0 + float(k), m = mod(id, M);      // every ring attribute repeats every M rings, so the loop is seamless
    vec3 h = hash33(vec3(m, 4.1, 9.3));
    float spin = floor((h.x*2. - 1.)*(u_maxSpin + .999));
    if(spin == 0. && u_maxSpin > 0.) spin = h.x > .5 ? 1. : -1.;
    vec3 lp = vec3(p.xy, z - id*sp);
    lp.xy = rot(T*spin + m*u_twist)*lp.xy;
    float br = sin(T*u_breatheCycles - m*TAU*u_waves/M);
    float dir = u_inward > .5 ? -1. : 1.;
    if(u_alternate > .5 && mod(m, 2.) > .5) dir = -dir;
    float R0 = dir < 0. ? u_ringR : u_ringR*.42;
    float d = petalRingD(vec3(lp.x, lp.z, lp.y), u_petals, R0, u_petalLen*(1. + .12*br + u_pop*kick), u_petalWid, u_petalThk, u_cup + u_breathe*br, dir);
    float acc = step(h.y, u_accentFrac);
    float zr = id*sp + uPhase*M*sp;                                // this ring's depth
    float fl = u_beats > 0. ? u_flash*exp(-pow((zr - front)*u_flashSharp, 2.)) : 0.;
    if(d < res.x){ res = vec3(d, m, acc*10. + h.z); gFlare = fl; }
    if(acc > .5 || fl > .35) gGlowD = min(gGlowD, d + gMarchT*u_fog*.5 + (acc > .5 ? 0. : (1. - fl)*.3));
  }
  return res;
}
float sceneGlowFall(){ return u_glowFall; }
vec3 sceneGlowColor(){ return pal(u_accentShift + uPhase*uPalCycles)*u_glow*.8; }
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float fr = 1. - abs(dot(n, rd));
  bool acc = m.z >= 10.;
  float ringCol = m.y/u_rings*u_ringColorCycles;
  vec3 col = pal(fr*u_fres + ringCol + uPhase*uPalCycles);
  float dif = abs(dot(n, normalize(vec3(.4,.7,.6))));
  col *= mix(1., .45 + .7*dif, u_light);
  vec3 accC = pal(u_accentShift + ringCol + uPhase*uPalCycles);
  if(acc) col = accC*1.25 + fr*fr*.45;
  col += accC*gFlare*(.6 + fr);                 // flash wave passing through this ring
  col += pow(fr, 3.)*u_rim*pal(u_accentShift + .25 + uPhase*uPalCycles);
  return col*exp(-gMarchT*u_fog);
}
vec3 sceneBackground(vec2 uv, vec3 rd){
  vec3 col = background(gl_FragCoord.xy/uRes);
  uv = rot(-T*u_rollCycles)*uv;
  float r = length(uv), a = atan(uv.y, uv.x), kick = beatKick();
  if(u_streaks > 0.){
    float N = u_streaks, z = 1./max(r, .002), px = 2./uRes.y;
    float i0 = floor(a/TAU*N + .5);
    for(int k=-1;k<=1;k++){
      float id = mod(i0 + float(k), N);
      float ang = (id + (hash11(id*1.7) - .5)*.8)/N*TAU;
      float d = abs(mod(a - ang + PI, TAU) - PI)*r/px;
      float sd = fract(z*.35 + uPhase*u_rings*.5 + hash11(id*3.1));
      float dash = smoothstep(0., .05, sd)*smoothstep(.55, .45, sd);
      float c = exp(-d*d/1.6)*dash*(.35 + .65*hash11(id*5.3));
      col += pal(hash11(id*2.3)*.6 + r*.4 + uPhase*uPalCycles)*c*u_streakAmt*smoothstep(.05, .5, r);
    }
  }
  vec3 cc = pal(u_accentShift + uPhase*uPalCycles);
  col += cc*u_core*(1. + 2.2*kick)*(exp(-r*r*40.) + .25*exp(-r*5.));
  col += vec3(1.)*u_core*(1. + kick)*exp(-r*r*260.)*.8;
  return col;
}`
},
electricCube: {
  name:'Electric cube', kind:'3d', custom:true, steps:230, step:.6,
  cam:{dist:5.8, fov:2.4, target:[0,0,0]},
  params:[
    ['style','Style: solid · wire · cage',0,2,1,1,I], ['size','Size',.3,1.2,.01,.75], ['round','Corner rounding (solid)',0,.5,.005,.06],
    ['subdiv','Wire subdivisions',1,8,1,3,I], ['wireThk','Wire thickness',.004,.2,.001,.026],
    ['nested','Nested cubes',1,4,1,1,I], ['nestScale','Nested scale',.3,.9,.01,.58], ['nestSpin','Nested counter-spin (cycles / loop)',-4,4,1,1,I],
    ['spinX','Spin X (cycles / loop)',-4,4,1,1,I], ['spinY','Spin Y (cycles / loop)',-4,4,1,1,I],
    ['twist','Twist',-4,4,.01,.9], ['twistCycles','Twist oscillations / loop (0 = fixed)',0,8,1,1,I], ['bend','Bend',-2,2,.01,0],
    ['ripple','Ripple',0,.2,.001,0], ['rippleFreq','Ripple frequency',1,30,.1,9], ['rippleCycles','Ripple cycles / loop',-8,8,1,2,I],
    ['wobble','Noise wobble',0,.3,.001,0], ['wobbleFreq','Wobble frequency',.5,8,.05,2.2], ['sphere','Cube → sphere',0,1,.01,0],
    ['bolts','Lightning bolts',0,12,1,6,I], ['strikes','Strikes per loop',1,48,1,16,I], ['reach','Outward discharges',0,1,.01,.45],
    ['boltJag','Bolt jaggedness',0,.6,.005,.2], ['boltJagFreq','Bolt kinks',1,30,.1,9], ['boltCrawl','Bolt crawl',0,8,.05,2.5], ['boltFade','Bolt fade per strike',0,1,.01,.7],
    ['boltGlow','Bolt glow',0,3,.01,1], ['boltFall','Bolt glow tightness',5,120,.5,38],
    ['plasma','Plasma halo',0,3,.01,.6], ['plasmaFall','Halo tightness',2,60,.5,14], ['crackle','Flicker',0,1,.01,.35],
    ['veins','Surface veins (solid)',0,3,.01,1.2], ['veinScale','Vein scale',.5,8,.05,2.3], ['rimGlow','Rim glow (solid)',0,2,.01,.8],
    ['beats','Beats per loop',0,32,1,4,I], ['kickDecay','Beat decay',1,20,.1,5], ['pulse','Beat pulse',0,1.5,.01,.45],
    ['coreShift','Electric colour (palette pos)',0,1,.005,.25], ['bodyShift','Body colour (palette pos)',0,1,.005,.0], ['nestShift','Colour shift per nested cube',0,1,.005,.2],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW_CUSTOM
#define FAR 14.
vec3 gGlowSum = vec3(0.);
float gBoltD = 1e9, gSurfD = 1e9;
vec3 gLocal = vec3(0.);
float kickV(){ return u_beats > 0. ? exp(-fract(uPhase*u_beats)*u_kickDecay) : 0.; }
vec3 circleT(float r){ return vec3(cos(T), sin(T), 0.)*r; }
float strikeT(){ return fract(uPhase*u_strikes); }
float flicker(){ return 1. + u_crackle*(hash11(floor(uPhase*u_strikes*9.) + 3.) - .5)*1.6; }
// wire lattice: bars on grid lines; surface-only (style 1) or a full internal cage (style 2)
float latticeD(vec3 p, float b, float n, float e, float style){
  float s = 2.*b/n;
  vec3 l = clamp(round((p + b)/s), 0., n)*s - b;
  vec3 sg = sign(p)*b;
  vec3 lim = abs(p) - b - e;
  float d;
  if(style < 1.5){
    d =          max(min(length(vec2(p.y-l.y, p.z-sg.z)), length(vec2(p.y-sg.y, p.z-l.z))) - e, lim.x);
    d = min(d,   max(min(length(vec2(p.x-l.x, p.z-sg.z)), length(vec2(p.x-sg.x, p.z-l.z))) - e, lim.y));
    d = min(d,   max(min(length(vec2(p.x-l.x, p.y-sg.y)), length(vec2(p.x-sg.x, p.y-l.y))) - e, lim.z));
  } else {
    d =        max(length(p.yz - l.yz) - e, lim.x);
    d = min(d, max(length(p.xz - l.xz) - e, lim.y));
    d = min(d, max(length(p.xy - l.xy) - e, lim.z));
  }
  return d;
}
float boltD(vec3 p, vec3 a, vec3 b, float seed, float lt){
  vec3 ba = b - a; float L = max(length(ba), 1e-3); vec3 dir = ba/L;
  float t = clamp(dot(p - a, dir)/L, 0., 1.);
  vec3 u = normalize(cross(dir, abs(dir.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))), v = cross(dir, u);
  float tt = t*u_boltJagFreq + lt*u_boltCrawl;
  vec2 o = vec2(noise1(tt, seed) - .5 + .5*(noise1(tt*3.1, seed + 5.) - .5),
                noise1(tt, seed + 11.) - .5 + .5*(noise1(tt*3.1, seed + 17.) - .5));
  o *= u_boltJag*L*sin(PI*t)*2.;
  return length(p - (a + ba*t + u*o.x + v*o.y));
}
vec3 map(vec3 p){
  float kick = kickV();
  float size = u_size*(1. + u_pulse*.12*kick);
  vec3 q0 = p;
  q0.yz = rot(T*u_spinX)*q0.yz;
  q0.xz = rot(T*u_spinY)*q0.xz;
  vec3 res = vec3(1e9, 0., 0.);
  float b = size;
  float e = u_wireThk*(1. + u_pulse*kick);
  for(int i=0;i<4;i++){
    if(float(i) >= u_nested) break;
    float fi = float(i);
    vec3 q = q0;
    if(i > 0){
      float sgn = mod(fi, 2.) > .5 ? -1. : 1.;
      q.xz = rot(T*u_nestSpin*sgn + fi*.7)*q.xz;
      q.xy = rot(T*u_nestSpin*sgn*.5*fi + fi*.4)*q.xy;
    }
    float tw = u_twist*(u_twistCycles > 0. ? sin(T*u_twistCycles) : 1.);
    q.xz = rot(q.y*tw)*q.xz;
    q.xy = rot(q.x*u_bend)*q.xy;
    float mc = max(abs(q.x), max(abs(q.y), abs(q.z)));
    vec3 qs = mix(q, q*length(q)/max(mc, 1e-4), u_sphere);       // cube-ify space: the cube becomes a sphere, wires included
    float d = u_style < .5 ? sdBoxR(qs, vec3(b), u_round*b) : latticeD(qs, b, u_subdiv, e*(1. - .25*fi), u_style);
    if(u_ripple > 0.) d += u_ripple*sin(length(q)*u_rippleFreq - T*u_rippleCycles);
    if(u_wobble > 0.) d += u_wobble*(vnoise3(q*u_wobbleFreq + circleT(1.3)) - .5)*2.;
    d *= .75/(1. + .9*u_sphere + .5*abs(u_twist)*b + 4.*u_wobble);   // compensate for the space warps so the march never overshoots
    if(d < res.x){ res = vec3(d, fi, 0.); gLocal = qs/b; }
    b *= u_nestScale;
  }
  gSurfD = res.x;
  gBoltD = 1e9;
  if(u_bolts > 0.){
    float strike = mod(floor(uPhase*u_strikes), u_strikes), lt = strikeT();
    for(int k=0;k<12;k++){
      if(float(k) >= u_bolts) break;
      vec3 h = hash33(vec3(float(k), strike, 2.7)), h2 = hash33(vec3(float(k), strike, 8.1));
      vec3 a = (step(.5, h)*2. - 1.)*size;
      vec3 bb = (step(.5, h2)*2. - 1.)*size;
      if(fract(h.x*7.3 + h2.y) < u_reach) bb = normalize(a + (h2 - .5)*1.4)*size*(1.7 + h2.z*.9);
      if(distance(a, bb) < .01) bb = -a;
      gBoltD = min(gBoltD, boltD(q0, a, bb, float(k)*3.7 + strike*13.1, lt));
    }
  }
  return vec3(min(res.x, gBoltD + .012), res.yz);   // bolts only slow the march (for clean glow), they are never hit
}
void sceneGlowStep(float sl){
  float kick = kickV(), fl = flicker();
  vec3 ec = pal(u_coreShift + uPhase*uPalCycles);
  gGlowSum += ec*exp(-max(gSurfD, 0.)*u_plasmaFall)*u_plasma*sl*(1. + kick)*fl*.9;
  if(u_bolts > 0.){
    float be = mix(1., exp(-strikeT()*3.5), u_boltFade)*fl;
    gGlowSum += (ec*exp(-gBoltD*u_boltFall)*u_boltGlow*9. + mix(ec, vec3(1.), .7)*exp(-gBoltD*gBoltD*6000.)*45.*u_boltGlow)*sl*be;
  }
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float kick = kickV(), fl = flicker();
  vec3 ec = pal(u_coreShift + m.y*u_nestShift + uPhase*uPalCycles);
  float fr = 1. - abs(dot(n, rd));
  vec3 L = normalize(vec3(.5,.8,.6));
  float dif = clamp(dot(n, L), 0., 1.);
  vec3 col;
  if(u_style < .5){
    vec3 body = pal(u_bodyShift + m.y*u_nestShift + uPhase*uPalCycles);
    col = body*(.06 + .4*dif) + pow(clamp(dot(reflect(rd, n), L), 0., 1.), 40.)*.7;
    col += ec*pow(fr, 2.5)*u_rimGlow*fl;
    float v1 = 1. - abs(vnoise3(gLocal*u_veinScale + circleT(.8))*2. - 1.);
    float v2 = 1. - abs(vnoise3(gLocal*u_veinScale*2.3 + circleT(.5) + 9.)*2. - 1.);
    float vein = pow(v1, 14.) + .5*pow(v2, 18.);
    col += mix(ec, vec3(1.), .35)*vein*u_veins*(1. + kick)*fl;
  } else {
    float core = pow(1. - fr, 1.5);
    col = mix(ec, vec3(1.), core*.75)*(.85 + .3*dif)*(1. + .6*kick)*fl;
  }
  return col;
}`
},
gradientGlass: {
  name:'Gradient glass', kind:'2d', bg:true,
  params:[
    ['layout','Layout: columns · rings',0,1,1,0,I], ['angle','Column angle',-1.6,1.6,.01,0], ['cols','Columns across',1.5,16,.1,4.5],
    ['width','Pill width',.1,.6,.005,.3], ['slotH','Slot length',.1,2,.01,.62], ['minLen','Shortest pill',.2,2,.01,.75], ['maxLen','Longest pill',.2,2.5,.01,1.5],
    ['jitter','Position jitter',0,1,.01,.35], ['fill','Fill',.1,1,.01,.9], ['blockW','Block width (1 = full)',.1,1,.01,1], ['blockH','Block height (1 = full)',.1,1,.01,1], ['layers','Layers',1,2,1,2,I], ['inner','Rings: inner radius',0,1,.01,.12],
    ['maxSpeed','Fastest slide (cycles / loop)',0,6,1,1,I], ['wave','Wave',0,.5,.005,0], ['waveFreq','Wave frequency',.2,8,.05,2], ['waveCycles','Wave cycles / loop',-6,6,1,1,I],
    ['gradAlong','Gradient along pill',0,3,.01,.8], ['gradAcross','Gradient across pill',0,1,.01,.25], ['idShift','Colour variety',0,1,.01,.45],
    ['soft','Edge softness',0,1,.01,.12], ['blur','Inner blur',0,1,.01,.5], ['shade','Tube shading',0,1,.01,.35], ['spec','Highlight',0,1,.01,.35],
    ['rim','Glass rim',0,1.5,.01,.7], ['rimInset','Rim inset',0,.5,.005,.14], ['glass','Front layer opacity',.1,1,.01,.55],
    ['glow','Glow',0,2,.01,.9], ['glowSize','Glow size',.02,1,.005,.28], ['shadow','Shadow',0,1,.01,0], ['shadowSize','Shadow size',.01,.6,.005,.12],
  ],
  glsl: `
float aspectR(){ return uRes.x/uRes.y; }
// composite one pill (and its glow/shadow) onto col
void pillOver(inout vec4 col, float d, float along, float lat, float w, float id, float L, float fade){
  float t = clamp(along, -1., 1.)*u_gradAlong*.5 + id*u_idShift + L*.13 + uPhase*uPalCycles;
  vec3 c = mix(pal(t), pal(t + .27), smoothstep(-1., 1., lat)*u_gradAcross);
  // inner blur: blend toward the pill's average colour away from the edge
  c = mix(c, .5*(pal(t + .1) + pal(t - .1)), u_blur*.5);
  if(d > 0.){
    float halo = exp(-d/(u_glowSize*w*4.));
    col.rgb += c*halo*u_glow*.25*fade;
    col *= 1. - u_shadow*exp(-d/(u_shadowSize*w*4.))*.8*fade;
    return;
  }
  float nz = sqrt(max(1. - lat*lat, 0.));
  c *= mix(1., .55 + .6*nz, u_shade);
  c += u_spec*exp(-pow((lat + .45)/.18, 2.))*.5*smoothstep(1., .3, abs(along));
  float rim = exp(-pow((d + u_rimInset*w)/(.035*w + 1.5/uRes.y), 2.))*u_rim;
  float edge = exp(-pow(d/(.05*w + 1./uRes.y), 2.))*u_rim*.6;
  c += vec3(1.)*(rim + edge)*.6;
  float a = smoothstep(0., -max(u_soft*w, 1.5/uRes.y), d);
  float op = L > .5 ? u_glass : 1.;
  col = bgOver(col, c, a*op*fade);
}
vec3 image(vec2 uv){
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float colW = 2.*aspectR()/u_cols;
  float w = colW*u_width;
  float H = u_slotH;
  float M = 8.;                                   // slot pattern repeats every 8 slots, so sliding loops seamlessly
  for(int Li=0; Li<2; Li++){
    float L = float(Li);
    if(L >= u_layers) break;
    if(u_layout < .5){
      vec2 p = rot(u_angle)*uv;
      float c0 = round(p.x/colW - L*.5);
      for(int i=-1;i<=1;i++){
        float c = c0 + float(i);
        float hc = hash12(vec2(c, L*7.1 + 1.));
        float spd = u_maxSpeed > 0. ? (floor(hc*(u_maxSpeed + .999)) + 1.)*(hash12(vec2(c, L + 9.)) > .5 ? 1. : -1.) : 0.;
        spd = clamp(spd, -u_maxSpeed, u_maxSpeed);
        float y = p.y + uPhase*spd*M*H;
        float j0 = floor(y/H);
        for(int k=-1;k<=1;k++){
          float j = j0 + float(k), m = mod(j, M);
          vec3 h = hash33(vec3(c, m, L*3.7 + 2.));
          if(h.x > u_fill) continue;
          float len = H*mix(u_minLen, u_maxLen, h.y);
          float yc = (j + .5)*H + (h.z - .5)*H*u_jitter;
          float xc = (c + L*.5)*colW;
          float ycw = yc - uPhase*spd*M*H;                       // pill centre in screen space
          float bw = u_blockW*aspectR(), bh = u_blockH*1.05;
          if(u_blockW < .99 && abs(xc) > bw) continue;
          float fade = u_blockH < .99 ? smoothstep(bh, bh - H*.6, abs(ycw)) : 1.;
          if(fade <= 0.) continue;
          xc += u_wave*sin(yc*u_waveFreq - T*u_waveCycles + c*1.3)*colW;
          float hl = max(len*.5 - w, 0.);
          vec2 q = vec2(p.x - xc, y - yc);
          float d = length(vec2(q.x, max(abs(q.y) - hl, 0.))) - w;
          if(d > w*4.) continue;
          pillOver(col, d, q.y/(hl + w), q.x/w, w, fract(h.y*7.3 + c*.37), L, fade);
        }
      }
    } else {
      float r = length(uv), a = atan(uv.y, uv.x);
      float k0 = round((r - u_inner)/colW - L*.5);
      for(int i=-1;i<=1;i++){
        float kr = max(k0 + float(i), 0.);
        float R = u_inner + (kr + L*.5)*colW;
        if(R < w*.6) continue;
        float slots = max(3., floor(TAU*R/H));
        float hc = hash12(vec2(kr, L*5.3 + 4.));
        float spd = u_maxSpeed > 0. ? (floor(hc*(u_maxSpeed + .999)) + 1.)*(mod(kr + L, 2.) > .5 ? 1. : -1.) : 0.;
        spd = clamp(spd, -u_maxSpeed, u_maxSpeed);
        float ar = a + uPhase*spd*TAU;
        float sl = TAU/slots;
        float j0 = floor(ar/sl);
        for(int k=-1;k<=1;k++){
          float j = mod(j0 + float(k), slots);
          vec3 h = hash33(vec3(kr, j, L*3.7 + 6.));
          if(h.x > u_fill) continue;
          float half_ = min(sl*.5*mix(u_minLen, u_maxLen, h.y), PI*.98);
          float hcap = max(half_ - w/R, 0.);
          float ac = (j + .5)*sl + (h.z - .5)*sl*u_jitter;
          float da = mod(ar - ac + PI, TAU) - PI;
          float Rw = R + u_wave*sin(ac*u_waveFreq*3. - T*u_waveCycles)*colW;
          float d;
          if(abs(da) <= hcap) d = abs(r - Rw) - w;
          else { float ae = ac + sign(da)*hcap - uPhase*spd*TAU; d = length(uv - Rw*vec2(cos(ae), sin(ae))) - w; }
          if(d > w*4.) continue;
          pillOver(col, d, clamp(da/(half_ + 1e-4), -1., 1.), (r - Rw)/w, w, fract(h.y*7.3 + kr*.37), L, 1.);
        }
      }
    }
  }
  return bgDone(col);
}`
},
minimalLattice: {
  name:'Minimal lattice', kind:'3d', custom:true, steps:220, step:.65,
  cam:{dist:5.6, fov:2.4, target:[0,0,0]},
  params:[
    ['type','Surface: gyroid · P · diamond · Neovius',0,3,.01,0], ['morph','Morph range',0,3,.01,0], ['morphCycles','Morph cycles / loop',0,6,1,1,I],
    ['scale','Cell density',1.5,16,.05,5.5], ['thickness','Sheet thickness',.02,.8,.005,.2], ['iso','Level shift',-1.2,1.2,.01,0],
    ['isoWave','3D wave strength',0,1,.01,.12], ['waveFreq','Wave frequency',.5,12,.05,4], ['waveCycles','Wave cycles / loop',-6,6,1,1,I],
    ['flowCycles','Flow-through (cells / loop)',-4,4,1,1,I],
    ['shape','Bound: sphere · cube · torus',0,2,1,0,I], ['radius','Bound size',.4,1.6,.01,1.1], ['round','Cube rounding',0,.5,.005,.08], ['tube','Torus tube',.1,.9,.01,.45],
    ['slice','Slice sweep',0,1,.01,0], ['sliceCycles','Slice cycles / loop',1,6,1,1,I], ['sliceAngle','Slice angle',-1.6,1.6,.01,.6],
    ['spinX','Spin X (cycles / loop)',-4,4,1,0,I], ['spinY','Spin Y (cycles / loop)',-4,4,1,1,I],
    ['fres','Facing ratio → colour',-3,3,.01,.7], ['sideShift','Inner/outer face colour',0,1,.005,.5], ['depthColor','Colour by radius',-2,2,.01,.35],
    ['irid','Iridescence',0,1,.01,.45], ['rim','Rim light',0,1.5,.01,.35], ['accentShift','Rim colour (palette pos)',0,1,.005,.2],
    ['light','Shading',0,1,.01,.55], ['ao','Cavity shadow',0,1,.01,.7], ['fog','Depth fade',0,.5,.005,.0],
  ],
  glsl: `
#define CUSTOM_SHADE
#define FAR 10.
// four triply periodic minimal surfaces, amplitudes roughly normalised to +-1.5
float tpms(vec3 q, float type){
  vec3 s = sin(q), c = cos(q);
  float g = s.x*c.y + s.y*c.z + s.z*c.x;
  float P = (c.x + c.y + c.z)*.5;
  float D = s.x*s.y*s.z + s.x*c.y*c.z + c.x*s.y*c.z + c.x*c.y*s.z;
  float N = (3.*(c.x + c.y + c.z) + 4.*c.x*c.y*c.z)*.125;
  float t = clamp(type, 0., 3.);
  return t < 1. ? mix(g, P, t) : (t < 2. ? mix(P, D, t - 1.) : mix(D, N, t - 2.));
}
float boundD(vec3 p){
  float R = u_radius;
  if(u_shape < .5) return length(p) - R;
  if(u_shape < 1.5) return sdBoxR(p, vec3(R*.82), u_round*R);
  vec2 q = vec2(length(p.xz) - R*.8, p.y); return length(q) - R*u_tube*.8;
}
vec3 map(vec3 p){
  p.yz = rot(T*u_spinX)*p.yz;
  p.xz = rot(T*u_spinY)*p.xz;
  float b = boundD(p);
  if(b > .2) return vec3(b, 0., 1.);
  float type = u_type + u_morph*(.5 - .5*cos(T*u_morphCycles));
  vec3 q = p*u_scale + vec3(0., T*u_flowCycles, 0.);     // one full period per flow cycle, so it loops
  float wave = sin(length(p)*u_waveFreq - T*u_waveCycles);
  float f = tpms(q, type) - u_iso - u_isoWave*wave*.6;
  float th = u_thickness*(1. + u_isoWave*wave);
  float d = (abs(f) - th)/(u_scale*1.9);
  d = max(d, b);
  if(u_slice > 0.){
    vec3 n = normalize(vec3(sin(u_sliceAngle), .35, cos(u_sliceAngle)));
    float off = u_radius*(1. - 2.*u_slice*(.5 + .5*sin(T*u_sliceCycles)));
    d = max(d, dot(p, n) - off);
  }
  return vec3(d, length(p)/u_radius, f >= 0. ? 1. : -1.);
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float fr = 1. - abs(dot(n, rd));
  float k = fr*u_fres + (m.z > 0. ? 0. : u_sideShift) + m.y*u_depthColor + uPhase*uPalCycles;
  vec3 col = pal(k);
  col = mix(col, pal(k + .3 + fr*1.6), u_irid*fr);
  vec3 L = normalize(vec3(.55, .8, .45));
  float dif = clamp(dot(n, L), 0., 1.);
  float ao = .5*clamp(map(p + n*.05).x/.05, 0., 1.) + .5*clamp(map(p + n*.16).x/.16, 0., 1.);
  col *= mix(1., .35 + .8*dif, u_light);
  col *= mix(1., .25 + .75*ao, u_ao);
  col += pow(clamp(dot(reflect(rd, n), L), 0., 1.), 32.)*.45*u_light;
  col += pow(fr, 3.)*u_rim*pal(u_accentShift + uPhase*uPalCycles);
  return col*exp(-gMarchT*u_fog);
}`
},
retroGrid: {
  name:'Wire sphere & tunnel', kind:'3d', custom:true, steps:200, step:.7,
  cam:{dist:6, fov:2.4, target:[0,0,0]},
  params:[
    ['showSphere','Show sphere',0,1,1,1,B], ['sRadius','Sphere radius',.2,1.6,.01,1.05], ['lat','Latitude lines',2,40,1,13,I], ['lon','Longitude lines',2,60,1,18,I],
    ['sLineW','Sphere line width',.01,.3,.002,.07], ['warp','Line warp',0,.6,.005,.12], ['warpFreq','Warp frequency',.3,6,.05,1.6], ['bulge','Surface bulge',0,.2,.002,.035],
    ['sSpin','Sphere spin (cycles / loop)',-4,4,1,1,I], ['sTilt','Sphere tilt',-1.6,1.6,.01,.35], ['evolve','Wobble evolve',0,2,.01,.6],
    ['showTunnel','Show tunnel',0,1,1,0,B], ['axis','Tunnel axis: vertical · horizontal',0,1,1,0,I], ['waist','Tunnel waist radius',.2,2,.01,.9], ['flare','Tunnel flare (smaller = wider)',.2,3,.01,.85],
    ['halfLen','Tunnel half length',.5,5,.01,2.6], ['around','Cells around',4,80,1,32,I], ['along','Cells along',2,80,1,26,I], ['fill','Filled cells',0,1,.01,.32],
    ['flips','Cell changes per loop',1,96,1,24,I], ['scrollCycles','Scroll (full lengths / loop)',-4,4,1,0,I], ['spinCycles','Tunnel spin (turns / loop)',-4,4,1,1,I],
    ['tLineW','Tunnel wire width',.001,.05,.0005,.006], ['shellThk','Shell thickness',.002,.06,.001,.01], ['cutFront','Cut away front half',0,1,1,0,B],
    ['cellBright','Cell brightness',0,2,.01,.95], ['wireBright','Wire brightness',0,2,.01,.8],
    ['bloom','Bloom',0,3,.01,.7], ['bloomFall','Bloom tightness',2,60,.5,14], ['lineShift','Line colour (palette pos)',0,1,.005,0],
    ['bodyShift','Body colour (palette pos)',0,1,.005,.5], ['bodyBright','Body brightness',0,1,.01,.04],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW_CUSTOM
#define FAR 16.
vec3 gGlowSum = vec3(0.);
float gSphD = 1e9, gTunD = 1e9, gTLine = 1e9, gLevel = -1.;
vec3 gSphQ = vec3(0.);
int gPart = 0;
vec3 circ(float r){ return vec3(cos(T), sin(T), 0.)*r; }
float Rh(float y){ return u_waist*sqrt(1. + (y/u_flare)*(y/u_flare)); }
float tunnelD(vec3 p){
  if(u_axis > .5) p = p.yxz;
  float y = p.y, R = Rh(y);
  float dR = u_waist*u_waist*y/(u_flare*u_flare*max(R, 1e-3));
  float g = sqrt(1. + dR*dR);
  float shell = abs((length(p.xz) - R)/g) - u_shellThk;
  shell = max(shell, abs(y) - u_halfLen);
  float th = atan(p.z, p.x) + T*u_spinCycles;
  float uu = y + uPhase*u_scrollCycles*2.*u_halfLen;
  float cA = TAU/u_around, cY = 2.*u_halfLen/u_along;
  float ia = floor(th/cA), iy = floor(uu/cY);
  float fa = th/cA - ia, fy = uu/cY - iy;
  float lineD = min(min(fa, 1. - fa)*cA*R, min(fy, 1. - fy)*cY*g);
  vec2 cid = vec2(mod(ia, u_around), mod(iy, u_along));
  float k = mod(floor(uPhase*u_flips + hash12(cid + 7.)), u_flips);
  float h = hash13(vec3(cid, k + 3.));
  bool filled = h > 1. - u_fill;
  float mask = filled ? -1. : lineD - u_tLineW;
  gTLine = lineD;
  float hl = hash13(vec3(cid, k + 11.));
  gLevel = filled ? (hl < .5 ? 1. : (hl < .8 ? .55 : .25)) : -1.;
  float d = max(shell, mask);
  if(u_cutFront > .5) d = max(d, p.z);
  return d*.85;
}
float sphereD(vec3 p){
  vec3 q = p;
  q.xz = rot(T*u_sSpin)*q.xz;
  q.yz = rot(u_sTilt)*q.yz;
  gSphQ = q;
  float wob = (vnoise3(q*u_warpFreq*1.3 + circ(u_evolve)) - .5)*2.;
  return (length(q) - u_sRadius*(1. + u_bulge*wob))*.8;
}
vec3 map(vec3 p){
  float d = 1e9; gSphD = 1e9; gTunD = 1e9; gPart = 0;
  if(u_showSphere > .5){ gSphD = sphereD(p); d = gSphD; gPart = 1; }
  if(u_showTunnel > .5){
    vec3 sq = gSphQ;
    gTunD = tunnelD(p);
    if(gTunD < d){ d = gTunD; gPart = 2; }
    gSphQ = sq;
  }
  return vec3(d, 0., 0.);
}
void sceneGlowStep(float sl){
  vec3 lc = pal(u_lineShift + uPhase*uPalCycles);
  gGlowSum += lc*(exp(-max(gTunD, 0.)*u_bloomFall)*.6 + exp(-max(gSphD, 0.)*u_bloomFall)*.35)*u_bloom*sl;
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  vec3 lc = pal(u_lineShift + uPhase*uPalCycles);
  float px = gMarchT*2.2/(uRes.y*uFov);              // world size of a pixel at this depth
  if(gPart == 2){
    float line = 1. - smoothstep(u_tLineW, u_tLineW + px, gTLine);
    vec3 col = gLevel > 0. ? lc*gLevel*u_cellBright*(.75 + .25*abs(dot(n, rd))) : vec3(0.);
    return max(col, lc*line*u_wireBright);
  }
  vec3 q = gSphQ;
  float r = length(q);
  vec3 w = circ(u_evolve) + 4.;
  float lat = asin(clamp(q.y/r, -1., 1.)) + u_warp*(vnoise3(q*u_warpFreq + w) - .5)*2.;
  float lon = atan(q.z, q.x) + u_warp*(vnoise3(q*u_warpFreq - w + 9.) - .5)*2.;
  float cl = max(cos(lat), .08);
  float a1 = lat/PI*u_lat + .5, a2 = lon/TAU*u_lon;
  float e1 = .5 - abs(fract(a1) - .5), e2 = (.5 - abs(fract(a2) - .5))*cl*TAU/u_lon*u_lat/PI;   // distance to nearest line, in latitude-cell units
  float e = min(e1, e2);
  float aa = px/u_sRadius*u_lat/PI;
  float lw = u_sLineW*.5;
  float line = 1. - smoothstep(lw, lw + aa*1.5, e);
  float halo = exp(-max(e - lw, 0.)/(lw*2.5 + aa))*.35*u_bloom;
  vec3 L = normalize(vec3(.5, .8, .6));
  vec3 body = pal(u_bodyShift)*u_bodyBright*(.3 + .7*clamp(dot(n, L), 0., 1.));
  return body + lc*(line + halo*(1. - line));
}`
},
gridStack: {
  name:'Terrain stack', kind:'3d', custom:true, steps:200, step:.6,
  cam:{dist:7.5, fov:2.6, target:[0,0,0]},
  params:[
    ['planes','Planes',1,24,1,9,I], ['spacing','Plane spacing',.1,1.2,.01,.44], ['size','Plane size',.3,3,.01,1.15], ['cells','Grid cells',2,30,1,10,I],
    ['wireW','Wire width',.002,.05,.0005,.008], ['amp','Peak height',0,1.5,.01,.62], ['noiseFreq','Noise scale',.2,4,.01,1.4], ['sharp','Peak sharpness',.5,4,.05,1.6],
    ['valleys','Allow valleys',0,1,.01,.15], ['focusWidth','Displacement focus width',.1,4,.01,.6], ['focusRange','Focus sweep',0,4,.01,1.3], ['focusCycles','Focus sweeps / loop',0,6,1,1,I],
    ['evolve','Noise evolve',0,3,.01,.9], ['turn','Grid turn',-1.6,1.6,.01,.785], ['spinCycles','Stack spin (cycles / loop)',-4,4,1,0,I],
    ['glow','Bloom',0,3,.01,.8], ['glowFall','Bloom tightness',5,120,.5,40], ['lineShift','Line colour (palette pos)',0,1,.005,0], ['depthFade','Depth fade',0,.5,.005,.06],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW_CUSTOM
#define FAR 18.
vec3 gGlowSum = vec3(0.);
float gWire = 1e9;
float vtx(vec2 v, float pl){
  vec3 c = vec3(cos(T), sin(T), 0.)*u_evolve;
  float n = (vnoise3(vec3(v*u_noiseFreq*.35 + pl*7.31, pl*1.7) + c) - .5)*2.;
  float up = pow(max(n, 0.), u_sharp), dn = pow(max(-n, 0.), u_sharp)*u_valleys;
  return up - dn;
}
float planeWire(vec3 q, float pl, float amp){
  float N = u_cells, cs = 2.*u_size/N;
  vec2 g = clamp((q.xz + u_size)/cs, 0., N);
  vec2 gi = clamp(floor(g), 0., N - 1.), f = g - gi;
  vec2 rl = clamp(round(g), 0., N);
  // wire running along x at z = rl.y
  // the two wires share the nearest corner, so three heights do for both
  bool rx = rl.x > gi.x, ry = rl.y > gi.y;
  float c0 = vtx(rl, pl)*amp, ch = vtx(vec2(rx ? gi.x : gi.x + 1., rl.y), pl)*amp, cv = vtx(vec2(rl.x, ry ? gi.y : gi.y + 1.), pl)*amp;
  float h0 = rx ? ch : c0, h1 = rx ? c0 : ch;
  float hx = mix(h0, h1, f.x), sx = (h1 - h0)/cs;
  float dz = (g.y - rl.y)*cs;
  float d1 = length(vec2(dz, (q.y - hx)/sqrt(1. + sx*sx)));
  // wire running along z at x = rl.x
  float k0 = ry ? cv : c0, k1 = ry ? c0 : cv;
  float hz = mix(k0, k1, f.y), sz = (k1 - k0)/cs;
  float dx = (g.x - rl.x)*cs;
  float d2 = length(vec2(dx, (q.y - hz)/sqrt(1. + sz*sz)));
  float d = min(d1, d2) - u_wireW;
  vec2 o = max(abs(q.xz) - u_size, 0.);
  return length(vec2(max(d, 0.), length(o))) + min(d, 0.);
}
vec3 map(vec3 p){
  p.xz = rot(u_turn + T*u_spinCycles)*p.xz;
  float N = u_planes, sp = u_spacing;
  float focus = sin(T*u_focusCycles)*u_focusRange;
  float i0 = round(p.y/sp + (N - 1.)*.5);
  float d = 1e9;
  for(int j=0;j<5;j++){                                       // nearest planes first: 0, 1, -1, -2, -3
    float i = i0 + float(j < 2 ? j : 1 - j);
    if(i < 0. || i > N - 1.) continue;
    float yi = (i - (N - 1.)*.5)*sp;
    float amp = u_amp*exp(-pow((yi - focus)/u_focusWidth, 2.));
    // a plane lies between its lowest valley and its highest peak: skip one that can't come nearer than d
    float gap = max(p.y - yi - amp, yi - amp*u_valleys - p.y), steep = amp*(1. + u_valleys)*u_cells/(2.*u_size);
    if(gap > 0. && gap/sqrt(1. + steep*steep) - u_wireW > d) continue;
    d = min(d, planeWire(p - vec3(0., yi, 0.), i, amp));
  }
  gWire = d;
  return vec3(d*.7, 0., 0.);
}
void sceneGlowStep(float sl){
  gGlowSum += pal(u_lineShift + uPhase*uPalCycles)*exp(-max(gWire, 0.)*u_glowFall)*u_glow*sl*1.6;
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  return pal(u_lineShift + uPhase*uPalCycles)*1.15*exp(-gMarchT*u_depthFade);
}`
},
tiles: {
  name:'Flicker tiles', kind:'2d',
  params:[
    ['cells','Rows of tiles',3,40,1,10,I], ['empty','Empty share',0,.95,.01,.42], ['glowFrac','Glowing share',0,1,.01,.16],
    ['flips','Changes per loop',1,120,1,48,I], ['runLen','Vertical run length',1,8,1,2,I], ['ringShare','Rings vs squares',0,1,.01,.5],
    ['outer','Ring outer radius',.2,.5,.005,.43], ['inner','Ring inner radius',.05,.4,.005,.22], ['dot','Centre dot',0,.2,.005,.07],
    ['glow','Glow strength',0,3,.01,1.1], ['glowFall','Glow tightness',.2,6,.05,1.2], ['haze','Background haze',0,1,.01,.35],
    ['rough','Edge grain',0,1,.01,.5], ['baseShift','Tile colour (palette pos)',0,1,.005,0], ['accentShift','Glow colour (palette pos)',0,1,.005,.5],
  ],
  glsl: `
// one state per vertical run of cells; changes u_flips times per loop at a per-run offset, so it loops
vec4 tileState(vec2 id){
  float runId = floor((id.y + 31.*hash11(id.x + 3.7))/u_runLen);
  vec2 run = vec2(id.x, runId);
  float k = mod(floor(uPhase*u_flips + hash12(run + 17.)), u_flips);
  vec3 h = hash33(vec3(run, k + 3.));
  float vis = step(u_empty, h.x);
  float glow = step(1. - u_glowFrac, h.y)*vis;
  float hs = hash12(id + k*1.7);
  float lv = hs < .55 ? 1. : (hs < .8 ? .55 : .22);
  float style = step(u_ringShare, hash12(id*1.3 + k));
  return vec4(vis, glow, style, glow > .5 ? 1. : lv);
}
vec3 image(vec2 p){
  vec2 g = p*u_cells*.5;
  vec2 id = floor(g), q = fract(g) - .5;
  vec3 base = pal(u_baseShift + uPhase*uPalCycles), acc = pal(u_accentShift + uPhase*uPalCycles);
  float aa = 1.6*u_cells*.5*2./uRes.y;
  float r = length(q) + (hash12(gl_FragCoord.xy + floor(uTime*24.)) - .5)*u_rough*.05;
  vec4 st = tileState(id);
  float ring = smoothstep(u_outer+aa, u_outer-aa, r)*smoothstep(u_inner-aa, u_inner+aa, r);
  float cdot = smoothstep(u_dot+aa, u_dot-aa, r);
  vec2 bq = abs(q) - .46 + .06; float box = smoothstep(aa, -aa, length(max(bq,0.)) + min(max(bq.x,bq.y),0.) - .06);
  float cut = smoothstep(u_outer*.86+aa, u_outer*.86-aa, r)*smoothstep(u_inner*.9-aa, u_inner*.9+aa, r);
  float shape = st.z < .5 ? max(ring, cdot) : box*(1. - cut)*(1. - cdot*.85);
  vec3 col = acc*u_haze*.25*(.4 + .6*vnoise3(vec3(p*1.3, uPhase*0.)))*smoothstep(1.6, 0., length(p));
  vec3 tint = st.y > .5 ? mix(acc, vec3(1.), .28 - .28*smoothstep(.0, .45, r)) : base*st.w;
  col = mix(col, tint, shape*st.x);
  float gl = 0.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
    vec2 o = vec2(x,y); vec4 n = tileState(id + o);
    if(n.y > .5){ vec2 dv = g - (id + o + .5); gl += exp(-dot(dv,dv)*u_glowFall); }
  }
  col += acc*gl*u_glow*.35;
  return col;
}`
},
streakTunnel: {
  name:'Streak tunnel', kind:'2d',
  params:[
    ['lines','Wires per layer',8,160,1,64,I], ['layers','Layers',1,3,1,3,I], ['width','Wire width',.3,4,.05,1.2],
    ['wiggle','Wiggle',0,3,.01,1.1], ['wiggleFreq','Wiggle frequency',.1,4,.01,1.3], ['dash','Dash frequency',.05,3,.01,.45],
    ['dashLen','Dash length',.05,1,.01,.7], ['flowCycles','Flow cycles / loop',-12,12,1,4,I], ['core','Dark core radius',0,.6,.005,.17],
    ['colorRad','Colour across radius',0,3,.01,.75], ['glow','Glow',0,2,.01,.6], ['twist','Twist',-2,2,.01,0],
  ],
  glsl: `
float wireAngle(float zz, float id, float L, float N, float r){
  float base = (id + (hash11(id*1.31 + L*7.)-.5)*.6)/N*TAU;
  float c = u_flowCycles;
  float w = mix(noise1(zz + uPhase*c, id + L*13.), noise1(zz + (uPhase-1.)*c, id + L*13.), uPhase) - .5;
  return base + w*u_wiggle*TAU/N*2.*smoothstep(u_core, u_core + .7, r);
}
vec3 image(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec3 col = vec3(0.);
  float px = 2./uRes.y;
  for(int L=0; L<3; L++){
    float fl = float(L);
    if(fl >= u_layers) break;
    float N = floor(u_lines*(1. + fl*.35));
    float z = (1. + fl*.45)/max(r, 1e-3);           // depth on a tube of radius 1+0.45L
    float zz = r*u_wiggleFreq*4. + fl*3.1;
    float ang = a + z*u_twist*.1;
    float i0 = floor(ang/TAU*N + .5);
    for(int k=-2;k<=2;k++){
      float id = mod(i0 + float(k), N);
      float wa = wireAngle(zz, id, fl, N, r);
      float da = mod(ang - wa + PI, TAU) - PI;
      float d = abs(da)*r/px;                         // distance in pixels
      float wpx = u_width*(.6 + .8*hash11(id + fl*3.));
      float s = z*u_dash + uPhase*u_flowCycles + hash11(id*2.7 + fl);
      float fs = fract(s);
      float dashM = smoothstep(0., .06, fs)*smoothstep(u_dashLen, u_dashLen - .06, fs);
      if(u_dashLen > .99) dashM = 1.;
      float bright = (.45 + .55*hash11(id*5.1 + fl*9.))*dashM;
      float core = exp(-d*d/(wpx*wpx));
      float halo = exp(-d/(wpx*7.))*u_glow*.35;
      vec3 c = pal(r*u_colorRad + fl*.04 + uPhase*uPalCycles);
      col += c*(core + halo)*bright;
    }
  }
  col *= smoothstep(u_core, u_core + .06, r);
  return col;
}`
},
cubeField: {
  name:'Glowing cube field', kind:'3d', custom:true, steps:170, step:.85,
  cam:{dist:.01, fov:1.6, target:[0,0,0]},
  params:[
    ['cell','Spacing',.3,2,.01,.75], ['density','Density',.05,1,.01,.55], ['minSize','Smallest cube',.02,.6,.005,.06],
    ['maxSize','Largest cube',.05,.8,.005,.34], ['sizeBias','Small-cube bias',.5,6,.05,2.6], ['flyCycles','Fly-through (cells / loop)',0,40,1,12,I],
    ['spinCycles','Cube spin cycles / loop',0,4,1,1,I], ['greenFrac','Accent cubes',0,1,.01,.22], ['fog','Depth fade',0,.5,.005,.11],
    ['edge','Edge brightness',0,1,.01,.6], ['clear','Clear flight path',0,1.5,.01,.3], ['glowAmt','Glow',0,3,.01,1.1], ['glowFall','Glow tightness',4,60,.5,22],
    ['baseShift','Cube colour (palette pos)',0,1,.005,0], ['accentShift','Accent colour (palette pos)',0,1,.005,.5],
  ],
  glsl: `
#define CUSTOM_SHADE
#define SCENE_GLOW
#define FAR 28.
float gGlowD = 1e9;
vec3 gLocal = vec3(0.); float gSize = 1.;
vec3 map(vec3 p){
  float c = u_cell;
  vec3 q = p + vec3(c*.5, c*.5, 0.);   // keep the camera off cell boundaries
  q.z += uPhase*u_flyCycles*c;
  vec3 id = floor(q/c), l = q - (id + .5)*c;
  // to close the loop, a long flight repeats the field; in a short one, where a repeat would show, each cube
  // shrinks away once per loop, at its own moment, and comes back as the one whose place it takes at the end
  float fly = floor(u_flyCycles + .5), here = 1.;
  if(fly >= 6.) id.z = mod(id.z, fly);
  else if(fly > .5){
    float at = uPhase - .12 - .76*hash13(id + 7.3);
    here = smoothstep(0., .12, abs(at));
    if(at > 0.) id.z -= fly;
  }
  vec3 h = hash33(id), h2 = hash33(id + 19.7);
  float sz = c*.5*mix(u_minSize, u_maxSize, pow(h.y, u_sizeBias));
  vec3 off = (h2 - .5)*(c - 2.*sz)*.9;
  float spin = floor(1. + h2.x*1.99)*(h2.y > .5 ? 1. : -1.);
  vec3 lp = axisRot(h2*2. - 1. + vec3(.01), h.z*TAU + T*u_spinCycles*spin)*(l - off);
  vec2 cxy = (id.xy + .5)*c + off.xy - c*.5;
  bool keep = h.x < u_density && here > .01 && length(cxy) > u_clear;
  sz *= max(here, .01);
  float d = keep ? sdBoxR(lp, vec3(sz), sz*.12) : 1e9;
  vec3 e = c*.5 - abs(l);
  float guard = max(min(min(e.x, e.y), e.z), 0.) + c*.03;
  gGlowD = d + gMarchT*u_fog*.6 + (1./max(here, .01) - 1.)*.1;   // a cube on its way in or out glows less
  gLocal = lp; gSize = sz;
  return vec3(min(d, guard), 0., fract(h.z*13.7 + h.x*3.1));
}
float sceneGlowFall(){ return u_glowFall; }
vec3 sceneGlowColor(){ return pal(u_baseShift + uPhase*uPalCycles)*u_glowAmt*.9; }
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  vec3 b = abs(gLocal)/gSize;
  float mx = max(b.x, max(b.y, b.z)), mn = min(b.x, min(b.y, b.z)), mid = b.x + b.y + b.z - mx - mn;
  float edge = smoothstep(.72, 1., mid);
  bool accent = fract(m.z*5.3) < u_greenFrac;
  vec3 c = pal((accent ? u_accentShift : u_baseShift) + uPhase*uPalCycles);
  float fr = 1. - abs(dot(n, rd));
  float lv = .6 + .6*fract(m.z*9.1);
  vec3 col = c*lv*(.7 + u_edge*.9*edge + .45*fr);
  col = mix(col, vec3(1.), .18*edge*lv);
  return col*exp(-gMarchT*u_fog);
}`
},
streaks: {
  name:'Streak field', kind:'2d',
  params:[
    ['angle','Angle',-3.15,3.15,.01,.35], ['rotCycles','Rotate ½-turns / loop',-4,4,1,1,I], ['fold','Mirror fold',0,1,.01,1],
    ['grad','Gradient slope',0,4,.01,.4], ['freq','Streak frequency',.5,40,.1,6], ['noise','Streak strength',0,3,.01,1.2],
    ['fine','Fine lines',0,1,.01,.45], ['evolve','Evolve amount',0,3,.01,.8],
  ],
  glsl: `
vec3 image(vec2 p){
  float ang = u_angle + uPhase*PI*u_rotCycles;
  vec2 q = vec2(mix(p.x, abs(p.x), u_fold), p.y);
  float s = dot(q, vec2(cos(ang), sin(ang)));
  float n = .6*lnoise(s*u_freq, u_evolve, 0.) + .3*lnoise(s*u_freq*3.7, u_evolve, 5.) + .1*lnoise(s*u_freq*11., u_evolve, 9.);
  float g = s*u_grad + n*u_noise;
  vec3 col = pal(g*uPalScale + uPhase*uPalCycles);
  col *= mix(1., .55 + .45*lnoise(s*u_freq*29., u_evolve*.5, 13.), u_fine);
  return col;
}`
},
rays: {
  name:'Vanishing rays', kind:'2d',
  params:[
    ['cy','Vanishing point Y',-.8,.8,.005,.05], ['gamma','Ray compression',.2,4,.01,1.6], ['grad','Gradient slope',0,4,.01,1.1],
    ['freq','Ray frequency',.5,30,.1,7], ['noise','Ray strength',0,3,.01,.9], ['split','Top/bottom offset',0,1,.005,.37],
    ['foldDark','Horizon darkening',0,1,.01,.35], ['spindle','Spindle glow',0,1,.01,.6], ['evolve','Evolve amount',0,3,.01,.9],
  ],
  glsl: `
vec3 image(vec2 p){
  vec2 q = p - vec2(0., u_cy);
  float top = step(0., q.y);
  float th = atan(abs(q.x), abs(q.y) + 1e-4)/(PI*.5);
  float s = pow(th, u_gamma);
  float n = .65*lnoise(s*u_freq, u_evolve, top*7.) + .35*lnoise(s*u_freq*3.3, u_evolve, 3. + top*7.);
  float g = s*u_grad + n*u_noise + top*u_split;
  vec3 col = pal(g*uPalScale + uPhase*uPalCycles);
  col *= mix(1., smoothstep(0., .08, abs(q.y)) *.6 + .4, u_foldDark);
  float e = length(q*vec2(9., 1.6));
  col = mix(col, pal(g*uPalScale + uPhase*uPalCycles + .5), u_spindle*exp(-e*e*3.));
  return col;
}`
},
bands: {
  name:'Spectral bands', kind:'2d',
  params:[
    ['freq','Band frequency',.5,80,.1,3], ['rough','Roughness',.1,.9,.01,.55], ['hard','Hard edges',0,1,.01,.6],
    ['steps','Step count',2,200,1,22,I], ['grad','Vertical gradient',0,3,.01,.25], ['evolve','Evolve amount',0,4,.01,1.2],
    ['tilt','Tilt',-1,1,.005,0],
  ],
  glsl: `
vec3 image(vec2 p){
  float y = p.y + p.x*u_tilt;
  float yq = mix(y, floor(y*u_steps)/u_steps, u_hard);
  float n = 0., a = 1., f = 1., tot = 0.;
  for(int i=0;i<5;i++){ n += a*lnoise(yq*u_freq*f, u_evolve, float(i)*4.1); tot += a; a *= u_rough; f *= 2.63; }
  n /= tot;
  float g = n*1.6 + y*u_grad;
  return pal(g*uPalScale + uPhase*uPalCycles);
}`
},jaggedRings: {
  name:'Jagged rings', kind:'2d',
  params:[
    ['fold','Mirror folds (0 = off)',0,16,1,4,I], ['rings','Rings',2,40,.1,9], ['gamma','Ring spacing (low = dense centre)',.2,1.6,.01,.6],
    ['flowCycles','Ring flow / loop (+ = outward)',-12,12,1,2,I], ['pulse','Ring pulse',0,.8,.01,.25], ['pulseCycles','Ring pulses / loop',0,16,1,4,I],
    ['jag','Spike length',0,1.5,.01,.55], ['jagFreq','Spikes around',4,160,1,60], ['jagGrow','Spike growth outward',0,2,.01,1],
    ['jagSharp','Spike sharpness',.5,6,.01,1.4], ['jagRadial','Spike change per ring',0,24,.01,8], ['jagEvolve','Spike flicker / loop',0,8,1,2,I],
    ['lobes','Star points',0,24,1,8,I], ['lobeOut','Star depth (outer rings)',0,1,.01,0], ['lobeIn','Centre shaping',-.6,.6,.01,.25],
    ['lobeSharp','Star sharpness',1,8,.01,2], ['lobeCycles','Star pulses / loop',0,8,1,0,I],
    ['duty','White band width',.1,.9,.01,.5], ['soft','Edge softness',0,.2,.001,.01],
    ['beats','Beats / loop',0,32,1,0,I], ['kickDecay','Beat decay',1,20,.1,6], ['kickJag','Beat: spike burst',0,1.5,.01,.4], ['kickZoom','Beat: ring push',0,1,.01,.15],
    ['twist','Twist',-3,3,.01,0], ['spinCycles','Spin turns / loop',-4,4,1,0,I],
    ['inkShift','Colour offset',0,1,.005,0], ['ringShift','Colour per ring',0,1,.005,0], ['radShift','Colour by radius',0,2,.01,0],
  ],
  glsl: `
// Op-art shockwave: concentric bands with saw-toothed edges in a mirrored kaleidoscope.
// Spikes are separate triangular teeth along the (mirrored, so seamless) sector angle: each tooth
// has its own height and width, rows of teeth cross-fade outward so every ring differs, and the
// heights flicker a whole number of times per loop.
float toothRow(float x, float row){
  float i = floor(x), f = fract(x);
  float h1 = hash12(vec2(i, row)), h2 = hash12(vec2(i + 17.3, row + 3.1));
  float evo = floor(u_jagEvolve + .5);
  float h = evo > 0. ? .5 + .5*sin(TAU*h1 + T*evo*(h2 > .5 ? 1. : -1.)) : h1;
  float w = .35 + .65*h2;                           // tooth width as a share of its cell
  float tri = 1. - abs(2.*f - 1.);                  // 0 at the cell edges, 1 at the tip
  return h*pow(clamp((tri - (1. - w))/w, 0., 1.), u_jagSharp);
}
float ringSpikes(float a, float rr){
  float x = a*u_jagFreq/TAU, y = rr*u_jagRadial, j = floor(y), fy = smoothstep(0., 1., fract(y));
  float s = mix(toothRow(x, j), toothRow(x, j + 1.), fy);
  s += .5*mix(toothRow(x*2.7 + 5.3, j + 40.), toothRow(x*2.7 + 5.3, j + 41.), fy);
  return (s - .3)*1.6;                              // teeth point both ways
}
vec3 image(vec2 p){
  float r = length(p), a = atan(p.y, p.x) + T*u_spinCycles + u_twist*r;
  float N = floor(u_fold + .5), sec = TAU/max(N, 1.);
  float af = N >= 1. ? abs(mod(a + sec*.5, sec) - sec*.5) : abs(mod(a + PI, TAU) - PI);   // mirrored sector angle
  float kick = u_beats > .5 ? exp(-fract(uPhase*u_beats)*u_kickDecay) : 0.;
  // star points push rings outward along narrow angular peaks; centre shaping lobes the inner rings
  float lob = .5 + .5*cos(floor(u_lobes + .5)*af);
  float starAmt = u_lobeOut*(u_lobeCycles > .5 ? .5 + .5*sin(T*u_lobeCycles) : 1.);
  float rs = r*(1. - starAmt*min(r, 1.5)*pow(lob, u_lobeSharp) + u_lobeIn*exp(-r*3.)*(lob - .5));
  rs = max(rs, 0.);
  // ring coordinate: one unit per band, denser towards the centre for gamma < 1
  float dens = u_rings*(1. + u_pulse*sin(T*u_pulseCycles));
  float u = pow(rs, u_gamma)*dens - uPhase*u_flowCycles - kick*u_kickZoom*2.;
  u += (u_jag + kick*u_kickJag)*pow(rs, u_jagGrow)*ringSpikes(af, rs);
  float w = fwidth(u)*.75 + u_soft;
  float e = abs(fract(u) - .5);
  float white = 1. - smoothstep(u_duty*.5 - w, u_duty*.5 + w, e);
  float k = (u_inkShift + floor(u)*u_ringShift + r*u_radShift)*uPalScale + uPhase*uPalCycles;
  // the flow moves every ring on to its neighbour's colour: make up the rest of a whole turn, so the loop closes at any setting
  float turn = u_flowCycles*u_ringShift*uPalScale;
  k += uPhase*(turn - floor(turn + .5));
  return mix(pal(k + .5), pal(k), white);
}`
},cutup: {
  name:'Cut-up collage', kind:'2d', group:'graphic',
  params:[
    ['cuts','Cuts / loop',1,32,1,8,I], ['punch','Zoom punch on each cut',0,.6,.01,.12], ['flash','Invert flash on each cut',0,1,1,0,B], ['mirror','Mirror left / right',0,1,1,0,B],
    ['split','Split-screen strips',1,4,1,1,I], ['kaleido','Kaleidoscope folds (0 = off)',0,12,1,0,I], ['kaleidoSize','Kaleidoscope radius',.1,2.5,.01,.8],
    ['panels','Panels',0,12,1,7,I], ['panelSize','Panel size',.1,1.2,.01,.55], ['slide','Panel slide',0,1.5,.01,.3],
    ['stripes','Striped panels (share)',0,1,.01,.35], ['hatch','Cross-hatched panels (share)',0,1,.01,0], ['stripeFreq','Stripe density',4,80,.5,22], ['stripeAngle','Stripe angle',-1.5,1.5,.01,.7], ['band','Diagonal band width',0,.8,.01,.22],
    ['grad','Gradient fills (share)',0,1,.01,.35],
    ['discs','Discs and half-discs',0,8,1,2,I], ['arches','Stacked arches',0,10,1,0,I], ['boxes','3D boxes',0,8,1,1,I], ['chevrons','Chevron ring',0,12,1,0,I],
    ['streaks','Speed streaks',0,12,1,3,I], ['crenel','Battlement border',0,.2,.005,0],
    ['shardShape','Shard: kite · steps · lightning',0,2,1,0,I], ['shardSteps','Shard steps',2,24,1,6,I], ['shardRamp','Shard gradient',0,1,.01,0],
    ['shards','Shards',0,40,1,12,I], ['shardLen','Shard length',.1,2.2,.01,.9], ['shardWidth','Shard width',.01,.4,.005,.1], ['shardShade','Shard shading',0,1,.01,.6], ['shardSpin','Shard spin turns / loop',-4,4,1,0,I],
    ['burst','Burst lines',0,48,1,0,I],
    ['hud','HUD linework',0,1,1,1,B], ['lineW','Line width',.001,.02,.0005,.004], ['rings','HUD rings',0,6,1,3,I], ['dots','Dot grids',0,3,1,1,I],
    ['traces','Circuit traces',0,10,1,2,I], ['icons','Shape icons',0,1,1,1,B], ['text','Glyph text rows',0,12,1,2,I],
    ['contours','Contour lines',0,24,1,0,I], ['contourWarp','Contour warp',0,1,.01,.5],
    ['glitch','Slice glitch',0,.5,.005,.1], ['glitchRows','Glitch rows',4,120,1,40], ['glitchRate','Glitch re-rolls / cut',1,8,1,2,I],
    ['blocks','Pixel blocks',0,1,.01,.3], ['blockSize','Block size',.01,.15,.002,.035],
    ['inkShift','Colour offset (stops)',0,1,.005,0], ['spread','Colour spread',0,1,.01,1],
  ],
  groups:{cuts:'Animation', slide:'Animation', streaks:'Shape', grad:'Colour & shading', mirror:'Glow & effects', split:'Glow & effects', kaleido:'Glow & effects', kaleidoSize:'Glow & effects',
    burst:'Glow & effects', hud:'Glow & effects', lineW:'Glow & effects', rings:'Glow & effects', dots:'Glow & effects', traces:'Glow & effects', icons:'Glow & effects', text:'Glow & effects',
    contours:'Glow & effects', contourWarp:'Glow & effects', glitch:'Glow & effects', glitchRows:'Glow & effects', glitchRate:'Glow & effects', blocks:'Glow & effects', blockSize:'Glow & effects'},
  glsl: `
// Cut-up collage: hard-cut poster compositions in the Y2K motion-graphics vein. Every cut (a whole
// number per loop, so the loop stays seamless) rolls a new layout from its index: flat or gradient
// panels that slide, striped and cross-hatched fills, a diagonal hazard band, discs, stacked arches,
// 3D boxes, a chevron ring, speed streaks, radiating shards and burst lines, pixel-block clusters,
// typed glyph text, battlement borders and thin HUD linework (rings, contour lines, dashed and crossed
// frames, corner brackets, crosshairs, circuit traces, shape icons, dot and plus grids), with
// sliced-row glitches, split-screen strips and an optional kaleidoscope fold.
// Flat fills land exactly on palette stops, so each colour is one of the stops.
// Edges are smoothed over one pixel (cPx, measured once at the top). fwidth() inside the per-element
// branches would be undefined where neighbouring pixels take different branches.
float cS, cT, cPx, cInk;   // this cut's seed, time within the cut (0..1), pixel size in p units, strip colour offset
float h2(float a, float b){ return hash12(vec2(a + cS*1.37, b + cS*.71)); }
float fillIn(float d){ return 1. - smoothstep(-cPx, cPx, d); }
float lineOn(float d){ return 1. - smoothstep(u_lineW - cPx, u_lineW + cPx, abs(d)); }
float stripeOn(float x, float duty, float scale){ float w = cPx*scale, e = abs(fract(x) - .5); return 1. - smoothstep(duty*.5 - w, duty*.5 + w, e); }
float boxD(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h); }
float hexD(vec2 p, float r){   // flat-topped hexagon, r = apothem
  const vec3 k = vec3(-.866025404, .5, .577350269);
  p = abs(p); p -= 2.*min(dot(k.xy, p), 0.)*k.xy; p -= vec2(clamp(p.x, -k.z*r, k.z*r), r);
  return length(p)*sign(p.y);
}
float triD(vec2 p, float r){   // equilateral triangle pointing up
  const float k = 1.7320508;
  p.x = abs(p.x) - r; p.y = p.y + r/k;
  if(p.x + k*p.y > 0.) p = vec2(p.x - k*p.y, -k*p.x - p.y)/2.;
  p.x -= clamp(p.x, -2.*r, 0.);
  return -length(p)*sign(p.y);
}
vec3 ink(float h){
  float n = uPalMode == 0 ? 6. : float(uNStops);
  float k = floor(fract(h)*n*max(u_spread, .001))/n + floor((u_inkShift + cInk)*n + .5)/n;
  return pal(k*uPalScale + uPhase*uPalCycles);
}
// a flat stop, or (for the u_grad share) a ramp between two stops across the shape; q is shape-local, e its half-extent
vec3 fillCol(float id, vec2 q, float e){
  vec3 a = ink(h2(id, 8.));
  if(h2(id, 12.) >= u_grad) return a;
  float ga = h2(id, 13.)*TAU;
  return mix(a, ink(h2(id, 8.) + .2 + .6*h2(id, 14.)), clamp(dot(q, vec2(cos(ga), sin(ga)))/max(e, .01)*.5 + .5, 0., 1.));
}
vec3 image(vec2 p){
  float cuts = max(1., floor(u_cuts + .5)), c = floor(uPhase*cuts);
  cT = fract(uPhase*cuts); cS = c*13.7 + 1.;
  float asp = uRes.x/uRes.y;
  // split screen: each vertical strip rolls its own layout and shifts the colours along the stops
  float sn = max(1., floor(u_split + .5)), sIdx = clamp(floor((p.x/asp*.5 + .5)*sn), 0., sn - 1.);
  cS += sIdx*7.31; cInk = sIdx/sn;
  p *= 1. - u_punch*exp(-cT*7.);
  cPx = length(fwidth(p))*.6;
  // kaleidoscope: inside the radius, fold the plane into mirrored wedges that turn half a wedge per cut
  float kn = floor(u_kaleido + .5);
  if(kn > 0. && length(p) < u_kaleidoSize){
    float sec = TAU/kn, an = abs(mod(atan(p.y, p.x) + cT*sec*.5, sec) - sec*.5);
    p = length(p)*vec2(cos(an), sin(an));
  }
  if(u_mirror > .5) p.x = abs(p.x);
  // sliced-row glitch: some rows jump sideways, re-rolled a few times per cut
  float gr = floor(cT*max(1., floor(u_glitchRate + .5)));
  float row = floor(p.y*u_glitchRows*.5);
  if(h2(row, 50. + gr*7.1) < u_glitch*1.6) p.x += (h2(row + 3.3, 51. + gr) - .5)*u_glitch*2.;
  vec3 col = ink(h2(1., 1.));
  vec3 lc = ink(fract(h2(1., 1.) + .5));   // linework stop, contrasting with the background
  // contour lines: warped concentric rings, some broken into dashes, behind everything else
  if(u_contours > 0.){
    vec2 q = p - vec2((h2(600., 2.) - .5)*1.2*asp, (h2(600., 3.) - .5)*1.2);
    float an = atan(q.y, q.x);
    float w = 1. + u_contourWarp*(.35*sin(3.*an + h2(600., 4.)*TAU + T) + .2*sin(5.*an - T + q.x*3.));
    float sp = 1.1/u_contours, f = length(q)*w/sp, ring = floor(f + .5);
    float m = 1. - smoothstep(u_lineW - cPx, u_lineW + cPx, abs(f - ring)*sp/max(w, .3));
    if(h2(ring, 601.) < .4) m *= stripeOn(an/TAU*(30. + ring*6.) + cT, .6, (30. + ring*6.)/(TAU*max(length(q), .05)));
    col = mix(col, lc, m*step(.5, ring)*step(ring, u_contours));
  }
  // flat panels, some striped or cross-hatched, some gradient, drifting sideways or up and down through the cut
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= u_panels) break;
    vec2 ctr = vec2((h2(fi, 2.) - .5)*2.*asp, (h2(fi, 3.) - .5)*2.);
    vec2 hs = vec2(.12 + h2(fi, 4.), .12 + h2(fi, 5.))*u_panelSize;
    float sp = (h2(fi, 6.) - .5)*2.*u_slide*(cT - .5);
    ctr += h2(fi, 7.) < .5 ? vec2(sp, 0.) : vec2(0., sp);
    vec2 q = p - ctr;
    float m = fillIn(boxD(q, hs));
    if(m <= 0.) continue;
    vec3 pc = fillCol(fi, q, max(hs.x, hs.y));
    float kind = h2(fi, 9.);
    if(kind < u_stripes){
      float a = u_stripeAngle*(h2(fi, 10.) < .5 ? 1. : -1.);
      pc = mix(pc, ink(h2(fi, 11.)), stripeOn(dot(q, vec2(cos(a), sin(a)))*u_stripeFreq + cT*2., .5, u_stripeFreq));
    } else if(kind < u_stripes + u_hatch){
      float f = u_stripeFreq*.6;
      pc = mix(pc, ink(h2(fi, 11.)), max(stripeOn((q.x + q.y)*f, .14, f*1.42), stripeOn((q.x - q.y)*f, .14, f*1.42)));
    }
    col = mix(col, pc, m);
  }
  // discs: rings, half-discs, full discs and two-tone ellipses split by a chord
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= u_discs) break;
    float id = 100. + fi, da = h2(id, 6.)*TAU, ty = h2(id, 5.);
    vec2 ctr = vec2((h2(id, 2.) - .5)*1.8*asp, (h2(id, 3.) - .5)*1.8) + vec2(cos(da), sin(da))*u_slide*.6*(cT - .5);
    float R = .1 + .38*h2(id, 4.), sq = ty > .75 ? .55 + .3*h2(id, 9.) : 1.;
    vec2 q = (p - ctr)*rot(h2(id, 7.)*TAU + cT*(h2(id, 10.) - .5)*1.5);
    float d = (length(vec2(q.x, q.y/sq)) - R)*sq;
    vec3 dc = fillCol(id, q, R);
    if(ty < .3) col = mix(col, dc, fillIn(abs(d) - R*.12));
    else if(ty < .5) col = mix(col, dc, fillIn(max(d, q.y)));
    else {
      if(ty > .75) dc = mix(dc, ink(h2(id, 11.)), smoothstep(-cPx, cPx, q.y - R*.2*sq));
      col = mix(col, dc, fillIn(d));
    }
  }
  // a column of stacked arches, each overlapping the one above, some with dashes across them
  if(u_arches > 0.){
    float ax = (h2(200., 2.) - .5)*1.4*asp, R = .14 + .1*h2(200., 3.), gap = R*(.5 + .3*h2(200., 4.));
    float top = gap*(floor(u_arches + .5) - 1.)*.5 + (cT - .5)*u_slide*.6;
    bool dashed = h2(200., 5.) < .6;
    for(int k = 0; k < 10; k++){
      float fk = float(k); if(fk >= u_arches) break;
      vec2 q = p - vec2(ax, top - fk*gap);
      float d = (q.y > 0. ? abs(length(q) - R) : max(abs(abs(q.x) - R), -q.y - R*.35)) - R*.17;
      float m = fillIn(d);
      if(m <= 0.) continue;
      vec3 ac = fillCol(200., q + vec2(0., fk*gap), R + gap*u_arches*.5);
      if(dashed) ac = mix(ac, ink(h2(200., 11.)), stripeOn(q.y*32. + cT*3., .3, 32.)*.85);
      col = mix(col, ac, m);
    }
  }
  // diagonal hazard band across the frame
  if(u_band > 0. && h2(20., 20.) < .8){
    float a = u_stripeAngle + (h2(21., 21.) - .5)*1.2;
    float d = abs(dot(p, vec2(-sin(a), cos(a))) - (h2(22., 22.) - .5)*1.2 - (cT - .5)*u_slide*.4) - u_band*.5;
    float st = stripeOn(dot(p, vec2(cos(a + .8), sin(a + .8)))*u_stripeFreq*.5 - cT*3., .5, u_stripeFreq*.5);
    col = mix(col, mix(ink(h2(23., 23.)), ink(h2(24., 24.)), st), fillIn(d));
  }
  // speed streaks: long thin bars racing sideways, fading out toward the tail
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= u_streaks) break;
    float id = 300. + fi, dir = h2(id, 5.) < .5 ? 1. : -1.;
    float hh = .004 + .022*h2(id, 3.)*h2(id, 3.), L = (.4 + 1.2*h2(id, 4.))*asp;
    vec2 q = p - vec2(((h2(id, 6.) - .5)*2. + dir*(cT - .5)*(1. + 2.*h2(id, 7.)))*asp, (h2(id, 2.) - .5)*1.9);
    float m = fillIn(boxD(q, vec2(L*.5, hh)));
    if(m <= 0.) continue;
    float t = clamp(q.x/L*dir + .5, 0., 1.);   // 0 at the tail, 1 at the head
    vec3 sc2 = h2(id, 12.) < u_grad ? mix(ink(h2(id, 8.)), ink(h2(id, 11.)), t) : ink(h2(id, 8.));
    col = mix(col, sc2, m*(.15 + .85*t));
  }
  // 3D boxes: isometric cubes (some stretched into bars) with a light top, a mid side and a dark side
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= u_boxes) break;
    float id = 500. + fi, s = .06 + .14*h2(id, 4.);
    vec2 ctr = vec2((h2(id, 2.) - .5)*1.7*asp, (h2(id, 3.) - .5)*1.7) + (cT - .5)*u_slide*vec2(h2(id, 9.) - .5, h2(id, 10.) - .5);
    vec2 q = (p - ctr)*rot(h2(id, 5.)*TAU + cT*(h2(id, 11.) - .5)*1.2);
    q.x /= h2(id, 6.) < .4 ? 1. + 2.5*h2(id, 7.) : 1.;
    float m = fillIn(hexD(q.yx, s));
    if(m <= 0.) continue;
    float an = mod(atan(q.y, q.x) - PI/6., TAU);
    vec3 bc = ink(h2(id, 8.));
    vec3 fc = an < TAU/3. ? mix(bc, vec3(1.), .45) : an < 2.*TAU/3. ? bc : bc*.35;
    // the three inner edges, from the centre to alternate corners
    float e = 1e3;
    for(int k = 0; k < 3; k++){ float a = PI/6. + float(k)*TAU/3.; e = min(e, segD(q, vec2(0.), vec2(cos(a), sin(a))*s*1.1547)); }
    col = mix(col, mix(fc, bc*.2, (1. - smoothstep(cPx*.5, cPx*1.5, e))*.6), m);
  }
  // chevron ring: rounded chevrons with a dot, pointing outward, turning one step per cut
  if(u_chevrons > 0.){
    float n = floor(u_chevrons + .5), sec = TAU/n;
    vec2 q = p - vec2((h2(400., 2.) - .5)*.8*asp, (h2(400., 3.) - .5)*.6);
    float R = .3 + .3*h2(400., 4.), sz = min(R*sin(PI/max(n, 3.))*.8, .17);
    float an = atan(q.y, q.x) - h2(400., 5.)*TAU - cT*sec*(h2(400., 6.) < .5 ? 1. : -1.);
    float k = floor(an/sec + .5); an -= k*sec;
    vec2 l = length(q)*vec2(cos(an), sin(an)) - vec2(R, 0.);   // x points outward
    float d = segD(vec2(l.x, abs(l.y)), vec2(sz*.5, 0.), vec2(-sz*.5, sz*.65)) - sz*.2;
    d = min(d, length(l - vec2(-sz*.32, 0.)) - sz*.13);
    col = mix(col, fillCol(400. + mod(k, 2.), l, sz), fillIn(d));
  }
  // shards: kite-shaped blades radiating from a point near the centre, lit on one facet, shadowed on the other
  vec2 sc = vec2(h2(30., 30.) - .5, h2(31., 31.) - .5)*.6;
  for(int j = 0; j < 40; j++){
    float fj = float(j); if(fj >= u_shards) break;
    float a = h2(fj, 32.)*TAU + T*floor(u_shardSpin + .5)*(h2(fj, 33.) < .5 ? 1. : -1.);
    vec2 q = (p - sc)*rot(a);   // x along the blade, y across it
    float r0 = h2(fj, 34.)*.5, L = u_shardLen*(.35 + .65*h2(fj, 35.))*(.55 + .45*smoothstep(0., .3, cT));
    float t = (q.x - r0)/L;
    if(t < 0. || t > 1.) continue;
    float w = u_shardWidth*(.4 + .6*h2(fj, 36.))*min(t/.18, (1. - t)/.82);
    if(u_shardShape==1.) q.y -= u_shardWidth*(floor(t*u_shardSteps)*3./u_shardSteps-1.);
    if(u_shardShape==2.) q.y -= u_shardWidth*(fract(t*u_shardSteps)-.5)*1.6;
    float m = fillIn(abs(q.y) - w);
    if(m <= 0.) continue;
    float lit = smoothstep(-cPx, cPx, q.y*(h2(fj, 38.) < .5 ? 1. : -1.));   // the ridge splits two flat facets
    float tone = mix(.15 + .35*t, .95 - .25*t, lit);
    vec3 base = ink(h2(fj, 37.));
    if(u_shardRamp>0.) base=mix(base,ink(h2(fj, 39.)),u_shardRamp*t);
    col = mix(col, mix(base, vec3(tone), .6*u_shardShade), m);
  }
  // burst lines: thin rays from the shard centre, shooting out over the first part of the cut
  if(u_burst > 0.){
    float lb = 0., grow = smoothstep(0., .25, cT);
    for(int j = 0; j < 48; j++){
      float fj = float(j); if(fj >= u_burst) break;
      float a = h2(fj, 700.)*TAU;
      vec2 dir = vec2(cos(a), sin(a)), q = p - sc;
      float along = dot(q, dir), r0 = .08 + .5*h2(fj, 701.), r1 = r0 + (.3 + 1.6*h2(fj, 702.))*grow;
      if(along < r0 || along > r1) continue;
      lb = max(lb, lineOn(dot(q, vec2(-dir.y, dir.x))));
    }
    col = mix(col, lc, lb);
  }
  // pixel-block clusters
  if(u_blocks > 0.){
    vec2 cell = floor(p/(u_blockSize*6.)), fine = floor(p/u_blockSize);
    float fl = floor(cT*3.);
    if(h2(cell.x + cell.y*17.1, 40.) < u_blocks*.35 && hash12(fine + cS + fl*3.3) < .55){
      vec2 f = fract(p/u_blockSize) - .5;
      col = mix(col, ink(hash12(fine*.37 + cS)), fillIn((max(abs(f.x), abs(f.y)) - .42)*u_blockSize));
    }
  }
  // glyph text: rows (some running downward) of 3 x 5 pixel glyphs typed on through the cut, with a blinking cursor
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= u_text) break;
    float id = 800. + fi;
    vec2 q = p - vec2((h2(id, 3.) - .5)*1.7*asp, (h2(id, 4.) - .5)*1.8);
    if(h2(id, 2.) < .3) q = vec2(-q.y, q.x);
    float ch = .026 + .03*h2(id, 5.), cw = ch*.8, nc = floor(6. + 20.*h2(id, 6.));
    float ci = floor(q.x/cw), shown = floor(min(1., cT*2.5 + h2(id, 9.)*.3)*nc);
    if(q.x < 0. || ci > shown || abs(q.y) > ch*.5) continue;
    vec2 g = vec2((q.x/cw - ci - .1)/.25, (q.y/ch + .5)*5.);   // glyph pixel coords: 3 wide, 5 tall
    float on = ci == shown ? step(.5, fract(cT*6.))*step(g.x, 3.) :
      step(0., g.x)*step(g.x, 3.)*step(.15, hash12(vec2(ci, id + cS)))*step(hash12(floor(g) + vec2(ci*3.1 + id*17., cS)), .55);
    col = mix(col, h2(id, 7.) < .5 ? lc : ink(h2(id, 8.)), on);
  }
  // battlement border: crenellated bars along the top and bottom, the teeth creeping sideways
  if(u_crenel > 0.){
    float tw = .06 + .08*h2(97., 97.);
    float teeth = stripeOn(p.x/(tw*2.) + cT*(h2(98., 98.) - .5), .5, 1./(tw*2.));
    col = mix(col, ink(h2(99., 99.)), fillIn(1. - abs(p.y) - u_crenel*(1. + .7*teeth)));
  }
  // HUD linework in a contrasting stop
  if(u_hud > .5){
    float lm = 0.;
    for(int k = 0; k < 6; k++){
      float fk = float(k); if(fk >= u_rings) break;
      vec2 q = p - vec2((h2(fk, 60.) - .5)*1.6*asp, (h2(fk, 61.) - .5)*1.6);
      float R = .15 + h2(fk, 62.)*.8, ang = atan(q.y, q.x);
      float arc = h2(fk, 63.) < .5 ? 1. : step(fract(ang/TAU + h2(fk, 64.) + cT*.15), .3 + .6*h2(fk, 65.));
      float dash = h2(fk, 66.) < .35 ? stripeOn(ang/TAU*60., .55, 60./(TAU*max(length(q), .05))) : 1.;
      lm = max(lm, lineOn(length(q) - R)*arc*dash);
    }
    // a dashed frame (sometimes crossed corner to corner, like a placeholder box) and corner brackets
    vec2 fq = p - vec2((h2(70., 70.) - .5)*.8*asp, (h2(71., 71.) - .5)*.8);
    vec2 fh = vec2(.3 + .5*h2(72., 72.), .2 + .5*h2(73., 73.));
    lm = max(lm, lineOn(boxD(fq, fh))*stripeOn((fq.x + fq.y)*24., .6, 34.));
    if(h2(76., 76.) < .5 && abs(fq.x) < fh.x && abs(fq.y) < fh.y)
      lm = max(lm, lineOn((abs(fq.x)*fh.y - abs(fq.y)*fh.x)/length(fh)));
    vec2 bh = vec2(asp, 1.)*.86, bq = abs(p);
    float corner = step(bh.x - .14, bq.x) + step(bh.y - .14, bq.y);
    lm = max(lm, lineOn(boxD(p, bh))*step(1.5, corner));
    // crosshair lines through a point
    vec2 cp = vec2((h2(74., 74.) - .5)*1.6*asp, (h2(75., 75.) - .5)*1.6);
    lm = max(lm, max(lineOn(p.y - cp.y)*step(abs(p.x - cp.x), .5), lineOn(p.x - cp.x)*step(abs(p.y - cp.y), .35)));
    // circuit traces: a run, a bend (square or 45 degrees) and another run, drawn on through the cut, dot at the start and a ring at the end
    float grow = smoothstep(0., .35, cT);
    for(int k = 0; k < 10; k++){
      float fk = float(k); if(fk >= u_traces) break;
      float id = 900. + fk, L1 = (h2(id, 4.) - .5)*1.2*grow, L2 = (h2(id, 5.) - .5)*.8*grow;
      vec2 a = vec2((h2(id, 2.) - .5)*1.9*asp, (h2(id, 3.) - .5)*1.9);
      vec2 b = a + vec2(L1, 0.), c2 = b + (h2(id, 6.) < .5 ? vec2(sign(L1)*abs(L2), L2) : vec2(0., L2)), d2 = c2 + vec2(L1*.5, 0.);
      lm = max(lm, lineOn(min(min(segD(p, a, b), segD(p, b, c2)), segD(p, c2, d2))));
      lm = max(lm, max(lineOn(length(p - d2) - .018), fillIn(length(p - a) - .008)));
    }
    // shape icons: a 2 x 3 block of circles, squares and play triangles near a corner
    if(u_icons > .5){
      float s = .045, pitch = s*2.5;
      vec2 q = p - vec2((h2(95., 95.) < .5 ? -1. : 1.)*(asp - .32), (h2(96., 96.) < .5 ? -1. : 1.)*.58);
      vec2 cell = floor(q/pitch + vec2(1., 1.5));
      if(cell.x >= 0. && cell.x < 2. && cell.y >= 0. && cell.y < 3.){
        vec2 f = q - (cell - vec2(1., 1.5) + .5)*pitch;
        float kind = floor(hash12(cell + cS)*3.);
        lm = max(lm, fillIn(kind < 1. ? length(f) - s*.85 : kind < 2. ? boxD(f, vec2(s*.75)) : triD(vec2(-f.y, f.x), s*.8)));
      }
    }
    // dot grids, some drawn as plus signs
    for(int k = 0; k < 3; k++){
      float fk = float(k); if(fk >= u_dots) break;
      vec2 q = p - vec2((h2(fk, 80.) - .5)*1.6*asp, (h2(fk, 81.) - .5)*1.6);
      vec2 gh = vec2(.1 + .2*h2(fk, 82.), .06 + .15*h2(fk, 83.));
      if(abs(q.x) < gh.x && abs(q.y) < gh.y){
        vec2 g = (fract(q/.045) - .5)*.045;
        float d = h2(fk, 84.) < .5 ? length(g) - .009 : min(boxD(g, vec2(.012, .002)), boxD(g, vec2(.002, .012)));
        col = mix(col, lc, fillIn(d));
      }
    }
    col = mix(col, lc, lm);
  }
  if(u_flash > .5 && cT < .07) col = 1. - col;
  return col;
}`
},sigil: {
  name:'Sigil bloom', kind:'2d', group:'graphic', bg:true, bgPaper:true,
  params:[
    ['layout','Layout: emblem · pair · stack · star · totem',0,4,1,0,I], ['copies','Copies (stack rows, star arms, totem tiers)',2,8,1,5,I], ['gap','Pair gap',0,1.5,.01,.55], ['size','Size',.2,1.6,.01,.85],
    ['tierGap','Totem tier spacing (under 1 overlaps)',.6,1.6,.01,1], ['taper','Totem taper (+ tiers grow down)',-1,1,.01,.35], ['roles','Totem tier roles (wings on top, roots at the base)',0,1,1,1,B],
    ['spineLen','Spine length',0,1.2,.01,.85], ['spineW','Spine width',0,.25,.005,.06],
    ['blades','Blades',0,16,1,7,I], ['bladeLen','Blade length',.1,1.4,.01,.6], ['bladeW','Blade width',.01,.3,.005,.09],
    ['bladeAngle','Blade angle',-1.4,1.4,.01,.35], ['spread','Angle spread',0,1.5,.01,.6], ['bend','Blade curl',-1,1,.01,.35],
    ['barbs','Serration',0,1,.01,.35], ['barbFreq','Serration teeth',2,24,.5,6],
    ['melt','Melt',0,.4,.005,.07], ['meltScale','Melt scale',.5,10,.1,3], ['holes','Holes',0,1,.01,.3], ['blot','Ink blot',0,1,.01,0],
    ['splatter','Droplets',0,40,1,8,I], ['tendrils','Tendrils',0,12,1,3,I], ['echo','Echo outlines',0,10,1,0,I], ['echoGap','Echo spacing',.01,.15,.002,.035], ['lineW','Line width',.002,.03,.0005,.006],
    ['evolve','Evolve cycles / loop',0,4,1,1,I], ['sway','Blade sway',0,1,.01,.3], ['bloom','Bloom pulse',0,1,.01,.2], ['spin','Spin turns / loop',-2,2,1,0,I],
    ['shade','Shading: flat · chrome · stipple',0,2,1,0,I], ['bevel','Bevel width',.01,.3,.005,.08], ['tone','Shading range (palette)',0,1,.01,.5],
    ['inkPos','Ink colour (palette pos)',0,1,.005,0], ['paperPos','Paper colour (palette pos)',0,1,.005,.5], ['invert','Swap ink and paper',0,1,1,0,B],
  ],
  groups:{melt:'Glow & effects', meltScale:'Glow & effects', holes:'Glow & effects', blot:'Glow & effects', splatter:'Glow & effects', tendrils:'Glow & effects',
    echo:'Glow & effects', echoGap:'Glow & effects', lineW:'Glow & effects', bevel:'Colour & shading'},
  glsl: `
// Sigil bloom: a procedurally grown neo-tribal glyph. A tapered spine carries serrated, curling blades,
// mirrored left/right (or not, for the pair and stack layouts), and the whole plane is warped by looping
// noise so the edges melt like ink. Holes open in the thick parts, an optional Rorschach blot swells
// around the spine, droplets and thin tendrils scatter round it, and echo outlines ring it.
// Layouts: one emblem, a mirrored pair facing each other, a specimen sheet of variants in rows, a star,
// or a totem: mirrored tiers stacked down one shared spine, each tier its own variant.
// Rendered flat (ink on paper), as chrome (a bevelled height from the distance, reflecting a horizon)
// or stippled (dots thinning toward the light). Noise moves round a closed path, so the loop is seamless.
float gS;   // seed of the copy being drawn
float gAng = 0., gLen = 1.;   // the copy's blade angle offset and length scale (a totem's tier roles)
float sh(float a, float b){ return hash12(vec2(a + gS*3.17, b - gS*1.91)); }
float sfbm(vec2 q, float salt){
  float ev = floor(u_evolve + .5);
  vec3 x = vec3(q, 0.) + vec3(cos(T*ev), sin(T*ev), cos(T*ev + 1.3)*.7)*.9 + vec3(salt*7.1, salt*3.3, gS*1.7);
  return (.5*vnoise3(x) + .25*vnoise3(x*2.03 + 5.2) + .125*vnoise3(x*4.01 + 9.7))/.875;
}
// one blade from the origin along +x: a leaf profile with a sharp tip, curled, with saw teeth leaning back
float blade(vec2 q, float L, float W, float bend){
  float t = clamp(q.x/max(L, .001), 0., 1.);
  float v = q.y - bend*L*t*t;
  float prof = W*(sin(PI*pow(t, .6)) + .3*(1. - t));
  prof *= 1. + u_barbs*(fract(t*u_barbFreq + (v > 0. ? 0. : .5))*1.3 - .45);
  return max(abs(v) - prof, max(-q.x, q.x - L));
}
float sLine;   // distance to the thin strokes (tendrils), filled alongside the glyph
float glyph(vec2 q, bool mir){
  vec2 m = mir ? vec2(abs(q.x), q.y) : q;
  m += u_melt*(vec2(sfbm(m*u_meltScale, 1.), sfbm(m*u_meltScale, 2.)) - .5)*2.;
  float L = u_spineLen;
  float y = clamp(m.y, -L, L);
  float d = length(m - vec2(0., y)) - u_spineW*(1. - .6*abs(y)/max(L, .001));
  for(int i = 0; i < 16; i++){
    float fi = float(i); if(fi >= u_blades) break;
    float y0 = mix(-L, L, (fi + .5)/u_blades) + (sh(fi, 1.) - .5)*L/u_blades;
    float a = u_bladeAngle + gAng + (sh(fi, 2.) - .5)*u_spread*2. + u_sway*.35*sin(T + fi*1.7 + sh(fi, 3.)*TAU);
    float len = u_bladeLen*gLen*(.45 + .55*sh(fi, 4.))*(1. - u_bloom*.5*(.5 + .5*cos(T + fi*.6)));
    float side = mir ? 1. : (sh(fi, 7.) < .5 ? 1. : -1.);
    vec2 r = m - vec2(0., y0); r.x *= side;
    vec2 bq = (r - vec2(u_spineW*.4, 0.))*rot(-a);
    d = smin(d, blade(bq, len, u_bladeW*(.6 + .4*sh(fi, 5.)), u_bend*(sh(fi, 6.) < .5 ? 1. : -1.)), .025);
  }
  // Rorschach blot swelling round the spine
  if(u_blot > 0.){
    float bn = sfbm(m*vec2(1.6, 1.1)*u_meltScale*.5, 4.);
    d = smin(d, (.35 + length(m*vec2(1.2, .8))*.45 - bn*u_blot*1.2)*1.2, .03);   // steep enough to keep a crisp edge
  }
  // holes in the thick parts, kept away from the edge so the outline stays whole
  if(u_holes > 0.){
    float hd = ((.75 - u_holes*.35) - sfbm(m*u_meltScale*1.7, 3.))*.6 + smoothstep(-.07, -.015, d);
    d = max(d, -hd);
  }
  // droplets flung round the glyph
  for(int i = 0; i < 40; i++){
    float fi = float(i); if(fi >= u_splatter) break;
    float a = sh(fi, 20.)*TAU, rr = .35 + 1.1*sh(fi, 21.);
    vec2 c = vec2(cos(a), sin(a))*rr*vec2(.8, 1.1)*(1. + .04*sin(T + fi));
    d = min(d, length(m - c) - (.008 + .04*sh(fi, 22.)*sh(fi, 22.)));
  }
  // tendrils: thin arcs looping round it
  sLine = 1e3;
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= u_tendrils) break;
    vec2 c = vec2((sh(fi, 30.) - .5)*1.4, (sh(fi, 31.) - .5)*1.8);
    float R = .15 + .5*sh(fi, 32.), an = atan(m.y - c.y, m.x - c.x);
    float arc = step(fract(an/TAU + sh(fi, 33.) + .05*sin(T + fi)), .25 + .5*sh(fi, 34.));
    sLine = min(sLine, abs(length((m - c)*vec2(1., .6 + .5*sh(fi, 35.))) - R) + (1. - arc)*1e3);
  }
  return d;
}
// Totem: n mirrored tiers stacked top to bottom down one shared spine. Tier i (0 at the top) is drawn at
// scale w_i, which the taper grows or shrinks down the stack, as its own variant (seed i + 1, as a stack
// row), and with tier roles the top tier's blades sweep up into wings and the base's droop into roots.
// A tier reaches about H = .8*spine length + .35 above and below its centre in its own scale (short spines
// pack tighter, so the tiers grow wider), tiers sit (w_i + w_i+1)*H*spacing apart, and the whole totem is
// fitted to the frame height by Size. Each pixel draws every tier whose blades, droplets, tendrils and
// echoes can reach it (so overlapping tiers merge with no cut edges); distances come back in totem units (tU, screen units over this) so bevels, echoes and
// line widths match from tier to tier.
float tU;
float tierW(float fi, float n){ return exp(u_taper*((n > 1. ? fi/(n - 1.) : .5) - .5)*1.6); }
float tierD(vec2 P, float fi, float n, float c, float w){
  gS = fi + 1.;
  bool r = u_roles > .5 && n > 1.;
  gAng = r ? (fi < .5 ? .5 : fi > n - 1.5 ? -.6 : 0.) : 0.;
  gLen = r ? (fi < .5 ? 1.2 : fi > n - 1.5 ? 1.1 : 1.) : 1.;
  float d = glyph((P - vec2(0., c))/w, true)*w;
  sLine *= w;
  return d;
}
float totem(vec2 p, float n){
  float H = .8*u_spineLen + .35, gp = u_tierGap*H, E = (tierW(0., n) + tierW(n - 1., n))*H;
  for(int i = 0; i < 7; i++){ float fi = float(i); if(fi >= n - 1.) break; E += (tierW(fi, n) + tierW(fi + 1., n))*gp; }
  tU = 2.*u_size/E;
  vec2 P = p/tU;   // totem units: the top tier's top edge is at E/2
  // how far above or below its centre a tier can draw, in its own scale: the spine and blades (top and
  // base blades grow 1.2x with roles, curl sideways by up to bend x length, and are up to 2.5x their
  // width thick), the ink blot, droplets out to 1.71, tendril arcs out to 2, the melt and the echoes
  float reach = max(max(u_spineLen + u_spineW + 1.2*u_bladeLen*(1. + abs(u_bend)) + 2.5*u_bladeW, u_blot > 0. ? (1.2*u_blot - .35)/.36 : 0.),
                    max(u_splatter > 0. ? 1.72 : 0., u_tendrils > 0. ? 2.05 : 0.))
              + 2.*u_melt + (u_echo > 0. ? u_echoGap*(u_echo + .5) : 0.) + .05;
  float c = E*.5 - tierW(0., n)*H, cTop = c, d = 1e3, sl = 1e3;
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= n) break;
    float w = tierW(fi, n);
    if(fi > 0.) c -= (tierW(fi - 1., n) + w)*gp;
    if(abs(P.y - c) < reach*w){ d = min(d, tierD(P, fi, n, c, w)); sl = min(sl, sLine); }
  }
  float cBot = c;
  sLine = sl; gS = 0.; gAng = 0.; gLen = 1.;
  // the shared spine, from the top tier's spine tip to the base's, melting with the tiers
  float L = u_spineLen, wT = tierW(0., n), wB = tierW(n - 1., n), yT = cTop + wT*L, yB = cBot - wB*L;
  vec2 m = P; m.x += u_melt*(sfbm(P*u_meltScale, 1.) - .5)*2.;
  float t = clamp((yT - m.y)/max(yT - yB, .001), 0., 1.);
  float sp = length(m - vec2(0., clamp(m.y, yB, yT))) - u_spineW*mix(wT, wB, t)*.7;
  return smin(d, sp, .02);
}
vec3 image(vec2 p){
  p *= rot(T*floor(u_spin + .5));
  float n = max(1., floor(u_copies + .5)), lay = floor(u_layout + .5), sz = u_size;
  vec2 q = p/sz; bool mir = true; gS = 0.;
  // edges are smoothed over a pixel measured here, once: the distances jump where an arc starts or a
  // saw tooth steps, and fwidth() of them there would smear a hairline across the frame
  float px = length(fwidth(q))*.6;
  if(lay == 1.){ q.x = abs(p.x)/sz - u_gap; mir = false; }   // a pair facing each other
  else if(lay == 2.){                                        // specimen sheet: one variant per row, lying sideways
    float h = 2./n, row = clamp(floor((p.y + 1.)/h), 0., n - 1.);
    q = vec2(p.y + 1. - (row + .5)*h, p.x)/(sz*h*.5); mir = false; gS = row + 1.;
  } else if(lay == 3.){                                      // star: one mirrored arm per sector, rooted at the centre
    float sec = TAU/n, an = abs(mod(atan(q.x, q.y) + sec*.5, sec) - sec*.5);
    q = length(q)*vec2(sin(an), cos(an)) - vec2(0., u_spineLen*.85);
  }
  float d, aa = px*(lay == 2. ? n : 1.);   // stack rows are drawn n times larger
  if(lay == 4.){ d = totem(p, n); aa = px*sz/tU; }   // the totem works in its own units (px is measured in p/sz)
  else d = glyph(q, mir);
  float aaL = aa;
  vec3 paper = pal(u_paperPos + uPhase*uPalCycles), inkC = pal(u_inkPos + uPhase*uPalCycles);
  if(u_invert > .5){ vec3 t = paper; paper = inkC; inkC = t; }
  vec4 ground = vec4(uTransp > .5 ? vec3(uMatte) : paper, 1.);   // transparent background: how much of it shows gives the alpha
  float ink = 1. - smoothstep(-aa, aa, d);
  float ln = 1. - smoothstep(u_lineW - aaL, u_lineW + aaL, sLine);
  if(u_echo > 0.){
    float e = d - u_echoGap*floor(d/u_echoGap + .5);
    ln = max(ln, (1. - smoothstep(u_lineW*.6 - aa, u_lineW*.6 + aa, abs(e)))*step(u_echoGap*.5, d)*step(d, u_echoGap*(u_echo + .5)));
  }
  vec4 fillC = vec4(inkC, 0.);
  float shd = floor(u_shade + .5);
  if(shd > 0.){
    vec2 g = vec2(dFdx(d), dFdy(d));
    vec2 n2 = g/max(length(g), 1e-6);                      // outward in the plane
    float t = clamp(-d/u_bevel, 0., 1.);
    vec3 nn = normalize(vec3(n2*2.2*(1. - t), 1.));         // a rounded bevel: steep at the edge, flat inside
    if(shd == 1.){
      vec3 r = reflect(vec3(0., 0., -1.), nn);
      float e = .5 + .5*r.y + .12*sin(r.x*5. + T);
      e = mix(e, step(.52, e)*.85 + .08, .6);                // a hard horizon line, as on polished metal
      e += .5*pow(max(dot(r, normalize(vec3(-.45, .6, .65))), 0.), 30.);
      fillC.rgb = pal(u_inkPos + clamp(e, 0., 1.)*u_tone + uPhase*uPalCycles);
      if(u_invert > .5) fillC.rgb = mix(inkC, pal(u_inkPos + uPhase*uPalCycles), clamp(e, 0., 1.));
    } else {
      float lit = clamp(dot(nn, normalize(vec3(-.5, .55, .65)))*1.15 - .1, 0., 1.);
      float dots = hash12(floor(p*uRes.y*.5));
      fillC = bgOver(inkC, ground, step(dots, lit*lit*.9));      // fewer dots where the light falls (see-through when transparent)
    }
  }
  return bgDone(bgOver(bgOver(ground, fillC, ink), inkC, ln*(1. - ink)));
}`
},glyphSynth: {
  name:'Glyph synthesis', kind:'2d', group:'graphic', bg:true, bgPaper:true,
  params:[
    ['layout','Layout: single · grid · rows · close-up',0,3,1,1,I], ['cols','Columns',1,6,1,3,I], ['rows','Rows',1,8,1,3,I], ['size','Glyph size',.3,1.6,.01,1],
    ['automata','Automata generator',0,1,1,0,B],
    ['modules','Modules',2,14,1,8,I], ['reach','Module reach',.3,1.4,.01,.95], ['width','Module width',.02,.3,.005,.14],
    ['cluster','Axis clustering',0,1,.01,.35], ['angle','Axis angle',-1.6,1.6,.01,.6],
    ['core','Core size',.05,.5,.005,.2], ['holes','Core holes',0,1,.01,.5], ['jag','Ragged edges',0,1,.01,.4],
    ['cell','Automata cell size',.015,.1,.001,.04], ['traces','Automata traces',0,10,1,5,I], ['lineW','Trace width',.004,.04,.001,.012],
    ['cuts','Re-syntheses / loop',1,16,1,4,I], ['morph','Morph time (share of each)',0,1,.01,.5], ['sway','Module sway',0,1,.01,.25],
    ['style','Render: solid · pixel grid · contours',0,2,1,0,I], ['pix','Pixel grid size',.006,.05,.001,.014], ['contours','Contour lines',1,12,1,5,I], ['contourGap','Contour spacing',.004,.04,.001,.012],
    ['shadow','Drop shadow offset',0,.12,.002,.025], ['shadowAng','Drop shadow direction',-3.14,3.14,.01,-.8],
    ['labels','Specimen labels',0,1,1,1,B], ['boxes','Bounding boxes',0,1,1,0,B], ['cross','Centre crosshairs',0,1,1,0,B], ['network','Network lines',0,1,1,0,B],
    ['inkPos','Ink colour (palette pos)',0,1,.005,0], ['paperPos','Paper colour (palette pos)',0,1,.005,.5], ['shadowPos','Shadow colour (palette pos)',0,1,.005,.25], ['invert','Swap ink and paper',0,1,1,0,B],
  ],
  groups:{cuts:'Animation', morph:'Animation', cell:'Shape', traces:'Shape', lineW:'Shape', style:'Glow & effects', pix:'Glow & effects', contours:'Glow & effects', contourGap:'Glow & effects',
    shadow:'Glow & effects', shadowAng:'Glow & effects', labels:'Glow & effects', boxes:'Glow & effects', cross:'Glow & effects', network:'Glow & effects'},
  glsl: `
// Glyph synthesis: glyphs assembled from a small alphabet of modules (quills, chopped struts, jointed
// limbs and forks) radiating from a knotted, holed core, then re-synthesised a whole number of times per
// loop: each new combination grows out of the last by blending the two distance fields. Shown as one
// glyph, a labelled specimen grid, rows of glyph "text" or an extreme close-up, rendered solid, as a
// pixel grid or as contour lines, with a drop shadow. The automata generator swaps the modules for
// mirrored pixel-cell blobs with circuit traces ending in rings and dots, dissolving cell by cell.
// Edges are smoothed over a pixel measured once at the top (px); the distances are scaled back to
// screen units by sceneD, so one width works for every layout.
float gSeed, gC, gCn, gEase, px;
float gh(float a, float b){ return hash12(vec2(a + gSeed*3.71, b - gSeed*2.13)); }
float boxD(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba*h); }
float tseg(vec2 p, vec2 a, vec2 b, float r1, float r2){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h) - mix(r1, r2, h); }
float bladeGlyph(vec2 q){
  float ev = cos(T)*.3, ev2 = sin(T)*.3;
  q += u_jag*.06*(vec2(vnoise3(vec3(q*4., gSeed + ev)), vnoise3(vec3(q*4. + 7., gSeed + ev2))) - .5);
  float d = 1e3, r0 = u_core*.3;
  for(int k = 0; k < 4; k++){   // the knotted core
    float fk = float(k);
    d = smin(d, length(q - (vec2(gh(fk, 1.), gh(fk, 2.)) - .5)*u_core*1.2) - u_core*(.35 + .4*gh(fk, 3.)), .04);
  }
  for(int i = 0; i < 14; i++){
    float fi = float(i); if(fi >= u_modules) break;
    float ax = floor(gh(fi, 11.)*4.)*PI*.5 + u_angle + (gh(fi, 12.) - .5)*.5;
    float a = mix(gh(fi, 10.)*TAU, ax, u_cluster) + u_sway*.15*sin(T + fi*2.1);
    float L = u_reach*mix(.25, 1., pow(gh(fi, 13.), .6)), W = u_width*mix(.5, 1.4, gh(fi, 14.));
    vec2 r = q*rot(a);   // x runs out along the module
    float ty = floor(gh(fi, 15.)*4.), m;
    if(ty < 1.){          // quill: swells, then tapers to a point
      m = min(tseg(r, vec2(r0, 0.), vec2(r0 + L*.3, 0.), W*.5, W), tseg(r, vec2(r0 + L*.3, 0.), vec2(r0 + L, (gh(fi, 16.) - .5)*W*2.), W, 0.));
    } else if(ty < 2.){   // strut: a slab with a chopped, slanted end
      float t = clamp((r.x - r0)/L, 0., 1.);
      m = max(max(abs(r.y) - W*.55*(1. - .3*t), r0 - r.x), r.x - r0 - L + r.y*(gh(fi, 16.) - .5)*3.);
    } else if(ty < 3.){   // jointed limb
      vec2 J = vec2(r0 + L*.5, 0.); float ba = (gh(fi, 16.) - .5)*1.6;
      m = min(tseg(r, vec2(r0, 0.), J, W*.7, W*.55), tseg(r, J, J + vec2(cos(ba), sin(ba))*L*.55, W*.6, 0.));
    } else {              // fork: splits into two prongs
      vec2 F = vec2(r0 + L*.55, 0.);
      m = min(tseg(r, vec2(r0, 0.), F, W*.8, W*.6), min(tseg(r, F, F + vec2(.921, .389)*L*.45, W*.5, 0.), tseg(r, F, F + vec2(.939, -.343)*L*.38, W*.45, 0.)));
    }
    d = smin(d, m, .02);
  }
  if(u_holes > 0.){   // holes punched through the core
    float hf = (1. - u_holes*.45 - vnoise3(vec3(q*9., gSeed*1.3 + ev)))*.15 + max(length(q) - u_core*1.3, 0.);
    d = max(d, -hf);
  }
  return d + u_jag*.012*(vnoise3(vec3(q*40., gSeed)) - .5);
}
// mirrored pixel-cell blobs with circuit traces; each cell takes the next combination's seed once the dissolve reaches it
float automataD(vec2 q, float sA, float sB){
  vec2 m = vec2(abs(q.x), q.y);
  float g = u_cell; vec2 c = floor(m/g), cq = (c + .5)*g;
  gSeed = gEase > 0. && hash12(c + sA) < gEase ? sB : sA;
  float n = vnoise3(vec3(c*.45 + vec2(cos(T), sin(T))*.6, gSeed*5.));
  float e = max(1. - length((cq - vec2(.42, .62))/vec2(.38, .3)), 1. - length((cq - vec2(.3, -.78))/vec2(.16, .12)));
  float d = n*.9 + e*.9 - .55 > 0. ? boxD(m - cq, vec2(g*.5)) : 1e3;
  float lw = u_lineW*.5;
  for(int k = 0; k < 10; k++){
    float fk = float(k); if(fk >= u_traces) break;
    vec2 A = vec2(.12 + .5*gh(fk, 40.), .4 - .1*gh(fk, 41.)), B = A - vec2(0., .15 + .35*gh(fk, 42.));
    float dx = (gh(fk, 43.) - .5)*.3;
    vec2 C = B + vec2(dx, -abs(dx)), D = C - vec2(0., .1 + .3*gh(fk, 44.));
    float R = .022 + .02*gh(fk, 46.);
    float end = gh(fk, 45.) < .5 ? abs(length(m - D) - R) - lw : length(m - D) - R;
    d = min(d, min(min(min(segD(m, A, B), segD(m, B, C)), segD(m, C, D)) - lw, end));
    if(fk < u_traces/3.){   // a horizontal spine off the centre line, with a dot on the end
      float y = (gh(fk, 50.) - .5)*.6, Lh = .15 + .2*gh(fk, 51.);
      d = min(d, min(segD(m, vec2(0., y), vec2(Lh, y)) - lw*1.3, length(m - vec2(Lh, y)) - .02));
    }
  }
  return d;
}
float glyphD(vec2 q, float base){
  float sA = base*17.3 + gC*3.1, sB = base*17.3 + gCn*3.1;
  if(u_automata > .5) return automataD(q, sA, sB);
  // blending two distance fields erodes thin parts half way, so swell the blend by the same amount
  float d = 0.;
  for(int i = LOOP0; i < 2; i++){
    if(i == 1 && gEase <= 0.) break;
    gSeed = i == 0 ? sA : sB; float g = bladeGlyph(q);
    d = i == 0 ? g : mix(d, g, gEase) - .17*u_width*sin(PI*gEase);
  }
  return d;
}
// the layout: distance to the nearest glyph, in screen units
float sceneD(vec2 p){
  float lay = floor(u_layout + .5), asp = uRes.x/uRes.y;
  float cols = max(1., floor(u_cols + .5)), rows = max(1., floor(u_rows + .5));
  vec2 cs = vec2(2.*asp/cols, 2./rows), id = clamp(floor((p + vec2(asp, 1.))/cs), vec2(0.), vec2(cols - 1., rows - 1.));
  // where the glyph sits, its scale and its seed; one glyph unless the layout is rows
  vec2 at = vec2(0.), sc = vec2(u_size*.5); float base = 1.; bool row = lay == 2.;
  if(lay == 1. || row){
    at = (id + .5)*cs - vec2(asp, 1.); base = 1. + id.x + id.y*cols;
    sc = row ? vec2(cs.x*.62, cs.y*.36)*u_size : vec2(min(cs.x, cs.y)*.5*u_size);
  } else if(lay == 3.){   // close-up: a crop out along the modules, moving to a new spot with each re-synthesis
    float oa = hash12(vec2(gC, 5.3))*TAU, ob = hash12(vec2(gCn, 5.3))*TAU;
    sc = vec2(u_size*2.6); at = -mix(vec2(cos(oa), sin(oa)), vec2(cos(ob), sin(ob)), gEase)*.42*u_reach*sc;
  }
  float d = 1e3;
  for(int i = LOOP0; i < 3; i++){   // rows of glyph text: squashed glyphs that overlap their neighbours
    float k = row ? float(i - 1) : 0., x = id.x + k;
    if(row && (x < 0. || x > cols - 1.)) continue;
    d = min(d, glyphD((p - at - vec2(k*cs.x, 0.))/sc, base + k)*min(sc.x, sc.y));
    if(!row) break;
  }
  return d;
}
float hair(float d, float w){ return 1. - smoothstep(w - px, w + px, abs(d)); }
// a specimen tag: an ink block with rows of tiny data bits
vec2 tagAt(vec2 p, vec2 tl, vec2 sz, float seed){
  vec2 t = vec2(p.x - tl.x, tl.y - p.y);
  if(t.x < 0. || t.y < 0. || t.x > sz.x || t.y > sz.y) return vec2(0.);
  float u = sz.y/7., tx = floor(t.x/u), ty = floor(t.y/u);
  float rowOn = ty == 1. || ty == 2. || ty == 4. || ty == 5. ? 1. : 0.;
  float bit = rowOn*step(1., tx)*step(tx, floor(sz.x/u) - 2.)*step(hash12(vec2(tx, floor(ty/3.) + seed*7.)), .6);
  return vec2(1., bit);
}
vec3 image(vec2 p){
  float asp = uRes.x/uRes.y, lay = floor(u_layout + .5);
  px = length(fwidth(p))*.6;
  float cuts = max(1., floor(u_cuts + .5)), cT = fract(uPhase*cuts);
  gC = floor(uPhase*cuts); gCn = mod(gC + 1., cuts);
  gEase = u_morph > .001 ? smoothstep(1. - u_morph, 1., cT) : 0.;
  vec3 paper = pal(u_paperPos + uPhase*uPalCycles), inkC = pal(u_inkPos + uPhase*uPalCycles), shd = pal(u_shadowPos + uPhase*uPalCycles);
  if(u_invert > .5){ vec3 t = paper; paper = inkC; inkC = t; }
  float shM = 0., inkM = 0., midM = 0., st = floor(u_style + .5), g = u_pix, d = 0.; vec2 pc = (floor(p/g) + .5)*g;
  for(int i = LOOP0; i < 2; i++){   // the shadow, then the glyphs: one call, so the shader holds one copy of them
    if(i == 0 && u_shadow <= 0.) continue;
    d = sceneD(i == 0 ? p - vec2(cos(u_shadowAng), sin(u_shadowAng))*u_shadow : st == 1. ? pc : p);
    if(i == 0) shM = 1. - smoothstep(-px, px, d);
  }
  if(st == 1.){   // pixel grid: one square per cell, grey inside, ink along the edge
    float dc = d, sq = 1. - smoothstep(-px, px, boxD(p - pc, vec2(g*.4))), inside = step(dc, 0.), edge = step(-g*1.6, dc);
    inkM = sq*inside*edge; midM = sq*inside*(1. - edge);
  } else {
    if(st == 2.){   // contour lines: the outline plus nested lines inside the thick parts
      float sp = u_contourGap, k = clamp(floor(-d/sp + .5), 0., floor(u_contours + .5) - 1.);
      inkM = hair(d + k*sp, max(px*1.2, .0018));
    } else inkM = 1. - smoothstep(-px, px, d);
  }
  // specimen furniture: network lines under the glyphs; boxes, tags and crosshairs over them
  float cols = max(1., floor(u_cols + .5)), rows = max(1., floor(u_rows + .5));
  vec2 cs = vec2(2.*asp/cols, 2./rows), id = clamp(floor((p + vec2(asp, 1.))/cs), vec2(0.), vec2(cols - 1., rows - 1.));
  vec2 ctr = (id + .5)*cs - vec2(asp, 1.), half_ = cs*.5;
  float netM = 0., boxM = 0., crossM = 0.; vec2 tag = vec2(0.);
  if(lay == 1.){
    if(u_network > .5){
      vec2 rx = vec2(cs.x, 0.), dy = vec2(0., cs.y);
      float nl = min(min(segD(p, ctr, ctr + rx*step(id.x, cols - 2.)), segD(p, ctr, ctr - rx*step(1., id.x))),
                     min(segD(p, ctr, ctr + dy*step(id.y, rows - 2.)), segD(p, ctr, ctr - dy*step(1., id.y))));
      vec2 cb = half_*vec2(.86, .84);   // and diagonals from each box's top-left corner to the next box's bottom-left
      if(id.x < cols - 1.) nl = min(nl, segD(p, ctr + vec2(-cb.x, cb.y), ctr + rx - cb));
      if(id.x > 0.) nl = min(nl, segD(p, ctr - rx + vec2(-cb.x, cb.y), ctr - cb));
      netM = hair(nl, px*.7)*.8;
    }
    if(u_boxes > .5) boxM = hair(boxD(p - ctr, half_*vec2(.86, .84)), px*.8);
    if(u_labels > .5) tag = tagAt(p, ctr + vec2(-half_.x*.92, half_.y*.95), cs*vec2(.24, .085), 1. + id.x + id.y*cols);
    if(u_cross > .5){
      vec2 l = p - ctr; float R = min(cs.x, cs.y)*.035;
      crossM = max(hair(length(l) - R, px*.8), max(hair(l.x, px*.7)*step(abs(l.y), R*2.2), hair(l.y, px*.7)*step(abs(l.x), R*2.2)));
    }
  } else if(lay == 2.){
    if(u_labels > .5) tag = tagAt(p, ctr + vec2(-half_.x*.96, half_.y*.96), vec2(cs.x*.16, cs.y*.12), 1. + id.x + id.y*cols);
  } else {
    if(u_labels > .5) tag = tagAt(p, vec2(-asp*.92, .94), vec2(.42, .1), 1.);
    if(u_cross > .5 && lay == 0.){ float R = .04; crossM = max(hair(length(p) - R, px*.8), max(hair(p.x, px*.7)*step(abs(p.y), R*2.5), hair(p.y, px*.7)*step(abs(p.x), R*2.5))); }
    if(u_boxes > .5) boxM = hair(boxD(p, vec2(asp*.9, .9)), px*.8);
  }
  vec4 col = bgOver(vec4(uTransp > .5 ? vec3(uMatte) : paper, 1.), inkC, netM);
  col = bgOver(col, shd, shM);
  col = bgOver(col, shd, midM);
  col = bgOver(col, inkC, inkM);
  vec3 over = mix(inkC, paper, inkM);   // furniture stays visible on top of the ink
  col = bgOver(col, over, max(boxM, crossM));
  col = bgOver(col, mix(inkC, paper, tag.y), tag.x);
  return bgDone(col);
}`
},gradField: {
  name:'Gradient field', kind:'2d', group:'layer',
  params:[
    ['shape','Shape: linear · radial · angular · diamond · noise · mesh · aurora',0,6,1,0,I],
    ['angle','Angle',-3.14,3.14,.01,.6], ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['scale','Scale (repeats; whole numbers for angular)',.1,8,.01,1], ['mirror','Mirror (ping-pong) instead of wrap',0,1,1,1,B],
    ['spiral','Spiral (arms on radial, twist on angular)',-6,6,1,0,I],
    ['bias','Bias (curve)',.2,5,.01,1], ['bands','Bands (0 = smooth)',0,24,1,0,I], ['offset','Colour offset (palette pos)',0,1,.005,0],
    ['flow','Flow cycles / loop',-8,8,1,1,I], ['spin','Spin turns / loop',-4,4,1,0,I],
    ['pulse','Pulse amount',0,1,.01,0], ['pulseCycles','Pulse cycles / loop',1,16,1,2,I],
    ['orbit','Centre orbit radius',0,1,.005,0], ['orbitCycles','Orbit cycles / loop',-4,4,1,1,I],
    ['warp','Warp amount',0,1,.005,0], ['warpScale','Warp scale',.2,8,.05,1.5], ['warpCycles','Warp evolve cycles / loop',0,4,1,1,I],
    ['falloff','Fade-out radius (0 = off)',0,3,.01,0], ['falloffSoft','Fade-out softness',.01,2,.01,.6], ['fade','Darken along the ramp',0,1,.01,0],
    ['dither','Dither (against banding)',0,1,.01,.5],
    ['spray','Spray speckle (airbrush)',0,1,.01,0], ['dot','Speckle dot size',.001,.03,.0005,.004], ['sprayCycles','Re-sprays / loop (0 = fixed)',0,24,1,0,I],
    ['floor','Floor below a horizon',0,1,1,0,B], ['horizon','Horizon height',-1,1,.005,-.45], ['horizonSoft','Horizon softness',0,.5,.005,.03], ['floorPos','Floor colour (palette pos)',0,1,.005,.75],
    ['halo','Halo',0,1,.01,0], ['haloX','Halo X',-1.5,1.5,.005,0], ['haloY','Halo Y',-1,1,.005,.15], ['haloSize','Halo size',.02,2,.005,.5], ['haloSoft','Halo softness',0,1,.01,.6],
    ['haloPos','Halo colour (palette pos)',0,1,.005,.5],
    ['meshPoints','Mesh points',4,9,1,6,I], ['meshSoft','Mesh blend softness',.05,1.5,.01,.35],
    ['meshMove','Mesh point travel',0,1,.01,.35], ['meshCycles','Mesh paths / loop',1,4,1,1,I],
    ['curtains','Aurora curtains',1,4,1,3,I], ['curtainHeight','Curtain height',.1,2,.01,.7],
    ['fold','Curtain folds',0,1,.01,.5], ['rays','Rays (vertical streaks)',0,1,.01,.6], ['evolve','Aurora change per loop',.1,3,.01,1],
  ],
  groups:{orbit:'Animation', bias:'Colour & shading', bands:'Colour & shading', falloff:'Glow & effects', falloffSoft:'Glow & effects', fade:'Glow & effects', dither:'Glow & effects',
    spray:'Glow & effects', dot:'Glow & effects', sprayCycles:'Animation', floor:'Wall', horizon:'Wall', horizonSoft:'Wall', floorPos:'Wall',
    halo:'Wall', haloX:'Wall', haloY:'Wall', haloSize:'Wall', haloSoft:'Wall', haloPos:'Wall',
    meshPoints:'Shape', meshSoft:'Shape', meshMove:'Animation', meshCycles:'Animation',
    curtains:'Shape', curtainHeight:'Shape', fold:'Shape', rays:'Shape', evolve:'Animation'},
  glsl: `
// Gradient field: a plain palette gradient, made to sit in a layer stack. A linear, radial, angular,
// diamond or noise ramp, wrapped or mirrored (ping-pong), curved by a bias and optionally cut into
// bands. Everything that moves turns a whole number of times per loop: the colours flow along the
// ramp, the field spins, pulses, warps and its centre orbits, so it loops seamlessly under any layer.
// For Screen / Add layers it can fade to black outside a radius or along the ramp; dither breaks up
// banding in slow ramps. Airbrush: spray speckle breaks the ramp's transitions into fine dots (each dot
// reads the ramp a little early or late), a halo is sprayed round a point and a floor meets the wall at
// a horizon, their edges speckled the same way. The dots stay put, or re-spray a whole number of times
// a loop.
// Mesh: a few palette-coloured points, each going round its own closed path (whole cycles a loop), their
// colours blended with soft Gaussian weights (normalised against the nearest, so it never divides by
// nothing); the softness runs from cell-like patches to one smooth wash. Flow turns every point through
// the palette. Aurora: curtains of light hanging from wavy lower edges, each fading upward, streaked with
// vertical rays and folded sideways; everything evolves on a circle in noise space, so it loops. The
// height up a curtain is the ramp (so bias, bands and spray work on it) and the light sits over black,
// for Screen or Add layers.
vec2 gfMeshPt(float i, float mc){
  vec3 h = hash33(vec3(i, 3.3, 9.1));
  float k1 = mc*(1. + floor(h.z*2.)), k2 = mc*(1. + floor(fract(h.z*7.31)*2.));   // whole cycles: a closed Lissajous path
  return (h.xy*2. - 1.)*vec2(1.25, .8) + u_meshMove*.6*vec2(cos(T*k1 + h.x*TAU), sin(T*k2 + h.y*TAU));
}
float gfFbm(vec3 x){ return (.5*vnoise3(x) + .25*vnoise3(x*2.03 + 5.2) + .125*vnoise3(x*4.01 + 9.7))/.875; }
vec3 image(vec2 p){
  float sh = floor(u_shape + .5), oc = floor(u_orbitCycles + .5);
  vec2 c = vec2(u_cx, u_cy) + u_orbit*vec2(cos(T*oc), sin(T*oc));
  vec2 q = p - c;
  if(u_warp > 0.){
    float ev = floor(u_warpCycles + .5);
    vec3 a = vec3(q*u_warpScale, 0.) + vec3(cos(T*ev), sin(T*ev), 0.)*.8;
    q += u_warp*(vec2(gfFbm(a), gfFbm(a + vec3(5.2, 1.3, 7.7))) - .5)*2.;
  }
  q *= rot(-(u_angle + T*floor(u_spin + .5)));
  float r = length(q), an = atan(q.y, q.x)/TAU, t, aI = 1.;
  vec3 mesh = vec3(0.);
  if(sh < .5) t = q.x*u_scale*.5;
  else if(sh < 1.5) t = r*u_scale + floor(u_spiral + .5)*an;
  else if(sh < 2.5) t = an*max(1., floor(u_scale + .5)) + floor(u_spiral + .5)*r*.5;   // whole repeats, so no seam
  else if(sh < 3.5) t = (abs(q.x) + abs(q.y))*u_scale;
  else if(sh < 4.5) t = gfFbm(vec3(q*u_scale*.8, 0.) + vec3(cos(T), sin(T), 0.)*.6)*2.;
  else if(sh < 5.5){                            // mesh: blend the points' colours
    float n = floor(u_meshPoints + .5), mc = floor(u_meshCycles + .5), ss = u_meshSoft*u_meshSoft, dmin = 1e9, ws = 0.;
    vec2 z = q*u_scale;
    for(int i = 0; i < 9; i++){ if(float(i) >= n) break; vec2 d = z - gfMeshPt(float(i), mc); dmin = min(dmin, dot(d, d)); }
    for(int i = 0; i < 9; i++){
      if(float(i) >= n) break;
      vec2 d = z - gfMeshPt(float(i), mc);
      float w = exp(-(dot(d, d) - dmin)/ss);   // the nearest point weighs 1, so the sum never vanishes
      mesh += w*pal(float(i)/n*uPalScale + u_offset + uPhase*(floor(u_flow + .5) + uPalCycles)); ws += w;
    }
    mesh /= ws; t = 0.;
  } else {                                      // aurora: curtains over black
    float nc = floor(u_curtains + .5), sI = 0., sT = 0., ev = u_evolve;
    for(int j = 0; j < 4; j++){
      if(float(j) >= nc) break;
      float fj = float(j), x = q.x*u_scale;
      float s = x + u_fold*1.2*(lnoise(x*.6 + fj*3.1, ev*.5, fj*1.3) - .5);   // folds: the curtain slides sideways along itself
      float edge = (fj - (nc - 1.)*.5)*.22 + .7*(lnoise(s*.9 + fj*7.7, ev, fj*2.9 + 4.) - .5) + .18*(lnoise(s*3.1 + fj*2.3, ev, fj*6.1 + 1.) - .5);
      float hgt = u_curtainHeight*(.6 + .8*lnoise(s*2.1 + fj, ev*.7, fj + 8.)), y = q.y - edge;
      float ray = lnoise(s*24. + fj*13., ev*1.5, fj*5.1), along = smoothstep(.2, .65, lnoise(s*.8 + fj*4.4, ev, fj*11.3));   // curtains fade in and out along their length
      float I = smoothstep(-.035, 0., y)*exp(-max(y, 0.)*2.5/max(hgt, .01))*mix(1., .1 + 2.6*ray*ray*ray, u_rays)*(.5 + .6*lnoise(s*2.7, ev, fj*9.))*along;
      sI += I; sT += I*clamp(y/max(hgt, .01), 0., .999);   // just under 1, so the ramp never wraps back to its first colour
    }
    t = sT/max(sI, 1e-4); aI = 1. - exp(-1.4*sI);   // the height up the curtains, and how much light
  }
  t *= 1. + u_pulse*.5*sin(T*floor(u_pulseCycles + .5));
  bool mir = u_mirror > .5;
  t += uPhase*floor(u_flow + .5)*(mir ? 2. : 1.);   // ping-pong repeats every 2, so flow by twice as much
  float f = mir ? abs(fract(t*.5)*2. - 1.) : fract(t);
  f = pow(f, u_bias);
  float sc = floor(u_sprayCycles + .5), salt = sc > 0. ? mod(floor(uPhase*sc), sc) : 0.;
  vec2 dc = floor(p/u_dot) + salt*vec2(17.3, 5.9);                 // the dot a pixel is in
  float spk = min(u_spray*2., 1.);                                  // how far the halo and horizon edges break into dots
  f = clamp(f + (hash12(dc) - .5)*u_spray*.35, 0., 1.);
  float nb = floor(u_bands + .5);
  if(nb > 0.) f = min(floor(f*nb)/max(nb - 1., 1.), 1.);   // n flat bands, first to last colour
  bool msh = sh > 4.5 && sh < 5.5;
  vec3 col = msh ? mesh : pal(f*uPalScale + u_offset + uPhase*uPalCycles);
  col *= mix(1., msh ? 1. : f, u_fade)*aI;
  if(u_falloff > 0.) col *= 1. - smoothstep(u_falloff, u_falloff + u_falloffSoft, length(p - c));
  if(u_floor > .5){
    float fl = smoothstep(-u_horizonSoft - 1e-4, u_horizonSoft + 1e-4, u_horizon - p.y);
    fl = mix(fl, float(hash12(dc + 31.7) < fl), spk);   // < not step(): a hash of exactly 0 mustn't light a dot
    col = mix(col, pal(u_floorPos + uPhase*uPalCycles), fl);
  }
  if(u_halo > 0.){
    float g = 1. - smoothstep(u_haloSize*(1. - u_haloSoft) - 1e-4, u_haloSize, length(p - vec2(u_haloX, u_haloY)));
    g = mix(g, float(hash12(dc + 63.1) < g), spk);
    col = mix(col, pal(u_haloPos + uPhase*uPalCycles), g*u_halo);
  }
  return col + (hash12(floor(p*uRes.y*.5) + fract(uPhase)*61.) - .5)*u_dither*(3./255.);
}`
},
shape: {
  name:'Shape', kind:'2d', group:'layer', bg:true,
  params:[
    ['shape','Shape: circle · ring · polygon · star · line · cross · rounded square',0,6,1,0,I],
    ['sides','Sides / star points',3,12,1,5,I], ['size','Size',.02,1.5,.005,.35],
    ['inner','Star inner radius',.1,1,.005,.45], ['thick','Thickness (ring, line, cross)',.005,.5,.001,.08],
    ['round','Corner rounding',0,1,.01,.15], ['angle','Angle',-3.14,3.14,.01,0],
    ['outline','Outline instead of fill',0,1,1,0,B], ['width','Outline width',.002,.2,.001,.02],
    ['soft','Soft edge',0,.3,.002,0], ['glow','Glow amount',0,2,.01,0], ['glowSize','Glow size',.01,1,.005,.15],
    ['repeat','Repeat: single · grid · radial',0,2,1,0,I],
    ['cols','Grid columns',1,8,1,4,I], ['rows','Grid rows',1,8,1,3,I], ['spacing','Grid spacing',.05,2,.005,.5],
    ['count','Radial count',1,24,1,8,I], ['radius','Radial radius',0,1.5,.005,.6], ['face','Face outward (radial)',0,1,1,1,B],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['spin','Rotate turns / loop',-4,4,1,0,I], ['ringSpin','Radial ring turns / loop',-4,4,1,0,I],
    ['pulse','Pulse amount',0,1,.01,0], ['pulseCycles','Pulse cycles / loop',1,16,1,2,I],
    ['orbit','Orbit radius',0,1,.005,0], ['orbitCycles','Orbit cycles / loop',-4,4,1,1,I],
    ['stagger','Stagger across repeats',0,1,.01,0],
    ['colStep','Colour step per repeat (palette)',0,1,.005,.125], ['offset','Colour offset (palette pos)',0,1,.005,0],
  ],
  groups:{repeat:'Layout', cols:'Layout', rows:'Layout', spacing:'Layout', count:'Layout', radius:'Layout', face:'Layout', cx:'Layout', cy:'Layout',
    spin:'Animation', ringSpin:'Animation', pulse:'Animation', pulseCycles:'Animation', orbit:'Animation', orbitCycles:'Animation', stagger:'Animation',
    colStep:'Colour & shading', offset:'Colour & shading', soft:'Glow & effects', glow:'Glow & effects', glowSize:'Glow & effects'},
  glsl: `
// Shape: a plain shape source for layering, like the shape generators in VJ tools. A circle, ring,
// polygon, star, line, cross or rounded square, filled or outlined, with a soft edge and a glow,
// drawn once, in a grid or in a radial ring. Each repeat takes its colour from the palette by index.
// Everything that moves turns a whole number of times per loop: the shapes rotate, pulse and orbit,
// the radial ring turns, and Stagger delays those motions from one repeat to the next (a phase
// offset, so the loop stays seamless). The background is transparent by default.
// star (or polygon, k = cos(PI/n)): fold into one sector, then the distance to the edge from the
// outer vertex to the inner one; a vertex points up
float shpStar(vec2 p, float r, float n, float k){
  float an = PI/n;
  float b = mod(atan(p.x, p.y) + an, 2.*an) - an;
  p = length(p)*vec2(cos(b), abs(sin(b)));
  vec2 A = vec2(r, 0.), e = k*r*vec2(cos(an), sin(an)) - A, w = p - A;
  float h = clamp(dot(w, e)/dot(e, e), 0., 1.);
  return length(w - e*h)*(e.x*w.y - e.y*w.x > 0. ? -1. : 1.);
}
float shpBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float shpDist(vec2 p, float sh, float s){
  float rr = u_round*s*.5, th = u_thick*.5, n = floor(u_sides + .5);
  if(sh < .5) return length(p) - s;
  if(sh < 1.5) return abs(length(p) - s) - th;
  if(sh < 2.5) return shpStar(p, s - rr, n, cos(PI/n)) - rr;
  if(sh < 3.5) return shpStar(p, s - rr, n, u_inner) - rr*.5;
  if(sh < 4.5) return length(vec2(p.x - clamp(p.x, -s, s), p.y)) - th;
  if(sh < 5.5){ float r = min(rr, th); return min(shpBox(p, vec2(s, th) - r), shpBox(p, vec2(th, s) - r)) - r; }
  float r = min(u_round, 1.)*s; return shpBox(p, vec2(s - r)) - r;
}
vec3 image(vec2 p){
  float sh = floor(u_shape + .5), rep = floor(u_repeat + .5);
  float cols = floor(u_cols + .5), rows = floor(u_rows + .5), cnt = floor(u_count + .5);
  float N = rep < .5 ? 1. : rep < 1.5 ? cols*rows : cnt;
  float spin = floor(u_spin + .5), pc = floor(u_pulseCycles + .5), oc = floor(u_orbitCycles + .5);
  float px = length(fwidth(p))*.7 + 1e-5;
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 glow = vec3(0.);
  p -= vec2(u_cx, u_cy);
  for(int j = 0; j < 64; j++){
    float i = float(j);
    if(i >= N) break;
    float o = u_stagger*TAU*i/N;              // this repeat's delay, as a phase
    vec2 c = vec2(0.);
    float a = u_angle + T*spin + (spin != 0. ? o*sign(spin) : 0.);
    if(rep > .5 && rep < 1.5){
      float ix = mod(i, cols), iy = floor(i/cols);
      c = (vec2(ix, iy) - .5*vec2(cols - 1., rows - 1.))*u_spacing*vec2(1., -1.);
    } else if(rep > 1.5){
      float ra = TAU*i/N + T*floor(u_ringSpin + .5);
      c = u_radius*vec2(sin(ra), cos(ra));
      if(u_face > .5) a -= ra;            // ra runs clockwise from the top
    }
    c += u_orbit*vec2(cos(T*oc - o), sin(T*oc - o));
    float s = u_size*max(.02, 1. + u_pulse*.5*sin(T*pc - o));
    vec2 q = rot(a)*(p - c);
    float d = shpDist(q, sh, s);
    if(u_outline > .5) d = abs(d) - u_width*.5;
    vec3 ci = pal(u_offset + i*u_colStep + uPhase*uPalCycles);
    float cov = 1. - smoothstep(-px - u_soft, px + u_soft, d);
    col = bgOver(col, ci, cov);
    if(u_glow > 0.) glow += ci*u_glow*exp(-max(d, 0.)/u_glowSize)*(1. - cov);
  }
  return bgDone(col + vec4(glow, 0.));
}`
},
lines: {
  name:'Lines & grids', kind:'2d', group:'layer', bg:true, bgPaper:true,
  params:[
    ['mode','Mode: stripes · grid · dots · checkerboard · rings · moiré · room',0,6,1,0,I],
    ['spacing','Spacing',.005,.6,.001,.06], ['duty','Line width (duty cycle)',.01,.99,.005,.3], ['soft','Softness',0,1,.01,0],
    ['angle','Angle (room: roll)',-3.14,3.14,.01,0], ['cx','Centre X (room: vanishing point)',-1.5,1.5,.005,0], ['cy','Centre Y (room: vanishing point)',-1,1,.005,0],
    ['angle2','Moiré: second set angle',-.5,.5,.001,.05], ['ratio','Moiré: second set spacing',.8,1.25,.001,1],
    ['scroll','Scroll (periods / loop)',-8,8,1,1,I], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['pulse','Spacing pulse amount',0,1,.01,0], ['pulseCycles','Spacing pulse cycles / loop',1,16,1,1,I],
    ['drift','Moiré drift amount',0,.3,.001,0], ['driftCycles','Moiré drift cycles / loop',1,8,1,1,I],
    ['inkPos','Ink colour (palette pos)',0,1,.005,0], ['paperPos','Paper colour (palette pos)',0,1,.005,.5],
    ['colStep','Colour step per line (palette)',0,1,.005,0], ['invert','Swap ink and paper',0,1,1,0,B],
    ['back','Room: back opening (share of the frame)',.02,.9,.005,.2], ['roomStretch','Room: tile length along the depth',.25,4,.01,1],
    ['floorPat','Room floor: off · checkerboard · stripes · grid',0,3,1,1,I], ['wallPat','Room walls: off · checkerboard · stripes · grid',0,3,1,1,I], ['ceilPat','Room ceiling: off · checkerboard · stripes · grid',0,3,1,1,I],
    ['floorA','Room floor colour (palette pos)',0,1,.005,0], ['floorB','Room floor second colour (palette pos)',0,1,.005,.5],
    ['wallA','Room wall colour (palette pos)',0,1,.005,0], ['wallB','Room wall second colour (palette pos)',0,1,.005,.5],
    ['ceilA','Room ceiling colour (palette pos)',0,1,.005,0], ['ceilB','Room ceiling second colour (palette pos)',0,1,.005,.5],
    ['roomSteps','Room: scroll steps / loop (0 = smooth)',0,48,1,0,I], ['roomFog','Room: fade with depth',0,1,.01,.3], ['roomEdges','Room: corner lines',0,.02,.0005,0],
  ],
  groups:{drift:'Animation', driftCycles:'Animation', back:'Layout', roomStretch:'Layout', floorPat:'Shape', wallPat:'Shape', ceilPat:'Shape',
    floorA:'Colour & shading', floorB:'Colour & shading', wallA:'Colour & shading', wallB:'Colour & shading', ceilA:'Colour & shading', ceilB:'Colour & shading',
    roomSteps:'Animation', roomFog:'Colour & shading', roomEdges:'Glow & effects'},
  glsl: `
// Lines & grids: pattern overlays for Multiply, Screen or masking. Stripes, a grid, dots, a
// checkerboard, concentric rings, moiré (two overlaid line sets, the second turned and rescaled), or a
// perspective room: a one-point box (floor, walls, ceiling) receding to a vanishing point, each surface
// patterned, with the back left open.
// Ink on paper from the palette; Transparent drops the paper. Antialiased at any density: the pixel
// width is taken once, before any branch, and each pattern fades to its average coverage as its
// period nears a pixel, so fine lines grey out instead of aliasing. Everything that moves turns a
// whole number of times per loop: the pattern scrolls by whole periods, rotates whole turns, and the
// spacing pulse and moiré drift are sines of whole cycles, so the loop is seamless (a checkerboard's
// period is two squares, so it scrolls whole pairs).
// one line set across u (in periods): ink within duty/2 of each whole number, edge half-width w;
// k is the period in pixels, inverted (pixels per period)
float lnSet(float u, float duty, float w, float k){
  float c = 1. - smoothstep(duty*.5 - w, duty*.5 + w, abs(fract(u + .5) - .5));
  return mix(c, duty, smoothstep(.35, .8, k));
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float m = floor(u_mode + .5), duty = u_duty;
  float s = u_spacing*max(.05, 1. + u_pulse*.5*sin(T*floor(u_pulseCycles + .5)));
  float sc = uPhase*floor(u_scroll + .5);
  vec2 q = rot(u_angle + T*floor(u_spin + .5))*(p - vec2(u_cx, u_cy));
  float k = px/s, w = .5*k + u_soft*.25;
  vec3 paper = pal(u_paperPos + uPhase*uPalCycles), inkC = pal(u_inkPos + uPhase*uPalCycles);
  if(u_invert > .5){ vec3 t = paper; paper = inkC; inkC = t; }
  if(uTransp > .5) paper = vec3(uMatte);   // transparent background: drawn over black and white, alpha from the difference
  float cov, idx = 0.;
  if(m > 5.5){                                    // perspective room
    // a pixel lies on the frame's rectangle scaled by t about the vanishing point; the largest of the
    // edge ratios says which surface it is on, and how deep (z = 1/t: 1 at the frame, 1/back at the back)
    float asp = uRes.x/uRes.y;
    vec4 E = vec4(min(-asp - u_cx, -1e-3), max(asp - u_cx, 1e-3), min(-1. - u_cy, -1e-3), max(1. - u_cy, 1e-3));   // left, right, bottom, top, from the vanishing point
    float tx = q.x < 0. ? q.x/E.x : q.x/E.y, ty = q.y < 0. ? q.y/E.z : q.y/E.w;
    // with the walls off the floor and ceiling run on sideways for ever; with this half's floor (or
    // ceiling) off, the walls run on up (or down)
    float wl = tx > ty ? 1. : 0., hOn = q.y < 0. ? floor(u_floorPat + .5) : floor(u_ceilPat + .5);
    if(floor(u_wallPat + .5) < .5) wl = 0.; else if(hOn < .5) wl = 1.;
    float t = wl > .5 ? tx : ty, z = 1./max(t, 1e-4);
    vec3 col = paper;
    if(t > u_back){
      float surf = wl > .5 ? 1. : q.y < 0. ? 0. : 2.;   // 0 floor, 1 walls, 2 ceiling
      float a = wl > .5 ? (q.x < 0. ? -E.x : E.y) : (q.y < 0. ? -E.z : E.w);   // the surface's offset from the vanishing point at the frame
      float pat = surf < .5 ? floor(u_floorPat + .5) : surf < 1.5 ? floor(u_wallPat + .5) : floor(u_ceilPat + .5);
      if(pat > .5){
        // surface coordinates: across (u) and along the depth (v); depth rings line up on every surface
        float uu = (wl > .5 ? q.y : q.x)*z, vv = z/u_roomStretch;
        float st = floor(u_roomSteps + .5), ph = st > .5 ? floor(uPhase*st)/st : uPhase, rs = ph*floor(u_scroll + .5);
        float rk = px*z*(1. + (z/u_roomStretch + abs(uu))/max(a, .05))/s;   // the pixel's footprint in tiles (it grows with depth)
        float rw = .5*rk + u_soft*.25;
        vec2 g = vec2(uu, vv)/s;
        float cv;
        if(pat < 1.5){                            // checkerboard, scrolling whole pairs of squares toward the vanishing point
          vec2 tt = abs(fract(vec2(g.x, g.y - 2.*rs)*.5) - .5)*4. - 1.;
          vec2 sq = clamp(tt/(2.*rw), -1., 1.);
          cv = mix(.5 - .5*sq.x*sq.y, .5, smoothstep(.35, .8, rk));
        } else if(pat < 2.5) cv = lnSet(g.y - rs, duty, rw, rk);                               // stripes across the room
        else cv = max(lnSet(g.x, duty, rw, rk), lnSet(g.y - rs, duty, rw, rk));                // grid
        float pa = surf < .5 ? u_floorA : surf < 1.5 ? u_wallA : u_ceilA, pb = surf < .5 ? u_floorB : surf < 1.5 ? u_wallB : u_ceilB;
        col = mix(pal(pa + uPhase*uPalCycles), pal(pb + uPhase*uPalCycles), cv);
        col = mix(col, paper, u_roomFog*clamp((1. - t)/(1. - u_back), 0., 1.));   // fade toward the back
      }
    }
    if(u_roomEdges > 0.){                         // corner lines: the four edges to the back, and the back opening's rim
      float ln = 1e9;
      for(int i = 0; i < 4; i++){
        vec2 c = vec2(i == 0 || i == 2 ? E.x : E.y, i < 2 ? E.z : E.w);
        if(dot(q, c) > 0. && t > u_back && max(tx, ty) > u_back) ln = min(ln, abs(q.x*c.y - q.y*c.x)/length(c));
      }
      vec2 bd = abs(q - .5*u_back*vec2(E.x + E.y, E.z + E.w)) - .5*u_back*vec2(E.y - E.x, E.w - E.z);
      ln = min(ln, abs(length(max(bd, 0.)) + min(max(bd.x, bd.y), 0.)));
      col = mix(col, inkC, 1. - smoothstep(u_roomEdges*.5, u_roomEdges*.5 + px, ln));
    }
    return col;
  }
  if(m < .5){                                     // stripes
    float u = q.x/s + sc; cov = lnSet(u, duty, w, k); idx = floor(u + .5);
  } else if(m < 1.5){                             // grid
    float ux = q.x/s + sc, uy = q.y/s;
    cov = max(lnSet(ux, duty, w, k), lnSet(uy, duty, w, k)); idx = floor(ux + .5) + floor(uy + .5);
  } else if(m < 2.5){                             // dots
    vec2 g = q/s + vec2(sc, 0.), cell = floor(g + .5);
    float rad = duty*.5;
    cov = mix(1. - smoothstep(rad - w, rad + w, length(g - cell)), min(1., PI*rad*rad), smoothstep(.35, .8, k));
    idx = cell.x + cell.y;
  } else if(m < 3.5){                             // checkerboard: two smoothed square waves
    vec2 g = q/s + vec2(2.*sc, 0.);               // whole pairs of squares per loop (one square inverts the colours)
    vec2 t = abs(fract(g*.5) - .5)*4. - 1.;       // +1 on even cells, -1 on odd ones
    vec2 sq = clamp(t/(2.*w), -1., 1.);
    cov = mix(.5 - .5*sq.x*sq.y, .5, smoothstep(.35, .8, k));
    idx = floor(g.x) + floor(g.y);
  } else if(m < 4.5){                             // concentric rings, flowing outward
    float u = length(q)/s - sc; cov = lnSet(u, duty, w, k); idx = floor(u + .5);
  } else {                                        // moiré: a second set, turned, rescaled and drifting
    float a = lnSet(q.x/s + sc, duty, w, k);
    vec2 q2 = rot(u_angle2 + u_drift*sin(T*floor(u_driftCycles + .5)))*q;
    float s2 = s*u_ratio, k2 = px/s2;
    float b = lnSet(q2.x/s2 + sc, duty, .5*k2 + u_soft*.25, k2);
    vec3 inkB = u_invert < .5 ? pal(u_inkPos + u_colStep + uPhase*uPalCycles) : inkC;   // colour step tints the second set
    return mix(mix(paper, inkC, a), inkB, b);
  }
  // colour step: each line (ring, cell) takes the next palette colour; swapped ink stays one colour
  vec3 ink = u_colStep > 0. && u_invert < .5 ? pal(u_inkPos + idx*u_colStep + uPhase*uPalCycles) : inkC;
  return mix(paper, ink, cov);
}`
},
spectrum: {
  name:'Spectrum', kind:'2d', bg:true,
  params:[
    ['mode','Mode: bars · mirrored bars · radial · oscilloscope · circular wave',0,4,1,0,I],
    ['bars','Bar count',4,128,1,48,I], ['gap','Bar gap',0,.9,.01,.25], ['height','Height scale',.1,3,.01,1],
    ['smooth','Smoothing / fall-off',0,1,.01,.4], ['caps','Peak caps',0,1,1,1,B], ['capH','Peak cap height',.002,.05,.001,.012],
    ['lineW','Line width (scope, circle)',.002,.05,.001,.008], ['radius','Radius (radial, circle)',.05,1,.005,.3],
    ['width','Width (bars, scope)',.2,1,.005,.9], ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Baseline / centre Y',-1,1,.005,-.7],
    ['spin','Spin turns / loop (radial, circle)',-4,4,1,0,I],
    ['colourBy','Colour by: frequency · height',0,1,1,0,I], ['colSpan','Colour span (palette)',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0],
    ['glow','Glow',0,2,.01,.3],
    ['beats','Synthetic beats / loop',1,32,1,8,I], ['energy','Synthetic energy',0,1,.01,.7], ['evolve','Synthetic evolve cycles / loop',1,8,1,1,I],
  ],
  groups:{colourBy:'Colour & shading', colSpan:'Colour & shading', beats:'Animation', energy:'Animation', evolve:'Animation', smooth:'Animation'},
  glsl: `
// Spectrum: the classic audio visualizer. Bars, mirrored bars, a radial spectrum, an oscilloscope
// line or a circular waveform, coloured by frequency or by height, with a fall-off and peak caps.
// With live audio it reads uAudio, a 256×4 texture (08a-audio.js): the log-frequency spectrum, the
// same with a slow fall-off, held peak caps and a triggered waveform. Without audio, and in every
// export, it draws its own spectrum: looping noise (a closed path through noise space), a kick in
// the bass and off-beat hats in the treble, all whole numbers per loop, so it loops seamlessly.
uniform sampler2D uAudio;
uniform float uAudioOn;
float spRow(float x, float row){ return textureLod(uAudio, vec2(clamp(x, 0., 1.), (row + .5)/4.), 0.).r; }
float spSynth(float x, float ph){
  float t = ph*TAU, ev = floor(u_evolve + .5), bt = floor(u_beats + .5);
  float base = mix(.85, .3, pow(x, .7));                       // louder bass, like music
  float n = vnoise3(vec3(x*9., cos(t*ev)*1.5, sin(t*ev)*1.5));
  float n2 = vnoise3(vec3(x*23. + 7., cos(t*ev*2.)*1.2, sin(t*ev*2.)*1.2));
  float kick = exp(-fract(ph*bt)*7.)*smoothstep(.45, 0., x);
  float hat = exp(-fract(ph*bt*2. + .5)*14.)*smoothstep(.55, 1., x)*.5;
  return clamp((base*(.45 + .55*n) + .25*n2 - .1 + kick*.6 + hat)*u_energy*1.1, 0., 1.);
}
// level (with fall-off) and peak cap at a position along the spectrum, 0 = bass
vec2 spLevel(float x){
  if(uAudioOn > .5) return vec2(mix(spRow(x, 0.), spRow(x, 1.), u_smooth), spRow(x, 2.));
  float s0 = spSynth(x, uPhase), s1 = spSynth(x, uPhase - .015), s2 = spSynth(x, uPhase - .03), s3 = spSynth(x, uPhase - .045);
  float lv = mix(s0, (s0 + s1 + s2 + s3)*.25, u_smooth);
  return vec2(lv, max(max(lv, s1 - .02), max(s2 - .05, s3 - .09)));   // caps: recent highs, falling
}
float spWave(float x){
  if(uAudioOn > .5) return spRow(x, 3.)*2. - 1.;
  float kick = exp(-fract(uPhase*floor(u_beats + .5))*5.);
  return (.55*sin(TAU*3.*x + T*2.) + .25*sin(TAU*7.*x - T*3.) + .12*sin(TAU*17.*x + T*5.))*u_energy*(.5 + .5*kick);
}
float spBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
vec3 spCol(float t){ return pal(u_offset + t*u_colSpan + uPhase*uPalCycles); }
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float m = floor(u_mode + .5), N = floor(u_bars + .5), ar = uRes.x/uRes.y;
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 glow = vec3(0.);
  vec2 c = vec2(u_cx, u_cy);
  int K = u_glow > 0. ? 1 : 0;              // neighbouring bars only matter for the glow
  if(m < 1.5){                              // bars, mirrored bars
    float W = ar*u_width, bw = 2.*W/N, hw = .5*bw*(1. - u_gap), i0 = floor((p.x - u_cx + W)/bw);
    for(int k = -1; k <= 1; k++){
      float i = i0 + float(k);
      if(abs(k) > K || i < 0. || i >= N) continue;
      float x = (i + .5)/N;
      vec2 lp = spLevel(x);
      float H = lp.x*u_height*1.6, P = max(lp.y, lp.x)*u_height*1.6;
      vec2 q = p - vec2(u_cx - W + (i + .5)*bw, u_cy);
      float d = m < .5 ? spBox(q - vec2(0., H*.5), vec2(hw, H*.5)) : spBox(q, vec2(hw, H*.5));
      vec3 bc = spCol(u_colourBy < .5 ? x : lp.x);
      col = bgOver(col, bc, 1. - smoothstep(-px, px, d));
      if(u_caps > .5){
        float yc = (m < .5 ? P : P*.5) + u_capH*2.;
        float dc = spBox(q - vec2(0., yc), vec2(hw, u_capH*.5));
        if(m > .5) dc = min(dc, spBox(q + vec2(0., yc), vec2(hw, u_capH*.5)));
        col = bgOver(col, mix(bc, vec3(1.), .45), 1. - smoothstep(-px, px, dc));
        d = min(d, dc);
      }
      glow += bc*u_glow*.35*exp(-max(d, 0.)/.035);
    }
  } else if(m < 2.5){                       // radial: bars round a circle, bass at the bottom, mirrored left / right
    vec2 q = rot(T*floor(u_spin + .5))*(p - c);
    float r = length(q), s = fract(atan(q.x, q.y)/TAU)*N, i0 = floor(s), arc = TAU*max(r, 1e-3)/N;
    for(int k = -1; k <= 1; k++){
      if(abs(k) > K) continue;
      float i = i0 + float(k), f = s - i - .5, iw = mod(i, N);
      float x = abs(2.*(iw + .5)/N - 1.);
      vec2 lp = spLevel(x);
      float H = lp.x*u_height*.8, P = max(lp.y, lp.x)*u_height*.8;
      float da = abs(f)*arc - .5*(1. - u_gap)*arc;
      float d = max(da, abs(r - u_radius - H*.5) - H*.5);
      vec3 bc = spCol(u_colourBy < .5 ? x : lp.x);
      col = bgOver(col, bc, 1. - smoothstep(-px, px, d));
      if(u_caps > .5){
        float dc = max(da, abs(r - u_radius - P - u_capH*2.) - u_capH*.5);
        col = bgOver(col, mix(bc, vec3(1.), .45), 1. - smoothstep(-px, px, dc));
        d = min(d, dc);
      }
      glow += bc*u_glow*.35*exp(-max(d, 0.)/.035);
    }
  } else {                                  // oscilloscope line, circular waveform
    float d, t;
    if(m < 3.5){
      float W = ar*u_width, xs = clamp((p.x - u_cx + W)/(2.*W), 0., 1.), w = spWave(xs);
      float dy = (spWave(min(xs + .002, 1.)) - w)*u_height*.5/(.004*W);   // slope, for an even line width
      float dl = abs(p.y - u_cy - w*u_height*.5)/sqrt(1. + dy*dy);
      d = length(vec2(max(abs(p.x - u_cx) - W, 0.), dl)) - u_lineW*.5;
      t = u_colourBy < .5 ? xs : abs(w);
    } else {
      vec2 q = rot(T*floor(u_spin + .5))*(p - c);
      float x = abs(2.*fract(atan(q.x, q.y)/TAU) - 1.), w = spWave(x);   // mirrored, so the ring has no seam
      d = abs(length(q) - u_radius - w*u_height*.15) - u_lineW*.5;
      t = u_colourBy < .5 ? x : abs(w);
    }
    vec3 lc = spCol(t);
    col = bgOver(col, lc, 1. - smoothstep(-px, px, d));
    glow += lc*u_glow*.6*exp(-max(d, 0.)/.03);
  }
  return bgDone(col + vec4(glow, 0.));
}`
},
truchet: {
  name:'Truchet tiles', kind:'2d', bg:true,
  params:[
    ['style','Style: quarter arcs · diagonals · triangles · multi-scale · multi-scale, joined',0,4,1,0,I],
    ['scale','Tile size',.03,.6,.005,.12], ['lineW','Line width (share of tile; gap on triangles)',.01,.5,.005,.14],
    ['fill','Fill alternate regions',0,1,1,0,B], ['fillPos','Fill colour (palette pos)',0,1,.005,.5],
    ['subdiv','Multi-scale: subdivide chance',0,1,.01,.45], ['depth','Multi-scale: levels',1,3,1,2,I],
    ['angle','Angle',-3.14,3.14,.01,0],
    ['flips','Flips / loop (even, so every tile returns)',0,16,2,2,I], ['flipDur','Flip duration (share of the wait)',0,1,.01,.35],
    ['onBeat','Flip on the beat',0,1,1,0,B], ['beats','Beats / loop',1,32,1,8,I],
    ['spin','Rotate turns / loop',-4,4,1,0,I], ['drift','Drift (tiles / loop)',-8,8,1,0,I],
    ['colSpan','Colour span along paths (palette)',0,2,.01,.5], ['flow','Colour flow cycles / loop',-8,8,1,1,I],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['glow','Glow',0,2,.01,0],
    ['tint','Joined: tint per level (palette)',0,1,.005,0],
  ],
  groups:{onBeat:'Beat', beats:'Beat', flipDur:'Animation', flips:'Animation', fillPos:'Colour & shading', colSpan:'Colour & shading'},
  // the joined style has fixed line proportions and flat colours, so these do nothing there
  hides: p => Math.round(p.style) === 4 ? ['lineW', 'colSpan', 'flow'] : ['tint'],
  glsl: `
// Truchet tiles: a grid of tiles, each in one of two orientations, whose marks join into continuous
// paths. Quarter arcs (winding paths), diagonals (a maze), half-square triangles, or multi-scale
// (tiles that subdivide into four, each level swapping the fill colours), plain or joined across sizes. Each tile flips with an
// animated quarter turn at its own moment (or on a beat), there and back, and the number of flips
// per loop is even, so every tile is back where it started when the loop wraps. Alternate regions
// can be filled (two-coloured, consistent across tiles), and colour runs along the paths: it repeats
// once per tile, so it meets itself wherever two tiles' paths join, and flows a whole number of
// cycles per loop.
float tcBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
// flip: a quarter turn there and back, at this tile's own moment (ho); an even count per loop
float tcFlip(float ho){
  float n = floor(u_flips*.5 + .5)*2.;
  if(n < 1.) return 0.;
  float o = ho;
  if(u_onBeat > .5){ float m = max(1., floor(floor(u_beats + .5)/n)); o = floor(ho*m)/m; }   // flips finish on beats
  float u = uPhase*n + o;
  float s = floor(u) + (u_flipDur > .001 ? smoothstep(1. - u_flipDur, 1., fract(u)) : 0.);
  float r = mod(s, 2.); return r < 1. ? r : 2. - r;
}
// one diagonal tile's line (corner to corner, round ends) at g, from the tile at cell
float tcDiag(vec2 g, vec2 cell, out float sp){
  float hb = hash12(cell + 1.7), ho = hash12(cell*1.73 + 9.2);
  vec2 lq = rot(tcFlip(ho)*PI*.5)*(g - cell - .5);
  vec2 aq = hb > .5 ? vec2(-lq.x, lq.y) : lq;
  float t = clamp((aq.x + aq.y)*.5, -.5, .5);
  sp = t + .5;
  return length(aq - vec2(t)) - u_lineW*.5;
}
// Multi-scale, joined: Christopher Carlson's winged tiles. The paths are a third of a tile wide and each
// smaller level swaps the two colours, so every colour change on a tile's edge falls at a third of it, at
// any size. Each tile also draws discs past its edge (its "wings"), over larger neighbours: ground, a third
// of a tile in radius, at its corners, and path, a sixth, at the middles of its edges.
// Drifting moves a whole number of tiles, so there the layout repeats after that many.
vec2 tcWrap(vec2 c, float k){ float n = abs(floor(u_drift + .5))*exp2(k); return n < .5 ? c : vec2(mod(c.x, n), c.y); }
bool tcSplit(vec2 c, float k){ return k < floor(u_depth + .5) && hash12(c*1.31 + k*17.7 + 5.3) < u_subdiv; }
// is cell c of level k drawn as one tile: everything it sits in is split, and it isn't
bool tcIsTile(vec2 c, float k){
  c = tcWrap(c, k);
  if(tcSplit(c, k)) return false;
  for(int i = 0; i < 3; i++){
    if(k < .5) break;
    k -= 1.; c = floor(c*.5);
    if(!tcSplit(c, k)) return false;
  }
  return true;
}
// distance to the two arcs' bands round the corners (-.5, -.5) and (.5, .5)
float tcBands(vec2 q){ return min(abs(length(q - .5) - .5), abs(length(q + .5) - .5)) - 1./6.; }
// distance to the path colour (negative inside) at g, in the largest tiles' units; lvl: the level on top there
float tcJoined(vec2 g, out float lvl){
  vec2 c = floor(g); float k = 0., s = 1.;
  for(int i = 0; i < 3; i++){ if(!tcSplit(tcWrap(c, k), k)) break; k += 1.; s *= .5; c = floor(g/s); }
  vec2 q = g/s - c - .5, id = tcWrap(c, k);
  if(hash12(id + k*31.7 + 1.7) > .5) q.x = -q.x;
  // a flip swells the arcs until they fill all but the corner discs, then parts them the other way. All
  // three shapes measure the same along the edges, so a turning tile stays joined to its neighbours
  float a = tcFlip(hash12(id*1.73 + k*13.1 + 9.2)), full = 1./3. - length(abs(q) - .5);
  if(a > .5) q.x = -q.x;
  float d = mix(tcBands(q), full, 1. - abs(1. - 2.*a))*s;
  if(mod(k, 2.) > .5) d = -d;
  lvl = k;
  for(int i = 0; i < 3; i++){                // the wings of smaller tiles next to this one, smallest on top
    k += 1.; s *= .5;
    if(k > floor(u_depth + .5)) break;
    vec2 gk = g/s, ck = floor(gk), cn = floor(gk + .5), side = 2.*(cn - ck) - 1.;
    bool nx = tcIsTile(ck + vec2(side.x, 0.), k), ny = tcIsTile(ck + vec2(0., side.y), k);
    float gd = 1e9, pd = 1e9;                // ground and path discs
    if(nx || ny || tcIsTile(ck + side, k)) gd = length(gk - cn) - 1./3.;
    if(nx) pd = length(gk - vec2(cn.x, ck.y + .5)) - 1./6.;
    if(ny) pd = min(pd, length(gk - vec2(ck.x + .5, cn.y)) - 1./6.);
    if(min(gd, pd) < 0.) lvl = k;
    d = mod(k, 2.) > .5 ? max(min(d, gd*s), -pd*s) : min(max(d, -gd*s), pd*s);
  }
  return d;
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float st = floor(u_style + .5);
  vec2 g = rot(u_angle + T*floor(u_spin + .5))*p/u_scale + vec2(uPhase*floor(u_drift + .5), 0.);
  if(st > 3.5){                             // multi-scale, joined: two flat colours
    float lv, dj = tcJoined(g, lv), pj = px/u_scale, cyc = uPhase*uPalCycles;
    vec4 ground = u_fill > .5 ? vec4(pal(u_fillPos + cyc), 0.) : vec4(background(gl_FragCoord.xy/uRes), 1.);
    vec3 path = pal(u_offset + u_tint*lv + cyc);
    return bgDone(bgOver(ground + vec4(path*u_glow*.3*exp(-max(dj, 0.)*10.), 0.), path, 1. - smoothstep(-pj, pj, dj)));   // the glow stays off the paths
  }
  vec2 cell = floor(g), q = fract(g) - .5;
  float size = 1., lvl = 0.;
  if(st > 2.5){                             // multi-scale: split into quarters, up to three times
    float D = floor(u_depth + .5);
    for(int k = 0; k < 3; k++){
      if(float(k) >= D || hash12(cell*1.31 + float(k)*17.7 + 5.3) >= u_subdiv) break;
      vec2 ch = step(0., q);
      cell = cell*2. + ch; q = (q - (ch - .5)*.5)*2.; size *= .5; lvl += 1.;
    }
  }
  float hb = hash12(cell + lvl*31.7 + 1.7), ho = hash12(cell*1.73 + lvl*13.1 + 9.2);
  float a = tcFlip(ho);
  float pxl = px/(u_scale*size), flip = step(.5, hb), inv = mod(lvl, 2.), flowPh = uPhase*floor(u_flow + .5);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 glow = vec3(0.);
  vec3 fillC = pal(u_fillPos + uPhase*uPalCycles);
  if(st > 1.5 && st < 2.5){                 // triangles: half of each tile filled, four orientations
    vec2 lq = rot((floor(hb*4.) + a)*PI*.5)*q;
    float bx = tcBox(lq, vec2(.5 - u_lineW*.5)), dh = (lq.x - lq.y)*.7071;
    vec3 tc = pal(u_offset + u_colSpan*hash12(cell*2.9 + lvl) + flowPh + uPhase*uPalCycles);
    if(u_fill > .5) col = bgOver(col, fillC, 1. - smoothstep(-pxl, pxl, max(-dh, bx)));
    float d = max(dh, bx);
    col = bgOver(col, tc, 1. - smoothstep(-pxl, pxl, d));
    glow += tc*u_glow*.3*exp(-max(d, 0.)*10.);
    return bgDone(col + vec4(glow, 0.));
  }
  vec2 lq = rot(a*PI*.5)*q;
  vec2 aq = flip > .5 ? vec2(-lq.x, lq.y) : lq;
  float d, sp, par;
  if(st < .5 || st > 2.5){                  // quarter arcs round two opposite corners
    vec2 c1 = aq - .5, c2 = aq + .5;
    float r1 = length(c1), r2 = length(c2);
    d = min(abs(r1 - .5), abs(r2 - .5)) - u_lineW*.5;
    sp = r1 < r2 ? atan(-c1.y, -c1.x)/(PI*.5) : atan(c2.y, c2.x)/(PI*.5);   // 0 → 1 along the arc
    // two-colouring: each region holds a grid corner; colour it by that corner's parity
    par = mod(cell.x + cell.y + flip + (r1 < .5 || r2 < .5 ? 0. : 1.) + inv, 2.);
  } else {                                  // diagonals: a maze; neighbours too, so lines meeting at a corner join cleanly
    d = 1e9; sp = 0.;
    for(int k = 0; k < 9; k++){
      float s2, dk = tcDiag(g, cell + vec2(float(k - 3*(k/3)) - 1., float(k/3) - 1.), s2);
      if(dk < d){ d = dk; sp = s2; }
    }
    par = mod(cell.x + cell.y + flip + step(aq.x, aq.y), 2.);
  }
  if(u_fill > .5) col = bgOver(col, fillC, abs(par - a));   // mid-flip the two colours cross-fade
  vec3 pc = pal(u_offset + u_colSpan*(.5 - .5*cos(TAU*(sp + flowPh))) + uPhase*uPalCycles);
  col = bgOver(col, pc, 1. - smoothstep(-pxl, pxl, d));
  glow += pc*u_glow*.3*exp(-max(d, 0.)*10.);
  return bgDone(col + vec4(glow, 0.));
}`
},
lissajous: {
  name:'Lissajous / spirograph', kind:'2d', group:'layer', bg:true,
  params:[
    ['mode','Mode: Lissajous · spirograph · harmonograph · rose',0,3,1,0,I],
    ['a','Frequency a (Lissajous x, harmonograph, rose petals n)',1,12,1,3,I],
    ['b','Frequency b (Lissajous y, harmonograph, rose n/d: d)',1,12,1,2,I],
    ['phase','Phase (turns)',0,1,.005,.25], ['phaseCycles','Phase turns / loop',-4,4,1,1,I],
    ['ring','Spirograph: ring teeth R',2,24,1,7,I], ['wheel','Spirograph: wheel teeth r',1,23,1,3,I],
    ['pen','Spirograph: pen distance (share of wheel)',0,2,.01,.8],
    ['decay','Harmonograph: decay',0,1,.01,.35], ['detune','Harmonograph: detune',0,.2,.001,.02],
    ['swings','Harmonograph: swings drawn',1,40,1,12,I],
    ['size','Size',.05,1.5,.005,.7], ['stretch','Stretch X',.3,2.5,.01,1],
    ['angle','Angle',-3.14,3.14,.01,0], ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['lineW','Line width',.001,.05,.0005,.006], ['glow','Glow',0,2,.01,.3], ['glowSize','Glow size',.005,.3,.001,.04],
    ['trail','Trail length (1 = whole curve)',.02,1,.005,1], ['trailCycles','Trail laps / loop',-8,8,1,1,I],
    ['taper','Trail taper',0,1,.01,.8],
    ['repeats','Repeats',1,8,1,1,I], ['repPhase','Repeat: phase offset (turns)',0,1,.005,.1],
    ['repScale','Repeat: shrink',0,.3,.002,0], ['repRot','Repeat: rotation',-3.14,3.14,.01,0],
    ['colSpan','Colour span along the curve (palette)',0,2,.01,.6], ['flow','Colour flow cycles / loop',-8,8,1,1,I],
    ['colStep','Colour step per repeat (palette)',0,1,.005,.125], ['offset','Colour offset (palette pos)',0,1,.005,0],
    ['detail','Smoothness (segments per lobe)',4,48,1,14,I],
  ],
  groups:{size:'Layout', stretch:'Layout', angle:'Layout', cx:'Layout', cy:'Layout',
    repeats:'Layout', repPhase:'Layout', repScale:'Layout', repRot:'Layout',
    phaseCycles:'Animation', spin:'Animation', trail:'Animation', trailCycles:'Animation', taper:'Animation',
    lineW:'Glow & effects', glow:'Glow & effects', glowSize:'Glow & effects',
    colSpan:'Colour & shading', flow:'Colour & shading', colStep:'Colour & shading', offset:'Colour & shading'},
  glsl: `
// Lissajous / spirograph: clean parametric line art for layering. A Lissajous figure (a:b and a
// phase), a spirograph (a hypotrochoid: a wheel of r teeth rolling inside a ring of R, the pen d
// out), a harmonograph (two decaying pendulums per axis, slightly detuned so the figure spirals in)
// or a rose curve (r = cos(n/d θ)). Drawn as a distance field: the curve is sampled into short
// segments and each pixel takes its distance to the nearest one. A trail draws a moving stretch of
// the curve instead of all of it, and repeats copy it with a phase, scale and turn offset.
// Seamless: whole-number frequencies close every curve, the phase turns a whole number of times per
// loop, the trail laps and the colour flows a whole number of times, and the figure rotates whole
// turns. The background is transparent by default.
float ljGcd(float a, float b){ for(int i = 0; i < 24; i++){ if(b < .5) break; float t = mod(a, b); a = b; b = t; } return max(a, 1.); }
// a point on the curve at parameter t; every mode fits within the unit square
vec2 ljCurve(float t, float m, float A, float B, float R, float r, float dl, float tTot){
  if(m < .5) return vec2(sin(A*t + dl), sin(B*t));
  if(m < 1.5){
    float pd = u_pen*r, k = (R - r)/r;
    return ((R - r)*vec2(cos(t), sin(t)) + pd*vec2(cos(k*t + dl), -sin(k*t + dl)))/(R - r + pd);
  }
  if(m < 2.5){
    float env = exp(-u_decay*4.*t/tTot)*.5, dt = u_detune;
    return env*vec2(sin(A*t + dl) + sin((B + dt)*t + 1.3), sin(B*t) + sin((A + dt*1.7)*t + dl*2. + .4));
  }
  float th = t, rr = cos(A/B*th + dl);
  return rr*vec2(cos(th), sin(th));
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float m = floor(u_mode + .5), A = floor(u_a + .5), B = floor(u_b + .5);
  float R = floor(u_ring + .5), r = min(floor(u_wheel + .5), R - 1.), g = ljGcd(R, r);
  // parameter range that closes the curve, and how many wiggles it has (sets the segment count)
  float tTot = TAU, fs = A + B;
  if(m > .5 && m < 1.5){ tTot = TAU*r/g; fs = R/g + 1.; }
  else if(m > 1.5 && m < 2.5){ tTot = TAU*floor(u_swings + .5); fs = (A + B)*.5*floor(u_swings + .5); }
  else if(m > 2.5){ tTot = mod(A*B, 2.) > .5 ? PI*B : TAU*B; fs = (A + B)*tTot/(TAU*B); }
  bool open = m > 1.5 && m < 2.5;            // the harmonograph doesn't close: never join its ends
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 glow = vec3(0.);
  float NR = floor(u_repeats + .5), vis = clamp(u_trail, .02, 1.), flowPh = uPhase*floor(u_flow + .5);
  float reach = u_lineW + (u_glow > 0. ? u_glowSize*6. : 0.) + 2.*px;
  float n = clamp(floor(u_detail*fs*vis), 8., 1023.), dt = vis*tTot/n;
  for(int j = 0; j < 8; j++){
    float i = float(j);
    if(i >= NR) break;
    float sc = u_size*max(.05, 1. - i*u_repScale);
    vec2 S = sc*vec2(u_stretch, 1.);
    vec2 q = rot(u_angle + T*floor(u_spin + .5) + i*u_repRot)*(p - vec2(u_cx, u_cy));
    if(length(q) > 1.415*max(S.x, S.y) + reach) continue;   // outside this copy's reach
    float dl = TAU*(u_phase + uPhase*floor(u_phaseCycles + .5) + i*u_repPhase);
    float head = vis < 1. ? fract(uPhase*floor(u_trailCycles + .5) + i*u_repPhase) + 1. : 1.;
    float t0 = (head - vis)*tTot;
    vec2 a = ljCurve(open ? mod(t0, tTot) : t0, m, A, B, R, r, dl, tTot)*S;
    // the line is the nearest edge of the tapered stroke; the glow is the brightest over the whole
    // stroke (taking it from the nearest segment alone would cut it off where a dim tail is nearer)
    float d = 1e9, bs = 0., gBest = 0., gs = 0.;
    for(int k = 1; k < 1024; k++){
      if(float(k) > n) break;
      float t = t0 + float(k)*dt, tw = open ? mod(t, tTot) : t;
      vec2 b = ljCurve(tw, m, A, B, R, r, dl, tTot)*S;
      vec2 pa = q - a, ba = b - a;
      float h = clamp(dot(pa, ba)/max(dot(ba, ba), 1e-12), 0., 1.);
      if(!(open && tw < mod(t - dt, tTot))){
        float sk = (float(k) - 1. + h)/n, tp = vis < 1. ? mix(1., sk, u_taper) : 1.;   // the trail narrows to its tail
        float de = length(pa - ba*h) - u_lineW*.5*tp;
        if(de < d){ d = de; bs = sk; }
        if(u_glow > 0.){ float gv = tp*exp(-max(de, 0.)/u_glowSize); if(gv > gBest){ gBest = gv; gs = sk; } }
      }
      a = b;
    }
    float u = (t0 + bs*vis*tTot)/tTot, ug = (t0 + gs*vis*tTot)/tTot, c0 = u_offset + i*u_colStep + uPhase*uPalCycles;
    vec3 ci = pal(c0 + u_colSpan*(.5 - .5*cos(TAU*(u + flowPh))));
    float cov = 1. - smoothstep(-px, px, d);
    col = bgOver(col, ci, cov);
    if(u_glow > 0.) glow += pal(c0 + u_colSpan*(.5 - .5*cos(TAU*(ug + flowPh))))*u_glow*.5*gBest*(1. - cov);
  }
  return bgDone(col + vec4(glow, 0.));
}`
},
maw: {
  name:'Maw', kind:'3d', custom:true, steps:220, step:.6,
  cam:{dist:4.4, fov:2.0, target:[0,.35,0]},
  params:[
    ['petals','Lip petals',4,16,1,6,I], ['petalLen','Petal length',.3,1.3,.005,.62], ['petalWid','Petal width',.08,.5,.005,.3],
    ['petalThk','Petal thickness',.03,.2,.002,.09], ['curl','Petal scoop (sides curl up)',0,3,.01,1.6],
    ['teeth','Teeth per edge',0,12,1,5,I], ['toothLen','Tooth length',.01,.25,.002,.15], ['toothW','Tooth width',.005,.06,.001,.03],
    ['throatR','Throat radius',.08,.4,.002,.25], ['throatDepth','Throat depth',.3,2,.01,1.2], ['wall','Throat wall',.01,.08,.001,.03],
    ['ribs','Throat ribs',0,24,1,10,I], ['ribAmp','Rib depth',0,.4,.005,.1],
    ['cilia','Cilia',0,32,1,12,I], ['ciliaLen','Cilia length',.05,.8,.005,.32], ['ciliaThk','Cilia thickness',.004,.04,.001,.011], ['bulb','Cilia bulbs',0,.08,.001,.03],
    ['innerBloom','Bloom inside the throat',0,1,1,1,B], ['innerPetals','Inner bloom petals',5,24,1,11,I],
    ['innerSize','Inner bloom size (share of throat)',.3,1.6,.01,.8], ['innerDepth','Inner bloom depth (share of throat)',0,1,.01,.6],
    ['dripSize','Drips',0,.05,.001,.02],
    ['headY','Head height',-.5,1.5,.01,.7], ['headTilt','Head tilt to camera',-1.6,1.6,.01,.95],
    ['stemThk','Stem thickness',.02,.16,.001,.07], ['stemWave','Stem curve',0,.7,.005,.25],
    ['evert','Turn inside out',0,1,.01,0], ['evertCycles','Inside-out cycles / loop',1,4,1,1,I],
    ['cupRest','Jaw at rest (higher = more closed)',-.6,1.5,.01,.75], ['tongue','Tongue reach when inside out',0,2,.01,1],
    ['breathe','Breathing',0,.6,.005,.12], ['breatheCycles','Breaths / loop',0,8,1,2,I],
    ['swallow','Swallowing',0,1,.01,.6], ['swallowCycles','Swallow waves / loop',0,8,1,2,I],
    ['writhe','Cilia writhe',0,1,.01,.5], ['writheCycles','Writhe cycles / loop',0,8,1,1,I],
    ['dripCycles','Drip cycles / loop',1,8,1,2,I], ['spinCycles','Spin cycles / loop',-4,4,1,0,I],
    ['innerSpin','Inner bloom spin cycles / loop',-6,6,1,-1,I], ['swayCycles','Sway cycles / loop',0,6,1,1,I],
    ['nod','Nod amount',0,.6,.005,.12], ['nodCycles','Nod cycles / loop',0,8,1,1,I],
    ['snap','Snap shut on the beat',0,1,.01,0], ['beats','Beats / loop',1,32,1,4,I], ['kickDecay','Beat decay',1,20,.1,7],
    ['glow','Glow',0,3,.01,.7], ['glowFall','Glow tightness',3,40,.5,14],
    ['sss','Translucency',0,2,.01,.8], ['wet','Wetness (gloss)',0,2,.01,.8],
    ['fres','Facing ratio → colour',-3,3,.01,.3], ['fleshPos','Flesh colour (palette pos)',0,1,.005,.2],
    ['veins','Vein strength',0,1,.01,.6], ['veinPos','Vein colour (palette pos)',0,1,.005,.03], ['pulseCycles','Vein pulse cycles / loop',0,8,1,2,I],
    ['throatPos','Throat colour (palette pos)',0,1,.005,0], ['ciliaPos','Cilia colour (palette pos)',0,1,.005,.66],
    ['innerPos','Inner bloom colour (palette pos)',0,1,.005,.72], ['stemPos','Stem colour (palette pos)',0,1,.005,.1],
    ['light','Shading',0,1,.01,.55],
  ],
  groups:{evert:'Animation', cupRest:'Animation', tongue:'Animation', breathe:'Animation', swallow:'Animation', writhe:'Animation', nod:'Animation',
    snap:'Beat', beats:'Beat', kickDecay:'Beat', sss:'Glow & effects', wet:'Glow & effects', veins:'Colour & shading', light:'Colour & shading'},
  glsl: HEAD_LIB + `
// Maw: a carnivorous bloom. Lip petals, scooped and toothed along their edges, ring a ribbed throat
// that sinks into a gourd-shaped pod on the stem; rings of muscle travel down it (swallowing), a
// ring of cilia with glowing bulbs writhes at its rim, beads of fluid run down the petal veins and
// drip off the tips, and deep in the throat a second, smaller bloom turns the other way. Turn
// inside out folds the petals back past flat until they wrap the stem, while the throat pushes the
// inner bloom up on a tongue into the light, where it opens; then everything draws back in. Snap
// shuts the jaws on the beat. Seamless: the eversion, breathing, swallowing, writhing, drips, vein
// pulse, spin, sway and nod are all whole numbers of cycles per loop.
#define CUSTOM_SHADE
#define SCENE_GLOW
#define FAR 12.
float gGlowD = 1e9;
vec3 gLP = vec3(0.);      // petal-local position of the last petal hit (veins)
float mwKick(){ return exp(-fract(uPhase*floor(u_beats + .5))*u_kickDecay); }
float mwSway(float y){ return u_stemWave*sin(y*1.3 + T*floor(u_swayCycles + .5) + .7)*smoothstep(-2.8, .9, y); }
// throat radius at depth s (0 = rim, 1 = bottom) and angle a: a gourd that swells, then narrows,
// with swallowing rings travelling down and ribs round it
float mwThroatR(float s, float a){
  float r = u_throatR*(1. + .45*sin(PI*clamp(s, 0., 1.)));
  r *= 1. - u_swallow*.3*pow(.5 + .5*cos(TAU*(s*2. - uPhase*floor(u_swallowCycles + .5))), 3.);
  return r*(1. + u_ribAmp*.5*cos(a*floor(u_ribs + .5)));
}
// the stem's centre line (x, z) at height y: it sways below and bends to meet the pod at PB
vec2 mwStem(float y, vec3 PB){
  float bl = smoothstep(PB.y - 1.2, PB.y, y);
  return vec2(mwSway(y)*(1. - bl) + PB.x*bl, PB.z*bl);
}
vec3 map(vec3 p){
  gGlowD = 1e9;
  float ev = u_evert*(.5 - .5*cos(T*floor(u_evertCycles + .5))), kick = mwKick();
  float tilt = u_headTilt + u_nod*sin(T*floor(u_nodCycles + .5));
  vec3 H = vec3(0., u_headY, 0.), q = p - H;
  q.yz = rot(tilt)*q.yz;
  q.xz = rot(T*floor(u_spinCycles + .5))*q.xz;
  float D = u_throatDepth*(1. - .4*ev), r = length(q.xz), a = atan(q.z, q.x), lq = length(q);
  vec3 res = vec3(1e9, 0., 0.);
  // lip petals, with teeth along both edges and drips running down to the tips
  float L = u_petalLen, W = u_petalWid, Tk = u_petalThk, N = floor(u_petals + .5), R0 = u_throatR*.85;
  float cup = mix(u_cupRest, -1.35, ev) + u_breathe*sin(T*floor(u_breatheCycles + .5));
  cup = mix(cup, 1.5, u_snap*kick);
  float Rp = R0 + L + Tk + u_toothLen + .06;
  if(lq > Rp + .1) res.x = lq - Rp;
  else {
    float sec = TAU/N, id0 = floor(a/sec + .5), nT = floor(u_teeth + .5);
    for(int k = -1; k <= 1; k++){
      float id = id0 + float(k), pid = mod(id, N), la = a - id*sec;
      vec3 lp = vec3(r*cos(la) - R0, q.y, r*sin(la));
      lp.xy = rot(cup)*lp.xy;
      lp.x -= L*.5;
      lp.y -= u_curl*lp.z*lp.z;                // scooped: the sides curl up
      float d = sdEllipsoid(lp, vec3(L*.5, Tk, W));
      if(d < res.x){ res = vec3(d, lp.x/L + .5, 0.); gLP = lp; }
      if(nT > .5){                             // teeth on the inner rim, leaning in toward the mouth, longest mid-petal
        float sp = L/(nT + 1.), xi = clamp(floor((lp.x + L*.5)/sp + .5), 1., nT), xc = xi*sp - L*.5;
        float we = W*sqrt(max(1. - 4.*xc*xc/(L*L), 0.)), tl = u_toothLen*(.4 + .6*we/W);
        vec3 bp = vec3(xc, Tk*.2, we - u_toothW*.8);
        float dt = sdTaper(vec3(lp.x, lp.y, abs(lp.z)), bp, bp + vec3(-tl*.25, tl, -tl*.45), u_toothW, .0015);
        if(dt < res.x) res = vec3(dt, xi/nT, 1.);
      }
      if(u_dripSize > 0.){                     // a bead runs base to tip, then falls off
        float f = fract(uPhase*floor(u_dripCycles + .5) + hash11(pid*7.31 + 2.)), xb = (f*1.15 - .5)*L;
        float ys = Tk*sqrt(max(1. - 4.*xb*xb/(L*L), 0.)) + u_dripSize*.7 - pow(max(xb - L*.5, 0.)/(.15*L), 2.)*L*.3;
        float rad = u_dripSize*smoothstep(0., .1, f)*(1. - smoothstep(.9, 1., f));
        float dd = sdEllipsoid(lp - vec3(xb, ys, 0.), vec3(1.5, 1., 1.)*max(rad, 1e-4));
        if(dd < res.x) res = vec3(dd, f, 7.);
      }
    }
  }
  // the throat: a hollow, ribbed gourd, open at the rim and closed at the bottom
  float Rt = u_throatR*1.5*(1. + u_ribAmp*.5) + u_wall;
  if(r > Rt + .1 || q.y > .2 || q.y < -D - Rt - .1) res.x = min(res.x, max(r - Rt, max(q.y - .1, -q.y - D - Rt)));
  else {
    float dw = max(abs(r - mwThroatR(-q.y/D, a)) - u_wall, q.y);
    float rb = mwThroatR(1., a);
    float db = abs(sdEllipsoid(q + vec3(0., D, 0.), vec3(rb, rb*.9, rb))) - u_wall;
    dw = min(max(dw, -q.y - D), max(db, q.y + D));
    if(dw < res.x) res = vec3(dw, clamp(-q.y/D, 0., 1.2), 2.);
  }
  // cilia round the rim: two-segment stalks with bulbs, staggered writhing; they splay when everted
  float NC = floor(u_cilia + .5), Lc = u_ciliaLen*1.25;
  vec3 qc = q - vec3(0., Lc*.4, 0.);
  if(NC > .5){
    float Rc = u_throatR + Lc + u_bulb + .05;
    if(length(qc) > Rc + .1) res.x = min(res.x, length(qc) - Rc);
    else {
      float sec = TAU/NC, id0 = floor(a/sec + .5), wc = floor(u_writheCycles + .5);
      for(int k = -1; k <= 1; k++){
        float id = id0 + float(k), cid = mod(id, NC), la = a - id*sec;
        vec3 lp = vec3(r*cos(la), q.y, r*sin(la));
        float ph = T*wc + cid*2.39996, len = u_ciliaLen*(.75 + .5*hash11(cid*3.7 + 1.));
        vec3 B = vec3(u_throatR*.8, -.04, 0.);
        vec3 M = B + vec3((-.12 + .3*ev)*len, .55*len, u_writhe*.12*len*sin(ph));
        vec3 Tp = B + vec3((-.05 + .8*ev)*len + u_writhe*.15*len*cos(ph + 1.), len*(1. - .4*ev), u_writhe*.3*len*sin(ph + .8));
        float dc = min(sdTaper(lp, B, M, u_ciliaThk, u_ciliaThk*.75), sdTaper(lp, M, Tp, u_ciliaThk*.75, u_ciliaThk*.5));
        float dbl = length(lp - Tp) - u_bulb*(1. + .5*kick);
        if(dc < res.x) res = vec3(dc, .5, 3.);
        if(u_bulb > 0.){ if(dbl < res.x) res = vec3(dbl, cid/NC, 4.); gGlowD = min(gGlowD, dbl); }
      }
    }
  }
  // the bloom inside the throat, on a tongue that pushes it out into the light when everted
  if(u_innerBloom > .5){
    float yIn = mix(-D*u_innerDepth, u_tongue*.5, ev), sc = u_innerSize*u_throatR*(1. + ev);
    float dT = sdTaper(q, vec3(0., -D*.95, 0.), vec3(0., yIn, 0.), u_throatR*.3, u_throatR*.18);
    if(dT < res.x) res = vec3(dT, clamp((q.y + D)/(yIn + D + 1e-3), 0., 1.), 6.);
    vec3 qi = q - vec3(0., yIn, 0.);
    float Ri = sc*1.45 + .05;
    if(length(qi) > Ri + .1) res.x = min(res.x, length(qi) - Ri);
    else {
      qi.xz = rot(T*floor(u_innerSpin + .5))*qi.xz;
      float cupI = mix(.9, -.35, ev) + u_breathe*.5*sin(T*floor(u_breatheCycles + .5) + 1.5);
      float di = petalRing(qi, floor(u_innerPetals + .5), sc*.3, sc, sc*.35, sc*.08 + .006, cupI);
      if(di < res.x) res = vec3(di, length(qi.xz)/sc, 5.);
      float dp = length(qi - vec3(0., sc*.08, 0.)) - sc*.22;   // a glowing pistil
      if(dp < res.x) res = vec3(dp, 1., 9.);
      gGlowD = min(gGlowD, dp);
    }
  }
  // the stem, bending up to meet the bottom of the pod
  vec2 pb = rot(-tilt)*vec2(-D - u_throatR*.6, 0.);
  vec3 PB = H + vec3(0., pb.x, pb.y);
  vec2 sc0 = mwStem(p.y, PB), sl = (mwStem(p.y + .01, PB) - mwStem(p.y - .01, PB))/.02;
  float ds = max(length(p.xz - sc0)/sqrt(1. + dot(sl, sl)) - u_stemThk, p.y - PB.y);
  if(ds < res.x) res = vec3(ds, PB.y - p.y, 8.);
  return res;
}
float sceneGlowFall(){ return u_glowFall; }
vec3 sceneGlowColor(){ return pal(u_ciliaPos + .08 + uPhase*uPalCycles)*u_glow; }
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float id = m.z, fr = 1. - abs(dot(n, rd)), cyc = uPhase*uPalCycles;
  vec3 Ld = normalize(vec3(.4, .8, .5)), col, emis = vec3(0.);
  float gloss = 1.;
  if(id < .5){                                 // petal flesh, veins and a pulse running toward the throat
    float along = m.y, W = u_petalWid;
    float side = 1. - smoothstep(0., .12, abs(fract(gLP.z/W*3. + .5 + .08*sin(along*9.)) - .5));
    float vm = max(side*.7, exp(-abs(gLP.z)/(.05*W)));
    float pulse = pow(.5 + .5*cos(TAU*(along*2. + uPhase*floor(u_pulseCycles + .5))), 4.);
    col = mix(pal(u_fleshPos + fr*u_fres + smoothstep(.1, 1., along)*.28 + cyc), pal(u_veinPos + cyc), u_veins*vm*(.55 + .45*pulse));
    emis = pal(u_veinPos + cyc)*u_veins*vm*pulse*u_glow*.3;
  } else if(id < 1.5){                         // teeth: bone, faintly tinted
    col = mix(vec3(.93, .9, .82), pal(u_fleshPos + .1 + cyc), .15); gloss = 1.4;
  } else if(id < 2.5){                         // throat: darker the deeper it goes
    col = pal(u_throatPos + m.y*.35 + fr*u_fres*.3 + cyc)*(1. - .75*smoothstep(0., 1., m.y));
  } else if(id < 3.5){
    col = pal(u_ciliaPos + cyc)*.8;
  } else if(id < 4.5){                         // bulbs glow
    col = pal(u_ciliaPos + .08 + m.y*.2 + cyc); emis = col*(1. + .8*mwKick());
  } else if(id < 5.5){
    col = pal(u_innerPos + m.y*.3 + fr*u_fres*.5 + cyc); emis = col*.25;
  } else if(id < 6.5){
    col = pal(u_throatPos + .1 + m.y*.2 + cyc);
  } else if(id < 7.5){                         // drips: glossy fluid
    col = mix(pal(u_fleshPos + .3 + cyc), vec3(1.), .3); gloss = 2.;
  } else if(id < 8.5){
    col = pal(u_stemPos + m.y*.06 + cyc);
  } else {
    col = pal(u_innerPos + .15 + cyc); emis = col*1.5;
  }
  float dif = clamp(dot(n, Ld), 0., 1.);
  col *= mix(1., .35 + .8*dif, u_light);
  if(uAO > 0.){
    float ao = .5*clamp(map(p + n*.04).x/.04, 0., 1.) + .5*clamp(map(p + n*.12).x/.12, 0., 1.);
    col *= mix(1., ao, uAO);
  }
  // translucency: thin flesh lets the light through (a point a little inside is near the far side)
  float thin = clamp(1. + map(p - n*.06).x/.06, 0., 1.);
  vec3 sssC = pal(u_fleshPos + .1 + cyc);
  col += sssC*u_sss*thin*(.25 + .75*pow(clamp(dot(rd, Ld)*.5 + .5, 0., 1.), 2.))*.6;
  col += pow(fr, 3.)*u_sss*.35*pal(u_veinPos + cyc);
  // wet: a tight highlight and a softer second one from below
  vec3 rf = reflect(rd, n);
  col += u_wet*gloss*(pow(clamp(dot(rf, Ld), 0., 1.), 60.)*.9 + pow(clamp(dot(rf, normalize(vec3(-.6, -.2, .7))), 0., 1.), 20.)*.15);
  return col + emis;
}`
},
julia: {
  name:'Julia set morph', kind:'2d',
  params:[
    ['mode','Mode: Julia · Mandelbrot',0,1,1,0,I],
    ['path','c path: circle · cardioid edge · period-2 bulb edge',0,2,1,0,I],
    ['pcx','Path centre X (circle)',-2,1,.001,0], ['pcy','Path centre Y (circle)',-1.2,1.2,.001,0],
    ['radius','Path radius (circle)',0,1.5,.0005,.7885],
    ['edge','Edge offset (cardioid, bulb; 1 = on the boundary)',.8,1.2,.001,1.01],
    ['pathCycles','c laps / loop',-4,4,1,1,I], ['pathStart','Path start (turns)',0,1,.001,0],
    ['iters','Iterations',16,400,1,150,I],
    ['zoom','Zoom',.3,8,.01,1], ['vx','View X',-2,2,.001,0], ['vy','View Y',-2,2,.001,0],
    ['angle','Angle',-3.14,3.14,.01,0], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['mx','Mandelbrot: target X',-2,1,.0001,-.7436], ['my','Mandelbrot: target Y',-1.2,1.2,.0001,.1318],
    ['depth','Mandelbrot: zoom depth (powers of ten)',0,3.5,.01,2], ['zoomCycles','Mandelbrot: zoom-and-return cycles / loop',1,4,1,1,I],
    ['colourBy','Colour by: smooth iterations · point trap · line trap · circle trap',0,3,1,0,I],
    ['density','Colour density (palette per iteration)',.002,.2,.001,.03],
    ['trapX','Trap X',-1.5,1.5,.005,0], ['trapY','Trap Y',-1.5,1.5,.005,0],
    ['trapR','Trap circle radius',.05,1.5,.005,.5], ['trapAngle','Trap line angle',-3.14,3.14,.01,0],
    ['trapScale','Trap colour scale',.1,4,.01,1.2],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,1,I],
    ['inside','Inside colour (palette pos)',0,1,.005,0], ['insideDark','Inside darkness',0,1,.01,.85],
    ['aa','Antialias (2×2 samples)',0,1,1,0,B],
  ],
  groups:{zoom:'Layout', vx:'Layout', vy:'Layout', angle:'Layout', mx:'Layout', my:'Layout',
    pathCycles:'Animation', spin:'Animation', depth:'Animation', zoomCycles:'Animation',
    density:'Colour & shading', trapX:'Colour & shading', trapY:'Colour & shading', trapR:'Colour & shading',
    trapAngle:'Colour & shading', trapScale:'Colour & shading', inside:'Colour & shading', insideDark:'Colour & shading',
    aa:'Glow & effects'},
  glsl: `
// Julia set morph: z → z² + c, with the constant c travelling round a closed path (a circle, or just
// off the edge of the Mandelbrot set's main cardioid or its period-2 bulb, where the Julia sets are
// most intricate), so the shape morphs and returns to itself every loop. Coloured by the smooth
// (continuous) iteration count through the palette, or by an orbit trap: how close each point's orbit
// comes to a point, a line or a circle. Mandelbrot mode iterates from z = 0 with c = the pixel, and
// zooms into a target and back out. Seamless: c laps the path a whole number of times per loop, the
// zoom is a cosine of whole cycles, and the view rotates and the colour flows in whole turns.
vec2 jlC(){
  float th = TAU*(u_pathStart + uPhase*floor(u_pathCycles + .5)), ps = floor(u_path + .5);
  vec2 e = vec2(cos(th), sin(th));
  if(ps < .5) return vec2(u_pcx, u_pcy) + u_radius*e;
  if(ps < 1.5) return u_edge*(e*.5 - vec2(cos(2.*th), sin(2.*th))*.25);   // main cardioid boundary
  return vec2(-1., 0.) + u_edge*.25*e;                                       // period-2 bulb boundary
}
vec3 jlShade(vec2 z, vec2 c, float N, float cb, vec2 tp, vec2 tn){
  float tr = 1e9, i = 0.;
  bool esc = false;
  for(int k = 0; k < 400; k++){
    if(float(k) >= N) break;
    z = vec2(z.x*z.x - z.y*z.y, 2.*z.x*z.y) + c;
    vec2 d = z - tp;
    tr = min(tr, cb < 1.5 ? length(d) : cb < 2.5 ? abs(dot(d, tn)) : abs(length(d) - u_trapR));
    if(dot(z, z) > 65536.){ esc = true; break; }
    i += 1.;
  }
  float base = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  if(cb < .5){
    if(!esc) return pal(u_inside + uPhase*uPalCycles)*(1. - u_insideDark);
    float sn = i - log2(log2(dot(z, z))) + 4.;                 // smooth iteration count
    return pal(base + sn*u_density);
  }
  vec3 col = pal(base + tr*u_trapScale)*(.3 + .7*exp(-2.*tr));
  return esc ? col : col*(1. - u_insideDark*.6);
}
vec3 image(vec2 p){
  vec2 fw = fwidth(p);                        // once, outside every branch
  float N = floor(u_iters + .5), cb = floor(u_colourBy + .5);
  bool mand = u_mode > .5;
  mat2 R = rot(u_angle + T*floor(u_spin + .5));
  float zm = u_zoom;
  vec2 ctr = vec2(u_vx, u_vy);
  if(mand){ zm *= pow(10., u_depth*(.5 - .5*cos(T*floor(u_zoomCycles + .5)))); ctr = vec2(u_mx, u_my); }
  vec2 c = jlC(), tp = vec2(u_trapX, u_trapY), tn = vec2(-sin(u_trapAngle), cos(u_trapAngle));
  float S = u_aa > .5 ? 2. : 1.;
  vec3 acc = vec3(0.);
  for(int s = 0; s < 4; s++){
    if(float(s) >= S*S) break;
    vec2 o = S > 1.5 ? (vec2(mod(float(s), 2.), floor(float(s)*.5)) - .5)*.5*fw : vec2(0.);
    vec2 q = R*(p + o)*1.5/zm + ctr;
    acc += mand ? jlShade(vec2(0.), q, N, cb, tp, tn) : jlShade(q, c, N, cb, tp, tn);
  }
  return acc/(S*S);
}`
},
voronoi: {
  name:'Voronoi cells', kind:'2d', bg:true,
  params:[
    ['style','Style: flat cells · borders · distance shading · cracks · F2−F1 ridges · cartoon stones',0,5,1,0,I],
    ['scale','Cells (down the frame)',1,40,.1,6], ['jitter','Jitter',0,1,.01,.9],
    ['metric','Distance: euclidean · manhattan · chebyshev',0,2,1,0,I],
    ['borderW','Border width (gap between stones)',0,.3,.002,.05], ['borderPos','Border colour (palette pos)',0,1,.005,0],
    ['borderDark','Border darkness',0,1,.01,.85], ['soft','Edge softness',0,1,.01,0],
    ['bevel','Bevel (raised cells)',0,1,.01,.35],
    ['warp','Warp (jagged edges)',0,1,.01,0], ['warpScale','Warp scale',.5,8,.01,2.5],
    ['move','Movement (orbit size)',0,1,.01,.45], ['path','Point path: circle · figure eight',0,1,1,0,I],
    ['moveCycles','Orbits / loop',1,8,1,1,I], ['spin','Rotate turns / loop',-4,4,1,0,I], ['angle','Angle',-3.14,3.14,.01,0],
    ['colourBy','Colour by: cell · distance',0,1,1,0,I],
    ['colSpan','Colour span (palette)',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['ridgeScale','Ridge sharpness (F2−F1)',.5,10,.01,3], ['glow','Glow',0,2,.01,0],
    ['round','Stone rounding',0,.4,.005,.12], ['inkW','Stone outline width',0,.1,.001,.02],
    ['rimW','Lit rim width',0,.3,.005,.08], ['lightAngle','Light angle',-3.14,3.14,.01,2.36],
    ['tones','Tones: two · three',0,1,1,1,I], ['strokes','Highlight strokes per stone',0,4,1,2,I],
    ['pits','Pits per stone',0,4,1,2,I], ['shine','Highlight brightness',0,1,.01,.6],
    ['wobble','Outline wobble',0,1,.01,0], ['wobbleCycles','Wobble cycles / loop',1,8,1,1,I],
  ],
  groups:{scale:'Layout', angle:'Layout', move:'Animation', path:'Animation', borderPos:'Colour & shading', borderDark:'Colour & shading',
    bevel:'Colour & shading', soft:'Glow & effects', ridgeScale:'Shape',
    round:'Details', inkW:'Details', rimW:'Details', lightAngle:'Details', tones:'Details', strokes:'Details', pits:'Details', shine:'Details',
    wobble:'Animation', wobbleCycles:'Animation'},
  glsl: `
// Voronoi cells: a cellular (Worley) pattern for stained glass, cracked earth or crystals. Each cell
// has one point; a pixel belongs to the nearest. Flat cells (a palette colour per cell, with
// borders), borders only, distance shading (domes, bright at each point), cracks (jagged with a
// warp, bevelled toward the edges), or F2−F1 ridges (the gap between the nearest and second-nearest
// point: a glowing network), or cartoon stones (hand-painted cobbles: each cell a rounded stone inset
// from its neighbours by grout and a dark outline, painted flat in two or three tones with a lit rim,
// a shadowed rim, short highlight strokes and pits). Euclidean, manhattan or chebyshev distance. The exact border distance
// (the euclidean bisector between neighbouring points) gives clean, even borders.
// Seamless: every point orbits a circle or figure eight a whole number of times per loop, inside its
// own cell (jitter shrinks as movement grows, so a 3×3 search stays exact), and the view rotates
// whole turns; the outline wobble walks a circle through noise a whole number of times per loop.
vec2 vrPoint(vec2 c){
  vec2 h = vec2(hash12(c), hash12(c + 17.31));
  float ph = hash12(c + 41.13), dir = hash12(c + 73.7) < .5 ? -1. : 1.;
  float a = TAU*(ph + uPhase*floor(u_moveCycles + .5)*dir);
  vec2 orb = u_path < .5 ? vec2(cos(a), sin(a)) : vec2(sin(a), sin(2.*a));
  return .5 + (h - .5)*u_jitter*(1. - u_move) + .5*u_move*orb;   // always inside the cell
}
float vrMetric(vec2 d, float mt){ d = abs(d); return mt < .5 ? length(d) : mt < 1.5 ? (d.x + d.y)*.7071 : max(d.x, d.y); }
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7*u_scale*.5 + 1e-6;   // once, outside every branch (in cells)
  float st = floor(u_style + .5), mt = st > 4.5 ? 0. : floor(u_metric + .5);   // stones: always euclidean
  vec2 g = rot(u_angle + T*floor(u_spin + .5))*p*u_scale*.5;
  if(u_warp > 0.){ vec2 w = g*u_warpScale/u_scale*2.; g += u_warp*.45*(vec2(vnoise3(vec3(w, 1.3)), vnoise3(vec3(w, 7.9))) - .5)*2.; }
  if(u_wobble > 0.){                            // stone outlines wobble: a closed loop through noise
    float wa = T*floor(u_wobbleCycles + .5);
    vec2 w = g*1.7 + .6*vec2(cos(wa), sin(wa));
    g += u_wobble*.18*(vec2(vnoise3(vec3(w, 4.1)), vnoise3(vec3(w, 11.7))) - .5)*2.;
  }
  vec2 c = floor(g), f = g - c, mr = vec2(0.), mc = vec2(0.);
  float F1 = 9., F2 = 9.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 o = vec2(float(i), float(j)), r = o + vrPoint(c + o) - f;
    float d = vrMetric(r, mt);
    if(d < F1){ F2 = F1; F1 = d; mr = r; mc = c + o; } else if(d < F2) F2 = d;
  }
  // border distance: exact (to the bisector) for euclidean, half the F2−F1 gap otherwise
  // (stones also take a smooth minimum over the bisectors, which rounds every corner, and the
  // outward normal of the nearest edges, for the lit and shadowed rims)
  float bd = 9., bdR = 9., rk = max(u_round, 1e-4);
  vec2 nsum = vec2(0.);
  if(mt < .5){
    for(int j = -2; j <= 2; j++) for(int i = -2; i <= 2; i++){
      vec2 o = mc - c + vec2(float(i), float(j)), r = o + vrPoint(c + o) - f;
      if(dot(mr - r, mr - r) > 1e-5){
        vec2 n = normalize(r - mr);
        float d = dot(.5*(mr + r), n);
        bd = min(bd, d); bdR = smin(bdR, d, rk); nsum += n*exp(-d*20.);
      }
    }
  } else { bd = (F2 - F1)*.5; bdR = bd; }
  float cellH = hash12(mc + 3.1), off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg; vec3 glow = vec3(0.);
  vec3 cellC = pal(off + (u_colourBy < .5 ? cellH : F1)*u_colSpan);
  vec3 bc = pal(u_borderPos + off), borderC = mix(bc, vec3(0.), u_borderDark);
  float bw = u_borderW*.5, sw = px + u_soft*.15;
  float edge = u_borderW > 0. ? 1. - smoothstep(bw - sw, bw + sw, bd) : 0.;
  if(st < .5){                                  // flat cells
    col = vec4(cellC*mix(1., .55 + .45*smoothstep(0., .25, bd), u_bevel), 0.);
    col = bgOver(col, borderC, edge);
  } else if(st < 1.5){                          // borders only
    col = bgOver(bg, bc, edge);
  } else if(st < 2.5){                          // distance shading: domes
    col = vec4(cellC*mix(.12, 1.1, sqrt(clamp(bd*2.2, 0., 1.)))*(u_colourBy < .5 ? 1. : 1.2 - F1*.6), 0.);
    col = bgOver(col, borderC, edge);
  } else if(st < 3.5){                          // cracks
    col = vec4(cellC*(.75 + .25*hash12(mc + 9.7))*mix(1., .5 + .5*smoothstep(0., .15, bd), max(u_bevel, .4)), 0.);
    col = bgOver(col, borderC, edge);
  } else if(st > 4.5){                          // cartoon stones
    float sd = bdR - u_borderW*.5, si = sd - u_inkW;   // into the stone; inside its outline
    vec2 L = rot(u_angle + T*floor(u_spin + .5))*vec2(cos(u_lightAngle), sin(u_lightAngle)), P = vec2(-L.y, L.x);
    float fc = dot(normalize(nsum + 1e-6), L);   // +1 where the edge faces the light
    vec3 dark = cellC*.55, lite = mix(cellC, vec3(1.), .45), sc = cellC;
    float shd = (1. - smoothstep(-px, px, si - u_rimW*.8*clamp((-fc - .15)*1.6, 0., 1.)))*floor(u_tones + .5);
    float rim = 1. - smoothstep(-px, px, si - u_rimW*clamp((fc - .1)*1.6, 0., 1.));
    sc = mix(sc, dark, shd); sc = mix(sc, lite, rim);
    vec2 q = -mr;                                // from the stone's point
    float sk = 0., pt = 0., ns = floor(u_strokes + .5), np = floor(u_pits + .5);
    for(int k = 0; k < 4; k++){
      float fk = float(k);
      vec3 h = vec3(hash12(mc + fk*5.3 + 1.7), hash12(mc + fk*7.1 + 3.9), hash12(mc + fk*2.9 + 8.3));
      if(fk < ns){                               // short strokes on the lit side, along the rim
        vec2 sc0 = L*(.1 + .12*h.x) + P*(h.y - .5)*.3, ax = normalize(P + L*(h.z - .5)*.6);
        vec2 dv = q - sc0;
        float t = clamp(dot(dv, ax), -(.04 + .05*h.z), .04 + .05*h.z);
        sk = max(sk, 1. - smoothstep(.016 - px, .016 + px, length(dv - ax*t)));
      }
      if(fk < np){                               // pits: small dark dots anywhere on the stone
        vec2 pc = (h.yz - .5)*.42;
        pt = max(pt, 1. - smoothstep(.018 + .016*h.x - px, .018 + .016*h.x + px, length(q - pc)));
      }
    }
    float inner = smoothstep(.01, .03, si);      // keep the marks off the outline
    sc = mix(sc, mix(lite, vec3(1.), u_shine), sk*inner);
    sc = mix(sc, dark*.75, pt*inner*(1. - sk));
    vec3 inkC = mix(borderC, vec3(0.), .7);
    col = vec4(mix(borderC, inkC, smoothstep(-px, px, sd)), 0.);
    col = bgOver(col, sc, smoothstep(-px, px, si));
    edge = 1. - smoothstep(-px, px, sd);
  } else {                                      // F2−F1 ridges
    float r = exp(-(F2 - F1)*u_ridgeScale);
    col = bgOver(bg, pal(off + (1. - r)*u_colSpan + cellH*.15), r);
  }
  if(u_glow > 0.) glow += bc*u_glow*.6*exp(-max(bd - bw, 0.)*10.)*(1. - edge);
  return bgDone(col + vec4(glow, 0.));
}`
},
metaballs: {
  name:'Metaballs', kind:'2d', bg:true,
  params:[
    ['style','Style: flat fill · glossy · outline · contour bands · glow',0,4,1,1,I],
    ['count','Balls',1,32,1,9,I], ['size','Ball size',.02,.6,.005,.17], ['sizeVar','Size variation',0,1,.01,.5],
    ['thresh','Threshold',.2,4,.01,1], ['soft','Softness',0,1,.01,0],
    ['spreadX','Spread X (share of the frame)',0,1.2,.005,.55], ['spreadY','Spread Y (share of the frame)',0,1.2,.005,.85],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['maxFreq','Orbit speed (most cycles / loop)',1,6,1,1,I], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['wobble','Size wobble',0,1,.01,.2], ['wobbleCycles','Wobble cycles / loop',1,8,1,2,I],
    ['lineW','Line width (outline, bands)',.002,.05,.001,.01], ['bandGap','Band spacing (contours)',.05,2,.01,.35],
    ['bump','Gloss bump',0,3,.01,1.2], ['spec','Highlight',0,2,.01,.9], ['rim','Rim light',0,1.5,.01,.4], ['lightAngle','Light angle',-3.14,3.14,.01,.8],
    ['colStep','Colour step per ball (palette)',0,1,.005,.08], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['glow','Glow',0,3,.01,.3],
  ],
  groups:{cx:'Layout', cy:'Layout', spreadX:'Layout', spreadY:'Layout', maxFreq:'Animation', wobble:'Animation',
    bump:'Colour & shading', rim:'Colour & shading', lightAngle:'Colour & shading', soft:'Glow & effects'},
  glsl: `
// Metaballs: lava-lamp blobs that merge and split. Every ball adds r²/(d² + .3r²) to a field (inverse
// square with a softened core, so centres are smooth) and the surface
// is where the field crosses the threshold; the field's gradient gives the distance to that surface
// (for an antialiased edge at any size) and a fake normal (for the glossy style). Colours blend
// between balls by how much each contributes. Flat fill, glossy, outline, contour bands (isolines of
// the field, filled band by band) or glow. The background is optional (Transparent for layering).
// Seamless: each ball follows a Lissajous orbit whose two frequencies are whole numbers of cycles per
// loop, sizes wobble in whole cycles, and the view rotates whole turns.
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float st = floor(u_style + .5), N = floor(u_count + .5), mf = floor(u_maxFreq + .5), ar = uRes.x/uRes.y;
  float wc = floor(u_wobbleCycles + .5), off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec2 q = rot(T*floor(u_spin + .5))*(p - vec2(u_cx, u_cy));
  float f = 0., ws = 0.;
  vec2 g = vec2(0.);
  vec3 cs = vec3(0.);
  for(int j = 0; j < 32; j++){
    float i = float(j);
    if(i >= N) break;
    float h1 = hash11(i*7.13 + .5), h2 = hash11(i*3.71 + 9.1), h3 = hash11(i*5.37 + 2.3), h4 = hash11(i*1.93 + 4.7), h5 = hash11(i*8.11 + .3);
    float fa = 1. + floor(h1*mf), fb = (1. + floor(h2*mf))*(h4 < .5 ? -1. : 1.);   // whole cycles per loop
    vec2 c = vec2(u_spreadX*ar*sin(T*fa + h3*TAU), u_spreadY*sin(T*fb + h5*TAU));
    float r = u_size*(1. + u_sizeVar*(hash11(i*2.9 + 6.) - .5)*1.4)*(1. + u_wobble*.3*sin(T*wc + h3*TAU));
    vec2 v = q - c;
    float den = dot(v, v) + .3*r*r, w = r*r/den;   // a softened core: flat at the centre, no spike
    f += w; g -= 2.*w*v/den;
    cs += pal(off + i*u_colStep)*w; ws += w;
  }
  vec3 fillC = cs/max(ws, 1e-6); vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg;
  float thr = u_thresh, gl = max(length(g), 1e-6), de = (f - thr)/gl;   // signed distance to the surface (+ inside)
  float sw = px + u_soft*.06, cov = smoothstep(-sw, sw, de);
  if(st < .5){                                  // flat fill
    col = bgOver(bg, fillC, cov);
  } else if(st < 1.5){                          // glossy: a dome whose slope fades inside, so only the rims bend
    vec3 n = normalize(vec3(-g*u_bump*.1*exp(-max(f - thr, 0.)*1.5), 1.)), L = normalize(vec3(cos(u_lightAngle), sin(u_lightAngle), 1.2));
    float dif = clamp(dot(n, L), 0., 1.), sp = pow(clamp(dot(reflect(-L, n), vec3(0., 0., 1.)), 0., 1.), 40.);
    col = bgOver(bg, fillC*(.35 + .75*dif) + u_spec*sp + u_rim*pow(1. - n.z, 2.)*pal(off + .5), cov);
  } else if(st < 2.5){                          // outline
    col = bgOver(bg, fillC, 1. - smoothstep(-px, px, abs(de) - u_lineW*.5));
  } else if(st < 3.5){                          // contour bands: isolines of the field, filled band by band
    float t = (f/thr - 1.)/u_bandGap, bi = floor(t);
    vec3 band = mix(fillC, pal(off + bi*.125 + .3), .5)*(mod(bi, 2.) < .5 ? 1. : .8);
    col = bgOver(bg, band, cov);
    float dl = abs(fract(t + .5) - .5)*u_bandGap*thr/gl - u_lineW*.5;
    col = bgOver(col, fillC*.35, (1. - smoothstep(-px, px, dl))*(t >= 0. ? 1. : exp(t*.8)));
  } else {                                      // glow: the whole field lights up, brightest at the cores
    float e = 1. - exp(-f/thr*(1. + u_glow*2.));
    col.rgb += fillC*e*e*1.2;
    col = bgOver(col, fillC*1.25 + .15, cov*.6);
  }
  if(u_glow > 0. && st < 3.5) col.rgb += fillC*u_glow*.5*pow(clamp(f/thr, 0., 1.), 2.)*(1. - cov);
  return bgDone(col);
}`
},
fractal: {
  name:'Fractal flythrough', kind:'2d', group:'forms', bg:true,
  params:[
    ['mode','Fractal: kaleidoscopic IFS · Mandelbox',0,1,1,0,I],
    ['foldType','IFS folds: sort (Menger-like) · tetra (Sierpinski) · mirror only',0,2,1,0,I],
    ['iters','Iterations',2,16,1,8,I],
    ['scale','IFS scale',1.2,4,.005,2],
    ['offX','IFS offset X',0,3,.005,1], ['offY','IFS offset Y',0,3,.005,1], ['offZ','IFS offset Z',0,3,.005,1],
    ['rotA','Rotation per iteration (XY)',-3.14,3.14,.005,.3], ['rotB','Rotation per iteration (YZ)',-3.14,3.14,.005,.15],
    ['endShape','IFS end shape: box · sphere',0,1,1,0,I], ['endSize','IFS end shape size',.1,2,.005,1],
    ['mbScale','Mandelbox scale',-3,3,.005,-1.8], ['mbMinR','Mandelbox inner radius',.05,1,.005,.5],
    ['size','Fractal size',.1,4,.005,1], ['cell','Repeat cell (world units)',.5,8,.01,2],
    ['folds','Kaleidoscope folds around the flight axis',1,12,1,1,I],
    ['tunnel','Tunnel radius (carved round the flight path)',0,2,.005,.35],
    ['shiftX','Lattice shift X',-2,2,.005,0], ['shiftY','Lattice shift Y',-2,2,.005,0],
    ['speed','Cells flown / loop',0,16,1,2,I], ['sway','Path sway',0,2,.005,.3], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['roll','Roll turns / loop',-4,4,1,0,I], ['bank','Bank into turns',0,2,.01,.5], ['twist','Twist turns / loop',-4,4,1,0,I],
    ['morph','Morph (fold angles and scale)',0,1,.005,.25], ['morphCycles','Morph cycles / loop',1,8,1,1,I],
    ['lens','Lens (focal length)',.5,3,.01,1.3],
    ['steps','March steps',30,240,1,110,I], ['stepF','Step size (lower = safer)',.3,1,.01,.8], ['far','View distance',2,60,.1,16],
    ['colourBy','Colour by orbit trap: point · plane · shell',0,2,1,0,I], ['trapScale','Trap colour scale',.05,4,.01,1.1],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['spec','Highlight',0,2,.01,.5], ['rim','Rim light',0,2,.01,.4], ['ao','Occlusion (from the step count)',0,1.5,.01,.7],
    ['fog','Fog',0,1,.005,.12], ['glow','Glow (near misses)',0,3,.01,.6], ['glowTight','Glow tightness',2,80,.5,20],
    ['glowPos','Glow colour (palette pos)',0,1,.005,.5],
  ],
  groups:{size:'Layout', cell:'Layout', shiftX:'Layout', shiftY:'Layout', lens:'Layout', steps:'Layout', stepF:'Layout', far:'Layout',
    bank:'Animation', morph:'Animation', glowTight:'Glow & effects'},
  glsl: `
// Fractal flythrough: a raymarched flight through an endless fractal, the demoscene / Shadertoy
// fractal tunnel. A kaleidoscopic IFS (fold, rotate, scale, offset, repeated) or a Mandelbox fills a
// mirrored lattice that repeats forever; a tunnel is carved round the flight path so the camera never
// hits anything, and an optional kaleidoscope folds space round the flight axis. Coloured by an orbit
// trap through the palette, with glow along near misses, occlusion from the step count, and fog toward
// the background (so Transparent works).
// Seamless: the camera flies a whole number of lattice cells per loop (the lattice repeats, so the
// last frame meets the first), the path sways, twists and rolls in whole cycles of that loop length,
// and the fold angles and scale morph in whole cycles.
float ffP, ffD, ffSc, ffMb;
mat2 ffRa, ffRb;
vec3 ffOff;
vec2 ffPath(float z){                         // the flight path's sideways offset, periodic in the loop length
  float a = TAU*z/ffD*floor(u_swayCycles + .5);
  return u_sway*vec2(sin(a), .6*sin(2.*a + 1.3));
}
vec2 ffKifs(vec3 p, float N, float cb){        // kaleidoscopic IFS: (distance, orbit trap)
  float s = 1., tr = 1e9, ft = floor(u_foldType + .5);
  for(int i = 0; i < 16; i++){
    if(float(i) >= N) break;
    if(ft > .5 && ft < 1.5){                   // tetrahedral folds (Sierpinski)
      if(p.x + p.y < 0.) p.xy = -p.yx;
      if(p.x + p.z < 0.) p.xz = -p.zx;
      if(p.y + p.z < 0.) p.zy = -p.yz;
    } else {
      p = abs(p);
      if(ft < .5){ if(p.x < p.y) p.xy = p.yx; if(p.x < p.z) p.xz = p.zx; if(p.y < p.z) p.yz = p.zy; }
    }
    p.xy = ffRa*p.xy; p.yz = ffRb*p.yz;
    p = p*ffSc - ffOff*(ffSc - 1.);
    s *= ffSc;
    tr = min(tr, cb < .5 ? length(p) : cb < 1.5 ? abs(p.z) : abs(length(p) - 1.));
  }
  float d = u_endShape < .5 ? sdBoxR(p, vec3(u_endSize), 0.) : length(p) - u_endSize;
  return vec2(d/s, tr);
}
vec2 ffMandelbox(vec3 p, float N, float cb){   // Mandelbox (box fold, sphere fold, scale, add the point back)
  float S = ffMb, mr2 = u_mbMinR*u_mbMinR, tr = 1e9;
  vec4 z = vec4(p, 1.), c = z, sv = vec4(S, S, S, abs(S))/mr2;
  for(int i = 0; i < 16; i++){
    if(float(i) >= N) break;
    z.xyz = clamp(z.xyz, -1., 1.)*2. - z.xyz;
    z *= clamp(max(mr2/max(dot(z.xyz, z.xyz), 1e-6), mr2), 0., 1.);
    z.xy = ffRa*z.xy; z.yz = ffRb*z.yz;
    z = z*sv + c;
    tr = min(tr, cb < .5 ? length(z.xyz) : cb < 1.5 ? abs(z.z) : abs(length(z.xyz) - 1.));
  }
  return vec2((length(z.xyz) - abs(S - 1.))/z.w - pow(abs(S), 1. - N), tr*.1);
}
vec2 ffMap(vec3 w){
  vec3 q = vec3(w.xy - ffPath(w.z), w.z);      // relative to the flight path: the tunnel's axis
  float rr = length(q.xy), nf = floor(u_folds + .5);
  q.xy = rot(TAU*floor(u_twist + .5)*w.z/ffD)*q.xy;
  if(nf >= 2.){ float sec = TAU/nf, a = abs(mod(atan(q.y, q.x) + sec*.5, sec) - sec*.5); q.xy = rr*vec2(cos(a), sin(a)); }
  vec3 c = abs(mod(q + vec3(u_shiftX, u_shiftY, 0.) + ffP, 2.*ffP) - ffP);   // mirrored lattice: no seams
  float sz = u_size, N = floor(u_iters + .5), cb = floor(u_colourBy + .5);
  vec2 f = u_mode < .5 ? ffKifs(c/sz, N, cb) : ffMandelbox(c/sz, N, cb);
  f.x *= sz;
  if(u_tunnel > 0.) f.x = max(f.x, u_tunnel - rr);
  return f;
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;        // once, outside every branch
  float sp = floor(u_speed + .5), mc = floor(u_morphCycles + .5), mo = u_morph;
  ffP = u_cell; ffD = max(sp, 1.)*2.*ffP;
  ffRa = rot(u_rotA + mo*.35*sin(T*mc)); ffRb = rot(u_rotB + mo*.35*cos(T*mc));
  ffSc = max(u_scale + mo*.12*sin(T*mc + 1.7), 1.05);
  float mb = u_mbScale + mo*.15*sin(T*mc + 1.7);
  ffMb = (mb < 0. ? -1. : 1.)*max(abs(mb), 1.1);
  ffOff = vec3(u_offX, u_offY, u_offZ);
  // camera: flies sp cells (each 2 × cell long) per loop along the swaying path, looking ahead
  float zc = uPhase*sp*2.*ffP;
  vec3 ro = vec3(ffPath(zc), zc), ww = normalize(vec3(ffPath(zc + .5), zc + .5) - ro);
  vec2 acc = ffPath(zc + .5) - 2.*ffPath(zc) + ffPath(zc - .5);
  float rl = T*floor(u_roll + .5) - u_bank*acc.x*8.;
  vec3 uu = normalize(cross(ww, vec3(sin(rl), cos(rl), 0.))), vv = cross(uu, ww);
  vec3 rd = normalize(p.x*uu + p.y*vv + u_lens*ww);
  float N = floor(u_steps + .5), off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles), pa = px/u_lens;
  float t = 0., hit = -1., tr = 0., i = 0.;
  vec3 glowC = vec3(0.);
  for(int k = 0; k < 240; k++){
    if(float(k) >= N) break;
    vec2 m = ffMap(ro + rd*t);
    if(m.x < max(.0004, t*pa*.5)){ hit = t; tr = m.y; break; }
    if(u_glow > 0.) glowC += pal(off + m.y*u_trapScale + u_glowPos)*exp(-m.x*u_glowTight - t*u_fog);
    t += m.x*u_stepF; i += 1.; tr = m.y;
    if(t > u_far) break;
  }
  if(hit < 0. && t <= u_far) hit = t;           // out of steps in a crevice: shade it (occlusion darkens it)
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg;
  if(hit > 0.){
    vec3 pos = ro + rd*hit;
    vec2 h = vec2(1., -1.)*max(.0005, hit*pa)*.5;
    vec3 n = normalize(h.xyy*ffMap(pos + h.xyy).x + h.yyx*ffMap(pos + h.yyx).x + h.yxy*ffMap(pos + h.yxy).x + h.xxx*ffMap(pos + h.xxx).x);
    vec3 L = normalize(-rd + .45*vv + .2*uu);   // a lamp just above the camera
    float dif = clamp(dot(n, L), 0., 1.), fr = pow(1. - clamp(dot(n, -rd), 0., 1.), 3.);
    float spc = pow(clamp(dot(reflect(rd, n), L), 0., 1.), 32.), ao = 1./(1. + u_ao*i*.04);
    col = vec4((pal(off + tr*u_trapScale)*(.12 + .88*dif) + u_spec*spc + u_rim*fr*pal(off + u_glowPos))*ao, 0.);
    col = bgOver(col, bg, max(1. - exp(-hit*u_fog), smoothstep(u_far*.6, u_far, hit)));
  }
  return bgDone(col + vec4(glowC*u_glow*.03, 0.));
}`
},
droste: {
  name:'Droste spiral', kind:'2d', bg:true,
  params:[
    ['style','Content: rings · tiles · petals · frames',0,3,1,3,I],
    ['strands','Strands (spiral arms)',0,8,1,1,I], ['flip','Twist the other way',0,1,1,0,B],
    ['ratio','Scale ratio (each copy this much smaller)',1.5,20,.01,4],
    ['zoomCycles','Zoom periods / loop (minus = out)',-4,4,1,1,I], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['bands','Bands per period',1,12,1,3,I], ['segs','Segments around',1,32,1,12,I],
    ['lineW','Line width',0,.2,.002,.03],
    ['petalLen','Petal length',.2,1.2,.01,.9], ['petalWid','Petal width',.2,1.2,.01,.8],
    ['sides','Frame sides',3,10,1,4,I], ['frameW','Frame width (share of a period)',.05,.6,.005,.22],
    ['matW','Mat width (share of a period)',0,.4,.005,.1], ['bevel','Bevel',0,1,.01,.6],
    ['colSpan','Colour span (palette)',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['alt','Alternate shading',0,1,.01,.3], ['depthFade','Darken toward the centre',0,1,.01,.3], ['hole','Centre hole',0,.5,.005,0],
  ],
  groups:{cx:'Layout', cy:'Layout', hole:'Layout', depthFade:'Colour & shading'},
  glsl: `
// Droste spiral: the Escher "Print Gallery" effect, a picture that contains itself, twisted into a
// spiral and zooming in forever. The plane goes through the complex log (rings become straight
// bands), is multiplied by a complex number that turns one full turn into one scale period per strand
// (the twist), and content is drawn in that repeating strip: rings, tiles, petals, or picture frames
// (a frame round a picture of itself). Antialiased with the exact pixel size through the map.
// Seamless: one loop zooms a whole number of scale periods (the strip repeats, so the last frame meets
// the first) and turns whole turns; a full turn round the centre lands on the same strip (the twist
// maps it to one scale period per strand), so the spiral never shows a seam.
vec2 dsMul(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;         // once, outside every branch
  float st = floor(u_style + .5), R = max(u_ratio, 1.05), L = log(R);
  float n = floor(u_strands + .5)*(u_flip > .5 ? -1. : 1.);
  vec2 z = p - vec2(u_cx, u_cy);
  float r = max(length(z), 1e-6);
  vec2 c = vec2(1., -n*L/TAU);                  // the twist: a full turn (2πi) becomes n·L + 2πi
  vec2 u = dsMul(vec2(log(r), atan(z.y, z.x)), c) + vec2(-L*uPhase*floor(u_zoomCycles + .5), TAU*uPhase*floor(u_spin + .5));
  float pu = px*length(c)/r;                    // one pixel, in strip units
  float s = u.x/L, a = u.y/TAU, fs = fract(s), fa = fract(a);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float nb = floor(u_bands + .5), ns = floor(u_segs + .5);
  if(st > .5 && st < 2.5){ nb = 2.*max(1., floor(nb*.5 + .5)); ns = 2.*max(1., floor(ns*.5 + .5)); }   // even, so the pattern meets itself
  float cw = L/nb, ca = TAU/ns;                 // one cell, in strip units
  float bi = floor(fs*nb), sj = floor(fa*ns), lx = fract(fs*nb), ly = fract(fa*ns);
  vec3 col;
  if(st < .5){                                  // rings: bands across a period, segments round the turn
    col = pal(off + bi/nb*u_colSpan)*(1. - u_alt*.35*mod(bi + sj, 2.));
    float dl = min(min(lx, 1. - lx)*cw, min(ly, 1. - ly)*ca);
    col *= mix(.25, 1., smoothstep(u_lineW*.5 - pu, u_lineW*.5 + pu, dl));
  } else if(st < 1.5){                          // tiles: a checkerboard with bevelled edges
    float ck = mod(bi + sj, 2.), e = min(min(lx, 1. - lx)*cw, min(ly, 1. - ly)*ca);
    col = pal(off + ck*.5*u_colSpan + bi/nb*.12)*(1. - u_alt*.3*ck);
    col *= 1. + u_bevel*.35*(smoothstep(0., cw*.25, e) - .5)*sign(ly - lx + .0001);
    col *= mix(.2, 1., smoothstep(u_lineW*.5 - pu, u_lineW*.5 + pu, e));
  } else if(st < 2.5){                          // petals: ellipses in staggered rows
    float ry = fract(fa*ns + mod(bi, 2.)*.5);
    vec2 q = vec2((lx - .5)*cw, (ry - .5)*ca), rr = vec2(cw, ca)*.5*vec2(u_petalLen, u_petalWid);
    float d = (length(q/rr) - 1.)*min(rr.x, rr.y);
    vec3 pc = pal(off + bi/nb*u_colSpan + .1)*(.55 + .55*(lx + .2)), gap = pal(off + .5)*.18;
    pc *= 1. - u_alt*.3*mod(floor(fa*ns + mod(bi, 2.)*.5), 2.);
    col = mix(gap, pc, 1. - smoothstep(-pu, pu, d));
    col = mix(col, pc*.35, (1. - smoothstep(u_lineW*.25 - pu, u_lineW*.25 + pu, abs(d)))*step(.001, u_lineW));
  } else {                                      // frames: a polygon frame round a picture of itself
    vec2 zp = exp(L*(fs - 1.))*vec2(cos(u.y), sin(u.y));   // radius from 1/R to 1
    float nsd = floor(u_sides + .5), sec = TAU/nsd, th = atan(zp.y, zp.x) - PI*.5;
    float ph = mod(th + sec*.5, sec) - sec*.5, pn = length(zp)*cos(ph)/cos(sec*.5);
    if(pn >= 1.) pn /= R;
    if(pn >= 1.) pn /= R;
    float t = log(pn*R)/L, pt = pu/L;           // 0 at the window holding the next copy, 1 at the frame's outer edge
    float f0 = 1. - u_frameW, m0 = f0 - u_matW;
    float side = cos(th - ph - 2.4);            // which way this edge faces the light
    vec3 frameC = pal(off + .05)*(.8 + u_bevel*.45*side*(t > f0 + u_frameW*.5 ? 1. : -1.));
    vec3 matC = mix(pal(off + .55), vec3(1.), .7);
    vec3 picC = pal(off + .3 + t*.4*u_colSpan)*(.7 + .3*cos(th*2.));
    col = picC;
    col = mix(col, matC, smoothstep(m0 - pt, m0 + pt, t));
    col = mix(col, matC*.55, (1. - smoothstep(0., pt*2., abs(t - f0)))*.6);   // shadow line under the frame
    col = mix(col, frameC, smoothstep(f0 - pt, f0 + pt, t));
    col *= 1. - .5*smoothstep(1. - u_lineW - pt, 1. - pt, t);                // dark outer edge
  }
  col = mix(pal(off + .25*u_colSpan)*.5, col, smoothstep(.6, .15, pu/(st > 2.5 ? L*.25 : cw)));   // detail too fine to draw near the centre
  col *= mix(1., smoothstep(0., .7, r), u_depthFade);
  if(u_hole > 0.) col = mix(background(gl_FragCoord.xy/uRes), col, smoothstep(u_hole*.6, u_hole, r));
  return col;
}`
},
hyperbolic: {
  name:'Hyperbolic tiling', kind:'2d', bg:true,
  params:[
    ['p','Polygon sides (p)',3,12,1,7,I], ['q','Polygons per vertex (q, raised if needed to stay hyperbolic)',3,12,1,3,I],
    ['model','Model: Poincaré disk · upper half-plane · band',0,2,1,0,I],
    ['radius','Disk radius / band half-width',.2,1.5,.005,.54], ['angle','Angle',-3.14,3.14,.01,0],
    ['motion','Motion: slide one tile (tumbles for odd sides) · turn about a vertex · spin about a tile centre',0,2,1,0,I],
    ['moveCycles','Moves / loop',0,8,1,1,I],
    ['viewX','View offset X (hyperbolic)',-3,3,.01,0], ['viewY','View offset Y (hyperbolic)',-3,3,.01,0],
    ['iters','Fold iterations',4,60,1,30,I],
    ['colourBy','Colour by: alternating triangles · tile depth · wedges · alternating tiles',0,3,1,0,I],
    ['depthStep','Colour step per tile (depth)',0,.5,.005,.08],
    ['lineW','Edge line width',0,.15,.001,.025], ['triLines','Triangle lines',0,1,.01,0],
    ['lineCol','Line colour (palette pos)',0,1,.005,0], ['lineDark','Line darkness',0,1,.01,.8],
    ['shade','Shade toward tile edges',0,1,.01,.35],
    ['motif','Motif: none · dots · stars · fish',0,3,1,0,I], ['motifSize','Motif size',.1,1,.005,.5],
    ['motifPos','Motif colour (palette pos)',0,1,.005,.5],
    ['colSpan','Colour span (palette)',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['rimFade','Fade toward the rim',0,1,.01,.6],
  ],
  groups:{radius:'Layout', angle:'Layout', viewX:'Layout', viewY:'Layout', model:'Layout', motion:'Animation', iters:'Layout',
    rimFade:'Colour & shading', motifSize:'Shape'},
  glsl: `
// Hyperbolic tiling: Escher's Circle Limit, a {p,q} tiling of the hyperbolic plane (p-sided polygons,
// q meeting at each corner), tiles shrinking forever toward the rim. Drawn by folding: each pixel is
// reflected into a wedge round the centre and inverted in the polygon's edge circle, over and over,
// until it lands in one fundamental triangle; the folds counted give alternating fills and the tile's
// depth. Poincaré disk, upper half-plane or band model; edge and triangle lines, edge shading, and
// optional motifs (dots, stars, fish) in the triangle. Line widths and antialiasing use the hyperbolic
// pixel size, so lines thin toward the rim exactly as the tiles do.
// Seamless: the tiling moves by an isometry that ends on one of its own symmetries (a slide by one tile,
// a turn about a corner by one corner angle, or a spin about a tile's centre by one sector), a whole
// number of times per loop, so the last frame is the first.
vec2 hpMul(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
vec2 hpDiv(vec2 a, vec2 b){ return vec2(a.x*b.x + a.y*b.y, a.y*b.x - a.x*b.y)/max(dot(b, b), 1e-12); }
vec2 hpMove(vec2 z, vec2 P){ return hpDiv(z + P, vec2(1., 0.) + hpMul(vec2(P.x, -P.y), z)); }   // the isometry taking 0 to P
vec2 hpTurn(vec2 z, vec2 P, float a){ return hpMove(rot(-a)*hpMove(z, -P), P); }                // rotate by a about P
vec3 image(vec2 pp){
  float px = length(fwidth(pp)) + 1e-6;         // once, outside every branch
  float P = floor(u_p + .5), Q = floor(u_q + .5);
  Q = max(Q, floor(2.*P/(P - 2.) + 1e-4) + 1.);  // keep 1/p + 1/q < 1/2
  float sec = PI/P, cq = cos(PI/Q), sp = sin(sec);
  float D = 1./sqrt(1. - sp*sp/(cq*cq)), Rr = D*sp/cq;   // the edge circle: centre (D, 0), radius Rr, orthogonal to the rim
  float mE = D - Rr, tv = D*cos(sec) - sqrt(D*D*cos(sec)*cos(sec) - 1.);
  vec2 M = vec2(mE, 0.), V = tv*vec2(cos(sec), sin(sec));   // edge midpoint and corner of the fundamental triangle
  // screen → model → disk
  vec2 p = rot(u_angle)*pp, z;
  float md = floor(u_model + .5), ds, inside, pin;   // inside: distance to the model's edge; pin: a pixel in those units
  if(md < .5){ z = p/u_radius; ds = 1./u_radius; inside = 1. - length(z); pin = px*ds; }
  else if(md < 1.5){
    vec2 w = vec2(p.x, p.y + 1.)/u_radius;      // the real axis along the bottom of the frame
    z = hpDiv(w - vec2(0., 1.), w + vec2(0., 1.)); ds = 2./max(dot(w + vec2(0., 1.), w + vec2(0., 1.)), 1e-9)/u_radius; inside = w.y; pin = px/u_radius;
  } else {
    vec2 w = vec2(p.y, -p.x)*PI*.5/u_radius;    // a vertical band, |x| < half-width
    vec2 e = vec2(exp(w.x)*cos(w.y), exp(w.x)*sin(w.y));   // tanh(w/2) = (e^w − 1)/(e^w + 1)
    z = hpDiv(e - vec2(1., 0.), e + vec2(1., 0.));
    vec2 om = vec2(1., 0.) - hpMul(z, z); ds = length(om)*.5*PI*.5/u_radius; inside = PI*.5 - abs(w.y); pin = px*PI*.5/u_radius;
  }
  float zz = dot(z, z);
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  if(zz >= 1.) return bgDone(bg);
  float ph = px*ds*2./(1. - zz);                // one pixel, in hyperbolic length
  // view offset, then the loop's motion
  vec2 vo = vec2(u_viewX, u_viewY);
  float vl = length(vo);
  if(vl > 1e-4) z = hpMove(z, tanh(vl*.5)*vo/vl);
  float s = uPhase*floor(u_moveCycles + .5), mo = floor(u_motion + .5);
  if(mo < .5){
    if(mod(P, 2.) < .5) z = hpMove(z, vec2(tanh(s*atanh(1./D)), 0.));   // slide one tile: 0 → the next tile's centre
    else z = hpTurn(z, M, PI*s);                // odd sides: a half-turn about the edge midpoint
  } else if(mo < 1.5) z = hpTurn(z, V, TAU/Q*s);
  else z = rot(TAU/P*s)*z;
  // fold into the fundamental triangle
  float par = 0., depth = 0., wedge = 0., N = floor(u_iters + .5);
  for(int i = 0; i < 60; i++){
    if(float(i) >= N) break;
    float a = atan(z.y, z.x), k = floor(a/(2.*sec));
    a -= k*2.*sec;
    wedge = k*2.;
    if(a > sec){ a = 2.*sec - a; par += 1.; wedge += 1.; }
    z = length(z)*vec2(cos(a), sin(a));
    vec2 v = z - vec2(D, 0.);
    float l2 = dot(v, v);
    if(l2 >= Rr*Rr) break;
    z = vec2(D, 0.) + v*(Rr*Rr/l2); par += 1.; depth += 1.;
  }
  float pf = ph*(1. - dot(z, z))*.5;            // that pixel, in the folded triangle
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles), cb = floor(u_colourBy + .5);
  float de = length(z - vec2(D, 0.)) - Rr;      // distance to the tile's edge
  vec3 col = cb < .5 ? pal(off + mod(par, 2.)*.5*u_colSpan)
           : cb < 1.5 ? pal(off + depth*u_depthStep*u_colSpan)
           : cb < 2.5 ? pal(off + floor(wedge*.5)/P*u_colSpan)*(1. - .25*mod(wedge, 2.))
           : pal(off + mod(depth, 2.)*.5*u_colSpan);
  col *= mix(1., .45 + .55*smoothstep(0., mE*.6, de), u_shade);
  // motifs, in the triangle (mirrored copies make the pattern)
  float mt = floor(u_motif + .5);
  if(mt > .5){
    float dm;
    vec2 G = (M + V)/3.;
    if(mt < 1.5) dm = length(z - G) - u_motifSize*mE*.3;
    else if(mt < 2.5){ float a = atan(z.y, z.x)/sec; dm = length(z) - mix(mE*.25, length(V)*.95, pow(clamp(a, 0., 1.), 3.))*u_motifSize; }
    else {
      vec2 ax = vec2(cos(sec*.5), sin(sec*.5)), q = z - G; q = vec2(dot(q, ax), dot(q, vec2(-ax.y, ax.x)));   // along the wedge
      float L = length(V)*u_motifSize*.9;
      float body = sdEllipsoid(vec3(q, 0.), vec3(L*.3, L*.13, 1.));
      vec2 tq = q + vec2(L*.38, 0.); float tail = max(abs(tq.y) - (L*.14 - tq.x*.9), abs(tq.x) - L*.1);
      dm = smin(body, tail, L*.04);
      col = mix(col, vec3(0.), (1. - smoothstep(-pf, pf, length(q - vec2(L*.17, L*.03)) - L*.03))*step(dm, 0.));   // the eye
    }
    vec3 mc = pal(off + u_motifPos + mod(par, 2.)*.1);
    col = mix(col, mc, 1. - smoothstep(-pf, pf, dm));
  }
  // lines: the tile's edge, and (optionally) the triangle's sides
  vec3 lc = pal(off + u_lineCol)*(1. - u_lineDark);
  if(u_lineW > 0.) col = mix(col, lc, 1. - smoothstep(u_lineW*.5 - pf, u_lineW*.5 + pf, abs(de)));
  if(u_triLines > 0.){
    float dt = min(abs(z.y), abs(dot(z, vec2(-sin(sec), cos(sec)))));
    col = mix(col, lc, u_triLines*(1. - smoothstep(u_lineW*.25 - pf, u_lineW*.25 + pf, dt)));
  }
  // toward the rim the tiles shrink below a pixel: fade to an even tone, then antialias the rim itself
  col = mix(col, mix(pal(off + .25*u_colSpan), lc, .3)*.8, u_rimFade*smoothstep(.15, .8, ph));
  return bgDone(bgOver(bg, col, smoothstep(0., pin*1.5, inside)));
}`
},
iridescent: {
  name:'Iridescent film', kind:'2d', bg:true,
  params:[
    ['style','Mode: soap film · bubbles · oil slick · holo foil',0,3,1,0,I],
    ['thick','Film thickness (nm)',50,1500,1,450], ['thickVar','Thickness swirl (nm)',0,900,1,280],
    ['drain','Drain gradient (thinner at the top)',0,1,.01,.7], ['ior','Refractive index',1.1,2,.005,1.33],
    ['tilt','Viewing angle',0,1.4,.01,.3],
    ['scale','Swirl scale',.3,8,.01,2.6], ['warp','Swirl warp',0,2,.01,1.1],
    ['flowCycles','Swirl cycles / loop',0,6,1,1,I], ['scrollCycles','Drain scroll (periods / loop)',-4,4,1,1,I],
    ['bubbles','Bubbles',1,24,1,7,I], ['bubbleSize','Bubble size',.03,.5,.005,.2], ['sizeVar','Size variation',0,1,.01,.6],
    ['orbit','Bubble drift',0,1.2,.01,.5], ['orbitCycles','Drift speed (most cycles / loop)',1,4,1,1,I], ['spin','Bubble spin turns / loop',-4,4,1,1,I],
    ['oilCover','Oil coverage',0,1,.01,.55],
    ['facets','Foil facets',2,60,.1,14], ['crinkle','Foil crinkle',0,1,.01,.6],
    ['lightAngle','Light angle',-3.14,3.14,.01,.8], ['lightSpin','Light turns / loop',-4,4,1,0,I],
    ['spec','Highlight',0,2,.01,.8], ['rim','Rim light (bubbles)',0,2,.01,.6], ['bright','Brightness',.2,3,.01,1],
    ['colourMode','Colour: physical interference · palette',0,1,1,0,I], ['palSpan','Palette span (palette colour)',.1,4,.01,1],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{thick:'Shape', thickVar:'Shape', ior:'Shape', tilt:'Shape', bubbleSize:'Shape', orbit:'Animation', facets:'Shape', crinkle:'Shape',
    lightAngle:'Colour & shading', bright:'Colour & shading'},
  glsl: `
// Iridescent film: thin-film interference, the shifting rainbow of soap bubbles, oil on water and
// holographic foil. Light reflected from the top and bottom of a film a few hundred nanometres thick
// interferes; the colour depends on the optical path 2·n·d·cos(θ) against each wavelength. Here a
// spectrum of twelve wavelengths is summed to RGB (or, in palette mode, the path picks a palette
// position). Soap film with draining bands (thin and black at the top), clusters of bubbles (sphere
// normals, swirling film, rim light and window highlights), oil patches on dark water, or crinkled
// holographic foil (a tilted facet per cell). Bubbles and oil add light, so Transparent lets them
// float over other layers.
// Seamless: the swirl evolves along a circle in noise space (whole cycles), the drain scrolls a field
// that repeats vertically by whole periods, bubbles drift on whole-number Lissajous orbits and spin
// whole turns, and the light turns whole turns.
vec3 irSpec(float l){                         // a rough RGB response to wavelength l (nm)
  return vec3(exp(-pow((l - 600.)/55., 2.)) + .35*exp(-pow((l - 430.)/30., 2.)), exp(-pow((l - 545.)/50., 2.)), exp(-pow((l - 455.)/35., 2.)));
}
vec3 irColour(float opd, float off){          // reflected colour for optical path difference opd (nm)
  vec3 c = vec3(0.), w = vec3(0.);
  for(int i = 0; i < 12; i++){
    float l = 400. + float(i)*27.27, I = sin(PI*opd/l);
    vec3 s = irSpec(l);
    c += s*I*I; w += s;
  }
  c = c/w;                                    // averages to grey at large thickness, saturated colours at low orders
  c = max(mix(vec3(dot(c, vec3(.333))), c, 1.35), 0.);
  if(u_colourMode > .5) c = pal(off + opd/550.*u_palSpan)*(.25 + .9*dot(c, vec3(.333)));
  return c;
}
float irPath(float d, float ci){              // 2·n·d·cos(θ inside the film), from the cosine of the incident angle
  float st = (1. - ci*ci)/(u_ior*u_ior);
  return 2.*u_ior*max(d, 0.)*sqrt(max(1. - st, 0.));
}
float irNoise(vec3 q){ return vnoise3(q)*.6 + vnoise3(q*2.03 + 7.1)*.28 + vnoise3(q*4.1 + 3.3)*.12; }
// the swirl: warped noise on a cylinder, so it repeats every Pn down the frame and can scroll whole periods
float irSwirl(vec2 q, vec3 fo){
  vec2 w = vec2(irNoise(vec3(q*.7, 3.1) + fo), irNoise(vec3(q*.7, 8.3) + fo.yxz)) - .5;
  q += w*u_warp*2.;
  float Pn = 3.*u_scale, a = TAU*(q.y/Pn + uPhase*floor(u_scrollCycles + .5));
  return irNoise(vec3(q.x, Pn/TAU*cos(a), Pn/TAU*sin(a)));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;        // once, outside every branch
  float st = floor(u_style + .5), fc = floor(u_flowCycles + .5), ar = uRes.x/uRes.y;
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 fo = vec3(cos(T*fc), sin(T*fc), 0.)*.8;   // the swirl's path through noise: a circle
  float la = u_lightAngle + T*floor(u_lightSpin + .5);
  vec3 L = normalize(vec3(cos(la), sin(la), 1.2)), H = normalize(L + vec3(0., 0., 1.));
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg;
  if(st < .5){                                  // soap film: fills the frame, thin (black) at the top, bands draining down
    float n = irSwirl(p*u_scale, fo);
    float d = u_thick + u_thickVar*(n - .5)*2. - u_drain*u_thick*(p.y*.5 + .2);
    float ci = cos(u_tilt + (n - .5)*.4);
    vec3 f = irColour(irPath(d, ci), off);
    col = bg*.25 + vec4(f*u_bright*smoothstep(0., 60., d), 0.);   // under ~30 nm the film goes black
    col.rgb += u_spec*.35*exp(-dot(p - L.xy*.6, p - L.xy*.6)*3.)*(.5 + f);
  } else if(st < 1.5){                          // bubbles: spheres drifting on whole-cycle orbits
    float N = floor(u_bubbles + .5), mf = floor(u_orbitCycles + .5), sp = T*floor(u_spin + .5);
    for(int j = 0; j < 24; j++){
      float i = float(j);
      if(i >= N) break;
      float h1 = hash11(i*7.13 + .5), h2 = hash11(i*3.71 + 9.1), h3 = hash11(i*5.37 + 2.3), h4 = hash11(i*1.93 + 4.7);
      float fa = 1. + floor(h3*mf), fb = (1. + floor(h4*mf))*(h1 < .5 ? -1. : 1.);
      vec2 c = (vec2(h1, h2)*2. - 1.)*vec2(ar*.75, .8) + u_orbit*.3*vec2(sin(T*fa + h2*TAU), sin(T*fb + h3*TAU));
      float r = u_bubbleSize*(1. + u_sizeVar*(hash11(i*2.9 + 6.) - .5)*1.4);
      vec2 v = (p - c)/r;
      float l = length(v);
      if(l > 1. + px/r*2.) continue;
      float lc = min(l, .999), nz = sqrt(1. - lc*lc);
      vec3 nn = vec3(v/max(l, 1e-6)*lc, nz);
      vec3 sq = nn; sq.xz = rot(sp + h1*TAU)*sq.xz;    // the film swirls round the bubble as it spins
      float n = irNoise(sq*u_scale*1.5 + fo + i*3.7);
      float d = u_thick + u_thickVar*(n - .5)*2. - u_drain*u_thick*nn.y*.5;
      vec3 f = irColour(irPath(d, nz), off + i*.07)*u_bright*mix(.3, 1., pow(1. - nz, 1.5));
      f += u_rim*.6*exp(-(1. - l)*r/px*.35)*irColour(irPath(d*1.4, .2), off)*(1. - nz);
      f += u_spec*(pow(max(dot(nn, H), 0.), 70.)*1.6 + pow(max(dot(nn, normalize(vec3(-H.xy, H.z))), 0.), 30.)*.25);
      float cov = 1. - smoothstep(1. - px/r, 1., l);
      col = col*(1. - cov*.12) + vec4(f*cov, 0.);
    }
  } else if(st < 2.5){                          // oil slick: patches of film on dark water, with ripples
    vec2 q = p*u_scale;
    float n = irSwirl(q, fo), m = irSwirl(q*.45 + 11.3, fo*.6);
    float cover = smoothstep(1. - u_oilCover - .08, 1. - u_oilCover + .08, m);
    float rip = irNoise(vec3(q*5., 1.7) + fo*2.) - .5;
    float d = u_thick + u_thickVar*(n - .5)*2.;
    vec3 f = irColour(irPath(d, cos(u_tilt + rip*.3)), off);
    col = bg*(1. - cover*.35) + vec4(f*u_bright*cover*.85, 0.);
    col.rgb += u_spec*.15*pow(clamp(rip*1.6 + .5 + L.x*.2, 0., 1.), 2.)*(.3 + cover);   // a soft sheen on the ripples
  } else {                                      // holo foil: a tilted facet per cell, each catching a different colour
    vec2 g = p*u_facets*.5, ce = floor(g), fr = g - ce, mc = vec2(0.);
    float F1 = 9., F2 = 9.;
    for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec2 o = vec2(float(x), float(y)), pt = o + vec2(hash12(ce + o), hash12(ce + o + 17.3)) - fr;
      float dd = dot(pt, pt);
      if(dd < F1){ F2 = F1; F1 = dd; mc = ce + o; } else if(dd < F2) F2 = dd;
    }
    vec2 tl = (vec2(hash12(mc + 5.1), hash12(mc + 9.7)) - .5)*u_crinkle*1.6;
    vec3 nn = normalize(vec3(tl, 1.));
    float n = irSwirl(p*u_scale, fo);
    float d = u_thick*(1.2 + 1.4*dot(nn.xy, L.xy)) + u_thickVar*(n - .5);
    vec3 f = irColour(irPath(d, nn.z), off + hash12(mc)*.2);
    float dif = clamp(dot(nn, L), 0., 1.), edge = smoothstep(0., px*u_facets*1.5, sqrt(F2) - sqrt(F1));
    col = vec4(mix(vec3(.45), f*u_bright, .8)*(.55 + .55*dif)*(.65 + .35*edge), 0.);
    col.rgb += u_spec*pow(max(dot(nn, H), 0.), 40.);
  }
  return bgDone(col);
}`
},
ferrofluid: {
  name:'Ferrofluid crown', kind:'3d', custom:true, steps:170, step:.65,
  cam:{dist:4.4, fov:2.2, target:[0,.05,0]},
  params:[
    ['lattice','Spikes on: a sphere · a hex dish (a puddle on the floor)',0,1,1,0,I],
    ['radius','Body radius',.4,1.4,.005,.8],
    ['rings','Spike rings (sphere) / rows (dish)',3,24,1,10,I],
    ['spikeH','Spike height',0,1.2,.005,.45], ['spikeW','Spike width (share of the spacing)',.1,1,.01,.6], ['sharp','Sharpness',.5,3,.01,1.6],
    ['spread','Spike spread (0 = only the top)',0,1,.01,.75], ['hVar','Height variation',0,1,.01,.25], ['fillet','Fillet into the body',0,.3,.002,.08],
    ['lobes','Body lobes',0,5,1,3,I], ['wobble','Body wobble',0,.5,.005,.12], ['wobbleCycles','Wobble cycles / loop',1,8,1,2,I],
    ['spin','Spin turns / loop',-4,4,1,0,I],
    ['grow','Grow and recede',0,1,.01,.3], ['growCycles','Grow cycles / loop',0,8,1,1,I],
    ['kick','Spike pulse on the beat',0,1,.01,.5], ['beats','Beats / loop',1,32,1,4,I], ['kickDecay','Beat decay',1,20,.1,6],
    ['audio','Pulse with live audio (bass)',0,1,1,0,B],
    ['floor','Mirror floor',0,1,1,1,B], ['floorY','Floor height',-2,0,.01,-1.1], ['floorRefl','Floor reflection',0,1,.01,.7],
    ['reflect','Chrome reflectivity',0,1,.01,.6], ['tint','Fluid tint (palette pos)',0,1,.005,.08], ['rim','Rim light',0,2,.01,.6],
    ['envPos','Environment colour (palette pos)',0,1,.005,0], ['envBright','Environment brightness',0,3,.01,1.2],
    ['strips','Softboxes',1,8,1,3,I], ['envSpin','Environment turns / loop',-4,4,1,1,I],
  ],
  groups:{radius:'Shape', kick:'Beat', beats:'Beat', kickDecay:'Beat', audio:'Beat', floor:'Layout', floorY:'Layout', floorRefl:'Colour & shading',
    reflect:'Colour & shading', strips:'Colour & shading', grow:'Animation', fillet:'Shape'},
  glsl: `
// Ferrofluid crown: a glossy black ferrofluid blob that grows spikes. A wobbling metaball body with a
// field of cone-shaped spikes, either on rings round a sphere or on a hex grid across a puddle on
// the floor, filleted into the body. Black chrome: sharp reflections of a palette-coloured studio
// (a gradient, a ring light and softboxes), a rim light, and an optional mirror floor that marches its
// own reflected ray to find the fluid. Spike height pulses on the beat, or with the bass of live audio.
// Seamless: the lobes wobble, the spikes grow and pulse, the blob spins and the studio turns in whole
// cycles per loop (live audio is the one exception, by nature).
#define CUSTOM_SHADE
#define FAR 14.
uniform sampler2D uAudio;
uniform float uAudioOn;
float fcPulse(){
  if(u_audio > .5 && uAudioOn > .5){
    float b = 0.;
    for(int i = 0; i < 4; i++) b += textureLod(uAudio, vec2(.02 + float(i)*.035, .125), 0.).r;
    return clamp(b*.33, 0., 1.);
  }
  return exp(-fract(uPhase*floor(u_beats + .5))*u_kickDecay);
}
float fcHeight(){                               // spike height now: grow and recede, then the pulse
  float gc = floor(u_growCycles + .5), g = gc > .5 ? .5 - .5*cos(T*gc) : 1.;
  return u_spikeH*mix(1., g, u_grow)*(1. - u_kick*.35 + u_kick*.7*fcPulse());
}
float fcSpike(vec3 q, float h, float w){        // a cone along +y from its base, profile (1 − t)^sharp
  float t = clamp(q.y/max(h, 1e-4), 0., 1.), rad = w*pow(1. - t, u_sharp);
  float k = 1./sqrt(1. + pow(w*u_sharp/max(h, 1e-4), 2.));   // the profile's steepest slope keeps the distance safe
  return max(max(length(q.xz) - rad, q.y - h)*k, -q.y - w);
}
float fcFluid(vec3 p){
  p.xz = rot(T*floor(u_spin + .5))*p.xz;
  float R = u_radius, hF = fcHeight(), wc = floor(u_wobbleCycles + .5), nl = floor(u_lobes + .5), M = floor(u_rings + .5);
  float body, sp = 1e9;
  if(u_lattice < .5){
    float bnd = length(p) - (R*(1. + u_wobble*1.2) + hF + .25);
    if(bnd > .2) return bnd;                    // far away: the bounding sphere is enough
    body = length(p) - R;
    for(int j = 0; j < 5; j++){                 // lobes pushing out as they orbit inside
      float fj = float(j);
      if(fj >= nl) break;
      float a = TAU*fj/max(nl, 1.) + T*wc*(mod(fj, 2.) < .5 ? 1. : -1.);
      vec3 c = R*u_wobble*1.6*vec3(cos(a), .6*sin(T*wc + fj*1.7), sin(a));
      body = smin(body, length(p - c) - R*.62, R*.35);
    }
    float l = length(p);
    if(l < R + hF + .3){
      float dT = PI/M, th = acos(clamp(p.y/max(l, 1e-5), -1., 1.)), ph = atan(p.z, p.x), i0 = floor(th/dT), w = u_spikeW*dT*R*.5;
      for(int di = -1; di <= 1; di++){
        float i = clamp(i0 + float(di), 0., M - 1.), thi = (i + .5)*dT;
        float n = max(1., floor(TAU*sin(thi)/dT + .5)), sec = TAU/n, st = mod(i, 2.)*.5, kf = ph/sec - st, k0 = floor(kf + .5);
        for(int dk = 0; dk <= 1; dk++){                // the nearest spike in this ring and its neighbour on the near side
          float k = k0 + float(dk)*(kf > k0 ? 1. : -1.), phk = (k + st)*sec;
          vec3 dir = vec3(sin(thi)*cos(phk), cos(thi), sin(thi)*sin(phk));
          float c = .9 - 1.9*u_spread, h = hF*(1. - u_hVar*hash12(vec2(i, mod(k, n))))*smoothstep(c - .2, c + .2, dir.y);
          if(h < .01) continue;
          vec3 ax = normalize(cross(abs(dir.y) > .99 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), dir)), az = cross(dir, ax), q = p - dir*R*.97;
          sp = min(sp, fcSpike(vec3(dot(q, ax), dot(q, dir), dot(q, az)), h, w));
        }
      }
    }
  } else {                                      // a puddle with a mound, spikes on a hex grid, tallest in the middle
    float y0 = u_floorY, pr = R*1.9, pt = R*.3;
    float bnd = max(length(p.xz) - pr - .2, max(p.y - y0 - R*.75 - hF*1.6 - .2, y0 - .3 - p.y));
    if(bnd > .2) return bnd;
    body = sdEllipsoid(p - vec3(0., y0, 0.), vec3(pr, pt, pr));
    body = smin(body, length(p - vec3(0., y0 + R*.1 + u_wobble*.3*sin(T*wc), 0.)) - R*.6, R*.4);
    float s = R*3.2/M, w = s*.5*u_spikeW;
    vec2 g = p.xz/s, a = vec2(1., 1.7320508), hh = a*.5, ga = mod(g, a) - hh, gb = mod(g - hh, a) - hh;
    vec2 lo = dot(ga, ga) < dot(gb, gb) ? ga : gb, ce = (g - lo)*s;
    float r = length(ce);
    float h = hF*1.6*exp(-pow(r/(R*1.3), 2.))*(1. - u_hVar*hash12(floor(ce*7.31 + .5)));
    float sy = y0 + max(pt*sqrt(max(0., 1. - pow(r/pr, 2.))), sqrt(max(0., pow(R*.6, 2.) - r*r)) + R*.1);
    if(h > .01) sp = fcSpike(vec3(lo.x*s, p.y - sy + w*.3, lo.y*s), h, w);
  }
  return smin(body, sp, max(u_fillet, 1e-4));
}
vec3 map(vec3 p){
  vec3 res = vec3(fcFluid(p), 0., 0.);
  if(u_floor > .5 && p.y - u_floorY < res.x) res = vec3(p.y - u_floorY, 0., 1.);
  return res;
}
vec3 fcEnv(vec3 d){                             // a studio: dim gradient, a ring light above, softboxes round the horizon
  float cyc = uPhase*uPalCycles, a = atan(d.z, d.x) + T*floor(u_envSpin + .5), y = d.y;
  vec3 c = pal(u_envPos + .25*y + cyc)*(.08 + .45*max(y, 0.));
  c += pal(u_envPos + .5 + cyc)*u_envBright*smoothstep(.05, 0., abs(y - .72))*1.4;
  c += pal(u_envPos + .7 + cyc)*u_envBright*smoothstep(.02, 0., abs(y - .3))*.6;
  float sb = smoothstep(.2, .17, abs(fract(a/TAU*floor(u_strips + .5)) - .5))*smoothstep(.15, .12, abs(y - .48));   // high, so the floor's horizon stays dark
  c += mix(vec3(1.), pal(u_envPos + .15 + cyc), .35)*u_envBright*sb;
  c += pal(u_envPos + .3 + cyc)*smoothstep(0., -.4, y)*.12;
  return c;
}
vec3 fcNormal(vec3 p){
  const vec2 e = vec2(1., -1.)*.0015;
  return normalize(e.xyy*fcFluid(p + e.xyy) + e.yyx*fcFluid(p + e.yyx) + e.yxy*fcFluid(p + e.yxy) + e.xxx*fcFluid(p + e.xxx));
}
vec3 fcChrome(vec3 p, vec3 n, vec3 rd){
  float cyc = uPhase*uPalCycles, fv = clamp(dot(n, -rd), 0., 1.), fr = pow(1. - fv, 5.);
  float ao = .45 + .55*clamp(fcFluid(p + n*.1)/.1, 0., 1.);   // neighbouring spikes hide some of the studio
  vec3 col = pal(u_tint + cyc)*.035 + fcEnv(reflect(rd, n))*mix(u_reflect, 1., fr)*ao;
  return col + u_rim*pow(1. - fv, 3.)*pal(u_envPos + .5 + cyc)*.45;
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  if(m.z < .5) return fcChrome(p, n, rd);
  // the mirror floor: march the reflected ray to find the fluid, else the studio
  vec3 r = reflect(rd, vec3(0., 1., 0.)), refl = fcEnv(r);
  float br = u_radius*(1.9 + u_wobble*1.2) + u_spikeH*1.8 + .3;   // the fluid's bounding sphere (round the origin)
  float bb = dot(p, r), bc = dot(p, p) - br*br, t = .03;
  bool reach = bb*bb - bc > 0. && -bb + sqrt(max(bb*bb - bc, 0.)) > 0.;
  for(int i = 0; i < 56; i++){
    if(!reach) break;
    vec3 q = p + r*t;
    float d = fcFluid(q);
    if(d < .0015*t){ refl = fcChrome(q, fcNormal(q), r); break; }
    t += d*.7;
    if(t > 9.) break;
  }
  float fr = pow(1. - clamp(-rd.y, 0., 1.), 5.);
  vec3 base = pal(u_envPos + .1 + uPhase*uPalCycles)*.03;
  return mix(base, refl, u_floorRefl*(.4 + .6*fr))*exp(-length(p.xz)*.3);
}`
},
molten: {
  name:'Molten sculpture', kind:'3d', custom:true, steps:200, step:.6,
  cam:{dist:5.2, fov:2.4, target:[0,-.15,0]},
  params:[
    ['form','Form: table · chair · bed · stool · pillar · throne',0,5,1,0,I],
    ['size','Size',.5,1.5,.005,1], ['blobby','Blobbiness (how the parts flow together)',0,.4,.005,.16], ['legW','Leg thickness',.05,.3,.005,.12],
    ['lobes','Lobes round the carved panel',0,12,1,6,I], ['lobeAmt','Lobe depth',0,.35,.005,.12], ['lobeShape','Lobe shape: round · flame',0,1,1,0,I],
    ['holes','Holes through the panel',0,6,1,2,I], ['holeSize','Hole size',.05,.4,.005,.16],
    ['surface','Surface: dimpled · chiselled',0,1,1,0,I], ['bump','Surface bump',0,1,.01,.35], ['bumpScale','Bump scale',2,24,.1,9],
    ['grooves','Grooves on the panel: none · spiral · rings',0,2,1,1,I], ['grooveN','Groove turns / rings',1,14,1,5,I], ['grooveDepth','Groove depth',0,.06,.001,.02],
    ['gems','Gems set in the panel',0,12,1,6,I], ['gemSize','Gem size',.02,.14,.002,.06], ['gemPos','Gem colour (palette pos)',0,1,.005,.5], ['gemStep','Colour step per gem',0,.5,.005,.17],
    ['stainBy','Stain by: height · distance from the edge',0,1,1,0,I], ['stainA','Stain colour A (palette pos)',0,1,.005,0], ['stainB','Stain colour B (palette pos)',0,1,.005,.33],
    ['stainSoft','Stain blend',.05,1,.01,.6],
    ['melt','Melt',0,1,.01,.1], ['meltSwing','Melt swing',0,1,.01,.25], ['meltCycles','Melt cycles / loop',0,4,1,1,I],
    ['spin','Turn (turns / loop)',-4,4,1,0,I], ['turn','Turn angle',-3.14,3.14,.01,.5],
    ['lightAngle','Light angle',-3.14,3.14,.01,.7], ['lightCycles','Light sweeps / loop',0,4,1,0,I],
    ['gloss','Gloss',0,2,.01,.8], ['rim','Rim light',0,2,.01,.4], ['shadow','Shadow',0,1,.01,.7],
    ['floor','Floor',0,1,1,1,B], ['floorPos','Floor colour (palette pos)',0,1,.005,.85],
  ],
  groups:{form:'Shape', size:'Shape', blobby:'Shape', legW:'Shape', lobes:'Shape', lobeAmt:'Shape', lobeShape:'Shape',
    holes:'Carving', holeSize:'Carving', surface:'Carving', bump:'Carving', bumpScale:'Carving', grooves:'Carving', grooveN:'Carving', grooveDepth:'Carving',
    gems:'Gems & light', gemSize:'Gems & light', gemPos:'Gems & light', gemStep:'Gems & light', lightAngle:'Gems & light', lightCycles:'Gems & light',
    stainBy:'Colour & shading', stainA:'Colour & shading', stainB:'Colour & shading', stainSoft:'Colour & shading', gloss:'Colour & shading', rim:'Colour & shading',
    shadow:'Colour & shading', floorPos:'Colour & shading',
    melt:'Animation', meltSwing:'Animation', meltCycles:'Animation', spin:'Animation', turn:'Layout', floor:'Layout'},
  glsl: `
// Molten sculpture: raymarched blob furniture, as if carved from wood and stained. Each form (a
// table, a chair, a bed, a stool, a pillar, a throne) has one carved panel (a lobed, pillowy slab with
// round or flame-shaped lobes) with holes punched through it, a spiral or rings of grooves on its
// faces and gems set round its front; legs, posts, seats and arms flow into it with a smooth minimum.
// The surface is dimpled or chiselled; the stain runs between two palette colours by height or by
// distance from the edge, pooling dark in the grooves. A soft shadow falls on an optional floor.
// Seamless: the melt sags and spreads the form, the sculpture turns and the light sweeps round, all
// in whole cycles per loop.
#define CUSTOM_SHADE
#define FAR 12.
vec3 gC, gU, gV, gN; vec2 gR; float gTh;        // the carved panel: centre, frame, half-size, thickness
float msSmax(float a, float b, float k){ return -smin(-a, -b, k); }
float msCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)) - r; }
float msDisc(vec3 p, float r, float h){ vec2 w = vec2(length(p.xz) - r + .05, abs(p.y) - h + .05); return length(max(w, 0.)) + min(max(w.x, w.y), 0.) - .05; }
float msLeg(vec3 q, vec3 a, vec3 b, float r, float k){   // a leg with a knee and a ball foot on the floor (y = −1)
  float d = smin(msCap(q, a, b, r), length(q - mix(a, b, .5)) - r*1.35, k);
  return smin(d, length(q - vec3(b.x, -1. + r*1.25, b.z)) - r*1.25, k);
}
void msFrame(float fm){
  gU = vec3(1., 0., 0.); gV = vec3(0., 1., 0.); gN = vec3(0., 0., 1.);   // upright panels face the camera
  if(fm < .5){ gC = vec3(0., .05, 0.); gV = vec3(0., 0., -1.); gN = vec3(0., 1., 0.); gR = vec2(.95, .72); gTh = .1; }   // table top
  else if(fm < 1.5){ gC = vec3(0., .45, -.36); gR = vec2(.5, .56); gTh = .085; }   // chair back
  else if(fm < 2.5){ gC = vec3(0., .12, -.5); gR = vec2(.88, .6); gTh = .09; }      // headboard
  else if(fm < 3.5){ gC = vec3(0., -.28, 0.); gV = vec3(0., 0., -1.); gN = vec3(0., 1., 0.); gR = vec2(.62); gTh = .12; }   // stool seat
  else if(fm < 4.5){ gC = vec3(0., .12, .27); gR = vec2(.4); gTh = .06; }          // medallion on the pillar
  else { gC = vec3(0., .5, -.4); gR = vec2(.62, .72); gTh = .1; }                  // throne back
}
vec2 msPanel(vec3 q, vec3 C, vec3 U, vec3 V, vec3 N, vec2 R, float th, bool carve){   // (distance, groove)
  vec3 o = q - C;
  float u = dot(o, U), v = dot(o, V), w = dot(o, N), mR = min(R.x, R.y);
  vec2 e = vec2(u/R.x, v/R.y);
  float r = length(e), a = atan(e.y, e.x), nl = floor(u_lobes + .5);
  float f = nl < .5 ? 0. : u_lobeShape < .5 ? cos(nl*a) : 1. - 2.*abs(sin(nl*a*.5));   // flame: pointed tips
  float rr = 1. + u_lobeAmt*f;
  vec2 w2 = vec2((r - rr)*mR*.75 + th*.65, abs(w) - th*.35);   // pillowy: a thin core, rounded out
  float d = length(max(w2, 0.)) + min(max(w2.x, w2.y), 0.) - th*.65, gm = 0.;
  if(carve){
    float gs = floor(u_grooves + .5), gn = floor(u_grooveN + .5);
    if(gs > .5){                                 // a spiral (r·n + angle/2π) or rings (r·n), kept off the rim
      float x = r*gn + (gs < 1.5 ? a/TAU : 0.);
      gm = (1. - smoothstep(.1, .24, abs(fract(x) - .5)))*smoothstep(rr - .04, rr - .2, r);
      d += u_grooveDepth*gm;
    }
  }
  return vec2(d, gm);
}
float msHoles(vec3 q){                          // holes through the panel: one in the middle, or a ring of them
  float nh = floor(u_holes + .5), hr = u_holeSize*min(gR.x, gR.y), h = 1e9;
  vec3 o = q - gC;
  vec2 uv = vec2(dot(o, gU), dot(o, gV));
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    if(fi >= nh) break;
    float ang = TAU*fi/nh + PI*.5;          // the ring starts at the top, clear of the legs
    vec2 hc = nh < 1.5 ? vec2(0.) : .48*vec2(cos(ang)*gR.x, sin(ang)*gR.y);
    h = min(h, length(uv - hc) - hr);
  }
  return max(h, abs(dot(o, gN)) - gTh*2.);       // capped, so they only pierce the panel and what touches it
}
vec2 msGems(vec3 q){                            // (distance, gem index): a ring of gems on the panel's front
  float G = floor(u_gems + .5);
  if(G < .5) return vec2(1e9, 0.);
  vec3 o = q - gC;
  float sec = TAU/G, a = atan(dot(o, gV)/gR.y, dot(o, gU)/gR.x) - .2, k0 = floor(a/sec + .5);
  vec2 best = vec2(1e9, 0.);
  for(int j = -1; j <= 1; j++){
    float k = k0 + float(j), ang = k*sec + .2;
    vec3 c = gC + gN*gTh*1.05 + (gU*cos(ang)*gR.x + gV*sin(ang)*gR.y)*.76;
    float d = length(q - c) - u_gemSize;
    if(d < best.x) best = vec2(d, mod(k, G));
  }
  return best;
}
vec3 msScene(vec3 p){                           // (distance, groove or gem index, material: 0 wood, 2 gem)
  float S = u_size;
  vec3 q = p/S;
  q.xz = rot(u_turn + T*floor(u_spin + .5))*q.xz;
  float bnd = length(q - vec3(0., -.1, 0.)) - 1.9;
  if(bnd > .3) return vec3(bnd*S, 0., 0.);      // far away: the bounding sphere is enough
  float fm = floor(u_form + .5), mc = floor(u_meltCycles + .5);
  float m = u_melt + u_meltSwing*(.5 - .5*cos(T*mc)), hgt = clamp(q.y + 1., 0., 2.2);
  q.y += m*.2*hgt*(.75 + .25*sin(q.x*3.1 + q.z*2.3));   // melt: the top sags, unevenly...
  q.xz /= 1. + m*.35*max(0., 1. - hgt*1.4);             // ...and the foot spreads; the floor line stays put
  msFrame(fm);
  float k = max(u_blobby, 1e-3), lw = u_legW, ft = -1. + lw*1.25;
  vec2 pn = msPanel(q, gC, gU, gV, gN, gR, gTh, true);
  float d = pn.x;
  vec3 qx = vec3(abs(q.x), q.y, q.z);
  if(fm < .5){                                  // table: four legs under the top
    d = smin(d, msLeg(vec3(abs(q.x), q.y, abs(q.z)), vec3(.52, 0., .36), vec3(.44, ft, .3), lw, k), k);
  } else if(fm < 1.5){                          // chair: a seat, four legs, two posts up to the back
    d = smin(d, sdBoxR(q - vec3(0., -.27, .05), vec3(.52, .09, .46), .08), k);
    d = smin(d, msLeg(vec3(abs(q.x), q.y, abs(q.z - .05)), vec3(.38, -.3, .33), vec3(.42, ft, .37), lw, k), k);
    d = smin(d, msCap(qx, vec3(.3, -.25, -.36), vec3(.3, .05, -.36), lw*.8), k);
  } else if(fm < 2.5){                          // bed: a base on short legs and a low footboard
    d = smin(d, sdBoxR(q - vec3(0., -.66, .3), vec3(.8, .12, .75), .1), k);
    d = smin(d, msLeg(vec3(abs(q.x), q.y, abs(q.z - .3)), vec3(.66, -.7, .62), vec3(.7, ft, .66), lw, k), k);
    d = smin(d, msPanel(q, vec3(0., -.42, 1.02), gU, gV, gN, vec2(.62, .3), .08, false).x, k);
  } else if(fm < 3.5){                          // stool: three splayed legs, drips off the rim
    float sa = TAU/3., a = atan(q.z, q.x), an = mod(a + sa*.5, sa) - sa*.5, lr = length(q.xz);
    d = smin(d, msLeg(vec3(lr*cos(an), q.y, lr*sin(an)), vec3(.28, -.32, 0.), vec3(.5, ft, 0.), lw, k), k);
    float sd = TAU/7., ad = a + .3, id = floor(ad/sd + .5), adn = ad - id*sd, hd = mod(id, 7.);
    vec3 dq = vec3(lr*cos(adn), q.y, lr*sin(adn));
    float len = (.1 + .25*hash11(hd + 7.))*(.3 + m*1.6), dr = .045 + .02*hash11(hd + 3.);
    d = smin(d, smin(msCap(dq, vec3(.6, -.3, 0.), vec3(.6, -.3 - len, 0.), dr), length(dq - vec3(.6, -.3 - len, 0.)) - dr*1.4, .04), k*.6);
  } else if(fm < 4.5){                          // pillar: a bulging column on a base, under a capital
    float rc = .23 + .05*sin(q.y*8. + 1.);
    d = smin(d, max(length(q.xz) - rc, abs(q.y + .06) - .84)*.85, k);
    d = smin(d, msDisc(q - vec3(0., -.93, 0.), .44, .07), k);
    d = smin(d, msDisc(q - vec3(0., .83, 0.), .4, .07), k);
  } else {                                      // throne: a seat, legs, arms ending in balls, posts
    d = smin(d, sdBoxR(q - vec3(0., -.3, .08), vec3(.58, .11, .48), .09), k);
    d = smin(d, msLeg(vec3(abs(q.x), q.y, abs(q.z - .08)), vec3(.45, -.35, .4), vec3(.5, ft, .44), lw, k), k);
    d = smin(d, msCap(qx, vec3(.62, -.18, .48), vec3(.62, .14, -.32), lw*1.1), k);
    d = smin(d, length(qx - vec3(.62, -.1, .52)) - lw*1.7, k);
    d = smin(d, msCap(qx, vec3(.4, -.25, -.4), vec3(.4, .1, -.4), lw*.9), k);
  }
  d = msSmax(d, -msHoles(q), max(u_blobby*.3, 1e-3));   // cut last, so blobby legs and posts can't fill them
  if(u_bump > 0.){                              // dimpled (an egg-crate of hollows) or chiselled (gouged ridges)
    float bs = u_bumpScale;
    if(u_surface < .5) d += u_bump*.016*smoothstep(.1, 1., sin(q.x*bs)*sin(q.y*bs)*sin(q.z*bs));
    else d += u_bump*.03*(1. - abs(vnoise3(q*bs*.6)*2. - 1.));
  }
  vec3 res = vec3(d, pn.y*smoothstep(.05, 0., pn.x - d), 0.);
  vec2 gm = msGems(q);
  if(gm.x < d) res = vec3(gm.x, gm.y, 2.);
  res.x *= S;
  return res;
}
vec3 map(vec3 p){
  vec3 res = msScene(p);
  if(u_floor > .5 && p.y + u_size < res.x) res = vec3(p.y + u_size, 0., 1.);
  return res;
}
float msShadow(vec3 ro, vec3 L){
  float res = 1., t = .02;
  for(int i = 0; i < 40; i++){
    float h = msScene(ro + L*t).x;
    res = min(res, 10.*h/t);
    t += clamp(h*.8, .02, .25);
    if(res < .01 || t > 5.) break;
  }
  return clamp(res, 0., 1.);
}
vec3 sceneShade(vec3 p, vec3 n, vec3 rd, vec3 m){
  float cyc = uPhase*uPalCycles, la = u_lightAngle + T*floor(u_lightCycles + .5);
  vec3 L = normalize(vec3(sin(la)*.8, .8, cos(la)*.8));   // the light sweeps round the sculpture
  float sh = mix(1., msShadow(p + n*.015, L), u_shadow), dif = clamp(dot(n, L), 0., 1.)*sh, fv = clamp(dot(n, -rd), 0., 1.);
  float ao = .45 + .55*clamp(msScene(p + n*.08).x/.08, 0., 1.);
  if(m.z > 1.5){                                // a gem: faceted, with a hard sparkle
    vec3 gc = pal(u_gemPos + m.y*u_gemStep + cyc), nf = normalize(floor(n*2.2 + .5) + n*.01);
    return gc*(.18 + .8*clamp(dot(nf, L), 0., 1.)*sh) + gc*.25*pow(1. - fv, 2.) + vec3(1.6)*pow(clamp(dot(reflect(rd, nf), L), 0., 1.), 50.)*sh;
  }
  if(m.z > .5){                                 // the floor: shadowed, fading into the background far off
    vec3 col = pal(u_floorPos + cyc)*(.3 + .7*dif)*ao;
    return mix(col, background(gl_FragCoord.xy/uRes), smoothstep(3.5, 8., length(p.xz)));
  }
  float t = u_stainBy < .5 ? clamp((p.y/u_size + 1.)*.5, 0., 1.)
                           : clamp(-msScene(p - n*.12*u_size).x/(.12*u_size), 0., 1.);   // how deep inside: 0 at thin edges
  vec3 base = mix(pal(u_stainA + cyc), pal(u_stainB + cyc), smoothstep(.5 - u_stainSoft*.5, .5 + u_stainSoft*.5, t))*(1. - .5*m.y);
  vec3 col = base*((.28 + .12*n.y)*ao + .9*dif);
  col += u_gloss*(pow(clamp(dot(reflect(rd, n), L), 0., 1.), 36.)*sh*.9 + pow(1. - fv, 4.)*.12)*mix(vec3(1.), pal(u_stainB + .5 + cyc), .2);
  return col + u_rim*pow(1. - fv, 3.)*pal(u_stainB + cyc)*.45*ao;
}`
},
liquidChrome: {
  name:'Liquid chrome', kind:'2d', bg:true,
  params:[
    ['mode','Surface: blobs · rippling sheet · blobs on a sheet',0,2,1,0,I],
    ['count','Blobs',1,16,1,7,I], ['size','Blob size',.04,.5,.005,.2], ['sizeVar','Size variation',0,1,.01,.5],
    ['spreadX','Spread X (share of the frame)',0,1.2,.005,.45], ['spreadY','Spread Y (share of the frame)',0,1.2,.005,.75],
    ['maxFreq','Orbit speed (most cycles / loop)',1,6,1,1,I], ['wobble','Size wobble',0,1,.01,.25], ['wobbleCycles','Wobble cycles / loop',1,8,1,2,I],
    ['viscosity','Viscosity (thick merges, damped ripples)',0,1,.01,.4],
    ['rippleType','Ripples: rings · crossing waves · both',0,2,1,2,I],
    ['rippleScale','Ripple scale',1,40,.1,12], ['rippleAmp','Ripple height',0,1,.01,.35], ['rippleCycles','Ripple cycles / loop',0,8,1,2,I],
    ['depth','Depth (how domed)',0,3,.01,1.2],
    ['horizon','Horizon height',-1,1,.01,0], ['tilt','Horizon tilt',-1,1,.01,0],
    ['strips','Highlights (softboxes)',0,8,1,3,I], ['sun','Sun highlight',0,2,.01,1],
    ['sharp','Reflection sharpness',0,1,.01,.75], ['envSpin','Environment turns / loop',-4,4,1,1,I],
    ['tint','Tint amount',0,1,.01,.3], ['tintPos','Tint colour (palette pos)',0,1,.005,0],
    ['skyPos','Sky colour (palette pos)',0,1,.005,.1667], ['groundPos','Ground colour (palette pos)',0,1,.005,.6667],
    ['bright','Brightness',0,3,.01,1.1], ['rim','Edge darkening',0,1,.01,.4],
    ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{mode:'Shape', count:'Shape', size:'Shape', sizeVar:'Shape', viscosity:'Shape', depth:'Shape',
    spreadX:'Layout', spreadY:'Layout', maxFreq:'Animation', wobble:'Animation', wobbleCycles:'Animation',
    rippleType:'Details', rippleScale:'Details', rippleAmp:'Details', rippleCycles:'Animation',
    horizon:'Gems & light', tilt:'Gems & light', strips:'Gems & light', sun:'Gems & light', sharp:'Gems & light', envSpin:'Animation',
    tint:'Colour & shading', tintPos:'Colour & shading', skyPos:'Colour & shading', groundPos:'Colour & shading', bright:'Colour & shading', rim:'Colour & shading'},
  glsl: `
// Liquid chrome: a liquid-metal surface seen from above, shallow 3D. A height field (metaball blobs
// with domed, almost vertical edges; a rippling sheet of rings and crossing waves; or blobs rising out
// of the sheet) gives a normal at every pixel from its exact gradient, and the view ray, reflected off
// it, looks up a fake studio: a palette sky and ground split by a horizon, softbox strips and a sun.
// Sharpness blurs the whole studio at once; the tint colours the metal. Viscosity thickens the necks
// where blobs merge and damps the ripples away from their source. Outside the blobs the background
// shows (Transparent for layering, e.g. over or under text).
// Seamless: blobs orbit on Lissajous paths with whole-number frequencies, sizes wobble, waves travel
// and the studio turns, all a whole number of times per loop.
vec3 lcEnv(vec3 r, float sw, float off){        // the studio, looked up along the reflected ray r
  float a = atan(r.x, r.z) + T*floor(u_envSpin + .5), y = r.y + u_tilt*r.x, hz = u_horizon*.6;
  vec3 sky = pal(u_skyPos + off), gnd = pal(u_groundPos + off);
  vec3 col = mix(gnd*mix(.12, .5, smoothstep(hz, hz - 1., y)), sky*mix(1.1, .3, smoothstep(hz, hz + .7, y)), smoothstep(hz - sw, hz + sw, y));
  col += vec3(.45)*(1. - smoothstep(0., sw*2. + .01, abs(y - hz - .03)));   // a bright line along the horizon
  float ns = floor(u_strips + .5);
  if(ns > .5){
    float f = abs(fract(a/TAU*ns) - .5), band = smoothstep(hz + .08, hz + .14 + sw, y)*(1. - smoothstep(hz + .55, hz + .62 + sw, y));
    col += vec3(.95)*(1. - smoothstep(.07, .08 + sw*.6, f))*band;
  }
  float sa = .9 - T*floor(u_envSpin + .5);       // the sun turns with the softboxes
  vec3 s0 = normalize(vec3(sin(sa), .55, cos(sa)));
  col += vec3(1., .97, .9)*u_sun*3.*pow(max(dot(r, s0), 0.), mix(12., 700., u_sharp));
  return col;
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7 + 1e-6;   // once, outside every branch
  float st = floor(u_mode + .5), N = floor(u_count + .5), mf = floor(u_maxFreq + .5), wc = floor(u_wobbleCycles + .5), ar = uRes.x/uRes.y;
  float off = uPhase*(floor(u_flow + .5) + uPalCycles), v = .15 + .6*u_viscosity;
  // blobs: F = sum of r²/(d² + v·r²), with its exact gradient G
  float F = 0.;
  vec2 G = vec2(0.);
  for(int j = 0; j < 16; j++){
    float i = float(j);
    if(i >= N) break;
    float h1 = hash11(i*7.13 + .5), h2 = hash11(i*3.71 + 9.1), h3 = hash11(i*5.37 + 2.3), h4 = hash11(i*1.93 + 4.7);
    float fx = 1. + floor(h1*mf), fy = 1. + floor(h2*mf);   // whole cycles per loop on each axis
    vec2 c = vec2(u_spreadX*ar*sin(T*fx + h3*TAU), u_spreadY*sin(T*fy + h4*TAU));
    float r = u_size*(1. - u_sizeVar*h3*.7)*(1. + u_wobble*.3*sin(T*wc + h1*TAU)), r2 = r*r;
    vec2 d = p - c;
    float q = dot(d, d) + v*r2;
    F += r2/q;
    G += -2.*r2*d/(q*q);
  }
  float fe = max(F - 1., 0.), fc = .3 + u_viscosity, tb = fe/(fe + fc);   // never quite flat on top
  float sq = max(sqrt(tb*(2. - tb)), .06);                              // a round dome: steep at the rim
  vec2 gb = G*(1. - tb)/sq*fc/((fe + fc)*(fe + fc))*(F > 1. ? 1. : 0.);
  // the sheet: rings from the middle and three crossing waves, travelling whole cycles per loop
  float S = u_rippleScale, rc = floor(u_rippleCycles + .5), rt = floor(u_rippleType + .5), hs = 0.;
  vec2 gs = vec2(0.);
  if(st > .5){
    if(rt != 1.){
      float L = sqrt(dot(p, p) + .002), dmp = exp(-u_viscosity*2.*L), ph = L*S - T*rc;
      hs += sin(ph)*dmp; gs += cos(ph)*dmp*S*p/L;
    }
    if(rt > .5){
      for(int k = 0; k < 3; k++){
        float fk = float(k), an = .35 + fk*2.1;
        vec2 kd = vec2(cos(an), sin(an));
        float ph = dot(p, kd)*S*(.8 + .2*fk) - T*rc*(k == 1 ? -1. : 1.);
        hs += sin(ph)*.6; gs += cos(ph)*.6*S*(.8 + .2*fk)*kd;
      }
    }
    hs *= u_rippleAmp*.02; gs *= u_rippleAmp*.02;
  }
  vec2 grad = st < .5 ? gb*.25 : st < 1.5 ? gs : gs + gb*.25;
  float cover = st < .5 ? smoothstep(-1., 1., (F - 1.)/(px*length(G) + 1e-4)) : 1.;
  vec3 n = normalize(vec3(-grad*u_depth, 1.));
  vec3 r = reflect(normalize(vec3(0., .35, -1.)), n);   // seen a little from the front, so flat metal shows sky
  float sw = mix(.35, .004, u_sharp);
  vec3 col = lcEnv(r, sw, off)*mix(vec3(1.), pal(u_tintPos + off)*1.4, u_tint)*u_bright;
  col *= mix(1., smoothstep(0., .6, n.z), u_rim);                     // steep edges reflect the dark floor
  return bgDone(bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.), col, cover));
}`
},
markerVortex: {
  name:'Marker vortex', kind:'2d', bg:true,
  params:[
    ['cx','Vanishing point X',-1.5,1.5,.005,.25], ['cy','Vanishing point Y',-1,1,.005,.1],
    ['squash','Ellipse squash (width : height)',.4,2,.01,1.25], ['tilt','Ellipse tilt',-1.571,1.571,.005,.3],
    ['lanes','Spiral lanes',3,48,1,22,I], ['twist','Twist (lanes crossed per depth step)',-24,24,.05,7],
    ['cellLen','Mark room (lane widths per mark)',1.5,12,.05,4.5], ['repeat','Pattern repeat (marks)',2,24,1,8,I],
    ['flowCycles','Inward flow (repeats / loop, minus = out)',-4,4,1,1,I], ['spin','Turn (turns / loop)',-4,4,1,0,I],
    ['dashes','Share of dashes',0,1,.01,.55], ['dots','Share of dot runs',0,1,.01,.25], ['dotCount','Dots in a run',2,5,1,3,I],
    ['markW','Mark width (share of a lane)',.15,.95,.01,.6], ['dashMin','Shortest dash (share of the room)',.1,1,.01,.45],
    ['gap','Gap between marks (lane widths)',0,.8,.01,.15], ['lumpy','Lumpiness (bulges and pinches)',0,1,.01,.3],
    ['jitter','Off the lane centre',0,.4,.01,.08], ['wobble','Hand-drawn edge',0,1,.01,.2],
    ['colSpan','Colour span (palette)',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['depthFade','Darken toward the centre',0,1,.01,.2], ['hole','Centre hole',0,.5,.005,.02],
  ],
  groups:{cx:'Layout', cy:'Layout', squash:'Layout', tilt:'Layout', hole:'Layout', lanes:'Shape', twist:'Shape', cellLen:'Shape', repeat:'Shape',
    dashes:'Details', dots:'Details', dotCount:'Details', markW:'Details', dashMin:'Details', gap:'Details', lumpy:'Details', jitter:'Details', wobble:'Details',
    flowCycles:'Animation', spin:'Animation', depthFade:'Colour & shading'},
  glsl: `
// Marker vortex: a whirlpool tunnel drawn in rounded paint-pen marks. Round a vanishing point (which can
// sit off-centre, in a squashed and tilted ellipse) each pixel goes to log-polar coordinates: depth u =
// log r, and a lane coordinate v = angle·lanes/2π + twist·u, so the lanes spiral in and shrink toward
// the centre by themselves. Each lane is cut into cells along its depth (s = u·cells); a cell holds a
// capsule dash (lumpy: a bulge or a pinch along it), a run of dots, or nothing. Marks are drawn in lane
// widths and converted to pixels with the lane's real width there, so the ink looks even at every depth;
// inside a lane the depth is sheared so cells are cut square to the lane and the dashes keep round ends.
// Seamless: the marks repeat every N cells along a lane and flow inward a whole number of repeats per
// loop; the lane index wraps with the angle (whole lanes), and turning adds whole turns.
vec3 image(vec2 p){
  float ca = cos(u_tilt), sa = sin(u_tilt);
  vec2 z = p - vec2(u_cx, u_cy);
  z = vec2(ca*z.x + sa*z.y, -sa*z.x + ca*z.y)/vec2(max(u_squash, .05), 1.);   // into the ellipse's frame
  float px = length(fwidth(z)) + 1e-6;          // once, outside every branch
  float r = max(length(z), 1e-6), u = log(r);
  float nl = floor(u_lanes + .5), N = floor(u_repeat + .5);
  // the lane's width on screen (in the ellipse's units), and cells A lane widths long: k cells per unit of depth
  float T2 = u_twist*TAU/nl, Sv = r/((nl/TAU)*sqrt(1. + T2*T2)), A = u_cellLen, k = (nl/TAU)*(1. + T2*T2)/A;
  float ang = atan(z.y, z.x) + TAU*uPhase*floor(u_spin + .5);
  float v = ang*nl/TAU + u_twist*u;
  float li = mod(floor(v), nl), fv = fract(v);
  // along the lane: depth, sheared inside the lane so cells are cut square to it (not along circles)
  float s = u*k + uPhase*N*floor(u_flowCycles + .5) - k*T2*TAU/(nl*(1. + T2*T2))*(fv - .5);
  float ci = mod(floor(s), N), fs = fract(s);
  vec3 h = hash33(vec3(li, ci, 7.31)), h2 = hash33(vec3(ci, li, 3.17));
  float R = u_markW*.5, g = u_gap, x0 = g + R, x1 = A - g - R;
  vec2 q = vec2(fs*A, fv - .5 - (h2.z - .5)*2.*u_jitter*(1. - u_markW));
  float sh = u_dashes + u_dots, kind = h.x*max(sh, 1.);   // the shares: dashes, dot runs, then gaps
  float d = 1e3;
  if(x1 > x0 && kind < u_dashes){                // a dash: random length and place in the room the cell has
    float len = (x1 - x0)*mix(u_dashMin, 1., h.y), a0 = x0 + (x1 - x0 - len)*h.z, a1 = a0 + len;
    float t = clamp((q.x - a0)/max(a1 - a0, 1e-4), 0., 1.);
    float lump = h2.x > .5 ? 1. + .45*u_lumpy*sin(PI*t) : 1. - .35*u_lumpy*sin(PI*t);   // a bulge or a pinch
    d = length(vec2(q.x - mix(a0, a1, t), q.y)) - R*lump;
  } else if(x1 > x0 - R && kind < sh){          // a run of dots, evenly along the cell
    float n = floor(u_dotCount + .5), w = max(x1 - x0, 0.), step_ = w/max(n - 1., 1.);
    float i = clamp(floor((q.x - x0)/max(step_, 1e-4) + .5), 0., n - 1.);
    float rd = min(R*.85, n > 1. ? step_*.42 : R);
    d = length(vec2(q.x - (x0 + i*step_), q.y)) - rd;
  }
  d += u_wobble*.035*sin(dot(q, vec2(3.1, 7.)) + h2.y*40.);   // a hand-drawn edge, fixed to the mark
  float cover = (1. - smoothstep(-px, px, d*Sv))*smoothstep(px, 3.*px, Sv*u_markW);   // marks too thin to draw fade out at the centre
  cover *= smoothstep(u_hole, u_hole + 2.*px + .01, r);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 col = pal(off + h2.y*u_colSpan)*mix(1., smoothstep(0., .7, r), u_depthFade);   // one palette colour per mark, flat like marker ink
  return bgDone(bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.), col, cover));
}`
},
gradLens: (() => {
  // up to six lenses, each a slot of controls (l1… l6); the Lenses list in the panel adds, removes and reorders them
  const N = 6, D = [   // the default arrangement: a horizon arc, a sphere and a ring that flip and shift the gradient, then three spares
    [2, 1, 0, -.45, .85, 1, .01, .45], [0, 1, 0, .22, .42, .9, .01, .5], [1, 0, 0, .22, .6, .3, .02, .3],
    [0, 0, .55, .62, .16, .45, .01, .4], [3, 2, -.5, -.7, .3, .6, .03, .2], [0, 3, 0, 0, .3, .2, .02, .3]];
  const lens = i => { const [sh, op, x, y, sz, amt, soft, rim] = D[i - 1], k = 'l' + i; return [
    [k + 'Shape', 'Shape: circle · ring · horizon arc · ellipse', 0, 3, 1, sh, I], [k + 'Op', 'Does: offset · invert · scale · radial', 0, 3, 1, op, I],
    [k + 'X', 'Centre X', -1.5, 1.5, .005, x], [k + 'Y', 'Centre Y', -1, 1, .005, y], [k + 'Size', 'Size', .02, 1.5, .005, sz],
    [k + 'Amt', 'Amount', -2, 2, .01, amt], [k + 'Soft', 'Edge softness', 0, .5, .005, soft], [k + 'Rim', 'Glossy rim', 0, 1, .01, rim],
    [k + 'Orbit', 'Orbit (slide round a loop)', 0, .6, .005, 0], [k + 'Breathe', 'Breathe (grow and shrink)', 0, .5, .005, .04]]; };
  const params = [
    ['base', 'Base gradient: vertical · radial · angular', 0, 2, 1, 0, I], ['baseAngle', 'Base angle', -3.1416, 3.1416, .005, 0],
    ['baseScale', 'Base span (palette per frame height)', .1, 3, .01, .8], ['baseCx', 'Base centre X', -1.5, 1.5, .005, 0], ['baseCy', 'Base centre Y', -1, 1, .005, 0],
    ['drift', 'Base drift (cycles / loop, minus = back)', -4, 4, 1, 0, I], ['mirror', 'Mirror: none · left/right · four ways', 0, 2, 1, 1, I],
    ['lenses', 'Lenses in use', 1, N, 1, 3, I], ['lensCycles', 'Lens motion cycles / loop', 1, 4, 1, 1, I], ['rimLight', 'Rim highlight', 0, 1, .01, .35],
    ['offset', 'Colour offset (palette pos)', 0, 1, .005, 0], ['flow', 'Colour flow cycles / loop', -8, 8, 1, 0, I],
  ];
  const groups = {base: 'Shape', baseAngle: 'Shape', baseScale: 'Shape', baseCx: 'Layout', baseCy: 'Layout', mirror: 'Layout', lenses: 'Shape', drift: 'Animation', lensCycles: 'Animation', rimLight: 'Colour & shading'};
  for (let i = 1; i <= N; i++) for (const d of lens(i)) { params.push(d); groups[d[0]] = 'Lens ' + i; }
  const calls = Array.from({length: N}, (_, j) => { const k = 'u_l' + (j + 1); return `
  { float ph = T1 + ${(j * 2 * Math.PI / N).toFixed(4)};   // each lens starts a sixth of a turn on
    vec2 c = vec2(${k}X, ${k}Y) + ${k}Orbit*vec2(cos(ph), sin(ph));
    tg = glLens(tg, p, step(${j + .5}, nL), floor(${k}Shape + .5), floor(${k}Op + .5), c, ${k}Size*(1. + ${k}Breathe*sin(ph)), ${k}Amt, ${k}Soft, ${k}Rim, px); }`; }).join('');
  return {
  name:'Gradient lens', kind:'2d', group:'layer', lenses:N,
  params, groups,
  glsl: `
// Gradient lens: soft gradients built from lens shapes, in the style of animated-gradient motion graphics.
// One gradient coordinate per pixel (vertical, radial or angular), coloured through the palette; a stack of up
// to six lenses, applied in order, each changes the coordinate inside its shape: shifts it, flips it (the lens
// look), stretches it, or replaces it with a radial gradient of its own. Edges can be soft, and a glossy rim
// (a thin band where the coordinate is pushed and lit) marks where shapes meet. Mirror symmetry, and the
// global grain keeps the soft ramps from banding.
// Seamless: lenses orbit and breathe on whole cycles per loop, the base drifts whole palette cycles.
float glDist(vec2 p, float sh, vec2 c, float r){   // negative inside
  vec2 q = p - c;
  if(sh < .5) return length(q) - r;                                   // circle
  if(sh < 1.5) return abs(length(q) - r) - r*.18;                      // ring
  if(sh < 2.5){ float R = r*3.; return length(q + vec2(0., R)) - R; }  // horizon arc: the crest of a wide circle
  return (length(q/vec2(1.7, .65)) - r)*.65;                           // ellipse
}
// tg.x: the gradient coordinate, tg.y: the rim light so far
vec2 glLens(vec2 tg, vec2 p, float on, float sh, float op, vec2 c, float r, float amt, float soft, float rim, float px){
  if(on < .5) return tg;
  float d = glDist(p, sh, c, r), w = max(soft, px*1.5), m = 1. - smoothstep(-w, w, d);
  float t = tg.x, t2;
  if(op < .5) t2 = t + amt;                                    // offset: shift the gradient
  else if(op < 1.5) t2 = amt - t;                              // invert: flip it
  else if(op < 2.5) t2 = t*(1. + amt);                         // scale: stretch it
  else t2 = amt + .5*length(p - c)/max(r, .01);                // radial: a gradient of its own, from the centre
  float rw = max(soft*.6, px*2.) + .004, band = rim*exp(-d*d/(rw*rw));
  return vec2(mix(t, t2, m) + band*.12, tg.y + band);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float mr = floor(u_mirror + .5);
  if(mr > .5) p.x = abs(p.x);
  if(mr > 1.5) p.y = abs(p.y);
  float T1 = T*floor(u_lensCycles + .5), nL = floor(u_lenses + .5), bs = floor(u_base + .5), t;
  vec2 b = p - vec2(u_baseCx, u_baseCy);
  if(bs < .5) t = dot(b, vec2(sin(u_baseAngle), cos(u_baseAngle)))*u_baseScale*.5;
  else if(bs < 1.5) t = length(b)*u_baseScale*.5;
  else t = (atan(b.y, b.x) - u_baseAngle)/TAU*max(1., floor(u_baseScale*2. + .5));   // whole repeats round, so no seam
  t -= uPhase*floor(u_drift + .5);
  vec2 tg = vec2(t, 0.);${calls}
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 col = pal(tg.x + off);
  return mix(col, vec3(1.), clamp(u_rimLight*tg.y*.6, 0., .8));   // the glossy rims
}`
  };
})(),
flowField: {
  name:'Flow-field strokes', kind:'2d', bg:true,
  params:[
    ['cells','Stroke grid (cells per frame height)',4,60,1,16,I], ['perCell','Strokes per cell',1,3,1,2,I],
    ['length','Stroke length (cells)',.1,2,.01,1.5], ['width','Line width (share of a cell)',.005,.3,.005,.05],
    ['taper','Taper (thin ends)',0,1,.01,.7], ['jitter','Seed scatter',0,1,.01,1],
    ['fieldMode','Field: curl · angle',0,1,1,0,I], ['fieldScale','Field scale (swirls per frame height)',.2,4,.01,1.1],
    ['turbulence','Turbulence (finer swirls)',0,1.5,.01,.35], ['wind','Prevailing flow',0,3,.01,0],
    ['windAngle','Flow direction',-3.1416,3.1416,.005,0], ['evolve','Evolve (how far the field travels per loop)',0,3,.01,.7],
    ['colorBy','Colour: along stroke · direction · per stroke',0,2,1,0,I],
    ['colSpan','Colour span (palette)',0,2,.01,.6], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['shade','Light and dark strokes',0,1,.01,.25], ['opacity','Stroke opacity',.1,1,.01,1],
  ],
  groups:{cells:'Details', perCell:'Details', length:'Details', width:'Details', taper:'Details', jitter:'Details',
    fieldMode:'Shape', fieldScale:'Shape', turbulence:'Shape', wind:'Shape', windAngle:'Shape', evolve:'Animation',
    colorBy:'Colour & shading', shade:'Colour & shading', opacity:'Colour & shading'},
  glsl: `
// Flow-field strokes: generative pen-plotter lines that follow a noise field. The field is gradient noise
// (two octaves, the second for turbulence) turned into directions, either by its curl (swirling, never
// converging) or by reading the noise as an angle; a prevailing flow can be blended in. Strokes start
// from scattered seeds on a grid, a few per cell, and are traced forward and back along the field in
// short steps; each pixel measures its distance to the traced polylines, so the lines keep an even
// width that can taper to the ends. Overlaps blend in a fixed random order (weighted, so it is the same
// from any cell) and can be see-through.
// Seamless: the field is sampled at offsets that go once round a circle in noise space per loop (the
// octaves going opposite ways), so the strokes bend and come back; the seeds stay put.
vec3 ffNoised(vec2 p, float salt){   // gradient noise and its derivatives
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*f*(f*(f*6. - 15.) + 10.), du = 30.*f*f*(f*(f - 2.) + 1.);
  vec2 ga = hash33(vec3(i, salt)).xy*2. - 1., gb = hash33(vec3(i + vec2(1, 0), salt)).xy*2. - 1.;
  vec2 gc = hash33(vec3(i + vec2(0, 1), salt)).xy*2. - 1., gd = hash33(vec3(i + 1., salt)).xy*2. - 1.;
  float va = dot(ga, f), vb = dot(gb, f - vec2(1, 0)), vc = dot(gc, f - vec2(0, 1)), vd = dot(gd, f - 1.);
  float k = va - vb - vc + vd;
  return vec3(va + u.x*(vb - va) + u.y*(vc - va) + u.x*u.y*k,
              ga + u.x*(gb - ga) + u.y*(gc - ga) + u.x*u.y*(ga - gb - gc + gd) + du*(u.yx*k + vec2(vb, vc) - va));
}
vec2 ffDir(vec2 x){   // the unit direction of the field at x
  vec2 q = x*u_fieldScale;
  vec3 a = ffNoised(q + vec2(cos(T), sin(T))*u_evolve, 1.7);
  vec3 b = ffNoised(q*2.3 + vec2(5.2, 1.3) + vec2(cos(T + 2.1), -sin(T + 2.1))*u_evolve*1.3, 4.1);
  vec2 d;
  if(u_fieldMode < .5){ vec2 g = a.yz + u_turbulence*2.3*b.yz; d = vec2(g.y, -g.x); }   // curl: along the noise contours
  else { float an = (a.x + u_turbulence*b.x)*TAU*1.2; d = vec2(cos(an), sin(an)); }     // angle: the noise read as a heading
  d = d/(length(d) + 1e-5) + u_wind*vec2(cos(u_windAngle), sin(u_windAngle));
  return d/(length(d) + 1e-5);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float cs = 2./floor(u_cells + .5), np = floor(u_perCell + .5), cb = floor(u_colorBy + .5);
  float W = u_width*cs*.5, hl = min(u_length*.5, 1. - u_width*.5)*cs, h = hl/8.;   // radius, half length (stays within a cell, so 3×3 cells cover it), step
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec2 gi = floor(p/cs);
  vec3 acc = vec3(0.); float wsum = 0., trans = 1.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++) for(int k = 0; k < 3; k++){
    if(float(k) >= np) break;
    vec2 cell = gi + vec2(i, j);
    vec3 hs = hash33(vec3(cell, float(k)*13.1 + 2.7));
    vec2 s0 = (cell + .5 + (hs.xy - .5)*u_jitter)*cs;
    if(length(p - s0) > hl + W + px) continue;   // out of this stroke's reach: skip the tracing
    float best = 1e3, bt = 0.; vec2 bdir = vec2(1, 0);
    for(int side = 0; side < 2; side++){
      float sg = side == 0 ? 1. : -1.;
      vec2 x = s0;
      for(int n = 0; n < 8; n++){
        vec2 pa = p - x;
        if(length(pa) > (8. - float(n))*h + W + px) break;   // the rest of this half can't come back within reach
        vec2 dir = ffDir(x)*sg;
        float tt = clamp(dot(pa, dir)/h, 0., 1.), dd = length(pa - dir*h*tt);
        if(dd < best){ best = dd; bt = sg*(float(n) + tt)/8.; bdir = dir*sg; }
        x += dir*h;
      }
    }
    float r = W*(1. - u_taper*bt*bt), rr = max(r, px*.6);   // lines thinner than a pixel draw fainter, not broken
    float a = (1. - smoothstep(-px, px, best - rr))*(r/rr)*u_opacity;
    if(a <= 0.) continue;
    float t = cb < .5 ? .5*u_colSpan*bt + .2*hs.z
            : cb < 1.5 ? atan(bdir.y, bdir.x)/TAU*max(1., floor(u_colSpan + .5))   // whole palette turns round the compass, so no seam
            : fract(hs.z*7.13)*u_colSpan;
    vec3 col = pal(off + t)*(1. + u_shade*(fract(hs.x*5.3 + hs.y*3.1) - .5)*1.2);
    float w = a*exp2(hs.z*10.);                 // a random depth: the top stroke wins wherever strokes cross
    acc += col*w; wsum += w; trans *= 1. - a;
  }
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  return bgDone(wsum > 0. ? bgOver(bg, acc/wsum, 1. - trans) : bg);
}`
},
reactDiff: {
  name:'Reaction-diffusion', kind:'2d', bg:true,
  // the simulation (09e-sim.js) restarts when one of these changes; the rest only change how it's shown
  sim:{keys:['feed', 'kill', 'diffRatio', 'feedSpread', 'killSpread', 'seedShape', 'seedSize', 'seedCount', 'grid', 'speed', 'warm', 'xfade'], cpu:['grid', 'speed', 'warm', 'xfade']},   // cpu: read by the page (grid size and step counts), not the shader
  params:[
    ['feed','Feed rate',.01,.1,.0005,.0545], ['kill','Kill rate',.04,.075,.0005,.062], ['diffRatio','Diffusion ratio (catalyst : substrate)',.3,.7,.005,.5],
    ['feedSpread','Feed varies left → right',-1,1,.01,0], ['killSpread','Kill varies bottom → top',-1,1,.01,0],
    ['seedShape','Seed: dots · ring · stripes · speckle · square',0,4,1,0,I], ['seedSize','Seed size',.02,.4,.005,.06], ['seedCount','Seed dots',1,40,1,14,I],
    ['grid','Grid (cells per frame height)',96,512,1,256,I], ['speed','Speed (steps / second)',10,400,1,150], ['warm','Head start (steps before the loop)',0,6000,10,2500],
    ['xfade','Loop blend (share of the loop)',.05,.5,.01,.25],
    ['level','Edge level',.05,.45,.005,.2], ['edge','Edge softness',.005,.25,.005,.06], ['emboss','Emboss',0,1,.01,.45],
    ['colSpan','Colour span (palette)',0,4,.01,1.5], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{feed:'Shape', kill:'Shape', diffRatio:'Shape', feedSpread:'Layout', killSpread:'Layout', seedShape:'Layout', seedSize:'Layout', seedCount:'Layout',
    grid:'Details', speed:'Animation', warm:'Animation', xfade:'Animation', level:'Colour & shading', edge:'Colour & shading', emboss:'Colour & shading'},
  glsl: `
// Reaction-diffusion (Gray-Scott): two chemicals on a wrapping grid. The substrate u is fed in, the
// catalyst v turns it into more of itself (u + 2v → 3v) and is killed off; both spread, v more slowly.
// The feed and kill rates choose the pattern (coral, spots that divide, mazes, stripes, worms), and
// can vary across the frame to show several at once. Seeded from dots, a ring, stripes, speckle or a
// square. The state lives in float buffers stepped by simStep; image() shows the catalyst through the
// palette, with an emboss from its slope. Seamless: see 09e-sim.js (the end of the loop blends into a
// second run that finishes on the loop's first frame).
vec2 rdAt(ivec2 c){ ivec2 n = ivec2(uSimSize); return texelFetch(uSimA, (c % n + n) % n, 0).rg; }
vec4 simStep(ivec2 c){
  vec2 s = rdAt(c);
  vec2 lap = -s + .2*(rdAt(c + ivec2(1, 0)) + rdAt(c - ivec2(1, 0)) + rdAt(c + ivec2(0, 1)) + rdAt(c - ivec2(0, 1)))
           + .05*(rdAt(c + ivec2(1, 1)) + rdAt(c + ivec2(-1, 1)) + rdAt(c + ivec2(1, -1)) + rdAt(c - ivec2(1, 1)));   // weights sum to zero
  vec2 q = (vec2(c) + .5)/uSimSize - .5;
  float f = u_feed + u_feedSpread*.025*q.x, k = u_kill + u_killSpread*.012*q.y;
  float r = s.x*s.y*s.y;   // the reaction
  return vec4(clamp(s + vec2(lap.x - r + f*(1. - s.x), u_diffRatio*lap.y + r - (f + k)*s.y), 0., 1.), 0., 1.);
}
vec4 simSeed(ivec2 c){
  vec2 q = (vec2(c) + .5 - .5*uSimSize)/uSimSize.y;   // frame-height units round the centre
  float sh = floor(u_seedShape + .5), r = u_seedSize, v = 0., nd = floor(u_seedCount + .5);
  if(sh < .5){
    for(int i = 0; i < 40; i++){
      if(float(i) >= nd) break;
      vec3 h = hash33(vec3(float(i), 4.1, 7.3));
      v = max(v, step(length(q - (h.xy - .5)*vec2(uSimSize.x/uSimSize.y, 1.)*.9), r*(.5 + .5*h.z)));
    }
  }
  else if(sh < 1.5) v = step(abs(length(q) - r*3.), .012 + r*.1);                  // a ring
  else if(sh < 2.5) v = step(abs(fract(q.x/(r*2.)) - .5), .07);                     // stripes
  else if(sh < 3.5) v = step(1. - r*.25, hash12(floor(vec2(c)/4.)*.731 + 3.1));    // speckle, in 4×4 clumps (single cells die out)
  else v = step(max(abs(q.x), abs(q.y)), r*1.5);                                    // a square
  v *= .9 + .2*hash12(vec2(c) + 17.3);   // a little noise, so it doesn't stay perfectly symmetric
  return vec4(1. - .5*v, .25*v, 0., 1.);
}
float rdV(vec2 uv){ return mix(simTex(uSimA, uv).g, simTex(uSimB, uv).g, uSimMix); }
vec3 image(vec2 p){
  vec2 uv = vec2(p.x*uSimSize.y/uSimSize.x, p.y)*.5 + .5, e = 1./uSimSize;   // the grid fills the frame (and wraps beyond it)
  float v = rdV(uv);
  vec2 g = vec2(rdV(uv + vec2(e.x, 0.)) - rdV(uv - vec2(e.x, 0.)), rdV(uv + vec2(0., e.y)) - rdV(uv - vec2(0., e.y)));
  float lit = .55 + .45*dot(normalize(vec3(-g*30., 1.)), normalize(vec3(-.5, .6, .65)));
  float cover = smoothstep(u_level - u_edge, u_level + u_edge, v);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 col = pal(off + v*u_colSpan)*mix(1., lit*1.3, u_emboss);
  return bgDone(bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.), col, cover));
}`
},
slimeMould: {
  name:'Slime mould', kind:'2d', bg:true,
  // the simulation (09e-sim.js) restarts when one of these changes; the rest only change how it's shown
  sim:{agents:true, keys:['sensorAngle', 'sensorDist', 'turnAngle', 'stepSize', 'wander', 'deposit', 'decay', 'diffuse', 'agents', 'seedShape', 'seedSize', 'grid', 'speed', 'warm', 'xfade'],
    cpu:['agents', 'grid', 'speed', 'warm', 'xfade']},   // cpu: read by the page (how many agents, grid size and step counts), not the shader
  params:[
    ['sensorAngle','Sensor angle (radians)',.05,1.6,.01,.785], ['sensorDist','Sensor distance (cells)',1,40,.5,9], ['turnAngle','Turn angle (radians)',.02,1.6,.01,.785],
    ['stepSize','Step (cells)',.2,4,.05,1], ['wander','Wander',0,1,.01,.4],
    ['deposit','Trail deposit',.05,5,.05,1], ['decay','Trail fade (per step)',.005,.6,.005,.3], ['diffuse','Trail spread',0,1,.01,.3],
    ['agents','Agents (thousands)',8,400,1,150,I], ['seedShape','Start: everywhere · disc · ring · burst',0,3,1,0,I], ['seedSize','Start size',.05,.5,.01,.3],
    ['grid','Grid (cells per frame height)',128,900,1,480,I], ['speed','Speed (steps / second)',10,240,1,60], ['warm','Head start (steps before the loop)',0,6000,10,600],
    ['xfade','Loop blend (share of the loop)',.05,.5,.01,.25],
    ['exposure','Exposure',.1,20,.05,2.5], ['contrast','Contrast',.3,3,.01,1], ['colorBy','Colour: density · orientation',0,1,1,0,I],
    ['colSpan','Colour span (palette)',0,4,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{sensorAngle:'Shape', sensorDist:'Shape', turnAngle:'Shape', stepSize:'Shape', wander:'Shape', deposit:'Shape', decay:'Shape', diffuse:'Shape',
    agents:'Layout', seedShape:'Layout', seedSize:'Layout', grid:'Details', speed:'Animation', warm:'Animation', xfade:'Animation',
    exposure:'Colour & shading', contrast:'Colour & shading'},
  glsl: `
// Slime mould (physarum): many agents roam a trail map. Each senses the trail ahead, ahead-left and
// ahead-right, turns toward the strongest, steps forward and adds to the trail where it lands; the trail
// spreads and fades. Networks of veins form, thicken and keep re-routing. The agents (x, y, heading, in
// grid cells) and the trail live in float buffers (09e-sim.js); image() shows the trail through the
// palette, by density or by the orientation of the lines.
float smRand(ivec2 c, float salt){ return hash12(vec2(c) + 97.3*fract(vec2(.7548776, .5698403)*(uSimStep + salt))); }   // new each step
float smSense(vec2 pos, float a){ return simTex(uSimB, (pos + u_sensorDist*vec2(cos(a), sin(a)))/uSimSize).r; }
vec4 agentSeed(ivec2 c){
  vec3 h = hash33(hash33(vec3(vec2(c)*.7071 + .31, 17.9))*413.7 + 2.3);
  vec2 mid = .5*uSimSize; float R = u_seedSize*uSimSize.y, sh = floor(u_seedShape + .5), t = h.y*TAU, a = h.z*TAU;
  vec2 pos;
  if(sh < .5) pos = h.xy*uSimSize;                                            // everywhere, any heading
  else if(sh < 1.5) pos = mid + R*sqrt(h.x)*vec2(cos(t), sin(t));              // a disc
  else if(sh < 2.5){ pos = mid + R*vec2(cos(t), sin(t)); a = t + PI; }          // a ring, facing in
  else { pos = mid + .15*R*sqrt(h.x)*vec2(cos(t), sin(t)); a = t; }             // a burst, facing out
  return vec4(mod(pos, uSimSize), a, 1.);
}
vec4 agentStep(ivec2 c){
  vec4 ag = texelFetch(uSimA, c, 0);
  vec2 pos = ag.xy; float a = ag.z, ta = u_turnAngle;
  float f = smSense(pos, a), l = smSense(pos, a + u_sensorAngle), r = smSense(pos, a - u_sensorAngle);
  if(f >= l && f >= r){}                                     // straight on
  else if(f < l && f < r) a += smRand(c, 0.) < .5 ? ta : -ta;  // both sides beat ahead: either way
  else a += l > r ? ta : -ta;                                // toward the stronger side
  a += (smRand(c, .5) - .5)*u_wander;
  pos += u_stepSize*vec2(cos(a), sin(a));
  return vec4(mod(pos, uSimSize), mod(a, TAU), 1.);
}
vec4 smAt(ivec2 c){ ivec2 n = ivec2(uSimSize); return texelFetch(uSimA, (c % n + n) % n, 0); }
vec4 trailStep(ivec2 c){
  vec4 b = vec4(0.);
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++) b += smAt(c + ivec2(x, y));
  return mix(smAt(c), b/9., u_diffuse)*(1. - u_decay);
}
// the amount, and the line's orientation as a doubled angle (so paths walked both ways don't cancel)
vec4 agentDeposit(vec2 d){ return u_deposit*vec4(1., d.x*d.x - d.y*d.y, 2.*d.x*d.y, 0.); }
vec3 image(vec2 p){
  vec2 uv = vec2(p.x*uSimSize.y/uSimSize.x, p.y)*.5 + .5;   // the grid fills the frame (and wraps beyond it)
  vec4 s = mix(simTex(uSimA, uv), simTex(uSimB, uv), uSimMix);
  float v = 1. - exp(-s.r*u_exposure*.02), cover = pow(v, u_contrast);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float key = floor(u_colorBy + .5) < .5 ? v : atan(s.b, s.g)/TAU + .5;
  return bgDone(bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.), pal(off + key*u_colSpan), cover));
}`
},
cymatics: {
  name:'Cymatics plate', kind:'2d', bg:true,
  params:[
    ['shape','Plate: square · circle',0,1,1,0,I],
    ['style','Draw: sand grains · glowing lines · height field',0,2,1,0,I],
    ['m1','Mode A: m (circle: diameters)',0,10,1,3,I], ['n1','Mode A: n (circle: rings)',1,10,1,5,I],
    ['m2','Mode B: m',0,10,1,4,I], ['n2','Mode B: n',1,10,1,7,I],
    ['sign','Swapped term (square: −1 to +1)',-1,1,.01,1],
    ['morph','Change modes: A ↔ B · walk up from A',0,1,1,0,I], ['morphCycles','A ↔ B morphs / loop',0,8,1,1,I],
    ['steps','Walk steps / loop',2,8,1,4,I], ['stepM','Walk step in m',-2,2,1,0,I], ['stepN','Walk step in n',-2,2,1,1,I],
    ['hold','Hold on each mode',0,.95,.01,.6], ['audio','Morph with live audio (bass)',0,1,1,0,B],
    ['size','Plate size',.2,1.2,.005,.52], ['angle','Angle',-3.14,3.14,.01,0], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['grain','Grain spacing',.003,.04,.0005,.008], ['grainSize','Grain size',.2,1,.01,.55],
    ['width','Line width (sand band, glowing line)',.002,.1,.001,.02], ['pull','Pull toward the lines',0,1,.01,.85],
    ['scatter','Loose sand',0,1,.01,.12], ['hop','Grain hop',0,1,.01,.3], ['hopCycles','Hops / loop',1,32,1,8,I],
    ['glow','Glow',0,3,.01,.6], ['bump','Height relief',0,3,.01,1], ['vib','Vibrations / loop',0,16,1,4,I],
    ['plateCol','Plate colour (palette pos)',0,1,.005,.6], ['plateDark','Plate darkness',0,1,.01,.85], ['rim','Plate rim',0,1,.01,.5],
    ['colSpan','Colour span (palette)',0,2,.01,.5], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{m1:'Shape', n1:'Shape', m2:'Shape', n2:'Shape', morph:'Animation', steps:'Animation', stepM:'Animation', stepN:'Animation', hold:'Animation',
    audio:'Beat', size:'Layout', angle:'Layout', grainSize:'Shape', vib:'Animation', bump:'Colour & shading'},
  glsl: `
// Cymatics plate: sand on a vibrating plate gathering along the nodal lines of a standing wave
// (Chladni figures). Square plate: cos(nπx)cos(mπy) ± cos(mπx)cos(nπy); circular plate: the Bessel
// mode J_m(k·r)·cos(mθ), with k a zero of J_m so the rim is a nodal ring (J_m by a 32-point
// trapezoid of its integral, the zero by McMahon's or, for high m, Olver's expansion). Modes morph A ↔ B, or walk up a
// sequence and back, or follow the bass of live audio. Drawn as sand (grains on a jittered grid,
// pulled toward the lines along the field's gradient, hopping where the plate moves most), as
// glowing lines (distance |f|/|∇f|), or as the vibrating height field.
// Seamless: morphs, walks, hops, vibrations and rotation are all whole cycles per loop; a walk ends
// by morphing back to its first mode.
uniform sampler2D uAudio;
uniform float uAudioOn;
float cyBessel(float m, float x){               // J_m(x) = (1/π)∫₀^π cos(mτ − x sin τ) dτ
  float s = .5*(1. + cos(m*PI));
  for(int i = 1; i < 32; i++){ float t = float(i)*PI/32.; s += cos(m*t - x*sin(t)); }
  return s/32.;
}
float cyZero(float m, float n){                 // the n-th positive zero of J_m
  if((n < 1.5 && m > 3.5) || (n < 2.5 && m > 6.5)){   // high m, few rings: Olver's expansion (from the Airy zeros)
    float a = (n < 1.5 ? 2.33811 : 4.08795)*.7937005, c = pow(m, 1./3.);
    return m + a*c + .3*a*a/c;
  }
  float b = (n + m*.5 - .25)*PI, mu = 4.*m*m, e = 8.*b;   // otherwise McMahon's
  return b - (mu - 1.)/e - 4.*(mu - 1.)*(7.*mu - 31.)/(3.*e*e*e);
}
vec3 cyMode(vec2 q, float m, float n, float sq){   // (f, ∂f/∂x, ∂f/∂y) for one mode
  if(sq > .5){
    float a = PI*n, b = PI*m, s = u_sign;
    float cnx = cos(a*q.x), cmy = cos(b*q.y), cmx = cos(b*q.x), cny = cos(a*q.y);
    float f = cnx*cmy + s*cmx*cny;
    return vec3(f, -a*sin(a*q.x)*cmy - s*b*sin(b*q.x)*cny, -b*cnx*sin(b*q.y) - s*a*cmx*sin(a*q.y));
  }
  float k = cyZero(m, n);
  vec3 r = vec3(0.);
  for(int i = 0; i < 3; i++){                   // the value and a small step in x and in y
    vec2 qq = q + (i == 1 ? vec2(.002, 0.) : i == 2 ? vec2(0., .002) : vec2(0.));
    float v = cyBessel(m, k*length(qq))*cos(m*atan(qq.y, qq.x));
    if(i == 0) r.x = v; else if(i == 1) r.y = v; else r.z = v;
  }
  return vec3(r.x, (r.y - r.x)/.002, (r.z - r.x)/.002)*2.5;   // scaled to about the square's range
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float sq = u_shape < .5 ? 1. : 0., st = floor(u_style + .5);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  // which two modes, and how far between them
  vec4 md = vec4(floor(u_m1 + .5), floor(u_n1 + .5), floor(u_m2 + .5), floor(u_n2 + .5));
  float bl;
  if(u_morph < .5){
    float mc = floor(u_morphCycles + .5);
    bl = mc > .5 ? .5 - .5*cos(T*mc) : 0.;
    bl = smoothstep(u_hold*.5, 1. - u_hold*.5, bl);
  } else {
    float S = floor(u_steps + .5), x = uPhase*S, i = floor(x), j = mod(i + 1., S);
    vec2 dv = vec2(floor(u_stepM + .5), floor(u_stepN + .5));
    md.xy = max(md.xy + i*dv, vec2(0., 1.)); md.zw = max(vec2(floor(u_m1 + .5), floor(u_n1 + .5)) + j*dv, vec2(0., 1.));
    bl = smoothstep(u_hold, 1., fract(x));
  }
  if(u_audio > .5 && uAudioOn > .5){
    float b = 0.;
    for(int i = 0; i < 4; i++) b += textureLod(uAudio, vec2(.02 + float(i)*.035, .125), 0.).r;
    bl = smoothstep(.1, .8, b*.3);
  }
  // plate coordinates
  vec2 q = rot(u_angle + T*floor(u_spin + .5))*p/u_size;
  float pq = px/u_size;                         // one pixel, in plate units
  float edge = sq > .5 ? max(abs(q.x), abs(q.y)) - 1. : length(q) - 1.;
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec3 F = cyMode(q, md.x, md.y, sq);
  if(bl > .001) F = mix(F, cyMode(q, md.z, md.w, sq), bl);
  float gl = max(length(F.yz), 1e-4), dn = abs(F.x)/gl;   // distance to the nearest nodal line
  vec3 plate = mix(pal(off + u_plateCol), vec3(0.), u_plateDark), col = plate;
  if(st < .5){                                  // sand: grains pulled toward the lines
    float cs = u_grain, hc = floor(u_hopCycles + .5);
    vec2 gp = q/cs, gi = floor(gp);
    for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec2 c = gi + vec2(float(x), float(y));
      vec2 g = (c + vec2(hash12(c), hash12(c + 7.7)))*cs;
      float fg = F.x + dot(F.yz, g - q);         // the field at the grain, from the pixel's (linear)
      float d0 = fg/gl;
      bool loose = hash12(c + 3.3) < u_scatter;
      if(abs(d0) > u_width + cs*u_pull*.9 && !loose) continue;
      if(!loose) g -= F.yz/gl*clamp(d0, -cs*.9, cs*.9)*u_pull;   // at most a cell, so the 3×3 search still finds it
      float amp = min(abs(fg), 1.)*u_hop;          // grains hop where the plate moves most
      float hp = hash12(c + 11.1)*TAU;
      g += vec2(cos(hp), sin(hp))*cs*amp*.8*max(0., sin(T*hc + hp));
      float r = cs*.5*u_grainSize*(.7 + .6*hash12(c + 5.5));
      float dd = length(q - g) - r;
      vec3 gc = mix(vec3(.95, .9, .8), pal(off + hash12(c + 2.2)*u_colSpan + .1), .55)*(.75 + .35*hash12(c + 9.9));
      col = mix(col, gc, 1. - smoothstep(-pq, pq, dd));
    }
    col += pal(off + .1)*u_glow*.25*exp(-dn/(u_width*2.));
  } else if(st < 1.5){                          // glowing lines
    float w = u_width*.5, ln = 1. - smoothstep(w - pq, w + pq, dn);
    vec3 lc = pal(off + length(q)*u_colSpan);
    col = plate + lc*(ln + u_glow*exp(-dn/(u_width*2.5))*.6);
  } else {                                      // height field: the plate itself, vibrating
    float vc = floor(u_vib + .5), cv = vc > .5 ? cos(T*vc) : 1.;
    float h = F.x*.5*cv;
    vec3 n = normalize(vec3(-F.yz*u_bump*.06*cv, 1.)), L = normalize(vec3(.5, .7, 1.));
    col = pal(off + .5 + h*u_colSpan)*(.35 + .75*clamp(dot(n, L), 0., 1.));
    col += pow(clamp(dot(reflect(-L, n), vec3(0., 0., 1.)), 0., 1.), 30.)*.4;
    col = mix(col, col*.25, (1. - smoothstep(u_width*.25 - pq, u_width*.25 + pq, dn))*u_glow*.5);
  }
  col += pal(off + u_plateCol + .2)*u_rim*exp(-abs(edge)/(pq*3. + .004))*.8;   // the plate's rim
  return bgDone(bgOver(col, bg, smoothstep(-pq, pq, edge)));
}`
},
eclipse: {
  name:'Eclipse', kind:'2d', bg:true,
  params:[
    ['path','Path: fly through · slide across',0,1,1,0,I],
    ['discs','Discs',1,8,1,3,I], ['passes','Passes / loop (− reverses)',-6,6,1,1,I],
    ['size','Disc size',.1,1.5,.005,.62], ['grow','Growth over a pass (fly through)',1,40,.1,12], ['mid','Normal size at (share of a pass)',0,1,.01,.35],
    ['spread','Slide out as it grows (fly through)',0,2,.005,1.1],
    ['rowLen','Row length (slide across)',.2,3,.01,1.6], ['swell','Swell at the centre (slide across)',0,3,.01,1],
    ['dir','Direction',-3.14,3.14,.01,3.14], ['dirStep','Turn per disc',-3.14,3.14,.01,0],
    ['fade','Fade at the ends of a pass',.01,.5,.005,.12],
    ['rimPos','Rim colour (palette pos)',.05,.95,.005,.7], ['coreW','Rim to core width',.02,1,.005,.35], ['halo','Halo width',.005,.5,.005,.09],
    ['soft','Soft focus',0,1,.01,0], ['glow','Rim glow',0,2,.01,.4],
    ['combine','Overlap: screen · add · field wrap',0,2,1,0,I],
    ['fringe','Colour fringe',0,.08,.001,.012],
    ['streaks','Radial streaks',0,1,.01,.35], ['spokes','Streak count',16,240,1,120,I], ['grainCore','Core grain',0,.5,.005,.12],
    ['shadow','Shadow ring',0,1,.01,0],
    ['wedge','Wedge split (half-angle)',0,1.57,.01,0], ['wedgeShift','Wedge colour shift (palette)',0,1,.005,.35],
    ['wedgeAngle','Wedge angle',-3.14,3.14,.01,0], ['wedgeSpin','Wedge turns / loop',-4,4,1,0,I],
    ['discShift','Colour step per disc (palette)',0,1,.005,0],
    ['colSpan','Colour span (palette)',.2,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{path:'Animation', discs:'Animation', passes:'Animation', grow:'Animation', mid:'Animation', spread:'Animation', rowLen:'Layout', swell:'Layout',
    dir:'Layout', dirStep:'Layout', fade:'Animation', size:'Layout', rimPos:'Shape', coreW:'Shape', halo:'Shape', soft:'Shape',
    glow:'Glow & effects', fringe:'Glow & effects', streaks:'Glow & effects', spokes:'Glow & effects', grainCore:'Glow & effects', shadow:'Glow & effects',
    wedge:'Details', wedgeShift:'Details', wedgeAngle:'Details', wedgeSpin:'Details', discShift:'Colour & shading'},
  glsl: `
// Eclipse: glowing discs that fly past the viewer and overlap like lenses. Each disc is a palette
// position u by distance from its centre: 0 far out, rising through a soft halo (a fixed width in the
// frame, so a near disc doesn't flood it) to the rim colour
// (u_rimPos) at the rim, then on to 1 (the core) over the rim-to-core width; the palette's stops run
// outer halo → rim → core. Discs fly through (each grows by u_grow over a pass and slides out along
// its direction as it grows) or slide across in a row (largest at the centre). Overlaps combine by
// screen, add, or field (u summed first, then coloured, so overlaps wrap round the palette).
// Radial streaks (angular value noise, whole spokes round so no seam) light and darken the inside of a
// disc as it grows; grain on the core; a colour fringe draws red and blue from slightly scaled copies; a
// shadow ring sits outside the halo; a wedge from the centre shifts the colours inside it.
// Seamless: disc k is at fract(uPhase·passes + k/N) of its pass, fading out at both ends of the
// pass; wedge turns, colour flow and grain are whole cycles per loop.
float ecSpokes(vec2 q, float k, float M){
  float a = (atan(q.y, q.x)/TAU + .5)*M, i = floor(a), f = fract(a);
  return mix(hash12(vec2(mod(i, M), k*17.3)), hash12(vec2(mod(i + 1., M), k*17.3)), f*f*(3. - 2.*f));
}
vec3 ecImage(vec2 p, vec3 bg, float px){
  float N = floor(u_discs + .5), P = floor(u_passes + .5), M = floor(u_spokes + .5), cm = floor(u_combine + .5);
  float ramp = uPalMode == 1 ? (float(uNStops) - 1.)/float(uNStops) : 1.;   // u = 1 lands on the last stop, not back on the first
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float halo = u_halo*(1. + 4.*u_soft), coreW = min(u_coreW*(1. + 2.*u_soft), 1.);
  if(u_wedge > .001){
    float wa = u_wedgeAngle + T*floor(u_wedgeSpin + .5);
    float ang = abs(atan(dot(p, vec2(-sin(wa), cos(wa))), dot(p, vec2(cos(wa), sin(wa)))));
    off += u_wedgeShift*smoothstep(-px, px, (u_wedge - ang)*length(p));
  }
  float gr = hash12(gl_FragCoord.xy + vec2(fract(uPhase*60.)*731., 0.)) - .5;
  vec3 acc = vec3(0.);
  float cover = 0., shade = 0., U = 0.;
  for(int i = 0; i < 8; i++){
    float k = float(i);
    if(k >= N) break;
    float s = fract(uPhase*P + k/N);
    float o = smoothstep(0., u_fade, s)*smoothstep(1., 1. - u_fade, s);
    float a = u_dir + k*u_dirStep;
    vec2 dv = vec2(cos(a), sin(a)), c;
    float R;
    if(u_path < .5){ float sc = pow(u_grow, s - u_mid); R = u_size*sc; c = dv*u_spread*u_size*(sc - 1.); }
    else { float x = (s*2. - 1.)*u_rowLen; R = u_size*(1. + u_swell*(1. - x*x/(u_rowLen*u_rowLen)))/(1. + u_swell); c = dv*x; }
    vec2 q = p - c;
    float r = length(q), d = r/max(R, 1e-4), e = r - R;   // e: distance outside the rim, in frame units (the halo's width doesn't grow with the disc)
    float u = e > 0. ? u_rimPos*exp(-e/halo) : u_rimPos + (1. - u_rimPos)*smoothstep(1., 1. - coreW, d);
    float inner = smoothstep(u_rimPos, 1., u);
    float w = smoothstep(0., .08, u)*o;
    vec3 cc = pal(off + k*u_discShift + u*ramp*u_colSpan)*(1. + u_glow*.5*exp(-abs(e)/halo));
    cc *= 1. + (u_streaks*1.6*smoothstep(.1, .9, s)*(ecSpokes(q, k, M) - .5) + u_grainCore*2.*gr)*inner;   // rays and grain light and darken the core
    cc = clamp(cc, 0., 1.);
    if(cm < .5) acc = 1. - (1. - acc)*(1. - cc*w);
    else acc += cc*w;
    U += u*o;
    cover = 1. - (1. - cover)*(1. - w);
    shade = max(shade, u_shadow*o*exp(-pow((e - 2.5*halo)/(halo + .05), 2.)));
  }
  if(cm > 1.5) acc = pal(off + U*ramp*u_colSpan)*cover;
  vec3 col = mix(bg, acc/max(cover, 1e-3), cover);   // acc is over black; un-premultiply, then lay over the ground
  return col*(1. - min(shade, .9));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  vec3 bg = background(gl_FragCoord.xy/uRes);
  if(u_fringe < .0005) return ecImage(p, bg, px);
  return vec3(ecImage(p*(1. + u_fringe), bg, px).r, ecImage(p, bg, px).g, ecImage(p*(1. - u_fringe), bg, px).b);
}`
},
gradBrush: {
  name:'Gradient brush', kind:'2d', group:'graphic', bg:true, text:true, textFor:['brush', 7], drawn:true,   // the letter brush stamps the Text panel's words or picture; drawn: strokes drawn on the canvas (12f-draw-brush.js)
  params: gbParams(false), groups: gbGroups(),
  glsl: gbGlsl()
},
gradBlend: {
  name:'Gradient blends', kind:'2d', group:'graphic', bg:true, text:true, textFor:['brush', 7], drawn:true,
  params: gbParams(true), groups: gbGroups(),
  glsl: gbGlsl()
},
pictureDust: {
  name:'Picture dust', kind:'2d', group:'graphic', bg:true, image:true,
  params: dustParams(false), groups: dustGroups(false),
  points: {keys: ['count'], cpu: ['count'], count: p => [+p.count*1000, 1]},   // 09f-points.js; cpu: read by the page, not the shader
  glsl: dustGlsl(false)
},
attractors: {
  name:'Strange attractors', kind:'2d', bg:true,
  params:[
    ['attractor','Attractor: Lorenz · Aizawa · Thomas · Halvorsen · Rössler · Chen · Dadras',0,6,1,0,I],
    ['shape','Shape (bends its key constant)',-1,1,.01,0],
    ['particles','Particles (thousands)',4,400,1,60,I], ['trail','Trail points per particle',1,24,1,6,I],
    ['gap','Trail spacing (steps along the path)',.25,30,.05,2.5],
    ['speed','Travel per loop (share of the path)',.0005,.05,.0005,.004],
    ['scale','Size',.2,2,.01,.85],
    ['turns','Turns / loop',-3,3,1,1,I], ['yaw','Turn angle',-3.14,3.14,.01,0], ['tilt','Tilt',-1.57,1.57,.01,.25], ['persp','Perspective',0,1,.01,.3],
    ['dot','Point size (pixels at 1080p)',.5,6,.05,1.3], ['bright','Brightness',.02,4,.01,.6],
    ['colour','Colour: speed · along the path · depth',0,2,1,0,I],
    ['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
  ],
  groups:{attractor:'Shape', shape:'Shape', particles:'Shape', trail:'Shape', gap:'Shape', speed:'Animation', scale:'Layout', turns:'Animation', yaw:'Layout', tilt:'Layout', persp:'Layout',
    dot:'Details', bright:'Glow & effects', colour:'Colour & shading', colSpan:'Colour & shading', offset:'Colour & shading', flow:'Colour & shading'},
  // the path is integrated once per setting (09f-points.js attractorPath); the particles only ride along it
  points: {keys: ['attractor', 'shape', 'particles', 'trail', 'speed'], cpu: ['attractor', 'shape', 'particles', 'trail'], count: p => [+p.particles*1000, +p.trail],
    data: p => attractorPath(p.attractor, p.shape), dataKey: p => 'attractor:' + Math.round(+p.attractor) + ':' + (+p.shape).toFixed(3)},
  glsl: `
// Strange attractors: particles ride a precomputed path of the attractor (a float texture, 09f-points.js).
// Particle i sits s*(i + phase*m) steps along it (s: the spacing, m whole): at the loop's end every
// particle stands where the one m ahead started, so the set of points is the same and the loop seamless.
// Each trails a few points behind; points fade where the path wraps round from its end to its start.
vec4 atPath(float x){   // the path at a (fractional) step
  float L = uPtsDataSize.x*uPtsDataSize.y; x = mod(x, L);
  float i0 = floor(x), i1 = mod(i0 + 1., L); int W = int(uPtsDataSize.x);
  vec4 a = texelFetch(uPtsData, ivec2(int(i0) % W, int(i0) / W), 0), b = texelFetch(uPtsData, ivec2(int(i1) % W, int(i1) / W), 0);
  return mix(a, b, x - i0);
}
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  float per = uPtsPer, N = uPtsN, fi = floor(float(id)/per), j = float(id) - fi*per;
  float L = uPtsDataSize.x*uPtsDataSize.y, s = L/N, mv = max(1., floor(u_speed*N + .5));
  float x = s*mod(fi + uPhase*mv, N) - j*u_gap, w = mod(x, L), edge = L*.02;
  float a = smoothstep(0., edge, w)*smoothstep(L, L - edge, w)*pow(1. - j/per, 1.5);
  if(a < .002) return false;
  vec4 P = atPath(x);
  vec3 X = P.xyz*u_scale;
  X.xz = rot(u_yaw + T*floor(u_turns + .5))*X.xz; X.yz = rot(u_tilt)*X.yz;
  float k = 1./max(.25, 1. - X.z*u_persp*.5);
  q = X.xy*k;
  size = u_dot*k*(1. - .5*j/per);
  float cm = floor(u_colour + .5), t = cm < .5 ? P.w : cm < 1.5 ? w/L : X.z*.5 + .5;
  col = vec4(pal(u_offset + t*u_colSpan + uPhase*floor(u_flow + .5)), a);
  return true;
}
#ifndef POINTS_VS
vec3 image(vec2 p){ vec4 a = ptsAt(p); return bgDone(vec4(background(gl_FragCoord.xy/uRes) + 1. - exp(-a.rgb*u_bright), 1.)); }
#endif
`
},
opArt: {
  name:'Op-art', kind:'2d', bg:true,
  params:[
    ['mode','Pattern: warped stripes · checker · concentric rings · dot field',0,3,1,0,I],
    ['freq','Bands down the frame',2,80,.5,56],
    ['amp','Warp (bands)',0,4,.01,1.4], ['waveK','Warp waves down the frame',0,8,.05,1.5], ['waveCycles','Warp cycles / loop',-8,8,1,1,I],
    ['ampGrow','Warp grows down the frame (stripes)',-1,1,.01,0],
    ['ringShape','Rings: squares · diamonds · circles',0,2,1,0,I], ['widthWave','Ring width swing',0,.95,.01,.6],
    ['dotSize','Dot size (share of the cell)',0,.75,.005,.32], ['dotSwing','Dot size swing',0,.5,.005,.18], ['radial','Dot wave: straight → radial',0,1,.01,0],
    ['scroll','Scroll (colour periods / loop)',-8,8,1,0,I],
    ['bulge','Bulge (− pinches)',-1,.9,.01,0], ['bulgeR','Bulge radius',.1,1.5,.005,.7],
    ['bulgeX','Bulge X',-1.5,1.5,.01,0], ['bulgeY','Bulge Y',-1,1,.01,0],
    ['orbit','Bulge orbit',0,1,.01,0], ['orbitCycles','Orbits / loop',-4,4,1,1,I],
    ['pulse','Bulge pulse',0,1,.01,0], ['pulseCycles','Pulses / loop',1,8,1,1,I],
    ['shade','Sphere shading',0,1,.01,.3], ['tint','Colour shift in the bulge',0,1,.01,0],
    ['angle','Angle',-3.14,3.14,.01,0], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['colours','Colours',2,4,1,2,I],
    ['colourMode','Colour: palette · black & white · palette on black · palette on background',0,3,1,1,I],
    ['colSpan','Colour span (palette)',0,2,.01,.6], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{amp:'Shape', waveK:'Shape', ampGrow:'Shape', ringShape:'Shape', widthWave:'Shape', dotSize:'Shape', dotSwing:'Shape', radial:'Shape',
    waveCycles:'Animation', scroll:'Animation', bulge:'Shape', bulgeR:'Shape', bulgeX:'Layout', bulgeY:'Layout', orbit:'Animation', orbitCycles:'Animation',
    pulse:'Animation', pulseCycles:'Animation', shade:'Colour & shading', tint:'Colour & shading', angle:'Layout', colours:'Colour & shading', colourMode:'Colour & shading'},
  glsl: `
// Op-art: Bridget Riley and Victor Vasarely style optical patterns that seem to vibrate and bulge.
// Warped stripes (a sine-modulated band field), a checkerboard, concentric squares / diamonds /
// circles whose band widths swing as a wave runs through them, or a field of dots whose size
// follows a wave; any of them seen through a bulge (or pinch) lens, Vasarely's checker sphere.
// Moiré-safe: every pattern is a set of bands of a field f, and each band is box-filtered exactly
// over the pixel's footprint in f (the pixel width, taken once, times |∇f| and the lens's stretch),
// so bands finer than a pixel settle to their average colour instead of aliasing.
// Seamless: the warp runs whole cycles, bands scroll whole colour periods, the lens orbits and
// pulses whole cycles and the pattern turns whole turns per loop.
float opI(float x, float k, float n){            // ∫ of "band k is on" (bands of width 1, period n) from 0 to x
  float c = floor(x/n);
  return c + clamp(x - c*n - k, 0., 1.);
}
float opBand(float x, float w, float k, float n){ // share of [x − w/2, x + w/2] in band k: an exact box filter
  return (opI(x + w*.5, k, n) - opI(x - w*.5, k, n))/w;
}
vec3 opCol(float k, float n, float off, vec3 bg){
  float cm = floor(u_colourMode + .5);
  if(cm > .5 && cm < 1.5) return mix(vec3(.02), vec3(.96), k/max(n - 1., 1.));
  if(cm > 1.5){
    if(k < .5) return cm > 2.5 ? bg : vec3(.015);
    return pal(off + (k - 1.)/max(n - 1., 1.)*u_colSpan);
  }
  return pal(off + k/n*u_colSpan);
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.85 + 1e-6;      // once, outside every branch
  float md = floor(u_mode + .5), n = floor(u_colours + .5), N = u_freq*.5;
  float ph = T*floor(u_waveCycles + .5), K = u_waveK*PI, sc = uPhase*floor(u_scroll + .5);
  float off0 = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 bg = background(gl_FragCoord.xy/uRes);
  // the lens, in screen space: q = c + (p − c)·g(r), g = 1 − b(1 − s²)² (smooth at the rim)
  vec2 bc = vec2(u_bulgeX, u_bulgeY) + u_orbit*vec2(cos(T*floor(u_orbitCycles + .5)), sin(T*floor(u_orbitCycles + .5)));
  float b = u_bulge*(1. - u_pulse*(.5 - .5*cos(T*floor(u_pulseCycles + .5))));
  vec2 dv = p - bc, q = p;
  float s = length(dv)/u_bulgeR, J = 1., e = 0.;
  if(s < 1.){
    e = 1. - s*s;
    float g = 1. - b*e*e, gr = g + 4.*b*s*s*e;  // the stretch across and along the radius
    q = bc + dv*g;
    J = max(g, gr);
  }
  q = rot(u_angle + T*floor(u_spin + .5))*q;
  float off = off0 + u_tint*e*e;
  float w0 = px*J;                               // one pixel, in pattern units
  vec3 col = vec3(0.);
  if(md < .5){                                   // warped stripes
    float A = u_amp*(1. + u_ampGrow*q.y), sn = sin(K*q.y + ph);
    float f = q.x*N + A*sn - sc*n;
    vec2 gf = vec2(N, u_amp*u_ampGrow*sn + A*K*cos(K*q.y + ph));
    float w = max(w0*length(gf), 1e-4);
    for(int i = 0; i < 4; i++){ float k = float(i); if(k >= n) break; col += opBand(f, w, k, n)*opCol(k, n, off, bg); }
  } else if(md < 1.5){                           // checker: colour (i + j) mod n
    vec2 u = q*N + u_amp*vec2(sin(K*q.y + ph), sin(K*q.x + ph)) - vec2(sc*n, 0.);
    float wu = max(w0*length(vec2(N, u_amp*K*cos(K*q.y + ph))), 1e-4), wv = max(w0*length(vec2(u_amp*K*cos(K*q.x + ph), N)), 1e-4);
    float cu[4], cv[4];
    for(int i = 0; i < 4; i++){ float k = float(i); cu[i] = k < n ? opBand(u.x, wu, k, n) : 0.; cv[i] = k < n ? opBand(u.y, wv, k, n) : 0.; }
    for(int i = 0; i < 4; i++) for(int j = 0; j < 4; j++){
      float a = float(i), c = float(j);
      if(a >= n || c >= n) continue;
      col += cu[i]*cv[j]*opCol(mod(a + c, n), n, off, bg);
    }
  } else if(md < 2.5){                           // concentric rings, widths swinging as a wave runs out
    float rs = floor(u_ringShape + .5);
    float d = rs < .5 ? max(abs(q.x), abs(q.y)) : rs < 1.5 ? (abs(q.x) + abs(q.y))*.7071068 : length(q);   // |∇d| = 1 for all three
    float a = u_widthWave, kk = max(K, 1e-3);
    float f = N*d + a*N*(sin(kk*d - ph) + sin(ph))/kk - sc*n;   // f′ = N(1 + a·cos) > 0, so the bands never fold
    float w = max(w0*N*(1. + a*cos(kk*d - ph)), 1e-4);
    for(int i = 0; i < 4; i++){ float k = float(i); if(k >= n) break; col += opBand(f, w, k, n)*opCol(k, n, off, bg); }
  } else {                                       // dot field: dot size follows a wave across the grid
    float sh = sc*max(n - 1., 1.);
    vec2 u = q*N + vec2(u_amp*sin(K*q.y + ph), 0.) - vec2(sh, 0.), ci = floor(u);
    float w = max(w0*length(vec2(N, u_amp*K*cos(K*q.y + ph))), 1e-4), cov = 0., kd = 1., r0 = 0.;
    for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec2 c = ci + vec2(float(x), float(y)), cc = (c + .5 + vec2(sh, 0.))/N;   // the dot's place in the frame
      float r = max(u_dotSize + u_dotSwing*sin(K*mix(cc.x, length(cc), u_radial) - ph), 0.);
      if(x == 0 && y == 0) r0 = r;
      float cv = clamp(.5 - (length(u - c - .5) - r)/w, 0., 1.);
      if(cv > cov){ cov = cv; kd = n > 2.5 ? 1. + mod(c.x + c.y, n - 1.) : 1.; }
    }
    cov = mix(cov, min(PI*r0*r0, 1.), smoothstep(.35, 1., w));   // finer than a pixel: the dots' average cover
    col = mix(opCol(0., n, off, bg), opCol(kd, n, off, bg), cov);
  }
  if(s < 1.){                                    // sphere shading inside the lens, fading out at its rim
    vec3 nn = normalize(vec3(dv/u_bulgeR*sign(b), sqrt(e) + 1e-3));
    float lit = .55 + .6*dot(nn, normalize(vec3(-.5, .6, .8)));
    col *= mix(1., lit, u_shade*smoothstep(0., .3, e)*min(abs(b)*2., 1.));
  }
  return col;
}`
},
gyroid: {
  name:'Gyroid cathedral', kind:'2d', group:'forms', bg:true,
  params:[
    ['shapeA','Surface A: gyroid · Schwarz P · diamond',0,2,1,0,I], ['shapeB','Surface B: gyroid · Schwarz P · diamond',0,2,1,1,I],
    ['morph','Morph A → B',0,1,.005,0], ['morphCycles','Morph cycles / loop (0 = hold)',0,8,1,0,I],
    ['walls','Walls: thin sheet · solid labyrinth',0,1,1,0,I],
    ['thick','Wall thickness (sheet) / level (solid)',-.8,.45,.005,.07],
    ['cell','Lattice cell (world units)',.5,6,.01,2],
    ['speed','Cells flown / loop',0,12,1,1,I], ['sway','Path sway (cells)',0,.3,.002,.02], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['roll','Roll turns / loop',-4,4,1,0,I], ['lens','Lens (focal length)',.5,3,.01,.9],
    ['tunnel','Tunnel carved round the path',0,1.5,.005,0],
    ['steps','March steps',30,200,1,110,I], ['stepF','Step size (lower = safer)',.3,1,.01,.75], ['far','View distance',2,40,.1,14],
    ['shading','Shading: palette · iridescent',0,1,1,0,I],
    ['colSpan','Colour span (palette)',0,2,.01,.6], ['depthCol','Colour shift with depth',0,.5,.002,.04], ['film','Iridescent film (palette turns at the edges)',.1,4,.01,1.3],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['sun','Sunlight',0,2,.01,1.1], ['sunAz','Sun direction',-3.14,3.14,.01,.7], ['sunEl','Sun height',.1,1.5,.01,1],
    ['shadow','Sun shadows',0,1,.01,.8], ['lamp','Lamp at the camera',0,1,.01,.45],
    ['spec','Highlight',0,2,.01,.5], ['rim','Rim light',0,2,.01,.35], ['ao','Occlusion (from the step count)',0,1.5,.01,.6],
    ['seams','Glowing seams',0,3,.01,.7], ['seamW','Seam width',.002,.1,.001,.012], ['seamFreq','Seam density',1,4,1,2,I],
    ['seamPos','Seam colour (palette pos)',0,1,.005,.5], ['seamPulse','Seam pulse',0,1,.01,.5], ['pulseCycles','Pulses / loop',0,8,1,2,I],
    ['shafts','Light shafts',0,3,.01,1], ['shaftPos','Shaft colour (palette pos)',0,1,.005,.2],
    ['fog','Fog',0,1,.005,.12],
  ],
  groups:{shapeB:'Shape', morph:'Shape', walls:'Shape', thick:'Shape', cell:'Layout', lens:'Layout', tunnel:'Layout', steps:'Layout', stepF:'Layout', far:'Layout',
    shading:'Colour & shading', film:'Colour & shading', sun:'Colour & shading', sunAz:'Colour & shading', sunEl:'Colour & shading', lamp:'Colour & shading',
    seams:'Glow & effects', seamW:'Glow & effects', seamFreq:'Glow & effects', seamPulse:'Glow & effects', pulseCycles:'Glow & effects',
    shafts:'Glow & effects', shaftPos:'Glow & effects', fog:'Colour & shading'},
  glsl: `
// Gyroid cathedral: flying through a triply periodic minimal surface (gyroid, Schwarz P or diamond),
// endless curved caverns like a cathedral's vaults. Each surface is a level set f = 0 of a periodic
// field; a thin sheet |f| < thickness (two interleaved labyrinths) or a solid f < level is raymarched
// with distance f / |∇f| (analytic gradients). Each surface is placed so a straight channel runs along
// the flight axis, so the camera flies clear. Palette or iridescent shading by normal and depth, the
// two sides of a sheet in different colours, sunlight with soft shadows, glowing seams along a
// lattice of curves on the walls, and volumetric light shafts where the sun gets through.
// Seamless: the lattice repeats every cell, and the camera flies a whole number of cells per loop;
// sway, roll, the morph between surfaces and the seam pulses all run whole cycles.
float gyA, gyB, gyM, gyD;
vec2 gyPath(float z){                           // the flight path's sideways offset, periodic in the loop
  float a = TAU*z/gyD*floor(u_swayCycles + .5);
  return u_sway*u_cell*vec2(sin(a), .6*sin(2.*a + 1.3));
}
vec4 gySh(float k, vec3 u){                     // (f, ∇f) of one surface, in lattice units (period 2π)
  if(k < .5){                                   // gyroid, shifted so the line (π/2, 0, z) — where f = 1 — runs down the axis
    vec3 q = u + vec3(PI*.5, 0., 0.), s = sin(q), c = cos(q);
    return vec4(s.x*c.y + s.y*c.z + s.z*c.x, c.x*c.y - s.z*s.x, c.y*c.z - s.x*s.y, c.z*c.x - s.y*s.z);
  }
  if(k < 1.5){                                  // Schwarz P: f = (2 + cos z)/2 ≥ 1/2 down the axis
    vec3 s = sin(u), c = cos(u);
    return vec4(c.x + c.y + c.z, -s)*.5;
  }
  // diamond: its straight channels run along <110>, so turn one onto the axis (× √2 keeps period 2π)
  vec3 q = vec3(u.x + u.z, u.z - u.x, 1.4142136*u.y + PI*.5), s = sin(q), c = cos(q);
  float f = s.x*s.y*s.z + s.x*c.y*c.z + c.x*s.y*c.z + c.x*c.y*s.z;
  vec3 g = vec3(c.x*s.y*s.z + c.x*c.y*c.z - s.x*s.y*c.z - s.x*c.y*s.z,
                s.x*c.y*s.z - s.x*s.y*c.z + c.x*c.y*c.z - c.x*s.y*s.z,
                s.x*s.y*c.z - s.x*c.y*s.z - c.x*s.y*s.z + c.x*c.y*c.z);
  return vec4(f, g.x - g.y, 1.4142136*g.z, g.x + g.y);
}
vec2 gyMap(vec3 w){                             // (distance, field value: its sign tells the sheet's sides apart)
  vec3 u = w*TAU/u_cell;
  vec4 F = gyM > .999 ? gySh(gyB, u) : gySh(gyA, u);
  if(gyM > .001 && gyM <= .999) F = mix(F, gySh(gyB, u), gyM);
  float gl = max(length(F.yzw), .35);
  float d = (u_walls < .5 ? abs(F.x) - max(u_thick, .01) : F.x - u_thick)/gl*u_cell/TAU;
  if(u_tunnel > 0.) d = max(d, u_tunnel - length(w.xy - gyPath(w.z)));
  return vec2(d, F.x);
}
float gySoft(vec3 p, vec3 L, float ns){         // soft shadow toward the sun
  float res = 1., t = .02*u_cell;
  for(int i = 0; i < 16; i++){
    if(float(i) >= ns) break;
    float h = gyMap(p + L*t).x;
    res = min(res, 6.*h/t);
    t += clamp(h, .03*u_cell, .35*u_cell);
    if(res < .02) break;
  }
  return clamp(res, 0., 1.);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  gyA = floor(u_shapeA + .5); gyB = floor(u_shapeB + .5);
  float mc = floor(u_morphCycles + .5), sp = floor(u_speed + .5);
  gyM = mc > .5 ? u_morph*(.5 - .5*cos(T*mc)) : u_morph;
  gyD = max(sp, 1.)*u_cell;
  // camera: sp cells per loop down the channel, looking ahead along the swaying path
  float zc = uPhase*sp*u_cell, la = .4*u_cell;
  vec3 ro = vec3(gyPath(zc), zc), ww = normalize(vec3(gyPath(zc + la), zc + la) - ro);
  float rl = T*floor(u_roll + .5);
  vec3 uu = normalize(cross(ww, vec3(sin(rl), cos(rl), 0.))), vv = cross(uu, ww);
  vec3 rd = normalize(p.x*uu + p.y*vv + u_lens*ww);
  float N = floor(u_steps + .5), off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles), pa = px/u_lens;
  float t = 0., hit = -1., i = 0.;
  for(int k = 0; k < 200; k++){
    if(float(k) >= N) break;
    float d = gyMap(ro + rd*t).x;
    if(d < max(.0005, t*pa*.5)){ hit = t; break; }
    t += min(d*u_stepF, .25*u_cell); i += 1.;
    if(t > u_far) break;
  }
  if(hit < 0. && t <= u_far) hit = t;           // out of steps in a crevice: shade it (occlusion darkens it)
  vec3 L = normalize(vec3(cos(u_sunEl)*cos(u_sunAz), sin(u_sunEl), cos(u_sunEl)*sin(u_sunAz)));
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg;
  if(hit > 0.){
    vec3 pos = ro + rd*hit;
    vec2 h = vec2(1., -1.)*max(.0005, hit*pa)*.5;
    vec3 n = normalize(h.xyy*gyMap(pos + h.xyy).x + h.yyx*gyMap(pos + h.yyx).x + h.yxy*gyMap(pos + h.yxy).x + h.xxx*gyMap(pos + h.xxx).x);
    float side = gyMap(pos).y, ndv = clamp(dot(n, -rd), 0., 1.), fr = pow(1. - ndv, 3.);
    float so = (u_walls < .5 && side < 0.) ? .5*u_colSpan : 0.;   // the sheet's two faces, two colours
    vec3 base = u_shading < .5 ? pal(off + so + (dot(n, vec3(.42, .74, .52))*.5 + .5)*.5*u_colSpan + hit*u_depthCol)
                               : pal(off + so + u_film*(1. - ndv) + hit*u_depthCol)*(.75 + .25*fr) + .2*fr;
    float sh = u_shadow > 0. ? mix(1., gySoft(pos + n*.003*u_cell, L, 14.), u_shadow) : 1.;
    float ao = 1./(1. + u_ao*i*.04), dif = clamp(dot(n, L), 0., 1.);
    float spc = pow(clamp(dot(reflect(rd, n), L), 0., 1.), 40.)*sh;
    col = vec4(base*((.16 + .1*n.y)*ao + u_sun*dif*sh + u_lamp*ndv*ao) + u_spec*u_sun*spc + u_rim*fr*pal(off + u_seamPos)*ao, 0.);
    // seams: curves where a finer P-lattice field crosses zero on the walls (|g|/|∇g| ≈ distance to them)
    vec3 u = pos*TAU/u_cell;
    float k = floor(u_seamFreq + .5), gS = cos(k*u.x) + cos(k*u.y) + cos(k*u.z);
    float gd = abs(gS)/max(k*length(sin(k*u)), .3)*u_cell/TAU, aa = max(hit*pa/max(ndv, .1), 1e-4);   // the pixel on the wall, longer at grazing angles
    float pulse = max(1. + u_seamPulse*sin(u.z - T*floor(u_pulseCycles + .5)), 0.);
    float sl = (1. - smoothstep(u_seamW*.5 - aa, u_seamW*.5 + aa, gd))*min(1., u_seamW/(2.*aa));   // thinner than a pixel: fade to its share
    col.rgb += pal(off + u_seamPos)*u_seams*pulse*(sl + .4*exp(-gd/(u_seamW*2.)))*ao;
    // far away the walls get thinner than a pixel and the lattice aliases: fade to the walls' average look
    float feat = u_walls < .5 ? max(u_thick, .01)*u_cell/PI : u_cell*.1;
    vec3 lodC = pal(off + .25*u_colSpan + hit*u_depthCol)*(.2 + .35*u_sun + .25*u_lamp);
    col = bgOver(col, lodC, smoothstep(.6, 2.5, hit*pa/feat)*.85);
    col = bgOver(col, bg, max(1. - exp(-hit*u_fog), smoothstep(u_far*.6, u_far, hit)));
  }
  if(u_shafts > 0.){                            // light shafts: sunlight scattered where the sun reaches the air
    float tE = hit > 0. ? hit : u_far, jit = hash12(gl_FragCoord.xy), acc = 0.;
    for(int j = 0; j < 12; j++){
      float tj = tE*(float(j) + jit)/12.;
      vec3 q = ro + rd*tj;
      float v = gyMap(q).x > 0. ? gySoft(q, L, 6.) : 0.;
      acc += v*exp(-tj*u_fog*1.5);
    }
    acc *= tE/12./u_cell;
    float phs = .35 + .65*pow(max(dot(rd, L), 0.), 4.);
    col.rgb += pal(off + u_shaftPos)*u_shafts*acc*phs*.25;
  }
  return bgDone(col);
}`
},
jellyfish: {
  name:'Bioluminescent jellyfish', kind:'2d', group:'forms', bg:true,
  params:[
    ['count','Jellyfish',1,7,1,3,I], ['spread','Spread',0,3,.01,1.3], ['depthSpread','Depth spread',0,4,.01,1.6], ['layout','Arrangement',0,20,1,0,I],
    ['size','Bell size',.15,1,.005,.42], ['sizeVar','Size variation',0,1,.01,.45], ['bellH','Bell height (share of the radius)',.3,1.4,.01,.7],
    ['thick','Bell thickness',.005,.08,.001,.018], ['scallop','Rim scallops',0,.15,.002,.04],
    ['pulse','Pulse',0,1,.01,.6], ['pulseCycles','Pulses / loop',1,16,1,4,I],
    ['tentacles','Tentacles',0,32,1,16,I], ['tentLen','Tentacle length (bell radii)',0,8,.01,3.5], ['tentW','Tentacle width (bell radii)',.005,.08,.001,.018],
    ['sway','Tentacle sway',0,1,.01,.35], ['swayK','Sway waves along a tentacle',0,4,.05,1.5], ['swayCycles','Sway cycles / loop',0,8,1,2,I],
    ['arms','Oral arms',0,8,1,4,I], ['armLen','Oral arm length (bell radii)',0,4,.01,1.6], ['armW','Oral arm width (bell radii)',.02,.3,.002,.09], ['frill','Oral arm frill',0,1,.01,.5],
    ['drift','Drift',0,1,.01,.3], ['driftCycles','Drift cycles / loop',1,4,1,1,I], ['trail','Tentacles trail the drift',0,2,.01,.7], ['tilt','Tilt with the drift',0,1,.01,.35],
    ['orbit','Camera orbit turns / loop',-2,2,1,0,I], ['camDist','Camera distance',1.5,9,.01,3.5], ['camY','Camera height',-2,2,.01,-.3], ['lens','Lens (focal length)',.6,3,.01,1.4],
    ['glow','Glow',0,4,.01,1], ['edge','Edge tightness',4,160,.5,56], ['body','Body fill',0,1,.01,.25],
    ['canals','Radial canals',0,32,1,8,I], ['canalGlow','Canal glow',0,3,.01,1], ['gonads','Inner clover (gonads)',0,2,.01,.7],
    ['shimmer','Shimmer (light running down the bell)',0,1,.01,.4], ['shimmerCycles','Shimmer cycles / loop',0,16,1,4,I],
    ['colSpan','Colour step per jelly (palette)',0,1,.005,.15], ['tentPos','Tentacle colour (palette pos)',0,1,.005,.3], ['canalPos','Canal colour (palette pos)',0,1,.005,.55],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['fog','Depth fog',0,1,.005,.15],
    ['snow','Marine snow',0,2,.01,.6], ['snowFall','Snow fall (cells / loop)',0,8,1,1,I], ['snowSize','Snow size',.2,3,.01,1],
    ['steps','March steps',40,200,1,140,I],
  ],
  groups:{spread:'Layout', depthSpread:'Layout', layout:'Layout', sizeVar:'Shape', bellH:'Shape', thick:'Shape', scallop:'Shape', pulse:'Animation',
    tentW:'Shape', sway:'Animation', swayK:'Animation', armW:'Shape', frill:'Shape', drift:'Animation', trail:'Animation', tilt:'Animation',
    camDist:'Layout', camY:'Layout', lens:'Layout', edge:'Glow & effects', body:'Glow & effects', canals:'Glow & effects', canalGlow:'Glow & effects',
    gonads:'Glow & effects', shimmer:'Glow & effects', snow:'Glow & effects', snowFall:'Animation', snowSize:'Glow & effects', steps:'Layout', fog:'Colour & shading'},
  glsl: `
// Bioluminescent jellyfish: translucent jellies drifting in the dark. Each is a pulsing bell (a thin
// shell of a squashed sphere, scalloped at the rim), tentacles hanging from the rim as swaying tapered
// curves that trail the jelly's drift, and frilled oral arms. Rendered as light, not surfaces: the ray
// gathers glow wherever it passes close to (or through) the tissue, so edges seen at grazing angles
// shine brightest (a fresnel look for free) and jellies behind show through. Radial canals, a ring
// canal, the four-leaf gonads and shimmer waves glow in palette colours; marine snow drifts past.
// Seamless: bells pulse, tentacles sway, jellies drift on Lissajous paths, the shimmer runs and the
// camera orbits in whole cycles; snow falls a whole number of cells per loop.
vec3 jfC, jfV;                                   // the current jelly's centre and drift velocity
float jfR, jfH, jfPh;
vec4 jfA[7], jfB[7];                            // per jelly, worked out once per pixel: (centre, radius), (velocity, pulse phase)
vec2 jfI[7];                                    // where this pixel's ray enters and leaves each jelly's bounding sphere
void jfSet(float j){                            // jelly j: place, size, drift, pulse phase
  float s = j*7.31 + floor(u_layout + .5)*13.7;
  vec3 h = vec3(hash11(s + .1), hash11(s + 2.3), hash11(s + 4.7));
  float sp = j < .5 ? .15 : 1.;
  vec3 c = vec3((h.x - .5)*2.*u_spread, (h.y - .5)*1.2*u_spread, (h.z - .5)*2.*u_depthSpread)*sp;
  float dc = floor(u_driftCycles + .5), fa = 1. + floor(hash11(s + 6.1)*dc), fb = 1. + floor(hash11(s + 8.9)*dc)*(h.x < .5 ? -1. : 1.);
  float p1 = hash11(s + 3.3)*TAU, p2 = hash11(s + 5.5)*TAU;
  jfC = c + u_drift*vec3(.6*sin(T*fa + p1), .4*sin(T*fb + p2), .3*sin(T*fa + p2));
  jfV = u_drift*vec3(.6*fa*cos(T*fa + p1), .4*fb*cos(T*fb + p2), .3*fa*cos(T*fa + p2));
  jfR = u_size*(1. - u_sizeVar*.6*hash11(s + 9.7));
  jfH = jfR*u_bellH;
  jfPh = hash11(s + 1.9)*TAU;
}
float jfHang(vec3 q, float n, float r0, float L, float w, float swA, float fr, float ph0){
  // n hanging strands from a ring of radius r0, length L, width w (tapering), swaying; this sector and its neighbour
  float a = atan(q.z, q.x), sec = TAU/n, s0 = floor(a/sec + .5), r = length(q.xz), d = 1e9;
  float t = -q.y, u = clamp(t, 0., L), k = u_swayK*TAU/max(L, 1e-3), wc = T*floor(u_swayCycles + .5);
  float reach = (swA + w*1.6)/max(r, 1e-3);      // a strand reaches this far (in angle) from its sector's middle
  for(int i = 0; i < 2; i++){
    if(i == 1 && abs(a - s0*sec) < sec*.5 - reach) break;   // well inside the sector: the neighbour can't be nearer
    float s = s0 + (i == 0 ? 0. : (a - s0*sec > 0. ? 1. : -1.)), la = a - s*sec;
    float ph = ph0 + hash11(s*1.37 + ph0)*TAU, am = swA*u/L;
    vec2 o = am*vec2(sin(k*u - wc + ph), .7*cos(k*1.3*u - wc + ph*1.7));
    vec2 e = vec2(r*cos(la) - r0, r*sin(la)) - o;
    float rad = w*(1. - .7*u/L)*(1. + fr*.6*sin(u*40./max(L, 1e-3) + ph));
    d = min(d, (length(vec3(e.x, t - u, e.y)) - rad)*.6);
  }
  return d;
}
vec4 jfPattern(vec4 res, vec3 q, float r, float a, float He, float Re){   // the bell's glowing pattern, only when the bell is nearest
  if(res.y > 1.5) return res;
  // radial canals, the ring canal at the rim, the four-leaf gonads, shimmer running down the bell
  float nc = floor(u_canals + .5), up = clamp(q.y/He, 0., 1.);
  float can = nc > .5 ? pow(abs(cos(a*nc*.5)), 30.)*(1. - up*.6) : 0.;
  float ring = exp(-q.y/(.08*He));
  float rr = r/Re, gon = exp(-abs(rr - (.32 + .1*cos(4.*a)))*18.)*smoothstep(.15, .5, up);
  float shm = .5 + .5*sin(TAU*(3.*(1. - up)) + T*floor(u_shimmerCycles + .5) + jfPh);
  res.z = u_canalGlow*(can + ring) + u_gonads*gon + u_shimmer*shm;
  return res;
}
vec4 jfOne(vec3 q, float j){                    // (distance, material 1 bell · 2 tentacle · 3 arm, bell pattern, 0) in jelly space
  float c = pow(.5 + .5*cos(T*floor(u_pulseCycles + .5) + jfPh), 3.)*u_pulse;   // contraction, sharp then slow release
  float nT = floor(u_tentacles + .5), na = floor(u_arms + .5);
  q.xy = rot(-u_tilt*jfV.x*.5)*q.xy; q.zy = rot(-u_tilt*jfV.z*.5)*q.zy;
  float r = length(q.xz), a = atan(q.z, q.x);
  float Re = jfR*(1. - .2*c)*(1. + u_scallop*cos(a*max(nT, 8.))), He = jfH*(1. + .12*c);
  vec2 e2 = vec2(r/Re, q.y/He);
  float k0 = length(e2), k1 = length(e2/vec2(Re, He)), de = k0*(k0 - 1.)/max(k1, 1e-5);
  float bell = max(abs(de) - u_thick, -q.y);
  vec4 res = vec4(bell, 1., 0., 0.);
  // tentacles and oral arms trail the drift: bend the hanging space back along the velocity
  float t = max(-q.y, 0.), Lt = u_tentLen*jfR, La = u_armLen*jfR;
  vec3 qt = q; qt.xz += jfV.xz*u_trail*.25*t*t/max(jfR, .05);
  float hb = max(length(qt.xz) - Re*1.05 - u_sway*jfR*1.5 - u_tentW*jfR, max(q.y - .05*He, -q.y - max(Lt, La + .25*He)));   // a cylinder round all the strands
  if(hb > res.x) return jfPattern(res, q, r, a, He, Re);
  if(nT > .5 && Lt > 0.){ float d = jfHang(qt + vec3(0., .02*jfR, 0.), nT, Re*.93, Lt, u_tentW*jfR, u_sway*jfR*1.5, 0., jfPh); if(d < res.x) res = vec4(d, 2., 0., 0.); }
  if(na > .5 && La > 0.){ float d = jfHang(qt - vec3(0., .25*He, 0.), na, Re*.12, La, u_armW*jfR, u_sway*jfR*.5, u_frill, jfPh + 2.); if(d < res.x) res = vec4(d, 3., 0., 0.); }
  return jfPattern(res, q, r, a, He, Re);
}
float jfReach(){                                // how far below the rim the strands hang, and how far out they can swing
  return max(u_tentLen, u_armLen + .25*u_bellH)*jfR;
}
float jfSpan(float L){
  return jfR*1.35 + u_sway*jfR*1.5 + u_trail*.25*L*L/max(jfR, .05)*length(jfV.xz);
}
vec4 jfMap(vec3 p, float t, out float jo){      // nearest jelly; only those whose bounding sphere the ray is inside
  vec4 best = vec4(1e9, 0., 0., 0.); jo = 0.;
  float N = floor(u_count + .5);
  for(int i = 0; i < 7; i++){
    float j = float(i);
    if(j >= N) break;
    if(t < jfI[i].x){ best.x = min(best.x, jfI[i].x - t + 1e-3); continue; }   // not there yet: step to its sphere
    if(t > jfI[i].y) continue;                                               // passed it
    jfC = jfA[i].xyz; jfR = jfA[i].w; jfV = jfB[i].xyz; jfPh = jfB[i].w; jfH = jfR*u_bellH;
    vec3 q = p - jfC;
    float L = jfReach(), br = jfSpan(L);
    float db = length(vec3(q.x, q.y - clamp(q.y, -L, jfH), q.z)) - br;   // capsule round the whole jelly
    if(db > .15){ if(db < best.x){ best = vec4(db, 0., 0., 0.); jo = j; } continue; }
    vec4 m = jfOne(q, j);
    if(m.x < best.x){ best = m; jo = j; }
  }
  return best;
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float oa = T*floor(u_orbit + .5);
  vec3 ro = vec3(sin(oa)*u_camDist, u_camY, -cos(oa)*u_camDist), ta = vec3(0., -.3*u_size*u_tentLen*.3, 0.);
  vec3 ww = normalize(ta - ro), uu = normalize(cross(vec3(0., 1., 0.), ww)), vv = cross(ww, uu);
  vec3 rd = normalize(p.x*uu + p.y*vv + u_lens*ww);
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 em = vec3(0.);
  float N = floor(u_steps + .5), jo, t = 1e9, far = 0.;
  for(int i = 0; i < 7; i++){                    // each jelly once: its data, and the ray's span through its bounding sphere
    if(float(i) >= floor(u_count + .5)) break;
    jfSet(float(i)); jfA[i] = vec4(jfC, jfR); jfB[i] = vec4(jfV, jfPh);
    float L = jfReach(), rb = (jfR*u_bellH + L)*.5 + jfSpan(L) + 9./u_edge;
    vec3 oc = ro - (jfC + vec3(0., (jfR*u_bellH - L)*.5, 0.));
    float b = dot(oc, rd), h = b*b - dot(oc, oc) + rb*rb;
    jfI[i] = h > 0. ? vec2(max(-b - sqrt(h), 0.), -b + sqrt(h)) : vec2(1e9, -1e9);
    if(h > 0.){ t = min(t, jfI[i].x); far = max(far, jfI[i].y); }
  }
  t += hash12(gl_FragCoord.xy)*.8/u_edge;         // jittered start: coarse glow steps read as fine grain, not bands
  for(int k = 0; k < 200; k++){
    if(float(k) >= N || t > far) break;
    vec3 pos = ro + rd*t;
    vec4 m = jfMap(pos, t, jo);
    float dt = max(abs(m.x)*.75, .8/u_edge + t*px*.5);   // about one step per glow falloff length
    if(m.y > .5 && m.x*u_edge < 9.){            // near or inside tissue: gather its glow
      float g = m.x < 0. ? 1. + u_body*3. : exp(-m.x*u_edge);
      float jc = off + jo*u_colSpan;
      vec3 c = m.y < 1.5 ? pal(jc)*(.35 + .65*u_body) + pal(jc + u_canalPos)*m.z
             : m.y < 2.5 ? pal(jc + u_tentPos) : pal(jc + u_tentPos*.5)*1.2;
      em += c*g*min(dt, .05)*exp(-max(t - u_camDist + u_depthSpread, 0.)*u_fog*2.);
    }
    t += dt;
  }
  vec4 col = bg + vec4(em*u_glow*5., 0.);
  // marine snow: three layers of drifting specks, falling whole cells per loop
  if(u_snow > 0.){
    for(int l = 0; l < 3; l++){
      // over the loop each speck turns into the one whose place it takes at the end, so the snow can stay random
      float L = float(l), cs = .1 + .09*L, fall = floor(u_snowFall + .5)*(L + 1.), s1 = smoothstep(0., 1., uPhase);
      vec2 g = p/cs + vec2(0., uPhase*fall), ci = floor(g), f = g - ci, cj = ci - vec2(0., fall);
      float h = hash12(ci + L*17.3), k = hash12(cj + L*17.3), lit = mix(float(h <= .45), float(k <= .45), s1);
      if(lit <= 0.) continue;
      vec2 sa = .15 + .7*vec2(hash12(ci + L*17.3 + 1.7), hash12(ci + L*17.3 + 4.1)) + vec2(.1*sin(T + h*TAU*7.), 0.);
      vec2 sb = .15 + .7*vec2(hash12(cj + L*17.3 + 1.7), hash12(cj + L*17.3 + 4.1)) + vec2(.1*sin(T + k*TAU*7.), 0.);
      float r = .0025*u_snowSize*(1. + L)*(.5 + mix(hash12(ci + 9.9), hash12(cj + 9.9), s1)), d = length(f - mix(sa, sb, s1))*cs;
      col.rgb += mix(vec3(.75, .85, 1.), pal(off + .5), .35)*u_snow*lit*(.25 + .3*L)*(1. - smoothstep(0., r + px, d));
    }
  }
  return bgDone(col);
}`
},
marbling: {
  name:'Liquid marbling', kind:'2d', bg:true,
  params:[
    ['base','Base: stone drops · ring drops · ink stripes',0,2,1,0,I],
    ['drops','Stone drops',2,48,1,30,I],
    ['dropSize','Drop size',.05,1,.005,.3], ['dropVar','Drop size variety',0,.9,.01,.55], ['spread','Drop spread',.3,2.5,.01,1.1],
    ['band','Ring / stripe width',.02,.8,.005,.12], ['drip','Rings / stripes dropped per loop (× colours)',-6,6,1,1,I],
    ['ringX','Ring centre X',-1.5,1.5,.01,0], ['ringY','Ring centre Y',-1,1,.01,0],
    ['lateDrops','Ringed drops on top',0,4,1,0,I], ['lateR','Ringed drop size',.1,1.2,.005,.45],
    ['breathe','Drop breathe',0,.5,.005,.12], ['breatheCycles','Breaths / loop',1,8,1,1,I],
    ['rake','Rake (back and forth)',0,1.5,.005,0], ['rakeSpace','Rake tine spacing',.05,1.5,.005,.35], ['rakeReach','Rake tine reach',.005,.4,.001,.06],
    ['rakeBack','Rake return pass',0,1,.01,1], ['rakeAngle','Rake angle',-3.14,3.14,.01,1.5708], ['rakeTravel','Rake slides (tines / loop)',-6,6,1,0,I],
    ['wave','Wave comb',0,1,.005,0], ['waveFreq','Waves across the frame',0,12,.05,2], ['waveShape','Wave: sine → zigzag (chevrons)',0,1,.01,0],
    ['waveAngle','Wave angle',-3.14,3.14,.01,1.5708], ['waveCycles','Wave travel cycles / loop',-6,6,1,1,I],
    ['comb','Fine comb',0,1,.005,0], ['combSpace','Comb tine spacing',.02,.6,.002,.1], ['combReach','Comb tine reach',.002,.2,.001,.02],
    ['combAngle','Comb angle',-3.14,3.14,.01,0], ['combTravel','Comb slides (tines / loop)',-6,6,1,0,I],
    ['swirl','Swirl (radians)',-8,8,.01,1.2], ['swirls','Swirls',1,4,1,2,I], ['swirlR','Swirl size',.05,1.5,.005,.6],
    ['swirlX','Swirl X',-1.5,1.5,.01,0], ['swirlY','Swirl Y',-1,1,.01,0], ['swirlSpread','Swirl spread',0,1.5,.01,.7],
    ['pump','Combing ebbs and flows',0,1,.01,1], ['pumpCycles','Ebbs / loop',1,8,1,1,I],
    ['scale','Scale',.3,3,.01,1], ['angle','Angle',-3.14,3.14,.01,0], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['colours','Colours',2,6,1,4,I], ['colSpan','Colour span',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['ground','Ground: paper → ink',0,1,.01,0], ['veins','Veins: light ← → dark',-1,1,.01,.45], ['veinW','Vein width (px)',.3,4,.05,1.2], ['paper','Paper texture',0,1,.01,.5],
  ],
  groups:{base:'Shape', drops:'Shape', dropSize:'Shape', dropVar:'Shape', spread:'Layout', band:'Shape', drip:'Animation', ringX:'Layout', ringY:'Layout',
    lateDrops:'Shape', lateR:'Shape', breathe:'Animation', breatheCycles:'Animation',
    rake:'Shape', rakeSpace:'Shape', rakeReach:'Shape', rakeBack:'Shape', rakeAngle:'Layout', rakeTravel:'Animation',
    wave:'Shape', waveFreq:'Shape', waveShape:'Shape', waveAngle:'Layout', waveCycles:'Animation',
    comb:'Shape', combSpace:'Shape', combReach:'Shape', combAngle:'Layout', combTravel:'Animation',
    swirl:'Shape', swirls:'Shape', swirlR:'Shape', swirlX:'Layout', swirlY:'Layout', swirlSpread:'Layout', pump:'Animation', pumpCycles:'Animation',
    scale:'Layout', angle:'Layout', spin:'Animation', colours:'Colour & shading', ground:'Colour & shading', veins:'Glow & effects', veinW:'Glow & effects', paper:'Glow & effects'},
  glsl: `
// Liquid marbling (Ebru / suminagashi): drops of ink spread on water, pushed into rings by later
// drops, then raked back and forth, waved into chevrons, combed into feathers and swirled.
// Every marbling move is an exact, invertible map of the water surface (Jaffer & Lu's mathematical
// marbling), so each pixel walks backwards through the moves to where its ink started:
//   a drop of radius r at c pushes every point out to c + v·sqrt(1 + r²/|v|²), so undoing it pulls
//   a point in to c + v·sqrt(1 − r²/|v|²) (inside the drop, the ink is that drop's);
//   a tine line pulled along M shifts points by a·λ/(d + λ)·M (d = distance to the tine), and a
//   wave comb by a·wave(N·p)·M — both slide along M only, so undoing them is a subtraction;
//   a swirl turns points by an angle that fades with distance, undone by turning back.
// Moiré-safe: the Jacobian of the whole walk (∂q/∂p, a 2×2 matrix) is carried exactly through every
// move, giving each ink edge and band its true width across one pixel; they are box-filtered over
// it, so ink pulled finer than a pixel settles to its average instead of shimmering.
// Seamless: rings and stripes drip whole colour periods, tines slide whole spacings, waves travel
// whole cycles, drops breathe and the combing ebbs and flows whole cycles per loop.
float mbI(float x, float k, float n){ float c = floor(x/n); return c + clamp(x - c*n - k, 0., 1.); }
float mbBand(float x, float w, float k, float n){ return (mbI(x + w*.5, k, n) - mbI(x - w*.5, k, n))/w; }
vec3 mbInk(float k, float n, float off){ return pal(off + k/n*u_colSpan); }
vec3 mbBands(float f, float w, float n, float off){                  // bands of width 1 in f, colour floor(f) mod n, box-filtered
  vec3 c = vec3(0.);
  for(int i = 0; i < 6; i++){ float k = float(i); if(k >= n) break; c += mbBand(f, w, k, n)*mbInk(k, n, off); }
  return c;
}
float mbVein(float dpx){ return 1. - smoothstep(0., u_veinW, dpx); }   // an ink edge dpx pixels away
mat2 mbCap(mat2 A){ float m = max(max(abs(A[0][0]), abs(A[0][1])), max(abs(A[1][0]), abs(A[1][1]))); return m > 1e5 ? A*(1e5/m) : A; }
mat2 mbDrop(vec2 v, float rho, float R, float r2){                     // Jacobian of undoing a drop: k·I + R²/(r2·ρ³)·v vᵀ
  return mat2(r2/rho) + outerProduct(v, v)*(R*R/(r2*rho*rho*rho));
}
vec3 image(vec2 p){
  float px = length(fwidth(p))*.85 + 1e-6;      // once, outside every branch
  float n = floor(u_colours + .5), base = floor(u_base + .5), asp = uRes.x/uRes.y;
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float drip = uPhase*floor(u_drip + .5)*n, bc = floor(u_breatheCycles + .5);
  float pump = 1. - u_pump*(.5 - .5*cos(T*floor(u_pumpCycles + .5)));
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  mat2 A = rot(u_angle + T*floor(u_spin + .5))*u_scale;   // A = ∂q/∂p, carried exactly through every move
  vec2 q = A*p;
  // ---- undo the moves, last first ----
  float sw = floor(u_swirls + .5), sa = u_swirl*pump;
  for(int i = 0; i < 4; i++){                     // swirls: Gaussian vortices, alternate ones turning the other way
    float k = float(3 - i); if(k >= sw || abs(sa) < 1e-4) continue;
    float a = TAU*k/sw + .6;
    vec2 c = vec2(u_swirlX, u_swirlY) + (sw > 1.5 ? u_swirlSpread*vec2(cos(a), sin(a)) : vec2(0.));
    vec2 v = q - c; float rho = length(v), r = rho/u_swirlR, g = exp(-r*r), s = mod(k, 2.) < .5 ? sa : -sa, th = s*g;
    float cs = cos(th), sn = sin(th);
    vec2 dv = mat2(-sn, -cs, cs, -sn)*v;          // ∂(rot(θ)v)/∂θ
    vec2 gth = v*(-2.*s*g/(u_swirlR*u_swirlR));   // ∇θ
    q = c + rot(th)*v;
    A = mbCap((rot(th) + outerProduct(dv, gth))*A);
  }
  { // fine comb: one pass of close tines
    vec2 M = vec2(cos(u_combAngle), sin(u_combAngle)), N = vec2(-M.y, M.x);
    float h = u_combSpace, l = u_combReach, a = u_comb*pump;
    float t = mod(dot(q, N) - uPhase*floor(u_combTravel + .5)*h + .5*h, h) - .5*h, d = abs(t);
    q -= M*a*l/(d + l);
    A = mbCap((mat2(1.) + outerProduct(M, N)*(a*l*sign(t)/((d + l)*(d + l))))*A);
  }
  { // wave comb: sine, or zigzag for chevrons
    vec2 M = vec2(cos(u_waveAngle), sin(u_waveAngle)), N = vec2(-M.y, M.x);
    float K = u_waveFreq*PI, x = K*dot(q, N) + T*floor(u_waveCycles + .5), sx = sin(x), cx = cos(x), a = u_wave*pump;
    float wv = mix(sx, asin(clamp(sx, -1., 1.))*.63662, u_waveShape), dw = mix(cx, .63662*sign(cx), u_waveShape);
    q -= M*a*wv;
    A = mbCap((mat2(1.) - outerProduct(M, N)*(a*K*dw))*A);
  }
  { // rake: a pass along M, then a return pass along −M between the first pass's tines
    vec2 M = vec2(cos(u_rakeAngle), sin(u_rakeAngle)), N = vec2(-M.y, M.x);
    float h = u_rakeSpace, l = u_rakeReach, a = u_rake*pump;
    float y = dot(q, N) - uPhase*floor(u_rakeTravel + .5)*h;
    float t = mod(y, h) - .5*h, d = abs(t), s = a*u_rakeBack*l/(d + l);   // tines of the return pass sit at h/2 + kh
    q += M*s;
    A = mbCap((mat2(1.) - outerProduct(M, N)*(s*sign(t)/(d + l)))*A);
    t = mod(y + .5*h, h) - .5*h; d = abs(t); s = a*l/(d + l);
    q -= M*s;
    A = mbCap((mat2(1.) + outerProduct(M, N)*(s*sign(t)/(d + l)))*A);
  }
  // ---- the drops, front to back: ink of each drop covers what came before it ----
  vec4 col = vec4(vec3(0.), 0.), gnd = vec4(vec3(0.), 0.);
  float tr = 1., vein = 0., b2 = u_band*u_band;
  float L = floor(u_lateDrops + .5);
  for(int i = 0; i < 4; i++){                     // ringed drops laid on top of the base, each full of flowing rings
    float k = float(3 - i); if(k >= L) continue;
    vec2 c = (vec2(hash12(vec2(k, 7.3)), hash12(vec2(k, 2.9)))*2. - 1.)*vec2(asp, 1.)*.6;
    float R = u_lateR*(1. + u_breathe*sin(T*bc + TAU*hash12(vec2(k, 5.1))));
    vec2 v = q - c; float rho = max(length(v), 1e-5);
    float w = px*length(transpose(A)*(v/rho)) + 1e-6;   // how far ρ moves across one pixel
    float cov = clamp(.5 - (rho - R)/w, 0., 1.);
    if(cov > 0.){
      float f = rho*rho/b2 - drip + 2.*k, wf = max(w*2.*rho/b2, 1e-4);
      vein = max(vein, tr*max(mbVein(abs(rho - R)/w), mbVein(abs(f - floor(f + .5))/wf)*smoothstep(.9, .25, wf)));
      col.rgb += tr*cov*mbBands(f, wf, n, off); tr *= 1. - cov;
    }
    float r2 = max(sqrt(max(rho*rho - R*R, 0.)), 1e-4);
    A = mbCap(mbDrop(v, rho, R, r2)*A); q = c + v*(r2/rho);
  }
  if(base < .5){                                  // stone: scattered drops, each pushing all the earlier ones aside
    float Nd = floor(u_drops + .5);
    for(int i = 0; i < 48; i++){
      float k = float(47 - i); if(k >= Nd || tr < .003) continue;
      vec2 c = (vec2(hash12(vec2(k, 1.3)), hash12(vec2(k, 8.7)))*2. - 1.)*vec2(asp, 1.)*u_spread;
      float R = u_dropSize*(1. - u_dropVar*hash12(vec2(k, 4.1)))*(1. + u_breathe*sin(T*bc + TAU*hash12(vec2(k, 6.6))));
      vec2 v = q - c; float rho = max(length(v), 1e-5);
      float w = px*length(transpose(A)*(v/rho)) + 1e-6;
      float cov = clamp(.5 - (rho - R)/w, 0., 1.);
      cov = min(cov, 4.*R*R/(w*w));               // a drop far finer than the pixel covers only its share of it
      vein = max(vein, tr*mbVein(abs(rho - R)/w)*smoothstep(R*.6, R*.08, w));
      col.rgb += tr*cov*mbInk(mod(k, n), n, off); tr *= 1. - cov;
      float r2 = max(sqrt(max(rho*rho - R*R, 0.)), 1e-4);
      A = mbCap(mbDrop(v, rho, R, r2)*A); q = c + v*(r2/rho);
    }
    gnd = tr*bgOver(bg, vec3(.03), u_ground);
  } else {                                        // rings dripped at one centre (equal areas), or stripes laid down
    float f; vec2 gf;
    if(base < 1.5){ vec2 v = q - vec2(u_ringX, u_ringY); f = dot(v, v)/b2 - drip; gf = 2.*v/b2; }
    else { f = q.y/u_band - drip; gf = vec2(0., 1./u_band); }
    float wf = max(px*length(transpose(A)*gf), 1e-4);
    vein = max(vein, tr*mbVein(abs(f - floor(f + .5))/wf)*smoothstep(.9, .25, wf));
    col.rgb += tr*mbBands(f, wf, n, off);
  }
  // veins: dark gall lines (or light ones) along the ink edges
  float vd = .75*max(u_veins, 0.)*vein, vl = .8*max(-u_veins, 0.)*vein;
  col = bgOver(col*(1. - vd), vec3(1. - tr), vl); gnd *= 1. - vd;
  // paper: laid fibres and grain show through the ink (not through a transparent ground)
  float fib = vnoise3(vec3(p.x*24., p.y*90., 1.7)) - .5, grn = vnoise3(vec3(p*230., 4.2)) - .5;
  float tex = 1. + u_paper*(.16*fib + .1*grn);
  return bgDone(col*tex + gnd*(uTransp > .5 ? 1. : tex));
}`
},
prism: {
  name:'Prism dispersion', kind:'2d', group:'forms', bg:true,
  params:[
    ['shape','Glass: triangular prism · cube · octahedron · gem · crystal',0,4,1,0,I], ['mixShapes','Mix shapes',0,1,1,0,I],
    ['count','Pieces',1,5,1,1,I], ['size','Size',.2,1.5,.005,.8], ['length','Prism / crystal length',.3,3,.01,1.8],
    ['spread','Spread',0,2.5,.01,1.4], ['orbit','Ring turns / loop',-4,4,1,0,I], ['bob','Bob',0,.5,.005,.04], ['bobCycles','Bobs / loop',1,8,1,1,I],
    ['tilt','Tilt',-1.6,1.6,.01,0], ['yaw','Turn (angle about the axis)',-3.14,3.14,.01,0], ['spinY','Turns about the axis / loop',-4,4,1,1,I],
    ['rock','Rock (about the axis)',0,1.5,.01,0], ['rockCycles','Rocks / loop',1,8,1,1,I], ['spinZ','Rolls in the view plane / loop',-4,4,1,0,I],
    ['ior','Index of refraction',1.05,2.6,.005,1.52], ['disp','Dispersion',0,.4,.002,.1],
    ['samples','Spectrum samples',3,12,1,8,I], ['dither','Spectrum dither',0,1,.01,.7], ['spectrum','Rainbow: physical → palette',0,1,.01,0],
    ['bounces','Inner bounces',1,8,1,5,I], ['tint','Glass tint',0,1,.01,0], ['tintPos','Tint colour (palette pos)',0,1,.005,.6],
    ['backdrop','Backdrop: light slits · stripes · grid · palette · none',0,4,1,0,I],
    ['backDist','Backdrop distance',.5,8,.05,2.5], ['period','Backdrop spacing',.05,2,.005,.45], ['lineW','Line width',.002,.3,.001,.025],
    ['scroll','Backdrop slides (periods / loop)',-8,8,1,0,I], ['backBright','Backdrop brightness',0,3,.01,1.2],
    ['beam','Light beam',0,3,.01,0], ['beamW','Beam width',.01,.5,.002,.07], ['beamAngle','Beam direction',-3.14,3.14,.01,-.2],
    ['beamTilt','Beam toward the backdrop',0,1.5,.01,.35], ['haze','Haze (visible beams)',0,2,.01,.6],
    ['studio','Studio lights (reflections)',0,3,.01,.9],
    ['camDist','Camera distance',2,12,.05,5], ['camY','Camera height',-3,3,.01,.3], ['lens','Lens',.8,4,.01,1.9], ['camOrbit','Camera orbit turns / loop',-4,4,1,0,I],
    ['colSpan','Colour span',0,2,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{mixShapes:'Shape', size:'Shape', length:'Shape', spread:'Layout', orbit:'Animation', bob:'Animation', bobCycles:'Animation',
    tilt:'Layout', yaw:'Layout', spinY:'Animation', rock:'Animation', rockCycles:'Animation', spinZ:'Animation', ior:'Shape', disp:'Colour & shading', samples:'Colour & shading', dither:'Colour & shading',
    spectrum:'Colour & shading', bounces:'Shape', tint:'Colour & shading', tintPos:'Colour & shading',
    backdrop:'Layout', backDist:'Layout', period:'Layout', lineW:'Layout', scroll:'Animation', backBright:'Colour & shading',
    beam:'Glow & effects', beamW:'Glow & effects', beamAngle:'Glow & effects', beamTilt:'Glow & effects', haze:'Glow & effects', studio:'Glow & effects',
    camDist:'Layout', camY:'Layout', lens:'Layout', camOrbit:'Animation'},
  glsl: `
// Prism dispersion: light split into rainbows by turning glass prisms, cubes, octahedra, gems and
// crystals. Each piece is a convex polyhedron (an intersection of half-spaces), so a ray meets it
// exactly: it enters through the face it crosses last of all the faces turned towards it, and inside
// it leaves through the first face turned away. No marching, so refraction is exact.
// Dispersion: the path is traced once per sample wavelength, each with its own index of refraction
// (red bends least, violet most), and each sample is weighted by its rainbow colour, normalised so
// white light stays white where the glass doesn't split it. Total internal reflection bounces the
// ray inside until it escapes — the fire of a gem. Dithering each sample within its band turns the
// separate ghost images into a smooth spectrum.
// The light beam: a narrow beam aimed at the first piece is traced through it per wavelength; each
// colour leaves in its own direction, glows in the haze and lands on the backdrop as a rainbow fan.
// Seamless: pieces turn, rock, roll, bob and orbit whole cycles, the camera orbits whole turns and the
// backdrop slides whole periods per loop.
// the pieces' face normals, in each piece's own space: prism 0–4, cube 5–10, octahedron 11–18, gem 19–35, crystal 36–53
const vec3 PMN[54] = vec3[](${(() => {
  const v = [], P = Math.PI, f = x => x.toFixed(6), add = (x, y, z) => v.push(`vec3(${f(x)},${f(y)},${f(z)})`);
  for (let j = 0; j < 3; j++) { const a = P / 2 + j * 2 * P / 3; add(Math.cos(a), 0, Math.sin(a)); }
  add(0, 1, 0); add(0, -1, 0);
  for (let j = 0; j < 6; j++) { const n = [0, 0, 0]; n[j % 3] = j < 3 ? 1 : -1; add(...n); }
  for (let j = 0; j < 8; j++) { const k = 1 / Math.sqrt(3); add((j % 2 ? -1 : 1) * k, (Math.floor(j / 2) % 2 ? -1 : 1) * k, (j < 4 ? 1 : -1) * k); }
  add(0, 1, 0);
  for (let j = 0; j < 8; j++) { const a = j * P / 4; add(Math.sin(.6) * Math.cos(a), Math.cos(.6), Math.sin(.6) * Math.sin(a)); }
  for (let j = 0; j < 8; j++) { const a = (j + .5) * P / 4; add(Math.sin(.716) * Math.cos(a), -Math.cos(.716), Math.sin(.716) * Math.sin(a)); }
  for (let j = 0; j < 6; j++) { const a = j * P / 3; add(Math.cos(a), 0, Math.sin(a)); }
  for (let j = 0; j < 12; j++) { const a = (j % 6) * P / 3, s = j < 6 ? 1 : -1; add(Math.cos(a) * Math.cos(.9), s * Math.sin(.9), Math.sin(a) * Math.cos(.9)); }
  return v.join(',');
})()});
mat3 pmM[5]; vec3 pmC[5]; float pmTy[5], pmR[5];
vec3 pmU, pmV, pmW, pmBd, pmE, pmD; float pmOk, pmK;
float pmBase(float ty){ return ty < .5 ? 0. : ty < 1.5 ? 5. : ty < 2.5 ? 11. : ty < 3.5 ? 19. : 36.; }
float pmCount(float ty){ return ty < .5 ? 5. : ty < 1.5 ? 6. : ty < 2.5 ? 8. : ty < 3.5 ? 17. : 18.; }
float pmDist(float ty, float j, float L){        // face j's distance from the piece's centre (unit size)
  if(ty < .5) return j < 2.5 ? .35 : L*.5;        // triangular prism, axis y
  if(ty < 2.5) return .5;                         // cube, octahedron
  if(ty < 3.5) return j < .5 ? .2 : j < 8.5 ? .338785 : .393823;   // gem: table, crown and pavilion through a girdle of radius .6
  return j < 5.5 ? .28 : .174051 + L*.274164;     // crystal: hexagonal column, six-sided points
}
float pmBound(float ty, float L){ return ty < .5 ? length(vec2(.7, L*.5)) : ty < 2.5 ? .87 : ty < 3.5 ? .66 : length(vec2(.33, L*.35 + .23)); }
// nearest entry into any piece but 'skip': returns t (1e9 if none), the piece and the entry normal.
// Rays are tested in each piece's own space against its constant face table.
float pmEnter(vec3 o, vec3 d, float skip, out float kh, out vec3 nh){
  float best = 1e9; kh = -1.; nh = vec3(0., 0., 1.);
  for(int k = 0; k < 5; k++){
    float fk = float(k); if(fk >= pmK) break; if(fk == skip) continue;
    vec3 oc = o - pmC[k]; float b = dot(oc, d), c = dot(oc, oc) - pmR[k]*pmR[k];
    if(c > 0. && (b > 0. || b*b < c)) continue;   // misses the bounding sphere
    mat3 Mt = transpose(pmM[k]); vec3 lo = Mt*oc/u_size, ld = Mt*d;
    float ty = pmTy[k], nc = pmCount(ty); int b0 = int(pmBase(ty));
    float tn = -1e9, tf = 1e9; vec3 nn = vec3(0.);
    for(int j = 0; j < 18; j++){
      if(float(j) >= nc) break;
      vec3 n = PMN[b0 + j]; float dn = dot(n, ld), v = pmDist(ty, float(j), u_length) - dot(n, lo);
      if(abs(dn) < 1e-7){ if(v < 0.) { tn = 1e9; break; } continue; }
      float t = v/dn;
      if(dn < 0.){ if(t > tn){ tn = t; nn = n; } } else tf = min(tf, t);
    }
    tn *= u_size;
    if(tn < tf*u_size && tn > 1e-4 && tn < best){ best = tn; kh = fk; nh = pmM[k]*nn; }
  }
  return best;
}
float pmExit(float k, vec3 o, vec3 d, out vec3 ne){   // from inside piece k: the first face turned away
  int ki = int(k); mat3 Mt = transpose(pmM[ki]); vec3 lo = Mt*(o - pmC[ki])/u_size, ld = Mt*d;
  float ty = pmTy[ki], nc = pmCount(ty), best = 1e9; int b0 = int(pmBase(ty)); vec3 nl = ld;
  for(int j = 0; j < 18; j++){
    if(float(j) >= nc) break;
    vec3 n = PMN[b0 + j]; float dn = dot(n, ld);
    if(dn > 1e-6){ float t = (pmDist(ty, float(j), u_length) - dot(n, lo))/dn; if(t > 1e-5 && t < best){ best = t; nl = n; } }
  }
  ne = pmM[ki]*nl;
  return best*u_size;
}
float pmSchlick(float c, float n){ float r = (n - 1.)/(n + 1.); r *= r; return r + (1. - r)*pow(1. - clamp(c, 0., 1.), 5.); }
// inside piece k: bounce (total internal reflection) until the ray escapes; false if it stays trapped
bool pmInside(float k, inout vec3 o, inout vec3 d, float n, inout vec3 thr, inout float L){
  vec3 tc = pal(u_offset + u_tintPos);
  for(int b = 0; b < 8; b++){
    if(float(b) >= floor(u_bounces + .5)) break;
    vec3 ne; float t = pmExit(k, o, d, ne);
    if(t > 1e8) return false;
    o += d*t; L += t; thr *= mix(vec3(1.), tc, u_tint*(1. - exp(-1.5*t)));
    vec3 r = refract(d, -ne, n);
    if(dot(r, r) < 1e-8){ d = reflect(d, -ne); continue; }   // total internal reflection
    thr *= 1. - pmSchlick(dot(r, ne), n); d = r; o += d*1e-4;
    return true;
  }
  return false;
}
float pmLine(float d, float w, float s){ return 1. - smoothstep(w - s, w + s, d); }
vec3 pmBack(vec2 uv, float s, vec3 bg, float off){     // the backdrop's pattern
  float md = floor(u_backdrop + .5), P = u_period;
  uv.x -= uPhase*floor(u_scroll + .5)*P;
  if(md < .5) return bg + vec3(pmLine(abs(mod(uv.x + .5*P, P) - .5*P), u_lineW, s))*u_backBright;
  if(md < 1.5){
    float f = uv.x/P, k = floor(f), t = f - k, e = s/P;
    vec3 c = pal(off + mod(k, 4.)*.25*u_colSpan);
    c = mix(c, pal(off + mod(k + 1., 4.)*.25*u_colSpan), smoothstep(1. - e, 1. + e, t));   // half way at each edge
    c = mix(c, pal(off + mod(k + 3., 4.)*.25*u_colSpan), 1. - smoothstep(-e, e, t));
    return c*u_backBright;
  }
  if(md < 2.5){
    float gx = pmLine(abs(mod(uv.x + .5*P, P) - .5*P), u_lineW, s), gy = pmLine(abs(mod(uv.y + .5*P, P) - .5*P), u_lineW, s);
    return bg + vec3(max(gx, gy))*u_backBright;
  }
  if(md < 3.5) return pal(off + (uv.x + .3*uv.y)/P*.08*u_colSpan)*u_backBright;
  return bg;
}
// what a ray sees once it is out of the glass: the backdrop (with the beam's rainbow on it), the wall
// behind the camera, and the studio's strip lights
vec3 pmEnv(vec3 o, vec3 d, float L, float px, vec3 bg, float off, float bw){
  vec3 c = vec3(0.);
  float dw = dot(d, pmW);
  if(dw > 1e-3){
    float t = (u_backDist - dot(o, pmW))/dw;
    vec3 X = o + d*t;
    c = pmBack(vec2(dot(X, pmU), dot(X, pmV)), px*(L + t)/u_lens + .002, bg, off);
    if(pmOk > .5){                                // this colour's part of the beam, landing on the backdrop
      vec3 v = X - pmE; float al = dot(v, pmD);
      if(al > 0.) c += bw*exp(-dot(v - pmD*al, v - pmD*al)/(u_beamW*u_beamW));
    }
  } else if(dw < -1e-3){                          // a dimmer wall of the same pattern behind the camera, seen in reflections and through the glass
    float t = (-u_camDist - u_backDist - dot(o, pmW))/dw;
    vec3 X = o + d*t;
    c = .5*pmBack(vec2(-dot(X, pmU), dot(X, pmV)), px*(L + t)/u_lens + .002, bg, off);
  } else c = bg;
  float su = dot(d, pmU), sv = dot(d, pmV);
  if(dw < .25){                                   // a ring of eight strip lights and a bar overhead, all out of the camera's view: highlights and fire
    float az = atan(su, -dw), k = PI*.25, sa = abs(mod(az + .5*k, k) - .5*k);
    c += u_studio*(pmLine(sa, .045, .02)*pmLine(abs(sv), .55, .12)*smoothstep(.25, .1, dw) + pmLine(abs(sv - .62), .03, .02)*pmLine(abs(su), .6, .1));
  }
  return c;
}
float pmGlow(vec3 o, vec3 d, vec3 A, vec3 D, float Ls){   // a beam segment A + uD (0 ≤ u ≤ Ls) glowing in the haze
  vec3 w0 = o - A; float b = dot(d, D), dd = dot(d, w0), e = dot(D, w0), den = max(1. - b*b, 1e-5);
  float u = clamp((e - b*dd)/den, 0., Ls), t = max(dot(A + D*u - o, d), 0.);
  vec3 q = o + d*t - A - D*u;
  return exp(-dot(q, q)/(u_beamW*u_beamW*1.4));
}
vec3 pmSpec(float x, float off){                  // rainbow colour of a sample: x = 0 red … 1 violet
  vec3 c = vec3(max(1. - abs(x - .12)/.32, 0.) + .4*max(1. - abs(x - .95)/.18, 0.), max(1. - abs(x - .48)/.3, 0.), max(1. - abs(x - .8)/.3, 0.));
  return mix(c, pal(off + x*u_colSpan), u_spectrum);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 bg = background(gl_FragCoord.xy/uRes);
  // camera
  float co = T*floor(u_camOrbit + .5);
  vec3 ro = vec3(sin(co)*u_camDist, u_camY, cos(co)*u_camDist);
  pmW = normalize(-ro); pmU = normalize(cross(pmW, vec3(0., 1., 0.))); pmV = cross(pmU, pmW);
  vec3 rd = normalize(p.x*pmU + p.y*pmV + u_lens*pmW);
  // the pieces: where each sits and how it is turned
  pmK = floor(u_count + .5);
  float sh = floor(u_shape + .5), mx = floor(u_mixShapes + .5), orb = T*floor(u_orbit + .5);
  for(int k = 0; k < 5; k++){
    float fk = float(k); if(fk >= pmK) break;
    float ty = mx > .5 ? mod(sh + fk, 5.) : sh;
    float a = orb + TAU*fk/pmK + PI*.5;
    vec3 c = pmK > 1.5 ? (cos(a)*pmU + sin(a)*pmV)*u_spread : vec3(0.);
    c += pmV*u_bob*sin(T*floor(u_bobCycles + .5) + fk*1.7);
    float ph = pmK > 1.5 ? TAU*hash11(fk*3.1 + .5) : 0.;
    float ay = u_yaw + T*floor(u_spinY + .5) + ph + u_rock*sin(T*floor(u_rockCycles + .5) + ph), az = T*floor(u_spinZ + .5) + ph*.5;
    mat3 Ry = mat3(cos(ay), 0., -sin(ay), 0., 1., 0., sin(ay), 0., cos(ay));
    mat3 Rx = mat3(1., 0., 0., 0., cos(u_tilt), sin(u_tilt), 0., -sin(u_tilt), cos(u_tilt));
    mat3 Rz = mat3(cos(az), sin(az), 0., -sin(az), cos(az), 0., 0., 0., 1.);
    mat3 Rc = mat3(pmU, pmV, -pmW);              // piece space follows the camera, so 'up' stays up as it orbits
    mat3 M = Rc*Rz*Rx*Ry;
    pmM[k] = M; pmC[k] = c; pmTy[k] = ty; pmR[k] = pmBound(ty, u_length)*u_size + .01;
  }
  // the first hit is the same for every wavelength
  float k0; vec3 n0;
  float t0 = pmEnter(ro, rd, -1., k0, n0);
  bool hit = t0 < 1e8;
  vec3 p0 = ro + rd*t0;
  float cov = 1.;
  if(hit){                                        // silhouette antialiasing: distance to the nearest outline edge of the entry face
    int ki = int(k0); mat3 Mt = transpose(pmM[ki]); vec3 lp = Mt*(p0 - pmC[ki])/u_size, lr = Mt*rd, ln = Mt*n0;
    float ty = pmTy[ki], nc = pmCount(ty), ed = 1e9; int b0 = int(pmBase(ty));
    for(int j = 0; j < 18; j++){
      if(float(j) >= nc) break;
      vec3 n = PMN[b0 + j];
      if(dot(n, lr) > 0.){ float c = dot(n, ln); ed = min(ed, (pmDist(ty, float(j), u_length) - dot(n, lp))/sqrt(max(1. - c*c, 1e-4))); }
    }
    ed *= u_size;
    cov = clamp(ed*u_lens/(t0*px), 0., 1.);
  }
  // the beam
  pmBd = normalize(cos(u_beamAngle)*pmU + sin(u_beamAngle)*pmV + u_beamTilt*pmW);
  float S = floor(u_samples + .5), dith = (hash12(gl_FragCoord.xy + fract(uPhase*7.)*vec2(17., 31.)) - .5)*u_dither;
  vec3 wsum = vec3(0.), bsum = vec3(0.);
  for(int i = 0; i < 12; i++){ float fi = float(i); if(fi >= S) break; wsum += pmSpec((fi + .5 + dith)/S, off); bsum += pmSpec((fi + .5)/S, off); }
  wsum = max(wsum, vec3(.05)); bsum = max(bsum, vec3(.05));
  vec3 col = vec3(0.), miss = vec3(0.), glow = vec3(0.);
  float bw = u_beam*S*.35;
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= S) break;
    float x = (fi + .5 + dith)/S, n = u_ior + u_disp*(x - .5);
    vec3 w = pmSpec(x, off)/wsum;
    pmOk = 0.;
    if(u_beam > 0.){                              // trace this colour of the beam through the first piece
      float xb = (fi + .5)/S, nbm = u_ior + u_disp*(xb - .5);   // the beam uses fixed wavelengths, so its colours don't speckle
      vec3 wb = pmSpec(xb, off)/bsum, o = pmC[0] - pmBd*6., d = pmBd, thb = vec3(1.); float Lb = 0., kb; vec3 nb;
      float tb = pmEnter(o, d, -1., kb, nb);
      if(tb < 1e8 && kb == 0.){
        o += d*tb;
        if(i == 0) glow += vec3(1.)*pmGlow(ro, rd, o - pmBd*20., pmBd, 20.);   // the white beam coming in
        d = refract(d, nb, 1./nbm);
        if(pmInside(0., o, d, nbm, thb, Lb)){ pmOk = 1.; pmE = o; pmD = d; glow += wb*S*.35*pmGlow(ro, rd, o, d, 20.)*dot(thb, vec3(1./3.)); }
      }
    }
    vec3 rad;
    if(hit){
      float F = pmSchlick(dot(-rd, n0), n);
      rad = F*pmEnv(p0, reflect(rd, n0), t0, px, bg, off, bw);
      vec3 o = p0, d = refract(rd, n0, 1./n), thr = vec3(1. - F); float k = k0, L = t0;
      for(int seg = 0; seg < 2; seg++){
        if(!pmInside(k, o, d, n, thr, L)) break;
        float k1; vec3 n1; float t1 = seg == 0 && pmK > 1.5 ? pmEnter(o, d, k, k1, n1) : 1e9;
        if(t1 < 1e8){                             // on into another piece
          o += d*t1; L += t1; float F1 = pmSchlick(dot(-d, n1), n); thr *= 1. - F1; d = refract(d, n1, 1./n); k = k1; continue;
        }
        rad += thr*pmEnv(o, d, L, px, bg, off, bw); break;
      }
      if(cov < 1.) miss += w*pmEnv(ro, rd, 0., px, bg, off, bw);
    } else rad = pmEnv(ro, rd, 0., px, bg, off, bw);
    col += rad*w;
  }
  col = mix(miss, col, cov) + glow*u_beam*u_haze;
  float m = max(max(col.r, col.g), col.b);
  return m > 1. ? col/(1. + (m - 1.)*.6) : col;   // roll off highlights, keeping their hue
}`
},
strobe: {
  name:'Strobe & flash', kind:'2d', bg:true, strobe:true,
  params:[
    ['mode','Mode: flash · gate · colour cycle · white-hot hit · split alternation',0,4,1,0,I],
    ['flashes','Flashes per loop',1,96,1,8,I], ['duty','Duty cycle (share lit)',.02,1,.01,.3],
    ['decay','Decay (per flash)',.5,40,.1,6], ['attack','Attack (share of a flash)',0,.5,.005,0],
    ['swing','Swing (even counts)',0,.45,.005,0],
    ['accentEvery','Accent every (flashes, 0 = off)',0,16,1,0,I], ['accent','Accent strength',0,1,.01,.5],
    ['colourMode','Colour: white · palette colour · palette steps',0,2,1,0,I],
    ['colPos','Colour (palette pos)',0,1,.005,0], ['colours','Palette steps',2,8,1,4,I], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['split','Split: left/right · top/bottom · quarters · rings · stripes',0,4,1,0,I], ['splitCount','Rings / stripes',2,12,1,4,I],
    ['angle','Split angle',-3.14,3.14,.01,0], ['falloff','Edge falloff',0,1,.01,0], ['intensity','Intensity',0,2,.01,1],
    ['audio','Follow the kick (live audio)',0,1,.01,0],
    ['safe','Photosensitivity cap',0,1,1,1,B], ['cap','Cap (flashes per second)',1,10,.5,3],
  ],
  groups:{flashes:'Beat', duty:'Beat', decay:'Beat', attack:'Beat', swing:'Beat', accentEvery:'Beat', accent:'Beat', audio:'Beat',
    colourMode:'Colour & shading', colPos:'Colour & shading', colours:'Colour & shading', flow:'Colour & shading', intensity:'Colour & shading',
    split:'Layout', splitCount:'Layout', angle:'Layout', falloff:'Glow & effects', safe:'Animation', cap:'Animation'},
  // the panel's live note: the real flash rate, and a warning when it's capped or the cap is off
  panelNote(st, L){
    const loop = masterLoop()/Math.max(1, Math.round(+(L && L.rate) || 1)), n = Math.round(+st.p.flashes), cap = +st.p.cap, safe = +st.p.safe > .5;
    const capN = Math.floor(cap*loop + 1e-4), eff = safe ? Math.min(n, capN) : n, hz = eff/loop, f = x => x < 10 ? x.toFixed(1) : Math.round(x);
    const warn = '<b>⚠ Fast flashing can trigger seizures in people with photosensitive epilepsy.</b> Guidelines (WCAG) keep flashes to 3 or fewer per second.';
    if(!safe && hz > 3) return `${warn} The cap is off: this flashes ${f(hz)} times a second.`;
    if(safe && capN < 1) return `${warn} This layer's loop (${f(loop)} s) is too short for one flash within the cap, so it doesn't flash. Lower its loops per main loop, lengthen the loop or raise the cap.`;
    if(safe && n > capN) return `${warn} Capped: ${n} flashes per loop would be ${f(n/loop)} a second, so it plays ${eff} per loop (${f(hz)} a second). Exports at a faster speed are capped again.`;
    if(cap > 3 && safe) return `${warn} The cap is raised to ${f(cap)} a second. Now ${f(hz)} a second.`;
    return `${f(hz)} flashes a second (capped at ${f(cap)}${safe ? '' : ', but the cap is off'}). Fast flashing can trigger photosensitive seizures; the cap keeps it within ${f(cap)} a second.`;
  },
  glsl: `
// Strobe & flash: beat-locked flashes for live sets. One loop holds a whole number of flashes (so it
// loops seamlessly), each shaped by the mode: a flash that decays, an on/off gate, a cycle through the
// palette, a white-hot hit cooling through the palette to black, or regions of the frame lit in turn.
// Swing delays every second flash; accents brighten every nth. With live audio it can follow the kick.
// Safety: fast flashing can trigger photosensitive seizures, so with the cap on the flashes per loop
// are cut to the most whole flashes that fit the cap (3 a second by default, WCAG's limit), using the
// loop's real length (uLoopSec: the loop length over the layer's loops per main loop and any export
// speed). Kicks from live audio are gated to the same rate before they reach the shader (uKickAge).
uniform float uLoopSec, uKickAge, uKickOn;
vec3 image(vec2 p){
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float md = floor(u_mode + .5), N = floor(u_flashes + .5);
  if(u_safe > .5) N = min(N, floor(u_cap*uLoopSec + 1e-4));   // the photosensitivity cap
  if(N < .5) return bgDone(bg);                                           // a loop too short for even one flash within the cap: no flashing
  // swing: in each pair of flashes the second comes late (only with an even count, so the loop stays whole)
  float sw = mod(N, 2.) < .5 ? u_swing : 0.;
  float pr = uPhase*N*.5, pk = floor(pr), pf = (pr - pk)*2.;
  float second = step(1. + sw, pf), idx = mod(pk*2. + second, N);
  float age = second > .5 ? pf - 1. - sw : pf, len = second > .5 ? 1. - sw : 1. + sw;   // in flash steps
  float A = floor(u_accentEvery + .5), gain = A > .5 && mod(idx, A) > .5 ? 1. - u_accent : 1.;
  float att = u_attack*len, dec = age < att ? age/max(att, 1e-4) : exp(-(age - att)*u_decay);
  float gate = step(age, u_duty*len);
  float env = md < .5 ? dec : md < 1.5 ? gate : md < 2.5 ? (u_duty >= 1. ? 1. : gate) : md < 3.5 ? dec : gate;
  // live audio: the gated kick takes over the clock
  if(uKickOn > .5 && u_audio > 0.){
    float perSec = u_decay*N/max(uLoopSec, .01);
    float ka = md < .5 || md > 2.5 && md < 3.5 ? exp(-uKickAge*perSec) : step(uKickAge, u_duty*uLoopSec/N);
    env = mix(env, ka, u_audio);
  }
  // colour
  float off = uPhase*(floor(u_flow + .5) + uPalCycles), C = floor(u_colours + .5), cm = floor(u_colourMode + .5);
  vec3 step_ = pal(off + u_colPos + mod(idx, C)/C);
  vec3 fc = md > 1.5 && md < 2.5 ? step_ : cm < .5 ? vec3(1.) : cm < 1.5 ? pal(off + u_colPos) : step_;
  if(md > 2.5 && md < 3.5) fc = mix(cm < .5 ? pal(off + u_colPos) : fc, vec3(1.), dec*dec);   // white-hot, cooling through the colour
  // split: one region of the frame lit per flash, in turn
  if(md > 3.5){
    vec2 q = rot(u_angle)*p; float sp = floor(u_split + .5), R, r;
    if(sp < .5){ R = 2.; r = step(0., q.x); }
    else if(sp < 1.5){ R = 2.; r = step(q.y, 0.); }
    else if(sp < 2.5){ R = 4.; r = q.y >= 0. ? (q.x < 0. ? 0. : 1.) : (q.x >= 0. ? 2. : 3.); }   // quarters, clockwise
    else if(sp < 3.5){ R = floor(u_splitCount + .5); r = min(floor(length(q)/1.2*R), R - 1.); }
    else { R = floor(u_splitCount + .5); r = clamp(floor((q.x/(uRes.x/uRes.y) + 1.)*.5*R), 0., R - 1.); }
    env *= step(abs(mod(idx, R) - r), .5);
  }
  env *= gain*mix(1., 1. - smoothstep(.2, 1.7, length(p)), u_falloff);
  return bgDone(bgOver(bg, fc*u_intensity, clamp(env, 0., 1.)));
}`
},
particles: {
  name:'Particles', kind:'2d', bg:true,
  params:[
    ['mode','Mode: starfield · bokeh · dust & snow · sparks rising',0,3,1,0,I],
    ['density','Density (particles across the frame)',3,60,.5,14], ['layers','Depth layers',1,6,1,4,I],
    ['fill','Fill (share of cells with a particle)',.05,1,.01,.75],
    ['sizeMin','Size min',.001,.2,.001,.004], ['sizeMax','Size max',.001,.3,.001,.012],
    ['speed','Fly-through passes / loop (starfield)',0,8,1,1,I],
    ['fallY','Vertical passes / loop (− falls)',-8,8,1,-1,I], ['driftX','Sideways passes / loop',-8,8,1,0,I],
    ['parallax','Depth parallax (far layers slower)',0,1,.01,.5], ['depth','Depth fade (far smaller, dimmer)',0,1,.01,.6],
    ['sway','Sway',0,1,.01,.3], ['swayCycles','Sway cycles / loop',1,8,1,2,I],
    ['twinkle','Twinkle',0,1,.01,.3], ['twinkleCycles','Twinkle cycles / loop',1,16,1,4,I],
    ['glow','Glow halo',0,2,.01,.5], ['streak','Streaks (starfield, sparks)',0,1,.01,.3], ['life','Sparks fade as they rise',0,1,.01,.7],
    ['focus','Focus depth (bokeh)',0,1,.01,.2], ['blur','Blur (bokeh)',0,1,.01,.6], ['rim','Bright rim (bokeh)',0,1,.01,.4],
    ['blades','Aperture: round · 5 · 6 · 8 blades',0,3,1,0,I],
    ['centerX','Vanishing point X',-1,1,.01,0], ['centerY','Vanishing point Y',-1,1,.01,0],
    ['colourBy','Colour: palette per particle · by depth · white',0,2,1,0,I],
    ['colSpan','Colour span',0,1,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
    ['bright','Brightness',0,3,.01,1],
  ],
  groups:{mode:'Shape', density:'Shape', layers:'Shape', fill:'Shape', sizeMin:'Shape', sizeMax:'Shape', speed:'Animation', fallY:'Animation', driftX:'Animation',
    parallax:'Animation', depth:'Glow & effects', sway:'Animation', swayCycles:'Animation', twinkle:'Glow & effects', twinkleCycles:'Glow & effects',
    glow:'Glow & effects', streak:'Glow & effects', life:'Glow & effects', focus:'Shape', blur:'Shape', rim:'Glow & effects', blades:'Shape',
    centerX:'Layout', centerY:'Layout', colourBy:'Colour & shading', colSpan:'Colour & shading', bright:'Colour & shading'},
  glsl: `
// Particles: point fields for layering, over an optional transparent background. One particle per
// grid cell (most cells, by Fill), three neighbouring cells checked per pixel, in up to six depth layers.
// Starfield: layers of stars rush toward the viewer, each a plane at depth z drawn in perspective,
//   streaking outward as they come; a layer that passes the camera goes back to the far end.
// Bokeh: soft out-of-focus discs (round or bladed apertures, a brighter rim), blurred by their
//   distance from the focus depth. Dust & snow: drifting, swaying flecks. Sparks: rising, flickering,
//   fading as they climb.
// Seamless: drifting particles live on a tile exactly one frame wide and tall (cell ids wrap), and
// move a whole number of tiles per loop; stars' layers pass the camera a whole number of times, and
// each pass re-seeds its stars from a cycle of that many seeds; sway and twinkle run whole cycles.
float ptSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/max(dot(ba, ba), 1e-9), 0., 1.)); }
float ptBlade(vec2 d, float n){                   // distance in a regular n-gon aperture (n = 0: a circle)
  if(n < .5) return length(d);
  float s = TAU/n, a = mod(atan(d.y, d.x) + PI*.5, s) - s*.5;
  return length(d)*cos(a)/cos(s*.5);
}
vec3 ptCol(float h, float t, float off){
  float cb = floor(u_colourBy + .5);
  return cb < .5 ? pal(off + h*u_colSpan) : cb < 1.5 ? pal(off + t*u_colSpan) : vec3(1.);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float md = floor(u_mode + .5), L = floor(u_layers + .5), asp = uRes.x/uRes.y;
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float twc = floor(u_twinkleCycles + .5), swc = floor(u_swayCycles + .5);
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 col = vec3(0.);
  if(md < .5){                                    // starfield
    vec2 q = p - vec2(u_centerX, u_centerY);
    float passes = floor(u_speed + .5), cw = 2./u_density;
    for(int l = 0; l < 6; l++){
      float fl = float(l); if(fl >= L) break;
      float s = (fl + .5)/L - uPhase*passes, zl = fract(s), k = floor(s);
      float kk = passes > .5 ? mod(k, passes) : 0.;   // a cycle of seeds, one per pass, repeating each loop
      float z = mix(.04, 1., zl);
      vec2 uc = q*z/cw, ci = floor(uc);
      for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
        vec2 c = ci + vec2(float(i), float(j));
        vec3 h = hash33(vec3(c, fl*13.1 + kk*71.3 + 3.)), h2 = hash33(vec3(c + 41.7, fl*5.3 + kk*19.1 + 9.));
        if(h.z > u_fill) continue;
        vec2 ss = (c + .2 + .6*h.xy)*cw/z;        // the star on screen
        float r = min(mix(u_sizeMin, u_sizeMax, h2.x)*.25/z, .022);
        vec2 tail = ss - normalize(ss + 1e-6)*min(u_streak*length(ss)*.12/z*max(passes, .3), .5);
        float d = ptSeg(q, ss, tail);
        float a = (1. - smoothstep(r - px, r + px, d)) + u_glow*.6*exp(-d/(r*2.5 + px));
        float fade = smoothstep(1., .8, zl)*smoothstep(0., .05, zl);
        float tw = 1. - u_twinkle*(.5 + .5*sin(T*twc*(1. + floor(h2.y*3.)) + h2.z*TAU));
        col += ptCol(h2.y, zl, off)*a*fade*tw*(1. - u_depth*zl*.6);
      }
    }
    return bgDone(bg + vec4(col*u_bright, 0.));
  }
  // bokeh, dust & snow, sparks: drifting fields on a tile one frame big
  for(int l = 0; l < 6; l++){
    float fl = float(l); if(fl >= L) break;
    float t = L > 1.5 ? fl/(L - 1.) : 0.;         // 0 near … 1 far
    float sc = 1. - u_depth*t*.6, sl = 1. - u_parallax*t;
    float ny = max(2., floor(u_density*(1. + .6*t))), nx = max(1., floor(ny*asp + .5));
    vec2 csz = vec2(2.*asp/nx, 2./ny);
    float pyl = floor(floor(u_fallY + .5)*sl + .5), pxl = floor(floor(u_driftX + .5)*sl + .5);   // whole passes, fewer for far layers
    vec2 mv = vec2(pxl*nx, pyl*ny)*uPhase;        // whole tiles per loop
    vec2 u = (p + vec2(asp, 1.))/csz - mv + vec2(.37, .61)*fl, ci = floor(u);
    for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
      vec2 c = ci + vec2(float(i), float(j)), cid = mod(c, vec2(nx, ny));
      vec3 h = hash33(vec3(cid, fl*7.13 + 1.)), h2 = hash33(vec3(cid + 17.1, fl*3.7 + 5.));
      if(h.z > u_fill) continue;
      float r = min(mix(u_sizeMin, u_sizeMax, h2.x)*sc, .8*csz.y);
      vec2 cp = c + .2 + .6*h.xy;
      cp.x += u_sway*.35*sin(T*swc*(1. + floor(h2.y*2.)) + h2.z*TAU);
      vec2 d = (u - cp)*csz;
      float tw = 1. - u_twinkle*(.5 + .5*sin(T*twc*(1. + floor(h.x*3.)) + h2.z*TAU));
      vec3 c3 = ptCol(h2.y, t, off);
      float a;
      if(md < 1.5){                               // bokeh: soft discs, blurred away from the focus depth
        float es = px + r*u_blur*abs(t - u_focus)*.9, dd = ptBlade(d, floor(u_blades + .5) < .5 ? 0. : floor(u_blades + .5) < 1.5 ? 5. : floor(u_blades + .5) < 2.5 ? 6. : 8.);
        a = (1. - smoothstep(r - es, r + es, dd))*(.55 + u_rim*.9*smoothstep(r*.55, r, dd));
        a *= .75;
      } else {
        float sy = 1.;
        if(md > 2.5) sy = min(1. + u_streak*4.*abs(pyl), max(1., .6*csz.y/r));   // sparks stretch along their climb (within a cell)
        float dd = length(vec2(d.x, d.y/sy));
        a = (1. - smoothstep(r - px, r + px, dd)) + u_glow*.5*exp(-dd/(r*2.5 + px))*(1. - smoothstep(.5*csz.y, .95*csz.y, length(d)));   // halos end within the cells checked
        if(md > 2.5) a *= mix(1., clamp(1. - (p.y + 1.)*.5, 0., 1.), u_life);   // sparks die out toward the top
      }
      col += c3*a*tw*(1. - u_depth*t*.5);
    }
  }
  return bgDone(bg + vec4(col*u_bright, 0.));
}`
},
texture: {
  name:'Texture overlays', kind:'2d',
  params:[
    ['neutral','Neutral: grey (overlay, soft light) · black (screen, add) · white (multiply)',0,2,1,0,I],
    ['grain','Film grain',0,1,.01,.35], ['grainSize','Grain size (pixels)',1,8,.1,1.5], ['grainColour','Grain colour',0,1,.01,0],
    ['grainSteps','Grain frames / loop',1,240,1,96,I],
    ['scratches','Scratches & dust',0,1,.01,.3], ['scratchSteps','Scratch changes / loop',1,96,1,24,I],
    ['leaks','Light leaks',0,1,.01,.4], ['leakCount','Leaks',1,4,1,2,I], ['leakSize','Leak size',.2,2,.01,.8],
    ['leakCycles','Leak drift cycles / loop',1,6,1,1,I], ['leakPos','Leak colour (palette pos)',0,1,.005,.1], ['leakSpread','Leak colour spread',0,1,.01,.3],
    ['vignette','Vignette',0,1,.01,.4], ['vigSize','Vignette size',.3,2,.01,1.1], ['vigSoft','Vignette softness',.05,1.5,.01,.7], ['vigRound','Vignette roundness',0,1,.01,.6],
    ['scanlines','Scanlines',0,1,.01,0], ['lines','Scanline count',60,1200,10,360],
    ['mask','Aperture mask',0,1,.01,0], ['maskType','Mask: aperture grille · slot mask · shadow mask',0,2,1,0,I], ['maskScale','Mask scale (pixels)',1,8,.1,3],
    ['roll','Roll bar',0,1,.01,0], ['rollPasses','Roll passes / loop',1,8,1,1,I], ['flicker','Flicker',0,1,.01,0],
    ['halftone','Halftone screen',0,1,.01,0], ['dotScale','Halftone cell (pixels)',3,40,.5,8], ['dotAngle','Halftone angle',-3.14,3.14,.01,.785],
    ['dotSize','Dot size',0,1,.01,.5], ['dotGrit','Dot size noise',0,1,.01,.3],
    ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{neutral:'Colour & shading', grain:'Shape', grainSize:'Shape', grainColour:'Colour & shading', grainSteps:'Animation',
    scratches:'Shape', scratchSteps:'Animation', leaks:'Glow & effects', leakCount:'Glow & effects', leakSize:'Glow & effects', leakCycles:'Animation',
    leakPos:'Colour & shading', leakSpread:'Colour & shading', vignette:'Glow & effects', vigSize:'Glow & effects', vigSoft:'Glow & effects', vigRound:'Glow & effects',
    scanlines:'Layout', lines:'Layout', mask:'Layout', maskType:'Layout', maskScale:'Layout', roll:'Animation', rollPasses:'Animation', flicker:'Animation',
    halftone:'Shape', dotScale:'Shape', dotAngle:'Shape', dotSize:'Shape', dotGrit:'Shape', flow:'Colour & shading'},
  glsl: `
// Texture overlays: finishing textures for the top of a stack, meant for the Overlay, Soft light,
// Screen or Multiply blend. Each texture adds a signed amount of light (+) or shade (−): film grain,
// scratches and dust, light leaks (soft colour blooms), a vignette, CRT scanlines, an aperture mask
// and a rolling bar, and a halftone screen. Neutral picks what "no change" is: mid-grey for Overlay
// and Soft light (both directions show), black for Screen and Add (only the light), white for
// Multiply (only the shade). Pixel sizes are measured at 1080p, so the texture looks alike at any size.
// Seamless: grain, scratches and flicker step a whole number of frames per loop; leaks drift on
// closed paths and the roll bar passes a whole number of times.
vec3 image(vec2 p){
  float asp = uRes.x/uRes.y, k1080 = 1080./uRes.y;
  vec2 q = gl_FragCoord.xy*k1080;                 // pixels at 1080p
  float off = uPhase*(floor(u_flow + .5) + uPalCycles);
  vec3 d = vec3(0.);                              // light (+) and shade (−)
  // film grain: a fresh smooth noise field each step
  float gs = floor(uPhase*floor(u_grainSteps + .5));
  vec2 gq = q/u_grainSize;
  float gm = vnoise3(vec3(gq, gs*17.31)) + vnoise3(vec3(gq*1.9 + 3.7, gs*17.31 + 5.)) - 1.;
  vec3 gc = vec3(vnoise3(vec3(gq, gs*17.31 + 9.)), vnoise3(vec3(gq, gs*17.31 + 21.)), vnoise3(vec3(gq, gs*17.31 + 33.)))*2. - 1.;
  d += u_grain*.45*mix(vec3(gm), gc, u_grainColour);
  // scratches (thin wavering vertical lines) and dust specks, changing each step
  float ss = floor(uPhase*floor(u_scratchSteps + .5));
  if(u_scratches > 0.){
    for(int k = 0; k < 4; k++){
      float fk = float(k), h = hash11(ss*7.13 + fk*1.37);
      if(h > .55) continue;
      float x = hash11(ss*3.1 + fk*9.7)*1080.*asp + 6.*sin(q.y*.01 + fk*4.);
      float y0 = hash11(ss*5.3 + fk)*1080., y1 = y0 + (.3 + .7*hash11(ss*2.9 + fk))*1080.;
      float on = step(y0, q.y)*step(q.y, y1)*(1. - smoothstep(.6, 1.6, abs(q.x - x)));
      d += u_scratches*(hash11(fk + ss*1.9) > .3 ? -.55 : .45)*on;
    }
    vec2 dc = floor(q/36.), df = fract(q/36.) - .5;
    float dh = hash13(vec3(dc, ss*3.3));
    if(dh < .012){ float r = .06 + .12*hash13(vec3(dc + 7., ss)); d += u_scratches*(dh < .006 ? -.6 : .4)*(1. - smoothstep(r - .03, r + .03, length(df + .25*(hash13(vec3(dc, ss + 2.)) - .5)))); }
  }
  // light leaks: soft colour blooms drifting on closed paths
  float lc = floor(u_leakCycles + .5), ln = floor(u_leakCount + .5);
  for(int k = 0; k < 4; k++){
    float fk = float(k); if(fk >= ln) break;
    float ph = fk*2.1 + 1.3, a = T*lc + ph;
    vec2 c = vec2(sin(a)*asp*.85, sin(2.*a + ph*.7)*.75);
    float g = exp(-dot(p - c, p - c)/(u_leakSize*u_leakSize))*(.75 + .25*sin(T*lc + ph*2.));
    d += u_leaks*1.1*g*pal(off + u_leakPos + fk/max(ln, 1.)*u_leakSpread);
  }
  // vignette: an ellipse fitted to the frame, rounder toward a circle
  vec2 vq = mix(p/vec2(asp, 1.), p, u_vigRound);
  d -= u_vignette*smoothstep(u_vigSize - u_vigSoft*.5, u_vigSize + u_vigSoft*.5, length(vq));
  // CRT: scanlines (fading out before they'd moiré), an aperture mask, a rolling bar and flicker
  if(u_scanlines > 0.){
    float per = uRes.y/u_lines, fade = smoothstep(2., 3.5, per);
    d -= u_scanlines*.55*fade*(.5 + .5*cos(TAU*gl_FragCoord.y/per));
  }
  if(u_mask > 0.){
    float ms = u_maskScale, mt = floor(u_maskType + .5), col = floor(q.x/ms);
    float kx = mt < 1.5 ? mod(col, 3.) : mod(col + floor(q.y/ms), 3.);
    vec3 tri = vec3(kx < .5 ? 1. : 0., abs(kx - 1.) < .5 ? 1. : 0., kx > 1.5 ? 1. : 0.);
    float gap = 0.;
    if(mt > .5 && mt < 1.5){ float tc = floor(col/3.), yy = mod(q.y + mod(tc, 2.)*1.5*ms, 3.*ms); gap = step(2.4*ms, yy); }   // slot mask: staggered slots
    d += u_mask*.5*((tri - 1./3.)*1.2 - gap*.7);
  }
  if(u_roll > 0.){
    float y = gl_FragCoord.y/uRes.y - fract(uPhase*floor(u_rollPasses + .5)); y -= floor(y + .5);
    d += u_roll*.3*exp(-y*y/.006);
  }
  d += u_flicker*.12*(hash11(gs*1.7 + 3.) - .5);
  // halftone screen: dots on a rotated grid, their size jittered a little
  if(u_halftone > 0.){
    vec2 g = rot(u_dotAngle)*q/u_dotScale, f = fract(g) - .5;
    float r = u_dotSize*.7*(1. + u_dotGrit*(vnoise3(vec3(floor(g)*.37, 2.)) - .5));
    float dot_ = 1. - smoothstep(r - 1./u_dotScale, r + 1./u_dotScale, length(f));
    d += u_halftone*(.25 - dot_*.55);
  }
  float nt = floor(u_neutral + .5);
  return clamp(nt < .5 ? .5 + d : nt < 1.5 ? max(d, 0.) : 1. + min(d, 0.), 0., 1.);
}`
},
glyphs: {
  name:'Collage glyphs', kind:'2d', bg:true, kicks:true,
  params:[
    ['layout','Layout: scatter · mosaic · stickers · scraps · mandala · totem',0,5,1,0,I], ['family','Symbols: ' + SYMBOL_FAMILIES.map(f => f[0]).join(' · '),0,SYMBOL_FAMILIES.length - 1,1,0,I],
    ['stack','Layers of paper',1,6,1,4,I],
    ['rings','Rings',1,7,1,3,I], ['petals','Pieces round the first ring',4,16,2,8,I], ['turn','Rings turn (pairs of pieces / loop)',-8,8,1,1,I], ['disc','Stop at the last ring (a round piece)',0,1,1,0,B], ['wings','Reach of the wings',0,1,.01,.5], ['climb','Totem climbs (rows / loop)',-8,8,1,0,I],
    ['tiles','Big pieces across the short side',1,6,1,2,I], ['split','Split into smaller pieces',0,1,.01,.55], ['gaps','Empty spaces',0,1,.01,0],
    ['symScale','Symbol scale',.5,1.3,.01,1], ['tilt','Tilt',0,1,.01,.3], ['line','Ink line weight',.3,2.5,.05,1], ['tone','Printed dots',0,1,.01,.6],
    ['paper','Printed paper: none · newsprint · sheet music · graph paper · map · stripes · checks · barcode · big dots · mixed',0,9,1,0,I], ['paperShare','Share on printed paper',0,1,.01,.5], ['bare','Share with no symbol',0,1,.01,0],
    ['frag','Fragments: whole · halves · strips · shuffled squares · shards · mixed',0,5,1,0,I], ['fragShare','Share cut up',0,1,.01,.7], ['cuts','Cuts',2,9,1,5,I], ['slip','Slip apart',0,1,.01,.5], ['splice','Splice in other symbols',0,1,.01,.35],
    ['cut','Cut shape: mixed · square · circle · arch · starburst · torn paper · shard',0,6,1,0,I], ['wobble','Wobbly cut edge',0,1,.01,.5], ['edge','White border',0,1,.01,.5], ['shadow','Drop shadow',0,1,.01,.6],
    ['swaps','Swaps / loop (0 = still)',0,32,1,4,I], ['swapShare','Share that swap',0,1,.01,.6], ['sync','Swap together',0,1,.01,0], ['beat','Swap on the beat (live audio or an audio file)',0,1,1,0,B], ['land','Landing bounce',0,1,.01,.4],
    ['symbols','Symbol scatter',0,1,.01,.8], ['symSet','Symbols: all · eyes · targets · plus & rings · squares · eyeballs',0,5,1,0,I],
    ['symDensity','Symbols across the frame',4,60,.5,22], ['symFill','Symbol fill (share of cells)',0,1,.01,.45],
    ['symSize','Symbol size',.1,1,.01,.55], ['symJitter','Layout: rows → scattered',0,1,.01,.3],
    ['flicker','Flicker (share changing each step)',0,1,.01,.3], ['flickerSteps','Flicker steps / loop',1,96,1,24,I],
    ['panels','Pixel panels',0,12,1,4,I], ['panelShape','Panels: rectangles · crosses · arches · a full wall · chips',0,4,1,0,I], ['placement','Placement: scattered · spine',0,1,1,0,I],
    ['panelSize','Panel size',.05,.6,.005,.22], ['pixel','Panel pixel size',.002,.03,.0005,.007],
    ['panelSteps','Panel redraws / loop (0 = still)',0,48,1,6,I], ['panelPos','Panel colour (palette pos)',0,1,.005,.6],
    ['eyes','Radiant eyes',0,6,1,3,I], ['eyeCentre','Radiant centre: eye · eyeball · none (sunburst)',0,2,1,0,I], ['eyeSize','Eye size',.05,.5,.005,.16], ['rays','Halo rays',12,96,1,48,I], ['rayLen','Ray length',.1,1.5,.01,.6],
    ['blink','Blink',0,1,.01,.6], ['blinkCycles','Blinks / loop',1,8,1,2,I], ['look','Look around',0,1,.01,.5], ['lookCycles','Glances / loop',1,8,1,1,I],
    ['spin','Halo turns / loop',-4,4,1,0,I], ['irisPos','Iris colour (palette pos)',0,1,.005,.55], ['goldPos','Halo colour (palette pos)',0,1,.005,.15],
    ['boil','Boil (jitter)',0,1,.01,.3], ['boilSteps','Boil steps / loop',1,96,1,36,I],
    ['ink','Ink darkness',0,1,.01,.9], ['colSpan','Colour span',0,1,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  // the scatter and the drawn layouts share only their eyes' movement, the boil and the ink
  hides:p => p.layout < .5 ? ['beat', 'disc', 'rings', 'petals', 'turn', 'wings', 'climb', 'family', 'stack', 'tiles', 'split', 'gaps', 'symScale', 'tilt', 'line', 'tone', 'paper', 'paperShare', 'bare', 'frag', 'fragShare', 'cuts', 'slip', 'splice', 'cut', 'wobble', 'edge', 'shadow', 'swaps', 'swapShare', 'sync', 'land']
    : ['symbols', 'symSet', 'symDensity', 'symFill', 'symSize', 'symJitter', 'flicker', 'flickerSteps', 'panels', 'panelShape', 'placement', 'panelSize', 'pixel', 'panelSteps', 'panelPos',
      'eyes', 'eyeCentre', 'eyeSize', 'rays', 'rayLen', 'spin', 'irisPos', 'goldPos', 'colSpan'].concat(p.layout < 1.5 || p.layout > 3.5 ? ['cut', 'wobble', 'edge', 'shadow'] : [], p.layout < 2.5 || p.layout > 3.5 ? ['stack'] : [],
        p.layout > 3.5 && p.layout < 4.5 ? ['tiles', 'split'] : ['rings', 'petals', 'turn', 'disc'], p.layout < 4.5 ? ['wings', 'climb'] : [],
        p.paper < .5 ? ['paperShare'] : [], p.frag < .5 ? ['fragShare', 'cuts', 'slip', 'splice'] : p.frag < 1.5 ? ['cuts'] : []),
  groups:{layout:'Shape', beat:'Animation', disc:'Shape', rings:'Layout', petals:'Layout', turn:'Animation', wings:'Layout', climb:'Animation', family:'Shape', stack:'Layout', paper:'Shape', paperShare:'Shape', bare:'Shape', frag:'Shape', fragShare:'Shape', cuts:'Shape', slip:'Shape', splice:'Shape', tiles:'Layout', split:'Layout', gaps:'Layout', symScale:'Shape', tilt:'Layout', line:'Shape', tone:'Colour & shading',
    cut:'Shape', wobble:'Shape', edge:'Shape', shadow:'Colour & shading', swaps:'Animation', swapShare:'Animation', sync:'Animation', land:'Animation', symbols:'Shape', symSet:'Shape', symDensity:'Shape', symFill:'Shape', symSize:'Shape', symJitter:'Layout', flicker:'Animation', flickerSteps:'Animation',
    panels:'Shape', panelShape:'Shape', placement:'Layout', panelSize:'Shape', pixel:'Shape', panelSteps:'Animation', panelPos:'Colour & shading',
    eyes:'Shape', eyeCentre:'Shape', eyeSize:'Shape', rays:'Shape', rayLen:'Shape', blink:'Animation', blinkCycles:'Animation', look:'Animation', lookCycles:'Animation', spin:'Animation',
    irisPos:'Colour & shading', goldPos:'Colour & shading', boil:'Animation', boilSteps:'Animation', ink:'Colour & shading', colSpan:'Colour & shading'},
  glsl: SYMBOL_LIB + `
// Collage glyphs: the small parts of a dense digital collage, over an optional transparent
// background, each with its own amount so copies with different presets can be stacked:
//   symbol scatter: tiny eyes, crosshair targets, plus signs, rings, squares and eyeballs in loose rows,
//     some changing each step (flicker);
//   pixel panels: rectangles, crosses, arches or a whole wall of neon pixel-art circuitry (boxes, blocks and traces in 4×4-pixel
//     blocks) that redraw every few steps, or circuit chips (a die with a grid of cells, pins on its edges and short
//     traces off them); scattered, or down a spine: rows of a centre panel and a mirrored pair, smaller toward the ends;
//   radiant eyes: an almond eye (two circles' lens) with iris, pupil and highlight, blinking and
//     glancing, or an eyeball, or nothing (a bare sunburst), in a halo of tapered spikes and a
//     hatched ring.
// Everything boils: jitters to a new spot each step, like stop-motion.
// Or, in place of the scatter, drawn symbols (01a-symbols.js) in pieces of mixed sizes: a square is split in four,
// and some of those again. A mosaic fills the frame edge to edge; stickers are cut shapes with a border and a shadow.
// Scraps are several sheets of stickers, each on its own turned grid, so torn pieces overlap. A piece can be printed
// paper, and can be cut up: its halves, strips, squares or shards slip apart and may each show another symbol.
// A mandala is rings of pieces round one big one, each ring two symbols taking turns, and every other ring turning back.
// A totem is big symbols stacked down the middle, with wings of smaller ones, the same on both sides.
// Each piece swaps for another symbol a whole number of times per loop, at its own moment or all together.
// Seamless: flicker, redraws and boil step a whole number of times per loop; blinks, glances and
// halo turns are whole cycles.
uniform float uKickN, uKickAge;   // audio kicks so far (-1: none), and the seconds since the last
float glSeed;   // this piece's own number, for torn edges
bool glPanelIn(float sh, vec2 q, vec2 hs){       // inside a panel: rectangle, cross, arch (a full wall is a big rectangle)
  if(sh < .5 || sh > 2.5) return abs(q.x) <= hs.x && abs(q.y) <= hs.y;
  if(sh < 1.5) return (abs(q.x) <= hs.x*.32 && abs(q.y) <= hs.y) || (abs(q.y - hs.y*.4) <= hs.y*.14 && abs(q.x) <= hs.x);
  return abs(q.x) <= hs.x && (q.y <= hs.y - hs.x ? q.y >= -hs.y : length(q - vec2(0., hs.y - hs.x)) <= hs.x);
}
vec3 glInk(){ return mix(vec3(.4), vec3(.02), u_ink); }
vec2 glJit(vec3 seed, float st){ return (hash33(vec3(seed.xy + st*1.731, seed.z)).xy - .5)*u_boil; }
// one symbol in a unit cell (u from −.5 to .5): ink, accent and white coverage
vec3 glSym(float k, vec2 u, float s, float aa){
  float w = .055*s, r = length(u);
  float line = 0., acc = 0., wh = 0.;
  if(k < .5){                                     // eye
    float e = length(u/vec2(1., .48)) - .42*s;
    line = 1. - smoothstep(w*.7 - aa, w*.7 + aa, abs(e));
    acc = 1. - smoothstep(.13*s - aa, .13*s + aa, r);
    line = max(line, 1. - smoothstep(.05*s - aa, .05*s + aa, r));
  } else if(k < 1.5){                             // crosshair target
    float ring = 1. - smoothstep(w - aa, w + aa, abs(r - .32*s));
    float cr = max(1. - smoothstep(w*.8 - aa, w*.8 + aa, abs(u.x)), 1. - smoothstep(w*.8 - aa, w*.8 + aa, abs(u.y)))*step(r, .46*s);
    acc = max(ring, cr);
  } else if(k < 2.5){                             // plus
    float b = max(abs(u.x), abs(u.y));
    line = max(1. - smoothstep(w - aa, w + aa, abs(u.x)), 1. - smoothstep(w - aa, w + aa, abs(u.y)))*(1. - smoothstep(.36*s - aa, .36*s + aa, b));
  } else if(k < 3.5){                             // ring
    acc = 1. - smoothstep(w*1.4 - aa, w*1.4 + aa, abs(r - .26*s));
  } else if(k < 4.5){                             // square, outlined
    float b = max(abs(u.x), abs(u.y)) - .24*s;
    acc = 1. - smoothstep(-aa, aa, b);
    line = 1. - smoothstep(w*.6 - aa, w*.6 + aa, abs(b));
  } else {                                        // eyeball: white ball, coloured iris, pupil
    float rb = .36*s; vec2 ui = u - vec2(.05, .03)*s;
    wh = 1. - smoothstep(rb - aa, rb + aa, r);
    acc = 1. - smoothstep(.19*s - aa, .19*s + aa, length(ui));
    line = max(1. - smoothstep(.08*s - aa, .08*s + aa, length(ui)), (1. - smoothstep(w*.5 - aa, w*.5 + aa, abs(r - rb))));
  }
  return vec3(line, acc, wh);
}
vec3 glStop(float i, float off){ return pal((i + .02)/float(uNStops) + off); }   // a flat palette colour by number
// a sticker's outline, about 0.95 across from the middle
float glCut(float k, vec2 v){
  if(k < 1.5) return syBox(v, vec2(.88));
  if(k < 2.5) return length(v) - .94;
  if(k < 3.5) return v.y > .1 ? length(v - vec2(0., .1)) - .82 : syBox(v + vec2(0., .4), vec2(.82, .52));
  if(k < 4.5) return syStar(v, 16., 1.02, .86);
  if(k < 5.5){                                    // torn paper: four uneven sides, each with a rough edge
    float d = syBox(rot(.1*sin(glSeed*40.))*v, vec2(.84, .66 + .16*sin(glSeed*70.)));
    return d + .05*sin(v.x*5. + glSeed*50.)*sin(v.y*4. + glSeed*90.) + .05*(noise1(v.x*13. + v.y*4., glSeed + 1.) + noise1(v.y*13. - v.x*4., glSeed + 2.) - 1.) + .03*(noise1((v.x - v.y)*45., glSeed + 3.) - .5);
  }
  float d = -9.;                                  // a shard: a crooked triangle
  for(int i = 0; i < 3; i++){ float a = float(i)*TAU/3. + glSeed*TAU + .5*sin(glSeed*30. + float(i)*2.); d = max(d, dot(v, vec2(cos(a), sin(a))) - .5); }
  return d;
}
// printed paper over the whole piece v, in the ground's colour g with print in a and b
vec3 glPaper(float k, vec2 v, vec3 g, vec3 a, vec3 b, float s){
  vec3 old = mix(SY_PAPER, g, .16); float w = syLw*.5;
  if(k < 1.5){                                    // newsprint: columns of words under a headline
    float hl = step(.52, v.y), rows = mix(17., 4.6, hl), col = floor((v.x + 1.5)*1.6), cx = fract((v.x + 1.5)*1.6), ry = v.y*rows, row = floor(ry);
    float wx = v.x*mix(11., 5., hl) + row*3.7, word = step(.13 + .3*noise1(floor(wx), row + s*9.), fract(wx));
    float line = syCov((abs(fract(ry) - .5) - mix(.2, .33, hl))/rows)*word*mix(step(.07, cx)*step(cx, .93 - .4*step(.8, hash12(vec2(row, col + s*31.)))), 1., hl);
    vec2 ph = v - vec2(.42, -.1); float pic = syCov(syBox(ph, vec2(.3, .24)));   // a photograph, in dots
    vec3 c = mix(old, syInk, line*.82*(1. - pic));
    return mix(c, mix(old, a, syCov((length(fract(rot(.78)*ph*14.) - .5) - .3 - .5*ph.y)/14.)), pic);
  }
  if(k < 2.5){                                    // sheet music: staves with notes
    float y = v.y*1.7, st = floor(y), f = (fract(y) - .5)/1.7, line = syCov(abs(mod(f + .0275, .055) - .0275) - w)*step(abs(f), .13);
    float x = v.x*5.5 + st*.37, i = floor(x); vec2 n = vec2((fract(x) - .4)/5.5, f - (floor(hash12(vec2(i + s*17., st))*7.) - 3.)*.0275);
    float note = min(syOval(rot(.4)*n, vec2(.042, .03)), sySeg(n, vec2(.035, 0.), vec2(.035, .17)) - w*1.5);
    return mix(old, syInk, max(line*.75, syCov(note)*step(hash12(vec2(i, st + s*23.)), .8)));
  }
  if(k < 3.5){                                    // graph paper
    vec2 q = abs(fract(v*7.) - .5)/7., Q = abs(fract(v*1.4) - .5)/1.4;
    return mix(mix(old, a, .55*syCov(min(q.x, q.y) - w*.5)), a, syCov(min(Q.x, Q.y) - w*1.2));
  }
  if(k < 4.5){                                    // a map: land, water and height lines
    vec2 q = v*1.7 + s*20.; float h = sin(q.x + 1.3*sin(q.y*.9)) + sin(q.y*1.4 + 1.1*sin(q.x*1.2)), e = h*4.;
    vec3 c = h < -.5 ? mix(SY_PAPER, b, .7) : mix(SY_PAPER, g, .45);
    c = mix(c, a, .7*syCov((abs(fract(e) - .5)/4. - w)*.5)*step(-.5, h)); return mix(c, syInk, syCov((abs(h + .5) - w*2.)*.5));
  }
  if(k < 5.5) return mix(g, a, syCov((abs(fract((v.x + v.y)*2.6) - .5) - .25)/3.7));
  if(k < 6.5){ vec2 q = sin(v*PI*2.5); return mix(g, a, clamp(.5 + q.x*q.y/(PI*2.5*syPx*max(length(cos(v*PI*2.5)*q.yx), .1)), 0., 1.)); }
  if(k < 7.5){                                    // a barcode
    float x = v.x*17., bar = syCov((abs(fract(x) - .5) - .08 - .4*hash12(vec2(floor(x), s*29.)))/17.)*step(-.62, v.y)*step(.12, hash12(vec2(floor(x), s*37.)));
    vec2 q = vec2(fract(v.x*7.) - .5, (v.y + .76)*7.); float dig = step(max(abs(q.x)*1.3, abs(q.y)*.8), .4)*step(.4, hash12(floor(vec2(v.x*28., v.y*24.)) + s*11.));
    return mix(SY_PAPER, syInk, max(bar, dig*step(v.y, -.62)));
  }
  float n = 4.; vec2 q = rot(.5)*v*n; return mix(g, a, syCov((length(fract(q) - .5) - .28 - .24*sin(v.y*1.6 + s*6.))/n));
}
// cut the piece at v into fragments (halves, strips, squares or shards): moves v to where its fragment came from, gives
// the distance to the fragment's own edge in fd, and returns the fragment's number
float glFrag(float k, inout vec2 v, float s, float n, float slip, out float fd){
  float a = hash12(vec2(s*91., 3.))*TAU;
  if(k < 1.5){                                    // two halves, slid along the cut and pulled apart
    a = floor(a*8./TAU + .5)*TAU/8. + .3*(hash12(vec2(s*53., 9.)) - .5); vec2 nn = vec2(cos(a), sin(a)); float o = .2*(hash12(vec2(s*37., 5.)) - .5), h = dot(v, nn) > o ? 1. : -1.;
    v -= h*slip*(.05*nn + .3*vec2(-nn.y, nn.x)); fd = -h*(dot(v, nn) - o); return h*.5 + .5;
  }
  if(k < 2.5){                                    // strips, each slid its own way
    mat2 m = rot(floor(a*4./TAU)*PI*.25); vec2 q = m*v; float y = (q.y + 1.2)*n/2.4, i = floor(y);
    q.x -= slip*(mod(i, 2.)*2. - 1.)*(.12 + .4*hash12(vec2(i, s*47.))); fd = (abs(fract(y) - .5) - .5)*2.4/n + .025*slip; v = q*m; return i;
  }
  if(k < 3.5){                                    // squares, some swapped for one nearer the middle, where the symbol is, and turned
    n = ceil(n*.6); float c = 2./n; vec2 i = floor((v + 1.)/c), l = v + 1. - (i + .5)*c; float id = i.x + i.y*n; vec3 h = hash33(vec3(i, s*61.));
    fd = max(abs(l.x), abs(l.y)) - c*.5 + .02*slip;
    if(h.x < slip && max(abs(v.x), abs(v.y)) < 1.){ float t = floor(h.y*4.); l = t < 1. ? l : t < 2. ? vec2(-l.y, l.x) : t < 3. ? -l : vec2(l.y, -l.x); vec3 g = hash33(vec3(i + 40., s*67.)); v = clamp((floor(g.xy*n) + .5)*c - 1., vec2(c*.5 - .72), vec2(.72 - c*.5)) + l; }
    return id;
  }
  // shards round a point off the middle, flung outward
  vec2 o = .3*(hash33(vec3(s*71., 2., 7.)).xy - .5), q = v - o; float t = atan(q.y, q.x) + a, w = t + .45*sin(t*2.) + TAU, i = mod(floor(w/TAU*n), n), mid = (i + .5)/n*TAU, th = mid;
  for(int j = 0; j < 4; j++) th = mid - .45*sin(th*2.);
  vec3 h = hash33(vec3(i, s*83., 4.)); vec2 e = vec2(cos(th - a), sin(th - a)); q = rot(slip*.5*(h.y - .5))*(q - e*slip*(.05 + .22*h.x));
  t = atan(q.y, q.x) + a; w = t + .45*sin(t*2.); fd = (abs(mod(w - mid + PI, TAU) - PI) - PI/n)*length(q)/(1. + .9*max(cos(t*2.), -.5)); fd = max(fd, -length(q)); v = q + o; return i;
}
// one sheet of pieces, painted onto syCol; sheet 0 is all there is in a mosaic or stickers
void glPieces(vec2 p, float px, float asp, float off, float bst, float sheet){
  float lay = floor(u_layout + .5); bool stick = lay > 1.5 && lay < 3.5, scrap = lay > 2.5 && stick;
  if(scrap){ vec3 o = hash33(vec3(sheet, 6.1, 2.7)); p = rot(o.z*TAU)*p + (o.xy - .5)*2.; }
  float s = 2.*min(asp, 1.)/floor(u_tiles + .5), lv = 0., seam, R; vec2 q, id, l;
  if(lay > 3.5 && lay < 4.5){                     // a mandala: which ring, then which piece round it
    float b = min(asp, 1.)/(floor(u_rings + .5) + 1.3), r = length(p), c0 = 1.3*b, j = floor((r - c0)/b); if(u_disc > .5 && j > floor(u_rings + .5) - .5) return;
    if(r < c0){ l = p; R = c0*.86; id = vec2(-7., 3.); seam = c0 - r; }
    else {
      float P = 2.*floor(floor(u_petals + .5)*.5 + .5), m = P*max(1., floor(TAU*(j + 1.8)/P + .35)), a = atan(p.x, p.y)*m/TAU + uPhase*2.*floor(u_turn + .5)*(mod(j, 2.) < .5 ? 1. : -1.), k = floor(a + .5), da = (a - k)*TAU/m;
      l = vec2(sin(da), cos(da))*r - vec2(0., c0 + (j + .5)*b); R = min(b*.5, (c0 + (j + .5)*b)*PI/m*1.02); id = vec2(j, mod(k, 2.) + 20.); seam = min(min(r - c0 - j*b, c0 + (j + 1.)*b - r), r*sin(max(PI/m - abs(da), 0.)));
    }
  } else if(lay > 4.5){                           // a totem: rows of one big square, with half-size ones out to each side
    float cl = floor(u_climb + .5), y = p.y + 1. - uPhase*cl*s, row = floor(y/s), nr = cl == 0. ? row : mod(row, abs(cl)); vec2 a = vec2(abs(p.x), y - row*s);
    float far = asp + .01, wing = s*.5 + s*.5*floor(min(u_wings*(.35 + .65*hash12(vec2(nr, 77.)))*mix(1., 2.9, smoothstep(.7, 1., u_wings)), 1.)*(far - s*.5)/(s*.5) + .5 + .49*step(.99, u_wings));
    if(a.x < s*.5){ l = vec2(p.x, a.y - s*.5); id = vec2(-3., nr + 50.); }
    else {
      if(a.x > wing) return;
      a.x -= s*.5; s *= .5; id = floor(a/s); lv = 1.;
      if(hash12(id*1.7 + nr*13.1) < u_split*.6){ s *= .5; id = floor(a/s); lv = 2.; }
      l = a - (id + .5)*s; id += vec2(lv*31., nr*8. + 90.);
    }
    R = s*.5; seam = R - max(abs(l.x), abs(l.y));
  } else {                                        // a grid centred on the frame, its squares split up to three times
    q = p + s*.5*ceil(2.*vec2(asp, 1.)/s - .001); id = floor(q/s);
    for(int i = 0; i < 3; i++){
      if(hash12(id*1.7 + lv*13.1) >= u_split*(1. - .18*lv)) break;
      s *= .5; id = floor(q/s); lv += 1.;
    }
    l = q - (id + .5)*s; R = s*.5*(stick ? .92 : 1.); id += lv*31. + sheet*57.; seam = s*.5 - max(abs(l.x), abs(l.y));
  }
  if(hash12(id*2.3 + 5.) < u_gaps) return;
  // which symbol and colours: a new pick each swap
  float n = floor(u_swaps + .5), w = hash12(id + 3.7), x = uPhase*n + w*(1. - u_sync), st = 0., since = 1.;
  if(hash12(id + 8.1) < u_swapShare){
    if(u_beat > .5 && uKickN >= 0.){               // on the beat: all together, or each piece on its own beat of four
      float every = u_sync > .5 ? 1. : 4., b = uKickN + (u_sync > .5 ? 0. : floor(w*4.)); st = mod(floor(b/every), 64.); since = mod(b, every) < .5 ? clamp(uKickAge*1.6, 0., 1.) : 1.;
    } else if(n > .5){ st = mod(floor(x), n); since = fract(x); }
  }
  vec3 z = hash33(vec3(id, st*7.7 + 1.)), y = hash33(vec3(id + 4.4, st*3.7 + 2.));
  // cut up, or on printed paper
  float N = float(uNStops), fk = floor(u_frag + .5), pk = floor(u_paper + .5), fd = -9., pick = y.z; vec3 e = hash33(vec3(id + 9.2, st*5.3 + 3.)), e2 = hash33(vec3(id + 2.6, st*9.1 + 5.)); glSeed = e.z;
  bool cutUp = fk > .5 && e.x < u_fragShare;
  vec2 jit = glJit(vec3(id, 3.), bst), u = rot(scrap ? e2.z*TAU : 0.)*rot(u_tilt*(y.x - .5) + jit.x*.12)*l/R + jit*.05;
  if(scrap) u *= 1.12;
  if(cutUp){
    if(fk > 4.5) fk = 1. + floor(e.y*4.);
    if(stick) u *= 1. + .3*u_slip;
    float fi = glFrag(fk, u, e.z, floor(u_cuts + .5), u_slip, fd); vec3 h = hash33(vec3(id + fi*3.1, st + 70.));
    if(h.x < u_splice*(fk > 2.5 && fk < 3.5 ? .5 : 1.)){ pick = h.y; z = fract(z + h); }   // this one is from another piece
  }
  pk = pk > .5 && e2.x < u_paperShare ? pk > 8.5 ? 1. + floor(e2.y*8.) : pk : 0.;
  float g = floor(z.x*N), ia = g + 1. + floor(z.y*(N - 1.)), ib = g + 1. + mod(ia - g + floor(z.z*max(N - 2., 1.)), max(N - 1., 1.));
  float ic = ia + ib - g; if(mod(ic - g, N) < .5) ic = ib;   // no colour matches the ground
  vec3 ground = glStop(g, off), ca = glStop(ia, off), cb = glStop(ib, off), cc = glStop(ic, off);
  syPx = px*.75/R; syLw = max(SY_LW*u_line, syPx*.6);
  vec2 d = u; vec4 was = syCol; float edge = -9., rim = .07;
  if(stick){
    float k = floor(u_cut + .5); if(k < .5) k = scrap ? y.y < .55 ? 5. : y.y < .8 ? 6. : 1. + floor(y.y*50. - 40.)*.2 : 1. + floor(y.y*4.);
    if(k > 4.5) rim = .02 + .12*noise1(u.x*9. + u.y*7., glSeed + 5.);   // torn paper shows an uneven white edge
    float wob = u_wobble*(.024*sin(u.x*23. + z.x*9.) + .02*sin(u.y*31. + z.y*9.));
    syCol = bgOver(syCol, vec3(0.), .62*u_shadow*smoothstep(.07, -.05, max(glCut(k, u - vec2(.05, -.07)) + wob, fd)));
    edge = glCut(k, u) + wob; if(cutUp) edge = max(edge, fd + rim*u_edge); syFill(edge - rim*u_edge, SY_PAPER); was = syCol; syFill(edge, ground);
    d = u*1.42; if(k > 2.5 && k < 3.5) d.y += .1;
  } else {
    if(cutUp){ syFill(-9., mix(ground, syInk, .8)); syFill(fd, SY_PAPER); edge = fd + .025; was = syCol; }
    syFill(edge, ground); d = u*1.17;
  }
  if(pk > .5) syFill(edge, glPaper(pk, u, ground, ca, cb, e.z));
  float dots = length(fract(rot(.78)*u*8.) - .5) - .48*u_tone*smoothstep(1., -1.1, u.y);
  syCol = bgOver(syCol, mix(ground, cb, .5), clamp(.5 - dots/(8.*syPx), 0., 1.)*step(.01, u_tone)*step(pk, .5));
  bool clip = cutUp || scrap || (stick && floor(u_cut + .5) > 4.5);
  vec4 sheetCol = was; if(stick) syCol = mix(was, syCol, syCov(edge));
  // the symbol, landing with a bounce after a swap
  float grow = u_symScale*(1. + u_land*.7*exp(-since*9.)*cos(since*26.)*smoothstep(1., .9, since));
  d /= grow; syPx /= grow; syPx *= stick ? 1.42 : 1.17; syLw = max(SY_LW*u_line, syPx*.6);
  float f = floor(u_family + .5); vec2 run = ${SYMBOL_FAMILIES.map(([, from, many], i) => `f < ${i}.5 ? vec2(${from}., ${many}.)`).join(' : ')} : vec2(0., 24.);
  float lid = 1. - u_blink*pow(max(0., cos(T*floor(u_blinkCycles + .5) + z.x*TAU)), 60.), lc = T*floor(u_lookCycles + .5);
  if(max(abs(d.x), abs(d.y)) < 1.15 && e2.z >= u_bare) syDraw(int(run.x + min(floor(pick*run.y), run.y - 1.)), d, ca, cb, cc, lid, u_look*vec2(cos(lc + z.y*TAU), sin(2.*lc + z.z*TAU)));
  if(clip){ syPx = px*.75/R; syCol = mix(sheetCol, syCol, syCov(edge)); }   // a cut symbol ends where its paper does
  if(!stick){ syPx = px*.75; syFill(seam - .006*u_line, syInk); }   // the line between tiles
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  if(floor(u_layout + .5) > .5){
    syCol = vec4(background(gl_FragCoord.xy/uRes), 1.); syInk = glInk();
    for(int i = LOOP0; i < 6; i++){ if(i > 0 && (u_layout < 2.5 || u_layout > 3.5 || float(i) >= floor(u_stack + .5))) break; glPieces(p, px, asp, off, floor(uPhase*floor(u_boilSteps + .5)), float(i)); }
    return bgDone(syCol);
  }
  float bst = floor(uPhase*floor(u_boilSteps + .5));
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 ink = glInk();
  // pixel panels (at the back): rectangles, crosses, arches, or one wall filling the frame
  float psh = floor(u_panelShape + .5), wall = psh > 2.5 && psh < 3.5 ? 1. : 0., chip = step(3.5, psh);
  float NP = wall > .5 ? 1. : floor(u_panels + .5), pst = floor(uPhase*floor(u_panelSteps + .5));
  float spine = wall < .5 && floor(u_placement + .5) > .5 ? 1. : 0., rows = ceil(NP*.5);
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= NP) break;
    vec3 h = hash33(vec3(fi, 3.1, 7.7));
    vec2 c, hs, q;
    if(spine > .5){
      // spine: row r holds a centre panel (even i) and a mirrored pair beside it (odd i), top to bottom,
      // smaller toward the ends; the boil only moves them up and down, so the pairs stay mirrored
      float r = floor(fi*.5), yr = rows > 1. ? 1. - 2.*(r + .5)/rows : 0.;
      vec2 hc = u_panelSize*(1. - .45*abs(yr))*vec2(.6, .5);
      c = vec2(0., yr*.84 + glJit(vec3(fi, 1., 2.), bst).y*.02);
      if(mod(fi, 2.) < .5){ hs = hc; q = p - c; }
      else { hs = hc*.6; c.x = hc.x + hs.x + .03; q = vec2(abs(p.x), p.y) - c; }
    } else {
      c = wall > .5 ? vec2(0.) : (h.xy*2. - 1.)*vec2(asp*.85, .85) + glJit(vec3(fi, 1., 2.), bst)*.02;
      if(chip > .5){   // scattered chips sit on a jittered grid across the frame (the panel seeds alone line up for many panels)
        float gc = max(1., floor(sqrt(NP*asp) + .5)), gr = ceil(NP/gc);
        vec2 cell = vec2(2.*asp/gc, 2./gr), gi = vec2(mod(fi, gc), floor(fi/gc));
        c = vec2(-asp, 1.) + vec2(gi.x + .5, -(gi.y + .5))*cell + (hash33(vec3(fi, 8.3, 2.9)).xy - .5)*cell*.35 + glJit(vec3(fi, 1., 2.), bst)*.02;
      }
      hs = wall > .5 ? vec2(asp, 1.)*1.01 : chip > .5 ? vec2(.55 + .45*h.z, .55 + .45*fract(h.z*7.31))*u_panelSize*.7   // chips: squarish
         : vec2(.35 + .45*h.z, 1.)*u_panelSize*vec2(psh > .5 && psh < 1.5 ? 1. : .7, 1.);
      q = p - c;
    }
    if(!glPanelIn(psh, q, hs)) continue;
    vec2 g = floor((q + hs)/u_pixel), G = floor(2.*hs/u_pixel);
    if(chip > .5){
      // a chip: a ring of traces (3 pixels) and pins (2) round a die with an inked edge and a grid of
      // 2×2-pixel cells; the die, its lit cells and the trace lengths change every redraw
      float TP = 5., ex = min(g.x, G.x - 1. - g.x), ey = min(g.y, G.y - 1. - g.y);
      if(ex < TP || ey < TP){
        if(ex < TP && ey < TP) continue;                               // the corners stay clear
        bool lr = ex < TP;
        float k = (lr ? g.y : g.x) - TP, span = (lr ? G.y : G.x) - 2.*TP, dd = TP - 1. - (lr ? ex : ey);   // slot along the edge; depth out from the die
        float kc = abs(k - (span - 1.)*.5);                            // counted out from the edge's centre, so the chip is symmetric
        if(mod(floor(kc), 2.) < .5 || kc > (span - 1.)*.5 - 1.) continue;   // a pin every other pixel, clear of the die's corners
        float side = lr ? step(span*.5, k) : 2. + step(G.y*.5, g.y);   // left and right edges share their traces (a mirror image)
        float tl = floor(hash13(vec3(floor(kc) + side*97., fi, pst + 5.))*4.);   // this pin's trace: 0 to 3 pixels
        if(dd < 2.) col = vec4(mix(vec3(.78), pal(off + u_panelPos + .25), .2), 0.);                 // a pin
        else if(dd - 2. < tl) col = vec4(pal(off + u_panelPos + .3 + h.y*.3*u_colSpan), 0.);        // its trace
        continue;
      }
      vec2 dg = g - TP, DG = G - 2.*TP;
      vec3 die = pal(off + u_panelPos + hash13(vec3(fi, pst, 41.))*.5*u_colSpan)*.45;
      if(dg.x < 1. || dg.y < 1. || dg.x > DG.x - 2. || dg.y > DG.y - 2.){ col = vec4(ink, 0.); continue; }   // the die's edge
      vec2 ig = dg - 1.; ig.x = min(ig.x, DG.x - 3. - ig.x);            // the cell grid mirrored about the die's centre line
      vec2 cl = floor(ig/3.), w = mod(ig, 3.);
      vec3 hc = hash33(vec3(cl + fi*17., pst + 23.));
      col = vec4(w.x > 1.5 || w.y > 1.5 ? die : hc.x < .55 ? pal(off + u_panelPos + .5 + hc.y*.5*u_colSpan) : die*1.6, 0.);
      continue;
    }
    vec3 pc = pal(off + u_panelPos + .5 + h.x*.2*u_colSpan)*.5;
    vec2 bc = floor(g/4.), bl = mod(g, 4.);
    vec3 hb = hash33(vec3(bc + fi*31., pst + 11.));
    float ty = floor(hb.x*5.), lit = 0.;
    if(ty < .5) lit = (bl.x < .5 || bl.y < .5 || bl.x > 2.5 || bl.y > 2.5) ? 1. : 0.;           // outlined box
    else if(ty < 1.5) lit = (bl.x > .5 && bl.x < 2.5 && bl.y > .5 && bl.y < 2.5) ? 0. : 1.;     // block with a hole
    else if(ty < 2.5) lit = abs(bl.y - 1.) < .5 ? 1. : 0.;                                      // trace across
    else if(ty < 3.5) lit = abs(bl.x - 1.) < .5 ? 1. : 0.;                                      // trace down
    if(lit > .5) pc = pal(off + u_panelPos + hb.y*.5*u_colSpan);
    vec2 ps = vec2(u_pixel, 0.);
    if(wall < .5 && (!glPanelIn(psh, q + ps.xy, hs) || !glPanelIn(psh, q - ps.xy, hs) || !glPanelIn(psh, q + ps.yx, hs) || !glPanelIn(psh, q - ps.yx, hs))) pc = ink;   // the panel's border
    col = vec4(pc, 0.);
  }
  // radiant eyes
  float NE = floor(u_eyes + .5), n = floor(u_rays + .5);
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= NE) break;
    vec3 h = hash33(vec3(fi, 9.3, 1.7));
    float R = u_eyeSize*(.7 + .6*h.z);
    vec2 c = (NE < 1.5 ? vec2(0.) : (h.xy*2. - 1.)*vec2(asp*.8, .8)) + glJit(vec3(fi, 5., 6.), bst)*R*.12;   // a lone one sits in the middle
    vec2 q = p - c; float r = length(q);
    if(r > R*(1.05 + u_rayLen)) continue;
    vec3 gold = pal(off + u_goldPos + h.x*.1*u_colSpan);
    // halo: tapered spikes, alternately ink and gold
    float a = atan(q.y, q.x) + T*floor(u_spin + .5), j = floor(a/TAU*n + .5), jj = mod(j, n), hj = hash11(jj + fi*13.1);
    float r0 = R*.9, r1 = R*(1. + u_rayLen*(.35 + .65*hj)), t = (r - r0)/(r1 - r0);
    float da = (a - j*TAU/n)*r, wd = R*.05*(1. - t);
    if(t > 0. && t < 1.) col = bgOver(col, mod(jj, 2.) < .5 ? ink : gold, 1. - smoothstep(wd - px, wd + px, abs(da)));
    // hatched ring
    if(r > R*.76 && r < R*.92){
      float hl = abs(fract(a*n*2./TAU) - .5)*r*TAU/(n*2.);
      col = vec4(mix(gold, ink, 1. - smoothstep(R*.006, R*.006 + px, hl)), 0.);
      col = bgOver(col, ink, 1. - smoothstep(R*.012, R*.012 + px, min(abs(r - R*.76), abs(r - R*.92))));
    }
    float ec = floor(u_eyeCentre + .5);
    if(ec > 1.5) continue;                        // a sunburst with no eye
    if(ec > .5){                                  // an eyeball
      float lc = floor(u_lookCycles + .5);
      vec2 lo = u_look*.2*R*vec2(cos(T*lc + h.y*TAU), .5*sin(2.*T*lc + h.z*TAU));
      float ri = length(q - lo), rb = .7*R;
      vec3 e = vec3(.95, .94, .92);
      e = mix(e, pal(off + u_irisPos + h.y*.15*u_colSpan), 1. - smoothstep(.34*R - px, .34*R + px, ri));
      e = mix(e, ink, 1. - smoothstep(.13*R - px, .13*R + px, ri));
      e = mix(e, vec3(1.), 1. - smoothstep(.05*R - px, .05*R + px, length(q - lo - vec2(-.1*R, .1*R))));
      col = bgOver(col, e, 1. - smoothstep(rb - px, rb + px, r));
      col = bgOver(col, ink, 1. - smoothstep(R*.02 - px, R*.02 + px, abs(r - rb)));
      continue;
    }
    // the eye: a lens of two circles, opening and closing
    float lid = 1. - u_blink*pow(max(0., cos(T*floor(u_blinkCycles + .5) + h.x*TAU)), 60.);
    float A = .66*R, B = max(.32*R*lid, .015*R), kk = (A*A - B*B)/(2.*B), rr = B + kk;
    float d = max(length(q - vec2(0., -kk)), length(q - vec2(0., kk))) - rr;
    if(d < R*.04){
      float lc = floor(u_lookCycles + .5);
      vec2 lo = u_look*.22*R*vec2(cos(T*lc + h.y*TAU), .5*sin(2.*T*lc + h.z*TAU));
      float ri = length(q - lo);
      vec3 e = vec3(.95, .94, .92);
      e = mix(e, pal(off + u_irisPos + h.y*.15*u_colSpan), 1. - smoothstep(.26*R - px, .26*R + px, ri));
      e = mix(e, ink, (1. - smoothstep(.26*R - px, .26*R + px, ri))*smoothstep(.18*R, .26*R, ri)*.6);
      e = mix(e, ink, 1. - smoothstep(.1*R - px, .1*R + px, ri));
      e = mix(e, vec3(1.), 1. - smoothstep(.035*R - px, .035*R + px, length(q - lo - vec2(-.08*R, .08*R))));
      float inside = 1. - smoothstep(-px, px, d);
      col = bgOver(col, e, inside);
      col = bgOver(col, ink, 1. - smoothstep(R*(.022 + .03*step(0., q.y)) - px, R*(.022 + .03*step(0., q.y)) + px, abs(d)));
    }
  }
  // symbol scatter (in front)
  if(u_symbols > 0.){
    float ny = u_symDensity, nx = max(1., floor(ny*asp + .5)), cs = 2./ny;
    vec2 u = (p + vec2(asp, 1.))/cs, ci = floor(u);
    float fst = floor(uPhase*floor(u_flickerSteps + .5));
    for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
      vec2 c = ci + vec2(float(i), float(j));
      float sd = hash13(vec3(c, fst + 3.)) < u_flicker ? fst + 1. : 0.;   // this step's flickering cells re-roll
      vec3 h = hash33(vec3(c, sd + 17.));
      if(h.z > u_symFill) continue;
      vec3 h2 = hash33(vec3(c + 5.3, sd + 2.));
      vec2 cp = c + .5 + (h2.xy - .5)*.7*u_symJitter + glJit(vec3(c, 4.), bst)*.15;
      vec2 lu = u - cp;
      if(max(abs(lu.x), abs(lu.y)) > .5) continue;
      float set = floor(u_symSet + .5);
      float k = set < .5 ? floor(h.x*6.) : set < 1.5 ? 0. : set < 2.5 ? 1. : set < 3.5 ? 2. + step(.5, h.x) : set < 4.5 ? 4. : 5.;
      vec3 cov = glSym(k, lu, u_symSize*(.7 + .5*h2.z), px/cs);
      col = bgOver(col, vec3(.96, .95, .93), cov.z*u_symbols);
      col = bgOver(col, pal(off + h.y*u_colSpan), cov.y*u_symbols);
      col = bgOver(col, ink, cov.x*u_symbols);
    }
  }
  return bgDone(col);
}`
},
beadCoils: {
  name:'Bead coils', kind:'2d', bg:true,
  params:[
    ['coils','Coils',1,6,1,3,I], ['path','Path: S-curves · loops · spirals · mixed',0,3,1,0,I],
    ['tight','Coil tightness (waves · loops · turns)',.25,6,.05,1.25], ['amp','Wave height · spiral reach',0,.9,.01,.35], ['loopSize','Loop size',.02,.5,.005,.28],
    ['spread','Coil spread',0,1,.01,.65], ['angle','Angle spread',0,1,.01,.2],
    ['beads','Beads per coil (spacing)',8,96,1,64,I], ['beadSize','Bead size',.005,.12,.001,.04],
    ['style','Beads: beads · eyelets · beads & eyelets · chain links',0,3,1,0,I], ['hole','Eyelet hole',.1,.85,.01,.45],
    ['sizeVar','Size wave',0,1,.01,.25], ['sizeWaves','Size waves along a coil',0,8,.1,2], ['pulse','Size wave cycles / loop',-8,8,1,1,I],
    ['taper','Taper at the ends',0,.5,.01,.12], ['tube','Tube thickness (0 = none)',0,1.5,.01,.45], ['tubePos','Tube colour (palette pos)',0,1,.005,.5],
    ['crawl','Crawl (bead pairs / loop)',-12,12,1,2,I],
    ['sway','Sway',0,.3,.005,.05], ['swayWaves','Sway waves along a coil',0,6,.1,1.5], ['swayCycles','Sway cycles / loop',-6,6,1,1,I],
    ['spin','Turns / loop',-4,4,1,0,I],
    ['bands','Rainbow bands',0,6,1,3,I], ['bandWidth','Band width',.04,.4,.005,.13], ['bandStep','Band colour step',-.5,.5,.005,.14],
    ['colMode','Colour: along the coil · alternating · per coil',0,2,1,0,I],
    ['outline','Ink outline',0,1,.01,.5], ['shine','Shine',0,1,.01,.45],
    ['boil','Boil (jitter)',0,1,.01,0], ['boilSteps','Boil steps / loop',1,96,1,24,I],
    ['ink','Ink darkness',0,1,.01,.9], ['colSpan','Colour span',0,1,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{coils:'Layout', path:'Shape', tight:'Shape', amp:'Shape', loopSize:'Shape', spread:'Layout', angle:'Layout',
    beads:'Shape', beadSize:'Shape', style:'Shape', hole:'Shape', sizeVar:'Shape', sizeWaves:'Shape', pulse:'Animation', taper:'Shape',
    tube:'Shape', tubePos:'Colour & shading', crawl:'Animation', sway:'Animation', swayWaves:'Animation', swayCycles:'Animation', spin:'Animation',
    bands:'Colour & shading', bandWidth:'Colour & shading', bandStep:'Colour & shading', colMode:'Colour & shading',
    outline:'Colour & shading', shine:'Colour & shading', boil:'Animation', boilSteps:'Animation', ink:'Colour & shading', colSpan:'Colour & shading'},
  glsl: `
// Bead coils: serpentine tubes made of chains of beads, eyelets or chain links, coiling and
// looping across the frame (S-curves, prolate-trochoid loops, or spiral arms around the centre).
// Each bead is banded at its edges in palette colours (rainbow bands), outlined in ink and shaded
// like a glossy bead; an optional tube (the thread) runs through them.
// Beads sit at even steps of the path parameter; they crawl along it by whole bead pairs per loop,
// so at the loop point every bead is where another was (and pairs keep the beads/eyelets and links
// alternating). The coils sway in a wave travelling along them, whole cycles per loop; size waves,
// turns and colour flow are whole cycles too, and boil steps a whole number of times per loop.
// Drawn back to front: coil by coil, bead by bead, so a coil that loops over itself overlaps
// in order. Each bead is drawn one step late, once the next tube segment is down, so the
// thread passes under it.
vec3 bcInk(){ return mix(vec3(.4), vec3(.02), u_ink); }
float bcType(vec3 h){ float pt = floor(u_path + .5); return pt > 2.5 ? floor(h.z*2.999) : pt; }
float bcLen(float asp){ return 1.12*asp + .6*u_angle + (abs(floor(u_spin + .5)) > .5 ? .6 : 0.); }   // half the length of a wave or loop coil
vec2 bcPath(float ty, vec3 h, float fi, float NC, float u, float asp){
  float L = bcLen(asp);
  float y0 = u_spread*(((fi + .5)/NC)*2. - 1.)*.85 + (h.z - .5)*.25*u_spread;
  vec2 P;
  if(ty > 1.5){                                   // a spiral arm: r grows with sqrt(u), so beads stay roughly evenly spaced
    float s = sqrt(max(u, 0.)), th = TAU*u_tight*s + TAU*fi/NC + h.x;
    return (.3 + 1.6*u_amp)*s*vec2(cos(th), sin(th));
  }
  if(ty < .5) P = vec2(mix(-L, L, u), u_amp*sin(TAU*u_tight*u + h.x*TAU));
  else {                                          // loops: a prolate trochoid (it loops once loopSize × its turn rate beats the forward speed)
    // its speed swings between |A − B| (round the loop's tip) and A + B; stepping the angle by
    // φ + κ sin φ with κ = min/max of A and B evens that out, so beads don't bunch in the loops
    float w = TAU*u_tight*4., A = 2.*L/w, B = u_loopSize, ka = min(min(A, B)/max(A, B), .9);
    float ph = w*u + h.x*TAU, th = ph + ka*sin(ph), uu = u + ka*sin(ph)/w;
    P = vec2(mix(-L, L, uu) - B*sin(th), B*cos(th) + u_amp*.5*sin(PI*u + h.y*TAU));
  }
  if(mod(fi, 2.) > .5) P.x = -P.x;                // odd coils run the other way
  return rot((h.y - .5)*PI*u_angle)*P + vec2(0., y0);
}
// a point on coil fi at path position u, swaying and turning (everything but the boil)
vec2 bcCentre(float ty, vec3 h, float fi, float NC, float u, float asp, mat2 spin){
  float w = TAU*u_swayWaves*u - T*floor(u_swayCycles + .5) + h.z*TAU;
  return spin*(bcPath(ty, h, fi, NC, u, asp) + u_sway*vec2(.5*sin(w + 1.7), cos(w)));
}
// bead k of coil fi: its centre (returned), radius, path position and its own number
vec2 bcBead(float ty, vec3 h, float fi, float NC, float fk, float fc, float fl, float N, float tw, float asp, float bst, mat2 spin,
            out float R, out float u, out float m){
  u = (fk + fc)/N; m = fk - fl;                   // m: the bead's own number, the same for it all the way along
  float uc = clamp(u, 0., 1.), env = smoothstep(0., tw, uc)*smoothstep(0., tw, 1. - uc);
  R = u_beadSize*(1. + u_sizeVar*sin(TAU*u_sizeWaves*u - T*floor(u_pulse + .5) + h.y*TAU))*env;
  vec2 P = bcCentre(ty, h, fi, NC, u, asp, spin);
  if(u_boil > 0.) P += spin*((hash33(vec3(fi*7. + 1., m, bst)).xy - .5)*u_boil*u_beadSize*.8);
  return P;
}
// how far a coil's points can be from the point at u0 when u is within du of it (from the path's top speed,
// so no bead or tube in a stretch of the coil is ever further than this from the stretch's middle)
float bcReach(float ty, float asp, float u0, float du){
  float sw = u_sway*TAU*u_swayWaves*1.12;          // the sway's top speed: |d/du (.5 sin, cos)| <= 1.12
  if(ty > 1.5){                                   // spirals: r = k sqrt(u), so bound the distance in s = sqrt(u)
    float sa = sqrt(max(u0 - du, 0.)), sb = sqrt(max(u0 + du, 0.)), sm = sqrt(max(u0, 0.)), tb = TAU*u_tight*sb;
    return (.3 + 1.6*u_amp)*sqrt(1. + tb*tb)*max(sm - sa, sb - sm) + sw*du;
  }
  float L = bcLen(asp), v;
  if(ty < .5) v = length(vec2(2.*L, u_amp*TAU*u_tight));
  else {
    float w = TAU*u_tight*4., A = 2.*L/w, B = u_loopSize, ka = min(min(A, B)/max(A, B), .9);
    v = length(vec2((2.*L + B*w)*(1. + ka), B*w*(1. + ka) + u_amp*.5*PI));
  }
  return (v + sw)*du;
}
// a bead's shape around its centre: signed distance, outward gradient, half-thickness
vec4 bcShape(float st, float m, vec2 q, vec2 t, float R){
  float r = max(length(q), 1e-6), odd = mod(m, 2.);
  if(st < .5 || (st > 1.5 && st < 2.5 && odd < .5)) return vec4(r - R, q/r, R);                  // bead
  if(st < 2.5){                                                                                   // eyelet
    float Rm = R*(1. + u_hole)*.5, w = R*(1. - u_hole)*.5, sg = r > Rm ? 1. : -1.;
    return vec4(abs(r - Rm) - w, sg*q/r, w);
  }
  vec2 n = vec2(-t.y, t.x), lq = vec2(dot(q, t), dot(q, n));                                      // chain links
  if(odd < .5){                                   // a link seen face on: an oval ring along the path
    float a = .45*R, b = .55*R, w = .2*R;
    vec2 v = lq - vec2(clamp(lq.x, -a, a), 0.); float lv = max(length(v), 1e-6), sd = lv - b, sg = sd + w > 0. ? 1. : -1.;
    vec2 g = sg*v/lv; return vec4(abs(sd + w) - w, g.x*t + g.y*n, w);
  }
  float a = .95*R, w = .2*R;                      // a link seen edge on: a bar
  vec2 v = lq - vec2(clamp(lq.x, -a, a), 0.); float lv = max(length(v), 1e-6);
  vec2 g = v/lv; return vec4(lv - w, g.x*t + g.y*n, w);
}
// rainbow bands in from the edge: band 0 (outermost) is furthest along the palette, the core is the base colour
vec3 bcBand(float b, float base){ float B = floor(u_bands + .5); return pal(base + max(B - max(b, 0.), 0.)*u_bandStep); }
vec4 bcPaint(vec4 sh, float base, float bw, float px, vec4 col){
  float d = sh.x, depth = -d;
  float a = 1. - smoothstep(-px, px, d);
  if(a <= 0.) return col;
  float bf = depth/bw, fb = floor(bf);
  vec3 c = mix(bcBand(fb - 1., base), bcBand(fb, base), smoothstep(0., px/bw, bf - fb));
  float ts = clamp(1. - depth/sh.w, 0., 1.);
  vec3 n = vec3(sh.yz*ts, sqrt(max(1. - ts*ts, 0.)));
  vec3 Ld = normalize(vec3(-.5, .6, .65));
  c = c*mix(1., .3 + .85*max(dot(n, Ld), 0.), u_shine) + u_shine*.7*pow(max(dot(n, normalize(Ld + vec3(0., 0., 1.))), 0.), 36.);
  float ow = u_outline*sh.w*.25 + step(.001, u_outline)*px*.6;
  c = mix(c, bcInk(), step(.001, u_outline)*(1. - smoothstep(ow - px, ow + px, depth)));
  return bgOver(col, c, a);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;            // once, outside every branch
  float asp = uRes.x/uRes.y, off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float bst = floor(uPhase*floor(u_boilSteps + .5));
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float NC = floor(u_coils + .5), N = floor(u_beads + .5), st = floor(u_style + .5), cm = floor(u_colMode + .5);
  float c = 2.*floor(u_crawl + .5)*uPhase, fc = fract(c), fl = floor(c);   // crawl: whole bead pairs per loop
  float tw = max(u_taper, 1.5/N);
  mat2 spin = rot(T*floor(u_spin + .5));
  // how near a pixel must be to a coil's points to be touched: the biggest bead (or tube), the boil, a little anti-aliasing
  float reach = u_beadSize*(1. + u_sizeVar)*max(1.25, .5*u_tube) + .6*u_boil*u_beadSize + px*3.;
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= NC) break;
    vec3 h = hash33(vec3(fi, 4.3, 8.1));
    float ty = bcType(h);
    // the beads in stretches of 8: a pixel nowhere near a stretch skips it (its beads would draw nothing here),
    // so each pixel works through only the stretch or two that pass close by
    for(int ci = 0; ci < 13; ci++){
      float k0 = float(ci)*8.; if(k0 > N) break;
      float ua = (k0 - 1. + fc)/N, ub = (min(k0 + 7., N) + fc)/N, um = .5*(ua + ub);
      if(length(p - bcCentre(ty, h, fi, NC, um, asp, spin)) > bcReach(ty, asp, um, .5*(ub - ua)) + reach) continue;
      float R1, u1, m1, R, u, m;
      vec2 P0 = bcBead(ty, h, fi, NC, k0 - 2., fc, fl, N, tw, asp, bst, spin, R, u, m);     // just for the first tangent
      vec2 P1 = bcBead(ty, h, fi, NC, k0 - 1., fc, fl, N, tw, asp, bst, spin, R1, u1, m1);
      for(int j = 0; j < 8; j++){
        float fk = k0 + float(j); if(fk > N) break;
        vec2 P = bcBead(ty, h, fi, NC, fk, fc, fl, N, tw, asp, bst, spin, R, u, m);
        // the tube from the last bead to this one (under the last bead, which is drawn next)
        if(u_tube > 0. && R1 + R > 0.){
          vec2 pa = p - P1, ba = P - P1; float hh = clamp(dot(pa, ba)/max(dot(ba, ba), 1e-9), 0., 1.);
          vec2 v = pa - ba*hh; float lv = max(length(v), 1e-6), tr = u_tube*.5*mix(R1, R, hh);
          if(lv < tr + px*2.) col = bcPaint(vec4(lv - tr, v/lv, max(tr, 1e-5)), off + u_tubePos + u1*.3*u_colSpan, u_bandWidth*tr*1.6 + 1e-5, px, col);
        }
        // the last bead, now that the tube on both sides of it is down
        if(fk > .5 && R1 > 0. && length(p - P1) < R1*1.25 + px*2.){
          float base = off + fi*.13 + (cm < .5 ? u1*u_colSpan : cm < 1.5 ? mod(m1, 2.)*.5*u_colSpan : h.x*u_colSpan);
          vec2 tg = P - P0; tg = tg/max(length(tg), 1e-6);
          col = bcPaint(bcShape(st, m1, p - P1, tg, R1), base, u_bandWidth*R1, px, col);
        }
        P0 = P1; P1 = P; R1 = R; u1 = u; m1 = m;
      }
    }
  }
  return bgDone(col);
}`
},
portal: {
  name:'Portal', kind:'2d', bg:true, kicks:true,
  params:[
    ['view','View: gate · corridor · arcade wall',0,2,1,0,I],
    ['rows','Rows of doorways',1,6,1,3,I], ['slide','Slide (doorways / loop)',-12,12,1,4,I], ['counter','Rows slide opposite ways',0,1,1,1,B], ['stagger','Rows staggered',0,1,.01,1], ['fill','In each doorway: glyph · sun · moon & stars · open',0,3,1,0,I],
    ['travel','Travel (gates passed / loop)',-16,16,1,8,I], ['gates','Gates in sight',3,14,1,9,I], ['mixed','A different doorway at each gate',0,1,1,0,B],
    ['gateW','Doorway width',.3,1.2,.005,.62], ['gateH','Doorway height',.2,1.6,.005,.72], ['eyeLevel','Eye level',.2,1.4,.005,.55], ['thick','Wall thickness',0,.9,.01,.35], ['stone','Stone surround',0,.4,.005,.16],
    ['bend','Bend',0,1.2,.01,.25], ['bends','Bends / loop',1,4,1,1,I],
    ['walls','Walls: brick · echo lines · painted rays · plain',0,3,1,0,I], ['standing','Gates stand alone',0,1,1,0,B], ['ground','Ground: checker · water · plain',0,2,1,0,I],
    ['inside','At the far end: nothing · sun · moon & stars · glyph',0,3,1,0,I],
    ['crest','Glyph over the arch (0 = none)',0,1,.01,0], ['family','Glyphs: ' + SYMBOL_FAMILIES.map(f => f[0]).join(' · '),0,SYMBOL_FAMILIES.length - 1,1,0,I], ['glyphSize','Glyph size',.4,1.4,.01,1], ['floats','Glyph float',0,1,.01,.4], ['doors','Doors that open and shut',0,1,1,0,B], ['swaps','Glyph changes / loop (0 = still)',0,16,1,3,I], ['beat','Change on the beat (live audio or an audio file)',0,1,1,0,B],
    ['light','Light from the far end',0,1.5,.01,.8], ['haze','Haze',0,1,.01,.4],
    ['arches','Nested arches',1,8,1,4,I], ['archShape','Doorway: round · pointed · horseshoe · moon gate · stepped · trefoil · keyhole · eye',0,7,1,0,I], ['shapeK','Pointed sharpness · horseshoe flare',0,1,.01,.5],
    ['archW','Arch width (share of the frame)',.15,.95,.005,.54], ['spring','Arch spring height',-.7,.7,.005,.12], ['base','Doorway threshold',-1.1,-.2,.005,-1.05],
    ['depth','Each arch smaller by',.5,.95,.005,.8], ['vanish','Vanishing point height',-.7,.7,.005,.1],
    ['column','Columns (share of each reveal)',0,1,.01,.55], ['capital','Capitals and bases',0,1,.01,.6],
    ['frameW','Frame width (share of the width)',.3,1,.005,.64], ['frameTop','Frame top',.2,1.2,.005,.9],
    ['stairs','Stair steps (0 = none)',0,12,1,5,I], ['stairTop','Stairs top',-.8,1.1,.005,.55],
    ['panels','Notched corner panels',0,1,1,1,B], ['panelSize','Corner panel size',.05,.5,.005,.22],
    ['border','Checker border',0,.25,.002,.05], ['inlay','Checker inlay round the arch',0,.25,.002,.05], ['checker','Checker size',.005,.08,.0005,.025],
    ['scroll','Checker scroll (pairs of squares / loop)',-8,8,1,1,I], ['floor','Floor: open · checker',0,1,1,1,I],
    ['shade','Depth shading (− haze · + shadow)',-1,1,.01,.45], ['ringStep','Colour step per arch',-.5,.5,.005,0],
    ['breathe','Arch breathing',0,1,.01,.3], ['breatheCycles','Breaths / loop',1,8,1,1,I],
    ['lineW','Outline width',0,.02,.0005,.005], ['echo','Echo lines',0,10,1,0,I], ['echoGap','Echo spacing',.01,.12,.002,.03],
    ['framePos','Frame colour (palette pos)',0,1,.005,0], ['inlayPos','Checker colour (palette pos)',0,1,.005,.3333], ['inlay2Pos','Checker second colour (palette pos)',0,1,.005,.1667],
    ['panelPos','Panel colour (palette pos)',0,1,.005,.5], ['columnPos','Column colour (palette pos)',0,1,.005,.3333], ['stairPos','Stair colour (palette pos)',0,1,.005,.6667],
    ['lightPos','Light colour (palette pos)',0,1,.005,.5], ['linePos','Outline colour (palette pos)',0,1,.005,.1667], ['lineTint','Outline: ink → palette colour',0,1,.01,0],
    ['ink','Ink darkness',0,1,.01,.92], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  hides:p => {
    const gate = ['arches', 'archW', 'spring', 'base', 'depth', 'vanish', 'column', 'capital', 'frameW', 'frameTop', 'stairs', 'stairTop', 'panels', 'panelSize', 'border', 'inlay', 'checker', 'scroll', 'floor',
      'shade', 'breathe', 'breatheCycles', 'echo', 'echoGap', 'panelPos', 'columnPos', 'stairPos'], both = ['mixed', 'gateW', 'gateH', 'thick', 'stone', 'walls', 'light'],
      corridor = ['travel', 'gates', 'eyeLevel', 'bend', 'bends', 'standing', 'ground', 'haze'], arcade = ['rows', 'slide', 'counter', 'stagger', 'fill'];
    const glyph = p.view > 1.5 ? p.fill < .5 : p.inside > 2.5, shut = p.doors > .5 && p.view > .5, some = glyph || p.crest > 0;
    return (p.view > 1.5 ? [...gate, ...corridor, 'inside'] : p.view > .5 ? [...gate, ...arcade] : [...both, ...corridor, ...arcade, 'doors'].concat(p.inside < .5 && !(p.crest > 0) ? ['lightPos'] : []))
      .concat(glyph ? [] : ['glyphSize', 'floats'], some ? [] : ['family'], some || (shut && p.view > 1.5) ? [] : ['swaps'], some || shut ? [] : ['beat']);
  },
  icons:p => p.crest > 0 || (p.view > 1.5 ? p.fill < .5 : p.inside > 2.5),   // no glyph showing: nothing to bake
  groups:{view:'Shape', rows:'Layout', slide:'Animation', counter:'Animation', stagger:'Layout', fill:'Shape', crest:'Shape', family:'Shape', glyphSize:'Shape', floats:'Animation', swaps:'Animation', doors:'Shape', beat:'Animation', travel:'Animation', gates:'Layout', mixed:'Shape', gateW:'Layout', gateH:'Layout', eyeLevel:'Layout', thick:'Shape', stone:'Shape', bend:'Layout', bends:'Layout', walls:'Shape', standing:'Shape',
    ground:'Shape', inside:'Shape', light:'Colour & shading', haze:'Colour & shading', lightPos:'Colour & shading', arches:'Shape', archShape:'Shape', shapeK:'Shape', archW:'Layout', spring:'Layout', base:'Layout', depth:'Layout', vanish:'Layout',
    column:'Shape', capital:'Shape', frameW:'Layout', frameTop:'Layout', stairs:'Shape', stairTop:'Layout', panels:'Shape', panelSize:'Shape',
    border:'Shape', inlay:'Shape', checker:'Shape', scroll:'Animation', floor:'Shape', shade:'Colour & shading', ringStep:'Colour & shading',
    breathe:'Animation', breatheCycles:'Animation', lineW:'Glow & effects', echo:'Glow & effects', echoGap:'Glow & effects',
    framePos:'Colour & shading', inlayPos:'Colour & shading', inlay2Pos:'Colour & shading', panelPos:'Colour & shading', columnPos:'Colour & shading',
    stairPos:'Colour & shading', linePos:'Colour & shading', lineTint:'Colour & shading', ink:'Colour & shading'},
  glsl: SYMBOL_LIB + `
// Portal: a symmetric architectural frame in flat colour with ink outlines, for framing a scene
// through its doorway (the innermost opening is the background, so it can be transparent):
//   nested arches (round, pointed or horseshoe), each a copy of the first scaled toward a vanishing
//     point, so they recede: narrower, with the threshold higher, and shaded deeper. Each reveal has a
//     side wall and a floor whose edges run to the vanishing point, and the floor is a perspective checker;
//   columns with capitals and bases flanking each arch;
//   stepped stairs climbing the outer sides, notched panels in the top corners;
//   a checker border and a checker inlay round the arch, ink outlines and echo lines.
// Everything is mirrored left to right (abs(x)), so it stays symmetric.
// Or a corridor of gates to travel through (view 1): walls one step apart in true perspective, each with a doorway cut
// through it, over a floor, with light and haze from the far end. It is painted front to back, and a pixel stops at the
// first solid thing it meets, so gates hidden behind a wall cost nothing. Travel passes a whole number of gates per
// loop, and what makes gates differ (doorway, colours, bricks) repeats after that many, so the loop closes.
// Or a wall of doorways (view 2): rows of niches that slide along, each a whole number of doorways per loop, with a glyph
// floating in each. A glyph (01a-symbols.js) can also wait at the far end of the other views, or sit in a disc over the arch.
// Seamless: the checkers scroll whole pairs of squares per loop; breathing and colour flow are whole cycles.
float ptBox(vec2 q, vec2 c, vec2 h){ vec2 d = abs(q - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float ptFill(float d, float px){ return clamp(.5 - d/px, 0., 1.); }
float ptLine(float d, float px){ return u_lineW > 0. ? 1. - smoothstep(u_lineW*.5, u_lineW*.5 + px, abs(d)) : 0.; }
// the arch opening (q.x ≥ 0), < 0 inside: jambs from the threshold yb up to the spring ys, then the top
uniform float uKickN, uKickAge;   // audio kicks so far (-1: none), and the seconds since the last
float ptSh;   // which doorway to cut
// how far above the spring a doorway reaches, and how far out, in half widths
vec2 ptReach(){
  float K = u_shapeK, R = 1.1 + 1.9*K, H = 1.05 + .35*K;
  return ptSh < .5 ? vec2(1.) : ptSh < 1.5 ? vec2(1., sqrt(2.*R - 1.)) : ptSh < 2.5 ? vec2(H, sqrt(H*H - 1.) + H) : ptSh < 3.5 ? vec2(1.25, 1.1) : ptSh < 4.5 ? vec2(1., .72) : ptSh < 5.5 ? vec2(1.15, 1.34) : ptSh < 6.5 ? vec2(1., 1.3) : vec2(1.1, 1.55);
}
// what a doorway is doing now: which glyph it is on, how long since that came (0 to 1), and how far its doors are open.
// The glyph changes while they are shut. On the beat, each doorway takes four: open, stay, stay, shut
vec3 ptTurn(float id){
  float n = floor(u_swaps + .5), w = hash12(vec2(id, 3.7)), x = uPhase*n + w, f = fract(x);
  if(u_beat > .5 && uKickN >= 0.){
    float b = uKickN + floor(w*4.), m = mod(b, 4.), a = clamp(uKickAge*1.6, 0., 1.);
    return vec3(mod(floor(b/4.), 64.), m < .5 ? a : 1., m < .5 ? smoothstep(0., .5, a) : m < 2.5 ? 1. : 1. - smoothstep(0., .5, a));
  }
  return n > .5 ? vec3(mod(floor(x), n), f, smoothstep(0., .12, f)*(1. - smoothstep(.84, .96, f))) : vec3(0., 1., 1.);
}
// a pair of plank doors in the opening d, slid apart by open; how much of the pixel they cover, and their colour in c
float ptDoors(vec2 q, float d, float open, float w, float h, float px, float lw, vec3 wood, vec3 brass, vec3 line, out vec3 c){
  float x = q.x - open*w*ptReach().x*1.05, pw = w*.36, e = x/pw, i = floor(e);
  c = wood*(.84 + .16*mod(i, 2.)); vec2 k = vec2(x - pw*.5, q.y - h*.62); float ring = abs(length(k) - w*.1) - w*.028, band = abs(abs(q.y - h*.62) - h*.36) - h*.045;
  c = mix(c, wood*.62, ptFill(band, px));
  if(u_lineW > 0.) c = mix(c, line, max(ptFill((.5 - abs(fract(e) - .5))*pw - lw*.35, px), ptFill(abs(band) - lw*.35, px)));
  c = mix(c, brass, ptFill(ring, px)); if(u_lineW > 0.) c = mix(c, line, ptFill(abs(ring) - lw*.3, px));
  return ptFill(-x, px)*ptFill(d, px);
}
// The one glyph this pixel shows: it is only noted while the view is painted and drawn once at the end (ptGlyph), so the
// shader holds one copy of the drawing. u: its place in the glyph; w: how much of it shows; id: which; g: the ground's
// colour, by number; under: what it is painted on
vec2 ptGu; float ptGp, ptGw, ptGi, ptGg; vec4 ptGc;
void ptPut(vec2 u, float px, float w, float id, float g, vec4 under){ if(w > ptGw && max(abs(u.x), abs(u.y)) < 1.15){ ptGu = u; ptGp = px; ptGw = w; ptGi = id; ptGg = g; ptGc = under; } }
vec4 ptGlyph(vec4 col, float off, vec3 ink){
  if(ptGw <= 0.) return col;
  float N = float(uNStops), w = hash12(vec2(ptGi, 3.7)); vec3 turn = ptTurn(ptGi); float st = turn.x, since = turn.y;
  vec3 z = hash33(vec3(ptGi, st*7.7 + 1., 4.)); float ia = ptGg + 1. + floor(z.x*(N - 1.)), ib = ptGg + 1. + mod(ia - ptGg + floor(z.y*max(N - 2., 1.)), max(N - 1., 1.)), ic = ia + ib - ptGg; if(mod(ic - ptGg, N) < .5) ic = ib;
  vec2 grow = vec2(1. + .3*exp(-since*9.)*cos(since*26.)*smoothstep(1., .9, since)); float f = floor(u_family + .5);
  vec2 run = ${SYMBOL_FAMILIES.map(([, from, many], i) => `f < ${i}.5 ? vec2(${from}., ${many}.)`).join(' : ')} : vec2(0., 24.);
  syCol = ptGc; syInk = ink; syPx = ptGp/grow.x; syLw = max(SY_LW, syPx*.6);
  vec3 at = (vec3(ia, ib, ic) + .02)/N + off, c[3]; for(int i = LOOP0; i < 3; i++) c[i] = pal(at[i]);   // in a loop: every copy of pal() adds to the time the shader takes to load
  syDraw(int(run.x + min(floor(z.z*run.y), run.y - 1.)), ptGu/grow, c[0], c[1], c[2], 1. - .9*pow(max(0., cos(T*2. + w*TAU)), 60.), .5*vec2(cos(T + w*TAU), sin(2.*T + w*TAU)));
  return col + ptGw*(syCol - ptGc);
}
float ptStop(float pos){ return floor(fract(pos + .01)*float(uNStops)); }   // a palette position's colour, by number
// a disc for the glyph over an arch: q from its middle, r its radius
vec3 ptDisc(vec3 c, vec2 q, float r, float px, vec3 light, vec3 line, float lw){ float d = length(q) - r; c = mix(c, light, ptFill(d, px)); return u_lineW > 0. ? mix(c, line, ptFill(abs(d) - lw*.5, px)) : c; }
float ptArchD(vec2 q, float w, float yb, float ys){
  float sh = ptSh, top;
  if(sh > 2.5){
    float jamb = ptBox(q, vec2(0., .5*(yb + ys)), vec2(w, .5*(ys - yb)));
    if(sh < 3.5) return length(q - vec2(0., ys - w*.15)) - w*1.25;                                  // moon gate: a circle with a sill
    if(sh < 4.5){ for(int i = 0; i < 5; i++){ float f = float(i); jamb = min(jamb, ptBox(q, vec2(0., ys + w*.12*f), vec2(w*(1. - f*.21), w*.24))); } return jamb; }   // stepped
    if(sh < 5.5) return min(jamb, min(length(q - vec2(0., ys + w*.72)) - w*.62, length(q - vec2(w*.55, ys + w*.1)) - w*.6));   // trefoil
    if(sh < 6.5) return min(length(q - vec2(0., ys + w*.35)) - w*.95, max((q.x - w*(.45 + .55*clamp((ys - q.y)/(ys - yb), 0., 1.)))*.9, max(yb - q.y, q.y - ys)));   // keyhole
    float A = w*1.75, B = w*1.1, k = (A*A - B*B)/(2.*B);                                             // eye: a lens on its end
    return length(vec2(q.x + k, q.y - ys + w*.2)) - (B + k);
  }
  if(sh < .5) top = length(q - vec2(0., ys)) - w;                                                   // round: a half circle
  else if(sh < 1.5){ float R = w*(1.1 + 1.9*u_shapeK); top = length(q - vec2(w - R, ys)) - R; }     // pointed: two arcs from centres across the middle
  else { float R = w*(1.05 + .35*u_shapeK); top = length(q - vec2(0., ys + sqrt(R*R - w*w))) - R; } // horseshoe: a circle wider than the jambs
  return min(ptBox(q, vec2(0., .5*(yb + ys)), vec2(w, .5*(ys - yb))), max(top, yb - q.y));
}
// checkers mirrored about the centre line, scrolling whole pairs of squares per loop
vec3 ptCheck(vec2 q, float cs, vec3 a, vec3 b){
  float k = floor(q.x/cs + .5) + floor((q.y - uPhase*2.*floor(u_scroll + .5)*cs)/cs);
  return mod(k, 2.) < .5 ? a : b;
}
// what waits beyond: a sun with a glow, or a moon among twinkling stars
vec4 ptInside(vec4 col, vec2 q, float px, vec3 light, float k){
  float r = length(q); if(k < .5) return col;
  col = bgOver(col, light, clamp(.55*exp(-r*5.), 0., 1.));
  if(k > 2.5) return col;                         // a glyph goes here (ptPut)
  if(k < 1.5) return bgOver(col, mix(light, vec3(1.), .45), ptFill(r - .13, px));
  vec2 c = q*14., id = floor(c); vec3 h = hash33(vec3(id, 6.)); float tw = .6 + .4*sin(T*floor(1. + h.x*3.) + h.y*TAU);
  col = bgOver(col, vec3(1.), ptFill(length(fract(c) - .25 - .5*h.xy) - .1*h.z*tw, px*14.)*step(.45, h.z));
  return bgOver(col, mix(light, vec3(1.), .55), ptFill(max(r - .13, .11 - length(q - vec2(.055, .025))), px));
}
vec3 ptShade(vec3 c, float k){ return mix(c, u_shade > 0. ? vec3(0.) : vec3(1.), abs(u_shade)*k*.8); }
// the corridor's centre line at depth z ahead, as seen from where we stand and roughly along where it heads
float ptBend(float z, float at){
  float k = TAU*floor(u_bends + .5)/max(abs(floor(u_travel + .5)), 1.), a = k*at;
  return u_bend*(sin(a + k*z) - sin(a) - .6*k*z*cos(a));
}
float ptRem; vec3 ptAcc;
void ptUnder(vec3 c, float a){ ptAcc += ptRem*a*c; ptRem *= 1. - a; }   // paint behind what is there already
vec3 ptGround(vec2 r, float zf, float at, float px, float off, vec3 far, vec3 light, vec3 a, vec3 b){
  vec2 f = vec2(r.x*zf - ptBend(zf, at), zf + at); float gr = floor(u_ground + .5), blur = zf*zf*px/u_eyeLevel; vec3 c;
  if(gr < .5){                                    // checkers two to a gate, so they close with it; they melt to one colour far off
    vec2 e = f*vec2(2.5, 2.), w = vec2(zf*px, blur)*vec2(2.5, 2.) + 1e-4, t = clamp((abs(fract(e*.5) - .5) - .25)/w + .5, 0., 1.);
    c = mix(a, b, mix(t.x + t.y - 2.*t.x*t.y, .5, smoothstep(.25, .8, w.y)));
  } else if(gr < 1.5){                            // water: ripples and a path of light
    float w = sin(TAU*3.*f.y + 2.*sin(f.x*3.)) + sin(TAU*5.*f.y - f.x*4. + 1.); w *= smoothstep(.12, .02, blur);
    c = mix(a, light, clamp(.18 + .1*w, 0., 1.)); c = mix(c, light, u_light*.6*exp(-abs(r.x)*zf*1.8)*(.75 + .25*w));
  } else c = a;
  c = mix(c, light, .3*u_light*exp(-abs(f.x)*2.5));
  return mix(c, far, 1. - exp(-zf*u_haze*.45));
}
// a wall round a doorway at distance d: its stones, then the wall itself
vec3 ptFace(vec2 q, float d, float h, float pz, float lw, float n, vec3 wallC, vec3 stoneA, vec3 stoneB, vec3 light, vec3 line){
  vec3 c = wallC; float lx = 1e9, wall = floor(u_walls + .5);
  if(d < u_stone){                          // stones: wedges round the top, courses up the sides, two colours in turn
    float a = atan(q.x, max(q.y - h, 1e-4))/(PI/13.), k = q.y > h ? floor(a + .5) : 7. + floor((h - q.y)/.2);
    c = mod(k, 2.) < .5 ? stoneA : stoneB;
    lx = q.y > h ? abs(abs(fract(a) - .5) )*(PI/13.)*length(q - vec2(0., h)) : min(fract((h - q.y)/.2), 1. - fract((h - q.y)/.2))*.2;
  } else if(wall < .5){                     // bricks
    vec2 b = q*vec2(2.6, 5.2); float row = floor(b.y); b.x += .5*mod(row, 2.); vec2 e = .5 - abs(fract(b) - .5);
    lx = min(e.x/2.6, e.y/5.2); c *= .84 + .26*hash12(vec2(floor(b.x) + n*7., row));
  } else if(wall < 1.5){ float e = (d - u_stone)/.14; lx = (.5 - abs(fract(e) - .5))*.14; if(mod(floor(e), 2.) > .5) c = mix(c, stoneA, .22); }   // echo lines
  else if(wall < 2.5){ float a = atan(q.x, q.y - h)/(PI/13.), e = abs(fract(a*.5 + .25) - .5)*2.*(PI/13.)*length(q - vec2(0., h)); c = mix(c, stoneB, clamp((e - .5*(PI/13.)*length(q - vec2(0., h)))/pz + .5, 0., 1.)); }   // painted rays
  float fade = clamp(1.6 - pz*26., 0., 1.); // fine lines go before they alias
  if(u_lineW > 0.){ c = mix(c, line, (1. - smoothstep(lw*.3, lw*.3 + pz, lx))*fade*.85); c = mix(c, line, max(ptLine((d - u_stone)/1.6, pz/1.6)*step(.001, u_stone), 0.)); }
  c = c*(.8 + .2*exp(-max(d, 0.)*1.5)) + light*u_light*.28*exp(-max(d, 0.)*6.);   // light spills round the opening
  return c;
}
vec4 ptCorridor(vec2 p, float px, float asp, float off){
  float tr = uPhase*floor(u_travel + .5), at = tr, first = floor(at), fr = at - first, K = max(abs(floor(u_travel + .5)), 1.); if(floor(u_travel + .5) == 0.) K = 8.;
  float NG = floor(u_gates + .5), sh0 = floor(u_archShape + .5);
  vec2 r = (p - vec2(0., .06))/1.35; px /= 1.35;  // the ray: how far across and up it goes for each step ahead
  float zf = r.y < -1e-4 ? -u_eyeLevel/r.y : 1e9; // where it meets the ground
  vec3 ink = mix(vec3(.4), vec3(.02), u_ink), light = pal(off + u_lightPos), line0 = mix(ink, pal(off + u_linePos), u_lineTint);
  vec3 far = uTransp > .5 ? light : mix(mix(uBg1, uBg0, .5), light, .55);   // what haze fades to
  vec3 g1 = pal(off + u_inlayPos), g2 = pal(off + u_inlay2Pos);
  ptAcc = vec3(0.); ptRem = 1.;
  float lw = u_lineW*1.6, w = u_gateW, h = u_gateH, cr = u_crest*.32;
  for(int i = LOOP0; i < 16; i++){                // gate -1 has just been passed: only its thickness may still show
    float j = float(i) - 1.; if(j >= NG || ptRem < .004) break;
    float n = mod(first + j + 1., K), z = j + 1. - fr, zb = z + u_thick, show = clamp(NG - z, 0., 1.), tint = off + n*u_ringStep;
    ptSh = u_mixed > .5 ? mod(sh0 + n*3., 8.) : sh0;
    vec3 stoneA = pal(tint + u_inlayPos), stoneB = pal(tint + u_inlay2Pos), wallC = pal(tint + u_framePos);
    float yb = ptSh > 2.5 && ptSh < 3.5 || ptSh > 6.5 ? 0. : -1.;   // open doorways run on below the ground, so no line crosses it
    if(z > 0.){
      float sx = r.x*z - ptBend(z, at); vec2 q = vec2(abs(sx), r.y*z + u_eyeLevel); float pz = px*z, hz = 1. - exp(-z*u_haze*.45);
      if(q.y < pz) ptUnder(ptGround(r, min(zf, z), at, px, off, far, light, g1, g2), ptFill(q.y, pz));
      float d = ptArchD(q, w, yb, h), out1 = 1. - ptFill(d + lw*.5, pz), size = -1.;
      if(u_standing > .5) size = ptBox(q, vec2(0.), vec2(w + u_stone + .28, h + w*1.55 + u_stone + .2 + cr*2.));
      out1 *= ptFill(size - lw*.5, pz);
      vec2 k = vec2(sx, q.y - h - w*ptReach().y - u_stone*.5 - cr*.35); if(cr > 0.) out1 = max(out1, ptFill(length(k) - cr - lw*.5, pz));   // a disc on the keystone, hanging a little into the opening
      vec3 leaf; float shut = 0.;
      if(u_doors > .5){ float open = 1. - smoothstep(.95, 1.9, z); if(u_beat > .5 && uKickN >= 0.) open = max(open, ptTurn(n + 90.).z); shut = ptDoors(q, d, open, w, h, pz, lw, mix(stoneB, wallC, .2)*.72, light, line0, leaf)*(1. - ptFill(q.y, pz)); out1 = max(out1, shut); }   // they open as you come near
      if(out1 > 0. && ptRem > .004){
        vec3 line = mix(line0, far, hz), c = ptFace(q, d, h, pz, lw, n, wallC, stoneA, stoneB, light, line);
        if(shut > 0.) c = mix(c, leaf, shut);
        c = mix(c, far, hz);
        if(u_lineW > 0.) c = mix(c, line, max(ptFill(abs(d) - lw*.5, pz), u_standing*ptFill(abs(size) - lw*.5, pz)));
        if(cr > 0.){ c = ptDisc(c, k, cr, pz, mix(light, far, hz), line, lw); ptPut(k/(cr*.72), pz/(cr*.72), ptRem*out1*show*(1. - hz), n + 40., ptStop(u_lightPos), vec4(c, 0.)); }
        ptUnder(c, out1*show);
      }
    }
    if(zb > 0. && u_thick > 0. && ptRem > .004){  // the thickness of the wall, seen through the opening, lit from beyond
      vec2 q = vec2(abs(r.x*zb - ptBend(zb, at)), r.y*zb + u_eyeLevel); float pz = px*zb, hz = 1. - exp(-zb*u_haze*.45);
      float d = ptArchD(q, w, yb, h), on = 1.;
      if(u_standing > .5){                        // only what the front face's opening lets through, or the slab's own side
        vec2 qf = vec2(abs(r.x*max(z, 0.) - ptBend(max(z, 0.), at)), r.y*max(z, 0.) + u_eyeLevel);
        on = ptFill(ptBox(qf, vec2(0.), vec2(w + u_stone + .28, h + w*1.55 + u_stone + .2 + cr*2.)), pz);
        on *= ptFill(ptArchD(qf, w, yb, h), pz);
      }
      if(q.y < pz) ptUnder(ptGround(r, min(zf, zb), at, px, off, far, light, g1, g2), ptFill(q.y, pz)*on);
      vec3 c = mix(wallC, stoneB, .35)*(mix(.75, .31, u_ink) + .12*clamp(1. - q.y/(h + w), 0., 1.)); c = mix(c, light, clamp(u_light*.7*exp(-max(d, 0.)*8.), 0., 1.));
      c = mix(c, far, hz);
      if(u_lineW > 0.) c = mix(c, mix(line0, far, hz), ptFill(abs(d) - lw*.4, pz));
      ptUnder(c, (1. - ptFill(d + lw*.4, pz))*on*show);
    }
  }
  // past the last gate: the ground, then what waits there over the background
  float rem = ptRem; vec3 acc = ptAcc;
  if(r.y < px) ptUnder(ptGround(r, max(zf, 0.), at, px, off, far, light, g1, g2), ptFill(r.y + .004, px));
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float ins = floor(u_inside + .5); bg = ptInside(bg, r - vec2(0., .05), px, light, ins);
  bg = vec4(ptAcc, 0.) + ptRem*bg;
  float gs = .16*u_glyphSize; if(ins > 2.5 && rem > .004) ptPut((r - vec2(0., .05 + .012*u_floats*sin(T)))/gs, px/gs, rem, 7., ptStop(u_lightPos), (bg - vec4(acc, 0.))/rem);   // it floats clear of the ground
  return ptGlyph(bg, off, ink);
}
// the wall of doorways: every row is one long strip of cells, a doorway in each, with a post between two and a ledge above
vec4 ptArcade(vec2 p, float px, float off){
  float NR = floor(u_rows + .5), sl = floor(u_slide + .5), K = max(abs(sl), 1.), w = u_gateW, h = u_gateH, cr = u_crest*.32, sh0 = floor(u_archShape + .5), lw = u_lineW*1.6; if(sl == 0.) K = 64.;
  ptSh = sh0; vec2 reach = u_mixed > .5 ? vec2(1.25, 1.55) : ptReach();
  float H = h + w*reach.y + u_stone + cr*2.4 + .26, W = w*reach.x + u_stone + .24, sc = 2./NR/H;   // a cell's height and half width; units to the frame
  vec2 g = vec2(p.x, p.y + 1.)/sc; px /= sc;
  float row = clamp(floor(g.y/H), 0., NR - 1.), odd = mod(row, 2.), dir = u_counter > .5 && odd > .5 ? -1. : 1.;
  float x = g.x + W*(1. + u_stagger*odd) + uPhase*sl*dir*2.*W, cell = floor(x/(2.*W)), n = mod(cell, K), id = n + row*71.;
  vec2 v = vec2(x - (cell + .5)*2.*W, g.y - row*H), q = vec2(abs(v.x), v.y);
  ptSh = u_mixed > .5 ? mod(sh0 + n*3. + row*5., 8.) : sh0;
  float tint = off + (n + row)*u_ringStep, fill = floor(u_fill + .5), yb = ptSh > 2.5 && ptSh < 3.5 || ptSh > 6.5 ? 0. : -1.;
  vec3 ink = mix(vec3(.4), vec3(.02), u_ink), c[6];
  float N = float(uNStops), gi = floor(hash12(vec2(id, 9.4))*N), at[6] = float[](off + u_lightPos, off + u_linePos, tint + u_inlayPos, tint + u_inlay2Pos, tint + u_framePos, (gi + .02)/N + off); for(int i = LOOP0; i < 6; i++) c[i] = pal(at[i]);   // gi: the niche's own colour
  vec3 light = c[0], line = mix(ink, c[1], u_lineTint), stoneA = c[2], stoneB = c[3], wallC = c[4], niche = c[5];
  float d = max(ptArchD(q, w, yb, h), -q.y);
  vec4 col = vec4(ptFace(q, d, h, px, lw, id, wallC, stoneA, stoneB, light, line), 0.);
  if(cr > 0.){ vec2 k = vec2(v.x, v.y - h - w*ptReach().y - u_stone - cr*1.2); col.rgb = ptDisc(col.rgb, k, cr, px, light, line, lw); ptPut(k/(cr*.72), px/(cr*.72), 1., id + 40., ptStop(u_lightPos), col); }
  // the post between two doorways, rounded, and the ledge: blocks in two colours
  float post = W - .09 - q.x, ledge = H - .13 - q.y;
  col.rgb = mix(col.rgb, stoneA*(.7 + .4*sin(PI*clamp((.09 - post)/.18, 0., 1.))), ptFill(post, px));
  float m = 2.*floor(W/.17 + .5), b = v.x/(2.*W)*m, bx = (.5 - abs(fract(b) - .5))*2.*W/m; vec3 lc = mod(floor(b), 2.) < .5 ? stoneB : stoneA;
  col.rgb = mix(col.rgb, lc, ptFill(ledge, px));
  if(u_lineW > 0.) col.rgb = mix(col.rgb, line, max(ptFill(abs(post) - lw*.4, px)*(1. - ptFill(ledge, px)), max(ptFill(min(abs(ledge), min(H - q.y, q.y)) - lw*.5, px), ptFill(bx - lw*.4, px)*ptFill(ledge, px))));
  // through the opening: the sides of the niche, then its back, a little nearer the middle of the frame
  float in0 = ptFill(d, px);
  if(in0 > 0.){
    vec2 far = p*(u_thick*.55/(1. + u_thick*.2)), vb = v + far, qb = vec2(abs(vb.x), vb.y); float db = max(ptArchD(qb, w, yb, h), -qb.y);
    float cy = ptSh > 6.5 ? h - .2*w : ptSh > 2.5 && ptSh < 3.5 ? h - .15*w : .5*(h + w*ptReach().y*.92), gs = min(w*.78, cy*.86)*u_glyphSize;
    vec4 deep = vec4(background(gl_FragCoord.xy/uRes), 1.);
    vec2 c = mix(v, vb, .5) - vec2(0., cy + .06*u_floats*sin(T*(1. + mod(id, 2.)) + id*2.4));
    if(fill < 2.5){
      deep = vec4(mix(niche, light, clamp(.55*u_light*exp(-length(vb - vec2(0., cy))/w*1.8), 0., 1.)), 0.);
      if(fill > .5){ float k = .13/(w*.5); deep = ptInside(deep, c*k, px*k, light, fill); }
      else deep.rgb = mix(deep.rgb, ink, .22*smoothstep(gs*.75, gs*.1, length((vb - vec2(.12*w, cy - .12*w)))));   // the glyph's soft shadow
    }
    vec3 side = mix(wallC, stoneB, .35)*(mix(.75, .31, u_ink) + .12*clamp(1. - q.y/(h + w), 0., 1.)); side = mix(side, light, clamp(u_light*.45*exp(-max(db, 0.)*9.), 0., 1.));
    if(u_thick > 0.){ deep = mix(vec4(side, 0.), deep, ptFill(db, px)); if(u_lineW > 0.) deep = mix(deep, vec4(line, 0.), ptFill(abs(db) - lw*.35, px)); }
    float shut = 0.; vec3 leaf; if(u_doors > .5) shut = ptDoors(q, d, ptTurn(id).z, w, h, px, lw, mix(stoneA, wallC, .2)*.72, light, line, leaf);
    col = mix(col, deep, in0); if(shut > 0.) col = mix(col, vec4(leaf, 0.), shut);
    if(fill < .5) ptPut(c/gs, px/gs, ptFill(d + lw*.5, px)*(1. - shut), id, gi, col);
  }
  if(u_lineW > 0.) col = mix(col, vec4(line, 0.), ptFill(abs(d) - lw*.5, px));
  return ptGlyph(col, off, ink);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  ptGw = 0.;
  if(floor(u_view + .5) > 1.5) return bgDone(ptArcade(p, px, off));
  if(floor(u_view + .5) > .5) return bgDone(ptCorridor(p, px, asp, off));
  vec2 q = vec2(abs(p.x), p.y);
  vec4 bg = vec4(background(gl_FragCoord.xy/uRes), 1.), col = bg;
  ptSh = floor(u_archShape + .5);
  vec3 ink = mix(vec3(.4), vec3(.02), u_ink), lineC = mix(ink, pal(off + u_linePos), u_lineTint);
  vec3 chkA = pal(off + u_inlayPos), chkB = pal(off + u_inlay2Pos);
  float cs = u_checker, YB = -1.3;
  float FW = u_frameW*asp, FT = u_frameTop;
  float br = sin(T*floor(u_breatheCycles + .5));
  float s = clamp(u_depth*(1. + .04*u_breathe*br), .3, .97);
  float W = u_archW*FW*(1. + .03*u_breathe*br), yb = u_base, ys = max(u_spring, yb + .02), vy = u_vanish;
  // stairs, behind the frame, stepping down away from it
  float NS = floor(u_stairs + .5);
  if(NS > .5){
    float sw = max(asp - FW, 1e-3)/NS, sh = (u_stairTop + 1.)/NS;
    float i0 = clamp(floor((q.x - FW)/sw), 0., NS - 1.), d = 1e9;
    for(int k = -1; k <= 1; k++){                // the steps either side are enough for the distance
      float i = i0 + float(k); if(i < 0. || i > NS - 1.) continue;
      float x1 = i > NS - 1.5 ? asp + 1. : FW + (i + 1.)*sw, ty = u_stairTop - i*sh;
      d = min(d, ptBox(q, vec2(.5*(FW + x1), .5*(ty + YB)), vec2(.5*(x1 - FW), .5*(ty - YB))));   // boxes from the frame out, overlapping: a clean staircase
    }
    vec3 sc = pal(off + u_stairPos);
    float ty0 = u_stairTop - i0*sh, fx = (q.x - FW - i0*sw)/sw;
    vec3 c = ty0 - q.y < .2*sh ? mix(sc, vec3(1.), .3) : sc*(1. - .3*smoothstep(.55, 1., fx));   // a lit tread, the riser shading off outward
    float cov = ptFill(d, px);
    col = bgOver(col, c, cov);
    col = bgOver(col, lineC, ptLine(ty0 - .2*sh - q.y, px)*cov*.7);
    col = bgOver(col, lineC, ptLine(d, px));
  }
  // the frame: a slab down to the bottom with the doorway cut through it
  float dR = ptBox(q, vec2(0., .5*(FT + YB)), vec2(FW, .5*(FT - YB)));
  float d0 = ptArchD(q, W, yb, ys);
  vec3 c = pal(off + u_framePos);
  if(u_border > 0. && -dR < u_border) c = ptCheck(q, cs, chkA, chkB);
  if(u_inlay > 0. && d0 > 0. && d0 < u_inlay) c = ptCheck(q, cs, chkA, chkB);
  if(u_echo > 0.){                               // echo lines out from the inlay, inside the border
    float de = d0 - u_inlay, e = de - u_echoGap*floor(de/u_echoGap + .5);
    c = mix(c, lineC, (1. - smoothstep(u_lineW*.3, u_lineW*.3 + px, abs(e)))*step(u_echoGap*.5, de)*step(de, u_echoGap*(floor(u_echo + .5) + .5))*step(u_border, -dR));
  }
  if(u_panels > .5){                             // notched panels in the top corners: three overlapping boxes make the stepped notch
    float PW = u_panelSize*FW, PH = u_panelSize, dp = 1e9;
    vec2 uv = vec2(FW - u_border - q.x, FT - u_border - q.y);
    for(int r = 0; r < 3; r++){ float fr = float(r); vec2 h = .5*vec2(PW*(3. - fr)/3., PH*(fr + 1.)/3.); dp = min(dp, ptBox(uv, h, h)); }
    c = mix(c, pal(off + u_panelPos), ptFill(dp, px));
    c = mix(c, lineC, ptLine(dp, px));
    c = mix(c, lineC, ptLine(dp + min(PW, PH)*.08, px)*.8);
  }
  float fc = ptFill(dR, px);
  col = bgOver(col, c, fc);
  if(u_border > 0.) col = bgOver(col, lineC, ptLine(dR + u_border, px)*fc);
  if(u_inlay > 0.) col = bgOver(col, lineC, ptLine(d0 - u_inlay, px)*fc);
  col = bgOver(col, lineC, ptLine(dR, px));
  if(u_crest > 0.){                              // a glyph over the arch, in the space it leaves
    float top = ys + W*ptReach().y + u_inlay, cr = max(.5*(FT - u_border - top), .04)*mix(.4, .94, u_crest); vec2 k = vec2(p.x, p.y - .5*(FT - u_border + top));
    col.rgb = mix(col.rgb, ptDisc(col.rgb, k, cr, px, pal(off + u_lightPos), lineC, u_lineW), fc); ptPut(k/(cr*.72), px/(cr*.72), fc, 40., ptStop(u_lightPos), col);
  }
  // the nested arches, outermost first: each reveal, its outline, then the columns either side of it
  float NA = floor(u_arches + .5);
  vec2 V = vec2(0., vy);
  for(int j = 0; j < 8; j++){
    float fj = float(j); if(fj >= NA) break;
    float sj = pow(s, fj), sn = sj*s, w = W*sj;
    float dj = j == 0 ? d0 : ptArchD(V + (q - V)/sj, W, yb, ys)*sj;
    float cov = ptFill(dj, px);
    if(fj > NA - 1.5) col = bgOver(col, bg, cov);   // the innermost opening: the background (or what's beneath)
    if(fj > NA - 1.5 && u_inside > .5){
      float k = .13/max(w*.62, 1e-3), ins = floor(u_inside + .5), gs = w*.8*u_glyphSize; vec2 v = p - vec2(0., vy + (ys - vy)*sj);
      col = mix(col, ptInside(bg, v*k, px*k, pal(off + u_lightPos), ins), cov);
      if(ins > 2.5) ptPut((v - vec2(0., w*.08*u_floats*sin(T)))/gs, px/gs, ptFill(dj + u_lineW*.5, px), 7., ptStop(u_lightPos), col);
    }
    if(fj <= NA - 1.5){
      float k = (fj + 1.)/NA, wn = W*sn;
      float fy = vy + (yb - vy)*max(q.x, wn)/W;  // the floor: below the next threshold, then along the ray out to this arch's foot
      float gy = vy + (ys - vy)*q.x/W;           // the spring's ray: the top of the side wall
      vec4 rc = vec4(ptShade(pal(off + u_framePos + (fj + 1.)*u_ringStep), k), 0.);
      if(q.y < fy && vy > yb){
        float z = (vy - yb)/max(vy - q.y, 1e-3);   // depth along the floor: 1 at the doorway
        rc = floor(u_floor + .5) > .5 ? vec4(ptShade(ptCheck(vec2(q.x*z, (vy - yb)*z), cs*2., chkA, chkB), 1. - 1./z), 0.) : bg;
      } else if(q.x > wn && q.y < gy) rc *= .82;  // the side wall, a little darker than the soffit
      col = bgOver(col, rc, cov);
      if(vy > yb) col = bgOver(col, lineC, ptLine(q.y - fy, px)*cov);
      col = bgOver(col, lineC, ptLine(q.y - gy, px)*step(wn, q.x)*cov);
    }
    col = bgOver(col, lineC, ptLine(dj, px));
    if(u_column > 0.){
      if(ptSh > 6.5 || (ptSh > 2.5 && ptSh < 3.5)) continue;   // round doorways have no jambs to stand columns by
      // a column at each jamb: a shaft shaded round, a capital at the spring and a base on the floor
      float cw = u_column*w*(1./s - 1.), ov = .2*cw, ch = u_capital*.5*cw;
      float t = vy + (ys - vy)*sj, b = vy + (yb - vy)*sj;
      if(vy > yb) b = min(b, vy + (yb - vy)*(w + cw + ov)/W);   // down to the floor's slope, so it stands on it
      float dS = ptBox(q, vec2(w + .5*cw, .5*(b + t)), vec2(.5*cw, .5*(t - b)));
      vec3 cc = ptShade(pal(off + u_columnPos), fj/NA);
      col = bgOver(col, cc*(.72 + .38*sin(PI*clamp((q.x - w)/cw, 0., 1.))), ptFill(dS, px));
      col = bgOver(col, lineC, ptLine(dS, px));
      if(ch > 0.){
        float dC = min(ptBox(q, vec2(w + .5*cw, t - .5*ch), vec2(.5*cw + ov, .5*ch)), ptBox(q, vec2(w + .5*cw, b + .5*ch), vec2(.5*cw + ov, .5*ch)));
        col = bgOver(col, mix(cc, vec3(1.), .15), ptFill(dC, px));
        col = bgOver(col, lineC, ptLine(dC, px));
      }
    }
    if(dj > u_lineW + px) break;                 // outside this arch: nothing deeper reaches here
  }
  return bgDone(ptGlyph(col, off, ink));
}`
},
arcadeConsole: {
  name:'Arcade console', kind:'2d', bg:true,
  params:[
    ['place','Placement: bottom · top',0,1,1,0,I], ['height','Console height',.15,1,.005,.6], ['panel','Console panel',0,1,.01,1],
    ['orbs','Orbs per side',0,3,1,1,I], ['orbSize','Orb size (share of the console)',.3,1,.005,.72], ['orbX','Outer orb position (share of the width)',.3,1,.005,.78],
    ['swirl','Orb swirl',0,1,.01,.6], ['arms','Swirl arms',1,8,1,3,I], ['twist','Swirl twist',-12,12,.1,5], ['turns','Swirl turns / loop',-4,4,1,1,I],
    ['glint','Highlight glint',0,1,.01,.5], ['glintCycles','Glints / loop',1,8,1,2,I],
    ['frame','Ornate frames',0,1,1,1,B], ['curls','Frame curls',0,1,1,1,B],
    ['meters','Meter rows',0,4,1,2,I], ['meterH','Meter height',.01,.12,.001,.045], ['segments','Meter segments (0 = smooth)',0,32,1,10,I],
    ['meterCycles','Meter pulses / loop',1,8,1,1,I], ['meterVar','Meter variety (0 = mirrored)',0,1,.01,.5],
    ['well','Grid well width (0 = none)',0,.6,.005,.22], ['cells','Grid cells across',2,24,1,8,I], ['gridScroll','Grid scroll (rows / loop)',-8,8,1,2,I],
    ['lineW','Outline width',0,.015,.0005,.004],
    ['orbPos','Orb colour (palette pos)',0,1,.005,0], ['sideStep','Right side colour step',-.5,.5,.005,.1667], ['orbStep','Colour step per orb',-.5,.5,.005,0],
    ['framePos','Frame colour (palette pos)',0,1,.005,.6667], ['meterPos','Meter colour (palette pos)',0,1,.005,0], ['rowStep','Colour step per meter row',-.5,.5,.005,.3333],
    ['gridPos','Grid colour (palette pos)',0,1,.005,.3333], ['panelPos','Panel colour (palette pos)',0,1,.005,.8333],
    ['ink','Ink darkness',0,1,.01,.92], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{place:'Layout', height:'Layout', panel:'Shape', orbs:'Shape', orbSize:'Shape', orbX:'Layout', swirl:'Shape', arms:'Shape', twist:'Shape', turns:'Animation',
    glint:'Glow & effects', glintCycles:'Animation', frame:'Shape', curls:'Shape', meters:'Shape', meterH:'Shape', segments:'Shape', meterCycles:'Animation', meterVar:'Animation',
    well:'Shape', cells:'Shape', gridScroll:'Animation', lineW:'Glow & effects',
    orbPos:'Colour & shading', sideStep:'Colour & shading', orbStep:'Colour & shading', framePos:'Colour & shading', meterPos:'Colour & shading', rowStep:'Colour & shading',
    gridPos:'Colour & shading', panelPos:'Colour & shading', ink:'Colour & shading'},
  glsl: `
// Arcade console: a game display along the bottom (or top) of the frame, over an optional transparent
// background, mirrored left to right:
//   glossy orbs with a swirling gradient inside, a darkened limb, a soft rim light and a hot highlight
//     that glints, each side (and each orb) its own palette colour, set in ornate frames: a doubled
//     ring with scrolled curls (Archimedean spirals) above and below;
//   rows of meter bars that fill and empty a whole number of times per loop, segmented or smooth;
//   a recessed grid well in the middle holding a perspective grid that scrolls toward its horizon;
//   a console panel behind it all.
// Seamless: swirls turn whole turns, glints and meter pulses are whole cycles, and the grid scrolls whole rows.
float cnBox(vec2 q, vec2 c, vec2 h, float r){ vec2 d = abs(q - c) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float cnFill(float d, float px){ return clamp(.5 - d/px, 0., 1.); }
float cnLine(float d, float px){ return u_lineW > 0. ? 1. - smoothstep(u_lineW*.5, u_lineW*.5 + px, abs(d)) : 0.; }
// distance to an Archimedean spiral r = bθ round the origin, θ from 0 to n turns
float cnSpiral(vec2 v, float b, float n){
  float r = length(v), th = atan(v.y, v.x); if(th < 0.) th += TAU;
  float k = clamp(floor((r/b - th)/TAU + .5), 0., n - 1.);
  return abs(r - b*(th + TAU*k));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float sg = floor(u_place + .5) > .5 ? -1. : 1., side = step(0., p.x);
  vec2 q = vec2(abs(p.x), p.y*sg);               // measured up from the console's edge, mirrored
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.); vec3 ink = mix(vec3(.4), vec3(.02), u_ink);
  float H = u_height, yc = -1. + .5*H, top = -1. + H;
  // the panel: darker toward the edge, with a lit trim along its top
  if(u_panel > 0.){
    float dP = q.y - top;
    vec3 pc = pal(off + u_panelPos)*mix(.6, 1., clamp((q.y + 1.)/H, 0., 1.));
    pc = mix(pc, pal(off + u_framePos), (1. - smoothstep(.0, px, abs(dP + .035*H) - .012*H))*.8);
    col = bgOver(col, pc, cnFill(dP, px)*u_panel);
    col = bgOver(col, ink, cnLine(dP, px)*u_panel);
  }
  // the grid well: a recessed panel with a perspective grid scrolling toward its horizon
  float WW = u_well*asp;
  if(WW > 0.){
    vec2 wh = vec2(WW, .38*H);
    float dW = cnBox(q, vec2(0., yc), wh, .04*H);
    vec2 l = (vec2(p.x, q.y) - vec2(0., yc))/wh;
    float hz = .7, dz = hz - l.y, n = floor(u_cells + .5);
    vec3 gc = pal(off + u_gridPos), wc = gc*.06;
    if(dz > 0.){
      float z = 1./dz, u = l.x*z*n*.5, v = z*n*.25 - uPhase*floor(u_gridScroll + .5);
      float fu = px/wh.y*z*n*.5*(1. + abs(l.x)*z), fv = px/wh.y*z*z*n*.25;   // a pixel's size in grid cells
      float gl = max(1. - smoothstep(.03, .03 + fu, abs(fract(u + .5) - .5)), 1. - smoothstep(.03, .03 + fv, abs(fract(v + .5) - .5)));
      gl = mix(gl, .1, smoothstep(.2, .6, max(fu, fv)));   // fades to its average toward the horizon
      wc += gc*gl*smoothstep(0., .25, dz);
    }
    wc += gc*.5*exp(-abs(dz)*14.);                     // the horizon's glow
    wc = mix(wc, pal(off + u_panelPos)*mix(1.4, .4, smoothstep(-.4, .4, l.y*sg)), smoothstep(-.05*H - px, -.05*H, dW));   // the bevel: shadowed at the top, lit at the bottom, shading between down the sides
    col = bgOver(col, wc, cnFill(dW, px));
    col = bgOver(col, ink, cnLine(dW, px));
    col = bgOver(col, ink, cnLine(dW + .05*H, px)*.7);
  }
  // orb layout (needed by the meters, which sit between the well and the orbs)
  float NO = floor(u_orbs + .5), R = u_orbSize*.5*H, Rf = R*(u_frame > .5 ? 1.2 : 1.03), stp = Rf*2.25;
  float ox = min(u_orbX*asp, asp - Rf*(u_curls > .5 && u_frame > .5 ? 1.12 : 1.) - .01);   // the outer orb, kept inside the frame (curls and all)
  float xIn = NO > .5 ? ox - (NO - 1.)*stp - Rf - .04*asp : asp*.94;
  // meters: rows of bars filling from the orbs toward the middle
  float NM = floor(u_meters + .5), xa = (WW > 0. ? WW : 0.) + .05*asp, xb = xIn;
  if(NM > .5 && xb > xa + .03){
    float mh = u_meterH, L = xb - xa, S = floor(u_segments + .5);
    for(int r = 0; r < 4; r++){
      float fr = float(r); if(fr >= NM) break;
      float yr = yc + ((NM - 1.)*.5 - fr)*mh*1.7;
      float dB = cnBox(q, vec2(.5*(xa + xb), yr), vec2(.5*L, .5*mh), .3*mh);
      if(dB > px + u_lineW) continue;
      float ph = hash11(fr*7.1 + side*13.7)*TAU*u_meterVar + fr*.9;   // variety 0: both sides alike
      float f = .5 + .5*sin(T*floor(u_meterCycles + .5) + ph), x = (xb - q.x)/L;   // fill, and how far along from the orb end
      vec3 mc = pal(off + u_meterPos + side*u_sideStep + fr*u_rowStep);
      float lit;
      if(S > .5){ float si = floor(x*S); lit = step(si + .5, floor(f*S + .5))*step(.18, fract(x*S)); }   // whole segments, with gaps
      else lit = clamp((f*L - (xb - q.x))/px + .5, 0., 1.);
      vec3 bc = mix(mc*.15, mc*(1. + .4*smoothstep(-.1*mh, .4*mh, (q.y - yr)*sg)), lit);   // glossy upper half (on screen) when lit
      col = bgOver(col, bc, cnFill(dB, px));
      col = bgOver(col, ink, cnLine(dB, px));
    }
  }
  // the orbs, outer first, each in its frame
  for(int i = 0; i < 3; i++){
    float fi = float(i); if(fi >= NO) break;
    vec2 c = vec2(ox - fi*stp, yc);
    if(c.x < Rf*.5) break;
    vec2 d = q - c; float r = length(d);
    if(r > Rf*1.6 + u_lineW + px) continue;
    float base = off + u_orbPos + side*u_sideStep + fi*u_orbStep;
    if(u_frame > .5){
      // a doubled ring, then scrolled curls above and below, mirrored about the orb's own axes
      vec3 fc = pal(off + u_framePos);
      float dr = abs(r - R*1.125) - R*.06;
      col = bgOver(col, fc*(.85 + .3*smoothstep(-R*.06, R*.06, d.y*sg)), cnFill(dr, px));
      col = bgOver(col, ink, cnLine(dr, px));
      if(u_curls > .5){
        vec2 v = vec2(abs(d.x), abs(d.y)) - R*vec2(.8, 1.08);
        float ds = cnSpiral(vec2(-v.x, v.y), R*.03, 2.) - R*.022;   // curling inward, toward the orb's axis
        ds = min(ds, length(v) - R*.04);                           // a bead at the spiral's heart
        col = bgOver(col, fc, cnFill(ds, px));
        col = bgOver(col, ink, cnLine(ds, px));
      }
    }
    if(r < R + u_lineW + px){
      vec2 ds = d/R; float rr = min(length(ds), 1.), z = sqrt(1. - rr*rr);
      float a = atan(ds.y, ds.x) + u_twist*rr + T*floor(u_turns + .5);
      vec3 oc = pal(base + u_swirl*.14*sin(floor(u_arms + .5)*a) + .08*rr);
      oc *= .3 + .7*z;                                             // the limb darkens
      oc = mix(oc, pal(base + .12)*1.35, smoothstep(.78, 1., rr)*.55);   // a soft rim light
      vec2 hp = vec2(-.32, .42*sg);                                 // the highlight: up and toward the middle
      float hd = length(ds - hp), gf = 1. + u_glint*1.6*pow(max(0., sin(T*floor(u_glintCycles + .5) + fi*1.7)), 6.);
      oc = mix(oc, vec3(1.), clamp(exp(-hd*hd/.025)*.55*gf + exp(-hd*hd/.0018)*gf, 0., 1.));
      col = bgOver(col, oc, cnFill(r - R, px));
      col = bgOver(col, ink, cnLine(r - R, px));
    }
  }
  return bgDone(col);
}`
},
flora: {
  name:'Flora', kind:'2d', bg:true,
  params:[
    ['kind','Plant: coral · frond · thistle · mixed',0,3,1,0,I], ['count','Plants',1,12,1,5,I],
    ['place','Placement: around focus · ground · hanging',0,2,1,0,I],
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,-.15],
    ['spread','Spread (ring radius / row width)',0,1.5,.005,.2], ['arc','Ring arc (share of a circle)',0,1,.005,.38], ['aim','Ring aim (0 = up)',-3.1416,3.1416,.005,0],
    ['lean','Lean outward (rows)',-1,1,.01,.3],
    ['size','Plant size',.1,1.2,.005,.42], ['sizeVar','Size variety',0,.8,.01,.3],
    ['depth','Branching depth (coral)',1,6,1,4,I], ['branchAngle','Branch angle',.1,1.2,.005,.48], ['ratio','Branch length ratio',.5,.9,.005,.74], ['asym','Branch asymmetry',0,1,.01,.45],
    ['leaves','Leaves per frond',4,30,1,14,I], ['leafLen','Leaf length',.05,.5,.005,.26], ['leafW','Leaf width',.05,.4,.005,.17], ['leafAngle','Leaf angle',.2,1.5,.005,.8],
    ['bend','Frond bend',-2.5,2.5,.01,.7],
    ['spikes','Thistle spikes',5,24,1,13,I], ['spikeLen','Spike length',.1,1,.005,.5], ['curls','Thistle base curls',0,1,1,1,B],
    ['thick','Stroke thickness',.005,.08,.0005,.03],
    ['sway','Sway',0,1,.01,.4], ['swayCycles','Sway cycles / loop',1,4,1,1,I], ['swayVar','Sway phase spread',0,1,.01,.5],
    ['lineW','Outline width',0,.015,.0005,.003],
    ['stemPos','Stem colour (palette pos)',0,1,.005,0], ['leafPos','Leaf / branch colour (palette pos)',0,1,.005,.1667], ['tipPos','Tip colour (palette pos)',0,1,.005,.3333],
    ['plantStep','Colour step per plant',-.5,.5,.005,0], ['shade','Shading toward the base',0,1,.01,.35],
    ['ink','Ink darkness',0,1,.01,.9], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{kind:'Shape', count:'Shape', place:'Layout', focusX:'Layout', focusY:'Layout', spread:'Layout', arc:'Layout', aim:'Layout', lean:'Layout',
    size:'Shape', sizeVar:'Shape', depth:'Shape', branchAngle:'Shape', ratio:'Shape', asym:'Shape', leaves:'Shape', leafLen:'Shape', leafW:'Shape', leafAngle:'Shape',
    bend:'Shape', spikes:'Shape', spikeLen:'Shape', curls:'Shape', thick:'Shape', sway:'Animation', swayCycles:'Animation', swayVar:'Animation', lineW:'Glow & effects',
    stemPos:'Colour & shading', leafPos:'Colour & shading', tipPos:'Colour & shading', plantStep:'Colour & shading', shade:'Colour & shading', ink:'Colour & shading'},
  glsl: `
// Flora: stylised plants over an optional transparent background, set around a shared focal point (or
// along the ground, or hanging from the top):
//   coral sprigs: a binary tree of tapering strokes with rounded tips, folded level by level, each branch
//     its own angle (asymmetry), the whole sprig curling as it sways;
//   feather fronds: leaves repeated along a curved spine, a flutter running up them;
//   thistle crowns: a fan of spikes over a hatched bulb, with curled leaves under it, on a stem.
// Colour comes from the palette: stems, leaves (or branches) and tips each their own position.
// Seamless: the sway and the flutter are whole cycles, and colour flow whole palette turns.
vec3 flInk; float flOff;
vec2 flRot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }   // turns direction (sin a, cos a) to +y
float flSeg(vec2 p, float L, float w0, float w1){ float t = clamp(p.y/L, 0., 1.); return length(p - vec2(0., t*L)) - mix(w0, w1, t); }   // a tapering stroke up +y
float flSpiral(vec2 v, float b, float n){
  float r = length(v), th = atan(v.y, v.x); if(th < 0.) th += TAU;
  float k = clamp(floor((r/b - th)/TAU + .5), 0., n - 1.);
  return abs(r - b*(th + TAU*k));
}
vec4 flPaint(vec4 col, float d, vec3 c, float px){
  col = bgOver(col, c, clamp(.5 - d/px, 0., 1.));
  if(u_lineW > 0.) col = bgOver(col, flInk, 1. - smoothstep(u_lineW*.5, u_lineW*.5 + px, abs(d)));
  return col;
}
vec3 flCol(float pos, float j, float t){ return pal(flOff + pos + j*u_plantStep)*mix(1. - u_shade, 1., t); }   // t: 0 at the base, 1 at the tips
// coral: the chain of a branch and all its descendants (length ratio r per level) adds up to the plant's height
vec4 flCoral(vec4 col, vec2 p, float h, float j, float sw, float px){
  float D = floor(u_depth + .5), r = u_ratio, L = h*(1. - r)/(1. - pow(r, D + 1.)), w = u_thick*h;
  float dB = 1e3, tB = 0., dT = 1e3, id = 1.;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float ds = flSeg(p, L, max(w, u_lineW), max(w*r, u_lineW));   // never thinner than the outline, or the finest twigs turn to ink
    if(ds < dB){ dB = ds; tB = fi/max(D, 1.); }
    if(fi >= D){ dT = length(p - vec2(0., L)) - max(w*r*1.7, u_lineW*1.5); break; }   // a rounded tip
    p.y -= L;
    float sd = p.x < 0. ? -1. : 1.;                                    // which of the two branches is nearer
    p.x = abs(p.x); id = id*2. + max(sd, 0.);
    float a = u_branchAngle*(1. + u_asym*(hash11(j*7.3 + id*1.37) - .5)*1.2) + sd*sw*.35*(fi + 1.)/D;   // the sway leans every branch the same way
    p = flRot(p, a); L *= r; w *= r;
  }
  col = flPaint(col, dB, mix(flCol(u_stemPos, j, tB), flCol(u_leafPos, j, tB), smoothstep(0., .6, tB)), px);
  return flPaint(col, dT, flCol(u_tipPos, j, 1.), px);
}
// frond: the spine is an arc of length h turning by bend radians, away from the middle of the layout (side);
// (s, n) = distance along it and off it
vec4 flFrond(vec4 col, vec2 p, float h, float j, float sw, float side, float px){
  float k = (u_bend*side + sw*1.5)/h, w = u_thick*h, sk = k < 0. ? -1. : 1., s, n;
  vec2 q = vec2(p.x*sk, p.y), tp = vec2(0., h); k = abs(k);
  if(k < 1e-3){ s = q.y; n = q.x; }
  else { float R = 1./k; vec2 v = q - vec2(R, 0.); s = atan(v.y, -v.x)*R; n = R - length(v); tp = vec2(R - R*cos(h*k), R*sin(h*k)); }
  float dS = (s >= 0. && s <= h ? abs(n) : min(length(q), length(q - tp))) - w*mix(1., .35, clamp(s/h, 0., 1.));
  // leaves, both sides, angled toward the tip: a leaf can reach many leaf-gaps ahead, so look back (from one
  // gap ahead) until no leaf further back could reach this far: up to 21 gaps at the sliders' extremes
  float N = floor(u_leaves + .5), s0 = .1*h, gap = (h - s0)/N, c0 = floor((s - s0)/gap), dL = 1e3, tL = 0.;
  for(int m = -1; m < 21; m++){
    float i = c0 - float(m); if(i < 0.) break;
    float si = s0 + (i + .5)*gap; if(s - si > u_leafLen*h + w) break; if(i >= N) continue;
    float f = si/h, Ll = u_leafLen*h*(1. - .65*f);
    float phi = u_leafAngle + u_sway*.25*sin(T*floor(u_swayCycles + .5) - f*TAU + j);   // a flutter running up the frond
    vec2 l = vec2(s - si, abs(n) - w*.4), dir = vec2(cos(phi), sin(phi));
    float a = dot(l, dir), t = a/Ll;
    float dl = t > 0. && t < 1. ? abs(dot(l, vec2(-dir.y, dir.x))) - Ll*u_leafW*pow(max(sin(PI*t), 0.), .6) : min(length(l), length(l - dir*Ll));
    if(dl < dL){ dL = dl; tL = f; }
  }
  col = flPaint(col, dL, mix(flCol(u_leafPos, j, .4 + .6*tL), flCol(u_tipPos, j, 1.), smoothstep(.55, 1., tL)), px);
  return flPaint(col, dS, flCol(u_stemPos, j, .7), px);
}
// thistle: stem, curled leaves under the head, a fan of spikes, then the bulb on top of them
vec4 flThistle(vec4 col, vec2 p, float h, float j, float px){
  float w = u_thick*h, rb = h*.13, Ls = u_spikeLen*h*.55;
  vec2 C = vec2(0., h - rb - Ls*.85), c = p - C;
  col = flPaint(col, flSeg(p, C.y, w, w*.75), flCol(u_stemPos, j, .3), px);
  if(u_curls > .5){
    vec2 v = vec2(abs(c.x), c.y) - vec2(rb*1.2, -rb*.6);
    col = flPaint(col, min(flSpiral(vec2(-v.x, v.y), rb*.08, 2.), length(v) - rb*.05) - w*.45, flCol(u_leafPos, j, .6), px);
  }
  float NS = floor(u_spikes + .5), fan = PI*1.25, stp = fan/max(NS - 1., 1.);
  float i = clamp(floor((atan(c.x, c.y) + fan*.5)/stp + .5), 0., NS - 1.), ai = i*stp - fan*.5;
  float Lk = Ls*(.7 + .3*hash11(i*1.9 + j*5.1)) + rb*.4;
  col = flPaint(col, flSeg(flRot(c, ai) - vec2(0., rb*.6), Lk, w*.85, w*.12), flCol(u_tipPos, j, .5 + .5*cos(ai)), px);
  float dB = length(c) - rb, hx = abs(fract((c.x + c.y)/(rb*.42)) - .5) + abs(fract((c.x - c.y)/(rb*.42)) - .5);   // a diamond hatch
  vec3 bc = flCol(u_leafPos, j, 1.)*(.75 + .35*smoothstep(-rb, rb, c.y))*mix(.7, 1., smoothstep(.15, .35, hx));
  return flPaint(col, dB, bc, px);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y; flOff = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  flInk = mix(vec3(.4), vec3(.02), u_ink);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float N = floor(u_count + .5), pl = floor(u_place + .5), kd = floor(u_kind + .5);
  vec2 F = vec2(u_focusX*asp, u_focusY);
  for(int jj = 0; jj < 12; jj++){
    float j = float(jj); if(j >= N) break;
    float u = (j + .5)/N, h = u_size*(1. - u_sizeVar*hash11(j*3.17 + 1.3)), a;
    vec2 root;
    if(pl < .5){ a = u_aim + (u - .5)*u_arc*TAU; root = F + vec2(sin(a), cos(a))*u_spread; }   // on an arc round the focus, growing outward
    else {
      float x = F.x + (u - .5)*2.*u_spread*asp, ln = u_lean*(u - .5)*2.;
      if(pl < 1.5){ root = vec2(x, -1.); a = ln; } else { root = vec2(x, 1.); a = PI - ln; }   // rising from the ground, or hanging from the top
    }
    float sw = u_sway*.35*sin(T*floor(u_swayCycles + .5) + j*u_swayVar*2.4);
    vec2 lp = flRot(p - root, a + sw);
    if(length(lp - vec2(0., h*.5)) > h*1.4 + u_lineW + px) continue;   // well clear of the plant (bent fronds and their leaves included)
    float k = kd > 2.5 ? mod(j, 3.) : kd;
    if(k < .5) col = flCoral(col, lp, h, j, sw, px);
    else if(k < 1.5) col = flFrond(col, lp, h, j, sw, sign(u - .5), px);   // fronds bend outward, mirrored about the middle (the middle one stands straight)
    else col = flThistle(col, lp, h, j, px);
  }
  return bgDone(col);
}`
},
cutout: {
  name:'Image cut-out', kind:'2d', group:'layer', bg:true, image:true,
  params:[
    ['x','Position X',-1,1,.005,0], ['y','Position Y',-1,1,.005,-.1], ['size','Height (share of the frame)',.05,2,.005,.8],
    ['rot','Rotation',-3.1416,3.1416,.005,0], ['flip','Flip left / right',0,1,1,0,B],
    ['mirror','Mirrored pair',0,1,1,0,B], ['gap','Pair spacing (from the middle)',0,1,.005,.45],
    ['bob','Bob',0,.3,.001,0], ['bobCycles','Bobs / loop',1,8,1,1,I],
    ['sway','Sway (radians)',0,.6,.005,0], ['swayCycles','Sways / loop',1,8,1,1,I], ['pivot','Sway pivot: centre to top',0,1,.01,0],
    ['breathe','Breathe',0,.2,.001,0], ['breatheCycles','Breaths / loop',1,8,1,1,I], ['spin','Spin turns / loop',-4,4,1,0,I],
    ['shadow','Drop shadow',0,1,.01,0], ['shadowX','Shadow offset X',-.1,.1,.001,.015], ['shadowY','Shadow offset Y',-.1,.1,.001,-.02], ['shadowSoft','Shadow softness',0,1,.01,.4],
    ['tint','Tint toward the palette',0,1,.01,0], ['tintPos','Tint colour (palette pos)',0,1,.005,0], ['flow','Tint flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{x:'Layout', y:'Layout', size:'Layout', rot:'Layout', flip:'Layout', mirror:'Layout', gap:'Layout', pivot:'Layout',
    bob:'Animation', bobCycles:'Animation', sway:'Animation', swayCycles:'Animation', breathe:'Animation', breatheCycles:'Animation', spin:'Animation',
    shadow:'Glow & effects', shadowX:'Glow & effects', shadowY:'Glow & effects', shadowSoft:'Glow & effects', tint:'Colour & shading', tintPos:'Colour & shading'},
  glsl: `
// Image cut-out: a picture you drop in (a PNG with transparency) placed over an optional transparent
// background, so hand-drawn figures can sit in a procedural tableau. Until one is loaded, a stand-in
// figure shows. Position, height, rotation and a flip; a mirrored pair; gentle motion (bob, sway about
// the centre or the top, breathe, spin); a soft drop shadow; a tint toward a palette colour.
// The texture is premultiplied, mipmapped and its rows flipped (uv.y runs up); samples use an explicit
// level from the pixel's size, so nothing here needs a derivative beyond the pixel width taken once.
// Seamless: bob, sway, breathe and spin are whole cycles, and the tint flows whole palette turns.
vec2 ctRot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
// the stand-in: a head over a flared robe, in image units (height 1, centred)
float ctFigure(vec2 q){
  float head = length(q - vec2(0., .36)) - .1;
  float w = mix(.11, .23, smoothstep(.22, -.5, q.y)), r = .07;
  vec2 e = vec2(abs(q.x) - w + r, q.y - .22 + r);
  float body = max(length(max(e, 0.)) + min(max(e.x, e.y), 0.) - r, -.5 - q.y);   // rounded shoulders, a flat hem
  return smin(head, body, .07);                                                   // joined at the neck
}
// the picture's premultiplied colour and alpha at image coords q (soft widens it, for the shadow)
vec4 ctLook(vec2 q, float lod, float pxI, float soft){
  if(uImgOn > .5){
    vec2 uv = vec2(q.x*uImgSize.y/uImgSize.x + .5, q.y + .5);
    float inb = step(0., uv.x)*step(uv.x, 1.)*step(0., uv.y)*step(uv.y, 1.);   // nothing outside the picture (no smeared edge pixels)
    return textureLod(uImg, uv, lod + soft*5.)*inb;
  }
  if(uImgOn < -.5) return vec4(0.);                                              // still decoding
  float d = ctFigure(q), aw = pxI + soft*.08, a = clamp(.5 - d/aw, 0., 1.);
  vec3 c = vec3(.93, .9, .84)*(.78 + .22*smoothstep(-.5, .46, q.y));
  c = mix(c, vec3(.12), (1. - smoothstep(pxI, 2.5*pxI, abs(d)))*(1. - step(.001, soft)));   // an ink outline (not on the shadow)
  return vec4(c*a, a);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y;
  vec3 col = background(gl_FragCoord.xy/uRes);
  float H = u_size*(1. + u_breathe*sin(T*floor(u_breatheCycles + .5)));
  vec2 c = vec2(u_x*asp, u_y + u_bob*sin(T*floor(u_bobCycles + .5)));
  float a = u_rot + u_sway*sin(T*floor(u_swayCycles + .5)) + T*floor(u_spin + .5);
  vec2 pv = vec2(0., .5*u_pivot);               // the sway's pivot: the picture's centre, or its top edge
  float pxI = px/H, lod = max(0., log2(pxI*uImgSize.y));
  // frame point = pivot + R(a)(image point - pivot), so image point = pivot + R(-a)(frame point - pivot)
  if(u_shadow > 0.){
    vec2 ds = p - c - vec2(u_shadowX, u_shadowY);   // the same light for both copies of a pair
    if(u_mirror > .5) ds.x = abs(ds.x) - u_gap*asp;
    vec2 qs = ctRot(ds/H - pv, -a) + pv; if(u_flip > .5) qs.x = -qs.x;
    col = mix(col, vec3(0.), ctLook(qs, lod, pxI, u_shadowSoft).a*u_shadow*.7);
  }
  vec2 d = p - c;
  if(u_mirror > .5) d.x = abs(d.x) - u_gap*asp;     // a mirrored pair: the right copy, and the left one its mirror image
  vec2 q = ctRot(d/H - pv, -a) + pv; if(u_flip > .5) q.x = -q.x;
  vec4 s = ctLook(q, lod, pxI, 0.);
  if(u_tint > 0.){
    float l = dot(s.rgb, vec3(.299, .587, .114));
    s.rgb = mix(s.rgb, min(pal(u_tintPos + uPhase*(floor(u_flow + .5) + uPalCycles))*l*1.5, vec3(s.a)), u_tint);   // stays premultiplied
  }
  return col*(1. - s.a) + s.rgb;
}`
},
dripCurtain: {
  name:'Drip curtain', kind:'2d', bg:true,
  params:[
    ['streaks','Streaks across the frame',2,60,.5,18], ['stretch','Streak stretch',1,40,.5,14], ['texture','Dry-brush texture',0,1,.01,.5],
    ['cover','Curtain cover (0 = clear)',0,1,.01,1], ['shimmer','Streak shimmer',0,1.5,.01,0], ['shimmerCycles','Shimmers / loop',1,4,1,1,I],
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0],
    ['dripCols','Drip columns',2,48,1,16,I], ['runs','Columns with runs',0,1,.01,.55], ['perCol','Runs per column',1,6,1,2,I],
    ['runLen','Run length (share of its cell)',.05,.95,.005,.45], ['runW','Run width (share of a column)',.05,.45,.005,.28], ['wobble','Column wobble',0,1,.01,.3],
    ['speed','Drip speed (cells / loop)',0,6,1,1,I], ['speedVar','Speed variety (extra cells / loop)',0,3,1,1,I],
    ['glow','Glow',0,2,.01,.9], ['glowW','Glow width',.002,.08,.001,.02], ['stain','Stain left in the column',0,1,.01,.35],
    ['patches','Wood-grain patches',0,6,1,2,I], ['grainPlace','Grain patches: corners · around focus · scattered',0,2,1,0,I],
    ['patchSize','Patch size',.1,1.5,.005,.55], ['patchRing','Ring radius (around focus)',0,1.5,.005,.7],
    ['patchSoft','Patch edge softness',.02,1,.01,.35], ['patchRough','Patch edge roughness',0,1,.01,.4],
    ['band','Grain spacing',.01,.3,.001,.05], ['grainAngle','Grain angle',-3.1416,3.1416,.005,0], ['grainRing','Grain: stripes → rings round the focus',0,1,.01,0],
    ['wave','Grain wave',0,.5,.005,.12], ['waveFreq','Grain waves across the frame',0,8,.05,2], ['warp','Grain knots (noise warp)',0,.6,.005,.15],
    ['grainCycles','Grain wave cycles / loop',-6,6,1,1,I], ['grainLine','Grain line width (px)',.3,4,.05,1.8],
    ['curtainPos','Curtain colour (palette pos)',0,1,.005,0], ['curtainSpan','Curtain colour span',0,1,.005,.3333],
    ['runPos','Run colour (palette pos)',0,1,.005,.5], ['runStep','Second run colour step',-.5,.5,.005,.1667],
    ['grainPos','Grain colour (palette pos)',0,1,.005,.8333], ['grainLinePos','Grain line colour (palette pos)',0,1,.005,.3333],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{streaks:'Shape', stretch:'Shape', texture:'Glow & effects', cover:'Colour & shading', shimmer:'Animation', shimmerCycles:'Animation',
    focusX:'Layout', focusY:'Layout', dripCols:'Layout', runs:'Shape', perCol:'Layout', runLen:'Shape', runW:'Shape', wobble:'Shape',
    speed:'Animation', speedVar:'Animation', glow:'Glow & effects', glowW:'Glow & effects', stain:'Glow & effects',
    patches:'Layout', grainPlace:'Layout', patchSize:'Layout', patchRing:'Layout', patchSoft:'Shape', patchRough:'Shape',
    band:'Shape', grainAngle:'Layout', grainRing:'Shape', wave:'Shape', waveFreq:'Shape', warp:'Shape', grainCycles:'Animation', grainLine:'Glow & effects',
    curtainPos:'Colour & shading', curtainSpan:'Colour & shading', runPos:'Colour & shading', runStep:'Colour & shading',
    grainPos:'Colour & shading', grainLinePos:'Colour & shading'},
  glsl: `
// Drip curtain: a painted backdrop of tall streaks, glowing runs of paint sliding down it, and soft
// patches of wavy wood grain.
//   streaks: value noise stretched tall, mapped onto a span of the palette, with a dry-brush texture;
//   runs: in a share of the drip columns, a bright bulb with a tapering tail slides down each cell,
//     glowing, and leaves a faint stain down its column;
//   wood grain: stripes (or rings round the focus) bent by the marbling scene's wave comb and a noise
//     warp, shown inside soft, ragged patches in the corners, round the focus or scattered.
// Seamless: the cells tile each column and runs slide a whole number of cells per loop, the grain
// waves travel whole cycles, the shimmer circles back, and colour flows whole palette turns.
const vec2 DC_CORNER[6] = vec2[6](vec2(-1., 1.), vec2(1., -1.), vec2(1., 1.), vec2(-1., -1.), vec2(-1., 0.), vec2(1., 0.));
float dcRun(vec2 q, float L, float rw){           // q.x across the column, q.y up from the run's leading edge
  float head = length(vec2(q.x, q.y - rw)) - rw;
  float t = clamp((q.y - rw)/(L - rw), 0., 1.);
  float tail = length(vec2(q.x, q.y - clamp(q.y, rw, L))) - mix(rw*.72, rw*.18, t);
  return min(head, tail);
}
vec3 image(vec2 p){
  float asp = uRes.x/uRes.y; vec2 F = vec2(u_focusX*asp, u_focusY);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  // the grain field comes first, so its pixel width shares the one derivative call
  vec2 D = vec2(cos(u_grainAngle), sin(u_grainAngle)), Nn = vec2(-D.y, D.x);
  vec2 w = p - D*u_wave*sin(u_waveFreq*PI*dot(p, Nn) + T*floor(u_grainCycles + .5));   // wave comb: slides along D, waving across it
  w += (vec2(vnoise3(vec3(p*2.3, 5.1)), vnoise3(vec3(p*2.3, 9.7))) - .5)*u_warp;
  float gf = mix(dot(w, D), length((w - F)*vec2(1., 1.6)), u_grainRing)/u_band;
  vec3 fw = fwidth(vec3(p, gf));                   // once, outside every branch
  float px = length(fw.xy) + 1e-6, gw = fw.z + 1e-6;
  // streaks: tall noise over a span of the palette, a dry brush dragged down it
  float sx = p.x/asp*.5*u_streaks, sy = p.y*.5*u_streaks/u_stretch;
  vec3 sh = vec3(0., sin(T*floor(u_shimmerCycles + .5)), cos(T*floor(u_shimmerCycles + .5)))*u_shimmer;
  float n = smoothstep(.2, .8, vnoise3(vec3(sx, sy, 1.3) + sh)*.65 + vnoise3(vec3(sx*2.3, sy*2.3, 4.1) + sh*1.7)*.35);
  vec3 cur = pal(off + u_curtainPos + n*u_curtainSpan)*(1. + u_texture*(vnoise3(vec3(sx*5., p.y*1.2, 7.7)) - .5)*.6);
  vec4 col = bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.), cur, u_cover);
  // wood-grain patches
  float NP = floor(u_patches + .5), gp = floor(u_grainPlace + .5), mask = 0.;
  float rough = (vnoise3(vec3(p*3.1, 2.2)) - .5)*u_patchRough;
  for(int i = 0; i < 6; i++){
    float k = float(i); if(k >= NP) break;
    vec2 c;
    if(gp < .5) c = DC_CORNER[i]*vec2(asp, 1.)*.92;
    else if(gp < 1.5){ float a = TAU*k/NP + .4; c = F + vec2(cos(a), sin(a))*u_patchRing; }
    else c = (vec2(hash12(vec2(k, 3.7)), hash12(vec2(k, 8.1)))*2. - 1.)*vec2(asp, 1.)*.8;
    float d = length(p - c)/(u_patchSize*(1. - .25*hash11(k*7.3 + 2.))) + rough;
    mask = max(mask, 1. - smoothstep(1. - u_patchSoft, 1., d));
  }
  if(mask > 0.){
    float fine = smoothstep(.6, .2, gw);           // grain finer than a pixel settles to its average
    float line = (1. - smoothstep(0., u_grainLine, abs(gf - floor(gf + .5))/gw))*fine;
    vec3 wood = pal(off + u_grainPos)*(1. - .22*fine*(.5 + .5*cos(TAU*gf)));
    col = bgOver(col, mix(wood, pal(off + u_grainLinePos), line*.85), mask);
  }
  // runs: each column is cut into cells that tile the frame height; a run slides whole cells per loop
  float NC = floor(u_dripCols + .5), cw = 2.*asp/NC, Pd = 2./floor(u_perCol + .5);
  float S = floor(u_speed + .5), SV = floor(u_speedVar + .5), ci0 = floor((p.x + asp)/cw);
  vec3 halo = vec3(0.);
  for(int jj = -1; jj <= 1; jj++){                 // a run's glow reaches into the next column
    float ci = ci0 + float(jj);
    if(hash11(ci*1.71 + 3.3) >= u_runs) continue;
    float spd = S + floor(hash11(ci*2.93 + 1.1)*(SV + 1.))*sign(S);   // whole cells per loop
    float ly = mod(p.y + 1. + uPhase*spd*Pd + hash11(ci*5.17 + .7)*Pd, Pd);
    float xc = (ci + .5)*cw - asp + u_wobble*cw*.25*sin(p.y*2.1 + ci*1.9);
    vec3 rc = pal(off + u_runPos + floor(hash11(ci*8.3 + .2)*2.)*u_runStep);
    float rw = min(u_runW*cw, .4*Pd), L = min(max(u_runLen*Pd, 2.2*rw), Pd - .2*rw), x = p.x - xc;   // the run fits its cell
    float reach = 1. - smoothstep(cw, 1.5*cw, abs(p.x - (ci + .5)*cw + asp));   // gone before the column two over takes its place
    float d = min(dcRun(vec2(x, ly), L, rw), dcRun(vec2(x, ly - Pd), L, rw));   // this cell's run, and the head of the one above
    col = bgOver(col, rc, u_stain*.3*exp(-x*x/(rw*rw*.5))*reach);
    float core = clamp(.5 - d/px, 0., 1.);
    col = bgOver(col, mix(rc, vec3(1.), .35*(1. - smoothstep(-rw*.6, 0., d))), core);
    halo += rc*u_glow*.6*exp(-max(d, 0.)/u_glowW)*reach;
  }
  return bgDone(col + vec4(halo, 0.));
}`
},
ribbons: {
  name:'Ribbons', kind:'2d', bg:true,
  params:[
    ['path','Path: loop · figure-eight · S-curve',0,2,1,0,I], ['ribbons','Ribbons',1,3,1,1,I],
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0],
    ['size','Path size',.1,1.5,.005,.62], ['stretch','Path stretch (wide ↔ narrow)',.3,3,.01,1.4], ['squash','Loop tilt (flattening)',.1,1,.005,.45],
    ['angle','Path angle',-3.1416,3.1416,.005,0], ['spread','Turn between ribbons',0,3.1416,.005,1.0472], ['sizeStep','Size step per ribbon',-.3,.3,.005,-.08],
    ['width','Ribbon width',.01,.4,.001,.12], ['pinch','Narrowest (share of the width)',0,1,.01,.08],
    ['twists','Twists around the path',0,8,1,3,I], ['twistPhase','Twist phase',-3.1416,3.1416,.005,0], ['roll','Twist rolls (turns / loop)',-4,4,1,1,I],
    ['wave','Wave',0,.3,.002,.05], ['waves','Waves around the path',1,12,1,4,I], ['waveCycles','Wave travel (cycles / loop)',-6,6,1,1,I],
    ['spin','Path turns / loop',-3,3,1,0,I], ['segments','Smoothness (segments)',16,96,1,64,I],
    ['gloss','Gloss',0,1.5,.01,.6], ['sheen','Edge sheen',0,1.5,.01,.7], ['backDark','Back-face darkness',0,1,.01,.45], ['lineW','Outline width',0,.015,.0005,.002],
    ['frontPos','Front colour (palette pos)',0,1,.005,0], ['backPos','Back colour (palette pos)',0,1,.005,.1667],
    ['sheenPos','Sheen colour (palette pos)',0,1,.005,.5], ['ribbonStep','Colour step per ribbon',-.5,.5,.005,.3333],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{path:'Shape', ribbons:'Shape', focusX:'Layout', focusY:'Layout', size:'Layout', stretch:'Layout', squash:'Layout', angle:'Layout', spread:'Layout', sizeStep:'Layout',
    width:'Shape', pinch:'Shape', twists:'Shape', twistPhase:'Shape', roll:'Animation', wave:'Shape', waves:'Shape', waveCycles:'Animation', spin:'Animation', segments:'Shape',
    gloss:'Glow & effects', sheen:'Glow & effects', backDark:'Colour & shading', lineW:'Glow & effects',
    frontPos:'Colour & shading', backPos:'Colour & shading', sheenPos:'Colour & shading', ribbonStep:'Colour & shading'},
  glsl: `
// Ribbons: thick bands curling round the shared focal point along closed paths (a tilted loop, a
// figure-eight or a looped S), twisting so their width pinches.
//   Each ribbon is a closed polyline of capsules; its width is scaled by |cos(twist)| (a flat band seen
//   turning edge-on), the face showing is the front or the back (darker) by the sign of cos(twist),
//   with gloss where the band faces the light and a coloured sheen along its edges.
//   Where a path crosses itself or another ribbon, the nearer strand (its depth along the path) is
//   drawn over the farther one; the two nearest strands are kept so crossings stay antialiased.
// Seamless: whole twists round the path, rolling whole turns; a wave travelling whole cycles; the path
// turning whole turns; colour flowing whole palette turns.
float rbOff, rbFit;
vec3 rbNode(float pth, float th, out vec2 der){   // unit path: xy, and z (depth: + is nearer)
  if(pth < .5){ der = vec2(-sin(th), cos(th)*u_squash); return vec3(cos(th), sin(th)*u_squash, -sin(th)); }
  if(pth < 1.5){ der = vec2(cos(th), cos(2.*th)); return vec3(sin(th), .5*sin(2.*th), cos(th)); }
  der = vec2(cos(th), 1.35*cos(3.*th + .5)); return vec3(sin(th), .45*sin(3.*th + .5), cos(th));
}
float rbTw(float s, float j){ return TAU*floor(u_twists + .5)*s + T*floor(u_roll + .5) + u_twistPhase + j*1.3; }
float rbHalf(float s, float j){ return .5*u_width*rbFit*(u_pinch + (1. - u_pinch)*abs(cos(rbTw(s, j)))); }
bool rbSame(vec4 a, float ja, vec4 b, float jb){ return ja == jb && abs(fract(a.y - b.y + .5) - .5) < .08; }   // the same strand of the same ribbon
void rbHit(inout vec4 h1, inout float j1, inout vec4 h2, inout float j2, vec4 c, float j){   // keep the two nearest strands (h: z, s, d, half width)
  if(rbSame(c, j, h1, j1)){ if(c.w - c.z > h1.w - h1.z) h1 = c; return; }   // the same strand: keep the sample it sits deepest in
  if(c.x > h1.x){ if(!rbSame(h1, j1, h2, j2) || h1.x > h2.x){ h2 = h1; j2 = j1; } h1 = c; j1 = j; return; }
  if(rbSame(c, j, h2, j2)){ if(c.w - c.z > h2.w - h2.z) h2 = c; return; }
  if(c.x > h2.x){ h2 = c; j2 = j; }
}
vec3 rbShade(vec4 h, float j, float px){
  float tw = rbTw(h.y, j), c = cos(tw), across = clamp(h.z/h.w, 0., 1.);
  vec3 base = c >= 0. ? pal(rbOff + u_frontPos + j*u_ribbonStep) : pal(rbOff + u_backPos + j*u_ribbonStep)*(1. - u_backDark);
  vec3 col = base*mix(.55, 1., abs(c));                                  // a band turned edge-on catches less light
  col += vec3(u_gloss*pow(max(cos(tw - .8), 0.), 12.)*(1. - across*across));   // gloss where the face turns to the light
  col += pal(rbOff + u_sheenPos)*u_sheen*smoothstep(.45, 1., across);   // coloured sheen along the edges
  return mix(col, vec3(.02), (1. - smoothstep(u_lineW, u_lineW + px, h.w - h.z))*step(1e-4, u_lineW));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y; vec2 F = vec2(u_focusX*asp, u_focusY);
  rbFit = min(1., asp);                          // a narrow frame shrinks the ribbons to fit across it
  rbOff = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float NR = floor(u_ribbons + .5), N = floor(u_segments + .5), pth = floor(u_path + .5);
  float wph = T*floor(u_waveCycles + .5), K = floor(u_waves + .5);
  vec4 h1 = vec4(-1e9, 0., 1e9, 0.), h2 = h1; float j1 = -1., j2 = -1.;
  for(int jj = 0; jj < 3; jj++){
    float j = float(jj); if(j >= NR) break;
    float R = u_size*rbFit*max(1. + j*u_sizeStep, .1), wv = u_wave*rbFit;
    vec2 sc = vec2(R*u_stretch, R);
    if(length(p - F) > length(sc) + wv + .5*u_width*rbFit + u_lineW + px) continue;   // well clear of this ribbon
    mat2 M = rot(u_angle + j*u_spread + T*floor(u_spin + .5));
    vec2 A = vec2(0.); float sA = 0.;
    for(int i = 0; i <= 96; i++){
      float s = float(i)/N; if(s > 1.) break;
      vec2 der; vec3 nd = rbNode(pth, TAU*s, der);
      vec2 tg = M*(der*sc), nrm = normalize(vec2(-tg.y, tg.x) + 1e-9);
      vec2 B = F + M*(nd.xy*sc) + nrm*wv*sin(TAU*K*s - wph + j*2.1);
      if(i > 0){
        vec2 ab = B - A; float t = clamp(dot(p - A, ab)/max(dot(ab, ab), 1e-12), 0., 1.), sm = mix(sA, s, t);
        float d = length(p - A - ab*t), hw = rbHalf(sm, j);
        if(d < hw + px){ vec2 dd; float z = rbNode(pth, TAU*sm, dd).z + j*.01; rbHit(h1, j1, h2, j2, vec4(z, sm, d, hw), j); }
      }
      A = B; sA = s;
    }
  }
  if(j2 > -.5) col = bgOver(col, rbShade(h2, j2, px), clamp((h2.w - h2.z)/px + .5, 0., 1.));
  if(j1 > -.5) col = bgOver(col, rbShade(h1, j1, px), clamp((h1.w - h1.z)/px + .5, 0., 1.));
  return bgDone(col);
}`
},
drops: {
  name:'Drops & splatter', kind:'2d', bg:true,
  params:[
    ['mode','Drops: hanging · seed stream · splatter',0,2,1,0,I],
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0],
    ['size','Drop size',.005,.15,.001,.045], ['stretch','Tip length (share of the size)',0,4,.01,1.3], ['sizeVar','Size variety',0,1,.01,.35],
    ['cols','Hanging columns',2,40,1,12,I], ['rows','Hanging rows',1,4,1,1,I], ['rowGap','Gap between rows',.1,1,.005,.45],
    ['hangY','Top row height',.4,1.2,.005,1], ['falls','Falls / loop',1,4,1,1,I], ['swell','Share of each fall spent swelling',.2,.95,.01,.7],
    ['colJitter','Column jitter',0,1,.01,.3],
    ['seeds','Seeds per arm',4,48,1,24,I], ['arms','Stream arms',1,4,1,2,I], ['turns','Spiral turns',.25,3,.01,1.25],
    ['inner','Inner radius',0,1,.005,.12], ['outer','Outer radius',.1,1.5,.005,.85], ['taper','Inner seed size (share)',.1,1,.01,.35],
    ['slide','Slide (spacings / loop)',-8,8,1,2,I], ['spin','Stream turns / loop',-2,2,1,0,I],
    ['wobble','Stream wobble',0,.2,.002,.03], ['wobbleWaves','Wobble waves along the stream',0,12,1,3,I],
    ['bursts','Bursts',1,6,1,3,I], ['spread','Burst spread from the focus',0,1.5,.005,.55], ['droplets','Droplets per burst',4,24,1,14,I],
    ['reach','Burst reach',.05,1,.005,.38], ['splash','Centre splash',0,1,.01,.5], ['rate','Bursts / loop (each site)',1,4,1,1,I],
    ['pop','Pop speed',1,30,.1,8], ['hold','Stays before fading',0,.95,.01,.6],
    ['onBeat','Fire bursts on the beat',0,1,1,0,B], ['beats','Beats / loop',1,32,1,4,I],
    ['gloss','Gloss highlight',0,1.5,.01,.7], ['shade','Edge shading',0,1,.01,.45], ['lineW','Outline width',0,.01,.0005,.0015],
    ['dropPos','Drop colour (palette pos)',0,1,.005,0], ['dropStep','Colour step (row · arm · burst)',-.5,.5,.005,.1667],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{mode:'Shape', focusX:'Layout', focusY:'Layout', size:'Shape', stretch:'Shape', sizeVar:'Shape',
    cols:'Layout', rows:'Layout', rowGap:'Layout', hangY:'Layout', falls:'Animation', swell:'Animation', colJitter:'Layout',
    seeds:'Layout', arms:'Layout', turns:'Shape', inner:'Layout', outer:'Layout', taper:'Shape', slide:'Animation', spin:'Animation',
    wobble:'Shape', wobbleWaves:'Shape', bursts:'Layout', spread:'Layout', droplets:'Shape', reach:'Shape', splash:'Shape',
    rate:'Animation', pop:'Animation', hold:'Animation', onBeat:'Beat', beats:'Beat',
    gloss:'Glow & effects', shade:'Colour & shading', lineW:'Glow & effects', dropPos:'Colour & shading', dropStep:'Colour & shading'},
  glsl: `
// Drops & splatter: glossy teardrops in three behaviours.
//   hanging: rows of drops hang from the top, swell and stretch, then let go and fall out of the frame;
//   seed stream: teardrops flow along a spiral round the focal point, tips trailing, growing outward;
//   splatter: bursts of droplets fly out round a lobed splash, tips pointing back at its centre, then fade.
// Each teardrop is a disc with a cone tangent to it (an exact distance), shaded darker at its edge, with a
// highlight and an outline.
// Seamless: each drop falls a whole number of times per loop, seeds slide whole spacings (and fade in and
// out at the ends of the stream), bursts restart a whole number of times (or on every beat) at sites
// keyed by their cycle, and colour flows whole palette turns.
float dsTear(vec2 q, float r, float h){          // bulb of radius r at the origin, tip at (0, h), h > r
  q.x = abs(q.x);
  float s = r/h, c = sqrt(1. - s*s);
  vec2 v = q - vec2(0., h);
  float t = dot(v, vec2(s, -c));                  // along the cone side from the tip
  if(t < 0.) return length(v);                    // beyond the tip
  if(t > h*c) return length(q) - r;               // past the tangent point: the bulb
  return dot(v, vec2(c, s));
}
vec4 dsShade(vec4 col, vec2 p, float d, vec2 c, float r, vec3 base, float a, float px){
  float cov = clamp(.5 - d/px, 0., 1.)*a;
  if(cov <= 0.) return col;
  float s = clamp(-d/max(r, 1e-4), 0., 1.);
  vec3 dc = base*(1. - u_shade*.7*(1. - s)*(1. - s));                         // darker toward the rim
  dc += vec3(u_gloss*(1. - smoothstep(.1*r, .3*r + px, length(p - c - vec2(-.32, .34)*r))));   // highlight, lit from the top left
  dc = mix(dc, vec3(.02), (1. - smoothstep(u_lineW, u_lineW + px, -d))*step(1e-4, u_lineW));
  return bgOver(col, dc, cov);
}
vec4 dsDrop(vec4 col, vec2 p, vec2 c, vec2 up, float r, float h, vec3 base, float a, float px){   // up: toward the tip
  vec2 q = p - c; float b = h + px + u_lineW;
  if(r < 1e-4 || dot(q, q) > b*b) return col;
  return dsShade(col, p, dsTear(vec2(dot(q, vec2(up.y, -up.x)), dot(q, up)), r, h), c, r, base, a, px);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, fit = min(1., asp); vec2 F = vec2(u_focusX*asp, u_focusY);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float md = floor(u_mode + .5);
  if(md < .5){
    // hanging: each drop swells from nothing at its hang point, stretching, then falls clear of the frame
    float NC = floor(u_cols + .5), cw = 2.*asp/NC, NR = floor(u_rows + .5), fl = floor(u_falls + .5);
    for(int kk = 0; kk < 4; kk++){
      float k = float(kk); if(k >= NR) break;
      float y0 = u_hangY - k*u_rowGap, sh = mod(k, 2.)*.5*cw, ci0 = floor((p.x + asp - sh)/cw);
      vec3 base = pal(off + u_dropPos + k*u_dropStep);
      for(int jj = -1; jj <= 1; jj++){             // a drop can lean into the next column
        float ci = ci0 + float(jj), hs = ci*1.37 + k*17.1;
        float xc = (ci + .5)*cw - asp + sh + u_colJitter*cw*.3*(2.*hash11(hs + .5) - 1.);
        float R = min(u_size*(1. - u_sizeVar*hash11(hs + 2.7)), cw);
        float ph = fract(uPhase*fl + hash11(hs + 4.1)), r, h, yc;
        if(ph < u_swell){ float u = ph/u_swell; r = R*pow(u, .6); h = r*(1.001 + u_stretch*(.4 + .6*u)); yc = y0 - h; }
        else { float tf = (ph - u_swell)/(1. - u_swell); r = R; h = R*(1.001 + u_stretch); yc = y0 - h - tf*tf*(y0 + 1.6 + h + 2.*R); }
        col = dsDrop(col, p, vec2(xc, yc), vec2(0., 1.), r, h, base, 1., px);
      }
    }
  } else if(md < 1.5){
    // seed stream: seeds slide along a spiral, smallest at the inner end, fading in and out at its ends
    float NA = floor(u_arms + .5), N = floor(u_seeds + .5), sl = floor(u_slide + .5), dirn = sl < 0. ? -1. : 1.;
    float rot0 = T*floor(u_spin + .5), WW = floor(u_wobbleWaves + .5);
    if(length(p - F) <= max(u_inner, u_outer)*fit + u_wobble*fit + u_size*(2. + u_stretch) + px){
      for(int aa = 0; aa < 4; aa++){
        float a = float(aa); if(a >= NA) break;
        vec3 base = pal(off + u_dropPos + a*u_dropStep);
        for(int m = 0; m < 48; m++){
          float fm = float(m); if(fm >= N) break;
          float s = fract((fm + uPhase*sl)/N);
          float th = TAU*a/NA + rot0 + u_turns*TAU*s, rho = mix(u_inner, u_outer, s)*fit;
          vec2 er = vec2(cos(th), sin(th)), et = vec2(-er.y, er.x);
          vec2 dir = normalize((u_outer - u_inner)*fit*er + rho*u_turns*TAU*et + 1e-9);
          vec2 c = F + rho*er + vec2(-dir.y, dir.x)*u_wobble*fit*sin(TAU*WW*s + a*2.1);
          float r = u_size*mix(u_taper, 1., s)*smoothstep(0., .06, s)*(1. - smoothstep(.94, 1., s));
          col = dsDrop(col, p, c, -dir*dirn, r, r*(1.001 + u_stretch), base, 1., px);
        }
      }
    }
  } else {
    // splatter: each burst throws droplets out from a lobed splash, then fades and restarts somewhere new
    float NB = floor(u_bursts + .5), D = floor(u_droplets + .5), RF = u_reach*fit, RT = floor(u_rate + .5);
    for(int bb = 0; bb < 6; bb++){
      float b = float(bb); if(b >= NB) break;
      float cyc = u_onBeat > .5 ? uPhase*floor(u_beats + .5) : uPhase*RT + hash11(b*3.1 + .4);
      float ph = fract(cyc), key = u_onBeat > .5 ? floor(cyc) : mod(floor(cyc), RT);
      float sd = b*7.13 + key*13.7 + 1.;
      float ang = TAU*(b/NB + .35*hash11(sd)), rad = u_spread*fit*(NB < 1.5 ? hash11(sd + 1.3) : .4 + .6*hash11(sd + 1.3));
      vec2 cB = F + rad*vec2(cos(ang), sin(ang)), q = p - cB;
      if(length(q) > RF*1.3 + u_size*(2. + u_stretch) + px) continue;
      float e = 1. - exp(-ph*u_pop), grow = 1. - exp(-2.*ph*u_pop), fade = 1. - smoothstep(u_hold, 1., ph);
      vec3 base = pal(off + u_dropPos + b*u_dropStep);
      float aq = atan(q.y, q.x), rr = u_splash*RF*.35*sqrt(e)*(1. + .22*sin(5.*aq + sd) + .12*sin(9.*aq + 2.*sd));
      if(rr > 1e-4) col = dsShade(col, p, length(q) - rr, cB, rr, base, fade, px);
      for(int i = 0; i < 24; i++){
        float fi = float(i); if(fi >= D) break;
        float hi = sd + fi*1.7, spray = step(2.5, mod(fi, 3.));   // every third is a small round spray dot, thrown further
        float a = TAU*(fi + .6*hash11(hi))/D, dist = RF*(.3 + .7*hash11(hi + 2.3))*e;
        float r = u_size*(1. - u_sizeVar*hash11(hi + 3.9))*(1. - .45*dist/RF)*grow*(1. - .55*spray);
        vec2 dir = vec2(cos(a), sin(a));
        col = dsDrop(col, p, cB + dir*dist*(1. + .25*spray), -dir, r, r*(1.001 + u_stretch*(1. - spray)*e), base, fade, px);
      }
    }
  }
  return bgDone(col);
}`
},
gems: {
  name:'Gems', kind:'2d', bg:true,
  params:[
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0],
    ['count','Crystals',0,12,1,7,I], ['shape','Crystal: bipyramid · shard · mixed',0,2,1,2,I], ['facets','Facets around',3,8,1,6,I],
    ['size','Crystal size',.02,.4,.001,.13], ['sizeVar','Size variety',0,1,.01,.4], ['elong','Crystal length (× width)',1,5,.01,2.6],
    ['place','Placement: upper third · round the focus · scattered · rain',0,3,1,0,I], ['ring','Ring radius (round the focus)',.1,1.5,.005,.6],
    ['lean','Lean',0,1.5708,.005,.5], ['tiltX','Tilt toward you',0,1.2,.005,.35],
    ['turns','Crystal turns / loop',0,4,1,1,I], ['bob','Bob',0,.1,.001,.02], ['bobCycles','Bobs / loop',1,4,1,1,I], ['rainFalls','Rain: falls / loop',1,4,1,1,I],
    ['poly','Polyhedron: none · icosahedron · dodecahedron',0,2,1,0,I], ['polySize','Polyhedron size',.05,.9,.005,.3],
    ['polyLift','Polyhedron height above the focus',-1,1,.005,.45], ['polyTilt','Polyhedron axis tilt',0,1.5708,.005,.45],
    ['polyTurns','Polyhedron turns / loop',-3,3,1,1,I], ['tumble','Polyhedron tumbles / loop',-2,2,1,0,I],
    ['gloss','Gloss',0,2,.01,.8], ['inner','Inner glow (thick parts)',0,1,.01,.35], ['lineW','Facet line width',0,.01,.0005,.0015],
    ['glow','Crystal edge glow',0,2,.01,.3], ['polyGlow','Polyhedron edge glow',0,3,.01,1.2], ['glowW','Glow width',.002,.08,.001,.015],
    ['polyDark','Polyhedron face darkness',0,1,.01,.85],
    ['crystalPos','Crystal colour (palette pos)',0,1,.005,0], ['crystalStep','Colour step per crystal',-.5,.5,.005,.1667],
    ['rimPos','Rim light colour (palette pos)',0,1,.005,.5], ['glowPos','Crystal line colour (palette pos)',0,1,.005,.3333],
    ['polyPos','Polyhedron face colour (palette pos)',0,1,.005,.8333], ['edgePos','Polyhedron edge colour (palette pos)',0,1,.005,.5],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{focusX:'Layout', focusY:'Layout', count:'Layout', shape:'Shape', facets:'Shape', size:'Shape', sizeVar:'Shape', elong:'Shape',
    place:'Layout', ring:'Layout', lean:'Layout', tiltX:'Layout', turns:'Animation', bob:'Animation', bobCycles:'Animation', rainFalls:'Animation',
    poly:'Shape', polySize:'Layout', polyLift:'Layout', polyTilt:'Layout', polyTurns:'Animation', tumble:'Animation',
    gloss:'Glow & effects', inner:'Glow & effects', lineW:'Glow & effects', glow:'Glow & effects', polyGlow:'Glow & effects', glowW:'Glow & effects',
    polyDark:'Colour & shading', crystalPos:'Colour & shading', crystalStep:'Colour & shading', rimPos:'Colour & shading', glowPos:'Colour & shading',
    polyPos:'Colour & shading', edgePos:'Colour & shading'},
  glsl: `
// Gems: floating faceted crystals and a dark polyhedron with glowing edges.
//   Every gem is a convex solid cut by flat face planes: a crystal's faces turn round its axis between
//   the knots of its profile (a bipyramid, or a shard: a prism with a long point and a short one), the
//   icosahedron's faces look along the dodecahedron's vertices and the dodecahedron's along the
//   icosahedron's. A straight ray toward the viewer enters at the nearest front-facing plane and leaves at
//   the farthest back-facing one; it misses when they cross, and the gap over its slope is the distance to
//   the outline. On the face hit, the distance to the nearest other plane (across the face) finds the
//   facet edges. Facets are flat-shaded from fixed lights.
// Seamless: crystals turn and bob whole cycles, rain falls whole spans, the polyhedron turns and tumbles
// whole turns, and colour flows whole palette turns.
const vec3 GM_ICO[12] = vec3[12](vec3(0., .525731, .850651), vec3(.525731, .850651, 0.), vec3(.850651, 0., .525731), vec3(0., .525731, -.850651), vec3(.525731, -.850651, 0.), vec3(-.850651, 0., .525731), vec3(0., -.525731, .850651), vec3(-.525731, .850651, 0.), vec3(.850651, 0., -.525731), vec3(0., -.525731, -.850651), vec3(-.525731, -.850651, 0.), vec3(-.850651, 0., -.525731));
const vec3 GM_DOD[20] = vec3[20](vec3(.57735, .57735, .57735), vec3(.57735, .57735, -.57735), vec3(.57735, -.57735, .57735), vec3(.57735, -.57735, -.57735), vec3(-.57735, .57735, .57735), vec3(-.57735, .57735, -.57735), vec3(-.57735, -.57735, .57735), vec3(-.57735, -.57735, -.57735), vec3(0., .356822, .934172), vec3(.356822, .934172, 0.), vec3(.934172, 0., .356822), vec3(0., .356822, -.934172), vec3(.356822, -.934172, 0.), vec3(-.934172, 0., .356822), vec3(0., -.356822, .934172), vec3(-.356822, .934172, 0.), vec3(.934172, 0., -.356822), vec3(0., -.356822, -.934172), vec3(-.356822, -.934172, 0.), vec3(-.934172, 0., -.356822));
float gmOff;
mat3 gmRx(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 gmRy(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 gmRz(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
// face plane i (n·x = d) of a gem: kind 0 bipyramid, 1 shard (L long, rho wide), 2 icosahedron, 3 dodecahedron (L the circumradius)
float gmPlane(float kind, float nf, int i, float L, float rho, out vec3 n){
  if(kind > 2.5){ n = GM_ICO[i]; return .7946545*L; }
  if(kind > 1.5){ n = GM_DOD[i]; return .7946545*L; }
  float j = floor(float(i)/nf), k = float(i) - j*nf, m = TAU*(k + .5)/nf, c = cos(PI/nf);
  vec2 A, B;                                       // profile knots: (height, radius)
  if(kind < .5){ A = j < .5 ? vec2(-.4*L, 0.) : vec2(0., rho); B = j < .5 ? vec2(0., rho) : vec2(.6*L, 0.); }
  else { A = j < .5 ? vec2(-.3*L, 0.) : j < 1.5 ? vec2(-.18*L, rho) : vec2(.32*L, rho); B = j < .5 ? vec2(-.18*L, rho) : j < 1.5 ? vec2(.32*L, rho) : vec2(.5*L, 0.); }
  float dv = B.x - A.x, dr = (B.y - A.y)*c, ln = length(vec2(dv, dr));   // a face sits cos(pi/n) in from its ring's corners
  n = vec3(cos(m)*dv, -dr, sin(m)*dv)/ln;
  return (dv*A.y*c - dr*A.x)/ln;
}
vec4 gmGem(vec4 col, vec2 q, mat3 M, float kind, float nf, float L, float rho, vec3 base, vec3 lc, float glow, float px){
  int NP = kind < .5 ? int(2.*nf) : kind < 1.5 ? int(3.*nf) : kind < 2.5 ? 20 : 12;
  float zf = 1e9, zb = -1e9, zs[24]; vec2 gr[24]; bool fr[24]; vec3 nF = vec3(0., 0., 1.); int fi = -1;
  for(int i = 0; i < 24; i++){                     // the ray (q, z) toward the viewer: inside every plane between zb and zf
    if(i >= NP) break;
    vec3 n; float d = gmPlane(kind, nf, i, L, rho, n); n = M*n;
    float nz = n.z >= 0. ? max(n.z, 1e-4) : min(n.z, -1e-4);
    zs[i] = (d - dot(n.xy, q))/nz; gr[i] = -n.xy/nz; fr[i] = n.z >= 0.;   // where the ray crosses the plane, and how that moves across the screen
    if(n.z >= 0.){ if(zs[i] < zf){ zf = zs[i]; nF = n; fi = i; } } else zb = max(zb, zs[i]);
  }
  float ds = -1e9;                                 // each front/back pair bounds the outline by a line: the farthest is the distance to it
  for(int f = 0; f < 24; f++){
    if(f >= NP) break;
    if(!fr[f]) continue;
    for(int b = 0; b < 24; b++){
      if(b >= NP) break;
      if(fr[b]) continue;
      ds = max(ds, (zs[b] - zs[f])/max(length(gr[b] - gr[f]), 1e-6));
    }
  }
  float g = zb - zf;
  float e = max(ds, 0.);
  if(ds < px){
    vec3 P = vec3(q, zf); float ef = 1e9;
    for(int i = 0; i < 24; i++){                   // across the face hit, the nearest other plane is the nearest facet edge
      if(i >= NP) break;
      if(i == fi) continue;
      vec3 n; float d = gmPlane(kind, nf, i, L, rho, n); n = M*n;
      float cn = dot(n, nF);
      ef = min(ef, (d - dot(n, P))/sqrt(max(1. - cn*cn, 1e-6)));
    }
    vec3 L1 = normalize(vec3(-.5, .7, .6)), L2 = normalize(vec3(.75, -.3, .45));
    float dif = max(dot(nF, L1), 0.), rim = max(dot(nF, L2), 0.), spec = pow(max(dot(reflect(-L1, nF), vec3(0., 0., 1.)), 0.), 24.);
    vec3 fc;
    if(kind < 1.5){
      fc = base*(.28 + .85*dif) + pal(gmOff + u_rimPos)*.55*rim*rim + vec3(u_gloss*spec);
      fc = mix(fc, lc, u_inner*.6*clamp(-g/(2.*rho), 0., 1.));                   // thicker crystal glows from inside
    } else fc = base*(1. - u_polyDark)*(.35 + .65*dif) + vec3(u_gloss*.5*spec);
    fc = mix(fc, lc, (1. - smoothstep(u_lineW, u_lineW + px, ef))*step(1e-4, u_lineW));
    col = bgOver(col, fc, clamp(.5 - ds/px, 0., 1.));
    if(ds < 0.) e = ef;
  }
  return col + vec4(lc*glow*exp(-e/u_glowW), 0.);
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, fit = min(1., asp); vec2 F = vec2(u_focusX*asp, u_focusY);
  gmOff = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float reach = 6.*u_glowW + px;
  // the polyhedron, behind the crystals
  float pk = floor(u_poly + .5);
  if(pk > .5){
    float R = u_polySize*fit; vec2 c = F + vec2(0., u_polyLift);
    if(length(p - c) < R + reach){
      mat3 M = gmRx(u_polyTilt)*gmRy(T*floor(u_polyTurns + .5))*gmRx(T*floor(u_tumble + .5));
      col = gmGem(col, p - c, M, pk + 1., 0., R, 0., pal(gmOff + u_polyPos), pal(gmOff + u_edgePos), u_polyGlow, px);
    }
  }
  // crystals
  float NC = floor(u_count + .5), sh = floor(u_shape + .5), nf = floor(u_facets + .5), pl = floor(u_place + .5);
  vec3 lc = pal(gmOff + u_glowPos);
  for(int ii = 0; ii < 12; ii++){
    float i = float(ii); if(i >= NC) break;
    float sz = u_size*fit*(1. - u_sizeVar*hash11(i*3.7 + .2)), L = sz*u_elong, rho = .5*sz, br = .6*L + rho;
    float kind = sh < 1.5 ? sh : mod(i, 2.);
    vec2 c = vec2(((i + .5)/NC*2. - 1. + (hash11(i*5.3 + .1) - .5)*.6/NC)*asp*.85, mix(.42, .85, hash11(i*2.9 + .6)));   // upper third
    if(pl > .5 && pl < 1.5){ float a = TAU*i/NC + .5; c = F + vec2(cos(a), sin(a))*u_ring*fit; }
    else if(pl > 1.5 && pl < 2.5) c = (vec2(hash11(i*4.1 + .3), hash11(i*6.7 + .9))*2. - 1.)*vec2(asp, 1.)*.8;
    else if(pl > 2.5){                             // rain: falls whole spans, wrapping out of sight
      float sp = 2. + 2.*(br + u_bob*fit + reach);
      c.y = mod(hash11(i*8.3 + .5)*sp - uPhase*floor(u_rainFalls + .5)*sp, sp) - .5*sp;
    }
    c.y += u_bob*fit*sin(T*floor(u_bobCycles + .5) + i*2.1);
    if(length(p - c) > br + reach) continue;
    float spin = T*floor(u_turns + .5)*(hash11(i*9.1 + .4) < .5 ? -1. : 1.) + TAU*hash11(i*1.9 + .8);
    mat3 M = gmRz(u_lean*(2.*hash11(i*7.7 + .3) - 1.))*gmRx(u_tiltX)*gmRy(spin);
    col = gmGem(col, p - c, M, kind, nf, L, rho, pal(gmOff + u_crystalPos + i*u_crystalStep), lc, u_glow, px);
  }
  return bgDone(col);
}`
},
mask: {
  name:'Mask', kind:'2d', bg:true,
  params:[
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0], ['size','Mask size',.2,1.6,.005,.9], ['tilt','Mask tilt',-.8,.8,.005,0],
    ['plate','Mask plate',0,1,.01,1], ['plateShape','Plate: face · eye mask',0,1,1,0,I], ['plateW','Face width',.3,1.2,.005,.62], ['plateH','Face height',.4,1.6,.005,.85],
    ['eyeSep','Eye spacing',.12,.6,.005,.3], ['eyeY','Eye height',-.3,.5,.005,.1], ['eyeW','Eye length',.06,.4,.005,.22], ['eyeH','Eye height (open)',.03,.3,.005,.11],
    ['slant','Eye slant',-.6,.6,.005,.12], ['lids','Heavy lids',0,.9,.01,.1], ['lidFold','Lid fold',0,1,.01,.55], ['liner','Liner width',0,.04,.0005,.012],
    ['blinks','Blinks / loop',0,8,1,2,I], ['blinkDur','Blink length',.01,.2,.005,.04],
    ['irisR','Iris size',.3,1,.01,.88], ['pupil','Pupil size',0,.9,.01,.35],
    ['lookX','Look left · right',-1,1,.01,0], ['lookY','Look down · up',-1,1,.01,0], ['gaze','Gaze drift',0,1,.01,.35],
    ['gazeCx','Gaze drifts across / loop',0,4,1,1,I], ['gazeCy','Gaze drifts up and down / loop',0,4,1,2,I],
    ['lashes','Lashes per eye',0,12,1,7,I], ['lashLen','Lash length',0,.4,.005,.12], ['lashCurl','Lash curl',0,12,.05,5], ['lashW','Lash width',.002,.03,.0005,.008],
    ['brow','Brow width',0,.05,.0005,.014], ['browY','Brow lift',0,.3,.005,.06],
    ['pout','Pout (lips)',0,1.5,.01,.7], ['mouthW','Mouth width',.5,2,.01,1], ['mouthY','Mouth height',-1,-.1,.005,-.5], ['smile','Smile',-1,1,.01,.1],
    ['upperLip','Upper lip fullness',.2,2,.01,1], ['lowerLip','Lower lip fullness',.2,2,.01,1], ['bow','Lip bow depth',0,1.5,.01,.5], ['bowW','Lip bow width',.3,2.5,.01,1],
    ['part','Lips parted',0,1,.01,0], ['teeth','Teeth showing',0,1,.01,.6], ['talk','Talking (lips open and close)',0,1,.01,0], ['talks','Words / loop',1,8,1,2,I],
    ['smirk','Smirk (one corner up)',-1,1,.01,0], ['mouthRot','Mouth turn',-.6,.6,.005,0], ['lipLine','Lip liner width',0,.01,.0002,0],
    ['lipGloss','Lip gloss',0,1.5,.01,.5], ['lipStep','Upper lip colour step',-.5,.5,.005,0],
    ['crest','Crest: none · horns · antlers',0,2,1,0,I], ['crestY','Crest height',0,1.2,.005,.62], ['crestSep','Crest spacing',0,.6,.005,.25],
    ['crestLen','Crest length',.1,1.4,.005,.6], ['crestCurl','Crest curl (+ out · − in)',-3,3,.01,1.4], ['crestW','Crest width',.01,.2,.001,.08], ['crestTilt','Crest tilt',-1.2,1.2,.005,0],
    ['tines','Antler tines',0,4,1,2,I], ['rings','Horn ridges',0,20,.5,8],
    ['d1Type','Detail 1: none · nose · blush · tear · beauty mark · third eye · face paint · star',0,7,1,0,I], ['d1X','Detail 1 across',-1,1,.005,0], ['d1Y','Detail 1 up',-1.2,1.2,.005,-.2],
    ['d1Size','Detail 1 size',.02,.6,.001,.14], ['d1Rot','Detail 1 turn',-3.1416,3.1416,.005,0], ['d1Mirror','Detail 1 on both sides',0,1,1,0,B], ['d1Pos','Detail 1 colour (palette pos)',0,1,.005,.1667],
    ['d2Type','Detail 2: none · nose · blush · tear · beauty mark · third eye · face paint · star',0,7,1,0,I], ['d2X','Detail 2 across',-1,1,.005,.36], ['d2Y','Detail 2 up',-1.2,1.2,.005,-.2],
    ['d2Size','Detail 2 size',.02,.6,.001,.14], ['d2Rot','Detail 2 turn',-3.1416,3.1416,.005,0], ['d2Mirror','Detail 2 on both sides',0,1,1,1,B], ['d2Pos','Detail 2 colour (palette pos)',0,1,.005,.5],
    ['d3Type','Detail 3: none · nose · blush · tear · beauty mark · third eye · face paint · star',0,7,1,0,I], ['d3X','Detail 3 across',-1,1,.005,.36], ['d3Y','Detail 3 up',-1.2,1.2,.005,-.1],
    ['d3Size','Detail 3 size',.02,.6,.001,.07], ['d3Rot','Detail 3 turn',-3.1416,3.1416,.005,0], ['d3Mirror','Detail 3 on both sides',0,1,1,1,B], ['d3Pos','Detail 3 colour (palette pos)',0,1,.005,.3333],
    ['d4Type','Detail 4: none · nose · blush · tear · beauty mark · third eye · face paint · star',0,7,1,0,I], ['d4X','Detail 4 across',-1,1,.005,0], ['d4Y','Detail 4 up',-1.2,1.2,.005,.5],
    ['d4Size','Detail 4 size',.02,.6,.001,.12], ['d4Rot','Detail 4 turn',-3.1416,3.1416,.005,0], ['d4Mirror','Detail 4 on both sides',0,1,1,0,B], ['d4Pos','Detail 4 colour (palette pos)',0,1,.005,.3333],
    ['shade','Shading',0,1,.01,.45], ['gloss','Gloss',0,1.5,.01,.8],
    ['platePos','Plate colour (palette pos)',0,1,.005,0], ['lashPos','Lash & liner colour (palette pos)',0,1,.005,.1667],
    ['irisPos','Iris colour (palette pos)',0,1,.005,.3333], ['lidPos','Lid colour (palette pos)',0,1,.005,.5],
    ['lipPos','Lip colour (palette pos)',0,1,.005,.6667], ['scleraPos','Eye white (palette pos)',0,1,.005,.8333],
    ['crestPos','Crest colour (palette pos)',0,1,.005,.5],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{focusX:'Layout', focusY:'Layout', size:'Layout', tilt:'Layout', mouthW:'Lips', crestTilt:'Layout',
    d1Type:'Details', d1X:'Details', d1Y:'Details', d1Size:'Details', d1Rot:'Details', d1Mirror:'Details', d1Pos:'Details', d2Type:'Details', d2X:'Details', d2Y:'Details', d2Size:'Details', d2Rot:'Details', d2Mirror:'Details', d2Pos:'Details', d3Type:'Details', d3X:'Details', d3Y:'Details', d3Size:'Details', d3Rot:'Details', d3Mirror:'Details', d3Pos:'Details', d4Type:'Details', d4X:'Details', d4Y:'Details', d4Size:'Details', d4Rot:'Details', d4Mirror:'Details', d4Pos:'Details', plate:'Shape', plateShape:'Shape', plateW:'Shape', plateH:'Shape',
    eyeSep:'Layout', eyeY:'Layout', eyeW:'Shape', eyeH:'Shape', slant:'Shape', lids:'Shape', lidFold:'Shape', liner:'Shape',
    blinks:'Animation', blinkDur:'Animation', irisR:'Shape', pupil:'Shape', lookX:'Layout', lookY:'Layout', gaze:'Animation', gazeCx:'Animation', gazeCy:'Animation',
    lashes:'Shape', lashLen:'Shape', lashCurl:'Shape', lashW:'Shape', brow:'Shape', browY:'Layout', pout:'Lips', mouthY:'Lips', smile:'Lips', upperLip:'Lips', lowerLip:'Lips', bow:'Lips', bowW:'Lips', part:'Lips', teeth:'Lips',
    talk:'Lips', talks:'Lips', smirk:'Lips', mouthRot:'Lips', lipLine:'Lips', lipGloss:'Lips', lipStep:'Lips',
    crest:'Shape', crestY:'Layout', crestSep:'Layout', crestLen:'Shape', crestCurl:'Shape', crestW:'Shape', tines:'Shape', rings:'Shape',
    shade:'Colour & shading', gloss:'Glow & effects', platePos:'Colour & shading', lashPos:'Colour & shading', irisPos:'Colour & shading',
    lidPos:'Colour & shading', lipPos:'Lips', scleraPos:'Colour & shading', crestPos:'Colour & shading'},
  glsl: `
// Mask: a procedural focal mask with big almond eyes, sweeping lashes, a pout and a horned crest.
//   Drawn in the mask's own units round the focal point, mirrored about its centre line (the gaze is not).
//   eyes: almonds (two circles' lens); the upper lid's edge runs between the upper rim (open) and the
//     lower rim (shut), a lid fold above it, liner along it, palette irises with a pupil and highlights;
//   lashes, brows and crest: tapering circular arcs, swept from a root by a bend angle; antler tines
//     branch off the beam; horns carry ridges;
//   lips: an upper lip with a notched bow over a fuller lower lip, each as full as asked; they curl into a smile or
//     a smirk, turn, part to show the mouth and upper teeth, and can talk (open and close whole times per loop);
//   details: four slots, each a nose, blush, tear, beauty mark, third eye, face paint or star, moved, sized and
//     turned in the mask's units, on one side or mirrored to both.
// Seamless: blinks and words come a whole number of times per loop, the gaze drifts on whole-cycle paths, and colour
// flows whole palette turns.
float mkVes(vec2 e, float r, float d){           // a horizontal lens: two circles (radius r, centres d above and below)
  vec2 q = abs(e.yx); float b = sqrt(r*r - d*d);
  return ((q.y - b)*d > q.x*b) ? length(q - vec2(0., b)) : length(q - vec2(-d, 0.)) - r;
}
// distance to an arc from R heading D, turning by bend radians over its length (+ clockwise); t runs 0 → 1 along it
float mkArc(vec2 p, vec2 R, vec2 D, float len, float bend, out float t){
  float sg = bend < 0. ? -1. : 1., th = clamp(abs(bend), .05, 3.), rad = len/th;
  vec2 C = R + sg*vec2(D.y, -D.x)*rad, s = R - C, v = p - C;
  float a = -sg*atan(s.x*v.y - s.y*v.x, dot(s, v));   // angle swept from the root
  if(a >= 0. && a <= th){ t = a/th; return abs(length(v) - rad); }
  vec2 E = C + rot(sg*th)*s; float dR = length(p - R), dE = length(p - E);
  t = dR < dE ? 0. : 1.; return min(dR, dE);
}
vec2 mkArcPt(vec2 R, vec2 D, float len, float bend, float t, out vec2 tg){   // a point on that arc, and its heading
  float sg = bend < 0. ? -1. : 1., th = clamp(abs(bend), .05, 3.);
  vec2 C = R + sg*vec2(D.y, -D.x)*len/th; mat2 Q = rot(sg*th*t);
  tg = Q*D; return C + Q*(R - C);
}
float mkTear(vec2 q, float r, float h){          // a disc of radius r at the origin, with a cone tangent to it up to its tip at (0, h)
  q.x = abs(q.x); float s = r/h, c = sqrt(1. - s*s); vec2 v = q - vec2(0., h); float t = dot(v, vec2(s, -c));
  if(t < 0.) return length(v); if(t > h*c) return length(q) - r; return dot(v, vec2(c, s));
}
float mkStar(vec2 p, float r, float rf){         // a five-pointed star, point up: r to the tips, rf the inner radius share
  const vec2 k1 = vec2(.809016994, -.587785252), k2 = vec2(-.809016994, -.587785252);
  p.x = abs(p.x); p -= 2.*max(dot(k1, p), 0.)*k1; p -= 2.*max(dot(k2, p), 0.)*k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = rf*vec2(-k1.y, k1.x) - vec2(0., 1.); float h = clamp(dot(p, ba)/dot(ba, ba), 0., r);
  return length(p - ba*h)*sign(p.y*ba.x - p.x*ba.y);
}
// one detail slot: ty picks the kind; at, sz and ang move, size and turn it; mir mirrors it to both sides
vec4 mkDetail(vec4 col, vec2 u, float ty, vec2 at, float sz, float ang, float mir, vec3 dc, vec3 ink, vec3 scl, float k2, float pl){
  ty = floor(ty + .5);
  float z = max(sz, 1e-3), l = pl/z, t;
  vec2 v = rot(ang)*((mir > .5 ? vec2(abs(u.x), u.y) : u) - at)/z;   // the detail's own units: it fits inside radius 1.6
  if(ty < .5 || length(v) > 1.6 + l) return col;
  if(ty < 1.5){                                    // nose: two nostrils over a curved tip, and a faint bridge
    float n = (length((vec2(abs(v.x), v.y) - vec2(.22, -.12))/vec2(1., .62)) - .11)*.62;
    float tp = mkArc(v, vec2(-.42, .02), normalize(vec2(1., -.9)), 1., -2.2, t) - .045*(.3 + .7*sin(PI*t));
    float br = mkArc(v, vec2(-.05, 1.25), normalize(vec2(-.15, -1.)), 1.05, .3, t) - .03*sin(PI*t);
    col = bgOver(col, dc, .8*clamp(.5 - min(n, tp)/l, 0., 1.));
    return bgOver(col, dc, .35*clamp(.5 - br/l, 0., 1.));
  }
  if(ty < 2.5) return bgOver(col, dc, .55*(1. - smoothstep(0., 1., length(v*vec2(1., 1.5)))));   // blush: a soft oval
  if(ty < 3.5){                                    // tear: a glossy drop, tip up
    vec2 w = v - vec2(0., -.3); float d = mkTear(w, .4, .95), s = clamp(-d/.4, 0., 1.);
    vec3 tc = dc*(1. - u_shade*.6*(1. - s)*(1. - s)) + vec3(min(u_gloss, 1.)*(1. - smoothstep(.06, .14 + l, length(w - vec2(-.13, .14)))));
    tc = mix(tc, ink, 1. - smoothstep(.04, .04 + l, -d));
    return bgOver(col, tc, clamp(.5 - d/l, 0., 1.));
  }
  if(ty < 4.5) return bgOver(col, dc, clamp(.5 - (length(v) - .35)/l, 0., 1.));   // beauty mark
  if(ty < 5.5){                                    // third eye: an upright almond, its lids closing sideways with the blink
    vec2 e = v.yx; float a = 1., c = .42, r = .5*(a*a/c + c), dd = .5*(a*a/c - c);
    float xc = clamp(e.x, -a, a), root = sqrt(max(r*r - xc*xc, 1e-8)), yl = (root - dd)*k2, dyl = -k2*xc/root;
    float lid = (e.y - yl)/sqrt(1. + dyl*dyl), ve = mkVes(e, r, dd), so = max(ve, lid);
    vec3 ec = mix(scl, dc*(.5 + .6*(1. - length(v)/.34)), clamp(.5 - (length(v) - .34)/l, 0., 1.));
    ec = mix(ec, ink, clamp(.5 - (length(v/vec2(.0625, .25)) - 1.)*.0625/l, 0., 1.));   // slit pupil
    ec = mix(ec, vec3(1.), min(u_gloss, 1.)*.9*clamp(.5 - (length(v - vec2(-.12, .14)) - .07)/l, 0., 1.));
    col = bgOver(col, ec, clamp(.5 - so/l, 0., 1.));
    return bgOver(col, ink, clamp(.5 - min(max(abs(lid) - .05*(1. - .7*xc*xc), abs(e.x) - a), abs(ve) - .035)/l, 0., 1.));
  }
  if(ty < 6.5){                                    // face paint: three tapering stripes
    float d = 1e9;
    for(int i = 0; i < 3; i++){
      float x0 = (float(i) - 1.)*.42; vec2 A = vec2(x0, .75), pa = v - A, ba = vec2(x0*.6, -.85) - A;
      float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); d = min(d, length(pa - ba*h) - .13*(1. - .7*h));
    }
    return bgOver(col, dc, .9*clamp(.5 - d/l, 0., 1.));
  }
  float d = mkStar(v, .95, .45), s = clamp(-d/.3, 0., 1.);   // star: glossy, outlined
  vec3 sc2 = mix(dc*(1. - u_shade*.5*(1. - s)) + vec3(min(u_gloss, 1.)*.5*s*s), ink, 1. - smoothstep(.04, .04 + l, -d));
  return bgOver(col, sc2, clamp(.5 - d/l, 0., 1.));
}
vec4 mkHorn(vec4 col, float hd, float w, vec3 c, float ridge, float pl){   // a rounded, tapering stroke
  float rs = clamp(-hd/max(w, 1e-4), 0., 1.);
  vec3 hc = c*(1. - u_shade + u_shade*(.35 + .65*sqrt(rs)))*(1. - .3*ridge) + vec3(u_gloss*.35*pow(rs, 8.));
  return bgOver(col, hc, clamp(.5 - hd/pl, 0., 1.));
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, fit = min(1., asp); vec2 F = vec2(u_focusX*asp, u_focusY);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float S = u_size*fit, pl = px/S, t; vec2 u = rot(u_tilt)*(p - F)/S, m = vec2(abs(u.x), u.y); float sd = u.x < 0. ? -1. : 1.;
  vec3 ink = pal(off + u_lashPos);
  // crest: horns (ridged) or antlers (a beam with tines), behind the plate
  float ck = floor(u_crest + .5);
  if(ck > .5){
    vec3 cc = pal(off + u_crestPos);
    vec2 R = vec2(u_crestSep, u_crestY), D = rot(u_crestTilt)*normalize(vec2(.3, 1.));
    float w = ck < 1.5 ? u_crestW : u_crestW*.5, d = mkArc(m, R, D, u_crestLen, u_crestCurl, t);
    w *= ck < 1.5 ? pow(1. - t, .8) + .02 : 1. - .6*t;
    col = mkHorn(col, d - w, w, cc, ck < 1.5 ? smoothstep(.55, 1., sin(TAU*u_rings*t)) : 0., pl);
    float NT = ck > 1.5 ? floor(u_tines + .5) : 0.;
    for(int k = 0; k < 4; k++){
      float fk = float(k); if(fk >= NT) break;
      vec2 tg, B = mkArcPt(R, D, u_crestLen, u_crestCurl, .3 + .55*fk/max(NT - 1., 1.), tg);
      float tl = u_crestLen*(.42 - .07*fk), tw = u_crestW*.38, dt = mkArc(m, B, rot(-sign(u_crestCurl + 1e-6)*.75)*tg, tl, -.6*sign(u_crestCurl + 1e-6), t);
      tw *= 1. - .75*t;
      col = mkHorn(col, dt - tw, tw, cc, 0., pl);
    }
  }
  // plate: a face (an egg) or an eye mask round the eyes
  if(u_plate > 0.){
    float ps;
    if(floor(u_plateShape + .5) < .5){
      vec2 q = u - vec2(0., -.05); float xs = u_plateW*(1. - .22*smoothstep(0., 1., -q.y/u_plateH));   // narrowing smoothly toward the chin
      ps = (length(vec2(q.x/xs, q.y/u_plateH)) - 1.)*min(xs, u_plateH);
    } else {
      vec2 e1 = rot(u_slant)*(m - vec2(u_eyeSep, u_eyeY)), s1 = vec2(u_eyeW*1.6 + .04, u_eyeH*2.4 + .05), s2 = vec2(u_eyeSep*.7, u_eyeH*1.4 + .02);
      ps = smin((length(e1/s1) - 1.)*s1.y, (length((m - vec2(0., u_eyeY - u_eyeH*.3))/s2) - 1.)*s2.y, .06);
    }
    float ss = clamp(-ps/.18, 0., 1.);
    col = bgOver(col, pal(off + u_platePos)*(1. - u_shade*.45*(1. - ss)*(1. - ss)), clamp(.5 - ps/pl, 0., 1.)*u_plate);
  }
  // blinks: the lid's edge runs from the upper rim (open, k2 = 1) to the lower rim (shut, k2 = -1)
  float bl = floor(u_blinks + .5), ph = fract(uPhase*bl + .37);
  float shut = bl > .5 ? 1. - smoothstep(0., u_blinkDur, min(ph, 1. - ph)) : 0.;
  float k2 = 2.*(1. - u_lids)*(1. - shut) - 1.;
  // details, on the plate and under the eyes
  vec3 scl = pal(off + u_scleraPos);
  col = mkDetail(col, u, u_d1Type, vec2(u_d1X, u_d1Y), u_d1Size, u_d1Rot, u_d1Mirror, pal(off + u_d1Pos), ink, scl, k2, pl);
  col = mkDetail(col, u, u_d2Type, vec2(u_d2X, u_d2Y), u_d2Size, u_d2Rot, u_d2Mirror, pal(off + u_d2Pos), ink, scl, k2, pl);
  col = mkDetail(col, u, u_d3Type, vec2(u_d3X, u_d3Y), u_d3Size, u_d3Rot, u_d3Mirror, pal(off + u_d3Pos), ink, scl, k2, pl);
  col = mkDetail(col, u, u_d4Type, vec2(u_d4X, u_d4Y), u_d4Size, u_d4Rot, u_d4Mirror, pal(off + u_d4Pos), ink, scl, k2, pl);
  // eyes
  float a = u_eyeW, c = min(u_eyeH, .95*a), r = .5*(a*a/c + c), dd = .5*(a*a/c - c);
  vec2 e = rot(u_slant)*(m - vec2(u_eyeSep, u_eyeY));
  float xc = clamp(e.x, -a, a), root = sqrt(max(r*r - xc*xc, 1e-8)), arc = root - dd, yl = arc*k2, dyl = -k2*xc/root;
  float lidD = (e.y - yl)/sqrt(1. + dyl*dyl), so = max(mkVes(e, r, dd), lidD);
  if(u_lidFold > 0.){
    float af = a*1.08 + .01, cf = min(c*(1. + 1.6*u_lidFold), .95*af), rf = .5*(af*af/cf + cf), df = .5*(af*af/cf - cf);
    float fs = max(mkVes(e - vec2(0., c*.15), rf, df), -(e.y + arc));   // above the eye's lower rim (the opening covers the rest)
    float fl = clamp(-fs/(cf*.6), 0., 1.);
    col = bgOver(col, pal(off + u_lidPos)*(1. - u_shade*.4*(1. - fl)), clamp(.5 - fs/pl, 0., 1.));
    col = bgOver(col, ink, .35*(1. - smoothstep(.002, .002 + pl, abs(fs)))*step(0., e.y));   // the crease
  }
  if(so < pl){
    float lidSh = smoothstep(0., c*.7, yl - e.y);                   // shadow under the lid
    vec3 ec = scl*mix(.62, 1., lidSh);
    float gx = clamp(u_lookX + u_gaze*sin(T*floor(u_gazeCx + .5)), -1., 1.), gy = clamp(u_lookY + u_gaze*.7*sin(T*floor(u_gazeCy + .5) + .7), -1., 1.);
    float ir = u_irisR*c*1.1;
    vec2 ic = vec2(sd*gx*max(a - ir, 0.)*.8, gy*c*.3), iq = e - ic;   // both eyes look the same way
    float rr = length(iq), id = rr - ir;
    if(id < pl){
      vec3 icl = pal(off + u_irisPos)*(.5 + .7*(1. - rr/ir)*(.85 + .15*sin(22.*atan(iq.y, iq.x))));
      icl = mix(icl, ink, .6*smoothstep(.8, 1., rr/ir));            // dark limbal ring
      icl = mix(icl, ink*.4, clamp(.5 - (rr - u_pupil*ir)/pl, 0., 1.));
      ec = mix(ec, icl*mix(.6, 1., lidSh), clamp(.5 - id/pl, 0., 1.));
    }
    float hl = min(length(e - ic - vec2(-.35, .38)*ir) - .2*ir, length(e - ic - vec2(.32, -.3)*ir) - .08*ir);
    ec = mix(ec, vec3(1.), min(u_gloss, 1.)*.9*clamp(.5 - hl/pl, 0., 1.));
    col = bgOver(col, ec, clamp(.5 - so/pl, 0., 1.));
  }
  float ld = max(abs(lidD) - u_liner*(1. - .7*(xc/a)*(xc/a)), abs(e.x) - a);   // liner along the lid's edge
  col = bgOver(col, ink, clamp(.5 - ld/pl, 0., 1.)*step(1e-4, u_liner));
  float NL = floor(u_lashes + .5);
  if(length(e) < a + u_lashLen + u_lashW + .05){
    for(int i = 0; i < 12; i++){                   // lashes rise from the lid's edge, longer and more swept toward the outer corner
      float fi = float(i); if(fi >= NL) break;
      float tt = (fi + .5)/NL, lx = mix(-.7*a, .96*a, pow(tt, .8));
      float lr = sqrt(max(r*r - lx*lx, 1e-8)), ly = (lr - dd)*k2, ls = -k2*lx/lr, Li = u_lashLen*(.5 + .5*tt);
      vec2 D = rot(mix(-.25, 1.05, tt))*normalize(vec2(-ls, 1.));
      float dl = mkArc(e, vec2(lx, ly), D, Li, -u_lashCurl*Li, t) - u_lashW*(1. - .9*t);
      col = bgOver(col, ink, clamp(.5 - dl/pl, 0., 1.));
    }
  }
  if(u_brow > 1e-4){
    float db = mkArc(e, vec2(-a*1.05, c + u_browY), normalize(vec2(1., .5)), a*2.3, 1.1, t) - u_brow*(.35 + .65*sin(PI*t));
    col = bgOver(col, ink, clamp(.5 - db/pl, 0., 1.));
  }
  // lips: an upper lip with a bow over a lower one; they curl, turn, part (showing teeth) and talk
  if(u_pout > 0.){
    float mw = .2*u_pout*u_mouthW, mh = .13*u_pout;
    vec2 q = rot(u_mouthRot)*vec2(u.x, u.y - u_mouthY);
    float cx = q.x/mw;
    q.y -= mh*(.5*u_smile*cx*cx + .6*u_smirk*max(cx, 0.)*max(cx, 0.));   // corners curl up (smile), one more than the other (smirk)
    q.x = abs(q.x);
    float op = mh*.7*clamp(u_part + u_talk*(.5 - .5*cos(T*floor(u_talks + .5))), 0., 1.);   // the gap between the lips
    float y0 = -.05*mh, uh = mh*.46*u_upperLip, lh = mh*.62*u_lowerLip;
    float yu = y0 + .5*op + .6*uh, yd = y0 - .5*op - .48*lh;          // the lips' centres, pushed apart by the gap
    float rN = mh*.2*u_bowW, nc = yu + uh + rN - u_bow*.6*uh;         // the bow: a round-bottomed notch u_bow deep, open to the top of the upper lip
    float mr = max(.5*op, 1e-5), mo = op > 1e-4 ? (length(vec2(q.x/(mw*.8), (q.y - y0)/mr)) - 1.)*mr : 1.;   // the opening: a lens op tall, cut out of both lips (none while shut)
    float up = max(max((length(vec2(q.x/mw, (q.y - yu)/uh)) - 1.)*uh, rN - length(vec2(q.x, min(q.y - nc, 0.)))), -mo);
    float lo = max((length(vec2(q.x/(mw*.88), (q.y - yd)/lh)) - 1.)*lh, -mo);
    vec3 lc = pal(off + u_lipPos), uc = pal(off + u_lipPos + u_lipStep);
    if(op > 1e-4){                                 // the open mouth, with the upper teeth along its top
      float tb = max(max(q.y - y0 - .5*op, y0 + .5*op - u_teeth*.6*op - q.y), q.x - mw*.5);
      vec3 mc = mix(lc*.22, scl*mix(.72, 1., smoothstep(0., .12, abs(fract(q.x/(mw*.17) + .5) - .5))), clamp(.5 - tb/pl, 0., 1.)*step(1e-3, u_teeth));
      col = bgOver(col, mc, clamp(.5 - mo/pl, 0., 1.));
    }
    float sL = clamp(-lo/(lh*.6), 0., 1.), sU = clamp(-up/(uh*.6), 0., 1.);
    vec3 lcc = lc*(1. - u_shade*.5*(1. - sL)*(1. - sL));
    lcc += vec3(u_lipGloss*(1. - smoothstep(0., mh*.12 + pl, length(vec2(q.x/3., q.y - yd + .15*lh)) - mh*.05)));
    col = bgOver(col, lcc, clamp(.5 - lo/pl, 0., 1.));
    col = bgOver(col, uc*(1. - u_shade*.5*(1. - sU)*(1. - sU)), clamp(.5 - up/pl, 0., 1.));
    col = bgOver(col, lc*.3, clamp(.5 - (abs(min(up, lo)) - u_lipLine)/pl, 0., 1.)*step(1e-4, u_lipLine));   // liner round both lips
    float pd = max(abs(q.y - y0) - mh*.06*max(1. - (q.x/mw)*(q.x/mw), 0.), q.x - mw*.9);   // the parting line, while they are closed
    col = bgOver(col, lc*.35, clamp(.5 - pd/pl, 0., 1.)*(1. - smoothstep(0., mh*.08, op)));
  }
  return bgDone(col);
}`
},
inkPaint: {
  name:'Ink & paint', kind:'2d', bg:true,
  params:[
    ['focusX','Focus X',-1,1,.005,0], ['focusY','Focus Y',-1,1,.005,0], ['spread','Spread (1 = the whole frame)',.05,1.5,.005,.7], ['arrange','Arrangement',0,99,1,0,I],
    ['swashes','Paint swashes',0,12,1,5,I], ['swashLen','Swash length',.05,1.6,.005,.6], ['swashW','Swash width',.01,.4,.002,.11],
    ['swashBend','Swash bend',0,3,.01,.8], ['swashTaper','Swash taper',0,1,.01,.6], ['rough','Edge roughness',0,1,.01,.5],
    ['bristles','Dry-brush streaks',0,1,.01,.45], ['paintAlpha','Paint opacity',0,1,.01,.6],
    ['strands','Ink filaments',0,10,1,4,I], ['segs','Segments per filament',1,8,1,5,I], ['segLen','Segment length',.02,.4,.002,.12],
    ['curl','Curl',0,3,.01,1.1], ['branch','Branching',0,1,.01,.4], ['hooks','Hooks at the ends',0,1,.01,.6], ['loops','Loops',0,1,.01,.15],
    ['inkW','Ink width',.0005,.02,.0001,.0025], ['inkTaper','Ink taper',0,1,.01,.7],
    ['boil','Boil (jitter)',0,1,.01,.3], ['boilSteps','Boil steps / loop',1,48,1,12,I], ['draws','Draw on / loop (0 = off)',0,4,1,0,I],
    ['paintPos','Paint colour (palette pos)',0,1,.005,0], ['paintCols','Paint colours',1,6,1,2,I], ['paintStep','Paint colour step',-.5,.5,.005,.1667],
    ['inkPos','Ink colour (palette pos)',0,1,.005,.3333], ['inkCols','Ink colours',1,6,1,2,I], ['inkStep','Ink colour step',-.5,.5,.005,.1667],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  groups:{focusX:'Layout', focusY:'Layout', spread:'Layout', arrange:'Layout',
    swashes:'Paint', swashLen:'Paint', swashW:'Paint', swashBend:'Paint', swashTaper:'Paint', rough:'Paint', bristles:'Paint', paintAlpha:'Paint',
    strands:'Ink', segs:'Ink', segLen:'Ink', curl:'Ink', branch:'Ink', hooks:'Ink', loops:'Ink', inkW:'Ink', inkTaper:'Ink',
    boil:'Animation', boilSteps:'Animation', draws:'Animation',
    paintPos:'Colour & shading', paintCols:'Colour & shading', paintStep:'Colour & shading', inkPos:'Colour & shading', inkCols:'Colour & shading', inkStep:'Colour & shading'},
  glsl: `
// Ink & paint: loose hand-made marks over a clear ground.
//   paint swashes: translucent brush strokes along arcs, swelling and tapering, with rough edges and dry-brush
//   streaks that thin toward the tail;
//   ink filaments: thin strands walked as chains of arcs (each turning by a random curl), with side branches,
//   tight loops and hooked ends, tapering from root to tip.
// Seamless: the boil jumps every mark to a new jitter a whole number of times per loop (the step index wraps),
// drawing on runs a whole number of times per loop (each mark drawn, held, then faded), and colour flows
// whole palette turns.
vec3 ipArc(vec2 p, vec2 R, vec2 D, float len, float bend){   // exact distance to an arc from R heading D, turning by bend (+ clockwise); .y 0 → 1 along it, .z signed offset across it
  float sg = bend < 0. ? -1. : 1., th = clamp(abs(bend), .05, 6.), rad = len/th;
  vec2 C = R + sg*vec2(D.y, -D.x)*rad, s = R - C, v = p - C;
  float a = mod(-sg*atan(s.x*v.y - s.y*v.x, dot(s, v)), TAU), r = length(v);
  if(a <= th) return vec3(abs(r - rad), a/th, (r - rad)*sg);
  vec2 E = C + rot(sg*th)*s;
  float dR = length(p - R), dE = length(p - E);
  return vec3(min(dR, dE), dR < dE ? 0. : 1., 1e3);
}
void ipStep(inout vec2 R, inout vec2 D, float len, float bend){   // on to the arc's far end, heading along it
  float sg = bend < 0. ? -1. : 1., th = clamp(abs(bend), .05, 6.), rad = len/th;
  vec2 C = R + sg*vec2(D.y, -D.x)*rad; mat2 Q = rot(sg*th);
  R = C + Q*(R - C); D = Q*D;
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, fit = min(1., asp); vec2 F = vec2(u_focusX*asp, u_focusY);
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float NBs = floor(u_boilSteps + .5), bst = mod(floor(uPhase*NBs), NBs), dr = floor(u_draws + .5), sd = floor(u_arrange + .5)*7.31;
  float jit = u_boil*.025*fit;                   // how far the boil jumps a mark
  // paint swashes, behind the ink
  float NS = floor(u_swashes + .5), PC = floor(u_paintCols + .5);
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= NS) break;
    float h = sd + fi*3.17 + 1.;
    vec3 jb = hash33(vec3(h, bst, 1.3)) - .5;
    float L = u_swashLen*fit*(.6 + .6*hash11(h + .2)), W = u_swashW*fit*(.6 + .6*hash11(h + .4));
    float ang = TAU*hash11(h + .6) + jb.z*u_boil*.15;
    vec2 D = vec2(cos(ang), sin(ang)), R0 = F + u_spread*vec2(asp, 1.)*(2.*vec2(hash11(h + .8), hash11(h + 1.)) - 1.) + jb.xy*jit - .5*L*D;
    if(length(p - R0) > L + W + px) continue;
    vec3 a = ipArc(p, R0, D, L, u_swashBend*(2.*hash11(h + 1.2) - 1.));
    float t = a.y, ph = fract(uPhase*dr + .3*hash11(h + 1.4));
    float rev = dr > .5 ? smoothstep(0., .45, ph) : 1., fade = dr > .5 ? 1. - smoothstep(.8, 1., ph) : 1.;
    float prof = mix(1., pow(max(sin(PI*pow(t, .7)), 0.), .6), u_swashTaper);   // loaded near the start, thinning to the tail
    vec2 nq = p/max(W, 1e-3);
    float n = vnoise3(vec3(nq*2.6, bst*1.7 + h)), n2 = vnoise3(vec3(nq*8.3, bst*1.7 - h));
    float w = .5*W*prof*(1. + u_rough*(.8*(n - .5) + .5*(n2 - .5)));
    float cov = clamp(.5 - (a.x - w)/px, 0., 1.)*step(t, rev);
    if(cov <= 0.) continue;
    float across = clamp(a.z/max(.5*W, 1e-4), -1.5, 1.5);
    float dry = smoothstep(.3, .75, vnoise3(vec3(across*5.5 + h, t*1.2, h*.37)) + .45*t - .25);   // bristle streaks, drier toward the tail
    col = bgOver(col, pal(off + u_paintPos + mod(fi, PC)*u_paintStep), cov*u_paintAlpha*fade*(1. - u_bristles*.85*dry));
  }
  // ink filaments: chains of arcs from a root, with branches off the joints
  float NI = floor(u_strands + .5), SG = floor(u_segs + .5), IC = floor(u_inkCols + .5), sl = u_segLen*fit;
  for(int j = 0; j < 10; j++){
    float fj = float(j); if(fj >= NI) break;
    float h = sd + fj*5.71 + 101.;
    vec3 jb = hash33(vec3(h, bst, 2.9)) - .5;
    float ang = TAU*hash11(h + .6) + jb.z*u_boil*.3;
    vec2 R = F + u_spread*vec2(asp, 1.)*(2.*vec2(hash11(h + .2), hash11(h + .4)) - 1.) + jb.xy*jit, D = vec2(cos(ang), sin(ang));
    if(length(p - R) > (SG + 1.)*1.3*sl + u_inkW + px) continue;
    float ph = fract(uPhase*dr + .3*hash11(h + .8));
    float rev = dr > .5 ? smoothstep(0., .45, ph) : 1., fade = dr > .5 ? 1. - smoothstep(.8, 1., ph) : 1.;
    float cov = 0.;
    for(int s = 0; s < 8; s++){
      float fs = float(s); if(fs >= SG) break;
      float hs = h + fs*1.93, sgn = hash11(hs + .5) < .5 ? -1. : 1.;
      float len = sl*(.7 + .6*hash11(hs + .1)), bend = u_curl*(2.*hash11(hs + .3) - 1.) + u_boil*.25*(hash13(vec3(hs, bst, .7)) - .5);
      if(hash11(hs + .7) < u_loops){ bend = sgn*5.8; len *= .8; }   // a tight loop
      if(fs == SG - 1.) bend += sgn*u_hooks*4.;                   // the end curls into a hook
      vec3 a = ipArc(p, R, D, len, bend);
      float tt = (fs + a.y)/SG;
      cov = max(cov, clamp(.5 - (a.x - u_inkW*(1. - .85*u_inkTaper*tt))/px, 0., 1.)*step(tt, rev));
      ipStep(R, D, len, bend);
      if(fs < SG - 1. && hash11(hs + .9) < u_branch){             // a side branch off the joint, thinner, curling away
        float bs = hash11(hs + 1.1) < .5 ? -1. : 1.;
        vec3 b = ipArc(p, R, rot(bs*(.5 + .6*hash11(hs + 1.3)))*D, len*(.45 + .4*hash11(hs + 1.5)), bs*(u_curl + 2.*u_hooks)*(.5 + .5*hash11(hs + 1.7)));
        float bt = (fs + 1. + .8*b.y)/SG;
        cov = max(cov, clamp(.5 - (b.x - .7*u_inkW*(1. - .85*u_inkTaper*bt)*(1. - .6*b.y))/px, 0., 1.)*step(bt, rev));
      }
    }
    if(cov > 0.) col = bgOver(col, pal(off + u_inkPos + mod(fj, IC)*u_inkStep), cov*fade);
  }
  return bgDone(col);
}`
},
carvedRelief: {
  name:'Carved relief', kind:'2d', bg:true,
  params:[
    ['size','Size',.2,1,.005,.62], ['aspect','Width : height',.4,1.6,.01,.82],
    ['outline','Outline: blob · lobes · drips · flames · sunburst · knobs · horns',0,6,1,1,I],
    ['features','Lobes, drips, spikes or limbs',2,24,1,9,I], ['featLen','Feature length',0,1,.01,.35], ['featW','Feature width',.02,.5,.005,.2],
    ['wobble','Wobble (noise warp)',0,.4,.005,.08], ['wobbleScale','Wobble scale',.5,6,.05,1.8], ['mirror','Mirror symmetry',0,1,1,1,B], ['variant','Variant',0,20,1,0,I],
    ['window','Window: none · oval · arch · round · echo of the outline',0,4,1,1,I], ['inset','Window size',.15,.85,.005,.5], ['windowY','Window height',-.5,.5,.005,.05],
    ['bevelW','Bevel width',.02,.4,.005,.14], ['bevelH','Bevel height',0,2,.01,1],
    ['grooves','Grooves',0,8,1,3,I], ['grooveDepth','Groove depth',0,1,.01,.6], ['grooveGap','Groove spacing',.015,.12,.001,.04], ['grooveW','Groove width (share of spacing)',.1,.9,.01,.45],
    ['spirals','Carved spirals',0,8,1,0,I], ['spiralSize','Spiral size',.05,.3,.005,.12],
    ['surface','Surface: smooth · dimples · chisel facets · wood grain · fur',0,4,1,1,I], ['surfAmt','Surface depth',0,1,.01,.5], ['surfScale','Surface scale',4,60,.5,16],
    ['gems','Gems',0,16,1,0,I], ['gemSize','Gem size',.02,.15,.002,.06], ['gemRing','Gem placement (window → rim)',0,1,.01,.5],
    ['lightAngle','Light direction',-3.14,3.14,.01,2.2], ['lightHeight','Light height',.1,1.5,.01,.7], ['shine','Shine',0,1,.01,.45],
    ['shadow','Drop shadow',0,1,.01,.45], ['shadowDist','Shadow distance',0,.2,.002,.05], ['shadowSoft','Shadow softness',.005,.2,.001,.05],
    ['wall','Wall round the frame',0,1,1,0,B], ['horizon','Floor line',-1,1,.005,-.55], ['halo','Spray halo',0,1,.01,0], ['haloSize','Halo size',.05,1,.005,.3],
    ['melt','Melt drift',0,1,.01,.25], ['meltCycles','Melt cycles / loop',0,4,1,1,I], ['sweep','Light sweep turns / loop',-2,2,1,0,I],
    ['glint','Gem glints',0,1,.01,.6], ['glintCycles','Glints / loop',0,8,1,2,I], ['recarve','Re-carves / loop (stop-motion)',0,24,1,0,I],
    ['rimPos','Rim stain (palette pos)',0,1,.005,0], ['corePos','Inner stain (palette pos)',0,1,.005,.1667], ['stainSpread','Stain spread',0,1,.01,.4],
    ['grooveDark','Groove darkening',0,1,.01,.6], ['grain','Grain showing through',0,1,.01,.3], ['gemPos','Gem colour (palette pos)',0,1,.005,.3333],
    ['wallPos','Wall colour (palette pos)',0,1,.005,.5], ['floorPos','Floor colour (palette pos)',0,1,.005,.6667], ['haloPos','Halo colour (palette pos)',0,1,.005,.8333],
    ['offset','Colour offset',0,1,.005,0], ['flow','Colour flow cycles / loop',-4,4,1,0,I],
  ],
  groups:{size:'Shape', aspect:'Shape', outline:'Shape', features:'Shape', featLen:'Shape', featW:'Shape', wobble:'Shape', wobbleScale:'Shape', mirror:'Shape', variant:'Shape',
    window:'Layout', inset:'Layout', windowY:'Layout',
    bevelW:'Carving', bevelH:'Carving', grooves:'Carving', grooveDepth:'Carving', grooveGap:'Carving', grooveW:'Carving', spirals:'Carving', spiralSize:'Carving',
    surface:'Carving', surfAmt:'Carving', surfScale:'Carving',
    gems:'Gems & light', gemSize:'Gems & light', gemRing:'Gems & light', lightAngle:'Gems & light', lightHeight:'Gems & light', shine:'Gems & light',
    shadow:'Gems & light', shadowDist:'Gems & light', shadowSoft:'Gems & light',
    wall:'Wall', horizon:'Wall', halo:'Wall', haloSize:'Wall',
    melt:'Animation', meltCycles:'Animation', sweep:'Animation', glint:'Animation', glintCycles:'Animation', recarve:'Animation',
    rimPos:'Colour & shading', corePos:'Colour & shading', stainSpread:'Colour & shading', grooveDark:'Colour & shading', grain:'Colour & shading',
    gemPos:'Colour & shading', wallPos:'Colour & shading', floorPos:'Colour & shading', haloPos:'Colour & shading'},
  glsl: `
// Carved relief: a 2D outline turned into a lit height field, so it reads as a thick carved and stained
// object. The outline is a noise-warped oval with lobes, drips, flames, rays, knobbed limbs or horns
// (mirrored or not); a window cut out of it is see-through, so a layer below shows inside the frame.
// The height is a rounded bevel from the edge, minus grooves gouged parallel to the outer edge, carved
// spirals and a surface texture (dimples, chisel facets, wood grain or fur), with cabochon gems set in it.
// Normals come from the height's differences one pixel apart; a key light, a stain from the rim inward
// that darkens in the grooves, and a soft drop shadow finish it. Optionally it hangs on a wall over a
// floor with a sprayed halo round it. Melt drift moves round a closed path, the light sweeps whole
// turns and re-carves step a whole number of times per loop, so the loop is seamless.
float crSalt;    // the re-carve step: shifts every noise and hash
float crGem;     // the gem a pixel is on
float crN(vec2 q, float s){   // noise that moves round a circle melt-cycles times a loop
  float mc = floor(u_meltCycles + .5);
  vec3 x = vec3(q, s*3.7 + crSalt*5.3 + floor(u_variant + .5)*1.9) + u_melt*vec3(cos(T*mc), sin(T*mc), 0.)*.8;
  return .6667*vnoise3(x) + .3333*vnoise3(x*2.07 + 4.1);
}
// the wobble: a noise shift. Mirrored, the noise is read at a rounded |x| and the sideways shift fades to
// nothing at the centre line, so the two halves meet smoothly instead of in a crease.
vec2 crWob(vec2 m, float o, float k){
  bool mir = u_mirror > .5;
  float sx = mir ? sqrt(m.x*m.x + .02) : m.x;
  vec2 v = vec2(sx, m.y)*u_wobbleScale + o;
  vec2 w = (vec2(crN(v, 1. + o), crN(v, 2. + o)) - .5)*2.*u_wobble*k;
  if(mir) w.x *= m.x/sx;
  return w;
}
float crCone(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h) - mix(ra, rb, h); }
// the outline, in units of the half-height: an oval of half-width aspect, with features round it
float crOutline(vec2 q){
  bool mir = u_mirror > .5;
  vec2 m = mir ? vec2(abs(q.x), q.y) : q;
  m += crWob(m, 0., 1.);
  vec2 A = vec2(u_aspect, 1.);
  float d = (length(m/A) - 1.)*min(A.x, A.y);
  float ol = floor(u_outline + .5), n = floor(u_features + .5), L = u_featLen, W = u_featW;
  if(ol < .5) return d;
  float span = mir ? PI : TAU, dd = 1e3;
  for(int i = 0; i < 24; i++){
    float fi = float(i); if(fi >= n) break;
    float h = hash11(fi*7.31 + crSalt*13.1 + floor(u_variant + .5)*3.3);
    float a = (fi + .5)/n*span + (mir ? 0. : (h - .5)*span/n*.6);   // from the top, clockwise
    vec2 dir = vec2(sin(a), cos(a)), rim = dir*A;
    float f;
    if(ol < 1.5){          // lobes: cloud bumps round the rim
      f = length(m - rim*(1. - .15*W)) - W*(.6 + .8*L)*(.8 + .4*h);
    } else if(ol < 2.5){   // drips: running down from the lower edge, ending in a bulb
      float x = mir ? A.x*.85*(fi + .5)/n : mix(-A.x, A.x, (fi + .5)/n)*.85;
      vec2 a0 = vec2(x, -sqrt(max(1. - x*x/(A.x*A.x), 0.))*.9), b0 = a0 - vec2(0., L*(.3 + .9*h));
      f = min(crCone(m, a0, b0, W*.5, W*.3), length(m - b0) - W*.45);
    } else if(ol < 3.5){   // flames: tongues that taper as they lick upward
      float len = L*(.5 + .7*h);
      vec2 mid = rim + dir*len*.4 + vec2(0., len*.25), tip = rim + dir*len*.7 + vec2(0., len*.75);
      f = min(crCone(m, rim*.9, mid, W*.6, W*.35), crCone(m, mid, tip, W*.35, .004));
    } else if(ol < 4.5){   // sunburst: straight rays, long and short by turns
      f = crCone(m, rim*.85, rim + dir*L*(.6 + .4*mod(fi, 2.)), W*.5, .004);
    } else if(ol < 5.5){   // knobs: limbs ending in round knobs, like bones
      vec2 b0 = rim + dir*L*(.6 + .5*h);
      f = min(crCone(m, rim*.8, b0, W*.32, W*.28), length(m - b0) - W*.55);
    } else {               // horns curving up and out on the upper half, small teeth below
      bool up = dir.y > 0.;
      float len = L*(up ? .9 + .5*h : .3);
      vec2 mid = rim + dir*len*.5 + (up ? vec2(dir.x*len*.35, 0.) : vec2(0.)), tip = rim + dir*len + (up ? vec2(dir.x*.2, .25)*len : vec2(0.));
      f = min(crCone(m, rim*.9, mid, W*.5, W*.3), crCone(m, mid, tip, W*.3, .003));
    }
    dd = min(dd, f);
  }
  return smin(d, dd, .06);
}
float crWindow(vec2 q){
  float w = floor(u_window + .5); if(w < .5) return 1e3;
  vec2 c = q - vec2(0., u_windowY);
  if(w > 3.5) return crOutline(c/u_inset)*u_inset;   // an echo of the outline
  vec2 A = vec2(u_aspect, 1.)*u_inset, m = u_mirror > .5 ? vec2(abs(c.x), c.y) : c;
  m += crWob(m, 9., .5);
  if(w < 1.5) return (length(m/A) - 1.)*min(A.x, A.y);
  if(w < 2.5){ vec2 a = vec2(m.x, m.y - (A.y - A.x)); return a.y > 0. ? length(a) - A.x : max(abs(m.x) - A.x, -A.y - m.y); }   // an arch
  return length(m) - min(A.x, A.y);
}
// a point on the band between the window and the rim: angle a, share k of the way out
vec2 crRing(float a, float k){ return vec2(sin(a), cos(a))*vec2(u_aspect, 1.)*k + vec2(0., u_windowY*.5); }
// the carved height at q (units of the half-height); inf = (distance in from the outer edge, groove cut, gem cover, frame distance)
float crHeight(vec2 q, out vec4 inf){
  float dO = crOutline(q), dW = crWindow(q), d = max(dO, -dW);
  float eo = max(-dO, 0.), t = clamp(-d/u_bevelW, 0., 1.);
  float H = u_bevelH*u_bevelW*(1. - (1. - t)*(1. - t)), cut = 0., keep = smoothstep(0., u_bevelW*.6, dW);
  bool mir = u_mirror > .5;
  vec2 m = mir ? vec2(abs(q.x), q.y) : q;
  float span = mir ? PI : TAU;
  // grooves gouged parallel to the outer edge, inside the bevel
  float ng = floor(u_grooves + .5);
  if(ng > 0.){
    float s = (eo - u_bevelW*.7)/u_grooveGap;
    if(s > 0. && s < ng){ float f = abs(fract(s) - .5)/(u_grooveW*.5); cut += (f < 1. ? sqrt(1. - f*f) : 0.)*u_grooveDepth*u_grooveGap*.6*keep; }
  }
  // carved spirals on the band
  float ns = floor(u_spirals + .5);
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= ns) break;
    vec2 v = m - crRing((fi + .5)/ns*span, mix(u_inset, 1., .55));
    float r = length(v)/u_spiralSize;
    if(r < 1.){
      float f = abs(fract(r*3. - atan(v.y, v.x)/TAU) - .5)/(u_grooveW*.5);
      cut += (f < 1. ? sqrt(1. - f*f) : 0.)*u_grooveDepth*u_grooveGap*.5*smoothstep(1., .8, r);
    }
  }
  // the surface
  float sf = floor(u_surface + .5), sc = u_surfScale;
  if(sf > .5 && u_surfAmt > 0.){
    vec2 v = q*sc + crSalt*17.3, cell = floor(v);
    if(sf < 2.5){   // dimples (round dents) or chisel facets (tilted planes), one per jittered cell
      float best = 1e3, dent = 0.; vec2 bc = vec2(0.), bh = vec2(0.);
      for(int j = -1; j <= 1; j++) for(int k = -1; k <= 1; k++){
        vec3 hh = hash33(vec3(cell + vec2(j, k), 4.2));
        vec2 c = cell + vec2(j, k) + .2 + .6*hh.xy;
        float r = length(v - c);
        dent = max(dent, max(0., 1. - r*r/.3));
        if(r < best){ best = r; bc = c; bh = hh.yz - .5; }
      }
      if(sf < 1.5) cut += dent*u_surfAmt*.25/sc;
      else H += dot(v - bc, normalize(bh + 1e-4))*u_surfAmt*.3/sc;
    } else if(sf < 3.5){   // wood grain following the edge
      H += sin((eo*sc*1.5 + crN(q*2., 5.)*3.)*TAU)*u_surfAmt*.06/sc;
    } else {               // fur: fine fibres
      H += (vnoise3(vec3(v*3., 1.3)) + .5*vnoise3(vec3(v*7.1, 2.7)) - .75)*u_surfAmt*.25/sc;
    }
  }
  H -= cut*step(d, 0.);
  // cabochons on bezels
  float ngm = floor(u_gems + .5), cover = 0.; crGem = 0.;
  for(int i = 0; i < 16; i++){
    float fi = float(i); if(fi >= ngm) break;
    float gs = u_gemSize;
    vec2 v = m - crRing((fi + .5)/ngm*span + (mir ? 0. : .5/ngm), mix(u_inset + gs*1.3, 1. - u_bevelW*.5 - gs*.6, u_gemRing));
    float r = length(v)/gs;
    if(r < 1.3 && d < -gs*.3){
      float top = u_bevelH*u_bevelW*.9;
      H = max(H, top + gs*.15*max(0., 1. - abs(r - 1.12)/.15));
      if(r < 1.){ H = max(H, top + gs*.7*sqrt(1. - r*r)); cover = max(cover, smoothstep(1., .92, r)); crGem = fi; }
    }
  }
  inf = vec4(eo, cut, cover, d);
  return H;
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float asp = uRes.x/uRes.y, S = u_size*min(1., asp/max(u_aspect + u_featLen*.5, .01));
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  float rc = floor(u_recarve + .5);
  crSalt = rc > 0. ? mod(floor(uPhase*rc), rc) : 0.;
  vec2 q = p/S;
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec4 inf; float H0 = crHeight(q, inf);
  float d = inf.w, dW = crWindow(q), gem = inf.z, gemId = crGem;
  float inWin = clamp(.5 - dW*S/px, 0., 1.);
  // the wall and floor round the frame (the window stays see-through)
  if(u_wall > .5){
    vec3 wc = mix(pal(off + u_floorPos), pal(off + u_wallPos), clamp(.5 + (p.y - u_horizon)/px, 0., 1.));
    col = bgOver(wc, col, inWin);
  }
  float la = u_lightAngle + T*floor(u_sweep + .5);
  // a sprayed halo: a soft glow and speckles thinning outward
  if(u_halo > 0.){
    float g = u_halo*exp(-max(crOutline(q)*S, 0.)/u_haloSize*2.5)*(1. - inWin);
    float dots = step(hash12(floor(gl_FragCoord.xy*.5) + crSalt*7.7), g*1.1 - .05);
    col = bgOver(col, pal(off + u_haloPos), max(g*.55, dots*.9));
  }
  // the drop shadow, away from the light, on the wall and on whatever shows in the window
  if(u_shadow > 0.){
    vec2 qs = q + vec2(cos(la), sin(la))*u_shadowDist/S;
    float ds = max(crOutline(qs), -crWindow(qs))*S;
    col = bgOver(col, vec3(.02), u_shadow*.8*(1. - smoothstep(-u_shadowSoft, u_shadowSoft, ds)));
  }
  float cov = clamp(.5 - d*S/px, 0., 1.);
  if(cov > 0.){
    float e = px/S; vec4 i1, i2;
    vec3 n = normalize(vec3(-(crHeight(q + vec2(e, 0.), i1) - H0)/e, -(crHeight(q + vec2(0., e), i2) - H0)/e, 1.));
    float el = u_lightHeight;
    vec3 Ld = normalize(vec3(cos(la)*cos(el), sin(la)*cos(el), sin(el))), hv = normalize(Ld + vec3(0., 0., 1.));
    float diff = max(dot(n, Ld), 0.), sp = max(dot(n, hv), 0.);
    // the stain: rim colour soaking inward, the grain showing through, darker in the cuts
    float ts = clamp(inf.x/(u_bevelW*.6 + u_stainSpread*.8), 0., 1.);
    vec3 st = mix(pal(off + u_rimPos), pal(off + u_corePos), smoothstep(0., 1., ts));
    st *= 1. - u_grain*.35*(.5 + .5*sin(inf.x*40. + crN(q*2.5, 6.)*4.));
    st *= 1. - u_grooveDark*.7*clamp(inf.y/(u_grooveGap*.6 + 1e-4), 0., 1.);
    vec3 lit = st*(.35 + .85*diff) + vec3(pow(sp, 40.)*u_shine);
    if(gem > 0.){
      float gc = floor(u_glintCycles + .5), gl = gc > 0. ? u_glint*pow(max(sin(T*gc + gemId*2.4), 0.), 24.) : 0.;
      vec3 gcol = pal(off + u_gemPos)*(.35 + .9*diff) + vec3(pow(sp, 80.)*(1.2 + 2.5*gl) + gl*.25);
      lit = mix(lit, gcol, gem);
    }
    col = bgOver(col, lit, cov);
  }
  return bgDone(col);
}`
},
// Specimen sheet (#225): sheets of mirrored mechanical glyphs (01-glsl.js: GLYPH_LIB) in a slot layout, a
// guillotine split of the frame into columns and panels, each slot holding a glyph, a row or column of
// identical glyphs, a chain or grille, an inverted bar or a strip of pixel noise. The layout stays put; each
// slot hard-cuts to a new glyph on its own steps (whole steps per loop, or live audio kicks). Mode 2 is a
// frieze collage: bands of repeated ornaments and grilles under a tangle of wires, mirrored, with streaks,
// offset patches and tinted shards.
specimen: {
  name:'Specimen sheet', kind:'2d', bg:true, kicks:true,
  params:[
    ['mode','Mode: specimen sheet · frieze collage',0,1,1,0,I],
    ['layout','Layout (which split)',0,64,1,3,I], ['levels','Split levels',2,7,1,6,I], ['colBias','Columns first',0,1,.01,.75],
    ['minSlot','Smallest slot',.02,.4,.005,.06], ['gutter','Gutter',0,.03,.0005,.008], ['symmetric','Symmetric layout (altar)',0,1,1,0,I],
    ['margin','Margin',0,.2,.002,.05], ['frame','Outline frame',0,1,1,1,I], ['noiseBlock','Noise block (pixels at 1080p)',1,12,.5,3],
    ['emptyShare','Empty slots',0,.6,.01,.06], ['invShare','Inverted bars',0,.4,.01,.07], ['noiseShare','Noise strips',0,.3,.01,.04],
    ['chainShare','Chains & grilles',0,.6,.01,.18], ['arrayShare','Rows & columns of copies',0,1,.01,.45],
    ['line','Line width (pixels)',.5,6,.05,1.6], ['grey','Grey panels',0,1,.01,1],
    ['steps','Steps / loop',1,96,1,16,I], ['change','Share recut each step',0,1,.01,.3], ['hold','Slots that never change',0,1,.01,.25],
    ['sync','Recut on: steps · audio kicks',0,1,1,0,I], ['noiseSteps','Noise flicker steps / loop',1,192,1,48,I],
    ['mirror','Mirror (frieze): none · left/right · four-way',0,2,1,2,I], ['bandH','Band height (frieze)',.04,.5,.005,.12],
    ['wires','Wires (frieze)',0,24,1,12,I], ['wireDrift','Wire drift cycles / loop',0,4,1,1,I], ['wireInk','Wire darkness',0,1,.01,.85],
    ['bandInk','Band darkness',0,1,.01,.7], ['streaks','Streaks',0,1,.01,.35], ['patches','Offset patches',0,6,1,2,I],
    ['shards','Tinted shards',0,1,.01,0], ['shardMix','Shard tint',0,1,.01,.6], ['shardSpread','Shard colour spread (palette)',0,1,.01,.3],
    ['inkPos','Ink colour (palette pos)',0,1,.005,0], ['accent','Accent share',0,1,.01,0], ['accentPos','Accent colour (palette pos)',0,1,.005,.5],
  ],
  groups:{mode:'Shape', layout:'Layout', levels:'Layout', colBias:'Layout', minSlot:'Layout', gutter:'Layout', symmetric:'Layout', margin:'Layout', frame:'Layout', noiseBlock:'Details',
    emptyShare:'Details', invShare:'Details', noiseShare:'Details', chainShare:'Details', arrayShare:'Details', line:'Shape', grey:'Colour & shading',
    steps:'Animation', change:'Animation', hold:'Animation', sync:'Beat', noiseSteps:'Animation',
    mirror:'Shape', bandH:'Shape', wires:'Details', wireDrift:'Animation', wireInk:'Colour & shading', bandInk:'Colour & shading', streaks:'Details', patches:'Details',
    shards:'Glow & effects', shardMix:'Glow & effects', shardSpread:'Colour & shading', inkPos:'Colour & shading', accent:'Colour & shading', accentPos:'Colour & shading'},
  glsl: GLYPH_LIB + `
uniform float uKickN;   // live audio kicks so far (-1: none, or exporting)
// the step a slot shows: the latest at or before now that recut it (steps wrap, so the loop is seamless)
float spNow(){ float S = max(1., floor(u_steps + .5)); return u_sync > .5 && uKickN >= 0. ? mod(uKickN, S) : floor(fract(uPhase)*S); }
float spStep(float id){
  float S = max(1., floor(u_steps + .5)), now = spNow();
  if(hash11(id*.731 + 5.3) < u_hold) return 0.;
  for(int k = 0; k < 24; k++){
    float st = mod(now - float(k), S);
    if(hash11(id*1.917 + st*.6131 + 2.7) < u_change) return st + 1.;
  }
  return 0.;
}
// the slot p falls in: split the box in two at a hashed ratio (columns first), level by level, until too small
vec4 spSlot(vec2 p, vec2 lo, vec2 hi, out float id){
  id = 1.;
  float L = floor(u_levels + .5), lay = floor(u_layout + .5);
  for(int k = 0; k < 7; k++){
    if(float(k) >= L) break;
    vec2 sz = hi - lo;
    float h1 = hash11(id*.913 + lay*17.3 + 1.1), r = .3 + .4*hash11(id*1.371 + lay*9.7 + 4.3);
    bool vert = sz.x > sz.y*2.5 || (sz.y < sz.x*2.5 && h1 < u_colBias*(k < 2 ? 1.25 : .55));
    if((vert ? sz.x : sz.y)*min(r, 1. - r) < u_minSlot) break;
    if(vert){ float m = lo.x + sz.x*r; if(p.x < m){ hi.x = m; id = id*2.; } else { lo.x = m; id = id*2. + 1.; } }
    else { float m = lo.y + sz.y*r; if(p.y < m){ hi.y = m; id = id*2.; } else { lo.y = m; id = id*2. + 1.; } }
  }
  return vec4((lo + hi)*.5, (hi - lo)*.5);
}
float spNoise(float salt){
  float S = max(1., floor(u_noiseSteps + .5)), blk = max(1., u_noiseBlock*uRes.y/1080.);
  return step(.5, hash12(floor(gl_FragCoord.xy/blk) + floor(fract(uPhase)*S)*7.31 + salt));
}
// what a slot draws at u (from its centre, b its half size); acc: whether it takes the accent colour
float spInk(vec2 u, vec2 b, float id, out float acc){
  acc = 0.;
  vec2 bi = b - u_gutter;
  if(bi.x <= gkPx || bi.y <= gkPx || abs(u.x) > bi.x || abs(u.y) > bi.y) return 0.;
  float st = spStep(id), s = floor(hash11(id*.37 + st*1.731 + 9.1)*977.) + st*13.;
  float t = hash11(id*2.113 + floor(u_layout + .5)*3.3 + 7.7);
  acc = step(1. - u_accent, hash11(id*3.1 + st*.37 + 1.9));
  if(t < u_emptyShare) return 0.;
  t = (t - u_emptyShare)/max(1. - u_emptyShare, 1e-4);
  if(t < u_invShare){   // a white slab, a dark glyph cut into it, shading across
    float g = glyph(u, bi*vec2(.9, .72), s);
    return (1. - g)*mix(.72, 1., smoothstep(0., bi.x, abs(u.x)));
  }
  t -= u_invShare;
  if(t < u_noiseShare) return spNoise(id);
  t -= u_noiseShare;
  if(t < u_chainShare) return gkH(s, 61.) < .5 ? gpChain(u, bi, s) : gpGrille(u, bi, s);
  t -= u_chainShare;
  if(t < u_arrayShare*(1. - u_invShare - u_noiseShare - u_chainShare)){   // two to four identical glyphs along its long side
    float n = 2. + floor(gkH(s, 62.)*3.);
    bool along = bi.x > bi.y;
    float len = along ? bi.x : bi.y, cell = 2.*len/n, w = (along ? u.x : u.y) + len;
    float c = mod(w, cell) - cell*.5;
    vec2 cu = along ? vec2(c, u.y) : vec2(u.x, c), cb = along ? vec2(cell*.5, bi.y) : vec2(bi.x, cell*.5);
    return glyph(cu, cb*.9, s);
  }
  return glyph(u, bi, s);
}
// the frieze collage: bands of ornaments, grilles and beads under wires, streaks, patches and shards
float frShard = 0.;   // the palette offset of the shard a pixel falls in
float frInk(vec2 p, out float acc){
  acc = 0.;
  float A = uRes.x/uRes.y, lay = floor(u_layout + .5), m = floor(u_mirror + .5), now = spNow();
  vec2 q = p;
  bool patched = false;
  for(int k = 0; k < 6; k++){
    if(float(k) >= floor(u_patches + .5)) break;
    float fk = float(k) + lay*7.;
    vec2 c = (vec2(hash11(fk*3.1 + 1.), hash11(fk*5.7 + 2.)) - .5)*vec2(A, 1.)*1.6, b = vec2(.12 + .3*hash11(fk*1.9 + 3.), .08 + .22*hash11(fk*2.3 + 4.));
    if(abs(p.x - c.x) < b.x && abs(p.y - c.y) < b.y){ q = p + (vec2(hash11(fk*.7 + 5.), hash11(fk*.9 + 6.)) - .5)*1.4; patched = true; }
  }
  if(!patched){ if(m > .5) q.x = abs(q.x); if(m > 1.5) q.y = abs(q.y); }
  float bh = u_bandH, bi = floor(q.y/bh), by = (fract(q.y/bh) - .5)*bh;
  float bs = spStep(bi + 101.), seed = floor(hash11(bi*.71 + bs*1.3 + 3.3)*977.) + bs*13.;
  float kind = hash11(bi*1.913 + lay*2.1 + .5), ink = 0.;
  if(kind < .45){   // a frieze: one ornament along the row
    float cw = bh*(.7 + .9*hash11(bi*.37 + 1.)), cx = mod(q.x + cw*.5*step(.5, hash11(bi*.53)), cw) - cw*.5;
    ink = glyph(vec2(cx, by), vec2(cw, bh)*.46, seed);
  } else if(kind < .75){   // windows or keys: bars with dark panes
    float cw = bh*(.22 + .35*hash11(bi*.29 + 4.)), x = mod(q.x, cw) - cw*.5;
    float pane = .85*gkFill(gkBox(vec2(x, by), vec2(cw*.3, bh*.32), 0.))*step(.3, hash11(floor(q.x/cw)*.37 + bi*1.3 + bs));
    ink = max(max(gkStroke(x, gkLw*1.5)*step(abs(by), bh*.45), pane), gkStroke(abs(by) - bh*.46, gkLw));
  } else if(kind < .9){   // a bead strip
    float cw = bh*.5;
    ink = gkStroke(length(vec2(mod(q.x, cw) - cw*.5, by)) - bh*.16, gkLw*1.4);
  }
  ink *= u_bandInk;
  float dr = floor(u_wireDrift + .5);
  for(int k = 0; k < 24; k++){
    if(float(k) >= floor(u_wires + .5)) break;
    float fk = float(k) + lay*31., h1 = hash11(fk*1.31 + 11.), h2 = hash11(fk*2.17 + 13.), h3 = hash11(fk*.913 + 17.), d;
    if(h3 < .55){   // an elliptical arc
      vec2 c = vec2((h1 - .5)*A*1.6, (h2 - .5)*1.6) + .06*vec2(sin(T*dr + fk), cos(T*dr + fk*1.3)), r = vec2(.3 + h2*1.2, .15 + h1*.6);
      d = (length((q - c)/r) - 1.)*min(r.x, r.y);
    } else d = q.y - ((h1 - .5)*1.6 + (.1 + .25*h2)*sin(q.x*(1.5 + 4.*h3) + h1*TAU + T*dr));   // a strand
    ink = max(ink, gkStroke(d, gkLw*(.5 + h2))*u_wireInk);
  }
  float row = floor(p.y/(gkPx*2.5)), hs = hash11(row*.0137 + now*.731 + 3.);   // hairline streaks across part of the width
  if(hs < u_streaks*.025){ float x0 = (hash11(row*.29 + now) - .5)*A*2., w = .2 + A*hash11(row*.53 + 1.); ink = max(ink, .75*step(abs(p.x - x0), w)); }
  vec2 cell = floor(q*1.6 + lay), f = fract(q*1.6 + lay);   // shards are mirrored with the bands
  float hsh = hash12(cell + 7.);
  if(hsh < u_shards){ float a = hash12(cell + 3.); acc = step(f.x*(.5 + a) + f.y*(1.5 - a), 1.); frShard = hash12(cell + 11.); }
  return ink;
}
vec3 image(vec2 p){
  gkPx = 2./(uRes.y*max(uZoom, .01)); gkLw = gkPx*u_line*.5;
  vec3 bg = background(gl_FragCoord.xy/uRes), inkC = pal(u_inkPos), accC = pal(u_accentPos);
  float A = uRes.x/uRes.y, ink = 0., acc = 0.;
  if(u_mode < .5){
    vec2 hi = vec2(A, 1.) - u_margin, lo = -hi;
    if(u_frame > .5) ink = gkStroke(gkBox(p, hi + gkLw*2., 0.), gkLw);
    if(u_margin > .005 && abs(p.y) < hi.y && abs(abs(p.x) - (hi.x + u_margin*.5)) < u_margin*.32) ink = max(ink, spNoise(step(0., p.x)*5.));
    if(abs(p.x) < hi.x && abs(p.y) < hi.y){
      vec2 q = p;
      bool sym = u_symmetric > .5;
      if(sym){ q.x = abs(q.x); lo.x = 0.; }
      float id;
      vec4 sl = spSlot(q, lo, hi, id);
      if(sym && sl.x - sl.z < 1e-4){ sl.z += sl.x; sl.x = 0.; }   // a slot on the axis spans it
      float a;
      ink = max(ink, spInk(q - sl.xy, sl.zw, id, a));
      acc = a;
    }
  } else {
    float a;
    ink = frInk(p, a);
    acc = a*u_shardMix;
  }
  if(ink > .3 && ink < .6) ink *= u_grey;   // the grey panels (lines and fills are 1)
  vec3 col = mix(bg, mix(inkC, accC, u_mode < .5 ? acc : 0.), clamp(ink, 0., 1.));
  if(u_mode > .5) col = mix(col, pal(u_accentPos + frShard*u_shardSpread)*(1. - .7*clamp(ink, 0., 1.)), acc);   // each shard its own tint
  return col;
}`
},
};

/* Gradient brush (#220) and Gradient blends: one shader, two visualizers. Gradient blends starts on the
   soft tube brush and a set path (a thick matte tube coloured along its length), with its own presets. */
function gbParams(blend){
  const ps = [
    ['brush','Brush: square gradient · ring disc · linear · checker · sunburst · zebra · soft tube · letters or picture',0,7,1,1,I],
    ['path','Path: free curves · zigzag · star · coil · wave · knot · burst · drawn',0,7,1,0,I],
    ['shuffle','Compositions / loop (new strokes each)',1,8,1,1,I],
    ['strokes','Strokes',1,4,1,3,I], ['stamps','Stamps per stroke',4,160,1,48,I],
    ['size','Brush size',.02,.5,.005,.14], ['taper','Taper at the ends',0,1,.01,.3],
    ['len','Stroke length (share of a curve)',.05,1,.01,.45], ['wander','Stroke reach',0,1.5,.01,.55],
    ['curl','Curl (most waves along a stroke)',1,6,1,2,I], ['spread','Spread of the strokes',0,1.2,.01,.35],
    ['drift','Path drift cycles / loop',0,4,1,0,I], ['sway','Sway of a set path (turn, radians)',0,1,.01,.15],
    ['draw','Draw: painted · draw on and wipe',0,1,1,0,I], ['drawCycles','Draw cycles / loop',1,4,1,1,I], ['stagger','Stagger between strokes',0,1,.01,.25],
    ['symmetry','Mirror: off · left/right · top/bottom · both',0,3,1,3,I],
    ['rings','Gradient repeats across a stamp',.2,8,.05,2.5], ['speed','Gradient flow cycles / loop',-8,8,1,2,I],
    ['travel','Gradient shift along the stroke',-1,1,.005,.15], ['strokeShift','Colour step per stroke (palette)',0,1,.005,.2],
    ['rim','Dark rim',0,1,.01,.6], ['gloss','Gloss',0,1,.01,.25], ['light','Light angle (soft tube)',-3.14,3.14,.01,2.36],
    ['checks','Checks or stripes across a stamp',2,16,1,6,I], ['angle','Gradient angle (linear)',-3.14,3.14,.01,0],
    ['eye','Eye at the stroke end (size; 0 off)',0,3,.01,1.6], ['eyeCol','Eye colour (palette pos)',0,1,.005,.55],
    ['pattern','Background: plain · dots · squares',0,2,1,1,I], ['patSize','Pattern cell',.01,.2,.001,.035],
    ['dot','Dot size (share of the cell)',0,1,.01,.45], ['patMix','Pattern strength',0,1,.01,.5], ['patCol','Pattern colour (palette pos)',0,1,.005,.85],
    ['wave','Wave intensity',0,1,.01,.4], ['waveSpeed','Wave cycles / loop',0,8,1,1,I], ['waveK','Wave length',.5,20,.1,6],
    ['erase','Eraser strokes: none · top stroke · every other · all but the first',0,3,1,0,I], ['eraseSize','Eraser size (share of the brush)',.1,2,.01,.6],
    ['eraseRing','Eraser hollow (0 solid, 1 thin ring)',0,1,.01,0], ['eraseGap','Erase with one stamp in every',1,32,1,1,I],
    ['letters','Letters: whole text · one letter each',0,1,1,0,I], ['face','Letters face: upright · along the stroke',0,1,1,0,I],
    ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ];
  if(!blend) return ps;
  // Gradient blends: one soft tube on a set path, coloured along its length (kept in here: gbParams runs while SCENES is being built)
  const d = {brush:6, path:1, strokes:1, stamps:140, size:.15, taper:0, len:1, wander:.75, spread:0, drift:1, sway:.12,
      symmetry:0, rings:1, speed:1, travel:1, rim:.35, gloss:.12, eye:0, pattern:0};
  return ps.map(x => x[0] in d ? [x[0], x[1], x[2], x[3], x[4], d[x[0]], ...x.slice(6)] : x);
}
function gbGroups(){
  return {brush:'Shape', path:'Layout', sway:'Animation', light:'Colour & shading', shuffle:'Animation', strokes:'Layout', stamps:'Shape', size:'Shape', taper:'Shape', len:'Layout', wander:'Layout', curl:'Layout', spread:'Layout',
    drift:'Animation', draw:'Animation', drawCycles:'Animation', stagger:'Animation', symmetry:'Layout', rings:'Colour & shading', speed:'Animation',
    travel:'Colour & shading', rim:'Colour & shading', gloss:'Colour & shading', checks:'Shape', angle:'Shape', eye:'Details', eyeCol:'Details',
    pattern:'Details', patSize:'Details', dot:'Details', patMix:'Details', patCol:'Details', wave:'Details', waveSpeed:'Details', waveK:'Details',
    erase:'Eraser', eraseSize:'Eraser', eraseRing:'Eraser', eraseGap:'Eraser', letters:'Shape', face:'Shape'};
}
function gbGlsl(){
  return `
// Gradient brush: painted strokes made of stamped gradient brushes. A stroke is a row of stamps laid
// along a curve (each stroke a stretch of its own Lissajous figure, whole waves along it), later stamps
// covering earlier ones, so ring discs read as coiled tubes. Brushes: a square tile with a circular
// gradient, a disc of concentric rings, a linear gradient, a checkerboard, a sunburst (an angular
// gradient, whole repeats round a square tile) and zebra (black and white stripes running along the
// stroke, so overlapping stamps join into ribbons). Gradients flow and can shift along the stroke; an
// eye can end each stroke; strokes are mirrored left/right, top/bottom or both. Several compositions
// per loop cut from one set of strokes to the next (each its own seed).
// Stamps are composited front to back with antialiased edges (topmost first, stopping once a pixel is
// covered). The ground is plain or a dot or square pattern whose size moves in waves.
// Soft tube (Gradient blends): round stamps lit like spheres from one side, coloured by how far along the
// stroke they are, so a dense row reads as one matte tube whose colour runs along its length (the blend
// look: circles stepped along a path). Paths are free Lissajous curves or a set shape: a zigzag, a star
// outline, a coil (loops that lap over each other like a slinky lying down), a wave, a torus knot or a
// burst (2*curl+2 spokes from the centre, each its own tube with a round tip, coloured from base to tip and
// tapering toward the centre; each further stroke adds a shorter ring of spokes set between them). The
// Drawn strokes come from the page as DRAWN_N points evenly spaced along each one, and are drawn where they were
// put down when the reach is 1. Mirrored, they are folded along with the picture, so a stroke may cross the middle. The
// closed shapes (star, knot) end where they start, so at full length the tube's end lies over its start.
// Eraser strokes follow their own paths like any other, but cut through the strokes below them instead of
// painting: a solid stamp cuts a hole and a hollow one a ring, down to the ground (or, on a transparent
// background, to the layer below). Strokes above an eraser still paint over the cut. The first stroke is
// never an eraser, since nothing lies under it.
// Letters (or a picture's shape) come from the text visualizers' distance field: the whole text as one stamp, or
// one letter per stamp in turn, so a stroke spells the words out. The gradient follows the outline inward. A stamp
// is only looked up in the field where the pixel is inside the circle round it.
// Seamless: gradient flow, path drift, draw-on cycles, waves and colour flow are whole cycles per loop;
// draw on and wipe runs from an empty stroke back to an empty one.
vec3 gbBurst(float s, float cu, float j){                // burst at s: the spoke's angle, how far out (0 to 1), its length
  float K = 2.*cu + 2., f = min(s, .99999)*K, k = floor(f);
  return vec3((k + .5*mod(j, 2.))*TAU/K, f - k, 1. - .22*j);   // later strokes: shorter rings, set between the spokes
}
uniform vec4 uDrawn[${2*DRAWN_N}];                        // four drawn strokes, two points to a vec4
uniform vec4 uDrawnV;                                     // each one's top speed
vec2 gbDrawn(float s, float j){
  float f = clamp(s, 0., 1.)*${DRAWN_N - 1}.; int i = min(int(f), ${DRAWN_N - 2}), k = int(j)*${DRAWN_N/2} + i/2;
  vec4 v = uDrawn[k];
  return (i & 1) == 0 ? mix(v.xy, v.zw, f - float(i)) : mix(v.zw, uDrawn[k + 1].xy, f - float(i));
}
vec2 gbShape(float pth, float s, float cu, float j){      // a set path at s (0 to 1 along it), about -1..1
  if(pth < 1.5){                                           // zigzag: 2*curl equal segments, starting high
    float f = s*2.*cu;
    return vec2(-1. + 2.*s, .7*(4.*abs(fract(f*.5) - .5) - 1.));
  }
  if(pth < 2.5){                                           // star: curl+3 points, outer and inner corners in turn
    float n = cu + 3., f = s*2.*n, k = floor(f), fr = f - k;
    vec2 v0 = vec2(cos(PI*.5 + k*PI/n), sin(PI*.5 + k*PI/n))*(mod(k, 2.) < .5 ? 1. : .48);
    vec2 v1 = vec2(cos(PI*.5 + (k + 1.)*PI/n), sin(PI*.5 + (k + 1.)*PI/n))*(mod(k + 1., 2.) < .5 ? 1. : .48);
    return mix(v0, v1, fr);
  }
  if(pth < 3.5){                                           // coil: curl+1 loops along a line
    float th = (cu + 1.)*TAU*s;
    return vec2(-.6 + 1.2*s - .38*sin(th), -.38*cos(th));
  }
  if(pth < 4.5) return vec2(-1. + 2.*s, .6*sin(cu*PI*s));  // wave: curl half-waves
  if(pth < 5.5){                                           // knot: the (2, 2*curl+1) torus knot, flattened
    float th = TAU*s, q = 2.*cu + 1.;
    return vec2(cos(2.*th), sin(2.*th))*(2. + cos(q*th))/3.;
  }
  if(pth > 6.5) return gbDrawn(s, j);                      // drawn by hand
  vec3 b = gbBurst(s, cu, j);                              // burst: out along a spoke
  return vec2(cos(b.x), sin(b.x))*b.y*b.z;
}
mat2 gbSway(float j){                                     // a set path's sway: whole drift cycles per loop
  float a = u_sway*sin(T*floor(u_drift + .5) + j*1.7);
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}
// one stroke's own numbers, worked out once before its stamps: its centre, frequencies, phases, sway and top speed
vec2 gbC, gbF, gbH, gbFold; mat2 gbTurn; float gbPth, gbCu, gbJ, gbV;
void gbStroke(float j, float sym){
  float sh = floor(u_shuffle + .5), ci = mod(floor(uPhase*sh), sh)*31.7;   // which composition: back to the first at the loop's end
  float h1 = hash11(j*7.13 + 1. + ci), h2 = hash11(j*3.71 + 2. + ci), h3 = hash11(j*5.17 + 3. + ci), h4 = hash11(j*9.31 + 4. + ci);
  gbPth = floor(u_path + .5); gbCu = floor(u_curl + .5); gbJ = j; gbTurn = gbSway(j);
  gbF = 1. + floor(vec2(h1, h2)*gbCu);                    // whole frequencies, 1 to curl
  gbH = vec2(h3, h4)*TAU + T*floor(u_drift + .5) + vec2(0., 1.3);
  gbC = sym > .5 ? vec2(h3, h4)*u_spread : (vec2(h3, h4)*2. - 1.)*u_spread;   // mirrored: in the quadrant that shows
  // the most a set shape moves per unit along it, so a stretch of stamps can be ruled out from its middle
  float n = gbCu + 3.;
  float v = gbPth < .5 ? TAU*length(gbF) : gbPth < 1.5 ? length(vec2(2., 2.8*gbCu)) : gbPth < 2.5 ? 2.*n*sqrt(1.2304 - .96*cos(PI/n))
    : gbPth < 3.5 ? 1.2 + .38*(gbCu + 1.)*TAU : gbPth < 4.5 ? length(vec2(2., .6*PI*gbCu)) : TAU*length(vec2(2., (2.*gbCu + 1.)/3.));
  if(gbPth > 6.5) v = uDrawnV[int(j)];
  gbFold = vec2(sym == 1. || sym == 3., sym == 2. || sym == 3.)*step(6.5, gbPth);
  gbV = v*u_wander*u_len;
}
vec2 gbPath(float t){
  if(gbPth > .5){
    vec2 s = gbC + u_wander*gbTurn*gbShape(gbPth, t*u_len, gbCu, gbJ);   // a set shape, swaying
    return mix(s, abs(s), gbFold);
  }
  return gbC + u_wander*sin(gbF*(TAU*t*u_len) + gbH);
}
// letter stamps: which part of the field stamp i shows (its middle and half size, in em) and how big an em is, per unit of radius
void gbLetter(float i, out vec2 mid, out vec2 hs, out float em){
  mid = vec2(0.); hs = uTextInk*.5;
  if(u_letters > .5 && uCharCount > .5){ vec4 c = uChars[int(mod(i, min(uCharCount, float(uChars.length()))))]; mid = c.xy; hs = c.zw*.5; }
  em = 1./max(max(hs.x, .75*hs.y), .01);                  // capitals are about three quarters of a line high: they fill the brush size
}
const float GB_LETTER = 1.667;                             // so no corner of a stamp is further out than this many radii
// distance from a letter stamp's edge (negative inside), in units of its radius
float gbLetterSD(vec2 q, vec2 mid, vec2 hs, float em){
  vec2 e = q/em;
  if(u_letters < .5) return textSD(e)*em;
  vec2 b = abs(e) - hs;                                    // one letter: its own box keeps the neighbours out
  return max(textSD(e + mid + uTextOff), max(b.x, b.y))*em;
}
vec3 gbStamp(vec2 q, float r, float k, float sq, float i, float j, float eye, float off, vec2 tg, float cap){
  float br = floor(u_brush + .5), ph = uPhase*floor(u_speed + .5) - i*u_travel/max(floor(u_stamps + .5), 1.) - j*u_strokeShift;
  vec3 col;
  if(eye > .5){                                            // the eye: rings round a dark pupil, a highlight
    col = pal(off + u_eyeCol + k*1.5 - ph);
    col = mix(col, vec3(.02, .02, .05), 1. - smoothstep(.28, .34, k));
    col += .9*exp(-dot(q/r - vec2(-.12, .14), q/r - vec2(-.12, .14))*180.);
    return col*(1. - .7*smoothstep(.86, 1., k));
  }
  if(br > 5.5){                                            // soft tube: colour along the stroke, shaded across it
    // the body is lit as a cylinder (only the distance across the stroke counts), so the stamps join into
    // one smooth tube; the two end stamps are lit as spheres on their outer halves, for round caps that
    // meet the body without a seam
    vec2 nq = q/r, ax = vec2(-tg.y, tg.x), nn = ax*dot(nq, ax) + tg*max(dot(nq, tg)*cap, 0.)*cap;   // cap 1: the end's front half, -1: the start's back half
    vec3 N = vec3(nn, sqrt(max(0., 1. - dot(nn, nn)))), L = normalize(vec3(cos(u_light), sin(u_light), 1.));
    col = pal(off - ph)*(.62 + .38*max(dot(N, L), 0.));    // ph runs along the stroke by travel
    col *= 1. - .5*u_rim*smoothstep(.55, 1., length(nn));
    return col + u_gloss*pow(max(dot(reflect(-L, N), vec3(0., 0., 1.)), 0.), 12.);
  }
  if(br > 4.5){                                           // zebra: stripes along the stroke
    float v = dot(q/r, vec2(-tg.y, tg.x))*.5*floor(u_checks + .5) - ph;
    col = vec3(step(.5, fract(v)));
  } else if(br > 3.5){                                     // sunburst: whole repeats round the tile
    col = pal(off + (atan(q.y, q.x)/TAU + .5)*max(1., floor(u_rings + .5)) - ph);
  } else if(br > 2.5){                                     // checker
    float n = floor(u_checks + .5);
    vec2 g = floor((q/r*.5 + .5)*n);
    col = vec3(mod(g.x + g.y, 2.));
  } else if(br > 1.5){                                     // linear
    float l = dot(q/r, vec2(cos(u_angle), sin(u_angle)))*.5 + .5;
    col = pal(off + l*u_rings - ph);
  } else col = pal(off + k*u_rings - ph);                  // square tile or ring disc: a circular gradient; a letter: k runs inward from its outline
  col *= 1. - u_rim*smoothstep(.72, 1., sq > .5 ? max(abs(q.x), abs(q.y))/r : k);
  col += u_gloss*exp(-dot(q/r - vec2(-.35, .35), q/r - vec2(-.35, .35))*7.);
  return col;
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;          // once, outside every branch
  float off = u_offset + uPhase*(floor(u_flow + .5) + uPalCycles);
  // the ground: plain, or a pattern whose size moves in waves
  vec4 col = vec4(background(gl_FragCoord.xy/uRes), 1.);
  float pt = floor(u_pattern + .5);
  if(pt > .5){
    vec2 g = p/u_patSize, id = floor(g), f = fract(g) - .5;
    float wv = sin(dot(id*u_patSize, vec2(1., .6))*u_waveK - T*floor(u_waveSpeed + .5));
    float sz = clamp(u_dot*(1. + u_wave*wv), 0., 1.)*.5, pc = px/u_patSize;
    float dd = (pt < 1.5 ? length(f) : max(abs(f.x), abs(f.y))) - sz;
    col = bgOver(col, pal(off + u_patCol), u_patMix*(1. - smoothstep(-pc, pc, dd)));
  }
  // mirror
  float sym = floor(u_symmetry + .5);
  vec2 m = p;
  if(sym == 1. || sym == 3.) m.x = abs(m.x);
  if(sym == 2. || sym == 3.) m.y = abs(m.y);
  // strokes, front to back: the last stroke's last stamp is on top
  float pth = floor(u_path + .5), cu = floor(u_curl + .5);
  bool burst = pth > 5.5 && pth < 6.5;
  float NS = floor(u_strokes + .5), S = floor(u_stamps + .5), br = floor(u_brush + .5), sqB = br < .5 || (br > 2.5 && br < 4.5) ? 1. : 0.;
  float eyeR = u_eye > .001 ? u_eye : 0.;
  bool type = br > 6.5;
  float lb = 1.;                                           // how far a stamp reaches, in radii
  if(type){ lb = GB_LETTER; if(u_letters < .5) lb += length(uTextOff)/max(max(uTextInk.x, .75*uTextInk.y)*.5, .01); }
  float er = floor(u_erase + .5), gap = floor(u_eraseGap + .5);
  vec3 acc = vec3(0.);
  float a = 0., cut = 0.;                                  // covered so far, and the part of that an eraser took: the ground shows there
  for(int jj = 3 + LOOP0; jj >= 0; jj--){
    float j = float(jj);
    if(j >= NS) continue;
    bool rub = j > .5 && (er > 2.5 || (er > 1.5 ? mod(j, 2.) > .5 : er > .5 && j > NS - 1.5));
    float t0 = 0., t1 = 1.;
    if(u_draw > .5){                                       // draw on over the first half, wipe from the start over the second
      float f = fract(uPhase*floor(u_drawCycles + .5) + j*u_stagger);
      t1 = min(1., 2.*f); t0 = max(0., 2.*f - 1.);
    }
    gbStroke(j, sym);
    // the stamps in stretches of 8, last first: a pixel out of reach of a whole stretch skips it (its stamps would draw
    // nothing here). A burst jumps from spoke to spoke, so there only the frame of the whole burst can rule stamps out
    float dt = 1./max(S - 1., 1.), reach = u_size*(rub ? u_eraseSize*lb : max(lb, eyeR)) + px*2.;
    for(int c = 19 + LOOP0; c >= 0; c--){
      int lo = c*8, hi = min(lo + 7, int(S) - 1);
      if(hi < lo) continue;
      float ta = float(lo)*dt, tb = float(hi)*dt;
      bool near = burst ? length(m - gbC) < u_wander + reach : length(m - gbPath(.5*(ta + tb))) < gbV*.5*(tb - ta) + reach*1.4143;
      if(ta > t1 + 1e-5 || tb < t0 - 1e-5) near = false;
      for(int ii = hi; near && ii >= lo; ii--){
        float i = float(ii), t = i/max(S - 1., 1.);   // divided, not times dt: the last stamp has to land on exactly 1
        if(t > t1 || t < t0) continue;
        if(rub && mod(i, gap) > .5) continue;
        bool isEye = !rub && u_eye > .001 && ii == int(S) - 1;
        vec3 bu = burst ? gbBurst(t*u_len, cu, j) : vec3(0.);
        float tt = burst ? .5*bu.y : t;                      // a burst's spokes taper toward the centre only
        float r = u_size*(1. - u_taper*pow(abs(2.*tt - 1.), 2.))*(rub ? u_eraseSize : isEye ? u_eye : 1.);
        vec2 q = m - gbPath(t);
        float sq = isEye ? 0. : sqB, d = sq > .5 ? max(abs(q.x), abs(q.y)) : length(q);
        bool letter = type && !isEye;
        vec2 tg = vec2(1., 0.);
        if(letter){
          if(d > r*lb + px) continue;                        // out of its reach: no need to read the field
          if(u_face > .5){ tg = burst ? gbTurn*vec2(cos(bu.x), sin(bu.x)) : normalize(gbPath(min(t + .01, 1.)) - gbPath(max(t - .01, 0.)) + 1e-5); q = vec2(dot(q, tg), dot(q, vec2(-tg.y, tg.x))); }
          vec2 mid, hs; float em; gbLetter(i, mid, hs, em);
          d = r + r*gbLetterSD(q/r, mid, hs, em);            // as for a disc: r at the edge, less inside
        }
        float cv = 1. - smoothstep(r - px, r + px, d);
        if(cv <= 0.) continue;
        if(rub){
          if(u_eraseRing > .001) cv *= smoothstep(-px, px, d - r*(letter ? .7 + .28*u_eraseRing : u_eraseRing*.95));   // hollow: the middle stays
          float w = (1. - a)*cv;
          cut += w; a += w;
          if(a > .995) break;
          continue;
        }
        float w = (1. - a)*cv;
        if(!letter) tg = burst ? gbTurn*vec2(cos(bu.x), sin(bu.x)) : br < 4.5 ? vec2(1., 0.)   // the stroke's direction, for zebra, the soft tube and a burst's colour
          : normalize(gbPath(min(t + .01, 1.)) - gbPath(max(t - .01, 0.)) + 1e-5);
        float cap = i == floor(t1*(S - 1.) + 1e-4) ? 1. : i == ceil(t0*(S - 1.) - 1e-4) ? -1. : 0.;   // the last and first stamps drawn: a tube's round ends
        if(burst && cap == 0.){                              // a burst: every spoke has its own ends
          cap = gbBurst((t + dt)*u_len, cu, j).x != bu.x ? 1. : gbBurst((t - dt)*u_len, cu, j).x != bu.x ? -1. : 0.;
        }
        // a burst colours each spoke from base to tip by the pixel's own distance out (a spoke has few stamps, so
        // stepping the colour per stamp would band)
        float al = burst ? clamp(bu.y + dot(q, tg)/max(bu.z*u_wander, 1e-3), 0., 1.)*S : i;
        acc += w*gbStamp(q, r, letter ? clamp(d/r*2. - 1., 0., 1.) : length(q)/r, sq, al, j, isEye ? 1. : 0., off, tg, cap);
        a += w;
        if(a > .995) break;
      }
      if(a > .995) break;
    }
    if(a > .995) break;
  }
  return bgDone(vec4(acc, 0.) + col*(1. - a + cut));
}`;
}

/* Picture dust (#224): a picture, or the layers below (the Dust effect, 05b-effects.js), as hundreds of
   thousands of points (09f-points.js) that drift, blow away as smoke, burst, gather, melt or breathe,
   every one on its own clock within the loop. */
function dustParams(fx){
  return [
    ['count','Points (thousands)',16,1024,1,256,I],
    ...(fx ? [] : [['size','Picture size (share of the frame height)',.2,1.5,.01,.85]]),
    ['thresh','Leave out pixels darker than',0,.6,.005,.04],
    ['dot','Point size (pixels at 1080p)',.5,6,.05,1.8], ['sizeLum','Size follows brightness',0,1,.01,.5],
    ['motion','Motion: drift · smoke · burst · gather · melt · breathe',0,5,1,1,I],
    ['amount','Reach',0,3,.01,.9], ['cycles','Cycles / loop',1,8,1,1,I], ['stagger','Stagger (each point on its own clock)',0,1,.01,.8],
    ['hold','Rest before leaving (smoke, melt)',0,.9,.01,.35], ['wind','Wind direction (radians)',-3.14,3.14,.01,.5], ['spread','Spread',0,2,.01,.5],
    ['turb','Turbulence',0,1.5,.01,.35], ['turbScale','Turbulence scale',.5,12,.1,3], ['pile','Pile height (melt)',0,1,.01,.4],
    ['wander','Wander',0,3,.01,.6], ['wanderSpeed','Wander cycles / loop',0,8,1,2,I],
    ['depth','Depth from brightness',0,1.5,.01,0], ['invDepth','Bright parts: near · far',0,1,1,0,I],
    ['turns','Turns / loop',-3,3,1,0,I], ['yaw','Turn angle',-3.14,3.14,.01,0], ['sway','Sway',0,1.5,.01,0], ['swayCycles','Sway cycles / loop',1,6,1,1,I],
    ['tilt','Tilt',-1.2,1.2,.01,0], ['persp','Perspective',0,1,.01,.35],
    ['look','Look: dust · glow',0,1,1,0,I], ['colour','Colour: picture · palette · mono',0,2,1,0,I],
    ['density','Density',.05,8,.01,3], ['bright','Brightness',.2,3,.01,1.1],
    ...(fx ? [['under','Original underneath',0,1,.01,0]] : []),
    ['colSpan','Colour span (palette)',0,3,.01,1], ['offset','Colour offset (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-6,6,1,0,I],
  ];
}
function dustGroups(fx){
  const g = {};
  for(const k of ['count', 'size', 'thresh', 'dot', 'sizeLum']) g[k] = 'Shape';
  for(const k of ['motion', 'amount', 'cycles', 'stagger', 'hold', 'wind', 'spread', 'turb', 'turbScale', 'pile', 'wander', 'wanderSpeed']) g[k] = 'Animation';
  for(const k of ['depth', 'invDepth', 'turns', 'yaw', 'sway', 'swayCycles', 'tilt', 'persp']) g[k] = 'Layout';
  for(const k of ['look', 'colour', 'density', 'bright', 'under', 'colSpan', 'offset', 'flow']) g[k] = 'Colour & shading';
  delete g[fx ? 'size' : 'under'];   // only the picture has a size; only the effect has the original underneath
  return g;
}
function dustGlsl(fx){
  return `
// Picture dust: point i has a home on a jittered grid over the picture (an effect: the whole frame), takes
// its colour there, and leaves pixels darker than the threshold out. Its own clock u = fract(phase*cycles +
// stagger*hash) runs whole cycles per loop; the motion's envelope e(u) is 0 at home: drift and breathe go
// out and back, burst flies out between the ends, gather is out at the ends, smoke and melt rest, then go
// (fading out before their clock wraps back to home). Brightness can push it toward or away from the
// camera, and the cloud turns whole turns per loop.
float pdLum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float pdAspect(){ return ${fx ? 'uRes.x/uRes.y' : 'uImgOn > .5 ? uImgSize.x/max(uImgSize.y, 1.) : 1.'}; }
vec4 pdPic(vec2 uv){
${fx ? '  return vec4(textureLod(uSrc, uv, 0.).rgb, 1.);' : `  if(uImgOn > .5) return textureLod(uImg, uv, 0.);
  if(uImgOn < -.5) return vec4(0.);                      // still decoding
  vec2 q = uv*2. - 1.; float r2 = dot(q, q);           // no picture: a lit globe in the palette
  if(r2 > 1.) return vec4(0.);
  vec3 n = vec3(q, sqrt(1. - r2));
  float lit = clamp(dot(n, normalize(vec3(-.55, .6, .6))), 0., 1.), tx = vnoise3(n*4. + 3.)*.65 + vnoise3(n*11.)*.35;
  return vec4(pal(u_offset + .1 + tx*.55)*(.12 + lit)*(.7 + .6*tx), smoothstep(1., .94, r2));`}
}
bool pointAt(int id, out vec2 q, out float size, out vec4 col){
  float N = uPtsN, fi = float(id), A = pdAspect(), cols = ceil(sqrt(N*A)), rows = ceil(N/cols);
  float h1 = ptHash(id, 1), h2 = ptHash(id, 2), h3 = ptHash(id, 3), h4 = ptHash(id, 4);
  vec2 uv = (vec2(mod(fi, cols), floor(fi/cols)) + vec2(h1, h2))/vec2(cols, rows);
  vec4 pc = pdPic(uv);
  float L = pdLum(pc.rgb), a = pc.a*smoothstep(u_thresh - .05, u_thresh, L);
  if(a < .004) return false;
  vec2 home = (uv - .5)*2.*vec2(A, 1.)${fx ? '' : '*u_size*min(1., uRes.x/uRes.y/A)'};   // a picture fits inside the frame
  float cyc = floor(u_cycles + .5), u = fract(uPhase*cyc + u_stagger*h3), m = floor(u_motion + .5), e;
  if(m < .5 || m > 4.5) e = .5 - .5*cos(TAU*u);                          // drift, breathe: out and back
  else if(m < 1.5 || m > 3.5) e = smoothstep(u_hold, 1., u);            // smoke, melt: rest, then go
  else if(m < 2.5) e = sin(PI*u)*sin(PI*u);                               // burst: home at the ends
  else e = cos(PI*u)*cos(PI*u);                                           // gather: home in the middle
  float reach = u_amount*(.35 + .65*h2), ts = u_turbScale;
  vec2 tb = vec2(sin(home.y*ts + e*5. + h1*TAU) + .5*sin(home.x*ts*1.9 - e*3.), cos(home.x*ts + e*4. + h3*TAU) + .5*cos(home.y*ts*2.3 + e*6.))*u_turb*e;
  vec2 dir = vec2(cos(h4*TAU), sin(h4*TAU)), d;
  if(m < .5) d = tb*.6;
  else if(m < 1.5) d = normalize(vec2(cos(u_wind), sin(u_wind)) + dir*u_spread + 1e-4)*reach*e*e*2. + tb;   // smoke: carried off by the wind
  else if(m < 3.5) d = normalize(mix(dir, normalize(home + 1e-4), clamp(u_spread*.5, 0., 1.)) + 1e-4)*reach*e + tb;
  else if(m < 4.5) d = vec2((h1 - .5)*.25*e + tb.x*.3, -reach*e*e*2.5);   // melt: falls faster and faster
  else d = home*reach*e*.35 + tb*.4;
  float ws = floor(u_wanderSpeed + .5);
  d += u_wander*.015*vec2(sin(T*ws + h1*TAU + home.y*6.), cos(T*ws + h2*TAU + home.x*6.));
  vec2 p = home + d;
  if(m > 3.5 && m < 4.5) p.y = max(p.y, -1. + h3*u_pile*.25);           // and piles on the floor
  float fade = m > .5 && m < 1.5 ? 1. - smoothstep(.5, 1., e) : m > 3.5 && m < 4.5 ? 1. - smoothstep(.93, 1., e) : 1.;
  vec3 P = vec3(p, (u_invDepth > .5 ? .5 - L : L - .5)*u_depth + (m > 1.5 && m < 3.5 ? (h3 - .5)*reach*e : 0.));
  P.xz = rot(u_yaw + T*floor(u_turns + .5) + u_sway*sin(T*floor(u_swayCycles + .5)))*P.xz; P.yz = rot(u_tilt)*P.yz;
  float k = 1./max(.25, 1. - P.z*u_persp*.5);
  q = P.xy*k;
  size = u_dot*mix(1., .35 + 1.3*L, u_sizeLum)*k;
  float cm = floor(u_colour + .5);
  col = vec4(cm < .5 ? pc.rgb : cm < 1.5 ? pal(u_offset + L*u_colSpan + uPhase*floor(u_flow + .5)) : vec3(.35 + .65*L), a*fade);
  return true;
}
#ifndef POINTS_VS
// dust: the points' own colour, as thick as they lie; glow: their light adds up
vec3 image(vec2 p){
  vec4 a = ptsAt(p);
  vec3 bg = ${fx ? 'src(p)*u_under' : 'background(gl_FragCoord.xy/uRes)'};
  if(floor(u_look + .5) < .5) return bgDone(bgOver(vec4(bg, 1.), a.rgb/max(a.a, 1e-5)*u_bright, 1. - exp(-a.a*u_density)));
  return bgDone(vec4(bg + 1. - exp(-a.rgb*u_density*u_bright), 1.));
}
#endif
`;
}
