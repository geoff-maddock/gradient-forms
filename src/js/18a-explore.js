/* ============================================================================
   Explore combinations (#229): Overview's third mode. The grid shows layered
   looks, each a different combination of visualizers, blends and at most one
   effect, put together when shown rather than taken from a list. Clicking a
   tile makes it the parent of a new generation of variations on it, varying one
   thing (the direction): layers, presets, blends, parameters, effects or the
   palette. Back and the breadcrumb return to earlier generations exactly (kept
   for the session, never saved). Randomise re-rolls every tile by an amount,
   from small nudges to all-new combinations. A tile can be opened, saved as one
   of your scenes, or added to the timeline or the stage.
   A basis (#229): Overview's other modes offer "Explore combinations from this" on
   a visualizer or preset; every combination grown from it keeps that preset as its
   base, untouched, and only the layers over it vary.
   Framing and Motion (#229): directions that scale, shift and mask the layers over the base, and change how
   fast they loop and where in their loop they start. Locked layers (the Layers tab's lock, carried in by
   Explore combinations from this) are never touched. Best picks: with a canvas to draw on, each generation is
   made three times over, every candidate is drawn small and scored on contrast, colour, detail, movement and
   whether its layers and its base both show, and the strongest, most varied ones become the tiles.
   Steering: in many combinations one form, mostly hidden, turns the zoom, time or lines of a pattern (09o-steer.js), so
   the two make one figure instead of lying on top of each other. The Steering direction finds another way to do it, or
   links the layers of a combination that isn't steered yet.
   A combination has the shape of a look (14b-looks.js): {active, layers: [{...layer props, st}]}.
   Everything that rolls dice takes rnd (Math.random by default), so tests can repeat it.
   ========================================================================== */
const EX_N = 9;          // tiles in a generation
const EX_GENS_MAX = 40;  // generations kept in the chain (the oldest go first)
const EX_DIRS = [['layers', 'Layers'], ['presets', 'Presets'], ['blends', 'Blends'], ['params', 'Parameters'], ['framing', 'Framing'], ['motion', 'Motion'], ['steering', 'Steering'], ['effects', 'Effects'], ['palette', 'Palette']];
const EX_POOL = 3;       // Best picks: candidates made per tile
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
// the sets that are on (06c-sets.js), unless they hold too few to make combinations from
const exOffered = (ids, min) => { const on = ids.filter(offered); return on.length >= min ? on : ids; };
const exForms = () => exOffered(PICK_ORDER().filter(id => exOk(id) && groupOf(id) !== 'text'), 6);
const exTexts = () => exOffered(PICK_ORDER().filter(id => exOk(id) && groupOf(id) === 'text'), 1);
const exFxAll = () => VIS_ORDER.filter(id => isFx(id) && exOk(id));
const exFxList = () => exFxAll().filter(offered);   // none when every set of effects is off
const exKey = l => l.st.scene + '|' + (l.st.bank|0);
const exWords = () => typeof S !== 'undefined' && S && textShown(S) && S.text.str ? S.text.str : '';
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
const exQ = v => Math.round(v*200)/200;   // the layer sliders' step
/* Framing: a new frame for a layer over the base: zoomed in (still filling the frame, so no hard edges) and
   shifted, or seen through a mask (top, bottom, a band or an oval), or back to plain; something always changes.
   An effect is only ever masked (it reworks the stack below; scaling it would cut a box out of it). */
const EX_SCALES = [1.25, 1.5, 1.8, 2.2, 2.8];
function exFrame(l, rnd, fx){
  const plain = (+l.scale || 1) === 1 && !+l.x && !+l.y && !+l.mask, r = rnd();
  if(!plain && r < .15){ Object.assign(l, {scale: 1, x: 0, y: 0, mask: 0}); return; }
  if(!fx && r < .55){
    const sc = exPick(EX_SCALES, rnd), room = sc - 1;   // an offset within ±(scale − 1) keeps the frame covered
    Object.assign(l, {scale: sc, x: exQ((rnd()*2 - 1)*room*.8), y: exQ((rnd()*2 - 1)*room*.8)});
    return;
  }
  const m = 1 + Math.floor(rnd()*4) % 4, sgn = () => rnd()*2 - 1;
  if(m <= 2) Object.assign(l, {mask: m, mPos: exQ(sgn()*.35), mSoft: exQ(.02 + rnd()*.2), mInv: 0});
  else if(m === 3) Object.assign(l, {mask: 3, mPos: exQ(sgn()*.3), mSize: exQ(.3 + rnd()*.5), mSoft: exQ(.03 + rnd()*.15), mInv: rnd() < .25 ? 1 : 0});
  else Object.assign(l, {mask: 4, mPos: exQ(sgn()*.25), mX: exQ(sgn()*.2), mSize: exQ(.35 + rnd()*.4), mSoft: exQ(.05 + rnd()*.2), mInv: rnd() < .25 ? 1 : 0});
}
// Motion: how many times a layer loops in the main loop, and where in its loop it starts; something always changes
const EX_RATES = [1, 2, 2, 3, 4], EX_OFFS = [0, .125, .25, .375, .5, .625, .75, .875];
function exMove(l, rnd){
  const r0 = Math.max(1, l.rate|0), o0 = +l.off || 0;
  if(rnd() < .55) l.rate = exPick(EX_RATES, rnd);
  let o = exPick(EX_OFFS, rnd);
  if(Math.max(1, l.rate|0) === r0 && o === o0) o = (o0 + .5) % 1;
  l.off = o;
}
/* Steering. Patterns that fill the frame, each with what shows another shape best when it is steered, as a list of
   [what, from, to] (amounts either way), chosen by eye from pictures of every visualizer steered by zoom, time and place;
   and the forms that steer well: a clear outline or relief, with the scale that fills the frame. */
