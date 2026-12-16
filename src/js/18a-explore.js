/* ============================================================================
   Explore combinations (#229): Overview's third mode. The grid shows layered
   looks, each a different combination of visualizers, blends and at most one
   effect, put together when shown rather than taken from a list. Clicking a
   tile makes it the parent of a new generation of variations on it, varying one
   thing (the direction): layers, presets, blends, parameters, effects or the
   palette. Back and the breadcrumb return to earlier generations exactly (kept
   for the session, never saved). Randomise re-rolls every tile by an amount,
   from small nudges to all-new combinations. A tile can be opened, saved as one
   of your scenes, or added to the sequence or the stage.
   A basis (#229): Overview's other modes offer "Explore combinations from this" on
   a visualizer or preset; every combination grown from it keeps that preset as its
   base, untouched, and only the layers over it vary.
   A combination has the sequencer's look shape: {active, layers: [{...layer props, st}]}.
   Everything that rolls dice takes rnd (Math.random by default), so tests can repeat it.
   ========================================================================== */
const EX_N = 9;          // tiles in a generation
const EX_GENS_MAX = 40;  // generations kept in the chain (the oldest go first)
const EX_DIRS = [['layers', 'Layers'], ['presets', 'Presets'], ['blends', 'Blends'], ['params', 'Parameters'], ['effects', 'Effects'], ['palette', 'Palette']];
// blends for a layer over the base, weighted [blend, weight]: Screen and Add lay brights over darks, Normal keys out darks
const EX_BLENDS = [[2, 5], [1, 2], [3, 1], [4, 2], [5, 2], [6, 1], [8, 2], [0, 2]];
const exPick = (arr, rnd) => arr[Math.floor(rnd()*arr.length) % arr.length];
function exBlend(rnd, not){
  const opts = EX_BLENDS.filter(b => b[0] !== not), tot = opts.reduce((t, b) => t + b[1], 0);
  let r = rnd()*tot;
  for(const [b, w] of opts){ if((r -= w) < 0) return b; }
  return opts[opts.length - 1][0];
}
// what may go into a combination: no simulations (Overview tiles share a few), no pictures (none to cut out), no strobing
const exOk = id => !!SCENES[id] && !SCENES[id].sim && !SCENES[id].image && !SCENES[id].strobe;
const exForms = () => PICK_ORDER().filter(id => exOk(id) && groupOf(id) !== 'text');
const exTexts = () => PICK_ORDER().filter(id => exOk(id) && groupOf(id) === 'text');
const exFxList = () => VIS_ORDER.filter(id => isFx(id) && exOk(id));
const exKey = l => l.st.scene + '|' + (l.st.bank|0);
const exWords = () => typeof S !== 'undefined' && S && S.text && S.text.str ? S.text.str : '';
// a fresh layer from a visualizer's preset (motion off), with the layer settings given
function exLayer(scene, preset, props){
  const L = bankList(scene), i = Math.max(0, Math.min(L.length - 1, preset|0));
  const st = stateFromEntry(L[i], i);
  delete st.aspect; delete st.res;
  st.mo = motionFromSet(scene, 0, false);
  const w = exWords(); if(w && st.text) st.text.str = w;   // your words on text layers, as Overview's presets do
  return Object.assign(layerProps(newLayer(st, props)), {st});
}
// settings for a layer laid over the ones below; a visualizer with its own background drops it under Normal
function exOverProps(scene, rnd, blend){
  const b = blend === undefined ? exBlend(rnd) : blend;
  if(b === 0) return {blend: 0, opacity: 1, key: hasBgScene(scene) ? 0 : Math.round((.08 + rnd()*.17)*100)/100, soft: .05};
  return {blend: b, opacity: Math.round((.55 + rnd()*.45)*20)/20, key: 0, soft: .05};
}
const hasBgScene = id => SCENES[id].kind === '3d' || !!SCENES[id].bg;
function exOverLayer(scene, preset, rnd, blend){
  const props = exOverProps(scene, rnd, blend), l = exLayer(scene, preset, props);
  if(props.blend === 0 && hasBgScene(scene)) l.st.bg.mode = 2;   // transparent background, so the layers below show round it
  return l;
}
const FX_PROPS = {blend: 0, opacity: 1, key: 0};
// a visualizer and preset from the pool that the combination doesn't have yet (null if none is left)
function exFresh(pool, used, rnd, not){
  for(let t = 0; t < 60; t++){
    const id = exPick(pool, rnd); if(id === not) continue;
    const p = Math.floor(rnd()*bankList(id).length);
    if(!used.has(id + '|' + p)) return [id, p];
  }
  return null;
}
// a basis: a visualizer and one of its presets ({scene, bank}) that combinations are built on, or a look of your
// own ({scene, bank, st}: that state as it is, from Explore combinations in the Layers tab)
const exBaseOk = b => !!b && exOk(b.scene) && !isFx(b.scene) && Number.isInteger(b.bank) && b.bank >= 0 && b.bank < bankList(b.scene).length
  && (!b.st || (typeof b.st === 'object' && b.st.scene === b.scene));
