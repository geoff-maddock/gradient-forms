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
let SEQ = {steps: [], name: ''};   // step: {name, loops, trans: 'cut' | 'morph' | a crossfade kind (XF_IDS), look: {active, layers: [{...layer props, st}]}}; name: the saved sequence it came from ('' for none)
const SEQ_TRANS = ['cut', 'morph'].concat(XF_IDS);
// a stored or imported step made safe: layers whose visualizer is gone are dropped, a step with none left is skipped
function sanitizeStep(o){
  if(!o || typeof o !== 'object' || !o.look || typeof o.look !== 'object' || !Array.isArray(o.look.layers)) return null;
  const layers = o.look.layers.filter(l => l && typeof l === 'object' && l.st && typeof l.st === 'object' && sanitizeState(clone(l.st)));
  if(!layers.length) return null;
  const look = {active: Math.max(0, Math.min(layers.length - 1, o.look.active|0)), layers};
  return {
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : describeLook(look)).slice(0, 60),
    loops: Math.max(1, Math.min(64, Math.round(+o.loops) || 1)),
    trans: SEQ_TRANS.includes(o.trans) ? o.trans : 'cut',
    look,
  };
}
// a whole list: the first step cuts in, and a morph between different visualizers becomes a cut
function sanitizeSteps(list){
  const steps = (Array.isArray(list) ? list : []).map(sanitizeStep).filter(Boolean);
  steps.forEach((s, k)=>{ if(k === 0 || (s.trans === 'morph' && !canMorph(steps[k - 1], s))) s.trans = 'cut'; });
  return steps;
}
const seqName = n => typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
function saveSeq(){ if(SETTINGS.autoProject) scheduleProject(); try{ localStorage.setItem(SEQ_KEY, JSON.stringify({steps: SEQ.steps, name: SEQ.name})); return true; }catch(e){ storageWarning(); return false; } }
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
const seqSeconds = (steps = SEQ.steps) => steps.reduce((t, s) => t + stepLoopSec(s)*stepLoops(s), 0);
try{ const o = JSON.parse(localStorage.getItem(SEQ_KEY) || 'null'); if(o){ SEQ.steps = sanitizeSteps(o.steps); SEQ.name = seqName(o.name); } }catch(e){}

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
  const drawn = k < .5 ? from.drawn : to.drawn; if(drawn) S.drawn = drawn; else delete S.drawn;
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
  plan.scenes = [...new Set(SEQ.steps.flatMap(s => layerPrograms(s.look.layers.filter(l => SCENES[l.st.scene]), s.look.layers)))];
  return plan;
}

const WARM_SECONDS = 6;   // exports draw this much of what comes before their first frame, so trails have their history
// steps a to b of the sequence, as their frames in the full export (so step a still comes in from the step before it)
function seqPart(fps, speed, a, b){
  const plan = seqExportPlan(fps, speed), last = plan.segs.length - 1;
  const from = Math.max(0, Math.min(last, a|0)), to = Math.max(from, Math.min(last, b ?? last));
  if(from === 0 && to === last) return Object.assign(plan, {from, to, whole: plan.total});
  const first = plan.segs[from].start;
  let warm = from; while(warm > 0 && first - plan.segs[warm].start < WARM_SECONDS*fps) warm--;
  const scenes = SEQ.steps.slice(Math.max(0, warm - 1), to + 1).flatMap(s => layerPrograms(s.look.layers));
  return Object.assign(cropPlan(plan, first, plan.segs[to].start + plan.segs[to].n - first), {from, to, whole: plan.total, scenes: plan.scenes.filter(id => scenes.includes(id))});
}

