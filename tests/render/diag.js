const path = require('path'), {launch} = require('./browser.js');
(async () => { for(const id of process.argv.slice(2).filter(a => !a.startsWith('--'))){
  const b = await launch(), p = await b.newPage(); p.setDefaultTimeout(0); await p.route(/^https?:/, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../../dist/index.html')); await p.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0);
  console.log('GL', await p.evaluate(() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return [gl.getParameter(gl.RENDERER), e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL), !!gl.getExtension('KHR_parallel_shader_compile')].join(' | '); }));
  await p.evaluate(id => { window.thumbStep = () => false; window.prewarmStep = () => {}; setPlaying(false); resize = () => {}; canvas.width = canvas.height = 16; window.id = id; }, id);
  const step = async (name, f, a) => { const t = Date.now(); const r = await p.evaluate(f, a); console.log('TIME', id, name, ((Date.now() - t)/1000).toFixed(2), r ?? ''); };
  await step('compile+link', () => { const src = buildSource(id); const {pr} = beginProgram(VS, src); const ok = gl.getProgramParameter(pr, gl.LINK_STATUS); return ok; });
  await step('layer set', async () => { setLayers([layerFromDef({vis: id, preset: 0, blend: 0, key: 0})], 0); setPlaying(false); await waitForPrograms([id]); });
  for(const n of [16, 16, 64, 64, 240, 240]) await step('draw ' + n, n => { canvas.width = canvas.height = n; draw(.3, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, n);
  await b.close();
} })();
