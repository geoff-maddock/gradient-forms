/* ============================================================================
   Mouse mode over the image (the rules; 12e-mouse.js wires the canvas).
   Off: the mouse leaves the image alone. Drag: moves the form about the frame;
   further options turn 3D forms (camera azimuth and elevation), move a centre,
   or turn round the middle; the wheel zooms. X–Y: the pointer plays two
   sliders, X left to right and Y bottom to top. Each form has its own list of
   options (mouseOptions), which the D key steps through.
   ========================================================================== */
const MOUSE_MODES = ['off', 'drag', 'xy'];
const MOUSE_FINE = .2;   // Shift: fine control, a fifth of the speed
const mouseModeFor = (mode, alt) => alt && mode !== 'off' ? (mode === 'drag' ? 'xy' : 'drag') : mode;   // Alt: the other mode for one press
/* per-visualizer choices where the rules below pick badly: {drag: 'orbit' | 'pan' | 'spin' | 'look' | 'none' (what it has besides Move), xy: [x, y],
   look: the sliders that turn your head [round, up], fov: the angle half the frame's height covers, wheel: a slider the wheel plays in Drag, stride of it per 100 px,
   at: the look's sliders => another pair, or null}.
   A visualizer not listed here: 3D forms orbit, a centre pair pans, an angle spins, otherwise nothing; X–Y uses the
   two sliders its motion sets move most (they were picked as its most expressive), then its first sliders. */
const MOUSE_MAP = {
  crossing:{drag:'look', look:['yaw','look'], fov:p => 2*Math.atan(+p.wide*.5), wheel:'walk', stride:1.5, xy:['yaw','walk']},   // you stand inside this one
  underworld:{xy:['opening','height']}, phantomAir:{xy:['radius','cy']},
  charnelBank:{xy:['gap','rise']},
  drownedKeep:{xy:['gate','height']}, sunReliquary:{xy:['radius','length']},
  thornWings:{xy:['span','arch']}, boneOracle:{xy:['yaw','height']},
  relicBearer:{xy:['pitch','splay']}, vigil:{xy:['gap','height']},
  watchBriar:{xy:['arc','radius']}, stormGround:{xy:['pool','focus']},
  forkFire:{xy:['fan','reach']}, fxPigment:{xy:['size','amount']},
  // these two show different sliders in each layout or view, so the pair follows it
  glyphs:{xy:['symSize','symDensity'], at:p => p.layout < .5 ? null : p.layout < 3.5 ? ['tilt','split'] : p.layout < 4.5 ? ['symScale','tone'] : ['wings','split']},
  portal:{xy:['archW','vanish'], at:p => p.view < .5 ? null : p.view < 1.5 ? ['bend','eyeLevel'] : ['stagger','gateW']}
};
const MOUSE_PAN_PAIRS = [['cx', 'cy'], ['centerX', 'centerY'], ['focusX', 'focusY'], ['viewX', 'viewY'], ['x', 'y']];   // not Fractal flythrough's offX/offY or shiftX/shiftY: they reshape its fold, they don't move it
const MOUSE_HALF_WIDTHS = new Set(['focusX', 'x']);   // their shaders multiply them by the aspect, so they count half-widths of the frame
const MOUSE_SPIN_IDS = ['angle', 'rot', 'spin'];

function mouseParamDef(scene, id){
  const sc = SCENES[scene]; return sc && sc.params.find(p => p[0] === id) || null;
}
const mouseSlider = d => !!d && d[6] !== B && d[2] < d[3];
const mouseIsSlider = (scene, id) => mouseSlider(mouseParamDef(scene, id));
function mousePanPair(scene){
  return MOUSE_PAN_PAIRS.find(pr => pr.every(k => mouseIsSlider(scene, k))) || null;
}
function mouseSpinParam(scene){
  return MOUSE_SPIN_IDS.find(k => { const d = mouseParamDef(scene, k); return mouseSlider(d) && d[6] !== I; }) || null;   // a whole-number spin is turns per loop, not an angle
}
function mouseDragKind(scene){
  const e = MOUSE_MAP[scene], sc = SCENES[scene];
  if(e && e.drag) return e.drag;
  if(!sc) return 'none';
  if(sc.kind === '3d') return 'orbit';
  if(mousePanPair(scene)) return 'pan';
  if(mouseSpinParam(scene)) return 'spin';
  return 'none';
}
/* What the mouse can do on this form, in the order the D key offers it. The first is the default: moving the form, or
   looking round one you stand inside, or, on an effect (which has no place of its own), whatever it has.
   more: the longer list, up to MOUSE_MORE, with every way to drag it and then its other sliders in pairs. */
