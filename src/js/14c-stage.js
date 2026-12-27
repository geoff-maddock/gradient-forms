/* ============================================================================
   Stage (#198): up to 20 looks picked in advance (two banks of 10), each a
   complete look (all layers) with a name, a still, and its own way in: a cut, a
   morph (two looks of the same single visualizer) or a transition from
   09b-crossfade.js, over its own time. In stage mode (G) the number keys fire
   slots (Shift for 11–20) and [ ] step through them; a MIDI pad can fire a slot
   too. Firing during a transition starts from what is on screen, with no jump:
   a morph carries on from the blended values, a transition nests the running one.
   ========================================================================== */
const STAGE_KEY = 'gradientForms.stage.v1', STAGE_MAX = 20;
const STAGE_TRANS = ['cut', 'morph'].concat(XF_IDS);
let STAGE = {slots: []};   // slot: {name, trans: 'cut' | 'morph' | a crossfade kind, dur: seconds, look: {active, layers}, still: data URL or ''}
let stageLocked = false;
let stageMode = false;     // G: the number keys and [ ] fire slots instead of presets
let stageAt = -1;          // the slot last fired (highlighted, and where [ ] step from)
let stagePending = -1;
let stageOrigin=0, stageDue=0, stageBeat=null, stageReady=false;   // stageBeat: the beat a cue waits for
let stageEvents=[], stageCapture=null, stageReplay=null;
const STAGE_TIMING=['Immediate','Next loop','Next beat','Next bar (4 beats)','Manual'];
function stageBoundary(now,origin,bpm,beats){
  const period=60000*beats/bpm;
  return origin+(Math.floor((now-origin)/period+1e-9)+1)*period;
}
function stageSchedule(now){
  const mode=SETTINGS.stageQuant;
  stageBeat=null; stageDue=Infinity;
  if(mode!==2 && mode!==3) return;
  stageDue=stageBoundary(now,stageOrigin,stageBpm(),mode===3?4:1);
  stageBeat=Math.round((stageDue-stageOrigin)*stageBpm()/60000);
}
// the tempo or its phase moved: the waiting cue keeps its beat
function stageRetime(){
  if(stagePending>=0 && stageBeat!==null) stageDue=stageOrigin+stageBeat*60000/stageBpm();
}

// a stored or imported slot made safe: layers whose visualizer is gone are dropped, a slot with none left is skipped
function sanitizeSlot(o){
  if(!o || typeof o !== 'object' || !o.look || !Array.isArray(o.look.layers)) return null;
  const layers = o.look.layers.filter(l => l && typeof l === 'object' && l.st && typeof l.st === 'object' && sanitizeState(clone(l.st)));
  if(!layers.length) return null;
  const look = {active: Math.max(0, Math.min(layers.length - 1, o.look.active|0)), layers};
  const dur = +o.dur;
  return {
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : describeLook(look)).slice(0, 60),
    trans: STAGE_TRANS.includes(o.trans) ? o.trans : 'fade',
    dur: isFinite(dur) && dur > 0 ? Math.max(.1, Math.min(30, dur)) : 2,
    look,
    still: typeof o.still === 'string' && o.still.startsWith('data:image/') ? o.still : '',
  };
}
const sanitizeSlots = list => (Array.isArray(list) ? list : []).map(sanitizeSlot).filter(Boolean).slice(0, STAGE_MAX);
try{ const o = JSON.parse(localStorage.getItem(STAGE_KEY) || 'null'); if(o) STAGE.slots = sanitizeSlots(o.slots); }catch(e){}
function saveStage(){ if(SETTINGS.autoProject) scheduleProject(); try{ localStorage.setItem(STAGE_KEY, JSON.stringify({slots: STAGE.slots})); return true; }catch(e){ storageWarning(); return false; } }

