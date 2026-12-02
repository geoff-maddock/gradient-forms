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

/* the layouts' Google fonts: a canvas only uses a web font once it has loaded, so ask for them up
   front, redraw when they arrive, and let exports wait for them (briefly, in case they're offline) */
let flyerFontsP = null;
function loadFlyerFonts(){
  if(flyerFontsP) return flyerFontsP;
  if(!document.fonts || !document.fonts.load) return (flyerFontsP = Promise.resolve());
  flyerFontsP = Promise.all(Object.entries(FLYER_FONTS).map(([fam, w])=>document.fonts.load(`${w} 40px "${fam}"`).catch(()=>{})))
    .then(()=>{ flyerGen++; requestDraw(); });
  return flyerFontsP;
}
if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', ()=>{ flyerGen++; requestDraw(); });
const flyerFontsOrTimeout = ms => Promise.race([loadFlyerFonts(), new Promise(r => setTimeout(r, ms))]);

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
    try{ drawFlyer(flyerCtx, w, h, ph, FLYER); }catch(e){ console.warn('flyer layout failed', e); }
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
  FLYER.look = i; FLYER.layout = look.layout; FLYER.on = true;
  CUR_SCENE = -1;
  setLayers(list, 0);
  flyerChanged();
}

/* the Flyer tab: looks, the type layout on its own, and the show's details */
function buildFlyerSection(){
  const sec = section('Flyer', true);
  sec.innerHTML = `
    <div class="hint">Pick a look to load its visual and type together, or change only the type below. Set the poster shape with the aspect menu (4:5 feed post, 9:16 story, 1:1), then <b>Export…</b> for MP4 or GIF, or <b>PNG</b> for a still.</div>
    <div class="flyerLooks">${FLYER_LOOKS.map((l, i)=>`<button data-look="${i}" class="${i === FLYER.look && FLYER.layout === l.layout ? 'on' : ''}">${String(i + 1).padStart(2, '0')} ${esc(l.name)}</button>`).join('')}</div>
    <div class="erow"><label for="flLayout">Type</label><select id="flLayout">${Object.entries(FLYER_LAYOUTS).map(([k, L])=>`<option value="${k}" ${k === FLYER.layout ? 'selected' : ''}>${esc(L.name)}</option>`).join('')}</select></div>
    <label class="flyerOn"><input type="checkbox" id="flOn" ${FLYER.on ? 'checked' : ''}> Show the flyer text</label>`;
  sec.querySelectorAll('[data-look]').forEach(b => b.onclick = ()=>applyFlyerLook(+b.dataset.look));
  sec.querySelector('#flLayout').onchange = e=>{ FLYER.layout = e.target.value; FLYER.on = true; flyerChanged(); buildPanel(); };
  sec.querySelector('#flOn').onchange = e=>{ FLYER.on = e.target.checked; flyerChanged(); };
  const det = section('Show details', true);
  det.innerHTML = FLYER_FIELDS.map(([k, label, kind])=>`<div class="flyerField"><label for="fl_${k}">${esc(label)}</label>${kind === 'area'
    ? `<textarea id="fl_${k}" rows="3" spellcheck="false">${esc(FLYER.fields[k] || '')}</textarea>`
    : `<input type="text" id="fl_${k}" value="${esc(FLYER.fields[k] || '')}" spellcheck="false">`}</div>`).join('') +
    `<div class="btns"><button id="flReset" title="Back to the details this flyer shipped with">Reset details</button></div>`;
  for(const [k] of FLYER_FIELDS){ const el = det.querySelector('#fl_' + k); el.oninput = ()=>{ FLYER.fields[k] = el.value; flyerChanged(); }; }
  det.querySelector('#flReset').onclick = b => confirmDelete(b.currentTarget, ()=>{ FLYER.fields = Object.assign({}, FLYER_DEFAULT); flyerChanged(); buildPanel(); });
}
loadFlyerFonts();
