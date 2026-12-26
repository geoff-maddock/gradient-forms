/* ============================================================================
   How much each visualizer and starter scene costs to draw (#300), measured by the
   speed test in the View menu (18f-bench.js). The lists mark the medium and heavy ones.
   The marks come from the run saved in this browser, or else from the one committed as
   src/benchmark.json, which build.js puts in place of the string below.
   ========================================================================== */
const BENCH_KEY = 'gradientForms.benchmark.v1', BENCH_LONG = 960;   // the long edge every entry is drawn at
// the median milliseconds a frame may take at that size. 60 frames a second leaves 16.7 ms for everything,
// a full-size screen has about three times the pixels, and a look is often one layer of several
const COSTS = [[2, 'light'], [6, 'medium'], [Infinity, 'heavy']];
const softwareGpu = name => /swiftshader|llvmpipe|software|basic render/i.test(name || '');
const benchTimes = list => {
  const out = {};
  for(const [k, v] of Object.entries(list && typeof list === 'object' ? list : {})) if(v && Number.isFinite(v.median) && v.median >= 0) out[k] = v;
  return out;
};
// a stored or committed run made safe, or null
function cleanBench(o){
  if(!o || o.app !== 'gradient-forms' || o.kind !== 'benchmark' || o.v !== 1) return null;
  return {gpu: String(o.gpu || ''), date: String(o.date || ''), visualizers: benchTimes(o.visualizers), scenes: benchTimes(o.scenes)};
}
let BENCH = null;
{
  let own = null;
  try{ own = cleanBench(JSON.parse(localStorage.getItem(BENCH_KEY) || 'null')); }catch(e){}
  const shipped = cleanBench('@@BENCH@@');
  BENCH = own || (shipped && !softwareGpu(shipped.gpu) ? shipped : null);
}
const costOf = ms => COSTS.find(([limit]) => ms < limit)[1];
// 'light' | 'medium' | 'heavy', or '' when it hasn't been measured
const visCost = id => BENCH && Object.hasOwn(BENCH.visualizers, id) ? costOf(BENCH.visualizers[id].median) : '';
const sceneCost = name => BENCH && Object.hasOwn(BENCH.scenes, name) ? costOf(BENCH.scenes[name].median) : '';
const costTag = c => c === 'medium' || c === 'heavy' ? ` <i class="cost ${c}">${c}</i>` : '';
const costNote = c => c ? ` · ${c} to draw` : '';
