/* morph: every parameter travels from its current value to the target's */
let morph = null;
const sliderReg = [];
function morphKind(def){
  const [id, label, , , , , type] = def;
  if(type === 'built') return 'switch';   // worked out once for the whole word, so it changes in one step
  if(type === B || id === 'seed' || id === 'invert') return 'switch';
  if(type === I && label.includes(':')) return 'switch';
  if(type === I && !/loop|cycle|beat|turn|per /i.test(label)) return 'round';
  return 'lerp';
}
const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };
function startMorph(target){
  const from = clone(S);
  if(from.drawn && !target.drawn) target.drawn = from.drawn;   // another preset keeps your drawing
  morph = {from, to:target, t0:performance.now(), dur:Math.max(50, SETTINGS.morphDur*1000)};
  S.bank = target.bank;
  buildPanel(); highlightBank();
}
function cancelMorph(){ if(morph){ morph = null; } }
function stepMorph(now){
  if(!morph) return;
  const {from, to} = morph;
  const x = Math.min(1, (now - morph.t0)/morph.dur), k = x*x*(3 - 2*x);
  morphBlendInto(from, to, k);   // 14b-looks.js
  if(to.text) syncTextUI();
  refreshSliders();
  if(x >= 1){
    S.p = clone(to.p); S.g = clone(to.g); S.pal = clone(to.pal); S.bg = clone(to.bg); if(to.text) S.text = clone(to.text); if(to.drawn) S.drawn = to.drawn; else delete S.drawn;
    morph = null; buildPanel(); saveHash();
  }
}
function showSlider(r, v){
  if(r.set) r.set(v);   // a mode row (buttons or a menu)
  else if(r.cb) r.cb.checked = +v > .5;
  else { r.r.value = v; r.t.value = fmt(v, r.step); }
}
function refreshSliders(){
  for(const r of sliderReg) showSlider(r, keyedNow(r.obj, r.id) ?? r.obj[r.id]);
  const pr = document.getElementById('morphProg');
  if(pr) pr.style.width = morph ? (100*Math.min(1, (performance.now() - morph.t0)/morph.dur)).toFixed(1) + '%' : '0';
}
function highlightBank(){
  document.querySelectorAll('#bank button[data-i]').forEach(b=>b.classList.toggle('on', +b.dataset.i === (S.bank|0)));
}

/* randomisation within slider ranges */
const rr = (a,b,rng=Math.random)=>a+rng()*(b-a);
function randomPalette(st = S, rng = Math.random){
  const P = st.pal;
  if(P.mode===1){
    const n = 4 + Math.floor(rng()*4), base = rng();
    delete P.positions;
    P.stops = Array.from({length:n}, (_,i)=>{
      const kind = rng();
      if(kind<.15) return rgb2hex([rr(.0,.08,rng),rr(.0,.08,rng),rr(.02,.12,rng)]);
      if(kind<.27) return rgb2hex([rr(.9,1,rng),rr(.88,1,rng),rr(.9,1,rng)]);
      const h = (base + i/n + rr(-.08,.08,rng))%1, s = rr(.6,1,rng), l = rr(.45,.62,rng);
      const k = x=>(x + h*12)%12, a = s*Math.min(l,1-l), fn = x=>l - a*Math.max(-1, Math.min(k(x)-3, 9-k(x), 1));
      return rgb2hex([fn(0), fn(8), fn(4)]);
    });
  } else {
    P.a = [rr(.35,.65,rng),rr(.35,.65,rng),rr(.35,.65,rng)]; P.b = [rr(.3,.55,rng),rr(.3,.55,rng),rr(.3,.55,rng)];
    P.c = [1,1,1].map(()=>[.5,1,1,1,2][Math.floor(rng()*5)]); P.d = [rr(0,1,rng),rr(0,1,rng),rr(0,1,rng)];
  }
}
// What Randomise would change on a state (its layer L, if any): every group that isn't kept (SETTINGS.keep).
// A layer whose colours follow layer 1 (palette link) gets no palette of its own: it changes when layer 1 does.
function randomGroups(st, L){
  const keep = SETTINGS.keep, linked = !!L && LAYERS.length > 1 && LAYERS[0] !== L && !!linkSpec(L);
  return {form: !keep.form, colour: !keep.colour && !linked, motion: !keep.motion && motionList(st.scene).length > 1, text: !keep.text && textShown(st)};
}
function anyGroup(d){ return d.form || d.colour || d.motion || d.text; }
// Randomise one state in place: form (parameters and seed), colour (palette), motion (a different motion set,
// switched on) and text (font and spacing). Variation scales how far form parameters move from the preset.
function randomiseState(st, L, rng = Math.random){
  const d = randomGroups(st, L), sc = SCENES[st.scene];
  if(d.form){
    const bl = bankList(st.scene), ce = bl[Math.max(0, Math.min(bl.length - 1, st.bank|0))];
    const base = ce ? Object.assign(defaultsFor(st.scene), ce.p) : defaultsFor(st.scene), v = Math.max(0, Math.min(1, +SETTINGS.variation));
    for(const [id,,min,max,step,,type] of sc.params){
      if(type===B){ if(rng() < .6*v) st.p[id] = rng()<.5?0:1; continue; }
      // stay near the preset so the result keeps the look, with occasional big jumps
      const span = (max-min)*(rng()<.2 ? v : .36*v);
      let x = base[id] + rr(-span, span,rng);
      st.p[id] = Math.max(min, Math.min(max, Math.round(x/step)*step));
    }
    st.g.seed = Math.floor(rng()*100);
  }
  if(d.colour) randomPalette(st,rng);
  if(d.motion){
    const n = motionList(st.scene).length, cur = st.mo ? st.mo.set|0 : -1;
    let i = Math.floor(rng()*(n - 1)); if(i >= cur) i++;   // a different set
    st.mo = motionFromSet(st.scene, i, true); if(st === S) moFade = null;
  }
  if(d.text){
    st.text.font = TEXT_FONTS[Math.floor(rng()*TEXT_FONTS.length)];
    st.text.track = Math.round(rr(-.03, .18,rng)*200)/200;
  }
  return anyGroup(d);
}
// an edit still waiting to be saved (a slider, a lock) becomes its own Undo step before a randomise or an undo
function flushPendingSave(){ if(hashTimer){ clearTimeout(hashTimer); hashTimer = null; saveHash(); } }
// Randomise (R): the layer being edited. A locked layer is left alone. Returns false when nothing changed.
function randomise(){
  const L = layered() ? LAYERS[ACTIVE] : null;
  if(L && L.lock){ flash('#rnd', 'Layer locked'); return false; }
  if(!anyGroup(randomGroups(S, L))){ flash('#rnd', anyGroup(randomGroups(S, null)) ? 'Colours linked' : 'All kept'); return false; }
  flushPendingSave(); cancelMorph();
  randomiseState(S, L);
  buildPanel(); saveHash();
  return true;
}
// Randomise all layers (Shift+R): every unlocked layer at once, saved as one change so one Undo restores the stack.
// With a single visualizer it is plain Randomise.
function randomiseAll(){
  if(!layered()) return randomise();
  const open = LAYERS.filter(l => !l.lock);
  if(!open.length){ flash('#rnd', 'All layers locked'); return false; }
  const todo = open.filter(l => anyGroup(randomGroups(l.st, l)));
  if(!todo.length){ flash('#rnd', 'All kept'); return false; }
  flushPendingSave(); cancelMorph();
  for(const l of todo) randomiseState(l.st, l);
  buildPanel(); saveHash();
  return true;
}

