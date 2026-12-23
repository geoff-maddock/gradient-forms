// Architecture in a local coordinate frame. One repeated cell per depth
// plane keeps the cost independent of the number of towers and windows.
Object.assign(SCENES,{
  drownedKeep:{
    name:'Drowned keep',kind:'2d',group:'graphic',bg:true,
    params:[
      ['style','Roof: needle · battlement · ruin',0,2,1,0,I],
      ['towers','Tower count',2,32,1,11,I],['rows','Depth planes',1,4,1,2,I],
      ['height','Tower height',.12,1.6,.01,.76],['spire','Spire height',0,1,.01,.52],
      ['shore','Shore height',-.95,.8,.01,-.34],['gate','Central opening',0,.9,.01,.24],
      ['rise','Rise at edges',-.75,.85,.01,.4],['mist','Distance haze',0,1,.01,.63],
      ['windows','Window light',0,1,.01,.84],['lit','Lit fraction',0,1,.01,.52],
      ['water','Reflection',0,1,.01,.73],['chop','Surface ripple',0,1,.01,.53],
      ['flock','Birds',0,24,1,0,I],['air','Flight height',-.6,1,.01,.48],['crossings','Passes / loop',-2,2,1,1,I],
      ['wind','Cloud drift',0,1,.01,.39],['layout','Skyline seed',0,64,1,4,I],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  float aspect=uRes.x/uRes.y;
  vec2 p=uv-vec2(0.,u_shore);
  float ripple=grit(vec2(p.x*7.,p.y*156.+sin(T+p.x*4.)));
  float wave=sin(p.y*76.+T*3.+nib(p)*4.)*.32+ripple-.5;
  bool lake=p.y<0.;
  if(lake){
    if(u_water<=0.) return bgDone(col);
    p.x+=u_chop*wave*(.026+.17*abs(p.y));
    p.y=-p.y*(1.18+.18*wave);
  }
  p=mix(p,drag(p),.31);
  float veil=nib(p*vec2(.42,2.)+u_wind*vec2(cos(T),.17*sin(T)));
  vec3 ink=dye(0.),stone=dye(.2), fog=dye(.4), gold=dye(.6), pearl=dye(.8);
  vec4 town=col;
  for(int j=3;j>=0;j--){
    if(float(j)>=u_rows) continue;
    float z=float(j)/max(1.,u_rows-1.);
    float pitch=2.*aspect/(u_towers+float(j)*4.);
    float unit=p.x/pitch+.5+.42*float(j);
    float id=floor(unit), x=fract(unit)-.5;
    float pos=abs((id-.42*float(j))*pitch/aspect);
    if(pos<u_gate) continue;
    vec3 h=hash33(vec3(id,float(j),u_layout+5.));
    float width=.24+.19*h.z;
    float tall=u_height*(.36+.64*h.x+.17*z+pos*u_rise);
    float y=p.y-tall, roof=u_spire*(.35+.65*h.y)*min(1.,pitch*4.);
    float taper=abs(x)/width;
    float wall=max((abs(x)-width)*pitch,y);
    float top=roof*(1.-taper);
    if(u_style==1.) top=roof*.14*step(.45,fract(x*6.+.25));
    if(u_style==2.) top=roof*(.28+.25*sin(id*7.+x*4.)+.19*grit(p*29.)-.2*step(.63,fract(x*7.)));
    float tower=max((abs(x)-width)*pitch,y-top);
    float edge=min(wall,tower);
    float bridge=p.y-u_height*(.15+.13*z+.22*pos*u_rise);
    float arch=.108-abs(x);
    float hole=min(arch*pitch, -bridge-.032-abs(x)*.22);
    edge=min(edge,max(bridge,hole));
    if(u_style==0. && roof>.08){
      float pin=stroke(vec2(x*pitch,y),vec2(0.,roof*.81),vec2(0.,roof+.089),.005,.001);
      edge=min(edge,pin);
    }
    float light=.17+.19*h.y+.12*tooth(p)+.26*step(.18,x);
    vec3 facade=mix(ink,stone,light);
    if(y>0.) facade=mix(ink,stone,.13+.31*step(.0,x));
    float ledge=min(abs(y+.023),abs(y+.06));
    facade+=stone*.38*cover(ledge-.004);
    // Groups of lancets with a fixed on/off pattern and moving light.
    vec2 grid=vec2(x*5.+.5,(y+.07)*10.);
    vec2 cell=fract(grid)-.5;
    float window=max(abs(cell.x)-.155,abs(cell.y)+.78*abs(cell.x)-.36);
    vec2 key=floor(grid)+vec2(id*17.,u_layout+z*9.);
    float heat=hash12(key);
    if(abs(x)<width*.87 && y<-.078 && heat<u_lit){
      float flicker=.82+.18*sin(T*3.+heat*57.);
      facade+=mix(gold,pearl,heat)*u_windows*flicker*(cover(window*min(.1,pitch*.2))+.21*exp(-6.*length(cell)));
    }
    float haze=u_mist*clamp(.75*z+.32-.42*p.y+.45*veil,0.,1.);
    town=bgOver(town,mix(facade,fog,haze),cover(edge)*(1.-.21*z));
  }
  if(lake){
    float reflected=u_water*(.74+.19*wave)*exp(-abs(p.y)*1.35);
    vec4 water=bgOver(ink,town,clamp(reflected,0.,1.));
    water.rgb+=fog*u_chop*.31*smoothstep(.68,.95,ripple);
    return bgDone(bgOver(col,water,u_water));
  }
  // Tangent travel wraps past the edges. The flock returns to the same
  // positions after a whole number of crossings.
  if(u_flock>0. && !lake){
    float W=2.*aspect+.6;
    for(int i=0;i<24;i++){
      float j=float(i);
      if(j>=u_flock) break;
      vec3 h=hash33(vec3(j,21.,u_layout));
      float x=mod(W*(.26+.46*h.x+uPhase*u_crossings),W)-W*.5;
      float y=u_air+.24*(h.y-.5)+.056*sin(T*2.+7.*h.z)+.1*x;
      float span=.023+.06*h.z;
      vec2 v=uv-vec2(x,y);
      if(abs(v.x)>span || abs(v.y)>span*1.4) continue;
      float flap=.57*sin(T*(6.+floor(6.*h.x))+32.*h.z);
      v.x=abs(v.x);
      vec2 joint=span*vec2(.41,.29+.29*flap);
      float wing=min(stroke(v,vec2(0.),joint,span*.12,span*.085),
                     stroke(v,joint,span*vec2(.99,.19+flap),span*.088,0.));
      town=bgOver(town,ink,cover(wing));
    }
  }
  return bgDone(town);
}`
  },
  sunReliquary:{
    name:'Sun reliquary',kind:'2d',group:'graphic',bg:true,
    params:[
      ['style','Crown: rays · tracery · icicles',0,2,1,1,I],
      ['cx','Centre X',-2,2,.01,0],['cy','Centre Y',-1,1,.01,.16],
      ['radius','Inner radius',.08,1.5,.005,.38],['points','Divisions',4,96,1,24,I],
      ['length','Ray length',0,.8,.005,.26],['width','Line weight',.001,.03,.001,.007],
      ['eclipse','Disc opacity',0,1,.01,.84],['arc','Visible arc',.1,1,.01,1],
      ['angle','Start angle',-3.14,3.14,.01,0],['turns','Turns / loop',-3,3,1,0,I],
      ['swell','Expansion',0,.35,.005,.035],['light','Travelling light',0,1,.01,.6],
      ['chains','Hanging strands',0,12,1,3,I],['fall','Strand length',.05,1.6,.01,.59],
      ['sway','Pendulum swing',0,.44,.01,.08],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 p=uv-vec2(u_cx,u_cy);
  p=mix(p,drag(p),.17);
  float r=length(p), R=u_radius*(1.+u_swell*sin(2.*T));
  float a=atan(p.y,p.x+1e-7)-u_angle-T*u_turns;
  float sec=TAU/u_points, id=floor(a/sec+.5);
  float da=a-sec*id;
  float x=abs(sin(da))*r, y=cos(da)*r-R;
  float variation=hash11(mod(id,u_points)+18.);
  float l=u_length*(.54+.46*variation);
  float w=u_width;
  float d=min(abs(r-R)-w,abs(r-R*1.105)-.51*w);
  float bead=length(vec2(x,y-R*.052))-.011;
  if(u_style==0.){
    d=min(d,stroke(vec2(x,y),vec2(0,0),vec2(0,l),w*1.91,.0));
  }else if(u_style==1.){
    vec2 v=vec2(x,y);
    vec2 apex=vec2(.46*sec*(R+.32*l),.37*l);
    float petal=min(stroke(v,vec2(0,0),apex,w*.74,w*.63),stroke(v,apex,vec2(0,l),w*.63,w*.3));
    d=min(d,petal);
    d=min(d,length(v-vec2(0,.44*l))-.015);
  }else{
    float drip=abs(x-.016*sin(34.*y+id))-.019*(1.-y/max(l,.001));
    d=min(d,max(drip,max(-y,y-l)));
  }
  float opening=abs(atan(sin(a),cos(a)));
  float fade=1.-smoothstep(PI*u_arc,PI*u_arc+.014,opening);
  vec3 ink=dye(0.),gold=dye(.4), tip=dye(.8);
  float heat=u_light*pow(.5+.5*cos(a-T*2.),7.);
  col=bgOver(col,ink,cover(r-R)*u_eclipse);
  float chain=10.;
  for(int i=0;i<12;i++){
    float j=float(i);
    if(j>=u_chains) break;
    float f=(j+.5)/u_chains-.5;
    float theta=2.67*f;
    vec2 start=R*vec2(sin(theta),-cos(theta));
    float len=u_fall*(.58+.42*cos(theta*2.));
    vec2 v=rot(u_sway*sin(T+f*4.))*(p-start);
    float wire=max(abs(v.x)-.46*w,max(v.y,-len-v.y));
    float knots=length(vec2(v.x,mod(v.y+.025,.05)-.025))-w*1.45;
    chain=min(chain,min(wire,max(knots,max(v.y,-len-v.y))));
    chain=min(chain,abs(v.x)+.46*abs(v.y+len+.04)-.021);
  }
  float mark=min(mix(1.,min(d,bead),fade),chain);
  col=bgOver(col,ink,cover(mark-.004));
  return bgDone(bgOver(col,mix(gold,tip,clamp(.18+.48*tooth(p)+heat,0.,1.)),cover(mark)));
}`
  }
});