const MOUSE_MORE = 10;
const MOUSE_DRAGS = {
  move: {name: 'Move', words: 'drag to move it'},
  look: {name: 'Look round', words: 'drag to look round · wheel to walk'},
  orbit: {name: 'Turn', words: 'drag to turn and tilt'},
  pan: {name: 'Centre', words: 'drag to move the centre'},
  spin: {name: 'Spin', words: 'drag round the middle to turn'},
  zoom: {name: 'Size', words: 'drag up or down to zoom'}
};
const mouseShort = d => d[1].replace(/\s*\(.*?\)/g, '').replace(/^[^:]+:\s*/, '');   // a slider's label without its notes
function mouseOptions(scene, p, more){
  const sc = SCENES[scene]; if(!sc) return [];
  const own = mouseDragKind(scene), fx = sc.kind === 'fx', kinds = fx ? [] : ['move'], add = k => { if(!kinds.includes(k)) kinds.push(k); };
  if(own === 'look') kinds.unshift(own); else if(own !== 'none') add(own);
  const basic = kinds.length;
  if(more){ if(!fx) add('zoom'); if(mousePanPair(scene)) add('pan'); if(mouseSpinParam(scene)) add('spin'); }
  const drags = kinds.map(k => ({id: k, mode: 'drag', kind: k, ...MOUSE_DRAGS[k]})), xy = mouseXYDefault(scene, p);
  const out = drags.slice(0, basic); if(xy.length === 2) out.push({id: 'xy', mode: 'xy', name: 'X–Y'});
  if(!more) return out;
  out.push(...drags.slice(basic));
  // the sliders nothing above plays, that do something in this look; not lists of shapes, nor those that rebuild the form
  const used = new Set([...xy, ...(kinds.includes('pan') ? mousePanPair(scene) : []), ...(kinds.includes('spin') ? [mouseSpinParam(scene)] : []), ...(sc.hides && p ? sc.hides(p) : []), ...(sc.sim?.keys || []), ...(sc.points?.keys || [])]);
  const slow = id => mouseParamDef(scene, id)[6] === BUILT;   // these work the whole word out again at every step: last
  const left = mouseRanked(scene).filter(id => { const d = mouseParamDef(scene, id); return !used.has(id) && !(d[6] === I && d[1].includes('·')); }).sort((a, b) => slow(a) - slow(b));
  for(let i = 0; i + 1 < left.length && out.length < MOUSE_MORE; i += 2){
    const pair = [left[i], left[i + 1]]; out.push({id: 'xy:' + pair, mode: 'xy', pair, name: pair.map(k => mouseShort(mouseParamDef(scene, k))).join(' + ')});
  }
  return out;
}
// the option in use: the one picked for this form if it is still there and in this mode, else the mode's first, else the first of all
const mouseOptionOf = (list, mode, pick) => list.find(o => o.id === pick && o.mode === mode) || list.find(o => o.mode === mode) || list[0] || null;
// the D key: the next option (or the one before), with Off between the last and the first; null is Off
function mouseNextOption(list, id, dir = 1){
  const n = list.length + 1; return list[(list.findIndex(o => o.id === id) + 1 + dir + n) % n - 1] || null;
}
// a visualizer's sliders, most expressive first: smooth ones before whole numbers, then by how often its motion sets move them
function mouseRanked(scene){
  const sc = SCENES[scene]; if(!sc) return [];
  const score = {};
  for(const line of MOTION_DEFS[scene] || []) for(const m of (line.split('|')[1] || '').matchAll(/\bp\.(\w+)/g)) score[m[1]] = (score[m[1]] || 0) + 1;
  const smooth = id => mouseParamDef(scene, id)[6] !== I;   // whole-number sliders jump (and some pick a shape), so every smooth one comes first
  return sc.params.filter(mouseSlider).map((p, i) => ({id: p[0], i, s: (smooth(p[0]) ? 1000 : 0) + (score[p[0]] || 0)})).sort((a, b) => b.s - a.s || a.i - b.i).map(o => o.id);
}
function mouseXYDefault(scene, p){
  const e = MOUSE_MAP[scene], at = p && e && e.at && e.at(p);
  if(at) return at.slice();
  if(e && e.xy) return e.xy.slice();
  return mouseRanked(scene).slice(0, 2);
}
// the X and Y sliders: the saved choice for this visualizer if both still exist and differ, else the default
function mouseXYPair(scene, saved, p){
  const c = saved && saved[scene];
  if(Array.isArray(c) && c.length === 2 && c[0] !== c[1] && c.every(k => mouseIsSlider(scene, k))) return c.slice();
  return mouseXYDefault(scene, p);
}
const mouseClamp = (v, a, b) => Math.min(b, Math.max(a, v));
function mouseSnap(d, v){
  const [, , lo, hi, step] = d;
  v = mouseClamp(v, lo, hi);
  if(d[6] === I) return mouseClamp(Math.round(v), Math.ceil(lo), Math.floor(hi));
  const s = lo + Math.round((v - lo)/step)*step;
  return mouseClamp(+s.toFixed(6), lo, hi);
}
// a relative change: clamped, but not rounded to the slider's step, so many small moves add up (whole numbers still round)
function mouseNudgeTo(d, v){ v = mouseClamp(v, d[2], d[3]); return d[6] === I ? mouseClamp(Math.round(v), Math.ceil(d[2]), Math.floor(d[3])) : +v.toFixed(5); }
// f: 0 at the left/bottom edge, 1 at the right/top edge; outside the canvas stays at the ends
function mouseValue(d, f){ return mouseSnap(d, d[2] + mouseClamp(f, 0, 1)*(d[3] - d[2])); }
// fx, fy: the pointer's place on the frame, 0..1, y down
// lim: {slider: [low, high]}, a shorter range than the slider's own (Auto setup leaves out the ends that blank the picture)
function mouseLimited(d, lim){ const r = d && lim && Object.hasOwn(lim, d[0]) && lim[d[0]]; if(!Array.isArray(r) || !(r[0] < r[1])) return d; const o = d.slice(); o[2] = Math.max(d[2], r[0]); o[3] = Math.min(d[3], r[1]); return o[2] < o[3] ? o : d; }
function mouseXYApply(st, pair, fx, fy, lim){
  const dx = mouseLimited(mouseParamDef(st.scene, pair[0]), lim), dy = mouseLimited(mouseParamDef(st.scene, pair[1]), lim);
  if(dx) st.p[pair[0]] = mouseValue(dx, fx);
  if(dy) st.p[pair[1]] = mouseValue(dy, 1 - fy);
}
// Shift in X–Y: move both sliders from where they are by the pointer's movement (dx, dy: fractions of the frame), k as fast
function mouseXYNudge(st, pair, dx, dy, k, lim){
  const ex = mouseLimited(mouseParamDef(st.scene, pair[0]), lim), ey = mouseLimited(mouseParamDef(st.scene, pair[1]), lim);
  if(ex) st.p[pair[0]] = mouseNudgeTo(ex, (+st.p[pair[0]] || 0) + dx*k*(ex[3] - ex[2]));
  if(ey) st.p[pair[1]] = mouseNudgeTo(ey, (+st.p[pair[1]] || 0) - dy*k*(ey[3] - ey[2]));
}
// move a form by x and y half frame heights
function mouseMoveForm(st, x, y){
  for(const [k, v] of [['posX', x], ['posY', y]]) st.g[k] = mouseNudgeTo(GLOBAL.find(d => d[0] === k), (+st.g[k] || 0) + v);
}
const mouseWrap = (v, lo, hi) => { const w = hi - lo; return lo + ((v - lo)%w + w)%w; };
// a, b: the pointer before and after, as fractions of the frame (y down); asp: the frame's width over its height
// fine: 1, or MOUSE_FINE with Shift
function mouseDragApply(st, kind, a, b, asp = 1, fine = 1){
  const dx = (b.x - a.x)*fine, dy = (b.y - a.y)*fine;
  if(kind === 'move') mouseMoveForm(st, dx*2*asp, -dy*2);
  else if(kind === 'zoom') mouseWheelApply(st, dy*2000);   // half the frame up: about e times larger
  else if(kind === 'orbit'){
    const az = GLOBAL.find(d => d[0] === 'azim'), el = GLOBAL.find(d => d[0] === 'elev');
    st.g.azim = +mouseWrap((+st.g.azim || 0) - dx*Math.PI, az[2], az[3]).toFixed(4);   // across the whole frame: half a turn; drag right and the front turns right
    st.g.elev = +mouseClamp((+st.g.elev || 0) + dy*Math.PI/2, el[2], el[3]).toFixed(4);
  } else if(kind === 'look'){   // the picture under the pointer goes with it, as if you took hold of the street
    const e = MOUSE_MAP[st.scene], [kr, ku] = e.look, dr = mouseParamDef(st.scene, kr), a = 2*e.fov(st.p)/Math.max(.2, +st.g.zoom || 1);
    st.p[kr] = +mouseWrap((+st.p[kr] || 0) - dx*asp*a, dr[2], dr[3]).toFixed(5);
    st.p[ku] = mouseNudgeTo(mouseParamDef(st.scene, ku), (+st.p[ku] || 0) + dy*a);
  } else if(kind === 'pan'){
    const pr = mousePanPair(st.scene); if(!pr) return;
    const [kx, ky] = pr, ex = mouseParamDef(st.scene, kx), ey = mouseParamDef(st.scene, ky);
    // the shaders' frame is 2 units tall and 2×asp wide, so the centre follows the pointer one to one
    st.p[kx] = mouseNudgeTo(ex, (+st.p[kx] || 0) + dx*2*(MOUSE_HALF_WIDTHS.has(kx) ? 1 : asp));
    st.p[ky] = mouseNudgeTo(ey, (+st.p[ky] || 0) - dy*2);
  } else if(kind === 'spin'){
    const k = mouseSpinParam(st.scene); if(!k) return;
    const d = mouseParamDef(st.scene, k);
    let t = Math.atan2(.5 - b.y, (b.x - .5)*asp) - Math.atan2(.5 - a.y, (a.x - .5)*asp);   // measured on screen, not in fractions of a non-square frame
    if(t > Math.PI) t -= Math.PI*2; else if(t < -Math.PI) t += Math.PI*2;
    const v = (+st.p[k] || 0) + t*fine;
    st.p[k] = d[3] - d[2] >= Math.PI*2 - .05 ? +mouseWrap(v, d[2], d[3]).toFixed(5) : mouseNudgeTo(d, v);   // a full turn wraps; a shorter range stops at its ends
  }
}
// the wheel zooms the view; an effect layer has no view of its own. Returns whether anything changed
/* the wheel in X–Y mode: 'zoom', or a third slider. The saved choice for this visualizer if it still fits, else zoom,
   or for an effect (no zoom of its own) the most expressive slider the X–Y pair leaves free */
