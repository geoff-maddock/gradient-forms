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
`;
const isFx = id => !!SCENES[id] && SCENES[id].kind === 'fx';

Object.assign(SCENES, {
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
});

// presets: one base preset each here, five variants each in 06-banks.js
{
  const FX = (name, scene, p) => ({name, scene, p, g:{loop:12, palCycles:0, palScale:1, grain:0, stopSoft:0, zoom:1}, pal:{mode:1, stops:['#ffffff','#000000']}, bg:{mode:0, c0:'#000', c1:'#000', shift:0, cycles:0}});
  PRESETS.push(
    FX('Six-way kaleido', 'fxKaleido', {mode:0, segments:6, angle:0, spin:0, cx:0, cy:0, scale:1, twist:0, srcX:0, srcY:.15, drift:.15, driftCycles:1}),
    FX('Square pixels', 'fxPixel', {cell:.03, shape:0, gap:.1, levels:0, wave:0, waveFreq:3, waveCycles:1, glow:0}),
    FX('RGB fringe', 'fxRgb', {mode:0, amount:.02, angle:0, spin:1, wobble:0, wobbleCycles:4, slices:0, sliceRows:30}),
    FX('Liquid warp', 'fxDisplace', {source:0, amount:.08, scale:2, angle:0, cycles:1, cx:0, cy:0}),
  );
}
