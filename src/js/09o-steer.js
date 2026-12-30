/* Steering: one layer's picture turns another layer's sliders, pixel by pixel. Rings bulge where a form stands behind
   them, a pattern runs ahead in the bright parts, a spiral tightens with depth. Nothing is bent afterwards, as a
   displacement map does: the equations themselves get a different number at every point, so lines stay sharp.
   A steered layer keeps: steer (its source's matteId), steerTo (up to three things to turn), steer1 to steer3 (how far,
   as a share of the slider's range), steerBy (0 brightness, 1 depth of a 3D form), steerFlip and steerSoft.
   It draws with its own version of the visualizer's program, whose name says what is steered: 'opArt~p.freq,zoom'. */
const STEER_PLACE = [['zoom', 'Zoom'], ['x', 'Position: across'], ['y', 'Position: up'], ['time', 'Time (runs ahead)']];
const STEER_MAX = 3;
const STEER_AMOUNTS = ['First', 'Second', 'Third'].map((n, i) => ['steer' + (i + 1), n + ' amount', -1, 1, .005, 0]);
const STEER_SOFT = ['steerSoft', 'Softness', 0, .25, .001, .02];
const steerFBs = [];
let STEER = null;   // while drawStack draws a steered layer or a depth map: {prog, depth} or {prog, tex, soft, amounts, mat, off}
const progScene = id => id.split(/[~#]/)[0];   // the visualizer a program belongs to
// what can be steered: smooth sliders the shader reads. Whole numbers and switches would tear the loop or the picture;
// simulations and point clouds do their work outside the pixel being drawn
const steerCache = {};
function steerTargets(scene){
  const sc = SCENES[scene];
  if(!sc || sc.sim || sc.points) return [];
  if(steerCache[scene]) return steerCache[scene];
  const src = buildSource(scene);
  return steerCache[scene] = sc.params.filter(d => !d[6] && src.split(new RegExp('\\bu_' + d[0] + '\\b')).length > 2)
    .map(d => ['p.' + d[0], d[1]]).concat(STEER_PLACE);
}
function cleanSteer(l, o){
  o.steerTo = [...new Set(Array.isArray(l.steerTo) ? l.steerTo : [])].filter(k => typeof k === 'string' && /^(p\.\w{1,40}|zoom|x|y|time)$/.test(k)).slice(0, STEER_MAX);
  for(const [k, , lo, hi, , def] of [...STEER_AMOUNTS, STEER_SOFT]) o[k] = Number.isFinite(l[k]) ? Math.max(lo, Math.min(hi, l[k])) : def;
  o.steerBy = l.steerBy === 1 ? 1 : 0; o.steerFlip = l.steerFlip === 1 ? 1 : 0;
}
// {src, depth, to: [[target, which amount]], prog}, or null when nothing steers the layer
function steerOf(l, stack){
  const src = matteSource(l, stack, 'steer'); if(!src) return null;
  const can = steerTargets(l.st.scene), to = (l.steerTo || []).map((k, i) => [k, i]).filter(([k]) => can.some(c => c[0] === k));
  return to.length ? {src, to, depth: l.steerBy === 1 && SCENES[src.st.scene].kind === '3d', prog: l.st.scene + '~' + to.map(t => t[0]).join()} : null;
}
// every program these layers draw with, each once; stack: the layers their sources are looked up in
function layerPrograms(layers, stack = layers){
  return [...new Set(layers.flatMap(l => {
    const s = steerOf(l, stack), shows = showPrograms(l.st, stack);   // forms on its posters (02u1-live-posters.js)
    return s ? [s.prog, s.src.st.scene + (s.depth ? '#depth' : ''), ...shows] : [l.st.scene, ...shows];
  }))];
}
// the layers whose own programs are needed: the ones shown, and hidden ones that mask or displace (what a hidden one steers with is in steerOf)
const drawnLayers = layers => layers.filter(l => layerOn(l) !== false || (l.matteId && layers.some(t => t.matte === l.matteId || t.displace === l.matteId)) || onPoster(l, layers));

const STEER_LIB = `
uniform highp sampler2D uSteer;   // the layer that steers, as it stands in the frame: its brightness or depth in green
uniform float uSteerSoft, uSteerFlip; uniform vec3 uSteerAmt; uniform vec4 uSteerMat; uniform vec2 uSteerOff;
float steerHere(){
  vec2 st = mat2(uSteerMat.xy, uSteerMat.zw)*((gl_FragCoord.xy + uJitter)/uRes) + uSteerOff;
  vec2 e = .5*exp2(uSteerSoft)/vec2(textureSize(uSteer, 0));   // four taps, so a soft reading shows no squares
  float v = .25*(textureLod(uSteer, st + e, uSteerSoft).g + textureLod(uSteer, st - e, uSteerSoft).g + textureLod(uSteer, st + vec2(e.x, -e.y), uSteerSoft).g + textureLod(uSteer, st + vec2(-e.x, e.y), uSteerSoft).g);
  return uSteerFlip > .5 ? 1. - v : v;
}
`;
const glNum = x => { const s = String(+x); return /[.e]/.test(s) ? s : s + '.'; };
// a visualizer's program with sliders, time or place steered. A steered slider's uniform is renamed u_x_ and u_x becomes a
// plain variable, set for each pixel before anything reads it (finishProgram gives u_x_ the old name back in the code)
function steerSource(src, scene, targets){
  const swap = (from, to) => { const next = src.replace(from, () => to); if(next === src) throw new Error('Steering: no ' + from); src = next; };
  let set = '\n  float stv = steerHere();', place = '';
  targets.forEach((key, i) => {
    const by = `uSteerAmt.${'xyz'[i%3]}*stv`;
    if(key === 'time'){ swap('uniform float uPhase, uTime, uSeed;', 'uniform float uPhase_, uTime, uSeed; float uPhase;'); set += ` uPhase = fract(uPhase_ + ${by}); T = uPhase*TAU;`; }
    else if(key === 'zoom') place += ` uv *= exp(-2.*${by});`;
    else if(key === 'x' || key === 'y') place = ` uv.${key} -= ${by};` + place;
    else {
      const id = key.slice(2), [, , lo, hi] = SCENES[scene].params.find(d => d[0] === id);
      swap(`uniform float u_${id};`, `uniform float u_${id}_; float u_${id};`);
      set += ` u_${id} = clamp(u_${id}_ + ${by}*${glNum(hi - lo)}, ${glNum(lo)}, ${glNum(hi)});`;
    }
  });
  swap('#define PI 3.14159265359', STEER_LIB + '#define PI 3.14159265359');
  const main = src.lastIndexOf('void main(){'), T0 = 'T = uPhase*TAU;', uv0 = '/uRes.y + uShift);', head = src.slice(0, main);
  let body = src.slice(main);
  if(!body.includes(T0) || !body.includes(uv0)) throw new Error('Steering: unknown main');
  body = body.replace(T0, () => T0 + set).replace(uv0, () => uv0 + place);
  return head + body;
}
// a 3D visualizer's program that draws how near each point is: white in front, dark behind, black where there is nothing
function depthSource(src){
  const last = 'fragColor = vec4(a, 1.);', at = src.lastIndexOf(last);
  return src.slice(0, at) + 'fragColor = vec4(vec3(hit > 0. ? clamp(1.15 - (hit - dist + 1.2)/2.4, .05, 1.) : 0.), 1.);' + src.slice(at + last.length);
}
function programSource(id){
  const scene = progScene(id), src = buildSource(scene);
  return id === scene ? src : id.endsWith('#depth') ? depthSource(src) : steerSource(src, scene, id.slice(scene.length + 1).split(','));
}
// from a point of the layer's own picture (0 to 1) back to the frame, where the steering picture is. Repeated copies all
// follow the place of the layer itself
function steerPlace(L, pivot, track, camera, ph, w, h){
  const {map} = layerUnmap(L, pivot.repeater ? {...pivot, repeater: null} : pivot, track, camera, ph, w, h);
  const st = p => [p[0]/w, p[1]/h], c = st(map(0, 0, 0)), x = st(map(w, 0, 0)), y = st(map(0, h, 0));
  const a = [x[0] - c[0], x[1] - c[1]], b = [y[0] - c[0], y[1] - c[1]], det = a[0]*b[1] - b[0]*a[1] || 1e-9;
  const mat = [b[1]/det, -a[1]/det, -b[0]/det, a[0]/det];
  return {mat, off: [-(mat[0]*c[0] + mat[2]*c[1]), -(mat[1]*c[0] + mat[3]*c[1])]};
}
// the steering picture, with softer copies of itself for a soft reading
function steerField(tex, L, h){
  gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  return {tex, soft: Math.log2(Math.max(1, (+L.steerSoft || 0)*h)), flip: L.steerFlip ? 1 : 0};
}
function bindSteer(loc){
  gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, STEER.tex); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(loc.uSteer, 8); gl.uniform1f(loc.uSteerSoft, STEER.soft); gl.uniform1f(loc.uSteerFlip, STEER.flip);
  gl.uniform3f(loc.uSteerAmt, ...STEER.amounts); gl.uniform4f(loc.uSteerMat, ...STEER.mat); gl.uniform2f(loc.uSteerOff, ...STEER.off);
}
function unbindSteer(){ gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); }

