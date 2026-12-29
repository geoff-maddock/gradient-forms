// Runs inside the page (added with addScriptTag): draws the app's own looks one frame at a time and measures
// them. The app's globals (gl, canvas, draw, LAYERS, S…) are in scope, as this is another classic script.
window.RT = (() => {
  // The app compiles shaders and draws from tick(); stop it, so nothing else touches the canvas while we measure.
  const appTick = tick;
  const hold = () => { window.tick = () => {}; };
  const release = () => { window.tick = appTick; lastNow = performance.now(); requestAnimationFrame(tick); };
  const size = (long, ar) => {
    canvas.width = Math.max(8, Math.round(ar >= 1 ? long : long*ar)); canvas.height = Math.max(8, Math.round(ar >= 1 ? long/ar : long));
  };
  async function compile(ids){
    // the app gives up after three minutes. On GitHub's Windows machines, which draw in software, two of the biggest shaders side by side can take
    // that long, and the compile goes on in the browser: wait for it once more. One that is really stuck or broken still fails
    await waitForPrograms(ids).catch(() => waitForPrograms(ids));
    const bad = ids.filter(id => progFailed[id]);
    if(bad.length) throw new Error('shader failed: ' + bad.map(id => id + '\n' + progFailed[id]).join('\n'));
  }
  // one frame at phase ph as RGBA bytes
  function frame(ph, now = 0){
    simExact = true;   // a simulation steps all the way to this frame, as an export does
    try{ draw(((ph % 1) + 1) % 1, now); } finally { simExact = false; }
    const px = new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const e = gl.getError();
    if(e) throw new Error('WebGL error 0x' + e.toString(16));
    return px;
  }
  // mean absolute difference per channel, 0-255
  function diff(a, b){ let s = 0; for(let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s/a.length; }
  function maxDiff(a, b){ let m = 0; for(let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; }
  // maxDiff for pictures that should be the same. Firefox on a Mac draws through Apple's OpenGL, which rounds one drawing
  // of a picture differently from the next, so there a hard edge may move in one pixel of a thousand
  const FIREFOX = /Firefox\//.test(navigator.userAgent);
  function apart(a, b){
    if(!FIREFOX) return maxDiff(a, b);
    const n = new Uint32Array(256); for(let i = 0; i < a.length; i++) n[Math.abs(a[i] - b[i])]++;
    let left = a.length/1000, d = 255; while(d > 0 && (left -= n[d]) >= 0) d--;
    return d > 2 ? d : 0;
  }
  // standard deviation of the colour channels: 0 for one flat colour
  function spread(px){
    let worst = 0;
    for(let c = 0; c < 3; c++){
      let s = 0, q = 0; const n = px.length/4;
      for(let i = c; i < px.length; i += 4){ s += px[i]; q += px[i]*px[i]; }
      worst = Math.max(worst, Math.sqrt(Math.max(0, q/n - (s/n)**2)));
    }
    return worst;
  }
  const shot = () => canvas.toDataURL('image/png');   // straight after a draw, before the browser clears the canvas
  // a visualizer's first preset by itself; an effect goes over a plain base layer
  function vis(id, preset = 0){
    const layer = (v, p) => ({vis: v, preset: p, blend: 0, key: 0});
    const defs = isFx(id) ? [layer('streakTunnel', 0), layer(id, preset)] : [layer(id, preset)];
    setLayers(defs.map(layerFromDef), defs.length - 1);
  }
  function scene(name){
    const i = SCENE_DEFS.findIndex(s => s.name === name);
    if(i < 0) throw new Error('no scene called ' + name);
    loadScene(i);
  }
  // a mono 16-bit WAV file from x(seconds), so exports can be checked against a sound we know
  function wav(seconds, x, rate = 48000){
    const n = Math.round(seconds*rate), b = new DataView(new ArrayBuffer(44 + n*2)), text = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); b.setUint32(4, 36 + n*2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate*2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, n*2, true);
    for(let i = 0; i < n; i++) b.setInt16(44 + i*2, Math.max(-1, Math.min(1, x(i/rate)))*32767, true);
    return new File([b.buffer], 'test.wav', {type: 'audio/wav'});
  }
  // a low thump at each of the times given
  const thumps = times => t => times.reduce((s, at) => s + (t >= at && t < at + .12 ? Math.cos(2*Math.PI*70*(t - at))*Math.exp(-(t - at)*25)*.9 : 0), 0);
  // when each thump starts in decoded sound: the first loud sample after a quiet stretch
  function onsets(data, rate, level = .3){
    const out = []; let last = -1e9;
    for(let i = 0; i < data.length; i++) if(Math.abs(data[i]) > level){ if(i - last > rate*.2) out.push(i/rate); last = i; }
    return out;
  }
  return {wav, thumps, onsets, hold, release, size, compile, frame, diff, maxDiff, apart, FIREFOX, spread, shot, vis, scene};
})();
