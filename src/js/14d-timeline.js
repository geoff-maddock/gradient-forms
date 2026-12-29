/* ============================================================================
   Timeline (#203): looks laid out in stacked lanes, like a video editor. Each clip
   is a complete look (all layers) with a start and an end in seconds; it keeps
   looping its look, at its own Loop length, for as long as it lasts.
   The lanes stack like layers. At any time each lane shows its own clip; the lowest
   lane playing is the base and draws as itself, and every lane above it is laid
   over the picture below with that lane's blend mode (09-layers.js). Upper lanes
   start on Screen, like Add a layer; a Normal lane covers what is under it, and an
   effect clip on a lane changes the lanes below.
   Clips on the same lane hand over where they overlap, with the incoming clip's
   transition (09b-crossfade.js) across the overlap: one that comes in during
   another fades in, one that ends over a later clip fades out to it, and one that
   sits wholly inside another comes in over its first half and goes back out over
   its second. Clips on different lanes never hand over: they stack.
   A clip can also fade in at its start and out at its end (from and to the lanes below, or black on the base),
   where it doesn't hand over to another clip.
   Each clip is drawn at its own loop phase; splitting or trimming its start keeps
   the picture in place (off: seconds into its loop at its start). A gap is black.
   The timeline shows on screen once you play it or move the playhead; while it
   does, changes to the look go into the base clip on screen. Stop puts back your look.
   ========================================================================== */
const TL_KEY = 'gradientForms.timeline.v1', TL_MAX = 60, TL_TRACKS = 4, TL_MIN = .5, TL_LONGEST = 3600;
const TL_TRANS = ['cut'].concat(XF_IDS);
const TL_LANE_DEFAULT = 2;   // Screen: an upper lane starts like a layer added on top (09-layers.js)
let TL = {v: 2, name: '', clips: [], in: null, out: null, lanes: [0, TL_LANE_DEFAULT, TL_LANE_DEFAULT, TL_LANE_DEFAULT]};   // lanes: each lane's blend (BLENDS index; V1 is the base, always Normal); clip: {name, start, end, off, track: lane 0 (V1) .. 3, trans: 'cut' | a crossfade kind, fadeIn, fadeOut: seconds, look: {active, layers}, still}
let tlPlay = null;      // while the timeline is on screen: {cur: the clip shown, out: {clip, look} fading out, back: your look from before}
let tlHead = 0;         // the playhead, in seconds
let tlSel = null;       // the selected clip
let tlLane = null;      // the lane picked to work in (Add puts clips there), or null for the whole timeline
if(!(SETTINGS.tlZoom >= 2 && SETTINGS.tlZoom <= 120)) SETTINGS.tlZoom = 16;   // pixels per second
SETTINGS.tlSnap = SETTINGS.tlSnap === 0 ? 0 : 1;

const tlTime = v => Math.round(v*100)/100;   // times are kept to a hundredth of a second
const tlClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// a stored clip made safe: layers whose visualizer is gone are dropped, a clip with none left is skipped
const keyLimits = {opacity:[0,1],scale:[.1,3],hue:[-1,1]};
/* Keys come in two kinds. opacity, scale and hue (keyLimits) act on the active layer, after its modulation. All
   others name a layer by its keyId and one of its sliders ('p.twist', 'g.zoom', 'bg.shift', 'layer.x'); they stand
   in for the slider's value, so motion and modulation still move it from there. */
const KEY_LAYER_DEFS = LAYER_DEFS.filter(d => d[0] !== 'rate').concat([
  ['turn','Rotation (°)',-180,180,1,0], ['flipX','Flip horizontal',0,1,1,0,B], ['flipY','Flip vertical',0,1,1,0,B],
  ['matteLuma','Matte channel: Alpha · Luminance',0,1,1,0,I], ['matteInvert','Invert matte',0,1,1,0,B], ['matteBlur','Matte edge softness',0,.025,.001,0],
  ['warpX','Displacement: horizontal',-.5,.5,.005,0], ['warpY','Displacement: vertical',-.5,.5,.005,0], ['warpEdge','Displacement edges: Clip · Mirror · Wrap',0,2,1,1,I]],
  STEER_AMOUNTS.map(([k,n,...r]) => [k,'Steering: '+n.toLowerCase(),...r]), [['steerSoft','Steering: softness',...STEER_SOFT.slice(2)]]);
