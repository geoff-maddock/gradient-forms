/* ============================================================================
   Live performance: clean output (panels hidden, canvas fills the screen,
   fullscreen where the browser allows), an output window that mirrors the
   canvas for a projector while the controls stay here, and Web MIDI learn
   (click a control, move a knob or hit a pad, and it is mapped; mappings are
   kept in SETTINGS).
   ========================================================================== */
let liveOn = false;
function setLive(v){
  liveOn = !!v;
  document.body.classList.toggle('live', liveOn);
  const fs = document.fullscreenElement;
  if(liveOn && !fs && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>{});   // an embedded page may not be allowed: clean output still fills the frame
  if(!liveOn && fs && document.exitFullscreen) document.exitFullscreen().catch(()=>{});
  const b = document.getElementById('liveBtn'); if(b) b.classList.toggle('on', liveOn);
  resize();
}
// leaving browser fullscreen (Esc) leaves clean output too
document.addEventListener('fullscreenchange', ()=>{ if(!document.fullscreenElement && liveOn) setLive(false); });

/* output window: a popup with one 2D canvas; each drawn frame is copied into it. While it is open the
   main canvas renders at the window's size (so a projector gets full resolution) and is scaled down here. */
let outWin = null, outCtx = null;
function outLongSide(){
  if(!outWin || outWin.closed) return 0;
  try{ return Math.max(outWin.innerWidth, outWin.innerHeight)*Math.min(outWin.devicePixelRatio || 1, 2); }catch(e){ return 0; }
}
function openOutput(){
  if(outWin && !outWin.closed){ try{ outWin.focus(); }catch(e){} return 'open'; }
  const w = window.open('', 'gradientFormsOutput', 'popup,width=1280,height=720');
  if(!w) return 'blocked';
  try{
    const d = w.document;
    d.title = 'Gradient Forms · output';
    d.body.innerHTML = '';
    const st = d.createElement('style');
    st.textContent = 'html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:none}canvas{width:100vw;height:100vh;object-fit:contain;display:block}';
    d.head.appendChild(st);
    const cv = d.createElement('canvas'); d.body.appendChild(cv);
    // double-click (or F) in the output window: fullscreen there, on the projector
    const fsToggle = ()=>{ if(d.fullscreenElement) d.exitFullscreen().catch(()=>{}); else d.documentElement.requestFullscreen().catch(()=>{}); };
    cv.addEventListener('dblclick', fsToggle);
    w.addEventListener('keydown', e=>{ if(e.key === 'f' || e.key === 'F') fsToggle(); });
    w.addEventListener('resize', ()=>resize());
    outCtx = cv.getContext('2d');
  }catch(e){ try{ w.close(); }catch(e2){} return 'denied'; }
  outWin = w;
  resize(); requestDraw();
  return 'open';
}
function closeOutput(){ if(outWin && !outWin.closed){ try{ outWin.close(); }catch(e){} } outWin = null; outCtx = null; resize(); }
// called by the render loop after a frame is drawn
function mirrorOut(){
  if(!outWin) return;
  if(outWin.closed){ outWin = null; outCtx = null; resize(); if(panel.querySelector('#outBtn')) buildPanel(); return; }
  if(!outCtx) return;
  const cv = outCtx.canvas;
  if(cv.width !== canvas.width || cv.height !== canvas.height){ cv.width = canvas.width; cv.height = canvas.height; }
  try{ outCtx.drawImage(canvas, 0, 0); }catch(e){}
}
// how much sharper the main canvas renders while the output window is open (resize() multiplies by it)
function outScale(cssW, cssH, dpr){
  const L = outLongSide(); if(!L) return 1;
  return Math.max(1, Math.min(4096, L)/Math.max(1, Math.max(cssW, cssH)*dpr));
}

