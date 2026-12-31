/* ============================================================================
   WebGL
   ========================================================================== */
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', {preserveDrawingBuffer:true, antialias:false});
const errBox = document.getElementById('err');
// without WebGL2 nothing can be drawn, but the panel, presets and links still load
if(!gl){ errBox.style.display='block'; errBox.textContent='WebGL2 is not available in this browser, so nothing can be drawn. Presets, settings and links still work. Try a current version of Chrome, Edge, Firefox or Safari, and check that hardware acceleration is on.'; }
const VS = `#version 300 es
in vec2 pos; void main(){ gl_Position = vec4(pos,0.,1.); }`;
let quad = null, quadVAO = null;
let glLost = false;   // true between webglcontextlost and webglcontextrestored (see 12b-context.js)
const glReady = ()=> !!gl && !glLost;
const progCache = {};
// one triangle covering the screen; every pass draws it, so its vertex setup lives in a VAO
function initGLResources(){
  quad = gl.createBuffer();
  quadVAO = gl.createVertexArray();
  gl.bindVertexArray(quadVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
const bindQuad = ()=> gl.bindVertexArray(quadVAO);
if(gl) initGLResources();

// the image cut-out's picture (unit 3): its size in pixels, and whether it's loaded (1), decoding (-1) or absent (0: the stand-in)
const IMAGE_LIB = '\nuniform sampler2D uImg;\nuniform vec2 uImgSize;\nuniform float uImgOn;\n';
function buildSource(id){
  const sc = SCENES[id];
  const uni = sc.params.map(p=>`uniform float u_${p[0]};`).join('\n') + (sc.text && !sc.list ? TEXT_LIB : '') + (sc.image ? IMAGE_LIB : '') + (sc.sim ? SIM_LIB : '') + (sc.points ? POINTS_LIB : '');
  if(sc.kind==='2d') return PRELUDE + uni + '\n' + sc.glsl + MAIN2D;
  if(sc.kind==='fx') return PRELUDE + uni + FX_LIB + '\n' + (sc.keeps ? KEEP_LIB : '') + sc.glsl + (sc.keeps ? KEEP_MAIN : MAIN2D);   // effect layers (05b-effects.js) read the stack below
  return PRELUDE + uni + `\n#define MAX_STEPS ${sc.steps}\n#define STEP ${sc.step.toFixed(3)}\n` + sc.glsl + MAIN3D;
}
