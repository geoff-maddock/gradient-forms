/* ============================================================================
   Recording a performance: Look → Record what you play, or Shift+`. It waits for
   the first key or move, follows one whole loop and a little more, then keeps
   what was played on the layers (09g3-performance.js) and plays it back. X–Y and
   Drag write into the look while they are used, so the look is put back at the
   end: a take is one undo step that adds only the curves.
   Output effects belong to the show, not the look, so they are not recorded.
   ========================================================================== */
let perfRun = null, perfNote = '', perfMoved0 = false;   // the take being made; the last result; whether the pointer has moved in it
const perfBadge = document.createElement('div');
perfBadge.id = 'perfBadge'; perfBadge.hidden = true; perfBadge.setAttribute('role', 'status');
document.getElementById('stage').appendChild(perfBadge);

/* what drawStack reads (09-layers.js) */
const perfParams = (l, ph, at) => l.perf ? perfValues(l, l.st.scene, 'p.', ph, !!perfRun, at) : null;
function liveView(l, ph){   // the view's zoom and angles: recorded, then a pulse on top
  const st = l ? l.st : S, g = l?.perf ? perfValues(l, st.scene, 'g.', ph, !!perfRun, id => keyed(st, 'g')[id]) : null;
  const hit = !layered() && keyOf(st)?.hit;
  return hit ? {...g, zoom: +(g?.zoom ?? keyed(st, 'g').zoom)*(1 + KEY_PULSE*hit)} : g;
}
const perfLayer = (l, ph) => { const v = l.perf && perfValues(l, l.st.scene, '', ph, !!perfRun, id => l[id]); return v ? {...l, ...v} : l; };
// a recorded slider leaves the pointer alone, except during a take
const perfTakes = (l, key, r) => !perfRun && !!l.perf?.[key] && isPointerRoute(r);