const exBaseName = b => { const e = bankList(b.scene)[b.bank]; return `${SCENES[b.scene].name} · ${b.st ? 'your look' : e ? e.name : 'preset ' + (b.bank + 1)}`; };
function exBaseLayer(b){
  if(!b.st) return exLayer(b.scene, b.bank, BOTTOM);
  const st = clone(b.st); delete st.aspect; delete st.res;
  return Object.assign(layerProps(newLayer(st, BOTTOM)), {st});
}
// a new combination: a base (the basis, if given), one or two layers over it (sometimes words on top), and sometimes an effect last
function exRandomCombo(rnd = Math.random, base){
  const forms = exForms(), texts = exTexts(), fxs = exFxList(), used = new Set(), layers = [];
  const add = l => { used.add(exKey(l)); layers.push(l); };
  if(exBaseOk(base)) add(exBaseLayer(base));
  else { const [b, bp] = exFresh(forms, used, rnd); add(exLayer(b, bp, BOTTOM)); }
  const over = 1 + (rnd() < .45 ? 1 : 0);
  for(let k = 0; k < over; k++){
    const words = k === over - 1 && texts.length && rnd() < .15;
    const f = exFresh(words ? texts : forms, used, rnd);
    if(f) add(exOverLayer(f[0], f[1], rnd));
  }
  if(fxs.length && rnd() < .45){ const f = exFresh(fxs, used, rnd); if(f) add(exLayer(f[0], f[1], FX_PROPS)); }
  return {active: layers.length - 1, layers};
}
// the rules a combination keeps: 2–4 layers, at least two visualizers, an untouched base, at most one effect and
// only last, known blends, and no visualizer twice unless with a different preset
function exValid(c){
  const L = c && c.layers;
  if(!Array.isArray(L) || L.length < 2 || L.length > 4 || !L.every(l => l && l.st && SCENES[l.st.scene])) return false;
  const fx = L.map(l => isFx(l.st.scene)), nfx = fx.filter(Boolean).length;
  if(nfx > 1 || (nfx && !fx[L.length - 1]) || L.length - nfx < 2) return false;   // (an effect at the bottom isn't last)
  if(L[0].blend !== 0 || +L[0].key) return false;
  if(new Set(L.map(exKey)).size !== L.length) return false;
  return L.every(l => Number.isInteger(l.blend) && l.blend >= 0 && l.blend < BLENDS.length && l.opacity > 0 && l.opacity <= 1)
    && c.active >= 0 && c.active < L.length;
}
const exName = c => c.layers.map(l => SCENES[l.st.scene] ? SCENES[l.st.scene].name : '?').join(' + ');
const exFxAt = c => c.layers.findIndex(l => isFx(l.st.scene));
// a palette as gradient stops, like Randomise's: dark, light and hue-spread colours
function exPalette(rnd){
  const n = 4 + Math.floor(rnd()*4), base = rnd(), r = (a, b) => a + rnd()*(b - a);
  const stops = Array.from({length: n}, (_, i)=>{
    const kind = rnd();
    if(kind < .15) return rgb2hex([r(0, .08), r(0, .08), r(.02, .12)]);
    if(kind < .27) return rgb2hex([r(.9, 1), r(.88, 1), r(.9, 1)]);
    const h = (base + i/n + r(-.08, .08)) % 1, s = r(.6, 1), l = r(.45, .62);
    const k = x => (x + h*12) % 12, a = s*Math.min(l, 1 - l), fn = x => l - a*Math.max(-1, Math.min(k(x) - 3, 9 - k(x), 1));
    return rgb2hex([fn(0), fn(8), fn(4)]);
  });
  return {mode: 1, stops, space: 0};
}
// nudge one state's sliders (only those in group, if given) by up to span of their range; false if none could move
function exNudge(st, rnd, group, span){
  if(!(span > 0)) return false;
  const defs = SCENES[st.scene].params.filter(d => !group || paramGroup(st.scene, d) === group);
  let moved = false;
  for(const [id, , min, max, step, , type] of defs){
    const old = st.p[id];
    let v;
    if(type === B) v = rnd() < .5*span ? (old ? 0 : 1) : old;
    else {
      v = Math.max(min, Math.min(max, Math.round((+old + (rnd()*2 - 1)*(max - min)*span)/step)*step));
      if(type === I) v = Math.round(v);
      if(Math.abs(v - old) < step*1e-6) v = old;   // rounding back onto the same step isn't a move
    }
    if(v !== old){ st.p[id] = v; moved = true; }
  }
  return moved;
}
const exGroups = c => PARAM_GROUPS.filter(g => c.layers.some(l => SCENES[l.st.scene].params.some(d => paramGroup(l.st.scene, d) === g)));
/* One variation of c in direction dir; only what the direction names changes:
   layers: one visualizer swapped for another (its layer settings kept); presets: other presets of the same
   visualizers; blends: blend modes and opacities; params: the sliders (optionally one group's); effects: the
   effect on top added, changed or removed; palette: a new palette on the base, linked across the layers.
   opt.keepBase (a generation with a basis): the base layer is never touched, whatever the direction; the palette
   direction then links the layers over it to the base's own colours in new ways. */
