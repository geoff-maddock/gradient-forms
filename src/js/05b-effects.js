/* ============================================================================
   Effect layers: "visualizers" of kind 'fx' that change the layers below them
   instead of drawing something new (Resolume's effects, Hydra's kaleid /
   pixelate / modulate). They are added from the add-a-layer menu (not the
   visualizer list), and the stack hands them its picture so far as uSrc
   (drawStack in 09-layers.js). Everything else (presets, motion sets, MIDI,
   links, scenes, sequences) works as for any visualizer.
   ========================================================================== */
const FX_LIB = `
uniform sampler2D uSrc;   // the layers below, composited
// p in scene units (y from -1 to 1) to texture coordinates; outside the frame the picture is mirrored, so warps never show an edge
vec2 srcST(vec2 p){ vec2 st = vec2(p.x*uRes.y/uRes.x, p.y)*.5 + .5; return 1. - abs(1. - mod(st, 2.)); }
vec3 src(vec2 p){ return texture(uSrc, srcST(p)).rgb; }
float srcLum(vec2 p){ return dot(src(p), vec3(.299, .587, .114)); }
// a softer reading: mip level lod (0 = the picture itself). Only an effect with mips:true gets the levels; others read level 0
float srcLumLod(vec2 p, float lod){ return dot(textureLod(uSrc, srcST(p), lod).rgb, vec3(.299, .587, .114)); }
// palette position for a 0 → 1 ramp: palettes of stops are cyclic (1 wraps back to the first stop), so a ramp ends on the last stop
float fxRamp(float t){ return uPalMode == 0 ? t : t*(float(uNStops) - 1.)/float(uNStops); }
`;
// an effect with keeps:true sets gKeep, a number of its own per pixel that it finds in uPrev's alpha on its next frame. It has none
// when it draws straight to the screen, where alpha would show the page behind
const KEEP_LIB = 'uniform float uKeeps;\nfloat gKeep = 0.;\n', KEEP_MAIN = MAIN2D.replace(/vec4\(a, 1\.\);\s*}\s*$/, 'vec4(a, uKeeps > .5 ? gKeep : 1.);\n}\n');
const isFx = id => !!SCENES[id] && SCENES[id].kind === 'fx';