const EX_Z = [['zoom', .25, .6]], EX_T = [['time', .15, .5]];
const EX_PATTERNS = {
  lines: [[['p.duty', .5, .8], ['y', .05, .12]], EX_Z], opArt: [EX_Z], jaggedRings: [EX_Z, [['zoom', .5, .8]]], droste: [EX_Z, EX_T], petalVortex: [EX_T, EX_Z],
  bands: [EX_Z, EX_T, [['y', .15, .35]]], tiles: [EX_Z], truchet: [EX_Z], marbling: [EX_Z, EX_T], voronoi: [EX_Z], ribbonLoom: [EX_Z], hyperbolic: [EX_Z], cymatics: [EX_Z],
  glyphs: [[['zoom', .12, .3]]], signalOrchard: [EX_Z, EX_T], streaks: [EX_Z, EX_T, [['y', .15, .35]]], rays: [EX_T], iridescent: [EX_T], julia: [EX_T, EX_Z],
  gradBrush: [EX_Z], patternRoom: [EX_Z], portal: [EX_Z], cutup: [EX_T], streakTunnel: [EX_Z, EX_T], markerVortex: [EX_Z], specimen: [EX_Z], gridWreck: [EX_Z, EX_T],
};
const EX_STEERERS = {
  guardian: 1.05, stack: 1.5, flower: 1.5, seashell: 1.9, mecha: 1.5, mechkit: 1.8, maw: 1.6, shell: 1.6, hug: 1.1, chains: 1, pills: 1, bubbles: 1.1, disco: 1.2, ribbonTorus: 1.6,
  electricCube: 1.8, minimalLattice: 1.8, retroGrid: 2, ferrofluid: 1.5, molten: 1.5, metaballs: 1, eclipse: 1, sigil: 1, kineticStamps: 1, boneOracle: 1.2, shape: 1.8,
};
// the fine ruled lines that engrave a form: their thickness and place follow its light, the clearest link of all
const exRule = rnd => ({mode: 0, angle: exQ(1.571 + exPick([0, 0, .35, -.35], rnd)), spacing: exQ(.02 + rnd()*.014), duty: .12, scroll: 1, spin: 0, pulse: 0, inkPos: 0, paperPos: .5, colStep: 0});
const EX_INKS = [['#0b0b0d', '#f4f1e8'], ['#f4f1e8', '#0b0b0d'], ['#0c1c52', '#f3ead6'], ['#ffb52e', '#130a2e'], ['#b3121d', '#f6ecdc'], ['#54f0d0', '#06131c']];   // ink and paper, far enough apart to read
const exPatterns = () => exOffered(Object.keys(EX_PATTERNS).filter(id => exOk(id) && steerTargets(id).length), 3);
const exSteerers = () => exOffered(Object.keys(EX_STEERERS).filter(exOk), 3);
const exSteerId = L => { let id = 1; while(L.some(l => l.matteId === id)) id++; return id; };
// what steers layer l of a combination, or null
const exSteererOf = (l, L) => steerOf(l, L)?.src || null;
// a way for layer l to be steered by src: what turns, how far, by light or depth, and how softly
function exAim(l, src, rnd){
  const can = steerTargets(l.st.scene).map(t => t[0]), aims = (EX_PATTERNS[l.st.scene] || [EX_Z, EX_T]).filter(a => a.every(([k]) => can.includes(k)));
  const aim = aims.length ? exPick(aims, rnd) : EX_Z, solid = SCENES[src.st.scene].kind === '3d', lines = aim[0][0].startsWith('p.');
  const o = {steerTo: aim.map(([k]) => k), steer1: 0, steer2: 0, steer3: 0, steerBy: solid && rnd() < (lines ? .3 : .7) ? 1 : 0, steerFlip: lines && rnd() < .5 ? 1 : 0,
    steerSoft: exPick(lines ? [.004, .006, .01] : [.008, .015, .03, .05], rnd)};
  aim.forEach(([k, lo, hi], i) => { o['steer' + (i + 1)] = exQ((lo + rnd()*(hi - lo))*(!k.startsWith('p.') && rnd() < .3 ? -1 : 1)); });
  // a slider already high has no room to rise: turn it down instead
  if(lines){ const id = aim[0][0].slice(2), [, , lo, hi] = SCENES[l.st.scene].params.find(d => d[0] === id); if((l.st.p[id] - lo)/(hi - lo) > .5) o.steer1 = -o.steer1; }
  return o;
}
// a form that only steers: in the stack, but not shown. Its frame is its size, so the pattern it steers is filled
function exSteererLayer(scene, preset, id){ return exLayer(scene, preset, {blend: 2, opacity: 1, key: 0, on: false, scale: EX_STEERERS[scene] || 1, matteId: id}); }
// link a layer of L to a form: a layer that is there and can steer, or a hidden one added under it. False if neither can be done
function exLink(L, at, used, rnd){
  const l = L[at], here = L.filter((s, i) => i !== at && canSupplyMatte(s) && EX_STEERERS[s.st.scene]);
  let src = here.length ? exPick(here, rnd) : null;
  if(src?.lock && !src.matteId) src = null;   // a locked layer stays exactly as it is
  if(!src && L.length < 5 && !suppliesIn(l, L)){
    const f = exFresh(exSteerers(), used, rnd, l.st.scene); if(!f) return false;
    src = exSteererLayer(f[0], f[1], exSteerId(L)); used.add(exKey(src)); L.splice(at + 1, 0, src);
  }
  if(!src || suppliesIn(l, L)) return false;
  if(!src.matteId) src.matteId = exSteerId(L);
  Object.assign(l, {steer: src.matteId}, exAim(l, src, rnd));
  return true;
}
const suppliesIn = (l, L) => !!l.matteId && L.some(t => [t.matte, t.displace, t.steer].includes(l.matteId));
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
  const forms = exForms(), texts = exTexts(), used = new Set(), layers = [];
  const add = l => { used.add(exKey(l)); layers.push(l); };
  // steered: a pattern and the hidden form that steers it; on a basis they lie over it, and the basis stays as it is
  const steered = rnd() < .5 && exPatterns().length > 0;
  if(exBaseOk(base)) add(exBaseLayer(base));
  if(steered){
    const ruled = rnd() < .2 && exOk('lines'), f = exFresh(ruled ? ['lines'] : exPatterns(), used, rnd);
    if(f){
      const l = layers.length ? exOverLayer(f[0], f[1], rnd) : exLayer(f[0], f[1], BOTTOM);
      if(ruled){ Object.assign(l.st.p, exRule(rnd)); l.st.pal = {mode: 1, stops: exPick(EX_INKS, rnd).slice(), space: 0}; l.st.g.palCycles = 0; }
      add(l); exLink(layers, layers.length - 1, used, rnd);
      if(layers.length > 3 || rnd() < .75) return exTopped(layers, used, rnd, .6);
    }
  } else if(!layers.length){ const [b, bp] = exFresh(forms, used, rnd); add(exLayer(b, bp, BOTTOM)); }
  const over = steered ? 1 : 1 + (rnd() < .45 ? 1 : 0);
  for(let k = 0; k < over; k++){
    const words = k === over - 1 && texts.length && rnd() < .15;
    const f = exFresh(words ? texts : forms, used, rnd);
    if(f){
      const l = exOverLayer(f[0], f[1], rnd);
      if(rnd() < .2) exFrame(l, rnd, false);
      if(rnd() < .2) exMove(l, rnd);
      add(l);
    }
  }
  return exTopped(layers, used, rnd, .45);
}
// a combination of these layers, sometimes with an effect last. Over a steered pattern that is mostly Fold, and never
// one that breaks the picture up so far that the form is lost
const EX_ROUGH = ['fxDust', 'fxDither', 'fxPatternInk', 'fxPixel', 'fxMarks'];
function exTopped(layers, used, rnd, chance){
  if(layers.length < 4 && exFxList().length && rnd() < chance){
    const linked = layers.some(l => l.steer), all = exFxList();
    const f = exFresh(!linked ? all : rnd() < .6 && all.includes('fxFold') ? ['fxFold'] : all.filter(id => !EX_ROUGH.includes(id)), used, rnd); if(f) layers.push(exLayer(f[0], f[1], FX_PROPS));
  }
  return {active: layers.length - 1, layers};
}
// the rules a combination keeps: 2–4 layers, at least two visualizers, an untouched base, at most one effect and
// only last, known blends, and no visualizer twice unless with a different preset
function exValid(c){
  const L = c && c.layers;
  if(!Array.isArray(L) || L.length < 2 || L.length > 5 || L.filter(l => l && l.on !== false).length > 4 || !L.every(l => l && l.st && SCENES[l.st.scene])) return false;
  const fx = L.map(l => isFx(l.st.scene)), nfx = fx.filter(Boolean).length;
  if(nfx > 1 || (nfx && !fx[L.length - 1]) || L.length - nfx < 2) return false;   // (an effect at the bottom isn't last)
  if(L[0].blend !== 0 || +L[0].key) return false;
  if(new Set(L.map(exKey)).size !== L.length) return false;
  if(L[0].on === false || L.some(l => (l.steer && !exSteererOf(l, L)) || (l.on === false && !suppliesIn(l, L)))) return false;   // a hidden layer is there to steer
  return L.every(l => Number.isInteger(l.blend) && l.blend >= 0 && l.blend < BLENDS.length && l.opacity > 0 && l.opacity <= 1 && exInRange(l))
    && c.active >= 0 && c.active < L.length;
}
// every layer setting it has within its slider's range
const exInRange = l => LAYER_DEFS.every(([id, , min, max]) => l[id] === undefined || (+l[id] >= min && +l[id] <= max));
// its visualizers, locked ones marked in a tile's label; a form that only steers is named with what it steers: "Lines (Guardian) + Fold"
const exNames = (c, lock) => c.layers.filter(l => l.on !== false || !suppliesIn(l, c.layers)).map(l => {
  const src = l.steer ? exSteererOf(l, c.layers) : null, name = x => SCENES[x.st.scene] ? SCENES[x.st.scene].name : '?';
  return (lock && l.lock ? '🔒 ' : '') + name(l) + (src && src.on === false ? ` (${name(src)})` : '');
}).join(' + ');
const exName = c => exNames(c, false), exLabel = c => exNames(c, true);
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
   effect on top added, changed or removed; palette: a new palette on the base, linked across the layers;
   steering: another way for the form to steer its pattern, or a link where there is none;
   framing: layers over the base zoomed, shifted or masked; motion: their loop speed and start.
   Fixed layers are never touched, whatever the direction: locked ones, and the base with opt.keepBase (a
   generation with a basis). With the base fixed, the palette direction links the layers over it to the base's
   own colours in new ways. */
