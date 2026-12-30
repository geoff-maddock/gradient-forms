/* ============================================================================
   Visualizer list thumbnails (#56): one still per visualizer (its first preset).
   While the app is idle, tick() asks for one at a time: it is drawn into the
   bottom-left corner of the main canvas, copied out, and the frame is redrawn
   over it. Overview's tiles fill the cache too. Shaders that aren't compiled yet
   are compiled in the background, one at a time, only where that doesn't stall
   (KHR_parallel_shader_compile); otherwise a still appears once its visualizer
   has been opened or shown in Overview. The stills last for the session.
   ========================================================================== */
const THUMB_W = 88, THUMB_H = 50;   // two pixels per CSS pixel of the 44×25 tile
const thumbStates = {};
let thumbAt = 0;
const thumbCanvas = document.createElement('canvas'); thumbCanvas.width = THUMB_W; thumbCanvas.height = THUMB_H;
const thumbCtx = thumbCanvas.getContext('2d');
// the middle of a source rectangle, cropped to the thumbnail's shape, as a data URL (null if the canvas can't be read)
function thumbData(src, sx, sy, sw, sh){
  const ar = THUMB_W/THUMB_H;
  if(sw/sh > ar){ const w = sh*ar; sx += (sw - w)/2; sw = w; } else { const h = sw/ar; sy += (sh - h)/2; sh = h; }
  thumbCtx.fillStyle = '#000'; thumbCtx.fillRect(0, 0, THUMB_W, THUMB_H);
  thumbCtx.drawImage(src, sx, sy, sw, sh, 0, 0, THUMB_W, THUMB_H);
  try{ return thumbCanvas.toDataURL('image/jpeg', .85); } catch(e){ return null; }
}
// into the visualizer list's cache, and onto its entry
function storeThumb(sc, src, sx, sy, sw, sh){
  const d = thumbData(src, sx, sy, sw, sh); if(!d) return;
  THUMBS[sc] = d;
  const el = document.querySelector(`#presets li[data-sc="${sc}"] .thumb`);
  if(el) el.style.backgroundImage = `url(${d})`;
}
// draw a state square into the canvas corner and read the middle back
// (null while a simulation is still catching up: the caller keeps the same state and tries again next time)
function renderThumb(st){
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  VIEW = [THUMB_W, THUMB_W]; simWaiting = false;
  try{ drawScene(st, .2, 0); } finally { VIEW = null; }
  if(simWaiting) return null;
  return thumbData(canvas, 0, canvas.height - THUMB_W, THUMB_W, THUMB_W);
}
const hide = (o, k, v) => Object.defineProperty(o, k, {value: v, writable: true, configurable: true});   // not enumerable: never saved or copied
/* Layer rows (#58): a still of each layer as it is now (its own preset, palette, linked colours,
   words), redrawn whenever the layer changes. Effect layers have nothing of their own to show. */
const layerThumbKey = l => { const pal = linkedPal(l) || l.st.pal; return JSON.stringify(Object.assign({}, l.st, {pal, mo: null})); };
function layerThumbStep(){
  if(!layered()) return false;
  const first = document.querySelector('.lyr .lthumb'); if(!first || !first.offsetParent) return false;
  for(const l of LAYERS){
    if(isFx(l.st.scene)) continue;
    const key = layerThumbKey(l);
    if(l._thumbKey === key || formState(l.st, LAYERS) !== 'ready') continue;
    if(!l._thumbSt || l._thumbStKey !== key){ hide(l, '_thumbSt', Object.assign({}, l.st, {pal: linkedPal(l) || l.st.pal, aspect: 1})); hide(l, '_thumbStKey', key); }
    const d = renderThumb(l._thumbSt);
    if(simWaiting) return true;   // a simulation catching up: the same state next time
    simDrop(l._thumbSt);
    hide(l, '_thumbKey', key);
    hide(l, '_thumb', d);
    const el = document.querySelector(`.lyr[data-i="${LAYERS.indexOf(l)}"] .lthumb`);
    if(el && d) el.style.backgroundImage = `url(${d})`;
    return true;
  }
  return false;
}
/* Preset stills (#74): the current visualizer's preset buttons first, then the favourites in the list */
const stillStates = {};   // a still's state, kept until it's made (a simulation takes a few goes to catch up)
function presetStill(sc, i, e, key){
  const st = stillStates[key] || (stillStates[key] = Object.assign(stateFromEntry(e, i), {aspect: 1, mo: null}));
  if(SCENES[sc].image && S && S.scene === sc) { st.img = S.img || ''; if(S.video) st.video = S.video; }   // a picture visualizer shows your picture
  if(formState(st) !== 'ready') return;   // the forms on its posters are still compiling
  const d = renderThumb(st);
  if(simWaiting) return;
  delete stillStates[key]; simDrop(st);
  if(!d) return;
  PTHUMBS[key] = d;
  const b = document.querySelector(`#bank button[data-i="${i}"] .pth`);
  if(b && S && S.scene === sc) b.style.backgroundImage = `url(${d})`;
  const f = document.querySelector(`#presets li[data-fav="${CSS.escape(key)}"] .thumb`);
  if(f) f.style.backgroundImage = `url(${d})`;
}
function presetThumbStep(){
  const bank = document.getElementById('bank');
  if(S && bank && bank.offsetParent && programState(S.scene) === 'ready'){
    const L = bankList(S.scene), i = L.findIndex((e, j) => !PTHUMBS[presetThumbKey(S.scene, j, e)]);
    if(i >= 0){ presetStill(S.scene, i, L[i], presetThumbKey(S.scene, i, L[i])); return true; }
  }
  const list = document.getElementById('presets');
  if(!list || !list.offsetParent) return false;
  const f = favEntries(favList(), '').find(f => !PTHUMBS[f.key] && programState(f.sc) === 'ready');
  if(!f) return false;
  presetStill(f.sc, f.i, bankList(f.sc)[f.i], f.key);
  return true;
}
// called by tick() before the frame is drawn; true when it drew into the canvas, so the frame must be drawn again
function thumbStep(now){
  if(recording || liveOn || overviewOn || now - thumbAt < 150 || now < 1500) return false;
  const list = document.getElementById('presets');
  if(canvas.width < THUMB_W || canvas.height < THUMB_W) return false;
  if(layerThumbStep()){ thumbAt = now; return true; }   // the layer rows first: they show what you're editing
  if(stageThumbStep()){ thumbAt = now; return true; }   // stage slots that came without a still (14c-stage.js)
  if(presetThumbStep()){ thumbAt = now; return true; }  // then the presets you can pick from
  if(!list || !list.offsetParent) return false;
  const todo = thumbsWanted().filter(sc => !THUMBS[sc] && !progFailed[sc]);
  if(!todo.length) return false;
  const sc = todo.find(id => progCache[id]);
  if(!sc){
    if(pscExt && !Object.keys(progPending).length){ startProgram(todo[0]); thumbAt = now; }
    return false;
  }
  thumbAt = now;
  const st = thumbStates[sc] || (thumbStates[sc] = stateFromEntry(BANKS[sc][0], 0));
  st.aspect = 1;   // square, then the middle is cropped out: the subject fills more of the small tile
  const d = renderThumb(st);
  if(simWaiting) return true;   // a simulation catching up: the same state next time
  simDrop(st);
  if(d){ THUMBS[sc] = d; for(const el of document.querySelectorAll(`#presets li[data-sc="${sc}"] .thumb, #setsDlg [data-still="${sc}"]`)) el.style.backgroundImage = `url(${d})`; }
  return true;
}
