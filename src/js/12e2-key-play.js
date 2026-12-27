/* ============================================================================
   Keyboard play mode: the keys, the caps shown over the image and the Look tab
   section (the rules are in 09g2-key-play.js). The assignments are a setting,
   remembered for each set of visualizers, so they stay out of looks and links.
   ========================================================================== */
if(!SETTINGS.keyMaps || typeof SETTINGS.keyMaps !== 'object' || Array.isArray(SETTINGS.keyMaps)) SETTINGS.keyMaps = {};
if(!(SETTINGS.keyReach >= .05 && SETTINGS.keyReach <= 1)) SETTINGS.keyReach = .35;
if(!(SETTINGS.keyRelease >= .05 && SETTINGS.keyRelease <= 3)) SETTINGS.keyRelease = .35;
if(typeof SETTINGS.keyCaps !== 'boolean') SETTINGS.keyCaps = true;
if(typeof SETTINGS.keyBeat !== 'boolean') SETTINGS.keyBeat = false;
let keyHitsShown = '', keyPlayOn = false, keyMap = [], keySig = '', keyStepAt = 0;
const keyHeld = new Set(), keyPush = KEY_PUSH.map(() => 0), keyPulse = KEY_HIT.map(() => 0), keyDue = KEY_HIT.map(() => 0);   // held keys; where each push and pulse is; when a waiting tap lands
let keyLive = new Map();   // st → {push: [[assignment, amount]], hit}: what the keys do to each layer in this frame

/* what drawStack reads (09-layers.js) */
const keyOf = st => recording ? null : keyLive.get(st);
function liveParams(l, ph, now){
  let out = l.routes ? routedParams(l, ph, now) : null;
  const own = perfParams(l, ph, id => out?.[id] ?? keyed(l.st, 'p')[id]); if(own) out = {...out, ...own};   // 12e3-performance.js
  for(const [m, v] of keyOf(l.st)?.push || []){
    const d = mouseParamDef(l.st.scene, m.id); if(!d) continue;
    const at = +(out?.[m.id] ?? keyed(l.st, 'p')[m.id]);
    (out ||= {})[m.id] = keyPushed(d, at, v, SETTINGS.keyReach, m.lim && m.bank === (l.st.bank|0) ? m.lim : null);
  }
  return out;
}
// a pulse grows a layer; an effect has no size, so it drops out and comes back
function keyPulsed(layer){
  const hit = layered() && keyOf(layer.st)?.hit; if(!hit) return layer;
  return isFx(layer.st.scene) ? {...layer, opacity: layer.opacity*(1 - hit)} : {...layer, scale: layer.scale*(1 + KEY_PULSE*hit)};
}
// (a form by itself pulses through its own Zoom, so it is still drawn straight to the canvas: liveView, 12e3-performance.js)

/* each frame (tick, 12-render.js) */
function keyStep(now){
  const dt = Math.min(.25, Math.max(0, now - keyStepAt)/1000); keyStepAt = now;
  if(!keyPlayOn && !keyLive.size) return;
  if(keyPlayOn && keySignature(LAYERS) !== keySig) keySync();   // a sequence or the timeline changed the layers without building the panel
  const live = new Map(), of = st => { if(!live.has(st)) live.set(st, {push: [], hit: 0}); return live.get(st); };
  KEY_PUSH.forEach(([up, down], i)=>{
    keyPush[i] = keyEase(keyPush[i], (keyHeld.has(up) ? 1 : 0) - (keyHeld.has(down) ? 1 : 0), dt, SETTINGS.keyRelease);
    const m = keyMap[i], l = m && LAYERS[m.layer];
    if(l && keyPush[i]) of(l.st).push.push([m, keyPush[i]]);
  });
  const hits = keyHitLayers(LAYERS), shown = hits.join();
  if(shown !== keyHitsShown){ keyHitsShown = shown; keyShowCaps(); }   // a layer hidden or locked since
  KEY_HIT.forEach((_, i)=>{
    keyPulse[i] = keyFade(keyPulse[i], dt);
    if(keyDue[i] && now >= keyDue[i]){ keyDue[i] = 0; keyPulse[i] = 1; }
    const l = LAYERS[hits[i]];
    if(l && keyPulse[i]) of(l.st).hit = keyPulse[i];
  });
  if(live.size || keyLive.size) requestDraw();   // one more after the last, to draw the look as it was
  keyLive = live;
}
function keyLetGo(){ keyHeld.clear(); keyDue.fill(0); keyShowPressed(); }
// true when the key was one of ours. Shift passes through, so ⇧R and the rest still work
function keyPlayDown(e){
  if(!keyPlayOn || overviewOn || e.shiftKey || !KEY_CODES.has(e.code)) return false;
  e.preventDefault();
  if(e.repeat) return true;
  keyHeld.add(e.code);
  const hit = KEY_HIT.indexOf(e.code), now = performance.now();
  if(hit >= 0) keyDue[hit] = SETTINGS.keyBeat ? keyBeatAt(now, stageOrigin, TEMPO.bpm) : now;
  keyShowPressed();
  return true;
}
window.addEventListener('keyup', e=>{
  if(e.key === 'Meta') keyLetGo();   // a Mac sends no keyup for keys let go while ⌘ is down
  else if(keyHeld.delete(e.code)) keyShowPressed();
});
window.addEventListener('blur', keyLetGo);
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) keyLetGo(); });
function setKeyPlay(on){
  keyPlayOn = !!on; keyLetGo();
  if(!keyPlayOn){ keyPush.fill(0); keyPulse.fill(0); }
  buildPanel();   // its section fills the keys (keySync)
}

