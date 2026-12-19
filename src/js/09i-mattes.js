// References use stable IDs within one stack. Only raw visualizers supply
// coverage, so no layer can recursively depend on the composited picture.
const coverageFBs=[];
function canSupplyMatte(l){
  return !l.matte && !isFx(l.st.scene) && !SCENES[l.st.scene].feedback;
}
function matteSource(target,stack){
  if(!target.matte) return null;
  const matches=stack.filter(l=>l.matteId===target.matte);
  return matches.length===1 && matches[0]!==target && canSupplyMatte(matches[0]) ? matches[0] : null;
}
function remapMattes(parts,base){
  const used=new Set(base.map(l=>l.matteId));
  const links=parts.map(l=>matteSource(l,parts));
  for(const part of parts) delete part.matteId;
  parts.forEach((l,i)=>{
    const src=links[i];
    if(!src){ delete l.matte; return; }
    if(!src.matteId){
      let id=1;
      while(used.has(id)) id++;
      used.add(id);
      src.matteId=id;
    }
    l.matte=src.matteId;
  });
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
  if(L.matteId && LAYERS.some(l=>l.matte===L.matteId)){
    pick.disabled=true;
    hint('This layer supplies a matte. Disconnect its targets before giving it a matte.');
    return;
  }
  LAYERS.forEach((l,i)=>{
    if(l!==L && canSupplyMatte(l)) pick.add(new Option((i+1)+'. '+SCENES[l.st.scene].name,String(i)));
  });
  pick.value=src ? String(LAYERS.indexOf(src)) : '';
  pick.onchange=()=>{
    flushPendingSave();
    if(pick.value==='') delete L.matte;
    else{
      const source=LAYERS[+pick.value];
      let id=1;
      while(LAYERS.some(l=>l.matteId===id)) id++;
      source.matteId ||= id;
      L.matte=source.matteId;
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