/* the take */
const perfSnap = l => ({l, st: l.st, p: {...l.st.p}, g: {...l.st.g}, own: {...placeOf(l), turn: +l.turn || 0, opacity: +l.opacity}, place: {x: l.x, y: l.y, scale: l.scale}, formats: l.formats && clone(l.formats)});
const perfReady = () => keyPlayOn || SETTINGS.mouseMode !== 'off' || LAYERS.some(hasPointerRoutes);
function perfArm(){
  if(perfRun || recording) return;
  if(!LAYERS.length || overviewOn || tlPlay || seqPlay || stageReplay){ perfSay(overviewOn ? 'Close Overview first.' : 'Stop the timeline or sequence first: a performance belongs to one look.'); return; }
  flushPendingSave(); cancelMorph();
  if(!perfReady()) setKeyPlay(true);   // nothing set up to play yet: the keys work on every form
  perfMoved0 = false;
  perfRun = {on: false, was: LAYERS.map(perfSnap), prog: 0, last: phase, start: 0, samples: [], join: 0};
  setPlaying(true); perfSay(''); buildPanel(); perfShow();
}
function perfSay(text){ perfNote = text; const n = document.getElementById('perfNote'); if(n) n.textContent = text; }
// the look as it was before the take, wherever its layers are still there
function perfRestore(run){
  for(const w of run.was) if(LAYERS.includes(w.l) && w.l.st === w.st){
    Object.assign(w.st.p, w.p); Object.assign(w.st.g, w.g); Object.assign(w.l, w.place);
    if(w.formats) w.l.formats = w.formats;
  }
}
function perfStop(note = ''){   // without keeping anything
  if(!perfRun) return;
  mouseEnd();
  const run = perfRun; perfRun = null; perfRestore(run); perfSay(note);
  perfShow(); saveHash(); buildPanel(); requestDraw();
}
// how far each of a layer's settings is from where it was before the take: {target: amount}
function perfPlayed(w, ph, now){
  const {l, st} = w, out = {}, add = (key, v) => { if(v) out[key] = (out[key] || 0) + v; };
  for(const [k, v] of Object.entries(st.p)) if(typeof v === 'number' && v !== w.p[k]) add('p.' + k, v - w.p[k]);
  for(const k of PERF_VIEW) if(st.g[k] !== w.g[k]) add('g.' + k, st.g[k] - w.g[k]);
  const place = placeOf(l);
  for(const k of ['x', 'y', 'scale']) add(k, place[k] - w.own[k]);
  if(perfMoved0) for(const [key, r] of Object.entries(l.routes || {})) if(isPointerRoute(r)){
    const v = routeValue(r, ph, now), at = key.startsWith('p.') ? w.p[key.slice(2)] : w.own[key];
    if(v !== undefined && Number.isFinite(at)) out[key] = v - at;
  }
  const keys = keyOf(st);
  for(const [m, v] of keys?.push || []){
    const d = mouseParamDef(st.scene, m.id), key = 'p.' + m.id, at = d && +w.p[m.id] + (out[key] || 0);
    if(d) add(key, keyPushed(d, at, v, SETTINGS.keyReach, m.lim && m.bank === (st.bank|0) ? m.lim : null) - at);
  }
  if(keys?.hit){
    if(!layered()) add('g.zoom', w.g.zoom*KEY_PULSE*keys.hit);
    else if(isFx(st.scene)) add('opacity', -w.own.opacity*keys.hit);
    else add('scale', w.own.scale*KEY_PULSE*keys.hit);
  }
  return out;
}
// from tick(), after the loop has moved on and before the frame is drawn
function perfStep(now){
  const run = perfRun; if(!run) return;
  if(run.was.length !== LAYERS.length || run.was.some((w, i) => LAYERS[i] !== w.l || w.l.st !== w.st)){ perfStop('Stopped, because the look changed.'); return; }
  if(tlPlay || seqPlay || overviewOn){ perfStop('Stopped.'); return; }
  if(!run.on && autoBusy){ perfShow(); return; }   // the slider test moves sliders too
  const played = run.was.map(w => perfPlayed(w, phase, now));
  if(!run.on){
    run.last = phase;
    if(!played.some(o => Object.keys(o).length)){ perfShow(); return; }
    run.on = true; run.start = phase; run.join = Math.min(.25, PERF_JOIN/masterLoop());
  }
  const step = phase - run.last; run.last = phase;
  run.prog += step < -.5 ? step + 1 : step > .5 ? step - 1 : step;   // a loop that follows the beat may step back a little
  const at = run.samples.at(-1);
  if(!at || run.prog > at[0]) run.samples.push([run.prog, played]);
  if(run.prog >= 1 + run.join) perfFinish(); else perfShow();
}
function perfFinish(){
  const run = perfRun, loop = masterLoop(); let kept = 0; const missed = new Set();
  mouseEnd(); perfRestore(run); perfRun = null;
  run.was.forEach((w, i)=>{
    const {l, st} = w; if(l.lock) return;
    const perf = {...l.perf};
    for(const key of new Set(run.samples.flatMap(([, played]) => Object.keys(played[i])))){
      const t = perfTarget(key, st.scene);
      if(!t){ missed.add(mouseParamDef(st.scene, key.slice(2))?.[1]); continue; }
      const range = t.d[3] - t.d[2], pointer = isPointerRoute(l.routes?.[key]); let turn = 0, prev = 0;
      const samples = run.samples.map(([p, played]) => {
        let v = played[i][key] || 0;
        if(t.wrap){ if(Math.abs(v + turn - prev) > range/2) turn -= Math.round((v + turn - prev)/range)*range; v += turn; prev = v; }   // through the ends of an angle
        return [p, v];
      });
      const c = perfCurve(t, samples, {start: run.start, join: run.join, loop, was: pointer ? null : perf[key]});
      if(c && (perf[key] || Object.keys(perf).length < PERF_KEYS)){ perf[key] = c; kept++; }
    }
    if(Object.keys(perf).length) l.perf = perf;
  });
  perfSay((kept ? `Recorded ${kept} ${kept === 1 ? 'movement' : 'movements'}. ${kept === 1 ? 'It plays' : 'They play'} with the loop, and exports include ${kept === 1 ? 'it' : 'them'}.` : 'Nothing moved, so nothing was recorded.') + (missed.size ? ` ${[...missed].filter(Boolean).join(', ')} can't be recorded.` : ''));
  perfShow(); saveHash(); buildPanel(); requestDraw();
}
canvas.addEventListener('pointermove', ()=>{ if(perfRun && !overviewOn) perfMoved0 = true; });
window.addEventListener('pagehide', ()=>perfStop());

