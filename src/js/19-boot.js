/* boot (async: a short link is decompressed first) */
(async ()=>{
const fromLink = await loadHash();
if(!fromLink) S = stateFromEntry(BANKS[VIS_ORDER[0]][0], 0);
if(!S.mo) S.mo = motionFromSet(S.scene, 0, false);
if(!LAYERS.length){ LAYERS = [newLayer(S, BOTTOM)]; ACTIVE = 0; }
if(!fromLink && FLYER.on) applyFlyerLook(FLYER.look);   // someone who was making a flyer comes back to it
for(const l of LAYERS){ l.st.aspect = S.aspect; l.st.res = S.res; }
finishMotionFade();
aspectSel.value = String(S.aspect); resSel.value = String(S.res);
seqMove();   // sequences from before join the timeline (14d1-saved-timelines.js)
buildPresetList(); buildPanel(); resize();
histRecord();
if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setPlaying(false);
if(window.innerWidth <= 1100) studioEl('browse').click();
new ResizeObserver(()=>{ if(!recording) resize(); }).observe(studioEl('stage'));
requestAnimationFrame(tick);
})();
