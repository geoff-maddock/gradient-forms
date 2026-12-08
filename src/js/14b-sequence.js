/* ============================================================================
   Sequencer: a list of steps, each a complete look (all layers) that plays for a
   whole number of loops. A step enters with a cut, a morph across its first loop
   (when it is the same single visualizer as the step before), or a transition from
   09b-crossfade.js (crossfade, wipe, luma fade, iris, dip) across its first loop,
   between any two looks. Playing
   live switches at loop boundaries; exporting renders the whole sequence frame
   by frame, so every join is clean.
   ========================================================================== */
const SEQ_KEY = 'gradientForms.sequence.v1';
let SEQ = {steps: []};   // step: {name, loops, trans: 'cut' | 'morph' | a crossfade kind (XF_IDS), look: {active, layers: [{...layer props, st}]}}
try{ const o = JSON.parse(localStorage.getItem(SEQ_KEY) || 'null'); if(o && Array.isArray(o.steps)) SEQ.steps = o.steps.filter(s => s && s.look && Array.isArray(s.look.layers)); }catch(e){}
function saveSeq(){ try{ localStorage.setItem(SEQ_KEY, JSON.stringify({steps: SEQ.steps})); return true; }catch(e){ return false; } }
let seqPlay = null;   // {idx, loopsDone} while the sequence plays live

