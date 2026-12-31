/* ============================================================================
   Video files. A form that takes a picture (Video clip, Image cut-out, Picture dust,
   Fever room, the poster forms) can show a video file instead. The look holds only
   which file, which part of it and how it is timed ({id, name, dur, from, to, speed,
   fit, times}); the file stays in this browser (IndexedDB) and never leaves it. Links
   and saved files carry the reference, and choosing the same file again fills it in.
   Live, the browser's own player runs and is kept near the time the picture wants.
   An export asks for one exact frame after another and waits for each.
   ========================================================================== */
const VIDEO_PLAYERS = 8, VIDEO_KEEP = 2e9;   // most players at once; bytes of clips kept in the browser
// clips: id → {id, name, state: 'loading' | 'ready' | 'missing', file, url, w, h, dur, kept, shown: the player whose picture was used last}
// n: frames drawn; clock: seconds played, for clips that run at their own speed; seen: id → {n, base: the clock when it came on}
const VID = {clips: new Map(), players: [], n: 0, clock: 0, seen: new Map(), shots: new WeakMap()};

/* the files */
const videoDb = () => new Promise((res, rej) => {
  const r = indexedDB.open('gradientForms.videos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('clips', {keyPath: 'id'});
  r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => rej(r.error || new Error('blocked'));
});
async function videoStore(mode, run){
  const db = await videoDb();
  try{ return await new Promise((res, rej) => { const t = db.transaction('clips', mode); let out; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); run(t.objectStore('clips'), v => { out = v; }); }); }
  finally{ db.close(); }
}
const videoKept = () => videoStore('readonly', (s, out) => { const all = []; s.openCursor().onsuccess = e => { const c = e.target.result; if(!c) return out(all); const {id, name, size, at} = c.value; all.push({id, name, size, at}); c.continue(); }; });
async function keepVideo(clip){
  if(clip.file.size > VIDEO_KEEP) return false;
  const old = (await videoKept()).filter(c => c.id !== clip.id).sort((a, b) => a.at - b.at); let room = VIDEO_KEEP - clip.file.size - old.reduce((s, c) => s + c.size, 0);
  const drop = []; while(room < 0 && old.length){ const c = old.shift(); drop.push(c.id); room += c.size; }   // the ones used longest ago make room
  await videoStore('readwrite', s => { drop.forEach(id => s.delete(id)); s.put({id: clip.id, name: clip.name, size: clip.file.size, type: clip.file.type, at: Date.now(), file: clip.file}); });
  return true;
}
// the same file always gets the same id, whatever it is called: its length and a sample of its bytes
async function videoId(file){
  const part = 65536, spots = [0, Math.floor(file.size/2), Math.max(0, file.size - part)]; let a = 2166136261, b = 5381;
  for(const at of spots) for(const x of new Uint8Array(await file.slice(at, at + part).arrayBuffer())){ a = Math.imul(a ^ x, 16777619); b = (Math.imul(b, 33) + x) | 0; }
  return 'v' + (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0') + file.size.toString(36);
}
const videoEvent = (el, names, ms) => new Promise((res, rej) => {
  const done = ok => e => { clearTimeout(timer); for(const n of names) el.removeEventListener(n, yes); el.removeEventListener('error', no); ok(e); };
  const yes = done(() => res(true)), no = done(() => rej(new Error('unreadable'))), timer = setTimeout(done(() => res(false)), ms);
  for(const n of names) el.addEventListener(n, yes); el.addEventListener('error', no);
});
function videoElement(url){ const el = document.createElement('video'); el.muted = true; el.playsInline = true; el.preload = 'auto'; el.src = url; return el; }
const dropElement = el => { el.pause(); el.removeAttribute('src'); el.load(); };
// open a file: {id, name, w, h, dur, url…}, or an error that says what is wrong
async function openVideo(file, name = file.name, id){
  const url = URL.createObjectURL(file), el = videoElement(url), said = name || 'That file';
  try{
    const ok = await videoEvent(el, ['loadeddata'], 20000).catch(() => null);
    if(!ok) throw new Error(`${said} can’t be played by this browser. MP4 with H.264 works everywhere. HEVC and ProRes files from cameras and editors often don’t.`);
    if(!el.videoWidth) throw new Error(`${said} has sound but no picture.`);
    if(el.videoWidth > videoLargest() || el.videoHeight > videoLargest()) throw new Error(`${said} is ${el.videoWidth} × ${el.videoHeight}, larger than this graphics card takes.`);
    if(!Number.isFinite(el.duration)){ const w = videoEvent(el, ['durationchange', 'seeked'], 8000); el.currentTime = 1e7; await w; }   // a browser recording has no length written in it
    const dur = Number.isFinite(el.duration) ? el.duration : el.currentTime;
    if(!(dur > .04)) throw new Error(`${said} is too short to play.`);
    return {id: id || await videoId(file), name: name || 'video', state: 'ready', file, url, w: el.videoWidth, h: el.videoHeight, dur, kept: null, shown: null};
  }catch(e){ URL.revokeObjectURL(url); throw e; }
  finally{ dropElement(el); }
}
const videoLargest = () => gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
// a file the person chose. back: a look was waiting for it
async function takeVideo(file){
  let clip = await openVideo(file); const was = VID.clips.get(clip.id);
  if(was?.state === 'ready'){ URL.revokeObjectURL(clip.url); clip = was; }
  else { VID.clips.set(clip.id, clip); videoArrived(clip.id); }
  if(!clip.kept) keepVideo(clip).then(ok => { clip.kept = ok; }, () => { clip.kept = false; }).then(videoPanelSync);
  return {ref: cleanVideo({id: clip.id, name: clip.name, dur: clip.dur}), back: was?.state === 'missing'};
}
// the clip a look asks for; the first time, it is looked for among those kept in this browser
function videoClip(v){
  let clip = VID.clips.get(v.id);
  if(!clip){
    VID.clips.set(v.id, clip = {id: v.id, name: v.name, state: 'loading'});
    clip.found = videoStore('readwrite', (s, out) => { s.get(v.id).onsuccess = e => { const r = e.target.result; if(r){ r.at = Date.now(); s.put(r); } out(r); }; })
      .then(r => { if(!r) throw new Error('not here'); return openVideo(r.file, r.name, r.id); })
      .then(got => { if(VID.clips.get(v.id) !== clip){ URL.revokeObjectURL(got.url); return; } got.kept = true; VID.clips.set(v.id, got); }, () => { if(VID.clips.get(v.id) === clip) clip.state = 'missing'; })
      .then(() => videoArrived(v.id));
  }
  return clip;
}
function videoArrived(id){
  for(const l of LAYERS) if(l.st.video?.id === id) hide(l, '_thumbKey', '');   // its still was of the stand-in
  videoPanelSync(); requestDraw();
}
async function forgetVideos(){ await videoStore('readwrite', s => s.clear()); for(const c of VID.clips.values()) c.kept = false; }

/* players: each is one <video> with a texture. A frame asks for a clip at a time, and gets the free player nearest to it, so
   two layers can show two parts of one clip, and a second player can wait at the start for when the first reaches the end */
function newPlayer(clip){
  const el = videoElement(clip.url), p = {clip, el, tex: null, n: -9, t: 0, park: null, used: performance.now(), fresh: true, told: false, up: -1};
  for(const n of ['loadeddata', 'seeked']) el.addEventListener(n, () => { p.fresh = true; if(!recording) requestDraw(); });
  if(el.requestVideoFrameCallback){ const next = () => { p.told = p.fresh = true; if(p.el) el.requestVideoFrameCallback(next); }; el.requestVideoFrameCallback(next); }
  VID.players.push(p); return p;
}
function dropPlayer(p){
  if(p.tex) gl.deleteTexture(p.tex);
  if(p.clip.shown === p) p.clip.shown = null;
  const el = p.el; p.el = null; p.tex = null; dropElement(el); VID.players.splice(VID.players.indexOf(p), 1);
}
function videoPlayer(clip, t, most = VIDEO_PLAYERS){
  const own = VID.players.filter(p => p.clip === clip), same = own.find(p => p.n === VID.n && Math.abs(p.t - t) < .02);
  if(same) return same;
  const free = own.filter(p => p.n !== VID.n), far = p => Math.abs((p.park ?? p.el.currentTime) - t);
  const p = free.sort((a, b) => far(a) - far(b))[0] || (VID.players.length < most ? newPlayer(clip) : null);
  if(p){ p.n = VID.n; p.t = t; p.park = null; p.used = performance.now(); }
  return p;
}
// have a player wait at time t, for a moment that is about to come
function parkVideo(clip, t){
  let p = VID.players.find(p => p.clip === clip && p.park !== null && Math.abs(p.park - t) < .02);
  if(!p){
    p = VID.players.find(p => p.clip === clip && p.park === null && p.n < VID.n - 1) || (VID.players.length < VIDEO_PLAYERS ? newPlayer(clip) : null);
    if(!p) return;
    p.park = t; p.el.pause(); p.el.currentTime = t;
  }
  p.used = performance.now(); videoUpload(p);
}
// keep a player near time t while the picture plays at `rate` seconds of video a second
function steerPlayer(p, t, rate){
  const el = p.el, late = t - el.currentTime;
  if(!playing){ if(!el.paused) el.pause(); if(!el.seeking && Math.abs(late) > .02) el.currentTime = t; return; }
  if(el.seeking) return;
  if(Math.abs(late) > .3) el.currentTime = Math.min(p.clip.dur, t + .05*rate);
  const want = Math.max(.0625, Math.min(16, rate*(1 + Math.max(-.2, Math.min(.2, late)))));
  if(Math.abs(el.playbackRate - want) > .02*rate) el.playbackRate = want;
  if(el.paused && !el.ended) el.play().catch(() => {});
}
// its picture onto the graphics card, like the cut-out's: premultiplied, flipped and mipmapped
function videoUpload(p, now){
  const el = p.el; if(el.readyState < 2) return;
  if(p.tex && !now && !p.fresh && (p.told || el.currentTime === p.up)) return;
  const made = !p.tex; if(made) p.tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // Safari now and then takes a new picture for the one already in the texture and copies nothing: exports there empty it first
  if(now && APPLE_BROWSER) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  if(made) for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  p.fresh = false; p.up = el.currentTime; p.clip.shown = p;
}
const forgetVideoTextures = () => { for(const p of VID.players) p.tex = null; for(const c of VID.clips.values()) c.shown = null; };   // after the graphics card was lost

/* which time a layer shows */
// seconds since the clip came on: from its timeline clip's start, or while no timeline plays from when it was first drawn
function videoRunning(v, st){
  const at = videoSeconds.get(st); if(at !== undefined) return at;
  let s = VID.seen.get(v.id);
  if(!s || s.n < VID.n - 1) VID.seen.set(v.id, s = {n: 0, base: VID.clock});
  s.n = VID.n; return VID.clock - s.base;
}
// the picture for a state being drawn: {tex, w, h}, 'wait' while it loads, or null when there is none (the stand-in shows)
function videoPicture(st, ph){
  const v = st.video, clip = videoClip(v);
  if(clip.state !== 'ready'){ if(clip.state === 'loading'){ if(VIEW) simWaiting = true; return 'wait'; } return null; }
  const shown = p => { p = p?.tex ? p : clip.shown; return p?.tex ? {tex: p.tex, w: clip.w, h: clip.h} : 'wait'; };
  if(recording) return shown(VID.shots.get(st));   // got ready by videoFrames
  if(VIEW){   // a thumbnail, an Overview tile or a cue's preview: whatever picture there is of it
    if(!clip.shown) parkVideo(clip, videoSpan(v).a);
    const got = shown(); if(got === 'wait') simWaiting = true; return got;
  }
  const t = videoAt(v, ph, v.fit ? 0 : videoRunning(v, st)), {a, len} = videoSpan(v), rate = v.fit ? len*v.times/(LAYER_LOOP || masterLoop()) : v.speed;
  const p = videoPlayer(clip, t); if(!p) return shown();
  steerPlayer(p, t, rate); videoUpload(p);
  if(playing && (a + len - t)/rate < .8 && len/rate > 1.6) parkVideo(clip, a);
  return shown(p);
}
// after each frame: players nothing asked for stop, and go after a few seconds
function videoDrawn(){
  const now = performance.now();
  for(const p of [...VID.players]) if(p.n !== VID.n){ if(!p.el.paused) p.el.pause(); if(now - p.used > 5000) dropPlayer(p); }
  VID.n++;
}
// clips on the timeline that start soon are fetched to where they start
function videoAhead(t){
  for(const c of TL.clips) if(c.start > t && c.start < t + 1.5) for(const l of c.look.layers){
    const v = SCENES[l.st.scene]?.image && l.st.video && cleanVideo(l.st.video); if(!v) continue;
    const clip = videoClip(v); if(clip.state === 'ready') parkVideo(clip, videoAt(v, clipPhase(c, c.start), +c.off || 0));
  }
}

/* exports: the exact frame of every clip in the picture, before it is drawn */
const videoLayers = layers => drawnLayers(layers).filter(l => l.st.video && SCENES[l.st.scene]?.image);
// what is on screen now at phase ph: [{st, ph}]
function videoWants(ph){
  const out = [], add = (layers, ph) => { for(const l of videoLayers(layers)){ const k = keyedLayer(l), r = Math.max(1, Math.round(+k.rate || 1)); out.push({st: l.st, ph: (((ph*r + (+k.off || 0)) % 1) + 1) % 1}); } };
  if(!TL_BLANK) add(LAYERS, ph);
  for(let x = xfade; x; x = x.from.prev) add(x.from.layers, x.from.ph ?? ph);
  for(const o of TL_OVER) for(const c of o.from ? [o.from, o] : [o]) add(c.look.layers, c.ph);
  return out;
}
// the time of the frame a <video> would draw now, or null where the browser can't say: Firefox answers 0 for every frame,
// which would make each one look late
const FIREFOX_BROWSER = typeof navigator !== 'undefined' && / Firefox\//.test(navigator.userAgent || '');
function videoStamp(el){ if(FIREFOX_BROWSER) return null; try{ const f = new VideoFrame(el), at = f.timestamp/1e6; f.close(); return at; }catch(e){ return null; } }
// now and then a browser says a seek is done while it still draws the frame before. The shortest step between frames so far
// tells a late frame from one that is meant to stay, as in slow motion
async function videoTurned(p, t){
  for(let go = 0; go < 12; go++){
    const at = videoStamp(p.el); if(at === null) return true;
    if(p.at !== undefined && Math.abs(at - p.at) > .001) p.clip.step = Math.min(p.clip.step || 1, Math.abs(at - p.at));
    const stale = at > t + .002 || p.at === at && t - at >= (p.clip.step ? p.clip.step + .002 : .009); p.at = at;
    if(!stale) return true;
    await new Promise(r => setTimeout(r, 8));
  }
  // false: still on a picture from after t, so from an earlier seek, or on the one before, unless seeking again has shown that it stays (p.held)
  return !(p.at > t + .002) && p.held === p.at;
}
async function seekVideo(p, t){
  t = Math.min(t + .004, p.clip.dur - .001);   // a little into the frame: files round the times their frames start at
  for(let go = 0; ; go++){
    const el = p.el; el.pause();
    try{
      if(el.readyState < 1 && !await videoEvent(el, ['loadedmetadata'], 15000)) throw new Error('stalled');
      if(el.readyState < 2 || el.seeking || Math.abs(el.currentTime - t) > .0005){
        const there = videoEvent(el, ['seeked'], 15000), shown = APPLE_BROWSER && el.requestVideoFrameCallback ? new Promise(r => { el.requestVideoFrameCallback(r); setTimeout(r, 120); }) : null;
        el.currentTime = t; if(!await there) throw new Error('stalled');
        while(el.seeking) if(!await videoEvent(el, ['seeked'], 15000)) throw new Error('stalled');   // that was the end of an earlier seek, from the picture on screen
        if(shown) await shown;   // Safari says it is there a moment before the picture is
        if(el.readyState < 2 && !await videoEvent(el, ['canplay', 'loadeddata'], 15000)) throw new Error('stalled');
        // stuck on an earlier seek's picture: a second seek, a hair further, brings the right one. A file whose first frame starts after t stays as it is,
        // and so does a picture the file holds for longer than most: p.held remembers it, so that only its second frame is slow to export
        let right; for(let more = 1; !(right = await videoTurned(p, t)) && more < 3; more++){ const again = videoEvent(el, ['seeked'], 15000); el.currentTime = t + .001*more; if(!await again) throw new Error('stalled'); }
        if(!right) p.held = p.at;
      }
      return;
    }catch(e){
      if(go >= 2) throw new Error(`${p.clip.name} stopped playing at ${clockText(t)}.`);
      dropElement(el); p.el = videoElement(p.clip.url); p.told = false;   // Safari now and then fails on a good file: open it again
    }
  }
}
async function videoFrames(ph, seconds){
  VID.n++; VID.shots = new WeakMap();
  const jobs = new Map();
  for(const w of videoWants(ph)){
    const clip = VID.clips.get(w.st.video.id); if(clip?.state !== 'ready') continue;
    const p = videoPlayer(clip, videoAt(w.st.video, w.ph, videoSeconds.get(w.st) ?? seconds), 64);
    VID.shots.set(w.st, p); jobs.set(p, p.t);
  }
  await Promise.all([...jobs].map(([p, t]) => seekVideo(p, t)));
  for(const p of jobs.keys()) videoUpload(p, true);
}
// one frame of an export: i is the plan's frame (its phase), now the seconds into the finished file
async function exportFrame(plan, i, now){
  const ph = plan.phaseAt(i);
  if(VID.clips.size){ await videoFrames(ph, now*(+(EXP.format === 'gif' ? EXP.gifSpeed : EXP.speed) || 1)); if(exportJob?.cancel) return; }
  renderFrame(ph, now, plan);
}
// every clip an export needs is loaded, or it says which file is missing
async function videosReady(plan){
  const stacks = plan.timeline ? TL.clips.map(c => c.look.layers) : [LAYERS], refs = stacks.flatMap(videoLayers).map(l => cleanVideo(l.st.video)).filter(Boolean);
  for(const v of refs){ const c = videoClip(v); if(c.state === 'loading') await c.found; }
  const gone = [...new Set(refs.filter(v => VID.clips.get(v.id).state !== 'ready').map(v => v.name || 'a video'))];
  if(gone.length) throw new Error(`choose ${gone.join(' and ')} again first. ${gone.length > 1 ? 'They aren’t' : 'It isn’t'} in this browser.`);
}
