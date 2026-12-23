/* ============================================================================
   Fonts: some are inside the page (@font-face rules the build writes from
   src/fonts/), the rest load from Google Fonts. This loads what a piece of text
   needs, finds the letters a font can't draw, and says so in the Text panel, in
   the export dialog and before a PNG.
   ========================================================================== */
const EMBEDDED_FONTS = '@@FONT_NAMES@@';
// the closest font that is always inside the page, for each one that may not be
const FONT_NEAR = {
  'Manrope': 'Space Grotesk', 'Outfit': 'Space Grotesk', 'Plus Jakarta Sans': 'Space Grotesk', 'Bricolage Grotesque': 'Space Grotesk',
  'Oswald': 'Bebas Neue', 'Big Shoulders Display': 'Barlow Condensed', 'Fjalla One': 'Barlow Condensed', 'Staatliches': 'Bebas Neue',
  'Audiowide': 'Orbitron', 'Michroma': 'Orbitron', 'Oxanium': 'Orbitron', 'Chakra Petch': 'Orbitron', 'Syncopate': 'Unbounded',
  'Space Mono': 'Space Grotesk', 'IBM Plex Mono': 'Space Grotesk', 'Major Mono Display': 'Space Grotesk', 'Silkscreen': 'Press Start 2P', 'VT323': 'Press Start 2P',
  'Bodoni Moda': 'Playfair Display', 'Fraunces': 'Playfair Display', 'DM Serif Display': 'Playfair Display', 'Abril Fatface': 'Playfair Display', 'Cinzel': 'Playfair Display',
  'Black Ops One': 'Archivo Black', 'Rubik Glitch': 'Rubik Mono One', 'Rubik Wet Paint': 'Rubik Mono One', 'Bungee Shade': 'Bungee', 'Dela Gothic One': 'Archivo Black',
  'Pacifico': 'Luckiest Guy', 'Permanent Marker': 'Bangers', 'UnifrakturCook': 'Pirata One', 'Arial Black': 'Archivo Black',
};
const FONT_WAIT_MS = 8000;   // how long an export waits for fonts before it says they're missing
const textFont = t => TEXT_FONTS.includes(t.font) ? t.font : 'Anton';

/* a font is split into files by script, so what has to load depends on the letters. Each request is made once
   and settles whether or not the files arrive. */
