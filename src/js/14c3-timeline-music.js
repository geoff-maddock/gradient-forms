/* ============================================================================
   Music on the timeline: the audio file loaded in Motion plays along with it, its
   waveform is drawn under the ruler, and beats and bars run down through the lanes
   for clips to snap to. The file itself is never saved, only its name and settings;
   loading a file of the same name again picks them up. An export of the timeline
   starts the file at the same place (16a-soundtrack.js).
   Times in the file and on the timeline differ by `at`, where in the file the timeline begins.
   ========================================================================== */
const MUSIC_RATE = 100, MUSIC_BPM = [60, 200], MUSIC_LONG = 600;   // steps a second in the waveform; tempos looked for; seconds of the file the search uses
const MUSIC_GAP = 9;   // beats closer together than this many pixels are left out, bars too
// name: the file, bpm: 0 when not known, first: where in the file a bar's first beat is, once: silent after the file ends
function cleanMusic(o){
  const n = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0, bpm = n(o?.bpm, 0, TEMPO_MAX);
  return {name: typeof o?.name === 'string' ? o.name.slice(0, 200) : '', at: n(o?.at, 0, 36000), once: !!o?.once, bpm: bpm >= TEMPO_MIN ? bpm : 0, first: n(o?.first, 0, 36000)};
}
const tlMusic = () => TL.music || (TL.music = cleanMusic());

/* working out the waveform and the tempo */
// chans: the file's channels. peaks: the loudest sample of each step; rise: how much louder each step is than the one before
function musicSteps(chans, rate){
  const len = chans[0].length, n = Math.ceil(len*MUSIC_RATE/rate), peaks = new Float32Array(n), rise = new Float32Array(n), a = 1 - Math.exp(-2*Math.PI*150/rate);
  let low = 0, was = [0, 0];
  for(let i = 0; i < n; i++){
    let top = 0, all = 0, bass = 0; const from = Math.floor(i*rate/MUSIC_RATE), to = Math.min(len, Math.floor((i + 1)*rate/MUSIC_RATE));
    for(let j = from; j < to; j++){
      let x = 0; for(const c of chans){ x += c[j]; top = Math.max(top, Math.abs(c[j])); }
      x /= chans.length; low += a*(x - low); all += x*x; bass += low*low;
    }
    const now = [bass, all].map(e => Math.log(1 + 1000*e/Math.max(1, to - from)));
    peaks[i] = top; rise[i] = i ? 2*Math.max(0, now[0] - was[0]) + Math.max(0, now[1] - was[1]) : 0; was = now;
  }
  return {peaks, rise};
}
/* The steady tempo in a list of rises: {bpm, first}, or null when nothing repeats clearly. The rises are matched with
   themselves a beat later to find about how fast they come; then the whole list is turned round a circle once a beat,
   which gives the exact tempo, as even a tiny error spreads the beats of a long track all round it. */
