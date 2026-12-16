/* ============================================================================
   Simulation visualizers (#76): looks that carry state from frame to frame
   (reaction-diffusion, slime mould), made to loop seamlessly. The simulation
   runs a head start (warm), then K steps per loop. The last F steps of each
   loop blend into a second run that started F steps before the loop's start
   and so ends on it:

     run A: S1 + a steps   (a = phase·K; S1 = the state after warm + F steps)
     run B: S0 + b steps   (S0 = after warm steps; b = a − (K − F), so B ends on S1)
     shown: mix(A, B, w(b/F)) in the last F steps, A before them

   At the end of the loop B has reached S1, which is where A starts again. The
   picture is a function of the phase, so exports, scrubbing and layers work;
   going back re-runs from S1 (bounded per frame while live, exact in exports).
   Random numbers follow the absolute step number, so a rerun repeats exactly.

   A scene's `sim` field says which controls restart it (keys) and which of
   those the page reads rather than the shader (cpu). Its glsl gives an
   image(p) that reads the state (uSimA, uSimB, uSimMix) and either
     cells:  simSeed(cell), simStep(cell): one grid, stepped in place
     agents: agentSeed(i), agentStep(i): agents (x, y, heading) that read the
             trail (uSimB) and move; trailStep(cell): the trail spreads and
             fades; agentDeposit(dir): what each agent adds where it lands
   ========================================================================== */
// simTex: a state texture read with smooth (bilinear) filtering done here, wrapping round, so 32-bit float
// state doesn't need float filtering support
const SIM_LIB = `
precision highp sampler2D;
uniform sampler2D uSimA, uSimB;
uniform float uSimMix, uSimInit, uSimStep;
uniform vec2 uSimSize;
vec4 simTex(sampler2D t, vec2 uv){
  ivec2 n = ivec2(uSimSize); vec2 x = uv*uSimSize - .5, f = fract(x); ivec2 c = ivec2(floor(x));
  #define SIMAT(o) texelFetch(t, ((c + o) % n + n) % n, 0)
  return mix(mix(SIMAT(ivec2(0, 0)), SIMAT(ivec2(1, 0)), f.x), mix(SIMAT(ivec2(0, 1)), SIMAT(ivec2(1, 1)), f.x), f.y);
  #undef SIMAT
}
`;
// each pass's main(); a pass either seeds (uSimInit) or steps
const SIM_MAINS = {
  cells: `
void main(){ T = uPhase*TAU; ivec2 c = ivec2(gl_FragCoord.xy); fragColor = uSimInit > .5 ? simSeed(c) : simStep(c); }
`,
  agent: `
void main(){ T = uPhase*TAU; ivec2 c = ivec2(gl_FragCoord.xy); fragColor = uSimInit > .5 ? agentSeed(c) : agentStep(c); }
`,
  trail: `
void main(){ T = uPhase*TAU; ivec2 c = ivec2(gl_FragCoord.xy); fragColor = uSimInit > .5 ? vec4(0.) : trailStep(c); }
`,
  deposit: `
in vec2 vDir;
void main(){ fragColor = agentDeposit(vDir); }
`,
};
// the deposit pass draws one point per agent, where it now is (its cell); no vertex buffer: the agent comes from the vertex's number
const SIM_DEPOSIT_VS = `#version 300 es
uniform highp sampler2D uSimA;
uniform highp vec2 uSimSize, uSimAgents;
out vec2 vDir;
void main(){
  int n = int(uSimAgents.x);
  vec4 ag = texelFetch(uSimA, ivec2(gl_VertexID % n, gl_VertexID / n), 0);
  vDir = vec2(cos(ag.z), sin(ag.z));
  gl_Position = vec4((floor(ag.xy) + .5)/uSimSize*2. - 1., 0., 1.);
  gl_PointSize = 1.;
}`;
const SIM_UNIFORMS = ['uSimA', 'uSimB', 'uSimSize', 'uSimAgents', 'uSimInit', 'uSimStep', 'uSeed', 'uPhase'];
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
// agents live in a square texture, one per texel: its side, for the count asked for (in thousands)
function simAgentSide(st){ return Math.max(8, Math.min(1024, Math.ceil(Math.sqrt(Math.max(1, +st.p.agents || 64)*1000)))); }
// the buffers a state is made of: the grid; or the agents, then their trail (drawn into with blending, so it may need another format)
function simLayers(st, gw, gh){
  if(!SCENES[st.scene].sim.agents) return [{w: gw, h: gh, kind: 'state'}];
  const n = simAgentSide(st);
  return [{w: n, h: n, kind: 'state'}, {w: gw, h: gh, kind: 'blend'}];
}
// steps a frame while live (it catches up over frames); an agent step is three passes
const simBudget = sc => sc.sim.agents ? 150 : 400;
// and all of them together: cell updates a frame (tick resets it), so Overview's tiles share one frame's work
// instead of each taking a full share; a simulation out of budget waits for the next frame
const SIM_FRAME_WORK = 6e7;
let simWork = SIM_FRAME_WORK;
const simStepCost = s => s.w*s.h + (s.agents ? 2*s.layers[0].w*s.layers[0].h : 0);   // the grid, plus each agent's move and deposit

