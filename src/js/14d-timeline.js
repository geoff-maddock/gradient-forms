/* ============================================================================
   Timeline (#203, phase 1): looks laid out in time as clips, each a complete look
   (all layers) with a start and an end in seconds. A clip keeps looping its look,
   at its own Loop length, for as long as it lasts, so it can be any length. Where
   two clips overlap, the later one comes in with its transition (09b-crossfade.js)
   across the overlap; a clip sitting wholly inside another comes in over its first
   half and goes back out over its second. Each clip is drawn at its own loop phase.
   A gap between clips is black. Playing replaces the look on screen, like the
   sequence does, and Stop puts back the look you had.
   ========================================================================== */
const TL_KEY = 'gradientForms.timeline.v1', TL_MAX = 40, TL_TRACKS = 3, TL_MIN = .5, TL_LONGEST = 3600;
const TL_TRANS = ['cut'].concat(XF_IDS);
let TL = {clips: []};   // clip: {name, start, end, track, trans: 'cut' | a crossfade kind, look: {active, layers}, still: data URL or ''}
let tlPlay = null;      // while the timeline plays: {t: seconds, cur: the clip shown, out: {clip, look} fading out, back: the look before playing}

const tlTime = v => Math.round(v*100)/100;   // times are kept to a hundredth of a second
// a stored clip made safe: layers whose visualizer is gone are dropped, a clip with none left is skipped
function sanitizeClip(o){
  if(!o || typeof o !== 'object' || !o.look || !Array.isArray(o.look.layers)) return null;
  const layers = o.look.layers.filter(l => l && typeof l === 'object' && l.st && typeof l.st === 'object' && sanitizeState(clone(l.st)));
  if(!layers.length) return null;
  const look = {active: Math.max(0, Math.min(layers.length - 1, o.look.active|0)), layers};
  const s = +o.start, start = tlTime(isFinite(s) ? Math.max(0, Math.min(TL_LONGEST - TL_MIN, s)) : 0);
  const e = +o.end, end = tlTime(Math.min(TL_LONGEST, Math.max(start + TL_MIN, isFinite(e) ? e : start + 2*stepLoopSec({look}))));
  return {
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : describeLook(look)).slice(0, 60),
    start, end,
    track: Math.max(0, Math.min(TL_TRACKS - 1, o.track|0)),
    trans: TL_TRANS.includes(o.trans) ? o.trans : 'fade',
    look,
    still: typeof o.still === 'string' && o.still.startsWith('data:image/') ? o.still : '',
  };
}
const tlSort = () => TL.clips.sort((a, b) => a.start - b.start);   // stable: clips starting together keep their order
const sanitizeClips = list => (Array.isArray(list) ? list : []).map(sanitizeClip).filter(Boolean).slice(0, TL_MAX).sort((a, b) => a.start - b.start);
try{ const o = JSON.parse(localStorage.getItem(TL_KEY) || 'null'); if(o) TL.clips = sanitizeClips(o.clips); }catch(e){}
function saveTl(){ try{ localStorage.setItem(TL_KEY, JSON.stringify({clips: TL.clips})); return true; }catch(e){ return false; } }
const tlLength = () => TL.clips.reduce((m, c) => Math.max(m, c.end), 0);

// add the look on screen at the end of the timeline, two of its loops long, overlapping the last clip a little so it fades in
function tlAdd(){
  if(TL.clips.length >= TL_MAX) return false;
  const look = lookOfNow(), loop = stepLoopSec({look}), last = TL.clips.reduce((a, c) => !a || c.end > a.end ? c : a, null);
  const start = last ? tlTime(Math.max(last.start, last.end - Math.min(2, (last.end - last.start)/2))) : 0;
  TL.clips.push(sanitizeClip({name: describeLook(look), start, end: start + 2*loop, trans: 'fade', look, still: stageStill()}));
  tlSort(); saveTl();
  return true;
}
// replace clip i's look with the look as it is now, keeping its name, times and transition
function tlUpdate(i){
  const c = TL.clips[i]; if(!c) return false;
  c.look = lookOfNow(); c.still = stageStill();
  saveTl();
  return true;
}
// new start and end for clip i: the start stays within the timeline, the end at least half a second after it
function tlSetTimes(i, start, end){
  const c = TL.clips[i]; if(!c) return false;
  const s = +start, e = +end;
  c.start = tlTime(isFinite(s) ? Math.max(0, Math.min(TL_LONGEST - TL_MIN, s)) : c.start);
  c.end = tlTime(Math.min(TL_LONGEST, Math.max(c.start + TL_MIN, isFinite(e) ? e : c.end)));
  tlSort(); saveTl();
  return true;
}
function tlDel(i){
  if(!TL.clips[i]) return false;
  TL.clips.splice(i, 1);
  saveTl();
  return true;
}

