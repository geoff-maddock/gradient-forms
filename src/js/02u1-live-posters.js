/* Posters that play: some of the posters in Neon crossing and Hoarding (02u-crossing.js) show the app's other forms, moving. Before the street
   is drawn, up to six forms are drawn small, each into its own layer of one texture (unit 9), and the street's shader reads them. A form runs
   a whole number of its own loops in the street's loop, so the street still closes. Nothing here runs while "Posters that play a form" is 0.
   The last choice plays the look's own layers: the ones whose eye is shut. Forms that need passes of their own (simulations, point clouds,
   trails, other posters) are left out, as six of those would cost more than the street. */
const SHOW_MAX = 6;
const SHOW_REELS = [   // [vis, preset, what to change]. All fill a tall poster and draw fast
  ['Favourites', [['streakTunnel', 0], ['patternRoom', 0], ['flower', 0], ['hug', 0], ['gradBrush', 0], ['stormGround', 0]]],
  ['Patterns', [['jaggedRings', 0], ['ribbonLoom', 0], ['signalOrchard', 0], ['opArt', 0], ['tiles', 0], ['marbling', 0]]],
  ['Tunnels', [['streakTunnel', 0], ['markerVortex', 0], ['droste', 0], ['rays', 0], ['splinters', 0], ['stormGround', 0]]],
  ['Faces and monsters', [['boneOracle', 0], ['mask', 0], ['patternRoom', 0], ['gradBrush', 0], ['watchBriar', 0], ['glyphs', 0]]],
  ['Light', [['hug', 0], ['gradLens', 0], ['iridescent', 0], ['eclipse', 0], ['metaballs', 0], ['dripCurtain', 0]]],
  ['Living things', [['flower', 0], ['jellyfish', 0], ['maw', 0], ['seashell', 0], ['julia', 0], ['bubbles', 0]]],
];
const showLooks = new Map();   // 'reel place' -> the state drawn there, made once
function showLook(reel, k){
  const key = reel + ' ' + k; let st = showLooks.get(key);
  if(!st){ const [vis, preset, p] = SHOW_REELS[reel][1][k]; st = layerFromDef({vis, preset, p, g:{grain:0}}).st; showLooks.set(key, st); }
  return st;
}
const canShow = st => { const sc = SCENES[st?.scene]; return !!sc && sc.kind !== 'fx' && !sc.sim && !sc.points && !sc.feedback && !sc.posters && !sc.strobe; };
const showsOwn = p => Math.round(+p.reel || 0) >= SHOW_REELS.length;
// what plays: [{st, rate, off}], from a reel or from the layers of this look that are switched off
function showList(p, layers){
  const own = showsOwn(p) ? layers.filter(l => layerOn(l) === false && canShow(l.st)).slice(0, SHOW_MAX) : [];
  if(own.length) return own.map(l => ({st:l.st, rate:Math.max(1, Math.round(+l.rate || 1)), off:+l.off || 0}));
  const reel = showsOwn(p) ? 0 : Math.max(0, Math.round(+p.reel || 0)); return SHOW_REELS[reel][1].map((_, k) => ({st:showLook(reel, k), rate:1, off:0}));
}
const showOnly = (p, n) => Math.min(n, Math.round(+p.solo) || 0) - 1;   // the one form that plays on all of them, or -1
const showsForms = st => !!SCENES[st.scene]?.posters && (+st.p.live > 0);
// the programs a layer needs for its posters, for whoever waits for them
function showPrograms(st, layers){
  if(!showsForms(st)) return [];
  const L = showList(st.p, layers), one = showOnly(st.p, L.length); return (one < 0 ? L : [L[one]]).map(s => s.st.scene);
}
// 'ready' when a form and all that plays on its posters can draw, else 'pending' or 'failed'
const formState = (st, layers = [], id = st.scene) => { const s = [id, ...showPrograms(st, layers)].map(programState); return s[0] !== 'ready' ? s[0] : s.includes('pending') ? 'pending' : 'ready'; };
// a layer that is switched off and still plays on a poster
const onPoster = (l, layers) => layerOn(l) === false && canShow(l.st) && layers.some(s => layerOn(s) !== false && showsForms(s.st) && showsOwn(s.st.p));
let showTex = null;   // {tex, fbs, w, h}
const showMatte = [];
function showTarget(w, h){
  if(showTex && showTex.w === w && showTex.h === h) return showTex;
  dropShows(); const tex = gl.createTexture(), fbs = [];
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(h)) + 1, gl.RGBA8, w, h, SHOW_MAX);
  for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.activeTexture(gl.TEXTURE0);
  for(let i = 0; i < SHOW_MAX; i++){ const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); fbs.push(fb); }
  return showTex = {tex, fbs, w, h};
}
function dropShows(){ if(showTex){ gl.deleteTexture(showTex.tex); showTex.fbs.forEach(f => gl.deleteFramebuffer(f)); } showTex = null; }
const showSize = (w, h) => { const t = Math.max(6, Math.min(90, Math.round(Math.min(h, w*1.25)*.42/8))); return [Math.round(t*8*.8), t*8]; };   // the biggest posters are about this tall
// draw them; before the street's own program is bound. st: the street, ep: its controls as they stand now. Returns how many there are
let showing = false;
function drawShows(st, ep, ph, now){
  if(!(ep.live > 0) || showing) return 0;
  const L = showList(ep, LAYERS), one = showOnly(ep, L.length), rate = Math.max(1, Math.round(+ep.liveRate) || 1), [w, h] = showSize(drawW(), drawH());
  const target = gl.getParameter(gl.FRAMEBUFFER_BINDING), keep = {VIEW, DETAIL, DRAW_BOX, STEER, VIEW_SHIFT, JITTER, LAYER_LOOP, grainOverride, OUT_FB};
  showing = true;
  try{
    const T = showTarget(w, h);
    VIEW = [w, h]; DETAIL = {w, h, matte:showMatte}; DRAW_BOX = STEER = null; VIEW_SHIFT = JITTER = [0, 0]; grainOverride = 0; OUT_FB = undefined;
    const loop = (keep.LAYER_LOOP || masterLoop())/rate;
    L.forEach((s, k) => {
      if(one >= 0 && k !== one) return;
      if(recording) finishProgramsNow([s.st.scene]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbs[k]); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if(programState(s.st.scene) !== 'ready'){ if(!progFailed[s.st.scene]) drawPending = true; return; }
      LAYER_LOOP = loop/s.rate; const pal = s.st.pal, at = ((ph*rate*s.rate + s.off) % 1 + 1) % 1;
      if(+ep.liveInk > .5) s.st.pal = st.pal;   // in the street's colours
      try{ drawScene(s.st, at, now); } finally { s.st.pal = pal; }
    });
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.activeTexture(gl.TEXTURE0);
  } finally { ({VIEW, DETAIL, DRAW_BOX, STEER, VIEW_SHIFT, JITTER, LAYER_LOOP, grainOverride, OUT_FB} = keep); showing = false; gl.bindFramebuffer(gl.FRAMEBUFFER, target); }
  return L.length;
}
// always on its own unit: a card refuses to draw with two kinds of texture on one
function bindShows(loc, n){
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, n && showTex ? showTex.tex : null); gl.activeTexture(gl.TEXTURE0);
  if(loc.uShows) gl.uniform1i(loc.uShows, 9); if(loc.uShowN) gl.uniform1f(loc.uShowN, n);
}
