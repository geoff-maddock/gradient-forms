/* ============================================================================
   Layers: stack several visualizers (each a full state with its own preset,
   palette, text and motion) and composite them bottom to top. The panel edits
   the selected layer. Every layer runs a whole number of times per loop of the
   bottom layer, so the stack still loops seamlessly.
   ========================================================================== */
const BLENDS = ['Normal','Add','Screen','Multiply','Overlay','Soft light','Difference','Exclusion','Lighten','Darken',
  'Stencil: show below through this','Knockout: cut this out of below','Colour dodge'];
const LAYER_KEYS = ['blend','opacity','key','soft','kinv','scale','x','y','rate','off','on','palLink','palTurn'];
const LAYER_DEFS = [
  ['opacity','Opacity',0,1,.01,1],
  ['key','Key out darks',0,1,.005,0],
  ['soft','Key softness',0,.5,.005,.05],
  ['kinv','Key out lights instead',0,1,1,0,B],
  ['scale','Scale',.1,3,.01,1],
  ['x','Offset X',-2,2,.005,0],
  ['y','Offset Y',-2,2,.005,0],
  ['rate','Loops per main loop',1,8,1,1,I],
  ['off','Time offset',0,1,.01,0],
];
function newLayer(st, o){ return Object.assign({st, blend:2, opacity:1, key:.06, soft:.05, kinv:0, scale:1, x:0, y:0, rate:1, off:0, on:true, palLink:0, palTurn:0}, o || {}); }
const BOTTOM = {blend:0, key:0};
function layerProps(l){ const o = {}; for(const k of LAYER_KEYS) if(l[k] !== undefined) o[k] = l[k]; return o; }
let LAYERS = [], ACTIVE = 0, CUR_SCENE = -1;
const layered = ()=> LAYERS.length > 1;
function masterLoop(){ return layered() ? +LAYERS[0].st.g.loop : +S.g.loop; }
function activeState(){ return LAYERS[ACTIVE] ? LAYERS[ACTIVE].st : S; }

