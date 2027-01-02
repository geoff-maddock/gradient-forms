/* ============================================================================
   Export: MP4 / WebM via WebCodecs (frame-exact, offline), animated GIF, PNG
   frames and HAP for VJ apps (16b-hap.js)
   ========================================================================== */
/* @inline lib/gif-encoder.js */
/* @inline lib/zip-writer.js */
// muxers ship inside the page (see build.js); the CDN is only a fallback for browsers without DecompressionStream
const MUXERS = {
  mp4:  {vendor:'mp4-muxer',  url:'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.js',   global:'Mp4Muxer'},
  webm: {vendor:'webm-muxer', url:'https://cdn.jsdelivr.net/npm/webm-muxer@5.1.4/build/webm-muxer.js', global:'WebMMuxer'},
};
// unpack a bundled library (deflate-raw + base64 in <script id="vendor-NAME">) and run it once
const vendorLoads = {};
function loadVendor(name){
  return vendorLoads[name] || (vendorLoads[name] = (async ()=>{
    const el = document.getElementById('vendor-' + name);
    if(!el || typeof DecompressionStream !== 'function') throw new Error('bundled ' + name + ' unavailable');
    const bytes = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0));
    const code = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    const s = document.createElement('script'); s.textContent = code; document.head.appendChild(s);
  })().catch(e=>{ delete vendorLoads[name]; throw e; }));
}
async function loadMuxer(fmt){
  const m = MUXERS[fmt];
  if(window[m.global]) return window[m.global];
  try{ await loadVendor(m.vendor); }catch(e){ await loadScript(m.url); }   // offline-first, network as a fallback
  return window[m.global];
}
const scriptLoads = {};
function loadScript(src){
  if(!scriptLoads[src]) scriptLoads[src] = new Promise((res, rej)=>{
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = ()=>{ delete scriptLoads[src]; rej(new Error('Could not load the video muxer. Check the network connection and try again.')); };
    document.head.appendChild(s);
  });
  return scriptLoads[src];
}
const hasWebCodecs = typeof window.VideoEncoder === 'function' && typeof window.VideoFrame === 'function';
const EXP = { format:'mp4', long:1920, fps:30, speed:1, gifSpeed:2, repeats:1, mbps:16, gifLong:360, gifFps:12, dither:'ordered', palette:'global', hapAlpha:'auto', aa:1, blur:0, fx:true };   // anti-aliasing / motion blur are opt-in: each multiplies render time
const expEl = document.getElementById('exp');
const yieldUI = ()=>new Promise(r=>setTimeout(r, 0));
const even = v => Math.max(2, Math.round(v/2)*2);
const sideOf = v => EXP.format==='hap' ? Math.max(4, Math.round(v/4)*4) : even(v);   // HAP pictures are made of 4×4 blocks

function exportSize(){
  const long = EXP.format==='gif' ? EXP.gifLong : EXP.long, ar = S.aspect;
  return ar <= 1 ? {w: sideOf(long*ar), h: sideOf(long)} : {w: sideOf(long), h: sideOf(long/ar)};
}
function exportPlan(){
  const fps = EXP.format==='gif' ? EXP.gifFps : EXP.fps;
  const loopSec = masterLoop() / (EXP.format==='gif' ? EXP.gifSpeed : EXP.speed);
  const perLoop = Math.max(2, Math.round(loopSec*fps));
  const repeats = EXP.format==='hap' || EXP.format==='gif' || EXP.format==='png' ? 1 : EXP.repeats;   // a frame sequence or a VJ clip is one loop; the app it goes to repeats it
  // samples / shutter / frame drive renderFrame(): anti-aliasing and motion blur; phaseAt maps a frame to a loop phase
  const base = {fps, perLoop, total: perLoop*repeats, seconds: perLoop*repeats/fps, samples: EXP.aa, shutter: EXP.blur, frame: 1/perLoop, phaseAt: i => (i % perLoop)/perLoop, first: 0, ...exportSize()};   // first: where frame 0 falls in the whole piece, when only a part is exported
  const speed = EXP.format==='gif' ? EXP.gifSpeed : EXP.speed;
  if(EXP.timeline && TL.clips.length){
    const part = EXP.tlPart === 'marks' || EXP.tlPart === 'clip' ? tlRange(EXP.tlPart) : null;
    return Object.assign(base, part ? timelinePart(fps, speed, part) : timelinePlan(fps, speed), {part});
  }
  return base;
}
const gifBytesPerPx = {ordered:.5, diffuse:.55, none:.32};
const pngBytesPerPx = {alpha:.35, opaque:1.2};   // guesses (shapes on transparency compress well, full-frame gradients don't); refined after each export  // starting guesses (two real ordered exports: .49 and .53), refined after each GIF export
const hapBytesPerPx = {alpha:.15, opaque:.2};   // guesses too: from .1 for a few shapes to .6 for a busy picture
function fmtBytes(b){ return b > 1e6 ? (b/1e6).toFixed(b>1e8?0:1)+' MB' : Math.round(b/1e3)+' KB'; }

