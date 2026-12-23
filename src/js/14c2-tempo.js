/* ============================================================================
   Tempo (#307): one beat clock for Stage cues and, by choice, the loop. The
   tempo is typed, tapped (P) or taken from a MIDI clock. Beats are counted from
   stageOrigin (14c-stage.js); beat 0 is a downbeat and a bar is four beats.
   A tempo change keeps the count where it is, so a waiting cue stays on its beat.
   ========================================================================== */
const TEMPO_MIN = 30, TEMPO_MAX = 300, TAP_PAUSE = 2000, CLOCK_PPQ = 24, CLOCK_GAP = 500;
const TEMPO = {bpm: 120, source: 'typed', taps: [], note: '', noteEnds: 0};   // source: 'typed' | 'tap' | 'midi'
const tempoOk = bpm => bpm >= TEMPO_MIN && bpm <= TEMPO_MAX;
const tempoText = bpm => String(+bpm.toFixed(1));

const tempoSay = (text, t) => { TEMPO.note = text; TEMPO.noteEnds = t + TAP_PAUSE; };

// least-squares line through [[beat, ms], …]: ms per beat, and the time of beat 0
function lineFit(pts){
  const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0)/n, my = pts.reduce((a, p) => a + p[1], 0)/n;
  const sxx = pts.reduce((a, p) => a + (p[0] - mx)**2, 0), per = pts.reduce((a, p) => a + (p[0] - mx)*(p[1] - my), 0)/sxx;
  return {per, at0: my - mx*per};
}
/* Tap tempo. A missed tap counts as a longer gap, a bounce is dropped, and a tap far off the beat is left out. */
function tapFit(times){
  if(times.length < 3) return null;
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b), med = gaps[gaps.length >> 1];
  let k = 0, last = times[0];
  const pts = [[0, last]];
  for(const t of times.slice(1)){ const d = Math.round((t - last)/med); if(d < 1) continue; k += d; last = t; pts.push([k, t]); }
  if(pts.length < 3) return null;
  let f = lineFit(pts);
  const near = pts.filter(p => Math.abs(p[1] - f.at0 - p[0]*f.per) < .2*f.per);
  if(near.length >= 3 && near.length < pts.length) f = lineFit(near);
  const bpm = 60000/f.per;
  return tempoOk(bpm) ? {bpm, at: f.at0 + k*f.per} : null;   // at: when the last beat tapped should have been
}

/* MIDI clock: 24 ticks a beat. The first beat is fitted with a line; after that each tick pulls the
   estimate a little (a second-order loop), so jitter averages out and a pitch change is followed. */
const newClock = () => ({n: 0, last: 0, t: 0, per: 0, at: [], off: 0, locked: false});   // t: the smoothed time of tick n, per: ms per tick
function clockFit(c, k){
  const f = lineFit(c.at.slice(-k).map((t, i) => [i, t]));
  c.per = f.per; c.t = f.at0 + (k - 1)*f.per; c.off = 0;
}
// take one tick at time t; true on the tick that locks on (again)
function clockTick(c, t){
  if(c.last && t - c.last > CLOCK_GAP){ c.locked = false; c.at.length = 0; }
  c.last = t; c.n++; c.at.push(t); if(c.at.length > CLOCK_PPQ) c.at.shift();
  if(!c.locked){
    if(c.at.length < CLOCK_PPQ) return false;
    clockFit(c, CLOCK_PPQ); c.locked = true; return true;
  }
  const due = c.t + c.per, err = t - due;
  c.off = Math.abs(err) > 2*c.per ? c.off + 1 : 0;
  if(c.off >= 8){ clockFit(c, 8); return false; }   // a new tempo, not a late message
  const e = Math.max(-c.per, Math.min(c.per, err));
  c.t = due + .05*e; c.per += .0013*e;
  return false;
}

/* the beat clock */
const tempoBeats = t => (t - stageOrigin)*TEMPO.bpm/60000;
// from time t, beat number `beat` plays at `bpm`
function tempoAnchor(bpm, beat, t){ TEMPO.bpm = bpm; stageOrigin = t - beat*60000/bpm; stageRetime(); }
function tempoSet(bpm, source, t = performance.now()){
  if(!tempoOk(bpm)) return false;
  tempoAnchor(bpm, tempoBeats(t), t); TEMPO.source = source; TEMPO.note = '';
  if(source !== 'tap') TEMPO.taps.length = 0;
  tempoFollowed(true);
  return true;
}
function tempoTap(t = performance.now()){
  if(tempoArriving(t)){ tempoSay('The MIDI clock sets the tempo', t); return; }
  const taps = TEMPO.taps, gap = t - taps[taps.length - 1];
  if(gap < 150) return;   // a bounce
  if(gap > TAP_PAUSE) taps.length = 0;
  taps.push(t); if(taps.length > 9) taps.shift();
  const f = tapFit(taps);
  if(!f){ tempoSay(taps.length < 3 ? `Tap ${3 - taps.length} more` : `Tap between ${TEMPO_MIN} and ${TEMPO_MAX} BPM`, t); return; }
  tempoSet(f.bpm, 'tap', f.at);
  tempoAnchor(f.bpm, Math.round(tempoBeats(f.at)), f.at);   // the beat falls on the taps; the bar count carries on
}
// "this is beat one": the tempo stays as it is
function tempoDownbeat(t = performance.now()){
  if(tempoArriving(t)){
    const k = Math.round((t - CLOCK.t)/CLOCK.per);
    CLOCK.base = CLOCK.n + k; stageOrigin = CLOCK.t + k*CLOCK.per;
  } else stageOrigin = t;
  stageSchedule(t);
}

