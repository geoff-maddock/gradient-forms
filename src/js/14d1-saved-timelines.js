/* ============================================================================
   Saved timelines: named copies of the timeline, kept in this browser and in the
   library file. Sequences came before them (a list of looks, each playing a whole
   number of loops); every stored or opened sequence becomes a timeline here, on its
   base lane: a step lasts its loop length × its loops, and one that came in with a
   transition overlaps the step before for its first loop. The timeline has no morph,
   so a morph becomes a crossfade.
   ========================================================================== */
const TL_LIB_KEY = 'gradientForms.savedTimelines.v1', TL_LIB_MAX = 40;
let TL_LIB = [];   // [{name, saved: ISO time, clips, lanes, in, out, music}]; the clips carry no stills, to save space
const tlName = n => typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 60) : '';

// sequence steps as clips on the base lane from `at` seconds on; left: how many steps didn't fit
function stepsToClips(steps, at = 0, room = TL_MAX){
  const clips = []; let t = at;
  for(const s of steps){
    const loop = stepLoopSec(s), end = t + loop*stepLoops(s), prev = clips[clips.length - 1];
    if(clips.length >= room || t > TL_LONGEST - TL_MIN) break;
    const trans = !prev || s.trans === 'cut' ? 'cut' : s.trans === 'morph' ? 'fade' : s.trans;
    const c = sanitizeClip({name: s.name, start: t, end, track: 0, trans, look: clone(s.look), still: s.still});
    if(!c) continue;
    // the clip before stays on for the transition, but ends first: a clip inside another would go back out to it
    if(trans !== 'cut') prev.end = tlTime(Math.min(c.start + loop, c.end - .01));
    clips.push(c); t = end;
  }
  return {clips, left: steps.length - clips.length};
}
const tlNote = (n, what) => n ? ` ${n} ${what}${n === 1 ? '' : 's'} did not fit (${TL_MAX} clips and one hour at most).` : '';

