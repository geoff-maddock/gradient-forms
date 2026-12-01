/* overview: every preset rendered live into a grid */
let overviewOn = false;
const ov = document.getElementById('ov'), octx = ov.getContext('2d');
let ovTiles = [];
// Tiles render at one pixel per CSS pixel into the bottom-left corner of the main canvas, which
// is never resized here (resizing reallocated and cleared it twice a frame), then get copied out.
const ovStates = {};
function drawOverview(ph, now){
  const r = ov.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio||1, 2);
  const W = Math.round(r.width*dpr), H = Math.round(r.height*dpr);
  if(ov.width!==W || ov.height!==H){ ov.width=W; ov.height=H; }
  const n = VIS_ORDER.length, ar = S.aspect;
  let best = null;
  for(let cols=1; cols<=n; cols++){ const rows=Math.ceil(n/cols); let tw=W/cols, th=tw/ar; if(th*rows>H){ th=H/rows; tw=th*ar; } if(!best||tw>best.tw) best={cols,rows,tw,th}; }
  const {cols,tw,th} = best, gap = 4*dpr, w = Math.floor(tw-gap), h = Math.floor(th-gap);
  if(w < 2 || h < 2) return;
  const k = Math.min(1/dpr, canvas.width/w, canvas.height/h);
  const rw = Math.max(1, Math.floor(w*k)), rh = Math.max(1, Math.floor(h*k));
  const saved = S;
  octx.fillStyle = '#0e0f12'; octx.fillRect(0,0,W,H);
  octx.font = (11*dpr)+'px ui-monospace,monospace'; octx.textBaseline='top';
  octx.imageSmoothingQuality = 'high';
  ovTiles = [];
  let compiledThisFrame = 0;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  VIEW = [rw, rh];
  try{
    VIS_ORDER.forEach((scn,i)=>{
      const x = (i%cols)*tw + gap/2, y = Math.floor(i/cols)*th + gap/2;
      ovTiles.push({x:x/dpr, y:y/dpr, w:w/dpr, h:h/dpr, i});
      if(!progCache[scn]){ if(compiledThisFrame++ > 0) return; }   // compile at most one new shader per frame
      S = ovStates[scn] || (ovStates[scn] = stateFromEntry(BANKS[scn][0], 0));
      S.aspect = saved.aspect;
      drawScene(ph, now);
      octx.drawImage(canvas, 0, canvas.height - rh, rw, rh, x, y, w, h);
      const lbl = SCENES[scn].name; const m = octx.measureText(lbl).width;
      octx.fillStyle='rgba(0,0,0,.55)'; octx.fillRect(x, y, m+10*dpr, 16*dpr);
      octx.fillStyle='#fff'; octx.fillText(lbl, x+5*dpr, y+3*dpr);
    });
  } finally { S = saved; VIEW = null; }
}
function setOverview(v){
  overviewOn = v; ov.hidden = !v; document.getElementById('ovBtn').classList.toggle('on', v);
  document.getElementById('ovBtn').textContent = v ? 'Close overview' : 'Overview';
}
document.getElementById('ovBtn').onclick = ()=>setOverview(!overviewOn);
ov.onclick = (e)=>{ const r = ov.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
  const t = ovTiles.find(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h); setOverview(false); if(t) selectVisualizer(VIS_ORDER[t.i]); };