function lookOfNow(){
  return JSON.parse(JSON.stringify({active: ACTIVE, layers: LAYERS.map(l=>Object.assign(layerProps(l), {st: l.st}))}, (k, v)=> k === 'aspect' || k === 'res' ? undefined : v));
}
function describeLook(look){
  const L = look.layers, top = L[Math.min(L.length - 1, look.active|0)].st, e = bankList(top.scene)[top.bank|0];
  return L.length > 1 ? `${L.length} layers: ${L.map(l => SCENES[l.st.scene] ? SCENES[l.st.scene].name : '?').join(' + ')}` : `${SCENES[top.scene].name} · ${e ? e.name : 'custom'}`;
}
function layersFromLook(look){
  return look.layers.map(l=>{ const st = sanitizeState(clone(l.st)); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean);
}
const stepLoopSec = step => Math.max(.5, +(step.look.layers[0] && step.look.layers[0].st.g && step.look.layers[0].st.g.loop) || 12);
const stepLoops = step => Math.max(1, Math.min(64, step.loops|0 || 1));
// a morph needs both looks to be the same single visualizer (the morph engine blends one state's sliders)
const canMorph = (a, b) => !!a && !!b && a.look.layers.length === 1 && b.look.layers.length === 1 && a.look.layers[0].st.scene === b.look.layers[0].st.scene;
const seqSeconds = () => SEQ.steps.reduce((t, s) => t + stepLoopSec(s)*stepLoops(s), 0);

function seqAdd(){
  const look = lookOfNow();
  SEQ.steps.push({name: describeLook(look), loops: 2, trans: 'cut', look});
  saveSeq();
}
// replace step i with the look as it is now (loop length included), keeping its loops and transition where possible
function seqUpdate(i){
  const step = SEQ.steps[i]; if(!step) return false;
  step.look = lookOfNow(); step.name = describeLook(step.look);
  seqFixTrans(); saveSeq();
  return true;
}
// the first step always cuts, and a morph falls back to a cut when the step before is no longer the same visualizer
function seqFixTrans(){
  SEQ.steps.forEach((s, k)=>{ if(s.trans === 'morph' && !canMorph(SEQ.steps[k - 1], s)) s.trans = 'cut'; });
}
// a step's time, set from the Sequence tab: its loop length (the bottom layer's, which sets the main loop) and its loops
const LOOP_DEF = GLOBAL.find(d => d[0] === 'loop');
const clampLoop = v => { const [, , lo, hi, step] = LOOP_DEF; return Math.max(lo, Math.min(hi, Math.round((+v || 0)/step)*step)); };
function seqSetLoop(i, sec){
  const step = SEQ.steps[i], L = step && step.look.layers[0]; if(!L || !(+sec > 0)) return false;
  L.st.g.loop = clampLoop(sec);
  if(seqPlay && seqPlay.idx === i && LAYERS[0]) LAYERS[0].st.g.loop = L.st.g.loop;   // the step on screen follows, so the time readout does too
  return true;
}
// every step at once; a blank (null) leaves that part as it is
function seqSetAll(sec, loops){
  let n = 0;
  SEQ.steps.forEach((s, i)=>{
    if(seqSetLoop(i, sec)) n++;   // a blank (null) is turned down there
    if(loops != null && +loops > 0){ s.loops = Math.max(1, Math.min(64, Math.round(+loops))); n++; }
  });
  return n > 0;
}
// durations for labels: "3 s", "2.5 s", "1 min 4 s"
const fmtDur = s => s >= 60 ? `${Math.floor(s/60)} min ${Math.round(s % 60)} s` : `${+(+s).toFixed(s < 10 ? 1 : 0)} s`;
// what a step's row says about its timing
function stepTiming(i){
  const s = SEQ.steps[i], loop = stepLoopSec(s), n = stepLoops(s);
  return `${fmtDur(loop)} loop × ${n} = ${fmtDur(loop*n)} · ${stepHow(i)}`;
}
// how a step comes in, for its row
function stepHow(i){
  const s = SEQ.steps[i], loop = stepLoopSec(s);
  return i === 0 ? 'starts the sequence' : s.trans === 'morph' && canMorph(SEQ.steps[i - 1], s) ? `morphs in over its first loop (${fmtDur(loop)})`
    : XF_IDS.includes(s.trans) ? `${xfLabel(s.trans).toLowerCase()} over its first loop (${fmtDur(loop)})` : 'cuts in';
}
// the readout's sequence part while it plays: "Step 2/3 · loop 1/2"
function seqStatus(){
  if(!seqPlay || !SEQ.steps[seqPlay.idx]) return '';
  return `Step ${seqPlay.idx + 1}/${SEQ.steps.length} · loop ${Math.min(seqPlay.loopsDone + 1, stepLoops(SEQ.steps[seqPlay.idx]))}/${stepLoops(SEQ.steps[seqPlay.idx])}`;
}
// show step i: normally through setLayers (panel and canvas follow, no undo step); quiet during exports
function seqApply(i, quiet){
  const step = SEQ.steps[i]; if(!step) return false;
  const list = layersFromLook(step.look); if(!list.length) return false;
  const active = Math.max(0, Math.min(list.length - 1, step.look.active|0));
  if(quiet){
    const aspect = S.aspect, res = S.res;
    LAYERS = list; ACTIVE = active; S = LAYERS[ACTIVE].st;
    for(const l of LAYERS){ l.st.aspect = aspect; l.st.res = res; }
    moFade = null; moGain = S.mo && S.mo.on ? 1 : 0;
    return true;
  }
  cancelXfade();
  histRestoring = true;
  try{ CUR_SCENE = -1; setLayers(list, active); }
  finally{ histRestoring = false; }
  return true;
}
// the blend the morph engine uses, at an explicit amount k (0 = from, 1 = to), written into S
function morphBlendInto(from, to, k){
  const lerp = (a, b)=> (+a) + ((+b) - (+a))*k;
  const sim = SCENES[to.scene].sim;   // a simulation's own controls (and the loop) switch halfway: blending them would restart it every frame
  for(const def of SCENES[to.scene].params){
    const id = def[0], kind = sim && sim.keys.includes(id) ? 'switch' : morphKind(def), a = from.p[id], b = to.p[id];
    S.p[id] = kind==='switch' ? (k < .5 ? a : b) : kind==='round' ? Math.round(lerp(a, b)) : lerp(a, b);
  }
  for(const def of GLOBAL){
    const id = def[0], kind = sim && id === 'loop' ? 'switch' : morphKind(def), a = from.g[id], b = to.g[id];
    S.g[id] = kind==='switch' ? (k < .5 ? a : b) : lerp(a, b);
  }
  const N = 8;
  S.pal = {mode:1, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67],
    stops: Array.from({length:N}, (_,i)=>{ const ca = palSample(from.pal, from.g.stopSoft, i/N), cb = palSample(to.pal, to.g.stopSoft, i/N); return rgb2hex(ca.map((v,j)=>v + (cb[j]-v)*k)); })};
  Object.assign(S.bg, {mode: k < .5 ? from.bg.mode : to.bg.mode, c0:mixHex(from.bg.c0, to.bg.c0, k), c1:mixHex(from.bg.c1, to.bg.c1, k),
    shift: lerp(from.bg.shift||0, to.bg.shift||0), cycles: lerp(from.bg.cycles||0, to.bg.cycles||0)});
  if(to.text){ const nt = k < .5 ? from.text : to.text; if(nt && JSON.stringify(S.text) !== JSON.stringify(nt)) S.text = clone(nt); }
}

