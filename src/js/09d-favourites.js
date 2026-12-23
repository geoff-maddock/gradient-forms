/* ============================================================================
   Preset stills and favourites (#74). Each preset button shows a small still,
   rendered once while the app is idle (18c-thumbs.js) and kept for the session;
   Overview's preset tiles fill the cache too. A preset is starred by its
   visualizer and name (so it survives reordering, and your own presets keep
   their star when overwritten); starred presets head the visualizer list.
   ========================================================================== */
const PTHUMBS = {};   // presetThumbKey -> data URL
// FNV-1a: a short, stable fingerprint of a preset's settings
function hashStr(s){ let h = 0x811c9dc5; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
// built-in presets never change, so their place is enough; your own can be overwritten, so their settings are the key
function presetThumbKey(sc, i, e){ return e && e.user ? `${sc}:u:${hashStr(JSON.stringify([e.name, e.p, e.g, e.pal, e.bg, e.txt].concat(e.drawn ? [e.drawn] : [])))}` : `${sc}:${i}`; }
const favList = () => Array.isArray(SETTINGS.pFav) ? SETTINGS.pFav : (SETTINGS.pFav = []);
function isFav(favs, sc, name){ return favs.some(f => f.sc === sc && f.n === name); }
// star or unstar; true when it is now a favourite
function toggleFav(favs, sc, name){
  const k = favs.findIndex(f => f.sc === sc && f.n === name);
  if(k >= 0){ favs.splice(k, 1); return false; }
  favs.push({sc, n: name}); return true;
}
// the favourites that still exist, in the order they were starred, matching the list search like everything else
function favEntries(favs, q){
  const out = [];
  for(const f of favs){
    if(!SCENES[f.sc] || !BANKS[f.sc] || isFx(f.sc)) continue;
    const L = bankList(f.sc), i = L.findIndex(e => e.name === f.n);
    if(i < 0 || !visMatch(q, SCENES[f.sc].name + ' ' + f.n, [])) continue;
    out.push({sc: f.sc, i, name: f.n, key: presetThumbKey(f.sc, i, L[i])});
  }
  return out;
}