/* URL hash persistence. A link holds only what differs from the look's built-in preset, as
   '#z1.' + base64url(deflate-raw(JSON)) — or '#j1.' + base64url(JSON) when that is shorter or the
   browser can't compress. Old '#<base64 JSON>' links still open. Looks based on one of your own
   presets are stored relative to the visualizer's first preset, so links work in any browser. */
let hashTimer = null, hashSeq = 0;
const LAYER_DEFAULTS = {blend:2, opacity:1, key:.06, soft:.05, kinv:0, scale:1, x:0, y:0, turn:0, flipX:0, flipY:0, rate:1, off:0, on:true, palLink:0, palTurn:0, mask:0, mPos:0, mX:0, mSize:.6, mW:1, mSoft:.05, mInv:0, lock:false, detail:0};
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
  if(st.revealTrack) o.rt=st.revealTrack;
  if(st.drawn) o.d = st.drawn;   // strokes drawn on the canvas
  if(st.img) o.i = st.img;   // the cut-out's picture travels with the look
  if(st.video) o.v = st.video;   // which video file, never the file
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
  if(o.rt) st.revealTrack=o.rt;
  if(o.d) st.drawn = o.d;
  if(typeof o.i === 'string') st.img = o.i;   // checked by sanitizeState
  if(o.v) st.video = o.v;
  if(o.pal) st.pal = o.pal; if(o.bg) st.bg = o.bg; if(o.mo) st.mo = o.mo;
  st.aspect = o.ar ?? .5625; st.res = o.r ?? 1;
  return sanitizeState(st);
}
function linkObject(){
  if(!layered() && !LAYERS[0]?.camera && !LAYERS[0]?.formats && !LAYERS[0]?.repeater && !LAYERS[0]?.routes && !LAYERS[0]?.perf && !LAYERS[0]?.track && !LAYERS[0]?.label && !LAYERS[0]?.turn && !LAYERS[0]?.flipX && !LAYERS[0]?.flipY) return compactLook(S);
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
  if(perfRun) return;   // a performance is being recorded: what it moves is put back (12e3-performance.js)
  let o = null; try{ o = linkObject(); }catch(e){}
  if(o){ const seq = ++hashSeq; encodeHash(o).then(h=>{ if(seq === hashSeq) try{ history.replaceState(null, '', '#' + h); }catch(e){} }); }
  if(SETTINGS.autoProject && !histRestoring) scheduleProject();
  histRecord();
  tlEdited();   // while the timeline is on screen, the change goes into the clip on screen (14d-timeline.js)
}
// Copy link: make sure the address bar holds the current look before copying it
async function linkForNow(){ const h = await encodeHash(linkObject()); hashSeq++; try{ history.replaceState(null, '', '#' + h); }catch(e){} return shareUrl(h); }

