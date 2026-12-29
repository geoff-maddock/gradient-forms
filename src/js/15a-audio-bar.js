/* ============================================================================
   The bar above the transport while sound is on: how sensitive everything is to it and,
   for an audio file, its name, where it is and a slider to move through it. With the timeline on screen the two are one clock
   (14c3-timeline-music.js), so moving the file moves the playhead to the same moment.
   ========================================================================== */
const audioBar = document.getElementById('audioBar'), audioScrub = document.getElementById('audioScrub'), audioTime = document.getElementById('audioTime');
const audioGainEl = document.getElementById('audioGain'), audioGainV = document.getElementById('audioGainV');
audioGainEl.max = AUDIO_GAIN_MAX; audioGainEl.min = 0;
// the same setting as the slider under Motion, which follows it
function setAudioGain(v){
  SETTINGS.audioGain = v; saveSettings(); audioGainV.textContent = fmt(v, .05); audioGainEl.value = v;
  for(const s of sliderReg) if(s.obj === SETTINGS && s.id === 'audioGain'){ s.r.value = v; s.t.value = fmt(v, .05); }
}
audioGainEl.oninput = () => setAudioGain(+audioGainEl.value);
document.getElementById('audioGainL').ondblclick = () => setAudioGain(1);
const audioClock = s => `${Math.floor(s/60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function audioBarStep(){
  const on = audioActive(), el = musicPlayer(), D = el?.duration, file = Number.isFinite(D);
  if(audioBar.hidden === on) audioBar.hidden = !on;
  if(!on) return;
  const name = AUDIO.kind === 'mic' ? 'Microphone' : AUDIO.file?.name || 'Audio file', label = document.getElementById('audioName'), g = audioGain();
  if(label.title !== name){ label.title = name; label.textContent = '♪ ' + name; }
  if(+audioGainEl.value !== g || !audioGainV.textContent){ audioGainEl.value = g; audioGainV.textContent = fmt(g, .05); }
  audioBar.classList.toggle('mic', !file);   // nothing to move through: the microphone, or a file with no known length
  if(!file) return;
  const at = audioAt(el);
  if(+audioScrub.max !== D) audioScrub.max = D;
  audioScrub.value = at;
  const text = `${audioClock(at)} / ${audioClock(D)}`;
  if(audioTime.textContent !== text){ audioTime.textContent = text; audioScrub.setAttribute('aria-valuetext', `${audioClock(at)} of ${audioClock(D)}`); }
}
// where the file is, in seconds: the timeline's playhead says so while it is on screen, as the file may be waiting for it
function audioAt(el){
  if(!tlPlay) return el.currentTime;
  const M = tlMusic(), p = tlHead + M.at; return M.once ? Math.min(p, el.duration) : p % el.duration;
}
function audioSeek(s){
  const el = musicPlayer(); if(!el || !Number.isFinite(el.duration)) return;
  const D = el.duration; s = Math.max(0, Math.min(D - .05, s));   // the very end would start it again
  if(!tlPlay){ el.currentTime = s; audioBarStep(); return; }
  // a file that repeats passes s more than once: the time on the timeline nearest to the playhead
  const M = tlMusic(), len = tlLength(); let t = s - M.at;
  if(!M.once){ t += D*Math.round((tlHead - t)/D); if(t < 0) t += D; if(t > len && t >= D) t -= D; }
  tlSeek(t); audioBarStep();
}
audioScrub.oninput = () => audioSeek(+audioScrub.value);
audioScrub.onkeydown = e => {
  const by = {ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30}[e.key], el = musicPlayer();
  if(!by || !el || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); e.stopPropagation(); audioSeek(audioAt(el) + by);
};
