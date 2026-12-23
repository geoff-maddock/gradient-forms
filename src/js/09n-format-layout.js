/* ============================================================================
   Format layout: one look in four frame shapes (#334).
   A focal point holds its place in every format. It is the scene camera's own
   Focal X and Y; camera.hold names the format it was set in, whose picture is
   the reference and is never moved. In another format each layer's picture is
   drawn shifted, so that what was under the point is still under it.
   A layer can also have its own position, scale and visibility in one format:
   layer.formats = {'16:9': {x, y, scale, on?}}. Without `on` it is shown there
   whenever it is shown elsewhere.
   ========================================================================== */
const FORMATS={'9:16':.5625,'4:5':.8,'1:1':1,'16:9':1.7778};
const FORMAT_PLACE=[['scale','Scale',.1,3,.01,1],['x','Offset X',-2,2,.005,0],['y','Offset Y',-2,2,.005,0]];
// the format a frame's shape is nearest to
function formatOf(w,h=1){
  let best='9:16', least=Infinity;
  for(const [name,ar] of Object.entries(FORMATS)){
    const d=Math.abs(Math.log(w/h/ar));
    if(d<least){ least=d; best=name; }
  }
  return best;
}
const viewFormat=()=>formatOf(viewW(),viewH());   // what is being drawn: the preview, a proof, a tile or an export
const editFormat=()=>formatOf(S.aspect);          // what the panel is editing
function cleanFormats(input,layer){
  const out={};
  for(const name of Object.keys(FORMATS)){
    const a=input && Object.hasOwn(input,name) ? input[name] : null;
    if(!a || typeof a!=='object') continue;
    const o=out[name]={};
    for(const [key,,lo,hi,,initial] of FORMAT_PLACE){
      const v=Number.isFinite(a[key]) ? a[key] : Number.isFinite(layer?.[key]) ? layer[key] : initial;
      o[key]=Math.max(lo,Math.min(hi,v));
    }
    if(typeof a.on==='boolean') o.on=a.on;
  }
  return Object.keys(out).length ? out : undefined;
}
// a layer as this format places it: the layer itself when it has nothing of its own there
function formatLayer(l,name=l.formats && viewFormat()){
  const a=l.formats?.[name];
  return a ? Object.assign({},l,a) : l;
}
const layerOn=(l,name)=>!l.formats ? l.on : formatLayer(l,name).on;
// the object that holds a layer's position and scale in the format being edited
const placeOf=l=>l.formats?.[editFormat()] || l;
function ownPlace(l){
  const name=editFormat();
  return (l.formats ||= {})[name] ||= {x:+l.x || 0,y:+l.y || 0,scale:+l.scale || 1};
}
// the parts of a figure move together, so if one has its own place in this format they all get one
function placesOf(parts){
  return parts.some(l=>placeOf(l)!==l) ? parts.map(ownPlace) : parts;
}
function clearFormat(l,name){
  if(!l.formats) return;
  delete l.formats[name];
  if(!Object.keys(l.formats).length) delete l.formats;
}
function setLayerOn(l,on){
  const place=placeOf(l);
  if(place===l) l.on=on;
  else if(on===l.on) delete place.on;
  else place.on=on;
}

/* Lettering is fitted to the frame, and these visualizers lay themselves out across it, so they keep a point's place
   without help; moving them would crop them. */
const HOLDS_FRAME=new Set(['registration','ribbons','spectrum','texture','dripCurtain','portal','gradientGlass','charnelBank','vigil']);
const holdsFrame=scene=>!!SCENES[scene].text && !SCENES[scene].textFor || HOLDS_FRAME.has(scene);   // textFor: a brush that can stamp letters, along strokes like any other
/* How far to shift the picture a layer draws, in half frame heights. layer and pivot are as saved, before any
   adjustment, keyframe or modulation, so moving a layer still moves it. The shift never exceeds the difference between
   the two frames' widths: going wider the whole reference picture stays in the frame, and going narrower
   nothing from outside it comes in. */
function focalShift(layer,pivot,camera,w,h){
  if(!camera?.hold || pivot.cameraFixed || isFx(layer.st.scene) || holdsFrame(layer.st.scene) || formatOf(w,h)===camera.hold) return [0,0];
  const fx=camera.focusX, fy=camera.focusY;
  // a panel is a share of the frame in every format: only the one under the point follows it
  if(Math.round(+layer.mask || 0)===5 && !(+layer.mInv>.5) &&
     (Math.abs(fx-(+layer.mX || 0))>(layer.mW ?? 1)/2 || Math.abs(fy-(+layer.mPos || 0))>(layer.mSize ?? .6)/2)) return [0,0];
  const px=+pivot.x || 0, py=+pivot.y || 0, scale=Math.max(.05,+layer.scale || 1), o=layerOrientation(pivot);
  // the point in the layer's own picture, as the compositor finds it (COMP_FS)
  const under=ar=>{
    const x=(fx-px)*ar, y=fy-py;
    return [(o[0]*x+o[2]*y+(px-(+layer.x || 0))*ar)/scale,(o[1]*x+o[3]*y+py-(+layer.y || 0))/scale];
  };
  const from=FORMATS[camera.hold], to=w/h, most=Math.abs(from-to), a=under(from), b=under(to);
  return [0,1].map(i=>Math.max(-most,Math.min(most,a[i]-b[i])));
}