function exVary(c, dir, rnd = Math.random, opt = {}){
  const out = clone(c), L = out.layers, used = new Set(L.map(exKey)), kb = !!opt.keepBase;
  const nonFx = L.map((l, i) => i).filter(i => !isFx(L[i].st.scene)), free = nonFx.filter(i => !kb || i > 0);
  const some = (idx, max) => { const a = idx.slice(), n = Math.min(a.length, 1 + Math.floor(rnd()*max)), r = []; while(r.length < n){ r.push(a.splice(Math.floor(rnd()*a.length), 1)[0]); } return r; };
  if(dir === 'layers'){
    const i = exPick(free, rnd), old = L[i], text = groupOf(old.st.scene) === 'text';
    used.delete(exKey(old));
    const f = exFresh(text ? exTexts() : exForms(), used, rnd, old.st.scene);
    if(f){
      const n = exLayer(f[0], f[1], layerProps(old));
      if(i > 0 && old.blend === 0 && hasBgScene(f[0])) n.st.bg.mode = 2;
      L[i] = n;
    }
  } else if(dir === 'presets'){
    for(const i of some(L.map((l, k) => k).filter(k => !kb || k > 0), 2)){
      const l = L[i], n = bankList(l.st.scene).length; if(n < 2) continue;
      used.delete(exKey(l));
      let p = l.st.bank|0;
      for(let t = 0; t < 20 && (p === (l.st.bank|0) || used.has(l.st.scene + '|' + p)); t++) p = Math.floor(rnd()*n);
      if(p === (l.st.bank|0) || used.has(l.st.scene + '|' + p)){ used.add(exKey(l)); continue; }
      const fresh = exLayer(l.st.scene, p, layerProps(l)).st;
      if(l.st.text && fresh.text) fresh.text.str = l.st.text.str;
      if(l.st.bg.mode === 2) fresh.bg.mode = 2;
      l.st = fresh; used.add(exKey(l));
    }
  } else if(dir === 'blends'){
    const over = nonFx.filter(i => i > 0);
    for(const i of some(over, 2)){
      const l = L[i], b = exBlend(rnd, l.blend), p = exOverProps(l.st.scene, rnd, b);
      if(b === 0 && hasBgScene(l.st.scene) && l.st.bg.mode !== 2) p.key = .12;   // its own background stays, so its darks are keyed out
      Object.assign(l, p);
    }
  } else if(dir === 'params'){
    const span = opt.span === undefined ? .3 : +opt.span;
    const todo = free.concat(L.map((l, i) => i).filter(i => !nonFx.includes(i)));
    for(let t = 0; t < 4; t++){
      let moved = false;
      for(const i of some(todo, todo.length)) if(exNudge(L[i].st, rnd, opt.group, span)) moved = true;
      if(moved || !span) break;
    }
  } else if(dir === 'effects'){
    const at = exFxAt(out), fxs = exFxList();
    if(at >= 0 && (rnd() < .3 || fxs.length < 2)){ L.splice(at, 1); }
    else {
      if(at >= 0) used.delete(exKey(L[at]));
      const f = exFresh(fxs, used, rnd, at >= 0 ? L[at].st.scene : undefined);
      if(f){ const n = exLayer(f[0], f[1], FX_PROPS); if(at >= 0) L[at] = n; else L.push(n); }
    }
    out.active = L.length - 1;
  } else if(dir === 'palette'){
    if(!kb) L[0].st.pal = exPalette(rnd);
    for(const i of nonFx) if(i > 0){
      let k = 1 + Math.floor(rnd()*(PAL_LINKS.length - 1));
      if(kb && k === L[i].palLink) k = k % (PAL_LINKS.length - 1) + 1;   // the base's colours stay, so the link itself must change
      L[i].palLink = k; L[i].palTurn = 0;
    }
  }
  out.active = Math.max(0, Math.min(L.length - 1, out.active));
  return out;
}
// a generation from a parent: the parent itself first, then variations in one direction (repeats re-rolled)
function exChildren(parent, dir, rnd = Math.random, opt = {}){
  const tiles = [clone(parent)], seen = new Set([JSON.stringify(parent)]);
  for(let k = 1; k < EX_N; k++){
    let v = exVary(parent, dir, rnd, opt);
    for(let t = 0; t < 4 && seen.has(JSON.stringify(v)); t++) v = exVary(parent, dir, rnd, opt);
    seen.add(JSON.stringify(v)); tiles.push(v);
  }
  return tiles;
}
// Randomise by amount: 0 leaves the tile as it is, 1 makes a new combination, in between nudges the sliders by
// the amount and, the higher it is, the likelier a swapped layer, preset, blend, palette or effect
function exRandomise(c, amt, rnd = Math.random, base){
  const a = Math.max(0, Math.min(1, +amt || 0));
  if(a === 0) return clone(c);
  if(a === 1){
    const s = JSON.stringify(c);
    let n = exRandomCombo(rnd, base);
    for(let t = 0; t < 4 && JSON.stringify(n) === s; t++) n = exRandomCombo(rnd, base);
    return n;
  }
  const keepBase = exBaseOk(base);
  let out = exVary(c, 'params', rnd, {span: .35*a, keepBase});
  for(const d of ['presets', 'blends', 'palette', 'layers', 'effects']) if(rnd() < a*.8) out = exVary(out, d, rnd, {keepBase});
  return out;
}