// the picture on screen now, as a small still (the canvas keeps its last frame). A still is of the look, so Output effects are left out
function stageStill(){ try{ if(rackUsed().length && glReady()){ withoutRack(()=>draw(phase, performance.now()/1000)); requestDraw(); } return canvas.width && canvas.height ? thumbData(canvas, 0, 0, canvas.width, canvas.height) || '' : ''; }catch(e){ return ''; } }
function stageAdd(){
  if(STAGE.slots.length >= STAGE_MAX) return false;
  const look = lookOfNow();
  STAGE.slots.push({name: describeLook(look), trans: 'fade', dur: 2, look, still: stageStill()});
  saveStage();
  return true;
}
// replace slot i's look with the look as it is now, keeping its name, transition and time
function stageUpdate(i){
  const s = STAGE.slots[i]; if(!s) return false;
  s.look = lookOfNow(); s.still = stageStill();
  saveStage();
  return true;
}
function stageRename(i, name){
  const s = STAGE.slots[i]; if(!s) return false;
  s.name = String(name).trim().slice(0, 60) || describeLook(s.look);
  saveStage();
  return true;
}
function stageDup(i){
  const s = STAGE.slots[i]; if(!s || STAGE.slots.length >= STAGE_MAX) return false;
  STAGE.slots.splice(i + 1, 0, Object.assign(clone(s), {name: (s.name + ' copy').slice(0, 60)}));
  if(stageAt > i) stageAt++;
  if(stagePending > i) stagePending++;
  saveStage();
  return true;
}
function stageDel(i){
  if(!STAGE.slots[i]) return false;
  STAGE.slots.splice(i, 1);
  if(stageAt === i) stageAt = -1; else if(stageAt > i) stageAt--;
  stagePending = -1;
  saveStage();
  return true;
}
// move slot i to position j; the highlighted slot moves with it
function stageMove(i, j){
  const n = STAGE.slots.length;
  if(i < 0 || i >= n || j < 0 || j >= n || i === j) return false;
  const [s] = STAGE.slots.splice(i, 1); STAGE.slots.splice(j, 0, s);
  if(stageAt === i) stageAt = j; else if(i < stageAt && j >= stageAt) stageAt--; else if(i > stageAt && j <= stageAt) stageAt++;
  stagePending = -1;
  saveStage();
  return true;
}

// how a slot comes in from the look now: its morph only works from the same single visualizer, else it crossfades
function stageTransFor(slot, curLook){
  if(slot.trans === 'cut') return 'cut';
  if(slot.trans === 'morph') return canMorph({look: curLook}, slot) ? 'morph' : 'fade';
  return XF_IDS.includes(slot.trans) ? slot.trans : 'fade';
}
// Keys, MIDI and mouse all pass through this switch.
function stageFire(i, now){
  if(!STAGE.slots[i]) return false;
  if(recording) return false;
  stageReplay=null;
  if(!now && (SETTINGS.stageQuant>=2 || (SETTINGS.stageQuant===1 && playing))){
    stagePending=i; stageReady=false;
    stageSchedule(performance.now()); stageShow(); return true;
  }
  return stageGo(i);
}
function stageGo(i,slot=STAGE.slots[i]){
  if(!slot) return false;
  const firedAt=performance.now(), firedPhase=phase;
  const how = stageTransFor(slot, lookOfNow()), ms = slot.dur*1000;
  if(tlPlay) tlStop(true);   // the stage takes over from a playing timeline
  seqPlay = null; stagePending = -1; stageAt = i;
  if(how === 'morph'){   // from the values on screen (mid-morph too); a transition still running carries on underneath
    const target = layersFromLook(slot.look)[0].st;
    target.aspect = S.aspect; target.res = S.res;
    S.mo = target.mo; S.bank = target.bank;
    morph = {from: clone(S), to: target, t0: performance.now(), dur: Math.max(50, ms)};   // stepMorph carries it out
    buildPanel();
  } else {
    const from = how === 'cut' ? null : xfSnapshot();   // keeps a running transition nested, so nothing jumps
    const list = layersFromLook(slot.look); if(!list.length) return false;
    histRestoring = true;
    try{ CUR_SCENE = -1; setLayers(list, Math.max(0, Math.min(list.length - 1, slot.look.active|0))); }
    finally{ histRestoring = false; }
    if(from) startXfade(from, how, ms); else cancelXfade();
  }
  if(stageCapture!==null) storeStageEvent(slot,firedAt-stageCapture,firedPhase);
  stageShow();
  return true;
}
// the slot d places from the one last fired, wrapping; the first or last when none has been fired
function stageNext(d){
  const n = STAGE.slots.length; if(!n) return -1;
  return stageAt < 0 || stageAt >= n ? (d > 0 ? 0 : n - 1) : (stageAt + d + n) % n;
}
const stageStep = d => stageFire(stageNext(d));
// the main loop just wrapped: a slot waiting for it goes now
function stageOnLoop(){
  if(stagePending>=0 && SETTINGS.stageQuant===1 && stageReady) stageGo(stagePending);
}
function setStageMode(v){
  stageMode = !!v;
  if(!stageMode) stagePending = -1;
  buildPanel(); stageShow();
}

