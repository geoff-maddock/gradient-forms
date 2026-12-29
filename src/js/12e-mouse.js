/* ============================================================================
   Mouse mode over the image: the canvas wiring and the Look tab control (the
   rules are in 09g-mouse-map.js). The mode, the X–Y choices and press-to-play
   are settings, so they stay out of looks and share links. Changes go into the
   current look (the selected layer when layered) like a slider edit: the
   sliders follow, the link updates, and a drag is one undo step.
   ========================================================================== */
if(!MOUSE_MODES.includes(SETTINGS.mouseMode)) SETTINGS.mouseMode = 'off';
if(!SETTINGS.mouseXY || typeof SETTINGS.mouseXY !== 'object' || Array.isArray(SETTINGS.mouseXY)) SETTINGS.mouseXY = {};
if(!SETTINGS.mouseWheel || typeof SETTINGS.mouseWheel !== 'object' || Array.isArray(SETTINGS.mouseWheel)) SETTINGS.mouseWheel = {};   // X–Y: what the wheel plays, per visualizer
if(!SETTINGS.mousePick || typeof SETTINGS.mousePick !== 'object' || Array.isArray(SETTINGS.mousePick)) SETTINGS.mousePick = {};   // which of its options each visualizer is on; none: the first
SETTINGS.mouseMore = !!SETTINGS.mouseMore;   // the longer list of options
if(typeof SETTINGS.mouseHold !== 'boolean') SETTINGS.mouseHold = true;   // X–Y plays only while pressed, so reaching for the panel doesn't change the look