// a slider that keys can move: {label, min, max, step, hold: it can only hold}, or null
function keyInfo(scene, key){
  const sc = SCENES[scene]; if(!sc || typeof key !== 'string') return null;
  const at = key.indexOf('.'), scope = key.slice(0, at), id = key.slice(at + 1);
  const d = scope === 'bg' ? (id === 'shift' ? ['shift','Background palette offset',0,1,.005] : null)
    : (scope === 'p' ? sc.params : scope === 'g' ? GLOBAL : scope === 'layer' ? KEY_LAYER_DEFS : []).find(d => d[0] === id);
  if(!d || (scope === 'g' && id === 'loop')) return null;
  const kind = morphKind(d);
  if(d[6] === I && kind === 'lerp') return null;   // cycles per loop: a change would jump mid-loop
  if(scope === 'p' && (sc.sim?.keys.includes(id) || sc.points?.keys.includes(id))) return null;   // these restart the simulation or rebuild the points
  if(scope === 'g' && id === 'seed' && (sc.sim || sc.points)) return null;
  return {label: d[1], min: d[2], max: d[3], step: d[4], hold: kind !== 'lerp', whole: d[6] === I || d[6] === B};
}
function newKeyId(layers){
  let id; do id = 1 + Math.floor(Math.random()*2**31); while(layers.some(l => l.keyId === id));
  return id;
}
// look: the clip's; without it, or without the layer a key names, only the first kind is kept
function cleanKeys(list, look){
  if(!Array.isArray(list)) return [];
  const out = [];
  for(const k of list){
    if(!k || !Number.isFinite(k.t) || !Number.isFinite(k.v)) continue;
    const t = tlTime(tlClamp(k.t, 0, TL_LONGEST*2)), ease = ['hold','linear','smooth'].includes(k.ease) ? k.ease : 'linear';
    if(Object.hasOwn(keyLimits, k.key)){ out.push({key: k.key, t, v: tlClamp(k.v, ...keyLimits[k.key]), ease}); continue; }
    const layer = k.layer && look?.layers.find(l => l.keyId === k.layer), d = layer && keyInfo(layer.st.scene, k.key);
    if(!d) continue;
    const v = tlClamp(k.v, d.min, d.max);
    out.push({key: k.key, layer: k.layer, t, v: d.whole ? Math.round(v) : v, ease: d.hold ? 'hold' : ease});
  }
  return out.sort((a, b) => a.t - b.t);
}
// one control's value at time t: held outside its keys
function keyValue(points, t){
  const i = points.findIndex(p => p.t > t);
  if(i <= 0) return points[i === 0 ? 0 : points.length - 1].v;
  const a = points[i-1], b = points[i], k = (t - a.t)/(b.t - a.t);
  return a.v + (b.v - a.v)*(a.ease === 'hold' ? 0 : a.ease === 'smooth' ? k*k*(3 - 2*k) : k);
}
function clipKeys(keys,t){
  const values={};
  for(const key of Object.keys(keyLimits)){
    const points=keys.filter(k=>k.key===key);
    if(points.length) values[key]=keyValue(points,t);
  }
  return values;
}
// the keys of each control, in the order they first appear: [{key, layer, points}]
function keyTracks(keys){
  const tracks = new Map();
  for(const k of keys || []){
    const id = (k.layer || '') + ':' + k.key;
    if(!tracks.has(id)) tracks.set(id, {key: k.key, layer: k.layer, points: []});
    tracks.get(id).points.push(k);
  }
  return [...tracks.values()];
}
function clearClip(layers){ for(const l of layers){ clipValues.delete(l.st); keyValues.delete(l.st); videoSeconds.delete(l.st); } }
// put clip c's keyframes at timeline time t on its layers, as drawn; st: the active layer's state
function animateClip(c, layers, st, t){
  clearClip(layers);
  if(c) for(const l of layers) if(l.st.video) videoSeconds.set(l.st, t - c.start + (+c.off || 0));
  if(!c?.keys?.length) return;
  const at = t - c.start + c.off;
  clipValues.set(st, clipKeys(c.keys, at));
  for(const {key, layer, points} of keyTracks(c.keys)){
    const l = layer && layers.find(l => l.keyId === layer); if(!l) continue;
    const dot = key.indexOf('.'), scope = key.slice(0, dot);
    const all = keyValues.get(l.st) || {};
    (all[scope] ||= {})[key.slice(dot + 1)] = keyValue(points, at);
    keyValues.set(l.st, all);
  }
}
// a key's control in words, with its layer when the look has several
function keyName(c, k){
  if(!k.layer) return TL_KEY_NAMES[k.key];
  const i = c.look.layers.findIndex(l => l.keyId === k.layer), d = i < 0 ? null : keyInfo(c.look.layers[i].st.scene, k.key);
  return (c.look.layers.length > 1 ? `Layer ${i + 1} · ` : '') + (d ? d.label.split(':')[0] : k.key);
}
function sanitizeClip(o){
  if(!o || typeof o !== 'object' || !o.look || !Array.isArray(o.look.layers)) return null;
  const layers = o.look.layers.filter(l => l && typeof l === 'object' && l.st && typeof l.st === 'object' && sanitizeState(clone(l.st)));
  if(!layers.length) return null;
  const look = {active: tlClamp(o.look.active|0, 0, layers.length - 1), layers};
  const s = +o.start, start = tlTime(isFinite(s) ? tlClamp(s, 0, TL_LONGEST - TL_MIN) : 0);
  const e = +o.end, end = tlTime(Math.min(TL_LONGEST, Math.max(start + TL_MIN, isFinite(e) ? e : start + 2*stepLoopSec({look}))));
  const f = +o.off, fade = v => isFinite(+v) ? tlTime(tlClamp(+v, 0, end - start)) : 0;
  return {
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : describeLook(look)).slice(0, 60),
    start, end, keys:cleanKeys(o.keys, look),
    off: isFinite(f) ? tlTime(tlClamp(f, 0, TL_LONGEST)) : 0,
    track: tlClamp(o.track|0, 0, TL_TRACKS - 1),
    trans: TL_TRANS.includes(o.trans) ? o.trans : 'fade',
    fadeIn: fade(o.fadeIn), fadeOut: fade(o.fadeOut),
    look,
    still: typeof o.still === 'string' && o.still.startsWith('data:image/') ? o.still : '',
  };
}
const tlSort = () => TL.clips.sort((a, b) => a.start - b.start);   // stable: clips starting together keep their order
// stored lane blends made safe. Before v2 every lane defaulted to Normal, which hid the lanes below, so an old
// timeline's Normal upper lanes become Screen once; a v2 timeline keeps a Normal lane it chose
function sanitizeLanes(a, v){
  if(!Array.isArray(a)) return Array.from({length: TL_TRACKS}, (_, k) => k ? TL_LANE_DEFAULT : 0);
  return Array.from({length: TL_TRACKS}, (_, k) => {
    if(!k) return 0;
    const b = a[k] === undefined ? TL_LANE_DEFAULT : tlClamp(a[k]|0, 0, BLENDS.length - 1);
    return b === 0 && v !== 2 ? TL_LANE_DEFAULT : b;
  });
}
const sanitizeClips = list => (Array.isArray(list) ? list : []).map(sanitizeClip).filter(Boolean).slice(0, TL_MAX).sort((a, b) => a.start - b.start);
try{ const o = JSON.parse(localStorage.getItem(TL_KEY) || 'null'); if(o){ TL.clips = sanitizeClips(o.clips); TL.name = typeof o.name === 'string' ? o.name.slice(0, 60) : ''; TL.lanes = sanitizeLanes(o.lanes, o.v); Object.assign(TL, cleanMarks(o)); TL.music = cleanMusic(o.music); } }catch(e){}
function saveTl(){ if(SETTINGS.autoProject) scheduleProject(); try{ localStorage.setItem(TL_KEY, JSON.stringify({v: 2, name: TL.name, clips: TL.clips, lanes: TL.lanes, in: TL.in, out: TL.out, music: TL.music})); return true; }catch(e){ storageWarning(); return false; } }
function tlSetLane(track, blend){
  if(!(track >= 1 && track < TL_TRACKS)) return false;
  TL.lanes[track] = tlClamp(blend|0, 0, BLENDS.length - 1);
  saveTl();
  return true;
}
// the In and Out markers (seconds, or null when not set), made safe: Out is always after In
function cleanMarks(o){
  const at = v => typeof v === 'number' && Number.isFinite(v) ? tlTime(tlClamp(v, 0, TL_LONGEST)) : null;
  const a = at(o?.in), b = at(o?.out);
  return a !== null && b !== null && b <= a ? {in: null, out: null} : {in: a, out: b};
}
// set a marker at time t (null clears it); one on the wrong side of the other clears the other
function tlMark(which, t){
  const v = t === null ? null : tlTime(tlClamp(t, 0, tlLength())), other = which === 'in' ? 'out' : 'in';
  TL[which] = v;
  if(v !== null && TL[other] !== null && (which === 'in' ? TL.out <= v : TL.in >= v)) TL[other] = null;
  saveTl(); tlRender();
}
// the stretch an export covers: 'marks' (In to Out), 'clip' (the selected one) or the whole timeline; null if there's no such part
function tlRange(part){
  const len = tlLength(), c = TL.clips.includes(tlSel) ? tlSel : null;
  if(part === 'clip') return c && {from: c.start, to: c.end};
  if(part !== 'marks') return {from: 0, to: len};
  const from = TL.in ?? 0, to = Math.min(TL.out ?? len, len);
  return (TL.in !== null || TL.out !== null) && to > from ? {from, to} : null;
}
const tlLength = () => TL.clips.reduce((m, c) => Math.max(m, c.end), 0);
// which of two clips draws on top: the higher lane, then the later start, then the later one in the list
const tlAbove = (a, b) => a.track - b.track || a.start - b.start || TL.clips.indexOf(a) - TL.clips.indexOf(b);
const tlLaneFree = (track, s, e, skip) => !TL.clips.some(x => x !== skip && x.track === track && x.start < e && s < x.end);