const fontLoads = new Map(), fontsSettled = new Set();   // font and letters -> promise; the ones that are done
const lettersOf = str => [...new Set(String(str || ' '))].sort().join('');
const fontSpec = fam => `${FONT_WEIGHT[fam] || '400'} 40px "${fam}"`;
// a family inside the page: its own Latin file (the last of the family's rules) and the letters that aren't in it.
// document.fonts.load() would fetch Google's copy of the same letters as well.
const ownFaces = new Map();
function ownFace(fam){
  if(!EMBEDDED_FONTS.includes(fam) || !document.fonts?.load) return null;
  if(!ownFaces.has(fam)){
    const face = [...document.fonts].filter(f => f.family.replace(/["']/g, '') === fam).pop();
    const ranges = face ? face.unicodeRange.split(',').map(r => r.trim().slice(2).split('-').map(h => parseInt(h, 16))) : [];
    ownFaces.set(fam, face ? {face, rest: letters => [...letters].filter(ch => { const c = ch.codePointAt(0); return !ranges.some(([from, to = from]) => c >= from && c <= to); }).join('')} : null);
  }
  return ownFaces.get(fam);
}
// nothing more is on its way for this text (its files are here, or won't come)
function fontReady(fam, str){
  const letters = lettersOf(str); if(!document.fonts?.check || fontsSettled.has(fam + '\u0001' + letters)) return true;
  const own = ownFace(fam), rest = own ? own.rest(letters) : letters;
  return (!own || own.face.status === 'loaded') && (!rest || document.fonts.check(fontSpec(fam), rest));
}
function loadFont(fam, str){
  const letters = lettersOf(str), key = fam + '\u0001' + letters;
  if(!fontLoads.has(key)){
    const own = ownFace(fam), rest = own ? own.rest(letters) : letters;
    fontLoads.set(key, !document.fonts?.load ? Promise.resolve() : Promise.all([own && own.face.load().catch(()=>{}),
      rest && document.fonts.load(fontSpec(fam), rest).catch(()=>document.fonts.ready)]).then(()=>{ fontsSettled.add(key); }));   // one file failing doesn't stop the others
  }
  return fontLoads.get(key);
}
const inkOf = str => [...lettersOf(str)].filter(ch => !/[\p{Z}\p{C}\p{M}]/u.test(ch));   // the letters that leave a mark
// the letters of a text that a font doesn't draw, now: they measure the same with the font as without it, over two
// unlike fallbacks. (document.fonts.check() can't tell: it is true for a font it has never heard of.)
let gapCtx = null;
function fontGaps(fam, str){
  const cx = gapCtx ||= document.createElement('canvas').getContext('2d'), size = `${FONT_WEIGHT[fam] || '400'} 100px `;
  const shape = (font, ch)=>{ cx.font = size + font; const m = cx.measureText(ch); return [m.width, m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].join(); };
  return inkOf(str).filter(ch => ['serif', 'monospace'].every(f => shape(`"${fam}", ${f}`, ch) === shape(f, ch)));
}
const within = (ms, p) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
// load what a set of texts needs (font -> letters) and list what's missing: [{fam, letters, all, late, near}]
async function checkFonts(needs, ms){
  const late = new Set(needs.keys());
  await within(ms, Promise.all([...needs].map(([fam, str]) => loadFont(fam, str).then(()=>late.delete(fam)))));
  const gaps = [];
  for(const [fam, str] of needs){
    const letters = fontGaps(fam, str); if(!letters.length) continue;
    let near = FONT_NEAR[fam];
    if(near){ await within(1000, loadFont(near, str)); if(fontGaps(near, str).length) near = ''; }
    gaps.push({fam, letters, near: near || '', late: late.has(fam), all: letters.length === inkOf(str).length});
  }
  return gaps;
}

const gapKey = gaps => JSON.stringify(gaps.map(g => [g.fam, g.letters]));
// did the Google Fonts list arrive? (offline, the page knows only its own fonts)
const webFonts = () => !!document.fonts && [...document.fonts].some(f => !EMBEDDED_FONTS.includes(f.family.replace(/["']/g, '')));
const offlineFonts = () => !document.fonts || webFonts() ? [] : TEXT_FONTS.filter(f => f !== 'Arial Black' && !EMBEDDED_FONTS.includes(f));
function gapText(g){
  if(g.late) return `${g.fam} is still loading, so a system font stands in for it.`;
  if(g.fam === 'Arial Black' && g.all) return 'Arial Black isn’t installed on this device, so another system font stands in for it.';
  if(g.all) return `${g.fam} couldn’t be loaded, so a system font stands in for it. Connect to the internet and reload the page to get it.`;
  const list = g.letters.slice(0, 8).join(' ') + (g.letters.length > 8 ? ' …' : ''), more = EMBEDDED_FONTS.length < TEXT_FONTS.length - 1 && !webFonts();
  return `${g.fam} has no ${list}${more ? ' without a connection' : ''}, so a system font fills in.`;
}
const gapHtml = (g, swap) => `<div>${esc(gapText(g))}${swap && g.near ? ` <button data-from="${esc(g.fam)}" data-to="${esc(g.near)}">Use ${esc(g.near)}</button>` : ''}</div>`;

/* the note under the type sample */
let fontNoteAt = 0;
async function fontNote(el, fam, str, use){
  const at = ++fontNoteAt, [gap] = await checkFonts(new Map([[fam, str]]), 3000);
  if(at !== fontNoteAt) return;
  el.hidden = !gap; el.innerHTML = gap ? gapHtml(gap, true) : '';
  const b = el.querySelector('button'); if(b) b.onclick = ()=>use(gap.near);
  if(gap?.late) loadFont(fam, str).then(()=>{ if(at === fontNoteAt) fontNote(el, fam, str, use); });
}

/* what an export (or a PNG: no plan) is about to draw. A part of a timeline counts the clips in it, a part of a
   sequence its steps and the one the first comes in from. */
function planLooks(plan){
  if(plan?.timeline) return TL.clips.filter(c => !plan.part || (c.start < plan.part.to && c.end > plan.part.from));
  if(plan?.sequence) return SEQ.steps.slice(Math.max(0, plan.from - 1), plan.to + 1);
  return null;
}
function fontNeeds(plan){
  const looks = planLooks(plan), layers = looks ? looks.flatMap(c => c.look.layers) : layered() ? LAYERS : [{st: S}], needs = new Map();
  const add = (fam, str) => needs.set(fam, (needs.get(fam) || '') + str);
  for(const l of layers){
    const t = l.st.text; if(!SCENES[l.st.scene]?.text || (SCENES[l.st.scene].textFor && !textShown(l.st)) || (l.on === false && !l.matteId) || (t && +t.useImage && t.image)) continue;
    add(textFont(t || TEXT_DEFAULT), String((t || TEXT_DEFAULT).str || ''));
  }
  const swap = new Set(needs.keys());   // the flyer's layouts choose their own fonts, so those can't be swapped
  if(flyerActive()) for(const [fam, str] of flyerLetters(S.aspect)){   // their dots and stars often come from a system font by design
    const words = str.replace(/[^\p{L}\p{N}\p{Sc}]/gu, ''); if(words) add(fam, words);
  }
  return {needs, swap};
}
// change a font everywhere in what is about to be exported
function swapFont(from, to, plan){
  const swap = layers => { for(const l of layers) if(l.st.text && textFont(l.st.text) === from) l.st.text.font = to; };
  const looks = planLooks(plan);
  if(looks) for(const c of looks){ c.look = clone(c.look); swap(c.look.layers); }   // a new look object: the old one's layers may be kept ready to draw
  if(!looks || tlPlay || seqPlay){ cancelMorph(); swap(LAYERS); saveHash(); }
  if(plan?.timeline){ saveTl(); tlRender(); } else if(plan?.sequence) saveSeq();
  buildPanel(); requestDraw();
}
// families an export goes without. The type is set afresh when it starts and again when it ends
function holdFonts(fams){
  const all = new Set([...FONTS_OUT, ...fams]); FONTS_OUT = new Set(fams);
  for(const f of all) dropText(f);
  if(all.size) flyerGen++;
}
let fontsTold = '[]';   // the gaps the person has been shown: an export or a PNG with others stops and shows them first
