/* Real input in headless Chrome (#310): touch, modifier keys, the file picker, drag and drop, a microphone and
   MIDI stand-in, the output window, files and a browser with no video encoder. It can't replace a phone, a
   controller or another browser: docs/browser-checks.md lists what still needs those.
   node tests/render/input.js [--only=touch] [--soak=60] [--jobs=1] [--shard=1/2] [--browser=firefox] (run node build.js first) */
const path = require('path'), {ENGINE, launch} = require('./browser.js');
const PAGE = 'file://' + path.join(__dirname, '../../dist/index.html'), arg = n => (process.argv.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1];
const ONLY = arg('only') || '', SOAK = +(arg('soak') || 0);
const assert = (ok, what) => { if(!ok) throw new Error(what); };
// touch points are sent through Chrome's own protocol, and WebKit has no stand-in microphone
const CHROMIUM_ONLY = ['touch', ...(ENGINE === 'webkit' ? ['microphone'] : [])];
const mouseLook = page => page.evaluate(() => { setLayers([layerFromDef({vis: 'flower', preset: 0, blend: 0, key: 0})], 0); setPlaying(false); SETTINGS.mouseMode = 'drag'; SETTINGS.mousePick = {flower: 'orbit'}; syncMouse(); });
const middle = async page => { const b = await page.locator('canvas#c, #stage canvas').first().boundingBox(); return [b.x + b.width/2, b.y + b.height/2]; };
const steps = page => page.evaluate(() => { flushPendingSave(); return histIdx; });
const CHECKS = {
  // one finger turns the form, two zoom it, and the pair is one undo step
  async touch({page, cdp}){
    await mouseLook(page); const [x, y] = await middle(page), was = await page.evaluate(() => ({...S.g})), n = await steps(page);
    const send = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: pts.map(([x, y], id) => ({x, y, id}))});
    await send('touchStart', [x, y]); await send('touchMove', [x + 40, y]); await send('touchEnd');
    const turned = await page.evaluate(() => ({...S.g})); assert(turned.azim !== was.azim && turned.zoom === was.zoom, 'one finger did not turn the form');
    assert(await steps(page) === n + 1, 'a one-finger drag is not one undo step');
    await send('touchStart', [x - 30, y]); await send('touchStart', [x - 30, y], [x + 30, y]);
    for(const d of [40, 50, 60]) await send('touchMove', [x - d, y], [x + d, y]);
    await send('touchEnd'); const zoomed = await page.evaluate(() => ({...S.g}));
    assert(zoomed.zoom > turned.zoom*1.3, `a pinch from 60 to 120 px zoomed from ${turned.zoom} to ${zoomed.zoom}`);
    assert(await steps(page) === n + 2, 'a pinch is not one undo step');
  },
  // sets of forms and effects: what is on is what is listed, and nothing that is off is lost
  async sets({page}){
    const list = () => page.evaluate(() => ({ids: [...document.querySelectorAll('#presets li[data-sc]')].map(l => l.dataset.sc), saved: JSON.parse(localStorage.getItem(SET_KEY) || '{}').sets, scene: S.scene}));
    await page.evaluate(() => { setPlaying(false); setSets(SETS_START); selectVisualizer('flower'); });
    const start = await list(); assert(start.ids.length <= 24 && !start.ids.includes('guardian'), `a new browser lists ${start.ids.length} forms`);
    await page.click('#setsBtn'); await page.click('#setsDlg [data-set=machines] input'); assert((await list()).ids.includes('guardian'), 'switching a set on did not list its forms');
    await page.click('#setsDlg [data-set=machines] .only'); const only = await list(); assert(only.ids.join() === 'flower,mecha,mechkit,guardian' && only.saved.join() === 'machines,fxEssentials', 'Only this lists ' + only.ids);
    await page.click('#setsDlg [data-set=machines] input'); assert(await page.isChecked('#setsDlg [data-set=machines] input'), 'the last set of forms could be switched off');
    await page.click('#setsDlg [data-set=light] summary'); await page.click('#setsDlg [data-pick=bands]');
    await page.waitForFunction(() => !document.querySelector('#setsDlg'), null, {timeout: 10000}).catch(() => {}); const open = await list();   // the browser reports a closed window a moment later
    assert(open.scene === 'bands' && !await page.locator('#setsDlg').count() && !open.saved.includes('light'), 'picking from a set that is off did not just open the form');
    await page.fill('#visSearch', 'voronoi cells'); assert((await list()).ids.includes('voronoi'), 'the search missed a form in a set that is off'); await page.fill('#visSearch', '');
    // a link to a stack of hidden forms and effects opens whole
    const back = await page.evaluate(async () => {
      const put = (...v) => setLayers(v.map(vis => layerFromDef({vis, preset: 0, blend: 0, key: 0})), 0), was = location.hash;
      setSets(SETS_START); put('julia', 'fxGlitter'); await linkForNow(); const h = location.hash; put('flower'); await linkForNow();
      history.replaceState(null, '', h); const ok = await loadHash(), got = LAYERS.map(l => l.st.scene).join(); put('flower'); history.replaceState(null, '', was || '#'); return ok && got;
    });
    assert(back === 'julia,fxGlitter', 'a link to hidden forms opened ' + back);
    // a guide's Find button reaches its example scene when that scene's set is off
    await page.evaluate(() => { setSets(SETS_START); lesson = {title: 'Build a layered scene', steps: [''], scene: 'Phase loom'}; walkEl('Example').onclick(); });
    assert(await page.evaluate(() => document.activeElement.textContent.includes('Phase loom')), 'a guide could not find its scene in a set that is off');
  },
  // Browse by date: forms and scenes, newest or oldest first, kept for next time
  async sort({page}){
    const forms = () => page.evaluate(() => [...document.querySelectorAll('#presets li[data-sc]')].map(l => l.dataset.sc));
    const scenes = () => page.evaluate(() => [...document.querySelectorAll('#scGroups .bank button[data-i]')].map(b => sceneList()[+b.dataset.i].name));
    await page.evaluate(() => { setPlaying(false); setSets(SETS.map(s => s.id)); selectVisualizer('flower'); });
    const f0 = await forms(), s0 = await scenes();
    await page.selectOption('#browseSort', 'new'); const f1 = await forms(), s1 = await scenes();
    assert(f1.length === f0.length && f1[0] !== 'flower' && f1.indexOf('guardian') < f1.indexOf('mecha') && f1.indexOf('mecha') < f1.indexOf('flower'), 'forms are not newest first: ' + f1.slice(0, 5));
    assert(s1.length === new Set(s0).size && s1.indexOf('Dawn chorus') < s1.indexOf('Dust convoy') && s1.indexOf('Dust convoy') < s1.indexOf('Type window'), 'scenes are not newest first: ' + s1.slice(0, 5));
    await page.click('#browseTabs [data-b=scenes]'); await page.evaluate(() => { document.getElementById('scManage').open = true; }); await page.fill('#scName', 'Mine today'); await page.click('#scSave');
    assert((await scenes())[0] === 'Mine today', 'a scene just saved is not first'); assert(await page.evaluate(() => sceneTileList()[0].i === CUR_SCENE), 'Overview and the , . keys do not follow');
    await page.selectOption('#browseSort', 'old'); assert((await forms())[0] === 'flower' && (await scenes())[0] === 'Neon over vortex', 'oldest first does not start with the first ones');
    await page.reload(); await page.waitForFunction(() => typeof S !== 'undefined' && !!S); assert(await page.inputValue('#browseSort') === 'old' && (await scenes())[0] === 'Neon over vortex', 'the order was not kept');
    await page.selectOption('#browseSort', ''); assert((await forms()).join() === f0.join(), 'going back to sets changed the list');
  },
  // the site's kept copy: with the site gone, slow, broken and updated
  async offline({page, context}){
    const http = require('http'), fs = require('fs'), dist = path.join(__dirname, '../../dist'), type = {html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json'};
    let mode = 'up', asked = []; const site = http.createServer((q, r) => {
      const f = q.url.replace(/[?#].*/, '').replace(/^\/gf\//, '') || 'index.html'; asked.push(f); if(mode === 'gone') return q.socket.destroy(); if(mode === 'slow') return; if(mode === 'broken'){ r.writeHead(503); return r.end('<title>Down</title>'); }
      let body; try{ body = fs.readFileSync(path.join(dist, f)); }catch(e){ r.writeHead(404); return r.end(); }
      if(mode === 'new' && f === 'index.html') body = Buffer.from(body.toString().replace('<title>Gradient Forms', '<title>Newer Gradient Forms'));
      r.writeHead(200, {'Content-Type': type[f.split('.').pop()] || 'text/plain'}); r.end(body);
    });
    await new Promise(ok => site.listen(0, 'localhost', ok)); const home = `http://localhost:${site.address().port}/gf/`;
    // this is about what loads, not what draws: without the draw loop, a slow machine isn't held up by eight visits' shaders
    const still = () => document.addEventListener('DOMContentLoaded', () => { window.tick = () => {}; });
    const visit = async (url = home, google = true) => { step(page, `${mode} visit`); const p = await context.newPage(); p.on('framenavigated', f => step(page, 'opened ' + f.url().replace(home, '/').slice(0, 20))); p.on('crash', () => step(page, 'crashed')); p.on('pageerror', e => step(page, 'error ' + e.message)); await p.addInitScript(quiet); await p.addInitScript(still); if(!google) await p.route(/fonts\.g/, r => r.abort()); await p.goto(url, {waitUntil: 'commit'}); return p; }, titleOf = async p => { await p.waitForFunction(() => document.title, null, {polling: 50}); return p.title(); },   // visit() returns when the answer starts, before there is a title
      ready = p => p.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0, null, {polling: 100});
    try{
      await page.goto('about:blank');   // the page every check starts with would go on drawing, and take the graphics process from the visits
      // without Google: its answer isn't what this is about, and a slow one holds the page up
      const first = await visit(home, false); await ready(first); if(!await first.evaluate(() => 'serviceWorker' in navigator)) return 'this browser has no service workers here';
      step(page, 'keep files'); await first.waitForFunction(() => typeof appKept !== 'undefined' && appKept !== null, null, {polling: 200}); assert(await first.evaluate(() => appKept), 'some files were not kept');
      await first.evaluate(() => { document.getElementById('fileMenu').open = true; }); assert(await first.isVisible('#installApp') && /^Works offline/.test(await first.textContent('#appMsg')), 'the File menu does not say so');
      await first.evaluate(() => { appPrompt = null; }); await first.click('#installApp'); assert(await first.isVisible('#appMsg') && !/^Works offline/.test(await first.textContent('#appMsg')), 'no steps to install');
      const link = await first.evaluate(async () => { setLayers(['julia', 'fxGlitter'].map(vis => layerFromDef({vis, preset: 0, blend: 0, key: 0})), 0); await linkForNow(); return location.hash; }); await first.close();
      mode = 'gone'; const off = await visit(home + link); await ready(off);
      assert(await off.evaluate(() => LAYERS.map(l => l.st.scene).join()) === 'julia,fxGlitter', 'a shared link did not open offline');
      step(page, 'fonts'); const gaps = await off.evaluate(async () => { const g = await checkFonts(new Map(TEXT_FONTS.filter(f => f !== 'Arial Black').map(f => [f, 'Loop'])), 60000); const ru = await checkFonts(new Map([['Oswald', 'Привет']]), 60000); return [offlineFonts().length, ...[...g, ...ru].map(x => x.fam)]; });
      assert(gaps.join() === '0', 'fonts missing offline: ' + gaps); assert(await off.evaluate(() => loadVendor('mp4-muxer').then(() => !!window.Mp4Muxer)), 'the MP4 writer did not open offline');
      step(page, 'poster art'); assert(await off.evaluate(() => new Promise(ok => { askArt(); const t = Date.now(), look = () => typeof POSTER_ART !== 'undefined' ? ok(true) : Date.now() - t > 20000 ? ok(false) : setTimeout(look, 50); look(); })), 'the poster art did not open offline');
      const help = await visit(home + 'help.html'); await help.waitForSelector('h1'); await help.close(); await off.close();
      for(const m of ['broken', 'slow']){ mode = m; const t = Date.now(), p = await visit(); assert(await titleOf(p) === 'Gradient Forms', `a ${m} site opened ${await titleOf(p)}`); assert(m !== 'slow' || Date.now() - t > 3000, 'the slow site was not waited for'); await p.close(); }
      site.closeAllConnections(); mode = 'new'; asked = []; const next = await visit(); assert(await titleOf(next) === 'Newer Gradient Forms', 'a new version did not show at once'); await next.waitForFunction(() => typeof appKept !== 'undefined' && appKept !== null, null, {polling: 200});
      assert(!asked.some(f => f.startsWith('fonts/')), 'a new version downloaded the fonts again'); await next.close();
      mode = 'gone'; const again = await visit(); assert(await titleOf(again) === 'Newer Gradient Forms', 'the new version was not kept'); await again.close();
    }catch(e){ throw new Error(e.message.split('\n')[0] + stepsOf(page)); }
    finally { site.closeAllConnections(); site.close(); }
  },
  // the poster art comes from its own file: a form that needs it waits, says so when it can't be had, and draws once it can
  async posterArt({context}){
    const p = await context.newPage(); await p.addInitScript(quiet); await p.route(/^https?:/, r => r.abort());
    await p.goto(PAGE); await p.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0); await small(p); assert(await p.evaluate(() => typeof POSTER_ART === 'undefined' && !artAsked), 'the art is fetched before anything needs it');
    // a wrong address stands in for a lost connection: not every browser lets a test block a file
    await p.evaluate(() => { window.artUp = false; window.artTries = 0; document.head.append = el => { if(/poster-art/.test(el.src)){ artTries++; if(!artUp) el.src = el.src.replace('poster-art', 'no-poster-art'); } Element.prototype.append.call(document.head, el); };
      setLayers([layerFromDef({vis: 'hoarding', preset: 0, blend: 0, key: 0})], 0); });
    step(p, 'no art'); await p.waitForFunction(() => /poster art did not download/.test(errBox.textContent) && errBox.style.display === 'block');
    assert(await p.evaluate(() => { savePNG(); return /still downloading/.test(errBox.textContent); }), 'a PNG is saved without its posters');
    const glOk = async when => { const e = await p.evaluate(() => gl.getError()); assert(!e, `WebGL error ${e} ${when}`); }; await glOk('while the art is missing');
    step(p, 'art'); await p.evaluate(() => { artUp = true; }); await p.waitForFunction(() => progCache.hoarding && errBox.style.display === 'none').catch(e => { throw new Error(e.message.split('\n')[0] + stepsOf(p)); }); assert(await p.evaluate(() => artTries) >= 2, 'it was not asked for again');
    await glOk('once the art is there'); await p.evaluate(() => draw(.3, 1)); await glOk('drawing it'); await p.close();
  },
  async modifiers({page}){
    const drag = async key => { await mouseLook(page); const [x, y] = await middle(page), a = await page.evaluate(() => S.g.azim); if(key) await page.keyboard.down(key); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, {steps: 4}); const mode = await page.evaluate(() => mouseGMode); await page.mouse.up(); if(key) await page.keyboard.up(key); return [Math.abs(await page.evaluate(() => S.g.azim) - a), mode]; };
    const [plain] = await drag(), [fine] = await drag('Shift'), [, alt] = await drag('Alt');
    assert(plain > 0 && Math.abs(fine/plain - .2) < .03, `Shift moves ${(fine/plain).toFixed(2)} as far, not a fifth`); assert(alt === 'xy', 'Alt did not switch the mode');
    await mouseLook(page); const [x, y] = await middle(page), z = await page.evaluate(() => S.g.zoom); await page.mouse.move(x, y);
    await page.keyboard.down('Control'); await page.mouse.wheel(0, -120); await page.keyboard.up('Control'); await page.waitForTimeout(100);
    assert(await page.evaluate(() => S.g.zoom) > z, 'Ctrl and the wheel did not zoom');
  },
  // D starts with Move, which puts lettering where you drag it, alone or in a stack, and steps through each form's own options
  async moveForm({page}){
    const put = (...v) => page.evaluate(v => { draw = () => {}; setLayers(v.map(o => Object.assign(layerFromDef({vis: o.vis, preset: 0, blend: 0, key: 0}), o.at)), v.length - 1); setPlaying(false); setMouseMode('off'); SETTINGS.mousePick = {}; SETTINGS.mouseMore = false; document.activeElement?.blur?.(); }, v);
    const [x, y] = await middle(page), box = await page.locator('#stage canvas').first().boundingBox(), chip = () => page.textContent('#mouseChip');
    const now = () => page.evaluate(() => ({g: [S.g.posX, S.g.posY], l: [LAYERS[ACTIVE].x, LAYERS[ACTIVE].y], p: JSON.stringify(S.p)}));
    const drag = async () => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y - 30, {steps: 4}); await page.mouse.up(); };
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < .02), half = [80/box.height, 60/box.height];
    await put({vis: 'liquidType'}); await page.keyboard.press('d'); assert(/drag to move it/.test(await chip()), 'D on lettering says ' + await chip());
    const n = await steps(page), was = await now(); await drag(); const a = await now();
    assert(near(a.g, half) && a.p === was.p, `the lettering moved by ${a.g}, not ${half}`); assert(await steps(page) === n + 1, 'moving is not one undo step');
    await page.evaluate(() => histGo(-1)); assert(near((await now()).g, [0, 0]), 'Undo did not put it back');
    // the front layer of a stack moves inside its picture; one that is smaller than the frame moves as a layer
    await put({vis: 'flower'}, {vis: 'liquidType'}); await page.keyboard.press('d'); await drag(); assert(near((await now()).g, half) && near((await now()).l, [0, 0]), 'a layer did not move');
    await put({vis: 'flower'}, {vis: 'liquidType', at: {scale: .5}}); await page.keyboard.press('d'); const m = await steps(page); await drag(); const c = await now();
    assert(near(c.g, [0, 0]) && near(c.l, [80/box.width, 60/box.height]) && await steps(page) === m + 1, `a small layer moved by ${c.l}, form ${c.g}`);
    // every option in turn, and more of them
    const walk = async key => { const got = []; for(let i = 0; i < 14; i++){ await page.keyboard.press(key); const id = await page.evaluate(() => mouseOpt()?.id || 'off'); got.push(id); if(id === 'off') break; } return got; };
    await put({vis: 'flower'}); assert((await walk('d')).join() === 'move,orbit,xy,off', 'D did not go through the options'); assert((await walk('Shift+D')).join() === 'xy,orbit,move,off', 'Shift+D did not go back');
    await page.evaluate(() => { document.querySelectorAll('#panel details').forEach(d => { d.open = true; }); }); await page.check('#mouseMore'); assert(await page.locator('.mouseSeg button').count() === 11, 'More options lists ' + await page.locator('.mouseSeg button').count());
    await page.evaluate(() => document.activeElement.blur()); const many = await walk('d'); assert(many.length === 11 && many[0] === 'move' && new Set(many).size === 11, 'the longer list is ' + many);
    const pair = many.find(i => i.startsWith('xy:')); await page.evaluate(id => setMouseMode('xy', id), pair); const p0 = JSON.parse((await now()).p); await page.mouse.move(x + 50, y + 60); await page.mouse.down(); await page.mouse.up(); const p1 = JSON.parse((await now()).p);
    const moved = Object.keys(p0).filter(k => p0[k] !== p1[k]); assert(moved.length && moved.every(k => pair.slice(3).split(',').includes(k)), `${pair} moved ${moved}`);
    const bare = await page.evaluate(() => VIS_ORDER.find(id => isFx(id) && mouseDragKind(id) === 'none')); await put({vis: 'flower'}, {vis: bare}); await page.keyboard.press('d'); assert(/ X .* Y /.test(await chip()), 'an effect with nothing to drag says ' + await chip());
  },
  // In a street, dragging turns your head, the wheel walks, and Ctrl with the wheel still zooms
  async lookRound({page}){
    // this is about the mouse, not the picture, which run.js checks: drawing the street in software took Firefox over ten minutes on GitHub's Mac
    await page.evaluate(() => { draw = () => {}; }); await mouseLook(page); await page.evaluate(() => { SETTINGS.mouseMode = 'off'; SETTINGS.mouseStill = false; setLayers([layerFromDef({vis: 'crossing', preset: 0, blend: 0, key: 0})], 0); setPlaying(false); syncMouse(); });
    const [x, y] = await middle(page), now = () => page.evaluate(() => ({yaw: S.p.yaw, look: S.p.look, walk: S.p.walk, zoom: S.g.zoom})), a = await now();
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 80, y + 40, {steps: 4}); await page.mouse.up(); const b = await now();
    assert(b.yaw < a.yaw && b.look > a.look && b.walk === a.walk, `dragging right and down went from ${JSON.stringify(a)} to ${JSON.stringify(b)}`);
    await page.mouse.wheel(0, -100); await page.waitForTimeout(100); const c = await now(); assert(c.walk > b.walk && c.zoom === b.zoom, 'the wheel did not walk');
    await page.keyboard.down('Control'); await page.mouse.wheel(0, -120); await page.keyboard.up('Control'); await page.waitForTimeout(100); assert((await now()).zoom > c.zoom, 'Ctrl and the wheel did not zoom');
    await page.evaluate(() => setMouseMode('off')); const d = await now(); await page.mouse.down(); await page.mouse.move(x - 60, y, {steps: 3}); await page.mouse.up(); assert((await now()).yaw === d.yaw, 'Off still moved the view');
  },
  // Auto setup: strong sliders on the mouse for one form, and pointer routes for a stack, without touching the look
  async autoSetup({page}){
    await small(page);
    await page.evaluate(() => { setLayers([layerFromDef({vis: 'cutup', preset: 0, blend: 0, key: 0})], 0); setPlaying(false); delete SETTINGS.mouseXY.cutup; SETTINGS.mouseMode = 'off'; });
    // this form takes one and a half to over three minutes to compile through Direct3D on GitHub's machines, and the app gives up after three: wait for it first
    await page.evaluate(() => waitForPrograms(['cutup']).catch(() => waitForPrograms(['cutup'])));
    const one = await page.evaluate(async () => { const was = JSON.stringify(S.p); await autoFormSetup(false); return {pair: SETTINGS.mouseXY.cutup, mode: SETTINGS.mouseMode, same: JSON.stringify(S.p) === was, note: autoNote, busy: autoBusy, gl: gl.getError()}; });
    assert(one.mode === 'xy' && one.same && !one.busy && !one.gl && !one.note, 'Auto setup: ' + JSON.stringify(one));
    assert(one.pair.includes('inkShift') && !one.pair.includes('kaleidoSize'), 'Auto setup picked ' + one.pair);
    await page.evaluate(() => { loadScene(sceneList().findIndex(s => s.name === 'Relay bloom')); setPlaying(false); });
    for(const kind of ['parallax', 'fan', 'scatter', 'follow', 'strongest']){
      if(kind === 'strongest') await page.evaluate(() => { LAYERS[2].on = LAYERS[4].on = false; saveHash(); });   // it tests every slider of each layer that shows: three are enough
      const r = await page.evaluate(async kind => { const was = JSON.stringify(LAYERS.map(l => [l.st.p, l.x, l.y, l.turn, l.scale])), n = histIdx; await autoStackSetup(kind); flushPendingSave(); return {note: autoNote, routes: LAYERS.map(l => Object.keys(l.routes || {})), scenes: LAYERS.map(l => l.st.scene), same: JSON.stringify(LAYERS.map(l => [l.st.p, l.x, l.y, l.turn, l.scale])) === was, steps: histIdx - n}; }, kind);
      assert(r.same && r.steps === 1, `${kind} changed the look or took ${r.steps} undo steps`);
      assert(r.routes.filter(k => k.length).length >= (kind === 'strongest' ? 3 : 5), `${kind} routed ${JSON.stringify(r)}`);
      assert(!r.routes[0].length, `${kind} moved the background`);
      assert(r.scenes.every((s, i) => s !== 'registration' || !r.routes[i].length), `${kind} moved the frame marks`);
      const b = await page.locator('#stage canvas').first().boundingBox(), shot = async (x, y) => { await page.mouse.move(b.x + b.width*x, b.y + b.height*y); return page.evaluate(() => { draw(.3, performance.now()/1000 + 60); return canvas.toDataURL('image/png').length + ':' + canvas.toDataURL('image/png').slice(-4000); }); };
      assert(await shot(.1, .8) !== await shot(.9, .2), `${kind} does not follow the pointer`);
      assert(await page.evaluate(() => LAYERS.every(l => !liveValues.has(l.st))), `${kind} left live values behind`);
    }
    await page.evaluate(() => { document.getElementById('autoClear')?.click(); });
    assert(await page.evaluate(() => !LAYERS.some(hasPointerRoutes)), 'Stop following the pointer left routes');
  },
  // Output effects: a held button and key, letting go anywhere, and Alt+numbers while the numbers and letters mean something else
  async outputEffects({page}){
    await small(page); await mouseLook(page);
    await page.evaluate(() => { RACK.slots = []; setTab('live'); }); await page.selectOption('#fxAdd', 'fxKaleido'); await page.selectOption('#fxAdd', 'fxRgb');
    const state = () => page.evaluate(() => RACK.slots.map(s => +rackWants(s)).join('')), hold = page.locator('#fxHold1');
    await hold.scrollIntoViewIfNeeded(); await hold.hover(); await page.mouse.down(); assert(await state() === '01', 'Hold did not drop the effect out');
    await page.evaluate(() => buildPanel()); await page.mouse.move(300, 300); await page.mouse.up(); assert(await state() === '11', 'letting go somewhere else left it held');
    await hold.focus(); await page.keyboard.down('Space'); assert(await state() === '01', 'Space does not hold'); await page.keyboard.up('Space'); assert(await state() === '11', 'Space let go');
    await page.evaluate(() => document.activeElement.blur());
    for(const mode of ['plain', 'stage', 'keys']){
      await page.evaluate(m => { setStageMode(m === 'stage'); setKeyPlay(m === 'keys'); }, mode);
      const at = await page.evaluate(() => [stageAt, stagePending, S.bank].join());
      await page.keyboard.press('Alt+Digit2'); assert(await state() === '10', `${mode}: Alt+2`); await page.keyboard.press('Alt+Digit2');
      await page.keyboard.press('Alt+Digit0'); assert(await state() === '00', `${mode}: Alt+0`); await page.keyboard.press('Alt+Digit0'); assert(await state() === '11', `${mode}: Alt+0 again`);
      assert(await page.evaluate(() => [stageAt, stagePending, S.bank].join()) === at, `${mode}: Alt and a number also did the number's own job`);
    }
    await page.evaluate(() => { setKeyPlay(false); rackSaveNow(); }); await page.reload(); await page.waitForFunction(() => typeof S !== 'undefined' && !!S);
    assert(await page.evaluate(() => RACK.slots.map(s => s.L.st.scene).join()) === 'fxKaleido,fxRgb', 'a reload loses the effects');
  },
  // keyboard play: hold, let go, pulse, chords, Shift, Esc, and the look as it was afterwards
  async keyPlay({page}){
    await small(page);
    // quick keys come at once, then the tested ones are stored
    const settle = () => page.waitForFunction(() => !autoBusy && SETTINGS.keyMaps[keySig]?.some(Boolean), null, {timeout: 60000, polling: 100}).catch(async () => {   // on a timer, as in open(): by default it looks only when a frame comes
      throw new Error('the tested keys were not stored in a minute: ' + JSON.stringify(await page.evaluate(() => ({on: keyPlayOn, sig: keySig, now: keySignature(LAYERS), stored: SETTINGS.keyMaps[keySig] || null, quick: keyMap.filter(Boolean).length, elsewhere: [liveOn, stageMode, !!tlPlay], busy: autoBusy, note: autoNote, gl: glReady(), compiling: Object.keys(progPending), failed: Object.keys(progFailed), focus: document.activeElement.id || document.activeElement.tagName}))));
    });
    const looks = () => page.evaluate(() => JSON.stringify(LAYERS.map(l => [layerProps(l), l.st])));
    // the picture for the keys as they are now, once the pushes have had time to act
    const pic = ms => page.evaluate(ms => { if(window.ownStep){ keyStep = ownStep; ownStep = null; } for(let i = 0; i < (ms < 50 ? 1 : 8); i++){ const t = performance.now(); keyStepAt = t - ms; keyStep(t); } draw(.3, 1); const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 48, 48); return [...x.getImageData(0, 0, 48, 48).data]; }, ms);
    const far = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0)/a.length;
    for(const name of ['one', 'stack']){
      await page.evaluate(async name => { if(name === 'one') setLayers([layerFromDef({vis: 'flower', preset: 0, blend: 0, key: 0})], 0); else loadScene(sceneList().findIndex(s => s.name === 'Relay bloom')); if(name === 'stack'){ LAYERS[2].on = LAYERS[4].on = false; saveHash(); } setPlaying(false); document.activeElement.blur(); await waitForPrograms(scenesInUse()); }, name);
      const n = await steps(page), was = await looks(), calm = await pic(250);
      await page.keyboard.press('Backquote'); await settle();
      const info = await page.evaluate(() => ({on: keyPlayOn, n: keyMap.filter(Boolean).length, layers: new Set(keyMap.filter(Boolean).map(m => m.layer)).size, scenes: keyMap.filter(Boolean).map(m => m.layer), caps: !keyCapsEl.hidden, note: autoNote}));
      assert(info.on && info.n >= 5 && info.caps && !info.note, name + ': ' + JSON.stringify(info));
      if(name === 'stack') assert(info.layers === 3 && ![0, 2, 4].some(i => info.scenes.includes(i)), 'the keys are not spread over the front layers that show: ' + info.scenes);
      for(const keys of [['q'], ['a'], ['w', 's'], ['e', 'r'], ['z']]){
        // a pulse fades within a few frames: the page doesn't step the keys itself, so a slow machine sees it at full strength too
        if(keys[0] === 'z') await page.evaluate(() => { window.ownStep = keyStep; keyStep = () => {}; });
        for(const k of keys) await page.keyboard.down(k);
        const held = await pic(keys[0] === 'z' ? 5 : 250), moved = far(calm, held); for(const k of keys) await page.keyboard.up(k);
        if(keys[1] === 's') assert(moved < .5, `${name}: W and S together do not cancel (${moved})`);
        else if(keys[0] === 'q' || keys[0] === 'a'){ if(name === 'stack' || keys[0] === 'q') info[keys[0]] = moved; }
        else assert(moved > .3, `${name}: ${keys} changed the picture by only ${moved}`);
        await page.evaluate(() => { for(let i = 0; i < 12; i++){ const t = performance.now(); keyStepAt = t - 250; keyStep(t); } });
        assert(far(calm, await pic(250)) < .05, `${name}: the look did not come back after ${keys}`);
      }
      assert(Math.max(info.q || 0, info.a || 0) > .3, `${name}: neither Q nor A does anything`);
      await page.keyboard.down('q'); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); assert(await page.evaluate(() => !keyHeld.size), 'a key stays down when the window loses focus'); await page.keyboard.up('q');
      assert(await page.evaluate(() => { keyHeld.add('KeyQ'); for(let i = 0; i < 4; i++){ keyStepAt = performance.now() - 250; keyStep(performance.now()); } const live = !!keyOf(LAYERS[keyMap[0].layer].st); recording = {}; const off = !keyOf(LAYERS[keyMap[0].layer].st); recording = null; keyHeld.clear(); return live && off; }), 'an export would take the held keys');
      const mode = await page.evaluate(() => SETTINGS.mouseMode); await page.keyboard.press('d'); assert(await page.evaluate(() => SETTINGS.mouseMode) === mode, 'D still changed the mouse mode');
      await page.keyboard.press('Shift+D'); assert(await page.evaluate(() => SETTINGS.mouseMode) !== mode, 'Shift+D did not pass through');
      await page.keyboard.press('Escape'); assert(await page.evaluate(() => !keyPlayOn && keyCapsEl.hidden), 'Esc did not stop it');
      assert(await looks() === was && await steps(page) === n, name + ': playing changed the look or the undo history');
    }
    // a stage slot or the timeline swaps the layers without building the panel: the keys follow, and the page keeps drawing
    const swap = await page.evaluate(async () => { SETTINGS.keyMaps = {}; setKeyPlay(true); while(autoBusy) await benchFrame(); await benchFrame(); while(autoBusy) await benchFrame();
      const last = keyMap.filter(Boolean).at(-1).layer; tlApply({active: 0, layers: [lookOfNow().layers[1]]}, true); const t = lastNow, end = performance.now() + 60000;   // Firefox can take over half a second to draw a frame on GitHub's Mac
      for(let f = 0, was = t; f < 4 && performance.now() < end;){ await new Promise(r => setTimeout(r, 60)); if(lastNow > was){ was = lastNow; f++; } }
      const out = {last, moving: lastNow > t, layers: [...new Set(keyMap.filter(Boolean).map(m => m.layer))]}; setKeyPlay(false); return out; });
    assert(swap.last > 0 && swap.moving && swap.layers.join() === '0', 'the keys did not follow a change of layers: ' + JSON.stringify(swap));
  },
  // recording a performance: keys on one form, the pointer on a stack, and X–Y; then what is played back, saved and undone
  async performance({page}){
    const {mark, start, look, pics, far, go, wait, kept, at} = await takeTools(page);
    mark('first form'); await start(); const was = await look(), calm = await pics();
    await page.keyboard.press('Shift+Backquote');   // turns the keys on by itself
    mark('keys take');
    // quick keys can be played at once; the slider test waits for the take, then carries on
    assert(await page.evaluate(() => { setPlaying(false); return keyPlayOn && perfRun && !perfRun.on && keyMap.some(Boolean); }), 'the take was not ready to start');
    const n = await steps(page);
    // a pulse fades within a few frames, so a slow machine could lose it between the key and the take: the page's own frames wait meanwhile
    await page.keyboard.down('q'); await go(.35); await page.keyboard.up('q'); await page.evaluate(async () => { window.ownTick = tick; tick = () => requestAnimationFrame(tick); await benchFrame(); }); await page.keyboard.down('z'); assert(!await go(1), 'the take stopped before it had joined its ends'); await page.evaluate(() => { tick = ownTick; }); await page.keyboard.up('z'); assert(await page.evaluate(async () => { const was = JSON.stringify(keyMap); for(let i = 0; i < 10; i++) await benchFrame(); return JSON.stringify(keyMap) === was; }), 'the slider test changed the keys during the take'); assert(await go(2), 'the take did not stop by itself');
    let k = (await kept())[0]; assert(k.length === 2 && k.includes('g.zoom') && k.some(x => x.startsWith('p.')), 'one form recorded ' + k);
    mark('slider test'); await wait('tested keys after the take', () => !autoBusy && SETTINGS.keyMaps[keySig]?.some(Boolean));
    assert(await look() === was && await steps(page) === n + 1, 'the take changed the look, or was not one undo step');
    mark('playback'); const played = await pics(), moved = far(calm, played); assert(Math.max(...moved) > .5, 'the take does not show: ' + moved);
    assert(Math.max(...far(played, await pics(true))) < .01, 'an export would differ from the screen');
    mark('link and undo'); const again = await page.evaluate(async () => { const o = JSON.stringify(LAYERS[0].perf); const link = await encodeHash(linkObject()); setLayers([layerFromDef({vis: 'cutup', preset: 0, blend: 0, key: 0})], 0); location.hash = '#' + link; await loadHash(); const same = JSON.stringify(LAYERS[0].perf) === o; setLayers(LAYERS, 0); return same && JSON.stringify(layersFromLook(lookOfNow())[0].perf) === o; }); assert(again, 'a link or a project lost the take');
    assert(Math.max(...far(played, await pics())) < .01, 'the link plays it differently');
    await page.evaluate(() => { while(LAYERS[0].perf && histGo(-1)); }); assert(Math.max(...far(calm, await pics())) < .01, 'Undo did not take it away');

    mark('X–Y take'); await start(); await page.evaluate(() => { SETTINGS.mouseMode = 'xy'; SETTINGS.mouseHold = true; buildPanel(); perfArm(); setPlaying(false); });
    const before = await look(); await at(.2, .2); await page.mouse.down(); await at(.8, .7); await go(.5); await at(.4, .9); await go(.8); await page.mouse.up(); assert(await go(2), 'the X–Y take did not stop');
    k = (await kept())[0]; assert(k.length === 2 && await look() === before, 'X–Y recorded ' + k + ', or left the sliders moved');
    // once on the page's own clock: Q stays down until the take has stopped by itself
    mark('take in real time'); await start(); await page.evaluate(() => { S.g.loop = 1; saveHash(); setKeyPlay(true); perfArm(); });
    await page.keyboard.down('q'); await wait('end of a take in real time', () => !perfRun); await page.keyboard.up('q');
    k = (await kept())[0]; assert(k.length === 1 && k[0].startsWith('p.'), 'the take in real time recorded ' + k);
    return stepsOf(page);
  },
  // the same on a stack that follows the pointer, and stopping early
  async performanceStack({page}){
    const {mark, start, look, pics, far, go, arm, wait, kept, at} = await takeTools(page);
    mark('stack'); await start('Relay bloom'); mark('stack setup'); await page.evaluate(() => autoStackSetup('parallax')); await at(.5, .5); const rest = await look(); mark('stack take'); await arm();
    for(let i = 0; i < 6; i++){ await at(.1 + i*.15, .2 + (i%2)*.6); await go((i + 1)/6); } assert(await go(2), 'the take of the stack did not stop');
    const layers = await kept(); assert(layers.filter(x => x.includes('x') && x.includes('y')).length >= 5 && !layers[0].length, 'the stack recorded ' + JSON.stringify(layers));
    assert(await look() === rest, 'the stack was left moved');
    mark('stack playback'); const here = await pics(true); await at(.9, .9); assert(Math.max(...far(here, await pics(true))) < .01, 'a recorded layer still follows the pointer');
    assert(Math.max(...far(here, await pics())) < .01, 'an export of the stack would differ from the screen');
    assert(new Set((await pics()).map(String)).size === 3, 'the recorded stack does not move');
    mark('cancelling');
    // starting over, and stopping early, keep what was there
    const all = JSON.stringify(layers); await arm(); await at(.3, .3); await go(.3); await page.keyboard.press('Escape'); assert(JSON.stringify(await kept()) === all && await look() === rest, 'Esc did not leave things as they were');
    await arm(); await at(.4, .3); await go(.3); await page.evaluate(() => loadScene(0)); await wait('stop when another look loads', () => !perfRun); assert(await page.evaluate(() => /look changed/.test(perfNote) && !LAYERS.some(l => l.perf)), 'loading another look did not stop the take');
    return stepsOf(page);
  },
  async images({page}){
    const png = Buffer.from((await page.evaluate(() => { setLayers([layerFromDef({vis: 'cutout', preset: 0, blend: 0, key: 0})], 0); const c = document.createElement('canvas'); c.width = 1200; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#f40'; x.fillRect(300, 0, 600, 600); return c.toDataURL(); })).split(',')[1], 'base64');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => document.getElementById('iPick').click())]);
    await chooser.setFiles({name: 'a.png', mimeType: 'image/png', buffer: png}); await page.waitForFunction(() => S.img);
    const read = () => page.evaluate(async () => { const i = new Image(); i.src = S.img; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return {type: S.img.slice(5, 15), w: i.width, h: i.height, side: x.getImageData(20, 160, 1, 1).data[3], mid: x.getImageData(320, 160, 1, 1).data[3]}; });
    const type = await page.evaluate(() => document.createElement('canvas').toDataURL('image/webp').slice(5, 15));   // Safari can't write WebP and gives a PNG
    const picked = await read(); assert(picked.type === type && picked.w === 640 && picked.h === 320 && picked.side === 0 && picked.mid === 255, 'the picked image became ' + JSON.stringify(picked));
    await page.evaluate(b64 => { S.img = ''; const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'b.png', {type: 'image/png'}), d = new DataTransfer(); d.items.add(f); for(const t of ['dragover', 'drop']) document.body.dispatchEvent(new DragEvent(t, {bubbles: true, cancelable: true, dataTransfer: d})); }, png.toString('base64'));
    await page.waitForFunction(() => S.img); assert((await read()).type === type, 'a dropped image was not converted');
  },
  // Chrome's fake microphone beeps once a second. The app reads it once per frame, and a slow software renderer
  // can draw so few frames that they all miss the beeps, so stop drawing and read it on a timer
  async microphone({page}){
    await page.addScriptTag({path: path.join(__dirname, 'page.js')});
    const top = await page.evaluate(async () => { RT.hold(); await audioStart(); let top = 0; for(const end = performance.now() + 40000; top <= .05 && performance.now() < end;){ await new Promise(r => setTimeout(r, 20)); audioStep(performance.now()); top = Math.max(top, AUDIO.level); } return top; });
    assert(top > .05, 'no level from the microphone'); assert(await page.evaluate(() => { const t = AUDIO.stream.getTracks(); audioStop(); return t.every(x => x.readyState === 'ended'); }), 'the microphone stayed on after Stop');
  },
  async audioFile({page}){
    await page.addScriptTag({path: path.join(__dirname, 'page.js')});
    await page.evaluate(() => audioStart(RT.wav(3, t => .7*Math.sin(2*Math.PI*90*t)))); let top = 0; for(let i = 0; i < 200 && top <= .2; i++){ await page.waitForTimeout(100); top = Math.max(top, await page.evaluate(() => AUDIO.bass)); }
    assert(top > .2, 'the file played with no bass'); await page.evaluate(() => audioStop());
  },
  // the bar for a playing file: drag, arrow keys, then the timeline, where it moves the playhead too
  async audioBar({page}){
    await page.addScriptTag({path: path.join(__dirname, 'page.js')});
    assert(!await page.isVisible('#audioBar'), 'the bar shows with no file');
    const fine = await page.evaluate(() => audioStart(RT.wav(60, t => .3*Math.sin(2*Math.PI*90*t)))); assert(fine, 'the file did not start');
    await page.waitForSelector('#audioBar', {state: 'visible', timeout: 60000});
    const box = await page.locator('#audioScrub').boundingBox(), at = () => page.evaluate(() => AUDIO.el.currentTime);
    await page.mouse.move(box.x + 8, box.y + box.height/2); await page.mouse.down(); await page.mouse.move(box.x + box.width/4, box.y + box.height/2); await page.mouse.move(box.x + box.width/2, box.y + box.height/2); await page.mouse.up();
    const half = await at(); assert(half > 28 && half < 50, 'a drag to the middle went to ' + half);
    await page.evaluate(() => { audioSeek(20); }); await page.focus('#audioScrub'); await page.keyboard.press('ArrowRight'); const on = await at(); assert(on >= 24.9 && on < 40, 'the arrow key went to ' + on);
    assert(await page.evaluate(() => !AUDIO.el.paused), 'moving through the file stopped it');
    await page.locator('#audioGain').fill('2.5'); assert(await page.evaluate(() => SETTINGS.audioGain === 2.5 && audioGain() === 2.5 && +document.querySelector('#auSens input[type=range]').value === 2.5), 'the bar and the Motion panel disagree on sensitivity');
    // an export that bakes the file reacts as strongly as the live picture
    const baked = await page.evaluate(async () => {
      const b = await decodeAudioFile(RT.wav(4, RT.thumps([.5, 1.5, 2.5]))), at = async g => { setAudioGain(g); exportJob = {cancel: false}; try{ const f = await bakeBands(b); return {top: Math.max(...f.map(x => x.aBass)), hits: f[f.length - 1].hits}; } finally { exportJob = null; } };
      return {none: await at(0), one: await at(1), half: await at(.5)};
    });
    assert(baked.none.top === 0 && baked.none.hits === 0 && baked.one.hits === 3 && Math.abs(baked.half.top*2 - baked.one.top) < .01, 'baked: ' + JSON.stringify(baked));
    await page.evaluate(() => setAudioGain(1));
    const tl = await page.evaluate(() => { TL.clips = []; tlAdd(0); const c = TL.clips[0]; c.start = 0; c.end = 30; tlMusic().at = 10; tlSeek(1); setPlaying(false); audioSeek(25); const r = {head: tlHead, at: audioAt(AUDIO.el)}; tlStop(); TL.clips = []; return r; });
    assert(Math.abs(tl.head - 15) < .1 && Math.abs(tl.at - 25) < .1, 'on the timeline it went to ' + JSON.stringify(tl));
    await page.evaluate(() => audioStop()); await page.waitForSelector('#audioBar', {state: 'hidden', timeout: 60000});
  },
  // a stand-in for the browser's MIDI: learn a knob, pickup, unplug, plug back in
  async midi({page}){
    await page.evaluate(() => {
      setLayers([layerFromDef({vis: 'flower', preset: 0, blend: 0, key: 0})], 0); const inputs = new Map(); window.fake = {inputs, onstatechange: null, plug(){ inputs.set('a', {name: 'Test pad', onmidimessage: null}); this.onstatechange?.(); }, unplug(){ inputs.clear(); this.onstatechange?.(); }, send(...d){ inputs.get('a')?.onmidimessage?.({data: d}); }};
      Object.defineProperty(navigator, 'requestMIDIAccess', {configurable: true, value: async () => fake}); fake.plug(); SETTINGS.midi = [];
    });
    const r = await page.evaluate(async () => {
      const out = [], d = SCENES.flower.params.find(p => !p[6]), [id, , lo, hi] = d, at = v => lo + (hi - lo)*v/127, near = v => Math.abs(S.p[id] - at(v)) <= d[4];
      await connectMidi(); midiLearn = {target: {t: 'slider', scope: 'p', id, min: lo, max: hi, step: d[4], label: d[1]}, once: true};
      fake.send(0xb0, 21, 10); if(SETTINGS.midi.length !== 1) out.push('the knob was not learnt');
      SETTINGS.pickup = false; fake.send(0xb0, 21, 100); if(!near(100)) out.push('the knob does not move the slider');
      SETTINGS.pickup = true; pickupState.clear(); fake.send(0xb0, 21, 20); if(!near(100)) out.push('pickup let the slider jump');
      fake.send(0xb0, 21, 110); if(!near(110)) out.push('pickup did not take hold on passing the value');
      fake.unplug(); if(midiInputs().length) out.push('an unplugged input is still listed'); draw(.3, 1);
      fake.plug(); fake.send(0xb0, 21, 60); fake.send(0xb0, 21, 112); fake.send(0xb0, 21, 90); if(!near(90)) out.push('nothing after plugging back in'); return out;
    });
    assert(!r.length, r.join('; '));
  },
  // tap tempo from the keyboard and a pad, then a MIDI clock with jitter: lock on, unplug mid-set, come back.
  // The panel changes once per drawn frame, so on slow machines wait for what should show, not for a fixed time.
  // One frame has taken over 5 s on GitHub while the software renderer prepares a shader, hence the long limits
  async tempo({page}){
    const r = await page.evaluate(async () => {
      const out = [], wait = ms => new Promise(r => setTimeout(r, ms)), until = async ok => { for(const end = performance.now() + 20000; !ok() && performance.now() < end;) await wait(20); return ok(); }, inputs = new Map(), pad = {id: 'p', name: 'Test pad'}, mixer = {id: 'm', name: 'Test mixer'};
      const fake = {inputs, onstatechange: null}; inputs.set('p', pad); inputs.set('m', mixer);
      Object.defineProperty(navigator, 'requestMIDIAccess', {configurable: true, value: async () => fake}); SETTINGS.midi = [];
      setLayers([layerFromDef({vis: 'truchet', preset: 0, blend: 0, key: 0})], 0); S.g.loop = 12; resize = () => {}; canvas.width = canvas.height = 64; setPlaying(true); document.querySelector('.ptabs [data-tab=live]').click();
      await waitForPrograms(['truchet']);   // a cue waits for its shader, which can take a slow machine longer than the checks below allow
      const send = (inp, d, timeStamp) => inp.onmidimessage?.({data: d, timeStamp}), key = (k, t, shiftKey) => { const e = new KeyboardEvent('keydown', {key: k, shiftKey}); Object.defineProperty(e, 'timeStamp', {value: t}); window.dispatchEvent(e); };
      let t = performance.now() - 4000; for(let i = 0; i < 8; i++) key('p', t + i*500);
      const text = () => document.getElementById('tempoStatus').textContent;
      if(!await until(() => Math.abs(TEMPO.bpm - 120) < .1 && document.getElementById('bpm').value === '120' && /tapped/.test(text()))) out.push('P did not tap 120 BPM: ' + text());
      key('P', performance.now(), true); if(Math.abs(tempoBeats(performance.now())) > .5) out.push('Shift P did not set beat one');
      await connectMidi(); buildPanel(); midiLearn = {target: {t: 'click', sel: '#tapTempo'}, once: true}; send(pad, [0x90, 40, 90]);
      let heard = 0; for(let i = 0; i < 4; i++){ const was = TEMPO.taps.at(-1); send(pad, [0x90, 40, 90]); send(pad, [0x80, 40, 0]); if(TEMPO.taps.at(-1) !== was) heard++; await wait(200); } if(heard !== 4) out.push('a learnt pad tapped ' + heard + ' times of 4');
      const pick = document.getElementById('clockIn'); pick.value = '1'; pick.onchange(); if(SETTINGS.clockIn?.name !== 'Test mixer') out.push('the clock input was not chosen');
      const per = 60000/128/24, run = async ok => { const end = performance.now() + 60000; while(!ok() && performance.now() < end){ for(; n0 + k*per <= performance.now(); k++) send(mixer, [0xf8], n0 + k*per + (k*7919 % 13 - 6)/3); await wait(8); } return ok(); }; let n0 = performance.now(), k = 0;
      send(mixer, [0xfa], n0);
      if(!await run(() => k > 96 && TEMPO.source === 'midi' && Math.abs(TEMPO.bpm - 128) < .8 && /from MIDI clock/.test(text()) && document.getElementById('bpm').disabled)) out.push('no lock on the clock: ' + text());
      // a bar cue goes on the bar
      STAGE.slots = [{name: 'Next', trans: 'cut', dur: 1, look: lookOfNow(), still: ''}]; SETTINGS.stageQuant = 3; let at = 0; const go = stageGo; stageGo = (...a) => { at = performance.now(); return go(...a); };
      stageFire(0); const due = stageDue, asked = performance.now(), went = await run(() => at); stageGo = go; const bars = (stageOrigin - n0)/(per*96);
      if(!went) out.push('the bar cue never went'); else if(at < due - 30) out.push(`the bar cue went ${Math.round(due - at)} ms early`); if(due - asked > per*96 + 30) out.push('the cue skipped a bar'); if(Math.abs(bars - Math.round(bars))*per*96 > 12) out.push('the bar is off the clock by ' + (Math.abs(bars - Math.round(bars))*per*96).toFixed(1) + ' ms');
      document.getElementById('loopFollow').click(); if(!await run(() => Math.abs(masterLoop() - 7.5) < .06)) out.push('the loop did not follow: ' + masterLoop());
      const frozen = phase; inputs.delete('m'); fake.onstatechange?.();
      if(!await until(() => /stopped. Holding 12[78]/.test(text()) && !document.getElementById('bpm').disabled)) out.push('no word that the clock stopped: ' + text()); if(!await until(() => phase !== frozen)) out.push('the picture stopped with the clock');
      inputs.set('m', mixer); fake.onstatechange?.(); n0 = performance.now(); k = 0; if(!await run(() => /from MIDI clock/.test(text()))) out.push('the clock was not picked up again: ' + text());
      document.getElementById('loopFollow').click(); return out;
    });
    assert(!r.length, r.join('; '));
  },
  // the private preview of a waiting cue shows its picture without ever holding the page up for the GPU
  async cuePreview({page}){
    const r = await page.evaluate(async () => {
      const out = [], look = vis => { setLayers([layerFromDef({vis, preset: 0, blend: 0, key: 0})], 0); return lookOfNow(); }, looks = [look('tiles'), look('truchet')];
      resize = () => {}; canvas.width = canvas.height = 64; setPlaying(true); document.querySelector('.ptabs [data-tab=live]').click(); await waitForPrograms(['tiles', 'truchet']);
      STAGE.slots = looks.map((look, i) => ({name: 'Look ' + i, trans: 'cut', dur: 1, look, still: ''})); SETTINGS.stageQuant = 4;
      let held = 0; const read = gl.readPixels.bind(gl); gl.readPixels = (...a) => { if(!gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)) held++; return read(...a); };
      const shown = async () => {   // the picture once it has more than one colour in it
        for(const end = performance.now() + 60000; performance.now() < end;){
          await new Promise(r => setTimeout(r, 30)); const c = document.getElementById('cueImage'); if(!c?.width) continue;
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0; for(let i = 0; i < d.length; i += 4){ lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } if(hi - lo > 40) return d;
        }
        return null;
      };
      stageFire(0); const a = await shown(); if(!a) out.push('no preview of the first cue');
      stageFire(1); const b = await shown(); if(!b) out.push('no preview of the second cue');
      if(a && b && a.length === b.length && !a.some((v, i) => Math.abs(v - b[i]) > 20)) out.push('the second cue shows the first one');
      if(gl.getError()) out.push('a WebGL error'); if(held) out.push(`the page waited for the GPU ${held} times`); if(stagePending !== 1) out.push('the cue did not wait'); return out;
    });
    assert(!r.length, r.join('; '));
  },
  async outputWindow({page}){
    for(let i = 0; i < 2; i++){
      step(page, 'opening');
      const [pop] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => { document.querySelector('.ptabs [data-tab=live]').click(); document.getElementById('outBtn').click(); })]);
      await page.evaluate(() => { setLayers([layerFromDef({vis: 'truchet', preset: 0, blend: 0, key: 0})], 0); requestDraw(); }); step(page, 'picture');
      // long, because the form the app starts with has to compile first, and on GitHub's Windows machines that has held the page up for over a minute
      await page.waitForFunction(() => { if(!outCtx) return false; const c = outCtx.canvas; if(!c.width) return false; const d = outCtx.getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0; for(let i = 0; i < d.length; i += 404){ lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } return hi - lo > 40; }, null, {timeout: 180000}).catch(async e => { throw new Error(`no picture in the output window${stepsOf(page)}: ` + JSON.stringify(await page.evaluate(() => ({now: LAYERS.map(l => [l.st.scene, programState(l.st.scene)]), compiling: Object.keys(progPending), size: outCtx && [outCtx.canvas.width, outCtx.canvas.height]})).catch(() => e.message.split('\n')[0]))); });
      step(page, 'closing'); if(i) await page.evaluate(() => closeOutput()); else await pop.close();   // closed by its own button, then from the page
      // as long as for the picture: the same compiles can hold the page up here
      await page.waitForFunction(() => { mirrorOut(); return outWin === null; }, null, {timeout: 180000}).catch(e => { throw new Error(e.message.split('\n')[0] + stepsOf(page)); });
    }
  },
  // a video file as a layer: dropped, followed live, frame for frame in exports, cut up on the timeline, found again after a reload, and asked for when it is gone.
  // count.webm is 3 s at 30 a second and shows its own frame number: the left half's grey is the ones, the right half's the tens
  async videos({page}){
    if(!await page.evaluate(() => document.createElement('video').canPlayType('video/webm; codecs="vp8"'))) return 'this browser plays no WebM here';
    const b64 = require('fs').readFileSync(path.join(__dirname, 'count.webm')).toString('base64');
    const tools = () => page.evaluate(() => {
      resize = () => {}; canvas.width = 320; canvas.height = 180;
      window.shown = () => { const q = new Uint8Array(4), at = x => { gl.readPixels(x, 90, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); return Math.round(q[0]/25.6); }; return at(80) + 10*at(240); };
      window.frames = async (list, fps = 30) => { Object.assign(EXP, {format: 'webm', fps, speed: 1}); const plan = exportPlan(), out = []; plan.w = 320; plan.h = 180; recording = exportJob = {cancel: false}; try{ await videosReady(plan); for(const i of list){ await exportFrame(plan, i, i/fps); out.push(shown()); } }finally{ recording = exportJob = null; } return out.join(); };
      window.timed = o => { S.video = cleanVideo({...S.video, from: 0, to: 0, speed: 1, fit: 0, times: 1, ...o}); };
    });
    const drop = () => page.evaluate(b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'count.webm', {type: 'video/webm'}), d = new DataTransfer(); d.items.add(f); for(const t of ['dragover', 'drop']) document.body.dispatchEvent(new DragEvent(t, {bubbles: true, cancelable: true, dataTransfer: d})); }, b64);
    const same = (got, want, what) => assert(got === want, `${what}: frames ${got}, not ${want}`);
    step(page, 'drop'); await page.evaluate(() => { setLayers(['tiles', 'fxMosh'].map(vis => layerFromDef({vis, preset: 0, blend: 0, key: 0})), 0); setPlaying(false); }); await tools(); await drop();
    // on a timer, and with what the page says if it never comes: on a Mac at GitHub this once waited two minutes, and nothing told why
    await page.waitForFunction(() => LAYERS.some(l => l.st.video), null, {polling: 100}).catch(async e => { throw new Error(`the dropped video never came${stepsOf(page)}: ` + JSON.stringify(await page.evaluate(() => ({says: document.getElementById('projectStatus').textContent, page: document.visibilityState, clips: [...VID.clips.values()].map(c => c.state), layers: LAYERS.map(l => l.st.scene)})).catch(() => e.message.split('\n')[0]))); });
    assert(await page.evaluate(() => LAYERS.map(l => l.st.scene).join()) === 'tiles,video,fxMosh', 'a dropped video did not go in under the effect');
    await page.evaluate(async () => { const v = S.video; setLayers([layerFromDef({vis: 'video', preset: 0, blend: 0, key: 0})], 0); S.video = v; S.aspect = 1.7778; S.g.loop = 2; await waitForPrograms(['video']); buildPanel(); });
    step(page, 'live'); const live = await page.evaluate(async () => {
      setPlaying(true); let off = 99; for(const end = performance.now() + 60000; performance.now() < end && off > 6;){ await new Promise(r => setTimeout(r, 100)); const s = VID.seen.get(S.video.id); if(!s) continue; draw(phase, 1); const want = Math.floor(videoAt(S.video, 0, VID.clock - s.base)*30), d = Math.abs(shown() - want); if(want > 9) off = Math.min(d, 90 - d); }
      setPlaying(false); return off; }); assert(live <= 6, `the picture is ${live} frames off while it plays`);
    step(page, 'exports'); const run = (o, list, fps) => page.evaluate(async ([o, list, fps]) => { timed(o); return frames(list, fps); }, [o, list, fps]), first = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 40, 59];
    same(await run({}, first), first.join(), 'at its own speed'); same(await run({from: 1, to: 2, speed: 2}, [0, 1, 14, 15, 16]), '30,32,58,30,32', 'a part at double speed');
    same(await run({fit: 1, times: 2}, [0, 1, 29, 30, 31]), '0,3,87,0,3', 'twice in a loop'); same(await run({speed: .5}, [0, 1, 2, 3, 4, 5]), '0,0,1,1,2,2', 'at half speed'); same(await run({}, [0, 4, 5, 25, 49], 25), '0,4,6,30,58', 'at 25 a second');
    // a seek that says it is done and leaves the picture where it was: here, once, on the way to frame 11
    step(page, 'stuck seek'); const stuck = await page.evaluate(async () => {
      timed({}); const own = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime'); let lost = 0;
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {configurable: true, get(){ return this.told ?? own.get.call(this); }, set(t){ this.told = undefined; if(!lost && recording && Math.abs(t - 11/30) < .01){ lost = 1; this.told = t; t = 10/30 + .005; } own.set.call(this, t); }});
      try{ return {got: await frames([9, 10, 11, 12, 13]), lost}; }finally{ Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', own); } });
    assert(stuck.lost, 'no seek was lost, so this checks nothing');
    // Firefox gives every frame the time 0, so nothing there can tell that the seek was lost
    if(!await page.evaluate(() => FIREFOX_BROWSER)) same(stuck.got, '9,10,11,12,13', 'after a lost seek');
    step(page, 'timeline'); const cut = await page.evaluate(async () => {
      timed({}); TL.clips = []; tlHead = 0; const a = tlAdd(0); timed({from: 1, speed: 2}); const b = tlAdd(0); a.end = 1; b.start = 1; b.end = 1.5; a.trans = b.trans = 'cut'; EXP.timeline = true; EXP.tlPart = 'all'; const was = tlPlay; tlPlay = {cur: null, out: null};
      const plan = exportPlan(); const out = {timeline: !!plan.timeline, got: await frames([0, 10, 29, 30, 31, 44])}; tlPlay = was; EXP.timeline = false; return out; });
    assert(cut.timeline, 'the export is not of the timeline'); same(cut.got, '0,10,29,30,32,58', 'two clips on the timeline');
    step(page, 'gif'); const gif = await page.evaluate(async () => { TL.clips = []; tlHead = 0; tlRender(); timed({}); let size = 0; window.saveFile = async (n, b) => { size = b.size; return 'saved'; }; Object.assign(EXP, {format: 'gif', gifLong: 240, gifFps: 10}); openExport(); await startExport(); const said = expEl.querySelector('#eStatus').textContent; closeExport(); return {size, said}; });
    assert(gif.size > 1000, 'no GIF: ' + gif.said);
    step(page, 'project'); assert(await page.evaluate(() => { const was = JSON.stringify(S.video), file = JSON.stringify(projectData()); setLayers([layerFromDef({vis: 'tiles', preset: 0, blend: 0, key: 0})], 0); openProject(JSON.parse(file)); return JSON.stringify(S.video) === was; }), 'a project lost its video');
    step(page, 'reload'); const kept = await page.waitForFunction(() => VID.clips.get(S.video.id).kept !== null, null, {timeout: 20000}).then(() => page.evaluate(() => VID.clips.get(S.video.id).kept));
    const again = async () => { await page.evaluate(() => { saveHash(); flushPendingSave(); }); await page.reload(); await page.waitForFunction(() => typeof S !== 'undefined' && !!S?.video); await tools(); await page.evaluate(() => { setPlaying(false); return waitForPrograms(['video']); }); await page.waitForFunction(() => videoClip(S.video).state !== 'loading', null, {polling: 100}); return page.evaluate(() => VID.clips.get(S.video.id).state); };
    if(kept){ assert(await again() === 'ready', 'the video was not found after a reload'); same(await page.evaluate(() => frames([3, 33])), '3,33', 'after a reload'); await page.evaluate(() => forgetVideos()); }
    step(page, 'gone'); assert(await again() === 'missing', 'a forgotten video is still there'); assert(/count\.webm/.test(await page.evaluate(() => frames([0]).catch(e => e.message))), 'an export without the file does not name it');
    await page.evaluate(() => setLayers([...LAYERS, layerFromDef({vis: 'tiles', preset: 0, blend: 0, key: 0})], 1)); await drop(); await page.waitForFunction(() => [...VID.clips.values()][0].state === 'ready');
    assert(await page.evaluate(() => LAYERS.map(l => l.st.scene).join()) === 'video,tiles', 'choosing the missing file again added a layer');
    return kept ? '' : 'not kept: this browser stores no files for a page opened from disk';
  },
  async files({page}){
    // nothing is drawn: only the saved look counts, and compiling this scene's robots through Direct3D slows every other check on the machine
    const r = await page.evaluate(() => { window.tick = () => {}; window.draw = () => {}; loadScene(SCENE_DEFS.findIndex(s => s.name === 'Kit box art')); const want = JSON.stringify(lookOfNow()), file = JSON.stringify(projectData()); setLayers([layerFromDef({vis: 'tiles', preset: 0, blend: 0, key: 0})], 0); const msg = openProject(JSON.parse(file)); return {same: JSON.stringify(lookOfNow()) === want, msg: String(msg)}; });
    assert(r.same, 'a project did not open as it was saved: ' + r.msg);
  },
  // a browser with no WebCodecs: the export dialog says so, and GIF still works
  async noEncoder({context, page: first}){
    await first.close(); const page = await context.newPage(); await page.addInitScript(() => { delete window.VideoEncoder; delete window.VideoFrame; }); await open(page);
    const r = await page.evaluate(async () => { setLayers([layerFromDef({vis: 'tiles', preset: 0, blend: 0, key: 0})], 0); setPlaying(false); S.aspect = 1; S.g.loop = 2; await waitForPrograms(['tiles']); let saved = null; window.saveFile = async (n, b) => { saved = b.size; return 'saved'; }; Object.assign(EXP, {format: 'mp4'}); openExport(); const text = expEl.textContent, off = expEl.querySelector('#eGo')?.disabled ?? [...expEl.querySelectorAll('button')].some(b => /^Export MP4/.test(b.textContent) && b.disabled); Object.assign(EXP, {format: 'gif', gifLong: 240, gifFps: 10}); closeExport(); openExport(); await startExport(); return {text, off, saved, said: expEl.querySelector('#eStatus')?.textContent}; }).catch(e => ({error: e.message}));
    await page.close(); assert(!r.error, r.error); assert(r.off, 'MP4 can be started without an encoder'); assert(r.saved > 1000, `GIF did not export (${r.saved} bytes): ${r.said}`); return (r.text.match(/[^.]*(WebCodecs|encod|Chrome)[^.]*\./i) || ['no message'])[0].trim().slice(0, 160);
  },
};
// scene after scene with sound on: does memory or the time per frame keep growing?
async function soak({page}, seconds){
  await page.addScriptTag({path: path.join(__dirname, 'page.js')});
  return page.evaluate(async seconds => {
    audioStart(RT.wav(4, t => .5*Math.sin(2*Math.PI*(60 + 40*Math.sin(t))*t))); const names = ['Porthole', 'Truchet glow', 'Bubbles over Julia', 'Old film', 'Split horizon', 'Blend panels'], count = {}, marks = [];
    for(const k of ['Texture', 'Framebuffer', 'Buffer', 'Program']){ count[k] = 0; const c = gl['create' + k].bind(gl), d = gl['delete' + k].bind(gl); gl['create' + k] = () => { count[k]++; return c(); }; gl['delete' + k] = x => { if(x) count[k]--; d(x); }; }
    resize = () => {}; const t0 = performance.now(); let n = 0;
    while(performance.now() - t0 < seconds*1000){ RT.hold(); loadScene(SCENE_DEFS.findIndex(s => s.name === names[n % names.length])); await RT.compile(scenesInUse()); RT.size(160, S.aspect); const a = performance.now(); for(let i = 0; i < 6; i++) RT.frame(i/6, n + i/30); const ms = (performance.now() - a)/6; n++; if(n % names.length === 0) marks.push({round: n/names.length, ms: +ms.toFixed(1), heap: Math.round(performance.memory.usedJSHeapSize/1e6), ...count}); await new Promise(r => setTimeout(r)); }
    return marks;
  }, seconds);
}
// No list thumbnails or shaders made ahead in the background, from before the first frame: in the software renderer each heavy 3D
// form takes seconds, and the queue of them starves the page of frames. These checks are about input, not drawing.
const quiet = () => document.addEventListener('DOMContentLoaded', () => { window.thumbStep = () => false; window.prewarmStep = () => {}; });
// how far a check got and when, for the message if it runs out of time
const stepLog = new WeakMap(), step = (page, what) => { if(!stepLog.has(page)) stepLog.set(page, []); stepLog.get(page).push([what, Date.now()]); };
const stepsOf = page => { const l = stepLog.get(page); return l ? ' after ' + l.map(([w, t], i) => `${w} ${(((l[i + 1]?.[1] ?? Date.now()) - t)/1000).toFixed(1)} s`).join(', ') : ''; };
// what the two checks of recorded performances share
async function takeTools(page){
  const mark = what => step(page, what); mark('small'); await small(page);
  // the slider test itself is checked by autoSetup and keyPlay; here only when it runs matters
  await page.evaluate(() => { autoTest = async (i, pace) => { for(let k = 0; k < 4; k++){ await benchFrame(); await pace(); } return null; }; });
  const start = name => page.evaluate(async name => { perfStop(); setKeyPlay(false); SETTINGS.mouseMode = 'off'; if(name) loadScene(sceneList().findIndex(s => s.name === name)); else setLayers([layerFromDef({vis: 'cutup', preset: 0, blend: 0, key: 0})], 0); (layered() ? LAYERS[0].st : S).g.loop = 2; saveHash(); document.activeElement.blur(); await waitForPrograms(scenesInUse()); }, name);
  // the look without its curves, and pictures at three moments, drawn as an export draws them (bench: with the smaller buffers the screen uses)
  const look = () => page.evaluate(() => JSON.stringify(LAYERS.map(l => { const {perf, ...o} = layerProps(l); return [o, l.st.p, l.st.g]; })));
  const pics = (live = false) => page.evaluate(live => { setPlaying(false); if(!live) recording = {bench: true}; try{ return [.1, .4, .7].map(ph => { draw(ph, 1); const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 40, 40); return [...x.getImageData(0, 0, 40, 40).data]; }); } finally { recording = null; } }, live);
  const far = (a, b) => a.map((p, k) => p.reduce((s, v, i) => s + Math.abs(v - b[k][i]), 0)/p.length);
  // moves the loop on by hand, 60 steps a loop, so a slow machine records the same take. One take below runs on the page's own clock
  const go = to => page.evaluate(to => { for(let i = 0; i < 90 && perfRun && (!perfRun.on || perfRun.prog < to); i++){ const t = performance.now(); keyStepAt = t - 50; keyStep(t); phase = (phase + 1/60)%1; perfStep(t/1000); } return !perfRun; }, to);
  const wait = (what, fn) => page.waitForFunction(fn, null, {timeout: 60000}).catch(() => { throw new Error('no ' + what + ' after a minute'); });
  const arm = () => page.evaluate(() => { document.activeElement.blur(); perfArm(); setPlaying(false); });
  const kept = () => page.evaluate(() => LAYERS.map(l => Object.keys(l.perf || {})));
  const b = await page.locator('#stage canvas').first().boundingBox(), at = (x, y) => page.mouse.move(b.x + b.width*x, b.y + b.height*y);
  return {mark, start, look, pics, far, go, arm, wait, kept, at};
}
// a small canvas, for checks that draw layered scenes many times: at full size they took over two minutes on GitHub's machines
const small = page => page.evaluate(() => { resize = () => {}; canvas.width = canvas.height = 200; });
async function open(page){ await page.addInitScript(quiet); await page.route(/^https?:/, r => r.abort()); await page.goto(PAGE); await page.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0, null, {polling: 100}); }   // on a timer: no frames come while the graphics process is busy with another page's shaders
// --shard=1/2: the longest checks first, each to the part with the least to do so far (times.json)
function parts(list){
  const [part, of] = (arg('shard') || '1/1').split('/').map(Number), load = new Array(of).fill(0), times = require('./times.json'), s = ([n]) => times['input ' + n] ?? 3;
  return list.sort((a, b) => s(b) - s(a)).filter(c => { const k = load.indexOf(Math.min(...load)); load[k] += s(c); return k === part - 1; });
}
(async () => {
  let failed = 0; const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'];
  const run = async (name, fn) => {
    const browser = await launch(args), t = Date.now(); let timer;
    try{
      const context = await browser.newContext({viewport: {width: 1300, height: 850}, hasTouch: true}), page = await context.newPage(), errors = [];
      context.setDefaultTimeout(120000);   // also for pages a check opens itself: a software renderer on a busy machine can hold a page up for a minute
      page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept()); await open(page);   // opening a project asks first
      const note = await Promise.race([fn({page, context, cdp: ENGINE === 'chromium' ? await context.newCDPSession(page) : null}), new Promise((_, no) => { timer = setTimeout(() => no(new Error('timed out' + stepsOf(page))), (ENGINE === 'firefox' ? 600000 : 420000) + SOAK*1500); })]);
      assert(!errors.length, 'page error: ' + errors[0]); console.log(`ok   ${name}  ${typeof note === 'object' ? '\n' + note.map(m => '     ' + JSON.stringify(m)).join('\n') : note || ''} (${((Date.now() - t)/1000).toFixed(1)} s)`);
    }catch(e){ failed++; console.log(`FAIL ${name}: ${e.message.split('\n')[0].slice(0, 700)}`); }
    finally{ clearTimeout(timer); await browser.close(); }
  };
  const all = Object.entries(CHECKS).filter(([n]) => ENGINE === 'chromium' || !CHROMIUM_ONLY.includes(n)).filter(([n]) => n.toLowerCase().includes(ONLY.toLowerCase())); if(SOAK) all.splice(0, list.length, ['soak', c => soak(c, SOAK)]);
  const list = parts(all);
  await Promise.all(Array.from({length: +arg('jobs') || (ENGINE === 'webkit' ? 1 : 3)}, async () => { for(let c; (c = list.shift());) await run(...c); }));
  process.exitCode = failed ? 1 : 0;
})();
