/* ============================================================================
   Flyer overlay: the layout from 06b-flyer.js is drawn into a 2D canvas the
   size of the frame and laid over it (premultiplied "over") as the last step
   of draw(), so the preview, PNG, the output window and every export carry it.
   The canvas is redrawn only when the phase, size, fields or fonts change, so
   anti-aliasing samples at one phase share a single 2D draw.
   ========================================================================== */
const FLYER_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uT;
uniform vec2 uRes;
void main(){ fragColor = texture(uT, gl_FragCoord.xy/uRes); }`;
let flyerCv = null, flyerCtx = null, flyerTex = null, flyerProg = null, flyerKey = '', flyerGen = 0;
const flyerActive = ()=> !!(FLYER.on && FLYER_LAYOUTS[FLYER.layout]);
function flyerChanged(){ flyerGen++; saveFlyer(); requestDraw(); }

/* the layouts' fonts: a canvas only uses a web font once it has loaded, so ask for them up front and
   redraw when they arrive. Exports check them first (checkFonts in 11a-fonts.js) */
function loadFlyerFonts(){
  return Promise.all(Object.keys(FLYER_FONTS).map(fam => loadFont(fam, ' '))).then(()=>{ flyerGen++; requestDraw(); });
}
if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', ()=>{ flyerGen++; requestDraw(); });
// the letters the flyer sets in each font, found by laying it out small at a few moments of its loop: font -> letters
function flyerLetters(aspect){
  const got = new Map(), listen = ctx => {
    for(const k of ['fillText', 'strokeText']) ctx[k] = str => {
      const fam = (/px ("?)([^",]+)\1/.exec(ctx.font) || [])[2];
      if(Object.hasOwn(FLYER_FONTS, fam)) got.set(fam, (got.get(fam) || '') + str);
    };
    return ctx;
  };
  const W = Math.round(240*Math.min(1, aspect)), H = Math.round(W/aspect);
  // layouts that draw type into canvases of their own do it through mk
  const assets = Object.assign({}, flyerAssets, {cache: new WeakMap(), mk: (w, h)=>{ const c = flyerAssets.mk(w, h), x = c.getContext('2d'); if(x) listen(x); return c; }});
  const ctx = listen(assets.mk(W, H).getContext('2d'));
  for(let i = 0; i < 8; i++) try{ drawFlyer(ctx, W, H, (i + .5)/8, FLYER, assets); }catch(e){ console.warn('flyer layout failed', e); }
  return got;
}

/* headliner logos and photos: data URLs decoded once into images; the layouts get them through `flyerAssets` */
const flyerImgs = new Map();   // data URL -> {img, ok, p}
function flyerImg(url){
  if(!url) return null;
  let e = flyerImgs.get(url);
  if(!e){
    e = {img: new Image(), ok: false};
    e.p = new Promise(res => { e.img.onload = ()=>{ e.ok = true; flyerGen++; requestDraw(); res(); }; e.img.onerror = ()=>res(); });
    e.img.src = url; flyerImgs.set(url, e);
  }
  return e.ok ? e.img : null;
}
const flyerAssets = {
  logo: i => flyerImg(flyerImageUrl('logo' + i)),
  photo: i => flyerImg(flyerImageUrl('photo' + i)),
  art: ()=>flyerImg(flyerImageUrl('art')),
  mk: (w, h)=>{ const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; },
  cache: new WeakMap(),
};
// exports wait for the slots in use to decode (briefly), like the fonts
function flyerImagesOrTimeout(ms){
  const ps = [];
  const slots = ['art']; for(let i = 0; i < 4; i++) slots.push('logo' + i, 'photo' + i);
  for(const k of slots){ const u = flyerImageUrl(k); if(u){ flyerImg(u); ps.push(flyerImgs.get(u).p); } }
  return Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, ms))]);
}
/* the show pack: show-pack.json published beside the page carries the default images ({images: {logo0: dataURL, ...}}),
   so the artists' pictures live with the artifact and not in the public repo. Opened from a file, there is none. */
function loadShowPack(){
  if(typeof fetch !== 'function' || location.protocol === 'file:') return Promise.resolve();
  return fetch('show-pack.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).then(j => {
    if(!j || typeof j.images !== 'object') return;
    for(const [k, v] of Object.entries(j.images)) if(FLYER_SLOT.test(k) && typeof v === 'string' && SAFE_IMAGE.test(v)) FLYER_PACK.images[k] = v;
    flyerGen++; requestDraw();
    if(curTab() === 'flyer' && document.getElementById('flImages')) buildPanel();   // show the pack's pictures in the picker
  }).catch(()=>{});
}
// a picked file becomes a modest data URL: logos keep transparency (PNG), photos go to JPEG
async function flyerImageFile(f, kind){
  const url = URL.createObjectURL(f);
  try{
    const img = await new Promise((res, rej)=>{ const i = new Image(); i.onload = ()=>res(i); i.onerror = ()=>rej(new Error('not an image this browser can read')); i.src = url; });
    const max = kind === 'logo' ? 800 : kind === 'art' ? 1600 : 640, w = img.naturalWidth || max, h = img.naturalHeight || max, k = Math.min(1, max/Math.max(w, h));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w*k)); cv.height = Math.max(1, Math.round(h*k));
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return kind === 'logo' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', kind === 'art' ? .88 : .85);
  } finally { URL.revokeObjectURL(url); }
}

// lay the flyer over what draw() just put in OUT_FB (never over Overview tiles or thumbnails)
function drawFlyerOverlay(ph){
  if(!flyerActive() || VIEW) return;
  const w = canvas.width, h = canvas.height;
  if(!flyerCv){ flyerCv = document.createElement('canvas'); flyerCtx = flyerCv.getContext('2d'); }
  if(flyerCv.width !== w || flyerCv.height !== h){ flyerCv.width = w; flyerCv.height = h; flyerKey = ''; }
  const key = ph + '|' + w + 'x' + h + '|' + flyerGen;
  if(!flyerTex){
    flyerTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, flyerTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    flyerKey = '';
  }
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, flyerTex);
  if(key !== flyerKey){
    flyerCtx.setTransform(1, 0, 0, 1, 0, 0); flyerCtx.clearRect(0, 0, w, h);
    const boxes = recording ? null : [];   // where each part landed, for dragging on the preview
    try{ drawFlyer(flyerCtx, w, h, ph, FLYER, flyerAssets, boxes); }catch(e){ if(recording) throw e; console.warn('flyer layout failed', e); }
    if(boxes) flyerBoxes = boxes;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flyerCv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    flyerKey = key;
  }
  if(!flyerProg) flyerProg = quadProgram(FLYER_FS, ['uT', 'uRes']);
  gl.bindFramebuffer(gl.FRAMEBUFFER, OUT_FB);
  gl.viewport(0, 0, w, h);
  gl.useProgram(flyerProg.pr); bindQuad();
  gl.uniform1i(flyerProg.loc.uT, 5); gl.uniform2f(flyerProg.loc.uRes, w, h);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // premultiplied over; alpha stacks the same way for PNG sequences
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
}

/* moving the type by hand: hover a part of the flyer on the preview to outline it, drag it somewhere else,
   double-click it to put it back. Moves are kept per look and frame shape in FLYER.moves, as fractions of the
   frame, so they carry into every export of that shape; the outline is a page element, never in a frame */
let flyerBoxes = [], flyerDrag = null;
const flyerHover = document.createElement('div');
flyerHover.id = 'flyerHover'; flyerHover.hidden = true;
canvas.parentNode.appendChild(flyerHover);
const flyerCanDrag = ()=> flyerActive() && !VIEW && !recording && !liveOn;
// the topmost part under a pointer event (canvas pixels), or null
function flyerPartAt(e){
  if(!flyerCanDrag()) return null;
  const r = canvas.getBoundingClientRect(); if(!r.width || !r.height) return null;
  const x = (e.clientX - r.left)/r.width*canvas.width, y = (e.clientY - r.top)/r.height*canvas.height;
  for(let i = flyerBoxes.length - 1; i >= 0; i--){ const b = flyerBoxes[i]; if(x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; }
  return null;
}
function flyerOutline(b){
  if(!b){ flyerHover.hidden = true; return; }
  const r = canvas.getBoundingClientRect(), st = canvas.parentNode.getBoundingClientRect(), sx = r.width/canvas.width, sy = r.height/canvas.height;
  Object.assign(flyerHover.style, {left: (r.left - st.left + b.x*sx) + 'px', top: (r.top - st.top + b.y*sy) + 'px', width: b.w*sx + 'px', height: b.h*sy + 'px'});
  flyerHover.hidden = false;
}
// set (or, at zero, clear) one part's move in the current look, for the preview's shape
function setFlyerMove(key, dx, dy){
  const lay = flyerMoveSet(FLYER.layout, canvas.width, canvas.height), mv = FLYER.moves[lay] || (FLYER.moves[lay] = {});
  if(Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) delete mv[key];
  else mv[key] = [Math.round(fclamp(dx, -1, 1)*1e4)/1e4, Math.round(fclamp(dy, -1, 1)*1e4)/1e4];
  if(!Object.keys(mv).length) delete FLYER.moves[lay];
  flyerGen++; requestDraw();
}
const flyerLookSets = ()=> Object.keys(FLYER.moves).filter(k => k.startsWith(FLYER.layout + '@'));   // the current look's moves, every shape
const flyerHasMoves = ()=> flyerLookSets().length > 0;
function flyerMovesChanged(){ saveFlyer(); const b = document.getElementById('flMoves'); if(b) b.disabled = !flyerHasMoves(); }
canvas.addEventListener('pointermove', e=>{
  if(flyerDrag) return;
  const b = flyerPartAt(e);
  canvas.style.cursor = b ? 'grab' : ''; flyerOutline(b);
});
canvas.addEventListener('pointerleave', ()=>{ if(!flyerDrag){ canvas.style.cursor = ''; flyerOutline(null); } });
canvas.addEventListener('pointerdown', e=>{
  if(e.button !== 0) return;
  const b = flyerPartAt(e); if(!b) return;
  e.preventDefault(); canvas.setPointerCapture(e.pointerId);
  const r = canvas.getBoundingClientRect(), cx = (b.x + b.w/2)/canvas.width, cy = (b.y + b.h/2)/canvas.height;
  flyerDrag = {b, moved: false};
  canvas.style.cursor = 'grabbing'; flyerOutline(b);
  const move = ev=>{
    if(!flyerDrag.moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;   // a click, not a drag
    flyerDrag.moved = true;
    const nx = fclamp(cx + (ev.clientX - e.clientX)/r.width, 0, 1) - cx, ny = fclamp(cy + (ev.clientY - e.clientY)/r.height, 0, 1) - cy;   // the part's centre stays on the frame
    setFlyerMove(b.key, b.dx + nx, b.dy + ny);
    flyerOutline({x: b.x + nx*canvas.width, y: b.y + ny*canvas.height, w: b.w, h: b.h});
  };
  const end = ()=>{
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', end); canvas.removeEventListener('pointercancel', end);
    if(flyerDrag.moved) flyerMovesChanged();
    flyerDrag = null; canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
});
canvas.addEventListener('dblclick', e=>{
  const b = flyerPartAt(e); if(!b || (!b.dx && !b.dy)) return;
  setFlyerMove(b.key, 0, 0); flyerMovesChanged(); flyerOutline(null);
});

/* a ready-made look: its visual (layers with their own gradient stops and globals) and its layout */
function flyerLayer(d){
  const l = layerFromDef(d);
  if(d.pal){ l.st.pal.mode = 1; l.st.pal.stops = d.pal.slice(); }
  if(d.g) Object.assign(l.st.g, d.g);
  return l;
}
function applyFlyerLook(i){
  const look = FLYER_LOOKS[i]; if(!look) return;
  const list = look.layers.map(flyerLayer);
  list[0].st.g.loop = look.loop;
  FLYER.look = i; FLYER.layout = look.layout; FLYER.on = true; FLYER.show = {};   // a look brings its own banner / badge / tagline defaults
  CUR_SCENE = -1;
  setLayers(list, 0);
  flyerChanged();
}

/* the current look's own options (L.options), as sliders, colour pickers and switches */
function flyerOptsHtml(){
  const L = FLYER_LAYOUTS[FLYER.layout]; if(!L || !L.options) return '';
  const v = flyerOpts(FLYER, L);
  return `<div class="flyerOpts"><div class="flyerHeadName">Look options</div>` + L.options.map(o => o.type === 'check'
    ? `<label class="flyerOn"><input type="checkbox" data-opt="${o.key}" ${v[o.key] ? 'checked' : ''}> ${esc(o.label)}</label>`
    : `<div class="erow"><label for="flo_${o.key}">${esc(o.label)}</label>${o.type === 'color'
      ? `<input type="color" id="flo_${o.key}" data-opt="${o.key}" value="${v[o.key]}">`
      : `<div class="flyerRange"><input type="range" id="flo_${o.key}" data-opt="${o.key}" min="${o.min}" max="${o.max}" step="${o.step}" value="${v[o.key]}"><span>${v[o.key]}</span></div>`}</div>`).join('') +
    `<div class="btns"><button id="flOptsReset" title="Put this look's options back to how it ships">Reset look options</button></div></div>`;
}
/* the Flyer tab: looks, the type layout on its own, and the show's details */
function buildFlyerSection(){
  const sec = section('Flyer', true);
  sec.innerHTML = `
    <div class="hint">Animated show flyers: your line-up set as moving type over a looping visual. Pick a look to load its visual and type together, or change only the type below. Set the poster shape with the aspect menu (4:5 feed post, 9:16 story, 1:1), then <b>Export…</b> for MP4 or GIF, or <b>PNG</b> for a still.</div>
    <div class="flyerLooks">${FLYER_LOOKS.map((l, i)=>`<button data-look="${i}" class="${i === FLYER.look && FLYER.layout === l.layout ? 'on' : ''}">${String(i + 1).padStart(2, '0')} ${esc(l.name)}</button>`).join('')}</div>
    <div class="erow"><label for="flLayout">Type</label><select id="flLayout">${Object.entries(FLYER_LAYOUTS).map(([k, L])=>`<option value="${k}" ${k === FLYER.layout ? 'selected' : ''}>${esc(L.name)}</option>`).join('')}</select></div>
    <div class="erow"><label for="flArrange">Text layout</label><select id="flArrange" title="Where the type sits; each adapts to tall, square and wide frames">${Object.entries(FLYER_ARRANGE).map(([k, a])=>`<option value="${k}" ${k === FLYER.arrange ? 'selected' : ''} title="${esc(a.hint)}">${esc(a.name)}</option>`).join('')}</select></div>
    <div class="hint" id="flArrangeHint">${esc((FLYER_ARRANGE[FLYER.arrange] || FLYER_ARRANGE.stack).hint)}</div>
    <div class="erow"><label for="flEnergy">Energy</label><select id="flEnergy" title="How hard the type hits the beat, in every look">${FLYER_ENERGY.map(([n], i)=>`<option value="${i}" ${i === FLYER.energy ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <label class="flyerOn"><input type="checkbox" id="flOn" ${FLYER.on ? 'checked' : ''}> Show the flyer text</label>
    <div class="hint">Drag any line of type on the preview to move it; double-click it to put it back. Moves are kept for each look and frame shape (tall, square, wide).</div>
    <div class="btns"><button id="flMoves" ${flyerHasMoves() ? '' : 'disabled'} title="Put every line of this look's type back where the layout sets it">Reset positions</button></div>` + flyerOptsHtml();
  sec.querySelectorAll('[data-look]').forEach(b => b.onclick = ()=>applyFlyerLook(+b.dataset.look));
  sec.querySelector('#flLayout').onchange = e=>{ FLYER.layout = e.target.value; FLYER.on = true; flyerChanged(); buildPanel(); };   // rebuilds Reset positions for the new look
  sec.querySelector('#flOn').onchange = e=>{ FLYER.on = e.target.checked; flyerChanged(); };
  sec.querySelector('#flArrange').onchange = e=>{ FLYER.arrange = e.target.value; sec.querySelector('#flArrangeHint').textContent = FLYER_ARRANGE[FLYER.arrange].hint; flyerChanged(); };
  sec.querySelector('#flEnergy').onchange = e=>{ FLYER.energy = +e.target.value; flyerChanged(); };
  sec.querySelector('#flMoves').onclick = ()=>{ for(const k of flyerLookSets()) delete FLYER.moves[k]; flyerChanged(); flyerMovesChanged(); };
  const LO = FLYER_LAYOUTS[FLYER.layout];
  sec.querySelectorAll('[data-opt]').forEach(el => el[el.type === 'checkbox' ? 'onchange' : 'oninput'] = ()=>{
    const o = (LO.options || []).find(x => x.key === el.dataset.opt); if(!o) return;
    const v = flyerOpt(o, o.type === 'check' ? el.checked : o.type === 'color' ? el.value : +el.value); if(v === undefined) return;
    (FLYER.opts[FLYER.layout] = FLYER.opts[FLYER.layout] || {})[o.key] = v;
    if(o.type === 'range') el.nextElementSibling.textContent = v;
    flyerChanged();
  });
  const optReset = sec.querySelector('#flOptsReset'); if(optReset) optReset.onclick = ()=>{ delete FLYER.opts[FLYER.layout]; flyerChanged(); buildPanel(); };
  const det = section('Show details', true);
  const shows = flyerShows(FLYER, FLYER_LAYOUTS[FLYER.layout]), extra = new Set(FLYER_EXTRAS.map(e => e[0]));
  det.innerHTML = FLYER_FIELDS.map(([k, label, kind])=>`<div class="flyerField"><label for="fl_${k}">${esc(label)}</label>${extra.has(k)
    ? `<label class="flyerShow" title="Show the ${esc(label.toLowerCase())} on this flyer"><input type="checkbox" data-show="${k}" ${shows[k] ? 'checked' : ''}> show</label>` : ''}${kind === 'area'
    ? `<textarea id="fl_${k}" rows="3" spellcheck="false">${esc(FLYER.fields[k] || '')}</textarea>`
    : `<input type="text" id="fl_${k}" value="${esc(FLYER.fields[k] || '')}" spellcheck="false">`}</div>`).join('') +
    `<div class="btns"><button id="flReset" title="Back to the details this flyer shipped with">Reset details</button></div>`;
  for(const [k] of FLYER_FIELDS){ const el = det.querySelector('#fl_' + k); el.oninput = ()=>{ FLYER.fields[k] = el.value; flyerChanged(); }; }
  det.querySelectorAll('[data-show]').forEach(c => c.onchange = ()=>{ FLYER.show[c.dataset.show] = c.checked; flyerChanged(); });
  det.querySelector('#flReset').onclick = b => confirmDelete(b.currentTarget, ()=>{ FLYER.fields = Object.assign({}, FLYER_DEFAULT); flyerChanged(); buildPanel(); });
  buildFlyerImages();
}
/* Images: a logo (set in place of the name) and a photo (beside it) for each headliner */
function buildFlyerImages(){
  const sec = section('Images', false), heads = flyerHeads(Object.assign({}, FLYER_DEFAULT, FLYER.fields));
  const slot = (k, i, label)=>{
    const id = k + (i == null ? '' : i), u = flyerImageUrl(id), own = typeof FLYER.images[id] === 'string';
    return `<div class="flyerImg" data-slot="${id}"><div class="flyerThumb ${k}">${u ? `<img src="${u}" alt="">` : '<span>none</span>'}</div>
      <div class="btns"><button data-pick="${id}" title="Choose an image file">${u ? 'Change' : 'Add'} ${label}…</button>${u ? `<button data-drop="${id}" title="Use no ${label}">×</button>` : ''}${own && FLYER_PACK.images[id] ? `<button data-pack="${id}" title="Back to the show pack's ${label}">Pack</button>` : ''}</div></div>`;
  };
  sec.id = 'flImages';
  sec.innerHTML = `<div class="hint">A logo is set in place of the headliner's name; a photo sits beside it, treated to match the look.</div>` +
    `<div class="flyerHead"><div class="flyerHeadName">Illustration <span class="hintInline">(the Illustrated look)</span></div>${slot('art', null, 'illustration')}</div>` +
    (heads.length ? heads.map((h, i)=>`<div class="flyerHead"><div class="flyerHeadName">${esc(h.name)}</div>${slot('logo', i, 'logo')}${slot('photo', i, 'photo')}</div>`).join('') : '<div class="hint">Add headliners under Show details first.</div>') +
    `<div class="btns"><button id="flFit" class="${FLYER.fit ? 'on' : ''}" aria-pressed="${FLYER.fit}" title="Shape each photo frame to its photo, size logos by area so square or tall ones aren't small, and space the headliners by their real heights">Fit layout to images</button></div>
    <label class="flyerOn"><input type="checkbox" id="flLogos" ${FLYER.useLogos ? 'checked' : ''}> Use logos</label>
    <label class="flyerOn"><input type="checkbox" id="flPhotos" ${FLYER.usePhotos ? 'checked' : ''}> Show photos</label>
    <div class="hint" id="flImgMsg"></div><input type="file" id="flImgIn" accept="image/*" hidden>`;
  const input = sec.querySelector('#flImgIn'), msg = sec.querySelector('#flImgMsg');
  let target = null;
  const set = (k, v)=>{ if(v === undefined) delete FLYER.images[k]; else FLYER.images[k] = v; flyerGen++; if(!saveFlyer()) msg.textContent = 'That image is too big to keep after a reload; it’s used for now.'; requestDraw(); buildPanel(); };
  sec.querySelectorAll('[data-pick]').forEach(b => b.onclick = ()=>{ target = b.dataset.pick; input.value = ''; input.click(); });
  sec.querySelectorAll('[data-drop]').forEach(b => b.onclick = ()=>set(b.dataset.drop, ''));
  sec.querySelectorAll('[data-pack]').forEach(b => b.onclick = ()=>set(b.dataset.pack, undefined));
  input.onchange = async ()=>{
    const f = input.files[0]; if(!f || !target) return;
    try{ set(target, await flyerImageFile(f, target.startsWith('logo') ? 'logo' : target === 'art' ? 'art' : 'photo')); }
    catch(e){ msg.textContent = 'Couldn’t use that file (' + e.message + ').'; }
  };
  sec.querySelector('#flFit').onclick = ()=>{ FLYER.fit = !FLYER.fit; flyerChanged(); buildPanel(); };
  sec.querySelector('#flLogos').onchange = e=>{ FLYER.useLogos = e.target.checked; flyerChanged(); };
  sec.querySelector('#flPhotos').onchange = e=>{ FLYER.usePhotos = e.target.checked; flyerChanged(); };
}
loadFlyerFonts();
loadShowPack();
