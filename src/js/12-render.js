function shaderError(s, src){
  const log = gl.getShaderInfoLog(s) || 'shader failed to compile';
  const lines = src.split('\n');
  const m = /ERROR: \d+:(\d+)/.exec(log);
  const ctx = m ? '\n\n' + lines.slice(Math.max(0,+m[1]-4), +m[1]+2).map((l,i)=>(Math.max(0,+m[1]-4)+i+1)+': '+l).join('\n') : '';
  return new Error(log + ctx);
}
// synchronous compile, for the small helper programs (compositor, matte, accumulation)
function compile(type, src){
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw shaderError(s, src);
  return s;
}
// a small fullscreen-triangle program (or another vertex shader's) with the named uniforms looked up
function quadProgram(fs, names, vs = VS){
  const pr = gl.createProgram();
  gl.attachShader(pr, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(pr, 0, 'pos'); gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  const loc = {}; for(const n of names) loc[n] = gl.getUniformLocation(pr, n);
  return {pr, loc};
}

/* Scene programs compile in the background. The first visit to a visualizer starts its compile
   and the last picture stays up (with a "Compiling shaders" badge) until it's ready, instead of
   the page freezing. With KHR_parallel_shader_compile the driver compiles on its own threads and
   we only ask whether it's done; without it, the result is collected a frame later, which still
   lets the badge show before the wait. */
let pscExt = gl ? gl.getExtension('KHR_parallel_shader_compile') : null;
const progPending = {}, progFailed = {}, progAside = {};   // aside: started, but its poster art did not come (dropArtPrograms)
let startsThisFrame = 0;
const startsPerFrame = ()=> pscExt ? 4 : 1;
// compile and link without asking how it went (that would wait for the compile)
function beginProgram(vsrc, fsrc){
  const vs = gl.createShader(gl.VERTEX_SHADER), fs = gl.createShader(gl.FRAGMENT_SHADER), pr = gl.createProgram();
  gl.shaderSource(vs, vsrc); gl.compileShader(vs);
  gl.shaderSource(fs, fsrc); gl.compileShader(fs);
  gl.attachShader(pr, vs); gl.attachShader(pr, fs);
  gl.bindAttribLocation(pr, 0, 'pos');
  gl.linkProgram(pr);
  return {pr, vs, fs};
}
function startProgram(id){
  if(progCache[id] || progPending[id] || progFailed[id] || startsThisFrame >= startsPerFrame()) return;
  if(!artHere(id)) askArt();   // fetched while it compiles (02t-posters.js)
  if(progAside[id]){ progPending[id] = progAside[id]; delete progAside[id]; return; }
  startsThisFrame++;
  const sc = SCENES[progScene(id)], src = programSource(id), {pr, vs, fs} = beginProgram(VS, src);
  progPending[id] = {pr, vs, fs, src, polls: 0, sim: sc.sim && !simProgs[id] ? simStart(id) : null,   // a simulation's passes compile alongside (09e-sim.js)
    pts: sc.points ? pointsStart(id) : null};                                                            // and a point visualizer's points pass (09f-points.js)
}
// a linked program's uniform locations, by name (arrays by their base name)
function activeLocs(pr){
  const loc = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for(let i = 0; i < n; i++){ const info = gl.getActiveUniform(pr, i); loc[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(pr, info.name); }
  return loc;
}
// collect a pending program (waits for the driver if it isn't done yet)
function finishProgram(id){
  const P = progPending[id]; if(!P || !artHere(id)) return;
  delete progPending[id];
  if(!gl.getProgramParameter(P.pr, gl.LINK_STATUS)){
    const err = !gl.getShaderParameter(P.fs, gl.COMPILE_STATUS) ? shaderError(P.fs, P.src)
      : !gl.getShaderParameter(P.vs, gl.COMPILE_STATUS) ? shaderError(P.vs, VS) : new Error(gl.getProgramInfoLog(P.pr));
    progFailed[id] = err.message;
    return;
  }
  const loc = activeLocs(P.pr);
  for(const n of Object.keys(loc)) if(n.endsWith('_')) loc[n.slice(0, -1)] = loc[n];   // a steered slider, set under its own name (09o-steer.js)
  gl.detachShader(P.pr, P.vs); gl.detachShader(P.pr, P.fs); gl.deleteShader(P.vs); gl.deleteShader(P.fs);
  const simErr = P.sim ? simFinish(id, P.sim) : '';
  const pts = P.pts && !simErr ? pointsFinish(P.pts) : null;
  const err = simErr || (pts && pts.err) || '';
  if(err){ progFailed[id] = err; gl.deleteProgram(P.pr); return; }
  progCache[id] = {pr: P.pr, loc, pts};
}
// forms whose poster art didn't come: failed for now ('' lets them start again). What was compiling is set aside for the next try, not deleted:
// the driver may still be at work on it, and the next try would have to compile it again
let artWhy = '';
function dropArtPrograms(why){
  for(const id of Object.keys(progPending)) if(!artHere(id)){ progAside[id] = progPending[id]; delete progPending[id]; }
  if(artWhy) for(const id of Object.keys(progFailed)) if(progFailed[id] === artWhy) delete progFailed[id];   // also when the art came after all, too late
  artWhy = why;
  if(why) for(const id of Object.keys(SCENES)) if(!artHere(id)) progFailed[id] = why;
}
function pollPrograms(){
  for(const id of Object.keys(progPending)){
    const P = progPending[id]; P.polls++;
    if(pscExt ? gl.getProgramParameter(P.pr, pscExt.COMPLETION_STATUS_KHR) && (!P.sim || simCompiled(P.sim, pscExt)) && (!P.pts || [P.pts, P.pts.mesh, P.pts.mesh?.mesh].every(q => !q || gl.getProgramParameter(q.pr, pscExt.COMPLETION_STATUS_KHR))) : P.polls > 1) finishProgram(id);
  }
}
// 'ready' | 'pending' | 'failed', starting a compile when there is none yet
function programState(id){
  if(progCache[id]) return 'ready';
  if(progFailed[id]) return 'failed';
  startProgram(id);
  return 'pending';
}
// the ready program, or null while it compiles; throws the compile error of a failed one
function getProgram(id){
  const st = programState(id);
  if(st === 'failed') throw new Error(progFailed[id]);
  return st === 'ready' ? progCache[id] : null;
}
// exports and PNGs: compile right now, waiting if needed
function finishProgramsNow(ids){ for(const id of ids){ if(!progCache[id] && !progFailed[id]){ startsThisFrame = 0; startProgram(id); finishProgram(id); } } }
async function waitForPrograms(ids){
  const deadline=performance.now()+180000;   // through Direct3D on Windows the biggest shaders take most of a minute
  for(;;){
    if(performance.now()>deadline) throw new Error('Shader compilation timed out. Try fewer layers.');
    startsThisFrame = 0;
    if(exportJob?.cancel || !glReady()) return;
    ids.forEach(programState); pollPrograms();
    if(ids.every(id => progCache[id] || progFailed[id])) return;
    await new Promise(r=>setTimeout(r, 30));
  }
}
let drawPending = false;   // set when a frame was skipped because a shader is still compiling
// true when every listed scene can draw now (failed ones draw nothing and show their error)
function scenesReady(ids){
  let ok = true;
  for(const id of ids) if(programState(id) === 'pending') ok = false;
  if(!ok) drawPending = true;
  return ok;
}

function resize(){
  if(recording) return;
  const stage = document.getElementById('stage');
  const pad = liveOn ? 0 : 32, W = stage.clientWidth - pad, H = stage.clientHeight - pad;   // clean output has no margin
  const ar = S.aspect;
  let w = W, h = W/ar; if(h > H){ h = H; w = H*ar; }
  w = Math.max(50, Math.floor(w)); h = Math.max(50, Math.floor(h));
  for(const id of ['guides']){
    const el=document.getElementById(id);
    el.style.width=w+'px'; el.style.height=h+'px';
  }
  canvas.style.width = w+'px'; canvas.style.height = h+'px';
  const base = Math.min(window.devicePixelRatio||1, 2), dpr = base * renderScale() * outScale(w, h, base);   // an open output window renders at its own size
  canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
  requestDraw();   // setting the size clears the canvas, even when it is unchanged
  syncFocal();
}
// VIEW: draw into the bottom-left w×h corner of the target instead of all of it (used by Overview tiles)
let VIEW = null;
const viewW = ()=> VIEW ? VIEW[0] : canvas.width, viewH = ()=> VIEW ? VIEW[1] : canvas.height;

let grainOverride = null;
let FX_SRC = null;   // the stack below an effect layer, set by drawStack while it draws that layer
let FX_PREV = null, FX_WAS = null, FX_THEN = null, FX_STUCK = [0, 0], FX_DT = 0;   // a feedback effect's own last frame and the seconds since it (09-layers.js)
let LAYER_LOOP = 0;   // the loop length of the layer being drawn (set by drawStack; 0 = the main loop)
// real seconds per loop of what's being drawn: exports may play faster than the live view
function loopSecondsNow(){
  const sp = recording && typeof EXP !== 'undefined' ? (+(EXP.format === 'gif' ? EXP.gifSpeed : EXP.speed) || 1) : 1;
  return (LAYER_LOOP || masterLoop())/sp;
}
/* Strobe's kick from live audio, gated to the photosensitivity cap: a beat hit only passes when the
   last one that passed is at least 1/cap seconds old. Silent in exports, so loops stay seamless, unless they bake an audio file. */
const KICK = {hit: -1, pass: -1e9};
function strobeKick(ep){
  const minGap = +ep.safe > .5 ? 1/Math.max(.5, +ep.cap) : 0;
  if(recording?.kick) return {on: 1, age: recording.kick(minGap, recording.audioTime)};   // an export with a file's motion baked in
  if(!audioActive() || recording) return {on: 0, age: 1e3};
  if(AUDIO.lastHit !== KICK.hit){
    KICK.hit = AUDIO.lastHit;
    if(AUDIO.lastHit - KICK.pass >= minGap*1000) KICK.pass = AUDIO.lastHit;
  }
  return {on: 1, age: (performance.now() - KICK.pass)/1000};
}
// how many beats live audio has hit so far, for scenes that cut on kicks (-1: no audio, or an export without it, so loops stay seamless)
function kickCount(){ return recording ? recording.kicks ?? -1 : audioActive() ? AUDIO.hits : -1; }
// and how many seconds ago the last one was
function kickAge(){ return recording ? recording.kick ? recording.kick(0, recording.audioTime) : 1e3 : audioActive() ? (performance.now() - AUDIO.lastHit)/1000 : 1e3; }
// and the last four, the newest first (1000: not that many yet)
function kickAges(){
  if(recording) return [0, 1, 2, 3].map(i => recording.kick ? recording.kick(0, recording.audioTime, i) : 1e3);
  return [0, 1, 2, 3].map(i => audioActive() && AUDIO.lately[i] !== undefined ? (performance.now() - AUDIO.lately[i])/1000 : 1e3);
}
let phase = 0, playing = true, lastNow = performance.now(), recording = null;
// DRAW_BOX: only this part of the target needs drawing, [x, y, width, height] (09-layers.js). It goes round a scene's own
// draw and its transparency merge, never round the passes that feed them (simulations, points, mip levels).
let DRAW_BOX = null;
function drawBoxed(){
  if(DRAW_BOX){ gl.enable(gl.SCISSOR_TEST); gl.scissor(...DRAW_BOX); }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if(DRAW_BOX) gl.disable(gl.SCISSOR_TEST);
}
// st: the state to draw (a layer, an Overview tile or the current look); nothing here reads the global S
// Audition just one figure. Keep the same sample for its body and both arms.
let testBeat=null;
function previewBeat(st){
  if(recording) return;
  testBeat={st,start:null,value:1};
  requestDraw();
}
function stepTestBeat(now){
  if(!testBeat) return;
  testBeat.start ??= now;
  const age=(now-testBeat.start)/1000;
  if(age>=1) testBeat=null;
  else testBeat.value=Math.exp(-7*age);
  requestDraw(); // also repaint the resting pose when playback is paused
}
function figurePulse(st){
  const live=Math.min(1,audioWave('aOnset'));   // a figure's strike has no pose past its full one
  return !recording && !simExact && testBeat?.st===st ? Math.max(live,testBeat.value) : live;
}

// Evaluate the parent at the same loop phase as its arms, including audio
// modulation. Never overwrite the independent pose stored on the arm.
function shoulderPose(parent, ph){
  const m=motionOffsets(parent,ph);
  const p=motionApply(keyed(parent,'p'),SCENES.boneOracle.params,m.p);
  const g=motionApply(keyed(parent,'g'),GLOBAL,m.g,true);
  return {posX:g.posX || 0,posY:g.posY || 0,zoom:g.zoom*p.size,height:p.height/p.size,breath:p.breath/p.size,lift:p.hover*Math.sin(ph*2*Math.PI)/p.size,hit:p.hit};
}
function drawSceneRaw(st, ph, now, matte, single, parent, wingLift=0){
  let P;
  try { P = getProgram(STEER?.prog || st.scene); }
  catch(e){ if(recording) throw e; errBox.style.display='block'; errBox.textContent = e.message; return; }
  if(!P){ drawPending = true; return; }
  errBox.style.display='none';
  const sim = SCENES[st.scene].sim ? simPrepare(st, ph) : null;   // a simulation runs its own passes first (09e-sim.js)
  const sc = SCENES[st.scene], M = motionOffsets(st, ph), g = motionApply(keyed(st, 'g'), GLOBAL, M.g, true), ep = motionApply(keyed(st, 'p'), sc.params, M.p);
  const shows = sc.posters ? drawShows(st, ep, ph, now) : 0;   // forms playing on its posters are drawn first (02u1-live-posters.js)
  const {pr, loc} = STEER ? P : settledProgram(st.scene, P, sc, st, ep, now);   // the faster program of a heavy form at rest (12a-settled.js)
  const fx = sc.kind === 'fx';   // an effect layer reads the stack below it (unit 4; nothing bound draws black)
  if(fx){
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, FX_SRC);
    // an effect that reads softened versions of the stack (Contour lines, Mark field) gets mip levels of it, for this draw only
    if(sc.mips && FX_SRC){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    gl.activeTexture(gl.TEXTURE0);
  }
  const set = l => sceneUniforms(l, st, sc, ph, now, g, ep, M, matte, single);
  const pose=parent && shoulderPose(parent,ph);
  const pts = sc.points && P.pts ? pointsPass(P.pts, st, sc, set) : null;   // a point visualizer draws its points first (09f-points.js)
  gl.viewport(0, 0, drawW(), drawH());
  gl.useProgram(pr);
  bindQuad();
  set(loc);
  const f = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1f(loc[n], v); };
  const i1 = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1i(loc[n], v); };
  // In linked mode height is the head centre. Unlinked arms use their
  // own shoulder height, including when a saved link has lost its body.
  if(st.scene==='boneOracle'){
    f('uHitPulse',figurePulse(st));
    if(ep.ritual===3 && st.revealTrack?.play){
      const [stage,maw]=revealPose(st.revealTrack.points,ph);
      f('u_stage',stage);
      f('u_maw',maw);
    }
  }
  if(st.scene==='relicBearer'){
    f('u_attach',pose ? 1 : 0);
    f('uImpulse',pose ? pose.hit*figurePulse(parent) : 0);
    f('uFigureLift',pose ? pose.lift : 0);
  }
  if(st.scene==='thornWings') f('uFigureLift',wingLift/g.zoom);
  if(pose){
    if(loc.uShift) gl.uniform2f(loc.uShift, VIEW_SHIFT[0] - pose.posX, VIEW_SHIFT[1] - pose.posY);   // where the body is
    f('uZoom',pose.zoom); f('u_height',pose.height); f('u_breath',pose.breath);
  }
  if(sc.posters) bindShows(loc, shows);
  const fb = sc.feedback && loc.uPrev;   // Trails: its own last frame on unit 5 (nothing bound reads black: no trails yet)
  if(fb){ gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, FX_PREV); gl.uniform1i(loc.uPrev, 5); gl.activeTexture(gl.TEXTURE0); f('uFbDt', FX_DT); f('uKeeps', FX_PREV ? 1 : 0); }
  if(fb && loc.uWas){   // a datamosh: the picture below it one frame ago, and how long ago the look changed
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, FX_WAS); gl.uniform1i(loc.uWas, 6); gl.activeTexture(gl.TEXTURE0);
    if(loc.uThen){ gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, FX_THEN); gl.uniform1i(loc.uThen, 7); gl.activeTexture(gl.TEXTURE0); }
    f('uStuck', FX_STUCK[0]); f('uStuckDt', FX_STUCK[1]); f('uLookAge', now - LOOK_CUT.at); f('uLoopSec', loopSecondsNow());
  }
  if(sim){   // its state on units 6 and 7, and how much of the closing run shows
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, sim.a); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, sim.b); gl.activeTexture(gl.TEXTURE0);
    i1('uSimA', 6); i1('uSimB', 7); f('uSimMix', sim.mix); if(loc.uSimSize) gl.uniform2f(loc.uSimSize, sim.w, sim.h);
  }
  if(pts){ gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, pts); gl.activeTexture(gl.TEXTURE0); i1('uPts', 7); }   // the points, drawn
  if(STEER?.tex) bindSteer(loc);
  drawBoxed();
  if(STEER?.tex) unbindSteer();
  if(sim || pts){ for(const u of [gl.TEXTURE6, gl.TEXTURE7]){ gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0); }
  if(fx){   // unbound before that buffer is drawn into again; plain filtering back, since its mip levels go stale
    gl.activeTexture(gl.TEXTURE4);
    if(sc.mips && FX_SRC) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }
  if(fb){ for(const u of [gl.TEXTURE5, gl.TEXTURE6, gl.TEXTURE7]){ gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0); }
}
// everything a scene's program reads that isn't its own state: the frame, palette, globals, its controls (with motion), the
// motion layer, transparency, its text or picture, the stack below (an effect), audio and beats; set on the scene's program and
// on its points pass alike (09f-points.js)
// a form's table ({w, h, px: four floats a texel}), on unit 5
const TABLE_TEX = new Map();
function bindTable(loc, t){
  gl.activeTexture(gl.TEXTURE5); let tex = TABLE_TEX.get(t);
  if(!tex){
    TABLE_TEX.set(t, tex = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, t.w, t.h, 0, gl.RGBA, gl.FLOAT, t.px);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  } else gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(loc.uTable, 5); gl.activeTexture(gl.TEXTURE0);
}
function sceneUniforms(loc, st, sc, ph, now, g, ep, M, matte, single){
  const f = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1f(loc[n], v); };
  const v3 = (n,v)=>{ if(loc[n]!==undefined) gl.uniform3fv(loc[n], v); };
  const i1 = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1i(loc[n], v); };
  if(loc.uRes) gl.uniform2f(loc.uRes, drawW(), drawH());
  f('uPhase', ph); f('uTime', now); f('uSeed', g.seed);
  i1('uPalMode', st.pal.mode);
  v3('uPa', st.pal.a); v3('uPb', st.pal.b); v3('uPc', st.pal.c); v3('uPd', st.pal.d);
  const stops = st.pal.stops.slice(0,8); const flat = new Float32Array(24);
  const lab = st.pal.space === 1;
  stops.forEach((h,i)=>flat.set(lab ? rgbToOklab(hex2rgb(h)) : hex2rgb(h), i*3));
  const custom = st.pal.positions?.length === stops.length;
  i1('uCustomStops', custom ? 1 : 0);
  if(custom && loc.uPositions) gl.uniform1fv(loc.uPositions, st.pal.positions);
  if(loc.uStops) gl.uniform3fv(loc.uStops, flat);
  i1('uNStops', stops.length); f('uStopSoft', g.stopSoft); f('uPalSpace', lab ? 1 : 0);
  f('uPalCycles', g.palCycles); f('uPalScale', g.palScale); f('uFres', g.fres); f('uCoord', g.coord); f('uIdMix', g.idMix);
  f('uLight', g.light); f('uAO', g.ao); f('uSpec', g.spec); f('uGlow', g.glow); f('uGrain', grainOverride ?? g.grain);
  f('uInvert', g.invert || 0); f('uZoom', g.zoom); f('uElev', g.elev); f('uAzim', g.azim); f('uOrbit', g.orbit);
  if(sc.cam){ f('uCamDist', sc.cam.dist); f('uFov', sc.cam.fov); v3('uTarget', sc.cam.target); }
  i1('uBgMode', st.bg.mode); v3('uBg0', hex2rgb(st.bg.c0)); v3('uBg1', hex2rgb(st.bg.c1)); f('uBgShift', keyed(st, 'bg').shift); f('uBgCycles', st.bg.cycles);
  for(const p of sc.params) f('u_'+p[0], +ep[p[0]]);
  const keys = clipValues.get(st);
  if(SETTINGS.reduceFlash && !recording){
    if(sc.strobe) f('u_intensity',0);
    M.m.bright=0;
  }
  if(keys?.hue != null) M.m.hue = (M.m.hue || 0) + keys.hue;
  setMotionUniforms(loc, M.m);
  if(loc.uJitter) gl.uniform2f(loc.uJitter, JITTER[0], JITTER[1]);
  if(loc.uShift) gl.uniform2f(loc.uShift, VIEW_SHIFT[0] - (g.posX || 0), VIEW_SHIFT[1] - (g.posY || 0));
  f('uTransp', matte >= 0 ? 1 : 0); f('uMatte', Math.max(0, matte));
  f('uSingleTr', single ? 1 : 0); f('uOpaqueOut', single === 2 ? 1 : 0);
  if(sc.list) bindNames(loc, st);   // a list of names, a letter at a time (05i-diagrams.js)
  else if(sc.text){ if(!sc.textFor || textShown(st, ep)) bindText(st, loc); else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); } }
  if(loc.uDrawn) bindDrawn(st, loc);
  if(sc.image) bindCutout(st, loc, ph);
  if(loc.uAudio){ bindSpectrum(loc); f('uAudioOn', (recording ? recording.spec : audioActive()) ? 1 : 0); }   // Spectrum: live audio, an export's baked file, or its own loop
  if(loc.uTable) bindTable(loc, sc.table);   // numbers a form looks up instead of holding them in its shader
  if(loc.uSong) bindSong(loc, st.p, ph);   // the sound of the last few seconds, or a made-up song (08a1-song.js)
  if(loc.uIcons) bindIcons(loc, ep.family, sc.icons && !sc.icons(ep));
  if(loc.uLiquid) bindLiquid(loc, st, ep);   // the swollen letters, worked out once for each word (05h-liquid-type.js)
  if(loc.uDiagrams) bindDiagrams(loc, st, ep);   // line drawings, sixteen to a sheet (05i-diagrams.js)
  if(loc.uPosters) bindPosters(loc, sc, ep);   // poster art, drawn the first time a cast is seen (02t-posters.js)
  if(sc.kind === 'fx') i1('uSrc', 4);
  if(sc.strobe){ f('uLoopSec', loopSecondsNow()); const k = strobeKick(ep); f('uKickOn', k.on); f('uKickAge', k.age); }
  if(sc.kicks){ f('uLoopSec', loopSecondsNow()); f('uKickN', kickCount()); f('uKickAge', kickAge()); if(loc.uKickAges) gl.uniform4fv(loc.uKickAges, kickAges()); }
}

