/* ============================================================================
   The song: the last ten seconds of sound as a small picture, for forms that grow
   out of what was heard (02n-songform.js). SONG_W bands of pitch across, SONG_H rows
   of time down, used as a ring: a row is written SONG_HZ times a second and the
   shader reads back from "now". Red is how loud that band was, set against how loud it
   has been lately, so a steady hum fades back and a call stands out; green is the
   whole sound's loudness, blue its pitch, and alpha the band once more with its quick
   changes smoothed out.
   Nothing playing: a made-up song that fills the loop exactly, so it repeats without a
   seam. An export draws the made-up one too, unless it bakes the audio file (16a-soundtrack.js).
   ========================================================================== */
const SONG_W = 32, SONG_H = 512, SONG_HZ = 50, SONG_COL0 = 28, SONG_COL1 = 252;   // of Spectrum's 256 columns: about 60 Hz to 14 kHz
const songNew = () => ({hits: [], px: new Uint8Array(SONG_W*SONG_H*4), floor: new Float32Array(SONG_W), top: new Float32Array(SONG_W).fill(.3), slow: new Float32Array(SONG_W*2), row: -1, dirty: true});
function songReset(R){ R.hits.length = 0; R.px.fill(0); R.floor.fill(0); R.top.fill(.3); R.slow.fill(0); R.row = -1; R.dirty = true; }
// the smoothed bands: two followers in a row, quick to rise and slower to fall
function songSmooth(slow, v, dt){
  const up = 1 - Math.exp(-dt*16), down = 1 - Math.exp(-dt*5);
  for(let b = 0; b < SONG_W; b++){ const x = slow[b] += (v[b] - slow[b])*(v[b] > slow[b] ? up : down), c = b + SONG_W; slow[c] += (x - slow[c])*(x > slow[c] ? up : down*2); }
}
// one row's green and blue from its bands (0–1), and all four bytes into the picture
function songPut(px, row, v, slow){
  let sum = 0, at = 0, best = 0;
  for(let b = 0; b < SONG_W; b++){ const w = v[b]*v[b]; sum += w; at += w*b; best = Math.max(best, v[b]); }
  const pitch = sum > 1e-4 ? at/sum/(SONG_W - 1) : .5, loud = Math.min(1, .75*best + .25*Math.sqrt(sum/4));
  for(let b = 0; b < SONG_W; b++){ const o = (row*SONG_W + b)*4; px[o] = Math.max(0, Math.min(1, v[b]))*255; px[o + 1] = loud*255; px[o + 2] = pitch*255; px[o + 3] = Math.min(1, slow[b + SONG_W]*1.25)*255; }
}
/* Hits: the moments a sound starts, as {row, band: its pitch 0–1, loud 0–1}, for forms that throw something out each time
   (02o-totem.js). A hit is a jump in loudness above the quietest moment just before it; two can't be closer than HIT_GAP seconds,
   so a trill gives a few and not twenty. It only looks back, so what has been found never changes. */
