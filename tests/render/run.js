#!/usr/bin/env node
// Draws the built page in headless Chrome with software WebGL2, to catch what `npm test` can't: shaders that
// don't compile, blank pictures, loops that jump, and exports or context recovery that break.
//   npm run test:render                 quick set (about what a pull request runs)
//   npm run test:render -- --full       every visualizer, effect and starter scene
//   ... --only=mechkit                  only checks whose name contains the text
//   ... --shard=2/4 --jobs=3            split across machines, and across browsers on this one
//   ... --page=path/to/index.html       test another build
// First time:  npm install --prefix tests/render && npx --prefix tests/render playwright-core install chromium
// or set CHROME=/path/to/chrome. Pictures of failures go to tests/render/out/.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), {pathToFileURL} = require('url');
const arg = k => { const a = process.argv.find(a => a === '--' + k || a.startsWith('--' + k + '=')); return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(__dirname, 'out');
const PAGE = pathToFileURL(path.resolve(typeof arg('page') === 'string' ? arg('page') : path.join(ROOT, 'dist/index.html'))).href;
const FULL = !!arg('full'), ONLY = typeof arg('only') === 'string' ? arg('only').toLowerCase() : '';
const JOBS = Math.max(1, +arg('jobs') || Math.min(4, Math.ceil(os.cpus().length/2)));
const TIMEOUT = 8*60e3;   // one check, on a slow CPU renderer
let chromium;
try{ ({chromium} = require('playwright-core')); }
catch(e){ console.error('The render tests need Playwright. Run:\n  npm install --prefix tests/render\n  npx --prefix tests/render playwright-core install chromium'); process.exit(2); }

// The quick set: scenes that between them use masks, panels, mattes or stencils, effects, feedback, text,
// transparent 3D and shaped frames.
const QUICK_SCENES = ['Rave stack', 'Split horizon', 'Blend panels', 'Porthole', 'Light painting', 'Gallery wall', 'Mercury seal', 'Night watcher'];
const QUICK_LOOPS = ['flower', 'truchet', 'kineticStamps', 'textNeon', 'fxKaleido'];
const QUICK_TRANSPARENT = ['flower', 'portal'];
const {KNOWN_JUMPS} = require('./exempt.js');

/* Each check runs in the page and returns {fail: [...], note, shot}. RT is in page.js. */
const CHECKS = {
  // compiles, and the first preset isn't one flat colour (Strobe is, but it flashes)
  async draws(id){
    RT.vis(id); RT.size(240, 1); await RT.compile(scenesInUse());
    let best = 0, shot = '', prev = null;
    for(const ph of [.15, .4, .8, 0]){ const f = RT.frame(ph, ph*4), s = Math.max(RT.spread(f), prev ? RT.diff(prev, f) : 0); prev = f; if(s > best){ best = s; shot = RT.shot(); } if(best > 4) break; }
    return {fail: best > 1.5 ? [] : [`blank picture (spread ${best.toFixed(2)})`], note: 'spread ' + best.toFixed(1), shot};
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
  // a transparent background: alpha from one pass is the alpha from drawing over black and over white
  async transparent(id){
    RT.vis(id); S.bg.mode = 2; RT.size(160, 1); await RT.compile([id]);
    if(!singlePassTransparency(id)) return {fail: ['is not a one-pass scene']};
    const one = RT.frame(.3), shot = RT.shot();
    let two; singlePassCache[id] = false; try{ two = RT.frame(.3); } finally { delete singlePassCache[id]; }
    const d = RT.diff(one, two), clear = one.some((v, i) => i % 4 === 3 && v < 250);
    return {fail: [...(d > 1.5 ? [`one pass and two differ by ${d.toFixed(2)}`] : []), ...(clear ? [] : ['nothing is see-through'])], note: 'differs by ' + d.toFixed(2), shot};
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
  async export(fmt){
    RT.vis('truchet'); S.aspect = 1; S.g.loop = 2; resize(); await RT.compile(scenesInUse());
    const fail = [], keep = {...EXP}, realSave = saveFile;
    let got = null; window.saveFile = async (name, blob) => { got = {name, blob}; return 'saved'; };
    const status = () => expEl.querySelector('#eStatus').textContent;
    try{
      Object.assign(EXP, {format: fmt, long: 240, gifLong: 240, fps: 24, gifFps: 10, speed: 1, gifSpeed: 1, repeats: 1, mbps: 4, aa: 1, blur: 0, seq: false, timeline: false});
      openExport(); await startExport();
      if(!got) return {fail: ['nothing was saved: ' + status()]};
      const b = new Uint8Array(await got.blob.arrayBuffer()), v = new DataView(b.buffer);
      if(fmt === 'png'){
        const n = v.getUint16(b.length - 22 + 10, true); if(n !== 48) fail.push(`${n} frames, not 48`);
      } else if(fmt === 'gif'){
        const W = v.getUint16(6, true), H = v.getUint16(8, true); if(W !== 240 || H !== 240) fail.push(`${W}×${H}, not 240×240`);
        let n = 0; for(let i = 0; i < b.length - 3; i++) if(b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4 && b[i + 7] === 0) n++;
        if(n !== 20) fail.push(`${n} frames, not 20`);
      } else {
        const el = document.createElement('video'); el.muted = true; el.src = URL.createObjectURL(got.blob);
        await new Promise((r, j) => { el.onloadedmetadata = r; el.onerror = () => j(new Error('the file does not play')); });
        if(el.videoWidth !== 240 || el.videoHeight !== 240) fail.push(`${el.videoWidth}×${el.videoHeight}, not 240×240`);
        if(Math.abs(el.duration - 2) > .06) fail.push(`${el.duration} s long, not 2`);
        URL.revokeObjectURL(el.src);
      }
      got = null;
      const run = startExport(); setTimeout(() => { if(exportJob) exportJob.cancel = true; }, 150); await run;
      if(got) fail.push('a cancelled export was saved');
      if(!/cancelled/i.test(status())) fail.push('after cancelling, the status says: ' + status());
    } finally { window.saveFile = realSave; closeExport(); Object.assign(EXP, keep); }
    if(recording || exportJob) fail.push('still recording after cancelling');
    RT.size(160, 1); const s = RT.spread(RT.frame(.3)); if(s < 4) fail.push('blank after an export');
    return {fail, shot: RT.shot()};
  },
};

async function plan(page){
  const all = await page.evaluate(() => ({
    vis: Object.keys(SCENES), scenes: SCENE_DEFS.map(s => s.name),
    loops: Object.keys(SCENES).filter(id => !SCENES[id].feedback), one: Object.keys(SCENES).filter(singlePassTransparency),
    webm: hasWebCodecs}));
  for(const id of [...QUICK_LOOPS, ...QUICK_TRANSPARENT, ...Object.keys(KNOWN_JUMPS)]) if(!all.vis.includes(id)) throw new Error('tests/render names a visualizer that is gone: ' + id);
  for(const n of [...QUICK_SCENES]) if(!all.scenes.includes(n)) throw new Error('tests/render names a scene that is gone: ' + n);
  const list = [];
  const add = (kind, names) => { for(const name of names) list.push({kind, name}); };
  add('firstLoad', ['Porthole']);
  add('contextLoss', ['flyer', 'trails', 'timeline']);
  add('export', ['gif', 'png', ...(all.webm ? ['webm'] : [])]);
  add('draws', all.vis);   // every shader compiles, in both sets
  add('scene', FULL ? all.scenes : QUICK_SCENES);
  add('loop', FULL ? all.loops : QUICK_LOOPS);
  add('transparent', FULL ? all.one : QUICK_TRANSPARENT.filter(id => all.one.includes(id)));
  return list;
}
async function openPage(browser){
  const page = await browser.newPage({viewport: {width: 900, height: 700}}), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type() === 'error' && !/net::|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 400)); });
  await page.route(/^https?:/, r => r.abort());   // offline: web fonts are the only thing it would fetch
  await page.goto(PAGE); await page.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0);
  if(!await page.evaluate(() => glReady())) throw new Error('WebGL2 is not available in this browser');
  await page.addScriptTag({path: path.join(__dirname, 'page.js')});
  return {page, errors};
}
(async () => {
  const t0 = Date.now(), launch = () => chromium.launch({executablePath: process.env.CHROME || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog']});
  fs.rmSync(OUT, {recursive: true, force: true});
  let browser = await launch();
  let list = await plan((await openPage(browser)).page);
  await browser.close();
  if(ONLY) list = list.filter(c => (c.kind + ' ' + c.name).toLowerCase().includes(ONLY));
  const [part, of] = String(arg('shard') || '1/1').split('/').map(Number);
  list = list.filter((_, i) => i % of === part - 1);
  const failed = [], total = list.length; let done = 0;
  async function worker(){
    let b = null, P = null, used = 0;
    const close = async () => { if(b) await b.close().catch(() => {}); b = P = null; };
    for(let c; (c = list.shift());){
      const fresh = c.kind === 'firstLoad' || c.kind === 'contextLoss';
      if(fresh || used >= 25) await close();   // SwiftShader keeps every program it made: start again now and then
      let r, t = Date.now(), timer;
      try{
        if(!P){ b = await launch(); P = await openPage(b); used = 0; }
        used++; P.errors.length = 0;
        if(c.kind !== 'firstLoad') await P.page.evaluate(() => { RT.hold(); setPlaying(false); SETTINGS.morph = 0; grainOverride = 0; });
        r = await Promise.race([
          P.page.evaluate(`(${CHECKS[c.kind].toString().replace(/^async \w+/, 'async function')})(${JSON.stringify(c.name)}, ${JSON.stringify({known: KNOWN_JUMPS[c.name] || ''})})`),
          new Promise((_, j) => { timer = setTimeout(() => j(new Error('timed out')), TIMEOUT); })]);
        r.fail.push(...P.errors.map(e => 'page error: ' + e));
      }catch(e){ r = {fail: [String(e.message || e).split('\n    at ')[0]]}; if(P) r.shot = null; await close(); }
      clearTimeout(timer);
      if(fresh) await close();
      done++;
      const secs = ((Date.now() - t)/1000).toFixed(1), id = `${c.kind} ${c.name}`;
      if(r.fail.length){
        failed.push(id); console.log(`FAIL ${id} (${secs} s)\n     ${r.fail.join('\n     ').slice(0, 3000)}`);
        if(r.shot){ fs.mkdirSync(OUT, {recursive: true}); fs.writeFileSync(path.join(OUT, id.replace(/[^\w-]+/g, '_') + '.png'), Buffer.from(r.shot.split(',')[1], 'base64')); }
      } else console.log(`ok   ${id}  ${r.note || ''} (${secs} s, ${done}/${total})`);
    }
    await close();
  }
  await Promise.all(Array.from({length: Math.min(JOBS, total)}, worker));
  console.log(`\n${total - failed.length} of ${total} render checks passed in ${((Date.now() - t0)/60e3).toFixed(1)} min` + (failed.length ? `\nFailed: ${failed.join(', ')}${fs.existsSync(OUT) ? '\nPictures: tests/render/out/' : ''}` : ''));
  if(!total) console.log('No check matches.');
  process.exitCode = failed.length || !total ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
