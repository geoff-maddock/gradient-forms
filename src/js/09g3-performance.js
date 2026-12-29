/* ============================================================================
   Recorded performances: what the mouse and the keys did over one loop, kept on
   the layer as a curve per slider (the recorder is 12e3-performance.js). A curve
   holds how far the slider was moved from the look's own value, so the slider
   itself can still be changed afterwards. It runs on the main loop, so exports,
   links, projects and the timeline carry it like any other setting.
   layer.perf: {target: {lo, hi, d}}. Targets are named as in ROUTE_TARGETS ('x',
   'scale', 'p.<slider>'), plus 'g.zoom', 'g.azim', 'g.elev', 'g.posX' and 'g.posY'. d is a list of
   points, four characters each: the loop position and the amount, 0-4095.
   ========================================================================== */
const PERF_RATE = 30, PERF_CELLS = 1800;   // values read per second of the loop, and the most of them
const PERF_JOIN = .6;       // seconds played past the end, to blend the end into the start
const PERF_KEYS = 24, PERF_POINTS = 400;   // the most curves on a layer, and points in a curve
const PERF_TOL = .004;      // how far a curve may stray from what was played, as a share of the slider's range
const PERF_VIEW = ['zoom', 'azim', 'elev', 'posX', 'posY'];
const PERF_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// what a target is: its slider row, and whether its two ends are the same place (an angle). null: it can't be recorded
function perfTarget(key, scene){
  if(typeof key !== 'string' || !Object.hasOwn(SCENES, scene)) return null;
  if(Object.hasOwn(ROUTE_TARGETS, key)) return {d: [key, ...ROUTE_TARGETS[key].slice(0, 4)], wrap: key === 'turn'};
  const id = key.slice(2), sc = SCENES[scene];
  if(key.startsWith('g.')){
    const d = PERF_VIEW.includes(id) && sc.kind !== 'fx' && GLOBAL.find(d => d[0] === id);
    return d && (d[7] === 'all' || d[7] === sc.kind) ? {d, wrap: id === 'azim'} : null;
  }
  if(!key.startsWith('p.') || !mouseIsSlider(scene, id) || sc.sim?.keys.includes(id) || sc.points?.keys.includes(id)) return null;   // those are read once, at the start
  const d = mouseParamDef(scene, id);
  return {d, wrap: id === mouseSpinParam(scene) && d[3] - d[2] >= Math.PI*2 - .05};
}
// a slider at `at`, moved by v
function perfMoved(t, at, v){
  const [, , lo, hi] = t.d, to = at + v;
  return t.wrap ? (to >= lo && to <= hi ? to : mouseWrap(to, lo, hi)) : t.d[6] === I ? mouseNudgeTo(t.d, to) : mouseClamp(to, lo, hi);
}

/* curves: points are [loop position 0..1, amount], in order, the first at 0 and the last at 1 */
const perfPair = n => PERF_ABC[n >> 6] + PERF_ABC[n & 63];
function perfEncode(points){
  let lo = Infinity, hi = -Infinity;
  for(const [, v] of points){ lo = Math.min(lo, v); hi = Math.max(hi, v); }
  lo = +lo.toPrecision(6); hi = +hi.toPrecision(6);
  const at = v => hi > lo ? Math.round(mouseClamp((v - lo)/(hi - lo), 0, 1)*4095) : 0;
  return {lo, hi, d: points.map(([p, v]) => perfPair(Math.round(p*4095)) + perfPair(at(v))).join('')};
}
function perfDecode(c){
  const n = s => PERF_ABC.indexOf(c.d[s])*64 + PERF_ABC.indexOf(c.d[s + 1]), out = [];
  for(let i = 0; i < c.d.length; i += 4) out.push([n(i)/4095, c.lo + n(i + 2)/4095*(c.hi - c.lo)]);
  return out;
}
const perfPoints = new WeakMap();
function perfAt(c, ph){
  let pts = perfPoints.get(c); if(!pts) perfPoints.set(c, pts = perfDecode(c));
  ph = (ph%1 + 1)%1;
  let a = 0, b = pts.length - 1;
  while(b - a > 1){ const m = (a + b) >> 1; if(pts[m][0] <= ph) a = m; else b = m; }
  const [p, v] = pts[a], [q, w] = pts[b];
  return q > p ? v + (w - v)*mouseClamp((ph - p)/(q - p), 0, 1) : w;
}
// stored curves made safe: only sliders this form has, with amounts no larger than their range
function cleanPerf(input, scene){
  if(!input || typeof input !== 'object') return;
  const out = {};
  for(const key of Object.keys(input).slice(0, PERF_KEYS)){
    const t = perfTarget(key, scene), c = input[key]; if(!t || !c || typeof c !== 'object') continue;
    const most = (t.d[3] - t.d[2])*(t.wrap ? 20 : 1.001);   // an angle may have been turned round many times
    if(![c.lo, c.hi].every(v => typeof v === 'number' && Math.abs(v) <= most) || c.lo > c.hi) continue;
    if(typeof c.d !== 'string' || c.d.length < 8 || c.d.length > PERF_POINTS*4 || c.d.length%4 || !/^[\w-]+$/.test(c.d)) continue;
    const pts = perfDecode(c);
    if(pts[0][0] !== 0 || pts.at(-1)[0] !== 1 || pts.some((p, i) => i && p[0] < pts[i - 1][0])) continue;
    out[key] = {lo: c.lo, hi: c.hi, d: c.d};
  }
  return Object.keys(out).length ? out : undefined;
}