/* starter scenes: layers reference a visualizer's preset bank; mo = motion set to switch on */
const SCENE_DEFS = [
  {name:'Neon over vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM, opacity:.6},
    {vis:'textNeon', preset:0, blend:2, key:0, bg:{mode:2}, txt:{str:'VORTEX'}, p:{tsize:1, tube:.04, glow:1.6}}]},
  {name:'Type window', layers:[
    {vis:'streaks', preset:0, ...BOTTOM, mo:4},
    {vis:'textDissolve', preset:0, blend:10, key:0, bg:{mode:2}, txt:{str:'WARP'}, p:{tsize:.95}}]},
  {name:'Storm in space', layers:[
    {vis:'cubeField', preset:0, ...BOTTOM},
    {vis:'electricCube', preset:0, blend:2, key:.05, soft:.05, scale:.8, mo:1}]},
  {name:'Synth sphere', layers:[
    {vis:'textSynth', preset:1, ...BOTTOM, txt:{str:'NIGHT\nDRIVE'}},
    {vis:'retroGrid', preset:0, blend:2, key:.04, soft:.04, scale:.34, y:.68}]},
  {name:'Kaleido lattice', layers:[
    {vis:'minimalLattice', preset:2, ...BOTTOM},
    {vis:'streaks', preset:2, blend:6, key:0, opacity:.7, mo:5}]},
  {name:'Rave stack', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'petalVortex', preset:3, blend:0, key:.08, soft:.05, mo:2},
    {vis:'textGlitch', preset:1, blend:11, key:0, bg:{mode:2}, txt:{str:'RAVE'}, p:{tsize:1.35}}]},
  {name:'Tinted specimens', layers:[
    {vis:'glyphSynth', preset:0, ...BOTTOM},
    {vis:'gradField', preset:0, blend:3, key:0}]},
  {name:'Sigil on gradient', layers:[
    {vis:'gradField', preset:4, ...BOTTOM},
    {vis:'sigil', preset:0, blend:0, key:0, bg:{mode:2}}]},
  {name:'Kaleido bloom flowers', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'fxKaleido', preset:1, blend:0, key:0}]},
  {name:'LED wall rave', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'fxPixel', preset:1, blend:0, key:0}]},
  {name:'Glitch fringe', layers:[
    {vis:'textGlitch', preset:0, ...BOTTOM},
    {vis:'fxRgb', preset:3, blend:0, key:0}]},
  {name:'Whirlpool sigil', layers:[
    {vis:'sigil', preset:0, ...BOTTOM},
    {vis:'fxDisplace', preset:2, blend:0, key:0, p:{amount:.35}}]},
  {name:'Wireframe tunnel', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'fxWire', preset:3, blend:0, key:0}]},
  {name:'Spotlit vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'gradField', preset:5, blend:5, key:0, opacity:.85}]},
  {name:'Ripple rings', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'shape', preset:3, blend:0, key:0}]},
  {name:'Halftone vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'lines', preset:2, blend:3, key:0, p:{spacing:.03}}]},
  {name:'Tunnel EQ', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'spectrum', preset:2, blend:2, key:0}]},
  {name:'Truchet glow', layers:[
    {vis:'gradField', preset:4, ...BOTTOM},
    {vis:'truchet', preset:5, blend:0, key:0}]},
  {name:'Comet over vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'lissajous', preset:4, blend:2, key:0}]},
  {name:'Feeding ground', layers:[
    {vis:'maw', preset:4, ...BOTTOM},
    {vis:'fxKaleido', preset:2, blend:0, key:0}]},
  {name:'Julia mandala', layers:[
    {vis:'julia', preset:1, ...BOTTOM},
    {vis:'fxKaleido', preset:0, blend:0, key:0}]},
  {name:'Glass vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'voronoi', preset:3, blend:2, key:0}]},
  {name:'Blob tunnel', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'metaballs', preset:3, blend:2, key:0}]},
  {name:'Fractal wormhole', layers:[
    {vis:'fractal', preset:4, ...BOTTOM},
    {vis:'streakTunnel', preset:0, blend:2, key:0}]},
  {name:'Droste bloom', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'fxDroste', preset:0, blend:0, key:0}]},
  {name:'Hyperbolic portal', layers:[
    {vis:'streakTunnel', preset:0, ...BOTTOM},
    {vis:'hyperbolic', preset:5, blend:0, key:0}]},
  {name:'Bubbles over Julia', layers:[
    {vis:'julia', preset:0, ...BOTTOM},
    {vis:'iridescent', preset:1, blend:0, key:0}]},
  {name:'Ferro bloom', layers:[
    {vis:'ferrofluid', preset:0, ...BOTTOM},
    {vis:'fxKaleido', preset:0, blend:0, key:0}]},
  {name:'Singing soap', layers:[
    {vis:'iridescent', preset:0, ...BOTTOM},
    {vis:'cymatics', preset:4, blend:2, key:0}]},
  {name:'Op pulse', layers:[
    {vis:'opArt', preset:2, ...BOTTOM},
    {vis:'opArt', preset:5, blend:2, key:0}]},
  {name:'Cathedral foam', layers:[
    {vis:'gyroid', preset:0, ...BOTTOM},
    {vis:'iridescent', preset:5, blend:0, key:0, bg:{mode:2}}]},
  {name:'Abyss glow', layers:[
    {vis:'gradField', preset:4, ...BOTTOM, opacity:.5},
    {vis:'jellyfish', preset:5, blend:2, key:0}]},
  {name:'Ebru veil', layers:[
    {vis:'marbling', preset:1, ...BOTTOM},
    {vis:'marbling', preset:5, blend:0, key:0}]},
  {name:'Spectral shards', layers:[
    {vis:'prism', preset:1, ...BOTTOM},
    {vis:'prism', preset:5, blend:2, key:0}]},
  {name:'Light painting', layers:[
    {vis:'lissajous', preset:0, ...BOTTOM},
    {vis:'fxTrails', preset:3, blend:0, key:0}]},
  {name:'Terminal jellies', layers:[
    {vis:'jellyfish', preset:0, ...BOTTOM},
    {vis:'fxDither', preset:4, blend:0, key:0}]},
  {name:'Thermal bloom', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'fxPoster', preset:2, blend:0, key:0}]},
  {name:'Neon outline', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'fxEdge', preset:3, blend:0, key:0}]},
  {name:'Strobe vortex', layers:[
    {vis:'petalVortex', preset:0, ...BOTTOM},
    {vis:'strobe', preset:5, blend:2, key:0}]},
  {name:'Dust in the nave', layers:[
    {vis:'gyroid', preset:0, ...BOTTOM},
    {vis:'particles', preset:5, blend:2, key:0}]},
  {name:'Old film', layers:[
    {vis:'flower', preset:0, ...BOTTOM},
    {vis:'texture', preset:1, blend:5, key:0}]},
  {name:'Arcade CRT', layers:[
    {vis:'retroGrid', preset:0, ...BOTTOM},
    {vis:'texture', preset:2, blend:4, key:0}]},
  {name:'Collage wall', layers:[
    {vis:'glyphs', preset:2, ...BOTTOM},
    {vis:'glyphs', preset:3, blend:0, key:0},
    {vis:'glyphs', preset:1, blend:0, key:0}]},
];
const USCN_KEY = 'gradientForms.userScenes.v1';
let USER_SCN = [];
try{ USER_SCN = JSON.parse(localStorage.getItem(USCN_KEY) || '[]') || []; if(!Array.isArray(USER_SCN)) USER_SCN = []; }catch(e){ USER_SCN = []; }
function saveUserScn(){ try{ localStorage.setItem(USCN_KEY, JSON.stringify(USER_SCN)); return true; }catch(e){ return false; } }
function sceneList(){ return SCENE_DEFS.concat(USER_SCN.map(u=>Object.assign({}, u, {user:true}))); }
function layerFromDef(d){
  const L = bankList(d.vis), i = Math.min(d.preset || 0, L.length - 1);
  const st = stateFromEntry(L[i], i);
  st.aspect = S.aspect; st.res = S.res;
  st.mo = d.mo != null ? motionFromSet(d.vis, d.mo, true) : motionFromSet(d.vis, 0, false);
  if(d.txt && st.text) Object.assign(st.text, d.txt);
  if(d.p) Object.assign(st.p, d.p);
  if(d.bg) Object.assign(st.bg, d.bg);
  return newLayer(st, layerProps(d));
}
function sanitizeState(o){
  if(!o || !SCENES[o.scene]) return null;
  o.p = Object.assign(defaultsFor(o.scene), o.p); o.g = Object.assign(globalDefaults(), o.g);
  if(typeof o.bank !== 'number') o.bank = 0;
  if(SCENES[o.scene].text){
    o.text = Object.assign({}, TEXT_DEFAULT, o.text || {});
    // images arrive in links and files: only inline base64 images, never URLs or markup
    if(typeof o.text.image !== 'string' || !SAFE_IMAGE.test(o.text.image)){ o.text.image = ''; o.text.useImage = 0; }
  }
  o.bank = Math.max(0, Math.min(o.bank, bankList(o.scene).length - 1));
  o.pal = Object.assign({mode:0, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67], stops:['#ff0000','#00ff00','#0000ff']}, o.pal || {});
  o.bg = Object.assign({mode:0, c0:'#000000', c1:'#000000', shift:0, cycles:1}, o.bg || {});
  delete o.preset;
  o.mo = sanitizeMotion(o.scene, o.mo);
  return o;
}
function setLayers(list, active){
  cancelMorph();
  const aspect = S ? S.aspect : .5625, res = S ? S.res : 1;
  LAYERS = list; ACTIVE = Math.max(0, Math.min(list.length - 1, active));
  if(SOLO && !list.includes(SOLO)) SOLO = null;
  for(const l of LAYERS){ l.st.aspect = aspect; l.st.res = res; }
  S = LAYERS[ACTIVE].st;
  moFade = null; moGain = S.mo && S.mo.on ? 1 : 0;
  buildPresetList(); buildPanel(); resize(); saveHash();
}
function loadScene(i){
  const e = sceneList()[i]; if(!e) return;
  const list = e.user
    ? e.layers.map(l=>{ const st = sanitizeState(clone(l.st)); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean)
    : e.layers.map(layerFromDef);
  if(!list.length) return;
  const from = SETTINGS.morph && SETTINGS.xfKind !== 'cut' && !recording ? xfSnapshot() : null;   // with Morph on, scenes crossfade in too
  CUR_SCENE = i;
  setLayers(list, list.length - 1);
  if(from) startXfade(from, SETTINGS.xfKind, SETTINGS.morphDur*1000);
}
function setActiveLayer(i){
  if(i < 0 || i >= LAYERS.length || i === ACTIVE) return;
  cancelMorph();
  const prev = S; ACTIVE = i; S = LAYERS[i].st; S.aspect = prev.aspect; S.res = prev.res;
  moFade = null; moGain = S.mo && S.mo.on ? 1 : 0;
  buildPresetList(); buildPanel(); resize(); saveHashSoon();
}
function addLayer(vis){
  const L = LAYERS.length ? LAYERS : [newLayer(S, BOTTOM)];
  const st = stateFromEntry(bankList(vis)[0], 0);
  st.mo = motionFromSet(vis, 0, false);
  L.push(newLayer(st, isFx(vis) ? {blend:0, key:0} : undefined));   // an effect replaces what's below (Normal), with nothing keyed out
  setLayers(L, L.length - 1);
}
function removeLayer(i){
  if(LAYERS.length < 2) return;
  LAYERS.splice(i, 1);
  Object.assign(LAYERS[0], i === 0 ? BOTTOM : {});
  setLayers(LAYERS, ACTIVE > i || ACTIVE >= LAYERS.length ? ACTIVE - 1 : ACTIVE);
}
function moveLayer(i, dir){
  const j = i + dir; if(j < 0 || j >= LAYERS.length) return;
  [LAYERS[i], LAYERS[j]] = [LAYERS[j], LAYERS[i]];
  const a = ACTIVE === i ? j : ACTIVE === j ? i : ACTIVE;
  setLayers(LAYERS, a);
}
// drag to reorder (#58): take layer i out and put it at position j; the selected layer stays selected
function moveLayerTo(i, j){
  const n = LAYERS.length; j = Math.max(0, Math.min(n - 1, j));
  if(i === j || i < 0 || i >= n) return;
  const act = LAYERS[ACTIVE], [l] = LAYERS.splice(i, 1);
  LAYERS.splice(j, 0, l);
  setLayers(LAYERS, LAYERS.indexOf(act));
}
/* Solo (#58): preview one layer on its own, toggled or held (a live aid: exports always render the
   whole stack). An effect layer has nothing of its own, so soloing it shows it over the layers below.
   It holds the layer itself, so reordering keeps it; it ends when that layer is removed. */
let SOLO = null;
function soloLayers(){
  const i = LAYERS.indexOf(SOLO);
  if(i < 0 || recording) return null;
  return isFx(SOLO.st.scene) ? LAYERS.slice(0, i + 1).filter(l => l.on || l === SOLO) : [SOLO];
}
function setSolo(l){
  SOLO = l && LAYERS.includes(l) ? l : null;
  document.querySelectorAll('.lyr').forEach(r=>{ const on = LAYERS[+r.dataset.i] === SOLO; r.classList.toggle('solo', on); const b = r.querySelector('[data-a="solo"]'); if(b){ b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } });
  const list = document.querySelector('.layers'); if(list) list.classList.toggle('soloing', !!SOLO);
  requestDraw();
}

/* GPU: each layer renders into an offscreen texture, then a blend pass merges it onto the stack */
const COMP_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uBase, uLayer;
uniform vec2 uRes, uOff;
uniform int uBlend, uFirst;
uniform float uOpacity, uKey, uSoft, uKinv, uScale, uTr, uGrain, uTime, uAlpha;   // uAlpha: carry the stack's transparency (PNG-sequence export)
float grainHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec3 ovl(vec3 b, vec3 l){ return mix(2.*b*l, 1. - 2.*(1. - b)*(1. - l), step(.5, b)); }
vec3 sft(vec3 b, vec3 l){ return mix(2.*b*l + b*b*(1. - 2.*l), sqrt(b)*(2.*l - 1.) + 2.*b*(1. - l), step(.5, l)); }
void main(){
  vec2 st = gl_FragCoord.xy/uRes;
  vec4 bt = uFirst == 1 ? vec4(0.) : texture(uBase, st);
  float ab = uAlpha > .5 ? bt.a : 1.;               // backdrop alpha; the backdrop is premultiplied in alpha mode
  vec3 b = uAlpha > .5 ? bt.rgb/max(bt.a, .0001) : bt.rgb;
  vec2 ls = (st - .5 - uOff*.5)/uScale + .5;
  float inside = step(0., ls.x)*step(ls.x, 1.)*step(0., ls.y)*step(ls.y, 1.);
  vec4 lt = texture(uLayer, clamp(ls, 0., 1.));
  float la = uTr > .5 ? lt.a : 1.;
  vec3 l = uTr > .5 ? lt.rgb/max(lt.a, .0001) : lt.rgb;
  float lum = dot(l, vec3(.299, .587, .114));
  float kl = uKinv > .5 ? 1. - lum : lum;
  float m = uKey > 0. ? smoothstep(uKey - uSoft - .001, uKey + uSoft + .001, kl) : 1.;
  float a = inside*m*la;
  vec3 c;
  if(uBlend == 0) c = l;
  else if(uBlend == 1) c = b + l;
  else if(uBlend == 2) c = 1. - (1. - b)*(1. - l);
  else if(uBlend == 3) c = b*l;
  else if(uBlend == 4) c = ovl(b, l);
  else if(uBlend == 5) c = sft(b, l);
  else if(uBlend == 6) c = abs(b - l);
  else if(uBlend == 7) c = b + l - 2.*b*l;
  else if(uBlend == 8) c = max(b, l);
  else if(uBlend == 9) c = min(b, l);
  else if(uBlend == 10 || uBlend == 11){
    float k = uTr > .5 ? inside*la*m : inside*(uKey > 0. ? m : kl);
    c = uBlend == 10 ? b*k : b*(1. - k); a = 1.;
  }
  else c = min(b/max(1. - l, .001), vec3(1.));
  if(uAlpha > .5){
    // W3C compositing: the blend only applies where there is a backdrop, then source-over; output premultiplied
    if(uBlend == 10 || uBlend == 11){ float k = uTr > .5 ? inside*la*m : inside*(uKey > 0. ? m : kl); k = uBlend == 10 ? k : 1. - k; fragColor = bt*mix(1., k, uOpacity); return; }
    float as = clamp(a*uOpacity, 0., 1.);
    vec3 cr = clamp(mix(l, c, ab), 0., 1.);
    fragColor = vec4(as*cr + (1. - as)*ab*b, as + ab*(1. - as));
    return;
  }
  vec3 o = clamp(mix(b, c, a*uOpacity), 0., 1.);
  // film grain for the whole stack, added once on the last layer (layers themselves render without it)
  if(uGrain > 0.) o = clamp(o + (grainHash(gl_FragCoord.xy + fract(uTime*7.13)*311.) - .5)*uGrain, 0., 1.);
  fragColor = vec4(o, 1.);
}`;
let compProg = null;
const layerFBs = [];
function getCompositor(){
  return compProg || (compProg = quadProgram(COMP_FS, ['uBase','uLayer','uRes','uOff','uBlend','uFirst','uOpacity','uKey','uSoft','uKinv','uScale','uTr','uGrain','uTime','uAlpha']));
}
function ensureLayerFBs(w, h){ ensureFBSet(layerFBs, 3, w, h); }
/* Offscreen buffers for layers and the transparency matte are half-float (RGBA16F) where the GPU can
   render to them, so blend modes and dark gradients don't band; otherwise 8-bit. Decided once per
   context: the first incomplete half-float framebuffer switches everything to 8-bit. */
let fbFloat = null;
function fbHalfFloat(){ if(fbFloat === null) fbFloat = !!gl.getExtension('EXT_color_buffer_float'); return fbFloat; }
function ensureFBSet(arr, n, w, h){
  const float = fbHalfFloat();
  if(arr.length === n && arr[0].w === w && arr[0].h === h && arr[0].float === float) return;
  for(const f of arr){ gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); }
  arr.length = 0;
  for(let i = 0; i < n; i++){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if(float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    arr.push({fb, tex, w, h, float});
    if(float && i === 0 && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE){
      fbFloat = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return ensureFBSet(arr, n, w, h);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function compositeLayer(L, baseTex, first, grain, now){
  const {pr, loc} = getCompositor();
  gl.useProgram(pr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  bindQuad();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, layerFBs[0].tex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, baseTex || layerFBs[0].tex);
  gl.uniform1i(loc.uLayer, 1); gl.uniform1i(loc.uBase, 2);
  gl.uniform2f(loc.uRes, canvas.width, canvas.height);
  gl.uniform2f(loc.uOff, +L.x || 0, +L.y || 0);
  gl.uniform1i(loc.uBlend, L.blend|0); gl.uniform1i(loc.uFirst, first ? 1 : 0);
  gl.uniform1f(loc.uOpacity, +L.opacity); gl.uniform1f(loc.uKey, +L.key); gl.uniform1f(loc.uSoft, +L.soft);
  gl.uniform1f(loc.uKinv, +L.kinv || 0); gl.uniform1f(loc.uTr, isTransparent(L.st) ? 1 : 0); gl.uniform1f(loc.uScale, Math.max(.05, +L.scale || 1));
  gl.uniform1f(loc.uGrain, grain || 0); gl.uniform1f(loc.uTime, now || 0);
  gl.uniform1f(loc.uAlpha, recording && recording.alpha ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
}
// entry point used by the live view, PNG and every exporter; the result goes to OUT_FB (null = the canvas)
function scenesInUse(){ return layered() ? (soloLayers() || LAYERS.filter(l=>l.on)).map(l=>l.st.scene) : [S.scene]; }
function draw(ph, now){
  if(!scenesReady(scenesInUse().concat(xfScenes()))) return;   // keep the last picture until every shader is compiled
  if(xfade) drawXfade(ph, now);   // a transition between two looks (09b-crossfade.js)
  else drawStack(ph, now);
  drawFlyerOverlay(ph);   // the show's type on top (12c-flyer-overlay.js)
}
// the current look (one visualizer or the layer stack) into OUT_FB
function drawStack(ph, now){
  if(!layered()){ gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB); drawScene(S, ph, now); return; }
  const w = canvas.width, h = canvas.height;
  ensureLayerFBs(w, h);
  const vis = soloLayers() || LAYERS.filter(l => l.on);   // Solo previews one layer (never in exports)
  if(!vis.length){ gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  let base = null;
  // grain once for the whole stack: the strongest Grain among the visible layers (GIF exports turn it off)
  const keepGrain = grainOverride, stackGrain = grainOverride ?? Math.max(0, ...vis.map(l => +l.st.g.grain || 0));
  grainOverride = 0;
  try{
    vis.forEach((L, k)=>{
      const fbk = !!SCENES[L.st.scene].feedback;
      if(fbk) feedbackBegin(L, w, h, now);   // before the layer's buffer is bound: it may clear its own
      gl.bindFramebuffer(gl.FRAMEBUFFER, layerFBs[0].fb);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, recording && recording.alpha ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const r = Math.max(1, Math.round(+L.rate || 1)), lp = ((ph*r + (+L.off || 0)) % 1 + 1) % 1;
      FX_SRC = base;   // effect layers read the stack so far (null under the bottom layer: black)
      LAYER_LOOP = masterLoop()/r;   // this layer's own loop length (Strobe's safety cap)
      try{ withLinkedPal(L, ()=>drawScene(L.st, lp, now)); } finally { FX_SRC = null; FX_PREV = null; FX_DT = 0; LAYER_LOOP = 0; }
      if(fbk) feedbackEnd(L, w, h);   // keep what it drew for its next frame
      const dst = k === vis.length - 1 ? null : layerFBs[1 + (k % 2)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : OUT_FB);
      compositeLayer(L, base, k === 0, k === vis.length - 1 ? stackGrain : 0, now);
      base = dst ? dst.tex : null;
    });
  } finally { grainOverride = keepGrain; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
}

/* Feedback (Trails): each such layer keeps its own last two frames on the layer object (never saved).
   It reads the older and its picture is copied into the other; the pair swaps once per output frame,
   when 'now' moves on, so anti-aliasing sub-frames all read the same history. dt is the time since
   the last frame, so trails behave the same at any frame rate; a jump back or a long gap (a seek, an
   export starting) clears them. Exports call resetFeedback() and render a few seconds first. */
let FB_GEN = 0;
function resetFeedback(){ FB_GEN++; }
function fbClear(f){ gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.viewport(0, 0, f.w, f.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
function feedbackBegin(L, w, h, now){
  const F = L._fb || (L._fb = {set: [], now: null, dt: 0, gen: -1});
  const sized = F.set.length === 2 && F.set[0].w === w && F.set[0].h === h && F.set[0].float === fbHalfFloat();
  ensureFBSet(F.set, 2, w, h);
  if(!sized || F.gen !== FB_GEN){ F.set.forEach(fbClear); F.now = null; F.gen = FB_GEN; }
  if(now !== F.now){
    const dt = F.now === null ? 0 : now - F.now;
    if(F.now !== null && !(dt > 0 && dt < .5)){ F.set.forEach(fbClear); F.dt = 0; }
    else F.dt = dt;
    F.now = now; F.set.reverse();   // last frame's picture becomes the one read
  }
  FX_PREV = F.set[0].tex; FX_DT = F.dt;
}
function feedbackEnd(L, w, h){
  const F = L._fb;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, layerFBs[0].fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.set[1].fb);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
}

// how many scene renders one frame of the stack takes (a transparent layer renders twice)
function layerCostText(){
  const vis = LAYERS.filter(l=>l.on), passes = vis.reduce((n, l)=>n + (isTransparent(l.st) ? 2 : 1), 0), tr = vis.filter(l=>isTransparent(l.st)).length;
  return `This stack renders ${passes} scene pass${passes === 1 ? '' : 'es'} per frame${tr ? ` (transparent layers count twice)` : ''}${passes > 2 && !autoRes() ? '; if playback stutters, try Resolution: Auto' : ''}.`;
}
/* panel section */
function buildLayersSection(){
  const sec = section('Layers', true);   // it has its own tab
  const N = LAYERS.length, scn = sceneList();
  const rows = [];
  for(let i = N - 1; i >= 0; i--){
    const l = LAYERS[i], st = l.st, e = bankList(st.scene)[st.bank|0];
    const meta = i === 0 && N > 1 ? 'bottom · sets the loop length' : BLENDS[l.blend|0].split(':')[0];
    const fx = isFx(st.scene), th = l._thumb && !fx ? ` style="background-image:url(${l._thumb})"` : '';
    rows.push(`<div class="lyr${i === ACTIVE ? ' on' : ''}${l.on ? '' : ' hid'}${l === SOLO ? ' solo' : ''}" data-i="${i}">
      <input type="checkbox" ${l.on ? 'checked' : ''} title="Show this layer" aria-label="Show layer ${i + 1}">
      <span class="lthumb${fx ? ' fx' : ''}"${th} title="Drag to reorder" aria-hidden="true">${fx ? 'FX' : ''}</span>
      <span class="ln"><b>${i + 1}. ${esc(SCENES[st.scene].name)}</b><small>${esc(e ? e.name : 'Custom')} · ${esc(meta)}${st.mo && st.mo.on ? ' · motion' : ''}${i > 0 && linkSpec(l) ? ' · colours: ' + esc(linkLabel(l)) : ''}</small></span>
      <span class="lbtns"><button data-a="solo" class="${l === SOLO ? 'on' : ''}" aria-pressed="${l === SOLO ? 'true' : 'false'}" title="Solo: show only this layer (click to toggle, hold to peek)" aria-label="Solo layer ${i + 1}" ${N < 2 ? 'disabled' : ''}>S</button><button data-a="up" title="Move up" aria-label="Move up" ${i === N - 1 ? 'disabled' : ''}>↑</button><button data-a="dn" title="Move down" aria-label="Move down" ${i === 0 ? 'disabled' : ''}>↓</button><button data-a="x" title="Remove layer" aria-label="Remove layer" ${N < 2 ? 'disabled' : ''}>×</button></span>
      <input type="range" class="lop" min="0" max="1" step="0.01" value="${+l.opacity}" title="Opacity (double-click: 100%)" aria-label="Layer ${i + 1} opacity">
    </div>`);
  }
  const visOpts = ['forms','text','fx'].map(g=>`<optgroup label="${g === 'text' ? 'Text' : g === 'fx' ? 'Effects (change the layers below)' : 'Forms'}">${VIS_ORDER.filter(v=>(SCENES[v].section || 'forms') === g).map(v=>`<option value="${v}">${esc(SCENES[v].name)}</option>`).join('')}</optgroup>`).join('');
  sec.innerHTML = `
    <div class="layers">${rows.join('')}</div>
    <select id="lyAdd" aria-label="Add a layer"><option value="">+ Add a layer on top…</option>${visOpts}</select>
    <div id="lyProps"></div>
    <div class="hint" style="margin-top:8px">Scenes</div>
    <div class="bank" id="scBank">${scn.map((e, i)=>`<button data-i="${i}" class="${i === CUR_SCENE ? 'on' : ''}${e.user ? ' user' : ''}" title="${esc(e.name)} (${e.layers.length} layers)"><span>${esc(e.name)}</span></button>`).join('')}</div>
    <div class="saveRow"><input type="text" id="scName" placeholder="Name for a new scene" maxlength="40"><button id="scSave">Save scene</button></div>
    <div class="btns"><button id="scOver" ${scn[CUR_SCENE] && scn[CUR_SCENE].user ? '' : 'disabled'}>Overwrite this scene</button><button id="scDel" ${scn[CUR_SCENE] && scn[CUR_SCENE].user ? '' : 'disabled'}>Delete</button>${N > 1 ? '<button id="lyFlat" title="Keep only the selected layer">Single visualizer</button>' : ''}</div>
    <div class="hint" id="scMsg">${N > 1
      ? `Everything below this section edits the highlighted layer; clicking a visualizer on the left swaps that layer. <kbd>L</kbd> selects the next layer. ${layerCostText()}`
      : 'Optional: add layers to stack visualizers into one scene, or load a starter scene.'}</div>`;
  sec.querySelectorAll('.lyr').forEach(row=>{
    const i = +row.dataset.i;
    row.onclick = e=>{ if(e.target.closest('button,input')) return; setActiveLayer(i); };
    row.tabIndex = 0; row.setAttribute('role', 'button'); row.setAttribute('aria-label', `Edit layer ${i + 1}: ${SCENES[LAYERS[i].st.scene].name}`);
    row.onkeydown = e=>{ if(e.target !== row || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); setActiveLayer(i); const n = document.querySelector('.lyr.on'); if(n) n.focus(); };
    row.querySelector('input').onchange = e=>{ LAYERS[i].on = e.target.checked; row.classList.toggle('hid', !LAYERS[i].on); saveHashSoon(); };
    row.querySelectorAll('button').forEach(b=>{ if(b.dataset.a !== 'solo') b.onclick = ()=>{ const a = b.dataset.a; if(a === 'up') moveLayer(i, 1); else if(a === 'dn') moveLayer(i, -1); else removeLayer(i); }; });
    // Solo: a quick click toggles it; holding it shows the layer alone until you let go
    const sb = row.querySelector('[data-a="solo"]');
    let held = null;
    sb.onpointerdown = e=>{ if(e.button !== 0) return; held = {prev: SOLO, t: performance.now()}; setSolo(LAYERS[i]); };
    const release = ()=>{ if(!held) return; const h = held; held = null;
      if(performance.now() - h.t > 350) setSolo(h.prev === LAYERS[i] ? null : h.prev);   // held: back to how it was
      else if(h.prev === LAYERS[i]) setSolo(null); };                                      // clicked again: off
    sb.onpointerup = release; sb.onpointercancel = release; sb.onpointerleave = release;
    sb.onclick = e=>{ if(e.detail === 0) setSolo(SOLO === LAYERS[i] ? null : LAYERS[i]); };   // keyboard (Enter / Space)
    // opacity in the row: the same value as the slider in the layer's settings below
    const op = row.querySelector('.lop');
    op.oninput = ()=>{ LAYERS[i].opacity = +op.value; refreshSliders(); saveHashSoon(); };
    op.ondblclick = ()=>{ LAYERS[i].opacity = 1; op.value = 1; refreshSliders(); saveHashSoon(); };
    sliderReg.push({obj: LAYERS[i], id: 'opacity', r: op, t: {}, step: .01});   // morphs and the settings slider keep it in step
    // drag the thumbnail to reorder (pointer events, so it works with touch too)
    row.querySelector('.lthumb').onpointerdown = e=>layerDragStart(e, i, sec.querySelector('.layers'));
  });
  sec.querySelector('#lyAdd').onchange = e=>{ if(SCENES[e.target.value]) addLayer(e.target.value); };
  if(N > 1){
    const L = LAYERS[ACTIVE], box = sec.querySelector('#lyProps');
    const head = document.createElement('div'); head.className = 'erow';
    head.innerHTML = `<label for="lyBlend">Layer ${ACTIVE + 1} blend</label><select id="lyBlend">${BLENDS.map((b, i)=>`<option value="${i}"${i === (L.blend|0) ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
    head.querySelector('select').onchange = e=>{ L.blend = +e.target.value; buildPanel(); saveHashSoon(); };
    box.appendChild(head);
    for(const d of LAYER_DEFS){
      if(ACTIVE === 0 && ['rate'].includes(d[0])) continue;
      box.appendChild(sliderRow(d, L, d[0] === 'opacity' ? ()=>{ refreshSliders(); saveHashSoon(); } : saveHashSoon));   // opacity: the row's slider follows
    }
    box.appendChild(paletteLinkControls(L));
  }
  sec.querySelectorAll('#scBank button').forEach(b=>b.onclick = ()=>loadScene(+b.dataset.i));
  const snap = name=>({name, layers:LAYERS.map(l=>Object.assign(layerProps(l), {st:clone(l.st)}))});
  sec.querySelector('#scSave').onclick = ()=>{
    const name = sec.querySelector('#scName').value.trim() || `Scene ${scn.length + 1}`;
    USER_SCN.push(snap(name)); const ok = saveUserScn();
    CUR_SCENE = SCENE_DEFS.length + USER_SCN.length - 1;
    buildPanel();
    if(!ok){ const m = document.getElementById('scMsg'); if(m) m.textContent = 'Saved for this session only: this browser is blocking storage.'; }
  };
  saveOnEnter(sec.querySelector('#scName'), sec.querySelector('#scSave'));
  sec.querySelector('#scOver').onclick = ()=>{
    const e = scn[CUR_SCENE]; if(!e || !e.user) return;
    USER_SCN[CUR_SCENE - SCENE_DEFS.length] = snap(e.name); saveUserScn();
    sec.querySelector('#scMsg').textContent = `Updated "${e.name}".`;
  };
  sec.querySelector('#scDel').onclick = ()=>{
    const e = scn[CUR_SCENE]; if(!e || !e.user) return;
    confirmDelete(sec.querySelector('#scDel'), ()=>{ USER_SCN.splice(CUR_SCENE - SCENE_DEFS.length, 1); saveUserScn(); CUR_SCENE = -1; buildPanel(); });
  };
  const flat = sec.querySelector('#lyFlat');
  if(flat) flat.onclick = ()=>{ const st = S; CUR_SCENE = -1; setLayers([newLayer(st, BOTTOM)], 0); };
}
// rows run top (layer N-1) to bottom (layer 0); dropping layer i into gap g (above row g, or g = N below the
// last row) gives the layer index it ends up with
function dropIndex(g, i, N){ const p = N - 1 - i, q = g > p ? g - 1 : g; return Math.max(0, Math.min(N - 1, N - 1 - q)); }
// drag a layer row by its thumbnail; a line shows where it will land, Escape or dropping outside cancels
function layerDragStart(e, i, list){
  if(e.button !== 0 || !list) return;
  e.preventDefault();
  const src = e.target.closest('.lyr'), mark = document.createElement('div'); mark.className = 'lyrDrop';
  let to = null, moved = false;
  const x0 = e.clientX, y0 = e.clientY;
  src.setPointerCapture(e.pointerId);
  const rows = ()=>[...list.querySelectorAll('.lyr')];
  const move = ev=>{
    if(!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
    if(!moved){ moved = true; src.classList.add('dragging'); list.appendChild(mark); }
    const rs = rows(), lr = list.getBoundingClientRect();
    if(ev.clientX < lr.left - 40 || ev.clientX > lr.right + 40){ to = null; mark.hidden = true; return; }
    // rows run top (highest index) to bottom (index 0): find the gap the pointer is nearest
    let gap = rs.length;
    for(let k = 0; k < rs.length; k++){ const b = rs[k].getBoundingClientRect(); if(ev.clientY < b.top + b.height/2){ gap = k; break; } }
    to = dropIndex(gap, i, rs.length);
    const y = gap < rs.length ? rs[gap].offsetTop - 3 : rs[rs.length - 1].offsetTop + rs[rs.length - 1].offsetHeight + 1;
    mark.hidden = to === i; mark.style.top = y + 'px';
  };
  const end = ev=>{
    src.removeEventListener('pointermove', move); src.removeEventListener('pointerup', end); src.removeEventListener('pointercancel', end);
    window.removeEventListener('keydown', esc, true);
    src.classList.remove('dragging'); mark.remove();
    if(moved && ev && ev.type === 'pointerup' && to !== null && to !== i) moveLayerTo(i, to);
  };
  const esc = ev=>{ if(ev.key === 'Escape'){ ev.stopPropagation(); to = null; end(); } };
  src.addEventListener('pointermove', move); src.addEventListener('pointerup', end); src.addEventListener('pointercancel', end);
  window.addEventListener('keydown', esc, true);
}
