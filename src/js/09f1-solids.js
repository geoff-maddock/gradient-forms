/* ============================================================================
   Solid strips for point visualizers: real geometry, with depth, light and
   shadow, drawn under the points in the same buffer (09f-points.js). A scene with
   a `mesh` field ({count: p => strips, rows, cols}) defines, in its glsl,
     vec3 meshAt(int strip, vec2 uv, float count)   (MESH_VS: uv.x along the strip,
       uv.y round it; returns x, y in scene units and how near it is, up to about 3,
       and leaves its place before perspective in gMeshAt)
     float meshSize()                               (how far from the middle it reaches)
     void meshCut()                                 (MESH_FS: discards what isn't there; shadows use it too)
     vec4 meshShade()                               (MESH_FS: its colour, premultiplied;
       sunlight(place, normal) is how much of the main light gets there)
   mesh can also be a list of parts, each with its own grid (gPart is which). A part with grains: true is drawn as round
   grains instead, one a strip: meshAt gives each one's middle and gGrain its radius in scene units. A part with sun: false casts no shadow.
   and has the controls shadow (cast shadows and dark creases) and lens (how far
   what is nearer or farther than the front of the body goes out of focus).
   A frame is: the strips seen from the light, for shadows; the strips, lit; the
   creases darkened from their depth; the lens. The points then set gPtZ, how near
   each one is, and hide behind the strips; they add light and never cover the
   background.
   ========================================================================== */
