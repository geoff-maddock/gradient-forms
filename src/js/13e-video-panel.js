/* The Video section of a form that takes a picture, and the ways a video file gets in: the button under the layers,
   the section's own button, or a drop anywhere on the page. The files themselves are in 11b-video.js. */
const VIDEO_SPEEDS = [.1, .25, .5, .75, 1, 1.25, 1.5, 2, 3, 4, 8];
function setLayerVideo(ref){ cancelMorph(); flushPendingSave(); if(ref) S.video = ref; else delete S.video; if(ref) S.img = ''; buildPanel(); saveHash(); requestDraw(); }
// a new layer showing the clip: on top, but under effects that are already there, so they work on it too
function addVideoLayer(ref){
  const L = LAYERS.length ? LAYERS : [newLayer(S, BOTTOM)], st = stateFromEntry(BANKS.video[0], 0);
  st.mo = motionFromSet('video', 0, false); st.video = ref;
  let at = L.length; while(at > 1 && isFx(L[at - 1].st.scene)) at--;
  L.splice(at, 0, newLayer(st, {blend: 0, key: 0})); CUR_SCENE = -1; setLayers(L, at);
}
// where: 'layer' always adds one; 'here' goes into the form that is open; 'drop' goes there if it takes pictures
async function useVideoFiles(files, where){
  for(const f of [...files].filter(isVideoFile).slice(0, 6)){
    showLibraryMsg(`Opening ${f.name}…`); videoSay('Opening…');
    try{
      const {ref, back} = await takeVideo(f), open = SCENES[S.scene].image && where !== 'layer';
      if(back && where !== 'here'){ showLibraryMsg(`Found ${f.name}.`); continue; }   // a look was waiting for this very file
      if(open && !(where === 'drop' && files.length > 1)) setLayerVideo(ref); else addVideoLayer(ref);
      showLibraryMsg(`Added ${f.name}.`);
    }catch(e){ showLibraryMsg(e.message); if(where === 'here') videoSay(e.message); else alertBox(e.message); }
  }
}
const videoSay = text => { const m = document.getElementById('vMsg'); if(m) m.textContent = text; };
function pickVideo(where){
  const el = document.createElement('input'); el.type = 'file'; el.accept = 'video/*,.mov,.mkv,.m4v'; el.multiple = where === 'layer'; el.id = 'videoFile'; el.hidden = true;
  document.getElementById('videoFile')?.remove(); document.body.appendChild(el);
  el.oncancel = () => el.remove();
  el.onchange = () => { const files = [...el.files]; el.remove(); if(files.length) useVideoFiles(files, where); };
  el.click();
}
function buildVideoSection(){
  const sec = section('Video', !!S.video || !!SCENES[S.scene].clip); sec.id = 'vidSec'; fillVideoSection(sec);
}
function fillVideoSection(sec){
  const v = S.video, clip = v && videoClip(v), lost = clip?.state === 'missing', fits = v && videoSpan(v).len/v.speed;
  const opt = (val, text, on) => `<option value="${val}"${on ? ' selected' : ''}>${text}</option>`;
  sec.innerHTML = `<div class="btns"><button id="vPick">${v ? (lost ? 'Choose it again…' : 'Change video…') : 'Choose video…'}</button>${v ? '<button id="vRestart" title="Play the clip from its start">Restart</button><button id="vClear">Remove</button>' : ''}</div>
    ${v ? `<div class="hint${lost ? ' warn' : ''}" id="vName"><b>${esc(v.name || 'Video')}</b> · ${clockText(v.dur)}${clip.w ? ` · ${clip.w} × ${clip.h}` : ''}${lost ? '<br>This file isn’t in this browser. Choose it again and it goes back where it was.' : clip.state === 'loading' ? '<br>Opening…' : ''}</div>
    <div class="erow"><label for="vFrom">From</label><input id="vFrom" inputmode="decimal" value="${clockText(v.from)}" title="Minutes:seconds, or seconds"></div>
    <div class="erow"><label for="vTo">To</label><input id="vTo" inputmode="decimal" value="${clockText(v.to || v.dur)}" title="Minutes:seconds, or seconds"></div>
    <div class="erow"><label for="vFit">Plays</label><select id="vFit">${opt(0, 'At its own speed', !v.fit)}${opt(1, 'In step with the loop', v.fit)}</select></div>
    ${v.fit ? `<div class="erow"><label for="vTimes">Times per loop</label><select id="vTimes">${[...new Set([1, 2, 3, 4, 6, 8, 12, 16, v.times])].sort((a, b) => a - b).map(n => opt(n, n, n === v.times)).join('')}</select></div>`
    : `<div class="erow"><label for="vSpeed">Speed</label><select id="vSpeed">${[...new Set([...VIDEO_SPEEDS, v.speed])].sort((a, b) => a - b).map(n => opt(n, n + '×', n === v.speed)).join('')}</select></div>
    <div class="btns"><button id="vLoop" ${fits >= LOOP_DEF[2] && fits <= LOOP_DEF[3] ? '' : `disabled title="Loops are ${LOOP_DEF[2]} to ${LOOP_DEF[3]} seconds long"`}>Make the loop ${fmtDur(fits)}, like the clip</button></div>`}` : ''}
    <div class="hint" id="vMsg" role="status">${!v ? 'MP4 or WebM. You can also drop a video anywhere on the page. It plays without sound and stays on your computer.'
      : v.fit ? 'It speeds up or slows down to end with the loop, so exports repeat without a jump.' : 'An export shows as much of the clip as its length holds. Match the loop to the clip to get all of it.'}</div>
    ${v && clip.kept === false ? '<div class="hint warn">This browser couldn’t keep the file, so choose it again after a reload.</div>' : ''}`;
  const q = s => sec.querySelector(s), set = o => { cancelMorph(); S.video = cleanVideo({...v, ...o}); fillVideoSection(sec); saveHash(); requestDraw(); };
  q('#vPick').onclick = () => pickVideo('here');
  const keepBox = document.createElement('div'); keepBox.className = 'btns'; keepBox.innerHTML = '<button id="vForget" title="Delete the copies of your videos that this browser keeps, so looks can find them after a reload">Forget kept videos</button>';
  sec.appendChild(adv(keepBox));
  q('#vForget').onclick = async () => { let said = 'Nothing is kept now. Clips that are open play until you reload.'; try{ await forgetVideos(); }catch(e){ said = 'This browser is blocking storage.'; } fillVideoSection(sec); videoSay(said); };
  if(!v) return;
  q('#vClear').onclick = () => setLayerVideo(null);
  q('#vRestart').onclick = () => { VID.seen.delete(v.id); requestDraw(); };
  const time = (el, put) => { el.onchange = () => { const t = parseClock(el.value); if(t === null) fillVideoSection(sec); else put(t); }; };
  time(q('#vFrom'), t => set({from: Math.min(t, (v.to || v.dur) - .1)}));
  time(q('#vTo'), t => set({to: t >= v.dur - .01 ? 0 : Math.max(t, v.from + .1)}));
  q('#vFit').onchange = e => set({fit: +e.target.value});
  if(v.fit) q('#vTimes').onchange = e => set({times: +e.target.value});
  else { q('#vSpeed').onchange = e => set({speed: +e.target.value}); q('#vLoop').onclick = () => { setLoopSeconds(fits); VID.seen.delete(v.id); }; }
}
// the section follows a file that has just been opened, found or lost, unless something in it is being typed in
function videoPanelSync(){ const sec = document.getElementById('vidSec'); if(sec && S?.video && !sec.contains(document.activeElement)) fillVideoSection(sec); }