/* editing */
// add the look on screen at the playhead, two of its loops long, in lane `lane` when given (even over a clip there:
// on one lane they transition), else in the lowest lane with room; the playhead moves to its end
function tlAdd(lane){
  if(TL.clips.length >= TL_MAX) return null;
  const look = lookOfNow(), len = 2*stepLoopSec({look}), start = tlTime(tlClamp(tlHead, 0, TL_LONGEST - len));
  let track = 0;
  if(lane >= 0 && lane < TL_TRACKS) track = lane|0;
  else while(track < TL_TRACKS - 1 && !tlLaneFree(track, start, start + len)) track++;
  const c = sanitizeClip({name: describeLook(look), start, end: start + len, track, trans: 'fade', look, still: stageStill()});
  TL.clips.push(c); tlSort(); saveTl();
  tlSel = c; tlHead = c.end;
  return c;
}
// add visualizer `vis` (on preset `preset`, else its first) by itself to lane `track` at time t, two of its loops
// long; it is selected and the playhead moves to its end. null at 60 clips, or for an unknown visualizer or lane
function tlAddVis(vis, preset, track, t){
  if(TL.clips.length >= TL_MAX || !Object.hasOwn(SCENES, vis) || !(track >= 0 && track < TL_TRACKS)) return null;
  const list = bankList(vis), p = preset > 0 && preset < list.length ? preset|0 : 0, st = stateFromEntry(list[p], p);
  st.mo = motionFromSet(vis, 0, false);
  const look = JSON.parse(JSON.stringify({active: 0, layers: [Object.assign(layerProps(newLayer(st, BOTTOM)), {st})]}, (k, v) => k === 'aspect' || k === 'res' ? undefined : v));
  const len = 2*stepLoopSec({look}), start = tlTime(tlClamp(+t || 0, 0, TL_LONGEST - len));
  const c = sanitizeClip({name: describeLook(look), start, end: start + len, track, trans: 'fade', look, still: (typeof THUMBS !== 'undefined' && THUMBS[vis]) || ''});
  if(!c) return null;
  TL.clips.push(c); tlSort(); saveTl();
  tlSel = c; tlHead = c.end;
  return c;
}
// moving and trimming happen while dragging, so they don't save: the editor saves when the drag ends
function tlMove(c, start, track){
  const len = c.end - c.start;
  c.start = tlTime(tlClamp(+start || 0, 0, TL_LONGEST - len)); c.end = tlTime(c.start + len);
  c.track = tlClamp(track|0, 0, TL_TRACKS - 1);
  tlSort();
}
// trim one edge to time t; trimming the start keeps the picture where it was (the clip's loop carries on underneath).
// from: the clip as the drag began, so moving out and back in one drag changes nothing
function tlTrim(c, edge, t, from = c){
  if(edge === 'l'){
    const s = tlTime(tlClamp(+t || 0, 0, c.end - TL_MIN)), L = stepLoopSec(c);
    let off = from.off + s - from.start, add = 0;
    if(off < 0){ add = tlTime(Math.ceil(-off/L - 1e-9)*L); off += add; }   // pulled out past where its look began: whole loops go in front, and the keys move along
    if(add || from !== c) c.keys = (from.keys || []).map(k => ({...k, t: tlTime(k.t + add)}));
    c.off = tlTime(Math.max(0, off)); c.start = s; tlSort();
  }
  else c.end = tlTime(tlClamp(+t || 0, c.start + TL_MIN, TL_LONGEST));
}
function tlDel(i){
  const c = TL.clips[i]; if(!c) return false;
  TL.clips.splice(i, 1);
  if(tlSel === c) tlSel = null;
  saveTl();
  return true;
}
// cut clip c in two at time t; the second half carries on seamlessly and comes in with a cut
function tlSplit(c, t){
  if(!c || TL.clips.length >= TL_MAX || !(t - c.start >= TL_MIN && c.end - t >= TL_MIN)) return null;
  const b = Object.assign(clone(c), {start: tlTime(t), off: tlTime(c.off + t - c.start), trans: 'cut', fadeIn: 0});
  c.end = tlTime(t); c.fadeOut = 0;   // the fades stay on the outer ends
  TL.clips.push(b); tlSort(); saveTl();
  tlSel = b;
  return b;
}
// a copy right after clip c, in the same lane if there's room there, else the next lane up that has room
function tlDup(c){
  if(!c || TL.clips.length >= TL_MAX) return null;
  const len = c.end - c.start, s = Math.min(c.end, TL_LONGEST - len);
  let track = c.track; while(track < TL_TRACKS - 1 && !tlLaneFree(track, s, s + len)) track++;
  if(!tlLaneFree(track, s, s + len)) track = c.track;
  const b = Object.assign(clone(c), {start: tlTime(s), end: tlTime(s + len), track});
  TL.clips.push(b); tlSort(); saveTl();
  tlSel = b;
  return b;
}
// snapping: the nearest of the targets within tol seconds, else v itself
function tlSnap(v, targets, tol){
  let best = v, bd = tol;
  for(const t of targets){ const d = Math.abs(t - v); if(d <= bd){ best = t; bd = d; } }
  return best;
}
// what a dragged clip snaps to: the start, the playhead, and the other clips' edges
const tlTargets = skip => [0, tlHead].concat(...TL.clips.filter(x => x !== skip).map(x => [x.start, x.end]));
// where clip c's loop starts again (its phase is 0), between a and b
function tlLoopMarks(c, a, b){
  const L = stepLoopSec(c), o = c.off % L, out = [];
  for(let t = c.start - o + Math.max(0, Math.ceil((a - c.start + o)/L))*L; t <= b && out.length < 500; t += L) out.push(t);
  return out;
}