/* the assignments */
function keyStore(map){
  keyMap = keyCleanMap(map, LAYERS);
  delete SETTINGS.keyMaps[keySig]; SETTINGS.keyMaps[keySig] = keyMap;   // the newest last, so the oldest go first
  for(const k of Object.keys(SETTINGS.keyMaps).slice(0, -KEY_MAPS_KEPT)) delete SETTINGS.keyMaps[k];
  saveSettings();
}
// a set picked without a test, good enough to play at once
function keyQuickMap(){
  const plays = LAYERS.filter(autoPlays), front = plays.filter(l => l !== LAYERS[0]), use = front.length ? front : plays;
  return keyAssign(use.map(l => ({layer: LAYERS.indexOf(l), bank: l.st.bank|0, scores: autoRanked(l.st.scene)})));
}
const keySetup = shuffle => autoRun(async ()=>{
  await waitForPrograms(scenesInUse());
  const pace = autoPacer(), use = await autoFront(pace), sets = [];
  for(const [n, l] of use.entries()) sets.push({layer: LAYERS.indexOf(l), bank: l.st.bank|0, scores: await autoScores(l, pace, f => autoSay(`Testing ${use.length > 1 ? `layer ${n + 1} of ${use.length}` : 'the sliders'}… ${Math.round(f*100)}%`))});
  const map = keyAssign(sets, shuffle ? Math.random : null);
  await autoHold(); await pace();
  if(!map.length) return 'Nothing here has a slider to push. The bottom row still pulses the layers.';
  keyStore(map);
  return '';
}, 'keys');
// called whenever the panel is built, which every change of visualizer does. A new set of visualizers gets keys at once, and
// better ones after a test, unless a show is running: testing takes time from the picture
function keySync(){
  const sig = keySignature(LAYERS);
  if(keyPlayOn && sig !== keySig){
    keySig = sig; keyLetGo();
    const saved = Object.hasOwn(SETTINGS.keyMaps, sig) && keyCleanMap(SETTINGS.keyMaps[sig], LAYERS);
    if(saved && saved.some(Boolean)) keyMap = saved;
    else {
      keyMap = keyCleanMap(keyQuickMap(), LAYERS);
      if(!liveOn && !stageMode && !tlPlay && !seqPlay) setTimeout(()=>{ if(keyPlayOn && keySig === sig && keySignature(LAYERS) === sig) keySetup(false); }, 0);
    }
  }
  keyShowCaps();
}

/* the caps over the image */
const keyCapsEl = document.createElement('div');
keyCapsEl.id = 'keyCaps'; keyCapsEl.hidden = true; keyCapsEl.setAttribute('aria-hidden', 'true');
document.getElementById('stage').appendChild(keyCapsEl);
const keySlider = m => m ? (mouseParamDef(LAYERS[m.layer].st.scene, m.id) || [, m.id])[1] : '';
function keyShowCaps(){
  keyCapsEl.hidden = !keyPlayOn || !SETTINGS.keyCaps || overviewOn;
  if(keyCapsEl.hidden) return;
  const cap = code => `<kbd data-k="${code}">${capName(code)}</kbd>`, hits = keyHitLayers(LAYERS);
  keyCapsEl.innerHTML = `<div>${KEY_PUSH.map(([u, d], i) => keyMap[i] ? `<span>${cap(u)}${cap(d)}<small>${layered() ? keyMap[i].layer + 1 + ' ' : ''}${esc(keySlider(keyMap[i]))}</small></span>` : '').join('')}</div>
    <div>${hits.map((n, i) => `<span>${cap(KEY_HIT[i])}<small>${layered() ? n + 1 + ' ' + esc(layerLabel(LAYERS[n])) : 'Pulse'}</small></span>`).join('')}</div>`;
  keyShowPressed();
}
function keyShowPressed(){ keyCapsEl.querySelectorAll('kbd').forEach(k => k.classList.toggle('on', keyHeld.has(k.dataset.k))); }