/* The passes' programs. They compile in the background with the scene's own program (12-render.js:
   startProgram starts them, pollPrograms waits for all of them, finishProgram collects them), so the
   page doesn't freeze on a first visit; simPrograms compiles right away only if that hasn't happened. */
const simProgs = {};
const simPasses = sc => sc.sim.agents ? ['agent', 'trail', 'deposit'] : ['cells'];
const simShaders = (sc, pass) => [pass === 'deposit' ? SIM_DEPOSIT_VS : VS, PRELUDE + sc.params.map(p => `uniform float u_${p[0]};`).join('\n') + SIM_LIB + '\n' + sc.glsl + '\n' + SIM_MAINS[pass]];
const simNames = sc => sc.params.map(p => 'u_' + p[0]).concat(SIM_UNIFORMS);
function simPrograms(id){
  if(simProgs[id]) return simProgs[id];
  const sc = SCENES[id], P = {};
  for(const pass of simPasses(sc)){ const [vs, fs] = simShaders(sc, pass); P[pass] = quadProgram(fs, simNames(sc), vs); }
  return simProgs[id] = P;
}
// start compiling a scene's passes without waiting for the driver
function simStart(id){
  const sc = SCENES[id];
  return simPasses(sc).map(pass => {
    const [vsrc, fsrc] = simShaders(sc, pass);
    return Object.assign({pass, vsrc, fsrc}, beginProgram(vsrc, fsrc));
  });
}
const simCompiled = (list, ext) => list.every(q => gl.getProgramParameter(q.pr, ext.COMPLETION_STATUS_KHR));
// collect them: '' once simProgs holds them, else the compile error
function simFinish(id, list){
  const sc = SCENES[id], P = {};
  let err = '';
  for(const q of list){
    if(!err && !gl.getProgramParameter(q.pr, gl.LINK_STATUS)) err = (!gl.getShaderParameter(q.fs, gl.COMPILE_STATUS) ? shaderError(q.fs, q.fsrc) : !gl.getShaderParameter(q.vs, gl.COMPILE_STATUS) ? shaderError(q.vs, q.vsrc) : new Error(gl.getProgramInfoLog(q.pr))).message;
    gl.detachShader(q.pr, q.vs); gl.detachShader(q.pr, q.fs); gl.deleteShader(q.vs); gl.deleteShader(q.fs);
    const loc = {}; for(const n of simNames(sc)) loc[n] = gl.getUniformLocation(q.pr, n);
    P[q.pass] = {pr: q.pr, loc};
  }
  if(err){ for(const q of list) gl.deleteProgram(q.pr); return err; }
  simProgs[id] = P;
  return '';
}
let simVAO = null;   // an empty vertex array for the deposit pass (the quad's would be read past its three vertices)
const SIMS = [];      // live simulations, the most recently drawn first
let simExact = false;     // set while saving a PNG: step all the way to the frame, however long it takes (exports do too)
let simWaiting = false;   // set when a simulation drawn since it was cleared hadn't caught up (stills wait for it)
const SIM_MAX = 8;    // enough for a visualizer's six presets in Overview plus the main view
/* State buffers. 32-bit float where the page can draw into float buffers: storing to 16-bit floats rounds
   toward zero on many GPUs, and that steady loss kills the finer patterns (dividing cells, worms) that
   survive in full precision. A trail is drawn into with blending, which 32-bit floats only allow with
   EXT_float_blend; otherwise 16-bit (it fades every step anyway). 8-bit where there's nothing better
   (the simulations can't work well there). */
