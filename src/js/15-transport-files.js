/* transport */
const playBtn = document.getElementById('play');
function setPlaying(v){ playing = v; playBtn.textContent = v ? 'Pause' : 'Play'; if(!v) musicHold(); }
playBtn.onclick = ()=>setPlaying(!playing);
scrub.oninput = ()=>{ setPlaying(false); VID.clock += (+scrub.value - phase)*masterLoop(); phase = +scrub.value; };
const aspectSel = document.getElementById('aspect'), resSel = document.getElementById('res');
aspectSel.onchange = ()=>{ for(const l of LAYERS) l.st.aspect = +aspectSel.value; S.aspect = +aspectSel.value; buildPanel(); resize(); saveHashSoon(); };
resSel.onchange = ()=>{ for(const l of LAYERS) l.st.res = +resSel.value; S.res = +resSel.value; resize(); saveHashSoon(); };
window.addEventListener('resize', ()=>resize());

/* file saving: artifact viewer 'downloads' capability when present, plain link when opened as a local file */
let dlPromise = null;
function getDownloads(){
  if(!dlPromise) dlPromise = (window.claude && typeof window.claude.use === 'function') ? window.claude.use('downloads').catch(()=>null) : Promise.resolve(null);
  return dlPromise;
}
async function saveFile(filename, blob){
  const inViewer = !!(window.claude && typeof window.claude.use === 'function');
  if(inViewer){
    const dl = await getDownloads();
    if(dl){
      try{ await dl.save({filename, data: blob}); return 'saved'; }
      catch(e){ if(e && e.code === 'declined') return 'declined'; alertBox('Could not save '+filename+(e && e.message?': '+e.message:'')); return 'error'; }
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
// file names: the scene's name for a named layered scene, else visualizer + preset (once, when they match)
function fileBase(){
  let parts;
  if(typeof flyerActive === 'function' && flyerActive()) parts = flyerHeads(Object.assign({}, FLYER_DEFAULT, FLYER.fields)).map(h => h.name).concat(FLYER_LAYOUTS[FLYER.layout].name);   // a flyer: its headliners and look
  else if(layered()){ const scn = sceneList()[CUR_SCENE]; parts = scn ? [scn.name] : LAYERS.filter(l=>layerOn(l)).map(l=>SCENES[l.st.scene].name); }
  else { const ce = currentEntry(), vis = SCENES[S.scene].name, pre = ce ? ce.name : 'custom'; parts = pre.toLowerCase() === vis.toLowerCase() ? [vis] : [vis, pre]; }
  return parts.join('-').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'gradient-forms';
}
function savePNG(){
  if(!glReady()){ alertBox(gl ? 'The graphics context is being restored; try again in a moment.' : 'WebGL2 is not available, so there is nothing to save.'); return; }
  const gaps = [...fontNeeds().needs].map(([fam, str]) => ({fam, letters: fontGaps(fam, str)})).filter(g => g.letters.length);
  if(gaps.length && gapKey(gaps) !== fontsTold){
    fontsTold = gapKey(gaps);
    alertBox(`No PNG saved yet: ${gaps.map(g => g.fam).join(', ')} can’t draw all of the text, so a system font would stand in. Save again to go ahead.`); return;
  }
  if(!scenesInUse().concat(rackScenes()).every(artHere)){ alertBox('No PNG saved yet: the poster art is still downloading. Try again in a moment.'); requestDraw(); return; }
  finishProgramsNow(scenesInUse().concat(rackScenes()));
  // Auto resolution may have lowered the live view: a PNG is always saved at full size
  const keep = autoIdx, scaled = autoRes() && autoIdx < AUTO_STEPS.length - 1;
  if(scaled){ autoIdx = AUTO_STEPS.length - 1; resize(); }
  simExact = true;   // a simulation steps all the way to this frame first (09e-sim.js)
  try{ renderFrame(phase, performance.now()/1000, {samples: EXP.aa}); } finally { simExact = false; }   // follows the export Anti-aliasing setting (off by default)
  canvas.toBlob(b=>saveFile(fileBase()+'.png', b), 'image/png');   // copies the pixels now, so the view can shrink again
  if(scaled){ autoIdx = keep; resize(); }
}
document.getElementById('png').onclick = savePNG;

