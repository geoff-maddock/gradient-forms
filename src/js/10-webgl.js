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
let quad = null;
let glLost = false;   // true between webglcontextlost and webglcontextrestored (see 12b-context.js)
const glReady = ()=> !!gl && !glLost;
const progCache = {};
function initGLResources(){
  quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
}
if(gl) initGLResources();

function buildSource(id){
  const sc = SCENES[id];
  const uni = sc.params.map(p=>`uniform float u_${p[0]};`).join('\n') + (sc.text ? TEXT_LIB : '');
  if(sc.kind==='2d') return PRELUDE + uni + '\n' + sc.glsl + MAIN2D;
  return PRELUDE + uni + `\n#define MAX_STEPS ${sc.steps}\n#define STEP ${sc.step.toFixed(3)}\n` + sc.glsl + MAIN3D;
}