/* the list */
const tlBare = o => ({clips: clone(o.clips).map(c => Object.assign(c, {still: ''})), lanes: o.lanes.slice(), in: o.in ?? null, out: o.out ?? null, music: cleanMusic(o.music)});
const tlSame = (a, b) => JSON.stringify(tlBare(a)) === JSON.stringify(tlBare(b));
function sanitizeSavedTl(o){
  if(!o || typeof o !== 'object') return null;
  const name = tlName(o.name), clips = sanitizeClips(o.clips);
  return name && clips.length ? {name, saved: typeof o.saved === 'string' ? o.saved.slice(0, 40) : '', ...tlBare({clips, lanes: sanitizeLanes(o.lanes, 2), ...cleanMarks(o), music: o.music})} : null;
}
// a saved sequence ({name, saved, steps}) as a saved timeline
function seqToTl(o){
  const {clips} = stepsToClips(sanitizeSteps(o?.steps));
  return sanitizeSavedTl({name: tlName(o?.name) || 'Imported sequence', saved: o?.saved, clips});
}
try{ const o = JSON.parse(localStorage.getItem(TL_LIB_KEY) || 'null'); if(o && Array.isArray(o.list)) TL_LIB = o.list.map(sanitizeSavedTl).filter(Boolean).slice(0, TL_LIB_MAX); }catch(e){}
function saveTlLib(){ try{ localStorage.setItem(TL_LIB_KEY, JSON.stringify({list: TL_LIB})); return true; }catch(e){ return false; } }
const tlLibFind = name => TL_LIB.findIndex(e => e.name.toLowerCase() === tlName(name).toLowerCase());
// the timeline has clips that no saved timeline holds as they are
const tlUnsaved = () => TL.clips.length > 0 && !TL_LIB.some(e => tlSame(e, TL));
// save the timeline under a name: 'saved', 'empty' (no clips), 'noname' or 'full'; the same name (any case) is replaced in place
function tlLibSave(name){
  const n = tlName(name), k = tlLibFind(n);
  if(!TL.clips.length) return 'empty';
  if(!n) return 'noname';
  if(k < 0 && TL_LIB.length >= TL_LIB_MAX) return 'full';
  const e = {name: n, saved: new Date().toISOString(), ...tlBare(TL)};
  if(k >= 0) TL_LIB[k] = e; else TL_LIB.push(e);
  TL.name = n; saveTl();
  return 'saved';
}
// put a timeline in place of the one open (null: an empty one)
function tlReplace(e){
  tlStop(); tlSel = null; tlLane = null; tlHead = 0;
  const t = e ? tlBare(e) : {clips: [], lanes: sanitizeLanes(null), in: null, out: null, music: cleanMusic()};
  TL = {v: 2, name: e ? e.name : '', ...t}; musicMatch();
  tlRender();
  return saveTl();
}
// add timelines from a file: exact duplicates are skipped, a name already used by a different one gets " (2)", " (3)"…
function tlLibMerge(list){
  let added = 0, dup = 0, full = 0, last = null;
  for(const raw of (Array.isArray(list) ? list : [])){
    const e = raw && Array.isArray(raw.steps) ? seqToTl(raw) : sanitizeSavedTl(raw); if(!e) continue;
    const base = e.name.replace(/ \(\d+\)$/, '').slice(0, 54);
    const twin = TL_LIB.find(x => tlSame(x, e) && x.name.toLowerCase().startsWith(base.toLowerCase()));
    if(twin){ dup++; last = twin; continue; }
    if(TL_LIB.length >= TL_LIB_MAX){ full++; continue; }
    if(tlLibFind(e.name) >= 0){ let k = 2; while(tlLibFind(`${base} (${k})`) >= 0) k++; e.name = `${base} (${k})`; }
    TL_LIB.push(e); last = e; added++;
  }
  return {added, dup, full, last};
}
const STORE_NOTE = ' This browser is blocking storage, so it lasts for this session only.';
// a sequence file: added to the saved timelines, and opened too when the timeline is empty; the message says what happened
function seqImport(o){
  const steps = sanitizeSteps(o && o.steps), r = tlLibMerge([{name: o && o.name, saved: o && o.saved, steps}]), e = r.last;
  if(!e) return r.full ? `There is no room for another saved timeline (${TL_LIB_MAX} at most).` : 'That sequence file has no steps this version can open.';
  const stored = saveTlLib(), n = e.clips.length;
  let t = r.added ? `Added "${e.name}" (${n} clip${n === 1 ? '' : 's'}) to your saved timelines.` : `You already have "${e.name}" saved.`;
  if(!TL.clips.length){ tlReplace(e); tlOpen(true); t += ' It is open now.'; }
  else t += ' Open it from Timeline → Saved.';
  return t + tlNote(steps.length - n, 'step') + (stored ? '' : STORE_NOTE);
}

/* once, as the app starts (19-boot.js): the sequences this browser kept join the timelines. The working one opens if the timeline is empty, and is
   saved by name if not. What was stored stays where it was; only the note that it moved is new. */
function seqMove(){
  if(SETTINGS.seqMoved) return;
  const read = key => { try{ return JSON.parse(localStorage.getItem(key) || 'null'); }catch(e){ return null; } };
  const now = read('gradientForms.sequence.v1'), old = read('gradientForms.savedSequences.v1');
  let ok = true;
  if(Array.isArray(old?.list) && tlLibMerge(old.list.filter(e => e && tlName(e.name))).added) ok = saveTlLib();
  const e = Array.isArray(now?.steps) ? seqToTl({name: tlName(now.name) || 'My sequence', steps: now.steps}) : null;
  if(e && !TL.clips.length) ok = tlReplace(tlName(now.name) ? e : Object.assign(e, {name: ''})) && ok;
  else if(e && !TL_LIB.some(x => tlSame(x, e)) && tlLibMerge([e]).added) ok = saveTlLib() && ok;
  if(ok){ SETTINGS.seqMoved = 1; saveSettings(); }   // not stored: try again next time
}