/* Layers tab */
let focalPlacing=false, focalMark=null;
function setFocal(x,y){
  const c=LAYERS[0].camera;
  c.focusX=Math.round(100*Math.max(-1,Math.min(1,x)))/100;
  c.focusY=Math.round(100*Math.max(-1,Math.min(1,y)))/100;
  c.hold=editFormat();
}
function buildFormatLayout(box,layer){
  const name=editFormat(), camera=LAYERS[0].camera, own=layer.formats?.[name], held=!!camera?.hold;
  function commit(change,focus){
    flushPendingSave(); cancelMorph(); change(); buildPanel(); requestDraw(); saveHash();
    document.getElementById('formatLayout').open=true;
    document.getElementById(focus).focus({preventScroll:true});
  }
  const hint=text=>{ const p=document.createElement('p'); p.className='hint'; p.textContent=text; box.appendChild(p); return p; };
  const check=(id,text,on,change)=>{
    const label=document.createElement('label'), input=document.createElement('input');
    label.className='trackMember'; input.type='checkbox'; input.id=id; input.checked=on;
    input.onchange=()=>commit(()=>change(input.checked),id);
    label.append(input,text); box.appendChild(label);
  };
  box.innerHTML='<summary></summary>';
  box.firstChild.textContent='Format layout · '+name;
  check('formatOnly',`Only in ${name}: ${layerLabel(layer)}`,!!own,on=>on ? ownPlace(layer) : clearFormat(layer,name));
  if(own){
    for(const [key,label,...rest] of FORMAT_PLACE) box.appendChild(sliderRow([key,`${label} in ${name}`,...rest],own,saveHashSoon));
    hint(`These and the layer’s Show checkbox change ${name} alone. Turn this off to use the shared layout again.`);
  }else hint(`Turn on to move, scale or hide this layer in ${name} without changing the other formats.`);
  const others=Object.keys(layer.formats || {}).filter(k=>k!==name);
  if(others.length) hint('This layer also has its own layout in '+others.join(', ')+'.');

  check('focalOn','Keep a focal point in every format',held,on=>{
    if(on){ (LAYERS[0].camera ||= cleanCamera({paused:true})).hold=name; focalPlacing=true; return; }
    const c=LAYERS[0].camera;
    delete c.hold; focalPlacing=false;
    if(same(c,cleanCamera({paused:true,focusX:c.focusX,focusY:c.focusY}))) delete LAYERS[0].camera;   // it only held the point
  });
  if(held){
    const place=document.createElement('button');
    place.id='focalPlace'; place.textContent=focalPlacing ? 'Done placing' : 'Place on the picture';
    place.setAttribute('aria-pressed',String(focalPlacing));
    place.onclick=()=>{ focalPlacing=!focalPlacing; buildPanel(); document.getElementById('formatLayout').open=true; document.getElementById('focalPlace').focus({preventScroll:true}); };
    box.appendChild(place);
    const note=hint('');
    const tell=()=>{ note.textContent=camera.hold===name
      ? `Set in ${name}. The other formats shift to keep this point where it is.`
      : `Set in ${camera.hold}. Moving it here sets it in ${name} instead.`; };
    tell();
    for(const def of CAMERA_CONTROLS.filter(d=>d[0].startsWith('focus'))){
      box.insertBefore(sliderRow(def,camera,()=>{ setFocal(camera.focusX,camera.focusY); tell(); syncFocal(); requestDraw(); saveHashSoon(); }),note);
    }
  }
  syncFocal();
}
// the handle over the picture: a page element, so it is never in a frame
function syncFocal(){
  const c=LAYERS[0]?.camera, show=focalPlacing && !!c?.hold && !mouseIgnored();
  if(!focalMark){
    if(!show) return;
    focalMark=document.createElement('button');
    focalMark.id='focalMark'; focalMark.title='Focal point: drag it onto the subject, or use the arrow keys';
    canvas.parentNode.appendChild(focalMark);
    let press=null;
    const move=(x,y)=>{ cancelMorph(); setFocal(x,y); refreshSliders(); syncFocal(); requestDraw(); };
    focalMark.onpointerdown=e=>{
      if(e.button!==0) return;
      e.preventDefault(); focalMark.focus({preventScroll:true}); focalMark.setPointerCapture(e.pointerId);
      flushPendingSave();
      const at=mouseFrac(e), now=LAYERS[0].camera;
      press={dx:now.focusX-(2*at.x-1),dy:now.focusY-(1-2*at.y)};
    };
    focalMark.onpointermove=e=>{ if(!press) return; const at=mouseFrac(e); move(2*at.x-1+press.dx,1-2*at.y+press.dy); };
    focalMark.onpointerup=focalMark.onpointercancel=()=>{
      if(!press) return;
      press=null; saveHash(); refreshFormatLayout();
    };
    focalMark.onkeydown=e=>{
      const step=e.shiftKey ? .1 : .01, d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
      if(!d) return;
      e.preventDefault(); e.stopPropagation();
      const now=LAYERS[0].camera;
      move(now.focusX+d[0],now.focusY+d[1]); saveHashSoon(); refreshFormatLayout();
    };
  }
  focalMark.hidden=!show;
  if(!show) return;
  focalMark.setAttribute('aria-label',`Focal point, X ${c.focusX}, Y ${c.focusY}`);
  mousePlace(focalMark,(c.focusX+1)/2,(1-c.focusY)/2);
}
function refreshFormatLayout(){
  const box=document.getElementById('formatLayout');
  if(!box) return;
  for(let i=sliderReg.length-1;i>=0;i--) if(sliderReg[i].r && box.contains(sliderReg[i].r)) sliderReg.splice(i,1);
  buildFormatLayout(box,LAYERS[ACTIVE]);
}