/* live playback */
function seqStart(){
  if(!SEQ.steps.length) return;
  if(tlPlay) tlStop(true);   // one plays at a time
  seqPlay = {idx: 0, loopsDone: 0};
  seqApply(0); phase = 0; setPlaying(true);
}
function seqStop(){ seqPlay = null; cancelMorph(); cancelXfade(); buildPanel(); }
// the main loop just wrapped: count it, and move on when the step has played its loops
function seqOnLoop(){
  if(!seqPlay || !SEQ.steps.length){ seqPlay = null; return; }
  const cur = SEQ.steps[seqPlay.idx];
  if(!cur || ++seqPlay.loopsDone < stepLoops(cur)) return;
  const nextIdx = (seqPlay.idx + 1) % SEQ.steps.length, next = SEQ.steps[nextIdx];
  seqPlay = {idx: nextIdx, loopsDone: 0};
  if(SEQ.steps.length > 1 && next.trans === 'morph' && canMorph(cur, next)){
    const target = layersFromLook(next.look)[0].st;
    target.aspect = S.aspect; target.res = S.res;
    S.mo = target.mo; S.bank = target.bank;
    morph = {from: clone(S), to: target, t0: performance.now(), dur: stepLoopSec(next)*1000};   // stepMorph carries it out
    buildPanel();
  } else if(SEQ.steps.length > 1 && XF_IDS.includes(next.trans)){
    const from = xfSnapshot();
    seqApply(nextIdx);
    startXfade(from, next.trans, stepLoopSec(next)*1000);   // stepXfade carries it out
  } else seqApply(nextIdx);
}