/* MIDI: messages are keyed 'cc:<channel>:<number>' or 'note:<channel>:<number>' */
const midiKey = (type, ch, n) => `${type}:${ch}:${n}`;
const midiName = k => { const [t, ch, n] = k.split(':'); return `${t === 'cc' ? 'CC' : 'Note'} ${n} · ch ${+ch + 1}`; };
if(!Array.isArray(SETTINGS.midi)) SETTINGS.midi = [];   // [{key, target}]
let midiAccess = null, midiState = 'off', midiLearn = null, midiLast = '';   // midiLearn: {target} while learning
// parse one raw MIDI message: note-on with velocity 0 counts as note-off
function parseMidi(data){
  const [st, a, b] = data, type = st & 0xf0, ch = st & 0x0f;
  if(type === 0xb0) return {key: midiKey('cc', ch, a), v: b/127, on: b >= 64};
  if(type === 0x90 && b > 0) return {key: midiKey('note', ch, a), v: b/127, on: true, press: true};
  if(type === 0x80 || type === 0x90) return {key: midiKey('note', ch, a), v: 0, on: false};
  return null;
}
async function connectMidi(){
  if(!navigator.requestMIDIAccess){ midiState = 'unsupported'; return; }
  try{
    midiAccess = await navigator.requestMIDIAccess();
    const hook = ()=>{ for(const inp of midiAccess.inputs.values()) inp.onmidimessage = e=>onMidi(e.data); };
    hook(); midiAccess.onstatechange = ()=>{ hook(); if(panel.querySelector('#midiState')) buildPanel(); };
    midiState = 'on';
  }catch(e){ midiState = 'denied'; }
}
const midiInputs = () => midiAccess ? [...midiAccess.inputs.values()].map(i => i.name || 'MIDI input') : [];
// what a mapped control points at: a slider of the current look, or a button
function targetOf(el){
  const row = el.closest('.row'), bankBtn = el.closest('#bank button'), vis = el.closest('#presets li[role=button]');
  if(row && panel.contains(row)){
    const ctl = row.querySelector('input[type=range], input[type=checkbox]');
    const reg = sliderReg.find(r => r.row === row) || (ctl && sliderReg.find(r => r.r === ctl || r.cb === ctl));
    if(!reg) return null;
    const scope = reg.obj === S.p ? 'p' : reg.obj === S.g ? 'g' : reg.obj === S.bg ? 'bg' : reg.obj === S.text ? 'text' : LAYERS[ACTIVE] && reg.obj === LAYERS[ACTIVE] ? 'layer' : null;
    if(!scope) return null;
    const label = row.querySelector('label').textContent;
    if(reg.def) return {t: 'slider', scope, id: reg.id, min: reg.def[2], max: reg.def[3], step: 1, label};   // a mode row: a knob steps through the modes
    return ctl.type === 'checkbox' ? {t: 'slider', scope, id: reg.id, min: 0, max: 1, step: 1, label} : {t: 'slider', scope, id: reg.id, min: +ctl.min, max: +ctl.max, step: +ctl.step || 0, label};
  }
  if(bankBtn) return {t: 'preset', i: +bankBtn.dataset.i, label: `Preset ${+bankBtn.dataset.i + 1}`};
  if(vis){ const name = vis.querySelector('span').textContent, id = VIS_ORDER.find(v => SCENES[v].name === name); return id ? {t: 'vis', id, label: name} : null; }
  const btn = el.closest('button[id], input[type=checkbox][id]');
  if(btn && !['midiLearn', 'midiConnect'].includes(btn.id) && !btn.id.startsWith('midiX')) return {t: 'click', sel: '#' + btn.id, label: (btn.textContent || btn.closest('label')?.textContent || btn.id).trim().slice(0, 40)};
  return null;
}
function targetObj(scope){ return scope === 'p' ? S.p : scope === 'g' ? S.g : scope === 'bg' ? S.bg : scope === 'text' ? S.text : scope === 'layer' ? LAYERS[ACTIVE] : null; }
// set a mapped slider from a 0..1 amount, using the current visualizer's range where it has the same control
function applySlider(tg, v){
  const obj = targetObj(tg.scope); if(!obj || obj[tg.id] === undefined) return false;
  const def = tg.scope === 'p' ? SCENES[S.scene].params.find(d => d[0] === tg.id) : tg.scope === 'g' ? GLOBAL.find(d => d[0] === tg.id) : null;
  const min = def ? def[2] : tg.min, max = def ? def[3] : tg.max, step = def ? def[4] : tg.step;
  let x = min + (max - min)*Math.max(0, Math.min(1, v));
  if(step > 0) x = Math.round((x - min)/step)*step + min;
  obj[tg.id] = +x.toFixed(6);
  return true;
}
function runTarget(tg, m){
  if(tg.t === 'slider'){ if(applySlider(tg, m.v)){ cancelMorph(); refreshSliders(); requestDraw(); saveHashSoon(); } return; }
  if(!m.press && !(m.key.startsWith('cc') && m.on)) return;   // buttons fire on a pad hit (or a CC pressed past half)
  if(tg.t === 'preset') loadBank(tg.i);
  else if(tg.t === 'vis' && SCENES[tg.id]) selectVisualizer(tg.id);
  else if(tg.t === 'click'){ const el = document.querySelector(tg.sel); if(el) el.click(); }
}
const ccWasOn = {};
function onMidi(data){
  const m = parseMidi(data); if(!m) return;
  if(m.key.startsWith('cc')){ const was = ccWasOn[m.key]; ccWasOn[m.key] = m.on; if(was && m.on) m.on = 'held'; }   // a CC button fires once per press
  midiLast = midiName(m.key);
  const ls = document.getElementById('midiLast'); if(ls) ls.textContent = 'Last: ' + midiLast;
  if(midiLearn && midiLearn.target && (m.press || m.key.startsWith('cc'))){
    SETTINGS.midi = SETTINGS.midi.filter(x => x.key !== m.key && JSON.stringify(x.target) !== JSON.stringify(midiLearn.target));
    SETTINGS.midi.push({key: m.key, target: midiLearn.target});
    saveSettings(); midiLearn = {target: null}; clearLearnMark(); buildPanel();
    return;
  }
  for(const x of SETTINGS.midi) if(x.key === m.key) runTarget(x.target, m.on === 'held' ? Object.assign({}, m, {on: false}) : m);
}
function clearLearnMark(){ document.querySelectorAll('.learnSel').forEach(e => e.classList.remove('learnSel')); }
// while learning, a click picks the control instead of using it
document.addEventListener('click', e=>{
  if(!midiLearn || e.target.closest('.liveSec')) return;
  const tg = targetOf(e.target); if(!tg) return;
  e.preventDefault(); e.stopPropagation();
  midiLearn.target = tg; clearLearnMark();
  (e.target.closest('.row, #bank button, #presets li, button, input') || e.target).classList.add('learnSel');
  const s = document.getElementById('midiLearnMsg'); if(s) s.textContent = `Now move a knob or hit a pad for: ${tg.label}`;
}, true);

