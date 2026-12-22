#!/usr/bin/env node
// Builds dist/index.html, a single self-contained page, from src/.
//   node build.js          build once
//   node build.js --watch  rebuild whenever a file in src/ changes
// src/index.html is the page shell: @@CSS@@ becomes src/styles.css and @@JS@@ becomes
// every file in src/js/ in name order. A line `/* @inline lib/x.js */` inside a part is
// replaced by the block between the START / END marker comments in src/lib/x.js.
// @@VENDOR@@ becomes one inert <script type="application/octet-stream"> per src/vendor/*.js: the
// library deflate-compressed and base64-encoded, with its licence in a comment; the page unpacks
// it only when it's needed (see loadVendor in src/js/16-export.js).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SRC = path.join(__dirname, 'src'), OUT = path.join(__dirname, 'dist', 'index.html');

function inlineLib(file) {
  const text = fs.readFileSync(path.join(SRC, file), 'utf8');
  const m = /^\/\* ([A-Z-]+)-START \*\/$/m.exec(text);
  if (!m) throw new Error(`${file}: no START marker`);
  const end = `/* ${m[1]}-END */\n`, e = text.indexOf(end, m.index);
  if (e < 0) throw new Error(`${file}: no ${m[1]}-END marker`);
  return text.slice(m.index, e + end.length);
}
function vendorBlocks() {
  const dir = path.join(SRC, 'vendor');
  if (!fs.existsSync(dir)) return '';
  return fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => {
    const name = f.slice(0, -3), code = fs.readFileSync(path.join(dir, f));
    const licFile = path.join(dir, name + '.LICENSE'), lic = fs.existsSync(licFile) ? fs.readFileSync(licFile, 'utf8').replace(/--/g, '- -') : '';
    const data = zlib.deflateRawSync(code, {level: 9}).toString('base64');
    return `<!-- ${name}: bundled for offline export.\n${lic.trim()}\n-->\n<script type="application/octet-stream" id="vendor-${name}">${data}</script>\n`;
  }).join('');
}
function build() {
  const t0 = Date.now();
  const tpl = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const portraits = fs.readFileSync(path.join(SRC, 'characters.jpg')).toString('base64');
  const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8').replace('@@PORTRAITS@@', portraits);
  const parts = fs.readdirSync(path.join(SRC, 'js')).filter(f => f.endsWith('.js')).sort();
  const js = parts.map(f => {
    const text = fs.readFileSync(path.join(SRC, 'js', f), 'utf8');
    if (!text.endsWith('\n')) throw new Error(`src/js/${f} must end with a newline`);
    return text.replace(/^\/\* @inline (\S+) \*\/\n/gm, (_, lib) => inlineLib(lib));
  }).join('');
  for (const k of ['@@CSS@@\n', '@@JS@@\n', '@@VENDOR@@\n']) if (!tpl.includes(k)) throw new Error(`src/index.html is missing ${k.trim()}`);
  // Share the exact keyboard map and lessons with the standalone manual.
  const data = [...js.matchAll(/^\/\/ @reference-start\n([\s\S]*?)^\/\/ @reference-end/gm)].map(m=>m[1]);
  if(data.length!==2) throw new Error('Missing help data');
  const manual = fs.readFileSync(path.join(SRC,'help.html'),'utf8').replace('@@HELP_DATA@@',()=>data.join('\n'));
  // the benchmark run that ships with the page, if there is one (Studio tools → Benchmark → Save results)
  const benchFile = path.join(SRC, 'benchmark.json'), bench = fs.existsSync(benchFile) ? JSON.stringify(JSON.parse(fs.readFileSync(benchFile, 'utf8'))).replace(/</g, '\\u003c') : 'null';
  const html = tpl.replace('@@CSS@@\n', () => css).replace('@@VENDOR@@\n', () => vendorBlocks()).replace('@@JS@@\n', () => js.replace('@@HELP_PAGE@@',Buffer.from(manual).toString('base64')).replace("'@@BENCH@@'", () => bench));
  fs.mkdirSync(path.dirname(OUT), {recursive: true});
  fs.writeFileSync(OUT, html);
  fs.writeFileSync(path.join(path.dirname(OUT),'help.html'),manual);
  console.log(`built dist/index.html: ${parts.length} parts, ${(html.length / 1024).toFixed(0)} KB, ${Date.now() - t0} ms`);
}

build();
if (process.argv.includes('--watch')) {
  let timer = null;
  fs.watch(SRC, {recursive: true}, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { try { build(); } catch (e) { console.error('build failed:', e.message); } }, 80);
  });
  console.log('watching src/ …');
}
