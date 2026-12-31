#!/usr/bin/env node
// Draws the built page in headless Chrome with software WebGL2, to catch what `npm test` can't: shaders that
// don't compile, blank pictures, loops that jump, and exports or context recovery that break.
//   npm run test:render                 quick set (about what a pull request runs)
//   npm run test:render -- --full       every visualizer, effect and starter scene
//   ... --only=mechkit                  only checks whose name contains the text
//   ... --shard=2/4 --jobs=3            split across machines, and across browsers on this one
//   ... --page=path/to/index.html       test another build
//   ... --browser=firefox               another browser: chrome, firefox or webkit (see browser.js)
// First time:  npm install --prefix tests/render && npx --prefix tests/render playwright-core install chromium
// or set CHROME=/path/to/chrome. Pictures of failures go to tests/render/out/.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), {pathToFileURL} = require('url');
const arg = k => { const a = process.argv.find(a => a === '--' + k || a.startsWith('--' + k + '=')); return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(__dirname, 'out');
const PAGE = pathToFileURL(path.resolve(typeof arg('page') === 'string' ? arg('page') : path.join(ROOT, 'dist/index.html'))).href;
const FULL = !!arg('full'), ONLY = typeof arg('only') === 'string' ? arg('only').toLowerCase() : '';
const {BROWSER, ENGINE, launch} = require('./browser.js');
const JOBS = Math.max(1, +arg('jobs') || (ENGINE === 'webkit' ? 1 : Math.min(4, Math.ceil(os.cpus().length/2))));   // several WebKits sharing GitHub's virtual graphics card drop drawings
const TIMEOUT = (FULL ? 20 : 15)*60e3;   // one check, on a slow CPU renderer. GitHub's machines differ threefold, and the full set has the heavy scenes

// The quick set: scenes that between them use masks, panels, mattes or stencils, effects, feedback, text,
// transparent 3D and shaped frames.
const QUICK_SCENES = ['Rave stack', 'Split horizon', 'Blend panels', 'Porthole', 'Light painting', 'Gallery wall', 'Mercury seal', 'Night watcher', 'Engraved guardian', 'Hyperbolic rings', 'Dawn chorus'];
const QUICK_LOOPS = ['flower', 'truchet', 'kineticStamps', 'textNeon', 'fxKaleido'];
const QUICK_TRANSPARENT = ['flower', 'portal', 'boneOracle', 'lissajous', 'textReveal'];
const QUICK_STEER = ['opArt', 'flower', 'droste', 'fxFold', 'textNeon'];   // 2D, 3D, a spiral, an effect, text
const QUICK_DETAIL = ['flower', 'mechkit', 'truchet', 'textNeon', 'lines'];   // 3D, a line pattern, text, and one that Auto draws in full
const {KNOWN_JUMPS} = require('./exempt.js');
// how long each slow check took on GitHub's Linux machines, by its name (--times=FILE writes a new list). Only the order and the split
// between machines come from it, so an old list costs a little time and nothing else
const TIMES = JSON.parse(fs.readFileSync(path.join(__dirname, 'times.json'), 'utf8')), secondsOf = c => TIMES[`${c.kind} ${c.name}`] ?? TIMES[c.kind] ?? 3;

/* Each check runs in the page and returns {fail: [...], note, shot}. RT is in page.js. */
const CHECKS = {
  // compiles, and the first preset isn't one flat colour (Strobe is, but it flashes)
  async draws(id){
    RT.vis(id); RT.size(240, 1); await RT.compile(scenesInUse());
    let best = 0, shot = '', prev = null;
    for(const ph of [.15, .4, .8, 0]){ const f = RT.frame(ph, ph*4), s = Math.max(RT.spread(f), prev ? RT.diff(prev, f) : 0); prev = f; if(s > best){ best = s; shot = RT.shot(); } if(best > 4) break; }
    return {fail: best > 1.5 ? [] : [`blank picture (spread ${best.toFixed(2)})`], note: 'spread ' + best.toFixed(1), shot};
  },
  // Position X puts the whole form that far over: the picture is the same one, moved, with nothing cut off at the old edge
  async moves(id){
    const [W, d] = [96, 24], linked = id === 'linked arms', fail = [];
    if(linked) setLayers([{vis: 'boneOracle', preset: 0, blend: 0, key: 0}, {vis: 'relicBearer', preset: 0, p: {attach: 1, solo: 0}, blend: 0, key: .02}].map(layerFromDef), 1); else RT.vis(id);
    RT.size(W, 1); await RT.compile(scenesInUse()); for(const l of LAYERS) l.st.g.grain = 0;
    // over by a quarter of the frame, sideways and then up: a form of level stripes, or of one flat colour, looks the same moved along itself
    let shows = false, note = '', shot = '', flat = 0;
    for(const up of [0, 1]){
      S.g.posX = S.g.posY = 0; for(const l of LAYERS) l.st.g.posX = l.st.g.posY = 0;
      const was = RT.frame(.3); mouseMove(S, {x: .5, y: .5}, up ? {x: .5, y: .25} : {x: .75, y: .5}, 1);
      if(linked && !up && (S.g.posX || LAYERS[0].st.g.posX !== .5)) fail.push('dragging linked arms did not move the body');
      const now = RT.frame(.3), [sx, sy] = up ? [0, d] : [d, 0]; let off = 0, still = 0, n = 0; if(!up) shot = RT.shot();
      flat = Math.max(flat, RT.spread(was));
      for(let y = up*4; y < W - sy - up*4; y++) for(let x = 4; x < W - sx - 4; x++) for(let c = 0; c < 3; c++){ const v = was[4*(y*W + x) + c]; off += Math.abs(now[4*((y + sy)*W + x + sx) + c] - v); still += Math.abs(now[4*(y*W + x) + c] - v); n++; }
      off /= n; still /= n; if(still > .15) shows = true;   // thin lines and a couple of names cover little of the frame
      if(off > Math.max(still*.3, .15)) fail.push(`moved a quarter of the frame ${up ? 'up' : 'over'}, the picture is off by ${off.toFixed(1)} (${still.toFixed(1)} if it had stayed)`);
      note += `${up ? ', up' : 'over'} off by ${off.toFixed(1)}`; if(still > .15) break;
    }
    if(!shows && flat > 1) fail.push('moving it changes nothing');
    return {fail, note, shot};
  },
  // the program with the resting sliders written in draws the same picture as the ordinary one, and gives way when a slider moves
  async settled(id){
    const fail = []; RT.vis(id); RT.size(160, 1); await RT.compile(scenesInUse()); S.g.grain = 0; window.tooSlow = () => true; pscExt ||= {COMPLETION_STATUS_KHR: gl.LINK_STATUS};
    const P = progCache[id], pic = (ph, now) => { playing = now > 0; draw(ph, now); playing = false; const px = new Uint8Array(160*160*4); gl.readPixels(0, 0, 160, 160, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const phs = [.13, .47, .81], was = phs.map(ph => pic(ph, 0));
    for(let t = 1, end = performance.now() + 120000; !P.settled?.length && performance.now() < end; t += .5){ pic(.13, 100 + t); if(P.settledOff) break; await new Promise(r => setTimeout(r, 20)); if(t > 20) t = 10; }
    if(!P.settled?.length) return {fail: ['no second program was made' + (P.settledOff ? ': it does not compile' : '')]};
    const now = phs.map((ph, k) => pic(ph, 500 + k)); let off = 0, n = 0;
    was.forEach((f, k) => { for(let i = 0; i < f.length; i++){ if(Math.abs(f[i] - now[k][i]) > 2) off++; n++; } });
    if(off > n*.003) fail.push(`${(off/n*100).toFixed(2)}% of the picture changes`);
    const [key, , lo, hi] = SCENES[id].params.find(p => P.settled.every(Q => Q.fixed.some(f => f[0] === p[0]))); S.p[key] = S.p[key] === hi ? lo : hi;
    const live = pic(.47, 600), plain = pic(.47, 0); if(RT.maxDiff(live, plain)) fail.push('a moved slider still draws with the old number');
    return {fail, note: `${(off/n*100).toFixed(3)}% of the picture changes`, shot: RT.shot()};
  },
  // every layer of a starter scene draws something: switching it off changes the picture
  async scene(name){
    RT.scene(name); RT.size(160, S.aspect); await RT.compile(scenesInUse());
    const fail = [], left = new Set(LAYERS.keys()); let best = 0, shot = '';
    const trails = LAYERS.some(l => SCENES[l.st.scene].feedback);   // these need a few frames of history
    const pic = ph => { if(!trails) return RT.frame(ph); resetFeedback(); let f; for(let k = 5; k >= 0; k--) f = RT.frame(ph - k/60, 1 - k/60); return f; };
    for(const ph of [.15, .45, .8]){
      const all = pic(ph), s = RT.spread(all); if(s > best){ best = s; shot = RT.shot(); }
      if(LAYERS.length > 1) for(const i of [...left]){
        if(!LAYERS[i].on){ left.delete(i); continue; }
        LAYERS[i].on = false; let d = 0; try{ d = RT.maxDiff(all, pic(ph)); } finally { LAYERS[i].on = true; }
        if(d >= 3) left.delete(i);
      }
      if(best > 4 && (LAYERS.length === 1 || !left.size)) break;
    }
    if(best <= 1.5) fail.push(`blank picture (spread ${best.toFixed(2)})`);
    if(LAYERS.length > 1) for(const i of left) fail.push(`layer ${i + 1} (${LAYERS[i].st.scene}) draws nothing`);
    return {fail, note: 'spread ' + best.toFixed(1), shot};
  },
  // the step over the seam is about the size of the steps beside it, or of the other cuts in a loop that cuts on beats
  async loop(id, {known}){
    RT.vis(id); RT.size(160, 1); await RT.compile(scenesInUse());
    const e = 1/240, f = [-2, -1, 0, 1, 2].map(k => RT.frame(k*e)), shot = RT.shot();
    const steps = [0, 1, 2, 3].map(i => RT.diff(f[i], f[i + 1])), seam = steps[1], beside = Math.max(steps[0], steps[2], steps[3]);
    let jumps = seam > beside*2.5 + .35, cut = 0;
    if(jumps){
      RT.size(96, 1); const inner = []; let prev = RT.frame(0);
      for(let i = 1; i < 240; i++){ const g = RT.frame(i*e); inner.push(RT.diff(prev, g)); prev = g; }
      cut = inner.sort((a, b) => b - a)[2]; jumps = RT.diff(prev, RT.frame(0)) > cut*1.6 + .35;   // the third largest step: more than one other cut
    }
    if(known) return {fail: jumps ? [] : ['no longer jumps: take it out of KNOWN_JUMPS in tests/render/exempt.js'], note: 'known jump: ' + known, shot};
    return {fail: jumps ? [`the loop jumps: ${seam.toFixed(2)} at the seam, ${beside.toFixed(2)} beside it`] : [], note: steps.map(s => s.toFixed(2)).join(' ') + (cut ? ' (cuts on beats)' : ''), shot};
  },
  // Truchet tiles, multi-scale joined: paths run on over every tile edge, still or mid-flip, and loops close
  async truchet(name){
    const fail = []; RT.vis('truchet'); RT.size(320, 1); await RT.compile(['truchet']);
    if(name === 'clear'){   // over a transparent background, one pass gives what two passes give
      RT.vis('truchet', BANKS.truchet.findIndex(b => b.name === 'Winged neon')); S.bg.mode = 2; RT.size(160, 1);
      const one = RT.frame(.3), shot = RT.shot(); let two; singlePassCache.truchet = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.truchet; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`one pass and two differ by ${d.toFixed(2)}`);
      if(!one.some((v, i) => i % 4 === 3 && v < 250)) fail.push('nothing is see-through');
      return {fail, note: 'differs by ' + d.toFixed(2), shot};
    }
    // 80 px a tile, so edges at every level fall between two pixels; black paths on white
    Object.assign(S.p, {scale: .5, angle: 0, spin: 0, drift: 0, fill: 1, fillPos: .5, offset: 0, tint: 0, glow: 0, colSpan: 0, flow: 0, lineW: 1/3, onBeat: 0, flipDur: 1});
    Object.assign(S.pal, {mode: 1, stops: ['#000000', '#ffffff']}); S.g.stopSoft = 0; S.g.zoom = 1; S.g.palCycles = 0; S.g.grain = 0;
    if(name === 'edges'){
      // share of the pixel pairs astride a line of the smallest tiles' grid where the colour is cut
      const cuts = () => { const f = RT.frame(ph), at = (x, y) => f[(y*320 + x)*4]; let n = 0, all = 0;
        for(let l = 10; l < 320; l += 10) for(let i = 0; i < 320; i++){ all += 2; n += (Math.abs(at(l - 1, i) - at(l, i)) > 160) + (Math.abs(at(i, l - 1) - at(i, l)) > 160); }
        return n/all; };
      let ph = 0, worst = 0, plain = 1;
      for(const depth of [1, 2, 3]) for(const subdiv of [.3, .5, .8]) for(const flips of [0, 2]) for(ph of flips ? [.1, .37, .71] : [0]){
        Object.assign(S.p, {style: 4, depth, subdiv, flips}); const c = cuts(); worst = Math.max(worst, c);
        if(c > .004) fail.push(`${(c*100).toFixed(2)}% of edge pixels are cut with ${depth} levels, chance ${subdiv}, ${flips} flips, phase ${ph}`);
        if(!flips && depth === 3){ S.p.style = 3; plain = Math.min(plain, cuts()); }
      }
      if(plain < .01) fail.push('the plain multi-scale style passes too, so this check sees nothing');
      return {fail, note: `cut ${(worst*100).toFixed(2)}%, plain style ${(plain*100).toFixed(2)}%`, shot: RT.shot()};
    }
    for(const [drift, flips, onBeat, spin] of [[1, 2, 0, 0], [-3, 4, 1, 0], [4, 6, 0, 1]]){
      Object.assign(S.p, {style: 4, depth: 3, subdiv: .5, drift, flips, onBeat, spin});
      const d = RT.apart(RT.frame(0), RT.frame(1 - 1e-6)), e = 1/480, f = [-1, 0, 1, 2].map(k => RT.frame(k*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1]));
      if(s[0] > Math.max(s[1], s[2])*1.5 + .35) fail.push(`drift ${drift}, ${flips} flips: ${s[0].toFixed(2)} at the seam, ${s[1].toFixed(2)} after it`);
      if(d > 40) fail.push(`drift ${drift}, ${flips} flips: the last frame is up to ${d} from the first`);
    }
    return {fail, shot: RT.shot()};
  },
  // drawing only the part of each layer that shows (LAYER_BOXES) gives the picture that drawing all of it gives
  async boxes(name){
    const [kind, arg] = name.split(': '), fail = [], phases = [.13, .47, .81]; let saved = 0;
    const same = what => {
      const trails = LAYERS.some(l => SCENES[l.st.scene].feedback);   // only these need a frame before the one that is compared
      for(const ph of phases) for(const aa of [0, 1]){
        const pics = [false, true].map(on => { LAYER_BOXES = on; resetFeedback(); JITTER = aa ? [.375, .125] : [0, 0]; try{ if(trails) RT.frame(ph, 1); return RT.frame(ph, 1.03); } finally { LAYER_BOXES = true; JITTER = [0, 0]; } });
        const d = RT.maxDiff(...pics); if(d > 2) fail.push(`${what} differs by up to ${d} at phase ${ph}`);
      }
    };
    const area = () => { let part = 0; const d = drawBoxed; window.drawBoxed = () => { part += DRAW_BOX ? DRAW_BOX[2]*DRAW_BOX[3]/viewW()/viewH() : 1; d(); }; try{ RT.frame(.4, 1); } finally { window.drawBoxed = d; } return part; };
    const share = () => { LAYER_BOXES = false; let all; try{ all = area(); } finally { LAYER_BOXES = true; } return 1 - area()/all; };
    if(kind === 'scene'){
      RT.scene(arg); await RT.compile(scenesInUse());
      for(const ar of [.5625, .8, 1, 1.7778]){ RT.size(144, ar); same(arg + ' at ' + ar); }
      saved = share();
    } else {
      const rnd = variationRng(+arg*7919 + 3), pick = a => a[Math.floor(rnd()*a.length)], span = (a, b) => a + (b - a)*rnd();
      for(let n = 0; n < 6; n++){
        const defs = Array.from({length: 3}, (_, k) => ({vis: k ? pick(['flower', 'truchet', 'kineticStamps', 'fxKaleido', 'fxTrails', 'sigil', 'attractors', 'portal']) : 'petalVortex', preset: 0,
          blend: pick([0, 0, 2, 3, 6, 10, 11]), key: 0, opacity: pick([1, .6, 1, 0]), scale: span(.3, 1.8), x: span(-.7, .7), y: span(-.7, .7), turn: pick([0, span(-180, 180)]), flipX: pick([0, 1]), flipY: pick([0, 1]),
          mask: Math.floor(span(0, 6)), mPos: span(-.6, .6), mX: span(-.6, .6), mSize: span(.1, 1.2), mW: span(.1, 1.2), mSoft: span(0, .5), mInv: rnd() < .2 ? 1 : 0}));
        const list = defs.map(layerFromDef), last = list[2], mid = list[1];
        if(rnd() < .5) mid.st.bg.mode = 2;
        if(rnd() < .4) last.repeater = cleanRepeater({mode: pick(['ring', 'grid', 'spiral']), count: 5, size: span(.2, .8), orbit: 1, step: span(-60, 60), mirror: pick([0, 1])});
        if(rnd() < .4) mid.track = last.track = cleanTrack({id: 1, dx: span(-.5, .5), dy: span(-.5, .5), zoom: span(0, .5), roll: span(-80, 80)});
        if(rnd() < .4) list[0].camera = cleanCamera({panX: span(-.5, .5), zoom: span(0, 1), roll: span(-80, 80), focusX: span(-1, 1), hold: pick([undefined, '9:16', '16:9'])});
        if(rnd() < .4) mid.routes = cleanRoutes({x: {source: 'wave'}, turn: {source: 'wave', from: -90, to: 90}, opacity: {source: 'wave', from: 0, to: 1}});
        const how = rnd(); mid.matteId = 5;
        if(how < .3) Object.assign(last, {matte: 5, matteLuma: pick([0, 1]), matteInvert: pick([0, 1]), matteBlur: .02});
        else if(how < .5) Object.assign(last, {displace: 5, warpX: .2, warpY: -.1, warpEdge: pick([0, 1, 2])});
        else if(how < .7) Object.assign(last, {steer: 5, steerTo: pick([['zoom'], ['time', 'x'], ['y', 'zoom', 'time']]), steer1: .3, steer2: -.2, steer3: .1, steerSoft: pick([0, .03]), steerBy: pick([0, 1]), steerFlip: pick([0, 1])});
        const desc = list.map(l => l.st.scene + ' mask ' + l.mask + ' opacity ' + l.opacity).join(', ');
        setLayers(list, 0); RT.size(144, pick([.5625, 1, 1.7778])); await RT.compile(scenesInUse());
        same(`stack ${n} (${desc})`); saved += share()/6;
      }
    }
    return {fail, note: (saved*100).toFixed(0) + '% less drawing', shot: RT.shot()};
  },
  // a focal point keeps its place in every format, and a layer's own layout in one format shows there only (#334)
  async formats(what){
    const fail = [], shapes = Object.entries(FORMATS), H = 240, size = ar => { canvas.height = H; canvas.width = Math.round(H*ar); };
    if(what.startsWith('focal')){   // one kind of stack per check: together they came close to the time limit on GitHub's slower machines
      // what is around the point in one format, all of them being as tall: 40 pixels square, averaged in fours, as the
      // point can fall anywhere between two pixels
      const patch = (ar, x, y) => {
        size(ar); const px = RT.frame(.3, 1), W = canvas.width, x0 = Math.round((x + 1)/2*W) - 20, y0 = Math.round((y + 1)/2*H) - 20, out = new Array(300).fill(0);
        for(let r = 0; r < 40; r++) for(let c = 0; c < 40; c++) for(let i = 0; i < 3; i++) out[((r >> 2)*10 + (c >> 2))*3 + i] += px[((y0 + r)*W + x0 + c)*4 + i]/16;
        return out;
      };
      const stacks = {
        plain: [{vis: 'flower'}], points: [{vis: 'attractors'}], solid: [{vis: 'sunReliquary'}], brush: [{vis: 'gradBrush', p: {pattern: 0, rings: 1}}],
        placed: [{vis: 'sigil'}, {vis: 'flower', blend: 6, x: .2, y: -.15, scale: .9, turn: 35, flipX: 1}, {vis: 'flower', preset: 1, blend: 2, x: -.1, scale: 1.4}],
      };
      // the brush has a sharp edge at these points, so half a pixel of rounding shows more: up to 9.4, and 40 or more when it doesn't follow
      let moved = 0;
      for(const [name, defs] of Object.entries(stacks).filter(([n]) => what.endsWith(n))) for(const [hold, from] of shapes) for(const [x, y] of [[.35, .2], [-.3, -.25]]){
        setLayers(defs.map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d, g: {grain: 0}})), 0); await RT.compile(scenesInUse());
        LAYERS[0].camera = cleanCamera({paused: true, focusX: x, focusY: y, hold});
        const want = patch(from, x, y);
        for(const [to, ar] of shapes){
          const got = patch(ar, x, y), d = RT.diff(got, want); if(d > (name === 'brush' ? 12 : 7)) fail.push(`${name}: a point at ${x}, ${y} in ${hold} is off by ${d.toFixed(1)} in ${to}`);
          delete LAYERS[0].camera.hold; const loose = RT.diff(patch(ar, x, y), want); LAYERS[0].camera.hold = hold; moved = Math.max(moved, loose);
        }
      }
      // a small layer drawn into a smaller buffer (LAYER_DETAIL) is shifted as far as one drawn in full
      setLayers([{vis: 'gradField'}, {vis: 'flower', scale: .5, x: .3}].map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d, g: {grain: 0}})), 1); await RT.compile(scenesInUse());
      LAYERS[0].camera = cleanCamera({paused: true, focusX: .4, focusY: .1, hold: '9:16'}); size(1.7778);
      const pics = [false, true].map(on => { LAYER_DETAIL = on; try{ draw(.3, 1); } finally { LAYER_DETAIL = true; } if(on && !detailFBs.size) fail.push('the small layer was drawn in full'); const px = new Uint8Array(canvas.width*H*4); gl.readPixels(0, 0, canvas.width, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; });
      const small = RT.diff(...pics); if(small > 2.5) fail.push(`a small layer differs by ${small.toFixed(1)} from one drawn in full`);
      if(moved < 15) fail.push('the point keeps its place without being held, so this shows nothing');
      return {fail, note: 'off by up to ' + moved.toFixed(0) + ' without it', shot: RT.shot()};
    }
    // each format in the preview, the proofs and an export
    const keep = {...EXP}, real = window.encodeVideo, save = window.saveFile; let frame = null;
    window.saveFile = async () => 'saved';
    window.encodeVideo = async plan => { renderFrame(plan.phaseAt(0), 0, plan); frame = new Uint8Array(plan.w*plan.h*4); gl.readPixels(0, 0, plan.w, plan.h, gl.RGBA, gl.UNSIGNED_BYTE, frame); return new Blob(['x']); };
    const all = async () => {
      const out = {}, box = document.createElement('div'); phase = 0;
      for(const [name, ar] of shapes){ size(ar); out['preview ' + name] = RT.frame(0); }
      proofFrames(box).frames.forEach((f, i) => { out['proof ' + shapes[i][0]] = f.still.getContext('2d').getImageData(0, 0, f.still.width, f.still.height).data; });
      for(const [name, ar] of shapes){ for(const l of LAYERS) l.st.aspect = ar; Object.assign(EXP, {format: 'webm', long: 160, fps: 12, speed: 1, repeats: 1, aa: 1, blur: 0, bake: false, sound: false, seq: false, timeline: false}); frame = null; resize(); openExport(); await startExport(); closeExport(); if(!frame) throw new Error('no export'); out['export ' + name] = frame; }
      return out;
    };
    try{
      setLayers([{vis: 'gradField', blend: 0}, {vis: 'flower', blend: 0, scale: .5}].map(d => layerFromDef({preset: 0, key: 0, ...d, g: {grain: 0}})), 1);
      await RT.compile(scenesInUse());
      const L = LAYERS[1], before = await all();
      for(const [how, own] of [['moved', {x: .5, y: 0, scale: .5}], ['scaled', {x: 0, y: 0, scale: .9}], ['hidden', {x: 0, y: 0, scale: .5, on: false}]]){
        L.formats = {'16:9': own}; const after = await all();
        for(const k of Object.keys(before)){ const d = RT.apart(before[k], after[k]); if(k.endsWith('16:9') ? d < 20 : d > 0) fail.push(`${how} only in 16:9: ${k} differs by ${d}`); }
      }
      // shown in one format only: its shader may not be compiled yet when the proofs are drawn
      L.on = false; delete L.formats; const without = await all(); L.formats = {'16:9': {x: 0, y: 0, scale: .5, on: true}}; const shown = await all();
      for(const k of Object.keys(shown)) if((RT.maxDiff(shown[k], without[k]) > 20) !== k.endsWith('16:9')) fail.push('shown only in 16:9: wrong in ' + k);
    } finally { window.encodeVideo = real; window.saveFile = save; Object.assign(EXP, keep); }
    return {fail, shot: RT.shot()};
  },
  // every smooth slider can be steered: one program steers them all, so none of their names is missing or used too early.
  // Steering then changes the picture, at zero it changes nothing, and with time steered the loop still closes
  async steer(id){
    const fail = [], keys = steerTargets(id).map(k => k[0]);
    const src = steerSource(buildSource(id), id, keys), {pr, fs: sh} = beginProgram(VS, src);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) return {fail: ['does not compile with everything steered: ' + shaderError(sh, src).message]};
    gl.deleteProgram(pr);
    const below = isFx(id) ? [{vis: 'streakTunnel'}] : [];
    setLayers([{vis: 'metaballs', matteId: 1, on: false}, ...below, {vis: id, steer: 1, steerTo: ['zoom', 'time', keys[0]], steer1: 0, steer2: 0, steer3: 0, steerSoft: .03}].map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d})), below.length + 1);
    const L = LAYERS[LAYERS.length - 1]; RT.size(160, 1); await RT.compile([...scenesInUse(), id]);
    const pic = (ph, now = 0) => { resetFeedback(); return RT.frame(ph, now); };
    const still = pic(.3); L.steer = 0; const plain = pic(.3); L.steer = 1;
    if(RT.diff(still, plain) > .5) fail.push(`steered by nothing, the picture changes by ${RT.diff(still, plain).toFixed(2)}`);
    L.steer1 = .3; L.steer2 = .15; L.steer3 = .4; const on = pic(.3), shot = RT.shot(), d = RT.diff(on, plain);
    if(d < .3) fail.push('steering changes nothing');
    if(!SCENES[id].feedback){
      const e = 1/480, f = [-2, -1, 0, 1, 2].map(k => pic(k*e)), s = [0, 1, 2, 3].map(i => RT.diff(f[i], f[i + 1])), beside = Math.max(s[0], s[2], s[3]);
      L.steer = 0; const g = [-1, 0].map(k => pic(k*e)), own = RT.diff(...g);   // a loop that cuts on the beat does so steered or not
      if(s[1] > Math.max(beside*2.5, own*1.5) + .5) fail.push(`steered, the loop jumps: ${s[1].toFixed(2)} at the seam, ${beside.toFixed(2)} beside it`);
    }
    return {fail, note: `changes ${d.toFixed(1)}`, shot};
  },
  // where the steering picture falls, what it may read, and what else draws with it
  async steering(what){
    const fail = [], set = (src, tgt, more = []) => { setLayers([{vis: 'gradField', ...src, matteId: 1}, {vis: 'lines', ...tgt, steer: 1}, ...more].map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d, g: {grain: 0, ...d.g}})), 1); };
    const white = {vis: 'gradField', pal: ['#ffffff', '#ffffff'], on: false};
    if(what === 'place'){
      // a white panel steers a flat colour: what changes is the panel, wherever the steered layer itself was moved to
      const flat = {vis: 'lines', p: {mode: 0, spacing: .5, duty: 0, soft: 0, scroll: 0, colStep: 0, inkPos: 0, paperPos: .5}, pal: ['#000000', '#ffffff'], steerTo: ['p.duty'], steer1: 1, steerSoft: 0};
      for(const move of [{}, {turn: 40}, {x: .3, y: -.2, scale: .8}, {flipX: 1, turn: -70, scale: 1.4}]){
        set({...white, mask: 5, mX: .1, mPos: .2, mW: .4, mSize: .4, mSoft: 0}, {...flat, ...move}); RT.size(200, 1); await RT.compile(scenesInUse());
        const at = (x, y, px) => px[(Math.round(y*200)*200 + Math.round(x*200))*4], px = RT.frame(0);
        if(at(.55, .6, px) > 60) fail.push(`${JSON.stringify(move)}: the panel does not steer what is under it (${at(.55, .6, px)})`);
        if(at(.55, .4, px) < 200 || at(.3, .6, px) < 200) fail.push(`${JSON.stringify(move)}: something outside the panel is steered`);
      }
      return {fail, shot: RT.shot()};
    }
    if(what === 'depth'){   // every 3D form gives a depth picture: black round it, lighter where it is nearer
      let shot = '';
      for(const id of Object.keys(SCENES).filter(id => SCENES[id].kind === '3d')){
        const src = programSource(id + '#depth'); if(!src.includes('fragColor = vec4(vec3(hit > 0.')) fail.push(id + ' has no depth program');
      }
      for(const vis of ['flower', 'molten', 'guardian']) for(const mode of [0, 2]){
        set({vis, on: false, bg: {mode}}, {steerTo: ['y'], steerBy: 1, steer1: .2}); RT.size(160, 1); await RT.compile(scenesInUse()); RT.frame(.3);
        const D = steerFBs[0], px = new Float32Array(160*160*4); gl.bindFramebuffer(gl.FRAMEBUFFER, D.fb); gl.readPixels(0, 0, 160, 160, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const v = px.filter((_, i) => i % 4 === 1), none = v.filter(x => x < .01).length/v.length, near = Math.max(...v), far = Math.min(...v.filter(x => x > .02));
        if(!(none > .02 && near > .4 && near - far > .15)) fail.push(`${vis}, background ${mode}: ${(none*100).toFixed(0)}% empty, from ${far.toFixed(2)} to ${near.toFixed(2)}`);
        shot = RT.shot();
      }
      return {fail, shot};
    }
    // a steered clear 3D layer keeps its transparency, a saved scene keeps its steering, and a lost context brings it back
    set({...white}, {vis: 'flower', bg: {mode: 2}, steerTo: ['zoom'], steer1: .4}); RT.size(200, 1); await RT.compile(scenesInUse());
    const L = LAYERS[1], one = RT.frame(.3); let two; singlePassCache.flower = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.flower; }
    if(RT.diff(one, two) > 1) fail.push(`one pass and two differ by ${RT.diff(one, two).toFixed(2)}`);
    const copy = LAYERS.map(l => newLayer(sanitizeState(clone(l.st)), JSON.parse(JSON.stringify(layerProps(l))))); setLayers(copy, 1); RT.size(200, 1); if(RT.diff(one, RT.frame(.3)) > .2) fail.push('a saved scene is steered differently');
    const parts = LAYERS.map(l => newLayer(clone(l.st), layerProps(l))); remapMattes(parts, LAYERS); if(parts[1].steer !== parts[0].matteId || parts[1].steer === L.steer) fail.push('an inserted copy does not follow its own source');
    const ext = gl.getExtension('WEBGL_lose_context'), wait = n => new Promise(r => canvas.addEventListener(n, () => setTimeout(r, 50), {once: true}));
    let w = wait('webglcontextlost'); ext.loseContext(); await w; w = wait('webglcontextrestored'); ext.restoreContext(); await w;
    await RT.compile(scenesInUse()); RT.size(200, 1); if(RT.diff(one, RT.frame(.3)) > .5) fail.push('the picture changed after the context came back');
    setLayers([LAYERS[1]], 0); if(LAYERS[0].steer) fail.push('steering outlives its source'); RT.frame(.3);
    return {fail, shot: RT.shot()};
  },
  // Explore's linked combinations: the hidden form changes the pattern it steers, and Best picks can score them
  async explore(what){
    const fail = [], changes = [], seen = new Set(); let seed = 5, shot = '';
    const rnd = () => { seed = (seed*16807) % 2147483647; return seed/2147483647; };
    for(let t = 0; t < 400 && seen.size < 6; t++){
      const c = exRandomCombo(rnd, what === 'basis' ? {scene: 'flower', bank: 0} : undefined), at = c.layers.findIndex(l => l.steer);
      if(at < 0 || seen.has(c.layers[at].st.scene)) continue;
      seen.add(c.layers[at].st.scene); setLayers(layersFromLook(c), 0); RT.size(160, 1);
      const name = exName(c), T = LAYERS[at], pic = () => { resetFeedback(); return RT.frame(.3); };
      if(LAYERS.length !== c.layers.length || !steerOf(T, LAYERS)){ fail.push(name + ': the link is lost when it opens'); continue; }
      await RT.compile([...scenesInUse(), T.st.scene, c.layers[0].st.scene]);
      const on = pic(), score = exMeasure(c, 0), link = T.steer; shot = RT.shot();
      T.steer = 0; const d = RT.diff(on, pic()); T.steer = link; changes.push(d);
      if(d < .1) fail.push(`${name}: steering changes nothing (${d.toFixed(2)})`);
      if(!score || !(score.s >= 0)) fail.push(name + ': cannot be scored');
    }
    if(seen.size < 6) fail.push('too few linked combinations');
    return {fail, note: 'changes ' + changes.map(d => d.toFixed(1)).join(' '), shot};
  },
  // Growth: a pattern grows, the second and third time round the loop are the same picture, and any frame rate gives much the same one
  async growth(){
    const fail = []; setLayers(['metaballs', 'fxGrowth'].map(vis => layerFromDef({vis, preset: 0, blend: 0, key: 0})), 1); RT.size(200, 1); await RT.compile(scenesInUse());
    for(const l of LAYERS) Object.assign(l.st.g, {loop: 2, grain: 0}); S.p.cover = .5;
    const go = (fps, loops, at) => { resetFeedback(); const out = [], n = fps*2; for(let k = 0; k <= loops*n; k++){ const f = RT.frame(k/n, 50 + k/fps); if(at.includes(k/n)) out.push(f); } return out; };
    const [a, end] = go(30, 2.5, [1.5, 2.5]), shot = RT.shot(), [slow] = go(20, .5, [.5]), [fast] = go(60, .5, [.5]);
    S.p.mix = 0; const [bare] = go(30, .5, [.5]); S.p.mix = 1;
    const far = RT.diff(a, bare); if(far < 5) fail.push('no pattern grows: ' + far.toFixed(1));
    if(RT.apart(a, end) > 2) fail.push(`the loop does not come round: up to ${RT.apart(a, end)} off`);
    if(RT.diff(slow, fast) > far*.6) fail.push(`20 and 60 frames a second differ by ${RT.diff(slow, fast).toFixed(1)}, the pattern itself by ${far.toFixed(1)}`);
    return {fail, note: `pattern ${far.toFixed(1)}, frame rates ${RT.diff(slow, fast).toFixed(1)} apart`, shot};
  },
  // Fold: every map closes its loop, and the spiral has no seam where its angle wraps
  async fold(mode){
    const fail = [], m = +mode.split(' ')[0]; RT.vis('fxFold'); RT.size(240, 1.5); await RT.compile(scenesInUse());
    Object.assign(S.p, {mode: m, spin: 1, flow: 1, wander: .3, edge: 2, folds: 2, arms: 3, scale: 1});
    const e = 1/960, f = [-2, -1, 0, 1].map(k => RT.frame(k*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1]));
    if(s[1] > Math.max(s[0], s[2])*1.6 + .35) fail.push(`the loop jumps: ${s.map(x => x.toFixed(2)).join(' ')}`);
    if(m === 2){   // a smooth picture stays smooth across the wrap, which runs along the line between the two ends
      LAYERS[0].st = sanitizeState(stateFromEntry(BANKS.gradField[0], 0)); Object.assign(S.p, {spin: 0, wander: 0, flow: 0, gap: 1.2, size: 1}); setLayers(LAYERS, 1); RT.size(240, 1); await RT.compile(scenesInUse());
      const px = RT.frame(.3), row = y => px.slice(y*960 + 4*84, y*960 + 4*156), step = y => RT.diff(row(y), row(y + 1)), wrap = Math.max(step(118), step(119), step(120)), near = Math.max(step(114), step(115), step(124), step(125));
      if(wrap > near*2 + 2) fail.push(`a seam between the ends: ${wrap.toFixed(1)}, ${near.toFixed(1)} beside it`);
    }
    return {fail, note: s.map(x => x.toFixed(2)).join(' '), shot: RT.shot()};
  },
  // a small layer drawn small (LAYER_DETAIL) looks like the same layer drawn in full: averaged over blocks, so that how
  // an edge is smoothed doesn't count, but a line that got wider or a glow that got brighter does
  async detail(id){
    const fail = [], N = 640, B = 20; let worst = 0, shot = '';
    setLayers([{vis: 'gradField', preset: 0, blend: 0, key: 0, pal: ['#808080', '#808080']}, {vis: id, preset: 0, blend: 0, key: 0}].map(layerFromDef), 1);
    const L = LAYERS[1]; if(hasBg(id)) L.st.bg.mode = 0;
    RT.size(N, 1); await RT.compile(scenesInUse());
    for(const [scale, most] of [[1, RT.FIREFOX ? .01 : 0], [.5, 2.5], [.25, 7]]){
      const n = N*scale, at = (N - n)/2; L.scale = scale;
      const pic = on => {
        LAYER_DETAIL = on; delete L._detail;
        try{ let tries = 0; do{ simWaiting = false; simWork = 1e12; draw(.3, 1); } while(simWaiting && ++tries < 200); } finally { LAYER_DETAIL = true; }   // not RT.frame: that draws as a PNG does, in full
        const px = new Uint8Array(n*n*4); gl.readPixels(at, at, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); shot = RT.shot(); return px;
      };
      const a = pic(false), b = pic(true); let sum = 0, count = 0;
      for(let y = 0; y < n; y += B) for(let x = 0; x < n; x += B) for(let c = 0; c < 3; c++){
        let d = 0;
        for(let j = 0; j < B; j++) for(let i = 0; i < B; i++){ const k = ((y + j)*n + x + i)*4 + c; d += b[k] - a[k]; }
        sum += Math.abs(d)/B/B; count++;
      }
      const d = sum/count; worst = Math.max(worst, d);
      if(d > most) fail.push(`at scale ${scale} it differs by ${d.toFixed(2)}: if it measures in pixels, add it to DETAIL_FULL in src/js/09-layers.js`);
    }
    return {fail, note: 'differs by ' + worst.toFixed(2), shot};
  },
  // the smaller buffers: there while a layer needs them, gone with it, back after a lost context, and unused by exports
  async detailBuffers(){
    const fail = [], sizes = () => [...detailFBs.keys()].join(), is = (what, want) => { if(sizes() !== want) fail.push(`${what}: sizes ${sizes() || 'none'}, not ${want || 'none'}`); };
    const live = () => { draw(.3, 1); const e = gl.getError(); if(e) fail.push('WebGL error 0x' + e.toString(16)); };
    const exported = () => { recording = {cancel: false}; try{ live(); } finally { recording = null; } };
    setLayers([{vis: 'petalVortex', preset: 0, blend: 0}, {vis: 'truchet', preset: 0, blend: 0, scale: .5}, {vis: 'attractors', preset: 0, blend: 0, scale: .25, bg: {mode: 2}}].map(layerFromDef), 0);
    RT.size(200, 1); await RT.compile(scenesInUse());
    live(); is('three layers', '0.5,0.25');
    const old = [...detailFBs.values()].flatMap(D => [...D.layer, ...D.matte, ...D.points]).map(f => f.tex);
    removeLayer(2); if(old.some(t => gl.isTexture(t))) fail.push('a removed layer left its buffers');
    live(); is('one removed', '0.5');
    LAYERS[1].scale = 1; delete LAYERS[1]._detail; detailDraws += DETAIL_KEEP; live(); is('long unused', '');
    LAYERS[1].scale = .5; exported(); is('an export', '');
    LAYERS[1].detail = 3; exported(); is('an export of a Quarter layer', '0.25');
    const before = RT.frame(.3), ext = gl.getExtension('WEBGL_lose_context'), wait = n => new Promise(r => canvas.addEventListener(n, () => setTimeout(r, 50), {once: true}));
    let w = wait('webglcontextlost'); ext.loseContext(); await w;
    w = wait('webglcontextrestored'); ext.restoreContext(); await w;
    is('context lost', ''); await RT.compile(scenesInUse()); RT.size(200, 1);
    const d = RT.diff(before, RT.frame(.3)); if(d > .5) fail.push(`the picture changed by ${d.toFixed(2)} after the context came back`);
    return {fail, shot: RT.shot()};
  },
  // a layer at zero opacity, by its slider, a keyframe or its lane, isn't drawn at all
  async hidden(){
    const fail = [], count = () => { let n = 0; const d = drawSceneRaw; window.drawSceneRaw = (...a) => { n++; return d(...a); }; try{ RT.frame(.3); } finally { window.drawSceneRaw = d; } return n; };
    const is = (what, want) => { const n = count(); if(n !== want) fail.push(`${what}: ${n} scene draws, not ${want}`); };
    setLayers([{vis: 'petalVortex', preset: 0, blend: 0}, {vis: 'truchet', preset: 0, blend: 0}, {vis: 'flower', preset: 0, blend: 0}].map(layerFromDef), 0);
    RT.size(120, 1); await RT.compile(scenesInUse());
    is('all three', 3);
    LAYERS[1].opacity = 0; is('slider at zero', 2); LAYERS[1].opacity = 1;
    clipValues.set(LAYERS[1].st, {opacity: 0}); is('keyframe at zero', 2); clipValues.delete(LAYERS[1].st);
    LAYERS[1].routes = cleanRoutes({opacity: {source: 'wave', from: 0, to: 0}}); is('modulated to zero', 2); delete LAYERS[1].routes;
    Object.assign(LAYERS[1], {mask: 5, mX: 1.9, mW: .2, mSize: .2}); is('mask outside the frame', 2);
    LAYERS.forEach(l => l.opacity = 0); is('all at zero', 0);
    return {fail, shot: RT.shot()};
  },
  // the Gradient brush's extras, against pictures worked out another way
  async brush(what){
    const fail = [], set = (p, clear) => { RT.vis('gradBrush'); RT.size(200, 1); Object.assign(S.p, {brush: 6, path: 4, strokes: 2, stamps: 160, size: .2, taper: 0, wander: .7, len: 1, spread: 0, sway: 0, symmetry: 0, eye: 0, pattern: 0, shuffle: 1, ...p}); S.bg.mode = clear ? 2 : 0; S.g.grain = 0; };
    await RT.compile(['gradBrush']);
    if(what === 'erase'){   // an eraser as wide as the stroke under it, on the same path, leaves nothing but the ground
      set({}); const paint = RT.frame(.2), painted = RT.spread(paint);
      set({erase: 1, eraseSize: 1.1}); const bare = RT.frame(.2);
      set({size: .02, wander: 0, erase: 1, eraseSize: 2}); const ground = RT.frame(.2);
      if(painted < 5) fail.push('the strokes are blank'); if(RT.maxDiff(bare, ground) > 1) fail.push('the eraser leaves something of the stroke');
      set({erase: 1, eraseSize: .5}, true); const cut = RT.frame(.2); set({}, true); const whole = RT.frame(.2); let holes = 0, extra = 0;
      for(let i = 3; i < cut.length; i += 4){ if(whole[i] > 250 && cut[i] < 5) holes++; if(cut[i] > whole[i] + 1) extra++; }
      if(holes < 300 || extra) fail.push(`${holes} clear pixels cut, ${extra} added, on a transparent background`);
    } else if(what === 'letters'){
      const pic = (o, t) => { set({brush: 7, strokes: 1, stamps: 12, path: 4, curl: 1, ...o}); Object.assign(S.text, {font: 'Arial Black', ...t}); return RT.frame(.2); };
      const panel = () => { buildPanel(); return !!document.getElementById('tStr'); };
      const a = pic({}, {str: 'A'}), b = pic({}, {str: 'B'}); if(RT.spread(a) < 3 || RT.diff(a, b) < .5) fail.push('the letter does not show');
      const word = pic({letters: 1}, {str: 'AB'}); if(RT.diff(word, a) < .3 || RT.diff(word, b) < .3) fail.push('one letter each does not alternate');
      if(RT.diff(pic({face: 1}, {str: 'A'}), a) < .3) fail.push('letters do not turn along the stroke');
      if(!panel()) fail.push('no Text section with the letter brush'); S.p.brush = 6; if(panel()) fail.push('a Text section without the letter brush');
      const row = () => sliderReg.find(r => r.obj === S.p && r.id === 'brush').row.querySelector('select'), pick = v => { const s = row(); s.value = v; s.dispatchEvent(new Event('change')); };
      pick(7); if(!document.getElementById('tStr') || document.activeElement !== row()) fail.push('choosing the letter brush does not bring the Text section, or loses the focus'); pick(6); if(document.getElementById('tStr')) fail.push('the Text section stays');
      if(fontNeeds().needs.size) fail.push('an export waits for a font the brush does not use'); S.p.brush = 7; if(!fontNeeds().needs.has('Arial Black')) fail.push('an export does not wait for the letter brush\'s font');
      // the words travel in a link; a picture dropped on the page becomes the stamp
      pic({}, {str: 'Hi'}); const back = expandLook(JSON.parse(JSON.stringify(compactLook(S)))); if(back.text.str !== 'Hi' || back.p.brush !== 7) fail.push('a link loses the words');
      set({strokes: 1, stamps: 6}); const cv = document.createElement('canvas'); cv.width = 60; cv.height = 40; cv.getContext('2d').fillRect(10, 5, 40, 30);
      await useImageFile(new File([await new Promise(r => cv.toBlob(r))], 'logo.png', {type: 'image/png'})); if(S.p.brush !== 7 || !S.text.useImage) fail.push('a dropped picture is not the stamp');
      RT.frame(.2); await new Promise(r => setTimeout(r, 300)); const logo = RT.frame(.2); if(RT.spread(logo) < 3) fail.push('the picture does not show');
      RT.vis('gradBrush'); S.p.brush = 7; S.text.str = ' '; RT.size(200, 1); RT.frame(.2);   // blank text draws nothing, and no error
    } else if(what === 'drawn'){
      set({brush: 1, size: .06, path: 0}); S.aspect = 1; setLayers([layerFromDef({vis: 'truchet', preset: 0, blend: 0}), LAYERS[0]], 1);
      Object.assign(LAYERS[1], {scale: .8, x: .1, y: -.1, turn: 30, flipX: 1}); S.g.zoom = 1.2; saveHash();
      const steps = histIdx, was = JSON.stringify(S.p), at = (type, x, y) => { const r = canvas.getBoundingClientRect(); drawPad.dispatchEvent(new PointerEvent(type, {pointerId: 1, button: 0, bubbles: true, clientX: r.left + x*r.width, clientY: r.top + y*r.height})); };
      drawPad.setPointerCapture = () => {};
      const stroke = (...pts) => { at('pointerdown', ...pts[0]); for(let i = 1; i < pts.length; i++) for(let k = 1; k <= 20; k++) at('pointermove', ...[0, 1].map(c => pts[i - 1][c] + (pts[i][c] - pts[i - 1][c])*k/20)); at('pointerup', ...pts.at(-1)); };
      at('pointerdown', .5, .5); at('pointerup', .6, .6); if(S.drawn) fail.push('it draws before drawing is on');
      buildPanel(); document.getElementById('drawOn').click(); if(drawPad.hasAttribute('hidden')) fail.push('no drawing surface');
      const line = [[.3, .35], [.6, .3], [.65, .65]]; stroke(...line);
      if(S.drawn?.length !== 1 || S.p.path !== 7 || S.p.strokes !== 1 || histIdx !== steps + 1) fail.push('one stroke is not one step: ' + JSON.stringify([S.drawn, histIdx - steps]));
      // the paint lies under the pointer's line, through the layer's scale, offset, turn, flip and zoom
      S.p.draw = 0; S.p.pattern = 0; LAYERS[0].on = false; RT.size(240, 1); await RT.compile(scenesInUse());
      const paint = RT.frame(.2); S.p.size = .001; const none = RT.frame(.2); S.p.size = .06; const on = (x, y) => { const i = (Math.round((1 - y)*240)*240 + Math.round(x*240))*4; return Math.abs(paint[i] - none[i]) + Math.abs(paint[i + 1] - none[i + 1]) + Math.abs(paint[i + 2] - none[i + 2]) > 20; };
      if(![[.31, .348], [.45, .325], [.59, .302], [.626, .48], [.648, .64]].every(p => on(...p)) || [[.3, .5], [.5, .5], [.75, .4]].some(p => on(...p))) fail.push('the paint is not where the line was drawn');
      // a focal point held from another format, and a layer placed for this format alone, move the picture: the line lands under the pointer still
      { const keep = clone(S.drawn), L = LAYERS[1], ends = () => { const f = drawnMapper(L, 0); return [f({x: .3, y: .35}), f({x: .65, y: .65})].flat(); }, at0 = ends();
        L.formats = {'1:1': {x: -.3, y: .2, scale: .5}}; const own = ends(); delete L.formats;
        LAYERS[0].camera = cleanCamera({paused: true, focusX: .6, focusY: .4, hold: '9:16'});
        const w = canvas.width, h = canvas.height, sh = focalShift(L, L, LAYERS[0].camera, w, h), held = ends(); if(!(Math.hypot(...sh) > .05)) fail.push('the focal point does not move the brush');
        if([own, held].some(v => Math.hypot(...v.map((n, i) => n - at0[i])) < .05)) fail.push('drawing ignores the focal point or the layout of this format');
        S.drawn = undefined; delete S.drawn; S.p.size = .06; stroke(...line); S.p.draw = 0; S.p.pattern = 0; RT.size(240, 1);
        paint.set(RT.frame(.2)); S.p.size = .001; none.set(RT.frame(.2)); S.p.size = .06;
        if(![[.31, .348], [.45, .325], [.59, .302], [.626, .48], [.648, .64]].every(p => on(...p))) fail.push('with a focal point held, the paint is not where the line was drawn');
        delete LAYERS[0].camera; S.drawn = keep; }
      LAYERS[0].on = true; saveHash(); stroke([.2, .8], [.8, .8]); at('pointerdown', .5, .5); at('pointerup', .5, .5);
      if(S.drawn.length !== 2) fail.push(`${S.drawn.length} strokes, not 2`);
      const two = JSON.stringify(S.drawn), link = await decodeHash(await encodeHash(linkObject())), back = expandLook(link.L[1].st);
      if(JSON.stringify(back.drawn) !== two) fail.push('a link loses the strokes');
      if(JSON.stringify(layersFromLook(JSON.parse(JSON.stringify(lookOfNow())))[1].st.drawn) !== two) fail.push('a saved scene loses the strokes');
      loadBank(2, {instant: true}); if(JSON.stringify(S.drawn) !== two || S.p.path === 7) fail.push('another preset loses the strokes, or shows them'); histGo(-1);
      histGo(-1); if(S.drawn?.length !== 1 || drawPad.hasAttribute('hidden')) fail.push('Undo does not take back one stroke, or ends the drawing'); histGo(1); if(JSON.stringify(S.drawn) !== two) fail.push('Redo does not bring it back');
      window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'})); if(!drawPad.hasAttribute('hidden')) fail.push('Escape does not finish');
      setDrawing(true); setOverview(true); if(!drawPad.hasAttribute('hidden')) fail.push('the drawing surface covers Overview'); setOverview(false);
      document.getElementById('drawClear').click(); if(S.drawn) fail.push('Clear leaves strokes');
      // drawn on and wiped away: empty at the seam, whole in the middle, the same either side of it; and mirrored strokes may cross the middle
      set({path: 7, strokes: 1, draw: 1, size: .1, wander: 1}); S.drawn = cleanDrawn([[[-.4, .2], [.4, .2]]]); RT.size(200, 1); const seam = RT.frame(0), mid = RT.frame(.5); S.p.size = .001; const bare = RT.frame(.5);
      if(RT.maxDiff(seam, bare) > 200 && RT.diff(seam, bare) > .1) fail.push('the loop does not start empty'); if(RT.diff(mid, bare) < 2) fail.push('the stroke does not show in the middle of the loop');
      set({path: 7, strokes: 1, draw: 0, size: .1, wander: 1, symmetry: 1}); S.drawn = cleanDrawn([[[-.4, .2], [-.05, .2]]]); const left = RT.frame(.3); set({path: 7, strokes: 1, draw: 0, size: .001, wander: 1, symmetry: 1}); if(RT.diff(left, RT.frame(.3)) < 1) fail.push('mirrored, a stroke on the left does not show');
    }
    return {fail, shot: RT.shot()};
  },
  // part of a timeline: each frame is the full export's own frame, and the playhead stays where it was
  async part(){
    const fail = [], keep = {...EXP}, tl = TL, real = window.encodeVideo, save = window.saveFile; let frames = null;
    window.saveFile = async () => 'saved';
    window.encodeVideo = async plan => {   // the frames themselves instead of a video
      const out = []; await warmFeedback(plan);
      for(let i = 0; i < plan.total; i++){ if(exportJob.cancel) return null; renderFrame(plan.phaseAt(i), (plan.first + i)/plan.fps, plan); const px = new Uint8Array(plan.w*plan.h*4); gl.readPixels(0, 0, plan.w, plan.h, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(px); }
      frames = out; return new Blob(['x']);
    };
    const look = (...defs) => { setLayers(defs.map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d})), 0); return lookOfNow(); };
    const run = async o => { Object.assign(EXP, o); frames = null; grainOverride = null; await startExport(); return frames; };   // with grain, as a real export has
    const compare = (whole, part, first, tol, name) => part.forEach((px, i) => { const d = RT.diff(px, whole[first + i]); if(!(d <= tol)) fail.push(`${name}: frame ${i} differs by ${d.toFixed(3)}`); });
    try{
      S.aspect = 1;
      const a = look({vis: 'truchet'}), b = look({vis: 'tiles'}), c = look({vis: 'rays'}), t = look({vis: 'gradField'}, {vis: 'rays', blend: 2}, {vis: 'fxTrails'});
      Object.assign(EXP, {format: 'webm', long: 120, fps: 12, speed: 1, repeats: 1, aa: 1, blur: 0, bake: false, sound: false});
      const clip = (look, start, end, track, more) => sanitizeClip({look, start, end, track, trans: 'fade', off: 0, ...more});
      TL = {v: 2, lanes: [0, 2, 2, 2], in: null, out: null, clips: [clip(a, 0, 2, 0), clip(b, 1, 3, 0, {off: .7, keys: [{key: 'scale', t: .7, v: 1}, {key: 'scale', t: 2.7, v: 2}]}), clip(c, 1.5, 4, 1, {fadeIn: 1}), clip(t, 3, 5, 0)]};
      await RT.compile([...new Set(TL.clips.flatMap(x => x.look.layers.map(l => l.st.scene)))]);
      tlSeek(.5); setPlaying(false); openExport(); if(EXP.tlPart !== 'all') fail.push('a part was chosen without markers');
      const whole = await run({timeline: true, tlPart: 'all'});
      TL.in = 1.5; TL.out = 2.5; compare(whole, await run({tlPart: 'marks'}), 18, 0, 'mid-transition');
      if(frames.length !== 12) fail.push(`${frames.length} frames, not 12`);
      TL.in = 3.75; TL.out = null; compare(whole, await run({tlPart: 'marks'}), 45, .5, 'trails');
      tlSel = TL.clips[2]; const n = (await run({tlPart: 'clip'})).length; if(n !== 30) fail.push(`${n} frames for the clip, not 30`);
      const go = startExport(); setTimeout(() => { if(exportJob) exportJob.cancel = true; }, 30); await go;
      if(tlHead !== .5 || !tlPlay || recording) fail.push('the playhead moved to ' + tlHead);
    } finally { window.encodeVideo = real; window.saveFile = save; closeExport(); tlStop(); TL = tl; tlSel = null; Object.assign(EXP, keep); saveTl(); }
    return {fail};
  },
  // keyframes on any slider: preview and export draw the same frame, and a keyed value draws as the slider set there would
  async keys(what){
    const fail = [], keep = {...EXP}, tl = TL, real = window.encodeVideo, save = window.saveFile; let frames = null, size = null;
    const px = () => { const p = new Uint8Array(canvas.width*canvas.height*4); gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    window.saveFile = async () => 'saved';
    window.encodeVideo = async plan => { frames = []; size = [canvas.width, canvas.height]; for(let i = 0; i < plan.total; i++){ renderFrame(plan.phaseAt(i), i/plan.fps, plan); frames.push(px()); } return new Blob(['x']); };
    try{
      S.aspect = 1;
      setLayers([layerFromDef({vis: 'tiles', preset: 0, blend: 0, key: 0}), layerFromDef({vis: 'truchet', preset: 0, blend: 2, key: 0, opacity: .8})], 1);
      LAYERS.forEach(l => { l.st.mo.on = false; });
      TL = {v: 2, lanes: [0, 2, 2, 2], in: null, out: null, clips: [sanitizeClip({look: lookOfNow(), start: 0, end: 4, track: 0, off: .3})]};
      const def = SCENES.truchet.params.find(d => !d[6] && keyInfo('truchet', 'p.' + d[0])), id = def[0], mid = (def[2] + def[3])/2;
      await RT.compile(['tiles', 'truchet']);
      tlEditClip(TL.clips[0]); const c = tlPlay.cur, slider = (obj, id) => sliderReg.find(r => r.obj === obj && r.id === id);
      const drag = (obj, id, ...values) => { const r = slider(obj, id).r; for(const v of values){ r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); } flushPendingSave(); };
      tlSeek(1); keyMenuDo('key', {t: 'slider', scope: 'p', id}, S.p); drag(S.p, id, def[2]);
      tlSeek(3); drag(S.p, id, mid, def[3]);
      tlSeek(1.5); keyMenuDo('key', {t: 'slider', scope: 'layer', id: 'x'}, LAYERS[1]); drag(LAYERS[1], 'x', .4);
      if(what === 'panel'){
        const keys = () => JSON.stringify(tlPlay?.cur?.keys || null), one = c.keys.find(k => k.t === 1.8 && k.key === 'layer.x');
        if(c.keys.length !== 3 || !one || one.v !== .4) fail.push('unexpected keys ' + keys());
        tlSeek(2); const shown = +slider(S.p, id).r.value, row = slider(S.p, id).r.closest('.row');
        if(Math.abs(shown - mid) > def[4] || !row.classList.contains('keyed')) fail.push(`the slider shows ${shown}, not ${mid}`);
        // one drag is one step, there and back
        const was = keys(), base = JSON.stringify(c.look); tlSeek(3); drag(S.p, id, mid, def[2] + def[4], def[2]);
        const now = keys(); if(now === was) fail.push('the drag changed no key');
        histGo(-1); if(keys() !== was) fail.push('one Undo did not take the drag back: ' + keys());
        histGo(1); if(keys() !== now) fail.push('Redo did not bring it back'); histGo(-1);
        if(tlPlay.cur !== c) fail.push('Undo left the clip');
        // the timing editor lists each keyed control once and changes nothing by itself
        editClipTiming(c, c.keys[0]); const dlg = document.querySelector('.timingDialog');
        if(dlg.querySelectorAll('.keyTrack').length !== 2 || dlg.querySelectorAll('.keyRow').length !== 3) fail.push('the editor does not list the keys');
        dlg.querySelector('form').requestSubmit(); if(keys() !== was) fail.push('applying the editor changed the keys: ' + keys());
        // reordering keeps keys on their layer; deleting it drops them
        setLayers([LAYERS[1], LAYERS[0]], 0); if(tlPlay.cur.keys.length !== 3) fail.push('reordering lost keys');
        setLayers([LAYERS[1]], 0); if(tlPlay.cur.keys.length) fail.push('a deleted layer kept its keys');
        histGo(-1); if(tlPlay.cur.keys.length !== 3) fail.push('Undo did not bring them back with the layer');
        const own = JSON.stringify(tlPlay.back); tlStop(); if(JSON.stringify(lookOfNow()) !== own) fail.push('Stop did not bring back the look from before');
      } else {
        Object.assign(EXP, {format: 'webm', long: 120, fps: 10, speed: 1, repeats: 1, aa: 1, blur: 0, bake: false, sound: false, seq: false, timeline: true, tlPart: 'all'});
        openExport(); EXP.timeline = true; grainOverride = null; await startExport();
        const W = canvas.width, H = canvas.height;
        const at = (t, change) => { tlShow(t); if(change) change(); [canvas.width, canvas.height] = size; renderFrame(phase, t, null); const p = px(); canvas.width = W; canvas.height = H; return p; };
        for(const i of [5, 15, 20, 27, 38]){ const d = RT.diff(at(i/10), frames[i]); if(d > .01) fail.push(`preview and export differ by ${d.toFixed(3)} at ${i/10} s`); }
        const v = keyValue(c.keys.filter(k => k.key === 'p.' + id), 2.3), x = keyValue(c.keys.filter(k => k.key === 'layer.x'), 2.3);
        const plain = at(2, () => { clearClip(LAYERS); const l = LAYERS.find(l => l.st.scene === 'truchet'); l.st.p[id] = v; l.x = x; });
        const d = RT.diff(plain, frames[20]); if(d > .01) fail.push(`a keyed value differs from the slider set there by ${d.toFixed(3)}`);
        if(RT.diff(frames[8], frames[27]) < 1) fail.push('the keys move nothing');
      }
    } finally { window.encodeVideo = real; window.saveFile = save; closeExport(); document.querySelector('.timingDialog')?.close(); tlStop(); TL = tl; tlSel = null; Object.assign(EXP, keep); saveTl(); }
    return {fail};
  },
  // twenty Robot poster results: no robot is blank, cut off by the frame or standing in the title bar
  // Output effects (Live tab): over any look, in order, one switch each, and out of the way when off
  async rack(what){
    const fail = [], chk = (c, m) => { if(!c) fail.push(m); }, q = s => document.querySelector(s), key = (code, o = {}) => window.dispatchEvent(new KeyboardEvent('keydown', {code, key: code.slice(-1), altKey: true, bubbles: true, cancelable: true, ...o}));
    window.saveFile = async () => 'saved';
    RACK.fade = 0; let t = 1; const put = (...ids) => { RACK.slots = ids.map(id => rackSlot(rackState(id))); rackShow(); }, pic = (ph = .3) => RT.frame(ph, t += 1/30);
    RT.scene('Rave stack'); RT.size(160, 1); await RT.compile([...scenesInUse(), 'fxKaleido', 'fxRgb', 'fxTrails', 'fxDither', 'flower']);
    const clean = pic();
    if(what === 'effects'){
      for(const id of rackEffects()){ await RT.compile([id]); put(id); if(SCENES[id].below) RACK.slots[0].L.st.p.when = 0; resetFeedback(); for(let k = 6; k; k--) pic(.3 - k/240); chk(RT.diff(clean, pic()) > .4, SCENES[id].name + ' changes nothing'); }
      return {fail, note: rackEffects().length + ' effects'};
    }
    if(what === 'draw'){
      put('fxKaleido', 'fxRgb'); const both = pic(), shot = RT.shot();
      chk(RT.diff(both, clean) > 5, 'two effects leave the picture as it was');
      rackBypass(); chk(RT.maxDiff(pic(), clean) <= 2, 'bypass is not the clean picture'); rackBypass(); chk(RT.maxDiff(pic(), both) <= 1, 'bypass and back changes the picture');
      rackToggle(0); const one = pic(); rackToggle(0); chk(RT.diff(one, both) > 3 && RT.diff(one, clean) > .5, 'one switch does not switch one effect');
      RACK.slots.reverse(); chk(RT.diff(pic(), both) > 1, 'the order makes no difference'); RACK.slots.reverse();
      RACK.slots[0].amt = 0; RACK.slots[1].amt = 0; chk(RT.maxDiff(pic(), clean) <= 2, 'Amount 0 is not the clean picture'); RACK.slots[0].amt = RACK.slots[1].amt = 1;
      // over one form, and the look itself is never touched
      RT.vis('flower'); const before = JSON.stringify(lookOfNow()), plain = withoutRack(() => pic()); chk(RT.diff(pic(), plain) > 1, 'nothing happens over a single form'); chk(JSON.stringify(lookOfNow()) === before, 'drawing changed the look'); chk(LAYERS.length === 1, 'drawing changed the layers');
      // Trails keep a history here too; the still of a slot is of the look alone
      put('fxTrails'); resetFeedback(); for(const p of [.1, .15, .2, .25]) pic(p); chk(RT.diff(pic(), plain) > .5, 'Trails leave no trail');
      put('fxDither'); const still = stageStill(); pic(phase); const withThem = thumbData(canvas, 0, 0, canvas.width, canvas.height); RACK.slots = []; pic(phase); const plainStill = stageStill();
      // as pictures, not as files: Chrome may move the small canvas between the graphics chip and the processor, and they shrink a picture a shade differently
      const px = async url => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const [a, b, c] = await Promise.all([still, plainStill, withThem].map(px)), same = RT.diff(a, b), far = RT.diff(c, b); chk(same < 1 && far > same*4 + 1, `a slot still has the effects in it (${same.toFixed(2)} from the bare look, which the effects change by ${far.toFixed(2)})`);
      // Finish comes after the effects: a crushed black can only darken what they drew
      put('fxKaleido'); GRADE.black = 1; const graded = pic(); GRADE.black = 0; const un = pic(); chk(RT.diff(graded, un) > .5 && graded.every((v, i) => i % 4 === 3 || v <= un[i] + 2), 'Finish is not applied after the effects');
      // the flyer's type stays clear of them unless asked
      const flyer = clone(FLYER); FLYER.on = true; flyerGen++; RT.size(320, 1); RACK.slots = []; const look0 = pic(); FLYER.on = false; const bare = pic(); FLYER.on = true; put('fxDither');
      const over = pic(); RACK.type = true; const under = pic(); RACK.type = false; FLYER = flyer; flyerGen++;
      chk(RT.diff(look0, bare) > .5, 'the flyer draws nothing here, so this checks nothing'); chk(RT.diff(over, under) > .5, 'the type switch does nothing');
      // a gap in the timeline stays black
      TL_BLANK = true; try{ const f = pic(); chk(f.every((v, i) => i % 4 === 3 || v === 0), 'a gap in the timeline is not black'); } finally { TL_BLANK = false; }
      // fades run on the clock, and Hold flips a switch
      put('fxKaleido'); RACK.fade = .2; RACK.slots[0].on = false; pic(); t += .5; const off = pic(); rackHold(0, 'pointer', true); pic(); pic(); const mid = RACK.slots[0].ease; for(let k = 0; k < 9; k++) pic();
      chk(mid > 0 && mid < 1 && RACK.slots[0].ease === 1, 'the fade does not run: ' + mid); window.dispatchEvent(new Event('pointerup')); for(let k = 0; k < 9; k++) pic(); chk(RT.maxDiff(pic(), off) <= 1, 'letting go does not bring the picture back');
      return {fail, shot};
    }
    if(what === 'melt'){   // Melting cut: clean until the look changes, then the old picture carried along by the new one, then clean again
      await RT.compile(['fxCarry', 'streakTunnel']); LAYERS.forEach(l => l.st.g.grain = 0); put('fxCarry'); Object.assign(RACK.slots[0].L.st.p, {when: 1, hold: 1, heal: 0, leak: 0}); t += 20; pic();
      const old = pic(), same = pic(); chk(RT.maxDiff(old, same) <= 2, 'it changes a look that has not changed');
      RT.vis('streakTunnel'); RT.size(160, 1); S.g.grain = 0; let ph = .3, held; for(let k = 0; k < 15; k++) held = pic(ph += 1/240); const shot = RT.shot(), plain = withoutRack(() => pic(ph));
      const a = RT.diff(held, old), b = RT.diff(held, plain); chk(a > 1, 'the old picture does not move'); chk(a < b, `the old picture is gone: ${a.toFixed(1)} from it, ${b.toFixed(1)} from the new one`);
      for(let k = 0; k < 30; k++) held = pic(ph); chk(RT.maxDiff(held, plain) <= 2, 'the new look does not come back');
      return {fail, shot, note: `${a.toFixed(1)} from the old picture, ${b.toFixed(1)} from the new`};
    }
    if(what === 'panel'){
      setTab('live'); const add = id => { const s = q('#fxAdd'); s.value = id; s.dispatchEvent(new Event('change')); };
      RACK.slots = []; rackShow(); add('fxKaleido'); add('fxRgb'); add('fxTrails');
      chk(RACK.slots.length === 3 && document.querySelectorAll('.fxSlot').length === 3, 'adding effects');
      q('#fxOn2').click(); chk(!RACK.slots[1].on, 'the switch'); key('Digit2'); chk(RACK.slots[1].on, 'Alt+2'); key('Digit2', {repeat: true}); chk(RACK.slots[1].on, 'a held Alt+2 repeats');
      const bank = S.bank; key('Digit7'); chk(S.bank === bank, 'Alt+7 with no seventh effect loads a preset'); key('Digit0'); chk(RACK.bypass, 'Alt+0'); q('#fxBypass').click(); chk(!RACK.bypass, 'the bypass button');
      q('#fxDn1').click(); chk(RACK.slots.map(s => s.L.st.scene).join() === 'fxRgb,fxKaleido,fxTrails', 'moving an effect'); q('#fxEdit2').click(); chk(document.querySelectorAll('.fxParams .row').length === SCENES.fxKaleido.params.length, 'Edit shows its sliders');
      const pre = q('#fxPre2'); pre.value = '2'; pre.dispatchEvent(new Event('change')); chk((RACK.slots[1].L.st.bank|0) === 2, 'the preset menu');
      // MIDI: a pad on a switch, a pad that holds, a knob on Amount and on one of the effect's sliders
      const amt = document.querySelectorAll('.fxAmt .row')[1], param = q('.fxParams input[type=range]'), tgs = [targetOf(q('#fxOn1')), targetOf(q('#fxHold2')), targetOf(amt), targetOf(param)];
      chk(tgs.every(Boolean), 'MIDI cannot reach every control'); const midi = SETTINGS.midi, pick = SETTINGS.pickup; SETTINGS.pickup = false; SETTINGS.midi = tgs.map((target, i) => ({key: i < 2 ? 'note:0:' + (40 + i) : 'cc:0:' + (18 + i), target}));
      onMidi([0x90, 40, 100]); onMidi([0x80, 40, 0]); chk(!RACK.slots[0].on, 'a pad on the switch'); onMidi([0x90, 41, 100]); chk(RACK.slots[1].hold.size === 1, 'a pad that holds'); onMidi([0x80, 41, 0]); chk(!RACK.slots[1].hold.size, 'the pad let go');
      onMidi([0xb0, 20, 0]); chk(RACK.slots[1].amt === 0, 'a knob on Amount'); onMidi([0xb0, 21, 127]); chk(RACK.slots[1].L.st.p[tgs[3].id] === tgs[3].max, 'a knob on a slider');
      chk(presetValueFor(tgs[2], stateFromEntry(currentEntry(), 0)) === 1 && presetValueFor(tgs[3], stateFromEntry(currentEntry(), 0)) !== undefined, 'Reset to preset'); SETTINGS.midi = midi; SETTINGS.pickup = pick;
      // they outlast the look, the project carries them, and a damaged file is made safe
      loadScene(0); chk(RACK.slots.length === 3, 'a new scene drops the effects'); rackSaveNow(); const want = JSON.stringify(rackData()); chk(localStorage.getItem(RACK_KEY) === want, 'the browser does not remember them');
      const file = JSON.parse(JSON.stringify(projectData())); RACK.slots = []; window.confirm = () => true; const said = openProject(file); chk(/opened/.test(said) && JSON.stringify(rackData()) === want, 'a project does not bring them back: ' + said);
      delete file.rack; openProject(file); chk(!RACK.slots.length, 'an older project keeps the last effects');
      rackLoad({slots: [null, {}, {st: {scene: 'flower'}}, {st: {scene: '__proto__'}}, {st: {scene: 'fxKaleido', bank: 99, p: {segments: 1e9, angle: 'x'}, pal: {stops: ['<b>']}}, amt: 7}, ...Array(12).fill({st: {scene: 'fxRgb'}})], fade: -1});
      chk(RACK.slots.length <= RACK_MAX && RACK.slots.every(s => isFx(s.L.st.scene)) && RACK.slots[0].amt === 1 && RACK.slots[0].L.st.p.segments === 24 && Number.isFinite(RACK.slots[0].L.st.p.angle) && RACK.fade === .25, 'a damaged file');
      // Copy to layers: the same picture, now part of the look
      RT.scene('Rave stack'); RT.size(160, 1); RACK.fade = 0; put('fxKaleido', 'fxRgb'); RACK.slots[1].amt = .6; RACK.slots[1].on = true; const live = pic(), n = LAYERS.length; await RT.compile(scenesInUse()); rackToLayers(); await RT.compile(scenesInUse());
      chk(LAYERS.length === n + 2 && RACK.bypass, 'Copy to layers'); RT.size(160, 1); chk(RT.diff(pic(), live) < 3, 'the copied layers look different: ' + RT.diff(pic(), live).toFixed(1)); RACK.bypass = false; RACK.slots = []; rackShow();
      return {fail};
    }
    // export: in by default, out when unticked, Trails grown before frame one, and the shaders waited for
    Object.assign(EXP, {format: 'png', long: 240, fps: 24, speed: 4, aa: 1, blur: 0, seq: false, timeline: false});
    const run = async () => { let first = null, second = null, last = null, calls = 0; const rf = renderFrame; window.renderFrame = (...a) => { rf(...a); calls++; if(a[1] >= 0){ const px = new Uint8Array(canvas.width*canvas.height*4); gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px); if(!first) first = px; else second = second || px; last = px; } };
      try{ await startExport(); } finally { window.renderFrame = rf; } return {first, second, last, calls, said: q('#eStatus').textContent}; };
    RT.vis('flower'); S.g.loop = 4; RACK.slots = []; openExport(); const a = await run(); chk(!q('#eFx'), 'a tick box with no effects');
    closeExport(); delete progCache.fxPoster; put('fxPoster'); openExport(); chk(q('#eFx')?.checked, 'the tick box'); const b = await run(); chk(/^Saved/.test(b.said), 'the export: ' + b.said); chk(RT.diff(a.first, b.first) > 1, 'the export leaves the effects out');
    q('#eFx').checked = false; q('#eFx').dispatchEvent(new Event('change')); const c = await run(); chk(RT.maxDiff(a.first, c.first) <= 1, 'unticked, the export still has them'); EXP.fx = true;
    closeExport(); put('fxTrails'); openExport(); const d = await run(); chk(d.calls > a.calls, 'Trails are not grown before the first frame'); chk(RT.diff(d.first, d.last) < RT.diff(d.first, d.second)*1.6 + .35, `the loop jumps with Trails: ${RT.diff(d.first, d.last).toFixed(1)} at the seam, ${RT.diff(d.first, d.second).toFixed(1)} after it`); closeExport(); RACK.slots = []; rackShow();
    return {fail, note: `${a.calls} and ${d.calls} frames`};
  },
  async posters(id0){
    const [shape, half] = id0.split(' '), fail = [], id = EX_RECIPES.findIndex(r => r.name === 'Robot poster'), sheet = document.createElement('canvas'), ar = {tall: .5625, wide: 1.7778}[shape];
    RT.size(shape === 'tall' ? 160 : 220, ar); const w = canvas.width, h = canvas.height, x = sheet.getContext('2d'); sheet.width = w*5; sheet.height = h*2;
    await RT.compile(['shape', 'lines', 'mechkit', 'texture', 'textReveal']);
    const one = recipeLook(id, 5, 2), J = JSON.stringify, kept = recipeLook(id, 6, 2, false, [null, one.layers[1], null, null]);
    if(J(one) !== J(recipeLook(id, 5, 2)) || J(one) === J(recipeLook(id, 6, 2)) || J(kept.layers[1]) !== J(one.layers[1])) fail.push('a seed does not repeat, or a locked robot changed');
    for(let i = half === 'b' ? 10 : 0, end = i + 10; i < end; i++){
      const look = recipeLook(id, 1 + Math.floor(i/9), i % 9); setLayers(layersFromLook(look), 3); for(const l of LAYERS) l.st.aspect = ar; RT.size(Math.max(w, h), ar);
      RT.frame(.4); x.drawImage(canvas, (i % 5)*w, Math.floor(i % 10/5)*h);
      LAYERS.forEach((l, k) => { l.on = k === 1; }); LAYERS[1].st.p.shadow = 0;   // the robot alone, on black
      for(const ph of [.1, .6]){
        const px = RT.frame(ph); let x0 = w, x1 = -1, y0 = h, y1 = -1, n = 0;
        for(let y = 0; y < h; y++) for(let c = 0; c < w; c++){ const at = (y*w + c)*4; if(px[at] + px[at+1] + px[at+2] > 24){ n++; x0 = Math.min(x0, c); x1 = Math.max(x1, c); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
        if(n < w*h*(shape === 'tall' ? .06 : .02)) fail.push(`#${i + 1}: only ${n} pixels of robot`);
        else if(x0 < 2 || x1 > w - 3 || y1 > h - 3 || y0 < h*.16) fail.push(`#${i + 1} at ${ph}: cropped (${x0}-${x1} of ${w}, ${y0}-${y1} of ${h})`);
      }
    }
    return {fail, shot: sheet.toDataURL()};
  },
  // motion baked from an audio file depends on the time in the file alone: not on the frame rate, or on where the export starts
  async baked(){
    const fail = [], times = [.4, 1, 1.5, 2.3, 3.1, 3.6, 4.4, 5.2, 5.9], thump = RT.thumps(times);
    const buffer = await decodeAudioFile(RT.wav(6.5, t => thump(t) + .03*Math.sin(2*Math.PI*1000*t)));
    try{
      recording = {cancel: false}; exportJob = recording;
      const envelopes = await bakeBands(buffer);
      for(const fps of [24, 30, 60]){
        recording = {cancel: false}; const hit = []; let last = 0;
        for(let i = 0; i < 6.4*fps; i++){ bakeFrame(i/fps, {envelopes}); if(recording.kicks > last){ hit.push(i); last = recording.kicks; } }
        const want = times.map(t => Math.ceil(t*fps - 1e-6));
        if(hit.length !== want.length || hit.some((f, k) => f < want[k] || f > want[k] + 1)) fail.push(`${fps} fps: beats on frames ${hit}, expected ${want} or one later`);
      }
      const o = {envelopes, audioAt: 0, spectrum: spectrumBaker(buffer)}, p = {envelopes, audioAt: 4, spectrum: spectrumBaker(buffer)}; let worst = 0;
      const whole = [], a = {cancel: false}, b = {cancel: false}, see = () => ({spec: recording.spec.slice(), at: JSON.stringify([recording.bands, recording.kicks, recording.kick(1/3, recording.audioTime)])});
      recording = a; for(let i = 0; i < 180; i++){ bakeFrame(i/30, o); whole.push(see()); }
      recording = b; for(let i = 0; i < 60; i++){ bakeFrame(i/30, p); const s = see(); worst = Math.max(worst, RT.maxDiff(s.spec, whole[120 + i].spec)); if(s.at !== whole[120 + i].at) fail.push('levels differ at frame ' + i); }
      if(worst > 2) fail.push(`Spectrum differs by ${worst} of 255 when the export starts later`);
      const before = b.spec.slice(); bakeFrame(59/30, p); if(RT.maxDiff(before, b.spec)) fail.push('a second sample of one frame differs');
      const at = whole[31].spec, top = row => at.slice(row*SPEC_W, (row + 1)*SPEC_W), tone = Math.round(Math.log(1000/SPEC_LO)/Math.log(SPEC_HI/SPEC_LO)*SPEC_W);
      for(const row of [0, 1, 2]) if(Math.max(...top(row).slice(tone - 4, tone + 5)) < 120) fail.push(`row ${row} does not show the 1 kHz tone`);
      if(new Set(top(3)).size < 8) fail.push('row 3 has no waveform');
      // an analyser hears the same tone at the same level
      const ctx = new OfflineAudioContext(1, 48000, 48000), src = ctx.createBufferSource(), an = ctx.createAnalyser(), live = new Uint8Array(1024);
      const tones = await decodeAudioFile(RT.wav(1, t => .1*Math.sin(2*Math.PI*1000*t))); src.buffer = tones; src.connect(an).connect(ctx.destination); src.start(); await ctx.startRendering();
      an.smoothingTimeConstant = 0; an.getByteFrequencyData(live);
      const steady = spectrumBaker(tones, false)(90), d = Math.abs(Math.max(...spectrumColumns(live, 48000, 2048, SPEC_W))*255 - Math.max(...steady.slice(0, SPEC_W)));
      if(d > 4) fail.push(`the level is ${d.toFixed(1)} of 255 from an analyser's`);
      // Spectrum draws the baked file, and its own loop without one
      RT.vis('spectrum'); RT.size(200, 1); await RT.compile(['spectrum']);
      recording = {cancel: false}; const own = RT.frame(.3); bakeFrame(1.03, o); const file = RT.frame(.3);
      if(RT.diff(own, file) < 1) fail.push('Spectrum ignores the baked file');
      // Strobe's cap: never closer together than the gap
      const kick = bakedKick([10, 20, 30, 60, 90], 100, .5), seen = new Set(); for(let t = 0; t < 3; t += .01) seen.add(Math.round((t - kick(t))*100));
      const pass = [...seen].filter(x => x >= 0).sort((x, y) => x - y); if(pass.some((x, i) => i && x - pass[i - 1] < 49)) fail.push('beats pass the flash cap: ' + pass);
    } finally { recording = exportJob = null; }
    return {fail, shot: RT.shot()};
  },
  // the files a timeline export saves: part of a timeline, with motion from an audio file, a transition and trails, holds
  // the same pictures as that stretch of the whole timeline. (`part` checks the frames before they are encoded.)
  async timelineFile(fmt){
    const fail = [], keep = {...EXP}, file = AUDIO.file, tl = TL, realSave = saveFile, realEncode = encodeVideo, realFrame = renderFrame;
    let got = null, again = 0; window.saveFile = async (name, blob) => { got = {name, blob}; return 'saved'; };
    const look = (...defs) => { setLayers(defs.map(d => layerFromDef({preset: 0, blend: 0, key: 0, ...d})), 0); LAYERS[0].routes = cleanRoutes({scale: {source: 'aBass', from: 1, to: 2.5}}); return lookOfNow(); };
    const run = async o => { Object.assign(EXP, o); got = null; await startExport(); if(!got) throw new Error('nothing was saved: ' + expEl.querySelector('#eStatus').textContent); return got.blob; };
    const pixels = (src, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(src, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const video = async blob => {
      const el = document.createElement('video'); el.muted = true; el.preload = 'auto'; el.src = URL.createObjectURL(blob);
      await new Promise((r, j) => { el.onloadeddata = r; el.onerror = () => j(new Error('the file does not play')); });
      return el;
    };
    // every picture in a saved file
    const read = async (blob, fps, n) => {
      const out = [];
      if(fmt === 'hap'){
        const f = hapRead(new Uint8Array(await blob.arrayBuffer())); f.frames.forEach((_, i) => out.push(f.picture(i)));
      } else if(fmt === 'png'){
        const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer);
        for(let at = 0; v.getUint32(at, true) === 0x04034b50;){   // stored, not compressed: each file follows its header
          const size = v.getUint32(at + 18, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
          const img = await createImageBitmap(new Blob([b.subarray(from, from + size)], {type: 'image/png'})); out.push(pixels(img, img.width, img.height)); img.close(); at = from + size;
        }
      } else if(fmt === 'gif'){
        const d = new ImageDecoder({data: await blob.arrayBuffer(), type: 'image/gif'}); await d.tracks.ready; await d.completed;
        for(let i = 0; i < d.tracks.selectedTrack.frameCount; i++){ const {image} = await d.decode({frameIndex: i}); out.push(pixels(image, image.displayWidth, image.displayHeight)); image.close(); }
        d.close();
      } else {
        // On GitHub's Macs, Safari's player gives up on a good file about once in 25 checks, at a different frame each time
        // ("Media failed to decode"), and then never answers a seek. So open the same file again; a broken one fails every time.
        for(let tries = 1; ; tries++) try{ return await readVideo(blob, fps, n); }catch(e){ if(tries === 4) throw e; again++; }
      }
      return out;
    };
    const readVideo = async (blob, fps, n) => {
      const el = await video(blob), out = [];
      try{
        const broke = new Promise((_, j) => { el.onerror = () => j(new Error(`the file stops playing at ${el.currentTime.toFixed(2)} s: ${el.error?.message}`)); }); broke.catch(() => {});
        if(Math.abs(el.duration - n/fps) > .002) fail.push(`${el.duration} s long, not ${n/fps}`);
        // `seeked` can come before the picture changes, so wait for the frame itself
        for(let i = 0; i < n; i++){
          const shown = new Promise(r => { const see = (_, m) => Math.abs(m.mediaTime - i/fps) < .5/fps ? r() : el.requestVideoFrameCallback(see); el.requestVideoFrameCallback(see); setTimeout(r, 5000); });
          await Promise.race([broke, new Promise(r => { el.onseeked = r; el.currentTime = (i + .2)/fps; }).then(() => shown)]); if(el.error) await broke; out.push(pixels(el, el.videoWidth, el.videoHeight));
        }
        return out;
      } finally { el.onerror = null; URL.revokeObjectURL(el.src); }
    };
    try{
      S.aspect = 1; const a = look({vis: 'truchet'}), b = look({vis: 'rays'}, {vis: 'fxTrails'});
      const clip = (look, start, end) => sanitizeClip({look, start, end, track: 0, trans: 'fade', off: 0});
      TL = {v: 2, lanes: [0, 2, 2, 2], in: 1.5, out: 3, clips: [clip(a, 0, 2.2), clip(b, 1.8, 4)]};
      await RT.compile(['truchet', 'rays', 'fxTrails']);
      AUDIO.file = RT.wav(4, RT.thumps([.4, 1.7, 2.3, 2.6]));
      const fps = 10, first = 15, n = 15;
      Object.assign(EXP, {format: fmt === 'recorder' ? 'webm' : fmt, long: 96, gifLong: 96, fps, gifFps: fps, speed: 1, gifSpeed: 1, repeats: 1, mbps: 8, dither: 'none', palette: 'local', aa: 1, blur: 0, bake: true, sound: false, audioAt: 0, audioOnce: false});
      tlSeek(0); setPlaying(false); openExport(); if(!EXP.timeline || EXP.tlPart !== 'marks') fail.push('the dialog did not choose the marked part of the timeline');
      if(fmt === 'recorder'){   // what a browser without WebCodecs uses: drawing a frame must not add to the time each one lasts
        // Another check drawing on the same machine can hold a whole take up, so a late one is recorded again. A recorder that
        // adds the drawing to each frame's time is late in every take.
        for(let tries = 1; ; tries++){
          const at = [], drew = []; window.encodeVideo = plan => recordRealtime(plan);
          window.renderFrame = (ph, now, o) => { const t0 = performance.now(); realFrame(ph, now, o); for(const t = performance.now() + 60; performance.now() < t;); if(now >= o.first/o.fps - 1e-6){ at.push(t0); drew.push(performance.now() - t0); } };
          const el = await video(await run({})), middle = a => a.sort((x, y) => x - y)[a.length >> 1];
          // a frame lasts 100 ms, or as long as it took to draw where the machine is slower than that; never the two together
          const gaps = at.slice(1).map((t, i) => t - at[i]), late = middle(gaps.map((g, i) => g - Math.max(100, drew[i]))), mid = middle(gaps), draw = middle(drew);
          URL.revokeObjectURL(el.src);
          if(at.length !== n) fail.push(`${at.length} frames, not ${n}`);
          const off = late > 30 || late < -20;   // the middle one, so a stall on a busy machine doesn't count
          if(off && tries < 3) continue;
          if(off) fail.push(`a frame every ${mid.toFixed(0)} ms, not 100 (each took ${draw.toFixed(0)} ms to draw), in ${tries} takes`);
          return {fail, note: `a frame every ${mid.toFixed(0)} ms${tries > 1 ? `, at take ${tries}` : ''}`};
        }
      }
      const whole = await read(await run({tlPart: 'all'}), fps, 40), part = await read(await run({tlPart: 'marks'}), fps, n);
      if(!/^timeline-1\.5-3s-96x96-10fps/.test(got.name)) fail.push('the file is called ' + got.name);
      if(whole.length !== 40 || part.length !== n) fail.push(`${whole.length} and ${part.length} frames, not 40 and ${n}`);
      const tol = fmt === 'webm' && APPLE_BROWSER ? 10 : fmt === 'webm' || fmt === 'mp4' ? 6 : .5; let worst = 0, apart = 0;   // video is lossy, and Safari's WebM takes a few frames to sharpen after a cut
      for(let i = 0; i < Math.min(n, part.length); i++){
        const d = RT.diff(part[i], whole[first + i]); worst = Math.max(worst, d); apart += RT.diff(part[i], whole[i])/n;
        if(!(d <= tol)) fail.push(`frame ${i} differs by ${d.toFixed(2)} from the whole timeline's`);
      }
      if(apart < 3*tol) fail.push(`the pictures hardly change (${apart.toFixed(2)}), so this proves nothing`);
      return {fail, note: `differs by ${worst.toFixed(2)}, other frames by ${apart.toFixed(0)}${again ? `, opened again ${again}×` : ''}`};
    } finally { window.saveFile = realSave; window.encodeVideo = realEncode; window.renderFrame = realFrame; closeExport(); tlStop(); TL = tl; tlSel = null; AUDIO.file = file; Object.assign(EXP, keep); saveTl(); }
  },
  // the soundtrack: a thump in the file and the frame that reacts to it are within one frame of each other
  async sound(what){
    let codec = ''; const [fmt, source] = what.split(' '), fail = [], keep = {...EXP}, file = AUDIO.file, tl = TL, realSave = saveFile, realFrame = renderFrame;
    let got = null, beats = [], cancelAt = -1; window.saveFile = async (name, blob) => { got = blob; return 'saved'; };
    window.renderFrame = (ph, now, o) => { bakeFrame(now, o); beats.push(recording.kicks); if(beats.length === cancelAt) exportJob.cancel = true; };   // only the timing matters here, so nothing is drawn
    try{
      const found = await soundCodec(fmt); if(!found) return {fail: [`no sound encoder for ${fmt}`]}; codec = found.name;
      RT.vis('truchet'); S.aspect = 1; S.g.loop = 2; await RT.compile(['truchet']);
      const look = lookOfNow(), times = [.5, 1.1, 1.75, 2.5, 3.3];
      AUDIO.file = RT.wav(4, RT.thumps(times));
      Object.assign(EXP, {format: fmt, long: 64, speed: 1, repeats: 1, mbps: 4, aa: 1, blur: 0, bake: true, sound: true, audioAt: 0, audioOnce: false});
      if(source === 'timeline') TL = {v: 2, lanes: [0, 2, 2, 2], in: 1, out: 3, clips: [sanitizeClip({look, start: 0, end: 4, track: 0, trans: 'cut'})]};
      openExport();
      Object.assign(EXP, {timeline: source === 'timeline', tlPart: 'marks'});
      const run = async o => { Object.assign(EXP, o); got = null; beats = []; await startExport(); if(!got) throw new Error(expEl.querySelector('#eStatus').textContent); return (await decodeAudioFile(got)); };
      const start = source === 'timeline' ? 1 : 0;   // the marked part begins a second into the file
      for(const fps of [24, 30, 60]){
        const heard = await run({fps}), on = RT.onsets(heard.getChannelData(0), heard.sampleRate), want = times.map(t => t - start).filter(t => t > 0 && t < 2);
        if(on.length !== want.length) fail.push(`${fps} fps: heard ${on.length} thumps, not ${want.length}`);
        const flash = beats.map((n, i) => i && n > beats[i - 1] ? i/fps : -1).filter(t => t >= 0);
        want.forEach((t, i) => {
          if(Math.abs(on[i] - t) > .004) fail.push(`${fps} fps: a thump at ${t} is heard at ${on[i]?.toFixed(4)}`);
          if(Math.abs(flash[i] - on[i]) > 1/fps + .001) fail.push(`${fps} fps: the flash at ${flash[i]?.toFixed(3)} is more than a frame from the sound at ${on[i]?.toFixed(3)}`);
        });
        if(Math.abs(heard.duration - 2) > .08) fail.push(`${fps} fps: ${heard.duration} s of sound, not 2`);
      }
      if(source === 'look'){
        const later = await run({fps: 30, audioAt: 3}), on = RT.onsets(later.getChannelData(0), later.sampleRate);
        if(on.length !== 2 || Math.abs(on[0] - .3) > .004 || Math.abs(on[1] - 1.5) > .004) fail.push('starting at 3 s and repeating, thumps are at ' + on.map(t => t.toFixed(3)));
        const once = await run({audioOnce: true}), after = RT.onsets(once.getChannelData(0), once.sampleRate);
        if(after.length !== 1 || beats[59] !== beats[20]) fail.push('the file repeats when it should fall silent');
        AUDIO.file = RT.wav(1, t => .6*Math.sin(2*Math.PI*440*t)); const end = (await run({audioAt: 0, audioOnce: false})).getChannelData(0), level = t => Math.max(...end.slice(t*48000 - 200, t*48000).map(Math.abs));
        if(level(1.5) < .4 || level(1.99) > .1) fail.push('no fade at the end');
        const slow = await run({speed: 2}); if(Math.abs(slow.duration - 1) > .08) fail.push('at 2× the sound is ' + slow.duration + ' s, not 1');
        got = null; beats = []; cancelAt = 20; await startExport(); cancelAt = -1;
        if(got || recording || !/cancelled/i.test(expEl.querySelector('#eStatus').textContent)) fail.push('cancelling did not stop cleanly');
        await run({speed: 1});
        let silent = true; try{ await run({sound: false}); silent = false; }catch(e){} if(!silent) fail.push('there is sound with Include sound off');
      }
    } finally { window.saveFile = realSave; window.renderFrame = realFrame; closeExport(); AUDIO.file = file; TL = tl; Object.assign(EXP, keep); }
    return {fail, note: codec};
  },
  // the benchmark times what it is asked to, names a shader that fails, stops when told, and puts the look back
  async benchmark(how){
    const fail = [], source = SCENES.pills.glsl, say = () => {};
    RT.scene('Porthole'); await RT.compile(scenesInUse()); setPlaying(false); phase = .3;
    const before = JSON.stringify(LAYERS.map(l => l.st)), size = [canvas.width, canvas.height];
    if(how === 'run'){
      SCENES.pills.glsl = source.replace('float s = u_cell', 'float s = u_cell_broken');
      const r = await runBenchmark({visualizers: ['truchet', 'pills', 'fxKaleido'], scenes: ['Porthole']}, say, {cancel: false});
      SCENES.pills.glsl = source; delete progFailed.pills;
      if(Object.keys(r.visualizers).join() !== 'truchet,fxKaleido') fail.push('measured ' + Object.keys(r.visualizers));
      if(!(r.scenes.Porthole && r.scenes.Porthole.median > 0 && r.scenes.Porthole.p95 >= r.scenes.Porthole.median)) fail.push('no time for the scene');
      if(!(r.visualizers.truchet && Number.isFinite(r.visualizers.truchet.compile))) fail.push('no compile time');
      if(r.failed.length !== 1 || r.failed[0].name !== SCENES.pills.name || !/u_cell_broken/.test(r.failed[0].error)) fail.push('failures: ' + JSON.stringify(r.failed));
      if(!r.complete || !r.gpu || !r.browser || r.size !== 960) fail.push('details missing');
    } else {
      const job = {cancel: false}, run = runBenchmark('all', say, job); setTimeout(() => { job.cancel = true; }, 1500);
      const r = await run; if(r.complete || r.failed.length || Object.keys(r.visualizers).length > 60) fail.push('did not stop cleanly: ' + JSON.stringify(r.failed));
    }
    if(recording) fail.push('still recording');
    if(JSON.stringify(LAYERS.map(l => l.st)) !== before || phase !== .3 || playing) fail.push('the look or playback changed');
    if(canvas.width !== size[0] || canvas.height !== size[1]) fail.push('the size changed');
    RT.size(160, S.aspect); if(RT.spread(RT.frame(.3)) < 4) fail.push('blank afterwards');
    return {fail, shot: RT.shot()};
  },
  // a track on the timeline: its tempo is found, clips snap to its beats, it plays along, and the export starts it at the same place
  async music(){
    const fail = [], tl = TL, zoom = SETTINGS.tlZoom, snap = SETTINGS.tlSnap, wait = async (f, what) => { for(const end = performance.now() + 60000; !f();){ if(performance.now() > end) throw new Error('waited too long for ' + what); await new Promise(r => setTimeout(r, 20)); } };
    try{
      RT.vis('truchet'); S.g.loop = 4; RT.size(64, 1); await RT.compile(['truchet']); const look = lookOfNow(), per = 60/125, times = Array.from({length: 40}, (_, i) => .3 + i*per);
      TL = {v: 2, lanes: [0, 2, 2, 2], in: null, out: null, clips: [sanitizeClip({look, start: 0, end: 4, track: 0, trans: 'cut'})]}; SETTINGS.tlZoom = 60; SETTINGS.tlSnap = 1; tlOpen(true); tlSeek(0);
      await musicLoad(RT.wav(times.length*per, RT.thumps(times))); if(!AUDIO.file) throw new Error('the track did not load');
      if(!AUDIO.el.paused) fail.push('loading the track plays it'); await wait(() => musicOf() && !musicOf().busy, 'the tempo');
      if(Math.abs(TL.music.bpm - 125) > .05 || Math.abs(TL.music.first - .3) > .02) fail.push('found ' + JSON.stringify(TL.music));
      const wave = tlDock.querySelector('.tlWave'), px = wave.getContext('2d').getImageData(0, 0, wave.width, wave.height).data; if(!px.some(v => v)) fail.push('no waveform');
      // drag the clip by its middle to just past a beat, then its end, then with Alt held
      const drag = (el, dx, altKey) => { const cv = tlDock.querySelector('.tlCv'), r = el.getBoundingClientRect(), at = (type, x) => el.dispatchEvent(new PointerEvent(type, {bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: r.top + r.height/2, altKey})), x = r.left + r.width/2; cv.setPointerCapture = () => {}; at('pointerdown', x); at('pointermove', x + dx/2); at('pointermove', x + dx); at('pointerup', x + dx); };
      const beat = t => Math.abs((t - TL.music.first)/per - Math.round((t - TL.music.first)/per))*per < .011, c = TL.clips[0], blk = () => tlDock.querySelector('.tlBlk');
      TL.clips[0].end = c.start + 3.9; tlHead = 0; tlRender(); drag(blk(), 60*(.3 + per) + 4); if(!beat(c.start) && !beat(c.end) || c.start < .5) fail.push('a moved clip is off the beat: ' + c.start);
      drag(blk().querySelector('.tlH.r'), 60*per*2 + 3); if(!beat(c.end)) fail.push('a trimmed end is off the beat: ' + c.end);
      const was = c.start; drag(blk(), 13, true); if(Math.abs(c.start - was - 13/60) > .011) fail.push('Alt does not place it freely');
      // playing: the track runs with the playhead, and stops with it
      c.start = 0; c.end = 60; TL.music.at = 1; tlSeek(2); RT.release(); tlStart(); const el = AUDIO.el; await wait(() => !el.paused && tlHead > 2.5 || musicOff, 'the track to play');
      if(musicOff) fail.push('the browser would not play the track'); else { let off = 9; for(let i = 0; i < 40 && off > .12; i++){ await new Promise(r => setTimeout(r, 50)); off = Math.abs(el.currentTime - tlHead - 1); } if(off > .12) fail.push('the track is ' + off.toFixed(2) + ' s from the playhead'); }
      setPlaying(false); if(!el.paused) fail.push('it plays on when paused'); RT.hold();
      const keep = EXP.bake; EXP.bake = true; openExport(); if(expEl.querySelector('#eAt').value !== '0:01.00') fail.push('the export dialog starts the track at ' + expEl.querySelector('#eAt').value);
      const plan = exportPlan(); exportJob = {cancel: false}; try{ await prepareAudio(plan, 'gif'); } finally { exportJob = null; closeExport(); EXP.bake = keep; EXP.timeline = false; } if(plan.audioAt !== 1) fail.push('an export starts the track at ' + plan.audioAt);
      const saved = JSON.parse(JSON.stringify(projectData())).timeline.music; if(saved?.bpm !== TL.music.bpm || saved.at !== 1 || saved.name !== 'test.wav') fail.push('a project file has ' + JSON.stringify(saved));
      return {fail, note: `${TL.music.bpm} BPM`};
    } finally { RT.hold(); tlStop(); audioStop(); TL = tl; tlSel = null; SETTINGS.tlZoom = zoom; SETTINGS.tlSnap = snap; saveTl(); tlOpen(false); }
  },
  // saved gradients travel in library and project files, and files from before they did still open
  async files(){
    const fail = [], keep = USER_PALS, ask = window.confirm; window.confirm = () => true;
    try{
      USER_PALS = [{n: 'Dusk', stops: ['#102030', '#ffeecc']}];
      const file = JSON.parse(JSON.stringify(projectData())), old = JSON.parse(JSON.stringify(file)); delete old.gradients;
      if(openProject(old) !== 'Project opened.' || USER_PALS.length !== 1) fail.push('an older project');
      if(openProject(file) !== 'Project opened.' || USER_PALS.length !== 1) fail.push('the same project twice');
      USER_PALS = [];
      if(!/Added 1 saved gradient\./.test(openProject(file)) || USER_PALS[0]?.n !== 'Dusk') fail.push('gradients did not come back');
      if(openProject({...file, gradients: [{n: 'x', stops: ['red']}, 4]}) !== 'Project opened.' || USER_PALS.length !== 1) fail.push('a malformed gradient');
    }finally{ window.confirm = ask; USER_PALS = keep; saveUserPals(); }
    return {fail};
  },
  // fonts with the network off: the ones in the page draw, and the ones that aren't are named before an export
  async fonts(what){
    const fail = [], keep = {...EXP}, realSave = saveFile, realFrame = renderFrame, el = q => expEl.querySelector(q);
    let saved = 0, frames = []; window.saveFile = async () => { saved++; return 'saved'; };
    const text = font => { RT.vis('textReveal'); S.aspect = 1; S.g.loop = 2; Object.assign(S.text, {str: 'Quiz', font, useImage: 0}); };
    const field = () => { const t = getTextField(S.text); return t.ink.map(v => v.toFixed(4)).join(); };
    const settle = async f => { for(let i = 0; i < 600 && !f(); i++) await new Promise(r => setTimeout(r, 20)); if(!f()) throw new Error('waited too long for ' + f); };
    try{
      Object.assign(EXP, {format: 'gif', gifLong: 48, gifFps: 10, gifSpeed: 1, aa: 1, blur: 0, seq: false, timeline: false});
      if(what === 'embedded'){
        const inPage = new Set(EMBEDDED_FONTS), none = new Map();
        for(const d of SCENE_DEFS){
          RT.scene(d.name); const {needs} = fontNeeds();
          for(const g of await checkFonts(needs, 5000)) if(inPage.has(g.fam)) fail.push(`${d.name}: ${gapText(g)}`); else none.set(g.fam, d.name);
        }
        for(let i = 0; i < FLYER_LOOKS.length; i++){
          applyFlyerLook(i); FLYER.on = true; const {needs} = fontNeeds(); if(!needs.size) fail.push(FLYER_LOOKS[i].name + ': no type found');
          for(const g of await checkFonts(needs, 5000)) fail.push(`${FLYER_LOOKS[i].name}: ${gapText(g)}`);
        }
        FLYER.on = false;
        text('Anton'); await loadFont('Anton', 'Quiz'); const real = field(); holdFonts(['Anton']); const plain = field(); holdFonts([]);
        if(real === plain) fail.push('Anton is drawn as the system font');
        if(field() !== real) fail.push('Anton is not drawn again after an export without it');
        return {fail, note: 'not in the page: ' + [...none.keys()].join(', ')};
      }
      await RT.compile(['textReveal']);
      if(what === 'missing'){
        text('Pacifico'); await RT.compile(scenesInUse()); buildPanel();
        await settle(() => !document.getElementById('tFontNote').hidden);
        if(!/Pacifico/.test(document.getElementById('tFontNote').textContent)) fail.push('the Text panel says: ' + document.getElementById('tFontNote').textContent);
        openExport(); await startExport();   // before the dialog has had time to say so
        if(saved || !/not exported yet/i.test(el('#eStatus').textContent)) fail.push('it exported without a word: ' + el('#eStatus').textContent);
        await settle(() => !el('#eFonts').hidden);
        await startExport(); if(saved !== 1) fail.push('it did not go ahead when asked again: ' + el('#eStatus').textContent);
        const b = el('#eFonts button'); if(!b) fail.push('no replacement offered');
        else { b.click(); await new Promise(r => setTimeout(r, 300)); if(S.text.font !== 'Luckiest Guy' || !el('#eFonts').hidden) fail.push(`after the swap the font is ${S.text.font}`); }
        await startExport(); if(saved !== 2) fail.push('it did not export with the replacement: ' + el('#eStatus').textContent);
        S.text.str = 'Łódź'; const [g] = await checkFonts(fontNeeds().needs, 3000); if(!g || g.all || g.letters.join('') !== 'Łź') fail.push('letters outside the font: ' + JSON.stringify(g));
        closeExport(); fontsTold = '[]'; savePNG(); await new Promise(r => setTimeout(r, 200)); if(saved !== 2) fail.push('a PNG was saved without a word');
        savePNG(); await settle(() => saved === 3);
      } else {
        // a font that arrives halfway through: the export keeps to the one it started with, and the preview then changes
        const face = new FontFace('Permanent Marker', getComputedStyle(document.body) && [...document.styleSheets].flatMap(s => { try{ return [...s.cssRules]; }catch(e){ return []; } }).find(r => r.style?.getPropertyValue('font-family').includes('Bangers')).style.getPropertyValue('src'));
        const load = document.fonts.load.bind(document.fonts), check = document.fonts.check.bind(document.fonts); let arrive;
        const slow = new Promise(r => { arrive = async () => { document.fonts.add(face); await face.load(); r(); }; });
        document.fonts.load = (f, t) => /Permanent/.test(f) ? slow : load(f, t); document.fonts.check = (f, t) => /Permanent/.test(f) ? false : check(f, t);
        try{
          text('Permanent Marker'); const before = field();
          openExport(); await startExport(); if(saved || !/still loading/.test(el('#eFonts').textContent)) fail.push('a font still loading: ' + el('#eFonts').textContent + el('#eStatus').textContent);
          let n = 0; window.renderFrame = (...a) => { if(++n === 8) arrive(); realFrame(...a); frames.push(field()); };
          await startExport(); window.renderFrame = realFrame;
          if(saved !== 1 || frames.length < 20) fail.push(`${frames.length} frames, ${saved} saved: ${el('#eStatus').textContent}`);
          if(!document.fonts.has(face) || face.status !== 'loaded') fail.push('the font never arrived');
          if(frames.some(f => f !== before)) fail.push('the type changed during the export');
          if(field() === before) fail.push('the preview kept the stand-in');
        } finally { delete document.fonts.load; delete document.fonts.check; document.fonts.delete(face); }
      }
    } finally { window.saveFile = realSave; window.renderFrame = realFrame; FLYER.on = false; closeExport(); Object.assign(EXP, keep); }
    return {fail, shot: RT.shot()};
  },
  // a transparent background: alpha from one pass is the alpha from drawing over black and over white
  async transparent(id){
    RT.vis(id); S.bg.mode = 2; RT.size(160, 1); await RT.compile([id]);
    if(!singlePassTransparency(id)) return {fail: ['is not a one-pass scene']};
    const one = RT.frame(.3), shot = RT.shot();
    let two; singlePassCache[id] = false; try{ two = RT.frame(.3); } finally { delete singlePassCache[id]; }
    const seen = px => px.some((v, i) => i % 4 === 3 && v < 250), d = RT.diff(one, two), clear = seen(one);
    return {fail: [...(d > 1.5 ? [`one pass and two differ by ${d.toFixed(2)}`] : []), ...(clear || !seen(two) ? [] : ['nothing is see-through'])], note: 'differs by ' + d.toFixed(2) + (clear ? '' : ' (covers the frame)'), shot};
  },
  // Collage glyphs' drawn layouts, 1 mosaic and 2 stickers: every symbol draws, loops close, and a clear ground shows between stickers
  async symbols(name){
    const fail = [], flat = {layout: 1, split: 0, tilt: 0, tone: 0, swaps: 0, gaps: 0, blink: 0, look: 0, boil: 0, flow: 0};
    RT.vis('glyphs', BANKS.glyphs.findIndex(b => b.name === 'Lucky tiles')); RT.size(192, 1); await RT.compile(['glyphs']);
    if(name === 'draws'){   // one tile for each family's pick of symbols: a tile with nothing on it is one colour and its border
      for(let f = 1; f < SYMBOL_FAMILIES.length; f++){
        Object.assign(S.p, flat, {tiles: 6, family: f});
        for(const seed of [1, 2]){
          S.g.seed = seed; const px = RT.frame(.3);
          for(let y = 0; y < 6; y++) for(let x = 0; x < 6; x++){
            const seen = new Set(); for(let j = 5; j < 27; j++) for(let i = 5; i < 27; i++){ const o = ((y*32 + j)*192 + x*32 + i)*4; seen.add((px[o] >> 5)*64 + (px[o + 1] >> 5)*8 + (px[o + 2] >> 5)); }
            if(seen.size < 3) fail.push(`${SYMBOL_FAMILIES[f][0]}: tile ${x},${y} is empty with seed ${seed}`);
          }
        }
      }
    } else for(const layout of [1, 2, 4, 5]){
      Object.assign(S.p, {layout, turn: 2, climb: 3, swaps: 5, swapShare: 1, sync: 0, land: 1, gaps: name === 'clear' ? .3 : 0, boil: .5});
      if(name === 'loops'){ S.p.boil = 0; const still = RT.apart(RT.frame(0), RT.frame(1 - 1e-6)); if(still > 40) fail.push(`layout ${layout}: the last frame is up to ${still} from the first`); if(RT.diff(RT.frame(.1), RT.frame(.6)) < 2) fail.push(`layout ${layout}: nothing swaps`); }
      else {
        S.bg.mode = 2; const one = RT.frame(.3); let two; singlePassCache.glyphs = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.glyphs; }
        const d = RT.diff(one, two); if(d > 1.5) fail.push(`layout ${layout}: one pass and two differ by ${d.toFixed(2)}`);
        if(!one.some((v, i) => i % 4 === 3 && v < 5)) fail.push(`layout ${layout}: nothing is see-through`);
      }
    }
    return {fail, shot: RT.shot()};
  },
  // Portal's corridor: nothing jumps as a gate goes by or the loop closes, a clear ground shows at the far end, every doorway differs
  async corridor(name){
    const fail = []; let note = ''; RT.vis('portal', BANKS.portal.findIndex(b => b.name === 'Night circus')); RT.size(160, 1); await RT.compile(['portal']);
    if(name === 'loops') for(const set of [{travel: 8}, {travel: -5}, {travel: 3, standing: 1, bend: .8}, {travel: 6, thick: .9, ground: 1}]){
      Object.assign(S.p, {standing: 0, ground: 0, thick: .35, bend: .4}, set);
      const e = 1/2400, f = [-2, -1, 0, 1].map(k => RT.frame(k*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1])), far = RT.diff(f[2], RT.frame(.5/Math.abs(set.travel)));
      note += s.map(v => v.toFixed(2)).join(' ') + ' · ';
      if(s[1] > Math.max(s[0], s[2])*1.6 + .35) fail.push(`${JSON.stringify(set)}: ${s[1].toFixed(2)} as a gate goes by, ${s[0].toFixed(2)} before it`);
      if(far < 5) fail.push(`${JSON.stringify(set)}: half a gate on, the picture hardly changes`);
    } else if(name === 'clear') for(const inside of [0, 1, 2, 3]){
      Object.assign(S.p, {inside, bend: 0, mixed: 0, archShape: 0}); S.bg.mode = 2;
      const one = RT.frame(.3); let two; singlePassCache.portal = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.portal; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`far end ${inside}: one pass and two differ by ${d.toFixed(2)}`);
      if(!inside && !one.some((v, i) => i % 4 === 3 && v < 60)) fail.push('nothing is see-through');
    } else for(const view of [0, 1, 2]){
      Object.assign(S.p, {view, mixed: 0, bend: 0}); const f = [];
      for(let k = 0; k < 8; k++){ S.p.archShape = k; f.push(RT.frame(.05)); }
      for(let a = 0; a < 8; a++) for(let b = a + 1; b < 8; b++) if(RT.diff(f[a], f[b]) < .5) fail.push(`view ${view}: doorways ${a} and ${b} look the same`);
    }
    return {fail, note, shot: RT.shot()};
  },
  // Portal's wall of doorways: rows slide without a jump, a glyph draws in every doorway, and open doorways are see-through
  async arcade(name){
    const fail = []; let note = ''; RT.vis('portal', BANKS.portal.findIndex(b => b.name === 'Cabinet of signs')); RT.size(192, 1); await RT.compile(['portal']);
    if(name === 'loops') for(const set of [{slide: 4}, {slide: -3, counter: 0}, {slide: 1, mixed: 1, crest: .6, rows: 2}]){
      Object.assign(S.p, {swaps: 0, mixed: 0, crest: 0, counter: 1, rows: 3}, set);
      const e = 1/4800, f = [-2, -1, 0, 1].map(k => RT.frame(k*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1])); note += s.map(v => v.toFixed(2)).join(' ') + ' · ';
      if(s[1] > Math.max(s[0], s[2])*1.4 + .2) fail.push(`${JSON.stringify(set)}: ${s[1].toFixed(2)} as the loop closes, ${s[0].toFixed(2)} before it`);
      if(RT.diff(f[2], RT.frame(.5/Math.abs(set.slide))) < 5) fail.push(`${JSON.stringify(set)}: half a doorway on, the picture hardly changes`);
    } else if(name === 'glyphs') for(let family = 0; family < SYMBOL_FAMILIES.length; family++){   // the middle of a still wall's middle doorway, for each family
      Object.assign(S.p, {family, rows: 1, slide: 0, swaps: 0, light: 0, floats: 0}); const f = [0, 3].map(fill => { S.p.fill = fill; return RT.frame(.3); }), seen = new Set();
      for(let y = 60; y < 150; y++) for(let x = 66; x < 126; x++){ const o = (y*192 + x)*4; seen.add((f[0][o] >> 5)*64 + (f[0][o + 1] >> 5)*8 + (f[0][o + 2] >> 5)); }
      if(RT.diff(f[0], f[1]) < 2 || seen.size < 3) fail.push(`${SYMBOL_FAMILIES[family][0]}: no glyph in the doorway`);
    } else for(const fill of [0, 3]){
      Object.assign(S.p, {fill, crest: .5}); S.bg.mode = 2;
      const one = RT.frame(.3); let two; singlePassCache.portal = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.portal; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`doorways ${fill}: one pass and two differ by ${d.toFixed(2)}`);
      if((fill === 3) !== one.some((v, i) => i % 4 === 3 && v < 60)) fail.push(fill ? 'open doorways are not see-through' : 'a niche is see-through');
    }
    return {fail, note, shot: RT.shot()};
  },
  // Sound creature: no seam, one-pass transparency, and an audio file that shapes it by time alone
  // Neon crossing and Hoarding: no seam in any preset, a clear ground, your own picture among the posters, a new cast for a new number, and forms playing on the posters
  async city(name){
    const fail = []; let note = '', shot = '', id; [id, name] = name.split(' '); RT.vis(id); RT.size(192, 1); await RT.compile([id]);
    if(name === 'loops') for(let k = 0; k < BANKS[id].length; k++){
      RT.vis(id, k); RT.size(192, 1); await RT.compile(scenesInUse()); const e = 1/4800, f = [-2, -1, 0, 1].map(j => RT.frame(j*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1])); note += s.map(v => v.toFixed(2)).join(' ') + ' · ';
      if(s[1] > Math.max(s[0], s[2])*1.4 + .4) fail.push(`${BANKS[id][k].name}: ${s[1].toFixed(2)} as the loop closes, ${s[0].toFixed(2)} before it`);
      if(RT.diff(f[2], RT.frame(.37)) < 1) fail.push(`${BANKS[id][k].name}: hardly moves`);
    } else if(name === 'live'){   // the same picture as before with none, another with some, and the look's own switched-off layers with the last choice
      if(id === 'hoarding') S.p.across = 3;
      const was = RT.frame(.3), at = async o => { Object.assign(S.p, o); await RT.compile(scenesInUse()); return RT.frame(.3); };
      const on = await at({live: 1, solo: 2}); shot = RT.shot(); if(RT.diff(was, on) < 3) fail.push('no form shows on the posters');
      if(RT.diff(on, RT.frame(.3)) > 0) fail.push('the same moment draws differently twice');
      if(RT.diff(on, await at({solo: 3})) < 1) fail.push('another form looks the same'); await at({solo: 2});
      if(RT.diff(on, await at({liveInk: 2})) < 1) fail.push('flat inks change nothing');
      if(RT.diff(was, await at({live: 0, solo: 0, liveInk: 0})) > 0) fail.push('with none, the picture is not the one from before');
      // the layer's own background is see-through, so the poster's colour stands behind it
      const top = layerFromDef({vis: id, preset: 0, blend: 0, key: 0, p: {...S.p, live: 1, reel: 6}}), own = layerFromDef({vis: 'opArt', preset: 0, blend: 0, key: 0, on: false});
      setLayers([top, own], 0); if(!scenesInUse().includes('opArt')) fail.push('nothing waits for the shader of a layer on the posters');
      await RT.compile(scenesInUse()); const a = RT.frame(.3); own.st.p.freq = SCENES.opArt.params.find(d => d[0] === 'freq')[2]; if(RT.diff(a, RT.frame(.3)) < .5) fail.push('a change to the switched-off layer does not reach its poster');
      own.on = true; if(RT.diff(a, RT.frame(.3)) < 5) fail.push('switched on again, the layer does not cover the street'); if(VIEW || DETAIL || OUT_FB) fail.push('drawing the forms left something behind');
    } else {
      const was = RT.frame(.3); shot = RT.shot();
      if(name === 'cast'){ S.p.cast = 40; const now = RT.frame(.3); S.p.cast = SCENES[id].params.find(d => d[0] === 'cast')[5]; if(RT.diff(was, now) < 3) fail.push('a new cast looks the same'); if(RT.diff(was, RT.frame(.3)) > 0) fail.push('the first cast did not come back'); }
      else { S.p.yours = 1; if(RT.diff(was, RT.frame(.3)) > 0) fail.push('with no picture, its slider changes something');
        const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#00ffff'; x.fillRect(0, 0, 64, 64); S.img = c.toDataURL(); RT.frame(.3); await new Promise(r => setTimeout(r, 300)); if(RT.diff(was, RT.frame(.3)) < 2) fail.push('your picture is not on the posters'); }
    }
    const e = gl.getError(); if(e) fail.push('graphics error ' + e); return {fail, note, shot};
  },
  // Thorn wings: nothing is drawn past the wing tips. A sum that isn't a number there once drew a black line from each tip to the bottom, on some graphics cards
  async wings(){
    const fail = []; let note = '';
    for(const kind of [0, 1, 2]){
      RT.vis('thornWings', 1); RT.size(320, 1); await RT.compile(['thornWings']); S.g.grain = 0; Object.assign(S.bg, {mode: 0, c0: '#ffffff', c1: '#ffffff'}); Object.assign(S.p, {kind, span: .77, root: -.13});
      const f = RT.frame(.3), shown = RT.spread(f); let n = 0;
      for(let y = 4; y < 60; y++) for(let x = 0; x < 320; x++) if(f[(y*320 + x)*4 + 1] < 200) n++;   // the bottom of the frame, below the wings, is all paper
      note += `${['bat', 'feather', 'moth'][kind]} ${n} `; if(n > 20 || shown < 5) fail.push(`${['bat', 'feather', 'moth'][kind]}: ${n ? n + ' pixels drawn below the wings' : 'no wings'}`);
    }
    return {fail, note, shot: RT.shot()};
  },
  async song(name){
    const fail = []; let note = '', id = 'songform'; if(name.includes(' ')) [id, name] = name.split(' ');
    RT.vis(id); RT.size(192, 1); await RT.compile([id]);
    if(name === 'loops') for(let k = 0; k < BANKS[id].length; k++){
      RT.vis(id, k); RT.size(192, 1); S.g.grain = 0;
      const e = 1/2400, f = [-2, -1, 0, 1].map(j => RT.frame(j*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1])); note += s.map(v => v.toFixed(2)).join(' ') + ' · ';
      if(s[1] > Math.max(s[0], s[2])*1.4 + .2) fail.push(`${BANKS[id][k].name}: ${s[1].toFixed(2)} as the loop closes, ${s[0].toFixed(2)} before it`);
      if(RT.diff(f[2], RT.frame(.37)) < 2) fail.push(`${BANKS[id][k].name}: hardly moves`);
    } else if(name === 'light'){   // each part of the light changes the picture the way its name says
      RT.vis(id, 1); RT.size(256, 1); S.g.grain = 0; S.p.dust = 0; S.p.haze = 0; S.p.glow = 0; S.p.lens = 0;
      const at = o => { const keep = {...S.p}; Object.assign(S.p, o); const f = RT.frame(.4); S.p = keep; return f; }, sum = f => f.reduce((t, x, i) => i % 4 < 3 ? t + x : t, 0);
      const plain = at({}), flat = at({shadow: 0}), glow = at({glow: 1}), lens = at({lens: 1});
      if(!(sum(plain) < sum(flat)*.93)) fail.push('shadows hardly darken it');
      if(!(sum(glow) > sum(plain)*1.03)) fail.push('the glow adds no light');
      if(RT.diff(plain, lens) < .5) fail.push('the lens blurs nothing');
      // Apple's graphics driver now and then rounds a pixel or two differently from one drawing to the next (seen: one pixel, by 3 of 255), so on a Mac that much is let through. Anywhere else not one value may change
      const again = at({}), off = plain.filter((v, i) => v !== again[i]).length, most = RT.maxDiff(plain, again), mac = /Mac/.test(navigator.userAgent); if(off) note = `${off} of ${plain.length} values differ between two drawings, by up to ${most}`;
      if(mac ? off > plain.length/10000 || most > 8 : off) fail.push('the same moment draws differently twice: ' + note);
      const e = gl.getError(); if(e) fail.push('graphics error ' + e);
    } else if(name === 'clear'){
      S.bg.mode = 2; S.g.grain = 0; const one = RT.frame(.3); let two; singlePassCache[id] = false; try{ two = RT.frame(.3); } finally { delete singlePassCache[id]; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`one pass and two differ by ${d.toFixed(2)}`);
      if(!one.some((v, i) => i % 4 === 3 && v < 20) || !one.some((v, i) => i % 4 === 3 && v > 250)) fail.push('not a solid body on a clear ground');
    } else try{
      S.g.grain = 0; const chirp = t => [2, 5, 6.5].reduce((s, at) => s + (t > at && t < at + .3 ? .6*Math.sin(2*Math.PI*(2500 + 3000*(t - at))*(t - at)) : 0), 0);
      const buffer = await decodeAudioFile(RT.wav(8, chirp)); recording = {cancel: false}; exportJob = recording; const envelopes = await bakeBands(buffer);
      const plan = at => { const song = songNew(); return {envelopes, audioAt: at, song, spectrum: spectrumBaker(buffer, true, song)}; };
      const see = (o, t) => { recording = {cancel: false}; bakeFrame(t, o); return RT.frame(.3); };
      const own = (recording = {cancel: false}, RT.frame(.3)), a = plan(0), still = see(a, 1.6), quiet = see(a, 1.8), call = see(a, 2.25), later = see(a, 7), jumped = see(plan(5), 2);
      if(RT.diff(own, quiet) < 1) fail.push('the baked file is ignored');
      note = `quiet ${RT.diff(still, quiet).toFixed(2)}, a chirp ${RT.diff(quiet, call).toFixed(2)}`;
      if(RT.diff(quiet, call) < Math.max(1, 3*RT.diff(still, quiet))) fail.push('a chirp changes hardly more than silence does');
      if(RT.maxDiff(later, jumped) > 24 || RT.diff(later, jumped) > .2) fail.push(`an export that starts later draws the same moment differently (${RT.diff(later, jumped).toFixed(2)})`);
    } finally { recording = exportJob = null; }
    return {fail, note, shot: RT.shot()};
  },
  // Data diagrams and Decoding names: items that change by hard cuts, only when a new one is due, and hold still once settled
  async items(what){
    const [id, name] = what.split(' '), fail = []; let note = ''; RT.vis(id); RT.size(480, 1); await RT.compile([id]); await document.fonts.ready; S.g.grain = 0;
    if(name === 'loops') for(let k = 0; k < BANKS[id].length; k++){
      RT.vis(id, k); RT.size(360, 1); S.g.grain = 0; const n = S.p.steps, e = 1/20000, cut = [], hold = [];
      for(let i = 1; i <= n; i++){ const a = RT.frame((i - .04)/n), b = RT.frame(i/n - e), c = RT.frame(i === n ? e : i/n + e); hold.push(RT.maxDiff(a, b)); cut.push(RT.diff(b, c)); }
      note += `${Math.min(...cut).toFixed(1)} `; if(Math.max(...hold) > 0) fail.push(`${BANKS[id][k].name}: moves after it has settled`); if(Math.min(...cut) < .1) fail.push(`${BANKS[id][k].name}: nothing new when an item is due`);
      if(RT.maxDiff(RT.frame(0), RT.frame(1)) > 0) fail.push(`${BANKS[id][k].name}: the loop does not end where it starts`);
    } else if(name === 'clear'){
      S.bg.mode = 2; const one = RT.frame(.3); let two; singlePassCache[id] = false; try{ two = RT.frame(.3); } finally { delete singlePassCache[id]; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`one pass and two differ by ${d.toFixed(2)}`); if(!one.some((v, i) => i % 4 === 3 && v < 5) || !one.some((v, i) => i % 4 === 3 && v > 250)) fail.push('not solid lines on a clear ground');
    } else {                                                         // a stand-in microphone: four beats make an item, which then stays whatever the loop does
      const was = {...AUDIO}; try{
        AUDIO.analyser = {}; AUDIO.src = {}; AUDIO.kind = 'mic'; const at = (hits, ago, ph) => { AUDIO.hits = hits; const n = performance.now(); AUDIO.lately = [0, 500, 1000, 1500].map(s => n - ago*1000 - s); AUDIO.lastHit = AUDIO.lately[0]; return RT.frame(ph); };
        const a = at(11, .3, .1), b = at(11, .3, .6), next = at(12, .9, .1), later = at(13, .5, .4); note = `${RT.diff(a, next).toFixed(1)} at the fourth beat`;
        if(RT.maxDiff(a, b) > 0) fail.push('the loop still changes it'); if(RT.diff(a, next) < .1) fail.push('the fourth beat brings nothing new'); if(RT.maxDiff(next, later) > 0) fail.push('the fifth beat changes it');
      } finally { for(const k of Object.keys(AUDIO)) if(!(k in was)) delete AUDIO[k]; Object.assign(AUDIO, was); }
    }
    return {fail, note, shot: RT.shot()};
  },
  // Fever room and Datamosh: no seam, a clear ground, your own picture on the screens, and blocks that really hold an old frame
  async fever(name){
    const fail = []; let note = '', id = 'fever'; if(name.includes(' ')) [id, name] = name.split(' '); RT.vis(id); RT.size(192, 1); await RT.compile(name === 'mosh' ? [id, 'fxMosh'] : [id]);
    if(name === 'loops') for(let k = 0; k < BANKS[id].length; k++){
      RT.vis(id, k); RT.size(192, 1); S.g.grain = 0; if('glitch' in S.p) S.p.glitch = 0;   // a bad signal jumps on purpose
      const e = 1/4800, f = [-2, -1, 0, 1].map(j => RT.frame(j*e)), s = [0, 1, 2].map(i => RT.diff(f[i], f[i + 1])); note += s.map(v => v.toFixed(2)).join(' ') + ' · ';
      if(s[1] > Math.max(s[0], s[2])*1.4 + .4) fail.push(`${BANKS[id][k].name}: ${s[1].toFixed(2)} as the loop closes, ${s[0].toFixed(2)} before it`);
      if(RT.diff(f[2], RT.frame(.37)) < 2) fail.push(`${BANKS[id][k].name}: hardly moves`);
    } else if(name === 'clear'){
      if('room' in S.p) S.p.room = 0; S.bg.mode = 2; S.g.grain = 0; const one = RT.frame(.3); let two; singlePassCache[id] = false; try{ two = RT.frame(.3); } finally { delete singlePassCache[id]; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`one pass and two differ by ${d.toFixed(2)}`);
      if(!one.some((v, i) => i % 4 === 3 && v < 20) || !one.some((v, i) => i % 4 === 3 && v > 250)) fail.push('not a solid idol on a clear ground');
    } else if(name === 'slider'){                                   // clean, then further from clean the further it goes, for every character
      S.g.grain = 0; for(let k = 0; k < MASCOTS.length; k++){ S.p.who = k; const at = w => { S.p.weird = w; return RT.frame(.2); }, clean = at(0), some = RT.diff(clean, at(.3)), lots = RT.diff(clean, at(1.2)); note += `${some.toFixed(1)}/${lots.toFixed(1)} `; if(!(some > .5 && lots > some*1.3)) fail.push(`${MASCOT_NAMES[k]}: ${some.toFixed(1)} at .3, ${lots.toFixed(1)} at 1.2`); }
    } else if(name === 'picture'){
      S.g.grain = 0; const none = RT.frame(.3), c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#00ffff'; x.fillRect(0, 0, 64, 32);
      S.img = c.toDataURL(); RT.frame(.3); await new Promise(r => setTimeout(r, 300)); const own = RT.frame(.3); S.p.yours = 0; const off = RT.frame(.3);
      if(RT.diff(none, own) < 1) fail.push('your picture is not on the screens');
      if(RT.diff(none, off) > .01) fail.push('at none, the screens still change');
    } else {
      S.g.grain = 0; const plain = RT.frame(.2); addLayer('fxMosh'); S.p.cover = 1; S.p.swap = S.p.torn = S.p.slide = S.p.melt = 0; S.p.keep = 0; S.p.drag = 1; S.p.search = 1;
      let t = 50, held; for(let i = 0; i <= 12; i++) held = RT.frame(.2 + i*.004, t += 1/30);
      const film = RT.diff(plain, held); S.p.cover = 0; RT.frame(.248, t += 1/30); const now = RT.frame(.248, t += 1/30), moved = RT.diff(plain, now);
      note = `${film.toFixed(1)} from the first frame, ${RT.diff(now, held).toFixed(1)} from the present one, which has moved ${moved.toFixed(1)}`;
      if(moved < 1 || RT.diff(now, held) < moved*.3) fail.push('no block holds on to an old frame: ' + note);
    }
    const e = gl.getError(); if(e) fail.push('graphics error ' + e);
    return {fail, note, shot: RT.shot()};
  },
  // swaps and doors that wait for the beat: a kick changes the picture, it holds still until the next, and no beat means the loop
  async onBeat(name){
    const fail = [], live = [window.kickCount, window.kickAge], [id, preset] = {corridor: ['portal', 'Night circus'], wall: ['portal', 'Cabinet of signs'], stamps: ['glyphs', 'Beat stamps']}[name];
    RT.vis(id, BANKS[id].findIndex(b => b.name === preset)); RT.size(192, 1); await RT.compile([id]);
    Object.assign(S.p, id === 'portal' ? {doors: 1, light: 0, floats: 0, mixed: 0} : {boil: 0, sync: 0});
    let n = -1, age = 1e3; window.kickCount = () => n; window.kickAge = () => age;
    const at = (k, a) => { n = k; age = a; return RT.frame(.1); };
    try{
      S.p.beat = 0; const off = at(-1, 1e3), deaf = at(9, .2); S.p.beat = 1; const silent = at(-1, 1e3);
      if(RT.diff(off, deaf) > .01 || RT.diff(off, silent) > .01) fail.push('a beat reaches a look that did not ask, or silence changes one that did');
      const held = [1, 2, 3, 4].map(k => at(k, 5)); let moved = 0;
      for(let k = 0; k < 3; k++) if(RT.diff(held[k], held[k + 1]) > .5) moved++;
      if(moved < 3) fail.push(`only ${moved} of 3 kicks change the picture`);
      if(RT.diff(at(2, 3), held[1]) > .01) fail.push('it moves between beats');
      if(RT.diff(at(3, 0), held[1]) > RT.diff(held[2], held[1]) + 1 && id === 'portal') fail.push('doors jump as the beat lands');
    } finally { [window.kickCount, window.kickAge] = live; }
    return {fail, shot: RT.shot()};
  },
  // Collage glyphs cut up, on printed paper and as torn scraps
  async fragments(name){
    const fail = []; let note = '';
    RT.vis('glyphs', BANKS.glyphs.findIndex(b => b.name === 'Torn scraps')); RT.size(192, 1); await RT.compile(['glyphs']);
    if(name === 'cuts' || name === 'papers'){   // every kind of cut, paper and outline looks different from the others
      const lists = name === 'cuts' ? {frag: [0, 1, 2, 3, 4], cut: [1, 2, 3, 4, 5, 6]} : {paper: [0, 1, 2, 3, 4, 5, 6, 7, 8]};
      for(const id in lists){
        Object.assign(S.p, {layout: 2, tiles: 2, split: 0, tilt: 0, swaps: 0, boil: 0, frag: 0, fragShare: 1, paper: 0, paperShare: 1, cut: 1, bare: 0});
        const f = lists[id].map(v => { S.p[id] = v; return RT.frame(.3); });
        for(let a = 0; a < f.length; a++) for(let b = a + 1; b < f.length; b++) if(RT.diff(f[a], f[b]) < 1.5) fail.push(`${id} ${lists[id][a]} and ${lists[id][b]} look the same`);
      }
    } else if(name === 'loops') for(const layout of [1, 2, 3]){
      Object.assign(S.p, {layout, frag: 5, fragShare: 1, paper: 9, swaps: 5, swapShare: 1, sync: 0, land: 1, boil: .5});
      const d = RT.diff(RT.frame(0), RT.frame(1)); note += d.toFixed(2) + ' '; if(d > .1) fail.push(`layout ${layout} does not close its loop (${d.toFixed(2)})`);
    } else {
      Object.assign(S.p, {stack: 1, gaps: .3}); S.bg.mode = 2;
      const one = RT.frame(.3); let two; singlePassCache.glyphs = false; try{ two = RT.frame(.3); } finally { delete singlePassCache.glyphs; }
      const d = RT.diff(one, two); if(d > 1.5) fail.push(`one pass and two differ by ${d.toFixed(2)}`);
      if(!one.some((v, i) => i % 4 === 3 && v < 60)) fail.push('nothing is see-through between scraps');
    }
    return {fail, note, shot: RT.shot()};
  },
  // open a scene the moment the page has loaded, with the app's own frame loop running
  async firstLoad(name){
    RT.scene(name);
    const t0 = performance.now();
    while(performance.now() - t0 < 240000){
      await new Promise(r => setTimeout(r, 200));
      if(LAYERS.every(l => progCache[l.st.scene] || progFailed[l.st.scene]) && !drawPending) break;
    }
    // copy the canvas right after the app's own next frame
    const px = await new Promise(res => { const d = draw; window.draw = (p, n) => { d(p, n); if(!drawPending){ window.draw = d; const b = new Uint8Array(canvas.width*canvas.height*4); gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, b); RT.last = RT.shot(); res(b); } }; requestDraw(); });
    const s = RT.spread(px);
    return {fail: s > 4 ? [] : [`blank picture (spread ${s.toFixed(2)})`], note: 'spread ' + s.toFixed(1), shot: RT.last};
  },
  // lose the graphics context and get it back: the same frame comes out again
  async contextLoss(what){
    let ph = .4;
    if(what === 'flyer'){ RT.vis('flower'); applyFlyerLook(0); FLYER.on = true; }
    else if(what === 'trails') RT.scene('Light painting');
    else {
      TL.clips = []; TL.lanes = [0, 2, 0, 2];
      for(const [vis, track] of [['petalVortex', 0], ['truchet', 0], ['kineticStamps', 1]]) tlAddVis(vis, 0, track, 0);
      const mid = TL.clips.find(c => c.look.layers[0].st.scene === 'truchet'); mid.start = 1; mid.end = 6;   // hands over in lane 1
      tlSeek(2); ph = phase;
    }
    const need = () => scenesInUse().concat(xfScenes(), tlOverScenes());
    const one = async () => { await RT.compile([...new Set(need())]); RT.size(200, S.aspect); resetFeedback(); let f; for(let k = 0; k < 4; k++) f = RT.frame(ph, 1 + k/30); return f; };
    const before = await one(), ext = gl.getExtension('WEBGL_lose_context');
    const wait = n => new Promise(r => canvas.addEventListener(n, () => setTimeout(r, 50), {once: true}));
    let w = wait('webglcontextlost'); ext.loseContext(); await w;
    w = wait('webglcontextrestored'); ext.restoreContext(); await w;
    const after = await one(), d = RT.diff(before, after), s = RT.spread(after), shot = RT.shot();
    if(tlPlay) tlStop(); FLYER.on = false;
    return {fail: [...(s > 4 ? [] : ['blank after the context came back']), ...(d < 1 ? [] : [`the picture changed by ${d.toFixed(2)}`])], note: 'changed by ' + d.toFixed(3), shot};
  },
  // a short export: size, frame count and length; then cancel one and draw again
  async export(name){
    const fmt = name.split(' ')[0], clear = name === 'hap clear', RealWorker = window.Worker;
    if(name === 'hap no workers') window.Worker = function(){ throw new Error('not allowed'); };
    RT.vis(clear ? 'flower' : 'truchet'); if(clear) S.bg.mode = 2; S.aspect = 1; S.g.loop = 2; resize(); await RT.compile(scenesInUse());
    const fail = [], keep = {...EXP}, realSave = saveFile, realFrame = renderFrame;
    const small = (src, flip) => { const c = document.createElement('canvas'); c.width = c.height = 60; const x = c.getContext('2d'); if(flip) x.setTransform(1, 0, 0, -1, 0, 60); x.drawImage(src, 0, 0, 60, 60); return x.getImageData(0, 0, 60, 60).data; };
    let first = null, note; window.renderFrame = (ph, now, o) => { realFrame(ph, now, o); if(!first && o.first !== undefined && now >= 0) first = [small(canvas), small(canvas, true)]; };
    let got = null; window.saveFile = async (name, blob) => { got = {name, blob}; return 'saved'; };
    const status = () => expEl.querySelector('#eStatus').textContent;
    try{
      Object.assign(EXP, {format: fmt, long: 240, gifLong: 240, hapAlpha: 'auto', fps: 24, gifFps: 10, speed: 1, gifSpeed: 1, repeats: 1, mbps: 4, aa: 1, blur: 0, seq: false, timeline: false});
      openExport(); await startExport();
      if(!got) return {fail: ['nothing was saved: ' + status()]};
      const b = new Uint8Array(await got.blob.arrayBuffer()), v = new DataView(b.buffer);
      if(fmt === 'png'){
        const n = v.getUint16(b.length - 22 + 10, true); if(n !== 48) fail.push(`${n} frames, not 48`);
      } else if(fmt === 'hap'){
        const film = hapRead(b), want = clear ? 'Hap5' : 'Hap1', seen = document.createElement('canvas'); seen.width = film.w; seen.height = film.h;
        if(film.w !== 240 || film.h !== 240 || film.frames.length !== 48 || film.seconds !== 2) fail.push(`${film.w}×${film.h}, ${film.frames.length} frames, ${film.seconds} s; not 240×240, 48, 2`);
        if(film.tag !== want || !got.name.endsWith('-24fps-hap.mov')) fail.push(`${got.name} is ${film.tag}, not ${want}`);
        const pic = film.picture(0); seen.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pic), film.w, film.h), 0, 0);
        const see = small(seen), right = RT.diff(see, first[0]), over = RT.diff(see, first[1]); note = `differs by ${right.toFixed(1)}, upside down by ${over.toFixed(1)}`;
        if(!(right < 8 && over > right*1.5)) fail.push('the first picture ' + note);
        let holes = 0; for(let i = 3; i < pic.length; i += 4) if(!pic[i]) holes++;
        if(clear ? holes < pic.length/16 || holes > pic.length/4.2 : holes) fail.push(`${holes} of ${pic.length/4} pixels are clear`);
      } else if(fmt === 'gif'){
        const W = v.getUint16(6, true), H = v.getUint16(8, true); if(W !== 240 || H !== 240) fail.push(`${W}×${H}, not 240×240`);
        let n = 0; for(let i = 0; i < b.length - 3; i++) if(b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4 && b[i + 7] === 0) n++;
        if(n !== 20) fail.push(`${n} frames, not 20`);
      } else {
        const el = document.createElement('video'); el.muted = true; el.src = URL.createObjectURL(got.blob);
        await new Promise((r, j) => { el.onloadedmetadata = r; el.onerror = () => j(new Error('the file does not play')); });
        if(el.videoWidth !== 240 || el.videoHeight !== 240) fail.push(`${el.videoWidth}×${el.videoHeight}, not 240×240`);
        if(Math.abs(el.duration - 2) > .06) fail.push(`${el.duration} s long, not 2`);
        // its first picture is the one that was drawn, the right way up
        await new Promise(r => { el.onseeked = r; el.currentTime = .02; }); await new Promise(r => { el.requestVideoFrameCallback(r); setTimeout(r, 500); });
        const see = small(el), right = RT.diff(see, first[0]), over = RT.diff(see, first[1]); note = `differs by ${right.toFixed(1)}, upside down by ${over.toFixed(1)}`;
        if(!(right < 16 && over > right*1.5)) fail.push('the first picture ' + note);
        URL.revokeObjectURL(el.src);
      }
      got = null;
      const run = startExport(); setTimeout(() => { if(exportJob) exportJob.cancel = true; }, 150); await run;
      if(got) fail.push('a cancelled export was saved');
      if(!/cancelled/i.test(status())) fail.push('after cancelling, the status says: ' + status());
    } finally { window.Worker = RealWorker; window.saveFile = realSave; window.renderFrame = realFrame; closeExport(); Object.assign(EXP, keep); }
    if(recording || exportJob) fail.push('still recording after cancelling');
    RT.size(160, 1); const s = RT.spread(RT.frame(.3)); if(s < 4) fail.push('blank after an export');
    return {fail, note, shot: RT.shot()};
  },
};

