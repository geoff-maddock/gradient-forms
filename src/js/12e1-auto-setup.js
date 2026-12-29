/* ============================================================================
   Auto setup: the test pictures and the buttons under Mouse over the image
   (the rules are in 09g1-auto-setup.js). Pictures are drawn small, off screen,
   from copies of the layers, a few at a time so playback carries on. Results
   are kept for the session, so Shuffle and coming back to a preset are instant.
   ========================================================================== */
if(!SETTINGS.mouseLimits || typeof SETTINGS.mouseLimits !== 'object' || Array.isArray(SETTINGS.mouseLimits)) SETTINGS.mouseLimits = {};   // visualizer → {bank, ids: {slider: [low, high]}}
const AUTO_SIZE = 72, AUTO_SLICE = 30;   // the long side of a test picture (px), and the most ms spent drawing between frames
const autoFB = [], autoCache = new Map();
const autoKeep = {};   // X–Y rows held through Shuffle: {x, y, w: true}
let autoBusy = false, autoNote = '', autoNoteFor = 'mouse';   // the note under the buttons, and whose it is: 'mouse' or 'keys' (12e2-key-play.js)

// the part of a slider's range that Auto setup found a picture in, for the preset it tested
const mouseLimitsFor = st => { const m = SETTINGS.mouseLimits[st.scene]; return m && m.bank === (st.bank|0) && m.ids ? m.ids : null; };

