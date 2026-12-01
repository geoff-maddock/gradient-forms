/* ============================================================================
   Audio-reactive motion. The microphone or an audio file feeds an analyser;
   each frame the spectrum becomes bass / mids / treble / level envelopes (0–1,
   levelled automatically against recent peaks) and a "beat hit" pulse when the
   bass jumps. Motion modules use them through the "Audio: …" waves. Live view
   only: exports and PNGs see audio as silence, so loops stay seamless.
   ========================================================================== */
const AUDIO_BANDS = {bass:[20, 150], mid:[150, 2000], treble:[2000, 9000]};
const AUDIO_KEYS = ['bass', 'mid', 'treble', 'level'];
const AUDIO = {ctx:null, analyser:null, src:null, stream:null, el:null, url:null, kind:'', data:null, last:0, lastHit:0,
  bass:0, mid:0, treble:0, level:0, onset:0, prevBass:0, peaks:{bass:.05, mid:.05, treble:.05, level:.05}};
const audioActive = ()=> !!AUDIO.analyser;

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
  const sens = Math.max(0, Math.min(1, +SETTINGS.audioSens >= 0 ? +SETTINGS.audioSens : .5)), shape = 2 - 1.5*sens;
  for(const k of AUDIO_KEYS){
    const p = AUDIO.peaks[k] = Math.max(.02, b[k], AUDIO.peaks[k]*(1 - dt*.25));   // peaks fade over ~4 s
    const target = Math.pow(Math.min(1, b[k]/p), shape);
    AUDIO[k] += (target - AUDIO[k])*(target > AUDIO[k] ? 1 - Math.exp(-dt*40) : 1 - Math.exp(-dt*6));
  }
  const flux = (b.bass - AUDIO.prevBass)/AUDIO.peaks.bass; AUDIO.prevBass = b.bass;
  AUDIO.onset *= Math.exp(-dt*7);
  if(flux > .12 && now - AUDIO.lastHit > 120){ AUDIO.onset = 1; AUDIO.lastHit = now; }
}
// value of an "Audio: …" wave; silence while exporting, so exported loops stay seamless
function audioWave(kind){
  if(!AUDIO.analyser || recording) return 0;
  return kind === 'aBass' ? AUDIO.bass : kind === 'aMid' ? AUDIO.mid : kind === 'aTreble' ? AUDIO.treble : kind === 'aLevel' ? AUDIO.level : kind === 'aOnset' ? AUDIO.onset : 0;
}
async function audioConnect(src, kind){
  const ctx = AUDIO.ctx || (AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)());
  await ctx.resume();
  const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .5;
  src.connect(an);
  if(kind === 'file') src.connect(ctx.destination);   // you hear the file; the microphone isn't played back
  Object.assign(AUDIO, {analyser: an, src, kind, data: new Uint8Array(an.frequencyBinCount), peaks: {bass:.05, mid:.05, treble:.05, level:.05}, prevBass: 0});
}
function audioStop(){
  try{ if(AUDIO.src) AUDIO.src.disconnect(); }catch(e){}
  if(AUDIO.stream) AUDIO.stream.getTracks().forEach(t=>t.stop());
  if(AUDIO.el){ AUDIO.el.pause(); AUDIO.el.removeAttribute('src'); }
  if(AUDIO.url) URL.revokeObjectURL(AUDIO.url);
  Object.assign(AUDIO, {analyser: null, src: null, stream: null, el: null, url: null, kind: ''});
}
async function audioStartMic(){
  audioStop();
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser has no microphone access.');
  let stream;
  try{ stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}}); }
  catch(e){ throw new Error(e && e.name === 'NotAllowedError' ? 'The microphone is blocked here (this page or browser didn’t allow it). Try an audio file instead.' : 'Couldn’t open the microphone (' + (e && e.name || e) + '). Try an audio file instead.'); }
  AUDIO.stream = stream;
  const ctx = AUDIO.ctx || (AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)());
  await audioConnect(ctx.createMediaStreamSource(stream), 'mic');
}
async function audioStartFile(file){
  audioStop();
  const el = new Audio(), url = URL.createObjectURL(file);
  el.src = url; el.loop = true; el.crossOrigin = 'anonymous';
  AUDIO.el = el; AUDIO.url = url;
  const ctx = AUDIO.ctx || (AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)());
  await audioConnect(ctx.createMediaElementSource(el), 'file');
  await el.play();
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