/* from what was played to a curve */
// samples: [[progress, amount]] from 0 to 1 + join loops, where 0 is loop position `start`. Returns n + 1 amounts, evenly spaced
// over the loop. What was played past the end fades into the beginning, so the loop closes without a jump
function perfLoop(samples, start, join, n, span = 0){
  let k = 0;
  const at = u => {
    while(k > 0 && samples[k][0] > u) k--;
    while(k < samples.length - 2 && samples[k + 1][0] <= u) k++;
    const [p, v] = samples[k], [q, w] = samples[Math.min(k + 1, samples.length - 1)];
    return q > p ? v + (w - v)*mouseClamp((u - p)/(q - p), 0, 1) : v;
  };
  const turns = span ? Math.round((at(1) - at(0))/span)*span : 0;   // an angle that ends whole turns away is back where it began
  const out = [];
  for(let i = 0; i <= n; i++){
    const u = ((i/n - start)%1 + 1)%1;
    let v = at(u);
    if(u < join){ const e = u/join, w = e*e*(3 - 2*e); v = (at(1 + u) - turns)*(1 - w) + v*w; }
    out.push(v);
  }
  if(!span) out[n] = out[0];
  else for(let i = 1; i <= n; i++) out[i] -= Math.round((out[i] - out[i - 1])/span)*span;   // no jumps by a whole turn between neighbours
  return out;
}
// the fewest points that stay within tol of the values; tol grows until they fit
function perfThin(vals, tol, most = PERF_POINTS){
  const n = vals.length - 1;
  for(;; tol = tol*1.5 || 1e-6){
    const keep = [0, n], todo = [[0, n]];
    while(todo.length && keep.length <= most){
      const [a, b] = todo.pop(); let far = tol, at = -1;
      for(let i = a + 1; i < b; i++){ const e = Math.abs(vals[i] - (vals[a] + (vals[b] - vals[a])*(i - a)/(b - a))); if(e > far){ far = e; at = i; } }
      if(at > 0){ keep.push(at); todo.push([a, at], [at, b]); }
    }
    if(keep.length <= most) return keep.sort((a, b) => a - b).map(i => [i/n, vals[i]]);
  }
}
// one slider's take as a curve, on top of the one it already has (was); null when it hardly moved
function perfCurve(t, samples, {start, join, loop, was}){
  const range = t.d[3] - t.d[2], n = Math.round(mouseClamp(loop*PERF_RATE, 60, PERF_CELLS));
  if(!samples.some(s => Math.abs(s[1]) > range*PERF_TOL)) return null;
  const vals = perfLoop(samples, start, join, n, t.wrap ? range : 0);
  if(was) for(let i = 0; i <= n; i++) vals[i] += i < n ? perfAt(was, i/n) : perfDecode(was).at(-1)[1];
  if(!t.wrap) for(let i = 0; i <= n; i++) vals[i] = mouseClamp(vals[i], -range, range);
  return perfEncode(perfThin(vals, range*PERF_TOL));
}

/* playing it back */
// while a take is being recorded the pointer has its layers to itself; otherwise a recorded slider no longer follows it
const isPointerRoute = r => !!r && !r.bypass && r.source.startsWith('pointer');
const perfPlays = (l, key, live) => !(live && isPointerRoute(l.routes?.[key]));
// the amounts for one group of settings now: 'p.' the form's sliders, 'g.' the view, '' the layer's own. at(id): where one is without it
function perfValues(l, scene, group, ph, live, at){
  let out = null;
  for(const [key, c] of Object.entries(l.perf || {})){
    if((key[1] === '.' ? key.slice(0, 2) : '') !== group || !perfPlays(l, key, live)) continue;
    const t = perfTarget(key, scene); if(!t) continue;
    const id = key.slice(group.length);
    (out ||= {})[id] = perfMoved(t, +at(id), perfAt(c, ph));
  }
  return out;
}
const perfMovesLayer = l => !!l?.perf && Object.keys(l.perf).some(k => k[1] !== '.');
// another visualizer on this layer: what was recorded on the old one's sliders goes, the layer's own moves stay
function perfKeepLayer(l){
  if(!l?.perf) return;
  const keep = Object.entries(l.perf).filter(([k]) => k[1] !== '.');
  if(keep.length) l.perf = Object.fromEntries(keep); else delete l.perf;
}
