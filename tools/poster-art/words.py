"""Outlines of every character the signs use, from three open fonts, into words.json. Fails if a font lacks one."""
import json, glob, re, subprocess, os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/js/02t-posters.js')
WORDS = json.loads(subprocess.check_output(['node', '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(JSON.stringify(new Function(s+';return POSTER_WORDS')()))", SRC]))
FONTS = {'ja': 'dela-gothic-one', 'ko': 'black-han-sans', 'zh': 'zcool-qingke-huangyou'}
out = {}
for lang, font in FONTS.items():
    files = [TTFont(p) for p in sorted(glob.glob(f'node_modules/@fontsource/{font}/files/*-400-normal*.woff2'))]; maps = [(t, t.getBestCmap()) for t in files]; out[lang] = {}
    for ch in sorted(set(''.join(sum(WORDS[lang], []))) - {' '}):
        t, c = next(((t, c) for t, c in maps if ord(ch) in c), (None, None))
        if not t: sys.exit(f'{font} has no {ch}')
        gs = t.getGlyphSet(); g = gs[c[ord(ch)]]; b = BoundsPen(gs); g.draw(b); k = 200/t['head'].unitsPerEm
        pen = SVGPathPen(gs, ntos=lambda v: str(round(v))); g.draw(TransformPen(pen, (k, 0, 0, -k, -g.width/2*k, (b.bounds[1] + b.bounds[3])/2*k))); out[lang][ch] = re.sub(r'\s+-', '-', pen.getCommands())
json.dump(out, open('words.json', 'w'), ensure_ascii=False)
