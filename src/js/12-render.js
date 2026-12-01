function compile(type, src){
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
    const log = gl.getShaderInfoLog(s);
    const lines = src.split('\n');
    const m = /ERROR: \d+:(\d+)/.exec(log);
    const ctx = m ? '\n\n' + lines.slice(Math.max(0,+m[1]-4), +m[1]+2).map((l,i)=>(Math.max(0,+m[1]-4)+i+1)+': '+l).join('\n') : '';
    throw new Error(log + ctx);
  }
  return s;
}
function getProgram(id){
  if(progCache[id]) return progCache[id];
  const pr = gl.createProgram();
  gl.attachShader(pr, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, buildSource(id)));
  gl.bindAttribLocation(pr, 0, 'pos');
  gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  const loc = {};
  const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const info = gl.getActiveUniform(pr, i); const name = info.name.replace(/\[0\]$/,''); loc[name] = gl.getUniformLocation(pr, info.name); }
  return progCache[id] = {pr, loc};
}

function resize(){
  const stage = document.getElementById('stage');
  const W = stage.clientWidth - 32, H = stage.clientHeight - 32;
  const ar = S.aspect;
  let w = W, h = W/ar; if(h > H){ h = H; w = H*ar; }
  w = Math.max(50, Math.floor(w)); h = Math.max(50, Math.floor(h));
  canvas.style.width = w+'px'; canvas.style.height = h+'px';
  const dpr = Math.min(window.devicePixelRatio||1, 2) * S.res;
  canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
  requestDraw();   // setting the size clears the canvas, even when it is unchanged
}
// VIEW: draw into the bottom-left w×h corner of the target instead of all of it (used by Overview tiles)
let VIEW = null;
const viewW = ()=> VIEW ? VIEW[0] : canvas.width, viewH = ()=> VIEW ? VIEW[1] : canvas.height;