const HIT_GAP = .17, HIT_LOOK = .12, HIT_RISE = .16;
function songHit(px, hits, row, dt){
  const at = r => ((r % SONG_H) + SONG_H) % SONG_H*SONG_W*4, loud = r => px[at(r) + 1]/255, v = loud(row); let low = v;
  for(let r = row - Math.max(2, Math.round(HIT_LOOK/dt)); r < row; r++) low = Math.min(low, loud(r));
  const last = hits[hits.length - 1];
  if(v - low < HIT_RISE || (last && (row - last.row)*dt < HIT_GAP)) return;
  hits.push({row, band: px[at(row) + 2]/255, loud: Math.min(1, (v - low)*1.6)});
}
// the hits of a made-up song, which goes round: twice through, keeping the second time, so the first moments know what came before them
function songHitsRound(px, dt){
  const hits = []; for(let r = 0; r < SONG_H*2; r++) songHit(px, hits, r, dt);
  return hits.filter(h => h.row >= SONG_H).map(h => ({...h, row: h.row - SONG_H}));
}
// what the shader gets: age in seconds, pitch, loudness and a number of its own for each hit younger than `life`, newest first
const hitData = new Float32Array(HITS*4), hitAt = new Float32Array(HIT_SLOTS);
function hitPack(hits, now, dt, life, round){
  hitData.fill(0); for(let i = 0; i < HITS; i++) hitData[i*4] = -1;
  const list = hits.map(h => { let age = (now - h.row)*dt; if(round) age = ((age % (SONG_H*dt)) + SONG_H*dt) % (SONG_H*dt); return {h, age}; }).filter(o => o.age >= 0 && o.age < life).sort((a, b) => a.age - b.age);
  list.slice(0, HITS).forEach(({h, age}, i) => { const x = Math.sin((h.row + 1)*12.9898)*43758.5453; hitData.set([age, h.band, h.loud, x - Math.floor(x)], i*4); });
  return hitData;
}
// which of the hits in hitPack's list has each slot, or -1. A hit's slot comes from when it sounded, so it keeps it for life, while its
// place in the list moves down each time something new is heard. Hits closer than HIT_SLOTS*HIT_GAP seconds never share one
function hitSlots(hits, now, dt, life, round){
  hitAt.fill(-1); const span = SONG_H*dt;
  const list = hits.map(h => { let age = (now - h.row)*dt; if(round) age = ((age % span) + span) % span; return {h, age}; }).filter(o => o.age >= 0 && o.age < life).sort((a, b) => a.age - b.age).slice(0, HITS);
  for(let i = list.length - 1; i >= 0; i--) hitAt[Math.floor(list[i].h.row*dt/HIT_GAP + 1e-6) % HIT_SLOTS] = i;
  return hitAt;
}
// bands of row `row` from the spectrum's columns (spectrumColumns, 08a-audio.js); dt: the time a row stands for
function songRow(R, cols, row, dt = 1/SONG_HZ, gain = 1){
  const v = new Float32Array(SONG_W), n = (SONG_COL1 - SONG_COL0)/SONG_W;
  for(let b = 0; b < SONG_W; b++){
    let x = 0; for(let j = Math.floor(SONG_COL0 + b*n); j < SONG_COL0 + (b + 1)*n; j++) x = Math.max(x, cols[j]);
    R.floor[b] += (x*.85 - R.floor[b])*(1 - Math.exp(-dt*(x*.85 > R.floor[b] ? .8 : 4)));          // creeps up under a steady sound, drops away quickly
    R.top[b] = Math.max(x, .3, R.top[b] - dt*.05);
    v[b] = Math.min(1, gain*Math.pow(Math.max(0, Math.min(1, (x - R.floor[b] - .05)/Math.max(.18, R.top[b] - R.floor[b] - .05))), 1.5));
  }
  const at = r => ((r % SONG_H) + SONG_H) % SONG_H;
  songSmooth(R.slow, v, dt); songPut(R.px, at(row), v, R.slow); songPut(R.px, at(row + 1), v, R.slow);   // and the next one, which "now" leans on until it is heard
  if(R.hits.length && R.hits[R.hits.length - 1].row >= row) R.hits.length = 0;
  songHit(R.px, R.hits, row, dt); while(R.hits.length && row - R.hits[0].row > SONG_H) R.hits.shift();
  R.row = row; R.dirty = true;
}
/* live sound: as many rows as time has passed, from the spectrum audioStep has just read */
const SONG = songNew();
let songClock = 0;
function songStep(dt, cols, gain = 1){
  songClock += dt; const to = Math.floor(songClock*SONG_HZ);
  if(SONG.row < 0 || to - SONG.row > SONG_H) SONG.row = to - 1;
  while(SONG.row < to) songRow(SONG, cols, SONG.row + 1, 1/SONG_HZ, gain);
}

