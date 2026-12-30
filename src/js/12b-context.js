/* ============================================================================
   GPU context loss. Browsers drop the WebGL context on GPU resets, driver
   updates, switching graphics cards, or when graphics memory runs out (big
   exports). Drawing stops, a notice explains, a running export is stopped, and
   when the browser restores the context every GPU resource is rebuilt: shader
   programs, the fullscreen triangle, offscreen buffers and text textures.
   ========================================================================== */
function forgetGLResources(){
  // the old handles belong to the lost context: drop them (deleting is pointless), they are recreated on use.
  // Every one kept anywhere has to be dropped here: drawing never asks the card whether a handle still works (gl.isTexture), as each such
  // question holds the page up until the browser's graphics process has caught up
  for(const o of [progCache, progPending, progFailed, progAside]) for(const k of Object.keys(o)) delete o[k];
  resetStagePreview(); TABLE_TEX.clear(); liquidTex.clear(); diagramTex.clear(); namesTex.clear();
  compProg = null; layerFBs.length = 0; coverageFBs.length = 0; fieldFBs.length = 0; steerFBs.length = 0; fbFloat = null;
  matteProg = null; matteFBs.length = 0;
  forgetXfade();
  tlFBs.length = tlMixFBs.length = tlDimFB.length = gradeBuffers.length = rackFBs.length = 0; gradeProgram = null;
  posterTex.clear(); showTex = null; showMatte.length = 0; flyerTex = flyerProg = specTex = iconTex = null;
  flyerKey = '';
  feedbackEpoch++;
  textCache.clear(); copyFB = settling = null;
  accState = null; accProg = null; resolveProg = null;
  PTS_FB.length = 0; PTS_DATA.clear(); ptsVAO = null;   // point visualizers' buffer and data (09f-points.js)
  SIMS.length = 0; simFmt = null; simVAO = null; for(const k of Object.keys(simProgs)) delete simProgs[k];   // simulations restart from their seed
  cutoutTex.clear(); forgetVideoTextures();   // pictures and video files (11-text-field.js, 11b-video.js)
  detailFBs.clear();   // the smaller layers' buffers (09-layers.js)
  SONG_TEX.clear(); SOLID_FB.length = SUN_FB.length = 0; for(const k of Object.keys(MESH_VAO)) delete MESH_VAO[k];   // the song (08a1-song.js) and solid strips (09f1-solids.js)
}
if(gl){
  canvas.addEventListener('webglcontextlost', e=>{
    e.preventDefault();   // tells the browser we can handle a restore
    glLost = true;
    if(exportJob){ exportJob.cancel = true; exportJob.lost = true; }
    errBox.style.display = 'block';
    errBox.textContent = 'The graphics context was lost (a GPU reset, a driver change, or not enough graphics memory). Waiting for the browser to restore it… If the picture does not come back, reload the page: your look is kept in the link.';
  });
  canvas.addEventListener('webglcontextrestored', ()=>{
    forgetGLResources();
    initGLResources();
    pscExt = gl.getExtension('KHR_parallel_shader_compile');
    glLost = false;
    errBox.style.display = 'none';
    requestDraw();
  });
}
