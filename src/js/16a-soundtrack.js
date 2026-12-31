/* ============================================================================
   The loaded audio file in exports. "Bake file motion" (#302) drives the audio waves, the
   scenes that count beats, Strobe and Spectrum from the file; "Include sound" (#303) puts
   the file itself in an MP4 or WebM. Both follow the time in the exported video, whatever
   the playback speed, and start at the same point in the file, so they stay together. A
   part of a timeline starts as far into the file as it is into the timeline.
   Everything here depends only on that time, never on the export's frame rate.
   ========================================================================== */
const SOUND_RATE = 48000, SOUND_FADE = .25, SOUND_CH = 2;
// "72", "72.5" or "1:12" in seconds, or null
function parseClock(text){
  const m = /^\s*(?:(\d+):)?(\d+(?:\.\d+)?)\s*$/.exec(String(text));
  return m && !(m[1] !== undefined && +m[2] >= 60) ? Math.round(((+m[1] || 0)*60 + +m[2])*1000)/1000 : null;
}
const clockText = s => `${Math.floor(s/60)}:${(Math.floor(s % 60*100)/100).toFixed(2).padStart(5, '0')}`;
// always decoded at 48 kHz, which every codec here takes, so an export is the same on any sound card
// unless a lower rate will do: the timeline's waveform needs less, and long tracks take a lot of memory
async function decodeAudioFile(file, rate = SOUND_RATE){
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  try{ return await new Ctx(1, 1, rate).decodeAudioData(await file.arrayBuffer()); }
  catch(e){ throw new Error('the audio file could not be read. Load it again, or turn off its options.'); }
}

/* Spectrum's four rows at 10 ms step n of the file, worked out as an analyser does (2048 samples, Blackman window,
   -100 to -30 dB). The rows depend on the few seconds before them, so a jump starts SPEC_LEAD steps early. */