Object.assign(SCENES, {
fxPigment: {
  name:'Brush & pigment', kind:'fx', section:'fx',
  params:[
    ['size','Brush scale',.004,.12,.001,.033], ['length','Stroke length',.45,1.8,.01,1.36],
    ['angle','Brush angle',-3.14,3.14,.01,.56], ['follow','Follow contours',0,1,.01,.88],
    ['bristle','Split bristles',0,1,.01,.56], ['dry','Dry edges',0,1,.01,.42],
    ['wet','Colour bleed',0,1,.01,.31], ['protect','Protect detail',0,1,.01,.74],
    ['relief','Raised pigment',0,1,.01,.46], ['canvas','Canvas weave',0,1,.01,.32],
    ['sweep','Brush swing',0,1,.01,.08], ['cycles','Swings / loop',1,8,1,1,I],
    ['amount','Paint mix',0,1,.01,.88],
  ],
  glsl:`
// Jitter a stable lattice of dabs. Each dab reads its own centre and
// gradient so individual strokes don't bend into ribbons across an edge.
vec3 image(vec2 p){
  vec3 base=src(p);
  if(u_amount<=0.) return base;
  float r=u_size, px=2./uRes.y, aa=clamp(px/r,.015,.55);
  vec2 q=p/r, cell=floor(q);
  vec3 pigment=vec3(0.);
  float mass=0., light=0.;
  float sway=u_sweep*sin(T*u_cycles);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 id=cell+vec2(i,j);
    vec3 h=hash33(vec3(id,19.));
    vec2 center=id+.5+.65*(h.xy-.5), v=q-center;
    float radius=length(v);
    // Fade out before leaving the 3x3 neighbourhood, including jitter.
    if(radius>1.17) continue;
    vec2 c=center*r;
    vec3 ink=src(c);
    vec2 dx=vec2(.46*r,0.);
    vec2 g=vec2(srcLum(c+dx)-srcLum(c-dx),srcLum(c+dx.yx)-srcLum(c-dx.yx));
    float a=u_angle+sway+(h.z-.5)*.94;
    vec2 dir=vec2(cos(a),sin(a));
    vec2 along=vec2(-g.y,g.x)/max(length(g),1e-5);
    if(dot(along,dir)<0.) along=-along;
    dir=normalize(mix(dir,along,u_follow*smoothstep(.018,.18,length(g))));
    vec2 n=vec2(-dir.y,dir.x);
    float x=dot(dir,v), y=dot(n,v)+.12*x*x*(h.y-.5);
    float fibre=sin(31.*y+h.x*53.+1.7*x)*.55+.45*sin(53.*y+17.*h.z);
    fibre*=1.-smoothstep(.04,.18,aa);
    float d=length(vec2(x/(.74*u_length),y/(.42+.21*h.x)));
    d+=u_bristle*(.12*fibre+.09*sin(14.*y+h.z*41.));
    float mark=(1.-smoothstep(.78-aa,1.+aa,d))*(1.-smoothstep(.9,1.17,radius));
    mark*=mix(1.,smoothstep(-.76,.5,fibre+1.-d),u_dry);
    float delta=length(ink-base);
    float weight=mark*(.38+h.y)*(1.-u_protect*smoothstep(.12,.58,delta));
    pigment+=weight*ink;
    mass+=weight;
    light+=weight*(.24*fibre+.12*(h.z-.5)+.53*dot(n,vec2(-.6,.8))*y);
  }
  vec3 paint=(pigment+.027*base)/(mass+.027);
  // Wick pigment along the chosen direction in the gaps between dabs.
  vec2 wick=vec2(cos(u_angle+sway),sin(u_angle+sway))*r*.57;
  vec3 bleed=(src(p+wick)+src(p-wick))*.5;
  float edge=smoothstep(.05,.5,length(base-bleed));
  paint=mix(paint,bleed,u_wet*(1.-u_protect*edge)*(.82-.47*min(mass,1.)));
  paint=mix(paint,base,u_protect*edge*.84);
  float linen=sin(662.*p.x+.62*sin(487.*p.y))*sin(518.*p.y);
  linen*=smoothstep(300.,720.,uRes.y);
  float tooth=hash12(floor(p*251.))-.5;
  paint+=(.12+paint)*(.32*u_relief*light/(mass+.1)+u_canvas*(.064*linen+.083*tooth));
  return mix(base,paint,u_amount);
}`
},
fxDust: {
  name:'Dust', kind:'fx', section:'fx',
  params: dustParams(true), groups: dustGroups(true),
  points: {keys: ['count'], cpu: ['count'], count: p => [+p.count*1000, 1]},   // the layers below as points (09f-points.js; 02-scenes.js dustGlsl)
  glsl: dustGlsl(true)
},
fxKaleido: {
  name:'Kaleidoscope', kind:'fx', section:'fx',
  params:[
    ['mode','Mode: kaleidoscope · mirror left/right · mirror top/bottom · four-way',0,3,1,0,I],
    ['segments','Segments',2,24,1,6,I], ['angle','Angle',-3.14,3.14,.01,0], ['spin','Spin turns / loop',-4,4,1,0,I],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0], ['scale','Zoom into the source',.2,4,.01,1],
    ['twist','Twist toward the rim',-3,3,.01,0], ['srcX','Aim at X',-1.5,1.5,.005,0], ['srcY','Aim at Y',-1,1,.005,.15], ['drift','Source drift',0,1,.005,0], ['driftCycles','Drift cycles / loop',-4,4,1,1,I],
  ],
  glsl: `
// Kaleidoscope: fold the plane into mirrored wedges round a centre (or mirror it), then read the layers below there.
vec3 image(vec2 p){
  vec2 c = vec2(u_cx, u_cy), q = p - c;
  float m = floor(u_mode + .5), a0 = u_angle + T*floor(u_spin + .5);
  q *= rot(a0 + u_twist*length(q));
  if(m < .5){
    float n = max(2., floor(u_segments + .5)), sec = TAU/n, an = abs(mod(atan(q.y, q.x), sec) - sec*.5);
    an += PI*.5 - sec*.25;   // the wedge points up, where most visualizers put their subject
    q = length(q)*vec2(cos(an), sin(an));
  } else if(m < 1.5) q.x = abs(q.x);
  else if(m < 2.5) q.y = abs(q.y);
  else q = abs(q);
  float dc = floor(u_driftCycles + .5);
  vec2 drift = u_drift*vec2(cos(T*dc), sin(T*dc));
  return src(q*rot(-a0)/u_scale + c + vec2(u_srcX, u_srcY) + drift);
}`
},
fxPixel: {
  name:'Pixelate', kind:'fx', section:'fx',
  params:[
    ['cell','Cell size',.004,.25,.001,.03], ['shape','Cell: square · circle · diamond · LED bars',0,3,1,0,I],
    ['gap','Gap between cells',0,.9,.01,.1], ['levels','Colour levels (0 = all)',0,16,1,0,I],
    ['wave','Size wave',0,1,.01,0], ['waveFreq','Wave rings',0,12,.1,3], ['waveCycles','Wave cycles / loop',-8,8,1,1,I],
    ['glow','Cell glow',0,1,.01,0],
  ],
  glsl: `
// Pixelate: one colour per cell, sampled from the cell centre, drawn as squares, dots, diamonds or LED bars with gaps.
vec3 image(vec2 p){
  float px = length(fwidth(p))*.7;   // measured once, outside any branch
  float cs = u_cell*(1. + u_wave*.6*sin(length(p)*u_waveFreq*TAU - T*floor(u_waveCycles + .5)));
  vec2 id = floor(p/cs), f = (fract(p/cs) - .5)*cs;
  vec3 col = src((id + .5)*cs);
  float lv = floor(u_levels + .5);
  if(lv > 0.) col = floor(col*lv + .5)/lv;
  float sh = floor(u_shape + .5), r = cs*.5*(1. - u_gap), d;
  if(sh < .5) d = max(abs(f.x), abs(f.y)) - r;
  else if(sh < 1.5) d = length(f) - r;
  else if(sh < 2.5) d = (abs(f.x) + abs(f.y))*.7071 - r*.85;
  else {   // LED: three thin red, green and blue bars per cell
    float u = (f.x/cs + .5)*3., k = clamp(floor(u), 0., 2.);
    col *= vec3(k == 0. ? 1. : 0., k == 1. ? 1. : 0., k == 2. ? 1. : 0.)*2.2;
    d = max(abs(fract(u) - .5)*cs/3. - r/3., abs(f.y) - r);
  }
  float on = 1. - smoothstep(-px, px, d);
  return col*on + col*u_glow*.5*exp(-max(d, 0.)/(cs*.25));
}`
},
fxRgb: {
  name:'RGB split', kind:'fx', section:'fx',
  params:[
    ['mode','Mode: straight · radial · spinning',0,2,1,0,I], ['amount','Split amount',0,.25,.001,.02], ['angle','Angle',-3.14,3.14,.01,0],
    ['spin','Spin turns / loop',-4,4,1,1,I], ['wobble','Wobble',0,1,.01,0], ['wobbleCycles','Wobble cycles / loop',1,16,1,4,I],
    ['slices','Glitch slices',0,1,.01,0], ['sliceRows','Slice rows',4,120,1,30],
  ],
  glsl: `
// RGB split: the red and blue channels read from offset positions; straight, radial (lens fringing) or spinning, with optional glitch slices.
vec3 image(vec2 p){
  float m = floor(u_mode + .5), a = u_angle + (m > 1.5 ? T*floor(u_spin + .5) : 0.);
  float amt = u_amount*(1. + u_wobble*sin(T*floor(u_wobbleCycles + .5) + p.y*3.));
  vec2 off = m > .5 && m < 1.5 ? p*amt*1.5 : vec2(cos(a), sin(a))*amt;
  if(u_slices > 0.){
    float row = floor((p.y + 1.)*u_sliceRows*.5), sc = floor(uPhase*floor(u_wobbleCycles + .5)*2.);
    float h = hash12(vec2(row, sc));
    if(h < u_slices*.5) p.x += (hash12(vec2(row + 7.1, sc)) - .5)*u_amount*6.;
  }
  return vec3(src(p + off).r, src(p).g, src(p - off).b);
}`
},
fxDisplace: {
  name:'Displace', kind:'fx', section:'fx',
  params:[
    ['source','Warp by: noise · waves · swirl · bulge · the picture itself',0,4,1,0,I], ['amount','Amount',0,.6,.005,.08],
    ['scale','Pattern scale',.2,12,.05,2], ['angle','Angle',-3.14,3.14,.01,0], ['cycles','Evolve cycles / loop',-8,8,1,1,I],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
  ],
  glsl: `
// Displace: move where each pixel reads the layers below, by looping noise, waves, a swirl, a bulge, or the picture's own brightness (Hydra's modulate).
float dnoise(vec2 q){ float c = floor(u_cycles + .5); vec3 x = vec3(q, 0.) + vec3(cos(T*c), sin(T*c), 0.)*.8; return vnoise3(x)*.6 + vnoise3(x*2.1 + 3.7)*.4; }
vec3 image(vec2 p){
  float s = floor(u_source + .5), c = floor(u_cycles + .5);
  vec2 q = p - vec2(u_cx, u_cy), d;
  if(s < .5) d = vec2(dnoise(q*u_scale), dnoise(q*u_scale + 9.1)) - .5;
  else if(s < 1.5){ vec2 r = q*rot(u_angle); d = vec2(sin(r.y*u_scale*PI + T*c), 0.)*rot(-u_angle)*.5; }
  else if(s < 2.5){ float r = length(q); d = q*rot(PI*.5)*sin(T*c + r*u_scale)*.8; }
  else if(s < 3.5){ float r = length(q); d = -q*exp(-r*r*u_scale)*(1. + .5*sin(T*c))*1.5; }
  else { float e = .004*u_scale + .002; d = vec2(srcLum(p + vec2(e, 0.)) - srcLum(p - vec2(e, 0.)), srcLum(p + vec2(0., e)) - srcLum(p - vec2(0., e)))*rot(u_angle + T*c)*4.; }
  return src(p + d*u_amount*2.);
}`
},
fxWire: {
  name:'Wireframe warp', kind:'fx', section:'fx',
  params:[
    ['shape','Shape (0 grid, 1 triangles, 2 hexagons, 3 web, 4 polygons, 5 cubes, 6 grid again)',0,6,.01,0], ['cells','Cells',1,40,.1,8],
    ['sides','Sides (web and polygons)',3,12,1,6,I], ['angle','Angle',-3.14,3.14,.01,0], ['tilt','Perspective tilt',-.9,.9,.01,0],
    ['line','Line weight (0 = none)',0,1,.005,.15],
    ['warp','Warp strength',0,1,.005,.35], ['lens','Warp in each cell: facet lens · pinch · bulge · twist',0,3,1,0,I], ['jitter','Jitter',0,1,.01,0],
    ['glow','Line glow',0,1,.01,.2], ['lineCol','Line colour: palette · source · inverted',0,2,1,0,I],
    ['morph','Morph travel (shapes)',0,6,.01,0], ['morphCycles','Morph cycles / loop',0,8,1,1,I], ['spin','Spin turns / loop',-4,4,1,0,I],
    ['pulse','Pulse',0,1,.01,0], ['pulseCycles','Pulse and jitter cycles / loop',1,16,1,2,I],
  ],
  groups:{shape:'Shape', cells:'Shape', sides:'Shape', angle:'Shape', tilt:'Shape', line:'Shape',
    warp:'Glow & effects', lens:'Glow & effects', jitter:'Glow & effects', glow:'Glow & effects', lineCol:'Colour & shading',
    morph:'Animation', morphCycles:'Animation', spin:'Animation', pulse:'Animation', pulseCycles:'Animation'},
  glsl: `
// Wireframe warp: lay a geometric wireframe (grid, triangles, hexagons, polar web, concentric polygons, isometric cubes)
// over the picture below, possibly tilted into perspective, and refract the picture through its cells. The shape
// morphs continuously (6 wraps back to the grid), and the lines go from none through hairlines to thick bars.
// wcell: the cell of tiling k round g (cell units). Returns the offset from the cell centre (xy), the distance to the
// nearest edge (z) and the cell's inner radius (w); id names the cell, face is a cube face's shade (-1..1).
vec4 wcell(float k, vec2 g, float n, out vec2 id, out float face){
  face = 0.;
  if(k < .5){   // square grid
    id = floor(g); vec2 o = g - id - .5;
    return vec4(o, .5 - max(abs(o.x), abs(o.y)), .5);
  }
  if(k < 1.5){   // equilateral triangles, side 1.2
    vec2 h = g/1.2, s = vec2(h.x - h.y*.57735, h.y*1.1547), i = floor(s), f = s - i;
    bool up = f.x + f.y > 1.;
    vec3 b = up ? vec3(1. - f.x, 1. - f.y, f.x + f.y - 1.) : vec3(f, 1. - f.x - f.y);
    vec2 cs = i + (up ? vec2(2./3.) : vec2(1./3.));
    id = i*2. + (up ? 1. : 0.);
    return vec4((h - vec2(cs.x + cs.y*.5, cs.y*.866025))*1.2, min(b.x, min(b.y, b.z))*.866025*1.2, .3464);
  }
  vec2 hs = vec2(1., 1.732051);
  vec4 hc = floor(vec4(g, g - vec2(.5, 1.))/hs.xyxy) + .5;
  vec4 hh = vec4(g - hc.xy*hs, g - (hc.zw + .5)*hs);
  bool ha = dot(hh.xy, hh.xy) < dot(hh.zw, hh.zw);
  vec2 ho = ha ? hh.xy : hh.zw, hid = ha ? hc.xy : hc.zw + .5;
  float hex = .5 - max(dot(abs(ho), vec2(.5, .866025)), abs(ho.x));   // pointy-top hexagons, inner radius .5
  if(k < 2.5){ id = hid; return vec4(ho, hex, .5); }
  if(k < 4.5){   // polar web (spokes and straight-sided rings) or concentric polygons (rings only)
    float sec = TAU/n, a = atan(g.y, g.x), si = floor(a/sec), da = a - (si + .5)*sec, r = length(g);
    float rp = r*cos(da), ri = floor(rp);
    vec2 dir = vec2(cos((si + .5)*sec), sin((si + .5)*sec));
    float ring = .5 - abs(rp - ri - .5);
    if(k < 3.5){
      id = vec2(si, ri);
      float rc = ri + .5;
      return vec4(g - dir*rc, min(ring, r*sin(sec*.5 - abs(da))), min(.5, rc*tan(sec*.5)));
    }
    id = vec2(0., ri);
    return vec4(dir*(rp - ri - .5), ring, .5);
  }
  // isometric cubes: each hexagon split into three rhombi meeting at its centre
  float a = atan(ho.y, ho.x), fi = mod(floor((a - PI/6.)/(TAU/3.)), 3.);
  float fa = PI*.5 + fi*TAU/3.;   // the face's middle direction: up, lower left, lower right
  vec2 d1 = vec2(cos(fa - PI/3.), sin(fa - PI/3.)), d2 = vec2(cos(fa + PI/3.), sin(fa + PI/3.));
  float e1 = abs(ho.x*d1.y - ho.y*d1.x), e2 = abs(ho.x*d2.y - ho.y*d2.x);
  id = hid*3. + fi; face = fi < .5 ? 1. : fi < 1.5 ? -.2 : -.8;
  return vec4(ho - vec2(cos(fa), sin(fa))*.2887, min(hex, min(e1, e2)), .25);
}
// how the warp falls across a cell: o offset, R inner radius, h the cell's random number, w strength
vec2 wbend(vec2 o, float R, float h, float w, float lens, float jit){
  float uu = min(dot(o, o)/(R*R), 1.), fall = 1. - uu;
  float pc = floor(u_pulseCycles + .5);
  vec2 jv = vec2(cos(h*TAU + T*pc), sin(h*TAU*1.7 + T*pc))*jit*R*.6;
  if(lens < .5) return (-o + vec2(cos(h*TAU), sin(h*TAU))*R*.7)*w + jv;   // facet lens: each cell a magnified, shifted copy
  if(lens < 1.5) return o*w*fall*1.6 + jv*fall;                            // pinch: the picture squeezes toward each centre
  if(lens < 2.5) return -o*w*fall*1.2 + jv*fall;                           // bulge: each centre swells
  return (rot(w*PI*1.5*fall*fall)*o - o) + jv*fall;                        // twist: each cell swirls, edges still
}
vec3 image(vec2 p){
  float ang = u_angle + T*floor(u_spin + .5), tl = u_tilt, cs = u_cells*.5, n = floor(u_sides + .5);
  float den = max(.05, 1. - tl*p.y);
  vec2 g = rot(ang)*(p/den)*cs;          // onto the (tilted) plane, in cell units
  float pg = length(fwidth(g))*.7;        // one pixel in cell units, measured once, outside any branch
  float mc = floor(u_morphCycles + .5);
  float sh = mod(u_shape + u_morph*(.5 - .5*cos(T*mc)), 6.), k0 = floor(sh), k1 = mod(k0 + 1., 6.), f = smoothstep(0., 1., sh - k0);
  vec2 id0, id1; float fc0, fc1;
  vec4 c0 = wcell(k0, g, n, id0, fc0), c1 = wcell(k1, g, n, id1, fc1);
  float h0 = hash12(id0 + k0*17.31), h1 = hash12(id1 + k1*17.31);
  float pc = floor(u_pulseCycles + .5);
  float pul = 1. + u_pulse*sin(T*pc - length(g)*.5);
  float w = u_warp*pul, lens = floor(u_lens + .5);
  vec2 dg = mix(wbend(c0.xy, c0.w, h0, w, lens, u_jitter), wbend(c1.xy, c1.w, h1, w, lens, u_jitter), f);
  vec2 q = rot(-ang)*((g + dg)/cs);       // back off the plane into the picture
  vec2 ps = q/max(.05, 1. + tl*q.y);
  vec3 col = src(ps)*(1. + mix(fc0, fc1, f)*w*.35);   // cube faces shade with the warp
  // lines: 0 = none, low = hairline, high = thick bars; they fade where perspective packs cells under a pixel
  float lw = u_line <= 0. ? -1. : (pg*.6 + pow(u_line, 1.5)*.3)*(1. + u_pulse*.5*sin(T*pc - length(g)*.5));
  float m0 = 1. - smoothstep(lw - pg, lw + pg, c0.z), m1 = 1. - smoothstep(lw - pg, lw + pg, c1.z);
  float fade = 1. - smoothstep(.15, .6, pg);
  float mk = mix(m0, m1, f)*fade*step(0., lw);
  float gl = u_glow*mix(exp(-max(c0.z - max(lw, 0.), 0.)/(c0.w*.35)), exp(-max(c1.z - max(lw, 0.), 0.)/(c1.w*.35)), f)*fade;
  float lc = floor(u_lineCol + .5);
  vec3 sl = src(p); float sm = max(sl.r, max(sl.g, sl.b));
  vec3 ln = lc < .5 ? pal(length(p)*.35 + sh/6.)
          : lc < 1.5 ? mix(vec3(.85), sl/max(sm, .05), smoothstep(.02, .25, sm))   // source: its hue at full brightness (pale where it's black)
          : 1. - src(ps);
  return mix(col, ln, mk) + ln*gl*.8;
}`
},
fxDroste: {
  name:'Droste', kind:'fx', section:'fx',
  params:[
    ['strands','Strands (spiral arms)',0,8,1,1,I], ['flip','Twist the other way',0,1,1,0,B],
    ['ratio','Scale ratio (each copy this much smaller)',1.5,20,.01,3], ['size','Source radius',.2,2,.005,.9],
    ['seam','Seam softness',0,1,.01,.35],
    ['zoomCycles','Zoom periods / loop (minus = out)',-4,4,1,1,I], ['spin','Rotate turns / loop',-4,4,1,0,I],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
  ],
  glsl: `
// Droste: the layers below, repeated inside themselves along a spiral and zooming in forever. The ring
// of the picture between the source radius and that radius over the scale ratio is mapped through the
// complex log, twisted (a full turn becomes one scale period per strand) and repeated; near the outer
// edge of each ring the next copy fades in, so the seam between copies is soft. Seamless: one loop
// zooms a whole number of scale periods and turns whole turns.
vec3 image(vec2 p){
  float R = max(u_ratio, 1.05), L = log(R), n = floor(u_strands + .5)*(u_flip > .5 ? -1. : 1.);
  vec2 c0 = vec2(u_cx, u_cy), z = p - c0, w = vec2(log(max(length(z), 1e-6)), atan(z.y, z.x)), c = vec2(1., -n*L/TAU);
  vec2 u = vec2(w.x*c.x - w.y*c.y, w.x*c.y + w.y*c.x) + vec2(-L*uPhase*floor(u_zoomCycles + .5), TAU*uPhase*floor(u_spin + .5));
  float f = fract(u.x/L);
  vec2 zp = exp(L*(f - 1.))*vec2(cos(u.y), sin(u.y))*u_size;   // the source ring, from size/R to size
  vec3 col = src(zp + c0);
  if(u_seam > 0.) col = mix(col, src(zp/R + c0), smoothstep(1. - u_seam*.5, 1., f));
  return col;
}`
},
fxTrails: {
  name:'Trails', kind:'fx', section:'fx', feedback:true,
  params:[
    ['mode','Trails: lighten · echo (smear) · behind',0,2,1,0,I], ['length','Trail length (seconds)',.05,6,.01,.8],
    ['zoom','Zoom (per second, minus = shrink)',-2,2,.005,.25], ['spin','Spin (radians per second)',-3,3,.005,0],
    ['driftX','Drift X (per second)',-1,1,.005,0], ['driftY','Drift Y (per second)',-1,1,.005,0],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,0],
    ['hue','Hue turns per second',-2,2,.005,0], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
// Trails: video feedback (Hydra's feedback loop). The layer's own last frame comes back as uPrev,
// zoomed, turned and drifted about a centre and fading away, and the layers below are laid over it.
// Everything is measured per second (uFbDt is the time since the last frame), so trails look the same
// at any frame rate, and exports render a few seconds first so the loop starts with its trails grown.
uniform sampler2D uPrev;
uniform float uFbDt;
vec3 fxHue(vec3 c, float a){                      // turn a colour round the grey axis
  vec3 k = vec3(.57735); float cs = cos(a);
  return c*cs + cross(k, c)*sin(a) + k*dot(k, c)*(1. - cs);
}
vec3 image(vec2 p){
  vec3 s = src(p);
  float dt = uFbDt;
  vec2 c = vec2(u_cx, u_cy);
  // where this pixel's trail was one frame ago
  vec2 q = rot(u_spin*dt)*(p - c)*exp(-u_zoom*dt) + c - vec2(u_driftX, u_driftY)*dt;
  vec2 st = vec2(q.x*uRes.y/uRes.x, q.y)*.5 + .5;
  vec2 ins = step(vec2(0.), st)*step(st, vec2(1.));
  vec3 pr = texture(uPrev, st).rgb*ins.x*ins.y;
  if(u_hue != 0.) pr = max(fxHue(pr, u_hue*TAU*dt), 0.);
  float keep = exp(-dt/max(u_length, .01)), md = floor(u_mode + .5);
  vec3 col;
  if(md < .5) col = max(s, pr*keep);                                   // lighten: bright things leave fading trails
  else if(md < 1.5) col = mix(s, pr, keep);                            // echo: a running average, motion smears
  else col = mix(pr*keep, s, smoothstep(.03, .25, dot(s, vec3(.299, .587, .114))));   // behind: the source sits on top of its trails
  return mix(s, col, u_mix);
}`
},
fxDither: {
  name:'Dither & ASCII', kind:'fx', section:'fx',
  params:[
    ['mode','Pattern: Bayer 4×4 · Bayer 8×8 · blue noise · ASCII',0,3,1,1,I],
    ['cell','Pixel / glyph size (screen pixels)',1,32,1,3,I], ['levels','Levels',2,8,1,2,I],
    ['colourMode','Colours: two palette colours · palette ramp · source colours',0,2,1,0,I],
    ['posA','Dark colour (palette pos)',0,1,.005,0], ['posB','Light colour (palette pos)',0,1,.005,1],
    ['contrast','Contrast',.2,3,.01,1], ['bright','Brightness',-.5,.5,.005,0],
    ['noiseCycles','Noise steps / loop (blue noise)',0,24,1,0,I], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  glsl: `
// Dither & ASCII: the layers below as a few flat colours. Each cell takes the source at its centre and
// rounds its brightness to a few levels against a threshold pattern: an ordered Bayer matrix (cross
// hatching) or blue noise (interleaved gradient noise: grainy but even). ASCII draws each cell as a
// character from a 5×6 bitmap ramp, each lighting more pixels than the last:  .:-=+%*#@
// Seamless: blue noise steps a whole number of times per loop and colours flow whole cycles.
const int FXG[10] = int[](${(() => {
  const rows = [[0,0,0,0,0,0], [0,0,0,0,0,4], [0,4,0,0,4,0], [0,0,0,14,0,0], [0,0,14,0,14,0], [4,4,31,4,4,0],
    [25,26,4,11,19,0], [21,14,31,14,21,0], [10,31,10,31,10,10], [14,27,21,23,16,15]];   //  . : - = + % * # @
  return rows.map(r => r.reduce((v, b, i) => v + b * 2 ** (5 * (5 - i)), 0)).join(',');
})()});
float fxBayer(vec2 cc, int bits){                 // ordered-dither threshold in (0, 1)
  int x = int(cc.x), y = int(cc.y), v = 0;
  for(int b = 0; b < 3; b++){ if(b >= bits) break; int xb = (x >> b) & 1, yb = (y >> b) & 1; v = (v << 2) | ((xb ^ yb) << 1) | yb; }
  return (float(v) + .5)/float(1 << (2*bits));
}
vec3 fxCol(float t, vec3 s, float off){
  float cm = floor(u_colourMode + .5);
  if(cm < .5) return mix(pal(off + fxRamp(u_posA)), pal(off + fxRamp(u_posB)), t);
  if(cm < 1.5) return pal(off + fxRamp(t));
  return s;
}
vec3 image(vec2 p){
  float md = floor(u_mode + .5), cs = max(1., floor(u_cell + .5)), L = floor(u_levels + .5) - 1.;
  float off = uPhase*(floor(u_flow + .5) + uPalCycles);
  vec2 fc = gl_FragCoord.xy, csz = md > 2.5 ? vec2(cs*6./7., cs) : vec2(cs);
  vec2 ci = floor(fc/csz), cc = (ci + .5)*csz;
  vec3 s = src(vec2((cc.x - .5*uRes.x)/uRes.y, cc.y/uRes.y - .5)*2.);
  float l = clamp((dot(s, vec3(.299, .587, .114)) - .5)*u_contrast + .5 + u_bright, 0., 1.);
  vec3 sc = clamp((s - .5)*u_contrast + .5 + u_bright, 0., 1.);
  if(md > 2.5){                                   // ASCII
    float k = min(floor(l*10.), 9.);
    vec2 u = fract(fc/csz); float gx = floor(u.x*6.), gy = floor((1. - u.y)*7.);
    float on = 0.;
    if(gx < 5. && gy < 6.) on = float((FXG[int(k)] >> int(5.*(5. - gy) + 4. - gx)) & 1);
    float cm = floor(u_colourMode + .5);
    vec3 ink = cm < .5 ? pal(off + fxRamp(u_posB)) : cm < 1.5 ? pal(off + fxRamp(l)) : sc/max(max(sc.r, max(sc.g, sc.b)), .1);
    vec3 paper = cm < .5 ? pal(off + fxRamp(u_posA)) : vec3(0.);
    return mix(paper, ink, on);
  }
  float th = md < .5 ? fxBayer(mod(ci, 4.), 2) : md < 1.5 ? fxBayer(mod(ci, 8.), 3)
           : fract(52.9829189*fract(dot(ci + floor(uPhase*floor(u_noiseCycles + .5))*vec2(5.588238, 2.471), vec2(.06711056, .00583715))));
  if(floor(u_colourMode + .5) > 1.5) return floor(sc*L + th)/L;   // each channel dithered
  return fxCol(floor(l*L + th)/L, s, off);
}`
},
fxPoster: {
  name:'Posterize & palette map', kind:'fx', section:'fx',
  params:[
    ['mode','Map: palette (by brightness) · posterize colours',0,1,1,0,I], ['levels','Levels (0 = smooth)',0,16,1,5,I],
    ['soft','Band softness',0,1,.01,.08], ['span','Palette span',0,2,.01,1], ['offset','Palette offset',0,1,.005,0],
    ['flow','Colour flow cycles / loop',-8,8,1,0,I], ['contrast','Contrast',.2,3,.01,1], ['bright','Brightness',-.5,.5,.005,0], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
// Posterize & palette map: the layers below re-coloured. Palette mode maps each pixel's brightness onto
// the current palette (a gradient map), in a few flat bands or smoothly; posterize rounds each colour
// channel to a few levels. Soft band edges keep the steps from crawling.
// Seamless: the colours flow a whole number of cycles per loop.
float fxStep(float v, float L, float s){          // round v·L to whole steps, with soft edges
  if(L < .5) return v;
  float x = v*L, f = fract(x);
  return (floor(x) + smoothstep(.5 - s*.5, .5 + s*.5 + 1e-4, f))/L;
}
vec3 image(vec2 p){
  vec3 s = src(p);
  vec3 sc = clamp((s - .5)*u_contrast + .5 + u_bright, 0., 1.);
  float L = floor(u_levels + .5), l = dot(sc, vec3(.299, .587, .114));
  vec3 col;
  if(floor(u_mode + .5) < .5){
    float t = L > .5 ? fxStep(l, L - 1., u_soft) : l;
    col = pal(u_offset + uPhase*(floor(u_flow + .5) + uPalCycles) + fxRamp(t)*u_span);
  } else col = vec3(fxStep(sc.r, max(L - 1., 1.), u_soft), fxStep(sc.g, max(L - 1., 1.), u_soft), fxStep(sc.b, max(L - 1., 1.), u_soft));
  return mix(s, col, u_mix);
}`
},
fxEdge: {
  name:'Edges', kind:'fx', section:'fx',
  params:[
    ['mode','Edges: outline over source · lines only · ink on paper · neon',0,3,1,0,I],
    ['width','Line width (pixels)',.5,6,.05,1.2], ['threshold','Threshold',0,1,.005,.12], ['softness','Softness',.005,1,.005,.15],
    ['glow','Glow',0,2,.01,0], ['keep','Source under neon',0,1,.01,.15],
    ['colPos','Line colour (palette pos)',0,1,.005,0], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  glsl: `
// Edges: a Sobel filter on the brightness of the layers below finds where it changes fastest. Draw the
// edges as outlines over the picture, alone, as ink on paper, or as neon coloured by the edge's
// direction, with an optional wider glow (a second Sobel at three times the width).
// Seamless: the colours flow a whole number of cycles per loop.
vec2 fxSobel(vec2 p, float r){
  float a = srcLum(p + vec2(-r, r)), b = srcLum(p + vec2(0., r)), c = srcLum(p + vec2(r, r));
  float d = srcLum(p + vec2(-r, 0.)), f = srcLum(p + vec2(r, 0.));
  float g = srcLum(p + vec2(-r, -r)), h = srcLum(p + vec2(0., -r)), i = srcLum(p + vec2(r, -r));
  return vec2((c + 2.*f + i) - (a + 2.*d + g), (a + 2.*b + c) - (g + 2.*h + i));
}
vec3 image(vec2 p){
  float r = u_width*2./uRes.y;                    // the width in pixels, in scene units
  vec2 gr = fxSobel(p, r);
  float e = smoothstep(u_threshold, u_threshold + u_softness, length(gr)*.5);
  float gl = u_glow > 0. ? smoothstep(u_threshold, u_threshold + u_softness*2., length(fxSobel(p, 3.*r))*.5)*u_glow : 0.;
  float off = uPhase*(floor(u_flow + .5) + uPalCycles), md = floor(u_mode + .5);
  vec3 s = src(p), lc = pal(off + u_colPos);
  if(md < .5) return mix(s, lc, e) + lc*gl*.5;
  if(md < 1.5) return lc*(e + gl*.5);
  if(md < 2.5) return mix(vec3(.95, .93, .88), vec3(.07, .06, .08), clamp(e + gl*.3, 0., 1.));
  vec3 nc = pal(off + u_colPos + atan(gr.y, gr.x)/TAU);
  return s*u_keep + nc*(e*1.2 + gl*.6);
}`
},
fxBoil: {
  name:'Boil & stutter', kind:'fx', section:'fx',
  params:[
    ['mode','Boil: blocks · smooth (hand-drawn) · cut-outs (cells)',0,2,1,1,I],
    ['amount','Jitter',0,.1,.001,.006], ['blockSize','Block / cell size',.01,.6,.005,.15],
    ['steps','Boil steps / loop',1,96,1,24,I], ['hold','Hold (steps a piece keeps its place)',1,8,1,1,I],
    ['rotate','Wobble: turn',0,.1,.001,0], ['scale','Wobble: scale',0,.1,.001,0],
    ['mosaic','Mosaic (dissolve into blocks)',0,1,.01,0], ['mosaicSize','Mosaic block size',.005,.15,.001,.03], ['stale','Mosaic smudge',0,1,.01,.5],
    ['smear','Line smears',0,1,.01,0], ['smearEdge','Smears gather: bottom · top · everywhere',0,2,1,0,I],
    ['smearLen','Smear length',.01,1,.005,.25], ['smearRow','Smear band height',.002,.08,.001,.012],
  ],
  glsl: `
// Boil & stutter: stop-motion "boil" of the layers below. Each step (a whole number per loop, so the
// loop is seamless) the picture jumps a little: block by block, as a smooth hand-drawn wobble, or cell
// by cell like cut-out paper; pieces can hold their place for a few steps. A tiny per-step turn and
// scale wobble shakes the whole frame. Mosaic dissolves patches into a quilt of pixel blocks of three
// sizes, each smudged to a nearby colour (a datamosh look), and line smears drag bands of rows
// sideways into streaks, gathering toward an edge.
vec3 image(vec2 p){
  float N = floor(u_steps + .5), st = floor(uPhase*N), hd = floor(u_hold + .5);
  vec3 hw = hash33(vec3(st, 1.3, 7.1)) - .5;
  vec2 q = rot(hw.x*u_rotate*2.)*p*(1. + hw.y*u_scale*2.);
  float md = floor(u_mode + .5), bs = u_blockSize;
  vec2 off;
  if(md < .5){                                    // blocks
    vec2 b = floor(q/bs); float ps = floor(mod(st + floor(hash12(b + 3.1)*hd), N)/hd);
    off = (hash33(vec3(b, ps + 11.)).xy - .5)*2.*u_amount;
  } else if(md < 1.5){                            // a smooth wobble field, redrawn each step
    vec2 g = q/bs; float ps = floor(st/hd);
    off = (vec2(vnoise3(vec3(g, ps*7.31)), vnoise3(vec3(g + 9.1, ps*7.31 + 3.))) - .5)*2.*u_amount;
  } else {                                        // cut-outs: Voronoi cells, each jumping on its own
    vec2 g = q/bs, gi = floor(g), best = vec2(0.); float bd = 1e9;
    for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
      vec2 c = gi + vec2(float(i), float(j)), pt = c + .15 + .7*hash33(vec3(c, 5.)).xy;
      float dd = dot(g - pt, g - pt); if(dd < bd){ bd = dd; best = c; }
    }
    float ps = floor(mod(st + floor(hash12(best + 7.7)*hd), N)/hd);
    off = (hash33(vec3(best, ps + 23.)).xy - .5)*2.*u_amount;
  }
  vec2 sp = q + off;
  // mosaic: patches turn into blocks of three sizes, each holding a smudged nearby colour
  if(u_mosaic > 0.){
    float big = u_mosaicSize*4.; vec2 bb = floor(sp/big);
    if(hash13(vec3(bb, st + 31.)) < u_mosaic){
      float lv = floor(hash13(vec3(bb, st + 7.))*3.), sz = u_mosaicSize*(lv < .5 ? 2. : lv < 1.5 ? 1. : .5);
      vec2 cb = floor(sp/sz);
      sp = (cb + .5)*sz + (hash33(vec3(cb, st + 41.)).xy - .5)*sz*4.*u_stale;
    }
  }
  vec3 col = src(sp);
  // line smears: bands of rows dragged sideways into streaks
  if(u_smear > 0.){
    float se = floor(u_smearEdge + .5), row = floor(p.y/u_smearRow);
    float w = se < .5 ? clamp((.2 - p.y)/1.2, 0., 1.) : se < 1.5 ? clamp((p.y + .2)/1.2, 0., 1.) : 1.;
    vec3 hr = hash33(vec3(row, st, 13.));
    if(hr.x < u_smear*w){
      float dx = (hr.y - .5)*2.*u_smearLen;
      vec3 acc = vec3(0.);
      for(int k = 0; k < 6; k++) acc += src(sp + vec2(dx*float(k)/5., 0.));
      col = mix(col, acc/6., .85);
    }
  }
  return col;
}`
},
fxRecut: {
  name:'Beat recut', kind:'fx', section:'fx', kicks:true,
  params:[
    ['steps','Steps / loop',1,96,1,8,I], ['sync','Cut on: steps · audio kicks',0,1,1,0,I], ['cutShare','Share of steps that cut',0,1,.01,.75],
    ['zoomMin','Crop zoom: least',1,4,.01,1], ['zoomMax','Crop zoom: most',1,6,.01,2.2], ['pan','Crop wander',0,1,.01,.7],
    ['tone','Tone: as is · 1-bit · 1-bit with grey',0,2,1,0,I], ['thresh','Threshold',0,1,.005,.5], ['contrast','Contrast',.2,4,.01,1.3],
    ['soft','Threshold softness',0,.2,.002,.02], ['tint','Keep colour',0,1,.01,0],
    ['blocks','Block glitch',0,1,.01,.2], ['blockPx','Block size (pixels at 1080p)',4,64,1,16,I], ['edge','Glitch gathers at the edges',0,1,.01,.7],
    ['dashes','White dashes',0,1,.01,.25], ['blackout','Blackout steps',0,.6,.01,.08],
  ],
  glsl: `
// Beat recut: hard cuts to a new crop of the layers below on each step (whole steps per loop, so the loop is
// seamless) or on each live audio kick, held until the next cut. The crop is near 1-bit if asked (with a
// grey band), blocks near the edges slip like broken compression, white dashes scatter across rows, and
// a share of steps black out. Stack it under a four-way Kaleidoscope for a mirrored corridor.
uniform float uKickN;   // live audio kicks so far (-1: none, or exporting)
float rcNow(){ float N = max(1., floor(u_steps + .5)); return u_sync > .5 && uKickN >= 0. ? mod(uKickN, N) : floor(fract(uPhase)*N); }
// the latest step at or before now that cut (wrapping, so the loop's end leads into its start)
float rcCut(float now){
  float N = max(1., floor(u_steps + .5));
  for(int k = 0; k < 32; k++){
    float st = mod(now - float(k), N);
    if(hash11(st*.6131 + 2.7) < u_cutShare || float(k) >= N - 1.) return st;
  }
  return now;
}
vec3 image(vec2 p){
  float now = rcNow(), cut = rcCut(now);
  vec3 h = hash33(vec3(cut, 3.1, 9.7));
  float z = mix(u_zoomMin, max(u_zoomMin, u_zoomMax), h.x);
  vec2 A = vec2(uRes.x/uRes.y, 1.), q = p/z + (h.yz - .5)*2.*A*u_pan*(1. - 1./z);
  float px = 2./uRes.y, bs = floor(u_blockPx + .5)*2./1080.;
  if(u_blocks > 0.){   // blocks slipping like broken compression, thicker toward the edges
    vec2 b = floor(p/bs);
    float e = mix(1., smoothstep(.35, 1., max(abs(p.x)/A.x, abs(p.y))), u_edge);
    vec3 hb = hash33(vec3(b, now + 17.));
    if(hb.x < u_blocks*e) q += (hb.yz - .5)*bs*6./z;
  }
  vec3 col = src(q);
  float tn = floor(u_tone + .5);
  if(tn > .5){
    float l = (dot(col, vec3(.299, .587, .114)) - .5)*u_contrast + .5, w = max(u_soft, 1e-3), t = u_thresh;
    float v = tn < 1.5 ? smoothstep(t - w, t + w, l) : .5*smoothstep(t - .12 - w, t - .12 + w, l) + .5*smoothstep(t + .12 - w, t + .12 + w, l);
    col = mix(vec3(v), col*v*1.4, u_tint);
  }
  if(u_dashes > 0.){   // short white dashes scattered along rows of pixels
    float row = floor(p.y/(px*3.)), cell = floor(p.x/.05);
    if(hash13(vec3(cell, row, now + 3.)) < u_dashes*.012 && fract(p.x/.05) < .7) col = vec3(1.);
  }
  if(hash11(now*1.37 + 5.3) < u_blackout) col = vec3(0.);
  return col;
}`
},
fxSlit: {
  name:'Slit screen', kind:'fx', section:'fx',
  params:[
    ['count','Slits across the frame',4,240,1,48,I], ['open','Slit opening',.05,1,.01,.7], ['soft','Edge softness',0,1,.01,.1],
    ['angle','Angle',-1.571,1.571,.005,0], ['widthVar','Opening variation',0,1,.01,0],
    ['mode','Shift: random · wave · sweep (lenticular) · alternate',0,3,1,1,I], ['amount','Shift amount',0,.5,.001,.05],
    ['axis','Shift: along the slits · across them',0,1,1,0,I], ['waves','Waves across the frame',0,12,.1,1.5],
    ['cycles','Sweep cycles / loop',-8,8,1,1,I], ['steps','Random steps / loop',1,96,1,12,I],
    ['lens','Lens stretch (each slit magnifies its centre)',-1,1,.01,0], ['ridge','Ridge shading',0,1,.01,0],
    ['gap','Gaps show: the picture unshifted · black · paper · palette colour',0,3,1,1,I], ['gapPos','Gap colour (palette pos)',0,1,.005,0],
    ['mask','Window: whole frame · oval · outside an oval · band',0,3,1,0,I], ['maskSize','Window size',.1,2,.01,.7], ['maskSoft','Window softness',0,1,.01,.15],
    ['maskX','Window X',-1.5,1.5,.005,0], ['maskY','Window Y',-1,1,.005,0],
  ],
  glsl: `
// Slit screen: the layers below seen through fine parallel slits, like a lenticular print or a slit
// screen. Each slit shows the picture shifted (along the slits or across them): at random, stepping a
// whole number of times per loop; in a wave travelling across the slits; in a sawtooth sweep (the
// lenticular flip); or alternately one way and the other. Every sweep runs whole cycles per loop, so the
// loop is seamless. A lens stretch magnifies each slit's centre, ridge shading rounds each slit like a
// lens strip, and the gaps between slits show the picture unshifted, black, paper or a palette colour.
// A soft window (an oval, the outside of one, or a band) keeps the slits to part of the frame.
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;            // once, outside every branch
  float asp = uRes.x/uRes.y, n = floor(u_count + .5), cs = 2.*asp/n;
  mat2 R = rot(u_angle);
  vec2 q = R*p;                                   // q.x runs across the slits
  float idx = floor(q.x/cs), f = q.x/cs - idx, cx = (idx + .5)*cs;
  vec3 h = hash33(vec3(idx, 2.7, 5.3));
  // the slit's opening, as a fraction of its pitch, with soft edges (at least a pixel wide)
  float w = clamp(u_open*(1. + u_widthVar*(h.x - .5)*1.6), .02, 1.), e = abs(f - .5)*2.;
  float sd = max(u_soft*w*.5, px/cs*2.);
  float inS = w >= 1. ? 1. : 1. - smoothstep(w - sd, w + sd, e);
  // the shift for this slit
  float md = floor(u_mode + .5), cy = floor(u_cycles + .5), off;
  if(md < .5) off = (hash12(vec2(idx, floor(uPhase*floor(u_steps + .5)) + 17.)) - .5)*2.*u_amount;
  else if(md < 1.5) off = u_amount*sin(TAU*u_waves*idx/n - T*cy);
  else if(md < 2.5) off = u_amount*2.*(fract(idx*u_waves/n - uPhase*cy) - .5);
  else off = u_amount*(mod(idx, 2.)*2. - 1.)*cos(T*cy);
  vec2 sq = vec2(cx + (q.x - cx)*(1. - u_lens), q.y);
  if(floor(u_axis + .5) < .5) sq.y += off; else sq.x += off;
  vec3 col = src(sq*R);                           // back to the frame (R is a rotation, so q*R undoes R*q)
  col *= mix(1., .55 + .6*sin(PI*clamp(f, 0., 1.)), u_ridge);
  col += u_ridge*.35*pow(max(1. - abs(f - .35)*5., 0.), 3.);
  // the gaps
  float gm = floor(u_gap + .5);
  vec3 gc = gm < .5 ? src(p) : gm < 1.5 ? vec3(.02) : gm < 2.5 ? vec3(.95, .93, .88) : pal(u_gapPos + uPhase*uPalCycles);
  col = mix(gc, col, inS);
  // the window
  float mk = floor(u_mask + .5), m = 1.;
  if(mk > .5){
    vec2 c = p - vec2(u_maskX, u_maskY);
    float d = mk < 2.5 ? length(c/vec2(.78, 1.))/u_maskSize : abs(c.y)/(u_maskSize*.5), ms = max(u_maskSoft*.5, px*2.);
    m = 1. - smoothstep(1. - ms, 1. + ms, d);
    if(mk > 1.5 && mk < 2.5) m = 1. - m;
  }
  return mix(src(p), col, m);
}`
},
fxGlitter: {
  name:'Glitter & rhinestones', kind:'fx', section:'fx',
  params:[
    ['sparkle','Sparkle: glitter · rhinestones · both',0,2,1,0,I],
    ['amount','Glitter strength',0,1,.01,.85], ['density','Glitter flecks up the frame',30,400,1,160], ['fill','Share of cells with a fleck',0,1,.01,.55], ['fleckSize','Fleck size',.2,1,.01,.7],
    ['layout','Rhinestones: rows · scattered',0,1,1,0,I], ['stoneSize','Rhinestone size',.01,.12,.001,.035], ['spacing','Rhinestone spacing (stone widths)',1.1,4,.01,1.6],
    ['star','Star glint length (stone widths)',0,3,.01,1.5],
    ['glintCycles','Glints / loop',1,8,1,2,I], ['sharp','Glint sharpness',1,40,.5,12],
    ['where','Where: everywhere · on the lights · on the darks',0,2,1,1,I], ['threshold','Light / dark threshold',0,1,.01,.45], ['soft','Threshold softness',.01,.5,.01,.15],
    ['colour','Colour: from below · palette · silver · gold',0,3,1,0,I], ['colPos','Palette colour (pos)',0,1,.005,0], ['colSpread','Palette spread across the sparkles',0,1,.01,.5],
    ['rescatter','Re-scatters / loop (0 = fixed)',0,24,1,0,I], ['flow','Colour flow cycles / loop',-8,8,1,0,I],
  ],
  glsl: `
// Glitter & rhinestones: sparkle laid over the layers below. Glitter is a dense scatter of tiny hexagonal
// flecks, one at most per cell, each glinting on its own phase; rhinestones are larger faceted stones in
// offset rows or scattered, each with a flat table, lit facets, a dark girdle and a star-shaped glint.
// They only land where the picture below is light (or dark), judged at each sparkle's centre so a fleck or
// stone is never cut in half, and take their colour from below, the palette, silver or gold. A layer mask
// keeps them to one area. Glints flash a whole number of times per loop and the scatter stays put or
// re-scatters a whole number of times, so the loop is seamless.
float glCov(vec2 c){
  float w = floor(u_where + .5);
  if(w < .5) return 1.;
  float k = smoothstep(u_threshold - u_soft, u_threshold + u_soft, srcLum(c));
  return w < 1.5 ? k : 1. - k;
}
vec3 glCol(vec2 c, float h, float off){
  float m = floor(u_colour + .5);
  if(m < .5) return min(src(c)*1.5 + .12, vec3(1.));          // the picture below, lifted
  if(m < 1.5) return pal(off + h*u_colSpread);
  if(m < 2.5) return vec3(.86, .88, .93)*(.92 + .16*h);       // silver
  return vec3(1., .78, .32)*(.9 + .2*h);                      // gold
}
vec3 image(vec2 p){
  float px = length(fwidth(p)) + 1e-6;            // once, outside every branch
  vec3 col = src(p);
  float rs = floor(u_rescatter + .5), salt = rs > 0. ? mod(floor(uPhase*rs), rs) : 0.;
  float gc = floor(u_glintCycles + .5), md = floor(u_sparkle + .5), off = u_colPos + uPhase*(floor(u_flow + .5) + uPalCycles);
  // glitter: a fleck in some cells, inside its own cell so no neighbours need checking
  if(md < .5 || md > 1.5){
    float cs = 2./u_density;
    vec2 id = floor(p/cs);
    vec3 h = hash33(vec3(id, salt*7.7 + 1.3));
    if(h.x < u_fill){
      vec2 c = (id + .3 + .4*h.yz)*cs;            // .3 from the cell's edge: past the largest hexagon's reach (.25 x 1.155 of a cell)
      float hz = hash12(id + salt*3.1 + 9.2), r = u_fleckSize*.25*cs*(.6 + .4*h.y);
      vec2 v = abs(rot(hz*TAU)*(p - c));
      float hx = max(v.x*.866 + v.y*.5, v.y);     // a hexagon
      float m = clamp((r - hx)/px + .5, 0., 1.)*glCov(c);
      float g = pow(max(sin(T*gc + hz*TAU), 0.), u_sharp);
      float facet = .8 + .45*fract(hz*7.31);       // each fleck tilts its own way: a little darker or brighter at rest
      col = mix(col, min(glCol(c, hz, off)*(facet + .8*g) + g*g*.7, vec3(1.5)), m*u_amount);
    }
  }
  // rhinestones: the stones in the 3 x 3 cells round this one, so their star glints can cross into it
  if(md > .5){
    float R = u_stoneSize, sp = 2.*R*u_spacing;
    bool rows = floor(u_layout + .5) < .5;
    vec2 g0 = p/sp;
    for(int j = -1; j <= 1; j++){
      float ry = floor(g0.y) + float(j), sh = rows ? mod(ry, 2.)*.5 : 0.;
      for(int k = -1; k <= 1; k++){
        vec2 id = vec2(floor(g0.x - sh) + float(k), ry);
        vec3 h = hash33(vec3(id, salt*5.1 + 7.7));
        if(!rows && h.z > .75) continue;          // scattered: some cells stay empty
        vec2 c = rows ? (id + vec2(.5 + sh, .5))*sp : (id + .2 + .6*h.xy)*sp;
        float cv = glCov(c);
        if(cv <= 0.) continue;
        vec2 v = p - c;
        float r = length(v);
        if(r < R + px){
          // eight facets round a flat table, lit from the upper left, darker toward the girdle
          float a = atan(v.y, v.x), fa = floor(a/(TAU/8.) + .5)*(TAU/8.), t = r/R;
          float lit = cos(fa - 2.356);
          float facet = (t < .45 ? 1.05 : .55 + .45*lit)*(1. - .5*smoothstep(.8, 1., t));
          vec3 sc = glCol(c, h.y, off)*facet*1.1 + pow(max(lit, 0.), 6.)*.35*step(.45, t);
          col = mix(col, sc, clamp((R - r)/px + .5, 0., 1.)*cv);
        }
        // the star: four long rays and four short ones from the highlight, flashing on the stone's own phase
        float g = pow(max(sin(T*gc + h.y*TAU), 0.), u_sharp);
        if(u_star > 0. && g > .001){
          vec2 w = v - vec2(-.3, .3)*R, aw = abs(w), dw = abs(rot(.7854)*w);
          float L = min(u_star*2.*R*(.6 + .4*g), sp*.95), wd = max(px*.8, R*.04);   // never longer than a cell, so the 3 x 3 search sees it all
          float st = max(max(0., 1. - aw.x/L)*exp(-aw.y/wd), max(0., 1. - aw.y/L)*exp(-aw.x/wd));
          st = max(st, .6*max(max(0., 1. - dw.x/(L*.5))*exp(-dw.y/wd), max(0., 1. - dw.y/(L*.5))*exp(-dw.x/wd)));
          col += vec3(1., .97, .9)*st*g*cv;
        }
      }
    }
  }
  return col;
}`
},
fxMarks: {
  name:'Mark field', kind:'fx', section:'fx', mips:true,
  params:[
    ['shape','Marks: dash · dot · grain · teardrop',0,3,1,0,I], ['size','Mark spacing',.006,.08,.001,.022],
    ['aspect','Mark length (× width)',1,6,.05,3.2], ['fill','Mark size',.2,1.2,.01,.8], ['jitter','Scatter',0,1,.01,.7],
    ['sizeVar','Size follows brightness',0,1,.01,.5],
    ['dirMode','Direction: along contours · out from a point · flowing noise · one angle',0,3,1,0,I], ['angle','Angle',-3.14,3.14,.01,0],
    ['cx','Centre X',-1.5,1.5,.005,0], ['cy','Centre Y',-1,1,.005,.2], ['flowScale','Flow scale',.2,8,.05,2],
    ['levels','Regions (brightness levels)',2,5,1,4,I], ['solid','Darkest region: marks · solid ink',0,1,1,1,I],
    ['ground','Ground: always the first ink · brightest region on the ink below its marks',0,1,1,1,I], ['contrast','Contrast',.2,3,.01,1.2],
    ['crawl','Edge crawl',0,1,.01,.3], ['steps','Boil steps / loop',1,48,1,12,I], ['specks','Specks in the dark',0,1,.01,.25],
    ['offset','Palette offset',0,1,.005,0], ['drift','Colour drift cycles / loop',-4,4,1,0,I], ['mix','Mix',0,1,.01,1],
  ],
  glsl: `
// Mark field: the layers below redrawn as flat inks made of short marks (dashes, dots, grains,
// teardrops) that follow a flow field. The picture's brightness splits into a few regions; each region
// has a ground ink and a mark ink, both the palette's own stops, and its marks stay inside it, so shapes
// read as clean silhouettes. Each boil step (a whole number per loop, so the loop is seamless) the marks
// re-scatter and the region edges crawl, like hand-drawn stop motion.
// Mark centres are sampled inside divergent branches. Use an explicit LOD
// so neighbouring pixels cannot change the mip level between identical frames.
float fxMarkLum(vec2 p, float st){
  float l = clamp((srcLumLod(p, 0.) - .5)*u_contrast + .5, 0., 1.);
  if(u_crawl > 0.) l += (vnoise3(vec3(p*36., st*3.17)) - .5)*u_crawl*.3;
  return clamp(l, 0., .9999);
}
float fxMarkAngle(vec2 c){
  float md = floor(u_dirMode + .5), a = u_angle;
  if(md < .5){                                    // along the contours of the picture below
    float e = max(u_size*1.5, 16./uRes.y);         // across a softened picture, so the marks flow instead of scattering
    vec2 gr = vec2(srcLumLod(c + vec2(e, 0.), 3.) - srcLumLod(c - vec2(e, 0.), 3.), srcLumLod(c + vec2(0., e), 3.) - srcLumLod(c - vec2(0., e), 3.));
    a += dot(gr, gr) > 1e-5 ? atan(gr.y, gr.x) + 1.5708 : TAU*vnoise3(vec3(c*u_flowScale, 1.7))*1.5;
  } else if(md < 1.5) a += atan(c.y - u_cy, c.x - u_cx);   // out from a point
  else if(md < 2.5) a += TAU*vnoise3(vec3(c*u_flowScale, 1.7))*1.5;
  return a;
}
// a mark in its own frame: x along its length, half-length 1; negative inside
float fxMarkSD(vec2 q, float shp, float asp){
  float r = 1./asp;
  if(shp < .5) return length(vec2(q.x - clamp(q.x, -1. + r, 1. - r), q.y)) - r;   // dash: a capsule
  if(shp < 1.5) return length(q) - .5;                                           // dot
  if(shp < 2.5){ q.y -= .6*(q.x*q.x - .5)*r; vec2 e = vec2(1., min(r*1.2, .7)); return (length(q/e) - 1.)*e.y; }   // grain: a bent seed (never fatter than the 3×3 search reaches)
  float h = clamp((q.x + 1.)*.5, 0., 1.);                                       // teardrop: round head, pointed tail
  return length(vec2(q.x - clamp(q.x, -1., 1. - r*1.4), q.y)) - r*1.4*mix(.15, 1., h);
}
// ink i of n: the palette's own stops (flat colours); a cosine palette is split into n inks
float fxMarkN(float L){ return uPalMode == 0 ? L : max(2., float(uNStops)); }
vec3 fxInk(float i, float n, float off){ return pal(off + (uPalMode == 0 ? i/n : uCustomStops && uNStops > 1 ? uPositions[int(i)] : i/n)); }
// region k's look at p: solid ink, or its marks on its ground (marks from other regions are left out)
vec3 fxMarkShade(vec2 p, float k, float L, float n, float off, float st, float sp){
  if(floor(u_solid + .5) > .5 && k < .5) return mix(fxInk(0., n, off), fxInk(n - 1., n, off), sp);
  float m = clamp(ceil(k*(n - 1.)/max(L - 1., 1.) - .001), 1., n - 1.), gi0 = floor(u_ground + .5) > .5 && k > L - 1.5 ? m - 1. : 0.;
  vec3 gc = fxInk(gi0, n, off), mc = fxInk(m, n, off);
  float shp = floor(u_shape + .5), cs = u_size, cov = 0., px = 1.5/uRes.y;
  vec2 gi = floor(p/cs);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 c = gi + vec2(float(i), float(j));
    vec3 h = hash33(vec3(c, st + 3.));
    vec2 cp = (c + .5 + (h.xy - .5)*u_jitter)*cs;
    float lc = fxMarkLum(cp, st), kc = floor(lc*L);
    if(kc != k) continue;
    float sz = cs*.5*u_fill*mix(1., .45 + .9*fract(lc*L), u_sizeVar)*(1. + (h.z - .5)*u_jitter*.3);
    vec2 q = rot(fxMarkAngle(cp) + (h.z - .5)*u_jitter*.7)*(p - cp)/sz;
    cov = max(cov, 1. - smoothstep(-px, px, fxMarkSD(q, shp, u_aspect)*sz));
  }
  vec3 col = mix(gc, mc, cov);
  return gi0 < .5 ? mix(col, fxInk(n - 1., n, off), sp*(1. - cov)) : col;
}
vec3 image(vec2 p){
  float N = floor(u_steps + .5), st = floor(uPhase*N);
  float L = floor(u_levels + .5), n = fxMarkN(L), off = u_offset + uPhase*(floor(u_drift + .5) + uPalCycles);
  float l = fxMarkLum(p, st), lL = l*L, k = floor(lL), fr = fract(lL), fw = fwidth(lL) + 1e-4;
  float sp = step(1. - u_specks*.06, hash12(floor(p*324.) + st*17.31))*.6;   // light specks in the darkest ink, sized in the frame
  vec3 col = fxMarkShade(p, k, L, n, off, st, sp);
  // within about a pixel of the region below or above, blend toward its look, so region edges don't stair-step
  if(fr < fw && k > .5) col = mix(fxMarkShade(p, k - 1., L, n, off, st, sp), col, .5 + .5*fr/fw);
  else if(1. - fr < fw && k < L - 1.5) col = mix(col, fxMarkShade(p, k + 1., L, n, off, st, sp), .5 - .5*(1. - fr)/fw);
  return mix(src(p), col, u_mix);
}`
},
fxContour: {
  name:'Contour lines', kind:'fx', section:'fx', mips:true,
  params:[
    ['source','Field: brightness · distance from dark shapes',0,1,1,0,I], ['soften','Softening',0,1,.01,.5],
    ['count','Lines',2,80,1,24,I], ['width','Line width',.02,.9,.01,.28],
    ['jag','Jaggedness',0,1,.01,.35], ['jagScale','Jag scale',5,120,1,45], ['waves','Waves in flat areas',0,1,.01,.4],
    ['steps','Boil steps / loop',1,48,1,12,I], ['flow','Flow cycles / loop',-8,8,1,1,I],
    ['dark','Keep dark shapes solid below',0,1,.005,.12],
    ['colMode','Line colour: one colour · ramp across lines',0,1,1,0,I], ['colPos','Line colour (palette pos)',0,1,.005,0],
    ['drift','Colour drift cycles / loop',-4,4,1,0,I], ['keep','Picture under the lines',0,1,.01,0],
  ],
  glsl: `
// Contour lines: the layers below as a topographic map. A softened version of the picture (or of its
// dark shapes) is the height; a line is drawn every 1/count of it, with a jagged, hand-cut edge from fine
// noise that boils in whole steps per loop. The lines travel a whole number of bands per loop, so they
// ripple outward from the dark shapes and the loop is seamless. Dark shapes stay solid black.
float fxContourField(vec2 p){
  // a mip level of the picture (1 to 7: down to 1/128 size), smoothed by a sunflower spiral of samples one texel wide
  float lod = 1. + u_soften*6., R = exp2(lod)*3./uRes.y, acc = 0.;
  for(int k = 0; k < 16; k++){
    float fk = float(k) + .5, r = R*sqrt(fk/16.), a = fk*2.39996;
    acc += srcLumLod(p + r*vec2(cos(a), sin(a)), lod);
  }
  acc /= 16.;
  // the distance field: flat in the light, so the lines gather round the dark shapes
  return floor(u_source + .5) > .5 ? smoothstep(u_dark, u_dark + .35, acc) : acc;
}
vec3 image(vec2 p){
  float N = floor(u_steps + .5), st = floor(uPhase*N);
  float l = srcLum(p), fl = fwidth(l) + 1e-4, dk = 1. - smoothstep(u_dark - fl, u_dark + fl, l);   // dark shapes, with a smooth edge
  float f = fxContourField(p) + u_waves*(vnoise3(vec3(p*1.3, 4.1)) - .5)*.6;
  float j = (vnoise3(vec3(p*u_jagScale, st*2.3)) - .5) + .5*(vnoise3(vec3(p*u_jagScale*2.7, st*2.3 + 5.)) - .5);
  float cnt = floor(u_count + .5), x = f*cnt + j*u_jag*.8 - uPhase*floor(u_flow + .5);
  // lines sit on whole numbers of x: as wide as Line width of a band, but no thicker than a few pixels of a 1080-high frame,
  // so flat areas stay lines (and an export at any size matches the preview). Nothing returns before this: fwidth needs every pixel
  float fw = fwidth(x) + 1e-4, cd = .5 - abs(fract(x) - .5), cap = (1. + u_width*8.)*uRes.y/1080.;
  float ink = (1. - smoothstep(u_width*.5 - fw*.75, u_width*.5 + fw*.75, cd))*(1. - smoothstep(cap - 1., cap + 1., cd/fw));
  float off = uPhase*(floor(u_drift + .5) + uPalCycles);
  vec3 lc = floor(u_colMode + .5) < .5 ? pal(u_colPos + off) : pal(u_colPos + off + fract(floor(x + .5)/max(cnt, 1.)));
  return mix(mix(src(p)*u_keep, lc, ink), vec3(0.), dk);
}`
},
});