/* what the timeline shows at time t */
const clipPhase = (c, t) => { const L = stepLoopSec(c); return (((t - c.start)/L) % 1 + 1) % 1; };
// the clip on top (the latest to start of those playing), the one it is fading in over, and how far the fade is (0 .. 1)
function tlAt(t){
  const on = TL.clips.filter(c => c.start <= t && t < c.end);   // in start order
  if(!on.length) return {inc: null, out: null, k: 0, ph: 0, phOut: 0};
  const c = on[on.length - 1], p = on[on.length - 2], ph = clipPhase(c, t);
  if(!p || c.trans === 'cut') return {inc: c, out: null, k: 1, ph, phOut: 0};
  const inside = c.end <= p.end;   // wholly inside the earlier clip: in over its first half, back out over its second
  const x = inside ? (t - c.start)/((c.end - c.start)/2) : (t - c.start)/(p.end - c.start);
  const y = Math.max(0, Math.min(1, inside && x > 1 ? 2 - x : x));
  if(y >= 1) return {inc: c, out: null, k: 1, ph, phOut: 0};
  return {inc: c, out: p, k: y*y*(3 - 2*y), ph, phOut: clipPhase(p, t)};
}
// a clip's look as layer objects ready to draw (for the clip fading out)
function tlLook(look){
  const layers = layersFromLook(look), active = Math.max(0, Math.min(layers.length - 1, look.active|0));
  for(const l of layers){ l.st.aspect = S.aspect; l.st.res = S.res; }
  return {layers, active, s: layers[active].st};
}
// put a look on screen: through setLayers (panel and canvas follow, no undo step), or quietly
function tlApply(look, quiet){
  const list = layersFromLook(look); if(!list.length) return false;
  const active = Math.max(0, Math.min(list.length - 1, look.active|0));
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
// show time t: the clip on top becomes the look (only when it changes), the one fading out is drawn by the crossfade at its own phase
function tlShow(t, quiet){
  const a = tlAt(t);
  if(a.inc !== tlPlay.cur){ tlPlay.cur = a.inc; if(a.inc) tlApply(a.inc.look, quiet); }
  TL_BLANK = !a.inc;
  if(a.inc) phase = a.ph;
  if(a.out){
    if(!tlPlay.out || tlPlay.out.clip !== a.out) tlPlay.out = {clip: a.out, look: tlLook(a.out.look)};
    tlPlay.out.look.ph = a.phOut;
    xfade = {from: tlPlay.out.look, kind: a.inc.trans, k: a.k};
  } else { tlPlay.out = null; xfade = null; }
  return a;
}

/* live playback */
function tlStart(){
  if(!TL.clips.length) return false;
  seqPlay = null; cancelMorph();
  tlPlay = {t: 0, cur: undefined, out: null, back: lookOfNow()};
  tlShow(0); setPlaying(true); buildPanel();
  return true;
}
// stop playing; the look from before comes back unless keep (something else is taking over the screen)
function tlStop(keep){
  if(!tlPlay) return;
  const back = tlPlay.back;
  tlPlay = null; xfade = null; TL_BLANK = false;
  if(!keep && back) tlApply(back); else buildPanel();
}
// called by the render loop while playing: the timeline wraps round at its end
function tlTick(dt){
  const len = tlLength();
  if(!(len > 0)){ tlStop(); return; }
  tlPlay.t = (tlPlay.t + dt) % len;
  tlShow(tlPlay.t);
}
function tlStatus(){
  if(!tlPlay) return '';
  const c = tlPlay.cur;
  return `Timeline ${tlPlay.t.toFixed(1)} / ${tlLength().toFixed(1)}s · ${c ? c.name : 'gap'}`;
}

/* panel section (on the Sequence tab) */
function buildTimelineSection(){
  const sec = section('Timeline', true), n = TL.clips.length, len = tlLength();
  const transOpts = c => `<option value="cut" ${c.trans === 'cut' ? 'selected' : ''}>Cut</option>${XF_KINDS.map(([v, t])=>`<option value="${v}" ${c.trans === v ? 'selected' : ''}>${t}</option>`).join('')}`;
  const pct = v => len > 0 ? +(100*v/len).toFixed(2) : 0;
  sec.innerHTML = `
    <div class="btns"><button id="tlPlay" class="${tlPlay ? 'on' : ''}" ${n ? '' : 'disabled'}>${tlPlay ? '■ Stop timeline' : '▶ Play timeline'}</button><button id="tlAdd" ${n >= TL_MAX ? `disabled title="${TL_MAX} clips at most"` : 'title="Adds the look as it is now, every layer, at the end of the timeline"'}>+ Add current look</button></div>
    <div class="tlList">${TL.clips.map((c, i)=>{
      const loops = (c.end - c.start)/stepLoopSec(c);
      return `<div class="tlClip${tlPlay && tlPlay.cur === c ? ' on' : ''}" data-i="${i}">
        <span class="tlTh"${c.still ? ` style="background-image:url(${c.still})"` : ''}></span>
        <div class="tlBody">
          <div class="tlName" title="${esc(c.name)}">${esc(c.name)}</div>
          <div class="tlBar" aria-hidden="true"><i style="left:${pct(c.start)}%;width:${pct(c.end - c.start)}%"></i></div>
          <div class="tlCtl"><label>Start <input type="number" min="0" max="${TL_LONGEST}" step="0.1" value="${c.start}" data-a="start" aria-label="Start of clip ${i + 1} in seconds"></label><label>End <input type="number" min="${TL_MIN}" max="${TL_LONGEST}" step="0.1" value="${c.end}" data-a="end" aria-label="End of clip ${i + 1} in seconds"></label><span class="hint">${+loops.toFixed(1)} loop${loops === 1 ? '' : 's'}</span></div>
          <div class="tlAct"><select data-a="trans" title="How this clip comes in where it overlaps the one before" aria-label="How clip ${i + 1} comes in">${transOpts(c)}</select><button data-a="upd" title="Replace this clip with the look as it is now. Keeps its name, times and transition." aria-label="Update clip ${i + 1} to the current look">Update</button><button data-a="x" title="Remove" aria-label="Remove clip ${i + 1}">×</button></div>
        </div>
      </div>`; }).join('')}</div>
    <div class="hint">${n ? `<b>${n} clip${n === 1 ? '' : 's'}, ${fmtDur(len)}.</b> Each clip loops its look from its start to its end. Where clips overlap, the later one comes in with its transition across the overlap; one inside another comes in and goes back out. A gap is black. Stop puts back the look you had.` : 'Lay looks out in time: set one up, press <b>+ Add current look</b>, then set each clip\'s <b>Start</b> and <b>End</b> in seconds. Overlapping clips blend with a transition.'}</div>
    ${n ? '<div class="btns"><button id="tlClear">Clear timeline</button></div>' : ''}`;
  sec.querySelector('#tlPlay').onclick = ()=>{ if(tlPlay) tlStop(); else tlStart(); };
  sec.querySelector('#tlAdd').onclick = ()=>{ tlAdd(); buildPanel(); };
  const clr = sec.querySelector('#tlClear');
  if(clr) clr.onclick = ()=>confirmDelete(clr, ()=>{ tlStop(); TL.clips = []; saveTl(); buildPanel(); });
  sec.querySelectorAll('.tlClip').forEach(row=>{
    const i = +row.dataset.i, c = TL.clips[i], st = row.querySelector('[data-a="start"]'), en = row.querySelector('[data-a="end"]');
    st.onchange = en.onchange = ()=>{ tlSetTimes(TL.clips.indexOf(c), st.value, en.value); buildPanel(); };
    row.querySelector('[data-a="trans"]').onchange = e=>{ c.trans = e.target.value; saveTl(); };
    row.querySelector('[data-a="upd"]').onclick = ()=>{ tlUpdate(i); buildPanel(); };
    row.querySelector('[data-a="x"]').onclick = ()=>{ tlDel(i); buildPanel(); };
  });
}