/* keys: what a key press does in stage mode (null: the key keeps its usual meaning) */
function stageKey(e){
  if(/^(Digit|Numpad)[0-9]$/.test(e.code || '')){ const d = +e.code.slice(-1); return {fire: (d === 0 ? 9 : d - 1) + (e.shiftKey ? 10 : 0)}; }
  if(e.key === ']' || e.key === 'ArrowRight') return {step: 1};
  if(e.key === '[' || e.key === 'ArrowLeft') return {step: -1};
  return null;
}
// the key that fires slot i, for labels: "1" … "0", "⇧1" … "⇧0"
const stageKeyName = i => i < 0 || i >= STAGE_MAX ? '' : (i >= 10 ? '⇧' : '') + ((i % 10) + 1) % 10;

/* the on-screen hint (stage mode only): a page element over the canvas, so never in an export or the output window, and hidden in clean output */
const stageHint = document.createElement('div');
stageHint.id = 'stgHint'; stageHint.setAttribute('role', 'status'); stageHint.hidden = true;
document.getElementById('stage').appendChild(stageHint);
function stageShow(){
  const n = STAGE.slots.length, cur = STAGE.slots[stageAt], wait = STAGE.slots[stagePending];
  stageHint.hidden = !stageMode;
  showStageCue(wait);
  if(stageMode) stageHint.innerHTML = `<b>Stage</b> ${n ? (cur ? `${stageAt + 1}/${n} · ${esc(cur.name)}` : `${n} slot${n === 1 ? '' : 's'}`) : 'no slots yet'}${wait ? ` · next: ${stagePending + 1} · ${esc(wait.name)} · ${esc(wait.trans)} <b id="queueStatus"></b>` : ''}<span>${K('1')}–${K('0')}${n > 10 ? ` ${K('⇧1')}–${K('⇧0')}` : ''} fire · ${K('[', ']')} step · ${K('G')} exit</span>`;
  panel.querySelectorAll('.stgSlot').forEach(r => { const i = +r.dataset.i; r.classList.toggle('on', i === stageAt); r.classList.toggle('wait', i === stagePending); });
}

