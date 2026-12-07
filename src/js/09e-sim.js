/* ============================================================================
   Simulation visualizers (#76): looks that carry state from frame to frame
   (reaction-diffusion), made to loop seamlessly. The simulation runs a head
   start (warm), then K steps per loop. The last F steps of each loop blend into
   a second run that started F steps before the loop's start and so ends on it:

     run A: S1 + a steps   (a = phase·K; S1 = the state after warm + F steps)
     run B: S0 + b steps   (S0 = after warm steps; b = a − (K − F), so B ends on S1)
     shown: mix(A, B, w(b/F)) in the last F steps, A before them

   At the end of the loop B has reached S1, which is where A starts again. The
   picture is a function of the phase, so exports, scrubbing and layers work;
   going back re-runs from S1 (bounded per frame while live, exact in exports).
   A scene with a `sim` field gives its glsl a simStep(cell), a simSeed(cell)
   and an image(p) that reads the state (uSimA, uSimB, uSimMix).
   ========================================================================== */
// simTex: a state texture read with smooth (bilinear) filtering done here, wrapping round, so 32-bit float
// state doesn't need float filtering support
const SIM_LIB = `
uniform sampler2D uSimA, uSimB;
uniform float uSimMix, uSimInit;
uniform vec2 uSimSize;
vec4 simTex(sampler2D t, vec2 uv){
  ivec2 n = ivec2(uSimSize); vec2 x = uv*uSimSize - .5, f = fract(x); ivec2 c = ivec2(floor(x));
  #define SIMAT(o) texelFetch(t, ((c + o) % n + n) % n, 0)
  return mix(mix(SIMAT(ivec2(0, 0)), SIMAT(ivec2(1, 0)), f.x), mix(SIMAT(ivec2(0, 1)), SIMAT(ivec2(1, 1)), f.x), f.y);
  #undef SIMAT
}
`;
const SIM_MAIN = `
void main(){ T = uPhase*TAU; ivec2 c = ivec2(gl_FragCoord.xy); fragColor = uSimInit > .5 ? simSeed(c) : simStep(c); }
`;
// steps per loop, steps in the closing blend, head start; from the loop length and the scene's speed controls
function simCounts(st){
  const p = st.p, K = Math.max(8, Math.min(20000, Math.round((+st.g.loop || 12)*(+p.speed || 60))));
  return {K, F: Math.max(1, Math.min(K - 1, Math.round(K*(+p.xfade || .25)))), warm: Math.max(0, Math.round(+p.warm || 0))};
}
// which step each run should be at for a phase, and how much of B shows
function simPlan(ph, K, F){
  const a = Math.min(K - 1, Math.max(0, Math.floor((ph - Math.floor(ph))*K))), b = a - (K - F);
  if(b < 0) return {a, b: -1, mix: 0};
  const x = b/F;
  return {a, b, mix: x*x*(3 - 2*x)};
}
// the grid: cells across the frame's height, its width following the frame's shape
function simGrid(st, w, h){ const gh = Math.max(16, Math.round(+st.p.grid || 256)); return [Math.max(16, Math.round(gh*w/Math.max(1, h))), gh]; }
// what restarts the simulation: the controls it reads (not the colour ones), the seed, the loop and the grid
function simKey(st, gw, gh){ const sim = SCENES[st.scene].sim; return JSON.stringify([st.scene, sim.keys.map(k => st.p[k]), st.g.seed, st.g.loop, gw, gh]); }

const simProgs = {};
function simProgram(id){
  if(simProgs[id]) return simProgs[id];
  const sc = SCENES[id], uni = sc.params.map(p => `uniform float u_${p[0]};`).join('\n');
  return simProgs[id] = quadProgram(PRELUDE + uni + SIM_LIB + '\n' + sc.glsl + SIM_MAIN, sc.params.map(p => 'u_' + p[0]).concat(['uSimA', 'uSimSize', 'uSimInit', 'uSeed', 'uPhase']));
}
const SIMS = [];      // live simulations, the most recently drawn first
const SIM_MAX = 8;    // enough for a visualizer's six presets in Overview plus the main view
function simFree(s){ for(const set of [s.A, s.B, s.snap]) for(const f of set){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); } }
function simFor(st, gw, gh){
  const key = simKey(st, gw, gh);
  let k = SIMS.findIndex(x => x.st === st), s = k >= 0 ? SIMS[k] : null;
  if(s && s.key !== key){ simFree(s); SIMS.splice(k, 1); s = null; }
  if(s){ if(k > 0){ SIMS.splice(k, 1); SIMS.unshift(s); } return s; }
  s = {st, key, w: gw, h: gh, A: [], B: [], snap: [], done: -1, a: 0, ac: 0, b: -1, bc: 0};
  for(const set of [s.A, s.B, s.snap]){
    simFBSet(set, gw, gh);
  }
  SIMS.unshift(s);
  while(SIMS.length > SIM_MAX) simFree(SIMS.pop());
  return s;
}
/* A pair of state buffers. 32-bit float where the page can draw into float buffers: storing to 16-bit
   floats rounds toward zero on many GPUs, and that steady loss kills the finer patterns (dividing cells,
   worms) that survive in full precision. Then 16-bit, then 8-bit (where the simulation can't work well). */