function perfShow(){
  const run = perfRun, loop = masterLoop();
  perfBadge.hidden = !run;
  const text = !run ? '' : !run.on && autoBusy ? 'Setting up the keys…' : !run.on ? 'Ready: play a key or move over the image' : run.prog < 1 ? `Recording ${(run.prog*loop).toFixed(1)} of ${loop.toFixed(1)} s` : 'Joining the ends…';
  if(perfBadge.textContent !== text) perfBadge.textContent = text;
  perfBadge.classList.toggle('on', !!run?.on);
}
// takes curves away: one ({l, key}) or all of them
function perfClear(l, key){
  flushPendingSave();
  for(const x of l ? [l] : LAYERS) if(x.perf){
    if(key) delete x.perf[key];
    if(!key || !Object.keys(x.perf).length) delete x.perf;
  }
  perfNote = ''; saveHash(); buildPanel(); requestDraw();
}

/* Look tab: Record what you play */
function perfSpark(c){
  const pts = perfDecode(c), lo = Math.min(0, c.lo), hi = Math.max(0, c.hi), y = v => (17 - (v - lo)/(hi - lo || 1)*16).toFixed(1);
  return `<svg viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(([p, v]) => (p*100).toFixed(1) + ',' + y(v)).join(' ')}"/></svg>`;
}
function buildPerfSection(){
  const s = section('Record what you play', false), rows = [];
  for(const [i, l] of LAYERS.entries()) for(const [key, c] of Object.entries(l.perf || {})){
    const t = perfTarget(key, l.st.scene); if(t) rows.push({l, key, c, name: (layered() ? i + 1 + '. ' : '') + t.d[1]});
  }
  const ignored = LAYERS.some(l => Object.keys(l.perf || {}).some(k => isPointerRoute(l.routes?.[k])));
  s.innerHTML = `<div class="btns"><button id="perfBtn" class="${perfRun ? 'on' : ''}" aria-pressed="${!!perfRun}">${perfRun ? 'Cancel recording' : rows.length ? 'Record more' : 'Record a loop'} <kbd>⇧\`</kbd></button>${rows.length && !perfRun ? '<button id="perfClear">Clear all</button>' : ''}</div>
    <div class="hint" id="perfNote" role="status">${esc(perfNote)}</div>
    <div class="perfRows">${rows.map((r, i) => `<div class="perfRow"><span>${esc(r.name)}</span>${perfSpark(r.c)}<button data-i="${i}" aria-label="Clear ${esc(r.name)}" title="Clear this one">×</button></div>`).join('')}</div>
    <div class="hint">${perfRun ? 'It starts with your first key or move and stops by itself after one loop.' : rows.length ? 'Recording more adds to these.' + (ignored ? ' Recorded sliders no longer follow the pointer; clear them to play them again.' : '') : 'Play the keys or move over the image for one loop. It repeats without a jump, and it is part of the look: exports, links and projects include it.'}</div>`;
  s.querySelector('#perfBtn').onclick = ()=>{ perfRun ? perfStop() : perfArm(); document.activeElement?.blur?.(); };
  const all = s.querySelector('#perfClear'); if(all) all.onclick = ()=>perfClear();
  s.querySelectorAll('.perfRow button').forEach(b => { b.disabled = !!perfRun; b.onclick = ()=>{ const r = rows[+b.dataset.i]; perfClear(r.l, r.key); }; });
}
