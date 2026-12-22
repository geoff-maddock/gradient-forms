/* ============================================================================
   Soundtrack for MP4 / WebM exports. The loaded audio file is decoded once and
   rendered from 0 s at normal speed; if the video is longer it repeats, or plays
   once and leaves silence. The baked motion bands use the same timing, so picture
   and sound line up. Playback speed changes the picture only.
   ========================================================================== */
const SOUND_RATE = 48000;   // Opus needs it, AAC takes it
const SOUND_CODECS = {
  mp4:  [{mux:'aac', codec:'mp4a.40.2'}, {mux:'opus', codec:'opus'}],   // some browsers have no AAC encoder
  webm: [{mux:'A_OPUS', codec:'opus'}],
};
const soundWanted = fmt => !!(EXP.sound && AUDIO.file && SOUND_CODECS[fmt]);
// the first codec this browser can encode for the format, or null
async function soundCodec(fmt){
  if(typeof window.AudioEncoder !== 'function' || typeof window.AudioData !== 'function') return null;
  for(const {mux, codec} of SOUND_CODECS[fmt]){
    const config = {codec, sampleRate:SOUND_RATE, numberOfChannels:2, bitrate:192000};
    try{ if((await AudioEncoder.isConfigSupported(config)).supported) return {mux, config}; }catch(e){}
  }
  return null;
}
async function soundNote(fmt){
  if(!hasWebCodecs) return '';   // the real-time recorder picks its own codec
  const c = await soundCodec(fmt);
  if(!c) return `This browser cannot encode sound for ${fmt.toUpperCase()}. Untick the soundtrack for a silent video, or export in current Chrome, Edge or Firefox.`;
  if(c.mux === 'opus') return 'This browser has no AAC encoder, so the MP4 will carry Opus sound, which some players and editors cannot read.';
  return '';
}
async function decodeTrack(file){
  try{ return await new OfflineAudioContext(2, 1, SOUND_RATE).decodeAudioData(await file.arrayBuffer()); }
  catch(e){ throw new Error('the audio file could not be decoded (' + (e.message || e) + ').'); }
}
// exactly `seconds` of stereo sound, with a 5 ms fade so a cut mid-track does not click
async function renderSound(track, seconds, repeat){
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.round(seconds*SOUND_RATE)), SOUND_RATE);
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = track; src.loop = repeat;
  gain.gain.setValueAtTime(1, Math.max(0, seconds - .005));
  gain.gain.linearRampToValueAtTime(0, seconds);
  src.connect(gain); gain.connect(ctx.destination); src.start(0);
  return ctx.startRendering();
}
// for a track that plays once: the baked motion goes quiet with it instead of wrapping round
function silenceAfter(frames, seconds){
  const quiet = {aBass:0, aMid:0, aTreble:0, aLevel:0, aOnset:0}, out = frames.slice();
  while(out.length < seconds*100 + 1) out.push(quiet);
  return Object.assign(out, {seconds: out.length/100});
}
// feed(t) encodes the sound up to t seconds, so it interleaves with the video frames in the file
function soundEncoder(sound, config, onChunk){
  const left = sound.getChannelData(0), right = sound.getChannelData(1), STEP = 4800;
  let at = 0, err = null;
  const enc = new AudioEncoder({output:onChunk, error:e=>{ err = e; }});
  const check = ()=>{ if(err) throw new Error('sound encoding failed (' + (err.message || err) + ').'); };
  try{ enc.configure(config); }catch(e){ err = e; check(); }
  return {
    feed(t){
      check();
      const end = Math.min(sound.length, Math.round(t*SOUND_RATE));
      while(at < end){
        const n = Math.min(STEP, end - at), data = new Float32Array(n*2);
        data.set(left.subarray(at, at + n)); data.set(right.subarray(at, at + n), n);
        const chunk = new AudioData({format:'f32-planar', sampleRate:SOUND_RATE, numberOfFrames:n, numberOfChannels:2, timestamp:Math.round(at*1e6/SOUND_RATE), data});
        try{ enc.encode(chunk); }finally{ chunk.close(); }
        at += n;
      }
    },
    async finish(){ this.feed(Infinity); try{ await enc.flush(); }catch(e){ err = err || e; } check(); },
    close(){ if(enc.state !== 'closed') enc.close(); },
  };
}