// Staggered courses of stone and bone. Each course moves as one plane,
// with the near edge travelling furthest during a camera sweep.
SCENES.charnelBank={
  name:'Charnel bank',kind:'2d',group:'graphic',bg:true,
  params:[
    ['floorY','Valley floor',-1.6,.6,.01,-.58],['rise','Cliff height',0,2.5,.01,.84],
    ['gap','Valley width',0,.92,.01,.26],['crag','Broken edge',0,1,.01,.56],
    ['rows','Depth planes',1,5,1,3,I],['pitch','Stone size',.1,.95,.01,.38],
    ['bones','Skull density',0,1,.01,.74],['tilt','Tumble',0,1,.01,.71],
    ['light','Socket light',0,1,.01,.68],['travel','Parallax',0,.65,.01,.12],
    ['seed','Formation seed',0,64,1,7,I],...PAINT_PARAMS
  ],
  glsl:TEMPERA+`
float bankHeight(float x){
  return u_floorY+u_rise*smoothstep(u_gap,1.,abs(x)*uRes.y/uRes.x);
}
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec3 ink=dye(0.), slate=dye(.2), clay=dye(.4), ivory=dye(.6), coal=dye(.8);
  for(int j=0;j<5;j++){
    float row=float(j);
    if(row>=u_rows) break;
    float z=(row+1.)/u_rows;
    float pitch=u_pitch*(.56+.44*z);
    vec2 p=uv+vec2(u_travel*z*z*sin(T),row*u_pitch*.45);
    if(p.y>u_floorY+u_rise+pitch) continue;
    p=mix(p,drag(p),.35);
    float cell=p.x/pitch+.41*row;
    float id=floor(cell);
    vec3 h=hash33(vec3(id+71.,row+2.,u_seed));
    float x=fract(cell)-.5;
    float y=(p.y-bankHeight(p.x))/pitch-u_crag*(h.y-.5);
    float ridge=grit(p*vec2(13.,3.)+u_seed);
    float edge=y+abs(x)*.39+u_crag*(ridge-.5)*.44;
    float sheen=.5+.5*sin(T+4.*p.x+row);
    vec3 rock=mix(ink,slate,(.23+.74*ridge)*(.68+.32*h.z));
    rock=mix(rock,clay,(.31+.43*sheen)*cover(abs(edge+.055)*pitch-.012));
    rock=mix(rock,ink,.74*smoothstep(.31,.5,abs(x+.08*(ridge-.5))));
    col=bgOver(col,rock,cover(edge*pitch));
    // Keep the face rigid even on the steepest slope.
    float anchor=bankHeight((id+.5-.41*row)*pitch);
    vec2 q=vec2(x,(p.y-anchor)/pitch-u_crag*(h.y-.5));
    if(abs(q.y)>.53 || u_bones<=0.) continue;
    q=rot((h.z-.5)*2.5*u_tilt)*q/(.74+.23*h.y);
    vec2 a=vec2(abs(q.x),q.y);
    float cranium=oval(q-vec2(0,.115),vec2(.39,.32));
    float jaw=max(a.x-.21-.28*q.y,abs(q.y+.15)-.185);
    float skull=min(cranium,min(jaw,oval(a-vec2(.235,-.09),vec2(.102,.09))));
    float socket=oval(a-vec2(.168,.032),vec2(.118,.105));
    float nose=max(a.x-.04+.31*(q.y+.122),abs(q.y+.112)-.067);
    float teeth=max(abs(fract(q.x*18.)-.5)-.09,q.y+.213);
    float crack=stroke(q,vec2(-.18,.41),vec2(.01,.21),.016,.003);
    float value=.52+.54*q.y-.59*a.x+.32*(tooth(p)-.5)+.13*sheen;
    vec3 bone=mix(slate,ivory,clamp(value*1.42,0.,1.));
    bone=mix(bone,ink,cover(min(min(socket,nose),min(teeth,crack))*pitch));
    float fire=pow(.5+.5*cos(3.*T+id*1.3+row),5.)*u_light;
    bone=mix(bone,coal,fire*exp(-max(0.,socket+.076)*24.));
    float amount=smoothstep(0.,.08,u_bones-h.x*.92);
    col=bgOver(col,ink,amount*cover((skull-.027)*pitch));
    col=bgOver(col,bone,amount*cover(skull*pitch));
  }
  return bgDone(col);
}`
};