/* Look tab: Play from the keyboard */
function buildKeySection(){
  const s = section('Play from the keyboard', false);
  keySync();
  const off = autoBusy ? ' disabled' : '', note = autoNoteFor === 'keys' ? autoNote : '';
  s.innerHTML = `<div class="btns"><button id="keyPlayBtn" class="${keyPlayOn ? 'on' : ''}" aria-pressed="${keyPlayOn}">${keyPlayOn ? 'Stop playing' : 'Play from the keyboard'} <kbd>\`</kbd></button>${keyPlayOn ? `<button id="keyAuto" title="Test the sliders and put the strongest on the keys"${off}>Auto setup</button><button id="keyShuffle" title="Another strong set"${off}>Shuffle</button>` : ''}</div>
    <div class="hint" id="keyNote" role="status">${esc(note)}</div><div class="playRows"></div>
    <div class="hint">${keyPlayOn ? 'Hold <b>Q–O</b> to push a slider up and <b>A–L</b> to push it down. It springs back when you let go. Tap <b>Z–M</b> to pulse a layer. Letter shortcuts wait until you stop with <b>`</b> or Esc; with Shift they still work.' : 'Hold keys to push sliders and tap keys to pulse layers. The look itself never changes, and exports leave it out.'}</div>`;
  s.querySelector('#keyPlayBtn').onclick = e=>{ setKeyPlay(!keyPlayOn); document.getElementById('keyPlayBtn')?.focus({preventScroll: true}); };
  if(!keyPlayOn) return;
  s.querySelector('#keyAuto').onclick = ()=>keySetup(false);
  s.querySelector('#keyShuffle').onclick = ()=>keySetup(true);
  const rows = s.querySelector('.playRows');
  const menu = LAYERS.map((l, i) => { const o = SCENES[l.st.scene].params.filter(d => routeTarget('p.' + d[0], l.st.scene)).map(d => `<option value="${i}:${esc(d[0])}">${layered() ? i + 1 + '. ' : ''}${esc(d[1])}</option>`).join(''); return o && `<optgroup label="${esc(`${i + 1}. ${layerLabel(l)}`)}">${o}</optgroup>`; }).join('');
  KEY_PUSH.forEach(([up, down], i)=>{
    const row = document.createElement('div'); row.className = 'row playRow';
    row.innerHTML = `<label for="keySel${i}"><kbd>${capName(up)}</kbd> <kbd>${capName(down)}</kbd></label><select id="keySel${i}"${off}><option value="">Nothing</option>${menu}</select>`;
    const sel = row.querySelector('select'); sel.value = keyMap[i] ? keyMap[i].layer + ':' + keyMap[i].id : '';
    sel.onchange = ()=>{
      const at = sel.value.indexOf(':'), next = keyMap.slice(), layer = +sel.value.slice(0, at);
      next[i] = at < 0 ? null : {layer, id: sel.value.slice(at + 1), bank: LAYERS[layer].st.bank|0, lim: null};   // picked by hand: the whole range
      keyStore(next); keyShowCaps(); sel.blur();   // so the keys play again
    };
    rows.appendChild(row);
  });
  s.appendChild(sliderRow(['keyReach', 'Push strength', .05, 1, .01, .35], SETTINGS, saveSettings));
  s.appendChild(sliderRow(['keyRelease', 'Spring back (s)', .05, 3, .05, .35], SETTINGS, saveSettings));
  s.appendChild(sliderRow(['keyBeat', 'Pulse on the beat', 0, 1, 1, 0, B], SETTINGS, ()=>{ SETTINGS.keyBeat = !!SETTINGS.keyBeat; saveSettings(); }));
  s.appendChild(sliderRow(['keyCaps', 'Show the keys', 0, 1, 1, 1, B], SETTINGS, ()=>{ SETTINGS.keyCaps = !!SETTINGS.keyCaps; saveSettings(); keyShowCaps(); }));
}