/* The made-up song: `calls` calls a loop, each a few notes with a pitch that glides. The same settings always give the same song. */
const SONG_CALLS = ['chirps', 'trill', 'warble', 'whistle', 'knocks', 'chorus'];
function madeSong(call, calls, tune, seconds){
  let s = (call + 1)*7919 + tune*104729 + calls*31; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const notes = [], add = (t, d, f, g, a, w = 1.5) => notes.push({t, d, f, g, a, w});   // start and length in seconds, pitch from f to g in bands, loudness, width
  for(let c = 0; c < calls; c++){
    const t0 = (c + .15 + .5*rnd())*seconds/calls, room = seconds/calls, kind = call < 5 ? call : Math.floor(rnd()*5), f = 9 + rnd()*17, a = .7 + .3*rnd();
    if(kind === 0) for(let i = 0, n = 1 + Math.floor(rnd()*4); i < n; i++) add(t0 + i*Math.min(.19, room/5), .09 + .05*rnd(), f + rnd()*4, f - 5 + rnd()*9, a, 1.7);
    else if(kind === 1) for(let i = 0, n = 8 + Math.floor(rnd()*10), d = Math.min(.085, room*.8/n); i < n; i++) add(t0 + i*d, d*.75, f + 3*Math.sin(i*.5), f - 3 + 3*Math.sin(i*.5), a*(.55 + .45*Math.sin(Math.PI*(i + 1)/(n + 1))), 1.4);
    else if(kind === 2) for(let i = 0, n = 5 + Math.floor(rnd()*5), g = f; i < n; i++){ const h = 6 + rnd()*20; add(t0 + i*Math.min(.14, room*.8/n), .15, g, h, a*(.7 + .3*rnd()), 1.6); g = h; }
    else if(kind === 3){ const d = Math.min(1.1, room*.7); add(t0, d, f, f + 7*(rnd() - .4), a, 1.2); add(t0 + d*.1, d*.8, f - 7, f - 5, a*.35, 1.2); }
    else for(let i = 0, n = 3 + Math.floor(rnd()*6); i < n; i++) add(t0 + i*Math.min(.12, room*.7/n)*(1 + .05*i), .05, 2 + rnd()*3, 1, a, 4.5);
  }
  const px = new Uint8Array(SONG_W*SONG_H*4), rows = Array.from({length: SONG_H}, () => new Float32Array(SONG_W)), dt = seconds/SONG_H;
  for(const o of notes) for(let r = Math.floor((o.t - .05)/dt), e = Math.ceil((o.t + o.d + .45)/dt); r <= e; r++){
    const x = r*dt - o.t, k = Math.max(0, Math.min(1, x/o.d)), env = x < 0 ? 0 : Math.min(1, x/.018)*(x < o.d ? 1 - .3*k : .7*Math.exp(-(x - o.d)*9)); if(env < .004) continue;
    const row = rows[((r % SONG_H) + SONG_H) % SONG_H], f = o.f + (o.g - o.f)*k;
    for(let b = 0; b < SONG_W; b++){ const y = (b - f)/o.w, z = (b - f - 9)/o.w; row[b] = Math.max(row[b], o.a*env*Math.max(Math.exp(-y*y), .4*Math.exp(-z*z))); }
  }
  const slow = new Float32Array(SONG_W*2); for(const v of rows) songSmooth(slow, v, dt);   // once round first, so the smoothing has no seam either
  rows.forEach((v, r) => { songSmooth(slow, v, dt); songPut(px, r, v, slow); });
  return px;
}

/* on the graphics card */
const SONG_TEX = new Map();   // key -> {tex, ring: the ring it was filled from}; the made-up songs last used, and one for sound
function songTexture(key, px, dirty){
  let o = SONG_TEX.get(key); const fresh = !o;
  if(fresh){
    o = {tex: gl.createTexture()}; gl.bindTexture(gl.TEXTURE_2D, o.tex);
    for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  } else { SONG_TEX.delete(key); gl.bindTexture(gl.TEXTURE_2D, o.tex); }
  if(fresh || dirty) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SONG_W, SONG_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, o.px = typeof px === 'function' ? px() : px);
  SONG_TEX.set(key, o);
  while(SONG_TEX.size > 8){ const [k, old] = SONG_TEX.entries().next().value; gl.deleteTexture(old.tex); SONG_TEX.delete(k); }
  return o;
}
// the song for a state at loop phase ph, on unit 5
function bindSong(loc, p, ph){
  const seconds = Math.max(.5, loopSecondsNow()), R = +p.listen > .5 ? recording ? recording.song : audioActive() ? SONG : null : null;
  let made = null; gl.activeTexture(gl.TEXTURE5);
  if(R){ songTexture('sound', R.px, true); R.dirty = false; }
  else {
    const q = ['call', 'calls', 'tune'].map(k => Math.round(+p[k])); q[0] = Math.max(0, Math.min(SONG_CALLS.length - 1, q[0]));
    made = songTexture(q.join() + ',' + seconds.toFixed(2), () => madeSong(...q, seconds));
  }
  gl.uniform1i(loc.uSong, 5); gl.activeTexture(gl.TEXTURE0);
  const now = R ? (recording ? recording.songNow : songClock)*SONG_HZ : ph*SONG_H;
  if(loc.uSongNow) gl.uniform1f(loc.uSongNow, (((now + .5)/SONG_H) % 1 + 1) % 1);
  if(loc.uSongRate) gl.uniform1f(loc.uSongRate, R ? SONG_HZ/SONG_H : 1/seconds);
  if(loc.uLoopSec) gl.uniform1f(loc.uLoopSec, seconds);
  if(loc.uHits){
    const dt = R ? 1/SONG_HZ : seconds/SONG_H, life = Math.min(+p.life || 5, R ? 9.5 : seconds*.96);
    if(made && !made.hits) made.hits = songHitsRound(made.px, dt);
    gl.uniform4fv(loc.uHits, hitPack(R ? R.hits : made.hits, now, dt, life, !R)); if(loc.uLife) gl.uniform1f(loc.uLife, life); if(loc.uHitAt) gl.uniform1fv(loc.uHitAt, hitSlots(R ? R.hits : made.hits, now, dt, life, !R));
  }
}
