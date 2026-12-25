// The stage clock is local to the performer. It never starts an audio input.
// The tempo itself is typed, tapped or followed in 14c2-tempo.js.
function stageBpm(){ return TEMPO.bpm; }
function stageIds(slot){
  return [...new Set(slot.look.layers.filter(l=>layerOn(l)!==false || l.matteId).map(l=>l.st.scene))];
}
function stageIsReady(slot){
  return !!slot && glReady() && stageIds(slot).every(id=>progCache[id]);
}
function stageCueTick(now){
  if(stageReplay){
    while(stageReplay && stageReplay.next<stageEvents.length){
      const event=stageEvents[stageReplay.next];
      if(event.at>now-stageReplay.start) break;
      stageReplay.next++;
      phase=event.phase;
      if(stageReplay.next===stageEvents.length) stageReplay=null;
      stageGo(-1,event);
    }
  }
  const slot=STAGE.slots[stagePending];
  if(slot){
    if(now>=stageDue){
      if(stageReady){ stageGo(stagePending); return; }
      stageSchedule(now); // miss a boundary rather than switching off beat
    }
    const error=stageIds(slot).some(id=>progFailed[id]);
    const remaining=SETTINGS.stageQuant===1 ? (playing ? (1-phase)*masterLoop() : Infinity) : (stageDue-now)/1000;
    const status=(error?'Shader error':cuePreview.at===Infinity?'Preview unavailable':stageReady?'Ready':'Loading')+' · '+
      (Number.isFinite(remaining)?remaining.toFixed(1)+'s':SETTINGS.stageQuant===4?'Manual':'Waiting for playback');
    for(const id of ['queueStatus','cueStatus']){
      const el=document.getElementById(id);
      if(el && el.textContent!==status) el.textContent=status;
    }
  }
  if(stageCapture!==null || stageReplay){
    const el=document.getElementById('takeStatus');
    const seconds=Math.max(0,Math.floor((now-(stageCapture ?? stageReplay.start))/1000));
    const label=(stageReplay?'Replaying':'Recording')+' · '+seconds+'s · '+(stageEvents.length-1)+' changes';
    if(el && el.textContent!==label) el.textContent=label;
  }
}
// Snapshots survive edits to a slot, its deletion and loading a different stage.
function storeStageEvent(slot,at,ph){
  stageEvents.push({at,phase:ph,name:slot.name,trans:slot.trans,dur:slot.dur,look:clone(slot.look)});
}
function parseStageTake(input){
  if(input?.kind!=='stage-take' || input.v!==1 || !Array.isArray(input.events) || !input.events.length) throw Error();
  return input.events.map((e,i)=>{
    if(!Number.isFinite(e.at) || (i?e.at<input.events[i-1].at:e.at!==0) ||
       !Number.isFinite(e.phase) || e.phase<0 || e.phase>1 || !STAGE_TRANS.includes(e.trans) ||
       !Number.isFinite(e.dur) || e.dur<.1 || e.dur>30) throw Error();
    return {at:e.at,phase:e.phase,name:String(e.name).slice(0,60),trans:i?e.trans:'cut',dur:e.dur,look:parseProjectLook(e.look)};
  });
}
function buildStageCue(sec){
  const box=document.createElement('div');
  box.className='stageCue';
  box.innerHTML=`
    <label>Switch <select id="cueTiming">${STAGE_TIMING.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label>
    <div id="cueClock"><label>BPM <input id="cueBpm" type="number" min="30" max="300" step="0.1" value="${TEMPO.shown}"></label>
      <button id="cueTap" title="Tap along with the music (P)">Tap</button>
      <button id="cueSync" title="Start a four-beat bar now (⇧P)">Downbeat now</button>
      <span class="beatDots" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="cueTempo"></span></div>
    <div id="cueMonitor" hidden>
      <canvas id="cueImage" aria-label="Private scene preview"></canvas>
      <div><strong id="cueName"></strong><div id="cueStatus"></div>
      <div class="btns"><button id="cueGo">Take now</button><button id="cueCancel">Cancel</button></div></div>
    </div>
    <details class="sub" id="takeControls"><summary>Record scene changes</summary>
      <p class="hint">Captures the starting look, scene switches and timing. No microphone audio or live control movements.</p>
      <div class="btns"><button id="takeRecord">Record</button><button id="takeReplay">Replay</button>
      <button id="takeSave">Save take</button><button id="takeLoad">Load take</button></div>
      <input hidden type="file" accept=".json,application/json" id="takeFile">
      <div class="hint" id="takeStatus"></div>
    </details>`;
  sec.insertBefore(box,sec.querySelector('.stgList'));
  const by=id=>box.querySelector('#'+id), timing=by('cueTiming');
  timing.value=SETTINGS.stageQuant;
  by('cueClock').hidden=![2,3].includes(SETTINGS.stageQuant);
  timing.onchange=()=>{
    SETTINGS.stageQuant=+timing.value; saveSettings();
    if(!SETTINGS.stageQuant) stagePending=-1;
    else if(stagePending>=0) stageSchedule(performance.now());
    by('cueClock').hidden=![2,3].includes(SETTINGS.stageQuant);
    stageShow();
  };
  by('cueBpm').onchange=()=>typedTempo(by('cueBpm'));
  wireTap(by('cueTap'),tempoTap); wireTap(by('cueSync'),tempoDownbeat);
  by('cueGo').onclick=()=>stageFire(stagePending,true);
  by('cueCancel').onclick=()=>{ stagePending=-1; stageShow(); };
  by('takeRecord').onclick=()=>{
    if(stageCapture!==null) stageCapture=null;
    else{
      if(stageEvents.length && !confirm('Replace the previous take? Save it first to keep a copy.')) return;
      stageCapture=performance.now(); stageEvents=[];
      storeStageEvent({name:'Opening look',trans:'cut',dur:1,look:lookOfNow()},0,phase);
    }
    stageShow();
  };
  by('takeReplay').onclick=()=>{
    if(stageReplay){ stageReplay=null; stageShow(); return; }
    if(!stageEvents.length) return;
    stagePending=-1; setPlaying(true);
    stageReplay={start:performance.now(),next:0};
    stageCueTick(stageReplay.start);
  };
  by('takeSave').onclick=async()=>{
    const text=JSON.stringify({kind:'stage-take',v:1,events:stageEvents});
    const result=await saveFile('gradient-forms-take.json',new Blob([text],{type:'application/json'}));
    if(result!=='saved') showStageMsg('Take was not saved.');
  };
  by('takeLoad').onclick=()=>by('takeFile').click();
  by('takeFile').onchange=async()=>{
    const file=by('takeFile').files[0]; if(!file) return;
    by('takeFile').value='';
    try{
      const events=parseStageTake(JSON.parse(await file.text()));
      if(stageCapture!==null || stageReplay || (stageEvents.length && !confirm('Replace the current take?'))) return;
      stageEvents=events; stageShow();
    }catch{ showStageMsg('Could not read this take. Choose a Gradient Forms take JSON file.'); }
  };
}
function showStageCue(slot){
  const by=id=>document.getElementById(id);
  if(!by('cueMonitor')) return;
  by('cueMonitor').hidden=!slot;
  if(slot){
    by('cueName').textContent=(stagePending+1)+' · '+slot.name+' · '+slot.trans+(slot.trans==='cut'?'':' '+slot.dur+'s');
    by('cueStatus').textContent='Loading';
    const img=by('cueImage');
    if(cuePreview.look!==slot.look) img.width=img.width;
  }else if(cuePreview.layers){
    if(glReady()) freeSceneBuild(cuePreview.layers);
    cuePreview.layers=null; cuePreview.look=null;
    cuePreview.at=-Infinity;
  }
  const capturing=stageCapture!==null;
  by('takeRecord').textContent=capturing?'Stop recording':'Record';
  by('takeRecord').disabled=!!stageReplay;
  by('takeReplay').textContent=stageReplay?'Stop replay':'Replay';
  by('takeReplay').disabled=capturing || stageEvents.length<2;
  by('takeLoad').disabled=capturing || !!stageReplay;
  by('takeSave').disabled=by('takeLoad').disabled || stageEvents.length<2;
  by('takeStatus').textContent=stageEvents.length?(stageEvents.length-1)+' changes · '+(stageEvents.at(-1).at/1000).toFixed(1)+'s':'No take yet';
  if(capturing || stageReplay || stageEvents.length) by('takeControls').open=true;
}

