// A stamp is drawn in local coordinates. Recut the arrangement on a separate
// clock so orbit, hinge and spin continue through a held pose or a live kick.
Object.assign(SCENES,{
  kineticStamps:{
    name:'Kinetic stamps',kind:'2d',group:'graphic',bg:true,kicks:true,
    params:[
      ['stamp','Shape: wing · bolt · curl · comb · half disc · mix',0,5,1,0,I],
      ['teeth','Steps / teeth',2,40,1,9,I], ['weight','Thickness',.05,1,.01,.55],
      ['count','Pieces',1,24,1,6,I], ['size','Piece size',.04,1.5,.01,.44],
      ['layout','Arrange: orbit · mirrored fan · scatter · rows',0,3,1,1,I],
      ['centre','Horizontal centre',-1,1,.01,0], ['radius','Spread',0,1.5,.01,.52], ['fan','Arc (turns)',0,1,.01,.34],
      ['tilt','Angle (turns)',-.5,.5,.005,0], ['jitter','Variation',0,1,.01,.32],
      ['cuts','Poses / loop',1,64,1,8,I], ['sync','Advance on live kicks',0,1,1,0,B],
      ['orbit','Orbit turns / loop',-4,4,1,0,I], ['spin','Spin turns / loop',-6,6,1,0,I],
      ['hinge','Hinge swing',0,1.5,.01,.48], ['pulse','Expansion',0,1,.01,.42],
      ['beats','Pulses / loop',1,16,1,4,I], ['gradient','Gradient span',0,1,.01,.24],
      ['spread','Colour variation',0,1,.01,.36], ['offset','Palette start',0,1,.01,0]
    ],
    groups:{stamp:'Shape',teeth:'Shape',weight:'Shape',size:'Shape',count:'Layout',layout:'Layout',centre:'Layout',radius:'Layout',fan:'Layout',tilt:'Layout',jitter:'Layout',
      cuts:'Animation',sync:'Beat',orbit:'Animation',spin:'Animation',hinge:'Animation',pulse:'Animation',beats:'Animation',gradient:'Colour & shading',spread:'Colour & shading',offset:'Colour & shading'},
    glsl:`
uniform float uKickN;
float stampD(vec2 p,float kind){
  float w=u_weight, x=.5+.5*p.x, y=p.y;
  if(kind<.5){
    // Swept wing with a stepped trailing edge and a smooth leading edge.
    float edge=floor(x*u_teeth)/u_teeth;
    return max(abs(p.x)-1.,max(y-.84*x,.92*edge-y-w*(1.22-.99*x)));
  }
  if(kind<1.5){
    float ridge=.67*p.x-.46*(smoothstep(.3,.35,x)+smoothstep(.65,.7,x)-1.);
    return max(abs(p.x)-1.,abs(y-ridge)-w*(.08+.36*(1.-abs(p.x))));
  }
  if(kind<2.5){
    float r=length(p), a=atan(y,p.x+1e-7)/TAU+.5;
    // Two connected revolutions with saw teeth on the outside.
    float z=r-.42*a, tooth=.09*fract(a*u_teeth);
    return min(abs(z-.17)-(.08+.12*a)*w-tooth*a,abs(z-.59)-.2*w-tooth);
  }
  if(kind<3.5){
    float tooth=abs(fract(x*u_teeth)-.5)-.38*w;
    return max(abs(p.x)-1.,max(abs(y)-.58+.27*p.x,min(y+.29,(2./u_teeth)*tooth)));
  }
  return max(-y,max(length(p)-1.,1.-1.4*w-length(p)));
}
vec3 image(vec2 uv){
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  float pose=u_sync>.5 && uKickN>=0. ? mod(uKickN,u_cuts) : floor(fract(uPhase)*u_cuts);
  float px=1./(uRes.y*uZoom);
  vec2 p=rot(-T*u_orbit)*(uv-vec2(u_centre*uRes.x/uRes.y,0.));
  if(u_layout==1.) p.x=abs(p.x);
  float cols=min(u_count,ceil(sqrt(u_count*uRes.x/uRes.y)));
  for(int i=0;i<24;i++){
    float j=float(i);
    if(j>=u_count) break;
    vec3 h=hash33(vec3(j,pose,3.));
    vec2 delta=(h.xy-.5)*2.;
    float seq=u_count==1.?0.:j/(u_count-1.)-.5;
    float a=TAU*(u_layout==1.?seq*u_fan:j/u_count);
    float wave=sin(T*u_beats+seq*2.);
    vec2 centre=vec2(cos(a),sin(a));
    if(u_layout==2.) {centre=delta*vec2(uRes.x/uRes.y,1.); a=0.;}
    else if(u_layout==3.){
      vec2 grid=vec2(cols,ceil(u_count/cols));
      centre=(vec2(mod(j,cols),floor(j/cols))-.5*(grid-1.))*2./grid.y;
      a=0.;
    }else centre+=.52*delta*u_jitter;
    centre*=u_radius*(1.+wave*u_pulse*.48);
    float size=u_size*(1.+u_jitter*(h.z-.5))*(1.+.18*wave*u_pulse);
    float angle=a+TAU*u_tilt+T*u_spin+delta.y*u_jitter*PI+wave*u_hinge;
    vec2 q=rot(angle)*(p-centre)/size;
    if(max(abs(q.x),abs(q.y))>1.5) continue;
    float kind=u_stamp==5.?floor(h.z*5.):u_stamp;
    float d=stampD(q,kind);
    if(d>px/size) continue;
    float tint=u_offset+h.z*u_spread+u_gradient*(.5+.34*q.x+.28*q.y);
    col=bgOver(col,pal(tint*uPalScale+uPhase*uPalCycles),1.-smoothstep(-px,px,d*size));
  }
  return bgDone(col);
}`
  },
  registration:{
    name:'Registration marks',kind:'2d',group:'layer',bg:true,
    params:[
      ['margin','Frame inset',.02,.35,.005,.09], ['line','Stroke',.001,.02,.001,.004],
      ['bracket','Crop length',0,.45,.01,.15], ['ticks','Scale divisions',0,100,1,48,I],
      ['target','Diamond radius',0,.6,.01,.14], ['turns','Target turns / loop',-4,4,1,1,I],
      ['trace','Circuit length',0,1,.01,.54], ['swatches','Colour chips',0,12,1,6,I],
      ['rail','Side strip width',0,.48,.01,.18], ['left','Strip on left',0,1,1,0,B],
      ['slots','Strip symbols',1,12,1,5,I], ['scroll','Scroll cycles / loop',-4,4,1,1,I],
      ['offset','Ink position',0,1,.01,0]
    ],
    groups:{margin:'Layout',rail:'Layout',left:'Layout',slots:'Layout',line:'Details',bracket:'Details',ticks:'Details',trace:'Details',target:'Details',
      turns:'Animation',scroll:'Animation',swatches:'Colour & shading',offset:'Colour & shading'},
    glsl:`
float regBox(vec2 p,vec2 b){vec2 d=abs(p)-b;return max(d.x,d.y);}
vec3 image(vec2 uv){
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  float aspect=uRes.x/uRes.y, px=1./(uRes.y*uZoom);
  float w=max(u_line*.5,px*.55), side=u_left>.5?-1.:1.;
  vec2 p=vec2(side*uv.x,uv.y);
  float rail=aspect*u_rail;
  vec2 halfSize=vec2(aspect-rail,1.)*(1.-u_margin);
  vec2 q=p+vec2(rail,0.), edge=halfSize-abs(q);
  float d=10.;
  if(u_bracket>0.) d=min(regBox(edge-vec2(u_bracket*.5,0),vec2(u_bracket*.5,w)),
                         regBox(edge-vec2(0,u_bracket*.5),vec2(w,u_bracket*.5)));
  if(u_ticks>0.){
    float x=(q.x/halfSize.x+.5)*u_ticks;
    float len=mod(floor(x+.5),5.)==0.?.05:.018;
    d=min(d,max(abs(q.x)-halfSize.x*.5,regBox(vec2((fract(x+.5)-.5)*halfSize.x/u_ticks,edge.y),vec2(w,len))));
  }
  if(u_target>0.){
    vec2 r=abs(rot(T*u_turns)*q);
    d=min(d,min(abs(r.x+r.y-u_target)-w,min(regBox(q,vec2(.024,w)),regBox(q,vec2(w,.024)))));
  }
  if(u_trace>0. && abs(q.y)>.1){
    vec2 v=vec2(sign(q.y)*q.x,abs(q.y)-halfSize.y+.17);
    float l=halfSize.x*u_trace;
    float path=abs(v.y-clamp(v.x,0.,.08))-w;
    d=min(d,min(max(path,abs(v.x)-l),abs(length(v-vec2(-l,0))-.028)-w));
    d=min(d,length(v-vec2(l,min(l,.08)))-.015);
  }
  vec3 ink=pal(u_offset+uPhase*uPalCycles);
  col=bgOver(col,ink,1.-smoothstep(-px,px,d));
  if(u_swatches>0.){
    float pitch=min(.065,halfSize.x*.84/u_swatches);
    float k=(q.x+halfSize.x)/pitch;
    if(k>=0. && k<u_swatches){
      float chip=length(vec2((fract(k)-.5)*pitch,q.y+halfSize.y-.09));
      col=bgOver(col,pal(floor(k)/u_swatches*uPalScale),1.-smoothstep(-px,px,chip-.43*pitch));
    }
  }
  if(rail>0. && p.x>aspect-2.*rail){
    float row=(p.y*.5+.5+uPhase*u_scroll)*u_slots;
    float id=mod(floor(row),u_slots);
    vec2 r=vec2(p.x-aspect+rail,(fract(row)-.5)*2./u_slots)/min(rail,1./u_slots);
    r=rot(.7854+.32*sin(T*2.+id))*r;
    float mark=abs(regBox(r,vec2(.55)))-.055;
    if(mod(id,3.)==0.) mark=min(abs(r.x),abs(r.y))-.19;
    else if(mod(id,3.)==1.) mark=max(abs(r.x)-.65,abs(r.y-.23*floor(3.*r.x))-.18);
    mark=min(mark,length(r)-.085);
    col=vec4(mix(ink,pal(u_offset+.33+.3*id/u_slots),1.-smoothstep(-px,px,mark*min(rail,1./u_slots))), 0.);
  }
  return bgDone(col);
}`
  }
});