/* the chain of generations: {tiles, label, from (the tile of the previous generation it grew from, or -1),
   base (the basis its combinations are built on, or null; generations grown from it keep it), parent (its first
   tile is what it grew from)} */
const EX = {gens: [], idx: -1, dir: 'layers', group: '', amt: .5};
const exCur = () => EX.gens[EX.idx] || null;
function exPush(tiles, label, from, base, parentFirst){
  EX.gens = EX.gens.slice(0, EX.idx + 1);   // exploring from an earlier generation drops the ones after it
  const b = exBaseOk(base) ? Object.assign({scene: base.scene, bank: base.bank}, base.st ? {st: clone(base.st)} : null) : null;
  EX.gens.push({tiles, label, from: from === undefined ? -1 : from, base: b, parent: from >= 0 || !!parentFirst});
  if(EX.gens.length > EX_GENS_MAX) EX.gens.splice(0, EX.gens.length - EX_GENS_MAX);
  EX.idx = EX.gens.length - 1;
  return exCur();
}
const exSet = (rnd, base) => Array.from({length: EX_N}, () => exRandomCombo(rnd, base));
function exStart(rnd = Math.random, base){
  if(!exCur()) exPush(exSet(rnd, base), 'Start', -1, base);
  return exCur();
}
// a new generation built on a basis (from a visualizer or preset tile), or with none (any visualizer); Back returns
function exBased(base, rnd = Math.random){
  if(base && !exBaseOk(base)) return null;
  return exPush(exSet(rnd, base), base ? 'On ' + (base.st ? 'your look' : (bankList(base.scene)[base.bank] || {}).name) : 'Any base', -1, base);
}
// what Explore can start from on the main view: no simulations (tiles share a few) and no strobing
const exLookOk = look => !!look && Array.isArray(look.layers) && look.layers.length > 0
  && look.layers.every(l => l && l.st && SCENES[l.st.scene] && !SCENES[l.st.scene].sim && !SCENES[l.st.scene].strobe);
