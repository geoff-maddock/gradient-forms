// References use stable IDs within one stack. Only raw visualizers supply
// coverage, so no layer can recursively depend on the composited picture.
const coverageFBs=[], fieldFBs=[];
function canSupplyMatte(l){
  return !l.matte && !l.displace && !l.steer && !isFx(l.st.scene) && !SCENES[l.st.scene].feedback;
}
function matteSource(target,stack,key='matte'){
  if(!target[key]) return null;
  const matches=stack.filter(l=>l.matteId===target[key]);
  return matches.length===1 && matches[0]!==target && canSupplyMatte(matches[0]) ? matches[0] : null;
}
function remapMattes(parts,base){
  const used=new Set(base.map(l=>l.matteId));
  const links=parts.flatMap(l=>['matte','displace','steer'].map(key=>({l,key,src:matteSource(l,parts,key)})));
  for(const part of parts) delete part.matteId;
  links.forEach(({l,key,src})=>{
    if(!src){ delete l[key]; return; }
    if(!src.matteId){
      let id=1;
      while(used.has(id)) id++;
      used.add(id);
      src.matteId=id;
    }
    l[key]=src.matteId;
  });
}
function suppliesField(layer){
  return layer.matteId && LAYERS.some(l=>l.matte===layer.matteId || l.displace===layer.matteId || l.steer===layer.matteId);
}
function sourceId(source){
  let id=1;
  while(LAYERS.some(l=>l.matteId===id)) id++;
  return source.matteId ||= id;
}
function buildMatteControls(box,L){
  const d=document.createElement('details');
  d.className='sub'; d.id='layerMatte'; d.open=!!L.matte;
  d.innerHTML='<summary>Animated matte</summary><select id="matteSource" aria-label="Matte source"><option value="">No matte</option></select>';
  box.appendChild(d);
  const pick=d.querySelector('select'), src=matteSource(L,LAYERS);
  function hint(text){
    const p=document.createElement('p'); p.className='hint'; p.textContent=text; d.appendChild(p);
  }
  if(suppliesField(L)){
    pick.disabled=true;
    hint('This layer supplies a matte, a displacement map or steering. Disconnect its targets before giving it a matte.');
    return;
  }
  LAYERS.forEach((l,i)=>{
    if(l!==L && canSupplyMatte(l)) pick.add(new Option((i+1)+'. '+layerLabel(l),String(i)));
  });
  pick.value=src ? String(LAYERS.indexOf(src)) : '';
  pick.onchange=()=>{
    flushPendingSave();
    if(pick.value==='') delete L.matte;
    else{
      const source=LAYERS[+pick.value];
      L.matte=sourceId(source);
      L.matteLuma=isTransparent(source.st)?0:1;
      L.matteInvert=0; L.matteBlur=0;
    }
    setLayers(LAYERS,ACTIVE);
    requestDraw();
  };
  if(!src){
    hint('Choose a visualizer to reveal this layer. Effects and layers already using mattes cannot be sources.');
    return;
  }
  for(const def of [['matteLuma','Channel: Alpha · Luminance',0,1,1,0,I],['matteInvert','Invert matte',0,1,1,0,B],['matteBlur','Edge softness',0,.025,.001,0]]){
    L[def[0]] ??= 0;
    d.appendChild(sliderRow(def,L,()=>{ requestDraw(); saveHashSoon(); }));
  }
  hint('Uncheck the source in the layer stack to hide its artwork. Its matte stays active. Alpha needs a transparent background. Luminance reveals bright areas.');
}

function buildDisplacement(box,L){
  const d=document.createElement('details');
  d.className='sub'; d.id='layerDisplace'; d.open=!!L.displace;
  d.innerHTML=`<summary>Displacement map</summary>
    <select id="displaceSource" aria-label="Displacement source"><option value="">No displacement</option></select>
    <p class="hint"></p>`;
  box.appendChild(d);
  const pick=d.querySelector('select'),hint=d.querySelector('p');
  if(suppliesField(L)){
    pick.disabled=true;
    hint.textContent='Disconnect this layer from its targets before applying a displacement map.';
    return;
  }
  const src=matteSource(L,LAYERS,'displace');
  LAYERS.forEach((l,i)=>{
    if(l!==L && canSupplyMatte(l)) pick.add(new Option((i+1)+'. '+layerLabel(l),String(i)));
  });
  pick.value=src ? String(LAYERS.indexOf(src)) : '';
  pick.onchange=()=>{
    flushPendingSave();
    if(!pick.value) delete L.displace;
    else{
      L.displace=sourceId(LAYERS[+pick.value]);
      if(!src) Object.assign(L,{warpX:.06,warpY:.025,warpEdge:1});
    }
    setLayers(LAYERS,ACTIVE);
    requestDraw();
  };
  hint.textContent=src?'Gray is neutral. Light and dark bend in opposite directions. Hide the source to keep only the distortion.':'Choose a visualizer to bend this layer. Sources can be hidden.';
  if(!src) return;
  for(const def of [['warpX','Horizontal',-.5,.5,.005,0],['warpY','Vertical',-.5,.5,.005,0],['warpEdge','Edges: Clip · Mirror · Wrap',0,2,1,1,I]]){
    const row=sliderRow(def,L,()=>{
      if(def[0]!=='warpEdge'){
        L[def[0]]=+row.querySelector('input[type=range]').value;
        row.querySelector('.v').value=fmt(L[def[0]],def[4]);
      }
      requestDraw();saveHashSoon();
    });
    d.appendChild(row);
  }
  const preview=document.createElement('label');
  preview.className='trackMember';
  preview.innerHTML='<input id="previewField" type="checkbox">Preview field';
  preview.firstChild.onchange=requestDraw;
  d.ontoggle=()=>{ if(!d.open){preview.firstChild.checked=false;requestDraw();} };
  d.appendChild(preview);
}
