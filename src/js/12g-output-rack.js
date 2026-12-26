/* ============================================================================
   Output effects (Live tab): up to eight effects applied in order to the finished
   picture, whatever it is: one form, a stack, a transition or the timeline. They
   belong to the show, not the look, so changing presets, scenes or Stage slots
   leaves them alone, and links don't carry them (projects do). Every effect of the
   Add-a-layer menu works here unchanged: drawStack() can already lay layers over a
   picture (the timeline's lanes use it), and here those layers are the effects.
   Order in draw(): the picture, these, Finish, the flyer's type.
   ========================================================================== */
const RACK_KEY = 'gradientForms.rack.v1', RACK_MAX = 8;
// slot: {L: an effect layer, on, amt: 0..1, hold: {who}, ease, at}; who is holding it: 'pointer', 'key', 'midi'
const RACK = {slots: [], bypass: false, type: false, fade: .25};
const rackFBs = [];   // the picture the effects start from
let rackSkip = false, rackOpen = null, rackTimer = null, rackSec = null;

const rackSlot = (st, on = true, amt = 1) => ({L: newLayer(st, BOTTOM), on: !!on, amt, hold: new Set(), ease: null, at: 0});
function rackState(vis, preset = 0){
  const list = bankList(vis), i = Math.max(0, Math.min(list.length - 1, preset|0)), st = stateFromEntry(list[i], i);
  st.mo = motionFromSet(vis, 0, false);
  return st;
}
const rackEffects = () => Object.keys(SCENES).filter(isFx).sort((a, b) => SCENES[a].name.localeCompare(SCENES[b].name));
const rackName = s => SCENES[s.L.st.scene].name;
// is this effect meant to show? Holding flips its switch, live only
const rackWants = s => !RACK.bypass && s.amt > 0 && (recording ? s.on : s.on !== s.hold.size > 0);
const rackUsed = () => rackSkip || (recording && !EXP.fx) ? [] : RACK.slots.filter(rackWants);
// the programs an export or a PNG needs before it starts
const rackScenes = () => rackUsed().map(s => s.L.st.scene);

/* drawing */
// the effect layers to draw now, each on its way in or out. now is in seconds. One whose shader is still compiling is left out,
// so adding an effect never holds the picture up
function rackLayers(now){
  if(rackSkip || VIEW || (recording && !EXP.fx)) return [];
  const out = [];
  for(const s of RACK.slots){
    const to = rackWants(s) ? 1 : 0, dt = now - s.at;
    if(s.ease === null || recording || !(RACK.fade > 0) || dt < 0 || dt > 1) s.ease = to;   // nothing to fade from: an export, the first frame, a long gap
    else s.ease += Math.sign(to - s.ease)*Math.min(Math.abs(to - s.ease), dt/RACK.fade);
    s.at = now;
    if(s.ease !== to) requestDraw();   // a paused picture still finishes its fade
    if(!(s.ease > 0 && s.amt > 0) || programState(s.L.st.scene) !== 'ready') continue;
    s.L.opacity = s.amt*s.ease;
    out.push(s.L);
  }
  return out;
}
// the picture in rackFBs through the effects, into buffer out
function drawRack(layers, ph, now, out){
  const loop = masterLoop(), keep = {L: LAYERS, A: ACTIVE, S, fb: OUT_FB};
  for(const l of layers) l.st.g.loop = loop;   // they run on the look's own loop
  LAYERS = layers; ACTIVE = 0; S = layers[0].st; OUT_FB = out;
  try{ drawStack(ph, now, {fb: rackFBs[0].fb, tex: rackFBs[0].tex, blend: 0, op: 1}); }
  finally{ LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; OUT_FB = keep.fb; }
}
// something drawn as the look is by itself: a slot's or a clip's still
function withoutRack(fn){ const was = rackSkip; rackSkip = true; try{ return fn(); } finally { rackSkip = was; } }

