/* Which video file a layer shows, which part of it and how it is timed. The files and their players are in 11b-video.js. */
const VIDEO_TYPES = /\.(mp4|m4v|mov|webm|mkv|ogv)$/i;
const isVideoFile = f => /^video\//.test(f.type) || VIDEO_TYPES.test(f.name);
const videoSeconds = new WeakMap();   // st → how far into its timeline clip the picture is (animateClip, 14d-timeline.js)
function cleanVideo(o){
  if(!o || typeof o !== 'object' || typeof o.id !== 'string' || !/^[a-z0-9]{6,32}$/.test(o.id)) return null;
  const n = (v, lo, hi, d) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d, dur = n(o.dur, 0, 360000, 0);
  const from = n(o.from, 0, Math.max(0, dur - .05), 0), to = n(o.to, 0, dur, 0);
  return {id: o.id, name: typeof o.name === 'string' ? o.name.slice(0, 200) : '', dur, from, to: to > from + .04 ? to : 0,
    speed: n(o.speed, .1, 8, 1), fit: o.fit ? 1 : 0, times: Math.round(n(o.times, 1, 32, 1))};   // to 0: the end; fit: plays `times` over in each loop
}
const videoSpan = v => { const len = (v.to || v.dur) - v.from; return {a: v.from, len: len > .04 ? len : Math.max(.04, v.dur)}; };
// where in the file it is: at phase ph of its layer, or after so many seconds
function videoAt(v, ph, seconds){
  const {a, len} = videoSpan(v), wrap = (x, m) => ((x % m) + m) % m;
  return a + (v.fit ? wrap(ph*v.times, 1)*len : wrap(seconds*v.speed, len));
}

