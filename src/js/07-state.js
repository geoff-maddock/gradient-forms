/* ============================================================================
   State
   ========================================================================== */
const hex2rgb = h => { h=h.replace('#',''); if(h.length===3) h=h.split('').map(c=>c+c).join(''); const n=parseInt(h,16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
const rgb2hex = c => '#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
const clone = o => JSON.parse(JSON.stringify(o));
// the palette as the shader's pal() computes it, on the CPU (strip preview, morphing, new stops)
function palSample(P, soft, t){
  if(P.mode===0) return [0,1,2].map(i=>Math.max(0,Math.min(1, P.a[i] + P.b[i]*Math.cos(2*Math.PI*(P.c[i]*t + P.d[i])))));
  const lab = P.space === 1, st = P.stops.map(h => lab ? rgbToOklab(hex2rgb(h)) : hex2rgb(h)), n = st.length;
  let x = ((t%1)+1)%1*n, i = Math.floor(x), f = x - i; if(P.positions?.length === n){
    const u = x/n;
    i = 0;
    while(i+1 < n && u >= P.positions[i+1]) i++;
    f = (u - P.positions[i])/Math.max(.000001, (P.positions[i+1] ?? 1)-P.positions[i]);
  }
  const sm = f*f*(3-2*f); f = f + (sm-f)*soft;
  const a = st[i%n], b = st[(i+1)%n], c = a.map((v,k)=>v+(b[k]-v)*f);
  return lab ? oklabToRgb(c) : c;
}
/* OKLab: a perceptual colour space, so blends between stops keep their lightness and saturation
   (red to green passes through yellow instead of brown). Matches oklabToSrgb in the shader. */
const srgbToLinear = v => v <= .04045 ? v/12.92 : Math.pow((v + .055)/1.055, 2.4);
const linearToSrgb = v => v <= .0031308 ? 12.92*v : 1.055*Math.pow(v, 1/2.4) - .055;
function rgbToOklab(rgb){
  const [r, g, b] = rgb.map(srgbToLinear);
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  return [.2104542553*l + .7936177850*m - .0040720468*s, 1.9779984951*l - 2.4285922050*m + .4505937099*s, .0259040371*l + .7827717662*m - .8086757660*s];
}
function oklabToRgb([L, A, B]){
  const l = (L + .3963377774*A + .2158037573*B)**3, m = (L - .1055613458*A - .0638541728*B)**3, s = (L - .0894841775*A - 1.2914855480*B)**3;
  return [4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.7076147010*s]
    .map(v => linearToSrgb(Math.max(0, Math.min(1, v))));
}
let S = null;   // current state

// whether a look shows its text: always on a text visualizer; on one with textFor: [parameter, value], only at that value
function textShown(st, p = st.p){ const sc = SCENES[st.scene]; return !!sc.text && !!st.text && (!sc.textFor || Math.round(+p[sc.textFor[0]]) === sc.textFor[1]); }
function defaultsFor(sceneId){ const o={}; for(const p of SCENES[sceneId].params) o[p[0]]=p[5]; return o; }
function globalDefaults(){ const o={}; for(const p of GLOBAL) o[p[0]]=p[5]; return o; }
/* user presets: per visualizer, kept in this browser */
const USER_KEY = 'gradientForms.userPresets.v1', SET_KEY = 'gradientForms.settings.v1';
let USER = {};
try{ USER = JSON.parse(localStorage.getItem(USER_KEY) || '{}') || {}; }catch(e){ USER = {}; }
function saveUser(){ try{ localStorage.setItem(USER_KEY, JSON.stringify(USER)); return true; }catch(e){ return false; } }
let SETTINGS = {morph:false, morphDur:2};
try{ Object.assign(SETTINGS, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); }catch(e){}
// Randomise: which groups to keep, and how far to move from the preset (0.5 = the original behaviour)
SETTINGS.keep = Object.assign({form:false, colour:false, motion:true, text:true}, SETTINGS.keep);
if(!(SETTINGS.variation >= 0)) SETTINGS.variation = .5;
// how strongly sound drives everything, 1 = as heard. It replaces a 0–1 slider that only bent the band levels
if(!(SETTINGS.audioGain >= 0)) SETTINGS.audioGain = SETTINGS.audioSens >= 0 ? Math.round(Math.pow(4, 2*Math.min(1, SETTINGS.audioSens) - 1)*20)/20 : 1;
delete SETTINGS.audioSens;
// Legacy 1 means wait for a loop. The other choices are beat, bar and manual.
SETTINGS.stageQuant = [1,2,3,4].includes(+SETTINGS.stageQuant) ? +SETTINGS.stageQuant : 0;
SETTINGS.sets = cleanSets(SETTINGS.sets);   // which sets of forms and effects are listed (06c-sets.js)
if(!['fade', 'wipe', 'luma', 'iris', 'dip', 'cut'].includes(SETTINGS.xfKind)) SETTINGS.xfKind = 'fade';   // how Morph switches between visualizers
function saveSettings(){ try{ localStorage.setItem(SET_KEY, JSON.stringify(SETTINGS)); }catch(e){} }
function bankList(scene){ return BANKS[scene].concat((USER[scene] || []).map(u=>Object.assign({}, u, {scene, user:true}))); }
function currentEntry(){ const L = bankList(S.scene); return L[Math.max(0, Math.min(L.length - 1, S.bank|0))]; }
function stateFromPreset(i){ return stateFromEntry(PRESETS[i], 0); }
function stateFromEntry(pr, bankIdx){
  const pal = Object.assign({mode:0, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67], stops:['#ff0000','#00ff00','#0000ff']}, clone(pr.pal));
  const txt = SCENES[pr.scene].text ? Object.assign({}, TEXT_DEFAULT, clone(pr.txt || {})) : undefined;
  return { bank:bankIdx, scene:pr.scene, text:txt, img:SCENES[pr.scene].image ? '' : undefined,   // a cut-out's picture belongs to the look, not the preset
    p:Object.assign(defaultsFor(pr.scene), clone(pr.p)),
    g:Object.assign(globalDefaults(), clone(pr.g)),
    pal, bg:Object.assign({mode:0,c0:'#000000',c1:'#000000',shift:0,cycles:1}, clone(pr.bg)),
    drawn:SCENES[pr.scene].drawn ? cleanDrawn(pr.drawn) : undefined,   // strokes drawn on the canvas (09h1-drawn-paths.js)
    aspect:S?S.aspect:0.5625, res:S?S.res:1 };
}

