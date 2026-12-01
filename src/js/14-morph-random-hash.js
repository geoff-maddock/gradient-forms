/* morph: every parameter travels from its current value to the target's */
let morph = null;
const sliderReg = [];
function morphKind(def){
  const [id, label, , , , , type] = def;
  if(type === B || id === 'seed' || id === 'invert') return 'switch';
  if(type === I && label.includes(':')) return 'switch';
  if(type === I && !/loop|cycle|beat|turn|per /i.test(label)) return 'round';
  return 'lerp';
}
const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };
function startMorph(target){
  const from = clone(S);
  morph = {from, to:target, t0:performance.now(), dur:Math.max(50, SETTINGS.morphDur*1000)};
  S.bank = target.bank;
  buildPanel(); highlightBank();
}
function cancelMorph(){ if(morph){ morph = null; } }
function stepMorph(now){
  if(!morph) return;
  const {from, to} = morph;
  const x = Math.min(1, (now - morph.t0)/morph.dur), k = x*x*(3 - 2*x);
  const lerp = (a, b)=> (+a) + ((+b) - (+a))*k;
  for(const def of SCENES[to.scene].params){
    const id = def[0], kind = morphKind(def), a = from.p[id], b = to.p[id];
    S.p[id] = kind==='switch' ? (k < .5 ? a : b) : kind==='round' ? Math.round(lerp(a, b)) : lerp(a, b);
  }
  for(const def of GLOBAL){
    const id = def[0], kind = morphKind(def), a = from.g[id], b = to.g[id];
    S.g[id] = kind==='switch' ? (k < .5 ? a : b) : lerp(a, b);
  }
  const N = 8;
  S.pal = {mode:1, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67],
    stops: Array.from({length:N}, (_,i)=>{ const ca = palSample(from.pal, from.g.stopSoft, i/N), cb = palSample(to.pal, to.g.stopSoft, i/N); return rgb2hex(ca.map((v,j)=>v + (cb[j]-v)*k)); })};
  Object.assign(S.bg, {mode: k < .5 ? from.bg.mode : to.bg.mode, c0:mixHex(from.bg.c0, to.bg.c0, k), c1:mixHex(from.bg.c1, to.bg.c1, k),
    shift: lerp(from.bg.shift||0, to.bg.shift||0), cycles: lerp(from.bg.cycles||0, to.bg.cycles||0)});
  if(to.text){ const nt = k < .5 ? from.text : to.text; if(nt && S.text !== nt){ S.text = clone(nt); syncTextUI(); } }
  refreshSliders();
  if(x >= 1){
    S.p = clone(to.p); S.g = clone(to.g); S.pal = clone(to.pal); S.bg = clone(to.bg); if(to.text) S.text = clone(to.text);
    morph = null; buildPanel(); saveHash();
  }
}
function refreshSliders(){
  for(const r of sliderReg){
    const v = r.obj[r.id];
    if(r.cb) r.cb.checked = +v > .5;
    else { r.r.value = v; r.t.value = fmt(v, r.step); }
  }
  const pr = document.getElementById('morphProg');
  if(pr) pr.style.width = morph ? (100*Math.min(1, (performance.now() - morph.t0)/morph.dur)).toFixed(1) + '%' : '0';
}
function highlightBank(){
  document.querySelectorAll('#bank button[data-i]').forEach(b=>b.classList.toggle('on', +b.dataset.i === (S.bank|0)));
}