/* saving: in this browser, and in projects */
const rackData = () => ({slots: RACK.slots.map(s => ({st: {scene: s.L.st.scene, bank: s.L.st.bank|0, p: s.L.st.p, g: s.L.st.g, pal: s.L.st.pal}, on: s.on, amt: s.amt})), bypass: RACK.bypass, type: RACK.type, fade: RACK.fade});
// a stored effect made safe: only an effect this build has, with numbers inside their ranges
function rackCleanSlot(o){
  const vis = o?.st?.scene;
  if(typeof vis !== 'string' || !Object.hasOwn(SCENES, vis) || !isFx(vis)) return null;
  const st = rackState(vis, o.st.bank), hex = h => typeof h === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h), pal = o.st.pal;
  for(const [defs, to, from] of [[SCENES[vis].params, st.p, o.st.p], [GLOBAL, st.g, o.st.g]]) for(const d of defs){
    const v = from?.[d[0]]; if(typeof v === 'number' && Number.isFinite(v)) to[d[0]] = Math.max(d[2], Math.min(d[3], v));
  }
  if(pal && Array.isArray(pal.stops) && pal.stops.length && pal.stops.length <= 8 && pal.stops.every(hex) && ['a', 'b', 'c', 'd'].every(k => Array.isArray(pal[k]) && pal[k].length === 3 && pal[k].every(Number.isFinite))){
    st.pal = {...st.pal, mode: pal.mode === 1 ? 1 : 0, ...(pal.space === undefined ? {} : {space: pal.space === 1 ? 1 : 0}), stops: pal.stops.slice(), a: pal.a.slice(), b: pal.b.slice(), c: pal.c.slice(), d: pal.d.slice()};
    if(pal.positions) st.pal.positions = pal.positions;
    sanitizeState(st);   // drops stop positions that don't fit the stops
  }
  return rackSlot(st, o.on !== false, typeof o.amt === 'number' && o.amt >= 0 && o.amt <= 1 ? o.amt : 1);
}
function rackLoad(o){
  RACK.slots = (Array.isArray(o?.slots) ? o.slots : []).slice(0, RACK_MAX).map(rackCleanSlot).filter(Boolean);
  RACK.bypass = o?.bypass === true; RACK.type = o?.type === true;
  RACK.fade = typeof o?.fade === 'number' && o.fade >= 0 && o.fade <= 5 ? o.fade : .25;
  rackOpen = null;
}
try{ rackLoad(JSON.parse(localStorage.getItem(RACK_KEY) || 'null')); }catch(e){}
function rackSaveNow(){
  if(!rackTimer) return;
  clearTimeout(rackTimer); rackTimer = null;
  try{ localStorage.setItem(RACK_KEY, JSON.stringify(rackData())); }catch(e){ storageWarning(); }
}
function rackSave(){
  requestDraw();
  if(SETTINGS.autoProject) scheduleProject();
  clearTimeout(rackTimer); rackTimer = setTimeout(rackSaveNow, 300);
}
window.addEventListener('pagehide', rackSaveNow);

/* changes, from the panel, the keys and MIDI alike */
function rackChanged(){ rackSave(); rackShow(); }
function rackToggle(i){ const s = RACK.slots[i]; if(!s) return; s.on = !s.on; rackChanged(); }
function rackBypass(){ RACK.bypass = !RACK.bypass; rackChanged(); }
function rackHold(i, who, on){
  const s = RACK.slots[i]; if(!s || s.hold.has(who) === on) return;
  if(on) s.hold.add(who); else s.hold.delete(who);
  requestDraw(); rackMark();
}
// let go wherever the press ends: the panel may have been rebuilt under it
function rackLetGo(who){ RACK.slots.forEach((s, i) => rackHold(i, who, false)); }
for(const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, ()=>rackLetGo('pointer'), true);
window.addEventListener('keyup', ()=>rackLetGo('key'), true);
window.addEventListener('blur', ()=>{ rackLetGo('pointer'); rackLetGo('key'); });
// Alt+1–8 switch an effect, Alt+0 bypasses them all (17-keys.js). True when the key was ours
function rackKey(e){
  if(!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^Digit[0-8]$/.test(e.code)) return false;
  const n = +e.code.slice(5);
  if(!RACK.slots.length || overviewOn || (n && !RACK.slots[n - 1])) return false;
  e.preventDefault();
  if(!e.repeat) n ? rackToggle(n - 1) : rackBypass();
  return true;
}
// the effects that are on become ordinary effect layers on top of the look; the rack is bypassed, so the picture stays the same
function rackToLayers(){
  const add = RACK.bypass ? [] : RACK.slots.filter(s => s.on && s.amt > 0); if(!add.length) return;
  const list = LAYERS.length ? LAYERS.slice() : [newLayer(S, BOTTOM)];
  for(const s of add){ const st = clone(s.L.st); st.aspect = S.aspect; st.res = S.res; list.push(newLayer(st, {...BOTTOM, opacity: s.amt})); }
  RACK.bypass = true; rackSave();
  setLayers(list, list.length - 1);
}