/* transparent background: render over black and over white, alpha = 1 - (white - black). Most 3D
   scenes, and the 2D ones that return bgDone(), do both in one shader run (uSingleTr); the rest render twice and merge here.
   Output is premultiplied, so glows fade out softly. Video and GIF exports flatten it over black. */
const MATTE_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uA, uB;
uniform vec2 uRes;
uniform float uOpaque;
void main(){
  vec2 st = gl_FragCoord.xy/uRes;
  vec3 a = texture(uA, st).rgb, b = texture(uB, st).rgb;
  float al = clamp(1. - dot(b - a, vec3(1./3.)), 0., 1.);
  fragColor = vec4(min(a, vec3(al)), uOpaque > .5 ? 1. : al);
}`;
let matteProg = null;
const matteFBs = [];
const hasBg = id => SCENES[id].kind === '3d' || !!SCENES[id].bg;
// 3D scenes whose background only shows where no surface was hit can get alpha in one pass;
// scenes that draw their own background (SCENE_BG) or mix it into shading keep the two-pass matte, unless they say
// how much of the background they hide (SCENE_BG_COVER)
const singlePassCache = {};
const singlePassTransparency = id => singlePassCache[id] ?? (singlePassCache[id] = SCENES[id].kind !== '3d' ? /\bbgDone\(/.test(SCENES[id].glsl)
  : /SCENE_BG_COVER/.test(SCENES[id].glsl) || !/SCENE_BG|background\(/.test(SCENES[id].glsl));
const isTransparent = st => !!(st && st.bg && st.bg.mode === 2 && hasBg(st.scene));
function drawScene(st, ph, now, parent, wingLift=0){
  if(!isTransparent(st) || STEER?.depth){ drawSceneRaw(st, ph, now, -1, undefined, parent, wingLift); return; }
  const target = gl.getParameter(gl.FRAMEBUFFER_BINDING), w = drawW(), h = drawH(), pair = DETAIL ? DETAIL.matte : matteFBs;
  const opaque = !!recording && !recording.alpha && target === OUT_FB;   // the final video / GIF image is flattened over black (a PNG sequence keeps alpha)
  if(singlePassTransparency(st.scene)){ drawSceneRaw(st, ph, now, 0, opaque ? 2 : 1, parent, wingLift); return; }
  ensureFBSet(pair, 2, w, h);
  for(let k = 0; k < 2; k++){ gl.bindFramebuffer(gl.FRAMEBUFFER, pair[k].fb); drawSceneRaw(st, ph, now, k, undefined, parent, wingLift); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  if(!matteProg) matteProg = quadProgram(MATTE_FS, ['uA', 'uB', 'uRes', 'uOpaque']);
  const {pr, loc} = matteProg;
  gl.useProgram(pr); gl.viewport(0, 0, w, h);
  bindQuad();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pair[0].tex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pair[1].tex);
  gl.uniform1i(loc.uA, 1); gl.uniform1i(loc.uB, 2); gl.uniform2f(loc.uRes, w, h);
  // the final image is flattened only while recording video / GIF (a PNG keeps its alpha; layers keep theirs for compositing)
  gl.uniform1f(loc.uOpaque, opaque ? 1 : 0);
  drawBoxed();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
}

/* draw on demand: while paused, a frame is drawn only when something visible changed */
let drawGen = 0, lastSig = '';
function requestDraw(){ drawGen++; }
function frameSig(){
  const st = layered() ? LAYERS.map(l=>[layerProps(l), l.st]) : S;
  return phase + '|' + canvas.width + 'x' + canvas.height + '|' + overviewOn + '|' + drawGen + '|' + Object.keys(progCache).length + '|' + JSON.stringify(st);
}
const scrub = document.getElementById('scrub'), tc = document.getElementById('tc');
// "Compiling shaders" badge: only when a wait lasts long enough to notice
const busyEl = document.getElementById('busy');
let pendingSince = 0;
function showCompiling(on, now){
  if(!on){ pendingSince = 0; if(busyEl && !busyEl.hidden) busyEl.hidden = true; return; }
  if(!pendingSince) pendingSince = now;
  if(busyEl && busyEl.hidden && now - pendingSince > 120) busyEl.hidden = false;
}
/* pre-warm: while idle, compile the visualizers next to the current one and those in the
   starter scenes, so arrow-key browsing and scene loading rarely wait (background compile only) */
const prewarmQueue = [];
let prewarmFor = null, prewarmAt = 0, prewarmSeeded = false;
function prewarmStep(now){
  if(!pscExt || recording || !S) return;
  if(!prewarmSeeded){ prewarmSeeded = true; for(const d of SCENE_DEFS.filter(sceneOffered)) for(const l of d.layers) prewarmQueue.push(l.vis); }
  if(S.scene !== prewarmFor){
    prewarmFor = S.scene;
    prewarmQueue.unshift(stepForm(S.scene, 1), stepForm(S.scene, -1));
  }
  if(now - prewarmAt < 250 || Object.keys(progPending).length) return;
  while(prewarmQueue.length){
    const id = prewarmQueue.shift();
    if(SCENES[id] && artHere(id) && !progCache[id] && !progFailed[id]){ startProgram(id); prewarmAt = now; break; }
  }
}
/* Frame rate and Auto resolution. While playing, frame times are averaged over the last ~1.5 s.
   With the resolution menu on Auto (S.res = 0), the render scale steps down from 1× towards 0.5×
   when the frame rate drops below 48 fps, and steps back up once frames arrive at the display's
   own rate (estimated from the smoothed frame rate, since single frames jitter). A scale that proved too slow is not retried for 20 s, so it doesn't oscillate.
   Exports and PNGs always render at full size. */
const AUTO_STEPS = [.5, .6, .7, .85, 1];
let autoIdx = AUTO_STEPS.length - 1, autoHoldUntil = 0, autoCapIdx = AUTO_STEPS.length - 1, autoCapUntil = 0;
let fpsNow = 0, refreshEst = 60;   // refresh: the highest smoothed frame rate seen lately (vsync), slowly forgotten
const frameTimes = [];
const autoRes = ()=> !!S && !(S.res > 0);
const renderScale = ()=> autoRes() ? AUTO_STEPS[autoIdx] : S.res;
function setAutoStep(i, now){ autoIdx = i; frameTimes.length = 0; autoHoldUntil = now + 1500; resize(); }
function trackFrame(rawDt, now, drew){
  if(!drew || !playing || recording || overviewOn || rawDt > .25){ if(rawDt > .25 || !playing) frameTimes.length = 0; return; }
  frameTimes.push(rawDt); if(frameTimes.length > 90) frameTimes.shift();
  if(frameTimes.length < 30) return;
  fpsNow = frameTimes.length/frameTimes.reduce((a, b)=>a + b, 0);
  refreshEst = Math.max(fpsNow, refreshEst - .01);
  if(!autoRes() || now < autoHoldUntil) return;
  const refresh = refreshEst;
  if(fpsNow < 48 && autoIdx > 0){ autoCapIdx = autoIdx - 1; autoCapUntil = now + 20000; setAutoStep(autoIdx - 1, now); }
  else if(fpsNow >= 55 && fpsNow > refresh*.93 && autoIdx < AUTO_STEPS.length - 1 && (autoIdx < autoCapIdx || now > autoCapUntil)) setAutoStep(autoIdx + 1, now);
}
function statusText(){
  let t = (phase*masterLoop()).toFixed(2) + ' / ' + masterLoop().toFixed(2) + 's';
  if(tlPlay) t = tlStatus() + ' · ' + t;
  if(SETTINGS.showFps) t += !playing ? ' · paused' : fpsNow ? ` · ${Math.round(fpsNow)} fps` : ' · … fps';   // '…' while the first frames are measured
  if(autoRes()) t += ` · ${AUTO_STEPS[autoIdx]}×`;
  return t;
}
function tick(now){
  const rawDt = (now - lastNow)/1000, dt = Math.min(.1, rawDt); lastNow = now;
  let drew = false;
  if(recording){ requestAnimationFrame(tick); return; }
  stepTestBeat(now); stepMorph(now); stepXfade(now); stepMotion(now); audioStep(now); updateAudioMeters(); audioBarStep();
  keyStep(now);   // keyboard play (12e2-key-play.js)
  tempoStep(now);   // the beat clock, and loops that follow it (14c2-tempo.js)
  if(stagePending>=0) stageReady=stageIsReady(STAGE.slots[stagePending]);
  if(playing && !recording && !tlPlay) VID.clock += dt;   // clips at their own speed (11b-video.js)
  if(playing && !recording && tlPlay) tlTick(dt);   // the timeline sets the look and phase itself (14d-timeline.js)
  else if(playing && !recording){ const prev = phase; phase = (phase + dt*tempoRate(now)/masterLoop()) % 1; if(phase < prev) stageOnLoop(); }   // loop wrapped: a waiting stage slot goes
  if(playing && tlPlay) videoAhead(tlHead);
  stageCueTick(now);
  perfStep(now/1000);   // a performance being recorded (12e3-performance.js)
  if(!recording && glReady()){
    startsThisFrame = 0; simWork = SIM_FRAME_WORK;   // simulations' shared steps for this frame (09e-sim.js)
    pollPrograms();
    if(thumbStep(now)) requestDraw();   // a list thumbnail was drawn into the canvas corner: draw the frame over it
    const busy = playing || morph || xfade || moFade || (moGain > 0 && moGain < 1) || audioActive();   // live audio keeps a paused frame moving
    let sig = busy ? '' : frameSig();
    drawPending = false;
    if(busy || sig !== lastSig){
      if(overviewOn) drawOverview(phase, now/1000);
      else draw(phase, now/1000);
      drew = !drawPending;
      if(drew) videoDrawn();
      if(drew && !overviewOn) mirrorOut();   // the output window shows each new frame
      if(drawPending) sig = '';   // try again next frame; the last picture stays up meanwhile
    }
    lastSig = sig;
    showCompiling(drawPending, now);
    prewarmStep(now);
  } else showCompiling(false, now);   // exports wait for their own shaders; a lost context has its own notice
  scrub.setAttribute('aria-valuetext',(phase*masterLoop()).toFixed(2)+' seconds');
  scrub.value = phase; updateMotionMeters(phase);
  document.getElementById('sharedMotion')?.updatePlot?.(phase);
  document.getElementById('layerRoutes')?.updateMeters?.(phase,now/1000);
  canvas.classList.toggle('transp', !layered() && isTransparent(S));
  trackFrame(rawDt, now, drew); rackSlowHint();
  syncLoopControls();
  tc.textContent = statusText();
  if(stagePending>=0 && glReady()) stagePreviewStep(now);
  requestAnimationFrame(tick);
}

