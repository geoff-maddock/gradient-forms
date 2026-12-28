/* ============================================================================
   Point visualizers (#224): hundreds of thousands of particles drawn as GL
   points, with no state. Each point's place, size and colour are a function of
   its number and the loop's phase, so the loop is seamless by construction and
   exports, scrubbing, layers and Overview all draw exactly what's asked for.

   A scene with a `points` field defines, in its glsl,
     bool pointAt(int i, out vec2 q, out float size, out vec4 col)
   (q in scene units, size in pixels at 1080p, col.rgb and an alpha; false: not
   drawn). Before the scene's own pass, every point is drawn additively into a
   half-float buffer the size of the frame; image(p) reads it with ptsAt(p), so
   zoom, the motion layer's warps, transparency and the stack apply as usual.
   points: {count: p => [particles, points per particle], keys: controls the
   page reads (motion leaves them alone), data: p => a float texture the
   vertex shader reads (uPtsData), dataKey: p => when to rebuild it}
   ========================================================================== */
const POINTS_LIB = `
uniform sampler2D uPts;                 // the points, drawn (unit 7; the scene's pass)
uniform highp sampler2D uPtsData;       // a scene's data texture (unit 6; the points pass)
uniform vec2 uPtsDataSize;
uniform float uPtsN, uPtsPer, uPtsGain; // particles drawn, points per particle, brightness for a thinned-out preview
vec4 ptsAt(vec2 p){ return texture(uPts, ((p*uZoom - uShift)*uRes.y/uRes + 1.)*.5); }
// a well-mixed number in [0, 1) for point i (and a salt k), with the seed: an integer hash, so a million points stay distinct
float ptHash(int i, int k){
  uint x = uint(i)*0x9E3779B9u + uint(k)*0x85EBCA6Bu + uint(int(uSeed*977.));
  x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16;
  return float(x >> 8)/16777216.;
}
// how near a point is, among solid strips (09f1-solids.js); everything else leaves it alone
float gPtZ = 0.;
// what a point is, in a form whose points can be smoke (points.smoke): x 0: light, added; 1: covers what is behind it. y: a puff's own number, 0 for a plain dot. z: how lumpy
vec4 gPuff = vec4(0.);
float ptDepth(float z){ return clamp(-z*.3, -.99, .99); }
`;
// the points pass's vertex shader: the scene's pointAt, placed on screen; a point under a pixel across fades instead of shrinking
const POINTS_VS_MAIN = `
#ifndef PT_MAX
#define PT_MAX 48.   // the most pixels a point may be across
#endif
out vec4 vCol;
#ifdef PT_SMOKE
flat out vec4 vPuff;
#endif
void main(){
  T = uPhase*TAU;
  vec2 q; float sz; vec4 c;
  if(!pointAt(gl_VertexID, q, sz, c) || c.a <= 0.){ gl_Position = vec4(0., 0., 2., 1.); gl_PointSize = 1.; vCol = vec4(0.); return; }
  float px = sz*uRes.y/1080., a = c.a*uPtsGain;
  if(px < 1.){ a *= px*px; px = 1.; }
  vCol = vec4(c.rgb, a);
  gl_Position = vec4((q*uZoom - uShift)*vec2(uRes.y/uRes.x, 1.), ptDepth(gPtZ), 1.);
  gl_PointSize = min(px, PT_MAX);
#ifdef PT_SMOKE
  vPuff = gPuff;
#endif
}`;
// each point a soft round dot, premultiplied: added up, rgb/a is the points' average colour and a how many cover the pixel
const POINTS_FS = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 fragColor;
void main(){
  vec2 d = gl_PointCoord*2. - 1.;
  float w = vCol.a*(1. - smoothstep(.4, 1., dot(d, d)));
  fragColor = vec4(vCol.rgb*w, w);
}`;
// for a form with points.smoke, blended with what is behind: lights add and leave the cover alone, dots and puffs cover. A puff is a
// ball of cloud, lit from the same side as the solids, its edge broken up by noise
const SMOKE_FS = `#version 300 es
precision highp float;
in vec4 vCol; flat in vec4 vPuff;
out vec4 fragColor;
float h2(vec2 p){ p = fract(p*vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.13); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main(){
  vec2 d = gl_PointCoord*2. - 1.; float r = dot(d, d); if(r > 1.) discard;
  if(vPuff.y < .001){ float w = clamp(vCol.a*(vPuff.x > .5 ? 1. - smoothstep(.4, 1., r) : (1. - r)*(1. - r)*(1. - r)*(.35 + .65/(1. + 60.*r))), 0., 4.); fragColor = vec4(vCol.rgb*w, vPuff.x > .5 ? min(w, 1.) : 0.); if(vPuff.x > .5) fragColor.rgb = vCol.rgb*min(w, 1.); return; }
  // curls: the noise is folded into round bumps, bent by itself, and looked up a little way towards the light to tell a lit side from a dark one
  vec2 q = d*1.7 + vPuff.y*vec2(1.7, 3.1); q += .35*vec2(n2(q*1.3 + 11.), n2(q*1.3 + 23.));
  float n = abs(n2(q)*2. - 1.) + .5*abs(n2(q*2.3 + 5.)*2. - 1.) + .26*abs(n2(q*5.1 + 9.)*2. - 1.) - .68, m = abs(n2(q + vec2(-.16, -.2))*2. - 1.) + .5*abs(n2((q + vec2(-.08, -.1))*2.3 + 5.)*2. - 1.) - .55;
  float thick = 1. - r - n*.85*vPuff.z*sqrt(r); vec3 N = normalize(vec3(d.x, -d.y, sqrt(1. - r) + .25)); float lit = .5 + .45*dot(N, vec3(-.58, .72, .38)) + (m - n)*.42*vPuff.z;
  float a = clamp(vCol.a, 0., 1.)*smoothstep(0., .6, thick); fragColor = vec4(vCol.rgb*mix(vec3(.3, .3, .36), vec3(1.3, 1.26, 1.2), clamp(lit, 0., 1.))*a, a);
}`;
// the shared prelude, for a vertex shader: no fragment output, and nothing that reads gl_FragCoord can run there
const pointsPrelude = () => PRELUDE.replace('out vec4 fragColor;\n', '').replace(/gl_FragCoord/g, 'vec4(0.)');
const pointsUniforms = sc => sc.params.map(p => `uniform float u_${p[0]};`).join('\n') + (sc.image ? IMAGE_LIB : '') + (sc.kind === 'fx' ? FX_LIB : '') + POINTS_LIB;
function pointsSources(id){
  const sc = SCENES[id], uni = pointsUniforms(sc);
  return [pointsPrelude() + uni + '\n#define POINTS_VS\n' + sc.glsl + POINTS_VS_MAIN, sc.points.smoke ? SMOKE_FS : POINTS_FS];
}
// the points pass's program: started with the scene's own (12-render.js startProgram) and collected with it
function pointsStart(id){
  const [vsrc, fsrc] = pointsSources(id), mesh = SCENES[id].mesh ? meshStart(id, pointsUniforms(SCENES[id])) : null;   // and its solid strips' (09f1-solids.js)
  return Object.assign({vsrc, fsrc, mesh}, beginProgram(vsrc, fsrc));
}
function pointsFinish(q){
  let err = '';
  if(!gl.getProgramParameter(q.pr, gl.LINK_STATUS)) err = (!gl.getShaderParameter(q.vs, gl.COMPILE_STATUS) ? shaderError(q.vs, q.vsrc) : !gl.getShaderParameter(q.fs, gl.COMPILE_STATUS) ? shaderError(q.fs, q.fsrc) : new Error(gl.getProgramInfoLog(q.pr))).message;
  gl.detachShader(q.pr, q.vs); gl.detachShader(q.pr, q.fs); gl.deleteShader(q.vs); gl.deleteShader(q.fs);
  const mesh = q.mesh ? pointsFinish(q.mesh) : null;
  if(mesh && mesh.err && !err) err = mesh.err;
  if(err){ gl.deleteProgram(q.pr); return {err}; }
  return {pr: q.pr, loc: activeLocs(q.pr), mesh};
}
// particles and points per particle, as set (motion doesn't move them); a preview tile draws a quarter, each four times as bright
const POINTS_MAX = 1 << 21;
function pointsCount(sc, p, thin){
  const [n0, per0] = sc.points.count(p), per = Math.max(1, Math.min(64, Math.round(per0) || 1));
  const n = Math.max(1, Math.min(Math.floor(POINTS_MAX/per), Math.round(n0) || 1)), N = thin ? Math.max(1, Math.round(n/4)) : n;
  return {n: N, per, gain: n/N};
}
// data textures (an attractor's path): built once per setting, a few kept
const PTS_DATA = new Map();
function pointsData(sc, p){
  const key = sc.points.dataKey(p);
  let d = PTS_DATA.get(key);
  if(d){ PTS_DATA.delete(key); PTS_DATA.set(key, d); return d; }   // most recently used last
  const b = sc.points.data(p), tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, b.w, b.h, 0, gl.RGBA, gl.FLOAT, b.f32);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindTexture(gl.TEXTURE_2D, null);
  d = {tex, w: b.w, h: b.h};
  PTS_DATA.set(key, d);
  while(PTS_DATA.size > 6){ const [k0, o] = PTS_DATA.entries().next().value; gl.deleteTexture(o.tex); PTS_DATA.delete(k0); }
  return d;
}
const PTS_FB = [];
let ptsVAO = null;   // an empty vertex array: a point is its vertex's number
// draw a state's points into the points buffer; returns its texture (call before the scene's program is bound)
function pointsPass(Pp, st, sc, setUniforms){
  const keep = gl.getParameter(gl.FRAMEBUFFER_BINDING), w = drawW(), h = drawH(), set = DETAIL ? DETAIL.points : PTS_FB;
  ensureFBSet(set, 1, w, h);
  const solid = !!Pp.mesh;
  gl.bindTexture(gl.TEXTURE_2D, set[0].tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, null);
  if(solid) meshDraw(Pp.mesh, st, sc, setUniforms, set[0], w, h);   // the points are hidden by the strips, not by each other
  else { gl.bindFramebuffer(gl.FRAMEBUFFER, set[0].fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  gl.useProgram(Pp.pr);
  setUniforms(Pp.loc);
  const {n, per, gain} = pointsCount(sc, st.p, !!VIEW), L = Pp.loc;
  if(L.uPtsN) gl.uniform1f(L.uPtsN, n); if(L.uPtsPer) gl.uniform1f(L.uPtsPer, per); if(L.uPtsGain) gl.uniform1f(L.uPtsGain, gain);
  const d = sc.points.data ? pointsData(sc, st.p) : null;
  if(d){ gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.activeTexture(gl.TEXTURE0); if(L.uPtsData) gl.uniform1i(L.uPtsData, 6); if(L.uPtsDataSize) gl.uniform2f(L.uPtsDataSize, d.w, d.h); }
  gl.bindVertexArray(ptsVAO || (ptsVAO = gl.createVertexArray()));
  gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); if(sc.points.smoke) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else if(solid) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE);
  gl.drawArrays(gl.POINTS, 0, n*per);
  gl.disable(gl.BLEND); bindQuad();
  if(solid) meshDone(set[0]);
  if(d){ gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, keep);
  return set[0].tex;
}

/* Strange attractors: each one's path is integrated once on the CPU (RK4, after a run-in), scaled to fit
   and stored as a float texture (x, up, depth, speed); the particles ride along it (02-scenes.js). shape
   (-1 … 1) bends the constant each attractor's chaos depends on most, within its chaotic range. */
const ATTRACTORS = [
  {name: 'Lorenz', dt: .005, x0: [.1, 0, 0], axes: [0, 2, 1], f: (s, x, y, z, o) => { const r = 28 + (s < 0 ? 3*s : 9*s); o[0] = 10*(y - x); o[1] = x*(r - z) - y; o[2] = x*y - 8/3*z; }},
  {name: 'Aizawa', dt: .01, x0: [.1, 0, 0], axes: [0, 2, 1], f: (s, x, y, z, o) => { const a = .95 + .03*s, b = .7, c = .6, d = 3.5, e = .25, f = .1; o[0] = (z - b)*x - d*y; o[1] = d*x + (z - b)*y; o[2] = c + a*z - z*z*z/3 - (x*x + y*y)*(1 + e*z) + f*z*x*x*x; }},
  {name: 'Thomas', dt: .05, x0: [.1, 0, 0], axes: [0, 1, 2], f: (s, x, y, z, o) => { const b = .208186*(1 + .3*s); o[0] = Math.sin(y) - b*x; o[1] = Math.sin(z) - b*y; o[2] = Math.sin(x) - b*z; }},
  {name: 'Halvorsen', dt: .005, x0: [-1.48, -1.51, 2.04], axes: [0, 1, 2], f: (s, x, y, z, o) => { const a = 1.89*(1 + .1*s); o[0] = -a*x - 4*y - 4*z - y*y; o[1] = -a*y - 4*z - 4*x - z*z; o[2] = -a*z - 4*x - 4*y - x*x; }},
  {name: 'Rössler', dt: .02, x0: [.1, 0, 0], axes: [0, 1, 2], f: (s, x, y, z, o) => { const a = .2, b = .2, c = 5.7*(1 + .3*s); o[0] = -y - z; o[1] = x + a*y; o[2] = b + z*(x - c); }},
  {name: 'Chen', dt: .002, x0: [-.1, .5, -.6], axes: [0, 2, 1], f: (s, x, y, z, o) => { const a = 35, b = 3, c = 26 + 2*s; o[0] = a*(y - x); o[1] = (c - a)*x - x*z + c*y; o[2] = x*y - b*z; }},
  {name: 'Dadras', dt: .005, x0: [1.1, 2.1, -2], axes: [0, 1, 2], f: (s, x, y, z, o) => { const a = 3, b = 2.7, c = 1.7, d = 2, e = 9*(1 + .15*s); o[0] = y - a*x + b*y*z; o[1] = c*y - x*z + z; o[2] = d*x*y - e*z; }},
];
const ATTR_W = 512, ATTR_L = 512*512, ATTR_RUNIN = 6000;
// the path: L steps of RK4 after the run-in; null if it blew up
function attractorRaw(k, shape, L){
  const A = ATTRACTORS[k], dt = A.dt, out = new Float32Array(L*4), d = [0, 0, 0], k1 = [0, 0, 0], k2 = [0, 0, 0], k3 = [0, 0, 0], k4 = [0, 0, 0];
  let [x, y, z] = A.x0;
  for(let i = -ATTR_RUNIN; i < L; i++){
    A.f(shape, x, y, z, k1);
    A.f(shape, x + .5*dt*k1[0], y + .5*dt*k1[1], z + .5*dt*k1[2], k2);
    A.f(shape, x + .5*dt*k2[0], y + .5*dt*k2[1], z + .5*dt*k2[2], k3);
    A.f(shape, x + dt*k3[0], y + dt*k3[1], z + dt*k3[2], k4);
    for(let c = 0; c < 3; c++) d[c] = (k1[c] + 2*k2[c] + 2*k3[c] + k4[c])/6;
    x += dt*d[0]; y += dt*d[1]; z += dt*d[2];
    if(!(Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e6)) return null;
    if(i >= 0){ const o = i*4, v = [x, y, z]; out[o] = v[A.axes[0]]; out[o + 1] = v[A.axes[1]]; out[o + 2] = v[A.axes[2]]; out[o + 3] = Math.hypot(d[0], d[1], d[2]); }
  }
  return out;
}
// centred on its bounding box, the largest half-extent 1 (proportions kept), speed 0 … 1
function attractorPath(k, shape, L = ATTR_L){
  k = Math.max(0, Math.min(ATTRACTORS.length - 1, Math.round(+k) || 0));
  const s = Math.max(-1, Math.min(1, +shape || 0));
  const f = attractorRaw(k, s, L) || attractorRaw(k, 0, L);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let vmax = 0;
  for(let i = 0; i < L; i++){ for(let c = 0; c < 3; c++){ const v = f[i*4 + c]; if(v < lo[c]) lo[c] = v; if(v > hi[c]) hi[c] = v; } vmax = Math.max(vmax, f[i*4 + 3]); }
  const mid = lo.map((v, c) => (v + hi[c])/2), half = Math.max(1e-9, ...hi.map((v, c) => (v - lo[c])/2));
  for(let i = 0; i < L; i++){ for(let c = 0; c < 3; c++) f[i*4 + c] = (f[i*4 + c] - mid[c])/half; f[i*4 + 3] /= Math.max(vmax, 1e-9); }
  return {f32: f, w: ATTR_W, h: L/ATTR_W};
}