function buildSteering(box, L){
  const d = document.createElement('details'); d.className = 'sub'; d.id = 'layerSteer'; d.open = !!L.steer;
  d.innerHTML = '<summary>Steering</summary><select id="steerSource" aria-label="Steering source"><option value="">Not steered</option></select><p class="hint"></p>';
  box.appendChild(d);
  const pick = d.querySelector('select'), hint = d.querySelector('p'), can = steerTargets(L.st.scene);
  if(suppliesField(L) || !can.length){
    pick.disabled = true;
    hint.textContent = can.length ? 'Disconnect this layer from its targets before steering it.' : 'Simulations and point clouds can steer other layers, but can\'t be steered.';
    return;
  }
  const src = matteSource(L, LAYERS, 'steer'), redo = () => { setLayers(LAYERS, ACTIVE); requestDraw(); };
  LAYERS.forEach((l, i) => { if(l !== L && canSupplyMatte(l)) pick.add(new Option((i + 1) + '. ' + layerLabel(l), String(i))); });
  pick.value = src ? String(LAYERS.indexOf(src)) : '';
  pick.onchange = () => {
    flushPendingSave();
    if(!pick.value) delete L.steer;
    else {
      const source = LAYERS[+pick.value]; L.steer = sourceId(source);
      if(!src) cleanSteer({steerTo: ['zoom'], steer1: .4, steerBy: SCENES[source.st.scene].kind === '3d' ? 1 : 0}, L);
    }
    redo();
  };
  hint.textContent = src ? 'Black leaves this layer as it is, and the brighter or nearer the source, the more it turns. Hide the source to keep only its effect.'
    : 'Let another layer turn this one\'s sliders at every point of the picture. Sources can be hidden.';
  if(!src) return;
  const slider = def => { d.appendChild(sliderRow(def, L, () => { requestDraw(); saveHashSoon(); })); };
  const row = (id, label, options, value, change) => {
    const e = document.createElement('div'); e.className = 'erow'; e.innerHTML = `<label for="${id}">${label}</label><select id="${id}"></select>`;
    const s = e.lastChild; for(const [v, n] of options) s.add(new Option(n, v)); s.value = value;
    s.onchange = () => { flushPendingSave(); change(s.value); redo(); };
    d.appendChild(e);
  };
  // a layer that changed its visualizer may still name sliders of the old one: those rows are free again
  const known = k => can.some(c => c[0] === k), to = (L.steerTo || []).map(k => known(k) ? k : '');
  for(let i = 0; i < Math.min(STEER_MAX, to.length + 1); i++){
    row('steerTo' + (i + 1), i ? 'and' : 'Turns', [['', i ? 'nothing else' : 'nothing'], ...can.filter(c => c[0] === to[i] || !to.includes(c[0]))], to[i] || '', v => {
      const next = to.map((k, j) => [k, L['steer' + (j + 1)]]);
      next[i] = [v, i < to.length ? L['steer' + (i + 1)] : .3];
      const kept = next.filter(([k]) => k); L.steerTo = kept.map(([k]) => k);
      for(let j = 0; j < STEER_MAX; j++) L['steer' + (j + 1)] = kept[j]?.[1] ?? 0;
    });
    if(to[i]) slider(['steer' + (i + 1), 'Amount', -1, 1, .005, 0]);
  }
  if(SCENES[src.st.scene].kind === '3d') row('steerBy', 'By its', [['0', 'brightness'], ['1', 'depth (near to far)']], String(L.steerBy), v => { L.steerBy = +v; });
  slider(STEER_SOFT);
  slider(['steerFlip', 'Dark steers', 0, 1, 1, 0, B]);
}
