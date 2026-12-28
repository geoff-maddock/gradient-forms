/* ============================================================================
   Overview's Scenes mode: every scene, starters and your own, as a still of its
   whole layer stack, in the Layers tab's groups and order and through its filter
   (the two filter boxes are one filter), the groups flowing on one after
   another with their names above. Stills are drawn a few a frame into the canvas corner, as the other
   tiles are, copied out and kept for the session, keyed by the scene and the
   frame shape, so the grid fills in quickly and costs almost nothing after.
   Clicking a tile loads the scene; , and . step through the list.
   ========================================================================== */
const SCN_STILLS = new Map();   // key → {c: canvas, w, h}
const SCN_BUILDS = new Map();   // key → layers still being drawn (a simulation takes a few goes to catch up)
const SCN_PER_FRAME = 2;        // stills made per frame at most
const scnIds = new WeakMap(); let scnIdN = 0;
// a scene's still key: the scene itself (your scenes by identity: saving over one makes a new one) and the shape it's drawn in
function sceneStillKey(src){
  if(!scnIds.has(src)) scnIds.set(src, ++scnIdN);
  return scnIds.get(src) + '|' + (+src.aspect || +(S && S.aspect) || 1).toFixed(4);
}
// the widest tiles (aspect ar) that fit W × H with the groups (counts[g] tiles each) flowing on one after another:
// a free cell between groups, a group that would start with fewer than min(its size, 3) cells left in a row starts the
// next row, and every row has a hdr-high band above it for the names of the groups that start in it. Pure.
function ovGroupGrid(counts, W, H, ar, hdr){
  const total = counts.reduce((n, c)=>n + c, 0);
  if(!total) return null;
  let best = null;
  for(let cols = 1; cols <= total + counts.length; cols++){
    const cells = []; let pos = 0;
    counts.forEach((c, g)=>{
      if(!c) return;
      if(pos % cols){ pos++; if(pos % cols && cols - pos % cols < Math.min(c, 3)) pos += cols - pos % cols; }
      for(let k = 0; k < c; k++, pos++) cells.push({g, k, col: pos % cols, row: Math.floor(pos/cols)});
    });
    const rows = Math.ceil(pos/cols);
    let tw = W/cols, th = tw/ar;
    if((th + hdr)*rows > H){ th = H/rows - hdr; tw = th*ar; }
    if(th <= 0) continue;
    if(!best || tw > best.tw + 1e-9) best = {cols, rows, tw, th, cells, height: rows*(th + hdr)};
  }
  return best;
}
function freeSceneBuild(L){
  for(const l of L){
    simDrop(l.st);
    if(l._fb){ for(const f of [...l._fb.set, ...(l._fb.below || [])]){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); } delete l._fb; }   // a trail effect's own buffers
  }
}
// one scene's still at rw × rh: a canvas, null while a shader compiles or a simulation catches up, false if it can't be drawn
function sceneStill(t, rw, rh){
  let L = SCN_BUILDS.get(t.key);
  if(!L){ try{ L = sceneLayers(t.e); }catch(e){ return false; } if(!L.length) return false; SCN_BUILDS.set(t.key, L); }
  const states = layerPrograms(L).map(programState);
  if(states.includes('failed')){ SCN_BUILDS.delete(t.key); freeSceneBuild(L); return false; }
  if(states.includes('pending')){ drawPending = true; return null; }
  const ar = +t.e.aspect || S.aspect;
  for(const l of L) l.st.aspect = ar;
  const keep = {L: LAYERS, A: ACTIVE, S, out: OUT_FB, v: VIEW};
  try{
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    LAYERS = L; ACTIVE = L.length - 1; S = L[ACTIVE].st; OUT_FB = null; VIEW = [rw, rh]; simWaiting = false;   // (Solo only ever names a layer of yours, so none of these)
    drawStack(.2, 0);   // the same moment the visualizer list's stills show
  } catch(e){ SCN_BUILDS.delete(t.key); freeSceneBuild(L); return false; }
  finally { LAYERS = keep.L; ACTIVE = keep.A; S = keep.S; OUT_FB = keep.out; VIEW = keep.v; }
  if(simWaiting){ requestDraw(); return null; }   // the same layers next frame
  const c = document.createElement('canvas'); c.width = rw; c.height = rh;
  c.getContext('2d').drawImage(canvas, 0, canvas.height - rh, rw, rh, 0, 0, rw, rh);
  SCN_BUILDS.delete(t.key); freeSceneBuild(L);
  return {c, w: rw, h: rh};
}
function drawSceneOverview(){
  const r = ov.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio||1, 2), barH = Math.max(44, ovBar.offsetHeight + 14);
  const W = Math.round(r.width*dpr), H0 = Math.round(r.height*dpr), top = Math.round(barH*dpr), H = H0 - top;
  if(ov.width!==W || ov.height!==H0){ ov.width=W; ov.height=H0; }
  octx.fillStyle = '#0e0f12'; octx.fillRect(0,0,W,H0);
  octx.font = (11*dpr)+'px ui-monospace,monospace'; octx.textBaseline='top'; octx.imageSmoothingQuality = 'high';
  ovTiles = [];
  const entries = overviewEntries(), groups = [];
  for(const t of entries){ const G = groups[groups.length - 1]; if(G && G.name === t.group) G.items.push(t); else groups.push({name: t.group, items: [t]}); }
  const say = m => { octx.fillStyle = '#8a8f9c'; octx.textAlign = 'center'; octx.fillText(m, W/2, top + 24*dpr); octx.textAlign = 'start'; };
  if(!entries.length){ say(SC_FILTER.trim() ? 'No scene matches the filter.' : 'No scenes yet.'); exSyncBases(ovTiles); return; }
  const hdr = Math.round(18*dpr), gap = 4*dpr, g = ovGroupGrid(groups.map(G => G.items.length), W, H, S.aspect, hdr);
  if(!g) return;
  const w = Math.floor(g.tw - gap), h = Math.floor(g.th - gap);
  if(w < 2 || h < 2) return;
  const k = Math.min(1/dpr, canvas.width/w, canvas.height/h);   // one pixel per CSS pixel, no bigger than the canvas corner
  const ox = Math.round((W - g.cols*g.tw)/2), oy = top + Math.max(0, Math.round((H - g.height)/2)), rowH = g.th + hdr;
  let made = 0, todo = 0, at = 0;
  groups.forEach((G, gi)=>G.items.forEach((t, j)=>{
    const c = g.cells[at++], x = ox + c.col*g.tw + gap/2, ty = oy + c.row*rowH + hdr + gap/2;
    if(j === 0){   // the group's name over its first tiles, cut short to the tiles it has in this row
      const room = Math.min(G.items.length, g.cols - c.col)*g.tw - gap; let s = G.name;
      if(octx.measureText(s).width > room){ while(s.length > 1 && octx.measureText(s + '…').width > room) s = s.slice(0, -1); s += '…'; }
      octx.fillStyle = '#8a8f9c'; octx.fillText(s, x, ty - hdr + 4*dpr);
    }
    ovTiles.push({x: x/dpr, y: ty/dpr, w: w/dpr, h: h/dpr, pick: t.pick});
    // the scene's own frame shape, fitted inside the tile
    const ar = +t.e.aspect || S.aspect, fw = ar > w/h ? w : Math.round(h*ar), fh = ar > w/h ? Math.round(w/ar) : h;
    const rw = Math.max(1, Math.floor(fw*k)), rh = Math.max(1, Math.floor(fh*k));
    let s = SCN_STILLS.get(t.key);
    if(!s || s.w < rw*.8){   // none yet, or made for a much smaller tile
      if(made < SCN_PER_FRAME){ made++; const n = sceneStill(t, rw, rh); if(n) SCN_STILLS.set(t.key, s = n); else if(n === null) todo++; }
      else todo++;
    }
    octx.fillStyle = '#16181d'; octx.fillRect(x, ty, w, h);
    if(s) octx.drawImage(s.c, 0, 0, s.w, s.h, x + Math.round((w - fw)/2), ty + Math.round((h - fh)/2), fw, fh);
    ovLabel(t, x, ty, w, h, dpr);
  }));
  if(todo) requestDraw();   // more stills to make: draw again next frame, even while paused
  exSyncBases(ovTiles);     // the boxes over the tiles take the clicks
}
// the filter under the mode buttons: shown in Scenes mode, the same text as the Layers tab's
const ovScBar = document.getElementById('ovScBar'), ovScFilter = document.getElementById('ovScFilter');
function syncSceneBar(){
  const on = ovMode === 'scenes'; ovScBar.hidden = !on;
  if(!on) return;
  if(ovScFilter.value !== SC_FILTER) ovScFilter.value = SC_FILTER;
  const n = sceneTileList().length, all = sceneList().length;
  document.getElementById('ovScCount').textContent = SC_FILTER.trim() ? `${n} of ${all}` : n < all ? `${n} of ${all}: the rest use sets that are off` : `${all} scenes`;
}
ovScFilter.oninput = ()=>{
  SC_FILTER = ovScFilter.value; syncSceneBar(); requestDraw();
  const f = document.getElementById('scFilter');   // the list in Browse follows
  if(f){ f.value = SC_FILTER; renderSceneGroups(document.getElementById('scGroups')); }
};
ovScFilter.onkeydown = e=>{
  if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); if(ovScFilter.value){ ovScFilter.value = ''; ovScFilter.oninput(); } else ovScFilter.blur(); }
  else if(e.key === 'Enter'){ e.preventDefault(); const t = sceneTileList()[0]; if(t){ setOverview(false); loadScene(t.i); } }   // the first match
};
