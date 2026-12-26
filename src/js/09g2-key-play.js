/* ============================================================================
   Keyboard play mode (the rules; 12e2-key-play.js wires the keys). While it is
   on, each pair of keys pushes one slider up or down for as long as it is held,
   and the bottom row makes layers pulse. Nothing is written to the look: the
   pushes hold for one draw (liveValues in 09-layers.js), and exports skip them.
   Keys are named by their place on the board (KeyboardEvent.code).
   ========================================================================== */
const KEY_PUSH = [...'QWERTYUIO'].map((up, i) => ['Key' + up, 'Key' + 'ASDFGHJKL'[i]]);   // [up, down]; P stays Tap tempo
const KEY_HIT = [...'ZXCVBNM'].map(k => 'Key' + k);
const KEY_CODES = new Set([...KEY_PUSH.flat(), ...KEY_HIT]);
const KEY_ATTACK = .07, KEY_DECAY = .18;   // seconds: how fast a push takes hold, and how fast a pulse fades
const KEY_PULSE = .22;                     // how much larger a pulse makes a layer
const KEY_LATE = 90;                       // a tap this many ms after the beat counts as on it
const KEY_MAPS_KEPT = 40;

const capName = code => code.slice(3);
// what the assignments are remembered by: the visualizers in the stack, in order
const keySignature = list => list.map(l => l.st.scene).join('+');
// one step of a push towards where its keys hold it (-1, 0 or 1)
function keyEase(v, to, dt, release){
  const next = to + (v - to)*Math.exp(-dt/(to ? KEY_ATTACK : Math.max(.02, release)));
  return Math.abs(next - to) < .003 ? to : next;
}
const keyFade = (v, dt) => { const n = v*Math.exp(-dt/KEY_DECAY); return n < .003 ? 0 : n; };
// a slider pushed by v (-1..1) from its own value: reach is the share of its range a full push covers
function keyPushed(d, at, v, reach, lim){
  const lo = lim ? Math.max(d[2], Math.min(lim[0], at)) : d[2], hi = lim ? Math.min(d[3], Math.max(lim[1], at)) : d[3];
  return mouseClamp(at + v*reach*(d[3] - d[2]), lo, hi);
}
// when a tap at `now` should land: at once, or on the next beat
function keyBeatAt(now, origin, bpm){
  const per = 60000/bpm, into = ((now - origin)%per + per)%per;
  return into <= KEY_LATE ? now : now + per - into;
}
/* fills the push keys. sets: [{layer, bank, scores}] with each layer's scores as autoTest gives them. The layers take turns, so
   every one gets its strongest slider before any gets a second. rnd: draw at random from the strong ones (Shuffle) */
function keyAssign(sets, rnd){
  const lists = sets.map(s => {
    const list = s.scores.filter(x => x.v > 0).sort((a, b) => b.v - a.v), strong = list.filter((x, i) => i < 3 || x.v >= list[0].v*AUTO_STRONG);
    if(rnd) for(let i = strong.length - 1; i > 0; i--){ const j = Math.floor(rnd()*(i + 1)); [strong[i], strong[j]] = [strong[j], strong[i]]; }
    return strong.map(x => ({layer: s.layer, bank: s.bank, id: x.id, lim: x.lim}));
  });
  const out = [];
  for(let n = 0; out.length < KEY_PUSH.length && lists.some(l => l.length > n); n++) for(const l of lists) if(l[n] && out.length < KEY_PUSH.length) out.push(l[n]);
  return out;
}
// a stored set of assignments made safe for this stack: one entry per pair of keys, null where it has none or it no longer fits
function keyCleanMap(map, list){
  return KEY_PUSH.map((_, i)=>{
    const m = Array.isArray(map) ? map[i] : null, l = m && Number.isInteger(m.layer) ? list[m.layer] : null;
    if(!l || typeof m.id !== 'string' || !routeTarget('p.' + m.id, l.st.scene)) return null;
    const lim = Array.isArray(m.lim) && m.lim.length === 2 && m.lim.every(Number.isFinite) && m.lim[0] < m.lim[1] ? m.lim.slice() : null;
    return {layer: m.layer, id: m.id, bank: m.bank|0, lim};
  });
}
// the layers the bottom row pulses: front ones when there are more than keys, and the bottom layer last, as it is often a plain background
function keyHitLayers(list){
  const on = list.map((l, i) => i).filter(i => layerOn(list[i]) && !list[i].lock), upper = on.filter(i => i > 0).slice(-KEY_HIT.length);
  return on[0] === 0 && upper.length < KEY_HIT.length ? [...upper, 0] : upper;
}
