// The same joint chain drives the sleeve, radius/ulna, palm, grip,
// weapon and its flare. Work on the right side and mirror the whole rig.
Object.assign(SCENES,{
  relicBearer:{
    name:'Relic bearer',kind:'2d',group:'graphic',bg:true,
    params:[
      ['item','Grip: sword · scythe · axe · trident · staff · open · flail · spear · lantern',0,8,1,0,I],
      ['side','Arm: right · left · both',0,2,1,1,I],
      ['attach','Follow Bone oracle shoulders',0,1,1,0,B],
      ['root','Shoulder spacing',.03,.65,.005,.21],['height','Shoulder height',-.8,.8,.005,-.16],
      ['upper','Upper arm',.12,.65,.005,.33],['lower','Forearm',.12,.65,.005,.34],
      ['splay','Elbow out',-.45,1.95,.01,.69],['bend','Elbow bend',.08,2.94,.01,2.25],
      ['pitch','Grip angle',-3.14,3.14,.01,.16],['reach','Weapon length',.28,1.75,.01,.78],
      ['blade','Blade width',.3,2,.01,1],['armour','Sleeve coverage',0,1,.01,.67],
      ['plate','Spiked shoulder',0,1.2,.01,.78],['spread','Open fingers',0,1,.01,.54],['lift','Gesture',0,.72,.01,.24],
      ['action','Action: sway · strike · summon',0,2,1,0,I],
      ['swing','Wrist swing',0,.85,.01,.17],['beats','Gestures / loop',1,8,1,2,I],
      ['delay','Second arm delay',0,3.14,.01,.79],['breath','Breathing',0,.16,.005,.035],
      ['spark','Tip light',0,1,.01,.53],['solo','Weapon alone',0,1,1,0,B],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
uniform float uFigureLift, uImpulse;
vec3 shade, steel, bone, glint, fire;
float grain;
void edge(inout vec4 c,float d,float w,vec3 pigment){
  c=bgOver(c,shade,cover(d-w));
  c=bgOver(c,pigment,cover(d));
}
vec2 axis(float a){return vec2(sin(a),-cos(a));}
vec2 localFrame(vec2 v,vec2 dir){return vec2(dot(v,vec2(dir.y,-dir.x)),dot(v,dir));}
void limb(inout vec4 c,vec2 p,vec2 a,vec2 b,float width,float sleeve){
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
  c=bgOver(c,ivory,cover(abs(joint+.011)-.005)*.44);
  if(sleeve>.2 && t>.22 && t<.83){
    float band=fract(t*6.+q.x*2.4);
    float strip=max(abs(band-.32)*.05-.0035,d);
    c=bgOver(c,ivory,cover(strip)*.72);
  }
}
// Curved shoulder plate. Its outer spines fan from the same cap as
// the sleeve, so they stay on the shoulder when the elbow rises.
void pauldron(inout vec4 c,vec2 p,vec2 shoulder,float tilt){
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
void weapon(inout vec4 c,vec2 q,float kind,float beat){
  float x=q.x, y=q.y, w=u_blade, L=u_reach;
  float butt=kind<.5?-.19:-1.25*L;
  float top=kind<.5?.177:(kind<1.5?L-.06:kind<2.5?L-.146:kind<3.5?L-.06:L-.238);
  if(kind>5.5){
    butt=kind<6.5?-.14:(kind<7.5?-L:-.12);
    top=kind<6.5?.63*L:(kind<7.5?.76*L:L-.25);
  }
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
  }else if(kind<5.5){
    vec2 h=vec2(x/w,y-L+.118);
    d=abs(length(h)-.126)-.013;
    d=min(d,stroke(vec2(abs(h.x),h.y),vec2(.08,.083),vec2(.054,.242),.029,.001));
    ridge=abs(length(h)-.131)-.004;
    inset=length(h)-.074;
    tip.y-=.118;
  }else if(kind<6.5){
    // Each link begins at the previous endpoint. The free end trails the wrist.
    vec2 joint=vec2(0,top);
    for(int j=0;j<7;j++){
      float phase=beat-.15*float(j);
      float a=1.37+.81*sin(phase)+u_swing*sin(phase-.65);
      vec2 next=joint+.062*L*vec2(sin(a),cos(a));
      vec2 v=localFrame(q-.5*(joint+next),vec2(sin(a),cos(a)));
      float link=abs(oval(v,vec2(.009+.006*mod(float(j),2.),.031*L+.008)))-.005;
      edge(c,link,.003,mix(bone,glint,grain));
      joint=next;
    }
    tip=joint;
    vec2 v=(q-tip)/w;
    float a=atan(v.y,v.x+.00001)+beat;
    d=length(v)-.098-.075*pow(.5+.5*cos(9.*a),8.);
    ridge=abs(length(v)-.071)-.006;
    inset=length(v)-.033;
  }else if(kind<7.5){
    vec2 h=vec2(abs(x)/w,(L-y)/L);
    d=max(h.x-min(.38*h.y,.9*(.31-h.y)),max(-h.y,h.y-.31));
    float hook=stroke(h,vec2(.032,.21),vec2(.139,.37),.032,.001);
    d=min(d,hook);
    ridge=h.x-.005;
    inset=length(h-vec2(0,.21))-.027;
  }else{
    tip=vec2(0,L-.135);
    vec2 h=vec2(abs(x)/w,y-tip.y);
    float cage=max(h.x-.107,abs(h.y)+.62*h.x-.156);
    float bar=min(abs(h.x-.059)-.007,abs(abs(h.y)-.085)-.009);
    float flame=oval(vec2(x-.022*sin(4.*beat+19.*y),h.y),vec2(.047,.074+.02*cos(beat*3.)));
    c=bgOver(c,fire,cover(cage)*(.51+.39*cos(beat*2.)));
    c=bgOver(c,glint,cover(max(flame,cage)));
    d=max(cage,min(-cage-.016,bar));
    ridge=abs(cage+.005)-.003;
    inset=length(h-vec2(0,.16))-.021;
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
  c=bgOver(c,glint,clamp(intensity*(star+exp(-length(v)*19.)),0.,1.));
}
void fingers(inout vec4 c,vec2 q,bool openHand){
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
    c=bgOver(c,steel,cover(length(q-b)-.006));
  }
  vec2 end=openHand?vec2(-.107,.069):vec2(.024,.014);
  edge(c,min(stroke(q,vec2(-.047,-.036),vec2(-.062,.014),.022,.019),
             stroke(q,vec2(-.062,.014),end,.019,.008)),.007,ivory);
}
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 c=vec4(background(gl_FragCoord.xy/uRes), 1.);
  shade=dye(0.); steel=dye(.2); bone=dye(.4); glint=dye(.6); fire=dye(.8);
  uv.y-=uFigureLift;
  grain=tooth(uv);
  vec2 paint=mix(uv,drag(uv),.43);
  for(int i=0;i<2;i++){
    if(u_side<1.5 && float(i)!=u_side) continue;
    vec2 p=vec2(i==0?paint.x:-paint.x,paint.y);
    float beat=T*u_beats-(u_side>1.5?float(i)*u_delay:0.);
    // A short forward accent after a windup, or a slow two-handed lift.
    float hit=pow(.5+.5*cos(beat),5.);
    float wave=sin(beat), wrist=sin(beat-.51);
    if(u_action==1.){
      wave=.48*sin(beat+.9)+.93*hit;
      wrist=1.4*pow(.5+.5*cos(beat-.32),6.)-.47;
    }else if(u_action==2.){
      wave=.5-.65*cos(beat);
      wrist=-.72*sin(beat-.62);
    }
    float lift=u_lift*wave+.26*uImpulse;
    vec2 shoulder=vec2(u_root,u_height-.30*u_attach+u_breath*sin(2.*T));
    float a=u_splay+lift;
    float reach=u_action==1.?1.3*u_lift*hit:(u_action==2.?.55*lift:0.);
    float bend=clamp(u_bend-.36*lift-reach-.36*uImpulse,.06,3.06);
    vec2 elbow=shoulder+u_upper*axis(a);
    vec2 grip=elbow+u_lower*axis(a+bend);
    float angle=u_pitch+u_swing*wrist-.28*lift;
    vec2 q=localFrame(p-grip,vec2(sin(angle),cos(angle)));
    bool openHand=u_item==5.;
    if(openHand && u_action==2.){
      vec2 orb=q-vec2(0,.31+.039*sin(beat));
      float rad=.091+.042*wave;
      float halo=abs(length(orb)-rad);
      vec2 star=rot(beat)*orb;
      float rays=abs(star.x*star.y);
      c=bgOver(c,fire,clamp(u_spark*(cover(halo-.009)+exp(-halo*18.)),0.,1.));
      c=bgOver(c,glint,u_spark*cover(max(rays-.001,length(orb)-rad*1.3)));
    }
    if(u_solo<.5 || openHand){
      limb(c,p,shoulder,elbow,.087,u_armour*1.2);
      pauldron(c,p,shoulder,a);
      limb(c,p,elbow,grip,.058,u_armour*.78);
      edge(c,oval(q,vec2(.064,.068)),.006,mix(shade,steel,grain));
    }
    if(!openHand) weapon(c,q,u_item,beat);
    if((u_solo<.5 || openHand) && length(q)<.32) fingers(c,q,openHand);
  }
  return bgDone(c);
}`
  }
});
