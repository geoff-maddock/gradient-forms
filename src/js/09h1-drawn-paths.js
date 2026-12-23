// Points use the same [-1,1] axes as the built-in paths. Keep only turn points
// in saved looks. The distance table is transient and shared by all samples.
function cleanStroke(points){
  if(!Array.isArray(points) || points.length<2 || points.length>32) return;
  const out=[];
  const norm=v=>Math.round(Math.min(1,Math.max(-1,v))*1000)/1000;
  for(const p of points){
    if(!Array.isArray(p) || p.length!==2 || !p.every(Number.isFinite)) return;
    const x=norm(p[0]),y=norm(p[1]),prev=out.at(-1);
    if(!prev || x!==prev[0] || y!==prev[1]) out.push([x,y]);
  }
  if(out.length>1) return out;
}
const strokeLengths=new WeakMap();
function strokePoint(points,t,open){
  let lengths=strokeLengths.get(points);
  if(!lengths){
    lengths=[0];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      lengths.push(lengths[i]+Math.hypot(b[0]-a[0],b[1]-a[1]));
    }
    strokeLengths.set(points,lengths);
  }
  const end=points.length-(open?1:0);
  const distance=lengths[end]*t;
  let i=1;
  while(i<end && lengths[i]<distance) i++;
  const a=points[i-1],b=points[i%points.length];
  const mix=(distance-lengths[i-1])/(lengths[i]-lengths[i-1] || 1);
  return [a[0]+mix*(b[0]-a[0]),a[1]+mix*(b[1]-a[1])];
}
// Keep corners when reducing dense pointer events to editable handles.
function strokeHandles(points, tolerance=.035){
  const keep=[0,points.length-1];
  while(keep.length<32){
    let best=tolerance,at=-1,insert;
    for(let k=1;k<keep.length;k++){
      const a=points[keep[k-1]], b=points[keep[k]], dx=b[0]-a[0],dy=b[1]-a[1];
      for(let j=keep[k-1]+1;j<keep[k];j++){
        const x=points[j][0]-a[0],y=points[j][1]-a[1];
        const t=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy || 1)));
        const err=Math.hypot(x-t*dx,y-t*dy);
        if(err>best){best=err;at=j;insert=k;}
      }
    }
    if(at<0) break;
    keep.splice(insert,0,at);
  }
  return keep.map(i=>points[i]);
}
/* Strokes drawn on the canvas for the Gradient brush (12f-draw-brush.js): up to four, each kept as its handles in half
   scene units (the frame is 2 units high), so -1..1 reaches past the edges of a wide frame. */