function buildExportDialog(){
  const plan = exportPlan(), gif = EXP.format==='gif', png = EXP.format==='png', hap = EXP.format==='hap', kind = hap && hapKind(plan);
  const cur = gif ? EXP.gifLong : EXP.long;   // the current size is always listed, so the menu shows what will be exported
  const sizes = [...new Set((gif ? [240,320,360,400,480,540,640,720,800] : [480,720,960,1280,1350,1440,1920,2160,2560,3840]).concat(cur))].sort((a, b)=>a - b);
  const sizeOpts = sizes.map(L=>{ const s = S.aspect<=1 ? {w:sideOf(L*S.aspect),h:sideOf(L)} : {w:sideOf(L),h:sideOf(L/S.aspect)}; return `<option value="${L}" ${L===(gif?EXP.gifLong:EXP.long)?'selected':''}>${s.w} × ${s.h}</option>`; }).join('');
  const fpsList = gif ? [10,12,15,20,25,30] : [24,25,30,50,60];
  const estBytes = gif ? plan.w*plan.h*plan.total*gifBytesPerPx[EXP.dither] : png ? plan.w*plan.h*plan.total*pngBytesPerPx[alphaExport().on ? 'alpha' : 'opaque'] : hap ? plan.w*plan.h*plan.total*hapBytesPerPx[kind === 'opaque' ? 'opaque' : 'alpha'] : EXP.mbps*1e6/8*plan.seconds;
  const est = `≈ ${fmtBytes(estBytes)}${gif || png || hap ? ' (estimate)' : ''}`;
  const alpha = png ? alphaExport() : null;
  const noCodecs = !hasWebCodecs && !gif && !png && !hap;
  expEl.querySelector('.body').innerHTML = `
    <div class="seg" id="fmtSeg">
      <button data-f="mp4">MP4 · H.264</button><button data-f="webm">WebM · VP9</button><button data-f="gif">Animated GIF</button><button data-f="png" title="One PNG per frame, with transparency, in a .zip">PNG sequence</button><button data-f="hap" title="For Resolume and other VJ apps: big files that play smoothly, with transparency">HAP</button>
    </div>
    <div class="erow"><label for="eSeq">Source</label><select id="eSeq">
      <option value="look">Current look</option>
      ${TL.clips.length ? `<option value="timeline" ${plan.timeline?'selected':''}>Timeline · ${TL.clips.length} clips</option>` : ''}
    </select></div>
    ${plan.timeline ? `<div class="erow"><label for="ePart">Part</label><select id="ePart">
      <option value="all">Whole timeline</option>
      ${['marks', 'clip'].map(p => { const r = tlRange(p), name = p === 'marks' ? 'In to out' : 'Selected clip'; return `<option value="${p}" ${r ? '' : 'disabled'} ${r && EXP.tlPart === p ? 'selected' : ''}>${name}${r ? ` · ${tlFmt(r.from)}–${tlFmt(r.to)}` : p === 'marks' ? ' (set In or Out in the timeline)' : ' (none selected)'}</option>`; }).join('')}
    </select></div>` : ''}
    ${soundRows(plan)}
    <div class="hint">${soundNote()} ${SETTINGS.reduceFlash?'Preview flash reduction is off in exports.':''}</div>
    <div class="hint warn fontGaps" id="eFonts" role="status" hidden></div>
    <div class="erow"><label for="eSize">Size</label><select id="eSize">${sizeOpts}</select></div>
    <div class="erow"><label for="eFps">Frame rate</label><select id="eFps">${fpsList.map(f=>`<option ${f===plan.fps?'selected':''}>${f}</option>`).join('')}</select></div>
    <div class="erow"><label for="eAA">Anti-aliasing</label><select id="eAA">${AA_CHOICES.map(([v, t])=>`<option value="${v}" ${v===EXP.aa?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="erow"><label for="eBlur">Motion blur</label><select id="eBlur">${BLUR_CHOICES.map(([v, t])=>`<option value="${v}" ${v===EXP.blur?'selected':''}>${t}</option>`).join('')}</select></div>
    <div class="erow"><label for="eSpeed">Playback speed</label><select id="eSpeed">${[.5,.75,1,1.5,2,3,4,6].map(v=>`<option value="${v}" ${v===(gif?EXP.gifSpeed:EXP.speed)?'selected':''}>${v}×</option>`).join('')}</select></div>
    ${rackUsed().length ? `<div class="erow"><label for="eFx">Output effects</label><span><input type="checkbox" id="eFx" ${EXP.fx ? 'checked' : ''}> ${esc(rackUsed().map(rackName).join(', '))}</span></div>` : ''}
    ${gif ? `
    <div class="erow"><label for="eDither">Dithering</label><select id="eDither">
      <option value="ordered">Ordered (steady between frames)</option><option value="diffuse">Error diffusion (finer, can shimmer)</option><option value="none">None (smallest, banded)</option></select></div>
    <div class="erow"><label for="ePal">Palette</label><select id="ePal">
      <option value="global">One palette for the loop</option><option value="local">Per frame (best colour, larger)</option></select></div>`
    : png ? '' : hap ? `
    <div class="erow"><label for="eHap">Transparency</label><select id="eHap">${HAP_ALPHA.map(([v, t])=>`<option value="${v}" ${v===EXP.hapAlpha?'selected':''}>${t}</option>`).join('')}</select></div>` : `
    <div class="erow"><label for="eRep">Repeat loop</label><select id="eRep">${[1,2,3,4,6,8].map(v=>`<option ${v===EXP.repeats?'selected':''}>${v}</option>`).join('')}</select></div>
    <div class="erow"><label for="eBit">Bitrate</label><select id="eBit">${[4,8,16,24,40,60].map(v=>`<option value="${v}" ${v===EXP.mbps?'selected':''}>${v} Mbps</option>`).join('')}</select></div>`}
    <div class="hint">${plan.total} frames · ${plan.seconds.toFixed(2)} s${gif?' · loops forever':''} · ${est}.
      ${gif ? 'GIFs are limited to 256 colours and are exported without grain.' : png ? `Numbered PNGs without grain. ${plan.timeline ? 'Transparency depends on each clip.' : alpha.text}` : hap ? hapNote(plan) : 'Rendered frame by frame, so the file is smooth even when the preview is not.'}
      ${samplesFor(EXP.aa, EXP.blur) > 1 ? `Each frame is rendered ${samplesFor(EXP.aa, EXP.blur)} times${EXP.blur && EXP.aa < BLUR_MIN_SAMPLES ? ' (motion blur needs at least ' + BLUR_MIN_SAMPLES + ')' : ''}, so exporting takes about that much longer.` : ''}</div>
    ${gif && estBytes > 25e6 ? '<div class="hint warn">That is a large GIF. A smaller size, lower frame rate or faster playback speed will shrink it a lot.</div>' : ''}
    ${png && estBytes > 1.5e9 ? '<div class="hint warn">That is a very large zip, held in memory until it is saved. A smaller size, lower frame rate or faster playback speed will shrink it.</div>' : ''}
    ${hap && estBytes > 1.5e9 ? '<div class="hint warn">That is a very large file, held by the browser until it is saved. A smaller size, lower frame rate or faster playback speed will shrink it.</div>' : ''}
    ${noCodecs ? `<div class="hint warn">This browser has no WebCodecs, so ${EXP.format==='mp4'?'MP4 export is unavailable. WebM falls back to real-time recording.':'WebM is recorded in real time and may stutter on heavy scenes.'}</div>` : ''}
    <div class="prog" hidden><div></div></div><div class="hint" id="eStatus"></div>
    <div class="btns end"><button id="eCancel">Close</button><button id="eGo" class="primary" ${noCodecs&&EXP.format==='mp4'?'disabled':''}>Export ${png ? 'PNG sequence' : hap ? 'HAP' : EXP.format.toUpperCase()}</button></div>`;
  const q = s=>expEl.querySelector(s);
  expEl.querySelectorAll('#fmtSeg button').forEach(b=>{ b.classList.toggle('on', b.dataset.f===EXP.format); b.onclick=()=>{ if(exportJob) return; EXP.format=b.dataset.f; buildExportDialog(); }; });
  wireSoundRows(q);
  q('#eSize').onchange = e=>{ if(gif) EXP.gifLong=+e.target.value; else EXP.long=+e.target.value; buildExportDialog(); };
  q('#eFps').onchange = e=>{ if(gif) EXP.gifFps=+e.target.value; else EXP.fps=+e.target.value; buildExportDialog(); };
  if(q('#eSeq')) q('#eSeq').onchange = e=>{ EXP.timeline = e.target.value === 'timeline'; buildExportDialog(); };
  if(q('#ePart')) q('#ePart').onchange = e=>{ EXP.tlPart = e.target.value; buildExportDialog(); };
  if(q('#eFx')) q('#eFx').onchange = e=>{ EXP.fx = e.target.checked; buildExportDialog(); };
  q('#eAA').onchange = e=>{ EXP.aa = +e.target.value; buildExportDialog(); };
  q('#eBlur').onchange = e=>{ EXP.blur = +e.target.value; buildExportDialog(); };
  q('#eSpeed').onchange = e=>{ if(gif) EXP.gifSpeed=+e.target.value; else EXP.speed=+e.target.value; buildExportDialog(); };
  if(gif){ q('#eDither').value=EXP.dither; q('#ePal').value=EXP.palette;
    q('#eDither').onchange=e=>{EXP.dither=e.target.value; buildExportDialog();}; q('#ePal').onchange=e=>{EXP.palette=e.target.value; buildExportDialog();}; }
  else if(hap) q('#eHap').onchange = e=>{ EXP.hapAlpha = e.target.value; buildExportDialog(); };
  else if(!png){ q('#eRep').onchange=e=>{EXP.repeats=+e.target.value; buildExportDialog();}; q('#eBit').onchange=e=>{EXP.mbps=+e.target.value; buildExportDialog();}; }
  if(q('#eRep') && plan.timeline) q('#eRep').parentElement.hidden = true;
  showExportFonts(plan);
  q('#eGo').onclick = startExport;
  q('#eCancel').onclick = ()=>{ if(exportJob){ exportJob.cancel = true; } else closeExport(); };
}
// fonts the export would have to do without, and the closest one that is inside the page
let exportFontsAt = 0;
async function showExportFonts(plan, found){
  const at = ++exportFontsAt, {needs, swap} = fontNeeds(plan), gaps = found || await checkFonts(needs, FONT_WAIT_MS), el = expEl.querySelector('#eFonts');
  if(at !== exportFontsAt || exportJob || expEl.hidden || !el) return;
  fontsTold = gapKey(gaps);
  el.hidden = !gaps.length; el.innerHTML = gaps.map(g => gapHtml(g, swap.has(g.fam))).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = ()=>{ if(exportJob) return; swapFont(b.dataset.from, b.dataset.to, plan); buildExportDialog(); });
}
function buildExportEstimate(){ /* status text survives; estimate recomputed on next rebuild */ }
let exportFocus, resumeAfterExport;
function openExport(){
  studioEl("studioDrawer")?.remove();
  if(!expEl.hidden) return;
  if(stageCapture!==null || stageReplay){ alertBox('Stop recording or replaying the Stage take before export.'); return; }
  if(stagePending>=0){ stagePending=-1; stageShow(); }
  if(overviewOn) setOverview(false);
  perfStop();
  flushPendingSave();
  exportFocus = document.activeElement;
  resumeAfterExport = playing;
  setPlaying(false);
  EXP.timeline = !!tlPlay;
  EXP.tlPart = tlRange('marks') ? 'marks' : 'all';   // markers are there to be exported
  buildExportDialog();
  expEl.hidden = false;
  modalFocus(expEl, true);
  expEl.querySelector('#eSeq').focus();
}
function closeExport(){
  if(exportJob) return;
  expEl.hidden = true;
  scheduleProject();
  modalFocus(expEl, false);
  setPlaying(resumeAfterExport);
  exportFocus?.focus();
}
function modalFocus(dialog, open){
  for(let el = dialog; el && el.id !== 'app'; el = el.parentElement){
    for(const sibling of el.parentElement.children) if(sibling !== el) sibling.inert = open;
  }
}

let exportJob = null;
// " · about 2 min left", once a few frames give a stable rate
function timeLeft(t0, done, total){
  const el = (performance.now() - t0)/1000;
  if(done < 3 || el < 2) return '';
  const s = el/done*(total - done);
  return ' · about ' + (s < 60 ? Math.max(1, Math.round(s)) + ' s' : s < 3600 ? Math.round(s/60) + ' min' : (s/3600).toFixed(1) + ' h') + ' left';
}
function setProgress(f, msg){
  const bar = expEl.querySelector('.prog'); bar.hidden = false; bar.firstElementChild.style.width = (100*f).toFixed(1)+'%';
  if(msg !== undefined) expEl.querySelector('#eStatus').textContent = msg;
}
async function startExport(){
  if(exportJob) return;
  if(!glReady()){ setProgress(0, gl ? 'The graphics context is being restored; export again in a moment.' : 'WebGL2 is not available in this browser, so nothing can be exported.'); return; }
  const plan = exportPlan(), fmt = EXP.format, kind = fmt === 'hap' ? hapKind(plan) : '';
  if(fmt==='mp4' && !hasWebCodecs) return;
  const saved = {LAYERS, ACTIVE, S, TL, tlPlay, TL_OVER, TL_BLANK, TL_FADE, xfade, SOLO, moGain, moFade};
  const isolated = tlLook(lookOfNow());
  if(plan.timeline){ TL = clone(TL); tlPlay = {cur:null,out:null}; }
  LAYERS = isolated.layers; S = isolated.s; ACTIVE = isolated.active;
  SOLO = null;
  TL_OVER = []; TL_BLANK = false; TL_FADE = 1;
  exportJob = {cancel:false, alpha: fmt === 'png' || (fmt === 'hap' && kind !== 'opaque')}; recording = exportJob; finishMotionFade();
  cancelXfade();   // timeline sampling supplies its own transitions
  const go = expEl.querySelector('#eGo'), cancel = expEl.querySelector('#eCancel');
  go.disabled = true; cancel.textContent = 'Cancel';
  expEl.querySelectorAll('select, input, #fmtSeg button, #eAtNow, #eFonts button').forEach(el=>el.disabled = true);
  const sw = canvas.width, sh = canvas.height, savedPhase = phase;

  const t0 = performance.now();
  let blob = null, err = null, gaps = null;
  try{
    const need = (plan.scenes || scenesInUse()).concat(rackScenes());
    if(need.some(id => !progCache[id] && !progFailed[id])){ setProgress(0, 'Compiling shaders…'); await waitForPrograms(need); }
    if(exportJob.cancel) throw new Error('Cancelled');
    const failed = need.find(id => !progCache[id]);
    if(failed) throw new Error((SCENES[progScene(failed)]?.name || failed) + ' · ' + (progFailed[failed] || 'Shader unavailable'));
    const {needs} = fontNeeds(plan);
    if(needs.size){
      setProgress(0, 'Loading fonts…');
      const missing = await checkFonts(needs, FONT_WAIT_MS);
      if(exportJob.cancel) throw new Error('Cancelled');
      if(missing.length && gapKey(missing) !== fontsTold){ gaps = missing; throw new Error('Missing fonts'); }
      holdFonts(missing.filter(g => g.late).map(g => g.fam));
    }
    await videosReady(plan);   // the video files in it (11b-video.js)
    if(flyerActive()) await flyerImagesOrTimeout(4000);   // ...and its logos and photos
    if(exportJob.cancel) throw new Error('Cancelled');
    if(flyerActive()){
      const missing = ['art', ...Array.from({length:4},(_,i)=>['photo'+i,'logo'+i]).flat()].filter(k=>flyerImageUrl(k) && !flyerImg(flyerImageUrl(k)));
      if(missing.length) throw new Error('Missing flyer images · '+missing.join(', '));
    }
    await prepareAudio(plan, fmt);
    if(exportJob.cancel) throw new Error('Cancelled');
    canvas.width = plan.w; canvas.height = plan.h;
    if(fmt==='gif'){ grainOverride = 0; blob = await encodeGif(plan); }
    else if(fmt==='png'){ grainOverride = 0; blob = await encodePngSequence(plan); }   // grain would speckle the transparent areas
    else if(fmt==='hap'){ grainOverride = 0; blob = await encodeHap(plan, kind); }
    else if(hasWebCodecs) blob = await encodeVideo(plan, fmt);
    else blob = await recordRealtime(plan);
  }catch(e){ err = e; }
  grainOverride = null;
  canvas.width = sw; canvas.height = sh; phase = savedPhase;
  ({LAYERS, ACTIVE, S, TL, tlPlay, TL_OVER, TL_BLANK, TL_FADE, xfade, SOLO, moGain, moFade} = saved);
  const cancelled = exportJob.cancel, lost = !!exportJob.lost;
  exportJob = null; recording = null; AUDIO.specDirty = true;
  holdFonts([]);
  resize();
  if(cancelled) err = null;
  if(lost){ setProgress(0, 'Export stopped: the graphics context was lost (a GPU reset or not enough graphics memory). Export again once the picture is back; a smaller size or fewer anti-aliasing samples uses less memory.'); }
  else if(gaps){
    setProgress(0, 'Not exported yet: a font is missing. Choose another above, or export again to go ahead without it.');
    showExportFonts(plan, gaps);
  }
  else if(err){ setProgress(0, 'Export failed: ' + (err.message || err)); }
  else if(cancelled || !blob){ setProgress(0, 'Export cancelled.'); }
  else {
    const secs = ((performance.now()-t0)/1000).toFixed(1);
    setProgress(1, `Done: ${fmtBytes(blob.size)} in ${secs} s. Saving…`);
    const name = `${plan.timeline ? 'timeline' + (plan.part ? `-${plan.part.from}-${plan.part.to}s` : '') : fileBase()}-${plan.w}x${plan.h}-${plan.fps}fps${fmt === 'png' ? '-png.zip' : fmt === 'hap' ? '-hap.mov' : '.' + fmt}`;
    const res = await saveFile(name, blob).catch(()=> 'error');
    if(fmt==='gif') gifBytesPerPx[EXP.dither] = blob.size/(plan.w*plan.h*plan.total);
    if(fmt==='png') pngBytesPerPx[alphaExport().on ? 'alpha' : 'opaque'] = blob.size/(plan.w*plan.h*plan.total);
    if(fmt==='hap') hapBytesPerPx[kind === 'opaque' ? 'opaque' : 'alpha'] = blob.size/(plan.w*plan.h*plan.total);
    expEl.querySelector('#eStatus').textContent = res==='saved' ? `Saved ${name} · ${fmtBytes(blob.size)} · rendered in ${secs} s.`
      : res==='declined' ? `Rendered ${fmtBytes(blob.size)} in ${secs} s, but the save was cancelled. Export again to save it.`
      : `Rendered ${fmtBytes(blob.size)}, but it could not be saved.`;
    buildExportEstimate();
  }
  go.disabled = fmt==='mp4' && !hasWebCodecs; cancel.textContent = 'Close';
  expEl.querySelectorAll('select, input, #fmtSeg button, #eAtNow, #eFonts button').forEach(el=>el.disabled = false);
}

// Trails need history: start them afresh, then render the end of the loop first, so frame 1 already
// has the trails it would have had coming round from the last frame (a whole timeline just starts afresh)
async function warmFeedback(plan){
  resetFeedback(); LOOK_CUT.at = -1e9;   // the last look change in the live view is not part of the film
  if(plan.first > 0 && plan.scenes.concat(rackScenes()).some(id => SCENES[id] && SCENES[id].feedback)){   // a part: draw what comes just before it
    const n = Math.min(plan.first, Math.ceil(plan.fps*WARM_SECONDS));
    for(let k = n; k >= 1; k--){
      if(exportJob.cancel) return;
      if(k % 4 === 0){ setProgress(0, 'Preparing trails… '+(n-k)+' / '+n); await yieldUI(); }
      await exportFrame(plan, -k, (plan.first - k)/plan.fps);
    }
    return;
  }
  if(plan.timeline || !(layered() ? LAYERS.filter(l => layerOn(l)).map(l => l.st.scene) : []).concat(rackScenes()).some(id => SCENES[id] && SCENES[id].feedback)) return;
  const n = Math.min(plan.perLoop, Math.ceil(plan.fps*WARM_SECONDS));
  for(let k = n; k >= 1; k--){
    if(exportJob.cancel) return;
    if(k % 4 === 0){ setProgress(0, 'Preparing trails… '+(n-k)+' / '+n); await yieldUI(); }
    await exportFrame(plan, plan.perLoop - k, -k/plan.fps);
  }
}
// webm-muxer gives a file the length at which its last frame starts, so a looping player cuts that frame off.
// Write the real length over it: the Duration element (0x4489, an 8-byte float) sits in the header.
function setWebmLength(buffer, ms){
  const b = new Uint8Array(buffer), end = Math.min(b.length - 11, 4096);
  for(let i = 0; i < end; i++) if(b[i] === 0x44 && b[i + 1] === 0x89 && b[i + 2] === 0x88){
    const v = new DataView(buffer, i + 3, 8); v.setFloat64(0, Math.max(ms, v.getFloat64(0))); return true;
  }
  return false;
}
/* The canvas as a video frame. Safari's page crashes when its H.264 encoder is given a frame taken straight from a
   canvas, so there the pixels are read back into memory first (copy: its two buffers), turned the right way up. */
const APPLE_BROWSER = /^Apple/.test(navigator.vendor || '');
function videoFrame(copy, times){
  if(!copy) return new VideoFrame(canvas, {...times, alpha:'discard'});
  const {px, out, w, h} = copy, row = w*4;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for(let y = 0; y < h; y++) out.set(px.subarray(y*row, (y + 1)*row), (h - 1 - y)*row);
  return new VideoFrame(out, {...times, format:'RGBX', codedWidth: w, codedHeight: h});
}
async function encodeVideo(plan, fmt){
  setProgress(0, 'Loading muxer…');
  const lib = await loadMuxer(fmt);
  const {w, h, fps, perLoop, total} = plan;
  const codecs = fmt==='mp4' ? ['avc1.640034','avc1.4d0034','avc1.640033','avc1.42003e','avc1.42001f'] : ['vp09.00.41.08','vp09.00.10.08','vp8'];
  let config = null;
  for(const codec of codecs){
    const c = {codec, width:w, height:h, bitrate:EXP.mbps*1e6, framerate:fps, latencyMode:'quality'};
    if(fmt==='mp4') c.avc = {format:'avc'};
    try{ const r = await VideoEncoder.isConfigSupported(c); if(r.supported){ config = c; break; } }catch(e){}
  }
  if(!config) throw new Error(`this browser cannot encode ${fmt.toUpperCase()} at ${w}×${h}. Try a smaller size${fmt==='mp4'?' or WebM':''}.`);
  const target = new lib.ArrayBufferTarget();
  const video = fmt==='mp4' ? {codec:'avc', width:w, height:h, frameRate:fps}
                            : {codec: config.codec==='vp8' ? 'V_VP8' : 'V_VP9', width:w, height:h, frameRate:fps};
  if(plan.audio) setProgress(0, 'Preparing sound…');
  const sound = plan.audio ? await openSound(plan, fmt, lib) : null, tracks = sound ? {target, video, audio: sound.track} : {target, video};
  const muxer = new lib.Muxer(fmt==='mp4' ? {...tracks, fastStart:'in-memory', firstTimestampBehavior:'offset'}
                                          : {...tracks, firstTimestampBehavior:'offset'});
  let encErr = null;
  const enc = new VideoEncoder({ output:(chunk, meta)=>muxer.addVideoChunk(chunk, meta), error:e=>{ encErr = e; } });
  try{
    const copy = fmt==='mp4' && APPLE_BROWSER ? {px: new Uint8Array(w*h*4), out: new Uint8Array(w*h*4), w, h} : null;
    enc.configure(config); sound?.start(muxer);
    const dur = 1e6/fps, gop = Math.max(1, Math.round(fps*2)), t0 = performance.now();
    await warmFeedback(plan);
    for(let i=0;i<total;i++){
      if(exportJob.cancel) return null;
      if(encErr) throw encErr;
      await exportFrame(plan, i, (plan.first + i)/fps); if(exportJob.cancel) return null;
      const vf = videoFrame(copy, {timestamp: Math.round(i*dur), duration: Math.round(dur)});
      try{ enc.encode(vf, {keyFrame: i % gop === 0}); }finally{ vf.close(); }
      if(sound) await sound.upTo((i + 1)/fps, () => exportJob.cancel);
      while(enc.encodeQueueSize > 6 && !encErr && !exportJob.cancel) await new Promise(r=>setTimeout(r, 4));
      if(i % 3 === 0){ setProgress(i/total, `Rendering frame ${i+1} of ${total}${timeLeft(t0, i, total)}`); await yieldUI(); }
    }
    setProgress(1, 'Finishing…');
    await enc.flush(); await sound?.finish();
    if(encErr) throw encErr;
    if(exportJob.cancel) return null;
  }finally{ if(enc.state !== 'closed') enc.close(); sound?.close(); }
  muxer.finalize();
  if(fmt==='webm') setWebmLength(target.buffer, total/fps*1000);
  return new Blob([target.buffer], {type: fmt==='mp4' ? 'video/mp4' : 'video/webm'});
}

async function encodeGif(plan){
  const {w, h, fps, perLoop, total} = plan;
  const px = new Uint8Array(w*h*4);
  const grab = async i => { await exportFrame(plan, i, (plan.first + i)/fps); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  let gPal = null, gLut = null;
  if(EXP.palette === 'global'){
    setProgress(0, 'Building palette…');
    const samples = [], n = Math.min(12, total);
    for(let k=0;k<n;k++){ await grab(Math.floor(k*total/n)); GifEnc.sampleRGBA(px, w, h, 6000, samples); if(exportJob.cancel) return null; }
    gPal = GifEnc.medianCut(samples, 256); gLut = GifEnc.makeLut(gPal);
    await yieldUI();
  }
  const writer = new GifEnc.Writer(w, h, gPal);
  // (grain is switched off for GIFs: per-pixel noise defeats GIF compression)
  const idx = new Uint8Array(w*h), t0 = performance.now();
  let acc = 0;
  await warmFeedback(plan);   // after the palette samples, which jump about the loop
  for(let i=0;i<total;i++){
    if(exportJob.cancel) return null;
    await grab(i);
    let pal = gPal, lut = gLut;
    if(!pal){ pal = GifEnc.medianCut(GifEnc.sampleRGBA(px, w, h, 12000, []), 256); lut = GifEnc.makeLut(pal); }
    GifEnc.setDiffusePalette(pal);
    GifEnc.quantize(px, w, h, lut, EXP.dither, 12, true, idx);
    acc += 100/fps; const d = Math.round(acc); acc -= d;
    writer.frame(idx, d, gPal ? null : pal);
    setProgress((i+1)/total, `Encoding frame ${i+1} of ${total}${timeLeft(t0, i + 1, total)}`);
    await yieldUI();
  }
  return new Blob([writer.end()], {type:'image/gif'});
}

// what a PNG sequence or HAP video of the current look keeps: transparency comes from a Transparent background,
// on its own or on the bottom layer of a stack (a smaller, offset or masked bottom layer leaves see-through edges too)
function alphaExport(stack){
  const layers = stack || LAYERS, many = layers.length > 1, own = stack ? layers[0]?.st : S;   // stack: a timeline clip's layers
  if(EXP.fx && rackUsed().length) return {on: false, text: 'Frames are opaque while Output effects are included.'};
  const vis = many ? layers.filter(l => layerOn(l)).map(l => formatLayer(l)) : [{st: own, scale: 1, x: 0, y: 0, opacity: 1}];
  if(!vis.length) return {on: false, text: 'Frames are opaque.'};
  const b = vis[0], tr = isTransparent(b.st), framed = many && ((+b.scale || 1) < 1 || +b.x || +b.y || (+b.opacity) < 1 || !!b.matte || !!(b.displace && b.warpEdge===0 && (b.warpX || b.warpY)) || +b.key > 0 || +b.mask > 0);
  const cam=layers[0]?.camera;
  if(tr || framed || (cam && !cam.paused && !(many?b:layers[0]).cameraFixed)) return {on: true, text: 'Frames keep their transparency (straight alpha), so they drop onto anything in an editor.'};
  return {on: false, text: many ? 'Frames are opaque: for transparency, set the bottom layer\'s Background to Transparent.' : 'Frames are opaque: for transparency, set Background to Transparent.'};
}
const canvasPng = () => new Promise((res, rej)=>canvas.toBlob(b => b ? res(b) : rej(new Error('the browser could not encode a PNG frame.')), 'image/png'));
async function encodePngSequence(plan){
  const {total} = plan, zip = new ZipWriter.Writer(), base = plan.timeline ? 'timeline' : fileBase(), digits = Math.max(4, String(total).length), t0 = performance.now();
  await warmFeedback(plan);
  for(let i = 0; i < total; i++){
    if(exportJob.cancel) return null;
    await exportFrame(plan, i, (plan.first + i)/plan.fps);
    const png = await canvasPng();   // the canvas holds premultiplied colour; toBlob writes straight alpha, as PNG needs
    zip.add(`${base}_${String(i + 1).padStart(digits, '0')}.png`, new Uint8Array(await png.arrayBuffer()), png);
    setProgress((i + 1)/total, `Rendering frame ${i + 1} of ${total}${timeLeft(t0, i + 1, total)}`);
    if(i % 2 === 0) await yieldUI();
  }
  setProgress(1, 'Packing the zip…');
  return zip.end();
}

// fallback for browsers without WebCodecs: real-time MediaRecorder, paced at the target frame rate
async function recordRealtime(plan){
  await warmFeedback(plan);
  if(exportJob.cancel) return null;
  return new Promise((resolve, reject)=>{
    if(!canvas.captureStream || !window.MediaRecorder) return reject(new Error('this browser cannot record video.'));
    const {fps, perLoop, total} = plan;
    const stream = canvas.captureStream(0), track = stream.getVideoTracks()[0];
    const mime = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
    let mr;
    try{ mr = new MediaRecorder(stream, {mimeType:mime, videoBitsPerSecond: EXP.mbps*1e6}); }
    catch(e){ stream.getTracks().forEach(t=>t.stop()); reject(e); return; }
    const chunks = []; mr.ondataavailable = e=>e.data.size && chunks.push(e.data);
    const release = ()=>stream.getTracks().forEach(t=>t.stop());
    mr.onerror = e=>{ release(); reject(e.error); };
    mr.onstop = ()=>{ release(); resolve(exportJob && exportJob.cancel ? null : new Blob(chunks, {type:'video/webm'})); };
    try{ mr.start(); }catch(e){ release(); reject(e); return; }
    let i = 0, due = performance.now();   // each frame's time by the clock, so drawing it doesn't add to the length
    const step = async ()=>{
      if(mr.state === 'inactive') return;
      try{
      if(i >= total || !exportJob || exportJob.cancel){ mr.stop(); return; }
      await exportFrame(plan, i, (plan.first + i)/fps); track.requestFrame && track.requestFrame();
      setProgress(i/total, `Recording frame ${i+1} of ${total} (real time)`);
      i++; due = Math.max(due + 1000/fps, performance.now());   // a slow frame delays the rest, never bunches them up
      setTimeout(step, due - performance.now());
      }catch(e){ release(); reject(e); }
    };
    step();
  });
}
document.getElementById('expBtn').onclick = openExport;
expEl.addEventListener('click', e=>{ if(e.target === expEl && !exportJob) closeExport(); });