/* file and sequence */
function stageFileText(){ return JSON.stringify({app: 'gradient-forms', kind: 'stage', v: 1, saved: new Date().toISOString(), slots: STAGE.slots}, null, 1); }
// add a stage file's slots after yours, skipping looks you already have; the message says what happened
function stageImport(o){
  const add = sanitizeSlots(o && o.slots), seen = new Set(STAGE.slots.map(s => JSON.stringify(s.look)));
  let n = 0, full = 0, dup = 0;
  for(const s of add){
    const k = JSON.stringify(s.look);
    if(seen.has(k)){ dup++; continue; }
    if(STAGE.slots.length >= STAGE_MAX){ full++; continue; }
    seen.add(k); STAGE.slots.push(s); n++;
  }
  const stored = saveStage();
  return `Added ${n} stage slot${n === 1 ? '' : 's'}` + (dup ? `, skipped ${dup} you already had` : '') + (full ? `; ${full} did not fit (${STAGE_MAX} at most)` : '') + '.' + (stored ? '' : ' This browser is blocking storage, so they last for this session only.');
}
// the stage as sequence steps: each slot plays two loops, entering the way it would live (a sequence transition fills its first loop)
function stageToSteps(slots){
  const steps = slots.map(s => ({name: s.name, loops: 2, trans: s.trans, look: clone(s.look)}));
  steps.forEach((st, k)=>{ if(k === 0 || (st.trans === 'morph' && !canMorph(steps[k - 1], st))) st.trans = k === 0 ? 'cut' : 'fade'; });
  return steps;
}
// sequence steps as slots (the first 20): a step's transition time is its first loop
function stepsToSlots(steps){
  return steps.slice(0, STAGE_MAX).map(st => sanitizeSlot({name: st.name, trans: st.trans === 'cut' || st.trans === 'morph' || XF_IDS.includes(st.trans) ? st.trans : 'fade', dur: Math.min(30, stepLoopSec(st)), look: clone(st.look), still: ''})).filter(Boolean);
}

/* stills for slots that came without one (from a file or the sequence): drawn like the layer stills, one per idle frame */
function stageThumbStep(){
  const first = document.querySelector('.stgSlot .stgTh'); if(!first || !first.offsetParent) return false;
  for(const s of STAGE.slots){
    if(s.still || s._noStill) continue;
    const l = s.look.layers.find(l => l.on !== false && SCENES[l.st.scene] && !isFx(l.st.scene)), st = l && sanitizeState(clone(l.st));
    if(!st){ Object.defineProperty(s, '_noStill', {value: true, configurable: true}); continue; }   // not enumerable: never saved
    if(programState(st.scene) !== 'ready'){ if(!progCache[st.scene] && pscExt && !Object.keys(progPending).length) startProgram(st.scene); continue; }
    st.aspect = 1; st.mo = null;
    s.still = renderThumb(st) || '';
    if(!s.still) Object.defineProperty(s, '_noStill', {value: true, configurable: true});
    saveStage();
    const el = document.querySelector(`.stgSlot[data-i="${STAGE.slots.indexOf(s)}"] .stgTh`);
    if(el && s.still) el.style.backgroundImage = `url(${s.still})`;
    return true;
  }
  return false;
}

