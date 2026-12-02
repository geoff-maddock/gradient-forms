/* ============================================================================
   Visualizer list thumbnails (#56): one still per visualizer (its first preset).
   While the app is idle, tick() asks for one at a time: it is drawn into the
   bottom-left corner of the main canvas, copied out, and the frame is redrawn
   over it. Overview's tiles fill the cache too. Shaders that aren't compiled yet
   are compiled in the background, one at a time, only where that doesn't stall
   (KHR_parallel_shader_compile); otherwise a still appears once its visualizer
   has been opened or shown in Overview. The stills last for the session.
   ========================================================================== */
const THUMB_W = 88, THUMB_H = 50;   // two pixels per CSS pixel of the 44×25 tile
const thumbStates = {};
let thumbAt = 0;
const thumbCanvas = document.createElement('canvas'); thumbCanvas.width = THUMB_W; thumbCanvas.height = THUMB_H;
const thumbCtx = thumbCanvas.getContext('2d');
// copy the middle of a source rectangle (cropped to the thumbnail's shape) into the cache and the list
function storeThumb(sc, src, sx, sy, sw, sh){
  const ar = THUMB_W/THUMB_H;
  if(sw/sh > ar){ const w = sh*ar; sx += (sw - w)/2; sw = w; } else { const h = sw/ar; sy += (sh - h)/2; sh = h; }
  thumbCtx.fillStyle = '#000'; thumbCtx.fillRect(0, 0, THUMB_W, THUMB_H);
  thumbCtx.drawImage(src, sx, sy, sw, sh, 0, 0, THUMB_W, THUMB_H);
  try{ THUMBS[sc] = thumbCanvas.toDataURL('image/jpeg', .85); } catch(e){ return; }
  const el = document.querySelector(`#presets li[data-sc="${sc}"] .thumb`);
  if(el) el.style.backgroundImage = `url(${THUMBS[sc]})`;
}
// called by tick() before the frame is drawn; true when it drew into the canvas, so the frame must be drawn again
function thumbStep(now){
  if(recording || liveOn || overviewOn || now - thumbAt < 150 || now < 1500) return false;
  const list = document.getElementById('presets');
  if(!list || !list.offsetParent || canvas.width < THUMB_W || canvas.height < THUMB_W) return false;
  const todo = PICK_ORDER().filter(sc => !THUMBS[sc] && !progFailed[sc]);
  if(!todo.length) return false;
  const sc = todo.find(id => progCache[id]);
  if(!sc){
    if(pscExt && !Object.keys(progPending).length){ startProgram(todo[0]); thumbAt = now; }
    return false;
  }
  thumbAt = now;
  const st = thumbStates[sc] || (thumbStates[sc] = stateFromEntry(BANKS[sc][0], 0));
  st.aspect = 1;   // square, then the middle is cropped out: the subject fills more of the small tile
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  VIEW = [THUMB_W, THUMB_W];
  try{ drawScene(st, .2, 0); } finally { VIEW = null; }
  storeThumb(sc, canvas, 0, canvas.height - THUMB_W, THUMB_W, THUMB_W);
  return true;
}
