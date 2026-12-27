// Temporary: opens the page in a fresh browser again and again, and describes it when appKept is missing.
const {launch} = require('./browser.js'), http = require('http'), fs = require('fs'), path = require('path'), dist = path.join(__dirname, '../../dist/');
const T = {html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json', woff2: 'font/woff2'}, SECONDS = +process.argv.find(a => /^\d+$/.test(a)) || 400;
const look = () => { const names = ['S', 'LAYERS', 'APP_SITE', 'appPrompt', 'appKept', 'installSteps', 'BENCH', 'barMenus', 'histIdx', 'liveOn', 'keyPlayOn']; return JSON.stringify({at: Math.round(performance.now()), ready: document.readyState, url: location.href, title: document.title, html: document.documentElement.outerHTML.length, scripts: document.scripts.length, last: document.scripts[document.scripts.length - 1]?.text.length, app: !!document.getElementById('appBox'), names: names.map(n => { try{ return n + ':' + typeof (0, eval)(n) + '=' + String((0, eval)(n)).slice(0, 20); }catch(e){ return n + ' ' + e.message; } })}); };
(async () => {
  let runs = 0, bad = 0; const t0 = Date.now();
  await Promise.all([1, 2, 3].map(async () => { while(Date.now() - t0 < SECONDS*1000){
    const asked = [], site = http.createServer((q, r) => { asked.push(q.url); const f = q.url.replace(/[?].*/, '').replace('/gf/', '') || 'index.html'; try{ const b = fs.readFileSync(dist + f); r.writeHead(200, {'Content-Type': T[f.split('.').pop()] || 'x/y'}); r.end(b); }catch(e){ r.writeHead(404); r.end(); } });
    await new Promise(k => site.listen(0, 'localhost', k)); const b = await launch(['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']), log = [], t = Date.now(), L = x => log.push(`${Date.now() - t} ${x}`);
    try{
      const c = await b.newContext({viewport: {width: 1300, height: 850}, hasTouch: true}), p = await c.newPage();
      p.on('framenavigated', f => L('nav ' + f.url())); p.on('crash', () => L('crash')); p.on('pageerror', e => L('error ' + (e.stack || e.message).slice(0, 300))); p.on('console', m => /error|warn/.test(m.type()) && L('console ' + m.text().slice(0, 150)));
      await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.thumbStep = () => false; window.prewarmStep = () => {}; window.tick = () => {}; })); await p.route(/fonts\.g/, r => r.abort());
      await p.goto(`http://localhost:${site.address().port}/gf/`, {waitUntil: 'commit'}); await p.waitForFunction(() => typeof S !== 'undefined' && !!S && LAYERS.length > 0, null, {polling: 100, timeout: 60000}); L('ready');
      let miss = false;
      for(let i = 0; i < 12; i++){ const m = await p.evaluate(() => { try{ return appKept === undefined ? 'undefined' : ''; }catch(e){ return e.message; } }).catch(e => 'evaluate: ' + e.message); if(m){ L(m); L(await p.evaluate(look).catch(e => e.message)); if(miss) break; miss = true; } await new Promise(k => setTimeout(k, 200)); }
      if(miss){ bad++; console.log('MISSING ' + log.join('\n   ') + '\n   asked ' + asked.slice(0, 8)); } else if(!runs) console.log('normal ' + log.join(' | '), await p.evaluate(look));
    }catch(e){ console.log('other ' + e.message.split('\n')[0] + ' ' + log.join(' | ')); }
    runs++; await b.close(); site.closeAllConnections(); site.close();
  } }));
  console.log(`runs ${runs}, missing ${bad}`); process.exitCode = bad ? 1 : 0;
})();