/* what the timeline shows at time t */
const clipPhase = (c, t) => { const L = stepLoopSec(c); return (((t - c.start + (+c.off || 0))/L) % 1 + 1) % 1; };
// how two overlapping clips meet when A draws over B: who comes in, who goes, and over which stretch (null: B is hidden under A)
function tlMeet(A, B){
  if(A.start <= B.start && A.end >= B.end) return null;
  if(A.start >= B.start && A.end <= B.end) return {inc: A, out: B, s: A.start, e: A.end, inside: true};
  if(A.start >= B.start) return {inc: A, out: B, s: A.start, e: B.end, inside: false};
  return {inc: B, out: A, s: B.start, e: A.end, inside: false};   // A ends over B: B takes over as A goes
}
const tlOne = (c, t) => ({inc: c, out: null, k: 1, ph: clipPhase(c, t), phOut: 0});
// of the clips in list playing at time t: the one that shows, the one it is blending with, and how far the blend is (0 = all out .. 1 = all in)
function tlResolve(list, t){
  const on = list.filter(c => c.start <= t && t < c.end).sort(tlAbove);
  if(!on.length) return {inc: null, out: null, k: 0, ph: 0, phOut: 0};
  const A = on[on.length - 1];
  let m = null;
  for(let j = on.length - 2; j >= 0 && !m; j--) m = tlMeet(A, on[j]);   // the next clip down that isn't hidden under A
  if(!m || m.inc.trans === 'cut') return tlOne(A, t);   // a cut: the clip on top just covers the one under it
  const x = m.inside ? (t - m.s)/((m.e - m.s)/2) : (t - m.s)/(m.e - m.s);
  const y = tlClamp(m.inside && x > 1 ? 2 - x : x, 0, 1);
  if(y >= 1) return tlOne(m.inc, t);
  return {inc: m.inc, out: m.out, k: y*y*(3 - 2*y), ph: clipPhase(m.inc, t), phOut: clipPhase(m.out, t)};
}
// what one lane shows at time t (its own clips hand over where they overlap)
const tlLaneAt = (track, t) => tlResolve(TL.clips.filter(c => c.track === track), t);
// the base at time t: the lowest lane playing, with its lane (track -1 in a gap)
function tlAt(t){
  for(let k = 0; k < TL_TRACKS; k++){ const r = tlLaneAt(k, t); if(r.inc) return Object.assign(r, {track: k}); }
  return {inc: null, out: null, k: 0, ph: 0, phOut: 0, track: -1};
}
// whether another clip on c's lane is playing across its start ('l') or end ('r'): the two hand over there, so a fade doesn't apply
function tlEdgeMet(c, edge){
  return TL.clips.some(x => x !== c && x.track === c.track && (edge === 'l'
    ? x.end > c.start && (x.start < c.start || x.start === c.start && tlAbove(c, x) > 0)
    : x.start < c.end && (x.end > c.end || x.end === c.end && tlAbove(c, x) > 0)));
}
// how far clip c has faded in at time t (1: fully), from its Fade in and Fade out
function tlFade(c, t){
  const len = c.end - c.start, ease = x => { x = tlClamp(x, 0, 1); return x*x*(3 - 2*x); };
  let f = 1;
  if(c.fadeIn > 0 && !tlEdgeMet(c, 'l')) f *= ease((t - c.start)/Math.min(c.fadeIn, len));
  if(c.fadeOut > 0 && !tlEdgeMet(c, 'r')) f *= ease((c.end - t)/Math.min(c.fadeOut, len));
  return f;
}
// how far the base has faded in; in a transition, between its two clips' fades
const tlBaseFade = (a, t) => !a.inc ? 1 : a.out ? tlFade(a.out, t)*(1 - a.k) + tlFade(a.inc, t)*a.k : tlFade(a.inc, t);
// what the lanes above lane `under` lay over the base at time t, bottom to top: {clip, ph, op}, and in a transition
// also from: {clip, ph, op} going out, its kind and k. Dip has no black to go through up here: the lane's clip goes
// out to the lanes below, then the next one comes in from them
function tlOver(t, under){
  const out = [];
  for(let k = Math.max(0, under + 1); k < TL_TRACKS; k++){
    const r = tlLaneAt(k, t);
    if(!r.inc) continue;
    const inc = {clip: r.inc, ph: r.ph, op: tlFade(r.inc, t)};
    if(!r.out){ out.push(inc); continue; }
    const from = {clip: r.out, ph: r.phOut, op: tlFade(r.out, t)};
    if(r.inc.trans === 'dip'){ const c = r.k < .5 ? from : inc; out.push(Object.assign(c, {op: c.op*Math.abs(1 - 2*r.k)})); }
    else out.push(Object.assign(inc, {from, kind: r.inc.trans, k: r.k}));
  }
  return out;
}
// every transition on the timeline, to mark on the lanes: {inc, out, s, e} (only clips on the same lane hand over)
function tlZones(){
  const out = [];
  for(const A of TL.clips) for(const B of TL.clips){
    if(A === B || A.track !== B.track || tlAbove(A, B) <= 0 || !(A.start < B.end && B.start < A.end)) continue;
    const m = tlMeet(A, B);
    if(m && m.inc.trans !== 'cut') out.push({inc: m.inc, out: m.out, s: m.s, e: m.e});
  }
  return out;
}
// a clip's look as layer objects ready to draw (for the clip fading out)
function tlLook(look){
  const layers = layersFromLook(look), active = tlClamp(look.active|0, 0, layers.length - 1);
  for(const l of layers){ l.st.aspect = S.aspect; l.st.res = S.res; }
  return {layers, active, s: layers[active].st};
}
// a blended lane's clip as layers ready to draw, made once per look (so Trails keep their history)
const tlDrawn = new WeakMap();
const tlDrawable = look => tlDrawn.get(look) || (tlDrawn.set(look, tlLook(look)), tlDrawn.get(look));
// put a look on screen: through setLayers (panel and canvas follow, no undo step), or quietly
function tlApply(look, quiet){
  const list = layersFromLook(look); if(!list.length) return false;
  const active = tlClamp(look.active|0, 0, list.length - 1);
  if(quiet){
    const aspect = S.aspect, res = S.res;
    LAYERS = list; ACTIVE = active; S = LAYERS[ACTIVE].st;
    for(const l of LAYERS){ l.st.aspect = aspect; l.st.res = res; }
    return true;
  }
  histRestoring = true;
  try{ CUR_SCENE = -1; setLayers(list, active); }
  finally{ histRestoring = false; }
  return true;
}
// show time t: the clip that is the look goes on screen (only when it changes), the one blending with it is drawn by the crossfade at its own phase
function tlShow(t, quiet){
  const a = tlAt(t);
  if(a.inc !== tlPlay.cur){ tlPlay.cur = a.inc; if(a.inc) tlApply(a.inc.look, quiet); if(!quiet) tlRender(); }
  TL_BLANK = !a.inc;
  if(a.inc) phase = a.ph;
  if(a.out){
    if(!tlPlay.out || tlPlay.out.clip !== a.out) tlPlay.out = {clip: a.out, look: tlLook(a.out.look)};
    tlPlay.out.look.ph = a.phOut;
    xfade = {from: tlPlay.out.look, kind: a.inc.trans, k: a.k};
  } else { tlPlay.out = null; xfade = null; }
  TL_OVER = tlOver(t, a.track).map(o => {
    const ready = x => { const look = tlDrawable(x.clip.look); animateClip(x.clip,look.layers,look.s,t); return {look, ph:x.ph, op:x.op}; };
    return Object.assign(ready(o), {blend:TL.lanes[o.clip.track]}, o.from ? {from:ready(o.from), kind:o.kind, k:o.k} : null);
  });
  TL_FADE = tlBaseFade(a, t);
  animateClip(a.inc,LAYERS,S,t);
  if(a.out) animateClip(a.out,tlPlay.out.look.layers,tlPlay.out.look.s,t);
  if(!quiet) refreshKeys();   // keyed sliders follow the playhead
  a.over = TL_OVER;
  requestDraw();   // a paused frame redraws only when asked: a gap or a lane's blend isn't part of the look
  return a;
}
// Sample the same lanes and transitions used by the editor, without moving its playhead.
function timelinePlan(fps, speed){
  const total = Math.max(1, Math.round(tlLength()*fps/speed));
  const scenes = [...new Set(TL.clips.flatMap(c=>layerPrograms(drawnLayers(c.look.layers),c.look.layers)))];
  function sample(index){
    const t = tlClamp(index, 0, total - .00001)*speed/fps;
    const a = tlShow(t, true);
    moGain = S.mo && S.mo.on ? 1 : 0;
    return a.ph;
  }
  return {timeline:true, total, seconds:total/fps, scenes, phaseAt(i){ this.index = i; return sample(i); },
    sampleAt(offset){
      const i = this.index, t = (i + offset)*speed/fps;
      // Keep hard cuts sharp even with a wide shutter: on any lane, not just the base
      const t0 = i*speed/fps, same = Array.from({length: TL_TRACKS}, (_, k) => k).every(k => tlLaneAt(k, t).inc === tlLaneAt(k, t0).inc);
      return sample(same ? i + offset : i);
    }};
}
// frames [first, first + total) of a full export plan. Every frame is the full export's own, so a part matches the whole
function cropPlan(plan, first, total){
  return Object.assign({}, plan, {first, total, seconds: total/(plan.total/plan.seconds),
    phaseAt: i => plan.phaseAt(first + i), sampleAt: plan.sampleAt && (offset => plan.sampleAt(offset))});
}
// the part of the timeline from `from` to `to` (seconds), as its frames in the full export
function timelinePart(fps, speed, {from, to}){
  const plan = timelinePlan(fps, speed), first = tlClamp(Math.round(from*fps/speed), 0, plan.total - 1);
  const warm = Math.max(0, from - WARM_SECONDS*speed), use = TL.clips.filter(c => c.start < to && c.end > warm);
  return Object.assign(cropPlan(plan, first, tlClamp(Math.round(to*fps/speed) - first, 1, plan.total - first)),
    {scenes: plan.scenes.filter(id => use.some(c => c.look.layers.some(l => l.st.scene === id)))});
}
// a change to the look while the timeline is on screen goes into the clip on screen (called whenever the look is saved)
function tlEdited(){
  if(!tlPlay || !tlPlay.cur || histRestoring) return;
  tlPlay.cur.look = lookOfNow(); tlPlay.cur.still = stageStill();
  if(tlPlay.cur.keys?.length){
    tlPlay.cur.keys = cleanKeys(tlPlay.cur.keys, tlPlay.cur.look);   // a deleted layer takes its keys with it
    animateClip(tlPlay.cur,LAYERS,S,tlHead); refreshKeys();
  }
  saveTl(); tlRender();
}

/* Undo while a clip is on screen covers its look and its keyframes. Each step knows its clip, and the first change to
   a clip also records the clip as it was. Clip ids last until the page is reloaded, as Undo does. */