/* randomisation within slider ranges */
const rr = (a,b)=>a+Math.random()*(b-a);
function randomPalette(){
  if(S.pal.mode===1){
    const n = 4 + Math.floor(Math.random()*4), base = Math.random();
    S.pal.stops = Array.from({length:n}, (_,i)=>{
      const kind = Math.random();
      if(kind<.15) return rgb2hex([rr(.0,.08),rr(.0,.08),rr(.02,.12)]);
      if(kind<.27) return rgb2hex([rr(.9,1),rr(.88,1),rr(.9,1)]);
      const h = (base + i/n + rr(-.08,.08))%1, s = rr(.6,1), l = rr(.45,.62);
      const k = x=>(x + h*12)%12, a = s*Math.min(l,1-l), fn = x=>l - a*Math.max(-1, Math.min(k(x)-3, 9-k(x), 1));
      return rgb2hex([fn(0), fn(8), fn(4)]);
    });
  } else {
    S.pal.a = [rr(.35,.65),rr(.35,.65),rr(.35,.65)]; S.pal.b = [rr(.3,.55),rr(.3,.55),rr(.3,.55)];
    S.pal.c = [1,1,1].map(()=>[.5,1,1,1,2][Math.floor(Math.random()*5)]); S.pal.d = [rr(0,1),rr(0,1),rr(0,1)];
  }
}
// Randomise every group that isn't kept (SETTINGS.keep): form (parameters and seed), colour
// (palette), motion (a different motion set, switched on) and text (font and spacing).
// Variation scales how far form parameters move from the preset. Returns false when everything is kept.
function randomise(){
  const keep = SETTINGS.keep, sc = SCENES[S.scene];
  const doForm = !keep.form, doColour = !keep.colour, doMotion = !keep.motion && motionList(S.scene).length > 1, doText = !keep.text && !!sc.text;
  if(!doForm && !doColour && !doMotion && !doText){ flash('#rnd', 'All kept'); return false; }
  cancelMorph();
  if(doForm){
    const ce = currentEntry(), base = ce ? Object.assign(defaultsFor(S.scene), ce.p) : defaultsFor(S.scene), v = Math.max(0, Math.min(1, +SETTINGS.variation));
    for(const [id,,min,max,step,,type] of sc.params){
      if(type===B){ if(Math.random() < .6*v) S.p[id] = Math.random()<.5?0:1; continue; }
      // stay near the preset so the result keeps the look, with occasional big jumps
      const span = (max-min)*(Math.random()<.2 ? v : .36*v);
      let x = base[id] + rr(-span, span);
      S.p[id] = Math.max(min, Math.min(max, Math.round(x/step)*step));
    }
    S.g.seed = Math.floor(Math.random()*100);
  }
  if(doColour) randomPalette();
  if(doMotion){
    const n = motionList(S.scene).length, cur = S.mo ? S.mo.set|0 : -1;
    let i = Math.floor(Math.random()*(n - 1)); if(i >= cur) i++;   // a different set
    S.mo = motionFromSet(S.scene, i, true); moFade = null;
  }
  if(doText){
    S.text.font = TEXT_FONTS[Math.floor(Math.random()*TEXT_FONTS.length)];
    S.text.track = Math.round(rr(-.03, .18)*200)/200;
  }
  buildPanel(); saveHash();
  return true;
}

/* URL hash persistence. A link holds only what differs from the look's built-in preset, as
   '#z1.' + base64url(deflate-raw(JSON)) — or '#j1.' + base64url(JSON) when that is shorter or the
   browser can't compress. Old '#<base64 JSON>' links still open. Looks based on one of your own
   presets are stored relative to the visualizer's first preset, so links work in any browser. */
