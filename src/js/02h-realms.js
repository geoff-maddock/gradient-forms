// Architecture and terrain share a horizon. Keep airborne material on a
// separate transparent layer so it can pass behind or in front of a figure.
SCENES.underworld={
  name:'Underworld',group:'graphic',kind:'2d',bg:true,
  params:[
    ['realm','Setting: caldera · bone cathedral',0,1,1,0,I],
    ['horizon','Horizon',-.9,.3,.01,-.38],['opening','Central opening',.15,1,.01,.61],
    ['height','Peak or vault height',.2,1.7,.01,1.12],
    ['depth','Depth planes',1,5,1,3,I],['light','Inner light',0,1,.01,.73],
    ['travel','Camera sway',0,.36,.005,.06],['seed','Rock seed',0,64,1,8,I],...PAINT_PARAMS
  ],
  glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec3 ink=dye(0.), slate=dye(.2), rust=dye(.4), gold=dye(.6), sun=dye(.8);
  float aspect=uRes.x/uRes.y;
  vec2 p=mix(uv,drag(uv+u_seed*.03)-u_seed*.03,.42);
  float dry=tooth(p), pulse=u_light*(.85+.15*sin(T*2.));
  float y=p.y-u_horizon;
  if(u_realm<.5){
    for(int i=0;i<5;i++){
      if(float(i)>=u_depth) break;
      float z=(float(i)+1.)/u_depth;
      float x=p.x/aspect+u_travel*z*sin(T);
      float k=u_seed+float(i)*5.;
      float grain=nib(vec2(x*.8,k));
      float center=(mod(float(i),2.)-.5)*u_opening*1.74;
      float slope=abs(x-center);
      float rim=u_height*(1.1-.76*z)*max(0.,1.-1.39*max(.095,slope));
      float edge=y-rim-.34*grain-.06;
      float stone=nib(vec2(x*1.7+sign(x-center)*y*.45,y*.38+k));
      float cut=abs(slope-.056-.05*sin(14.*y+k)-stone*.25);
      float flow=(.65+.35*sin(24.*y+T*4.+stone*9.))*pulse;
      vec3 rock=mix(slate,ink,clamp(z*.78-stone,0.,1.));
      rock+=rust*dry*max(0.,stone+.12);
      rock=mix(rock,gold,flow*exp(-cut*64.));
      rock=mix(rock,sun,flow*cover(abs(edge+.017)-.012)*exp(-slope*5.));
      col=bgOver(col,rock,cover(edge));
    }
    // Perspective compresses the molten channels at the lake's far edge.
    if(y<0.){
      float d=.13-y;
      vec2 q=vec2(p.x/d,1./d);
      float crust=nib(q*vec2(.32,.64)+vec2(.09*sin(T),.11*cos(T)));
      float lava=abs(crust+.034*sin(T*3.+q.x));
      float aa=max(hair,.6*fwidth(crust));
      vec3 lake=mix(ink,rust,.34*dry+.28);
      lake=mix(lake,gold,pulse*exp(-lava*14.));
      lake=mix(lake,sun,pulse*(1.-smoothstep(.025-aa,.025+aa,lava)));
      col=bgOver(col,lake,cover(y));
    }
  }else{
    for(int i=0;i<5;i++){
      if(float(i)>=u_depth) break;
      float z=(float(i)+1.)/u_depth;
      float size=.32+.81*z*z;
      vec2 q=vec2(abs(p.x/aspect+u_travel*z*sin(T))/size,y/size);
      float width=u_opening+.12;
      // Pointed vault formed by two circular ribs, on paired vertebral columns.
      vec2 v=vec2(q.x-width,q.y-.34);
      float arch=length(vec2((q.x+.52*width)/(1.52*width),max(v.y,0.)/u_height))-1.;
      float wall=min(abs(arch)*width,max(abs(v.x-.115),v.y-.12));
      float joint=abs(fract(v.y*6.)-.5);
      float column=abs(v.x)-.051-.056*smoothstep(.2,.49,joint);
      float bone=min(wall-.027,max(column,v.y));
      float spine=stroke(v,vec2(.02,.08),vec2(.24,.48),.052,.002);
      bone=min(bone,spine);
      float skull=oval(v-vec2(0,.039),vec2(.134,.152));
      float jaw=oval(v+vec2(0,.092),vec2(.082,.081));
      float mask=min(skull,jaw);
      float socket=length(vec2(abs(v.x)-.055,v.y-.027))-.039;
      float nose=length((v+vec2(0,.036))*vec2(1.6,1.))-.024;
      float carve=min(socket,nose);
      float edge=min(bone,mask)*size;
      vec3 stone=mix(slate,gold,clamp(.18+.53*dry-.29*sign(v.x)+.16*sin(q.y*43.),0.,1.));
      stone=mix(stone,ink,cover(carve*size));
      stone=mix(stone,sun,pulse*cover((socket+.018)*size));
      stone=mix(stone,rust,.25*(1.-z));
      col=bgOver(col,ink,cover(edge-.009));
      col=bgOver(col,stone,cover(edge));
    }
  }
  return bgDone(col);
}`
};

SCENES.phantomAir={
  name:'Phantom air',group:'graphic',kind:'2d',bg:true,
  params:[
    ['fog','Spectral fog',0,1,.01,.58],['level','Fog height',-1,1,.01,-.57],
    ['spread','Fog spread',.04,1.5,.01,.45],['wind','Wind',-.9,.9,.01,.39],
    ['embers','Ember density',0,1,.01,.68],['size','Ember size',.002,.04,.001,.013],
    ['rise','Passes per loop',-4,4,1,1,I],['power','Energy',0,1,.01,.62],
    ['radius','Ring radius',.08,1.5,.01,.54],['cy','Ring height',-1,1,.01,.14],
    ['turns','Turns per loop',-5,5,1,2,I],...PAINT_PARAMS
  ],
  glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec3 mist=dye(.2), light=dye(.4), coal=dye(.6), flash=dye(.8);
  if(u_fog>0.){
    vec2 v=uv*vec2(.33,.86);
    vec2 gust=u_wind*vec2(sin(T),.26*cos(T));
    float fold=nib(v+gust);
    float fog=nib(v*1.5+vec2(-gust.x,fold*.42+gust.y));
    float h=(uv.y-u_level-.33*fold)/u_spread;
    col=bgOver(col,mix(mist,light,smoothstep(-.1,.36,fog)),u_fog*exp(-h*h)*smoothstep(-.42,.18,fog));
  }
  if(u_power>0.){
    vec2 q=uv-vec2(0,u_cy);
    float a=atan(q.y,q.x+.000001), r=length(q);
    float phase=a-T*u_turns;
    float fire=0.;
    for(int j=0;j<3;j++){
      float k=float(j)*TAU/3.;
      float wave=.093*sin(3.*phase+k)+.037*sin(9.*a+T*3.+k)+u_rough*.052*nib(q*2.);
      float d=abs(r-u_radius*(1.+wave));
      float pass=.5+.5*cos(phase+k);
      fire+=pass*pass*(cover(d-.006)+.49*exp(-d*39.));
    }
    col=bgOver(col,mix(light,flash,smoothstep(.4,1.4,fire)),min(1.,fire*u_power));
  }
  if(u_embers>0.){
    for(int j=1;j<=3;j++){
      float z=float(j);
      vec2 field=uv*(8.-z)+vec2(.11*z*sin(T),-uPhase*u_rise*5.*z);
      // Stagger the streams without changing a particle's vertical period.
      field.y+=hash12(vec2(floor(field.x),z))*3.;
      vec2 id=floor(field);
      vec3 h=hash33(vec3(id.x,mod(id.y,5.*z),z));
      if(h.x>=u_embers) continue;
      vec2 q=fract(field)-.5-.47*(h.yz-.5);
      q.x-=.24*u_wind*sin(T*z+h.z*TAU);
      float d=length(q*vec2(1.,.52))/(8.-z);
      float w=u_size*(.26+.24*z)*(.5+.6*h.z)*(.72+.28*sin(T*4.+h.y*TAU));
      float glow=cover(d-w)+.47*exp(-d*67.);
      col=bgOver(col,mix(coal,flash,h.y),min(1.,glow)*(1.-smoothstep(.34,.5,max(abs(fract(field.x)-.5),abs(fract(field.y)-.5)))));
    }
  }
  return bgDone(col);
}`
};