function mouseWheelTarget(scene, saved){
  const sc = SCENES[scene]; if(!sc) return null;
  const c = saved && saved[scene], fx = sc.kind === 'fx';
  if(c === 'zoom' && !fx) return 'zoom';
  if(c && c !== 'zoom' && mouseIsSlider(scene, c)) return c;
  if(!fx) return 'zoom';
  const pair = mouseXYPair(scene, null);
  return mouseRanked(scene).find(k => !pair.includes(k)) || mouseRanked(scene)[0] || null;
}
// one wheel movement (px; negative is up) on that target: 'zoom' zooms; a slider moves 5% of its range per 100 px, at least a step
function mouseWheelStep(st, target, deltaPx, lim){
  if(target === 'zoom') return mouseWheelApply(st, deltaPx);
  const d = mouseLimited(mouseParamDef(st.scene, target), lim); if(!d || !deltaPx) return false;
  const was = +st.p[target] || 0;
  const e = MOUSE_MAP[st.scene]; if(e && e.wheel === target){ st.p[target] = mouseNudgeTo(d, was - deltaPx/100*e.stride); return st.p[target] !== was; }
  let dv = -deltaPx/100*.05*(d[3] - d[2]);
  if(d[6] === I) dv = Math.sign(dv)*Math.max(1, Math.round(Math.abs(dv)));
  st.p[target] = mouseSnap(d, was + dv);
  return st.p[target] !== was;
}
// a wheel step in pixels, whether the browser counts it in pixels, lines or pages
function mouseWheelPx(deltaY, deltaMode, pageH){ return deltaMode === 1 ? deltaY*33 : deltaMode === 2 ? deltaY*pageH : deltaY; }
function mouseWheelApply(st, deltaY){
  const sc = SCENES[st.scene]; if(!sc || sc.kind === 'fx') return false;
  const z = GLOBAL.find(d => d[0] === 'zoom'), was = +st.g.zoom || 1;
  st.g.zoom = +mouseClamp(was*Math.exp(-deltaY*.001), z[2], z[3]).toFixed(4);
  return st.g.zoom !== was;
}
// two fingers: r is how many times further apart they are than a moment ago; returns whether anything changed
function mousePinchApply(st, r){
  const sc = SCENES[st.scene]; if(!sc || sc.kind === 'fx' || !(r > 0)) return false;
  const z = GLOBAL.find(d => d[0] === 'zoom'), was = +st.g.zoom || 1;
  st.g.zoom = +mouseClamp(was*r, z[2], z[3]).toFixed(4);
  return st.g.zoom !== was;
}
/* one press-drag-release: the sliders follow every move (refresh), and the look is saved once at the end,
   so a drag is one undo step. A locked layer gives no gesture. current() gives the look being shown: once another
   replaces it (undo, a preset key, a timeline clip), the drag stops instead of editing a look no longer on screen. */
function mouseGesture(st, locked, save, refresh, current, snapshot = ()=>JSON.stringify([st.p, st.g])){
  if(locked) return null;
  const was = snapshot(), live = ()=> !current || current() === st;
  return {
    apply(fn){ if(live()){ fn(st); refresh(); } },
    end(){ if(live() && snapshot() !== was) save(); },
  };
}