/* export: which step and phase a given frame shows, applying the look (quietly) as needed */
function seqExportPlan(fps, speed){
  const segs = []; let total = 0;
  SEQ.steps.forEach((s, i)=>{ const perLoop = Math.max(2, Math.round(stepLoopSec(s)/speed*fps)), n = perLoop*stepLoops(s); segs.push({i, start: total, perLoop, n}); total += n; });
  let applied = -1, blended = false, from = null, to = null, xfFrom = null;
  const plan = {total, seconds: total/fps, segs, frame: segs.length ? 1/segs[0].perLoop : .05};
  plan.phaseAt = idx=>{
    let g = segs[segs.length - 1];
    for(const s of segs) if(idx < s.start + s.n){ g = s; break; }
    const j = idx - g.start, step = SEQ.steps[g.i], prev = SEQ.steps[g.i - 1];
    const morphing = g.i > 0 && step.trans === 'morph' && canMorph(prev, step) && j < g.perLoop;
    const fading = g.i > 0 && XF_IDS.includes(step.trans) && j < g.perLoop;
    plan.frame = 1/g.perLoop;
    if(applied !== g.i || (blended && !morphing)){
      seqApply(g.i, true); applied = g.i; blended = false;
      from = morphing || (g.i > 0 && step.trans === 'morph' && canMorph(prev, step)) ? layersFromLook(prev.look)[0].st : null;
      to = from ? layersFromLook(step.look)[0].st : null;
      xfFrom = null;
      if(g.i > 0 && XF_IDS.includes(step.trans)){   // the step before, as it looked, to fade out of
        const layers = layersFromLook(prev.look), act = Math.max(0, Math.min(layers.length - 1, prev.look.active|0));
        for(const l of layers){ l.st.aspect = S.aspect; l.st.res = S.res; }
        if(layers.length) xfFrom = {layers, active: act, s: layers[act].st};
      }
    }
    if(morphing && from && to){ const x = j/g.perLoop; morphBlendInto(from, to, x*x*(3 - 2*x)); blended = true; }
    const x = j/g.perLoop;
    xfade = fading && xfFrom ? {from: xfFrom, kind: step.trans, k: x*x*(3 - 2*x)} : null;   // draw() blends; k is exact per frame
    return (j % g.perLoop)/g.perLoop;
  };
  plan.scenes = [...new Set(SEQ.steps.flatMap(s => s.look.layers.map(l => l.st.scene)))].filter(id => SCENES[id]);
  return plan;
}

