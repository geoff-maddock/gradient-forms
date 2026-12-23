// Store the shared move once in each stack. Layer depth stays with the artwork.
const CAMERA_CONTROLS=[
  ['panX','Pan X',-.6,.6,.005,.12],['panY','Pan Y',-.6,.6,.005,.04],
  ['zoom','Zoom in',0,1,.01,.2],['roll','Rotation (°)',-90,90,.5,0],
  ['focusX','Focal X',-1,1,.01,0],['focusY','Focal Y',-1,1,.01,0],
  ['cycles','Moves per loop',1,8,1,1,I]
];
function cleanCamera(input){
  if(!input || typeof input!=='object' || Array.isArray(input)) return;
  const c={};
  for(const [key,,lo,hi,step,initial] of CAMERA_CONTROLS){
    const v=Number.isFinite(input[key]) ? input[key] : initial;
    c[key]=Math.max(lo,Math.min(hi,step===1 ? Math.round(v) : v));
  }
  if(input.paused===true) c.paused=true;
  if(input.hold && Object.hasOwn(FORMATS,input.hold)) c.hold=input.hold;   // the format its focal point was set in (09n-format-layout.js)
  return c;
}
function placeCamera(stack,camera){
  for(const layer of stack) delete layer.camera;
  if(camera && stack.length) stack[0].camera=camera;
}
function cameraPose(c,layer,phase,w,h){
  if(!c || c.paused || layer.cameraDepth===0 || layer.cameraFixed || isFx(layer.st.scene)) return [0,0,1,0];
  const depth=layer.cameraDepth ?? 1;
  const t=2*Math.PI*(phase%1)*c.cycles, pan=Math.sin(t)*depth;
  const push=.5*(1-Math.cos(t))*depth;
  const angle=pan*c.roll*Math.PI/180, zoom=1+push*c.zoom;
  const a=Math.cos(angle)/zoom, b=Math.sin(angle)/zoom;
  // Inverse transform in pixels around a frame-relative focal point.
  const x=(c.focusX+pan*c.panX)*w, y=(c.focusY+pan*c.panY)*h;
  return [(c.focusX-(a*x+b*y)/w)*.5,(c.focusY-(a*y-b*x)/h)*.5,a,b];
}
function buildCamera(box,owner){
  const c=LAYERS[0].camera;
  box.innerHTML='<summary>Scene camera</summary><label class="trackMember"><input id="cameraOn" type="checkbox">Animate camera</label>';
  const toggle=box.querySelector('input');
  toggle.checked=!!c && !c.paused;
  function commit(change,focus){
    flushPendingSave(); cancelMorph(); change(); buildPanel(); requestDraw(); saveHash();
    document.getElementById('sceneCamera').open=true;
    document.getElementById(focus).focus({preventScroll:true});
  }
  toggle.onchange=()=>commit(()=>{
    const move=LAYERS[0].camera ||= cleanCamera({});
    move.paused=!toggle.checked;
  },'cameraOn');
  if(!toggle.checked) return;
  const note=document.createElement('p');
  note.className='hint';
  note.textContent='One move for the whole scene. Increase the background scale if edges appear. '+(c.hold ? 'It turns and zooms around the focal point set in Format layout.' : 'Focal X and Y run from −1 to 1 with zero at the centre.');
  box.appendChild(note);
  function control(def,obj){
    const row=sliderRow(def,obj,()=>{
      const range=row.querySelector('input[type=range]');
      obj[def[0]]=+range.value;
      row.querySelector('.v').value=fmt(range.value,def[4]);
      requestDraw(); saveHashSoon();
    });
    box.appendChild(row);
  }
  for(const def of CAMERA_CONTROLS) if(!c.hold || !def[0].startsWith('focus')) control(def,c);
  const member=document.createElement('p');
  member.className='hint';
  member.textContent=isFx(owner.st.scene) ? 'Effects process the camera view in place.' :
    (owner===LAYERS[ACTIVE] ? 'Selected layer' : 'Linked figure')+' · '+layerLabel(owner);
  box.appendChild(member);
  if(isFx(owner.st.scene)) return;
  const fixed=document.createElement('label');
  fixed.className='trackMember';
  fixed.innerHTML='<input id="cameraFixed" type="checkbox">Fixed overlay';
  box.appendChild(fixed);
  fixed.firstChild.checked=!!owner.cameraFixed;
  fixed.firstChild.onchange=()=>commit(()=>{owner.cameraFixed=fixed.firstChild.checked;},'cameraFixed');
  if(!owner.cameraFixed){
    const model={cameraDepth:owner.cameraDepth ?? 1};
    const row=sliderRow(['cameraDepth','Layer depth',0,2,.01,1],model,()=>{
      owner.cameraDepth=model.cameraDepth=Math.max(0,Math.min(2,model.cameraDepth));
      row.querySelector('.v').value=fmt(model.cameraDepth,.01);
      requestDraw(); saveHashSoon();
    });
    box.appendChild(row);
  }
}
