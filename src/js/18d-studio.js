/* Studio controls. Projects contain resolved looks, never device permissions. */
const studioEl = id=>document.getElementById(id);
const DISCOVERY = {
  guilloche:'guilloche line engraving rosette print', ribbonLoom:'woven fabric textile satin print',
  underworld:'volcano lava caldera bone cathedral skull arches landscape',
  phantomAir:'spectral fog mist sparks embers magical energy ring atmosphere',
  charnelBank:'skulls bones cliff rocks foreground ravine valley parallax',
  drownedKeep:'cathedral city silhouette castle gothic water reflection ruins landscape',
  sunReliquary:'halo filigree solar eclipse rays chains sun coronet ritual',
  relicBearer:'armory armoury arms hand skeleton weapon sword scythe trident axe staff flail spear lantern summon strike fingers ritual',
  vigil:'painted rituals procession cloaks spirits fire candle wax altar crowd',
  stormGround:'painted rituals cloud sky moon canvas marbling',
  thornWings:'painted rituals demon bat wings thorn veins moth butterfly feather angel',
  boneOracle:'painted rituals skull demon horns teeth cloak raven helmet ram crown stag moth cyclops hood cowl villain evil coven',
  watchBriar:'painted rituals eyes brambles pupil blink thorns',
  forkFire:'painted rituals lightning fork storm electric sparks',
  kineticStamps:'motion graphics collage wings spiral curl lightning bolt gradient shards fan beat kick',
  registration:'motion graphics overlay frame reticle HUD crop marks swatches side rail glyphs',
  signalOrchard:'organic contour ink metaballs print',
  marbling:'quiet portrait ink organic', gradField:'quiet portrait soft ambient',
  reactDiff:'organic science cells', slimeMould:'organic science trails',
  liquidChrome:'metal chrome portrait', sigil:'graphic logo emblem',
  cutup:'paper collage print', portal:'niche shrine wall of doors glyphs symbols gate door doorway arch corridor tunnel travel fly through temple arcade moon gate keyhole trefoil torii columns stairs palace dream',
  glyphs:'mandala wheel rosette totem symbols icons eye hand moon sun star flame moth mushroom flower lips record dice crown tarot loteria mosaic tiles stickers cut paper pop art mystic garden torn fragments scraps shredded shattered newspaper newsprint sheet music barcode map ransom note letters face skull cat bird fish snake camera television fruit food occult witch pentagram tarot ankh goat candle cauldron potion dagger ouroboros bat spider horus alchemy', textHalftone:'paper print type',
  liquidType:'shiny bubble letters chrome metal liquid mercury y2k balloon inflated puffy glossy drip melt coral twigs branches logo title type text words black metal gold',
  diagrams:'data diagrams charts graph molecule chemistry science technical blueprint wireframe hud readout infographic line drawing histogram beat',
  decode:'names line-up lineup scramble decode decrypt hacker matrix departures split flap board list credits terminal text words type beat',
  fireworks:'fireworks shells sparks rockets sparkler explosion celebration new year night sky party dashes neon beat',
  lightTrails:'light trails long exposure light painting feathers silk threads hair swoosh streaks flash glow aurora beat',
  ribs:'bones rib cage spine skeleton wings claw talon horn tendril tentacle vertebra creature organic surreal 3d', burst:'beads clots splash explosion splatter goo slime wet melted lumps drops confetti spores organic 3d',
  fever:'glitch room collage maximal idol doll bust spider legs bone pills eyes syringe screens brain monitor surreal horror 3d space salv1on', mascots:'mascot character cartoon toy vinyl mouse rabbit cat sailor bear uncle sam humpty dumpty cheshire pinocchio santa tin man nosferatu weird warped melted rubber hose advert brand product logo tire man peanut dog gramophone nipper soup dutch boy paint salt girl gingerbread dough baker clown', staticSaint:'fever room saint idol many arms thousand hands totem tower of heads halo screens collage surreal', drowned:'fever room jellyfish underwater sea ocean tentacles bubbles collage surreal', signalMoth:'fever room moth butterfly insect wings hive hexagon collage surreal', gullet:'fever room worm throat mouth teeth tongue horror collage surreal', fxMosh:'datamosh codec compression blocks macroblock broken video glitch melt smear', crossing:'city street neon tokyo shibuya times square billboard poster sign anime manga comic monster crosswalk skyline night maximal collage advert advertising shop drink gonzo bizarre monster zabiwa live moving screens playing forms video wall', hoarding:'poster billboard anime manga comic face monster cat skull owl robot eye demon wall fly poster collage advert advertising can drink noodles burger lipstick cat gonzo bizarre fur teeth television zabiwa live moving screens playing forms video wall', fxInk:'comic manga cel toon cartoon poster gouache flat colour outline spray zabiwa', lissajous:'line quiet scope', ferrofluid:'metal organic', gridWreck:'glitch torn paint collage wire mesh datamosh wreckage', splinters:'glitch shards explosion crystal glass shatter wreckage', taffy:'glitch liquify smear stretch liquid pixel wreckage', guardian:'face mask demon monster creature robot eye idol totem beak tusk horn lacquer toy', mechkit:'robot mech machine war kit panels', mecha:'robot mech anime samurai japanese ronin', pigment:'powder smoke cloud dust holi paint audio sound organic andy thomas', bloom:'flower petals gold liquid splash metal light trails smoke dust audio sound organic andy thomas', totem:'audio music sound reactive stack disc ring comb beads mushroom honey mud simulation particles houdini organic 3d', songform:'audio music sound reactive life form creature bird birdsong song voice microphone petals tentacles feathers tail orchid rope wreath particles dust sculpture nature',seashell:'organic nature spiral shell', spectrum:'audio music',
  video:'video clip footage film movie mp4 webm mov camera own file green screen chroma key',
  fxGrowth:'turing pattern reaction diffusion organic coral brain maze labyrinth fingerprint zebra leopard skin fur video feedback sharpen grow cells',
  fxCarry:'melting melt glitch key frame i-frame transition codec video', fxBloom:'glitch p-frame repeat burst codec video', fxSmear:'glitch motion trail paint codec video',
  textRing:'type circular', textNeon:'type glow', strobe:'high energy flash'
};
function stopEditor(body){
  const group = document.createElement('details');
  group.className = 'positions';
  group.innerHTML = '<summary>Stop positions</summary><p>Drag stops together for a hard edge. The first stays at 0%.</p>';
  const p = S.pal, pos = p.positions?.slice() || p.stops.map((_,i)=>i/p.stops.length);
  pos.forEach((v,i)=>{
    if(!i) return;
    const row = document.createElement('label');
    row.innerHTML = '<span></span><input type="range" min="0" max="999"><output></output>';
    const input = row.querySelector('input'), label = row.querySelector('output');
    row.firstChild.textContent = i+1;
    input.setAttribute('aria-label','Position of stop '+(i+1));
    const refresh = ()=>{ input.value = Math.round(pos[i]*1000); label.value = (pos[i]*100).toFixed(1)+'%'; };
    refresh();
    input.oninput = ()=>{
      cancelMorph();
      pos[i] = tlClamp(+input.value/1000,pos[i-1],pos[i+1] ?? .999);
      p.positions = pos.slice(); refresh(); drawStrip(); requestDraw(); saveHashSoon();
    };
    group.appendChild(row);
  });
  const reset = document.createElement('button');
  reset.textContent = 'Space evenly';
  reset.onclick = ()=>{ delete p.positions; buildPanel(); requestDraw(); saveHashSoon(); };
  group.appendChild(reset); body.appendChild(group);
}
function storageWarning(){
  const msg = studioEl('storageWarning');
  msg.hidden = false;
  msg.textContent = 'Local save failed. Download a project to keep your work.';
}
function projectData(flush=true){
  if(flush) flushPendingSave();
  const flyer = clone(FLYER);
  for(const k of Object.keys(FLYER_PACK.images)) flyer.images[k] = flyerImageUrl(k) || '';
  return {app:'gradient-forms', kind:'project', v:1, look:lookOfNow(), layerGroups, aspect:S.aspect, res:S.res,
    sequence:[], timeline:TL, head:tlHead, grade:GRADE, rack:rackData(), stage:STAGE.slots, flyer, output:EXP, gradients:USER_PALS};
}
function parseProjectLook(input){
  const check = ok=>{ if(!ok) throw new Error('Invalid or unsupported Gradient Forms project'); };
  check(Array.isArray(input?.layers) && input.layers.length);
  for(const l of input.layers){
    check(Object.hasOwn(SCENES,l?.st?.scene));
    const p = l.st.pal;
    check(Array.isArray(p?.stops) && p.stops.length >= 1 && p.stops.length <= 8 && p.stops.every(h=>typeof h==='string' && /^#[a-f0-9]{3}([a-f0-9]{3})?$/i.test(h)));
    check(['a','b','c','d'].every(k=>Array.isArray(p[k]) && p[k].length===3 && p[k].every(Number.isFinite)));
    check(Number.isFinite(l.st.g?.loop) && l.st.g.loop > 0);
    if(l.st.text) check(typeof l.st.text.str === 'string');
    check(['c0','c1'].every(k=>typeof l.st.bg?.[k]==='string'));
    check(!l.st.mo || Array.isArray(l.st.mo.mods));
  }
  const layers = layersFromLook(input).map(l=>({...layerProps(l), st:l.st}));
  return {layers, active:tlClamp(input.active|0,0,layers.length-1)};
}
function parseProject(o){
  const check = ok=>{ if(!ok) throw new Error('Invalid or unsupported Gradient Forms project'); };
  check(o?.app === 'gradient-forms' && o.kind === 'project' && o.v === 1);
  check([.5625,.8,1,1.7778].includes(o.aspect) && [0,.5,.75,1,1.5,2].includes(o.res));
  check((o.sequence === undefined || Array.isArray(o.sequence)) && Array.isArray(o.timeline?.clips) && Array.isArray(o.stage) && o.flyer);
  const look = parseProjectLook;
  const current = look(o.look);
  const steps = (o.sequence || []).map(   // from before sequences joined the timeline
    s=>({look:look(s.look), name:String(s.name || 'Step'), loops:stepLoops(s), trans:STAGE_TRANS.includes(s.trans)?s.trans:'cut'}));
  const slots = sanitizeSlots(o.stage), clips = sanitizeClips(o.timeline.clips);
  check(slots.length === o.stage.length && clips.length === o.timeline.clips.length);
  for(const item of [...o.stage,...o.timeline.clips]) check(item?.look?.layers?.every(l=>Object.hasOwn(SCENES,l?.st?.scene)));
  for(const item of [...slots,...clips]) item.look = look(item.look);
  const output = {};
  const options = {format:['mp4','webm','gif','png','hap'], fps:[24,25,30,50,60], gifFps:[10,12,15,20,25,30],
    speed:[.5,.75,1,1.5,2,3,4,6], gifSpeed:[.5,.75,1,1.5,2,3,4,6], repeats:[1,2,3,4,6,8],
    mbps:[4,8,16,24,40,60], dither:['ordered','diffuse','none'], palette:['global','local'], hapAlpha:HAP_ALPHA.map(a=>a[0]),
    aa:AA_CHOICES.map(a=>a[0]), blur:BLUR_CHOICES.map(a=>a[0])};
  for(const [k,values] of Object.entries(options)) if(values.includes(o.output?.[k])) output[k]=o.output[k];
  for(const k of ['long','gifLong']) if(Number.isInteger(o.output?.[k]) && o.output[k]>=240 && o.output[k]<=3840) output[k]=o.output[k];
  if(typeof o.output?.fx === 'boolean') output.fx=o.output.fx;
  return {current, steps, slots, clips, layerGroups:parseLayerGroups(o.layerGroups), lanes:sanitizeLanes(o.timeline.lanes,o.timeline.v), marks:{...cleanMarks(o.timeline), music:cleanMusic(o.timeline.music)}, flyer:parseFlyer(o.flyer), output, gradients:o.gradients};
}
function openProject(o){
  if(stageLocked) return 'Unlock Stage slots before replacing the project.';
  if(!expEl.hidden) return 'Close export to open a project.';
  let p;
  try{ p=parseProject(o); }catch(e){ return 'Cannot open project. Check its version, scenes and data.'; }
  // a sequence opens as the timeline, or joins the saved timelines when the project has a timeline too
  const moved=stepsToClips(p.steps), seqTitle=tlName(o.sequenceName);
  if(!confirm('Replace the current look, reusable layers, timeline, stage and flyer? Incoming project has '+(p.clips.length || moved.clips.length)+' clips and '+p.slots.length+' slots.')) return 'Open cancelled.';
  if(overviewOn) setOverview(false);
  flushPendingSave(); setPlaying(false); cancelXfade(); cancelMorph();
  stageReplay=stageCapture=null;
  tlStop(true); stageAt=stagePending=-1; tlSel=null; tlLane=null;
  const asTimeline=!p.clips.length;
  TL={v:2, name:asTimeline ? seqTitle : tlName(o.timeline.name), clips:asTimeline ? moved.clips : p.clips, lanes:p.lanes, ...p.marks}; musicMatch(); tlHead=tlClamp(+o.head||0,0,tlLength());
  const kept=!asTimeline && p.steps.length ? tlLibMerge([{name:seqTitle || 'Sequence from a project', steps:p.steps}]) : null;
  if(kept?.added) saveTlLib();
  STAGE.slots=p.slots; FLYER=p.flyer; flyerGen++;
  layerGroups=p.layerGroups;
  const pals=mergePals(p.gradients); saveUserPals();   // added to yours, never replacing them
  Object.assign(EXP,p.output);
  rackLoad(o.rack); rackSave();
  for(const k of Object.keys(GRADE)) GRADE[k]=tlClamp(+o.grade?.[k]||0,0,1);
  S.aspect=o.aspect; S.res=o.res; aspectSel.value=o.aspect; resSel.value=o.res;
  CUR_SCENE=-1; phase=0; hist=[]; histIdx=-1;
  setLayers(layersFromLook(p.current),p.current.active);
  studioEl('storageWarning').hidden=true;
  saveStage(); saveTl(); saveFlyer(); stageShow(); tlRender(); requestDraw();
  return 'Project opened.'+(kept?.last ? ` Its sequence is in Timeline → Saved as "${kept.last.name}".` : kept?.full ? ' There was no room to keep its sequence: delete a saved timeline and open it again.' : '')+tlNote(moved.left,'step')+palsNote(pals);
}
studioEl('saveProject').onclick = async ()=>{
  const data = JSON.stringify(projectData(),(k,v)=>k==='still'?'':v);
  const res = await saveFile('gradient-forms-project.json',new Blob([data],{type:'application/json'}));
  studioEl('projectStatus').textContent = res==='saved' ? 'Project downloaded' : 'Project not saved';
};
studioEl('openProject').onclick = ()=>studioEl('projectFile').click();
studioEl('autosave').checked=!!SETTINGS.autoProject;
studioEl('autosave').onchange=e=>{ SETTINGS.autoProject=e.target.checked; saveSettings(); scheduleProject(); };
studioEl('recoverProject').onclick=()=>{
  try{
    const backup=localStorage.getItem(RECOVERY_KEY);
    studioEl('projectStatus').textContent=backup ? openProject(JSON.parse(backup)) : 'No local backup yet.';
  }catch(e){ storageWarning(); }
};
studioEl('benchBtn').onclick=()=>openBenchmark();
studioEl('projectFile').onchange = async e=>{
  const f=e.target.files[0]; e.target.value='';
  if(!f) return;
  try{ studioEl('projectStatus').textContent=openProject(JSON.parse(await f.text())); }
  catch(err){ studioEl('projectStatus').textContent='Could not open file.'; }
};

studioEl('browse').onclick=()=>{
  const closed=document.body.classList.toggle('hideBrowser');
  studioEl('browse').setAttribute('aria-expanded',String(!closed)); resize();
};
studioEl('guideToggle').onclick=e=>{
  const on=studioEl('guides').hidden;
  studioEl('guides').hidden=!on;
  e.currentTarget.setAttribute('aria-pressed',String(on));
};
// Display rounded seconds, but keep beat-derived timing exact until explicitly edited.
const loopField=studioEl('loopSeconds'), halfLoop=studioEl('loopHalf'), doubleLoop=studioEl('loopDouble');
const [, ,loopMin,loopMax]=LOOP_DEF;
loopField.min=loopMin;
loopField.max=loopMax;
let editingLoop=null, shownLoop=null;
function loopLocked(){
  return !!(recording || (tlPlay && !tlPlay.cur));
}
function syncLoopControls(force=false){
  const seconds=masterLoop(), follows=tempoFollows(), locked=loopLocked() || follows;
  if(editingLoop && (locked || editingLoop!==LAYERS[0].st.g)){ editingLoop=null; force=true; }
  if(!editingLoop && (force || shownLoop!==seconds)){
    loopField.value=String(+seconds.toFixed(3));
    shownLoop=seconds;
  }
  if(loopField.disabled!==locked){
    loopField.disabled=studioEl('barsApply').disabled=locked;
    loopField.title=follows ? 'The loop follows the tempo. Turn that off under Tempo to set it here' : locked ? 'Stop the timeline or select a clip to edit timing' : 'Main loop length in seconds';
  }
  const halfDisabled=locked || seconds/2<loopMin, doubleDisabled=locked || seconds*2>loopMax;
  if(halfLoop.disabled!==halfDisabled) halfLoop.disabled=halfDisabled;
  if(doubleLoop.disabled!==doubleDisabled) doubleLoop.disabled=doubleDisabled;
}
function setLoopSeconds(seconds){
  editingLoop=null;
  if(!loopLocked() && Number.isFinite(seconds) && seconds>=loopMin && seconds<=loopMax && seconds!==masterLoop()){
    flushPendingSave();
    cancelMorph();
    LAYERS[0].st.g.loop=seconds;
    refreshSliders(); saveHash(); requestDraw();
  }
  syncLoopControls(true);
}
loopField.oninput=()=>{ editingLoop=LAYERS[0].st.g; };
loopField.onchange=()=>{
  if(editingLoop!==LAYERS[0].st.g){ syncLoopControls(true); return; }
  const seconds=loopField.valueAsNumber;
  if(!(seconds>=loopMin && seconds<=loopMax)) alertBox('Enter a loop between '+loopMin+' and '+loopMax+' seconds.');
  setLoopSeconds(seconds);
};
loopField.onblur=()=>{ editingLoop=null; syncLoopControls(true); };
loopField.onkeydown=e=>{
  if(e.key==='Escape' || e.key==='Enter'){
    e.preventDefault();
    if(e.key==='Escape'){ editingLoop=null; syncLoopControls(true); }
    else if(editingLoop) loopField.onchange();
    loopField.blur();
  }
};
halfLoop.onclick=()=>setLoopSeconds(masterLoop()/2);
doubleLoop.onclick=()=>setLoopSeconds(masterLoop()*2);
studioEl('bpm').addEventListener('change',()=>typedTempo(studioEl('bpm')));
studioEl('barsApply').onclick=()=>{
  const bpm=+studioEl('bpm').value, bars=+studioEl('bars').value, seconds=240*bars/bpm;
  if(!(bpm>=30 && bpm<=300 && bars>0 && seconds>=loopMin && seconds<=loopMax)){
    alertBox('Choose 30–300 BPM and a loop between '+loopMin+' and '+loopMax+' seconds.'); return;
  }
  setLoopSeconds(seconds);
};

function toggleBlackout(){
  const dark=canvas.style.opacity!=='0';
  canvas.style.opacity=dark?'0':'1';
  if(outCtx) outCtx.canvas.style.opacity=canvas.style.opacity;
  studioEl('blackout')?.setAttribute('aria-pressed',String(dark));
  document.body.classList.toggle('blackout',dark);
  requestDraw();
}

function editClipTiming(c, focusKey){
  setPlaying(false);
  const d=document.createElement('dialog');
  d.className='timingDialog';
  d.innerHTML=`<form><h2>Clip timing</h2>
    <div class="timingFields"><label>Start (s)<input type="number" min="0" step=".01" required value="${c.start}"></label>
    <label>Duration (s)<input type="number" min=".5" step=".01" required value="${tlTime(c.end-c.start)}"></label>
    <label>Offset (s)<input type="number" min="0" max="3600" step=".01" required value="${c.off}"></label>
    <label title="From the lanes below, or black on the lowest lane playing">Fade in (s)<input type="number" min="0" max="3600" step=".01" required value="${c.fadeIn}"></label>
    <label title="To the lanes below, or black on the lowest lane playing">Fade out (s)<input type="number" min="0" max="3600" step=".01" required value="${c.fadeOut}"></label></div>
    ${tlEdgeMet(c,'l') || tlEdgeMet(c,'r') ? '<p>Where this clip overlaps another on its lane, their transition plays instead of the fade.</p>' : ''}
    <h3>Keyframes</h3><p>Time in seconds from the clip start. Each curve leads to the next key. Values hold outside the keys. To key any other slider, put this clip on screen, right-click the slider and choose <b>Add keyframe</b>.</p>
    <div class="keyRows"></div><div class="btns"><select class="addWhat" aria-label="Active layer property"><option value="opacity">Opacity</option><option value="scale">Scale</option><option value="hue">Palette phase</option></select><button type="button" class="addPoint">+ Key at playhead</button></div>
    <div class="btns end"><button type="button" class="cancelEdit">Cancel</button><button class="primary">Apply</button></div></form>`;
  const form=d.querySelector('form'), rows=d.querySelector('.keyRows');
  // one group per keyed control, with a line for each of its keys
  const shown=new Map(), at=()=>tlClamp(tlHead,c.start,c.end)-c.start+c.off;
  function group(k){
    const id=(k.layer||'')+':'+k.key;
    if(shown.has(id)) return shown.get(id);
    const layer=c.look.layers.find(l=>l.keyId===k.layer), info=k.layer ? keyInfo(layer.st.scene,k.key) : null;
    const [min,max]=info ? [info.min,info.max] : keyLimits[k.key], name=esc(keyName(c,k));
    const box=document.createElement('section');
    box.className='keyTrack';
    box.innerHTML=`<header><strong>${name}</strong><button type="button" aria-label="Add a ${name} key at the playhead">+ Key</button></header>`;
    const g={box, add(k){
      const row=document.createElement('div');
      row.className='keyRow';
      row.innerHTML=`<input aria-label="${name}: time" type="number" required step=".01" value="${tlTime(k.t-c.off)}">
        <input aria-label="${name}: value" type="number" required min="${min}" max="${max}" step="${info?.whole ? 1 : 'any'}" value="${+k.v.toFixed(4)}">
        <select aria-label="${name}: curve"${info?.hold ? ' disabled title="This setting can only hold"' : ''}><option value="linear">Linear</option><option value="smooth">Smooth</option><option value="hold">Hold</option></select>
        <button type="button" aria-label="Remove this ${name} key">×</button>`;
      const [,,ease,remove]=row.children;
      ease.value=k.ease;
      remove.onclick=()=>{ row.remove(); if(!box.querySelector('.keyRow')){ box.remove(); shown.delete(id); } };
      row.readKey=()=>({key:k.key,layer:k.layer,t:+row.children[0].value+(+form.querySelectorAll('.timingFields input')[2].value),v:+row.children[1].value,ease:ease.value});
      box.appendChild(row);
      return row;
    }};
    box.querySelector('header button').onclick=()=>{
      const keys=[...box.querySelectorAll('.keyRow')].map(r=>r.readKey()).sort((a,b)=>a.t-b.t);
      g.add({key:k.key,layer:k.layer,t:at(),v:keyValue(keys,at()),ease:keys[keys.length-1].ease}).children[1].focus();
    };
    shown.set(id,g); rows.appendChild(box);
    return g;
  }
  const add=k=>group(k).add(k);
  for(const k of c.keys||[]){
    const row=add(k);
    if(k===focusKey){ row.classList.add('focus'); setTimeout(()=>{ row.scrollIntoView({block:'nearest'}); row.children[1].focus(); }); }
  }
  d.querySelector('.addPoint').onclick=()=>{ const key=d.querySelector('.addWhat').value; add({t:at(),key,v:key==='hue'?0:1,ease:'smooth'}); };
  d.querySelector('.cancelEdit').onclick=()=>d.close();
  form.onsubmit=e=>{
    e.preventDefault();
    const [start,len,off,fadeIn,fadeOut]=[...form.querySelectorAll('.timingFields input')].map(el=>+el.value);
    if(start+len>TL_LONGEST){ alert('Clip must end within one hour.'); return; }
    c.start=start; c.end=tlTime(start+len); c.off=off;
    c.fadeIn=tlTime(Math.min(fadeIn,len)); c.fadeOut=tlTime(Math.min(fadeOut,len));
    const live=tlPlay && tlPlay.cur===c;
    if(live) histBase();
    c.keys=cleanKeys([...rows.querySelectorAll('.keyRow')].map(row=>row.readKey()),c.look);
    if(live) histRecord();
    tlSort(); saveTl(); tlSeek(tlClamp(tlHead,c.start,c.end-.01)); tlRender(); d.close();
  };
  d.onclose=()=>{ d.remove(); tlDock?.focus({preventScroll:true}); }; document.body.appendChild(d); d.showModal();
}

// Fixed 10 ms windows keep modulation independent of the encoder frame rate.
// At least `seconds` long: past the end of the file is silence. hits counts the beats so far.
async function bakeBands(buffer, seconds=0){
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  const rate=buffer.sampleRate, pole=f=>1-Math.exp(-2*Math.PI*f/rate);
  const low=pole(150), mid=pole(2000), high=pole(9000), dc=pole(20);
  let a=0,b=0,c=0,d=0,last=0,beat=0,hit=-20,hits=0; const gain=audioGain();   // the same sensitivity as live
  const length=Math.max(buffer.length,Math.ceil(seconds*rate));
  const frames=[], peaks=[.025,.025,.025,.025], env=[0,0,0,0];
  for(let i=0;i<Math.ceil(length*100/rate);i++){
    const start=Math.floor(i*rate/100), end=Math.min(length,Math.floor((i+1)*rate/100));
    const sum=[0,0,0,0];
    for(let j=start;j<end;j++){
      let x=0;
      if(j<buffer.length) for(const channel of channels) x+=channel[j]/channels.length;
      a+=dc*(x-a); b+=low*(x-b); c+=mid*(x-c); d+=high*(x-d);
      sum[0]+=(b-a)**2; sum[1]+=(c-b)**2; sum[2]+=(d-c)**2; sum[3]+=x*x;
    }
    for(let k=0;k<4;k++){
      const rms=Math.sqrt(sum[k]/(end-start));
      peaks[k]=Math.max(.025,rms,peaks[k]*.9975);
      const target=rms/peaks[k];
      env[k]+=(target-env[k])*(target>env[k] ? .33 : .058);
    }
    beat*=.932;
    if((env[0]-last)*gain>.1 && i-hit>=12){ hit=i; beat=gained(1,gain); hits++; }
    last=env[0];
    frames.push({aBass:gained(env[0],gain),aMid:gained(env[1],gain),aTreble:gained(env[2],gain),aLevel:gained(env[3],gain),aOnset:beat,hits});
    if(i%500===0){ await yieldUI(); if(exportJob.cancel) break; }
  }
  return frames;
}

function variationRng(seed){
  let state=seed>>>0;
  return ()=>{ state=(Math.imul(1664525,state)+1013904223)>>>0; return state/4294967296; };
}
// Keep the last complete set until its replacement is ready. A failed
// shader or canvas allocation must not leave a partial sheet to download.
function proofFrames(container){
  if(!glReady() || recording || overviewOn){ alertBox('Open a single WebGL preview before proofing.'); return; }
  const w=canvas.width,h=canvas.height,box=flyerBoxes, saved=LAYERS.map(l=>l.st.aspect);
  const items=document.createDocumentFragment(), frames=[], filename=fileBase()+'-proofs.png';
  const now=performance.now()/1000;
  try{
    // a layer can be shown in one format only, so ask each of them what it draws
    const ids=[...aspectSel.options].flatMap(option=>{
      VIEW=[+option.value,1];
      try{ return scenesInUse().concat(xfScenes(),tlOverScenes()); }finally{ VIEW=null; }
    }).concat(scenesInUse());
    finishProgramsNow(ids);
    if(ids.some(id=>!progCache[id])) throw new Error('Required shader unavailable');
    for(const option of aspectSel.options){
      const ar=+option.value;
      for(const layer of LAYERS) layer.st.aspect=ar;
      canvas.width=Math.round(420*Math.min(1,ar)); canvas.height=Math.round(420/Math.max(1,ar));
      AUTO_DETAIL=false;
      draw(phase,now);
      const still=document.createElement('canvas');
      still.width=canvas.width; still.height=canvas.height;
      still.getContext('2d').drawImage(canvas,0,0);
      const item=document.createElement('button');
      const nearEdge=flyerActive() && flyerBoxes.some(b=>b.x<.05*canvas.width || b.y<.05*canvas.height || b.x+b.w>.95*canvas.width || b.y+b.h>.95*canvas.height);
      const label=option.textContent+(nearEdge?' · check margins':'');
      frames.push({still,label,nearEdge});
      item.append(still,label);
      if(nearEdge) item.className='nearEdge';
      item.onclick=()=>{ aspectSel.value=option.value; aspectSel.onchange(); };
      items.appendChild(item);
    }
    container.replaceChildren(items);
    return {frames,filename};
  }finally{
    AUTO_DETAIL=true;
    LAYERS.forEach((l,i)=>l.st.aspect=saved[i]);
    canvas.width=w; canvas.height=h; flyerBoxes=box; flyerKey=''; requestDraw();
  }
}
function proofSheet(frames){
  const sheet=document.createElement('canvas');
  const gap=20, cell=460, row=500;
  sheet.width=2*cell+3*gap;
  sheet.height=Math.ceil(frames.length/2)*(row+gap)+gap;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#101217';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.textAlign='center';
  ctx.font='bold 20px system-ui, sans-serif';
  frames.forEach(({still,label,nearEdge},i)=>{
    const x=gap+(i%2)*(cell+gap), y=gap+Math.floor(i/2)*(row+gap);
    ctx.fillStyle='#20232b';
    ctx.fillRect(x,y,cell,row);
    ctx.drawImage(still,x+(cell-still.width)/2,y+(cell-still.height)/2);
    ctx.fillStyle=nearEdge?'#ffbf79':'#f3f5fa';
    ctx.fillText(label,x+cell/2,y+478);
  });
  return sheet;
}
studioEl('studioTools').onclick=()=>{
  const old=studioEl('studioDrawer');
  if(old){ old.remove(); return; }
  const drawer=document.createElement('section');
  drawer.id='studioDrawer';
  drawer.innerHTML=`<button class="closeTools" aria-label="Close finish and proofs">×</button>
    <h2>Output finish</h2><p>Applied below flyer type. Saved in the project.</p>
    <div class="gradeRows"></div><button class="clearGrade">Reset finish</button>
    <h2>Preview</h2>
    <label>Reduce flashes<input class="reduceFlash" type="checkbox" ${SETTINGS.reduceFlash?'checked':''}></label>
    <p>Mutes Strobe intensity and brightness modulation in preview only. Other scenes may still flash.</p>
    <h2>Frame proofs</h2><button class="proof" id="previewProofs">Preview four formats</button>
    <button id="saveProofs" disabled>Save sheet PNG</button>
    <div class="hint" role="status" id="proofStatus"></div>
    <p>Click a proof to apply its format. Rendering proofs restarts trails.</p><div class="proofs"></div>`;
  document.body.appendChild(drawer);
  const q=s=>drawer.querySelector(s);
  q('.closeTools').onclick=()=>drawer.remove();
  q('.reduceFlash').onchange=e=>{ SETTINGS.reduceFlash=e.target.checked; saveSettings(); requestDraw(); };
  for(const [key,name] of [['black','Black point'],['shoulder','Highlights'],['dither','Dither']]){
    const label=document.createElement('label');
    label.innerHTML=name+' <input type="range" min="0" max="1" step=".01" value="'+GRADE[key]+'">';
    const input=label.querySelector('input');
    input.oninput=()=>{ GRADE[key]=+input.value; requestDraw(); };
    q('.gradeRows').appendChild(label);
  }
  q('.clearGrade').onclick=()=>q('.gradeRows').querySelectorAll('input').forEach(i=>{i.value=0;i.oninput();});
  const preview=q('#previewProofs'), save=q('#saveProofs'), status=q('#proofStatus');
  let proofs;
  preview.onclick=()=>{
    try{
      const next=proofFrames(q('.proofs'));
      if(!next) return;
      proofs=next;
      save.disabled=false;
      status.textContent='Save the displayed proofs. Preview again after edits.';
    }catch(e){
      status.textContent='Preview failed. '+(proofs?'Previous proofs kept. ':'')+e.message;
    }
  };
  save.onclick=async()=>{
    if(!proofs || save.disabled) return;
    preview.disabled=save.disabled=true;
    status.textContent='Preparing sheet…';
    try{
      const sheet=proofSheet(proofs.frames);
      const blob=await new Promise(resolve=>sheet.toBlob(resolve,'image/png'));
      if(!blob) throw new Error('PNG encoding failed.');
      const result=await saveFile(proofs.filename,blob);
      status.textContent=result==='saved'?'Download requested.':result==='declined'?'Save cancelled.':'Could not save the sheet.';
    }catch(e){
      status.textContent='Could not save the sheet. '+e.message;
    }finally{
      preview.disabled=save.disabled=false;
    }
  };
};

// One opt-in local checkpoint. Keep the last good copy if storage is full.
const RECOVERY_KEY='gradientForms.project.v1';
let recoveryTimer;
function scheduleProject(){
  clearTimeout(recoveryTimer);
  if(!SETTINGS.autoProject) return;
  recoveryTimer=setTimeout(()=>{
    if(recording){ scheduleProject(); return; }
    try{
      localStorage.setItem(RECOVERY_KEY,JSON.stringify(projectData(false),(k,v)=>k==='still'?'':v));
      studioEl('projectStatus').textContent='Backup saved locally';
    }catch(e){ storageWarning(); }
  },1200);
}
document.addEventListener('input',e=>{
  if(e.target.closest('#studioDrawer .gradeRows')) scheduleProject();
});
document.addEventListener('click',e=>{
  if(e.target.closest('.clearGrade')) scheduleProject();
  if(window.innerWidth<=980 && e.target.closest('#presets li[role=button], #scGroups .bank button') && !document.body.classList.contains('hideBrowser')) studioEl('browse').click();
});