function buildLiveSection(){
  const sec = section('Live', true);   // it has its own tab
  sec.classList.add('liveSec');
  const outOpen = !!(outWin && !outWin.closed);
  const stateText = {off: 'Not connected.', on: midiInputs().length ? 'Inputs: ' + midiInputs().join(', ') : 'Connected, but no MIDI inputs found. Plug one in.', unsupported: 'This browser has no Web MIDI (Chrome and Edge have it).', denied: 'MIDI was blocked. An embedded page may not be allowed to use it: open the HTML file on its own.'}[midiState];
  sec.innerHTML = `
    <div class="btns"><button id="liveGo" class="${liveOn ? 'on' : ''}" title="Hide the panels and fill the screen (F)">Clean output <kbd>F</kbd></button><button id="outBtn" class="${outOpen ? 'on' : ''}">${outOpen ? 'Close output window' : 'Open output window'}</button></div>
    <div class="hint" id="outMsg">${outOpen ? 'The output window mirrors the canvas at its own size. Drag it to the projector and double-click it (or press F there) for fullscreen.' : 'An output window mirrors the canvas for a projector or second screen while the controls stay here.'}</div>
    <div class="hint" style="margin-top:8px"><b>MIDI</b> · <span id="midiState">${esc(stateText)}</span> <span id="midiLast">${midiLast ? 'Last: ' + esc(midiLast) : ''}</span></div>
    <div class="btns">${midiState === 'on' ? '' : '<button id="midiConnect">Connect MIDI</button>'}<button id="midiLearn" class="${midiLearn ? 'on' : ''}" ${midiState === 'on' ? '' : 'disabled'}>${midiLearn ? 'Done learning' : 'MIDI learn'}</button></div>
    <div class="hint" id="midiLearnMsg">${midiLearn ? (midiLearn.target ? `Now move a knob or hit a pad for: ${esc(midiLearn.target.label)}` : 'Click a slider, a preset, a visualizer or a button, then move a knob or hit a pad.') : 'Learn: click a control, then move a knob (sliders) or hit a pad (presets, visualizers, buttons such as Pause or Randomise).'}</div>
    ${SETTINGS.midi.length ? `<div class="midiMap">${SETTINGS.midi.map((x, i)=>`<div class="midiRow"><span>${esc(midiName(x.key))}</span><span>→ ${esc(x.target.label || x.target.id || '')}</span><button id="midiX${i}" data-i="${i}" title="Remove this mapping" aria-label="Remove mapping ${i + 1}">×</button></div>`).join('')}</div>
    <div class="btns"><button id="midiClear">Clear mappings</button></div>` : ''}`;
  sec.querySelector('#liveGo').onclick = ()=>setLive(!liveOn);
  sec.querySelector('#outBtn').onclick = ()=>{
    if(outOpen){ closeOutput(); buildPanel(); return; }
    const r = openOutput();
    if(r === 'open') buildPanel();
    else sec.querySelector('#outMsg').textContent = r === 'blocked' ? 'The browser blocked the window. Allow pop-ups for this page, or open the HTML file on its own.' : 'The window opened but this embedded page can\'t draw into it. Open the HTML file on its own for an output window.';
  };
  const mc = sec.querySelector('#midiConnect'); if(mc) mc.onclick = async ()=>{ await connectMidi(); buildPanel(); };
  sec.querySelector('#midiLearn').onclick = ()=>{ midiLearn = midiLearn ? null : {target: null}; clearLearnMark(); buildPanel(); };
  sec.querySelectorAll('.midiRow button').forEach(b => b.onclick = ()=>{ SETTINGS.midi.splice(+b.dataset.i, 1); saveSettings(); buildPanel(); });
  const clr = sec.querySelector('#midiClear'); if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ SETTINGS.midi = []; saveSettings(); buildPanel(); });
}
document.getElementById('liveBtn').onclick = ()=>setLive(!liveOn);