function findTempo(rise){
  const N = Math.min(rise.length, MUSIC_LONG*MUSIC_RATE); if(N < 4*MUSIC_RATE) return null;
  let mean = 0; for(let i = 0; i < N; i++) mean += rise[i]/N;
  if(!(mean > 0)) return null;
  const x = Float32Array.from({length: N}, (_, i) => rise[i] - mean), soft = x.map((v, i) => (x[i - 1] || 0)*.5 + v + (x[i + 1] || 0)*.5);
  const most = Math.min(N - 1, Math.ceil(4*60*MUSIC_RATE/MUSIC_BPM[0]) + 2), like = new Float32Array(most + 2);
  for(let lag = 0; lag <= most; lag++){ let s = 0; for(let i = lag; i < N; i++) s += soft[i]*soft[i - lag]; like[lag] = s/(N - lag); }
  const at = lag => { const i = Math.floor(lag), f = lag - i; return i < most ? like[i]*(1 - f) + like[i + 1]*f : 0; };
  let best = null;
  for(let bpm = MUSIC_BPM[0]; bpm <= MUSIC_BPM[1]; bpm += .5){
    const lag = 60*MUSIC_RATE/bpm, s = (at(lag) + .5*at(2*lag) + .5*at(4*lag))*Math.exp(-.5*(Math.log2(bpm/122)/.7)**2);   // of twice and half as fast, the one nearer to 122
    if(!best || s > best.s) best = {s, bpm};
  }
  if(!(best.s > 0)) return null;
  const line = bpm => {   // how well the rises line up once a beat at this tempo, 0 to 1
    const w = 2*Math.PI*bpm/60/MUSIC_RATE, c = Math.cos(w), s = Math.sin(w); let re = 0, im = 0, a = 1, b = 0;
    for(let i = 0; i < N; i++){ if(i % 4096 === 0){ a = Math.cos(w*i); b = Math.sin(w*i); } re += rise[i]*a; im += rise[i]*b; const t = a*c - b*s; b = b*c + a*s; a = t; }
    return Math.hypot(re, im)/(mean*N);
  };
  if(best.bpm*2 <= MUSIC_BPM[1]){   // beats just as strong halfway between: it is twice as fast
    const near = b => Math.max(...[-1, -.5, 0, .5, 1].map(d => line(b + d))); if(near(best.bpm) < .3*near(2*best.bpm)) best.bpm *= 2;
  }
  let bpm = best.bpm, got = null;
  for(const [width, step] of [[1.5, .05], [.06, .005]]){ const mid = bpm; got = null; for(let b = mid - width; b <= mid + width; b += step){ const t = line(b); if(got === null || t > got){ got = t; bpm = b; } } }
  if(got < .12) return null;
  const whole = Math.round(bpm); if(Math.abs(bpm - whole) < .1 && line(whole) > got*.99) bpm = whole; else bpm = Math.round(bpm*100)/100;
  // a beat starts where the sound rises most, found by trying every place in the beat; the first beat that sounds is taken as beat one
  const per = 60*MUSIC_RATE/bpm; let off = 0, top = -1;
  for(let o = 0; o < per; o += .5){ let s = 0; for(let t = o; t < N - 1; t += per){ const i = Math.floor(t), f = t - i; s += rise[i]*(1 - f) + rise[i + 1]*f; } if(s > top){ top = s; off = o; } }
  const hits = []; for(let t = off; t < N; t += per){ const i = Math.round(t); hits.push(Math.max(rise[i - 1] || 0, rise[i] || 0, rise[i + 1] || 0)); }
  const usual = [...hits].sort((a, b) => a - b)[Math.floor(hits.length*.6)], k = hits.findIndex(h => h > 0 && h >= usual*.5);
  return {bpm, first: Math.round((off + Math.max(0, k)*per)*1000/MUSIC_RATE)/1000};
}
const musicKnown = new WeakMap();   // file → {peaks, seconds, tempo, busy, error}
const musicOf = () => AUDIO.file ? musicKnown.get(AUDIO.file) || null : null;
async function musicStudy(file){
  if(musicKnown.has(file)) return;
  const m = {busy: true}; musicKnown.set(file, m);
  try{
    const buffer = await decodeAudioFile(file, 8000), chans = Array.from({length: buffer.numberOfChannels}, (_, i) => buffer.getChannelData(i));
    await new Promise(r => setTimeout(r));
    const {peaks, rise} = musicSteps(chans, buffer.sampleRate);
    await new Promise(r => setTimeout(r));
    Object.assign(m, {peaks, seconds: buffer.duration, tempo: findTempo(rise)});
  }catch(e){ m.error = true; }
  m.busy = false;
  if(AUDIO.file !== file) return;
  if(tlMusic().name !== (file.name || 'audio file')) TL.music = cleanMusic({name: file.name || 'audio file', ...m.tempo});   // another track: its own start and beat
  else if(!TL.music.bpm && m.tempo) Object.assign(TL.music, m.tempo);
  saveTl(); tlRender();
}

// another timeline has opened: it takes on the track that is loaded, unless it was made for a different one
function musicMatch(){
  if(!AUDIO.file) return;
  const M = tlMusic(), name = AUDIO.file.name || 'audio file';
  if(!M.name) TL.music = cleanMusic({name, ...musicOf()?.tempo});
  else if(M.name !== name){ audioStop(); buildPanel(); }
}

/* beats */
// the beats from a to b seconds on the timeline: [{t, bar: whether it starts a bar}]. Where the file starts again, so do they
function musicBeats(a, b, barsOnly){
  const M = tlMusic(); if(!M.bpm || !(b >= a)) return [];
  const per = (barsOnly ? 4 : 1)*60/M.bpm, D = !M.once && musicOf()?.seconds, out = [];
  a = Math.max(0, a);
  for(let pass = D ? Math.floor((a + M.at)/D) : 0; ; pass++){
    const zero = D ? pass*D - M.at : -M.at, from = Math.max(a, D ? zero : a), to = D ? Math.min(b, zero + D - 1e-6) : b;
    for(let n = Math.ceil((from - zero - M.first)/per - 1e-6); out.length < 5000; n++){
      const t = zero + M.first + n*per; if(t > to) break;
      out.push({t: Math.max(0, t), bar: barsOnly || n % 4 === 0});
    }
    if(!D || zero + D > b || out.length >= 5000) return out;
  }
}
const musicBarsOnly = pps => 60/tlMusic().bpm*pps < MUSIC_GAP;
// the beats a drag may snap to around the times given
const musicSnaps = (times, tol) => times.flatMap(t => musicBeats(t - tol, t + tol, musicBarsOnly(SETTINGS.tlZoom)).map(b => b.t));