// Explore from a look of yours: layers grow a generation of variations on it (itself first, in the direction chosen);
// a single visualizer, as it is now, becomes the basis that new combinations are built on
function exFromLook(look, rnd = Math.random){
  if(!exLookOk(look)) return null;
  const c = clone(look);
  if(c.layers.length === 1){
    const st = c.layers[0].st;
    return exBased({scene: st.scene, bank: Math.max(0, Math.min(bankList(st.scene).length - 1, st.bank|0)), st}, rnd);
  }
  c.active = Math.max(0, Math.min(c.layers.length - 1, c.active|0));
  const opt = EX.dir === 'params' && EX.group ? {group: EX.group} : {};
  return exPush(exChildren(c, EX.dir, rnd, opt), 'Your look: ' + exDirLabel(EX.dir), -1, null, true);
}
const exDirLabel = d => (EX_DIRS.find(x => x[0] === d) || ['', d])[1];
function exExplore(i, rnd = Math.random){
  const g = exCur(), c = g && g.tiles[i]; if(!c) return null;
  const opt = EX.dir === 'params' && EX.group ? {group: EX.group} : {};
  if(g.base) opt.keepBase = true;
  return exPush(exChildren(c, EX.dir, rnd, opt), exDirLabel(EX.dir) + (opt.group ? ': ' + opt.group : ''), i, g.base);
}
function exShuffle(rnd = Math.random){
  const g = exCur(), a = Math.max(0, Math.min(1, +EX.amt || 0)); if(!g || !a) return null;
  return exPush(g.tiles.map(t => exRandomise(t, a, rnd, g.base)), a === 1 ? 'New set' : `Randomised ${Math.round(a*100)}%`, -1, g.base);
}
// Start over: drop the whole chain and begin again from a new set of combinations (on the same basis, if there is one)
function exRestart(rnd = Math.random){ const g = exCur(), b = g && g.base; EX.idx = -1; return exStart(rnd, b); }   // (the new set, pushed before generation 1, drops the rest)
function exBack(){ if(EX.idx <= 0) return false; EX.idx--; return true; }
function exJump(k){ if(!(k >= 0 && k < EX.gens.length) || k === EX.idx) return false; EX.idx = k; return true; }

/* using a combination: save it as one of your scenes, add it to the sequence or the stage */
function exSave(c, name){
  const nm = (typeof name === 'string' && name.replace(/\s+/g, ' ').trim() ? name.replace(/\s+/g, ' ').trim() : exName(c)).slice(0, 60);
  USER_SCN.push({name: nm, group: MY_GROUP, layers: clone(c.layers)});
  return {name: nm, ok: saveUserScn()};
}
function exToSeq(c){
  const look = clone(c);
  SEQ.steps.push({name: describeLook(look), loops: 2, trans: 'cut', look});
  return saveSeq();
}
function exToStage(c, still){
  if(STAGE.slots.length >= STAGE_MAX) return false;
  const look = clone(c);
  STAGE.slots.push({name: describeLook(look), trans: 'fade', dur: 2, look, still: typeof still === 'string' ? still : ''});
  saveStage();
  return true;
}

