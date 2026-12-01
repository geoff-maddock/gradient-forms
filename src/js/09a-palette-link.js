/* ============================================================================
   Palette links: a layer above the bottom one can take its colours from the
   bottom layer's palette, live, either matched or turned around the colour
   wheel (complementary, triad, split complement, analogous) and optionally
   flipped light <-> dark for contrast. Hue turns go round the classic HSV
   colour wheel, keeping saturation and brightness, so yellow's complement is a
   strong blue (a turn in OKLab would keep lightness and give a pale lavender).
   The light/dark flip is perceptual (OKLab); colours it pushes out of the sRGB
   gamut lose chroma, not hue.
   The layer's own palette is kept untouched underneath and comes back when
   the link is set to Own palette.
   ========================================================================== */
const PAL_LINKS = [
  ['Own palette', null],
  ['Match layer 1', {turn:0}],
  ['Complementary (180°)', {turn:180}],
  ['Triad +120°', {turn:120}],
  ['Triad −120°', {turn:240}],
  ['Split complement +150°', {turn:150}],
  ['Split complement −150°', {turn:210}],
  ['Analogous +30°', {turn:30}],
  ['Analogous −30°', {turn:330}],
  ['Contrast: complementary, light ↔ dark', {turn:180, flip:true}],
  ['Light ↔ dark flip', {turn:0, flip:true}],
];
const PAL_TURN_DEF = ['palTurn','Extra hue turn (°)',-180,180,1,0,I];
const linkSpec = L => (PAL_LINKS[L && L.palLink | 0] || PAL_LINKS[0])[1];
const wrapTurn = d => ((d % 360) + 540) % 360 - 180;   // degrees into -180..180
// OKLab to linear sRGB without clamping, to test whether a colour is inside the gamut
function oklabToLinear([L, A, B]){
  const l = (L + .3963377774*A + .2158037573*B)**3, m = (L - .1055613458*A - .0638541728*B)**3, s = (L - .0894841775*A - 1.2914855480*B)**3;
  return [4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.7076147010*s];
}
const rgbToHsv = ([r, g, b])=>{
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if(d){ h = mx === r ? ((g - b)/d) % 6 : mx === g ? (b - r)/d + 2 : (r - g)/d + 4; h /= 6; if(h < 0) h += 1; }
  return [h, mx ? d/mx : 0, mx];
};
const hsvToRgb = ([h, s, v])=>{ const f = n=>{ const k = (n + h*6) % 6; return v - v*s*Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
// turn one colour's hue by deg round the colour wheel, then (optionally) flip its perceptual lightness
function turnColour(hex, deg, flip){
  let rgb = hex2rgb(hex);
  if(deg){ const [h, sat, v] = rgbToHsv(rgb); rgb = hsvToRgb([((h + deg/360) % 1 + 1) % 1, sat, v]); }
  if(!flip) return rgb2hex(rgb);
  const [L0, A, B] = rgbToOklab(rgb), L = 1 - L0;
  const inGamut = k => oklabToLinear([L, A*k, B*k]).every(v => v >= -1e-4 && v <= 1 + 1e-4);
  let k = 1;
  if(!inGamut(1)){ let lo = 0, hi = 1; for(let i = 0; i < 14; i++){ const mid = (lo + hi)/2; if(inGamut(mid)) lo = mid; else hi = mid; } k = lo; }
  return rgb2hex(oklabToRgb([L, A*k, B*k]));
}
// a palette as gradient stops: stop palettes as they are, cosine palettes sampled at 8 points
function paletteStops(P){
  if(P.mode === 1) return P.stops.slice(0, 8);
  return Array.from({length:8}, (_, i)=>rgb2hex(palSample(P, 0, i/8)));
}
// the palette a linked layer draws with, or null when it uses its own (cached until the source or link changes)
function linkedPal(L){
  const spec = linkSpec(L);
  if(!spec || LAYERS.length < 2 || LAYERS[0] === L) return null;
  const src = LAYERS[0].st.pal, turn = wrapTurn(spec.turn + (+L.palTurn || 0)), flip = !!spec.flip;
  const key = JSON.stringify([src, turn, flip]);
  if(L._palKey === key) return L._pal;
  let pal;
  if(turn === 0 && !flip) pal = clone(src);
  else pal = Object.assign(clone(src), {mode:1, stops:paletteStops(src).map(h => turnColour(h, turn, flip)), space: src.mode === 1 ? src.space : 1});
  Object.defineProperty(L, '_palKey', {value:key, writable:true, configurable:true});   // not enumerable: never saved
  Object.defineProperty(L, '_pal', {value:pal, writable:true, configurable:true});
  return pal;
}
// the palette a state is drawn with (its layer's linked palette, else its own)
function effectivePal(st){
  const L = LAYERS.find(l => l.st === st);
  return (L && linkedPal(L)) || st.pal;
}
// draw a layer with its linked palette swapped in for the call; the state object stays the same
// (motion looks the active layer up by identity)
function withLinkedPal(L, fn){
  const pal = linkedPal(L);
  if(!pal) return fn();
  const own = L.st.pal; L.st.pal = pal;
  try{ return fn(); } finally { L.st.pal = own; }
}
function linkLabel(L){
  const spec = linkSpec(L); if(!spec) return '';
  const extra = Math.round(+L.palTurn || 0);
  return PAL_LINKS[L.palLink | 0][0].replace(/ \(.*\)$/, '') + (extra ? ` ${extra > 0 ? '+' : '−'}${Math.abs(extra)}°` : '');
}
/* whole-stack shortcuts */
function linkAllLayers(mode){
  LAYERS.forEach((L, i)=>{
    if(i === 0) return;
    if(mode === 'own'){ L.palLink = 0; L.palTurn = 0; }
    else if(mode === 'match'){ L.palLink = 1; L.palTurn = 0; }
    else if(mode === 'spread'){ L.palLink = 1; L.palTurn = wrapTurn(i*360/LAYERS.length); }   // hues evenly round the wheel
    else if(mode === 'contrast'){ L.palLink = i % 2 ? 2 : 1; L.palTurn = 0; }                  // alternate complementary / match
  });
}
// keep what a linked layer shows as its own palette, and unlink it
function bakeLinkedPal(L){
  const pal = linkedPal(L); if(!pal) return false;
  L.st.pal = clone(pal); L.palLink = 0; L.palTurn = 0;
  return true;
}
/* panel: whole-stack shortcuts first (so they don't move), then the selected layer's link (inside the Layers section) */
function paletteLinkControls(L){
  const box = document.createElement('div'); box.className = 'palLink';
  const i = LAYERS.indexOf(L);
  const head = document.createElement('div'); head.className = 'hint'; head.style.marginTop = '8px';
  head.textContent = 'Colours across the stack (from layer 1)';
  box.appendChild(head);
  const all = document.createElement('div'); all.className = 'btns';
  all.innerHTML = `<button data-m="match" title="Every layer uses layer 1's palette">Match all</button>` +
    `<button data-m="spread" title="Turn each layer's hues evenly round the colour wheel from layer 1 (2 layers: complementary, 3: a triad)">Spread hues</button>` +
    `<button data-m="contrast" title="Alternate layers get layer 1's complementary colours; the rest match it">Contrast</button>` +
    `<button data-m="own" title="Every layer goes back to its own palette">Unlink all</button>`;
  all.querySelectorAll('button').forEach(b=>b.onclick = ()=>{ linkAllLayers(b.dataset.m); buildPanel(); saveHashSoon(); });
  box.appendChild(all);
  if(i > 0){
    const row = document.createElement('div'); row.className = 'erow';
    row.innerHTML = `<label for="lyPal">Layer ${i + 1} colours</label><select id="lyPal">${PAL_LINKS.map(([n], k)=>`<option value="${k}"${k === (L.palLink | 0) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    row.querySelector('select').onchange = e=>{ L.palLink = +e.target.value; buildPanel(); saveHashSoon(); };
    box.appendChild(row);
    if(linkSpec(L)){
      box.appendChild(sliderRow(PAL_TURN_DEF, L, ()=>{ drawStrip(); saveHashSoon(); }));
      const b = document.createElement('div'); b.className = 'btns';
      b.innerHTML = `<button id="lyBake" title="Copy these colours into this layer's own palette so you can edit them, and unlink">Keep as own palette</button>`;
      b.querySelector('button').onclick = ()=>{ bakeLinkedPal(L); buildPanel(); saveHashSoon(); };
      box.appendChild(b);
    }
  }
  const h = document.createElement('div'); h.className = 'hint';
  h.textContent = i > 0
    ? 'Linked layers follow layer 1\'s palette live: change it (or randomise it) and they all update. Hue turns go round the colour wheel and keep each colour\'s saturation. The light ↔ dark options make bright palettes dark, which a layer keying out darks will hide.'
    : 'Layer 1 is the colour source: select another layer to link it, or use the buttons above.';
  box.appendChild(h);
  return box;
}