let simFmt = null;
function simFormats(){
  if(!simFmt){
    const f = fbHalfFloat(), F32 = [gl.RGBA32F, gl.FLOAT], F16 = [gl.RGBA16F, gl.HALF_FLOAT], U8 = [gl.RGBA8, gl.UNSIGNED_BYTE];
    simFmt = {state: f ? F32 : U8, blend: f && gl.getExtension('EXT_float_blend') ? F32 : f ? F16 : U8};
  }
  return simFmt;
}
function simBuffer(w, h, kind){
  const F = simFormats();
  for(;;){
    const [ifmt, type] = F[kind], tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, gl.RGBA, type, null);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = ifmt === gl.RGBA8 || gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if(ok) return {fb, tex, w, h};
    gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
    F[kind] = ifmt === gl.RGBA32F ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];   // the next best this page can draw into
  }
}
// a run: two buffers per layer, all flipping together each step; a snapshot: one per layer
const simRun = layers => ({bufs: layers.map(L => [simBuffer(L.w, L.h, L.kind), simBuffer(L.w, L.h, L.kind)]), cur: 0});
const simSnap = layers => layers.map(L => simBuffer(L.w, L.h, L.kind));
function simFree(s){ for(const f of [...s.A.bufs.flat(), ...s.B.bufs.flat(), ...s.snap.flat()]){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); } }
function simDrop(st){ const k = SIMS.findIndex(x => x.st === st); if(k >= 0){ simFree(SIMS[k]); SIMS.splice(k, 1); } }   // done with a still: free its buffers now
function simFor(st, gw, gh){
  const key = simKey(st, gw, gh);
  let k = SIMS.findIndex(x => x.st === st), s = k >= 0 ? SIMS[k] : null;
  if(s && s.key !== key){ simFree(s); SIMS.splice(k, 1); s = null; }
  if(s){ if(k > 0){ SIMS.splice(k, 1); SIMS.unshift(s); } return s; }
  const layers = simLayers(st, gw, gh);
  s = {st, key, w: gw, h: gh, layers, agents: layers.length > 1, A: simRun(layers), B: simRun(layers), snap: [simSnap(layers), simSnap(layers)], done: -1, a: 0, b: -1};
  SIMS.unshift(s);
  while(SIMS.length > SIM_MAX) simFree(SIMS.pop());
  return s;
}
function simCopy(from, to){
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
  gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}