/* following a MIDI clock. base: the tick that beat 0 fell on; song: where the device is, in ticks from its start */
const CLOCK = Object.assign(newClock(), {base: null, song: 0, running: false, anchor: false, jump: false});
const tempoArriving = now => CLOCK.locked && now - CLOCK.last < CLOCK_GAP;
const isClockMsg = data => data[0] === 0xf2 || data[0] >= 0xf8;
function clockMessage(data, t){
  const st = data[0];
  if(st === 0xfa){ CLOCK.song = 0; CLOCK.running = CLOCK.anchor = true; }        // start: the next tick is beat one
  else if(st === 0xfb) CLOCK.running = CLOCK.anchor = true;                      // continue from where it stopped
  else if(st === 0xfc) CLOCK.running = false;                                    // stop: the beat carries on without it
  else if(st === 0xf2) CLOCK.song = (data[1] + data[2]*128)*6;                   // song position, in sixteenths
  else if(st === 0xf8) clockBeat(t);
}
function clockBeat(t){
  const had = CLOCK.locked, locks = clockTick(CLOCK, t);
  if(had && !CLOCK.locked) CLOCK.base = null;   // ticks were missed, so the count means nothing now
  if(CLOCK.anchor){ CLOCK.base = CLOCK.n - CLOCK.song; CLOCK.anchor = false; CLOCK.jump = true; }
  if(CLOCK.running) CLOCK.song++;
  if(!CLOCK.locked) return;
  const bpm = 60000/(CLOCK.per*CLOCK_PPQ);
  if(!tempoOk(bpm)) return;
  let beat = tempoBeats(CLOCK.t);
  // joined part-way: nothing says which tick is the beat, so keep the beat already running (Downbeat corrects it)
  if(CLOCK.base === null) CLOCK.base = CLOCK.n - Math.round(beat*CLOCK_PPQ);
  const want = (CLOCK.n - CLOCK.base)/CLOCK_PPQ;
  if(CLOCK.jump)beat = want;
  else { const step = .1/CLOCK_PPQ; beat += Math.max(-step, Math.min(step, want - beat)); }   // drift is taken up at a tenth of the speed at most
  TEMPO.source = 'midi'; if(locks) TEMPO.note = '';
  tempoAnchor(bpm, beat, CLOCK.t);
  if(CLOCK.jump){ CLOCK.jump = false; stageSchedule(t); }
}
function clockReset(){
  Object.assign(CLOCK, newClock(), {base: null, song: 0, running: false, anchor: false, jump: false});
  if(TEMPO.source === 'midi') TEMPO.source = 'typed';
}
// the input the clock is read from: by id, or by name when the browser has given it a new id
function clockInput(){
  const want = SETTINGS.clockIn; if(!want || !midiAccess) return null;
  const all = [...midiAccess.inputs.values()];
  return all.find(i => i.id === want.id) || all.find(i => i.name === want.name) || null;
}
function midiMessage(inp, e){
  if(!isClockMsg(e.data)) onMidi(e.data);
  else if(inp === clockInput()) clockMessage(e.data, e.timeStamp || performance.now());
}

/* loops following the tempo (off unless chosen): the main loop lasts `Bars` bars and its bars line up with the beat */
const tempoBars = () => Math.max(1, Math.round(+document.getElementById('bars').value) || 1);
const tempoFollows = () => !!SETTINGS.loopFollow && !recording && !seqPlay && !tlPlay;
const tempoLoop = () => 240*tempoBars()/+TEMPO.shown;   // from the rounded tempo, so clock noise doesn't change it
const loopFits = sec => sec >= LOOP_DEF[2] && sec <= LOOP_DEF[3];
function tempoFollowed(save){
  if(!tempoFollows() || !expEl.hidden) return;
  tempoRound();
  const sec = tempoLoop(), g = LAYERS[0].st.g;
  if(!loopFits(sec) || g.loop === sec) return;
  g.loop = sec;
  if(!morph) refreshSliders();
  requestDraw();
  if(save) saveHashSoon();   // a clock's small changes don't fill the undo history
}
// how fast to play: up to a tenth faster or slower until the loop's bars meet the beat, so the picture never jumps
function tempoRate(now){
  if(!tempoFollows() || stageReplay || !loopFits(tempoLoop())) return 1;
  const off = tempoBeats(now) - phase*4*tempoBars(), d = off - 4*Math.round(off/4);
  return 1 + Math.max(-.1, Math.min(.1, d*30/TEMPO.bpm));
}

