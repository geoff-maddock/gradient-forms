// The builder edits normal layers. The shelf holds just the figure, so a
// saved character can move between scenes without bringing its scenery.
let figureNameDraft='';
const FIGURE_KEY = 'gradientForms.characters.v1';
const isFigureLayer = l => ['boneOracle','thornWings','relicBearer'].includes(l?.st?.scene) &&
  !(l.st.scene==='relicBearer' && l.st.p.solo);
function readCharacters(){
  try{
    const list=JSON.parse(localStorage.getItem(FIGURE_KEY)||'[]');
    return list.filter(e=>typeof e?.name==='string' && Array.isArray(e.layers) &&
      e.layers.every(l=>isFigureLayer(l) && l.st.p && l.st.pal && l.st.g) &&
      e.layers.filter(l=>l.st.scene==='boneOracle').length===1);
  }catch(e){ return []; }
}
function figureLayer(vis, p={}, preset=0){
  return layerFromDef({vis,p,preset,...BOTTOM,bg:{mode:2}});
}
// When a standalone opaque character gains a layer underneath, retain
// its old ground on the new bottom layer so the inserted part is visible.
function behindFigure(layer,front){
  if(front && !front.lock && front.st.bg.mode!==2){
    layer.st.bg=clone(front.st.bg);
    front.st.bg.mode=2;
    if(front===LAYERS[0]) layer.st.g.loop=front.st.g.loop;
  }
}
function figureCommit(list, selected){
  placeCamera(list,LAYERS[0]?.camera);
  CUR_SCENE=-1;
  setLayers(list, Math.max(0,list.indexOf(selected)));
  requestDraw();
}
function insertFigure(parts,keepPlacement=false){
  // Preserve all non-character layers in their existing order. Use the
  // torso slot, or put a new character immediately under finishing effects.
  const old=LAYERS.find(l=>l.st.scene==='boneOracle');
  // Gallery figures have a shared origin. Imported figures keep their saved layout.
  if(old && keepPlacement){
    for(const l of parts) Object.assign(l,{x:old.x,y:old.y,scale:old.scale});
  }
  const keep=l=>!old || !isFigureLayer(l);
  const list=LAYERS.filter(keep);
  if(old && isFigureLayer(LAYERS[0])){
    parts[0].st.bg=clone(LAYERS[0].st.bg);
    parts[0].st.g.loop=masterLoop();
  }
  let slot=old ? LAYERS.slice(0,LAYERS.indexOf(old)).filter(keep).length : list.length;
  if(!old) while(slot>1 && (isFx(list[slot-1].st.scene) || list[slot-1].st.scene==='phantomAir')) slot--;
  list.splice(slot,0,...parts);
  figureCommit(list,parts.find(l=>l.st.scene==='boneOracle'));
}
// A local version of the canvas X–Y gesture. Keep the user's canvas mapping
// independent until they explicitly choose to play the whole frame.
const REVEAL_AXES=['stage','maw'];
function revealPad(sec,body){
  const pad=document.createElement('div');
  pad.id='revealPad';
  pad.tabIndex=body.lock?-1:0;
  pad.setAttribute('role','group');
  pad.setAttribute('aria-label','Manual reveal pad. Left and right change reveal, up and down change jaw extension.');
  pad.setAttribute('aria-disabled',String(body.lock));
  pad.innerHTML='<span>↑ Jaw</span><span>Reveal →</span><i></i><output></output>';
  sec.appendChild(pad);
  const p=body.st.p;
  const readout=pad.querySelector('output');
  function sync(){
    pad.style.setProperty('--rx',p.stage*100+'%');
    pad.style.setProperty('--ry',(1-p.maw)*100+'%');
    readout.textContent=Math.round(p.stage*100)+'% / '+Math.round(p.maw*100)+'%';
  }
  sync();
  sliderReg.push({obj:p,id:'stage',r:pad,set:sync});
  const st=body.st;
  const row=document.createElement('div');
  row.className='btns';
  sec.appendChild(row);
  let armed=false, samples=null;
  function control(id,text,fn){
    const b=document.createElement('button');
    b.id=id; b.textContent=text; b.disabled=body.lock; b.onclick=fn;
    row.appendChild(b);
    return b;
  }
  const arm=control('recordReveal','Record drag',()=>{
    armed=!armed;
    arm.textContent=armed?'Cancel recording':'Record drag';
    arm.setAttribute('aria-pressed',String(armed));
    pad.classList.toggle('armed',armed);
  });
  const play=control('playReveal','',()=>{
    flushPendingSave();
    st.revealTrack.play=!st.revealTrack.play;
    updateTrack(); requestDraw(); saveHash();
  });
  const clear=control('clearReveal','Clear path',()=>{
    flushPendingSave();
    delete st.revealTrack;
    updateTrack(); requestDraw(); saveHash();
  });
  function trace(points){
    if(!points){ pad.querySelector('svg')?.remove(); return; }
    let line=pad.querySelector('polyline');
    if(!line){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 100 100');
      svg.setAttribute('preserveAspectRatio','none');
      line=document.createElementNS(svg.namespaceURI,'polyline');
      svg.appendChild(line); pad.prepend(svg);
    }
    line.setAttribute('points',points.map(([x,y])=>100*x+','+100*(1-y)).join(' '));
  }
  function updateTrack(){
    const track=st.revealTrack;
    play.hidden=clear.hidden=!track;
    play.textContent=track?.play?'Stop loop':'Play loop';
    trace(track && Array.from({length:track.points.length/2},(_,i)=>track.points.slice(2*i,2*i+2)));
  }
  updateTrack();
  function manual(){
    if(st.revealTrack?.play){ st.revealTrack.play=false; updateTrack(); }
  }
  sync.manual=manual;
  if(body.lock) return sync;
  let gesture=null, pointer=null, before=null;
  const current=()=>pad.isConnected && !body.lock && LAYERS.includes(body) ? body.st : null;
  function move(e){
    if(!gesture || e.pointerId!==pointer) return;
    const r=pad.getBoundingClientRect();
    if(r.width && r.height) gesture.apply(s=>{
      mouseXYApply(s,REVEAL_AXES,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
      if(samples){
        if(samples.length>=512) samples=samples.filter((_,i)=>i%2===0);
        samples.push([e.timeStamp,p.stage,p.maw]);
        trace(samples.map(([,x,y])=>[x,y]));
      }
    });
  }
  pad.addEventListener('pointerdown',e=>{
    if(e.button!==0 || gesture || !current()) return;
    e.preventDefault();
    pad.focus({preventScroll:true});
    pad.setPointerCapture(e.pointerId);
    flushPendingSave();
    cancelMorph();
    pointer=e.pointerId;
    before={stage:p.stage,maw:p.maw,play:st.revealTrack?.play};
    arm.disabled=play.disabled=clear.disabled=true;
    gesture=mouseGesture(st,false,saveHash,mouseRefresh,current,()=>JSON.stringify([p,st.revealTrack]));
    manual();
    if(armed){ samples=[]; arm.textContent='Recording…'; }
    move(e);
  });
  pad.addEventListener('pointermove',move);
  function end(e){
    if(!gesture || pointer!==e.pointerId) return;
    const g=gesture;
    arm.disabled=play.disabled=clear.disabled=body.lock;
    if(e.type!=='pointerup' || (samples && samples.length<2)){
      // An interrupted gesture or a tap while armed must leave no undo entry.
      p.stage=before.stage; p.maw=before.maw;
      if(st.revealTrack) st.revealTrack.play=before.play;
      if(current()) mouseRefresh();
    }else if(samples && current()){
      samples.push([e.timeStamp,p.stage,p.maw]);
      st.revealTrack={points:sampleRevealPath(samples),play:true};
    }
    if(samples){ samples=null; arm.click(); }
    gesture=null; pointer=null; before=null;
    updateTrack(); requestDraw();
    g.end();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture']) pad.addEventListener(event,end);
  pad.onkeydown=e=>{
    const step=e.shiftKey ? .01 : .05;
    const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
    if(gesture || !delta || !current()) return;
    e.preventDefault(); e.stopPropagation(); cancelMorph();
    manual();
    mouseXYApply(body.st,REVEAL_AXES,p.stage+delta[0],1-p.maw-delta[1]);
    mouseRefresh(); saveHashSoon();
  };
  return sync;
}
// Place the ensemble in frame coordinates, preserving offsets from the torso.
function buildFigurePlacement(){
  const box=document.getElementById('figurePlacement');
  if(!box) return;
  const parts=LAYERS.filter(isFigureLayer);
  const bodies=parts.filter(l=>l.st.scene==='boneOracle');
  const body=bodies[0], locked=parts.some(l=>l.lock);
  box.className='btns';
  adv(box,parts.length>0);
  box.replaceChildren();
  function action(label,fn,disabled=false){
    const b=document.createElement('button');
    b.textContent=label; b.disabled=disabled; b.onclick=fn;
    box.appendChild(b);
  }
  action(body?'Edit character':'Character builder',()=>{
    const d=document.getElementById('characterBuilder').closest('details');
    d.open=true;
    d.scrollIntoView({block:'start'});
  });
  if(bodies.length!==1 || parts.length===LAYERS.length) return;
  const placement=document.createElement('select');
  placement.id='figurePlace';
  placement.setAttribute('aria-label','Place whole character');
  placement.disabled=locked;
  for(const label of ['Place character…','Left accent','Centre','Right accent']) placement.add(new Option(label));
  box.appendChild(placement);
  placement.onchange=()=>{
    const side=placement.selectedIndex-2;
    if(locked || !placement.selectedIndex) return;
    const {x,y,scale}=placeOf(body), ratio=(side ? .46 : 1)/scale;
    const moves=parts.map(placeOf).map(l=>({scale:l.scale*ratio,x:side*.52+(l.x-x)*ratio,y:(side?-.14:0)+(l.y-y)*ratio}));
    if(moves.some(m=>m.scale<.1 || m.scale>3 || Math.abs(m.x)>2 || Math.abs(m.y)>2)){
      placement.selectedIndex=0;
      placement.options[0].text='Fit to frame first';
      return;
    }
    flushPendingSave();
    placesOf(parts).forEach((l,i)=>Object.assign(l,moves[i]));
    figureCommit(LAYERS,body);
  };
  const rest=LAYERS.filter(l=>!isFigureLayer(l));
  action('Remove character',()=>{
    flushPendingSave();
    const loop=masterLoop();
    if(rest[0]!==LAYERS[0]) rest[0].st.g.loop=loop;
    figureCommit(rest,rest.includes(LAYERS[ACTIVE]) ? LAYERS[ACTIVE] : rest[0]);
  },locked || !rest.some(l=>!isFx(l.st.scene)) || (rest[0].lock && rest[0].st.g.loop!==masterLoop()));
}

function buildCharacterSection(){
  const hasBody=LAYERS.some(l=>l.st.scene==='boneOracle');
  const sec=section('Character builder',hasBody);
  sec.id='characterBuilder';
  adv(sec.parentNode,LAYERS.some(isFigureLayer));
  renderCharacterControls(sec);
}
function refreshCharacterControls(){
  const sec=document.getElementById('characterBuilder');
  if(sec) renderCharacterControls(sec);
  buildFigurePlacement();
}
function renderCharacterControls(sec){
  const parts=LAYERS.filter(isFigureLayer);
  const bodies=parts.filter(l=>l.st.scene==='boneOracle'), body=bodies[0];
  const arms=parts.filter(l=>l.st.scene==='relicBearer');
  const wings=parts.filter(l=>l.st.scene==='thornWings');
  const land=LAYERS.filter(l=>l.st.scene==='underworld');
  const shelf=readCharacters();
  // Rebuilding after a lock or tab change must not retain detached sliders.
  for(let i=sliderReg.length-1;i>=0;i--){
    if(sliderReg[i].r && sec.contains(sliderReg[i].r)) sliderReg.splice(i,1);
  }
  sec.replaceChildren();
  const node=(tag,parent,cls,text)=>{
    const el=document.createElement(tag);
    el.className=cls; el.textContent=text; parent.appendChild(el); return el;
  };
  // Keep navigation local to the builder, independent of the panel tabs.
  let target=sec;
  const groups=new Map();
  const nav=node('div',sec,'charNav','');
  const jump=node('select',nav,'','');
  jump.id='charJump';
  jump.setAttribute('aria-label','Jump to character controls');
  jump.add(new Option('Jump to…',''));
  const prefs=SETTINGS.characterGroups ||= {};
  function remember(id,open){
    if(prefs[id]===open) return;
    prefs[id]=open; saveSettings();
  }
  function group(id,title,initial=false){
    const d=node('details',sec,'charGroup','');
    d.id='charGroup-'+id;
    const summary=node('summary',d,'',title);
    d.open=prefs[id] ?? initial;
    d.ontoggle=()=>{ if(d.isConnected) remember(id,d.open); };
    groups.set(id,d);
    jump.add(new Option(title,id));
    target=node('div',d,'charContent','');
    return summary;
  }
  jump.onchange=()=>{
    const d=groups.get(jump.value);
    if(!d) return;
    jump.value='';
    d.open=true;
    remember(d.id.slice(10),true);
    d.firstElementChild.focus({preventScroll:true});
    d.scrollIntoView({block:'start'});
  };
  const hint=text=>node('div',target,'hint',text);
  const buttons=()=>node('div',target,'btns','');
  function button(row,id,text,click,disabled=false){
    const el=node('button',row,'',text);
    el.id=id; el.disabled=disabled; el.onclick=click;
    return el;
  }
  function choice(id,label,values,value,onchange,disabled=false){
    const row=node('label',target,'charChoice',label);
    const menu=node('select',row,'','');
    menu.id=id; menu.disabled=disabled;
    values.forEach((v,i)=>menu.add(new Option(v,String(i))));
    menu.value=String(value);
    menu.onchange=()=>onchange(+menu.value);
    return menu;
  }
  function parameter(l,key,label,id){
    const def=SCENES[l.st.scene].params.find(d=>d[0]===key);
    const labels=modeOptions(def).opts;
    choice(id,label,labels,l.st.p[key],v=>{
      if(l.lock) return;
      flushPendingSave(); l.st.p[key]=v; l.on=true;
      figureCommit(LAYERS,l);
    },l.lock);
  }
  if(bodies.length>1){
    nav.remove();
    hint('This scene has several bodies. Edit them separately in Layers, or keep one Bone oracle to use the builder.');
    return;
  }
  const locked=parts.some(l=>l.lock);
  button(nav,'charFold','Collapse all',()=>{
    for(const [id,d] of groups){ d.open=false; remember(id,false); }
  });
  const gallery=group('gallery','Choose a character',true);
  node('small',gallery,'',String(COVEN.length+NIGHT_COURT.length));
  const collections=[
    ['Hooded coven',COVEN,covenFigure,'charCoven'],
    ['Night court',NIGHT_COURT,nightCourtFigure,'charCourt']
  ];
  const tabs=node('div',target,'seg','');
  const grid=node('div',target,'charGrid','');
  function showCollection(index){
    const [,entries,make]=collections[index];
    grid.replaceChildren();
    [...tabs.children].forEach((tab,i)=>{
      tab.classList.toggle('on',i===index);
      tab.setAttribute('aria-pressed',String(i===index));
    });
    entries.forEach(([name],i)=>{
      const tile=button(grid,'charTile'+i,'',()=>{
        if(body && locked) return;
        flushPendingSave(); insertFigure(make(i),true);
        document.getElementById(tile.id)?.focus({preventScroll:true});
      },!!body && locked);
      const image=node('span',tile,'charPortrait','');
      image.style.backgroundPosition=(100*i/(entries.length-1))+'% '+(100*index)+'%';
      node('span',tile,'charCaption',name);
    });
  }
  collections.forEach(([label],i)=>button(tabs,'charCollection'+i,label,()=>{
    SETTINGS.characterCollection=i; saveSettings(); showCollection(i);
  }));
  showCollection(SETTINGS.characterCollection===1?1:0);
  // Both lists remain available for keyboard selection by name.
  const lists=node('details',target,'charLists','');
  node('summary',lists,'','Choose by name');
  const galleryContent=target;
  target=lists;
  for(const [label,entries,make,id] of collections){
    choice(id,label,['Choose…',...entries.map(d=>d[0])],0,v=>{
      if(!v || (body && locked)) return;
      flushPendingSave(); insertFigure(make(v-1),true);
    },!!body && locked);
  }
  target=galleryContent;
  button(buttons(),'charExtreme','Randomise extreme villain',()=>{
    if(locked) return;
    flushPendingSave();
    insertFigure(extremeVillain(body?.st.p.seal));
  },locked);
  if(!body){
    hint('Add a figure over the current look. Your existing layers stay in place.');
    button(buttons(),'charAdd','Add character',()=>{
      flushPendingSave();
      const fresh=[figureLayer('boneOracle',{size:.83,height:.18,cloak:1,horn:.41})];
      if(!arms.length) fresh.push(figureLayer('relicBearer',{attach:1,side:2,lift:.28},5));
      insertFigure(fresh);
    });
  }else{
    group('shape','Body & clothing',true);
    const top=buttons();
    button(top,'charRandom','Randomise character',()=>{
      flushPendingSave();
      const pick=n=>Math.floor(Math.random()*n);
      for(const l of parts){
        if(l.lock) continue;
        const p=l.st.p;
        if(l===body){
          if(p.cowl){
            p.cowl=1+pick(3); p.regalia=pick(4); p.eyes=pick(4);
            p.drama=.35+.65*Math.random(); p.fray=Math.random(); p.jewels=Math.random();
            p.body=pick(4); p.cloak=1; p.horn=0;
            continue;
          }
          p.face=(p.face+1+pick(6))%7; p.body=pick(4);
          p.horn=p.face===0 ? .22+Math.random()*.25 : 0;
          p.crest=.2+Math.random()*.29; p.cloak=1; p.veil=0;
        }else if(l.st.scene==='thornWings') p.kind=pick(3);
        else {
          p.item=pick(9); p.action=pick(3);
          p.reach=.46+Math.random()*.2;
          p.swing=.08+Math.random()*.25;
        }
      }
      figureCommit(LAYERS,body);
    },parts.every(l=>l.lock));
    button(top,'charPose','Pose with mouse',()=>{
      setActiveLayer(LAYERS.indexOf(body));
      figureStack=LAYERS;
      setMouseMode('drag'); setTab('look');
      const d=panel.querySelector('details[data-title="Mouse over the image"]');
      if(d){ d.open=true; d.scrollIntoView({block:'nearest'}); }
    },locked || parts.length<2);
    button(buttons(),'charFit','Fit to frame',()=>{
      if(locked) return;
      flushPendingSave();
      fitVillain(parts,S.aspect);
      for(const l of parts) clearFormat(l,editFormat());
      figureCommit(LAYERS,body);
    },locked).title='Centre the figure and reset its layer positions, scales and zoom for this aspect ratio';
    parameter(body,'cowl','Hood','charHood');
    if(body.st.p.cowl){
      parameter(body,'eyes','Gaze','charEyes');
      parameter(body,'regalia','Headdress','charRegalia');
      parameter(body,'cuirass','Armour','charArmour');
      parameter(body,'cape','Cape','charCape');
      const shape=target;
      group('transform','Transformation',body.st.p.ritual===3);
      const transform=target;
      parameter(body,'mutation','Mutation','charMutation');
      parameter(body,'ritual','Transform','charRitual');
      const mode=body.st.p.ritual;
      const castOnBeat=body.st.p.familiar && body.st.p.trigger===2;
      const beats=buttons();
      if(mode!==4 || (body.st.p.familiar && !castOnBeat)){
        button(beats,'charBindBeat',body.st.p.familiar?'Reveal and cast on beat':'Reveal on beat',()=>{
          flushPendingSave();
          remember('transform',true);
          body.st.p.ritual=4;
          if(body.st.p.familiar) body.st.p.trigger=2;
          body.on=true;
          figureCommit(LAYERS,body);
        },body.lock);
      }
      if(mode===4 || castOnBeat){
        button(beats,'charTestBeat','Test beat',()=>previewBeat(body.st),!body.on);
        hint('Test a single hit without sound. For live beats, start a microphone or audio file in Motion.');
      }
      const timing=mode===3?['stage']:mode===1 || mode===2?['cycles']:[];
      if(mode>=2) parameter(body,'face','Behind hood','charFace');
      let syncPad;
      if(mode===3){
        syncPad=revealPad(target,body);
        hint('Click Record drag, then draw on the pad. Release to loop the gesture. Drag again to pose manually.');
        button(buttons(),'charPlayXY','Set canvas X–Y to reveal + jaw',()=>{
          flushPendingSave();
          syncPad.manual(); saveHash();
          setActiveLayer(LAYERS.indexOf(body));
          SETTINGS.mouseXY.boneOracle=REVEAL_AXES.slice();
          setMouseMode('xy');
        },body.lock);
        hint('Drag right to transform, up to extend the jaw. Arrow keys adjust the pad. The canvas button replaces the Bone oracle X–Y pair.');
      }else{
        button(buttons(),'charManual','Open transformation pad',()=>{
          flushPendingSave();
          remember('transform',true);
          body.st.p.ritual=3; body.on=true;
          figureCommit(LAYERS,body);
          document.getElementById('revealPad')?.focus();
        },body.lock);
      }
      timing.push('maw');
      if(body.st.p.cape) timing.push('billow');
      group('magic','Companions & spells');
      const magic=target;
      parameter(body,'familiar','Companion','charFamiliar');
      parameter(body,'seal','Summoning circle','charSeal');
      if(body.st.p.familiar){
        parameter(body,'magic','Spell','charMagic');
        parameter(body,'trigger','Casting','charTrigger');
        if(body.st.p.trigger===1) timing.push('casts');
        if(castOnBeat){
          button(buttons(),'charTestCast','Test beat',()=>previewBeat(body.st),!body.on);
          hint('Play audio to cast on bass hits. Silence leaves the companion visible.');
        }
        timing.push('spell');
      }
      for(const key of [...timing,'drama','hover','hit']){
        const def=SCENES.boneOracle.params.find(d=>d[0]===key);
        const row=sliderRow(def,body.st.p,()=>{ cancelMorph(); if(key==='maw' || key==='stage') syncPad?.manual(); syncPad?.(); requestDraw(); saveHashSoon(); });
        row.querySelectorAll('input').forEach(el=>el.disabled=body.lock);
        const dest=key==='billow'?shape:['spell','casts'].includes(key)?magic:transform;
        dest.appendChild(row);
      }
      target=transform;
      const row=buttons();
      for(const [id,label,amount] of [['quiet','Lurking',0],['menace','Menacing',.55],['max','Over the top',1]]){
        button(row,'charDrama'+id,label,()=>{
          flushPendingSave();
          const p=body.st.p;
          Object.assign(p,{drama:amount,fray:.25+.75*amount,jewels:amount,fire:.24+.76*amount,
            hit:amount,hover:.025+.075*amount,wind:(Math.sign(p.wind)||1)*(.16+.44*amount)});
          if(amount===1){
            if(!p.regalia) p.regalia=1;
            if(!p.eyes) p.eyes=3;
            // Leave room for the new crown at the top of the hover.
            const clearance=(.96-p.height-p.hover-p.breath)/1.06;
            if(clearance>.2) p.size=Math.min(p.size,clearance);
          }
          figureCommit(LAYERS,body);
        },body.lock);
      }
      hint(['Choose Awaken to animate the crown and eyes, or Unmask to reveal the head.',
        'The chosen gaze, ornaments and headdress grow and recede on a loop.',
        'The hood opens at the peak of each transformation. Choose the face behind it.',
        'Drag Manual reveal from the empty hood to the exposed face.',
        'Play audio to reveal the face on strong hits. Silence keeps the hood dark.'][mode]);
      target=shape;
    }else parameter(body,'face','Head','charHead');
    parameter(body,'body','Body','charBody');
    if(wings.length<=1){
      const wing=wings[0];
      choice('charWings','Wings',['off','bat','feather','moth'],wing?.on?wing.st.p.kind+1:0,v=>{
        if(wing?.lock) return;
        flushPendingSave();
        if(!wing){
          if(!v) return;
          const l=figureLayer('thornWings',{kind:v-1,span:Math.min(1.2,S.aspect*.91),root:body.st.p.height-.3*body.st.p.size});
          for(const k of ['x','y','scale','rate','off']) l[k]=body[k];
          if(body.formats) l.formats=clone(body.formats);
          behindFigure(l,body);
          const list=LAYERS.slice(); list.splice(list.indexOf(body),0,l);
          figureCommit(list,l);
        }else{
          wing.on=!!v; if(v) wing.st.p.kind=v-1;
          figureCommit(LAYERS,wing);
        }
      },!!wing?.lock || (!wing && body.lock && body.st.bg.mode!==2));
    }else hint('Edit overlapping wing pairs in Layers.');
    group('arms','Arms & weapons');
    arms.forEach((arm,i)=>{
      const side=['Right','Left','Both'][arm.st.p.side];
      const row=buttons();
      button(row,'charToggle'+i,side+' '+(arm.st.p.side===2?'arms':'arm')+(arm.on?' · on':' · off'),()=>{
        flushPendingSave(); arm.on=!arm.on; figureCommit(LAYERS,arm);
      },arm.lock);
      button(row,'charLink'+i,arm.st.p.attach?'Detach':'Link to body',()=>{
        flushPendingSave(); arm.st.p.attach=arm.st.p.attach?0:1; figureCommit(LAYERS,arm);
      },arm.lock);
      if(arm.st.p.side===2) button(row,'charSplit'+i,'Split pair',()=>{
        flushPendingSave();
        const other=newLayer(clone(arm.st),layerProps(arm));
        arm.st.p.side=0; other.st.p.side=1;
        const list=LAYERS.slice(); list.splice(list.indexOf(arm)+1,0,other);
        figureCommit(list,arm);
      },arm.lock);
      parameter(arm,'item',side+' grip','charGrip'+i);
      parameter(arm,'action',side+' action','charAction'+i);
    });
    const missing=[0,1].filter(side=>!arms.some(l=>[side,2].includes(l.st.p.side)));
    if(missing.length){
      const row=buttons();
      for(const side of missing) button(row,'charArm'+side,'Add '+['right','left'][side]+' arm',()=>{
        flushPendingSave();
        const l=figureLayer('relicBearer',{side,attach:1,reach:.57},side?2:5);
        const list=LAYERS.slice(); list.splice(list.indexOf(body)+1,0,l);
        figureCommit(list,l);
      });
    }
    if(locked) hint('Locked parts stay fixed. Unlock them in Layers to replace the whole figure.');
  }
  if(land.length<=1){
    const env=land[0];
    group('terrain','Terrain');
    const row=node('div',target,'seg','');
    ['No terrain','Caldera','Cathedral'].forEach((label,i)=>{
      const b=button(row,'charEnv'+i,label,()=>{
        flushPendingSave();
        if(env){
          env.on=!!i; if(i) env.st.p.realm=i-1;
          figureCommit(LAYERS,LAYERS[ACTIVE]);
        }else if(i){
          const layer=figureLayer('underworld',{realm:i-1},i===1?2:1);
          const list=LAYERS.slice();
          const first=list.findIndex(isFigureLayer);
          behindFigure(layer,list[first]);
          list.splice(first<0?list.length:first,0,layer);
          figureCommit(list,LAYERS[ACTIVE]);
        }
      },!!env?.lock || (!env && parts[0]?.lock && parts[0].st.bg.mode!==2));
      const on=i===(env?.on?env.st.p.realm+1:0);
      b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on));
    });
  }
  group('saved','Save & import');
  const msg=hint('Save stores a character in this browser. Export a file to use it elsewhere.');
  msg.id='charStatus'; msg.setAttribute('role','status');
  async function download(entries){
    try{
      const result=await exportCharacters(entries);
      msg.textContent=result==='saved'?'Character file downloaded.':'Download cancelled or unavailable.';
    }catch(e){ msg.textContent='Could not download the character file.'; }
  }
  function storeShelf(list,status=''){
    try{ localStorage.setItem(FIGURE_KEY,JSON.stringify(list)); figureNameDraft=''; refreshCharacterControls();
      if(status) document.getElementById('charStatus').textContent=status; }
    catch(e){ msg.textContent='Could not save characters. Check browser storage.'; }
  }
  if(body){
    const row=buttons(), name=node('input',row,'charName','');
    name.value=figureNameDraft; name.oninput=()=>{ figureNameDraft=name.value; };
    name.id='charName'; name.placeholder='Character name'; name.maxLength=48;
    name.setAttribute('aria-label','Character name');
    button(row,'charSave','Save',()=>{
      const value=name.value.trim();
      if(!value){ name.focus(); msg.textContent='Enter a character name.'; return; }
      const idx=shelf.findIndex(e=>e.name===value);
      if(idx>=0 && !confirm('Replace saved character “'+value+'”?')) return;
      if(idx>=0) shelf.splice(idx,1);
      shelf.push(characterEntry(value,parts));
      storeShelf(shelf,'Saved '+value+'.');
    });
  }
  const files=buttons();
  if(body) button(files,'charExport','Export figure',()=>{
    const name=sec.querySelector('#charName').value.trim() || 'Character';
    return download([characterEntry(name,parts)]);
  });
  const file=node('input',files,'','');
  file.type='file'; file.id='charFile'; file.accept='.json,application/json'; file.hidden=true;
  button(files,'charImport','Import figures',()=>file.click());
  file.onchange=async ()=>{
    const selected=file.files[0];
    if(!selected) return;
    file.value='';
    try{
      const entries=parseCharacters(JSON.parse(await selected.text()));
      const list=mergeCharacters(readCharacters(),entries);
      storeShelf(list,'Imported '+entries.length+'. Select a saved figure below to use it.');
    }catch(e){
      msg.textContent='Choose a Gradient Forms character file. No characters were added.';
    }
  };
  if(shelf.length){
    button(files,'charBackup','Export saved',()=>download(shelf));
    const menu=choice('charSaved','Saved',shelf.map(e=>e.name),shelf.length-1,()=>{});
    const row=buttons();
    button(row,'charLoad',body?'Replace character':'Load character',()=>{
      flushPendingSave();
      const parts=layersFromLook(shelf[+menu.value]);
      for(const l of parts) l.st.bg.mode=2;
      insertFigure(parts);
    },!!body && locked);
    button(row,'charDelete','Delete saved',()=>{
      if(confirm('Delete saved character “'+shelf[+menu.value].name+'”?')){
        shelf.splice(+menu.value,1); storeShelf(shelf);
      }
    });
  }
}
