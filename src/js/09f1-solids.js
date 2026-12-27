/* ============================================================================
   Solid strips for point visualizers: real geometry, with depth and light, drawn
   under the points in the same buffer (09f-points.js). A scene with a `mesh` field
   ({count: p => strips, rows, cols}) defines, in its glsl,
     vec3 meshAt(int strip, vec2 uv, float count)   (MESH_VS: uv.x along the strip,
       uv.y round it; returns x, y in scene units and how near it is, up to about 3)
     vec4 meshShade()                               (MESH_FS: its colour, premultiplied)
   Its points set gPtZ, how near each one is, and hide behind the strips; they add
   light and never cover the background.
   ========================================================================== */
const MESH_VS_MAIN = `
uniform vec2 uMeshGrid; uniform float uMeshN;
void main(){
  T = uPhase*TAU; int c = int(uMeshGrid.y); vec2 uv = vec2(float(gl_VertexID/c)/(uMeshGrid.x - 1.), float(gl_VertexID % c)/(uMeshGrid.y - 1.));
  vec3 q = meshAt(gl_InstanceID, uv, uMeshN);
  gl_Position = vec4((q.xy*uZoom - uShift)*vec2(uRes.y/uRes.x, 1.), ptDepth(q.z), 1.);
}`;
const MESH_FS_MAIN = `\nvoid main(){ T = uPhase*TAU; fragColor = meshShade(); }`;
function meshStart(id, uni){
  const g = SCENES[id].glsl, vsrc = pointsPrelude() + uni + '\n#define POINTS_VS\n#define MESH_VS\n' + g + MESH_VS_MAIN, fsrc = PRELUDE + uni + '\n#define MESH_FS\n' + g + MESH_FS_MAIN;
  return Object.assign({vsrc, fsrc}, beginProgram(vsrc, fsrc));
}
// the grid every strip is made from: rows × cols corners, two triangles a square
function meshIndices(rows, cols){
  const out = new Uint16Array((rows - 1)*(cols - 1)*6); let k = 0;
  for(let r = 0; r < rows - 1; r++) for(let c = 0; c < cols - 1; c++){ const a = r*cols + c, b = a + cols; out.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  return out;
}
const MESH_VAO = {}, SOLID_FB = [];
function meshVAO(rows, cols){
  const key = rows + 'x' + cols; if(MESH_VAO[key]) return MESH_VAO[key];
  const vao = gl.createVertexArray(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshIndices(rows, cols), gl.STATIC_DRAW); gl.bindVertexArray(null);
  return MESH_VAO[key] = vao;
}
// a buffer with depth and, where the card can, four samples a pixel for smooth edges; a few sizes are kept
function solidBuffer(w, h, float){
  let i = SOLID_FB.findIndex(o => o.w === w && o.h === h && o.float === float), o;
  if(i >= 0){ o = SOLID_FB.splice(i, 1)[0]; SOLID_FB.push(o); return o.fb; }
  const fmt = float ? gl.RGBA16F : gl.RGBA8, most = f => Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || []));
  const n = Math.min(4, most(fmt), most(gl.DEPTH_COMPONENT24));
  o = {w, h, float, fb: gl.createFramebuffer(), col: gl.createRenderbuffer(), dep: gl.createRenderbuffer()};
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
  for(const samples of [n, 0]){
    for(const [rb, f, at] of [[o.col, fmt, gl.COLOR_ATTACHMENT0], [o.dep, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]){
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) break;
  }
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  SOLID_FB.push(o);
  while(SOLID_FB.length > 3){ const d = SOLID_FB.shift(); gl.deleteFramebuffer(d.fb); gl.deleteRenderbuffer(d.col); gl.deleteRenderbuffer(d.dep); }
  return o.fb;
}
// the strips, into the buffer now bound
function meshDraw(M, st, sc, setUniforms){
  const L = M.loc, {rows, cols} = sc.mesh, n = Math.max(1, Math.round(sc.mesh.count(st.p)) || 1);
  gl.useProgram(M.pr); setUniforms(L);
  if(L.uMeshGrid) gl.uniform2f(L.uMeshGrid, rows, cols); if(L.uMeshN) gl.uniform1f(L.uMeshN, n);
  gl.bindVertexArray(meshVAO(rows, cols));
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  gl.drawElementsInstanced(gl.TRIANGLES, (rows - 1)*(cols - 1)*6, gl.UNSIGNED_SHORT, 0, n);
}
