/* ============================================================================
   Keyframes on any slider (#306), as the panel sees them. The keys live on the clip
   (14d-timeline.js). While a clip is on screen, right-click a slider to add a key at the
   playhead. A keyed slider shows its value at the playhead, and dragging it moves the
   key there, or adds one. MIDI and presets change the plain value underneath, which the
   keys cover.
   ========================================================================== */
// the control behind a slider, as its keys name it: {key, layer, L, info}, or null when it can't be keyed
function keyControl(obj, id){
  const c = tlPlay && tlPlay.cur; if(!c || !obj) return null;
  for(const L of LAYERS){
    const scope = obj === L ? 'layer' : obj === L.st.p ? 'p' : obj === L.st.g ? 'g' : obj === L.st.bg ? 'bg' : null;
    if(!scope) continue;
    // opacity and scale keys from before #306 belong to the active layer: its slider edits those
    if(scope === 'layer' && L === LAYERS[ACTIVE] && Object.hasOwn(keyLimits, id) && (c.keys || []).some(k => k.key === id)) return {key: id, L, info: keyInfo(L.st.scene, 'layer.' + id)};
    const info = keyInfo(L.st.scene, scope + '.' + id);
    return info && {key: scope + '.' + id, layer: L.keyId, L, info};
  }
  return null;
}
const keysOf = (c, k) => (c.keys || []).filter(x => x.key === k.key && x.layer === k.layer && (x.layer || Object.hasOwn(keyLimits, x.key)));
const keyTime = c => tlTime(tlHead - c.start + c.off);
const keyAt = (c, k) => keysOf(c, k).find(x => Math.abs(x.t - keyTime(c)) < .02);   // about half a frame
function keysChanged(c, keys){
  c.keys = cleanKeys(keys, {layers: LAYERS});
  animateClip(c, LAYERS, S, tlHead); refreshKeys(); requestDraw();
}
// a key for this slider at the playhead: a new one, or a new value for the one there
function keySet(obj, id, v){
  const c = tlPlay && tlPlay.cur, k = keyControl(obj, id); if(!k) return false;
  histBase();   // the clip as it was, so Undo has it to go back to
  const old = keyAt(c, k), before = keysOf(c, k).filter(x => x.t < keyTime(c)).pop();
  if(k.layer === undefined && !Object.hasOwn(keyLimits, k.key)) k.layer = k.L.keyId = newKeyId(LAYERS);
  const key = {key: k.key, layer: k.layer, t: old ? old.t : keyTime(c), v: +v, ease: (old || before)?.ease || 'linear'};
  keysChanged(c, (c.keys || []).filter(x => x !== old).concat(key));
  return true;
}
// a slider was moved: if it has keys, the move goes to the key at the playhead
function keyDrag(obj, id){
  const k = keyControl(obj, id); if(!k || !keysOf(tlPlay.cur, k).length) return;
  if(playing) setPlaying(false);   // the playhead holds still while you set its value
  keySet(obj, id, obj[id]);
}
function keyRemove(obj, id, all){
  const c = tlPlay && tlPlay.cur, k = keyControl(obj, id); if(!k) return;
  const gone = all ? keysOf(c, k) : [keyAt(c, k)];
  histBase(); keysChanged(c, c.keys.filter(x => !gone.includes(x)));
}
// what a keyed slider shows: its value at the playhead (undefined when it has no keys)
function keyedNow(obj, id){
  if(!tlPlay?.cur?.keys?.length) return undefined;
  const k = keyControl(obj, id); if(!k || !keysOf(tlPlay.cur, k).length) return undefined;
  const at = k.key.indexOf('.');
  return at < 0 ? clipValues.get(k.L.st)?.[k.key] : keyValues.get(k.L.st)?.[k.key.slice(0, at)]?.[id];
}
let keyRowsShown = false;
function refreshKeys(){
  const any = !!tlPlay?.cur?.keys?.length;
  if(!any && !keyRowsShown) return;
  keyRowsShown = any;
  for(const r of sliderReg){
    const v = keyedNow(r.obj, r.id), row = r.row || r.r?.closest?.('.row') || r.cb?.closest('.row');
    const was = row?.classList.contains('keyed');
    row?.classList.toggle('keyed', v !== undefined);
    if(v !== undefined || was) showSlider(r, v ?? r.obj[r.id]);
  }
}
// the slider menu's keyframe entries (18b-live.js), for a control of the clip on screen
function keyMenu(tg, obj){
  if(tg.t !== 'slider' || !TL.clips.length) return '';
  const k = keyControl(obj, tg.id), c = tlPlay && tlPlay.cur;
  if(!k){
    const why = c ? 'This setting can\'t change over time in a clip' : 'Click a clip in the timeline first';
    return `<button role="menuitem" data-a="key" disabled title="${why}">Add keyframe</button>`;
  }
  const n = keysOf(c, k).length, here = keyAt(c, k);
  return (here ? '<button role="menuitem" data-a="keyDel">Remove this keyframe</button>'
      : `<button role="menuitem" data-a="key" title="At the playhead, in ${esc(c.name)}${k.info.hold ? '. This setting holds each value until the next key' : ''}">Add keyframe</button>`)
    + (n ? `<button role="menuitem" data-a="keyAll">Remove all its keyframes (${n})</button>` : '');
}
function keyMenuDo(a, tg, obj){
  cancelMorph(); flushPendingSave();
  if(a === 'key') keySet(obj, tg.id, keyedNow(obj, tg.id) ?? obj[tg.id]);
  else keyRemove(obj, tg.id, a === 'keyAll');
  saveHash();
}
