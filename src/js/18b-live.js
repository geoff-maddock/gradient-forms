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
  syncDrawPad();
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
    const cv = d.createElement('canvas'); cv.style.transition='opacity .5s'; d.body.appendChild(cv);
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
  if(cv.style.opacity !== canvas.style.opacity) cv.style.opacity = canvas.style.opacity;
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
    const hook = ()=>{ for(const inp of midiAccess.inputs.values()) inp.onmidimessage = e=>midiMessage(inp, e); };   // clock messages go to the tempo (14c2-tempo.js)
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
    const scope = reg.obj === S.p ? 'p' : reg.obj === S.g ? 'g' : reg.obj === S.bg ? 'bg' : reg.obj === S.text ? 'text' : LAYERS[ACTIVE] && reg.obj === LAYERS[ACTIVE] ? 'layer' : rackScope(reg.obj);
    if(!scope) return null;
    const label = row.querySelector('label').textContent;
    if(reg.def) return {t: 'slider', scope, id: reg.id, min: reg.def[2], max: reg.def[3], step: 1, label};   // a mode row: a knob steps through the modes
    return ctl.type === 'checkbox' ? {t: 'slider', scope, id: reg.id, min: 0, max: 1, step: 1, label} : {t: 'slider', scope, id: reg.id, min: +ctl.min, max: +ctl.max, step: +ctl.step || 0, label};
  }
  if(bankBtn) return {t: 'preset', i: +bankBtn.dataset.i, label: `Preset ${+bankBtn.dataset.i + 1}`};
  const slot = el.closest('.stgSlot .stgFire');
  if(slot){ const i = +slot.closest('.stgSlot').dataset.i; return {t: 'stage', i, label: `Stage slot ${i + 1}`}; }
  if(vis){ const name = vis.querySelector('span').textContent, id = VIS_ORDER.find(v => SCENES[v].name === name); return id ? {t: 'vis', id, label: name} : null; }
  const held = el.closest('.fxSlot [data-a=hold]');
  if(held){ const i = +held.closest('.fxSlot').dataset.i; return {t: 'fxHold', i, label: `Hold effect ${i + 1}`}; }
  const sw = el.closest('.fxSlot button[id^=fxOn]');
  if(sw){ const i = +sw.closest('.fxSlot').dataset.i; return {t: 'click', sel: '#' + sw.id, label: `Effect ${i + 1} on / off`}; }
  const btn = el.closest('button[id], input[type=checkbox][id]');
  if(btn && !['midiLearn', 'midiConnect'].includes(btn.id) && !btn.id.startsWith('midiX')) return {t: 'click', sel: '#' + btn.id, label: (btn.textContent || btn.closest('label')?.textContent || btn.id).trim().slice(0, 40)};
  return null;
}
function targetObj(scope){ return scope === 'p' ? S.p : scope === 'g' ? S.g : scope === 'bg' ? S.bg : scope === 'text' ? S.text : scope === 'layer' ? LAYERS[ACTIVE] : rackObj(scope); }
// set a mapped slider from a 0..1 amount, using the current visualizer's range where it has the same control
function applySlider(tg, v){
  const obj = targetObj(tg.scope); if(!obj || obj[tg.id] === undefined) return false;
  const def = tg.scope === 'p' ? SCENES[S.scene].params.find(d => d[0] === tg.id) : tg.scope === 'g' ? GLOBAL.find(d => d[0] === tg.id) : null;
  const min = def ? def[2] : tg.min, max = def ? def[3] : tg.max, step = def ? def[4] : tg.step;
  let x = min + (max - min)*Math.max(0, Math.min(1, v));
  if(step > 0) x = Math.round((x - min)/step)*step + min;
  obj[tg.id] = +x.toFixed(6);
  if(/^fx/.test(tg.scope)) rackSave();   // an output effect: 12g-output-rack.js
  return true;
}
const pickupState = new Map();
function runTarget(tg, m){
  if(tg.t==='slider' && SETTINGS.pickup && m.key.startsWith('cc')){
    const obj=targetObj(tg.scope);
    if(!obj || !(tg.max>tg.min)) return;
    const def=tg.scope==='p' ? SCENES[S.scene].params.find(d=>d[0]===tg.id) : null;
    const min=def?def[2]:tg.min, max=def?def[3]:tg.max;
    const target=(obj[tg.id]-min)/(max-min);
    const old=pickupState.get(m.key), diff=m.v-target;
    const acquired=Math.abs(diff)<.015 || (old && old.obj===obj && old.value===obj[tg.id] && (old.acquired || diff*old.diff<=0));
    const state={obj,value:obj[tg.id],diff,acquired};
    pickupState.set(m.key,state);
    if(!acquired) return;
    if(applySlider(tg,m.v)){ state.value=obj[tg.id]; cancelMorph(); refreshSliders(); requestDraw(); saveHashSoon(); }
    return;
  }
  if(tg.t === 'slider'){ if(applySlider(tg, m.v)){ cancelMorph(); refreshSliders(); requestDraw(); saveHashSoon(); } return; }
  if(tg.t === 'fxHold'){ rackHold(tg.i, 'midi', m.key.startsWith('cc') ? m.v >= .5 : !!m.on); return; }   // down and up both count
  if(!m.press && !(m.key.startsWith('cc') && m.on)) return;   // buttons fire on a pad hit (or a CC pressed past half)
  if(tg.t === 'preset') loadBank(tg.i);
  else if(tg.t === 'vis' && SCENES[tg.id]) selectVisualizer(tg.id);
  else if(tg.t === 'click'){ const el = document.querySelector(tg.sel); if(el) el.click(); }
  else if(tg.t === 'stage') stageFire(tg.i);
}
const ccWasOn = {};
function onMidi(data){
  if(!expEl.hidden || document.activeElement?.closest?.('dialog[open]')) return;
  const m = parseMidi(data); if(!m) return;
  if(m.key.startsWith('cc')){ const was = ccWasOn[m.key]; ccWasOn[m.key] = m.on; if(was && m.on) m.on = 'held'; }   // a CC button fires once per press
  midiLast = midiName(m.key);
  const ls = document.getElementById('midiLast'); if(ls) ls.textContent = 'Last: ' + midiLast;
  if(midiLearn && midiLearn.target && (m.press || m.key.startsWith('cc'))){
    SETTINGS.midi = SETTINGS.midi.filter(x => x.key !== m.key && JSON.stringify(x.target) !== JSON.stringify(midiLearn.target));
    SETTINGS.midi.push({key: m.key, target: midiLearn.target});
    const once = midiLearn.once;   // learnt from a control's menu: one mapping, then back to normal
    saveSettings(); midiLearn = once ? null : {target: null}; clearLearnMark(); learnHint(null); buildPanel(); buildPresetList();
    if(once) learnHint(`Learnt: ${midiName(m.key)} → ${SETTINGS.midi[SETTINGS.midi.length - 1].target.label}`, 1800);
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

/* Right-click a control (#75), or long-press it, or Shift+F10 / the menu key on it: Learn MIDI,
   Forget MIDI, Reset to preset. Mapped controls carry a small MIDI badge. */
const sameTarget = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const midiFor = (maps, tg) => maps.filter(x => sameTarget(x.target, tg));
function forgetMidi(maps, tg){ return maps.filter(x => !sameTarget(x.target, tg)); }
// a slider's value in the preset as saved (layer settings go back to their defaults); undefined when there's nothing to reset to
function presetValueFor(tg, ps){
  if(!tg) return undefined;
  if(/^fx/.test(tg.scope)) return rackReset(tg.scope, tg.id);   // only sliders and switches carry a scope
  const src = tg.scope === 'p' ? ps.p : tg.scope === 'g' ? ps.g : tg.scope === 'bg' ? ps.bg : tg.scope === 'text' ? ps.text : tg.scope === 'layer' ? LAYER_DEFAULTS : null;
  return src ? src[tg.id] : undefined;
}
const ctlMenu = document.createElement('div');
ctlMenu.id = 'ctlMenu'; ctlMenu.className = 'pop menu'; ctlMenu.setAttribute('role', 'menu'); ctlMenu.hidden = true;
document.body.appendChild(ctlMenu);
const learnBox = document.createElement('div');
learnBox.id = 'learnHint'; learnBox.setAttribute('role', 'status'); learnBox.hidden = true;
document.body.appendChild(learnBox);
let learnHintTimer = null;
function learnHint(text, ms){
  clearTimeout(learnHintTimer);
  if(!text){ learnBox.hidden = true; return; }
  learnBox.innerHTML = `<span>${esc(text)}</span>${ms ? '' : '<button id="learnCancel">Cancel</button>'}`;
  learnBox.hidden = false;
  const c = learnBox.querySelector('#learnCancel');
  if(c) c.onclick = ()=>{ midiLearn = null; clearLearnMark(); learnHint(null); };
  if(ms) learnHintTimer = setTimeout(()=>{ learnBox.hidden = true; }, ms);
}
function closeCtlMenu(){ if(ctlMenu.hidden) return; ctlMenu.hidden = true; const r = ctlMenu._return; if(r && document.contains(r)) r.focus(); }
function openCtlMenu(tg, el, x, y){
  const mapped = midiFor(SETTINGS.midi, tg), ps = stateFromEntry(currentEntry(), S.bank|0), pv = presetValueFor(tg, ps), obj = tg.t === 'slider' ? targetObj(tg.scope) : null;
  const canReset = pv !== undefined && obj && obj[tg.id] !== undefined && +obj[tg.id] !== +pv;
  ctlMenu.innerHTML = `<div class="ctlHead">${esc(tg.label)}${mapped.length ? ` · ${esc(mapped.map(x => midiName(x.key)).join(', '))}` : ''}</div>
    <button role="menuitem" data-a="learn">${mapped.length ? 'Learn MIDI again' : 'Learn MIDI'}</button>
    <button role="menuitem" data-a="forget" ${mapped.length ? '' : 'disabled'}>Forget MIDI</button>
    <button role="menuitem" data-a="reset" ${canReset ? '' : 'disabled'} title="${tg.t === 'slider' ? (tg.scope === 'layer' ? 'Back to the layer default' : 'Back to the value in the preset as saved') : 'Only sliders and switches have a value to reset'}">${tg.scope === 'layer' ? 'Reset to default' : 'Reset to preset'}</button>${keyMenu(tg, obj)}`;
  ctlMenu._return = el.closest('button, input, li, [tabindex]') || null;
  ctlMenu.hidden = false;
  const w = ctlMenu.offsetWidth, h = ctlMenu.offsetHeight;
  ctlMenu.style.left = Math.max(4, Math.min(x, innerWidth - w - 4)) + 'px';
  ctlMenu.style.top = Math.max(4, Math.min(y, innerHeight - h - 4)) + 'px';
  const first = ctlMenu.querySelector('button:not([disabled])'); if(first) first.focus();
  ctlMenu.querySelectorAll('button').forEach(b => b.onclick = async ()=>{
    closeCtlMenu();
    const a = b.dataset.a;
    if(a === 'forget'){ SETTINGS.midi = forgetMidi(SETTINGS.midi, tg); saveSettings(); buildPanel(); buildPresetList(); learnHint(`Forgot MIDI for ${tg.label}`, 1500); }
    else if(a === 'reset'){ cancelMorph(); obj[tg.id] = pv; keyDrag(obj, tg.id); if(/^fx/.test(tg.scope)) rackSave(); refreshSliders(); requestDraw(); saveHashSoon(); }
    else if(a.startsWith('key')) keyMenuDo(a, tg, obj);
    else if(a === 'learn'){
      if(midiState !== 'on') await connectMidi();   // this click is the gesture the browser asks for
      if(midiState !== 'on'){ learnHint(midiState === 'unsupported' ? 'This browser has no Web MIDI (Chrome and Edge have it).' : 'MIDI was blocked: open the HTML file on its own to use it.', 3500); return; }
      midiLearn = {target: tg, once: true}; clearLearnMark();
      const mk = document.querySelector(midiSel(tg)); if(mk) mk.classList.add('learnSel');
      learnHint(`Move a knob or hit a pad for: ${tg.label}`);
    }
  });
}
// where a mapped control is on the page, as a selector (null when it isn't shown)
function midiSel(tg){
  if(tg.t === 'preset') return `#bank button[data-i="${tg.i}"]`;
  if(tg.t === 'vis') return `#presets li[data-sc="${tg.id}"]`;
  if(tg.t === 'click') return tg.sel;
  if(tg.t === 'fxHold') return `#fxHold${(tg.i|0) + 1}`;
  if(tg.t === 'stage') return `.stgSlot[data-i="${tg.i|0}"] .stgFire`;
  if(tg.t === 'slider'){
    const reg = sliderReg.find(r => r.id === tg.id && r.obj === targetObj(tg.scope)), el = reg && (reg.row || (reg.r && reg.r.closest && reg.r.closest('.row')) || (reg.cb && reg.cb.closest('.row')));
    if(!el) return null;
    if(!el.dataset.mid) el.dataset.mid = tg.scope + ':' + tg.id;
    return `.row[data-mid="${CSS.escape(el.dataset.mid)}"]`;
  }
  return null;
}
// the MIDI badge on every mapped control that's on screen
function markMidi(){
  if(!Array.isArray(SETTINGS.midi)) return;
  document.querySelectorAll('.midiOn').forEach(e => { e.classList.remove('midiOn'); e.removeAttribute('data-midi'); });
  for(const x of SETTINGS.midi){
    const sel = midiSel(x.target), el = sel && document.querySelector(sel);
    if(el){ el.classList.add('midiOn'); el.dataset.midi = (el.dataset.midi ? el.dataset.midi + ', ' : '') + midiName(x.key); }
  }
}
document.addEventListener('contextmenu', e=>{
  if(e.target.closest('#ctlMenu, .liveSec, textarea, input[type=text], select')) return;   // text fields keep the browser's menu (paste)
  const tg = targetOf(e.target); if(!tg) return;
  e.preventDefault();
  let x = e.clientX, y = e.clientY;
  if(!x && !y){ const r = e.target.getBoundingClientRect(); x = r.left + 8; y = r.bottom; }   // from the keyboard: under the control
  openCtlMenu(tg, e.target, x, y);
});
// long-press on touch screens opens the same menu (and the tap that ends it does nothing)
let pressTimer = null, pressAt = null, swallowClick = false;
document.addEventListener('pointerdown', e=>{
  if(e.pointerType !== 'touch' || e.target.closest('#ctlMenu, .liveSec')) return;
  const tg = targetOf(e.target); if(!tg) return;
  pressAt = [e.clientX, e.clientY];
  pressTimer = setTimeout(()=>{ pressTimer = null; swallowClick = true; openCtlMenu(tg, e.target, pressAt[0], pressAt[1]); }, 550);
}, true);
const cancelPress = ()=>{ clearTimeout(pressTimer); pressTimer = null; };
document.addEventListener('pointermove', e=>{ if(pressTimer && pressAt && Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) > 8) cancelPress(); }, true);
document.addEventListener('pointerup', cancelPress, true);
document.addEventListener('pointercancel', cancelPress, true);
document.addEventListener('click', e=>{
  if(swallowClick){ swallowClick = false; if(!e.target.closest('#ctlMenu')){ e.preventDefault(); e.stopPropagation(); } return; }
  if(!ctlMenu.hidden && !e.target.closest('#ctlMenu')) closeCtlMenu();
}, true);
ctlMenu.addEventListener('keydown', e=>{
  if(e.key === 'Escape'){ e.preventDefault(); closeCtlMenu(); return; }
  if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const items = [...ctlMenu.querySelectorAll('button:not([disabled])')], n = items.length, k = items.indexOf(document.activeElement), down = e.key === 'ArrowDown';
  if(n) items[k < 0 ? (down ? 0 : n - 1) : (k + (down ? 1 : n - 1)) % n].focus();
});
document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && midiLearn && midiLearn.once){ midiLearn = null; clearLearnMark(); learnHint(null); } });
window.addEventListener('resize', closeCtlMenu);
window.addEventListener('scroll', closeCtlMenu, true);
function buildLiveSection(){
  const sec = section('Live', true);   // it has its own tab
  sec.classList.add('liveSec');
  const outOpen = !!(outWin && !outWin.closed);
  const stateText = {off: 'Not connected.', on: midiInputs().length ? 'Inputs: ' + midiInputs().join(', ') : 'Connected, but no MIDI inputs found. Plug one in.', unsupported: 'This browser has no Web MIDI (Chrome and Edge have it).', denied: 'MIDI was blocked. An embedded page may not be allowed to use it: open the HTML file on its own.'}[midiState];
  sec.innerHTML = `
    <div class="btns"><button id="liveGo" class="${liveOn ? 'on' : ''}" title="Hide the panels and fill the screen (F)">Clean output <kbd>F</kbd></button><button id="outBtn" class="${outOpen ? 'on' : ''}">${outOpen ? 'Close output window' : 'Open output window'}</button></div>
    <div class="btns"><button id="blackout" aria-pressed="${canvas.style.opacity==='0'}">Fade to black / restore</button><label class="${SETTINGS.pickup ? '' : 'adv'}" title="A knob waits until it passes the slider's value, so nothing jumps"><input id="pickup" type="checkbox" ${SETTINGS.pickup?'checked':''}> MIDI pickup</label></div>
    <div class="hint" id="outMsg">${outOpen ? 'The output window mirrors the canvas at its own size. Drag it to the projector and double-click it (or press F there) for fullscreen.' : 'An output window mirrors the canvas for a projector or second screen while the controls stay here.'}</div>
    <div class="hint" style="margin-top:8px"><b>MIDI</b> · <span id="midiState">${esc(stateText)}</span> <span id="midiLast">${midiLast ? 'Last: ' + esc(midiLast) : ''}</span></div>
    <div class="btns">${midiState === 'on' ? '' : '<button id="midiConnect">Connect MIDI</button>'}<button id="midiLearn" class="${midiLearn ? 'on' : ''}" ${midiState === 'on' ? '' : 'disabled'}>${midiLearn ? 'Done learning' : 'MIDI learn'}</button>${midiState === 'on' ? clockRow() : ''}</div>
    <div class="hint" id="midiLearnMsg">${midiLearn ? (midiLearn.target ? `Now move a knob or hit a pad for: ${esc(midiLearn.target.label)}` : 'Click a slider, a preset, a visualizer or a button, then move a knob or hit a pad.') : 'Learn: click a control, then move a knob (sliders) or hit a pad (presets, visualizers, buttons such as Pause or Randomise).'}</div>
    ${SETTINGS.midi.length ? `<div class="midiMap">${SETTINGS.midi.map((x, i)=>`<div class="midiRow"><span>${esc(midiName(x.key))}</span><span>→ ${esc(x.target.label || x.target.id || '')}</span><button id="midiX${i}" data-i="${i}" title="Remove this mapping" aria-label="Remove mapping ${i + 1}">×</button></div>`).join('')}</div>
    <div class="btns"><button id="midiClear">Clear mappings</button></div>` : ''}`;
  sec.querySelector('#pickup').onchange=e=>{ SETTINGS.pickup=e.target.checked; pickupState.clear(); saveSettings(); };
  sec.querySelector('#blackout').onclick=toggleBlackout;
  sec.querySelector('#liveGo').onclick = ()=>setLive(!liveOn);
  sec.querySelector('#outBtn').onclick = ()=>{
    if(outOpen){ closeOutput(); buildPanel(); return; }
    const r = openOutput();
    if(r === 'open') buildPanel();
    else sec.querySelector('#outMsg').textContent = r === 'blocked' ? 'The browser blocked the window. Allow pop-ups for this page, or open the HTML file on its own.' : 'The window opened but this embedded page can\'t draw into it. Open the HTML file on its own for an output window.';
  };
  wireClockRow(sec);
  const mc = sec.querySelector('#midiConnect'); if(mc) mc.onclick = async ()=>{ await connectMidi(); buildPanel(); };
  sec.querySelector('#midiLearn').onclick = ()=>{ midiLearn = midiLearn ? null : {target: null}; clearLearnMark(); buildPanel(); };
  sec.querySelectorAll('.midiRow button').forEach(b => b.onclick = ()=>{ SETTINGS.midi.splice(+b.dataset.i, 1); saveSettings(); buildPanel(); });
  const clr = sec.querySelector('#midiClear'); if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ SETTINGS.midi = []; saveSettings(); buildPanel(); });
}
document.getElementById('liveBtn').onclick = ()=>setLive(!liveOn);