const simSave = (run, snap) => run.bufs.forEach((b, l) => simCopy(b[run.cur], snap[l]));
const simLoad = (snap, run) => run.bufs.forEach((b, l) => simCopy(snap[l], b[run.cur]));
// bind exactly the textures a pass reads (units 6 and 7; null unbinds, so nothing it draws into is also read)
function simBind(t6, t7){ gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, t6); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t7); gl.activeTexture(gl.TEXTURE0); }
// one full-screen pass into a buffer
function simDraw(P, out, t6, t7, init, n){
  gl.useProgram(P.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h);
  gl.uniform1f(P.loc.uSimInit, init ? 1 : 0); gl.uniform1f(P.loc.uSimStep, n);
  simBind(t6, t7);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// seed (init) or advance a run by one step; n: the step's number from the seed (random numbers follow it)
function simAdvance(s, Ps, run, init, n){
  const c = run.cur, o = 1 - c;
  if(!s.agents){
    const g = run.bufs[0];
    simDraw(Ps.cells, g[o], init ? null : g[c].tex, null, init, n);
  } else {
    const [ag, tr] = run.bufs, N = s.layers[0].w*s.layers[0].h;
    simDraw(Ps.agent, ag[o], init ? null : ag[c].tex, init ? null : tr[c].tex, init, n);   // the agents sense the trail, turn and move
    simDraw(Ps.trail, tr[o], init ? null : tr[c].tex, null, init, n);                      // the trail spreads and fades
    if(!init){                                                                              // each agent adds to it where it now is
      gl.useProgram(Ps.deposit.pr); simBind(ag[o].tex, null);
      gl.bindVertexArray(simVAO || (simVAO = gl.createVertexArray()));
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.disable(gl.BLEND); bindQuad();
    }
  }
  run.cur = o;
}
// the controls as set (motion would restart it), the grid and agent sizes, the seed; for each of the scene's passes
function simUniforms(Ps, st, s){
  for(const P of Object.values(Ps)){
    gl.useProgram(P.pr);
    for(const p of SCENES[st.scene].params) if(P.loc['u_' + p[0]]) gl.uniform1f(P.loc['u_' + p[0]], +st.p[p[0]]);
    gl.uniform2f(P.loc.uSimSize, s.w, s.h); gl.uniform2f(P.loc.uSimAgents, s.layers[0].w, s.layers[0].h);
    gl.uniform1f(P.loc.uSeed, +st.g.seed || 0); gl.uniform1f(P.loc.uPhase, 0); gl.uniform1i(P.loc.uSimA, 6); gl.uniform1i(P.loc.uSimB, 7);
  }
}
// bring a state's simulation to the phase; returns the textures to show and the blend (call before the scene's program is bound)
function simPrepare(st, ph){
  // Allocating simulation buffers unbinds the current layer on first use and resize.
  const keepFB = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const sc = SCENES[st.scene], [gw, gh] = simGrid(st, viewW(), viewH()), s = simFor(st, gw, gh), Ps = simPrograms(st.scene), {K, F, warm} = simCounts(st);
  const shown = run => run.bufs[run.bufs.length - 1][run.cur].tex;   // the last layer is the one shown
  // live: at most this many steps a frame (it catches up over frames), half that for an Overview tile or a still, and only what's left of the frame's work; exports and PNGs: exact
  const exact = recording || simExact, cost = simStepCost(s);
  let budget = exact ? Infinity : Math.min(simBudget(sc)*(VIEW ? .5 : 1), Math.floor(simWork/cost));
  const allowed = budget;
  bindQuad(); simUniforms(Ps, st, s);
  // the head start: seed, warm steps (keep S0), F more (keep S1); A then starts from S1
  if(s.done < 0){ simAdvance(s, Ps, s.A, true, 0); s.done = 0; }
  while(s.done < warm + F && budget > 0){
    simAdvance(s, Ps, s.A, false, s.done); s.done++; budget--;
    if(s.done === warm) simSave(s.A, s.snap[0]);
    if(s.done === warm + F){ simSave(s.A, s.snap[1]); s.a = 0; s.b = -1; }
  }
  let out;
  if(s.done < warm + F){ out = {a: shown(s.A), b: shown(s.A), mix: 0, ready: false}; }   // still warming: show how far it's got
  else {
    const pl = simPlan(ph, K, F);
    if(pl.a < s.a){ simLoad(s.snap[1], s.A); s.a = 0; }   // back to the loop's start (or scrubbed back): from S1
    while(s.a < pl.a && budget > 0){ simAdvance(s, Ps, s.A, false, warm + F + s.a); s.a++; budget--; }
    if(pl.b >= 0){
      if(s.b < 0 || pl.b < s.b){ simLoad(s.snap[0], s.B); s.b = 0; }
      while(s.b < pl.b && budget > 0){ simAdvance(s, Ps, s.B, false, warm + s.b); s.b++; budget--; }   // B retraces the steps from S0 to S1 exactly
    } else s.b = -1;
    out = {a: shown(s.A), b: pl.b >= 0 ? shown(s.B) : shown(s.A), mix: pl.b >= 0 ? pl.mix : 0, ready: s.a === pl.a && (pl.b < 0 || s.b === pl.b)};
  }
  if(!exact) simWork = Math.max(0, simWork - (allowed - budget)*cost);
  simBind(null, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, keepFB);
  if(!out.ready){ simWaiting = true; requestDraw(); }   // keep drawing until it has caught up, even while paused
  out.w = gw; out.h = gh;
  return out;
}
