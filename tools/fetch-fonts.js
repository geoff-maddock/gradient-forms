#!/usr/bin/env node
// Refreshes src/fonts/ from the Fontsource npm packages, which repackage Google's own web font files.
//   node tools/fetch-fonts.js
// It reads the families and weights from the font link in src/index.html and writes, for each one, a WOFF2
// file per script, its licence, and an entry in src/fonts/fonts.json. Run it after adding a font to the
// link. The files are used exactly as published: cutting them further would make a modified font, which
// some of the licences only allow under another name.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), {execFileSync} = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'src/fonts');
// In every build: all the fonts the flyer looks use, then the ones starter scenes use most. Adding one means
// staying under FONT_LIMIT in tests/run.js.
const CORE = ['Anton', 'Archivo Black', 'Bangers', 'Bebas Neue', 'Bungee', 'Creepster', 'Luckiest Guy', 'Monoton', 'Orbitron', 'Playfair Display',
  'Press Start 2P', 'Rubik Mono One', 'Space Grotesk', 'Unbounded', 'Barlow Condensed', 'Pirata One', 'Syne'];

const link = /fonts\.googleapis\.com\/css2\?([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8'))[1];
const list = [...link.matchAll(/family=([^:&]+)(?::wght@(\d+))?/g)].map(m => ({name: m[1].replace(/\+/g, ' '), weight: m[2] || '400'}));
for (const f of list) f.file = f.name.toLowerCase().replace(/ /g, '-');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fonts-'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"private": true}');
execFileSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', tmp, ...list.map(f => '@fontsource/' + f.file)], {stdio: 'inherit'});

fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
const ranges = {}, families = {};
for (const {name, weight, file} of list) {
  const dir = path.join(tmp, 'node_modules/@fontsource', file), pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const uni = JSON.parse(fs.readFileSync(path.join(dir, 'unicode.json'), 'utf8')), subsets = [], own = {};
  for (const f of fs.readdirSync(path.join(dir, 'files')).sort()) {
    const m = new RegExp(`^${file}-([a-z][a-z0-9-]*)-${weight}-normal\\.woff2$`).exec(f); if (!m) continue;   // numbered files are slices of the Japanese one
    const s = m[1]; subsets.push(s); fs.copyFileSync(path.join(dir, 'files', f), path.join(OUT, `${file}-${s}.woff2`));
    if (!uni[s]) continue;   // Japanese has no range of its own: it goes first and the others take over from it
    if (!ranges[s]) ranges[s] = uni[s]; else if (ranges[s] !== uni[s]) own[s] = uni[s];
  }
  if (!subsets.includes('latin')) throw new Error(name + ': no Latin file at weight ' + weight);
  subsets.sort((a, b) => !!uni[a] - !!uni[b] || (a === 'latin') - (b === 'latin'));   // later faces win where ranges overlap
  fs.copyFileSync(path.join(dir, 'LICENSE'), path.join(OUT, file + '.LICENSE'));
  families[name] = {file, weight, license: pkg.license, version: pkg.version, ...(CORE.includes(name) ? {core: true} : {}), subsets, ...(Object.keys(own).length ? {ranges: own} : {})};
}
for (const n of CORE) if (!families[n]) throw new Error(n + ' is not in the font link');
fs.writeFileSync(path.join(OUT, 'fonts.json'), JSON.stringify({ranges, families}, null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'README'), `The page's web fonts, as published by Google Fonts and repackaged by Fontsource (npm @fontsource/*), unchanged.
Written by tools/fetch-fonts.js. fonts.json lists each family's weight, scripts, licence and version; "core" ones
go into every build (Latin only), and \`node build.js --fonts=all\` embeds everything here.
`);
fs.rmSync(tmp, {recursive: true, force: true});
console.log(`${list.length} families, ${fs.readdirSync(OUT).length} files`);