/* what the controls show. The number moves only when the tempo has changed by more than clock noise. */
TEMPO.shown = 120;
function tempoRound(){ if(Math.abs(TEMPO.bpm - TEMPO.shown) > .08 || (TEMPO.source !== 'midi' && +tempoText(TEMPO.bpm) !== TEMPO.shown)) TEMPO.shown = +tempoText(TEMPO.bpm); }
function tempoStatus(now){
  const bpm = TEMPO.shown + ' BPM', sec = tempoLoop();
  let s = tempoArriving(now) ? `${bpm} from MIDI clock` : TEMPO.source === 'midi' ? `MIDI clock stopped. Holding ${bpm}` : `${bpm}, ${TEMPO.source === 'tap' ? 'tapped' : 'typed'}`;
  if(SETTINGS.clockIn && TEMPO.source !== 'midi') s += '. Waiting for MIDI clock';
  if(TEMPO.note) s = TEMPO.note + '. ' + s;
  if(SETTINGS.loopFollow && !loopFits(sec)) s += `. ${tempoBars()} bars last ${+sec.toFixed(1)} s, but loops run ${LOOP_DEF[2]}–${LOOP_DEF[3]} s`;
  return s;
}
let tempoWas = 120;
function tempoStep(now){
  if(TEMPO.note && now > TEMPO.noteEnds) TEMPO.note = '';
  tempoRound(); tempoFollowed(false);
  const lock = tempoArriving(now), text = tempoStatus(now), beat = ((Math.floor(tempoBeats(now)) % 4) + 4) % 4;
  for(const id of ['bpm', 'cueBpm']){
    const el = document.getElementById(id); if(!el) continue;
    if(TEMPO.shown !== tempoWas) el.value = TEMPO.shown;
    if(el.disabled !== lock) el.disabled = lock;
  }
  tempoWas = TEMPO.shown;
  for(const id of ['tempoStatus', 'cueTempo']){ const el = document.getElementById(id); if(el && el.textContent !== text) el.textContent = text; }
  for(const el of document.querySelectorAll('.beatDots')) if(el.dataset.beat !== String(beat)) el.dataset.beat = beat;
}

/* controls. A pointer taps on the way down, which is when the beat is; keys and MIDI pads arrive as a click. */
function wireTap(btn, fn){
  btn.addEventListener('pointerdown', e => { if(e.button === 0 && !midiLearn) fn(e.timeStamp); });
  btn.addEventListener('click', e => { if(e.detail === 0) fn(); });
}
function typedTempo(input){
  const bpm = +input.value;
  if(input.value && tempoOk(bpm)) tempoSet(bpm, 'typed'); else input.value = TEMPO.shown;
}
{
  const by = id => document.getElementById(id), follow = by('loopFollow');
  wireTap(by('tapTempo'), tempoTap); wireTap(by('downbeat'), tempoDownbeat);
  follow.checked = !!SETTINGS.loopFollow;
  follow.onchange = () => { SETTINGS.loopFollow = follow.checked; saveSettings(); tempoFollowed(false); saveHashSoon(); };
  by('bars').addEventListener('change', () => tempoFollowed(true));
}
function clockRow(){
  const want = SETTINGS.clockIn, now = clockInput(), all = midiAccess ? [...midiAccess.inputs.values()] : [];
  return `<label class="clockIn">Clock from <select id="clockIn"><option value="">Off</option>${all.map((i, k) => `<option value="${k}" ${i === now ? 'selected' : ''}>${esc(i.name || 'MIDI input')}</option>`).join('')}${want && !now ? `<option value="gone" selected>${esc(want.name || 'MIDI input')} (not connected)</option>` : ''}</select></label>`;
}
function wireClockRow(sec){
  const el = sec.querySelector('#clockIn'); if(!el) return;
  el.onchange = () => {
    if(el.value === 'gone') return;
    const inp = el.value === '' ? null : [...midiAccess.inputs.values()][+el.value];
    SETTINGS.clockIn = inp ? {id: inp.id, name: inp.name || ''} : null;
    saveSettings(); clockReset();
  };
}