/* panel section: first on the Live tab, above output, MIDI and Transitions */
function buildStageSection(){
  const sec = section('Stage', true), n = STAGE.slots.length;
  const transOpts = s => `<option value="cut" ${s.trans === 'cut' ? 'selected' : ''}>Cut</option><option value="morph" ${s.trans === 'morph' ? 'selected' : ''} title="Between looks of the same single visualizer; otherwise it crossfades">Morph</option>${XF_KINDS.map(([v, t])=>`<option value="${v}" ${s.trans === v ? 'selected' : ''}>${t}</option>`).join('')}`;
  sec.innerHTML = `
    <div class="btns stgTop"><button id="stgMode" class="${stageMode ? 'on' : ''}" aria-pressed="${stageMode}" title="${stageMode ? 'On: ' : ''}In stage mode the number keys fire slots (Shift for 11–20) and [ ] step through them (G)">Stage mode <kbd>G</kbd></button><button id="stgLock" aria-pressed="${stageLocked}">${stageLocked?'Unlock slots':'Lock slots'}</button><button id="stgAdd" ${n >= STAGE_MAX ? `disabled title="${STAGE_MAX} slots at most"` : 'title="Saves the look as it is now, every layer"'}>+ Add current look</button></div>
    <div class="stgList">${STAGE.slots.map((s, i)=>`<div class="stgSlot${i === stageAt ? ' on' : ''}${i === stagePending ? ' wait' : ''}" data-i="${i}">
        <button class="stgFire" draggable="true" title="Fire this slot${stageKeyName(i) ? ` (${stageKeyName(i)} in stage mode)` : ''}. Drag to reorder." aria-label="Fire slot ${i + 1}: ${esc(s.name)}"><span class="stgTh"${s.still ? ` style="background-image:url(${s.still})"` : ''}></span><span class="stgNo">${stageKeyName(i)}</span></button>
        <div class="stgBody">
          <input type="text" class="stgName" value="${esc(s.name)}" maxlength="60" spellcheck="false" aria-label="Name of slot ${i + 1}">
          <div class="stgCtl"><select data-a="trans" aria-label="How slot ${i + 1} comes in">${transOpts(s)}</select><label title="How long the morph or transition takes">${s.trans === 'cut' ? '' : `<input type="number" min="0.1" max="30" step="0.1" value="${+s.dur.toFixed(2)}" data-a="dur" aria-label="Seconds for slot ${i + 1}"> s`}</label></div>
          <div class="stgAct"><button data-a="upd" title="Replace this slot with the look as it is now. Keeps its name, transition and time." aria-label="Update slot ${i + 1} to the current look">Update</button><button data-a="up" title="Move earlier" aria-label="Move slot ${i + 1} earlier" ${i === 0 ? 'disabled' : ''}>↑</button><button data-a="dn" title="Move later" aria-label="Move slot ${i + 1} later" ${i === n - 1 ? 'disabled' : ''}>↓</button><button data-a="dup" title="Duplicate" aria-label="Duplicate slot ${i + 1}" ${n >= STAGE_MAX ? 'disabled' : ''}>⧉</button><button data-a="x" title="Remove" aria-label="Remove slot ${i + 1}">×</button></div>
        </div>
      </div>`).join('')}</div>
    <div class="hint">${n ? `<b>${n} of ${STAGE_MAX} slots.</b> Click a still, press its key in stage mode, or right-click it to learn a MIDI pad. A morph only works between looks of the same single visualizer; anything else crossfades. Firing during a transition carries on from what is on screen.` : 'Gather looks to play live: set one up, press <b>+ Add current look</b>, then fire it with a click, its number key in <b>Stage mode</b> (G), or a MIDI pad.'}</div>
    <div class="btns stgFiles">${n ? '<button id="stgSave">Save stage file</button>' : ''}<button id="stgLoad">Load stage file…</button><input type="file" id="stgFile" accept=".json,application/json" hidden>${n ? '<button id="stgToSeq" class="adv" title="Replace the sequence with these looks, two loops each">Send to sequence</button>' : ''}${SEQ.steps.length ? '<button id="stgFromSeq" title="Replace the stage with the sequence\'s looks (the first 20)">Load sequence</button>' : ''}${n ? '<button id="stgClear">Clear</button>' : ''}</div>
    <div class="hint" id="stgMsg" hidden></div>`;
  buildStageCue(sec);
  const msg = t=>{ const m = sec.querySelector('#stgMsg'); if(m){ m.hidden = !t; m.textContent = t || ''; } };
  sec.querySelector('#stgLock').onclick=()=>{ stageLocked=!stageLocked; buildPanel(); };
  if(stageLocked){
    sec.querySelectorAll('#stgAdd, .stgBody input, .stgBody select, .stgBody button, .stgFiles button:not(#stgSave)').forEach(el=>el.disabled=true);
    sec.querySelectorAll('.stgFire').forEach(el=>el.draggable=false);
    sec.addEventListener('drop', e=>{e.stopPropagation(); e.preventDefault();},true);
  }
  sec.querySelector('#stgMode').onclick = ()=>setStageMode(!stageMode);
  sec.querySelector('#stgAdd').onclick = ()=>{ stageAdd(); buildPanel(); };
  const save = sec.querySelector('#stgSave');
  if(save) save.onclick = async ()=>{ const r = await saveFile('gradient-forms-stage.json', new Blob([stageFileText()], {type: 'application/json'})); msg(r === 'saved' ? 'Saved gradient-forms-stage.json.' : r === 'declined' ? 'Save cancelled.' : 'The stage file could not be saved.'); };
  const file = sec.querySelector('#stgFile');
  sec.querySelector('#stgLoad').onclick = ()=>file.click();
  file.onchange = async ()=>{
    const f = file.files && file.files[0]; file.value = ''; if(!f) return;
    let o = null; try{ o = JSON.parse(await f.text()); }catch(e){}
    if(!o || o.kind !== 'stage'){ msg('That is not a stage file.'); return; }
    const t = stageImport(o); buildPanel(); showStageMsg(t);
  };
  const toSeq = sec.querySelector('#stgToSeq');
  if(toSeq) toSeq.onclick = ()=>{ const go = ()=>{ SEQ.steps = stageToSteps(STAGE.slots); SEQ.name = ''; seqPlay = null; saveSeq(); buildPanel(); showStageMsg(`The sequence now has these ${SEQ.steps.length} looks.`); }; if(SEQ.steps.length) confirmDelete(toSeq, go, 'Replace sequence?'); else go(); };
  const fromSeq = sec.querySelector('#stgFromSeq');
  if(fromSeq) fromSeq.onclick = ()=>{ const go = ()=>{ STAGE.slots = stepsToSlots(SEQ.steps); stageAt = -1; stagePending = -1; saveStage(); buildPanel(); showStageMsg(`The stage now has the sequence's ${STAGE.slots.length} looks.`); }; if(n) confirmDelete(fromSeq, go, 'Replace stage?'); else go(); };
  const clr = sec.querySelector('#stgClear');
  if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ STAGE.slots = []; stageAt = -1; stagePending = -1; saveStage(); buildPanel(); });
  let dragFrom = -1;
  sec.querySelectorAll('.stgSlot').forEach(row=>{
    const i = +row.dataset.i, fire = row.querySelector('.stgFire');
    fire.onclick = ()=>stageFire(i);
    fire.ondragstart = e=>{ dragFrom = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); };
    row.ondragover = e=>{ if(dragFrom >= 0){ e.preventDefault(); row.classList.add('drop'); } };
    row.ondragleave = ()=>row.classList.remove('drop');
    row.ondrop = e=>{ e.preventDefault(); e.stopPropagation(); row.classList.remove('drop'); const from = dragFrom; dragFrom = -1; if(stageMove(from, i)) buildPanel(); };
    fire.ondragend = ()=>{ dragFrom = -1; };
    const name = row.querySelector('.stgName');
    name.onchange = ()=>{ stageRename(i, name.value); name.value = STAGE.slots[i].name; stageShow(); };
    name.onkeydown = e=>{ if(e.key === 'Enter') name.blur(); };
    row.querySelector('[data-a="trans"]').onchange = e=>{ STAGE.slots[i].trans = e.target.value; saveStage(); buildPanel(); };
    const dur = row.querySelector('[data-a="dur"]');
    if(dur) dur.onchange = ()=>{ const v = +dur.value; STAGE.slots[i].dur = isFinite(v) && v > 0 ? Math.max(.1, Math.min(30, v)) : 2; dur.value = +STAGE.slots[i].dur.toFixed(2); saveStage(); stageShow(); };
    row.querySelector('[data-a="upd"]').onclick = ()=>{ stageUpdate(i); buildPanel(); };
    row.querySelector('[data-a="dup"]').onclick = ()=>{ stageDup(i); buildPanel(); };
    row.querySelector('[data-a="x"]').onclick = ()=>{ stageDel(i); buildPanel(); };
    row.querySelector('[data-a="up"]').onclick = ()=>{ stageMove(i, i - 1); buildPanel(); };
    row.querySelector('[data-a="dn"]').onclick = ()=>{ stageMove(i, i + 1); buildPanel(); };
  });
  stageShow();
}
// the panel is rebuilt after loading, so find the message line again
function showStageMsg(t){ const m = document.getElementById('stgMsg'); if(m){ m.hidden = false; m.textContent = t; m.scrollIntoView({block: 'nearest'}); } }