/* Short links: Copy short link turns the full link (every setting of every layer) into an
   https://is.gd/… link, so it fits in a post or a bio. is.gd is free, needs no account and answers
   pages on any site; it keeps the long link, the short one redirects to it, and the page reads the
   look from the address as usual. A link always points at the public site, unless the page is
   itself served from a public web address (so a copy opened in the claude.ai viewer, from a file
   or from localhost still makes links that work for everyone). Your own pictures never go to
   is.gd: the short link leaves them out. If is.gd can't be reached, you get the full link. */
const SHARE_HOME = 'https://geoff-maddock.github.io/gradient-forms/';
const SHORTENER = 'https://is.gd/create.php?format=json&url=', SHORT_MAX = 5000;   // is.gd's longest link
const SHORT_OK = /^https:\/\/is\.gd\/[A-Za-z0-9_-]{1,30}$/;
function shareUrl(h, loc = location, inViewer = !!(window.claude && typeof window.claude.use === 'function')){
  const local = !/^https?:$/.test(loc.protocol) || /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(loc.hostname);
  return (inViewer || local ? SHARE_HOME : loc.origin + loc.pathname + loc.search) + '#' + h;
}
function withoutPictures(o){   // the link object with every layer's picture and video left out; null if there were none
  const has = st => !!st && (st.i !== undefined || st.v !== undefined), strip = st => { if(!has(st)) return st; const c = Object.assign({}, st); delete c.i; delete c.v; return c; };
  if(Array.isArray(o.L)) return o.L.some(l => has(l.st)) ? Object.assign({}, o, {L: o.L.map(l => Object.assign({}, l, {st: strip(l.st)}))}) : null;
  return has(o) ? strip(o) : null;
}
const shortCache = new Map();
async function shortenUrl(url, get = fetch){
  if(url.length > SHORT_MAX) throw new Error('too long to shorten');
  if(shortCache.has(url)) return shortCache.get(url);
  const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), 8000);
  try{
    const r = await get(SHORTENER + encodeURIComponent(url), {signal: ctl && ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    const j = await r.json();
    if(!j || typeof j.shorturl !== 'string' || !SHORT_OK.test(j.shorturl)) throw new Error((j && j.errormessage) || 'no short link');
    shortCache.set(url, j.shorturl);
    return j.shorturl;
  }finally{ if(t) clearTimeout(t); }
}
// {url, note}: the short link, or the full link with the reason it isn't short
async function shortLinkForNow(get){
  const o = linkObject(), h = await encodeHash(o);
  hashSeq++; try{ history.replaceState(null, '', '#' + h); }catch(e){}
  const bare = withoutPictures(o), full = shareUrl(bare ? await encodeHash(bare) : h);
  try{ return {url: await shortenUrl(full, get), note: bare ? /"i":/.test(JSON.stringify(o)) ? 'without your picture' : 'without your video' : ''}; }
  catch(e){ return {url: shareUrl(h), note: full.length > SHORT_MAX ? 'full link: too long to shorten' : 'full link: is.gd didn\'t answer'}; }
}
function saveHashSoon(){ clearTimeout(hashTimer); hashTimer = setTimeout(()=>{ hashTimer = null; saveHash(); }, 400); }

/* undo / redo: every saved change (the same moments the link updates) records a snapshot of
   all layers. Slider drags settle into one step because saving waits for 0.4 s of quiet.
   Aspect and resolution are view settings, so they are left out. */
const HIST_MAX = 150;
let hist = [], histIdx = -1, histRestoring = false;
const histText = o => JSON.stringify(o, (k, v)=> k === 'aspect' || k === 'res' ? undefined : v);
function histSnap(){
  return histText({tl:tlHist(), scene:CUR_SCENE, active:ACTIVE, layers:LAYERS.map(l=>Object.assign(layerProps(l), {st:l.st}))});   // tl: the timeline clip on screen and its keyframes (14d-timeline.js)
}
function histPush(s){
  hist = hist.slice(0, histIdx + 1); hist.push(s);
  if(hist.length > HIST_MAX) hist.shift();
  histIdx = hist.length - 1;
}
function histRecord(){
  if(histRestoring || morph || !LAYERS.length) return;
  histBase();
  const s = histSnap(); if(s === hist[histIdx]) return;
  histPush(s);
  syncUndoBtns();
}
function histGo(d){
  flushPendingSave();   // keep an edit still waiting to be saved
  if(morph){ cancelMorph(); saveHash(); }
  const j = histIdx + d; if(j < 0 || j >= hist.length) return false;
  const o = JSON.parse(hist[j]);
  const list = o.layers.map(l=>{ const st = sanitizeState(l.st); return st ? newLayer(st, layerProps(l)) : null; }).filter(Boolean);
  if(!list.length) return false;
  histIdx = j; histRestoring = true;
  try{
    const clip = tlHistShow(o.tl);
    CUR_SCENE = o.scene; setLayers(list, o.active);
    if(clip) tlHistDone(clip, o.tl.keys);
  }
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

