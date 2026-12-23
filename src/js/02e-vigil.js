// One local cell and its neighbours, independent of the procession length.
// Keep the same seed and path for each candle's wick, flame and reflected light.
Object.assign(SCENES,{
  vigil:{
    name:'Vigil',kind:'2d',group:'graphic',bg:true,
    params:[
      ['mode','Subject: procession · candles',0,1,1,0,I],['count','Figures across',1,32,1,9,I],
      ['rows','Depth planes',1,4,1,2,I],['depth','Distance fade',0,1,.01,.61],
      ['horizon','Base height',-1,1,.01,-.55],['arc','Rise at edges',-.8,.8,.01,.19],
      ['height','Height',.1,1.4,.005,.67],['width','Width in cell',.15,1.4,.01,.85],
      ['vary','Irregularity',0,.85,.01,.35],['gap','Centre opening',0,.85,.01,.18],
      ['bank','Ground opacity',0,1,.01,0],['light','Firelight',0,1,.01,.73],['sway','Wind',0,1,.01,.34],
      ['cycles','Cycles / loop',1,16,1,3,I],['mist','Fade at base',0,1,.01,.55],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec3 ink=dye(0.), body=dye(.2), accent=dye(.4), gold=dye(.6), tip=dye(.8);
  float aspect=uRes.x/uRes.y;
  vec2 p=drag(uv);
  float dry=tooth(uv);
  float ground=p.y-u_horizon-u_arc*p.x*p.x/(aspect*aspect);
  if(u_bank>0.){
    float rock=ground+.16*nib(uv*vec2(1.6,3.));
    float ridges=sin(76.*rock+12.*uv.x+dry*4.);
    vec3 earth=mix(ink,body,.11+.14*dry+.1*ridges);
    earth+=accent*(.1+.32*dry)*smoothstep(.64,1.,ridges);
    col=bgOver(col,earth,u_bank*(1.-smoothstep(-.09,.12,rock)));
  }
  for(int j=3;j>=0;j--){
    if(float(j)>=u_rows) continue;
    float z=float(j)/max(1.,u_rows-1.);
    float pitch=2.*aspect/u_count;
    float rowShift=mod(float(j),2.)*.43;
    float home=floor((uv.x+aspect)/pitch-rowShift);
    for(int k=-1;k<=1;k++){
      float id=home+float(k);
      if(id<0. || id>=u_count) continue;
      vec3 h=hash33(vec3(id,float(j),7.3));
      float x=(id+.5+rowShift+u_vary*.54*(h.x-.5))*pitch-aspect;
      if(abs(x)<u_gap*aspect) continue;
      float foot=u_horizon+u_arc*x*x/(aspect*aspect)+.35*z*u_height+.26*u_height*u_vary*(h.y-.5);
      float tall=u_height*(1.-.41*z)*(1.+u_vary*(h.z-.5));
      float w=min(.47*u_width*pitch,tall*.39*u_width);
      float a=T*u_cycles+TAU*h.x;
      float wind=u_sway*(.63*sin(a)+.37*sin(a*2.+h.z));
      vec4 paint=col;
      if(u_mode<.5){
        float y=(p.y-foot)/tall;
        float dx=(p.x-x)/w-wind*.24*y;
        float robe=max(abs(dx)-.72+.29*y+.073*sin(19.*dx+wind*y),max(-y,y-.73+.22*abs(dx)));
        float hood=oval(vec2(dx,y-.72),vec2(.42,.28));
        float edge=min(robe,hood);
        float face=oval(vec2(dx+.08*wind,y-.73),vec2(.29,.17));
        float glint=cover((abs(edge+.054)-.024)*w);
        vec3 cloth=mix(ink,body,.21+.17*sin(22.*dx+2.*y+wind));
        cloth=mix(cloth,ink,cover(face*w));
        cloth+=accent*glint*dry*.56;
        float gaze=length(vec2(abs(dx+.08*wind)-.108,(y-.76)*2.8));
        cloth+=gold*cover((gaze-.043)*w)*u_light;
        paint=bgOver(col,cloth,cover(edge*w)*smoothstep(-.01,.03+.53*u_mist,y));
      }else{
        float wax=w*(.19+.19*h.y);
        vec2 b=mix(uv,p,.24)-vec2(x,foot);
        b.x+=.16*wax*sin(19.*b.y+h.z*17.);
        float y=b.y/tall, dx=b.x/wax;
        float rim=.72+.035*sin(3.*dx+h.x*5.);
        float candle=max(abs(b.x)-wax*(1.+1.16*exp(-y*y*300.)+.28*dry),max(-b.y,tall*(y-rim)));
        float pulse=u_light*(.83+.11*sin(5.*a)+.06*sin(9.*a+h.y));
        float drip=stroke(vec2(dx,y),vec2(.64,.72),vec2(.69,.47+.12*h.z),.074,.045);
        vec3 red=mix(body,accent,clamp(.32+.31*dx+.4*dry,.0,1.));
        red+=tip*pulse*(cover(drip*w)*.75+.45*exp(-abs(y-rim)*23.));
        paint=bgOver(col,red,cover(candle));
        float len=tall*(.107+.136*pulse);
        vec2 f=uv-vec2(x,foot+.766*tall);
        float t=f.y/len;
        f.x-=wind*len*.49*clamp(t,0.,1.);
        float wick=stroke(uv-vec2(x,foot),vec2(0,.705*tall),vec2(0,.81*tall),.012*tall,.005*tall);
        paint=bgOver(paint,ink,cover(wick));
        f.x+=.061*len*sin(9.*t+2.*a)*smoothstep(0.,.94,t);
        float bulb=sqrt(max(0.,1.-pow(abs(t-.24)/.36,2.)));
        float flame=max(abs(f.x)-min(.82*w,len*.23)*(.71*bulb+.52*(1.-t)),max(-f.y-.06*len,f.y-len));
        float reflection=exp(-abs(dx)*.77-abs(y)*5.)*(.39+.33*sin(167.*b.y+dry*2.));
        paint.rgb+=gold*pulse*reflection*u_bank;
        paint.rgb+=gold*pulse*(.29*exp(-length(f-vec2(0,.27*len))*2.9/len)+.17*exp(-length(b)*2.3/w));
        paint=bgOver(paint,mix(tip,gold,clamp(t,0.,1.)),cover(flame)*min(1.,1.55*pulse));
      }
      col=bgOver(col,paint,1.-z*u_depth);
    }
  }
  return bgDone(col);
}`
  }
});
