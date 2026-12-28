"""art.json and words.json into src/js/02t1-poster-art.js"""
import json,os
A=json.load(open('art.json'));W=json.load(open('words.json'))
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/js/02t1-poster-art.js')
o=["/* Made by tools/poster-art, which says how. Do not edit by hand.",
"   POSTER_ART: flat pictures on a 1024 x 1280 sheet, y down. d: a path for each ink (letters in 02t-posters.js), painted in order;",
"   s: what to paint over them when the eyes are shut. The people are VRoid Project's AvatarSample_A, B and C (pixiv), whose licence",
"   lets anyone use, change, sell and pass them on without credit, in helmets, visors and armour made for this app.",
"   POSTER_GLYPHS: characters on an em of 200, centred. Outlines from three fonts under the SIL Open Font License 1.1 (https://openfontlicense.org, and tools/poster-art/FONTS.LICENSE):",
"   Dela Gothic One, Copyright 2020 The Dela Gothic Project Authors; Black Han Sans, Copyright 2015 The Black Han Sans Project Authors;",
"   ZCOOL QingKe HuangYou, Copyright 2018 The ZCOOL QingKe HuangYou Project Authors. */","const POSTER_ART = {"]
for n,v in A.items():o.append(f"{n}:"+json.dumps(v,separators=(',',':'))+",")
o+=["};","const POSTER_GLYPHS = {"]+[f"{l}:"+json.dumps(g,ensure_ascii=False,separators=(',',':'))+"," for l,g in W.items()]+["};",""]
open(OUT,'w').write('\n'.join(o))
