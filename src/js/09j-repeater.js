// The source renders once per frame. Each instance maps pixels back into that texture.
const REPEAT_CONTROLS=[
  ['count','Copies',2,24,1,8,I],
  ['columns','Columns',1,12,1,3,I],
  ['spread','Spread',0,1.5,.01,.62],
  ['size','Copy scale',.04,1.5,.01,.28],
  ['step','Turn per copy (°)',-180,180,.5,0],
  ['twist','Spiral turns',.25,5,.05,1.75],
  ['orbit','Array turns per loop',-4,4,1,0,I],
  ['spin','Copy turns per loop',-4,4,1,0,I],
  ['mirror','Mirror alternate copies',0,1,1,0,B]
];
function cleanRepeater(r){
  if(!['ring','grid','spiral'].includes(r?.mode)) return;
  const out={mode:r.mode};
  for(const [key,,min,max,step,initial] of REPEAT_CONTROLS){
    const v=Number.isFinite(r[key])?r[key]:initial;
    out[key]=Math.min(max,Math.max(min,step===1?Math.round(v):v));
  }
  return out;
}
const copyBuffer=new Float32Array(24*4);
function copyTransforms(r,phase){
  const tau=2*Math.PI, orbit=tau*r.orbit*(phase%1);
  const cols=Math.min(r.columns,r.count), rows=Math.ceil(r.count/cols);
  const gap=r.spread/Math.max(1,cols-1,rows-1);
  for(let i=0;i<r.count;i++){
    let x,y;
    if(r.mode==='grid'){
      const row=Math.floor(i/cols), width=Math.min(cols,r.count-row*cols);
      const u=(i%cols-(width-1)/2)*gap, v=((rows-1)/2-row)*gap;
      x=u*Math.cos(orbit)-v*Math.sin(orbit);
      y=u*Math.sin(orbit)+v*Math.cos(orbit);
    }else{
      const spiral=r.mode==='spiral', t=i/(r.count-1);
      const a=orbit+tau*(spiral?t*r.twist:i/r.count);
      const radius=.5*r.spread*(spiral?t:1);
      x=-Math.sin(a)*radius; y=Math.cos(a)*radius;
    }
    const turn=i*r.step*Math.PI/180+tau*r.spin*(phase%1);
    copyBuffer[4*i]=x; copyBuffer[4*i+1]=y;
    copyBuffer[4*i+2]=Math.cos(turn)/r.size;
    copyBuffer[4*i+3]=Math.sin(turn)/r.size;
  }
  return copyBuffer.subarray(0,r.count*4);
}
function buildRepeater(box,owner){
  const r=owner.repeater;
  box.innerHTML='<summary>Layer repeater</summary><div class="erow"><label for="repeatMode">Layout</label><select id="repeatMode"><option value="">Off</option><option value="ring">Ring</option><option value="grid">Grid</option><option value="spiral">Spiral</option></select></div>';
  const select=box.querySelector('select');
  select.value=r?.mode || '';
  select.onchange=()=>{
    flushPendingSave(); cancelMorph();
    if(select.value) owner.repeater=cleanRepeater({...r,mode:select.value});
    else delete owner.repeater;
    buildPanel(); requestDraw(); saveHash();
    document.getElementById('layerRepeater').open=true;
    document.getElementById('repeatMode').focus({preventScroll:true});
  };
  if(!r) return;
  for(const def of REPEAT_CONTROLS){
    if(def[0]==='columns' && r.mode!=='grid' || def[0]==='twist' && r.mode!=='spiral') continue;
    box.appendChild(sliderRow(def,r,()=>{requestDraw();saveHashSoon();}));
  }
  const note=document.createElement('p');
  note.className='hint';
  note.textContent='Copies share one animation. Use a transparent background for cutouts. Linked figure parts repeat with the body.';
  box.appendChild(note);
}
