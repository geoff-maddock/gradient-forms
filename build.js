#!/usr/bin/env node
// Builds dist/index.html, a single self-contained page, from src/.
//   node build.js          build once
//   node build.js --watch  rebuild whenever a file in src/ changes
// src/index.html is the page shell: @@CSS@@ becomes src/styles.css and @@JS@@ becomes
// every file in src/js/ in name order. A line `/* @inline lib/x.js */` inside a part is
// replaced by the block between the START / END marker comments in src/lib/x.js.
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src'), OUT = path.join(__dirname, 'dist', 'index.html');

function inlineLib(file) {
  const text = fs.readFileSync(path.join(SRC, file), 'utf8');
  const m = /^\/\* ([A-Z-]+)-START \*\/$/m.exec(text);
  if (!m) throw new Error(`${file}: no START marker`);
  const end = `/* ${m[1]}-END */\n`, e = text.indexOf(end, m.index);
  if (e < 0) throw new Error(`${file}: no ${m[1]}-END marker`);
  return text.slice(m.index, e + end.length);
}
function build() {
  const t0 = Date.now();
  const tpl = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');
  const parts = fs.readdirSync(path.join(SRC, 'js')).filter(f => f.endsWith('.js')).sort();
  const js = parts.map(f => {
    const text = fs.readFileSync(path.join(SRC, 'js', f), 'utf8');
    if (!text.endsWith('\n')) throw new Error(`src/js/${f} must end with a newline`);
    return text.replace(/^\/\* @inline (\S+) \*\/\n/gm, (_, lib) => inlineLib(lib));
  }).join('');
  for (const k of ['@@CSS@@\n', '@@JS@@\n']) if (!tpl.includes(k)) throw new Error(`src/index.html is missing ${k.trim()}`);
  const html = tpl.replace('@@CSS@@\n', () => css).replace('@@JS@@\n', () => js);
  fs.mkdirSync(path.dirname(OUT), {recursive: true});
  fs.writeFileSync(OUT, html);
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
