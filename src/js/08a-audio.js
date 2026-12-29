/* ============================================================================
   Audio-reactive motion. The microphone or an audio file feeds an analyser;
   each frame the spectrum becomes bass / mids / treble / level envelopes (0–1,
   levelled automatically against recent peaks) and a "beat hit" pulse when the
   bass jumps. Motion modules use them through the "Audio: …" waves. Exports and
   PNGs see audio as silence, so loops stay seamless, unless the export bakes the
   file's motion (16a-soundtrack.js).
   ========================================================================== */
const AUDIO_BANDS = {bass:[20, 150], mid:[150, 2000], treble:[2000, 9000]};
const AUDIO_KEYS = ['bass', 'mid', 'treble', 'level'];
const AUDIO = {ctx:null, analyser:null, src:null, stream:null, el:null, url:null, kind:'', data:null, last:0, lastHit:0, hits:0, lately:[],
  bass:0, mid:0, treble:0, level:0, onset:0, prevBass:0, peaks:{bass:.05, mid:.05, treble:.05, level:.05}};
const audioActive = ()=> !!AUDIO.analyser;
/* Sensitivity, 0 to 4, live and in exports that bake a file: it scales the band levels, the beat pulse, Spectrum's rows and the
   song, and a beat needs a smaller jump the higher it is. Levels may go past 1, up to AUDIO_TOP, so a loud song doesn't just stay at the top. */
const AUDIO_GAIN_MAX = 4, AUDIO_TOP = 2;
const audioGain = ()=> +SETTINGS.audioGain >= 0 ? Math.min(AUDIO_GAIN_MAX, +SETTINGS.audioGain) : 1;
const gained = (v, g) => Math.min(AUDIO_TOP, v*g);

/* The Spectrum visualizer (#61) reads the analyser through a 256×4 texture, one row each:
   0 the spectrum (log frequency, 30 Hz–16 kHz), 1 the same with a slow fall-off, 2 peak caps
   (held, then falling), 3 the waveform (triggered on a rising zero crossing, so it stands still).
   Without audio, and in exports that don't bake a file's motion, the shader draws its own looping spectrum instead. */
const SPEC_W = 256, SPEC_LO = 30, SPEC_HI = 16000;
Object.assign(AUDIO, {spec: new Uint8Array(SPEC_W*4), slow: new Float32Array(SPEC_W), peak: new Float32Array(SPEC_W), hold: new Float32Array(SPEC_W), wave: null, specDirty: true});
// byte spectrum → W columns on a log-frequency axis (0–1); each column takes the loudest bin it covers
function spectrumColumns(freq, sampleRate, fftSize, W){
  const hz = sampleRate/fftSize, out = new Float32Array(W), r = SPEC_HI/SPEC_LO;
  for(let j = 0; j < W; j++){
    const b0 = SPEC_LO*Math.pow(r, j/W)/hz, b1 = SPEC_LO*Math.pow(r, (j + 1)/W)/hz;
    let v;
    if(b1 - b0 < 1){   // narrower than a bin (the bass end): interpolate
      const b = Math.min(freq.length - 1.001, (b0 + b1)/2), i = Math.floor(b), f = b - i;
      v = freq[i]*(1 - f) + freq[i + 1]*f;
    } else {
      v = 0; for(let i = Math.floor(b0), e = Math.min(freq.length - 1, Math.ceil(b1)); i <= e; i++) v = Math.max(v, freq[i]);
    }
    out[j] = v/255;
  }
  return out;
}
// the first rising zero crossing in the first half of a byte waveform (128 = zero), or 0
function triggerStart(wave){
  for(let i = 1, n = wave.length >> 1; i < n; i++) if(wave[i - 1] < 128 && wave[i] >= 128) return i;
  return 0;
}
// fall-off: rises at once, falls ~1.2 per second; caps hold half a second, then fall
// A: where the rows are kept (the live ones, or an export's); wave: the byte waveform, read from the live analyser if not given
function spectrumStep(cols, dt, A = AUDIO, wave){
  const W = SPEC_W, s = A.spec, g = audioGain();
  for(let j = 0; j < W; j++){
    const v = Math.min(1, cols[j]*g);
    A.slow[j] = Math.max(v, A.slow[j] - dt*1.2);
    if(v >= A.peak[j]){ A.peak[j] = v; A.hold[j] = .5; }
    else if((A.hold[j] -= dt) < 0) A.peak[j] = Math.max(v, A.peak[j] - dt*.6);
    s[j] = v*255; s[W + j] = A.slow[j]*255; s[2*W + j] = A.peak[j]*255;
  }
  const an = AUDIO.analyser;
  if(!wave && an && an.getByteTimeDomainData){
    if(!AUDIO.wave || AUDIO.wave.length !== an.fftSize) AUDIO.wave = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(AUDIO.wave); wave = AUDIO.wave;
  }
  if(wave){
    const w = wave, st = triggerStart(w), step = Math.max(1, Math.floor((w.length - st)/W/2));   // ~half the buffer after the trigger
    for(let j = 0; j < W; j++) s[3*W + j] = Math.max(0, Math.min(255, 128 + (w[Math.min(w.length - 1, st + j*step)] - 128)*g));
  }
  AUDIO.specDirty = true;
}
let specTex = null;
// bind the spectrum texture on unit 5 for a scene that reads it (uAudio), uploading new data once per frame
function bindSpectrum(loc){
  if(!specTex){
    specTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, specTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SPEC_W, 4, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    AUDIO.specDirty = true;
  }
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, specTex);
  if(AUDIO.specDirty){ gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SPEC_W, 4, gl.RED, gl.UNSIGNED_BYTE, recording?.spec || AUDIO.spec); AUDIO.specDirty = false; }
  gl.uniform1i(loc.uAudio, 5);
  gl.activeTexture(gl.TEXTURE0);
}