function exVary(c, dir, rnd = Math.random, opt = {}){
  const out = clone(c), L = out.layers, used = new Set(L.map(exKey)), kb = !!opt.keepBase;
  const fixed = i => (kb && i === 0) || !!L[i].lock;
  const nonFx = L.map((l, i) => i).filter(i => !isFx(L[i].st.scene)), free = nonFx.filter(i => !fixed(i));
  const some = (idx, max) => { if(!idx.length) return []; const a = idx.slice(), n = Math.min(a.length, 1 + Math.floor(rnd()*max)), r = []; while(r.length < n){ r.push(a.splice(Math.floor(rnd()*a.length), 1)[0]); } return r; };
  if(dir === 'layers'){
    if(!free.length) return out;
    const i = exPick(free, rnd), old = L[i], text = groupOf(old.st.scene) === 'text';
    used.delete(exKey(old));
    const src = exSteererOf(old, L), steers = suppliesIn(old, L);   // both ends of a link are swapped for one that suits it
    const f = exFresh(src ? exPatterns() : steers && !text ? exSteerers() : text ? exTexts() : exForms(), used, rnd, old.st.scene);
    if(f){
      const n = exLayer(f[0], f[1], layerProps(old));
      if(src) Object.assign(n, exAim(n, src, rnd));
      if(steers && old.on === false) n.scale = EX_STEERERS[f[0]];
      if(i > 0 && old.blend === 0 && hasBgScene(f[0])) n.st.bg.mode = 2;
      L[i] = n;
    }
  } else if(dir === 'presets'){
    for(const i of some(L.map((l, k) => k).filter(k => !fixed(k)), 2)){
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
    let over = free.filter(i => i > 0 && L[i].on !== false);
    if(!over.length){ over = free.filter(i => i > 0); for(const i of over) if(suppliesIn(L[i], L)) L[i].on = true; }   // only a hidden form to blend: show it
    for(const i of some(over, 2)){
      const l = L[i], b = exBlend(rnd, l.blend), p = exOverProps(l.st.scene, rnd, b);
      if(b === 0 && hasBgScene(l.st.scene) && l.st.bg.mode !== 2) p.key = .12;   // its own background stays, so its darks are keyed out
      Object.assign(l, p);
    }
  } else if(dir === 'params'){
    const span = opt.span === undefined ? .3 : +opt.span;
    const todo = free.concat(L.map((l, i) => i).filter(i => !nonFx.includes(i) && !fixed(i)));
    for(let t = 0; t < 4; t++){
      let moved = false;
      for(const i of some(todo, todo.length)) if(exNudge(L[i].st, rnd, opt.group, span)) moved = true;
      if(moved || !span) break;
    }
  } else if(dir === 'framing'){
    for(const i of some(L.map((l, k) => k).filter(k => k > 0 && !fixed(k)), 2)) exFrame(L[i], rnd, isFx(L[i].st.scene));
  } else if(dir === 'motion'){
    for(const i of some(free.filter(i => i > 0), 2)) exMove(L[i], rnd);
  } else if(dir === 'steering'){
    const linked = free.filter(i => exSteererOf(L[i], L));
    if(linked.length){   // the same pattern, turned another way, and as often by another form
      const l = L[exPick(linked, rnd)], old = exSteererOf(l, L), i = L.indexOf(old);
      const f = rnd() < .6 && !fixed(i) ? exFresh(exSteerers(), used, rnd, old.st.scene) : null;
      if(f) L[i] = exLayer(f[0], f[1], {...layerProps(old), ...(old.on === false ? {scale: EX_STEERERS[f[0]]} : {})});
      Object.assign(l, exAim(l, exSteererOf(l, L), rnd));
    } else {
      const can = free.filter(i => !L[i].matte && !L[i].displace && steerTargets(L[i].st.scene).length && !suppliesIn(L[i], L)), good = can.filter(i => EX_PATTERNS[L[i].st.scene]);
      const pool = good.length ? good : can;
      if(pool.length) exLink(L, exPick(pool, rnd), used, rnd);
    }
  } else if(dir === 'effects'){
    const at = exFxAt(out), fxs = exOffered(exFxAll(), 1);   // asked for by name, so there is always one to try
    if(at >= 0 && L[at].lock) return out;
    if(at >= 0 && (rnd() < .3 || fxs.length < 2)){ L.splice(at, 1); }
    else {
      if(at >= 0) used.delete(exKey(L[at]));
      const now = at >= 0 ? L[at].st.scene : undefined, f = exFresh(L.some(l => l.steer) && now !== 'fxFold' && fxs.includes('fxFold') && rnd() < .4 ? ['fxFold'] : fxs, used, rnd, now);
      if(f){ const n = exLayer(f[0], f[1], FX_PROPS); if(at >= 0) L[at] = n; else L.push(n); }
    }
    out.active = L.length - 1;
  } else if(dir === 'palette'){
    if(!fixed(0)) L[0].st.pal = exPalette(rnd);
    for(const i of free) if(i > 0){
      let k = 1 + Math.floor(rnd()*(PAL_LINKS.length - 1));
      if(fixed(0) && k === L[i].palLink) k = k % (PAL_LINKS.length - 1) + 1;   // the base's colours stay, so the link itself must change
      L[i].palLink = k; L[i].palTurn = 0;
    }
  }
  out.active = Math.max(0, Math.min(L.length - 1, out.active));
  return out;
}
// a generation from a parent: the parent itself first, then variations in one direction (repeats re-rolled);
// n in all (more than EX_N: candidates for Best picks to choose from)
function exChildren(parent, dir, rnd = Math.random, opt = {}, n = EX_N){
  const tiles = [clone(parent)], seen = new Set([JSON.stringify(parent)]);
  for(let k = 1; k < n; k++){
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
  const locked = c.layers.some(l => l.lock);
  if(a === 1 && !locked){   // (with a locked layer, it varies everything else as far as it can instead)
    const s = JSON.stringify(c);
    let n = exRandomCombo(rnd, base);
    for(let t = 0; t < 4 && JSON.stringify(n) === s; t++) n = exRandomCombo(rnd, base);
    return n;
  }
  const keepBase = exBaseOk(base);
  let out = exVary(c, 'params', rnd, {span: .35*a, keepBase});
  for(const d of ['presets', 'blends', 'palette', 'layers', 'effects']) if(rnd() < a*.8) out = exVary(out, d, rnd, {keepBase});
  for(const d of ['framing', 'motion', 'steering']) if(rnd() < a*.4) out = exVary(out, d, rnd, {keepBase});
  return out;
}

/* the chain of generations: {tiles, label, from (the tile of the previous generation it grew from, or -1),
   base (the basis its combinations are built on, or null; generations grown from it keep it), parent (its first
   tile is what it grew from), and while Best picks is choosing: pool (every candidate), pending, sc (their scores)} */
const EX = {gens: [], idx: -1, dir: 'layers', group: '', amt: .5, best: true, canScore: false};
const exScoring = () => !!(EX.best && EX.canScore);
const exPoolN = () => exScoring() ? EX_N*EX_POOL : EX_N;
const exCur = () => EX.gens[EX.idx] || null;
function exPush(tiles, label, from, base, parentFirst){
  EX.gens = EX.gens.slice(0, EX.idx + 1);   // exploring from an earlier generation drops the ones after it
  const b = exBaseOk(base) ? Object.assign({scene: base.scene, bank: base.bank}, base.st ? {st: clone(base.st)} : null) : null;
  const g = {tiles, label, from: from === undefined ? -1 : from, base: b, parent: from >= 0 || !!parentFirst};
  if(tiles.length > EX_N) Object.assign(g, {pool: tiles, tiles: tiles.slice(0, EX_N), pending: true, sc: tiles.map(() => undefined), t0: 0});   // Best picks chooses the tiles
  EX.gens.push(g);
  if(EX.gens.length > EX_GENS_MAX) EX.gens.splice(0, EX.gens.length - EX_GENS_MAX);
  EX.idx = EX.gens.length - 1;
  return exCur();
}
const exSet = (rnd, base) => Array.from({length: exPoolN()}, () => exRandomCombo(rnd, base));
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
  return exPush(exChildren(c, EX.dir, rnd, opt, exPoolN()), 'Your look: ' + exDirLabel(EX.dir), -1, null, true);
}
const exDirLabel = d => (EX_DIRS.find(x => x[0] === d) || ['', d])[1];
function exExplore(i, rnd = Math.random){
  const g = exCur(), c = g && g.tiles[i]; if(!c) return null;
  const opt = EX.dir === 'params' && EX.group ? {group: EX.group} : {};
  if(g.base) opt.keepBase = true;
  return exPush(exChildren(c, EX.dir, rnd, opt, exPoolN()), exDirLabel(EX.dir) + (opt.group ? ': ' + opt.group : ''), i, g.base);
}
function exShuffle(rnd = Math.random){
  const g = exCur(), a = Math.max(0, Math.min(1, +EX.amt || 0)); if(!g || !a) return null;
  return exPush(Array.from({length: exPoolN()}, (_, k) => exRandomise(g.tiles[k % EX_N], a, rnd, g.base)), a === 1 ? 'New set' : `Randomised ${Math.round(a*100)}%`, -1, g.base);
}
// Start over: drop the whole chain and begin again from a new set of combinations (on the same basis, if there is one)
function exRestart(rnd = Math.random){ const g = exCur(), b = g && g.base; EX.idx = -1; return exStart(rnd, b); }   // (the new set, pushed before generation 1, drops the rest)
function exBack(){ if(EX.idx <= 0) return false; EX.idx--; return true; }
function exJump(k){ if(!(k >= 0 && k < EX.gens.length) || k === EX.idx) return false; EX.idx = k; return true; }

/* Best picks: what a candidate's pictures say about it. frames: RGBA bytes (w×h) at two moments of the loop;
   base: the base layer alone at the first. Returns the measures and a small vector for telling tiles apart. */
const EX_SW = 36, EX_SH = 64, EX_PH = [.15, .6], EX_WAIT = 2500, EX_DIV = .25;
function exFeatures(frames, base, w, h){
  const n = w*h, lum = px => { const y = new Float32Array(n); for(let i = 0; i < n; i++) y[i] = (.299*px[4*i] + .587*px[4*i + 1] + .114*px[4*i + 2])/255; return y; };
  const f0 = frames[0], y0 = lum(f0), yb = lum(base), y1 = frames[1] ? lum(frames[1]) : y0;
  let m = 0, mb = 0, mr = 0, mg = 0, mbl = 0, rg = 0, yy = 0, rg2 = 0, yy2 = 0, det = 0, dn = 0, mo = 0, diff = 0;
  for(let i = 0; i < n; i++){
    const R = f0[4*i]/255, G = f0[4*i + 1]/255, Bl = f0[4*i + 2]/255, a = R - G, b = .5*(R + G) - Bl;
    m += y0[i]; mb += yb[i]; mr += R; mg += G; mbl += Bl; rg += a; yy += b; rg2 += a*a; yy2 += b*b;
    mo += Math.abs(y1[i] - y0[i]); diff += Math.abs(y0[i] - yb[i]);
    const x = i % w;
    if(x < w - 1){ det += Math.abs(y0[i + 1] - y0[i]); dn++; }
    if(i + w < n){ det += Math.abs(y0[i + w] - y0[i]); dn++; }
  }
  m /= n; mb /= n; rg /= n; yy /= n;
  let sd = 0, sdb = 0, cov = 0;
  for(let i = 0; i < n; i++){ const d = y0[i] - m, e = yb[i] - mb; sd += d*d; sdb += e*e; cov += d*e; }
  const col = Math.sqrt(Math.max(0, rg2/n - rg*rg) + Math.max(0, yy2/n - yy*yy)) + .3*Math.sqrt(rg*rg + yy*yy);
  const corr = sd > 0 && sdb > 0 ? cov/Math.sqrt(sd*sdb) : 0;
  // a 3×4 grid of brightness and the mean colour, for how alike two tiles look
  const vec = [];
  for(let gy = 0; gy < 4; gy++) for(let gx = 0; gx < 3; gx++){
    let t = 0, c = 0;
    for(let y = Math.floor(gy*h/4); y < Math.floor((gy + 1)*h/4); y++) for(let x = Math.floor(gx*w/3); x < Math.floor((gx + 1)*w/3); x++){ t += y0[y*w + x]; c++; }
    vec.push(c ? t/c : 0);
  }
  vec.push(mr/n, mg/n, mbl/n);
  return {mean: m, sd: Math.sqrt(sd/n), sdBase: Math.sqrt(sdb/n), col, detail: dn ? det/dn : 0, motion: mo/n, corr, diff: diff/n, vec};
}
// a score in 0..1: not black or blown out, then contrast, colour, detail (not noise), movement, and both the
// base and what's laid over it showing (neither hidden nor adding nothing)
function exScore(f){
  const cl = v => Math.max(0, Math.min(1, v));
  const expo = cl(f.mean/.07)*cl((.93 - f.mean)/.1);
  const detail = cl(f.detail/.06)*(1 - cl((f.detail - .22)/.2));
  const shows = f.sdBase < .03 ? 1 : cl((Math.abs(f.corr) - .02)/.3), adds = cl(f.diff/.05);
  return expo*(.25*cl(f.sd/.2) + .2*cl(f.col/.28) + .15*detail + .1*cl(f.motion/.04) + .3*Math.sqrt(shows*adds));
}
const exDist = (a, b) => a && b && a.v && b.v ? Math.sqrt(a.v.reduce((t, x, i) => t + (x - b.v[i])**2, 0)/a.v.length) : .15;
/* which n of the candidates become tiles: sc[i] is {s, v} (s < 0: it can't be drawn), or undefined (not
   scored in time: counted as middling). Greedy: each pick has the best score plus a bonus for looking unlike the
   picks so far. first: the parent stays first. */
function exChoose(sc, n, first){
  const known = sc.filter(x => x && x.s >= 0).map(x => x.s).sort((a, b) => a - b);
  const mid = known.length ? known[Math.floor(known.length/2)] : .5, val = i => sc[i] ? sc[i].s : mid;
  const out = first ? [0] : [], ok = sc.map((x, i) => i).filter(i => !out.includes(i));
  while(out.length < n && ok.length){   // (one that can't be drawn, at -1, only ever comes after the rest)
    let bi = 0, bv = -Infinity;
    ok.forEach((i, k) => {
      const d = out.length ? Math.min(...out.map(j => exDist(sc[i], sc[j]))) : .25;
      const v = val(i) + EX_DIV*Math.min(d, .25)/.25;
      if(v > bv){ bv = v; bi = k; }
    });
    out.push(ok.splice(bi, 1)[0]);
  }
  return out;
}
// Best picks has chosen: the generation's tiles, in pick order (the parent first)
function exFinish(g){
  if(!g || !g.pending) return false;
  g.tiles = exChoose(g.sc, EX_N, g.parent).map(i => g.pool[i]);
  g.pending = false; delete g.pool; delete g.sc;
  return true;
}

/* using a combination: save it as one of your scenes, add it to the timeline or the stage */
function exSave(c, name){
  const nm = (typeof name === 'string' && name.replace(/\s+/g, ' ').trim() ? name.replace(/\s+/g, ' ').trim() : exName(c)).slice(0, 60);
  USER_SCN.push({name: nm, group: MY_GROUP, added: new Date().toISOString(), layers: clone(c.layers)});
  return {name: nm, ok: saveUserScn()};
}
function exToTl(c, still){
  const r = tlAppend(clone(c), still); tlRender();
  return r;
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
  return g.tiles.map((c, i) => g.pending && !(g.parent && i === 0) ? {wait: true, label: 'Choosing the best…'} : {look: c, label: g.recipe ? '#'+(i+1)+' · '+c.layers[3].st.text.str : exLabel(c), current: g.parent && i === 0});
}
EX.canScore = typeof gl !== 'undefined' && !!gl;
// a candidate drawn small (two moments, and its base alone) and scored; null while a shader compiles
function exMeasure(c, now){
  const ids = layerPrograms([...drawnLayers(c.layers), {st: c.layers[0].st}], c.layers), states = ids.map(programState);
  if(states.includes('failed')) return {s: -1};
  if(states.includes('pending')) return null;
  const L = layersFromLook(c); if(L.length !== c.layers.length) return {s: -1};
  for(const l of L) l.st.aspect = S.aspect;
  const keep = {L: LAYERS, A: ACTIVE, S, out: OUT_FB, v: VIEW}, n = EX_SW*EX_SH;
  const grab = () => { const px = new Uint8Array(4*n); gl.readPixels(0, 0, EX_SW, EX_SH, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  try{
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    VIEW = [EX_SW, EX_SH]; OUT_FB = null; ACTIVE = Math.max(0, Math.min(L.length - 1, c.active|0));
    const frames = EX_PH.map(ph => { LAYERS = L; S = L[ACTIVE].st; drawStack(ph, now); return grab(); });
    LAYERS = [L[0]]; ACTIVE = 0; S = L[0].st; drawStack(EX_PH[0], now);
    const f = exFeatures(frames, grab(), EX_SW, EX_SH);
    if(c.layers[0].steer) f.corr = 1;   // a steered base is meant to look unlike itself
    return {s: exScore(f), v: f.vec};
  } catch(e){ return {s: -1}; }
  finally {
    LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; OUT_FB = keep.out; VIEW = keep.v;
    for(const l of L) if(l._fb){ for(const f of [...l._fb.set, ...(l._fb.below || [])]){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); } }   // a trail effect's own buffers
  }
}
// each Overview frame while Best picks is choosing: score candidates for ~10 ms; done when all are scored or time is up
function exScoreStep(now){
  const g = exCur(); if(!g || !g.pending) return false;
  const t = performance.now(); if(!g.t0) g.t0 = t;
  for(let i = 0; i < g.pool.length && performance.now() - t < 10; i++){
    if(g.sc[i] !== undefined) continue;
    const r = exMeasure(g.pool[i], now); if(r) g.sc[i] = r;
  }
  if(g.sc.every(x => x !== undefined) || performance.now() - g.t0 > EX_WAIT){ exFinish(g); exLayoutKey = ''; }
  requestDraw();
  return true;
}
// one tile's stack into the bottom-left VIEW corner of the canvas; false while a shader compiles
function exDrawTile(c, ph, now){
  const L = exLayersOf(c), ids = layerPrograms(drawnLayers(L), L);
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
let syncRecipes;
function exCrumbs(){
  syncRecipes?.();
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
    <label>Recipe <select id="exRecipe"><option value="">Free mix</option></select></label>
    <form id="recipeForm" hidden>
      <label>Seed <input type="number" min="0" max="999999" step="1" id="recipeSeed" required></label>
      <label><input type="checkbox" id="recipeFigure"> Character</label>
      <span id="recipeKeep" title="Keep a layer from a numbered tile in the next set">Lock from</span>
      <button type="submit">Generate</button><button type="submit" id="recipeNext">Next seed</button>
    </form>
    <button id="exRestart" title="Drop this chain and start again from a new set of combinations">Start over</button>
    <span id="exCrumbs" class="exCrumbs"></span>
    <span id="exBase" class="exBase" hidden></span>
    <label class="exDir">Click a tile to vary its <select id="exDir" aria-label="What varies when you explore from a tile">${EX_DIRS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <select id="exGroup" aria-label="Which sliders vary" hidden><option value="">All sliders</option>${PARAM_GROUPS.map(g => `<option>${esc(g)}</option>`).join('')}</select>
    <button id="exRnd" title="Re-roll every tile by the amount">Randomise</button>
    <label class="exAmt" title="From small nudges to all-new combinations">Amount <input id="exAmt" type="range" min="0" max="1" step="0.05" aria-label="Randomise amount"></label>
    <label class="exBest" title="Make three times as many combinations and show the most striking, varied ones"><input id="exBest" type="checkbox"> Best picks</label>
    <span id="exMsg" class="exMsg" role="status"></span>`;
  syncRecipes=buildRecipeControls();
  const dir = exBar.querySelector('#exDir'), grp = exBar.querySelector('#exGroup'), amt = exBar.querySelector('#exAmt');
  dir.value = EX.dir; grp.value = EX.group; amt.value = EX.amt; grp.hidden = EX.dir !== 'params';
  const best = exBar.querySelector('#exBest'); best.checked = EX.best; best.disabled = !EX.canScore;
  best.onchange = ()=>{ EX.best = best.checked; };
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
  const key = EX.idx + '|' + EX.gens.length + '|' + exSaving + '|' + !!g.pending + '|' + rects.map(t => [t.x, t.y, t.w, t.h].map(Math.round).join(',')).join(';');
  if(key === exLayoutKey) return;
  exLayoutKey = key;
  if(g.pending){ exTilesEl.innerHTML = ''; return; }   // Best picks is still choosing
  exTilesEl.innerHTML = rects.map((t, i) => {
    const c = g.tiles[i], nm = esc(exName(c));
    const acts = exSaving === i
      ? `<form class="exSave"><input value="${nm}" maxlength="60" aria-label="Scene name"><button>Save</button><button type="button" data-a="cancel" aria-label="Cancel">×</button></form>`
      : `<div class="exActs"><button data-a="go" title="Explore combinations from this one (vary its ${esc(exDirLabel(EX.dir).toLowerCase())})">Explore from this</button><button data-a="open" title="Open it in the main view">Open</button><button data-a="save" title="Save it as one of your scenes">Save</button><button data-a="tl" title="Add it to the end of the timeline">+ Timeline</button><button data-a="stage" title="Add it to the stage">+ Stage</button></div>`;
    return `<div class="exTile${g.parent && i === 0 ? ' parent' : ''}${exSaving === i ? ' saving' : ''}" data-i="${i}" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px">
      <button class="exGo" data-a="${g.recipe?'open':'go'}" aria-label="${g.recipe?'Open recipe '+(i+1):'Explore from here'}: ${nm}" title="${g.recipe?'Open editable layers':'Explore from here (vary its '+esc(exDirLabel(EX.dir).toLowerCase())+')'}"></button>${acts}</div>`;
  }).join('');
  exTilesEl.querySelectorAll('.exTile').forEach(el => {
    const i = +el.dataset.i, c = g.tiles[i], t = rects[i];
    el.onclick = e => {
      const b = e.target.closest('button'); if(!b || b.type === 'submit' && b.closest('form')) return;
      const a = b.dataset.a;
      if(a === 'go'){ if(exExplore(i)) exRefresh(); }
      else if(a === 'open'){ setOverview(false); CUR_SCENE = -1; const L = layersFromLook(c); if(L.length){ setLayers(L, Math.min(L.length - 1, c.active|0)); if(g.recipe) setTab('layers'); } }
      else if(a === 'save'){ exSaving = i; exLayoutKey = ''; exSyncTiles(rects); const inp = exTilesEl.querySelector('.exSave input'); if(inp){ inp.focus(); inp.select(); } }
      else if(a === 'cancel'){ exSaving = -1; exLayoutKey = ''; exSyncTiles(rects); }
      else if(a === 'tl'){ const r = exToTl(c, exStill(t)); exMsg(!r ? 'The timeline is full: delete a clip to add another.' : `Added to the end of the timeline (${TL.clips.length} clip${TL.clips.length === 1 ? '' : 's'})${r.ok ? '.' : ', for this session only: this browser is blocking storage.'}`); }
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