const SUN_SIZE = 1536;      // the shadow picture, across
const MESH_LIB = `
uniform float uMeshPass;    // 1: seen from the light
uniform int gPart;
const vec3 SUN = vec3(-0.5802, 0.7203, 0.3802);
const vec3 SUN_X = vec3(0.5480, 0.0000, 0.8365), SUN_Y = vec3(0.6025, 0.6937, -0.3947);
vec3 gMeshAt = vec3(0.); float gGrain = 0.;
float gW = 0.;              // a form seen from inside its own space says how far off a corner is, so what is behind the viewer is cut away and big flat faces keep their perspective
// a place as the light sees it: across, up, and how far from the light, each 0 to 1
vec3 sunSpace(vec3 P, float size){ return vec3(dot(P, SUN_X), dot(P, SUN_Y), -dot(P, SUN))/size*.5 + .5; }
`;
const MESH_VS_MAIN = `
uniform vec2 uMeshGrid; uniform float uMeshN;
void main(){
  T = uPhase*TAU; int c = int(uMeshGrid.y); vec2 uv = vec2(float(gl_VertexID/c), float(gl_VertexID % c))/max(uMeshGrid - 1., 1.);
  vec3 q = meshAt(uMeshGrid.x < 1.5 ? gl_VertexID : gl_InstanceID, uv, uMeshN);
  gl_Position = uMeshPass > .5 ? vec4(sunSpace(gMeshAt, meshSize())*2. - 1., 1.) : vec4((q.xy*uZoom - uShift)*vec2(uRes.y/uRes.x, 1.), ptDepth(q.z), 1.);
  if(gW != 0. && uMeshPass < .5) gl_Position = vec4(gl_Position.xy*gW, -q.z*.3*gW, gW);
  gl_PointSize = clamp(gGrain*(uMeshPass > .5 ? float(${SUN_SIZE})/meshSize() : uZoom*uRes.y*q.z/(abs(gMeshAt.z) < 1e-4 ? 1e-4 : gMeshAt.z)), 1., 64.);
}`;
const MESH_FS_LIB = `
uniform highp sampler2D uSun;
// a different angle for each pixel, spread evenly over any small patch of them
float grainAngle(){ return TAU*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); }
// x: how much of the light reaches P, softer the farther away what blocks it is. y: how much solid it has come through, in scene units
vec2 sunlight(vec3 P, vec3 N, float size){
  vec3 q = sunSpace(P + N*.012, size); float turn = grainAngle(), gap = 0., n = 0., lit = 0., thick = 0.;
  for(int i = 0; i < 6; i++){ float r = sqrt((float(i) + .5)/6.), a = float(i)*2.39996 + turn, d = q.z - textureLod(uSun, q.xy + r*.016*vec2(cos(a), sin(a)), 0.).r; if(d > .001){ gap += d; n += 1.; } }
  float wide = clamp(n > 0. ? gap/n*.13 : 0., .0016, .016);
  for(int i = 0; i < 14; i++){
    float r = sqrt((float(i) + .5)/14.), a = float(i)*2.39996 + turn, d = q.z - textureLod(uSun, q.xy + r*wide*vec2(cos(a), sin(a)), 0.).r;
    lit += 1. - smoothstep(.0005, .004 + wide*.25, d); thick += clamp(d, 0., .5);
  }
  return vec2(lit/14., thick/14.*2.*size);
}
`;
const MESH_FS_MAIN = `\nvoid main(){ T = uPhase*TAU; if(uMeshPass > .5){ meshCut(); fragColor = vec4(1.); return; } fragColor = meshShade(); }`;
/* after the strips: two passes over the whole picture, reading its colour and depth */
const SOLID_VS = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1)*4. - 1., 0., 1.); }`;
const SOLID_LIB = `
uniform highp sampler2D uDeep; uniform sampler2D uFlat, uCrease;
uniform float uStep;                    // 0: find the creases, 1: darken them, 2: the lens
float near(ivec2 c){ float d = texelFetch(uDeep, clamp(c, ivec2(0), textureSize(uDeep, 0) - 1), 0).r; return d > .9999 ? -9. : (1. - 2.*d)/.3; }
vec3 place(ivec2 c){ return vec3((((vec2(c) + .5)/uRes*2. - 1.)*vec2(uRes.x/uRes.y, 1.) + uShift)/uZoom, near(c)); }
float spin(){ return TAU*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); }
// how much of the sky a place on the surface can see, by looking round it at two scales
float crease(ivec2 c){
  vec3 P = place(c); if(P.z < -8.) return 1.;
  vec3 l = P - place(c - ivec2(1, 0)), r = place(c + ivec2(1, 0)) - P, d = P - place(c - ivec2(0, 1)), u = place(c + ivec2(0, 1)) - P;
  vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
  float turn = spin(), R = .2, px = R*uZoom*uRes.y*.5, sum = 0.;
  for(int i = 0; i < 16; i++){
    float k = (float(i) + .6)/16., a = float(i)*2.39996 + turn; ivec2 o = ivec2(round(vec2(cos(a), sin(a))*max(px*k*k, 1.5)));
    vec3 v = place(c + o) - P; float d2 = dot(v, v), fade = max(0., 1. - d2/(R*R*1.6));
    sum += fade*max(0., dot(v, N) - .003)/sqrt(d2 + 1e-5);
  }
  return clamp(1. - sum/16.*2.7, 0., 1.);
}
float blurOf(float z){ return u_lens*clamp(abs(z - FOCUS) - .12, 0., 1.2)*uZoom*uRes.y*.011; }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  if(uStep < .5){ fragColor = vec4(crease(c)); return; }
  vec4 col = texelFetch(uFlat, c, 0); float z = near(c);
  if(uStep < 1.5){
    if(col.a < .001){ fragColor = col; return; }
    float s = 0., n = 0.;
    for(int y = -2; y < 2; y++) for(int x = -2; x < 2; x++){ ivec2 q = clamp(c + ivec2(x, y), ivec2(0), ivec2(uRes) - 1); float zq = near(q), w = (zq < -8. ? 0. : z < -8. ? 1. : exp(-abs(zq - z)*7.)) + 1e-4; s += w*texelFetch(uCrease, q, 0).r; n += w; }
    vec3 hue = clamp(col.rgb/max(col.a, .01), 0., 1.);                                // light bounces between the walls of a crease, so it deepens in colour rather than going grey
    fragColor = vec4(col.rgb*pow(vec3(mix(1., s/n, clamp(u_shadow, 0., 1.))), 1.6 - .8*hue), col.a); return;
  }
  float mine = z < -8. ? 0. : blurOf(z), most = u_lens*uZoom*uRes.y*.0119, turn = spin(), W = 1.; vec4 S = col;
  if(most > .6) for(int i = 0; i < 28; i++){
    float r = sqrt((float(i) + .5)/28.)*most, a = float(i)*2.39996 + turn; ivec2 q = c + ivec2(round(vec2(cos(a), sin(a))*r)); q = clamp(q, ivec2(0), ivec2(uRes) - 1);
    float zq = near(q), b = zq < -8. ? mine : blurOf(zq); if(zq < z) b = min(b, mine);
    float w = clamp(b - r + 1., 0., 1.); S += texelFetch(uFlat, q, 0)*w; W += w;
  }
  fragColor = S/W;
}`;
function meshStart(id, uni){
  const g = SCENES[id].glsl, vsrc = pointsPrelude() + uni + MESH_LIB + '\n#define POINTS_VS\n#define MESH_VS\n' + g + MESH_VS_MAIN, fsrc = PRELUDE + uni + MESH_LIB + MESH_FS_LIB + '\n#define MESH_FS\n' + g + MESH_FS_MAIN, look = PRELUDE + uni + `\n#define FOCUS ${(SCENES[id].focus ?? .3).toFixed(3)}   // how near the sharpest part is\n` + SOLID_LIB;
  return Object.assign({vsrc, fsrc, mesh: Object.assign({vsrc: SOLID_VS, fsrc: look}, beginProgram(SOLID_VS, look))}, beginProgram(vsrc, fsrc));   // mesh.mesh: the passes that follow
}
// the grid every strip is made from: rows × cols corners, two triangles a square
function meshIndices(rows, cols){
  const out = new Uint16Array((rows - 1)*(cols - 1)*6); let k = 0;
  for(let r = 0; r < rows - 1; r++) for(let c = 0; c < cols - 1; c++){ const a = r*cols + c, b = a + cols; out.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  return out;
}
const MESH_VAO = {}, SOLID_FB = [], SUN_FB = [];
function meshVAO(rows, cols){
  const key = rows + 'x' + cols; if(MESH_VAO[key]) return MESH_VAO[key];
  const vao = gl.createVertexArray(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshIndices(rows, cols), gl.STATIC_DRAW); gl.bindVertexArray(null);
  return MESH_VAO[key] = vao;
}
function solidTexture(fmt, w, h, base, type, filter = gl.NEAREST){
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, base, type, null);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindTexture(gl.TEXTURE_2D, null); return tex;
}
// what the light sees: depth alone
function sunBuffer(){
  if(!SUN_FB.length){
    const o = {fb: gl.createFramebuffer(), tex: solidTexture(gl.DEPTH_COMPONENT24, SUN_SIZE, SUN_SIZE, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT)};
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    SUN_FB.push(o);
  }
  return SUN_FB[0];
}
// the buffers for a size of picture: one with depth and, where the card can, four samples a pixel for smooth edges (fb), what it comes to
// as textures (flat: tex and deep), and the creases (dim). A few sizes are kept
function solidBuffer(w, h, float){
  let i = SOLID_FB.findIndex(o => o.w === w && o.h === h && o.float === float), o;
  if(i >= 0){ o = SOLID_FB.splice(i, 1)[0]; SOLID_FB.push(o); return o; }
  const fmt = float ? gl.RGBA16F : gl.RGBA8, most = f => Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || []));
  const n = Math.min(4, most(fmt), most(gl.DEPTH_COMPONENT24));
  o = {w, h, float, fb: gl.createFramebuffer(), col: gl.createRenderbuffer(), dep: gl.createRenderbuffer(), flat: gl.createFramebuffer(), dim: gl.createFramebuffer(),
    tex: solidTexture(fmt, w, h, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE), deep: solidTexture(gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT), crease: solidTexture(gl.RGBA8, w, h, gl.RGBA, gl.UNSIGNED_BYTE)};
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
  for(const samples of [n, 0]){
    for(const [rb, f, at] of [[o.col, fmt, gl.COLOR_ATTACHMENT0], [o.dep, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]){
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) break;
  }
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.flat); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.deep, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.dim); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.crease, 0);
  SOLID_FB.push(o);
  while(SOLID_FB.length > 3){ const d = SOLID_FB.shift(); for(const f of [d.fb, d.flat, d.dim]) gl.deleteFramebuffer(f); for(const t of [d.tex, d.deep, d.crease]) gl.deleteTexture(t); gl.deleteRenderbuffer(d.col); gl.deleteRenderbuffer(d.dep); }
  return o;
}
// the strips, lit and finished, into the points buffer; its depth is left attached, for the points to hide behind (meshDone takes it off)
function meshDraw(M, st, sc, setUniforms, out, w, h){
  const L = M.loc, parts = [].concat(sc.mesh).map((m, i) => ({...m, i, n: Math.round(m.count(st.p)) || 0})).filter(m => m.n > 0), sun = sunBuffer(), o = solidBuffer(w, h, out.float);
  const unit = (loc, u, tex) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, tex); if(loc) gl.uniform1i(loc, u); gl.activeTexture(gl.TEXTURE0); };
  const strips = (fb, w, h, pass) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if(L.uMeshPass) gl.uniform1f(L.uMeshPass, pass);
    for(const m of parts){
      if(pass && m.sun === false) continue;
      const rows = m.grains ? 1 : pass ? Math.ceil(m.rows*.7) : m.rows, cols = m.grains ? 1 : pass ? m.sunCols || 7 : m.cols;   // a coarser grid is enough for shadows
      if(L.uMeshGrid) gl.uniform2f(L.uMeshGrid, rows, cols); if(L.uMeshN) gl.uniform1f(L.uMeshN, m.n); if(L.gPart) gl.uniform1i(L.gPart, m.i);
      if(m.grains){ gl.bindVertexArray(ptsVAO || (ptsVAO = gl.createVertexArray())); gl.drawArrays(gl.POINTS, 0, m.n); }
      else { gl.bindVertexArray(meshVAO(rows, cols)); gl.drawElementsInstanced(gl.TRIANGLES, (rows - 1)*(cols - 1)*6, gl.UNSIGNED_SHORT, 0, m.n); }
    }
  };
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1);
  gl.useProgram(M.pr); setUniforms(L);
  unit(L.uSun, 6, null); strips(sun.fb, SUN_SIZE, SUN_SIZE, 1);
  unit(L.uSun, 6, sun.tex); strips(o.fb, w, h, 0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.flat);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  // creases, then the lens
  const F = M.mesh.loc, step = (fb, k, flat, crease) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); unit(F.uFlat, 6, flat); unit(F.uCrease, 4, crease); gl.uniform1f(F.uStep, k); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.useProgram(M.mesh.pr); setUniforms(F); gl.viewport(0, 0, w, h); gl.bindVertexArray(ptsVAO || (ptsVAO = gl.createVertexArray()));
  unit(F.uDeep, 7, o.deep);
  step(o.dim, 0, null, null); step(out.fb, 1, o.tex, o.crease);
  if(+st.p.lens > .001){   // read back from the points buffer into the flat one, and copied over (the flat one's own depth stays out of it)
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.dim); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
    step(o.dim, 2, out.tex, null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.dim); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, out.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.dim); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.crease, 0);
  }
  for(const u of [4, 6, 7]) unit(null, u, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.deep, 0); gl.enable(gl.DEPTH_TEST);
}
// after the points: smaller and smaller copies of the picture, which the glow is read from
function meshDone(out){
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, null, 0); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  gl.bindTexture(gl.TEXTURE_2D, out.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, null);
}
