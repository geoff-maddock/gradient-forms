// Routes store endpoints, never sampled values. Live filter memory belongs to
// the route instance so undo, duplicates and reopened projects start clean.
const ROUTE_TARGETS={
  opacity:['Opacity',0,1,.01,.25,1], scale:['Scale',.1,3,.01,.6,1],
  x:['Offset X',-2,2,.01,-.35,.35], y:['Offset Y',-2,2,.01,-.35,.35],
  turn:['Rotation (°)',-180,180,1,-30,30]
};
const ROUTE_SOURCES={wave:'Oscillator',aBass:'Bass',aMid:'Mid',aTreble:'Treble',aLevel:'Level',aOnset:'Onset',pointerX:'Pointer X',pointerY:'Pointer Y'};
const routeMemory=new WeakMap();
let routePointer=null;
// 'p.<slider>' drives one of the form's own sliders: those motion can move too (tgtInfo leaves out switches, whole numbers
// and what a simulation reads once). Returns a row like ROUTE_TARGETS', or null when the form has no such slider.
function routeTarget(key,scene){
  if(Object.hasOwn(ROUTE_TARGETS,key)) return ROUTE_TARGETS[key];
  const d=key.startsWith('p.') && tgtInfo(scene,key)?.d;
  return d ? [d[1],d[2],d[3],d[4],d[2],d[3]] : null;
}
function cleanRoutes(input,scene){
  const routes={};
  const own=Object.keys(input || {}).filter(k=>k.startsWith('p.') && routeTarget(k,scene)).slice(0,24);
  for(const key of [...Object.keys(ROUTE_TARGETS),...own]){
    const [,lo,hi,,start,end]=routeTarget(key,scene), r=input?.[key];
    if(typeof r?.source!=='string' || !Object.hasOwn(ROUTE_SOURCES,r.source)) continue;
    const limit=(x,min,max,fallback)=>Number.isFinite(x)?Math.min(max,Math.max(min,x)):fallback;
    routes[key]={source:r.source,from:limit(r.from,lo,hi,start),to:limit(r.to,lo,hi,end),
      cycles:Math.round(limit(r.cycles,1,16,1)),smooth:limit(r.smooth,0,.5,0),bypass:r.bypass===true};
  }
  return Object.keys(routes).length ? routes : undefined;
}
function routeValue(r,ph,now){
  if(r.bypass) return;
  let v;
  if(r.source==='wave'){
    // The steady-state response of a one-pole filter closes even when scrubbing.
    const lag=2*Math.PI*r.cycles*r.smooth/masterLoop();
    v=.5-.5*Math.cos(2*Math.PI*(ph%1)*r.cycles-Math.atan(lag))/Math.hypot(1,lag);
  }else if(recording){
    if(!recording.bands || r.source.startsWith('pointer')) return;
    v=audioWave(r.source);
    const frames=recording.routeBands;
    if(frames && r.smooth){
      // Sample the same history at any export frame rate or shutter setting.
      const decay=Math.exp(-.01/r.smooth);
      let weight=1, sum=1;
      for(let i=1;i<=Math.ceil(5*r.smooth*100);i++){
        weight*=decay;
        const j=(recording.routeIndex+frames.length-i%frames.length)%frames.length;
        v+=weight*(frames[j][r.source] || 0);
        sum+=weight;
      }
      v/=sum;
    }
  }else{
    if(r.source.startsWith('pointer')){
      if(!routePointer) return;
      v=r.source==='pointerX'?routePointer.x:1-routePointer.y;
    }else{
      if(!audioActive()){ routeMemory.delete(r); return; }
      v=audioWave(r.source);
    }
    const prev=routeMemory.get(r);
    if(prev && r.smooth){
      const raw=v;
      v+=(prev.v-v)*Math.exp(-Math.max(0,now-prev.now)/r.smooth);
      if(Math.abs(raw-v)>.0001) requestDraw();
    }
    routeMemory.set(r,{v,now});
  }
  return r.from+(r.to-r.from)*Math.max(0,Math.min(1,v));
}
function routedLayer(layer,ph,now){
  if(!layer.routes) return keyPulsed(perfLayer(layer,ph));   // 12e3-performance.js, 12e2-key-play.js
  const out={...layer};
  for(const [key,r] of Object.entries(layer.routes)){
    if(!Object.hasOwn(ROUTE_TARGETS,key) || perfTakes(layer,key,r)) continue;
    const value=routeValue(r,ph,now);
    if(value!==undefined) out[key]=value;
  }
  return keyPulsed(perfLayer(out,ph));
}
// the form's own sliders as routed now: {slider: value}, or null when none is
function routedParams(layer,ph,now){
  let out=null;
  for(const [key,r] of Object.entries(layer.routes)){
    if(!key.startsWith('p.') || !routeTarget(key,layer.st.scene) || perfTakes(layer,key,r)) continue;
    const value=routeValue(r,ph,now);
    if(value!==undefined) (out ||= {})[key.slice(2)]=value;
  }
  return out;
}
function buildLayerRoutes(box,layer){
  const routes=layer.routes || {};
  const attached=shoulderParent(layer,LAYERS);
  const linked=trackOwner(layer,LAYERS)!==layer;
  const targets=Object.keys(ROUTE_TARGETS).filter(k=>k==='opacity' || (!attached && !(linked && k==='turn')));
  box.innerHTML='<summary>Layer modulation</summary><div class="btns"><select id="routeTarget" aria-label="Layer parameter"></select><button id="routeAdd">Add route</button></div>';
  const pick=box.querySelector('select'), add=box.querySelector('button'), meters=[];
  for(const k of targets) if(!routes[k]) pick.add(new Option(ROUTE_TARGETS[k][0],k));
  const sliders=document.createElement('optgroup');
  sliders.label='This form’s sliders';
  for(const d of SCENES[layer.st.scene].params){
    const k='p.'+d[0];
    if(!routes[k] && routeTarget(k,layer.st.scene)) sliders.append(new Option(d[1],k));
  }
  if(sliders.children.length) pick.append(sliders);
  pick.disabled=add.disabled=!pick.options.length;
  function edit(fn){
    flushPendingSave(); cancelMorph(); fn();
    if(Object.keys(routes).length) layer.routes=routes;
    else delete layer.routes;
    buildPanel(); requestDraw(); saveHash();
    document.getElementById('layerRoutes').open=true;
  }
  add.onclick=()=>edit(()=>{ routes[pick.value]=cleanRoutes({[pick.value]:{source:'wave'}},layer.st.scene)[pick.value]; });
  for(const [key,r] of Object.entries(routes)){
    const target=routeTarget(key,layer.st.scene);
    if(!target) continue;   // left by a visualizer this layer no longer shows
    const [name0,min,max,step,start,end]=target, label=esc(name0);
    const row=document.createElement('div');
    row.className='layerRoute';
    row.innerHTML=`<div class="erow"><strong>${label}</strong><output></output></div>
      <select aria-label="${label} source"></select>
      <div class="btns"><button>Invert</button><button aria-pressed="${r.bypass}">Bypass</button><button>Clear</button></div>`;
    const source=row.querySelector('select');
    for(const [id,name] of Object.entries(ROUTE_SOURCES)) source.add(new Option(name,id));
    source.value=r.source;
    source.onchange=()=>edit(()=>{r.source=source.value; routeMemory.delete(r);});
    const [invert,bypass,clear]=row.querySelectorAll('button');
    invert.onclick=()=>edit(()=>{ [r.from,r.to]=[r.to,r.from]; });
    bypass.onclick=()=>edit(()=>{ r.bypass=!r.bypass; routeMemory.delete(r); });
    clear.onclick=()=>edit(()=>{ delete routes[key]; });
    const controls=[['from','From',min,max,step,start],['to','To',min,max,step,end],['smooth','Smoothing (s)',0,.5,.01,0]];
    if(r.source==='wave') controls.push(['cycles','Cycles per loop',1,16,1,1,I]);
    for(const d of controls){
      const slider=sliderRow(d,r,()=>{
        const field=slider.querySelector('input[type=range]');
        r[d[0]]=+field.value;
        slider.querySelector('.v').value=fmt(+field.value,d[4]);
        requestDraw(); saveHashSoon();
      });
      row.appendChild(slider);
    }
    meters.push({r,output:row.querySelector('output'),step});
    box.appendChild(row);
  }
  const note=document.createElement('p'); note.className='hint';
  note.textContent='Routes replace the base value while active. Move over the canvas for pointer input. Exports use oscillators and baked file audio. Missing inputs leave the base value unchanged.';
  if(linked) note.textContent+=' Select the body to change linked transforms.';
  box.appendChild(note);
  box.updateMeters=(ph,now)=>{
    if(!box.open || box.closest('[hidden],details:not([open])')) return;
    for(const {r,output,step} of meters){
      const v=routeValue(r,ph,now);
      const text=r.bypass?'Bypassed':v===undefined?'Base':fmt(v,step);
      if(output.value!==text) output.value=text;
    }
  };
}
