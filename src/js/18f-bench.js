/* ============================================================================
   Benchmark (#300), in Studio tools: draws each visualizer's first preset and each
   starter scene at one size and times the frames. The graphics card's own timer is
   used where the browser offers it; otherwise each frame is timed until a pixel can be
   read back, which is less exact. Shader compiling is timed apart from drawing. The
   look, its size and playback are put back afterwards.
   ========================================================================== */
const BENCH_WARM = 2, BENCH_FRAMES = 12, BENCH_CAP = 4000;   // frames drawn first and not counted, frames timed, and the most ms spent timing one entry
const benchFrame = () => new Promise(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); r(); }); });   // the timeout keeps a hidden tab going
// the median and the 95th percentile (nearest rank)
function benchStats(ms){
  const s = ms.slice().sort((a, b) => a - b), at = q => s[Math.max(0, Math.ceil(q*s.length) - 1)];
  const r = v => Math.round(v*100)/100;
  return {median: r(s.length % 2 ? s[s.length >> 1] : (s[s.length/2 - 1] + s[s.length/2])/2), p95: r(at(.95)), frames: s.length};
}
function benchInfo(){
  const d = gl.getExtension('WEBGL_debug_renderer_info');
  return {browser: navigator.userAgent, gpu: String((d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown'), pixelRatio: window.devicePixelRatio || 1};
}
// compile a visualizer's program again and time it (the browser may still have its own copy cached)
async function benchCompile(id, job){
  if(progCache[id]){ gl.deleteProgram(progCache[id].pr); if(progCache[id].pts?.pr) gl.deleteProgram(progCache[id].pts.pr); delete progCache[id]; }
  delete progFailed[id];
  const t = performance.now();
  while(!progCache[id] && !progFailed[id]){
    if(job.cancel || !glReady() || performance.now() - t > 120000) return null;
    startsThisFrame = 0; programState(id); pollPrograms();
    if(!progCache[id] && !progFailed[id]) await new Promise(r => setTimeout(r, 4));
  }
  return Math.round(performance.now() - t);
}
// time one stack of layers; null when it was cancelled
async function benchDraw(L, aspect, timer, job){
  const px = new Uint8Array(4), ms = [], t0 = performance.now();
  canvas.width = Math.round(BENCH_LONG*Math.min(1, aspect)); canvas.height = Math.round(BENCH_LONG/Math.max(1, aspect));
  for(const l of L) l.st.aspect = aspect;
  for(let i = 0; i < BENCH_WARM + BENCH_FRAMES; i++){
    if(job.cancel || !glReady()) return null;
    const keep = {LAYERS, ACTIVE, S}, start = performance.now();
    const q = timer ? gl.createQuery() : null;
    LAYERS = L; ACTIVE = L.length - 1; S = L[ACTIVE].st;
    if(q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
    try{ drawStack((.1 + i/60) % 1, i/60); }
    finally{ if(q) gl.endQuery(timer.TIME_ELAPSED_EXT); ({LAYERS, ACTIVE, S} = keep); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    let took = null;
    if(q){
      gl.flush();
      const wait = performance.now();
      do{ await benchFrame(); } while(glReady() && !job.cancel && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && performance.now() - wait < 20000);
      const ready = glReady() && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
      if(ready && !gl.getParameter(timer.GPU_DISJOINT_EXT)) took = gl.getQueryParameter(q, gl.QUERY_RESULT)/1e6;   // disjoint: the clock was disturbed, so skip the frame
      if(glReady()) gl.deleteQuery(q);
    } else {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      took = performance.now() - start;
      await benchFrame();
    }
    if(i >= BENCH_WARM && took !== null) ms.push(took);
    if(ms.length >= 3 && performance.now() - t0 > BENCH_CAP) break;
  }
  if(!ms.length) throw new Error('no frame could be timed');
  return benchStats(ms);
}
/* Run it. what: 'all' | 'visualizers' | 'scenes', or {visualizers: [ids], scenes: [names]}; say(fraction, text) reports
   progress; set job.cancel to stop, which keeps what was measured. */
async function runBenchmark(what, say, job){
  if(recording || !glReady()) throw new Error('The graphics context is busy. Try again in a moment.');
  const vis = Array.isArray(what?.visualizers) ? what.visualizers : what === 'scenes' ? [] : PICK_ORDER();
  const scn = Array.isArray(what?.scenes) ? SCENE_DEFS.filter(d => what.scenes.includes(d.name)) : what === 'visualizers' ? [] : SCENE_DEFS;
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const out = {app: 'gradient-forms', kind: 'benchmark', v: 1, date: new Date().toISOString(), ...benchInfo(), method: timer ? 'gpu timer' : 'pixel read-back (less exact)',
    size: BENCH_LONG, complete: false, visualizers: {}, scenes: {}, failed: []};
  const total = vis.length + scn.length, size = [canvas.width, canvas.height], keepGrain = grainOverride; let n = 0;
  job.bench = true;   // layers are drawn at the sizes playback uses (09-layers.js)
  recording = job;   // holds the app's own drawing and automatic resolution, as an export does
  grainOverride = null;
  const one = async (kind, name, label, build, aspect) => {
    say(n/total, `${label} · ${n + 1} of ${total}`);
    let L = [];
    try{
      L = build();
      const ids = [...new Set(L.map(l => l.st.scene))]; let compile;
      if(kind === 'visualizers') compile = await benchCompile(name, job);
      if(!job.cancel) await waitForPrograms(ids);
      const bad = ids.find(id => progFailed[id]);
      if(bad) throw new Error((bad === name ? '' : SCENES[bad].name + ': ') + progFailed[bad].split('\n')[0]);
      const r = job.cancel ? null : await benchDraw(L, aspect, timer, job);
      if(r) out[kind][name] = compile === undefined ? r : {...r, compile};
    }catch(e){ out.failed.push({name: label, error: String(e.message || e)}); }
    finally{ if(glReady()) freeSceneBuild(L); }
    n++;
  };
  try{
    for(const id of vis){
      if(job.cancel || !glReady()) break;
      // an effect goes over a plain layer, as it can't be drawn alone; its time includes that layer
      const layer = v => layerFromDef({vis: v, preset: 0, blend: 0, key: 0});
      await one('visualizers', id, SCENES[id].name, () => isFx(id) ? [layer('gradField'), layer(id)] : [layer(id)], 1);
    }
    for(const d of scn){
      if(job.cancel || !glReady()) break;
      await one('scenes', d.name, d.name, () => sceneLayers(d), d.aspect || .5625);
    }
  }finally{
    recording = null; grainOverride = keepGrain;
    [canvas.width, canvas.height] = size; frameTimes.length = 0; resetFeedback(); resize();
  }
  if(!job.cancel) say(1, '');
  if(!glReady()) out.failed.push({name: 'Graphics context', error: 'lost during the run'});
  out.complete = !job.cancel && glReady();
  return out;
}
function openBenchmark(){
  if(recording || !expEl.hidden) return;
  const d = document.createElement('dialog'), was = playing;
  d.className = 'timingDialog benchDialog';
  d.innerHTML = `<h2>Benchmark</h2>
    <p>Times each visualizer's first preset and each starter scene at ${BENCH_LONG} pixels. Leave this tab in front while it runs. Your look comes back afterwards, and the lists then mark what is medium or heavy on this computer.</p>
    <label>Measure <select><option value="all">Everything</option><option value="visualizers">Visualizers and effects</option><option value="scenes">Starter scenes</option></select></label>
    <div class="prog" hidden><div></div></div><div class="hint" role="status"></div><div class="benchRows"></div>
    <div class="btns end"><button class="benchSave" hidden>Save results</button><button class="benchClear" ${localStorage.getItem(BENCH_KEY) ? '' : 'hidden'}>Clear my marks</button><button class="benchClose">Close</button><button class="benchGo primary">Start</button></div>`;
  const q = s => d.querySelector(s), go = q('.benchGo'), close = q('.benchClose'), bar = q('.prog'), status = q('.hint');
  let job = null, result = null;
  const relist = () => { buildPresetList(); buildPanel(); };
  setPlaying(false);
  go.onclick = async () => {
    job = {cancel: false, bench: true}; go.disabled = q('select').disabled = true; close.textContent = 'Stop'; bar.hidden = false;
    try{
      result = await runBenchmark(q('select').value, (f, m) => { bar.firstElementChild.style.width = (100*f).toFixed(1) + '%'; status.textContent = m; }, job);
      const times = Object.entries(result.visualizers).map(([k, r]) => [SCENES[k].name, r]).concat(Object.entries(result.scenes)).sort((a, b) => b[1].median - a[1].median);
      status.textContent = `${result.complete ? 'Done' : 'Stopped'}: ${times.length} measured with ${result.method} on ${result.gpu}.`;
      const row = ([name, r]) => `<tr><td>${esc(name)}</td><td>${r.median} ms</td><td>${r.p95} ms</td><td>${costOf(r.median)}</td></tr>`;
      q('.benchRows').innerHTML = (result.failed.length ? `<p class="warn">Failed: ${result.failed.map(f => `${esc(f.name)} (${esc(f.error)})`).join('; ')}</p>` : '') +
        (times.length ? `<table><caption>Slowest</caption><tr><th>Name</th><th>Median</th><th>95%</th><th>Cost</th></tr>${times.slice(0, 12).map(row).join('')}</table>` : '');
      q('.benchSave').hidden = !times.length;
      if(times.length){
        // a run of part of the lists keeps the marks of the other part
        const old = cleanBench(JSON.parse(localStorage.getItem(BENCH_KEY) || 'null')), keep = old && old.gpu === result.gpu ? old : null;
        const own = {...result, visualizers: {...keep?.visualizers, ...result.visualizers}, scenes: {...keep?.scenes, ...result.scenes}};
        BENCH = cleanBench(own);
        try{ localStorage.setItem(BENCH_KEY, JSON.stringify(own)); q('.benchClear').hidden = false; }catch(e){ storageWarning(); }
        relist();
      }
    }catch(e){ status.textContent = 'The benchmark stopped: ' + (e.message || e); }
    job = null; go.disabled = q('select').disabled = false; close.disabled = false; close.textContent = 'Close';
  };
  close.onclick = () => { if(job){ job.cancel = true; close.disabled = true; status.textContent = 'Stopping…'; } else d.close(); };
  d.oncancel = e => { if(job){ e.preventDefault(); close.onclick(); } };
  d.onkeydown = e => e.stopPropagation();   // the app's own shortcuts stay out of it
  q('.benchSave').onclick = async () => {
    const r = await saveFile('gradient-forms-benchmark.json', new Blob([JSON.stringify(result, null, 1) + '\n'], {type: 'application/json'}));
    status.textContent = r === 'saved' ? 'Saved gradient-forms-benchmark.json.' : r === 'declined' ? 'Save cancelled.' : 'The results could not be saved.';
  };
  q('.benchClear').onclick = () => { localStorage.removeItem(BENCH_KEY); BENCH = null; q('.benchClear').hidden = true; relist(); status.textContent = 'Your marks are cleared. Any that ship with the app come back on reload.'; };
  d.onclose = () => { d.remove(); setPlaying(was); };
  document.body.appendChild(d); d.showModal();
}