const tlIds = new WeakMap(); let tlNextId = 1;
const tlClipId = c => tlIds.get(c) || (tlIds.set(c, tlNextId++), tlIds.get(c));
const tlHist = () => tlPlay && tlPlay.cur ? {clip: tlClipId(tlPlay.cur), keys: tlPlay.cur.keys || []} : undefined;
const histOfClip = () => /^\{"tl":\{"clip":(\d+),/.exec(hist[histIdx] || '')?.[1];   // the clip the last step belongs to
function histBase(){
  const tl = tlHist(); if(!tl || histRestoring || +histOfClip() === tl.clip) return;
  histPush(histText({tl, scene: -1, active: tlPlay.cur.look.active, layers: tlPlay.cur.look.layers}));
}
// an undo step is on its way: put its clip on screen, or your own look for a step made there
function tlHistShow(tl){
  const c = tl && TL.clips.find(c => tlClipId(c) === tl.clip);
  if(!c){ if(tlPlay) tlStop(true); return null; }
  if(!tlPlay || tlPlay.cur !== c) tlEditClip(c);
  return c;
}
function tlHistDone(c, keys){
  c.look = lookOfNow(); c.still = stageStill(); c.keys = cleanKeys(keys, c.look);
  animateClip(c, LAYERS, S, tlHead); refreshKeys(); saveTl(); tlRender(); requestDraw();
}

/* playing */
// click a clip: it goes on screen by itself (even where another lane covers it), paused, with the playhead in it,
// and the Look tab opens to edit it; playing or moving the playhead shows the whole timeline again
function tlEditClip(c){
  if(!c || !TL.clips.includes(c)) return false;
  tlSel = c; setPlaying(false);
  if(!tlPlay) tlEngage();
  if(!(tlHead >= c.start && tlHead < c.end)) tlHead = c.start;
  tlPlay.cur = c; tlPlay.out = null; xfade = null; TL_BLANK = false; TL_OVER = []; TL_FADE = 1;
  tlApply(c.look); animateClip(c,LAYERS,S,tlHead); refreshKeys(); phase = clipPhase(c, tlHead); requestDraw();
  tlPlayhead(); setTab('look'); tlRender();
  return true;
}
function tlEngage(){
  cancelMorph();
  tlPlay = {cur: undefined, out: null, back: lookOfNow()};
  musicTake();
}
// move the playhead (putting the timeline on screen); it plays on from there if it was playing
function tlSeek(t){
  if(!TL.clips.length) return false;
  if(!tlPlay) tlEngage();
  tlHead = tlTime(tlClamp(+t || 0, 0, tlLength()));
  tlShow(tlHead); tlPlayhead(); musicSeek(tlHead);
  return true;
}
function tlStart(){
  if(!TL.clips.length) return false;
  if(tlHead >= tlLength()) tlHead = 0;
  if(!tlPlay) tlEngage();
  tlShow(tlHead); setPlaying(true); tlRender();
  return true;
}
// stop showing the timeline; your look from before comes back unless keep (something else is taking over the screen)
function tlStop(keep){
  if(!tlPlay) return;
  clearClip(LAYERS);
  const back = tlPlay.back;
  tlPlay = null; xfade = null; TL_BLANK = false; TL_OVER = []; TL_FADE = 1;
  musicGive();
  if(!keep && back){ tlApply(back); if(histOfClip()) histRecord(); }   // Undo steps after this belong to your own look again
  refreshKeys();
  requestDraw();
  tlRender();
}
// called by the render loop while playing: the timeline wraps round at its end
function tlTick(dt){
  const len = tlLength();
  if(!(len > 0)){ tlStop(); return; }
  const was = tlPlay.cur, prev = phase, next = tlHead + musicStep(dt);
  tlHead = next % len;
  if(next >= len) musicSeek(tlHead);
  tlShow(tlHead); tlPlayhead();
  if(tlPlay.cur !== was || phase < prev) stageOnLoop();   // the clip's loop came round, or another clip took over: a waiting stage slot goes
}
function tlStatus(){
  if(!tlPlay) return '';
  const c = tlPlay.cur;   // the base, or a clip clicked to edit it by itself (on any lane)
  const stack = c ? [`V${c.track + 1} ${c.name}`].concat(TL_OVER.length ? tlOver(tlHead, c.track).flatMap(o => o.from ? [o.from, o] : [o]).filter(o => o.op > 0).map(o => `V${o.clip.track + 1} ${o.clip.name} (${BLENDS[TL.lanes[o.clip.track]].split(':')[0]})`) : []).join(' + ') : 'gap';
  return `Timeline ${tlHead.toFixed(1)} / ${tlLength().toFixed(1)}s · ${stack}`;
}

// where clip c comes in over another clip on its lane, whatever its transition (a cut too, so it can be changed
// back): {inc, out, s, e}, or null (alone on its lane, or the clip going out)
function tlZoneAt(c){
  for(const B of TL.clips){
    if(!c || B === c || B.track !== c.track || !(c.start < B.end && B.start < c.end)) continue;
    const m = tlAbove(c, B) > 0 ? tlMeet(c, B) : tlMeet(B, c);
    if(m && m.inc === c) return {inc: c, out: m.out, s: m.s, e: m.e};
  }
  return null;
}
const TL_KEY_NAMES = {opacity: 'Opacity', scale: 'Scale', hue: 'Palette phase'};
const tlTransOpts = c => `<option value="cut" ${c.trans === 'cut' ? 'selected' : ''}>Cut</option>${XF_KINDS.map(([v, t])=>`<option value="${v}" ${c.trans === v ? 'selected' : ''}>${t}</option>`).join('')}`;

// pick the lane to work in: Add puts clips there and the dock shows it. Picking it again (when toggle) or null
// goes back to the whole timeline
function tlFocusLane(track, toggle = true){
  if(track !== null && !(track >= 0 && track < TL_TRACKS)) return false;
  tlLane = track === null || (toggle && track === tlLane) ? null : track|0;
  tlRender();
  return true;
}

/* the docked editor: a header of controls over a ruler and the lanes (the top lane draws on top) */
const tlDock = document.getElementById('tlDock'), tlBtn = document.getElementById('tlBtn');
const TL_LANE_H = 34;
const TL_FULL = `The timeline is full (${TL_MAX} clips). Delete one to add another.`;
// a clip's fades: the dark ramps show them, the round handles at its top corners drag them (none where it hands over)
function tlFadeMarks(c, pps){
  const w = (c.end - c.start)*pps;
  return ['l', 'r'].map(e => {
    if(tlEdgeMet(c, e)) return '';
    const v = e === 'l' ? c.fadeIn : c.fadeOut, x = Math.min(v*pps, w), side = e === 'l' ? 'left' : 'right';
    return `<span class="tlFade ${e}" style="width:${x}px"></span>${w >= 44 ? `<i class="tlFd ${e}" style="${side}:${tlClamp(x, 9, w - 9) - 5}px" title="Fade ${e === 'l' ? 'in' : 'out'}${v ? ': ' + tlFmt(v) : ''} (drag)"></i>` : ''}`;
  }).join('');
}
// a clip's picture: its own, or its visualizer's when it came without one
const tlPic = c => c.still || (typeof THUMBS !== 'undefined' && THUMBS[c.look.layers[c.look.active].st.scene]) || '';
const tlFmt = s => s >= 60 ? `${Math.floor(s/60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${+s.toFixed(1)}s`;
let tlDrag = null, tlHadMusic = false;
function tlOpen(v){
  SETTINGS.tlOpen = v ? 1 : 0; saveSettings();
  tlDock.hidden = !v; tlBtn.classList.toggle('on', !!v); tlBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
  if(!v){ tlStop(); tlLane = null; }
  resize(); tlRender();
}
function tlRender(){
  if(!tlDock || tlDock.hidden || tlDrag) return;
  const n = TL.clips.length, len = tlLength(), pps = SETTINGS.tlZoom, sel = TL.clips.includes(tlSel) ? tlSel : (tlSel = null);
  if(tlHead > len) tlHead = len;   // the timeline got shorter
  const on = !!tlPlay, play = on && playing, full = n >= TL_MAX, canSplit = sel && !full && tlHead - sel.start >= TL_MIN && sel.end - tlHead >= TL_MIN;
  const info = sel ? `<b>${esc(sel.name)}</b> · V${sel.track + 1} · ${tlFmt(sel.start)}–${tlFmt(sel.end)}${on && tlPlay.cur === sel ? ' · on screen: changes to the look go into it' : ' · click it to load it and tweak its look'}`
    : on ? (tlPlay.cur ? `On screen: <b>${esc(tlPlay.cur.name)}</b>. Changes to the look go into it.` : 'A gap: black.')
    : n ? 'Showing your own look. Click the ruler or press ▶ to show the timeline.' : 'Set up a look and press <b>+ Add current look</b>. Lanes stack like layers: each lane is laid over the ones below with its blend (left). Clips on the same lane transition where they overlap. Drag clips to move them, between lanes too; drag their ends to trim. <b>?</b> explains it all.';
  const music = musicShown(), left = tlDock.querySelector('.tlScr')?.scrollLeft || 0;
  if(AUDIO.file) musicStudy(AUDIO.file);
  if(tlDock.classList.toggle('music', music) !== tlHadMusic){ tlHadMusic = music; resize(); }
  tlDock.innerHTML = `
    <div class="tlHd">
      <button id="tlPlayB" ${n ? '' : 'disabled'} title="${play ? 'Pause' : 'Play the timeline from the playhead'}">${play ? '❚❚' : '▶'}</button><button id="tlStopB" ${on ? '' : 'disabled'} title="Stop: back to your own look">■</button>
      <span id="tlTime">${tlFmt(tlHead)} / ${tlFmt(len)}</span>
      <button id="tlAddB" ${full ? `disabled title="${TL_FULL}"` : `title="Adds the look as it is now at the playhead, ${tlLane !== null ? `in V${tlLane + 1}` : 'in the lowest lane with room'}"`}>+ Add current look${tlLane !== null ? ` to V${tlLane + 1}` : ''}</button>
      <button id="tlSplitB" ${canSplit ? '' : 'disabled'} title="${full ? TL_FULL : 'Cut the selected clip in two at the playhead'}">Split</button><button id="tlDupB" ${sel && !full ? '' : 'disabled'} title="${full ? TL_FULL : 'Copy the selected clip after itself'}">Duplicate</button><button id="tlDelB" ${sel ? '' : 'disabled'} title="Remove the selected clip (Delete)">Delete</button>
      <button id="tlInB" ${n ? '' : 'disabled'} class="${TL.in !== null ? 'on' : ''}" title="Mark where an export starts, at the playhead (I)">In</button><button id="tlOutB" ${n ? '' : 'disabled'} class="${TL.out !== null ? 'on' : ''}" title="Mark where an export ends, at the playhead (O)">Out</button>${TL.in !== null || TL.out !== null ? '<button id="tlMarkX" title="Clear the In and Out markers (X)" aria-label="Clear the In and Out markers">✕</button>' : ''}
      ${sel ? `<label class="tlTransL" title="How the selected clip takes over from the clip it overlaps on its own lane">Comes in with <select id="tlTransB" ${tlZoneAt(sel) ? '' : 'disabled title="Only clips on the same lane overlap with a transition"'} aria-label="How the selected clip comes in">${tlTransOpts(sel)}</select></label>` : ''}
      ${sel ? '<button id="clipEdit" title="Start, length, offset, fades and keyframes">Edit timing &amp; keys…</button>' : ''}
      ${tlLane !== null ? `<span class="tlCtx">Working in <b>V${tlLane + 1}</b>${tlLane ? ` · ${esc(BLENDS[TL.lanes[tlLane]].split(':')[0])}` : ' · the base'}<button id="tlLaneClear" title="Stop working in V${tlLane + 1}: back to the whole timeline (Esc)" aria-label="Stop working in V${tlLane + 1} (Esc)">✕</button></span>` : ''}
      <span class="tlInfo">${info}</span>
      ${music ? '' : '<button id="tlMusicAdd" title="Load a track: its waveform and beats show here, and it plays with the timeline">♪ Add music…</button>'}
      <label class="tlSnapL" title="Snap to beats, clip edges, the playhead and loop ends (hold Alt while dragging to place freely)"><input type="checkbox" id="tlSnapB" ${SETTINGS.tlSnap ? 'checked' : ''}> Snap</label>
      <button id="tlZoomOut" title="Zoom out" aria-label="Zoom out">−</button><button id="tlZoomIn" title="Zoom in" aria-label="Zoom in">+</button>
      <button id="tlSavedB" aria-haspopup="dialog" title="Save this timeline by name, or open a saved one">Saved…</button><button id="tlHelpB" title="How the timeline works" aria-label="How the timeline works">?</button><button id="tlCloseB" title="Close the timeline" aria-label="Close the timeline">×</button>
    </div>
    <div class="tlBd">
      <div class="tlGut"><div class="tlRp"></div>${music ? musicGutter() : ''}${Array.from({length: TL_TRACKS}, (_, k) => { const tr = TL_TRACKS - 1 - k; return `<div class="${tr === tlLane ? 'cur' : ''}"><button class="tlLaneB" data-lane="${tr}" aria-pressed="${tr === tlLane ? 'true' : 'false'}" title="${tr === tlLane ? `Working in V${tr + 1}: click again (or Esc) for the whole timeline` : `Work in V${tr + 1}: Add puts clips here`}">V${tr + 1}</button><button class="tlLanePlus" data-lane="${tr}" title="Add a visualizer or the current look to V${tr + 1}, at the playhead" aria-label="Add a visualizer to V${tr + 1}">+</button>${tr ? `<select data-track="${tr}" title="How V${tr + 1} is laid over the lanes below: Screen and the other blends mix with them; Normal covers them" aria-label="V${tr + 1} blend mode">${BLENDS.map((b, j) => `<option value="${j}" ${TL.lanes[tr] === j ? 'selected' : ''}>${esc(b.split(':')[0])}</option>`).join('')}</select>` : ''}</div>`; }).join('')}</div>
      <div class="tlScr"><div class="tlCv"></div></div>
    </div>`;
  const scr = tlDock.querySelector('.tlScr'), cv = tlDock.querySelector('.tlCv');
  const width = Math.max(len + 20, (scr.clientWidth || 600)/pps)*pps;
  cv.style.width = width + 'px';
  let step = 1; for(const s of [1, 2, 5, 10, 15, 30, 60, 120, 300]){ step = s; if(s*pps >= 56) break; }
  let ruler = '';
  for(let t = 0; t*pps <= width; t += step) ruler += `<span style="left:${t*pps}px">${tlFmt(t)}</span>`;
  const zones = tlZones();
  const lanes = Array.from({length: TL_TRACKS}, (_, k) => {
    const track = TL_TRACKS - 1 - k;
    const blocks = TL.clips.map((c, i) => {
      if(c.track !== track) return '';
      const L = stepLoopSec(c)*pps, first = ((tlLoopMarks(c, c.start, c.end + stepLoopSec(c))[0] || c.start) - c.start)*pps;
      return `<div class="tlBlk${c === sel ? ' sel' : ''}${on && tlPlay.cur === c ? ' on' : ''}" data-i="${i}" style="left:${c.start*pps}px;width:${Math.max(4, (c.end - c.start)*pps)}px" title="${esc(c.name)} · ${tlFmt(c.start)}–${tlFmt(c.end)} · thin dashed lines: where its loop repeats (every ${tlFmt(stepLoopSec(c))})${c.keys?.length ? ' · diamonds: its keyframes (click one to edit)' : ''}">
        <span class="tlBlkTh"${tlPic(c) ? ` style="background-image:url(${tlPic(c)})"` : ''}></span><span class="tlBlkN">${esc(c.name)}</span>
        <span class="tlLoops" style="background-size:${L}px 100%;background-position:${first}px 0"></span>${(c.keys || []).map((k, j) => `<button class="tlKey" data-k="${j}" style="left:${tlClamp((k.t - c.off)*pps, 4, Math.max(4, (c.end - c.start)*pps - 4))}px" title="${esc(keyName(c, k))} ${+k.v.toFixed(3)} at ${tlFmt(Math.max(0, k.t - c.off))} into the clip: click to edit" aria-label="${esc(c.name)}: ${esc(keyName(c, k))} ${+k.v.toFixed(3)} at ${tlFmt(Math.max(0, k.t - c.off))}. Edit"></button>`).join('')}${tlFadeMarks(c, pps)}<i class="tlH l"></i><i class="tlH r"></i></div>`;
    }).join('');
    const zs = zones.filter(z => z.inc.track === track).map(z => `<span class="tlZone" style="left:${z.s*pps}px;width:${(z.e - z.s)*pps}px" title="Transition: ${esc(xfLabel(z.inc.trans))} from ${esc(z.out.name)} to ${esc(z.inc.name)}, ${tlFmt(z.s)}–${tlFmt(z.e)}">${(z.e - z.s)*pps >= 48 ? `<button class="tlZoneB" data-i="${TL.clips.indexOf(z.inc)}" aria-label="${esc(xfLabel(z.inc.trans))} from ${esc(z.out.name)} to ${esc(z.inc.name)}, ${tlFmt(z.e - z.s)}. Click to change">${esc(xfLabel(z.inc.trans))}</button>` : ''}</span>`).join('');
    return `<div class="tlLane${TL.lanes[track] ? ' bl' : ''}${track === tlLane ? ' cur' : ''}" data-track="${track}">${blocks}${zs}</div>`;
  }).join('');
  const part = tlRange('marks');
  const marks = (part ? `<div class="tlPart" style="left:${part.from*pps}px;width:${(part.to - part.from)*pps}px" title="Exports as In to out: ${tlFmt(part.from)}–${tlFmt(part.to)}"></div>` : '')
    + ['in', 'out'].map(k => TL[k] === null ? '' : `<i class="tlMk ${k}" style="left:${TL[k]*pps}px"></i>`).join('');
  cv.innerHTML = `${music ? '<canvas class="tlWave" aria-hidden="true"></canvas>' : ''}<div class="tlRuler">${ruler}${marks}</div>${music ? musicRow() : ''}${lanes}<div class="tlPh" style="left:${tlHead*pps}px"></div><div class="tlDropMk" hidden></div>`;
  const q = s => tlDock.querySelector(s);
  q('#tlPlayB').onclick = ()=>{ if(tlPlay && playing){ setPlaying(false); tlRender(); } else tlStart(); };
  q('#tlStopB').onclick = ()=>tlStop();
  q('#tlAddB').onclick = ()=>{ tlAdd(tlLane ?? undefined); if(tlPlay) tlShow(tlHead); tlRender(); };
  // the dock re-renders on a pick, so the focus goes back into it (else Esc would miss the timeline)
  tlDock.querySelectorAll('.tlLaneB').forEach(b => b.onclick = ()=>{ tlFocusLane(+b.dataset.lane); tlDock.querySelector(`.tlLaneB[data-lane="${b.dataset.lane}"]`)?.focus(); });
  const lc = q('#tlLaneClear'); if(lc) lc.onclick = ()=>{ tlFocusLane(null); tlDock.focus({preventScroll: true}); };
  tlDock.querySelectorAll('.tlLanePlus').forEach(b => b.onclick = ()=>tlPickOpen(+b.dataset.lane, b));
  cv.querySelectorAll('.tlZoneB').forEach(b => b.onclick = () => tlZonePop(TL.clips[+b.dataset.i], b));
  cv.querySelectorAll('.tlKey').forEach(k => k.onclick = () => { const c = TL.clips[+k.closest('.tlBlk').dataset.i]; tlSel = c; editClipTiming(c, c.keys[+k.dataset.k]); });
  // drag a visualizer from the list onto a lane: it goes there at the drop time (snapped like a dragged clip)
  const visDrag = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('text/x-gf-vis');
  const mk = cv.querySelector('.tlDropMk');
  const tlDropTime = e => { const t = Math.max(0, (e.clientX - cv.getBoundingClientRect().left)/pps); return SETTINGS.tlSnap && !e.altKey ? tlSnap(t, tlTargets(null).concat(musicSnaps([t], 8/pps)), 8/pps) : t; };
  cv.querySelectorAll('.tlLane').forEach(ln => {
    ln.ondragover = e => { if(!visDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; ln.classList.add('drop'); mk.hidden = false; mk.style.left = tlDropTime(e)*pps + 'px'; mk.style.top = ln.offsetTop + 'px'; };
    ln.ondragleave = () => { ln.classList.remove('drop'); mk.hidden = true; };
    ln.ondrop = e => { if(!visDrag(e)) return; e.preventDefault(); e.stopPropagation(); const [vis, p] = e.dataTransfer.getData('text/x-gf-vis').split(':'); ln.classList.remove('drop'); mk.hidden = true; const wasFull = TL.clips.length >= TL_MAX; if(tlAddVis(vis, +p, +ln.dataset.track, tlDropTime(e))){ tlLane = +ln.dataset.track; if(tlPlay) tlShow(tlHead); } tlRender(); if(wasFull) tlDock.querySelector('.tlInfo').textContent = TL_FULL; };
  });
  q('#tlSplitB').onclick = ()=>{ tlSplit(tlSel, tlHead); tlRender(); };
  q('#tlDupB').onclick = ()=>{ tlDup(tlSel); tlRender(); };
  q('#tlDelB').onclick = ()=>tlDelSel();
  q('#tlInB').onclick = ()=>tlMark('in', tlHead);
  q('#tlOutB').onclick = ()=>tlMark('out', tlHead);
  const mx = q('#tlMarkX'); if(mx) mx.onclick = tlMarksClear;
  if(sel) q('#clipEdit').onclick = ()=>editClipTiming(sel);
  const tr = q('#tlTransB'); if(tr) tr.onchange = ()=>{ if(tlSel){ tlSel.trans = tr.value; saveTl(); tlRender(); } };
  tlDock.querySelectorAll('.tlGut select').forEach(el => el.onchange = ()=>{ tlSetLane(+el.dataset.track, +el.value); if(tlPlay) tlShow(tlHead); tlRender(); });
  q('#tlSnapB').onchange = e=>{ SETTINGS.tlSnap = e.target.checked ? 1 : 0; saveSettings(); };
  q('#tlZoomOut').onclick = ()=>tlZoom(1/1.5);
  q('#tlZoomIn').onclick = ()=>tlZoom(1.5);
  q('#tlCloseB').onclick = ()=>tlOpen(false);
  q('#tlSavedB').onclick = e=>tlSavedPop(e.currentTarget);
  q('#tlHelpB').onclick = ()=>tlHelp(true);
  scr.onwheel = e=>{ if(e.ctrlKey || e.metaKey){ e.preventDefault(); tlZoom(e.deltaY < 0 ? 1.25 : 1/1.25); } };
  cv.onpointerdown = tlPointerDown;
  scr.scrollLeft = left;   // the lanes stay where they were scrolled to
  scr.onscroll = musicDraw;
  const mu = q('#tlMusicB'); if(mu) mu.onclick = ()=>musicPop(mu);
  const add = q('#tlMusicAdd'); if(add) add.onclick = musicPick;
  musicDraw();
}
// small popovers over the dock (a lane's picker, a transition): one at a time; they close on Esc, on picking, or
// when the focus leaves them. `at` is where to open: a rectangle, taken before the dock re-renders
let tlPick = null;
function tlPickClose(){ if(tlPick){ tlPick.remove(); tlPick = null; } }
function tlPopup(label, html, at){
  tlPickClose();
  const pop = document.createElement('div');
  pop.className = 'tlPick'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', label);
  pop.innerHTML = html;
  document.body.appendChild(pop); tlPick = pop;
  const r = at || tlDock.getBoundingClientRect();
  pop.style.left = Math.max(4, Math.min(innerWidth - pop.offsetWidth - 4, r.left)) + 'px';
  pop.style.bottom = Math.max(4, innerHeight - r.top + 4) + 'px';   // above the button, growing upward as a list opens
  pop.addEventListener('focusout', e => { if(!pop.contains(e.relatedTarget)) setTimeout(() => { if(tlPick === pop && !pop.contains(document.activeElement)) tlPickClose(); }); });
  pop.onkeydown = e => { if(e.key === 'Escape' && !(e.target.matches('input[type=search]') && e.target.value)){ e.preventDefault(); e.stopPropagation(); tlPickClose(); tlDock.focus({preventScroll: true}); } };
  return pop;
}
// a lane's + button: add the current look, or any visualizer and preset, to that lane at the playhead
function tlPickOpen(track, anchor){
  const at = anchor && anchor.getBoundingClientRect();
  const t0 = tlHead;   // it adds at the time it shows, even if the timeline plays on meanwhile
  tlFocusLane(track, false);
  if(TL.clips.length >= TL_MAX){ const p = tlPopup(`Add to V${track + 1}`, `<div class="tlPickHd" role="alert">${TL_FULL}</div><button class="tlPickCur">OK</button>`, at), b = p.querySelector('button'); b.onclick = () => { tlPickClose(); tlDock.focus({preventScroll: true}); }; b.focus(); return; }
  const pop = tlPopup(`Add to V${track + 1}`, `<div class="tlPickHd">Add to <b>V${track + 1}</b> at ${tlFmt(t0)}</div>
    <button class="tlPickCur">Current look</button>
    <input type="search" class="pfilter" placeholder="Search visualizers and presets…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="tlPickList" aria-label="Search visualizers and presets to add to V${track + 1}">
    <ul id="tlPickList" role="listbox" aria-label="Visualizers to add" hidden></ul>`, at);
  const done = () => { tlPickClose(); if(tlPlay) tlShow(tlHead); tlRender(); tlDock.focus({preventScroll: true}); };
  const box = pop.querySelector('input'), ul = pop.querySelector('ul');
  const cur = pop.querySelector('.tlPickCur');
  cur.onpointerdown = e => e.preventDefault();   // keep the focus in the picker (Safari doesn't focus a clicked button, so it would close first)
  cur.onclick = () => { tlHead = t0; tlAdd(track); done(); };
  layerAddSearch(box, ul, (vis, p) => { tlAddVis(vis, p, track, t0); done(); });
  box.focus();
}
// a transition's label: pick how clip c comes in over the clip it overlaps on its lane
function tlZonePop(c, anchor){
  const z = tlZoneAt(c); if(!z) return false;
  const at = anchor && anchor.getBoundingClientRect();
  tlSel = c; tlRender();
  const pop = tlPopup('Transition', `<div class="tlPickHd">How <b>${esc(c.name)}</b> comes in over <b>${esc(z.out.name)}</b></div>
    <select aria-label="Transition">${tlTransOpts(c)}</select>
    <p class="tlPickNote">Length = the overlap (${tlFmt(z.e - z.s)}). Drag either clip's edge to change it.</p>${c.track ? '<p class="tlPickNote">Where a lane below is playing too, Dip to black dips to that lane instead.</p>' : ''}`, at);
  const sel = pop.querySelector('select');
  sel.onchange = () => { c.trans = sel.value; saveTl(); if(tlPlay) tlShow(tlHead); tlRender(); };
  sel.focus();
  return true;
}
function tlMarksClear(){ TL.in = TL.out = null; saveTl(); tlRender(); }
function tlZoom(f){ SETTINGS.tlZoom = tlClamp(SETTINGS.tlZoom*f, 2, 120); saveSettings(); tlRender(); }
function tlDelSel(){ if(!tlSel) return; tlDel(TL.clips.indexOf(tlSel)); if(tlPlay){ if(TL.clips.length) tlShow(tlHead); else tlStop(); } tlRender(); }
// the playhead and time, every frame while playing (cheap: no rebuild); keeps the playhead in view
function tlPlayhead(){
  if(!tlDock || tlDock.hidden) return;
  const ph = tlDock.querySelector('.tlPh'), tm = tlDock.querySelector('#tlTime'), scr = tlDock.querySelector('.tlScr');
  const x = tlHead*SETTINGS.tlZoom;
  if(ph) ph.style.left = x + 'px';
  if(tm) tm.textContent = `${tlFmt(tlHead)} / ${tlFmt(tlLength())}`;
  if(scr && playing && (x < scr.scrollLeft || x > scr.scrollLeft + scr.clientWidth - 20)) scr.scrollLeft = Math.max(0, x - 40);
}
// pointer: on the ruler or an empty lane, move the playhead; on a clip, click to load it, drag to move it (between lanes too); drag its ends to trim
function tlPointerDown(e){
  if(e.button !== 0) return;
  if(e.target.closest('.tlZoneB, .tlKey')) return;   // their own click handlers open their editors
  const cv = e.currentTarget, pps = SETTINGS.tlZoom, rect = cv.getBoundingClientRect(), blk = e.target.closest('.tlBlk');
  const tAt = ev => (ev.clientX - rect.left)/pps;
  tlDock.focus({preventScroll: true});
  cv.setPointerCapture(e.pointerId);
  if(!blk){
    const at = ev => { const t = tAt(ev), tol = 6/pps; return SETTINGS.tlSnap && !ev.altKey ? tlSnap(t, musicSnaps([t], tol), tol) : t; };   // the playhead snaps to beats only
    tlSeek(at(e));
    cv.onpointermove = ev=>tlSeek(at(ev));
    cv.onpointerup = cv.onpointercancel = ()=>{ cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; tlRender(); };
    return;
  }
  const c = TL.clips[+blk.dataset.i], mode = e.target.matches('.tlH, .tlFd') ? (e.target.classList.contains('tlFd') ? 'f' : '') + (e.target.classList.contains('l') ? 'l' : 'r') : 'move';
  tlSel = c;
  cv.querySelectorAll('.tlBlk.sel').forEach(b => b.classList.remove('sel')); blk.classList.add('sel');
  const o = {start: c.start, end: c.end, track: c.track, off: c.off, keys: clone(c.keys || [])}, x0 = e.clientX, y0 = e.clientY;
  let moved = false;
  cv.onpointermove = ev=>{
    if(!moved && Math.abs(ev.clientX - x0) < 4 && Math.abs(ev.clientY - y0) < 4) return;
    moved = true; tlDrag = c;
    const dt = (ev.clientX - x0)/pps, snap = SETTINGS.tlSnap && !ev.altKey, tol = 8/pps, tg = snap ? tlTargets(c) : [];
    if(mode === 'fl' || mode === 'fr'){
      const inn = mode === 'fl', key = inn ? 'fadeIn' : 'fadeOut', len = c.end - c.start, t = tAt(ev), v = inn ? t - c.start : c.end - t;
      c[key] = tlTime(tlClamp(v*pps < 5 ? 0 : v, 0, Math.max(0, len - (inn ? c.fadeOut : c.fadeIn))));
      blk.querySelectorAll('.tlFade, .tlFd').forEach(el => el.remove());
      blk.insertAdjacentHTML('beforeend', tlFadeMarks(c, pps));
      const inf = tlDock.querySelector('.tlInfo'); if(inf) inf.textContent = `Fade ${inn ? 'in' : 'out'}: ${c[key].toFixed(2)}s`;
      if(tlPlay && !playing) tlShow(tlHead);
      return;
    }
    if(mode === 'move'){
      let s = o.start + dt;
      if(snap){ const len = o.end - o.start; tg.push(...musicSnaps([s, s + len], tol)); const ds = tlSnap(s, tg, tol) - s, de = tlSnap(s + len, tg, tol) - (s + len); s += ds && (!de || Math.abs(ds) <= Math.abs(de)) ? ds : de; }
      tlMove(c, s, o.track - Math.round((ev.clientY - y0)/TL_LANE_H));
    } else if(mode === 'l'){
      const t = o.start + dt;
      tlTrim(c, 'l', snap ? tlSnap(t, tg.concat(musicSnaps([t], tol)), tol) : t, o);
    } else {
      const t = o.end + dt;
      tlTrim(c, 'r', snap ? tlSnap(t, tg.concat(tlLoopMarks(c, t - 2*tol, t + 2*tol), musicSnaps([t], tol)), tol) : t);   // the end also snaps to where its loop comes round
    }
    blk.style.left = c.start*pps + 'px'; blk.style.width = Math.max(4, (c.end - c.start)*pps) + 'px';
    const lane = cv.querySelector(`.tlLane[data-track="${c.track}"]`); if(lane && blk.parentNode !== lane) lane.appendChild(blk);
  };
  cv.onpointerup = cv.onpointercancel = ()=>{
    cv.onpointermove = cv.onpointerup = cv.onpointercancel = null;
    tlDrag = null;
    if(moved){ saveTl(); if(tlPlay) tlShow(tlHead); tlRender(); }
    else if(mode[0] === 'f') tlRender();
    else tlEditClip(c);   // a click, not a drag: load the clip to tweak it
  };
}
if(tlDock){
  tlDock.onkeydown = e=>{
    if(e.key === 'Escape' && !e.target.matches('input, select')){ e.preventDefault(); if(tlLane !== null){ tlFocusLane(null); tlDock.focus({preventScroll: true}); } else if(tlSel){ tlSel = null; tlRender(); } else return; e.stopPropagation(); return; }
    if((e.key === 'Delete' || e.key === 'Backspace') && tlSel && !e.target.matches('input, select')){ e.preventDefault(); e.stopPropagation(); tlDelSel(); }
    // In, Out and clear, only while the timeline has the focus (O is Overview elsewhere)
    const k = e.key.toLowerCase();
    if('iox'.includes(k) && k.length === 1 && TL.clips.length && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input, select')){
      e.preventDefault(); e.stopPropagation();
      if(k === 'x') tlMarksClear(); else tlMark(k === 'i' ? 'in' : 'out', tlHead);
      tlDock.focus({preventScroll: true});
    }
  };
  tlBtn.onclick = ()=>tlOpen(tlDock.hidden);
  if(SETTINGS.tlOpen){ tlDock.hidden = false; tlBtn.classList.add('on'); tlBtn.setAttribute('aria-pressed', 'true'); tlRender(); }
}
