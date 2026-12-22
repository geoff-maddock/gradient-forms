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
    await waitForPrograms(ids);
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
  return {hold, release, size, compile, frame, diff, maxDiff, spread, shot, vis, scene};
})();
