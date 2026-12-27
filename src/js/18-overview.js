/* overview: every preset rendered live into a grid */
let overviewOn = false;
const ov = document.getElementById('ov'), octx = ov.getContext('2d');
let ovTiles = [];
// Modes: every visualizer in the sets that are on (its first preset), every preset of the current visualizer,
// built-in and your own, with the current motion and words, or every scene (its whole layer stack,
// 18e-scene-overview.js). Clicking a tile opens it.
let ovMode = ['presets', 'explore', 'scenes'].includes(SETTINGS.ovMode) ? SETTINGS.ovMode : 'all';   // or Explore combinations (18a-explore.js)
const ovStates = {};
function overviewEntries(){
  if(ovMode === 'scenes'){   // the Layers tab's list: its groups, its order, its filter; a tile's key names its cached still
    const scn = sceneList(), L = SCENE_DEFS.length;
    return sceneTileList().map(({i, group})=>({i, group, e: scn[i], label: scn[i].name, current: i === CUR_SCENE, pick: ()=>loadScene(i), key: sceneStillKey(i < L ? SCENE_DEFS[i] : USER_SCN[i - L])}));
  }
  if(ovMode === 'presets' && S){
    const sc = S.scene, mo = S.mo && S.mo.on ? S.mo : null, str = textShown(S) && S.text.str;
    return bankList(sc).map((e, i)=>{
      const key = `${sc}|${i}|${e.name}|${e.user ? 1 : 0}`;
      const st = ovStates[key] || (ovStates[key] = stateFromEntry(e, i));
      st.mo = mo ? JSON.parse(JSON.stringify(mo)) : null;   // your current motion, so the presets compare like for like
      if(st.text && str) st.text.str = str;                  // and your words, on text visualizers
      return {scene: sc, st, label: e.name, current: i === (S.bank|0), pick: ()=>loadBank(i, {instant:true}), base: {scene: sc, bank: i}, key: mo ? null : presetThumbKey(sc, i, e)};
    });
  }
  return offeredForms().map(sc=>({scene: sc, st: ovStates[sc] || (ovStates[sc] = stateFromEntry(BANKS[sc][0], 0)), label: SCENES[sc].name, current: !!S && S.scene === sc, pick: ()=>selectVisualizer(sc), base: {scene: sc, bank: 0}}));
}
// Tiles render at one pixel per CSS pixel into the bottom-left corner of the main canvas, which
// is never resized here (resizing reallocated and cleared it twice a frame), then get copied out.
function drawOverview(ph, now){
  if(ovMode === 'scenes') return drawSceneOverview();   // stills of whole stacks, a few made a frame
  const r = ov.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio||1, 2);
  const ex = ovMode === 'explore', barH = ex ? Math.max(44, ovBar.offsetHeight + 14) : 44;
  const W = Math.round(r.width*dpr), H0 = Math.round(r.height*dpr), top = Math.round(barH*dpr), H = H0 - top;   // room for the mode bar (and Explore's controls)
  if(ov.width!==W || ov.height!==H0){ ov.width=W; ov.height=H0; }
  const entries = ex ? exEntries() : overviewEntries(), n = Math.max(1, entries.length), ar = S.aspect;
  let best = null;
  for(let cols=1; cols<=n; cols++){ const rows=Math.ceil(n/cols); let tw=W/cols, th=tw/ar; if(th*rows>H){ th=H/rows; tw=th*ar; } if(!best||tw>best.tw) best={cols,rows,tw,th}; }
  const {cols,rows,tw,th} = best, gap = 4*dpr, w = Math.floor(tw-gap), h = Math.floor(th-gap);
  if(w < 2 || h < 2) return;
  const ox = Math.round((W - cols*tw)/2), oy = top + Math.round((H - rows*th)/2);   // centre the grid
  const k = Math.min((ex ? .75 : 1)/dpr, canvas.width/w, canvas.height/h);   // a layered tile renders its whole stack: a little smaller
  const rw = Math.max(1, Math.floor(w*k)), rh = Math.max(1, Math.floor(h*k));
  octx.fillStyle = '#0e0f12'; octx.fillRect(0,0,W,H0);
  octx.font = (11*dpr)+'px ui-monospace,monospace'; octx.textBaseline='top';
  octx.imageSmoothingQuality = 'high';
  ovTiles = [];
  if(ex) exScoreStep(now);   // Best picks: score a few candidates first
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  VIEW = [rw, rh];
  try{
    entries.forEach((t, i)=>{
      const x = ox + (i%cols)*tw + gap/2, y = oy + Math.floor(i/cols)*th + gap/2;
      ovTiles.push({x:x/dpr, y:y/dpr, w:w/dpr, h:h/dpr, pick: t.pick, base: t.base});
      if(t.wait){ ovLabel(t, x, y, w, h, dpr); return; }   // Explore's Best picks, still choosing
      if(t.look){ if(exDrawTile(t.look, ph, now)){ octx.drawImage(canvas, 0, canvas.height - rh, rw, rh, x, y, w, h); ovLabel(t, x, y, w, h, dpr); } return; }
      if(programState(t.scene) !== 'ready'){ if(!progFailed[t.scene]) drawPending = true; return; }   // compiling in the background
      t.st.aspect = S.aspect; simWaiting = false;
      drawScene(t.st, ph, now);
      octx.drawImage(canvas, 0, canvas.height - rh, rw, rh, x, y, w, h);
      if(!simWaiting){   // (a simulation still catching up gives no stills yet)
        if(ovMode === 'all' && !THUMBS[t.scene]) storeThumb(t.scene, canvas, 0, canvas.height - rh, rw, rh);   // the list's still, for free
        if(t.key && !PTHUMBS[t.key]){ const d = thumbData(canvas, 0, canvas.height - rh, rw, rh); if(d) PTHUMBS[t.key] = d; }   // a preset button's still (without motion, so it matches)
      }
      ovLabel(t, x, y, w, h, dpr);
    });
  } finally { VIEW = null; }
  if(ex) exSyncTiles(ovTiles); else exSyncBases(ovTiles);   // Explore's boxes, or the other modes' "Explore combinations"
}
// a tile's name in its corner (cut short to fit), and a ring round the current one
function ovLabel(t, x, y, w, h, dpr){
  if(t.current){ octx.strokeStyle = '#9fb4ff'; octx.lineWidth = 2*dpr; octx.strokeRect(x + dpr, y + dpr, w - 2*dpr, h - 2*dpr); }
  let s = t.label;
  if(octx.measureText(s).width > w - 10*dpr){ while(s.length > 1 && octx.measureText(s + '…').width > w - 10*dpr) s = s.slice(0, -1); s += '…'; }
  const m = octx.measureText(s).width;
  octx.fillStyle='rgba(0,0,0,.55)'; octx.fillRect(x, y, m+10*dpr, 16*dpr);
  octx.fillStyle='#fff'; octx.fillText(s, x+5*dpr, y+3*dpr);
}
const ovBar = document.getElementById('ovBar');
function syncOverviewBar(){
  ovBar.querySelectorAll('button').forEach(b=>{ b.classList.toggle('on', b.dataset.m === ovMode); });
  const p = ovBar.querySelector('[data-m="presets"]'); if(p && S) p.textContent = `Presets of ${SCENES[S.scene].name}`;
  syncSceneBar();
  syncExplore();
}
function setOverview(v){
  overviewOn = v; ov.hidden = !v; ovBar.hidden = !v; document.getElementById('ovBtn').classList.toggle('on', v);
  document.getElementById('ovBtn').textContent = v ? 'Close overview' : 'Overview';
  if(v) syncOverviewBar(); else syncExplore();
  syncDrawPad();
  syncFocal();
  keyLetGo(); keyShowCaps();
}
ovBar.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ ovMode = b.dataset.m; SETTINGS.ovMode = ovMode; saveSettings(); syncOverviewBar(); requestDraw(); });
document.getElementById('ovBtn').onclick = ()=>setOverview(!overviewOn);
ov.onclick = (e)=>{ if(ovMode === 'explore') return;   // Explore's tiles have their own boxes
  const r = ov.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
  const t = ovTiles.find(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h); if(!t) return; setOverview(false); t.pick(); };