/* saved sequences (#228): named copies of the working sequence, kept in this browser, in sequence files and in the library file */
const SEQ_LIB_KEY = 'gradientForms.savedSequences.v1', SEQ_LIB_MAX = 40;
let SEQ_LIB = [];   // [{name, saved: ISO time, steps}]
function sanitizeSavedSeq(o){
  if(!o || typeof o !== 'object') return null;
  const name = seqName(o.name), steps = sanitizeSteps(o.steps);
  return name && steps.length ? {name, saved: typeof o.saved === 'string' ? o.saved.slice(0, 40) : '', steps} : null;
}
try{ const o = JSON.parse(localStorage.getItem(SEQ_LIB_KEY) || 'null'); if(o && Array.isArray(o.list)) SEQ_LIB = o.list.map(sanitizeSavedSeq).filter(Boolean).slice(0, SEQ_LIB_MAX); }catch(e){}
function saveSeqLib(){ try{ localStorage.setItem(SEQ_LIB_KEY, JSON.stringify({list: SEQ_LIB})); return true; }catch(e){ return false; } }
const seqLibFind = name => SEQ_LIB.findIndex(e => e.name.toLowerCase() === seqName(name).toLowerCase());
// the working sequence differs from the saved one it came from (or has steps and was never saved)
function seqDirty(){
  if(!SEQ.steps.length) return false;
  const k = SEQ.name ? seqLibFind(SEQ.name) : -1;
  return k < 0 || JSON.stringify(SEQ_LIB[k].steps) !== JSON.stringify(SEQ.steps);
}
// save the working sequence under a name: 'saved', 'empty' (no steps), 'noname' or 'full'; the same name (any case) is replaced in place
function seqLibSave(name){
  const n = seqName(name);
  if(!SEQ.steps.length) return 'empty';
  if(!n) return 'noname';
  const k = seqLibFind(n), entry = {name: n, saved: new Date().toISOString(), steps: clone(SEQ.steps)};
  if(k < 0 && SEQ_LIB.length >= SEQ_LIB_MAX) return 'full';
  if(k >= 0) SEQ_LIB[k] = entry; else SEQ_LIB.push(entry);
  SEQ.name = n; saveSeq();
  return 'saved';
}
// open saved sequence i as the working sequence (playback stops)
function seqLibLoad(i){
  const e = SEQ_LIB[i]; if(!e) return false;
  SEQ.steps = clone(e.steps); SEQ.name = e.name;
  if(seqPlay){ seqPlay = null; cancelMorph(); cancelXfade(); }
  saveSeq();
  return true;
}
function seqLibDelete(i){
  if(!SEQ_LIB[i]) return false;
  SEQ_LIB.splice(i, 1);
  return true;
}
// add sequences from a file: exact duplicates are skipped, a name already used by different steps gets " (2)", " (3)"…
function seqLibMerge(list){
  let added = 0, dup = 0, full = 0;
  for(const raw of (Array.isArray(list) ? list : [])){
    const e = sanitizeSavedSeq(raw); if(!e) continue;
    const same = SEQ_LIB.find(x => x.name.toLowerCase() === e.name.toLowerCase());
    if(same && JSON.stringify(same.steps) === JSON.stringify(e.steps)){ dup++; continue; }
    if(SEQ_LIB.length >= SEQ_LIB_MAX){ full++; continue; }
    if(same){ const base = e.name.replace(/ \(\d+\)$/, '').slice(0, 54); let k = 2; while(seqLibFind(`${base} (${k})`) >= 0) k++; e.name = `${base} (${k})`; }
    SEQ_LIB.push(e); added++;
  }
  return {added, dup, full};
}
function seqFileText(){ return JSON.stringify({app: 'gradient-forms', kind: 'sequence', v: 1, saved: new Date().toISOString(), name: SEQ.name || 'Sequence', steps: SEQ.steps}, null, 1); }
const seqFileName = () => `${(SEQ.name || 'sequence').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sequence'}.gfseq.json`;
// a sequence file: added to the saved sequences, and opened too when the working sequence is empty; the message says what happened
function seqImport(o){
  const name = seqName(o && o.name) || 'Imported sequence';
  const r = seqLibMerge([{name, saved: o && o.saved, steps: o && o.steps}]);
  if(!r.added && !r.dup) return r.full ? `There is no room for another saved sequence (${SEQ_LIB_MAX} at most).` : 'That sequence file has no steps this version can open.';
  const stored = saveSeqLib();
  const e = r.added ? SEQ_LIB[SEQ_LIB.length - 1] : SEQ_LIB[seqLibFind(name)];
  let t = r.added ? `Added "${e.name}" (${e.steps.length} step${e.steps.length === 1 ? '' : 's'}) to your saved sequences.` : `You already have "${e.name}" saved.`;
  if(!SEQ.steps.length){ seqLibLoad(SEQ_LIB.indexOf(e)); t += ' It is open now.'; }
  else if(SEQ.name !== e.name) t += ' Load it from Saved sequences.';
  return t + (stored ? '' : ' This browser is blocking storage, so it lasts for this session only.');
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
    <div class="hint">${n ? `<b>${n} step${n === 1 ? '' : 's'} · ${fmtDur(seqSeconds())}.</b> A step lasts its loop length × its loops. Set a step's <b>Loop</b> seconds on its row, or every step's at once with <b>Every step</b>; it starts as the look's <b>Loop length</b> (Timing &amp; output) when you add the step. A morph or a transition (crossfade, wipe, luma fade, iris, dip to black) fills the step's first loop; a morph only works between two looks of the same visualizer, transitions work between any. Export the whole thing from <b>Export…</b> → Whole sequence.` : 'Chain looks into a longer piece: set up a look, press <b>+ Add current look</b>, change it, add again. Each step plays its look\'s <b>Loop length</b> (Timing &amp; output) a whole number of times, so set that first.'}</div>
    ${seqSavedHtml(n)}`;
  sec.querySelector('#seqAdd').onclick = ()=>{ seqAdd(); buildPanel(); };
  const play = sec.querySelector('#seqPlay'); if(play) play.onclick = ()=>{ if(seqPlay) seqStop(); else seqStart(); };
  const clr = sec.querySelector('#seqClear'); if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ SEQ.steps = []; SEQ.name = ''; seqPlay = null; saveSeq(); buildPanel(); });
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
  wireSeqSaved(sec);
}
// the Saved sequences part of the Sequence tab: a name and Save, the saved list, and sequence files
function seqSavedHtml(n){
  const dirty = seqDirty();
  return `<div class="seqSaved">
    <div class="seqH">Saved sequences</div>
    <div class="seqSaveRow"><input type="text" id="seqNameIn" maxlength="60" spellcheck="false" value="${esc(SEQ.name)}" placeholder="Name this sequence" aria-label="Name to save the sequence under"><button id="seqSave" ${n ? '' : 'disabled title="Add a step first"'}>Save</button></div>
    ${SEQ_LIB.length ? `<div class="seqLib">${SEQ_LIB.map((e, i)=>{ const open = e.name === SEQ.name;
      return `<div class="seqLibRow${open ? ' on' : ''}" data-i="${i}"><button data-a="load" title="Open this sequence in place of the current one">${esc(e.name)}</button><span>${e.steps.length} step${e.steps.length === 1 ? '' : 's'} · ${fmtDur(seqSeconds(e.steps))}${open ? (dirty ? ' · open, changed' : ' · open') : ''}</span><button data-a="del" title="Delete this saved sequence" aria-label="Delete saved sequence ${esc(e.name)}">×</button></div>`; }).join('')}</div>` : ''}
    <div class="btns">${n ? '<button id="seqFileSave">Save sequence file</button>' : ''}<button id="seqFileLoad">Load sequence file…</button><input type="file" id="seqFile" accept=".json,application/json" hidden></div>
    <div class="hint" id="seqMsg">${SEQ_LIB.length ? `${SEQ_LIB.length} saved, kept in this browser.` : 'Nothing saved yet.'} <b>Save</b> keeps the steps above under a name; saving under the same name updates it. A sequence file holds one sequence for another browser or a backup, and <b>Save library file</b> (Look tab) takes them all.</div>
  </div>`;
}
// the panel is rebuilt after most actions, so find the message line again
function showSeqMsg(t){ const m = document.getElementById('seqMsg'); if(m){ m.textContent = t; m.scrollIntoView({block: 'nearest'}); } }
const STORE_NOTE = ' This browser is blocking storage, so it lasts for this session only.';
function wireSeqSaved(sec){
  const nameIn = sec.querySelector('#seqNameIn'), save = sec.querySelector('#seqSave');
  save.onclick = ()=>{
    const name = seqName(nameIn.value), k = seqLibFind(name);
    const go = ()=>{
      const r = seqLibSave(name);
      if(r !== 'saved'){ showSeqMsg(r === 'noname' ? 'Type a name to save the sequence under.' : r === 'full' ? `You have ${SEQ_LIB_MAX} saved sequences, the most there can be. Delete one first.` : 'Add a step first.'); return; }
      const stored = saveSeqLib(); buildPanel(); showSeqMsg(`Saved "${SEQ.name}".` + (stored ? '' : STORE_NOTE));
    };
    if(k >= 0 && SEQ_LIB[k].name.toLowerCase() !== SEQ.name.toLowerCase()) confirmDelete(save, go, 'Overwrite?');   // another saved sequence has that name
    else go();
  };
  saveOnEnter(nameIn, save);
  sec.querySelectorAll('.seqLibRow').forEach(row=>{
    const i = +row.dataset.i, load = row.querySelector('[data-a="load"]'), del = row.querySelector('[data-a="del"]');
    load.onclick = ()=>{
      const go = ()=>{ const name = SEQ_LIB[i].name; if(seqLibLoad(i)){ buildPanel(); showSeqMsg(`Opened "${name}".`); } };
      if(seqDirty()) confirmDelete(load, go, 'Replace unsaved?');   // the steps above have changes that are not saved anywhere
      else go();
    };
    del.onclick = ()=>confirmDelete(del, ()=>{ const name = SEQ_LIB[i].name; seqLibDelete(i); const stored = saveSeqLib(); buildPanel(); showSeqMsg(`Deleted "${name}".` + (stored ? '' : STORE_NOTE)); }, 'Delete?');
  });
  const fsave = sec.querySelector('#seqFileSave');
  if(fsave) fsave.onclick = async ()=>{ const fn = seqFileName(), r = await saveFile(fn, new Blob([seqFileText()], {type: 'application/json'})); showSeqMsg(r === 'saved' ? `Saved ${fn}.` : r === 'declined' ? 'Save cancelled.' : 'The sequence file could not be saved.'); };
  const file = sec.querySelector('#seqFile');
  sec.querySelector('#seqFileLoad').onclick = ()=>file.click();
  file.onchange = async ()=>{
    const f = file.files && file.files[0]; file.value = ''; if(!f) return;
    let o = null; try{ o = JSON.parse(await f.text()); }catch(e){}
    if(!o || o.kind !== 'sequence'){ showSeqMsg('That is not a sequence file.'); return; }
    const t = seqImport(o); buildPanel(); showSeqMsg(t);
  };
}