// copies of the layers to draw from, with nothing of the pointer's in them. only: draw that one by itself, as large as it goes
function autoCopies(list, only){
  return list.map((l, i)=>{
    const c = Object.assign({}, l, {st: Object.assign({}, l.st, {p: {...l.st.p}})});
    delete c.routes; delete c.perf;
    if(only === undefined) return c;
    delete c.formats;
    const under = isFx(list[only].st.scene) && i < only && layerOn(l);   // an effect needs the picture below it
    c.on = i === only || under;
    if(i === only) Object.assign(c, {opacity: 1, mask: 0, x: 0, y: 0, scale: 1}, isFx(l.st.scene) ? {} : {blend: 0, key: 0});
    if(i === only){ delete c.matte; delete c.displace; }
    return c;
  });
}
function autoFrame(copies, ph){
  const w = Math.max(8, Math.round(AUTO_SIZE*Math.min(1, S.aspect))), h = Math.max(8, Math.round(AUTO_SIZE/Math.max(1, S.aspect)));
  const keep = {LAYERS, ACTIVE, S, VIEW, OUT_FB, drawPending, simWaiting}, px = new Uint8Array(w*h*4);
  ensureFBSet(autoFB, 1, w, h, false);
  try{
    LAYERS = copies; ACTIVE = 0; S = copies[0].st; VIEW = [w, h]; OUT_FB = autoFB[0].fb;
    drawStack(ph, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, autoFB[0].fb);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  } finally { ({LAYERS, ACTIVE, S, VIEW, OUT_FB, drawPending, simWaiting} = keep); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  return {px, w, h};
}
const autoDiff = (a, b) => { let s = 0; for(let i = 0; i < a.length; i++) if(i % 4 !== 3) s += Math.abs(a[i] - b[i]); return s/(a.length*.75); };
function autoSpread(px){   // the contrast of the busiest colour channel
  let top = 0; const n = px.length/4;
  for(let c = 0; c < 3; c++){ let s = 0, q = 0; for(let i = c; i < px.length; i += 4){ s += px[i]; q += px[i]*px[i]; } top = Math.max(top, Math.sqrt(Math.max(0, q/n - (s/n)**2))); }
  return top;
}
// lets the app draw once the time slice is used up; throws when the look has been replaced meanwhile
// a performance being recorded has the machine, and its keys, to itself: a test goes on after it (12e3-performance.js)
const autoHold = async ()=>{ while(perfRun?.on) await benchFrame(); };
function autoPacer(){
  const list = LAYERS, states = list.map(l => l.st); let t = performance.now();
  return async ()=>{
    if(performance.now() - t < AUTO_SLICE && !perfRun?.on) return;
    await benchFrame(); await autoHold(); t = performance.now();
    if(LAYERS !== list || list.some((l, i) => l.st !== states[i]) || recording || !glReady()) throw new Error('stopped');
  };
}
// every smooth slider of layer i, scored: [{id, v, lim}]; null for a form a still can't judge
async function autoTest(i, pace, say){
  const L = LAYERS[i], st = L.st;
  if(autoUntested(st.scene)) return null;
  const key = [st.scene, st.bank|0, layered() ? i + LAYERS.map(l => l.st.scene).join() : ''].join('|');
  const state = JSON.stringify([st.p, st.g, st.pal, st.bg]), old = autoCache.get(key);
  if(old && (old.state === state || say === null)) return old.scores;   // say null: any test of this preset will do (Shuffle)
  const copies = autoCopies(LAYERS, i), p = copies[i].st.p, defs = autoCandidates(st.scene), scores = [];
  try{
    await waitForPrograms([...new Set(copies.filter(l => l.on).map(l => l.st.scene))]);
    const base = AUTO_PHASES.reduce((s, ph) => s + autoSpread(autoFrame(copies, ph).px), 0)/AUTO_PHASES.length;
    for(const [n, d] of defs.entries()){
      const was = p[d[0]], diffs = AUTO_STOPS.slice(1).map(() => 0), spreads = AUTO_STOPS.map(() => 0);
      for(const ph of AUTO_PHASES){
        let last = null;
        for(const [k, f] of AUTO_STOPS.entries()){
          p[d[0]] = mouseValue(d, f);
          const {px} = autoFrame(copies, ph);
          if(last) diffs[k - 1] += autoDiff(last, px)/AUTO_PHASES.length;
          spreads[k] += autoSpread(px)/AUTO_PHASES.length; last = px;
          p[d[0]] = was;
          await pace();
        }
      }
      scores.push(autoScore(d, diffs, spreads, base, +was));
      if(say) say((n + 1)/defs.length);
    }
  } finally { for(const c of copies) simDrop(c.st); }
  autoCache.set(key, {state, scores});
  return scores;
}
// does layer i fill the frame's edge? Moving it would show where it ends
function autoIsBackground(i){
  const copies = autoCopies(LAYERS.slice(0, i + 1)), a = autoFrame(copies, .2);
  let b = {px: new Uint8Array(a.px.length)};   // nothing below the bottom layer: black
  if(i){ copies[i].on = false; delete copies[i].formats; b = autoFrame(copies, .2); }
  let edge = 0, hit = 0;
  for(let y = 0; y < a.h; y++) for(let x = 0; x < a.w; x++){
    if(x && y && x < a.w - 1 && y < a.h - 1) continue;
    edge++; const o = 4*(y*a.w + x); if([0, 1, 2].some(c => Math.abs(a.px[o + c] - b.px[o + c]) > 6)) hit++;
  }
  return hit > edge*.3;
}
async function autoBackgrounds(pace){
  const back = new Set();
  for(const [i, l] of LAYERS.entries()) if(layerOn(l) && !isFx(l.st.scene) && !autoUntested(l.st.scene)){ if(autoIsBackground(i)) back.add(l); await pace(); }
  return back;
}
// the forms whose own sliders are worth playing: those in front of the background, or whatever there is; a single look plays itself
const autoPlays = l => !layered() || (layerOn(l) && !l.lock && !isFx(l.st.scene) && l.st.scene !== 'registration' && !textShown(l.st));
async function autoFront(pace, back){
  if(!layered()) return LAYERS.slice();
  back ||= await autoBackgrounds(pace);
  const plays = LAYERS.filter(autoPlays), front = plays.filter(l => !back.has(l));
  return front.length ? front : plays;
}
// a layer's sliders that can be moved without writing to the look, tested, or in the old order where a still can't judge them
const autoRanked = scene => mouseRanked(scene).filter(id => routeTarget('p.' + id, scene)).slice(0, KEY_PUSH.length).map((id, i) => { const d = mouseParamDef(scene, id); return {id, v: KEY_PUSH.length - i, lim: [d[2], d[3]]}; });
const autoScores = async (l, pace, say) => (await autoTest(LAYERS.indexOf(l), pace, say))?.filter(s => routeTarget('p.' + s.id, l.st.scene)) || autoRanked(l.st.scene);
function autoSay(text){ autoNote = text; const n = document.getElementById(autoNoteFor === 'keys' ? 'keyNote' : 'autoNote'); if(n) n.textContent = text; }
// runs one setup at a time; the buttons are off meanwhile
async function autoRun(fn, whose = 'mouse'){
  if(autoBusy || recording || !glReady()) return;
  autoBusy = true; autoNoteFor = whose; autoSay('Testing the sliders…'); document.querySelectorAll('.autoSet button, #keyAuto, #keyShuffle, .playRow select').forEach(b => b.disabled = true);
  let said = '';
  try{ said = await fn() || ''; }
  catch(e){ said = e.message === 'stopped' ? 'Stopped, because the look changed.' : 'The test failed: ' + e.message; }
  finally{ autoBusy = false; autoNote = said; buildPanel(); syncMouse(); }
}
/* this form: X, Y and the wheel, played in X–Y mode */
const autoFormSetup = shuffle => autoRun(async ()=>{
  const st = mouseSt(), scene = st.scene, scores = await autoTest(Math.max(0, ACTIVE), autoPacer(), shuffle ? null : f => autoSay(`Testing the sliders… ${Math.round(f*100)}%`));
  const pair = mouseXYPair(scene, SETTINGS.mouseXY, st.p), now = {x: pair[0], y: pair[1], w: mouseWheelTarget(scene, SETTINGS.mouseWheel)};
  const keep = Object.fromEntries(Object.entries(now).filter(([k, id]) => autoKeep[k] && id));
  const got = autoPick(scene, scores || [], {keep, was: shuffle ? now : null});
  if(!got.x || !got.y) return 'This one has too few sliders to set up.';
  SETTINGS.mouseXY[scene] = [got.x, got.y];
  if(got.w) SETTINGS.mouseWheel[scene] = got.w;
  const ids = {}; for(const s of scores || []) if([got.x, got.y, got.w].includes(s.id)) ids[s.id] = s.lim;
  SETTINGS.mouseLimits[scene] = {bank: st.bank|0, ids};
  SETTINGS.mouseMode = 'xy'; delete SETTINGS.mousePick[scene]; saveSettings();
  return scores ? '' : 'This one builds its picture up over time, so its sliders were picked without a test.';
});
/* every layer: pointer routes on the layers themselves, so they are saved with the look and undo takes them off */
function autoApply(list){
  flushPendingSave(); cancelMorph();
  for(const l of LAYERS) if(!l.lock) {
    autoWriteRoutes(l, list.find(x => x.layer === l)?.routes);
    for(const k of Object.keys(l.perf || {})) if(isPointerRoute(l.routes?.[k])) delete l.perf[k];   // it follows the pointer now, not what was recorded
  }
  SETTINGS.mouseMode = 'off'; SETTINGS.mouseStill = true; saveSettings();   // the layers follow the pointer now, so it shouldn't move sliders as well
  requestDraw(); saveHash();
}
const autoStackSetup = kind => autoRun(async ()=>{
  await waitForPrograms(scenesInUse());
  const pace = autoPacer(), back = await autoBackgrounds(pace);
  if(kind !== 'strongest'){
    const list = autoLayerRoutes(kind, autoUnits(LAYERS, l => back.has(l)));
    if(!list.length) return 'Nothing to move here: backgrounds, text, frame marks, effects and locked layers stay still.';
    autoApply(list);
    return 'Move over the image to play the layers.';
  }
  const use = await autoFront(pace, back), list = [];
  for(const [n, l] of use.entries()){
    const scene = l.st.scene, scores = await autoScores(l, pace, f => autoSay(`Testing layer ${n + 1} of ${use.length}… ${Math.round(f*100)}%`));
    const on = src => Object.keys(l.routes || {}).find(k => k.startsWith('p.') && l.routes[k].source === src)?.slice(2), was = {x: on('pointerX'), y: on('pointerY')};
    const got = autoPick(scene, scores, {was: was.x && was.y ? was : null}), routes = {};
    for(const [k, source] of [['x', 'pointerX'], ['y', 'pointerY']]){
      const s = scores.find(s => s.id === got[k]); if(!s) continue;
      const [from, to] = autoReach(mouseParamDef(scene, s.id), s.lim, +l.st.p[s.id]);
      routes['p.' + s.id] = {source, from, to, cycles: 1, smooth: .08, bypass: false};
    }
    if(Object.keys(routes).length) list.push({layer: l, routes});
  }
  if(!list.length) return 'No layer here has a slider to play.';
  autoApply(list);
  return 'Move over the image to play every form at once.';
});
function buildAutoSetup(s){
  const box = document.createElement('div'); box.className = 'autoSet';
  const st = mouseSt(), off = autoBusy ? ' disabled' : '', xy = SETTINGS.mouseMode === 'xy', playing = LAYERS.some(hasPointerRoutes);
  box.innerHTML = `<div class="btns"><button id="autoForm" title="Test this form's sliders and put the strongest on the mouse"${off || (mouseLocked() ? ' disabled' : '')}>Auto setup</button>${xy ? `<button id="autoShuffle" title="Another strong combination; locked rows stay"${off || (mouseLocked() ? ' disabled' : '')}>Shuffle</button>` : ''}</div>
    ${layered() ? `<div class="hint"><b>All layers together</b></div><div class="btns">${AUTO_LAYER_SETUPS.map(([k, name, what]) => `<button data-setup="${k}" title="${esc(what)}"${off}>${esc(name)}</button>`).join('')}</div>` : ''}
    ${playing ? `<div class="btns"><button id="autoClear" title="The layers stop following the pointer"${off}>Stop following the pointer</button></div>` : ''}
    <div class="hint" id="autoNote" role="status">${esc(autoNoteFor === 'mouse' ? autoNote : '')}</div>`;
  s.insertBefore(box, s.querySelector('.mouseBody'));
  box.querySelector('#autoForm').onclick = ()=>autoFormSetup(false);
  const sh = box.querySelector('#autoShuffle'); if(sh) sh.onclick = ()=>autoFormSetup(true);
  box.querySelectorAll('[data-setup]').forEach(b => b.onclick = ()=>autoStackSetup(b.dataset.setup));
  const clear = box.querySelector('#autoClear'); if(clear) clear.onclick = ()=>{ autoNoteFor = 'mouse'; autoNote = LAYERS.some(l => l.lock && hasPointerRoutes(l)) ? 'Locked layers still follow it.' : ''; autoApply([]); buildPanel(); };
}
// X–Y rows: a lock that holds the slider through Shuffle
function autoLockRow(row, k, name){
  const b = document.createElement('button'); b.className = 'autoLock';
  const show = ()=>{ b.textContent = autoKeep[k] ? '🔒' : '🔓'; b.classList.toggle('on', !!autoKeep[k]); b.setAttribute('aria-pressed', String(!!autoKeep[k])); };
  b.title = 'Keep this through Auto setup and Shuffle'; b.setAttribute('aria-label', `Keep ${name} through Auto setup and Shuffle`);
  b.onclick = ()=>{ autoKeep[k] = !autoKeep[k]; show(); }; show(); row.appendChild(b);
}