// The monitor has its own low-resolution render target. Never draw a cue into
// the program canvas, even briefly, since the projector mirrors that canvas.
// The picture is read back once the GPU has finished it: a plain readPixels holds the page, and the cue,
// until everything already queued is drawn, which took seconds on a slow machine.
const cuePreview={target:[],scratch:[],look:null,at:-Infinity,read:null,pack:null};
function resetStagePreview(){
  cuePreview.target.length=cuePreview.scratch.length=0;
  cuePreview.look=null; cuePreview.layers=null; cuePreview.at=-Infinity;
  cuePreview.read=cuePreview.pack=null;
}
function cuePreviewRead(w,h){
  if(!cuePreview.pack) cuePreview.pack=gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,cuePreview.pack);
  try{
    gl.bufferData(gl.PIXEL_PACK_BUFFER,w*h*4,gl.STREAM_READ);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,0);
  }finally{ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); }
  cuePreview.read={sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),w,h,look:cuePreview.look};
  gl.flush();
}
// true while a picture is still on its way; shows it once it is there, unless another look is queued by now
function cuePreviewWaiting(monitor,look){
  const read=cuePreview.read;
  if(!read) return false;
  if(gl.getSyncParameter(read.sync,gl.SYNC_STATUS)!==gl.SIGNALED) return true;
  gl.deleteSync(read.sync); cuePreview.read=null;
  if(read.look!==look) return false;
  const {w,h}=read, ctx=monitor.getContext('2d'), image=ctx.createImageData(w,h);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,cuePreview.pack);
  try{ gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,image.data); }
  finally{ gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null); }
  if(monitor.width!==w || monitor.height!==h){ monitor.width=w; monitor.height=h; }
  ctx.putImageData(image,0,0);
  return false;
}
function stagePreviewStep(now){
  const slot=STAGE.slots[stagePending];
  if(!slot) return;
  const ids=stageIds(slot);
  for(const id of ids) programState(id);
  const monitor=document.getElementById('cueImage');
  if(!monitor?.offsetParent || !stageReady || cuePreviewWaiting(monitor,slot.look) || now-cuePreview.at<180) return;
  cuePreview.at=now;
  if(cuePreview.look!==slot.look){
    if(cuePreview.layers) freeSceneBuild(cuePreview.layers);
    cuePreview.layers=layersFromLook(slot.look);
    cuePreview.look=slot.look;
  }
  const ar=S.aspect, w=Math.round(180*Math.min(1,ar)), h=Math.round(180/Math.max(1,ar));
  const keep={LAYERS,ACTIVE,S,VIEW,OUT_FB,drawPending,simWaiting};
  // Preserve the live stack's full-size buffers between preview frames.
  const buffers=[layerFBs,matteFBs,coverageFBs,fieldFBs];
  const live=buffers.map((pool,i)=>pool.splice(0,pool.length,...(cuePreview.scratch[i]||[])));
  try{
    LAYERS=cuePreview.layers; ACTIVE=slot.look.active; S=LAYERS[ACTIVE].st;
    for(const l of LAYERS) l.st.aspect=ar;
    VIEW=[w,h];
    ensureFBSet(cuePreview.target,1,w,h,false);
    OUT_FB=cuePreview.target[0].fb;
    drawStack((now/1000/masterLoop())%1,now/1000);
    gl.bindFramebuffer(gl.FRAMEBUFFER,OUT_FB);
    cuePreviewRead(w,h);
  }catch(error){
    // A monitor failure must never stop the program's animation frame loop.
    cuePreview.at=Infinity;
    monitor.width=monitor.width;
    monitor.title='Preview unavailable';
    console.warn('Stage preview unavailable',error);
  }finally{
    buffers.forEach((pool,i)=>{cuePreview.scratch[i]=pool.splice(0,pool.length,...live[i]);});
    ({LAYERS,ACTIVE,S,VIEW,OUT_FB,drawPending,simWaiting}=keep);
    gl.bindFramebuffer(gl.FRAMEBUFFER,OUT_FB);
    gl.viewport(0,0,viewW(),viewH());
  }
}