/* playing along. The picture follows the sound, so the sound never skips */
let musicWas = false, musicEl = null, musicOff = false;   // whether the file was playing before the timeline took it over; the player last seen; the browser refused to play
const musicPlayer = () => AUDIO.kind === 'file' && AUDIO.el?.duration > 0 ? AUDIO.el : null;
function musicPut(el, t){ const M = tlMusic(), p = t + M.at; el.currentTime = M.once ? Math.min(p, el.duration) : p % el.duration; }
function musicHold(){ const el = musicPlayer(); musicOff = false; if(tlPlay && el && !el.paused) el.pause(); }
function musicTake(){ const el = musicPlayer(); musicWas = !!el && !el.paused; musicHold(); }
function musicGive(){ const el = musicPlayer(); if(!el) return; if(!musicWas) el.pause(); else if(el.paused) el.play().catch(() => {}); }
function musicSeek(t){ const el = musicPlayer(); if(el && !el.paused) musicPut(el, t); }
// how far the timeline moves on in a frame of dt seconds, keeping step with the file
function musicStep(dt){
  const el = musicPlayer(); if(!el || musicOff) return dt;
  const M = tlMusic(), D = el.duration, p = tlHead + M.at;
  if(M.once && p >= D){ if(!el.paused) el.pause(); return dt; }
  if(el.paused || el !== musicEl){ musicEl = el; musicPut(el, tlHead); if(el.paused) el.play().catch(e => { if(e.name === 'NotAllowedError') musicOff = true; }); return dt; }
  if(el.seeking || el.readyState < 3) return dt;
  let late = el.currentTime - (M.once ? p : p % D); if(!M.once) late -= D*Math.round(late/D);
  if(late < -.3){ musicPut(el, tlHead); return dt; }
  return Math.max(0, late > .3 ? late : dt + late*Math.min(1, dt*4));   // after a frame that took long, the picture catches up at once
}