let mouseG = null, mouseAt = null, mouseGMode = null, mouseGOpt = null;   // the press being dragged, where the pointer was (fractions of the frame), and its mode (Alt swaps Drag and X–Y)
const mouseTouches = new Map();   // the pointers down in this press (id → client position), for a two-finger pinch
let mousePinch = 0;   // while two fingers are down in Drag mode: how far apart they were (px)
const mouseSpread = ()=> { const [a, b] = [...mouseTouches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const mouseChip = document.createElement('div'), mouseCross = document.createElement('div');
mouseChip.id = 'mouseChip'; mouseChip.hidden = true; mouseChip.setAttribute('aria-hidden', 'true');
mouseCross.id = 'mouseCross'; mouseCross.hidden = true; mouseCross.setAttribute('aria-hidden', 'true');
mouseCross.innerHTML = '<i class="h"></i><i class="v"></i><span></span>';
canvas.parentNode.appendChild(mouseChip); canvas.parentNode.appendChild(mouseCross);

const mouseIgnored = ()=> overviewOn || stageMode || liveOn || !!recording;   // Overview, Stage mode, clean output and exports
// a form you stand inside (a street) turns and walks without switching Drag on first, until Off is picked
const mouseBase = ()=> SETTINGS.mouseMode === 'off' && !SETTINGS.mouseStill && mouseSt() && MOUSE_MAP[mouseSt().scene]?.look ? 'drag' : SETTINGS.mouseMode;
const mouseList = ()=> { const st = mouseSt(); return st ? mouseOptions(st.scene, st.p, SETTINGS.mouseMore) : []; };
// what the mouse does now ({id, mode, ...} from mouseOptions); alt: with Alt held. null when it is off
function mouseOpt(alt){ const m = mouseModeFor(mouseBase(), alt), st = mouseSt(); return m === 'off' || !st ? null : mouseOptionOf(mouseList(), m, SETTINGS.mousePick[st.scene]); }
const mouseModeNow = ()=> mouseOpt()?.mode || 'off';
const mousePair = (st, o = mouseGOpt || mouseOpt()) => o?.pair || mouseXYPair(st.scene, SETTINGS.mouseXY, st.p);   // the two sliders X–Y plays
/* Move. The form slides about inside its picture, so nothing is cut off and its background stays. A layer that is already
   smaller, moved, turned or repeated moves as a whole instead, or the form would run into its own picture's edge. Arms
   linked to a body move with the body. */
const mouseMoved = ()=> { const l = mouseLayer(); return l && (shoulderParent(l, LAYERS) || l); };
function mouseMovesLayer(l){
  if(!(layered() || l.camera || l.formats || l.repeater || l.routes || l.track || l.turn || l.flipX || l.flipY)) return false;   // drawn without its layer settings (drawStack)
  const at = placeOf(l);
  return at !== l || +at.scale < 1 || !!(+at.x || +at.y || l.turn || l.flipX || l.flipY || l.repeater || trackOwner(l, LAYERS).track);
}
function mouseMove(st, a, b, k){
  const l = mouseMoved(), w = canvas.width || 1, h = canvas.height || 1; if(!l){ mouseDragApply(st, 'move', a, b, w/h, k); return; }
  let x = (b.x - a.x)*w*k, y = (a.y - b.y)*h*k; const whole = mouseMovesLayer(l), owner = trackOwner(l, LAYERS), at = placeOf(l);
  // back through the scene camera and the layer's shared motion, so it stays under the pointer
  for(const [, , c, s] of [cameraPose(LAYERS[0]?.camera, owner, phase, w, h), ...(owner.track ? [trackPose(owner.track, phase)] : [])]) [x, y] = [c*x + s*y, c*y - s*x];
  if(!whole){ const s = layered() ? Math.max(1, +at.scale || 1) : 1; mouseMoveForm(l.st, x*2/h/s, y*2/h/s); return; }
  at.x = mouseClamp((+at.x || 0) + 2*x/w, -2, 2); at.y = mouseClamp((+at.y || 0) + 2*y/h, -2, 2);
}
const mouseTouched = st => { const l = mouseMoved(), at = l && placeOf(l); return JSON.stringify([st.p, st.g, l && l.st.g, at && [at.x, at.y]]); };   // everything one drag can change
const mouseOn = ()=> mouseModeNow() !== 'off' && !mouseIgnored();
const mouseLayer = ()=> LAYERS[ACTIVE] || null;
const mouseSt = ()=> { const L = mouseLayer(); return L ? L.st : S; };
const mouseLocked = ()=> !!(mouseLayer() && LAYERS[ACTIVE].lock);
// A temporary selection. Only the resulting layer transforms belong in
// shared looks, exports and undo history. A new stack drops the selection.
let figureStack = null;
function figureParts(){
  const parts = LAYERS.filter(l => ['boneOracle','relicBearer','thornWings'].includes(l.st.scene));
  return parts.includes(mouseLayer()) && parts.filter(l=>l.st.scene==='boneOracle').length === 1 && parts.length>1 ? parts : [];
}
function movingFigure(){
  return figureStack === LAYERS && figureParts().length > 0;
}
function transformFigure(dx,dy,ratio){
  const parts = figureParts();
  if(!parts.length || parts.some(l=>l.lock) || !Number.isFinite(ratio)) return false;
  const root = parts.find(l=>l.st.scene==='boneOracle');
  const places=parts.map(placeOf), {x,y}=placeOf(root);
  // Clamp the whole selection together to preserve relative offsets.
  const next = places.map(l=>({x:x+dx+(l.x-x)*ratio,y:y+dy+(l.y-y)*ratio,scale:l.scale*ratio}));
  if(next.some(l=>Math.abs(l.x)>2 || Math.abs(l.y)>2 || l.scale<.1 || l.scale>3)) return false;
  placesOf(parts).forEach((l,i)=>Object.assign(l,next[i]));
  return true;
}
function fitShoulders(){
  const parts=figureParts(), torso=parts.find(l=>l.st.scene==='boneOracle');
  if(!torso || parts.some(l=>l.lock)) return;
  const p=torso.st.p;
  for(const arm of parts.filter(l=>l.st.scene==='relicBearer' && !l.st.p.attach && !l.st.p.solo)){
    for(const k of ['x','y','scale','rate','off']) arm[k]=torso[k];
    if(torso.formats) arm.formats=clone(torso.formats); else delete arm.formats;
    arm.st.g.zoom=torso.st.g.zoom;
    Object.assign(arm.st.p,{height:mouseClamp(p.height-.30*p.size,-.8,.8),
      root:mouseClamp(.21*p.size,.03,.65),breath:mouseClamp(p.breath,0,.16)});
  }
  mouseRefresh(); saveHash();
}
function mouseFrac(e){
  const r = canvas.getBoundingClientRect();
  return {x: (e.clientX - r.left)/(r.width || 1), y: (e.clientY - r.top)/(r.height || 1)};
}
function mouseChipText(){
  const st = mouseSt(); if(!st) return '';
  if(mouseLocked()) return 'Mouse · this layer is locked';
  const o = mouseOpt(), list = mouseList(), at = `Mouse ${list.findIndex(x => x.id === o?.id) + 1}/${list.length} · `; if(!o) return '';
  if(o.id === 'move' && movingFigure()) return figureParts().some(l=>l.lock) ? 'Mouse · unlock all figure parts to move' : 'Mouse · drag figure · wheel to scale';
  if(o.mode === 'drag') return at + o.words;
  const [x, y] = mousePair(st, o), w = mouseWheelTarget(st.scene, SETTINGS.mouseWheel), lbl = k => { if(k === 'zoom') return 'Zoom'; const d = mouseParamDef(st.scene, k); return d ? d[1] : k; };
  return `${at}X ${lbl(x)} · Y ${lbl(y)}${w ? ' · wheel ' + lbl(w) : ''}`;
}
function mousePlace(el, x, y){   // x, y: fractions of the frame, placed over the canvas inside #stage
  const r = canvas.getBoundingClientRect(), st = canvas.parentNode.getBoundingClientRect();
  el.style.left = (r.left - st.left + x*r.width) + 'px'; el.style.top = (r.top - st.top + y*r.height) + 'px';
}
// the chip, the cursor and touch handling follow the mode; called when it, the layer or the view changes
function syncMouse(){
  syncFocal();
  const on = mouseOn();
  canvas.style.touchAction = on ? 'none' : '';
  mouseChip.hidden = !on;
  if(on){ mouseChip.textContent = mouseChipText(); mousePlace(mouseChip, 0, 0); }
  if(!on) mouseCross.hidden = true;
  if(!flyerDrag) canvas.style.cursor = mouseCursor();
}
function mouseCursor(){
  if(!mouseOn() || mouseLocked()) return '';
  return (mouseGMode || mouseModeNow()) === 'xy' ? 'crosshair' : mouseG ? 'grabbing' : 'grab';
}
function mouseShowCross(f){
  const st = mouseSt(); if(!st || (mouseGMode || mouseModeNow()) !== 'xy'){ mouseCross.hidden = true; return; }
  const pair = mousePair(st), r = canvas.getBoundingClientRect(), s = canvas.parentNode.getBoundingClientRect();
  const cx = Math.min(1, Math.max(0, f.x)), cy = Math.min(1, Math.max(0, f.y));
  Object.assign(mouseCross.style, {left: (r.left - s.left) + 'px', top: (r.top - s.top) + 'px', width: r.width + 'px', height: r.height + 'px'});
  mouseCross.querySelector('.h').style.top = (cy*100) + '%'; mouseCross.querySelector('.v').style.left = (cx*100) + '%';
  const lab = mouseCross.querySelector('span'), d = k => mouseParamDef(st.scene, k), show = k => { const p = d(k); return p ? `${p[1]} ${fmt(st.p[k], p[4])}` : ''; };
  lab.textContent = `${show(pair[0])} · ${show(pair[1])}`;
  lab.style.left = (cx*100) + '%'; lab.style.top = (cy*100) + '%';
  lab.classList.toggle('flip', cx > .6);
  mouseCross.hidden = false;
}
const mouseRefresh = ()=> { refreshSliders(); requestDraw(); if(NOTE_REFRESH) NOTE_REFRESH(); };
// k: 1, or MOUSE_FINE with Shift (Drag moves a fifth as far; X–Y nudges from where the sliders are instead of jumping)
function mouseApplyAt(st, f, k){
  const o = mouseGOpt || mouseOpt(); if(!o) return;
  if(o.mode === 'xy'){
    const pair = mousePair(st, o);
    if(k !== 1){ if(mouseAt) mouseXYNudge(st, pair, f.x - mouseAt.x, f.y - mouseAt.y, k, mouseLimitsFor(st)); }
    else mouseXYApply(st, pair, f.x, f.y, mouseLimitsFor(st));
  } else if(!mouseAt) return;
  else if(o.id === 'move' && movingFigure()) transformFigure(2*k*(f.x-mouseAt.x),2*k*(mouseAt.y-f.y),1);
  else if(o.id === 'move') mouseMove(st, mouseAt, f, k);
  else mouseDragApply(st, o.kind, mouseAt, f, canvas.width/(canvas.height || 1), k);
}
// id: one of the form's options in that mode; without one, the mode's first
function setMouseMode(m, id){
  const st = mouseSt(); if(st){ if(id) SETTINGS.mousePick[st.scene] = id; else delete SETTINGS.mousePick[st.scene]; }
  SETTINGS.mouseMode = m; SETTINGS.mouseStill = m === 'off'; saveSettings(); buildPanel(); syncMouse();
}
function mouseCycle(dir){ const o = mouseNextOption(mouseList(), mouseOpt()?.id, dir); if(o) setMouseMode(o.mode, o.id); else setMouseMode('off'); }
canvas.addEventListener('pointerdown', e=>{
  if(e.button !== 0 || !mouseOn() || e.defaultPrevented) return;
  if(mouseG){   // a second finger joins the press: in Drag mode two fingers pinch to zoom
    if(e.pointerType !== 'touch' || mouseGMode !== 'drag' || mouseTouches.size !== 1) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    mouseTouches.set(e.pointerId, {x: e.clientX, y: e.clientY}); mousePinch = mouseSpread() || 1; mouseAt = null;
    return;
  }
  if(flyerPartAt(e)) return;   // flyer text keeps the press
  const st = mouseSt(); if(!st) return;
  const opt = mouseOpt(e.altKey), group = opt.id === 'move' && movingFigure();
  const snapshot = group ? ()=>JSON.stringify(figureParts().map(placeOf).map(l=>[l.x,l.y,l.scale])) : ()=>mouseTouched(st);
  mouseG = mouseGesture(st, mouseLocked() || (opt.id === 'move' && !group && !!mouseMoved()?.lock) || (group && figureParts().some(l=>l.lock)), saveHash, mouseRefresh, mouseSt, snapshot);   // saveHash: the link, undo (one step) and the clip on screen
  if(!mouseG){ syncMouse(); return; }
  e.preventDefault(); canvas.setPointerCapture(e.pointerId); cancelMorph();
  mouseGOpt = opt; mouseGMode = opt.mode;
  mouseAt = mouseFrac(e); mouseTouches.clear(); mouseTouches.set(e.pointerId, {x: e.clientX, y: e.clientY}); mousePinch = 0;
  if(mouseGMode === 'xy'){ const f = mouseAt; if(!e.shiftKey) mouseG.apply(s => mouseApplyAt(s, f, 1)); mouseShowCross(f); }   // Shift: nudge from here, don't jump
  canvas.style.cursor = mouseCursor();
});
canvas.addEventListener('pointermove', e=>{
  if(!recording && !overviewOn && LAYERS.some(l=>l.routes && Object.values(l.routes).some(r=>!r.bypass && r.source.startsWith('pointer')))){
    routePointer=mouseFrac(e); requestDraw();
  }
  if(!mouseOn()) return;
  const f = mouseFrac(e);
  if(mouseG){
    if(!mouseTouches.has(e.pointerId)) return;   // a pointer that isn't part of this press
    mouseTouches.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if(mousePinch){ const d = mouseSpread(); if(d > 0){ const r = d/mousePinch; mousePinch = d; mouseG.apply(s => mouseGOpt.id === 'move' && movingFigure() ? transformFigure(0,0,r) : mousePinchApply(s, r)); } return; }
    const k = e.shiftKey ? MOUSE_FINE : 1;
    mouseG.apply(s => mouseApplyAt(s, f, k)); mouseAt = f;
    if(mouseGMode === 'xy') mouseShowCross(f);
    return;
  }
  if(!flyerDrag && !flyerPartAt(e)) canvas.style.cursor = mouseCursor();
  // X–Y on hover, when press-to-play is off: saved after a pause, like a slider
  if(mouseModeNow() === 'xy' && !SETTINGS.mouseHold && !flyerDrag && !flyerPartAt(e) && !mouseLocked() && e.pointerType === 'mouse'){
    const st = mouseSt(); if(!st) return;
    cancelMorph(); mouseApplyAt(st, f, 1); mouseRefresh(); mouseShowCross(f); saveHashSoon();
  }
});
function mouseEnd(){
  if(!mouseG) return;
  const g = mouseG; mouseG = null; mouseAt = null; mouseGMode = mouseGOpt = null; mouseTouches.clear(); mousePinch = 0; g.end();   // the whole press, pinch and all, is one undo step
  if(SETTINGS.mouseHold) mouseCross.hidden = true;
  canvas.style.cursor = mouseCursor();
}
function mouseUp(e){
  if(!mouseG) return;
  mouseTouches.delete(e.pointerId);
  if(mouseTouches.size){ mousePinch = 0; mouseAt = null; return; }   // one finger lifted from a pinch: the other drags on from where it is
  mouseEnd();
}
canvas.addEventListener('pointerup', mouseUp);
canvas.addEventListener('pointercancel', mouseUp);
canvas.addEventListener('pointerenter', syncMouse);   // the mode, the layer or Stage mode may have changed since
canvas.addEventListener('pointerleave', ()=>{ if(!mouseG) mouseCross.hidden = true; });
// the wheel: Drag zooms, X–Y plays its Wheel choice (Zoom or a slider). A burst of wheel steps settles into one undo step,
// like a slider drag; where there is nothing to change the page scrolls as usual
let mouseFlashT = 0;
function mouseFlash(st, target){   // the chip shows what the wheel changed for a moment
  const d = target === 'zoom' ? GLOBAL.find(g => g[0] === 'zoom') : mouseParamDef(st.scene, target); if(!d) return;
  mouseChip.textContent = `Wheel · ${d[1]} ${fmt(target === 'zoom' ? st.g.zoom : st.p[target], d[4])}`;
  clearTimeout(mouseFlashT); mouseFlashT = setTimeout(()=>{ if(mouseOn()) mouseChip.textContent = mouseChipText(); }, 1200);
}
canvas.addEventListener('wheel', e=>{
  if(!mouseOn() || mouseLocked()) return;
  const st = mouseSt(); if(!st) return;
  // Ctrl-wheel zooms in either mode (a trackpad pinch arrives as one), Alt uses the other mode's wheel, Shift is fine
  const opt = mouseOpt(e.altKey), zoomKey = e.ctrlKey, xy = opt.mode === 'xy' && !zoomKey;
  const target = xy ? mouseWheelTarget(st.scene, SETTINGS.mouseWheel) : !zoomKey && opt.kind === 'look' && MOUSE_MAP[st.scene]?.wheel || 'zoom';
  if(!target || (target === 'zoom' && SCENES[st.scene].kind === 'fx')) return;
  e.preventDefault();
  cancelMorph();
  const pinch = zoomKey && Math.abs(e.deltaY) < 50 ? 10 : 1;   // a trackpad pinch sends small steps
  const px = mouseWheelPx(e.deltaY || e.deltaX, e.deltaMode, canvas.getBoundingClientRect().height || 800)*(e.shiftKey ? MOUSE_FINE : 1)*pinch;   // Shift-wheel may scroll sideways
  if(opt.id === 'move' && movingFigure()){
    if(transformFigure(0,0,Math.exp(-px*.001))){ mouseRefresh(); saveHashSoon(); }
    return;
  }
  if(mouseWheelStep(st, target, px, mouseLimitsFor(st))){ mouseRefresh(); saveHashSoon(); mouseFlash(st, target); }
}, {passive: false});
window.addEventListener('resize', ()=>{ if(!mouseChip.hidden) mousePlace(mouseChip, 0, 0); });

/* Look tab: Mouse over the image */
const MOUSE_KEYS_HINT = 'Hold <b>Shift</b> for fine control, <b>Alt/⌥</b> to use the other mode for that drag or scroll, and <b>Ctrl</b> while scrolling (or pinch a trackpad) to zoom.';
function buildMouseSection(){
  const s = section('Mouse over the image', false), st = mouseSt(), scene = st && st.scene;
  const opt = mouseOpt(), list = mouseList(), tip = o => o.pair ? o.pair.map(k => mouseParamDef(scene, k)[1]).join(' and ') : o.words || 'two sliders you choose';
  s.innerHTML = `<div class="mouseSeg">${[{id: '', name: 'Off'}, ...list].map(o => { const on = (opt?.id || '') === o.id; return `<button data-o="${esc(o.id)}" class="${on ? 'on' : ''}" aria-pressed="${on}" title="${esc(o.id ? tip(o) : 'the mouse leaves the image alone')}">${esc(o.name)}</button>`; }).join('')}</div>
    <div class="row chk" title="Up to ${MOUSE_MORE} for this form, on these buttons and the D key"><label for="mouseMore">More options</label><input type="checkbox" id="mouseMore"${SETTINGS.mouseMore ? ' checked' : ''}></div><div class="mouseBody"></div>`;
  s.querySelectorAll('.mouseSeg button').forEach(b => b.onclick = ()=>{ const o = list.find(o => o.id === b.dataset.o); if(o) setMouseMode(o.mode, o.id); else setMouseMode('off'); });
  s.querySelector('#mouseMore').onchange = e=>{ SETTINGS.mouseMore = e.target.checked; saveSettings(); buildPanel(); syncMouse(); document.getElementById('mouseMore')?.focus({preventScroll: true}); };
  const body = s.querySelector('.mouseBody'), hint = h => { const n = document.createElement('div'); n.className = 'hint'; n.innerHTML = h; body.appendChild(n); };
  syncMouse();
  if(!scene) return;
  buildAutoSetup(s);   // 12e1-auto-setup.js
  if(mouseModeNow() === 'off'){ hint(LAYERS.some(hasPointerRoutes) ? 'The layers follow the pointer. The options above play the selected layer as well.' : 'The mouse leaves the image alone. Press <b>D</b> or pick what dragging does to this form. <b>X–Y</b> plays two sliders by moving over the image.'); return; }
  if(mouseLocked()) hint('<b>This layer is locked</b> in Layers, so the mouse leaves it alone.');
  if(mouseModeNow() === 'drag'){
    const parts=opt.id==='move' ? figureParts() : [];
    if(parts.length){
      const toggle=document.createElement('button');
      toggle.textContent='Move whole figure ('+parts.length+' layers)';
      toggle.id='moveFigure';
      toggle.setAttribute('aria-pressed',String(movingFigure()));
      toggle.classList.toggle('on',movingFigure());
      toggle.onclick=()=>{figureStack=movingFigure()?null:LAYERS; buildPanel(); syncMouse();};
      body.appendChild(toggle);
      if(movingFigure()){
        hint('Drag the body, wings and arms together. Scroll to scale. Alt plays the selected layer’s X–Y controls.');
        if(parts.some(l=>l.lock)) hint('Unlock every figure layer to move it.');
        else {
          const arms=parts.filter(l=>l.st.scene==='relicBearer' && !l.st.p.solo);
          if(arms.length){
            const linked=arms.every(l=>l.st.p.attach);
            const link=document.createElement('button');
            link.id='linkShoulders';
            link.textContent=linked?'Detach arms':'Link arms to body';
            link.onclick=()=>{
              if(parts.some(l=>l.lock)) return;
              for(const arm of arms) arm.st.p.attach=linked?0:1;
              saveHash(); buildPanel(); requestDraw();
            };
            body.appendChild(link);
            hint('Linked arms follow the body’s size, placement, timing and breathing. Detach to use their own settings.');
            if(!linked){
              const fit=document.createElement('button');
              fit.id='fitShoulders'; fit.textContent='Fit arms to shoulders';
              fit.onclick=fitShoulders; body.appendChild(fit);
              hint('Fit once resets the position, scale, timing and breathing of unlinked arms.');
            }
          }
        }
        return;
      }
    }
    const k = opt.kind, sp = mouseSpinParam(scene), pp = mousePanPair(scene), lbl = id => esc((mouseParamDef(scene, id) || [, id])[1]);
    const what = {move: 'Drag to move the form about the frame. It has <b>Position X</b> and <b>Y</b> sliders next to Zoom, and a smaller or already moved layer moves by its <b>Offset</b> in Layers.',
      zoom: 'Drag up to make it larger and down to make it smaller (<b>Zoom</b>).',
      orbit: 'Drag sideways to turn the form and up or down to tilt it (<b>Camera azimuth</b> and <b>elevation</b>).',
      pan: pp ? `Drag to move the centre (<b>${lbl(pp[0])}</b> and <b>${lbl(pp[1])}</b>).` : '',
      spin: sp ? `Drag round the middle to turn it (<b>${lbl(sp)}</b>).` : '',
      look: 'Drag to look round and up. The wheel walks down the street and back, and two fingers zoom.'}[k];
    hint(what + (SCENES[scene].kind === 'fx' || k === 'look' ? '' : ' The wheel (or two fingers) zooms.') + ' Each drag is one step to undo. <b>D</b> goes to the next option, <b>Shift+D</b> back.');
    hint(MOUSE_KEYS_HINT);
    return;
  }
  const pair = mousePair(st, opt), opts = SCENES[scene].params.filter(mouseSlider);
  const menu = (id, label, cur) => `<div class="row mouseRow"><label for="${id}">${label}</label><select id="${id}">${opts.map(p => `<option value="${esc(p[0])}"${p[0] === cur ? ' selected' : ''}>${esc(p[1])}</option>`).join('')}</select></div>`;
  const wt = mouseWheelTarget(scene, SETTINGS.mouseWheel), noZoom = SCENES[scene].kind === 'fx';
  const wheel = `<div class="row mouseRow"><label for="mouseW">Wheel</label><select id="mouseW">${noZoom ? '' : `<option value="zoom"${wt === 'zoom' ? ' selected' : ''}>Zoom</option>`}${opts.map(p => `<option value="${esc(p[0])}"${p[0] === wt ? ' selected' : ''}>${esc(p[1])}</option>`).join('')}</select></div>`;
  body.insertAdjacentHTML('beforeend', menu('mouseX', 'X (left → right)', pair[0]) + menu('mouseY', 'Y (bottom → top)', pair[1]) + wheel +
    `<div class="row chk"><label for="mouseHold">Only while pressed</label><input type="checkbox" id="mouseHold"${SETTINGS.mouseHold ? ' checked' : ''}></div>`);
  for(const [id, k, name] of [['mouseX', 'x', 'X'], ['mouseY', 'y', 'Y'], ['mouseW', 'w', 'the wheel']]) autoLockRow(body.querySelector('#' + id).parentNode, k, name);
  const xs = body.querySelector('#mouseX'), ys = body.querySelector('#mouseY');
  const pick = (mine, other)=>{
    const was = mousePair(mouseSt()), x = xs.value, y = ys.value;
    let next = [x, y];
    if(x === y) next = mine === xs ? [x, was[0]] : [was[1], y];   // picking the other menu's slider swaps them
    delete SETTINGS.mouseLimits[scene];   // picked by hand: the whole range
    SETTINGS.mouseXY[scene] = next; if(opt.pair){ setMouseMode('xy'); return; }   // one of the extra pairs, changed: it becomes the form's X–Y
    saveSettings(); xs.value = next[0]; ys.value = next[1]; syncMouse();
  };
  xs.onchange = ()=>pick(xs, ys); ys.onchange = ()=>pick(ys, xs);
  body.querySelector('#mouseW').onchange = e=>{ delete SETTINGS.mouseLimits[scene]; SETTINGS.mouseWheel[scene] = e.target.value; saveSettings(); syncMouse(); };
  body.querySelector('#mouseHold').onchange = e=>{ SETTINGS.mouseHold = e.target.checked; saveSettings(); buildPanel(); };
  const custom = !opt.pair && Array.isArray(SETTINGS.mouseXY[scene]);
  hint(`${SETTINGS.mouseHold ? 'Press and move' : 'Move'} over the image to play these two sliders, and scroll to play the wheel's. Each visualizer remembers its own pair${custom ? ' · <a href="#" class="mouseReset">back to the default pair</a>' : ''}.`);
  hint(MOUSE_KEYS_HINT);
  const rs = body.querySelector('.mouseReset');
  if(rs) rs.onclick = e=>{ e.preventDefault(); delete SETTINGS.mouseXY[scene]; delete SETTINGS.mouseLimits[scene]; saveSettings(); buildPanel(); syncMouse(); };
}