// average of each band in a byte spectrum (getByteFrequencyData: 0–255, dB-scaled), as 0–1
function bandsFromSpectrum(freq, sampleRate, fftSize){
  const hz = sampleRate/fftSize, out = {};
  for(const [k, [lo, hi]] of Object.entries(AUDIO_BANDS)){
    const a = Math.max(1, Math.floor(lo/hz)), b = Math.min(freq.length - 1, Math.ceil(hi/hz));
    let s = 0; for(let i = a; i <= b; i++) s += freq[i];
    out[k] = s/((b - a + 1)*255);
  }
  let s = 0; for(let i = 1; i < freq.length; i++) s += freq[i];
  out.level = s/((freq.length - 1)*255);
  return out;
}
// one analysis step: auto-levelled envelopes with a fast attack and slower release, plus beat hits
function audioStep(now){
  const dt = Math.max(0, Math.min(.1, (now - AUDIO.last)/1000)); AUDIO.last = now;
  if(!AUDIO.analyser){ for(const k of AUDIO_KEYS) AUDIO[k] = 0; AUDIO.onset = 0; return; }
  AUDIO.analyser.getByteFrequencyData(AUDIO.data);
  const b = bandsFromSpectrum(AUDIO.data, AUDIO.ctx.sampleRate, AUDIO.analyser.fftSize);
  const cols = spectrumColumns(AUDIO.data, AUDIO.ctx.sampleRate, AUDIO.analyser.fftSize, SPEC_W);
  spectrumStep(cols, dt); const g = audioGain();
  songStep(dt, cols, g);
  for(const k of AUDIO_KEYS){
    const p = AUDIO.peaks[k] = Math.max(.02, b[k], AUDIO.peaks[k]*(1 - dt*.25));   // peaks fade over ~4 s
    const target = gained(Math.pow(Math.min(1, b[k]/p), 1.25), g);
    AUDIO[k] += (target - AUDIO[k])*(target > AUDIO[k] ? 1 - Math.exp(-dt*40) : 1 - Math.exp(-dt*6));
  }
  const flux = (b.bass - AUDIO.prevBass)/AUDIO.peaks.bass; AUDIO.prevBass = b.bass;
  AUDIO.onset *= Math.exp(-dt*7);
  if(flux*g > .12 && now - AUDIO.lastHit > 120){ AUDIO.onset = gained(1, g); AUDIO.lastHit = now; AUDIO.hits++; AUDIO.lately = [now, ...AUDIO.lately].slice(0, 4); }
}
// value of an "Audio: …" wave. An export uses the motion baked from the file, or silence, so its loop stays seamless
function audioWave(kind){
  if(recording?.bands) return recording.bands[kind] || 0;
  if(!AUDIO.analyser || recording) return 0;
  return kind === 'aBass' ? AUDIO.bass : kind === 'aMid' ? AUDIO.mid : kind === 'aTreble' ? AUDIO.treble : kind === 'aLevel' ? AUDIO.level : kind === 'aOnset' ? AUDIO.onset : 0;
}
// Stop invalidates in-flight permission, context resume and playback requests.
let audioRequest = 0;
async function audioConnect(kind, id, held){
  const ctx = AUDIO.ctx || (AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)());
  await ctx.resume();
  if(id !== audioRequest) return false;
  const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .5;
  const src = AUDIO.src = kind === 'file' ? ctx.createMediaElementSource(AUDIO.el) : ctx.createMediaStreamSource(AUDIO.stream);
  src.connect(an);
  if(kind === 'file'){
    src.connect(ctx.destination);
    if(!held) await AUDIO.el.play();
    else if(!(AUDIO.el.duration > 0)) await new Promise((r, no) => { AUDIO.el.onloadedmetadata = r; AUDIO.el.onerror = () => no(new Error('the browser can’t read it')); });
    if(id !== audioRequest) return false;
  }
  Object.assign(AUDIO, {analyser:an, kind, pending:'', data:new Uint8Array(an.frequencyBinCount)});
  return true;
}
function audioStop(){
  audioRequest++;
  try{ AUDIO.src?.disconnect(); }catch(e){}
  if(AUDIO.stream) AUDIO.stream.getTracks().forEach(t=>t.stop());
  if(AUDIO.el){ AUDIO.el.pause(); AUDIO.el.removeAttribute('src'); }
  if(AUDIO.url) URL.revokeObjectURL(AUDIO.url);
  Object.assign(AUDIO, {analyser:null, src:null, stream:null, el:null, file:null, url:null, kind:'', pending:'',
    data:null, wave:null, specDirty:true, hits:0, lastHit:-1e9, lately:[], onset:0, prevBass:0});
  for(const k of AUDIO_KEYS){ AUDIO[k]=0; AUDIO.peaks[k]=.05; }
  songReset(SONG);
  for(const buffer of [AUDIO.spec,AUDIO.slow,AUDIO.peak,AUDIO.hold]) buffer.fill(0);
}
// held: load the file without playing it, for the timeline to start
async function audioStart(file, held){
  audioStop();
  const id = audioRequest, kind = file ? 'file' : 'mic';
  AUDIO.pending = kind;
  try{
    if(file){
      const el = AUDIO.el = new Audio();
      AUDIO.file = file;
      el.loop = true; el.crossOrigin = 'anonymous';
      el.src = AUDIO.url = URL.createObjectURL(file);
    }else{
      if(!navigator.mediaDevices?.getUserMedia) throw new Error('This browser has no microphone access.');
      const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}});
      if(id !== audioRequest){ stream.getTracks().forEach(t=>t.stop()); return false; }
      AUDIO.stream = stream;
      for(const track of stream.getTracks()) track.addEventListener('ended',()=>{
        if(id === audioRequest){ audioStop(); buildPanel(); }
      });
    }
    return await audioConnect(kind,id,held);
  }catch(e){
    if(id !== audioRequest) return false;
    audioStop();
    if(file) throw new Error('Couldn’t play that file (' + (e.message || e) + ').');
    if(e.name === 'NotAllowedError') throw new Error('Microphone access was blocked. Try an audio file instead.');
    throw new Error('Couldn’t open the microphone (' + (e.message || e) + '). Try an audio file instead.');
  }
}
// a quick starting point: bass pulses the lens, beat hits flash the brightness
function addAudioPulse(){
  const mo = S.mo;
  mo.mods.push({tgt:'m.zoom', wave:'aBass', cyc:1, amt:.12, ph:0, on:true}, {tgt:'m.bright', wave:'aOnset', cyc:1, amt:.35, ph:0, on:true});
  mo.on = true;
}
// the four little level bars in the Motion panel
function updateAudioMeters(){
  const box = document.querySelector('.aumeters'); if(!box) return;
  for(const i of box.querySelectorAll('i')) i.style.height = (100*Math.max(0, Math.min(1, AUDIO[i.dataset.b] || 0))).toFixed(0) + '%';
}