// presets: one base preset each here, five variants each in 06-banks.js
{
  const FX = (name, scene, p) => ({name, scene, p, g:{loop:12, palCycles:0, palScale:1, grain:0, stopSoft:0, zoom:1}, pal:{mode:1, stops:['#ffffff','#000000']}, bg:{mode:0, c0:'#000', c1:'#000', shift:0, cycles:0}});
  PRESETS.push(
    FX('Six-way kaleido', 'fxKaleido', {mode:0, segments:6, angle:0, spin:0, cx:0, cy:0, scale:1, twist:0, srcX:0, srcY:.15, drift:.15, driftCycles:1}),
    FX('Square pixels', 'fxPixel', {cell:.03, shape:0, gap:.1, levels:0, wave:0, waveFreq:3, waveCycles:1, glow:0}),
    FX('RGB fringe', 'fxRgb', {mode:0, amount:.02, angle:0, spin:1, wobble:0, wobbleCycles:4, slices:0, sliceRows:30}),
    FX('Liquid warp', 'fxDisplace', {source:0, amount:.08, scale:2, angle:0, cycles:1, cx:0, cy:0}),
    Object.assign(FX('Glass grid', 'fxWire', {shape:0, cells:8, sides:6, angle:0, tilt:0, line:.15, warp:.35, lens:0, jitter:0, glow:.2, lineCol:0, morph:0, morphCycles:1, spin:0, pulse:0, pulseCycles:2}),
      {pal:{mode:1, stops:['#e0fbfc','#5bc0be','#9bb1ff']}}),   // the wireframe's palette lines need colours, not the default white-to-black
    FX('Spiral copy', 'fxDroste', {strands:1, flip:0, ratio:3, size:.9, seam:.35, zoomCycles:1, spin:0, cx:0, cy:0}),
    FX('Hyperbolic mirrors', 'fxFold', {mode:3, folds:3, arms:1, gap:1.1, sides:5, corner:4, mirror:1, scale:1, size:.95, turn:0, tilt:.4, cx:0, cy:0, srcX:0, srcY:0, edge:0, shade:.5, spin:1, flow:0, wander:0, wanderCycles:1, mix:1}),
    FX('Glow trails', 'fxTrails', {mode:0, length:.8, zoom:.25, spin:0, driftX:0, driftY:0, cx:0, cy:0, hue:0, mix:1}),
    Object.assign(FX('1-bit Bayer', 'fxDither', {mode:1, cell:3, levels:2, colourMode:0, posA:0, posB:1, contrast:1, bright:0, noiseCycles:0, flow:0}),
      {pal:{mode:1, stops:['#0b0c1a','#f2e9d8']}}),
    Object.assign(FX('Palette map', 'fxPoster', {mode:0, levels:5, soft:.08, span:1, offset:0, flow:0, contrast:1, bright:0, mix:1}),
      {pal:{mode:1, stops:['#1a1033','#5b2a86','#e0457b','#ffb238','#fff6d5']}}),
    Object.assign(FX('Outline', 'fxEdge', {mode:0, width:1.2, threshold:.12, softness:.15, glow:0, keep:.15, colPos:0, flow:0}),
      {pal:{mode:1, stops:['#0d0d0d','#ff2a6d','#05d9e8']}}),
    FX('Stop-motion boil', 'fxBoil', {mode:1, amount:.006, blockSize:.15, steps:24, hold:1, rotate:0, scale:0, mosaic:0, mosaicSize:.03, stale:.5, smear:0, smearEdge:0, smearLen:.25, smearRow:.012}),
    FX('Hard cuts', 'fxRecut', {steps:8, sync:0, cutShare:.75, zoomMin:1, zoomMax:2.2, pan:.7, tone:0, thresh:.5, contrast:1.3, soft:.02, tint:0, blocks:.2, blockPx:16, edge:.7, dashes:.25, blackout:.08}),
    FX('Slit screen', 'fxSlit', {count:48, open:.7, soft:.1, angle:0, widthVar:0, mode:1, amount:.05, axis:0, waves:1.5, cycles:1, steps:12, lens:0, ridge:0, gap:1, gapPos:0, mask:0, maskSize:.7, maskSoft:.15, maskX:0, maskY:0}),
    Object.assign(FX('Fine glitter', 'fxGlitter', {sparkle:0, amount:.85, density:160, fill:.55, fleckSize:.7, layout:0, stoneSize:.035, spacing:1.6, star:1.5, glintCycles:2, sharp:12,
      where:1, threshold:.45, soft:.15, colour:0, colPos:0, colSpread:.5, rescatter:0, flow:0}),
      {pal:{mode:1, stops:['#ff4fd8','#4fd8ff','#ffe14f','#9b5cff','#4fff9b','#ffffff']}}),
    Object.assign(FX('Dust drift', 'fxDust', Object.assign(Object.fromEntries(SCENES.fxDust.params.map(d => [d[0], d[5]])), {motion:1, amount:.7, hold:.5, stagger:1, under:.2})),
      {pal:{mode:1, stops:['#0d0000','#7a0b00','#ff4500','#ffb347','#fff1c1']}}),   // its palette colours the palette and mono looks
    Object.assign(FX('Ember coat', 'fxMarks', {shape:0, size:.022, aspect:3.2, fill:.8, jitter:.7, sizeVar:.5, dirMode:1, angle:0, cx:0, cy:.25, flowScale:2,
      levels:4, solid:1, ground:1, contrast:1.2, crawl:.3, steps:12, specks:.25, offset:0, drift:0, mix:1}),
      {pal:{mode:1, stops:['#0a0806','#ff4a12','#f3e9dc']}}),   // flat inks: black, a hot colour, off-white
    Object.assign(FX('Neon contour', 'fxContour', {source:0, soften:.5, count:24, width:.28, jag:.35, jagScale:45, waves:.4, steps:12, flow:1, dark:.12,
      colMode:0, colPos:0, drift:1, keep:0}),
      {pal:{mode:1, stops:['#16f2ff','#2bff7a']}}),
    FX('Dragged oil', 'fxPigment', Object.fromEntries(SCENES.fxPigment.params.map(d=>[d[0],d[5]]))),
  );
}
