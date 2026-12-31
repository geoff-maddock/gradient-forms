/* ============================================================================
   HAP video, for VJ apps (#378): big files that play and jump about smoothly,
   many at once, and can keep their transparency. The encoder and the .mov writer
   are in lib/hap-encoder.js; compressing a frame takes a while, so workers do it.
   ========================================================================== */
/* @inline lib/hap-encoder.js */
const HAP_ALPHA = [['auto', 'Automatic'], ['straight', 'Keep (straight alpha)'], ['premultiplied', 'Keep (premultiplied alpha)'], ['opaque', 'None (smaller file)']];
// 'opaque', 'straight' or 'premultiplied'. Automatic keeps transparency if the look, or any clip of the timeline, has some
function hapKind(plan){
  if(EXP.hapAlpha !== 'auto') return EXP.hapAlpha;
  const on = plan.timeline ? TL.clips.some(c => alphaExport(c.look.layers).on) : alphaExport().on;
  return on ? 'straight' : 'opaque';
}
function hapNote(plan){
  const kind = hapKind(plan), some = plan.timeline ? 'Transparency depends on each clip, and gaps are black.' : alphaExport().text;
  return 'One loop without grain, for VJ apps: Resolume, VDMX, MadMapper, TouchDesigner. ' + (kind === 'opaque' ? EXP.hapAlpha === 'auto' && !plan.timeline ? some : 'Frames are opaque.'
    : plan.timeline || !alphaExport().on ? some : `Frames keep their transparency (${kind} alpha). If edges look dark or bright in your app, change how it reads the clip's alpha, or export the other kind.`);
}
/* Frames go out to a few workers and come back in order. A page that may not start workers (some viewers
   forbid it) compresses them itself, which gives the same file and holds the page up more. */
async function hapPool(w, h, kind){
  const count = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)), idle = [], spare = [], waits = new Map(), all = []; let url = '', broken = null, wake = null;
  const stir = () => { const f = wake; wake = null; if(f) f(); };
  const fail = e => { broken = broken || e; for(const j of waits.values()) j.no(broken); waits.clear(); stir(); };
  try{
    url = URL.createObjectURL(new Blob([`const enc = (${makeHapEncoder})(); onmessage = e => { const {id, px, w, h, kind} = e.data; try{ const f = enc.frame(px, w, h, kind); postMessage({id, f, px}, [f.buffer, px.buffer]); }catch(x){ postMessage({id, error: x.message}); } }; postMessage({ready: 1});`], {type: 'text/javascript'}));
    // a page's rules can refuse a worker without an error here, so each one says when it has started
    await new Promise((go, stop) => {
      setTimeout(() => stop(new Error('no worker started')), 3000);
      for(let i = 0; i < count; i++){
        const k = new Worker(url); all.push(k);
        k.onmessage = ({data}) => {
          idle.push(k); if(data.ready){ go(); stir(); return; }
          const j = waits.get(data.id); waits.delete(data.id); if(data.px) spare.push(data.px); if(j) data.error ? j.no(new Error(data.error)) : j.yes(data.f); stir();
        };
        k.onerror = e => { e.preventDefault(); stop(new Error('no worker started')); fail(new Error('a frame could not be compressed.')); };
      }
    });
  }catch(e){ all.forEach(k => k.terminate()); all.length = idle.length = 0; broken = null; }
  let id = 0;
  return {
    buffer: () => spare.pop() || new Uint8Array(w*h*4),
    // once a worker is free, hands it the picture; gives back {done}, a promise of the frame
    async send(px){
      if(!all.length){ const f = HapEnc.frame(px, w, h, kind); spare.push(px); return {done: Promise.resolve(f)}; }
      while(!idle.length && !broken) await new Promise(r => { wake = r; });
      if(broken) throw broken;
      const me = id++, k = idle.pop(), done = new Promise((yes, no) => waits.set(me, {yes, no})); done.catch(() => {});
      k.postMessage({id: me, px, w, h, kind}, [px.buffer]);
      return {done};
    },
    close(){ all.forEach(k => k.terminate()); if(url) URL.revokeObjectURL(url); },
  };
}
async function encodeHap(plan, kind){
  const {w, h, fps, total} = plan, film = new HapMov({width: w, height: h, fps, alpha: kind !== 'opaque'}), pool = await hapPool(w, h, kind), out = [], t0 = performance.now();
  try{
    await warmFeedback(plan);
    for(let i = 0; i < total; i++){
      if(exportJob.cancel) return null;
      await exportFrame(plan, i, (plan.first + i)/fps); if(exportJob.cancel) return null;
      const px = pool.buffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out.push((await pool.send(px)).done);
      while(out.length > 12) film.add(await out.shift());   // they finish out of order, and are added in it
      setProgress((i + 1)/total, `Encoding frame ${i + 1} of ${total}${timeLeft(t0, i + 1, total)}`);
      await yieldUI();
    }
    setProgress(1, 'Finishing…');
    for(const f of out) film.add(await f);
    return exportJob.cancel ? null : film.end();
  } finally { pool.close(); }
}
