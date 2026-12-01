/* transport */
const playBtn = document.getElementById('play');
function setPlaying(v){ playing = v; playBtn.textContent = v ? 'Pause' : 'Play'; }
playBtn.onclick = ()=>setPlaying(!playing);
scrub.oninput = ()=>{ setPlaying(false); phase = +scrub.value; };
const aspectSel = document.getElementById('aspect'), resSel = document.getElementById('res');
aspectSel.onchange = ()=>{ for(const l of LAYERS) l.st.aspect = +aspectSel.value; S.aspect = +aspectSel.value; resize(); saveHashSoon(); };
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
function fileBase(){ const ce = currentEntry(); return (SCENES[S.scene].name + '-' + (ce ? ce.name : 'custom')).toLowerCase().replace(/[^a-z0-9]+/g,'-'); }
function savePNG(){
  draw(phase, performance.now()/1000);
  canvas.toBlob(b=>saveFile(fileBase()+'.png', b), 'image/png');
}
document.getElementById('png').onclick = savePNG;