/* what a MIDI mapping points at: 'fx0' is slot 1's own settings (Amount), 'fxp0' its effect's sliders (18b-live.js) */
function rackObj(scope){ const m = /^fx(p?)(\d)$/.exec(scope || ''), s = m && RACK.slots[+m[2]]; return s ? m[1] ? s.L.st.p : s : null; }
function rackScope(obj){ const i = RACK.slots.findIndex(s => s === obj || s.L.st.p === obj); return i < 0 ? null : (RACK.slots[i] === obj ? 'fx' : 'fxp') + i; }
function rackReset(scope, id){ const o = rackObj(scope); return !o ? undefined : scope[2] === 'p' ? rackState(RACK.slots[+scope[3]].L.st.scene, RACK.slots[+scope[3]].L.st.bank).p[id] : 1; }

/* Live tab: Output effects */
function buildRackSection(){ rackSec = section('Output effects', true); rackSec.classList.add('rackSec'); rackShow(); }
// hold states, without a rebuild (that would take the button from under the pointer)
function rackMark(){
  rackSec?.querySelectorAll('.fxSlot').forEach((row, i)=>{
    const s = RACK.slots[i]; if(!s) return;
    row.classList.toggle('on', s.on !== s.hold.size > 0);
    row.querySelector('[data-a=hold]').classList.toggle('on', s.hold.size > 0);
  });
}
function rackShow(){
  const sec = rackSec; if(!sec?.isConnected) return;
  const n = RACK.slots.length, focus = sec.contains(document.activeElement) ? document.activeElement.id : '';
  for(let i = sliderReg.length - 1; i >= 0; i--) if([sliderReg[i].r, sliderReg[i].cb, sliderReg[i].row].some(el => el && sec.contains(el))) sliderReg.splice(i, 1);
  sec.innerHTML = `
    <div class="btns"><select id="fxAdd" aria-label="Add an output effect" ${n >= RACK_MAX ? 'disabled' : ''}><option value="">${n >= RACK_MAX ? RACK_MAX + ' effects at most' : '+ Add effect…'}</option>${rackEffects().filter(offered).map(id => `<option value="${id}">${esc(SCENES[id].name)}</option>`).join('')}${rackEffects().every(offered) ? '' : '<option value="sets">More effects: choose sets…</option>'}</select>${n ? `<button id="fxBypass" class="${RACK.bypass ? 'on' : ''}" aria-pressed="${RACK.bypass}" title="The clean picture, keeping every switch as it is (Alt+0)">Bypass all</button>` : ''}</div>
    <div class="hint">${n ? RACK.bypass ? '<b>Bypassed:</b> the picture is clean until you press Bypass all again.' : 'Applied from top to bottom to whatever is playing. They stay when the look changes.' : 'Effects over whatever is playing, one look or many layers. They stay when the look changes, and each has its own switch.'}</div>
    <div class="fxList${RACK.bypass ? ' off' : ''}">${RACK.slots.map((s, i) => `<div class="fxSlot${s.on ? ' on' : ''}" data-i="${i}">
      <div class="fxTop"><button id="fxOn${i + 1}" class="${s.on ? 'on' : ''}" aria-pressed="${s.on}" aria-label="${esc(rackName(s))}: ${s.on ? 'on' : 'off'}" title="Alt+${i + 1}">${s.on ? 'On' : 'Off'}</button>
        <div class="fxName"><b>${i + 1} · ${esc(rackName(s))}</b><select id="fxPre${i + 1}" aria-label="Preset of ${esc(rackName(s))}">${bankList(s.L.st.scene).map((b, k) => `<option value="${k}" ${k === (s.L.st.bank|0) ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
        <button id="fxHold${i + 1}" data-a="hold" title="While held, ${s.on ? 'drops it out' : 'punches it in'}">Hold</button></div>
      <div class="fxAmt"></div>
      <div class="fxAct"><button id="fxEdit${i + 1}" data-a="edit" aria-expanded="${rackOpen === s}">${rackOpen === s ? 'Close' : 'Edit'}</button><button id="fxUp${i + 1}" data-a="up" title="Apply earlier" aria-label="Move ${esc(rackName(s))} earlier" ${i ? '' : 'disabled'}>↑</button><button id="fxDn${i + 1}" data-a="dn" title="Apply later" aria-label="Move ${esc(rackName(s))} later" ${i < n - 1 ? '' : 'disabled'}>↓</button><button id="fxX${i + 1}" data-a="x" title="Remove" aria-label="Remove ${esc(rackName(s))}">×</button></div>
      <div class="fxParams"></div></div>`).join('')}</div>
    ${n ? `<div class="fxOpts"></div><div class="btns"><button id="fxToLayers" title="Adds the effects that are on to this look, as layers on top, and bypasses them here" ${!RACK.bypass && RACK.slots.some(s => s.on && s.amt > 0) ? '' : 'disabled'}>Copy to layers</button></div>
    <div class="hint" id="fxSlow" hidden>The picture is playing slowly. Switch an effect off, or set Resolution to Auto.</div>
    <div class="hint">Right-click a switch, Hold or a slider to learn a MIDI control. Exports include these effects unless you untick them there.</div>` : ''}`;
  const q = s => sec.querySelector(s);
  q('#fxAdd').onchange = e => { if(e.target.value === 'sets'){ e.target.value = ''; openSets(); } else if(e.target.value){ RACK.slots.push(rackSlot(rackState(e.target.value))); rackChanged(); } };
  sec.querySelectorAll('.fxSlot').forEach((row, i)=>{
    const s = RACK.slots[i], a = k => row.querySelector(`[data-a=${k}]`), hold = a('hold');
    q('#fxOn' + (i + 1)).onclick = () => rackToggle(i);
    q('#fxPre' + (i + 1)).onchange = e => { s.L = newLayer(rackState(s.L.st.scene, +e.target.value), BOTTOM); rackChanged(); };
    hold.onpointerdown = e => { if(!e.button) rackHold(i, 'pointer', true); };
    hold.onkeydown = e => { if(e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); if(!e.repeat) rackHold(i, 'key', true); } };
    row.querySelector('.fxAmt').appendChild(sliderRow(['amt', 'Amount', 0, 1, .01, 1], s, rackSave));
    a('edit').onclick = () => { rackOpen = rackOpen === s ? null : s; rackShow(); };
    const move = d => { RACK.slots.splice(i, 1); RACK.slots.splice(i + d, 0, s); rackChanged(); };
    a('up').onclick = () => move(-1); a('dn').onclick = () => move(1);
    a('x').onclick = () => { RACK.slots.splice(i, 1); if(rackOpen === s) rackOpen = null; rackChanged(); };
    if(rackOpen === s) for(const d of SCENES[s.L.st.scene].params) row.querySelector('.fxParams').appendChild(sliderRow(d, s.L.st.p, rackSave));
  });
  if(n){
    q('#fxBypass').onclick = rackBypass;
    q('#fxToLayers').onclick = rackToLayers;
    q('.fxOpts').append(sliderRow(['fade', 'Fade (s)', 0, 5, .05, .25], RACK, rackSave), sliderRow(['type', 'Affect the flyer type too', 0, 1, 1, 0, B], RACK, ()=>{ RACK.type = !!RACK.type; rackSave(); }));
  }
  rackMark(); markMidi();
  if(focus){ const el = document.getElementById(focus); if(el && !el.disabled) el.focus({preventScroll: true}); }
}
// from tick(): say so when the effects are on and the frame rate is poor
function rackSlowHint(){
  const el = document.getElementById('fxSlow'); if(!el) return;
  const slow = playing && fpsNow > 0 && fpsNow < 30 && rackUsed().length > 0;
  if(el.hidden === slow) el.hidden = !slow;
}
