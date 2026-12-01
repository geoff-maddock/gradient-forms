/* ============================================================================
   State
   ========================================================================== */
const hex2rgb = h => { h=h.replace('#',''); if(h.length===3) h=h.split('').map(c=>c+c).join(''); const n=parseInt(h,16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]; };
const rgb2hex = c => '#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
const clone = o => JSON.parse(JSON.stringify(o));
// the palette as the shader's pal() computes it, on the CPU (strip preview, morphing, new stops)
function palSample(P, soft, t){
  if(P.mode===0) return [0,1,2].map(i=>Math.max(0,Math.min(1, P.a[i] + P.b[i]*Math.cos(2*Math.PI*(P.c[i]*t + P.d[i])))));
  const st = P.stops.map(hex2rgb), n = st.length;
  let x = ((t%1)+1)%1*n, i = Math.floor(x), f = x - i; const sm = f*f*(3-2*f); f = f + (sm-f)*soft;
  const a = st[i%n], b = st[(i+1)%n]; return a.map((v,k)=>v+(b[k]-v)*f);
}
let S = null;   // current state

function defaultsFor(sceneId){ const o={}; for(const p of SCENES[sceneId].params) o[p[0]]=p[5]; return o; }
function globalDefaults(){ const o={}; for(const p of GLOBAL) o[p[0]]=p[5]; return o; }
/* user presets: per visualizer, kept in this browser */
const USER_KEY = 'gradientForms.userPresets.v1', SET_KEY = 'gradientForms.settings.v1';
let USER = {};
try{ USER = JSON.parse(localStorage.getItem(USER_KEY) || '{}') || {}; }catch(e){ USER = {}; }
function saveUser(){ try{ localStorage.setItem(USER_KEY, JSON.stringify(USER)); return true; }catch(e){ return false; } }
let SETTINGS = {morph:false, morphDur:2};
try{ Object.assign(SETTINGS, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); }catch(e){}
function saveSettings(){ try{ localStorage.setItem(SET_KEY, JSON.stringify(SETTINGS)); }catch(e){} }
function bankList(scene){ return BANKS[scene].concat((USER[scene] || []).map(u=>Object.assign({}, u, {scene, user:true}))); }
function currentEntry(){ const L = bankList(S.scene); return L[Math.max(0, Math.min(L.length - 1, S.bank|0))]; }
function stateFromPreset(i){ return stateFromEntry(PRESETS[i], 0); }
function stateFromEntry(pr, bankIdx){
  const pal = Object.assign({mode:0, a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1], d:[0,.33,.67], stops:['#ff0000','#00ff00','#0000ff']}, clone(pr.pal));
  const txt = SCENES[pr.scene].text ? Object.assign({}, TEXT_DEFAULT, clone(pr.txt || {})) : undefined;
  return { bank:bankIdx, scene:pr.scene, text:txt,
    p:Object.assign(defaultsFor(pr.scene), clone(pr.p)),
    g:Object.assign(globalDefaults(), clone(pr.g)),
    pal, bg:Object.assign({mode:0,c0:'#000000',c1:'#000000',shift:0,cycles:1}, clone(pr.bg)),
    aspect:S?S.aspect:0.5625, res:S?S.res:1 };
}

