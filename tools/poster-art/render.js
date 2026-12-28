// node render.js [sheet.jpg] [names] : draws the figures in figures.js, ads.js and gonzo.js as flat inks, into raw/ at 2048 x 2560, with a contact sheet
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [,, sheet = 'sheet.jpg', only] = process.argv, b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await b.newPage();
  p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; }); await p.setContent('<body></body>'); await p.addScriptTag({path: 'studio.bundle.js'});
  for (const n of ['a', 'b', 'c']) await p.evaluate(async ([n, d]) => { await load(n, d); }, [n, fs.readFileSync(`node_modules/@v-idol/vidol-agent-sample-${n}/model.vrm`).toString('base64')]);
  for (const f of ['figures', 'ads', 'gonzo']) await p.addScriptTag({content: fs.readFileSync(path.join(__dirname, f + '.js'), 'utf8')});
  const names = (await p.evaluate(() => LIST.map(o => o.n))).filter(n => !only || only.split(',').includes(n)); fs.mkdirSync('raw', {recursive: true});
  await p.evaluate(n => { window.SHEET = document.createElement('canvas'); SHEET.width = 2560; SHEET.height = 400*Math.ceil(n/8); }, names.length);
  for (const [i, n] of names.entries()) {
    const pics = await p.evaluate(([n, i]) => {
      const o = LIST.find(q => q.n === n), make = x => (x.build ? solo : shot)({w: 2048, h: 2560, ...x}), open = make(o), out = [open.toDataURL('image/png')], c = SHEET.getContext('2d');
      c.fillStyle = '#777'; c.fillRect(i % 8*320, (i >> 3)*400, 320, 400); c.drawImage(open, i % 8*320, (i >> 3)*400, 320, 400);
      if (!o.build) out.push(make({...o, face: {...(o.face || {}), blink: 1}}).toDataURL('image/png')); return out;
    }, [n, i]);
    pics.forEach((u, s) => fs.writeFileSync(`raw/${n}${s ? '_shut' : ''}.png`, Buffer.from(u.split(',')[1], 'base64')));
  }
  fs.writeFileSync(sheet, Buffer.from((await p.evaluate(() => SHEET.toDataURL('image/jpeg', .92))).split(',')[1], 'base64')); await b.close();
})();