/* drawing: each tile's layers are built once and kept with its combination (a feedback effect keeps its frames on them) */
const exDrawn = new WeakMap();
function exLayersOf(c){
  let L = exDrawn.get(c);
  if(!L){ L = layersFromLook(c); exDrawn.set(c, L); }
  return L;
}
function exEntries(){
  const g = exStart();
  return g.tiles.map((c, i) => ({look: c, label: exName(c), current: g.parent && i === 0}));
}
// one tile's stack into the bottom-left VIEW corner of the canvas; false while a shader compiles
function exDrawTile(c, ph, now){
  const L = exLayersOf(c), ids = L.map(l => l.st.scene);
  const states = ids.map(programState);
  if(states.some(s => s !== 'ready')){ if(!states.includes('failed')) drawPending = true; return false; }
  const keep = {L: LAYERS, A: ACTIVE, S, out: OUT_FB};
  for(const l of L) l.st.aspect = S.aspect;
  LAYERS = L; ACTIVE = Math.max(0, Math.min(L.length - 1, c.active|0)); S = L[ACTIVE].st; OUT_FB = null;
  try{ drawStack(ph, now); }
  finally{ LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; OUT_FB = keep.out; }
  return true;
}

/* the controls: a bar under Overview's mode buttons, and a box over each tile with its actions */
const exBar = document.getElementById('exBar'), exTilesEl = document.getElementById('exTiles');
let exMsgTimer = null, exLayoutKey = '', exSaving = -1;
function exMsg(t){
  const m = exBar.querySelector('#exMsg'); if(!m) return;
  m.textContent = t; clearTimeout(exMsgTimer); exMsgTimer = setTimeout(()=>{ m.textContent = ''; }, 4000);
}
function exCrumbs(){
  const box = exBar.querySelector('#exCrumbs'); if(!box) return;
  const n = EX.gens.length, from = Math.max(0, n - 6);
  box.innerHTML = (from ? '<span class="exMore">…</span>' : '') + EX.gens.slice(from).map((g, k) => {
    const i = from + k;
    return `<button data-g="${i}" class="${i === EX.idx ? 'on' : ''}" title="Go back to generation ${i + 1}">${i + 1}. ${esc(g.label)}</button>`;
  }).join('<span class="exSep">›</span>');
  box.querySelectorAll('[data-g]').forEach(b => b.onclick = ()=>{ if(exJump(+b.dataset.g)) exRefresh(); });
  exBar.querySelector('#exBack').disabled = EX.idx <= 0;
  const rs = exBar.querySelector('#exRestart'); if(rs){ rs.dataset.armed = ''; rs.classList.remove('danger'); rs.textContent = 'Start over'; }
  // the basis this generation is built on, with × to go back to any base (a new generation, so Back returns)
  const bs = exBar.querySelector('#exBase'), g = exCur(), b = g && g.base;
  if(bs){
    bs.hidden = !b;
    bs.innerHTML = b ? `Based on <b>${esc(exBaseName(b))}</b> <button data-a="any" title="Explore with any visualizer as the base" aria-label="Stop basing combinations on ${esc(exBaseName(b))}">×</button>` : '';
    if(b) bs.querySelector('button').onclick = ()=>{ if(exBased(null)){ exRefresh(); exMsg('Combinations on any base again.'); } };
  }
}
function buildExBar(){
  exBar.innerHTML = `<button id="exBack" title="The previous generation">← Back</button>
    <button id="exRestart" title="Drop this chain and start again from a new set of combinations">Start over</button>
    <span id="exCrumbs" class="exCrumbs"></span>
    <span id="exBase" class="exBase" hidden></span>
    <label class="exDir">Click a tile to vary its <select id="exDir" aria-label="What varies when you explore from a tile">${EX_DIRS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <select id="exGroup" aria-label="Which sliders vary" hidden><option value="">All sliders</option>${PARAM_GROUPS.map(g => `<option>${esc(g)}</option>`).join('')}</select>
    <button id="exRnd" title="Re-roll every tile by the amount">Randomise</button>
    <label class="exAmt" title="From small nudges to all-new combinations">Amount <input id="exAmt" type="range" min="0" max="1" step="0.05" aria-label="Randomise amount"></label>
    <span id="exMsg" class="exMsg" role="status"></span>`;
  const dir = exBar.querySelector('#exDir'), grp = exBar.querySelector('#exGroup'), amt = exBar.querySelector('#exAmt');
  dir.value = EX.dir; grp.value = EX.group; amt.value = EX.amt; grp.hidden = EX.dir !== 'params';
  dir.onchange = ()=>{ EX.dir = dir.value; grp.hidden = EX.dir !== 'params'; };
  grp.onchange = ()=>{ EX.group = grp.value; };
  amt.oninput = ()=>{ EX.amt = +amt.value; };
  exBar.querySelector('#exBack').onclick = ()=>{ if(exBack()) exRefresh(); };
  // with a chain to lose, it asks first (a second click); on the first generation it just deals a new set
  const rs = exBar.querySelector('#exRestart');
  rs.onclick = ()=>{ const go = ()=>{ exRestart(); exRefresh(); exMsg('Started over with a new set.'); }; if(EX.gens.length > 1) confirmDelete(rs, go, 'Start over?'); else go(); };
  exBar.querySelector('#exRnd').onclick = ()=>{ if(exShuffle()) exRefresh(); else exMsg('Amount is 0: nothing to change.'); };
  exCrumbs();
}
function exRefresh(){ exSaving = -1; exLayoutKey = ''; exCrumbs(); requestDraw(); }
// a tile's still for the stage: cut from Overview's own canvas
function exStill(t){
  const d = Math.min(window.devicePixelRatio||1, 2);
  try{ return thumbData(ov, t.x*d, t.y*d, t.w*d, t.h*d) || ''; }catch(e){ return ''; }
}
// lay the boxes over the tiles drawOverview placed (rebuilt only when the generation or the layout changes)
function exSyncTiles(rects){
  const g = exCur(); if(!g) return;
  const key = EX.idx + '|' + EX.gens.length + '|' + exSaving + '|' + rects.map(t => [t.x, t.y, t.w, t.h].map(Math.round).join(',')).join(';');
  if(key === exLayoutKey) return;
  exLayoutKey = key;
  exTilesEl.innerHTML = rects.map((t, i) => {
    const c = g.tiles[i], nm = esc(exName(c));
    const acts = exSaving === i
      ? `<form class="exSave"><input value="${nm}" maxlength="60" aria-label="Scene name"><button>Save</button><button type="button" data-a="cancel" aria-label="Cancel">×</button></form>`
      : `<div class="exActs"><button data-a="go" title="Explore combinations from this one (vary its ${esc(exDirLabel(EX.dir).toLowerCase())})">Explore from this</button><button data-a="open" title="Open it in the main view">Open</button><button data-a="save" title="Save it as one of your scenes">Save</button><button data-a="seq" title="Add it to the end of the sequence">+ Sequence</button><button data-a="stage" title="Add it to the stage">+ Stage</button></div>`;
    return `<div class="exTile${g.parent && i === 0 ? ' parent' : ''}${exSaving === i ? ' saving' : ''}" data-i="${i}" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px">
      <button class="exGo" data-a="go" aria-label="Explore from here: ${nm}" title="Explore from here (vary its ${esc(exDirLabel(EX.dir).toLowerCase())})"></button>${acts}</div>`;
  }).join('');
  exTilesEl.querySelectorAll('.exTile').forEach(el => {
    const i = +el.dataset.i, c = g.tiles[i], t = rects[i];
    el.onclick = e => {
      const b = e.target.closest('button'); if(!b || b.type === 'submit' && b.closest('form')) return;
      const a = b.dataset.a;
      if(a === 'go'){ if(exExplore(i)) exRefresh(); }
      else if(a === 'open'){ setOverview(false); CUR_SCENE = -1; const L = layersFromLook(c); if(L.length) setLayers(L, Math.min(L.length - 1, c.active|0)); }
      else if(a === 'save'){ exSaving = i; exLayoutKey = ''; exSyncTiles(rects); const inp = exTilesEl.querySelector('.exSave input'); if(inp){ inp.focus(); inp.select(); } }
      else if(a === 'cancel'){ exSaving = -1; exLayoutKey = ''; exSyncTiles(rects); }
      else if(a === 'seq'){ const ok = exToSeq(c); exMsg(`Added to the sequence (${SEQ.steps.length} step${SEQ.steps.length === 1 ? '' : 's'})${ok ? '.' : ', for this session only: this browser is blocking storage.'}`); }
      else if(a === 'stage'){ exMsg(exToStage(c, exStill(t)) ? `Added to the stage (${STAGE.slots.length} of ${STAGE_MAX}).` : `The stage is full (${STAGE_MAX} looks).`); }
    };
    const f = el.querySelector('form');
    if(f){
      f.onsubmit = e => { e.preventDefault(); const r = exSave(c, f.querySelector('input').value); exSaving = -1; exLayoutKey = ''; exSyncTiles(rects);
        exMsg(`Saved "${r.name}" to ${MY_GROUP}${r.ok ? '' : ', for this session only: this browser is blocking storage'}.`); };
      f.querySelector('input').onkeydown = e => { if(e.key === 'Escape'){ e.stopPropagation(); exSaving = -1; exLayoutKey = ''; exSyncTiles(rects); } };
    }
  });
}
// Overview's other modes: a visualizer or preset tile offers "Explore combinations" built on it; the rest of the
// tile opens it, as before (these boxes sit over the tiles, so they pass that click on)
function exSyncBases(rects){
  const key = 'base|' + ovMode + '|' + rects.map(t => [t.x, t.y, t.w, t.h].map(Math.round).join(',') + (t.base ? ':' + t.base.scene + '.' + t.base.bank : '')).join(';');
  if(key === exLayoutKey) return;
  exLayoutKey = key;
  exTilesEl.innerHTML = rects.map((t, i) => `<div class="exTile pick" data-i="${i}" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px">${exBaseOk(t.base)
    ? `<div class="exActs"><button data-a="from" title="Explore combinations built on ${esc(exBaseName(t.base))}">Explore combinations</button></div>` : ''}</div>`).join('');
  exTilesEl.querySelectorAll('.exTile').forEach(el => {
    const t = rects[+el.dataset.i];
    el.onclick = e => { if(e.target.closest('[data-a="from"]')) exFromBase(t.base); else if(t.pick){ setOverview(false); t.pick(); } };
  });
}
// switch Overview to Explore, on a new generation built on this visualizer and preset
function exFromBase(base){
  if(!exBased(base)) return false;
  exShow(`Exploring combinations built on ${exBaseName(base)}.`);
  return true;
}
// Overview, open on Explore, showing the generation just made
function exShow(msg){
  ovMode = 'explore'; SETTINGS.ovMode = ovMode; saveSettings();
  if(overviewOn) syncOverviewBar(); else setOverview(true);
  exRefresh(); exMsg(msg);
}
// the Layers tab's Explore combinations: from the look on the main view
function exFromNow(){
  const look = layered() ? lookOfNow() : {active: 0, layers: [{st: JSON.parse(JSON.stringify(S, (k, v)=> k === 'aspect' || k === 'res' ? undefined : v))}]};
  const g = exFromLook(look);
  if(!g) return false;
  exShow(g.base ? `Exploring combinations built on ${SCENES[g.base.scene].name} as it is now.` : `Exploring from your look: the first tile is it as it is, the rest vary its ${exDirLabel(EX.dir).toLowerCase()}.`);
  return true;
}
function syncExplore(){
  const on = overviewOn && ovMode === 'explore';
  exBar.hidden = !on; exTilesEl.hidden = !overviewOn;
  exTilesEl.innerHTML = ''; exLayoutKey = ''; exSaving = -1;   // the boxes are laid again for the mode on the next frame
  if(on){ if(!exBar.firstChild) buildExBar(); exStart(); exCrumbs(); }
}
