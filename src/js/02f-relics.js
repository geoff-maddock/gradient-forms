// The same joint chain drives the sleeve, radius/ulna, palm, grip,
// weapon and its flare. Work on the right side and mirror the whole rig.
Object.assign(SCENES,{
  relicBearer:{
    name:'Relic bearer',kind:'2d',group:'graphic',bg:true,
    params:[
      ['item','Grip: sword · scythe · axe · trident · staff · open',0,5,1,0,I],
      ['side','Arm: right · left · both',0,2,1,1,I],
      ['root','Shoulder spacing',.03,.65,.005,.21],['height','Shoulder height',-.8,.8,.005,-.16],
      ['upper','Upper arm',.12,.65,.005,.33],['lower','Forearm',.12,.65,.005,.34],
      ['splay','Elbow out',-.45,1.95,.01,.69],['bend','Elbow bend',.08,2.94,.01,2.25],
      ['pitch','Grip angle',-3.14,3.14,.01,.16],['reach','Weapon length',.28,1.75,.01,.78],
      ['blade','Blade width',.3,2,.01,1],['armour','Sleeve coverage',0,1,.01,.67],
      ['plate','Spiked shoulder',0,1.2,.01,.78],['spread','Open fingers',0,1,.01,.54],['lift','Gesture',0,.72,.01,.24],
      ['swing','Wrist swing',0,.85,.01,.17],['beats','Gestures / loop',1,8,1,2,I],
      ['delay','Second arm delay',0,3.14,.01,.79],['breath','Breathing',0,.16,.005,.035],
      ['spark','Tip light',0,1,.01,.53],['solo','Weapon alone',0,1,1,0,B],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 shade, steel, bone, glint, fire;
float grain;
void edge(inout vec3 c,float d,float w,vec3 pigment){
  c=mix(c,shade,cover(d-w));
  c=mix(c,pigment,cover(d));
}
vec2 axis(float a){return vec2(sin(a),-cos(a));}
vec2 localFrame(vec2 v,vec2 dir){return vec2(dot(v,vec2(dir.y,-dir.x)),dot(v,dir));}
void limb(inout vec3 c,vec2 p,vec2 a,vec2 b,float width,float sleeve){
  vec2 dir=normalize(b-a);
  vec2 q=localFrame(p-a,dir);
  float t=q.y/length(b-a), w=width*(1.-.31*clamp(t,0.,1.));
  float joint=min(length(p-a)-width*.83,length(p-b)-width*.65);
  float d=stroke(p,a,b,width,width*.67);
  if(d>.05) return;
  float ridge=abs(q.x)-w*(.24+.17*sin(t*PI));
  float plates=sin(24.*t+2.6*q.x/w+2.*grain);
  vec3 ivory=mix(steel,bone,clamp(.36+grain-.52*q.x/w,.0,1.));
  vec3 marrow=mix(shade,ivory,cover(abs(ridge)-.17*w));
  vec3 cloth=mix(shade,steel,.28+grain*.4);
  cloth+=bone*(.45*grain*smoothstep(.6,1.,plates)+.67*cover(abs(q.x+.75*w)-.06*w));
  float cuff=smoothstep(.0,.07,sleeve)*(1.-smoothstep(sleeve-.06,sleeve+.02,t));
  float rail=max(abs(ridge)-.22*w,d);
  edge(c,min(mix(rail,d,cuff),joint),.008,mix(marrow,cloth,cuff));
  c=mix(c,ivory,cover(abs(joint+.011)-.005)*.44);
  if(sleeve>.2 && t>.22 && t<.83){
    float band=fract(t*6.+q.x*2.4);
    float strip=max(abs(band-.32)*.05-.0035,d);
    c=mix(c,ivory,cover(strip)*.72);
  }
}
// Curved shoulder plate. Its outer spines fan from the same cap as
// the sleeve, so they stay on the shoulder when the elbow rises.
void pauldron(inout vec3 c,vec2 p,vec2 shoulder,float tilt){
  vec2 h=rot(-.23*tilt)*(p-shoulder);
  if(u_plate<=0. || length(h)>.33) return;
  h/=u_plate;
  float outer=oval(h-vec2(.018,-.006),vec2(.149,.113));
  float bottom=-.019-.062*h.x/.13+.017*sin(21.*h.x);
  float cap=max(outer,bottom-h.y);
  float ridge=abs(cap+.013)-.005;
  vec3 iron=mix(shade,steel,.31+grain*.65);
  vec3 bevel=mix(iron,bone,cover(ridge)*(.32+grain*.61));
  edge(c,cap,.009,bevel);
  for(int i=0;i<4;i++){
    float t=.21+float(i)*.39;
    vec2 dir=vec2(cos(t),sin(t));
    vec2 start=vec2(.018,-.006)+dir*vec2(.126,.091);
    vec2 finish=start+vec2(.03,.0)+dir*(.054+.042*sin(t*2.));
    float thorn=stroke(h,start,finish,.019,.001);
    edge(c,thorn,.004,mix(steel,glint,grain));
    edge(c,length(h-.71*start)-.009,.004,bone);
  }
}
void weapon(inout vec3 c,vec2 q,float kind,float beat){
  float x=q.x, y=q.y, w=u_blade, L=u_reach;
  float butt=kind<.5?-.19:-1.25*L;
  float top=kind<.5?.177:(kind<1.5?L-.06:kind<2.5?L-.146:kind<3.5?L-.06:L-.238);
  float shaft=max(abs(x)-.017,max(y-top,butt-y));
  edge(c,shaft,.009,mix(steel,bone,clamp(.28-x*22.+.13*sin(176.*y),0.,1.)));
  float ferrule=max(abs(x)-.027,min(abs(y-butt),abs(y-top))-.03);
  edge(c,ferrule,.006,bone*grain+steel);
  float d=10., ridge=10., inset=10.;
  vec2 tip=vec2(0,L);
  if(kind<.5){
    float t=clamp((y-.15)/(L-.15),0.,1.);
    float width=w*.052*min(1.-.36*t,(1.-t)*4.);
    d=max(abs(x)-width,max(.15-y,y-L));
    ridge=abs(x+.004)-.003;
    float crossbar=stroke(vec2(abs(x),y),vec2(0,.148),vec2(.158*w,.104),.029,.006);
    edge(c,crossbar,.007,mix(steel,glint,grain));
    inset=length(q-vec2(0,.15))-.022;
  }else if(kind<1.5){
    // Bowed blade ending in a downward hook.
    float span=.98*w;
    float t=clamp(-x/span,0.,1.);
    float arch=L-.06+.14*sin(PI*t)-.34*t*t*t;
    float halfW=.094*(1.-t)*(.8+sin(PI*t));
    d=max(abs(y-arch)-halfW,max(x-.046,-span-x));
    ridge=abs(y-arch+.76*halfW)-.005;
    tip=vec2(-span,L-.4);
    inset=length(q-vec2(0,L-.055))-.029;
  }else if(kind<2.5){
    vec2 h=vec2(abs(x)/w,y-L+.146);
    float outer=length(h)-.263;
    float cleft=abs(h.y)-.051-.34*smoothstep(.045,.235,h.x);
    d=max(outer,cleft);
    ridge=abs(outer+.022)-.007;
    inset=length(h)-.043;
    tip.y-=.146;
  }else if(kind<3.5){
    vec2 h=vec2(abs(x)/w,y-L);
    float tine=stroke(h,vec2(.135,-.195),vec2(.14,-.052),.019,.001);
    float bow=stroke(h,vec2(0,-.26),vec2(.135,-.195),.024,.018);
    d=min(min(tine,bow),stroke(h,vec2(0,-.29),vec2(0),.021,.002));
    ridge=abs(h.x)-.006;
    inset=length(h-vec2(0,-.244))-.029;
  }else{
    vec2 h=vec2(x/w,y-L+.118);
    d=abs(length(h)-.126)-.013;
    d=min(d,stroke(vec2(abs(h.x),h.y),vec2(.08,.083),vec2(.054,.242),.029,.001));
    ridge=abs(length(h)-.131)-.004;
    inset=length(h)-.074;
    tip.y-=.118;
  }
  vec3 facet=mix(steel,bone,clamp(grain-.15*sign(x)+.27*sin(29.*y+11.*x+beat),0.,1.));
  facet=mix(facet,glint,cover(min(ridge,abs(d+.005)-.004)));
  edge(c,d,.008,facet);
  edge(c,inset,.006,mix(fire,glint,.36*grain));
  vec2 v=q-tip;
  float ray=min(abs(v.x),abs(v.y));
  ray=min(ray,.68*abs(abs(v.x)-abs(v.y))+.024*length(v));
  float intensity=u_spark*(.32+.68*pow(.5+.5*sin(beat),4.));
  float star=cover(ray+.066*length(v)-.018*intensity);
  c=mix(c,glint,clamp(intensity*(star+exp(-length(v)*19.)),0.,1.));
}
void fingers(inout vec3 c,vec2 q,bool openHand){
  vec3 ivory=mix(bone,glint,grain*.75);
  for(int i=0;i<4;i++){
    float k=float(i), y=(k-1.5)*.032;
    vec2 a,b,e,f;
    if(openHand){
      a=vec2(y,.03);
      float spread=(k-1.5)*u_spread;
      b=a+vec2(.041*spread,.079-.013*abs(k-2.));
      e=b+vec2(.034*spread-.011,.043);
      f=e+vec2(.023*spread-.019,.036);
    }else{
      a=vec2(.059,y-.018); b=vec2(.017,y+.009);
      e=vec2(-.034,y+.005); f=vec2(-.048,y-.012);
    }
    float finger=min(stroke(q,a,b,.013,.014),stroke(q,b,e,.013,.009));
    finger=min(finger,stroke(q,e,f,.009,.002));
    edge(c,finger,.005,ivory*(.81+.19*cos(k)));
    c=mix(c,steel,cover(length(q-b)-.006));
  }
  vec2 end=openHand?vec2(-.107,.069):vec2(.024,.014);
  edge(c,min(stroke(q,vec2(-.047,-.036),vec2(-.062,.014),.022,.019),
             stroke(q,vec2(-.062,.014),end,.019,.008)),.007,ivory);
}
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec3 c=background(gl_FragCoord.xy/uRes);
  shade=dye(0.); steel=dye(.2); bone=dye(.4); glint=dye(.6); fire=dye(.8);
  grain=tooth(uv);
  vec2 paint=mix(uv,drag(uv),.43);
  for(int i=0;i<2;i++){
    if(u_side<1.5 && float(i)!=u_side) continue;
    vec2 p=vec2(i==0?paint.x:-paint.x,paint.y);
    float beat=T*u_beats-(u_side>1.5?float(i)*u_delay:0.);
    float lift=u_lift*sin(beat);
    vec2 shoulder=vec2(u_root,u_height+u_breath*sin(2.*T));
    float a=u_splay+lift;
    float bend=clamp(u_bend-.36*lift,.06,3.06);
    vec2 elbow=shoulder+u_upper*axis(a);
    vec2 grip=elbow+u_lower*axis(a+bend);
    float angle=u_pitch+u_swing*sin(beat-.51)-.28*lift;
    vec2 q=localFrame(p-grip,vec2(sin(angle),cos(angle)));
    if(u_solo<.5 || u_item>4.5){
      limb(c,p,shoulder,elbow,.087,u_armour*1.2);
      pauldron(c,p,shoulder,a);
      limb(c,p,elbow,grip,.058,u_armour*.78);
      edge(c,oval(q,vec2(.064,.068)),.006,mix(shade,steel,grain));
    }
    if(u_item<4.5) weapon(c,q,u_item,beat);
    if((u_solo<.5 || u_item>4.5) && length(q)<.32) fingers(c,q,u_item>4.5);
  }
  return c;
}`
  }
});