let hashTimer = null, hashSeq = 0;
const LAYER_DEFAULTS = {blend:2, opacity:1, key:.06, soft:.05, kinv:0, scale:1, x:0, y:0, rate:1, off:0, on:true};
const round6 = v => typeof v === 'number' ? Number(v.toPrecision(6)) : v;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function diffFields(cur, base){
  let o;
  for(const k of Object.keys(cur || {})) if(!same(round6(cur[k]), round6(base ? base[k] : undefined))) (o = o || {})[k] = round6(cur[k]);
  return o;
}
function lookBase(scene, bank){
  const e = bankList(scene)[bank], builtin = !!e && !e.user && bank < BANKS[scene].length, b = builtin ? bank : 0;
  const st = stateFromEntry(BANKS[scene][b], b);
  st.mo = motionFromSet(scene, 0, false);
  return {b: builtin ? bank : -1, st};
}
function compactLook(st){
  const {b, st: base} = lookBase(st.scene, st.bank|0), o = {s: st.scene};
  if(b) o.b = b;
  const p = diffFields(st.p, base.p), g = diffFields(st.g, base.g), t = st.text && diffFields(st.text, base.text);
  if(p) o.p = p; if(g) o.g = g; if(t) o.t = t;
  if(!same(st.pal, base.pal)) o.pal = st.pal;
  if(!same(st.bg, base.bg)) o.bg = st.bg;
  if(st.mo && !same(st.mo, base.mo)) o.mo = st.mo;
  if(st.aspect !== .5625) o.ar = st.aspect;
  if(st.res !== 1) o.r = st.res;
  return o;
}
function expandLook(o){
  if(!o || !SCENES[o.s]) return null;
  const b = (o.b|0) > 0 && (o.b|0) < BANKS[o.s].length ? o.b|0 : 0;
  const st = stateFromEntry(BANKS[o.s][b], b);
  st.mo = motionFromSet(o.s, 0, false);
  Object.assign(st.p, o.p); Object.assign(st.g, o.g); if(st.text && o.t) Object.assign(st.text, o.t);
  if(o.pal) st.pal = o.pal; if(o.bg) st.bg = o.bg; if(o.mo) st.mo = o.mo;
  st.aspect = o.ar ?? .5625; st.res = o.r ?? 1;
  return sanitizeState(st);
}
function linkObject(){
  if(!layered()) return compactLook(S);
  return {a: ACTIVE, L: LAYERS.map(l=>Object.assign(diffFields(layerProps(l), LAYER_DEFAULTS) || {}, {st: compactLook(l.st)}))};
}
const b64url = bytes => { let s = ''; for(const c of bytes) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function encodeHash(obj){
  const json = JSON.stringify(obj), plain = 'j1.' + b64url(new TextEncoder().encode(json));
  if(typeof CompressionStream !== 'function') return plain;
  try{
    const z = 'z1.' + b64url(new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()));
    return z.length < plain.length ? z : plain;
  }catch(e){ return plain; }
}
async function decodeHash(h){
  if(h.startsWith('z1.')) return JSON.parse(await new Response(new Blob([unb64url(h.slice(3))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
  if(h.startsWith('j1.')) return JSON.parse(new TextDecoder().decode(unb64url(h.slice(3))));
  return JSON.parse(decodeURIComponent(escape(atob(h))));   // links from before short links
}
function saveHash(){
  let o = null; try{ o = linkObject(); }catch(e){}
  if(o){ const seq = ++hashSeq; encodeHash(o).then(h=>{ if(seq === hashSeq) try{ history.replaceState(null, '', '#' + h); }catch(e){} }); }
  histRecord();
}
// Copy link: make sure the address bar holds the current look before copying it
async function linkForNow(){ const h = await encodeHash(linkObject()); hashSeq++; try{ history.replaceState(null, '', '#' + h); }catch(e){} return location.href; }
function saveHashSoon(){ clearTimeout(hashTimer); hashTimer = setTimeout(()=>{ hashTimer = null; saveHash(); }, 400); }

/* undo / redo: every saved change (the same moments the link updates) records a snapshot of
   all layers. Slider drags settle into one step because saving waits for 0.4 s of quiet.
   Aspect and resolution are view settings, so they are left out. */
const HIST_MAX = 150;
let hist = [], histIdx = -1, histRestoring = false;
function histSnap(){
  const o = {scene:CUR_SCENE, active:ACTIVE, layers:LAYERS.map(l=>Object.assign(layerProps(l), {st:l.st}))};
  return JSON.stringify(o, (k, v)=> k === 'aspect' || k === 'res' ? undefined : v);
}
function histRecord(){
  if(histRestoring || morph || !LAYERS.length) return;
  const s = histSnap(); if(s === hist[histIdx]) return;
  hist = hist.slice(0, histIdx + 1); hist.push(s);
  if(hist.length > HIST_MAX) hist.shift();
  histIdx = hist.length - 1;
  syncUndoBtns();
}
function histGo(d){
  if(hashTimer){ clearTimeout(hashTimer); hashTimer = null; saveHash(); }   // keep an edit still waiting to be saved
  if(morph){ cancelMorph(); saveHash(); }
  const j = histIdx + d; if(j < 0 || j >= hist.length) return false;
  const o = JSON.parse(hist[j]);
  const list = o.layers.map(l=>{ const st = sanitizeState(l.st); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean);
  if(!list.length) return false;
  histIdx = j; histRestoring = true;
  try{ CUR_SCENE = o.scene; setLayers(list, o.active); }
  finally{ histRestoring = false; }
  syncUndoBtns();
  return true;
}
function syncUndoBtns(){
  const u = document.getElementById('undo'), r = document.getElementById('redo');
  if(u) u.disabled = histIdx <= 0;
  if(r) r.disabled = histIdx >= hist.length - 1;
}
async function loadHash(){
  try{
    if(location.hash.length<2) return false;
    const o = await decodeHash(location.hash.slice(1));
    const useLayers = list=>{ list = list.filter(Boolean); if(!list.length) return false; LAYERS = list; ACTIVE = Math.max(0, Math.min(list.length - 1, (o.a ?? o.active)|0)); S = LAYERS[ACTIVE].st; return true; };
    if(o && Array.isArray(o.L)) return useLayers(o.L.map(l=>{ const st = expandLook(l.st); return st ? newLayer(st, layerProps(l)) : null; }));
    if(o && o.s) { const st = expandLook(o); if(!st) return false; S = st; return true; }
    if(o && o.v === 2 && Array.isArray(o.layers)) return useLayers(o.layers.map(l=>{ const st = sanitizeState(l.st); return st ? newLayer(st, layerProps(l)) : null; }));
    if(!sanitizeState(o)) return false;
    S = o; return true;
  }catch(e){ return false; }
}