/* looks to and from the timeline */
// add a look after everything on the timeline, two of its loops long, on the base lane; null if there's no room
function tlAppend(look, still){
  const {clips: [c]} = stepsToClips([{name: describeLook(look), loops: 2, trans: 'cut', look, still}], tlLength(), TL_MAX - TL.clips.length);
  if(!c) return null;
  TL.clips.push(c); tlSort();
  return {c, ok: saveTl()};
}
// the stage's looks after everything on the timeline, two loops each, coming in the way they would live; how many went
function stageToTl(){
  const {clips, left} = stepsToClips(STAGE.slots.map(s => ({...s, loops: 2})), tlLength(), TL_MAX - TL.clips.length);
  TL.clips.push(...clips); tlSort(); saveTl(); tlRender();
  return {n: clips.length, left};
}
// the timeline's clips as slots, in order (the first 20); a clip's transition lasts as long as its overlap
function clipsToSlots(){
  return TL.clips.slice(0, STAGE_MAX).map(c => { const z = tlZoneAt(c); return sanitizeSlot({name: c.name, trans: z ? c.trans : 'cut', dur: z ? Math.min(30, z.e - z.s) : 2, look: clone(c.look), still: c.still}); }).filter(Boolean);
}

/* Saved, in the timeline's header */
function tlSavedPop(anchor, msg){
  const at = anchor?.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
  const n = TL.clips.length, open = tlLibFind(TL.name || '');
  const pop = tlPopup('Saved timelines', `
    <div class="tlSaveRow"><input type="text" maxlength="60" spellcheck="false" value="${esc(TL.name || '')}" placeholder="Name this timeline" aria-label="Name to save the timeline under"><button data-a="save" ${n ? '' : 'disabled title="Add a clip first"'}>Save</button></div>
    ${TL_LIB.length ? `<div class="tlLib">${TL_LIB.map((e, i) => `<div class="tlLibRow${i === open ? ' on' : ''}" data-i="${i}"><button data-a="open" title="Open this timeline in place of the current one">${esc(e.name)}</button><span>${e.clips.length} clip${e.clips.length === 1 ? '' : 's'} · ${fmtDur(e.clips.reduce((m, c) => Math.max(m, c.end), 0))}${i === open ? tlSame(e, TL) ? ' · open' : ' · open, changed' : ''}</span><button data-a="del" title="Delete this saved timeline" aria-label="Delete saved timeline ${esc(e.name)}">×</button></div>`).join('')}</div>` : ''}
    <p class="tlPickNote" role="status">${esc(msg || (TL_LIB.length ? 'Kept in this browser. File → Save my library takes them all.' : 'Nothing saved yet. Save keeps this timeline under a name, in this browser.'))}</p>
    ${n ? '<button class="tlPickCur" data-a="new" title="Take every clip off, to start an empty timeline">New empty timeline</button>' : ''}`, at);
  const again = t => tlSavedPop(at, t), q = a => pop.querySelector(`[data-a="${a}"]`), name = pop.querySelector('input');
  // Safari doesn't focus a clicked button, so without this the pop-up would close before the click lands
  pop.querySelectorAll('button').forEach(b => b.onpointerdown = e => e.preventDefault());
  q('save').onclick = () => {
    const k = tlLibFind(name.value), go = () => {
      const r = tlLibSave(name.value), ok = r === 'saved' && saveTlLib();
      again(r === 'saved' ? `Saved "${TL.name}".${ok ? '' : STORE_NOTE}` : r === 'noname' ? 'Type a name to save the timeline under.' : r === 'full' ? `You have ${TL_LIB_MAX} saved timelines, the most there can be. Delete one first.` : 'Add a clip first.');
    };
    if(k >= 0 && k !== open) confirmDelete(q('save'), go, 'Overwrite?'); else go();   // another saved timeline has that name
  };
  saveOnEnter(name, q('save'));
  const leave = (btn, go) => tlUnsaved() ? confirmDelete(btn, go, 'Drop unsaved clips?') : go();
  pop.querySelectorAll('.tlLibRow').forEach(row => {
    const i = +row.dataset.i, o = row.querySelector('[data-a="open"]'), del = row.querySelector('[data-a="del"]');
    o.onclick = () => leave(o, () => { tlReplace(TL_LIB[i]); again(`Opened "${TL.name}".`); });
    del.onclick = () => confirmDelete(del, () => { const [e] = TL_LIB.splice(i, 1), ok = saveTlLib(); again(`Deleted "${e.name}".${ok ? '' : STORE_NOTE}`); }, 'Delete?');
  });
  const fresh = q('new'); if(fresh) fresh.onclick = () => leave(fresh, () => { tlReplace(null); again('The timeline is empty.'); });
  name.focus({preventScroll: true});
  return pop;
}
