#!/usr/bin/env node
// Builds dist/index.html, a single self-contained page, from src/.
//   node build.js          build once
//   node build.js --watch  rebuild whenever a file in src/ changes
//   node build.js --fonts=all   build dist/offline.html, the same page with every font inside it
//   node build.js --single      build dist/single.html, the usual page with the poster art inside it, to pass on as one file
//   node build.js --out=FILE    write the page somewhere else
// src/index.html is the page shell: @@CSS@@ becomes src/styles.css and @@JS@@ becomes
// every file in src/js/ in name order. A line `/* @inline lib/x.js */` inside a part is
// replaced by the block between the START / END marker comments in src/lib/x.js.
// @@VENDOR@@ becomes one inert <script type="application/octet-stream"> per src/vendor/*.js: the
// library deflate-compressed and base64-encoded, with its licence in a comment; the page unpacks
// it only when it's needed (see loadVendor in src/js/16-export.js).
// @@FONTS@@ becomes @font-face rules holding the fonts themselves (src/fonts/), after their licences:
// the Latin letters of the core families, or with --fonts=all every script of every family. They come
// after the Google Fonts link, so they win where both have a letter and the link supplies the rest.
// The plain build leaves the poster art (src/js/02t1-poster-art.js, 2.3 MB that two forms need) out of the page and writes it beside it as
// poster-art.js, which the page asks for when one of those forms is drawn; @@ART@@ becomes its address, or nothing if the art is inside.
// The plain build also writes what the live site needs to be installed and to work offline (src/app/): the manifest,
// the icons, every font with a list of them (fonts.css), and sw.js with a fingerprint of each file.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const arg = k => { const a = process.argv.find(a => a.startsWith('--' + k + '=')); return a && a.slice(k.length + 3); };
const ALL_FONTS = arg('fonts') === 'all';
if (arg('fonts') && !['all', 'core'].includes(arg('fonts'))) { console.error('--fonts takes "all" or "core"'); process.exit(2); }
const SINGLE = ALL_FONTS || process.argv.includes('--single'), ART = '02t1-poster-art.js';
const SRC = path.join(__dirname, 'src'), OUT = arg('out') ? path.resolve(arg('out')) : path.join(__dirname, 'dist', ALL_FONTS ? 'offline.html' : SINGLE ? 'single.html' : 'index.html');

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
function fontBlock() {
  const dir = path.join(SRC, 'fonts'), {ranges, families} = JSON.parse(fs.readFileSync(path.join(dir, 'fonts.json'), 'utf8'));
  const used = Object.entries(families).filter(([, f]) => ALL_FONTS || f.core), licences = new Map();
  const css = used.map(([name, f]) => {
    // the licence texts are long and mostly the same: each once, under the copyright lines it covers
    const text = fs.readFileSync(path.join(dir, f.file + '.LICENSE'), 'utf8').trim(), cut = text.indexOf('\n\n');
    const own = /^\s*Apache License/.test(text) ? '' : text.slice(0, cut), body = own ? text.slice(cut).trim() : text;
    licences.set(body, [...(licences.get(body) || []), own ? `${name}: ${own}` : name]);
    return f.subsets.filter(s => ALL_FONTS || s === 'latin').map(s => {
      const range = (f.ranges || {})[s] || ranges[s], data = fs.readFileSync(path.join(dir, `${f.file}-${s}.woff2`)).toString('base64');
      return `@font-face{font-family:"${name}";font-weight:${f.weight};src:url(data:font/woff2;base64,${data}) format("woff2")${range ? `;unicode-range:${range}` : ''}}\n`;
    }).join('');
  }).join('');
  const notices = [...licences].map(([body, names]) => `${names.join('\n')}\n\n${body}`).join('\n\n').replace(/--/g, '- -');
  return {names: used.map(([name]) => name), html: `<!-- fonts: bundled for offline use.\n${notices}\n-->\n<style id="fonts">\n${css}</style>\n`};
}
const hash = data => crypto.createHash('sha256').update(data).digest('hex').slice(0, 12);
function siteFiles(dir, pages, art) {
  const app = path.join(SRC, 'app'), fonts = path.join(SRC, 'fonts'), {ranges, families} = JSON.parse(fs.readFileSync(path.join(fonts, 'fonts.json'), 'utf8'));
  const files = {};
  const put = (name, data) => { fs.mkdirSync(path.dirname(path.join(dir, name)), {recursive: true}); fs.writeFileSync(path.join(dir, name), data); files[name] = hash(data); };
  for (const [name, text] of Object.entries(pages)) files[name] = hash(text);
  for (const f of fs.readdirSync(app).filter(f => /\.(png|webmanifest)$/.test(f)).sort()) put(f, fs.readFileSync(path.join(app, f)));
  put('poster-art.js', art);
  let css = '';
  for (const [name, f] of Object.entries(families)) {
    fs.mkdirSync(path.join(dir, 'fonts'), {recursive: true});
    fs.copyFileSync(path.join(fonts, f.file + '.LICENSE'), path.join(dir, 'fonts', f.file + '.LICENSE'));   // beside the fonts it covers
    for (const s of f.subsets) {
      const file = `fonts/${f.file}-${s}.woff2`, range = (f.ranges || {})[s] || ranges[s]; put(file, fs.readFileSync(path.join(SRC, file)));
      css += `@font-face{font-family:"${name}";font-weight:${f.weight};font-display:swap;src:url(${file}?v=${files[file]}) format("woff2")${range ? `;unicode-range:${range}` : ''}}\n`;
    }
  }
  put('fonts.css', css);
  fs.writeFileSync(path.join(dir, 'sw.js'), fs.readFileSync(path.join(app, 'sw.js'), 'utf8').replace("'@@FILES@@'", () => JSON.stringify(files)));
}
function build() {
  const t0 = Date.now();
  const tpl = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const portraits = fs.readFileSync(path.join(SRC, 'characters.jpg')).toString('base64');
  const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8').replace('@@PORTRAITS@@', portraits);
  const parts = fs.readdirSync(path.join(SRC, 'js')).filter(f => f.endsWith('.js') && (SINGLE || f !== ART)).sort(), art = fs.readFileSync(path.join(SRC, 'js', ART), 'utf8');
  const js = parts.map(f => {
    const text = fs.readFileSync(path.join(SRC, 'js', f), 'utf8');
    if (!text.endsWith('\n')) throw new Error(`src/js/${f} must end with a newline`);
    return text.replace(/^\/\* @inline (\S+) \*\/\n/gm, (_, lib) => inlineLib(lib));
  }).join('');
  for (const k of ['@@CSS@@\n', '@@JS@@\n', '@@VENDOR@@\n', '@@FONTS@@\n']) if (!tpl.includes(k)) throw new Error(`src/index.html is missing ${k.trim()}`);
  // Share the exact keyboard map and lessons with the standalone manual.
  const data = [...js.matchAll(/^\/\/ @reference-start\n([\s\S]*?)^\/\/ @reference-end/gm)].map(m=>m[1]);
  if(data.length!==2) throw new Error('Missing help data');
  const manual = fs.readFileSync(path.join(SRC,'help.html'),'utf8').replace('@@HELP_DATA@@',()=>data.join('\n'));
  // the benchmark run that ships with the page, if there is one (Studio tools → Benchmark → Save results)
  const benchFile = path.join(SRC, 'benchmark.json'), bench = fs.existsSync(benchFile) ? JSON.stringify(JSON.parse(fs.readFileSync(benchFile, 'utf8'))).replace(/</g, '\\u003c') : 'null';
  const fonts = fontBlock();
  const page = ALL_FONTS ? tpl.replace(/^<link [^\n]*(fonts\.googleapis\.com|manifest\.webmanifest)[^\n]*\n/gm, '') : tpl;   // nothing left to fetch
  const html = page.replace('@@FONTS@@\n', () => fonts.html).replace('@@CSS@@\n', () => css).replace('@@VENDOR@@\n', () => vendorBlocks()).replace('@@JS@@\n', () => js.replace("'@@ART@@'", () => SINGLE ? "''" : `'poster-art.js?v=${hash(art)}'`).replace('@@HELP_PAGE@@',Buffer.from(manual).toString('base64')).replace("'@@BENCH@@'", () => bench).replace("'@@FONT_NAMES@@'", () => JSON.stringify(fonts.names)));
  fs.mkdirSync(path.dirname(OUT), {recursive: true});
  fs.writeFileSync(OUT, html);
  fs.writeFileSync(path.join(path.dirname(OUT),'help.html'),manual);
  if (!SINGLE) siteFiles(path.dirname(OUT), {'index.html': html, 'help.html': manual}, art);
  console.log(`built ${path.relative(process.cwd(), OUT)}: ${parts.length} parts, ${(html.length / 1024).toFixed(0)} KB (fonts ${(fonts.html.length / 1024).toFixed(0)} KB), ${Date.now() - t0} ms`);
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
