/* ============================================================================
   Looks as data: a look is {active, layers: [{...layer props, st}]}, complete enough
   to draw again. The stage, the timeline, scenes and Explore all keep looks this way.
   Also here: blending two looks of one visualizer (a morph), and reading the steps of
   sequences saved before the Sequence tab joined the timeline (14d1-saved-timelines.js
   turns them into clips).
   ========================================================================== */
const LOOP_DEF = GLOBAL.find(d => d[0] === 'loop');
const WARM_SECONDS = 6;   // exports draw this much of what comes before their first frame, so trails have their history

function lookOfNow(){
  return JSON.parse(JSON.stringify({active: ACTIVE, layers: LAYERS.map(l=>Object.assign(layerProps(l), {st: l.st}))}, (k, v)=> k === 'aspect' || k === 'res' ? undefined : v));
}
function describeLook(look){
  const L = look.layers, top = L[Math.min(L.length - 1, look.active|0)].st, e = bankList(top.scene)[top.bank|0];
  return L.length > 1 ? `${L.length} layers: ${L.map(l => SCENES[l.st.scene] ? SCENES[l.st.scene].name : '?').join(' + ')}` : `${SCENES[top.scene].name} · ${e ? e.name : 'custom'}`;
}
function layersFromLook(look){
  return look.layers.map(l=>{ const st = sanitizeState(clone(l.st)); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean);
}
// how long one loop of a clip, slot or step lasts
const stepLoopSec = step => Math.max(.5, +(step.look.layers[0] && step.look.layers[0].st.g && step.look.layers[0].st.g.loop) || 12);
// a morph needs both looks to be the same single visualizer (the morph engine blends one state's sliders)
const canMorph = (a, b) => !!a && !!b && a.look.layers.length === 1 && b.look.layers.length === 1 && a.look.layers[0].st.scene === b.look.layers[0].st.scene;
// durations for labels: "3 s", "2.5 s", "1 min 4 s"
const fmtDur = s => s >= 60 ? `${Math.floor(s/60)} min ${Math.round(s % 60)} s` : `${+(+s).toFixed(s < 10 ? 1 : 0)} s`;
// the blend the morph engine uses, at an explicit amount k (0 = from, 1 = to), written into S
function morphBlendInto(from, to, k){
  const lerp = (a, b)=> (+a) + ((+b) - (+a))*k;
  const sim = SCENES[to.scene].sim;   // a simulation's own controls (and the loop) switch halfway: blending them would restart it every frame
  for(const def of SCENES[to.scene].params){
    const id = def[0], kind = sim && sim.keys.includes(id) ? 'switch' : morphKind(def), a = from.p[id], b = to.p[id];
    S.p[id] = kind==='switch' ? (k < .5 ? a : b) : kind==='round' ? Math.round(lerp(a, b)) : lerp(a, b);
  }
  for(const def of GLOBAL){
    const id = def[0], kind = sim && id === 'loop' ? 'switch' : morphKind(def), a = from.g[id], b = to.g[id];
    S.g[id] = kind==='switch' ? (k < .5 ? a : b) : lerp(a, b);
  }
  const N = 8;
  S.pal = {mode:1, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67],
    stops: Array.from({length:N}, (_,i)=>{ const ca = palSample(from.pal, from.g.stopSoft, i/N), cb = palSample(to.pal, to.g.stopSoft, i/N); return rgb2hex(ca.map((v,j)=>v + (cb[j]-v)*k)); })};
  Object.assign(S.bg, {mode: k < .5 ? from.bg.mode : to.bg.mode, c0:mixHex(from.bg.c0, to.bg.c0, k), c1:mixHex(from.bg.c1, to.bg.c1, k),
    shift: lerp(from.bg.shift||0, to.bg.shift||0), cycles: lerp(from.bg.cycles||0, to.bg.cycles||0)});
  const drawn = k < .5 ? from.drawn : to.drawn; if(drawn) S.drawn = drawn; else delete S.drawn;
  if(to.text){ const nt = k < .5 ? from.text : to.text; if(nt && JSON.stringify(S.text) !== JSON.stringify(nt)) S.text = clone(nt); }
}

/* sequence steps, as old sequences, libraries and projects hold them: {name, loops, trans: 'cut' | 'morph' | a crossfade kind, look} */
const stepLoops = step => Math.max(1, Math.min(64, step.loops|0 || 1));
// a stored or imported step made safe: layers whose visualizer is gone are dropped, a step with none left is skipped
function sanitizeStep(o){
  if(!o || typeof o !== 'object' || !o.look || typeof o.look !== 'object' || !Array.isArray(o.look.layers)) return null;
  const layers = o.look.layers.filter(l => l && typeof l === 'object' && l.st && typeof l.st === 'object' && sanitizeState(clone(l.st)));
  if(!layers.length) return null;
  const look = {active: Math.max(0, Math.min(layers.length - 1, o.look.active|0)), layers};
  return {
    name: (typeof o.name === 'string' && o.name.trim() ? o.name.trim() : describeLook(look)).slice(0, 60),
    loops: Math.max(1, Math.min(64, Math.round(+o.loops) || 1)),
    trans: o.trans === 'morph' || XF_IDS.includes(o.trans) ? o.trans : 'cut',
    look,
  };
}
const sanitizeSteps = list => (Array.isArray(list) ? list : []).map(sanitizeStep).filter(Boolean);