const DRAWN_MAX=4;
function cleanDrawn(list){
  if(!Array.isArray(list)) return;
  const out=list.slice(0,DRAWN_MAX).map(cleanStroke).filter(Boolean);
  if(out.length) return out;
}
// A smooth curve through the handles (centripetal Catmull-Rom, which never loops back on itself), as
// DRAWN_N points spaced evenly along it, in scene units.
function drawnSamples(points){
  const fine=[], at=i=>i<0 ? points[0].map((v,k)=>2*v-points[1][k]) : i>=points.length ? points.at(-1).map((v,k)=>2*v-points.at(-2)[k]) : points[i];
  for(let i=0;i<points.length-1;i++){
    const p=[at(i-1),at(i),at(i+1),at(i+2)], t=[0];
    for(let k=1;k<4;k++) t.push(t[k-1]+Math.max(1e-4,Math.sqrt(Math.hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]))));
    for(let s=0;s<16;s++){
      const u=t[1]+(t[2]-t[1])*s/16, mix=(a,b,ta,tb)=>a.map((v,k)=>(v*(tb-u)+b[k]*(u-ta))/(tb-ta));
      const a1=mix(p[0],p[1],t[0],t[1]),a2=mix(p[1],p[2],t[1],t[2]),a3=mix(p[2],p[3],t[2],t[3]);
      fine.push(mix(mix(a1,a2,t[0],t[2]),mix(a2,a3,t[1],t[3]),t[1],t[2]));
    }
  }
  fine.push(points.at(-1));
  return Array.from({length:DRAWN_N},(_,i)=>strokePoint(fine,i/(DRAWN_N-1),true).map(v=>2*v));
}
// What the shader reads: four strokes (a shorter list repeats) and the most each moves per unit along it.
const DRAWN_STANDIN=[[[-.32,-.2],[-.2,.12],[-.04,.26],[.06,.08],[-.04,-.1],[-.12,.06],[.04,.24],[.22,.1],[.34,-.18]]];   // before anything is drawn: a loose loop
const drawnCache=new WeakMap();
function drawnUniforms(list){
  list ||= DRAWN_STANDIN;
  let u=drawnCache.get(list);
  if(!u){
    const paths=list.map(drawnSamples), path=new Float32Array(DRAWN_MAX*DRAWN_N*2), speed=new Float32Array(DRAWN_MAX);
    for(let j=0;j<DRAWN_MAX;j++){
      const p=paths[j%paths.length];
      path.set(p.flat(),j*DRAWN_N*2);
      speed[j]=(DRAWN_N-1)*1.001*Math.max(...p.slice(1).map((v,i)=>Math.hypot(v[0]-p[i][0],v[1]-p[i][1])));
    }
    drawnCache.set(list,u={path,speed});
  }
  return u;
}
function bindDrawn(st,loc){
  const u=drawnUniforms(st.drawn);
  gl.uniform4fv(loc.uDrawn,u.path);
  if(loc.uDrawnV) gl.uniform4fv(loc.uDrawnV,u.speed);
}
function buildStrokeEditor(box,current,commit){
  const editor=document.createElement('div');
  editor.className='strokeEditor';
  editor.innerHTML=`<div class="btns"><button id="drawTrack"></button><button id="clearTrack">Clear path</button></div>
    <div class="strokeDraft" hidden>
      <p class="hint">Draw a route or drag a dot. The gold dot starts the path.</p>
      <svg viewBox="-115 -70 230 140" aria-label="Draw a shared motion path">
        <path d="M-104 0H104 M0 -58V58" stroke="currentColor" opacity=".3"/>
        <polyline stroke="currentColor" fill="none" stroke-width="2"/>
        <line stroke="currentColor" stroke-dasharray="4 4"/><g/>
      </svg>
      <div class="btns"><button id="applyTrack">Apply path</button><button id="resetStroke">Start over</button><button id="cancelTrack">Cancel</button></div>
    </div>`;
  box.appendChild(editor);
  const q=s=>editor.querySelector(s),svg=q('svg'),draft=q('.strokeDraft'),draw=q('#drawTrack');
  let points=[],drag=null;
  function save(stroke){
    commit(()=>{
      for(const l of LAYERS) if(l.track?.id===current.id){
        if(stroke){ l.track.path='drawn'; l.track.points=stroke; }
        else { delete l.track.path; delete l.track.points; }
      }
    },'#drawTrack');
  }
  function render(){
    const coords=points.map(([x,y])=>[x*104,-y*58]);
    q('polyline').setAttribute('points',coords.join(' '));
    const close=q('line');
    close.style.display=coords.length>1 && current.playback!=='swing'?'':'none';
    if(coords.length>1){
      const ends=[...coords.at(-1),...coords[0]];
      ['x1','y1','x2','y2'].forEach((key,i)=>close.setAttribute(key,ends[i]));
    }
    q('g').innerHTML=drag?.index===-1?'':coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4"/>`).join('');
    q('#applyTrack').disabled=!!drag || !cleanStroke(points);
  }
  function position(e){
    const r=svg.getBoundingClientRect();
    const scale=Math.min(r.width/230,r.height/140);
    const clamp=n=>Math.max(-1,Math.min(1,n));
    return [clamp((e.clientX-r.left-r.width/2)/(scale*104)),clamp((r.top+r.height/2-e.clientY)/(scale*58))];
  }
  svg.onpointerdown=e=>{
    if(drag || e.button!==0) return;
    svg.setPointerCapture(e.pointerId);
    const p=position(e);
    let index=-1,best=10;
    points.forEach(([x,y],i)=>{
      const d=Math.hypot((p[0]-x)*104,(p[1]-y)*58);
      if(d<best){index=i;best=d;}
    });
    drag={id:e.pointerId,index,before:points.slice()};
    if(index<0) points=[p];
    render();
  };
  svg.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId) return;
    const p=position(e);
    if(drag.index>=0) points[drag.index]=p;
    else{
      const last=points.at(-1);
      if(Math.hypot(last[0]-p[0],last[1]-p[1])<.015) return;
      if(points.length>=512) points=strokeHandles(points);
      points.push(p);
    }
    render();
  };
  svg.onpointerup=e=>{
    if(!drag || drag.id!==e.pointerId) return;
    svg.onpointermove(e);
    if(drag.index<0) points=points.length<2?drag.before:strokeHandles(points);
    drag=null; render();
  };
  svg.onpointercancel=svg.onlostpointercapture=e=>{
    if(drag && e.pointerId===drag.id){points=drag.before;drag=null;render();}
  };
  draw.textContent=current.points?'Edit path':'Draw path';
  q('#clearTrack').hidden=!current.points;
  draw.onclick=()=>{
    points=current.points?.slice() || [];
    draft.hidden=false; draw.disabled=true; render();
  };
  q('#resetStroke').onclick=()=>{points=[];render();};
  q('#cancelTrack').onclick=()=>{draft.hidden=true;draw.disabled=false;draw.focus();};
  q('#applyTrack').onclick=()=>save(cleanStroke(points));
  q('#clearTrack').onclick=()=>save(null);
}
