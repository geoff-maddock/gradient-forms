// Track settings travel with each member so any subset can be saved as a group.
// Only depth and phase vary within a track. The clock is the main loop.
const TRACK_CONTROLS=[
  ['dx','Horizontal travel',-.6,.6,.005,.12],
  ['dy','Vertical travel',-.6,.6,.005,.04],
  ['zoom','Zoom swing',0,.5,.005,.035],
  ['roll','Rotation (°)',-90,90,.5,0],
  ['cycles','Cycles per loop',1,8,1,1]
];
const MEMBER_CONTROLS=[
  ['depth','Strength',0,2,.01,1],
  ['phase','Phase offset',0,1,.01,0]
];
const TRACK_PATHS={orbit:'Orbit',eight:'Figure 8',triangle:'Triangle',clover:'Clover'};
function trackPoint(path,a){
  const x=Math.sin(a), y=Math.cos(a);
  if(path==='eight') return [x,Math.sin(2*a)];
  if(path==='triangle') return [(x-.25*Math.sin(2*a))/1.25,(y+.25*Math.cos(2*a))/1.25];
  if(path==='clover'){
    const radius=.62+.38*Math.cos(4*a);
    return [x*radius,y*radius];
  }
  return [x,y];
}
// Draw the controls from the same normalized paths used by the compositor.
const TRACK_ICONS=Object.keys(TRACK_PATHS).map(path=>{
  const points=Array.from({length:64},(_,i)=>{
    const [x,y]=trackPoint(path,2*Math.PI*i/64);
    return Math.round(x*20)+','+Math.round(-y*20);
  });
  return '<svg viewBox="-23 -23 46 46" aria-hidden="true"><polygon fill="none" stroke="currentColor" stroke-width="2.5" points="'+points.join(' ')+'"/></svg>';
});
function cleanTrack(input){
  if(!Number.isSafeInteger(input?.id) || input.id<1 || input.id>1000000) return;
  const t={id:input.id};
  if(input.path==='drawn'){
    const points=cleanStroke(input.points);
    if(points){ t.path='drawn'; t.points=points; }
  }
  if(input.playback==='reverse' || input.playback==='swing') t.playback=input.playback;
  if(typeof input.path==='string' && Object.hasOwn(TRACK_PATHS,input.path) && input.path!=='orbit') t.path=input.path;
  for(const [k,,lo,hi,step,initial] of [...TRACK_CONTROLS,...MEMBER_CONTROLS]){
    const v=Number.isFinite(input[k]) ? input[k] : initial;
    t[k]=Math.min(hi,Math.max(lo,step===1 ? Math.round(v) : v));
  }
  return t;
}
function trackPose(t,ph){
  // Apply direction to the common clock before adding each member's offset.
  const cycle=(ph%1)*t.cycles;
  const travel=t.playback==='reverse' ? -cycle :
    t.playback==='swing' ? .25*(1-Math.cos(2*Math.PI*cycle)) : cycle;
  const angle=2*Math.PI*(travel+t.phase);
  const x=Math.sin(angle)*t.depth, y=Math.cos(angle)*t.depth;
  const turn=x*t.roll*Math.PI/180, scale=1+t.zoom*(t.depth+y);
  // Rotation and zoom retain their original rhythm when the path changes.
  if(!t.path) return [x*t.dx,y*t.dy,Math.cos(turn)/scale,Math.sin(turn)/scale];
  let point;
  if(t.path==='drawn'){
    const open=t.playback==='swing';
    const pos=open ? .5-.5*Math.cos(2*Math.PI*(cycle+t.phase)) : travel+t.phase;
    point=strokePoint(t.points,open?pos:pos-Math.floor(pos),open);
  }else point=trackPoint(t.path,angle);
  const [px,py]=point;
  return [px*t.depth*t.dx,py*t.depth*t.dy,Math.cos(turn)/scale,Math.sin(turn)/scale];
}
function trackOwner(layer,stack){
  if(layer.st.scene==='thornWings'){
    const bodies=stack.filter(l=>l.st.scene==='boneOracle');
    if(bodies.length===1) return bodies[0];
  }
  return shoulderParent(layer,stack) || layer;
}
function freeTrackId(used){
  let i=1;
  while(used.has(i)) i++;
  return i;
}
function separateTracks(incoming,stack){
  const used=new Set(stack.map(l=>l.track?.id)), ids=new Map();
  for(const {track} of incoming){
    if(!track) continue;
    if(!ids.has(track.id)){
      const id=freeTrackId(used);
      used.add(id);
      ids.set(track.id,id);
    }
    track.id=ids.get(track.id);
  }
}
// Plot track displacement only. Layer placement and artwork stay in the main preview.
function buildTrackPlot(box,members,owner){
  const plot=document.createElement('div');
  plot.className='trackPlot';
  plot.innerHTML=`<svg viewBox="-120 -65 240 130" role="img" aria-label="Shared motion offsets by layer number">
    <path d="M-115 0H115 M0 -60V60" stroke="currentColor" opacity=".2"/>
    <polyline fill="none" stroke="currentColor" stroke-width="1.5" opacity=".8"/>
  </svg>`;
  const svg=plot.querySelector('svg'), route=svg.querySelector('polyline');
  const dots=members.map(l=>{
    const dot=document.createElementNS(svg.namespaceURI,'g');
    dot.innerHTML='<circle r="9"/><text y="3.5" text-anchor="middle"></text><title></title>';
    dot.querySelector('text').textContent=LAYERS.indexOf(l)+1;
    dot.querySelector('title').textContent=layerLabel(l);
    if(l===owner) dot.classList.add('selected');
    svg.appendChild(dot);
    return dot;
  });
  svg.appendChild(dots[members.indexOf(owner)]);
  box.appendChild(plot);
  let previous,scale;
  function point(t,ph){
    const [x,y]=trackPose(t,ph);
    return (x*scale).toFixed(2)+','+(-y*scale).toFixed(2);
  }
  box.updatePlot=(ph,refresh=false)=>{
    if(!refresh && (ph===previous || !box.open || box.closest('[hidden],details:not([open])'))) return;
    if(refresh){
      const t=owner.track, depth=Math.max(.01,...members.map(l=>l.track.depth));
      scale=Math.min(104/Math.max(.01,Math.abs(t.dx)),50/Math.max(.01,Math.abs(t.dy)))/depth;
      route.setAttribute('points',Array.from({length:129},(_,i)=>point(t,i/128/t.cycles)).join(' '));
    }
    members.forEach((l,i)=>dots[i].setAttribute('transform','translate('+point(l.track,ph)+')'));
    previous=ph;
  };
  box.updatePlot(phase,true);
}
function buildSharedMotion(box){
  const owner=trackOwner(LAYERS[ACTIVE],LAYERS);
  const tracks=new Map();
  for(const l of LAYERS) if(l.track) tracks.set(l.track.id,l.track);
  const current=owner.track;
  box.innerHTML='<summary>Shared motion</summary><select aria-label="Motion track for selected layer" id="trackSelect"></select>';
  const pick=box.querySelector('select');
  pick.add(new Option('No shared motion',''));
  for(const id of tracks.keys()) pick.add(new Option('Track '+id,String(id)));
  pick.add(new Option('+ New motion track','new'));
  pick.value=current ? String(current.id) : '';
  function commit(update,focus='select'){
    flushPendingSave(); cancelMorph(); update();
    buildPanel(); requestDraw(); saveHash();
    const next=document.getElementById('sharedMotion');
    next.open=true;
    next.querySelector(focus).focus({preventScroll:true});
  }
  pick.onchange=()=>commit(()=>{
    if(!pick.value) delete owner.track;
    else owner.track=cleanTrack(pick.value==='new' ? {id:freeTrackId(tracks)} :
      {...tracks.get(+pick.value),depth:1,phase:0});
  });
  function hint(text){
    const p=document.createElement('p'); p.className='hint'; p.textContent=text; box.appendChild(p);
  }
  if(owner!==LAYERS[ACTIVE]) hint('This part follows the body. Changes here affect the whole figure.');
  if(!current){
    hint('Create a track or join one to move layers together over the main loop.');
    return;
  }
  const members=LAYERS.filter(l=>l.track?.id===current.id && trackOwner(l,LAYERS)===l);
  const paths=document.createElement('div');
  paths.className='trackPaths';
  paths.setAttribute('role','group');
  paths.setAttribute('aria-label','Motion path');
  Object.entries(TRACK_PATHS).forEach(([path,title],i)=>{
    const b=document.createElement('button');
    b.id='path-'+path;
    b.setAttribute('aria-pressed',String(path===(current.path || 'orbit')));
    b.innerHTML=TRACK_ICONS[i];
    b.append(title);
    b.onclick=()=>commit(()=>{
      for(const l of LAYERS) if(l.track?.id===current.id){
        delete l.track.points;
        if(path==='orbit') delete l.track.path;
        else l.track.path=path;
      }
    },'#'+b.id);
    paths.appendChild(b);
  });
  box.appendChild(paths);
  const playback=document.createElement('div');
  playback.className='erow';
  playback.innerHTML='<label for="trackPlayback">Path playback</label><select id="trackPlayback"><option value="forward">Forward</option><option value="reverse">Reverse</option><option value="swing">Swing</option></select>';
  const mode=playback.querySelector('select');
  mode.value=current.playback || 'forward';
  mode.onchange=()=>commit(()=>{
    for(const l of LAYERS) if(l.track?.id===current.id){
      if(mode.value==='forward') delete l.track.playback;
      else l.track.playback=mode.value;
    }
  },'#trackPlayback');
  box.appendChild(playback);
  buildTrackPlot(box,members,owner);
  buildStrokeEditor(box,current,commit);
  if(current.points) hint('Forward and Reverse close the path. Swing follows the stroke to its end and back. Adjust Horizontal and Vertical travel to resize it.');
  else hint('Numbers show layer offsets. The line traces the selected layer. Swing travels halfway around the path and back.');
  if(members.length>1){
    const timing=document.createElement('div');
    timing.className='btns';
    timing.innerHTML='<button id="trackSpread">Stagger</button><button id="trackSync">Sync</button>';
    for(const b of timing.children) b.onclick=()=>commit(()=>{
      members.forEach((l,i)=>{ l.track.phase=b.id==='trackSpread' ? i/members.length : 0; });
    },'#'+b.id);
    box.appendChild(timing);
    hint('Stagger spaces layers evenly through one cycle, starting at the bottom. Sync resets their phase offsets to zero.');
  }
  function control(def,obj,update){
    const row=sliderRow(def,obj,()=>{
      const input=row.querySelector('input[type=range]');
      obj[def[0]]=+input.value;
      row.querySelector('.v').value=fmt(+input.value,def[4]);
      update(); box.updatePlot(phase,true); requestDraw(); saveHashSoon();
    });
    box.appendChild(row);
  }
  for(const def of TRACK_CONTROLS) control(def,current,()=>{
    for(const l of LAYERS) if(l.track?.id===current.id) l.track[def[0]]=current[def[0]];
  });
  hint('Check layers to move them with this track. A layer can belong to one track. Linked figure parts follow the body.');
  LAYERS.forEach((l,i)=>{
    if(trackOwner(l,LAYERS)!==l) return;
    const label=document.createElement('label'), cb=document.createElement('input');
    cb.type='checkbox'; cb.checked=l.track?.id===current.id;
    cb.onchange=()=>commit(()=>{
      if(cb.checked) l.track={...current,phase:0,depth:1};
      else delete l.track;
    });
    label.className='trackMember';
    label.append(cb,' '+(i+1)+'. '+layerLabel(l)+(l===owner?' · selected':l.track && !cb.checked?' · track '+l.track.id:''));
    box.appendChild(label);
    if(cb.checked) for(const def of MEMBER_CONTROLS) control(def,l.track,()=>{});
  });
  hint('Use lower strength for distant layers. Increase the base layer’s Scale if movement reveals its edges. Masks stay fixed to the frame.');
}