let grainOverride = null;
let phase = 0, playing = true, lastNow = performance.now(), recording = null;
function drawSceneRaw(ph, now, matte){
  let P;
  try { P = getProgram(S.scene); errBox.style.display='none'; }
  catch(e){ errBox.style.display='block'; errBox.textContent = e.message; return; }
  const {pr, loc} = P, sc = SCENES[S.scene], M = motionOffsets(ph), g = motionApply(S.g, GLOBAL, M.g, true), ep = motionApply(S.p, sc.params, M.p);
  gl.viewport(0, 0, viewW(), viewH());
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const f = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1f(loc[n], v); };
  const v3 = (n,v)=>{ if(loc[n]!==undefined) gl.uniform3fv(loc[n], v); };
  const i1 = (n,v)=>{ if(loc[n]!==undefined) gl.uniform1i(loc[n], v); };
  if(loc.uRes) gl.uniform2f(loc.uRes, viewW(), viewH());
  f('uPhase', ph); f('uTime', now); f('uSeed', g.seed);
  i1('uPalMode', S.pal.mode);
  v3('uPa', S.pal.a); v3('uPb', S.pal.b); v3('uPc', S.pal.c); v3('uPd', S.pal.d);
  const stops = S.pal.stops.slice(0,8); const flat = new Float32Array(24);
  stops.forEach((h,i)=>flat.set(hex2rgb(h), i*3));
  if(loc.uStops) gl.uniform3fv(loc.uStops, flat);
  i1('uNStops', stops.length); f('uStopSoft', g.stopSoft);
  f('uPalCycles', g.palCycles); f('uPalScale', g.palScale); f('uFres', g.fres); f('uCoord', g.coord); f('uIdMix', g.idMix);
  f('uLight', g.light); f('uAO', g.ao); f('uSpec', g.spec); f('uGlow', g.glow); f('uGrain', grainOverride ?? g.grain);
  f('uInvert', g.invert || 0); f('uZoom', g.zoom); f('uElev', g.elev); f('uAzim', g.azim); f('uOrbit', g.orbit);
  if(sc.cam){ f('uCamDist', sc.cam.dist); f('uFov', sc.cam.fov); v3('uTarget', sc.cam.target); }
  i1('uBgMode', S.bg.mode); v3('uBg0', hex2rgb(S.bg.c0)); v3('uBg1', hex2rgb(S.bg.c1)); f('uBgShift', S.bg.shift); f('uBgCycles', S.bg.cycles);
  for(const p of sc.params) f('u_'+p[0], +ep[p[0]]);
  setMotionUniforms(loc, M.m);
  if(loc.uJitter) gl.uniform2f(loc.uJitter, JITTER[0], JITTER[1]);
  f('uTransp', matte >= 0 ? 1 : 0); f('uMatte', Math.max(0, matte));
  if(sc.text) bindText(loc);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* transparent background: render over black and over white, alpha = 1 - (white - black).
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
const isTransparent = st => !!(st && st.bg && st.bg.mode === 2 && hasBg(st.scene));
function drawScene(ph, now){
  if(!isTransparent(S)){ drawSceneRaw(ph, now, -1); return; }
  const target = gl.getParameter(gl.FRAMEBUFFER_BINDING), w = viewW(), h = viewH();
  ensureFBSet(matteFBs, 2, w, h);
  for(let k = 0; k < 2; k++){ gl.bindFramebuffer(gl.FRAMEBUFFER, matteFBs[k].fb); drawSceneRaw(ph, now, k); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  if(!matteProg){
    const pr = gl.createProgram();
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, MATTE_FS));
    gl.bindAttribLocation(pr, 0, 'pos'); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    matteProg = {pr, loc:{uA:gl.getUniformLocation(pr, 'uA'), uB:gl.getUniformLocation(pr, 'uB'), uRes:gl.getUniformLocation(pr, 'uRes'), uOpaque:gl.getUniformLocation(pr, 'uOpaque')}};
  }
  const {pr, loc} = matteProg;
  gl.useProgram(pr); gl.viewport(0, 0, w, h);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, matteFBs[0].tex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, matteFBs[1].tex);
  gl.uniform1i(loc.uA, 1); gl.uniform1i(loc.uB, 2); gl.uniform2f(loc.uRes, w, h);
  // the final image is flattened only while recording video / GIF (a PNG keeps its alpha; layers keep theirs for compositing)
  gl.uniform1f(loc.uOpaque, recording && target === OUT_FB ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
}

/* draw on demand: while paused, a frame is drawn only when something visible changed */
let drawGen = 0, lastSig = '', lastChange = 0, refined = false;
const REFINE_DELAY = 350, REFINE_SAMPLES = 8;   // ms of stillness before the paused frame is redrawn anti-aliased
function requestDraw(){ drawGen++; }
function frameSig(){
  const st = layered() ? LAYERS.map(l=>[layerProps(l), l.st]) : S;
  return phase + '|' + canvas.width + 'x' + canvas.height + '|' + overviewOn + '|' + drawGen + '|' + Object.keys(progCache).length + '|' + JSON.stringify(st);
}
const scrub = document.getElementById('scrub'), tc = document.getElementById('tc');
function tick(now){
  const dt = Math.min(.1, (now - lastNow)/1000); lastNow = now;
  stepMorph(now); stepMotion(now);
  if(playing && !recording) phase = (phase + dt/masterLoop()) % 1;
  if(!recording){
    const busy = playing || morph || moFade || (moGain > 0 && moGain < 1);
    const sig = busy ? '' : frameSig();
    if(busy || sig !== lastSig){
      if(overviewOn) drawOverview(phase, now/1000);
      else draw(phase, now/1000);
      lastChange = now; refined = false;
    } else if(!refined && !overviewOn && now - lastChange > REFINE_DELAY){
      // a paused picture that has settled gets one anti-aliased redraw
      renderFrame(phase, now/1000, {samples: REFINE_SAMPLES});
      refined = true;
    }
    lastSig = sig;
  }
  scrub.value = phase; updateMotionMeters(phase);
  canvas.classList.toggle('transp', !layered() && isTransparent(S));
  tc.textContent = (phase*masterLoop()).toFixed(2)+' / '+masterLoop().toFixed(2)+'s';
  requestAnimationFrame(tick);
}