async function plan(page){
  const all = await page.evaluate(async () => ({
    vis: Object.keys(SCENES), scenes: SCENE_DEFS.map(s => s.name),
    loops: Object.keys(SCENES).filter(id => !SCENES[id].feedback), one: Object.keys(SCENES).filter(singlePassTransparency),
    boxed: SCENE_DEFS.filter(s => s.layers.some(l => l.mask || l.scale || l.x || l.y)).map(s => s.name),
    settled: [...SETTLED_FORMS],
    sized: Object.keys(SCENES).filter(id => SCENES[id].kind !== 'fx' && !SCENES[id].feedback),
    steered: Object.keys(SCENES).filter(id => steerTargets(id).length), webm: hasWebCodecs,
    mp4: hasWebCodecs && await VideoEncoder.isConfigSupported({codec: 'avc1.640034', width: 240, height: 240, avc: {format: 'avc'}}).then(r => r.supported, () => false)}));
  for(const id of [...QUICK_LOOPS, ...QUICK_TRANSPARENT, ...QUICK_DETAIL, ...Object.keys(KNOWN_JUMPS)]) if(!all.vis.includes(id)) throw new Error('tests/render names a visualizer that is gone: ' + id);
  for(const n of [...QUICK_SCENES]) if(!all.scenes.includes(n)) throw new Error('tests/render names a scene that is gone: ' + n);
  const list = [];
  const add = (kind, names) => { for(const name of names) list.push({kind, name}); };
  add('firstLoad', ['Porthole']);
  add('contextLoss', ['flyer', 'trails', 'timeline']);
  add('export', ['gif', 'png', 'hap', 'hap clear', 'hap no workers', ...(all.webm ? ['webm'] : []), ...(all.mp4 ? ['mp4'] : [])]);
  add('draws', all.vis);   // every shader compiles, in both sets
  add('settled', all.settled);
  add('moves', ['linked arms', ...(FULL ? all.vis.filter(id => all.sized.includes(id)) : ['liquidType', 'flower', 'truchet', 'mascots', 'video'])]);
  add('scene', FULL ? all.scenes : QUICK_SCENES);
  add('loop', FULL ? all.loops : QUICK_LOOPS);
  add('steer', FULL ? all.steered : QUICK_STEER);
  add('steering', ['place', 'depth', 'keeps']);
  add('explore', ['linked', 'basis']);
  add('fold', ['0 inside out', '1 petals', '2 spiral', '3 disc', '4 ball', '5 arches']);
  add('growth', ['loop']);
  add('truchet', ['edges', 'loops', 'clear']);
  add('symbols', ['draws', 'loops', 'clear']);
  add('fragments', ['cuts', 'papers', 'loops', 'clear']);
  add('corridor', ['loops', 'clear', 'doorways']);
  add('arcade', ['loops', 'glyphs', 'clear']);
  add('song', ['loops', 'clear', 'hears', 'light', 'totem loops', 'totem clear', 'totem hears', 'totem light', ...['pigment', 'bloom'].flatMap(f => ['loops', 'clear', 'hears', 'light'].map(k => f + ' ' + k))]);
  add('items', ['diagrams', 'decode'].flatMap(id => [id + ' loops', id + ' clear', id + ' beat']));
  add('fever', ['loops', 'clear', 'picture', 'mosh', ...['staticSaint', 'drowned', 'signalMoth', 'gullet', 'mascots', 'ribs', 'burst', 'liquidType', 'fireworks', 'lightTrails'].flatMap(id => [id + ' loops', id + ' clear']), 'mascots slider']);
  add('onBeat', ['corridor', 'wall', 'stamps']);
  add('hidden', ['layers']);
  add('formats', ['focal plain', 'focal points', 'focal solid', 'focal brush', 'focal placed', 'layers']);
  add('detailBuffers', ['layers']);
  add('detail', FULL ? all.sized : QUICK_DETAIL);
  add('brush', ['erase', 'letters', 'drawn']);
  add('part', ['timeline']);
  add('timelineFile', ['png', 'gif', 'hap', ...(all.webm ? ['webm', 'recorder'] : []), ...(all.mp4 ? ['mp4'] : [])]);
  add('keys', ['draw', 'panel']);
  add('rack', ['draw', 'melt', 'panel', 'effects', 'export']);
  add('posters', ['tall a', 'tall b', 'wide a', 'wide b']);
  add('city', ['crossing', 'hoarding'].flatMap(id => ['loops', 'cast', 'picture', 'live'].map(n => id + ' ' + n)));
  add('wings', ['tips']);
  add('baked', ['audio']);
  if(all.webm) add('sound', ['webm look', 'webm timeline', 'mp4 look']);
  add('music', ['beats']);
  add('files', ['gradients']);
  add('fonts', ['embedded', 'missing', 'late']);
  add('benchmark', ['run', 'stop']);
  add('boxes', [...(FULL ? all.boxed : ['Porthole', 'Blend panels', 'Split horizon']).map(n => 'scene: ' + n), ...Array.from({length: FULL ? 24 : 3}, (_, i) => 'random: ' + (i + 1))]);
  add('transparent', FULL ? all.one : QUICK_TRANSPARENT.filter(id => all.one.includes(id)));
  return list;
}
async function openPage(browser){
  const page = await browser.newPage({viewport: {width: 900, height: 700}}), errors = [];
  page.setDefaultTimeout(120000);   // a software renderer on a busy machine can hold a page up for a minute
  const NOTE = /^InternalAudioEncoderCocoa encoding failed$/;   // from inside WebKit after a cancelled export; when sound really fails, the export itself fails
  page.on('pageerror', e => { if(!NOTE.test(e.message)) errors.push(e.message); });
  // (WebKit's console also notes the sound a cancelled export threw away)
  page.on('console', m => { if(m.type() === 'error' && !/net::|Failed to load resource/.test(m.text()) && !NOTE.test(m.text())) errors.push(m.text().slice(0, 400)); });
  await page.route(/^https?:/, r => r.abort());   // offline: web fonts are the only thing it would fetch
  await page.goto(PAGE); await page.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0);
  if(!await page.evaluate(() => glReady())) throw new Error('WebGL2 is not available in this browser');
  await page.addScriptTag({path: path.join(__dirname, 'page.js')}); await page.addScriptTag({path: path.join(__dirname, '..', 'hap-read.js')});
  return {page, errors};
}
(async () => {
  const t0 = Date.now();
  fs.rmSync(OUT, {recursive: true, force: true});
  let browser = await launch();
  const {page: first} = await openPage(browser);
  console.log(`${BROWSER} ${browser.version()}, drawing with ${await first.evaluate(() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); })}`);
  let list = await plan(first);
  await browser.close();
  if(ONLY) list = list.filter(c => (c.kind + ' ' + c.name).toLowerCase().includes(ONLY));
  // the longest first, each to the machine with the least to do, so all the parts finish together and no long check starts last
  const [part, of] = String(arg('shard') || '1/1').split('/').map(Number), load = new Array(of).fill(0);
  list = list.map(c => ({...c, s: secondsOf(c)})).sort((a, b) => b.s - a.s).filter(c => { const k = load.indexOf(Math.min(...load)); load[k] += c.s; return k === part - 1; });
  const failed = [], took = {}, total = list.length; let done = 0;
  async function worker(){
    let b = null, P = null, used = 0;
    const close = async () => { if(b) await b.close().catch(() => {}); b = P = null; };
    for(let c; (c = list.shift());){
      const fresh = ['firstLoad', 'contextLoss', 'detailBuffers'].includes(c.kind);
      if(fresh || used >= 25) await close();   // SwiftShader keeps every program it made: start again now and then
      let r, t = Date.now(), timer;
      try{
        if(!P){ b = await launch(); P = await openPage(b); used = 0; }
        used++; P.errors.length = 0;
        if(c.kind !== 'firstLoad') await P.page.evaluate(() => { RT.hold(); setPlaying(false); SETTINGS.morph = 0; grainOverride = 0; RACK.slots = []; RACK.bypass = false; });
        r = await Promise.race([
          P.page.evaluate(`(${CHECKS[c.kind].toString().replace(/^async \w+/, 'async function')})(${JSON.stringify(c.name)}, ${JSON.stringify({known: KNOWN_JUMPS[c.name] || ''})})`),
          new Promise((_, j) => { timer = setTimeout(() => j(new Error('timed out')), TIMEOUT); })]);
        r.fail.push(...P.errors.map(e => 'page error: ' + e));
      }catch(e){ r = {fail: [String(e.message || e).split('\n    at ')[0]]}; if(P) r.shot = null; await close(); }
      clearTimeout(timer);
      if(fresh) await close();
      done++;
      const secs = ((Date.now() - t)/1000).toFixed(1), id = `${c.kind} ${c.name}`; if(+secs >= 5) took[id] = Math.round(+secs);
      if(r.fail.length){
        failed.push(id); console.log(`FAIL ${id} (${secs} s)\n     ${r.fail.join('\n     ').slice(0, 3000)}`);
        if(r.shot){ fs.mkdirSync(OUT, {recursive: true}); fs.writeFileSync(path.join(OUT, id.replace(/[^\w-]+/g, '_') + '.png'), Buffer.from(r.shot.split(',')[1], 'base64')); }
      } else console.log(`ok   ${id}  ${r.note || ''} (${secs} s, ${done}/${total})`);
    }
    await close();
  }
  await Promise.all(Array.from({length: Math.min(JOBS, total)}, worker));
  console.log(`\n${total - failed.length} of ${total} render checks passed in ${((Date.now() - t0)/60e3).toFixed(1)} min` + (failed.length ? `\nFailed: ${failed.join(', ')}${fs.existsSync(OUT) ? '\nPictures: tests/render/out/' : ''}` : ''));
  if(typeof arg('times') === 'string') fs.writeFileSync(arg('times'), JSON.stringify(took, null, 1) + '\n');
  if(!total) console.log('No check matches.');
  process.exitCode = failed.length || !total ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
