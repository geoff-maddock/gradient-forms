#!/usr/bin/env node
// Checks the built page (dist/index.html) without a browser: the script parses, every
// preset / motion set / starter scene refers to things that exist, periodic motion waves
// loop seamlessly, and the GIF encoder writes a valid file. Run `npm test` (builds first).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');

let failures = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { failures++; console.log('  FAIL', msg); } };
const section = name => console.log(name);

/* 1. the page script parses */
section('script');
const script = html.slice(html.indexOf('<script>\n') + 9, html.lastIndexOf('</script>'));
try { new vm.Script(script, {filename: 'dist/index.html'}); ok(true); } catch (e) { ok(false, 'syntax: ' + e.message); }

/* 2. data: everything before the WebGL section runs in Node with a few stubs */
section('data');
const cut = script.indexOf('/* ============================================================================\n   WebGL');
// a top-level function's full source, found by matching braces
const fnSources = new Map();   // the page script is 5 MB, and the checks ask for the same functions again and again
function fnSource(name) { if (!fnSources.has(name)) fnSources.set(name, findSource(name)); return fnSources.get(name); }
function findSource(name) {
  const i = script.indexOf('function ' + name + '('); if (i < 0) return '';
  for (let k = script.indexOf('{', i), depth = 0; k < script.length; k++) {
    if (script[k] === '{') depth++; else if (script[k] === '}' && --depth === 0) return script.slice(i, k + 1) + '\n';
  }
  return '';
}
const morphKind = fnSource('morphKind');
// parts of the page script that several sections run: looks (14b), the timeline's data and music (14d, 14c3) and saved timelines (14d1)
const between = (a, b) => { const i = script.indexOf(a); return script.slice(i, script.indexOf(b, i)); };
const looksCode = between('const LOOP_DEF', '/* ====');
const tlCode = `;const TEMPO_MIN = 30, TEMPO_MAX = 300; const tempoOk = b => b >= TEMPO_MIN && b <= TEMPO_MAX;` + between('const MUSIC_RATE', '/* the picture of it: one canvas') + between('const TL_KEY', '/* the docked editor'), tlSavedCode = between('const TL_LIB_KEY', "/* Saved, in the timeline's header */");
const ctx = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
vm.createContext(ctx);
const posterArt = fs.readFileSync(path.join(ROOT, 'dist/poster-art.js'), 'utf8');   // the page fetches it when a form needs it
vm.runInContext(posterArt + script.slice(0, cut) + '\n' + morphKind +
  '\n;globalThis.R = {LIQUID_KEYS, POSTER_KINDS, POSTER_BANKS, POSTER_THINGS, posterBank, posterPair, posterMix, posterSheet, POSTER_LIST, POSTER_ART, POSTER_GLYPHS, POSTER_WORDS, POSTER_GROUNDS, posterLines, posterSwap, POSTER_NAMES, POSTER_CUTS, POSTER_AT, POSTER_PX, POSTER_TALL, posterInk, posterPen, meshIndices, SONG_LIB, MASCOTS, MESH_VS_MAIN, MESH_LIB, SOLID_LIB, SETS, SETS_START, SETTINGS, homeSet, cleanSets, offered, offeredSets, offeredForms, stepForm, sceneOffered, offeredScenes, isStartSet, GLYPH_LIB, SYMBOLS, SYMBOL_FAMILIES, SYMBOL_LIB, ICONS, ICON_LINE, parseIconPart, INK_LIB, INK_PATTERNS, ROOMS, I, ATTRACTORS, ATTR_RUNIN, attractorRaw, attractorPath, pointsCount, pointsSources, pointsPrelude, POINTS_MAX, POINTS_LIB, POINTS_VS_MAIN, SCENES, PRESETS, BANKS, VIS_ORDER, GLOBAL, MOTION_DEFS, MOTION_BANKS, parseMotion, waveAt, tgtInfo, SCENE_DEFS, sceneMatches, groupScenes, STARTER_GROUPS, stateFromEntry, sanitizeState, BLENDS, VIS_GROUPS, groupOf, PICK_ORDER, visMatch, isFx, layerAddMatches, LAYER_ADD_GROUPS, GRADIENT_SETS, PALS, spectrumColumns, triggerStart, spectrumStep, AUDIO, SPEC_W, FLYER_LOOKS, FLYER_LAYOUTS, FLYER_DEFAULT, FLYER_FIELDS, FLYER_FONTS, FLYER, drawFlyer, flyerHeads, FLYER_PACK, FLYER_SLOT, flyerImageUrl, fduo, ftint, FLYER_ENERGY, FLYER_ARRANGE, flyerRegions, flyerShows, FLYER_EXTRAS, fstack, FLYER_PART_KEY, flyerOpt, flyerOpts, toonJig, toonSplit, toonMix};', ctx);
const R = ctx.R;
// mouse mode over the image (09g-mouse-map.js); null until it exists, so its checks fail instead of the run
const M = vm.runInContext("typeof mouseValue === 'function' ? {MOUSE_MAP, MOUSE_MODES, mouseDragKind, mousePanPair, mouseSpinParam, mouseXYDefault, mouseXYPair, mouseParamDef, mouseValue, mouseXYApply, mouseDragApply, mouseWheelApply, mouseGesture, mouseWheelPx: typeof mouseWheelPx === 'function' ? mouseWheelPx : () => NaN, mousePinchApply: typeof mousePinchApply === 'function' ? mousePinchApply : () => null, mouseOptions, mouseOptionOf, mouseNextOption, MOUSE_MORE, mouseMoveForm, mouseWheelTarget: typeof mouseWheelTarget === 'function' ? mouseWheelTarget : () => null, mouseWheelStep: typeof mouseWheelStep === 'function' ? mouseWheelStep : () => null, mouseModeFor: typeof mouseModeFor === 'function' ? mouseModeFor : () => null, mouseXYNudge: typeof mouseXYNudge === 'function' ? mouseXYNudge : () => null, MOUSE_FINE: typeof MOUSE_FINE === 'number' ? MOUSE_FINE : null, B} : null", ctx);

ok(R.VIS_ORDER.length === Object.keys(R.SCENES).length, 'every scene is listed in VIS_ORDER');
{
  const nVis = Object.values(R.SCENES).filter(s => s.kind !== 'fx').length;
  const said = [...html.matchAll(/content="(\d+) looping visualizers/g)].map(m => +m[1]);
  ok(said.length === 2 && said.every(n => n === nVis), 'the page description and link preview give the visualizer count (' + nVis + ')');
  ok(/<title>Gradient Forms<\/title>\n<meta name="claude:search" content="[^"]{80,600}">/.test(html), 'the page carries a claude:search summary right after its title');
}
const globalIds = new Set(R.GLOBAL.map(d => d[0]));
for (const id of R.VIS_ORDER) {
  const sc = R.SCENES[id], ids = new Set(sc.params.map(p => p[0]));
  ok(ids.size === sc.params.length, `${id}: duplicate parameter ids`);
  for (const p of sc.params) {
    const [pid, , min, max, step, def] = p;
    ok(min < max && step > 0, `${id}.${pid}: bad range`);
    if (def !== undefined) ok(def >= min && def <= max, `${id}.${pid}: default ${def} outside ${min}..${max}`);
    ok(sc.glsl.includes('u_' + pid) || !!(sc.mesh && R.SOLID_LIB.includes('u_' + pid)) || [sc.mesh || []].flat().some(m => String(m.count).includes('p.' + pid)) || (sc.below === 'stuck' && fnSource('stuckStep').includes('p.' + pid)) || (pid === 'needles' && /#define WHO [1-4]/.test(sc.glsl)) || (p[6] === 'built' && fnSource('liquidShape').includes('p.' + pid)) || (id === 'diagrams' && new RegExp('\\bp\\.' + pid + '\\b').test(fnSource('diagramSheet'))) || (id === 'decode' && fnSource('bindNames').includes('p.' + pid)) || !!(sc.posters && (pid === 'cast' || pid === 'dress' || pid === 'reel' || pid === 'liveRate' || new RegExp('ep\\.' + pid + '\\b').test(R.posterMix.toString()))) || !!(sc.sim && sc.sim.cpu && sc.sim.cpu.includes(pid)) || !!(sc.points && sc.points.cpu && sc.points.cpu.includes(pid)), `${id}.${pid}: not used by the shader`);   // a simulation's step counts and a point visualizer's counts and paths are read by the page
  }
  ok(R.BANKS[id] && R.BANKS[id].length >= 6, `${id}: expected at least 6 presets`);
  for (const e of R.BANKS[id] || []) {
    for (const k of Object.keys(e.p || {})) ok(ids.has(k), `${id} / ${e.name}: unknown parameter ${k}`);
    for (const k of Object.keys(e.g || {})) ok(globalIds.has(k), `${id} / ${e.name}: unknown global ${k}`);
  }
}

/* 3. motion sets */
section('motion');
for (const [sc, defs] of Object.entries(R.MOTION_DEFS)) {
  ok(!!R.SCENES[sc], `motion sets for unknown scene ${sc}`);
  if (!R.SCENES[sc]) continue;
  ok(defs.length === 6, `${sc}: expected 6 motion sets`);
  defs.forEach((d, i) => {
    const p = R.parseMotion(d), kept = R.MOTION_BANKS[sc][i].mods.length;
    ok(kept === p.mods.length, `${sc} / ${p.name}: targets dropped ${p.mods.filter(m => !R.tgtInfo(sc, m.tgt)).map(m => m.tgt)}`);
  });
}
for (const id of R.VIS_ORDER) ok(!!R.MOTION_DEFS[id], `${id}: no motion sets`);
const oneShot = new Set(['saw', 'ramp', 'kick', 'spring', 'gate', 'step']); // jump at the seam on purpose
for (const w of ['sin', 'dwell', 'tri', 'square', 'noise', 'bounce', 'swell', 'hold'])
  for (const c of [1, 3, 8]) for (const off of [0, .25, .5]) {
    const a = R.waveAt(w, 0, c, off, 5), b = R.waveAt(w, 1 - 1e-9, c, off, 5);
    ok(Math.abs(a - b) < 1e-3, `wave ${w} x${c} +${off} is not seamless (${a.toFixed(4)} vs ${b.toFixed(4)})`);
  }
ok(oneShot.size === 6);

/* 4. starter scenes */
section('layers');
for (const s of R.SCENE_DEFS) for (const l of s.layers) {
  ok(!!R.SCENES[l.vis], `${s.name}: unknown visualizer ${l.vis}`);
  if (!R.SCENES[l.vis]) continue;
  ok((l.preset || 0) < R.BANKS[l.vis].length, `${s.name}: ${l.vis} has no preset ${l.preset}`);
  ok(l.blend === undefined || (l.blend >= 0 && l.blend < R.BLENDS.length), `${s.name}: bad blend ${l.blend}`);
  if (l.mo != null) ok(l.mo < R.MOTION_DEFS[l.vis].length, `${s.name}: ${l.vis} has no motion set ${l.mo}`);
  const ids = new Set(R.SCENES[l.vis].params.map(p => p[0]));
  for (const k of Object.keys(l.p || {})) ok(ids.has(k), `${s.name}: ${l.vis} has no parameter ${k}`);
}

/* 5. GIF encoder: a 2-frame 16×8 gradient encodes to a well-formed GIF */
section('gif');
const GifEnc = require(path.join(ROOT, 'src/lib/gif-encoder.js'));
const w = 16, h = 8, px = new Uint8Array(w * h * 4), idx = new Uint8Array(w * h);
const writer = new GifEnc.Writer(w, h, null);
for (let f = 0; f < 2; f++) {
  for (let i = 0; i < w * h; i++) { px[i * 4] = (i * 7 + f * 40) & 255; px[i * 4 + 1] = i * 2; px[i * 4 + 2] = 255 - i; px[i * 4 + 3] = 255; }
  const pal = GifEnc.medianCut(GifEnc.sampleRGBA(px, w, h, 1000, []), 256), lut = GifEnc.makeLut(pal);
  GifEnc.setDiffusePalette(pal);
  GifEnc.quantize(px, w, h, lut, 'ordered', 12, true, idx);
  writer.frame(idx, 8, pal);
}
const gif = writer.end();
ok(String.fromCharCode(...gif.slice(0, 6)) === 'GIF89a', 'GIF header');
ok(gif[gif.length - 1] === 0x3b, 'GIF trailer');

/* 6. library file loading (UI calls stubbed) */
section('library');
{
  const grab = (a, b) => script.slice(script.indexOf(a), script.indexOf(b));
  const store = {};
  const c2 = {console, performance, localStorage: {getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }}, document: {}, window: {}};
  vm.createContext(c2);
  vm.runInContext(script.slice(0, cut) + '\n' + morphKind + grab('function openLibraryText', 'function syncTextUI') + grab('/* Gradient presets: a swatch grid', 'function palPresetsUI(') +
    `\n;const STAGE = {slots: []}, STAGE_MAX = 20; let histRestoring = false, morph = null, opened = 0; function cancelMorph(){} function tlRender(){} function tlOpen(){ opened++; } function storageWarning(){}\n` + looksCode + tlCode + tlSavedCode +
    `\n;let calls = []; function buildPresetList(){} function buildPanel(){} setLayers = function(list, a){ calls.push({n:list.length, active:a, scenes:list.map(l=>l.st.scene)}); };
    globalThis.T = {openLibraryText, get TL_LIB(){ return TL_LIB; }, get TL(){ return TL; }, get USER(){ return USER; }, get USER_MO(){ return USER_MO; }, get USER_SCN(){ return USER_SCN; }, get PALS(){ return USER_PALS; }, mergePals, calls, stateFromEntry, BANKS};`, c2);
  const T = c2.T, st = (v, i) => T.stateFromEntry(T.BANKS[v][i], i);
  const lib = {kind: 'library', v: 1, presets: {flower: [{name: 'Mine', p: {petals: 20}}], nope: [{name: 'x', p: {}}]},
    motions: {flower: [{name: 'Sway', mods: [{tgt: 'p.petals', wave: 'sin', cyc: 1, amt: .1, ph: 0, on: true}]}]},
    scenes: [{name: 'S1', layers: [{blend: 0, st: st('flower', 0)}]}, {name: 'empty', layers: []}],
    sequences: [{name: 'Set A', steps: [{name: 'one', loops: 2, trans: 'cut', look: {active: 0, layers: [{st: st('flower', 0)}]}}]}, {name: 'Gone', steps: [{look: {layers: [{st: {scene: 'nothing'}}]}}]}, 'junk']};
  ok(/^Added 1 preset, 1 motion set, 1 scene and 1 timeline\./.test(T.openLibraryText(JSON.stringify(lib))), 'library merge adds valid entries, and a sequence as a saved timeline');
  ok(/^Added 0 presets, 0 motion sets, 0 scenes and 0 timelines/.test(T.openLibraryText(JSON.stringify(lib))), 'library merge skips exact duplicates');
  ok(!('nope' in T.USER) && T.USER_SCN.length === 1 && T.TL_LIB.length === 1 && T.TL_LIB[0].name === 'Set A', 'library merge drops unknown visualizers, empty scenes and sequences with nothing left');
  ok(Object.keys(store).length === 5 && JSON.parse(store['gradientForms.savedTimelines.v1']).list.length === 1, 'library merge saves presets, motion sets, scenes, timelines and gradients');
  // saved gradients (#308)
  const gl8 = {kind: 'library', v: 1, gradients: [{n: 'Dusk', stops: ['#102030', '#ffeecc']}, {n: 'dup', stops: ['#102030', '#FFEECC']}, {n: 'bad', stops: ['red', '#000000']}, {n: 'one', stops: ['#000000']},
    {n: 'nine', stops: Array(9).fill('#000000')}, null, 'junk', {n: 'Dusk', stops: ['#000000', '#123456']}, {stops: ['#000001', '#000002']}]};
  ok(/ Added 3 saved gradients\.$/.test(T.openLibraryText(JSON.stringify(gl8))) && T.PALS.map(u => u.n).join() === 'Dusk,Dusk (2),Saved', 'gradients are added, a used name gets a number, and malformed ones and repeats are skipped');
  ok(!/gradient/.test(T.openLibraryText(JSON.stringify(gl8))) && T.PALS.length === 3 && JSON.parse(store['gradientForms.userPals.v1']).length === 3, 'the same file adds nothing the second time');
  const many = {kind: 'library', v: 1, gradients: Array.from({length: 30}, (_, i) => ({n: 'G' + i, stops: ['#ffffff', '#0000' + (i + 16).toString(16)]}))};
  ok(/Added 21 saved gradients\. 9 gradients didn't fit: you can keep 24\./.test(T.openLibraryText(JSON.stringify(many))) && T.PALS[0].n === 'Dusk', 'over the limit it says how many didn\'t fit, and keeps yours');
  ok(/^Added 0 presets/.test(T.openLibraryText('{"kind":"library","v":1,"gradients":{"a":1}}')), 'a gradients field of the wrong kind is ignored');
  const seqFile = {app: 'gradient-forms', kind: 'sequence', v: 1, name: 'From a file', steps: [{name: 'two', loops: 3, trans: 'cut', look: {active: 0, layers: [{st: st('flower', 1)}]}}]};
  ok(/^Added "From a file" \(1 clip\) to your saved timelines\. It is open now\.$/.test(T.openLibraryText(JSON.stringify(seqFile))) && T.TL.name === 'From a file' && T.TL.clips.length === 1, 'an old sequence file opened from the library is saved, and opened when the timeline is empty');
  ok(/not valid JSON/.test(T.openLibraryText('{bad')), 'invalid JSON is reported');
  T.openLibraryText(JSON.stringify(st('shell', 1)));
  ok(T.calls.at(-1).scenes.join() === 'shell', 'a single look opens');
  T.openLibraryText(JSON.stringify({v: 2, active: 5, layers: [{st: st('flower', 0)}, {blend: 2, st: st('bands', 0)}]}));
  ok(T.calls.at(-1).n === 2 && T.calls.at(-1).active === 1, 'a layered look opens with a clamped active layer');
  ok(/Unknown visualizer/.test(T.openLibraryText('{"scene":"nothing"}')), 'unknown visualizer is reported');
}

/* 7. export / PNG file names */
section('file names');
{
  const c3 = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c3);
  vm.runInContext(script.slice(0, cut) + '\n' + morphKind + script.slice(script.indexOf('// file names:'), script.indexOf('function savePNG')) +
    `\n;globalThis.F = {fileBase, set(st, layers, cur){ S = st; LAYERS = layers; CUR_SCENE = cur; }, stateFromEntry, BANKS, newLayer, BOTTOM, SCENE_DEFS};`, c3);
  const F = c3.F, st = (v, i) => F.stateFromEntry(F.BANKS[v][i], i);
  const neon = st('textNeon', 0); F.set(neon, [F.newLayer(neon, F.BOTTOM)], -1);
  ok(F.fileBase() === 'neon-sign', `single look whose preset shares the visualizer name: ${F.fileBase()}`);
  const shell = st('shell', 1); F.set(shell, [F.newLayer(shell, F.BOTTOM)], -1);
  ok(/^[a-z0-9]+(-[a-z0-9]+)+$/.test(F.fileBase()) && F.fileBase().split('-').length > 2, `visualizer + preset: ${F.fileBase()}`);
  const pv = st('petalVortex', 0); F.set(neon, [F.newLayer(pv, F.BOTTOM), F.newLayer(neon)], 0);
  ok(F.fileBase() === F.SCENE_DEFS[0].name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), `named layered scene: ${F.fileBase()}`);
  F.set(neon, [F.newLayer(pv, F.BOTTOM), F.newLayer(neon)], -1);
  ok(F.fileBase() === 'petal-vortex-neon-sign', `unnamed layer stack: ${F.fileBase()}`);
}

/* 8. anti-aliasing / motion blur sampling */
section('sampling');
{
  const c4 = {console};
  vm.createContext(c4);
  vm.runInContext(script.slice(script.indexOf('const AA_CHOICES'), script.indexOf('let accState')) +
    '\n;globalThis.A = {samplePattern, shutterOffset, samplesFor, AA_CHOICES, BLUR_CHOICES, BLUR_MIN_SAMPLES};', c4);
  const A = c4.A;
  for (const [n] of A.AA_CHOICES) {
    const p = A.samplePattern(n);
    ok(p.length === n, `pattern ${n}: ${p.length} offsets`);
    ok(p.every(([x, y]) => x > -.5 && x < .5 && y > -.5 && y < .5), `pattern ${n}: offsets inside the pixel`);
    ok(new Set(p.map(q => q.join())).size === n, `pattern ${n}: offsets are distinct`);
    const mx = p.reduce((a, q) => a + q[0], 0) / n, my = p.reduce((a, q) => a + q[1], 0) / n;
    ok(Math.abs(mx) < .07 && Math.abs(my) < .07, `pattern ${n}: centred (${mx.toFixed(3)}, ${my.toFixed(3)})`);
  }
  for (const [s] of A.BLUR_CHOICES) for (const n of [8, 16]) {
    const t = Array.from({length: n}, (_, k) => A.shutterOffset(k, n, s)).sort((a, b) => a - b);
    if (!s) { ok(t.every(v => v === 0), 'no shutter: no time offsets'); continue; }
    const step = s / n;
    ok(t.every((v, i) => Math.abs(v - (-s / 2 + step * (i + .5))) < 1e-9), `shutter ${s} x${n}: evenly spaced across the shutter`);
    const order = Array.from({length: n}, (_, k) => A.shutterOffset(k, n, s));
    ok(order.some((v, k) => k && v < order[k - 1]), `shutter ${s} x${n}: times are scrambled, not in sweep order`);
  }
  ok(A.samplesFor(1, 0) === 1 && A.samplesFor(4, 0) === 4, 'samples follow the anti-aliasing choice');
  ok(A.samplesFor(1, .5) === A.BLUR_MIN_SAMPLES && A.samplesFor(16, .5) === 16, 'motion blur raises samples to the minimum');
}

/* 9. background shader compile (fake GL: tests the bookkeeping, not real compiles) */
section('shader compile');
{
  const mk = (ext) => {
    const made = [];
    const gl = {VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, COMPILE_STATUS: 4, ACTIVE_UNIFORMS: 5,
      createShader: () => ({}), shaderSource() {}, compileShader() {}, createProgram: () => { const p = {done: false, ok: true}; made.push(p); return p; },
      attachShader() {}, bindAttribLocation() {}, linkProgram() {}, detachShader() {}, deleteShader() {}, deleteProgram() {},
      getProgramParameter: (p, k) => k === 99 ? p.done : k === 3 ? p.ok : 0, getShaderParameter: () => false,
      getShaderInfoLog: () => 'ERROR: 0:2: oops', getProgramInfoLog: () => 'link failed', getActiveUniform: () => null, getUniformLocation: () => null,
      getExtension: n => n === 'KHR_parallel_shader_compile' && ext ? {COMPLETION_STATUS_KHR: 99} : null};
    const c = {console, gl, VS: 'vs', progCache: {}, programSource: id => 'void main(){}\n' + id, progScene: id => id, art: false, artHere: id => id !== 'street' || c.art, askArt() {}, SCENES: new Proxy({sim1: {sim: {}}}, {get: (t, k) => t[k] || {}}), simProgs: {},
      // the simulation passes (09e-sim.js), faked: one program each, collected or failed as the fake GL says
      simStart: () => [gl.createProgram(), gl.createProgram()], simCompiled: (list) => list.every(p => p.done),
      simFinish(id, list){ if(list.some(p => !p.ok)) return 'sim pass failed'; c.simProgs[id] = list; return ''; }};
    vm.createContext(c);
    vm.runInContext(script.slice(script.indexOf('function shaderError'), script.indexOf('function drawSceneRaw')).replace(/^function resize[\s\S]*$/m, '') +
      '\n;globalThis.P = {programState, getProgram, pollPrograms, finishProgramsNow, scenesReady, dropArtPrograms, progPending, progFailed, resetFrame(){ startsThisFrame = 0; }, get drawPending(){ return drawPending; }};', c);
    return {P: c.P, made, cache: c.progCache, c};
  };
  { // Neon crossing and Hoarding wait for their pictures too (02t-posters.js)
    const {P, made, cache, c} = mk(true); P.programState('street'); made[0].done = true; P.pollPrograms(); P.finishProgramsNow(['street']);
    ok(!cache.street && P.programState('street') === 'pending', 'a compiled form is not ready before its poster art is');
    c.art = true; P.pollPrograms(); ok(!!cache.street, 'and is as soon as the art is there');
  }
  { // the art did not come: failed for a while, then the same compile goes on
    const {P, made, cache, c} = mk(true); c.SCENES = {street: {}}; P.programState('street'); P.dropArtPrograms('no art');
    ok(P.programState('street') === 'failed' && !P.progPending.street, 'without its art a form fails, and holds up no other compile');
    P.dropArtPrograms(''); ok(P.programState('street') === 'pending' && made.length === 1, 'the next try goes on with the same compile');
    P.dropArtPrograms('no art'); c.art = true; P.dropArtPrograms(''); P.programState('street'); made[0].done = true; P.pollPrograms();
    ok(!!cache.street && made.length === 1, 'art that comes too late still counts');
  }
  { // with the extension: pending until the driver says done, then ready
    const {P, made, cache} = mk(true);
    ok(P.programState('a') === 'pending' && P.getProgram('a') === null, 'ext: first use starts a compile and draws nothing');
    ok(P.scenesReady(['a']) === false && P.drawPending, 'ext: frame marked as waiting');
    P.pollPrograms(); ok(!cache.a, 'ext: still compiling until the driver reports completion');
    made[0].done = true; P.pollPrograms();
    ok(!!cache.a && P.programState('a') === 'ready', 'ext: ready once complete');
    P.resetFrame(); ['b', 'c', 'd', 'e', 'f'].forEach(P.programState);
    ok(Object.keys(P.progPending).length === 4, 'ext: at most 4 compiles start per frame');
    made[1].ok = false; made[1].done = true; P.pollPrograms();
    ok(P.programState('b') === 'failed' && /oops/.test(P.progFailed.b), 'ext: a failed compile keeps its error');
    let threw = false; try { P.getProgram('b'); } catch (e) { threw = /oops/.test(e.message); } ok(threw, 'ext: failed program throws its error when used');
  }
  { // without the extension: collected on the second poll, one start per frame
    const {P, cache} = mk(false);
    P.resetFrame(); P.programState('a'); P.programState('b');
    ok(Object.keys(P.progPending).length === 1, 'no ext: one compile starts per frame');
    P.pollPrograms(); ok(!cache.a, 'no ext: not collected on the first poll (the badge gets a frame)');
    P.pollPrograms(); ok(!!cache.a, 'no ext: collected on the second poll');
    P.finishProgramsNow(['b']); ok(!!cache.b, 'finishProgramsNow compiles immediately');
  }
  { // a simulation scene: its passes compile alongside, and it's ready only when all of them are
    const {P, made, cache} = mk(true);
    P.programState('sim1');
    ok(made.length === 3 && !!P.progPending.sim1.sim, 'sim: the scene\'s program and its passes start compiling together');
    made[0].done = true; P.pollPrograms();
    ok(!cache.sim1 && P.programState('sim1') === 'pending', 'sim: still pending while a pass compiles');
    made[1].done = made[2].done = true; P.pollPrograms();
    ok(!!cache.sim1 && P.programState('sim1') === 'ready', 'sim: ready once every pass has compiled');
    const b = mk(true);
    b.P.programState('sim1'); b.made.forEach(p => { p.done = true; }); b.made[2].ok = false; b.P.pollPrograms();
    ok(!b.cache.sim1 && b.P.programState('sim1') === 'failed' && b.P.progFailed.sim1 === 'sim pass failed', 'sim: a pass that fails to compile fails the scene (its error shows)');
  }
}

/* 10. draw paths take their state explicitly: none of them may reassign the global S */
section('draw state');
{
  const body = name => {
    const i = script.indexOf('function ' + name + '('); if (i < 0) return null;
    let depth = 0, j = script.indexOf('{', i);
    for (let k = j; k < script.length; k++) { if (script[k] === '{') depth++; else if (script[k] === '}' && --depth === 0) return script.slice(i, k + 1); }
    return null;
  };
  for (const fn of ['draw', 'drawScene', 'drawSceneRaw', 'drawOverview', 'renderFrame', 'compositeLayer', 'motionOffsets', 'bindText']) {
    const b = body(fn);
    ok(!!b, `${fn} exists`);
    if (b) ok(!/(^|[^\w.])S\s*=(?!=)/.test(b), `${fn} does not reassign S`);
  }
  for (const fn of ['drawScene', 'drawSceneRaw', 'motionOffsets', 'bindText']) {
    const b = body(fn) || '';
    ok(!/(^|[^\w.])S\./.test(b), `${fn} reads its state argument, not the global S`);
  }
}

/* 11. shared helpers stay shared */
section('no duplication');
{
  const count = re => (script.match(re) || []).length;
  ok(count(/function palSample\(/g) === 1 && count(/function palJS\(/g) === 0, 'one palette sampler');
  ok(count(/gl\.createProgram\(\)/g) === 2, 'programs are created only by beginProgram and quadProgram');
  ok(count(/vertexAttribPointer\(/g) === 1, 'the fullscreen triangle is set up once, in its VAO');
  ok(count(/dataset\.armed = '1'/g) === 1, 'one two-step delete helper');
  ok(count(/if\(e\.key ?=== ?'Enter'\) [\w.]*\.?click\(\)|if\(e\.key ?=== ?'Enter'\) button\.click\(\)|if\(e\.key ?=== ?'Enter'\) sec\.querySelector/g) === 1, 'one save-on-Enter helper');
}

/* 12. Auto resolution controller (simulated frame times) */
section('auto resolution');
{
  const c = {console, S: {res: 0}, playing: true, recording: null, overviewOn: false, SETTINGS: {}, resizes: 0};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const AUTO_STEPS'), script.indexOf('function statusText')) +
    '\n;function resize(){ resizes++; }\nglobalThis.A = {trackFrame, renderScale, get idx(){ return autoIdx; }, steps: AUTO_STEPS, get fps(){ return fpsNow; }};', c);
  const A = c.A, top = A.steps.length - 1;
  let t = 0;
  const run = (fps, seconds) => { for (let i = 0; i < fps * seconds; i++) { t += 1000 / fps; A.trackFrame(1 / fps, t, true); } };
  run(60, 3);
  ok(A.idx === top && A.renderScale() === 1, 'smooth 60 fps stays at full resolution');
  ok(Math.abs(A.fps - 60) < .5, `frame rate measured (${A.fps.toFixed(1)} fps)`);
  run(30, 3);
  ok(A.idx < top, `slow frames lower the scale (now ${A.renderScale()}x)`);
  const low = A.idx;
  run(30, 10);
  ok(A.idx === 0, 'keeps stepping down while still slow, to the 0.5x floor');
  run(60, 5);
  ok(A.idx === 0, 'fast again, but a scale that just measured too slow is not retried within 20 s');
  run(60, 25);
  ok(A.idx === top, 'after the 20 s hold it climbs back to full resolution');
  c.S.res = 1.5;
  ok(A.renderScale() === 1.5, 'a fixed resolution is used as is');
  c.S.res = 0; c.playing = false; const before = A.idx; run(20, 3);
  ok(A.idx === before, 'paused frames are not measured');
  c.playing = true; run(60, 1); A.trackFrame(2, t + 2000, true); run(60, .3);
  ok(A.idx === before, 'a long gap (hidden tab) does not count as a slow frame');
  ok(low >= 0);
  // a GPU that can't reach 48 fps even at 0.5x stays there instead of probing upward every 20 s
  c.S.res = 0; run(30, 60); ok(A.idx === 0, 'too slow even at 0.5x: stays at the floor');
  // jittery vsync: frames alternate 12 ms / 21 ms (about 60 fps on average) must count as keeping up
  c.S.res = 0; run(30, 25); const slow = A.idx;
  for (let i = 0; i < 2400; i++) { const d = i % 2 ? .021 : .012; t += d * 1000; A.trackFrame(d, t, true); }
  ok(A.idx > slow, `jittery 60 fps still steps back up (from ${A.steps[slow]}x to ${A.renderScale()}x)`);
}

/* 13. single-pass transparency: which scenes may use it */
section('transparency');
{
  const c = {console};
  vm.createContext(c); c.SCENES = R.SCENES;
  vm.runInContext(script.slice(script.indexOf('const singlePassCache'), script.indexOf('const isTransparent')) + ';globalThis.T = singlePassTransparency;', c);
  const single = R.VIS_ORDER.filter(id => c.T(id));
  // a 2D scene gets one pass by saying how much of its background still shows: every way out of image() has to say it
  const flat = single.filter(id => R.SCENES[id].kind !== '3d');
  ok(flat.length >= 60, `most 2D scenes with a background get one pass (${flat.length})`);
  for (const id of flat) {
    const g = R.SCENES[id].glsl, at = g.lastIndexOf('vec3 image('), body = g.slice(at).replace(/\/\/.*/g, '');
    ok(at >= 0 && (body.match(/\breturn\b/g) || []).length === (body.match(/\breturn bgDone\(/g) || []).length, `${id}: every return in image() goes through bgDone`);
    ok(!/vec3 \w+ ?= ?background\(/.test(body) || /bgDone\(vec4\(|bgOver\(vec4\(/.test(body), `${id}: the background is carried with its share`);
  }
  ok(/vec4 bgOver\(vec4 a, vec3 b, float k\)\{ return vec4\(mix\(a\.rgb, b, k\), a\.a\*\(1\. - k\)\); \}/.test(script) && /finishColor\(col \+ gBgLeft, fc\)/.test(script), 'paint hides the background by as much as it covers, and MAIN2D works alpha out from what is left');
  ok(!c.T('petalVortex') && !c.T('wordWarp'), 'scenes with their own background keep the two-pass matte');
  ok(single.length >= 14, `most 3D scenes get one pass (${single.length})`);
  for (const id of single.filter(id => R.SCENES[id].kind === '3d')) ok(/SCENE_BG_COVER/.test(R.SCENES[id].glsl) ? /gBgCover = /.test(R.SCENES[id].glsl) : !/background\(|SCENE_BG/.test(R.SCENES[id].glsl), `${id}: no scene code reads the background, or it says how much it hides`);
  ok(/uSingleTr/.test(script) && /cover = 1\./.test(script), 'MAIN3D tracks surface coverage for the one-pass matte');
}

/* 14. layer precision and grain */
section('layers: precision and grain');
{
  const fbs = fnSource('ensureFBSet'), dr = fnSource('drawStack');
  ok(/RGBA16F/.test(fbs) && /RGBA8/.test(fbs), 'layer/matte buffers are half-float with an 8-bit fallback');
  ok(/checkFramebufferStatus/.test(fbs), 'an incomplete half-float framebuffer falls back to 8-bit');
  ok(/grainOverride = 0/.test(dr) && /grainOverride = keepGrain/.test(dr), 'layers render without grain, and the setting is restored');
  ok(/vis\.length - 1 && !over \? stackGrain : 0/.test(dr), 'grain is added once, on the last composite');
  ok(/uGrain/.test(script.slice(script.indexOf('const COMP_FS'), script.indexOf('let compProg'))), 'the compositor adds the grain');
  ok(/fbFloat = null/.test(fnSource('forgetGLResources')), 'a restored context re-checks half-float support');
}

/* 15. perceptual (OKLab) palette blending */
section('oklab');
{
  const c = {console};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const hex2rgb'), script.indexOf('const clone')) + fnSource('palSample') +
    script.slice(script.indexOf('const srgbToLinear'), script.indexOf('function oklabToRgb')) + fnSource('oklabToRgb') +
    ';globalThis.K = {palSample, rgbToOklab, oklabToRgb, hex2rgb};', c);
  const K = c.K, near = (a, b, e = 2e-3) => a.every((v, i) => Math.abs(v - b[i]) < e);
  ok(near(K.rgbToOklab([1, 1, 1]), [1, 0, 0]), 'white is L=1 with no colour');
  ok(near(K.rgbToOklab([1, 0, 0]), [.62796, .22486, .12585]), 'pure red matches the published OKLab value');
  let worst = 0;
  for (let i = 0; i < 300; i++) { const rgb = [Math.random(), Math.random(), Math.random()], back = K.oklabToRgb(K.rgbToOklab(rgb)); worst = Math.max(worst, ...rgb.map((v, k) => Math.abs(v - back[k]))); }
  ok(worst < 1e-5, `round trip RGB -> OKLab -> RGB is exact to well under one 8-bit step (worst ${worst.toExponential(1)})`);
  const P = space => ({mode: 1, space, stops: ['#ff0000', '#00ff00']});
  const mid = space => K.palSample(P(space), 0, .25), lum = ([r, g, b]) => .2126*r + .7152*g + .0722*b;
  const rgbMid = mid(0), labMid = mid(1);
  ok(near(rgbMid, [.5, .5, 0]), 'RGB blend: red to green passes through dark olive');
  ok(lum(labMid) > lum(rgbMid) + .15 && labMid[0] > .6 && labMid[1] > .6, `OKLab blend keeps it bright: (${labMid.map(v => v.toFixed(2))})`);
  ok(near(K.palSample(P(1), 0, 0), [1, 0, 0]) && near(K.palSample(P(1), 0, .5), [0, 1, 0]), 'OKLab blend still hits each stop exactly');
  ok(/uPalSpace/.test(script) && /oklabToSrgb/.test(script), 'the shader blends in OKLab when asked');
}

/* 15b. palette links between layers */
section('palette links');
{
  const c = {console, I: 'int', B: 'bool'};
  vm.createContext(c);
  const link = script.slice(script.indexOf('const PAL_LINKS'), script.indexOf('/* panel: whole-stack shortcuts'));
  vm.runInContext(script.slice(script.indexOf('const hex2rgb'), script.indexOf('function palSample')) + fnSource('palSample') +
    script.slice(script.indexOf('const srgbToLinear'), script.indexOf('function oklabToRgb')) + fnSource('oklabToRgb') +
    'let LAYERS = [];' + link + fnSource('newLayer') + script.slice(script.indexOf('const LAYER_KEYS'), script.indexOf('const LAYER_DEFS')) + fnSource('layerProps') +
    ';globalThis.K = {PAL_LINKS, turnColour, rgbToHsv, linkedPal, effectivePal, withLinkedPal, linkAllLayers, bakeLinkedPal, linkLabel, wrapTurn, newLayer, layerProps, rgbToOklab, hex2rgb, setLayers: l => { LAYERS = l; }};', c);
  const K = c.K, lab = h => K.rgbToOklab(K.hex2rgb(h)), hsv = h => K.rgbToHsv(K.hex2rgb(h)), hue = h => hsv(h)[0]*360;
  const dh = (x, y) => Math.abs(((x - y) % 360 + 540) % 360 - 180);
  ok(K.turnColour('#3a7bd5', 0, false) === '#3a7bd5', 'a turn of 0 leaves a colour alone');
  const comp = K.turnColour('#3a7bd5', 180, false);
  ok(dh(hue(comp), hue('#3a7bd5') + 180) < 2, `complementary is half way round the wheel (${comp})`);
  ok(Math.abs(hsv(comp)[1] - hsv('#3a7bd5')[1]) < .02 && Math.abs(hsv(comp)[2] - hsv('#3a7bd5')[2]) < .02, 'a hue turn keeps saturation and brightness');
  ok(K.turnColour('#ffff00', 180, false) === '#0000ff', 'yellow\'s complement is a strong blue, not a pale one');
  const fl = K.turnColour('#0000ff', 0, true), fh = c2 => { const [, a, b] = lab(c2); return Math.atan2(b, a)*180/Math.PI; };
  ok(Math.abs(lab(fl)[0] - (1 - lab('#0000ff')[0])) < .01 && dh(fh(fl), fh('#0000ff')) < 4, `the flip mirrors lightness and keeps hue, shedding chroma out of gamut (${fl})`);
  ok(lab(K.turnColour('#101018', 0, true))[0] > .8, 'the light/dark flip makes a near-black light');
  ok(K.wrapTurn(240) === -120 && K.wrapTurn(-200) === 160 && K.wrapTurn(0) === 0, 'turns wrap into -180..180');
  const base = {scene: 'x', pal: {mode: 1, space: 0, stops: ['#ff3fb4', '#1f3cff', '#d8ff2a'], a: [.5, .5, .5], b: [.5, .5, .5], c: [1, 1, 1], d: [0, .33, .67]}};
  const top = {scene: 'y', pal: {mode: 1, stops: ['#000000', '#ffffff'], a: [.5, .5, .5], b: [.5, .5, .5], c: [1, 1, 1], d: [0, .33, .67]}};
  const L0 = K.newLayer(base), L1 = K.newLayer(top);
  K.setLayers([L0, L1]);
  ok(K.linkedPal(L1) === null && K.effectivePal(top) === top.pal, 'unlinked layers draw with their own palette');
  L1.palLink = 1;
  ok(JSON.stringify(K.linkedPal(L1)) === JSON.stringify(base.pal) && K.effectivePal(top).stops[0] === '#ff3fb4', 'Match copies layer 1\'s palette');
  ok(K.linkedPal(L0) === null, 'layer 1 itself is never linked');
  L1.palLink = 2;
  const p2 = K.linkedPal(L1);
  ok(p2.stops.length === 3 && p2.stops.every((h, i) => dh(hue(h), hue(base.pal.stops[i]) + 180) < 2), 'Complementary turns every stop 180°');
  ok(K.linkedPal(L1) === p2, 'the derived palette is cached while nothing changes');
  base.pal.stops[0] = '#ffaa00';
  ok(K.linkedPal(L1) !== p2 && dh(hue(K.linkedPal(L1).stops[0]), hue('#ffaa00') + 180) < 4, 'editing layer 1\'s palette updates linked layers');
  L1.palTurn = 30;
  ok(dh(hue(K.linkedPal(L1).stops[1]), hue(base.pal.stops[1]) + 210) < 4, 'the extra hue turn adds to the link');
  ok(K.linkLabel(L1) === 'Complementary +30°', `the layer row names the link (${K.linkLabel(L1)})`);
  ok(top.pal.stops[0] === '#000000', 'linking never changes the layer\'s own palette');
  let seen = null;
  K.withLinkedPal(L1, () => { seen = top.pal.stops[0]; });
  ok(seen === K.linkedPal(L1).stops[0] && top.pal.stops[0] === '#000000', 'drawing swaps the linked palette in and puts the own one back');
  try { K.withLinkedPal(L1, () => { throw new Error('x'); }); } catch (e) {}
  ok(top.pal.stops[0] === '#000000', 'the own palette comes back even if drawing throws');
  const saved = JSON.parse(JSON.stringify(K.layerProps(L1)));
  ok(saved.palLink === 2 && saved.palTurn === 30 && !('_pal' in saved) && !('_palKey' in saved), 'the link is saved with the layer, the cache is not');
  base.pal = {mode: 0, a: [.5, .5, .5], b: [.5, .5, .5], c: [1, 1, 1], d: [0, .33, .67], stops: ['#ff0000']};
  L1.palTurn = 0;
  const cp = K.linkedPal(L1);
  ok(cp.mode === 1 && cp.stops.length === 8 && cp.space === 1, 'a cosine source palette is sampled into 8 perceptually blended stops');
  L1.palLink = 1;
  ok(K.linkedPal(L1).mode === 0, 'Match keeps a cosine palette as it is');
  ok(K.bakeLinkedPal(L1) && L1.palLink === 0 && top.pal.mode === 0 && K.linkedPal(L1) === null, 'Keep as own palette copies the colours and unlinks');
  const L2 = K.newLayer({scene: 'z', pal: {mode: 1, stops: ['#000000', '#ffffff']}});
  K.setLayers([L0, L1, L2]);
  K.linkAllLayers('spread');
  ok(L1.palLink === 1 && L1.palTurn === 120 && L2.palTurn === -120, 'Spread hues: 3 layers make a triad');
  K.linkAllLayers('contrast');
  ok(L1.palLink === 2 && L2.palLink === 1, 'Contrast alternates complementary and match');
  K.linkAllLayers('own');
  ok([L1, L2].every(l => l.palLink === 0 && l.palTurn === 0), 'Unlink all');
  ok(/withLinkedPal\(L, \(\)=>drawScene\(L\.st/.test(fnSource('drawStack')), 'the layer stack draws each layer with its linked palette');
  ok(/effectivePal\(S\)/.test(script.slice(script.indexOf('const palJS'), script.indexOf('function drawStrip'))), 'the palette strip shows the linked colours');
}

/* 15c. ink-on-paper scenes can drop their paper */
section('paper transparency');
{
  for (const id of ['sigil', 'glyphSynth']) {
    const sc = R.SCENES[id];
    ok(sc.bg && sc.bgPaper, `${id}: offers a transparent background`);
    ok(/if\(uTransp > \.5\) paper = vec3\(uMatte\)|vec4\(uTransp > \.5 \? vec3\(uMatte\) : paper, 1\.\)/.test(sc.glsl), `${id}: the paper becomes the matte when transparent`);
  }
  ok(/paperOnly/.test(fnSource('buildPanel')) && /Paper colour/.test(script), 'the Background section offers Paper colour or Transparent for them');
}

/* 15d. a background made transparent stays so from preset to preset */
section('transparent across presets');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + '\n' + morphKind + ['keepTransparent', 'applyState', 'selectVisualizer', 'loadBank'].map(fnSource).join('\n') +
    `\n;let morph = null, recording = null; LAYERS = []; const hasBg = id => SCENES[id].kind === '3d' || !!SCENES[id].bg;
    function startMorph(to){ morph = {to}; S.bank = to.bank; } function cancelMorph(){ morph = null; } function buildPresetList(){} function buildPanel(){} function resize(){} function saveHash(){}
    globalThis.K = {BANKS, SETTINGS, USER, loadBank, selectVisualizer, morphTo: () => morph && morph.to, endMorph(){ S = morph.to; morph = null; }, get S(){ return S; },
      open(id, i){ S = null; LAYERS = []; ACTIVE = 0; morph = null; applyState(stateFromEntry(BANKS[id][i], i)); }};`, c);
  const K = c.K, own = (id, i) => K.BANKS[id][i].bg?.mode || 0;
  K.open('guardian', 0); K.loadBank(1);
  ok(K.S.bank === 1 && K.S.bg.mode === own('guardian', 1) && own('guardian', 1) !== 2, 'a preset brings its own background');
  K.S.bg.mode = 2; K.loadBank(2); K.loadBank(3);
  ok(K.S.bank === 3 && K.S.bg.mode === 2, 'made transparent, it stays so through other presets');
  K.selectVisualizer('guardian', 4); ok(K.S.bank === 4 && K.S.bg.mode === 2, 'and through a favourite or a search match');
  const c0 = K.S.bg.c0; K.S.bg.mode = 0; ok(c0 === K.BANKS.guardian[4].bg.c0, 'Fixed then shows this preset\'s own colours');
  K.loadBank(5); ok(K.S.bg.mode === own('guardian', 5), 'choosing a background again ends it');
  K.S.bg.mode = 2; K.loadBank(5, {instant: true}); ok(K.S.bg.mode === own('guardian', 5), 'Reset to preset brings the background back');
  K.S.bg.mode = 2; K.selectVisualizer('flower', 0); ok(K.S.bg.mode === own('flower', 0), 'another visualizer starts with its own');
  // a bank with both kinds: only your own choice carries over, not a preset's
  const clear = K.BANKS.lines.findIndex(p => p.bg.mode === 2), solid = K.BANKS.lines.map((p, i) => i).filter(i => own('lines', i) !== 2);
  K.open('lines', clear); K.loadBank(solid[0]); ok(K.S.bg.mode === 0, 'a preset that is transparent itself does not strip the next one');
  K.S.bg.mode = 2; K.loadBank(clear); K.loadBank(solid[1]); ok(K.S.bg.mode === 2, 'your choice survives passing through one');
  // morphing: the target keeps it, and stopping half way does not mistake a preset's for yours
  K.SETTINGS.morph = true;
  K.open('guardian', 0); K.S.bg.mode = 2; K.loadBank(1); ok(K.morphTo().bg.mode === 2, 'a morph ends transparent'); K.endMorph(); K.loadBank(2); ok(K.morphTo().bg.mode === 2, 'and so does the next');
  K.open('lines', clear); K.loadBank(solid[0]); K.loadBank(solid[1]); ok(K.morphTo().bg.mode === 0, 'leaving a transparent preset half way through a morph is not a choice');
  K.SETTINGS.morph = false;
  // deleting a preset selects its neighbour as saved
  ok(/loadBank\(Math\.max\(0, cur - 1\), \{instant:true, asSaved:true\}\)/.test(fnSource('buildBankSection')), 'deleting a preset shows its neighbour as saved');
  K.open('guardian', 0); K.S.bg.mode = 2; K.loadBank(1, {instant: true, asSaved: true}); ok(K.S.bg.mode === 0, 'asSaved leaves the preset alone');
  ok(/const \{stay, \.\.\.bg\} = clone\(S\.bg\)/.test(fnSource('buildBankSection')), 'a saved preset does not carry the choice to others');
  const bp = fnSource('buildPanel'), at = t => bp.indexOf(t);
  ok(at('buildBankSection()') < at('bgSection();') && at('bgSection();') < at('buildMotionSection()') && bp.split('bgSection();').length === 2, 'Background sits just under Presets, once');
}

/* 16. Randomise with locks */
section('randomise');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + '\n' + morphKind + ['randomPalette', 'randomGroups', 'anyGroup', 'randomiseState', 'flushPendingSave', 'randomise', 'randomiseAll'].map(fnSource).join('') +
    `\n;const rr = (a,b)=>a+Math.random()*(b-a); let flashed = '', hashTimer = null; function cancelMorph(){} function buildPanel(){} function saveHash(){} function flash(sel, t){ flashed = t; }
    globalThis.Z = {randomise, SETTINGS, stateFromEntry, BANKS, motionFromSet, setS(st){ S = st; }, get S(){ return S; }, get flashed(){ return flashed; }};`, c);
  const Z = c.Z, fresh = id => { const st = Z.stateFromEntry(Z.BANKS[id][0], 0); st.mo = Z.motionFromSet(id, 0, false); Z.setS(st); return st; };
  const snap = st => JSON.stringify({p: st.p, seed: st.g.seed, pal: st.pal, mo: st.mo, text: st.text});
  Object.assign(Z.SETTINGS.keep, {form: false, colour: true, motion: true, text: true});
  let st = fresh('petalVortex'), pal0 = JSON.stringify(st.pal), p0 = JSON.stringify(st.p);
  Z.randomise();
  ok(JSON.stringify(st.pal) === pal0 && JSON.stringify(st.p) !== p0, 'colour kept: palette untouched, form changes');
  Object.assign(Z.SETTINGS.keep, {form: true, colour: false});
  st = fresh('petalVortex'); p0 = JSON.stringify(st.p); const seed0 = st.g.seed; pal0 = JSON.stringify(st.pal);
  Z.randomise();
  ok(JSON.stringify(st.p) === p0 && st.g.seed === seed0 && JSON.stringify(st.pal) !== pal0, 'form kept: parameters and seed untouched, palette changes');
  Object.assign(Z.SETTINGS.keep, {form: true, colour: true, motion: false});
  st = fresh('petalVortex'); Z.randomise();
  ok(st.mo.on && st.mo.set !== 0, `motion unlocked: switches to another motion set (${st.mo.set}) and turns it on`);
  Object.assign(Z.SETTINGS.keep, {form: true, colour: true, motion: true, text: false});
  st = fresh('textBloom'); const font0 = st.text.font, str0 = st.text.str; let changed = false;
  for (let i = 0; i < 12 && !changed; i++) { Z.randomise(); changed = st.text.font !== font0; }
  ok(changed && st.text.str === str0, 'text unlocked: font changes, the words stay');
  Object.assign(Z.SETTINGS.keep, {form: true, colour: true, motion: true, text: true});
  st = fresh('petalVortex'); const before = snap(st);
  ok(Z.randomise() === false && snap(st) === before && Z.flashed === 'All kept', 'everything kept: nothing changes and the button says so');
  Object.assign(Z.SETTINGS.keep, {form: false}); Z.SETTINGS.variation = 0;
  st = fresh('petalVortex'); const preset = Object.assign({}, st.p); Z.randomise();
  const steps = Object.fromEntries(R.SCENES.petalVortex.params.map(d => [d[0], d[4]]));
  ok(Object.keys(preset).every(k => Math.abs(st.p[k] - preset[k]) <= steps[k] / 2 + 1e-9), 'variation 0: parameters stay on the preset (to the slider step)');
}

/* 16b. Randomise all layers, with per-layer locks (#179) */
section('randomise all layers');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + '\n' + morphKind + ['randomPalette', 'randomGroups', 'anyGroup', 'randomiseState', 'flushPendingSave', 'randomise', 'randomiseAll', 'histSnap', 'histPush', 'histRecord', 'histGo'].map(fnSource).join('') + script.match(/const histText = .*/)[0] +
    `\n;function histBase(){} function tlHist(){} function tlHistShow(){ return null; } const rr = (a,b)=>a+Math.random()*(b-a); let flashed = '', saves = 0, morph = null, hashTimer = null; const HIST_MAX = 150; let hist = [], histIdx = -1, histRestoring = false;
    function cancelMorph(){} function buildPanel(){} function buildPresetList(){} function resize(){} function syncUndoBtns(){} function saveHash(){ saves++; histRecord(); } function flash(sel, t){ flashed = t; } function clearTimeout(){}
    globalThis.Z = {pend(){ hashTimer = 1; }, get pending(){ return hashTimer; }, randomise, randomiseAll, histRecord, histGo, linkedPal, newLayer, layerProps, SETTINGS, stateFromEntry, BANKS, motionFromSet, BOTTOM,
      set(list, a){ LAYERS = list; ACTIVE = a; S = list[a].st; }, get S(){ return S; }, get LAYERS(){ return LAYERS; }, get flashed(){ return flashed; }, get saves(){ return saves; }, get histLen(){ return hist.length; }};`, c);
  const Z = c.Z;
  const look = id => { const st = Z.stateFromEntry(Z.BANKS[id][0], 0); st.mo = Z.motionFromSet(id, 0, false); st.aspect = .8; st.res = 1; return st; };
  const snap = st => JSON.stringify({p: st.p, seed: st.g.seed, pal: st.pal, mo: st.mo, text: st.text});
  const stack = () => [Z.newLayer(look('gradField'), Z.BOTTOM), Z.newLayer(look('voronoi'), {blend: 0, palLink: 1}), Z.newLayer(look('molten'), {blend: 0, lock: true})];
  Object.assign(Z.SETTINGS.keep, {form: false, colour: false, motion: false, text: true}); Z.SETTINGS.variation = .5;
  // every unlocked layer changes; the locked one doesn't; a linked layer keeps following layer 1's colours
  let L = stack(); Z.set(L, 2); Z.histRecord();
  const before = L.map(l => snap(l.st)), pal1 = JSON.stringify(L[1].st.pal), saves0 = Z.saves, hist0 = Z.histLen;
  ok(Z.randomiseAll() === true, 'Randomise all layers reports a change');
  ok(snap(L[0].st) !== before[0] && JSON.stringify(L[0].st.p) !== JSON.parse(before[0]).p && JSON.stringify(L[0].st.pal) !== JSON.stringify(JSON.parse(before[0]).pal), 'the bottom layer gets a new form and palette');
  ok(JSON.stringify(L[1].st.p) !== JSON.stringify(JSON.parse(before[1]).p), 'the second layer gets a new form too');
  ok(JSON.stringify(L[1].st.pal) === pal1, 'a layer linked to layer 1\'s colours gets no random palette of its own');
  ok(JSON.stringify(Z.linkedPal(L[1])) === JSON.stringify(L[0].st.pal), 'and it draws with layer 1\'s new palette');
  ok(snap(L[2].st) === before[2], 'the locked layer is left exactly as it was, though it is the one being edited');
  ok(Z.saves - saves0 === 1 && Z.histLen - hist0 === 1, 'the whole randomise is saved once: one Undo step');
  ok(Z.histGo(-1) && Z.LAYERS.map(l => snap(l.st)).join('|') === before.join('|'), 'one Undo puts every layer back');
  ok(Z.LAYERS[2].lock === true && !Z.LAYERS[0].lock, 'and the lock survives Undo');
  // a lock clicked just before Randomise all layers (its save still waiting) is its own Undo step
  L = stack(); L[2].lock = false; Z.set(L, 0); Z.histRecord(); const b3 = L.map(l => snap(l.st)), h3 = Z.histLen;
  L[1].lock = true; Z.pend(); Z.randomiseAll();
  ok(Z.pending === null && Z.histLen - h3 === 2, 'an edit still waiting to be saved is saved first, as its own step');
  ok(Z.histGo(-1) && Z.LAYERS[1].lock === true && Z.LAYERS.map(l => snap(l.st)).join('|') === b3.join('|'), 'so Undo after it restores the layers and keeps the lock just set');
  // plain Randomise
  L = stack(); Z.set(L, 2); let b2 = L.map(l => snap(l.st));
  ok(Z.randomise() === false && Z.flashed === 'Layer locked' && L.map(l => snap(l.st)).join('|') === b2.join('|'), 'plain Randomise on a locked layer changes nothing and says "Layer locked"');
  Z.set(L, 0); b2 = L.map(l => snap(l.st));
  ok(Z.randomise() === true && snap(L[0].st) !== b2[0] && snap(L[1].st) === b2[1] && snap(L[2].st) === b2[2], 'plain Randomise on an unlocked layer changes only that layer');
  Object.assign(Z.SETTINGS.keep, {form: true, motion: true});   // only colour is randomised
  Z.set(L, 1); b2 = L.map(l => snap(l.st));
  ok(Z.randomise() === false && Z.flashed === 'Colours linked' && snap(L[1].st) === b2[1], 'a linked layer with only colour to randomise says its colours are linked');
  Object.assign(Z.SETTINGS.keep, {form: false, motion: false});
  // nothing to do
  for (const l of L) l.lock = true;
  ok(Z.randomiseAll() === false && Z.flashed === 'All layers locked', 'with every layer locked, Randomise all layers says so');
  for (const l of L) l.lock = false;
  Object.assign(Z.SETTINGS.keep, {form: true, colour: true, motion: true, text: true});
  ok(Z.randomiseAll() === false && Z.flashed === 'All kept', 'with everything kept it says "All kept"');
  Object.assign(Z.SETTINGS.keep, {form: false, colour: false, motion: false});
  // a single visualizer: plain Randomise
  const one = look('petalVortex'), s1 = snap(one), sv = Z.saves; Z.set([Z.newLayer(one, Z.BOTTOM)], 0);
  ok(Z.randomiseAll() === true && snap(one) !== s1 && Z.saves - sv === 1, 'with a single visualizer it randomises that one, as before');
  ok(Z.layerProps(Z.newLayer(one, {lock: true})).lock === true && Z.newLayer(one).lock === false, 'the lock is a saved layer setting, off by default');
  // each layer's form stays near its own preset, not the selected layer's
  Object.assign(Z.SETTINGS.keep, {form: false, colour: true, motion: true, text: true}); Z.SETTINGS.variation = 0;
  L = stack(); L[2].lock = false; Z.set(L, 2); const p0 = JSON.parse(JSON.stringify(L[0].st.p)), steps0 = Object.fromEntries(R.SCENES.gradField.params.map(d => [d[0], d[4]]));
  Z.randomiseAll();
  ok(Object.keys(p0).every(k => Math.abs(L[0].st.p[k] - p0[k]) <= steps0[k] / 2 + 1e-9), 'variation 0: a layer that isn\'t selected stays on its own preset');
  Z.SETTINGS.variation = .5;
  // the controls
  const rows = fnSource('buildLayersSection'), hd = fnSource('buildPanel'), keys = script.slice(script.indexOf("addEventListener('keydown'"));
  ok(/<button data-a="lock" class="\$\{l\.lock \? 'on' : ''\}" aria-pressed=/.test(rows) && /\$\{l\.lock \? '🔒' : '🔓'\}/.test(rows), 'each layer row has a lock toggle showing its state');
  ok(/lk\.onclick = \(\)=>\{ const L = LAYERS\[i\]; L\.lock = !L\.lock;/.test(rows) && /row\.classList\.toggle\('locked', L\.lock\); saveHashSoon\(\);/.test(rows), 'clicking it flips the lock and saves it');
  ok(/b\.dataset\.a !== 'solo' && b\.dataset\.a !== 'lock'\) b\.onclick/.test(rows), 'the lock button doesn\'t also act as Remove');
  ok(/id="rndAll"/.test(hd) && /#rndAll'\)\.onclick = \(\)=>randomiseAll\(\)/.test(hd) && /layered\(\) \? '<button id="rndAll"/.test(hd), 'the Randomise pop-up offers Randomise all layers when there are layers');
  ok(/if\(e\.shiftKey\) randomiseAll\(\); else randomise\(\);/.test(keys) && /K\('⇧R'\), 'Randomise every unlocked layer/.test(script), 'Shift+R randomises all layers, and the shortcut list says so');
  ok(/'mInv','lock','detail'\];/.test(script) && /mInv:0, lock:false, detail:0\};\nconst round6/.test(script), 'locks travel with layers (scenes, undo, links) and are left out of links when off');
}

/* 17. grouped Form & motion sliders */
section('slider groups');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + morphKind + script.slice(script.indexOf('const PARAM_GROUPS'), script.indexOf('function buildGroupedParams')) +
    ';globalThis.G = {groupParams, paramGroup, PARAM_GROUPS};', c);
  const G = c.G;
  for (const id of R.VIS_ORDER) {
    const sc = R.SCENES[id];
    for (const [k, g] of Object.entries(sc.groups || {})) {
      ok(sc.params.some(d => d[0] === k), `${id}: group override for unknown parameter ${k}`);
      ok(G.PARAM_GROUPS.includes(g), `${id}: unknown group ${g}`);
    }
    if (sc.params.length <= 15) continue;
    const groups = G.groupParams(id), n = groups.reduce((a, [, d]) => a + d.length, 0);
    ok(n === sc.params.length, `${id}: every slider is in exactly one group`);
    ok(groups.length >= 2, `${id}: ${sc.params.length} sliders split into ${groups.length} groups`);
    ok(groups.every(([, d]) => d.length < sc.params.length), `${id}: no group holds everything`);
  }
  ok(G.paramGroup('petalVortex', R.SCENES.petalVortex.params.find(d => d[0] === 'rings')) === 'Shape', 'per-scene overrides win over the label rules');
  ok(G.paramGroup('jaggedRings', ['beats', 'Beats / loop']) === 'Beat' && G.paramGroup('jaggedRings', ['x', 'Colour cycles down the tunnel']) === 'Colour & shading', 'beat and colour labels win over "loop"');
}

/* 19. accessibility */
section('accessibility');
{
  const sr = fnSource('sliderRow'), pl = fnSource('buildPresetList');
  ok(/label for="\$\{cid\}"/.test(sr) && /id="\$\{cid\}"/.test(sr), 'slider and checkbox labels are tied to their controls');
  ok(/aria-label="\$\{esc\(label\)\} value"/.test(sr), 'the number box next to each slider is named');
  ok(/tabIndex = 0/.test(pl) && /role', 'button'/.test(pl) && /onkeydown/.test(pl), 'the visualizer list works from the keyboard');
  ok(/matches\('button, summary, a, \[role=button\], input\[type=checkbox\]'\)/.test(script), 'Space and Enter go to the focused control, not to play/pause');
  ok(/:focus-visible\{outline/.test(html), 'keyboard focus is visible');
  ok(/aria-label="Animation preview"/.test(html), 'the canvas is described');
}

/* 20. bundled muxers (export without the network) */
const vendorTests = (async () => {
  section('bundled muxers');
  const zlib = require('zlib');
  for (const name of ['mp4-muxer', 'webm-muxer']) {
    const m = new RegExp(`<script type="application/octet-stream" id="vendor-${name}">([A-Za-z0-9+/=]+)</script>`).exec(html);
    ok(!!m, `${name} is bundled in the page`);
    if (!m) continue;
    const src = fs.readFileSync(path.join(ROOT, 'src/vendor', name + '.js'));
    ok(zlib.inflateRawSync(Buffer.from(m[1], 'base64')).equals(src), `${name}: the bundled copy is byte-identical to src/vendor`);
    ok(new RegExp(`<!-- ${name}: bundled for offline export\\.[\\s\\S]*?MIT License`).test(html), `${name}: its licence travels with it`);
    // run loadVendor against the real page text, as the browser would
    const scripts = [];
    const c = {console, atob, Blob, Response, DecompressionStream, window: {}};
    c.document = {getElementById: id => id === 'vendor-' + name ? {textContent: m[1]} : null, createElement: () => ({}), head: {appendChild: s => scripts.push(s.textContent)}};
    vm.createContext(c);
    vm.runInContext(script.slice(script.indexOf('const vendorLoads'), script.indexOf('async function loadMuxer')) + ';globalThis.L = loadVendor;', c);
    await c.L(name);
    const run = {TextEncoder, TextDecoder}; vm.createContext(run); vm.runInContext(scripts[0] || '', run);
    const g = name === 'mp4-muxer' ? 'Mp4Muxer' : 'WebMMuxer';
    ok(scripts.length === 1 && typeof run[g] === 'object' && typeof run[g].Muxer === 'function', `${name}: unpacks and defines ${g}.Muxer without the network`);
  }
  ok(/try\{ await loadVendor\(m\.vendor\); \}catch\(e\)\{ await loadScript\(m\.url\); \}/.test(script), 'export uses the bundled muxer first and the CDN only as a fallback');
})();

/* 21. Overview modes */
section('overview');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + morphKind + script.slice(script.indexOf('let ovMode'), script.indexOf('// Tiles render at one pixel')) +
    `;SETTINGS.sets = SETS.map(s => s.id); let picked = null; function loadBank(i){ picked = 'bank ' + i; } function selectVisualizer(sc){ picked = 'vis ' + sc; }
    globalThis.O = {overviewEntries, setMode(m){ ovMode = m; }, setS(st){ S = st; }, stateFromEntry, motionFromSet, BANKS, USER, get picked(){ return picked; }};`, c);
  const O = c.O;
  const st = O.stateFromEntry(O.BANKS.textBloom[2], 2); st.mo = O.motionFromSet('textBloom', 1, true); st.text.str = 'MY WORDS'; O.setS(st);
  O.setMode('all');
  let e = O.overviewEntries();
  ok(e.length === R.VIS_ORDER.filter(id => R.SCENES[id].kind !== 'fx').length && e.filter(x => x.current).length === 1 && e.find(x => x.current).scene === 'textBloom', 'All visualizers: one tile each, the current one marked');
  e[3].pick(); ok(O.picked === 'vis ' + e[3].scene, 'clicking a visualizer tile opens that visualizer');
  O.USER.textBloom = [{name: 'Mine', p: {tsize: .5}, g: {}, bg: {}, pal: {mode: 1, stops: ['#fff', '#000']}}];
  O.setMode('presets');
  e = O.overviewEntries();
  ok(e.length === O.BANKS.textBloom.length + 1 && e[e.length - 1].label === 'Mine', 'Presets: every built-in preset plus yours');
  ok(e[2].current && e.filter(x => x.current).length === 1, 'the preset you are on is marked');
  ok(e.every(x => x.st.mo && x.st.mo.on && x.st.mo.set === 1), 'preset tiles use your current motion');
  ok(e.every(x => x.st.text.str === 'MY WORDS'), 'text preset tiles show your words');
  e[4].pick(); ok(O.picked === 'bank 4', 'clicking a preset tile loads that preset');
  st.mo.on = false; e = O.overviewEntries();
  ok(e.every(x => !x.st.mo), 'with motion off, preset tiles are still');
  delete O.USER.textBloom;
}

/* 21b. Overview's Scenes mode: every scene's whole stack, in the Layers tab's groups, order and filter */
section('overview scenes');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + morphKind + script.slice(script.indexOf('let ovMode'), script.indexOf('// Tiles render at one pixel')) +
    `;SETTINGS.sets = SETS.map(s => s.id); let picked = null; function loadScene(i){ picked = 'scene ' + i; CUR_SCENE = i; } function sceneStillKey(src){ return 'k:' + src.name; }
    globalThis.O = {overviewEntries, sceneTiles, sceneStep, sceneTileList, stepScene, sceneFilterHit, groupScenes, sceneList, SCENE_DEFS, STARTER_GROUPS, MY_GROUP,
      setMode(m){ ovMode = m; }, setCur(i){ CUR_SCENE = i; }, setFilter(q){ SC_FILTER = q; }, setFav(f){ SETTINGS.scFav = f; }, setUser(u){ USER_SCN.length = 0; USER_SCN.push(...u); },
      get picked(){ return picked; }};`, c);
  const O = c.O, defs = O.SCENE_DEFS, names = e => e.map(x => x.label);
  O.setMode('scenes'); O.setFav([]); O.setUser([]); O.setFilter(''); O.setCur(-1);
  let e = O.overviewEntries();
  const flat = O.groupScenes(defs, [], O.STARTER_GROUPS, [], []).flatMap(G => G.items.map(i => defs[i].name));
  ok(e.length === defs.length && new Set(names(e)).size === defs.length, 'Scenes: one tile per starter scene');
  ok(names(e).join('|') === flat.join('|'), 'tiles are grouped and ordered as the Layers tab lists them');
  ok(e.every(x => x.group && x.e === O.sceneList()[x.i] && x.label === x.e.name && x.key === 'k:' + x.e.name), 'each tile has its group, its scene, its name as the label and a still key');
  ok(!e.some(x => x.current), 'no tile is marked before a scene is loaded');
  e[5].pick(); ok(O.picked === 'scene ' + e[5].i, 'clicking a tile loads that scene');
  e = O.overviewEntries(); ok(e.filter(x => x.current).length === 1 && e[5].current, 'the loaded scene is marked');
  // favourites first, once
  const fav = defs[defs.length - 1].name; O.setFav([fav]); e = O.overviewEntries();
  ok(e[0].label === fav && e[0].group === 'Favourites' && names(e).filter(n => n === fav).length === 1 && e.length === defs.length, 'a starred starter leads under Favourites and is not repeated in its own group');
  O.setFav([]);
  // your scenes, in your groups, after the starters
  const mine = [{name: 'Gig opener', group: 'Live', layers: [{st: {scene: 'petalVortex'}}]}, {name: 'Loose one', layers: [{st: {scene: 'streaks'}}]}];
  O.setUser(mine); e = O.overviewEntries();
  ok(e.length === defs.length + 2 && names(e.slice(-2)).join() === 'Loose one,Gig opener' && e.at(-2).group === O.MY_GROUP && e.at(-1).group === 'Live', 'your scenes follow the starters, under your groups in the Layers tab\'s order');
  ok(e.at(-1).i === defs.length && e.at(-1).e.user, 'your scene tiles load your scene');
  // the filter: the Layers tab's rule (any case, by name), shared with it
  O.setFilter('  VORTEX '); e = O.overviewEntries();
  ok(e.length > 1 && e.every(x => /vortex/i.test(x.label)) && e.length === O.sceneList().filter(s => /vortex/i.test(s.name)).length, 'the filter keeps the scenes whose names match, any case');
  ok(O.sceneFilterHit({name: 'Neon over vortex'}, 'Over VOR') && !O.sceneFilterHit({name: 'Porthole'}, 'vortex') && O.sceneFilterHit({name: 'X'}, '  '), 'sceneFilterHit: a name contains the text; an empty filter matches everything');
  O.setFilter('opener'); e = O.overviewEntries(); ok(e.length === 1 && e[0].label === 'Gig opener', 'the filter finds your scenes too');
  O.setFilter('no such scene'); ok(O.overviewEntries().length === 0, 'a filter that matches nothing leaves no tiles');
  O.setFilter(''); O.setUser([]);
  // stepping (the , and . keys) goes through the same list, round the ends
  const T = [{i: 4}, {i: 9}, {i: 2}];
  ok(O.sceneStep(T, 9, 1) === 2 && O.sceneStep(T, 2, 1) === 4 && O.sceneStep(T, 4, -1) === 2 && O.sceneStep(T, -1, 1) === 4 && O.sceneStep(T, -1, -1) === 2 && O.sceneStep([], 3, 1) === -1, 'sceneStep: next / previous, wrapping, from the first or last when no listed scene is loaded');
  O.setCur(-1); O.stepScene(1); const first = O.sceneTileList()[0].i; ok(O.picked === 'scene ' + first, '. with no scene loaded loads the first scene in the list');
  O.stepScene(1); ok(O.picked === 'scene ' + O.sceneTileList()[1].i, '. loads the next one');
  O.stepScene(-1); O.stepScene(-1); ok(O.picked === 'scene ' + O.sceneTileList().at(-1).i, ', from the first wraps to the last');
  O.setFilter('vortex'); O.setCur(-1); O.stepScene(1); ok(/vortex/i.test(O.sceneList()[+O.picked.slice(6)].name), 'stepping follows the filter');
  O.setFilter('');

  // the grid: the groups flow on one after another, a free cell apart, each name in the band above its first tile, and it all fits
  const gc = {console}; vm.createContext(gc);
  vm.runInContext(fnSource('ovGroupGrid') + ';globalThis.g = ovGroupGrid;', gc);
  for (const [counts, W, H, ar] of [[[5, 14, 6, 9, 3], 1600, 900, 16/9], [[74], 800, 600, 1], [[1, 1, 1], 400, 300, .5625], [[5, 14, 6, 9, 9, 10, 3, 5, 5, 6], 930, 700, .5625], [[12, 30, 4, 4, 8, 9, 10], 1200, 1300, 16/9]]) {
    const r = gc.g(counts, W, H, ar, 18), name = `ovGroupGrid ${counts} in ${W}×${H}`;
    ok(r && r.cols * r.tw <= W + 1e-6 && r.height <= H + 1e-6 && Math.abs(r.tw/r.th - ar) < 1e-9, `${name}: fits, tiles in the frame's shape`);
    if (!r) continue;
    const seq = r.cells.map(c => c.row*r.cols + c.col);
    ok(r.cells.length === counts.reduce((n, k) => n + k, 0) && seq.every((p, i) => !i || p > seq[i - 1]) && r.cells.every(c => c.col < r.cols && c.row < r.rows), `${name}: every tile has its own cell, in list order`);
    ok(r.cells.every((c, i) => !i || c.g === r.cells[i - 1].g ? true : c.col === 0 || seq[i] - seq[i - 1] >= 2), `${name}: a new group starts a row or leaves a free cell`);
    ok(r.cells.every(c => c.k || c.col === 0 || r.cols - c.col >= Math.min(counts[c.g], 3)), `${name}: no group starts with too little room left in a row`);
  }
  const wide = gc.g([5, 14, 6, 9, 9, 10, 3, 5, 5, 6], 930, 700, .5625, 18);
  ok(wide.tw > 45, 'the starters at 9:16 get usable tiles (not a row per group)');
  ok(gc.g([], 400, 300, 1, 18) === null && gc.g([3, 3], 400, 10, 1, 18) === null, 'ovGroupGrid: nothing to show, or no room for a row, gives null');

  // the drawing: stills of whole stacks, a few a frame, cached, the boxes take the clicks
  const dso = fnSource('drawSceneOverview'), ss = fnSource('sceneStill');
  ok(/if\(ovMode === 'scenes'\) return drawSceneOverview\(\);/.test(fnSource('drawOverview')), 'Overview draws Scenes mode with its own grid');
  ok(/const SCN_PER_FRAME = 2;/.test(script) && /if\(made < SCN_PER_FRAME\)\{ made\+\+;/.test(dso) && /if\(todo\) requestDraw\(\);/.test(dso), 'a couple of stills are made a frame, and drawing goes on (even paused) until all are made');
  ok(/let s = SCN_STILLS\.get\(t\.key\);/.test(dso) && /SCN_STILLS\.set\(t\.key, s = n\)/.test(dso) && /octx\.drawImage\(s\.c,/.test(dso), 'a made still is cached and drawn from the cache after');
  ok(/const list = sceneLayers\(e\);/.test(fnSource('loadScene')) && /L = sceneLayers\(t\.e\)/.test(ss) && /LAYERS = L; ACTIVE = L\.length - 1; S = L\[ACTIVE\]\.st; OUT_FB = null; VIEW = \[rw, rh\];/.test(ss) && /drawStack\(\.2, 0\);/.test(ss), 'a still is the whole stack, built as loading the scene builds it and drawn by drawStack in the canvas corner');
  ok(/finally \{ LAYERS = keep\.L; ACTIVE = keep\.A; S = keep\.S; OUT_FB = keep\.out; VIEW = keep\.v; \}/.test(ss), 'the stack, the target and the view are put back after each still');
  ok(/if\(states\.includes\('pending'\)\)\{ drawPending = true; return null; \}/.test(ss) && /if\(simWaiting\)\{ requestDraw\(\); return null; \}/.test(ss) && /SCN_BUILDS\.delete\(t\.key\); freeSceneBuild\(L\);/.test(ss), 'it waits for shaders and simulations, keeping the same layers, then frees their buffers');
  ok(/exSyncBases\(ovTiles\);/.test(dso) && /pick: t\.pick/.test(dso), 'each tile gets a click box that loads its scene');
  const sk = {console, S: {aspect: .5625}}; vm.createContext(sk);
  vm.runInContext(script.slice(script.indexOf('const scnIds = new WeakMap()'), script.indexOf('// the widest tiles')) + ';globalThis.k = sceneStillKey;', sk);
  const a = {name: 'A'}, a2 = {name: 'A'}, sq = {name: 'Sq', aspect: 1};
  ok(sk.k(a) === sk.k(a) && sk.k(a) !== sk.k(a2), 'a still is kept per scene: saving over one of yours (a new object) makes a new still');
  const before = sk.k(a); sk.S.aspect = 1.7778; ok(sk.k(a) !== before && sk.k(sq) === sk.k(sq) && /\|1\.0000$/.test(sk.k(sq)), 'a change of frame shape makes new stills, except for scenes with a shape of their own');

  // the bar: a Scenes button and a filter box that is the Layers tab's filter
  ok(/<button data-m="scenes">Scenes<\/button>/.test(html) && /id="ovScBar" hidden><input type="search" class="pfilter" id="ovScFilter" placeholder="Filter scenes…"/.test(html), 'the Overview bar has a Scenes mode and its filter box');
  ok(/\['presets', 'explore', 'scenes'\]\.includes\(SETTINGS\.ovMode\)/.test(script), 'Overview reopens in Scenes mode if you left it there');
  ok(/SC_FILTER = ovScFilter\.value;/.test(script) && /f\.value = SC_FILTER; renderSceneGroups/.test(script) && /if\(ovScFilter\.value !== SC_FILTER\) ovScFilter\.value = SC_FILTER;/.test(fnSource('syncSceneBar')), 'typing in either filter box filters both lists');
  ok(/sceneFilterHit\(scn\[i\], q\)/.test(fnSource('renderSceneGroups')) && /SC_FILTER = flt\.value;.*if\(overviewOn && ovMode === 'scenes'\)\{ syncOverviewBar\(\); requestDraw\(\); \}/.test(script), 'the Layers tab filters by the same rule and redraws an open Scenes overview');
  ok(/syncSceneBar\(\);/.test(fnSource('syncOverviewBar')), 'the filter box shows only in Scenes mode');
}

/* 22. keyboard shortcut list matches the key handler */
section('shortcuts');
{
  const c = {console};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const K = '), script.indexOf('const helpEl')) + ';globalThis.SC = SHORTCUTS;', c);
  const text = JSON.stringify(c.SC);
  const handler = script.slice(script.indexOf("window.addEventListener('keydown'"), script.indexOf('/* overview: every preset'));
  for (const k of ['r', 's', 'o', 'e', 't', 'l', 'm']) {
    ok(new RegExp(`e\\.key ?=== ?'${k}'`).test(handler), `the key handler handles ${k.toUpperCase()}`);
    ok(new RegExp(`<kbd>(⇧)?${k.toUpperCase()}</kbd>`).test(text), `the shortcut list documents ${k.toUpperCase()}`);
  }
  for (const [k, label] of [['?', '?'], ['[', '['], [']', ']'], ['{', '{'], ['}', '}'], [',', ','], ['.', '.']]) ok(text.includes(`<kbd>${label}</kbd>`) && handler.includes(`'${k}'`), `${label} is handled and documented`);
  ok(/Space/.test(text) && /Ctrl\/⌘ Z/.test(text) && /ArrowRight/.test(handler), 'Space, undo and the arrow keys are documented');
  ok(/else if\(e\.key === ',' \|\| e\.key === '\.'\) stepScene\(e\.key === '\.' \? 1 : -1\);/.test(handler) && /Previous \/ next scene/.test(text), ', and . step through the scenes, and the list says so');
  ok(c.SC.every(([g, items]) => typeof g === 'string' && items.length && items.every(([k, d]) => k && d)), 'every group has entries with keys and descriptions');
  ok(/id="studioHelp"/.test(html) && !/id="(helpBtn|quickKeys)"/.test(html) && !/<kbd>space<\/kbd> play\/pause/.test(html), 'one Help button opens the guides and the shortcuts');
}

/* 23. audio-reactive motion (synthetic spectra) */
section('audio');
{
  const c = {console, SETTINGS: {audioGain: 1}, recording: null, songStep(){}, songReset(){}};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const AUDIO_BANDS'), script.indexOf('async function audioConnect')) +
    ';globalThis.A = {AUDIO, bandsFromSpectrum, audioStep, audioWave, audioActive};', c);
  const A = c.A, N = 1024, sr = 48000, fft = 2048, hz = sr / fft;
  const spectrum = (lo, hi, v = 230) => { const f = new Uint8Array(N); for (let i = 0; i < N; i++) { const fr = i * hz; if (fr >= lo && fr <= hi) f[i] = v; } return f; };
  let b = A.bandsFromSpectrum(spectrum(40, 120), sr, fft);
  ok(b.bass > .5 && b.mid < .05 && b.treble < .05, `a low tone lands in the bass band (bass ${b.bass.toFixed(2)})`);
  b = A.bandsFromSpectrum(spectrum(3000, 6000), sr, fft);
  ok(b.treble > .3 && b.bass < .05 && b.mid < .05, `a high tone lands in the treble band (treble ${b.treble.toFixed(2)})`);
  ok(A.audioWave('aBass') === 0 && !A.audioActive(), 'with no audio running, audio waves are silent');
  // fake analyser: quiet, then a bass hit, then quiet again
  let frame = spectrum(40, 120, 30);
  A.AUDIO.analyser = {fftSize: fft, getByteFrequencyData: d => d.set(frame)}; A.AUDIO.ctx = {sampleRate: sr}; A.AUDIO.data = new Uint8Array(N);
  let t = 1000; const step = n => { for (let i = 0; i < n; i++) { t += 16; A.audioStep(t); } };
  step(60); const quietOnset = A.AUDIO.onset;
  frame = spectrum(40, 120, 240); step(1);
  ok(A.AUDIO.onset > .9 && quietOnset < .5, 'a sudden bass jump fires a beat hit');
  step(20);
  ok(A.AUDIO.bass > .7 && A.AUDIO.bass <= 1, `loud bass reads near the top, never above 1 (${A.AUDIO.bass.toFixed(2)})`);
  ok(A.audioWave('aBass') === A.AUDIO.bass && A.audioWave('aOnset') === A.AUDIO.onset, 'audio waves read the live envelopes');
  // sensitivity: 0 is still, 2 doubles the levels, and a small jump is a beat only when it is high
  const jump = (gain, v) => { c.SETTINGS.audioGain = gain; frame = spectrum(40, 120, 150); step(400); const n = A.AUDIO.hits; frame = spectrum(40, 120, v); step(20); return {hits: A.AUDIO.hits - n, bass: A.AUDIO.bass}; };
  const still = jump(0, 240), plain = jump(1, 240), twice = jump(2, 240);
  ok(still.hits === 0 && still.bass < .01, 'at sensitivity 0 nothing reacts');
  ok(plain.hits === 1 && Math.abs(twice.bass - 2*plain.bass) < .02, `sensitivity 2 doubles the bass level (${plain.bass.toFixed(2)}, ${twice.bass.toFixed(2)})`);
  ok(jump(1, 162).hits === 0 && jump(3, 162).hits === 1, 'a small jump in the bass is a beat only at a high sensitivity');
  c.SETTINGS.audioGain = 1;
  frame = spectrum(40, 120, 0); step(60);
  ok(A.AUDIO.bass < .1 && A.AUDIO.onset < .05, 'silence brings the envelopes and beat pulse back down');
  c.recording = {}; frame = spectrum(40, 120, 240); step(10);
  ok(A.audioWave('aBass') === 0, 'audio is silent while exporting, so loops stay seamless');
  c.recording = null; A.AUDIO.analyser = null; step(1);
  ok(A.AUDIO.bass === 0 && !A.audioActive(), 'stopping clears the envelopes');
  ok(/aBass:'Audio: bass'/.test(script) && /'aOnset'\]\)/.test(script), 'the audio waves appear in the wave list as 0–1 waves');
}

/* 24. images for the text visualizers */
section('image input');
{
  const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + morphKind + fnSource('strHash').replace(/^/, 'let hashMemo = ["", 0];\n') + fnSource('textKey') + fnSource('labelParts') +
    ';globalThis.I = {labelParts, textKey, sanitizeState, stateFromEntry, BANKS, SAFE_IMAGE, TEXT_DEFAULT};', c);
  const I = c.I;
  // three blobs left to right, plus a speck too small to count
  const W = 60, H = 20, m = new Uint8Array(W * H), box = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * W + x] = 1; };
  box(2, 10, 4, 16); box(25, 35, 2, 18); box(45, 57, 6, 14); m[0] = 1;
  const parts = I.labelParts(m, W, H);
  ok(parts.count === 3, `separate shapes are found as parts (${parts.count}), specks ignored`);
  ok(parts.col[5] === 0 && parts.col[30] === 1 && parts.col[50] === 2 && parts.col[20] === 1, 'parts are numbered left to right, with each column given the nearest part');
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const t = Object.assign({}, I.TEXT_DEFAULT, {useImage: 1, image: png});
  ok(I.textKey(t).startsWith('img') && I.textKey(t) !== I.textKey(Object.assign({}, t, {imgThresh: .7})) && I.textKey(t) !== I.textKey(Object.assign({}, t, {imgInvert: 1})), 'the image, threshold and invert each change the cached field');
  ok(!I.textKey(Object.assign({}, t, {useImage: 0})).startsWith('img'), 'switching back to Words uses the text field again');
  ok(I.SAFE_IMAGE.test(png) && !I.SAFE_IMAGE.test('https://example.com/x.png') && !I.SAFE_IMAGE.test('data:image/png;base64,AA" onerror="alert(1)') && !I.SAFE_IMAGE.test('data:image/svg+xml;base64,PHN2Zz4='), 'only inline base64 images pass (no URLs, markup or SVG)');
  const bad = I.stateFromEntry(I.BANKS.textNeon[0], 0); bad.text.useImage = 1; bad.text.image = 'x" onerror="alert(1)';
  const clean = I.sanitizeState(JSON.parse(JSON.stringify(bad)));
  ok(clean.text.image === '' && clean.text.useImage === 0, 'a link carrying anything else falls back to words');
  const good = I.stateFromEntry(I.BANKS.textNeon[0], 0); good.text.useImage = 1; good.text.image = png;
  ok(I.sanitizeState(JSON.parse(JSON.stringify(good))).text.image === png, 'a real inline image survives loading');
}

/* 25. sequences from before become timelines, and saved timelines */
section('saved timelines, and sequences from before');
{
  const mk = store => {
    const c = {console, performance, storageWarning(){ store.warned = true; }, localStorage: {getItem: k => store[k] === undefined ? null : store[k], setItem(k, v){ if(store.blocked) throw new Error('quota'); store[k] = v; }}, document: {}, window: {}};
    vm.createContext(c);
    vm.runInContext(script.slice(0, cut) + morphKind +
      `;let histRestoring = false, morph = null, phase = 0, playing = false, hist = [], histIdx = -1;
      function cancelMorph(){ morph = null; } function buildPresetList(){} function buildPanel(){} function resize(){} function saveHash(){} function setPlaying(v){ playing = v; } function syncTextUI(){}
      function tlRender(){} function tlOpen(){} function tlPlayhead(){} function requestDraw(){} function refreshKeys(){} function stageOnLoop(){}
      const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };\n` +
      looksCode + between('const STAGE_KEY', '// the picture on screen now') + tlCode + tlSavedCode +
      `;globalThis.Q = {LOOP_DEF, fmtDur, canMorph, stepLoopSec, sanitizeStep, sanitizeSteps, stepsToClips, seqToTl, tlName, tlUnsaved, tlLibSave, saveTlLib, cleanMusic, AUDIO, tlLibFind, tlReplace, tlLibMerge, seqImport, seqMove, tlAppend, stageToTl, clipsToSlots, tlLaneAt, timelinePlan, tlSeek, tlStop, tlZones, SETTINGS, STAGE,
        TL_LIB_MAX, get TL(){ return TL; }, get TL_LIB(){ return TL_LIB; }, get xfade(){ return xfade; }, get S(){ return S; }, get tlPlay(){ return tlPlay; }, layersFromLook, stateFromEntry, motionFromSet, newLayer, BOTTOM, BANKS, set(st){ S = st; LAYERS = [newLayer(st, BOTTOM)]; ACTIVE = 0; }};`, c);
    return c.Q;
  };
  const store = {}, Q = mk(store), J = JSON.stringify;
  const st = (id, i, loop) => { const s = Q.stateFromEntry(Q.BANKS[id][i], i); s.mo = Q.motionFromSet(id, 0, false); s.aspect = .5625; s.res = 1; if(loop) s.g.loop = loop; return s; };
  const lk = (id, i, loop) => ({active: 0, layers: [{st: st(id, i, loop)}]});
  const step = (id, i, loop, loops, trans) => ({name: `${id} ${i}`, loops, trans, look: lk(id, i, loop)});
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  Q.set(st('flower', 0));
  ok(Q.fmtDur(3) === '3 s' && Q.fmtDur(2.5) === '2.5 s' && Q.fmtDur(28) === '28 s' && Q.fmtDur(64) === '1 min 4 s', 'durations read naturally');
  // cleaning steps
  ok(['x', null, {name: 'x'}, {look: {layers: 'x'}}, {look: {layers: [{st: {scene: 'nothing'}}]}}].every(o => Q.sanitizeStep(o) === null), 'junk steps and steps with no visualizer this version has are skipped');
  const mixed = Q.sanitizeStep({name: '  ' + 'n'.repeat(80) + ' ', loops: 99, trans: 'warp', look: {active: 7, layers: [{st: {scene: 'nothing'}}, {st: st('flower', 0)}, null]}});
  ok(mixed.look.layers.length === 1 && mixed.look.active === 0 && mixed.name === 'n'.repeat(60) && mixed.loops === 64 && mixed.trans === 'cut', 'a step keeps the layers it can, and its name, loops and transition are kept in range');
  // steps as clips
  const steps = [step('petalVortex', 0, 4, 2, 'fade'), step('flower', 1, 3, 1, 'wipe'), step('flower', 3, 5, 2, 'morph'), step('shell', 0, 2, 3, 'cut')];
  const {clips, left} = Q.stepsToClips(steps);
  ok(left === 0 && clips.map(c => c.start).join() === '0,8,11,21' && clips[3].end === 27 && clips.every(c => c.track === 0 && c.off === 0), 'each step starts when it did: its loop length times its loops, one after another');
  ok(clips.map(c => c.trans).join() === 'cut,wipe,fade,cut', 'transitions carry over; a morph becomes a crossfade, and the first clip cuts in');
  ok(clips[0].end === 10.99 && clips[1].end === 16 && clips[2].end === 21, 'the clip before stays on for the first loop of a transition, and stops at a cut');
  ok(clips[1].look !== steps[1].look && J(clips[1].look) === J(steps[1].look), 'clips get their own copies of the looks');
  Q.tlReplace({name: 'x', clips, lanes: [0, 2, 2, 2]});
  const at = t => { const r = Q.tlLaneAt(0, t); return [r.inc?.name, r.out?.name, r.k, r.ph]; };
  ok(at(0)[0] === 'petalVortex 0' && at(5)[3] === .25 && !at(5)[1], 'the first step plays through its loops');
  ok(at(8)[0] === 'flower 1' && at(8)[1] === 'petalVortex 0' && at(8)[2] === 0 && Math.abs(at(9.5)[2] - .5) < .01, 'the next comes in from it over its first loop');
  ok(at(10.995)[0] === 'flower 1' && !at(10.995)[1], 'a one-loop step ends fully in, and never goes back out');
  ok(at(11)[1] === 'flower 1' && at(16)[0] === 'flower 3' && !at(16)[1] && near(at(16)[3], 0) && at(21)[0] === 'shell 0' && !at(21)[1], 'and so on to the last');
  { Q.tlSeek(0); const p = Q.timelinePlan(30, 1); p.phaseAt(8*30); ok(p.total === 27*30 && Q.xfade?.kind === 'wipe' && Q.S.scene === 'flower', 'exporting it covers every loop of every step, transitions included'); Q.tlStop(); }
  const long = Q.stepsToClips(Array(70).fill(step('flower', 0, 4, 1, 'cut'))), hours = Q.stepsToClips(Array(3).fill(step('flower', 0, 60, 64, 'cut')));
  ok(long.clips.length === 60 && long.left === 10 && hours.clips.length === 1 && hours.left === 2 && hours.clips[0].end === 3600, 'steps past 60 clips or an hour are counted as left over');
  // saving
  Q.tlReplace(null);
  ok(Q.tlLibSave('Mine') === 'empty' && !Q.TL_LIB.length && !Q.tlUnsaved(), 'an empty timeline is not saved');
  ok(Q.tlAppend(lk('flower', 0, 4), 'data:image/png;base64,AA').ok && Q.tlAppend(lk('shell', 0, 3)).c.start === 8 && Q.TL.clips[1].end === 14, 'a look added goes after the last clip, two loops long');
  ok(Q.tlUnsaved() && Q.tlLibSave('  ') === 'noname' && Q.tlLibSave(' Opening  set ') === 'saved' && Q.TL.name === 'Opening set' && !Q.tlUnsaved(), 'Save keeps the timeline under a tidied name');
  ok(Q.TL.clips[0].still && !Q.TL_LIB[0].clips[0].still, 'saved copies leave the little pictures out');
  Q.TL.clips[0].end = 6; ok(Q.TL_LIB[0].clips[0].end === 8 && Q.tlUnsaved(), 'the saved copy is separate');
  ok(Q.tlLibSave('OPENING SET') === 'saved' && Q.TL_LIB.length === 1 && Q.TL_LIB[0].clips[0].end === 6, 'saving under the same name (any case) updates it');
  Q.TL.music = Q.cleanMusic({name: 'song.mp3', bpm: 124, first: .5, at: 2}); ok(Q.tlUnsaved() && Q.tlLibSave('OPENING SET') === 'saved' && !Q.tlUnsaved(), 'its music is saved with it');
  Q.tlReplace(null); ok(!Q.TL.clips.length && Q.TL.name === '', 'New empties the timeline');
  ok(!Q.TL.music.name && !Q.TL.music.bpm, 'New has no music');
  Q.tlReplace(Q.TL_LIB[0]); ok(Q.TL.clips.length === 2 && Q.TL.name === 'OPENING SET' && Q.TL.clips !== Q.TL_LIB[0].clips, 'Open puts a copy in its place');
  ok(Q.TL.music.bpm === 124 && Q.TL.music.at === 2 && Q.TL.music !== Q.TL_LIB[0].music, 'with its music');
  Q.AUDIO.file = {name: 'song.mp3'}; Q.tlReplace(Q.TL_LIB[0]); ok(Q.AUDIO.file && Q.TL.music.bpm === 124, 'the loaded track stays when it is the one');
  Q.tlReplace(null); ok(Q.TL.music.name === 'song.mp3', 'an empty timeline takes on the loaded track');
  Q.AUDIO.file = {name: 'other.mp3'}; Q.tlReplace(Q.TL_LIB[0]); ok(!Q.AUDIO.file && Q.TL.music.name === 'song.mp3', 'another track is let go');
  Q.saveTlLib(); { const R2 = mk(store); ok(R2.TL_LIB.length === 1 && !R2.tlUnsaved() && R2.TL.name === 'OPENING SET', 'the list and the open name come back after a reload'); }
  // sequence files
  const file = {app: 'gradient-forms', kind: 'sequence', v: 1, name: 'Show', steps};
  ok(/^Added "Show" \(4 clips\) to your saved timelines\. Open it from Timeline → Saved\.$/.test(Q.seqImport(file)) && Q.TL.name === 'OPENING SET', 'a sequence file joins the saved timelines and leaves the open one alone');
  ok(/^You already have "Show" saved\./.test(Q.seqImport(file)) && Q.TL_LIB.length === 2, 'the same file again adds nothing');
  let m = Q.tlLibMerge([{name: 'Show', steps: steps.slice(0, 2)}, {name: 'Show', steps: steps.slice(0, 2)}, {name: 'Nope', steps: []}, 'x', null]);
  ok(m.added === 1 && m.dup === 1 && Q.TL_LIB[2].name === 'Show (2)', 'a name already used by a different one gets a number, repeats and junk are skipped');
  ok(/no steps/.test(Q.seqImport({kind: 'sequence', name: 'x', steps: [{look: {layers: [{st: {scene: 'nothing'}}]}}]})) && /no steps/.test(Q.seqImport(null)), 'a file with nothing usable says so');
  { const F = mk({}); for(let k = 0; k < F.TL_LIB_MAX; k++) F.tlLibMerge([{name: 'S' + k, steps: [step('flower', 0, 4, 1 + k, 'cut')]}]); ok(F.TL_LIB.length === F.TL_LIB_MAX && /no room/.test(F.seqImport(file)), 'at the limit a file says there is no room'); }
  { const b = {blocked: true}, B = mk(b); ok(/blocking storage/.test(B.seqImport(file)) && B.TL_LIB.length === 1 && b.warned, 'blocked storage still works for the session, and says so'); }
  // the browser's own sequences, moved once
  const old = {'gradientForms.sequence.v1': J({name: 'Closer', steps}), 'gradientForms.savedSequences.v1': J({list: [{name: 'Closer', saved: 'then', steps}, {name: 'Other', steps: steps.slice(0, 1)}, {name: '', steps}, null]})}, was = {...old};
  { const s = {...old}, M = mk(s); M.seqMove();
    ok(M.TL_LIB.map(e => e.name).join() === 'Closer,Other' && M.TL.name === 'Closer' && M.TL.clips.length === 4 && !M.tlUnsaved() && M.SETTINGS.seqMoved === 1, 'on the first start saved sequences become saved timelines, and the one open becomes the timeline');
    ok(Object.keys(was).every(k => s[k] === was[k]), 'the sequences stored before are left as they were');
    M.tlReplace(null); M.seqMove(); ok(!M.TL.clips.length, 'it happens once'); }
  { const s = {'gradientForms.sequence.v1': J({name: '', steps}), 'gradientForms.timeline.v1': J({v: 2, clips: [clips[3]], lanes: [0, 2, 2, 2]})}, M = mk(s); M.seqMove();
    ok(M.TL.clips.length === 1 && M.TL_LIB.length === 1 && M.TL_LIB[0].name === 'My sequence', 'with a timeline already there, the open sequence is saved beside it instead'); }
  { const s = {...old, blocked: true}, M = mk(s); M.seqMove(); ok(!M.SETTINGS.seqMoved, 'if it could not be stored, it is tried again next time'); }
  ok(mk({'gradientForms.sequence.v1': '{bad', 'gradientForms.savedSequences.v1': '[1,2', 'gradientForms.savedTimelines.v1': '7'}).seqMove() === undefined, 'broken storage starts empty');
  // stage and timeline
  Q.tlReplace(null); Q.STAGE.slots = steps.map(s => ({name: s.name, trans: s.trans, dur: 1, look: s.look, still: 'data:image/png;base64,AA'}));
  ok(Q.stageToTl().n === 4 && Q.TL.clips.map(c => c.start).join() === '0,8,14,24' && Q.TL.clips.map(c => c.trans).join() === 'cut,wipe,fade,cut' && Q.TL.clips[0].still, 'Send to timeline adds the stage\'s looks, two loops each');
  ok(Q.stageToTl().n === 4 && Q.TL.clips.length === 8 && Q.TL.clips[4].start === 28 && Q.TL.clips[4].trans === 'cut', 'again, after what is there');
  const slots = Q.clipsToSlots();
  ok(slots.length === 8 && slots[1].trans === 'wipe' && near(slots[1].dur, 3) && slots[3].trans === 'cut' && J(slots[2].look) === J(steps[2].look), 'Load timeline makes a slot from each clip, with its transition and its time');
  // the pop-up
  const pop = fnSource('tlSavedPop');
  ok(/confirmDelete\(q\('save'\), go, 'Overwrite\?'\)/.test(pop) && /tlUnsaved\(\) \? confirmDelete\(btn, go, 'Drop unsaved clips\?'\)/.test(pop) && /'Delete\?'/.test(pop), 'overwriting, dropping unsaved clips and deleting ask first');
  ok(/value="\$\{esc\(TL\.name/.test(pop) && /\$\{esc\(e\.name\)\}<\/button>/.test(pop), 'names are escaped');
  ok(/timelines:TL_LIB, gradients:USER_PALS\}/.test(script) && !/\bSEQ\b|seqPlay/.test(script), 'the library file carries the saved timelines, and nothing of the old player is left');
  ok(/seqMove\(\);[^\n]*\nbuildPresetList\(\); buildPanel\(\)/.test(script), 'the move happens as the app starts, before the panel is built');
}

/* 18. short share links (async, so run after the synchronous checks) */
const linkTests = (async () => {
  section('share links');
  const asyncFn = name => { const i = script.indexOf('async function ' + name + '('); let d = 0; for (let k = script.indexOf('{', i); k < script.length; k++) { if (script[k] === '{') d++; else if (script[k] === '}' && --d === 0) return script.slice(i, k + 1) + '\n'; } return ''; };
  const mk = (compress) => {
    const c = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {},
      Blob, Response, TextEncoder, TextDecoder, atob, btoa, location: {hash: '', href: ''}, history: {replaceState(a, b, h) { c.location.hash = h; }}};
    if (compress) { c.CompressionStream = CompressionStream; c.DecompressionStream = DecompressionStream; }
    vm.createContext(c);
    vm.runInContext(script.slice(0, cut) + '\n' + morphKind + script.slice(script.indexOf('/* URL hash persistence'), script.indexOf('function saveHash(')) + asyncFn('loadHash') +
      ';globalThis.H = {encodeHash, decodeHash, linkObject, compactLook, expandLook, loadHash, stateFromEntry, motionFromSet, newLayer, BOTTOM, BANKS, USER, set(st, layers, a){ S = st; LAYERS = layers; ACTIVE = a; }, get S(){ return S; }, get LAYERS(){ return LAYERS; }, get ACTIVE(){ return ACTIVE; }};', c);
    return c;
  };
  const c = mk(true), H = c.H;
  const look = (id, i = 0) => { const st = H.stateFromEntry(H.BANKS[id][i], i); st.mo = H.motionFromSet(id, 0, false); st.aspect = .5625; st.res = 1; return st; };
  const key = st => JSON.stringify({s: st.scene, p: st.p, g: st.g, pal: st.pal, bg: st.bg, mo: st.mo, t: st.text, ar: st.aspect, r: st.res}, (k, v) => typeof v === 'number' ? Number(v.toPrecision(6)) : v);
  const single = async st => { H.set(st, [H.newLayer(st, H.BOTTOM)], 0); return H.encodeHash(H.linkObject()); };
  // unmodified preset
  let st = look('petalVortex', 2), h = await single(st);
  ok(h.length < 60, `an unmodified preset is a short link (${h.length} chars: #${h})`);
  ok(key(H.expandLook(await H.decodeHash(h))) === key(st), 'it opens as the same look');
  // a tweaked look with text, palette, background, motion and aspect
  st = look('textBloom', 1);
  st.p.twist = 1.234567; st.p.tsize = .8; st.text.str = 'HELLO\nWORLD'; st.text.font = 'Monoton';
  st.pal = Object.assign({}, st.pal, {mode: 1, space: 1, stops: ['#112233', '#ffcc00', '#00ffaa']}); st.bg = {mode: 2, c0: '#000000', c1: '#000000', shift: 0, cycles: 1};
  st.mo = H.motionFromSet('textBloom', 3, true); st.aspect = 1; st.res = 0; st.g.seed = 42;
  h = await single(st);
  { const got = JSON.parse(key(H.expandLook(await H.decodeHash(h)))), want = JSON.parse(key(st));
    const bad = Object.keys(want).filter(k => JSON.stringify(got[k]) !== JSON.stringify(want[k]));
    ok(!bad.length, `a tweaked look round-trips exactly (${h.length} chars)${bad.length ? ': differs in ' + bad.map(k => k + ' got ' + JSON.stringify(got[k]).slice(0, 160) + ' want ' + JSON.stringify(want[k]).slice(0, 160)).join('; ') : ''}`); }
  const legacy = btoa(unescape(encodeURIComponent(JSON.stringify(st))));
  ok(h.length < legacy.length * .4, `much shorter than the old format (${h.length} vs ${legacy.length})`);
  H.set(st,[H.newLayer(st,{...H.BOTTOM,turn:90,flipY:1})],0);
  c.location.hash='#'+await H.encodeHash(H.linkObject());
  H.set(null,[],0);
  ok(await H.loadHash() && H.LAYERS[0].turn===90 && H.LAYERS[0].flipY===1 && H.LAYERS[0].flipX===0, 'a single rotated layer keeps its orientation through a link');
  // layered scene through loadHash
  const a = look('streakTunnel'), b = look('textGlitch', 1); b.bg.mode = 2; b.text.str = 'RAVE';
  H.set(b, [H.newLayer(a, H.BOTTOM), H.newLayer(b, {blend: 11, key: 0, scale: 1.3, rate: 2, lock: true})], 1);
  h = await H.encodeHash(H.linkObject());
  c.location.hash = '#' + h; H.set(null, [], 0);
  ok(await H.loadHash() && H.LAYERS.length === 2 && H.ACTIVE === 1, `a layered link opens both layers (${h.length} chars)`);
  ok(H.LAYERS[1].blend === 11 && H.LAYERS[1].scale === 1.3 && H.LAYERS[1].rate === 2 && H.LAYERS[0].blend === 0, 'layer blend, scale and rate survive');
  ok(H.LAYERS[1].lock === true && H.LAYERS[0].lock === false, 'a layer\'s lock survives the link; an unlocked layer stays unlocked');
  ok(key(H.LAYERS[1].st) === key(b) && key(H.LAYERS[0].st) === key(a), 'each layer\'s look survives');
  // a look based on your own preset is self-contained
  H.USER.flower = [{name: 'Mine', p: {petals: 9, petalLen: .9}, g: {}, bg: {}, pal: {mode: 1, stops: ['#ff0000', '#0000ff']}}];
  st = H.stateFromEntry(Object.assign({scene: 'flower', user: true}, H.USER.flower[0]), H.BANKS.flower.length); st.mo = H.motionFromSet('flower', 0, false); st.aspect = .5625; st.res = 1;
  const o = H.compactLook(st);
  ok(o.b === -1 && o.p.petals === 9, 'a look from your own preset is stored relative to a built-in one');
  delete H.USER.flower;
  const back = H.expandLook(JSON.parse(JSON.stringify(o)));
  ok(back.p.petals === 9 && back.pal.stops[1] === '#0000ff' && back.bank === 0, 'and opens in a browser that doesn\'t have that preset');
  // links from before
  c.location.hash = '#' + legacy; H.set(null, [], 0);
  ok(await H.loadHash() && H.S.scene === 'textBloom' && H.S.p.twist === 1.234567 && H.S.text.font === 'Monoton', 'an old-format link still opens');
  // no CompressionStream: plain JSON links
  const c2 = mk(false); c2.H.set(look('bands'), [c2.H.newLayer(look('bands'), c2.H.BOTTOM)], 0);
  const h2 = await c2.H.encodeHash(c2.H.linkObject());
  ok(h2.startsWith('j1.') && c2.H.expandLook(await c2.H.decodeHash(h2)).scene === 'bands', 'without compression support links fall back to plain JSON');

  // short links: the full link goes to is.gd, which answers with a short one
  section('short links');
  const c3 = mk(true);
  vm.runInContext(script.slice(script.indexOf('/* Short links'), script.indexOf('/* undo / redo')) +
    ';Object.assign(H, {shareUrl, withoutPictures, shortenUrl, shortLinkForNow, SHARE_HOME, SHORT_MAX, shortCache});', c3);
  const K = c3.H, home = K.SHARE_HOME;
  const at = (href) => { const u = new URL(href); return {protocol: u.protocol, hostname: u.hostname, origin: u.origin, pathname: u.pathname, search: u.search}; };
  ok(home === 'https://geoff-maddock.github.io/gradient-forms/', 'links point at the public site');
  ok(K.shareUrl('z1.x', at('https://geoff-maddock.github.io/gradient-forms/'), false) === home + '#z1.x' &&
     K.shareUrl('z1.x', at('https://example.org/gf/?v=2'), false) === 'https://example.org/gf/?v=2#z1.x', 'a page on a public address links to itself');
  ok(['file:///Users/me/gradient-forms/dist/index.html', 'http://localhost:8080/', 'http://127.0.0.1:5500/dist/', 'http://gf.localhost/'].every(h => K.shareUrl('a', at(h), false) === home + '#a') &&
     K.shareUrl('a', at('https://abc.claudeusercontent.com/x'), true) === home + '#a', 'a copy opened from a file, localhost or the claude.ai viewer links to the public site');
  // a fake is.gd that remembers what it was asked
  let calls = [];
  const isgd = (answer) => async (url, opt) => { calls.push({url, opt}); if (answer instanceof Error) throw answer; return {json: async () => answer}; };
  const sent = async () => { const u = new URL(calls[calls.length - 1].url); ok(u.origin === 'https://is.gd' && u.pathname === '/create.php' && u.searchParams.get('format') === 'json', 'asks is.gd for a JSON answer'); return u.searchParams.get('url'); };
  const opens = async long => { ok(long.startsWith(home + '#'), 'the long link points at the public site'); return K.expandLook(await K.decodeHash(long.slice(long.indexOf('#') + 1))); };
  // one visualizer with edits
  st = look('petalVortex', 2); st.p.petals = 11; st.pal = Object.assign({}, st.pal, {stops: ['#ff3366', '#22ccff', '#ffee00']});
  K.set(st, [K.newLayer(st, K.BOTTOM)], 0); calls = [];
  let r = await K.shortLinkForNow(isgd({shorturl: 'https://is.gd/Ab3_x9'}));
  ok(r.url === 'https://is.gd/Ab3_x9' && r.note === '', 'Copy short link gives the is.gd link');
  ok(calls.length === 1 && calls[0].opt.credentials === 'omit' && calls[0].opt.referrerPolicy === 'no-referrer', 'one request, sending no cookies and no referrer');
  ok(key(await opens(await sent())) === key(st), 'the short link opens the same look, every setting included');
  ok(c3.location.hash.length > 3 && key(K.expandLook(await K.decodeHash(c3.location.hash.slice(1)))) === key(st), 'the address bar holds the look too');
  // again: no second request
  r = await K.shortLinkForNow(isgd({shorturl: 'https://is.gd/other'}));
  ok(r.url === 'https://is.gd/Ab3_x9' && calls.length === 1, 'the same look again reuses its short link');
  // layers
  const L3 = [look('petalVortex', 1), look('chains', 0), look('bands', 2)];
  L3[1].p = Object.assign({}, L3[1].p); L3[2].pal = Object.assign({}, L3[2].pal, {stops: ['#000000', '#ffffff']});
  K.set(L3[0], L3.map((s2, i) => K.newLayer(s2, Object.assign({}, K.BOTTOM, {blend: i ? 3 : 0, opacity: i ? .6 : 1}))), 1); calls = [];
  r = await K.shortLinkForNow(isgd({shorturl: 'https://is.gd/lay3rs'}));
  const lo = await K.decodeHash((await sent()).split('#')[1]);
  ok(r.url === 'https://is.gd/lay3rs' && Array.isArray(lo.L) && lo.L.length === 3 && lo.a === 1 && lo.L[1].opacity === .6 && lo.L[1].blend === 3, 'a layered look keeps every layer, its blend and opacity, and the selected layer');
  ok(lo.L.every((l, i) => key(K.expandLook(l.st)) === key(L3[i])), 'and every layer\'s settings');
  // pictures stay out of short links
  const pic = look('pictureDust'); pic.img = 'data:image/png;base64,iVBORw0KGgo=';
  K.set(pic, [K.newLayer(pic, K.BOTTOM)], 0); calls = [];
  r = await K.shortLinkForNow(isgd({shorturl: 'https://is.gd/nopic1'}));
  const po = await K.decodeHash((await sent()).split('#')[1]);
  ok(r.url === 'https://is.gd/nopic1' && r.note === 'without your picture' && po.s === 'pictureDust' && po.i === undefined, 'your picture never goes to is.gd, and you\'re told it was left out');
  ok((await K.decodeHash(c3.location.hash.slice(1))).i === pic.img, 'the address bar link still carries it');
  ok(K.withoutPictures({s: 'bands'}) === null && K.withoutPictures({L: [{st: {s: 'bands'}}]}) === null, 'looks without pictures are sent as they are');
  const lp = {a: 0, L: [{st: {s: 'a', i: 'x'}}, {st: {s: 'b'}}]}, lb = K.withoutPictures(lp);
  ok(lb.L[0].st.i === undefined && lb.L[1].st.s === 'b' && lp.L[0].st.i === 'x', 'pictures are dropped from every layer, leaving the look itself alone');
  // when is.gd can't help, the full link
  st = look('bands', 1); st.p = Object.assign({}, st.p); st.g = Object.assign({}, st.g, {zoom: 1.37});
  const fallback = async (answer, why) => { K.set(st, [K.newLayer(st, K.BOTTOM)], 0); K.shortCache.clear(); calls = []; const q = await K.shortLinkForNow(isgd(answer)); ok(q.url.startsWith(home + '#') && key(K.expandLook(await K.decodeHash(q.url.split('#')[1]))) === key(st) && /full link/.test(q.note), why); };
  await fallback(new Error('offline'), 'offline: you get the full link');
  await fallback({errorcode: 1, errormessage: 'rate limit'}, 'an is.gd error: the full link');
  await fallback({shorturl: 'javascript:alert(1)'}, 'an answer that isn\'t an is.gd link is never copied');
  await fallback({shorturl: 'https://is.gd.evil.example/x'}, 'nor one on a look-alike address');
  await fallback(null, 'nor an empty answer');
  calls = [];
  let threw = ''; try { await K.shortenUrl(home + '#' + 'x'.repeat(K.SHORT_MAX), isgd({shorturl: 'https://is.gd/x'})); } catch (e) { threw = e.message; }
  ok(threw === 'too long to shorten' && calls.length === 0, 'a link past is.gd\'s 5000 characters isn\'t sent');
  // the menu
  ok(/id="shortShare"[^>]*>Copy short link<\/button>/.test(script) && /#shortShare'\)\.onclick = \(\)=>\{ flash\('#shortShare', 'Shortening…', 8000\); copyLater\(shortLinkForNow\(\), '#shortShare'\); \}/.test(script), 'the ⋯ menu has Copy short link');
  ok(/new ClipboardItem\(\{'text\/plain': p\.then/.test(fnSource('copyLater')) && /writeText\(r\.url\)/.test(fnSource('copyLater')), 'it starts the clipboard write during the click (Safari), falling back to copying when the link arrives');
  ok(/return shareUrl\(h\);/.test(asyncFn('linkForNow')), 'Copy look link also points at the public site from the viewer or a file');
})();

/* 23. crossfade between visualizers: wiring */
section('crossfade');
{
  const xf = script.slice(script.indexOf('const XF_FS'), script.indexOf('let xfProg'));
  ok(['uKind == 1', 'uKind == 2', 'uKind == 3', 'uKind == 4'].every(k => xf.includes(k)), 'the transition shader has wipe, luma, iris and dip');
  ok(/if\(xfade\) drawXfade\(ph, now\);\s*\/\/[^\n]*\n\s*else drawStack\(ph, now\);/.test(fnSource('drawTlBase')) && /drawTlBase\(ph, now\);/.test(fnSource('draw')) && /xfScenes\(\)/.test(fnSource('draw')), 'draw() blends two looks while a transition runs, waiting for both looks\' shaders');
  ok(/sc !== S\.scene/.test(fnSource('selectVisualizer')) && /startXfade\(from, SETTINGS\.xfKind/.test(fnSource('selectVisualizer')), 'with Morph on, picking another visualizer crossfades');
  ok(/startXfade\(from, SETTINGS\.xfKind/.test(fnSource('loadScene')), 'so does loading a starter scene');
  ok(/stepXfade\(now\)/.test(fnSource('tick')) && /morph \|\| xfade/.test(fnSource('tick')), 'the render loop times the transition and keeps drawing while it runs');
  ok(/cancelXfade\(\)/.test(fnSource('startExport')), 'exports drop a live transition (timeline exports drive their own)');
  ok(/forgetXfade\(\)/.test(fnSource('forgetGLResources')), 'a restored graphics context rebuilds the transition buffers');
  ok(/id="xfKind"/.test(fnSource('buildTransitionsSection')), 'the Transitions section picks the transition (Between visualizers)');
}

/* 55. mode settings as buttons */
section('mode settings');
{
  const c = {console, I: 'int', B: 'bool'};
  vm.createContext(c);
  vm.runInContext(fnSource('modeOptions') + ';globalThis.modeOptions = modeOptions;', c);
  const all = [...Object.values(R.SCENES).flatMap(sc => sc.params), ...R.GLOBAL];
  const modes = all.filter(d => c.modeOptions(d));
  ok(modes.length >= 19, `${modes.length} settings are choices of modes`);
  const sh = c.modeOptions(R.SCENES.gradField.params.find(d => d[0] === 'shape'));
  ok(sh && sh.name === 'Shape' && sh.opts.join() === 'linear,radial,angular,diamond,noise,mesh,aurora', 'Gradient field Shape: seven named modes');
  const inv = c.modeOptions(R.GLOBAL.find(d => d[0] === 'invert'));
  ok(inv && inv.opts.join() === 'off,all,left,right', 'the global Invert setting is a mode choice too');
  const surf = all.find(d => /^Surface:/.test(d[1]));
  ok(surf && !c.modeOptions(surf), 'a continuous setting that blends between named shapes (Surface) stays a slider');
  ok(!c.modeOptions(['kickJag', 'Beat: spike burst', 0, 1.5, .01, 0]) && !c.modeOptions(['x', 'Rings: inner radius', 0, 1, .01, 0]), 'a colon in an ordinary label doesn\'t make it a mode');
  ok(!c.modeOptions(['x', 'Mode: a · b · c', 0, 1, 1, 0, 'int']), 'the names must match the number of values');
  ok(modes.every(d => d[5] >= d[2] && d[5] <= d[3]), 'every mode setting\'s default is one of its modes');
  ok(/if\(mo\) return modeRow\(def, obj, onChange, mo\)/.test(fnSource('sliderRow')), 'sliderRow hands mode settings to modeRow');
  const mr = fnSource('modeRow');
  ok(/opts\.length <= 5/.test(mr) && /<select/.test(mr) && /role="group"/.test(mr) && /aria-pressed/.test(mr), 'short lists are buttons (a labelled group, pressed state), long ones a menu');
  ok(/sliderReg\.push\(\{obj, id, set, row, def\}\)/.test(mr) && /if\(r\.set\) r\.set\(v\)/.test(fnSource('showSlider')) && /showSlider\(r, /.test(fnSource('refreshSliders')), 'morphs, motion and MIDI keep the buttons in step');
  ok(/obj\[id\] = min \+ k/.test(mr), 'the value stays a whole number, so presets, links and motion are unchanged');
  ok(/ondblclick/.test(mr), 'double-click the label to reset it');
  ok(/r\.row === row/.test(fnSource('targetOf')) && /reg\.def\) return \{t: 'slider'.*step: 1/.test(fnSource('targetOf')), 'MIDI learn maps a mode row to a knob that steps through the modes');
}

/* sets of forms and effects (06c-sets.js) */
section('sets');
{
  const was = R.SETTINGS.sets, themed = R.SETS.filter(s => !R.isStartSet(s)), use = l => { R.SETTINGS.sets = l; };
  for (const s of R.SETS) ok(s.ids.length && new Set(s.ids).size === s.ids.length && s.ids.every(id => R.SCENES[id] && R.isFx(id) === (s.kind === 'fx')), `${s.name}: holds only ${s.kind === 'fx' ? 'effects' : 'forms'} that exist, once each`);
  for (const id of R.VIS_ORDER) ok(themed.filter(s => s.ids.includes(id)).length === 1, `${id}: in exactly one themed set (add it to SETS in 06c-sets.js)`);
  ok(was.join() === R.SETS_START.join(), 'a new browser starts with the two Essentials sets');
  use(R.SETS_START.slice());
  const start = R.SCENE_DEFS.filter(R.sceneOffered).length;
  ok(R.offeredForms().length <= 24 && start >= 15 && start < 60, `it opens on a short list (${R.offeredForms().length} forms, ${start} starter scenes)`);
  ok(R.offered('fxKaleido') && !R.offered('fxGlitter') && !R.offered('guardian'), 'what is in no set that is on is not offered');
  ok(R.layerAddMatches('').every(h => R.offered(h.vis)), 'Add a layer lists only the sets that are on');
  const g = R.layerAddMatches('guardian'); ok(g.some(h => h.vis === 'guardian' && h.off), 'a search finds a form in a set that is off, and marks it');
  const mix = R.layerAddMatches('t'), k = mix.findIndex(h => h.off); ok(k > 0 && mix.slice(k).every(h => h.off), 'those come after everything that is on');
  use(['essentials', 'shapes']);
  const L = R.offeredSets(); ok(L.map(s => s.id).join() === 'essentials,shapes' && L[1].ids.includes('flower') && !L[0].ids.includes('flower'), 'a form in two sets that are on is listed once, under its themed set');
  use(R.SETS.map(s => s.id));
  const all = R.offeredForms(); ok(all.length === R.PICK_ORDER().length && new Set(all).size === all.length && R.SCENE_DEFS.every(R.sceneOffered), 'everything on lists every form once and every starter scene');
  use(['machines']);
  ok(R.stepForm('mecha', 1) === 'mechkit' && R.stepForm('mecha', -1) === 'guardian' && R.stepForm('flower', 1) === 'mecha' && R.stepForm('flower', -1) === 'guardian', 'the arrow keys go round the listed forms, and come in from one that is not listed');
  const defs = [{layers: [{vis: 'mecha'}, {vis: 'gradField'}, {vis: 'fxDust'}]}, {layers: [{vis: 'mecha'}, {vis: 'flower'}]}, {layers: [{vis: 'flower'}]}];
  const G = [{name: 'Favourites', kind: 'fav', items: [1]}, {name: 'A', kind: 'starter', items: [0, 1, 2]}, {name: 'B', kind: 'starter', items: [1]}, {name: 'Mine', kind: 'user', items: []}];
  ok(JSON.stringify(R.offeredScenes(G, defs, 2).map(g => [g.name, g.items])) === '[["Favourites",[1]],["A",[0,2]],["Mine",[]]]', 'starter scenes follow their forms; favourites, your groups and the open scene stay');
  ok(R.cleanSets(undefined).join() === R.SETS_START.join() && R.cleanSets(['nope', 'type', 'type']).join() === 'type' && R.cleanSets(['fxBend']).join() === 'essentials,fxBend' && R.cleanSets([]).join() === 'essentials', 'a damaged list is repaired, and there is always a set of forms');
  use(was);
}

/* sorting by the day things were added (06d-added.js) */
section('sort by date');
{
  const D = vm.runInContext('({ADDED, ADDED_ON, sceneAdded, groupByDay, dayName})', ctx);
  const missing = R.VIS_ORDER.filter(id => !D.ADDED_ON.has(id)).concat(R.SCENE_DEFS.map(d => d.name).filter(n => !D.ADDED_ON.has('scene ' + n)));
  ok(!missing.length, `every form, effect and starter scene has the day it was added (put these in ADDED in 06d-added.js: ${missing.join(', ')})`);
  const days = D.ADDED.map(a => a[0]), names = D.ADDED.flatMap(a => [...a[1], ...a[2].map(n => 'scene ' + n)]);
  ok(days.every((d, i) => /^\d{4}-\d\d-\d\d$/.test(d) && (!i || days[i - 1] < d)), 'the days are in order, once each');
  ok(new Set(names).size === names.length, 'nothing is listed twice');
  const when = x => x, at = (day, n) => ({day, n}), it = [at('2026-12-02', 2), at('', 0), at('2026-12-01', 1), at('2026-12-02', 3), at('9999', Infinity), at('9999', Infinity)];
  const run = sort => D.groupByDay(it, when, sort).map(g => [g.name, ...g.items.map(x => it.indexOf(x))].join());
  const [d1, d2] = ['2026-12-01', '2026-12-02'].map(D.dayName);
  ok(run('new').join('|') === `Just added,5,4|${d2},3,0|${d1},2|Date not known,1`, 'newest first: ' + run('new').join('|'));
  ok(run('old').join('|') === `${d1},2|${d2},0,3|Just added,4,5|Date not known,1`, 'oldest first: ' + run('old').join('|'));
  const mine = {user: true, name: 'Portal', added: new Date(2026, 11, 3, 9).toISOString()};
  ok(D.sceneAdded(mine).day === '2026-12-03' && ['nonsense', undefined, 5].every(added => D.sceneAdded({user: true, name: 'Mirror press', added}).day === ''), 'your scenes go by the time you saved them, not by a starter of the same name');
  const was = R.SETTINGS.sets; R.SETTINGS.sets = R.SETS.map(s => s.id);
  const plain = R.offeredForms(); R.SETTINGS.browseSort = 'new'; const newest = R.offeredForms(); R.SETTINGS.browseSort = 'junk'; const junk = R.offeredForms(); delete R.SETTINGS.browseSort; R.SETTINGS.sets = was;
  ok(newest.slice().sort().join() === plain.slice().sort().join() && newest.indexOf('guardian') < newest.indexOf('mecha') && newest.indexOf('mecha') < newest.indexOf('flower'), 'the forms list, the arrow keys and Overview go by date, with the same forms');
  ok(junk.join() === plain.join(), 'a damaged choice lists by set');
}

/* 56. visualizer list: groups, search, thumbnails */
section('visualizer list');
{
  const order = R.PICK_ORDER(), gids = R.VIS_GROUPS.map(g => g[0]);
  ok(order.length === R.VIS_ORDER.filter(v => !R.isFx(v)).length && new Set(order).size === order.length, 'the list holds every visualizer once, and no effects');
  ok(order.every(v => gids.includes(R.groupOf(v))), 'every visualizer is in one of the groups');
  const gi = order.map(v => gids.indexOf(R.groupOf(v)));
  ok(gi.every((g, i) => !i || g >= gi[i - 1]), 'the list (and the arrow keys and Overview) go group by group');
  ok(['cutup', 'sigil', 'glyphSynth'].every(v => R.groupOf(v) === 'graphic') && R.groupOf('gradField') === 'layer', 'collage, sigil and glyphs are Graphic & glyph; Gradient field is a layer tool');
  ok(R.groupOf('textRing') === 'text' && R.groupOf('wordWarp') === 'text' && R.groupOf('flower') === 'forms' && R.groupOf('tiles') === 'patterns', 'text, 3D and 2D scenes fall into Text, 3D forms and 2D patterns');
  ok(gids.every(g => order.some(v => R.groupOf(v) === g)), 'no group is empty');
  const m = R.visMatch, names = ['Thorns', 'Bloom', 'Daisy field'];
  ok(m('', 'Flower', names).preset === -1 && m('  ', 'Flower', names).preset === -1, 'an empty search matches everything');
  ok(m('FLOW', 'Flower', names).preset === -1, 'the name matches, ignoring case');
  ok(m('daisy', 'Flower', names).preset === 2, 'a preset name matches, and says which preset to open');
  ok(m('flower bloom', 'Flower', names).preset === 1, 'words can span the visualizer and preset names');
  ok(m('tulip', 'Flower', names) === null && m('bloom thorns', 'Flower', names) === null, 'no match when a word is missing (every word must match one name)');
  const bl = fnSource('buildPresetList');
  ok(/visMatch\(visQuery/.test(bl) && /hdr\(head\)/.test(bl) && /selectVisualizer\(sc, pi\)/.test(bl), 'the list filters by the search, heads each group, and opens a matched preset');
  ok(/esc\(names\[m\.preset\]\)/.test(bl) && /esc\(SCENES\[sc\]\.name\)/.test(bl), 'names are escaped (your own presets can be called anything)');
  ok(/class="thumb"/.test(bl) && /No visualizer, preset or scene matches/.test(bl), 'each entry has a thumbnail, and an empty search says so');
  ok(/id="visSearch"/.test(html) && /e\.key === '\/'/.test(script) && /K\('\/'\)/.test(script), 'a search box, focused with /, listed in the shortcuts');
  const tk = fnSource('tick');
  ok(tk.indexOf('thumbStep(now)') >= 0 && tk.indexOf('thumbStep(now)') < tk.indexOf('frameSig()'), 'thumbnails render before the frame, which is then drawn over them');
  const ts = fnSource('thumbStep');
  ok(/recording \|\| liveOn \|\| overviewOn/.test(ts) && /pscExt && !Object\.keys\(progPending\)\.length/.test(ts) && /VIEW = null/.test(fnSource('renderThumb')), 'thumbnails wait while exporting, live or in Overview, compile one shader at a time without stalling, and restore the view');
  ok(/storeThumb\(t\.scene/.test(fnSource('drawOverview')), 'Overview tiles fill the thumbnail cache too');
}

/* 58. layer list */
section('layer list');
{
  const c = {console};
  vm.createContext(c);
  vm.runInContext(fnSource('dropIndex') + ';globalThis.dropIndex = dropIndex;', c);
  // three layers shown top to bottom as 2, 1, 0
  ok(c.dropIndex(0, 0, 3) === 2 && c.dropIndex(3, 2, 3) === 0, 'dragging the bottom layer to the top, and the top one to the bottom');
  ok(c.dropIndex(2, 0, 3) === 0 && c.dropIndex(3, 0, 3) === 0 && c.dropIndex(0, 2, 3) === 2 && c.dropIndex(1, 2, 3) === 2, 'dropping a layer next to itself leaves it where it is');
  ok(c.dropIndex(1, 0, 3) === 1 && c.dropIndex(2, 2, 3) === 1, 'one step up or down');
  const bl = fnSource('buildLayersSection');
  ok(/class="lthumb/.test(bl) && /l\._thumb/.test(bl) && /layerDragStart\(e, i/.test(bl), 'each row has a thumbnail, which is the drag handle');
  ok(/data-a="up"/.test(bl) && /data-a="dn"/.test(bl), '↑ ↓ stay for keyboards');
  ok(/data-a="solo"/.test(bl) && /aria-pressed/.test(bl) && /performance\.now\(\) - h\.t > 350/.test(bl) && /e\.detail === 0/.test(bl), 'Solo toggles on a click, peeks while held, and works from the keyboard');
  ok(/class="lop"/.test(bl) && /LAYERS\[i\]\.opacity = \+op\.value; refreshSliders\(\)/.test(bl) && /sliderReg\.push\(\{obj: LAYERS\[i\], id: 'opacity'/.test(bl), 'opacity sits in the row and stays in step with the settings slider');
  ok(/\(!over && soloLayers\(\)\) \|\| LAYERS\.filter/.test(fnSource('drawStack')) && /soloLayers\(\) \|\|/.test(fnSource('scenesInUse')), 'Solo changes what the stack draws');
  const sl = fnSource('soloLayers');
  ok(/recording\) return null/.test(sl), 'exports always render the whole stack, soloed or not');
  ok(/isFx\(SOLO\.st\.scene\) \? LAYERS\.slice\(0, i \+ 1\)/.test(sl), 'a soloed effect shows over the layers below it');
  ok(/if\(SOLO && !list\.includes\(SOLO\)\) SOLO = null/.test(fnSource('setLayers')), 'Solo ends when its layer is removed');
  const mt = fnSource('moveLayerTo');
  ok(/LAYERS\.splice\(i, 1\)/.test(mt) && /LAYERS\.indexOf\(act\)/.test(mt), 'reordering keeps the selected layer selected');
  const lt = fnSource('layerThumbStep');
  ok(/isFx\(l\.st\.scene\)\) continue/.test(lt) && /linkedPal\(l\)/.test(lt) && /hide\(l, '_thumbKey', key\)/.test(lt) && /const hide = \(o, k, v\) => Object\.defineProperty\(o, k, \{value: v, writable: true, configurable: true\}\);/.test(script), 'layer thumbnails show linked colours, skip effects, and are never saved');
  ok(/layerThumbStep\(\)/.test(fnSource('thumbStep')), 'layer thumbnails come before the list\'s');
}

/* 57. panel header */
section('panel header');
{
  const bp = fnSource('buildPanel'), hd = bp.slice(0, bp.indexOf('buildTabBar()'));
  ok(/id="undo" class="icon" aria-label="Undo"/.test(hd) && /id="redo" class="icon" aria-label="Redo"/.test(hd), 'Undo and Redo are small labelled icon buttons');
  ok(/class="split"><button id="rnd"/.test(hd) && /id="rndMore" class="arrow" aria-haspopup/.test(hd), 'Randomise is a split button with an options arrow');
  const pop = hd.slice(hd.indexOf('id="rndPop"'));
  ok(/rp\.appendChild\(keepRow\)/.test(hd) && /id="rndPal"/.test(hd) && /sliderRow\(\['variation'/.test(hd), 'the Keeps toggles, Variation and Random palette live in the Randomise pop-up');
  const menu = hd.slice(hd.indexOf('id="moreMenu"'), hd.indexOf('</div>`', hd.indexOf('id="moreMenu"')));
  ok(['reset', 'share', 'shortShare', 'collapse'].every(id => menu.includes(`role="menuitem" id="${id}"`)), 'Reset, both copy links and Collapse all are in the ⋯ menu');
  const bar = hd.slice(hd.indexOf('class="sec headBar"'), hd.indexOf('id="rndPop"'));
  ok((bar.match(/<button/g) || []).length === 5, 'the header bar is down to five buttons (was eight plus a row of toggles)');
  ok(/syncHeadPop\(\)/.test(hd) && /let headPop = null/.test(script), 'an open pop-up stays open when a Keeps toggle rebuilds the panel');
  ok(/aria-expanded/.test(fnSource('syncHeadPop')) && /\.focus\(\)/.test(fnSource('setHeadPop')), 'pop-ups report their state and move focus in and back out');
  ok(/e\.key === 'Escape' && headPop/.test(script) && /closest\('\.pop, #rndMore, #more'\)/.test(script), 'Escape or a click elsewhere closes them');
  ok(/getElementById\('collapse'\)/.test(fnSource('syncCollapseBtn')) && /getElementById\('undo'\)/.test(fnSource('syncUndoBtns')) && /flash\('#rnd'/.test(script), 'existing helpers still find their buttons');
}

/* 54. panel tabs */
section('panel tabs');
{
  const c = {console, SETTINGS: {}, saveSettings(){}, LAYERS: [{}, {}], liveOn: false, outWin: null, midiState: 'off', STAGE: {slots: []}, stageMode: false};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const PANEL_TABS'), script.indexOf('function setTab')) + fnSource('tabBadge') + ';globalThis.T = {PANEL_TABS, tabOf, curTab, tabBadge};', c);
  const T = c.T;
  ok(T.PANEL_TABS.map(t => t[1]).join() === 'Look,Layers,Live,Flyer', 'four tabs: Look, Layers, Live, Flyer');
  ok(T.tabOf('Stage') === 'live', 'the Stage section is on the Live tab');
  ok(T.tabOf('Flyer') === 'flyer' && T.tabOf('Show details') === 'flyer' && T.tabOf('Images') === 'flyer', 'Flyer, Show details and Images go to the Flyer tab');
  ok(T.tabOf('Layers') === 'layers' && T.tabOf('Live') === 'live' && T.tabOf('Transitions') === 'live', 'Layers, Live and Transitions each go to their tab');
  ok(['Presets', 'Motion', 'Form & motion', 'Colour', 'Background', 'Timing & output', 'Library', 'Text'].every(t => T.tabOf(t) === 'look'), 'everything about the look itself goes to Look');
  ok(T.curTab() === 'look', 'Look is the default tab');
  c.SETTINGS.tab = 'live'; ok(T.curTab() === 'live', 'the open tab is remembered in settings');
  c.SETTINGS.tab = 'sequence'; ok(T.curTab() === 'look', 'a remembered tab that is gone falls back to Look');
  c.SETTINGS.tab = 'stage'; ok(T.curTab() === 'live', 'a remembered Stage tab opens Live, where the stage now is'); c.SETTINGS.tab = undefined;
  ok(T.tabBadge('layers') === '2' && T.tabBadge('live') === '', 'the Layers tab shows the layer count');
  c.SETTINGS.morph = true; ok(T.tabBadge('live') === '●', 'the Live tab shows a dot while something there is on (Morph, clean output, the output window, MIDI)');
  c.STAGE.slots = [1, 2, 3, 4]; ok(T.tabBadge('live') === '4 ●', 'the Live tab shows the stage\'s slot count beside the dot');
  c.SETTINGS.morph = false; ok(T.tabBadge('live') === '4', 'just the count when nothing is on');
  c.stageMode = true; c.STAGE.slots = []; ok(T.tabBadge('live') === '●', 'stage mode lights the dot');
  c.LAYERS = [{}]; ok(T.tabBadge('layers') === '', 'no badge with one layer');
  const sec = fnSource('section');
  ok(/d\.dataset\.tab = tabOf\(title\); d\.hidden = d\.dataset\.tab !== curTab\(\)/.test(sec), 'each section is tagged with its tab and hidden when another tab is shown');
  ok(/buildTabBar\(\);\n\n  buildFlyerSection\(\);\n  buildLayersSection\(\)/.test(fnSource('buildPanel')), 'the tab bar sits under the header, above the sections');
  ok(/details:not\(\[hidden\]\)/.test(fnSource('collapseAll')) && /details:not\(\[hidden\]\)/.test(fnSource('syncCollapseBtn')), 'Collapse all works on the current tab');
  ok(/role="tab"/.test(fnSource('buildTabBar')) && /ArrowRight/.test(fnSource('buildTabBar')) && /aria-selected/.test(fnSource('setTab')), 'tabs are a proper tab list: roles, selection state, arrow keys');
  ok(/id="morphTog"/.test(fnSource('buildTransitionsSection')) && !/id="morphTog"/.test(fnSource('buildBankSection')) && /setTab\('live'\)/.test(fnSource('buildBankSection')), 'the morph controls moved to Transitions (Live tab); Presets links to them');
  ok(/buildTransitionsSection\(\)/.test(fnSource('buildPanel').split("sc.kind === 'fx'")[1]), 'effect-layer panels keep the Live tab complete');
}

/* essentials first (12h-simple.js) */
section('all controls');
{
  const cls = new Set(), el = {classList: {toggle: (k, on) => on ? cls.add(k) : cls.delete(k)}}, c = {};
  vm.createContext(c); vm.runInContext(script.match(/const adv = .*/)[0] + ';globalThis.adv = adv;', c);
  c.adv(el, 0); ok(cls.has('adv'), 'an advanced control is marked');
  c.adv(el, {id: 1}); ok(!cls.has('adv'), 'and is not once the look uses it');
  ok(c.adv(null) === null, 'a control that is not there is left alone');
  const css = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8');
  ok(/body:not\(\.allControls\) \.adv\{display:none!important\}/.test(css), 'marked controls are hidden until All controls is on');
  ok(/setAllControls\(true\)/.test(fnSource('guideDestination')), 'a guide that needs a hidden control turns them on');
  ok(/buildMoreControls\(\)/.test(fnSource('buildPanel').split("sc.kind === 'fx'")[1]) && /setAllControls\(true\)/.test(fnSource('buildMoreControls')), 'the panel says where the rest is');
  for(const id of ['workspace', 'pinFrame', 'compareFrame', 'reference', 'helpBtn', 'quickKeys', 'libPaste', 'json'])
    ok(!new RegExp(`id="${id}"|studioEl\\('${id}'\\)|getElementById\\('${id}'\\)|querySelector\\('#${id}'\\)`).test(html), `nothing looks for ${id}, which is gone`);
}

/* 53. effect layers */
section('mouse mode');
ok(!!M, 'mouse mode: 09g-mouse-map.js defines the mouse functions');
if (M) {
  ok(JSON.stringify([...M.MOUSE_MODES]) === '["off","drag","xy"]', 'mouse modes are off, drag and X–Y, in that order');
  const DRAGS = new Set(['orbit', 'pan', 'spin', 'look', 'none']);
  // the table: every entry names a real visualizer and real, non-switch parameters
  for (const [id, e] of Object.entries(M.MOUSE_MAP)) {
    const sc = R.SCENES[id]; ok(!!sc, `mouse table: unknown visualizer ${id}`); if (!sc) continue;
    if (e.drag) ok(DRAGS.has(e.drag), `mouse table ${id}: bad drag ${e.drag}`);
    for (const k of e.xy || []) ok(sc.params.some(p => p[0] === k && p[6] !== M.B), `mouse table ${id}: ${k} isn't a slider`);
  }
  // every visualizer and effect resolves to a drag behaviour and two different sliders it really has
  for (const id of R.VIS_ORDER) {
    const sc = R.SCENES[id], kind = M.mouseDragKind(id);
    ok(DRAGS.has(kind), `${id}: drag behaviour ${kind}`);
    if (kind === 'orbit') ok(sc.kind === '3d', `${id}: orbit is only for 3D forms`);
    if (kind === 'pan') { const pp = M.mousePanPair(id); ok(!!pp && pp.every(k => sc.params.some(p => p[0] === k)), `${id}: pan has no centre pair`); }
    if (kind === 'spin') ok(sc.params.some(p => p[0] === M.mouseSpinParam(id)), `${id}: spin has no angle`);
    const pr = M.mouseXYPair(id, {});
    ok(pr.length === 2 && pr[0] !== pr[1], `${id}: X–Y needs two different parameters, got ${pr}`);
    for (const k of pr) { const d = M.mouseParamDef(id, k); ok(!!d && d[6] !== M.B && d[2] < d[3], `${id}: X–Y parameter ${k} isn't a slider`); }
  }
  // a pair that follows the look's layout or view names sliders that look shows
  for (const [id, key, n] of [['glyphs', 'layout', 6], ['portal', 'view', 3]]) for (let v = 0; v < n; v++) {
    const sc = R.SCENES[id], p = {...Object.fromEntries(sc.params.map(d => [d[0], d[5]])), [key]: v}, pr = M.mouseXYPair(id, {}, p), hid = sc.hides(p);
    ok(pr.length === 2 && pr[0] !== pr[1] && pr.every(k => { const d = M.mouseParamDef(id, k); return d && d[6] !== M.B && !hid.includes(k); }), `${id}, ${key} ${v}: X–Y uses two sliders on show (got ${pr})`);
  }
  // defaults lean on what the motion sets move: Petal vortex's motion sets move ringR, cup, twist…
  const pv = M.mouseXYDefault('petalVortex');
  ok(pv.every(k => (R.MOTION_DEFS.petalVortex || []).some(m => m.includes('p.' + k + ' '))), `the default X–Y pair comes from the motion sets (got ${pv})`);
  // a saved choice wins, a stale one falls back
  const pvp = R.SCENES.petalVortex.params.map(p => p[0]);
  ok(JSON.stringify(M.mouseXYPair('petalVortex', {petalVortex: ['spacing', 'petalLen']})) === '["spacing","petalLen"]', 'a chosen X–Y pair is used');
  ok(JSON.stringify(M.mouseXYPair('petalVortex', {petalVortex: ['gone', 'petalLen']})) === JSON.stringify(pv), 'a parameter that no longer exists brings back the default pair');
  ok(JSON.stringify(M.mouseXYPair('petalVortex', {petalVortex: ['cup', 'cup']})) === JSON.stringify(pv), 'X and Y can\'t be the same parameter');
  ok(JSON.stringify(M.mouseXYPair('petalVortex', {petalVortex: ['inward', 'cup']})) !== '["inward","cup"]', 'a switch can\'t be an X–Y parameter');
  // value mapping at the edges of the canvas
  const dA = ['a', 'A', -2, 2, .01, 0], dI = ['n', 'N', 4, 40, 1, 14, R.I], dH = ['h', 'H', 0, 10, .5, 1];
  ok(M.mouseValue(dA, 0) === -2 && M.mouseValue(dA, 1) === 2, 'the left/bottom edge is the minimum, the right/top edge the maximum');
  ok(M.mouseValue(dA, -.4) === -2 && M.mouseValue(dA, 1.3) === 2, 'outside the canvas stays at the ends of the range');
  ok(Math.abs(M.mouseValue(dA, .5)) < 1e-9, 'the middle is the middle of the range');
  ok(M.mouseValue(dI, 0) === 4 && M.mouseValue(dI, 1) === 40 && Number.isInteger(M.mouseValue(dI, .37)), 'a whole-number parameter gets whole numbers');
  ok(M.mouseValue(dH, .33) === 3.5, 'values land on the slider\'s steps');
  {
    const st = {scene: 'petalVortex', p: {spacing: .5, petalLen: .5}, g: {}}, a = M.mouseParamDef('petalVortex', 'spacing'), b = M.mouseParamDef('petalVortex', 'petalLen');
    M.mouseXYApply(st, ['spacing', 'petalLen'], 0, 1);
    ok(st.p.spacing === a[2] && st.p.petalLen === b[2], 'bottom-left corner: both at their minimum');
    M.mouseXYApply(st, ['spacing', 'petalLen'], 1, 0);
    ok(st.p.spacing === a[3] && st.p.petalLen === b[3], 'top-right corner: both at their maximum (Y runs bottom to top)');
  }
  // drag behaviours
  {
    const st = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0, zoom: 1}};
    M.mouseDragApply(st, 'orbit', {x: .5, y: .5}, {x: .6, y: .5});
    ok(st.g.azim !== 0 && st.g.elev === 0, 'orbit: a horizontal drag turns the form');
    M.mouseDragApply(st, 'orbit', {x: .5, y: .5}, {x: .5, y: 3});
    ok(st.g.elev >= -1.4 && st.g.elev <= 1.4 && Math.abs(st.g.elev) === 1.4, 'orbit: tilt stops at the camera elevation limits');
    M.mouseDragApply(st, 'orbit', {x: 0, y: .5}, {x: 9, y: .5});
    ok(st.g.azim >= -3.15 && st.g.azim <= 3.15, 'orbit: turning wraps round instead of running off the range');
  }
  {
    const pan = R.VIS_ORDER.find(id => M.mouseDragKind(id) === 'pan');
    ok(!!pan, 'some visualizer pans');
    if (pan) {
      const [kx, ky] = M.mousePanPair(pan), dx = M.mouseParamDef(pan, kx), dy = M.mouseParamDef(pan, ky);
      const st = {scene: pan, p: {[kx]: 0, [ky]: 0}, g: {}};
      M.mouseDragApply(st, 'pan', {x: .5, y: .5}, {x: .6, y: .4});
      ok(st.p[kx] > 0 && st.p[ky] > 0, 'pan: dragging right and up moves the centre right and up');
      const one = {scene: pan, p: {[kx]: 0, [ky]: 0}, g: {}};
      M.mouseDragApply(one, 'pan', {x: .5, y: .5}, {x: .55, y: .45}, .5625);   // a 9:16 frame is 2 units tall and 2×0.5625 wide
      ok(Math.abs(one.p[kx] - .05*2*.5625) < .011 && Math.abs(one.p[ky] - .1) < .011, `pan: the centre follows the pointer one to one (got ${one.p[kx]}, ${one.p[ky]})`);
      M.mouseDragApply(st, 'pan', {x: .5, y: .5}, {x: 9, y: -9});
      ok(st.p[kx] === dx[3] && st.p[ky] === dy[3], 'pan: the centre stops at the ends of its range');
    }
  }
  {
    const sp = R.VIS_ORDER.find(id => M.mouseDragKind(id) === 'spin');
    ok(!!sp, 'some visualizer spins');
    if (sp) {
      const k = M.mouseSpinParam(sp), st = {scene: sp, p: {[k]: 0}, g: {}};
      M.mouseDragApply(st, 'spin', {x: .9, y: .5}, {x: .5, y: .1});   // a quarter turn round the centre
      const d = M.mouseParamDef(sp, k);
      ok(Math.abs(Math.abs(st.p[k]) - Math.min(Math.PI/2, d[3])) < .02, `spin: a quarter turn round the centre turns the form a quarter turn (got ${st.p[k]})`);
    }
  }
  {
    const st = {scene: 'petalVortex', p: {a: 1}, g: {azim: .2, zoom: 1}}, before = JSON.stringify(st);
    M.mouseDragApply(st, 'none', {x: .5, y: .5}, {x: .9, y: .1});
    ok(JSON.stringify(st) === before, 'a visualizer with nothing to drag is left alone');
    ok(M.mouseWheelApply(st, -500) && st.g.zoom > 1, 'the wheel zooms in');
    for (let i = 0; i < 40; i++) M.mouseWheelApply(st, -500);
    ok(st.g.zoom === 3, 'zoom stops at its maximum');
    const fx = {scene: 'fxMarks', p: {}, g: {}};
    ok(!M.mouseWheelApply(fx, -500) && fx.g.zoom === undefined, 'an effect layer has no zoom to change');
  }
  // pinch and the mode key
  {
    const st = {scene: 'petalVortex', p: {}, g: {zoom: 1}};
    ok(M.mousePinchApply(st, 2) === true && st.g.zoom === 2, 'pinching the fingers apart to twice the distance doubles the zoom');
    M.mousePinchApply(st, 10);
    ok(st.g.zoom === 3, 'a pinch stops at the zoom limit');
    const fx = {scene: 'fxMarks', p: {}, g: {}};
    ok(M.mousePinchApply(fx, 2) === false && fx.g.zoom === undefined, 'a pinch leaves an effect layer alone');
  }
  // what D steps through: every form's own list, Move first
  for (const id of R.VIS_ORDER) {
    const sc = R.SCENES[id], fx = sc.kind === 'fx', p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])), few = M.mouseOptions(id, p, false), many = M.mouseOptions(id, p, true), ids = l => l.map(o => o.id);
    ok(few.length >= 1 && few.length <= 4 && many.length <= M.MOUSE_MORE && ids(few).every(k => ids(many).includes(k)), `${id}: a few mouse options, and up to ${M.MOUSE_MORE} (got ${few.length} and ${many.length})`);
    ok(new Set(ids(many)).size === many.length && !ids(many).includes('none') && many.every(o => o.name && (o.mode === 'xy' || o.words)), `${id}: every mouse option is different and named (got ${ids(many)})`);
    if (!fx) { const first = sc.params.length && M.mouseDragKind(id) === 'look' ? 'look' : 'move'; ok(few[0].id === first && ids(few).includes('move'), `${id}: dragging moves the form unless told otherwise (got ${ids(few)})`); }
    else ok(!ids(many).includes('move') && !ids(many).includes('zoom'), `${id}: an effect has no place of its own to drag`);
    const hid = sc.hides ? sc.hides(p) : [];
    for (const o of many) if (o.pair) ok(o.pair.length === 2 && o.pair.every(k => { const d = M.mouseParamDef(id, k); return d && d[6] !== M.B && d[2] < d[3] && !hid.includes(k); }), `${id}: the pair ${o.pair} is two sliders on show`);
  }
  ok(M.mouseOptions('liquidType', {}, false)[0].id === 'move' || !R.SCENES.liquidType, 'lettering moves when dragged');
  {
    const L = M.mouseOptions('flower', {}, false), walk = dir => { const got = []; let at = null; do { at = M.mouseNextOption(L, at && at.id, dir); got.push(at ? at.id : 'off'); } while (at && got.length < 20); return got.join(); };
    ok(walk(1) === 'move,orbit,xy,off' && walk(-1) === 'xy,orbit,move,off', `D steps through the list to Off, and Shift+D back (got ${walk(1)}; ${walk(-1)})`);
    ok(M.mouseOptionOf(L, 'drag').id === 'move' && M.mouseOptionOf(L, 'drag', 'orbit').id === 'orbit' && M.mouseOptionOf(L, 'xy', 'orbit').id === 'xy' && M.mouseOptionOf(L, 'drag', 'gone').id === 'move', 'the option picked for a form is kept, and one that is gone or from the other mode gives the first');
    const fx = M.mouseOptions('fxMarks', {}, false); ok(M.mouseOptionOf(fx, 'drag') === fx[0], 'Drag on an effect with nothing to drag plays what it has');
    const st = {scene: 'flower', p: {}, g: {posX: 0, posY: 0, zoom: 1}};
    M.mouseDragApply(st, 'move', {x: .5, y: .5}, {x: .6, y: .4}, .5625);
    ok(Math.abs(st.g.posX - .1125) < 1e-6 && Math.abs(st.g.posY - .2) < 1e-6, `Move follows the pointer one to one (got ${st.g.posX}, ${st.g.posY})`);
    M.mouseDragApply(st, 'move', {x: 0, y: 0}, {x: 9, y: 9}, 1); ok(st.g.posX === 2 && st.g.posY === -2, 'Move stops at the ends of its range');
    M.mouseDragApply(st, 'zoom', {x: .5, y: .5}, {x: .5, y: .3}); ok(st.g.zoom > 1, 'Size: dragging up makes it larger');
  }
  // the wheel in X–Y mode: Zoom, or a third slider
  {
    ok(M.mouseWheelTarget('petalVortex', {}) === 'zoom', 'X–Y: the wheel zooms by default');
    const fw = M.mouseWheelTarget('fxMarks', {}), fp = M.mouseXYPair('fxMarks', {});
    ok(!!M.mouseParamDef('fxMarks', fw) && !fp.includes(fw), `X–Y: an effect has no zoom, so its wheel plays a third slider (got ${fw})`);
    ok(M.mouseWheelTarget('petalVortex', {petalVortex: 'cup'}) === 'cup', 'X–Y: a chosen wheel slider is used');
    ok(M.mouseWheelTarget('petalVortex', {petalVortex: 'gone'}) === 'zoom' && M.mouseWheelTarget('petalVortex', {petalVortex: 'inward'}) === 'zoom', 'X–Y: a missing slider or a switch brings back the default');
    ok(M.mouseWheelTarget('fxMarks', {fxMarks: 'zoom'}) === fw, 'X–Y: an effect can\'t be given zoom');
    const cup = M.mouseParamDef('petalVortex', 'cup'), span = cup[3] - cup[2];
    const st = {scene: 'petalVortex', p: {cup: 0}, g: {zoom: 1}};
    ok(M.mouseWheelStep(st, 'cup', -100) === true && Math.abs(st.p.cup - span*.05) < cup[4] + 1e-9, `X–Y: one wheel notch up moves the slider 5% of its range (got ${st.p.cup})`);
    for (let i = 0; i < 60; i++) M.mouseWheelStep(st, 'cup', -100);
    ok(st.p.cup === cup[3], 'X–Y: the wheel stops at the end of the range');
    const ints = R.SCENES.petalVortex.params.find(q => q[6] === R.I && q[3] - q[2] <= 8);
    if (ints) { const t = {scene: 'petalVortex', p: {[ints[0]]: ints[2]}, g: {}}; M.mouseWheelStep(t, ints[0], -100); ok(t.p[ints[0]] === ints[2] + 1, `X–Y: a whole-number slider moves at least one step per notch (${ints[0]})`); }
    ok(M.mouseWheelStep(st, 'zoom', -500) === true && st.g.zoom > 1, 'X–Y: the wheel on Zoom zooms');
  }
  // slow drags: many one-pixel moves add up instead of rounding away
  {
    const pan = 'metaballs', [kx, ky] = M.mousePanPair(pan), st = {scene: pan, p: {[kx]: 0, [ky]: 0}, g: {}};
    for (let i = 0; i < 100; i++) M.mouseDragApply(st, 'pan', {x: .5 + i/1000, y: .5}, {x: .5 + (i + 1)/1000, y: .5}, 1);
    ok(Math.abs(st.p[kx] - .2) < .01, `a slow pan of 100 one-pixel moves goes as far as one big move (got ${st.p[kx]})`);
    const sp = R.VIS_ORDER.find(id => M.mouseDragKind(id) === 'spin' && (M.mouseParamDef(id, M.mouseSpinParam(id))[3] - M.mouseParamDef(id, M.mouseSpinParam(id))[2]) < 6);
    if (sp) { const k = M.mouseSpinParam(sp), t = {scene: sp, p: {[k]: 0}, g: {}}, R0 = .3;
      for (let i = 0; i < 100; i++) { const a0 = i*.003, a1 = (i + 1)*.003; M.mouseDragApply(t, 'spin', {x: .5 + R0*Math.cos(a0), y: .5 - R0*Math.sin(a0)}, {x: .5 + R0*Math.cos(a1), y: .5 - R0*Math.sin(a1)}, 1); }
      ok(Math.abs(t.p[k] - .3) < .02, `a slow turn adds up on a short-range angle too (${sp}, got ${t.p[k]})`); }
  }
  // modifier keys: Shift is fine control, Alt plays the other mode for that press
  {
    ok(M.MOUSE_FINE === .2, 'Shift moves things at a fifth of the speed');
    ok(M.mouseModeFor('drag', true) === 'xy' && M.mouseModeFor('xy', true) === 'drag' && M.mouseModeFor('drag', false) === 'drag' && M.mouseModeFor('off', true) === 'off', 'Alt swaps Drag and X–Y for one press, and Off stays off');
    const a = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0}}, b = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0}};
    M.mouseDragApply(a, 'orbit', {x: .5, y: .5}, {x: .6, y: .6});
    M.mouseDragApply(b, 'orbit', {x: .5, y: .5}, {x: .6, y: .6}, 1, M.MOUSE_FINE);
    ok(Math.abs(b.g.azim - a.g.azim*.2) < 1e-3 && Math.abs(b.g.elev - a.g.elev*.2) < 1e-3, 'Shift-drag orbits a fifth as far');
    const sp = R.VIS_ORDER.find(id => M.mouseDragKind(id) === 'spin' && (M.mouseParamDef(id, M.mouseSpinParam(id))[3] - M.mouseParamDef(id, M.mouseSpinParam(id))[2]) >= 6), k = M.mouseSpinParam(sp);
    const s1 = {scene: sp, p: {[k]: 0}, g: {}}, s2 = {scene: sp, p: {[k]: 0}, g: {}};
    M.mouseDragApply(s1, 'spin', {x: .9, y: .5}, {x: .5, y: .1}); M.mouseDragApply(s2, 'spin', {x: .9, y: .5}, {x: .5, y: .1}, 1, .2);
    ok(Math.abs(s2.p[k] - s1.p[k]*.2) < .01, 'Shift-drag turns a fifth as far');
    const st = {scene: 'petalVortex', p: {spacing: .5, petalLen: .5}, g: {}}, ds = M.mouseParamDef('petalVortex', 'spacing'), dl = M.mouseParamDef('petalVortex', 'petalLen');
    M.mouseXYNudge(st, ['spacing', 'petalLen'], .1, -.1, .2);
    ok(Math.abs(st.p.spacing - (.5 + .1*.2*(ds[3] - ds[2]))) <= ds[4] && Math.abs(st.p.petalLen - (.5 + .1*.2*(dl[3] - dl[2]))) <= dl[4], 'Shift in X–Y nudges both sliders from where they are (up raises Y)');
    for (let i = 0; i < 100; i++) M.mouseXYNudge(st, ['spacing', 'petalLen'], 1, 1, .2);
    ok(st.p.spacing === ds[3] && st.p.petalLen === dl[2], 'a nudge stops at the ends of the ranges');
  }
  // review fixes
  {
    const sp = R.VIS_ORDER.find(id => M.mouseDragKind(id) === 'spin' && (M.mouseParamDef(id, M.mouseSpinParam(id))[3] - M.mouseParamDef(id, M.mouseSpinParam(id))[2]) >= 6);
    const k = M.mouseSpinParam(sp), st = {scene: sp, p: {[k]: 0}, g: {}}, asp = .5625;
    const r = .2/Math.SQRT2;   // from up-and-right at 45° to straight up, .2 frame heights out: an eighth of a turn on screen
    M.mouseDragApply(st, 'spin', {x: .5 + r/asp, y: .5 - r}, {x: .5, y: .3}, asp);
    ok(Math.abs(Math.abs(st.p[k]) - Math.PI/4) < .02, `spin: on a 9:16 frame the form turns as far as the pointer does (got ${st.p[k]})`);
    const dr = {scene: 'drops', p: {focusX: 0, focusY: 0}, g: {}};
    ok(M.mouseDragKind('drops') === 'pan', 'Drops pans its focus');
    M.mouseDragApply(dr, 'pan', {x: .5, y: .5}, {x: .55, y: .45}, asp);
    ok(Math.abs(dr.p.focusX - .1) < .011 && Math.abs(dr.p.focusY - .1) < .011, `pan: a focus measured in half-widths follows the pointer too (got ${dr.p.focusX}, ${dr.p.focusY})`);
    ok(M.mouseDragKind('fractal') !== 'pan', 'Fractal flythrough\'s fold offset isn\'t a centre to drag');
    ok(Math.abs(M.mouseWheelPx(3, 1, 800) - 99) < 1e-9 && M.mouseWheelPx(1, 2, 800) === 800 && M.mouseWheelPx(120, 0, 800) === 120, 'wheel deltas in lines and pages count as pixels');
    let saves = 0, cur = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0}};
    const was = cur, g = M.mouseGesture(was, false, () => saves++, () => {}, () => cur);
    g.apply(s => M.mouseDragApply(s, 'orbit', {x: .5, y: .5}, {x: .6, y: .5}));
    cur = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0}};   // a preset key replaced the look mid-drag
    const before = was.g.azim;
    g.apply(s => M.mouseDragApply(s, 'orbit', {x: .5, y: .5}, {x: .7, y: .5}));
    g.end();
    ok(was.g.azim === before && saves === 0, 'a drag stops when the look it was editing is replaced');
  }
  {
    let saves = 0, refreshes = 0;
    const st = {scene: 'petalVortex', p: {}, g: {azim: 0, elev: 0}};
    const g = M.mouseGesture(st, false, () => saves++, () => refreshes++);
    for (let i = 1; i <= 5; i++) g.apply(s => M.mouseDragApply(s, 'orbit', {x: .5, y: .5}, {x: .5 + i*.01, y: .5}));
    ok(saves === 0 && refreshes === 5, 'during a drag the sliders follow but nothing is saved yet');
    g.end();
    ok(saves === 1, `a drag is saved once, so it is one undo step (saved ${saves} times)`);
    const still = M.mouseGesture(st, false, () => saves++, () => {});
    still.end();
    ok(saves === 1, 'a click that changes nothing saves nothing');
    const locked = {scene: 'petalVortex', p: {}, g: {azim: .3, elev: 0}};
    ok(M.mouseGesture(locked, true, () => saves++, () => {}) === null && locked.g.azim === .3, 'a locked layer doesn\'t move');
  }
}
// wiring (12e-mouse.js runs in the page, so it is checked in the source)
{
  const mf = fs.existsSync(path.join(__dirname, '../src/js/12e-mouse.js')) ? fs.readFileSync(path.join(__dirname, '../src/js/12e-mouse.js'), 'utf8') : '';
  ok(!!mf, 'mouse: 12e-mouse.js wires the canvas');
  ok(/flyerPartAt\(e\)/.test(mf), 'mouse: a press on flyer text still drags the text');
  ok(/overviewOn \|\| stageMode \|\| liveOn/.test(mf), 'mouse: Overview, Stage mode and clean output ignore the mouse mode');
  ok(/SETTINGS\.mouseMode/.test(mf) && /SETTINGS\.mouseXY/.test(mf) && /SETTINGS\.mouseHold/.test(mf), 'mouse: the mode, the X–Y choices and press-to-play live in settings, not looks or links');
  ok(!/mouseMode|mouseXY/.test(fnSource('linkObject')), 'mouse: share links leave the mouse mode out');
  ok(/LAYERS\[ACTIVE\]\.lock/.test(mf), 'mouse: the layer lock is respected');
  ok(/touchAction/.test(mf), 'mouse: touch drags play the image instead of scrolling the page');
  ok(/style\.cursor = mouseCursor\(\)/.test(mf) && /'grab'/.test(mf) && /'crosshair'/.test(mf), 'mouse: the cursor shows the mode');
  ok(/buildMouseSection\(\)/.test(fs.readFileSync(path.join(__dirname, '../src/js/13-ui.js'), 'utf8').match(/sc\.kind === 'fx'\)\{[\s\S]*?return;\n  \}/)[0]) && (fs.readFileSync(path.join(__dirname, '../src/js/13-ui.js'), 'utf8').match(/buildMouseSection\(\)/g) || []).length === 2, 'mouse: the Look tab has the Mouse control, for effects too');
  ok(/name: 'Off'\}, \.\.\.list\]/.test(mf) && /id="mouseMore"/.test(mf), 'mouse: the control offers Off and the form\'s own options, and the longer list');
  ok(/!SETTINGS\.mouseHold && !flyerDrag && !flyerPartAt\(e\)/.test(mf), 'mouse: hovering over flyer text doesn\'t play the X–Y sliders');
  ok(/#mouseHold'\)\.onchange = e=>\{ SETTINGS\.mouseHold = e\.target\.checked; saveSettings\(\); buildPanel\(\);/.test(mf) && !/'while pressing' : ''/.test(mf), 'mouse: the hint follows press-to-play');
  ok(/L\.lock = !L\.lock;[\s\S]{0,400}syncMouse\(\)/.test(fs.readFileSync(path.join(__dirname, '../src/js/09-layers.js'), 'utf8')), 'mouse: locking a layer updates the chip and cursor');
  ok(/mouseTouches/.test(mf) && /mousePinchApply\(/.test(mf), 'mouse: two fingers pinch to zoom');
  ok(/if\(mouseG\)/.test(mf.slice(mf.indexOf("addEventListener('pointerdown'"), mf.indexOf("addEventListener('pointermove'"))), 'mouse: a second finger joins the press instead of starting a new one');
  { const ks = fs.readFileSync(path.join(__dirname, '../src/js/17-keys.js'), 'utf8');
    ok(/e\.key==='d'\|\|e\.key==='D'\)\s*mouseCycle\(e\.shiftKey \? -1 : 1\)/.test(ks) && /K\('⇧ D'\), 'Mouse over the image/.test(ks), 'mouse: D switches the mouse mode, and the shortcut list says so'); }
  ok(/SETTINGS\.mouseWheel\b/.test(mf) && /id="mouseW"/.test(mf) && /target = xy \? mouseWheelTarget\(st\.scene, SETTINGS\.mouseWheel\) : /.test(mf) && /mouseWheelStep\(st, target, /.test(mf), 'mouse: in X–Y the wheel plays the Wheel menu\'s choice, kept per visualizer in settings');
  ok(/mouseFlash\(/.test(mf), 'mouse: the wheel shows what it changed');
  ok(/mouseOpt\(e\.altKey\)/.test(mf) && /e\.shiftKey \? MOUSE_FINE : 1/.test(mf), 'mouse: Alt and Shift are read from the pointer events');
  ok(/e\.ctrlKey/.test(mf.slice(mf.indexOf("addEventListener('wheel'"))) && /e\.deltaY \|\| e\.deltaX/.test(mf), 'mouse: Ctrl-wheel (and a trackpad pinch) zooms, and Shift-wheel\'s sideways scroll still counts');
  { const ks = fs.readFileSync(path.join(__dirname, '../src/js/17-keys.js'), 'utf8');
    ok(/Fine control/.test(ks) && /the other mouse mode/.test(ks), 'mouse: the shortcut list explains Shift and Alt'); }
  ok(/menu\('mouseX'/.test(mf) && /menu\('mouseY'/.test(mf) && /<select id="\$\{id\}">/.test(mf), 'mouse: X and Y parameter menus');
}

section('auto setup');
{
  vm.runInContext(['shoulderParent','trackOwner'].map(n => script.includes('function ' + n + '(') ? fnSource(n) : '').join('') + script.slice(script.indexOf('const PARAM_GROUPS'), script.indexOf('function paramGroup(')) + fnSource('paramGroup'), ctx);
  const A = vm.runInContext('({autoScore, autoPick, autoCandidates, autoUntested, autoLayerRoutes, autoWriteRoutes, autoUnits, cleanRoutes, mouseLimited, mouseParamDef, mouseXYApply, mouseWheelStep, layerFromDef, AUTO_LAYER_SETUPS})', ctx);
  const d = ['a', 'A', 0, 1, .01, .5];
  const s = A.autoScore(d, [2, 4, 6, 100], [10, 10, 10, 10, 0], 10, .5);
  ok(s.v === 4 && s.lim[0] === 0 && s.lim[1] === .75, `auto setup: a blank end is left out of the range and the score (${JSON.stringify(s)})`);
  const s2 = A.autoScore(d, [1, 1, 1, 1], [10, 10, 0, 10, 10], 10, .9);
  ok(s2.lim[0] === .75 && s2.lim[1] === 1, 'auto setup: of two runs, the one the slider is in is kept');
  ok(A.autoScore(d, [1, 1, 1, 1], [0, 0, 0, 0, 0], 10, .5).v === 0, 'auto setup: a slider with no picture anywhere is never strong');
  for (const id of R.VIS_ORDER) {
    const c = A.autoCandidates(id), scores = c.map((d, i) => ({id: d[0], v: i + 1, lim: [d[2], d[3]]})), got = A.autoPick(id, scores), ids = Object.values(got);
    ok(got.x && got.y && new Set(ids).size === ids.length, `auto setup: ${id} gets two different sliders`);
    const keep = {x: got.y}, next = A.autoPick(id, scores, {keep, was: got});
    ok(next.x === got.y && next.y !== next.x, `auto setup: ${id} keeps a locked axis through Shuffle`);
    const none = A.autoPick(id, []);
    ok(none.x && none.y && none.x !== none.y, `auto setup: ${id} still gets a pair without a test`);
  }
  { const id = 'cutup', scores = [{id: 'kaleidoSize', v: 0}, {id: 'inkShift', v: 80}, {id: 'spread', v: 44}, {id: 'glitch', v: 14}].map(s => ({...s, lim: [0, 1]}));
    const got = A.autoPick(id, scores); ok(got.y === 'inkShift' && !Object.values(got).includes('kaleidoSize'), 'auto setup: a colour slider goes on Y and a dead one is never picked'); }
  { const st = {scene: 'cutup', p: {inkShift: .5, spread: .5}, g: {}}, lim = {inkShift: [.25, .75]};
    A.mouseXYApply(st, ['inkShift', 'spread'], 1, 0, lim); ok(st.p.inkShift === .75 && st.p.spread === 1, 'auto setup: X–Y stops at the end of the tested range');
    A.mouseWheelStep(st, 'inkShift', -1000, lim); ok(st.p.inkShift === .75, 'auto setup: so does the wheel');
    const def = A.mouseParamDef('cutup', 'inkShift'); ok(A.mouseLimited(def, {inkShift: [5, 9]}) === def && A.mouseLimited(def, {inkShift: 'x'}) === def, 'auto setup: a range that makes no sense is ignored'); }
  { const r = vm.runInContext('autoReach', ctx), n = ['a', 'A', 0, 1, .01, .5]; ok(r(n, [0, 1], .5).join() === '0.25,0.75' && r(n, [0, 1], .9).join() === '0.65,1' && r(n, [.5, 1], .5).join() === '0.5,0.75', 'auto setup: in a stack a slider plays either side of its own value'); }
  const layer = (scene, o) => ({st: {scene, p: {}, g: {}}, on: true, x: .1, y: 0, scale: 1, turn: 0, ...o}), place = l => ({x: l.x, y: l.y, scale: l.scale});
  const flowers = [0, 1, 2].map(() => layer('flower')), units = flowers.map(l => ({layers: [l], places: [place(l)], turns: true, grows: true}));
  for (const [k] of A.AUTO_LAYER_SETUPS) if (k !== 'strongest') {
    const list = A.autoLayerRoutes(k, units); ok(list.length === 3, `auto setup: ${k} routes every layer`);
    for (const {routes} of list) ok(JSON.stringify(A.cleanRoutes(routes, 'flower')) === JSON.stringify(Object.fromEntries(['opacity', 'scale', 'x', 'y', 'turn'].filter(t => routes[t]).map(t => [t, routes[t]]))), `auto setup: ${k} writes routes inside their limits`);
    if (k !== 'fan') ok(list.every(({routes: r, layer: l}) => Math.abs((r.x.from + r.x.to)/2 - l.x) < 1e-9), `auto setup: ${k} leaves the layers where they are with the pointer in the middle`);
  }
  const travel = A.autoLayerRoutes('parallax', units).map(x => x.routes.x.to - x.routes.x.from); ok(travel[0] < travel[1] && travel[1] < travel[2], 'auto setup: parallax moves near layers more');
  ok(A.autoLayerRoutes('fan', units.slice(0, 1))[0].routes.turn, 'auto setup: fan turns a single layer');
  { const l = layer('flower', {routes: {x: {source: 'aBass', from: 0, to: 1, cycles: 1, smooth: 0, bypass: false}, y: {source: 'pointerY', from: 0, to: 1, cycles: 1, smooth: 0, bypass: false}}});
    A.autoWriteRoutes(l, A.autoLayerRoutes('fan', units)[0].routes); ok(l.routes.x.source === 'aBass' && !l.routes.y && l.routes.turn, 'auto setup: audio routes stay and pointer routes are replaced');
    A.autoWriteRoutes(l); ok(Object.keys(l.routes).join() === 'x', 'auto setup: stopping takes only the pointer routes off'); }
  { const back = layer('flower'), a = layer('flower'), locked = layer('flower', {lock: true}), hid = layer('flower', {on: false}), marks = layer('registration'), fx = layer('fxBoil'), masked = layer('flower', {mask: 5});
    const u = A.autoUnits([back, a, locked, hid, marks, fx, masked], l => l === back); ok(u.length === 1 && u[0].layers[0] === a, 'auto setup: backgrounds, frame marks, effects, masked, locked and hidden layers stay still'); }
  { const body = layer('boneOracle'), wings = layer('thornWings'), arm = layer('relicBearer'), stack = [body, wings, arm], u = A.autoUnits(stack, () => false);
    ok(u.length === 1 && u[0].layers.length === 3 && !u[0].grows, 'auto setup: a figure moves as one'); body.lock = true;
    ok(A.autoUnits(stack, () => false).length === 0, 'auto setup: a figure with a locked part stays put'); }
  { const src = layer('flower', {matteId: 1, on: false}), top = layer('flower', {matte: 1}), u = A.autoUnits([src, top], () => false);
    ok(u.length === 1 && u[0].layers.length === 2, 'auto setup: a layer moves with its matte'); }
}

section('keyboard play');
{
  const A = vm.runInContext('({KEY_PUSH, KEY_HIT, KEY_CODES, keyEase, keyFade, keyPushed, keyBeatAt, keyAssign, keyCleanMap, keyHitLayers, keySignature})', ctx);
  ok(A.KEY_PUSH.length === 9 && A.KEY_HIT.length === 7 && A.KEY_CODES.size === 25 && !A.KEY_CODES.has('KeyP'), 'keys: nine pairs, seven pulses, and P stays Tap tempo');
  let v = 0; for (let i = 0; i < 30; i++) v = A.keyEase(v, 1, 1/60, .35); ok(v === 1, 'keys: a held key takes hold within half a second');
  let a = 1, b = 1; for (let i = 0; i < 12; i++) a = A.keyEase(a, 0, 1/60, .35); for (let i = 0; i < 6; i++) b = A.keyEase(b, 0, 1/30, .35);
  ok(Math.abs(a - b) < 1e-9 && a > .4 && a < .7, 'keys: the spring back is the same at any frame rate');
  for (let i = 0; i < 200; i++) a = A.keyEase(a, 0, 1/60, .35); ok(a === 0, 'keys: it comes all the way back');
  let p = 1; for (let i = 0; i < 90; i++) p = A.keyFade(p, 1/60); ok(p === 0, 'keys: a pulse ends');
  const d = ['a', 'A', 0, 2, .01, 1];
  ok(A.keyPushed(d, 1, 1, .25) === 1.5 && A.keyPushed(d, 1, -1, .25) === .5 && A.keyPushed(d, 1, 0, .25) === 1, 'keys: a push is a share of the range either way');
  ok(A.keyPushed(d, 1.9, 1, .5) === 2 && A.keyPushed(d, 1, 1, .5, [.5, 1.2]) === 1.2 && A.keyPushed(d, 1.6, 0, .5, [.5, 1.2]) === 1.6, 'keys: a push stops at the end of the range, and never moves the look on its own');
  ok(A.keyBeatAt(1050, 0, 60) === 1050 && A.keyBeatAt(1500, 0, 60) === 2000 && A.keyBeatAt(500, 5000, 60) === 1000, 'keys: a tap waits for the next beat, unless it is just late');
  const sc = n => Array.from({length: n}, (_, i) => ({id: 's' + i, v: 10 - i, lim: [0, 1]})), sets = [{layer: 1, bank: 0, scores: sc(6)}, {layer: 2, bank: 0, scores: sc(2)}, {layer: 4, bank: 0, scores: sc(6)}];
  const got = A.keyAssign(sets); ok(got.length === 9 && got.slice(0, 5).map(m => m.layer + m.id).join() === '1s0,2s0,4s0,1s1,2s1', 'keys: layers take turns, strongest sliders first');
  ok(new Set(got.map(m => m.layer + m.id)).size === 9 && new Set(A.keyAssign(sets, () => .3).map(m => m.layer + m.id)).size === 9, 'keys: no slider is on two pairs, shuffled or not');
  ok(A.keyAssign([{layer: 0, bank: 0, scores: []}]).length === 0, 'keys: a form with no sliders gets no keys');
  const stack = [{st: {scene: 'cutup'}, on: true}, {st: {scene: 'flower'}, on: true, lock: true}, {st: {scene: 'flower'}, on: false}];
  const m = A.keyCleanMap([{layer: 0, id: 'inkShift', bank: 1, lim: [0, .5]}, {layer: 0, id: 'nope'}, {layer: 9, id: 'inkShift'}, {layer: 1, id: 'inkShift'}, null, {layer: 0, id: 'spread', lim: [1, 0]}], stack);
  ok(m.length === 9 && m[0].id === 'inkShift' && m[0].lim[1] === .5 && !m[1] && !m[2] && !m[3] && !m[4] && m[5].lim === null && !m[8], 'keys: stored keys that no longer fit are dropped');
  ok(A.keyCleanMap('x', stack).every(x => x === null), 'keys: a broken store gives empty keys');
  ok(A.keyHitLayers(stack).join() === '0' && A.keyHitLayers(Array.from({length: 9}, () => stack[0])).join() === '2,3,4,5,6,7,8' && A.keyHitLayers(Array.from({length: 3}, () => stack[0])).join() === '1,2,0', 'keys: visible, unlocked layers pulse, front ones first and the bottom one last');
  ok(!/keyMaps|keyPlay/.test(fnSource('linkObject')) && /recording \? null/.test(script.slice(script.indexOf('const keyOf'), script.indexOf('const keyOf') + 80)), 'keys: links and exports leave them out');
}

section('recorded performances');
{
  const A = vm.runInContext('({perfTarget, perfMoved, perfEncode, perfDecode, perfAt, cleanPerf, perfLoop, perfThin, perfCurve, perfValues, perfKeepLayer, perfMovesLayer, layerProps, newLayer, PERF_POINTS})', ctx);
  const near = (a, b, e) => Math.abs(a - b) <= e, take = (f, n = 130, end = 1.1) => Array.from({length: n + 1}, (_, i) => [i/n*end, f(i/n*end)]);
  ok(A.perfTarget('x', 'cutup') && A.perfTarget('g.zoom', 'flower') && A.perfTarget('p.inkShift', 'cutup') && A.perfTarget('g.azim', 'flower').wrap, 'takes: layer, view and form sliders can be recorded');
  ok(!A.perfTarget('p.nope', 'cutup') && !A.perfTarget('g.grain', 'cutup') && !A.perfTarget('constructor', 'cutup') && !A.perfTarget('g.zoom', 'fxFold') && !A.perfTarget('x', 'nope'), 'takes: nothing else can');
  const pts = [[0, -.5], [.25, 1], [1, -.5]], c = A.perfEncode(pts), back = A.perfDecode(c);
  ok(back.length === 3 && back.every((p, i) => near(p[0], pts[i][0], 2e-4) && near(p[1], pts[i][1], 4e-4)), 'takes: a curve survives being stored');
  ok(near(A.perfAt(c, .125), .25, .002) && near(A.perfAt(c, 1.125), .25, .002) && near(A.perfAt(c, -.875), .25, .002) && near(A.perfAt(c, 0), -.5, .001), 'takes: it is read between its points, loop after loop');
  // starts at .7 of the loop, ends somewhere else than it began
  const v = A.perfLoop(take(u => u), .7, .1, 200);
  ok(v.length === 201 && near(v[0], .3, .01) && v[200] === v[0], 'takes: each moment is put where in the loop it was played');
  ok(v.every((x, i) => !i || Math.abs(x - v[i - 1]) < .11), 'takes: the end runs into the start without a jump');
  const spin = A.perfLoop(take(u => u*6), .3, .1, 200, 6); ok(spin.every((x, i) => !i || near(x - spin[i - 1], .03, .01)) && near(spin[200] - spin[0], 6, .01), 'takes: a whole turn keeps turning through the end of the loop');
  const wave = Array.from({length: 241}, (_, i) => Math.sin(i/240*Math.PI*2)), thin = A.perfThin(wave, .004);
  const line = A.perfEncode(thin); ok(thin.length < 60 && wave.every((x, i) => near(A.perfAt(line, Math.min(i, 239.99)/240), x, .012)), 'takes: a curve is kept with few points and stays close (' + thin.length + ')');
  let s = 1; const rough = Array.from({length: 1801}, () => (s = s*16807 % 2147483647)/2147483647); ok(A.perfThin(rough, .004).length <= A.PERF_POINTS, 'takes: the wildest take still fits');
  const t = A.perfTarget('x', 'cutup'), opt = {start: 0, join: .1, loop: 4};
  ok(A.perfCurve(t, take(() => .001), opt) === null, 'takes: a slider that hardly moved is left out');
  const one = A.perfCurve(t, take(u => u > .4 && u < .6 ? .5 : 0), opt), two = A.perfCurve(t, take(u => u > .1 && u < .3 ? .2 : 0), {...opt, was: one});
  ok(near(A.perfAt(two, .5), .5, .02) && near(A.perfAt(two, .2), .2, .02) && near(A.perfAt(two, .8), 0, .02), 'takes: a second take adds to the first');
  ok(A.perfMoved(t, 1.9, .5) === 2 && near(A.perfMoved(A.perfTarget('turn', 'cutup'), 170, 20), -170, 1e-9), 'takes: a slider stops at its end, an angle goes round');
  const L = A.newLayer({scene: 'cutup', p: {inkShift: .2}, g: {}}, {x: .1, perf: {x: one, 'p.inkShift': one, 'p.nope': one}});
  const own = A.perfValues(L, 'cutup', '', .5, false, id => L[id]); ok(near(own.x, .6, .02) && Object.keys(own).length === 1 && A.perfMovesLayer(L), 'takes: playback adds to the slider as it is set');
  L.routes = {x: {source: 'pointerX', from: 0, to: 1, cycles: 1, smooth: 0, bypass: false}}; ok(A.perfValues(L, 'cutup', '', .5, true, id => L[id]) === null && A.perfValues(L, 'cutup', '', .5, false, id => L[id]), 'takes: the pointer has its sliders back only while recording');
  const saved = A.layerProps(L); ok(Object.keys(saved.perf).sort().join() === 'p.inkShift,x' && JSON.stringify(A.layerProps({...saved, vis: 'cutup'}).perf) === JSON.stringify(saved.perf), 'takes: a saved layer keeps them, and drops sliders its form does not have');
  A.perfKeepLayer(L); ok(Object.keys(L.perf).join() === 'x', 'takes: another form keeps only the moves of the layer itself');
  const bad = [{...one, d: one.d.slice(0, -1)}, {...one, d: '<b>' + one.d.slice(3)}, {...one, hi: 1e9}, {...one, lo: NaN}, {...one, lo: '0'}, {...one, d: one.d.slice(4)}, {...one, d: 'A'.repeat(4004)}, null, 7];
  ok(bad.every(x => A.cleanPerf({x}, 'cutup') === undefined) && A.cleanPerf('x', 'cutup') === undefined && A.cleanPerf({x: one}, 'nope') === undefined, 'takes: broken curves in a link are dropped');
}

section('effect layers');
{
  const fx = R.VIS_ORDER.filter(id => R.SCENES[id].kind === 'fx');
  ok(fx.join() === 'fxGrowth,fxCarry,fxBloom,fxSmear,fxMosh,fxPull,fxKaleido,fxPixel,fxRgb,fxDisplace,fxWire,fxDroste,fxFold,fxTrails,fxDither,fxPoster,fxEdge,fxBoil,fxRecut,fxSlit,fxGlitter,fxDust,fxMarks,fxContour,fxPigment,fxPatternInk,fxInk', `twenty-seven effects (${fx.join(', ')})`);
  for (const id of fx) {
    const g = R.SCENES[id].glsl;
    ok(/vec3 image\(vec2 p\)/.test(g) && /\bsrc\(/.test(g), `${id}: draws by reading the layers below (src)`);
    ok(R.SCENES[id].section === 'fx', `${id}: listed under Effects`);
  }
  const lib = script.slice(script.indexOf('const FX_LIB'), script.indexOf('const isFx'));
  ok(/uniform sampler2D uSrc/.test(lib) && /1\. - abs\(1\. - mod\(st, 2\.\)\)/.test(lib), 'effects sample the stack, mirrored outside the frame so warps show no edge');
  ok(/sc\.kind==='fx'\) return PRELUDE \+ uni \+ FX_LIB/.test(fnSource('buildSource')), 'effect shaders get the stack sampler');
  ok(/FX_SRC = base;/.test(fnSource('drawStack')) && /finally \{ STEER = DETAIL = DRAW_BOX = FX_SRC = FX_PREV = FX_WAS = FX_THEN = null; FX_DT = 0; LAYER_LOOP = 0; VIEW_SHIFT = \[0, 0\]; \}/.test(fnSource('drawStack')), 'the stack hands each effect its picture so far, and lets go afterwards');
  const raw = fnSource('drawSceneRaw');
  ok(/TEXTURE4\); gl\.bindTexture\(gl\.TEXTURE_2D, FX_SRC\)/.test(raw) && /gl\.activeTexture\(gl\.TEXTURE4\);\n[^\n]*\n\s*gl\.bindTexture\(gl\.TEXTURE_2D, null\)/.test(raw), 'the stack texture is bound for the draw and unbound after (no feedback loop)');
  ok(/isFx\(vis\) \? \{blend:0, key:0\}/.test(fnSource('addLayer')), 'a new effect layer blends Normal with nothing keyed out');
  ok(/offeredSets\(\)/.test(fnSource('buildPresetList')) && /return offeredForms\(\)\.map/.test(fnSource('overviewEntries')) && /selectVisualizer\(stepForm\(/.test(script) && R.offeredForms().every(id => !R.isFx(id)), 'effects stay out of the visualizer list, Overview and the arrow keys');
  ok(R.LAYER_ADD_GROUPS.map(g => g[1]).join('|') === 'Forms|Text|Effects (change the layers below)', 'the add-a-layer list has Forms, Text and Effects groups');
  {
    // the add-a-layer search
    R.SETTINGS.sets = R.SETS.map(s => s.id);
    const all = R.layerAddMatches(''), gi = h => R.LAYER_ADD_GROUPS.findIndex(g => g[0] === h.group);
    ok(all.length === R.VIS_ORDER.length && new Set(all.map(h => h.vis)).size === all.length, 'with nothing typed, the add-a-layer list offers every visualizer and effect once');
    ok(all.every((h, k) => k === 0 || gi(all[k - 1]) <= gi(h)) && all.some(h => h.group === 'fx' && R.isFx(h.vis)) && all.every(h => (h.group === 'fx') === R.isFx(h.vis)), 'grouped in order: forms, text, then effects');
    ok(all.every(h => h.preset === 0 && h.presetName === ''), 'a visualizer starts on its first preset unless the search named one');
    const ec = R.layerAddMatches('ECLIPSE');
    ok(ec.length >= 1 && ec[0].vis === 'eclipse' && ec[0].preset === 0, 'searching a visualizer\'s name finds it, ignoring case');
    const neg = R.layerAddMatches('eclipse negative'), ni = R.BANKS.eclipse.findIndex(p => p.name === 'Negative');
    ok(ni > 0 && neg.length === 1 && neg[0].vis === 'eclipse' && neg[0].preset === ni && neg[0].presetName === 'Negative', 'naming a preset starts the new layer on that preset');
    ok(R.layerAddMatches('qqzzxx').length === 0, 'nothing matches gibberish');
    const fx = all.find(h => h.group === 'fx');
    ok(R.layerAddMatches(R.SCENES[fx.vis].name).some(h => h.vis === fx.vis && h.group === 'fx'), 'effects can be searched too');
    const la = fnSource('addLayer');
    ok(/p = preset > 0 && preset < list\.length \? preset \| 0 : 0;/.test(la) && /stateFromEntry\(list\[p\], p\)/.test(la), 'addLayer starts on the chosen preset, falling back to the first');
    const ls = fnSource('layerAddSearch');
    ok(/layerAddSearch\(sec\.querySelector\('#lyAdd'\), sec\.querySelector\('#lyAddList'\)\)/.test(fnSource('buildLayersSection')) && /role="combobox"/.test(fnSource('buildLayersSection')), 'the Layers tab\'s add control is a search box with a list');
    ok(/function layerAddSearch\(box, ul, onPick = \(vis, preset\) => addLayer\(vis, preset\)\)/.test(script) && (ls.match(/onPick\(h\.vis, h\.preset\)/g) || []).length === 2 && /li\.onpointerdown = e => e\.preventDefault\(\);/.test(ls), 'a click or Enter adds the match (the click keeps the focus in the box, so the list stays open until it lands)');
    ok(/hi = \(hi \+ \(e\.key === 'ArrowDown' \? 1 : hits\.length - 1\)\) % hits\.length;/.test(ls) && /if\(box\.value\)\{ e\.stopPropagation\(\); box\.value = ''; render\(\); \} else \{ show\(false\); box\.blur\(\); \}/.test(ls), '↑/↓ wrap through the matches; Esc clears, then leaves');
    ok(/hits = layerAddMatches\(box\.value\); hi = 0;/.test(ls) && /box\.onfocus = render;/.test(ls) && /box\.onblur = \(\) => show\(false\);/.test(ls), 'the list opens on focus, refilters as you type (highlighting the first match) and closes on blur');
    ok(/esc\(SCENES\[h\.vis\]\.name\)/.test(ls) && /esc\(h\.presetName\)/.test(ls), 'names are escaped in the list');
  }
  ok(/sc\.kind === 'fx'/.test(fnSource('buildPanel')), 'an effect layer\'s panel skips palette, view and background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'fxKaleido')) && R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'fxPixel')), 'starter scenes show effects off');
  // wireframe warp: a continuous shape morph (a slider, not mode buttons), lines from none to thick, every motion whole-cycle
  const wire = R.SCENES.fxWire, wp = id => wire.params.find(d => d[0] === id);
  ok(wp('shape') && wp('shape')[6] !== 'int' && !/:/.test(wp('shape')[1]) && wp('shape')[3] === 6, 'fxWire: the shape morphs on a slider (0 to 6, 6 wraps back to the grid)');
  ok(wp('line')[2] === 0 && /u_line <= 0\. \? -1\./.test(wire.glsl), 'fxWire: line weight 0 draws no lines (pure warp)');
  ok(['lens', 'lineCol'].every(id => wp(id)[6] === 'int' && /:.*·/.test(wp(id)[1])), 'fxWire: warp falloff and line colour are mode buttons');
  ok(['morphCycles', 'spin', 'pulseCycles'].every(id => new RegExp(`floor\\(u_${id} \\+ \\.5\\)`).test(wire.glsl)), 'fxWire: morph, spin and pulse cycles are whole numbers per loop');
  const wimg = wire.glsl.slice(wire.glsl.indexOf('vec3 image('));
  ok((wire.glsl.match(/fwidth/g) || []).length === 1 && wimg.indexOf('fwidth') < wimg.indexOf('wcell('), 'fxWire: pixel size measured once, before any shape branch');
  ok(R.BANKS.fxWire.length === 6 && R.MOTION_DEFS.fxWire.length === 6, 'fxWire: six presets and six motion sets');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'fxWire')), 'fxWire: a starter scene shows it off');
}

/* 21. live performance: MIDI parsing, mapping and the wiring for clean output and the output window */
section('live');
{
  const live = script.slice(script.indexOf('/* MIDI: messages are keyed'), script.indexOf('function clearLearnMark'));
  const calls = [];
  const c = {console, expEl:{hidden:true}, SETTINGS: {midi: []}, saveSettings(){}, document: {getElementById: () => null, querySelector: () => null}, navigator: {},
    VIS_ORDER: ['a'], SCENES: {flower: {params: [['petals', 'Petals', 3, 24, 1, 8, 'int'], ['size', 'Size', 0, 2, .01, 1]]}},
    GLOBAL: [['loop', 'Loop length (s)', 2, 60, .5, 12]], LAYERS: [], ACTIVE: 0,
    cancelMorph(){ calls.push('cancel'); }, refreshSliders(){ calls.push('refresh'); }, requestDraw(){}, saveHashSoon(){ calls.push('save'); },
    clearLearnMark(){}, learnHint(){}, buildPresetList(){}, loadBank(i){ calls.push('bank' + i); }, selectVisualizer(id){ calls.push('vis:' + id); }, buildPanel(){}, panel: {contains: () => false}, sliderReg: []};
  c.S = {scene: 'flower', p: {petals: 8, size: 1}, g: {loop: 12}, bg: {}, text: undefined};
  vm.createContext(c);
  vm.runInContext(live + ';globalThis.M = {parseMidi, onMidi, applySlider, runTarget, midiName, setLearn(v){ midiLearn = v; }, get learn(){ return midiLearn; }};', c);
  const M = c.M;
  const cc = M.parseMidi([0xb2, 21, 127]), on = M.parseMidi([0x90, 36, 100]), off0 = M.parseMidi([0x90, 36, 0]), off = M.parseMidi([0x80, 36, 64]);
  ok(cc.key === 'cc:2:21' && cc.v === 1 && on.key === 'note:0:36' && on.press && !off0.press && off0.v === 0 && !off.on, 'MIDI messages parse: CC, note-on, and note-off (including note-on at velocity 0)');
  ok(M.parseMidi([0xe0, 0, 64]) === null && M.midiName('cc:2:21') === 'CC 21 · ch 3', 'other messages are ignored; mappings get readable names');
  // a slider uses the current visualizer's range, rounded to its step
  const tp = {t: 'slider', scope: 'p', id: 'petals', min: 0, max: 1, step: 0};
  M.applySlider(tp, .5); ok(c.S.p.petals === 14, `half a knob turn sets Petals to the middle of 3–24, whole numbers (${c.S.p.petals})`);
  M.applySlider({t: 'slider', scope: 'g', id: 'loop'}, 1); ok(c.S.g.loop === 60, 'global sliders map too (Loop length to its maximum)');
  ok(M.applySlider({t: 'slider', scope: 'p', id: 'nope'}, .5) === false, 'a control the current visualizer lacks is skipped');
  // learn: pick a target, move a control, and it maps; later messages drive it
  M.setLearn({target: tp}); M.onMidi([0xb0, 7, 0]);
  ok(c.SETTINGS.midi.length === 1 && c.SETTINGS.midi[0].key === 'cc:0:7' && M.learn && M.learn.target === null, 'learn maps the next control moved, then waits for another pick');
  M.onMidi([0xb0, 7, 127]); ok(c.S.p.petals === 24 && calls.includes('refresh') && calls.includes('save'), 'the mapped knob drives the slider, the panel and the link follow');
  M.setLearn({target: {t: 'preset', i: 3}}); M.onMidi([0x99, 40, 90]);
  M.setLearn(null); calls.length = 0;
  M.onMidi([0x99, 40, 90]); M.onMidi([0x89, 40, 0]);
  ok(calls.filter(x => x === 'bank3').length === 1, 'a pad mapped to a preset loads it once per hit');
  M.setLearn({target: {t: 'preset', i: 5}}); M.onMidi([0x90, 40 + 0, 90]);
  ok(c.SETTINGS.midi.filter(x => x.target.i === 5).length === 1, 'learning again replaces the old mapping for that control');
  c.SETTINGS.midi.push({key: 'cc:0:64', target: {t: 'vis', id: 'flower'}}); M.setLearn(null); calls.length = 0;
  M.onMidi([0xb0, 64, 127]); M.onMidi([0xb0, 64, 127]); M.onMidi([0xb0, 64, 0]); M.onMidi([0xb0, 64, 127]);
  ok(calls.filter(x => x === 'vis:flower').length === 2, 'a CC button fires once per press, not on every repeat');
  // wiring
  ok(/body\.live #left, body\.live #panel, body\.live #transport, body\.live #audioBar, body\.live #tlDock\{display:none\}/.test(html), 'clean output hides the panels, transport and timeline');
  ok(/setLive\(!liveOn\)/.test(script) && /e\.key === 'Escape' && liveOn/.test(script), 'F toggles clean output and Esc leaves it');
  ok(/requestFullscreen\(\)\.catch/.test(fnSource('setLive')), 'clean output asks for fullscreen and copes when an embedded page may not');
  ok(/outScale\(w, h, base\)/.test(fnSource('resize')) && /liveOn \? 0 : 32/.test(fnSource('resize')), 'the canvas renders at the output window\'s size, and fills the screen in clean output');
  ok(/mirrorOut\(\)/.test(fnSource('tick')) && /drawImage\(canvas, 0, 0\)/.test(fnSource('mirrorOut')), 'each drawn frame is copied to the output window');
  ok(/outWin\.closed/.test(fnSource('mirrorOut')), 'closing the output window is noticed and the canvas goes back to normal');
  ok(/buildLiveSection\(\)/.test(fnSource('buildPanel')) && /id="liveBtn"/.test(html), 'a Live section in the panel and a Live button in the transport');
}

/* 22. PNG-sequence export: a store-only zip that unzip tools accept, and transparency kept */
const zipTests = (async () => {
  section('png sequence');
  const ZipWriter = require(path.join(ROOT, 'src/lib/zip-writer.js')), zlib = require('zlib'), os = require('os'), cp = require('child_process');
  ok(ZipWriter.crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'CRC-32 matches the standard check value');
  const files = [['clip_0001.png', new Uint8Array([137, 80, 78, 71, 1, 2, 3])], ['clip_0002.png', new Uint8Array(70000).map((_, i) => i * 7)]];
  const zw = new ZipWriter.Writer(new Date(2026, 11, 1, 12, 30, 10));
  for (const [n, b] of files) zw.add(n, b, new Blob([b]));
  const buf = Buffer.from(await zw.end().arrayBuffer());
  ok(buf.readUInt32LE(0) === 0x04034b50 && buf.readUInt32LE(buf.length - 22) === 0x06054b50, 'local header first, end-of-directory record last');
  const cdOff = buf.readUInt32LE(buf.length - 6), n = buf.readUInt16LE(buf.length - 12);
  ok(n === 2 && buf.readUInt32LE(cdOff) === 0x02014b50, 'the central directory lists both files');
  let p = cdOff, allOk = true;
  for (const [name, data] of files) {
    const crc = buf.readUInt32LE(p + 16), size = buf.readUInt32LE(p + 24), nl = buf.readUInt16LE(p + 28), off = buf.readUInt32LE(p + 42);
    const nm = buf.slice(p + 46, p + 46 + nl).toString(), lnl = buf.readUInt16LE(off + 26);
    const body = buf.slice(off + 30 + lnl, off + 30 + lnl + size);
    allOk = allOk && nm === name && size === data.length && crc === zlib.crc32(data) && Buffer.compare(body, Buffer.from(data)) === 0;
    p += 46 + nl;
  }
  ok(allOk, 'each entry\'s name, size, CRC and bytes are right');
  // an independent reader agrees
  const tmp = path.join(os.tmpdir(), 'gf-zip-test-' + process.pid + '.zip');
  fs.writeFileSync(tmp, buf);
  let py = null; try { py = cp.execFileSync('python3', ['-I', '-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip() is None and ",".join(z.namelist()))', tmp], {encoding: 'utf8'}).trim(); } catch (e) { py = 'skip'; }
  fs.unlinkSync(tmp);
  ok(py === 'skip' || py === 'clip_0001.png,clip_0002.png', `Python's zipfile reads it back intact (${py})`);
  // wiring
  const ex = script.slice(script.indexOf('function alphaExport'), script.indexOf('// fallback for browsers without WebCodecs'));
  ok(/data-f="png"/.test(script) && /encodePngSequence\(plan\)/.test(fnSource('startExport')), 'PNG sequence is an export format');
  ok(/alpha: fmt === 'png'/.test(fnSource('startExport')) && /grainOverride = 0; blob = await encodePngSequence/.test(fnSource('startExport')), 'it records with alpha and without grain');
  ok(/!recording\.alpha && target === OUT_FB/.test(fnSource('drawScene')), 'a transparent look is not flattened over black while it records');
  ok(/canvas\.toBlob/.test(ex) && /padStart\(digits, '0'\)/.test(ex), 'frames are PNGs from the canvas (straight alpha), numbered with zero padding');
  ok(/EXP\.format==='png' \? 1 : EXP\.repeats/.test(fnSource('exportPlan')), 'a sequence is one loop, never repeated');
  const comp = script.slice(script.indexOf('const COMP_FS'), script.indexOf('let compProg'));
  ok(/uAlpha > \.5/.test(comp) && /as \+ ab\*\(1\. - as\)/.test(comp), 'the layer compositor carries the stack\'s transparency in alpha mode');
  ok(/clearColor\(0, 0, 0, recording && recording\.alpha \? 0 : 1\)/.test(fnSource('drawStack')), 'layers start from transparent, not black, in alpha mode');
})();

/* Shape visualizer (#59) */
section('shape');
{
  const sc = R.SCENES.shape, g = sc.glsl;
  ok(sc && sc.kind === '2d' && R.groupOf('shape') === 'layer', 'Shape is a 2D layer tool');
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'shape')).join() === 'circle,ring,polygon,star,line,cross,rounded square', 'shapes: circle, ring, polygon, star, line, cross, rounded square');
  ok(opts(sc.params.find(d => d[0] === 'repeat')).join() === 'single,grid,radial', 'repeats: single, grid, radial');
  ok(['outline', 'width', 'soft', 'glow', 'sides', 'cols', 'rows', 'count', 'radius', 'stagger', 'colStep'].every(id => sc.params.some(d => d[0] === id)), 'fill / outline, soft edge, glow, grid and radial controls, stagger and colour step');
  // seamless loop: every motion turns a whole number of times (floor(x + .5)) per loop
  for (const id of ['spin', 'ringSpin', 'pulseCycles', 'orbitCycles']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === R.SCENES.gradField.params.find(p => p[0] === 'spin')[6], `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/T\*spin/.test(g) && /T\*floor\(u_ringSpin \+ \.5\)/.test(g) && /T\*pc - o/.test(g) && /T\*oc - o/.test(g), 'all motion runs on T times a whole count');
  ok(/o = u_stagger\*TAU\*i\/N/.test(g), 'stagger is a phase offset by repeat index');
  ok(/pal\(u_offset \+ i\*u_colStep/.test(g), 'colour comes from the palette by repeat index');
  // transparent by default, and it can be
  ok(sc.bg === true && /background\(gl_FragCoord\.xy\/uRes\)/.test(g), 'Shape draws over background(), so it can be transparent');
  ok(R.BANKS.shape.every(p => p.bg.mode === 2), 'every Shape preset has a transparent background');
  ok(R.BANKS.shape.length === 6 && R.MOTION_DEFS.shape.length === 6, 'six presets and six motion sets');
  ok(/for\(int j = 0; j < 64; j\+\+\)/.test(g) && sc.params.find(d => d[0] === 'cols')[3] * sc.params.find(d => d[0] === 'rows')[3] <= 64 && sc.params.find(d => d[0] === 'count')[3] <= 64, 'the repeat loop covers the largest grid and ring');
  ok(Object.values(sc.groups).every(gname => /PARAM_GROUPS = \[[^\]]*'/.test(script) && script.match(/PARAM_GROUPS = \[([^\]]*)\]/)[1].includes(`'${gname}'`)), 'every slider group Shape names is shown in the panel');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'shape')), 'a starter scene layers Shape over another visualizer');
}

/* Lines & grids visualizer (#60) */
section('lines & grids');
{
  const sc = R.SCENES.lines, g = sc.glsl;
  ok(sc && sc.kind === '2d' && R.groupOf('lines') === 'layer', 'Lines & grids is a 2D layer tool');
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'stripes,grid,dots,checkerboard,rings,moiré,room', 'modes: stripes, grid, dots, checkerboard, rings, moiré, room');
  ok(['spacing', 'duty', 'angle', 'soft', 'scroll', 'spin', 'pulse', 'drift', 'angle2', 'ratio'].every(id => sc.params.some(d => d[0] === id)), 'spacing, width / duty, angle, softness; scroll, rotate, spacing pulse, moiré drift');
  // antialiasing: the pixel width is taken once, before any branch, and patterns fade to their average coverage when dense
  const body = g.slice(g.indexOf('vec3 image('));
  ok((g.match(/fwidth/g) || []).length === 1 && body.indexOf('fwidth') < body.indexOf('if('), 'fwidth is called once, before any branch');
  ok(/mix\(c, duty, smoothstep\(\.35, \.8, k\)\)/.test(g) && /PI\*rad\*rad/.test(g) && /mix\(\.5 - \.5\*sq\.x\*sq\.y, \.5/.test(g), 'dense patterns fade to their average coverage instead of aliasing');
  // seamless loop
  for (const id of ['scroll', 'spin', 'pulseCycles', 'driftCycles']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === R.SCENES.gradField.params.find(p => p[0] === 'spin')[6], `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/sc = uPhase\*floor\(u_scroll/.test(g), 'scroll moves by whole periods per loop');
  // ink on paper, or transparent
  ok(sc.bg && sc.bgPaper && /if\(uTransp > \.5\) paper = vec3\(uMatte\)/.test(g), 'paper colour or transparent, like the other ink-on-paper scenes');
  ok(R.BANKS.lines.length === 6 && R.MOTION_DEFS.lines.length === 6, 'six presets and six motion sets');
  ok(R.BANKS.lines.some(p => p.bg.mode === 2) && R.BANKS.lines.some(p => p.bg.mode === 0), 'presets include paper and transparent ones');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'lines' && R.BLENDS[l.blend] === 'Multiply')), 'a starter scene multiplies Lines & grids over another visualizer');
}

/* gradient presets in the Colour section */
section('gradient presets');
{
  const sets = R.GRADIENT_SETS, all = sets.flatMap(([, l]) => l);
  ok(sets.length >= 6 && sets.every(([g, l]) => g && l.length >= 4), 'presets come in families of at least four');
  ok(all.length >= 40, `at least 40 gradient presets (${all.length})`);
  ok(all.every(([n, s]) => n && Array.isArray(s) && s.length >= 2 && s.length <= 8 && s.every(h => /^#[0-9a-f]{6}$/i.test(h))), 'each has a name and 2 to 8 hex stops (the stop editor\'s limits)');
  ok(new Set(all.map(([n]) => n)).size === all.length, 'preset names are unique');
  ok(new Set(all.map(([, s]) => s.join().toLowerCase())).size === all.length, 'no two presets have the same stops');
  ok(Object.values(R.PALS).every(p => all.some(([, s]) => s === p)), 'every built-in palette (PALS) is in the picker');
  // the picker's logic, run with stubs
  const a = script.indexOf('/* Gradient presets: a swatch grid'), b = script.indexOf('function palPresetsUI(');
  ok(a > 0 && b > a, 'picker code found');
  const store = {}, calls = [];
  const c = {GRADIENT_SETS: sets, localStorage: {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }},
    S: {pal: {mode: 1, stops: ['#111111', '#eeeeee']}, g: {stopSoft: .6}},
    palSample: (pal, soft, t) => [t, t, t], rgb2hex: c3 => '#' + c3.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''),
    cancelMorph: () => calls.push('cancel'), buildPanel: () => calls.push('build'), saveHashSoon: () => calls.push('hash')};
  vm.createContext(c);
  vm.runInContext(script.slice(a, b) + ';globalThis.T = {applyGradient, saveGradient, gradCss, ownStops, get users(){ return USER_PALS; }, UPAL_MAX};', c);
  const P = c.T;
  ok(P.gradCss(['#000000', '#ffffff']) === 'linear-gradient(90deg, #000000, #ffffff, #000000)', 'a swatch shows the cyclic gradient, ending where it starts');
  c.S.pal.mode = 0; const src = ['#ff0000', '#00ff00', '#0000ff'];
  P.applyGradient(src);
  ok(c.S.pal.mode === 1 && c.S.pal.stops.join() === src.join() && c.S.pal.stops !== src, 'a click switches to gradient stops and copies the preset\'s stops');
  ok(calls.join() === 'cancel,build,hash', 'it cancels a running morph, rebuilds the panel and saves (so it can be undone)');
  ok(P.saveGradient() && P.users.length === 1 && P.users[0].n === 'Saved 1' && JSON.parse(store['gradientForms.userPals.v1'])[0].stops.join() === src.join(), 'Save keeps the current stops in this browser');
  ok(!P.saveGradient() && P.users.length === 1, 'the same colours are not saved twice');
  c.S.pal.mode = 0;
  ok(P.ownStops().length === 6 && P.ownStops()[0] === '#000000', 'a cosine palette saves as six sampled stops');
  ok(P.saveGradient() && P.users[1].n === 'Saved 2', 'saved gradients are numbered');
  for (let i = 0; i < 40; i++) { c.S.pal.mode = 1; c.S.pal.stops = ['#' + (i + 16).toString(16).padStart(6, '0'), '#ffffff']; P.saveGradient(); }
  ok(P.users.length === P.UPAL_MAX, `at most ${P.UPAL_MAX} saved gradients`);
  // reload: bad entries are dropped
  const c2 = Object.assign({}, c, {localStorage: {getItem: () => JSON.stringify([{n: 'ok', stops: ['#000000', '#ffffff']}, {n: 'bad', stops: ['red']}, null]), setItem() {}}});
  vm.createContext(c2); vm.runInContext(script.slice(a, b) + ';globalThis.U = USER_PALS;', c2);
  ok(c2.U.length === 1 && c2.U[0].n === 'ok', 'malformed saved gradients are ignored on load');
  // wiring
  const ui = fnSource('palPresetsUI');
  ok(/body\.before\(palPresetsUI\(\)\)/.test(fnSource('buildPanel')), 'the picker sits in the Colour section, above the stop editor');
  ok(/aria-pressed/.test(ui) && /stopsKey\(stops\) === cur/.test(ui), 'the swatch matching the current stops is marked');
  ok(/'Saved'/.test(ui) && /USER_PALS\.splice\(i, 1\)/.test(ui) && /Remove ' \+ n/.test(ui), 'saved gradients have their own group, each with a remove button');
}

/* Spectrum / waveform visualizer (#61) */
section('spectrum');
{
  const sc = R.SCENES.spectrum, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'bars,mirrored bars,radial,oscilloscope,circular wave', 'modes: bars, mirrored bars, radial, oscilloscope, circular wave');
  ok(['bars', 'gap', 'smooth', 'caps', 'height', 'colourBy'].every(id => sc.params.some(d => d[0] === id)) && opts(sc.params.find(d => d[0] === 'colourBy')).join() === 'frequency,height', 'bar count, gap, smoothing / fall-off, peak caps, height scale, colour by frequency or height');
  // live audio comes in through a texture; exports and silence use the synthetic loop
  ok(/uniform sampler2D uAudio;/.test(g) && /if\(uAudioOn > \.5\)/.test(g), 'reads live audio from the uAudio texture when it is on');
  ok(/bindSpectrum\(loc\); f\('uAudioOn', \(recording \? recording\.spec : audioActive\(\)\) \? 1 : 0\)/.test(fnSource('sceneUniforms')), 'live audio is off while recording: exports use the baked file, or the seamless synthetic spectrum');
  const syn = g.slice(g.indexOf('float spSynth'), g.indexOf('vec2 spLevel'));
  ok(/cos\(t\*ev\)/.test(syn) && /sin\(t\*ev\)/.test(syn) && /fract\(ph\*bt\)/.test(syn) && /fract\(ph\*bt\*2\. \+ \.5\)/.test(syn), 'the synthetic spectrum loops: noise on a closed path, kicks and hats on whole beats');
  ok(/floor\(u_evolve \+ \.5\)/.test(syn) && /floor\(u_beats \+ \.5\)/.test(syn), 'evolve and beats are rounded');
  ok(/sin\(TAU\*3\.\*x \+ T\*2\.\) \+ \.25\*sin\(TAU\*7\.\*x - T\*3\.\)/.test(g), 'the synthetic waveform moves a whole number of cycles per loop');
  for (const id of ['beats', 'evolve', 'spin']) { const d = sc.params.find(p => p[0] === id); ok(d[4] === 1 && d[6] === R.SCENES.gradField.params.find(p => p[0] === 'spin')[6], `${id} is a whole number`); }
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.spectrum.length === 6 && R.MOTION_DEFS.spectrum.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.spectrum.map(p => p.p.mode)).size === 5, 'the presets cover all five modes');
  // analysis helpers
  const W = 64, fft = 2048, sr = 48000, freq = new Uint8Array(fft / 2);
  freq[Math.round(1000 / (sr / fft))] = 255;   // a 1 kHz tone
  const cols = R.spectrumColumns(freq, sr, fft, W);
  const at = Math.log(1000 / 30) / Math.log(16000 / 30) * W;
  ok(cols.length === W && Math.max(...cols) === 1 && Math.abs(cols.indexOf(1) - at) <= 1.5, `a 1 kHz tone lands on the log axis where it should (column ${cols.indexOf(1)}, expected ~${at.toFixed(1)})`);
  ok(cols.every((v, i) => v === 0 || Math.abs(i - at) < 3), 'and nowhere else');
  const flat = R.spectrumColumns(new Uint8Array(fft / 2).fill(128), sr, fft, W);
  ok(flat.every(v => Math.abs(v - 128 / 255) < 1e-6), 'bass columns narrower than a bin interpolate (no gaps)');
  const wave = new Uint8Array(32).fill(100); wave[5] = 140; wave[4] = 120;
  ok(R.triggerStart(wave) === 5 && R.triggerStart(new Uint8Array(32).fill(200)) === 0, 'the waveform triggers on the first rising zero crossing');
  const A = R.AUDIO, N = R.SPEC_W, one = new Float32Array(N).fill(1), zero = new Float32Array(N);
  A.analyser = null; A.slow.fill(0); A.peak.fill(0); A.hold.fill(0);
  R.spectrumStep(one, .016);
  ok(A.spec[0] === 255 && A.spec[N] === 255 && A.spec[2 * N] === 255, 'rows: level, fall-off and peak all jump up at once');
  R.spectrumStep(zero, .25);
  ok(A.spec[0] === 0 && Math.abs(A.spec[N] - 255 * (1 - .3)) < 2 && A.spec[2 * N] === 255, 'the fall-off row falls ~1.2/s; caps hold');
  R.spectrumStep(zero, .5);
  ok(Math.abs(A.spec[2 * N] - 255 * .7) < 2, 'after the half-second hold the caps fall (~0.6/s)');
  ok(A.specDirty === true, 'new data is uploaded on the next draw');
  ok(/texSubImage2D/.test(fnSource('bindSpectrum')) && /specTex = /.test(fnSource('forgetGLResources')), 'the texture is updated in place, and rebuilt after a lost context');
  // each question put to the graphics card about a handle holds the page up until the browser has drawn everything asked for so far
  ok(!/gl\.is(Texture|Framebuffer|Program|Buffer)\(/.test(script) && /copyFB = settling = null/.test(fnSource('forgetGLResources')), 'drawing never waits to ask whether a texture is still there: a lost context drops them all');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'spectrum')), 'a starter scene uses Spectrum');
}

/* Settled programs: a heavy form's shader with its resting sliders written in (12a-settled.js) */
{
  const code = script.slice(script.indexOf('const SETTLED_FORMS'), script.indexOf('function settledProgram')) + fnSource('settledProgram');
  const LINK = 1, made = [], dropped = [], src = 'uniform float u_a;\nuniform float u_ab;\nuniform float uPhase;\nfloat f(){ return u_a + u_ab; }';
  const world = {gl: {LINK_STATUS: LINK, getProgramParameter: () => world.done, deleteShader() {}, deleteProgram: p => dropped.push(p)}, pscExt: {COMPLETION_STATUS_KHR: 2}, done: false, recording: null, playing: true, VIEW: null, VS: '', liveOn: false, outWin: null, fpsNow: 60, autoRes: () => true, autoIdx: 4, AUTO_STEPS: [.5, .6, .7, .85, 1],
    activeLocs: () => ({}), programSource: () => src, beginProgram: (v, f) => { made.push(f); return {pr: made.length}; }};
  vm.createContext(world); vm.runInContext(code + ';this.R = {SETTLED_FORMS, settledSource, settledProgram, settling: () => settling};', world);
  const {R} = world, sc = {params: [['a'], ['ab']]}, st = {}, P = {pr: 'own'}, at = (t, a, ab) => R.settledProgram('guardian', P, sc, st, {a, ab}, t).pr;
  ok([...R.SETTLED_FORMS].every(id => ctx.SCENES ? ctx.SCENES[id] : script.includes('\n' + id + ': {') || new RegExp(`\\b${id}\\s*[:=]\\s*\\{`).test(script)), 'every form with a settled program exists');
  ok(R.settledSource(src, [['a', 2]]) === src.replace('uniform float u_a;', 'const float u_a = 2.;'), 'a resting slider becomes a constant, and only that one');
  ok(/u_a = 0\.10000000149011612;/.test(R.settledSource(src, [['a', .1]])), 'as the 32-bit number the card would have been given');
  ok(at(0, 1, 0) === 'own' && at(2.9, 1, .2) === 'own' && !made.length, 'nothing is compiled while the sliders have only just come to rest');
  for (let t = 3; t < 6.2; t += .5) at(t, 1, t);
  ok(!made.length, 'nor while the form keeps up');
  world.fpsNow = 30; world.liveOn = true; at(6.2, 1, 6.2); ok(!made.length, 'nor on stage, where the long frame of the change would show');
  world.liveOn = false; at(6.2, 1, 6.2);
  ok(made.length === 1 && /const float u_a = 1\.;/.test(made[0]) && /uniform float u_ab;/.test(made[0]), 'a slider that keeps moving (motion, sound) stays a slider');
  ok(at(6.2, 1, 6.2) === 'own', 'the ordinary program draws until the second one is ready');
  world.done = true;
  ok(at(6.5, 1, 6.5) === 1 && at(7, 1, 7) === 1, 'then the second one does, whatever the moving slider does');
  ok(at(7.1, 1.01, 7) === 'own', 'and the ordinary one is back in the frame in which a written-in number changes');
  ok(at(7.2, 1, 7) === 1, 'the second one is kept for when the slider comes back');
  world.recording = {}; ok(at(7.3, 1, 7) === 'own', 'exports always use the ordinary program'); world.recording = null;
  world.playing = false; ok(at(7.4, 1, 7) === 'own', 'and so does a paused frame'); world.playing = true;
  for (let k = 0, t = 10; k < 3; k++, t += 10) { at(t, 5 + k, 0); at(t + 4, 5 + k, 0); at(t + 4.1, 5 + k, 0); }
  ok(P.settled.length === 2 && dropped.length === 2, 'a form keeps two, and frees the rest');
}

/* Truchet tiles visualizer (#62) */
section('truchet');
{
  const sc = R.SCENES.truchet, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'quarter arcs,diagonals,triangles,multi-scale,multi-scale, joined', 'styles: quarter arcs, diagonals, triangles, multi-scale, and multi-scale joined');
  ok(['lineW', 'fill', 'colSpan', 'flow', 'flips', 'flipDur', 'onBeat', 'beats'].every(id => sc.params.some(d => d[0] === id)), 'line width, fill alternate regions, colour along paths; flips, flip duration, on the beat');
  // seamless: an even number of there-and-back flips, so every tile returns
  const fl = sc.params.find(d => d[0] === 'flips');
  ok(fl[2] % 2 === 0 && fl[3] % 2 === 0 && fl[4] === 2 && fl[5] % 2 === 0, 'the flips slider only offers even counts');
  ok(/n = floor\(u_flips\*\.5 \+ \.5\)\*2\./.test(g), 'the shader rounds flips to an even count (motion can\'t make it odd)');
  ok(/tcDiag\(g, cell \+ vec2/.test(g) && /for\(int k = 0; k < 9; k\+\+\)/.test(g), 'diagonal tiles also draw their neighbours\' line ends, so lines meet cleanly at corners');
  ok(/float r = mod\(s, 2\.\); return r < 1\. \? r : 2\. - r;/.test(g), 'each flip is a quarter turn there and back, so two flips return a tile');
  ok(/float u = uPhase\*n \+ o;/.test(g) && /o = floor\(ho\*m\)\/m/.test(g), 'tiles flip at their own moment, or on beats');
  for (const id of ['spin', 'drift', 'flow', 'beats']) { const d = sc.params.find(p => p[0] === id); ok(d[4] === 1 && d[6] === R.SCENES.gradField.params.find(p => p[0] === 'spin')[6], `${id} is a whole number`); ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`); }
  ok(/cos\(TAU\*\(sp \+ flowPh\)\)/.test(g), 'colour along a path repeats once per tile, so it meets itself where paths join');
  ok(/par = mod\(cell\.x \+ cell\.y \+ flip/.test(g) && /abs\(par - a\)/.test(g), 'alternate regions are two-coloured by grid parity, cross-fading mid-flip');
  ok(/hash12\(cell\*1\.31/.test(g) && /size \*= \.5/.test(g) && /inv = mod\(lvl, 2\.\)/.test(g), 'multi-scale tiles subdivide, each level swapping the fill colours');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.truchet.length === 10 && R.MOTION_DEFS.truchet.length === 6, 'ten presets and six motion sets');
  ok(new Set(R.BANKS.truchet.map(p => p.p.style)).size === 5, 'the presets cover all five styles');
  // multi-scale, joined (#312)
  ok(R.BANKS.truchet.filter(p => p.p.style === 4).length >= 3, 'at least three presets use the joined style');
  ok(sc.hides({style: 4}).join() === 'lineW,colSpan,flow' && [0, 1, 2, 3].every(v => sc.hides({style: v}).join() === 'tint'), 'sliders that do nothing in a style are hidden');
  ok([...sc.hides({style: 4}), ...sc.hides({style: 0})].every(id => sc.params.some(d => d[0] === id)), 'the hidden sliders exist');
  ok(/if\(st > 3\.5\)/.test(g) && /tcWrap\(vec2 c, float k\)\{ float n = abs\(floor\(u_drift \+ \.5\)\)/.test(g), 'joined tiles repeat after the tiles drifted in a loop, so drift closes');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'truchet')), 'a starter scene uses Truchet tiles');
}

/* Lissajous / spirograph visualizer (#63) */
section('lissajous');
{
  const sc = R.SCENES.lissajous, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'Lissajous,spirograph,harmonograph,rose', 'modes: Lissajous, spirograph, harmonograph, rose');
  ok(sc.group === 'layer' && sc.bg === true, 'a layer tool drawn over the background');
  ok(['lineW', 'glow', 'trail', 'taper', 'repeats', 'repPhase', 'repScale', 'repRot', 'ring', 'wheel', 'pen', 'decay', 'detune'].every(id => sc.params.some(d => d[0] === id)), 'line width, glow, trail, repeats with offsets, spirograph R/r/d, harmonograph decay/detune');
  // seamless: whole-number frequencies and whole turns per loop
  for (const id of ['a', 'b', 'ring', 'wheel', 'swings', 'phaseCycles', 'spin', 'trailCycles', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/tTot = TAU\*r\/g/.test(g) && /float ljGcd/.test(g), 'the spirograph runs until the wheel returns (r / gcd(R, r) turns), so it closes');
  ok(/mod\(A\*B, 2\.\) > \.5 \? PI\*B : TAU\*B/.test(g), 'the rose runs a full period (πd when n·d is odd, 2πd otherwise)');
  ok(/float dl = TAU\*\(u_phase \+ uPhase\*floor\(u_phaseCycles \+ \.5\)/.test(g), 'the phase turns a whole number of times per loop');
  ok(/fract\(uPhase\*floor\(u_trailCycles \+ \.5\)/.test(g), 'the trail laps the curve a whole number of times per loop');
  ok(/open && tw < mod\(t - dt, tTot\)/.test(g), 'the harmonograph (an open curve) never joins its two ends');
  ok(/r = min\(floor\(u_wheel \+ \.5\), R - 1\.\)/.test(g), 'the wheel is always smaller than the ring');
  ok(/clamp\(floor\(u_detail\*fs\*vis\), 8\., 1023\.\)/.test(g) && /k < 1024/.test(g), 'segment count follows the curve\'s complexity, within the loop bound');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.lissajous.length === 6 && R.MOTION_DEFS.lissajous.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.lissajous.map(p => p.p.mode)).size === 4, 'the presets cover all four modes');
  ok(R.BANKS.lissajous[0].bg.mode === 2, 'transparent background by default');
  ok(R.BANKS.lissajous.some(p => p.p.trail < 1) && R.BANKS.lissajous.some(p => p.p.repeats > 1), 'presets show the trail and repeats');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'lissajous')), 'a starter scene uses Lissajous / spirograph');
}

/* Maw: a carnivorous 3D bloom */
section('maw');
{
  const sc = R.SCENES.maw, g = sc.glsl;
  ok(sc.kind === '3d' && sc.custom === true && R.groupOf('maw') === 'forms', 'a custom-shaded 3D form');
  ok(['teeth', 'cilia', 'innerBloom', 'dripSize', 'evert', 'snap', 'swallow', 'sss', 'wet'].every(id => sc.params.some(d => d[0] === id)), 'teeth, cilia, an inner bloom, drips, turning inside out, snap, swallowing, translucency, wetness');
  // seamless: every motion is a whole number of cycles per loop
  for (const id of ['evertCycles', 'breatheCycles', 'swallowCycles', 'writheCycles', 'dripCycles', 'spinCycles', 'innerSpin', 'swayCycles', 'nodCycles', 'pulseCycles', 'beats']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/u_evert\*\(\.5 - \.5\*cos\(T\*floor\(u_evertCycles \+ \.5\)\)\)/.test(g), 'turning inside out is a cosine of whole cycles: closed at the start and end of the loop');
  ok(/s\*2\. - uPhase\*floor\(u_swallowCycles \+ \.5\)/.test(g), 'swallowing rings travel down the throat a whole number of times per loop');
  ok(/fract\(uPhase\*floor\(u_dripCycles \+ \.5\) \+ hash11\(pid/.test(g), 'each petal\'s drip runs a whole number of times per loop, at its own offset');
  ok(/pow\(\.5 \+ \.5\*cos\(TAU\*\(along\*2\. \+ uPhase\*floor\(u_pulseCycles \+ \.5\)\)\), 4\.\)/.test(g), 'the vein pulse runs toward the throat in whole cycles');
  // correctness of the distance field: a culled part reports a lower bound, with a margin so it never fakes a hit
  ok(/if\(lq > Rp \+ \.1\) res\.x = lq - Rp;/.test(g) && /length\(qc\) > Rc \+ \.1\) res\.x = min\(res\.x, length\(qc\) - Rc\)/.test(g) && /length\(qi\) > Ri \+ \.1\) res\.x = min\(res\.x, length\(qi\) - Ri\)/.test(g), 'petals, cilia and the inner bloom are skipped far away, reporting their bounding distance');
  ok(/petalRing\(qi,/.test(g) && g.startsWith(R.SCENES.flower.glsl.slice(0, 200)), 'the inner bloom reuses the flower head library');
  ok(!/SCENE_BG|background\(/.test(g), 'no background of its own, so the transparent background renders in one pass');
  ok(/vec2 pb = rot\(-tilt\)/.test(g) && /mwStem\(p\.y, PB\)/.test(g), 'the stem bends to meet the bottom of the pod, whatever the head tilt');
  ok(R.BANKS.maw.length === 6 && R.MOTION_DEFS.maw.length === 6, 'six presets and six motion sets');
  const bank = Object.fromEntries(R.BANKS.maw.map(p => [p.name, p.p]));
  ok(bank['Full eversion'].evert === 1 && bank.Snap.snap > 0 && bank.Abyss.headTilt > 1.3, 'presets show the eversion, the snap and the view down the throat');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'maw')), 'a starter scene uses Maw');
}

/* Julia set morph visualizer (#64) */
section('julia');
{
  const sc = R.SCENES.julia, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'Julia,Mandelbrot', 'modes: Julia, Mandelbrot');
  ok(opts(sc.params.find(d => d[0] === 'path')).join() === 'circle,cardioid edge,period-2 bulb edge', 'c paths: circle, cardioid edge, period-2 bulb edge');
  ok(opts(sc.params.find(d => d[0] === 'colourBy')).join() === 'smooth iterations,point trap,line trap,circle trap', 'colour by smooth iterations or a point, line or circle orbit trap');
  ok(['pcx', 'pcy', 'radius', 'iters', 'zoom', 'angle', 'depth'].every(id => sc.params.some(d => d[0] === id)), 'path centre and radius, iterations, zoom, rotation, Mandelbrot zoom depth');
  for (const id of ['pathCycles', 'spin', 'zoomCycles', 'flow', 'iters']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // seamless: c laps a closed path, the Mandelbrot zoom goes in and comes back out
  ok(/TAU\*\(u_pathStart \+ uPhase\*floor\(u_pathCycles \+ \.5\)\)/.test(g), 'c laps its path a whole number of times per loop');
  ok(/\.5 - \.5\*cos\(T\*floor\(u_zoomCycles \+ \.5\)\)/.test(g), 'the Mandelbrot zoom goes in and returns, whole cycles per loop');
  ok(/log2\(log2\(dot\(z, z\)\)\)/.test(g), 'smooth (continuous) iteration count');
  ok(/k < 400/.test(g) && sc.params.find(d => d[0] === 'iters')[3] <= 400, 'iterations stay within the loop bound');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.julia.length === 6 && R.MOTION_DEFS.julia.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.julia;
  ok(new Set(B.map(p => p.p.mode)).size === 2 && new Set(B.filter(p => !p.p.mode).map(p => p.p.path)).size === 3 && new Set(B.map(p => p.p.colourBy)).size === 4, 'the presets cover both modes, all three paths and all four colourings');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'julia')), 'a starter scene uses Julia set morph');
}

/* flyers (Gradient Flyers): looks, layouts, seamless loops, wiring */
section('flyers');
{
  const hexOk = h => /^#[0-9a-f]{6}$/i.test(h);
  ok(R.FLYER_LOOKS.length === 12 && R.FLYER_LOOKS.map(l => l.layout).join() === Object.keys(R.FLYER_LAYOUTS).join(), 'twelve ready-made flyer looks, one per layout');
  ok(new Set(R.FLYER_LOOKS.map(l => l.layers[0].vis)).size >= 8, 'the looks sit on different visuals');
  for (const look of R.FLYER_LOOKS) {
    ok(!!R.FLYER_LAYOUTS[look.layout], `${look.name}: unknown layout ${look.layout}`);
    const loopDef = R.GLOBAL.find(d => d[0] === 'loop');
    ok(look.loop >= loopDef[2] && look.loop <= loopDef[3], `${look.name}: loop ${look.loop} outside the slider`);
    look.layers.forEach((l, i) => {
      const sc = R.SCENES[l.vis];
      ok(!!sc, `${look.name}: unknown visualizer ${l.vis}`); if (!sc) return;
      ok((l.preset || 0) < R.BANKS[l.vis].length, `${look.name}: ${l.vis} has no preset ${l.preset}`);
      const ids = new Map(sc.params.map(p => [p[0], p]));
      for (const [k, v] of Object.entries(l.p || {})) { const d = ids.get(k); ok(!!d && v >= d[2] && v <= d[3], `${look.name}: ${l.vis}.${k} = ${v} unknown or out of range`); }
      for (const [k, v] of Object.entries(l.g || {})) { const d = R.GLOBAL.find(g => g[0] === k); ok(!!d && v >= d[2] && v <= d[3], `${look.name}: global ${k} = ${v} unknown or out of range`); }
      ok(!l.pal || (l.pal.length >= 2 && l.pal.length <= 8 && l.pal.every(hexOk)), `${look.name}: gradient stops must be 2-8 hex colours`);
      ok(i > 0 || !R.isFx(l.vis), `${look.name}: an effect can't be the bottom layer`);
    });
  }
  ok(R.FLYER_FIELDS.every(([k]) => typeof R.FLYER_DEFAULT[k] === 'string') && Object.keys(R.FLYER_DEFAULT).length === R.FLYER_FIELDS.length, 'every show detail has a field and a default');
  const d = R.FLYER_DEFAULT;
  ok(/Baseck/.test(d.heads) && /Xanopticon/.test(d.heads) && /Collapse/.test(d.venue) && /Dec 12 2026/.test(d.date) && d.tickets === 'https://mnmlevents.com/baseck', 'the shipped details are the Dec 12 Baseck × Xanopticon show at Collapse');
  ok(/Live \+ DJ sets all night/.test(d.extra) && /Free water!/.test(d.details) && /Cutups' 50th/.test(d.banner), 'the extra details from the event notes ship too (all-night sets, free water, Cutups\' 50th)');
  ok(/FLYER_OLD_DEFAULTS\[k\] \|\| \[\]\)\.includes\(v\)/.test(script), 'a saved flyer still on an old default picks up the new one');
  ok(R.flyerHeads({heads: 'A | x\n\n  B  \nC|y|z'}).map(h => h.name + '/' + h.tag).join() === 'A/x,B/,C/y', 'headliner lines parse as "Name | tag", skipping blanks');
  // a recording 2D context: every call and property write, with a crude text width
  function mockCtx() {
    const log = [], st = {font: '10px x', textAlign: 'start', letterSpacing: '0px'}, stack = [], imgs = [];
    let tx = 0, ty = 0; const tstack = [];   // translation only: rotations and scales here are slight
    const size = () => parseFloat((/([\d.]+)px/.exec(st.font) || [0, 10])[1]);
    const grad = {addColorStop() {}};
    const target = {
      measureText: t => ({width: [...String(t)].length*size()*.6 + [...String(t)].length*parseFloat(st.letterSpacing || 0)}),
      createLinearGradient: (...a) => { log.push(['grad', ...a]); return grad; },
      save: () => { stack.push(Object.assign({}, st)); tstack.push([tx, ty]); log.push(['save']); }, restore: () => { Object.assign(st, stack.pop() || {}); [tx, ty] = tstack.pop() || [0, 0]; log.push(['restore']); },
      translate: (x, y) => { tx += x; ty += y; log.push(['translate', x, y]); },
      drawImage: (...a) => { log.push(['drawImage', ...a]); const b = a.length >= 9 ? a.slice(5, 9) : a.slice(1, 5); imgs.push({src: a[0], x: b[0] + tx, y: b[1] + ty, w: b[2], h: b[3]}); },
    };
    const texts = [];
    const ctx = new Proxy(target, {
      get(t, k) {
        if (k in t) return t[k];
        if (k in st) return st[k];
        return (...a) => { log.push([k, ...a]); if (k === 'fillText' || k === 'strokeText') texts.push({t: String(a[0]), x: a[1] + tx, y: a[2] + ty, align: st.textAlign, w: target.measureText(a[0]).width, stroke: k === 'strokeText'}); };
      },
      set(t, k, v) { st[k] = v; log.push(['=' + String(k), v]); return true; },
      has(t, k) { return k === 'letterSpacing' || k in t || k in st; },
    });
    return {ctx, log, texts, imgs};
  }
  const fl = {on: true, layout: 'signal', fields: Object.assign({}, d)};
  const frame = (layout, W, H, p) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, p, Object.assign({}, fl, {layout})); return m; };
  // distance between two frames' call logs: changed numbers (relative to the frame), changed strings, changed structure
  function dist(a, b, W) {
    let dd = Math.abs(a.length - b.length)*10;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const x = a[i], y = b[i];
      if (x[0] !== y[0] || x.length !== y.length) { dd += 10; continue; }
      for (let j = 1; j < x.length; j++) {
        if (typeof x[j] === 'number' && typeof y[j] === 'number') dd += Math.abs(x[j] - y[j])/W;
        else if (x[j] !== y[j] && typeof x[j] !== 'object') dd += 1;
      }
    }
    return dd;
  }
  const sizes = [[1080, 1920], [1080, 1350], [1080, 1080], [1920, 1080]];
  for (const layout of Object.keys(R.FLYER_LAYOUTS)) {
    for (const [W, H] of sizes) {
      let m = null;
      try { m = frame(layout, W, H, .2); } catch (e) { ok(false, `${layout} ${W}×${H} threw: ${e.message}`); continue; }
      const all = m.texts.map(t => t.t.toUpperCase()).join('\n') + '\n' + m.texts.filter(t => t.stroke).map(t => t.t.toUpperCase()).join('');   // letter-by-letter type (bouncing names) is stroked once per letter
      ok(['BASECK', 'XANOPTICON', 'COLLAPSE', 'DEC 12', 'MNMLEVENTS.COM/BASECK', '$20', '21+'].every(w => all.includes(w)), `${layout} ${W}×${H}: names, venue, date, tickets and entry all appear`);
      // centred and left-set type fits the frame (tickers and falling glyphs run off it on purpose; the glitch slices are briefly offset)
      const over = m.texts.filter(t => t.t.length > 1 && !/✦/.test(t.t) && (t.align === 'center' ? t.w > W*.97 : t.align === 'left' ? t.x + t.w > W*1.005 : false));
      ok(!over.length, `${layout} ${W}×${H}: type runs past the frame: ${over.slice(0, 3).map(t => t.t).join(' | ')}`);
    }
    // the loop's last frame leads into its first as smoothly as any two neighbouring frames
    const W = 1080, H = 1350, N = 48, frames = [];
    for (let i = 0; i < N; i++) frames.push(frame(layout, W, H, i/N).log);
    let worst = 0; for (let i = 0; i + 1 < N; i++) worst = Math.max(worst, dist(frames[i], frames[i + 1], W));
    const wrap = dist(frames[N - 1], frames[0], W);
    ok(wrap <= worst*1.25 + 1e-9, `${layout}: the loop seam jumps (${wrap.toFixed(2)} vs at most ${worst.toFixed(2)} between neighbours)`);
    ok(dist(frame(layout, W, H, .37).log, frame(layout, W, H, 1.37).log, W) < 1e-6, `${layout}: phase is periodic`);
    ok(dist(frame(layout, W, H, .37).log, frame(layout, W, H, .37).log, W) === 0, `${layout}: the same phase draws the same frame`);
  }
  // logos and photos: a logo replaces the headliner's name, a photo sits beside it, both inside the frame and on the loop
  {
    const logo = {width: 800, height: 395, tag: 'logo'}, photo = {width: 640, height: 640, tag: 'photo'};
    const mk = (w, h) => ({width: w, height: h, tag: 'canvas', getContext: () => ({drawImage() {}, fillRect() {}, globalCompositeOperation: '', fillStyle: ''})});
    const assets = () => ({logo: i => i === 0 ? logo : null, photo: i => i < 2 ? photo : null, mk, cache: new WeakMap()});
    const iframe = (layout, W, H, p, extra) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, p, Object.assign({}, fl, {layout}, extra || {}), assets()); return m; };
    const draws = m => m.imgs;
    const headLayouts = Object.keys(R.FLYER_LAYOUTS).filter(k => k !== 'illustrated');   // Illustrated uses the art slot instead
    for (const layout of headLayouts) {
      for (const [W, H] of sizes) {
        let m = null;
        try { m = iframe(layout, W, H, .2); } catch (e) { ok(false, `${layout} ${W}×${H} with images threw: ${e.message}`); continue; }
        const tx = m.texts.filter(t => !/✦/.test(t.t)), all = tx.map(t => t.t).join('\n') + '\n' + tx.filter(t => t.stroke).map(t => t.t).join('');   // tickers list every name on purpose
        ok(!all.replace(/MNMLEVENTS\.COM\/BASECK/g, '').includes('BASECK') && all.includes('XANOPTICON') && all.includes('LOS ANGELES'), `${layout} ${W}×${H}: Baseck's logo stands in for the name; the tag and Xanopticon's name stay type`);
        const d = draws(m);
        ok(d.some(x => x.src === logo || x.src.tag === 'canvas') && d.filter(x => x.w > 20).length >= 3, `${layout} ${W}×${H}: the logo and both photos are drawn`);
        const out = d.filter(x => x.x < -W*.03 || x.y < -H*.03 || x.x + x.w > W*1.03 || x.y + x.h > H*1.03);
        ok(!out.length, `${layout} ${W}×${H}: an image runs off the frame (${out.slice(0, 2).map(x => [x.x, x.y, x.w, x.h].map(Math.round).join(',')).join(' | ')})`);
        const over = m.texts.filter(t => t.t.length > 1 && !/✦/.test(t.t) && (t.align === 'center' ? t.w > W*.97 : t.align === 'left' ? t.x + t.w > W*1.005 : false));
        ok(!over.length, `${layout} ${W}×${H} with images: type runs past the frame: ${over.slice(0, 3).map(t => t.t).join(' | ')}`);
      }
      const W = 1080, H = 1350, N = 48, frames = [];
      for (let i = 0; i < N; i++) frames.push(iframe(layout, W, H, i/N).log);
      let worst = 0; for (let i = 0; i + 1 < N; i++) worst = Math.max(worst, dist(frames[i], frames[i + 1], W));
      ok(dist(frames[N - 1], frames[0], W) <= worst*1.25 + 1e-9, `${layout} with images: the loop seam jumps`);
      const noLogo = iframe(layout, W, H, .2, {useLogos: false}), noPhoto = iframe(layout, W, H, .2, {usePhotos: false, useLogos: false});
      ok(noLogo.texts.map(t => t.t).join('').replace(/\n/g, '').includes('BASECK') || noLogo.texts.filter(t => t.stroke).map(t => t.t).join('').includes('BASECK'), `${layout}: with logos off, the name is set in type again`);
      ok(dist(noPhoto.log, frame(layout, W, H, .2).log, W) === 0, `${layout}: with logos and photos off, it draws exactly the type-only flyer`);
    }
    ok(dist(frame('signal', 1080, 1350, .2).log, (()=>{ const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, .2, Object.assign({}, fl), {logo: () => null, photo: () => null, mk, cache: new WeakMap()}); return m.log; })(), 1080) === 0, 'with no images in any slot a layout draws the type-only flyer');
    // "Fit layout to images": frames take the photo's shape, square logos grow, rows still fit, the loop still closes
    {
      const tall = {width: 480, height: 720}, sq = {width: 400, height: 400};
      const fitAssets = () => ({logo: i => i === 0 ? sq : null, photo: i => i < 2 ? tall : null, mk, cache: new WeakMap()});
      const ff = (layout, W, H, p, extra) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, p, Object.assign({}, fl, {layout}, extra || {}), fitAssets()); return m; };
      const portrait = m => m.imgs.some(x => x.w > 20 && x.h/x.w > 1.15 && x.h/x.w < 1.7);
      const logoArea = m => Math.max(0, ...m.imgs.filter(x => Math.abs(x.w - x.h) < 1).map(x => x.w*x.h));
      for (const layout of headLayouts) {
        ok(!portrait(ff(layout, 1080, 1350, .2)) && portrait(ff(layout, 1080, 1350, .2, {fit: true})), `${layout}: fit gives a portrait photo a portrait frame (and off, a square one)`);
        const a0 = logoArea(ff(layout, 1080, 1350, .2, {usePhotos: false})), a1 = logoArea(ff(layout, 1080, 1350, .2, {usePhotos: false, fit: true}));
        ok(a1 > a0*1.3, `${layout}: fit sizes a square logo up by area (${Math.round(a0)} → ${Math.round(a1)})`);
        for (const [W, H] of sizes) {
          let m = null;
          try { m = ff(layout, W, H, .2, {fit: true}); } catch (e) { ok(false, `${layout} ${W}×${H} fitted threw: ${e.message}`); continue; }
          const out = m.imgs.filter(x => x.x < -W*.03 || x.y < -H*.03 || x.x + x.w > W*1.03 || x.y + x.h > H*1.03);
          ok(!out.length, `${layout} ${W}×${H} fitted: an image runs off the frame`);
          const over = m.texts.filter(t => t.t.length > 1 && !/✦/.test(t.t) && (t.align === 'center' ? t.w > W*.97 : t.align === 'left' ? t.x + t.w > W*1.005 : false));
          ok(!over.length, `${layout} ${W}×${H} fitted: type runs past the frame: ${over.slice(0, 3).map(t => t.t).join(' | ')}`);
          // headliner blocks keep clear of each other: Xanopticon's name sits below Baseck's logo
          const xa = m.texts.find(t => t.t === 'XANOPTICON'), lg = m.imgs.filter(x => Math.abs(x.w - x.h) < 1 && x.w > 40).sort((a, b) => b.w - a.w)[0];
          ok(!xa || !lg || xa.y > lg.y + lg.h, `${layout} ${W}×${H} fitted: the second headliner overlaps the first one's logo`);
        }
        const N = 48, frames = [];
        for (let i = 0; i < N; i++) frames.push(ff(layout, 1080, 1350, i/N, {fit: true}).log);
        let worst = 0; for (let i = 0; i + 1 < N; i++) worst = Math.max(worst, dist(frames[i], frames[i + 1], 1080));
        ok(dist(frames[N - 1], frames[0], 1080) <= worst*1.25 + 1e-9, `${layout} fitted: the loop seam jumps`);
      }
      ok(/FLYER\.fit = !FLYER\.fit/.test(fnSource('buildFlyerImages')) && /id="flFit"/.test(fnSource('buildFlyerImages')), 'the Images section has a "Fit layout to images" button that toggles fit');
      ok(/fit: fl\.fit === true/.test(fnSource('drawFlyer')), 'fit reaches the layouts only when it is switched on');
    }
    // Terminal in every shape: a logo's tag line clears the next name, and the first line clears the title bar
    for (const [W, H] of sizes) {
      const sc = Math.min(W, H*.8)/1000, m = iframe('terminal', W, H, .2);
      const tag = m.texts.find(t => t.t.includes('LOS ANGELES')), xa = m.texts.find(t => t.t === 'XANOPTICON');
      ok(tag && xa && xa.y - tag.y > 50*sc, `Terminal ${W}×${H}: Baseck's tag line crowds XANOPTICON (${tag && xa ? Math.round(xa.y - tag.y) : '?'} px apart)`);
      const fm = frame('terminal', W, H, .2), top = fm.texts.find(t => t.t.startsWith('// '));
      const barCall = fm.log.find(c => c[0] === 'fillRect' && Math.abs(c[4] - 2*sc) < 1e-6 && c[3] > W/2), bar = barCall ? barCall[2] + barCall[4] : Infinity;   // the amber rule under the title bar
      ok(top && top.y - 14*sc > bar, `Terminal ${W}×${H}: the first line runs into the window's title bar`);
    }
    // Illustrated: the art is the hero, inside the frame, with the details it lacks set as type around it
    {
      const art = {width: 1672, height: 941};
      const af = (W, H, p, a) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, p, Object.assign({}, fl, {layout: 'illustrated'}), {logo: () => null, photo: () => null, art: () => a, mk, cache: new WeakMap()}); return m; };
      for (const [W, H] of sizes) {
        const m = af(W, H, .2, art), all = m.texts.map(t => t.t).join('\n'), a = m.imgs.filter(x => x.src === art);
        ok(a.length >= 1 && a[0].w > W*.5, `Illustrated ${W}×${H}: the illustration is drawn large`);
        ok(a.every(x => x.x > -W*.03 && x.y > -H*.03 && x.x + x.w < W*1.03 && x.y + x.h < H*1.03), `Illustrated ${W}×${H}: the illustration stays inside the frame`);
        ok(['MNMLEVENTS.COM/BASECK', '$20', '21+', 'DOORS 9:30', 'FREE WATER!', 'LIVE + DJ SETS ALL NIGHT', "CUTUPS' 50TH"].every(w => all.includes(w)), `Illustrated ${W}×${H}: doors, entry, tickets, the extras and the banner are set around the art`);
        ok(!all.replace(/MNMLEVENTS\.COM\/BASECK/g, '').includes('BASECK'), `Illustrated ${W}×${H}: the names are left to the art`);   // the ticket link names the show
        const over = m.texts.filter(t => t.t.length > 1 && t.align === 'center' && t.w > W*.97);
        ok(!over.length, `Illustrated ${W}×${H}: type runs past the frame: ${over.map(t => t.t).join(' | ')}`);
      }
      const N = 48, frames = [];
      for (let i = 0; i < N; i++) frames.push(af(1080, 1350, i/N, art).log);
      let worst = 0; for (let i = 0; i + 1 < N; i++) worst = Math.max(worst, dist(frames[i], frames[i + 1], 1080));
      ok(dist(frames[N - 1], frames[0], 1080) <= worst*1.25 + 1e-9, 'Illustrated with art: the loop seam jumps');
      ok(R.FLYER_SLOT.test('art') && !R.FLYER_SLOT.test('art0'), 'the illustration has its own image slot');
      ok(/slot\('art', null, 'illustration'\)/.test(fnSource('buildFlyerImages')), 'the Images section has an Illustration slot');
      ok(/'art'/.test(fnSource('flyerImagesOrTimeout')), 'exports wait for the illustration too');
    }
    // duotone: brightness runs through the stops, black to the first and white to the last
    const px = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]); let put = null;
    const dc = {width: 2, height: 1, getContext: () => ({drawImage() {}, getImageData: () => ({data: px}), putImageData: d => { put = d.data; }})};
    R.fduo({mk: () => dc, cache: new WeakMap()}, photo, ['#102030', '#ff0000', '#f0e0d0'], 2, 1);
    ok(put && put[0] === 0x10 && put[1] === 0x20 && put[2] === 0x30 && Math.abs(put[4] - 0xf0) <= 3 && Math.abs(put[6] - 0xd0) <= 3, 'a duotone maps black to the first stop and white to the last');
    const cache = new WeakMap(); let made = 0; const A1 = {mk: (w, h) => { made++; return mk(w, h); }, cache};
    R.ftint(A1, logo, '#ff0000'); R.ftint(A1, logo, '#ff0000'); R.ftint(A1, logo, '#00ff00');
    ok(made === 2, 'treated images are made once per image and colour');
    // slots: a viewer's choice beats the show pack, '' means none, and only image data URLs get through
    const good = 'data:image/png;base64,iVBORw0KGgo=', good2 = 'data:image/jpeg;base64,/9j/4AAQ';
    const imgs0 = R.FLYER.images; R.FLYER.images = {};
    R.FLYER_PACK.images.logo0 = good; ok(R.flyerImageUrl('logo0') === good, 'the show pack supplies a slot');
    R.FLYER.images.logo0 = good2; ok(R.flyerImageUrl('logo0') === good2, "the viewer's own image wins over the pack");
    R.FLYER.images.logo0 = ''; ok(R.flyerImageUrl('logo0') === null, "'' turns a pack image off");
    R.FLYER.images.logo0 = 'javascript:alert(1)'; ok(R.flyerImageUrl('logo0') === null, 'anything but an image data URL is ignored');
    R.FLYER_PACK.images.photo3 = 'https://example.com/x.png'; ok(R.flyerImageUrl('photo3') === null, 'the pack is held to image data URLs too');
    delete R.FLYER_PACK.images.logo0; delete R.FLYER_PACK.images.photo3; R.FLYER.images = imgs0;
    ok(R.FLYER_SLOT.test('logo0') && R.FLYER_SLOT.test('photo3') && !R.FLYER_SLOT.test('photo4') && !R.FLYER_SLOT.test('logo') && !R.FLYER_SLOT.test('__proto__'), 'image slots are logo0-3 and photo0-3');
    // wiring
    ok(/drawFlyer\(flyerCtx, w, h, ph, FLYER, flyerAssets, boxes\)/.test(fnSource('drawFlyerOverlay')), 'the overlay hands the layouts their images');
    ok(/await flyerImagesOrTimeout\(/.test(fnSource('startExport')), 'exports wait (briefly) for the logos and photos to decode');
    const sp = fnSource('loadShowPack');
    ok(/fetch\('show-pack\.json'/.test(sp) && /FLYER_SLOT\.test\(k\)/.test(sp) && /SAFE_IMAGE\.test\(v\)/.test(sp), 'the show pack is fetched beside the page and only valid image slots are taken from it');
    ok(/flyerGen\+\+/.test(fnSource('flyerImg')), 'a decoded image redraws the flyer');
    ok(fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8').split('\n').includes('show-pack.json'), "the show pack (artists' photos) stays out of the public repo");
  }
  { const m = frame('terminal', 1080, 1350, 0), all = m.texts.map(t => t.t).join('\n'); ok(all.includes('BASECK') && all.includes('XANOPTICON'), 'Terminal waveform: a still at phase 0 shows the names fully typed'); }
  /* text layouts that adapt to the frame, and banner / badge / tagline in any look (#209) */
  {
    const ARR = Object.keys(R.FLYER_ARRANGE), LAY = Object.keys(R.FLYER_LAYOUTS);
    const af = (layout, W, H, p, extra, assets) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, p, Object.assign({}, fl, {layout}, extra || {}), assets); return m; };
    const words = m => m.texts.map(t => t.t).join('\n').toUpperCase() + '\n' + m.texts.filter(t => t.stroke).map(t => t.t).join('').toUpperCase();
    ok(ARR.join() === 'stack,lower,split,card' && ARR.every(k => R.FLYER_ARRANGE[k].name && R.FLYER_ARRANGE[k].hint), 'four text layouts, each named and explained');
    // the regions adapt to the frame's shape
    const rg = (k, W, H) => R.flyerRegions(k, W, H);
    for (const k of ARR) for (const [W, H] of sizes) {
      const rs = rg(k, W, H);
      ok(rs.length >= 1 && rs.every(r => r.x >= 0 && r.y >= 0 && r.x + r.w <= W + 1e-6 && r.y + r.h <= H + 1e-6 && r.w > W*.3 && r.h > H*.3), `${k} ${W}×${H}: regions sit inside the frame and are big enough to hold type`);
      ok(rs.flatMap(r => r.groups).sort().join() === 'info,lineup', `${k} ${W}×${H}: the line-up and the details each have exactly one place`);
    }
    { const w = rg('split', 1920, 1080), t = rg('split', 1080, 1920);
      ok(w.length === 2 && w[0].groups.join() === 'lineup' && w[1].x >= 1920/2 - 1e-6 && Math.abs(w[0].y - w[1].y) < 1e-6, 'Split: side by side in a wide frame, line-up on the left');
      ok(t.length === 2 && t[1].y - (t[0].y + t[0].h) > 1920*.1, 'Split: top and bottom in a tall frame, with the visual showing between'); }
    ok(rg('lower', 1080, 1920)[0].y >= 1920*.3 && rg('lower', 1920, 1080)[0].x >= 1920*.4, 'Lower: the lower part of a tall frame, a column on the right of a wide one');
    ok(['tall', 'square', 'wide'].every((sh, i) => { const [W, H] = [[1080, 1920], [1080, 1080], [1920, 1080]][i], r = rg('card', W, H)[0]; return r.x > 0 && r.y > 0 && r.x + r.w < W && r.y + r.h < H; }), 'Card: an inset card in every shape');
    ok(rg('nope', 1080, 1350).length === 1 && rg('nope', 1080, 1350)[0].w === 1080, 'an unknown text layout is one full column');
    // every look in every text layout and shape: all the details, type inside the frame, each group in its region
    const logo = {width: 800, height: 395}, photo = {width: 640, height: 640}, mk = (w, h) => ({width: w, height: h, tag: 'canvas', getContext: () => ({drawImage() {}, fillRect() {}})});
    const imgs = () => ({logo: i => i === 0 ? logo : null, photo: i => i < 2 ? photo : null, art: () => null, mk, cache: new WeakMap()});
    for (const layout of LAY) for (const arrange of ARR.slice(1)) for (const [W, H] of sizes) {
      let m = null;
      try { m = af(layout, W, H, .2, {arrange}); } catch (e) { ok(false, `${layout} ${arrange} ${W}×${H} threw: ${e.message}`); continue; }
      const all = words(m);
      ok(['BASECK', 'XANOPTICON', 'COLLAPSE', 'DEC 12', 'MNMLEVENTS.COM/BASECK', '$20', '21+'].every(w => all.includes(w)), `${layout} ${arrange} ${W}×${H}: names, venue, date, tickets and entry all appear`);
      const over = m.texts.filter(t => t.t.length > 1 && !/✦/.test(t.t) && (t.align === 'center' ? t.w > W*.97 || t.x - t.w/2 < -W*.03 || t.x + t.w/2 > W*1.03 : t.align === 'left' ? t.x + t.w > W*1.005 : false));
      ok(!over.length, `${layout} ${arrange} ${W}×${H}: type runs past the frame: ${over.slice(0, 3).map(t => t.t).join(' | ')}`);
      const rs = rg(arrange, W, H), info = rs.find(r => r.groups.includes('info')), venue = m.texts.find(t => t.t === 'COLLAPSE · PITTSBURGH');
      if (venue && layout !== 'illustrated') ok(venue.y >= info.y - 1 && venue.y <= info.y + info.h + 1 && venue.x >= info.x - 1 && venue.x <= info.x + info.w + 1, `${layout} ${arrange} ${W}×${H}: the venue sits in the details' region`);
      if (arrange !== 'card') {
        const mi = af(layout, W, H, .2, {arrange}, imgs()), out = mi.imgs.filter(x => x.x < -W*.03 || x.y < -H*.03 || x.x + x.w > W*1.03 || x.y + x.h > H*1.03);
        ok(!out.length, `${layout} ${arrange} ${W}×${H} with images: an image runs off the frame`);
        if (arrange === 'split' && W > H && layout !== 'illustrated') ok(mi.imgs.filter(x => x.w > 20).every(x => x.x + x.w <= W/2 + W*.02), `${layout} split ${W}×${H}: the headliners' images stay in the line-up's half`);
      }
    }
    for (const layout of LAY) {   // still seamless when split up
      const N = 48, frames = []; for (let i = 0; i < N; i++) frames.push(af(layout, 1920, 1080, i/N, {arrange: 'split'}).log);
      let worst = 0; for (let i = 0; i + 1 < N; i++) worst = Math.max(worst, dist(frames[i], frames[i + 1], 1920));
      ok(dist(frames[N - 1], frames[0], 1920) <= worst*1.25 + 1e-9, `${layout} split: the loop seam jumps`);
    }
    ok(dist(af('signal', 1080, 1350, .2, {arrange: 'nope'}).log, af('signal', 1080, 1350, .2).log, 1080) === 0 && dist(af('signal', 1080, 1350, .2, {arrange: 'stack'}).log, af('signal', 1080, 1350, .2).log, 1080) === 0, 'no text layout, or an unknown one, is Stack');
    { const lw = af('signal', 1080, 1920, .2, {arrange: 'lower'}).texts, sp = af('signal', 1080, 1920, .2, {arrange: 'split'}).texts;
      ok(lw.filter(t => t.t.length > 2).every(t => t.y > 1920*.33), 'Lower: every line sits in the lower part of a tall frame');
      const nm = sp.find(t => t.t === 'BASECK'), dt = sp.find(t => t.t === 'SAT DEC 12 2026');
      ok(nm && dt && nm.y < 1920*.47 && dt.y > 1920*.6, 'Split: the names at the top and the date at the bottom of a tall frame'); }
    // rows stack with the spare room in the gaps, then in the spacers; the last row still ends at the bottom
    { const at = []; const row = (h, n) => ({h, draw: y => at.push([n, y])});
      R.fstack(() => [row(10, 'a'), {h: 0, flex: true}, row(10, 'b')], 0, 100, 5);
      ok(at.join() === 'a,5,b,95', 'a spacer takes the spare room: the first row at the top, the last at the bottom');
      at.length = 0; R.fstack(() => [row(10, 'a'), row(10, 'b')], 0, 100, 5);
      ok(at.join() === 'a,42.5,b,57.5', 'with no spacer the rows sit together in the middle');
      at.length = 0; R.fstack(() => [row(10, 'a'), {h: 0, flex: true}, row(10, 'b'), {h: 0, flex: true}, row(10, 'c')], 0, 100, 0);
      ok(at.join() === 'a,5,b,50,c,95', 'two spacers share the spare room evenly');
      at.length = 0; R.fstack(k => [row(80*k, 'a'), {h: 0, flex: true}, row(80*k, 'b')], 0, 100, 5);
      ok(at.join() === 'a,25,b,75', 'rows too tall for the room are built smaller and fill it'); }
    for (const layout of ['signal', 'slam', 'hypno']) {   // a full-height Stack keeps the line-up up top and the details down below
      const t = af(layout, 1080, 1920, .2).texts, nm = t.find(x => x.t === 'BASECK'), tk = t.filter(x => /MNMLEVENTS\.COM\/BASECK/.test(x.t)).pop();
      ok(nm && tk && nm.y < 1920*.4 && tk.y > 1920*.7, `${layout} Stack, tall: the names stay near the top and the tickets near the bottom`);
    }
    for (const layout of ['signal', 'slam', 'hypno']) {   // even a short bill keeps them apart instead of bunching in the middle
      const t = af(layout, 1080, 1920, .2, {fields: Object.assign({}, d, {heads: 'Baseck', support: '', extra: '', presenter: '', times: '', details: ''})}).texts;
      const nm = t.find(x => x.t === 'BASECK'), tk = t.filter(x => /MNMLEVENTS\.COM\/BASECK/.test(x.t)).pop();
      ok(nm && tk && nm.y < 1920*.4 && tk.y > 1920*.7, `${layout} Stack, tall, short bill: the name stays near the top and the tickets near the bottom`);
    }
    { const c = af('hypno', 1080, 1350, .2, {arrange: 'card'}).log; ok(c.some(x => x[0] === '=fillStyle' && x[1] === R.FLYER_LAYOUTS.hypno.theme.card), 'Card: the look lays its card down behind the type'); }
    // banner, badge and tagline in any look
    const BAN = "CUTUPS' 50TH BIRTHDAY BASH", TAG = 'BRAIN-DEFRAG', BADGE = 'YEARS';
    const defaults = {signal: 'tagline', blast: 'banner,badge', illustrated: 'banner', toon: 'tagline'};
    for (const layout of LAY) {
      const L = R.FLYER_LAYOUTS[layout], sh = R.flyerShows({}, L);
      ok(Object.keys(sh).filter(k => sh[k]).join() === (defaults[layout] || ''), `${layout}: shows ${defaults[layout] || 'no extras'} by default`);
      ok(L.theme && ['fam', 'body', 'a', 'b', 'ink', 'fg'].every(k => typeof L.theme[k] === 'string'), `${layout}: has a theme for its extras`);
      for (const [W, H] of [[1080, 1350], [1920, 1080], [1080, 1920]]) for (const arrange of ['stack', 'split']) {
        const on = af(layout, W, H, .2, {arrange, show: {banner: true, badge: true, tagline: true}}), off = af(layout, W, H, .2, {arrange, show: {banner: false, badge: false, tagline: false}});
        const a = words(on), b = words(off);
        ok(a.includes(BAN) && a.includes(TAG) && a.includes(BADGE), `${layout} ${arrange} ${W}×${H}: banner, tagline and badge all show when switched on`);
        ok(!b.includes(BAN) && !b.includes(TAG) && !b.includes(BADGE), `${layout} ${arrange} ${W}×${H}: none of them show when switched off`);
        ok(['BASECK', 'COLLAPSE', 'MNMLEVENTS.COM/BASECK'].every(w => a.includes(w)), `${layout} ${arrange} ${W}×${H}: with every extra on, the details still all appear`);
        const over = on.texts.filter(t => t.t.length > 1 && !/✦/.test(t.t) && (t.align === 'center' ? t.w > W*.97 || t.x - t.w/2 < -W*.03 || t.x + t.w/2 > W*1.03 : t.align === 'left' ? t.x + t.w > W*1.005 : false));
        ok(!over.length, `${layout} ${arrange} ${W}×${H}: with every extra on, type runs past the frame: ${over.slice(0, 3).map(t => t.t).join(' | ')}`);
      }
      const blank = af(layout, 1080, 1350, .2, {show: {banner: true, badge: true, tagline: true}, fields: Object.assign({}, d, {banner: ' ', badge: '', tagline: ''})}), none = af(layout, 1080, 1350, .2, {show: {banner: false, badge: false, tagline: false}});
      ok(dist(blank.log, none.log, 1080) === 0, `${layout}: an empty banner, badge or tagline draws nothing`);
    }
    ok(R.flyerShows({show: {banner: false, tagline: 'yes'}}, R.FLYER_LAYOUTS.blast).banner === false && R.flyerShows({show: {tagline: 'yes', banner: 1}}, R.FLYER_LAYOUTS.blast).tagline === false && R.flyerShows({show: {banner: 0}}, R.FLYER_LAYOUTS.blast).banner === true && R.flyerShows({show: {tagline: true}}, R.FLYER_LAYOUTS.signal).tagline === true, "the viewer's switch wins over the look's default; anything but true or false is ignored");
    ok(R.FLYER_EXTRAS.map(e => e[0]).join() === 'banner,badge,tagline' && R.FLYER_FIELDS.filter(([k]) => ['banner', 'badge', 'tagline'].includes(k)).every(([, l]) => !/\(/.test(l) || /big word/.test(l)), 'the banner, badge and tagline fields no longer name one look');
    // wiring and saving
    ok(R.FLYER.arrange === 'stack' && JSON.stringify(R.FLYER.show) === '{}', 'a fresh flyer is Stack with each look\'s own extras');
    ok(/hasOwnProperty\.call\(FLYER_ARRANGE, saved\.arrange\)\) FLYER\.arrange = saved\.arrange/.test(script) && /saved\.show && typeof saved\.show\[k\] === 'boolean'\) FLYER\.show\[k\] = saved\.show\[k\]/.test(script), 'the text layout and the extras switches are restored only when valid');
    const sec = fnSource('buildFlyerSection');
    ok(/id="flArrange"/.test(sec) && /FLYER\.arrange = e\.target\.value;[^\n]*flyerChanged\(\);/.test(sec), 'the Flyer tab has a Text layout menu that saves and redraws');
    ok(/data-show="\$\{k\}"/.test(sec) && /FLYER\.show\[c\.dataset\.show\] = c\.checked; flyerChanged\(\);/.test(sec) && /flyerShows\(FLYER, FLYER_LAYOUTS\[FLYER\.layout\]\)/.test(sec), 'each of banner, badge and tagline has a show switch, ticked as the flyer shows it');
    ok(/FLYER\.show = \{\};/.test(fnSource('applyFlyerLook')), 'picking a look brings back its own extras');
  }
  /* dragging the type by hand: each part moves by a fraction of the frame, per look (#211) */
  {
    const mf = (layout, W, H, extra, boxes) => { const m = mockCtx(); R.drawFlyer(m.ctx, W, H, .2, Object.assign({}, fl, {layout}, extra || {}), null, boxes); return m; };
    const at = (m, t) => m.texts.find(x => x.t === t);
    const base = mf('signal', 1080, 1350), moved = mf('signal', 1080, 1350, {moves: {'signal@tall': {info1: [.1, .05]}}});
    const v0 = at(base, 'COLLAPSE · PITTSBURGH'), v1 = at(moved, 'COLLAPSE · PITTSBURGH'), d0 = at(base, 'SAT DEC 12 2026'), d1 = at(moved, 'SAT DEC 12 2026');
    ok(v0 && v1 && Math.abs(v1.x - v0.x - 108) < 1e-6 && Math.abs(v1.y - v0.y - 67.5) < 1e-6, 'a moved part shifts by its fraction of the frame');
    ok(d0 && d1 && d0.x === d1.x && d0.y === d1.y && at(moved, 'BASECK').y === at(base, 'BASECK').y, 'only the moved part shifts; the rest stay where the layout put them');
    { const w0 = at(mf('signal', 1920, 1080), 'COLLAPSE · PITTSBURGH'), w1 = at(mf('signal', 1920, 1080, {moves: {'signal@wide': {info1: [.1, .05]}}}), 'COLLAPSE · PITTSBURGH');
      ok(Math.abs(w1.x - w0.x - 192) < 1e-6 && Math.abs(w1.y - w0.y - 54) < 1e-6, 'a move scales with the frame');
      const t0 = at(mf('signal', 1080, 1920), 'COLLAPSE · PITTSBURGH'), t1 = at(mf('signal', 1440, 2560, {moves: {'signal@tall': {info1: [.1, .05]}}}), 'COLLAPSE · PITTSBURGH'), t2 = at(mf('signal', 1440, 2560), 'COLLAPSE · PITTSBURGH');
      ok(t0 && Math.abs(t1.x - t2.x - 144) < 1e-6 && Math.abs(t1.y - t2.y - 128) < 1e-6, 'a move carries to a bigger frame of the same shape, as an export at full size');
      ok(dist(mf('signal', 1920, 1080, {moves: {'signal@square': {info1: [.1, .05]}, 'signal@tall': {info1: [.1, .05]}}}).log, mf('signal', 1920, 1080).log, 1920) === 0, "moves made in tall or square frames leave a wide frame as the layout sets it"); }
    { const q0 = at(mf('signal', 1080, 1080), 'COLLAPSE · PITTSBURGH'), qs = at(mf('signal', 1080, 1080, {moves: {'signal@square': {info1: [0, .1]}}}), 'COLLAPSE · PITTSBURGH'), qt = at(mf('signal', 1080, 1080, {moves: {'signal@tall': {info1: [0, .1]}}}), 'COLLAPSE · PITTSBURGH');
      ok(Math.abs(qs.y - q0.y - 108) < 1e-6 && qt.y === q0.y, 'a square frame keeps its own moves'); }
    ok(dist(mf('signal', 1080, 1350, {moves: {'slam@tall': {info1: [.1, .05]}}}).log, base.log, 1080) === 0, "one look's moves leave the other looks alone");
    ok(dist(mf('signal', 1080, 1350, {moves: {'signal@tall': {info1: 'x', info0: [NaN, 1], info2: [.1], lineup0: null}}}).log, base.log, 1080) === 0, 'a malformed move is ignored');
    const all = {show: {banner: true, badge: true, tagline: true}};
    for (const layout of Object.keys(R.FLYER_LAYOUTS)) for (const arrange of ['stack', 'split']) {
      const boxes = []; mf(layout, 1080, 1350, Object.assign({arrange}, all), boxes);
      const keys = boxes.map(b => b.key);
      ok(['banner', 'tagline', 'badge', 'lineup0', 'info0'].every(k => keys.includes(k)) && new Set(keys).size === keys.length && keys.every(k => R.FLYER_PART_KEY.test(k)), `${layout} ${arrange}: every part reports one box, under a key a save can hold`);
      ok(boxes.every(b => b.w > 0 && b.h > 0 && b.x > -1080*.05 && b.y > -1350*.05 && b.x + b.w < 1080*1.05 && b.y + b.h < 1350*1.05), `${layout} ${arrange}: each part's box sits on the frame`);
      const keyed = (key, d) => { const bx = []; mf(layout, 1080, 1350, Object.assign({arrange, moves: {[layout + '@tall']: {[key]: d}}}, all), bx); return bx.find(b => b.key === key); };
      for (const key of ['banner', 'badge', 'info0']) {
        const b0 = boxes.find(b => b.key === key), b1 = keyed(key, [-.05, .1]);
        ok(b1 && Math.abs(b1.x - b0.x + 54) < 1e-6 && Math.abs(b1.y - b0.y - 135) < 1e-6 && b1.dx === -.05 && b1.dy === .1, `${layout} ${arrange}: the ${key}'s box follows its move and carries it`);
      }
    }
    { // the box holds what it draws: the venue in Signal, the badge's words, the banner's text
      const boxes = []; const m = mf('signal', 1080, 1350, all, boxes);
      const inBox = (t, key) => { const b = boxes.find(x => x.key === key), tx = m.texts.find(x => x.t.toUpperCase().includes(t)); return b && tx && tx.y >= b.y && tx.y <= b.y + b.h && tx.x >= b.x - 1 && tx.x <= b.x + b.w + 1; };
      ok(inBox('COLLAPSE', 'info1') && inBox("50TH BIRTHDAY", 'banner') && inBox('BRAIN-DEFRAG', 'tagline'), 'each box holds its own line of type');
      const bm = mf('signal', 1080, 1350, Object.assign({moves: {'signal@tall': {badge: [-.2, .3]}}}, all)), y0 = m.texts.find(x => x.t === 'YEARS'), y1 = bm.texts.find(x => x.t === 'YEARS');
      ok(y0 && y1 && Math.abs(y1.x - y0.x + 216) < 1e-6 && Math.abs(y1.y - y0.y - 405) < 1e-6, 'the badge moves with its move'); }
    ok(JSON.stringify(R.FLYER.moves) === '{}', 'a fresh flyer has no moves');
    ok(['lineup0', 'info12', 'banner', 'tagline', 'badge'].every(k => R.FLYER_PART_KEY.test(k)) && !['lineup', 'info123', 'toString', '__proto__', 'banner2'].some(k => R.FLYER_PART_KEY.test(k)), 'part keys are checked on load');
    ok(/set = lay \+ '@' \+ shape, src = saved\.moves\[set\]/.test(script) && /for\(const shape of \['tall', 'square', 'wide'\]\)/.test(script) && /FLYER_PART_KEY\.test\(key\) && m\) out\[key\] = m\.map\(v => fclamp\(v, -1, 1\)\)/.test(script) && /for\(const lay of Object\.keys\(FLYER_LAYOUTS\)\)/.test(script), 'saved moves are restored only for real looks, real parts and numbers in range');
    // the preview: hover outlines, drag moves, double-click puts back; never while exporting, in Live or in Overview
    ok(/flyerActive\(\) && !VIEW && !recording && !liveOn/.test(script), 'the type can only be dragged on the live preview, not while exporting, in Live or in Overview');
    ok(/const boxes = recording \? null : \[\];/.test(fnSource('drawFlyerOverlay')), 'an export frame never replaces the preview\'s part boxes');
    ok(/canvas\.addEventListener\('pointerdown'/.test(script) && /canvas\.setPointerCapture\(e\.pointerId\)/.test(script) && /setFlyerMove\(b\.key, b\.dx \+ nx, b\.dy \+ ny\)/.test(script), 'pressing a part and dragging moves it from where it already was');
    ok(/fclamp\(cx \+ \(ev\.clientX - e\.clientX\)\/r\.width, 0, 1\) - cx/.test(script) && /fclamp\(cy \+ \(ev\.clientY - e\.clientY\)\/r\.height, 0, 1\) - cy/.test(script), 'a dragged part\'s centre stays on the frame');
    ok(/if\(flyerDrag\.moved\) flyerMovesChanged\(\);/.test(script) && /function flyerMovesChanged\(\)\{ saveFlyer\(\);/.test(script), 'a drag is saved when it ends');
    ok(/canvas\.addEventListener\('dblclick'[\s\S]{0,120}setFlyerMove\(b\.key, 0, 0\); flyerMovesChanged\(\);/.test(script), 'double-clicking a moved part puts it back');
    ok(/const lay = flyerMoveSet\(FLYER\.layout, canvas\.width, canvas\.height\)/.test(fnSource('setFlyerMove')), 'a drag is kept for the look and the shape on screen');
    ok(/Math\.abs\(dx\) < 1e-4 && Math\.abs\(dy\) < 1e-4\) delete mv\[key\]/.test(fnSource('setFlyerMove')) && /delete FLYER\.moves\[lay\]/.test(fnSource('setFlyerMove')), 'a part dragged back home holds no move');
    const sec = fnSource('buildFlyerSection');
    ok(/id="flMoves" \$\{flyerHasMoves\(\) \? '' : 'disabled'\}/.test(sec) && /#flMoves'\)\.onclick = \(\)=>\{ for\(const k of flyerLookSets\(\)\) delete FLYER\.moves\[k\]; flyerChanged\(\); flyerMovesChanged\(\); \}/.test(sec) && /k\.startsWith\(FLYER\.layout \+ '@'\)/.test(script), "Reset positions clears this look's moves, and is off when there are none");
    ok(/flyerHover\.id = 'flyerHover'/.test(script) && /#flyerHover\{position:absolute;pointer-events:none/.test(html), 'the outline is a page element that lets the pointer through, never part of a frame');
  }
  /* the beat and Energy (#207) */
  {
    const ef = (layout, p, energy) => { const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, p, Object.assign({}, fl, {layout}, energy === undefined ? {} : {energy})); return m; };
    ok(R.FLYER_ENERGY.map(e => e[0]).join() === 'Calm,Normal,Hype' && R.FLYER_ENERGY[0][1] < 1 && R.FLYER_ENERGY[1][1] === 1 && R.FLYER_ENERGY[2][1] > 1.5, 'Energy is Calm, Normal or Hype');
    for (const layout of Object.keys(R.FLYER_LAYOUTS)) {
      ok([.01, .52].some(p => dist(ef(layout, p, 0).log, ef(layout, p, 2).log, 1080) > 0), `${layout}: Energy changes how it moves`);
      ok(dist(ef(layout, .3).log, ef(layout, .3, 1).log, 1080) === 0, `${layout}: with no Energy saved it moves as Normal`);
      ok(dist(ef(layout, .3, 7).log, ef(layout, .3, 1).log, 1080) === 0, `${layout}: an unknown Energy falls back to Normal`);
    }
    ok(R.FLYER.energy === 1 && /\[0, 1, 2\]\.includes\(saved\.energy\)\) FLYER\.energy = saved\.energy/.test(script), 'Energy starts at Normal and only a valid saved one is restored');
    const fs0 = fnSource('buildFlyerSection');
    ok(/id="flEnergy"/.test(fs0) && /FLYER\.energy = \+e\.target\.value; flyerChanged\(\);/.test(fs0), 'the Flyer tab has an Energy menu that saves and redraws');
    // the improved looks hit on the beat
    const scales = m => m.log.filter(c => c[0] === 'scale' && c[1] === c[2]).map(c => c[1]);
    ok(scales(ef('signal', 0)).some(v => Math.abs(v - 1.05) < 1e-9) && !scales(ef('signal', .12)).some(v => v > 1.01), 'Signal corruption: the first headliner punches on the beat and settles before the next');
    ok(Math.max(...scales(ef('signal', 1/16))) > 1.049, 'Signal corruption: the second headliner punches half a beat later');
    { const sc = R.FLYER_LOOKS.find(l => l.layout === 'blast'), m = ef('blast', .3); ok(m.log.filter(c => c[0] === 'fillRect' && Math.abs(c[3] - 18*1.08) < 1e-6 && Math.abs(c[4] - 10*1.08) < 1e-6).length === 26, 'Birthday blast: 26 pieces of confetti tumble behind the type'); }
    { const ill = R.FLYER_LOOKS.find(l => l.layout === 'illustrated').layers[0].p; ok(ill.glow <= 1 && ill.glowFrac <= .2 && ill.empty >= .4, 'Illustrated: a calmer background so the card reads first'); }
    // Departure board: holds still, then the rows flip one after another and settle before the loop ends
    const board = p => { const m = ef('flap', p); return m.texts.filter(t => t.stroke).map(t => t.t).join(''); };
    ok(dist(ef('flap', .1).log, ef('flap', .11).log, 1080) === 0, 'Departure board: the board holds still in the first half');
    ok(!board(.51).replace(/MNMLEVENTS\.COM\/BASECK/g, '').includes('BASECK') && board(.51).includes('MNMLEVENTS.COM/BASECK'), 'Departure board: the first row flips first while the last still reads');
    ok(board(.51).includes('XANOPTICON') && !board(.56).includes('XANOPTICON'), 'Departure board: the second headliner flips after the first');
    ok(board(.76).includes('BASECK') && !board(.76).includes('MNMLEVENTS.COM/BASECK') && board(.95).includes('MNMLEVENTS.COM/BASECK'), 'Departure board: the tickets row flips last and settles before the loop ends');
    // Strobe slam: the headliners, the date and the venue take the beats in turn, inverted
    const fillOf = (m, t) => { const i = m.log.findIndex(c => c[0] === 'fillText' && c[1] === t); if (i < 0) return null; for (let j = i; j >= 0; j--) if (m.log[j][0] === '=fillStyle') return m.log[j][1]; return null; };
    const sl = b => ef('slam', b/16 + .001);
    ok(fillOf(sl(0), 'BASECK') === '#000000' && fillOf(sl(0), 'XANOPTICON') === '#ffffff', 'Strobe slam: the first beat slams the first headliner');
    ok(fillOf(sl(1), 'XANOPTICON') === '#000000' && fillOf(sl(1), 'BASECK') === '#ffffff', 'Strobe slam: the next beat slams the second');
    ok(fillOf(sl(2), 'SAT DEC 12 2026') === '#000000' && fillOf(sl(3), 'COLLAPSE · PITTSBURGH') === '#000000' && fillOf(sl(4), 'BASECK') === '#000000', 'Strobe slam: then the date, the venue, and round again');
    ok(fillOf(sl(1), 'SAT DEC 12 2026') === '#ff1f3d', 'Strobe slam: off its beat the date is red type');
    // Liquid chrome: the letters ride a travelling wave
    { const ys = p => ef('chrome', p).texts.filter(t => t.stroke && 'BASECK'.includes(t.t)).slice(0, 6).map(t => t.y);
      const a = ys(0), b = ys(.125);
      ok(a.length === 6 && new Set(a.map(v => v.toFixed(3))).size > 3 && a.some((v, i) => Math.abs(v - b[i]) > 1), 'Liquid chrome: the letters ride a wave that travels'); }
    // Laser sweep: a row glows hardest as the scan beam passes it
    const blurOf = (m, t) => { const i = m.log.findIndex(c => c[0] === 'fillText' && c[1] === t); for (let j = i; j >= 0; j--) if (m.log[j][0] === '=shadowBlur') return m.log[j][1]; return 0; };
    ok(blurOf(ef('laser', 0), 'BXC × LAZERCRUNK PRESENT') > blurOf(ef('laser', .5), 'BXC × LAZERCRUNK PRESENT')*2, 'Laser sweep: the top row glows as the beam passes it at the top');
    ok(blurOf(ef('laser', .5), 'HTTPS://MNMLEVENTS.COM/BASECK') > blurOf(ef('laser', 0), 'HTTPS://MNMLEVENTS.COM/BASECK')*2, 'Laser sweep: the bottom row glows as the beam reaches the bottom');
    // Ferrofluid: each letter grows a spike on the beat, the beat rippling along the name, in step with the crown
    { const spikes = m => { const out = []; for (let i = 0; i + 1 < m.log.length; i++) if (m.log[i][0] === 'moveTo' && m.log[i + 1][0] === 'quadraticCurveTo') out.push(m.log[i][2] - m.log[i + 1][4]); return out; };
      const name = (p, e) => spikes(ef('ferro', p, e)).slice(0, 6);   // BASECK's six letters come first
      const mean = a => a.reduce((x, y) => x + y, 0)/a.length;
      ok(name(.04).length === 6 && mean(name(.04)) > 2.5*mean(name(.11)), 'Ferrofluid: the letters\' spikes shoot up on the beat and sink back before the next');
      ok(name(.11).every(h => h > 4), 'Ferrofluid: between beats each letter keeps a small spike');
      const stretch = p => Math.max(...ef('ferro', p).log.filter(c => c[0] === 'scale' && c[1] === 1).slice(0, 6).map(c => c[2]));   // BASECK's letters
      ok(stretch(.04) > 1.05 && stretch(.11) < 1.01, 'Ferrofluid: the letters stretch up as their spikes grow');
      const arg = a => a.indexOf(Math.max(...a));
      ok(arg(name(.02)) === 3 && arg(name(.032)) === 5, 'Ferrofluid: each beat ripples along the name, one letter after the next');
      ok(mean(name(.04, 0)) < mean(name(.04, 1)) && mean(name(.04, 1)) < mean(name(.04, 2)), 'Ferrofluid: Energy sets how tall the spikes grow');
      const look = R.FLYER_LOOKS.find(l => l.layout === 'ferro'), L0 = look && look.layers[0];
      ok(L0 && L0.vis === 'ferrofluid' && L0.p.beats === 8 && L0.p.kick > 0 && /fkick\(p - i\*\.006, 8, 4\)/.test(script), "Ferrofluid: built on the ferrofluid crown, whose spikes pulse on the type's eight beats a loop");
      // the field round the crown flows seamlessly and brightens on the beat
      const dashOff = p => (ef('ferro', p).log.find(c => c[0] === '=lineDashOffset') || [])[1], dash = 16*1.08;
      const md = v => ((v % dash) + dash) % dash;
      ok(Math.abs(md(dashOff(0)) - md(dashOff(.99999))) < .01 && Math.abs(md(dashOff(.03)) - md(dashOff(0))) > .5, 'Ferrofluid: the field lines flow, a whole number of dashes a loop');
      const fieldAlpha = p => { const lg = ef('ferro', p).log, i = lg.findIndex(c => c[0] === '=lineDashOffset'); return (lg.slice(i).find(c => c[0] === '=globalAlpha') || [])[1]; };
      ok(fieldAlpha(.002) > 2*fieldAlpha(.1), 'Ferrofluid: the field lines flare on the beat');
      // in a tall Stack the type keeps to the top and bottom, so the crown shows between
      const mid = frame('ferro', 1080, 1920, .2).texts.filter(t => t.y > 1920*.4 && t.y < 1920*.58);
      ok(!mid.length, `Ferrofluid: the middle of a tall frame is left to the crown (${mid.slice(0, 3).map(t => t.t).join(' | ')})`);
      // photos sit in rings of spikes that pulse too
      const ring = p => { const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, p, Object.assign({}, fl, {layout: 'ferro'}), {logo: () => null, photo: i => i === 0 ? {width: 640, height: 640} : null, art: () => null, mk: (w, h) => ({width: w, height: h, tag: 'canvas', getContext: () => ({drawImage() {}, fillRect() {}, globalCompositeOperation: '', fillStyle: ''})}), cache: new WeakMap()}); return spikes(m); };
      const r24 = p => ring(p).slice(0, 24);
      const rots = (p, img) => { const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, p, Object.assign({}, fl, {layout: 'ferro'}), img); return m.log.filter(c => c[0] === 'rotate').map(c => c[1]).slice(0, 24); };
      const imgA = () => ({logo: () => null, photo: i => i === 0 ? {width: 640, height: 640} : null, art: () => null, mk: (w, h) => ({width: w, height: h, tag: 'canvas', getContext: () => ({drawImage() {}, fillRect() {}})}), cache: new WeakMap()});
      const TAU_ = Math.PI*2, srt = a => a.map(x => { const v = ((x % TAU_) + TAU_) % TAU_; return v > TAU_ - 1e-4 ? 0 : v; }).sort((x, y) => x - y);
      ok(rots(0, imgA()).length === 24 && Math.abs(rots(.3, imgA())[0] - rots(0, imgA())[0]) > .05 && srt(rots(.999999, imgA())).every((v, i) => Math.abs(v - srt(rots(0, imgA()))[i]) < 1e-3), 'Ferrofluid: the ring of spikes turns, one spike a loop, so it closes seamlessly');
      const blurs = p => ef('ferro', p).log.filter(c => c[0] === '=shadowBlur').map(c => c[1]);
      ok(Math.max(...blurs(.002)) > 2*Math.max(...blurs(.1)), 'Ferrofluid: the tickets pill glows on the beat');
      const logoBlur = p => { const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, p, Object.assign({}, fl, {layout: 'ferro'}), {logo: i => i === 0 ? {width: 800, height: 395} : null, photo: () => null, art: () => null, mk: (w, h) => ({width: w, height: h, tag: 'canvas', getContext: () => ({drawImage() {}, fillRect() {}, globalCompositeOperation: '', fillStyle: ''})}), cache: new WeakMap()}); const i = m.log.findIndex(c => c[0] === 'drawImage'); return m.log.slice(0, i).reverse().find(c => c[0] === '=shadowBlur')[1]; };
      ok(logoBlur(.002) > 2*logoBlur(.1), 'Ferrofluid: a logo glows on the beat');
      { const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, .2, Object.assign({}, fl, {layout: 'ferro', fields: Object.assign({}, d, {date: 'Saturday the twelfth of December 2026, all night long'})}));
        ok(m.texts.filter(t => t.t.length === 1 && t.y > 1350*.5).every(t => t.x >= -1 && t.x + t.w <= 1080*1.005), 'Ferrofluid: a long date is fitted to the frame'); }
      for (const [W, H] of [[1080, 1350], [1920, 1080], [1080, 1920]]) {   // tips at full height stay two presenter sizes clear of the line above
        const m = mockCtx(); R.drawFlyer(m.ctx, W, H, .04, Object.assign({}, fl, {layout: 'ferro'}));
        const pres = m.texts.find(t => /LAZERCRUNK/.test(t.t)), tips = [], sc = Math.min(W, H*.8)/1000;
        for (let i = 0; i + 1 < m.log.length && tips.length < 6; i++) if (m.log[i][0] === 'moveTo' && m.log[i + 1][0] === 'quadraticCurveTo') tips.push(m.log[i + 1][4]);
        ok(pres && Math.min(...tips) - pres.y > 2*24*sc, `Ferrofluid ${W}×${H}: the names keep room above them for their spikes, clear of the line above`);
      }
      ok(ring(.2).length - spikes(ef('ferro', .2)).length === 24 && arg(r24(.01)) === 2 && arg(r24(.06)) === 14 && Math.max(...r24(.06)) > 3*Math.min(...r24(.06)), 'Ferrofluid: a headliner\'s photo sits in a ring of 24 spikes, and each beat runs round it'); }
    ok(Math.max(...scales(ef('hypno', 0))) > 1.06 && Math.max(...scales(ef('hypno', .12))) < 1.04, 'Hypno vortex: the labels pop on the beat as well as wobbling');
    { const st = ef('flap', .552).texts.filter(t => t.stroke).map(t => t.t); ok(st[0] === 'B' && st[5] !== 'K', 'Departure board: the tiles in a row settle one after another'); }
    { const arcs = p => ef('flap', p).log.filter(c => c[0] === 'arc').length; ok(arcs(.03) === arcs(.1) + 1, 'Departure board: the status light blinks'); }
    { const lift = b => ef('slam', b/16 + .001).log.some(c => c[0] === '=fillStyle' && String(c[1]).startsWith('rgba(255,255,255')); ok(lift(0) && lift(4) && !lift(1) && !lift(3), 'Strobe slam: a soft lift on every fourth beat only'); }
    { const spread = e => { const ys = ef('chrome', .1, e).texts.filter(t => t.stroke && 'BASECK'.includes(t.t)).slice(0, 6).map(t => t.y); return Math.max(...ys) - Math.min(...ys); };
      ok(spread(2) > spread(0)*1.5, 'Liquid chrome: Hype makes the wave deeper'); }
    { const beams = p => ef('laser', p).log.filter(c => c[0] === '=globalAlpha' && c[1] > .2 && c[1] < .5).length; ok(beams(0) > 0 && beams(.12) === 0, 'Laser sweep: the beams flare on the beat'); }
    // Cut-and-paste zine: stop motion, still between steps and jumping on each (see below)
    ok(dist(ef('zine', .3).log, ef('zine', .3 + .2/48).log, 1080) === 0 && dist(ef('zine', .3).log, ef('zine', .3 + 1/48).log, 1080) > 1e-3, 'Cut-and-paste zine: it holds between steps and jumps on each one');
  }
  ok(frame('nope', 1080, 1350, 0).log.length === 0, 'an unknown layout draws nothing');
  /* look options and Cartoon mayhem (#215) */
  {
    const L = R.FLYER_LAYOUTS.toon, opt = k => L.options.find(o => o.key === k);
    ok(Array.isArray(L.options) && L.options.map(o => o.key).join() === 'monsters,monster,burstA,burstB,screen,slime,wobble,cables,bolts' && L.options.every(o => o.label && ['range', 'color', 'check'].includes(o.type)), 'Cartoon mayhem: nine look options, each labelled');
    ok(L.options.every(o => R.flyerOpt(o, o.def) === o.def), 'Cartoon mayhem: every default is a valid value of its option');
    ok(R.flyerOpt(opt('monster'), '#A1B2C3') === '#a1b2c3' && R.flyerOpt(opt('monster'), 'red') === undefined && R.flyerOpt(opt('monster'), '#abc') === undefined && R.flyerOpt(opt('monster'), 5) === undefined, 'a colour option takes only #rrggbb');
    ok(R.flyerOpt(opt('cables'), false) === false && R.flyerOpt(opt('cables'), 'false') === undefined && R.flyerOpt(opt('cables'), 0) === undefined, 'a switch takes only true or false');
    ok(R.flyerOpt(opt('monsters'), 3.4) === 3 && R.flyerOpt(opt('monsters'), 99) === 12 && R.flyerOpt(opt('monsters'), -2) === 0 && R.flyerOpt(opt('monsters'), NaN) === undefined && R.flyerOpt(opt('monsters'), '4') === undefined, 'a slider rounds to its step and stays in range');
    ok(R.flyerOpt(opt('wobble'), .33) === .35 && R.flyerOpt(opt('wobble'), .07) === .05, 'a fractional slider rounds to its step cleanly');
    const defs = Object.fromEntries(L.options.map(o => [o.key, o.def]));
    ok(JSON.stringify(R.flyerOpts({layout: 'toon'}, L)) === JSON.stringify(defs), 'with nothing saved a look uses its own defaults');
    const mine = R.flyerOpts({layout: 'toon', opts: {toon: {monsters: 3, slime: '#00FF00', cables: 'no'}, ferro: {monsters: 1}}}, L);
    ok(mine.monsters === 3 && mine.slime === '#00ff00' && mine.cables === true && mine.wobble === .5, "the viewer's values win, and a bad one falls back to the default");
    ok(R.flyerOpts({layout: 'ferro', opts: {ferro: 'x'}}, L).monsters === 8 && R.flyerOpts({layout: 'toon', opts: null}, L).monsters === 8 && R.flyerOpts({layout: 'ferro', opts: {toon: {monsters: 2}}}, L).monsters === 8 && R.flyerOpts({layout: 'toon', opts: {toon: {monsters: 2}}}, L).monsters === 2 && JSON.stringify(R.flyerOpts({layout: 'signal'}, R.FLYER_LAYOUTS.signal)) === '{}', "a look reads only its own options; a look without options has none");
    const tf = (opts, p, W, H, extra) => { const m = mockCtx(); R.drawFlyer(m.ctx, W || 1080, H || 1350, p == null ? .2 : p, Object.assign({}, fl, {layout: 'toon', opts: {toon: opts || {}}}, extra || {})); return m; };
    const sets = (m, prop, v) => m.log.filter(c => c[0] === '=' + prop && c[1] === v).length;
    ok(dist(tf({}).log, tf({monsters: 8}).log, 1080) === 0 && dist(frame('toon', 1080, 1350, .2).log, tf({}).log, 1080) === 0, 'Cartoon mayhem: options left at their defaults draw the shipped look');
    ok(dist(frame('signal', 1080, 1350, .2).log, (()=>{ const m = mockCtx(); R.drawFlyer(m.ctx, 1080, 1350, .2, Object.assign({}, fl, {layout: 'signal', opts: {signal: {monsters: 2}, toon: {monsters: 2}}})); return m.log; })(), 1080) === 0, "other looks ignore the cartoon look's options");
    // each monster is drawn in the monster colour: two feet, two hands and a body
    const mc = n => sets(tf({monsters: n, monster: '#123456'}), 'fillStyle', '#123456');
    ok(mc(8) - mc(0) === 40 && mc(3) - mc(0) === 15 && mc(12) - mc(0) === 60, 'Cartoon mayhem: the Monsters slider sets how many monsters cling to the edges');
    { const plain = {show: {tagline: false, badge: false, banner: false}}, bm = tf({burstA: '#111111', burstB: '#222222'}, .2, 1080, 1350, plain);
      ok(sets(bm, 'fillStyle', '#111111') === 1 && sets(bm, 'fillStyle', '#222222') === 1, 'Cartoon mayhem: the two headliners sit on bursts in the two burst colours'); }
    ok(sets(tf({screen: '#333333'}), 'fillStyle', '#333333') >= 3, 'Cartoon mayhem: the monitors glow in the screen colour');
    ok(sets(tf({slime: '#444444'}, .2, 1080, 1350, {show: {tagline: false}}), 'fillStyle', '#444444') >= 1 && sets(tf({slime: '#444444'}, .2, 1080, 1350, {show: {tagline: true}}), 'fillStyle', '#444444') - sets(tf({slime: '#444444'}, .2, 1080, 1350, {show: {tagline: false}}), 'fillStyle', '#444444') === 2, 'Cartoon mayhem: the puddle, and the canister\'s ooze, are in the slime colour');
    ok(sets(tf({}), 'strokeStyle', '#7a3cff') >= 1 && sets(tf({cables: false}), 'strokeStyle', '#7a3cff') === 0, 'Cartoon mayhem: the cables switch on and off');
    ok(sets(tf({}), 'fillStyle', '#ffe81a') >= 12 && sets(tf({bolts: false}), 'fillStyle', '#ffe81a') === 0, 'Cartoon mayhem: lightning and stars switch on and off');
    ok(dist(tf({wobble: 0}).log, tf({wobble: 1}).log, 1080) > 0, 'Cartoon mayhem: the wobble slider changes the drawing');
    // the boil: outlines hold still within a step and jump on each, TOON_STEPS a loop
    ok(R.toonJig(.2, 3, 7) === R.toonJig(.2 + .5/32, 3, 7) && R.toonJig(.2, 3, 7) !== R.toonJig(.2 + 1/32, 3, 7) && Math.abs(R.toonJig(.9, 1, 2)) <= .5 && /const TOON_STEPS = 32;/.test(script), 'Cartoon mayhem: outlines boil, holding within each of 32 steps a loop');
    { const burstPts = m => m.log.filter(c => c[0] === 'lineTo').length;
      ok(burstPts(tf({wobble: 0})) === burstPts(tf({wobble: 1})), 'Cartoon mayhem: the wobble moves points but never adds or drops any'); }
    // the bursts punch on their beats, one after the other
    const scales = m => m.log.filter(c => c[0] === 'scale' && c[1] === c[2]).map(c => c[1]);
    ok(Math.abs(scales(tf({}, 0))[0] - 1.07) < 1e-9 && scales(tf({}, .12))[0] < 1.001, 'Cartoon mayhem: the first burst punches on the beat and settles before the next');
    ok(Math.max(...scales(tf({}, 1/16))) > 1.069, 'Cartoon mayhem: the second burst punches half a beat later');
    // hand lettering and slime lettering
    { const m = tf({}), fonts = m.log.filter(c => c[0] === '=font').map(c => c[1]).join('|');
      ok(['Bangers', 'Luckiest Guy', 'Creepster'].every(f => fonts.includes(f)), 'Cartoon mayhem: hand-lettered names, comic type and slime lettering');
      const oy = p => tf({wobble: 1}, p).texts.filter(t => t.stroke && t.t === 'O').pop().y;   // COLLAPSE's O, the last stroked; .2 and .215 share a boil step
      ok(Math.abs(oy(.2) - oy(.215)) > .5, 'Cartoon mayhem: the venue\'s slime letters bob between boil steps'); }
    ok(R.toonSplit('BXC × LAZERCRUNK PRESENT').join('|') === 'BXC × LAZERCRUNK|PRESENT' && R.toonSplit('SHORT ONE').length === 1 && R.toonSplit('ONEVERYLONGWORDHERE').length === 1, 'presenters on two balanced lines when long');
    ok(R.toonMix('#000000', '#ffffff', .5) === '#808080' && R.toonMix('#ff0000', '#0000ff', 0) === '#ff0000', 'colours mix');
    { const m = tf({}, .2), date = m.texts.find(t => t.t === 'SAT DEC 12 2026'), pres = m.texts.find(t => t.t === 'BXC × LAZERCRUNK');
      ok(date && pres && Math.abs(date.y - pres.y) < 1350*.06 && date.x < 540 && pres.x > 540, 'Cartoon mayhem: the date and the presenters on two monitors side by side'); }
    { const look = R.FLYER_LOOKS.find(l => l.layout === 'toon');
      ok(look && look.layers[0].vis === 'tiles' && look.layers[0].p.runLen === 8 && look.layers[1].vis === 'fxRgb' && look.layers[1].p.slices > 0, 'Cartoon mayhem: on long vertical tile runs with glitch slices, like pixel-sorted streaks'); }
    // saving and the Flyer tab
    ok(JSON.stringify(R.FLYER.opts) === '{}', 'a fresh flyer has no look options');
    ok(/const v = flyerOpt\(o, src\[o\.key\]\); if\(v !== undefined\) out\[o\.key\] = v;/.test(script) && /for\(const \[lay, L\] of Object\.entries\(FLYER_LAYOUTS\)\)/.test(script), 'saved look options are restored only for real looks, real options and valid values');
    ok(/flyerOpts\(fl, L\)\); ctx\.restore\(\);/.test(fnSource('drawFlyer')), 'each frame draws with the look\'s options');
    const oh = fnSource('flyerOptsHtml'), sec = fnSource('buildFlyerSection');
    ok(/type="color"/.test(oh) && /type="range"/.test(oh) && /type="checkbox" data-opt/.test(oh) && /Reset look options/.test(oh) && /if\(!L \|\| !L\.options\) return '';/.test(oh), 'the Flyer tab shows a look\'s options as sliders, colours and switches, and nothing for a look without them');
    ok(/flyerOptsHtml\(\)/.test(sec) && /\(FLYER\.opts\[FLYER\.layout\] = FLYER\.opts\[FLYER\.layout\] \|\| \{\}\)\[o\.key\] = v;/.test(sec) && /flyerOpt\(o, o\.type === 'check' \? el\.checked/.test(sec), 'changing an option checks it, keeps it for this look and redraws');
    ok(/delete FLYER\.opts\[FLYER\.layout\]; flyerChanged\(\); buildPanel\(\);/.test(sec), 'Reset look options puts this look back as it ships');
  }
  ok(Object.keys(R.FLYER_FONTS).every(f => html.includes('family=' + f.replace(/ /g, '+'))), 'every flyer font is in the page\'s font link');
  // wiring
  ok(/drawFlyerOverlay\(ph\);/.test(fnSource('draw')), 'draw() lays the flyer over every frame (preview, PNG, exports)');
  const ov = fnSource('drawFlyerOverlay');
  ok(/if\(!flyerActive\(\) \|\| VIEW\) return;/.test(ov), 'the overlay skips Overview tiles and thumbnails');
  ok(/bindFramebuffer\(gl\.FRAMEBUFFER, OUT_FB\)/.test(ov) && /blendFunc\(gl\.ONE, gl\.ONE_MINUS_SRC_ALPHA\)/.test(ov) && /UNPACK_PREMULTIPLY_ALPHA_WEBGL, true/.test(ov) && /UNPACK_FLIP_Y_WEBGL, false/.test(ov), 'it goes over OUT_FB as premultiplied alpha and resets the unpack flags');
  ok(/key !== flyerKey/.test(ov), 'the 2D layout is redrawn only when the phase, size, details or fonts change');
  ok(/await checkFonts\(needs, FONT_WAIT_MS\)/.test(fnSource('startExport')) && /flyerLetters\(/.test(fnSource('fontNeeds')), 'exports wait (briefly) for the flyer fonts');
  const boot = script.slice(script.indexOf('/* boot'));
  ok(/if\(!fromLink && FLYER\.on\) applyFlyerLook\(FLYER\.look\)/.test(boot) && !/S\.aspect = \.8/.test(boot), 'a fresh visit opens Gradient Forms as usual; someone who was making a flyer comes back to their look');
  ok(R.FLYER.on === false, 'the flyer is off until a look is picked');
  ok(/1280,1350,1440/.test(fnSource('buildExportDialog')), 'export offers 1350 px (1080 × 1350 at 4:5)');
  ok(/<title>Gradient Forms<\/title>/.test(html) && /<h1>Gradient Forms<\/h1>/.test(html), 'the page stays Gradient Forms; flyers are a tab in it');
}

/* Voronoi cells visualizer (#65) */
section('voronoi');
{
  const sc = R.SCENES.voronoi, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'flat cells,borders,distance shading,cracks,F2−F1 ridges,cartoon stones', 'styles: flat cells, borders, distance shading, cracks, F2−F1 ridges, cartoon stones');
  ok(opts(sc.params.find(d => d[0] === 'colourBy')).join() === 'cell,distance', 'colour by cell or by distance');
  ok(['scale', 'borderW', 'jitter', 'move', 'metric', 'warp'].every(id => sc.params.some(d => d[0] === id)), 'cell scale, border width, jitter, movement, distance metric, warp');
  for (const id of ['moveCycles', 'spin', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // seamless and exact: points orbit whole times per loop and never leave their cell
  ok(/TAU\*\(ph \+ uPhase\*floor\(u_moveCycles \+ \.5\)\*dir\)/.test(g), 'each point orbits a closed path a whole number of times per loop');
  ok(/\(h - \.5\)\*u_jitter\*\(1\. - u_move\) \+ \.5\*u_move\*orb/.test(g), 'jitter shrinks as movement grows, so points stay inside their cells');
  // the point stays in [0,1] for every jitter / move / hash / orbit at the extremes
  let inside = true;
  for (const j of [0, .5, 1]) for (const m of [0, .5, 1]) for (const h of [0, 1]) for (const o of [-1, 1]) { const v = .5 + (h - .5) * j * (1 - m) + .5 * m * o; if (v < -1e-9 || v > 1 + 1e-9) inside = false; }
  ok(inside, 'the 3×3 search is exact: no point can stray outside its cell');
  ok(/vec2 n = normalize\(r - mr\);\n\s*float d = dot\(\.5\*\(mr \+ r\), n\);/.test(g), 'euclidean borders use the exact distance to the bisector');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.voronoi.length === 6 && R.MOTION_DEFS.voronoi.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.voronoi;
  ok(new Set(B.map(p => p.p.style)).size >= 4 && new Set(B.map(p => p.p.metric)).size >= 2 && new Set(B.map(p => p.p.colourBy)).size === 2, 'the presets cover four styles, two metrics and both colourings');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'voronoi')), 'a starter scene uses Voronoi cells');
}

/* Metaballs visualizer (#66) */
section('metaballs');
{
  const sc = R.SCENES.metaballs, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'flat fill,glossy,outline,contour bands,glow', 'styles: flat fill, glossy, outline, contour bands, glow');
  ok(['count', 'size', 'sizeVar', 'thresh', 'soft'].every(id => sc.params.some(d => d[0] === id)) && sc.bg === true, 'ball count, sizes, threshold, softness; an optional (transparent) background');
  for (const id of ['maxFreq', 'spin', 'wobbleCycles', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // seamless: Lissajous orbits with whole-number frequencies
  ok(/fa = 1\. \+ floor\(h1\*mf\)/.test(g) && /sin\(T\*fa \+ h3\*TAU\)/.test(g) && /sin\(T\*fb \+ h5\*TAU\)/.test(g), 'each ball follows a Lissajous orbit with whole-number frequencies');
  ok(/w = r\*r\/den/.test(g) && /den = dot\(v, v\) \+ \.3\*r\*r/.test(g), 'the field has a softened core: no spike at a ball\'s centre');
  ok(/de = \(f - thr\)\/gl/.test(g), 'the edge is antialiased from the field\'s gradient (distance to the surface)');
  // the softened field is finite and smooth at a ball's centre, and crosses threshold 1 inside the ball's radius
  const field = (d, r) => r * r / (d * d + .3 * r * r);
  ok(field(0, .2) < 4 && field(0, .2) > 3 && Math.abs(field(.2 * Math.sqrt(.7), .2) - 1) < 1e-9, 'one ball crosses threshold 1 at 0.84 of its radius, peaking at 3.3');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.metaballs.length === 6 && R.MOTION_DEFS.metaballs.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.metaballs.map(p => p.p.style)).size === 5, 'the presets cover all five styles');
  ok(R.BANKS.metaballs.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'metaballs')), 'a starter scene uses Metaballs');
}

section('fractal');
{
  const sc = R.SCENES.fractal, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'kaleidoscopic IFS,Mandelbox', 'fractals: kaleidoscopic IFS and Mandelbox');
  ok(sc.group === 'forms' && sc.bg === true, 'listed with the 3D forms; an optional (transparent) background');
  ok(['folds', 'scale', 'offX', 'rotA', 'rotB', 'iters', 'morph'].every(id => sc.params.some(d => d[0] === id)), 'fold count, scale, offset, rotation per iteration, iterations, morph');
  for (const id of ['speed', 'swayCycles', 'roll', 'twist', 'morphCycles', 'flow', 'folds', 'iters', 'steps']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // seamless: the camera flies whole lattice periods per loop; path, twist and morph repeat on that loop
  ok(/float zc = uPhase\*sp\*2\.\*ffP/.test(g) && /ffD = max\(sp, 1\.\)\*2\.\*ffP/.test(g), 'the camera flies a whole number of lattice periods per loop');
  ok(/TAU\*z\/ffD\*floor\(u_swayCycles/.test(g) && /TAU\*floor\(u_twist \+ \.5\)\*w\.z\/ffD/.test(g), 'the path sway and the twist repeat over the loop length');
  ok(/sin\(T\*mc\)/.test(g) && /cos\(T\*mc\)/.test(g), 'the fold angles morph in whole cycles');
  // the mirrored lattice is continuous (no seams) and repeats every 2 × cell
  const tri = (x, P) => Math.abs((((x + P) % (2 * P)) + 2 * P) % (2 * P) - P);
  ok(/abs\(mod\(q \+ vec3\(u_shiftX, u_shiftY, 0\.\) \+ ffP, 2\.\*ffP\) - ffP\)/.test(g), 'space folds into a mirrored lattice');
  let maxJump = 0;
  for (let x = -9; x < 9; x += .001) maxJump = Math.max(maxJump, Math.abs(tri(x + .001, 2) - tri(x, 2)));
  ok(maxJump < .0011 && Math.abs(tri(1.3, 2) - tri(1.3 + 4 * 5, 2)) < 1e-9, 'the mirrored lattice has no jumps and repeats every two cells');
  // the path at the loop's end meets the start, for any speed and sway cycles
  const path = (z, D, k) => [Math.sin(2 * Math.PI * z / D * k), .6 * Math.sin(2 * 2 * Math.PI * z / D * k + 1.3)];
  let worst = 0;
  for (const sp of [1, 2, 5, 16]) for (const k of [1, 3, 6]) { const D = sp * 2 * 1.7; for (const z of [0, .4, 2.2]) { const a = path(z, D, k), b = path(z + D, D, k); worst = Math.max(worst, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); } }
  ok(worst < 1e-9, 'the flight path repeats exactly after one loop');
  ok(/f\.x = max\(f\.x, u_tunnel - rr\)/.test(g), 'a tunnel is carved round the flight path');
  ok(/exp\(-m\.x\*u_glowTight/.test(g) && /1\.\/\(1\. \+ u_ao\*i/.test(g) && /exp\(-hit\*u_fog\)/.test(g), 'glow along near misses, occlusion from the step count, fog');
  ok(!/SCENE_BG/.test(g) && /background\(gl_FragCoord\.xy\/uRes\)/.test(g), 'fog fades to the background, so Transparent works');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.fractal.length === 6 && R.MOTION_DEFS.fractal.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.fractal.map(p => p.p.mode)).size === 2 && new Set(R.BANKS.fractal.map(p => p.p.foldType)).size === 3, 'the presets cover both fractals and all three fold types');
  ok(R.BANKS.fractal.some(p => p.p.folds > 1), 'a preset uses the kaleidoscope folds');
  ok(R.BANKS.fractal.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'fractal')), 'a starter scene uses the Fractal flythrough');
}

section('droste');
{
  const sc = R.SCENES.droste, g = sc.glsl, fx = R.SCENES.fxDroste, fg = fx.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'rings,tiles,petals,frames', 'content: rings, tiles, petals, frames');
  ok(['strands', 'flip', 'ratio'].every(id => sc.params.some(d => d[0] === id) && fx.params.some(d => d[0] === id)), 'strands, twist direction and scale ratio, on the visualizer and the effect');
  for (const [s, src] of [[sc, g], [fx, fg]]) for (const id of ['strands', 'zoomCycles', 'spin']) {
    const d = s.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${s.name}: ${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(src), `${s.name}: ${id} is rounded in the shader`);
  }
  // the twist: complex log, multiply by c = 1 − i·n·L/2π, so a full turn (2πi) lands on n·L + 2πi, a period of the strip
  ok(/vec2 c = vec2\(1\., -n\*L\/TAU\)/.test(g) && /c = vec2\(1\., -n\*L\/TAU\)/.test(fg), 'both twist the complex log by 1 − i·n·L/2π');
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  let worst = 0;
  for (const n of [0, 1, -1, 3, 8]) for (const R of [1.5, 3, 4, 20]) {
    const L = Math.log(R), turn = cmul([0, 2 * Math.PI], [1, -n * L / (2 * Math.PI)]);
    worst = Math.max(worst, Math.abs(turn[0] - n * L), Math.abs(turn[1] - 2 * Math.PI));
  }
  ok(worst < 1e-12, 'a full turn round the centre moves exactly n scale periods and one turn along the strip (no seam at the branch cut)');
  // seamless: one loop zooms whole scale periods and turns whole turns
  const shift = 'vec2(-L*uPhase*floor(u_zoomCycles + .5), TAU*uPhase*floor(u_spin + .5))';
  ok(g.includes(shift) && fg.includes(shift), 'one loop zooms a whole number of scale periods and turns whole turns');
  ok(/nb = 2\.\*max\(1\., floor\(nb\*\.5 \+ \.5\)\)/.test(g), 'tiles and petals round to even counts, so the checker and the staggered rows meet themselves');
  ok(/float pu = px\*length\(c\)\/r/.test(g), 'antialiased with the exact pixel size through the map');
  ok(/if\(pn >= 1\.\) pn \/= R;/.test(g), 'frames: the polygon ring is renormalised into one period');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(/smoothstep\(1\. - u_seam\*\.5, 1\., f\)/.test(fg) && /src\(zp\/R \+ c0\)/.test(fg), 'the effect fades in the next copy near each ring\'s outer edge (a soft seam)');
  ok(R.BANKS.droste.length === 6 && R.MOTION_DEFS.droste.length === 6, 'six presets and six motion sets');
  ok(R.BANKS.fxDroste.length === 6 && R.MOTION_DEFS.fxDroste.length === 6, 'the effect: six presets and six motion sets');
  ok(new Set(R.BANKS.droste.map(p => p.p.style)).size === 4, 'the presets cover all four content styles');
  ok(R.BANKS.droste.some(p => p.p.strands === 0) && R.BANKS.droste.some(p => p.p.flip === 1), 'presets show no twist and the other twist direction');
  ok(R.BANKS.droste.some(p => p.bg.mode === 2), 'a preset shows the transparent background (through the centre hole)');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'fxDroste')), 'a starter scene uses the Droste effect');
}

section('hyperbolic');
{
  const sc = R.SCENES.hyperbolic, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'model')).join() === 'Poincaré disk,upper half-plane,band', 'models: Poincaré disk, upper half-plane, band');
  ok(opts(sc.params.find(d => d[0] === 'motif')).join() === 'none,dots,stars,fish', 'motifs: none, dots, stars, fish');
  ok(opts(sc.params.find(d => d[0] === 'colourBy')).length === 4 && sc.bg === true, 'four colourings; an optional (transparent) background outside the model');
  for (const id of ['p', 'q', 'moveCycles', 'iters', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/Q = max\(Q, floor\(2\.\*P\/\(P - 2\.\) \+ 1e-4\) \+ 1\.\)/.test(g), 'q is raised when needed so the tiling stays hyperbolic');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // a JS copy of the shader's geometry and folding, to check the loop lands on a symmetry of the tiling
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const move = (z, P) => div([z[0] + P[0], z[1] + P[1]], [1 + P[0] * z[0] + P[1] * z[1], P[0] * z[1] - P[1] * z[0]]);
  const rotv = (z, a) => [Math.cos(a) * z[0] - Math.sin(a) * z[1], Math.sin(a) * z[0] + Math.cos(a) * z[1]];
  const turn = (z, P, a) => move(rotv(move(z, [-P[0], -P[1]]), a), P);
  const geo = (P, Q) => {
    const sec = Math.PI / P, cq = Math.cos(Math.PI / Q), sp = Math.sin(sec);
    const D = 1 / Math.sqrt(1 - sp * sp / (cq * cq)), Rr = D * sp / cq, tv = D * Math.cos(sec) - Math.sqrt(D * D * Math.cos(sec) ** 2 - 1);
    return { sec, D, Rr, M: [D - Rr, 0], V: [tv * Math.cos(sec), tv * Math.sin(sec)] };
  };
  const fold = (z, P, G) => {
    for (let i = 0; i < 200; i++) {
      let a = Math.atan2(z[1], z[0]); a -= Math.floor(a / (2 * G.sec)) * 2 * G.sec; if (a > G.sec) a = 2 * G.sec - a;
      const l = Math.hypot(z[0], z[1]); z = [l * Math.cos(a), l * Math.sin(a)];
      const v = [z[0] - G.D, z[1]], l2 = v[0] * v[0] + v[1] * v[1];
      if (l2 >= G.Rr * G.Rr) return z;
      z = [G.D + v[0] * G.Rr * G.Rr / l2, v[1] * G.Rr * G.Rr / l2];
    }
    return z;
  };
  const motionAt1 = (z, P, Q, G, mo) => mo === 0 ? (P % 2 === 0 ? move(z, [1 / G.D, 0]) : turn(z, G.M, Math.PI)) : mo === 1 ? turn(z, G.V, 2 * Math.PI / Q) : rotv(z, 2 * Math.PI / P);
  let worst = 0, edgeOk = true;
  for (const [P, Q] of [[7, 3], [6, 4], [5, 4], [4, 5], [3, 7], [8, 3]]) {
    const G = geo(P, Q);
    edgeOk = edgeOk && Math.abs(G.D * G.D - 1 - G.Rr * G.Rr) < 1e-9 && Math.abs(Math.hypot(G.V[0] - G.D, G.V[1]) - G.Rr) < 1e-9;
    for (const mo of [0, 1, 2]) for (const z of [[.1, .05], [-.3, .2], [.42, -.37], [0.05, -.6]]) {
      const a = fold(z, P, G), b = fold(motionAt1(z, P, Q, G, mo), P, G);
      worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1]));
    }
  }
  ok(edgeOk, 'the edge circle is orthogonal to the rim and passes through the triangle\'s corner');
  ok(worst < 1e-6, `every motion ends on a symmetry of the tiling: a point and its moved copy fold to the same spot (worst ${worst.toExponential(1)})`);
  ok(/tanh\(s\*atanh\(1\.\/D\)\)/.test(g) && /hpTurn\(z, M, PI\*s\)/.test(g) && /hpTurn\(z, V, TAU\/Q\*s\)/.test(g) && /rot\(TAU\/P\*s\)\*z/.test(g), 'the shader moves along those same one-parameter motions');
  ok(/float s = uPhase\*floor\(u_moveCycles \+ \.5\)/.test(g), 'a whole number of moves per loop');
  ok(/float ph = px\*ds\*2\.\/\(1\. - zz\)/.test(g) && /float pf = ph\*\(1\. - dot\(z, z\)\)\*\.5/.test(g), 'lines and antialiasing use the hyperbolic pixel size');
  ok(R.BANKS.hyperbolic.length === 6 && R.MOTION_DEFS.hyperbolic.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.hyperbolic.map(p => p.p.model)).size === 3 && new Set(R.BANKS.hyperbolic.map(p => p.p.motif)).size >= 3, 'the presets cover all three models and several motifs');
  ok(new Set(R.BANKS.hyperbolic.map(p => p.p.motion)).size === 3, 'the presets cover all three motions');
  ok(R.BANKS.hyperbolic.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'hyperbolic')), 'a starter scene uses the Hyperbolic tiling');
}

section('iridescent');
{
  const sc = R.SCENES.iridescent, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'soap film,bubbles,oil slick,holo foil', 'modes: soap film, bubbles, oil slick, holo foil');
  ok(opts(sc.params.find(d => d[0] === 'colourMode')).join() === 'physical interference,palette' && sc.bg === true, 'physical or palette colour; an optional (transparent) background');
  for (const id of ['flowCycles', 'scrollCycles', 'bubbles', 'orbitCycles', 'spin', 'lightSpin', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // thin-film interference: path 2·n·d·cos(θt), reflectance sin²(π·path/λ) summed over a spectrum
  ok(/return 2\.\*u_ior\*max\(d, 0\.\)\*sqrt\(max\(1\. - st, 0\.\)\)/.test(g) && /I = sin\(PI\*opd\/l\)/.test(g) && /for\(int i = 0; i < 12; i\+\+\)/.test(g), 'colour from the optical path 2·n·d·cos θ against twelve wavelengths');
  const refl = (d, n = 1.33) => { let s = 0; for (let i = 0; i < 12; i++) { const l = 400 + i * 27.27, I = Math.sin(Math.PI * 2 * n * d / l); s += I * I; } return s / 12; };
  ok(refl(10) < .03 && refl(100) > .8, 'a 10 nm film reflects almost nothing (the black film); the first bright order is near 100 nm');
  ok(/smoothstep\(0\., 60\., d\)/.test(g), 'the soap film goes black where it thins below ~30 nm');
  ok(Math.abs(refl(5000) - .5) < .12, 'very thick films average out toward grey (colours wash out)');
  // seamless: the swirl's noise path is a circle, the drain field repeats every Pn and scrolls whole periods
  ok(/vec3 fo = vec3\(cos\(T\*fc\), sin\(T\*fc\), 0\.\)\*\.8/.test(g), 'the swirl evolves round a circle in noise space');
  ok(/a = TAU\*\(q\.y\/Pn \+ uPhase\*floor\(u_scrollCycles \+ \.5\)\)/.test(g) && /Pn\/TAU\*cos\(a\), Pn\/TAU\*sin\(a\)/.test(g), 'the drain field lies on a cylinder: it repeats down the frame and scrolls whole periods');
  const Pn = 3 * 2.6, cyl = (y, ph) => { const a = 2 * Math.PI * (y / Pn + ph); return [Pn / (2 * Math.PI) * Math.cos(a), Pn / (2 * Math.PI) * Math.sin(a)]; };
  let worst = 0;
  for (const y of [-1, -.3, .4, 1]) for (const k of [1, -2, 4]) { const a = cyl(y, 0), b = cyl(y, k); worst = Math.max(worst, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); }
  ok(worst < 1e-9, 'after whole scroll periods the drain field is back where it started');
  ok(/fa = 1\. \+ floor\(h3\*mf\)/.test(g) && /sin\(T\*fa \+ h2\*TAU\)/.test(g) && /sin\(T\*fb \+ h3\*TAU\)/.test(g), 'bubbles drift on whole-number Lissajous orbits');
  ok(/sq\.xz = rot\(sp \+ h1\*TAU\)\*sq\.xz/.test(g), 'each bubble\'s film swirls round as it spins whole turns');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.iridescent.length === 6 && R.MOTION_DEFS.iridescent.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.iridescent.map(p => p.p.style)).size === 4 && R.BANKS.iridescent.some(p => p.p.colourMode === 1), 'the presets cover all four modes and the palette colour');
  ok(R.BANKS.iridescent.some(p => p.p.style === 1 && p.bg.mode === 2), 'bubbles on a transparent background, to float over other layers');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'iridescent')), 'a starter scene uses the Iridescent film');
}

section('precision and loops');
{
  // smin with a 1e9 "nothing yet" on either side, in 32-bit floats, with mix() as x + (y - x)*a, the way software renderers and some GPUs do it
  const f = Math.fround, body = script.match(/float smin\(float a, float b, float k\)\{(.*)\}/)[1].replace(/float /g, 'let ');
  const env = {clamp: (x, a, b) => Math.min(Math.max(x, a), b), mix: (x, y, a) => f(x + f(f(y - x) * a)), min: Math.min, max: Math.max, abs: Math.abs};
  const smin = new Function(...Object.keys(env), 'a', 'b', 'k', body).bind(null, ...Object.values(env));
  for (const [a, b] of [[.3, 1e9], [1e9, .3]]) ok(Math.abs(smin(a, b, .1) - .3) < 1e-6, `smin(${a}, ${b}) keeps the near distance exactly (${smin(a, b, .1)})`);
  ok(Math.abs(smin(.3, .3, .1) - .275) < 1e-9 && Math.abs(smin(.3, .35, .1) - .29375) < 1e-9 && Math.abs(smin(.2, .4, .1) - .2) < 1e-9, 'smin blends as before: k/4 deep where the two meet, nothing past k');
  // rings that flow take their neighbours' colours: over a loop that adds up to a whole turn of the palette
  const rings = [...R.BANKS.jaggedRings.map(b => [b.name, b.p, b.g || {}]), ...[...R.SCENE_DEFS, ...R.FLYER_LOOKS].flatMap(s => s.layers.filter(l => l.vis === 'jaggedRings').map(l => [s.name, {...R.BANKS.jaggedRings[l.preset].p, ...l.p}, {...R.BANKS.jaggedRings[l.preset].g, ...l.g}]))];
  ok(rings.length > 6, 'the ring presets and the flyer looks with rings');
  for (const [n, p, g] of rings){ const turn = p.flowCycles * p.ringShift * (g.palScale ?? 1); ok(Math.abs(turn - Math.round(turn)) < 1e-9, `${n}: the rings end the loop in the colours they started in (${turn} turns)`); }
  ok(/k \+= uPhase\*\(turn - floor\(turn \+ \.5\)\);/.test(R.SCENES.jaggedRings.glsl), 'and at any other setting the colours make up the difference');
}

section('fold');
{
  const sc = R.SCENES.fxFold, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(R.BANKS.fxFold.length === 6 && R.MOTION_DEFS.fxFold.length === 6, 'six presets and six motion sets');
  ok(P('mode')[3] === 5 && P('mode')[1].split(' · ').length === 6 && new Set(R.BANKS.fxFold.map(b => b.p.mode)).size === 5, 'six folds, five of them among the presets');
  for (const id of ['folds', 'arms', 'sides', 'corner', 'spin', 'flow', 'wanderCycles']) ok(P(id)[6] === 'int' && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is a whole number, so the fold has no seam and the loop closes`);
  ok(sc.mips === true && /textureLod\(uSrc, srcST\(w\), clamp\(log2\(max\(foS/.test(g), 'the picture is read at the mip level that fits how much the fold shrinks it');
  // the smallest number of tiles round a corner that is still hyperbolic: (p - 2)(q - 2) > 4
  for (let p = 3; p <= 12; p++){ const q = Math.floor(4 / (p - 2) + 1e-4) + 3; ok((p - 2) * (q - 2) > 4 && (p - 2) * (q - 3) <= 4, `${p}-sided tiles: at least ${q} round a corner`); }
  ok(/floor\(4\.\/\(P - 2\.\) \+ 1e-4\) \+ 3\./.test(g), 'the shader keeps to that');
}

section('growth');
{
  const sc = R.SCENES.fxGrowth, g = sc.glsl.replace(/\/\/.*$/gm, '');
  ok(sc.feedback && sc.keeps && R.BANKS.fxGrowth.length === 7 && R.MOTION_DEFS.fxGrowth.length === 6, 'seven presets and six motion sets');
  ok(/gKeep = u;/.test(g) && g.indexOf('gKeep = u;') < g.indexOf('return s;'), 'how full a spot is is kept even where nothing shows (Mix at 0)');
  ok(/uKeeps > \.5 \? gKeep : 1\./.test(script.match(/KEEP_MAIN = .*/)[0]) && /f\('uKeeps', FX_PREV \? 1 : 0\)/.test(script), 'it goes into alpha, but only when there is a next frame to read it');
  ok(/age = fract\(uPhase\*N\)\*all/.test(g) && /N = floor\(u_fresh \+ \.5\)/.test(g), 'it grows afresh everywhere at one moment, a whole number of times a loop, so the loop closes');
  const defs = R.SCENE_DEFS.filter(d => d.layers.some(l => l.vis === 'fxGrowth'));
  ok(defs.length === 6 && defs.every(d => d.layers.every(l => l.label) && d.layers[0].vis !== 'fxGrowth'), 'six scenes, each with something under it to grow on');
}

section('steering');
{
  // the part of the script before WebGL is in ctx; its source builder is added here
  const Q = vm.runInContext('(() => {' + script.match(/const IMAGE_LIB = .*/)[0] + '\n' + fnSource('buildSource') +
    ';globalThis.buildSource = buildSource; return {steerTargets, steerOf, layerPrograms, drawnLayers, layerProps, layerFromDef, programSource, progScene, canSupplyMatte, remapMattes, clone: x => JSON.parse(JSON.stringify(x))}; })()', ctx);
  vm.runInContext("S = S || {aspect: 1, res: 1};", ctx);
  const L = o => Q.layerFromDef({preset: 0, blend: 0, key: 0, ...o}), src = L({vis: 'flower', matteId: 3, on: false}), hit = L({vis: 'opArt', steer: 3, steerTo: ['p.duty', 'zoom'], steer1: .5, steer2: -.2, steerBy: 1});
  const all = Object.keys(R.SCENES), can = all.filter(id => Q.steerTargets(id).length);
  ok(all.every(id => !!Q.steerTargets(id).length === !(R.SCENES[id].sim || R.SCENES[id].points)), 'everything but simulations and point clouds can be steered');
  ok(can.every(id => Q.steerTargets(id).every(([k]) => !k.startsWith('p.') || !R.SCENES[id].params.find(d => 'p.' + d[0] === k)[6])), 'whole numbers and switches are never steered, so loops keep closing');
  const known = Q.steerTargets('opArt').map(t => t[0]).filter(k => k.startsWith('p.'));
  hit.steerTo = [known[0], 'zoom'];
  const s = Q.steerOf(hit, [src, hit]);
  ok(s && s.src === src && s.depth && s.prog === `opArt~${known[0]},zoom`, 'a steered layer has its own program, named after what is steered');
  ok(Q.layerPrograms(Q.drawnLayers([src, hit]), [src, hit]).sort().join() === ['flower#depth', s.prog].sort().join(), 'everything the stack draws with is compiled first: the steered program and the depth of its source, not a hidden form nobody sees');
  ok(Q.layerPrograms(Q.drawnLayers([src, {...hit, steer: 0, matte: src.matteId}]), [src, hit]).includes('flower'), 'a hidden form that masks is compiled');
  ok(Q.progScene(s.prog) === 'opArt' && Q.progScene('flower#depth') === 'flower', 'and each names its visualizer');
  ok(Q.steerOf({...hit, steerTo: ['p.nothing']}, [src, hit]) === null && Q.steerOf({...hit, steer: 9}, [src, hit]) === null, 'no source or no known slider: drawn as usual');
  ok(!Q.canSupplyMatte(hit) && Q.canSupplyMatte(src), 'a steered layer cannot steer another in turn');
  const p = Q.layerProps({...hit, steerTo: ['zoom', 'zoom', 'p.x); evil', 4, 'time', 'x', 'y'], steer1: 9, steer2: 'a', steerSoft: -1, steerBy: 7, steerFlip: 1});
  ok(p.steerTo.join() === 'zoom,time,x' && p.steer1 === 1 && p.steer2 === 0 && p.steerSoft === 0 && p.steerBy === 0 && p.steerFlip === 1, 'a loaded scene\'s steering is cleaned: three known targets at most, amounts in range');
  ok(Q.layerProps(src).steerTo === undefined, 'layers that are not steered save nothing about it');
  const parts = [L({vis: 'flower', matteId: 3}), L({vis: 'opArt', steer: 3, steerTo: ['zoom']})]; Q.remapMattes(parts, [src, hit]);
  ok(parts[0].matteId !== 3 && parts[1].steer === parts[0].matteId, 'a pasted group steers from its own copy');
  const G = Q.programSource(s.prog), id = known[0].slice(2);
  ok(G.includes(`uniform float u_${id}_; float u_${id};`) && G.indexOf(`u_${id} = clamp(`) > G.lastIndexOf('T = uPhase*TAU;'), 'a steered slider becomes a variable, set before the picture is worked out');
  ok(R.SCENE_DEFS.filter(d => d.layers.some(l => l.steer)).length === 6, 'six starter scenes are steered');
}

section('ferrofluid');
{
  const sc = R.SCENES.ferrofluid, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(sc.kind === '3d' && sc.custom === true && /#define CUSTOM_SHADE/.test(g), 'a raymarched 3D form with its own shading');
  ok(opts(sc.params.find(d => d[0] === 'lattice')).join() === 'a sphere,a hex dish (a puddle on the floor)', 'spikes on a sphere or a hex dish');
  ok(['rings', 'spikeH', 'sharp', 'wobble', 'envPos', 'envBright', 'floor', 'reflect', 'rim'].every(id => sc.params.some(d => d[0] === id)), 'spike count, height, sharpness, body wobble, environment, mirror floor, chrome, rim light');
  for (const id of ['rings', 'lobes', 'wobbleCycles', 'spin', 'growCycles', 'beats', 'strips', 'envSpin']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // spikes pulse on the beat, or with the bass of live audio
  ok(/exp\(-fract\(uPhase\*floor\(u_beats \+ \.5\)\)\*u_kickDecay\)/.test(g), 'the beat pulse decays from each of a whole number of beats per loop');
  ok(/uniform sampler2D uAudio;/.test(g) && /u_audio > \.5 && uAudioOn > \.5/.test(g), 'with live audio switched on, spikes follow the bass (the beat is the fallback, and exports)');
  // seamless: grow, wobble, spin and studio all turn whole cycles
  ok(/cos\(T\*gc\)/.test(g) && /T\*wc/.test(g) && /rot\(T\*floor\(u_spin \+ \.5\)\)/.test(g) && /T\*floor\(u_envSpin \+ \.5\)/.test(g), 'grow, wobble, spin and the studio all move in whole cycles');
  // the spike's distance is scaled by its profile's steepest slope, so marching never overshoots a sharp spike
  const k = (w, sh, h) => 1 / Math.sqrt(1 + (w * sh / h) ** 2);
  ok(/k = 1\.\/sqrt\(1\. \+ pow\(w\*u_sharp\/max\(h, 1e-4\), 2\.\)\)/.test(g) && k(.1, 1.6, .45) < 1 && k(.1, 3, .1) < .4, 'the spike distance is scaled by the profile\'s steepest slope (safe marching on sharp spikes)');
  ok(/if\(bnd > \.2\) return bnd;/.test(g) && /bool reach = /.test(g), 'bounding volumes skip the spike field far away, and the floor only marches rays that can reach the fluid');
  ok(/vec3 fcEnv\(vec3 d\)/.test(g) && /fcEnv\(reflect\(rd, n\)\)\*mix\(u_reflect, 1\., fr\)/.test(g), 'black chrome: the studio reflected, rising to a full mirror at grazing angles');
  ok(!/SCENE_BG|background\(/.test(g), 'no backdrop of its own, so transparency renders in one pass');
  ok(R.BANKS.ferrofluid.length === 6 && R.MOTION_DEFS.ferrofluid.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.ferrofluid.map(p => p.p.lattice)).size === 2 && R.BANKS.ferrofluid.some(p => p.p.floor === 0), 'the presets cover both lattices, with and without the floor');
  ok(R.BANKS.ferrofluid.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'ferrofluid')), 'a starter scene uses the Ferrofluid crown');
}

section('cymatics');
{
  const sc = R.SCENES.cymatics, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'shape')).join() === 'square,circle', 'square or circular plate');
  ok(opts(sc.params.find(d => d[0] === 'style')).join() === 'sand grains,glowing lines,height field' && sc.bg === true, 'drawn as sand, glowing lines or a height field; an optional (transparent) background');
  for (const id of ['m1', 'n1', 'm2', 'n2', 'morphCycles', 'steps', 'stepM', 'stepN', 'spin', 'hopCycles', 'vib', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(/float f = cnx\*cmy \+ s\*cmx\*cny;/.test(g), 'square plate: cos(nπx)cos(mπy) ± cos(mπx)cos(nπy)');
  // the square mode's gradient in the shader matches a numerical derivative
  const sqF = (x, y, m, n, s) => Math.cos(Math.PI * n * x) * Math.cos(Math.PI * m * y) + s * Math.cos(Math.PI * m * x) * Math.cos(Math.PI * n * y);
  const sqG = (x, y, m, n, s) => { const a = Math.PI * n, b = Math.PI * m; return [-a * Math.sin(a * x) * Math.cos(b * y) - s * b * Math.sin(b * x) * Math.cos(a * y), -b * Math.cos(a * x) * Math.sin(b * y) - s * a * Math.cos(b * x) * Math.sin(a * y)]; };
  let gw = 0;
  for (const [x, y, m, n, s] of [[.13, .4, 3, 5, 1], [-.6, .21, 4, 7, -1], [.77, -.35, 0, 3, .4]]) {
    const e = 1e-6, an = sqG(x, y, m, n, s), nx = (sqF(x + e, y, m, n, s) - sqF(x - e, y, m, n, s)) / (2 * e), ny = (sqF(x, y + e, m, n, s) - sqF(x, y - e, m, n, s)) / (2 * e);
    gw = Math.max(gw, Math.abs(an[0] - nx), Math.abs(an[1] - ny));
  }
  ok(gw < 1e-5, 'the square plate\'s analytic gradient (for line distance and grain pull) is right');
  // circular plate: J_m by the trapezoid integral, the rim on McMahon's zero
  const J = (m, x) => { let s = .5 * (1 + Math.cos(m * Math.PI)); for (let i = 1; i < 32; i++) { const t = i * Math.PI / 32; s += Math.cos(m * t - x * Math.sin(t)); } return s / 32; };
  const Z = (m, n) => {
    if ((n < 1.5 && m > 3.5) || (n < 2.5 && m > 6.5)) { const a = (n < 1.5 ? 2.33811 : 4.08795) * .7937005, c = Math.cbrt(m); return m + a * c + .3 * a * a / c; }
    const b = (n + m * .5 - .25) * Math.PI, mu = 4 * m * m, e = 8 * b; return b - (mu - 1) / e - 4 * (mu - 1) * (7 * mu - 31) / (3 * e * e * e);
  };
  ok(/n < 1\.5 && m > 3\.5\) \|\| \(n < 2\.5 && m > 6\.5/.test(g), 'the shader picks McMahon\'s or Olver\'s expansion by mode, as here');
  ok(Math.abs(J(0, 0) - 1) < 1e-9 && Math.abs(J(1, 1.8412) - .5819) < 1e-3 && Math.abs(J(2, 3) - .4861) < 1e-3, 'J_m from the integral matches known values');
  const known = [[0, 1, 2.4048], [1, 1, 3.8317], [2, 1, 5.1356], [3, 2, 9.7610], [0, 5, 14.9309], [5, 3, 15.7002]];
  ok(known.concat([[10, 1, 14.4755], [8, 2, 16.0378]]).every(([m, n, z]) => Math.abs(Z(m, n) - z) < .04), 'the expansions find the Bessel zeros, high m included (so the rim is a nodal ring)');
  let rim = 0;
  for (let m = 0; m <= 10; m++) for (let n = 1; n <= 10; n++) rim = Math.max(rim, Math.abs(J(m, Z(m, n))));
  ok(rim < .03, `across every mode on the sliders the plate's rim sits on a node (worst |J| ${rim.toFixed(3)})`);
  // seamless: morphs are cosines of whole cycles; a walk crossfades into the next mode and wraps to the first
  ok(/\.5 - \.5\*cos\(T\*mc\)/.test(g), 'A ↔ B morphs in whole cycles');
  ok(/j = mod\(i \+ 1\., S\)/.test(g) && /bl = smoothstep\(u_hold, 1\., fract\(x\)\)/.test(g), 'a walk morphs into the next mode, and its last step back to the first');
  ok(/uniform sampler2D uAudio;/.test(g) && /u_audio > \.5 && uAudioOn > \.5/.test(g), 'the morph can follow the bass of live audio');
  ok(/float fg = F\.x \+ dot\(F\.yz, g - q\);/.test(g) && /clamp\(d0, -cs\*\.9, cs\*\.9\)\*u_pull/.test(g), 'grains are pulled toward the lines (at most a cell, so the 3×3 search finds them)');
  ok(/sin\(T\*hc \+ hp\)/.test(g) && /cos\(T\*vc\)/.test(g) && /rot\(u_angle \+ T\*floor\(u_spin \+ \.5\)\)/.test(g), 'hops, vibration and rotation are whole cycles');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.cymatics.length === 6 && R.MOTION_DEFS.cymatics.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.cymatics.map(p => p.p.style)).size === 3 && new Set(R.BANKS.cymatics.map(p => p.p.shape)).size === 2 && new Set(R.BANKS.cymatics.map(p => p.p.morph)).size === 2, 'the presets cover all three styles, both plates and both ways of changing mode');
  ok(R.BANKS.cymatics.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'cymatics')), 'a starter scene uses the Cymatics plate');
}

section('eclipse');
{
  const sc = R.SCENES.eclipse, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(P('path')).join() === 'fly through,slide across' && opts(P('combine')).join() === 'screen,add,field wrap' && sc.bg === true, 'discs fly through or slide across; overlaps by screen, add or field; an optional (transparent) background');
  for (const id of ['path', 'discs', 'passes', 'combine', 'spokes', 'wedgeSpin', 'flow']) {
    ok(P(id)[4] === 1 && P(id)[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g) || (id === 'path' && /u_path < \.5/.test(g)), `${id} is rounded in the shader`);
  }
  // the model: a disc's palette position u by distance (frame units outside the rim, share of the radius inside)
  const sm = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const prof = (r, R, rimPos, coreW, halo) => { const d = r / R, e = r - R; return e > 0 ? rimPos * Math.exp(-e / halo) : rimPos + (1 - rimPos) * sm(1, 1 - coreW, d); };
  ok(/float u = e > 0\. \? u_rimPos\*exp\(-e\/halo\) : u_rimPos \+ \(1\. - u_rimPos\)\*smoothstep\(1\., 1\. - coreW, d\);/.test(g), 'the shader builds a disc as the model does: halo outside, rim to core inside');
  let cont = true, core = true, far = true;
  for (const [R, rp, cw, h] of [[.3, .7, .35, .09], [1.8, .45, .6, .2], [.62, .25, 1, .06]]) {
    if (Math.abs(prof(R * (1 - 1e-7), R, rp, cw, h) - prof(R * (1 + 1e-7), R, rp, cw, h)) > 1e-5 || Math.abs(prof(R, R, rp, cw, h) - rp) > 1e-9) cont = false;
    if (Math.abs(prof(R * (1 - cw) * .99, R, rp, cw, h) - 1) > 1e-9) core = false;
    if (prof(R + 3 * h, R, rp, cw, h) > .08 * 1.0001 && prof(R + 3 * h, R, rp, cw, h) > rp * Math.exp(-3) + 1e-9) far = false;
  }
  ok(cont && core && far, 'u runs smoothly through the rim (the rim colour there), reaches the core at the rim-to-core width and fades out beyond the halo');
  ok(Math.abs(prof(5 + .09, 5, .7, .35, .09) - prof(.3 + .09, .3, .7, .35, .09)) < 1e-12 && /e = r - R;/.test(g), 'the halo is a fixed width in the frame, so a near (huge) disc does not flood it');
  ok(/float ramp = uPalMode == 1 \? \(float\(uNStops\) - 1\.\)\/float\(uNStops\) : 1\.;/.test(g) && /pal\(off \+ k\*u_discShift \+ u\*ramp\*u_colSpan\)/.test(g), 'u = 1 lands on the palette\'s last stop (the core), not back round on the first');
  // seamless: each disc is at fract(phase·passes + k/N) of a pass and invisible at both ends of it
  ok(/float s = fract\(uPhase\*P \+ k\/N\);/.test(g) && /float o = smoothstep\(0\., u_fade, s\)\*smoothstep\(1\., 1\. - u_fade, s\);/.test(g), 'discs run whole passes per loop, staggered evenly, fading at both ends of a pass');
  const life = (ph, P, k, N) => ph * P + k / N - Math.floor(ph * P + k / N), op = (s, f) => sm(0, f, s) * sm(1, 1 - f, s);
  let seam = true;
  for (const P of [-3, -1, 1, 2, 6]) for (const N of [1, 3, 8]) for (let k = 0; k < N; k++) if (Math.abs(op(life(0, P, k, N), .12) - op(life(1, P, k, N), .12)) > 1e-9 || Math.abs(life(0, P, k, N) - life(1, P, k, N)) > 1e-9) seam = false;
  ok(seam && op(0, .12) === 0 && op(1, .12) === 0, 'the last frame matches the first, and a disc jumping back to the start of its pass is invisible');
  // paths
  ok(/float sc = pow\(u_grow, s - u_mid\); R = u_size\*sc; c = dv\*u_spread\*u_size\*\(sc - 1\.\);/.test(g), 'fly through: grows by u_grow over a pass, at its normal size and centred at u_mid, sliding out as it grows');
  const slideR = (s, size, swell, L) => { const x = (s * 2 - 1) * L; return size * (1 + swell * (1 - x * x / (L * L))) / (1 + swell); };
  ok(/R = u_size\*\(1\. \+ u_swell\*\(1\. - x\*x\/\(u_rowLen\*u_rowLen\)\)\)\/\(1\. \+ u_swell\); c = dv\*x;/.test(g) && Math.abs(slideR(.5, .4, 1.4, 1.8) - .4) < 1e-12 && Math.abs(slideR(0, .4, 1.4, 1.8) - .4 / 2.4) < 1e-12, 'slide across: full size at the centre of the row, smaller toward the ends');
  // radial streaks: angular value noise with whole spokes round, so no seam where the angle wraps
  ok(/hash12\(vec2\(mod\(i, M\), k\*17\.3\)\)/.test(g) && /hash12\(vec2\(mod\(i \+ 1\., M\), k\*17\.3\)\)/.test(g), 'streak spokes wrap round the disc (spoke M is spoke 0)');
  const h = (x, y) => Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1;
  const spk = (ang, M) => { const a = (ang / (2 * Math.PI) + .5) * M, i = Math.floor(a), f = a - i, s = f * f * (3 - 2 * f); return h(i % M, 0) * (1 - s) + h((i + 1) % M, 0) * s; };
  ok([16, 90, 240].every(M => Math.abs(spk(Math.PI - 1e-9, M) - spk(-Math.PI + 1e-9, M)) < 1e-6), 'the streak noise is continuous across the angle\'s wrap');
  ok(/u_streaks\*1\.6\*smoothstep\(\.1, \.9, s\)/.test(g) && /\*inner;/.test(g), 'streaks build as a disc goes through its pass, inside the rim only');
  ok(/fract\(uPhase\*60\.\)/.test(g) && /T\*floor\(u_wedgeSpin \+ \.5\)/.test(g) && /uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)/.test(g), 'grain, wedge turns and colour flow are whole cycles per loop');
  ok(/if\(cm < \.5\) acc = 1\. - \(1\. - acc\)\*\(1\. - cc\*w\);/.test(g) && /else acc \+= cc\*w;/.test(g) && /if\(cm > 1\.5\) acc = pal\(off \+ U\*ramp\*u_colSpan\)\*cover;/.test(g), 'screen, add, or the summed field coloured once (so overlaps wrap round the palette)');
  ok(/ecImage\(p\*\(1\. \+ u_fringe\), bg, px\)\.r, ecImage\(p, bg, px\)\.g, ecImage\(p\*\(1\. - u_fringe\), bg, px\)\.b/.test(g) && /if\(u_fringe < \.0005\) return ecImage\(p, bg, px\);/.test(g), 'the colour fringe takes red and blue from slightly scaled copies, and costs nothing when off');
  ok(/off \+= u_wedgeShift\*smoothstep\(-px, px, \(u_wedge - ang\)\*length\(p\)\);/.test(g), 'the wedge shifts the colours inside it, with an antialiased edge');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // presets
  const B = R.BANKS.eclipse;
  ok(B.length === 6 && R.MOTION_DEFS.eclipse.length === 6, 'six presets and six motion sets');
  ok(new Set(B.map(p => p.p.path)).size === 2 && new Set(B.map(p => p.p.combine)).size === 3, 'the presets cover both paths and all three overlap modes');
  ok(B.some(p => p.bg.mode === 2) && B.some(p => p.g.invert === 1) && B.some(p => p.p.wedge > 0) && B.some(p => p.p.shadow > 0) && B.some(p => p.p.passes < 0), 'presets show the transparent background, the negative, the wedge, the shadow ring and a reversed pass');
  ok(B.filter(p => p.g.invert !== 1).every(p => p.g.invert === 0), 'the other presets set invert off, so the negative does not stick when you move on');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'eclipse')), 'a starter scene uses Eclipse');
}

section('gradBrush');
{
  const sc = R.SCENES.gradBrush, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(P('brush')).join() === 'square gradient,ring disc,linear,checker,sunburst,zebra,soft tube,letters or picture' && opts(P('symmetry')).join() === 'off,left/right,top/bottom,both', 'eight brushes; mirror off, left/right, top/bottom or both');
  ok(opts(P('path')).join() === 'free curves,zigzag,star,coil,wave,knot,burst,drawn' && P('path')[5] === 0, 'paths: free curves (the default), a zigzag, star, coil, wave, knot, burst or your own drawing');
  ok(opts(P('draw')).join() === 'painted,draw on and wipe' && opts(P('pattern')).join() === 'plain,dots,squares' && sc.bg === true && R.groupOf('gradBrush') === 'graphic', 'painted or drawn on and wiped; a plain, dotted or squared ground; listed under Graphic & glyph');
  for (const id of ['brush', 'path', 'shuffle', 'strokes', 'stamps', 'curl', 'drift', 'draw', 'drawCycles', 'symmetry', 'speed', 'checks', 'pattern', 'waveSpeed', 'flow']) {
    ok(P(id)[4] === 1 && P(id)[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g) || (id === 'draw' && /u_draw > \.5/.test(g)), `${id} is rounded in the shader`);
  }
  ok(P('strokes')[3] <= 4 && /for\(int jj = 3 \+ LOOP0; jj >= 0; jj--\)/.test(g) && P('stamps')[3] <= 160 && /for\(int c = 19 \+ LOOP0; c >= 0; c--\)/.test(g) && /int lo = c\*8, hi = min\(lo \+ 7, int\(S\) - 1\);/.test(g) && /t = i\/max\(S - 1\., 1\.\);/.test(g), 'the loops cover every stroke and stamp the sliders allow');
  // stamps are composited front to back: the last stroke's last stamp on top, stopping once covered
  ok(/float w = \(1\. - a\)\*cv;/.test(g) && /a \+= w;/.test(g) && /if\(a > \.995\) break;/.test(g) && /return bgDone\(vec4\(acc, 0\.\) \+ col\*\(1\. - a \+ cut\)\);/.test(g), 'stamps are laid front to back (later stamps on top), antialiased, over the ground');
  const comp = covers => { let a = 0, out = []; for (const c of covers) { const w = (1 - a) * c; out.push(w); a += w; } return {a, out}; };
  const c1 = comp([1, 1]), c2 = comp([.5, .5]);
  ok(c1.out[0] === 1 && c1.out[1] === 0 && Math.abs(c2.a - .75) < 1e-12 && Math.abs(c2.out[0] - .5) < 1e-12, 'a full stamp hides everything under it; half-covered edges stack like paint');
  // paths: whole waves along a stroke, so drift returns them to the start
  ok(/gbF = 1\. \+ floor\(vec2\(h1, h2\)\*gbCu\);/.test(g) && /gbH = vec2\(h3, h4\)\*TAU \+ T\*floor\(u_drift \+ \.5\)/.test(g), 'each stroke follows its own Lissajous curve with whole frequencies, drifting whole cycles per loop');
  ok(/gbC = sym > \.5 \? vec2\(h3, h4\)\*u_spread : \(vec2\(h3, h4\)\*2\. - 1\.\)\*u_spread;/.test(g), 'mirrored strokes sit in the quadrant the mirror shows; unmirrored ones anywhere');
  ok(/if\(sym == 1\. \|\| sym == 3\.\) m\.x = abs\(m\.x\);/.test(g) && /if\(sym == 2\. \|\| sym == 3\.\) m\.y = abs\(m\.y\);/.test(g), 'mirrors fold the strokes\' coordinates');
  // draw on and wipe: empty at both ends of a cycle
  const span = f => [Math.max(0, 2 * f - 1), Math.min(1, 2 * f)];
  ok(/t1 = min\(1\., 2\.\*f\); t0 = max\(0\., 2\.\*f - 1\.\);/.test(g) && span(0)[1] === 0 && span(1)[0] === 1 && span(.5)[0] === 0 && span(.5)[1] === 1, 'draw on over the first half, wipe from the start over the second: empty at the seam, whole at the middle');
  ok(/fract\(uPhase\*floor\(u_drawCycles \+ \.5\) \+ j\*u_stagger\)/.test(g), 'strokes draw in whole cycles, staggered');
  // gradients
  ok(/float br = floor\(u_brush \+ \.5\), ph = uPhase\*floor\(u_speed \+ \.5\) - i\*u_travel\/max\(floor\(u_stamps \+ \.5\), 1\.\) - j\*u_strokeShift;/.test(g), 'gradients flow whole cycles per loop and shift along the stroke and from stroke to stroke');
  ok(/col = vec3\(mod\(g\.x \+ g\.y, 2\.\)\);/.test(g) && /float l = dot\(q\/r, vec2\(cos\(u_angle\), sin\(u_angle\)\)\)\*\.5 \+ \.5;/.test(g) && /else col = pal\(off \+ k\*u_rings - ph\);/.test(g), 'checker, linear and circular gradients');
  ok(/sqB = br < \.5 \|\| \(br > 2\.5 && br < 4\.5\) \? 1\. : 0\./.test(g) && /d = sq > \.5 \? max\(abs\(q\.x\), abs\(q\.y\)\) : length\(q\);/.test(g), 'square-gradient, checker and sunburst stamps are square tiles; ring discs, linear and zebra stamps are round');
  ok(/col = pal\(off \+ \(atan\(q\.y, q\.x\)\/TAU \+ \.5\)\*max\(1\., floor\(u_rings \+ \.5\)\) - ph\);/.test(g), 'sunburst: an angular gradient with whole repeats round the tile, so no seam where the angle wraps');
  // zebra: stripes measured across the stroke's direction, so neighbouring stamps line up into ribbons
  ok(/float v = dot\(q\/r, vec2\(-tg\.y, tg\.x\)\)\*\.5\*floor\(u_checks \+ \.5\) - ph;/.test(g) && /normalize\(gbPath\(min\(t \+ \.01, 1\.\)\) - gbPath\(max\(t - \.01, 0\.\)\) \+ 1e-5\)/.test(g), 'zebra stripes run along the stroke (measured across its direction)');
  const zebra = (px, py, cx, cy, tx, ty, r, n) => ((px - cx) / r * -ty + (py - cy) / r * tx) * .5 * n;
  ok(Math.abs(zebra(.3, .4, .1, .2, 1, 0, .1, 6) - zebra(.3, .4, .25, .2, 1, 0, .1, 6) * 1) < 1e-12, 'two stamps along a straight stroke give the same stripe at a pixel, so the ribbon is seamless');
  // compositions: a new seed for each, back to the first at the loop's end
  const compIdx = (ph, n) => ((Math.floor(ph * n) % n) + n) % n;
  ok(/float sh = floor\(u_shuffle \+ \.5\), ci = mod\(floor\(uPhase\*sh\), sh\)\*31\.7;/.test(g) && /hash11\(j\*7\.13 \+ 1\. \+ ci\)/.test(g) && compIdx(1, 3) === compIdx(0, 3) && compIdx(.5, 3) === 1 && compIdx(.99, 4) === 3, 'compositions cut to a new set of strokes and come back to the first at the loop\'s end');
  ok(/bool isEye = !rub && u_eye > \.001 && ii == int\(S\) - 1;/.test(g) && /\(rub \? u_eraseSize : isEye \? u_eye : 1\.\)/.test(g) && /1\. - smoothstep\(\.28, \.34, k\)/.test(g), 'an eye (rings round a dark pupil) ends each stroke when switched on');
  const taper = (t, tp) => 1 - tp * Math.pow(Math.abs(2 * t - 1), 2);
  ok(/u_size\*\(1\. - u_taper\*pow\(abs\(2\.\*tt - 1\.\), 2\.\)\)/.test(g) && /float tt = burst \? \.5\*bu\.y : t;/.test(g) && taper(.5, .3) === 1 && Math.abs(taper(0, .3) - .7) < 1e-12 && taper(1, .3) === taper(0, .3), 'strokes taper evenly toward both ends');
  ok(/sin\(dot\(id\*u_patSize, vec2\(1\., \.6\)\)\*u_waveK - T\*floor\(u_waveSpeed \+ \.5\)\)/.test(g), 'the ground\'s pattern moves in waves, whole cycles per loop');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  const B = R.BANKS.gradBrush;
  ok(B.length === 6 && R.MOTION_DEFS.gradBrush.length === 6, 'six presets and six motion sets');
  ok(new Set(B.map(p => p.p.brush)).size === 6 && new Set(B.map(p => p.p.symmetry)).size >= 3 && new Set(B.map(p => p.p.pattern)).size === 3 && new Set(B.map(p => p.p.draw)).size === 2, 'the presets cover all six brushes, three mirrors, all three grounds and both draw modes');
  ok(B.some(p => p.bg.mode === 2) && B.some(p => p.p.eye > 0) && B.some(p => p.p.eye === 0), 'a preset shows the transparent background; some end in eyes, some don\'t');
  ok(B.every(p => p.g.invert === 0), 'presets set invert off');
  ok(B.some(p => p.p.shuffle > 1), 'a preset cuts between compositions');
  const win = R.SCENE_DEFS.find(s => s.name === 'Collage window');
  ok(win && win.layers.length === 2 && B[win.layers[0].preset].p.brush === 4 && B[win.layers[1].preset].p.brush === 5 && B[win.layers[1].preset].bg.mode === 2, 'the Collage window scene lays transparent zebra ribbons over a sunburst');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'gradBrush')), 'a starter scene uses the Gradient brush');
}

section('brush erasers');
{
  for (const id of ['gradBrush', 'gradBlend']) {
    const sc = R.SCENES[id], P = k => sc.params.find(d => d[0] === k);
    ok(P('erase')[5] === 0 && P('erase')[1].split(':')[1].split('·').length === 4, `${id}: no erasers unless you ask for them; none, top, every other or all but the first`);
    ok(R.BANKS[id].every(e => e.p.erase === undefined || e.p.erase === 0), `${id}: the presets paint as they always did`);
    ok(P('erase')[6] === 'int' && P('eraseGap')[6] === 'int' && P('eraseGap')[2] === 1, `${id}: whole numbers`);
    ok(['erase', 'eraseSize', 'eraseRing', 'eraseGap'].every(k => sc.groups[k] === 'Eraser'), `${id}: the eraser controls sit together`);
  }
  const g = R.SCENES.gradBrush.glsl;
  ok(/bool rub = j > \.5 && \(er > 2\.5 \|\| \(er > 1\.5 \? mod\(j, 2\.\) > \.5 : er > \.5 && j > NS - 1\.5\)\);/.test(g), 'which strokes erase');
  const rubs = (er, n) => [0, 1, 2, 3].filter(j => j < n && j > .5 && (er > 2.5 || (er > 1.5 ? j % 2 > .5 : er > .5 && j > n - 1.5))).join('');
  ok(rubs(0, 4) === '' && rubs(1, 4) === '3' && rubs(2, 4) === '13' && rubs(3, 4) === '123' && [1, 2, 3].every(er => rubs(er, 1) === ''), 'none, the top one, every other or all but the first; a lone stroke always paints');
  ok(/cut \+= w; a \+= w;/.test(g) && /return bgDone\(vec4\(acc, 0\.\) \+ col\*\(1\. - a \+ cut\)\);/.test(g), 'what an eraser covers shows the ground, and counts as background for transparency');
  // front to back: [coverage, eraser?] of each stamp, top first; returns paint laid and ground showing
  const lay = list => { let a = 0, cut = 0, paint = 0; for (const [c, rub] of list) { const w = (1 - a)*c; if (rub) cut += w; else paint += w; a += w; } return [paint, 1 - a + cut]; };
  ok(lay([[1, true], [1, false]]).join() === '0,1', 'an eraser over paint: bare ground');
  ok(lay([[1, false], [1, true], [1, false]]).join() === '1,0', 'paint over an eraser covers the cut again');
  ok([[.3, .7], [.5, 1]].every(([x, y]) => { const [p, b] = lay([[x, true], [y, false]]); return Math.abs(p + b - 1) < 1e-12; }), 'at a soft edge paint and ground still add up to one');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Brush studies');
  const erasers = G.items.map(i => defs[i]).filter(d => d.layers.some(l => l.p && l.p.erase > 0));
  ok(erasers.length === 2 && erasers.some(d => d.layers.length > 1 && d.layers[1].bg.mode === 2 && d.layers[1].p.eraseRing > 0), 'two starters show erasers, one cutting rings through to the layer below');
}

section('letter brush');
{
  const TS = vm.runInContext(fnSource('textShown') + 'textShown', vm.createContext({SCENES: R.SCENES}));
  for (const id of ['gradBrush', 'gradBlend']) {
    const sc = R.SCENES[id], st = brush => ({scene: id, text: {str: 'A'}, p: {brush}});
    ok(sc.text === true && sc.section !== 'text' && R.groupOf(id) === 'graphic' && sc.textFor.join() === 'brush,7', `${id}: carries text for its letter brush, and stays under Graphic & glyph`);
    ok(!TS(st(6)) && TS(st(7)) && TS(st(6), {brush: 7}), `${id}: its text shows only with the letter brush, by its own setting or by a moving one`);
    ok(/textFor && !textShown\(l\.st\)/.test(fnSource('fontNeeds')), 'an export only waits for a font the brush shows');
    ok(R.BANKS[id].every(e => (e.p.brush ?? 0) < 7), `${id}: no preset uses it`);
  }
  ok(TS({scene: 'textEcho', text: {str: 'A'}, p: {}}) && !TS({scene: 'flower', p: {}}), 'a text visualizer always shows its text; one without text never does');
  ok(/textShown\(S\)/.test(fnSource('exWords') || script.slice(script.indexOf('const exWords'), script.indexOf('const exWords') + 200)) && /str = textShown\(S\) && S\.text\.str/.test(script), 'words the brush isn\'t showing are not passed on to Overview and Explore');
  const g = R.SCENES.gradBrush.glsl;
  ok(g.indexOf('if(d > r*lb + px) continue;') > 0 && g.indexOf('if(d > r*lb + px) continue;') < g.indexOf('d = r + r*gbLetterSD('), 'a stamp out of reach is skipped before the field is read');
  // no corner of a letter's box is further out than GB_LETTER radii, whatever its shape
  const far = Math.max(...[.05, .3, .575, .8, 1, 3, 40].flatMap(x => [.1, .5, .575, 1, 3].map(y => Math.hypot(x, y)/Math.max(x, .75*y, .01))));
  ok(far <= +/GB_LETTER = ([\d.]+)/.exec(g)[1], `the circle round a stamp holds its corners (${far.toFixed(3)} radii)`);
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Brush studies');
  const type = G.items.map(i => defs[i].layers[0]).filter(l => l.p && l.p.brush === 7);
  ok(type.length === 2 && type.some(l => l.p.letters === 1) && type.some(l => l.p.letters === 0) && type.every(l => R.TEXT_FONTS === undefined || R.TEXT_FONTS.includes(l.txt.font)), 'two starters show it: one letter as a stamp, and a word spelled along the stroke');
}

section('drawn strokes');
{
  const c = vm.createContext({Math, Number, Array, Float32Array, WeakMap, JSON, SCENES: R.SCENES, motionApply: x => x});
  vm.runInContext('const DRAWN_N = ' + /DRAWN_N = (\d+)/.exec(script)[1] + ';' + fs.readFileSync(path.join(ROOT, 'src/js/09h1-drawn-paths.js'), 'utf8') + fnSource('addDrawnStroke') + fnSource('dropDrawnStroke') +
    ';globalThis.D = {cleanDrawn, drawnSamples, drawnUniforms, DRAWN_N, DRAWN_MAX, DRAWN_STANDIN, addDrawnStroke, dropDrawnStroke};', c);
  const D = c.D, J = JSON.stringify, wave = Array.from({length: 300}, (_, i) => [-1.6 + 3.2*i/299, .7*Math.sin(i/20)]);
  // what a link or a file may carry
  ok(D.cleanDrawn('x') === undefined && D.cleanDrawn([[[0, 0]], [[NaN, 1], [0, 0]], 7]) === undefined && D.cleanDrawn(Array(9).fill([[0, 0], [5, .12345]])).length === 4 && J(D.cleanDrawn([[[0, 0], [5, .12345]]])) === '[[[0,0],[1,0.123]]]', 'broken strokes are dropped, points are clamped and rounded, four strokes at most');
  // drawing: the first stroke turns the look over to drawn strokes; each adds one, up to four
  const st = {p: {path: 2, wander: .55, spread: .35, sway: .15, len: .45, stamps: 48, strokes: 3, draw: 0}};
  ok(D.addDrawnStroke(st, wave) && J(st.p) === J({path: 7, wander: 1, spread: 0, sway: 0, len: 1, stamps: 120, strokes: 1, draw: 1}), 'the first stroke lies where it was drawn and replays over the loop');
  st.p.draw = 0; st.p.wander = .8;
  for (let i = 0; i < 3; i++) ok(D.addDrawnStroke(st, wave), 'another stroke');
  ok(!D.addDrawnStroke(st, wave) && st.drawn.length === 4 && st.p.strokes === 4 && st.p.draw === 0 && st.p.wander === .8, 'a fifth is refused, and later strokes leave the settings alone');
  ok(st.drawn.every(s => s.length <= 32) && J(st.drawn).length < 2200, `four busy strokes stay short in a link (${J(st.drawn).length} characters before packing)`);
  const s = D.drawnSamples(st.drawn[0]), gaps = s.slice(1).map((v, i) => Math.hypot(v[0] - s[i][0], v[1] - s[i][1]));
  ok(s.length === D.DRAWN_N && Math.hypot(s[0][0] - wave[0][0], s[0][1] - wave[0][1]) < .003 && Math.hypot(s.at(-1)[0] - wave[299][0], s.at(-1)[1] - wave[299][1]) < .003, 'a stroke starts and ends where it was drawn');
  ok(Math.max(...s.map(v => Math.min(...wave.map(w => Math.hypot(v[0] - w[0], v[1] - w[1]))))) < .03, 'and keeps close to the line in between');
  ok(Math.min(...gaps) > .7*Math.max(...gaps), 'its points are evenly spaced, so stamps are too');
  const u = D.drawnUniforms(st.drawn); ok(gaps.every(x => x*(D.DRAWN_N - 1) <= u.speed[0]) && u === D.drawnUniforms(st.drawn), 'no part of it is faster than the top speed the shader skips stamps by; worked out once');
  ok(D.drawnUniforms(undefined).path.some(v => v) && D.cleanDrawn(D.DRAWN_STANDIN).length === 1, 'something shows before anything is drawn');
  D.dropDrawnStroke(st); ok(st.drawn.length === 3 && st.p.strokes === 3, 'remove the last'); D.dropDrawnStroke(st, true); ok(!('drawn' in st), 'clear');
  for (const id of ['gradBrush', 'gradBlend']) ok(R.SCENES[id].drawn === true && R.BANKS[id].every(e => (e.p.path ?? 0) < 7), `${id}: can be drawn on; no preset is`);
  // a look carries it: presets of your own, links, the sanitizer, morphs
  ok(/if\(st\.drawn\) o\.d = st\.drawn;/.test(script) && /if\(o\.d\) st\.drawn = o\.d;/.test(script) && /drawn:S\.drawn \? clone\(S\.drawn\) : undefined/.test(script) && /cleanDrawn\(o\.drawn\)/.test(fnSource('sanitizeState')), 'links, saved presets and files carry the strokes, cleaned on the way in');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Brush studies');
  const own = G.items.map(i => defs[i].layers[0]).filter(l => l.drawn);
  ok(own.length === 2 && own.every(l => l.p.path === 7 && l.p.strokes === l.drawn.length && J(D.cleanDrawn(l.drawn)) === J(l.drawn)), 'two starters show drawn strokes');
}

section('gradient blends');
{
  const sb = R.SCENES.gradBrush, sc = R.SCENES.gradBlend, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc.glsl === sb.glsl && sc.params.map(d => d[0]).join() === sb.params.map(d => d[0]).join() && sc.params.every((d, i) => d[3] === sb.params[i][3] && d[2] === sb.params[i][2]),
    'Gradient blends shares the Gradient brush shader and controls (same ranges)');
  ok(P('brush')[5] === 6 && P('path')[5] === 1 && P('strokes')[5] === 1 && P('eye')[5] === 0 && P('pattern')[5] === 0 && P('symmetry')[5] === 0 && P('taper')[5] === 0 && P('len')[5] === 1,
    'it starts as one soft tube on a zigzag: no eye, no mirror, no taper, a plain ground, the whole path');
  ok(sb.params.find(d => d[0] === 'brush')[5] === 1 && sb.params.find(d => d[0] === 'path')[5] === 0 && sb.params.find(d => d[0] === 'eye')[5] === 1.6, 'Gradient brush keeps its own defaults');
  ok(sc.group === 'graphic' && sc.bg === true && R.groupOf('gradBlend') === 'graphic', 'listed under Graphic & glyph');
  // the set paths, as the shader draws them
  const PI = Math.PI, TAU = 2*PI, fract = x => x - Math.floor(x), mix = (a, b, t) => [a[0] + (b[0] - a[0])*t, a[1] + (b[1] - a[1])*t];
  const shape = (pth, s, cu) => {
    if (pth < 1.5) { const f = s*2*cu; return [-1 + 2*s, .7*(4*Math.abs(fract(f*.5) - .5) - 1)]; }
    if (pth < 2.5) { const n = cu + 3, f = s*2*n, k = Math.floor(f), fr = f - k, v = k => [Math.cos(PI*.5 + k*PI/n)*(k % 2 < .5 ? 1 : .48), Math.sin(PI*.5 + k*PI/n)*(k % 2 < .5 ? 1 : .48)]; return mix(v(k), v(k + 1), fr); }
    if (pth < 3.5) { const th = (cu + 1)*TAU*s; return [-.6 + 1.2*s - .38*Math.sin(th), -.38*Math.cos(th)]; }
    if (pth < 4.5) return [-1 + 2*s, .6*Math.sin(cu*PI*s)];
    const th = TAU*s, q = 2*cu + 1, r = (2 + Math.cos(q*th))/3; return [Math.cos(2*th)*r, Math.sin(2*th)*r];
  };
  ok(/return vec2\(-1\. \+ 2\.\*s, \.7\*\(4\.\*abs\(fract\(f\*\.5\) - \.5\) - 1\.\)\);/.test(g) && /float f = s\*2\.\*cu;/.test(g), 'zigzag: the shader\'s formula');
  ok(/float n = cu \+ 3\., f = s\*2\.\*n, k = floor\(f\), fr = f - k;/.test(g) && /\(mod\(k, 2\.\) < \.5 \? 1\. : \.48\)/.test(g) && /return mix\(v0, v1, fr\);/.test(g), 'star: the shader\'s formula');
  ok(/float th = \(cu \+ 1\.\)\*TAU\*s;/.test(g) && /return vec2\(-\.6 \+ 1\.2\*s - \.38\*sin\(th\), -\.38\*cos\(th\)\);/.test(g), 'coil: the shader\'s formula');
  ok(/if\(pth < 4\.5\) return vec2\(-1\. \+ 2\.\*s, \.6\*sin\(cu\*PI\*s\)\);/.test(g) && /float th = TAU\*s, q = 2\.\*cu \+ 1\.;/.test(g) && /return vec2\(cos\(2\.\*th\), sin\(2\.\*th\)\)\*\(2\. \+ cos\(q\*th\)\)\/3\.;/.test(g), 'wave and knot: the shader\'s formulas');
  const N = 4000, pts = (pth, cu) => Array.from({length: N + 1}, (_, i) => shape(pth, i/N, cu));
  const turns = (a, axis) => { let n = 0, last = 0; for (let i = 1; i < a.length; i++) { const d = Math.sign(a[i][axis] - a[i - 1][axis]); if (d && last && d !== last) n++; if (d) last = d; } return n; };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
  let zig = true, star = true, coil = true, wave = true, knot = true;
  for (const cu of [1, 2, 3, 6]) {
    const z = pts(1, cu);
    if (turns(z, 1) !== 2*cu - 1 || Math.abs(z[0][1] - .7) > 1e-12) zig = false;   // 2*curl segments, starting high
    const segLen = cu => { const a = shape(1, 0, cu), b = shape(1, 1/(2*cu), cu); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    if (Math.abs(Math.hypot(shape(1, 1.5/(2*cu), cu)[0] - shape(1, 1/(2*cu), cu)[0], shape(1, 1.5/(2*cu), cu)[1] - shape(1, 1/(2*cu), cu)[1]) - segLen(cu)/2) > 1e-9) zig = false;   // equal segments
    const st = pts(2, cu), n = cu + 3, corners = Array.from({length: 2*n}, (_, k) => shape(2, k/(2*n), cu));
    const outer = corners.filter(v => Math.abs(Math.hypot(...v) - 1) < 1e-9).length, inner = corners.filter(v => Math.abs(Math.hypot(...v) - .48) < 1e-9).length;
    if (!near(st[0], st[N]) || outer !== n || inner !== n) star = false;   // closed, curl+3 points
    const c = pts(3, cu);
    if (turns(c, 0) !== 2*(cu + 1) || c[N][0] <= c[0][0]) coil = false;   // each loop runs back on itself
    const w = pts(4, cu);
    if (turns(w, 1) !== cu || Math.abs(w[0][1]) > 1e-12 || Math.abs(w[N][1]) > 1e-9) wave = false;   // curl half-waves
    const k = pts(5, cu);
    if (!near(k[0], k[N]) || turns(k.map(v => [Math.hypot(...v), 0]), 0) !== 2*(2*cu + 1) - 1) knot = false;   // closed, 2*curl+1 lobes
  }
  ok(zig, 'zigzag: 2×curl equal segments, starting high');
  ok(star, 'star: closed, with curl+3 points (outer and inner corners in turn)');
  ok(coil, 'coil: curl+1 loops, each running back on itself, along a line');
  ok(wave, 'wave: curl half-waves, starting and ending on the centre line');
  ok(knot, 'knot: closed, with 2×curl+1 lobes');
  ok(pts(1, 2).concat(pts(2, 2), pts(3, 2), pts(4, 2), pts(5, 2)).every(v => Math.abs(v[0]) <= 1.0001 && Math.abs(v[1]) <= 1.0001), 'every set path stays within -1..1 (the reach then scales it)');
  // stretches of stamps are skipped by a top speed for each path (gbV): no path may move faster than it says
  ok(/: gbPth < 1\.5 \? length\(vec2\(2\., 2\.8\*gbCu\)\) : gbPth < 2\.5 \? 2\.\*n\*sqrt\(1\.2304 - \.96\*cos\(PI\/n\)\)/.test(g) && /gbPth < 3\.5 \? 1\.2 \+ \.38\*\(gbCu \+ 1\.\)\*TAU : gbPth < 4\.5 \? length\(vec2\(2\., \.6\*PI\*gbCu\)\) : TAU\*length\(vec2\(2\., \(2\.\*gbCu \+ 1\.\)\/3\.\)\)/.test(g), 'the top speeds: the shader\'s formulas');
  const top = (pth, cu) => { const n = cu + 3; return [0, Math.hypot(2, 2.8*cu), 2*n*Math.sqrt(1.2304 - .96*Math.cos(PI/n)), 1.2 + .38*(cu + 1)*TAU, Math.hypot(2, .6*PI*cu), TAU*Math.hypot(2, (2*cu + 1)/3)][pth]; };
  for (const pth of [1, 2, 3, 4, 5]) for (let cu = 1; cu <= 6; cu++) { const q = pts(pth, cu); ok(q.every((v, i) => !i || Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1])*N <= top(pth, cu)*1.0001), `path ${pth}, curl ${cu}: never faster than its top speed`); }
  // the set path sways whole cycles and keeps free curves as they were
  ok(/gbTurn = gbSway\(j\);/.test(g) && /vec2 s = gbC \+ u_wander\*gbTurn\*gbShape\(gbPth, t\*u_len, gbCu, gbJ\);/.test(g) && /float a = u_sway\*sin\(T\*floor\(u_drift \+ \.5\) \+ j\*1\.7\);/.test(g) && /return mat2\(cos\(a\), sin\(a\), -sin\(a\), cos\(a\)\);/.test(g),
    'a set path is scaled by the reach, cut to the stroke length and swayed by whole drift cycles per loop');
  ok(g.indexOf('if(gbPth > .5){') > 0 && g.indexOf('if(gbPth > .5){') < g.indexOf('return gbC + u_wander*sin(gbF*('), 'path 0 still draws the free Lissajous curves');
  // soft tube: colour runs along the stroke, light falls from one side
  ok(/if\(br > 5\.5\)\{/.test(g) && /col = pal\(off - ph\)\*\(\.62 \+ \.38\*max\(dot\(N, L\), 0\.\)\);/.test(g) && /L = normalize\(vec3\(cos\(u_light\), sin\(u_light\), 1\.\)\)/.test(g),
    'soft tube: the colour comes from the stroke position (ph), not the radius, shaded by a light from one side');
  ok(/vec2 nq = q\/r, ax = vec2\(-tg\.y, tg\.x\), nn = ax\*dot\(nq, ax\) \+ tg\*max\(dot\(nq, tg\)\*cap, 0\.\)\*cap;/.test(g) && /smoothstep\(\.55, 1\., length\(nn\)\)/.test(g),
    'the tube body is shaded across the stroke only (a cylinder), the end caps as spheres on their outer halves');
  ok(/float cap = i == floor\(t1\*\(S - 1\.\) \+ 1e-4\) \? 1\. : i == ceil\(t0\*\(S - 1\.\) - 1e-4\) \? -1\. : 0\.;/.test(g) && /gbStamp\(q, r, letter \? clamp\(d\/r\*2\. - 1\., 0\., 1\.\) : length\(q\)\/r, sq, al, j, isEye \? 1\. : 0\., off, tg, cap\)/.test(g) && /if\(!letter\) tg = burst \? gbTurn\*vec2\(cos\(bu\.x\), sin\(bu\.x\)\) : br < 4\.5 \? vec2\(1\., 0\.\)/.test(g),
    'the caps are the first and last stamps drawn (also while drawing on), and the soft tube gets the stroke direction');
  // the shading, run as JavaScript: stamp centre c on a stroke with direction tg, pixel p
  const tube = (px, py, cx, cy, tx, ty, cap, la, r = .1) => {
    const nx = (px - cx)/r, ny = (py - cy)/r, ax = [-ty, tx], da = nx*ax[0] + ny*ax[1], dt = Math.max((nx*tx + ny*ty)*cap, 0)*cap, n = [ax[0]*da + tx*dt, ax[1]*da + ty*dt];
    const z = Math.sqrt(Math.max(0, 1 - n[0]*n[0] - n[1]*n[1])), L = [Math.cos(la), Math.sin(la), 1], l = Math.hypot(...L);
    return .62 + .38*Math.max((n[0]*L[0] + n[1]*L[1] + z*L[2])/l, 0);
  };
  ok(Math.abs(tube(.03, .05, 0, 0, 1, 0, 0, 2.36) - tube(.03, .05, .06, 0, 1, 0, 0, 2.36)) < 1e-12, 'two neighbouring stamps shade a pixel the same, so the tube has no ridges');
  ok(Math.abs(tube(.08, .05, 0, 0, 1, 0, 1, 2.36) - tube(.08, .05, 0, 0, 1, 0, 0, 2.36)) > .01 && Math.abs(tube(-.08, .02, 0, 0, 1, 0, -1, 2.36) - tube(-.08, .02, 0, 0, 1, 0, 0, 2.36)) > .01, 'the end cap is round ahead of its centre, the start cap behind it');
  ok(tube(-.08, .05, 0, 0, 1, 0, 1, 2.36) === tube(-.08, .05, 0, 0, 1, 0, 0, 2.36) && tube(.08, .05, 0, 0, 1, 0, -1, 2.36) === tube(.08, .05, 0, 0, 1, 0, 0, 2.36), 'each cap\'s inner half is shaded like the body, so the cap meets it without a seam');
  ok(tube(0, .06, 0, 0, 1, 0, 0, 2.36) > tube(0, -.06, 0, 0, 1, 0, 0, 2.36) + .2 && tube(0, -.06, 0, 0, 1, 0, 0, -.78) > tube(0, .06, 0, 0, 1, 0, 0, -.78) + .2, 'the lit side follows the light angle');
  const ph = (i, S, travel) => -i*travel/S;
  ok(ph(0, 140, 1) - ph(140, 140, 1) === 1 && ph(0, 140, 0) === ph(140, 140, 0), 'travel 1 runs the whole palette along the tube; travel 0 leaves it one colour');
  const sqB = br => br < .5 || (br > 2.5 && br < 4.5) ? 1 : 0;
  ok(sqB(6) === 0 && /if\(br > 5\.5\)\{[^}]*\}\s*if\(br > 4\.5\)\{/.test(g.replace(/\n/g, ' ')), 'soft tube stamps are round, and checked before zebra');
  // presets
  const B = R.BANKS.gradBlend;
  ok(B.length === 6 && R.MOTION_DEFS.gradBlend.length === 6, 'six presets and six motion sets');
  ok(B.every(p => p.p.brush === 6 && p.p.eye === 0 && p.p.symmetry === 0 && p.p.pattern === 0) && new Set(B.map(p => p.p.path)).size === 6, 'every preset is a soft tube, and together they show all six set paths');
  ok(B.every(p => p.g.grain >= .04 && p.bg.mode === 0 && p.g.invert === 0), 'every preset has fine grain over a flat ground');
  ok(B.some(p => p.p.draw === 1) && B.some(p => p.p.strokes > 1) && B.some(p => p.p.speed < 0), 'one draws on and wipes, one has several tubes, one flows backwards');
  ok(B.every(p => p.p.stamps >= 100), 'presets use enough stamps for smooth tubes');
  // burst: spokes from the centre, each its own tube
  ok(/vec3 gbBurst\(float s, float cu, float j\)\{/.test(g) && /float K = 2\.\*cu \+ 2\., f = min\(s, \.99999\)\*K, k = floor\(f\);/.test(g) && /return vec3\(\(k \+ \.5\*mod\(j, 2\.\)\)\*TAU\/K, f - k, 1\. - \.22\*j\);/.test(g) && /return vec2\(cos\(b\.x\), sin\(b\.x\)\)\*b\.y\*b\.z;/.test(g),
    'burst: the shader\'s formula');
  const burstAt = (s, cu, j) => { const K = 2*cu + 2, f = Math.min(s, .99999)*K, k = Math.floor(f); return [(k + .5*(j % 2))*TAU/K, f - k, 1 - .22*j]; };
  let spokes = true, rings = true;
  for (const cu of [1, 2, 4, 6]) {
    const K = 2*cu + 2, S = 160, angs = new Set(), caps = {end: 0, start: 0};
    for (let i = 0; i < S; i++) {
      const t = i/(S - 1), b = burstAt(t, cu, 0), dt = 1/(S - 1); angs.add(b[0].toFixed(6));
      if (b[1] < 0 || b[1] >= 1) spokes = false;
      const cap = i === S - 1 ? 1 : i === 0 ? -1 : burstAt(t + dt, cu, 0)[0] !== b[0] ? 1 : burstAt(t - dt, cu, 0)[0] !== b[0] ? -1 : 0;
      if (cap === 1) caps.end++; if (cap === -1) caps.start++;
    }
    if (angs.size !== K || caps.end !== K || caps.start !== K) spokes = false;   // 2*curl+2 spokes, each with a tip and a base
    const a0 = burstAt(.01, cu, 0), a1 = burstAt(.01, cu, 1);
    if (Math.abs(a1[0] - a0[0] - Math.PI/K) > 1e-9 || !(a1[2] < a0[2]) || burstAt(.01, cu, 3)[2] !== 1 - .66) rings = false;   // further strokes: shorter, between the spokes
  }
  ok(spokes, 'burst: 2×curl+2 spokes, each run from the centre out, each with its own tip and base cap');
  ok(rings, 'burst: each further stroke is a shorter ring of spokes, set halfway between the last ring\'s');
  ok(/if\(burst && cap == 0\.\)\{/.test(g) && /cap = gbBurst\(\(t \+ dt\)\*u_len, cu, j\)\.x != bu\.x \? 1\. : gbBurst\(\(t - dt\)\*u_len, cu, j\)\.x != bu\.x \? -1\. : 0\.;/.test(g), 'the shader caps every spoke where the next or last stamp is on another spoke');
  ok(/float al = burst \? clamp\(bu\.y \+ dot\(q, tg\)\/max\(bu\.z\*u_wander, 1e-3\), 0\., 1\.\)\*S : i;/.test(g), 'a burst colours each spoke base to tip by the pixel\'s own distance out (no banding between its few stamps)');
  const al = (u, along, len, wander) => Math.min(1, Math.max(0, u + along/(len*wander)));
  ok(Math.abs(al(.5, .021, 1, .42) - al(.55, 0, 1, .42)) < 1e-12 && al(0, -.1, 1, .42) === 0 && al(1, .1, 1, .42) === 1, 'the colour follows the pixel along the spoke continuously, held within base and tip');
  const rad = (u, taper) => 1 - taper*Math.pow(Math.abs(2*(.5*u) - 1), 2);
  ok(rad(1, .7) === 1 && Math.abs(rad(0, .7) - .3) < 1e-12 && rad(.5, .7) < 1, 'a burst\'s spokes taper toward the centre only (droplets), full at the tip');
  ok(B.some(p => p.p.path === 6 && p.p.strokes > 1 && p.p.speed === 0), 'a burst preset, with a second ring, its colours held base to tip');
}

section('opArt');
{
  const sc = R.SCENES.opArt, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'mode')).join() === 'warped stripes,checker,concentric rings,dot field', 'warped stripes, checker, concentric rings or a dot field');
  ok(opts(sc.params.find(d => d[0] === 'ringShape')).join() === 'squares,diamonds,circles', 'rings as squares, diamonds or circles');
  ok(opts(sc.params.find(d => d[0] === 'colourMode')).join() === 'palette,black & white,palette on black,palette on background' && sc.bg === true, 'palette, black and white, or palette on black or on the (transparent) background');
  for (const id of ['waveCycles', 'scroll', 'orbitCycles', 'pulseCycles', 'spin', 'flow', 'colours']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // the band filter: opBand is the exact box average of "band k is on" (bands of width 1, period n)
  const I = (x, k, n) => { const c = Math.floor(x / n); return c + Math.min(Math.max(x - c * n - k, 0), 1); };
  const band = (x, w, k, n) => (I(x + w / 2, k, n) - I(x - w / 2, k, n)) / w;
  ok(/return c \+ clamp\(x - c\*n - k, 0\., 1\.\);/.test(g) && /\(opI\(x \+ w\*\.5, k, n\) - opI\(x - w\*\.5, k, n\)\)\/w/.test(g), 'the shader\'s band filter is the one checked here');
  let bw = 0, sum = 0, wide = 0;
  for (let t = 0; t < 400; t++) {
    const x = (t * 7.31) % 40 - 20, w = .02 + (t % 13) * .37, n = 2 + t % 3, k = t % n;
    let num = 0; const M = 4000;
    for (let i = 0; i < M; i++) { const y = x - w / 2 + (i + .5) * w / M; num += ((Math.floor(y) % n) + n) % n === k ? 1 : 0; }
    bw = Math.max(bw, Math.abs(band(x, w, k, n) - num / M));
    let s = 0; for (let j = 0; j < n; j++) s += band(x, w, j, n); sum = Math.max(sum, Math.abs(s - 1));
  }
  for (const n of [2, 3, 4]) for (let k = 0; k < n; k++) wide = Math.max(wide, Math.abs(band(3.7, n * 5, k, n) - 1 / n));
  ok(bw < 2e-3, `each band's share matches a brute-force average over the pixel (worst ${bw.toExponential(1)})`);
  ok(sum < 1e-9, 'the bands\' shares always add up to one (no gaps or double colour)');
  ok(wide < 1e-9, 'a pixel wider than whole colour periods settles to the plain average (no moiré)');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once, outside every branch');
  ok(/float w = max\(w0\*length\(gf\), 1e-4\);/.test(g) && /float w0 = px\*J;/.test(g), 'filter width = pixel × the lens\'s stretch × |∇f|');
  // stripes: the shader's gradient matches a numerical derivative
  const N = 18, A0 = 1.3, ag = .6, K = 1.7 * Math.PI, ph = .8;
  const fS = (x, y) => x * N + A0 * (1 + ag * y) * Math.sin(K * y + ph);
  const gS = (x, y) => [N, A0 * ag * Math.sin(K * y + ph) + A0 * (1 + ag * y) * K * Math.cos(K * y + ph)];
  let ge = 0;
  for (const [x, y] of [[.1, .3], [-.7, -.4], [.5, .9]]) { const e = 1e-6, a = gS(x, y); ge = Math.max(ge, Math.abs(a[0] - (fS(x + e, y) - fS(x - e, y)) / (2 * e)), Math.abs(a[1] - (fS(x, y + e) - fS(x, y - e)) / (2 * e))); }
  ok(ge < 1e-4 && /vec2 gf = vec2\(N, u_amp\*u_ampGrow\*sn \+ A\*K\*cos\(K\*q\.y \+ ph\)\);/.test(g), 'the stripes\' gradient (for the filter width) is right');
  // rings: f' = N(1 + a cos) never folds, and f is continuous as the wave number goes to zero
  ok(/float f = N\*d \+ a\*N\*\(sin\(kk\*d - ph\) \+ sin\(ph\)\)\/kk - sc\*n;/.test(g), 'ring widths swing as a wave runs out from the centre');
  const fR = (d, a, kk, p) => 18 * d + a * 18 * (Math.sin(kk * d - p) + Math.sin(p)) / kk;
  let mono = true; for (let d = 0; d < 2; d += .001) if (fR(d + .001, .95, 4, 1) <= fR(d, .95, 4, 1)) mono = false;
  ok(mono && Math.abs(fR(.5, .6, 1e-3, 1.2) - 18 * .5 * (1 + .6 * Math.cos(1.2))) < 5e-3, 'rings never fold (width swing < 1), and stay smooth with no wave');
  // the lens: g = 1 − b(1 − s²)², one-to-one over the slider range, smooth at its rim
  let lensOk = true;
  for (const b of [-1, -.5, .5, .9]) for (let s = 0; s <= 1; s += .01) { const e = 1 - s * s, gg = 1 - b * e * e, gr = gg + 4 * b * s * s * e; if (gg <= 0 || gr <= .05) lensOk = false; }
  ok(lensOk && /float g = 1\. - b\*e\*e, gr = g \+ 4\.\*b\*s\*s\*e;/.test(g), 'the bulge / pinch lens never folds over (both stretches stay positive)');
  ok(sc.params.find(d => d[0] === 'bulge')[3] < 1, 'the bulge is capped below 1, where the lens would collapse');
  // seamless: whole cycles and whole colour periods
  ok(/sc = uPhase\*floor\(u_scroll \+ \.5\)/.test(g) && /- sc\*n/.test(g) && /sh = sc\*max\(n - 1\., 1\.\)/.test(g), 'bands scroll whole colour periods per loop (dots whole colour cycles of cells)');
  ok(/ph = T\*floor\(u_waveCycles \+ \.5\)/.test(g) && /rot\(u_angle \+ T\*floor\(u_spin \+ \.5\)\)/.test(g), 'the warp runs whole cycles and the pattern turns whole turns');
  ok(/cov = mix\(cov, min\(PI\*r0\*r0, 1\.\), smoothstep\(\.35, 1\., w\)\)/.test(g), 'dots finer than a pixel settle to their average cover');
  ok(R.BANKS.opArt.length === 6 && R.MOTION_DEFS.opArt.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.opArt.map(p => p.p.mode)).size === 4, 'the presets cover all four patterns');
  ok(R.BANKS.opArt[0].p.colourMode === 1, 'the base preset is black and white');
  ok(R.BANKS.opArt.some(p => p.p.bulge > 0) && R.BANKS.opArt.some(p => p.p.bulge < 0), 'presets show the bulge (Vasarely\'s sphere) and the pinch');
  ok(R.BANKS.opArt.some(p => p.bg.mode === 2 && p.p.colourMode === 3), 'a preset floats on the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'opArt')), 'a starter scene uses Op-art');
}

section('gyroid');
{
  const sc = R.SCENES.gyroid, g = sc.glsl;
  const opts = d => String(d[1]).split(':')[1].split('·').map(s => s.trim());
  ok(opts(sc.params.find(d => d[0] === 'shapeA')).join() === 'gyroid,Schwarz P,diamond' && opts(sc.params.find(d => d[0] === 'shapeB')).join() === 'gyroid,Schwarz P,diamond', 'gyroid, Schwarz P or diamond, for either end of the morph');
  ok(opts(sc.params.find(d => d[0] === 'walls')).join() === 'thin sheet,solid labyrinth' && opts(sc.params.find(d => d[0] === 'shading')).join() === 'palette,iridescent', 'thin sheet or solid; palette or iridescent shading');
  ok(sc.group === 'forms' && sc.bg === true, 'listed with the 3D forms, over an optional (transparent) background');
  for (const id of ['shapeA', 'shapeB', 'morphCycles', 'speed', 'swayCycles', 'roll', 'steps', 'flow', 'seamFreq', 'pulseCycles']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  // the three surfaces, as in the shader: (f, ∇f) in lattice units
  const { sin, cos, PI, SQRT2 } = Math;
  const sh = (k, u) => {
    if (k === 0) { const q = [u[0] + PI / 2, u[1], u[2]], s = q.map(sin), c = q.map(cos); return [s[0] * c[1] + s[1] * c[2] + s[2] * c[0], c[0] * c[1] - s[2] * s[0], c[1] * c[2] - s[0] * s[1], c[2] * c[0] - s[1] * s[2]]; }
    if (k === 1) { const s = u.map(sin), c = u.map(cos); return [(c[0] + c[1] + c[2]) * .5, -s[0] * .5, -s[1] * .5, -s[2] * .5]; }
    const q = [u[0] + u[2], u[2] - u[0], SQRT2 * u[1] + PI / 2], s = q.map(sin), c = q.map(cos);
    const f = s[0] * s[1] * s[2] + s[0] * c[1] * c[2] + c[0] * s[1] * c[2] + c[0] * c[1] * s[2];
    const gx = c[0] * s[1] * s[2] + c[0] * c[1] * c[2] - s[0] * s[1] * c[2] - s[0] * c[1] * s[2];
    const gy = s[0] * c[1] * s[2] - s[0] * s[1] * c[2] + c[0] * c[1] * c[2] - c[0] * s[1] * s[2];
    const gz = s[0] * s[1] * c[2] - s[0] * c[1] * s[2] - c[0] * s[1] * s[2] + c[0] * c[1] * c[2];
    return [f, gx - gy, SQRT2 * gz, gx + gy];
  };
  ok(/vec3 q = u \+ vec3\(PI\*\.5, 0\., 0\.\)/.test(g) && /return vec4\(c\.x \+ c\.y \+ c\.z, -s\)\*\.5;/.test(g) && /vec3 q = vec3\(u\.x \+ u\.z, u\.z - u\.x, 1\.4142136\*u\.y \+ PI\*\.5\)/.test(g), 'the shader places the surfaces as checked here');
  let ge = 0;
  for (let k = 0; k < 3; k++) for (const u of [[.3, 1.1, -.7], [2.2, -1.4, .5], [-.9, .2, 3.1]]) {
    const a = sh(k, u), e = 1e-6;
    for (let i = 0; i < 3; i++) { const up = u.slice(), um = u.slice(); up[i] += e; um[i] -= e; ge = Math.max(ge, Math.abs(a[i + 1] - (sh(k, up)[0] - sh(k, um)[0]) / (2 * e))); }
  }
  ok(ge < 1e-5, 'each surface\'s analytic gradient (for the distance f/|∇f|) is right');
  // reference forms: the placed fields are the gyroid, Schwarz P and diamond (Schwarz D) of the literature
  const G = (x, y, z) => sin(x) * cos(y) + sin(y) * cos(z) + sin(z) * cos(x);
  const D = (x, y, z) => sin(x) * sin(y) * sin(z) + sin(x) * cos(y) * cos(z) + cos(x) * sin(y) * cos(z) + cos(x) * cos(y) * sin(z);
  ok([[.4, .9, -1.3], [2, 1, .2]].every(([x, y, z]) => Math.abs(sh(0, [x, y, z])[0] - G(x + PI / 2, y, z)) < 1e-12 && Math.abs(sh(2, [x, y, z])[0] - D(x + z, z - x, SQRT2 * y + PI / 2)) < 1e-12), 'the gyroid is shifted and the diamond turned and scaled (×√2, a similarity), not distorted');
  // the flight axis is clear for every surface and every mix of two, at any thickness on the slider
  let axisMin = 9, per = 0;
  for (let z = 0; z < 2 * PI; z += .01) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (const m of [0, .25, .5, .75, 1]) {
    axisMin = Math.min(axisMin, (1 - m) * sh(a, [0, 0, z])[0] + m * sh(b, [0, 0, z])[0]);
  }
  for (let k = 0; k < 3; k++) for (const u of [[.3, 1.1, -.7], [2.2, -1.4, .5]]) per = Math.max(per, Math.abs(sh(k, u)[0] - sh(k, [u[0], u[1], u[2] + 2 * PI])[0]));
  const thMax = sc.params.find(d => d[0] === 'thick')[3];
  ok(axisMin > thMax, `down the flight axis f ≥ ${axisMin.toFixed(3)} for every surface and morph, above the thickest wall (${thMax}), so the camera flies clear`);
  ok(per < 1e-9, 'every surface repeats every cell along the flight, so the flight loops');
  ok(/float zc = uPhase\*sp\*u_cell/.test(g) && /gyD = max\(sp, 1\.\)\*u_cell/.test(g), 'the camera flies a whole number of cells per loop, and sways in whole cycles of it');
  ok(/gyM = mc > \.5 \? u_morph\*\(\.5 - \.5\*cos\(T\*mc\)\) : u_morph;/.test(g), 'the morph between surfaces runs whole cycles');
  ok(/sin\(u\.z - T\*floor\(u_pulseCycles \+ \.5\)\)/.test(g) && /rl = T\*floor\(u_roll \+ \.5\)/.test(g), 'seam pulses and roll run whole cycles');
  ok(/float d = \(u_walls < \.5 \? abs\(F\.x\) - max\(u_thick, \.01\) : F\.x - u_thick\)\/gl\*u_cell\/TAU;/.test(g), 'a thin sheet |f| < thickness, or a solid f < level, at distance f/|∇f|');
  ok(/min\(1\., u_seamW\/\(2\.\*aa\)\)/.test(g) && /smoothstep\(\.6, 2\.5, hit\*pa\/feat\)/.test(g), 'seams and walls finer than a pixel fade to their average (less aliasing far away)');
  ok(/gySoft\(q, L, 6\.\)/.test(g) && /gySoft\(pos \+ n\*\.003\*u_cell, L, 14\.\)/.test(g), 'sun shadows and volumetric light shafts');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.gyroid.length === 6 && R.MOTION_DEFS.gyroid.length === 6, 'six presets and six motion sets');
  ok(new Set(R.BANKS.gyroid.map(p => p.p.shapeA)).size === 3 && new Set(R.BANKS.gyroid.map(p => p.p.walls)).size === 2 && new Set(R.BANKS.gyroid.map(p => p.p.shading)).size === 2, 'the presets cover all three surfaces, both wall types and both shadings');
  ok(R.BANKS.gyroid.some(p => p.p.morph > 0 && p.p.morphCycles > 0 && p.p.shapeA !== p.p.shapeB), 'a preset morphs gyroid ↔ Schwarz P on whole cycles');
  ok(R.BANKS.gyroid.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'gyroid')), 'a starter scene uses the Gyroid cathedral');
}

section('jellyfish');
{
  const sc = R.SCENES.jellyfish, g = sc.glsl;
  ok(sc.group === 'forms' && sc.bg === true, 'listed with the 3D forms, over an optional (transparent) background');
  for (const id of ['count', 'size', 'pulse', 'tentLen', 'fog', 'snow', 'tentacles', 'arms', 'canals', 'gonads']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const id of ['count', 'layout', 'pulseCycles', 'tentacles', 'swayCycles', 'arms', 'driftCycles', 'orbit', 'canals', 'shimmerCycles', 'flow', 'snowFall', 'steps']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(sc.params.find(d => d[0] === 'count')[3] <= 7 && /vec4 jfA\[7\], jfB\[7\];/.test(g), 'up to seven jellies, each worked out once per pixel');
  // bell: a thin shell of a squashed sphere (iq's ellipse distance), upper half, pulsing with a sharp contraction
  ok(/de = k0\*\(k0 - 1\.\)\/max\(k1, 1e-5\)/.test(g) && /float bell = max\(abs\(de\) - u_thick, -q\.y\);/.test(g), 'the bell is a thin shell of the upper half of a squashed sphere');
  const ell = (x, y, a, b) => { const k0 = Math.hypot(x / a, y / b), k1 = Math.hypot(x / (a * a), y / (b * b)); return k0 * (k0 - 1) / k1; };
  let ee = 0;
  for (let i = 0; i < 64; i++) { const th = i / 64 * Math.PI, a = .4, b = .28; ee = Math.max(ee, Math.abs(ell(a * Math.cos(th), b * Math.sin(th), a, b))); }
  ok(ee < 1e-12 && Math.abs(ell(.6, 0, .4, .28) - .2) < 1e-9 && Math.abs(ell(0, .38, .4, .28) - .1) < 1e-9, 'the ellipse distance is zero on the bell and exact along its axes');
  ok(/pow\(\.5 \+ \.5\*cos\(T\*floor\(u_pulseCycles \+ \.5\) \+ jfPh\), 3\.\)/.test(g), 'bells pulse whole cycles per loop (each with its own phase), contracting sharply');
  // strands: tapered, swaying curves from a ring, polar-repeated; the neighbouring sector is checked only near its edge
  ok(/float rad = w\*\(1\. - \.7\*u\/L\)/.test(g) && /k\*u - wc \+ ph/.test(g) && /wc = T\*floor\(u_swayCycles \+ \.5\)/.test(g), 'tentacles taper and sway as waves running down them, whole cycles per loop');
  ok(/if\(i == 1 && abs\(a - s0\*sec\) < sec\*\.5 - reach\) break;/.test(g), 'a strand can only reach into the next sector near its edge, so the neighbour is checked only there');
  ok(/qt\.xz \+= jfV\.xz\*u_trail/.test(g), 'tentacles and oral arms trail the drift');
  ok(/u_frill\*\.6\*sin|fr\*\.6\*sin/.test(g) && /jfHang\(qt - vec3\(0\., \.25\*He, 0\.\), na, Re\*\.12/.test(g), 'frilled oral arms hang from the middle of the bell');
  // drift: whole-number Lissajous frequencies, velocity is the derivative of the path
  const drift = (Tt, fa, fb, p1, p2) => [.6 * Math.sin(Tt * fa + p1), .4 * Math.sin(Tt * fb + p2), .3 * Math.sin(Tt * fa + p2)];
  const vel = (Tt, fa, fb, p1, p2) => [.6 * fa * Math.cos(Tt * fa + p1), .4 * fb * Math.cos(Tt * fb + p2), .3 * fa * Math.cos(Tt * fa + p2)];
  let ve = 0, loopGap = 0;
  for (const [Tt, fa, fb] of [[.3, 1, -2], [2.1, 3, 2], [5.5, 2, -1]]) {
    const e = 1e-6, v = vel(Tt, fa, fb, .7, 1.9), a1 = drift(Tt + e, fa, fb, .7, 1.9), a0 = drift(Tt - e, fa, fb, .7, 1.9);
    for (let i = 0; i < 3; i++) ve = Math.max(ve, Math.abs(v[i] - (a1[i] - a0[i]) / (2 * e)));
    const s = drift(0, fa, fb, .7, 1.9), f = drift(2 * Math.PI, fa, fb, .7, 1.9);
    for (let i = 0; i < 3; i++) loopGap = Math.max(loopGap, Math.abs(s[i] - f[i]));
  }
  ok(/jfV = u_drift\*vec3\(\.6\*fa\*cos\(T\*fa \+ p1\), \.4\*fb\*cos\(T\*fb \+ p2\), \.3\*fa\*cos\(T\*fa \+ p2\)\);/.test(g) && ve < 1e-5, 'the drift velocity (for tilt and trailing) is the derivative of the drift path');
  ok(loopGap < 1e-9 && /fa = 1\. \+ floor\(hash11\(s \+ 6\.1\)\*dc\)/.test(g), 'jellies drift on whole-number Lissajous paths, back where they started each loop');
  // light, not surfaces: glow gathered along the ray, so grazing edges shine and jellies behind show through
  ok(/float g = m\.x < 0\. \? 1\. \+ u_body\*3\. : exp\(-m\.x\*u_edge\);/.test(g) && /em \+= c\*g\*min\(dt, \.05\)/.test(g), 'glow is gathered along the ray (translucent, brightest at grazing edges)');
  ok(/vec4 col = bg \+ vec4\(em\*u_glow\*5\., 0\.\);/.test(g), 'the glow adds to the background, so the Transparent background layers it over others');
  ok(/pow\(abs\(cos\(a\*nc\*\.5\)\), 30\.\)/.test(g) && /exp\(-q\.y\/\(\.08\*He\)\)/.test(g) && /cos\(4\.\*a\)/.test(g), 'radial canals, a ring canal at the rim and the four-leaf gonads glow in palette colours');
  // speed: ray-sphere culling, a step per glow falloff, jittered
  ok(/jfI\[i\] = h > 0\. \? vec2\(max\(-b - sqrt\(h\), 0\.\), -b \+ sqrt\(h\)\) : vec2\(1e9, -1e9\);/.test(g) && /if\(t < jfI\[i\]\.x\)/.test(g), 'each ray marches only through the jellies\' bounding spheres');
  ok(/t \+= hash12\(gl_FragCoord\.xy\)\*\.8\/u_edge;/.test(g), 'a jittered start turns coarse glow steps into grain, not bands');
  // marine snow falls whole cells per loop; wobble whole cycles
  ok(/fall = floor\(u_snowFall \+ \.5\)\*\(L \+ 1\.\)/.test(g) && /vec2\(0\., uPhase\*fall\)/.test(g) && /sin\(T \+ h\*TAU\*7\.\)/.test(g), 'marine snow falls a whole number of cells per loop, wobbling whole cycles');
  ok(/T\*floor\(u_orbit \+ \.5\)/.test(g) && /T\*floor\(u_shimmerCycles \+ \.5\)/.test(g), 'the camera orbits and the shimmer runs whole cycles');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.jellyfish.length === 6 && R.MOTION_DEFS.jellyfish.length === 6, 'six presets and six motion sets');
  ok(R.BANKS.jellyfish.some(p => p.p.count === 1) && R.BANKS.jellyfish.some(p => p.p.count >= 6), 'presets range from one big jelly to a swarm');
  ok(R.BANKS.jellyfish.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'jellyfish')), 'a starter scene uses the jellyfish');
}

section('marbling');
{
  const sc = R.SCENES.marbling, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D pattern over an optional (transparent) background');
  for (const id of ['base', 'drops', 'dropSize', 'band', 'rake', 'wave', 'waveShape', 'comb', 'swirl', 'pump', 'veins', 'paper']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const id of ['base', 'drops', 'drip', 'lateDrops', 'breatheCycles', 'rakeTravel', 'waveCycles', 'combTravel', 'swirls', 'pumpCycles', 'spin', 'colours', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  const groups = Object.values(sc.groups);
  ok(groups.every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  ok(sc.params.find(d => d[0] === 'drops')[3] <= 48 && /for\(int i = 0; i < 48; i\+\+\)/.test(g), 'up to 48 stone drops');
  // a drop pushes points out to c + v·sqrt(1 + r²/|v|²); undoing it pulls them in, and it keeps areas
  ok(/q = c \+ v\*\(r2\/rho\)/.test(g) && /float r2 = max\(sqrt\(max\(rho\*rho - R\*R, 0\.\)\), 1e-4\);/.test(g), 'undoing a drop pulls points in to c + v·sqrt(1 − r²/|v|²)');
  const fwd = (x, y, R) => { const k = Math.sqrt(1 + R * R / (x * x + y * y)); return [x * k, y * k]; };
  const inv = (x, y, R) => { const r = Math.hypot(x, y), k = Math.sqrt(r * r - R * R) / r; return [x * k, y * k]; };
  const dropJ = (x, y, R) => { const r = Math.hypot(x, y), r2 = Math.sqrt(r * r - R * R), k = r2 / r, b = R * R / (r2 * r * r * r); return [[k + b * x * x, b * x * y], [b * x * y, k + b * y * y]]; };
  const fd = (f, x, y) => { const e = 1e-6, a = f(x + e, y), b = f(x - e, y), c = f(x, y + e), d = f(x, y - e); return [[(a[0] - b[0]) / (2 * e), (c[0] - d[0]) / (2 * e)], [(a[1] - b[1]) / (2 * e), (c[1] - d[1]) / (2 * e)]]; };
  const mdiff = (A, B) => Math.max(...[0, 1].flatMap(i => [0, 1].map(j => Math.abs(A[i][j] - B[i][j]))));
  let re = 0, je = 0, de = 0;
  for (const [x, y, R] of [[.5, .2, .3], [-.4, .9, .5], [1.2, -.7, .25], [.31, .02, .3]]) {
    const b = fwd(...inv(x, y, R), R); re = Math.max(re, Math.abs(b[0] - x), Math.abs(b[1] - y));
    const J = dropJ(x, y, R); je = Math.max(je, mdiff(J, fd((a, c) => inv(a, c, R), x, y)) / (1 + Math.abs(J[0][0])));
    de = Math.max(de, Math.abs(J[0][0] * J[1][1] - J[0][1] * J[1][0] - 1));
  }
  ok(re < 1e-9, 'undoing a drop is the exact inverse of laying it');
  ok(/mat2\(r2\/rho\) \+ outerProduct\(v, v\)\*\(R\*R\/\(r2\*rho\*rho\*rho\)\)/.test(g) && je < 1e-5, 'the drop\'s Jacobian (k·I + r²/(r2·ρ³)·v vᵀ) matches finite differences');
  ok(de < 1e-9, 'drops keep areas (Jacobian determinant 1), as ink on water does');
  // tine lines and wave combs slide points along M only, so undoing them is a subtraction; their Jacobians are shears
  const tine = (x, y, a, l, h) => { const t = ((y + .5 * h) % h + h) % h - .5 * h, d = Math.abs(t); return [x - a * l / (d + l), y]; };
  const tineJ = (x, y, a, l, h) => { const t = ((y + .5 * h) % h + h) % h - .5 * h, d = Math.abs(t); return [[1, a * l * Math.sign(t) / ((d + l) * (d + l))], [0, 1]]; };
  let te = 0;
  for (const [x, y] of [[.1, .03], [.4, -.12], [-.3, .27]]) te = Math.max(te, mdiff(tineJ(x, y, .6, .05, .35), fd((a, c) => tine(a, c, .6, .05, .35), x, y)));
  ok(/A = mbCap\(\(mat2\(1\.\) \+ outerProduct\(M, N\)\*\(a\*l\*sign\(t\)\/\(\(d \+ l\)\*\(d \+ l\)\)\)\)\*A\);/.test(g) && te < 1e-4, 'the comb\'s shear Jacobian matches finite differences');
  ok(/q \+= M\*s;/.test(g) && /float t = mod\(y, h\) - \.5\*h/.test(g), 'the rake\'s return pass runs the other way, between the first pass\'s tines');
  ok(/mix\(sx, asin\(clamp\(sx, -1\., 1\.\)\)\*\.63662, u_waveShape\)/.test(g) && /\.63662\*sign\(cx\)/.test(g), 'the wave comb blends a sine into a zigzag (chevrons), with its slope to match');
  // swirls: turn by θ = s·exp(−ρ²/λ²); Jacobian rot(θ) + (∂rot/∂θ·v)∇θᵀ
  const rot = (a, x, y) => [Math.cos(a) * x + Math.sin(a) * y, -Math.sin(a) * x + Math.cos(a) * y];
  const swirl = (x, y, s, L) => rot(s * Math.exp(-(x * x + y * y) / (L * L)), x, y);
  const swirlJ = (x, y, s, L) => {
    const gg = Math.exp(-(x * x + y * y) / (L * L)), th = s * gg, c = Math.cos(th), sn = Math.sin(th);
    const dv = [-sn * x + c * y, -c * x - sn * y], gt = [-2 * s * gg * x / (L * L), -2 * s * gg * y / (L * L)];
    return [[c + dv[0] * gt[0], sn + dv[0] * gt[1]], [-sn + dv[1] * gt[0], c + dv[1] * gt[1]]];
  };
  let se = 0;
  for (const [x, y] of [[.2, .1], [-.5, .3], [.05, -.6]]) se = Math.max(se, mdiff(swirlJ(x, y, 2.5, .5), fd((a, c) => swirl(a, c, 2.5, .5), x, y)));
  ok(/vec2 dv = mat2\(-sn, -cs, cs, -sn\)\*v;/.test(g) && /vec2 gth = v\*\(-2\.\*s\*g\/\(u_swirlR\*u_swirlR\)\);/.test(g) && se < 1e-5, 'the swirl\'s Jacobian matches finite differences');
  ok((g.match(/A = mbCap\(/g) || []).length >= 7, 'every move carries the Jacobian (swirl, comb, wave, two rake passes, two kinds of drop)');
  // moiré-safe: edges and bands are box-filtered over their true width across a pixel
  ok(/float w = px\*length\(transpose\(A\)\*\(v\/rho\)\) \+ 1e-6;/.test(g) && /float cov = clamp\(\.5 - \(rho - R\)\/w, 0\., 1\.\);/.test(g), 'drop edges are filtered over their true width across one pixel');
  ok(/float wf = max\(px\*length\(transpose\(A\)\*gf\), 1e-4\);/.test(g), 'ring and stripe bands are filtered over their true width across one pixel');
  const I = (x, k, n) => { const c = Math.floor(x / n); return c + Math.min(Math.max(x - c * n - k, 0), 1); };
  const band = (x, w, k, n) => (I(x + w / 2, k, n) - I(x - w / 2, k, n)) / w;
  let be = 0, bs = 0;
  for (const [x, w] of [[.3, .2], [2.7, 1.3], [-4.1, 7.5], [10.5, 40]]) { let s = 0; for (let k = 0; k < 5; k++) s += band(x, w, k, 5); bs = Math.max(bs, Math.abs(s - 1)); }
  be = Math.abs(band(1.5, 1e3, 1, 4) - .25);
  ok(bs < 1e-9 && be < 1e-2, 'band coverages sum to one, and settle to an even share when finer than a pixel');
  ok(/cov = min\(cov, 4\.\*R\*R\/\(w\*w\)\);/.test(g), 'a drop finer than the pixel covers only its share of it');
  // seamless: rings and stripes drip whole colour periods; tines slide whole spacings; waves, breaths and ebbs whole cycles
  ok(/float drip = uPhase\*floor\(u_drip \+ \.5\)\*n/.test(g), 'rings and stripes drip a whole number of colour periods per loop');
  ok(/uPhase\*floor\(u_combTravel \+ \.5\)\*h/.test(g) && /uPhase\*floor\(u_rakeTravel \+ \.5\)\*h/.test(g), 'comb and rake tines slide whole spacings per loop');
  ok(/T\*floor\(u_waveCycles \+ \.5\)/.test(g) && /sin\(T\*bc \+ TAU\*hash12/.test(g) && /cos\(T\*floor\(u_pumpCycles \+ \.5\)\)/.test(g), 'waves travel, drops breathe and the combing ebbs whole cycles per loop');
  ok(/T\*floor\(u_spin \+ \.5\)/.test(g) && /uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)/.test(g), 'the sheet turns whole turns and the colours flow whole cycles');
  ok(/return bgDone\(col\*tex \+ gnd\*\(uTransp > \.5 \? 1\. : tex\)\);/.test(g), 'paper texture never stains a transparent ground');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.marbling.length === 6 && R.MOTION_DEFS.marbling.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.marbling;
  for (const b of [0, 1, 2]) ok(B.some(p => (p.p.base || 0) === b), `a preset uses base ${['stone drops', 'ring drops', 'ink stripes'][b]}`);
  ok(B.some(p => p.p.rake > 0 && p.p.comb > 0) && B.some(p => p.p.waveShape === 1) && B.some(p => p.p.swirl >= 3), 'presets cover raked-and-combed, chevron and swirled patterns');
  ok(B.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'marbling')), 'a starter scene uses the marbling');
}

section('prism');
{
  const sc = R.SCENES.prism, g = sc.glsl;
  ok(sc.group === 'forms' && sc.kind === '2d' && sc.bg === true, 'listed with the 3D forms (it traces its own rays), over an optional (transparent) background');
  for (const id of ['shape', 'count', 'ior', 'disp', 'samples', 'backdrop', 'beam', 'haze', 'studio', 'rock']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const id of ['shape', 'mixShapes', 'count', 'orbit', 'bobCycles', 'spinY', 'rockCycles', 'spinZ', 'samples', 'bounces', 'backdrop', 'scroll', 'camOrbit', 'flow']) {
    const d = sc.params.find(p => p[0] === id);
    ok(d[4] === 1 && d[6] === 'int', `${id} is a whole number`);
    ok(new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(g), `${id} is rounded in the shader`);
  }
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  // the face table: generated at load, unit normals, and each piece is a closed convex solid
  const m = g.match(/const vec3 PMN\[54\] = vec3\[\]\(([^;]*)\);/);
  ok(!!m, 'the pieces\' face normals are a constant table');
  const N = [...m[1].matchAll(/vec3\(([^)]*)\)/g)].map(x => x[1].split(',').map(Number));
  ok(N.length === 54 && N.every(n => Math.abs(Math.hypot(...n) - 1) < 1e-5), 'all 54 face normals are unit length');
  const base = [0, 5, 11, 19, 36], count = [5, 6, 8, 17, 18], L = 1.8;
  const dist = (ty, j) => ty === 0 ? (j < 3 ? .35 : L * .5) : ty < 3 ? .5 : ty === 3 ? (j < 1 ? .2 : j < 9 ? .6 * Math.sin(.6) : .6 * Math.sin(.716)) : (j < 6 ? .28 : .28 * Math.cos(.9) + L * .35 * Math.sin(.9));
  ok(/j < \.5 \? \.2 : j < 8\.5 \? \.338785 : \.393823/.test(g) && Math.abs(.6 * Math.sin(.6) - .338785) < 1e-6 && Math.abs(.6 * Math.sin(.716) - .393823) < 1e-6, 'the gem\'s crown and pavilion meet at a girdle of radius .6');
  ok(/\.174051 \+ L\*\.274164/.test(g) && Math.abs(.28 * Math.cos(.9) - .174051) < 1e-6 && Math.abs(.35 * Math.sin(.9) - .274164) < 1e-6, 'the crystal\'s points start at its column\'s faces');
  // a ray from inside always leaves (closed), and the bound encloses every hit point
  const bound = ty => ty === 0 ? Math.hypot(.7, L * .5) : ty < 3 ? .87 : ty === 3 ? .66 : Math.hypot(.33, L * .35 + .23);
  let closed = true, inside = true;
  for (let ty = 0; ty < 5; ty++) for (let i = 0; i < 200; i++) {
    const u = 2 * Math.random() - 1, a = Math.random() * 2 * Math.PI, s = Math.sqrt(1 - u * u), d = [s * Math.cos(a), u, s * Math.sin(a)];
    let best = 1e9;
    for (let j = 0; j < count[ty]; j++) { const n = N[base[ty] + j], dn = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (dn > 1e-9) best = Math.min(best, dist(ty, j) / dn); }
    if (!(best < 1e8)) closed = false; else if (best > bound(ty) + 1e-6) inside = false;
  }
  ok(closed, 'every piece is closed: a ray from its centre always meets a face');
  ok(inside, 'each piece fits inside its bounding sphere');
  ok(/if\(tn < tf\*u_size && tn > 1e-4 && tn < best\)/.test(g) && /if\(dn < 0\.\)\{ if\(t > tn\)\{ tn = t; nn = n; \} \} else tf = min\(tf, t\);/.test(g), 'a ray enters through the last face turned towards it, if that comes before the first face turned away');
  ok(/if\(dn > 1e-6\)\{ float t = \(pmDist\(ty, float\(j\), u_length\) - dot\(n, lo\)\)\/dn;/.test(g), 'inside, it leaves through the first face turned away');
  // refraction, total internal reflection, Fresnel
  ok(/d = refract\(rd, n0, 1\.\/n\)/.test(g) && /vec3 r = refract\(d, -ne, n\);/.test(g) && /if\(dot\(r, r\) < 1e-8\)\{ d = reflect\(d, -ne\); continue; \}/.test(g), 'rays refract in and out, bouncing by total internal reflection when they can\'t escape');
  const snell = (n1, n2, th) => Math.asin(n1 / n2 * Math.sin(th));
  ok(Math.abs(snell(1.52, 1, Math.asin(1 / 1.52) - 1e-6) - Math.PI / 2) < 1e-2 && isNaN(snell(1.52, 1, Math.asin(1 / 1.52) + .01)), 'past the critical angle there is no way out (total internal reflection)');
  ok(/float pmSchlick\(float c, float n\)\{ float r = \(n - 1\.\)\/\(n \+ 1\.\); r \*= r; return r \+ \(1\. - r\)\*pow\(1\. - clamp\(c, 0\., 1\.\), 5\.\); \}/.test(g), 'surface reflection follows Schlick\'s Fresnel approximation');
  // dispersion: one trace per wavelength, red bending least; weights normalised so white stays white
  ok(/float x = \(fi \+ \.5 \+ dith\)\/S, n = u_ior \+ u_disp\*\(x - \.5\);/.test(g), 'each sample wavelength has its own index of refraction (red least, violet most)');
  ok(/vec3 w = pmSpec\(x, off\)\/wsum;/.test(g) && /wsum \+= pmSpec\(\(fi \+ \.5 \+ dith\)\/S, off\)/.test(g), 'sample colours are normalised, so undivided white light stays white');
  const spec = x => [Math.max(1 - Math.abs(x - .12) / .32, 0) + .4 * Math.max(1 - Math.abs(x - .95) / .18, 0), Math.max(1 - Math.abs(x - .48) / .3, 0), Math.max(1 - Math.abs(x - .8) / .3, 0)];
  let white = 1;
  for (const S of [3, 5, 8, 12]) for (const dd of [-.35, 0, .3]) {
    const xs = [...Array(S)].map((_, i) => (i + .5 + dd) / S), sum = xs.reduce((a, x) => a.map((v, c) => v + spec(x)[c]), [0, 0, 0]).map(v => Math.max(v, .05));
    const tot = xs.reduce((a, x) => a.map((v, c) => v + spec(x)[c] / sum[c]), [0, 0, 0]); white = Math.max(white, ...tot.map(v => Math.abs(v - 1) + 1));
  }
  ok(white - 1 < 1e-9, 'for any sample count and dither the normalised samples add up to white');
  ok(spec(.1)[0] > spec(.1)[2] && spec(.8)[2] > spec(.8)[0] && spec(.48)[1] === 1, 'the samples run red → green → blue → violet');
  ok(/n\[int\(mod\(j, 3\.\)\)\]|PMN\[b0 \+ j\]/.test(g) && (g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // the beam: fixed wavelengths so the fan doesn't speckle; it lands on the backdrop and glows in the haze
  ok(/float xb = \(fi \+ \.5\)\/S, nbm = u_ior \+ u_disp\*\(xb - \.5\);/.test(g), 'the beam is traced per wavelength at fixed (undithered) samples');
  ok(/c \+= bw\*exp\(-dot\(v - pmD\*al, v - pmD\*al\)\/\(u_beamW\*u_beamW\)\)/.test(g) && /glow \+= wb\*S\*\.35\*pmGlow\(ro, rd, o, d, 20\.\)/.test(g), 'each colour of the beam lands on the backdrop and glows in the haze');
  // ray-segment distance used for the haze glow: check against brute force
  const near = (o, d, A, D, Ls) => { const w0 = o.map((v, i) => v - A[i]), b = d.reduce((s, v, i) => s + v * D[i], 0), dd = d.reduce((s, v, i) => s + v * w0[i], 0), e = D.reduce((s, v, i) => s + v * w0[i], 0), den = Math.max(1 - b * b, 1e-5);
    const u = Math.min(Math.max((e - b * dd) / den, 0), Ls), P = A.map((v, i) => v + D[i] * u), t = Math.max(P.reduce((s, v, i) => s + (v - o[i]) * d[i], 0), 0); return Math.hypot(...o.map((v, i) => v + d[i] * t - P[i])); };
  const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  let ge = 0;
  for (const [o, d, A, D] of [[[0, 0, 5], nrm([.1, 0, -1]), [-2, .3, 0], nrm([1, -.1, -.2])], [[0, .3, 5], nrm([-.2, .1, -1]), [0, 0, 0], nrm([.9, -.2, -.4])]]) {
    let bf = 1e9; for (let i = 0; i <= 400; i++) for (let k = 0; k <= 400; k++) { const t = i / 40, u = k / 20; bf = Math.min(bf, Math.hypot(...o.map((v, c) => v + d[c] * t - A[c] - D[c] * u))); }
    ge = Math.max(ge, Math.abs(near(o, d, A, D, 20) - bf));
  }
  ok(ge < 2e-2, 'the haze glow measures the true nearest distance between the view ray and a beam');
  ok(/u_rock\*sin\(T\*floor\(u_rockCycles \+ \.5\) \+ ph\)/.test(g) && /T\*floor\(u_spinY \+ \.5\)/.test(g) && /T\*floor\(u_spinZ \+ \.5\)/.test(g), 'pieces turn, rock and roll whole cycles per loop');
  ok(/T\*floor\(u_orbit \+ \.5\)/.test(g) && /T\*floor\(u_camOrbit \+ \.5\)/.test(g) && /uPhase\*floor\(u_scroll \+ \.5\)\*P/.test(g), 'the ring and camera orbit whole turns and the backdrop slides whole periods');
  ok(/fract\(uPhase\*7\.\)/.test(g), 'the spectrum dither repeats each loop');
  ok(R.BANKS.prism.length === 6 && R.MOTION_DEFS.prism.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.prism, shp = p => p.p.shape || 0;
  for (const s of [0, 1, 3, 4]) ok(B.some(p => shp(p) === s), `a preset uses the ${['triangular prism', 'cube', '', 'gem', 'crystal'][s]}`);
  ok(B.some(p => p.p.beam > 0) && B.some(p => p.p.ior >= 2.4), 'presets include the light beam and diamond-like gems');
  ok(B.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'prism')), 'a starter scene uses the prism');
}

section('more effect layers');
{
  const fxs = ['fxTrails', 'fxDither', 'fxPoster', 'fxEdge'];
  for (const id of fxs) {
    const sc = R.SCENES[id];
    ok(sc.kind === 'fx' && sc.section === 'fx' && /\bsrc\(|srcLum\(/.test(sc.glsl), `${id}: an effect layer reading the stack below`);
    for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(sc.glsl), `${id}: ${d[0]} is rounded in the shader`);
    ok(R.BANKS[id].length === 6 && R.MOTION_DEFS[id].length === 6, `${id}: six presets and six motion sets`);
    ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === id)), `${id}: a starter scene uses it`);
  }
  // palette ramps end on the last stop (stops are cyclic: 1 wraps back to the first)
  const lib = script.slice(script.indexOf('const FX_LIB'), script.indexOf('const isFx'));
  ok(/float fxRamp\(float t\)\{ return uPalMode == 0 \? t : t\*\(float\(uNStops\) - 1\.\)\/float\(uNStops\); \}/.test(lib), 'effects map a 0 → 1 ramp onto the palette\'s first to last stop');
  let rampOk = true;
  for (let n = 2; n <= 8; n++) { const t = 1 * (n - 1) / n, x = (t % 1) * n; if (Math.abs(x - (n - 1)) > 1e-9) rampOk = false; }
  ok(rampOk, 'with any number of stops, the end of the ramp lands exactly on the last stop');
  // Trails: per-second feedback, frame-rate independent
  const tr = R.SCENES.fxTrails, tg = tr.glsl;
  ok(tr.feedback === true && /uniform sampler2D uPrev;/.test(tg) && /uniform float uFbDt;/.test(tg), 'Trails is a feedback effect: it reads its own last frame and the time since');
  ok(/vec2 q = rot\(u_spin\*dt\)\*\(p - c\)\*exp\(-u_zoom\*dt\) \+ c - vec2\(u_driftX, u_driftY\)\*dt;/.test(tg) && /float keep = exp\(-dt\/max\(u_length, \.01\)\)/.test(tg), 'zoom, spin, drift and fading are rates per second');
  let fr = 0;
  for (const fps of [24, 30, 60, 144]) { const dt = 1 / fps; fr = Math.max(fr, Math.abs(Math.pow(Math.exp(-dt / .8), fps) - Math.exp(-1 / .8)), Math.abs(Math.pow(Math.exp(-.25 * dt), fps) - Math.exp(-.25))); }
  ok(fr < 1e-12, 'one second of trails fades and zooms the same at 24, 30, 60 or 144 frames a second');
  ok(/step\(vec2\(0\.\), st\)\*step\(st, vec2\(1\.\)\)/.test(tg), 'trails pulled in from outside the frame are black, not a smeared edge');
  // the history: swapped once per output frame, cleared on jumps, warmed up by exports
  const fb = fnSource('feedbackBegin') + fnSource('feedbackEnd') + fnSource('resetFeedback');
  const sim = {}; vm.createContext(sim);
  vm.runInContext(`let feedbackEpoch = 0, FB_GEN = 0, FX_PREV = null, FX_DT = 0, cleared = 0, layerFBs = [{fb:'L'}];
    const gl = {bindFramebuffer(){}, viewport(){}, clearColor(){}, clear(){ cleared++; }, blitFramebuffer(){}, FRAMEBUFFER:1, READ_FRAMEBUFFER:2, DRAW_FRAMEBUFFER:3, COLOR_BUFFER_BIT:4, NEAREST:5};
    const fbHalfFloat = () => true;
    function ensureFBSet(arr, n, w, h){ if(arr.length === n && arr[0].w === w) return; arr.length = 0; for(let i = 0; i < n; i++) arr.push({fb:'f'+i, tex:'t'+i, w, h, float:true}); }
    function fbClear(f){ gl.clear(); }
    ${fb}; globalThis.api = {feedbackBegin, resetFeedback, st: () => ({FX_PREV, FX_DT, cleared})};`, sim);
  const L = {}, A = sim.api;
  A.feedbackBegin(L, 100, 80, 10); const first = A.st();
  A.feedbackBegin(L, 100, 80, 10.02); const s1 = A.st();
  A.feedbackBegin(L, 100, 80, 10.02); const s2 = A.st();
  A.feedbackBegin(L, 100, 80, 10.04); const s3 = A.st();
  ok(first.cleared === 2 && first.FX_DT === 0, 'a new feedback layer starts with clear history');
  ok(s1.FX_PREV !== first.FX_PREV && Math.abs(s1.FX_DT - .02) < 1e-9, 'each new frame reads the picture the last one wrote, with the time since');
  ok(s2.FX_PREV === s1.FX_PREV && Math.abs(s2.FX_DT - .02) < 1e-9, 'sub-frames of one frame (anti-aliasing, motion blur) all read the same history');
  ok(s3.FX_PREV === first.FX_PREV, 'the two buffers alternate frame by frame');
  A.feedbackBegin(L, 100, 80, 3); const back = A.st();
  ok(back.cleared === s3.cleared + 2 && back.FX_DT === 0, 'a jump back in time (a seek, an export starting) clears the trails');
  A.resetFeedback(); A.feedbackBegin(L, 100, 80, 3.02); const rs = A.st();
  ok(rs.cleared === back.cleared + 2, 'resetFeedback starts every feedback layer afresh');
  const ds = fnSource('drawStack');
  ok(/if\(fbk\) feedbackBegin\(L, w, h, now, SCENES\[L\.st\.scene\]\.below, ph\);/.test(ds) && /if\(fbk\) feedbackEnd\(L, w, h\);/.test(ds), 'the stack gives a feedback layer its history and keeps what it drew');
  ok(/blitFramebuffer\(0, 0, w, h, 0, 0, w, h, gl\.COLOR_BUFFER_BIT, gl\.NEAREST\)/.test(fnSource('feedbackEnd')), 'the layer\'s picture is copied into its history');
  const raw = fnSource('drawSceneRaw');
  ok(/TEXTURE5\); gl\.bindTexture\(gl\.TEXTURE_2D, FX_PREV\)/.test(raw) && /for\(const u of \[gl\.TEXTURE5, gl\.TEXTURE6, gl\.TEXTURE7\]\)\{ gl\.activeTexture\(u\); gl\.bindTexture\(gl\.TEXTURE_2D, null\); \}/.test(raw) && /f\('uFbDt', FX_DT\)/.test(raw), 'the history is bound for the draw and unbound after');
  const wf = fnSource('warmFeedback');
  ok(/resetFeedback\(\);/.test(wf) && /await exportFrame\(plan, plan\.perLoop - k, -k\/plan\.fps\)/.test(wf), 'exports start trails afresh and render the end of the loop first, so frame 1 has its trails');
  for (const fn of ['encodeVideo', 'encodeGif', 'encodePngSequence', 'recordRealtime']) ok(/warmFeedback\(plan\);/.test(fnSource(fn)), `${fn} warms the trails up before its first frame`);
  // a part of a timeline keeps its place in the whole export: baked audio and the trails follow this time
  for (const fn of ['encodeVideo', 'encodeGif', 'encodePngSequence', 'recordRealtime']) ok(/await exportFrame\(plan, i, \(plan\.first \+ i\)\/(plan\.)?fps\)/.test(fnSource(fn)), `${fn} times each frame from the start of the whole export`);
  // Dither: the Bayer matrix, the glyph ramp, blue noise
  const dg = R.SCENES.fxDither.glsl;
  const bayer = (x, y, bits) => { let v = 0; for (let b = 0; b < bits; b++) { const xb = (x >> b) & 1, yb = (y >> b) & 1; v = (v << 2) | ((xb ^ yb) << 1) | yb; } return v; };
  const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  ok(/v = \(v << 2\) \| \(\(xb \^ yb\) << 1\) \| yb;/.test(dg) && B4.every((r, y) => r.every((v, x) => bayer(x, y, 2) === v)), 'the 4×4 threshold matrix is Bayer\'s');
  const all8 = new Set(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) all8.add(bayer(x, y, 3));
  let rec = true; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (bayer(x, y, 3) >> 4 !== bayer(x % 2, y % 2, 1)) rec = false;
  ok(all8.size === 64 && rec, 'the 8×8 matrix uses every threshold once and nests Bayer\'s 2×2 at its coarsest level');
  const gm = dg.match(/const int FXG\[10\] = int\[\]\(([^)]*)\);/), G = gm ? gm[1].split(',').map(Number) : [];
  const lit = G.map(v => { let c = 0; for (let i = 0; i < 30; i++) c += (v >> i) & 1; return c; });
  ok(G.length === 10 && G.every(v => v >= 0 && v < 2 ** 30), 'ten 5×6 glyphs, each packed into one integer');
  ok(lit.every((c, i) => i === 0 || c > lit[i - 1]) && lit[0] === 0, `the ASCII ramp lights more pixels with each step (${lit.join(', ')})`);
  ok(/on = float\(\(FXG\[int\(k\)\] >> int\(5\.\*\(5\. - gy\) \+ 4\. - gx\)\) & 1\)/.test(dg), 'each glyph pixel is read from its row and column bit');
  ok(/floor\(uPhase\*floor\(u_noiseCycles \+ \.5\)\)/.test(dg), 'blue noise steps a whole number of times per loop');
  // Posterize: soft steps are true steps when hard
  const step = (v, L, s) => { if (L < .5) return v; const x = v * L, f = x - Math.floor(x); const sm = (a, b, t) => { const u = Math.min(Math.max((t - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); }; return (Math.floor(x) + sm(.5 - s * .5, .5 + s * .5 + 1e-4, f)) / L; };
  let pe = 0; for (let v = 0; v <= 1; v += .013) for (const L of [1, 3, 4, 7]) { const r = Math.round(v * L) / L; if (Math.abs(v * L - Math.round(v * L)) > .01) pe = Math.max(pe, Math.abs(step(v, L, 0) - r)); }
  ok(/float fxStep\(float v, float L, float s\)/.test(R.SCENES.fxPoster.glsl) && pe < 1e-9, 'posterize rounds to the nearest level (soft edges only round the boundary)');
  // Edges: a true Sobel filter
  const eg = R.SCENES.fxEdge.glsl;
  ok(/return vec2\(\(c \+ 2\.\*f \+ i\) - \(a \+ 2\.\*d \+ g\), \(a \+ 2\.\*b \+ c\) - \(g \+ 2\.\*h \+ i\)\);/.test(eg), 'edges use the Sobel kernels across and down');
  const sob = (lum, r) => { const a = lum(-r, r), b = lum(0, r), c = lum(r, r), d = lum(-r, 0), f = lum(r, 0), g = lum(-r, -r), h = lum(0, -r), i = lum(r, -r); return [(c + 2 * f + i) - (a + 2 * d + g), (a + 2 * b + c) - (g + 2 * h + i)]; };
  const s0 = sob(() => .4, .01), sx = sob((x, y) => x * 10, .01), sy = sob((x, y) => y * 10, .01);
  ok(Math.hypot(...s0) < 1e-12 && Math.abs(sx[0] - .8) < 1e-9 && Math.abs(sx[1]) < 1e-12 && Math.abs(sy[1] - .8) < 1e-9, 'flat areas have no edge, and a ramp\'s edge points along it');
  ok(/float r = u_width\*2\.\/uRes\.y;/.test(eg), 'line width is measured in screen pixels');
}

section('strobe');
{
  const sc = R.SCENES.strobe, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true && sc.strobe === true, 'a 2D scene over an optional (transparent) background, flagged for the safety plumbing');
  for (const id of ['mode', 'flashes', 'duty', 'decay', 'swing', 'accentEvery', 'colourMode', 'colours', 'split', 'splitCount', 'flow']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  const sp = id => sc.params.find(d => d[0] === id);
  ok(sp('safe')[5] === 1 && sp('safe')[6] === 'bool' && sp('cap')[5] === 3, 'the photosensitivity cap is on by default, at 3 flashes a second (WCAG)');
  // the cap: the most whole flashes per loop within the cap, from the loop's real length; none if not even one fits
  ok(/if\(u_safe > \.5\) N = min\(N, floor\(u_cap\*uLoopSec \+ 1e-4\)\);/.test(g) && /if\(N < \.5\) return bgDone\(bg\);/.test(g), 'with the cap on, flashes per loop are cut to fit it (and stop if not even one fits)');
  let worst = 0, wholeLoop = true;
  for (let loop = .25; loop <= 60; loop += .25) for (let n = 1; n <= 96; n++) for (const cap of [1, 2, 3, 4.5, 10]) {
    const N = Math.min(n, Math.floor(cap * loop + 1e-4)); if (N >= 1) worst = Math.max(worst, N / loop / cap); if (N !== Math.round(N)) wholeLoop = false;
  }
  ok(worst <= 1 + 1e-9 && wholeLoop, 'for any loop length, flash count and cap, the capped rate never exceeds the cap and stays a whole number per loop');
  ok(/uniform float uLoopSec, uKickAge, uKickOn;/.test(g), 'the shader is told the loop\'s real length and the gated kick');
  const raw = fnSource('drawSceneRaw') + fnSource('sceneUniforms');
  ok(/if\(sc\.strobe\)\{ f\('uLoopSec', loopSecondsNow\(\)\); const k = strobeKick\(ep\); f\('uKickOn', k\.on\); f\('uKickAge', k\.age\); \}/.test(raw), 'each draw passes the real loop length and the gated kick');
  ok(/LAYER_LOOP = masterLoop\(\)\/r;/.test(fnSource('drawStack')), 'a layer\'s own loop length counts its loops per main loop');
  // real seconds per loop: exports at a faster speed shorten it (so the cap tightens)
  const ls = {}; vm.createContext(ls);
  vm.runInContext(`let recording = null, LAYER_LOOP = 0; const EXP = {format:'mp4', speed:2, gifSpeed:3}; const masterLoop = () => 12; ${fnSource('loopSecondsNow')}; globalThis.t = () => [loopSecondsNow(), (recording = {}, loopSecondsNow()), (EXP.format = 'gif', loopSecondsNow()), (LAYER_LOOP = 3, loopSecondsNow())];`, ls);
  const lt = ls.t();
  ok(lt[0] === 12 && lt[1] === 6 && lt[2] === 4 && lt[3] === 1, 'the loop\'s real length divides by the export speed and a layer\'s loops per main loop');
  // the kick from live audio is gated to the cap
  const kk = {}; vm.createContext(kk);
  vm.runInContext(`let recording = null, nowMs = 0; const performance = {now: () => nowMs}; const AUDIO = {lastHit: 0}; const audioActive = () => true;
    const KICK = {hit: -1, pass: -1e9}; ${fnSource('strobeKick')};
    globalThis.run = (safe, cap) => { KICK.hit = -1; KICK.pass = -1e9; const passed = []; let last = -1;
      for(let t = 0; t <= 3000; t += 10){ nowMs = t; if(t % 100 === 0) AUDIO.lastHit = t; const k = strobeKick({safe, cap}); const p = t - k.age*1000; if(Math.abs(p - last) > 1e-6){ passed.push(Math.round(p)); last = p; } }
      return passed; };
    globalThis.rec = () => { recording = {}; return strobeKick({safe:1, cap:3}); };`, kk);
  const safeHits = kk.run(1, 3), freeHits = kk.run(0, 3);
  const gaps = safeHits.slice(1).map((v, i) => v - safeHits[i]);
  ok(gaps.length > 3 && gaps.every(d => d >= 1000 / 3 - 1e-6), `with the cap on, kicks 10 a second pass at most 3 a second (gaps ${gaps.slice(0, 4).join(', ')} ms)`);
  ok(freeHits.length > safeHits.length * 2, 'with the cap off every kick passes');
  ok(kk.rec().on === 0, 'exports ignore live audio, so loops stay seamless');
  // the warning in the panel
  const nb = {}; vm.createContext(nb);
  vm.runInContext(`const masterLoop = () => 12; const o = {${sc.panelNote.toString()}}; globalThis.pn = o.panelNote;`, nb);
  const note = (p, rate) => nb.pn({p: Object.assign({}, R.BANKS.strobe[0].p, p)}, {rate});
  const n1 = note({flashes: 96}, 1), n2 = note({flashes: 96, safe: 0}, 1), n3 = note({flashes: 8}, 1), n4 = note({flashes: 8}, 64);
  ok(/Capped/.test(n1) && /seizures/.test(n1) && /3 or fewer per second/.test(n1), 'asking for more than the cap shows the seizure warning and what it plays instead');
  ok(/cap is off/.test(n2) && /seizures/.test(n2), 'turning the cap off with fast flashing warns plainly');
  ok(!/⚠/.test(n3) && /flashes a second/.test(n3), 'a slow strobe just shows its rate');
  ok(/too short for one flash/.test(n4), 'a loop too short for one capped flash says it won\'t flash');
  // seamless and shaped
  ok(/float second = step\(1\. \+ sw, pf\), idx = mod\(pk\*2\. \+ second, N\);/.test(g) && /float sw = mod\(N, 2\.\) < \.5 \? u_swing : 0\.;/.test(g), 'swing delays every second flash, only with an even count so each loop holds whole pairs');
  const env = (ph, N, sw, decay) => { const s = N % 2 === 0 ? sw : 0, pr = ph * N * .5, pk = Math.floor(pr), pf = (pr - pk) * 2, second = pf >= 1 + s ? 1 : 0, age = second ? pf - 1 - s : pf; return Math.exp(-age * decay); };
  let starts = true; for (const N of [4, 8]) for (let k = 0; k < N; k++) if (Math.abs(env(k / N + 1e-9, N, 0, 6) - 1) > 1e-6) starts = false;
  ok(starts, 'without swing, each flash starts at full strength exactly on its beat');
  ok(Math.abs(env(1.5 / 8, 8, .2, 6) - 1) > .01 && Math.abs(env((1 + .2) / 8 + 1e-9, 8, .2, 6) - 1) < 1e-6, 'with swing, the second flash of a pair lands late');
  ok(R.BANKS.strobe.length === 6 && R.MOTION_DEFS.strobe.length === 6, 'six presets and six motion sets');
  const modes = new Set(R.BANKS.strobe.map(p => p.p.mode || 0));
  ok([0, 1, 2, 3, 4].every(m => modes.has(m)), 'presets show every mode: flash, gate, colour cycle, white-hot hit, split');
  ok(R.BANKS.strobe.every(p => (p.p.safe ?? 1) === 1 && (p.p.cap ?? 3) <= 3), 'every preset keeps the cap on at 3 a second or less');
  ok(R.BANKS.strobe.some(p => p.bg.mode === 2), 'a preset shows the transparent background (for flashing over other layers)');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'strobe')), 'a starter scene uses the strobe');
}

section('particles');
{
  const sc = R.SCENES.particles, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D point field over an optional (transparent) background, for layering');
  for (const id of ['mode', 'density', 'layers', 'sizeMin', 'sizeMax', 'speed', 'fallY', 'driftX', 'twinkle', 'blur', 'focus', 'blades']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  // drifting fields: a tile exactly one frame big, moved whole tiles per loop, cell ids wrapping
  ok(/float pyl = floor\(floor\(u_fallY \+ \.5\)\*sl \+ \.5\), pxl = floor\(floor\(u_driftX \+ \.5\)\*sl \+ \.5\);/.test(g) && /vec2 mv = vec2\(pxl\*nx, pyl\*ny\)\*uPhase;/.test(g) && /cid = mod\(c, vec2\(nx, ny\)\)/.test(g), 'drifting particles move a whole number of tiles per loop, on a tile whose cells wrap');
  const wrap = (c, n) => ((c % n) + n) % n;
  let tileOk = true;
  for (const [nx, ny, dx, dy] of [[9, 16, 1, -2], [12, 20, 0, 3], [5, 8, -1, 1]]) for (let cx = -20; cx < 20; cx += 3) for (let cy = -20; cy < 20; cy += 5) {
    if (wrap(cx - dx * nx, nx) !== wrap(cx, nx) || wrap(cy - dy * ny, ny) !== wrap(cy, ny)) tileOk = false;
  }
  ok(tileOk, 'after a loop every cell holds the particle it started with');
  ok(/float r = min\(mix\(u_sizeMin, u_sizeMax, h2\.x\)\*sc, \.8\*csz\.y\);/.test(g) && /\*\(1\. - smoothstep\(\.5\*csz\.y, \.95\*csz\.y, length\(d\)\)\)/.test(g), 'particles and their halos stay within the cells each pixel checks (no clipped edges)');
  ok(/sy = min\(1\. \+ u_streak\*4\.\*abs\(pyl\), max\(1\., \.6\*csz\.y\/r\)\)/.test(g), 'sparks stretch along their climb, but never past a cell');
  // starfield: layers pass the camera whole times per loop; each pass's seed comes from a cycle that repeats
  ok(/float s = \(fl \+ \.5\)\/L - uPhase\*passes, zl = fract\(s\), k = floor\(s\);/.test(g) && /float kk = passes > \.5 \? mod\(k, passes\) : 0\.;/.test(g), 'star layers fly through whole passes per loop, re-seeded from a cycle of seeds');
  let starSeam = true;
  for (const passes of [1, 2, 3, 5]) for (const L of [1, 4, 6]) for (let l = 0; l < L; l++) {
    const at = ph => { const s = (l + .5) / L - ph * passes, k = Math.floor(s); return [s - k, ((k % passes) + passes) % passes]; };
    const a = at(0), b = at(1); if (Math.abs(a[0] - b[0]) > 1e-9 || a[1] !== b[1]) starSeam = false;
  }
  ok(starSeam, 'at the end of the loop every star layer is back at its depth with its first seed');
  ok(/vec2 ss = \(c \+ \.2 \+ \.6\*h\.xy\)\*cw\/z;/.test(g), 'stars are drawn in perspective: a plane at depth z, scaled by 1/z');
  // shapes
  const seg = (p, a, b) => { const pa = [p[0] - a[0], p[1] - a[1]], ba = [b[0] - a[0], b[1] - a[1]], h = Math.min(Math.max((pa[0] * ba[0] + pa[1] * ba[1]) / Math.max(ba[0] ** 2 + ba[1] ** 2, 1e-9), 0), 1); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h); };
  ok(Math.abs(seg([0, 1], [-1, 0], [1, 0]) - 1) < 1e-12 && Math.abs(seg([3, 0], [-1, 0], [1, 0]) - 2) < 1e-12, 'streaks are true distances to a segment');
  const blade = (d, n) => { const s = 2 * Math.PI / n, a0 = Math.atan2(d[1], d[0]) + Math.PI / 2, a = ((a0 % s) + s) % s - s / 2; return Math.hypot(...d) * Math.cos(a) / Math.cos(s / 2); };
  let bl = 0;
  for (const n of [5, 6, 8]) { const s = 2 * Math.PI / n; for (let k = 0; k < n; k++) { const va = k * s - Math.PI / 2, ma = va + s / 2, R = .3; bl = Math.max(bl, Math.abs(blade([R * Math.cos(va), R * Math.sin(va)], n) - R), Math.abs(blade([R * Math.cos(s / 2) * Math.cos(ma), R * Math.cos(s / 2) * Math.sin(ma)], n) - R)); } }
  ok(/float ptBlade\(vec2 d, float n\)/.test(g) && bl < 1e-9, 'bladed bokeh: corners and edge midpoints of the aperture polygon sit at the same radius');
  ok(/float es = px \+ r\*u_blur\*abs\(t - u_focus\)\*\.9/.test(g), 'bokeh blur grows with distance from the focus depth');
  ok(/T\*swc\*\(1\. \+ floor\(h2\.y\*2\.\)\)/.test(g) && /T\*twc\*\(1\. \+ floor\(h\.x\*3\.\)\)/.test(g), 'sway and twinkle run whole cycles per loop (each particle at 1× or more)');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.particles.length === 6 && R.MOTION_DEFS.particles.length === 6, 'six presets and six motion sets');
  const modes = new Set(R.BANKS.particles.map(p => p.p.mode || 0));
  ok([0, 1, 2, 3].every(m => modes.has(m)), 'presets show every mode: starfield, bokeh, dust & snow, sparks');
  ok(R.BANKS.particles.some(p => p.bg.mode === 2), 'a preset shows the transparent background');
  ok(R.SCENE_DEFS.some(s => s.layers.some(l => l.vis === 'particles')), 'a starter scene uses the particles');
}

section('texture');
{
  const sc = R.SCENES.texture, g = sc.glsl;
  ok(sc.kind === '2d' && !sc.bg, 'a 2D finishing texture for the top of a stack (its blend mode does the work, so no background)');
  for (const id of ['neutral', 'grain', 'scratches', 'leaks', 'vignette', 'scanlines', 'mask', 'roll', 'flicker', 'halftone']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  // neutral: what "no change" is for each kind of blend
  ok(/return clamp\(nt < \.5 \? \.5 \+ d : nt < 1\.5 \? max\(d, 0\.\) : 1\. \+ min\(d, 0\.\), 0\., 1\.\);/.test(g), 'neutral grey (Overlay, Soft light), black (Screen, Add) or white (Multiply)');
  const neutral = (nt, d) => Math.min(Math.max(nt === 0 ? .5 + d : nt === 1 ? Math.max(d, 0) : 1 + Math.min(d, 0), 0), 1);
  const ovl = (b, l) => b < .5 ? 2 * b * l : 1 - 2 * (1 - b) * (1 - l), sft = (b, l) => l < .5 ? b - (1 - 2 * l) * b * (1 - b) : b + (2 * l - 1) * ((b < .25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b);
  let idle = 0;
  for (let b = 0; b <= 1; b += .05) idle = Math.max(idle, Math.abs(ovl(b, neutral(0, 0)) - b), Math.abs(sft(b, neutral(0, 0)) - b), Math.abs(1 - (1 - b) * (1 - neutral(1, 0)) - b), Math.abs(b * neutral(2, 0) - b));
  ok(idle < 1e-9, 'with nothing switched on, each neutral leaves the picture below unchanged in its blend');
  ok(neutral(1, -.3) === 0 && neutral(1, .3) === .3 && neutral(2, .3) === 1 && Math.abs(neutral(2, -.3) - .7) < 1e-12, 'black keeps only the light, white only the shade');
  // seamless: stepped textures step a whole number of times per loop; leaks and the roll bar move whole cycles
  ok(/float gs = floor\(uPhase\*floor\(u_grainSteps \+ \.5\)\);/.test(g) && /float ss = floor\(uPhase\*floor\(u_scratchSteps \+ \.5\)\);/.test(g) && /hash11\(gs\*1\.7 \+ 3\.\)/.test(g), 'grain, scratches and flicker step a whole number of frames per loop');
  let steps = true; for (const n of [1, 24, 96, 240]) if (Math.floor(0 * n) !== Math.floor(((1 - 1e-12) * n) + 1) % n) steps = false;
  ok(steps, 'the step after the last frame of the loop is the first one again');
  ok(/float ph = fk\*2\.1 \+ 1\.3, a = T\*lc \+ ph;/.test(g) && /vec2 c = vec2\(sin\(a\)\*asp\*\.85, sin\(2\.\*a \+ ph\*\.7\)\*\.75\);/.test(g), 'light leaks drift on closed paths, whole cycles per loop');
  ok(/fract\(uPhase\*floor\(u_rollPasses \+ \.5\)\)/.test(g), 'the roll bar passes a whole number of times per loop');
  // stable at any size: pixels measured at 1080p, scanlines fade before they'd alias
  ok(/k1080 = 1080\.\/uRes\.y/.test(g) && /vec2 q = gl_FragCoord\.xy\*k1080;/.test(g), 'pixel sizes are measured at 1080p, so the texture looks alike at any export size');
  ok(/float per = uRes\.y\/u_lines, fade = smoothstep\(2\., 3\.5, per\);/.test(g), 'scanlines fade out before their spacing drops below a few pixels (no moiré)');
  ok(/vec3 tri = vec3\(kx < \.5 \? 1\. : 0\., abs\(kx - 1\.\) < \.5 \? 1\. : 0\., kx > 1\.5 \? 1\. : 0\.\);/.test(g) && /\(tri - 1\.\/3\.\)\*1\.2/.test(g), 'the aperture mask is red, green and blue phosphor stripes that average out to no change');
  ok(/float dot_ = 1\. - smoothstep\(r - 1\.\/u_dotScale, r \+ 1\.\/u_dotScale, length\(f\)\);/.test(g), 'halftone dots are antialiased over one pixel');
  ok(R.BANKS.texture.length === 6 && R.MOTION_DEFS.texture.length === 6, 'six presets and six motion sets');
  const nts = new Set(R.BANKS.texture.map(p => p.p.neutral || 0));
  ok([0, 1, 2].every(n => nts.has(n)), 'presets use each neutral: grey, black and white');
  ok(R.BANKS.texture.some(p => p.p.mask > 0) && R.BANKS.texture.some(p => p.p.halftone > 0) && R.BANKS.texture.some(p => p.p.leaks >= .8), 'presets show the CRT mask, the halftone screen and strong light leaks');
  const starters = R.SCENE_DEFS.filter(s => s.layers.some(l => l.vis === 'texture'));
  ok(starters.length >= 2 && starters.every(s => s.layers.find(l => l.vis === 'texture').blend >= 2), 'starter scenes lay it over a visualizer in a blend mode (Overlay, Soft light)');
}

section('collage glyphs');
{
  const sc = R.SCENES.glyphs, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, for stacking copies');
  for (const id of ['symbols', 'symSet', 'flicker', 'panels', 'panelShape', 'pixel', 'eyes', 'eyeCentre', 'rays', 'blink', 'boil']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  // seamless stepping: flicker, panel redraws and boil step whole numbers of times per loop
  ok(/float fst = floor\(uPhase\*floor\(u_flickerSteps \+ \.5\)\);/.test(g) && /pst = floor\(uPhase\*floor\(u_panelSteps \+ \.5\)\)/.test(g) && /float bst = floor\(uPhase\*floor\(u_boilSteps \+ \.5\)\);/.test(g), 'flicker, panel redraws and boil step a whole number of times per loop');
  ok(/T\*floor\(u_blinkCycles \+ \.5\)/.test(g) && /T\*lc/.test(g) && /T\*floor\(u_spin \+ \.5\)/.test(g), 'blinks, glances and halo turns run whole cycles');
  ok(/float sd = hash13\(vec3\(c, fst \+ 3\.\)\) < u_flicker \? fst \+ 1\. : 0\.;/.test(g), 'each step, a share of the symbol cells re-roll (flicker); the rest keep their symbol');
  // the eye: a lens of two circles whose width and height are exact
  const lens = (x, y, A, B) => { const k = (A * A - B * B) / (2 * B), r = B + k; return Math.max(Math.hypot(x, y + k), Math.hypot(x, y - k)) - r; };
  let le = 0; for (const [A, B] of [[.66, .32], [.66, .1], [.5, .45]]) le = Math.max(le, Math.abs(lens(A, 0, A, B)), Math.abs(lens(0, B, A, B)), Math.abs(lens(0, -B, A, B)));
  ok(/kk = \(A\*A - B\*B\)\/\(2\.\*B\), rr = B \+ kk;/.test(g) && le < 1e-9, 'the almond eye is the lens of two circles, meeting its width and height exactly (and closing as it blinks)');
  ok(/max\(\.32\*R\*lid, \.015\*R\)/.test(g), 'a blinking eye never quite closes to a zero-height lens');
  // panels: shapes, 4×4-pixel circuit blocks, a border found by testing neighbours
  const inP = (sh, x, y, hx, hy) => { if (sh < .5 || sh > 2.5) return Math.abs(x) <= hx && Math.abs(y) <= hy; if (sh < 1.5) return (Math.abs(x) <= hx * .32 && Math.abs(y) <= hy) || (Math.abs(y - hy * .4) <= hy * .14 && Math.abs(x) <= hx); return Math.abs(x) <= hx && (y <= hy - hx ? y >= -hy : Math.hypot(x, y - (hy - hx)) <= hx); };
  ok(inP(1, 0, 0, .3, .5) && inP(1, .29, .2, .3, .5) && !inP(1, .29, -.3, .3, .5), 'a cross panel has a full upright and an arm above the middle');
  ok(inP(2, 0, .49, .2, .5) && !inP(2, .19, .49, .2, .5) && inP(2, .19, -.4, .2, .5), 'an arch panel is square below and round on top');
  ok(/bool glPanelIn\(float sh, vec2 q, vec2 hs\)/.test(g) && /vec2 bc = floor\(g\/4\.\), bl = mod\(g, 4\.\);/.test(g), 'panels are drawn in 4×4-pixel circuit blocks inside their shape');
  ok(/!glPanelIn\(psh, q \+ ps\.xy, hs\) \|\| !glPanelIn\(psh, q - ps\.xy, hs\)/.test(g), 'any panel shape gets a one-pixel border (a neighbouring pixel falls outside)');
  ok(/hs = wall > \.5 \? vec2\(asp, 1\.\)\*1\.01/.test(g) && /wall = psh > 2\.5 && psh < 3\.5 \? 1\. : 0\./.test(g), 'the wall mode fills the whole frame with circuitry');
  ok(/vec2 c = \(NE < 1\.5 \? vec2\(0\.\)/.test(g), 'a single radiant sits in the middle of the frame');
  ok(/if\(ec > 1\.5\) continue;/.test(g) && /\/\/ an eyeball/.test(g), 'radiants can have an eye, an eyeball or nothing (a bare sunburst)');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(R.BANKS.glyphs.length === 28 && R.MOTION_DEFS.glyphs.length === 6 && R.MOTION_DEFS.glyphs.every(m => !/p\.(panelSize|flicker|rayLen)/.test(m) || /p\.(symScale|tilt|tone)/.test(m)), 'twenty-eight presets, and six motion sets that move the drawn layouts too');
  const B = R.BANKS.glyphs;
  ok(B.some(p => p.p.symSet === 5) && B.some(p => p.p.panelShape === 3) && B.some(p => p.p.eyeCentre === 2) && B.some(p => p.p.panelShape === 4), 'presets show an eyeball swarm, a circuit wall, a bare sunburst and circuit chips');
  ok(B.some(p => p.bg.mode === 2), 'a preset shows the transparent background (for stacking)');
  const st = R.SCENE_DEFS.find(s => s.name === 'Collage wall');
  ok(st && st.layers.length === 3 && st.layers.every(l => l.vis === 'glyphs'), 'the Collage wall starter stacks three copies with different presets');
}

section('drawn symbols');
{
  const sc = R.SCENES.glyphs, g = sc.glsl, B = R.BANKS.glyphs, lib = R.SYMBOL_LIB, ids = sc.params.map(d => d[0]), def = id => sc.params.find(d => d[0] === id)[5];
  // the library: icons as painted parts, baked into a texture in the browser
  ok(R.SYMBOLS.length === 80 && new Set(R.SYMBOLS).size === 80 && R.ICONS.every(i => i[1].length), 'eighty icons, each with its own name');
  let parts = 0, wrong = [];
  for (const [name, list, eye] of R.ICONS) {
    for (const s of list) {
      if (/^@-?\d+$/.test(s)) continue;
      parts++; let p; try { p = R.parseIconPart(s); } catch (e) { wrong.push(`${name}: ${e.message}`); continue; }
      if (/[^\sMLHVCSQAZOR\d.,-]/.test(p.d)) wrong.push(`${name}: ${p.d}`);
      for (const [, x, y] of p.d.matchAll(/[MLO](-?[\d.]+) (-?[\d.]+)/g)) if (!p.clip && (x < 3 || x > 97 || y < 3 || y > 97)) wrong.push(`${name}: ${x},${y} is off the sheet`);
      if (p.tube && p.outline && p.tube < R.ICON_LINE*1.5) wrong.push(`${name}: a tube thinner than its own outline`);
    }
    if (eye && !(eye.length === 5 && 'abc'.includes(eye[4]) && eye[2] > eye[3] && eye[0] - eye[2] >= 3 && eye[0] + eye[2] <= 97)) wrong.push(`${name}: eye`);
  }
  ok(parts > 250 && !wrong.length, `every part reads and stays on the sheet (${wrong.slice(0, 3).join('; ')})`);
  const pp = R.parseIconPart('b=9f|*3> M1 2');
  ok(pp.fill === 'b' && pp.tube === 9 && pp.solid && pp.mirror && pp.times === 3 && pp.clip && !pp.outline, 'a part: its colour, tube, mirror, copies and clip');
  ok(/if\(loc\.uIcons\) bindIcons\(loc, ep\.family, sc\.icons && !sc\.icons\(ep\)\);/.test(script) && /iconTex = null;/.test(script), 'the icons are bound for a scene that reads them, and baked again after a lost graphics context');
  ok(R.SYMBOL_FAMILIES.every(([, from, many]) => from >= 0 && many > 0 && from + many <= 80), 'families are runs of the list');
  const used = new Set(); for (const [, from, many] of R.SYMBOL_FAMILIES.slice(1, -1)) for (let i = 0; i < many; i++) used.add(from + i);
  ok(JSON.stringify(R.SYMBOL_FAMILIES.slice(0, 5)) === '[["classics",0,24],["mystic",0,8],["night sky",12,7],["garden",7,5],["pop",19,5]]', 'the first five families keep their runs, so saved looks keep their symbols');
  ok(used.size === 80 && R.SYMBOL_FAMILIES.at(-1).join() === 'everything,0,80', 'every symbol belongs to a family');
  ok(sc.params.find(d => d[0] === 'family')[1] === 'Symbols: ' + R.SYMBOL_FAMILIES.map(f => f[0]).join(' · ') && sc.params.find(d => d[0] === 'family')[3] === R.SYMBOL_FAMILIES.length - 1, 'the control lists the families');
  R.SYMBOL_FAMILIES.forEach(([, from, many], i) => ok(g.includes(`f < ${i}.5 ? vec2(${from}., ${many}.)`), `the shader knows family ${i}`));
  ok((g.match(/syDraw\(/g) || []).length === 2 && (lib.match(/textureLod\(/g) || []).length === 1, 'a symbol is read from the texture in one place');
  // old looks
  ok(def('layout') === 0 && B.slice(0, 6).every(p => !p.p.layout) && ['Collage scatter', 'Eyeball swarm', 'Circuit wall', 'Sunburst', 'Chip wall', 'Chip spine'].every((n, i) => B[i].name === n), 'saved looks, which have no layout, stay a scatter, and the first six presets keep their places');
  ok(B.slice(6).length === 22 && B.slice(6).every(p => p.p.layout > 0) && [1, 2, 3, 4, 5].every(l => B.some(p => p.p.layout === l)) && [2, 3, 4].every(f => B.some(p => p.p.family === f)), 'the presets after them show every drawn layout and the families');
  // which controls show
  const h = l => sc.hides({layout: l});
  ok([0, 1, 2, 3, 4, 5].every(l => h(l).every(id => ids.includes(id)) && !h(l).includes('layout')), 'only real controls are hidden, and never the layout');
  ok(h(0).includes('tiles') && !h(0).includes('panels') && h(1).includes('panels') && h(1).includes('cut') && !h(2).includes('cut') && !h(1).includes('blink'), 'each layout shows its own controls');
  ok(ids.every(id => [0, 1, 2, 3, 4, 5].some(l => !h(l).includes(id))), 'every control shows in some layout');
  // swaps close the loop: at the end of it every piece is back on its first symbol
  ok(/x = uPhase\*n \+ w\*\(1\. - u_sync\)/.test(g) && /st = mod\(floor\(x\), n\);/.test(g), 'pieces swap a whole number of times per loop');
  // the ground's colour is never used for the first two colours or the third
  let clash = 0;
  for (let N = 2; N <= 8; N++) for (let gr = 0; gr < N; gr++) for (let y = .01; y < 1; y += .07) for (let z = .01; z < 1; z += .07) {
    const ia = gr + 1 + Math.floor(y * (N - 1)), ib = gr + 1 + (ia - gr + Math.floor(z * Math.max(N - 2, 1))) % Math.max(N - 1, 1);
    let ic = ia + ib - gr; if ((ic - gr) % N < .5) ic = ib;
    if ([ia, ib, ic].some(i => i % N === gr)) clash++;
  }
  ok(clash === 0 && /ic = ia \+ ib - g; if\(mod\(ic - g, N\) < \.5\) ic = ib;/.test(g), 'a symbol never takes the colour of its own ground');
}

section('collage fragments');
{
  const sc = R.SCENES.glyphs, g = sc.glsl, B = R.BANKS.glyphs, prm = id => sc.params.find(d => d[0] === id), opts = id => prm(id)[1].split(': ')[1].split(' · ');
  ok(prm('frag')[5] === 0 && prm('paper')[5] === 0 && prm('bare')[5] === 0 && B.slice(6, 12).every(p => !p.p.frag && !p.p.paper && !p.p.bare && p.p.layout < 3 && !(p.p.cut > 4)), 'looks saved before fragments stay whole, on plain paper');
  for (const id of ['layout', 'family', 'paper', 'frag', 'cut']) ok(opts(id).length === prm(id)[3] + 1, `${id}: a name for each setting`);
  ok(/1\. \+ floor\(e\.y\*4\.\)/.test(g) && opts('frag').length === 6 && /1\. \+ floor\(e2\.y\*8\.\)/.test(g) && opts('paper').length === 10, 'mixed picks from every kind of cut and every paper');
  const h = p => sc.hides({layout: 2, paper: 0, frag: 0, ...p});
  ok(h({}).includes('slip') && h({}).includes('paperShare') && h({}).includes('stack') && !h({frag: 2, paper: 1}).some(id => ['slip', 'cuts', 'splice', 'fragShare', 'paperShare'].includes(id)), 'cutting and paper details show once they are used');
  ok(h({frag: 1}).includes('cuts') && !h({frag: 1}).includes('slip') && !h({layout: 3}).includes('stack') && !h({layout: 3}).includes('cut'), 'halves need no count of cuts; scraps show their layers');
  ok([1, 2, 3, 4, 5].every(f => B.some(p => p.p.frag === f)) && B.some(p => p.p.layout === 3) && B.some(p => p.p.bare === 1 && p.bg.mode === 2) && B.some(p => p.p.family === 9), 'presets show every kind of cut, scraps, bare paper over a clear ground, and letters');
  // the shards' uneven sectors: the drawn middle angle, found in four steps, undoes the bend closely
  let bad = 0; for (let m = 0; m < 6.28; m += .05) { let th = m; for (let j = 0; j < 4; j++) th = m - .45 * Math.sin(th * 2); if (Math.abs(th + .45 * Math.sin(th * 2) - m) > .5) bad++; }
  ok(bad === 0, 'shards fly out along their own middle');
}

section('scene groups');
{
  const sb = {}; vm.createContext(sb);
  vm.runInContext(`const MY_GROUP = 'My scenes';
    ${fnSource('userGroupOrder')}${fnSource('groupScenes')}${fnSource('moveUserScene')}
    globalThis.G = {userGroupOrder, groupScenes, moveUserScene};`, sb);
  const G = sb.G, names = R.SCENE_DEFS.map(d => d.name);
  const inGroups = R.STARTER_GROUPS.flatMap(([,items])=>items);
  ok(names.every(n => inGroups.includes(n)), 'every starter scene has a themed group (none fall into More starters)');
  ok(new Set(inGroups).size === inGroups.length, 'no starter is listed in two groups');
  // groupScenes: favourites first, starter groups, leftovers, then your groups with your scenes in order
  const defs = [{name: 'A'}, {name: 'B'}, {name: 'C'}, {name: 'D'}];
  const user = [{name: 'u1'}, {name: 'u2', group: 'Live'}, {name: 'u3', group: 'My scenes'}, {name: 'u4', group: 'Live'}];
  const out = G.groupScenes(defs, user, [['One', ['A', 'C', 'Gone']], ['Two', ['B']]], ['Live', 'Empty'], ['C', 'Nope']);
  ok(out.map(g => g.name).join() === 'Favourites,One,Two,More starters,My scenes,Live,Empty', `groups in order (${out.map(g => g.name).join(', ')})`);
  ok(JSON.stringify(out[0].items) === '[2]' && JSON.stringify(out[1].items) === '[0,2]' && JSON.stringify(out[3].items) === '[3]', 'favourites and starter groups point at the right starters; unknown names are skipped; leftovers go to More starters');
  ok(JSON.stringify(out[4].items) === '[4,6]' && JSON.stringify(out[5].items) === '[5,7]' && out[6].items.length === 0, 'your scenes sit in their groups (ungrouped ones in My scenes), and an empty group of yours still shows');
  ok(G.groupScenes(defs, [], [], [], []).map(g => g.name).join() === 'More starters', 'with no groups, favourites or scenes of your own, the starters still show');
  ok(G.userGroupOrder([{name: 'x', group: 'B'}], ['A']).join() === 'A,B' && G.userGroupOrder([{name: 'x'}], ['A']).join() === 'My scenes,A', 'your group order: the saved list, then groups only your scenes name; My scenes first when used but unlisted');
  // moveUserScene: into another group (at its end) or before a scene; the order is otherwise kept
  const mk = () => [{name: 'a'}, {name: 'b', group: 'G'}, {name: 'c'}, {name: 'd', group: 'G'}, {name: 'e'}];
  let u = mk(); G.moveUserScene(u, 0, 'G', null);
  ok(u.map(x => x.name).join() === 'b,c,d,a,e' && u[3].group === 'G', 'moved into a group, a scene lands after that group\'s last scene');
  u = mk(); G.moveUserScene(u, 4, 'G', 1);
  ok(u.map(x => x.name).join() === 'a,e,b,c,d' && u[1].group === 'G', 'dropped on a scene, it lands just before it');
  u = mk(); G.moveUserScene(u, 1, 'G', 3);
  ok(u.map(x => x.name).join() === 'a,c,b,d,e', 'moving forward accounts for the gap it leaves');
  u = mk(); const at = G.moveUserScene(u, 2, 'New', null);
  ok(u.map(x => x.name).join() === 'a,b,d,e,c' && at === 4 && u[4].group === 'New', 'into an empty group, it goes to the end');
  ok(G.moveUserScene(mk(), 9, 'G', null) === -1, 'moving a scene that isn\'t there changes nothing');
  // UI wiring
  const ls = fnSource('buildLayersSection'), rs = fnSource('renderSceneGroups');
  ok(/id="scFilter"/.test(ls) && /SC_FILTER = flt\.value; renderSceneGroups/.test(ls), 'a filter box narrows the scene list as you type (only the groups redraw, so typing keeps its place)');
  ok(/d\.open = q \? true : key in mem \? mem\[key\] : \(G\.kind === 'day' \? gi === 0 : G\.kind !== 'starter'\) \|\| G\.items\.includes\(CUR_SCENE\);/.test(rs), 'groups remember being open; starter groups start closed unless they hold the current scene; by date the first day is open; filtering opens them');
  ok(/'Scenes › ' \+ G\.name/.test(rs), 'each group\'s open state is kept under its name');
  ok(/data-g="up"/.test(rs) && /data-g="ren"/.test(rs) && /data-g="del"/.test(rs) && /confirmDelete\(b, \(\)=>\{/.test(rs) && /, '✓'\);/.test(rs), 'your groups can be moved, renamed and deleted (confirmed in place)');
  ok(/u\.group = MY_GROUP/.test(rs), 'deleting a group moves its scenes to My scenes rather than losing them');
  ok(/b\.onpointerdown = e=>sceneDragStart\(e, b\)/.test(rs) && /elementFromPoint/.test(fnSource('sceneDragStart')) && /placeUserScene\(k, g\.dataset\.group/.test(fnSource('sceneDragStart')), 'your scenes drag between groups with pointer events (so touch works)');
  ok(/if\(b\.dataset\.dragged\) return; loadScene/.test(rs), 'the click at the end of a drag doesn\'t load the scene');
  ok(/if\(cur\) CUR_SCENE = SCENE_DEFS\.length \+ USER_SCN\.indexOf\(cur\);/.test(fnSource('placeUserScene')), 'moving scenes keeps the current scene highlighted');
  ok(/id="scInto"/.test(ls) && /id="scMove"/.test(ls) && /id="scFav"/.test(ls) && /SETTINGS\.scFav/.test(ls), 'save into a group, move the current scene\'s group, and star starters as favourites');
  ok(/USGRP_KEY = 'gradientForms\.sceneGroups\.v1'/.test(script), 'your group order is kept in this browser, beside your scenes');
  ok(/function confirmDelete\(btn, onConfirm, armed = 'Confirm'\)/.test(script), 'the one two-step delete helper takes a shorter armed label');
  ok(/details\[open\]>summary::after/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8')), 'an open section\'s marker only marks its own summary, so nested groups show their own state');
}

section('boil & stutter');
{
  const sc = R.SCENES.fxBoil, g = sc.glsl;
  ok(sc.kind === 'fx' && sc.section === 'fx' && /\bsrc\(/.test(g), 'an effect layer reading the stack below');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(/float N = floor\(u_steps \+ \.5\), st = floor\(uPhase\*N\)/.test(g), 'the boil steps a whole number of times per loop (on twos, threes… as you set the count)');
  let seam = true;
  for (const N of [1, 12, 24, 96]) for (const hd of [1, 2, 3, 5]) for (let b = 0; b < 1; b += .37) {
    const ph = x => Math.floor((((Math.floor(x * N) + Math.floor(b * hd)) % N) + N) % N / hd);
    if (ph(0) !== ph(1)) seam = false;   // the first frame and the frame after the last are the same step
  }
  ok(seam && /floor\(mod\(st \+ floor\(hash12\(b \+ 3\.1\)\*hd\), N\)\/hd\)/.test(g), 'pieces that hold their place for a few steps still line up at the loop seam');
  ok(/vec3 hw = hash33\(vec3\(st, 1\.3, 7\.1\)\) - \.5;/.test(g) && /rot\(hw\.x\*u_rotate\*2\.\)\*p\*\(1\. \+ hw\.y\*u_scale\*2\.\)/.test(g), 'a tiny per-step turn and scale wobble shakes the whole frame');
  ok(/\/\/ blocks/.test(g) && /\/\/ a smooth wobble field/.test(g) && /\/\/ cut-outs: Voronoi cells/.test(g), 'three kinds of boil: blocks, a smooth hand-drawn wobble, and cut-out cells');
  ok(/float lv = floor\(hash13\(vec3\(bb, st \+ 7\.\)\)\*3\.\), sz = u_mosaicSize\*\(lv < \.5 \? 2\. : lv < 1\.5 \? 1\. : \.5\);/.test(g), 'mosaic patches break into blocks of three sizes');
  ok(/\(hash33\(vec3\(cb, st \+ 41\.\)\)\.xy - \.5\)\*sz\*4\.\*u_stale/.test(g), 'each mosaic block takes a smudged nearby colour (datamosh)');
  ok(/se < \.5 \? clamp\(\(\.2 - p\.y\)\/1\.2, 0\., 1\.\)/.test(g) && /for\(int k = 0; k < 6; k\+\+\) acc \+= src\(sp \+ vec2\(dx\*float\(k\)\/5\., 0\.\)\);/.test(g), 'line smears drag bands of rows into streaks, gathering toward an edge');
  ok(R.BANKS.fxBoil.length === 6 && R.MOTION_DEFS.fxBoil.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.fxBoil;
  ok(B.some(p => p.p.mode === 2) && B.some(p => p.p.mode === 0) && B.some(p => p.p.mosaic > 0) && B.some(p => p.p.smear > 0) && B.some(p => p.p.rotate > 0), 'presets show cut-outs, block jumps, mosaic, smears and camera shake');
  const st = R.SCENE_DEFS.find(s => s.name === 'Boiling collage');
  ok(st && st.layers[st.layers.length - 1].vis === 'fxBoil' && st.layers.slice(0, -1).every(l => l.vis === 'glyphs'), 'the Boiling collage starter boils a stack of collage glyphs');
}

section('mark field');
{
  const sc = R.SCENES.fxMarks, g = sc.glsl;
  ok(sc && sc.kind === 'fx' && sc.section === 'fx' && /\bsrc(Lum)?\(/.test(g), 'an effect layer reading the stack below');
  for (const id of ['shape', 'size', 'aspect', 'fill', 'jitter', 'sizeVar', 'dirMode', 'angle', 'cx', 'cy', 'flowScale', 'levels', 'solid', 'ground', 'contrast', 'crawl', 'steps', 'specks', 'offset', 'drift', 'mix'])
    ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(/float N = floor\(u_steps \+ \.5\), st = floor\(uPhase\*N\);/.test(g), 'the marks boil a whole number of steps per loop, so the loop is seamless');
  ok(/for\(int j = -1; j <= 1; j\+\+\) for\(int i = -1; i <= 1; i\+\+\)/.test(g), 'each pixel looks at the 3×3 neighbouring cells, so marks can cross cell edges');
  ok(/hash33\(vec3\(c, st \+ 3\.\)\)/.test(g), 'each cell re-scatters its mark every boil step');
  ok(/if\(kc != k\) continue;/.test(g), 'marks stay inside their own brightness region (clipped at silhouettes)');
  ok(/float fxMarkLum\(vec2 p, float st\)/.test(g) && /vnoise3\(vec3\(p\*36\., st\*3\.17\)\)/.test(g), 'region edges crawl with noise that changes each boil step');
  ok(/atan\(gr\.y, gr\.x\) \+ 1\.5708/.test(g) && /atan\(c\.y - u_cy, c\.x - u_cx\)/.test(g), 'marks lie along the contours of the picture below, or point out from a centre');
  ok(/float fxMarkSD\(vec2 q, float shp, float asp\)/.test(g), 'one distance function draws dashes, dots, grains and teardrops');
  ok(/uCustomStops && uNStops > 1 \? uPositions\[int\(i\)\] : i\/n/.test(g), 'inks are the palette\'s own stops, so regions are flat colours (a one-stop palette never reads an unset position)');
  ok(/e = vec2\(1\., min\(r\*1\.2, \.7\)\)/.test(g), 'a fat grain stays within the reach of the 3×3 search, so it isn\'t sliced at cell edges');
  {
    // the grain's farthest point, at its fattest (length 1 × width), times the biggest mark, plus the scatter: under two cells from its own
    let far = 0; const r = 1, cl = g.match(/e = vec2\(1\., min\(r\*1\.2, ([\d.]+)\)\)/), ey = cl ? Math.min(r * 1.2, +cl[1]) : r * 1.2;   // the grain's half-width, read from the shader
    for (let t = 0; t < 6.3; t += .01) { const x = Math.cos(t); far = Math.max(far, Math.hypot(x, ey * Math.sin(t) + .6 * (x * x - .5) * r)); }   // the bent ellipse's outline
    const sz = .5 * 1.2 * 1.35 * 1.15;   // the biggest mark: Mark size 1.2, brightness and scatter at their most
    // a mark scattered to the near edge of a cell two away sits one cell from this pixel's cell: it must not reach it
    ok(far * sz < 1, `grain reach ${(far * sz).toFixed(2)} cells: the 3×3 search never misses part of a mark`);
  }
  ok(/floor\(p\*324\.\)/.test(g) && !/uRes\.y\*\.3/.test(g), 'specks are sized in the frame, not in pixels, so an export matches the preview');
  ok(/vec3 fxMarkShade\(vec2 p, float k, float L, float n, float off, float st, float sp\)/.test(g)
    && /if\(fr < fw && k > \.5\) col = mix\(fxMarkShade\(p, k - 1\., L, n, off, st, sp\), col, \.5 \+ \.5\*fr\/fw\);/.test(g)
    && /else if\(1\. - fr < fw && k < L - 1\.5\) col = mix\(col, fxMarkShade\(p, k \+ 1\., L, n, off, st, sp\), \.5 - \.5\*\(1\. - fr\)\/fw\);/.test(g), 'region edges blend over about a pixel instead of stair-stepping');
  ok(/uPhase\*\(floor\(u_drift \+ \.5\) \+ uPalCycles\)/.test(g), 'colours drift a whole number of cycles per loop');
  ok(sc.mips === true && /srcLumLod\(c \+ vec2\(e, 0\.\), 3\.\)/.test(g), 'marks follow the contours of a softened picture, so they flow instead of scattering');
  ok(/gi0 = floor\(u_ground \+ \.5\) > \.5 && k > L - 1\.5 \? m - 1\. : 0\./.test(g), 'only the brightest region sits on a coloured ground (orange dashes on black, white on black, white on orange)');
  ok(/m = clamp\(ceil\(k\*\(n - 1\.\)\/max\(L - 1\., 1\.\) - \.001\), 1\., n - 1\.\)/.test(g), 'each region steps up to its own ink, so three inks give three distinct regions');
  ok(R.BANKS.fxMarks.length === 6 && R.MOTION_DEFS.fxMarks.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.fxMarks;
  ok([0, 1, 2, 3].every(v => B.some(p => p.p.shape === v)) && [0, 1, 2].every(v => B.some(p => p.p.dirMode === v)), 'presets show every mark shape and the main directions');
  ok(['Ember coat', 'Night field', 'Bone grain'].every(n => B.some(p => p.name === n)), 'the issue\'s three looks are presets');
  ok(B.some(p => p.p.drift !== 0), 'a preset drifts its colours');
}

section('contour lines');
{
  const sc = R.SCENES.fxContour, g = sc.glsl;
  ok(sc && sc.kind === 'fx' && sc.section === 'fx' && /\bsrc(Lum)?\(/.test(g), 'an effect layer reading the stack below');
  for (const id of ['source', 'soften', 'count', 'width', 'jag', 'jagScale', 'waves', 'steps', 'flow', 'dark', 'colMode', 'colPos', 'drift', 'keep'])
    ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(/for\(int k = 0; k < 16; k\+\+\)/.test(g), 'the field is a softened picture (16 samples)');
  ok(/- uPhase\*floor\(u_flow \+ \.5\)/.test(g), 'lines travel a whole number of bands per loop, so the loop is seamless');
  ok(/float N = floor\(u_steps \+ \.5\), st = floor\(uPhase\*N\);/.test(g) && /vnoise3\(vec3\(p\*u_jagScale, st\*2\.3\)\)/.test(g), 'the jagged edges boil in whole steps per loop');
  {
    const body = g.slice(g.indexOf('vec3 image(vec2 p)'));
    ok(!/\breturn\b/.test(body.slice(0, body.indexOf('fwidth(x)'))) && (body.match(/\breturn\b/g) || []).length === 1, 'nothing returns before the line width is measured (fwidth stays defined at silhouette edges)');
    ok(/fl = fwidth\(l\) \+ 1e-4, dk = 1\. - smoothstep\(u_dark - fl, u_dark \+ fl, l\);/.test(body) && /, vec3\(0\.\), dk\);\n\}/.test(body), 'dark shapes stay solid black, with a smooth edge');
  }
  ok(/cap = \(1\. \+ u_width\*8\.\)\*uRes\.y\/1080\.;/.test(g), 'the thickness cap scales with the frame, so an export matches the preview');
  ok(!R.MOTION_DEFS.fxContour.some(d => /p\.count\b/.test(d)), 'no motion set sways the line count (whole numbers would make the pattern jump)');
  ok(/uPhase\*\(floor\(u_drift \+ \.5\) \+ uPalCycles\)/.test(g), 'colours drift a whole number of cycles per loop');
  ok(sc.mips === true && /srcLumLod\(/.test(g), 'it reads a mipmapped (properly softened) picture, not a few scattered samples');
  const raw = fnSource('drawSceneRaw');
  ok(/if\(sc\.mips && FX_SRC\)\{ gl\.generateMipmap\(gl\.TEXTURE_2D\); gl\.texParameteri\(gl\.TEXTURE_2D, gl\.TEXTURE_MIN_FILTER, gl\.LINEAR_MIPMAP_LINEAR\); \}/.test(raw)
    && /if\(sc\.mips && FX_SRC\) gl\.texParameteri\(gl\.TEXTURE_2D, gl\.TEXTURE_MIN_FILTER, gl\.LINEAR\);/.test(raw), 'an effect that asks for mipmaps gets them on the stack below, and plain filtering is put back after its draw');
  const lib = script.slice(script.indexOf('const FX_LIB'), script.indexOf('const isFx'));
  ok(/float srcLumLod\(vec2 p, float lod\)\{ return dot\(textureLod\(uSrc, srcST\(p\), lod\)\.rgb, vec3\(\.299, \.587, \.114\)\); \}/.test(lib), 'effects can read the stack below at a softer level');
  ok(/1\. - smoothstep\(cap - 1\., cap \+ 1\., cd\/fw\)/.test(g) && /cap = \(1\. \+ u_width\*8\.\)\*uRes\.y\/1080\.;/.test(g), 'lines are capped at a few pixels thick, so flat areas don\'t fill in as blobs');
  ok(R.BANKS.fxContour.length === 6 && R.MOTION_DEFS.fxContour.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.fxContour;
  ok(['Neon contour', 'Heat map', 'Pale topo'].every(n => B.some(p => p.name === n)), 'the issue\'s three looks are presets');
  ok(B.some(p => p.p.source === 1) && B.some(p => p.p.colMode === 1) && B.some(p => p.p.flow === 0), 'presets show both fields, a colour ramp and still lines');
}

section('bead coils');
{
  const sc = R.SCENES.beadCoils, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, for stacking over other layers');
  for (const id of ['coils', 'path', 'tight', 'loopSize', 'beads', 'beadSize', 'style', 'hole', 'tube', 'crawl', 'sway', 'bands', 'bandStep', 'boil']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every control sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // seamless: beads crawl whole pairs per loop; sway, size waves and turns are whole cycles; boil steps
  ok(/float c = 2\.\*floor\(u_crawl \+ \.5\)\*uPhase, fc = fract\(c\), fl = floor\(c\);/.test(g) && /u = \(fk \+ fc\)\/N; m = fk - fl;/.test(g), 'beads crawl a whole number of bead pairs per loop, each keeping its own number');
  ok(/T\*floor\(u_swayCycles \+ \.5\)/.test(g) && /T\*floor\(u_pulse \+ \.5\)/.test(g) && /rot\(T\*floor\(u_spin \+ \.5\)\)/.test(g), 'sway, size waves and turns run whole cycles per loop');
  ok(/float bst = floor\(uPhase\*floor\(u_boilSteps \+ \.5\)\);/.test(g), 'boil steps a whole number of times per loop');
  // a model of the crawl: at the loop point every bead slot is filled again, by a bead of the same parity
  const slots = (crawl, N, ph) => { const c = 2 * crawl * ph, fc = c - Math.floor(c), fl = Math.floor(c), out = []; for (let k = -1; k <= N; k++) out.push([((k + fc) / N).toFixed(9), ((k - fl) % 2 + 2) % 2]); return JSON.stringify(out); };
  ok([[2, 64], [-3, 40], [7, 96]].every(([cr, N]) => slots(cr, N, 0) === slots(cr, N, 1 - 1e-12 + 1e-12)), 'at the loop point every bead position is taken again, with beads and eyelets (or links) still alternating');
  ok(/smoothstep\(0\., tw, uc\)\*smoothstep\(0\., tw, 1\. - uc\)/.test(g) && /float tw = max\(u_taper, 1\.5\/N\);/.test(g), 'beads shrink to nothing at both ends of a coil, so none pops in or out as they crawl');
  // loops: the angle stepping that keeps beads evenly spaced round a prolate trochoid
  const spacing = (A, B, ka) => { const pts = []; for (let i = 0; i <= 400; i++) { const ph = i / 400 * 2 * Math.PI, th = ph + ka * Math.sin(ph); pts.push([A * th - B * Math.sin(th), B * Math.cos(th)]); }
    const d = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])); return Math.max(...d) / Math.min(...d); };
  const A = .134, B = .28, ka = Math.min(Math.min(A, B) / Math.max(A, B), .9);
  ok(spacing(A, B, 0) > 2.5 && spacing(A, B, ka) < 1.8 && [.2, .4, .6].every(k => spacing(A, B, k) >= spacing(A, B, ka) - .02), `loop beads stay much more evenly spaced, near the best this stepping can do (spacing spread ${spacing(A, B, ka).toFixed(2)}× with the stepping, ${spacing(A, B, 0).toFixed(1)}× without)`);
  ok(/ka = min\(min\(A, B\)\/max\(A, B\), \.9\);/.test(g) && /th = ph \+ ka\*sin\(ph\), uu = u \+ ka\*sin\(ph\)\/w;/.test(g), 'the shader steps the loop angle by φ + κ sin φ');
  // the spiral: r ∝ √u keeps beads roughly evenly spaced along an Archimedean arm
  ok(/float s = sqrt\(max\(u, 0\.\)\), th = TAU\*u_tight\*s/.test(g), 'spiral arms grow with √u, so beads stay evenly spaced (and the bead before the first stays defined)');
  // drawing order: the tube segment first, then the bead before it, so the thread passes under each bead
  ok(g.indexOf('// the tube from the last bead to this one') < g.indexOf('// the last bead, now that the tube'), 'each bead is drawn after the tube on both sides of it');
  ok(/vec4 bcShape\(float st, float m, vec2 q, vec2 t, float R\)/.test(g) && /\/\/ a link seen face on/.test(g) && /\/\/ a link seen edge on/.test(g), 'chain links alternate face-on rings and edge-on bars along the path');
  ok(/vec3 bcBand\(float b, float base\)/.test(g) && /float bf = depth\/bw, fb = floor\(bf\);/.test(g), 'rainbow bands step in from each edge in palette colours');
  ok(R.BANKS.beadCoils.length === 6 && R.MOTION_DEFS.beadCoils.length === 6, 'six presets and six motion sets');
  const BK = R.BANKS.beadCoils;
  ok([0, 1, 2, 3].every(v => BK.some(p => p.p.path === v)) && [0, 1, 2, 3].every(v => BK.some(p => p.p.style === v)), 'presets show every path (S-curves, loops, spirals, mixed) and every bead style');
  ok(BK.some(p => p.bg.mode === 2) && BK.some(p => p.p.boil > 0), 'presets show the transparent background (for stacking) and a boiling one');
  const st = R.SCENE_DEFS.find(s => s.name === 'Bead serpents');
  ok(st && st.layers[st.layers.length - 1].vis === 'beadCoils' && R.BANKS.beadCoils[st.layers[1].preset].bg.mode === 2, 'the Bead serpents starter lays clear-backed coils over a collage layer');
}

section('slit screen');
{
  const sc = R.SCENES.fxSlit, g = sc.glsl;
  ok(sc.kind === 'fx' && sc.section === 'fx' && /\bsrc\(/.test(g), 'an effect layer reading the stack below');
  for (const id of ['count', 'open', 'soft', 'angle', 'mode', 'amount', 'axis', 'cycles', 'steps', 'lens', 'ridge', 'gap', 'mask', 'maskSize']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  ok(/vec2 q = R\*p;/.test(g) && /src\(sq\*R\)/.test(g), 'slits turn with the angle, and the shifted point is turned back into the frame');
  // a rotation's transpose undoes it: (R*p)*R === p, with R*v and v*R as GLSL computes them
  const rot = a => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)];   // column-major, as rot() builds mat2(c, s, -s, c)
  const mv = (m, v) => [m[0] * v[0] + m[2] * v[1], m[1] * v[0] + m[3] * v[1]], vm = (v, m) => [v[0] * m[0] + v[1] * m[1], v[0] * m[2] + v[1] * m[3]];
  ok([0, .4, 1.571, -1.2].every(a => { const v = vm(mv(rot(a), [.3, -.7]), rot(a)); return Math.abs(v[0] - .3) < 1e-12 && Math.abs(v[1] + .7) < 1e-12; }), 'turning back with q*R lands exactly where R*p started');
  // seamless: random steps a whole number of times per loop; waves, sweeps and alternation run whole cycles
  ok(/floor\(uPhase\*floor\(u_steps \+ \.5\)\)/.test(g), 'random shifts step a whole number of times per loop');
  ok(/sin\(TAU\*u_waves\*idx\/n - T\*cy\)/.test(g) && /fract\(idx\*u_waves\/n - uPhase\*cy\)/.test(g) && /cos\(T\*cy\)/.test(g), 'waves, lenticular sweeps and alternation run whole cycles per loop');
  const sweep = (idx, w, n, ph, cy) => { const x = idx * w / n - ph * cy; return x - Math.floor(x); };
  ok([[3, 1, 36, 1], [17, 2.5, 48, -3], [40, .7, 120, 4]].every(([i, w, n, cy]) => Math.abs(sweep(i, w, n, 0, cy) - sweep(i, w, n, 1, cy)) < 1e-9), 'the lenticular sweep is where it started at the loop point');
  ok(/vec2 sq = vec2\(cx \+ \(q\.x - cx\)\*\(1\. - u_lens\), q\.y\);/.test(g), 'the lens stretch magnifies each slit about its own centre');
  ok(/float sd = max\(u_soft\*w\*\.5, px\/cs\*2\.\);/.test(g), 'slit edges stay at least a pixel or two soft (no shimmer from aliasing)');
  ok(/gm < \.5 \? src\(p\) : gm < 1\.5 \? vec3\(\.02\) : gm < 2\.5 \? vec3\(\.95, \.93, \.88\) : pal\(/.test(g), 'gaps show the picture unshifted, black, paper or a palette colour');
  ok(/return mix\(src\(p\), col, m\);/.test(g) && /if\(mk > 1\.5 && mk < 2\.5\) m = 1\. - m;/.test(g), 'outside the window the picture is untouched (and the window can be turned inside out)');
  ok(R.BANKS.fxSlit.length === 6 && R.MOTION_DEFS.fxSlit.length === 6, 'six presets and six motion sets');
  const B = R.BANKS.fxSlit, val = (p, k) => p.p[k] !== undefined ? p.p[k] : B[0].p[k];
  ok([0, 1, 2, 3].every(m => B.some(p => val(p, 'mode') === m)) && [0, 1, 2, 3].every(m => B.some(p => val(p, 'gap') === m)), 'presets cover every kind of shift and every kind of gap');
  ok(B.some(p => val(p, 'mask') === 1) && B.some(p => val(p, 'mask') === 3) && B.some(p => val(p, 'lens') > .5) && B.some(p => Math.abs(val(p, 'angle')) > 1.5), 'presets show a portrait window, a band, a lenticular stretch and horizontal blinds');
  const st = R.SCENE_DEFS.find(s => s.name === 'Slit portrait');
  ok(st && st.layers[st.layers.length - 1].vis === 'fxSlit' && R.BANKS.fxSlit[st.layers[st.layers.length - 1].preset].name === 'Portrait window', 'the Slit portrait starter looks at a collage through a slit window');
}

section('bead coils speed');
{
  const g = R.SCENES.beadCoils.glsl;
  ok(/for\(int ci = 0; ci < 13; ci\+\+\)\{\s*float k0 = float\(ci\)\*8\.; if\(k0 > N\) break;/.test(g) && /for\(int j = 0; j < 8; j\+\+\)\{\s*float fk = k0 \+ float\(j\); if\(fk > N\) break;/.test(g), 'beads are worked through in stretches of 8 (13 stretches cover the most beads, 96)');
  ok(/if\(length\(p - bcCentre\(ty, h, fi, NC, um, asp, spin\)\) > bcReach\(ty, asp, um, \.5\*\(ub - ua\)\) \+ reach\) continue;/.test(g), 'a pixel nowhere near a stretch skips it');
  ok(/float ua = \(k0 - 1\. \+ fc\)\/N, ub = \(min\(k0 \+ 7\., N\) \+ fc\)\/N/.test(g), 'a stretch\'s bound covers every bead it draws or runs a tube to (from the one before it to its last)');
  ok(/vec2 P0 = bcBead\(ty, h, fi, NC, k0 - 2\./.test(g) && /vec2 P1 = bcBead\(ty, h, fi, NC, k0 - 1\./.test(g), 'a stretch starts from the two beads before it, so tubes and tangents carry over unbroken');
  ok(/float reach = u_beadSize\*\(1\. \+ u_sizeVar\)\*max\(1\.25, \.5\*u_tube\) \+ \.6\*u_boil\*u_beadSize \+ px\*3\.;/.test(g), 'the margin covers the biggest bead, the thickest tube and the boil');
  ok(/if\(ty < \.5\) v = length\(vec2\(2\.\*L, u_amp\*TAU\*u_tight\)\);/.test(g) && /v = length\(vec2\(\(2\.\*L \+ B\*w\)\*\(1\. \+ ka\), B\*w\*\(1\. \+ ka\) \+ u_amp\*\.5\*PI\)\);/.test(g) && /return \(\.3 \+ 1\.6\*u_amp\)\*sqrt\(1\. \+ tb\*tb\)\*max\(sm - sa, sb - sm\) \+ sw\*du;/.test(g), 'the reach comes from the top speed of each kind of path');
  // a model of the paths and the reach: no point in a stretch (beads, and the tube between them) is ever outside it
  const TAU = 2 * Math.PI, rnd = (() => { let x = 12345; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  const rot = (a, [x, y]) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
  let worst = 0, cases = 0;
  for (let n = 0; n < 400; n++) {
    const P = {tight: .25 + rnd() * 5.75, amp: rnd() * .9, loopSize: .02 + rnd() * .48, angle: rnd(), spin: Math.floor(rnd() * 9) - 4, sway: rnd() * .3, swayWaves: rnd() * 6, swayCycles: Math.floor(rnd() * 13) - 6, spread: rnd()};
    const ty = n % 3, N = 8 + Math.floor(rnd() * 89), asp = [16 / 9, 1, 9 / 16][n % 3 === 0 ? 0 : Math.floor(rnd() * 3)], T = rnd() * TAU, fc = rnd(), h = [rnd(), rnd(), rnd()], fi = Math.floor(rnd() * 6), NC = 6;
    const L = 1.12 * asp + .6 * P.angle + (Math.abs(P.spin) > .5 ? .6 : 0);
    const pos = u => {
      let p;
      if (ty === 2) { const s = Math.sqrt(Math.max(u, 0)), th = TAU * P.tight * s + TAU * fi / NC + h[0]; p = [(.3 + 1.6 * P.amp) * s * Math.cos(th), (.3 + 1.6 * P.amp) * s * Math.sin(th)]; }
      else {
        if (ty === 0) p = [-L + 2 * L * u, P.amp * Math.sin(TAU * P.tight * u + h[0] * TAU)];
        else { const w = TAU * P.tight * 4, A = 2 * L / w, B = P.loopSize, ka = Math.min(Math.min(A, B) / Math.max(A, B), .9), ph = w * u + h[0] * TAU, th = ph + ka * Math.sin(ph), uu = u + ka * Math.sin(ph) / w; p = [-L + 2 * L * uu - B * Math.sin(th), B * Math.cos(th) + P.amp * .5 * Math.sin(Math.PI * u + h[1] * TAU)]; }
        if (fi % 2) p[0] = -p[0];
        p = rot((h[1] - .5) * Math.PI * P.angle, p); p[1] += P.spread * (((fi + .5) / NC) * 2 - 1) * .85;
      }
      const w = TAU * P.swayWaves * u - T * P.swayCycles + h[2] * TAU;
      return rot(T * P.spin, [p[0] + P.sway * .5 * Math.sin(w + 1.7), p[1] + P.sway * Math.cos(w)]);
    };
    const reachOf = (u0, du) => {
      const sw = P.sway * TAU * P.swayWaves * 1.12;
      if (ty === 2) { const sa = Math.sqrt(Math.max(u0 - du, 0)), sb = Math.sqrt(Math.max(u0 + du, 0)), sm = Math.sqrt(Math.max(u0, 0)), tb = TAU * P.tight * sb; return (.3 + 1.6 * P.amp) * Math.sqrt(1 + tb * tb) * Math.max(sm - sa, sb - sm) + sw * du; }
      let v; if (ty === 0) v = Math.hypot(2 * L, P.amp * TAU * P.tight);
      else { const w = TAU * P.tight * 4, A = 2 * L / w, B = P.loopSize, ka = Math.min(Math.min(A, B) / Math.max(A, B), .9); v = Math.hypot((2 * L + B * w) * (1 + ka), B * w * (1 + ka) + P.amp * .5 * Math.PI); }
      return (v + sw) * du;
    };
    for (let k0 = 0; k0 <= N; k0 += 8) {
      const ua = (k0 - 1 + fc) / N, ub = (Math.min(k0 + 7, N) + fc) / N, um = (ua + ub) / 2, C = pos(um), r = reachOf(um, (ub - ua) / 2);
      for (let t = 0; t <= 64; t++) { const q = pos(ua + (ub - ua) * t / 64); worst = Math.max(worst, Math.hypot(q[0] - C[0], q[1] - C[1]) / Math.max(r, 1e-12)); }
      cases++;
    }
  }
  ok(worst <= 1 + 1e-9, `across ${cases} random stretches of S-curves, loops and spirals, every point stays within the reach (furthest at ${(worst * 100).toFixed(1)}% of it)`);
}

section('layer masks');
{
  const c = {console, I: 'int', B: 'bool'};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const LAYER_KEYS'), script.indexOf('function newLayer')) + fnSource('newLayer') + fnSource('layerProps') +
    script.slice(script.indexOf('const LAYER_DEFAULTS'), script.indexOf(';', script.indexOf('const LAYER_DEFAULTS')) + 1) +
    ';globalThis.K = {LAYER_KEYS, LAYER_DEFS, MASK_DETAIL, maskUses, newLayer, layerProps, LAYER_DEFAULTS};', c);
  const K = c.K, mk = ['mask', 'mPos', 'mX', 'mSize', 'mSoft', 'mInv'];
  ok(mk.every(k => K.LAYER_KEYS.includes(k)) && mk.every(k => K.LAYER_DEFS.some(d => d[0] === k)), 'every layer has mask settings, saved with its other settings');
  const nl = K.newLayer({});
  ok(K.LAYER_KEYS.every(k => k === 'on' || nl[k] === K.LAYER_DEFAULTS[k]), 'a new layer\'s settings match the defaults links and scene saves leave out (so old links load with no mask)');
  ok(nl.mask === 0 && JSON.stringify(K.layerProps(Object.assign(nl, {mask: 4, mX: .3}))).includes('"mask":4'), 'layers start unmasked, and a mask is kept when a scene is saved');
  const md = K.LAYER_DEFS.find(d => d[0] === 'mask');
  ok(md[1] === 'Mask: none · top · bottom · band · oval · panel' && md[6] === 'int' && md[3] === 5, 'mask kinds: none, top, bottom, band, oval, panel');
  ok(!K.MASK_DETAIL.some(id => K.maskUses(0, id)) && K.maskUses(1, 'mPos') && !K.maskUses(1, 'mSize') && !K.maskUses(2, 'mX') && K.maskUses(3, 'mSize') && !K.maskUses(3, 'mX') && ['mPos', 'mX', 'mSize', 'mSoft', 'mInv'].every(id => K.maskUses(4, id)) && !K.maskUses(4, 'mW') && K.MASK_DETAIL.every(id => K.maskUses(5, id)) && !K.maskUses(3, 'mW'), 'the panel shows only the mask settings the chosen kind uses (only a panel has a width)');
  const ls = fnSource('buildLayersSection');
  ok(/MASK_DETAIL\.includes\(d\[0\]\) && !maskUses\(Math\.round\(\+L\.mask \|\| 0\), d\[0\]\)\) continue;/.test(ls) && /d\[0\] === 'mask' \? \(\)=>\{ buildPanel\(\); saveHashSoon\(\); \}/.test(ls), 'changing the mask kind redraws the panel with its settings');
  // the compositor
  const comp = script.slice(script.indexOf('const COMP_FS'), script.indexOf('let compProg'));
  ok(/float layerMask\(\)\{/.test(comp) && /float a = inFrame\*inside\*m\*la, mk = layerMask\(\);/.test(comp) && /a \*= mk;/.test(comp), 'the compositor multiplies the layer by its mask, for every blend mode');
  ok(/k = mix\(1\., uBlend == 10 \? k : 1\. - k, mk\);/.test(comp), 'stencils and knockouts leave the stack alone outside their mask (transparent exports too)');
  ok(/float s = max\(uMSoft\*\.5, 3\.\/uRes\.y\)/.test(comp), 'a hard mask edge is still anti-aliased');
  const cl = fnSource('compositeLayer');
  ok(/uniform1i\(loc\.uMask, Math\.round\(\+L\.mask \|\| 0\)\)/.test(cl) && /'uMask','uMPos','uMX','uMSize','uMW','uMSoft','uMInv'/.test(fnSource('getCompositor')) && /gl\.uniform1f\(loc\.uMW, L\.mW === undefined \? 1 : \+L\.mW\)/.test(cl), 'each layer hands the compositor its mask');
  // a model of the mask, as the shader computes it (no softness)
  const mask = (kind, x, y, P) => { if (!kind) return 1; let d; if (kind === 1) d = P.pos - y; else if (kind === 2) d = y - P.pos; else if (kind === 3) d = Math.abs(y - P.pos) - P.size * .5; else d = Math.hypot((x - P.x) / .78, y - P.pos) - P.size; const m = d < 0 ? 1 : 0; return P.inv ? 1 - m : m; };
  const P = {pos: .2, x: .5, size: .4, inv: 0};
  ok(mask(1, 0, .5, P) === 1 && mask(1, 0, 0, P) === 0 && mask(2, 0, 0, P) === 1 && mask(2, 0, .5, P) === 0, 'top keeps what is above the edge, bottom what is below');
  ok(mask(3, 0, .3, P) === 1 && mask(3, 0, .5, P) === 0 && mask(4, .5, .2, P) === 1 && mask(4, -.5, .2, P) === 0 && mask(4, .5, .2, Object.assign({}, P, {inv: 1})) === 0, 'a band keeps a strip round its centre, an oval a window, and invert swaps inside and out');
  ok(/if\(uMask == 1\) d = uMPos - p\.y;/.test(comp) && /else if\(uMask == 2\) d = p\.y - uMPos;/.test(comp) && /else if\(uMask == 3\) d = abs\(p\.y - uMPos\) - uMSize\*\.5;/.test(comp) && /else if\(uMask == 4\) d = length\(\(p - vec2\(uMX, uMPos\)\)\/vec2\(\.78, 1\.\)\) - uMSize;/.test(comp), 'the shader computes the same mask as the model');
  ok(/else \{ vec2 q = gl_FragCoord\.xy\/uRes\*2\. - 1\.; d = max\(abs\(q\.x - uMX\) - uMW\*\.5, abs\(q\.y - uMPos\) - uMSize\*\.5\); \}/.test(comp) && /if\(uMask == 5\) d -= s;/.test(comp),
    'a panel is a rectangle in shares of the frame, its soft edge outside it');
  // panels that meet: both are whole at the shared edge, so the later one covers the earlier with no seam
  const panelM = (qx, cx, w, s) => { let d = Math.abs(qx - cx) - w/2; d -= s; const e = Math.min(1, Math.max(0, (d + s)/(2*s))); return 1 - e*e*(3 - 2*e); };
  ok(panelM(0, -.5, 1, .01) === 1 && panelM(0, .5, 1, .01) === 1 && panelM(.03, -.5, 1, .01) === 0, 'two panels meeting at x = 0 are both whole at the seam, and fade out just past it');
  ok(/\+b\.key > 0 \|\| \+b\.mask > 0\)/.test(fnSource('alphaExport')), 'a masked bottom layer makes transparent PNG frames (see-through outside its mask)');
}

section('panel layouts');
{
  const c = {console, Math, I: 'int', B: 'bool'};
  vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const PANEL_LAYOUTS'), script.indexOf('function applyPanels')) + fnSource('applyPanels') + fnSource('newLayer') + `
    var LAYERS = [], ACTIVE = 0, S = {aspect: 1.7778}, BOTTOM = {blend: 0, key: 0}, calls = [];
    const isFx = v => v.startsWith('fx'), bankList = v => [0, 1, 2, 3, 4, 5].map(i => ({name: v + i})), stateFromEntry = (e, p) => ({scene: e.name.slice(0, -1), bank: p}), motionFromSet = () => ({on: false});
    function setLayers(L, a){ LAYERS = L; ACTIVE = a; calls.push(a); }
    globalThis.P = {PANEL_LAYOUTS, PANEL_GAPS, panelProps, applyPanels, newLayer, get LAYERS(){ return LAYERS; }, set LAYERS(v){ LAYERS = v; }, set ACTIVE(v){ ACTIVE = v; }, set S(v){ S = v; }, calls};`, c);
  const P = c.P, L = P.PANEL_LAYOUTS;
  ok(L.map(l => l[0]).join() === 'Side by side,Stacked,Big left, two right,Big top, two below,Three columns,Three rows,Grid of four', 'seven layouts, including a big panel with two beside it');
  // every layout tiles the whole frame: the areas add up to it and no two panels overlap
  const area = r => (r[2] - r[0])*(r[3] - r[1]), overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))*Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  ok(L.every(([, rs]) => Math.abs(rs.reduce((t, r) => t + area(r), 0) - 1) < 1e-9 && rs.every((a, i) => rs.every((b, j) => i === j || overlap(a, b) < 1e-12)) && rs.every(r => r.every(v => v >= 0 && v <= 1))), 'every layout tiles the frame exactly');
  const pp = P.panelProps([2/3, .5, 1, 1], 0, 1.7778);
  ok(pp.mask === 5 && Math.abs(pp.mX - 2/3) < 1e-4 && pp.mPos === .5 && Math.abs(pp.mW - 2/3) < 1e-4 && pp.mSize === 1 && pp.mSoft === 0 && pp.x === pp.mX && pp.y === pp.mPos, 'a panel\'s mask and its layer sit on the panel\'s centre, in frame units');
  ok(L.every(([, rs]) => rs.every(r => { const q = P.panelProps(r, 0, 1); return 2*q.scale >= q.mW - 1e-9 && 2*q.scale >= q.mSize - 1e-9 && (2*q.scale - q.mW < 1e-3 || 2*q.scale - q.mSize < 1e-3); })), 'each layer is scaled to just cover its panel (cropped, never letterboxed)');
  const g0 = P.panelProps([0, 0, .5, 1], .04, 2), g1 = P.panelProps([.5, 0, 1, 1], .04, 2);
  ok(Math.abs((g0.mX - g0.mW/2) + 1) < 1e-4 && Math.abs((g1.mX + g1.mW/2) - 1) < 1e-4 && Math.abs((g1.mX - g1.mW/2) - (g0.mX + g0.mW/2) - .04*2/2) < 1e-4 && g0.mSize === 2, 'a gap insets only the edges panels share (the outer edges stay on the frame), sized to the frame height');
  // laying out: missing layers come from the selected layer, on its next presets; Off restores the whole frame
  P.LAYERS = [P.newLayer({scene: 'gradBlend', bank: 4})]; P.ACTIVE = 0;
  P.applyPanels(2, 0);
  let ls = P.LAYERS;
  ok(ls.length === 3 && ls.every(l => l.mask === 5 && l.blend === 0 && l.key === 0) && ls.map(l => l.st.bank).join() === '4,5,0' && ls.every(l => l.st.scene === 'gradBlend'), 'Big left, two right: two layers added from the selected one, on its next presets, all three held to their panels');
  ok(ls[0].mW > ls[1].mW && ls[1].mPos > 0 && ls[2].mPos < 0, 'the first (bottom) layer takes the big panel, the next two the top and bottom right');
  P.applyPanels(0, 0);
  ok(P.LAYERS.length === 3 && P.LAYERS[2].mask === 5 && P.LAYERS[0].mW === 1, 'a layout with fewer panels than layers re-frames the first ones and leaves the rest');
  P.applyPanels(-1, 0);
  ok(P.LAYERS.every(l => l.mask === 0 && l.x === 0 && l.y === 0 && l.scale === 1), 'Off puts every panel layer back on the whole frame');
  P.LAYERS = [P.newLayer({scene: 'shape', bank: 0}), P.newLayer({scene: 'fxWire', bank: 2})]; P.ACTIVE = 1;
  P.applyPanels(6, 0);
  ok(P.LAYERS.length === 4 && P.LAYERS.slice(2).every(l => l.st.scene === 'shape'), 'with an effect selected, new panels come from the first visualizer instead');
  const ui = fnSource('buildLayersSection');
  ok(/<select id="lyPanels"/.test(ui) && /PANEL_LAYOUTS\.map/.test(ui) && /<select id="lyGap"/.test(ui) && /applyPanels\(\+e\.target\.value, PANEL_GAPS\[PANEL_GAP\]\[1\]\)/.test(ui) && /value="-1">Off/.test(ui), 'the Layers tab has a Panels menu (with a gap) that lays the layers out, and Off once there are panels');
  // the Blend panels starter: Big left, two right, three different Gradient blends bursts
  const bp = R.SCENE_DEFS.find(s => s.name === 'Blend panels');
  const rs = L.find(l => l[0] === 'Big left, two right')[1].map(r => P.panelProps(r, 0, 1.7778));
  ok(bp && bp.aspect === 1.7778 && bp.layers.length === 3 && bp.layers.every(l => l.vis === 'gradBlend' && l.mask === 5 && l.mSoft === 0), 'Blend panels: three Gradient blends layers in panels, 16:9');
  ok(bp.layers.every((l, i) => ['mX', 'mPos', 'mW', 'mSize'].every(k => Math.abs(l[k] - rs[i][k]) < 1e-3)) && bp.layers.slice(1).every((l, i) => Math.abs(l.scale - rs[i + 1].scale) < 1e-3), 'its panels are the Big left, two right layout');
  const b0 = bp.layers[0];
  ok(b0.x - b0.scale <= b0.mX - b0.mW/2 && b0.x + b0.scale >= b0.mX + b0.mW/2 && b0.scale >= b0.mSize/2, 'the big burst, centred on its panel\'s left edge, still covers the panel');
  ok(new Set(bp.layers.map(l => l.pal.join())).size === 3 && new Set(bp.layers.map(l => l.bg.c0)).size === 3 && bp.layers.every(l => R.BANKS.gradBlend[l.preset].p.path === 6) && bp.layers[1].p.strokes === 3 && bp.layers[1].p.taper > .5, 'each panel has its own colours and ground; the top right is a diamond of tapered droplets');
}

section('mask starters');
{
  const masked = R.SCENE_DEFS.filter(s => s.layers.some(l => l.mask > 0));
  ok(['Split horizon', 'Porthole'].every(n => masked.some(s => s.name === n)), 'two starter scenes show layer masks off');
  const sh = R.SCENE_DEFS.find(s => s.name === 'Split horizon').layers;
  ok(sh[0].mask === undefined && sh.slice(1).map(l => l.mask).join() === '1,2,3' && sh.slice(1).every(l => R.isFx(l.vis)), 'Split horizon: three effects over one base, held to the top, the bottom and a band');
  ok(sh[1].mPos > sh[2].mPos && sh[3].mSize > sh[1].mPos - sh[2].mPos, 'Split horizon: the band covers the seam between the top and bottom effects');
  const ph = R.SCENE_DEFS.find(s => s.name === 'Porthole').layers;
  ok(ph[1].mask === 4 && !ph[1].mInv && ph[2].mask === 4 && ph[2].mInv === 1 && ph[2].mPos === ph[1].mPos, 'Porthole: a scene in an oval window, edges on everything outside it');
  const look = (l) => (R.BANKS[l.vis][l.preset] || {}).name;
  ok([sh[1], sh[2], sh[3]].map(look).join() === 'Spider web,LED wall,Glitch slices' && look(ph[2]) === 'Neon edges', 'the mask starters use the intended looks (spider web above, LED wall below, glitch slices on the band; neon edges round the porthole)');
  const lp = fnSource('layerProps'), lfd = fnSource('layerFromDef');
  ok(/for\(const k of LAYER_KEYS\)/.test(lp) && /newLayer\(st, layerProps\(d\)\)/.test(lfd), 'a starter\'s mask settings reach its layers');
  ok(/\['Masks & splits', \['Split horizon', 'Porthole', 'Blend panels'\]\]/.test(script), 'the mask starters have their own group');
}

section('sigil totem');
{
  const sc = R.SCENES.sigil, g = sc.glsl, prm = id => sc.params.find(q => q[0] === id);
  ok(prm('layout')[1] === 'Layout: emblem · pair · stack · star · totem' && prm('layout')[3] === 4, 'Sigil bloom: a fifth layout, Totem (a mode button)');
  ok(prm('tierGap') && prm('taper') && prm('roles') && prm('roles')[6] === 'bool' && /totem tiers/.test(prm('copies')[1]), 'totem settings: tier count (Copies), spacing, taper and tier roles');
  ok(/if\(lay == 4\.\)\{ d = totem\(p, n\); aa = px\*sz\/tU; \}/.test(g), 'the totem draws in its own units and smooths its edges over one pixel of them');
  ok(/float gAng = 0\., gLen = 1\.;/.test(g) && /u_bladeAngle \+ gAng \+/.test(g) && /u_bladeLen\*gLen\*/.test(g) && /sLine = sl; gS = 0\.; gAng = 0\.; gLen = 1\.;/.test(g), 'tier roles only bend and lengthen blades in a totem (other layouts are untouched)');
  ok(/gS = fi \+ 1\.;/.test(g) && /gAng = r \? \(fi < \.5 \? \.5 : fi > n - 1\.5 \? -\.6 : 0\.\) : 0\.;/.test(g), 'each tier is its own variant; with roles the top tier\'s blades sweep up into wings and the base\'s droop into roots');
  ok(/float sp = length\(m - vec2\(0\., clamp\(m\.y, yB, yT\)\)\)/.test(g) && /return smin\(d, sp, \.02\);/.test(g), 'one spine runs through every tier, from the top tier\'s spine tip to the base\'s');
  const glslFn = name => { const i = g.indexOf('float ' + name + '('), j = g.indexOf('{', i); let k = j, dep = 0; do { if (g[k] === '{') dep++; else if (g[k] === '}') dep--; k++; } while (dep); return g.slice(i, k); };
  ok(!/\bT\b|uPhase|uTime/.test(glslFn('totem')) && !/\bT\b|uPhase|uTime/.test(glslFn('tierD')) && !/\bT\b/.test(glslFn('tierW')), 'the totem layout itself is still; sway, evolve and bloom keep their whole cycles per loop');
  // a model of the layout, as the shader computes it
  ok(/float tierW\(float fi, float n\)\{ return exp\(u_taper\*\(\(n > 1\. \? fi\/\(n - 1\.\) : \.5\) - \.5\)\*1\.6\); \}/.test(g)
    && /float H = \.8\*u_spineLen \+ \.35, gp = u_tierGap\*H, E = \(tierW\(0\., n\) \+ tierW\(n - 1\., n\)\)\*H;/.test(g)
    && /E \+= \(tierW\(fi, n\) \+ tierW\(fi \+ 1\., n\)\)\*gp;/.test(g) && /tU = 2\.\*u_size\/E;/.test(g)
    && /float c = E\*\.5 - tierW\(0\., n\)\*H/.test(g) && /if\(fi > 0\.\) c -= \(tierW\(fi - 1\., n\) \+ w\)\*gp;/.test(g), 'the shader lays the tiers out as the model does');
  const layout = (n, taper, gap, size, spineLen) => {
    const W = i => Math.exp(taper * ((n > 1 ? i / (n - 1) : .5) - .5) * 1.6), H = .8 * spineLen + .35, gp = gap * H;
    let E = (W(0) + W(n - 1)) * H; for (let i = 0; i < n - 1; i++) E += (W(i) + W(i + 1)) * gp;
    const tU = 2 * size / E, tiers = []; let c = E * .5 - W(0) * H;
    for (let i = 0; i < n; i++) { if (i > 0) c -= (W(i - 1) + W(i)) * gp; tiers.push({c: c * tU, w: W(i), h: W(i) * H * tU}); }
    return tiers;
  };
  let fits = true, grows = true, overlaps = true, gapsOpen = true;
  for (let k = 0; k < 300; k++) {
    const n = 2 + (k % 7), taper = Math.random() * 2 - 1, gap = .6 + Math.random(), size = .2 + Math.random() * 1.4, sl = Math.random() * 1.2;
    const t = layout(n, taper, gap, size, sl), top = t[0].c + t[0].h, bot = t[n - 1].c - t[n - 1].h;
    if (Math.abs(top - size) > 1e-9 || Math.abs(bot + size) > 1e-9) fits = false;
    if (taper > .01 && !t.every((x, i) => !i || x.w > t[i - 1].w)) grows = false;
    const touch = t.slice(1).map((x, i) => (t[i].c - t[i].h) - (x.c + x.h));
    if (gap < .99 && !touch.every(v => v < 0)) overlaps = false;
    if (gap > 1.01 && !touch.every(v => v > 0)) gapsOpen = false;
  }
  ok(fits, 'the totem is centred and fills Size of the frame height, top tier to base, for any tier count, taper and spacing');
  ok(grows && overlaps && gapsOpen, 'a positive taper grows the tiers down the stack; spacing under 1 overlaps them, over 1 opens gaps');
  // the reach: no tier is drawn past it, so skipping far tiers cuts nothing. For random settings, take the
  // worst blade (the end one, at full length with roles, widest serration, at the angle reaching furthest)
  const rx = g.match(/float reach = ([\s\S]*?);/)[1].replace(/u_(\w+)/g, 'P.$1').replace(/\babs\(/g, 'Math.abs(').replace(/\bmax\(/g, 'Math.max(');
  const reachOf = new Function('P', 'return ' + rx);
  let inside = true, worst = 0;
  for (let k = 0; k < 3000; k++) {
    const P = {spineLen: Math.random() * 1.2, spineW: Math.random() * .25, bladeLen: .1 + Math.random() * 1.3, bladeW: .01 + Math.random() * .29, bend: Math.random() * 2 - 1,
      barbs: Math.random(), blades: 1 + Math.floor(Math.random() * 16), blot: 0, splatter: 0, tendrils: 0, melt: 0, echo: 0, echoGap: .03};
    const L = P.spineLen, b = P.blades, y0 = L * (1 - .5 / b), len = P.bladeLen * 1.2, W = P.bladeW;
    let far = L + P.spineW * .4;   // the spine's tip
    for (let t = 0; t <= 1.0001; t += .01) {
      const prof = W * (Math.sin(Math.PI * Math.pow(t, .6)) + .3 * (1 - t)) * (1 + P.barbs * .85);
      far = Math.max(far, y0 + Math.hypot(t * len + P.spineW * .4, Math.abs(P.bend) * len * t * t + prof));
    }
    const R = reachOf(P);
    worst = Math.max(worst, far / R);
    if (far > R - .03) inside = false;
  }
  ok(inside, `a tier's spine and blades stay inside its reach (worst ${worst.toFixed(3)} of it)`);
  ok(1.45 * 1.1 * 1.04 + .048 <= 1.72 && .9 + .65 / .6 + .03 <= 2.05, 'droplets and tendril arcs stay inside the reach too');
  ok(/if\(abs\(P\.y - c\) < reach\*w\)\{ d = min\(d, tierD\(P, fi, n, c, w\)\); sl = min\(sl, sLine\); \}/.test(g), 'every tier within reach is drawn, so tiers merge where they overlap');
  // presets and motion
  const B = R.BANKS.sigil, by = n => B.find(e => e.name === n);
  ok(['White totem', 'Chrome totem', 'Tall totem'].every(n => by(n) && by(n).p.layout === 4), 'three totem presets');
  ok(by('White totem').bg.mode === 2 && by('White totem').pal.stops[0] === '#f4f4f0', 'White totem: white blades on a transparent background');
  ok(by('Chrome totem').p.shade === 1 && by('Tall totem').p.copies === 3 && by('Tall totem').p.shade === 2, 'Chrome totem is chrome; Tall totem has three stippled tiers for 9:16');
  ok(['Black sigil', 'Acid lime', 'Mirror pair'].every(n => B.findIndex(e => e.name === n) === ['Black sigil', 'Acid lime', null, 'Mirror pair'].indexOf(n)), 'the presets that stayed keep their places, so links to them still load');
  const mo = R.MOTION_DEFS.sigil.join('\n');
  ok(/Totem breathe \| p\.tierGap sin 1/.test(mo) && /Taper sway \| p\.taper sin 1/.test(mo), 'motion sets breathe the tier spacing and sway the taper, whole cycles per loop');
}

section('glyph chips');
{
  const sc = R.SCENES.glyphs, g = sc.glsl, prm = id => sc.params.find(q => q[0] === id);
  ok(prm('panelShape')[1] === 'Panels: rectangles · crosses · arches · a full wall · chips' && prm('panelShape')[3] === 4, 'Collage glyphs: a chips panel kind (a mode button)');
  ok(prm('placement')[1] === 'Placement: scattered · spine' && prm('placement')[6] === 'int' && sc.groups.placement === 'Layout', 'panels are scattered or placed down a spine');
  ok(prm('panels')[3] === 12 && /for\(int i = 0; i < 12; i\+\+\)\{\s*float fi = float\(i\); if\(fi >= NP\) break;\s*vec3 h = hash33\(vec3\(fi, 3\.1, 7\.7\)\);/.test(g), 'up to twelve panels (a spine needs more than the old eight)');
  // the chip, in pixels: corners clear, pins every other pixel, traces 0–3 pixels, an inked die edge and a cell grid
  ok(/float TP = 5\., ex = min\(g\.x, G\.x - 1\. - g\.x\), ey = min\(g\.y, G\.y - 1\. - g\.y\);/.test(g) && /if\(ex < TP && ey < TP\) continue;/.test(g), 'a chip keeps a 5-pixel ring for pins and traces, with clear corners');
  ok(/float kc = abs\(k - \(span - 1\.\)\*\.5\);/.test(g) && /if\(mod\(floor\(kc\), 2\.\) < \.5 \|\| kc > \(span - 1\.\)\*\.5 - 1\.\) continue;/.test(g) && /float tl = floor\(hash13\(vec3\(floor\(kc\) \+ side\*97\., fi, pst \+ 5\.\)\)\*4\.\);/.test(g), 'pins every other pixel along each edge, counted from its centre; each pin\'s trace is 0 to 3 pixels, re-rolled each redraw');
  ok(/float side = lr \? step\(span\*\.5, k\) : 2\. \+ step\(G\.y\*\.5, g\.y\);/.test(g) && /ig\.x = min\(ig\.x, DG\.x - 3\. - ig\.x\);/.test(g), 'left and right pins share their traces and the cell grid is mirrored, so a lone centre chip is symmetric too');
  ok(/vec3 die = pal\(off \+ u_panelPos \+ hash13\(vec3\(fi, pst, 41\.\)\)\*\.5\*u_colSpan\)\*\.45;/.test(g) && /vec3 hc = hash33\(vec3\(cl \+ fi\*17\., pst \+ 23\.\)\);/.test(g), 'the die colour and its lit cells change with each redraw (a whole number per loop)');
  // a model of one chip: count pins on a 30×24-pixel chip and check the ring and die
  const chipPix = (gx, gy, Gx, Gy) => { const TP = 5, ex = Math.min(gx, Gx - 1 - gx), ey = Math.min(gy, Gy - 1 - gy);
    if (ex < TP || ey < TP) { if (ex < TP && ey < TP) return 'clear'; const lr = ex < TP, k = (lr ? gy : gx) - TP, span = (lr ? Gy : Gx) - 2 * TP, dd = TP - 1 - (lr ? ex : ey);
      const kc = Math.abs(k - (span - 1) / 2); if (Math.floor(kc) % 2 < .5 || kc > (span - 1) / 2 - 1) return 'clear'; return dd < 2 ? 'pin' : 'trace'; }
    const dx = gx - TP, dy = gy - TP, Dx = Gx - 2 * TP, Dy = Gy - 2 * TP; return dx < 1 || dy < 1 || dx > Dx - 2 || dy > Dy - 2 ? 'edge' : 'die'; };
  let pins = 0, cornerClear = true, edgeRing = true;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 30; x++) { const t = chipPix(x, y, 30, 24); if (t === 'pin') pins++;
    if (Math.min(x, 29 - x) < 5 && Math.min(y, 23 - y) < 5 && t !== 'clear') cornerClear = false;
    if ((x === 5 || x === 24) && y >= 5 && y <= 18 && t !== 'edge') edgeRing = false; }
  ok(pins === 2 * 2 * (8 + 6) && cornerClear && edgeRing, `a 30×24 chip: pins down every edge (${pins}), clear corners, an inked edge round the die`);
  const mirrored = [...Array(30).keys()].every(x => [...Array(24).keys()].every(y => chipPix(x, y, 30, 24) === chipPix(29 - x, y, 30, 24)));
  ok(mirrored, 'a chip\'s layout is symmetric, so a lone centre chip is a mirror image of itself');
  let doubled = false;
  for (const [Gx, Gy] of [[30, 24], [31, 24], [26, 33], [18, 17]]) { const row = [...Array(Gx).keys()].map(x => chipPix(x, 4, Gx, Gy)), col = [...Array(Gy).keys()].map(y => chipPix(4, y, Gx, Gy));
    for (const line of [row, col]) for (let i = 1; i < line.length; i++) if (line[i] === 'pin' && line[i - 1] === 'pin') doubled = true; }
  ok(!doubled, 'pins stay one pixel apart on even and odd edge lengths (no doubled pin in the middle)');
  // the spine: rows of a centre panel and a mirrored pair, smaller toward the ends
  ok(/float r = floor\(fi\*\.5\), yr = rows > 1\. \? 1\. - 2\.\*\(r \+ \.5\)\/rows : 0\.;/.test(g) && /vec2 hc = u_panelSize\*\(1\. - \.45\*abs\(yr\)\)\*vec2\(\.6, \.5\);/.test(g), 'spine rows run top to bottom, sized down toward the ends');
  ok(/else \{ hs = hc\*\.6; c\.x = hc\.x \+ hs\.x \+ \.03; q = vec2\(abs\(p\.x\), p\.y\) - c; \}/.test(g) && /c = vec2\(0\., yr\*\.84 \+ glJit\(vec3\(fi, 1\., 2\.\), bst\)\.y\*\.02\);/.test(g), 'odd panels are mirrored pairs beside the centre one, and the boil only moves them up and down (they stay mirrored)');
  const spine = (NP, size) => { const rows = Math.ceil(NP / 2), out = []; for (let i = 0; i < NP; i++) { const r = Math.floor(i / 2), yr = rows > 1 ? 1 - 2 * (r + .5) / rows : 0, hc = [size * (1 - .45 * Math.abs(yr)) * .6, size * (1 - .45 * Math.abs(yr)) * .5];
    out.push(i % 2 ? {x: hc[0] + hc[0] * .6 + .03, y: yr * .84, hx: hc[0] * .6, hy: hc[1] * .6} : {x: 0, y: yr * .84, hx: hc[0], hy: hc[1]}); } return out; };
  const sp = spine(9, .36), centre = sp.filter((_, i) => i % 2 === 0);
  ok(centre.length === 5 && centre.every((c, i) => !i || c.y < centre[i - 1].y) && centre[2].hy > centre[0].hy && centre[2].hy > centre[4].hy && sp.every(c => Math.abs(c.y) + c.hy <= 1), 'Chip spine: five rows top to bottom, the middle largest, all inside the frame');
  ok(sp.filter((_, i) => i % 2).every((s, j) => s.x - s.hx > centre[j].hx), 'side pairs sit clear of the centre panel');
  ok(/float gc = max\(1\., floor\(sqrt\(NP\*asp\) \+ \.5\)\), gr = ceil\(NP\/gc\);/.test(g), 'scattered chips sit on a jittered grid across the frame');
  ok(/chip > \.5 \? vec2\(\.55 \+ \.45\*h\.z, \.55 \+ \.45\*fract\(h\.z\*7\.31\)\)\*u_panelSize\*\.7/.test(g), 'scattered chips are squarish');
  // presets and motion
  const B = R.BANKS.glyphs, by = n => B.find(e => e.name === n);
  ok(by('Chip spine') && by('Chip spine').p.panelShape === 4 && by('Chip spine').p.placement === 1 && by('Chip spine').bg.mode === 2, 'Chip spine: chips down a spine on a transparent background (for stacking under a totem)');
  ok(by('Chip wall') && by('Chip wall').p.panelShape === 4 && by('Chip wall').p.panels === 12 && !by('Chip wall').p.placement, 'Chip wall: twelve scattered chips');
  ok(['Collage scatter', 'Eyeball swarm', 'Circuit wall', 'Sunburst'].every((n, i) => B[i].name === n), 'the presets the starters use keep their places');
  const mo = R.MOTION_DEFS.glyphs.join('\n');
  ok(/Spine breathe \| p\.panelSize sin 1/.test(mo) && /Die colour sweep \| p\.panelPos ramp 1 1/.test(mo), 'motion sets breathe the panels and sweep the die colours round the palette, whole cycles per loop');
}

section('altar totem');
{
  const st = R.SCENE_DEFS.find(s => s.name === 'Altar totem'), L = st && st.layers, look = l => (R.BANKS[l.vis][l.preset] || {}).name;
  ok(L && L.map(l => l.vis).join() === 'gradField,fxWire,texture,glyphs,sigil,fxRgb,fxBoil,texture', 'Altar totem stacks the totem kit, back to front (the chip spine and totem are already mirrored, so no kaleidoscope)');
  ok(L.map(look).join() === 'Soft sweep,Hex hairlines,Halftone print,Chip spine,White totem,Glitch slices,Bottom smears,CRT', 'each layer uses the intended look');
  // the ground: linear up the frame from 0 at the bottom edge to just under 1 at the top, two hard stops, so two flat halves
  ok(L[0].p.shape === 0 && L[0].p.angle === 1.571 && L[0].p.cy === -1 && L[0].p.scale < 1 && !L[0].p.mirror && !L[0].p.bands && L[0].p.flow === 0 && L[0].g.stopSoft === 0 && L[0].pal.length === 2, 'a still, two-tone ground: two hard palette stops over one sweep from the bottom edge to the top');
  const lfd = fnSource('layerFromDef');
  ok(/if\(d\.g\) Object\.assign\(st\.g, d\.g\);/.test(lfd) && /if\(d\.pal\) st\.pal = Object\.assign\(\{\}, st\.pal, \{mode:1, stops:d\.pal\.slice\(\)\}\);/.test(lfd), 'a starter layer can set its own globals and palette');
  ok(L[1].mask === 1 && L[2].mask === 2 && L[1].mPos > L[2].mPos && L.slice(3).every(l => !l.mask), 'the bulging grid is masked to the top and the halftone to the bottom; everything else covers the frame');
  ok(R.BANKS.glyphs[L[3].preset].bg.mode === 2 && R.BANKS.sigil[L[4].preset].bg.mode === 2, 'the chip spine and the totem are drawn on transparent grounds, so they stack');
  ok(R.SCENES.sigil && R.BANKS.sigil[L[4].preset].p.layout === 4 && R.BANKS.glyphs[L[3].preset].p.placement === 1, 'the totem sits over the chip spine');
}

section('portal');
{
  const sc = R.SCENES.portal, g = sc.glsl;
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so the doorway shows what is beneath');
  for (const id of ['arches', 'archShape', 'shapeK', 'archW', 'spring', 'base', 'depth', 'vanish', 'column', 'capital', 'stairs', 'panels', 'border', 'inlay', 'checker', 'scroll', 'floor', 'shade', 'breathe', 'lineW', 'echo', 'framePos', 'inlayPos', 'panelPos', 'linePos']) ok(sc.params.some(d => d[0] === id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // symmetric: everything is drawn from q = (|x|, y); the raw p.x is never read again
  const body = g.slice(g.indexOf('vec3 image(vec2 p)'));
  ok(/vec2 q = vec2\(abs\(p\.x\), p\.y\);/.test(body) && (body.match(/p\.x/g) || []).length === 2 && /vec2 k = vec2\(p\.x, p\.y - \.5\*\(FT/.test(body), 'everything but the glyph over the arch is drawn from (|x|, y), so the frame is mirrored left to right');
  // seamless: checkers scroll whole pairs of squares; breathing and colour flow are whole cycles
  ok(/floor\(\(q\.y - uPhase\*2\.\*floor\(u_scroll \+ \.5\)\*cs\)\/cs\)/.test(g) && /float br = sin\(T\*floor\(u_breatheCycles \+ \.5\)\);/.test(g) && /uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)/.test(g), 'checkers scroll whole pairs of squares per loop; breathing and colour flow run whole cycles');
  const chk = (x, y, cs, n, ph) => ((Math.floor(x / cs + .5) + Math.floor((y - ph * 2 * n * cs) / cs)) % 2 + 2) % 2;
  let same = true; for (let i = 0; i < 400; i++) { const x = Math.random(), y = Math.random() * 2 - 1, n = 1 + (i % 5); if (chk(x, y, .025, n, 0) !== chk(x, y, .025, n, 1)) same = false; }
  ok(same, 'at the loop point every checker square is back where it started');
  ok(chk(.0124, .3, .025, 1, 0) === chk(0, .3, .025, 1, 0) && chk(.0126, .3, .025, 1, 0) !== chk(0, .3, .025, 1, 0), 'the centre square straddles the centre line (half each side), so the mirrored checkers have no double-width column');
  // a model of the arch opening, as the shader computes it
  const box = (qx, qy, cx, cy, hx, hy) => { const dx = Math.abs(qx - cx) - hx, dy = Math.abs(qy - cy) - hy; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0); };
  const arch = (sh, k, qx, qy, w, yb, ys) => {
    let top;
    if (sh === 0) top = Math.hypot(qx, qy - ys) - w;
    else if (sh === 1) { const R = w * (1.1 + 1.9 * k); top = Math.hypot(qx - (w - R), qy - ys) - R; }
    else { const R = w * (1.05 + .35 * k); top = Math.hypot(qx, qy - (ys + Math.sqrt(R * R - w * w))) - R; }
    return Math.min(box(qx, qy, 0, .5 * (yb + ys), w, .5 * (ys - yb)), Math.max(top, yb - qy));
  };
  const src = fnSrc => g.slice(g.indexOf(fnSrc), g.indexOf('\n}', g.indexOf(fnSrc)));
  const ga = src('float ptArchD(');
  ok(/top = length\(q - vec2\(0\., ys\)\) - w;/.test(ga) && /float R = w\*\(1\.1 \+ 1\.9\*u_shapeK\); top = length\(q - vec2\(w - R, ys\)\) - R;/.test(ga) && /float R = w\*\(1\.05 \+ \.35\*u_shapeK\); top = length\(q - vec2\(0\., ys \+ sqrt\(R\*R - w\*w\)\)\) - R;/.test(ga)
    && /return min\(ptBox\(q, vec2\(0\., \.5\*\(yb \+ ys\)\), vec2\(w, \.5\*\(ys - yb\)\)\), max\(top, yb - q\.y\)\);/.test(ga), 'the shader builds the arch as the model does: jambs, then a round, pointed or horseshoe top');
  const apex = (sh, k, w, ys) => sh === 0 ? ys + w : sh === 1 ? (R => ys + Math.sqrt(R * R - (R - w) * (R - w)))(w * (1.1 + 1.9 * k)) : (R => ys + Math.sqrt(R * R - w * w) + R)(w * (1.05 + .35 * k));
  let okShape = true, seam = true;
  for (const sh of [0, 1, 2]) for (const k of [0, .5, 1]) {
    const w = .3, yb = -1, ys = .05, a = apex(sh, k, w, ys);
    if (!(Math.abs(arch(sh, k, w, ys - .2, w, yb, ys)) < 1e-9 && Math.abs(arch(sh, k, 0, a, w, yb, ys)) < 1e-9 && arch(sh, k, 0, a + .01, w, yb, ys) > 0 && arch(sh, k, w + .01, -.5, w, yb, ys) > 0)) okShape = false;
    for (let x = 0; x < w * .9; x += .01) if (arch(sh, k, x, ys, w, yb, ys) > -.02) seam = false;   // no false edge where the jambs meet the top
  }
  ok(okShape, 'each arch has its jambs at ±w and its apex where the geometry puts it (round, pointed, horseshoe)');
  ok(seam, 'inside the arch the distance stays well below zero across the spring line, so no outline is drawn where the jambs meet the top');
  // nesting: each arch is the first scaled toward the vanishing point; when that point is inside the
  // opening and the arch is star-shaped from it, every smaller arch lies wholly inside the one before
  // (outlines never cross). A horseshoe's bulge overhangs its jambs, so from a vanishing point more than
  // w²/h below the spring line (h = the circle centre's height above it) the next arch pokes out slightly
  // near the spring; the shader stops at each arch's outline, so that overhang is never drawn.
  // Seeded so the sample is the same every run.
  let nest = true, tries = 0, seed = 0x9e3779b9;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 300; i++) {
    const sh = i % 3, k = rnd(), w = .2 + rnd() * .3, yb = -1.05, ys = -.3 + rnd() * .5, s = .6 + rnd() * .33, vy = -.5 + rnd() * .7;
    if (arch(sh, k, 0, vy, w, yb, ys) > -.02) continue;
    if (sh === 2) { const R = w * (1.05 + .35 * k); if (ys - vy > w * w / Math.sqrt(R * R - w * w)) continue; }
    tries++;
    for (let t = 0; t < 60; t++) {   // points on arch 1's outline must be inside arch 0
      const ang = t / 60 * Math.PI, R0 = 2;
      let lo = 0, hi = R0; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2, qx = Math.abs(Math.cos(ang - Math.PI / 2 + Math.PI / 2) * m), qy = vy + Math.sin(ang) * m * (t % 2 ? 1 : -1);
        if (arch(sh, k, qx / s, vy + (qy - vy) / s, w, yb, ys) * s < 0) lo = m; else hi = m; }
      const m = lo, qx = Math.abs(Math.cos(ang) * m), qy = vy + Math.sin(ang) * m * (t % 2 ? 1 : -1);
      if (arch(sh, k, qx, qy, w, yb, ys) > 1e-6) { nest = false; break; }
    }
  }
  ok(nest && tries > 100, `every smaller arch lies inside the one before when the vanishing point is in the doorway and sees the whole outline (${tries} seeded arches, all three shapes)`);
  ok(/float dj = j == 0 \? d0 : ptArchD\(V \+ \(q - V\)\/sj, W, yb, ys\)\*sj;/.test(g), 'arch j is the first scaled by depth^j about the vanishing point (distances scaled back)');
  ok(/if\(fj > NA - 1\.5\) col = bgOver\(col, bg, cov\);/.test(g), 'the innermost opening is the background, so it is transparent on a clear ground');
  ok(/if\(dj > u_lineW \+ px\) break;/.test(g) && g.indexOf('if(dj > u_lineW + px) break;') > g.indexOf('if(u_column > 0.){'), 'a pixel outside an arch stops after that arch\'s columns (nothing deeper reaches it)');
  // reveals: the floor and the side wall's top run along rays to the vanishing point, so the floor edge
  // from this arch's foot meets the next arch's foot
  const fy = (x, wn, W, vy, yb) => vy + (yb - vy) * Math.max(x, wn) / W;
  ok([[.3, .8, .1, -1.05], [.25, .7, -.2, -.9]].every(([W, s, vy, yb]) => [1, 2, 3].every(j => { const sj = s ** j, sn = sj * s;
    return Math.abs(fy(W * sj, W * sn, W, vy, yb) - (vy + (yb - vy) * sj)) < 1e-12 && Math.abs(fy(W * sn, W * sn, W, vy, yb) - (vy + (yb - vy) * sn)) < 1e-12; })), 'each reveal\'s floor edge runs from this arch\'s foot to the next arch\'s threshold');
  ok(/float z = \(vy - yb\)\/max\(vy - q\.y, 1e-3\);/.test(g) && /ptCheck\(vec2\(q\.x\*z, \(vy - yb\)\*z\), cs\*2\., chkA, chkB\)/.test(g), 'the corridor floor is a perspective checker (depth 1 at the doorway)');
  // stairs: boxes from the frame out, each lower and wider, overlap into one staircase
  const FW = .64, asp = 1, NS = 5, top = .55, sw = (asp - FW) / NS, shh = (top + 1) / NS;
  const stairD = (x, y) => { const i0 = Math.min(Math.max(Math.floor((x - FW) / sw), 0), NS - 1); let d = 1e9;
    for (let k = -1; k <= 1; k++) { const i = i0 + k; if (i < 0 || i > NS - 1) continue; const x1 = i > NS - 1.5 ? asp + 1 : FW + (i + 1) * sw, ty = top - i * shh; d = Math.min(d, box(x, y, .5 * (FW + x1), .5 * (ty - 1.3), .5 * (x1 - FW), .5 * (ty + 1.3))); } return d; };
  let stOK = true;
  for (let i = 0; i < 2000; i++) { const x = FW + Math.random() * (asp - FW), y = Math.random() * 2 - 1, step = Math.floor((x - FW) / sw), inside = y < top - step * shh;
    const d = stairD(x, y); if (Math.abs(d) > 2e-3 && (d < 0) !== inside) stOK = false; }
  ok(stOK, 'the stairs step down away from the frame, one step per stretch');
  // the corner panel: three overlapping boxes make a stepped notch with no false edges inside
  const PW = .14, PH = .22, panD = (u, v) => Math.min(...[0, 1, 2].map(r => { const hx = .5 * PW * (3 - r) / 3, hy = .5 * PH * (r + 1) / 3; return box(u, v, hx, hy, hx, hy); }));
  let pOK = true;
  for (let i = 0; i < 3000; i++) { const u = Math.random() * PW, v = Math.random() * PH, inside = Math.floor(u / PW * 3) + Math.floor(v / PH * 3) < 3, d = panD(u, v);
    if (Math.abs(d) > 1e-3 && (d < 0) !== inside) pOK = false; }
  ok(pOK, 'corner panels are rectangles with a three-step notch cut from their inner corner');
  // presets
  ok(R.BANKS.portal.length === 18 && R.MOTION_DEFS.portal.length === 6, 'eighteen presets and six motion sets');
  const BK = R.BANKS.portal;
  ok([0, 1, 2].every(v => BK.some(p => p.p.archShape === v)), 'presets show round, pointed and horseshoe arches');
  ok(BK.some(p => p.bg.mode === 2 && p.p.floor === 0) && BK.some(p => p.p.floor === 1) && BK.some(p => p.p.shade < 0) && BK.some(p => p.p.echo > 0) && BK.some(p => p.p.lineTint > .5), 'presets show an open doorway on a clear ground, a checker corridor, haze, echo lines and neon outlines');
  // flat colours: with six stops, each part's palette position sits exactly on a stop (between stops the colour is a blend)
  const posKeys = ['framePos', 'inlayPos', 'inlay2Pos', 'panelPos', 'columnPos', 'stairPos', 'linePos'];
  ok(BK.slice(0, 6).every(p => p.pal.stops.length === 6 && posKeys.every(k => Math.abs(p.p[k] * 6 - Math.round(p.p[k] * 6)) < .003)), 'every preset\'s part colours sit on palette stops, so each part is one flat colour');
  const onStop = (v, n) => Math.abs(v * n - Math.round(v * n)) < .003;
  ok(BK.slice(6).every(p => ['framePos', 'inlayPos', 'inlay2Pos', 'lightPos', 'ringStep'].every(k => onStop(p.p[k], p.pal.stops.length))), 'so do the corridors\', and each gate steps on by whole stops');
}

section('lines room');
{
  const sc = R.SCENES.lines, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  for (const id of ['back', 'roomStretch', 'floorPat', 'wallPat', 'ceilPat', 'floorA', 'floorB', 'wallA', 'wallB', 'ceilA', 'ceilB', 'roomSteps', 'roomFog', 'roomEdges']) ok(P(id), `has a ${id} control`);
  for (const id of ['floorPat', 'wallPat', 'ceilPat']) ok(String(P(id)[1]).split(':')[1].split('·').map(s => s.trim()).join() === 'off,checkerboard,stripes,grid' && P(id)[6] === 'int', `${id}: off, checkerboard, stripes or grid`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => P(k)), 'every grouped control exists');
  const room = g.slice(g.indexOf('if(m > 5.5){'), g.indexOf('if(m < .5){'));
  ok(room.length > 0 && g.indexOf('fwidth') < g.indexOf('if(m > 5.5){') && !/fwidth/.test(room), 'the room uses the pixel width taken once before every branch');
  // a model of the shader's surface mapping
  const map = (x, y, o) => {
    const asp = o.asp, E = [Math.min(-asp - o.cx, -1e-3), Math.max(asp - o.cx, 1e-3), Math.min(-1 - o.cy, -1e-3), Math.max(1 - o.cy, 1e-3)];
    const qx = x - o.cx, qy = y - o.cy, tx = qx < 0 ? qx / E[0] : qx / E[1], ty = qy < 0 ? qy / E[2] : qy / E[3];
    let wl = tx > ty ? 1 : 0; const hOn = qy < 0 ? o.floorPat : o.ceilPat;
    if (o.wallPat < .5) wl = 0; else if (hOn < .5) wl = 1;
    const t = wl ? tx : ty, z = 1 / Math.max(t, 1e-4);
    return {open: t <= o.back, surf: wl ? 1 : qy < 0 ? 0 : 2, z, u: (wl ? qy : qx) * z, v: z / o.stretch};
  };
  ok(/vec4 E = vec4\(min\(-asp - u_cx, -1e-3\), max\(asp - u_cx, 1e-3\), min\(-1\. - u_cy, -1e-3\), max\(1\. - u_cy, 1e-3\)\);/.test(room) && /float tx = q\.x < 0\. \? q\.x\/E\.x : q\.x\/E\.y, ty = q\.y < 0\. \? q\.y\/E\.z : q\.y\/E\.w;/.test(room)
    && /if\(floor\(u_wallPat \+ \.5\) < \.5\) wl = 0\.; else if\(hOn < \.5\) wl = 1\.;/.test(room) && /float t = wl > \.5 \? tx : ty, z = 1\.\/max\(t, 1e-4\);/.test(room)
    && /float uu = \(wl > \.5 \? q\.y : q\.x\)\*z, vv = z\/u_roomStretch;/.test(room), 'the shader maps pixels to surfaces as the model does');
  const all = {asp: 1, cx: 0, cy: 0, back: .2, stretch: 1, floorPat: 1, wallPat: 1, ceilPat: 1};
  ok([[-.5, -1], [.9, -1], [-1, .3], [1, -.7], [.2, 1]].every(([x, y]) => Math.abs(map(x, y, all).z - 1) < 1e-9), 'the room meets the frame: depth 1 all round its edge');
  ok(map(0, -1, all).surf === 0 && map(1, 0, all).surf === 1 && map(-1, .1, all).surf === 1 && map(0, 1, all).surf === 2 && map(.05, .05, all).open, 'floor below, walls either side, ceiling above, the back left open');
  // depth rings line up across every surface: either side of a corner the depth agrees
  let rings = true;
  for (const o of [all, {...all, asp: .5625, cx: .1, cy: .25}, {...all, asp: 1.78, cx: -.4, cy: -.2}]) {
    const E = [-o.asp - o.cx, o.asp - o.cx, -1 - o.cy, 1 - o.cy];
    for (const [cx, cy] of [[E[0], E[2]], [E[1], E[2]], [E[0], E[3]], [E[1], E[3]]]) for (const f of [.3, .6, .95]) {
      const e = 1e-6, a = map(o.cx + cx * f * (1 + e), o.cy + cy * f * (1 - e), o), b = map(o.cx + cx * f * (1 - e), o.cy + cy * f * (1 + e), o);
      if (a.surf === b.surf || Math.abs(a.v - b.v) > 1e-4) rings = false;
    }
  }
  ok(rings, 'either side of each corner line the two surfaces agree on depth, so the checker rows meet round the room (any aspect, any vanishing point)');
  const floorOnly = {...all, cy: .2, wallPat: 0, ceilPat: 0};
  ok([[-1, -.9], [1, -.5], [.95, -.2]].every(([x, y]) => map(x, y, floorOnly).surf === 0) && map(.9, .6, floorOnly).surf === 2, 'with the walls off, the floor runs on sideways to the edges of the frame');
  ok(map(.2, -.9, {...all, floorPat: 0}).surf === 1, 'with the floor off, the walls run on down');
  // seamless scrolling toward the vanishing point: whole pairs of squares (checkers), whole periods (lines), optionally in steps
  ok(/float st = floor\(u_roomSteps \+ \.5\), ph = st > \.5 \? floor\(uPhase\*st\)\/st : uPhase, rs = ph\*floor\(u_scroll \+ \.5\);/.test(room) && /fract\(vec2\(g\.x, g\.y - 2\.\*rs\)\*\.5\)/.test(room) && /lnSet\(g\.y - rs, duty, rw, rk\)/.test(room), 'room patterns scroll toward the vanishing point by whole pairs of squares (or whole stripes) per loop, smoothly or in steps');
  const cell = (v, n, ph, st) => { const p = st ? Math.floor(ph * st) / st : ph; return ((Math.floor(v - 2 * p * n) % 2) + 2) % 2; };
  ok([[1, 0], [2, 8], [-3, 12]].every(([n, st]) => [.13, 2.71, 5.5].every(v => cell(v, n, 0, st) === cell(v, n, 1, st))), 'at the loop point the room\'s checkers are back where they started');
  ok(/float rk = px\*z\*\(1\. \+ \(z\/u_roomStretch \+ abs\(uu\)\)\/max\(a, \.05\)\)\/s;/.test(room) && /cv = mix\(\.5 - \.5\*sq\.x\*sq\.y, \.5, smoothstep\(\.35, \.8, rk\)\);/.test(room), 'tiles fade to their average as they shrink with depth (the footprint grows with depth)');
  ok(/col = mix\(col, paper, u_roomFog\*clamp\(\(1\. - t\)\/\(1\. - u_back\), 0\., 1\.\)\);/.test(room) && /vec3 col = paper;/.test(room), 'the back and any surface turned off show the paper (transparent on a clear ground), and depth fades toward it');
  // the flat checkerboard: a period is two squares, so whole pairs per loop (one square inverts it at the loop point)
  ok(/vec2 g = q\/s \+ vec2\(2\.\*sc, 0\.\);/.test(g), 'the flat checkerboard scrolls whole pairs of squares per loop');
  // presets
  const BK = R.BANKS.lines, rooms = BK.filter(p => p.p.mode === 6);
  ok(rooms.map(p => p.name).join() === 'Checker corridor,Blue floor,Tiled cloister', 'room presets: a checker corridor, a blue floor and a tiled cloister');
  ok(rooms.some(p => p.p.wallPat === 0 && p.p.ceilPat === 0 && p.bg.mode === 2) && [1, 2, 3].every(v => rooms.some(p => [p.p.floorPat, p.p.wallPat, p.p.ceilPat].includes(v))) && rooms.some(p => p.p.roomSteps > 0) && rooms.some(p => p.p.roomEdges > 0), 'they show a floor alone on a clear ground, every pattern, stepped scrolling and corner lines');
  ok(rooms.every(p => ['floorA', 'floorB', 'wallA', 'wallB', 'ceilA', 'ceilB'].every(k => Math.abs(p.p[k] * p.pal.stops.length - Math.round(p.p[k] * p.pal.stops.length)) < 1e-6)), 'every room colour sits on a palette stop, so each tile is one flat colour');
  ok(BK[2].name === 'Halftone dots' && R.SCENE_DEFS.find(s => s.name === 'Halftone vortex').layers[1].preset === 2, 'the Halftone vortex starter still gets its halftone dots');
  ok(['stripes', 'dots', 'moiré'].every((m, i) => BK.some(p => p.p.mode === [0, 2, 5][i])), 'the flat stripes, dots and moiré presets stay');
}

section('arcade console');
{
  const sc = R.SCENES.arcadeConsole, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks over a scene');
  for (const id of ['place', 'height', 'panel', 'orbs', 'orbSize', 'swirl', 'turns', 'glint', 'frame', 'curls', 'meters', 'segments', 'meterCycles', 'meterVar', 'well', 'cells', 'gridScroll', 'orbPos', 'sideStep', 'framePos', 'meterPos', 'gridPos', 'panelPos']) ok(P(id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => P(k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width taken once');
  // mirrored left to right, along the bottom or the top: shapes come from (|x|, ±y); the side only picks colours (and meter phases)
  const body = g.slice(g.indexOf('vec3 image(vec2 p)'));
  ok(/float sg = floor\(u_place \+ \.5\) > \.5 \? -1\. : 1\., side = step\(0\., p\.x\);/.test(body) && /vec2 q = vec2\(abs\(p\.x\), p\.y\*sg\);/.test(body) && (body.match(/p\.x/g) || []).length === 3 && /vec2 l = \(vec2\(p\.x, q\.y\) - vec2\(0\., yc\)\)\/wh;/.test(body), 'shapes are drawn from (|x|, y flipped for the top); the grid well is centred, so it is symmetric too');
  ok((body.match(/\bside\b/g) || []).length === 4 && (body.match(/side\*u_sideStep/g) || []).length === 2 && /hash11\(fr\*7\.1 \+ side\*13\.7\)\*TAU\*u_meterVar/.test(body), 'the side only shifts colours and, with variety, meter timing');
  // seamless: swirls turn whole turns; glints and meter pulses are whole cycles; the grid scrolls whole rows
  ok(/T\*floor\(u_turns \+ \.5\)/.test(g) && /T\*floor\(u_glintCycles \+ \.5\)/.test(g) && /T\*floor\(u_meterCycles \+ \.5\)/.test(g) && /uPhase\*floor\(u_gridScroll \+ \.5\)/.test(g), 'swirls, glints, meters and the grid all come back round at the loop point');
  // the curls: an Archimedean spiral, distance zero along it
  const spiral = (x, y, b, n) => { const r = Math.hypot(x, y); let th = Math.atan2(y, x); if (th < 0) th += 2 * Math.PI; const k = Math.min(Math.max(Math.floor((r / b - th) / (2 * Math.PI) + .5), 0), n - 1); return Math.abs(r - b * (th + 2 * Math.PI * k)); };
  ok(/float k = clamp\(floor\(\(r\/b - th\)\/TAU \+ \.5\), 0\., n - 1\.\);\s*return abs\(r - b\*\(th \+ TAU\*k\)\);/.test(g), 'the shader measures the spiral as the model does');
  let onSp = true; for (let i = 1; i < 200; i++) { const th = i / 200 * 4 * Math.PI, b = .01; if (spiral(b * th * Math.cos(th), b * th * Math.sin(th), b, 2) > 1e-9) onSp = false; }
  ok(onSp && spiral(.0, .05, .01, 2) > .005, 'the curl is a two-turn spiral: zero distance along it, positive between its turns');
  // the outer orb always fits: frame, curls and all, at any aspect
  const R0 = (H, os) => os * .5 * H;
  let fits = true;
  for (const asp of [.5625, 1, 1.78]) for (const ox of [.5, .8, 1]) for (const [H, os] of [[.6, .72], [.44, .7], [1, 1]]) {
    const R = R0(H, os), Rf = R * 1.2, x = Math.min(ox * asp, asp - Rf * 1.12 - .01);
    const curlReach = R * .8 + R * .03 * 2 * Math.PI * 2 + R * .022;   // the curl's centre, out to its last turn, plus its stroke
    if (x + Math.max(Rf, curlReach) > asp + 1e-9) fits = false;
  }
  ok(fits && /float ox = min\(u_orbX\*asp, asp - Rf\*\(u_curls > \.5 && u_frame > \.5 \? 1\.12 : 1\.\) - \.01\);/.test(g) && /vec2 v = vec2\(abs\(d\.x\), abs\(d\.y\)\) - R\*vec2\(\.8, 1\.08\);/.test(g) && /cnSpiral\(vec2\(-v\.x, v\.y\), R\*\.03, 2\.\) - R\*\.022/.test(g), 'the outer orb is pulled in so its frame and curls stay inside the frame at any aspect');
  // meters: whole segments light, from none to all
  ok(/lit = step\(si \+ \.5, floor\(f\*S \+ \.5\)\)\*step\(\.18, fract\(x\*S\)\);/.test(g), 'segmented meters light whole segments, with gaps between');
  const litCount = (f, S) => { let n = 0; for (let si = 0; si < S; si++) if (si + .5 < Math.floor(f * S + .5)) n++; return n; };
  ok(litCount(0, 10) === 0 && litCount(1, 10) === 10 && litCount(.5, 10) === 5 && litCount(.04, 10) === 0 && litCount(.96, 10) === 10, 'an empty meter shows no segments, a full one shows them all, and the fill rounds to the nearest segment');
  ok(/float ph = hash11\(fr\*7\.1 \+ side\*13\.7\)\*TAU\*u_meterVar \+ fr\*\.9;/.test(g), 'with no variety both sides\' meters move together (mirrored)');
  ok(/mix\(1\.4, \.4, smoothstep\(-\.4, \.4, l\.y\*sg\)\)/.test(g), 'the well\'s bevel shades smoothly from a shadowed top to a lit bottom');
  // presets
  const BK = R.BANKS.arcadeConsole;
  ok(BK.length === 6 && R.MOTION_DEFS.arcadeConsole.length === 6, 'six presets and six motion sets');
  ok(BK.some(p => p.p.place === 1) && BK.some(p => p.bg.mode === 2) && BK.some(p => p.p.orbs === 2) && BK.some(p => p.p.well === 0) && BK.some(p => p.p.well > .25) && BK.some(p => p.p.segments === 0) && BK.some(p => p.p.segments > 0), 'presets show the top placement, a clear ground, two orbs a side, no well and a wide one, smooth and segmented meters');
  ok(BK.some(p => p.bg.mode === 2 && p.p.place === 0 && p.p.panel > .5), 'a clear-backed console along the bottom, for stacking under a scene');
  const posKeys = ['orbPos', 'framePos', 'meterPos', 'gridPos', 'panelPos'], steps = ['sideStep', 'orbStep', 'rowStep'];
  ok(BK.every(p => p.pal.stops.length === 6 && [...posKeys, ...steps].every(k => Math.abs(p.p[k] * 6 - Math.round(p.p[k] * 6)) < .003)), 'every part\'s colour, and every colour step, lands on a palette stop');
}

section('portal corridor');
{
  const sc = R.SCENES.portal, g = sc.glsl, B = R.BANKS.portal, ids = sc.params.map(d => d[0]), def = id => sc.params.find(d => d[0] === id)[5];
  // old looks have no view and nothing at the far end, so they stay the gate they were
  ok(def('view') === 0 && def('inside') === 0 && B.slice(0, 6).every(p => !p.p.view && !p.p.inside), 'a saved look without a view stays today\'s gate, with an empty doorway');
  ok(['Red temple', 'Pastel cloister', 'Neon gate', 'Horseshoe court', 'Gothic nave', 'Open doorway'].every((n, i) => B[i].name === n) && B.slice(6, 12).every(p => p.p.view === 1), 'the first six presets keep their places; six corridors follow');
  ok(new Set(B.slice(6, 12).map(p => p.p.walls | 0)).size >= 3 && new Set(B.slice(6, 12).map(p => p.p.ground | 0)).size === 3 && B.some(p => p.p.standing) && B.some(p => p.p.mixed), 'the corridors show most walls, every ground, standing gates and mixed doorways');
  // the controls for the view in use
  const gate = sc.hides({view: 0, inside: 0}), cor = sc.hides({view: 1, inside: 1}), all = [gate, cor, sc.hides({view: 1, inside: 3}), sc.hides({view: 2, fill: 0})];
  ok(all.flat().every(id => ids.includes(id)) && ids.every(id => all.some(h => !h.includes(id))), 'only real controls are hidden, and each shows in some view');
  ok(!gate.includes('view') && !cor.includes('view') && gate.includes('travel') && cor.includes('stairs') && !gate.includes('archShape') && !cor.includes('archShape'), 'both views share the doorway; travel is the corridor\'s and stairs are the gate\'s');
  ok(gate.includes('lightPos') && !sc.hides({view: 0, inside: 1}).includes('lightPos'), 'the gate offers a light colour once something shines in it');
  // travel is whole gates a loop, and what differs from gate to gate repeats after that many
  ok(/float tr = uPhase\*floor\(u_travel \+ \.5\)/.test(g) && /float n = mod\(first \+ j \+ 1\., K\)/.test(g), 'gates are numbered by where they stand, modulo the gates passed in a loop');
  const world = (ph, travel) => { const at = ph * travel, first = Math.floor(at), fr = at - first, K = Math.max(Math.abs(travel), 1); return Array.from({length: 9}, (_, i) => { const j = i - 1; return [((first + j + 1) % K + K) % K, j + 1 - fr]; }); };
  ok([1, 3, 8, -5].every(t => { const a = world(0, t), b = world(1, t); return a.every((v, i) => v[0] === b[i][0] && Math.abs(v[1] - b[i][1]) < 1e-9); }), 'at the end of a loop every gate is where, and what, it was at the start, travelling either way');
  // the bend is where we stand at depth 0, and repeats with the loop
  const bend = (z, at, travel, bends) => { const k = 2 * Math.PI * bends / Math.max(Math.abs(travel), 1), a = k * at; return Math.sin(a + k * z) - Math.sin(a) - .6 * k * z * Math.cos(a); };
  ok(Math.abs(bend(0, 3.3, 8, 2)) < 1e-12 && Math.abs(bend(4, 0, 8, 2) - bend(4, 8, 8, 2)) < 1e-9 && /sin\(a \+ k\*z\) - sin\(a\) - \.6\*k\*z\*cos\(a\)/.test(g), 'the corridor starts under our feet and bends a whole number of times a loop');
  ok(/if\(j >= NG \|\| ptRem < \.004\) break;/.test(g), 'a pixel stops at the first solid thing it meets');
}

section('portal wall of doorways and glyphs');
{
  const sc = R.SCENES.portal, g = sc.glsl, B = R.BANKS.portal, def = id => sc.params.find(d => d[0] === id)[5];
  ok(def('crest') === 0 && def('inside') === 0 && B.slice(0, 12).every(p => !(p.p.crest > 0) && p.p.inside !== 3 && p.p.view !== 2), 'looks saved before the glyphs have none');
  ok((g.match(/syDraw\(int\(run/g) || []).length === 1, 'whichever view, the glyph is drawn in one place');
  ok(!sc.icons({view: 0, inside: 0, crest: 0, fill: 0}) && !sc.icons({view: 1, inside: 2, crest: 0, fill: 0}) && !sc.icons({view: 2, inside: 3, crest: 0, fill: 3}) && sc.icons({view: 2, inside: 0, crest: 0, fill: 0}) && sc.icons({view: 0, inside: 0, crest: .5, fill: 0}), 'the icons are baked only when a glyph can show');
  const h = p => sc.hides({view: 2, fill: 0, crest: 0, inside: 0, ...p});
  ok(!h({}).includes('family') && h({fill: 1}).includes('family') && !h({fill: 1, crest: .5}).includes('family') && h({}).includes('travel') && h({}).includes('stairs') && !h({}).includes('gateW'), 'the wall shows its own controls, and the glyph ones once there is a glyph');
  // each row slides whole doorways a loop, and what fills them repeats after that many
  const cell = (x, ph, sl, dir) => { const K = Math.max(Math.abs(sl), 1), u = x + ph*sl*dir, c = Math.floor(u); return [(c % K + K) % K, u - c]; };
  ok([1, 4, -3].every(sl => [1, -1].every(dir => [.2, 1.7, -2.4].every(x => { const a = cell(x, 0, sl, dir), b = cell(x, 1, sl, dir); return a[0] === b[0] && Math.abs(a[1] - b[1]) < 1e-9; }))) && /uPhase\*sl\*dir\*2\.\*W/.test(g) && /n = mod\(cell, K\)/.test(g), 'the wall is where it began at the end of a loop, sliding either way');
  ok([0, 3].every(f => B.some(p => p.p.view === 2 && (p.p.fill | 0) === f)) && [0, 1].every(v => B.some(p => (p.p.view | 0) === v && p.p.inside === 3 && p.p.crest > 0)), 'presets show glyphs in the wall, an open wall, and glyphs in both other views');
}

section('mandala and totem');
{
  const sc = R.SCENES.glyphs, g = sc.glsl, def = id => sc.params.find(d => d[0] === id)[5], h = l => sc.hides({layout: l, paper: 0, frag: 0});
  ok(!h(4).includes('rings') && h(4).includes('wings') && h(4).includes('tiles') && !h(5).includes('climb') && h(5).includes('rings') && !h(5).includes('split') && [4, 5].every(l => h(l).includes('cut') && h(l).includes('stack')), 'each shows its own controls');
  ok(def('climb') === 0, 'a totem stands still unless asked to climb');
  // every ring holds a whole, even number of pieces, and turns by pairs, so its two symbols always alternate and meet up again
  const count = (P0, j) => { const P = 2*Math.floor(P0*.5 + .5); return P*Math.max(1, Math.floor(2*Math.PI*(j + 1.8)/P + .35)); };
  let bad = 0; for (let P = 4; P <= 16; P++) for (let j = 0; j < 14; j++) { const m = count(P, j); if (m % 2 || m < 4) bad++; }
  ok(!bad && /m = P\*max\(1\., floor\(TAU\*\(j \+ 1\.8\)\/P \+ \.35\)\)/.test(g) && /uPhase\*2\.\*floor\(u_turn \+ \.5\)/.test(g), 'every ring has an even count and turns whole pairs a loop');
}

section('glyphs and doors on the beat');
{
  const G = R.SCENES.glyphs, P = R.SCENES.portal, d = (sc, id) => (sc.params.find(p => p[0] === id) || [])[5];
  ok(G.kicks && P.kicks && d(G, 'beat') === 0 && d(G, 'disc') === 0 && d(P, 'beat') === 0 && d(P, 'doors') === 0, 'both follow the beat only when asked, and older looks have no doors');
  ok(/u_beat > \.5 && uKickN >= 0\./.test(G.glsl) && /u_beat > \.5 && uKickN >= 0\./.test(P.glsl), 'with no beat coming in, both turn with the loop');
  ok(P.hides({view: 0}).includes('doors') && !P.hides({view: 1, walls: 0, inside: 0, crest: 0}).includes('doors') && !P.hides({view: 2, walls: 0, inside: 0, crest: 0}).includes('doors'), 'doors show in the corridor and on the wall, not at the single gate');
  const names = ['Hall of wonders', 'The fortune wheel', 'Knock on the beat', 'Moon procession', 'Totem dance', 'Window shopping'], defs = R.SCENE_DEFS.slice(-6);
  ok(defs.map(s => s.name).join() === names.join() && defs.every(s => s.layers.some(l => l.vis === 'glyphs' || l.vis === 'portal')), 'six starter scenes come last and use the two forms');
}

section('arcade portal');
{
  const st = R.SCENE_DEFS.find(s => s.name === 'Arcade portal'), L = st && st.layers, look = l => (R.BANKS[l.vis][l.preset] || {}).name;
  ok(L && L.map(l => l.vis).join() === 'gradField,lines,portal,sigil,arcadeConsole,glyphs,fxRgb,texture', 'Arcade portal stacks the temple kit, back to front (the portal and console are already mirrored, so no kaleidoscope)');
  ok(L.map(look).join() === 'Radial pulse,Checker corridor,Red temple,White totem,Clear console,Chip wall,RGB fringe,Film', 'each layer uses the intended look');
  ok(/\['Poster kits', \['Altar totem', 'Arcade portal', 'Pop-surreal tableau', 'Psychedelic collage', 'Gallery wall', 'Molten room'\]\]/.test(script), 'the poster kits (Altar totem, Arcade portal, Pop-surreal tableau, Psychedelic collage, Gallery wall, Molten room) share a group');
  // square: the scene carries a frame shape from the frame menu, and loading it switches to it
  ok(st.aspect === 1 && html.includes('<option value="1">1:1</option>'), 'the scene is square, one of the frame menu\'s shapes');
  ok(/if\(e\.aspect && S\)\{ S\.aspect = e\.aspect;[^}]*aspectSel\.value = String\(e\.aspect\)/.test(fnSource('loadScene')) && fnSource('loadScene').indexOf('S.aspect = e.aspect') < fnSource('loadScene').indexOf('setLayers('), 'loading a scene with an aspect sets the frame (and its menu) before the layers are built');
  ok(R.SCENE_DEFS.filter(s => s.aspect !== undefined).every(s => [.5625, .8, 1, 1.7778].includes(s.aspect)), 'every starter aspect is a frame menu value');
  // the ground: a radial ramp, ping-pong, two flat bands; palScale .5 lands the bands exactly on the two stops
  const g = L[0], disc = r => { const t = r*g.p.scale, f = Math.abs((t*.5 % 1)*2 - 1), b = Math.min(Math.floor(f*g.p.bands)/Math.max(g.p.bands - 1, 1), 1), x = ((b*g.g.palScale) % 1)*g.pal.length; return x === Math.floor(x) ? g.pal[x] : null; };
  ok(g.p.shape === 1 && g.p.mirror === 1 && g.p.bands === 2 && g.g.palScale === .5 && g.g.stopSoft === 0 && g.p.flow === 0 && g.p.pulse === 0, 'a still radial ground in two flat bands');
  ok(disc(0) === '#2f6bff' && disc(.16) === '#2f6bff' && disc(.17) === '#ff8fc8' && disc(.49) === '#ff8fc8', 'a blue sun disc (radius 1/6) on a pink wall, both flat stop colours');
  ok(disc(.51) === '#2f6bff', 'the next blue ring starts at radius .5, out behind the portal frame');
  ok(g.p.cy === L[1].p.cy && g.p.cx === 0, 'the sun sits on the room\'s vanishing point, on the centre line');
  // everything above the ground lets what's beneath show through
  ok(L[1].bg.mode === 2 && L[2].bg.mode === 2 && R.BANKS.lines[L[1].preset].p.mode === 6, 'the room (perspective mode) and portal are drawn on clear grounds, so the sun shows down the corridor');
  ok(L[2].p.floor === 0, 'the portal draws no floor of its own: the room\'s checker floor shows in the doorway');
  ok(R.BANKS.sigil[L[3].preset].bg.mode === 2 && R.BANKS.arcadeConsole[L[4].preset].bg.mode === 2, 'the totem and console are on clear grounds');
  ok(L[3].p.size <= .3 && L[3].p.melt === 0 && L[3].y < 0 && (L[3].scale === undefined || L[3].scale === 1), 'the totem (stand-in figure) is drawn small by its own size, with no melt noise, rather than shrunk as a layer: far cheaper');
  ok(L[5].mask === 1 && L[5].mPos >= .7 && L.filter(l => l.mask).length === 1, 'the rune tiles are masked to a band along the top; nothing else is masked');
  ok(L.slice(1, 7).every(l => l.blend === 0 && l.key === 0) && L[7].blend === 5 && L[7].key === 0 && L[6].opacity < 1 && L[7].opacity < 1, 'every layer above the ground is Normal with no keying (Film soft-lights the grain), the RGB split and grain held back');
}

section('scene search');
{
  const defs = R.SCENE_DEFS, groups = (user, fav) => R.groupScenes(defs, user || [], R.STARTER_GROUPS, [], fav || []);
  const find = (q, user, fav) => { const list = defs.concat((user || []).map(u => Object.assign({}, u, {user: true}))); return R.sceneMatches(q, list, groups(user, fav)).map(h => list[h.i].name); };
  ok(R.sceneMatches('', defs, groups()).length === 0 && R.sceneMatches('   ', defs, groups()).length === 0, 'an empty search lists no scenes, so the visualizer list stays on top');
  ok(find('arcade').join() === 'Arcade CRT,Arcade portal', 'a word finds scenes by name');
  ok(find('ARCADE Portal').join() === 'Arcade portal', 'every word must match, in any case');
  const sg = find('sigil');
  ok(sg.slice(0, 2).join() === 'Sigil on gradient,Whirlpool sigil' && sg.includes('Altar totem') && sg.includes('Arcade portal'), 'scenes named for the word come first, then scenes that stack a visualizer of that name');
  ok(find('poster kits').join() === 'Altar totem,Arcade portal,Pop-surreal tableau,Psychedelic collage,Gallery wall,Molten room' && find('poster').includes('Thermal bloom') && find('kits console').join() === 'Arcade portal', 'a scene\'s group counts too, and words may match across name, group and visualizers');
  ok(find('zzqx').length === 0, 'no match, no scenes');
  const hit = R.sceneMatches('portal', defs, groups(null, ['Arcade portal'])).find(h => defs[h.i] && defs[h.i].name === 'Arcade portal');
  ok(hit && hit.group === 'Poster kits', 'a starter shows its own group, not Favourites');
  const mine = [{name: 'Gig opener', group: 'Gigs', layers: [{st: {scene: 'portal'}}, {st: {scene: 'texture'}}]}];
  const uh = R.sceneMatches('gig', defs.concat(mine), groups(mine));
  ok(uh.length === 1 && uh[0].i === defs.length && uh[0].group === 'Gigs' && find('portal texture', mine).includes('Gig opener'), 'your saved scenes are found too, by name, group or the visualizers in them');
  const bl = fnSource('buildPresetList');
  ok(/sceneMatches\(visQuery, scn, groupScenes\(/.test(bl) && /textContent = 'Scenes'/.test(bl) && /li\.dataset\.scn = i/.test(bl) && /li\.onclick = \(\)=>loadScene\(i\)/.test(bl), 'the sidebar list ends with a Scenes group; clicking a scene loads it');
  ok(bl.indexOf("textContent = 'Scenes'") > bl.indexOf('offeredSets()') && /'No visualizer, preset or scene matches\.'/.test(bl), 'scenes follow the visualizers; the empty message names scenes');
  ok(/i === CUR_SCENE/.test(bl) && /aria-label', `Scene \$\{e\.name\}/.test(bl), 'the loaded scene is marked, and screen readers hear it is a scene');
  ok(script.includes("document.querySelector('#presets li[data-sc], #presets li[data-scn]')"), 'Enter in the search opens the first match, visualizer or scene');
  ok(html.includes('aria-label="Search visualizers, presets and scenes (/)"'), 'the search box says it finds scenes');
}

section('flora');
{
  const sc = R.SCENES.flora, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['kind', 'count', 'place', 'focusX', 'focusY', 'spread', 'arc', 'aim', 'lean', 'size', 'sizeVar', 'depth', 'branchAngle', 'ratio', 'asym', 'leaves', 'leafLen', 'leafW', 'leafAngle', 'bend', 'spikes', 'spikeLen', 'curls', 'thick', 'sway', 'swayCycles', 'swayVar', 'lineW', 'stemPos', 'leafPos', 'tipPos', 'plantStep', 'shade', 'ink']) ok(!!P(id), `has a ${id} control`);
  ok(/coral · frond · thistle · mixed/.test(P('kind')[1]) && P('kind')[3] === 3 && /around focus · ground · hanging/.test(P('place')[1]) && P('place')[3] === 2, 'three plants (and a mix), three placements');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') < g.indexOf('for(int jj'), 'pixel width taken once, before the plant loop');
  // seamless: the only clock is T times a whole number of sway cycles; colour flows whole palette turns
  const Ts = g.match(/\bT\*[^,;)]*/g) || [];
  ok(Ts.length === 2 && Ts.every(t => t === "T*floor(u_swayCycles + .5"), 'sway and flutter run whole cycles per loop (no other clock)');
  ok(/flOff = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)/.test(g) && /pal\(flOff \+ pos \+ j\*u_plantStep\)/.test(g), 'colours come from the palette, flowing whole turns, stepped per plant');
  // the shared focal point, in frame units (x scaled by the aspect)
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && P('focusX')[2] === -1 && P('focusX')[3] === 1, 'focusX / focusY place the shared focal point anywhere in the frame');
  // placement, modelled: evenly spaced slots; a ring round the focus growing outward, or rows on the bottom / top edge
  ok(/float u = \(j \+ \.5\)\/N/.test(g) && /a = u_aim \+ \(u - \.5\)\*u_arc\*TAU; root = F \+ vec2\(sin\(a\), cos\(a\)\)\*u_spread;/.test(g), 'around the focus: roots on an arc of the ring, each growing straight out from the focus');
  ok(/root = vec2\(x, -1\.\); a = ln;/.test(g) && /root = vec2\(x, 1\.\); a = PI - ln;/.test(g), 'ground plants rise from the bottom edge; hanging ones hang from the top, leaning outward alike');
  const ring = (N, arc, aim) => Array.from({length: N}, (_, j) => aim + ((j + .5) / N - .5) * arc * 2 * Math.PI);
  const full = ring(10, 1, 0), gaps = full.slice(1).map((a, i) => a - full[i]).concat(full[0] + 2 * Math.PI - full[9]);
  ok(gaps.every(x => Math.abs(x - gaps[0]) < 1e-9), 'a full ring spaces its plants evenly, the last as far from the first as the rest (no doubled slot)');
  const half = ring(5, .38, 0);
  ok(Math.abs(half[0] + half[4]) < 1e-9 && half[2] === 0, 'a part ring is centred on its aim, the middle plant pointing straight at it');
  // flRot turns direction (sin a, cos a) to +y, so each plant is drawn upright in its own frame
  const rot = (x, y, a) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
  ok(/return vec2\(c\*p\.x - s\*p\.y, s\*p\.x \+ c\*p\.y\);/.test(g) && [-2, -.5, .3, 1.7, 3].every(a => { const [x, y] = rot(Math.sin(a), Math.cos(a), a); return Math.abs(x) < 1e-9 && Math.abs(y - 1) < 1e-9; }), 'each plant is turned upright about its root (its growth direction becomes +y)');
  // coral: the trunk and every level after it (ratio r) add up to the plant's height
  ok(/L = h\*\(1\. - r\)\/\(1\. - pow\(r, D \+ 1\.\)\)/.test(g), 'coral segment lengths are a geometric series');
  for (const [D, r] of [[1, .5], [4, .74], [6, .9]]) { const L0 = (1 - r) / (1 - r ** (D + 1)); let sum = 0; for (let i = 0; i <= D; i++) sum += L0 * r ** i; ok(Math.abs(sum - 1) < 1e-9, `coral depth ${D}, ratio ${r}: the longest chain is exactly the plant's height`); }
  ok(/flSeg\(p, L, max\(w, u_lineW\), max\(w\*r, u_lineW\)\)/.test(g), 'coral twigs are never thinner than the outline (or they draw as solid ink)');
  ok(/sd\*sw\*\.35/.test(g) && /p\.x = abs\(p\.x\)/.test(g), 'the sway leans both branches of every fork the same way (signed by side after the fold)');
  // the skip test is wide enough: coral (any depth / ratio) and bent fronds stay inside it
  let worst = 0;
  for (let D = 1; D <= 6; D++) for (const r of [.5, .7, .9]) { const L0 = (1 - r) / (1 - r ** (D + 1)); worst = Math.max(worst, Math.abs(L0 - .5) + (1 - L0) + .08); }
  const frond = (bend, leafLen) => { let m = 0; const k = Math.abs(bend), R = 1 / Math.max(k, 1e-6); for (let i = 0; i <= 60; i++) { const sArc = i / 60, x = k < 1e-3 ? 0 : R - R * Math.cos(sArc * k), y = k < 1e-3 ? sArc : R * Math.sin(sArc * k), Ll = leafLen * (1 - .65 * sArc); m = Math.max(m, Math.hypot(x, y - .5) + Ll + .08); } return m; };
  worst = Math.max(worst, frond(2.5 + .35 * 1.5, .5), frond(0, .5), frond(1.2, .5));
  ok(/> h\*1\.4 \+ u_lineW \+ px\) continue;/.test(g) && worst <= 1.4, `every plant stays inside the skip radius (worst ${worst.toFixed(3)} of 1.4 plant heights)`);
  // fronds: leaves are looked for far enough back to catch the longest leaf at the densest spacing
  const back = Math.ceil((P('leafLen')[3] + P('thick')[3]) * P('leaves')[3] / .9);
  ok(/for\(int m = -1; m < 21; m\+\+\)/.test(g) && /if\(s - si > u_leafLen\*h \+ w\) break;/.test(g) && back <= 20, `the leaf look-back stops once no leaf could reach, and covers the sliders' extremes (${back} of 20 gaps)`);
  ok(/flFrond\(col, lp, h, j, sw, sign\(u - \.5\), px\)/.test(g) && /float k = \(u_bend\*side \+ sw\*1\.5\)\/h/.test(g), 'fronds bend away from the middle of the layout, mirrored (the middle one stands straight)');
  ok(/phi = u_leafAngle \+ u_sway\*\.25\*sin\(T\*floor\(u_swayCycles \+ \.5\) - f\*TAU \+ j\)/.test(g), 'a flutter runs up each frond: a whole number of cycles, one wave along the spine');
  ok(P('leafAngle')[3] < Math.PI / 2, 'leaves always point toward the tip, so looking back from one gap ahead finds them all');
  ok(/vec4 flThistle/.test(g) && /float NS = floor\(u_spikes \+ \.5\), fan = PI\*1\.25/.test(g) && /if\(u_curls > \.5\)/.test(g), 'thistles: a fan of spikes over the bulb, curled leaves under it (optional)');
  ok(/kd > 2\.5 \? mod\(j, 3\.\) : kd/.test(g), 'the mix cycles coral, frond, thistle');
  // presets: the base lists every control; the bank covers every plant and placement, some on clear grounds
  const B = R.BANKS.flora, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.flora.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Red coral,Pink fronds,Blue thistle,Mixed garden,Hanging fronds,Coral ring', 'the presets the issue asks for (red coral, pink fronds, blue thistle, mixed garden) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([0, 1, 2, 3].every(k => B.some(b => b.p.kind === k)) && [0, 1, 2].every(pl => B.some(b => b.p.place === pl)), 'between them the presets show every plant and every placement');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => flat(b.p.stemPos) && flat(b.p.leafPos) && flat(b.p.tipPos) && flat(Math.abs(b.p.plantStep))), 'stem, leaf and tip colours (and the step per plant) land exactly on palette stops: flat colours');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
  const mo = R.MOTION_DEFS.flora.join('\n');
  ok(/Breeze \| p\.sway sin 1/.test(mo) && /Curl \| p\.bend sin 2/.test(mo), 'motion sets breathe the sway and curl the fronds, whole cycles per loop');
}

section('image cut-out');
{
  const sc = R.SCENES.cutout, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true && sc.image === true && sc.group === 'layer', 'a 2D layer tool over an optional (transparent) background, flagged as taking a picture');
  for (const id of ['x', 'y', 'size', 'rot', 'flip', 'mirror', 'gap', 'bob', 'bobCycles', 'sway', 'swayCycles', 'pivot', 'breathe', 'breatheCycles', 'spin', 'shadow', 'shadowX', 'shadowY', 'shadowSoft', 'tint', 'tintPos', 'flow']) ok(!!P(id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && !/\btexture\(/.test(g) && (g.match(/textureLod\(uImg/g) || []).length === 1, 'pixel width taken once; the picture is read with an explicit level (no derivatives inside branches)');
  ok(/lod = max\(0\., log2\(pxI\*uImgSize\.y\)\)/.test(g) && /float pxI = px\/H/.test(g), 'the level comes from how many picture pixels fall in a screen pixel');
  // the picture: height 1, its own aspect, centred; nothing outside it; premultiplied over what's below
  ok(/vec2 uv = vec2\(q\.x\*uImgSize\.y\/uImgSize\.x \+ \.5, q\.y \+ \.5\);/.test(g), 'the picture keeps its own aspect, one unit tall, centred');
  ok(/float inb = step\(0\., uv\.x\)\*step\(uv\.x, 1\.\)\*step\(0\., uv\.y\)\*step\(uv\.y, 1\.\);/.test(g), 'nothing is drawn outside the picture (clamped edge pixels would smear)');
  ok(/return col\*\(1\. - s\.a\) \+ s\.rgb;/.test(g) && /min\(pal\([^;]*vec3\(s\.a\)\), u_tint\)/.test(g), 'premultiplied over the layer below, and the tint keeps it premultiplied');
  ok(/if\(uImgOn < -\.5\) return vec4\(0\.\);/.test(g) && /float d = ctFigure\(q\)/.test(g), 'a stand-in figure until a picture is chosen; nothing while one decodes');
  // seamless: only whole cycles of T; the tint flows whole palette turns
  const Ts = (g.match(/\bT\*floor\(u_\w+/g) || []).map(t => t.slice(8)).sort();
  ok(Ts.join() === 'u_bobCycles,u_breatheCycles,u_spin,u_swayCycles' && (g.match(/\bT\b/g) || []).length === 4, 'bob, sway, breathe and spin are the only clocks, each whole cycles per loop');
  ok(/uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)/.test(g), 'the tint flows whole palette turns');
  // sway pivot, modelled: image point = pivot + R(-a)(frame point - pivot); at pivot 1 the top edge's middle never moves
  const rot = ([x, y], a) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
  ok(/vec2 q = ctRot\(d\/H - pv, -a\) \+ pv;/.test(g) && /vec2 pv = vec2\(0\., \.5\*u_pivot\);/.test(g), 'the picture turns about its pivot');
  const toFrame = (i, a, piv) => { const pv = [0, .5 * piv], r = rot([i[0] - pv[0], i[1] - pv[1]], a); return [pv[0] + r[0], pv[1] + r[1]]; };
  const toImage = (f, a, piv) => { const pv = [0, .5 * piv], r = rot([f[0] - pv[0], f[1] - pv[1]], -a); return [pv[0] + r[0], pv[1] + r[1]]; };
  ok([-.5, .2, .6].every(a => { const t = toFrame([0, .5], a, 1); return Math.abs(t[0]) < 1e-12 && Math.abs(t[1] - .5) < 1e-12; }), 'hanging (pivot at the top): the top edge stays put while it sways');
  ok([-.5, .2, .6].every(a => { const t = toFrame([0, 0], a, 0); return Math.abs(t[0]) < 1e-12 && Math.abs(t[1]) < 1e-12; }), 'pivot at the centre: it turns in place');
  ok([[.3, -.2], [-.1, .45]].every(f => { const i = toImage(toFrame(f, .4, .6), .4, .6); return Math.abs(i[0] - f[0]) < 1e-12 && Math.abs(i[1] - f[1]) < 1e-12; }), 'the shader\'s inverse mapping undoes the placement exactly');
  // a mirrored pair: fold about the middle; the shadow's offset is taken before the fold, so one light for both copies
  ok(/if\(u_mirror > \.5\) d\.x = abs\(d\.x\) - u_gap\*asp;/.test(g) && /vec2 ds = p - c - vec2\(u_shadowX, u_shadowY\);\s*\/\/[^\n]*\n\s*if\(u_mirror > \.5\) ds\.x = abs\(ds\.x\) - u_gap\*asp;/.test(g), 'a mirrored pair, with both shadows falling the same way');
  // the texture: unit 3, premultiplied, flipped, mipmapped; a few kept; the data URL checked once
  const gc = fnSource('getCutoutTex'), bc = fnSource('bindCutout');
  ok(/UNPACK_FLIP_Y_WEBGL, true\); gl\.pixelStorei\(gl\.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true\)/.test(gc) && /UNPACK_FLIP_Y_WEBGL, false\); gl\.pixelStorei\(gl\.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false\)/.test(gc), 'uploaded premultiplied and flipped, and the unpack state put back for the other textures');
  ok(/generateMipmap/.test(gc) && /LINEAR_MIPMAP_LINEAR/.test(gc) && /CLAMP_TO_EDGE/.test(gc) && /cutoutTex\.size > 6/.test(gc), 'mipmapped (shrinks cleanly), and only a few pictures kept on the GPU');
  ok(/gl\.TEXTURE3/.test(bc) && /uniform1i\(loc\.uImg, 3\)/.test(bc) && /SAFE_IMAGE\.test\(url\)/.test(bc) && /uImgOn, e \? 1 : url \? -1 : 0/.test(bc), 'bound on unit 3 (clear of the other textures); only an inline image is ever loaded; loaded / decoding / absent');
  ok(/if\(sc\.image\) bindCutout\(st, loc, ph\);/.test(script) && /\(sc\.image \? IMAGE_LIB : ''\)/.test(fnSource('buildSource')) && /uniform sampler2D uImg;\\nuniform vec2 uImgSize;\\nuniform float uImgOn;/.test(script), 'the picture is bound and declared only for the cut-out');
  // storage: the picture belongs to the look (links, scenes, saved layers), not to presets
  const st = R.stateFromEntry(R.BANKS.cutout[0], 0), other = R.stateFromEntry(R.BANKS.flora[0], 0);
  ok(st.img === '' && other.img === undefined, 'a cut-out starts with no picture (presets carry none); other visualizers have no picture field');
  const good = 'data:image/webp;base64,UklGRiIAAABXRUJQ', clean = o => R.sanitizeState(Object.assign({scene: 'cutout', p: {}, g: {}}, o));
  ok(clean({img: good}).img === good && clean({img: 'https://example.com/a.png'}).img === '' && clean({img: 'data:image/svg+xml;base64,PHN2Zz4='}).img === '' && clean({img: 5}).img === '', 'only an inline PNG / JPEG / WebP / GIF is kept from links and files: never a URL, an SVG or anything else');
  ok(!('img' in R.sanitizeState({scene: 'flora', p: {}, g: {}, img: good})), 'a stray picture on another visualizer is dropped');
  ok(/if\(st\.img\) o\.i = st\.img;/.test(fnSource('compactLook')) && /if\(typeof o\.i === 'string'\) st\.img = o\.i;/.test(fnSource('expandLook')) && /return sanitizeState\(st\);/.test(fnSource('expandLook')), 'links carry the picture, and it\'s checked on the way in');
  ok(/if\(S && S\.scene === next\.scene && SCENES\[next\.scene\]\.image && !next\.img\) next\.img = S\.img \|\| '';/.test(fnSource('applyState')), 'choosing another cut-out preset keeps the picture');
  const uf = fnSource('useImageFile');
  ok(/if\(sc\.image\)\{/.test(uf) && /imageFileToDataURL\(f, CUTOUT_MAX, 'image\/webp'\)/.test(uf) && /S\.img = data;/.test(uf) && /Images work on Image cut-out, Gradient brush and the text visualizers/.test(uf), 'a chosen or dropped image goes to the cut-out (as WebP), or a text visualizer\'s logo as before');
  ok(/const CUTOUT_MAX = 640;/.test(script) && /cv\.toDataURL\('image\/webp', \.9\)/.test(fnSource('imageFileToDataURL')) && /k = Math\.min\(1, \(max \|\| 256\)\/Math\.max\(w, h\)\)/.test(fnSource('imageFileToDataURL')), 'pictures are capped at 640 px on the longest side (text logos stay at 256), never scaled up');
  const ib = fnSource('buildImageSection');
  ok(/accept="image\/\*"/.test(ib) && /S\.img = ''; buildPanel\(\); saveHash\(\);/.test(ib) && /if\(sc\.image && \(!sc\.clip \|\| S\.img\)\) buildImageSection\(\);/.test(script), 'the panel has an Image section: choose, change or remove the picture');
  // presets and motion
  const B = R.BANKS.cutout, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.cutout.length === 6 && sc.params.every(d => d[0] in base.p), 'six presets (the base sets every control) and six motion sets');
  ok(B.map(b => b.name).join() === 'Centre figure,Gentle bob,Hanging sway,Urn pair,Palette tint,Spinning badge', 'the presets: a figure, bob, hanging sway, a mirrored urn pair, a palette tint and a spinning badge');
  ok(B.filter(b => b.bg.mode === 2).length >= 4, 'most presets are on clear grounds, ready to stack');
  const hs = B.find(b => b.name === 'Hanging sway').p, up = B.find(b => b.name === 'Urn pair').p, sb = B.find(b => b.name === 'Spinning badge').p;
  ok(hs.pivot === 1 && hs.sway > 0 && up.mirror === 1 && up.gap > 0 && Number.isInteger(sb.spin) && sb.spin !== 0, 'hanging sway turns about the top; the urns are a mirrored pair; the badge spins whole turns');
  ok(!/p\.(bob|sway|breathe|spin)\b/.test(R.MOTION_DEFS.cutout.join('\n')), 'motion sets move the placement, never the motion amounts themselves');
}

section('video files');
{
  const V = vm.runInContext('({cleanVideo, videoSpan, videoAt, isVideoFile, videoSeconds})', ctx), near = (a, b) => Math.abs(a - b) < 1e-9;
  const ref = o => V.cleanVideo({id: 'vabc1234', name: 'a.mp4', dur: 10, ...o});
  // the reference in a look: a file's id and how it plays, and nothing else gets through
  ok([null, 5, 'vabc1234', {}, {id: 'https://example.com/a.mp4'}, {id: 'v"><img>'}, {id: 7}].every(o => V.cleanVideo(o) === null), 'only an id this app could have made is a video');
  ok(JSON.stringify(ref()) === '{"id":"vabc1234","name":"a.mp4","dur":10,"from":0,"to":0,"speed":1,"fit":0,"times":1}', 'a new clip plays all of it at its own speed');
  const odd = ref({from: 99, to: -4, speed: 1e9, fit: 'yes', times: 2.6, url: 'x', dur: NaN}); ok(odd.dur === 0 && odd.from === 0 && odd.to === 0 && odd.speed === 8 && odd.fit === 1 && odd.times === 3 && !('url' in odd), 'values out of range are brought back, and nothing extra is kept');
  ok(ref({from: 6, to: 3}).to === 0 && ref({from: 2, to: 5}).to === 5, 'an end before the start means the end of the file');
  // which moment of the file shows
  const cut = ref({from: 2, to: 5, speed: 2});
  ok(near(V.videoAt(cut, .9, 0), 2) && near(V.videoAt(cut, 0, 1), 4) && near(V.videoAt(cut, 0, 1.5), 2) && near(V.videoAt(cut, 0, -.25), 4.5), 'at its own speed: from its start, twice as fast, round again at its end');
  const fit = ref({from: 2, to: 5, fit: 1, times: 2});
  ok(near(V.videoAt(fit, 0, 99), 2) && near(V.videoAt(fit, .25, 99), 3.5) && near(V.videoAt(fit, .5, 99), 2) && near(V.videoAt(fit, 1, 99), V.videoAt(fit, 0, 99)), 'in step with the loop: a whole number of times, so the loop closes');
  ok(['video/mp4', 'video/webm', 'video/quicktime'].every(type => V.isVideoFile({type, name: 'x'})) && V.isVideoFile({type: '', name: 'A.MOV'}) && !V.isVideoFile({type: 'audio/mpeg', name: 'a.mp3'}) && !V.isVideoFile({type: '', name: 'mp4.json'}), 'video files are known by type or by name');
  // kept with the look, on forms that take a picture only
  const clean = o => R.sanitizeState(Object.assign({p: {}, g: {}}, o)), v = ref({from: 1});
  ok(['video', 'cutout', 'pictureDust', 'fever', 'crossing', 'hoarding'].every(scene => clean({scene, video: v}).video?.from === 1) && !('video' in clean({scene: 'flower', video: v})) && !('video' in clean({scene: 'video', video: {id: 'x'}})), 'every form that takes a picture takes a video, and no other');
  ok(/if\(st\.video\) o\.v = st\.video;/.test(fnSource('compactLook')) && /if\(o\.v\) st\.video = o\.v;/.test(fnSource('expandLook')), 'links carry which video it is');
  ok(/S\.video && !next\.video\) next\.video = S\.video;/.test(fnSource('applyState')), 'choosing another preset keeps the video');
  ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(script.slice(script.indexOf('Video files. A form that takes a picture'), script.indexOf('   GPU context loss'))), 'nothing sends the file anywhere');
  const g = R.SCENES.video.glsl; ok((g.match(/fwidth/g) || []).length === 1 && !/\btexture\(/.test(g), 'pixel width taken once; the frame is read with an explicit level');
  ok(/uPhase\*4\./.test(g) && R.SCENES.video.clip && R.BANKS.video.filter(b => b.bg.mode === 2).length === 2, 'the film leader sweeps whole turns, and two presets are on clear grounds');
}

section('drip curtain');
{
  const sc = R.SCENES.dripCurtain, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D backdrop over an optional (transparent) background');
  for (const id of ['streaks', 'stretch', 'texture', 'cover', 'shimmer', 'shimmerCycles', 'focusX', 'focusY', 'dripCols', 'runs', 'perCol', 'runLen', 'runW', 'wobble', 'speed', 'speedVar', 'glow', 'glowW', 'stain', 'patches', 'grainPlace', 'patchSize', 'patchRing', 'patchSoft', 'patchRough', 'band', 'grainAngle', 'grainRing', 'wave', 'waveFreq', 'warp', 'grainCycles', 'grainLine', 'curtainPos', 'curtainSpan', 'runPos', 'runStep', 'grainPos', 'grainLinePos']) ok(!!P(id), `has a ${id} control`);
  ok(/corners · around focus · scattered/.test(P('grainPlace')[1]) && P('grainPlace')[3] === 2, 'grain patches in the corners, round the focus or scattered');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && /fwidth\(vec3\(p, gf\)\)/.test(g) && g.indexOf('fwidth') < g.indexOf('for(') && g.indexOf('fwidth') < g.indexOf('if('), 'one derivative call, before any loop or branch, covering both the pixel and the grain field');
  // seamless: the only clocks are whole grain-wave cycles and a shimmer circling whole turns; runs slide whole cells
  const Ts = g.match(/\bT\*[^,;)]*/g) || [];
  ok(Ts.length === 3 && Ts.filter(t => t === 'T*floor(u_grainCycles + .5').length === 1 && Ts.filter(t => t === 'T*floor(u_shimmerCycles + .5').length === 2, 'grain waves travel whole cycles and the shimmer circles back (no other clock)');
  ok(/vec3 sh = vec3\(0\., sin\(T\*floor\(u_shimmerCycles \+ \.5\)\), cos\(T\*floor\(u_shimmerCycles \+ \.5\)\)\)\*u_shimmer;/.test(g), 'the shimmer walks a circle through the noise, back where it started each loop');
  ok(/float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/pal\(off \+ /g) || []).length === 4 && (g.match(/\bpal\(/g) || []).length === 4, 'every colour comes from the palette, flowing whole turns');
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && /c = F \+ vec2\(cos\(a\), sin\(a\)\)\*u_patchRing/.test(g) && /length\(\(w - F\)\*vec2\(1\., 1\.6\)\)/.test(g), 'the shared focal point places the ring of patches and centres the grain rings');
  // runs, modelled: the cells tile the column, and a run slides a whole number of them per loop
  ok(/Pd = 2\.\/floor\(u_perCol \+ \.5\)/.test(g), 'a column is cut into cells that tile the frame height');
  for (let pc = 1; pc <= 6; pc++) ok(Math.abs(pc * (2 / pc) - 2) < 1e-12, `${pc} runs per column: the cells add up to the frame height`);
  ok(/float spd = S \+ floor\(hash11\(ci\*2\.93 \+ 1\.1\)\*\(SV \+ 1\.\)\)\*sign\(S\);/.test(g) && /float ly = mod\(p\.y \+ 1\. \+ uPhase\*spd\*Pd \+ hash11\(ci\*5\.17 \+ \.7\)\*Pd, Pd\);/.test(g), 'each column slides its runs by a whole number of cells per loop');
  const mod = (a, b) => a - b * Math.floor(a / b);
  let worst = 0, frozen = true;
  for (let S = 0; S <= 6; S++) for (let SV = 0; SV <= 3; SV++) for (const h of [0, .2, .49, .5, .77, .999]) for (const pc of [1, 2, 5]) {
    const Pd = 2 / pc, spd = S + Math.floor(h * (SV + 1)) * Math.sign(S);
    if (!Number.isInteger(spd)) worst = 1;
    if (S === 0 && spd !== 0) frozen = false;
    for (const y of [-1, -.37, 0, .61, .999]) { const ly = ph => mod(y + 1 + ph * spd * Pd + .3 * Pd, Pd), dd = Math.abs(ly(1) - ly(0)); worst = Math.max(worst, Math.min(dd, Pd - dd)); }
  }
  ok(worst < 1e-9, `every run is back where it started at the end of the loop (worst gap ${worst.toExponential(1)})`);
  ok(frozen, 'a speed of 0 holds every run still, whatever the variety');
  // the run's shape, ported: a round head at the leading edge, a tail tapering up from it, fitting its cell
  const dcRun = (x, y, L, rw) => { const head = Math.hypot(x, y - rw) - rw, t = Math.min(Math.max((y - rw) / (L - rw), 0), 1), cy = Math.min(Math.max(y, rw), L), tail = Math.hypot(x, y - cy) - (rw * .72 + (rw * .18 - rw * .72) * t); return Math.min(head, tail); };
  ok(/float head = length\(vec2\(q\.x, q\.y - rw\)\) - rw;/.test(g) && /mix\(rw\*\.72, rw\*\.18, t\)/.test(g), 'the shader draws the head and tail this model ports');
  const rw = .05, L = .4;
  ok(Math.abs(dcRun(0, 0, L, rw)) < 1e-12 && Math.abs(dcRun(0, rw, L, rw) + rw) < 1e-12, 'the head\'s bottom is the run\'s leading edge');
  ok(Math.abs(dcRun(0, L + rw * .18, L, rw)) < 1e-12 && dcRun(0, L + rw * .2, L, rw) > 0, 'the tail ends a hair past its length');
  ok(dcRun(rw * .71, rw * 1.5, L, rw) < 0 && dcRun(rw * .3, L * .95, L, rw) > 0, 'the tail is widest by the head and tapers toward its tip');
  ok(/rw = min\(u_runW\*cw, \.4\*Pd\), L = min\(max\(u_runLen\*Pd, 2\.2\*rw\), Pd - \.2\*rw\)/.test(g), 'the run is capped to fit its cell');
  let fits = true;
  for (const Pd of [2 / 6, 1, 2]) for (const cw of [.03, .2, 1.78]) for (const rl of [P('runLen')[2], .45, P('runLen')[3]]) for (const rws of [P('runW')[2], P('runW')[3]]) {
    const w = Math.min(rws * cw, .4 * Pd), Lc = Math.min(Math.max(rl * Pd, 2.2 * w), Pd - .2 * w);
    if (Lc + w * .18 > Pd + 1e-12 || Lc < 2 * w - 1e-12) fits = false;
  }
  ok(fits, 'at every slider extreme the run (head and tail) fits inside its cell, so looking one cell up finds all of it');
  ok(/min\(dcRun\(vec2\(x, ly\), L, rw\), dcRun\(vec2\(x, ly - Pd\), L, rw\)\)/.test(g), 'the glow under a head that crosses into the cell below is found too');
  // neighbouring columns: a run's glow fades out before the next-but-one column replaces it in the search
  ok(/for\(int jj = -1; jj <= 1; jj\+\+\)/.test(g) && /float reach = 1\. - smoothstep\(cw, 1\.5\*cw, abs\(p\.x - \(ci \+ \.5\)\*cw \+ asp\)\);/.test(g) && /\*reach;\n/.test(g), 'runs in the columns either side are looked at, their glow fading to nothing by the edge of the search');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  ok(1 - ss(1, 1.5, 1.5) === 0 && 1 - ss(1, 1.5, 1) === 1, 'the glow is whole within a column of its own and gone by one and a half (no seam)');
  ok(P('runW')[3] + .25 * P('wobble')[3] < 1, 'even the widest, most wobbly run stays inside its own column and the neighbours searched');
  // wood grain: the marbling wave comb, shown in soft patches
  ok(/vec2 w = p - D\*u_wave\*sin\(u_waveFreq\*PI\*dot\(p, Nn\) \+ T\*floor\(u_grainCycles \+ \.5\)\);/.test(g), 'the grain is bent by a wave comb that slides along the grain, waving across it');
  ok(/1\. - smoothstep\(1\. - u_patchSoft, 1\., d\)/.test(g) && !/smoothstep\(1\., 1\. - /.test(g), 'patch edges fade with smoothstep\'s edges in order (reversed edges are undefined in GLSL)');
  ok(/const vec2 DC_CORNER\[6\]/.test(g) && /DC_CORNER\[i\]\*vec2\(asp, 1\.\)\*\.92/.test(g), 'corner patches sit in the four corners, then the side middles');
  ok(/float fine = smoothstep\(\.6, \.2, gw\)/.test(g) && /\*fine;/.test(g), 'grain finer than a pixel settles to its average instead of shimmering');
  ok(/vec4 col = bgOver\(vec4\(background\(gl_FragCoord\.xy\/uRes\), 1\.\), cur, u_cover\);/.test(g) && P('cover')[2] === 0, 'the curtain can be lifted to leave only the runs and grain over a clear ground');
  // presets
  const B = R.BANKS.dripCurtain, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.dripCurtain.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Night curtain,Neon drizzle,Wood-grain corners,Pale wash,Grain halo,Clear drips', 'the presets the issue asks for (night curtain, neon drizzle, wood-grain corners, pale wash) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([0, 1, 2].every(k => B.some(b => b.p.grainPlace === k)) && B.some(b => b.p.patches === 0) && B.some(b => b.p.grainRing === 1), 'between them the presets show every patch placement, rings, and no grain at all');
  ok(B.some(b => b.bg.mode === 2 && b.p.cover === 0), 'one preset is runs alone on a clear ground, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => flat(b.p.curtainPos) && flat(b.p.curtainSpan) && flat(b.p.runPos) && flat(Math.abs(b.p.runStep)) && flat(b.p.grainPos) && flat(b.p.grainLinePos)), 'curtain, run and grain colours land exactly on palette stops: flat colours');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
  const mo = R.MOTION_DEFS.dripCurtain.join('\n');
  ok(/Glow pulse \| p\.glow sin 2/.test(mo) && /Grain swell \| p\.wave sin 1/.test(mo), 'motion sets pulse the glow and swell the grain, whole cycles per loop');
}

section('ribbons');
{
  const sc = R.SCENES.ribbons, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['path', 'ribbons', 'focusX', 'focusY', 'size', 'stretch', 'squash', 'angle', 'spread', 'sizeStep', 'width', 'pinch', 'twists', 'twistPhase', 'roll', 'wave', 'waves', 'waveCycles', 'spin', 'segments', 'gloss', 'sheen', 'backDark', 'lineW', 'frontPos', 'backPos', 'sheenPos', 'ribbonStep']) ok(!!P(id), `has a ${id} control`);
  ok(/loop · figure-eight · S-curve/.test(P('path')[1]) && P('path')[3] === 2 && P('ribbons')[2] === 1 && P('ribbons')[3] === 3, 'three closed paths, one to three ribbons');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') < g.indexOf('for(int jj'), 'pixel width taken once, before the ribbon loop');
  // seamless: three clocks, each a whole number of turns; whole twists and whole waves round a closed path
  const Ts = g.match(/\bT\*[^,;)]*/g) || [];
  ok(Ts.length === 3 && ['T*floor(u_roll + .5', 'T*floor(u_waveCycles + .5', 'T*floor(u_spin + .5'].every(t => Ts.includes(t)), 'the twist rolls, the wave travels and the path turns whole turns per loop (no other clock)');
  ok(/rbOff = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/\bpal\(rbOff \+ /g) || []).length === 3 && (g.match(/\bpal\(/g) || []).length === 3, 'every colour comes from the palette, flowing whole turns');
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && /vec2 B = F \+ M\*\(nd\.xy\*sc\)/.test(g), 'every path wraps round the shared focal point');
  // the paths, ported: closed, with the derivatives the shader uses for the wave's normal
  const node = (pth, th, sq = .45) => pth === 0 ? [[Math.cos(th), Math.sin(th) * sq, -Math.sin(th)], [-Math.sin(th), Math.cos(th) * sq]]
    : pth === 1 ? [[Math.sin(th), .5 * Math.sin(2 * th), Math.cos(th)], [Math.cos(th), Math.cos(2 * th)]]
    : [[Math.sin(th), .45 * Math.sin(3 * th + .5), Math.cos(th)], [Math.cos(th), 1.35 * Math.cos(3 * th + .5)]];
  ok(/return vec3\(cos\(th\), sin\(th\)\*u_squash, -sin\(th\)\)/.test(g) && /return vec3\(sin\(th\), \.5\*sin\(2\.\*th\), cos\(th\)\)/.test(g) && /return vec3\(sin\(th\), \.45\*sin\(3\.\*th \+ \.5\), cos\(th\)\)/.test(g), 'the shader\'s three paths are the ones modelled here');
  let derErr = 0, closeErr = 0, maxXY = 0;
  for (const pth of [0, 1, 2]) for (let i = 0; i <= 200; i++) {
    const th = i / 200 * 2 * Math.PI, e = 1e-5, [a] = node(pth, th + e), [b] = node(pth, th - e), [pt, d] = node(pth, th);
    derErr = Math.max(derErr, Math.abs((a[0] - b[0]) / (2 * e) - d[0]), Math.abs((a[1] - b[1]) / (2 * e) - d[1]));
    maxXY = Math.max(maxXY, Math.abs(pt[0]), Math.abs(pt[1] / 1));
    if (i === 200) { const [p0] = node(pth, 0); closeErr = Math.max(closeErr, ...pt.map((v, k) => Math.abs(v - p0[k]))); }
  }
  ok(/der = vec2\(-sin\(th\), cos\(th\)\*u_squash\);/.test(g) && /der = vec2\(cos\(th\), cos\(2\.\*th\)\);/.test(g) && /der = vec2\(cos\(th\), 1\.35\*cos\(3\.\*th \+ \.5\)\);/.test(g), 'the shader\'s derivatives are the ones modelled here');
  ok(derErr < 1e-6, `each path's derivative is exact, so the wave pushes straight out from the band (worst ${derErr.toExponential(1)})`);
  ok(closeErr < 1e-9, 'every path closes on itself (the last node is the first)');
  ok(maxXY <= 1 + 1e-9 && /if\(length\(p - F\) > length\(sc\) \+ wv \+ \.5\*u_width\*rbFit \+ u_lineW \+ px\) continue;/.test(g), 'every path stays inside its unit box, so the skip radius never clips a ribbon');
  // crossings: where a path meets itself, the two strands are at different depths and far apart along the path
  for (const pth of [1, 2]) {
    const pts = Array.from({length: 1500}, (_, i) => { const s = i / 1500; return [s, node(pth, s * 2 * Math.PI)[0]]; });
    let minDz = Infinity, minDs = Infinity, found = 0;
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
      const [sa, A] = pts[a], [sb, B] = pts[b], ds = Math.abs(((sa - sb + .5) % 1 + 1) % 1 - .5);
      if (ds < .1 || Math.hypot(A[0] - B[0], A[1] - B[1]) > .004) continue;
      found++; minDz = Math.min(minDz, Math.abs(A[2] - B[2])); minDs = Math.min(minDs, ds);
    }
    ok(found > 0 && minDz > .3, `${['', 'figure-eight', 'S-curve'][pth]}: where it crosses itself one strand is clearly in front (depth gap ${minDz.toFixed(2)})`);
    ok(minDs > .08, `${['', 'figure-eight', 'S-curve'][pth]}: crossing strands are ${minDs.toFixed(2)} of the path apart, more than the same-strand window (.08)`);
  }
  ok(/abs\(fract\(a\.y - b\.y \+ \.5\) - \.5\) < \.08/.test(g), 'the same-strand window is the one modelled');
  // twist and wave: whole numbers round the path, so width, face and wave all meet at the seam
  ok(/float rbTw\(float s, float j\)\{ return TAU\*floor\(u_twists \+ \.5\)\*s \+/.test(g) && /\(u_pinch \+ \(1\. - u_pinch\)\*abs\(cos\(rbTw\(s, j\)\)\)\)/.test(g), 'width is |cos| of a whole number of twists round the path, never below the pinch');
  ok(/vec3 base = c >= 0\. \? pal\(rbOff \+ u_frontPos/.test(g) && /\*\(1\. - u_backDark\)/.test(g), 'the face showing is the front or the darker back, by the sign of cos(twist)');
  let seam = 0;
  for (let tw = 0; tw <= 8; tw++) for (const c0 of [0, .7, 2.9]) { const f = s => Math.cos(2 * Math.PI * tw * s + c0); seam = Math.max(seam, Math.abs(f(1) - f(0))); }
  for (let K = 1; K <= 12; K++) for (const ph of [0, 1.3]) { const w = s => Math.sin(2 * Math.PI * K * s - ph); seam = Math.max(seam, Math.abs(w(1) - w(0))); }
  ok(seam < 1e-9 && /sin\(TAU\*K\*s - wph \+ j\*2\.1\)/.test(g), 'twist (width and face) and wave are continuous across the path\'s seam');
  // the two nearest strands, ported: order of arrival doesn't matter
  const same = (a, ja, b, jb) => ja === jb && Math.abs((((a[1] - b[1] + .5) % 1) + 1) % 1 - .5) < .08;
  const hit = (H, c, j) => {
    if (same(c, j, H.h1, H.j1)) { if (c[3] - c[2] > H.h1[3] - H.h1[2]) H.h1 = c; return; }
    if (c[0] > H.h1[0]) { if (!same(H.h1, H.j1, H.h2, H.j2) || H.h1[0] > H.h2[0]) { H.h2 = H.h1; H.j2 = H.j1; } H.h1 = c; H.j1 = j; return; }
    if (same(c, j, H.h2, H.j2)) { if (c[3] - c[2] > H.h2[3] - H.h2[2]) H.h2 = c; return; }
    if (c[0] > H.h2[0]) { H.h2 = c; H.j2 = j; }
  };
  ok(/if\(rbSame\(c, j, h1, j1\)\)\{ if\(c\.w - c\.z > h1\.w - h1\.z\) h1 = c; return; \}/.test(g) && /if\(c\.x > h1\.x\)\{ if\(!rbSame\(h1, j1, h2, j2\) \|\| h1\.x > h2\.x\)\{ h2 = h1; j2 = j1; \} h1 = c; j1 = j; return; \}/.test(g), 'the shader keeps strands the way this model does');
  const cands = [[[.9, .10, .02, .05], 0], [[.92, .11, .01, .05], 0], [[.88, .09, .04, .05], 0], [[-.8, .62, .03, .05], 0], [[-.79, .61, .02, .05], 0], [[.2, .4, .01, .05], 1]];
  let stable = true, rng = 7;
  const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  for (let trial = 0; trial < 300; trial++) {
    const order = cands.slice().sort(() => rand() - .5), H = {h1: [-1e9, 0, 1e9, 0], j1: -1, h2: [-1e9, 0, 1e9, 0], j2: -1};
    for (const [c, j] of order) hit(H, c, j);
    if (!(H.j1 === 0 && Math.abs(H.h1[1] - .11) < 1e-9 && H.j2 === 1)) stable = false;
  }
  ok(stable, 'in any order of arrival, the nearest strand is on top (the sample deepest inside it) and the next ribbon below it, not another bit of the same strand');
  // narrow frames: the ribbons shrink to fit across them
  ok(/rbFit = min\(1\., asp\);/.test(g) && /u_size\*rbFit\*/.test(g) && /\.5\*u_width\*rbFit\*\(/.test(g) && /wv = u_wave\*rbFit/.test(g), 'in a narrow frame the paths, widths and waves all scale down together');
  // presets
  const B = R.BANKS.ribbons, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.ribbons.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Black banner,Blue streamer,Twin ribbons,Satin loop,Triple streamers,Twisting eight', 'the presets the issue asks for (black banner, blue streamer, twin ribbons, satin loop) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([0, 1, 2].every(k => B.some(b => b.p.path === k)) && [1, 2, 3].every(k => B.some(b => b.p.ribbons === k)), 'between them the presets show every path and one, two and three ribbons');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => flat(b.p.frontPos) && flat(b.p.backPos) && flat(b.p.sheenPos) && flat(Math.abs(b.p.ribbonStep))), 'front, back and sheen colours (and the step per ribbon) land exactly on palette stops: flat colours');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
  const mo = R.MOTION_DEFS.ribbons.join('\n');
  ok(/Wave swell \| p\.wave sin 1/.test(mo) && /Width breathe \| p\.width sin 2/.test(mo), 'motion sets swell the wave and breathe the width, whole cycles per loop');
}

section('drops & splatter');
{
  const sc = R.SCENES.drops, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['mode', 'focusX', 'focusY', 'size', 'stretch', 'sizeVar', 'cols', 'rows', 'rowGap', 'hangY', 'falls', 'swell', 'colJitter', 'seeds', 'arms', 'turns', 'inner', 'outer', 'taper', 'slide', 'spin', 'wobble', 'wobbleWaves', 'bursts', 'spread', 'droplets', 'reach', 'splash', 'rate', 'pop', 'hold', 'onBeat', 'beats', 'gloss', 'shade', 'lineW', 'dropPos', 'dropStep']) ok(!!P(id), `has a ${id} control`);
  ok(/hanging · seed stream · splatter/.test(P('mode')[1]) && P('mode')[3] === 2, 'three behaviours: hanging, seed stream, splatter');
  ok(P('onBeat')[6] === 'bool' && sc.groups.onBeat === 'Beat' && sc.groups.beats === 'Beat', 'a Beat option fires the bursts on kicks');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') < g.indexOf('if(md < .5)'), 'pixel width taken once, before the behaviours branch');
  const Ts = g.match(/\bT\*[^,;)]*/g) || [];
  ok(Ts.length === 1 && Ts[0] === 'T*floor(u_spin + .5', 'the stream turns whole turns per loop (no other free clock)');
  ok(/float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/\bpal\(off \+ u_dropPos \+ /g) || []).length === 3 && (g.match(/\bpal\(/g) || []).length === 3, 'every colour comes from the palette, flowing whole turns');
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && /vec2 c = F \+ rho\*er/.test(g) && /vec2 cB = F \+ rad\*/.test(g), 'the stream and the bursts centre on the shared focal point');
  // the teardrop, ported: an exact distance (checked against the outline sampled densely)
  const tear = (x, y, r, h) => {
    x = Math.abs(x); const s = r / h, c = Math.sqrt(1 - s * s), vx = x, vy = y - h, t = vx * s - vy * c;
    if (t < 0) return Math.hypot(vx, vy);
    if (t > h * c) return Math.hypot(x, y) - r;
    return vx * c + vy * s;
  };
  ok(/float t = dot\(v, vec2\(s, -c\)\);/.test(g) && /if\(t < 0\.\) return length\(v\);/.test(g) && /if\(t > h\*c\) return length\(q\) - r;/.test(g) && /return dot\(v, vec2\(c, s\)\);/.test(g), 'the shader\'s teardrop is the one modelled here');
  let worst = 0, signOk = true;
  for (const [r, h] of [[.05, .051], [.05, .115], [.03, .15], [.1, .5]]) {
    const al = Math.asin(r / h), tp = [r * Math.cos(al), r * Math.sin(al)], outline = [];   // right tangent point (bulb centre at origin)
    for (let i = 0; i <= 3000; i++) { const a = al - i / 3000 * (Math.PI + 2 * al); outline.push([r * Math.cos(a), r * Math.sin(a)]); }
    for (let i = 0; i <= 3000; i++) { const u = i / 3000; outline.push([tp[0] * (1 - u), tp[1] + (h - tp[1]) * u]); }
    const inside = (x, y) => Math.hypot(x, y) < r || (y > tp[1] && y < h && Math.abs(x) < tp[0] * (h - y) / (h - tp[1]));
    for (let k = 0; k < 400; k++) {
      const x = Math.sin(k * 12.9898) * 2 * h, y = (Math.sin(k * 78.233) * .5 + .2) * 3 * h, d = tear(x, y, r, h);
      let best = Infinity; for (const [ox, oy] of outline) best = Math.min(best, Math.hypot(Math.abs(x) - ox, y - oy));
      if (d > 0) worst = Math.max(worst, Math.abs(d - best) / r);
      else if (-d > best + 1e-3 * r) signOk = false;   // inside it never overstates the distance to the edge
      if (Math.abs(d) > 1e-3 * r && (d < 0) !== inside(x, y)) signOk = false;
    }
  }
  ok(signOk && worst < 2e-3, `inside is negative and never overstated; outside, the teardrop distance is exact, so edges antialias evenly (worst ${worst.toExponential(1)} of the size)`);
  ok(tear(0, 0, .05, .1) === -.05 && tear(0, .1, .05, .1) === 0 && tear(.05, 0, .05, .1) > -1e-12 && tear(0, .2, .05, .1) > 0, 'centre inside by the radius, tip and rim on the outline, beyond the tip outside');
  ok(/h = r\*\(1\.001 \+ u_stretch/.test(g) && /r\*\(1\.001 \+ u_stretch\)/.test(g) && /R\*\(1\.001 \+ u_stretch\)/.test(g), 'the tip always sits beyond the bulb (h > r), so the cone is defined');
  // hanging, ported: swell from nothing at the hang point, let go, fall clear of the frame
  const hang = (ph, R, y0, sw, st) => {
    if (ph < sw) { const u = ph / sw, r = R * Math.pow(u, .6), h = r * (1.001 + st * (.4 + .6 * u)); return {r, h, yc: y0 - h}; }
    const tf = (ph - sw) / (1 - sw), h = R * (1.001 + st); return {r: R, h, yc: y0 - h - tf * tf * (y0 + 1.6 + h + 2 * R)};
  };
  ok(/if\(ph < u_swell\)\{ float u = ph\/u_swell; r = R\*pow\(u, \.6\); h = r\*\(1\.001 \+ u_stretch\*\(\.4 \+ \.6\*u\)\); yc = y0 - h; \}/.test(g)
    && /else \{ float tf = \(ph - u_swell\)\/\(1\. - u_swell\); r = R; h = R\*\(1\.001 \+ u_stretch\); yc = y0 - h - tf\*tf\*\(y0 \+ 1\.6 \+ h \+ 2\.\*R\); \}/.test(g), 'the shader\'s hanging drop is the one modelled here');
  ok(/float ph = fract\(uPhase\*fl \+ hash11\(hs \+ 4\.1\)\)/.test(g), 'each drop falls a whole number of times per loop');
  let jump = 0, clear = true, born = true;
  for (const R of [.005, .045, .15]) for (const y0 of [.4, 1, 1.2]) for (const sw of [.2, .7, .95]) for (const st of [0, 1.3, 4]) {
    const a = hang(sw - 1e-7, R, y0, sw, st), b = hang(sw, R, y0, sw, st);
    jump = Math.max(jump, Math.abs(a.r - b.r), Math.abs(a.h - b.h), Math.abs(a.yc - b.yc));
    const e = hang(1 - 1e-9, R, y0, sw, st); if (e.yc + e.h > -1.5) clear = false;   // the tip is out of the frame (with room for zoom)
    if (hang(0, R, y0, sw, st).r !== 0) born = false;
  }
  ok(jump < 1e-5, 'letting go is smooth: size, tip and height carry straight from swelling into falling');
  ok(clear && born, 'a drop has fallen out of the frame before the next appears, and the next starts from nothing: the loop is seamless');
  ok(/float R = min\(u_size\*\(1\. - u_sizeVar\*hash11\(hs \+ 2\.7\)\), cw\);/.test(g) && /u_colJitter\*cw\*\.3\*/.test(g) && /for\(int jj = -1; jj <= 1; jj\+\+\)/.test(g)
    && .3 + 1 - .5 < 1, 'a drop is at most a column wide and jitters under a third of one, so it never reaches past the next column (only three are checked)');
  // seed stream, ported: whole spacings per loop, fading in and out at the ends
  const seeds = (uPhase, N, sl) => Array.from({length: N}, (_, m) => { const s = (((m + uPhase * sl) / N) % 1 + 1) % 1; return s; });
  ok(/float s = fract\(\(fm \+ uPhase\*sl\)\/N\);/.test(g), 'the shader\'s seed positions are the ones modelled here');
  let setErr = 0;
  for (const N of [4, 24, 48]) for (let sl = -8; sl <= 8; sl++) {
    const A = seeds(0, N, sl).sort((x, y) => x - y), B2 = seeds(1, N, sl).sort((x, y) => x - y);
    setErr = Math.max(setErr, ...A.map((v, i) => Math.min(Math.abs(v - B2[i]), 1 - Math.abs(v - B2[i]))));
  }
  ok(setErr < 1e-9, 'after one loop every seed sits where another started: the stream is seamless');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const env = s => ss(0, .06, s) * (1 - ss(.94, 1, s));
  ok(/\*smoothstep\(0\., \.06, s\)\*\(1\. - smoothstep\(\.94, 1\., s\)\)/.test(g) && env(0) === 0 && env(1) === 0 && env(.5) === 1, 'a seed shrinks to nothing at both ends of the stream, so wrapping round never pops');
  ok(/col = dsDrop\(col, p, c, -dir\*dirn,/.test(g), 'seeds point their tips back along the way they slide');
  // splatter: each burst starts from nothing, fades to nothing, and restarts at a site keyed by its cycle
  const burst = (uPhase, b, RT, beat, beats) => {
    const cyc = beat ? uPhase * beats : uPhase * RT + ((Math.sin(b * 3.1 + .4) * 43758.5453) % 1 + 1) % 1, ph = cyc - Math.floor(cyc);
    return {ph, key: beat ? Math.floor(cyc) : Math.floor(cyc) % RT};
  };
  ok(/float cyc = u_onBeat > \.5 \? uPhase\*floor\(u_beats \+ \.5\) : uPhase\*RT \+ hash11\(b\*3\.1 \+ \.4\);/.test(g) && /key = u_onBeat > \.5 \? floor\(cyc\) : mod\(floor\(cyc\), RT\);/.test(g), 'the shader\'s burst clock is the one modelled here');
  let keyOk = true;
  for (let RT = 1; RT <= 4; RT++) for (let b = 0; b < 6; b++) { const a = burst(0, b, RT, false), z = burst(1 - 1e-9, b, RT, false), w = burst(1, b, RT, false); if (w.key !== a.key || Math.abs(w.ph - a.ph) > 1e-9 || z.key < 0 || z.key >= RT) keyOk = false; }
  for (let beats = 1; beats <= 32; beats++) { const z = burst(1 - 1e-9, 0, 1, true, beats); if (burst(0, 0, 1, true, beats).key !== 0 || z.key !== beats - 1) keyOk = false; }
  ok(keyOk, 'after one loop each burst is back at the same site and moment (on the beat: one burst per beat, sites cycling)');
  const pop = 8, hold = .6, grow = ph => 1 - Math.exp(-2 * ph * pop), fade = ph => 1 - ss(hold, 1, ph), e = ph => 1 - Math.exp(-ph * pop);
  ok(/float e = 1\. - exp\(-ph\*u_pop\), grow = 1\. - exp\(-2\.\*ph\*u_pop\), fade = 1\. - smoothstep\(u_hold, 1\., ph\);/.test(g) && grow(0) === 0 && e(0) === 0 && fade(1) === 0 && fade(0) === 1,
    'a burst starts with no splash and no droplets and has faded away when it restarts');
  ok(/rr = u_splash\*RF\*\.35\*sqrt\(e\)\*/.test(g) && /\*grow\*\(1\. - \.55\*spray\)/.test(g) && /, base, fade, px\);\n      \}/.test(g), 'the splash and every droplet scale with the burst and share its fade');
  ok(/if\(length\(q\) > RF\*1\.3 \+ u_size\*\(2\. \+ u_stretch\) \+ px\) continue;/.test(g) && 1.25 * 1 < 1.3 && .35 * 1.34 < 1.3, 'the skip radius covers the furthest spray dot and the widest splash');
  ok(/col = dsDrop\(col, p, cB \+ dir\*dist\*\(1\. \+ \.25\*spray\), -dir,/.test(g), 'droplets point their tips back at the splash they flew from');
  // presets
  const B = R.BANKS.drops, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.drops.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Cream rain,Seed swirl,Blood splatter,Beat bursts,Ink rain,Gold seed spiral', 'the presets the issue asks for (cream rain, seed swirl, blood splatter, beat bursts) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([0, 1, 2].every(k => B.some(b => b.p.mode === k)) && B.some(b => b.p.onBeat === 1), 'between them the presets show all three behaviours and the beat bursts');
  const blood = B.find(b => b.name === 'Blood splatter'), hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  { const [r, gg, bb] = hx(blood.pal.stops[Math.round(blood.p.dropPos * 6) % 6]); ok(r > 150 && gg < 40 && bb < 60, 'blood splatter is red'); }
  ok(B.filter(b => b.bg.mode === 2).length >= 2, 'presets on clear grounds, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => flat(b.p.dropPos) && flat(Math.abs(b.p.dropStep))), 'drop colours (and the step per row, arm or burst) land exactly on palette stops: flat colours');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
}
section('gems');
{
  const sc = R.SCENES.gems, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['focusX', 'focusY', 'count', 'shape', 'facets', 'size', 'sizeVar', 'elong', 'place', 'ring', 'lean', 'tiltX', 'turns', 'bob', 'bobCycles', 'rainFalls', 'poly', 'polySize', 'polyLift', 'polyTilt', 'polyTurns', 'tumble', 'gloss', 'inner', 'lineW', 'glow', 'polyGlow', 'glowW', 'polyDark', 'crystalPos', 'crystalStep', 'rimPos', 'glowPos', 'polyPos', 'edgePos']) ok(!!P(id), `has a ${id} control`);
  ok(/bipyramid · shard · mixed/.test(P('shape')[1]) && /none · icosahedron · dodecahedron/.test(P('poly')[1]) && P('facets')[2] === 3 && P('facets')[3] === 8, 'bipyramid and shard crystals (3–8 facets), and an icosahedron or dodecahedron');
  ok(/upper third/.test(P('place')[1]) && P('place')[5] === 0 && /mix\(\.42, \.85, hash11/.test(g), 'crystals sit in the upper third by default');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > g.indexOf('vec3 image(') && g.indexOf('fwidth') < g.indexOf('if(pk > .5)'), 'pixel width taken once, before any branch');
  const Ts = (g.match(/\bT\*[^,;)]*/g) || []).sort();
  ok(Ts.join('|') === ['T*floor(u_bobCycles + .5', 'T*floor(u_polyTurns + .5', 'T*floor(u_tumble + .5', 'T*floor(u_turns + .5'].join('|'), 'crystals turn and bob, the polyhedron turns and tumbles, all whole cycles per loop (no other clock)');
  ok(/gmOff = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/\bpal\(gmOff \+ /g) || []).length === 5 && (g.match(/\bpal\(/g) || []).length === 5, 'every colour comes from the palette, flowing whole turns');
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && /vec2 c = F \+ vec2\(0\., u_polyLift\);/.test(g) && /c = F \+ vec2\(cos\(a\), sin\(a\)\)\*u_ring\*fit;/.test(g), 'the polyhedron and the crystal ring sit on the shared focal point');
  // geometry, ported
  const vecs = name => [...g.match(new RegExp('const vec3 ' + name + '\\[\\d+\\] = vec3\\[\\d+\\]\\(([^;]*)\\);'))[1].matchAll(/vec3\(([^)]*)\)/g)].map(m => m[1].split(',').map(Number));
  const ICO = vecs('GM_ICO'), DOD = vecs('GM_DOD');
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plane = (kind, nf, i, L, rho) => {
    if (kind > 2.5) return [ICO[i], .7946545 * L];
    if (kind > 1.5) return [DOD[i], .7946545 * L];
    const j = Math.floor(i / nf), k = i - j * nf, m = 2 * Math.PI * (k + .5) / nf, c = Math.cos(Math.PI / nf);
    const K = kind < .5 ? [[-.4 * L, 0], [0, rho], [.6 * L, 0]] : [[-.3 * L, 0], [-.18 * L, rho], [.32 * L, rho], [.5 * L, 0]], A = K[j], B = K[j + 1];
    const dv = B[0] - A[0], dr = (B[1] - A[1]) * c, ln = Math.hypot(dv, dr);
    return [[Math.cos(m) * dv / ln, -dr / ln, Math.sin(m) * dv / ln], (dv * A[1] * c - dr * A[0]) / ln];
  };
  ok(/if\(kind < \.5\)\{ A = j < \.5 \? vec2\(-\.4\*L, 0\.\) : vec2\(0\., rho\); B = j < \.5 \? vec2\(0\., rho\) : vec2\(\.6\*L, 0\.\); \}/.test(g)
    && /else \{ A = j < \.5 \? vec2\(-\.3\*L, 0\.\) : j < 1\.5 \? vec2\(-\.18\*L, rho\) : vec2\(\.32\*L, rho\); B = j < \.5 \? vec2\(-\.18\*L, rho\) : j < 1\.5 \? vec2\(\.32\*L, rho\) : vec2\(\.5\*L, 0\.\); \}/.test(g)
    && /n = vec3\(cos\(m\)\*dv, -dr, sin\(m\)\*dv\)\/ln;\n  return \(dv\*A\.y\*c - dr\*A\.x\)\/ln;/.test(g), 'the shader\'s crystal faces are the ones modelled here');
  ok((g.match(/return \.7946545\*L; \}/g) || []).length === 2 && /m = TAU\*\(k \+ \.5\)\/nf, c = cos\(PI\/nf\);/.test(g), 'the shader\'s polyhedron inradius and facet inset are the ones modelled here');
  ok(/if\(!fr\[f\]\) continue;\n    for\(int b = 0; b < 24; b\+\+\)\{\n      if\(b >= NP\) break;\n      if\(fr\[b\]\) continue;/.test(g), 'the outline distance pairs each front face with each back face, as modelled');
  const NPf = (kind, nf) => kind < .5 ? 2 * nf : kind < 1.5 ? 3 * nf : kind < 2.5 ? 20 : 12;
  ok(/int NP = kind < \.5 \? int\(2\.\*nf\) : kind < 1\.5 \? int\(3\.\*nf\) : kind < 2\.5 \? 20 : 12;/.test(g), 'the shader\'s face counts are the ones modelled here');
  // the corners of each solid: where three faces meet and every face holds
  const corners = (kind, nf, L, rho) => {
    const pl = Array.from({length: NPf(kind, nf)}, (_, i) => plane(kind, nf, i, L, rho)), out = [];
    for (let a = 0; a < pl.length; a++) for (let b = a + 1; b < pl.length; b++) for (let c = b + 1; c < pl.length; c++) {
      const [na, da] = pl[a], [nb, db] = pl[b], [nc, dc] = pl[c], det = dot(na, cross(nb, nc));
      if (Math.abs(det) < 1e-9) continue;
      const x = cross(nb, nc).map(v => v * da), y = cross(nc, na).map(v => v * db), z = cross(na, nb).map(v => v * dc), X = x.map((v, i) => (v + y[i] + z[i]) / det);
      if (pl.every(([n, d]) => dot(n, X) <= d + 1e-6) && !out.some(o => len(sub(o, X)) < 1e-5)) out.push(X);
    }
    return {pl, out};
  };
  { const {pl, out} = corners(2, 0, 1, 0), fv = pl.map(([n, d]) => out.filter(X => Math.abs(dot(n, X) - d) < 1e-6).length);
    ok(out.length === 12 && out.every(X => Math.abs(len(X) - 1) < 1e-5) && fv.every(k => k === 3), 'icosahedron: 20 triangular faces meeting at 12 corners, all on the unit sphere (size is its corner radius)'); }
  { const {pl, out} = corners(3, 0, 1, 0), fv = pl.map(([n, d]) => out.filter(X => Math.abs(dot(n, X) - d) < 1e-6).length);
    ok(out.length === 20 && out.every(X => Math.abs(len(X) - 1) < 1e-5) && fv.every(k => k === 5), 'dodecahedron: 12 pentagonal faces meeting at 20 corners, all on the unit sphere'); }
  let crystOk = true;
  for (const kind of [0, 1]) for (let nf = 3; nf <= 8; nf++) {
    const {pl, out} = corners(kind, nf, 1, .3), rings = kind ? 2 : 1;
    if (out.length !== 2 + rings * nf) crystOk = false;
    const want = [[0, kind ? -.3 : -.4, 0], [0, kind ? .5 : .6, 0]];
    for (const [v, r] of (kind ? [[-.18, .3], [.32, .3]] : [[0, .3]])) for (let k = 0; k < nf; k++) want.push([r * Math.cos(2 * Math.PI * k / nf), v, r * Math.sin(2 * Math.PI * k / nf)]);
    if (!want.every(W => out.some(X => len(sub(W, X)) < 1e-6))) crystOk = false;
  }
  ok(crystOk, 'every crystal (bipyramid or shard, 3–8 facets) is a closed solid whose corners are its two points and its rings of facet corners');
  // the ray cast, ported: the outline distance and the facet edge distance
  const rot = (lean, tilt, spin) => v => {
    let [x, y, z] = v, c = Math.cos(spin), s = Math.sin(spin);[x, z] = [c * x + s * z, -s * x + c * z];
    c = Math.cos(tilt); s = Math.sin(tilt);[y, z] = [c * y - s * z, s * y + c * z];
    c = Math.cos(lean); s = Math.sin(lean);[x, y] = [c * x - s * y, s * x + c * y];
    return [x, y, z];
  };
  ok(/mat3 M = gmRz\(u_lean\*\(2\.\*hash11\(i\*7\.7 \+ \.3\) - 1\.\)\)\*gmRx\(u_tiltX\)\*gmRy\(spin\);/.test(g) && /mat3 gmRx\(float a\)\{ float c = cos\(a\), s = sin\(a\); return mat3\(1\., 0\., 0\., 0\., c, s, 0\., -s, c\); \}/.test(g), 'the shader\'s crystal rotation is the one modelled here');
  const cast = (pl, M, q) => {
    const W = pl.map(([n, d]) => [M(n), d]);
    let zf = 1e9, nF = null; const zs = [], gr = [], fr = [];
    for (const [n, d] of W) { const nz = n[2] >= 0 ? Math.max(n[2], 1e-4) : Math.min(n[2], -1e-4), z = (d - n[0] * q[0] - n[1] * q[1]) / nz; zs.push(z); gr.push([-n[0] / nz, -n[1] / nz]); fr.push(n[2] >= 0); if (n[2] >= 0 && z < zf) { zf = z; nF = n; } }
    let ds = -1e9;
    for (let f = 0; f < W.length; f++) if (fr[f]) for (let b = 0; b < W.length; b++) if (!fr[b]) ds = Math.max(ds, (zs[b] - zs[f]) / Math.max(Math.hypot(gr[b][0] - gr[f][0], gr[b][1] - gr[f][1]), 1e-6));
    let ef = 1e9; const Pt = [q[0], q[1], zf];
    for (const [n, d] of W) { if (n === nF) continue; const cn = dot(n, nF); ef = Math.min(ef, (d - dot(n, Pt)) / Math.sqrt(Math.max(1 - cn * cn, 1e-6))); }
    return {ds, ef, Pt, nF, W};
  };
  ok(/ds = max\(ds, \(zs\[b\] - zs\[f\]\)\/max\(length\(gr\[b\] - gr\[f\]\), 1e-6\)\);/.test(g) && /zs\[i\] = \(d - dot\(n\.xy, q\)\)\/nz; gr\[i\] = -n\.xy\/nz; fr\[i\] = n\.z >= 0\.;/.test(g)
    && /ef = min\(ef, \(d - dot\(n, P\)\)\/sqrt\(max\(1\. - cn\*cn, 1e-6\)\)\);/.test(g), 'the shader\'s ray cast is the one modelled here');
  const hull = pts => {                            // monotone chain, counter-clockwise
    const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const p of s) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 1e-12) lo.pop(); lo.push(p); }
    for (const p of s.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 1e-12) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  };
  const segD = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2))); return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t); };
  let lowOk = true, nearExact = 0, inOk = true, edgeErr = 0, rng = 11, cases = 0;
  const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  for (const [kind, nf, L, rho] of [[0, 6, .26, .065], [1, 6, .26, .065], [0, 3, .3, .1], [1, 8, .2, .05], [2, 0, .3, 0], [3, 0, .3, 0]]) {
    const {pl, out} = corners(kind, nf, L, rho);
    for (let t = 0; t < 12; t++) {
      const M = rot((rand() - .5) * 3, rand() * 1.2, rand() * 6.3), H = hull(out.map(X => M(X).slice(0, 2)));
      const mitre = q => Math.max(...H.map((a, i) => { const b = H[(i + 1) % H.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey); return ((q[0] - a[0]) * ey - (q[1] - a[1]) * ex) / l; }));
      for (let s = 0; s < 40; s++) {
        const q = [(rand() - .5) * 2.4 * L, (rand() - .5) * 2.4 * L], {ds, ef, Pt, nF, W} = cast(pl, M, q), m = mitre(q);
        const inside = m < 0, trueOut = inside ? 0 : Math.min(...H.map((a, i) => segD(q, a, H[(i + 1) % H.length])));
        cases++;
        if (inside) {
          if (Math.abs(ds - m) > 1e-6) inOk = false;   // inside: minus the distance to the outline
          // the facet edge distance: to the boundary of the face hit, measured in its plane
          const fc = out.filter(X => Math.abs(dot(nF, M(X)) - W.find(w => w[0] === nF)[1]) < 1e-7).map(M);
          const u = cross(nF, Math.abs(nF[0]) < .9 ? [1, 0, 0] : [0, 1, 0]), un = u.map(v => v / len(u)), vn = cross(nF, un), pr = X => [dot(X, un), dot(X, vn)];
          const F2 = hull(fc.map(pr)), P2 = pr(Pt), bd = Math.min(...F2.map((a, i) => segD(P2, a, F2[(i + 1) % F2.length])));
          edgeErr = Math.max(edgeErr, Math.abs(bd - ef));
        } else {
          if (ds < m - 1e-6 || ds > trueOut + 1e-6) lowOk = false;   // never past the outline, never short of the mitred edges
          if (Math.abs(ds - trueOut) < 1e-6) nearExact++;
        }
      }
    }
  }
  ok(inOk, 'inside a gem the outline distance is exact (antialiased edges, and no false hits)');
  ok(lowOk && nearExact > 0, 'outside, the outline distance lies between the mitred edge lines and the true distance: glow hugs the outline, no streaks off the corners');
  ok(edgeErr < 1e-6, `on the face hit, the facet edge distance is the exact distance to that face's edges (worst ${edgeErr.toExponential(1)})`);
  // rain: whole spans per loop, wrapping out of sight
  ok(/float sp = 2\. \+ 2\.\*\(br \+ u_bob\*fit \+ reach\);\n      c\.y = mod\(hash11\(i\*8\.3 \+ \.5\)\*sp - uPhase\*floor\(u_rainFalls \+ \.5\)\*sp, sp\) - \.5\*sp;/.test(g)
    && /if\(length\(p - c\) > br \+ reach\) continue;/.test(g), 'rain falls whole spans, and a crystal wraps only once it and its glow are out of the frame');
  const md = (a, b) => ((a % b) + b) % b;
  let rainOk = true;
  for (const sp of [2.2, 2.9]) for (const h of [0, .37, .91]) for (let k = 1; k <= 4; k++) if (Math.abs(md(h * sp, sp) - md(h * sp - k * sp, sp)) > 1e-9 && Math.abs(Math.abs(md(h * sp, sp) - md(h * sp - k * sp, sp)) - sp) > 1e-9) rainOk = false;
  ok(rainOk, 'after one loop every raindrop crystal is back where it began');
  ok(/br = \.6\*L \+ rho/.test(g) && .6 >= .6 && .5 <= .6 && .4 <= .6, 'a crystal stays inside its skip radius (its points reach .6 and .5 of its length, its rings its width)');
  // presets
  const B = R.BANKS.gems, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.gems.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Cyan shards,Emerald cluster,Dark icosahedron,Crystal rain,Dodecahedron crown,Shard halo', 'the presets the issue asks for (cyan shards, emerald cluster, dark icosahedron, crystal rain) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([0, 1, 2].every(k => B.some(b => b.p.shape === k)) && [1, 2].every(k => B.some(b => b.p.poly === k)) && [0, 1, 3].every(k => B.some(b => b.p.place === k)), 'between them the presets show every crystal shape, both polyhedra, and the upper third, ring and rain placements');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => ['crystalPos', 'rimPos', 'glowPos', 'polyPos', 'edgePos'].every(k => flat(b.p[k])) && flat(Math.abs(b.p.crystalStep))), 'every colour (and the step per crystal) lands exactly on a palette stop: flat colours');
  const lum = h => { const [r, gg, bb] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return .2126 * r + .7152 * gg + .0722 * bb; };
  ok(B.filter(b => b.p.poly > 0).every(b => lum(b.pal.stops[Math.round(b.p.edgePos * 6) % 6]) > lum(b.pal.stops[Math.round(b.p.polyPos * 6) % 6]) + .3), 'polyhedron presets glow: edges much brighter than the dark faces');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
}
section('mask');
{
  const sc = R.SCENES.mask, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['focusX', 'focusY', 'size', 'tilt', 'mouthW', 'crestTilt', 'plate', 'plateShape', 'plateW', 'plateH', 'eyeSep', 'eyeY', 'eyeW', 'eyeH', 'slant', 'lids', 'lidFold', 'liner', 'blinks', 'blinkDur', 'irisR', 'pupil', 'lookX', 'lookY', 'gaze', 'gazeCx', 'gazeCy', 'lashes', 'lashLen', 'lashCurl', 'lashW', 'brow', 'browY', 'pout', 'mouthY', 'smile', 'upperLip', 'lowerLip', 'bow', 'bowW', 'part', 'teeth', 'talk', 'talks', 'smirk', 'mouthRot', 'lipLine', 'lipGloss', 'lipStep', 'crest', 'crestY', 'crestSep', 'crestLen', 'crestCurl', 'crestW', 'tines', 'rings', 'shade', 'gloss', 'platePos', 'lashPos', 'irisPos', 'lidPos', 'lipPos', 'scleraPos', 'crestPos']) ok(!!P(id), `has a ${id} control`);
  ok(/none · horns · antlers/.test(P('crest')[1]) && /face · eye mask/.test(P('plateShape')[1]), 'an optional crest of horns or antlers, and a face or eye-mask plate');
  for (const d of sc.params.filter(d => d[6] === 'int' && !/^d\dType$/.test(d[0]))) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Details', 'Lips', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok(/const PARAM_GROUPS = \['Shape', 'Layout', 'Details', 'Lips', /.test(html), 'the panel shows Details and Lips groups, after Layout');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > g.indexOf('vec3 image(') && g.indexOf('fwidth') < g.indexOf('if(ck > .5)'), 'pixel width taken once, before any branch');
  const Ts = (g.match(/\bT\*[^,;)]*/g) || []).sort();
  ok(Ts.join('|') === 'T*floor(u_gazeCx + .5|T*floor(u_gazeCy + .5|T*floor(u_talks + .5', 'the gaze drifts and the lips talk on whole-cycle paths (no other clock)');
  ok(/float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/\bpal\(off \+ /g) || []).length === 12 && (g.match(/\bpal\(/g) || []).length === 12, 'every colour comes from the palette, flowing whole turns');
  ok(/vec2 F = vec2\(u_focusX\*asp, u_focusY\);/.test(g) && /float S = u_size\*fit, pl = px\/S, t; vec2 u = rot\(u_tilt\)\*\(p - F\)\/S, m = vec2\(abs\(u\.x\), u\.y\);/.test(g), 'the mask is drawn round the shared focal point, tilted as a whole, mirrored about its centre line, shrinking to fit a narrow frame');
  ok(/D = rot\(u_crestTilt\)\*normalize\(vec2\(\.3, 1\.\)\);/.test(g) && /float mw = \.2\*u_pout\*u_mouthW, mh = \.13\*u_pout;/.test(g), 'the crest tilts and the mouth widens on their own controls');
  // the almond, ported: an exact distance, with tips at the eye's length and its top at the eye's height
  const ves = (x, y, r, d) => { const qx = Math.abs(y), qy = Math.abs(x), b = Math.sqrt(r * r - d * d); return (qy - b) * d > qx * b ? Math.hypot(qx, qy - b) : Math.hypot(qx + d, qy) - r; };
  ok(/vec2 q = abs\(e\.yx\); float b = sqrt\(r\*r - d\*d\);\n  return \(\(q\.y - b\)\*d > q\.x\*b\) \? length\(q - vec2\(0\., b\)\) : length\(q - vec2\(-d, 0\.\)\) - r;/.test(g)
    && /float a = u_eyeW, c = min\(u_eyeH, \.95\*a\), r = \.5\*\(a\*a\/c \+ c\), dd = \.5\*\(a\*a\/c - c\);/.test(g), 'the shader\'s almond is the one modelled here');
  let almErr = 0, rimErr = 0, almOk = true;
  for (const [a, c0] of [[.22, .11], [.3, .05], [.1, .09], [.2, .25]]) {
    const c = Math.min(c0, .95 * a), r = .5 * (a * a / c + c), d = .5 * (a * a / c - c), arcH = x => Math.sqrt(r * r - x * x) - d;
    if (Math.abs(ves(a, 0, r, d)) > 1e-9 || Math.abs(ves(0, c, r, d)) > 1e-9 || Math.abs(ves(0, 0, r, d) + c) > 1e-9) almOk = false;
    const outline = [];
    for (let i = 0; i <= 4000; i++) { const x = -a + 2 * a * i / 4000; outline.push([x, arcH(x)], [x, -arcH(x)]); rimErr = Math.max(rimErr, Math.abs(ves(x, arcH(x), r, d))); }
    for (let k = 0; k < 300; k++) {
      const x = Math.sin(k * 12.9898) * 1.6 * a, y = Math.sin(k * 78.233) * 3 * c, dv = ves(x, y, r, d);
      if (dv <= 0) continue;
      almErr = Math.max(almErr, Math.abs(dv - Math.min(...outline.map(([ox, oy]) => Math.hypot(x - ox, y - oy)))));
    }
  }
  ok(almOk, 'the almond\'s tips sit at the eye\'s length, its top at the eye\'s height, its centre that far inside');
  ok(almErr < 1e-3 && rimErr < 1e-9, `the almond is an exact distance outside (worst ${almErr.toExponential(1)}), and its rim is the arc the lid follows`);
  // the lid: from the upper rim (open) to the lower rim (shut)
  ok(/float k2 = 2\.\*\(1\. - u_lids\)\*\(1\. - shut\) - 1\.;/.test(g) && /arc = root - dd, yl = arc\*k2, dyl = -k2\*xc\/root;/.test(g) && /so = max\(mkVes\(e, r, dd\), lidD\);/.test(g), 'the shader\'s lid is the one modelled here');
  let shutOk = true, openOk = true, dErr = 0;
  { const a = .22, c = .11, r = .5 * (a * a / c + c), d = .5 * (a * a / c - c);
    const so = (x, y, k2) => { const xc = Math.max(-a, Math.min(a, x)), root = Math.sqrt(Math.max(r * r - xc * xc, 1e-8)), yl = (root - d) * k2, dyl = -k2 * xc / root; return Math.max(ves(x, y, r, d), (y - yl) / Math.sqrt(1 + dyl * dyl)); };
    for (let i = 0; i <= 60; i++) for (let j = 0; j <= 30; j++) {
      const x = -a + 2 * a * i / 60, y = -c + 2 * c * j / 30;
      if (so(x, y, -1) < -1e-9) shutOk = false;
      if (ves(x, y, r, d) < -1e-3 && so(x, y, 1) >= 0) openOk = false;
    }
    for (const k2 of [1, .3, -.6]) for (const x of [-.18, -.05, .1, .2]) { const yl = X => (Math.sqrt(r * r - X * X) - d) * k2, e = 1e-6; dErr = Math.max(dErr, Math.abs((yl(x + e) - yl(x - e)) / (2 * e) - (-k2 * x / Math.sqrt(r * r - x * x)))); }
  }
  ok(shutOk, 'a shut eye shows nothing: the lid has reached the lower rim');
  ok(openOk, 'a wide-open eye shows the whole almond');
  ok(dErr < 1e-6, 'the lid edge\'s slope is exact, so the liner keeps an even width');
  // blinks: a whole number per loop
  ok(/float bl = floor\(u_blinks \+ \.5\), ph = fract\(uPhase\*bl \+ \.37\);\n  float shut = bl > \.5 \? 1\. - smoothstep\(0\., u_blinkDur, min\(ph, 1\. - ph\)\) : 0\.;/.test(g), 'the shader\'s blink is the one modelled here');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x);
  const shut = (uPhase, bl, dur) => bl > .5 ? 1 - ss(0, dur, Math.min(fr(uPhase * bl + .37), 1 - fr(uPhase * bl + .37))) : 0;
  let blinkOk = true;
  for (let bl = 0; bl <= 8; bl++) for (const dur of [.01, .04, .2]) {
    if (Math.abs(shut(0, bl, dur) - shut(1, bl, dur)) > 1e-9) blinkOk = false;
    let n = 0, prev = 0; for (let i = 0; i < 4000; i++) { const s = shut(i / 4000, bl, dur) > .5 ? 1 : 0; if (s && !prev) n++; prev = s; }
    if (n !== bl) blinkOk = false;
  }
  ok(blinkOk, 'the eyes shut exactly "Blinks / loop" times, and the loop meets itself');
  // arcs (lashes, brows, horns), ported: exact distance to a curve of the given length and bend
  const rotv = (a, v) => [Math.cos(a) * v[0] + Math.sin(a) * v[1], -Math.sin(a) * v[0] + Math.cos(a) * v[1]];   // the shader's rot(a)*v: clockwise by a
  const arcD = (p, R, D, len, bend) => {
    const sg = bend < 0 ? -1 : 1, th = Math.min(Math.max(Math.abs(bend), .05), 3), rad = len / th, C = [R[0] + sg * D[1] * rad, R[1] - sg * D[0] * rad], s = [R[0] - C[0], R[1] - C[1]], v = [p[0] - C[0], p[1] - C[1]];
    const a = -sg * Math.atan2(s[0] * v[1] - s[1] * v[0], s[0] * v[0] + s[1] * v[1]);
    if (a >= 0 && a <= th) return [Math.abs(Math.hypot(...v) - rad), a / th];
    const Er = rotv(sg * th, s), E = [C[0] + Er[0], C[1] + Er[1]], dR = Math.hypot(p[0] - R[0], p[1] - R[1]), dE = Math.hypot(p[0] - E[0], p[1] - E[1]);
    return [Math.min(dR, dE), dR < dE ? 0 : 1];
  };
  const arcPt = (R, D, len, bend, t) => { const sg = bend < 0 ? -1 : 1, th = Math.min(Math.max(Math.abs(bend), .05), 3), C = [R[0] + sg * D[1] * len / th, R[1] - sg * D[0] * len / th], q = rotv(sg * th * t, [R[0] - C[0], R[1] - C[1]]); return [[C[0] + q[0], C[1] + q[1]], rotv(sg * th * t, D)]; };
  ok(/mat2 rot\(float a\)\{ float c=cos\(a\), s=sin\(a\); return mat2\(c,-s,s,c\); \}/.test(html), 'the shared rot() turns a vector clockwise, as modelled');
  ok(/vec2 C = R \+ sg\*vec2\(D\.y, -D\.x\)\*rad, s = R - C, v = p - C;\n  float a = -sg\*atan\(s\.x\*v\.y - s\.y\*v\.x, dot\(s, v\)\);/.test(g) && /vec2 E = C \+ rot\(sg\*th\)\*s;/.test(g) && /tg = Q\*D; return C \+ Q\*\(R - C\);/.test(g), 'the shader\'s arcs are the ones modelled here');
  let arcErr = 0, lenErr = 0, endErr = 0, tOk = true, rng = 5;
  const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) {
    const R = [rand() - .5, rand() - .5], ang = rand() * 6.28, D = [Math.cos(ang), Math.sin(ang)], len = .1 + rand() * .6, bend = (rand() - .5) * 5.6;
    const pts = Array.from({length: 801}, (_, i) => arcPt(R, D, len, bend, i / 800)[0]);
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lenErr = Math.max(lenErr, Math.abs(L - len) / len);
    const [P0, T0] = arcPt(R, D, len, bend, 0); endErr = Math.max(endErr, Math.hypot(P0[0] - R[0], P0[1] - R[1]), Math.hypot(T0[0] - D[0], T0[1] - D[1]));
    let lastT = -1;
    for (let i = 0; i <= 800; i += 40) { const [d, t] = arcD(pts[i], R, D, len, bend); endErr = Math.max(endErr, d); if (t < lastT - 1e-9) tOk = false; lastT = t; }
    for (let s = 0; s < 30; s++) { const p = [R[0] + (rand() - .5) * 1.4, R[1] + (rand() - .5) * 1.4], [d] = arcD(p, R, D, len, bend); arcErr = Math.max(arcErr, Math.abs(d - Math.min(...pts.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))); }
    const sgn = bend < 0 ? -1 : 1, [P1, T1] = arcPt(R, D, len, bend, .001);
    if (sgn * ((P1[0] - R[0]) * D[1] - (P1[1] - R[1]) * D[0]) < -1e-12) tOk = false;   // + bends clockwise, to the right of the heading
  }
  ok(arcErr < 2e-3, `lashes, brows and horns are exact distances to their arcs (worst ${arcErr.toExponential(1)})`);
  ok(lenErr < 1e-4 && endErr < 1e-6 && tOk, 'each arc starts at its root along its heading, is as long as asked, bends the way its sign says, and t runs root → tip');
  // the gaze: both eyes look the same way
  ok(/vec2 ic = vec2\(sd\*gx\*max\(a - ir, 0\.\)\*\.8, gy\*c\*\.3\)/.test(g) && /float sd = u\.x < 0\. \? -1\. : 1\.;/.test(g), 'the iris shifts by the gaze in screen space, the same way for both (mirrored) eyes');
  ok(/float gx = clamp\(u_lookX \+ u_gaze\*sin\(T\*floor\(u_gazeCx \+ \.5\)\), -1\., 1\.\)/.test(g) && /\*max\(a - ir, 0\.\)\*\.8/.test(g), 'the gaze is clamped so the iris stays inside the eye');
  // lashes hang off the lid's edge, so they follow it through a blink
  ok(/float lr = sqrt\(max\(r\*r - lx\*lx, 1e-8\)\), ly = \(lr - dd\)\*k2, ls = -k2\*lx\/lr/.test(g) && /mkArc\(e, vec2\(lx, ly\), D, Li, -u_lashCurl\*Li, t\) - u_lashW\*\(1\. - \.9\*t\)/.test(g), 'lashes root on the lid\'s edge (following it through a blink), curl up and taper to their tips');
  // detail slots: four, each picking a kind and moved, sized, turned and mirrored in the mask's units
  const KINDS = ['none', 'nose', 'blush', 'tear', 'beauty mark', 'third eye', 'face paint', 'star'];
  for (let n = 1; n <= 4; n++) {
    const T0 = P(`d${n}Type`);
    ok(T0 && T0[1] === `Detail ${n}: ` + KINDS.join(' · ') && T0[2] === 0 && T0[3] === KINDS.length - 1 && T0[6] === 'int', `detail ${n} picks one of ${KINDS.length - 1} kinds (or none)`);
    ok(['X', 'Y', 'Size', 'Rot', 'Mirror', 'Pos'].every(k => P(`d${n}${k}`) && sc.groups[`d${n}${k}`] === 'Details') && sc.groups[`d${n}Type`] === 'Details' && P(`d${n}Mirror`)[6] === 'bool', `detail ${n} moves, sizes, turns, mirrors and takes a palette colour, all in the Details group`);
    ok(new RegExp(`col = mkDetail\\(col, u, u_d${n}Type, vec2\\(u_d${n}X, u_d${n}Y\\), u_d${n}Size, u_d${n}Rot, u_d${n}Mirror, pal\\(off \\+ u_d${n}Pos\\), ink, scl, k2, pl\\);`).test(g), `detail ${n} is drawn from its own controls`);
  }
  ok(/ty = floor\(ty \+ \.5\);/.test(g) && [.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].every(k => g.includes(`if(ty < ${String(k).replace(/^0/, '')}`)) && /\/\/ star: glossy, outlined/.test(g), 'each kind has its own branch, rounded from the menu');
  ok(/vec2 v = rot\(ang\)\*\(\(mir > \.5 \? vec2\(abs\(u\.x\), u\.y\) : u\) - at\)\/z;/.test(g) && /float z = max\(sz, 1e-3\), l = pl\/z, t;/.test(g), 'a detail sits where it is put (mirrored when asked), scaled and turned about its own centre, with the pixel width scaled to match');
  ok(g.indexOf('col = mkDetail(col, u, u_d4Type') < g.indexOf('if(u_lidFold > 0.)') && g.indexOf('col = mkDetail(col, u, u_d1Type') > g.indexOf('// plate:'), 'details are painted on the plate, under the eyes');
  // every kind stays inside the radius its skip assumes
  ok(/if\(ty < \.5 \|\| length\(v\) > 1\.6 \+ l\) return col;/.test(g), 'a detail is skipped beyond radius 1.6 of its centre');
  const reach = [];
  for (const [R0, D0, len, bend] of [[[-.42, .02], [1, -.9], 1, -2.2], [[-.05, 1.25], [-.15, -1], 1.05, .3]]) {
    const dl = Math.hypot(...D0), D = D0.map(v => v / dl);
    for (let i = 0; i <= 100; i++) { const [pt] = arcPt(R0, D, len, bend, i / 100); reach.push(Math.hypot(...pt) + .045); }
  }
  ok(/mkArc\(v, vec2\(-\.42, \.02\), normalize\(vec2\(1\., -\.9\)\), 1\., -2\.2, t\) - \.045/.test(g) && /mkArc\(v, vec2\(-\.05, 1\.25\), normalize\(vec2\(-\.15, -1\.\)\), 1\.05, \.3, t\) - \.03/.test(g), 'the shader\'s nose strokes are the ones modelled here');
  reach.push(Math.hypot(.22, .12) + .11 / .62, .3 + .95 - .3, .35, Math.hypot(.42, .75) + .13, 1 + .05, .95);   // nostrils, tear tip, beauty mark, face paint, third eye, star
  ok(Math.max(...reach) < 1.6, `every kind fits inside the skip radius (furthest reach ${Math.max(...reach).toFixed(2)})`);
  // the star, ported: five points at the tip radius, a fivefold symmetry, a filled centre
  const star = (x, y, r, rf) => {
    const k1 = [.809016994, -.587785252], k2 = [-.809016994, -.587785252];
    let p = [Math.abs(x), y]; let t = 2 * Math.max(k1[0] * p[0] + k1[1] * p[1], 0); p = [p[0] - t * k1[0], p[1] - t * k1[1]];
    t = 2 * Math.max(k2[0] * p[0] + k2[1] * p[1], 0); p = [p[0] - t * k2[0], p[1] - t * k2[1]]; p = [Math.abs(p[0]), p[1] - r];
    const ba = [-rf * k1[1], rf * k1[0] - 1], h = Math.min(Math.max((p[0] * ba[0] + p[1] * ba[1]) / (ba[0] ** 2 + ba[1] ** 2), 0), r);
    return Math.hypot(p[0] - ba[0] * h, p[1] - ba[1] * h) * Math.sign(p[1] * ba[0] - p[0] * ba[1]);
  };
  ok(/float d = mkStar\(v, \.95, \.45\)/.test(g) && /p\.x = abs\(p\.x\); p -= 2\.\*max\(dot\(k1, p\), 0\.\)\*k1; p -= 2\.\*max\(dot\(k2, p\), 0\.\)\*k2; p\.x = abs\(p\.x\); p\.y -= r;/.test(g) && /vec2 ba = rf\*vec2\(-k1\.y, k1\.x\) - vec2\(0\., 1\.\); float h = clamp\(dot\(p, ba\)\/dot\(ba, ba\), 0\., r\);/.test(g), 'the shader\'s star is the one modelled here');
  let starOk = star(0, 0, .95, .45) < -.2, symErr = 0;
  for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + k * 2 * Math.PI / 5; if (Math.abs(star(.95 * Math.cos(a), .95 * Math.sin(a), .95, .45)) > 1e-6) starOk = false; }
  for (let i = 0; i < 200; i++) { const x = Math.sin(i * 1.7), y = Math.cos(i * 2.3), a = 2 * Math.PI / 5; symErr = Math.max(symErr, Math.abs(star(x, y, .95, .45) - star(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), .95, .45))); }
  ok(starOk && symErr < 1e-6, 'the star has five points at its tip radius, point up, a filled centre and fivefold symmetry');
  // the third eye blinks with the others
  ok(/float xc = clamp\(e\.x, -a, a\), root = sqrt\(max\(r\*r - xc\*xc, 1e-8\)\), yl = \(root - dd\)\*k2, dyl = -k2\*xc\/root;\n    float lid = \(e\.y - yl\)\/sqrt\(1\. \+ dyl\*dyl\), ve = mkVes\(e, r, dd\), so = max\(ve, lid\);/.test(g), 'the third eye uses the same lid as the others, so it blinks with them');
  // lips: two full lips with a bow, parting to show the teeth, talking a whole number of times a loop
  const LIPS = ['pout', 'mouthW', 'mouthY', 'smile', 'upperLip', 'lowerLip', 'bow', 'bowW', 'part', 'teeth', 'talk', 'talks', 'smirk', 'mouthRot', 'lipLine', 'lipGloss', 'lipStep', 'lipPos'];
  ok(LIPS.every(k => sc.groups[k] === 'Lips') && Object.keys(sc.groups).filter(k => sc.groups[k] === 'Lips').length === LIPS.length, 'every mouth control, and only those, sits in the Lips group');
  ok(P('talks')[6] === 'int' && P('talks')[2] >= 1 && P('part')[2] === 0 && P('part')[3] === 1 && P('talk')[2] === 0, 'talking is a whole number of words a loop; parting and talking run from closed');
  ok(/float op = mh\*\.7\*clamp\(u_part \+ u_talk\*\(\.5 - \.5\*cos\(T\*floor\(u_talks \+ \.5\)\)\), 0\., 1\.\);/.test(g), 'the shader\'s opening is the one modelled here');
  const opening = (ph, part, talk, talks) => .7 * Math.min(Math.max(part + talk * (.5 - .5 * Math.cos(2 * Math.PI * ph * Math.floor(talks + .5))), 0), 1);
  let talkOk = true;
  for (let n = 1; n <= 8; n++) for (const [part, talk] of [[0, .6], [.2, 1], [0, .3]]) {
    if (Math.abs(opening(0, part, talk, n) - opening(1, part, talk, n)) > 1e-9 || Math.abs(opening(0, part, talk, n) - .7 * part) > 1e-9) talkOk = false;
    let peaks = 0; for (let i = 1; i < 4000; i++) { const a = opening((i - 1) / 4000, part, talk, n), b = opening(i / 4000, part, talk, n), c = opening((i + 1) / 4000, part, talk, n); if (b > a && b >= c) peaks++; }
    if (peaks !== n) talkOk = false;
  }
  ok(talkOk && opening(.3, 0, 0, 3) === 0, 'the lips open and close exactly "Words / loop" times, start where they stop, and stay shut when neither parted nor talking');
  ok(/float y0 = -\.05\*mh, uh = mh\*\.46\*u_upperLip, lh = mh\*\.62\*u_lowerLip;\n    float yu = y0 \+ \.5\*op \+ \.6\*uh, yd = y0 - \.5\*op - \.48\*lh;/.test(g)
    && /float rN = mh\*\.2\*u_bowW, nc = yu \+ uh \+ rN - u_bow\*\.6\*uh;/.test(g)
    && /float mr = max\(\.5\*op, 1e-5\), mo = op > 1e-4 \? \(length\(vec2\(q\.x\/\(mw\*\.8\), \(q\.y - y0\)\/mr\)\) - 1\.\)\*mr : 1\.;/.test(g)
    && /float up = max\(max\(\(length\(vec2\(q\.x\/mw, \(q\.y - yu\)\/uh\)\) - 1\.\)\*uh, rN - length\(vec2\(q\.x, min\(q\.y - nc, 0\.\)\)\)\), -mo\);/.test(g)
    && /float lo = max\(\(length\(vec2\(q\.x\/\(mw\*\.88\), \(q\.y - yd\)\/lh\)\) - 1\.\)\*lh, -mo\);/.test(g), 'the shader\'s lips are the ones modelled here');
  const lipsAt = (x, y, o) => {   // mouth units: mh = 1, mw = 1.54; o = the opening's height
    const mw = 1.54, y0 = -.05, uh = .46 * o.upper, lh = .62 * o.lower, yu = y0 + .5 * o.op + .6 * uh, yd = y0 - .5 * o.op - .48 * lh, rN = .2 * o.bowW, nc = yu + uh + rN - o.bow * .6 * uh;
    const mr = Math.max(.5 * o.op, 1e-5), mo = o.op > 1e-4 ? (Math.hypot(x / (mw * .8), (y - y0) / mr) - 1) * mr : 1;
    return [Math.max((Math.hypot(x / mw, (y - yu) / uh) - 1) * uh, rN - Math.hypot(x, Math.min(y - nc, 0)), -mo), Math.max((Math.hypot(x / (mw * .88), (y - yd) / lh) - 1) * lh, -mo), mo, yu, uh];
  };
  let lipShutOk = true, gapOk = true, bowOk = true;
  for (const upper of [.5, 1, 2]) for (const lower of [.5, 1, 2]) {
    const o = {upper, lower, bow: .5, bowW: 1, op: 0}, [u0, l0] = lipsAt(0, -.05, o), [u1, l1] = lipsAt(.5, -.05, o);
    if (Math.min(u0, l0) >= 0 || Math.min(u1, l1) >= 0) lipShutOk = false;                                       // closed: the lips meet, nothing shows between them
    for (const op of [.05, .3, .7]) {
      const oo = {...o, op};
      for (let i = 0; i <= 40; i++) { const x = -1.2 + 2.4 * i / 40, [, , mo] = lipsAt(x, -.05, oo), [uu, ll] = lipsAt(x, -.05, oo); if (mo < 0 && (uu <= 0 || ll <= 0)) gapOk = false; }
      if (Math.abs(lipsAt(0, -.05 + .5 * op, oo)[2]) > 1e-9 || Math.abs(lipsAt(0, -.05 - .5 * op, oo)[2]) > 1e-9) gapOk = false;   // the gap is as tall as the opening
    }
    for (const bow of [.2, .5, 1.2]) {   // the top of the upper lip on the centre line dips by the bow depth
      const ob = {...o, bow}, [, , , yu, uh] = lipsAt(0, 0, ob);
      let top = -9; for (let i = 0; i <= 20000; i++) { const y = yu - uh + 2.2 * uh * i / 20000; if (lipsAt(0, y, ob)[0] < 0) top = y; }
      if (Math.abs(top - (yu + uh - bow * .6 * uh)) > 2e-4 || lipsAt(.6, yu + uh * .85, ob)[0] >= 0) bowOk = false;
    }
  }
  ok(lipShutOk, 'shut lips meet, whatever their fullness');
  ok(gapOk, 'parted lips leave a gap exactly as tall as the opening, and neither lip covers it');
  ok(bowOk, 'the bow dips the middle of the upper lip by its depth, leaving the sides full');
  ok(g.indexOf('q.y -= mh*(.5*u_smile*cx*cx + .6*u_smirk*max(cx, 0.)*max(cx, 0.));') > 0 && g.indexOf('q.y -= mh*(.5*u_smile') < g.indexOf('q.x = abs(q.x);\n    float op') && /vec2 q = rot\(u_mouthRot\)\*vec2\(u\.x, u\.y - u_mouthY\);\n    float cx = q\.x\/mw;/.test(g), 'the mouth turns, smiles and smirks (one corner only) before it is mirrored');
  ok(/float tb = max\(max\(q\.y - y0 - \.5\*op, y0 \+ \.5\*op - u_teeth\*\.6\*op - q\.y\), q\.x - mw\*\.5\);/.test(g) && /\*step\(1e-3, u_teeth\)\);\n      col = bgOver\(col, mc, clamp\(\.5 - mo\/pl, 0\., 1\.\)\);/.test(g), 'the upper teeth hang from the top of the opening, as far as "Teeth showing" says, only inside it');
  ok(/vec3 lc = pal\(off \+ u_lipPos\), uc = pal\(off \+ u_lipPos \+ u_lipStep\);/.test(g) && /col = bgOver\(col, uc\*\(1\. - u_shade/.test(g), 'the upper lip can take a neighbouring palette colour');
  ok(/col = bgOver\(col, lc\*\.3, clamp\(\.5 - \(abs\(min\(up, lo\)\) - u_lipLine\)\/pl, 0\., 1\.\)\*step\(1e-4, u_lipLine\)\);/.test(g) && /lcc \+= vec3\(u_lipGloss\*/.test(g), 'an optional liner round both lips, and the gloss on its own control');
  ok(/clamp\(\.5 - pd\/pl, 0\., 1\.\)\*\(1\. - smoothstep\(0\., mh\*\.08, op\)\)\);/.test(g), 'the line between the lips fades out as they part');
  // presets
  const B = R.BANKS.mask, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.mask.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Wide-eyed,Sleepy lids,Horned crest,Mask only,Antler crown,Floating eyes', 'the presets the issue asks for (wide-eyed, sleepy lids, horned crest, mask only) and two more');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok([1, 2, 3, 4, 5, 6, 7].every(k => B.some(b => [1, 2, 3, 4].some(n => b.p[`d${n}Type`] === k))), 'between them the presets show every kind of detail');
  ok([0, 1, 2].every(k => B.some(b => b.p.crest === k)) && [0, 1].every(k => B.some(b => b.p.plateShape === k)) && B.some(b => b.p.plate === 0), 'between them the presets show no crest, horns and antlers, both plates and eyes with no plate');
  ok(B.find(b => b.name === 'Sleepy lids').p.lids > base.p.lids + .3, 'sleepy lids are much heavier');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const flat = x => [0, 1, 2, 3, 4, 5].some(k => Math.abs(x - k / 6) < 1e-3);
  ok(B.every(b => ['platePos', 'lashPos', 'irisPos', 'lidPos', 'lipPos', 'scleraPos', 'crestPos', 'd1Pos', 'd2Pos', 'd3Pos', 'd4Pos'].every(k => flat(b.p[k])) && flat(((b.p.lipPos + b.p.lipStep) % 1 + 1) % 1)), 'every colour lands exactly on a palette stop: flat colours');
  ok(base.p.part === 0 && base.p.talk === 0 && B.some(b => b.p.part > 0) && B.some(b => b.p.talk > 0) && B.some(b => b.p.smirk) && B.some(b => b.p.lipLine > 0) && B.some(b => b.p.lipStep) && B.some(b => b.p.upperLip !== b.p.lowerLip), 'the base mouth is shut; between them the presets part, talk, smirk, line and two-tone the lips');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
}
section('pop-surreal tableau');
{
  // the palette: seven colours in the issue's order, offered in the Colour section's picker
  const PS = R.PALS.popSurreal, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const hsl = h => { const [r, g, b] = rgb(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hu * 60 + 360) % 360, s, l]; };
  ok(PS && PS.length === 7 && PS.every(c => /^#[0-9a-f]{6}$/i.test(c)) && new Set(PS).size === 7, 'the Pop surreal palette has seven distinct colours');
  const want = [[230, 270, 0, .3], [170, 195, .1, .5], [70, 100, .1, .45], [315, 340, .5, .7], [345, 360, .1, .4], [175, 195, .45, .75], [35, 55, .8, 1]], names = ['deep indigo', 'teal', 'moss', 'hot pink', 'blood red', 'cyan', 'cream'];
  PS.forEach((c, i) => { const [h, sat, l] = hsl(c), [h0, h1, l0, l1] = want[i]; ok(h >= h0 && h <= h1 && l >= l0 && l <= l1 && sat > .3, `stop ${i} is ${names[i]} (${c}: hue ${h.toFixed(0)}, lightness ${l.toFixed(2)})`); });
  ok(R.GRADIENT_SETS.find(([f]) => f === 'Vivid')[1].some(([n, st]) => n === 'Pop surreal' && st === PS), 'the palette is a preset in the Colour section\'s picker');
  // the starter: the five scenes, back to front, all on that palette
  const st = R.SCENE_DEFS.find(s => s.name === 'Pop-surreal tableau'), L = st && st.layers, bank = l => R.BANKS[l.vis][l.preset];
  ok(L && L.map(l => l.vis).join() === 'dripCurtain,ribbons,mask,gems,drops', 'the tableau stacks Drip curtain → Ribbons → Mask → Gems → Drops & splatter, back to front');
  ok(L.map(l => bank(l).name).join() === 'Night curtain,Blue streamer,Horned crest,Shard halo,Cream rain', 'each layer uses the intended look');
  ok(L.every(l => Array.isArray(l.pal) && l.pal.join() === PS.join()), 'every layer shares the Pop surreal palette');
  ok(L[0].blend === 0 && L[0].key === 0 && (L[0].bg || bank(L[0]).bg).mode !== 2 && L.slice(1).every(l => l.blend === 0 && l.key === 0 && (l.bg ? l.bg.mode : bank(l).bg.mode) === 2), 'the curtain is the ground; every layer above it is Normal on a clear ground');
  // every colour lands on one of the seven stops (a missing override would sit on a sixth, between two)
  const val = (l, k) => l.p && k in l.p ? l.p[k] : bank(l).p[k], on7 = x => { const y = ((x % 1) + 1) % 1 * 7; return Math.abs(y - Math.round(y)) < 1e-9; };
  for (const l of L) {
    const pos = R.SCENES[l.vis].params.filter(d => /Pos$/.test(d[0])).map(d => d[0]);
    ok(pos.length > 0 && pos.every(k => on7(val(l, k))) && val(l, 'offset') === 0 && bank(l).p.flow === 0 && bank(l).g.palCycles === 0, `${l.vis}: every colour sits exactly on a stop and stays there (no offset, flow or cycling)`);
  }
  const mk = L[2];
  ok(on7(val(mk, 'lipPos') + val(mk, 'lipStep')), 'the upper lip lands on a stop too');
  const stop = (l, k) => PS[Math.round(((val(l, k) % 1) + 1) % 1 * 7) % 7];
  ok(stop(L[0], 'curtainPos') === PS[0] && stop(L[0], 'runPos') === PS[3], 'an indigo curtain with hot-pink runs');
  ok(stop(L[1], 'frontPos') === PS[4], 'a blood-red ribbon');
  ok(stop(mk, 'platePos') === PS[3] && stop(mk, 'crestPos') === PS[1] && stop(mk, 'irisPos') === PS[5] && stop(mk, 'scleraPos') === PS[6] && stop(mk, 'lipPos') === PS[4], 'a hot-pink mask with a teal crest, cyan irises on cream, blood-red lips');
  ok(stop(L[3], 'crystalPos') === PS[5] && stop(L[4], 'dropPos') === PS[6], 'cyan shards and cream drops');
  ok(stop(mk, 'platePos') !== stop(mk, 'scleraPos') && stop(mk, 'irisPos') !== stop(mk, 'scleraPos') && stop(mk, 'lipPos') !== stop(mk, 'platePos'), 'the face reads: eyes and lips stand out from the plate');
  const defs = R.SCENE_DEFS, list = R.sceneMatches('tableau', defs, R.groupScenes(defs, [], R.STARTER_GROUPS, [], []));
  ok(list.length === 1 && defs[list[0].i].name === 'Pop-surreal tableau' && list[0].group === 'Poster kits', 'searching "tableau" finds it, in Poster kits');
}

section('ink & paint');
{
  const sc = R.SCENES.inkPaint, g = sc.glsl, P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  for (const id of ['focusX', 'focusY', 'spread', 'arrange', 'swashes', 'swashLen', 'swashW', 'swashBend', 'swashTaper', 'rough', 'bristles', 'paintAlpha', 'strands', 'segs', 'segLen', 'curl', 'branch', 'hooks', 'loops', 'inkW', 'inkTaper', 'boil', 'boilSteps', 'draws', 'paintPos', 'paintCols', 'paintStep', 'inkPos', 'inkCols', 'inkStep', 'offset', 'flow']) ok(!!P(id), `has a ${id} control`);
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(g), `${d[0]} is rounded in the shader`);
  ok(P('swashes')[2] === 0 && P('strands')[2] === 0 && P('boilSteps')[2] >= 1 && P('draws')[2] === 0, 'either kind of mark can be turned off; the boil steps at least once a loop; drawing on can be off');
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => ['Shape', 'Layout', 'Details', 'Lips', 'Paint', 'Ink', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'].includes(v)), 'every grouped control exists and sits in a known group');
  ok(/const PARAM_GROUPS = \['Shape', 'Layout', 'Details', 'Lips', 'Paint', 'Ink', [^\]]*'Animation', /.test(html) && ['swashes', 'rough', 'bristles', 'paintAlpha'].every(k => sc.groups[k] === 'Paint') && ['strands', 'curl', 'branch', 'hooks', 'loops', 'inkW'].every(k => sc.groups[k] === 'Ink'), 'the panel shows Paint and Ink groups, holding their controls');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > g.indexOf('vec3 image(') && g.indexOf('fwidth') < g.indexOf('for(int i'), 'pixel width taken once, before any branch');
  // clocks: only whole steps and whole cycles of uPhase
  ok(!/\bT\b/.test(g.replace(/\/\/.*$/gm, '')) && (g.match(/uPhase[^;,)]*/g) || []).sort().join('|') === 'uPhase*(floor(u_flow + .5|uPhase*NBs|uPhase*dr + .3*hash11(h + .8|uPhase*dr + .3*hash11(h + 1.4', 'everything moves on whole steps or whole cycles of the loop');
  ok(/float NBs = floor\(u_boilSteps \+ \.5\), bst = mod\(floor\(uPhase\*NBs\), NBs\), dr = floor\(u_draws \+ \.5\)/.test(g), 'the shader\'s boil step is the one modelled here');
  const bst = (u, n) => ((Math.floor(u * n) % n) + n) % n;
  let boilOk = true;
  for (let n = 1; n <= 48; n++) { if (bst(0, n) !== bst(1, n)) boilOk = false; const seen = new Set(); let jumps = 0, prev = bst(0, n); for (let i = 1; i <= 9600; i++) { const b = bst(i / 9600, n); seen.add(b); if (b !== prev) jumps++; prev = b; } if (seen.size !== n || jumps !== (n > 1 ? n : 0)) boilOk = false; }
  ok(boilOk, 'the boil jumps through exactly "Boil steps / loop" looks a loop, and the loop meets itself');
  ok((g.match(/float rev = dr > \.5 \? smoothstep\(0\., \.45, ph\) : 1\., fade = dr > \.5 \? 1\. - smoothstep\(\.8, 1\., ph\) : 1\.;/g) || []).length === 2 && (g.match(/step\(t, rev\)|step\(tt, rev\)|step\(bt, rev\)/g) || []).length === 3, 'paint and ink draw on and fade the same way, hidden past the drawn-on length');
  const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x);
  const shown = (u, dr, c) => { const ph = fr(u * dr + c); return dr > .5 ? [ss(0, .45, ph), 1 - ss(.8, 1, ph)] : [1, 1]; };
  let drawOk = true;
  for (let dr = 0; dr <= 4; dr++) for (const c of [0, .13, .29]) {
    const a = shown(0, dr, c), b = shown(1, dr, c); if (Math.abs(a[0] - b[0]) > 1e-9 || Math.abs(a[1] - b[1]) > 1e-9) drawOk = false;
    let gone = 0, prev = false; for (let i = 0; i < 8000; i++) { const [rv, fd] = shown(i / 8000, dr, c), g0 = rv < 1e-6 || fd < 1e-6; if (g0 && !prev) gone++; prev = g0; }
    if (gone !== dr) drawOk = false;
  }
  ok(drawOk, 'with drawing on, every mark is drawn, held and cleared "Draw on / loop" times (always shown when off), and the loop meets itself');
  // arcs, ported: exact distance, t running root → tip, and the step lands on the arc's end, heading along it
  ok(/float sg = bend < 0\. \? -1\. : 1\., th = clamp\(abs\(bend\), \.05, 6\.\), rad = len\/th;\n  vec2 C = R \+ sg\*vec2\(D\.y, -D\.x\)\*rad, s = R - C, v = p - C;\n  float a = mod\(-sg\*atan\(s\.x\*v\.y - s\.y\*v\.x, dot\(s, v\)\), TAU\), r = length\(v\);\n  if\(a <= th\) return vec3\(abs\(r - rad\), a\/th, \(r - rad\)\*sg\);/.test(g)
    && /vec2 C = R \+ sg\*vec2\(D\.y, -D\.x\)\*rad; mat2 Q = rot\(sg\*th\);\n  R = C \+ Q\*\(R - C\); D = Q\*D;/.test(g), 'the shader\'s arcs and steps are the ones modelled here');
  const rotv = (a, v) => [Math.cos(a) * v[0] + Math.sin(a) * v[1], -Math.sin(a) * v[0] + Math.cos(a) * v[1]];
  const geo = (R, D, len, bend) => { const sg = bend < 0 ? -1 : 1, th = Math.min(Math.max(Math.abs(bend), .05), 6), rad = len / th; return {sg, th, rad, C: [R[0] + sg * D[1] * rad, R[1] - sg * D[0] * rad]}; };
  const arc = (p, R, D, len, bend) => {
    const {sg, th, rad, C} = geo(R, D, len, bend), s = [R[0] - C[0], R[1] - C[1]], v = [p[0] - C[0], p[1] - C[1]];
    let a = -sg * Math.atan2(s[0] * v[1] - s[1] * v[0], s[0] * v[0] + s[1] * v[1]); a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const r = Math.hypot(...v); if (a <= th) return [Math.abs(r - rad), a / th];
    const Er = rotv(sg * th, s), E = [C[0] + Er[0], C[1] + Er[1]], dR = Math.hypot(p[0] - R[0], p[1] - R[1]), dE = Math.hypot(p[0] - E[0], p[1] - E[1]);
    return [Math.min(dR, dE), dR < dE ? 0 : 1];
  };
  const step = (R, D, len, bend) => { const {sg, th, C} = geo(R, D, len, bend), q = rotv(sg * th, [R[0] - C[0], R[1] - C[1]]); return [[C[0] + q[0], C[1] + q[1]], rotv(sg * th, D)]; };
  const pt = (R, D, len, bend, t) => { const {sg, th, C} = geo(R, D, len, bend), q = rotv(sg * th * t, [R[0] - C[0], R[1] - C[1]]); return [C[0] + q[0], C[1] + q[1]]; };
  let aErr = 0, lErr = 0, eErr = 0, tOk = true, rng = 11;
  const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) {
    const R = [rand() - .5, rand() - .5], an = rand() * 6.28, D = [Math.cos(an), Math.sin(an)], len = .05 + rand() * .4, bend = (rand() - .5) * 12;
    const pts = Array.from({length: 1201}, (_, i) => pt(R, D, len, bend, i / 1200));
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lErr = Math.max(lErr, Math.abs(L - len) / len);
    const [E, DE] = step(R, D, len, bend), last = pts[pts.length - 1], prev = pts[pts.length - 2], tg = [last[0] - prev[0], last[1] - prev[1]], tl = Math.hypot(...tg);
    eErr = Math.max(eErr, Math.hypot(E[0] - last[0], E[1] - last[1]), Math.hypot(DE[0] - tg[0] / tl, DE[1] - tg[1] / tl) * 1e-3);
    let lastT = -1; for (let i = 0; i <= 1200; i += 60) { const [d, t] = arc(pts[i], R, D, len, bend); eErr = Math.max(eErr, d); if (t < lastT - 1e-6) tOk = false; lastT = t; }
    for (let s2 = 0; s2 < 25; s2++) { const p = [R[0] + (rand() - .5) * len * 3, R[1] + (rand() - .5) * len * 3], [d] = arc(p, R, D, len, bend); aErr = Math.max(aErr, Math.abs(d - Math.min(...pts.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))); }
  }
  ok(aErr < 1e-3, `paint swashes and ink are exact distances to their arcs, loops (turns past half a circle) included (worst ${aErr.toExponential(1)})`);
  ok(lErr < 1e-4 && eErr < 1e-5 && tOk, 'each arc is as long as asked, t runs root → tip, and a step lands on its end heading along it, so a filament\'s segments join smoothly');
  // marks stay inside the radius their skip assumes
  ok(/if\(length\(p - R0\) > L \+ W \+ px\) continue;/.test(g) && /float w = \.5\*W\*prof\*\(1\. \+ u_rough\*\(\.8\*\(n - \.5\) \+ \.5\*\(n2 - \.5\)\)\);/.test(g) && .5 * (1 + 1 * (.8 * .5 + .5 * .5)) < 1 && P('rough')[3] === 1, 'a swash (as long as its arc, at most .83 of its width wide even at full roughness) is skipped only beyond its reach');
  ok(/if\(length\(p - R\) > \(SG \+ 1\.\)\*1\.3\*sl \+ u_inkW \+ px\) continue;/.test(g) && /float len = sl\*\(\.7 \+ \.6\*hash11\(hs \+ \.1\)\)/.test(g) && /len\*\(\.45 \+ \.4\*hash11\(hs \+ 1\.5\)\)/.test(g), 'the shader\'s filament lengths are the ones modelled here');
  let reachOk = true;
  for (let k = 0; k < 200; k++) {
    const SG = 1 + Math.floor(rand() * 8), sl = .02 + rand() * .38; let R = [0, 0], D = [1, 0];
    for (let s2 = 0; s2 < SG; s2++) {
      let len = sl * (.7 + .6 * rand()), bend = (rand() - .5) * 12; if (rand() < .3) len *= .8;
      for (let i = 0; i <= 20; i++) if (Math.hypot(...pt(R, D, len, bend, i / 20)) > (SG + 1) * 1.3 * sl + 1e-9) reachOk = false;
      [R, D] = step(R, D, len, bend);
      const bl = len * (.45 + .4 * rand()), BD = rotv((rand() - .5) * 2.2, D), bb = (rand() - .5) * 12;
      for (let i = 0; i <= 20; i++) if (Math.hypot(...pt(R, BD, bl, bb, i / 20)) > (SG + 1) * 1.3 * sl + 1e-9) reachOk = false;
    }
  }
  ok(reachOk, 'a filament and its branches never reach past the radius its skip assumes');
  ok(/if\(hash11\(hs \+ \.7\) < u_loops\)\{ bend = sgn\*5\.8; len \*= \.8; \}/.test(g) && /if\(fs == SG - 1\.\) bend \+= sgn\*u_hooks\*4\.;/.test(g) && /fs < SG - 1\. && hash11\(hs \+ \.9\) < u_branch/.test(g), 'loops are near-full turns, hooks curl the last segment, branches grow off the joints (never past the tip)');
  ok(/u_inkW\*\(1\. - \.85\*u_inkTaper\*tt\)/.test(g) && /pow\(max\(sin\(PI\*pow\(t, \.7\)\), 0\.\), \.6\), u_swashTaper\)/.test(g), 'ink tapers root → tip; a swash is loaded near its start and thins to its tail');
  ok(/u_bristles\*\.85\*dry/.test(g) && /\+ \.45\*t - \.25\)/.test(g) && /cov\*u_paintAlpha\*fade/.test(g), 'paint is translucent, with dry-brush streaks thickening toward the tail');
  ok(/hash33\(vec3\(h, bst, 1\.3\)\)/.test(g) && /hash33\(vec3\(h, bst, 2\.9\)\)/.test(g) && /vnoise3\(vec3\(nq\*2\.6, bst\*1\.7 \+ h\)\)/.test(g), 'the boil re-jitters every mark and re-roughs the paint edges each step');
  // colour
  ok(/float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(g) && (g.match(/\bpal\(/g) || []).length === 2 && /pal\(off \+ u_paintPos \+ mod\(fi, PC\)\*u_paintStep\)/.test(g) && /pal\(off \+ u_inkPos \+ mod\(fj, IC\)\*u_inkStep\)/.test(g), 'every colour comes from the palette, cycling through as many paint and ink colours as asked, flowing whole turns');
  // presets
  const B = R.BANKS.inkPaint, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.inkPaint.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Peach swashes,Ink nest,Wet wash,Hooks & loops,Drawn on,Boiling marks', 'the presets');
  ok(sc.params.every(d => d[0] in base.p), 'the base preset sets every control, so the variants inherit them all');
  ok(B.some(b => b.p.swashes === 0 && b.p.strands > 0) && B.some(b => b.p.strands === 0 && b.p.swashes > 0) && B.some(b => b.p.draws > 0) && B.some(b => b.p.boil >= .8) && B.some(b => b.p.loops >= .5) && B.some(b => b.p.branch >= .7), 'between them the presets show ink alone, paint alone, drawing on, a hard boil, loops and dense branching');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const flat = x => { const y = ((x % 1) + 1) % 1 * 6; return Math.abs(y - Math.round(y)) < 3e-3; };
  ok(B.every(b => [0, 1, 2, 3, 4, 5].every(k => (k >= b.p.paintCols || flat(b.p.paintPos + k * b.p.paintStep)) && (k >= b.p.inkCols || flat(b.p.inkPos + k * b.p.inkStep)))), 'every paint and ink colour lands exactly on a palette stop: flat colours');
  const idx = (pos, k, st) => Math.round((((pos + k * st) % 1) + 1) % 1 * 6) % 6;
  ok(B.every(b => { const pc = new Set([...Array(b.p.paintCols)].map((_, k) => idx(b.p.paintPos, k, b.p.paintStep))), ic = [...Array(b.p.inkCols)].map((_, k) => idx(b.p.inkPos, k, b.p.inkStep)); return b.p.strands === 0 || b.p.swashes === 0 || ic.every(i => !pc.has(i)); }), 'ink never shares a colour with the paint it crosses');
  ok(B.every(b => b.pal.stops.length === 6), 'every preset has a six-stop palette');
  ok(/#[0-9a-f]{6}/.test(base.pal.stops[0]) && base.pal.stops.slice(0, 2).every(c => { const [r, gg, bb] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return r > gg && gg > bb && r > 180; }) && [2, 3].every(i => { const [r, gg, bb] = [1, 3, 5].map(j => parseInt(base.pal.stops[i].slice(j, j + 2), 16)); return Math.max(r, gg, bb) - Math.min(r, gg, bb) < 8 && r < 110; }), 'the base preset paints peach and tan, inked in black and grey, as the issue describes');
}

section('psychedelic collage');
{
  // the Roadmap 4 kit stacked back to front, in the order the roadmap gives
  const st = R.SCENE_DEFS.find(s => s.name === 'Psychedelic collage'), L = st && st.layers, bank = l => R.BANKS[l.vis][l.preset];
  const val = (l, k) => l.p && k in l.p ? l.p[k] : bank(l).p[k], ground = l => l.bg ? l.bg.mode : bank(l).bg.mode;
  ok(L && L.map(l => l.vis).join() === 'lines,inkPaint,glyphs,inkPaint,glyphs,beadCoils,fxSlit,glyphs,fxWire,fxBoil',
    'paper → paint → pixel panels → ink → radiant eyes → bead coils → slit screen → symbols → mesh → boil, back to front');
  for (const v of ['glyphs', 'fxBoil', 'beadCoils', 'fxSlit', 'inkPaint']) ok(L.some(l => l.vis === v), `it uses the kit's ${R.SCENES[v].name}`);
  ok(L.every(l => bank(l)), 'every layer names a preset that exists');
  for (const l of L) for (const k of Object.keys(l.p || {})) {
    const d = R.SCENES[l.vis].params.find(d => d[0] === k);
    ok(d && l.p[k] >= d[2] && l.p[k] <= d[3], `${l.vis}.${k} = ${l.p[k]} is a real control, in range`);
  }
  // the ground: dotted paper; everything above is Normal, and the drawn layers sit on a clear ground so the paper shows
  const P0 = L[0];
  ok(P0.blend === 0 && P0.key === 0 && ground(P0) !== 2 && val(P0, 'mode') === 2, 'the bottom layer is opaque dotted paper');
  const lum = h => [1, 3, 5].reduce((a, i) => a + parseInt(h.slice(i, i + 2), 16) / 255, 0) / 3;
  ok(P0.pal.length === 2 && lum(P0.pal[1]) > .85 && lum(P0.pal[0]) > .5 && lum(P0.pal[0]) < lum(P0.pal[1]), 'pale dots on cream paper, so the dots stay quiet');
  ok(val(P0, 'duty') < .3 && val(P0, 'spacing') <= .05 && val(P0, 'scroll') === 0 && val(P0, 'pulse') === 0, 'small, close, still dots');
  ok(L.slice(1).every(l => l.blend === 0 && l.key === 0), 'every layer above the paper is Normal with no key');
  ok(L.slice(1).filter(l => !R.isFx(l.vis)).every(l => ground(l) === 2), 'every drawn layer above the paper has a clear ground');
  ok(L.filter(l => R.isFx(l.vis)).map(l => l.vis).join() === 'fxSlit,fxWire,fxBoil' && L[L.length - 1].vis === 'fxBoil', 'three effects, with the boil last so it jitters everything');
  // each layer brings one part of the collage
  const [, paint, panels, ink, eyes, beads, , syms, mesh] = L;
  ok(val(paint, 'swashes') > 0 && val(paint, 'strands') === 0, 'the paint layer is swashes only');
  ok(val(ink, 'strands') > 0 && val(ink, 'swashes') === 0, 'the ink layer is filaments only');
  ok(val(panels, 'panels') > 0 && val(panels, 'symbols') === 0 && val(panels, 'eyes') === 0 && val(panels, 'panelShape') !== 3, 'one glyph layer is pixel panels only (not a full wall that would hide the paper)');
  ok(val(eyes, 'eyes') > 0 && val(eyes, 'symbols') === 0 && val(eyes, 'panels') === 0 && val(eyes, 'eyeCentre') !== 2, 'one is radiant eyes only, with eyes in them');
  ok(val(syms, 'symbols') > 0 && val(syms, 'panels') === 0 && val(syms, 'eyes') === 0, 'one is the symbol scatter only');
  ok(val(syms, 'symDensity') <= 14 && val(syms, 'symSize') <= .6, 'the symbols are sparse and small enough not to bury the layers under them');
  ok(val(beads, 'beads') > 0, 'the bead coils draw beads');
  ok(mesh.opacity > 0 && mesh.opacity <= .6, 'the mesh is a faint overlay');
  // colour: vivid paint, dark ink
  const pal = l => l.pal || bank(l).pal.stops, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const sat = h => { const c = rgb(h), mx = Math.max(...c), mn = Math.min(...c), l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };
  const at = (l, x) => { const S = pal(l); return S[Math.round(((x % 1) + 1) % 1 * S.length) % S.length]; };
  const paintCols = Array.from({length: val(paint, 'paintCols')}, (_, k) => at(paint, val(paint, 'paintPos') + k * val(paint, 'paintStep')));
  ok(paintCols.length >= 3 && paintCols.every(c => { const x = rgb(c), l = (Math.max(...x) + Math.min(...x)) / 2; return sat(c) > .6 && l > .25 && l < .75; }), `the paint swashes are vivid, not pastel (${paintCols.join(' ')})`);
  ok(val(paint, 'paintAlpha') >= .6, 'the paint is strong enough to read over the paper');
  const inkCols = Array.from({length: val(ink, 'inkCols')}, (_, k) => at(ink, val(ink, 'inkPos') + k * val(ink, 'inkStep')));
  ok(inkCols.every(c => lum(c) < .45), `the ink is dark, so the filaments show on paper (${inkCols.join(' ')})`);
  // where it's listed
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []), list = R.sceneMatches('psychedelic', defs, G);
  ok(list.length === 1 && defs[list[0].i].name === 'Psychedelic collage' && list[0].group === 'Poster kits', 'searching "psychedelic" finds it, in Poster kits');
  ok(R.sceneMatches('collage', defs, G).map(h => defs[h.i].name).includes('Psychedelic collage'), 'searching "collage" finds it with the other collage starters');
  ok(R.sceneMatches('bead slit', defs, G).some(h => defs[h.i].name === 'Psychedelic collage'), 'searching the visualizers it stacks finds it');
}

section('carved relief');
{
  const sc = R.SCENES.carvedRelief, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D layer over an optional (transparent) background, so it stacks');
  const ids = ['size', 'aspect', 'outline', 'features', 'featLen', 'featW', 'wobble', 'wobbleScale', 'mirror', 'variant', 'window', 'inset', 'windowY',
    'bevelW', 'bevelH', 'grooves', 'grooveDepth', 'grooveGap', 'grooveW', 'spirals', 'spiralSize', 'surface', 'surfAmt', 'surfScale', 'gems', 'gemSize', 'gemRing',
    'lightAngle', 'lightHeight', 'shine', 'shadow', 'shadowDist', 'shadowSoft', 'wall', 'horizon', 'halo', 'haloSize', 'melt', 'meltCycles', 'sweep', 'glint', 'glintCycles', 'recarve',
    'rimPos', 'corePos', 'stainSpread', 'grooveDark', 'grain', 'gemPos', 'wallPos', 'floorPos', 'haloPos', 'offset', 'flow'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(gc), `${d[0]} is rounded in the shader`);
  for (const d of sc.params.filter(d => d[6] === 'bool')) ok(new RegExp('u_' + d[0] + ' > \\.5').test(gc), `${d[0]} is read as on/off`);
  ok(P('outline')[1].split('·').length === 7 && P('outline')[3] === 6 && P('window')[1].split('·').length === 5 && P('window')[3] === 4 && P('surface')[1].split('·').length === 5 && P('surface')[3] === 4,
    'seven outlines, five windows (none first) and five surfaces (smooth first), each with a name');
  ok(P('window')[2] === 0 && P('grooves')[2] === 0 && P('spirals')[2] === 0 && P('gems')[2] === 0 && P('shadow')[2] === 0 && P('halo')[2] === 0 && P('recarve')[2] === 0 && P('meltCycles')[2] === 0,
    'the window, grooves, spirals, gems, shadow, halo, re-carving and melt can each be turned off');
  const known = ['Shape', 'Layout', 'Details', 'Lips', 'Paint', 'Ink', 'Carving', 'Gems & light', 'Wall', 'Animation', 'Beat', 'Glow & effects', 'Colour & shading'];
  ok(/const PARAM_GROUPS = \['Shape', 'Layout', 'Details', 'Lips', 'Paint', 'Ink', 'Carving', 'Gems & light', 'Wall', [^\]]*'Animation', /.test(html), 'the panel has Carving, Gems & light and Wall groups');
  ok(Object.keys(sc.groups).every(k => sc.params.some(d => d[0] === k)) && Object.values(sc.groups).every(v => known.includes(v)), 'every grouped control exists and sits in a known group');
  ok(sc.params.every(d => ['offset', 'flow'].includes(d[0]) || sc.groups[d[0]]), 'every control but the colour offset and flow sits in a group');
  ok(['bevelW', 'grooves', 'spirals', 'surface'].every(k => sc.groups[k] === 'Carving') && ['gems', 'lightAngle', 'shadow'].every(k => sc.groups[k] === 'Gems & light') && ['wall', 'horizon', 'halo'].every(k => sc.groups[k] === 'Wall'), 'the new groups hold their controls');
  const img = g.indexOf('vec3 image(');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > img && g.indexOf('fwidth') < g.indexOf('if(', img), 'pixel width taken once, before any branch');
  // clocks: whole cycles and whole steps of the loop only
  const tUses = gc.match(/\bT\b[^;,)]*/g) || [];
  ok(tUses.length === 4 && tUses.sort().join('|') === 'T*floor(u_sweep + .5|T*gc + gemId*2.4|T*mc|T*mc', 'T only moves the melt, the light and the glints, in whole cycles');
  ok(/float mc = floor\(u_meltCycles \+ \.5\);/.test(gc) && /float gc = floor\(u_glintCycles \+ \.5\)/.test(gc), 'the melt and glint cycles are whole numbers');
  ok((gc.match(/uPhase[^;,)]*/g) || []).sort().join('|') === 'uPhase*(floor(u_flow + .5|uPhase*rc', 'uPhase only flows colour and steps the re-carve');
  ok(/float rc = floor\(u_recarve \+ \.5\);\n  crSalt = rc > 0\. \? mod\(floor\(uPhase\*rc\), rc\) : 0\.;/.test(g), 'the shader\'s re-carve step is the one modelled here');
  const salt = (u, n) => n > 0 ? ((Math.floor(u * n) % n) + n) % n : 0;
  let rcOk = true;
  for (let n = 0; n <= 24; n++) { if (salt(0, n) !== salt(1, n)) rcOk = false; const seen = new Set(); let jumps = 0, prev = salt(0, n); for (let i = 1; i <= 9600; i++) { const b = salt(i / 9600, n); seen.add(b); if (b !== prev) jumps++; prev = b; } if (seen.size !== Math.max(n, 1) || jumps !== (n > 1 ? n : 0)) rcOk = false; }
  ok(rcOk, 'it re-carves exactly "Re-carves / loop" times a loop (never when 0), and the loop meets itself');
  ok(/crSalt\*5\.3/.test(g) && /crSalt\*13\.1/.test(g) && /crSalt\*17\.3/.test(g), 'a re-carve shifts the noise, the features and the surface');
  // the profile: a rounded bevel, ported
  ok(/float eo = max\(-dO, 0\.\), t = clamp\(-d\/u_bevelW, 0\., 1\.\);\n  float H = u_bevelH\*u_bevelW\*\(1\. - \(1\. - t\)\*\(1\. - t\)\)/.test(g), 'the shader\'s bevel is the one modelled here');
  const bev = (e, w, h) => { const t = Math.min(Math.max(e / w, 0), 1); return h * w * (1 - (1 - t) * (1 - t)); };
  let bevOk = true;
  for (const w of [.02, .14, .4]) for (const h of [.5, 1, 2]) {
    if (bev(0, w, h) !== 0 || Math.abs(bev(w, w, h) - h * w) > 1e-12 || bev(2 * w, w, h) !== bev(w, w, h)) bevOk = false;
    const e = 1e-6, s0 = (bev(e, w, h) - bev(0, w, h)) / e, s1 = (bev(w, w, h) - bev(w - e, w, h)) / e;
    if (Math.abs(s0 - 2 * h) > 1e-3 || Math.abs(s1) > 1e-3) bevOk = false;
    for (let i = 1; i <= 100; i++) if (bev(i / 100 * w, w, h) < bev((i - 1) / 100 * w, w, h)) bevOk = false;
  }
  ok(bevOk, 'the bevel rises from the edge with slope 2 x height and levels off flat at the bevel width');
  // grooves, ported
  ok(/float s = \(eo - u_bevelW\*\.7\)\/u_grooveGap;\n    if\(s > 0\. && s < ng\)\{ float f = abs\(fract\(s\) - \.5\)\/\(u_grooveW\*\.5\); cut \+= \(f < 1\. \? sqrt\(1\. - f\*f\) : 0\.\)\*u_grooveDepth\*u_grooveGap\*\.6\*keep; \}/.test(g), 'the shader\'s grooves are the ones modelled here');
  const groove = (eo, ng, bw, gap, gw, dep) => { const s = (eo - bw * .7) / gap; if (!(s > 0 && s < ng)) return 0; const f = Math.abs(s - Math.floor(s) - .5) / (gw * .5); return (f < 1 ? Math.sqrt(1 - f * f) : 0) * dep * gap * .6; };
  let grOk = true;
  for (const ng of [1, 3, 8]) {
    const bw = .14, gap = .04, gw = .45, dep = .6;
    let count = 0, prev = 0;
    for (let i = 0; i <= 20000; i++) { const c = groove(i / 20000, ng, bw, gap, gw, dep); if (c > 0 && prev === 0) count++; prev = c; if (c > dep * gap * .6 + 1e-12) grOk = false; }
    if (count !== ng) grOk = false;
    if (Math.abs(groove(bw * .7 + gap * .5, ng, bw, gap, gw, dep) - dep * gap * .6) > 1e-12) grOk = false;
    if (groove(bw * .7 + gap * (.5 + gw * .5 + .01), ng, bw, gap, gw, dep) !== 0) grOk = false;
    if (groove(bw * .5, ng, bw, gap, gw, dep) !== 0 || groove(bw * .7 + gap * (ng + .5), ng, bw, gap, gw, dep) !== 0) grOk = false;
  }
  ok(grOk, '"Grooves" gouges that many grooves, starting inside the bevel, each "Groove width" of the spacing wide and deepest in the middle');
  ok(/keep = smoothstep\(0\., u_bevelW\*\.6, dW\)/.test(g), 'grooves fade out before they reach the window edge');
  ok(/st \*= 1\. - u_grooveDark\*\.7\*clamp\(inf\.y\/\(u_grooveGap\*\.6 \+ 1e-4\), 0\., 1\.\);/.test(g), 'the stain darkens in the cuts');
  // outline pieces, ported
  ok(/float crCone\(vec2 p, vec2 a, vec2 b, float ra, float rb\)\{ vec2 pa = p - a, ba = b - a; float h = clamp\(dot\(pa, ba\)\/dot\(ba, ba\), 0\., 1\.\); return length\(pa - ba\*h\) - mix\(ra, rb, h\); \}/.test(g), 'the shader\'s tapered limbs are the ones modelled here');
  const cone = (p, a, b, ra, rb) => { const pa = [p[0] - a[0], p[1] - a[1]], ba = [b[0] - a[0], b[1] - a[1]], h = Math.min(Math.max((pa[0] * ba[0] + pa[1] * ba[1]) / (ba[0] ** 2 + ba[1] ** 2), 0), 1); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h) - (ra + (rb - ra) * h); };
  ok(Math.abs(cone([0, .3], [0, 0], [1, 0], .2, .05) - .1) < 1e-12 && Math.abs(cone([1, .3], [0, 0], [1, 0], .2, .05) - .25) < 1e-12 && Math.abs(cone([-.5, 0], [0, 0], [1, 0], .2, .05) - .3) < 1e-12 && cone([.5, 0], [0, 0], [1, 0], .2, .05) < 0,
    'a limb is wide at its root, thin at its tip, and solid along its axis');
  ok(/return smin\(d, dd, \.06\);/.test(g) && /if\(ol < \.5\) return d;/.test(g), 'the blob outline is the bare oval; the others melt their features into it');
  ok(/w\.x \*= m\.x\/sx;/.test(g) && /float sx = mir \? sqrt\(m\.x\*m\.x \+ \.02\) : m\.x;/.test(g), 'mirrored, the wobble has no crease at the centre line');
  // the window, wall, halo and shadow
  ok(/col = bgOver\(wc, col, inWin\);/.test(g) && /\*\(1\. - inWin\)/.test(g), 'the wall and halo stay out of the window, so it shows what\'s behind');
  ok(/vec4 col = vec4\(background\(gl_FragCoord\.xy\/uRes\), 1\.\);/.test(g), 'the window shows the background (see-through on a clear ground)');
  ok(/vec2 qs = q \+ vec2\(cos\(la\), sin\(la\)\)\*u_shadowDist\/S;/.test(g) && /float la = u_lightAngle \+ T\*floor\(u_sweep \+ \.5\);/.test(g) && /vec3 Ld = normalize\(vec3\(cos\(la\)\*cos\(el\), sin\(la\)\*cos\(el\), sin\(el\)\)\)/.test(g),
    'the drop shadow falls away from the light (a pixel reads the frame one shadow-distance toward the light)');
  ok(/max\(crOutline\(qs\), -crWindow\(qs\)\)/.test(g), 'the shadow has the window\'s hole in it too');
  ok(/vec3 n = normalize\(vec3\(-\(crHeight\(q \+ vec2\(e, 0\.\), i1\) - H0\)\/e, -\(crHeight\(q \+ vec2\(0\., e\), i2\) - H0\)\/e, 1\.\)\);/.test(g) && /float e = px\/S;/.test(g), 'normals come from the carved height one pixel apart, so the grooves and texture catch the light');
  ok(/if\(r < 1\.3 && d < -gs\*\.3\)/.test(g), 'gems are only set where the frame is');
  // presets
  const B = R.BANKS.carvedRelief, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.carvedRelief.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Molten pink,Flame frame,Cloud frame,Sunburst,Bone knobs,Fur blob', 'the presets');
  ok(ids.every(k => k in base.p), 'the base preset sets every control');
  ok(B.every(b => Object.keys(b.p).every(k => ids.includes(k))), 'presets only set real controls');
  ok(B.every(b => b.p.window >= 1), 'every preset is a frame, with a window');
  ok(new Set(B.map(b => b.p.outline)).size >= 5 && B.some(b => b.p.mirror === 0), 'between them the presets show five outlines, and one breaks the mirror');
  ok(new Set(B.map(b => b.p.surface)).size >= 4 && B.some(b => b.p.gems > 0) && B.some(b => b.p.recarve > 0) && B.some(b => b.p.sweep !== 0) && B.some(b => b.p.wall > .5 && b.p.halo > 0), 'and four surfaces, gems, a re-carve, a light sweep and a wall with a halo');
  ok(B.filter(b => b.bg.mode === 2).length >= 3, 'several presets are on clear grounds, ready to stack');
  const on6 = x => { const y = x * 6; return Math.abs(y - Math.round(y)) < .01; };
  ok(['rimPos', 'corePos', 'gemPos', 'wallPos', 'floorPos', 'haloPos'].every(k => on6(base.p[k])) && new Set(['rimPos', 'corePos', 'gemPos', 'wallPos', 'floorPos', 'haloPos'].map(k => Math.round(base.p[k] * 6))).size === 6, 'the base preset\'s six colours each sit on their own stop');
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), stop = (b, k) => hex(b.pal.stops[Math.round(b.p[k] * 6) % 6]);
  const [rr, rg, rb] = stop(base, 'rimPos'), [cr, cg, cb] = stop(base, 'corePos'), [wr, wg, wb] = stop(base, 'wallPos'), [fr2, fg, fb] = stop(base, 'floorPos');
  ok(rr > 200 && rg > 170 && rb < 120 && cr > 200 && cg < 120, 'molten pink: yellow rims staining to pink-red');
  ok(wb > wr + 80 && fr2 > fb + 80 && base.p.wall === 1 && base.p.halo > 0, 'hung on a blue wall over a red floor, with a halo');
  ok(B.every(b => R.MOTION_DEFS.carvedRelief.every(m => m.split('|')[1].split(';').every(t => { const [k] = t.trim().split(' '); const [ns, id] = k.split('.'); return ns === 'm' || ids.includes(id); }))), 'every motion set moves real controls');
  // where it sits
  const defs = R.SCENE_DEFS, list = R.visMatch('carved', sc.name, B.map(b => b.name));
  ok(list && list.preset === -1 && R.VIS_ORDER.includes('carvedRelief'), 'searching "carved" finds it in the visualizer list');
}

section('gradient field airbrush');
{
  const sc = R.SCENES.gradField, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  const ids = ['spray', 'dot', 'sprayCycles', 'floor', 'horizon', 'horizonSoft', 'floorPos', 'halo', 'haloX', 'haloY', 'haloSize', 'haloSoft', 'haloPos'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(P('spray')[5] === 0 && P('floor')[5] === 0 && P('halo')[5] === 0 && P('sprayCycles')[5] === 0, 'all of it is off by default, so existing gradients and starters look the same');
  ok(P('sprayCycles')[6] === 'int' && /floor\(u_sprayCycles \+ \.5\)/.test(gc) && P('floor')[6] === 'bool' && /if\(u_floor > \.5\)/.test(gc), 're-sprays are whole numbers; the floor is on or off');
  ok(['floor', 'horizon', 'horizonSoft', 'floorPos', 'halo', 'haloX', 'haloY', 'haloSize', 'haloSoft', 'haloPos'].every(k => sc.groups[k] === 'Wall') && sc.groups.spray === 'Glow & effects' && sc.groups.dot === 'Glow & effects' && sc.groups.sprayCycles === 'Animation',
    'the floor and halo sit in the Wall group, the speckle with the effects, the re-spray with the animation');
  // re-spray: fixed, or a whole number of times a loop
  ok(/float sc = floor\(u_sprayCycles \+ \.5\), salt = sc > 0\. \? mod\(floor\(uPhase\*sc\), sc\) : 0\.;\n  vec2 dc = floor\(p\/u_dot\) \+ salt\*vec2\(17\.3, 5\.9\);/.test(g), 'the shader\'s dots and re-spray are the ones modelled here');
  const salt = (u, n) => n > 0 ? ((Math.floor(u * n) % n) + n) % n : 0;
  let rsOk = true;
  for (let n = 0; n <= 24; n++) { if (salt(0, n) !== salt(1, n)) rsOk = false; let jumps = 0, prev = salt(0, n); for (let i = 1; i <= 9600; i++) { const b = salt(i / 9600, n); if (b !== prev) jumps++; prev = b; } if (jumps !== (n > 1 ? n : 0)) rsOk = false; }
  ok(rsOk, 'the dots re-spray exactly "Re-sprays / loop" times a loop (never when 0), and the loop meets itself');
  ok((gc.match(/uPhase\*sc\b/g) || []).length === 1 && !/\bT\b/.test(gc.slice(gc.indexOf('float sc ='))), 'nothing else in the airbrush moves with time');
  // the ramp speckle: each dot reads the ramp a little early or late, clamped, before the bands
  const jit = gc.indexOf('f = clamp(f + (hash12(dc) - .5)*u_spray*.35, 0., 1.);');
  ok(jit > gc.indexOf('f = pow(f, u_bias);') && jit < gc.indexOf('float nb = floor(u_bands + .5);'), 'the speckle shifts the ramp by up to ±spray x .175, clamped, after the bias and before the bands');
  // speckled edges, ported: unbiased, and nothing lights where the edge has no coverage (even for a hash of exactly 0)
  ok((gc.match(/mix\((fl|g), float\(hash12\(dc \+ (31\.7|63\.1)\) < \1\), spk\)/g) || []).length === 2 && /float spk = min\(u_spray\*2\., 1\.\);/.test(gc), 'the floor and halo edges break into dots the same way');
  const speck = (c, h, spk) => c + ((h < c ? 1 : 0) - c) * spk;
  let spOk = true;
  for (const spk of [0, .5, 1]) {
    if (speck(0, 0, spk) !== 0 || speck(1, 0, spk) !== 1 || speck(1, .9999, spk) !== 1) spOk = false;
    for (const c of [.1, .37, .8]) { let sum = 0; const n = 20000; for (let i = 0; i < n; i++) sum += speck(c, (i + .5) / n, spk); if (Math.abs(sum / n - c) > 1e-3) spOk = false; }
  }
  ok(spOk, 'a speckled edge keeps its average coverage, stays empty where there\'s none and full where it\'s full');
  // the floor and halo, ported
  ok(/float fl = smoothstep\(-u_horizonSoft - 1e-4, u_horizonSoft \+ 1e-4, u_horizon - p\.y\);/.test(g) && /col = mix\(col, pal\(u_floorPos \+ uPhase\*uPalCycles\), fl\);/.test(g), 'the shader\'s floor is the one modelled here');
  const ssJ = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const floorAt = (y, hz, soft) => ssJ(-soft - 1e-4, soft + 1e-4, hz - y);
  ok(floorAt(-.9, -.45, .03) === 1 && floorAt(0, -.45, .03) === 0 && Math.abs(floorAt(-.45, -.45, .03) - .5) < 1e-9 && floorAt(-.46, -.45, 0) === 1 && floorAt(-.44, -.45, 0) === 0, 'the floor fills below the horizon, the wall shows above, and a softness of 0 gives a clean line');
  ok(/float g = 1\. - smoothstep\(u_haloSize\*\(1\. - u_haloSoft\) - 1e-4, u_haloSize, length\(p - vec2\(u_haloX, u_haloY\)\)\);/.test(g) && /col = mix\(col, pal\(u_haloPos \+ uPhase\*uPalCycles\), g\*u_halo\);/.test(g), 'the shader\'s halo is the one modelled here');
  const haloAt = (d, size, soft) => 1 - ssJ(size * (1 - soft) - 1e-4, size, d);
  ok(haloAt(0, .5, .6) === 1 && haloAt(.5, .5, .6) === 0 && haloAt(.9, .5, .6) === 0 && haloAt(.2, .5, .6) > .5 && haloAt(.51, .5, 0) === 0 && haloAt(.49, .5, 0) === 1 && haloAt(0, .5, 1) > .999 && haloAt(.25, .5, 1) > .4 && haloAt(.25, .5, 1) < .6, 'the halo is full at its centre, gone past its size, softens toward the edge, and works at softness 0 and 1');
  ok(gc.indexOf('if(u_floor > .5)') > gc.indexOf('if(u_falloff > 0.)') && gc.indexOf('if(u_halo > 0.)') > gc.indexOf('if(u_floor > .5)'), 'the floor goes over the wall, and the halo is sprayed over both');
  // presets: the airbrush took the two slots no starter uses
  const B = R.BANKS.gradField;
  ok(B[2].name === 'Blue wall halo', 'Blue wall halo replaces Conic spin (Speckled sunset, which replaced Spiral bands, later gave way to Aurora)');
  const used = new Set(); for (const d of R.SCENE_DEFS) if (d.name !== 'Gallery wall') for (const l of d.layers) if (l.vis === 'gradField') used.add(l.preset);
  ok(!used.has(2) && !used.has(3), 'no starter that came before them used the replaced presets (Gallery wall was built on Blue wall halo)');
  ok(ids.every(k => k in B[0].p), 'the base preset sets every new control');
  ok(B.filter((b, i) => ![2, 3].includes(i)).every(b => b.p.spray === 0 && b.p.floor === 0 && b.p.halo === 0), 'the other presets are unchanged (no speckle, floor or halo)');
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), at = (b, x) => hex(b.pal.stops[Math.round(((x % 1) + 1) % 1 * b.pal.stops.length) % b.pal.stops.length]);
  const bw = B[2], [wr, wgg, wb] = at(bw, 0), [fr, fg, fb] = at(bw, bw.p.floorPos), [hr, hg, hb] = at(bw, bw.p.haloPos);
  ok(bw.p.floor === 1 && bw.p.halo === 1 && bw.p.spray > 0 && bw.p.flow === 0 && bw.g.stopSoft === 0, 'Blue wall halo: a still, speckled wall with a floor and a full halo');
  ok(wb > wr + 100 && fr > fb + 100 && fr > fg + 100 && hr > 200 && hg > 180 && hb < 120, 'a saturated blue wall, a red floor and a yellow halo');
  ok(Math.abs(bw.p.haloX - bw.p.cx) < 1e-9 && Math.abs(bw.p.haloY - bw.p.cy) < 1e-9 && bw.p.horizon < bw.p.haloY - bw.p.haloSize * .5, 'the wall\'s gradient is centred on the halo, and the halo sits above the floor');
  ok(bw.g.palScale * 1 <= .25 + 1e-9, 'the wall ramp only spans its two blues, so it never reaches the halo or floor colours');
  const M = R.MOTION_DEFS.gradField;
  ok(M.length === 6 && M.includes('Halo breathe | p.haloSize sin 2 .06; p.halo sin 2 .15') && M.includes('Halo drift | p.haloX sin 1 .12; p.haloY sin 2 .06'), 'two new motion sets breathe and drift the halo');
}

section('glitter & rhinestones');
{
  const sc = R.SCENES.fxGlitter, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === 'fx' && sc.section === 'fx' && R.isFx('fxGlitter'), 'an effect layer: it reads the picture below, so it can sit on its lights or darks and take its colours');
  const ids = ['sparkle', 'amount', 'density', 'fill', 'fleckSize', 'layout', 'stoneSize', 'spacing', 'star', 'glintCycles', 'sharp', 'where', 'threshold', 'soft', 'colour', 'colPos', 'colSpread', 'rescatter', 'flow'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(gc), `${d[0]} is rounded in the shader`);
  ok(P('sparkle')[1].split('·').length === 3 && P('where')[1].split('·').length === 3 && P('colour')[1].split('·').length === 4 && P('layout')[1].split('·').length === 2, 'glitter, rhinestones or both; everywhere, lights or darks; four colour sources; rows or scattered');
  ok(P('glintCycles')[2] >= 1 && P('rescatter')[2] === 0 && P('spacing')[2] > 1, 'every sparkle glints at least once a loop; re-scattering can be off; stones never overlap in rows');
  const img = g.indexOf('vec3 image(');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > img && g.indexOf('fwidth') < g.indexOf('if(', img), 'pixel width taken once, before any branch');
  // clocks
  ok((gc.match(/\bT\b[^;,)]*/g) || []).sort().join('|') === 'T*gc + h.y*TAU|T*gc + hz*TAU' && /float gc = floor\(u_glintCycles \+ \.5\)/.test(gc), 'only the glints move with T, in whole cycles, each on its own phase');
  ok((gc.match(/uPhase[^;,)]*/g) || []).sort().join('|') === 'uPhase*(floor(u_flow + .5|uPhase*rs', 'uPhase only flows colour and steps the re-scatter');
  ok(/float rs = floor\(u_rescatter \+ \.5\), salt = rs > 0\. \? mod\(floor\(uPhase\*rs\), rs\) : 0\.;/.test(g), 'the shader\'s re-scatter is the one modelled here');
  const salt = (u, n) => n > 0 ? ((Math.floor(u * n) % n) + n) % n : 0;
  let rsOk = true;
  for (let n = 0; n <= 24; n++) { if (salt(0, n) !== salt(1, n)) rsOk = false; let jumps = 0, prev = salt(0, n); for (let i = 1; i <= 9600; i++) { const b = salt(i / 9600, n); if (b !== prev) jumps++; prev = b; } if (jumps !== (n > 1 ? n : 0)) rsOk = false; }
  ok(rsOk, 'the sparkles re-scatter exactly "Re-scatters / loop" times a loop (never when 0), and the loop meets itself');
  ok((g.match(/float g = pow\(max\(sin\(T\*gc \+ (hz|h\.y)\*TAU\), 0\.\), u_sharp\);/g) || []).length === 2, 'flecks and stones glint the same way');
  const glint = (u, n, ph, k) => Math.pow(Math.max(Math.sin(2 * Math.PI * u * n + ph * 2 * Math.PI), 0), k);
  let glOk = true;
  for (let n = 1; n <= 8; n++) for (const ph of [0, .23, .71]) for (const k of [1, 12, 40]) {
    if (Math.abs(glint(0, n, ph, k) - glint(1, n, ph, k)) > 1e-9) glOk = false;
    let flashes = 0, on = glint(0, n, ph, k) > .5; for (let i = 1; i <= 8000; i++) { const o = glint(i / 8000, n, ph, k) > .5; if (o && !on) flashes++; on = o; }
    if (flashes !== n && !(flashes === n - 1 && glint(0, n, ph, k) > .5)) glOk = false;
  }
  ok(glOk, 'each sparkle flashes "Glints / loop" times a loop, and the loop meets itself');
  // coverage, judged at each sparkle's centre
  ok(/float k = smoothstep\(u_threshold - u_soft, u_threshold \+ u_soft, srcLum\(c\)\);\n  return w < 1\.5 \? k : 1\. - k;/.test(g) && /if\(w < \.5\) return 1\.;/.test(g), 'the shader\'s coverage is the one modelled here');
  ok((gc.match(/glCov\(c\)/g) || []).length === 2 && !/glCov\(p\)/.test(gc), 'coverage is read at each fleck\'s and stone\'s centre, so none is cut in half by an edge in the picture');
  const ssJ = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const cov = (w, lum, th, sf) => w === 0 ? 1 : w === 1 ? ssJ(th - sf, th + sf, lum) : 1 - ssJ(th - sf, th + sf, lum);
  ok(cov(0, .1, .5, .1) === 1 && cov(1, .9, .5, .1) === 1 && cov(1, .1, .5, .1) === 0 && cov(2, .1, .5, .1) === 1 && cov(2, .9, .5, .1) === 0 && Math.abs(cov(1, .5, .5, .1) - .5) < 1e-12, 'everywhere covers all; "lights" covers above the threshold, "darks" below, softly across it');
  // glitter geometry: a fleck stays inside its own cell, so no neighbours are needed
  ok(/vec2 c = \(id \+ \.3 \+ \.4\*h\.yz\)\*cs;/.test(g) && /r = u_fleckSize\*\.25\*cs\*\(\.6 \+ \.4\*h\.y\);/.test(g) && /float hx = max\(v\.x\*\.866 \+ v\.y\*\.5, v\.y\);/.test(g), 'the shader\'s flecks are the ones modelled here');
  let hexMax = 0; for (let i = 0; i < 3600; i++) { const a = i / 3600 * 2 * Math.PI, x = Math.abs(Math.cos(a)), y = Math.abs(Math.sin(a)), hx = Math.max(x * .866 + y * .5, y); hexMax = Math.max(hexMax, 1 / hx); }
  ok(.3 >= .25 * 1 * hexMax - 1e-9, `the biggest fleck (reach ${(.25 * hexMax).toFixed(3)} of a cell) never crosses its cell's edge (.3 away)`);
  // rhinestones: the 3 x 3 search finds every stone that can touch a pixel, star included
  ok(/float ry = floor\(g0\.y\) \+ float\(j\), sh = rows \? mod\(ry, 2\.\)\*\.5 : 0\.;/.test(g) && /vec2 id = vec2\(floor\(g0\.x - sh\) \+ float\(k\), ry\);/.test(g)
    && /vec2 c = rows \? \(id \+ vec2\(\.5 \+ sh, \.5\)\)\*sp : \(id \+ \.2 \+ \.6\*h\.xy\)\*sp;/.test(g) && /float L = min\(u_star\*2\.\*R\*\(\.6 \+ \.4\*g\), sp\*\.95\)/.test(g) && /vec2 w = v - vec2\(-\.3, \.3\)\*R/.test(g), 'the shader\'s stone layout and star reach are the ones modelled here');
  const fr = x => x - Math.floor(x);
  const centre = (ix, iy, rows, hx, hy) => rows ? [(ix + .5 + (((iy % 2) + 2) % 2) * .5), iy + .5] : [ix + .2 + .6 * hx, iy + .2 + .6 * hy];
  let srOk = true;
  for (const rows of [true, false]) for (const spacing of [1.1, 1.6, 4]) for (let t = 0; t < 400; t++) {
    const px = (Math.sin(t * 12.9898) * 43758.5453 % 1) * 20, py = (Math.sin(t * 78.233) * 12543.123 % 1) * 20, R = 1 / (2 * spacing);   // in pitches
    const reach = .95 + Math.hypot(.3, .3) * R + 1e-9;
    const seen = new Set();
    for (let j = -1; j <= 1; j++) { const ry = Math.floor(py) + j, sh = rows ? (((ry % 2) + 2) % 2) * .5 : 0; for (let k = -1; k <= 1; k++) seen.add((Math.floor(px - sh) + k) + ',' + ry); }
    for (let iy = Math.floor(py) - 4; iy <= Math.floor(py) + 4; iy++) for (let ix = Math.floor(px) - 4; ix <= Math.floor(px) + 4; ix++) {
      for (const [hx, hy] of rows ? [[0, 0]] : [[0, 0], [1, 1], [0, 1], [1, 0]]) {
        const [cx, cy] = centre(ix, iy, rows, hx, hy);
        if (Math.hypot(px - cx, py - cy) < Math.max(reach, R + .01) && !seen.has(ix + ',' + iy)) srOk = false;
      }
    }
  }
  ok(srOk, 'every stone whose body or star can reach a pixel is among the 3 x 3 cells searched, in rows and scattered');
  ok(/if\(!rows && h\.z > \.75\) continue;/.test(g) && (g.match(/continue;/g) || []).length === 2, 'rows are complete; only the scattered layout leaves a quarter of its cells empty');
  ok(/float lit = cos\(fa - 2\.356\);/.test(g) && /fa = floor\(a\/\(TAU\/8\.\) \+ \.5\)\*\(TAU\/8\.\)/.test(g), 'eight facets, brightest toward the upper left, where the star\'s highlight sits');
  // colour
  ok(/if\(m < \.5\) return min\(src\(c\)\*1\.5 \+ \.12, vec3\(1\.\)\);/.test(g) && /if\(m < 1\.5\) return pal\(off \+ h\*u_colSpread\);/.test(g), 'colour from the picture below (lifted, so it sparkles) or spread along the palette');
  const silver = (g.match(/return vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)\*\(\.92/) || []).slice(1).map(Number), gold = (g.match(/return vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)\*\(\.9 \+/) || []).slice(1).map(Number);
  ok(silver.length === 3 && Math.max(...silver) - Math.min(...silver) < .1 && silver[2] >= silver[0], 'silver is a cool near-neutral');
  ok(gold.length === 3 && gold[0] > gold[1] && gold[1] > gold[2] + .3, 'gold is warm');
  // presets
  const B = R.BANKS.fxGlitter, base = B[0];
  ok(B.length === 6 && R.MOTION_DEFS.fxGlitter.length === 6, 'six presets and six motion sets');
  ok(B.map(b => b.name).join() === 'Fine glitter,Gold dust,Rhinestone rows,Scattered stones,Disco sparkle,Twinkle', 'the presets');
  ok(ids.every(k => k in base.p) && B.every(b => Object.keys(b.p).every(k => ids.includes(k))), 'the base preset sets every control; the others only real ones');
  ok(new Set(B.map(b => b.p.sparkle)).size === 3 && new Set(B.map(b => b.p.where)).size === 3 && new Set(B.map(b => b.p.colour)).size === 4 && B.some(b => b.p.sparkle === 1 && b.p.layout === 1) && B.some(b => b.p.sparkle === 1 && b.p.layout === 0),
    'between them: glitter, rhinestones in rows and scattered, both; everywhere, lights and darks; all four colour sources');
  ok(B[1].p.colour === 3 && B[1].p.where === 2, 'Gold dust settles in the darks');
  ok(R.MOTION_DEFS.fxGlitter.every(m => m.split('|')[1].split(';').every(t => { const [ns, id] = t.trim().split(' ')[0].split('.'); return ns === 'm' || ids.includes(id); })), 'every motion set moves real controls');
}

/* Voronoi cells: cartoon stones (#159) */
section('voronoi cartoon stones');
{
  const sc = R.SCENES.voronoi, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  const ids = ['round', 'inkW', 'rimW', 'lightAngle', 'tones', 'strokes', 'pits', 'shine', 'wobble', 'wobbleCycles'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  for (const id of ['tones', 'strokes', 'pits', 'wobbleCycles']) ok(P(id)[4] === 1 && P(id)[6] === 'int' && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(P('style')[3] === 5 && /\} else if\(st > 4\.5\)\{\s+\/\/ cartoon stones/.test(g), 'cartoon stones is the sixth style');
  ok(P('tones')[1].split(':')[1].split('·').length === 2 && P('wobbleCycles')[2] >= 1, 'two or three tones; the wobble, when on, runs at least one whole cycle a loop');
  ok(P('strokes')[3] === 4 && P('pits')[3] === 4 && /for\(int k = 0; k < 4; k\+\+\)/.test(gc), 'the marks loop runs as far as the most strokes and pits a stone can have');
  ok(['round', 'inkW', 'rimW', 'lightAngle', 'tones', 'strokes', 'pits', 'shine'].every(id => sc.groups[id] === 'Details') && sc.groups.wobble === 'Animation' && sc.groups.wobbleCycles === 'Animation', 'stone controls sit under Details, the wobble under Animation');
  ok(/mt = st > 4\.5 \? 0\. : floor\(u_metric \+ \.5\)/.test(g), 'stones always use euclidean distance, so their outlines are exact');
  ok(/bdR = smin\(bdR, d, rk\)/.test(g) && /rk = max\(u_round, 1e-4\)/.test(g), 'stones round their corners with a smooth minimum over the bisectors (never dividing by zero)');
  // the shader's smooth minimum rounds a corner: at a 90° corner exactly "gap" from both edges the point is cut away, but the middle of an edge is not
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0); return Math.min(a, b) - h * h * .25 / Math.max(k, 1e-6); };
  ok(/float smin\(float a, float b, float k\)\{ float h = max\(k - abs\(a - b\), 0\.\); return min\(a, b\) - h\*h\*\.25\/max\(k, 1e-6\); \}/.test(script), 'the smooth minimum is the one modelled here');
  const gap = .04;
  ok(smin(gap + .01, gap + .01, .12) < gap && Math.abs(smin(gap + .01, .9, .12) - (gap + .01)) < 1e-12 && smin(gap + .01, gap + .01, 1e-4) > gap, 'rounding cuts the corners away but leaves the edges alone; with rounding 0 the corners stay sharp');
  // seamless wobble: a circle through noise, whole times a loop
  ok(/float wa = T\*floor\(u_wobbleCycles \+ \.5\);\s+vec2 w = g\*1\.7 \+ \.6\*vec2\(cos\(wa\), sin\(wa\)\);/.test(g), 'the wobble walks a closed circle through noise a whole number of times per loop');
  ok(/if\(u_wobble > 0\.\)\{[^}]*\}\s+vec2 c = floor\(g\)/.test(g), 'the wobble moves the lookup before the cell search, so the outlines (not just the paint) wobble');
  // light, rims and marks
  ok(/vec2 L = rot\(u_angle \+ T\*floor\(u_spin \+ \.5\)\)\*vec2\(cos\(u_lightAngle\), sin\(u_lightAngle\)\)/.test(g) && /vec2 c = floor\(g\)/.test(g) && /vec2 g = rot\(u_angle \+ T\*floor\(u_spin \+ \.5\)\)\*p/.test(g), 'the light is turned with the cells, so it stays put on screen while the view spins');
  ok(/float fc = dot\(normalize\(nsum \+ 1e-6\), L\)/.test(g) && /nsum \+= n\*exp\(-d\*20\.\)/.test(g), 'the rim faces are judged by the outward normal of the nearest edges');
  ok(/si - u_rimW\*clamp\(\(fc - \.1\)\*1\.6, 0\., 1\.\)/.test(g) && /si - u_rimW\*\.8\*clamp\(\(-fc - \.15\)\*1\.6, 0\., 1\.\)\)\)\*floor\(u_tones \+ \.5\)/.test(g), 'a lit rim on the side facing the light, a shadowed rim opposite (only with three tones), both tapering away');
  const rimW = (fc, w) => w * Math.min(Math.max((fc - .1) * 1.6, 0), 1);
  ok(rimW(1, .08) === .08 && rimW(0, .08) === 0 && rimW(-1, .08) === 0 && rimW(.5, .08) > 0 && rimW(.5, .08) < .08, 'the rim is full width facing the light, tapers at the sides, and is gone on the far side');
  ok(/float inner = smoothstep\(\.01, \.03, si\);/.test(g) && /sk\*inner/.test(g) && /pt\*inner/.test(g), 'strokes and pits keep off the outline');
  ok(/vec2 sc0 = L\*\(\.1 \+ \.12\*h\.x\)/.test(g), 'highlight strokes sit on the lit side of each stone');
  ok(/col = vec4\(mix\(borderC, inkC, smoothstep\(-px, px, sd\)\), 0\.\);\s+col = bgOver\(col, sc, smoothstep\(-px, px, si\)\);/.test(g) && /float sd = bdR - u_borderW\*\.5, si = sd - u_inkW;/.test(g), 'grout fills the gap, a darker outline rings each stone, then the painted stone');
  ok((g.match(/fwidth/g) || []).length === 1, 'pixel width still taken once');
  // presets and motion
  const B = R.BANKS.voronoi, by = n => B.find(p => p.n === n || p.name === n);
  const stones = ['Blue cobbles', 'Mossy stones', 'Lava rocks'].map(by);
  ok(stones.every(p => p && p.p.style === 5), 'presets: blue cobbles, mossy stones, lava rocks');
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const pals = stones.map(p => (p.pal && p.pal.stops) || []);
  const blueish = pals[0].filter(c => { const [r, gg, b] = hex(c); return b > r && b > gg; }).length;
  ok(blueish >= 4, 'blue cobbles are painted from blues');
  ok(stones[2].p.borderDark === 0 && stones[2].p.glow > 0 && stones[2].p.wobble > 0, 'lava rocks: bright, glowing grout and wobbling outlines');
  ok(B[3] && (B[3].n || B[3].name) === 'Neon web', 'the starter\'s Voronoi layer (preset 4) is still Neon web');
  const M = R.MOTION_DEFS.voronoi.join('\n');
  ok(/Light swing \| p\.lightAngle/.test(M) && /Stone wobble \| p\.wobble/.test(M), 'motion sets swing the light and swell the wobble');
}

/* Molten sculpture visualizer (#161) */
section('molten sculpture');
{
  const sc = R.SCENES.molten, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '3d' && sc.custom && /#define CUSTOM_SHADE/.test(g) && /vec3 sceneShade\(vec3 p, vec3 n, vec3 rd, vec3 m\)/.test(g), 'a raymarched 3D scene with its own shading');
  const ids = ['form', 'size', 'blobby', 'legW', 'lobes', 'lobeAmt', 'lobeShape', 'holes', 'holeSize', 'surface', 'bump', 'bumpScale', 'grooves', 'grooveN', 'grooveDepth',
    'gems', 'gemSize', 'gemPos', 'gemStep', 'stainBy', 'stainA', 'stainB', 'stainSoft', 'melt', 'meltSwing', 'meltCycles', 'spin', 'turn', 'lightAngle', 'lightCycles',
    'gloss', 'rim', 'shadow', 'floor', 'floorPos'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const id of ['form', 'lobes', 'holes', 'grooves', 'grooveN', 'gems', 'meltCycles', 'spin', 'lightCycles']) ok(P(id)[4] === 1 && P(id)[6] === 'int' && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  const opts = id => P(id)[1].split(':')[1].split('·').map(x => x.trim());
  ok(opts('form').join() === 'table,chair,bed,stool,pillar,throne' && P('form')[3] === 5, 'forms: a table, a chair, a bed, a stool, a pillar, a throne');
  ok(opts('lobeShape').join() === 'round,flame' && opts('surface').join() === 'dimpled,chiselled' && opts('grooves').join() === 'none,spiral,rings' && opts('stainBy').join() === 'height,distance from the edge', 'round or flame lobes; dimpled or chiselled; spiral or ring grooves; stain by height or by distance from the edge');
  ok((gc.match(/else if\(fm < \d\.5\)/g) || []).length >= 8 && /if\(fm < \.5\)\{ gC = /.test(gc), 'every form sets up its carved panel and builds its own parts');
  // seamless clocks
  ok((gc.match(/\bT\b[^;,)]*/g) || []).sort().join('|') === 'T*floor(u_lightCycles + .5|T*floor(u_spin + .5|T*mc' && /mc = floor\(u_meltCycles \+ \.5\)/.test(gc), 'only the melt, the turn and the light sweep move, each in whole cycles');
  ok((gc.match(/uPhase[^;,)]*/g) || []).join('|') === 'uPhase*uPalCycles', 'uPhase only cycles the palette');
  ok(/float m = u_melt \+ u_meltSwing\*\(\.5 - \.5\*cos\(T\*mc\)\)/.test(g), 'the shader\'s melt is the one modelled here');
  const melt = (u, mc, base, sw) => base + sw * (.5 - .5 * Math.cos(2 * Math.PI * u * mc));
  let mOk = true;
  for (let mc = 0; mc <= 4; mc++) for (const sw of [0, .3, 1]) { if (Math.abs(melt(0, mc, .1, sw) - melt(1, mc, .1, sw)) > 1e-9) mOk = false; if (mc > 0 && sw > 0 && Math.abs(melt(.5 / mc, mc, .1, sw) - .1 - sw) > 1e-9) mOk = false; }
  ok(mOk && melt(.37, 0, .2, .9) === .2, 'the melt meets itself at the loop, swings fully each cycle, and holds still at 0 cycles');
  ok(/hgt = clamp\(q\.y \+ 1\., 0\., 2\.2\)/.test(g) && /q\.y \+= m\*\.2\*hgt\*/.test(g) && /q\.xz \/= 1\. \+ m\*\.35\*max\(0\., 1\. - hgt\*1\.4\)/.test(g), 'melting sags the top and spreads the foot, but leaves the floor line (y = −1) where it is');
  // feet on the floor, at every size
  ok(/length\(q - vec3\(b\.x, -1\. \+ r\*1\.25, b\.z\)\) - r\*1\.25/.test(g) && /vec3 q = p\/S;/.test(g) && /res\.x \*= S;/.test(g) && /p\.y \+ u_size < res\.x\) res = vec3\(p\.y \+ u_size, 0\., 1\.\)/.test(g), 'the shader\'s feet and floor are the ones modelled here');
  let feet = true;
  for (const S of [.5, 1, 1.5]) for (const r of [.05, .12, .3]) if (Math.abs((-1 + r * 1.25 - r * 1.25) * S - (-S)) > 1e-12) feet = false;
  ok(feet, 'every ball foot rests exactly on the floor, whatever the size and leg thickness');
  // the carved panel
  ok(/f = nl < \.5 \? 0\. : u_lobeShape < \.5 \? cos\(nl\*a\) : 1\. - 2\.\*abs\(sin\(nl\*a\*\.5\)\)/.test(g), 'the shader\'s lobes are the ones modelled here');
  const flame = (a, n) => 1 - 2 * Math.abs(Math.sin(n * a * .5)), e = 1e-5;
  let lobeOk = true;
  for (let n = 1; n <= 12; n++) {
    const tip = 0, dl = (flame(tip, n) - flame(tip - e, n)) / e, dr = (flame(tip + e, n) - flame(tip, n)) / e;
    if (!(flame(tip, n) === 1 && dl > n * .9 && dr < -n * .9)) lobeOk = false;                 // a sharp point at every tip
    if (Math.abs(flame(Math.PI, n) - flame(-Math.PI, n)) > 1e-9 || Math.abs(Math.cos(n * Math.PI) - Math.cos(-n * Math.PI)) > 1e-9) lobeOk = false;   // no seam behind
    for (let i = 0; i <= 360; i++) { const a = -Math.PI + i * Math.PI / 180, f = flame(a, n); if (f < -1 - 1e-9 || f > 1 + 1e-9) lobeOk = false; }
  }
  ok(lobeOk, 'flame lobes come to sharp points, round lobes stay smooth; both run between −1 and 1 and close up behind the panel');
  ok(/float x = r\*gn \+ \(gs < 1\.5 \? a\/TAU : 0\.\);/.test(g) && /smoothstep\(rr - \.04, rr - \.2, r\)/.test(g), 'a spiral (radius plus angle) or rings (radius only), kept off the rim');
  const fr = x => x - Math.floor(x);
  let spOk = true;
  for (let gn = 1; gn <= 14; gn++) for (const r of [.1, .37, .8]) if (Math.abs(fr(r * gn + .5) - fr(r * gn - .5)) > 1e-9) spOk = false;
  ok(spOk, 'the spiral has no seam where the angle wraps round');
  ok(/d \+= u_grooveDepth\*gm;/.test(g) && /\*\(1\. - \.5\*m\.y\)/.test(g), 'grooves are carved into the surface, and the stain pools darker in them');
  // holes cut last; gems on the front
  const scene = g.slice(g.indexOf('vec3 msScene('), g.indexOf('vec3 map('));
  ok(/d = msSmax\(d, -msHoles\(q\), max\(u_blobby\*\.3, 1e-3\)\);/.test(scene) && scene.indexOf('msHoles(q)') > scene.lastIndexOf('d = smin(') && scene.indexOf('msHoles(q)') < scene.indexOf('if(u_bump > 0.)'), 'holes are cut after every part is merged, so blobby legs and posts can\'t fill them');
  ok(/return max\(h, abs\(dot\(o, gN\)\) - gTh\*2\.\);/.test(g), 'holes are capped, so they pierce only the panel and what touches it');
  ok(/float ang = TAU\*fi\/nh \+ PI\*\.5;/.test(g) && /hc = nh < 1\.5 \? vec2\(0\.\)/.test(g), 'one hole sits in the middle; a ring of them starts at the top');
  ok(/vec3 c = gC \+ gN\*gTh\*1\.05 \+ \(gU\*cos\(ang\)\*gR\.x \+ gV\*sin\(ang\)\*gR\.y\)\*\.76;/.test(g) && /for\(int j = -1; j <= 1; j\+\+\)/.test(g.slice(g.indexOf('vec2 msGems('))), 'gems sit half-set in the panel\'s front, round a ring outside the holes, found by checking the nearest three');
  ok(.76 - .48 > .4 * .5, 'the gem ring clears the hole ring');
  // bounding sphere holds every form
  const bound = (x, y, z) => Math.hypot(x, y + .1, z) - 1.9;
  const extremes = [[.95 * 1.35, .15, .72 * 1.35], [.44 + .15, -1, .3 + .15], [.88 * 1.35, .12 + .6 * 1.35, -.5], [.62 * 1.35, -.42, 1.02 + .08], [.8 + .1, -1, .3 + .75 + .1], [.62 + .2, .5 + .72 * 1.35, -.4]];
  ok(/float bnd = length\(q - vec3\(0\., -\.1, 0\.\)\) - 1\.9;/.test(g) && /if\(bnd > \.3\) return vec3\(bnd\*S, 0\., 0\.\);/.test(g) && extremes.every(p => bound(...p) < .3), 'the bounding sphere holds every form at full lobe depth');
  // shading
  ok(/msShadow\(p \+ n\*\.015, L\)/.test(g) && /float h = msScene\(ro \+ L\*t\)\.x;/.test(g), 'a soft shadow from the sculpture alone (the floor never shadows itself)');
  ok(/la = u_lightAngle \+ T\*floor\(u_lightCycles \+ \.5\)/.test(g) && /vec3 L = normalize\(vec3\(sin\(la\)\*\.8, \.8, cos\(la\)\*\.8\)\)/.test(g), 'the light sweeps round the sculpture');
  ok(/u_stainBy < \.5 \? clamp\(\(p\.y\/u_size \+ 1\.\)\*\.5, 0\., 1\.\)/.test(g) && /-msScene\(p - n\*\.12\*u_size\)\.x\/\(\.12\*u_size\)/.test(g) && /mix\(pal\(u_stainA \+ cyc\), pal\(u_stainB \+ cyc\)/.test(g), 'the stain runs between two palette colours, by height or by depth inside the form');
  ok(/if\(m\.z > 1\.5\)\{/.test(g) && /pal\(u_gemPos \+ m\.y\*u_gemStep \+ cyc\)/.test(g) && /floor\(n\*2\.2 \+ \.5\)/.test(g), 'gems are faceted, each a step along the palette');
  ok(/smoothstep\(3\.5, 8\., length\(p\.xz\)\)/.test(g) && /background\(gl_FragCoord\.xy\/uRes\)/.test(g), 'the floor fades into the background far off');
  // presets and motion
  const B = R.BANKS.molten, names = B.map(p => p.n || p.name);
  ok(names.join() === 'Blobby table,Spiral chair,Flame bed,Melting stool,Pillar,Throne', 'presets: a blobby table, a spiral chair, a flame bed, a melting stool, a pillar, a throne');
  ok(B.map(p => p.p.form).join() === '0,1,2,3,4,5', 'one preset for each form, in order');
  const by = n => B[names.indexOf(n)].p;
  ok(by('Spiral chair').grooves === 1 && by('Flame bed').lobeShape === 1 && by('Melting stool').melt >= .4 && by('Throne').lobeShape === 1 && by('Pillar').surface === 1, 'the chair has a spiral back, the bed and throne flame lobes, the stool melts, the pillar is chiselled');
  const M = R.MOTION_DEFS.molten.join('\n');
  ok(/Slow turn \| p\.turn ramp 1 6\.2832/.test(M) && /Melt \| p\.melt/.test(M) && /Light sweep \| p\.lightAngle ramp 1 6\.2832/.test(M), 'motion sets: a slow turn, a gentle melt, a light sweep, each a whole turn a loop');
}

/* Seashell: a log-spiral 3D form, grown like a real shell */
section('seashell');
{
  const sc = R.SCENES.seashell, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '3d' && sc.name === 'Seashell' && R.groupOf('seashell') === 'forms', 'a raymarched 3D form, listed with the 3D forms');
  const ids = ['size', 'expansion', 'whorls', 'spire', 'tubeR', 'aspect', 'tubeTilt', 'lip', 'thk', 'sinistral', 'ribs', 'ribAmp', 'cords', 'cordAmp', 'spines', 'spineLen', 'spinePos',
    'septa', 'cut', 'stripes', 'bands', 'zigzag', 'turn', 'tilt', 'spinCycles', 'rock', 'rockCycles', 'ribCycles', 'spineKick', 'beats'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const id of ['ribs', 'cords', 'spines', 'septa', 'stripes', 'bands', 'spinCycles', 'rockCycles', 'ribCycles', 'beats'])
    ok(P(id)[4] === 1 && P(id)[6] === 'int' && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(P('expansion')[2] > 1 && P('expansion')[3] >= 50, 'expansion runs from tight many-whorled coils to an ear-flat abalone');
  // seamless clocks
  ok((gc.match(/\bT\b[^;,)]*/g) || []).sort().join('|') === 'T*floor(u_ribCycles + .5|T*floor(u_rockCycles + .5|T*floor(u_spinCycles + .5', 'only the rib flow, the rock and the spin use the loop clock, each in whole cycles');
  ok((gc.match(/uPhase[^;,)]*/g) || []).join('|') === 'uPhase*floor(u_beats + .5' && /shSpine = u_spineLen\*\(1\. \+ u_spineKick\*exp\(-bt\*7\.\)\)/.test(g), 'the spines pulse on whole beats a loop');
  // the spiral
  ok(/shB = log\(u_expansion\)\/TAU;/.test(g) && /float rc = shS\*exp\(shB\*th\), yc = -u_spire\*rc;/.test(g), 'a logarithmic spiral: each whorl is `expansion` times the last, and slides down the axis in proportion to its radius');
  ok(/float re = max\(\(r - u_spire\*p\.y\)\/\(1\. \+ u_spire\*u_spire\), 1e-4\);/.test(g) && /float n0 = floor\(\(log\(re\/shS\)\/shB - phi\)\/TAU \+ \.5\);/.test(g) && /for\(int k = -2; k <= 2; k\+\+\)/.test(g), 'the shader\'s whorl search is the one modelled here');
  const TAU = 2 * Math.PI, base = R.BANKS.seashell[0].p;
  let miss = 0, n = 0;
  for (const e of R.BANKS.seashell) {
    const p = e.p, b = Math.log(p.expansion) / TAU, S = p.size, c = Math.cos(p.tubeTilt), sn = Math.sin(p.tubeTilt);
    for (let th = -p.whorls * TAU; th <= 0; th += .07) for (let ps = 0; ps < TAU; ps += .4) {
      const rc = S * Math.exp(b * th), rho = p.tubeR * rc * (1 + p.lip * Math.pow(Math.min(1, Math.max(0, (th + 2.4) / 2.4)), 2));
      const ex = rho * p.aspect * Math.cos(ps) * .999, ey = rho * Math.sin(ps) * .999;
      const r = rc + c * ex - sn * ey, y = -p.spire * rc + sn * ex + c * ey;
      if (r <= 0) continue;
      const phi = Math.atan2(Math.sin(th), Math.cos(th)), re = Math.max((r - p.spire * y) / (1 + p.spire * p.spire), 1e-4);
      const n0 = Math.floor((Math.log(re / S) / b - phi) / TAU + .5);
      n++; if (Math.abs(Math.round((th - phi) / TAU) - n0) > 2) miss++;
    }
  }
  ok(n > 50000 && miss === 0, `every point on every preset's shell is found among the five whorls searched (${n} points)`);
  ok(/c\.x = max\(c\.x, p\.z\);/.test(g) && /if\(th > PI\*\.6\) continue;/.test(g), 'the body whorl ends in a flat cut: the aperture');
  ok(/max\(length\(p\) - shS\*exp\(-shB\*shLen\)\*\(1\. \+ u_tubeR\)\*2\., \.01\)/.test(g) && /min\(res\.x\/sqrt\(1\. \+ shB\*shB\*\(1\. \+ u_spire\*u_spire\)\), \.5\)/.test(g), 'where no whorl qualifies, rays step on by the distance to the tip, never hitting it and never leaping past the shell');
  ok(/d = abs\(d \+ u_thk\*rc\) - u_thk\*rc;/.test(g) && /ncs > \.5 && th < -TAU\*\.3/.test(g), 'each whorl is hollow, with chamber walls in all but the open body chamber');
  ok(/sdTaper\(p, base - dir\*\.08\*rk, base \+ dir\*shSpine\*rk/.test(g), 'spines are cones standing out of the tube');
  ok(/float c = mix\(reach, 0\., u_cut\);/.test(g) && /res\.x = p\.z - c; res\.z = \.5;/.test(g), 'the cut away slices off the half facing the camera, showing the inside as another part');
  ok(/if\(u_sinistral > \.5\) q\.z = -q\.z;/.test(g), 'shells can coil either way');
  // presets and motion
  const B = R.BANKS.seashell, names = B.map(p => p.n || p.name), by = n => B[names.indexOf(n)].p;
  ok(names.join() === 'Nautilus,Ammonite,Conch,Turret,Murex,Chambered', 'presets: a nautilus, an ammonite, a conch, a turret shell, a murex and a chambered cutaway');
  ok(by('Nautilus').spire === 0 && by('Nautilus').stripes > 0 && by('Ammonite').ribs > 20 && by('Turret').spire >= 3 && by('Murex').spines > 0 && by('Murex').spineLen >= .5 && by('Chambered').cut === 1 && by('Chambered').septa > 0, 'a flat striped nautilus, a ribbed ammonite, a tall turret, a spiny murex, a cut-open chambered nautilus');
  ok(base.tilt > 1 && by('Chambered').tilt > 1, 'the nautiluses face the camera side on');
  const M = R.MOTION_DEFS.seashell.join('\n');
  ok(/Cut sweep \| p\.cut swell 1/.test(M) && /Unfurl \| p\.expansion sin 1/.test(M) && /p\.spineLen kick 4/.test(M), 'motion sets sweep the cut, unfurl the coil and kick the spines');
}

/* Sound creature: strips and dust that grow out of the last seconds of sound (02n-songform.js, 08a1-song.js, 09f1-solids.js) */
section('sound creature');
{
  const sc = R.SCENES.songform, gc = sc.glsl.replace(/\/\/.*$/gm, '');
  ok(sc.song && sc.name === 'Sound creature' && R.homeSet('songform').id === 'shapes', 'it draws from the song and is listed with the 3D shapes');
  for (const d of sc.params) ok(new RegExp('u_' + d[0] + '\\b').test(gc + R.SOLID_LIB) || sc.points.cpu.includes(d[0]), `${d[0]} is used`);
  ok(sc.params.find(d => d[0] === 'body')[1].split('·').length === 5 && sc.params.find(d => d[0] === 'call')[1].split('·').length === 6, 'five bodies and six songs');
  ok(new Set(R.BANKS.songform.map(b => b.p.body)).size === 5 && R.BANKS.songform.length === 6 && R.MOTION_BANKS.songform.length === 6, 'the six presets show every body');
  for (const b of R.BANKS.songform) for (const k of Object.keys(b.p)) ok(sc.params.some(d => d[0] === k), `${b.name} sets ${k}, which exists`);
  // seamless: every clock runs a whole number of times a loop
  const clocks = gc.match(/\b(uPhase|T)\b.{0,34}/g) || [];
  ok(clocks.length > 6 && clocks.every(c => /^(uPhase\*(floor\(u_flow \+ \.5\)|lives)|T(\*floor\(u_(swayCycles|turns) \+ \.5\)|\), sin\(T\), 0\.|\), 0\.))/.test(c)), 'everything runs a whole number of times a loop');
  ok(/lives = max\(1\., floor\(uLoopSec\/\(fog \? 4\. : 2\.4\) \+ \.5\)\), life = uLoopSec\/lives/.test(gc), 'a grain of dust ages in real seconds, so the moment it was born holds still');
  // the grid a strip is made from
  const g = R.meshIndices(5, 4), seen = new Set(g);
  ok(g.length === 4*3*6 && seen.size === 20 && Math.max(...g) === 19 && sc.mesh.rows*sc.mesh.cols < 65536, 'a strip\'s triangles use every corner once over');
  ok(sc.mesh.count({strands: 150}) === 158 && /gl_InstanceID/.test(R.MESH_VS_MAIN), 'the core\'s eight slices come before the strands');
  { // the light's own view of the body: three directions at right angles, each one long, so shadows land where they should
    const v = n => R.MESH_LIB.match(new RegExp(n + ' = vec3\\(([^)]*)\\)'))[1].split(',').map(Number), a = ['SUN', 'SUN_X', 'SUN_Y'].map(v), dot = (p, q) => p.reduce((t, x, i) => t + x*q[i], 0);
    ok(a.every((p, i) => a.every((q, j) => Math.abs(dot(p, q) - (i === j ? 1 : 0)) < .002)), 'the light looks straight at the body');
  }
  // the song itself
  const c = {console, HITS: 32, HIT_SLOTS: 48}; vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const SONG_W = 32'), script.indexOf('const SONG_TEX')) + ';globalThis.Q = {SONG_W, SONG_H, SONG_HZ, SONG_CALLS, songNew, songReset, songRow, madeSong, songStep, SONG, songHitsRound, hitPack, hitSlots, HIT_GAP};', c);
  const Q = c.Q, at = (px, row, b, k = 0) => px[(((row % Q.SONG_H) + Q.SONG_H) % Q.SONG_H*Q.SONG_W + b)*4 + k];
  const cols = (from, to, v, hum = 0) => Float32Array.from({length: 256}, (_, i) => i >= from && i < to ? v : hum);
  ok(Q.SONG_CALLS.length === 6 && Q.SONG_H/Q.SONG_HZ > 10, 'ten seconds are kept');
  { // a call after quiet shows in its own bands, at its own moment; a steady hum sinks back
    const R1 = Q.songNew(); for (let r = 0; r < 500; r++) Q.songRow(R1, cols(180, 195, r >= 400 && r < 406 ? .9 : 0, .4), r);
    const b = Math.floor((187 - 28)/7);
    ok(at(R1.px, 402, b) > 200 && at(R1.px, 402, 4) < 60 && at(R1.px, 395, b) < 60 && at(R1.px, 430, b) < 60, 'a call shows in its bands while it sounds');
    ok(at(R1.px, 402, 0, 2) > 150 && at(R1.px, 402, 0, 1) > 150, 'with its loudness and its pitch');
    ok(at(R1.px, 401, b, 3) < at(R1.px, 406, b, 3) && at(R1.px, 412, b, 3) > at(R1.px, 412, b), 'the smoothed copy rises and falls more slowly');
    const R2 = Q.songNew(); Q.songRow(R2, cols(0, 256, .9), 0); const first = at(R2.px, 0, 10); for (let r = 1; r < 400; r++) Q.songRow(R2, cols(0, 256, .9), r);
    ok(at(R2.px, 399, 10) < first*.75, 'a steady sound fades back');
    ok(at(R1.px, 500, b) === at(R1.px, 499, b), 'the row that now leans on is filled ahead');
    Q.songReset(R1); ok(R1.row === -1 && R1.px.every(v => v === 0), 'stopping the sound empties it');
  }
  for (let i = 0; i < 90; i++) Q.songStep(1/60, cols(100, 110, .8));
  ok(Q.SONG.row === 75 || Q.SONG.row === 74, 'live sound writes fifty rows a second, whatever the frame rate');
  // made-up songs: always the same, different from each other, silent somewhere, and with no seam
  const songs = Q.SONG_CALLS.map((_, k) => Q.madeSong(k, 4, 3, 8));
  ok(songs.every((s, k) => Buffer.compare(Buffer.from(s), Buffer.from(Q.madeSong(k, 4, 3, 8))) === 0) && Buffer.compare(Buffer.from(songs[0]), Buffer.from(Q.madeSong(0, 4, 4, 8))) !== 0, 'the same settings give the same song, another tune number a different one');
  songs.forEach((px, k) => {
    const loud = Array.from({length: Q.SONG_H}, (_, r) => at(px, r, 0, 1)); let jump = 0, seam = 0;
    for (let b = 0; b < Q.SONG_W; b++) for (let r = 0; r < Q.SONG_H; r++) { const d = Math.abs(at(px, r + 1, b, 3) - at(px, r, b, 3)); if (r === Q.SONG_H - 1) seam = Math.max(seam, d); else jump = Math.max(jump, d); }
    ok(Math.max(...loud) > 100 && Math.min(...loud) < 20 && seam <= jump, `${Q.SONG_CALLS[k]}: calls and rests, and no seam (${seam} against ${jump})`);
  });
  { // hits: found once, at the moment a sound starts, and never sooner than HIT_GAP after the last
    const L = Q.songNew(), calls = [100, 150, 154, 220]; for (let r = 0; r < 300; r++) Q.songRow(L, cols(180, 195, calls.some(a => r >= a && r < a + 3) ? .9 : 0), r);
    ok(L.hits.map(h => h.row).join() === '100,150,220', `a hit for each call, and one for two that run together (${L.hits.map(h => h.row).join()})`);
    ok(L.hits.every(h => h.loud > .5 && h.band > .5), 'with its loudness and its pitch');
    const kept = JSON.stringify(L.hits); for (let r = 300; r < 420; r++) Q.songRow(L, cols(0, 1, 0), r); ok(JSON.stringify(L.hits) === kept, 'what was found stays put');
    for (let r = 420; r < 900; r++) Q.songRow(L, cols(0, 1, 0), r); ok(!L.hits.length, 'and is dropped once it is older than the song');
    ok(songs.every(px => { const H = Q.songHitsRound(px, 8/Q.SONG_H); return H.length > 1 && H.length < 48 && H.every((h, i) => h.row >= 0 && h.row < Q.SONG_H && (!i || (h.row - H[i - 1].row)*8/Q.SONG_H >= Q.HIT_GAP)) && (H[0].row + Q.SONG_H - H[H.length - 1].row)*8/Q.SONG_H >= Q.HIT_GAP; }), 'every made-up song has hits, spaced across the seam too');
    const dt = 8/Q.SONG_H, H = Q.songHitsRound(songs[5], dt), end = [...Q.hitPack(H, Q.SONG_H, dt, 5, true)], start = [...Q.hitPack(H, 0, dt, 5, true)];
    ok(end.every((v, i) => Math.abs(v - start[i]) < 1e-4) && end[0] >= 0, 'the end of the loop has the same pieces at the same ages as its start');
  }
  { // a hit keeps its slot while newer ones push it down the list, so its grains don't jump to another
    const hits = [0, 40, 55, 90].map(row => ({row, band: .5, loud: 1})), dt = 1/50, slot = now => { const list = Q.hitPack(hits, now, dt, 5, false).slice(), at = Q.hitSlots(hits, now, dt, 5, false); return [...at].map(i => i < 0 ? null : Math.round(now - list[i*4]/dt)); };
    const a = slot(60), b = slot(95); ok(a.filter(r => r !== null).join() === '0,40,55' && b.filter(r => r !== null).join() === '0,40,55,90' && a.every((r, i) => r === null || r === b[i]), 'a hit keeps its slot for as long as it lasts');
  }
  // wiring
  ok(/if\(loc\.uSong\) bindSong\(loc, st\.p, ph\);/.test(fnSource('sceneUniforms')) && /recording \? recording\.song : audioActive\(\) \? SONG : null/.test(fnSource('bindSong')), 'an export hears the made-up song unless it bakes a file');
  ok(/gl\.blendFuncSeparate\(gl\.ONE, gl\.ONE, gl\.ZERO, gl\.ONE\); else gl\.blendFunc\(gl\.ONE, gl\.ONE\);/.test(fnSource('pointsPass')), 'dust adds light without covering the background, and other point forms are untouched');
  ok(/SONG_TEX\.clear\(\); SOLID_FB\.length = SUN_FB\.length = 0;/.test(fnSource('forgetGLResources')), 'a restored context rebuilds the song and the depth buffers');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Audio life forms');
  ok(G && G.items.length === 9 && G.items.every(i => defs[i].layers.some(l => ['songform', 'totem', 'pigment', 'bloom'].includes(l.vis)) && defs[i].layers.every(l => l.label)), 'nine scenes built round the four forms, every layer named');
}

/* Unlikely pairs and Folded worlds (08j-pairings.js) */
section('pairings');
{
  const defs = R.SCENE_DEFS, groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []), pick = n => groups.find(g => g.name === n).items.map(i => defs[i]), pairs = pick('Unlikely pairs'), folds = pick('Folded worlds');
  ok(pairs.length === 15 && folds.length === 10 && new Set(defs.map(d => d.name)).size === defs.length, 'fifteen pairs and ten folded worlds, each with a name of its own');
  for (const d of [...pairs, ...folds]) {
    ok(d.layers.length > 1 && d.layers.every(l => l.label && l.g.loop === 10), `${d.name}: more than one layer, all named, on one loop`);
    for (const l of d.layers) { ok(l.preset < R.BANKS[l.vis].length, `${d.name}: ${l.label} has its preset`); for (const k of Object.keys(l.p || {})) ok(R.SCENES[l.vis].params.some(q => q[0] === k), `${d.name}: ${l.label} sets ${k}, which exists`); }
  }
}

/* Sound totem: a piece for every hit in the song (02o-totem.js) */
section('sound totem');
{
  const sc = R.SCENES.totem, gc = sc.glsl.replace(/\/\/.*$/gm, ''), used = gc + JSON.stringify(sc.mesh.map(m => String(m.count))) + sc.points.count + script.slice(script.indexOf('function bindSong'), script.indexOf('function bindSong') + 2200);
  ok(sc.song && R.homeSet('totem').id === 'shapes' && R.BANKS.totem.length === 6 && R.MOTION_BANKS.totem.length === 6, 'it draws from the song, with six presets and six motion sets');
  for (const d of sc.params) { ok(new RegExp('(u_|p\\.)' + d[0] + '\\b').test(used) || ['call', 'calls', 'tune', 'lens'].includes(d[0]), `${d[0]} is used`); ok(sc.groups[d[0]], `${d[0]} has a group`); }
  for (const b of R.BANKS.totem) for (const k of Object.keys(b.p)) ok(sc.params.some(d => d[0] === k), `${b.name} sets ${k}, which exists`);
  const clocks = gc.match(/\b(uPhase|T)\b.{0,34}/g) || [];
  ok(clocks.length > 5 && clocks.every(c => /^(uPhase\*floor\(u_flow \+ \.5\)|T(\*floor\(u_(swayCycles|turns) \+ \.5\)|\*cyc|\), 0\.|\)\)\*))/.test(c)), 'everything runs a whole number of times a loop: ' + clocks.join(' | '));
  const p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])), n = sc.mesh.map(m => m.count(p));
  ok(sc.mesh.length === 5 && n[1] === 32*p.rods && n[2] === 2 && n[4] === p.grains*1000 && sc.mesh.slice(0, 4).every(m => m.rows*m.cols < 65536), 'discs, rods, column, beads and grains');
  const none = {...p, combs: 0, column: 0, beads: 0, grit: 0}; ok(sc.mesh.slice(1).every(m => m.count(none) === 0), 'a part that is turned off is not drawn');
}

/* Neon crossing, Hoarding (02u-crossing.js), their posters (02t-posters.js) and Poster ink (05g-block-ink.js) */
section('poster city');
{
  for (const [id, set] of [['crossing', 'collage'], ['hoarding', 'collage'], ['fxInk', 'fxFinish']]) {
    const sc = R.SCENES[id]; ok(R.homeSet(id).id === set && R.BANKS[id].length === ({crossing:11, hoarding:13}[id] || 6) && R.MOTION_BANKS[id].length === 6, `${id}: in its set, with its presets and six motion sets`);
    for (const b of R.BANKS[id]) for (const [k, v] of Object.entries(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && v >= d[2] && v <= d[3], `${id}: ${b.name} sets ${k} to ${v}, within its range`); }
    if (id !== 'fxInk') for (const d of sc.params) ok(sc.groups[d[0]], `${id}: ${d[0]} has a group`);
    if (id !== 'fxInk') ok(sc.params.find(d => d[0] === 'live')[5] === 0 && /uShowN > \.5 && \w+\([^;]*< u_live\)/.test(sc.glsl), `${id}: a look saved before posters could play a form keeps its posters`);
  }
  // inks sit on the corners of a cube, so any mix of two stays between them
  ok(R.posterInk('y') === 'rgb(255,255,0)' && R.posterInk('w') === 'rgb(255,255,255)' && R.posterInk('r', .5) === 'rgb(255,128,128)' && R.posterInk('b', -.5) === 'rgb(0,0,128)', 'inks are cube corners, lighter towards white and darker towards black');
  const spots = [false, true].flatMap(shut => [...R.POSTER_NAMES.map((n, i) => R.POSTER_AT.poster(i, shut)), ...R.POSTER_CUTS.map((n, i) => R.POSTER_AT.cut(i, shut))]).concat([0, 1, 2, 3, 4, 5, 6, 7].map(R.POSTER_AT.sign));
  ok(R.POSTER_NAMES.length === R.POSTER_KINDS && spots.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= R.POSTER_PX && y + h <= R.POSTER_TALL && Math.abs(w/h - .8) < 1e-6), 'every poster, cut-out and sign fits on the sheet');
  ok(spots.every((a, i) => spots.every((b, j) => i >= j || a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1])), 'and none covers another');
  // the pictures and the writing
  ok([...R.POSTER_BANKS.flatMap(b => [...b[1].map(a => a[0]), ...b[2]]), ...R.POSTER_THINGS.flat()].every(n => R.POSTER_ART[n] && Object.keys(R.POSTER_ART[n].d)[0] === 'k'), 'every poster and cut-out has a picture, painted on its black outline first');
  ok(R.POSTER_BANKS.every(b => b[1].length === R.POSTER_KINDS && b[2].length === R.POSTER_CUTS.length && b[1].every(a => a[3].split(' ').every(g => R.POSTER_GROUNDS[g]) && ['side', 'foot', 'both', 'top', 'column', 'none'].includes(a[4]))), 'every bank fills the sheet, and every poster names grounds that exist and a place for its words');
  for (const [lang, sets] of Object.entries(R.POSTER_WORDS)) for (const text of sets.flat()) ok([...text].every(ch => ch === ' ' || R.POSTER_GLYPHS[lang][ch]), `${lang}: every character of ${text} is there to draw`);
  ok([0, 2, 4].every(k => R.posterLines(k).length === 30 && new Set(R.posterLines(k)).size === 30 && R.posterLines(k + 1).length === 18), 'thirty signs and eighteen slogans in each bank, no sign twice');
  const share = w => { const n = [0, 0, 0]; for (let k = 0; k < 24; k++) n[R.posterBank(k, 5, w)]++; return n.join(); };
  ok(share([1, 0, 0]) === '24,0,0' && share([0, 1, 0]) === '0,24,0' && share([1, 1, 1]) === '8,8,8' && share([1, 0, 1]) === '12,0,12' && share([0, 0, 0]) === '24,0,0', 'the banks share the posters out as their sliders say, and cyberpunk fills in when all are at nothing');
  const pairs = (w, cross) => Array.from({length:24}, (_, k) => R.posterPair(k, 5, {w, cross}));
  ok(pairs([1, 1, 1], 0).every(([a, b]) => a === b) && pairs([1, 1, 1], 1).every(([a, b]) => a !== b) && pairs([1, 0, 1], 1).every(([a, b]) => a !== b && b !== 1), 'mix-ups cross two different banks, and only banks that are in the mix');
  {
    const reels = vm.runInContext('SHOW_REELS', ctx), can = vm.runInContext('canShow', ctx), size = vm.runInContext('showSize', ctx);
    ok(reels.length === 6 && reels.every(([, L]) => L.length === 6 && new Set(L.map(e => e[0])).size === 6 && L.every(([vis, n]) => can({scene:vis}) && R.BANKS[vis][n])), 'six sets of six forms that can play on a poster, each with its preset');
    ok(!['crossing', 'hoarding', 'fxInk', 'pigment', 'slimeMould', 'nope'].some(scene => can({scene})) && !can(undefined), 'posters, effects, point clouds and simulations do not play on posters');
    ok([[1920, 1080], [320, 400], [40, 30], [7680, 4320]].every(([w, h]) => { const [a, b] = size(w, h); return Math.abs(a/b - .8) < .02 && b >= 48 && b <= 720; }) && size(1920, 1080)[1] === 456, 'a form is drawn at about the size of the biggest posters');
    ok(/showTex = null/.test(fnSource('forgetGLResources')), 'its texture is made again after the graphics card is lost');
  }
  const old = R.posterMix({cast:5}); ok(old.w.join() === '1,0,0' && !old.cross && !old.crew, 'a look saved before there were banks stays cyberpunk');
  ok(['r', 'y', 'g', 'm'].every(k => new Set([0, 1, 2, 3].map(t => R.posterSwap(k, t))).size === 4) && ['k', 'w', 'b', 'l'].every(k => R.posterSwap(k, 2) === k), 'a cast swaps the bright inks round and leaves black, white and skin alone');
  // dragging looks round and up, and the wheel walks
  const st = {scene: 'crossing', p: {yaw: 0, look: .4, walk: 0, wide: 1.75}, g: {zoom: 1}};
  M.mouseDragApply(st, 'look', {x: .5, y: .5}, {x: .6, y: .6}, .8); ok(M.mouseDragKind('crossing') === 'look' && st.p.yaw < -.1 && st.p.look > .5, 'the street follows the pointer');
  for (let i = 0; i < 40; i++) M.mouseDragApply(st, 'look', {x: .2, y: .2}, {x: .8, y: .8}, .8); ok(Math.abs(st.p.yaw) <= 3.142 && st.p.look === 1.5, 'you can turn all the way round, and look up only so far');
  ok(M.mouseWheelStep(st, 'walk', -100) && st.p.walk === 1.5 && st.g.zoom === 1, 'the wheel takes a step and leaves the zoom');
  const roll = n => { const P = R.posterPen({}, n); return [0, 1, 2, 3].map(() => P.rnd()).join(); }; ok(roll(5) === roll(5) && roll(5) !== roll(6), 'a number always draws the same poster');
  ok(!script.includes('const POSTER_ART = ') && script.includes(`const ART_URL = 'poster-art.js?v=${require('crypto').createHash('sha256').update(posterArt).digest('hex').slice(0, 12)}'`), 'the poster art is beside the page, not in it, under an address that changes with it');
  {
    const code = between('const ART_URL', 'function askArt') + fnSource('askArt'), tags = [], timers = [], told = [];
    const w = {SCENES: {street: {posters: 'sheet'}, plain: {}}, progScene: id => id.split(/[~#]/)[0], requestDraw() {}, dropArtPrograms: why => told.push(why), setTimeout: (f, ms, ...a) => timers.push(() => f(...a)), clearTimeout() {},
      document: {createElement: () => ({remove() {}}), head: {append: el => tags.push(el)}}};
    vm.createContext(w); vm.runInContext(code + ';this.R = {artHere, askArt};', w);
    ok(w.R.artHere('plain') && !w.R.artHere('street') && !w.R.artHere('street~time'), 'only the forms with posters wait for the art');
    w.R.askArt(); w.R.askArt(); ok(tags.length === 1, 'it is asked for once');
    tags[0].onerror(); w.R.askArt(); ok(told.length === 1 && /did not download/.test(told[0]) && tags.length === 1, 'a failed download is explained');
    timers[1](); w.R.askArt(); ok(told[1] === '' && tags.length === 2, 'and tried again later');
    vm.runInContext('var POSTER_ART = {}', w); tags[1].onload(); ok(w.R.artHere('street') && told.length === 2, 'once it is there the form draws');
  }
  ok(/posterTex\.clear\(\)/.test(fnSource('forgetGLResources')), 'posters are drawn again after the graphics card is lost');
}

/* Pigment tower and Gilded bloom (02p-pigment.js) */
section('pigment and bloom');
for (const id of ['pigment', 'bloom']) {
  const sc = R.SCENES[id], gc = sc.glsl.replace(/\/\/.*$/gm, '');
  ok(sc.song && sc.points.smoke && R.homeSet(id).id === 'shapes' && R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6, `${id}: draws from the song, with six presets and six motion sets`);
  for (const d of sc.params) { ok(new RegExp('u_' + d[0] + '\\b').test(gc) || ['listen', 'call', 'calls', 'tune', 'life', 'lens', 'nuggets', 'grains'].includes(d[0]), `${id}: ${d[0]} is used`); ok(sc.groups[d[0]], `${id}: ${d[0]} has a group`); }
  for (const b of R.BANKS[id]) for (const k of Object.keys(b.p)) ok(sc.params.some(d => d[0] === k), `${id}: ${b.name} sets ${k}, which exists`);
  const clocks = gc.match(/\b(uPhase|T)\b.{0,30}/g) || [];
  ok(clocks.length > 4 && clocks.every(c => /^(uPhase\*(floor\(u_flow \+ \.5\)|turns)|T(\*floor\(u_(swayCycles|turns) \+ \.5\)|\)))/.test(c)), `${id}: everything runs a whole number of times a loop: ` + clocks.join(' | '));
  const p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])); ok(sc.mesh.every(m => m.grains || m.rows*m.cols < 65536) && sc.mesh.every(m => m.count(p) > 0) && sc.points.count(p)[0] < 1 << 18, `${id}: every part draws, within its limits`);
}
ok(/if\(sc\.points\.smoke\) gl\.blendFunc\(gl\.ONE, gl\.ONE_MINUS_SRC_ALPHA\); else if\(solid\)/.test(fnSource('pointsPass')), 'smoke covers what is behind it, and only in forms that ask');

/* Wreckage: grid wreck, splinters, taffy pull and the pixel pull effect */
section('wreckage');
{
  const ids = ['gridWreck', 'splinters', 'taffy', 'fxPull'];
  for (const id of ids) {
    const sc = R.SCENES[id], gc = sc.glsl.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const d of sc.params) ok(new RegExp('u_' + d[0] + '\\b').test(gc), `${id}: ${d[0]} is used by the shader`);
    // seamless: a clock is always times a rounded control
    const clocks = (gc.match(/\buPhase\b.{0,34}/g) || []).concat(gc.match(/\bT\b.{0,34}/g) || []).filter(c => !/^uPhase(\)|;|, tt)/.test(c));
    ok(clocks.every(c => /^(uPhase|T)\*(uPalCycles|floor\(u_\w+ \+ \.5\)|K\b|n\)\/n)/.test(c)), `${id}: everything runs a whole number of times a loop`);
    for (const p of R.BANKS[id]) for (const k of Object.keys(p.p)) ok(sc.params.some(d => d[0] === k), `${id}: ${p.name} sets ${k}, which exists`);
  }
  const g = R.SCENES.splinters.glsl;
  ok(/vid = K > \.5 \? mod\(c\.y, K\) : c\.y/.test(g), 'shards that fly repeat after as many cells as they travel, so the loop closes');
  ok(/s = min\(len\/14\., r\*\.9\)/.test(R.SCENES.taffy.glsl), 'a dab moves less than a finger\'s width, so the smear never folds');
  ok(R.SCENES.fxPull.kind === 'fx' && /if\(hit < \.5\) return base;/.test(R.SCENES.fxPull.glsl), 'the effect leaves the picture alone between its strips');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Wreckage');
  ok(G && G.items.length === 6 && G.items.every(i => defs[i].layers.some(l => ids.includes(l.vis)) && defs[i].layers.every(l => l.label)), 'six scenes built from them, every layer named');
}

/* Fever room and Datamosh (02q-fever.js, 05f-mosh.js) */
section('fever room');
{
  const strip = g => g.replace(/\/\/.*$/gm, ''), sc = R.SCENES.fever, gc = strip(sc.glsl), mosh = R.SCENES.fxMosh, mc = strip(mosh.glsl);
  ok(sc.name === 'Fever room' && sc.image && sc.bg && R.homeSet('fever').id === 'tunnels', 'a form that takes your own picture, listed with the rooms');
  const kin = ['staticSaint', 'drowned', 'signalMoth', 'gullet'];
  for (const id of ['fever', ...kin, 'fxMosh']) {
    const s = R.SCENES[id];
    ok(R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6, `${id}: six presets and six motion sets`);
    for (const b of R.BANKS[id]) for (const k of Object.keys(b.p)) { const d = s.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${id}: ${b.name} sets ${k} within its range`); }
  }
  // seamless: a clock is always a whole number of turns or steps a loop
  ok(/float cyc\(float n\)\{ return T\*floor\(n \+ \.5\); \}/.test(gc), 'a control that counts cycles is rounded');
  for (const id of ['fever', ...kin]) {
  const gc = strip(R.SCENES[id].glsl), clocks = (gc.match(/\bT\*.{0,24}|\buPhase\b.{0,24}/g) || []);
  ok(clocks.length > 6 && clocks.every(c => /^(T\*(floor\(|k1 |[23]\.|\(hs\(f, 5\.\) < \.5 \? 1\. : -)|uPhase\*(\d+\.|floor\())/.test(c)), `${id}: everything runs a whole number of times a loop: ` + clocks.join(' | '));
  }
  ok(/mod\(cell, 20\.\)/.test(gc) && /uPhase\*floor\(4\.\*run\)\*20\./.test(gc), 'the running rows of colour repeat after as many cells as they travel');
  ok(/at = uPhase\*N \+ own/.test(mc) && /N = floor\(u_cuts \+ \.5\)/.test(mc), 'Datamosh lets each block go a whole number of times a loop');
  // parts that are turned off are not drawn
  const p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])), n = o => sc.mesh.map(m => m.count({...p, ...o}));
  ok(sc.mesh.every(m => m.rows*m.cols < 65536) && n({})[0] === 6 && n({room: 1})[0] === 1, 'a whole room has six sides, a floor has one');
  ok(n({room: 0}).slice(0, 3).every(v => v === 0) && n({room: 0})[5] === 0 && n({legs: 0, arms: 0})[4] === 0, 'with no room there are no walls, screens, mounds or cables');
  ok(n({pills: 0, eyes: 0, needles: 0})[6] === 1 && n({})[6] === 1 + p.pills + 2*p.eyes + p.needles, 'an eye brings its stalk');
  // the four rooms made from the same template
  for (const id of kin) {
    const k = R.SCENES[id], q = Object.fromEntries(k.params.map(d => [d[0], d[5]])), fixed = [...k.glsl.matchAll(/^#define u_(\w+)/gm)].map(m => m[1]);
    ok(R.homeSet(id).id === 'tunnels' && k.image && new RegExp('#define WHO [1-4]\\n').test(k.glsl), `${id}: listed with the rooms, takes your picture`);
    ok(sc.params.every(d => fixed.includes(d[0]) !== k.params.some(e => e[0] === d[0])), `${id}: each of the room's controls is either kept or fixed, never both`);
    ok(k.params.every(d => k.groups[d[0]]), `${id}: every control has a group`);
    ok(k.mesh.every(m => m.rows*m.cols < 65536 && Number.isFinite(m.count(q))) && k.mesh[0].count({...q, room: 0}) === 0, `${id}: its parts can be counted, and the room can be turned off`);
    if(k.params.some(d => d[0] === 'needles')) ok(k.mesh[6].count({...q, needles: 9}) === k.mesh[6].count({...q, needles: 0}) + 9, `${id}: the syringes control adds syringes`);
  }
  const saint = R.SCENES.staticSaint; ok(saint.mesh[1].count({room: 0, screens: 40, halo: 12}) === 12, 'the halo stays when the room goes');
  // the shared solid drawing: a form may set its own distance and focus, and the rest are as they were
  ok(/if\(gW != 0\. &&/.test(script) && /focus \?\? \.3/.test(script) && Object.keys(R.SCENES).filter(id => R.SCENES[id].focus !== undefined).join() === ['fever', ...kin].join(), 'only these forms change the distance and the focus');
  ok(mosh.feedback && /uFbDt <= 0\./.test(mc) && /for\(int j = 0; j < 17; j\+\+\)/.test(mc), 'Datamosh searches its own last frame, and has a look for stills');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Fever rooms');
  ok(G && G.items.length === 14 && G.items.every(i => defs[i].layers.some(l => ['fever', ...kin, 'fxMosh'].includes(l.vis)) && defs[i].layers.every(l => l.label)), 'fourteen scenes built from them, every layer named');
}

/* Mascots (02s-mascots.js) */
section('mascots');
{
  const sc = R.SCENES.mascots, M = R.MASCOTS, t = sc.table, gc = sc.glsl.replace(/\/\/.*$/gm, ''), who = sc.params.find(d => d[0] === 'who');
  ok(M.length === 21 && who[1].split(':')[1].split('·').length === 21 && who[3] === 20, 'twenty-one characters, each named');
  ok(M.every(m => m.every(p => p.length === 16 && p.every(Number.isFinite) && [0, 1, 2].includes(p[3]) && [0, 1, 2, 3, 4].includes(p[13]) && [0, 1, 2, 3].includes(p[14]) && p[12] >= 0 && p[12] <= 0xffffff)), 'every part has a shape, a colour, a finish and a joint');
  const parts = Math.max(...M.map(m => m.length)); ok(t.w === parts*4 + 1 && t.h === 21 && t.px.length === t.w*t.h*4 && M.every((m, c) => t.px[c*t.w*4 + 3] === m[0][3] && (m.length === parts || t.px[(c*t.w + m.length*4)*4 + 3] === -1)), 'the table holds every part, and marks where a shorter character ends');
  ok(sc.params.find(d => d[0] === 'weird')[5] === 0 && /if\(w < \.002\) return P;/.test(gc), 'clean by default, and nothing is bent at 0');
  const p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])), n = o => sc.mesh.map(m => m.count({...p, ...o})); ok(n({}).join() === [parts, p.extra, 1].join() && n({crowd: 2, stand: 0}).join() === [parts*2, 2*p.extra, 0].join() && /if\(big < \.004\) return none\(\);/.test(gc) && /big = .*min\(1\., u_weird/.test(gc), 'a line-up repeats every part, and extra eyes have no size until it is weird');
  const clocks = gc.match(/\b(T\*|uPhase).{0,20}/g) || []; ok(clocks.length && clocks.every(c => /^(T\*floor\(|uPhase\*TAU)/.test(c)), 'everything runs a whole number of times a loop: ' + clocks.join(' | '));
  ok(R.homeSet('mascots').id === 'shapes' && R.BANKS.mascots.length === 6 && R.MOTION_BANKS.mascots.length === 6, 'listed with the 3D shapes, six presets and six motion sets');
  for (const b of R.BANKS.mascots) for (const k of Object.keys(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${b.name} sets ${k} within its range`); }
  ok(/TABLE_TEX\.clear\(\)/.test(fnSource('forgetGLResources')), 'a restored context loads the table again');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Mascots'); ok(G && G.items.length === 8 && G.items.every(i => defs[i].layers.some(l => l.vis === 'mascots') && defs[i].layers.every(l => l.label)), 'eight scenes, every layer named');
}

/* Rib fan and Clot burst (02v-ribs.js) */
section('ribs and bursts');
for (const id of ['ribs', 'burst']) {
  const sc = R.SCENES[id], gc = sc.glsl.replace(/\/\/.*$/gm, ''), p = Object.fromEntries(sc.params.map(d => [d[0], d[5]])), n = o => sc.mesh.map(m => m.count({...p, ...o}));
  ok(!sc.song && R.homeSet(id).id === 'shapes' && R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6, `${id}: needs no sound, listed with the 3D shapes, six presets and six motion sets`);
  for (const d of sc.params) ok(sc.groups[d[0]], `${id}: ${d[0]} has a group`);
  for (const b of R.BANKS[id]) for (const k of Object.keys(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${id}: ${b.name} sets ${k} within its range`); }
  const clocks = gc.match(/\b(uPhase|T)\*.{0,30}/g) || []; ok(clocks.length > 2 && clocks.every(c => /^(uPhase|T)\*floor\(u_\w+ \+ \.5\)/.test(c)), `${id}: everything runs a whole number of times a loop: ` + clocks.join(' | '));
  if (id === 'ribs') ok(n({}).join() === '28,0' && n({mirror: 0, rows: 3, wiry: 1}).join() === '0,' + 14*3*7 && n({wiry: .5}).join() === '28,' + 28*7, 'a rib is one smooth piece, seven strands, or both on the way between');
  else ok(n({}).join() === '48000,80' && n({melt: 0, grains: 0}).join() === '0,0', 'lumps are drawn only once some have melted');
  ok(sc.mesh.every(m => m.grains || m.rows*m.cols < 65536), `${id}: every part within its limits`);
}
{
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Bones and bursts');
  ok(G && G.items.length === 8 && G.items.every(i => defs[i].layers.some(l => ['ribs', 'burst'].includes(l.vis)) && defs[i].layers.every(l => l.label)), 'eight scenes, every layer named');
}

/* Fireworks and Light trails (02w-fireworks.js) */
section('fireworks and light trails');
for (const id of ['fireworks', 'lightTrails']) {
  const sc = R.SCENES[id], gc = sc.glsl.replace(/\/\/.*$/gm, '');
  ok(R.homeSet(id).id === 'light' && R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6 && sc.params.every(d => sc.groups[d[0]]), `${id}: listed with Light & rhythm, six presets, six motion sets, every control in a group`);
  for (const b of R.BANKS[id]) for (const k of Object.keys(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${id}: ${b.name} sets ${k} within its range`); }
  ok(sc.kicks && /N = floor\(u_rate \+ \.5\), t = uPhase\*N/.test(gc) && (gc.match(/\buPhase\b/g) || []).length === 1 && !/\bT\b/.test(gc), `${id}: one clock, a whole number of times a loop`);
}
{
  const kick = new Function(fnSource('bakedKick') + '; return bakedKick;')()([10, 60, 110], 200, 0), at = t => [0, 1, 2, 3].map(i => +kick(t, i).toFixed(2)).join();
  ok(at(1.2) === '0.1,0.6,1.1,1000' && at(2.15) === '0.05,1.05,1.55,2.05' && +kick(1.2).toFixed(2) === .1, 'an export knows how long ago each of the last four beats was: ' + at(1.2) + ' | ' + at(2.15));
  ok(/AUDIO\.lately = \[now, \.\.\.AUDIO\.lately\]\.slice\(0, 4\)/.test(html), 'so does live sound');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Fireworks and light trails'); ok(G && G.items.length === 6 && G.items.every(i => defs[i].layers.some(l => ['fireworks', 'lightTrails'].includes(l.vis)) && defs[i].layers.every(l => l.label)), 'six scenes, every layer named');
}

/* Data diagrams and Decoding names (05i-diagrams.js) */
section('diagrams and names');
for (const [id, set] of [['diagrams', 'light'], ['decode', 'type']]) {
  const sc = R.SCENES[id], gc = sc.glsl.replace(/\/\/.*$/gm, '');
  ok(R.homeSet(id).id === set && R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6 && sc.params.every(d => sc.groups[d[0]]), `${id}: listed in its set, six presets, six motion sets, every control in a group`);
  for (const b of R.BANKS[id]) for (const k of Object.keys(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${id}: ${b.name} sets ${k} within its range`); }
  ok(sc.kicks && /n = floor\(u_steps \+ \.5\), t = uPhase\*n/.test(gc) && (gc.match(/\buPhase\b/g) || []).length === 1 && !/\bT\b/.test(gc), `${id}: one clock, a whole number of items a loop`);
}
{
  const {diagrams: D, decode: N} = R.SCENES, shared = ['steps', 'together', 'settle', 'beat', 'every', 'places', 'wide', 'high'], def = sc => shared.map(k => sc.params.find(d => d[0] === k).join()).join('|');
  ok(def(D) === def(N) && D.glsl.split('uniform sampler2D')[0] === N.glsl.split('uniform sampler2D')[0], 'both have the same places, timing and starting values, so a name lands with its diagram');
  const mk = new Function('NAME_ABC', 'NAME_ROWS', 'NAME_LETTERS', 'NAME_COLS', 'NAME_LINES', fnSource('nameTable') + '; return nameTable;'), abc = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'], {sheet, data} = mk(abc, 32, 48, 16, 10)([[...'Ab 9&é']], () => .5, .1), at = c => [...data.slice(c*4, c*4 + 4)].map(x => +x.toFixed(2)).join();
  ok(at(0) === '6,3.5,0,0' && at(1) === '0,0.25,0.5,26' && at(2) === `27,0.85,0.5,${26*256 + 26}` && at(3).startsWith('-1,') && at(4).endsWith(`,${52*256 + 10}`), 'a wrong letter is of the same sort as the right one: capital, small or figure, and a space stays a space');
  ok(sheet.length === 64 && at(5).startsWith('62,') && at(5).endsWith(',0') && at(6).startsWith('63,'), 'signs and accents get a square of their own on the sheet');
  ok(/diagramTex\.clear\(\); namesTex\.clear\(\)/.test(fnSource('forgetGLResources')) && /forgetNames\(\)/.test(fnSource('dropText')), 'sheets are drawn again after the graphics card is lost, and names when their font arrives');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Diagrams and names'); ok(G && G.items.length === 6 && G.items.every(i => defs[i].layers.some(l => ['diagrams', 'decode'].includes(l.vis)) && defs[i].layers.every(l => l.label)), 'six scenes, every layer named');
}

/* Liquid lettering (05h-liquid-type.js) */
section('liquid lettering');
{
  const sc = R.SCENES.liquidType, gc = sc.glsl.replace(/\/\/.*$/gm, ''), built = sc.params.filter(d => d[6] === 'built').map(d => d[0]);
  ok(R.homeSet('liquidType').id === 'type' && R.BANKS.liquidType.length === 6 && R.MOTION_BANKS.liquidType.length === 6 && sc.params.every(d => sc.groups[d[0]]), 'listed with Type, six presets, six motion sets, every control in a group');
  ok(built.join() === R.LIQUID_KEYS.join() && built.every(k => !gc.includes('u_' + k + ';') && R.tgtInfo('liquidType', 'p.' + k) === null) && R.tgtInfo('liquidType', 'p.puff'), 'what is worked out once for a word is not offered to motion, and the rest is');
  for (const b of R.BANKS.liquidType) for (const k of Object.keys(b.p)) { const d = sc.params.find(d => d[0] === k); ok(d && b.p[k] >= d[2] && b.p[k] <= d[3], `${b.name} sets ${k} within its range`); }
  const clocks = gc.match(/\bT\*.{0,30}/g) || []; ok(clocks.length === 2 && clocks.every(c => /^T\*floor\(u_\w+ \+ \.5\)/.test(c)), 'everything runs a whole number of times a loop');
  ok(/liquidTex\.clear\(\)/.test(fnSource('forgetGLResources')), 'letters are swollen again after the graphics card is lost');
  ok(/else gl\.bindTexture\(gl\.TEXTURE_2D, e\.tex\)/.test(fnSource('bindLiquid').replace(/\/\/.*$/gm, '')), 'a word drawn before is bound again, so two layers of lettering keep their own words');
  // a long bar: u is a² - x²
  const W = 121, H = 61, d = new Float32Array(W*H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y*W + x] = Math.abs(y - 30) - 12;
  const s = new Function(['edt2d', 'trueDistance', 'blurInside', 'liquidSwell'].map(fnSource).join('\n') + '; return liquidSwell;')()({d, W, H}), mid = s.u[30*W + 60]; ok(Math.abs(mid - 144) < 16 && Math.abs(s.u[24*W + 60] - (mid - 36)) < 6 && Math.abs(s.gy[24*W + 60] - 12) < 1.5 && Math.abs(s.gx[24*W + 60]) < .2, 'a long stroke swells into a round tube: ' + [mid, s.u[24*W + 60], s.gy[24*W + 60]].map(x => x.toFixed(1)).join());
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Shiny lettering'); ok(G && G.items.length === 6 && G.items.every(i => defs[i].layers.some(l => l.vis === 'liquidType') && defs[i].layers.every(l => l.label)), 'six scenes, every layer named');
}

/* Guardian: a mirrored, lacquered face */
section('guardian');
{
  const sc = R.SCENES.guardian, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc.kind === '3d' && sc.name === 'Guardian' && R.groupOf('guardian') === 'forms', 'a raymarched 3D form, listed with the 3D forms');
  for (const d of sc.params) ok(new RegExp('u_' + d[0] + '\\b').test(gc), `${d[0]} is used by the shader`);
  const opts = id => P(id)[1].split(':')[1].split('·').map(x => x.trim());
  for (const [id, n] of [['eyes', 4], ['eyesB', 4], ['change', 4], ['muzzle', 5], ['muzzleB', 5], ['crown', 4], ['crownB', 4], ['pattern', 4]]) ok(opts(id).length === n && P(id)[3] - P(id)[2] === n - 1 && P(id)[6] === 'int', `${id}: ${n} named choices`);
  ok(opts('muzzle').join() === opts('muzzleB').join() && opts('crown').join() === opts('crownB').join(), 'face B picks from the same parts as face A');
  // seamless: every clock is a whole number of turns or beats a loop
  const clocks = gc.match(/\bT\b.{0,40}/g) || [];
  ok(clocks.length >= 7 && clocks.every(c => /^T(\*(max\(1\., )?floor\(u_(lookCycles|swayCycles|breathCycles|twistCycles) \+ \.5\)|\*o\)|\*2\.;|\)\*g\.xy)/.test(c)), 'twist, breath, gaze and sway run in whole cycles per loop');
  ok((gc.match(/uPhase\*[^;,]*/g) || []).every(c => /^uPhase\*(uPalCycles|ch\)|floor\(u_(blinks|beats) \+ \.5\))/.test(c)) && /ch = floor\(u_changes \+ \.5\)/.test(g) && /o = floor\(u_opens \+ \.5\)/.test(g), 'changes, openings, blinks and bites come a whole number of times a loop');
  ok(/if\(u_blinks > \.5\)/.test(g), 'no blinks at 0 blinks a loop');
  ok(!/SCENE_BG|background\(/.test(g), 'a transparent face needs one pass');
  ok(!sc.custom && gc.includes('uLight') && gc.includes('uSpec') && gc.includes('uPalCycles'), 'light, highlight and palette cycling work');
  const B = R.BANKS.guardian;
  ok(B.map(p => p.name).join() === 'Sentinel,Frog king,One eye,Night tusker,Bubblegum idol,Many faces', 'six faces');
  ok(new Set(B.map(p => p.p.muzzle)).size >= 4 && new Set(B.map(p => p.p.eyes)).size === 3, 'the faces show most mouths, and one, two and three eyes');
  ok(B.filter(p => p.p.changes > 0).map(p => p.p.change).join() === '2,3' && B.some(p => p.p.open > 0) && B.some(p => p.p.twist) && B.some(p => p.p.squash > 0), 'between them the presets show the transforms');
  ok(['Transform'].every(x => ['change', 'faces', 'open', 'twist'].every(id => sc.groups[id] === x)) && /'Transform', 'Animation'/.test(script), 'the transforms have a panel group of their own');
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(x => x.name === 'Guardians');
  ok(G && G.items.length === 7 && G.items.every(i => defs[i].layers.some(l => l.vis === 'guardian') && defs[i].layers.every(l => l.label)), 'seven scenes built round it, every layer named');
}

/* Mech kit: robots put together from swappable parts */
section('mech kit');
{
  const sc = R.SCENES.mechkit, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '3d' && sc.name === 'Mech kit' && R.groupOf('mechkit') === 'forms', 'a raymarched 3D form, listed with the 3D forms');
  const opts = id => P(id)[1].split(':')[1].split('·').map(x => x.trim());
  for (const [id, n] of [['legs', 4], ['body', 4], ['head', 4], ['armR', 5], ['armL', 5], ['back', 4]])
    ok(opts(id).length === n && P(id)[2] === 0 && P(id)[3] === n - 1 && P(id)[6] === 'int' && new RegExp('u_' + id + ' ?\\+ \\.5|u_' + id + '( : u_armR)?\\) \\+ \\.5').test(gc), `${id}: ${n} parts to choose from, each with a name`);
  ok(opts('armL').join() === opts('armR').join(), 'either arm takes any tool');
  // seamless: every use of T is a whole number of turns a loop
  const clocks = (gc.match(/[^;,]*\bT\b[^;,]*/g) || []);
  ok(clocks.length >= 9 && clocks.every(c => /\bT\*(\d+\.|floor\(u_(spinCycles|walkCycles|lookCycles) \+ \.5\)|max\(1\.|uOrbit)/.test(c)), 'everything that moves runs in whole cycles per loop');
  ok(/nb = floor\(u_beats \+ \.5\), ph = fract\(uPhase\*nb\)/.test(g) && /kick = nb > \.5 \?/.test(g), 'shots land on whole beats, and none fire at 0 shots a loop');
  ok(/ang\*sign\(c\.y\)\*TAU\/\.075 \+ w\*4\./.test(g), 'tracks roll a whole number of links per loop');
  // the knee: two bones reach the foot, whatever the pose
  const bend = (hx, hy, fx, fy, l1, l2, b) => { let dx = fx - hx, dy = fy - hy; const D0 = Math.hypot(dx, dy), D = Math.min(D0, (l1 + l2) * .998); dx /= D0; dy /= D0;
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); return [hx + dx * a - dy * h * b, hy + dy * a + dx * h * b, D0]; };
  let reach = true;
  for (const L of [.4, 1, 1.8]) for (const c of [0, .35, 1]) for (const up of [0, .2 * L, .4 * L]) {
    const l1 = L * .5, l2 = L * .52, hy = .08 + L * (1 - .42 * c), fy = .1 + up, [kx, ky, D0] = bend(0, hy, .02, fy, l1, l2, 1);
    if (D0 < l1 + l2 && Math.abs(l2 - l1) < D0 && (Math.abs(Math.hypot(kx, ky - hy) - l1) > 1e-6 || Math.abs(Math.hypot(kx - .02, ky - fy) - l2) > 1e-6)) reach = false;
  }
  ok(reach && /float a = \(l1\*l1 - l2\*l2 \+ D\*D\)\/\(2\.\*D\);/.test(g), 'the knee keeps both bones their own length at every leg length, crouch and step');
  ok(/i >= \(lt == 2 \? 4 : 2\)/.test(g) && !/abs\(q\.x\) \+ \.05/.test(g), 'each leg is drawn in its own pose (mirroring them made frames 20 times slower)');
  for (const id of ['mechkit', 'mecha', 'guardian']) ok((R.SCENES[id].glsl.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').match(/\bmap\(/g) || []).length === 1, id + ': only main calls map, or Direct3D takes minutes to compile it');
  // the unit number: every digit is a readable 3 x 5 numeral, all different
  const F = g.match(/int\[10\]\(([^)]*)\)/)[1].split(',').map(Number);
  ok(F.length === 10 && new Set(F).size === 10 && F.every(x => x > 0 && x < 32768) && P('kit')[2] === 0 && P('kit')[3] === 99, 'the kit number is painted on as two digits');
  ok(!sc.custom && ['uLight', 'uAO', 'uSpec', 'uFres', 'uCoord', 'uIdMix', 'uPalScale', 'uPalCycles'].every(u => gc.includes(u)), 'the shared colour and light sliders all work');
  const B = R.BANKS.mechkit, names = B.map(p => p.n || p.name);
  ok(names.join() === 'Strider,Racer,Beetle,Crab,Monolith,Scrapyard', 'six builds');
  for (const id of ['legs', 'body', 'head']) ok(new Set(B.map(p => p.p[id])).size === 4, `the builds show every choice of ${id}`);
  ok(B.every(p => p.p.accent <= .7) && B.filter(p => p.p.accent <= .35).length >= 5, 'one colour leads and the second is rationed');
}

/* Mecha: samurai armour drifting off a bare frame, built like Flower */
section('mecha');
{
  const sc = R.SCENES.mecha, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '3d' && sc.name === 'Mecha' && R.groupOf('mecha') === 'forms', 'a raymarched 3D form, listed with the 3D forms');
  const ids = ['bulk', 'chestW', 'waist', 'legLen', 'armLen', 'shoulder', 'lames', 'skirt', 'skirtLen', 'flare', 'drift', 'mask', 'crest', 'blade', 'geta', 'halo', 'haloW', 'haloGap', 'drums',
    'sash', 'seams', 'core', 'crouch', 'stance', 'lean', 'guard', 'turn', 'walkCycles', 'stride', 'look', 'lookCycles', 'spinCycles', 'haloCycles', 'wind', 'cut', 'beats', 'panels', 'ink'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const id of ['lames', 'skirt', 'mask', 'drums', 'walkCycles', 'lookCycles', 'spinCycles', 'haloCycles', 'wind', 'beats'])
    ok(P(id)[4] === 1 && P(id)[6] === 'int' && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(P('mask')[1].split(':')[1].split('·').map(x => x.trim()).join() === 'kabuto,kitsune,oni,noh' && P('mask')[3] === 3, 'four masks: a kabuto, a fox, a demon and a noh face');
  ok(/if\(ms < \.5\)\{/.test(g) && /else if\(ms < 1\.5\)\{/.test(g) && /else if\(ms < 2\.5\)\{/.test(g), 'each mask is built');
  // seamless: every use of T is a whole number of turns a loop
  const clocks = gc.match(/[^;,]*\bT\b[^;,]*/g) || [];
  ok(clocks.length === 8 && clocks.every(c => /T\*floor\(u_(spinCycles|walkCycles|lookCycles|haloCycles|wind) \+ \.5\)|sin\(T \+ /.test(c)), 'the march, look, spin, ring and scarf run in whole cycles; the armour breathes once a loop');
  ok((gc.match(/uPhase\*[^;,)]*/g) || []).join('|') === 'uPhase*nb|uPhase*uPalCycles' && /kick = nb > \.5 \? u_cut\*exp\(-ph\*5\.\)\*smoothstep\(0\., \.04, ph\) : 0\.;/.test(g) && /ph = fract\(uPhase\*nb\)/.test(g), 'cuts land on whole beats, and none fall at 0 cuts a loop');
  // feet on the ground, on the geta's tooth
  ok(/float hipY = G \+ \.116 \+ u_geta \+ u_legLen\*cos\(u_crouch\) \+ \.04\*u_stride\*abs\(sin\(w\)\);/.test(g) && /float a1 = c \+ lift, a2 = a1 - 2\.\*c - 1\.6\*lift;/.test(g)
    && /vec3 fp = p - \(A \+ vec3\(0\., -\.06, \.05\)\);/.test(g) && /mkBox\(fp - vec3\(0\., -\.05 - u_geta\*\.5, -\.01\), vec3\(bw\*\.8, u_geta\*\.5 \+ \.006, \.022\)/.test(g), 'the shader\'s legs are the ones modelled here');
  let feet = true;
  for (const legLen of [.6, 1.25, 1.8]) for (const c of [0, .2, .5, .9]) for (const geta of [0, .12, .35]) {
    const L = legLen * .5, hipY = -1.25 + .116 + geta + legLen * Math.cos(c), a1 = c, a2 = a1 - 2 * c;
    const ankle = hipY - L * Math.cos(a1) - L * Math.cos(a2), sole = ankle - .06 - (geta > .005 ? .05 + geta + .006 : .056);
    if (Math.abs(sole + 1.25) > .01) feet = false;
  }
  ok(feet, 'standing feet rest on the ground at every leg length, crouch and geta height');
  ok(/float liftA = u_stride\*max\(0\., sin\(w\)\), liftB = u_stride\*max\(0\., -sin\(w\)\);/.test(g), 'the march lifts one foot, then the other');
  // parts
  // rot(-k) must carry the plate at angle k round to face +z, where the plate is drawn (GLSL rot(a)*v = (c x + s z, -s x + c z))
  const turn = (a, x, z) => [Math.cos(a) * x + Math.sin(a) * z, -Math.sin(a) * x + Math.cos(a) * z];
  ok(/vec2 r = rot\(-k\)\*pu\.xz;/.test(g) && [0, .9, 2.4, -1.7].every(k => { const v = turn(-k, Math.sin(k), Math.cos(k)); return Math.abs(v[0]) < 1e-9 && Math.abs(v[1] - 1) < 1e-9; }), 'the skirt is a full ring of plates, each folded onto the one drawn');
  ok(/row = fract\(v\*floor\(u_lames \+ \.5\)\)/.test(g) && /row < \.24 \? \.34 : id/.test(g), 'plates are rows that overlap, with a line of lacing under each');
  ok(/cyc \+= \.17\*step\(\.5, fract\(m\.y\/\.3\*u_panels\)\);/.test(g), 'colour bands show whatever the height colour is set to');
  ok(/op = \.012 \+ fl\*\.13/.test(g) && /float fl = u_drift\*\(1\. \+ \.25\*sin\(T \+ 1\.\)\);/.test(g), 'the chest splits round the core as the armour drifts off');
  ok(/mkRes\.z < \.17 && mkRes\.x < \.02/.test(g) && /mkRes\.z = \.7;/.test(g), 'cracks run through the armour alone, filled with gold');
  ok(/ga = PI\*\(1\. - u_haloGap\)/.test(g) && /if\(nd > \.5\)\{/.test(g), 'the ring opens like a brush stroke, with drums around it when wanted');
  ok(/#define CUSTOM_SHADE/.test(g) && /if\(u_ink <= 0\.\) return soft;/.test(g) && /soft = pal\(\(fr\*uFres \+ m\.y\*uCoord \+ m\.z\*uIdMix\)\*uPalScale \+ cyc\)/.test(g), 'with no ink it is shaded like Flower');
  ok(!sc.custom && ['uLight', 'uAO', 'uSpec', 'uFres', 'uCoord', 'uIdMix', 'uPalScale', 'uPalCycles'].every(u => gc.includes(u)), 'the shared colour and light sliders all still work');
  ok(/float bb = mkBox\(q - vec3\(0\., \.3, 0\.\), vec3\(2\.2, 1\.7, 1\.7\), 0\.\);/.test(g) && /if\(bb > \.3\) return vec3\(bb, 0\., 0\.\);/.test(g), 'a bounding box skips empty space');
  // presets and motion
  const B = R.BANKS.mecha, names = B.map(p => p.n || p.name), by = n => B[names.indexOf(n)].p;
  ok(names.join() === 'Ronin,Kitsune,Raijin,Noh ghost,Kintsugi,Matsuri', 'presets: a ronin, a fox, a drummer, a noh ghost, a gold-mended warrior and a festival');
  ok(by('Kitsune').mask === 1 && by('Raijin').mask === 2 && by('Raijin').drums >= 8 && by('Noh ghost').mask === 3 && by('Noh ghost').drift === 1 && by('Kintsugi').seams === 1, 'each preset shows what it is named for');
  ok(new Set(B.map(p => p.p.mask)).size === 4, 'the presets show all four masks');
  const M = R.MOTION_DEFS.mecha.join('\n');
  ok(/Iai cut \| p\.cut kick 2/.test(M) && /Come apart \| p\.drift sin 1/.test(M) && /Mended in gold \| p\.seams sin 1/.test(M), 'motion sets draw the blade, float the armour off and mend it in gold');
}

/* Liquid chrome visualizer (#72) */
section('liquid chrome');
{
  const sc = R.SCENES.liquidChrome, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D scene with an optional (transparent) background, for layering with text');
  const ids = ['mode', 'count', 'size', 'sizeVar', 'spreadX', 'spreadY', 'maxFreq', 'wobble', 'wobbleCycles', 'viscosity', 'rippleType', 'rippleScale', 'rippleAmp', 'rippleCycles',
    'depth', 'horizon', 'tilt', 'strips', 'sun', 'sharp', 'envSpin', 'tint', 'tintPos', 'skyPos', 'groundPos', 'bright', 'rim', 'flow'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  ok(sc.params.length === ids.length, 'no other controls');
  for (const d of sc.params.filter(d => d[6] === 'int')) ok(new RegExp('floor\\(u_' + d[0] + ' \\+ \\.5\\)').test(gc), `${d[0]} is rounded in the shader`);
  const opts = id => P(id)[1].split(':')[1].split('·').map(x => x.trim());
  ok(opts('mode').join() === 'blobs,rippling sheet,blobs on a sheet' && opts('rippleType').join() === 'rings,crossing waves,both', 'blobs, a rippling sheet or both; ring ripples, crossing waves or both');
  ok(['viscosity', 'rippleScale', 'sharp', 'tint'].every(id => !!P(id)), 'viscosity, ripple scale, reflection sharpness and tint amount, as the issue asks');
  const img = g.indexOf('vec3 image(');
  ok((g.match(/fwidth/g) || []).length === 1 && g.indexOf('fwidth') > img && g.indexOf('fwidth') < g.indexOf('if(', img), 'pixel width taken once, before any branch');
  // seamless clocks
  ok((gc.match(/\bT\b[^;,)]*/g) || []).sort().join('|') === 'T*floor(u_envSpin + .5|T*floor(u_envSpin + .5|T*fx + h3*TAU|T*fy + h4*TAU|T*rc|T*rc*(k == 1 ? -1. : 1.|T*wc + h1*TAU', 'only the orbits, wobble, ripples and studio move, each with T');
  ok(/float fx = 1\. \+ floor\(h1\*mf\), fy = 1\. \+ floor\(h2\*mf\);/.test(g) && /wc = floor\(u_wobbleCycles \+ \.5\)/.test(g) && /rc = floor\(u_rippleCycles \+ \.5\)/.test(g), 'orbit, wobble and ripple frequencies are whole numbers, so every one closes up at the loop');
  ok((gc.match(/uPhase[^;,)]*/g) || []).join('|') === 'uPhase*(floor(u_flow + .5', 'uPhase only flows the colours, in whole cycles');
  // blobs: the field and its exact gradient
  ok(/float q = dot\(d, d\) \+ v\*r2;\s+F \+= r2\/q;\s+G \+= -2\.\*r2\*d\/\(q\*q\);/.test(g) && /v = \.15 \+ \.6\*u_viscosity/.test(g), 'the shader\'s blob field and gradient are the ones modelled here');
  const field = (x, y, r, v) => r * r / (x * x + y * y + v * r * r);
  const grad = (x, y, r, v) => { const q = x * x + y * y + v * r * r; return [-2 * r * r * x / (q * q), -2 * r * r * y / (q * q)]; };
  let gOk = true;
  for (const [x, y] of [[.05, .02], [-.13, .2], [.3, -.1]]) for (const v of [.15, .45, .75]) {
    const e = 1e-6, gx = (field(x + e, y, .2, v) - field(x - e, y, .2, v)) / (2 * e), gy = (field(x, y + e, .2, v) - field(x, y - e, .2, v)) / (2 * e), [ax, ay] = grad(x, y, .2, v);
    if (Math.abs(gx - ax) > 1e-4 * Math.max(1, Math.abs(ax)) || Math.abs(gy - ay) > 1e-4 * Math.max(1, Math.abs(ay))) gOk = false;
  }
  ok(gOk, 'the gradient matches the field, so normals (and reflections) are exact, not finite differences');
  ok(field(0, 0, .2, .15) > field(0, 0, .2, .75) && field(.25, 0, .2, .75) / field(0, 0, .2, .75) > field(.25, 0, .2, .15) / field(0, 0, .2, .15), 'more viscous metal: a lower, broader field, so blobs merge with thicker necks');
  ok(/tb = fe\/\(fe \+ fc\)/.test(g) && /fc = \.3 \+ u_viscosity/.test(g), 'the dome rises as fe/(fe + c)');
  const dome = (F, c) => { const fe = Math.max(F - 1, 0); return fe / (fe + c); };
  let dOk = true;
  for (const c of [.3, .8, 1.3]) { let prev = -1; for (let F = 1; F < 20; F += .25) { const t = dome(F, c); if (t <= prev - 1e-12 || t >= 1) dOk = false; prev = t; } }
  ok(dOk, 'the dome climbs all the way to the middle and never goes flat, so the studio sweeps across every blob');
  ok(/smoothstep\(-1\., 1\., \(F - 1\.\)\/\(px\*length\(G\) \+ 1e-4\)\)/.test(g), 'blob edges are antialiased by their true distance (field over gradient, in pixels)');
  // the sheet
  ok(/float L = sqrt\(dot\(p, p\) \+ \.002\)/.test(g), 'the ring centre is smoothed, so it doesn\'t pinch to a point');
  ok(/dmp = exp\(-u_viscosity\*2\.\*L\)/.test(g), 'viscosity damps the rings away from their source');
  ok(/hs \+= sin\(ph\)\*\.6; gs \+= cos\(ph\)\*\.6\*S\*\(\.8 \+ \.2\*fk\)\*kd;/.test(g) && /float ph = dot\(p, kd\)\*S\*\(\.8 \+ \.2\*fk\) - T\*rc\*\(k == 1 \? -1\. : 1\.\);/.test(g), 'crossing waves carry their exact gradient; one runs against the others');
  // reflection and the studio
  ok(/vec3 r = reflect\(normalize\(vec3\(0\., \.35, -1\.\)\), n\);/.test(g), 'seen a little from the front, so flat metal reflects sky above the horizon');
  const refl = (v, n) => { const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return v.map((c, i) => c - 2 * d * n[i]); };
  const vv = [0, .35, -1].map(c => c / Math.hypot(0, .35, -1)), rf = refl(vv, [0, 0, 1]);
  ok(rf[1] > .3 && rf[2] > 0, `a flat surface reflects up into the sky (r.y = ${rf[1].toFixed(2)}), not down into the ground`);
  ok(/vec3 n = normalize\(vec3\(-grad\*u_depth, 1\.\)\);/.test(g), 'depth scales the slopes');
  ok(/float sw = mix\(\.35, \.004, u_sharp\);/.test(g) && (g.match(/\bsw\b/g) || []).length >= 6 && /mix\(12\., 700\., u_sharp\)/.test(g), 'sharpness blurs the horizon, the softboxes and the sun together');
  ok(/float a = atan\(r\.x, r\.z\) \+ T\*floor\(u_envSpin \+ \.5\)/.test(g) && /float sa = \.9 - T\*floor\(u_envSpin \+ \.5\);/.test(g), 'the studio turns whole turns a loop, and the sun turns with the softboxes');
  ok(/mix\(vec3\(1\.\), pal\(u_tintPos \+ off\)\*1\.4, u_tint\)/.test(g) && /pal\(u_skyPos \+ off\)/.test(g) && /pal\(u_groundPos \+ off\)/.test(g), 'palette sky, ground and tint');
  ok(/return bgDone\(bgOver\(vec4\(background\(gl_FragCoord\.xy\/uRes\), 1\.\), col, cover\)\);/.test(g) && /float cover = st < \.5 \?/.test(g), 'outside the blobs the background shows; a sheet covers everything');
  // presets and motion
  const B = R.BANKS.liquidChrome, names = B.map(p => p.n || p.name);
  ok(names.join() === 'Mercury drops,Chrome sheet,Rising drops,Liquid gold,Oil slick,Molten neon', 'presets: mercury drops, a chrome sheet, rising drops, liquid gold, an oil slick, molten neon');
  ok(new Set(B.map(p => p.p.mode === undefined ? 0 : p.p.mode)).size === 3, 'the presets cover all three surfaces');
  ok(B.some(p => p.bg && p.bg.mode === 2), 'one preset has a clear (transparent) background, ready to layer');
  const M = R.MOTION_DEFS.liquidChrome.join('\n');
  ok(/Thicken \| p\.viscosity/.test(M) && /Horizon sway \| p\.horizon/.test(M) && /Tint drift \| p\.tintPos ramp 1 1/.test(M), 'motion sets thicken the metal, sway the horizon and drift the tint');
}

section('gallery wall');
{
  // a carved frame hung on an airbrushed wall, a mirrored painting in its window, glitter over it all
  const st = R.SCENE_DEFS.find(s => s.name === 'Gallery wall'), L = st && st.layers, bank = l => R.BANKS[l.vis][l.preset];
  const val = (l, k) => l.p && k in l.p ? l.p[k] : bank(l).p[k], ground = l => l.bg ? l.bg.mode : bank(l).bg.mode;
  ok(L && L.map(l => l.vis).join() === 'inkPaint,fxKaleido,gradField,carvedRelief,fxGlitter',
    'painting → mirror → wall → carved frame → glitter, back to front');
  ok(st.aspect === .8, 'it opens in a 4:5 poster frame');
  ok(L.every(l => bank(l)), 'every layer names a preset that exists');
  for (const l of L) for (const k of Object.keys(l.p || {})) {
    const d = R.SCENES[l.vis].params.find(d => d[0] === k);
    ok(d && l.p[k] >= d[2] && l.p[k] <= d[3], `${l.vis}.${k} = ${l.p[k]} is a real control, in range`);
  }
  ok(L.every(l => (l.blend || 0) === 0 && (l.key || 0) === 0), 'every layer is Normal with no key');
  const [paint, mirror, wall, frame, glitter] = L;
  // the painting: an opaque, bright wash, mirrored
  const lum = h => [1, 3, 5].reduce((a, i) => a + parseInt(h.slice(i, i + 2), 16) / 255, 0) / 3;
  ok(ground(paint) === 0 && lum(paint.bg.c0) > .8 && lum(paint.bg.c1) > .7, 'the painting sits on a pale opaque ground, so it reads in the window');
  ok(val(paint, 'swashes') > 0 && val(paint, 'paintAlpha') >= .6, 'the paint swashes are strong enough to show');
  ok((bank(mirror).n || bank(mirror).name) === 'Mirror pair', 'the Kaleido layer mirrors the painting');
  // the wall: airbrushed, with a floor and a halo, masked out of the frame's window
  ok(val(wall, 'spray') > 0 && val(wall, 'floor') === 1 && val(wall, 'halo') === 1, 'the wall is airbrushed, with a floor and a halo');
  ok(val(wall, 'horizon') < -.5, 'the floor line sits below the frame');
  const fp = k => val(frame, k), S = fp('size') * Math.min(1, st.aspect / Math.max(fp('aspect') + fp('featLen') * .5, .01));
  const win = {x: fp('aspect') * fp('inset') * S, y: fp('inset') * S, cy: fp('windowY') * S}, rim = {x: fp('aspect') * S, y: S};
  const msk = {x: .78 * wall.mSize, y: wall.mSize};
  ok(fp('window') === 1, 'the frame has an oval window');
  ok(wall.mask === 4 && wall.mInv === 1 && wall.mX === 0, 'the wall has an inverted oval mask, centred');
  ok(Math.abs(wall.mPos - win.cy) < .01, `the hole sits on the window (${wall.mPos} vs ${win.cy.toFixed(3)})`);
  ok(msk.x > win.x * 1.05 && msk.y > win.y * 1.05, `the hole is a little larger than the window (${msk.x.toFixed(3)}×${msk.y.toFixed(3)} vs ${win.x.toFixed(3)}×${win.y.toFixed(3)}), so no wall shows in it`);
  ok(msk.x < rim.x * .8 && msk.y < rim.y * .8, `and well inside the frame (${rim.x.toFixed(3)}×${rim.y.toFixed(3)}), so the frame covers its edge`);
  ok(wall.mSoft === 0, 'a hard mask edge, hidden under the frame');
  ok(Math.abs(val(wall, 'haloY') - win.cy) < .02 && val(wall, 'haloSize') > rim.y, 'the halo is centred on the frame and spreads past it');
  // the frame: no wall or halo of its own, on a clear ground, so the wall and the painting show
  ok(ground(frame) === 2 && fp('wall') === 0 && fp('halo') === 0, 'the carved frame has no wall or halo and a clear ground');
  // glitter on top
  ok(R.isFx(glitter.vis) && L.indexOf(glitter) === L.length - 1 && glitter.opacity > .5 && glitter.opacity < 1, 'glitter is the top layer, a little faded');
  // where it's listed
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []), list = R.sceneMatches('gallery', defs, G);
  ok(list.length === 1 && defs[list[0].i].name === 'Gallery wall' && list[0].group === 'Poster kits', 'searching "gallery" finds it, in Poster kits');
  ok(R.sceneMatches('carved glitter', defs, G).some(h => defs[h.i].name === 'Gallery wall'), 'searching the visualizers it stacks finds it');
}

section('molten room');
{
  // the molten sculpture on a red floor, in front of a low wall of cartoon stones, under a cave mural
  const st = R.SCENE_DEFS.find(s => s.name === 'Molten room'), L = st && st.layers, bank = l => R.BANKS[l.vis][l.preset];
  const val = (l, k) => l.p && k in l.p ? l.p[k] : bank(l).p[k], ground = l => l.bg ? l.bg.mode : bank(l).bg.mode;
  ok(L && L.map(l => l.vis).join() === 'dripCurtain,voronoi,flora,molten', 'mural → stones → fronds → sculpture, back to front');
  ok(st.aspect === .8, 'it opens in a 4:5 poster frame');
  ok(L.every(l => bank(l)), 'every layer names a preset that exists');
  for (const l of L) for (const k of Object.keys(l.p || {})) {
    const d = R.SCENES[l.vis].params.find(d => d[0] === k);
    ok(d && l.p[k] >= d[2] && l.p[k] <= d[3], `${l.vis}.${k} = ${l.p[k]} is a real control, in range`);
  }
  ok(L.every(l => (l.blend || 0) === 0 && (l.key || 0) === 0), 'every layer is Normal with no key');
  const [mural, stones, fronds, sculpt] = L;
  // the cave mural: painted streaks with glowing drips, opaque, with fronds hanging over it
  ok(ground(mural) !== 2 && val(mural, 'cover') > .5 && val(mural, 'runs') > 0 && val(mural, 'glow') > 0, 'the mural is an opaque curtain of streaks with glowing drips');
  ok(val(fronds, 'kind') === 1 && val(fronds, 'place') === 2 && ground(fronds) === 2, 'fronds hang from the top on a clear ground');
  // the sculpture: on a red floor, its own background clear so the room shows behind it
  const sp = k => val(sculpt, k), sg = bank(sculpt).g, pal = bank(sculpt).pal.stops;
  ok(ground(sculpt) === 2, 'the sculpture has a clear background');
  const S6 = pal[Math.round(sp('floorPos') * pal.length) % pal.length], rgb = [1, 3, 5].map(i => parseInt(S6.slice(i, i + 2), 16));
  ok(sp('floor') === 1 && rgb[0] > 150 && rgb[0] > 2 * rgb[1] && rgb[0] > 2 * rgb[2], `it stands on a red floor (${S6})`);
  // where the floor fades out: shaded floor goes from opaque to clear between 3.5 and 8 units out (the shader's smoothstep)
  const cam = R.SCENES.molten.cam, e = sg.elev, dist = cam.dist / (sg.zoom || 1), Tg = cam.target;
  ok(/smoothstep\(3\.5, 8\., length\(p\.xz\)\)/.test(script), 'the molten floor fades into the background between 3.5 and 8 units out');
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const nrm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ro = [Tg[0], Tg[1] + dist * Math.sin(e), Tg[2] + dist * Math.cos(e)], ww = nrm(sub(Tg, ro)), uu = nrm(cross(ww, [0, 1, 0])), vv = cross(uu, ww);
  const yAt = z => { const v = sub([0, -sp('size'), z], ro); return cam.fov * dot(v, vv) / dot(v, ww); };
  const near = yAt(-3.5), far = yAt(-8);
  // the stones: a band whose foot is under the opaque floor and whose top is above where the floor has gone
  ok(val(stones, 'style') === 5, 'the wall is cartoon stones');
  ok(stones.mask === 3 && !stones.mInv, 'the stones are a band across the frame');
  const lo = stones.mPos - stones.mSize / 2, hi = stones.mPos + stones.mSize / 2;
  ok(lo < near, `the foot of the stones (${lo.toFixed(2)}) is under the opaque floor (up to ${near.toFixed(2)}), so no mural shows between them`);
  ok(hi > far + .1, `the top of the stones (${hi.toFixed(2)}) is well above where the floor has faded out (${far.toFixed(2)})`);
  ok(hi < .6, 'and leaves the top of the frame to the mural');
  ok(val(stones, 'scale') * stones.mSize / 2 >= 2.5, 'the stones are small enough that a few rows fill the band');
  // where it's listed
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []), list = R.sceneMatches('molten room', defs, G);
  ok(list.length >= 1 && defs[list[0].i].name === 'Molten room' && list[0].group === 'Poster kits', 'searching "molten room" finds it first, in Poster kits');
  ok(R.sceneMatches('drip flora voronoi', defs, G).some(h => defs[h.i].name === 'Molten room'), 'searching the visualizers it stacks finds it');
}

section('marker vortex');
{
  const sc = R.SCENES.markerVortex, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D scene with an optional (transparent) background, for layering');
  const ids = ['cx', 'cy', 'squash', 'tilt', 'lanes', 'twist', 'cellLen', 'repeat', 'flowCycles', 'spin', 'dashes', 'dots', 'dotCount', 'markW', 'dashMin', 'gap', 'lumpy', 'jitter', 'wobble', 'colSpan', 'offset', 'flow', 'depthFade', 'hole'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  for (const id of ['lanes', 'repeat', 'flowCycles', 'spin', 'dotCount', 'flow']) ok(P(id)[6] === 'int' && P(id)[4] === 1 && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(P('cx')[2] <= -1 && P('cx')[3] >= 1 && P('cy')[2] <= -1 && P('cy')[3] >= 1, 'the vanishing point can sit well off-centre');
  // the shader's mapping, ported line for line (each line is checked against the source)
  const lines = [
    /z = vec2\(ca\*z\.x \+ sa\*z\.y, -sa\*z\.x \+ ca\*z\.y\)\/vec2\(max\(u_squash, \.05\), 1\.\);/,
    /float r = max\(length\(z\), 1e-6\), u = log\(r\);/,
    /float T2 = u_twist\*TAU\/nl, Sv = r\/\(\(nl\/TAU\)\*sqrt\(1\. \+ T2\*T2\)\), A = u_cellLen, k = \(nl\/TAU\)\*\(1\. \+ T2\*T2\)\/A;/,
    /float ang = atan\(z\.y, z\.x\) \+ TAU\*uPhase\*floor\(u_spin \+ \.5\);/,
    /float v = ang\*nl\/TAU \+ u_twist\*u;/,
    /float li = mod\(floor\(v\), nl\), fv = fract\(v\);/,
    /float s = u\*k \+ uPhase\*N\*floor\(u_flowCycles \+ \.5\) - k\*T2\*TAU\/\(nl\*\(1\. \+ T2\*T2\)\)\*\(fv - \.5\);/,
    /float ci = mod\(floor\(s\), N\), fs = fract\(s\);/,
  ];
  lines.forEach((re, i) => ok(re.test(gc), `mapping line ${i + 1} is as the test models it`));
  const TAU = Math.PI * 2, fract = x => x - Math.floor(x), mod = (a, b) => a - b * Math.floor(a / b);
  const map = (px, py, o, ph) => {
    const ca = Math.cos(o.tilt), sa = Math.sin(o.tilt); let zx = px - o.cx, zy = py - o.cy;
    [zx, zy] = [(ca * zx + sa * zy) / Math.max(o.squash, .05), -sa * zx + ca * zy];
    const r = Math.max(Math.hypot(zx, zy), 1e-6), u = Math.log(r), nl = o.lanes, N = o.repeat;
    const T2 = o.twist * TAU / nl, Sv = r / ((nl / TAU) * Math.sqrt(1 + T2 * T2)), A = o.cellLen, k = (nl / TAU) * (1 + T2 * T2) / A;
    const ang = Math.atan2(zy, zx) + TAU * ph * o.spin, v = ang * nl / TAU + o.twist * u;
    const li = mod(Math.floor(v), nl), fv = fract(v);
    const s = u * k + ph * N * o.flowCycles - k * T2 * TAU / (nl * (1 + T2 * T2)) * (fv - .5);
    return {li, fv, ci: mod(Math.floor(s), N), fs: fract(s), s, v, Sv, A};
  };
  const base = R.BANKS.markerVortex[0].p, presets = R.BANKS.markerVortex.map(b => Object.assign({}, base, b.p));
  const flat = Object.assign({}, base, {squash: 1, tilt: 0, cx: 0, cy: 0});
  let worst = 0;
  for (const o of presets) for (let i = 0; i < 40; i++) {
    const x = Math.sin(i * 12.9898) * .9, y = Math.cos(i * 78.233) * .9, a = map(x, y, o, 0), b = map(x, y, o, 1);
    worst = Math.max(worst, a.li !== b.li || a.ci !== b.ci ? 9 : Math.abs(a.fs - b.fs) + Math.abs(a.fv - b.fv));
  }
  ok(worst < 1e-6, `seamless: the last frame lands on the first in every preset (worst ${worst.toExponential(1)})`);
  // across the angle's seam (just above and just below the negative x-axis) the lane and cell carry on
  let seam = 0;
  for (const o of presets.map(o => Object.assign({}, o, {cx: 0, cy: 0, tilt: 0, squash: 1}))) for (const r of [.1, .4, .9]) {
    const a = map(-r, 1e-7, o, .3), b = map(-r, -1e-7, o, .3);
    seam = Math.max(seam, a.li !== b.li || a.ci !== b.ci ? 9 : Math.abs(a.fv - b.fv) + Math.abs(a.fs - b.fs));
  }
  ok(seam < 1e-4, `no seam where the angle wraps (worst ${seam.toExponential(1)})`);
  // the geometry the marks are drawn in: lane width on screen, cells A lane widths long, cut square to the lane
  const gradAt = (f, x, y, o) => { const e = 1e-5, c = f(map(x, y, o, .2)); return [(f(map(x + e, y, o, .2)) - c) / e, (f(map(x, y + e, o, .2)) - c) / e]; };
  let wErr = 0, lErr = 0, sq = 0;
  for (const tw of [0, 3, 7, -11, 20]) for (const [x, y] of [[.3, .2], [-.5, .4], [.1, -.7]]) {
    const o = Object.assign({}, flat, {twist: tw}), gv = gradAt(m => m.v, x, y, o), gs = gradAt(m => m.s, x, y, o), m = map(x, y, o, .2);
    const nv = Math.hypot(...gv), ns = Math.hypot(...gs);
    wErr = Math.max(wErr, Math.abs(1 / nv - m.Sv) / m.Sv);                     // Sv: the real distance between lane edges
    lErr = Math.max(lErr, Math.abs(1 / ns - m.A * m.Sv) / (m.A * m.Sv));       // a cell is A lane widths long
    sq = Math.max(sq, Math.abs(gv[0] * gs[0] + gv[1] * gs[1]) / (nv * ns));    // cells cut square across the lane
  }
  ok(wErr < 1e-3, `marks are sized by the lane's real width on screen (worst error ${(wErr * 100).toFixed(3)}%)`);
  ok(lErr < 1e-3, `a mark's room is "Mark room" lane widths long at any twist (worst error ${(lErr * 100).toFixed(3)}%)`);
  ok(sq < 1e-3, `cells are cut square to the lane, so dashes keep round ends (worst cos ${sq.toExponential(1)})`);
  // marks
  ok(/float sh = u_dashes \+ u_dots, kind = h\.x\*max\(sh, 1\.\);/.test(gc) && /kind < u_dashes/.test(gc) && /kind < sh/.test(gc), 'a cell holds a dash, a run of dots or a gap, by the shares (normalised when they add up past 1)');
  ok(/hash33\(vec3\(li, ci, 7\.31\)\)/.test(gc) && /hash33\(vec3\(ci, li, 3\.17\)\)/.test(gc), 'each mark\'s dice come from its lane and its cell in the repeat, so they repeat with it');
  ok(/1\. \+ \.45\*u_lumpy\*sin\(PI\*t\) : 1\. - \.35\*u_lumpy\*sin\(PI\*t\)/.test(gc), 'dashes are lumpy: a bulge or a pinch along their length');
  ok(/float cover = \(1\. - smoothstep\(-px, px, d\*Sv\)\)\*smoothstep\(px, 3\.\*px, Sv\*u_markW\);/.test(gc), 'edges are antialiased in pixels, and marks too thin to draw fade out toward the centre');
  ok(/vec3 col = pal\(off \+ h2\.y\*u_colSpan\)/.test(gc) && /return bgDone\(bgOver\(vec4\(background\(gl_FragCoord\.xy\/uRes\), 1\.\), col, cover\)\);/.test(gc), 'one palette colour per mark over the background (black, a colour or transparent)');
  ok((g.match(/fwidth\(/g) || []).length === 1 && g.indexOf('fwidth(') < g.indexOf('if('), 'fwidth is called once, before any branch');
  // presets and motion
  const B = R.BANKS.markerVortex, names = B.map(p => p.n || p.name);
  ok(names.join() === 'Paint-pen whirlpool,Centred tunnel,Dot storm,Neon on black,Pastel on white,Slow drain', 'presets: paint-pen whirlpool, centred tunnel, dot storm, neon on black, pastel on white, slow drain');
  ok(B[0].g.stopSoft === 0 && B[0].bg.mode === 0 && B[0].bg.c0 === '#000000', 'the base preset is flat marker colours on black');
  ok(B[0].p.cx !== 0 && B[1].p.cx === 0 && B[1].p.cy === 0 && B[1].p.squash === 1, 'the whirlpool sits off-centre; the centred tunnel doesn\'t');
  ok(B[2].p.dots > B[2].p.dashes && B[4].bg.mode === 0 && B[4].bg.c0 === '#f4f2ee' && B.some(b => b.bg.mode === 2), 'a dot storm, a pastel preset on white, and one with a clear background for layering');
  const M = R.MOTION_DEFS.markerVortex.join('\n');
  ok(/Twist sway \| p\.twist sin/.test(M) && /Wander \| p\.cx sin 1 [.\d]+; p\.cy sin/.test(M) && /Colour drift \| p\.offset ramp 1 1/.test(M), 'motion sets sway the twist, wander the vanishing point and drift the colours');
}

section('gradient lens');
{
  const sc = R.SCENES.gradLens, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.lenses === 6 && R.groupOf('gradLens') === 'layer', 'a 2D scene with six lens slots, listed with the layer tools');
  const F = ['Shape', 'Op', 'X', 'Y', 'Size', 'Amt', 'Soft', 'Rim', 'Orbit', 'Breathe'];
  for (let i = 1; i <= 6; i++) ok(F.every(f => P('l' + i + f) && sc.groups['l' + i + f] === 'Lens ' + i), `lens ${i} has all its controls, in its own group`);
  ok(/: circle · ring · horizon arc · ellipse/.test(P('l1Shape')[1]) && /: offset · invert · scale · radial/.test(P('l1Op')[1]), 'each lens picks a shape (circle, ring, horizon arc, ellipse) and what it does (offset, invert, scale, radial)');
  for (const id of ['base', 'drift', 'mirror', 'lenses', 'lensCycles', 'flow']) ok(P(id)[6] === 'int' && P(id)[4] === 1 && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  // the stack: six lens calls in order, each on only when it's in use
  const calls = [...gc.matchAll(/tg = glLens\(tg, p, step\(([\d.]+), nL\), floor\(u_l(\d)Shape \+ \.5\), floor\(u_l\2Op \+ \.5\), c, u_l\2Size\*\(1\. \+ u_l\2Breathe\*sin\(ph\)\), u_l\2Amt, u_l\2Soft, u_l\2Rim, px\);/g)];
  ok(calls.length === 6 && calls.every((m, j) => +m[2] === j + 1 && +m[1] === j + .5), 'the six lenses are applied in order, lens n only when "lenses" is n or more');
  ok((gc.match(/vec2 c = vec2\(u_l(\d)X, u_l\1Y\) \+ u_l\1Orbit\*vec2\(cos\(ph\), sin\(ph\)\);/g) || []).length === 6, 'each lens orbits round its centre');
  // seamless: lens motion on whole cycles, the base drifting whole palette cycles
  ok(/float T1 = T\*floor\(u_lensCycles \+ \.5\)/.test(gc) && (gc.match(/float ph = T1 \+ [\d.]+;/g) || []).length === 6, 'orbits and breathing run whole cycles a loop (each lens a sixth of a turn on)');
  ok(/t -= uPhase\*floor\(u_drift \+ \.5\);/.test(gc) && /float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(gc), 'the base drifts and the colours flow whole palette cycles a loop');
  ok(/max\(1\., floor\(u_baseScale\*2\. \+ \.5\)\)/.test(gc), 'the angular base repeats a whole number of times round, so it has no seam');
  ok(/if\(mr > \.5\) p\.x = abs\(p\.x\);/.test(gc) && /if\(mr > 1\.5\) p\.y = abs\(p\.y\);/.test(gc), 'mirror left/right, or four ways');
  ok((g.match(/fwidth\(/g) || []).length === 1 && g.indexOf('fwidth(') < g.indexOf('if(mr'), 'fwidth is called once, before any branch');
  // the lens maths, ported (each line checked against the source)
  const src = [
    /if\(sh < \.5\) return length\(q\) - r;/, /if\(sh < 1\.5\) return abs\(length\(q\) - r\) - r\*\.18;/,
    /if\(sh < 2\.5\)\{ float R = r\*3\.; return length\(q \+ vec2\(0\., R\)\) - R; \}/, /return \(length\(q\/vec2\(1\.7, \.65\)\) - r\)\*\.65;/,
    /float d = glDist\(p, sh, c, r\), w = max\(soft, px\*1\.5\), m = 1\. - smoothstep\(-w, w, d\);/,
    /if\(op < \.5\) t2 = t \+ amt;/, /else if\(op < 1\.5\) t2 = amt - t;/, /else if\(op < 2\.5\) t2 = t\*\(1\. \+ amt\);/, /else t2 = amt \+ \.5\*length\(p - c\)\/max\(r, \.01\);/,
    /float rw = max\(soft\*\.6, px\*2\.\) \+ \.004, band = rim\*exp\(-d\*d\/\(rw\*rw\)\);/, /return vec2\(mix\(t, t2, m\) \+ band\*\.12, tg\.y \+ band\);/,
  ];
  src.forEach((re, i) => ok(re.test(gc), `lens line ${i + 1} is as the test models it`));
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dist = (p, sh, c, r) => { const q = [p[0] - c[0], p[1] - c[1]], L = Math.hypot(...q);
    return sh === 0 ? L - r : sh === 1 ? Math.abs(L - r) - r * .18 : sh === 2 ? Math.hypot(q[0], q[1] + r * 3) - r * 3 : (Math.hypot(q[0] / 1.7, q[1] / .65) - r) * .65; };
  const lens = (tg, p, on, sh, op, c, r, amt, soft, rim, px = .002) => {
    if (!on) return tg;
    const d = dist(p, sh, c, r), w = Math.max(soft, px * 1.5), m = 1 - ss(-w, w, d), t = tg[0];
    const t2 = op === 0 ? t + amt : op === 1 ? amt - t : op === 2 ? t * (1 + amt) : amt + .5 * Math.hypot(p[0] - c[0], p[1] - c[1]) / Math.max(r, .01);
    const rw = Math.max(soft * .6, px * 2) + .004, band = rim * Math.exp(-d * d / (rw * rw));
    return [t + (t2 - t) * m + band * .12, tg[1] + band];
  };
  const c = [0, 0];
  ok(dist([0, 0], 0, c, .4) < 0 && dist([.5, 0], 0, c, .4) > 0, 'circle: inside is negative');
  ok(dist([.4, 0], 1, c, .4) < 0 && dist([0, 0], 1, c, .4) > 0 && dist([.6, 0], 1, c, .4) > 0, 'ring: only the band is inside');
  ok(Math.abs(dist([0, 0], 2, c, .4)) < 1e-9 && dist([0, -.3], 2, c, .4) < 0 && dist([0, .1], 2, c, .4) > 0 && dist([.5, -.2], 2, c, .4) < 0 && dist([1, -.1], 2, c, .4) > 0, 'horizon arc: its crest is at the centre, everything under the curve is inside, and it curves down to the sides');
  ok(dist([.6, 0], 3, c, .4) < 0 && dist([0, .35], 3, c, .4) > 0, 'ellipse: wide and flat');
  const at = (p, op, amt) => lens([.3, 0], p, true, 0, op, c, .4, amt, .01, 0);
  ok(Math.abs(at([0, .1], 1, 1)[0] - .7) < 1e-6 && Math.abs(at([.9, 0], 1, 1)[0] - .3) < 1e-6, 'invert flips the gradient inside the lens (t → amount − t) and leaves it outside');
  ok(Math.abs(at([0, .1], 0, .25)[0] - .55) < 1e-6 && Math.abs(at([0, .1], 2, 1)[0] - .6) < 1e-6, 'offset shifts it, scale stretches it');
  ok(Math.abs(at([0, 0], 3, .2)[0] - .2) < 1e-6 && at([.3, 0], 3, .2)[0] > at([.1, 0], 3, .2)[0], 'radial replaces it with a gradient running out from the centre');
  const rimAt = x => lens([.3, 0], [x, 0], true, 0, 1, c, .4, 1, 0, 1)[1];
  ok(rimAt(.4) > .99 && rimAt(.43) < .2 && rimAt(.2) < 1e-6, 'a glossy rim lights a thin band on the edge');
  const off = lens([.3, 0], [0, 0], false, 0, 1, c, .4, 1, .01, 1);
  ok(off[0] === .3 && off[1] === 0, 'a lens that isn\'t in use changes nothing');
  ok(/return mix\(col, vec3\(1\.\), clamp\(u_rimLight\*tg\.y\*\.6, 0\., \.8\)\);/.test(gc), 'rims light up toward white, by Rim highlight');
  // the Lenses list: add, remove and reorder by moving slot values
  const c2 = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c2);
  vm.runInContext(script.slice(0, cut) + morphKind + script.slice(script.indexOf('const PARAM_GROUPS'), script.indexOf('function buildGroupedParams')) +
    ';globalThis.Lz = {lensAdd, lensRemove, lensMove, lensSwap, lensLabel, lensCount, groupParams, defaultsFor, LENS_FIELDS};', c2);
  const Lz = c2.Lz, slot = (p, i) => F.map(f => p['l' + (i + 1) + f]).join();
  let p = Lz.defaultsFor('gradLens'); const s0 = [0, 1, 2, 3, 4, 5].map(i => slot(p, i));
  ok(Lz.LENS_FIELDS.join() === F.join(), 'the list moves every control of a lens');
  ok(Lz.lensCount(p) === 3 && Lz.lensLabel(p, 0) === 'Horizon arc, invert' && Lz.lensLabel(p, 2) === 'Ring, offset', 'it shows the lenses in use, each named by its shape and what it does');
  ok(Lz.lensMove(p, 2, -1) && slot(p, 1) === s0[2] && slot(p, 2) === s0[1] && slot(p, 0) === s0[0], 'moving a lens up swaps it with the one before');
  ok(!Lz.lensMove(p, 0, -1) && !Lz.lensMove(p, 2, 1), 'the first can\'t move up and the last in use can\'t move down');
  p = Lz.defaultsFor('gradLens');
  ok(Lz.lensRemove(p, 1) && p.lenses === 2 && slot(p, 0) === s0[0] && slot(p, 1) === s0[2] && slot(p, 5) === s0[1] && slot(p, 2) === s0[3], 'removing a lens moves the later ones up, keeps their order, and keeps its values as the last spare');
  ok(Lz.lensRemove(p, 0) && p.lenses === 1 && !Lz.lensRemove(p, 0) && p.lenses === 1, 'the last lens can\'t be removed');
  p = Lz.defaultsFor('gradLens');
  ok(Lz.lensAdd(p) && p.lenses === 4 && slot(p, 3) === s0[3], 'adding brings the next slot into use with its values');
  p.lenses = 6; ok(!Lz.lensAdd(p) && p.lenses === 6, 'at most six');
  p = Lz.defaultsFor('gradLens');
  const gp = Lz.groupParams('gradLens', p).map(([gname]) => gname), all = Lz.groupParams('gradLens').map(([gname]) => gname);
  ok(gp.includes('Lens 3') && !gp.includes('Lens 4') && all.includes('Lens 6'), 'the sliders show only the lenses in use');
  ok(!Lz.groupParams('gradLens', p).some(([, d]) => d.some(x => x[0] === 'lenses')), 'how many is set by the list, not a slider');
  const bp = fnSource('buildPanel'), bg = fnSource('buildGroupedParams'), bl = fnSource('buildLensList');
  ok(/if\(sc\.lenses\) buildLensList\(s1\);/.test(bp) && /groupParams\(sceneId, S\.p\)/.test(bg) && /lensLabel\(S\.p, \+g\.slice\(5\) - 1\)/.test(bg), 'the panel shows the Lenses list and names each lens group');
  ok(/const act = f => \{ cancelMorph\(\); if\(f\(\)\)\{ buildPanel\(\); saveHash\(\); \} \};/.test(bl) && /id="lensAdd" \$\{n >= LENS_MAX \? 'disabled' : ''\}/.test(bl) && /data-a="x"[^`]*\$\{n < 2 \? 'disabled' : ''\}/.test(bl), 'each change is saved (one Undo step); Add and Remove are disabled at the limits');
  // presets and motion
  const B = R.BANKS.gradLens, names = B.map(b => b.n || b.name);
  ok(names.join() === 'Lens bloom,Sunset horizon,Twin spheres,Ring stack,Radial bloom,Four-way', 'presets: lens bloom, sunset horizon, twin spheres, ring stack, radial bloom, four-way');
  ok(B[0].pal.stops.join() === '#2a0a4a,#3a4bd8,#ff5fa8,#ff9a3c,#e8302a,#0a0410' && B[0].g.stopSoft === 1 && B[0].g.grain > 0, 'the base preset: deep purple → blue → pink → orange → red → black, smooth stops, grain against banding');
  ok(new Set(B.map(b => b.p.mirror)).size >= 2 && new Set(B.map(b => b.p.base)).size >= 2 && new Set(B.map(b => b.p.lenses)).size >= 3, 'the presets use different mirrors, bases and numbers of lenses');
  const M = R.MOTION_DEFS.gradLens.join('\n');
  ok(/Slide \| p\.l1Y sin/.test(M) && /Grow \| p\.l2Size swell/.test(M) && /Flip pulse \| p\.l2Amt sin/.test(M) && /Colour drift \| p\.offset ramp 1 1/.test(M), 'motion sets slide, grow and pulse the lenses and drift the colours');
}

section('flow-field strokes');
{
  const sc = R.SCENES.flowField, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true, 'a 2D scene with an optional (transparent) background');
  const ids = ['cells', 'perCell', 'length', 'width', 'taper', 'jitter', 'fieldMode', 'fieldScale', 'turbulence', 'wind', 'windAngle', 'evolve', 'colorBy', 'colSpan', 'offset', 'flow', 'shade', 'opacity'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc), `has a ${id} control, used by the shader`);
  for (const id of ['cells', 'perCell', 'colorBy', 'flow']) ok(P(id)[6] === 'int' && P(id)[4] === 1 && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(/: curl · angle$/.test(P('fieldMode')[1]) && /: along stroke · direction · per stroke$/.test(P('colorBy')[1]), 'mode buttons: curl or angle field; colour along the stroke, by direction or per stroke');
  ok(P('perCell')[3] === 3 && /k < 3; k\+\+\)\{\s*if\(float\(k\) >= np\) break;/.test(gc), 'up to three strokes per cell, as many as the control says');
  // the noise and the field, ported (each line checked against the source)
  const src = [
    /vec2 u = f\*f\*f\*\(f\*\(f\*6\. - 15\.\) \+ 10\.\), du = 30\.\*f\*f\*\(f\*\(f - 2\.\) \+ 1\.\);/,
    /vec2 ga = hash33\(vec3\(i, salt\)\)\.xy\*2\. - 1\., gb = hash33\(vec3\(i \+ vec2\(1, 0\), salt\)\)\.xy\*2\. - 1\.;/,
    /vec2 gc = hash33\(vec3\(i \+ vec2\(0, 1\), salt\)\)\.xy\*2\. - 1\., gd = hash33\(vec3\(i \+ 1\., salt\)\)\.xy\*2\. - 1\.;/,
    /float va = dot\(ga, f\), vb = dot\(gb, f - vec2\(1, 0\)\), vc = dot\(gc, f - vec2\(0, 1\)\), vd = dot\(gd, f - 1\.\);/,
    /return vec3\(va \+ u\.x\*\(vb - va\) \+ u\.y\*\(vc - va\) \+ u\.x\*u\.y\*k,\s*ga \+ u\.x\*\(gb - ga\) \+ u\.y\*\(gc - ga\) \+ u\.x\*u\.y\*\(ga - gb - gc \+ gd\) \+ du\*\(u\.yx\*k \+ vec2\(vb, vc\) - va\)\);/,
    /vec3 a = ffNoised\(q \+ vec2\(cos\(T\), sin\(T\)\)\*u_evolve, 1\.7\);/,
    /vec3 b = ffNoised\(q\*2\.3 \+ vec2\(5\.2, 1\.3\) \+ vec2\(cos\(T \+ 2\.1\), -sin\(T \+ 2\.1\)\)\*u_evolve\*1\.3, 4\.1\);/,
    /if\(u_fieldMode < \.5\)\{ vec2 g = a\.yz \+ u_turbulence\*2\.3\*b\.yz; d = vec2\(g\.y, -g\.x\); \}/,
    /else \{ float an = \(a\.x \+ u_turbulence\*b\.x\)\*TAU\*1\.2; d = vec2\(cos\(an\), sin\(an\)\); \}/,
    /d = d\/\(length\(d\) \+ 1e-5\) \+ u_wind\*vec2\(cos\(u_windAngle\), sin\(u_windAngle\)\);/,
  ];
  src.forEach((re, i) => ok(re.test(gc), `field line ${i + 1} is as the test models it`));
  const fract = x => x - Math.floor(x), TAU = Math.PI * 2;
  const hash33 = (x, y, z) => {
    let a = fract(x * .1031), b = fract(y * .1030), c = fract(z * .0973);
    const d = a * (b + 33.33) + b * (a + 33.33) + c * (c + 33.33); a += d; b += d; c += d;
    return [fract((a + b) * c), fract((a + a) * b), fract((b + a) * a)];
  };
  const noised = (px, py, salt) => {
    const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
    const q = f => f * f * f * (f * (f * 6 - 15) + 10), dq = f => 30 * f * f * (f * (f - 2) + 1), ux = q(fx), uy = q(fy);
    const G = (i, j) => { const h = hash33(ix + i, iy + j, salt); return [h[0] * 2 - 1, h[1] * 2 - 1]; };
    const ga = G(0, 0), gb = G(1, 0), gcc = G(0, 1), gd = G(1, 1);
    const va = ga[0] * fx + ga[1] * fy, vb = gb[0] * (fx - 1) + gb[1] * fy, vc = gcc[0] * fx + gcc[1] * (fy - 1), vd = gd[0] * (fx - 1) + gd[1] * (fy - 1), k = va - vb - vc + vd;
    const v = va + ux * (vb - va) + uy * (vc - va) + ux * uy * k;
    const dd = j => ga[j] + ux * (gb[j] - ga[j]) + uy * (gcc[j] - ga[j]) + ux * uy * (ga[j] - gb[j] - gcc[j] + gd[j]);
    return [v, dd(0) + dq(fx) * (uy * k + vb - va), dd(1) + dq(fy) * (ux * k + vc - va)];
  };
  // the analytic derivatives match the noise's own slope, so the curl really runs along the contours
  let dErr = 0;
  for (let i = 0; i < 60; i++) {
    const x = Math.sin(i * 12.9898) * 9, y = Math.cos(i * 78.233) * 9, e = 1e-6, n = noised(x, y, 1.7);
    dErr = Math.max(dErr, Math.abs((noised(x + e, y, 1.7)[0] - n[0]) / e - n[1]), Math.abs((noised(x, y + e, 1.7)[0] - n[0]) / e - n[2]));
  }
  ok(dErr < 1e-4, `the noise's derivatives are exact (worst error ${dErr.toExponential(1)})`);
  const raw = (x, y, o, ph) => {   // the field before normalising
    const T = ph * TAU, qx = x * o.fieldScale, qy = y * o.fieldScale;
    const a = noised(qx + Math.cos(T) * o.evolve, qy + Math.sin(T) * o.evolve, 1.7);
    const b = noised(qx * 2.3 + 5.2 + Math.cos(T + 2.1) * o.evolve * 1.3, qy * 2.3 + 1.3 - Math.sin(T + 2.1) * o.evolve * 1.3, 4.1);
    if (o.fieldMode === 0) { const gx = a[1] + o.turbulence * 2.3 * b[1], gy = a[2] + o.turbulence * 2.3 * b[2]; return {d: [gy, -gx], n: a[0] + o.turbulence * b[0]}; }
    const an = (a[0] + o.turbulence * b[0]) * TAU * 1.2; return {d: [Math.cos(an), Math.sin(an)], n: a[0] + o.turbulence * b[0]};
  };
  const dir = (x, y, o, ph) => {
    let [dx, dy] = raw(x, y, o, ph).d, L = Math.hypot(dx, dy) + 1e-5;
    dx = dx / L + o.wind * Math.cos(o.windAngle); dy = dy / L + o.wind * Math.sin(o.windAngle); L = Math.hypot(dx, dy) + 1e-5;
    return [dx / L, dy / L];
  };
  const base = R.BANKS.flowField[0].p, presets = R.BANKS.flowField.map(b => Object.assign({}, base, b.p));
  // curl: the field runs along the noise's contour lines (it never pulls strokes into a point), so no divergence
  let along = 0, div = 0;
  for (let i = 0; i < 40; i++) {
    const x = Math.sin(i * 3.7) * .9, y = Math.cos(i * 5.1) * .9, e = 1e-5, o = base, r = raw(x, y, o, .3), n = r.n;
    const gx = (raw(x + e, y, o, .3).n - n) / e, gy = (raw(x, y + e, o, .3).n - n) / e;
    along = Math.max(along, Math.abs(r.d[0] * gx + r.d[1] * gy) / (Math.hypot(...r.d) * Math.hypot(gx, gy) + 1e-9));
    div = Math.max(div, Math.abs((raw(x + e, y, o, .3).d[0] - r.d[0]) / e + (raw(x, y + e, o, .3).d[1] - r.d[1]) / e) / (Math.hypot(...r.d) * o.fieldScale * 10));
  }
  ok(along < 1e-3, `curl mode follows the noise's contour lines (worst cos ${along.toExponential(1)})`);
  ok(div < 1e-3, `curl mode has no divergence: strokes swirl and never bunch into a point (worst ${div.toExponential(1)})`);
  // seamless: the field comes back after one loop
  let seam = 0, moved = 0;
  for (const o of presets) for (let i = 0; i < 30; i++) {
    const x = Math.sin(i * 12.9898) * 1.4, y = Math.cos(i * 78.233) * .95, a = dir(x, y, o, 0), b = dir(x, y, o, 1), m = dir(x, y, o, .5);
    seam = Math.max(seam, Math.hypot(a[0] - b[0], a[1] - b[1])); moved = Math.max(moved, Math.hypot(a[0] - m[0], a[1] - m[1]));
  }
  ok(seam < 1e-6 && moved > .5, `seamless: the field moves during the loop and comes back to where it began (worst ${seam.toExponential(1)})`);
  ok(/vec2 s0 = \(cell \+ \.5 \+ \(hs\.xy - \.5\)\*u_jitter\)\*cs;/.test(gc) && !/uPhase|\bT\b/.test(gc.slice(gc.indexOf('vec2 s0'), gc.indexOf('vec2 s0') + 80)), 'the seeds stay put, so strokes bend in place rather than jump');
  // tracing: each stroke stays within reach of the 3×3 cells searched, and its steps add up to its length
  const m = gc.match(/float W = u_width\*cs\*\.5, hl = min\(u_length\*\.5, 1\. - u_width\*\.5\)\*cs, h = hl\/8\.;/);
  ok(!!m && /for\(int j = -1; j <= 1; j\+\+\) for\(int i = -1; i <= 1; i\+\+\)/.test(gc) && /for\(int n = 0; n < 8; n\+\+\)/.test(gc) && /x \+= dir\*h;/.test(gc), 'strokes are traced 8 steps each way from the seed, searching the 3×3 cells around the pixel');
  let reach = 0;
  for (const w of [P('width')[2], .05, .15, P('width')[3]]) for (const len of [P('length')[2], 1, 1.5, P('length')[3]]) {
    const hl = Math.min(len * .5, 1 - w * .5), W = w * .5; reach = Math.max(reach, hl + W);
  }
  ok(reach <= 1 + 1e-9, `a stroke (half its length plus its width) never reaches past the next cell, so no stroke is clipped (most ${reach.toFixed(3)} cells)`);
  ok(/if\(length\(p - s0\) > hl \+ W \+ px\) continue;/.test(gc), 'pixels out of a stroke\'s reach skip tracing it');
  ok(/if\(length\(pa\) > \(8\. - float\(n\)\)\*h \+ W \+ px\) break;/.test(gc) && gc.indexOf('if(length(pa)') < gc.indexOf('vec2 dir = ffDir(x)*sg;'), 'tracing stops once the rest of a stroke can\'t come back within reach (before it costs a field lookup)');
  ok(/float tt = clamp\(dot\(pa, dir\)\/h, 0\., 1\.\), dd = length\(pa - dir\*h\*tt\);/.test(gc) && /bt = sg\*\(float\(n\) \+ tt\)\/8\.;/.test(gc), 'distance to each traced segment, and where along the stroke (−1 to 1) the nearest point is');
  ok(/float r = W\*\(1\. - u_taper\*bt\*bt\), rr = max\(r, px\*\.6\);/.test(gc) && /\(r\/rr\)\*u_opacity/.test(gc), 'the line tapers toward its ends; lines thinner than a pixel draw fainter rather than break up');
  // blending: weighted by a random depth, so the result doesn't depend on which cell a stroke came from
  ok(/float w = a\*exp2\(hs\.z\*10\.\);/.test(gc) && /acc \+= col\*w; wsum \+= w; trans \*= 1\. - a;/.test(gc) && /return bgDone\(wsum > 0\. \? bgOver\(bg, acc\/wsum, 1\. - trans\) : bg\);/.test(gc), 'overlaps blend by a random depth per stroke, see-through by opacity');
  const blend = list => { let acc = 0, ws = 0, tr = 1; for (const [c, a, z] of list) { const w = a * 2 ** (z * 10); acc += c * w; ws += w; tr *= 1 - a; } return (ws > 0 ? acc / ws : 0) * (1 - tr); };
  const L = [[1, .9, .8], [0, 1, .1], [.5, .6, .5]];
  ok(Math.abs(blend(L) - blend([L[2], L[0], L[1]])) < 1e-12 && Math.abs(blend([[1, 1, .9], [0, 1, .2]]) - 1) < .01, 'the same in any order, and the top stroke shows where two solid strokes cross');
  ok(/atan\(bdir\.y, bdir\.x\)\/TAU\*max\(1\., floor\(u_colSpan \+ \.5\)\)/.test(gc), 'colour by direction goes whole palette turns round the compass, so no seam');
  ok(/float off = u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\);/.test(gc), 'colours flow whole palette cycles a loop');
  const im = g.slice(g.indexOf('vec3 image('));
  ok((g.match(/fwidth\(/g) || []).length === 1 && im.indexOf('fwidth(') > 0 && im.indexOf('fwidth(') < im.indexOf('if('), 'fwidth is called once, in image() before any branch');
  // presets and motion
  const B = R.BANKS.flowField, names = B.map(b => b.n || b.name);
  ok(names.join() === 'Plotter drift,Ink on paper,Compass colours,Windswept,Thick brush,Fine silk', 'presets: plotter drift, ink on paper, compass colours, windswept, thick brush, fine silk');
  ok(B[0].p.fieldMode === 0 && B[0].bg.mode === 0, 'the base preset: curl field, coloured lines on dark');
  ok(B[1].bg.mode === 0 && B[1].bg.c0 === '#f4f2ee' && B.some(b => b.bg.mode === 2) && presets[3].fieldMode === 1 && presets[3].wind > 0 && presets[2].colorBy === 1, 'ink on paper, a clear background for layering, a windswept angle field and colour by direction');
  ok(presets.every(o => o.perCell <= 2 && o.perCell * o.length ** 2 <= 8), 'presets get density from the grid (free) rather than strokes per cell (costly), within a drawing budget');
  const M = R.MOTION_DEFS.flowField.join('\n');
  ok(/Breathe \| p\.fieldScale sin/.test(M) && /Gusts \| p\.wind swell/.test(M) && /Turn \| p\.wind hold 1 [.\d]+; p\.windAngle ramp 1 6\.2832/.test(M) && /Colour drift \| p\.offset ramp 1 1/.test(M), 'motion sets breathe the field, gust and turn the prevailing flow, and drift the colours');
}

section('gradient field mesh and aurora');
{
  const sc = R.SCENES.gradField, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(P('shape')[3] === 6 && /· mesh · aurora$/.test(P('shape')[1]), 'Shape gains mesh (5) and aurora (6)');
  const ids = ['meshPoints', 'meshSoft', 'meshMove', 'meshCycles', 'curtains', 'curtainHeight', 'fold', 'rays', 'evolve'];
  for (const id of ids) ok(!!P(id) && new RegExp('u_' + id + '\\b').test(gc) && !!sc.groups[id], `has a ${id} control, used by the shader and grouped`);
  for (const id of ['meshPoints', 'meshCycles', 'curtains']) ok(P(id)[6] === 'int' && P(id)[4] === 1 && new RegExp('floor\\(u_' + id + ' \\+ \\.5\\)').test(gc), `${id} is a whole number, rounded in the shader`);
  ok(P('meshPoints')[2] === 4 && P('meshPoints')[3] === 9 && /for\(int i = 0; i < 9; i\+\+\)\{ if\(float\(i\) >= n\) break;/.test(gc), '4 to 9 mesh points, as many as the control says');
  const B = R.BANKS.gradField, base = B[0];
  ok(ids.every(k => k in base.p), 'the base preset sets every new control');
  // the old shapes are untouched: the new branches only add to the chain
  ok(/else if\(sh < 4\.5\) t = gfFbm\(vec3\(q\*u_scale\*\.8, 0\.\) \+ vec3\(cos\(T\), sin\(T\), 0\.\)\*\.6\)\*2\.;/.test(gc) && /else if\(sh < 5\.5\)\{/.test(gc), 'noise stays shape 4; mesh and aurora follow it');
  // mesh: points on closed paths, colours blended by Gaussian weights normalised to the nearest
  ok(/float k1 = mc\*\(1\. \+ floor\(h\.z\*2\.\)\), k2 = mc\*\(1\. \+ floor\(fract\(h\.z\*7\.31\)\*2\.\)\);/.test(gc) &&
     /return \(h\.xy\*2\. - 1\.\)\*vec2\(1\.25, \.8\) \+ u_meshMove\*\.6\*vec2\(cos\(T\*k1 \+ h\.x\*TAU\), sin\(T\*k2 \+ h\.y\*TAU\)\);/.test(gc), 'mesh points: scattered by the seed, each on a Lissajous path of whole cycles');
  const fract = x => x - Math.floor(x), TAU = Math.PI * 2;
  const pt = (h, mc, move, T) => { const k1 = mc * (1 + Math.floor(h[2] * 2)), k2 = mc * (1 + Math.floor(fract(h[2] * 7.31) * 2));
    return [(h[0] * 2 - 1) * 1.25 + move * .6 * Math.cos(T * k1 + h[0] * TAU), (h[1] * 2 - 1) * .8 + move * .6 * Math.sin(T * k2 + h[1] * TAU)]; };
  let seam = 0, moved = 0;
  for (let i = 0; i < 50; i++) { const h = [fract(Math.sin(i * 12.9) * 437.5), fract(Math.sin(i * 78.2) * 917.3), fract(Math.sin(i * 39.4) * 551.1)];
    for (const mc of [1, 2, 3, 4]) { const a = pt(h, mc, 1, 0), b = pt(h, mc, 1, TAU), m = pt(h, mc, 1, TAU * .37);
      seam = Math.max(seam, Math.hypot(a[0] - b[0], a[1] - b[1])); moved = Math.max(moved, Math.hypot(a[0] - m[0], a[1] - m[1])); } }
  ok(seam < 1e-9 && moved > .3, `seamless: every mesh point travels and comes back to its start each loop (worst ${seam.toExponential(1)})`);
  ok(/float w = exp\(-\(dot\(d, d\) - dmin\)\/ss\);/.test(gc) && /mesh \+= w\*pal\(float\(i\)\/n\*uPalScale \+ u_offset \+ uPhase\*\(floor\(u_flow \+ \.5\) \+ uPalCycles\)\); ws \+= w;/.test(gc) && /mesh \/= ws;/.test(gc), 'mesh colours: each point a palette colour, flowing whole cycles a loop, blended by normalised Gaussian weights');
  const blend = (z, pts, cols, soft) => { const ss = soft * soft, d2 = pts.map(p => (z[0] - p[0]) ** 2 + (z[1] - p[1]) ** 2), dm = Math.min(...d2);
    let ws = 0, c = 0; d2.forEach((d, i) => { const w = Math.exp(-(d - dm) / ss); ws += w; c += w * cols[i]; }); return {c: c / ws, ws}; };
  const pts = [[-1, 0], [1, 0], [0, .8], [0, -.8]], cols = [0, 1, .3, .6];
  ok(Math.abs(blend([-1, 0], pts, cols, .2).c - 0) < 1e-3 && Math.abs(blend([1, 0], pts, cols, .2).c - 1) < 1e-3, 'at a point its own colour shows (with a tight blend)');
  ok(Math.abs(blend([0, 0], pts, cols, 5).c - .475) < .01, 'a soft blend washes toward the average of all the points');
  ok(blend([40, 40], pts, cols, .05).ws >= 1 && isFinite(blend([40, 40], pts, cols, .05).c), 'far from every point it still has a colour (the nearest weighs 1, so the sum never vanishes)');
  ok(/bool msh = sh > 4\.5 && sh < 5\.5;/.test(gc) && /vec3 col = msh \? mesh : pal\(f\*uPalScale \+ u_offset \+ uPhase\*uPalCycles\);/.test(gc) && /col \*= mix\(1\., msh \? 1\. : f, u_fade\)\*aI;/.test(gc), 'mesh replaces the ramp colour (Darken along the ramp has no ramp to follow there)');
  // aurora: curtains over black, all variation from looping noise
  const au = gc.slice(gc.indexOf('else {', gc.indexOf('else if(sh < 5.5)')), gc.indexOf('t = sT/max(sI, 1e-4);') + 60);
  ok(au.length > 200 && (au.match(/lnoise\(/g) || []).length >= 6 && !/vnoise3\(|gfFbm\(|hash/.test(au), 'every change in the aurora comes from noise that loops (lnoise goes once round a circle a loop)');
  ok(/float lnoise\(float x, float evolve, float salt\)\{\s*return vnoise3\(vec3\(x, cos\(T\)\*evolve \+ salt, sin\(T\)\*evolve - salt\*1\.7\)\);/.test(R.FRAG_HEAD || script), 'lnoise samples a circle in noise space, so it loops');
  ok(/float s = x \+ u_fold\*1\.2\*\(lnoise\(/.test(au) && /float edge = \(fj - \(nc - 1\.\)\*\.5\)\*\.22 \+ /.test(au) && /mix\(1\., \.1 \+ 2\.6\*ray\*ray\*ray, u_rays\)/.test(au), 'curtains fold sideways, hang from staggered wavy edges and are streaked with rays');
  ok(/float I = smoothstep\(-\.035, 0\., y\)\*exp\(-max\(y, 0\.\)\*2\.5\/max\(hgt, \.01\)\)/.test(au), 'each curtain is brightest at its lower edge and fades upward');
  const env = (y, h) => { const t = Math.min(1, Math.max(0, (y + .035) / .035)); return t * t * (3 - 2 * t) * Math.exp(-Math.max(y, 0) * 2.5 / h); };
  ok(env(-.05, .7) === 0 && env(0, .7) === 1 && env(.3, .7) < env(.1, .7) && env(.7, .7) < .1, 'nothing below the edge, full at it, fading to under a tenth by the curtain height');
  ok(/sT \+= I\*clamp\(y\/max\(hgt, \.01\), 0\., \.999\);/.test(au) && /aI = 1\. - exp\(-1\.4\*sI\);/.test(gc), 'the height up the curtains is the ramp, kept under 1 so it never wraps back to the first colour; light saturates softly');
  ok(fract(.999) > .99 && fract(1) === 0, '(a ramp of exactly 1 would wrap)');
  // presets
  const names = B.map(b => b.n || b.name);
  ok(names.join() === 'Soft sweep,Radial pulse,Blue wall halo,Aurora,Liquid noise,Mesh', 'Aurora and Mesh take the Speckled sunset and Spotlight mask slots');
  const pr = i => Object.assign({}, base.p, B[i].p), A = pr(3), Me = pr(5);
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  ok(A.shape === 6 && A.mirror === 0 && A.flow === 0 && A.angle === 0 && B[3].g.palScale * .999 < 1, 'Aurora: straight curtains, the height running once up the palette without wrapping');
  ok(hx(B[3].pal.stops[0])[1] > 200 && hx(B[3].pal.stops[0])[0] < 100 && hx(B[3].pal.stops[B[3].pal.stops.length - 1])[0] > 200, 'green at the base of the curtains, pink at the top');
  ok(Me.shape === 5 && Me.meshPoints === B[5].pal.stops.length && Me.meshMove > 0 && Me.flow === 0 && B[5].g.palScale === 1, 'Mesh: one point per palette colour, each exactly on its stop, moving, colours steady');
  // the starter that used Spotlight mask keeps its look, rebuilt from Radial pulse
  const sv = R.SCENE_DEFS.find(d => d.name === 'Spotlit vortex').layers.find(l => l.vis === 'gradField');
  const was = Object.assign({}, base.p, {shape: 1, scale: 1.4, falloff: .45, falloffSoft: .7, fade: .4, orbit: .35, orbitCycles: 1, flow: 1});
  const now = Object.assign({}, base.p, B[sv.preset].p, sv.p), keys = new Set([...Object.keys(was), ...Object.keys(now)]);
  ok(sv.preset === 1 && [...keys].every(k => now[k] === was[k]) && sv.pal.join() === '#ffffff,#9be7ff,#ff9be0' && JSON.stringify(B[1].g) === JSON.stringify(base.g), 'Spotlit vortex: the same spotlight as before, built from Radial pulse');
  // a word GLSL ES 3.00 reserves (like "patch") breaks the whole shader
  const RES = /\b(patch|sample|input|output|filter|common|partition|active|superp|resource|buffer|shared|union|enum|class|template|goto|inline|noinline|volatile|public|static|extern|external|interface|long|short|half|fixed|unsigned|cast|namespace|using|sizeof|asm|varying|attribute)\b/;
  const bad = Object.entries(R.SCENES).filter(([, s]) => typeof s.glsl === 'string' && RES.test(s.glsl.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))).map(([k]) => k);
  ok(bad.length === 0, `no scene shader uses a GLSL reserved word${bad.length ? ': ' + bad.join(', ') : ''}`);
}

section('preset stills and favourites');
{
  const store = {};
  const c3 = {console, performance, localStorage: {getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }}, document: {}, window: {}};
  vm.createContext(c3);
  vm.runInContext(script.slice(0, cut) + morphKind + ';globalThis.F = {hashStr, presetThumbKey, favList, isFav, toggleFav, favEntries, SETTINGS, USER, bankList, BANKS, SCENES, PTHUMBS};', c3);
  const F = c3.F, B = F.BANKS.flower;
  // stills: one per preset, keyed so a built-in keeps its still and your own gets a new one when it changes
  ok(F.presetThumbKey('flower', 2, B[2]) === 'flower:2' && F.presetThumbKey('flower', 2, B[3]) === 'flower:2', 'a built-in preset\'s still is keyed by its place (they never change)');
  const u = {name: 'Mine', p: {petals: 9}, g: {}, pal: {mode: 1, stops: ['#000', '#fff']}, bg: {}, user: true};
  const k1 = F.presetThumbKey('flower', 6, u), k2 = F.presetThumbKey('flower', 6, Object.assign({}, u, {p: {petals: 10}})), k3 = F.presetThumbKey('flower', 6, JSON.parse(JSON.stringify(u)));
  ok(/^flower:u:/.test(k1) && k1 !== k2 && k1 === k3, 'your own preset\'s still is keyed by its settings: overwrite it and it gets a fresh still');
  ok(F.presetThumbKey('flower', 6, Object.assign({}, u, {name: 'Other'})) !== k1, 'two of your presets with the same settings but different names keep separate stills');
  ok(F.hashStr('abc') === F.hashStr('abc') && F.hashStr('abc') !== F.hashStr('abd') && /^[0-9a-z]+$/.test(F.hashStr('x')), 'a short, stable fingerprint');
  ok(Object.keys(F.PTHUMBS).length === 0 && !('PTHUMBS' in F.SETTINGS), 'stills are made in the session, never saved with your settings');
  // favourites: starred by visualizer and name
  const favs = F.favList();
  ok(Array.isArray(favs) && favs === F.SETTINGS.pFav && favs.length === 0, 'favourites live in your settings, empty to start');
  ok(F.toggleFav(favs, 'flower', B[3].name) === true && F.isFav(favs, 'flower', B[3].name) && !F.isFav(favs, 'flower', B[2].name), 'the star adds a preset');
  F.toggleFav(favs, 'petalVortex', F.BANKS.petalVortex[4].name);
  ok(F.toggleFav(favs, 'flower', B[3].name) === false && !F.isFav(favs, 'flower', B[3].name) && favs.length === 1, 'and takes it off again');
  F.toggleFav(favs, 'flower', B[3].name);
  let fe = F.favEntries(favs, '');
  ok(fe.map(f => f.sc + ':' + f.i).join() === 'petalVortex:4,flower:3', 'favourites are listed in the order they were starred, each opening its own preset');
  ok(fe[1].key === 'flower:3' && fe[1].name === B[3].name, 'each carries its still\'s key');
  ok(F.favEntries(favs, 'petal').length === 1 && F.favEntries(favs, B[3].name.split(' ')[0].toLowerCase() + ' flower').length >= 1 && F.favEntries(favs, 'zzzz').length === 0, 'the list search filters favourites too (preset or visualizer name)');
  favs.push({sc: 'noSuchScene', n: 'x'}, {sc: 'flower', n: 'Gone'});
  ok(F.favEntries(favs, '').length === 2, 'a favourite whose visualizer or preset is gone is skipped, not shown broken');
  F.USER.flower = [{name: 'Mine', p: {}, g: {}, pal: {mode: 1, stops: ['#000', '#fff']}, bg: {}}];
  F.toggleFav(favs, 'flower', 'Mine');
  fe = F.favEntries(favs, '');
  ok(!!fe[2] && fe[2].sc === 'flower' && fe[2].i === B.length && /^flower:u:/.test(fe[2].key), 'your own presets can be favourites');
  F.USER.flower.unshift({name: 'Newer', p: {}, g: {}, pal: {mode: 1, stops: ['#000']}, bg: {}});
  ok((F.favEntries(favs, '')[2] || {}).i === B.length + 1, 'found by name, so the star follows a preset when the list around it changes');
  // the panel
  const bb = fnSource('buildBankSection');
  ok(/PTHUMBS\[presetThumbKey\(S\.scene, i, e\)\]/.test(bb) && /<i class="pth" aria-hidden="true"/.test(bb) && /\$\{still\(e, i\)\}/.test(bb), 'each preset button shows its still (once it has been made)');
  ok(/isFav\(favs, S\.scene, e\.name\)\?'<b class="pstar" aria-label="favourite">★<\/b>'/.test(bb), 'starred presets carry a star');
  ok(/id="pFav" aria-pressed="\$\{curFav\}"/.test(bb) && /toggleFav\(favList\(\), S\.scene, e\.name\); saveSettings\(\); buildPresetList\(\); buildPanel\(\);/.test(bb), 'the Favourite button stars the current preset, saves it and refreshes the list');
  const bl = fnSource('buildPresetList');
  ok(bl.indexOf("textContent = 'Favourites'") > 0 && bl.indexOf("textContent = 'Favourites'") < bl.indexOf('offeredSets()'), 'a Favourites group heads the visualizer list');
  ok(/const favs = byDate\(\) && !visQuery\.trim\(\) \? \[\] : favEntries\(favList\(\), visQuery\);/.test(bl) && /li\.onclick = \(\)=>selectVisualizer\(f\.sc, f\.i\);/.test(bl) && /PTHUMBS\[f\.key\] \|\| THUMBS\[f\.sc\]/.test(bl), 'each opens its visualizer at that preset, showing its still (or the visualizer\'s until it has one)');
  // making the stills
  const ts = fnSource('thumbStep'), ps = fnSource('presetThumbStep'), st = fnSource('presetStill');
  ok(ts.indexOf('layerThumbStep()') < ts.indexOf('presetThumbStep()') && ts.indexOf('presetThumbStep()') < ts.indexOf('thumbsWanted()'), 'stills are made while idle: layer rows, then preset buttons, then the visualizer list');
  ok(/bank && bank\.offsetParent && programState\(S\.scene\) === 'ready'/.test(ps) && /!PTHUMBS\[presetThumbKey\(S\.scene, j, e\)\]/.test(ps), 'only while the presets are on screen, one missing still at a time');
  ok(/favEntries\(favList\(\), ''\)\.find\(f => !PTHUMBS\[f\.key\] && programState\(f\.sc\) === 'ready'\)/.test(ps), 'favourites from other visualizers get stills once their shaders are ready');
  ok(/Object\.assign\(stateFromEntry\(e, i\), \{aspect: 1, mo: null\}\)/.test(st) && /PTHUMBS\[key\] = d;/.test(st), 'a still is the preset itself (square, no motion), cached for the session');
  const oe = fnSource('overviewEntries'), dov = fnSource('drawOverview');
  ok(/key: mo \? null : presetThumbKey\(sc, i, e\)/.test(oe) && /if\(t\.key && !PTHUMBS\[t\.key\]\)/.test(dov), 'Overview\'s preset tiles fill the cache for free, unless your motion is on (so the stills match)');
  ok(/\.bank \.pth\{[^}]*background:#0b0c0f center\/cover/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8')), 'the still is a small tile on the button');
}

section('control menu and MIDI badges');
{
  const src = fnSource('onMidi') + fnSource('parseMidi') + fnSource('forgetMidi') + fnSource('presetValueFor') + fnSource('midiSel') + fnSource('markMidi');
  const added = [], els = {};
  const mkEl = sel => els[sel] || (els[sel] = {sel, dataset: {}, cls: new Set(), classList: {add(c){ this._e.cls.add(c); added.push(sel); }, remove(c){ this._e.cls.delete(c); }}, removeAttribute(a){ if(a === 'data-midi') delete this.dataset.midi; }});
  const doc = {querySelector: sel => { const e = mkEl(sel); e.classList._e = e; return e; }, querySelectorAll: () => Object.values(els).filter(e => e.cls.has('midiOn')).map(e => { e.classList._e = e; return e; }), getElementById: () => null};
  const row = {dataset: {}, closest: () => row};
  const c = {console, document: doc, CSS: {escape: s => s}, SETTINGS: {midi: []}, saveSettings(){}, buildPanel(){}, buildPresetList(){}, clearLearnMark(){}, hints: [], learnHint(t){ c.hints.push(t); }, runTarget(){},
    LAYER_DEFAULTS: {opacity: 1, blend: 2}, sliderReg: [], S: {p: {petals: 8}, g: {loop: 12}, bg: {}, text: undefined}, LAYERS: [], ACTIVE: 0};
  c.targetObj = sc => sc === 'p' ? c.S.p : sc === 'g' ? c.S.g : null;
  vm.createContext(c);
  vm.runInContext(`const midiKey = (type, ch, n) => type + ':' + ch + ':' + n; const midiName = k => k; const ccWasOn = {}; let midiLearn = null, midiLast = '';
    const sameTarget = (a, b) => JSON.stringify(a) === JSON.stringify(b); const midiFor = (maps, tg) => maps.filter(x => sameTarget(x.target, tg));
    ${src};globalThis.C = {onMidi, forgetMidi, presetValueFor, midiSel, markMidi, sameTarget, midiFor, setLearn(v){ midiLearn = v; }, get learn(){ return midiLearn; }};`, c);
  const C = c.C, tgA = {t: 'slider', scope: 'p', id: 'petals', min: 3, max: 24, step: 1, label: 'Petals'}, tgB = {t: 'preset', i: 2, label: 'Preset 3'};
  // mappings for a control
  const maps = [{key: 'cc:0:1', target: tgA}, {key: 'note:0:36', target: tgB}, {key: 'cc:0:2', target: JSON.parse(JSON.stringify(tgA))}];
  ok(C.midiFor(maps, tgA).length === 2 && C.midiFor(maps, tgB).length === 1 && C.midiFor(maps, {t: 'preset', i: 3}).length === 0, 'a control\'s mappings are found by its target');
  const left = C.forgetMidi(maps, tgA);
  ok(left.length === 1 && left[0].key === 'note:0:36' && maps.length === 3, 'Forget MIDI drops every mapping of that control and only those');
  // reset to preset
  const ps = {p: {petals: 13}, g: {loop: 20}, bg: {c0: '#123'}, text: {size: .5}};
  ok(C.presetValueFor(tgA, ps) === 13 && C.presetValueFor({t: 'slider', scope: 'g', id: 'loop'}, ps) === 20 && C.presetValueFor({t: 'slider', scope: 'text', id: 'size'}, ps) === .5, 'Reset to preset uses the value in the preset as saved (form, global, text)');
  ok(C.presetValueFor({t: 'slider', scope: 'layer', id: 'opacity'}, ps) === 1 && C.presetValueFor(tgB, ps) === undefined && C.presetValueFor({t: 'click', sel: '#rnd'}, ps) === undefined && C.presetValueFor(null, ps) === undefined, 'layer settings go back to their defaults; buttons and presets have nothing to reset');
  // learning from the menu: one mapping, then back to normal (the Live section's learn mode stays on for the next)
  c.expEl = {hidden:true};
  C.setLearn({target: tgA, once: true}); C.onMidi([0xb0, 7, 64]);
  ok(C.learn === null && c.SETTINGS.midi.length === 1 && c.SETTINGS.midi[0].key === 'cc:0:7' && C.sameTarget(c.SETTINGS.midi[0].target, tgA), 'Learn MIDI from the menu maps the next knob or pad and ends learning');
  ok(c.hints.some(h => /^Learnt: cc:0:7 → Petals$/.test(h || '')), 'and says what it learnt');
  C.setLearn({target: tgB}); C.onMidi([0x90, 40, 90]);
  ok(C.learn && C.learn.target === null && c.SETTINGS.midi.length === 2, 'learning from the Live section keeps learn mode on for the next control');
  // badges
  ok(C.midiSel(tgB) === '#bank button[data-i="2"]' && C.midiSel({t: 'vis', id: 'flower'}) === '#presets li[data-sc="flower"]' && C.midiSel({t: 'click', sel: '#rnd'}) === '#rnd', 'presets, visualizers and buttons are found on the page');
  c.sliderReg.push({obj: c.S.p, id: 'petals', r: {closest: () => row}});
  ok(C.midiSel(tgA) === '.row[data-mid="p:petals"]' && row.dataset.mid === 'p:petals', 'a slider is found by its row (tagged with its scope and id)');
  ok(C.midiSel({t: 'slider', scope: 'g', id: 'loop'}) === null, 'a slider that isn\'t on the panel has no badge');
  c.SETTINGS.midi = [{key: 'cc:0:1', target: tgB}, {key: 'cc:0:9', target: tgB}, {key: 'cc:0:3', target: {t: 'click', sel: '#rnd'}}];
  C.markMidi();
  const b = els['#bank button[data-i="2"]'];
  ok(b.cls.has('midiOn') && b.dataset.midi === 'cc:0:1, cc:0:9' && els['#rnd'].cls.has('midiOn'), 'mapped controls get a MIDI badge naming their knobs and pads');
  c.SETTINGS.midi = [{key: 'cc:0:3', target: {t: 'click', sel: '#rnd'}}];
  C.markMidi();
  ok(!b.cls.has('midiOn') && b.dataset.midi === undefined && els['#rnd'].cls.has('midiOn'), 'a forgotten mapping loses its badge');
  // wiring: the menu, its triggers and the badges
  const live = script.slice(script.indexOf('/* Right-click a control (#75)'), script.indexOf('function buildLiveSection'));
  ok(/document\.addEventListener\('contextmenu', e=>\{\s*if\(e\.target\.closest\('#ctlMenu, \.liveSec, textarea, input\[type=text\], select'\)\) return;[^]*?const tg = targetOf\(e\.target\); if\(!tg\) return;\s*e\.preventDefault\(\);/.test(live), 'right-click on a control opens the menu (text fields and other places keep the browser\'s own)');
  ok(/if\(!x && !y\)\{ const r = e\.target\.getBoundingClientRect\(\); x = r\.left \+ 8; y = r\.bottom; \}/.test(live), 'from the keyboard (Shift+F10, the menu key) it opens under the control');
  ok(/e\.pointerType !== 'touch'/.test(live) && /}, 550\);/.test(live) && /> 8\) cancelPress\(\)/.test(live) && /if\(swallowClick\)\{ swallowClick = false;/.test(live), 'a long-press opens it on touch screens (moving cancels), and the lifting tap does nothing');
  ok(/data-a="learn"/.test(live) && /data-a="forget" \$\{mapped\.length \? '' : 'disabled'\}/.test(live) && /data-a="reset" \$\{canReset \? '' : 'disabled'\}/.test(live), 'Learn MIDI, Forget MIDI (only when mapped) and Reset to preset (only when changed)');
  ok(/if\(midiState !== 'on'\) await connectMidi\(\);/.test(live) && /midiLearn = \{target: tg, once: true\};/.test(live), 'Learn connects MIDI first if needed, then learns just this control');
  ok(/else if\(a === 'reset'\)\{ cancelMorph\(\); obj\[tg\.id\] = pv; keyDrag\(obj, tg\.id\); (?:if\([^;]*rackSave\(\); )?refreshSliders\(\); requestDraw\(\); saveHashSoon\(\); \}/.test(live), 'Reset sets the value, redraws and saves it');
  ok(/if\(e\.key === 'Escape'\)\{ e\.preventDefault\(\); closeCtlMenu\(\); return; \}/.test(live) && /r\.focus\(\)/.test(live) && /ArrowDown/.test(live), 'the menu works from the keyboard and returns focus to the control');
  ok(/markMidi\(\);[^\n]*\n\s*refreshKeys\(\);[^\n]*\n\}/.test(fnSource('buildPanel')) && /markMidi\(\);\n\}/.test(fnSource('buildPresetList')), 'badges are redrawn whenever the panel or the visualizer list is');
  ok(/#bank button\.midiOn::after/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'styles.css'), 'utf8')), 'the badge is styled');
}

section('reaction-diffusion');
{
  const c4 = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c4);
  vm.runInContext(script.slice(0, cut) + morphKind + ';globalThis.D = {SCENES, BANKS, PRESETS, MOTION_BANKS, tgtInfo, stateFromEntry, simCounts, simPlan, simGrid, simKey, SIM_LIB, SIM_MAINS};', c4);
  const D = c4.D, sc = D.SCENES.reactDiff, g = sc.glsl, gc = g.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true && sc.sim, 'a 2D simulation scene with an optional background');
  // what restarts the simulation, and what only changes how it looks
  const keys = sc.sim.keys, cpu = sc.sim.cpu, look = ['level', 'edge', 'emboss', 'colSpan', 'offset', 'flow'];
  ok(['feed', 'kill', 'diffRatio', 'feedSpread', 'killSpread', 'seedShape', 'seedSize', 'seedCount', 'grid', 'speed', 'warm', 'xfade'].every(k => keys.includes(k)), 'the chemistry, the seed, the grid and the step counts restart it');
  ok(look.every(k => !!P(k) && !keys.includes(k)) && sc.params.every(p => keys.includes(p[0]) || look.includes(p[0])), 'colour and shading controls change the picture without restarting it');
  ok(cpu.every(k => keys.includes(k) && !new RegExp('u_' + k + '\\b').test(gc)) && ['grid', 'speed', 'warm', 'xfade'].every(k => cpu.includes(k)), 'grid size and step counts are read by the page, not the shader');
  ok(keys.filter(k => !cpu.includes(k)).every(k => new RegExp('u_' + k + '\\b').test(gc)), 'every other simulation control is read by the shader');
  for (const id of ['seedShape', 'seedCount', 'grid', 'flow']) ok(P(id)[6] === 'int', `${id} is a whole number`);
  ok(/: dots · ring · stripes · speckle · square$/.test(P('seedShape')[1]), 'seed buttons: dots, ring, stripes, speckle or a square');
  // steps per loop
  const st = {scene: 'reactDiff', p: {speed: 150, xfade: .25, warm: 2500, grid: 256}, g: {loop: 12, seed: 3}};
  let c = D.simCounts(st);
  ok(c.K === 1800 && c.F === 450 && c.warm === 2500, 'steps per loop = loop × speed; the closing blend is its share of them; the head start as set');
  c = D.simCounts({p: {speed: 1, xfade: .9, warm: -5}, g: {loop: 1}});
  ok(c.K === 8 && c.F === 7 && c.warm === 0, 'at least 8 steps a loop, the blend shorter than the loop, no negative head start');
  ok(D.simCounts({p: {speed: 400, xfade: .01}, g: {loop: 600}}).K === 20000 && D.simCounts({p: {speed: 10, xfade: .01}, g: {loop: 1}}).F === 1, 'at most 20000 steps a loop; the blend at least one step');
  // the seamless loop: run A from S1 (= warm + F steps) and, in the last F steps, run B from S0 (= warm steps)
  {
    const K = 1800, F = 450, warm = 2500, shown = ph => { const p = D.simPlan(ph, K, F); return {A: warm + F + p.a, B: p.b < 0 ? null : warm + p.b, mix: p.mix, p}; };
    let good = true, prev = -1, mono = true;
    for (let i = 0; i < K; i++) {
      const s = shown((i + .5) / K);
      if (s.p.a !== i) good = false;
      if (i < K - F ? s.B !== null || s.mix !== 0 : s.B !== s.A - K) good = false;   // B is always exactly one loop behind A
      if (s.mix < prev) mono = false; if (i >= K - F) prev = s.mix;
    }
    ok(good, 'A steps once per frame of the loop; B, one loop behind it, runs only in the closing blend');
    ok(mono && shown((K - F + .5) / K).mix === 0 && shown((K - .5) / K).mix > .99, 'the blend rises smoothly from all A to (almost) all B');
    const end = shown((K - .5) / K), start = shown(0);
    ok(end.B + 1 === start.A && start.p.b === -1 && start.mix === 0, 'one step after the last frame, B reaches S1: exactly where A starts the next loop');
    ok(D.simPlan(1.25, K, F).a === D.simPlan(.25, K, F).a && D.simPlan(-.75, K, F).a === D.simPlan(.25, K, F).a && D.simPlan(.9999999, K, F).a === K - 1, 'phases wrap; never past the last step');
    const s1 = D.simPlan(1 - F / K / 2, K, F);
    ok(Math.abs(s1.mix - .5) < .01, 'halfway through the blend it shows half of each');
    const q = D.simPlan((K - F + 112.5) / K, K, F), x = 112 / F;
    ok(Math.abs(q.mix - x * x * (3 - 2 * x)) < 1e-9 && shown((K - .5) / K).mix > .9999, 'the blend eases in and out (no sudden start or stop of the change)');
  }
  // the grid and what restarts it
  ok(JSON.stringify(D.simGrid({p: {grid: 256}}, 1080, 1920)) === '[144,256]' && JSON.stringify(D.simGrid({p: {grid: 100}}, 1000, 500)) === '[200,100]' && JSON.stringify(D.simGrid({p: {grid: 2}}, 10, 1000)) === '[16,16]', 'grid: cells across the height, its width following the frame (never under 16)');
  const st2 = D.stateFromEntry(D.BANKS.reactDiff[0], 0), k0 = D.simKey(st2, 144, 256), alt = (f) => { const s = JSON.parse(JSON.stringify(st2)); f(s); return D.simKey(s, 144, 256); };
  ok(look.every(id => alt(s => { s.p[id] = +s.p[id] + .1; }) === k0) && alt(s => { s.pal = {mode: 1, stops: ['#000', '#fff']}; s.g.zoom = 2; }) === k0, 'changing colours, shading, palette or zoom keeps the simulation');
  ok(keys.every(id => alt(s => { s.p[id] = +s.p[id] + 1; }) !== k0) && alt(s => { s.g.seed = 99; }) !== k0 && alt(s => { s.g.loop = 7; }) !== k0 && D.simKey(st2, 145, 256) !== k0, 'changing a simulation control, the seed, the loop or the grid restarts it');
  // the shader: Gray-Scott with Karl Sims' nine-point Laplacian, wrapping round
  const lines = [
    /vec2 rdAt\(ivec2 c\)\{ ivec2 n = ivec2\(uSimSize\); return texelFetch\(uSimA, \(c % n \+ n\) % n, 0\)\.rg; \}/,
    /vec2 lap = -s \+ \.2\*\(rdAt\(c \+ ivec2\(1, 0\)\) \+ rdAt\(c - ivec2\(1, 0\)\) \+ rdAt\(c \+ ivec2\(0, 1\)\) \+ rdAt\(c - ivec2\(0, 1\)\)\)\s*\+ \.05\*\(rdAt\(c \+ ivec2\(1, 1\)\) \+ rdAt\(c \+ ivec2\(-1, 1\)\) \+ rdAt\(c \+ ivec2\(1, -1\)\) \+ rdAt\(c - ivec2\(1, 1\)\)\);/,
    /float f = u_feed \+ u_feedSpread\*\.025\*q\.x, k = u_kill \+ u_killSpread\*\.012\*q\.y;/,
    /float r = s\.x\*s\.y\*s\.y;/,
    /return vec4\(clamp\(s \+ vec2\(lap\.x - r \+ f\*\(1\. - s\.x\), u_diffRatio\*lap\.y \+ r - \(f \+ k\)\*s\.y\), 0\., 1\.\), 0\., 1\.\);/,
    /v = step\(1\. - r\*\.25, hash12\(floor\(vec2\(c\)\/4\.\)\*\.731 \+ 3\.1\)\);/,
    /return vec4\(1\. - \.5\*v, \.25\*v, 0\., 1\.\);/,
    /float rdV\(vec2 uv\)\{ return mix\(simTex\(uSimA, uv\)\.g, simTex\(uSimB, uv\)\.g, uSimMix\); \}/,
  ];
  lines.forEach((re, i) => ok(re.test(gc), `simulation line ${i + 1} is as the test models it`));
  ok(-1 + 4 * .2 + 4 * .05 === 0 || Math.abs(-1 + 4 * .2 + 4 * .05) < 1e-12, 'the Laplacian weights sum to zero');
  ok(!/texture\(uSim/.test(gc) && /texelFetch\(t, \(\(c \+ o\) % n \+ n\) % n, 0\)/.test(D.SIM_LIB) && /mix\(mix\(SIMAT\(ivec2\(0, 0\)\), SIMAT\(ivec2\(1, 0\)\), f\.x\), mix\(SIMAT\(ivec2\(0, 1\)\), SIMAT\(ivec2\(1, 1\)\), f\.x\), f\.y\)/.test(D.SIM_LIB), 'the state is read with filtering done in the shader (32-bit float state needn\'t be filterable), wrapping round');
  ok(/uSimInit > \.5 \? simSeed\(c\) : simStep\(c\)/.test(D.SIM_MAINS.cells), 'a pass either seeds or steps');
  // a CPU model of the step, on a small grid: a coral seed grows rather than dying out
  {
    const n = 48, A = new Float64Array(n * n).fill(1), B = new Float64Array(n * n);
    for (let y = 20; y < 28; y++) for (let x = 20; x < 28; x++) { A[y * n + x] = .5; B[y * n + x] = .25; }
    const at = (a, x, y) => a[((y + n) % n) * n + (x + n) % n];
    let a = A, b = B;
    for (let t = 0; t < 1500; t++) {
      const a2 = new Float64Array(n * n), b2 = new Float64Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const L = q => -at(q, x, y) + .2 * (at(q, x + 1, y) + at(q, x - 1, y) + at(q, x, y + 1) + at(q, x, y - 1)) + .05 * (at(q, x + 1, y + 1) + at(q, x - 1, y + 1) + at(q, x + 1, y - 1) + at(q, x - 1, y - 1));
        const u = at(a, x, y), v = at(b, x, y), r = u * v * v, f = .0545, k = .062;
        a2[y * n + x] = Math.min(1, Math.max(0, u + L(a) - r + f * (1 - u))); b2[y * n + x] = Math.min(1, Math.max(0, v + .5 * L(b) + r - (f + k) * v));
      }
      a = a2; b = b2;
    }
    const cover = b.filter(v => v > .2).length / (n * n);
    ok(cover > .1 && b.every(v => v >= 0 && v <= 1), `with the Coral growth rates the pattern spreads from its seed (covers ${(cover * 100).toFixed(0)}%)`);
  }
  // presets
  const bank = D.BANKS.reactDiff;
  ok(bank.length === 6 && bank[0].name === 'Coral growth' && bank.map(e => e.name).join() === 'Coral growth,Dividing cells,Maze,Fingerprint,Worms,Pattern map', 'six presets: coral, dividing cells, maze, fingerprint, worms, a map of patterns');
  ok(bank.every(e => Object.entries(e.p).every(([id, v]) => { const d = P(id); return d && v >= d[2] && v <= d[3]; })), 'every preset value is within its control\'s range');
  ok(bank[1].p.seedShape === 0 && bank[4].p.seedShape === 0 && bank[2].p.seedShape === 3 && bank[5].p.seedShape === 3, 'the fragile patterns start from dots; mazes and the map from speckle');
  ok(Math.abs(bank[5].p.feedSpread) > .3 && Math.abs(bank[5].p.killSpread) > .3, 'the pattern map varies feed and kill across the frame');
  // motion never targets what the simulation reads
  ok(D.MOTION_BANKS.reactDiff.length === 6 && D.MOTION_BANKS.reactDiff.every(s => s.mods.length && s.mods.every(m => !(m.tgt.startsWith('p.') && keys.includes(m.tgt.slice(2))))), 'six motion sets, none moving a simulation control');
  ok(D.tgtInfo('reactDiff', 'p.feed') === null && D.tgtInfo('reactDiff', 'p.kill') === null && D.tgtInfo('reactDiff', 'p.level') !== null, 'simulation controls aren\'t offered as motion targets (moving them would do nothing); shading ones are');
  // morphs switch the simulation's controls halfway
  {
    const mb = fnSource('morphBlendInto');
    ok(/const sim = SCENES\[to\.scene\]\.sim;/.test(mb) && /kind = sim && sim\.keys\.includes\(id\) \? 'switch' : morphKind\(def\)/.test(mb) && /kind = sim && id === 'loop' \? 'switch' : morphKind\(def\)/.test(mb), 'a morph switches simulation controls and the loop halfway instead of blending them (which would restart it every frame)');
    const c5 = {console, S: {p: {}, g: {}, pal: {}, bg: {}}, palSample: () => [0, 0, 0], rgb2hex: () => '#000000', mixHex: () => '#000000', GLOBAL: vm.runInContext('GLOBAL', c4), B: vm.runInContext('B', c4), I: vm.runInContext('I', c4), SCENES: D.SCENES};
    vm.createContext(c5);
    vm.runInContext(morphKind + mb, c5);
    const from = D.stateFromEntry(bank[0], 0), to = D.stateFromEntry(bank[2], 2);
    to.g.loop = 20; from.g.loop = 12;
    c5.from = from; c5.to = to; vm.runInContext('morphBlendInto(from, to, .3)', c5);
    const S5 = c5.S;
    ok(S5.p.feed === from.p.feed && S5.p.seedShape === from.p.seedShape && S5.g.loop === 12 && Math.abs(S5.p.level - (from.p.level + (to.p.level - from.p.level) * .3)) < 1e-9, 'before halfway: the first preset\'s simulation, the shading already blending');
    vm.runInContext('morphBlendInto(from, to, .7)', c5);
    ok(S5.p.feed === to.p.feed && S5.p.kill === to.p.kill && S5.g.loop === 20, 'after halfway: the second preset\'s simulation');
  }
  // wiring
  const prep = fnSource('simPrepare'), raw = fnSource('drawSceneRaw'), bs = fnSource('buildSource'), fbs = fnSource('simBuffer') + fnSource('simFormats'), ctxReset = fnSource('forgetGLResources');
  ok(/sc\.sim \? SIM_LIB : ''/.test(bs), 'simulation scenes get the state uniforms');
  ok(prep.includes('gl.getParameter(gl.FRAMEBUFFER_BINDING)') && prep.indexOf('gl.getParameter(gl.FRAMEBUFFER_BINDING)') < prep.indexOf('simFor(') && prep.includes('gl.bindFramebuffer(gl.FRAMEBUFFER, keepFB)'), 'save the layer target before allocating simulation buffers and restore it for the first frame');
  ok(raw.indexOf('simPrepare(st, ph)') > 0 && raw.indexOf('simPrepare(st, ph)') < raw.indexOf('gl.useProgram') && /TEXTURE6\); gl\.bindTexture\(gl\.TEXTURE_2D, sim\.a\)/.test(raw) && /TEXTURE7\); gl\.bindTexture\(gl\.TEXTURE_2D, sim\.b\)/.test(raw) && /f\('uSimMix', sim\.mix\)/.test(raw), 'the scene steps its simulation before drawing, then reads both runs and the blend');
  ok(/const exact = recording \|\| simExact, cost = simStepCost\(s\);/.test(prep) && /let budget = exact \? Infinity : Math\.min\(simBudget\(sc\)\*\(VIEW \? \.5 : 1\), Math\.floor\(simWork\/cost\)\);/.test(prep) && /if\(!exact\) simWork = Math\.max\(0, simWork - \(allowed - budget\)\*cost\);/.test(prep) && /startsThisFrame = 0; simWork = SIM_FRAME_WORK;/.test(fnSource('tick')) && /const simBudget = sc => sc\.sim\.agents \? 150 : 400;/.test(script) && /if\(!out\.ready\)\{ simWaiting = true; requestDraw\(\); \}/.test(prep) && /gl\.bindFramebuffer\(gl\.FRAMEBUFFER, keepFB\);/.test(prep), 'live, in Overview and for stills it catches up a few hundred steps a frame (and keeps drawing until it has); exports and PNGs are exact; the frame\'s target is restored');
  ok(/if\(s\.done === warm\) simSave\(s\.A, s\.snap\[0\]\);/.test(prep) && /if\(s\.done === warm \+ F\)\{ simSave\(s\.A, s\.snap\[1\]\);/.test(prep) && /if\(pl\.a < s\.a\)\{ simLoad\(s\.snap\[1\], s\.A\); s\.a = 0; \}/.test(prep) && /simLoad\(s\.snap\[0\], s\.B\); s\.b = 0;/.test(prep), 'it keeps S0 and S1 from the head start; A restarts from S1, B from S0');
  ok(/simAdvance\(s, Ps, s\.A, false, s\.done\)/.test(prep) && /simAdvance\(s, Ps, s\.A, false, warm \+ F \+ s\.a\)/.test(prep) && /simAdvance\(s, Ps, s\.B, false, warm \+ s\.b\)/.test(prep), 'each step is numbered from the seed, so B retraces the head start\'s last F steps exactly (random numbers follow the number)');
  ok(/run\.bufs\.forEach\(\(b, l\) => simCopy\(b\[run\.cur\], snap\[l\]\)\)/.test(script) && /run\.bufs\.forEach\(\(b, l\) => simCopy\(snap\[l\], b\[run\.cur\]\)\)/.test(script), 'snapshots keep every layer of the state');
  ok(/simFmt = \{state: f \? F32 : U8, blend: f && gl\.getExtension\('EXT_float_blend'\) \? F32 : f \? F16 : U8\};/.test(fbs) && /TEXTURE_MIN_FILTER, gl\.NEAREST/.test(fbs) && /checkFramebufferStatus\(gl\.FRAMEBUFFER\) === gl\.FRAMEBUFFER_COMPLETE/.test(fbs) && /F\[kind\] = ifmt === gl\.RGBA32F \? \[gl\.RGBA16F, gl\.HALF_FLOAT\] : \[gl\.RGBA8, gl\.UNSIGNED_BYTE\];/.test(fbs), 'state in 32-bit floats (16-bit stores round toward zero on many GPUs and kill the finer patterns); a blended trail in 32-bit only where float blending is allowed; falling back a format at a time');
  ok(/SIMS\.length = 0; simFmt = null; simVAO = null; for\(const k of Object\.keys\(simProgs\)\) delete simProgs\[k\];/.test(ctxReset), 'a lost GPU context forgets the simulations, their buffers\' format and programs');
  ok(/while\(SIMS\.length > SIM_MAX\) simFree\(SIMS\.pop\(\)\);/.test(fnSource('simFor')) && /const SIM_MAX = 8;/.test(script), 'at most eight simulations are kept (the six presets in Overview and the main view), the oldest freed');
}

section('slime mould');
{
  const c6 = {console, performance, localStorage: {getItem: () => null, setItem() {}}, document: {}, window: {}};
  vm.createContext(c6);
  vm.runInContext(script.slice(0, cut) + morphKind + ';globalThis.D = {SCENES, BANKS, MOTION_BANKS, tgtInfo, stateFromEntry, simAgentSide, simLayers, simStepCost, simBudget, SIM_FRAME_WORK, SIM_DEPOSIT_VS, SIM_MAINS, SIM_UNIFORMS, simPasses: typeof simPasses === "function" ? simPasses : null};', c6);
  const D = c6.D, sc = D.SCENES.slimeMould, gc = sc.glsl.replace(/\/\/.*$/gm, ''), P = id => sc.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.bg === true && sc.sim && sc.sim.agents === true, 'a 2D agent simulation with an optional background');
  // what restarts it
  const keys = sc.sim.keys, cpu = sc.sim.cpu, look = ['exposure', 'contrast', 'colorBy', 'colSpan', 'offset', 'flow'];
  ok(['sensorAngle', 'sensorDist', 'turnAngle', 'stepSize', 'wander', 'deposit', 'decay', 'diffuse', 'agents', 'seedShape', 'seedSize', 'grid', 'speed', 'warm', 'xfade'].every(k => keys.includes(k)) && sc.params.every(p => keys.includes(p[0]) || look.includes(p[0])), 'the agents\' behaviour, the trail, the start and the step counts restart it; colour and shading don\'t');
  ok(JSON.stringify(cpu) === JSON.stringify(['agents', 'grid', 'speed', 'warm', 'xfade']) && cpu.every(k => !new RegExp('u_' + k + '\\b').test(gc)) && keys.filter(k => !cpu.includes(k)).every(k => new RegExp('u_' + k + '\\b').test(gc)), 'how many agents, the grid and the step counts are read by the page; every other control by the shader');
  ok(/: everywhere · disc · ring · burst$/.test(P('seedShape')[1]) && /: density · orientation$/.test(P('colorBy')[1]) && P('agents')[6] === 'int', 'start buttons; colour by density or by the lines\' orientation; agents in whole thousands');
  // agents and buffers
  ok(D.simAgentSide({p: {agents: 150}}) === 388 && D.simAgentSide({p: {agents: 8}}) === 90 && D.simAgentSide({p: {agents: 1e9}}) === 1024 && D.simAgentSide({p: {agents: -5}}) === 32, 'agents fill a square texture: its side covers the count asked for (within 8…1024)');
  const st = D.stateFromEntry(D.BANKS.slimeMould[0], 0), L = D.simLayers(st, 270, 480), Lr = D.simLayers(D.stateFromEntry(D.BANKS.reactDiff[0], 0), 144, 256);
  ok(L.length === 2 && L[0].w === 388 && L[0].h === 388 && L[0].kind === 'state' && L[1].w === 270 && L[1].h === 480 && L[1].kind === 'blend', 'its state: the agents (full precision), then the trail on the grid (drawn into with blending)');
  ok(Lr.length === 1 && Lr[0].w === 144 && Lr[0].kind === 'state', 'reaction-diffusion\'s state is just its grid');
  ok(D.simStepCost({w: 270, h: 480, agents: true, layers: L}) === 270 * 480 + 2 * 388 * 388 && D.simStepCost({w: 144, h: 256, agents: false, layers: Lr}) === 144 * 256, 'a step costs its grid, plus a move and a deposit per agent');
  ok(D.simBudget(sc) === 150 && D.simBudget(D.SCENES.reactDiff) === 400 && D.SIM_FRAME_WORK >= 270 * 480 + 2 * 388 * 388, 'agent steps are three passes, so fewer a frame; one frame\'s shared work fits at least one step of the default');
  // the passes
  ok(/uSimInit > \.5 \? agentSeed\(c\) : agentStep\(c\)/.test(D.SIM_MAINS.agent) && /uSimInit > \.5 \? vec4\(0\.\) : trailStep\(c\)/.test(D.SIM_MAINS.trail) && /in vec2 vDir;\s*void main\(\)\{ fragColor = agentDeposit\(vDir\); \}/.test(D.SIM_MAINS.deposit), 'three passes: the agents seed or move, the trail starts empty or spreads, each agent deposits');
  ok(/ivec2\(gl_VertexID % n, gl_VertexID \/ n\)/.test(D.SIM_DEPOSIT_VS) && /gl_Position = vec4\(\(floor\(ag\.xy\) \+ \.5\)\/uSimSize\*2\. - 1\., 0\., 1\.\);/.test(D.SIM_DEPOSIT_VS) && /gl_PointSize = 1\.;/.test(D.SIM_DEPOSIT_VS) && /uniform highp sampler2D uSimA;/.test(D.SIM_DEPOSIT_VS), 'one point per agent, found by its vertex number, in the cell where it is');
  ok(D.SIM_UNIFORMS.includes('uSimAgents') && D.SIM_UNIFORMS.includes('uSimStep'), 'the passes know the agents\' texture size and the step number');
  const adv = fnSource('simAdvance');
  ok(/gl\.bindVertexArray\(simVAO \|\| \(simVAO = gl\.createVertexArray\(\)\)\);/.test(adv) && /gl\.enable\(gl\.BLEND\); gl\.blendEquation\(gl\.FUNC_ADD\); gl\.blendFunc\(gl\.ONE, gl\.ONE\);/.test(adv) && /gl\.drawArrays\(gl\.POINTS, 0, N\);/.test(adv) && /gl\.disable\(gl\.BLEND\); bindQuad\(\);/.test(adv), 'deposits add up (blending on just for them), drawn with an empty vertex array, then the quad\'s is restored');
  ok(adv.indexOf('Ps.agent') < adv.indexOf('Ps.trail') && adv.indexOf('Ps.trail') < adv.indexOf('Ps.deposit') && /simDraw\(Ps\.agent, ag\[o\], init \? null : ag\[c\]\.tex, init \? null : tr\[c\]\.tex, init, n\);/.test(adv), 'a step: agents move reading the last trail, then the trail spreads, then the moved agents deposit on it');
  // the shader lines
  const lines = [
    /float smRand\(ivec2 c, float salt\)\{ return hash12\(vec2\(c\) \+ 97\.3\*fract\(vec2\(\.7548776, \.5698403\)\*\(uSimStep \+ salt\)\)\); \}/,
    /float smSense\(vec2 pos, float a\)\{ return simTex\(uSimB, \(pos \+ u_sensorDist\*vec2\(cos\(a\), sin\(a\)\)\)\/uSimSize\)\.r; \}/,
    /float f = smSense\(pos, a\), l = smSense\(pos, a \+ u_sensorAngle\), r = smSense\(pos, a - u_sensorAngle\);/,
    /if\(f >= l && f >= r\)\{\}\s*else if\(f < l && f < r\) a \+= smRand\(c, 0\.\) < \.5 \? ta : -ta;\s*else a \+= l > r \? ta : -ta;/,
    /a \+= \(smRand\(c, \.5\) - \.5\)\*u_wander;\s*pos \+= u_stepSize\*vec2\(cos\(a\), sin\(a\)\);\s*return vec4\(mod\(pos, uSimSize\), mod\(a, TAU\), 1\.\);/,
    /return mix\(smAt\(c\), b\/9\., u_diffuse\)\*\(1\. - u_decay\);/,
    /vec4 agentDeposit\(vec2 d\)\{ return u_deposit\*vec4\(1\., d\.x\*d\.x - d\.y\*d\.y, 2\.\*d\.x\*d\.y, 0\.\); \}/,
    /float v = 1\. - exp\(-s\.r\*u_exposure\*\.02\), cover = pow\(v, u_contrast\);/,
    /float key = floor\(u_colorBy \+ \.5\) < \.5 \? v : atan\(s\.b, s\.g\)\/TAU \+ \.5;/,
  ];
  lines.forEach((re, i) => ok(re.test(gc), `slime line ${i + 1} is as the test models it`));
  // the turn rule and the orientation, modelled
  {
    const turn = (f, l, r, x, ta) => f >= l && f >= r ? 0 : f < l && f < r ? (x < .5 ? ta : -ta) : (l > r ? ta : -ta);
    ok(turn(3, 1, 2, .9, .5) === 0 && turn(0, 0, 0, .1, .5) === 0 && turn(1, 2, 0, .9, .5) === .5 && turn(1, 0, 2, .1, .5) === -.5 && turn(0, 1, 2, .1, .5) === .5 && turn(0, 1, 2, .9, .5) === -.5, 'straight on when ahead is strongest (or all empty), toward a stronger side, either way when both beat ahead');
    const dep = a => [Math.cos(a) ** 2 - Math.sin(a) ** 2, 2 * Math.cos(a) * Math.sin(a)];
    const d1 = dep(.3), d2 = dep(.3 + Math.PI), d3 = dep(.3 + Math.PI / 2);
    ok(Math.abs(d1[0] - d2[0]) < 1e-12 && Math.abs(d1[1] - d2[1]) < 1e-12 && Math.abs(d1[0] + d3[0]) < 1e-12, 'orientation as a doubled angle: walking a line either way adds the same; across it, the opposite');
  }
  const seed = gc.slice(gc.indexOf('vec4 agentSeed'), gc.indexOf('vec4 agentStep'));
  ok(/if\(sh < \.5\) pos = h\.xy\*uSimSize;/.test(seed) && /else if\(sh < 2\.5\)\{ pos = mid \+ R\*vec2\(cos\(t\), sin\(t\)\); a = t \+ PI; \}/.test(seed) && /else \{ pos = mid \+ \.15\*R\*sqrt\(h\.x\)\*vec2\(cos\(t\), sin\(t\)\); a = t; \}/.test(seed) && /hash33\(hash33\(vec3\(vec2\(c\)\*\.7071 \+ \.31, 17\.9\)\)\*413\.7 \+ 2\.3\)/.test(seed), 'starts: anywhere; a disc; a ring facing in; a burst facing out (each agent from a twice-hashed seed)');
  // presets and motion
  const bank = D.BANKS.slimeMould;
  ok(bank.length === 6 && bank.map(e => e.name).join() === 'Slime network,Cells,Rivers,Fine lace,Spreading disc,Orientation', 'six presets: network, cells, rivers, fine lace, a spreading disc, orientation colours');
  ok(bank.every(e => Object.entries(e.p).every(([id, v]) => { const d = P(id); return d && v >= d[2] && v <= d[3]; })), 'every preset value is within its control\'s range');
  ok(sc.params.every(p => bank[0].p[p[0]] === p[5]), 'the controls start where the Slime network preset has them');
  ok(bank[0].p.decay >= .2 && Math.abs(bank[0].p.sensorAngle - bank[0].p.turnAngle) < 1e-9 && bank[0].p.wander >= .2, 'the network: a quick fade, sensors and turns at the same angle, some wander (slow fades coarsen into a few highways)');
  ok(bank[4].p.seedShape === 1 && bank[4].p.warm <= 100 && bank[5].p.colorBy === 1, 'the spreading disc grows during the loop (a short head start); orientation colours by direction');
  ok(D.MOTION_BANKS.slimeMould.length === 6 && D.MOTION_BANKS.slimeMould.every(s => s.mods.length && s.mods.every(m => !(m.tgt.startsWith('p.') && keys.includes(m.tgt.slice(2))))), 'six motion sets, none moving a simulation control');
  ok(['sensorAngle', 'decay', 'agents'].every(k => D.tgtInfo('slimeMould', 'p.' + k) === null) && D.tgtInfo('slimeMould', 'p.exposure') !== null, 'simulation controls aren\'t offered as motion targets; shading ones are');
  // wiring: formats, background compile, stills that wait, exact PNGs
  const fm = fnSource('simFormats');
  ok(/blend: f && gl\.getExtension\('EXT_float_blend'\) \? F32 : f \? F16 : U8/.test(fm), 'a trail is 32-bit only where float blending is allowed, else 16-bit');
  ok(/sim: sc\.sim && !simProgs\[id\] \? simStart\(id\) : null/.test(fnSource('startProgram')) && /simCompiled\(P\.sim, pscExt\)/.test(fnSource('pollPrograms')) && /const simErr = P\.sim \? simFinish\(id, P\.sim\) : '';/.test(fnSource('finishProgram')), 'a simulation\'s passes compile in the background with its scene, which is ready only when they all are');
  ok(/return Object\.assign\(\{pass, vsrc, fsrc\}, beginProgram\(vsrc, fsrc\)\);/.test(fnSource('simStart')), 'passes start compiling through the shared helper');
  const rt = fnSource('renderThumb'), ps = fnSource('presetStill'), ov = fnSource('drawOverview');
  ok(/simWaiting = false;/.test(rt) && /if\(simWaiting\) return null;/.test(rt), 'a still isn\'t taken while a simulation is still catching up');
  ok(/stillStates\[key\] \|\| \(stillStates\[key\] = /.test(ps) && /if\(simWaiting\) return;\s*delete stillStates\[key\]; simDrop\(st\);/.test(ps), 'a preset still keeps its state between goes, and frees its simulation once taken');
  ok(/if\(simWaiting\) return true;/.test(fnSource('thumbStep')) && /if\(simWaiting\) return true;/.test(fnSource('layerThumbStep')), 'list and layer stills wait the same way');
  ok(/if\(!simWaiting\)\{/.test(ov), 'Overview takes no stills from a simulation still catching up');
  ok(/simExact = true;/.test(fnSource('savePNG')) && /finally \{ simExact = false; \}/.test(fnSource('savePNG')), 'a saved PNG steps its simulation all the way first');
  ok(/function simDrop\(st\)\{ const k = SIMS\.findIndex\(x => x\.st === st\); if\(k >= 0\)\{ simFree\(SIMS\[k\]\); SIMS\.splice\(k, 1\); \} \}/.test(script), 'dropping a simulation frees its buffers');
  ok(/const SIM_DEPOSIT_VS/.test(script) && /simFmt = null; simVAO = null;/.test(script), 'a lost context forgets the formats and the empty vertex array');
}

/* 75. stage (#198) */
section('stage');
{
  const mem = {};
  const mkStage = store => {
    const c = {console, performance, localStorage: {getItem: k => store[k] === undefined ? null : store[k], setItem(k, v){ store[k] = v; }}, document: {}, window: {}};
    vm.createContext(c);
    vm.runInContext(script.slice(0, cut) + morphKind +
      `;let histRestoring = false, morph = null, phase = 0, playing = false, recording = false, tlPlay = null;
      function cancelMorph(){ morph = null; } function buildPresetList(){} function buildPanel(){} function resize(){} function saveHash(){} function setPlaying(v){ playing = v; } function syncTextUI(){}
      function scenesReady(){ return true; } function scenesInUse(){ return []; } function stageShow(){}
      const canvas = {width: 0, height: 0}; function thumbData(){ return ''; }
      const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };\n` +
      looksCode +
      script.slice(script.indexOf('const STAGE_KEY'), script.indexOf('/* the on-screen hint')) +
      between('/* stage files */', '/* stills for slots') +
      `;globalThis.G = {ready(){stageReady=true;}, stageBoundary, STAGE, SETTINGS, sanitizeSlot, sanitizeSlots, stageAdd, stageUpdate, stageRename, stageDup, stageDel, stageMove, stageTransFor, stageFire, stageGo, stageNext, stageStep, stageOnLoop, stageKey, stageKeyName,
        stageImport, stageFileText, lookOfNow, layersFromLook, canMorph, stepLoopSec, stateFromEntry, motionFromSet, newLayer, BOTTOM, BANKS, xfSnapshot, startXfade, stepXfade, cancelXfade, STAGE_MAX, XF_DEPTH,
        set(st){ S = st; LAYERS = [newLayer(st, BOTTOM)]; ACTIVE = 0; }, setLayers2(a, b){ LAYERS = [newLayer(a, BOTTOM), newLayer(b, BOTTOM)]; ACTIVE = 1; S = LAYERS[1].st; },
        get S(){ return S; }, get LAYERS(){ return LAYERS; }, get morph(){ return morph; }, get xfade(){ return xfade; }, get at(){ return stageAt; }, get pending(){ return stagePending; }, set at(v){ stageAt = v; }, set playing(v){ playing = v; }};`, c);
    return c.G;
  };
  const G = mkStage(mem);
  const st = (id, i) => { const s = G.stateFromEntry(G.BANKS[id][i], i); s.mo = G.motionFromSet(id, 0, false); s.aspect = .5625; s.res = 1; return s; };
  const use = (id, i) => G.set(st(id, i));
  // capturing looks
  use('flower', 0); ok(G.stageAdd() && G.STAGE.slots.length === 1, 'Add current look makes a slot');
  const s0 = G.STAGE.slots[0];
  ok(/Flower/.test(s0.name) && s0.trans === 'fade' && s0.dur === 2 && s0.look.layers.length === 1 && s0.look.layers[0].st.scene === 'flower', 'a new slot is named after its look and crossfades in over 2 s');
  use('flower', 2); G.stageAdd(); use('petalVortex', 0); G.stageAdd();
  G.set(st('flower', 1)); G.setLayers2(st('flower', 1), st('petalVortex', 1)); G.stageAdd();
  ok(G.STAGE.slots.length === 4 && G.STAGE.slots[3].look.layers.length === 2 && /2 layers/.test(G.STAGE.slots[3].name), 'a slot holds every layer of the look');
  // persistence
  const stored = JSON.parse(mem[`gradientForms.stage.v1`] || '{}');
  ok(Array.isArray(stored.slots) && stored.slots.length === 4, 'slots are kept in this browser');
  const G2 = mkStage(Object.assign({}, mem));
  ok(G2.STAGE.slots.length === 4 && G2.STAGE.slots.map(s => s.name).join() === G.STAGE.slots.map(s => s.name).join(), 'and come back after a reload');
  // sanitizing: like favourites, looks whose visualizer is gone are dropped
  const good = JSON.parse(JSON.stringify(G.STAGE.slots[0])), gone = JSON.parse(JSON.stringify(good)); gone.look.layers[0].st.scene = 'noSuchVisualizer';
  ok(G.sanitizeSlot(gone) === null && G.sanitizeSlot(null) === null && G.sanitizeSlot({name: 'x'}) === null && G.sanitizeSlot({look: {layers: 'x'}}) === null, 'a slot with no visualizer this version has is skipped, and junk is ignored');
  const mixed = JSON.parse(JSON.stringify(G.STAGE.slots[3])); mixed.look.layers[0].st.scene = 'noSuchVisualizer'; mixed.look.active = 1;
  const mx = G.sanitizeSlot(mixed);
  ok(mx && mx.look.layers.length === 1 && mx.look.layers[0].st.scene === 'petalVortex' && mx.look.active === 0, 'a layer whose visualizer is gone is dropped, keeping the rest');
  const odd = G.sanitizeSlot(Object.assign({}, good, {name: '  ', trans: 'explode', dur: 999, still: 'javascript:alert(1)'}));
  ok(odd && /Flower/.test(odd.name) && odd.trans === 'fade' && odd.dur === 30 && odd.still === '', 'a blank name, unknown transition, long time and odd still are made safe');
  ok(G.sanitizeSlot(Object.assign({}, good, {dur: -1})).dur === 2 && G.sanitizeSlot(Object.assign({}, good, {dur: .01})).dur === .1 && G.sanitizeSlot(Object.assign({}, good, {name: 'x'.repeat(99)})).name.length === 60, 'times stay between 0.1 and 30 s, names at most 60 characters');
  ok(G.sanitizeSlots(Array(25).fill(good)).length === G.STAGE_MAX && G.STAGE_MAX === 20, 'at most 20 slots (two banks of 10)');
  // editing
  G.STAGE.slots[1].trans = 'morph'; G.STAGE.slots[1].dur = 4; G.STAGE.slots[1].name = 'Mine';
  use('flower', 3); G.stageUpdate(1);
  ok(G.STAGE.slots[1].look.layers[0].st.bank === 3 && G.STAGE.slots[1].name === 'Mine' && G.STAGE.slots[1].trans === 'morph' && G.STAGE.slots[1].dur === 4, 'Update takes the look now and keeps the name, transition and time');
  G.stageRename(1, '  Big bloom  '); ok(G.STAGE.slots[1].name === 'Big bloom', 'rename');
  G.stageRename(1, '   '); ok(/Flower/.test(G.STAGE.slots[1].name), 'an empty name goes back to the look\'s description');
  G.at = 2; G.stageDup(0);
  ok(G.STAGE.slots.length === 5 && / copy$/.test(G.STAGE.slots[1].name) && JSON.stringify(G.STAGE.slots[1].look) === JSON.stringify(G.STAGE.slots[0].look) && G.STAGE.slots[1].look !== G.STAGE.slots[0].look && G.at === 3, 'Duplicate puts a separate copy after the slot; the highlight stays on its slot');
  const names = () => G.STAGE.slots.map(s => s.name);
  const before = names(); G.at = 0; G.stageMove(0, 3);
  ok(names()[3] === before[0] && names()[0] === before[1] && G.at === 3, 'moving a slot keeps the highlight on it');
  G.at = 2; G.stageMove(0, 4); ok(G.at === 1, 'moving another slot past it shifts the highlight');
  ok(!G.stageMove(0, 9) && !G.stageMove(-1, 0), 'moves outside the list are ignored');
  G.at = 3; G.stageDel(1); ok(G.STAGE.slots.length === 4 && G.at === 2, 'Delete removes the slot; the highlight follows its slot');
  G.stageDel(2); ok(G.at === -1, 'deleting the highlighted slot clears the highlight');
  // a full stage
  const keep = G.STAGE.slots.slice();
  while(G.STAGE.slots.length < 20) G.STAGE.slots.push(JSON.parse(JSON.stringify(good)));
  ok(!G.stageAdd() && !G.stageDup(0) && G.STAGE.slots.length === 20, 'a full stage takes no more slots');
  G.STAGE.slots.length = 0; keep.forEach(s => G.STAGE.slots.push(s));
  // the transition choice
  const flA = {look: {active: 0, layers: [{st: st('flower', 0)}]}}, flB = Object.assign({}, good, {look: {active: 0, layers: [{st: st('flower', 2)}]}});
  const pv = {look: {active: 0, layers: [{st: st('petalVortex', 0)}]}}, two = {look: {active: 1, layers: [{st: st('flower', 1)}, {st: st('petalVortex', 1)}]}};
  ok(G.stageTransFor(Object.assign({}, flB, {trans: 'morph'}), flA.look) === 'morph', 'a morph slot morphs from the same single visualizer');
  ok(G.stageTransFor(Object.assign({}, flB, {trans: 'morph'}), pv.look) === 'fade' && G.stageTransFor(Object.assign({}, flB, {trans: 'morph'}), two.look) === 'fade', 'from another visualizer or a layered look, it crossfades instead');
  ok(G.stageTransFor(Object.assign({}, flB, {trans: 'cut'}), flA.look) === 'cut' && G.stageTransFor(Object.assign({}, flB, {trans: 'iris'}), flA.look) === 'iris' && G.stageTransFor(Object.assign({}, flB, {trans: '??'}), flA.look) === 'fade', 'cuts cut, transitions use their own kind');
  // firing
  G.STAGE.slots.length = 0;
  [['flower', 0, 'fade', 1.5], ['flower', 2, 'morph', 3], ['petalVortex', 0, 'wipe', 2], ['flower', 4, 'cut', 2], ['petalVortex', 1, 'dip', 1]].forEach(([id, i, tr, d]) => { use(id, i); G.stageAdd(); Object.assign(G.STAGE.slots[G.STAGE.slots.length - 1], {trans: tr, dur: d}); });
  use('flower', 1); G.cancelXfade();
  G.stageGo(1);
  ok(G.morph && G.morph.to.bank === 2 && Math.abs(G.morph.dur - 3000) < 1e-9 && G.at === 1 && G.xfade === null, 'firing a morph slot from the same visualizer morphs over its own time');
  G.stageGo(2);
  ok(G.S.scene === 'petalVortex' && G.xfade && G.xfade.kind === 'wipe' && G.xfade.from.s.scene === 'flower' && Math.abs(G.xfade.dur - 2000) < 1e-9 && G.morph === null, 'firing a slot of another visualizer runs its transition over its time');
  const first = G.xfade;
  G.stageGo(0);
  ok(G.xfade && G.xfade.kind === 'fade' && G.xfade.from.prev === first && G.S.scene === 'flower', 'firing during a transition starts from the blend on screen (the running one nests)');
  G.stageGo(4); G.stageGo(2); G.stageGo(4);
  let depth = 0; for(let x = G.xfade; x; x = x.from.prev) depth++;
  ok(depth === G.XF_DEPTH && G.XF_DEPTH === 3, `transitions nest at most ${G.XF_DEPTH} deep`);
  const t0 = G.xfade.t0, inner = G.xfade.from.prev;
  inner.t0 = t0 - inner.dur - 1; G.stepXfade(t0 + 1);
  ok(G.xfade && G.xfade.from.prev === null, 'a nested transition that finishes leaves its look, and the outer one carries on');
  G.stageGo(3); ok(G.xfade === null && G.S.bank === 4, 'a cut slot cuts, ending any transition');
  use('flower', 1); G.stageGo(0); const fx = G.xfade; G.stageGo(1);
  ok(G.morph && G.xfade === fx, 'a morph fired during a transition morphs the incoming look while the transition carries on');
  // Wait for the loop to end
  ok(G.stageBoundary(1050,1000,120,1)===1500 && G.stageBoundary(1500,1000,120,1)===2000, 'beat cues target the next beat relative to the downbeat');
  ok(G.stageBoundary(2999,1000,120,4)===3000 && G.stageBoundary(3000,1000,120,4)===5000, 'bar cues target the next four-beat boundary');
  ok(Math.abs(G.stageBoundary(200,0,140,1)-60000/140)<1e-8, 'fractional beat durations retain precision');
  G.cancelXfade(); G.SETTINGS.stageQuant = 1; G.playing = true; use('flower', 1);
  G.stageFire(2);
  ok(G.pending === 2 && G.S.scene === 'flower', 'with Wait for the loop on, a slot waits while playing');
  G.stageOnLoop();
  ok(G.pending===2, 'a loop cue waits if its shaders are still loading');
  G.ready();
  G.stageOnLoop(); ok(G.pending === -1 && G.S.scene === 'petalVortex', 'and goes when the loop wraps');
  G.playing = false; G.stageFire(3); ok(G.pending === -1 && G.S.bank === 4, 'paused, it goes at once');
  G.SETTINGS.stageQuant = 0; G.playing = true; G.stageFire(0); ok(G.pending === -1 && G.at === 0, 'with it off, at once');
  ok(!G.stageFire(9) && G.at === 0, 'an empty slot does nothing');
  // keys
  const kk = (code, key, shiftKey) => G.stageKey({code, key, shiftKey: !!shiftKey});
  ok(kk('Digit1', '1').fire === 0 && kk('Digit9', '9').fire === 8 && kk('Digit0', '0').fire === 9, 'stage mode: 1–9 and 0 fire slots 1–10');
  ok(kk('Digit1', '!', true).fire === 10 && kk('Digit0', ')', true).fire === 19 && kk('Digit3', '£', true).fire === 12, 'Shift+1–0 fire slots 11–20, whatever the keyboard layout prints');
  ok(kk('Numpad5', '5').fire === 4, 'the number pad works too');
  ok(kk('BracketRight', ']').step === 1 && kk('BracketLeft', '[').step === -1 && kk('ArrowRight', 'ArrowRight').step === 1 && kk('ArrowLeft', 'ArrowLeft').step === -1, '[ ] and ← → step through the slots');
  ok(['KeyR', 'KeyM', 'KeyT', 'Space', 'KeyL'].every(c => kk(c, c.slice(-1).toLowerCase()) === null), 'every other key keeps its meaning in stage mode');
  ok(G.stageKeyName(0) === '1' && G.stageKeyName(9) === '0' && G.stageKeyName(10) === '⇧1' && G.stageKeyName(19) === '⇧0' && G.stageKeyName(20) === '', 'slot labels show their keys');
  G.at = -1; ok(G.stageNext(1) === 0 && G.stageNext(-1) === 4, 'stepping with nothing fired starts at the first (or last) slot');
  G.at = 4; ok(G.stageNext(1) === 0 && G.stageNext(-1) === 3, 'and wraps around');
  const kd = script.slice(script.indexOf("window.addEventListener('keydown'"));
  const iG = kd.indexOf("if(e.key === 'g' || e.key === 'G'){ setStageMode(!stageMode); return; }"), iS = kd.indexOf('if(stageMode && '), iB = kd.indexOf("loadBank(e.key === '0'"), iM = kd.indexOf('loadMotion(d === 0'), iA = kd.indexOf("e.key==='ArrowRight' || e.key==='ArrowLeft'");
  ok(iG > 0 && iS > iG && iS < iB && iS < iM && iS < iA, 'G toggles stage mode; in stage mode slots are checked before presets, motion sets and visualizers');
  ok(/stageMode && !\(e\.key\.startsWith\('Arrow'\) && document\.activeElement\.type === 'range'\)/.test(kd) && /const a = stageKey\(e\);\s*if\(a\)\{ e\.preventDefault\(\); if\('fire' in a\) stageFire\(a\.fire\); else stageStep\(a\.step\); return; \}/.test(kd), 'only the stage keys are taken (and a focused slider keeps its arrows); out of stage mode nothing changes');
  ok(kd.indexOf("/INPUT|SELECT|TEXTAREA/") < iG, 'typing in a field (a slot name) never fires slots');
  ok(/K\('G'\), 'Stage mode on \/ off/.test(script) && /fire slot 11–20/.test(script), 'the shortcuts list has the stage keys');
  G.STAGE.slots[1].trans = 'morph';
  // files
  const file = JSON.parse(G.stageFileText());
  ok(file.app === 'gradient-forms' && file.kind === 'stage' && file.v === 1 && file.slots.length === 5, 'a stage file holds every slot');
  const n0 = G.STAGE.slots.length, extra = JSON.parse(JSON.stringify(file.slots[0])); extra.look.layers[0].st.bank = 7;
  const msg = G.stageImport({kind: 'stage', slots: file.slots.concat([extra, gone])});
  ok(G.STAGE.slots.length === n0 + 1 && /Added 1 stage slot, skipped 5 you already had/.test(msg), `loading a file adds new looks and skips ones you have (${msg})`);
  while(G.STAGE.slots.length < 20) G.STAGE.slots.push(JSON.parse(JSON.stringify(good)));
  const e2 = JSON.parse(JSON.stringify(extra)); e2.look.layers[0].st.bank = 6;
  ok(/did not fit/.test(G.stageImport({slots: [e2]})) && G.STAGE.slots.length === 20, 'and says when the stage is full');
  ok(/if\(!o \|\| o\.kind !== 'stage'\){ msg\('That is not a stage file\.'\); return; }/.test(fnSource('buildStageSection')), 'Load stage file only takes stage files');
  // wiring
  ok(/if\(phase < prev\)\ stageOnLoop\(\);/.test(fnSource('tick')), 'a slot waiting for the loop goes when it wraps');
  {
    const ui = script.slice(script.indexOf('function buildPanel(){'), script.indexOf('/* library file: your presets'));
    const edits = ui.split('\n').filter(l => /=>\{.*S\.(pal|bg)(\.\w+)?(\[\w+\])*(=|\.(push|pop|reverse)\()/.test(l));
    ok(edits.length >= 6 && edits.every(l => /cancelMorph\(\)|own\(\);|redo\(/.test(l)) && /const own = \(\)=>\{ cancelMorph\(\);/.test(ui) && /const redo = change => \(\)=>\{ own\(\);/.test(ui), 'editing the palette or background stops a running morph, which would undo the edit');
  }
  ok(/stageThumbStep\(\)/.test(fnSource('thumbStep')) && /renderThumb\(st\)/.test(fnSource('stageThumbStep')), 'slots without a still (from a file or the timeline) get one drawn while idle');
  ok(/thumbData\(canvas, 0, 0, canvas\.width, canvas\.height\)/.test(fnSource('stageStill')), 'Add and Update keep a still of the picture on screen');
  ok(/body\.live #stgHint\{display:none\}/.test(html.replace(/#stgHint\[hidden\],/, '')) && /document\.getElementById\('stage'\)\.appendChild\(stageHint\)/.test(script), 'the stage-mode hint is a page element over the picture (never in exports or the output window), hidden in clean output');
  ok(/esc\(cur\.name\)/.test(fnSource('stageShow')) && /value="\$\{esc\(s\.name\)\}"/.test(fnSource('buildStageSection')) && /aria-label="Fire slot \$\{i \+ 1\}: \$\{esc\(s\.name\)\}"/.test(fnSource('buildStageSection')), 'slot names are escaped everywhere they are shown');
  ok(/buildStageSection\(\);/.test(fnSource('buildPanel')) && /'Stage': 'live'/.test(script) && fnSource('buildPanel').indexOf('buildStageSection()') < fnSource('buildPanel').lastIndexOf('buildLiveSection()'), 'the Stage section is built with the panel, at the top of the Live tab');
  ok(/class="stgFire" draggable="true"/.test(fnSource('buildStageSection')) && /stageMove\(from, i\)/.test(fnSource('buildStageSection')), 'drag a slot\'s still to reorder');
  ok(/xf\.from\.prev/.test(fnSource('xfLevel')) && /xfLevel\(xf\.from\.prev, xf\.from, set\[0\]\.fb, d \+ 1/.test(fnSource('xfLevel')), 'a nested transition is drawn as the outgoing picture of the one after it');
  // MIDI: a pad fires a slot
  const mc = {console, document: {querySelector: () => null}, CSS: {escape: s => s}, fired: [], stageFire(i){ mc.fired.push(i); }, loadBank(){}, selectVisualizer(){}, SCENES: {}, applySlider(){}, cancelMorph(){}, refreshSliders(){}, requestDraw(){}, saveHashSoon(){}, sliderReg: []};
  vm.createContext(mc);
  vm.runInContext(fnSource('midiSel') + fnSource('runTarget') + ';globalThis.M = {midiSel, runTarget};', mc);
  ok(mc.M.midiSel({t: 'stage', i: 3, label: 'Stage slot 4'}) === '.stgSlot[data-i="3"] .stgFire', 'a slot\'s MIDI badge sits on its still');
  mc.M.runTarget({t: 'stage', i: 3}, {press: true, key: 'note:0:36'}); mc.M.runTarget({t: 'stage', i: 5}, {press: false, key: 'note:0:36', on: false});
  ok(mc.fired.join() === '3', 'a pad hit fires its slot (a release does nothing)');
  ok(/const slot = el\.closest\('\.stgSlot \.stgFire'\);\s*if\(slot\)\{ const i = \+slot\.closest\('\.stgSlot'\)\.dataset\.i; return \{t: 'stage', i, label: `Stage slot \$\{i \+ 1\}`\}; \}/.test(fnSource('targetOf')), 'right-clicking a slot\'s still offers Learn MIDI for that slot (labelled by number, so renaming keeps the mapping)');
}

section('tempo');
{
  const src = script.slice(script.indexOf('const TEMPO_MIN'), script.indexOf('/* what the controls show'));
  const c = {console, SETTINGS: {}, recording: false, tlPlay: null, morph: null, stageReplay: null, phase: 0, midiAccess: null, saves: 0, els: {bars: {value: '4'}}};
  c.document = {getElementById: id => c.els[id]}; c.performance = performance; c.expEl = {hidden: true}; c.LAYERS = [{st: {g: {loop: 12}}}];
  c.LOOP_DEF = ['loop', '', 2, 60]; c.refreshSliders = c.requestDraw = () => {}; c.saveHashSoon = () => { c.saves++; }; c.onMidi = d => { c.other = d; };
  vm.createContext(c);
  vm.runInContext(`let stagePending = -1, stageOrigin = 0, stageDue = 0, stageBeat = null;` + fnSource('stageBpm') + fnSource('stageBoundary') + fnSource('stageSchedule') + fnSource('stageRetime') + src + fnSource('tempoRound') + `TEMPO.shown = 120;
    globalThis.T = {TEMPO, CLOCK, tapFit, tempoSet, tempoTap, tempoDownbeat, tempoBeats, tempoArriving, clockMessage, clockReset, midiMessage, tempoFollowed, tempoRate, stageSchedule,
      get due(){ return stageDue; }, get origin(){ return stageOrigin; }, set pending(v){ stagePending = v; }};`, c);
  const T = c.T, near = (a, b, d) => Math.abs(a - b) <= d;
  // a repeatable random number in -1..1
  let seed = 7; const rnd = () => { seed = (seed*16807) % 2147483647; return seed/1073741823.5 - 1; };
  const frac = x => x - Math.round(x), taps = (bpm, n, off = () => 0, t0 = 5000) => Array.from({length: n}, (_, i) => t0 + i*60000/bpm + off(i));
  // tapping
  for(const bpm of [62, 90, 127.4, 174, 290]) ok(near(T.tapFit(taps(bpm, 8)).bpm, bpm, .01), `eight steady taps at ${bpm} BPM give it back`);
  ok(near(T.tapFit(taps(128, 8, () => rnd()*12)).bpm, 128, 1), 'and within 1 BPM when each is up to 12 ms off');
  ok(near(T.tapFit(taps(120, 8, i => i === 4 ? 180 : 0)).bpm, 120, .01), 'one tap far off the beat is left out');
  ok(near(T.tapFit(taps(120, 9).filter((_, i) => i !== 3)).bpm, 120, .01), 'a missed tap counts as two beats');
  ok(T.tapFit(taps(120, 2)) === null && T.tapFit(taps(400, 8)) === null, 'two taps are too few, and a tempo over 300 is refused');
  taps(100, 8, undefined, 10000).forEach(T.tempoTap);
  ok(near(T.TEMPO.bpm, 100, .01) && T.TEMPO.source === 'tap' && near(frac(T.tempoBeats(10000)), 0, 1e-6), 'tapping sets the tempo, and beats fall on the taps');
  T.tempoTap(14300); ok(T.TEMPO.taps.length === 8, 'a bounce is ignored');
  T.tempoTap(17000); ok(T.TEMPO.taps.length === 1 && near(T.TEMPO.bpm, 100, .01), 'after two seconds the count starts again, keeping the tempo until there are enough taps');
  // downbeat and typed changes
  T.tempoDownbeat(20100); ok(T.origin === 20100 && near(T.TEMPO.bpm, 100, .01), 'Downbeat marks beat one and keeps the tempo');
  c.SETTINGS.stageQuant = 3; T.pending = 0; T.stageSchedule(20200);
  ok(near(T.due, 20100 + 2400, 1e-6), 'a cue waits for the next bar');
  T.tempoSet(120, 'typed', 20700); ok(near(T.tempoBeats(20700), 1, 1e-6) && near(T.due, 20700 + 1500, 1e-6), 'a new tempo carries the beat on, and the waiting cue stays on beat four');
  ok(!T.tempoSet(20, 'typed', 1) && !T.tempoSet(301, 'typed', 1) && T.TEMPO.bpm === 120, 'tempos outside 30–300 are refused');
  T.pending = -1;
  // a jittery 128 BPM clock for ten minutes: every bar cue lands on the true bar
  const per = 60000/128/24, t0 = 100000, clock = (from, n, p, start = 0, j = 4) => { for(let i = 0; i < n; i++) T.clockMessage([0xf8], from + (start + i)*p + rnd()*j); };
  T.clockReset(); T.clockMessage([0xfa], t0 - 5);
  let worst = 0, off = 0, seen = 0;
  for(let i = 0; i < 24*128*10; i++){
    T.clockMessage([0xf8], t0 + i*per + rnd()*4);
    if(i < 48) continue;
    off = Math.max(off, Math.abs(T.TEMPO.bpm - 128));
    if(i % 96 === 50){ T.pending = 0; T.stageSchedule(t0 + i*per); }
    if(i % 96 === 94){ const bar = (T.due - t0)/(per*96); worst = Math.max(worst, Math.abs(frac(bar))*per*96); seen++; T.pending = -1; }
  }
  ok(seen > 300 && worst < 4, `ten minutes of a 128 BPM clock with ±4 ms jitter: ${seen} bar cues, all within ${worst.toFixed(1)} ms of the bar`);
  ok(off < .6 && T.TEMPO.source === 'midi', `the tempo stays within ${off.toFixed(2)} BPM of 128`);
  // drop out, then come back part-way
  const end = t0 + 24*128*10*per;
  ok(T.tempoArriving(end + 100) && !T.tempoArriving(end + 700), 'the clock is shown as stopped half a second after the last message');
  const held = T.TEMPO.bpm, b0 = T.tempoBeats(end); ok(near(held, 128, .3) && near(T.tempoBeats(end + 60000) - b0, 128, .3), 'without a clock the last tempo carries on');
  let last = T.tempoBeats(end + 5000), jump = 0; for(let i = 0; i < 480; i++){ const t = end + 5000 + 7 + i*per; T.clockMessage([0xf8], t); const b = T.tempoBeats(t); if(i) jump = Math.max(jump, Math.abs(b - last - 1/24)); last = b; }
  ok(jump < .01, 'a clock that comes back is joined without a jump in the beat');
  // a new tempo, late messages, start / stop / continue / song position
  const p2 = 60000/96/24; let at = end + 5007 + 480*per; clock(at, 480, p2, 0, 2); ok(near(T.TEMPO.bpm, 96, .5), 'a jump in tempo is followed'); at += 480*p2;
  const late = [0, 0, 0, 90, 70, 45, 20, 0]; let swing = 0; late.forEach((d, i) => { T.clockMessage([0xf8], at + i*p2 + d); swing = Math.max(swing, Math.abs(T.TEMPO.bpm - 96)); }); ok(swing < 2, 'a few late messages barely move it'); at += 8*p2;
  clock(at, 240, p2, 0, 0); at += 240*p2;
  T.clockMessage([0xfc], at); clock(at, 30, p2, 0, 0); at += 30*p2;
  T.clockMessage([0xf2, 4, 0], at); T.clockMessage([0xfb], at); clock(at, 1, p2, 0, 0);
  ok(near(T.tempoBeats(at), 1, .02), 'Continue picks up at the song position: four sixteenths in is beat two');
  T.clockMessage([0xfa], at + p2/2); clock(at + p2, 1, p2, 0, 0); ok(near(T.tempoBeats(at + p2), 0, .02), 'Start is beat one at once');
  clock(at + 2*p2, 40, p2, 0, 0); T.tempoDownbeat(at + 30*p2 + 3); clock(at + 42*p2, 24, p2, 0, 0); ok(near(frac(T.tempoBeats(at + 30*p2)/4), 0, .01), 'Downbeat moves the bar, on the nearest clock tick');
  T.tempoTap(at + 66*p2); ok(T.TEMPO.source === 'midi' && /MIDI clock/.test(T.TEMPO.note), 'tapping leaves a running clock alone, and says so');
  // which input
  const a = {id: '1', name: 'Mixer'}, b = {id: '2', name: 'Pads'}; c.midiAccess = {inputs: new Map([['1', a], ['2', b]])}; T.clockReset();
  c.SETTINGS.clockIn = {id: 'old', name: 'Mixer'}; T.midiMessage(b, {data: [0xf8], timeStamp: 5}); T.midiMessage(a, {data: [0xf8], timeStamp: 6});
  ok(T.CLOCK.n === 1 && !c.other, 'only the chosen input sets the clock (found by name if its id changed), and clock messages never reach MIDI learn');
  T.midiMessage(b, {data: [0x90, 1, 1]}); ok(c.other, 'notes and knobs still do');
  c.SETTINGS.clockIn = null; T.midiMessage(a, {data: [0xf8], timeStamp: 7}); ok(T.CLOCK.n === 1, 'with Clock from off, a clock is ignored');
  // loops follow only when asked
  T.tempoSet(120, 'typed', 0); ok(c.LAYERS[0].st.g.loop === 12 && T.tempoRate(0) === 1, 'loops keep their own length unless asked');
  c.SETTINGS.loopFollow = true; T.tempoFollowed(true); ok(c.LAYERS[0].st.g.loop === 8 && c.saves === 1, 'four bars at 120 BPM is an eight-second loop');
  T.tempoSet(300, 'typed', 0); c.els.bars.value = '1'; T.tempoFollowed(true); ok(c.LAYERS[0].st.g.loop >= 2, 'a loop never goes below the shortest allowed'); c.els.bars.value = '4';
  T.tempoSet(120, 'typed', 0); T.tempoDownbeat(0); c.phase = .1; let slow = 0; for(let t = 0; t < 30000; t += 16){ const r = T.tempoRate(t); slow = Math.max(slow, Math.abs(r - 1)); c.phase = (c.phase + .016*r/8) % 1; }
  ok(slow <= .1 + 1e-9 && near(frac((c.phase*16 - T.tempoBeats(30000))/4), 0, .01), 'the loop\'s bars drift onto the beat, a tenth faster or slower at most');
  c.stageReplay = {}; ok(T.tempoRate(100) === 1, 'a replayed take keeps its own timing'); c.stageReplay = null;
  c.tlPlay = {}; ok(T.tempoRate(100) === 1, 'a timeline keeps its own timing');
  const kd = script.slice(script.indexOf("window.addEventListener('keydown'"));
  ok(/e\.key === 'p' \|\| e\.key === 'P'\)\{ if\(!e\.repeat\)/.test(kd) && /K\('P'\), 'Tap the tempo/.test(script), 'P taps, and the shortcuts list says so');
}

{
  section('upper-layer loop length');
  // in a layered look only the bottom layer's loop counts, so an upper layer's Loop length row sets that one
  const up = script.match(/const upperLayer = \(\) => [^\n]*\n/)[0];
  const lc = {console, LAYERS: [], ACTIVE: 0, S: null, saveHashSoon(){}, sliderRow: (def, obj, cb) => ({def, obj, cb})};
  lc.layered = () => lc.LAYERS.length > 1;
  vm.createContext(lc);
  vm.runInContext(up + fnSource('loopRow') + fnSource('loopNote') + ';globalThis.U = {upperLayer, loopRow, loopNote};', lc);
  const def = ['loop','Loop length (s)',2,60,.5,14,null,'all'];
  const mk = (loop, rate) => ({rate, st: {g: {loop}}});
  const set = (layers, a) => { lc.LAYERS = layers; lc.ACTIVE = a; lc.S = layers[a].st; };
  set([mk(12, 1)], 0);
  let row = lc.U.loopRow(def);
  ok(row.obj === lc.S.g && row.def === def && !lc.U.upperLayer(), 'a single-layer look keeps its own Loop length row');
  lc.ACTIVE = 1; ok(!lc.U.upperLayer() && lc.U.loopRow(def).obj === lc.S.g, 'even with a stale layer index left over from a removed layer');
  const two = [mk(12, 1), mk(30, 3)];
  set(two, 0); row = lc.U.loopRow(def);
  ok(row.obj === two[0].st.g && row.def[1] === 'Loop length (s)', 'the bottom layer edits its own loop, which is the main loop');
  set(two, 1); row = lc.U.loopRow(def);
  ok(lc.U.upperLayer() && row.obj === two[0].st.g && row.obj !== two[1].st.g, 'an upper layer\'s row edits the bottom layer\'s loop, not its own unused one');
  ok(row.def[0] === 'loop' && row.def[1] === 'Main loop (s)' && row.def.slice(2).join() === def.slice(2).join() && row.cb === lc.saveHashSoon, 'labelled Main loop, with the same range, step and default, and saved with the look');
  ok(/plays 3 times per main loop/.test(lc.U.loopNote()) && /Layer 1's loop, shared by every layer/.test(lc.U.loopNote()), `the note says how often this layer plays per main loop (${lc.U.loopNote()})`);
  two[1].rate = 1; ok(/plays once per main loop/.test(lc.U.loopNote()), 'once, at one loop per main loop');
  two[1].rate = undefined; ok(/plays once per main loop/.test(lc.U.loopNote()), 'and once when the layer has no rate yet');
  // both kinds of panel use it
  const bp = fnSource('buildPanel');
  ok((bp.match(/d\[0\] === 'loop' \? loopRow\(d\) : sliderRow\(d, S\.g, saveHashSoon\)/g) || []).length === 2, 'visualizer and effect panels both build Loop length with loopRow');
  ok(/\(upperLayer\(\) \? loopNote\(\) \+ ' ' : ''\) \+ 'Every motion/.test(bp) && /\$\{upperLayer\(\) \? loopNote\(\) :/.test(bp), 'and both explain the main loop on an upper layer');
  ok(!/only paces its own motion/.test(bp), 'the effect note no longer claims its own loop paces it');
}

section('timeline');
{
  const mem = {};
  const mkTl = store => {
    const c = {console, performance, localStorage: {getItem: k => store[k] === undefined ? null : store[k], setItem(k, v){ store[k] = v; }}, document: {}, window: {}, panels: 0, renders: 0, draws: 0};
    vm.createContext(c);
    vm.runInContext(script.slice(0, cut) + morphKind +
      `;let histRestoring = false, morph = null, phase = 0, playing = false, recording = false;
      function cancelMorph(){ morph = null; } function buildPresetList(){} function buildPanel(){ globalThis.panels++; } function resize(){} function saveHash(){} function setPlaying(v){ playing = v; } function syncTextUI(){}
      function refreshKeys(){} let hist = [], histIdx = -1; function histRecord(){} function tlRender(){ globalThis.renders++; } function tlPlayhead(){} function requestDraw(){ globalThis.draws++; } function setTab(t){ globalThis.tab = t; }
      let loops = 0; function stageOnLoop(){ loops++; }
      let stills = 0; function stageStill(){ return 'data:image/png;base64,' + (++stills); }
      const realSetLayers = setLayers; setLayers = function(list, a){ globalThis.histSeen = histRestoring; return realSetLayers(list, a); };
      const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };\n` +
      looksCode +
      tlCode +
      `;globalThis.G = {AUDIO, cleanMusic, tlMusic, musicSteps, findTempo, musicKnown, musicBeats, musicSnaps, timelinePlan, timelinePart, tlRange, tlMark, cleanMarks, cleanKeys, clipKeys, keyInfo, keyTracks, animateClip, keyed, keyedLayer, keyName, layersFromLook, TL, SETTINGS, sanitizeClip, sanitizeClips, tlAdd, tlMove, tlTrim, sanitizeLanes, tlSetLane, tlOver, tlDel, tlSplit, tlDup, tlSnap, tlTargets, tlLoopMarks, tlLaneFree, tlLength, tlMeet, tlAt, tlZones, tlLaneAt: typeof tlLaneAt === "function" ? tlLaneAt : () => ({}), TL_LANE_DEFAULT: typeof TL_LANE_DEFAULT === "undefined" ? undefined : TL_LANE_DEFAULT, clipPhase, tlStart, tlStop, tlTick, tlStatus, tlShow, tlSeek, tlEdited, tlEditClip, lookOfNow, stepLoopSec, stateFromEntry, motionFromSet, newLayer, BOTTOM, BANKS, TL_MAX, TL_MIN, TL_LONGEST, TL_TRACKS,
        set(st){ S = st; LAYERS = [newLayer(st, BOTTOM)]; ACTIVE = 0; }, setLayers2(a, b){ LAYERS = [newLayer(a, BOTTOM), newLayer(b, BOTTOM)]; ACTIVE = 1; S = LAYERS[1].st; },
        get S(){ return S; }, get LAYERS(){ return LAYERS; }, get loops(){ return loops; }, get xfade(){ return xfade; }, get phase(){ return phase; }, get playing(){ return playing; }, set playing(v){ playing = v; }, get tlPlay(){ return tlPlay; }, get blank(){ return TL_BLANK; }, get over(){ return TL_OVER; }, get fade(){ return typeof TL_FADE === 'undefined' ? undefined : TL_FADE; }, tlFade: (...a) => typeof tlFade === 'function' ? tlFade(...a) : NaN,
        get head(){ return tlHead; }, set head(v){ tlHead = v; }, get sel(){ return tlSel; }, get lane(){ return typeof tlLane === 'undefined' ? undefined : tlLane; }, tlZoneAt: (...a) => typeof tlZoneAt === 'function' ? tlZoneAt(...a) : undefined, tlAddVis: (...a) => typeof tlAddVis === 'function' ? tlAddVis(...a) : null, tlFocusLane: (...a) => typeof tlFocusLane === 'function' ? tlFocusLane(...a) : false, set hist(v){ histRestoring = v; }};`, c);
    return c;
  };
  const c = mkTl(mem), G = c.G;
  const st = (id, i, loop) => { const s = G.stateFromEntry(G.BANKS[id][i], i); s.mo = G.motionFromSet(id, 0, false); s.aspect = .5625; s.res = 1; if(loop) s.g.loop = loop; return s; };
  const use = (id, i, loop) => G.set(st(id, i, loop));
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  ok(G.TL_TRACKS === 4 && G.TL_MAX === 60, 'four lanes (V1–V4), up to 60 clips');

  // Eight-second export fixture. Walk every frame including an empty interval and a trimmed clip.
  {
    const f=mkTl({}), t=f.G;
    t.set(st('flower',0,4));
    for(const [start,end,track,off,id] of [[0,4,0,0,'flower'],[3,6,0,0,'shell'],[2,5,1,0,'sigil'],[7,8,0,1,'marbling']]){
      t.set(st(id,0,4));
      const clip=t.tlAdd();
      Object.assign(clip,{start,end,track,off,trans:'fade'});
    }
    t.TL.lanes[1]=2; t.tlSeek(3.5);
    let renders=f.renders; const p=t.timelinePlan(30,1);
    ok(p.total===240 && t.timelinePlan(30,2).total===120 && p.scenes.length===4,'timeline plan covers all lanes at target speed');
    // part of a timeline (#304)
    let sums = true, same = true;
    for(const fps of [10,12,15,20,24,25,30,50,60]) for(const speed of [.5,.75,1,1.5,2,3,4,6]){
      const whole = t.timelinePlan(fps,speed), part = t.timelinePart(fps,speed,{from:3.2,to:5.5});
      if(part.total !== Math.round(5.5*fps/speed) - Math.round(3.2*fps/speed) || Math.abs(part.seconds - part.total/fps) > 1e-9) sums = false;
      for(const i of [0, part.total >> 1, part.total - 1]){
        const a = part.phaseAt(i), xa = JSON.stringify([f.G.xfade?.k, f.G.blank, f.G.over.map(o=>[o.ph,o.op])]);
        const b = whole.phaseAt(part.first + i), xb = JSON.stringify([f.G.xfade?.k, f.G.blank, f.G.over.map(o=>[o.ph,o.op])]);
        if(a !== b || xa !== xb) same = false;
      }
    }
    ok(sums, 'a part has the frames and length of its range at every frame rate and speed');
    ok(same, 'each of its frames is the full export\'s, blends and upper lanes included');
    t.timelinePart(30,1,{from:3.5,to:4}).phaseAt(0);
    ok(f.G.xfade && Math.abs(f.G.xfade.k - .5) < 1e-9, 'a part that starts halfway through a transition starts halfway through its blend');
    ok(t.timelinePart(30,1,{from:0,to:1}).scenes.join() === 'flower' && t.timelinePart(30,1,{from:7,to:8}).scenes.length === 4, 'only the visualizers it needs are compiled, warm-up included');
    ok(t.head===3.5 && f.renders===renders, 'sampling a part leaves the UI and playhead untouched');
    ok(t.tlRange('marks') === null && t.tlRange('all').to === 8, 'no markers to begin with');
    t.tlMark('in', 2); t.tlMark('out', 5);
    ok(t.tlRange('marks').from === 2 && t.tlRange('marks').to === 5, 'In and Out make a range');
    t.tlMark('in', 6);
    ok(t.TL.in === 6 && t.TL.out === null && t.tlRange('marks').to === 8, 'In after Out clears Out, and the range runs to the end');
    t.tlMark('in', null);
    ok(JSON.stringify(t.cleanMarks({in:'2',out:NaN})) === '{"in":null,"out":null}' && JSON.stringify(t.cleanMarks({in:5,out:4})) === '{"in":null,"out":null}' && t.cleanMarks(undefined).in === null, 'missing or bad markers are not set');
    p.phaseAt(0); renders=f.renders;
    for(let i=0;i<240;i++){
      const ph=p.phaseAt(i);
      ok(t.blank===(i>=180 && i<210) && t.over.length===(i>=60 && i<150?1:0),'timeline blank and overlay at frame '+i);
      if(i===105) ok(near(t.xfade.k,.5),'halfway through the dissolve');
      if(i===210) ok(near(ph,.25) && near(p.sampleAt(-.25),.25),'shutter respects a hard cut to a trimmed clip');
      if(i===60 || i===150){ p.sampleAt(-.4); ok(t.over.length===(i===60?1:0),'shutter keeps a cut on an upper lane sharp at frame '+i); }
    }
    ok(t.head===3.5 && f.renders===renders,'offline sampling leaves the UI and playhead untouched');
    for(const [ease,expected] of [['linear',.25],['smooth',.15625],['hold',0]]){
      const keys=t.cleanKeys([{key:'opacity',t:2,v:1},{key:'opacity',t:0,v:0,ease}]);
      ok(near(t.clipKeys(keys,.5).opacity,expected),'clip interpolation '+ease);
    }
    ok(t.cleanKeys([{key:'unknown',v:1,t:0},{key:'scale',v:NaN,t:0}]).length===0,'discard invalid keys');
  }
  // music: the tempo found in a track, the beats on the timeline, and keeping step with the file
  {
    const f = mkTl({}), t = f.G, rate = 8000;
    const track = (bpm, first, secs, off = 0) => {   // a kick on each beat, a softer click between them, and noise
      const x = new Float32Array(secs*rate); let r = 1; const noise = () => (r = r*16807 % 2147483647)/2147483647 - .5;
      for(let i = 0; i < x.length; i++) x[i] = .02*noise();
      const put = (at, len, fn) => { for(let i = 0, j = Math.round(at*rate); i < len*rate && j + i < x.length; i++) x[j + i] += fn(i/rate); };
      for(let k = 0, at = first; at < secs; at = first + ++k*60/bpm){ put(at, .15, s => .8*Math.sin(2*Math.PI*60*s)*Math.exp(-s*20)); put(at + 30/bpm, .04, s => .3*noise()*Math.exp(-s*60)); }
      return [x];
    };
    for(const [bpm, first, secs] of [[128, .5, 90], [174, 1.23, 60], [92.5, .31, 60], [120.37, 2, 240], [70, .1, 45]]){   // a slow track with clicks between its beats may count double
      const got = t.findTempo(t.musicSteps(track(bpm, first, secs), rate).rise);
      ok(got && (Math.abs(got.bpm - bpm) < .06 || bpm === 70 && got.bpm === 140) && Math.abs(got.first - first) < .02, `finds ${bpm} BPM from ${first} s (${JSON.stringify(got)})`);
    }
    { let r = 7; const x = Float32Array.from({length: 40*rate}, () => (r = r*16807 % 2147483647)/2147483647 - .5), hum = Float32Array.from({length: 40*rate}, (_, i) => .5*Math.sin(i/20));
      ok(t.findTempo(t.musicSteps([x], rate).rise) === null && t.findTempo(t.musicSteps([hum], rate).rise) === null && t.findTempo(new Float32Array(4000)) === null, 'and finds none in noise, a hum or silence'); }
    ok(t.musicSteps([new Float32Array(8000).fill(.5), new Float32Array(8000).fill(-.7)], rate).peaks.every(p => near(p, Math.fround(.7))), 'the waveform shows the louder channel');
    const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6), at = l => l.map(b => b.t);
    Object.assign(t.tlMusic(), {bpm: 120, first: .25, at: 0});
    ok(same(at(t.musicBeats(0, 2.3)), [.25, .75, 1.25, 1.75, 2.25]) && t.musicBeats(0, 2.3).map(b => +b.bar).join('') === '10001', 'beats and bars from beat one');
    t.tlMusic().at = 1; ok(same(at(t.musicBeats(0, 1.3)), [.25, .75, 1.25]) && t.musicBeats(0, 1.3).map(b => +b.bar).join('') === '001', 'a track that starts later in the file keeps its bars');
    t.AUDIO.file = {name: 'a.mp3'}; t.musicKnown.set(t.AUDIO.file, {seconds: 3.1});
    ok(same(at(t.musicBeats(1.5, 3)), [1.75, 2.35, 2.85]) && t.musicBeats(1.5, 3)[1].bar, 'where the file repeats, the beats start again');
    t.tlMusic().once = true; ok(same(at(t.musicBeats(1.5, 3)), [1.75, 2.25, 2.75]), 'and go on when it does not');
    ok(t.musicBeats(0, 1e9).length <= 5000 && t.musicBeats(0, 10, true).every(b => b.bar), 'the list stays short, and can hold bars only');
    t.SETTINGS.tlZoom = 16; ok(same(t.musicSnaps([4.3], .3), [4.25]) === false && t.musicSnaps([4.3], .3).every(s => near((s + 1 - .25) % 2, 0)), 'zoomed out, only bars catch a clip');
    const bad = t.cleanMusic({name: 5, bpm: 1e9, first: -3, at: 'x', once: 1}); ok(bad.name === '' && bad.bpm === 300 && bad.first === 0 && bad.at === 0 && bad.once === true && t.cleanMusic({bpm: 3}).bpm === 0 && t.cleanMusic(null).bpm === 0, 'music settings from a file are made safe');
    // the player: takes over on play, follows seeks, is held on pause and given back on stop
    const el = {duration: 100, paused: false, currentTime: 40, readyState: 4, play(){ this.paused = false; return Promise.resolve(); }, pause(){ this.paused = true; }};
    Object.assign(t.AUDIO, {kind: 'file', el, file: null}); Object.assign(t.tlMusic(), {at: 2, once: false});
    t.set(st('flower', 0, 4)); Object.assign(t.tlAdd(), {start: 0, end: 8}); t.head = 1; t.tlStart();
    ok(el.paused, 'the timeline takes the player over'); t.tlTick(.02); ok(!el.paused && near(el.currentTime, 3), 'and starts it at the playhead, from where the track begins');
    const h0 = t.head; el.currentTime = h0 + 2 + .1; t.tlTick(.02); ok(t.head > h0 + .02 && t.head < h0 + .1, 'a picture that is late speeds up');
    el.currentTime = t.head + 2 + 1; t.tlTick(.1); ok(near(t.head + 2, el.currentTime), 'and jumps after a long wait');
    t.tlSeek(5); ok(near(el.currentTime, 7), 'moving the playhead moves the track'); el.currentTime = 10.05; t.tlTick(.1); ok(t.head < .5 && near(el.currentTime, t.head + 2), 'at the end of the timeline both start again');
    t.tlStop(); ok(!el.paused, 'Stop leaves the track playing as it was before'); el.pause(); t.tlStart(); t.tlTick(.02); t.tlStop(); ok(el.paused, 'or silent as it was');
    Object.assign(t.tlMusic(), {once: true, at: 98}); t.head = 3; t.tlStart(); t.tlTick(.02); ok(el.paused, 'silence after the track has ended');
  }

  // a stage slot waiting for the next loop hears of it from the timeline too
  {
    const t=mkTl({}).G;
    for(const [start,end] of [[0,6],[6,9]]){ t.set(st('flower',0,4)); Object.assign(t.tlAdd(),{start,end}); }
    t.head=0; t.tlStart();
    const at=[1,2.5,1,2,.5].map(dt=>{ const n=t.loops; t.tlTick(dt); return t.loops-n; });
    ok(at.join()==='0,0,1,1,0','while the timeline plays, a waiting stage slot goes when the clip on screen loops or another takes over ('+at+')');
  }
  // keyframes on any slider (#306)
  {
    const f=mkTl({}), t=f.G, F=R.SCENES.flower.params;
    const smooth=F.find(d=>!d[6]), whole=F.find(d=>t.keyInfo('flower','p.'+d[0])?.whole);
    ok(t.keyInfo('flower','p.'+smooth[0]).hold===false && whole && t.keyInfo('flower','p.'+whole[0]).hold===true,'continuous settings can curve, whole-number and on/off ones only hold');
    ok(['g.loop','g.palCycles','g.orbit','layer.rate','bg.cycles','bg.mode','text.track','p.nope','zoom'].every(k=>t.keyInfo('flower',k)===null),'loop length, cycles per loop and text settings can\'t be keyed');
    const bad=R.VIS_ORDER.flatMap(id=>[...(R.SCENES[id].sim?.keys||[]),...(R.SCENES[id].points?.keys||[])].filter(k=>t.keyInfo(id,'p.'+k)));
    ok(!bad.length,'nor can settings that restart a simulation or rebuild points');
    t.setLayers2(st('shell',0,4),st('flower',0,4)); t.LAYERS[0].keyId=7; t.LAYERS[1].keyId=9;
    const c=t.tlAdd(), key='p.'+smooth[0], [lo,hi]=[smooth[2],smooth[3]];
    const keys=[{key,layer:9,t:0,v:lo,ease:'linear'},{key,layer:9,t:4,v:hi+99,ease:'linear'},{key:'layer.x',layer:7,t:1,v:.5},{key:'p.'+whole[0],layer:9,t:0,v:whole[2]+.4,ease:'smooth'},{key,layer:8,t:0,v:lo},{key:'opacity',t:0,v:.5}];
    c.keys=t.cleanKeys(keys,c.look);
    ok(c.keys.length===5 && c.keys.find(k=>k.t===4).v===hi,'keys on a missing layer are dropped, and values keep to the slider\'s limits');
    ok(c.keys.find(k=>k.key==='p.'+whole[0]).v===whole[2] && c.keys.find(k=>k.key==='p.'+whole[0]).ease==='hold','a whole-number key is rounded and holds');
    const draw=(clip,at)=>{ const L=t.layersFromLook(clip.look); t.animateClip(clip,L,L[1].st,at); return L; };
    const val=(clip,at)=>{ const L=draw(clip,at); return t.keyed(L.find(l=>l.keyId===9).st,'p')[smooth[0]]; };
    ok(near(val(c,2),(lo+hi)/2) && t.keyedLayer(draw(c,2)[0]).x===.5,'halfway between two keys, on the right layers');
    ok(draw(c,2)[1].st.p[smooth[0]]===c.look.layers[1].st.p[smooth[0]] && !JSON.stringify(c.look).includes('"keys"'),'the slider value underneath is untouched');
    const swapped={...c,look:{active:0,layers:[c.look.layers[1],c.look.layers[0]]}};
    ok(near(val(swapped,2),(lo+hi)/2),'reordering layers keeps each key on its layer');
    const safe=t.sanitizeClip(JSON.parse(JSON.stringify(c)));
    ok(JSON.stringify(safe.keys)===JSON.stringify(c.keys),'keys survive saving and opening');
    const want=[1,2.5,3,3.9].map(at=>val(c,at)), b=t.tlSplit(c,2.5);
    ok([1].every(at=>near(val(c,at),want[0])) && [2.5,3,3.9].every((at,i)=>near(val(b,at),want[i+1])),'a split keeps both halves on the same values');
    const len=b.end-b.start, dup=t.tlDup(b);
    ok(near(val(dup,dup.start+.5),val(b,b.start+.5)),'a duplicate plays the same values');
    t.tlTrim(b,'l',3.2); ok(near(val(b,3.9),want[3]),'trimming the start leaves the rest in place');
    // the start pulled out past where the look began, then back in: the picture and the keys stay put
    c.start=5; c.end=13; c.off=0; c.keys=t.cleanKeys(keys,c.look);
    const seen=()=>[t.clipPhase(c,6),t.clipPhase(c,8),val(c,6),val(c,8)], was=seen(), same=()=>seen().every((v,i)=>near(v,was[i]));
    t.tlTrim(c,'l',2); ok(c.start===2 && same(),'pulling the start out past the beginning of the look keeps the picture and keys in place');
    t.tlTrim(c,'l',5); ok(c.start===5 && same(),'and so does putting it back');
    const from={start:5,off:0,keys:c.keys.map(k=>({...k,t:k.t-c.off}))};
    for(const s of [4,2,.5,3,5]) t.tlTrim(c,'l',s,from);
    ok(c.off===0 && JSON.stringify(c.keys)===JSON.stringify(from.keys) && same(),'one drag out and back leaves the clip exactly as it was');
  }
  // adding: at the playhead, in the lowest lane with room; the playhead moves to its end
  use('flower', 0, 6); const c0 = G.tlAdd();
  ok(c0 && G.TL.clips.length === 1 && c0.start === 0 && c0.end === 12 && c0.track === 0 && c0.off === 0 && c0.trans === 'fade' && /Flower/.test(c0.name) && c0.still.startsWith('data:image/') && c0.look.layers[0].st.scene === 'flower', `Add puts the look at the playhead, two of its loops long, on V1 (${c0.start}–${c0.end})`);
  ok(G.head === 12 && G.sel === c0, 'the new clip is selected and the playhead moves to its end');
  use('petalVortex', 0, 5); const c1 = G.tlAdd();
  ok(c1.start === 12 && c1.end === 22 && c1.track === 0, 'so pressing Add again lays looks end to end');
  G.head = 15; use('flower', 1, 4);
  const c2 = G.tlAdd(); G.head = 15; const c3 = G.tlAdd(); G.head = 15; const c4 = G.tlAdd(); G.head = 15; const c5 = G.tlAdd();
  ok(c2.track === 1 && c3.track === 2 && c4.track === 3, 'at a playhead over other clips it goes in the lowest lane with room');
  ok(c5.track === 3, 'and on the top lane when every lane is taken');
  G.head = G.TL_LONGEST; ok(G.tlAdd().start === G.TL_LONGEST - 8, 'a clip added at the very end still fits within the hour');
  while(G.TL.clips.length > 2) G.tlDel(G.TL.clips.length - 1);
  G.setLayers2(st('flower', 1), st('petalVortex', 1)); G.head = 22; const two = G.tlAdd();
  ok(two.look.layers.length === 2 && /2 layers/.test(two.name), 'a clip holds every layer of the look');
  ok(G.tlLength() === two.end, 'the timeline is as long as its last clip\'s end');
  // persistence
  const stored = JSON.parse(mem['gradientForms.timeline.v1'] || '{}');
  ok(Array.isArray(stored.clips) && stored.clips.length === 3, 'clips are kept in this browser');
  const G2 = mkTl(Object.assign({}, mem)).G;
  ok(G2.TL.clips.length === 3 && G2.TL.clips.map(x => x.start + '-' + x.end + '-' + x.track).join() === G.TL.clips.map(x => x.start + '-' + x.end + '-' + x.track).join(), 'and come back after a reload, lanes and all');
  const setG = o => mkTl({'gradientForms.settings.v1': JSON.stringify(o)}).G.SETTINGS;
  ok(setG({tlZoom: 500, tlSnap: 0}).tlZoom === 16 && setG({tlZoom: 500, tlSnap: 0}).tlSnap === 0 && setG({tlZoom: 30, tlSnap: 'x'}).tlZoom === 30 && setG({tlZoom: 30, tlSnap: 'x'}).tlSnap === 1 && setG({}).tlZoom === 16, 'the editor\'s zoom and snap settings are kept, and bad ones reset');
  const keep = G.TL.clips.slice(); while(G.TL.clips.length < G.TL_MAX) G.TL.clips.push(c0);
  ok(G.tlAdd() === null && G.tlSplit(c0, 6) === null && G.tlDup(c0) === null && G.TL.clips.length === G.TL_MAX, 'Add, Split and Duplicate stop at 60 clips'); G.TL.clips = keep;

  // sanitizing
  const good = JSON.parse(JSON.stringify(c0)), gone = JSON.parse(JSON.stringify(good)); gone.look.layers[0].st.scene = 'noSuchVisualizer';
  ok(G.sanitizeClip(gone) === null && G.sanitizeClip(null) === null && G.sanitizeClip({start: 1}) === null && G.sanitizeClip({look: {layers: 'x'}}) === null, 'a clip with no visualizer this version has is skipped, and junk is ignored');
  const odd = G.sanitizeClip(Object.assign({}, good, {name: ' ', start: -5, end: -9, off: -3, track: 9, trans: 'explode', still: 'javascript:alert(1)'}));
  ok(odd.start === 0 && odd.end === G.TL_MIN && odd.off === 0 && odd.track === 3 && odd.trans === 'fade' && odd.still === '' && /Flower/.test(odd.name), 'a negative start or offset, an end before the start, a bad lane, transition, still and name are made safe');
  ok(G.sanitizeClip(Object.assign({}, good, {track: -2, off: 'x'})).track === 0 && G.sanitizeClip(Object.assign({}, good, {off: 'x'})).off === 0 && G.sanitizeClip(Object.assign({}, good, {off: 2.5})).off === 2.5, 'lanes start at V1; a clip keeps a real offset into its loop');
  const late = G.sanitizeClip(Object.assign({}, good, {start: 1e9, end: 'x', name: 'y'.repeat(80)}));
  ok(late.start === G.TL_LONGEST - G.TL_MIN && late.end === G.TL_LONGEST && late.name.length === 60, 'a start past an hour comes back inside it; names stay at most 60 characters');
  const noEnd = G.sanitizeClip(Object.assign({}, good, {start: 3.333, end: undefined}));
  ok(noEnd.start === 3.33 && noEnd.end === 15.33, `a clip with no end lasts two of its loops; times keep two decimals (${noEnd.start}–${noEnd.end})`);
  ok(G.sanitizeClip(Object.assign({}, good, {trans: 'cut'})).trans === 'cut' && G.sanitizeClip(Object.assign({}, good, {trans: 'iris'})).trans === 'iris' && G.sanitizeClip(Object.assign({}, good, {trans: 'morph'})).trans === 'fade', 'clips come in with a cut or a transition (no morph)');
  const many = G.sanitizeClips(Array.from({length: 65}, (_, k) => Object.assign({}, good, {start: 65 - k})));
  ok(many.length === G.TL_MAX && many.every((x, k) => !k || many[k - 1].start <= x.start), 'at most 60 clips, kept in start order');

  // editing
  const fc = G.TL.clips[0], at = () => G.TL.clips.indexOf(fc);
  G.tlMove(fc, 0, fc.track); G.tlTrim(fc, 'r', 12);
  ok(!G.tlDel(9), 'deleting a clip that isn\'t there does nothing');
  use('flower', 2);
  const saved = mem['gradientForms.timeline.v1'];
  G.tlMove(fc, 30, 2); ok(fc.start === 30 && fc.end === 42 && fc.track === 2 && G.TL.clips[G.TL.clips.length - 1] === fc, 'moving keeps a clip\'s length, changes its lane and re-sorts');
  ok(mem['gradientForms.timeline.v1'] === saved, 'moving doesn\'t save on every step of a drag (the editor saves when it ends)');
  G.tlMove(fc, -5, 9); ok(fc.start === 0 && fc.end === 12 && fc.track === 3, 'a clip can\'t move before 0 or off the lanes');
  G.tlMove(fc, 1e9, -1); ok(fc.end === G.TL_LONGEST && fc.track === 0, 'or past the hour, or below V1');
  G.tlMove(fc, 0, 0);
  const ph7 = G.clipPhase(fc, 7);
  G.tlTrim(fc, 'l', 4); ok(fc.start === 4 && fc.off === 4 && near(G.clipPhase(fc, 7), ph7), 'trimming the start keeps the picture where it was');
  G.tlTrim(fc, 'l', 1); ok(fc.start === 1 && fc.off === 1 && near(G.clipPhase(fc, 7), ph7), 'and so does pulling it back out');
  G.tlTrim(fc, 'l', 20); ok(fc.start === 11.5 && fc.end === 12, 'the start stops half a second before the end');
  G.tlTrim(fc, 'l', 0); G.tlTrim(fc, 'r', 0); ok(fc.end === G.TL_MIN, 'and the end half a second after the start');
  G.tlTrim(fc, 'r', 9); ok(fc.end === 9 && fc.start === 0, 'trimming the end changes only the end');
  G.tlTrim(fc, 'r', 12);
  const ph9 = G.clipPhase(fc, 9), half = G.tlSplit(fc, 8);
  ok(half && fc.end === 8 && half.start === 8 && half.end === 12 && half.trans === 'cut' && half.track === fc.track && half.look !== fc.look && G.sel === half, 'Split cuts a clip in two at the playhead; the second half comes in with a cut');
  ok(near(G.clipPhase(half, 9), ph9) && half.off === 8, 'and carries on seamlessly');
  ok(G.tlSplit(half, 8.2) === null && G.tlSplit(half, 11.8) === null && G.tlSplit(null, 9) === null, 'not within half a second of an end');
  G.tlDel(G.TL.clips.indexOf(half)); fc.end = 12;
  ok(G.sel === null, 'deleting the selected clip clears the selection');
  const so = G.sanitizeClip(Object.assign({}, good, {start: 2, end: 12, off: 3})); G.TL.clips = [so];
  const phSo = G.clipPhase(so, 8), so2 = G.tlSplit(so, 7);
  ok(so2.off === 8 && near(G.clipPhase(so2, 8), phSo), 'splitting a clip that starts partway into its loop carries on seamlessly too');
  G.TL.clips = [fc]; const d1 = G.tlDup(fc);
  ok(d1.start === 12 && d1.end === 24 && d1.track === 0 && d1.off === fc.off && d1.look !== fc.look && G.sel === d1, 'Duplicate puts a copy right after, in the same lane');
  G.tlMove(d1, 13, 0); const d2 = G.tlDup(fc);
  ok(d2.start === 12 && d2.track === 1, 'or the next lane up with room');
  G.TL.clips = [fc]; fc.track = 3; G.TL.clips.push(G.sanitizeClip(Object.assign({}, good, {start: 12, end: 20, track: 3})));
  ok(G.tlDup(fc).track === 3, 'or its own lane when there\'s no room anywhere above');
  ok(G.tlLaneFree(3, 5, 12, fc), 'a clip starting just as the stretch ends leaves room');
  const low = G.sanitizeClip(Object.assign({}, good, {start: 0, end: 12, track: 0}));
  G.TL.clips = [low].concat([0, 1, 2, 3].map(k => G.sanitizeClip(Object.assign({}, good, {start: 12, end: 20, track: k}))));
  ok(G.tlDup(low).track === 0, 'a copy with no room in any lane stays in its own lane');
  G.TL.clips = [fc]; fc.track = 3; G.TL.clips.push(G.sanitizeClip(Object.assign({}, good, {start: 12, end: 20, track: 3})));
  ok(G.tlLaneFree(0, 0, 100) && !G.tlLaneFree(3, 5, 13) && G.tlLaneFree(3, 5, 13, fc) === false && G.tlLaneFree(3, 24, 30), 'a lane has room where no clip on it overlaps');
  // snapping
  ok(G.tlSnap(10.1, [10, 12], .2) === 10 && G.tlSnap(10.5, [10], .2) === 10.5 && G.tlSnap(11.1, [10, 11, 12], .2) === 11 && G.tlSnap(5, [5.1, 5.3], .5) === 5.1, 'snapping goes to the nearest target within reach');
  G.TL.clips = [fc, d1]; G.head = 7;
  ok(G.tlTargets(fc).join() === [0, 7, d1.start, d1.end].join(), 'a dragged clip snaps to 0, the playhead and the other clips\' edges');
  const lm = G.sanitizeClip(Object.assign({}, good, {start: 2, end: 12, off: 1})); lm.look.layers[0].st.g.loop = 4;
  ok(G.tlLoopMarks(lm, 0, 12).join() === '1,5,9' && G.tlLoopMarks(lm, 0, 12).every(t => near(G.clipPhase(lm, t), 0)), 'a clip\'s end also snaps to where its loop comes round');
  ok(G.tlLoopMarks(lm, 6, 8).length === 0 && G.tlLoopMarks(lm, 9, 9).join() === '9', 'only the loop ends in the stretch asked for');

  // what shows at a time: one lane
  const clip = (id, i, loop, start, end, trans, track) => { use(id, i, loop); return G.sanitizeClip({start, end, trans, track, look: G.lookOfNow()}); };
  const A = clip('flower', 0, 4, 0, 10), B = clip('petalVortex', 0, 5, 8, 20, 'fade'), C = clip('flower', 1, 2, 12, 14, 'wipe'), D = clip('flower', 2, 3, 19, 30, 'cut'), E = clip('petalVortex', 1, 2, 32, 34, 'iris');
  G.TL.clips = [A, B, C, D, E];
  let a = G.tlAt(5); ok(a.inc === A && !a.out && near(a.ph, .25), `one clip plays at its own phase (${a.ph})`);
  a = G.tlAt(9); ok(a.inc === B && a.out === A && near(a.k, .5) && near(a.ph, .2) && near(a.phOut, .25), `on one lane the later clip fades in across the overlap, each at its own phase (k ${a.k})`);
  a = G.tlAt(8.5); ok(near(a.k, .15625), `the fade eases in (k ${a.k})`);
  a = G.tlAt(10.5); ok(a.inc === B && !a.out && a.k === 1, 'once the earlier clip ends the later one plays alone');
  a = G.tlAt(12.5); ok(a.inc === C && a.out === B && near(a.k, .5), 'a clip inside another comes in over its first half');
  a = G.tlAt(13); ok(a.inc === C && !a.out, 'is all there at its middle');
  a = G.tlAt(13.75); ok(a.inc === C && a.out === B && near(a.k, .15625), 'and goes back out over its second half');
  a = G.tlAt(19.5); ok(a.inc === D && !a.out, 'a cut covers at once');
  a = G.tlAt(31); ok(a.inc === null && !a.out, 'nothing plays in a gap');
  a = G.tlAt(34); ok(a.inc === null, 'a clip ends just before its end time');
  A.off = 1; ok(near(G.clipPhase(A, 5), .5) && near(G.clipPhase(A, -1), 0), 'a clip\'s phase counts from its own start plus its offset'); A.off = 0;
  // lanes: each lane plays its own clips, and a higher lane is laid over a lower one (they stack, never hand over)
  const X = clip('flower', 0, 4, 0, 10, 'fade', 1), Y = clip('petalVortex', 0, 5, 5, 20, 'luma', 0);
  G.TL.clips = [X, Y];
  a = G.tlAt(3); ok(a.inc === X && a.track === 1 && !a.out, 'a clip on a higher lane is the base where nothing plays under it');
  let st75 = G.tlOver(7.5, 0); a = G.tlAt(7.5);
  ok(a.inc === Y && !a.out && st75.length === 1 && st75[0].clip === X && st75[0].op === 1, 'over a lower clip it stacks on it, whole, with no hand-over');
  a = G.tlAt(12); ok(a.inc === Y && G.tlOver(12, 0).length === 0, 'then the lower clip plays alone');
  Y.trans = 'cut'; ok(G.tlAt(7.5).inc === Y && G.tlOver(7.5, 0)[0].clip === X, 'a clip\'s transition doesn\'t matter across lanes'); Y.trans = 'luma';
  ok(G.tlZones().length === 0, 'and there is no transition to mark between lanes');
  {
    const X0 = clip('flower', 0, 4, 0, 10, 'fade', 0), Y0 = clip('petalVortex', 0, 5, 5, 20, 'luma', 0), Q2 = clip('flower', 1, 4, 6, 9, 'fade', 2);
    G.TL.clips = [X0, Y0, Q2];
    const z = G.tlZoneAt(Y0); ok(z && z.inc === Y0 && z.out === X0 && z.s === 5 && z.e === 10, 'a clip that comes in over another on its lane has a transition zone');
    ok(G.tlZoneAt(X0) === null && G.tlZoneAt(Q2) === null, 'the clip going out, and a clip alone on its lane, have none');
    Y0.trans = 'cut'; ok(G.tlZoneAt(Y0) && G.tlZoneAt(Y0).out === X0 && G.tlZones().length === 0, 'a cut still has its overlap (so it can be changed back), with nothing marked'); Y0.trans = 'luma';
    G.TL.clips = [X, Y];
  }
  const W = clip('flower', 1, 4, 0, 30, 'fade', 2), V = clip('petalVortex', 1, 4, 5, 10, 'fade', 0);
  const Cc = clip('flower', 0, 4, 0, 20, 'fade', 0), Bb = clip('petalVortex', 0, 5, 5, 10, 'fade', 1), Aa = clip('flower', 1, 4, 4, 12, 'fade', 2); G.TL.clips = [Cc, Bb, Aa];
  const ov6 = G.tlOver(6, 0); ok(G.tlAt(6).inc === Cc && ov6.length === 2 && ov6[0].clip === Bb && ov6[1].clip === Aa, 'three lanes stack bottom to top');
  const Z = clip('flower', 2, 4, 5, 8, 'dip', 3);
  G.TL.clips = [V, Z]; Z.start = 0; Z.end = 30; V.track = 3; Z.track = 3;
  a = G.tlAt(7); ok(a.inc === V && a.out === Z && a.track === 3, 'on one lane, the later start is on top and they hand over');
  G.TL.clips = [Y, Z]; Z.track = 1; Z.start = 2; Z.end = 6;
  ok(G.tlAt(5.5).inc === Y && !G.tlAt(5.5).out && G.tlOver(5.5, 0)[0].clip === Z, 'whichever lane the later clip is on, it stacks by lane, not by time');
  void W;
  // playing and the playhead
  G.TL.clips = [A, B, C, D, E]; G.head = 0;
  use('petalVortex', 2); const before = G.S;
  c.panels = 0; c.histSeen = undefined;
  ok(G.tlStart() && G.tlPlay && G.playing && G.LAYERS[0].st.scene === 'flower' && G.LAYERS[0].st.g.loop === 4 && c.histSeen === true, 'Play shows the clip at the playhead (stopping the sequence), with no undo step');
  ok(G.tlPlay.back.layers[0].st.scene === 'petalVortex' && G.tlPlay.back.layers[0].st.bank === 2 && G.tlPlay.cur === A, 'your look from before is kept');
  G.tlTick(9);
  ok(G.LAYERS[0].st.scene === 'petalVortex' && G.tlPlay.cur === B && near(G.phase, .2) && near(G.head, 9), `in an overlap the clip coming in is the look, at its phase (${G.phase})`);
  ok(G.xfade && G.xfade.kind === 'fade' && near(G.xfade.k, .5) && G.xfade.from.layers[0].st.scene === 'flower' && near(G.xfade.from.ph, .25) && G.xfade.t0 === undefined, 'and the one going is drawn under it by the crossfade, at its own phase, timed by the timeline');
  const outLook = G.xfade.from; G.tlTick(.5);
  ok(G.xfade.from === outLook && near(G.xfade.from.ph, .375), 'the outgoing look is built once and its phase follows');
  const layersB = G.LAYERS; G.tlTick(1);
  ok(!G.xfade && G.LAYERS === layersB, 'after the overlap the blend ends and the look is left alone');
  G.tlTick(2); ok(G.tlPlay.cur === C && G.xfade && G.xfade.kind === 'wipe', 'each clip comes in with its own transition');
  const phBefore = G.phase; G.tlTick(18.5); ok(G.phase === phBefore && G.tlPlay.cur === null && G.blank && !G.xfade && /Timeline 31\.0 \/ 34\.0s · gap/.test(G.tlStatus()), `a gap is black (${G.tlStatus()})`);
  G.tlTick(1); ok(!G.blank && G.tlPlay.cur === E && /· V1 Petal/.test(G.tlStatus()), 'the next clip after a gap plays');
  G.tlTick(2.5); ok(near(G.head, .5) && G.tlPlay.cur === A, `the timeline wraps round at its end (${G.head})`);
  G.tlStop();
  ok(!G.tlPlay && !G.xfade && !G.blank && G.LAYERS[0].st.scene === 'petalVortex' && G.LAYERS[0].st.bank === 2 && G.S !== before, 'Stop puts back your look');
  G.playing = false; ok(G.tlSeek(9) && G.tlPlay && !G.playing && G.head === 9 && G.tlPlay.cur === B && G.xfade, 'moving the playhead shows the timeline there, paused');
  G.tlSeek(-4); ok(G.head === 0 && G.tlPlay.cur === A, 'the playhead stays on the timeline');
  G.tlSeek(99); ok(G.head === 34 && G.tlPlay.cur === null, 'up to its end');
  G.tlStart(); ok(G.head === 0 && G.playing, 'Play from the end starts again from 0');
  G.tlStop(); G.tlStart(); G.tlTick(31); G.tlStop(true);
  ok(!G.tlPlay && !G.blank && G.LAYERS[0].st.scene === 'flower', 'stopping for something else keeps what is on screen');
  // edits go into the clip on screen
  G.head = 0; G.tlSeek(5); use('flower', 3, 4); G.tlEdited();
  ok(A.look.layers[0].st.bank === 3 && A.still.startsWith('data:image/') && JSON.parse(mem['gradientForms.timeline.v1']).clips[0].look.layers[0].st.bank === 3, 'while the timeline is on screen, a change to the look goes into the clip on screen and is saved');
  G.hist = true; use('flower', 4, 4); G.tlEdited(); G.hist = false;
  ok(A.look.layers[0].st.bank === 3, 'but not when the timeline itself is putting a look on screen');
  G.tlSeek(31); use('flower', 4, 4); G.tlEdited(); ok(A.look.layers[0].st.bank === 3, 'nor in a gap');
  G.tlStop(); use('flower', 4, 4); G.tlEdited(); ok(A.look.layers[0].st.bank === 3, 'nor once the timeline is stopped');
  G.head = 0; G.tlStart(); G.tlDel(0); G.tlTick(.1);
  ok(G.tlPlay.cur === null && G.blank, 'deleting the clip on screen moves on to whatever is there now');
  G.tlTick(8); ok(G.tlPlay.cur === B && !G.xfade, 'and a clip whose partner is gone just plays');
  G.TL.clips = []; G.tlTick(.1); ok(!G.tlPlay, 'an emptied timeline stops');
  ok(!G.tlStart() && !G.tlSeek(3), 'an empty timeline doesn\'t start or show');
  // click to edit: the clip goes on screen by itself, even under a higher lane
  const U = clip('flower', 0, 4, 0, 20, 'fade', 0), O = clip('petalVortex', 0, 5, 5, 30, 'fade', 1);
  G.TL.clips = [U, O]; G.head = 12; G.playing = true; c.tab = '';
  ok(G.tlAt(12).inc === U && G.tlOver(12, 0)[0].clip === O, 'at 12 s V1 is the base and V2 is laid over it');
  ok(G.tlEditClip(U) && G.tlPlay.cur === U && G.LAYERS[0].st.scene === 'flower' && !G.xfade && !G.blank && !G.playing && G.head === 12 && G.sel === U && c.tab === 'look' && near(G.phase, G.clipPhase(U, 12)), 'clicking the clip under it puts that clip on screen alone, paused, at its phase, and opens the Look tab');
  use('flower', 2, 4); G.tlEdited(); ok(U.look.layers[0].st.bank === 2 && O.look.layers[0].st.scene === 'petalVortex', 'so edits go into the clip you clicked');
  G.head = 25; G.tlEditClip(U); ok(G.head === 0, 'the playhead moves into the clip when it was outside it');
  ok(G.tlSeek(12) && G.tlPlay.cur === U && G.over.length === 1 && G.over[0].look.layers[0].st.scene === 'petalVortex', 'moving the playhead shows the whole stack again');
  ok(!G.tlEditClip(null) && !G.tlEditClip(clip('flower', 0, 4, 0, 5)), 'only a clip on the timeline can be edited');
  G.tlStop();
  G.TL.clips = [A, B];

  // blend modes on lanes
  ok(G.TL.lanes.join() === '0,2,2,2', 'upper lanes start on Screen; V1 is the base');
  ok(G.sanitizeLanes([5, 2, 99, -3], 2).join() === '0,2,12,0' && G.sanitizeLanes('x', 2).join() === '0,2,2,2' && G.sanitizeLanes([0, 1.7], 2).join() === '0,1,2,2', 'stored blend modes are made safe; V1 is always Normal; a missing lane is Screen');
  ok(!G.tlSetLane(0, 2) && !G.tlSetLane(4, 2) && G.TL.lanes.join() === '0,2,2,2', 'V1 can\'t blend, and there is no V5');
  ok(G.tlSetLane(2, 50) && G.TL.lanes[2] === 12 && G.tlSetLane(2, 2) && G.TL.lanes[2] === 2, 'a lane takes any of the layer blends');
  G.tlSetLane(1, 0); G.tlSetLane(3, 0);
  ok(JSON.parse(mem['gradientForms.timeline.v1']).lanes.join() === '0,0,2,0' && mkTl(Object.assign({}, mem)).G.TL.lanes.join() === '0,0,2,0', 'and keeps it after a reload, a chosen Normal too');
  const Bs = clip('flower', 0, 4, 0, 20, 'fade', 0), Ov = clip('petalVortex', 0, 5, 5, 15, 'fade', 2), Ov2 = clip('petalVortex', 1, 2, 13, 25, 'wipe', 2), Top = clip('flower', 1, 4, 10, 12, 'cut', 3);
  G.TL.clips = [Bs, Ov, Ov2, Top];
  a = G.tlAt(7); ok(a.inc === Bs && !a.out, 'a clip on a blended lane doesn\'t cover the lanes below');
  let ov = G.tlOver(7, 0); ok(ov.length === 1 && ov[0].clip === Ov && ov[0].op === 1 && near(ov[0].ph, G.clipPhase(Ov, 7)), 'it is laid over them, at its own phase');
  a = G.tlAt(11); const ov11 = G.tlOver(11, 0); ok(a.inc === Bs && ov11.length === 2 && ov11[0].clip === Ov && ov11[1].clip === Top && G.TL.lanes[3] === 0, 'a Normal clip on a higher lane is laid over last, covering the rest');
  ov = G.tlOver(14, 0); ok(ov.length === 1 && ov[0].clip === Ov2 && ov[0].from.clip === Ov && ov[0].kind === 'wipe' && near(ov[0].k, .5) && ov[0].op === 1 && ov[0].from.op === 1 && near(ov[0].from.ph, G.clipPhase(Ov, 14)) && near(ov[0].ph, G.clipPhase(Ov2, 14)), 'clips overlapping on an upper lane hand over with their own transition kind, each at its own phase');
  G.tlSeek(14); ok(G.over.length === 1 && G.over[0].kind === 'wipe' && near(G.over[0].k, .5) && G.over[0].from.look !== G.over[0].look && G.over[0].blend === 2 && /V3 .* \+ V3 /.test(G.tlStatus()), 'on screen, both clips are ready to draw and both are named');
  Ov2.trans = 'dip'; ov = G.tlOver(13.5, 0); const dipIn = G.tlOver(14.5, 0), dipMid = G.tlOver(14, 0);
  ok(ov.length === 1 && ov[0].clip === Ov && !ov[0].from && ov[0].op > 0 && ov[0].op < 1 && dipIn[0].clip === Ov2 && near(dipIn[0].op, ov[0].op) && near(dipMid[0].op, 0), 'Dip on an upper lane goes out to the lanes below, then comes in from them');
  Ov2.trans = 'cut'; ov = G.tlOver(14, 0); ok(ov.length === 1 && ov[0].clip === Ov2 && ov[0].op === 1, 'or cut'); Ov2.trans = 'wipe';
  a = G.tlAt(22); ok(a.inc === Ov2 && a.track === 2 && G.tlOver(22, 2).length === 0, 'where only an upper lane plays, it is the base and draws as itself');
  const zs = G.tlZones();
  ok(zs.some(z => z.inc === Ov2 && z.out === Ov && z.s === 13 && z.e === 15) && !zs.some(z => z.inc === Ov || z.out === Bs && z.inc !== Top), 'blends are marked within a blended lane, not between it and the lanes below');
  G.head = 0; G.tlSeek(7);
  ok(G.tlPlay.cur === Bs && G.over.length === 1 && G.over[0].blend === 2 && G.over[0].op === 1 && G.over[0].look.layers[0].st.scene === 'petalVortex' && near(G.over[0].ph, G.clipPhase(Ov, 7)), 'on screen, the lane\'s clip is drawn over the look with the lane\'s blend');
  const ovLook = G.over[0].look; G.tlSeek(7.5); ok(G.over[0].look === ovLook && near(G.over[0].ph, G.clipPhase(Ov, 7.5)), 'built once, its phase following the playhead');
  G.tlSeek(11); ok(G.over.length === 2 && G.over[1].blend === 0, 'a Normal clip above is drawn last, with Normal');
  c.draws = 0; G.tlSeek(7); ok(c.draws === 1, 'moving the playhead redraws a paused frame (a gap or a blend isn\'t part of the look)');
  c.draws = 0; G.tlEditClip(Bs); ok(G.over.length === 0 && c.draws === 1, 'editing a clip shows it alone');
  G.tlSeek(7); c.draws = 0; G.tlStop(); ok(G.over.length === 0 && c.draws === 1, 'and Stop clears it');
  G.tlSetLane(2, 0); ok(G.tlAt(7).inc === Bs && G.tlOver(7, 0).length === 1 && G.tlOver(7, 0)[0].clip === Ov, 'set to Normal, the lane is still laid over the base (and covers it)');
  G.TL.clips = [];

  // a clip's own fades
  {
    const A = clip('flower', 0, 4, 0, 20, 'fade', 0), B = clip('petalVortex', 0, 5, 5, 15, 'fade', 1); A.fadeIn = 2; A.fadeOut = 4; B.fadeIn = 2; B.fadeOut = 2;
    G.TL.clips = [A, B];
    ok(near(G.tlFade(A, 0), 0) && near(G.tlFade(A, 1), .5) && G.tlFade(A, 10) === 1 && near(G.tlFade(A, 18), .5), 'a clip fades in over its first seconds and out over its last');
    G.tlSeek(1); ok(near(G.fade, .5) && !G.blank, 'the base fades from black');
    G.tlSeek(6); ok(G.fade === 1 && near(G.over[0].op, .5), 'a clip on an upper lane fades from the lanes below');
    G.tlEditClip(A); ok(G.fade === 1, 'a clip opened to edit shows undimmed');
    G.tlEditClip(B); ok(/· V2 /.test(G.tlStatus()) && !/V1/.test(G.tlStatus()), `and the status names its own lane (${G.tlStatus()})`);
    G.tlSeek(1); G.tlStop(); ok(G.fade === 1, 'Stop clears the fade');
    const C2 = clip('petalVortex', 0, 5, 16, 30, 'fade', 0); C2.fadeIn = 3; C2.fadeOut = 3; G.TL.clips.push(C2);
    ok(G.tlFade(A, 19) === 1 && G.tlFade(C2, 17) === 1 && G.tlFade(C2, 28.5) < 1, 'where two clips hand over, their transition plays instead of the fades');
    G.TL.clips = [A, B]; const half = G.tlSplit(A, 10);
    ok(A.fadeIn === 2 && A.fadeOut === 0 && half.fadeIn === 0 && half.fadeOut === 4 && G.tlFade(A, 9.9) === 1 && G.tlFade(half, 10) === 1, 'splitting leaves the fades on the outer ends');
    const raw = JSON.parse(JSON.stringify(half)), san = f => { const o = G.sanitizeClip(Object.assign({}, raw, f)); return o.fadeIn + ',' + o.fadeOut; };
    ok(san({fadeIn: 1.5}) === '1.5,4' && san({fadeIn: -1, fadeOut: 99}) === '0,10' && san({fadeIn: 'x', fadeOut: undefined}) === '0,0', 'stored fades are kept, and made safe (none in older timelines)');
    G.TL.clips = []; G.head = 0;
  }

  // lanes stack like layers: the lowest lane playing is the base, every lane above is laid over it with its blend
  ok(G.sanitizeLanes(undefined).join() === '0,2,2,2' && G.TL_LANE_DEFAULT === 2, 'new timelines stack upper lanes with Screen');
  ok(G.sanitizeLanes([0, 0, 6, 0]).join() === '0,2,6,2', 'an old timeline\'s Normal upper lanes become Screen; chosen blends stay');
  ok(G.sanitizeLanes([0, 0, 6, 0], 2).join() === '0,0,6,0', 'a v2 timeline keeps a deliberate Normal');
  {
    const P1 = clip('petalVortex', 0, 8, 0, 32, 'fade', 0), F2 = clip('flower', 0, 6, 4.83, 60.83, 'fade', 1);
    G.TL.clips = [P1, F2]; G.TL.lanes.splice(0, 4, 0, 2, 2, 2);
    let s = G.tlAt(10); ok(s.inc === P1 && !s.out && s.track === 0, 'overlapping lanes stack: V1 is the base');
    let o = G.tlOver(10, 0); ok(o.length === 1 && o[0].clip === F2 && o[0].op === 1, 'and V2 is laid over it, whole');
    ok(G.tlLaneAt(1, 10).inc === F2 && G.tlLaneAt(2, 10).inc === null, 'each lane resolves on its own');
    s = G.tlAt(40); ok(s.inc === F2 && s.track === 1 && G.tlOver(40, 1).length === 0, 'where only V2 plays it is the base and draws as itself');
    ok(G.tlAt(70).inc === null && G.tlAt(70).track === -1, 'a gap has no base');
    ok(G.tlZones().length === 0, 'clips on different lanes make no transition');
    G.tlSetLane(1, 0); o = G.tlOver(10, 0); ok(o.length === 1 && o[0].clip === F2 && G.tlAt(10).inc === P1, 'a Normal upper lane is laid over too (and so covers), with no hand-over');
    G.tlSetLane(1, 2);
    G.head = 0; G.tlSeek(10);
    ok(G.tlPlay.cur === P1 && !G.xfade && G.over.length === 1 && G.over[0].blend === 2 && /V1 Petal vortex.* \+ V2 Flower.*\(Screen\)/.test(G.tlStatus()), `on screen: the base look with V2 screened over it (${G.tlStatus()})`);
    G.tlStop();
    ok(JSON.parse(mem['gradientForms.timeline.v1']).v === 2, 'the timeline is stored as version 2');
    const old = mkTl({'gradientForms.timeline.v1': JSON.stringify({clips: [], lanes: [0, 0, 0, 0]})}).G;
    ok(old.TL.lanes.join() === '0,2,2,2', 'a timeline saved before stacking comes back with Screen upper lanes');
    const kept = mkTl({'gradientForms.timeline.v1': JSON.stringify({v: 2, clips: [], lanes: [0, 0, 0, 0]})}).G;
    ok(kept.TL.lanes.join() === '0,0,0,0', 'and one saved after keeps its Normal lanes');
    G.TL.clips = [];
  }

  // working in a lane: pick a row, Add puts clips there; pick it again (or null) to go back to the whole timeline
  {
    G.TL.clips = []; G.head = 3; use('flower', 0, 4);
    const f = G.tlAdd(2); ok(f && f.track === 2 && f.start === 3, 'Add with a lane picked goes in that lane at the playhead');
    G.head = 4; const f2 = G.tlAdd(2); ok(f2 && f2.track === 2 && f2.start === 4, 'even over a clip already there (on one lane they transition)');
    G.head = 3; ok(G.tlAdd().track === 0, 'with no lane it goes in the lowest lane with room, as before');
    ok(G.lane === null && G.tlFocusLane(1) && G.lane === 1 && G.tlFocusLane(1) && G.lane === null, 'picking the picked lane again clears it');
    ok(G.tlFocusLane(3) && G.lane === 3 && G.tlFocusLane(2, false) && G.lane === 2 && G.tlFocusLane(2, false) && G.lane === 2, 'picking another lane moves to it; a pick that doesn\'t toggle keeps it');
    ok(G.tlFocusLane(null) && G.lane === null && !G.tlFocusLane(4) && !G.tlFocusLane(-1) && G.lane === null, 'null clears it, and there is no V0 or V5');
    G.TL.clips = []; G.head = 0;
  }
  // adding a visualizer to a lane (the lane's + button, or dragging it from the list)
  {
    G.TL.clips = []; G.head = 0;
    const v = G.tlAddVis('molten', 1, 2, 5);
    ok(v && v.track === 2 && v.start === 5 && v.look.layers.length === 1 && v.look.layers[0].st.scene === 'molten' && v.look.layers[0].st.bank === 1 && v.look.layers[0].blend === 0, 'a visualizer goes into the lane picked, at the time given, on its preset');
    ok(near(v.end - v.start, 2*G.stepLoopSec(v)) && /Molten sculpture/.test(v.name) && G.sel === v && G.head === v.end && v.look.layers[0].st.aspect === undefined, 'two of its loops long, named, selected, with the playhead at its end');
    ok(G.tlAddVis('molten', 99, 0, 0).look.layers[0].st.bank === 0, 'a preset that isn\'t there falls back to the first');
    ok(G.tlAddVis('molten', 0, 1, 1e9).end === G.TL_LONGEST, 'a drop past the hour still fits inside it');
    const n = G.TL.clips.length;
    ok(G.tlAddVis('nope', 0, 0, 0) === null && G.tlAddVis('molten', 0, 7, 0) === null && G.tlAddVis('molten', 0, -1, 0) === null && G.TL.clips.length === n, 'unknown visualizers and lanes are refused, changing nothing');
    const keep = G.TL.clips.slice(); while(G.TL.clips.length < G.TL_MAX) G.TL.clips.push(v);
    ok(G.tlAddVis('molten', 0, 0, 0) === null && G.TL.clips.length === G.TL_MAX, 'and nothing is added past 60 clips'); G.TL.clips = keep;
    ok(JSON.parse(mem['gradientForms.timeline.v1']).clips.some(x => x.look.layers[0].st.scene === 'molten'), 'it is saved');
    G.TL.clips = []; G.head = 0;
  }

  // wiring
  ok(/if\(playing && !recording && tlPlay\) tlTick\(dt\);/.test(fnSource('tick')) && /else if\(playing && !recording\)\{ const prev = phase;/.test(fnSource('tick')), 'the render loop lets the timeline set the look and phase while it plays');
  ok(/if\(tlPlay\) t = tlStatus\(\) \+ ' · ' \+ t;/.test(fnSource('statusText')), 'the time readout shows where the timeline is');
  ok(/if\(TL_BLANK\)\{ gl\.bindFramebuffer\(gl\.FRAMEBUFFER, OUT_FB\);[^\n]*gl\.clearColor\(0, 0, 0, 1\); gl\.clear\(gl\.COLOR_BUFFER_BIT\); return; \}/.test(fnSource('draw')), 'draw() shows black in a gap');
  ok(/xfDrawLook\(xf\.from, set\[0\]\.fb, xf\.from\.ph \?\? ph, now\)/.test(fnSource('xfLevel')), 'a crossfade draws its outgoing look at that look\'s own phase when it has one');
  ok(/EXP.timeline = !!tlPlay/.test(fnSource('openExport')) && /if\(tlPlay\) tlStop\(true\);/.test(fnSource('stageGo')), 'opening Export preserves the timeline; the stage takes over from it');
  ok(/if\(!TL_OVER\.length \|\| !drawTlOver\(ph, now\)\)[\s\S]*drawRack\([\s\S]*drawGrade\(\);[\s\S]*drawFlyerOverlay\(ph\);/.test(fnSource('draw')) && /tlOverScenes\(\)\)\)\) return;/.test(fnSource('draw')), 'draw() lays the blended lanes over the picture, once their shaders are ready');
  const tov = fnSource('drawTlOver'), dst = fnSource('drawStack');
  ok(/if\(TL_BLANK\)\{[^\n]*\}\s*else drawTlBase\(ph, now\);/.test(tov) && /drawStack\(c\.ph, now, \{fb: base\.fb, tex: base\.tex, blend: o\.blend, op\}\)/.test(tov) && /tlFBs\[\(i \+ 1\) % 2\]/.test(tov), 'the picture under the lanes (black in a gap) is drawn first, then each lane over it, in turn');
  ok(/let base = over \? over\.tex : null;/.test(dst) && /Object\.assign\(\{\}, now1, \{opacity: \(\+now1\.opacity\)\*over\.op\}, k === 0 \? \{blend: over\.blend\} : null\)/.test(dst) && /compositeLayer\(P\.layer, base, k === 0 && !over,/.test(dst) && /if\(!over && !layered\(\)\)/.test(dst), 'a lane\'s clip blends its bottom layer with the lane\'s mode, every layer at the clip\'s opacity');
  {
    const r = fnSource('tlRender');
    ok(/<button class="tlLaneB" data-lane="\$\{tr\}" aria-pressed="\$\{tr === tlLane \? 'true' : 'false'\}"[^>]*>V\$\{tr \+ 1\}<\/button>/.test(r), 'each lane\'s label is a button that picks the lane, and says when it is picked');
    ok(/class="tlLane\$\{TL\.lanes\[track\] \? ' bl' : ''\}\$\{track === tlLane \? ' cur' : ''\}"/.test(r) && /<div class="\$\{tr === tlLane \? 'cur' : ''\}">/.test(r), 'the picked lane\'s row and gutter are highlighted');
    ok(/tlLane !== null \? `<span class="tlCtx">Working in <b>V\$\{tlLane \+ 1\}<\/b>/.test(r) && /<button id="tlLaneClear"[^>]*aria-label="Stop working in V\$\{tlLane \+ 1\} \(Esc\)"/.test(r), 'the header says which lane you are working in, with a button to leave it');
    ok(/q\('#tlAddB'\)\.onclick = \(\)=>\{ tlAdd\(tlLane \?\? undefined\);/.test(r) && /\+ Add current look\$\{tlLane !== null \? ` to V\$\{tlLane \+ 1\}` : ''\}/.test(r), 'Add current look goes to the picked lane, and says so');
    ok(/<button class="tlLanePlus" data-lane="\$\{tr\}"[^>]*aria-label="Add a visualizer to V\$\{tr \+ 1\}"/.test(r) && /\.tlLanePlus'\)\.forEach\(b => b\.onclick = \(\)=>tlPickOpen\(\+b\.dataset\.lane, b\)\)/.test(r), 'each lane has a + button that opens a picker for it');
    const pk = fnSource('tlPickOpen');
    ok(/tlFocusLane\(track, false\)/.test(pk) && /layerAddSearch\(box, ul, \(vis, p\) => \{ tlAddVis\(vis, p, track, t0\);/.test(pk) && /cur\.onclick = \(\) => \{ tlHead = t0; tlAdd\(track\);/.test(pk), 'the picker adds the current look or a searched visualizer to that lane, at the playhead');
    ok(/const visDrag = e => !!e\.dataTransfer && \[\.\.\.e\.dataTransfer\.types\]\.includes\('text\/x-gf-vis'\);/.test(r) && /ln\.ondragover = e => \{ if\(!visDrag\(e\)\) return; e\.preventDefault\(\);/.test(r) && /ln\.ondrop = e => \{ if\(!visDrag\(e\)\) return; e\.preventDefault\(\); e\.stopPropagation\(\);[^\n]*tlAddVis\(vis, \+p, \+ln\.dataset\.track, tlDropTime\(e\)\)/.test(r), 'a visualizer dropped on a lane goes there at the drop time; other drops (files) are left to the page');
    const bp = fnSource('buildPresetList');
    ok(/li\.draggable = true;/.test(bp) && /li\.ondragstart = e => \{ e\.dataTransfer\.setData\('text\/x-gf-vis', sc \+ ':' \+ pi\);/.test(bp), 'visualizers in the list can be dragged (onto a timeline lane)');
    ok(/<span class="tlZone"[^`]*\$\{\(z\.e - z\.s\)\*pps >= 48 \? `<button class="tlZoneB" data-i="\$\{TL\.clips\.indexOf\(z\.inc\)\}" aria-label="\$\{esc\(xfLabel\(z\.inc\.trans\)\)\} from \$\{esc\(z\.out\.name\)\} to \$\{esc\(z\.inc\.name\)\}, \$\{tlFmt\(z\.e - z\.s\)\}\. Click to change"/.test(r), 'a transition is labelled with its kind where there is room, as a button');
    ok(/\(c\.keys \|\| \[\]\)\.map\(\(k, j\) => `<button class="tlKey" data-k="\$\{j\}" style="left:\$\{tlClamp\(\(k\.t - c\.off\)\*pps, 4, Math\.max\(4, \(c\.end - c\.start\)\*pps - 4\)\)\}px"/.test(r), 'a clip shows a diamond for each of its keyframes, where it falls (kept clear of its edges)');
    ok(/\.tlKey\{position:absolute;[^}]*z-index:3/.test(html) && /\.tlH\{position:absolute;[^}]*z-index:2/.test(html), 'diamonds sit above the trim handles, so a key at either end can be clicked');
    ok(/thin dashed lines: where its loop repeats/.test(r), 'a clip\'s tooltip explains its loop lines');
    ok(/<label class="tlTransL"[^>]*>Comes in with <select id="tlTransB" \$\{tlZoneAt\(sel\) \? '' : 'disabled title="Only clips on the same lane overlap with a transition"'\}/.test(r) && />Edit timing &amp; keys…<\/button>/.test(r), 'the selected clip\'s transition says what it is for (and when it can\'t apply); its editor says what it edits');
    const pdn = fnSource('tlPointerDown');
    ok(/if\(e\.target\.closest\('\.tlZoneB, \.tlKey'\)\) return;/.test(pdn) && /\.tlZoneB'\)\.forEach\(b => b\.onclick = \(\) => tlZonePop\(TL\.clips\[\+b\.dataset\.i\], b\)\)/.test(r) && /\.tlKey'\)\.forEach\(k => k\.onclick = \(\) => \{ const c = TL\.clips\[\+k\.closest\('\.tlBlk'\)\.dataset\.i\]; tlSel = c; editClipTiming\(c, c\.keys\[\+k\.dataset\.k\]\); \}\)/.test(r), 'clicking a transition label opens its picker; clicking a keyframe opens the editor at that key');
    ok(/function editClipTiming\(c, focusKey\)/.test(script) && /if\(k===focusKey\)\{ row\.classList\.add\('focus'\);/.test(fnSource('editClipTiming')), 'the editor opens on the key that was clicked');
    ok(/const at = anchor && anchor\.getBoundingClientRect\(\);\s*const t0 = tlHead;[^\n]*\n\s*tlFocusLane\(track, false\);/.test(pk) && /const at = anchor && anchor\.getBoundingClientRect\(\);\s*tlSel = c; tlRender\(\);/.test(fnSource('tlZonePop')), 'popovers measure their button before the dock re-renders (else they open in the corner)');
    const zp = fnSource('tlZonePop');
    ok(/tlZoneAt\(c\)/.test(zp) && /sel\.onchange = \(\) => \{ c\.trans = sel\.value; saveTl\(\);/.test(zp) && /Drag either clip's edge to change it/.test(zp), 'the transition picker changes the kind and says how to change its length');
    {
      const hs = script.indexOf('const TL_HELP'), he = script.indexOf('function tlHelp(');
      const help = hs >= 0 && he > hs ? vm.runInNewContext(script.slice(hs, he) + ';TL_HELP', {}) : [];
      const md = fs.existsSync(path.join(__dirname, '..', 'docs', 'timeline.md')) ? fs.readFileSync(path.join(__dirname, '..', 'docs', 'timeline.md'), 'utf8') : '';
      const heads = help.map(h => h[0]);
      ok(heads.length === 12 && heads.every(h => md.includes('\n## ' + h + '\n')) && (md.match(/\n## /g) || []).length === 12, `the in-app timeline help and docs/timeline.md have the same twelve sections (${heads.join(' | ')})`);
      ok(help.every(h => typeof h[1] === 'string' && h[1].length > 80) && /Lanes stack like layers/.test(heads[0]) && /Working in a lane/.test(heads[1]), 'each section says something, starting with how lanes stack');
      ok(/<button id="tlHelpB"[^>]*aria-label="How the timeline works"[^>]*>\?<\/button>/.test(r) && /q\('#tlHelpB'\)\.onclick = \(\)=>tlHelp\(true\);/.test(r), 'the timeline has a ? button that opens its help');
      ok(/github\.com\/geoff-maddock\/gradient-forms\/blob\/main\/docs\/timeline\.md/.test(fnSource('tlHelp')) && /showModal\(\)/.test(fnSource('tlHelp')), 'the help opens as a dialog and links to the same page in the repo');
    }
    ok(/\.tlLaneB'\)\.forEach\(b => b\.onclick = \(\)=>\{ tlFocusLane\(\+b\.dataset\.lane\); tlDock\.querySelector\(`\.tlLaneB\[data-lane="\$\{b\.dataset\.lane\}"\]`\)\?\.focus\(\); \}\)/.test(r) && /lc\.onclick = \(\)=>\{ tlFocusLane\(null\); tlDock\.focus\(\{preventScroll: true\}\); \}/.test(r), 'picking or leaving a lane keeps the focus in the timeline (the dock re-renders), so Esc reaches it');
    ok(/if\(e\.key === 'Escape' && typeof tlLane !== 'undefined' && tlLane !== null\)\{ tlFocusLane\(null\);[^\n]*return; \}/.test(script.slice(script.indexOf("window.addEventListener('keydown'"))), 'Esc anywhere on the page also leaves the lane (after Overview and Live have had theirs)');
    ok(/pop\.style\.bottom = Math\.max\(4, innerHeight - r\.top \+ 4\) \+ 'px';/.test(fnSource('tlPopup')) && !/pop\.style\.top =/.test(fnSource('tlPopup')), 'popovers sit above their button and grow upward as their list opens (not over the transport)');
    ok(/const t0 = tlHead;/.test(pk) && /onclick = \(\) => \{ tlHead = t0; tlAdd\(track\);/.test(pk) && /tlAddVis\(vis, p, track, t0\)/.test(pk) && /at \$\{tlFmt\(t0\)\}/.test(pk), 'the picker adds at the time it shows, even while the timeline plays on');
    ok(/focus\(\{preventScroll: true\}\);\s*d\.scrollTop = 0;/.test(fnSource('tlHelp')), 'the help opens at its top');
    ok(/e\.preventDefault\(\); if\(tlLane !== null\)\{ tlFocusLane\(null\); tlDock\.focus\(\{preventScroll: true\}\); \}/.test(script) && /tlFocusLane\(null\); if\(document\.activeElement === document\.body\) tlDock\?\.focus\(\{preventScroll: true\}\); return;/.test(script) && /const done = \(\) => \{ tlPickClose\(\); if\(tlPlay\) tlShow\(tlHead\); tlRender\(\); tlDock\.focus\(\{preventScroll: true\}\); \};/.test(pk), 'after leaving a lane or picking from the picker, the focus is back in the timeline (so a second Esc and Delete work)');
    ok(/\.tlPickCur'\);\s*cur\.onpointerdown = e => e\.preventDefault\(\);/.test(pk), 'pressing Current look keeps the focus in the picker (Safari doesn\'t focus buttons, which would close it first)');
    ok(/Dip to black dips to that lane instead/.test(fnSource('tlZonePop')) && !/play as a crossfade/.test(script) && !/play as a crossfade/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'timeline.md'), 'utf8')), 'the picker, help and docs say what Dip does on an upper lane, and no longer that every kind is a crossfade there');
    ok(/lay\(o\.from, m0\.fb, o\.from\.op\); lay\(o, m1\.fb, o\.op\); xfMix\(m0\.tex, m1\.tex, to, o\.kind, o\.k\);/.test(tov) && /xfMix\(base\.tex, m1\.tex, to, 'fade', o\.op\)/.test(tov), 'a transition on an upper lane blends the picture with the outgoing clip into the picture with the incoming one');
    ok(/TL_FADE < 1/.test(fnSource('drawTlBase')) && /TL_BLANK, TL_FADE, xfade/.test(fnSource('startExport')) && /TL_FADE = 1;/.test(fnSource('startExport')) && /tlMixFBs\.length = tlDimFB\.length = /.test(script), 'the base dims while it fades; an export keeps and restores it; a lost context drops its buffers');
    ok((fnSource('buildPresetList').match(/li\.draggable = true;/g) || []).length === 2 && /setData\('text\/x-gf-vis', f\.sc \+ ':' \+ f\.i\)/.test(fnSource('buildPresetList')), 'favourites can be dragged onto a lane too, on their own preset');
    ok(/if\(TL\.clips\.length >= TL_MAX\)\{ const p = tlPopup\([^\n]*TL_FULL/.test(pk) && /if\(wasFull\) tlDock\.querySelector\('\.tlInfo'\)\.textContent = TL_FULL;/.test(r), 'a full timeline says so, in the picker and on a drop');
    ok(/lanes:sanitizeLanes\(o\.timeline\.lanes,o\.timeline\.v\)/.test(fnSource('parseProject')) && /TL=\{v:2, [^\n]* lanes:p\.lanes, \.\.\.p\.marks\};/.test(fnSource('openProject')) && /tlLane=null;/.test(fnSource('openProject')), 'an opened project migrates its lanes by its own version, and leaves any picked lane');
    const kd = script.slice(script.indexOf('tlDock.onkeydown = e=>{'), script.indexOf('tlBtn.onclick'));
    ok(/if\(e\.key === 'Escape' && !e\.target\.matches\('input, select'\)\)\{[^\n]*if\(tlLane !== null\)\{ tlFocusLane\(null\); tlDock\.focus\(\{preventScroll: true\}\); \} else if\(tlSel\)\{ tlSel = null; tlRender\(\); \} else return;[^\n]*e\.stopPropagation\(\);/.test(kd), 'Esc in the timeline leaves the lane first, then the clip, without reaching the page\'s own keys');
  }
  ok(/tlSetLane\(\+el\.dataset\.track, \+el\.value\); if\(tlPlay\) tlShow\(tlHead\);/.test(fnSource('tlRender')) && /\$\{tr \? `<select data-track/.test(fnSource('tlRender')), 'each lane above V1 has its blend mode beside it');
  ok(/histRecord\(\);\s*tlEdited\(\);/.test(fnSource('saveHash')), 'every saved change to the look reaches the timeline');
  ok(/<div id="stage">[\s\S]*<\/div>\s*<div id="tlDock" hidden tabindex="-1" aria-label="Timeline"><\/div>\s*<div id="audioBar"[\s\S]*?<\/div>\s*<div id="transport">/.test(html) && /<button id="tlBtn"[^>]*>Timeline<\/button>/.test(html), 'the timeline docks under the picture, above the transport, opened from its button');
  const rd = fnSource('tlRender'), pd = fnSource('tlPointerDown');
  ok(/<b>\$\{esc\(sel\.name\)\}<\/b>/.test(rd) && /<span class="tlBlkN">\$\{esc\(c\.name\)\}<\/span>/.test(rd) && /title="\$\{esc\(c\.name\)\}/.test(rd) && /from \$\{esc\(z\.out\.name\)\} to \$\{esc\(z\.inc\.name\)\}/.test(rd), 'clip names are escaped everywhere they show');
  ok(/const track = TL_TRACKS - 1 - k;/.test(rd) && /const tr = TL_TRACKS - 1 - k; return `<div class="\$\{tr === tlLane \? 'cur' : ''\}"><button class="tlLaneB"/.test(rd), 'the top lane is drawn at the top');
  ok(/tlMove\(c, s, o\.track - Math\.round\(\(ev\.clientY - y0\)\/TL_LANE_H\)\)/.test(pd) && /tlTrim\(c, 'l'/.test(pd) && /tlTrim\(c, 'r', snap \? tlSnap\(t, tg\.concat\(tlLoopMarks\(c,/.test(pd), 'dragging moves a clip in time and between lanes, and its ends trim it (the end snapping to loop ends too)');
  ok(/const dt = \(ev\.clientX - x0\)\/pps, snap = SETTINGS\.tlSnap && !ev\.altKey/.test(pd) && /if\(moved\)\{ saveTl\(\); if\(tlPlay\) tlShow\(tlHead\);/.test(pd), 'snapping can be turned off or skipped with Alt; a drag saves when it ends');
  ok(/if\(!blk\)\{\s*const at = [^\n]*\s*tlSeek\(at\(e\)\);\s*cv\.onpointermove = ev=>tlSeek\(at\(ev\)\);/.test(pd), 'clicking or dragging on the ruler or an empty lane moves the playhead');
  ok(/if\(!v\)\{ tlStop\(\); tlLane = null; \}/.test(fnSource('tlOpen')), 'closing the timeline stops it, putting back your look, and leaves the lane');
  ok(/if\(moved\)\{ saveTl\(\); if\(tlPlay\) tlShow\(tlHead\); tlRender\(\); \}\s*else if\(mode\[0\] === 'f'\) tlRender\(\);\s*else tlEditClip\(c\);/.test(pd) && !/tlLastDown|dblclick/.test(pd), 'clicking a clip (without dragging it) loads it to tweak; a drag doesn\'t');
  ok(/\(e\.key === 'Delete' \|\| e\.key === 'Backspace'\) && tlSel && !e\.target\.matches\('input, select'\)/.test(script), 'Delete removes the selected clip (not while typing)');
}

/* point visualizers (#224): Picture dust, Strange attractors and the Dust effect draw hundreds of thousands
   of points, each a closed-form function of its index and the loop's phase (09f-points.js) */
section('points');
{
  const S = R.SCENES, PTS = ['pictureDust', 'attractors', 'fxDust'];
  // the integrator: RK4 on a system with a known answer (a circle), through the run-in and the path
  R.ATTRACTORS.push({name: 'circle', dt: .01, x0: [1, 0, 0], axes: [0, 1, 2], f: (s, x, y, z, o) => { o[0] = -y; o[1] = x; o[2] = 0; }});
  const circ = R.attractorRaw(R.ATTRACTORS.length - 1, 0, 2000); R.ATTRACTORS.pop();
  let cerr = 0;
  for (let i = 0; i < 2000; i += 37) { const tt = (R.ATTR_RUNIN + i + 1)*.01; cerr = Math.max(cerr, Math.abs(circ[i*4] - Math.cos(tt)), Math.abs(circ[i*4 + 1] - Math.sin(tt)), Math.abs(circ[i*4 + 3] - 1)); }
  ok(cerr < 1e-5, `the path is RK4: a circle stays on the circle within 1e-5 after 8000 steps (${cerr.toExponential(2)})`);
  // ... and each step of the Lorenz path agrees with the same system integrated 20 times finer from the step before
  // (over a short stretch: a chaotic system multiplies any difference over the run-in's 30 time units)
  {
    const raw = R.attractorRaw(0, 0, 40), A = R.ATTRACTORS[0], o = [0, 0, 0];
    const inv = [0, 0, 0]; A.axes.forEach((a, c) => inv[a] = c);
    let [x, y, z] = inv.map(c => raw[c]); const h = A.dt/20;
    const step = () => { const k = [[], [], [], []], at = (s, d) => [x + s*d[0], y + s*d[1], z + s*d[2]];
      A.f(0, x, y, z, k[0] = [0, 0, 0]); A.f(0, ...at(h/2, k[0]), k[1] = [0, 0, 0]); A.f(0, ...at(h/2, k[1]), k[2] = [0, 0, 0]); A.f(0, ...at(h, k[2]), k[3] = [0, 0, 0]);
      for (let c = 0; c < 3; c++) o[c] = (k[0][c] + 2*k[1][c] + 2*k[2][c] + k[3][c])/6; x += h*o[0]; y += h*o[1]; z += h*o[2]; };
    let lerr = 0;
    for (let i = 1; i < 40; i++) { for (let q = 0; q < 20; q++) step(); const v = [x, y, z]; for (let c = 0; c < 3; c++) lerr = Math.max(lerr, Math.abs(raw[i*4 + c] - v[A.axes[c]])/(1 + Math.abs(v[A.axes[c]]))); }
    ok(raw && lerr < 1e-4, `the Lorenz path matches a 20× finer integration (rel. error ${lerr.toExponential(2)})`);
  }
  // every attractor at every shape: a finite path (never the fallback), normalised to [-1, 1] with its widest axis
  // filling it, speeds 0 … 1, and a real orbit (not a point it settled on)
  ok(S.attractors.params.find(p => p[0] === 'attractor')[3] === R.ATTRACTORS.length - 1 && R.ATTRACTORS.length === 7, 'the attractor list and its control match (7)');
  for (let k = 0; k < R.ATTRACTORS.length; k++) for (const s of [-1, -.5, 0, .5, 1]) {
    const nm = `${R.ATTRACTORS[k].name} at shape ${s}`, L = 8192;
    ok(R.attractorRaw(k, s, L) !== null, `${nm}: the path stays finite`);
    const P = R.attractorPath(k, s, L).f32;
    let fin = true, lo = 1, hi = -1, sp = 0, wid = 0;
    const mn = [1, 1, 1], mx = [-1, -1, -1];
    for (let i = 0; i < L; i++) for (let c = 0; c < 4; c++) { const v = P[i*4 + c]; if (!Number.isFinite(v)) fin = false; if (c < 3) { lo = Math.min(lo, v); hi = Math.max(hi, v); mn[c] = Math.min(mn[c], v); mx[c] = Math.max(mx[c], v); } else sp = Math.max(sp, v); }
    for (let c = 0; c < 3; c++) wid = Math.max(wid, mx[c] - mn[c]);
    const tail = P.slice((L - 2000)*4), tl = [0, 1, 2].map(c => { let a = Infinity, b = -Infinity; for (let i = 0; i < 2000; i++) { a = Math.min(a, tail[i*4 + c]); b = Math.max(b, tail[i*4 + c]); } return b - a; });
    ok(fin && lo >= -1 - 1e-6 && hi <= 1 + 1e-6 && Math.abs(wid - 2) < 1e-5 && Math.abs(sp - 1) < 1e-6, `${nm}: normalised (range ${lo.toFixed(3)} … ${hi.toFixed(3)}, widest ${wid.toFixed(3)}, top speed ${sp})`);
    ok(Math.max(...tl) > .2, `${nm}: still moving at the end (not settled on a point)`);
  }
  const bad = R.attractorPath(99, 7, 1024), good = R.attractorPath(6, 1, 1024);
  ok(bad.f32.length === 4096 && bad.h === 2 && good.f32.every(Number.isFinite), 'an out-of-range attractor or shape is clamped');
  // the seamless loop: particle i at s*(i + phase*m) mod L, m whole: at phase 1 the set of points is phase 0's
  for (const [N, sp] of [[80000, .004], [4000, .05], [400000, .0005], [999, .0123]]) {
    const L = 512*512, s = L/N, m = Math.max(1, Math.floor(sp*N + .5)), at = (i, ph) => s*(((i + ph*m) % N + N) % N);
    const a = Float64Array.from({length: N}, (_, i) => at(i, 0)).sort(), b = Float64Array.from({length: N}, (_, i) => at(i, 1)).sort();
    let d = 0; for (let i = 0; i < N; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
    ok(Number.isInteger(m) && d < 1e-6*L, `the attractor's loop closes: ${N} particles at speed ${sp} end on the same set of points (${d})`);
  }
  const ag = S.attractors.glsl;
  ok(/float L = uPtsDataSize\.x\*uPtsDataSize\.y, s = L\/N, mv = max\(1\., floor\(u_speed\*N \+ \.5\)\);/.test(ag) && /float x = s\*mod\(fi \+ uPhase\*mv, N\) - j\*u_gap/.test(ag), 'the shader moves each particle a whole number of places per loop');
  ok(/smoothstep\(0\., edge, w\)\*smoothstep\(L, L - edge, w\)/.test(ag), 'points fade where the path wraps round from its end to its start');
  ok(/T\*floor\(u_turns \+ \.5\)/.test(ag) && /uPhase\*floor\(u_flow \+ \.5\)/.test(ag), 'the attractor turns and its colours flow whole cycles per loop');
  const dg = S.pictureDust.glsl;
  for (const [re, what] of [[/u = fract\(uPhase\*cyc \+ u_stagger\*h3\)/, "each point's clock"], [/cyc = floor\(u_cycles \+ \.5\)/, 'cycles'], [/ws = floor\(u_wanderSpeed \+ \.5\)/, 'wander'],
      [/T\*floor\(u_turns \+ \.5\) \+ u_sway\*sin\(T\*floor\(u_swayCycles \+ \.5\)\)/, 'turns and sway'], [/uPhase\*floor\(u_flow \+ \.5\)/, 'colour flow']])
    ok(re.test(dg) && re.test(S.fxDust.glsl), `Picture dust and Dust: ${what} run whole cycles per loop`);
  ok(/fade = m > \.5 && m < 1\.5 \? 1\. - smoothstep\(\.5, 1\., e\)/.test(dg), 'smoke has faded out before its clock wraps it back home');
  // counts: whole numbers, clamped to the budget, a thinned overview keeps the brightness
  for (const id of PTS) for (const prm of [{count: 16}, {count: 1024}, {count: 256.6}, {particles: 400, trail: 24}, {particles: 4.4, trail: 1.6}, {particles: 80, trail: 6}]) {
    const p = Object.assign(Object.fromEntries(S[id].params.map(d => [d[0], d[5]])), prm), c = R.pointsCount(S[id], p), th = R.pointsCount(S[id], p, true);
    ok(Number.isInteger(c.n) && Number.isInteger(c.per) && c.per >= 1 && c.per <= 64 && c.n >= 1 && c.n*c.per <= R.POINTS_MAX && c.gain === 1, `${id} ${JSON.stringify(prm)}: ${c.n}×${c.per} points, whole and within the budget`);
    const n0 = Math.round(1000*(id === 'attractors' ? +p.particles : +p.count)), per0 = id === 'attractors' ? Math.round(+p.trail) : 1;
    ok(c.per === Math.max(1, per0) && c.n === Math.min(Math.floor(R.POINTS_MAX/c.per), Math.max(1, n0)), `${id} ${JSON.stringify(prm)}: as many points as the controls ask (${c.n}×${c.per})`);
    ok(Number.isInteger(th.n) && Math.abs(th.n*th.gain - c.n) < 1e-6 && th.n <= Math.ceil(c.n/4), `${id} ${JSON.stringify(prm)}: the overview draws a quarter as bright ×${th.gain.toFixed(2)}`);
  }
  ok(R.pointsCount({points: {count: () => [1e9, 1e3]}}, {}).per === 64 && R.pointsCount({points: {count: () => [1e9, 1e3]}}, {}).n*64 <= R.POINTS_MAX && R.pointsCount({points: {count: () => [0, 0]}}, {}).n === 1 && R.pointsCount({points: {count: () => [NaN, NaN]}}, {}).per === 1, 'huge, zero or broken counts are clamped');
  // the vertex shader: no fragment-only words reach it
  const pre = R.pointsPrelude();
  ok(!/gl_FragCoord|out vec4 fragColor/.test(pre) && /^#version 300 es/.test(pre), "the points' vertex-shader prelude has no gl_FragCoord or fragColor");
  vm.runInContext(script.match(/const IMAGE_LIB = [^\n]*\n/)[0], ctx);
  for (const id of PTS) {
    const sc = S[id], [vs, fs] = R.pointsSources(id), body = vs.slice(vs.indexOf('#define POINTS_VS'));
    const vsOnly = body.replace(/#ifndef POINTS_VS[\s\S]*?#endif/g, '');
    ok(/#ifndef POINTS_VS\s*\n[\s\S]*vec3 image\(vec2 p\)[\s\S]*#endif/.test(sc.glsl) && !/vec3 image\(/.test(vsOnly), `${id}: image() is left out of the vertex shader`);
    ok(!/gl_FragCoord|fwidth|dFd[xy]|\btexture\(|background\(|fragColor/.test(vsOnly), `${id}: the vertex shader uses no fragment-only functions (textureLod / texelFetch only)`);
    ok(/bool pointAt\(int id, out vec2 q, out float size, out vec4 col\)/.test(sc.glsl) && vs.includes(R.POINTS_VS_MAIN) && vs.includes(R.POINTS_LIB) && /precision/.test(fs), `${id}: pointAt and the points' main are put together`);
    ok(sc.points.keys.every(k => sc.params.some(p => p[0] === k)) && sc.points.cpu.every(k => sc.points.keys.includes(k)), `${id}: its point settings are its own controls`);
    for (const k of sc.points.keys) ok(R.tgtInfo(id, 'p.' + k) === null, `${id}.${k} is not a motion target (it rebuilds the points)`);
    ok(R.BANKS[id] && R.BANKS[id].length === 6 && R.MOTION_BANKS[id] && R.MOTION_BANKS[id].length === 6, `${id}: six presets and six motion sets`);
  }
  ok(/uint x = uint\(i\)\*0x9E3779B9u/.test(R.POINTS_LIB) && /float\(x >> 8\)\/16777216\./.test(R.POINTS_LIB), "points' hashes are integer hashes (a float hash repeats long before a million points)");
  ok(S.pictureDust.image && !S.attractors.image && S.fxDust.kind === 'fx' && /src\(p\)\*u_under/.test(S.fxDust.glsl) && /textureLod\(uSrc, uv, 0\.\)/.test(S.fxDust.glsl), 'Picture dust reads the picture, Dust the layers below');
  ok(S.attractors.points.dataKey({attractor: 2.2, shape: .1234}) === 'attractor:2:0.123' && S.attractors.points.data({attractor: 1, shape: 0}).f32.length === 512*512*4, 'the attractor path is built per attractor and shape (and cached by both)');
  for (const n of ['Sand bloom', 'Dust globe', 'Butterfly nebula'])
    ok(R.SCENE_DEFS.some(s => s.name === n) && R.STARTER_GROUPS.some(g => g[1].includes(n)), `the starter scene ${n} exists and is grouped`);
  // engine wiring (12-render.js, 10-webgl.js, 12b-context.js)
  const draw = fnSource('drawSceneRaw');
  ok(/sc\.points \? POINTS_LIB : ''/.test(fnSource('buildSource')), "a points scene's own program reads the points");
  ok(draw.indexOf('pointsPass(P.pts, st, sc, set)') > 0 && draw.indexOf('pointsPass(P.pts') < draw.indexOf('gl.useProgram(pr)') && draw.indexOf("gl.bindTexture(gl.TEXTURE_2D, FX_SRC)") < draw.indexOf('pointsPass('), 'the points are drawn first, with the stack below already bound');
  ok(/if\(pts\)\{ gl\.activeTexture\(gl\.TEXTURE7\); gl\.bindTexture\(gl\.TEXTURE_2D, pts\);[^\n]*i1\('uPts', 7\);/.test(draw) && /if\(sim \|\| pts\)\{ for\(const u of \[gl\.TEXTURE6, gl\.TEXTURE7\]\)/.test(draw), 'the points are read on unit 7 and unbound after');
  ok(/PTS_FB\.length = 0; PTS_DATA\.clear\(\); ptsVAO = null;/.test(fnSource('forgetGLResources')), 'a restored context rebuilds the points buffers');
  ok(/pts: sc\.points \? pointsStart\(id\) : null/.test(fnSource('startProgram')) && /pointsFinish\(P\.pts\)/.test(fnSource('finishProgram')), 'the points program compiles with the scene and fails with it');
}

section('metamorphoses');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const figures=R.sceneMatches('metamorphoses',defs,groups).map(h=>defs[h.i].layers.find(l=>l.vis==='boneOracle').p);
  ok(figures.map(p=>p.mutation).sort().join()==='1,2,3','each mutation has a starter');
  ok(figures.every(p=>p.cowl && p.ritual===1 && p.maw>=0 && p.maw<=1),'each starter awakens with a valid jaw setting');
  const legacy=R.sanitizeState({scene:'boneOracle',p:{cowl:2,ritual:1}}).p;
  ok(legacy.mutation===0 && legacy.maw===0,'older characters keep their silhouette');
}

section('dark vestments');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const figures=R.sceneMatches('dark vestments',defs,groups).map(h=>defs[h.i].layers.find(l=>l.vis==='boneOracle').p);
  ok(figures.map(p=>p.cuirass).sort().join()==='1,2,3','all three armour styles have starters');
  ok(figures.every(p=>p.cowl && p.cape===p.cuirass && p.billow===1),'each hood has a matching cape');
  const legacy=R.sanitizeState({scene:'boneOracle',p:{cowl:2}}).p;
  ok(legacy.cape===0 && legacy.cuirass===0,'older looks keep original costumes');
}

section('conjurations');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const found=R.sceneMatches('conjurations',defs,groups).map(h=>defs[h.i]);
  const figures=found.map(s=>s.layers.find(l=>l.vis==='boneOracle').p);
  ok(figures.map(p=>p.familiar).sort().join()==='1,2,3','all three companions have starters');
  ok(figures.every(p=>p.magic===p.familiar && p.trigger===1),'conjurations demonstrate three looping spells');
  const legacy=R.sanitizeState({scene:'boneOracle',p:{cowl:1,familiar:2,spell:.8}}).p;
  ok(legacy.magic===0 && legacy.trigger===0 && legacy.spell===.8,'older books retain continuous sparks');
  ok(figures.every(p=>p.cowl && p.spell===1),'companions have a hooded caster and spell light');
  ok(R.sanitizeState({scene:'boneOracle',p:{cowl:1}}).p.familiar===0,'legacy figures have no companions');
}

section('dark revelations');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const found=R.sceneMatches('dark revelations',defs,groups).map(h=>defs[h.i]);
  ok(found.length===3,'three transformations are searchable');
  ok(new Set(found.map(s=>s.layers.find(l=>l.vis==='boneOracle').p.seal)).size===3,'each scene has a distinct circle');
  ok(R.sanitizeState({scene:'boneOracle',p:{cowl:1}}).p.seal===0,'older hoods start without a circle');
  for(const scene of found){
    const body=scene.layers.find(l=>l.vis==='boneOracle').p;
    ok(body.cowl>0 && body.cycles===1 && body.ritual===(scene.name==='Green hunger'?1:2),scene.name+' loops once');
  }
  ok(R.sanitizeState({scene:'boneOracle',p:{cowl:1}}).p.ritual===0,'legacy hoods keep transformations off');
}

section('hooded coven');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const found=R.sceneMatches('hooded coven',defs,groups).map(h=>defs[h.i]);
  ok(found.length===6,'all six coven scenes are searchable');
  for(const scene of found){
    const body=scene.layers.filter(l=>l.vis==='boneOracle');
    ok(body.length===1 && body[0].p.cowl>0,scene.name+' has one hooded body');
    for(const l of scene.layers){
      const st=R.stateFromEntry(R.BANKS[l.vis][l.preset||0],l.preset||0);
      const p={...st.p,...l.p};
      for(const [id,,lo,hi] of R.SCENES[l.vis].params)
        ok(p[id]>=lo && p[id]<=hi,scene.name+' in range '+l.vis+'.'+id);
    }
  }
  const old=R.sanitizeState({scene:'boneOracle',p:{veil:.9,face:2}});
  ok(!old.p.cowl && !old.p.hover && !old.p.hit && old.p.veil===.9 && old.p.face===2,'older shrouds retain their motion and head');
}

section('spectral realms');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const scenes=R.sceneMatches('spectral realms',defs,groups).map(h=>defs[h.i]);
  ok(scenes.length===3,'all three spectral realms are searchable');
  const settings=new Set();
  for(const scene of scenes){
    const air=scene.layers.filter(l=>l.vis==='phantomAir');
    ok(air.length>0,scene.name+' includes editable atmosphere');
    for(const l of scene.layers){
      const state=R.stateFromEntry(R.BANKS[l.vis][l.preset||0],l.preset||0);
      const p={...state.p,...l.p};
      for(const [id,,lo,hi] of R.SCENES[l.vis].params)
        ok(p[id]>=lo && p[id]<=hi,scene.name+' in range '+l.vis+'.'+id);
      if(l.vis==='underworld') settings.add(p.realm);
      if(['underworld','phantomAir'].includes(l.vis))
        ok(state.bg.mode===2 && !l.key && !l.blend,scene.name+' uses transparent '+l.vis);
    }
  }
  ok(settings.has(0) && settings.has(1),'both environments have starters');
  const bank=R.BANKS.phantomAir;
  for(const id of ['fog','power','embers']){
    ok(bank.some(b=>b.bg.mode===2 && b.p[id]>0 && ['fog','power','embers'].every(k=>k===id || b.p[k]===0)),id+' has an isolated overlay');
  }
}

section('ritual gestures');
{
  const defs=R.SCENE_DEFS, groups=R.groupScenes(defs,[],R.STARTER_GROUPS,[],[]);
  const scenes=R.sceneMatches('ritual gestures',defs,groups).map(h=>defs[h.i]);
  ok(scenes.length===3,'three ritual gestures are searchable');
  const heads=new Set(), grips=new Set(), actions=new Set();
  for(const scene of scenes){
    for(const l of scene.layers){
      const state=R.stateFromEntry(R.BANKS[l.vis][l.preset||0],l.preset||0);
      const p={...state.p,...l.p};
      for(const [id,,min,max] of R.SCENES[l.vis].params)
        ok(p[id]>=min && p[id]<=max,scene.name+' in range '+l.vis+'.'+id);
      if(l.vis==='boneOracle') heads.add(p.face);
      if(l.vis!=='relicBearer') continue;
      grips.add(p.item); actions.add(p.action);
      ok(p.attach===1 && state.bg.mode===2,scene.name+' attached transparent arms');
    }
  }
  ok([4,5,6].every(id=>heads.has(id)),'cyclops, stag and moth are demonstrated');
  ok([5,6,7,8].every(id=>grips.has(id)),'open hand, flail, spear and lantern are demonstrated');
  ok([0,1,2].every(id=>actions.has(id)),'sway, strike and summon have examples');
  const old=R.sanitizeState({scene:'relicBearer',p:{item:5,side:2}});
  ok(old.p.item===5 && old.p.action===0,'old open hands retain the original gesture');
}

section('living armoury');
{
  const defs = R.SCENE_DEFS, groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const found = R.sceneMatches('living armoury', defs, groups).map(h => defs[h.i]);
  ok(found.length === 3, 'all linked figure scenes are searchable');
  for(const scene of found){
    ok(scene.layers.filter(l=>l.vis==='boneOracle').length===1, scene.name+' has one body');
    ok(scene.layers.some(l=>l.vis==='relicBearer' && l.p.attach===1), scene.name+' has attached arms');
  }
  ok(R.sanitizeState({scene:'boneOracle',p:{height:.12}}).p.body===0,'old bodies retain the mantle');
  ok(R.sanitizeState({scene:'relicBearer',p:{height:.12}}).p.attach===0,'old arms stay independent');
}

section('charnel landscapes');
{
  const defs = R.SCENE_DEFS, groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const found = R.sceneMatches('charnel landscapes', defs, groups).map(h => defs[h.i]);
  ok(found.length === 3, 'all three foreground studies are searchable');
  for(const scene of found){
    const bank = scene.layers.at(-2);
    ok(bank.vis === 'charnelBank' && scene.layers.at(-1).vis === 'fxPigment', scene.name+' paints the foreground');
    const preset = R.BANKS.charnelBank[bank.preset || 0];
    ok((bank.bg || preset.bg).mode === 2, scene.name+' keeps the sky visible');
    const params = {...preset.p,...bank.p};
    ok(scene.name === 'Basalt crossing' ? params.bones === 0 : params.bones > 0, scene.name+' skull density');
  }
}

section('night altarpieces');
{
  const defs = R.SCENE_DEFS, groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const found = R.sceneMatches('night altarpieces', defs, groups).map(h => defs[h.i]);
  ok(found.length === 5, 'all five night altarpieces are searchable');
  const old = R.sanitizeState({scene:'thornWings',p:{span:.81}});
  ok(old.p.kind === 0 && old.p.span === .81, 'saved bat wings retain their silhouette');
  const wings = new Set();
  for(const scene of found){
    scene.layers.forEach((layer,i)=>{
      const preset = layer.preset || 0;
      const st = R.stateFromEntry(R.BANKS[layer.vis][preset], preset);
      const p = {...st.p,...layer.p};
      if(layer.vis === 'thornWings') wings.add(p.kind);
      if(i && !R.isFx(layer.vis)) ok((layer.bg || st.bg).mode === 2, scene.name+' clear overlay '+layer.vis);
      for(const [id,,lo,hi] of R.SCENES[layer.vis].params)
        ok(p[id]>=lo && p[id]<=hi,scene.name+' in range '+layer.vis+'.'+id);
      for(const id of Object.keys(layer.p || {}))
        ok(id in st.p,scene.name+' known control '+layer.vis+'.'+id);
    });
  }
  ok(wings.has(1) && wings.has(2), 'both new wing forms have examples');
  ok(R.SCENES.fxMarks.glsl.includes('srcLumLod(p, 0.)'), 'mark brightness has a stable mip level inside conditional shading');
}

section('ritual armoury');
{
  const defs = R.SCENE_DEFS;
  const groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const found = R.sceneMatches('ritual armoury',defs,groups).map(h => defs[h.i]);
  ok(found.length === 5, 'armoury starters are searchable');
  const old = R.sanitizeState({scene:'boneOracle',p:{horn:.37}});
  ok(old.p.face === 0 && old.p.horn === .37, 'older masks keep the original skull');
  const items = new Set();
  for(const scene of found){
    for(const layer of scene.layers.filter(l=>l.vis==='relicBearer')){
      const st = R.stateFromEntry(R.BANKS.relicBearer[layer.preset || 0], layer.preset || 0);
      const p = Object.assign({},st.p,layer.p);
      items.add(p.item);
      ok((layer.bg || st.bg).mode === 2,scene.name+' has transparent arms');
      for(const [id,,lo,hi] of R.SCENES.relicBearer.params)
        ok(p[id]>=lo && p[id]<=hi,scene.name+' in range '+id);
      // Project the arm chain across the silent and full-bass gesture.
      const bass = R.MOTION_BANKS.relicBearer[layer.mo]?.mods.find(m=>m.tgt==='p.splay' && m.wave==='aBass');
      const range = R.SCENES.relicBearer.params.find(d=>d[0]==='splay');
      for(const gain of [0,1]){
        let inside=true;
        for(let i=0;i<288;i++){
          const t=2*Math.PI*i/288, lift=p.lift*Math.sin(t*p.beats);
          const a=p.splay+lift+gain*(bass?.amt||0)*(range[3]-range[2]);
          const b=a+Math.max(.06,Math.min(3.06,p.bend-.36*lift));
          const x=p.root+p.upper*Math.sin(a)+p.lower*Math.sin(b);
          const y=p.height+p.breath*Math.sin(2*t)-p.upper*Math.cos(a)-p.lower*Math.cos(b);
          inside &&= Math.abs(x)+.065 < scene.aspect && Math.abs(y)+.065 < 1;
        }
        ok(inside,scene.name+' keeps the grip in frame at bass '+gain);
      }
    }
  }
  ok(items.size===6,'starters demonstrate five weapons and the open hand');
}

section('paint workshop');
{
  const defs = R.SCENE_DEFS;
  const groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const workshop = groups.find(g => g.name === 'Paint workshop');
  ok(workshop.items.length === 6, 'six workshop scenes are browsable');
  for(const i of workshop.items){
    const layers = defs[i].layers;
    const fx = layers.findIndex(l => l.vis === 'fxPigment');
    ok(fx>0 && layers[fx].key === 0 && layers[fx].blend === 0, defs[i].name + ' paints an existing stack at normal blend');
    for(const l of layers){
      const state = R.stateFromEntry(R.BANKS[l.vis][l.preset || 0], l.preset || 0);
      for(const [id,,lo,hi] of R.SCENES[l.vis].params){
        const v = l.p?.[id] ?? state.p[id];
        ok(v >= lo && v <= hi, defs[i].name+' in range '+l.vis+'.'+id);
      }
    }
  }
  const vesper = defs.find(d=>d.name==='Vesper host').layers.map(l=>l.vis);
  ok(vesper.slice(-3).join() === 'fxPigment,vigil,forkFire','flames and strikes remain above the oil');
  const old = R.sanitizeState({scene:'boneOracle',p:{horn:.54}});
  ok(old.p.horn===.54 && !old.p.wind && !old.p.broken && !old.p.yaw && !old.p.veil, 'saved skull poses preserve their silhouette');
  ok(!R.sanitizeState({scene:'watchBriar',p:{}}).p.bind, 'existing eye arrangements remain unconnected');
}

section('painted rituals');
{
  const defs = R.SCENE_DEFS;
  const group = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []).find(g => g.name === 'Painted rituals');
  ok(group.items.length === 5, 'five painted compositions are available');
  const waves = new Set();
  for(const i of group.items){
    const scene = defs[i];
    for(const [n,l] of scene.layers.entries()){
      const look = R.BANKS[l.vis][l.preset || 0];
      ok(((l.bg || look.bg).mode === 2) === (n > 0), scene.name + ' uses one ground and transparent overlays');
      const st = R.stateFromEntry(look, l.preset || 0);
      for(const [id,,min,max] of R.SCENES[l.vis].params){
        const value = l.p?.[id] ?? st.p[id];
        ok(value >= min && value <= max, scene.name + ' in range ' + id);
      }
      if(scene.name === 'Choir of ashes') for(const m of R.MOTION_BANKS[l.vis][l.mo].mods) waves.add(m.wave);
    }
  }
  for(const w of ['aBass','aMid','aTreble','aOnset']) ok(waves.has(w),'choir routes '+w);
}

section('mech yard scenes');
{
  const defs = R.SCENE_DEFS, G = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []), yard = G.find(g => g.name === 'Mech yard');
  ok(yard && yard.items.length === 6, 'six mech scenes in their own group');
  const bots = l => l.vis === 'mechkit' || l.vis === 'mecha';
  for (const i of yard ? yard.items : []) {
    const s = defs[i], b = s.layers.filter(bots), others = s.layers.filter(l => !bots(l));
    ok(b.length >= 2 && others.length >= 2, `${s.name}: several robots with other looks round them`);
    ok(b.length <= 4, `${s.name}: no more than four raymarched robots at once`);
    ok(!bots(s.layers[0]) && b.every(l => l.blend === 0 && !l.key && (l.mask === 5 || l.bg.mode === 2)), `${s.name}: robots are solid, cut out or held to a panel`);
    ok(new Set(b.map(l => l.label)).size === b.length && s.layers.every(l => l.label), `${s.name}: every layer is named`);
  }
  ok(yard && ['Red sun duel', 'Squad cards', 'Neon patrol'].every(n => new Set(defs.find(d => d.name === n).layers.filter(bots).map(l => l.vis)).size === 2), 'three scenes mix Mech kit with Mecha');
  ok(/SCENE_BG_COVER/.test(R.SCENES.mechkit.glsl) && /cover = gBgCover;/.test(script) && /gBgCover = u_shadow/.test(R.SCENES.mechkit.glsl), 'a transparent Mech kit layer keeps its shadow in one pass');
}

section('motion graphics');
{
  const defs = R.SCENE_DEFS, groups = R.groupScenes(defs, [], R.STARTER_GROUPS, [], []);
  const found = R.sceneMatches('motion graphics', defs, groups).map(hit => defs[hit.i]);
  for(const name of ['Butterfly switch','Carbon carousel','Parts manifest','Arc discharge','Violet relay']){
    const scene = found.find(d => d.name === name);
    ok(scene && scene.layers.at(-1).vis === 'registration', name + ' is searchable with editable framing');
    if(!scene) continue;
    const top = scene.layers.at(-1);
    ok((top.bg || R.BANKS.registration[top.preset || 0].bg).mode === 2 && !top.key && !top.blend,
       name + ' overlays marks without covering the artwork');
  }
  const old = R.sanitizeState({scene:'cutup',p:{shards:13}});
  ok(old.p.shards === 13 && old.p.shardShape === 0 && old.p.shardRamp === 0, 'saved collages keep flat kite shards');
  ok(R.SCENES.kineticStamps.kicks && R.BANKS.kineticStamps[0].p.sync === 0, 'stamp recuts default to the export clock');
  for(const id of ['kineticStamps','registration']){
    ok(R.BANKS[id].some(pr => pr.bg.mode === 2), id + ' has a ready-to-layer preset');
  }
}

section('specimen sheet and beat recut (#225)');
{
  const sc = R.SCENES.specimen, g = sc.glsl, fx = R.SCENES.fxRecut, fg = fx.glsl;
  const strip = s => s.replace(/\/\/.*$/gm, '');
  const gc = strip(g), fc = strip(fg), P = (s, id) => s.params.find(d => d[0] === id);
  ok(sc && sc.kind === '2d' && sc.kicks === true && R.VIS_ORDER.includes('specimen'), 'Specimen sheet is a 2D visualizer that hears live kicks');
  ok(fx && fx.kind === 'fx' && fx.kicks === true && R.isFx('fxRecut'), 'Beat recut is an effect layer that hears live kicks');
  // the glyph kit: shared, mirrored, lines in pixels
  ok(g.startsWith(R.GLYPH_LIB) && /const GLYPH_LIB = `/.test(script), 'the glyph kit is a shared library the scene includes');
  ok(/float glyph\(vec2 u, vec2 b, float s\)\{\s*u\.x = abs\(u\.x\);/.test(gc), 'glyphs are mirrored left to right before anything is drawn');
  const parts = ['gpFrame', 'gpRails', 'gpRings', 'gpGrille', 'gpChain', 'gpStruts', 'gpBarrel', 'gpChevrons', 'gpHorn', 'gpTicks', 'gpPill'];
  ok(parts.every(n => new RegExp(`float ${n}\\(vec2 u, vec2 b, float s\\)`).test(gc)) && /const float GK_PARTS = 11\.;/.test(gc), 'eleven parts in the kit');
  ok(parts.every((n, i) => gc.includes(i < 10 ? `if(t < ${i + 1}.) return ${n}(u, b, s);` : `return ${n}(u, b, s);`)), 'each part has its own number in gkPart');
  ok(/gkPx = 2\.\/\(uRes\.y\*max\(uZoom, \.01\)\); gkLw = gkPx\*u_line\*\.5;/.test(gc), 'lines are measured in pixels, so they stay crisp at any size and zoom');
  // whole-number params are rounded (or only compared with a half) in the shader
  for (const [s, src] of [[sc, gc], [fx, fc]]) for (const d of s.params.filter(d => d[6] === R.I)) {
    const id = d[0], rx = new RegExp(`floor\\(u_${id} \\+ \\.5\\)|u_${id} [<>] [0-9]*\\.5\\b`);
    ok(rx.test(src), `${s.name}: ${id} is a whole number in the shader`);
  }
  // CPU ports of the slot layout and the recut clock (uSeed 0)
  const fr = x => x - Math.floor(x);
  const hash11 = p => { p = fr(p*.1031); p *= p + 33.33; p *= p + p; return fr(p); };
  const slot = (p, lo, hi, o) => {
    let id = 1; lo = lo.slice(); hi = hi.slice();
    for (let k = 0; k < Math.min(7, Math.floor(o.levels + .5)); k++) {
      const sz = [hi[0] - lo[0], hi[1] - lo[1]];
      const h1 = hash11(id*.913 + o.layout*17.3 + 1.1), r = .3 + .4*hash11(id*1.371 + o.layout*9.7 + 4.3);
      const vert = sz[0] > sz[1]*2.5 || (sz[1] < sz[0]*2.5 && h1 < o.colBias*(k < 2 ? 1.25 : .55));
      if ((vert ? sz[0] : sz[1])*Math.min(r, 1 - r) < o.minSlot) break;
      const a = vert ? 0 : 1, m = lo[a] + sz[a]*r;
      if (p[a] < m) { hi[a] = m; id = id*2; } else { lo[a] = m; id = id*2 + 1; }
    }
    return {id, lo, hi};
  };
  ok(gc.includes('float h1 = hash11(id*.913 + lay*17.3 + 1.1), r = .3 + .4*hash11(id*1.371 + lay*9.7 + 4.3);')
    && gc.includes('bool vert = sz.x > sz.y*2.5 || (sz.y < sz.x*2.5 && h1 < u_colBias*(k < 2 ? 1.25 : .55));')
    && gc.includes('if((vert ? sz.x : sz.y)*min(r, 1. - r) < u_minSlot) break;')
    && /if\(p\.x < m\)\{ hi\.x = m; id = id\*2\.; \} else \{ lo\.x = m; id = id\*2\. \+ 1\.; \}/.test(gc)
    && /if\(p\.y < m\)\{ hi\.y = m; id = id\*2\.; \} else \{ lo\.y = m; id = id\*2\. \+ 1\.; \}/.test(gc), 'the shader splits slots as the port does');
  let tiled = true, minOk = true, many = true;
  for (const layout of [0, 3, 7, 11, 21, 40]) for (const [levels, minSlot] of [[6, .06], [4, .02], [7, .1]]) {
    const o = {layout, levels, colBias: .75, minSlot}, A = 9/16, lo = [-A + .05, -.95], hi = [A - .05, .95], rects = new Map();
    for (let j = 0; j < 90; j++) for (let i = 0; i < 60; i++) {
      const p = [lo[0] + (i + .5)/60*(hi[0] - lo[0]), lo[1] + (j + .5)/90*(hi[1] - lo[1])], s = slot(p, lo, hi, o);
      if (!(p[0] >= s.lo[0] && p[0] <= s.hi[0] && p[1] >= s.lo[1] && p[1] <= s.hi[1])) tiled = false;
      const key = s.lo.concat(s.hi).join();
      if (rects.has(s.id) && rects.get(s.id) !== key) tiled = false;
      rects.set(s.id, key);
    }
    const rs = [...rects.values()].map(k => k.split(',').map(Number));
    const area = rs.reduce((a, r) => a + (r[2] - r[0])*(r[3] - r[1]), 0);
    if (Math.abs(area - (hi[0] - lo[0])*(hi[1] - lo[1])) > 1e-9) tiled = false;   // no overlaps, no holes
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
      const x = Math.min(rs[a][2], rs[b][2]) - Math.max(rs[a][0], rs[b][0]), y = Math.min(rs[a][3], rs[b][3]) - Math.max(rs[a][1], rs[b][1]);
      if (x > 1e-9 && y > 1e-9) tiled = false;
    }
    if (rs.some(r => Math.min(r[2] - r[0], r[3] - r[1]) < minSlot - 1e-9)) minOk = false;
    if (levels >= 6 && rs.length < 8) many = false;
  }
  ok(tiled, 'the slots tile the sheet: every point in exactly one slot, with no gaps or overlaps');
  ok(minOk, 'no slot is thinner than the smallest slot setting');
  ok(many, 'six levels of splits give a sheet of many slots');
  // the recut clock: the latest step at or before now that recut this slot (steps wrap, so the loop is seamless)
  const step = (id, now, S, change, hold) => {
    if (hash11(id*.731 + 5.3) < hold) return 0;
    for (let k = 0; k < 24; k++) { const st = ((now - k) % S + S) % S; if (hash11(id*1.917 + st*.6131 + 2.7) < change) return st + 1; }
    return 0;
  };
  ok(gc.includes('if(hash11(id*.731 + 5.3) < u_hold) return 0.;') && gc.includes('float st = mod(now - float(k), S);')
    && gc.includes('if(hash11(id*1.917 + st*.6131 + 2.7) < u_change) return st + 1.;'), 'the shader recuts slots as the port does');
  ok(/return u_sync > \.5 && uKickN >= 0\. \? mod\(uKickN, S\) : floor\(fract\(uPhase\)\*S\);/.test(gc), 'steps come from the loop, or from live kicks when asked');
  let cuts = 0, tot = 0, held = true, still = true, every = true;
  for (let id = 1; id < 400; id++) for (let now = 0; now < 16; now++) {
    const a = step(id, now, 16, .3, .25), b = step(id, (now + 15) % 16, 16, .3, .25);
    if (hash11(id*.731 + 5.3) < .25) { if (a !== 0) held = false; } else { tot++; if (a !== b) cuts++; }
    if (step(id, now, 16, 0, 0) !== 0) still = false;
    if (step(id, now, 16, 1, 0) !== now + 1) every = false;
  }
  ok(Math.abs(cuts/tot - .3) < .05, `about the change share of slots recut each step (${(cuts/tot).toFixed(3)})`);
  ok(held && still && every, 'held slots never change, no change keeps every slot, and full change recuts every slot each step');
  ok(step(5, 0, 16, .3, 0) === step(5, 16 % 16, 16, .3, 0) && [3, 9, 77].every(id => step(id, 0, 16, .3, 0) === step(id, ((0 - 16) % 16 + 16) % 16, 16, .3, 0)), 'the first step of the loop sees the cuts made at its end');
  ok(/spNoise\(float salt\)\{\s*float S = max\(1\., floor\(u_noiseSteps \+ \.5\)\), blk = max\(1\., u_noiseBlock\*uRes\.y\/1080\.\);/.test(gc) && gc.includes('floor(fract(uPhase)*S)*7.31'), 'the margin noise is blocks of pixels that flicker on whole steps');
  // frieze mode
  ok(/if\(!patched\)\{ if\(m > \.5\) q\.x = abs\(q\.x\); if\(m > 1\.5\) q\.y = abs\(q\.y\); \}/.test(gc), 'the frieze mirrors left to right, then top to bottom, except inside patches');
  ok(/T\*dr/.test(gc) && /float dr = floor\(u_wireDrift \+ \.5\);/.test(gc), 'wires drift whole cycles per loop');
  ok(/vec3 image\(vec2 p\)\{[\s\S]*if\(u_mode < \.5\)\{[\s\S]*\} else \{\s*float a;\s*ink = frInk\(p, a\);/.test(gc), 'mode 2 draws the frieze collage');
  ok(/if\(ink > \.3 && ink < \.6\) ink \*= u_grey;/.test(gc), 'grey panels fade with the grey setting');
  ok(/vec2 cell = floor\(q\*1\.6 \+ lay\), f = fract\(q\*1\.6 \+ lay\);/.test(gc) && /pal\(u_accentPos \+ frShard\*u_shardSpread\)/.test(gc) && /frShard = hash12\(cell \+ 11\.\);/.test(gc), 'shards are mirrored with the bands, each with its own tint');
  // Beat recut
  ok(/float rcNow\(\)\{ float N = max\(1\., floor\(u_steps \+ \.5\)\); return u_sync > \.5 && uKickN >= 0\. \? mod\(uKickN, N\) : floor\(fract\(uPhase\)\*N\); \}/.test(fc), 'cuts fall on whole steps per loop, or on live kicks');
  ok(/if\(hash11\(st\*\.6131 \+ 2\.7\) < u_cutShare \|\| float\(k\) >= N - 1\.\) return st;/.test(fc) && fc.includes('float st = mod(now - float(k), N);'), 'a crop holds until the next cut, across the loop seam');
  ok(/q = p\/z \+ \(h\.yz - \.5\)\*2\.\*A\*u_pan\*\(1\. - 1\.\/z\);/.test(fc), 'crops wander but stay inside the frame');
  ok(/vec3 h = hash33\(vec3\(cut, 3\.1, 9\.7\)\);/.test(fc), 'each cut picks its own crop');
  ok(/if\(hash11\(now\*1\.37 \+ 5\.3\) < u_blackout\) col = vec3\(0\.\);/.test(fc), 'a share of steps black out');
  ok(/smoothstep\(t - \.12 - w, t - \.12 \+ w, l\) \+ \.5\*smoothstep\(t \+ \.12 - w, t \+ \.12 \+ w, l\)/.test(fc), '1-bit with grey has three levels');
  // kicks reach the shader live, never in exports
  ok(/function kickCount\(\)\{ return recording \? recording\.kicks \?\? -1 : audioActive\(\) \? AUDIO\.hits : -1; \}/.test(script) && /if\(sc\.kicks\)\{ f\('uLoopSec', loopSecondsNow\(\)\); f\('uKickN', kickCount\(\)\); f\('uKickAge', kickAge\(\)\); if\(loc\.uKickAges\) gl\.uniform4fv\(loc\.uKickAges, kickAges\(\)\); \}/.test(script), 'kick scenes get the live kick count, and none while exporting');
  ok(/AUDIO\.lastHit = now; AUDIO\.hits\+\+; /.test(script), 'each detected beat counts one kick');
  // presets, motion sets and starters
  for (const id of ['specimen', 'fxRecut']) {
    const B = R.BANKS[id], ids = R.SCENES[id].params.map(d => d[0]);
    ok(B.length === 6 && R.MOTION_DEFS[id].length === 6, `${id}: six presets and six motion sets`);
    ok(B.every(p => Object.keys(p.p).every(k => ids.includes(k))), `${id}: presets only set its own params`);
    ok(R.MOTION_DEFS[id].every(m => m.split('|')[1].split(';').every(t => { const [ns, k] = t.trim().split(' ')[0].split('.'); return ns === 'm' || ids.includes(k); })), `${id}: every motion set moves its own params`);
  }
  const B = R.BANKS.specimen;
  ok(B.every(p => p.g.invert === 0), 'Specimen sheet presets set invert off');
  ok(B[0].name === 'Calculate' && B[0].p.mode === 0 && B[3].name === 'Frieze collage' && B[3].p.mode === 1 && B[2].p.symmetric === 1, 'presets: Calculate, an altar sheet and frieze collages');
  ok(R.SCENES.specimen.params.every(d => d[0] in B[0].p), 'the base preset sets every param');
  ok(B.filter(p => p.p.shards > 0).every(p => p.p.accentPos >= .05 && p.p.accentPos + p.p.shardSpread <= .95), 'shard tints stay off the ink colour at the ends of the palette');
  const S1 = R.SCENE_DEFS.find(s => s.name === 'Mirror corridor'), S2 = R.SCENE_DEFS.find(s => s.name === 'Sheet over collage');
  ok(S1 && S1.layers.map(l => l.vis).join() === 'specimen,fxRecut,fxKaleido' && S1.layers[2].preset === 4, 'Mirror corridor: a sheet, recut, then a four-way kaleidoscope');
  ok(S2 && S2.layers.map(l => l.vis).join() === 'specimen,specimen' && S2.layers[1].blend === 3, 'Sheet over collage: a printed sheet multiplied over a frieze');
  const grp = n => R.STARTER_GROUPS.find(gr => gr[1].includes(n));
  ok(grp('Mirror corridor') && grp('Sheet over collage'), 'both starters are listed');
}

/* 80. explore combinations (#229) */
section('explore combinations (#229)');
{
  const store = {};
  const c = {console, performance, localStorage: {getItem: k => store[k] === undefined ? null : store[k], setItem(k, v){ if(store.blocked) throw new Error('quota'); store[k] = v; }}, document: {}, window: {}};
  vm.createContext(c);
  vm.runInContext(script.slice(0, cut) + morphKind +
    `;let histRestoring = false, morph = null, phase = 0, playing = false; function tlRender(){}
    function cancelMorph(){ morph = null; } function buildPresetList(){} function buildPanel(){} function resize(){} function saveHash(){} function setPlaying(v){ playing = v; } function syncTextUI(){}
    const mixHex = (a, b, k)=>{ const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v,i)=>v + (y[i]-v)*k)); };\n` +
    script.slice(script.indexOf('const PARAM_GROUPS'), script.indexOf("// with the scene's values p, a lens scene")) +
    looksCode +
    script.slice(script.indexOf("const STAGE_KEY"), script.indexOf('// the picture on screen now')) +
    tlCode + tlSavedCode +
    script.slice(script.indexOf('const EX_N'), script.indexOf('/* drawing: each tile')) +
    script.match(/const IMAGE_LIB = [^\n]*\n/)[0] + fnSource('buildSource') +
    ';SETTINGS.sets = SETS.map(s => s.id); globalThis.X = {setSets: l => { SETTINGS.sets = l; }, EX_PATTERNS, EX_STEERERS, exPatterns, exSteerers, exSteererOf, steerTargets, steerOf, EX, EX_N, EX_GENS_MAX, EX_DIRS, EX_BLENDS, exOk, exForms, exTexts, exFxList, exRandomCombo, exValid, exVary, exChildren, exRandomise, exNudge, exStart, exExplore, exShuffle, exRestart, exBack, exJump, exBaseOk, exBaseName, exBased, bankList, exLookOk, exFromLook, exFrame, exMove, exInRange, exLabel, exFeatures, exScore, exChoose, exFinish, exPoolN, EX_POOL, LAYER_DEFS, exCur, exPush, exSave, exToTl, exToStage, exName, exGroups, paramGroup, PARAM_GROUPS, SCENES, isFx, BLENDS, layerProps, newLayer, sanitizeState, clone, USER_SCN, USCN_KEY, MY_GROUP, TL, STAGE, STAGE_MAX, PICK_ORDER, groupOf, BOTTOM};', c);
  const X = c.X, J = JSON.stringify;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const r = rng(229);
  // the pools
  { const all = X.exForms().length;
    X.setSets(['essentials']); ok(X.exForms().length < all && X.exForms().length >= 6 && X.exFxList().length === 0, 'combinations draw on the sets that are on');
    X.setSets(['machines']); ok(X.exForms().length === all && X.exPatterns().length > 2, 'a set too small to combine falls back to every form');
    for(let i = 0; i < 40; i++) ok(X.exValid(X.exRandomCombo(rng(i))), 'and still makes valid combinations');
    X.setSets(R.SETS.map(s => s.id)); }
  ok(X.exForms().length > 30 && X.exFxList().length > 5 && X.exTexts().length > 3, 'combinations draw on the visualizers, effects and text visualizers');
  ok(['reactDiff', 'slimeMould', 'pictureDust', 'cutout', 'strobe'].every(id => !X.exOk(id)) && X.exOk('flower'), 'no simulations, pictures or strobing');
  ok(X.exForms().every(id => !X.isFx(id) && X.groupOf(id) !== 'text') && X.exFxList().every(X.isFx), 'forms and effects are kept apart');
  // combination rules
  const combos = Array.from({length: 400}, () => X.exRandomCombo(r));
  ok(combos.every(X.exValid), 'every new combination keeps the rules');
  const lens = new Set(combos.map(k => k.layers.length));
  ok(lens.has(2) && lens.has(3) && lens.has(4) && lens.size === 3, 'combinations have 2, 3 or 4 layers');
  const fxN = combos.map(k => k.layers.filter(l => X.isFx(l.st.scene)).length);
  ok(fxN.every(n => n <= 1) && fxN.some(n => n === 1) && fxN.some(n => n === 0), 'at most one effect, and only some combinations have one');
  ok(combos.every(k => k.layers.findIndex(l => X.isFx(l.st.scene)) < 0 || X.isFx(k.layers[k.layers.length - 1].st.scene)), 'an effect is always last');
  ok(combos.every(k => k.layers[0].blend === 0 && !k.layers[0].key && k.layers[0].opacity === 1 && !X.isFx(k.layers[0].st.scene)), 'the base is a visualizer drawn as it is');
  const blendsUsed = new Set([].concat(...combos.map(k => k.layers.slice(1).filter(l => !X.isFx(l.st.scene)).map(l => l.blend))));
  ok([...blendsUsed].every(b => X.EX_BLENDS.some(e => e[0] === b)) && blendsUsed.has(2) && blendsUsed.has(0) && blendsUsed.size >= 6, 'layers over the base use the chosen blends, Screen most');
  ok(combos.every(k => k.active === k.layers.length - 1), 'the top layer is the one selected');
  ok(combos.some(k => k.layers.some(l => X.groupOf(l.st.scene) === 'text')), 'sometimes words on top');
  ok(combos.every(k => k.layers.every(l => !('aspect' in l.st) && !('res' in l.st) && l.st.mo && !l.st.mo.on)), 'layers carry no frame shape, and their motion is off');
  ok(combos.every(k => k.layers.every((l, i) => i === 0 || l.blend !== 0 || l.key > 0 || l.st.bg.mode === 2 || X.isFx(l.st.scene))), 'a Normal layer over others keys out its darks or drops its background');
  const linkedCombo = k => k.layers.some(l => l.steer), nameOf = l => X.SCENES[l.st.scene].name;
  { const plain = combos.filter(k => !linkedCombo(k)), li = combos.filter(linkedCombo), src = k => k.layers.map(l => X.exSteererOf(l, k.layers)).find(Boolean);
    ok(plain.every(k => X.exName(k) === k.layers.map(nameOf).join(' + ')), 'a combination is named after its layers');
    ok(li.length > 120 && li.length < 280, 'about half the new combinations have one form steering another: ' + li.length);
    ok(li.every(k => k.layers.filter(l => l.steer).length === 1 && src(k)), 'and in each the steering works');
    ok(li.every(k => k.layers[0].steer && k.layers[1] === src(k) && src(k).on === false && k.layers.filter(l => l.on === false).length === 1), 'a pattern at the bottom is steered by a hidden form');
    ok(li.every(k => X.EX_PATTERNS[k.layers[0].st.scene] && X.EX_STEERERS[src(k).st.scene]), 'from the lists of patterns and forms that suit it');
    ok(li.every(k => k.layers.every(l => !l.steer || (l.steerTo.length && l.steerTo.every((t, i) => Math.abs(l['steer' + (i + 1)]) >= .05) && (!l.steerBy || X.SCENES[src(k).st.scene].kind === '3d')))), 'each steers something by enough to see, by depth only where there is depth');
    ok(li.every(k => X.exName(k).startsWith(nameOf(k.layers[0]) + ' (' + nameOf(src(k)) + ')')), 'and is named for both: ' + X.exName(li[0]));
    const fold = l => l.filter(k => k.layers.some(q => q.st.scene === 'fxFold')).length;
    ok(fold(li) > fold(plain), 'Fold goes over steered patterns most');
    ok(!li.some(k => k.layers.some(l => ['fxDust', 'fxDither', 'fxPatternInk'].includes(l.st.scene))), 'and effects that would hide the form never do');
    ok(Object.keys(X.EX_PATTERNS).every(id => X.exPatterns().includes(id) && X.EX_PATTERNS[id].every(a => a.every(([t, lo, hi]) => X.steerTargets(id).some(q => q[0] === t) && lo > 0 && hi > lo && hi <= 1))) && Object.keys(X.EX_STEERERS).every(id => X.exSteerers().includes(id)), 'everything on the lists exists and can be steered as listed');
    const no = f => { const k = JSON.parse(J(li[0])); f(k.layers); return !X.exValid(k); };
    ok(no(l => { l[1].matteId = 7; }) && no(l => { delete l[0].steer; }) && no(l => { l[0].on = false; }), 'refused: a link to nothing, a hidden layer with no use, a hidden base'); }
  // what exValid refuses
  const base = clone => JSON.parse(J(clone));
  const two = combos.find(k => !linkedCombo(k) && k.layers.length === 3 && !X.isFx(k.layers[2].st.scene));
  const withFx = combos.find(k => !linkedCombo(k) && k.layers.length === 3 && X.isFx(k.layers[2].st.scene));
  const bad = f => { const k = base(f === 1 ? withFx : two); return k; };
  let k;
  k = bad(1); k.layers.reverse(); k.layers[0].blend = 0; ok(!X.exValid(k), 'refused: an effect at the bottom');
  k = bad(1); k.layers.splice(1, 0, base(k.layers[2])); k.layers[1].st.bank = (k.layers[2].st.bank + 1) % 6; ok(!X.exValid(k), 'refused: two effects');
  k = bad(1); k.layers.push(base(two.layers[1])); k.layers[3].st.bank = (k.layers[3].st.bank + 3) % 6; if(k.layers.some((l, i) => i !== 3 && l.st.scene === k.layers[3].st.scene)) k.layers[3].st.scene = 'flower'; ok(!X.exValid(k), 'refused: an effect that is not last');
  k = bad(1); k.layers.splice(1, 1); k.active = 1; ok(!X.exValid(k), 'refused: one visualizer and an effect');
  k = bad(0); k.layers[1] = base(k.layers[0]); k.layers[1].blend = 2; ok(!X.exValid(k), 'refused: the same visualizer and preset twice');
  k = bad(0); k.layers[1].blend = 99; ok(!X.exValid(k), 'refused: an unknown blend');
  k = bad(0); k.layers[0].blend = 2; ok(!X.exValid(k), 'refused: a blended base');
  k = bad(0); k.layers[1].st.scene = 'nothing'; ok(!X.exValid(k), 'refused: a visualizer this version lacks');
  ok(!X.exValid(null) && !X.exValid({layers: []}) && X.exValid(two) && X.exValid(withFx), 'refused: junk; kept: real combinations');
  // each direction changes only what it says
  const parents = combos.slice(0, 150);
  const stOnly = l => J(Object.assign({}, l, {st: null}));
  const noP = st => J(Object.assign({}, st, {p: null}));
  const noPal = st => J(Object.assign({}, st, {pal: null}));
  const props = l => J(X.layerProps(l));
  let res = {layers: 1, presets: 1, blends: 1, params: 1, effects: 1, palette: 1, framing: 1, motion: 1, steering: 1, changed: {}};
  for(const d of X.EX_DIRS.map(x => x[0])) res.changed[d] = 0;
  for(const p of parents){
    const before = J(p);
    const L = X.exVary(p, 'layers', r), Pr = X.exVary(p, 'presets', r), Bl = X.exVary(p, 'blends', r), Pa = X.exVary(p, 'params', r), Ef = X.exVary(p, 'effects', r), Pl = X.exVary(p, 'palette', r), Fr = X.exVary(p, 'framing', r), Mo = X.exVary(p, 'motion', r), St = X.exVary(p, 'steering', r);
    if(J(p) !== before) res.mutates = 1;
    for(const [d, v] of Object.entries({layers: L, presets: Pr, blends: Bl, params: Pa, effects: Ef, palette: Pl, framing: Fr, motion: Mo, steering: St})){ if(!X.exValid(v)) res[d] = 0; if(J(v) !== before) res.changed[d]++; }
    // layers: one visualizer swapped, every layer's settings kept
    const sw = L.layers.filter((l, i) => l.st.scene !== p.layers[i].st.scene);
    if(L.layers.length !== p.layers.length || sw.length > 1 || L.layers.some((l, i) => props(l) !== props(p.layers[i]) && !(l.st.scene !== p.layers[i].st.scene)) || L.layers.some((l, i) => l.st.scene === p.layers[i].st.scene && J(l.st) !== J(p.layers[i].st))) res.layers = 0;
    if(L.layers.some((l, i) => l.st.scene !== p.layers[i].st.scene && (X.isFx(l.st.scene) || X.isFx(p.layers[i].st.scene)))) res.layers = 0;
    // presets: the same visualizers and layer settings, other presets
    if(Pr.layers.length !== p.layers.length || Pr.layers.some((l, i) => l.st.scene !== p.layers[i].st.scene || props(l) !== props(p.layers[i]))) res.presets = 0;
    if(J(Pr) !== before && !Pr.layers.some((l, i) => l.st.bank !== p.layers[i].st.bank)) res.presets = 0;
    // blends: only blend, opacity and keying of layers over the base; the pictures untouched
    if(Bl.layers.some((l, i) => J(l.st) !== J(p.layers[i].st)) || props(Bl.layers[0]) !== props(p.layers[0])) res.blends = 0;
    if(Bl.layers.some((l, i) => Object.keys(X.layerProps(l)).some(key => !['blend', 'opacity', 'key', 'soft', ...(p.layers[i].on === false ? ['on'] : [])].includes(key) && J(l[key]) !== J(p.layers[i][key])))) res.blends = 0;
    if(Bl.layers.some((l, i) => X.isFx(l.st.scene) && props(l) !== props(p.layers[i]))) res.blends = 0;
    // parameters: only sliders
    if(Pa.layers.some((l, i) => stOnly(l) !== stOnly(p.layers[i]) || noP(l.st) !== noP(p.layers[i].st))) res.params = 0;
    // effects: the visualizers below untouched
    const nf = q => J(q.layers.filter(l => !X.isFx(l.st.scene)));
    if(nf(Ef) !== nf(p)) res.effects = 0;
    // palette: the base's palette and the others' links, nothing else
    if(Pl.layers.some((l, i) => noPal(l.st) !== noPal(p.layers[i].st)) || Pl.layers.slice(1).some((l, i) => J(l.st.pal) !== J(p.layers[i + 1].st.pal))) res.palette = 0;
    if(Pl.layers.some((l, i) => Object.keys(X.layerProps(l)).some(key => !['palLink', 'palTurn'].includes(key) && J(l[key]) !== J(p.layers[i][key])))) res.palette = 0;
    if(Pl.layers.some((l, i) => i > 0 && !X.isFx(l.st.scene) && !(l.palLink >= 1))) res.palette = 0;
    // framing: only the frame (scale, offset, mask) of layers over the base; zoomed layers still cover the frame; effects only masked
    const FRAME = ['scale', 'x', 'y', 'mask', 'mPos', 'mX', 'mSize', 'mSoft', 'mInv'];
    if(Fr.layers.some((l, i) => J(l.st) !== J(p.layers[i].st)) || props(Fr.layers[0]) !== props(p.layers[0])) res.framing = 0;
    if(Fr.layers.some((l, i) => Object.keys(X.layerProps(l)).some(key => !FRAME.includes(key) && J(l[key]) !== J(p.layers[i][key])))) res.framing = 0;
    if(Fr.layers.some(l => (l.scale || 1) < 1 || Math.abs(l.x || 0) > (l.scale || 1) - 1 + 1e-9 || Math.abs(l.y || 0) > (l.scale || 1) - 1 + 1e-9)) res.framing = 0;
    if(Fr.layers.some((l, i) => X.isFx(l.st.scene) && (l.scale || 1) !== (p.layers[i].scale || 1))) res.framing = 0;
    // motion: only loop speed and start of visualizers over the base
    if(Mo.layers.some((l, i) => J(l.st) !== J(p.layers[i].st)) || props(Mo.layers[0]) !== props(p.layers[0])) res.motion = 0;
    if(Mo.layers.some((l, i) => Object.keys(X.layerProps(l)).some(key => !['rate', 'off'].includes(key) && J(l[key]) !== J(p.layers[i][key])))) res.motion = 0;
    if(Mo.layers.some((l, i) => X.isFx(l.st.scene) && props(l) !== props(p.layers[i])) || Mo.layers.some(l => !Number.isInteger(l.rate) || l.rate < 1 || l.rate > 4 || !(l.off >= 0 && l.off < 1))) res.motion = 0;
  }
  // steering: a link where there was none, or another way or form for the one there is; the pictures of the rest untouched
  for(const p of parents){
    const v = X.exVary(p, 'steering', r), was = linkedCombo(p), kept = v.layers.filter(l => l.on !== false);
    const can = p.layers.some(l => !X.isFx(l.st.scene) && X.steerTargets(l.st.scene).length);   // two point clouds or solid forms: nothing here can be steered, so nothing changes
    if((can ? !linkedCombo(v) : J(v.layers) !== J(p.layers)) || J(kept.map(l => l.st)) !== J(p.layers.filter(l => l.on !== false).map(l => l.st))) res.steering = 0;
    if(was && v.layers.length !== p.layers.length) res.steering = 0;
    if(linkedCombo(p) && !['layers', 'presets', 'params', 'effects', 'palette', 'framing', 'motion', 'blends'].every(d => { const q = X.exVary(p, d, r); return X.exSteererOf(q.layers[0], q.layers); })) res.steering = 0;
  }
  ok(res.steering, 'Steering links the layers, and every other direction keeps the link');
  ok(!res.mutates, 'varying a combination leaves it as it was');
  ok(res.layers, 'Layers swaps one visualizer for another, keeping every layer setting');
  ok(res.presets, 'Presets keeps the visualizers and layer settings and changes presets');
  ok(res.blends, 'Blends changes only blend modes, opacity and keying over the base');
  ok(res.params, 'Parameters changes only sliders');
  ok(res.effects, 'Effects leaves the visualizers below as they were');
  ok(res.palette, 'Palette gives the base a new palette and links the layers over it');
  ok(res.framing, 'Framing changes only how layers over the base are scaled, shifted and masked; zoomed ones still fill the frame and effects are only masked');
  ok(res.motion, 'Motion changes only the loop speed and start of visualizers over the base');
  ok(X.EX_DIRS.every(([d]) => res.changed[d] >= parents.length*.9), 'every direction nearly always gives something new: ' + J(res.changed));
  ok(parents.filter(p => X.exVary(p, 'effects', r).layers.some(l => X.isFx(l.st.scene)) !== p.layers.some(l => X.isFx(l.st.scene))).length > 20, 'Effects adds and removes the effect as well as changing it');
  // parameters within one group
  let grpOk = 1, grpMoved = 0;
  for(const p of parents.slice(0, 60)){
    const g = X.exGroups(p).find(x => x !== 'Shape') || 'Shape';
    const v = X.exVary(p, 'params', r, {group: g});
    v.layers.forEach((l, i) => { for(const key of Object.keys(l.st.p)) if(l.st.p[key] !== p.layers[i].st.p[key]){ grpMoved++; if(X.paramGroup(l.st.scene, X.SCENES[l.st.scene].params.find(d => d[0] === key)) !== g) grpOk = 0; } });
  }
  ok(grpOk && grpMoved > 60, 'Parameters with a group moves only that group\'s sliders');
  { const st = JSON.parse(J(two.layers[1].st)), s0 = J(st);
    ok(!X.exNudge(st, r, 'No such group', .3) && J(st) === s0 && !X.exNudge(st, r, '', 0) && J(st) === s0 && X.exNudge(st, r, '', .3) && J(st) !== s0, 'a nudge says whether any slider moved');
    const mid = () => .5; X.exNudge(st, mid, '', .3); const s1 = J(st);
    ok(!X.exNudge(st, mid, '', .3) && J(st) === s1, 'a nudge that lands every slider where it was is no move');
    const d = X.SCENES[st.scene].params.find(q => q[6] === undefined && st.p[q[0]] + q[4] < q[3]); st.p[d[0]] += d[4]*1e-9; const s2 = J(st);
    ok(!X.exNudge(st, mid, '', .3) && J(st) === s2, 'a slider a hair off its step is not moved by rounding'); }
  ok(X.exGroups(two).every(g => X.PARAM_GROUPS.includes(g)) && X.exGroups(two).length >= 1, 'the groups offered are the combination\'s own');
  ok(parents.every(p => { const v = X.exVary(p, 'params', r); return v.layers.every((l, i) => Object.entries(l.st.p).every(([key, val]) => { const d = X.SCENES[l.st.scene].params.find(q => q[0] === key); return !d || val === p.layers[i].st.p[key] || (val >= d[2] - 1e-9 && val <= d[3] + 1e-9); })); }), 'nudged sliders stay in range');
  // generations
  const ch = X.exChildren(two, 'blends', r);
  ok(ch.length === X.EX_N && J(ch[0]) === J(two) && ch[0] !== two && new Set(ch.map(J)).size === X.EX_N, 'a generation: the parent first, then different variations');
  ok(X.exStart(r) && X.exCur().tiles.length === X.EX_N && X.EX.gens.length === 1 && X.exCur().label === 'Start' && X.exCur().from === -1, 'Explore opens on a generation of new combinations');
  ok(X.exStart(r) === X.EX.gens[0] && X.EX.gens.length === 1, 'opening it again keeps the chain');
  const g1 = X.exCur(), g1s = J(g1);
  X.EX.dir = 'presets';
  const g2 = X.exExplore(3, r);
  ok(g2 && X.EX.gens.length === 2 && X.EX.idx === 1 && J(g2.tiles[0]) === J(g1.tiles[3]) && g2.from === 3 && g2.label === 'Presets', 'clicking a tile grows a generation from it, labelled with the direction');
  ok(g2.tiles.every(t => t.layers.map(l => l.st.scene).join() === g1.tiles[3].layers.map(l => l.st.scene).join()), 'the generation varies the way the direction says');
  X.EX.dir = 'params'; X.EX.group = 'Colour & shading';
  const g3 = X.exExplore(2, r);
  ok(g3.label === 'Parameters: Colour & shading', 'a group shows in the breadcrumb');
  X.EX.group = '';
  const g3s = J(g3);
  ok(X.exBack() && X.exCur() === g2 && X.exBack() && X.exCur() === g1 && J(X.exCur()) === g1s && !X.exBack(), 'Back returns to the exact earlier generations, and stops at the first');
  ok(X.exJump(2) && X.exCur() === g3 && J(g3) === g3s && !X.exJump(2) && !X.exJump(9) && !X.exJump(-1), 'the breadcrumb jumps to any generation in the chain');
  X.exJump(0); X.EX.dir = 'layers'; X.exExplore(0, r);
  ok(X.EX.gens.length === 2 && X.EX.gens[0] === g1 && X.EX.idx === 1 && X.exCur().label === 'Layers', 'exploring from an earlier generation drops the ones after it');
  ok(X.exExplore(42, r) === null && X.EX.gens.length === 2, 'no tile there, no new generation');
  for(let i = 0; i < X.EX_GENS_MAX + 5; i++) X.exPush([two], 'x');
  ok(X.EX.gens.length === X.EX_GENS_MAX && X.EX.idx === X.EX_GENS_MAX - 1, 'the chain keeps the latest generations');
  // Randomise
  ok(parents.every(p => { const v = X.exRandomise(p, 0, r); return v !== p && J(v) === J(p); }), 'Randomise at amount 0 changes nothing');
  ok(parents.every(p => { const v = X.exRandomise(p, 1, r); return X.exValid(v) && J(v) !== J(p); }), 'at amount 1 every tile becomes a new combination');
  ok(parents.filter(p => { const v = X.exRandomise(p, 1, r); return v.layers[0].st.scene === p.layers[0].st.scene; }).length < 10, 'at amount 1 even the bases change');
  const sameScenes = (a, b) => a.layers.map(l => l.st.scene).join() === b.layers.map(l => l.st.scene).join();
  const lo = parents.map(p => X.exRandomise(p, .1, r)), hi = parents.map(p => X.exRandomise(p, .9, r));
  ok(lo.every(X.exValid) && hi.every(X.exValid), 'any amount keeps the rules');
  ok(lo.filter((v, i) => sameScenes(v, parents[i])).length > hi.filter((v, i) => sameScenes(v, parents[i])).length + 30, 'a small amount mostly nudges, a large one swaps visualizers');
  ok(lo.filter((v, i) => J(v) !== J(parents[i])).length >= parents.length*.95, 'even a small amount changes the tiles');
  X.EX.gens = []; X.EX.idx = -1; X.exStart(r);
  const before = X.exCur();
  X.EX.amt = 0; ok(X.exShuffle(r) === null && X.exCur() === before && X.EX.gens.length === 1, 'Randomise at 0 adds no generation');
  X.EX.amt = 1; const sh = X.exShuffle(r);
  ok(sh && sh.label === 'New set' && X.EX.gens.length === 2 && sh.tiles.every((t, i) => J(t) !== J(before.tiles[i])) && sh.tiles.every(X.exValid), 'Randomise at 1 is a whole new set, as a generation of its own');
  X.EX.amt = .35; ok(X.exShuffle(r).label === 'Randomised 35%' && X.exBack() && X.exBack() && X.exCur() === before, 'Back undoes a randomise');
  // starting over
  { const old = X.exCur(), oldS = J(old.tiles);
    const g = X.exRestart(r);
    ok(g && X.EX.gens.length === 1 && X.EX.idx === 0 && X.exCur() === g && g.label === 'Start' && g.from === -1 && g.tiles.length === X.EX_N && g.tiles.every(X.exValid), 'Start over drops the chain and begins again from a new set');
    ok(g.tiles.every(t => !oldS.includes(J(t))) && !X.exBack(), 'the new set is new, with nothing to go back to');
    ok(X.EX.dir === 'layers' && Math.abs(X.EX.amt - .35) < 1e-9, 'Start over keeps the direction and amount you chose');
    ok(X.exRestart(r) !== g && X.EX.gens.length === 1, 'starting over again deals another set'); }
  // a basis: combinations built on one visualizer and preset
  { const base = {scene: 'flower', bank: 2}, pname = X.bankList('flower')[2].name;
    ok(X.exBaseOk(base) && X.exBaseOk({scene: 'petalVortex', bank: 0}) && X.exBaseOk({scene: 'textNeon', bank: 1}), 'a visualizer and one of its presets can be a basis');
    ok(![null, {scene: 'reactDiff', bank: 0}, {scene: 'cutout', bank: 0}, {scene: 'fxKaleido', bank: 0}, {scene: 'flower', bank: 6}, {scene: 'flower', bank: -1}, {scene: 'flower', bank: 1.5}, {scene: 'nothing', bank: 0}, {scene: 'flower'}].some(X.exBaseOk), 'but not a simulation, a picture, an effect or a preset that is not there');
    ok(X.exBaseName(base) === 'Flower · ' + pname, 'a basis is named by visualizer and preset');
    const on = Array.from({length: 120}, () => X.exRandomCombo(r, base)), bare = l => J(Object.assign({}, l, {matteId: 0})), b0 = bare(on[0].layers[0]);   // (steering from the base only gives it an id)
    ok(on.every(X.exValid) && on.every(k => bare(k.layers[0]) === b0) && on[0].layers[0].st.scene === 'flower' && on[0].layers[0].st.bank === 2, 'every combination on a basis has that preset as its untouched base');
    ok(new Set(on.map(k => J(k.layers.slice(1)))).size > 100 && on.every(k => k.layers.slice(1).every(l => l.st.scene !== 'flower' || l.st.bank !== 2)), 'the layers over it still vary, and never repeat the base');
    ok(X.exRandomCombo(r, {scene: 'reactDiff', bank: 0}).layers[0].st.scene !== 'reactDiff', 'a basis that cannot be used is ignored');
    let kept = 1, changed = {};
    for(const k of on.slice(0, 80)) for(const [d] of X.EX_DIRS){
      const v = X.exVary(k, d, r, {keepBase: true});
      if(!X.exValid(v) || bare(v.layers[0]) !== b0) kept = 0;
      if(J(v) !== J(k)) changed[d] = (changed[d] || 0) + 1;
    }
    ok(kept, 'with a basis, no direction touches the base');
    ok(X.EX_DIRS.every(([d]) => changed[d] >= 72), 'and every direction still finds something to change: ' + J(changed));
    ok(on.slice(0, 80).every(k0 => { const k = X.exVary(k0, 'palette', r, {keepBase: true}), v = X.exVary(k, 'palette', r, {keepBase: true}); return bare(v.layers[0]) === b0 && v.layers.every((l, i) => i === 0 || X.isFx(l.st.scene) || l.palLink !== k.layers[i].palLink); }), 'Palette on a basis keeps its colours and links every layer over it in a new way');
    ok(on.slice(0, 80).every(k => { const v = X.exVary(k, 'params', r, {keepBase: true, group: 'Shape'}); return bare(v.layers[0]) === b0; }), 'a slider group never reaches the base either');
    ok(on.slice(0, 60).every(k => [.1, .6, .95, 1].every(a => { const v = X.exRandomise(k, a, r, base); return X.exValid(v) && bare(v.layers[0]) === b0; })), 'Randomise at any amount keeps the basis');
    ok(on.slice(0, 60).filter(k => bare(X.exRandomise(k, .95, r).layers[0]) !== b0).length > 20, 'without one, Randomise may change the base');
    // the chain
    X.EX.gens = []; X.EX.idx = -1; X.EX.amt = .5; X.EX.dir = 'layers'; X.EX.group = '';
    const free = X.exStart(r), gb = X.exBased(base, r);
    ok(gb && X.EX.gens.length === 2 && J(gb.base) === J(base) && gb.base !== base && gb.label === 'On ' + pname && gb.from === -1 && gb.tiles.length === X.EX_N && gb.tiles.every(k => bare(k.layers[0]) === b0), 'Explore combinations on a preset: a new generation built on it');
    ok(free.base === null && X.exBack() && X.exCur() === free && X.exJump(1), 'Back returns to what you were exploring before');
    const ge = X.exExplore(4, r);
    ok(J(ge.base) === J(base) && ge.tiles.every(k => bare(k.layers[0]) === b0) && J(ge.tiles[0]) === J(gb.tiles[4]), 'exploring from it keeps the basis');
    X.EX.amt = 1; const gs = X.exShuffle(r);
    ok(J(gs.base) === J(base) && gs.tiles.every(k => bare(k.layers[0]) === b0 && X.exValid(k)) && gs.tiles.every((k, i) => J(k) !== J(ge.tiles[i])), 'Randomise keeps it, even at 1');
    const gr = X.exRestart(r);
    ok(J(gr.base) === J(base) && X.EX.gens.length === 1 && gr.tiles.every(k => bare(k.layers[0]) === b0), 'Start over keeps the basis');
    const ga = X.exBased(null, r);
    ok(ga && ga.base === null && ga.label === 'Any base' && X.EX.gens.length === 2 && ga.tiles.filter(k => bare(k.layers[0]) === b0).length < 2, '× goes back to any base, as a new generation');
    ok(X.exBased({scene: 'reactDiff', bank: 0}, r) === null && X.EX.gens.length === 2, 'a basis that cannot be used adds nothing');
    ok(X.exExplore(0, r).base === null, 'and exploring from there has no basis'); }
  // Framing and Motion always change something; new combinations are sometimes framed or moving, and stay in range
  { let fr = 1, mv = 1, fxOk = 1;
    for(let t = 0; t < 400; t++){
      const l = JSON.parse(J(two.layers[1])), b = J(l); X.exFrame(l, r, false); if(J(l) === b || !X.exInRange(l)) fr = 0;
      X.exFrame(l, r, false); X.exFrame(l, r, false);
      const m = JSON.parse(J(two.layers[1])); X.exMove(m, r); X.exMove(m, r); const mb = J(m); X.exMove(m, r); if(J(m) === mb || !X.exInRange(m)) mv = 0;
      const f = JSON.parse(J(withFx.layers[2])), fb = f.scale; X.exFrame(f, r, true); if(f.scale !== fb || J(f) === J(withFx.layers[2])) fxOk = 0;
    }
    ok(fr && mv, 'Framing and Motion always change a layer, and keep its settings within their sliders');
    ok(fxOk, 'an effect is only ever masked, never scaled');
    { const z = JSON.parse(J(two.layers[1])); Object.assign(z, {scale: 2.2, x: .3, mask: 4}); let back = 0;
      for(let t = 0; t < 200; t++){ const q = JSON.parse(J(z)); X.exFrame(q, r, false); if(q.scale === 1 && !q.x && !q.y && !q.mask) back++; }
      ok(back > 10 && back < 60, 'a framed layer sometimes goes back to plain'); }
    { const fk = l => J([l.scale, l.x, l.y, l.mask, l.mPos, l.rate, l.off]); let fm = 0;
      for(let t = 0; t < 200; t++){ const v = X.exRandomise(two, .9, r); if(fk(v.layers[1]) !== fk(two.layers[1])) fm++; }
      ok(fm > 40, 'Randomise sometimes reframes or retimes layers too'); }
    const many = Array.from({length: 300}, () => X.exRandomCombo(r)).filter(k => !linkedCombo(k)), over = many.flatMap(c => c.layers.slice(1).filter(l => !X.isFx(l.st.scene)));
    ok(over.some(l => l.scale > 1 || l.mask) && over.some(l => l.rate > 1 || l.off) && over.filter(l => l.scale === 1 && !l.mask && l.rate === 1 && !l.off).length > over.length/2 && many.every(X.exValid), 'some new combinations come framed or moving, most plain, all valid');
    const k = JSON.parse(J(two)); k.layers[1].scale = 9; const k2 = JSON.parse(J(two)); k2.layers[1].rate = 0;
    ok(!X.exValid(k) && !X.exValid(k2) && X.exValid(two), 'refused: layer settings outside their sliders'); }
  // locked layers are left alone, whatever the direction
  { const lk = JSON.parse(J(withFx)); lk.layers[1].lock = true; let kept = 1, moved = 0;
    for(let t = 0; t < 60; t++) for(const [d] of X.EX_DIRS){ const v = X.exVary(lk, d, r); if(!v.layers.some(l => J(l) === J(lk.layers[1]))) kept = 0; if(J(v) !== J(lk)) moved++; }
    ok(kept && moved > 60*(X.EX_DIRS.length - 2)*.9, 'a locked layer never changes, while the rest still vary (here Blends and Motion have nothing else to change)');
    const lb = JSON.parse(J(two)); lb.layers[0].lock = true; lb.layers[1].palLink = 3; let pal = 1;
    for(let t = 0; t < 50; t++){ const v = X.exVary(lb, 'palette', r); if(J(v.layers[0]) !== J(lb.layers[0]) || v.layers[1].palLink === lb.layers[1].palLink) pal = 0; }
    ok(pal, 'with the base locked, Palette relinks the layers over it to its colours');
    const lf = JSON.parse(J(withFx)); lf.layers[2].lock = true;
    ok(J(X.exVary(lf, 'effects', r)) === J(lf), 'a locked effect stays');
    let fxk = 1; for(let t = 0; t < 40; t++) for(const [d] of X.EX_DIRS){ const v = X.exVary(lf, d, r); if(J(v.layers[v.layers.length - 1]) !== J(lf.layers[2])) fxk = 0; }
    ok(fxk, 'whatever the direction (its sliders and mask included)');
    const all = JSON.parse(J(two)); all.layers.forEach(l => l.lock = true);
    ok(X.EX_DIRS.every(([d]) => J(X.exVary(all, d, r)) === J(all) || d === 'effects'), 'with every layer locked only an effect can be added');
    let rk = 1; for(let t = 0; t < 30; t++){ const v = X.exRandomise(lk, 1, r); if(!v.layers.some(l => J(l) === J(lk.layers[1])) || J(v) === J(lk)) rk = 0; }
    ok(rk, 'Randomise at 100% keeps a locked layer and changes the rest');
    ok(X.exLabel(lk) === X.exName(lk).split(' + ').map((n, i) => (i === 1 ? '🔒 ' : '') + n).join(' + '), 'tiles mark locked layers'); }
  // Best picks: scoring pictures
  { const w = 36, h = 64, img = fn => { const a = new Uint8Array(4*w*h); for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){ const c = fn(x, y), i = 4*(y*w + x); a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = 255; } return a; };
    const black = img(() => [0, 0, 0]), white = img(() => [255, 255, 255]);
    const base = img((x, y) => [40 + 3*y, 30, 120 + (x*5) % 100]);
    const good = img((x, y) => (x + y) % 9 < 3 ? [250, 90 + 2*y, 30] : [40 + 3*y, 30, 120 + (x*5) % 100]);
    const good2 = img((x, y) => (x + y + 4) % 9 < 3 ? [250, 90 + 2*y, 30] : [40 + 3*y, 30, 120 + (x*5) % 100]);
    const hides = img((x, y) => (x*7 + y*13) % 5 < 2 ? [250, 240, 30] : [20, 200, 220]);
    const F = (a, b = a, bs = base) => X.exFeatures([a, b], bs, w, h);
    const fg = F(good, good2), fs = F(base), fh = F(hides), fb = F(black, black, black);
    ok(fb.mean === 0 && fb.sd === 0 && fb.motion === 0 && fb.vec.length === 15 && Math.abs(F(white).mean - 1) < 1e-6, 'measures: brightness, contrast and the tile vector');
    ok(fg.motion > 0 && F(good).motion === 0 && fs.diff === 0 && fg.diff > 0 && Math.abs(fs.corr - 1) < 1e-6, 'measures: movement between moments, and change from the base alone');
    ok(fg.col > F(img(() => [128, 128, 128])).col && fg.detail > fs.detail, 'measures: colour and detail');
    ok(X.exScore(fb) === 0 && X.exScore(F(white, white, white)) === 0, 'a black or blown-out tile scores nothing');
    ok(X.exScore(fg) > X.exScore(fs) && X.exScore(fg) > X.exScore(fh) && X.exScore(fg) > X.exScore(F(good)), 'the base showing with something added (and moving) beats adding nothing or hiding it');
    ok([fg, fs, fh].every(f => X.exScore(f) >= 0 && X.exScore(f) <= 1), 'scores run 0 to 1');
    const sg = X.exScore(fg), with_ = o => X.exScore(Object.assign({}, fg, o));
    ok(with_({mean: .01}) < sg*.3 && with_({mean: .97}) === 0 && with_({mean: .5}) === sg, 'too dark or too bright counts against it');
    ok(with_({corr: 0}) < sg*.8 && with_({corr: -fg.corr}) === sg && with_({diff: 0}) < sg*.8 && with_({motion: 0}) < sg, 'a hidden base, nothing added or no movement count against it'); }
  // Best picks: choosing tiles
  { const v = k => Array.from({length: 15}, (_, i) => i === k ? 1 : 0);
    const sc = [{s: .1, v: v(0)}, {s: .9, v: v(1)}, {s: .9, v: v(1)}, {s: .85, v: v(2)}, {s: -1}, undefined, {s: .2, v: v(3)}];
    const ch = X.exChoose(sc, 5, false);
    ok(ch[0] === 1 && ch[1] === 3 && !ch.includes(4) && new Set(ch).size === 5, 'the best first, then the next best that looks different (a lookalike waits)');
    ok(J(X.exChoose(sc, 7, false).slice(-1)) === '[4]' && X.exChoose(sc, 7, true)[0] === 0, 'one that can\'t be drawn comes last; a parent stays first');
    ok(X.exChoose([undefined, {s: .5, v: v(0)}, {s: .3, v: v(1)}, {s: .05, v: v(2)}], 3, false).includes(0), 'one not scored in time counts as middling');
    X.EX.gens = []; X.EX.idx = -1; X.EX.canScore = true;
    ok(X.exPoolN() === X.EX_N*X.EX_POOL, 'with a canvas to draw on, each generation makes three times as many');
    const g = X.exStart(r);
    ok(g.pending && g.pool.length === X.EX_N*X.EX_POOL && g.tiles.length === X.EX_N && g.sc.length === g.pool.length && g.pool.every(X.exValid), 'a new generation waits while Best picks chooses');
    const pool = g.pool; g.sc = pool.map((c, i) => ({s: i/100, v: v(i % 15)}));
    ok(X.exFinish(g) && !g.pending && !g.pool && !g.sc && g.tiles.length === X.EX_N && g.tiles.every(t => pool.includes(t)) && g.tiles[0] === pool[pool.length - 1] && !X.exFinish(g), 'once scored, the strongest, most varied become the tiles');
    const ge = X.exExplore(0, r);
    ok(ge.pending && J(ge.pool[0]) === J(g.tiles[0]) && ge.pool.length === X.EX_N*X.EX_POOL && ge.parent, 'exploring from a tile makes candidates too, the tile itself first');
    ge.sc = ge.pool.map((c, i) => i === 0 ? {s: 0, v: v(0)} : {s: .5, v: v(i % 15)}); X.exFinish(ge);
    ok(J(ge.tiles[0]) === J(g.tiles[0]), 'and the tile it grew from stays first, whatever it scores');
    { const gs = X.exShuffle(r, X.EX.amt = .01); const same = gs.pool.filter((c, k) => J(c.layers.map(l => l.st.scene)) === J(ge.tiles[k % X.EX_N].layers.map(l => l.st.scene))).length;
      ok(gs.pending && gs.pool.length === X.EX_N*X.EX_POOL && same > gs.pool.length*.8, 'Randomise makes three candidates from each tile'); X.EX.amt = .5; }
    X.EX.best = false; ok(X.exPoolN() === X.EX_N && !X.exShuffle(r).pending, 'with Best picks off, tiles are made as they come');
    X.EX.best = true; X.EX.canScore = false; ok(X.exPoolN() === X.EX_N, 'and without a canvas'); X.EX.gens = []; X.EX.idx = -1; }
  // exploring from a look of yours (the Layers tab)
  { X.EX.gens = []; X.EX.idx = -1; X.EX.dir = 'blends'; X.EX.group = '';
    const prev = X.exStart(r), mine = JSON.parse(J(withFx)); mine.active = 9;
    ok(X.exLookOk(mine) && !X.exLookOk(null) && !X.exLookOk({layers: []}) && !X.exLookOk({layers: [{st: {scene: 'reactDiff'}}]}) && !X.exLookOk({layers: [mine.layers[0], {st: {scene: 'strobe'}}]}) && !X.exLookOk({layers: [{st: {scene: 'nothing'}}]}), 'Explore starts from any look but simulations, Strobe or visualizers this version lacks');
    const g = X.exFromLook(mine, r), want = J(Object.assign({}, mine, {active: 2}));
    ok(g && X.EX.gens.length === 2 && X.exCur() === g && g.parent === true && g.from === -1 && g.base === null && g.label === 'Your look: Blends', 'layers grow a generation from your look, named for the direction');
    ok(J(g.tiles[0]) === want && g.tiles[0] !== mine && new Set(g.tiles.map(J)).size === X.EX_N && g.tiles.slice(1).every(t => t.layers.every((l, i) => J(l.st) === J(mine.layers[i].st))), 'its first tile is your look as it is; the rest vary it in that direction');
    ok(mine.active === 9, 'your look itself is left as it was');
    ok(X.exBack() && X.exCur() === prev && prev.parent === false, 'Back returns to what you were exploring');
    X.exJump(1);
    const big = JSON.parse(J(mine)); big.layers.push(JSON.parse(J(two.layers[1])), JSON.parse(J(withFx.layers[2])));
    X.EX.dir = 'layers'; const gb = X.exFromLook(big, r);
    ok(gb && gb.tiles.length === X.EX_N && gb.tiles.every(t => t.layers.length === 5) && new Set(gb.tiles.map(J)).size === X.EX_N, 'even a look outside the rules for new combinations (five layers, two effects) can be explored');
    // a single visualizer becomes the basis, as it is
    const st = JSON.parse(J(two.layers[0].st)); st.p[Object.keys(st.p)[0]] += 0; st.g.seed = 77; st.aspect = 1; st.res = 2;
    const gs = X.exFromLook({active: 0, layers: [{st}]}, r);
    const sb = J(Object.assign({}, st, {aspect: undefined, res: undefined}));
    ok(gs && gs.base && gs.base.st && gs.base.scene === st.scene && gs.label === 'On your look' && X.exBaseName(gs.base) === X.SCENES[st.scene].name + ' · your look', 'a single visualizer becomes the basis, named as your look');
    ok(gs.tiles.every(t => X.exValid(t) && J(t.layers[0].st) === sb && t.layers[0].blend === 0), 'every combination keeps it exactly as it is now (no frame shape)');
    st.g.seed = 3; ok(gs.base.st.g.seed === 77 && gs.tiles[0].layers[0].st.g.seed === 77, 'the basis is a copy');
    X.EX.amt = 1; const gss = X.exShuffle(r), ge = X.exExplore(1, r), gr = X.exRestart(r);
    ok([gss, ge, gr].every(q => q.base && q.base.st && q.tiles.every(t => J(t.layers[0].st) === sb)), 'Randomise, exploring and Start over keep it');
    ok(X.exFromLook({active: 0, layers: [{st: JSON.parse(J(withFx.layers[2].st))}]}, r) === null && X.exFromLook({layers: [{st: {scene: 'slimeMould'}}]}, r) === null && X.EX.gens.length === 1, 'an effect alone or a simulation adds nothing');
    ok(X.exFromLook({active: 1, layers: [JSON.parse(J(two.layers[0])), {blend: 2, opacity: 1, st: {scene: 'reactDiff'}}]}, r) === null && X.EX.gens.length === 1, 'nor do layers with a simulation among them');
    { const own = {scene: 'flower', bank: 1, st: JSON.parse(J(two.layers[0].st))}; own.scene = own.st.scene; const gq = X.exBased(own, r); own.st.g.seed = -5; ok(gq.base.st.g.seed !== -5 && gq.base !== own, 'a generation keeps its own copy of the basis'); X.exBack(); }
    ok(!X.exBaseOk({scene: 'flower', bank: 0, st: {scene: 'maw'}}) && !X.exBaseOk({scene: 'flower', bank: 0, st: 'x'}), 'a basis state must be of its own visualizer'); }
  // saving as a scene
  const n0 = X.USER_SCN.length, sv = X.exSave(two, '  My   combo ');
  const e = X.USER_SCN[n0];
  ok(sv.ok && sv.name === 'My combo' && e.name === 'My combo' && e.group === X.MY_GROUP && X.USER_SCN.length === n0 + 1, 'Save adds it to My scenes under the name given');
  ok(J(e.layers) === J(two.layers) && e.layers !== two.layers && JSON.parse(store[X.USCN_KEY]).length === n0 + 1, 'the scene keeps every layer, as a copy, and is stored');
  const back = e.layers.map(l => { const st = X.sanitizeState(X.clone(l.st)); return st ? X.newLayer(st, X.layerProps(l)) : null; }).filter(Boolean);
  ok(back.length === two.layers.length && back.every((l, i) => J(X.layerProps(l)) === J(X.layerProps(two.layers[i])) && J(l.st) === J(two.layers[i].st)), 'a saved combination opens again as the same layers (it round-trips as a scene)');
  ok(X.exSave(two, '   ').name === X.exName(two).slice(0, 60) && X.exSave(two, 'n'.repeat(90)).name.length === 60, 'with no name it is named after its layers; names are kept short');
  store.blocked = true; ok(!X.exSave(two).ok, 'blocked storage is reported'); store.blocked = false;
  // timeline and stage
  X.exToTl(two); const {c: k0} = X.exToTl(withFx, 'data:image/jpeg;base64,AA');
  ok(X.TL.clips.length === 2 && X.TL.clips[1] === k0 && k0.start === X.TL.clips[0].end && J(k0.look) === J(withFx) && k0.look !== withFx && /3 layers/.test(k0.name) && k0.still, '+ Timeline adds it after the last clip');
  X.STAGE.slots = [];
  ok(X.exToStage(two, 'data:image/jpeg;base64,AA') && X.STAGE.slots.length === 1 && J(X.STAGE.slots[0].look) === J(two) && X.STAGE.slots[0].still.startsWith('data:image/') && X.STAGE.slots[0].trans === 'fade', '+ Stage adds it with its still');
  while(X.STAGE.slots.length < X.STAGE_MAX) X.exToStage(two);
  ok(!X.exToStage(two) && X.STAGE.slots.length === X.STAGE_MAX, 'a full stage takes no more');
  // drawing and the page
  ok(/const w = viewW\(\), h = viewH\(\)/.test(fnSource('drawStack')) && /viewW\(\), h = viewH\(\)/.test(fnSource('compositeLayer')) && /gl\.uniform2f\(loc\.uRes, w, h\)/.test(fnSource('compositeLayer')), 'a layer stack can draw into an Overview tile\'s corner');
  ok(/LAYERS = keep\.L; ACTIVE = keep\.A; S = keep\.S; OUT_FB = keep\.out/.test(fnSource('exDrawTile')) && /finally/.test(fnSource('exDrawTile')), 'drawing a tile puts the real layers back afterwards');
  ok(/programState/.test(fnSource('exDrawTile')) && /drawPending = true/.test(fnSource('exDrawTile')), 'a tile waits for its shaders');
  ok(/\['presets', 'explore', 'scenes'\]\.includes\(SETTINGS\.ovMode\)/.test(script) && /data-m="explore"/.test(html) && /id="exBar"/.test(html) && /id="exTiles"/.test(html), 'Overview has the Explore combinations mode, remembered like the others');
  ok(/if\(ovMode === 'explore'\) return;/.test(script), 'clicking between tiles in Explore does nothing');
  ok(/base: \{scene: sc, bank: i\}/.test(fnSource('overviewEntries')) && /base: \{scene: sc, bank: 0\}/.test(fnSource('overviewEntries')) && /pick: t\.pick, base: t\.base/.test(fnSource('drawOverview')), 'preset and visualizer tiles carry what they would base combinations on');
  ok(/if\(ex\) exSyncTiles\(ovTiles\); else exSyncBases\(ovTiles\);/.test(fnSource('drawOverview')) && /exBaseOk\(t\.base\)/.test(fnSource('exSyncBases')) && /exFromBase\(t\.base\); else if\(t\.pick\)\{ setOverview\(false\); t\.pick\(\); \}/.test(fnSource('exSyncBases')), 'their Explore combinations button starts from them; the rest of the tile opens them as before');
  ok(/if\(!exBased\(base\)\) return false;\s*exShow\(/.test(fnSource('exFromBase')) && /ovMode = 'explore'; SETTINGS\.ovMode = ovMode; saveSettings\(\);\s*if\(overviewOn\) syncOverviewBar\(\); else setOverview\(true\);/.test(fnSource('exShow')), 'and switches Overview to Explore, opening it if needed');
  ok(/exBased\(null\)/.test(fnSource('exCrumbs')) && /bs\.hidden = !b;/.test(fnSource('exCrumbs')), 'the bar shows the basis, with × for any base');
  ok(/g\.pending && !\(g\.parent && i === 0\) \? \{wait: true/.test(fnSource('exEntries')), 'while choosing, the tile it grew from still shows');
  ok(/if\(ex\) exScoreStep\(now\);/.test(fnSource('drawOverview')) && /if\(t\.wait\)\{ ovLabel/.test(fnSource('drawOverview')), 'Overview scores candidates each frame and labels tiles still being chosen');
  ok(/drawStack\(ph, now\); return grab\(\);/.test(fnSource('exMeasure')) && /LAYERS = \[L\[0\]\]/.test(fnSource('exMeasure')) && /gl\.readPixels\(0, 0, EX_SW, EX_SH/.test(fnSource('exMeasure')) && /LAYERS = keep\.L; ACTIVE = keep\.A; S = keep\.S; OUT_FB = keep\.out; VIEW = keep\.v;/.test(fnSource('exMeasure')), 'a candidate is drawn small at two moments and with its base alone, and the main view is put back');
  ok(/states\.includes\('failed'\)\) return \{s: -1\}/.test(fnSource('exMeasure')) && /deleteTexture/.test(fnSource('exMeasure')), 'one whose shader fails is never picked, and trail buffers are freed');
  ok(/performance\.now\(\) - t < 10/.test(fnSource('exScoreStep')) && /performance\.now\(\) - g\.t0 > EX_WAIT/.test(fnSource('exScoreStep')), 'scoring takes about 10 ms a frame and gives up waiting for shaders after a while');
  ok(/if\(g\.pending\)\{ exTilesEl\.innerHTML = ''; return; \}/.test(fnSource('exSyncTiles')) && /id="exBest"/.test(fnSource('buildExBar')), 'no tile actions until the tiles are chosen; Best picks can be turned off');
  ok(/id="lyExplore"/.test(fnSource('buildLayersSection')) && /#lyExplore'\)\.onclick = \(\)=>\{ if\(!exFromNow\(\)\)/.test(fnSource('buildLayersSection')), 'the Layers tab has Explore combinations from this');
  ok(/layered\(\) \? lookOfNow\(\)/.test(fnSource('exFromNow')) && /k === 'aspect' \|\| k === 'res' \? undefined/.test(fnSource('exFromNow')) && /exShow\(/.test(fnSource('exFromNow')), 'it takes the look on the main view, without its frame shape, and opens Explore');
  ok(/data-a="go" title="Explore combinations from this one/.test(fnSource('exSyncTiles')) && /current: g\.parent && i === 0/.test(fnSource('exEntries')), 'each Explore tile has Explore from this, and a generation from a look rings its first tile');
  ok(/id="exRestart"/.test(fnSource('buildExBar')) && /if\(EX\.gens\.length > 1\) confirmDelete\(rs, go, 'Start over\?'\); else go\(\);/.test(fnSource('buildExBar')), 'Start over asks first when there is a chain to lose');
}

section('text forms (#232)');
{
  const NEW = ['textMarquee', 'textTopo', 'textReveal', 'textDrip'], S = R.SCENES;
  for (const id of NEW) {
    const sc = S[id], ids = sc.params.map(d => d[0]);
    ok(sc && sc.text && sc.section === 'text' && sc.kind === '2d' && R.groupOf(id) === 'text' && R.PICK_ORDER().includes(id), `${id}: a 2D text visualizer in the Text group`);
    ok(R.BANKS[id].length === 6 && R.MOTION_BANKS[id].length === 6 && R.MOTION_BANKS[id].every(m => m.mods.length), `${id}: six presets and six motion sets that all move something`);
    ok(R.MOTION_DEFS[id].every(m => m.split('|')[1].split(';').every(t => { const [ns, k] = t.trim().split(' ')[0].split('.'); return ns === 'm' || ids.includes(k); })), `${id}: motion sets move its own params`);
    ok(R.BANKS[id].every(p => p.txt && p.txt.str && p.txt.font), `${id}: every preset sets its words and font`);
  }
  const P = id => R.PICK_ORDER().indexOf(id);
  ok(NEW.every(id => P(id) > P('wordWarp')), 'the new forms come after the earlier text forms');
  // fonts: the menu lists every font the page loads, at the weight it loads
  const TF = vm.runInContext('TEXT_FONTS', ctx), FW = vm.runInContext('FONT_WEIGHT', ctx);
  const link = (html.match(/fonts\.googleapis\.com\/css2\?([^"]+)"/) || [])[1] || '';
  const fams = link.split('&').filter(x => x.startsWith('family=')).map(x => x.slice(7).split(':')[0].replace(/\+/g, ' '));
  ok(['Bangers', 'Creepster', 'Luckiest Guy', 'Unbounded'].every(f => TF.includes(f)), 'the text font menu gains Bangers, Creepster, Luckiest Guy and Unbounded');
  ok(TF.filter(f => f !== 'Arial Black').every(f => fams.includes(f)) && fams.every(f => TF.includes(f)), 'every text font is loaded by the page, and every loaded font is in the menu');
  ok(TF[TF.length - 1] === 'Arial Black' && new Set(TF).size === TF.length, 'Arial Black (no download) stays last, no font twice');
  const wt = f => (link.match(new RegExp('family=' + f.replace(/ /g, '\\+') + ':wght@(\\d+)')) || [])[1];
  ok(FW.Unbounded === '800' && FW.Syne === '800' && FW.Fraunces === '900' && Object.entries(FW).every(([f, w]) => wt(f) === w) && fams.filter(f => wt(f)).every(f => FW[f] === wt(f)), 'each font loaded at one weight is drawn at that weight (Unbounded 800)');
  ok(R.BANKS.textDrip.some(p => p.txt.font === 'Creepster') && R.BANKS.textReveal.some(p => p.txt.font === 'Bangers') && R.BANKS.textReveal.some(p => p.txt.font === 'Luckiest Guy') && R.BANKS.textMarquee.some(p => p.txt.font === 'Unbounded'), 'presets show off the new fonts');
  // letter centres reach the shaders
  const N = vm.runInContext('TEXT_CHARS', ctx), LIB = vm.runInContext('TEXT_LIB', ctx);
  ok(N === 48 && LIB.includes('uniform vec4 uChars[48];'), 'text shaders get 48 letter centres');
  ok(/if\(loc\.uChars\) gl\.uniform4fv\(loc\.uChars, T\.pos\);/.test(fnSource('bindText')) && /info\.name\.replace\(\/\\\[0\\\]\$\/, ''\)/.test(fnSource('activeLocs')), 'bindText uploads them (the array is found by its base name)');
  const bt = fnSource('buildTextField'), bi = fnSource('buildImageField');
  ok(/cx\.fillText\(p\.ch, x0 \+ p\.x, y\); setChar\(pos, p\.id, \(x0 \+ p\.x \+ p\.w\/2 - W\/2\)\/F, \(H\/2 - y\)\/F, p\.w\/F, lineH\/F\);/.test(bt) && /chars:id, pos\}/.test(bt), 'each drawn letter records its centre, width and line height');
  ok(/parts\.big\.forEach\(\(p, i\)=>setChar\(pos, i, /.test(bi) && /chars: parts\.count, pos\}/.test(bi), 'an image records each shape\'s centre and size');
  const c2 = {}; vm.createContext(c2);
  vm.runInContext('const TEXT_CHARS = 48;' + script.match(/const charBuf = [^\n]*\n/)[0] + fnSource('setChar') + fnSource('labelParts') + ';globalThis.T = {charBuf, setChar, labelParts};', c2);
  const b = c2.T.charBuf(); c2.T.setChar(b, 2, 1, -2, .5, 1.15); c2.T.setChar(b, 48, 9, 9, 9, 9); c2.T.setChar(b, -1, 9, 9, 9, 9);
  ok(b.length === 192 && [...b.slice(8, 12)].join() === [1, -2, .5, Math.fround(1.15)].join() && b.every((v, i) => i >= 8 && i < 12 || v === 0), 'setChar writes one letter and ignores letters past the 48th');
  const W = 60, H = 30, m = new Uint8Array(W*H), box = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y*W + x] = 1; };
  box(30, 50, 6, 9); box(3, 10, 2, 20); m[0] = 1;
  const lp = c2.T.labelParts(m, W, H);
  ok(lp.count === 2 && lp.big.length === 2 && lp.big[0].x0 === 3 && lp.big[0].x1 === 10 && lp.big[0].y0 === 2 && lp.big[0].y1 === 20 && lp.big[1].x0 === 30 && lp.big[1].y0 === 6 && lp.big[1].y1 === 9, 'image shapes keep their extents, left to right, specks left out');
  // Letter reveal: the shader's timing, run as JavaScript
  const rv = S.textReveal.glsl, fnG = name => { const i = rv.indexOf('float ' + name + '('); for (let k = rv.indexOf('{', i), d = 0; ; k++) { if (rv[k] === '{') d++; else if (rv[k] === '}' && --d === 0) return rv.slice(i, k + 1); } };
  const js = ['rvRank', 'rvState', 'rvEase'].map(fnG).join('\n').replace(/float (\w+)\(float (\w+)\)\{/g, 'function $1($2){').replace(/\bfloat\s+(?=\w+\s*=)/g, 'let ');
  const c3 = {Math}; vm.createContext(c3);
  vm.runInContext(`const fract = x => x - Math.floor(x), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), max = Math.max, abs = Math.abs, uSeed = 0;
    function hash11(p){ p = fract(p*.1031 + uSeed*.0137); p *= p + 33.33; p *= p + p; return fract(p); }
    var u_timing = 0, u_easing = 0, uWordCount = 0;
    const rvWord = k => wordIds[k];
    var uPhase = 0, u_reveals = 1, u_hold = .4, u_stagger = .6, u_exit = 1, u_order = 0, uCharCount = 5, u_bounce = .4;
    ${js}
    globalThis.at = (o, ph) => { Object.assign(globalThis, o); uPhase = ph; return Array.from({length: uCharCount}, (_, k) => rvState(k)); };
    globalThis.ease = (b, u) => { u_bounce = b; return rvEase(u); };`, c3);
  let seam = true, held = true;
  for (const order of [0, 1, 2, 3]) for (const exit of [0, 1]) for (const reveals of [1, 3]) for (const hold of [0, .4, .9]) for (const stagger of [0, .6, .95]) for (const n of [1, 5, 12]) {
    const o = {u_order: order, u_exit: exit, u_reveals: reveals, u_hold: hold, u_stagger: stagger, uCharCount: n};
    if (!c3.at(o, 0).every(g => g === -1) || !c3.at(o, 1 - 1e-9).every(g => Math.abs(g) > .999)) seam = false;
    if (hold > 0 && !c3.at(o, .5/reveals).every(g => g === 0)) held = false;
  }
  ok(seam, 'every letter is hidden at the start and end of each loop, whatever the settings (the loop is seamless)');
  ok(held, 'halfway through a reveal every letter is in place');
  const o = {u_order: 0, u_exit: 1, u_reveals: 1, u_hold: .4, u_stagger: .6, uCharCount: 5};
  const first = (ord, ph) => c3.at(Object.assign({}, o, {u_order: ord}), ph);
  ok(first(0, .1)[0] > first(0, .1)[4] && first(1, .1)[4] > first(1, .1)[0] && first(2, .1)[2] > first(2, .1)[0] && first(2, .1)[2] > first(2, .1)[4], 'left to right, right to left and centre out each start where they say');
  const rnd = c3.at(Object.assign({}, o, {u_order: 3, uCharCount: 8}), .12), mono = a => a.every((g, i) => !i || g <= a[i - 1]) || a.every((g, i) => !i || g >= a[i - 1]);
  ok(new Set(rnd.map(g => g.toFixed(3))).size > 3 && !mono(rnd), 'random order brings letters in at different times, not left to right or right to left');
  ok(c3.at(o, .9).some(g => g > 0) && c3.at(Object.assign({}, o, {u_exit: 0}), .9).every(g => g <= 0), 'exit onward carries on, exit reverse plays the entrance backwards');
  ok(Math.abs(c3.ease(.4, 0)) < 1e-9 && Math.abs(c3.ease(.4, 1) - 1) < 1e-9 && Math.max(...Array.from({length: 99}, (_, i) => c3.ease(.8, (i + 1)/100))) > 1.05 && Math.max(...Array.from({length: 99}, (_, i) => c3.ease(0, (i + 1)/100))) <= 1, 'the ease lands exactly, overshooting only with Bounce');
  const words = vm.runInNewContext(fnSource('revealWords') + 'revealWords')('  UP   TO\nYOU!');
  ok(words.count===3 && words.ids.slice(0,8).join() === '0,0,1,1,2,2,2,2', 'spaces and line breaks split words without consuming glyph IDs');
  const byWord = {...o,u_timing:1,uCharCount:8,uWordCount:words.count,wordIds:words.ids};
  const wave = c3.at(byWord,.105);
  ok(wave[0]===wave[1] && wave[0]>wave[2] && wave[2]===wave[3] && wave[3]>wave[4] && wave[4]===wave[7], 'word timing moves each group together');
  ok(c3.at({...byWord,u_order:1},.105)[7]===wave[0] && c3.at(byWord,.5).every(x=>x===0), 'word timing supports reverse order and a readable hold');
  c3.u_easing=1;
  ok(c3.ease(1,.25)===.15625, 'smooth easing uses a smoothstep curve');
  c3.u_easing=2;
  ok(c3.ease(1,.25)===.25, 'linear easing ignores bounce');
  ok(/for\(int j=-2; j<=2; j\+\+\) rvLetter\(q, idc \+ float\(j\), aa, col\);/.test(rv) && /if\(abs\(textId\(qk\) - k\) > \.5\) return;/.test(rv), 'each pixel tries its letter and two either side, each cut to its own letter');
  ok(/vec4 rvChar\(float k\)\{ return uChars\[int\(clamp\(k, 0\., 47\.\)\)\]; \}/.test(rv) && /vec2 qk = c \+ rot\(-ang\)\*p\/sc;/.test(rv) && /float d = textSD\(qk\)\*sc;/.test(rv), 'letters pop and spin about their own centres');
  ok(/float on = busy > \.5 \? 1\. : step\(\.5, fract\(fract\(uPhase\*u_reveals\)\*6\.\)\);/.test(rv), 'the cursor blinks only while no letter is moving');
  // Type marquee: whole words per loop, copies on both sides
  const mq = S.textMarquee.glsl, pI = (id, k) => S[id].params.find(d => d[0] === k)[6] === R.I;
  ok(pI('textMarquee', 'scroll') && pI('textMarquee', 'speedStep') && pI('textMarquee', 'waveCycles'), 'scrolling and the wave move whole steps per loop');
  ok(/q\.x \+= \(uPhase\*\(u_scroll \+ u_speedStep\*mod\(abs\(row\), 3\.\)\)\*dir \+ hash11\(row\*\.37 \+ 5\.\)\)\*per;/.test(mq), 'each row scrolls a whole number of words a loop, from its own start');
  ok(/return min\(textSD\(vec2\(x, q\.y\)\), min\(textSD\(vec2\(x - per, q\.y\)\), textSD\(vec2\(x \+ per, q\.y\)\)\)\);/.test(mq), 'tight word gaps still read the neighbouring copies');
  ok(/float outl = u_fill < \.5 \? 0\. : u_fill < 1\.5 \? 1\. : u_fill < 2\.5 \? mod\(row, 2\.\) : mod\(k, 2\.\);/.test(mq), 'fill: solid, outline, alternate rows, alternate words');
  // Topo type: lines move by whole index groups so bold lines and colours match at the seam
  const tp = S.textTopo.glsl;
  ok(pI('textTopo', 'flow') && pI('textTopo', 'index') && pI('textTopo', 'warpCycles'), 'flow, index lines and warp drift are whole numbers');
  ok(/float grp = max\(u_index, 1\.\), S = u_flow\*grp;/.test(tp) && /float v = d\/u_spacing - uPhase\*S/.test(tp) && /abs\(mod\(n, grp\)\) < \.5/.test(tp), 'lines flow by whole index groups, so the bold lines are the same lines at the seam');
  ok((tp.match(/uPhase\*S\)\*u_colorPer/g) || []).length === 2, 'line and band colours follow where the line is, so they match at the seam');
  ok(/if\(d0 < 0\. && u_inside > 1\.5\) vis = 0\.;/.test(tp) && /if\(u_inside < \.5\) col = bgOver\(col, fc, smoothstep\(aa, -aa, d0\)\);/.test(tp), 'letters: solid, lined or empty');
  // Drip type: nothing left at the seam
  const dp = S.textDrip.glsl;
  ok(/float L = len\*smoothstep\(0\., \.72, ph\)\*\(1\. - smoothstep\(\.74, 1\., ph\)\);/.test(dp) && /\*smoothstep\(0\., \.15, L\/max\(len, 1e-3\)\);/.test(dp), 'drips grow from nothing and pull back to nothing');
  ok(/\*u_drops\*\(1\. - smoothstep\(\.8, 1\., ph\)\);/.test(dp) && /float ph = fract\(uPhase\*u_cycles \+ hash11/.test(dp) && pI('textDrip', 'cycles'), 'falling drops are gone by the end of each drip cycle, a whole number per loop');
  ok(/float top = uTextOff\.y \+ uTextBox\.y\*\.5, yA = uTextOff\.y - uTextBox\.y\*\.5;/.test(dp) && /float e = textSD\(vec2\(x, yA\)\);\s*if\(e < \.003\)\{ found = true; break; \}\s*yA \+= max\(e, \.008\);/.test(dp) && !/q\.y \+ sy/.test(dp), 'each drip hangs from the lowest ink in its column, found the same way for every pixel (no seams)');
  ok(/d = smin\(d, min\(stem, bead\), u_goo \+ 1e-4\);/.test(dp), 'drips join the letters with a gooey neck');
}

section('pattern ink');
{
  const S = R.SCENES, room = S.patternRoom, fx = S.fxPatternInk, lib = R.INK_LIB;
  const prm = (sc, k) => sc.params.find(d => d[0] === k);
  // the library: every pattern has a function and a branch in the dispatcher, in INK_PATTERNS order
  ok(R.INK_PATTERNS.join() === 'flat,dashes,spots,rings,waves,labyrinth,chevrons,bands,speckle,eyes', `ten patterns (${R.INK_PATTERNS})`);
  for (const f of ['inkDashes', 'inkSpots', 'inkWaves', 'inkLaby', 'inkChevron', 'inkBands', 'inkSpeckle', 'inkEyes', 'inkPattern', 'inkFlip', 'inkJit'])
    ok(new RegExp('float ' + f + '\\(').test(lib), `INK_LIB defines ${f}`);
  const disp = lib.slice(lib.indexOf('float inkPattern('), lib.indexOf('float inkFlip('));
  ok((disp.match(/if\(pat < \d?\.5\) return/g) || []).length === R.INK_PATTERNS.length - 1, 'the dispatcher has a branch for every pattern but the last');
  ok(/if\(pat < 1\.5\) return inkDashes/.test(disp) && /if\(pat < 5\.5\) return inkLaby/.test(disp) && /return inkEyes\(/.test(disp), 'branches in INK_PATTERNS order');
  ok(room.glsl.startsWith(lib) && fx.glsl.startsWith(lib), 'Pattern rooms and Pattern ink share the library');
  ok(lib.split('{').length === lib.split('}').length && room.glsl.split('{').length === room.glsl.split('}').length && fx.glsl.split('{').length === fx.glsl.split('}').length, 'braces balance in the shaders');
  // boil jitters round one layout (no drift across the loop), and every motion is whole numbers per loop
  ok(/float inkJit\(float st, float b, float k\)\{ return b\*k\*hash11\(st\*1\.618 \+ \.5\); \}/.test(lib) && !/st\*b\*/.test(lib), 'each boil step turns the noise by a small random amount, never a growing one');
  ok(/g = hash33\(vec3\(c, st\*1\.37 \+ salt \+ 17\.\)\) - \.5;/.test(lib), 'marks are nudged per step, round fixed homes');
  ok(/floor\(uPhase\*4\.\)/.test(lib) && /sin\(T \+ h\.x\*TAU\), cos\(T \+ h\.y\*TAU\)/.test(lib), 'eyes glance once a quarter loop and bob once a loop');
  ok(/float inkFlip\(float flips\)\{ float n = floor\(flips \+ \.5\); return n > \.5 \? mod\(floor\(uPhase\*n\), 2\.\) : 0\.; \}/.test(lib), 'flips: a whole number per loop');
  const rg = room.glsl;
  ok(/gSt = floor\(uPhase\*N\)/.test(rg) && /gShift = uPhase\*floor\(u_light \+ \.5\)/.test(rg) && /sin\(T\*floor\(u_breaths \+ \.5\)\)/.test(rg) && /cos\(T\*floor\(u_wallCycles \+ \.5\)\)/.test(rg) && /fract\(uPhase\*nb \+ \.37\)/.test(rg),
    'boil steps, light bands, breaths, the wall drift and blinks are whole numbers per loop');
  for (const k of ['room', 'steps', 'light', 'blink', 'breaths', 'wallCycles', 'flips', 'flipMode', 'flow']) ok(prm(room, k)[6] === R.I, `Pattern rooms: ${k} is a whole number`);
  // the rooms
  ok(R.ROOMS.length === 5 && prm(room, 'room')[3] === R.ROOMS.length - 1 && R.ROOMS.every(n => prm(room, 'room')[1].includes(n.toLowerCase())), 'the room slider names every room');
  for (const f of ['roomArmchair', 'roomWatcher', 'roomWindow', 'roomCoat', 'roomWitch']) ok(rg.includes('void ' + f + '(vec2 p)') && rg.includes(f + '(p);'), `${f} is drawn and chosen`);
  ok(/void lay\(float d, Reg r, vec2 p\)\{\s*d \+= gWob;\s*if\(d > gPx\) return;/.test(rg), 'a region is shaded only where it shows, its edge wobbling with the boil');
  ok(/gPx = length\(fwidth\(p\)\)\*\.7 \+ 1e-6;\s*\/\/ once, outside every branch/.test(rg) && /float px = length\(fwidth\(p\)\)\*\.7 \+ 1e-6;\s*\/\/ once, outside every branch/.test(fx.glsl), 'the pixel width is taken once, before any branch');
  ok(/vec3 t = gC\[0\]; gC\[0\] = gC\[1\]; gC\[1\] = t; gC\[3\] = t;/.test(rg) && /gC\[1\] = mix\(gC\[1\], gC\[0\], \.8\); gC\[3\] = mix\(gC\[3\], gC\[0\], \.85\);/.test(rg) && /off \+= u_flipShift/.test(rg), 'flips invert, shift the palette, or turn the lights off');
  // the effect
  for (const k of ['pat0', 'pat1', 'pat2', 'pat3']) ok(prm(fx, k)[3] === R.INK_PATTERNS.length - 1 && prm(fx, k)[6] === R.I, `Pattern ink: ${k} picks any pattern`);
  ok(R.INK_PATTERNS.every(n => prm(fx, 'pat0')[1].includes(n)), 'the darkest band\'s slider lists every pattern');
  ok(fx.kind === 'fx' && fx.mips && /srcLumLod\(p, 1\.\)/.test(fx.glsl) && /srcLumLod\(p \+ vec2\(e, 0\.\), 4\.5\)/.test(fx.glsl), 'Pattern ink reads the layers below, and a well-softened copy for direction');
  ok(/vec2 t = vec2\(gr\.x\*gr\.x - gr\.y\*gr\.y, 2\.\*gr\.x\*gr\.y\)/.test(fx.glsl) && /a = \.5\*atan\(t\.y, t\.x\) \+ 1\.5708;/.test(fx.glsl), 'direction is a doubled angle (no flips), leaning to the set angle where flat');
  ok(/if\(pat > 3\.5 && pat < 4\.5 \|\| pat > 5\.5 && pat < 7\.5\) a = u_angle;/.test(fx.glsl), 'stripes, chevrons and bands keep one angle');
  ok(/vec3 gnd = k < \.5 \? ink : \(k < 1\.5 && floor\(u_mid \+ \.5\) > \.5 \? acc : paper\), mk = k < \.5 \? paper : ink;/.test(fx.glsl), 'the darkest band is ink with paper marks, the rest paper (or the accent) with ink marks');
  // presets, variants, motion sets
  const rb = R.BANKS.patternRoom, fb = R.BANKS.fxPatternInk;
  ok(rb.length === 6 && fb.length === 6, `six presets each (${rb.length}, ${fb.length})`);
  ok(new Set(rb.map(e => e.p.room)).size === R.ROOMS.length, 'every room has a preset');
  ok(rb.every(e => e.pal.stops.length === 8), 'room palettes: ink, paper, accent, eyes and four wall colours');
  ok(rb[0].name === 'Armchair, blinds' && rb[0].p.steps >= 96 && rb[0].g.loop === 16, 'the armchair boils about eight times a second over a 16-second loop');
  ok(rb.find(e => e.name === 'Big coat').p.flips === 8 && rb.find(e => e.name === 'Witch and ghost').p.flipMode === 2, 'the coat inverts on the beat; the witch\'s lights go off');
  ok(R.MOTION_DEFS.patternRoom.length === 6 && R.MOTION_DEFS.fxPatternInk.length === 6, 'six motion sets each');
  // starter scenes
  const grp = R.STARTER_GROUPS.find(g => g[0] === 'Pattern ink');
  ok(!!grp && grp[1].length === 6, 'a Pattern ink group of six starters');
  const defs = grp ? grp[1].map(n => R.SCENE_DEFS.find(d => d.name === n)) : [];
  ok(defs.length === 6 && defs.every(d => d && d.aspect === .8), 'every Pattern ink starter is 4:5, a feed post');
  ok(defs.slice(0, 5).every((d, i) => d.layers.length === 1 && d.layers[0].vis === 'patternRoom' && d.layers[0].preset === i), 'five rooms, one preset each');
  const pic = defs[5];
  ok(pic && pic.layers.map(l => l.vis).join() === 'cutout,fxPatternInk' && pic.layers[0].p.tint === 1, 'your picture: the cut-out, tinted dark, under Pattern ink');
}

/* robots and shells (#311) */
section('robots and shells');
{
  const guides = vm.runInNewContext(script.slice(script.indexOf('const HOW_TO=['), script.indexOf('// @reference-end', script.indexOf('const HOW_TO=['))) + ';HOW_TO', {});
  for(const word of ['robot', 'mech', 'mecha']) ok(['Build a robot', 'Put several robots in one scene'].every(t => guides.some(([title, keys]) => title === t && (title + ' ' + keys).toLowerCase().split(/\W+/).includes(word))), `both robot guides answer a search for ${word}`);
  const grp = R.STARTER_GROUPS.find(g => g[0] === 'Shell collection'), defs = grp[1].map(n => R.SCENE_DEFS.find(d => d.name === n));
  ok(defs.length === 3 && defs.every(d => d && d.layers.some(l => l.vis === 'seashell')), 'three Seashell starters, in their own group');
  ok(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').includes(`${R.SCENE_DEFS.length} starter scenes`), 'the README counts every starter scene');
}

/* the benchmark's sums and the marks in the lists (it runs for real in tests/render) */
section('benchmark');
{
  const c = {Math, Number, Object, Infinity, String, JSON, localStorage: {getItem: () => null}};
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/js/09m-cost.js'), 'utf8') + fnSource('benchStats') + ';Object.assign(globalThis, {costOf, costTag, softwareGpu}); globalThis.set = o => { BENCH = cleanBench(o); }; globalThis.vis = visCost; globalThis.scene = sceneCost;', c);
  const s = c.benchStats([5, 1, 9, 3]);
  ok(s.median === 4 && s.p95 === 9 && s.frames === 4, 'median and 95th percentile');
  ok(c.costOf(1) === 'light' && c.costOf(2) === 'medium' && c.costOf(6) === 'heavy', 'light, medium and heavy');
  ok(c.vis('flower') === '', 'nothing is marked before anything is measured');
  c.set({app: 'gradient-forms', kind: 'benchmark', v: 1, visualizers: {flower: {median: 9}, tiles: {median: 'x'}, rays: {median: 1}}, scenes: {A: {median: 3}}});
  ok(c.vis('flower') === 'heavy' && c.vis('tiles') === '' && c.scene('A') === 'medium' && c.vis('constructor') === '', 'a run marks what it measured, and skips bad numbers');
  ok(/heavy<\/i>/.test(c.costTag('heavy')) && c.costTag('light') === '', 'the mark says heavy in words');
  c.set({app: 'other'}); ok(c.vis('flower') === '', 'another file is not a run');
  ok(c.softwareGpu('ANGLE (Google, Vulkan 1.3 (SwiftShader))') && !c.softwareGpu('ANGLE (Apple, Apple M2)'), 'a software renderer is told apart');
  ok(!script.includes("'@@BENCH@@'"), 'the build fills in the committed run');
}

/* drawing only the part of a layer that shows (the pixels are compared in tests/render) */
section('layer boxes');
{
  const c = {Math, Infinity, isFx: () => false};
  vm.createContext(c);
  vm.runInContext(['cameraPose', 'trackPoint', 'trackPose', 'layerOrientation', 'maskRect', 'layerUnmap', 'layerBox'].map(fnSource).join('') + ';globalThis.box = (L, w = 400, h = 400) => layerBox(L, L, null, null, 0, w, h);', c);
  const L = o => Object.assign({st: {scene: 'flower'}, x: 0, y: 0, scale: 1}, o), at = (o, w, h) => [...(c.box(L(o), w, h) || [])].join();
  ok(at({}) === '0,0,400,400', 'an unmasked layer is drawn in full');
  ok(at({mask: 5, mX: 0, mPos: 0, mW: 1, mSize: 1, mSoft: 0}) === '95,95,210,210', 'a panel is drawn inside its edges, with a little to spare');
  ok(at({mask: 5, mW: 1, mSize: 1, mInv: 1}) === '0,0,400,400', 'an inverted mask needs the whole frame');
  ok(at({mask: 5, mX: 2, mW: .2, mSize: .2}) === '', 'a mask outside the frame needs nothing');
  ok(at({scale: 2}) === '98,98,204,204', 'a layer enlarged past the frame is drawn only where it shows');
  ok(at({x: 2.2}) === '', 'a layer moved out of the frame needs nothing');
  ok(/if\(DRAW_BOX\) gl\.disable\(gl\.SCISSOR_TEST\)/.test(fnSource('drawBoxed')), 'the scissor never outlives the draw it is for');
}

/* one look in four frame shapes (#334); what it draws is checked in tests/render */
section('format layout');
{
  const src = fs.readFileSync(path.join(__dirname, '../src/js/09n-format-layout.js'), 'utf8');
  const c = {isFx: s => s.startsWith('fx'), SCENES: {flower: {}, fxBloom: {}, spectrum: {}, textNeon: {text: 1}}, S: {aspect: 1.7778}, viewW: () => 90, viewH: () => 160};
  vm.createContext(c);
  vm.runInContext(fnSource('layerOrientation') + src + ';globalThis.F = {formatOf, cleanFormats, formatLayer, layerOn, placeOf, placesOf, setLayerOn, clearFormat, focalShift};', c);
  const F = c.F, J = JSON.stringify, L = o => Object.assign({st: {scene: 'flower'}, x: 0, y: 0, scale: 1, on: true}, o);
  ok([[236, 420, '9:16'], [336, 420, '4:5'], [1080, 1080, '1:1'], [1920, 1080, '16:9']].every(([w, h, n]) => F.formatOf(w, h) === n), 'a frame is matched to its format, whatever its rounding');
  ok(F.cleanFormats({'2:1': {x: 1}, '1:1': 4}) === undefined && F.cleanFormats({}) === undefined, 'unknown formats are dropped');
  ok(J(F.cleanFormats({'16:9': {x: 9, scale: 'big', on: 'no', opacity: 0}}, {x: .1, y: .2, scale: .5})) === J({'16:9': {scale: .5, x: 2, y: .2}}), 'only position, scale and visibility are kept, in range');
  const l = L({formats: {'16:9': {x: .5, y: 0, scale: 2, on: false}}});
  ok(F.formatLayer(l) === l && F.layerOn(l) && F.formatLayer(l, '16:9').x === .5 && !F.layerOn(l, '16:9') && l.x === 0, 'a layer differs in its own format only');
  F.setLayerOn(l, true); ok(!('on' in l.formats['16:9']), 'shown again, it follows the shared visibility'); l.on = false; ok(!F.layerOn(l, '16:9'), 'and hides with it');
  const pair = [L({formats: {'16:9': {x: .5, y: 0, scale: 1}}}), L({x: .2})];
  F.placesOf(pair).forEach(p => { p.x += .1; }); ok(pair[1].x === .2 && Math.abs(pair[1].formats['16:9'].x - .3) < 1e-9, 'the parts of a figure are adjusted together');
  F.clearFormat(pair[1], '16:9'); ok(!('formats' in pair[1]), 'nothing is left behind when an adjustment goes');
  const cam = {focusX: .5, focusY: .2, hold: '9:16'}, at = (o, w, h, k = cam) => [...F.focalShift(L(o), L(o), k, w, h)];
  ok(J(at({}, 160, 90, {focusX: .5, focusY: .2})) === '[0,0]' && J(at({}, 90, 160)) === '[0,0]', 'no focal point, or its own format: nothing moves');
  ok(Math.abs(at({}, 160, 90)[0] - .5*(.5625 - 16/9)) < 1e-9 && Math.abs(at({}, 160, 90)[1]) < 1e-9, 'the point keeps its share of the width');
  ok(Math.abs(at({x: 1, scale: .1}, 160, 90)[0]) <= 16/9 - .5625 + 1e-9, 'the shift stops at the difference between the frames');
  ok(['fxBloom', 'textNeon', 'spectrum'].every(scene => J(at({st: {scene}}, 160, 90)) === '[0,0]') && J(at({cameraFixed: true}, 160, 90)) === '[0,0]', 'effects, lettering and overlays stay');
  ok(J(at({mask: 5, mX: -.5, mW: .8, mSize: 2}, 160, 90)) === '[0,0]' && at({mask: 5, mX: .5, mW: 1, mSize: 2}, 160, 90)[0] !== 0, 'only the panel under the point follows it');
}

section('layer detail');
{
  const c = {Math, SCENES: R.SCENES, isFx: id => R.SCENES[id].kind === 'fx', VIEW: null, simExact: false, recording: null};
  vm.createContext(c);
  const consts = script.slice(script.indexOf('const DETAIL_CHOICES'), script.indexOf('let LAYERS = [], ACTIVE')) + script.slice(script.indexOf('const DETAIL_SIZES'), script.indexOf('const DETAIL_KEEP')) + 'let LAYER_DETAIL = true, AUTO_DETAIL = true;';
  vm.runInContext(consts + ['cameraPose', 'trackPoint', 'trackPose', 'layerReach', 'autoDetail', 'detailSize', 'detailBox'].map(fnSource).join('') +
    ';globalThis.D = {DETAIL_FULL, DETAIL_SETTLE, detailSize, detailBox, reach: (L, cam) => layerReach(L, L, null, cam, .25, 400, 400)};', c);
  const {D} = c, L = (scene, o) => Object.assign({st: {scene}, detail: 0}, o), size = (scene, reach, o, displaced) => D.detailSize(L(scene, o), reach, displaced);
  ok(size('truchet', .5) === .5 && size('truchet', .51) > .51 && size('truchet', 1) === 1 && size('truchet', 3) === 1 && size('truchet', .05) === .25, 'Auto picks the smallest size with a pixel for each one shown, and never more than the frame\'s');
  ok(size('flower', .5) > .5 && size('flower', .25) > .25 && size('flower', .8) < 1, 'a small 3D form keeps some pixels to smooth its edges with');
  ok([...D.DETAIL_FULL].every(id => R.SCENES[id] && size(id, .25) === 1), 'visualizers that measure in pixels are drawn in full on Auto, and all still exist');
  ok(size('truchet', .25, {}, true) === 1 && size('fxKaleido', .25, {detail: 3}) === 1 && size('fxTrails', .25, {detail: 3}) === 1, 'displaced layers, effects and trails are drawn in full');
  ok(size('truchet', .3, {detail: 1}) === 1 && size('truchet', 1, {detail: 2}) === .5 && size('lines', 1, {detail: 3}) === .25, 'Full, Half and Quarter hold whatever the scale');
  c.recording = {}; ok(size('truchet', .25) === 1 && size('truchet', 1, {detail: 2}) === .5, 'exports draw Auto in full, and keep a lower setting');
  c.recording = {bench: true}; ok(size('truchet', .25) === .25, 'the benchmark draws what playback draws'); c.recording = null;
  c.simExact = true; ok(size('truchet', .25) === 1, 'so does a PNG'); c.simExact = false;
  const l = L('truchet'); let moves = 0, was = D.detailSize(l, .5);
  for(let i = 0; i < 600; i++){ const s = D.detailSize(l, .5 + .02*Math.sin(i)); if(s !== was){ moves++; was = s; } }
  ok(moves === 1, 'a scale that hovers around a step changes size once, not every frame');
  for(let i = 0; i < D.DETAIL_SETTLE; i++) was = D.detailSize(l, .3);
  ok(was === .375 && D.detailSize(l, .9) === 1, 'it goes down once it has settled, and up at once');
  ok(Math.abs(D.reach({st: {scene: 'truchet'}, scale: .5, repeater: {size: .5}}) - .25) < 1e-9, 'a repeater\'s copy size counts');
  ok(Math.abs(D.reach({st: {scene: 'truchet'}, scale: .5}, {panX: 0, panY: 0, zoom: 1, roll: 0, focusX: 0, focusY: 0, cycles: 1}) - .75) < 1e-9, 'and so does the camera\'s zoom');
  ok([...D.detailBox([0, 0, 400, 400], {w: 200, h: 200}, 400, 400)].join() === '0,0,200,200' && [...D.detailBox([101, 40, 20, 20], {w: 200, h: 200}, 400, 400)].join() === '48,18,15,14', 'the part that shows is scaled with the picture');
  ok(/detailFBs\.clear\(\)/.test(fnSource('forgetGLResources')) && /freeDetail\(\)/.test(fnSource('setLayers')), 'the buffers go with the layers, and with a lost GPU context');
}

/* fonts inside the page (what they look like is checked in tests/render) */
section('fonts');
{
  const FONT_LIMIT = 400*1024;   // what the normal build may spend on fonts, licences included
  const dir = path.join(ROOT, 'src/fonts'), {families} = JSON.parse(fs.readFileSync(path.join(dir, 'fonts.json'), 'utf8'));
  const TF = vm.runInContext('TEXT_FONTS', ctx), FW = vm.runInContext('FONT_WEIGHT', ctx), core = Object.keys(families).filter(f => families[f].core);
  const block = h => { const i = h.indexOf('<!-- fonts: bundled'); return i < 0 ? '' : h.slice(i, h.indexOf('</style>', i)); };
  const faces = h => [...block(h).matchAll(/@font-face\{font-family:"([^"]+)";font-weight:(\d+);src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/g)].map(m => ({name: m[1], weight: m[2], data: m[3]}));
  ok(TF.filter(f => f !== 'Arial Black').every(f => families[f]) && Object.keys(families).every(f => TF.includes(f)), 'src/fonts has every font in the menu, and no others');
  for (const [name, f] of Object.entries(families)) {
    ok(f.weight === (FW[name] || '400'), `${name}: embedded at the weight it is drawn in`);
    const lic = path.join(dir, f.file + '.LICENSE'), text = fs.existsSync(lic) ? fs.readFileSync(lic, 'utf8') : '';
    ok(f.license === 'OFL-1.1' ? /SIL OPEN FONT LICENSE/i.test(text) : f.license === 'Apache-2.0' && /Apache License/.test(text), `${name}: has its licence file (${f.license})`);
    ok(f.subsets.includes('latin') && f.subsets.every(s => { const b = path.join(dir, `${f.file}-${s}.woff2`); return fs.existsSync(b) && fs.readFileSync(b).toString('latin1', 0, 4) === 'wOF2'; }), `${name}: has its font files`);
  }
  const got = faces(html);
  ok(got.map(f => f.name).sort().join() === core.sort().join(), 'the normal build holds the core fonts, once each');
  ok(got.every(f => Buffer.from(f.data, 'base64').equals(fs.readFileSync(path.join(dir, families[f.name].file + '-latin.woff2')))), 'each is its Latin file, unchanged');
  ok(block(html).length <= FONT_LIMIT, `the fonts add ${(block(html).length/1024).toFixed(0)} KB, within ${FONT_LIMIT/1024}`);
  ok(html.indexOf('<!-- fonts: bundled') > html.indexOf('fonts.googleapis.com/css2'), 'they come after the Google Fonts link, so they win where both have a letter');
  const notice = h => { const b = block(h); return b.slice(0, b.indexOf('-->')); };
  const carries = (h, names) => names.every(n => notice(h).split('\n').some(l => l === n || l.startsWith(n + ': '))) && /SIL OPEN FONT LICENSE/.test(notice(h)) && /Apache License/.test(notice(h));
  ok(carries(html, core), 'their licences travel with them');
  ok(Object.keys(R.FLYER_FONTS).every(f => core.includes(f)), 'every flyer font is a core font');
  const c = {document: {}}; vm.createContext(c);
  vm.runInContext(script.slice(script.indexOf('const EMBEDDED_FONTS'), script.indexOf('const FONT_WAIT_MS')) + ';globalThis.F = {EMBEDDED_FONTS, FONT_NEAR};', c);
  ok([...c.F.EMBEDDED_FONTS].sort().join() === core.join(), 'the page knows which fonts it holds');
  ok(TF.filter(f => !core.includes(f)).every(f => core.includes(c.F.FONT_NEAR[f])) && Object.keys(c.F.FONT_NEAR).every(f => TF.includes(f) && !core.includes(f)), 'every other font has a close one among them');
  // the live site's own copies, which sw.js hands out in place of Google's
  {
    const dist = path.join(ROOT, 'dist'), files = JSON.parse(/const FILES = (\{.*?\});/.exec(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8'))[1]), hash = b => require('crypto').createHash('sha256').update(b).digest('hex').slice(0, 12);
    ok(Object.entries(files).every(([f, h]) => hash(fs.readFileSync(path.join(dist, f))) === h), 'sw.js has the fingerprint of every file it keeps');
    const list = fs.readFileSync(path.join(dist, 'fonts.css'), 'utf8'), asked = [...html.match(/<link[^>]+googleapis\.com\/css2[^>]+>/)[0].matchAll(/family=([^:&"]+)/g)].map(m => m[1].replace(/\+/g, ' '));
    ok(asked.length > 40 && asked.every(f => list.includes(`font-family:"${f}"`)), 'the site has its own copy of every font the page asks Google for');
    ok([...list.matchAll(/url\((.*?)\?v=(\w+)\)/g)].every(m => files[m[1]] === m[2]), 'the font list points at the files sw.js keeps');
    const man = JSON.parse(fs.readFileSync(path.join(dist, 'manifest.webmanifest'), 'utf8'));
    ok(man.icons.every(i => { const b = fs.readFileSync(path.join(dist, i.src)); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` === i.sizes && files[i.src]; }), 'the manifest icons exist at the sizes it gives');
    const steps = vm.runInNewContext('(' + fnSource('installSteps').trim() + ')', {}), mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
    ok(/Add to Dock/.test(steps(mac + 'Version/26.0 Safari/605.1.15', 0)) && /Home Screen/.test(steps(mac + 'Version/26.0 Safari/605.1.15', 5)) && /address bar/.test(steps(mac + 'Chrome/140.0.0.0 Safari/537.36', 0)), 'the install steps fit a Mac, an iPad and Chrome');
  }
  // the offline build
  const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-')), file = path.join(tmp, 'offline.html');
  try {
    require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'build.js'), '--fonts=all', '--out=' + file]);
    const all = fs.readFileSync(file, 'utf8'), want = Object.entries(families).flatMap(([n, f]) => f.subsets.map(() => n));
    ok(faces(all).map(f => f.name).sort().join() === want.sort().join(), '--fonts=all holds every script of every font');
    ok(carries(all, Object.keys(families)) && !/<link[^>]+(fonts\.g|manifest)/.test(all), '--fonts=all carries every licence and asks Google Fonts for nothing');
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
}

// exports wait for the picture a seek asked for (11b-video.js), and say so when an earlier seek's stays
const turnTests = (async () => {
  const turned = async (t, shows, was, clip = {}, held) => {
    let now = 0; const p = {clip, el: {}, at: was, held}, w = {setTimeout: (f, ms) => { now += ms; f(); }, videoStamp: () => shows(now)};
    vm.createContext(w); vm.runInContext(between('async function videoTurned', 'async function seekVideo') + ';this.go = videoTurned;', w); return {right: await w.go(p, t), at: p.at, now};
  };
  const late = await turned(.004, now => now < 40 ? 41/30 : 0); ok(late.right && late.at === 0 && late.now === 40, 'a picture that comes a little late is waited for');
  const stuck = await turned(.004, () => 41/30); ok(!stuck.right && stuck.now < 100, 'one from after the asked time that stays needs another seek');
  const behind = await turned(.0373, () => 0, 0, {step: 1/30}); ok(!behind.right, 'nor may the one before stay without another seek');
  const short = await turned(40/30 + .004, () => .9, 20/30, {step: 1/30}); ok(!short.right, 'nor one from between the two, where a long jump stopped short');
  ok((await turned(.0373, () => 0, 0, {step: 1/30}, 0)).right, 'unless seeking again has shown that the file holds it');
  ok((await turned(.03, () => 0, 0, {step: 1/30})).right, 'a frame that is meant to stay does not');
  ok((await turned(1, () => null)).right, 'nor does a browser that cannot say');
})();

Promise.all([linkTests, vendorTests, zipTests, turnTests]).catch(e => { failures++; console.log('  FAIL async tests threw', e); }).finally(() => {
  console.log(failures ? `\n${failures} of ${checks} checks failed` : `\nall ${checks} checks passed`);
  process.exit(failures ? 1 : 0);
});
