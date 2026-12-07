/* overview: every preset rendered live into a grid */
let overviewOn = false;
const ov = document.getElementById('ov'), octx = ov.getContext('2d');
let ovTiles = [];
// Two modes: every visualizer (its first preset), or every preset of the current visualizer,
// built-in and your own, with the current motion and words. Clicking a tile opens it.
let ovMode = SETTINGS.ovMode === 'presets' ? 'presets' : 'all';
const ovStates = {};
function overviewEntries(){
  if(ovMode === 'presets' && S){
    const sc = S.scene, mo = S.mo && S.mo.on ? S.mo : null, str = S.text && S.text.str;
    return bankList(sc).map((e, i)=>{
      const key = `${sc}|${i}|${e.name}|${e.user ? 1 : 0}`;
      const st = ovStates[key] || (ovStates[key] = stateFromEntry(e, i));
      st.mo = mo ? JSON.parse(JSON.stringify(mo)) : null;   // your current motion, so the presets compare like for like
      if(st.text && str) st.text.str = str;                  // and your words, on text visualizers
      return {scene: sc, st, label: e.name, current: i === (S.bank|0), pick: ()=>loadBank(i, {instant:true}), key: mo ? null : presetThumbKey(sc, i, e)};
    });
  }
  return PICK_ORDER().map(sc=>({scene: sc, st: ovStates[sc] || (ovStates[sc] = stateFromEntry(BANKS[sc][0], 0)), label: SCENES[sc].name, current: !!S && S.scene === sc, pick: ()=>selectVisualizer(sc)}));
}
// Tiles render at one pixel per CSS pixel into the bottom-left corner of the main canvas, which
// is never resized here (resizing reallocated and cleared it twice a frame), then get copied out.
function drawOverview(ph, now){
  const r = ov.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio||1, 2);
  const W = Math.round(r.width*dpr), H0 = Math.round(r.height*dpr), top = Math.round(44*dpr), H = H0 - top;   // room for the mode bar
  if(ov.width!==W || ov.height!==H0){ ov.width=W; ov.height=H0; }
  const entries = overviewEntries(), n = Math.max(1, entries.length), ar = S.aspect;
  let best = null;
  for(let cols=1; cols<=n; cols++){ const rows=Math.ceil(n/cols); let tw=W/cols, th=tw/ar; if(th*rows>H){ th=H/rows; tw=th*ar; } if(!best||tw>best.tw) best={cols,rows,tw,th}; }
  const {cols,rows,tw,th} = best, gap = 4*dpr, w = Math.floor(tw-gap), h = Math.floor(th-gap);
  if(w < 2 || h < 2) return;
  const ox = Math.round((W - cols*tw)/2), oy = top + Math.round((H - rows*th)/2);   // centre the grid
  const k = Math.min(1/dpr, canvas.width/w, canvas.height/h);
  const rw = Math.max(1, Math.floor(w*k)), rh = Math.max(1, Math.floor(h*k));
  octx.fillStyle = '#0e0f12'; octx.fillRect(0,0,W,H0);
  octx.font = (11*dpr)+'px ui-monospace,monospace'; octx.textBaseline='top';
  octx.imageSmoothingQuality = 'high';
  ovTiles = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  VIEW = [rw, rh];
  try{
    entries.forEach((t, i)=>{
      const x = ox + (i%cols)*tw + gap/2, y = oy + Math.floor(i/cols)*th + gap/2;
      ovTiles.push({x:x/dpr, y:y/dpr, w:w/dpr, h:h/dpr, pick: t.pick});
      if(programState(t.scene) !== 'ready'){ if(!progFailed[t.scene]) drawPending = true; return; }   // compiling in the background
      t.st.aspect = S.aspect; simWaiting = false;
      drawScene(t.st, ph, now);
      octx.drawImage(canvas, 0, canvas.height - rh, rw, rh, x, y, w, h);
      if(!simWaiting){   // (a simulation still catching up gives no stills yet)
        if(ovMode === 'all' && !THUMBS[t.scene]) storeThumb(t.scene, canvas, 0, canvas.height - rh, rw, rh);   // the list's still, for free
        if(t.key && !PTHUMBS[t.key]){ const d = thumbData(canvas, 0, canvas.height - rh, rw, rh); if(d) PTHUMBS[t.key] = d; }   // a preset button's still (without motion, so it matches)
      }
      if(t.current){ octx.strokeStyle = '#9fb4ff'; octx.lineWidth = 2*dpr; octx.strokeRect(x + dpr, y + dpr, w - 2*dpr, h - 2*dpr); }
      const m = octx.measureText(t.label).width;
      octx.fillStyle='rgba(0,0,0,.55)'; octx.fillRect(x, y, m+10*dpr, 16*dpr);
      octx.fillStyle='#fff'; octx.fillText(t.label, x+5*dpr, y+3*dpr);
    });
  } finally { VIEW = null; }
}
const ovBar = document.getElementById('ovBar');
function syncOverviewBar(){
  ovBar.querySelectorAll('button').forEach(b=>{ b.classList.toggle('on', b.dataset.m === ovMode); });
  const p = ovBar.querySelector('[data-m="presets"]'); if(p && S) p.textContent = `Presets of ${SCENES[S.scene].name}`;
}
function setOverview(v){
  overviewOn = v; ov.hidden = !v; ovBar.hidden = !v; document.getElementById('ovBtn').classList.toggle('on', v);
  document.getElementById('ovBtn').textContent = v ? 'Close overview' : 'Overview';
  if(v) syncOverviewBar();
}
ovBar.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ ovMode = b.dataset.m; SETTINGS.ovMode = ovMode; saveSettings(); syncOverviewBar(); requestDraw(); });
document.getElementById('ovBtn').onclick = ()=>setOverview(!overviewOn);
ov.onclick = (e)=>{ const r = ov.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
  const t = ovTiles.find(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h); if(!t) return; setOverview(false); t.pick(); };

