/* ============================================================================
   Drawing on the canvas for the Gradient brush: each stroke drawn over the picture
   becomes one of the brush's strokes (S.drawn, 09h1-drawn-paths.js), where it was
   drawn. It is part of the look: links, scenes, projects and Undo carry it.
   ========================================================================== */
const drawPad = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
drawPad.id = 'drawPad'; drawPad.setAttribute('hidden', ''); drawPad.setAttribute('aria-hidden', 'true');
drawPad.innerHTML = '<polyline/>';
canvas.parentNode.appendChild(drawPad);
const drawNote = document.createElement('div');
drawNote.id = 'drawNote'; drawNote.hidden = true; drawNote.setAttribute('role', 'status');
canvas.parentNode.appendChild(drawNote);
let drawAt = -1, drawing = null;   // which layer is being drawn on (its place in the stack, which Undo keeps; -1: none); the stroke in progress {id, map, scene, line}

// where a point of the frame (fractions, y down) is in the selected layer's scene: back through the layer's moves, then its view
function drawnMapper(L, ph){
  const w = canvas.width, h = canvas.height, st = L.st;
  const now = routedLayer(keyedLayer(L), ph, 0), own = layered() || L.camera || L.track || L.repeater || L.turn || L.flipX || L.flipY || L.routes || L.formats || perfMovesLayer(L) ? layerUnmap(now, now, L.track, LAYERS[0]?.camera, ph, w, h) : null;
  const shift = own ? focalShift(L, L, LAYERS[0]?.camera, w, h) : [0, 0];
  const r = Math.max(1, Math.round(+now.rate || 1)), lp = own ? ((ph*r + (+now.off || 0)) % 1 + 1) % 1 : ph;   // the layer's own clock
  const M = motionOffsets(st, lp), mv = k => (M.m[k] || 0) + (MCH[k].base || 0), {zoom, posX, posY} = motionApply(keyed(st, 'g'), GLOBAL, M.g, true);
  const c = Math.cos(mv('roll')), s = Math.sin(mv('roll')), k = Math.exp(-mv('zoom'))/zoom;
  return f => {
    let x = f.x*w, y = (1 - f.y)*h;
    if(own) [x, y] = own.map(x, y, 0);
    x = (2*x - w)/h + shift[0] - (posX || 0) + mv('panX'); y = (2*y - h)/h + shift[1] - (posY || 0) + mv('panY');
    return [(c*x + s*y)*k, (c*y - s*x)*k];   // as motionUV: rot() is written row by row
  };
}
// a finished stroke joins the look. The first one also turns the look over to drawn strokes, placed where they were drawn
function addDrawnStroke(st, points){
  const stroke = cleanStroke(strokeHandles(points.map(p => p.map(v => v/2)), .008));
  if(!stroke || (st.drawn || []).length >= DRAWN_MAX) return false;
  const first = !st.drawn;
  st.drawn = [...(st.drawn || []), stroke];
  st.p.strokes = st.drawn.length;
  if(first || Math.round(st.p.path) !== 7) Object.assign(st.p, {path: 7, wander: 1, spread: 0, sway: 0, len: 1, stamps: Math.max(120, st.p.stamps)});
  if(first) st.p.draw = 1;   // replayed over the loop: drawn on, then wiped away
  return true;
}
function dropDrawnStroke(st, all){
  const rest = all ? [] : (st.drawn || []).slice(0, -1);
  if(rest.length){ st.drawn = rest; st.p.strokes = rest.length; } else delete st.drawn;
}
const drawBlocked = () => overviewOn || stageMode || liveOn || !!recording || !!tlPlay;
function drawNoteText(){
  const n = (S.drawn || []).length;
  return n >= DRAWN_MAX ? `All ${DRAWN_MAX} strokes are drawn · Esc to finish` : `Draw stroke ${n + 1} of ${DRAWN_MAX} on the picture · Esc to finish`;
}
function syncDrawPad(){
  if(drawAt >= 0 && (ACTIVE !== drawAt || !SCENES[S.scene].drawn || LAYERS[ACTIVE]?.lock || drawBlocked())) drawAt = -1;
  const on = drawAt >= 0;
  drawPad.toggleAttribute('hidden', !on); drawNote.hidden = !on;
  if(!on){ drawing = null; drawPad.firstChild.setAttribute('points', ''); return; }
  const r = canvas.getBoundingClientRect(), s = canvas.parentNode.getBoundingClientRect();
  Object.assign(drawPad.style, {left: (r.left - s.left) + 'px', top: (r.top - s.top) + 'px', width: r.width + 'px', height: r.height + 'px'});
  Object.assign(drawNote.style, {left: (r.left - s.left) + 'px', top: (r.top - s.top) + 'px'});
  drawNote.textContent = drawNoteText();
}
function setDrawing(on){
  drawAt = on ? ACTIVE : -1;
  syncDrawPad(); buildPanel();
  if(on) document.getElementById('drawOn')?.focus({preventScroll: true});
}
function drawTo(e){
  const f = mouseFrac(e), p = drawing.map(f), last = drawing.scene.at(-1);
  if(last && Math.hypot(p[0] - last[0], p[1] - last[1]) < .004) return;
  drawing.scene.push(p); drawing.line.push([f.x*drawPad.clientWidth, f.y*drawPad.clientHeight]);
  drawPad.firstChild.setAttribute('points', drawing.line.map(v => v.map(n => n.toFixed(1)).join()).join(' '));
}
drawPad.addEventListener('pointerdown', e => {
  if(e.button !== 0 || drawing) return;
  syncDrawPad();
  if(drawAt < 0 || (S.drawn || []).length >= DRAWN_MAX) return;
  e.preventDefault(); drawPad.setPointerCapture(e.pointerId); cancelMorph();
  drawing = {id: e.pointerId, map: drawnMapper(LAYERS[ACTIVE], phase), scene: [], line: []};
  drawTo(e);
});
drawPad.addEventListener('pointermove', e => {
  if(!drawing || e.pointerId !== drawing.id) return;
  const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for(const x of all.length ? all : [e]) drawTo(x);
});
function drawEnd(e, keep){
  if(!drawing || e.pointerId !== drawing.id) return;
  const pts = drawing.scene; drawing = null; drawPad.firstChild.setAttribute('points', '');
  const long = pts.reduce((t, p, i) => i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
  if(!keep || long < .05) return;   // a click isn't a stroke
  flushPendingSave();   // an edit still waiting stays its own Undo step
  if(addDrawnStroke(S, pts)){ saveHash(); buildPanel(); requestDraw(); }
}
drawPad.addEventListener('pointerup', e => { if(drawing && e.pointerId === drawing.id) drawTo(e); drawEnd(e, true); });
drawPad.addEventListener('pointercancel', e => drawEnd(e, false));
if(typeof ResizeObserver === 'function') new ResizeObserver(() => syncDrawPad()).observe(canvas);
window.addEventListener('keydown', e => {
  if(e.key !== 'Escape' || drawAt < 0 || document.querySelector('dialog[open]') || !helpEl.hidden || !expEl.hidden) return;
  e.preventDefault(); e.stopImmediatePropagation(); setDrawing(false);
}, true);

function buildDrawnSection(){
  const sec = section('Drawn strokes', true), n = (S.drawn || []).length, locked = !!LAYERS[ACTIVE]?.lock, used = Math.round(S.p.path) === 7;
  syncDrawPad();   // the layer, the visualizer or the view may have changed
  sec.innerHTML = `<div class="btns"><button id="drawOn" aria-pressed="${drawAt >= 0}" class="${drawAt >= 0 ? 'on' : ''}" ${locked || drawBlocked() ? 'disabled' : ''}>${drawAt >= 0 ? 'Finish drawing' : 'Draw on the picture'}</button>
      ${n ? '<button id="drawBack">Remove last</button><button id="drawClear">Clear</button>' : ''}</div>
    <div class="hint">${n ? `${n} of ${DRAWN_MAX} strokes drawn. ${used ? 'Under Animation, <b>Draw</b> replays them over the loop or leaves them painted.' : 'Set <b>Path</b> to <b>drawn</b> to use them.'}`
      : 'Draw up to four strokes over the picture with a mouse, pen or finger. The brush follows them in the order you drew them.'}</div>`;
  sec.querySelector('#drawOn').onclick = () => setDrawing(drawAt < 0);
  const drop = all => { cancelMorph(); flushPendingSave(); dropDrawnStroke(S, all); saveHash(); buildPanel(); requestDraw(); document.getElementById('drawOn')?.focus({preventScroll: true}); };
  if(n){ sec.querySelector('#drawBack').onclick = () => drop(false); sec.querySelector('#drawClear').onclick = () => drop(true); }
}