const SPEC_FFT = 2048, SPEC_LEAD = 300, SONG_LEAD = 1400;   // the song's shader looks back ten seconds
function fftReal(re, im){   // in place, radix 2
  const n = re.length;
  for(let i = 1, j = 0; i < n; i++){
    let b = n >> 1; for(; j & b; b >>= 1) j ^= b; j ^= b;
    if(i < j){ [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for(let len = 2; len <= n; len <<= 1){
    const half = len >> 1, cs = Math.cos(2*Math.PI/len), sn = -Math.sin(2*Math.PI/len);
    for(let i = 0; i < n; i += len){
      let wr = 1, wi = 0;
      for(let k = i; k < i + half; k++){
        const xr = re[k + half]*wr - im[k + half]*wi, xi = re[k + half]*wi + im[k + half]*wr;
        re[k + half] = re[k] - xr; im[k + half] = im[k] - xi; re[k] += xr; im[k] += xi;
        const t = wr*cs - wi*sn; wi = wr*sn + wi*cs; wr = t;
      }
    }
  }
}
function spectrumBaker(buffer, once, song = null, lead = song ? SONG_LEAD : SPEC_LEAD){   // song: a ring to fill as well (08a1-song.js)
  const N = SPEC_FFT, rate = buffer.sampleRate, len = buffer.length;
  const chans = Array.from({length: buffer.numberOfChannels}, (_, i) => buffer.getChannelData(i));
  const win = Float64Array.from({length: N}, (_, i) => .42 - .5*Math.cos(2*Math.PI*i/N) + .08*Math.cos(4*Math.PI*i/N));
  const keep = Math.pow(.5, .6);   // the live analyser keeps half of the last picture each 60th of a second
  const re = new Float64Array(N), im = new Float64Array(N), smooth = new Float64Array(N/2), bytes = new Uint8Array(N/2), wave = new Uint8Array(N);
  const out = {spec: new Uint8Array(SPEC_W*4), slow: new Float32Array(SPEC_W), peak: new Float32Array(SPEC_W), hold: new Float32Array(SPEC_W)};
  let at = null;
  function step(n){
    const end = Math.floor((n + 1)*rate/100);
    for(let i = 0; i < N; i++){
      const j = end - N + i; let x = 0;
      if(j >= 0 && (!once || j < len)) for(const c of chans) x += c[j % len]/chans.length;
      re[i] = x*win[i]; im[i] = 0; wave[i] = Math.max(0, Math.min(255, Math.floor(128*(1 + x))));
    }
    fftReal(re, im);
    for(let i = 0; i < N/2; i++){
      smooth[i] = keep*smooth[i] + (1 - keep)*Math.hypot(re[i], im[i])/N;
      bytes[i] = smooth[i] > 0 ? Math.max(0, Math.min(255, 255*(20*Math.log10(smooth[i]) + 100)/70)) : 0;
    }
    const cols = spectrumColumns(bytes, rate, N, SPEC_W);
    spectrumStep(cols, .01, out, wave);
    if(song && n % 2 === 0) songRow(song, cols, n/2, 1/SONG_HZ, audioGain());
  }
  return n => {
    if(at === null || n < at || n - at > lead){ for(const a of [smooth, out.slow, out.peak, out.hold]) a.fill(0); if(song) songReset(song); at = n - lead; step(at); }
    while(at < n) step(++at);
    return out.spec;
  };
}
/* Strobe's gated kick at time t in baked audio: hits are 10 ms steps, repeating every `len` steps. One passes when the
   last that passed is at least `gap` seconds old, the same rule as the live one (strobeKick). */
function bakedKick(hits, len, gap){
  const pass = []; let k = 0;
  const hit = i => (hits[i % hits.length] + Math.floor(i/hits.length)*len)/100;
  return (t, back = 0) => {                       // back: 1 for the one before the last, and so on
    if(!hits.length) return 1e3;
    for(; hit(k) <= t + 1e-6; k++) if(!pass.length || hit(k) - pass[pass.length - 1] >= gap - 1e-6) pass.push(hit(k));
    let i = pass.length - 1; while(i >= 0 && pass[i] > t + 1e-6) i--; i -= back;
    return i < 0 ? 1e3 : Math.max(0, t - pass[i]);
  };
}
// the baked audio for one export frame, put where the audio waves, routes, beat scenes and Spectrum look for it
function bakeFrame(now, o){
  const frames = o.envelopes, step = Math.floor((now + (o.audioAt || 0))*100 + 1e-6), n = frames.length;
  recording.routeBands = frames;
  recording.routeIndex = ((step % n) + n) % n;
  recording.bands = frames[recording.routeIndex];
  recording.kicks = Math.max(0, Math.floor(step/n)*frames[n - 1].hits + recording.bands.hits);
  recording.audioTime = step/100;
  if(!recording.kick){ const hits = [], gaps = {}; frames.forEach((f, i) => { if(f.hits > (i ? frames[i - 1].hits : 0)) hits.push(i); }); recording.kick = (gap, t, back) => (gaps[gap] || (gaps[gap] = bakedKick(hits, n, gap)))(t, back); }
  if(o.song){ recording.song = o.song; recording.songNow = now + (o.audioAt || 0); }
  if(o.spectrum){ recording.spec = o.spectrum(step); AUDIO.specDirty = true; }
}

/* sound */
const canSound = typeof window.AudioEncoder === 'function' && typeof window.AudioData === 'function';
const SOUND_CODECS = {mp4: [['mp4a.40.2', 'aac', 'AAC'], ['opus', 'opus', 'Opus']], webm: [['opus', 'A_OPUS', 'Opus']]};
const soundFound = {};   // per format: {config, mux, name}, or null when this browser can't encode sound for it
async function soundCodec(fmt){
  if(fmt in soundFound) return soundFound[fmt];
  let found = null;
  for(const [codec, mux, name] of canSound ? SOUND_CODECS[fmt] || [] : []){
    const config = {codec, sampleRate: SOUND_RATE, numberOfChannels: SOUND_CH, bitrate: 192000};
    try{ if((await AudioEncoder.isConfigSupported(config)).supported){ found = {config, mux, name}; break; } }catch(e){}
  }
  return soundFound[fmt] = found;
}
/* samples [from, from + n) of the soundtrack as two planes. s: {buffer, start, total, once}: start is where in the file it
   begins and total its length, both in samples. It ends with a short fade unless the file ran out by itself. */
function soundSamples(s, from, n){
  const out = new Float32Array(n*SOUND_CH), len = s.buffer.length, fade = Math.min(SOUND_FADE*SOUND_RATE, s.total/4);
  for(let c = 0; c < SOUND_CH; c++){
    const data = s.buffer.getChannelData(Math.min(c, s.buffer.numberOfChannels - 1));
    for(let i = 0; i < n; i++){
      const p = from + i, j = s.start + p;
      if(p < 0 || p >= s.total || (s.once && j >= len)) continue;
      out[c*n + i] = data[j % len]*Math.min(1, (s.total - p)/fade);
    }
  }
  return out;
}
/* encode `total` samples from get(from, n) into a muxer. upTo(seconds) keeps the sound level with the picture. */
function soundEncoder(found, get, total){
  let enc, muxer, err = null, at = 0; const block = 4800;
  return {
    track: {codec: found.mux, numberOfChannels: SOUND_CH, sampleRate: SOUND_RATE},
    start(m){ muxer = m; enc = new AudioEncoder({output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: e => { err = e; }}); enc.configure(found.config); },
    async upTo(seconds, stop){
      const end = Math.min(total, Math.ceil(seconds*SOUND_RATE));
      while(at < end){
        if(err) throw err;
        if(stop && stop()) return;
        const n = Math.min(block, total - at);
        const data = new AudioData({format: 'f32-planar', sampleRate: SOUND_RATE, numberOfFrames: n, numberOfChannels: SOUND_CH, timestamp: Math.round(at*1e6/SOUND_RATE), data: get(at, n)});
        try{ enc.encode(data); } finally { data.close(); }
        at += n;
        while(enc.encodeQueueSize > 30 && !err && !(stop && stop())) await new Promise(r => setTimeout(r, 4));
      }
      if(err) throw err;
    },
    async finish(){ await enc.flush(); if(err) throw err; },
    close(){ if(enc && enc.state !== 'closed') enc.close(); },
  };
}
/* How many samples late this browser's encoder comes out once it is in a file: AAC starts with a stretch of silence that
   not every encoder and player takes off. Measured by encoding a click and decoding it again; the soundtrack then starts
   that much earlier. 0 when it can't be measured. */
const soundDelays = {};
async function soundDelay(fmt, found, lib){
  const key = fmt + found.config.codec;
  if(key in soundDelays) return soundDelays[key];
  const total = SOUND_RATE/2, click = SOUND_RATE/4;
  const s = soundEncoder(found, (from, n) => { const d = new Float32Array(n*SOUND_CH); for(let c = 0; c < SOUND_CH; c++) for(let i = 0; i < 8; i++){ const j = click + i - from; if(j >= 0 && j < n) d[c*n + j] = .9; } return d; }, total);
  try{
    const target = new lib.ArrayBufferTarget(), muxer = new lib.Muxer({target, audio: s.track, firstTimestampBehavior: 'offset', ...(fmt === 'mp4' ? {fastStart: 'in-memory'} : {})});
    s.start(muxer); await s.upTo(1); await s.finish(); muxer.finalize();
    const d = (await decodeAudioFile(new Blob([target.buffer]))).getChannelData(0);
    let best = 0; for(let i = 1; i < d.length; i++) if(Math.abs(d[i]) > Math.abs(d[best])) best = i;
    const late = best - click - 4;
    return soundDelays[key] = Math.abs(d[best]) > .1 && late > 0 && late < 8192 ? late : 0;
  }catch(e){ return 0; }
  finally{ s.close(); }
}
// the soundtrack for an export plan, ready to go into its muxer
async function openSound(plan, fmt, lib){
  const found = await soundCodec(fmt);
  if(!found) throw new Error('this browser cannot encode sound for ' + (fmt === 'mp4' ? 'MP4' : 'WebM') + '. Turn off Include sound.');
  const early = await soundDelay(fmt, found, lib), total = Math.round(plan.total/plan.fps*SOUND_RATE);
  const s = {buffer: plan.audio, once: plan.audioOnce, total, start: Math.round(((plan.audioAt || 0) + plan.first/plan.fps)*SOUND_RATE)};
  return soundEncoder(found, (from, n) => soundSamples(s, from + early, n), total);
}

// where the file starts and what happens at its end: the timeline keeps its own, shown in its music row
const soundFrom = timeline => timeline ? {at: tlMusic().at, once: tlMusic().once} : {at: EXP.audioAt || 0, once: !!EXP.audioOnce};
function setSoundFrom(o){
  if(!EXP.timeline){ if('at' in o) EXP.audioAt = o.at; if('once' in o) EXP.audioOnce = o.once; return; }
  Object.assign(tlMusic(), o); saveTl(); tlRender();
}
/* the export dialog's rows for the audio file */
function soundRows(plan){
  if(!AUDIO.file) return '';
  const video = (EXP.format === 'mp4' || EXP.format === 'webm') && hasWebCodecs, found = soundFound[EXP.format];
  if(video && !(EXP.format in soundFound)) soundCodec(EXP.format).then(() => { if(!expEl.hidden && !exportJob) buildExportDialog(); });
  const sound = video && found !== null;
  return `<label class="chkLine"><input type="checkbox" id="bake" ${EXP.bake?'checked':''}> Bake file motion (levels, beat hits and Spectrum)</label>
    ${sound ? `<label class="chkLine"><input type="checkbox" id="eSound" ${EXP.sound?'checked':''}> Include sound</label>` : ''}
    ${EXP.bake || (sound && EXP.sound) ? `<div class="erow"><label for="eAt">Start at</label><span class="eSteps"><input id="eAt" inputmode="decimal" value="${clockText(soundFrom(plan.timeline).at)}" title="Where in the audio file the ${plan.timeline ? 'whole timeline' : 'export'} starts: minutes:seconds, or seconds"><button id="eAtNow" title="Use the file's current playback position">Now playing</button></span></div>
    <div class="erow"><label for="eEnd">If the file ends</label><select id="eEnd"><option value="loop">Repeat it</option><option value="once" ${soundFrom(plan.timeline).once?'selected':''}>Silence</option></select></div>` : ''}`;
}
// one line that says what is and isn't in the file
function soundNote(){
  const video = EXP.format === 'mp4' || EXP.format === 'webm', found = soundFound[EXP.format], live = 'The microphone and other live input are never exported.';
  if(!video) return `${EXP.format === 'gif' ? 'GIFs' : EXP.format === 'hap' ? 'HAP files' : 'PNG frames'} have no sound. ${live}`;
  if(!AUDIO.file) return `No sound: load an audio file in Motion to include one. ${live}`;
  if(!hasWebCodecs) return `Real-time recording has no sound. ${live}`;
  if(found === null) return `No sound: this browser can't encode it${EXP.format === 'mp4' ? ' for MP4. Try WebM' : ''}. ${live}`;
  if(!EXP.sound) return `No sound in this file. ${live}`;
  return `Sound from ${AUDIO.file.name ? esc(AUDIO.file.name) : 'the audio file'}, at its normal speed${found ? ` (${found.name})` : ''}. ${EXP.format === 'mp4' && found && found.name === 'Opus' ? 'This browser has no AAC encoder, and some players don\'t play Opus in MP4. ' : ''}${live}`;
}
function wireSoundRows(q){
  if(q('#bake')) q('#bake').onchange = e => { EXP.bake = e.target.checked; buildExportDialog(); };
  if(q('#eSound')) q('#eSound').onchange = e => { EXP.sound = e.target.checked; buildExportDialog(); };
  if(q('#eEnd')) q('#eEnd').onchange = e => { setSoundFrom({once: e.target.value === 'once'}); };
  const at = s => { const d = AUDIO.el?.duration; setSoundFrom({at: Math.max(0, d > 0 ? Math.min(s, d) : s)}); buildExportDialog(); };
  if(q('#eAt')) q('#eAt').onchange = e => at(parseClock(e.target.value) ?? soundFrom(EXP.timeline).at);
  if(q('#eAtNow')) q('#eAtNow').onclick = () => at(Math.round((AUDIO.el?.currentTime || 0)*100)/100);
}
// before an export: decode the file and work out what the plan needs from it
async function prepareAudio(plan, fmt){
  const sound = EXP.sound && hasWebCodecs && (fmt === 'mp4' || fmt === 'webm') && await soundCodec(fmt) !== null;
  if(!AUDIO.file || !(EXP.bake || sound)) return;
  setProgress(0, 'Analysing audio file…');
  const buffer = await decodeAudioFile(AUDIO.file);
  Object.assign(plan, {audioAt: soundFrom(plan.timeline).at, audioOnce: soundFrom(plan.timeline).once});
  if(sound) plan.audio = buffer;
  if(!EXP.bake) return;
  plan.envelopes = await bakeBands(buffer, plan.audioOnce ? plan.audioAt + (plan.first + plan.total)/plan.fps + 1 : 0);
  const used = (plan.scenes || scenesInUse()).map(progScene), song = used.some(id => SCENES[id].song);
  if(song || used.includes('spectrum')) plan.spectrum = spectrumBaker(buffer, plan.audioOnce, plan.song = song ? songNew() : null);
}
