/* ================= SETTLED PROGRAMS: a second, faster program for a heavy form whose sliders are at rest =================
   Every slider reaches a form's shader as a number that could change at any moment, so the graphics card has to work out all of it
   for every pixel: which mouth, how many blades, how far each fold turns. Once most sliders have rested for a few seconds, the same
   shader is compiled again in the background with those numbers written in, and the driver drops the parts they leave out. That halves
   the work of Guardian and Fractal flythrough and draws the same picture.
   Changing over costs one long frame (a fifth of a second or more), so it is only done where the form can't keep up as it is, and never
   on stage: in Live, or with the output window open, only programs made earlier are used.
   The ordinary program stays: it draws until the second one is ready, and again from the very frame in which a written-in number
   changes. Exports, PNGs and paused frames always use it. */
const SETTLED_FORMS = new Set(['guardian', 'fractal', 'prism', 'gyroid', 'ribbonTorus']);   // 1.5 to 2.2 times faster on a graphics chip; others gained too little
const SETTLE_SECS = 3, SETTLED_KEEP = 2;   // how long nothing new may move first, and how many such programs a form keeps
const settledAt = new WeakMap();           // a layer's state -> {id, v: its numbers, at: when each last changed, calm: when a resting one last did}
const SETTLED_SLOW = 5;                    // seconds: where a compile takes longer (Direct3D on some computers), a form gets one and no more
let settling = null;                       // the one being compiled: {P, vs, fs, pr, fixed, at}
const settledNum = v => { const s = String(Math.fround(v)); return /[.e]/.test(s) ? s : s + '.'; };
// the shader with those sliders as constants. fixed: [name, number]
function settledSource(src, fixed){
  const m = new Map(fixed);
  return src.replace(/^uniform float u_(\w+);$/gm, (all, k) => m.has(k) ? `const float u_${k} = ${settledNum(m.get(k))};` : all);
}
const onStage = () => liveOn || !!(outWin && !outWin.closed);
function tooSlow(){ return fpsNow > 0 && (fpsNow < 48 || (autoRes() && autoIdx < AUTO_STEPS.length - 1)); }   // under 48 frames a second, or in a smaller picture to avoid that
function settledProgram(id, P, sc, st, ep, now){
  if(!SETTLED_FORMS.has(id) || !pscExt || recording || !playing || VIEW || P.settledOff) return P;
  let s = settledAt.get(st);
  if(!s || s.id !== id) settledAt.set(st, s = {id, v: sc.params.map(p => +ep[p[0]]), at: sc.params.map(() => -1e9), calm: now});
  sc.params.forEach((p, i) => { const v = +ep[p[0]]; if(v !== s.v[i]){ if(now - s.at[i] > SETTLE_SECS) s.calm = now; s.v[i] = v; s.at[i] = now; } });
  if(now < s.calm) s.calm = now;   // the clock started again
  if(settling && gl.getProgramParameter(settling.pr, pscExt.COMPLETION_STATUS_KHR)){
    const {P, pr, vs, fs, fixed, at} = settling; settling = null; if(now - at > SETTLED_SLOW) P.settledStop = true;
    if(gl.getProgramParameter(pr, gl.LINK_STATUS)){
      (P.settled ||= []).unshift({pr, loc: activeLocs(pr), pts: null, fixed}); if(P.settled.length > SETTLED_KEEP) gl.deleteProgram(P.settled.pop().pr);
    } else P.settledOff = true;
    gl.deleteShader(vs); gl.deleteShader(fs);
  }
  const now1 = P.settled?.find(Q => Q.fixed.every(([k, v]) => +ep[k] === v)); if(now1) return now1;
  if(!settling && !P.settledStop && now - s.calm > SETTLE_SECS && tooSlow() && !onStage()){
    const fixed = sc.params.map((p, i) => [p[0], s.v[i], s.at[i]]).filter(a => now - a[2] > SETTLE_SECS).map(a => a.slice(0, 2));
    if(fixed.length) settling = {P, fixed, at: now, ...beginProgram(VS, settledSource(programSource(id), fixed))};
  }
  return P;
}