let simFloat32 = null;
function simFBSet(arr, w, h){
  if(simFloat32 === null) simFloat32 = fbHalfFloat();
  if(!simFloat32){ ensureFBSet(arr, 2, w, h); return; }
  for(let i = 0; i < 2; i++){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    arr.push({fb, tex, w, h});
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE){   // no 32-bit float target here: the shared buffers instead
      for(const f of arr){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); }
      arr.length = 0; simFloat32 = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      ensureFBSet(arr, 2, w, h); break;
    }
  }
  gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// one pass: seed (src null) or step, from set[cur] into the other buffer of the set; returns the new current index
function simPass(s, P, set, cur, init){
  gl.bindFramebuffer(gl.FRAMEBUFFER, set[1 - cur].fb);
  gl.uniform1f(P.loc.uSimInit, init ? 1 : 0);
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, init ? null : set[cur].tex);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  return 1 - cur;
}
function simCopy(from, to){
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
  gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
// bring a state's simulation to the phase; returns the textures to show and the blend (call before the scene's program is bound)
function simPrepare(st, ph){
  const [gw, gh] = simGrid(st, viewW(), viewH()), s = simFor(st, gw, gh), P = simProgram(st.scene), {K, F, warm} = simCounts(st);
  const keepFB = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  let budget = recording || VIEW ? Infinity : 400;   // live: at most this many steps a frame (it catches up over frames); exports and stills: exact
  gl.useProgram(P.pr); bindQuad(); gl.viewport(0, 0, gw, gh);
  for(const p of SCENES[st.scene].params) if(P.loc['u_' + p[0]]) gl.uniform1f(P.loc['u_' + p[0]], +st.p[p[0]]);   // the controls as set (motion would restart it)
  gl.uniform2f(P.loc.uSimSize, gw, gh); gl.uniform1f(P.loc.uSeed, +st.g.seed || 0); gl.uniform1f(P.loc.uPhase, 0); gl.uniform1i(P.loc.uSimA, 6);
  // the head start: seed, warm steps (keep S0), F more (keep S1); A then starts from S1
  if(s.done < 0){ s.ac = simPass(s, P, s.A, 0, true); s.done = 0; }
  while(s.done < warm + F && budget > 0){
    s.ac = simPass(s, P, s.A, s.ac, false); s.done++; budget--;
    if(s.done === warm) simCopy(s.A[s.ac], s.snap[0]);
    if(s.done === warm + F){ simCopy(s.A[s.ac], s.snap[1]); s.a = 0; s.b = -1; }
  }
  let out;
  if(s.done < warm + F){ out = {a: s.A[s.ac].tex, b: s.A[s.ac].tex, mix: 0, ready: false}; }   // still warming: show how far it's got
  else {
    const pl = simPlan(ph, K, F);
    if(pl.a < s.a){ simCopy(s.snap[1], s.A[s.ac]); s.a = 0; }   // back to the loop's start (or scrubbed back): from S1
    while(s.a < pl.a && budget > 0){ s.ac = simPass(s, P, s.A, s.ac, false); s.a++; budget--; }
    if(pl.b >= 0){
      if(s.b < 0 || pl.b < s.b){ simCopy(s.snap[0], s.B[s.bc]); s.b = 0; }
      while(s.b < pl.b && budget > 0){ s.bc = simPass(s, P, s.B, s.bc, false); s.b++; budget--; }
    } else s.b = -1;
    out = {a: s.A[s.ac].tex, b: pl.b >= 0 ? s.B[s.bc].tex : s.A[s.ac].tex, mix: pl.b >= 0 ? pl.mix : 0, ready: s.a === pl.a && (pl.b < 0 || s.b === pl.b)};
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, keepFB);
  if(!out.ready) requestDraw();   // keep drawing until it has caught up, even while paused
  out.w = gw; out.h = gh;
  return out;
}