/* the picture of it: one canvas over the visible part of the lanes, redrawn as they scroll */
function musicDraw(){
  const scr = tlDock.querySelector('.tlScr'), cv = scr?.querySelector('.tlWave'); if(!cv) return;
  const M = tlMusic(), m = musicOf(), pps = SETTINGS.tlZoom, dpr = Math.min(2, window.devicePixelRatio || 1), W = scr.clientWidth, H = cv.parentNode.offsetHeight - 20, x0 = scr.scrollLeft;
  cv.style.left = x0 + 'px'; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  cv.width = Math.max(1, Math.round(W*dpr)); cv.height = Math.max(1, Math.round(H*dpr));
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  if(M.bpm){
    const few = musicBarsOnly(pps), bars = musicBeats(x0/pps, (x0 + W)/pps, few); let last = -1e9;
    for(const b of bars){ const x = Math.round(b.t*pps - x0); if(few && x - last < MUSIC_GAP) continue; last = x; c.fillStyle = b.bar ? 'rgba(212,220,255,.34)' : 'rgba(212,220,255,.12)'; c.fillRect(x, 0, 1, H); }
  }
  if(m?.peaks){
    c.fillStyle = '#7f95e6'; const n = m.peaks.length, mid = TL_LANE_H/2;
    for(let x = 0; x < W; x++){
      let a = ((x0 + x)/pps + M.at)*MUSIC_RATE, b = ((x0 + x + 1)/pps + M.at)*MUSIC_RATE; if(M.once && a >= n) break;
      let top = 0; for(let i = Math.floor(a); i < b; i++) top = Math.max(top, m.peaks[i % n] || 0);
      const h = Math.max(1, top*(TL_LANE_H - 6)); c.fillRect(x, mid - h/2, 1, h);
    }
  }
}
const musicShown = () => !!(AUDIO.file || TL.music?.name || TL.music?.bpm);
// the row's name in the gutter, and what it says when there is no waveform to show
function musicGutter(){
  const M = tlMusic(), text = M.bpm ? tempoText(M.bpm) + ' BPM' : 'Music';
  return `<div><button id="tlMusicB" title="${esc((AUDIO.file?.name || M.name || 'Music') + ': tempo, beat one and where it starts')}">♪ ${text}</button></div>`;
}
function musicRow(){
  const m = musicOf(), M = tlMusic();
  const say = !AUDIO.file ? (M.name ? `Load ${esc(M.name)} again to hear it: ♪ on the left` : '') : m?.error ? 'This file could not be read for its waveform' : !m || m.busy ? 'Reading the track…' : '';
  return `<div class="tlMusic"><span>${say}</span></div>`;
}
async function musicLoad(file){
  try{ await audioStart(file, true); musicWas = false; musicEl = null; }
  catch(e){ alertBox(e.message); return; }
  finally{ buildPanel(); }
  tlRender(); tlDock.focus({preventScroll: true});
}
function musicPick(){
  const el = document.createElement('input'); el.type = 'file'; el.accept = 'audio/*'; el.id = 'tlMusicFile'; el.hidden = true;
  document.body.appendChild(el);
  el.oncancel = () => el.remove();
  el.onchange = () => { const f = el.files?.[0]; el.remove(); if(f) musicLoad(f); };
  el.click();
}
function musicPop(anchor){
  const at = anchor.getBoundingClientRect(), M = tlMusic(), m = musicOf(), name = AUDIO.file?.name || M.name;
  const pop = tlPopup('Music', `<div class="tlPickHd">${name ? `<b>${esc(name)}</b>${AUDIO.file ? '' : ' (not loaded)'}` : 'No track'}</div>
    <div class="btns"><button id="muFile">${AUDIO.file ? 'Change track…' : 'Load track…'}</button><button id="muOff">Remove</button></div>
    <label class="muRow">Tempo <span><input id="muBpm" type="number" inputmode="decimal" min="${TEMPO_MIN}" max="${TEMPO_MAX}" step="any" value="${M.bpm || ''}" placeholder="BPM"> BPM</span></label>
    <div class="btns"><button id="muHalf" ${M.bpm ? '' : 'disabled'} title="Half the tempo">½</button><button id="muTwice" ${M.bpm ? '' : 'disabled'} title="Twice the tempo">2×</button><button id="muFind" ${m?.tempo ? '' : 'disabled'} title="The tempo and first beat found in the track">Use found tempo</button></div>
    <div class="btns"><button id="muOne" ${M.bpm ? '' : 'disabled'} title="A bar starts where the playhead is">Beat one at playhead</button></div>
    <label class="muRow">Track starts at <input id="muAt" inputmode="decimal" value="${clockText(M.at)}" title="Where in the track the timeline begins: minutes:seconds, or seconds"></label>
    <label class="muRow">If it ends <select id="muEnd"><option value="loop">Repeat it</option><option value="once" ${M.once ? 'selected' : ''}>Silence</option></select></label>
    <p class="tlPickNote" role="status">${m && !m.busy && !m.error && !m.tempo ? 'No steady beat was found. Type the tempo, then set beat one.' : 'Clips and the playhead snap to beats while Snap is on. To hear the track in a video, tick Include sound when you export.'}</p>`, at);
  const q = s => pop.querySelector(s), done = again => { saveTl(); if(tlPlay) musicSeek(tlHead); tlRender(); if(again){ tlPickClose(); const b = tlDock.querySelector('#tlMusicB'); if(b){ musicPop(b); tlPick.querySelector(again)?.focus(); } } };
  q('#muFile').onclick = () => { tlPickClose(); musicPick(); };
  q('#muOff').onclick = () => { tlPickClose(); TL.music = cleanMusic(); if(AUDIO.file){ audioStop(); buildPanel(); } saveTl(); tlRender(); tlDock.focus({preventScroll: true}); };
  const bpm = v => { if(v && !tempoOk(v)) return done('#muBpm'); TL.music.bpm = v; done('#muBpm'); };
  q('#muBpm').onchange = e => bpm(+e.target.value || 0);
  q('#muHalf').onclick = () => bpm(M.bpm/2); q('#muTwice').onclick = () => bpm(M.bpm*2);
  q('#muFind').onclick = () => { Object.assign(TL.music, m.tempo); done('#muFind'); };
  q('#muOne').onclick = () => { const D = m?.seconds, p = tlHead + M.at; TL.music.first = D && !M.once ? p % D : p; done('#muOne'); };
  q('#muAt').onchange = e => { const s = parseClock(e.target.value), D = m?.seconds; if(s !== null) TL.music.at = D ? Math.min(s, D) : s; done('#muAt'); };
  q('#muEnd').onchange = e => { TL.music.once = e.target.value === 'once'; done('#muEnd'); };
  q('#muFile').focus();
}