/* panel section */
function buildSequenceSection(){
  const sec = section('Sequence', true), n = SEQ.steps.length;   // it has its own tab
  sec.innerHTML = `
    ${n ? `<div class="seqAll"><span>Every step:</span><label>loop <input type="number" id="seqAllSec" min="${LOOP_DEF[2]}" max="${LOOP_DEF[3]}" step="${LOOP_DEF[4]}" placeholder="–" aria-label="Loop length in seconds for every step"> s</label><label>× <input type="number" id="seqAllLoops" min="1" max="64" step="1" placeholder="–" aria-label="Loops for every step"></label><button id="seqAllSet" title="Give every step this loop length and/or number of loops (leave one blank to keep it)">Set</button></div>` : ''}
    <div class="seqList">${SEQ.steps.map((s, i)=>{
      const prev = SEQ.steps[i - 1], morphOk = i > 0 && canMorph(prev, s);
      return `<div class="seqStep${seqPlay && seqPlay.idx === i ? ' on' : ''}" data-i="${i}">
        <button class="seqName" data-a="go" title="Show this step">${i + 1}. ${esc(s.name)}</button>
        <label class="seqLoops" title="How many times this step's loop plays">×<input type="number" min="1" max="64" step="1" value="${stepLoops(s)}" data-a="loops" aria-label="Loops for step ${i + 1}"></label>
        <select data-a="trans" aria-label="How step ${i + 1} starts" ${i === 0 ? 'disabled title="The first step always starts with a cut"' : ''}><option value="cut" ${s.trans !== 'morph' ? 'selected' : ''}>Cut</option><option value="morph" ${s.trans === 'morph' ? 'selected' : ''} ${morphOk ? '' : 'disabled'}>Morph${morphOk ? '' : ' (same visualizer only)'}</option>${XF_KINDS.map(([v, t])=>`<option value="${v}" ${s.trans === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button data-a="up" title="Move earlier" aria-label="Move step ${i + 1} earlier" ${i === 0 ? 'disabled' : ''}>↑</button><button data-a="dn" title="Move later" aria-label="Move step ${i + 1} later" ${i === n - 1 ? 'disabled' : ''}>↓</button><button data-a="x" title="Remove" aria-label="Remove step ${i + 1}">×</button>
        <div class="seqMeta"><label class="seqSec" title="How long one loop of this step lasts (the look's Loop length)">Loop <input type="number" min="${LOOP_DEF[2]}" max="${LOOP_DEF[3]}" step="${LOOP_DEF[4]}" value="${stepLoopSec(s)}" data-a="sec" aria-label="Loop length in seconds for step ${i + 1}"> s</label><span>× ${stepLoops(s)} = ${fmtDur(stepLoopSec(s)*stepLoops(s))} · ${stepHow(i)}</span><button data-a="upd" title="Replace this step with the look as it is now, including its loop length. Keeps the loops and transition." aria-label="Update step ${i + 1} to the current look">Update</button></div>
      </div>`; }).join('')}</div>
    <div class="btns"><button id="seqAdd" title="Saves the look as it is now, including its Loop length (Timing &amp; output)">+ Add current look</button>${n ? `<button id="seqPlay" class="${seqPlay ? 'on' : ''}">${seqPlay ? '■ Stop sequence' : '▶ Play sequence'}</button><button id="seqClear">Clear</button>` : ''}</div>
    <div class="hint">${n ? `<b>${n} step${n === 1 ? '' : 's'} · ${fmtDur(seqSeconds())}.</b> A step lasts its loop length × its loops. Set a step's <b>Loop</b> seconds on its row, or every step's at once with <b>Every step</b>; it starts as the look's <b>Loop length</b> (Timing &amp; output) when you add the step. A morph or a transition (crossfade, wipe, luma fade, iris, dip to black) fills the step's first loop; a morph only works between two looks of the same visualizer, transitions work between any. Export the whole thing from <b>Export…</b> → Whole sequence.` : 'Chain looks into a longer piece: set up a look, press <b>+ Add current look</b>, change it, add again. Each step plays its look\'s <b>Loop length</b> (Timing &amp; output) a whole number of times, so set that first.'}</div>`;
  sec.querySelector('#seqAdd').onclick = ()=>{ seqAdd(); buildPanel(); };
  const play = sec.querySelector('#seqPlay'); if(play) play.onclick = ()=>{ if(seqPlay) seqStop(); else seqStart(); };
  const clr = sec.querySelector('#seqClear'); if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ SEQ.steps = []; seqPlay = null; saveSeq(); buildPanel(); });
  const allSet = sec.querySelector('#seqAllSet');
  if(allSet) allSet.onclick = ()=>{
    const v = id => { const t = sec.querySelector(id).value.trim(); return t === '' ? null : +t; };
    if(seqSetAll(v('#seqAllSec'), v('#seqAllLoops'))){ saveSeq(); buildPanel(); }
  };
  sec.querySelectorAll('#seqAllSec, #seqAllLoops').forEach(inp => saveOnEnter(inp, allSet));
  sec.querySelectorAll('.seqStep').forEach(row=>{
    const i = +row.dataset.i;
    row.querySelector('[data-a="sec"]').onchange = e=>{ if(seqSetLoop(i, e.target.value)){ saveSeq(); buildPanel(); } else e.target.value = stepLoopSec(SEQ.steps[i]); };
    row.querySelector('[data-a="go"]').onclick = ()=>{ seqPlay = null; seqApply(i); };
    row.querySelector('[data-a="loops"]').onchange = e=>{ SEQ.steps[i].loops = Math.max(1, Math.min(64, Math.round(+e.target.value) || 1)); saveSeq(); buildPanel(); };
    row.querySelector('[data-a="trans"]').onchange = e=>{ SEQ.steps[i].trans = e.target.value; saveSeq(); buildPanel(); };
    row.querySelector('[data-a="upd"]').onclick = ()=>{ seqUpdate(i); buildPanel(); };
    row.querySelectorAll('button[data-a="up"], button[data-a="dn"], button[data-a="x"]').forEach(b=>b.onclick = ()=>{
      const a = b.dataset.a;
      if(a === 'x') SEQ.steps.splice(i, 1);
      else { const j = i + (a === 'up' ? -1 : 1); [SEQ.steps[i], SEQ.steps[j]] = [SEQ.steps[j], SEQ.steps[i]]; }
      seqFixTrans();   // keep morphs possible after reordering
      if(seqPlay) seqPlay = null;
      saveSeq(); buildPanel();
    });
  });
}
