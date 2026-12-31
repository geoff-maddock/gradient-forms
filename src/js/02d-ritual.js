// Brush grain follows each part's local coordinates. Keep the common field
// independent of time so a held pose doesn't sparkle or crawl.
const TEMPERA = `
float grit(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),
             mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);
}
float nib(vec2 p){
  return .57*grit(p*8.)+.26*grit(p*26.)+.12*grit(p*83.)+.05*grit(p*271.)-.5;
}
vec2 drag(vec2 p){
  return p+u_rough*vec2(nib(p),nib(p.yx+3.))*.13;
}
float tooth(vec2 p){
  return .65*grit(p*vec2(32,174))+.35*grit(p*372.);
}
vec3 dye(float f){ return pal(u_offset+f*uPalScale+uPalCycles*uPhase); }
float hair;
float cover(float d){return 1.-smoothstep(-hair,hair,d);}
float oval(vec2 p,vec2 b){return (length(p/b)-1.)*min(b.x,b.y);}
float stroke(vec2 p,vec2 a,vec2 b,float w,float tip){
  vec2 v=b-a;
  float f=clamp(dot(p-a,v)/max(dot(v,v),1e-6),0.,1.);
  return length(p-a-f*v)-mix(w,tip,f);
}
`;
const PAINT_PARAMS=[['rough','Bristle drag',0,2,.01,.84],['offset','Palette start',0,1,.005,0]];
Object.assign(SCENES,{
  stormGround:{
    name:'Tempest ground',group:'graphic',kind:'2d',bg:true,
    params:[
      ['focus','Light height',-1,1,.01,-.16],['pool','Light radius',.1,2,.01,.9],
      ['curl','Swirl',-3,3,.01,1.12],['wind','Wind',0,1,.01,.37],
      ['load','Paint ridges',0,1,.01,.66],['weave','Canvas tooth',0,1,.01,.41],
      ['moon','Moon radius',0,.5,.005,.104],['mx','Moon X',-1,1,.01,.71],['my','Moon Y',-1,1,.01,.69],
      ['phase','Crescent to full',0,1,.01,.24],['opacity','Sky opacity',0,1,.01,1],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec2 v=uv-vec2(0,u_focus), p=v;
  p=rot(u_curl*exp(-dot(p,p))+.14*sin(T))*p;
  p+=u_wind*vec2(.49*cos(T+p.y),.26*sin(T+p.x));
  // Fold long horizontal streaks into each other, then lay thinner
  // ridges across their edges. The light pool stays behind the subject.
  for(int i=0;i<3;i++){
    vec2 b=p*vec2(.44,.92);
    vec2 broad=vec2(grit(b*3.),grit(b*3.+3.))-.5;
    vec2 fine=vec2(grit(b*11.),grit(b*11.+3.))-.5;
    p+=(broad+.13*fine)*u_rough*.37;
  }
  float h=nib(p*vec2(.64,1.7)), fibre=tooth(p);
  float rake=grit(p*vec2(6,57))+.33*fibre;
  float f=1.-length(v)/u_pool*.75+.41*h+.088*(rake-.6)*u_load;
  vec3 sky=dye(clamp(f,.0,.799));
  sky*=.88+u_load*(.32*rake+.35*h);
  sky+=u_load*smoothstep(.89,1.14,rake)*.16;
  sky+=u_load*vec3(.105,.093,.08)*smoothstep(.43,.5,abs(fract(p.y*19.)-.5))*grit(p*8.);
  sky+=u_weave*(tooth(uv)-.5)*.3;
  vec4 col=bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.),sky,u_opacity);
  if(u_moon>0.){
    vec2 m=uv-vec2(u_mx*uRes.x/uRes.y,u_my);
    m+=.018*u_rough*vec2(nib(m*3.),nib(m.yx*3.));
    float d=length(m)-u_moon;
    vec3 paint=mix(dye(.01),dye(.8),cover(u_moon-length(m-vec2(-1.8,.8)*u_moon*u_phase)));
    col=bgOver(col,paint,cover(d));
  }
  return bgDone(col);
}`
  },
  thornWings:{
    name:'Thorn wings',group:'graphic',kind:'2d',bg:true,
    params:[
      ['kind','Wing: bat · feather · moth',0,2,1,0,I],['sweep','Feather sweep',-.6,.9,.01,.46],['pattern','Tips or eyespots',0,1,.01,.89],
      ['span','Reach',.25,2.4,.01,1.02],['root','Shoulder height',-.9,.9,.01,-.12],
      ['arch','Elbow height',0,1.4,.01,.78],['drop','Trailing length',.1,1.6,.01,.76],
      ['ribs','Wing fingers',2,11,1,6,I],['web','Membrane',0,1,.01,.75],
      ['veins','Vein colour',0,1,.01,.68],['tear','Torn edges',0,1,.01,.55],
      ['lift','Wing stroke',0,.6,.01,.22],['beats','Strokes / loop',1,8,1,2,I],
      ['lag','Tip delay',0,3,.01,1.4],['skew','Asymmetry',0,.5,.01,.13],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
uniform float uFigureLift;
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  uv.y-=uFigureLift;
  float side=sign(uv.x), t=T*u_beats+side*u_skew;
  vec2 p=drag(uv);
  p=vec2(abs(p.x),p.y-u_root);
  float x=p.x/u_span;
  if(x<.04 || x>2.45) return bgDone(col);
  float bend=u_lift*sin(t-u_lag*x)*x;
  float peak=u_arch+.38*u_lift*sin(t-.38*u_lag);
  float knuckle=.52+.035*cos(t);
  float gritVal=tooth(p);
  vec3 dark=dye(0.), light=dye(.8);
  if(u_kind>0.){
    // Each vane is rooted along a bowed spar. The free ends lag the
    // shoulder. Solve in the spar frame so both paint and barbs travel.
    float s=(x-.06)/1.12;
    float spine=peak*(.25*s+.75*sin(s*1.94))+bend;
    float down=spine-p.y;
    float width=max(0.,sin(PI*clamp(s,0.,1.)));   // at the tip sin(PI) can come out just below 0, and pow() of that is not a number
    float end=u_drop*(.15+.84*pow(width,.63));
    float t=down/max(.01,end);
    float strip=s-u_sweep*.32*t*(1.-s);
    float count=u_ribs*2.+2.;
    vec3 quill=mix(dark,dye(.37),.53);
    if(u_kind==1.){
      for(int k=0;k<3;k++){
        float row=float(k), extent=1.-row*.29;
        float blade=strip*count+.44*row;
        float cell=fract(blade)-.5;
        float freq=hash11(floor(blade)+row*37.);
        float lengthScale=extent*(.87+.13*freq);
        float progress=t/max(lengthScale,.01);
        float taper=1.-.88*smoothstep(.56,1.,progress);
        float notch=grit(vec2(7.*blade,37.*t))*u_tear*.29;
        float edge=max(abs(cell)-.56*taper+notch,max(-progress,progress-1.)*count);
        float d=max(edge/count,max(max(-strip,strip-1.),s-1.));
        float barb=abs(fract(progress*19.-abs(cell)*2.6)-.5);
        float shine=.19+.38*freq+.2*row+.32*cell;
        vec3 vane=mix(dark,dye(.37),clamp(shine,0.,1.));
        vane=mix(vane,light,.23*u_veins*smoothstep(.28,.48,barb));
        vane=mix(vane,light,u_veins*cover(abs(cell)/count-.0025));
        vane=mix(vane,dye(.61),u_pattern*smoothstep(.68,.97,progress));
        col=bgOver(col,dark,cover(d-.006)*u_web);
        col=bgOver(col,vane,cover(d)*u_web);
      }
    }else{
      float scallop=.07*sin(PI*fract(s*u_ribs));
      float boundary=max(max(-s,s-1.),max(-down,down-end*(1.-scallop)));
      float veins=abs(fract((s+.095*t*sin(PI*s))*u_ribs)-.5);
      float band=abs(t-.71-.09*cos(11.*s));
      vec3 velvet=mix(dark,dye(.24),.41+.44*sin(9.*s-5.*t)+.18*gritVal);
      velvet=mix(velvet,dye(.61),u_pattern*cover(band-.044));
      velvet=mix(velvet,light,u_veins*.6*cover(veins*.07-.002));
      float eye=length(vec2(s-.64,t-.36)*vec2(1.16,.91));
      velvet=mix(velvet,light,cover(eye-.157)*u_pattern);
      velvet=mix(velvet,dye(.43),cover(eye-.134)*u_pattern);
      velvet=mix(velvet,dark,cover(eye-.085)*u_pattern);
      velvet=mix(velvet,light,cover(length(vec2(s-.617,t-.321))-.022)*u_pattern);
      col=bgOver(col,dark,cover(boundary-.014));
      col=bgOver(col,velvet,cover(boundary)*u_web);
    }
    float spar=max(abs(down)-.023*(1.-.67*s),max(-s,s-1.));
    col=bgOver(col,dark,cover(spar-.007));
    return bgDone(bgOver(col,mix(quill,light,gritVal),cover(spar)));
  }
  float mainRib=1.;
  // The arm and membrane share an elbow. Each finger bends away from
  // the previous one as the wing drops, with a thinner hooked end.
  if(x<knuckle){
    float s=(x-.04)/(knuckle-.04);
    float spine=peak*(s*.68+.32*s*s);
    mainRib=abs(p.y-spine)*.43-.018;
  }
  vec2 v=vec2(x-knuckle,p.y-peak-bend+.38*u_lift*sin(t-.38*u_lag));
  float r=length(v), a=atan(v.y,v.x+1e-6);
  float angle=a+.58*r+.09*sin(4.*r+t);
  float f=(angle+1.95)/2.13;
  float fan=f*u_ribs, cell=fract(fan);
  float bone=abs(fract(fan+.5)-.5)*2.03*r/u_ribs;
  float reach=u_drop*(.72+.31*f+.15*sin(5.*f+t)*r);
  float tail=reach*(1.-.34*sin(PI*cell)-u_tear*.25*grit(p*vec2(49.,6.)));
  float line=grit(vec2(fan*5.,r*7.));
  if(f>=0. && f<=1. && r<tail){
    float blood=smoothstep(.42,.86,line+.3*sin(18.*r+fan*7.))*u_veins;
    vec3 skin=mix(dark,dye(.28),blood*(1.-.8*r/reach));
    skin=mix(skin,dye(.41),u_veins*.74*cover(abs(line-.54)-.076)*(1.-r/reach));
    skin+=gritVal*.045;
    col=bgOver(col,skin,u_web*cover(r-tail));
  }
  if(f>-.04 && f<1.04){
    float d=max(bone-.011*(1.-r/reach),r-reach);
    col=bgOver(col,dark,cover(d-.008));
    col=bgOver(col,mix(dye(.38),light,gritVal*.62),cover(d));
  }
  float crest=max(abs(angle-.18)*r*.65-.023*(1.-r),r-u_drop);
  float d=min(mainRib,crest);
  d=min(d,stroke(vec2(x,p.y),vec2(knuckle,peak),vec2(knuckle-.044,peak+.128),.033,.001));
  col=bgOver(col,dark,cover(d-.014));
  return bgDone(bgOver(col,mix(dye(.34),light,smoothstep(.24,.79,gritVal)),cover(d)));
}`
  },
  boneOracle:{
    name:'Bone oracle',group:'graphic',kind:'2d',bg:true,
    params:[
      ['height','Head height',-.8,.8,.01,.14],['size','Head scale',.2,2,.01,1],
      ['horn','Horn length',0,1.2,.01,.59],['flare','Horn sweep',-.36,.6,.01,.084],
      ['jaw','Open jaw',0,.35,.005,.074],['teeth','Teeth per side',2,10,1,5,I],
      ['fire','Eye fire',0,1,.01,.75],['cloak','Mantle',0,1,.01,.93],
      ['breath','Breathing',0,.16,.005,.035],['turn','Head sway',0,.35,.005,.065],
      ['face','Head: skull · helm · raven · ram · cyclops · stag · moth',0,6,1,0,I],['crest','Crown, bill or coil',0,.7,.01,.39],
      ['veil','Shroud coverage',0,1,.01,0],['silk','Pale cloth',0,1,.01,.84],
      ['wind','Cloth sweep',-.65,.65,.005,0],['lag','Fold delay',0,6,.01,2.5],
      ['broken','Horn imbalance',-.85,.85,.01,0],['yaw','Face angle',-.6,.6,.01,0],
      ['body','Body: mantle · open ribs · plate · serpent',0,3,1,0,I],
      ['cowl','Hood: off · crooked · round · mitre',0,3,1,0,I],
      ['eyes','Hidden gaze: empty · slits · one eye · six eyes',0,3,1,1,I],
      ['regalia','Headdress: none · spires · horns · eclipse',0,3,1,0,I],
      ['ritual','Transformation: off · awaken · unmask · manual · audio',0,4,1,0,I],
      ['mutation','Mutation: off · sickle limbs · skeletal wings · branching antlers',0,3,1,0,I],
      ['maw','Jaw extension',0,1,.01,0],
      ['cuirass','Armour: off · bone cage · sun plate · raven quills',0,3,1,0,I],
      ['cape','Cape: off · split banners · scalloped · cinder veil',0,3,1,0,I],
      ['billow','Cape billow',0,1,.01,.72],
      ['familiar','Companion: off · winged skulls · spellbook · spectral hands',0,3,1,0,I],
      ['magic','Spell: sparks · forked lightning · crystal fan · ghost fire',0,3,1,0,I],
      ['trigger','Casting: continuous · loop · audio',0,2,1,0,I],
      ['casts','Casts / loop',1,8,1,3,I],
      ['spell','Spell light',0,1,.01,.86],
      ['seal','Summoning circle: off · runes · watchers · moons',0,3,1,0,I],
      ['cycles','Transformations / loop',1,8,1,1,I],['stage','Manual reveal',0,1,.005,0],
      ['drama','Over the top',0,1,.01,.38],['peak','Hood height',.24,.95,.01,.53],
      ['fray','Tattered hem',0,1,.01,.48],['jewels','Chains and gem',0,1,.01,.76],
      ['hover','Levitation',0,.23,.005,0],['hit','Onset reaction',0,1,.01,0],
      ['bone','Bone light',0,1,.01,.78],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
uniform float uHitPulse;
// Work in torso space so the sprites follow hover, scale and mouse poses.
vec4 conjure(vec4 col,vec2 p,vec3 ink,vec3 bone,vec3 flame,float power){
  float side=sign(p.x);
  float beat=3.*T+side*.62;
  float surge=clamp(.5-.5*cos(beat)+u_hit*uHitPulse,0.,1.);
  vec2 q=vec2(abs(p.x)-.84-.058*sin(beat),p.y+.38-.12*sin(beat));
  float d=2.,detail=2.;
  vec2 source;
  if(u_familiar==1.){
    // Flying skulls with hinged finger bones and an opening jaw.
    source=vec2(q.x,-q.y-.215);
    vec2 k=vec2(abs(q.x),q.y);
    vec2 elbow=vec2(.215,.13+.10*sin(beat*2.));
    d=stroke(k,vec2(.1,.01),elbow,.027,.018);
    for(int i=0;i<3;i++){
      float t=float(i);
      d=min(d,stroke(k,elbow,elbow+vec2(.18-.046*t,.09-.11*t+.08*sin(beat*2.-.7)),.017,.003));
    }
    d=min(d,oval(k-vec2(0,.037),vec2(.141,.127)));
    d=min(d,max(k.x-.083,abs(k.y+.069)-.038));
    d=min(d,stroke(k,vec2(.075,-.07),vec2(.055,-.12-.049*surge),.017,.012));
    d=min(d,max(k.x-.063,abs(k.y+.12+.049*surge)-.014));
    detail=min(oval(k-vec2(.066,.013+.33*k.x),vec2(.042,.045)),k.x+.46*abs(k.y+.036)-.019);
    detail=min(detail,max(abs(k.y+.094)-.015,abs(mod(k.x,.035)-.0175)-.006));
  }else if(u_familiar==2.){
    // Both page blocks share a spine. A loose leaf turns across it.
    q=p+vec2(0.,.81-.065*sin(2.*T));
    source=q-vec2(0.,.19);
    float x=abs(q.x);
    float fold=.112*sin(5.*x)+.14*x;
    float y=q.y-fold;
    d=max(x-.46,abs(y)-.164);
    detail=min(x-.012,max(abs(y+.145)-.012,x-.45));
    float lines=abs(mod(y+.01,.044)-.022)-.009;
    float script=max(max(.055-x,x-.37-.035*sin(130.*y)),abs(y)-.103);
    detail=min(detail,max(script,lines+.014*sin(89.*x+33.*y)));
    float turn=cos(3.*T);
    vec2 leaf=vec2(.406*turn,.112+.175*(1.-turn*turn));
    if(abs(leaf.x)>.008){
      float page=max(abs(q.y-q.x*leaf.y/leaf.x)-.143,abs(q.x-.5*leaf.x)-.5*abs(leaf.x));
      d=min(d,page);
      vec2 stamp=q-.5*leaf;
      float crest=abs(abs(stamp.x)+.7*abs(stamp.y)-.052)-.009;
      detail=min(max(detail,-page),min(abs(page)-.009,max(page,crest)));
    }
    surge=.5-.5*cos(6.*T);
  }else{
    // Four articulated fingers fan out from the palm, thumb turns inward.
    source=q-vec2(0.,.47);
    d=oval(q,vec2(.124,.156));
    d=min(d,stroke(q,vec2(0.,-.083),vec2(.05,-.42),.088,.002));
    for(int i=0;i<4;i++){
      float f=float(i)-1.5;
      vec2 root=vec2(f*.055,.077);
      vec2 joint=root+vec2(f*(.031+.035*surge),.149-.032*abs(f));
      vec2 tip=joint+vec2(-.045+.024*f,.127-.024*abs(f));
      d=min(d,stroke(q,root,joint,.034,.023));
      d=min(d,stroke(q,joint,tip,.024,.003));
      detail=min(detail,stroke(q,root,vec2(.014,-.107),.009,.002));
    }
    d=min(d,stroke(q,vec2(-.077,-.044),vec2(-.195,.036),.054,.033));
    d=min(d,stroke(q,vec2(-.195,.036),vec2(-.226,.157),.034,.004));
  }
  float grain=nib(q*2.);
  d+=grain*.016;
  col=bgOver(col,ink,cover(d-.018));
  col=bgOver(col,bone*(.88+.46*grain),cover(d));
  col=bgOver(col,ink,cover(detail)*cover(d));
  // A flaring diamond and three sparks rise from each local emitter.
  float pulse=1.;
  if(u_trigger==1.) pulse=smoothstep(.02,.93,.5-.5*cos(T*u_casts));
  if(u_trigger==2.) pulse=sqrt(clamp(uHitPulse,0.,1.));
  float glow=u_spell*pulse*(.4+.6*power);
  if(glow<=0.) return col;
  if(u_magic>0.){
    // Source points away from the jaw, binding or fingertips.
    // Splay paired spells outwards to leave a clear view of the hood.
    vec2 v=source;
    float book=u_familiar==2.?1.:0.;
    float reach=mix(.69,.41,book)*(.48+.52*pulse);
    v.x-=(1.-book)*v.y*.22;
    float t=clamp(v.y/reach,0.,1.);
    float field=1., shine=1.;
    if(u_magic==1.){
      float bolt=.085*sin(15.*t+4.*T)+.048*sin(37.*t-5.*T)+.017*sin(65.*t+9.*T);
      float dx=v.x-bolt*smoothstep(0.,.28,t);
      float ends=max(-v.y,v.y-reach);
      field=max(abs(dx)-mix(.041,.012,t),ends);
      for(int i=0;i<3;i++){
        float k=float(i), f=t-.18-.2*k;
        float fork=dx-(.83+.23*sin(3.*T+k))*f*cos(k*PI);
        field=min(field,max(abs(fork)-.013,max(ends,max(-f,f-.23))));
      }
      shine=field;
    }else if(u_magic==2.){
      // Each shard grows from the same hinge. A narrow ridge catches light.
      for(int i=-2;i<=2;i++){
        float k=float(i);
        vec2 w=rot(k*(.51+.053*sin(3.*T)))*v;
        float h=reach*(.96-.07*abs(k)+.09*cos(4.*T+k));
        float width=.067*min(w.y/(.72*h),(h-w.y)/(.28*h));
        field=min(field,abs(w.x)-width);
        shine=min(shine,max(abs(w.x+.31*width)-.008,abs(w.y-.51*h)-.45*h));
      }
      shine=min(shine,abs(field)-.009);
    }else{
      for(int i=-1;i<=1;i++){
        float k=float(i);
        float h=reach*(1.-.41*abs(k)+.08*sin(5.*T+2.*k));
        float f=clamp(v.y/h,0.,1.);
        float x=v.x-.135*k*sqrt(f)-.076*f*sin(10.*f-6.*T+k);
        float width=(.117-.036*abs(k))*sqrt(1.-f)*(.8+.2*sin(17.*f-8.*T));
        field=min(field,max(abs(x)-width,max(-v.y,v.y-h)));
      }
      field=min(field,length(v)-.091);
      shine=field+.047;
    }
    col=bgOver(col,ink,glow*cover(field-.029));
    col=bgOver(col,flame,glow*cover(field));
    return col + vec4(glow*(bone*cover(shine)+flame*.63*exp(-16.*max(field,0.))*(1.-.86*cover(field-.029)*(1.-cover(field)))), 0.);
  }
  float spark=abs(source.x)+.53*abs(source.y)-.065*surge;
  for(int i=0;i<3;i++){
    float a=float(i);
    float t=fract(T/(2.*PI)*3.+a/3.);
    vec2 v=source-vec2(.14*sin(7.*t+2.*a)*t,.49*t);
    spark=min(spark,length(v)+.05*(1.-sin(PI*t))-.028);
  }
  if(u_familiar==3.){
    float ring=abs(length(source)-.105-.021*surge)-.009;
    spark=min(spark,ring);
    col=bgOver(col,ink,glow*cover(spark-.025));
  }
  return col + vec4(glow*(flame*exp(-13.*max(spark,0.))*(.5+surge)+bone*cover(spark)), 0.);
}

// Evaluate only the exposed head. Covered hoods skip the skull and mask.
vec4 oracleHead(vec2 face,vec4 col,vec3 black,vec3 ash,vec3 ivory,vec3 ember,float dry,float toothy){
  vec2 p=face;
  float side=sign(p.x);
  // Leave the cranium broad as the near cheek and sockets turn.
  p.x=abs(face.x-u_yaw*max(.0,.16-2.8*face.y*face.y));
  float gape=u_jaw*(.74+.26*sin(4.*T+.6));
  float skull=oval(p-vec2(0,.068),vec2(.224,.21));
  skull=min(skull,oval(p-vec2(.133,-.034),vec2(.077,.085)));
  skull=min(skull,oval(p-vec2(0,-.127),vec2(.138,.09)));
  float jaw=oval(p+vec2(0,.187+gape),vec2(.141,.071));
  float mouth=max(p.x-.131,abs(p.y+.17+.5*gape)-.036-.5*gape);
  float mask=min(min(skull,jaw),mouth);
  vec2 socket=rot(-.27)*(p-vec2(.108,.018));
  float orbit=oval(socket,vec2(.077,.066));
  float nose=stroke(p,vec2(.009,-.027),vec2(.027,-.099),.005,.021);
  float shade=.11+dry*.64+1.8*p.y-.23*sin(31.*p.x+7.*p.y);
  shade+=.21*sin(17.*p.x+15.*p.y+2.*nib(p*3.));
  shade+=.48*cover(abs(p.y-.053-.46*p.x)-.013);
  shade+=.45*cover(abs(orbit-.019)-.009);
  shade+=.6*cover(abs(mask+.012)-.004);
  vec3 bone=mix(mix(black,ash,.3),ivory,u_bone*clamp(shade,0.,1.23));
  bone=mix(bone,black,cover(min(mouth,min(nose,orbit))));
  float k=p.x/.125*u_teeth;
  float enamel=abs(fract(k)-.5);
  float fang=.033+.036*pow(p.x/.125,3.)+.01*hash11(floor(k));
  float lip=max(p.y+.144,-p.y-.196-gape);
  float dent=max(max(-lip-fang,lip-.018),max(p.x-.125,(enamel-.425-3.2*lip)*.03));
  bone=mix(bone,ivory*(.68+.54*toothy),cover(dent));
  float eye=length(socket*vec2(1.,.85));
  bone+=ember*u_fire*(1.6*cover(eye-.019)+.68*exp(-eye*43.));
  vec4 backing=u_cowl>.5?vec4(black,0.):col;
  vec4 head=bgOver(bgOver(backing,black,cover(mask-.009)),bone,cover(mask));
  if(u_face>.5){
    // The sockets and forehead stay in the same head frame as the crown.
    vec2 r=vec2(abs(face.x),face.y);
    float shell=oval(r-vec2(0,.07),vec2(.218,.214));
    float brow=stroke(r,vec2(.018,.032),vec2(.193,.122),.048,.017);
    float cheek=stroke(r,vec2(.176,.04),vec2(.125,-.189),.056,.009);
    float edgeD=min(shell,min(brow,cheek));
    float glint=cover(abs(edgeD+.012)-.006);
    float lit=clamp(.28+.45*dry-.25*side+.21*sin(39.*r.x-8.*r.y),0.,1.);
    vec3 metal=mix(black,ash,lit)+ivory*u_bone*(.7*glint+.24*lit);
    float gaze=oval(rot(-.35)*(p-vec2(.096,.002)),vec2(.071,.026));
    vec3 plate=metal;
    float part=1., ridge=1.;
    if(u_face<1.5){
      // Fluted helm and a crown of five tapering spires.
      float k=clamp(floor(r.x/.085+.5),0.,2.);
      vec2 foot=vec2(.085*k,.163-.014*k);
      vec2 peak=foot+vec2(.018*k,u_crest*(1.-.26*k));
      float spike=stroke(r,foot,peak,.048,.001);
      float visor=min(cheek,stroke(r,vec2(.03,.162),vec2(.008,-.262),.043,.006));
      float shield=max(r.x-.169,-.255+1.06*r.x-r.y);
      shield=max(shield,r.y-.041);
      float flute=abs(fract(r.x*46.)-.5);
      plate=mix(black,metal,.44+.39*smoothstep(.2,.47,flute));
      edgeD=min(edgeD,shield);
      part=min(min(spike,visor),brow);
      ridge=min(abs(part+.011)-.004,abs(r.x-.014)-.006);
      gaze=oval(rot(-.39)*(p-vec2(.096,.002)),vec2(.086,.013));
    }else if(u_face<2.5){
      // Three cheek feathers follow the skull. A curved bill hooks
      // toward the near side instead of mirroring at the midline.
      for(int k=0;k<3;k++){
        float j=float(k);
        float feather=stroke(r,vec2(.13,.074-j*.05),vec2(.24+.23*u_crest-.035*j,.15-j*.23),.058,.001);
        edgeD=min(edgeD,feather);
        plate+=ivory*dry*.57*cover(abs(feather+.011)-.004);
      }
      float t=clamp((.054-face.y)/(.22+.34*u_crest),0.,1.);
      float dx=face.x-u_yaw*.18-.11*t*t*(1.-2.*t);
      float beak=max(abs(dx)-.088*pow(1.-t,.72),max(face.y-.054,-face.y-.166-.34*u_crest));
      part=min(beak,brow);
      ridge=min(abs(dx)-.006,abs(beak+.01)-.004);
      gaze=length(p-vec2(.123,.008))-.034;
    }else if(u_face<3.5){
      float muzzle=stroke(p,vec2(0,.053),vec2(0,-.244),.096,.057);
      float socket=oval(p-vec2(.031,-.228),vec2(.017,.041));
      part=min(brow,max(muzzle,-socket));
      ridge=min(abs(part+.012)-.005,abs(p.x-.008)-.003);
      edgeD=min(edgeD,stroke(r,vec2(.151,.002),vec2(.372,-.061),.048,.002));
      gaze=oval(p-vec2(.129,.0),vec2(.053,.018));
    }else if(u_face<4.5){
      vec2 eyePos=face-vec2(.10*u_yaw,.062);
      float lid=oval(eyePos,vec2(.168,.113));
      part=min(abs(lid)-.017,stroke(r,vec2(.17,.18),vec2(.29,.23+u_crest*.44),.042,.002));
      ridge=abs(lid+.003)-.005;
      edgeD=min(edgeD,oval(r+vec2(0,.087),vec2(.161,.143)));
      plate*=.45+.45*smoothstep(.16,.48,abs(fract(42.*r.x)-.5));
      gaze=lid+.021;
    }else if(u_face<5.5){
      vec2 root=vec2(.131,.172), end=vec2(.29+.23*u_crest,.26+.64*u_crest);
      part=stroke(r,root,end,.046,.004);
      for(int j=0;j<4;j++){
        float t=.18+.21*float(j);
        vec2 fork=mix(root,end,t);
        vec2 spur=fork+vec2(j==1?-.078:.091,u_crest*(.42-.26*t));
        part=min(part,stroke(r,fork,spur,.023,.001));
      }
      float snout=stroke(p,vec2(.04,.061),vec2(0,-.238),.108,.067);
      part=min(part,max(snout,-oval(p-vec2(.036,-.218),vec2(.015,.047))));
      edgeD=min(edgeD,stroke(r,vec2(.158,.044),vec2(.344,.14),.055,.002));
      ridge=abs(part+.012)-.005;
      gaze=oval(rot(-.44)*(p-vec2(.137,.024)),vec2(.045,.024));
    }else{
      float t=clamp((r.y-.15)/(.12+u_crest),0.,1.);
      float shaft=.07+.24*t*t+.04*sin(T)*t;
      float plume=max(abs(r.x-shaft)-.014-.047*sin(PI*t)*abs(sin(74.*t)),max(.15-r.y,r.y-.27-u_crest));
      part=min(plume,stroke(r,vec2(.042,-.065),vec2(.084,-.246),.049,.001));
      ridge=abs(part+.008)-.004;
      gaze=oval(rot(.34)*(p-vec2(.136,.04)),vec2(.074,.121));
      plate+=ivory*.36*dry*cover(abs(sin(91.*r.y+17.*r.x))-.34);
    }
    head=bgOver(backing,black,cover(edgeD-.009));
    head=bgOver(head,plate,cover(edgeD));
    vec3 trim=mix(ash,ivory,clamp(u_bone*(lit+.64*cover(ridge)),0.,1.));
    head=bgOver(head,trim,cover(part));
    head=bgOver(head,black,cover(gaze-.007));
    float halo=length(p-vec2(.112,.004));
    head.rgb+=ember*u_fire*(1.3*cover(gaze)+.54*exp(-halo*21.));
    head.rgb+=ivory*u_fire*.83*cover(halo-.008);
    if(u_face==4.){
      vec2 iris=face-vec2(.1*u_yaw+.042*sin(T),.062);
      head=bgOver(head,black,cover(oval(iris,vec2(.021,.078))));
      head=bgOver(head,ivory,cover(length(iris-vec2(.025,.032))-.015));
    }else if(u_face==6.){
      vec2 cells=fract(p*82.)-.5;
      head=bgOver(head,black,.68*cover(gaze)*smoothstep(.28,.48,length(cells)));
    }
  }
  return head;
}

vec3 image(vec2 uv){
  uv.y-=u_hover*sin(T);
  hair=1./(uZoom*uRes.y*u_size);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 base=(uv-vec2(0,u_height+u_breath*sin(T*2.)))/u_size;
  float toothy=tooth(base), dry=toothy+.65*nib(base*2.);
  vec3 black=dye(0.), ash=dye(.22), ivory=dye(.62), ember=dye(.82);
  // Bound the body pass including bristle displacement and edge smoothing.
  if(u_cloak>0. && base.y<.29+hair && base.y> -1.56-hair){
    vec2 b=drag(base*.82)/.82;
    // A fan of ragged folds and exposed ribs. Mantle follows the chest.
    // A pinned collar with increasingly delayed folds toward the hem.
    float fall=max(-b.y-.1,0.);
    float trail=u_wind*fall*fall*(.76+.44*sin(T-fall*u_lag));
    b.x-=trail;
    vec2 c=vec2(abs(b.x+.04*sin(T+b.y*6.)*b.y),-b.y);
    float radius=length(c);
    float fold=atan(c.x,c.y+.00001)+.08*sin(8.*radius-T);
    float pleat=sin(21.*fold+2.1*sin(radius*5.)+nib(b)*3.);
    float coat=max(.04+.47*c.x-c.y,c.x-.16-.38*c.y-.085*pleat);
    coat=max(coat,radius-.94-.17*pleat);
    float ribs=abs(fract((c.y+1.7*c.x*c.x+dry*.016)*10.)-.5);
    float sheen=smoothstep(.67,1.,pleat)*dry;
    if(c.x<.285-.14*c.y && c.y>.235) sheen=.04+smoothstep(.23,.45,ribs)*(1.24-c.x)*dry;
    else sheen+=.42*dry*cover(abs(coat+.019)-.008);
    vec3 cloth=mix(black,ash,.085)+ivory*sheen*.94;
    if(u_veil>0.){
      float side=sign(b.x);
      float drape=c.y+sqrt(.003+c.x*c.x)*.67+.055*sin(fold*7.+side+T-fall*u_lag);
      float ridge=sin(38.*drape+4.*nib(b)+.66*sin(79.*drape));
      float lapel=abs(c.x-.19-.16*c.y-.046*sin(9.*c.y-T+side));
      float rim=cover(lapel-.014)+.55*cover(abs(coat+.021)-.012);
      float highlight=smoothstep(.56,1.,ridge)*(.29+.59*dry);
      float silk=clamp(rim*dry+highlight+.22*pleat,.0,1.);
      cloth=mix(cloth,mix(black,ash,.18)+ivory*silk*u_silk,u_veil);
    }
    // Separate silhouettes beneath the common neck and shoulder line.
    if(u_body==1.){
      float spine=abs(b.x)-.028-.014*cos(92.*b.y);
      float sternum=stroke(c,vec2(0,.18),vec2(0,.68),.069,.017);
      float collar=stroke(c,vec2(0,.32),vec2(.23,.28),.026,.043);
      float cage=1.;
      for(int i=0;i<7;i++){
        float j=float(i), width=.262-.004*j*j;
        vec2 rib=vec2(c.x,c.y-.36-.067*j);
        float arch=oval(rib,vec2(width,.106));
        cage=min(cage,max(abs(arch)-.016,rib.y-.026+.13*max(0.,.16-c.x)));
      }
      coat=min(min(collar,sternum),min(cage,max(spine,abs(b.y+.61)-.48)));
      float lit=.35+.45*dry+.22*cos(94.*(c.y+.43*c.x*c.x));
      cloth=mix(ash,ivory,lit*u_bone);
      cloth=mix(cloth,black,.82*cover(abs(coat)-.005));
    }else if(u_body==2.){
      // Overlapping angular lames with a raised central ridge and rivets.
      float v=c.y-.46*c.x;
      float band=fract((v+.046)*9.);
      float width=.33-.17*smoothstep(.32,.74,c.y)+.047*band;
      coat=max(max(c.x-width,.14-v),v-.86);
      float rim=min(abs(band-.88)*.11,abs(c.x-width+.018));
      float rivet=length(vec2(c.x-width+.05,(band-.55)*.11))-.012;
      float shine=pow(.5+.5*sin(19.*b.x+2.*sin(T)+2.*v),6.);
      cloth=mix(black,ash,.23+.6*band)+ivory*dry*(.72*shine+.8*cover(rim-.007)+cover(rivet));
      cloth=mix(cloth,ember,cover(abs(c.x-.023)-.005)*(.6+.4*sin(T*3.-v*13.)));
    }else if(u_body==3.){
      float t=max(0.,-base.y-.3);
      float x=b.x-.33*sin(6.*t)*sin(T-4.*t)*smoothstep(0.,.56,t);
      float w=.246-.16*smoothstep(.04,.8,t);
      float u=x/w;
      coat=max(abs(x)-w,max(base.y+.13,-base.y-1.53));
      float scutes=fract(16.*t+.38*u*u);
      float scale=length(vec2(fract(19.*x+.5*mod(floor(t*19.),2.))-.5,fract(t*19.)-.32));
      float edge=abs(u)<.48?abs(scutes-.12):abs(scale-.46);
      cloth=mix(black,ash,.3+.5*dry)+ivory*(.16+.48*cover(edge*.05-.004))*dry*max(0.,1.-u*u);
      cloth+=ember*.7*cover(abs(abs(u)-.51)*w-.007);
    }
    col=bgOver(col,cloth,cover(coat)*u_cloak);
  }
  vec2 p=rot(u_turn*sin(T))*drag(base*1.7)/1.7;
  vec2 face=p;
  float side=sign(p.x);
  float horn=u_horn*(1.-max(0.,side*u_broken));
  p.x=abs(p.x);
  float h=(p.y-.137)/max(horn,.001);
  if(u_cowl<.5 && u_horn>0. && h>=0. && h<1.){
    float x=.122+u_flare*(h+.26*sin(PI*h))-.046*sin(h*TAU);
    float w=.059*pow(1.-h,.78);
    float band=.17*sin(79.*h+13.*p.x)+.63*dry+.22;
    col=bgOver(col,mix(black,ivory,clamp(band+.32*sign(x-p.x),0.,1.)),cover(abs(p.x-x)-w));
  }
  // The ram's external coils remain visible even when its face is hidden.
  if(u_face==3.){
    vec2 r=vec2(abs(face.x),face.y);
    vec2 v=r-vec2(.241,.083);
    float theta=atan(v.y,v.x+.00001);
    float s=fract((theta-2.85)/TAU);
    float rr=(.13+.24*u_crest)*(.19+.72*s);
    float ring=abs(length(v)-rr)-.012-.065*s;
    float notch=.35+.24*sin(theta*32.+length(v)*16.)+.37*dry;
    col=bgOver(col,mix(black,ivory,notch*u_bone),cover(ring));
  }
  vec4 head=col;
  if(u_cowl<.5) head=oracleHead(face,col,black,ash,ivory,ember,dry,toothy);
  if(u_cowl>.5){
    // Face, hood and ornaments share the head's turn. The outer hem lags
    // further behind than the collar when the figure drifts.
    // Stage the reveal in local coordinates. A single control can scrub
    // the same sequence forward or backward without changing saved parts.
    float progress=.5-.5*cos(T*u_cycles);
    if(u_ritual==0.) progress=1.;
    if(u_ritual==3.) progress=u_stage;
    if(u_ritual==4.) progress=smoothstep(0.,.86,uHitPulse);
    float awaken=smoothstep(.08,.86,progress);
    float crown=smoothstep(.24,.87,progress);
    float reveal=u_ritual>=2.?smoothstep(.68,.98,progress):0.;
    float adorn=u_jewels*smoothstep(.17,.67,progress);
    float tatters=u_fray*(.36+.64*awaken);
    float excess=awaken*clamp(u_drama+u_hit*uHitPulse*.42,0.,1.);
    float power=u_fire*(.72+.18*sin(T*3.)+.6*u_hit*uHitPulse);
    float falloff=max(0.,-face.y);
    vec2 h=face;
    h.x-=u_wind*falloff*falloff*.45*sin(T-falloff*u_lag);
    float y=h.y, x=abs(h.x), sideH=sign(h.x);
    float peak=u_peak+.13*excess;
    float apex=u_cowl==1.?peak:(u_cowl==2.?.32:peak*.87);
    float t=clamp((y-.055)/max(.01,apex-.055),0.,1.);
    float width=.284+.11*excess;
    float bend=.19*t*t*(.77+.23*sin(T));
    float hoodX=abs(h.x-(u_cowl==1.?bend:0.));
    float topWidth=width;
    if(u_cowl==1.) topWidth*=pow(1.-t,.77);
    if(u_cowl==2.) topWidth*=sqrt(max(0.,1.-t*t));
    if(u_cowl==3.) topWidth*=1.+.26*t-.97*smoothstep(.68,1.,t);
    float weave=nib(h);
    float fold=sin(45.*(x+.32*y)+3.*weave+.56*sin(9.*y+T+sideH));
    float spread=smoothstep(.07,.42,falloff);
    float shoulder=width+spread*(.25+.28*excess)+.024*fold;
    if(u_cowl==1.) shoulder-=.18*spread;
    if(u_cowl==3.) shoulder+=.22*exp(-abs(y+.39)*9.)-.14*spread;
    float rip=.5+.5*sin(32.*x+1.1*sin(18.*x+sideH+T)+2.*weave);
    float hem=.43+.29*spread+.36*excess+tatters*(.38*rip+.21*fold);
    if(u_cowl==3.) hem=.72+.44*x+.17*tatters*fold;
    if(u_cowl==2.) hem+=.16*cos(x*4.);
    float shell=max(max(hoodX-(y>.055?topWidth:shoulder),y-apex),-y-hem);
    // Reopen the front under the clasp to reveal the body.
    if(y<-.42) shell=max(shell,(falloff-.42)*.49-x);
    float blink=smoothstep(.03,.31,progress);
    float blaze=blink*max(0.,power*(1.+excess));
    vec4 textile = vec4(black, 0.);
    if(shell<hair){
      float arch=.178-.42*x-2.6*x*x;
      float hollow=max(y-arch,max(x-.19-.04*sin(10.*y),-y-.303+.81*x));
      float rim=abs(hollow-.025)-.009;
      float trim=abs(shell+.017)-.007;
      float pleat=.5+.5*sin(63.*(hoodX+.13*y+.22*t)+2.7*weave+.5*fold);
      float gloss=(.22+.78*dry)*(.48*pleat+.25*fold+.34);
      textile=vec4(mix(black,ash,clamp(gloss+.18*sideH,0.,1.)), 0.);
      textile.rgb+=ivory*(.04+.23*u_silk)*gloss*gloss;
      textile=bgOver(textile,ivory*(.45+.54*dry),cover(min(rim,trim))*(.47+.45*excess));
      // Embroidered lozenges on the two stole panels, narrow at the neck.
      float band=x-.145-.29*falloff-.018*sin(y*12.+T+sideH);
      float stitch=abs(fract((y+.36)*7.)-.5);
      float brocade=min(abs(abs(band)-.061)-.005,abs(abs(band)+.093*stitch-.038)-.006);
      if(y<-.38) textile=bgOver(textile,ivory*(.55+.42*dry),cover(brocade)*adorn);
      if(u_cowl==3. && y>.19){
        vec2 sigil=vec2(x,y-.34);
        float mark=min(abs(length(sigil)-.079)-.009,abs(sigil.x)-.007);
        mark=min(mark,max(abs(y-.236)-.007,x-.061));
        textile=bgOver(textile,ivory,cover(mark)*adorn);
      }
      textile=bgOver(textile,black*.25,cover(hollow));
      float socketD=1.;
      if(u_eyes==1.) socketD=oval(rot(-.29)*(vec2(x,y)-vec2(.078,.006)),vec2(.05,.009+.008*excess));
      if(u_eyes==2.){
        vec2 v=h-vec2(.029*sin(T),.007);
        socketD=max(oval(v,vec2(.115,.051)),.012-abs(v.x));
      }
      if(u_eyes==3.){
        for(int j=0;j<3;j++){
          float k=float(j);
          vec2 v=vec2(x,y)-vec2(.043+.026*k,.065-.077*k);
          socketD=min(socketD,oval(rot(.37-.39*k)*v,vec2(.033,.016)));
        }
      }
      socketD+=.056*(1.-blink);
      textile.rgb+=ember*blaze*(cover(socketD)+.62*exp(-max(socketD,0.)*31.));
      textile=bgOver(textile,ivory,cover(socketD+.007)*min(1.,blaze*.7));
      // Crown and horns sit behind the hood. The central fan is continuous
      // across the mirror plane, with a single point at its centre.
      // A fissure opens from the brow, leaving a lit edge as the face emerges.
      if(reveal>0.){
        float aperture=oval(h-vec2(0.,.01),vec2(.239,.323));
        float crack=aperture+.3*(1.-reveal)+.047*nib(h*1.7);
        float openFace=cover(crack)*smoothstep(0.,.14,reveal);
        if(openFace>0.){
          head=oracleHead(face,col,black,ash,ivory,ember,dry,toothy);
          textile=bgOver(textile,head,openFace);
        }
        textile.rgb+=ember*cover(abs(crack)-.009)*4.*reveal*(1.-reveal);
      }
    }
    vec4 result=col;
    // Repeat a single painted glyph in polar sectors. The outer ticks
    // turn against the inner band. Both return home after a full loop.
    if(u_seal>.5){
      vec2 z=base+vec2(0.,.17);
      float r=length(z), a=atan(z.y,z.x+1e-6);
      float orbit=.76+.23*awaken+.032*u_hit*uHitPulse;
      float band=r-orbit+.008*nib(z);
      float rings=min(abs(abs(band)-.132)-.009,abs(band+.175)-.005);
      float tick=abs(sin(48.*a+T));
      rings=min(rings,max(abs(band-.173)-.027,.022*tick-.006));
      float count=u_seal==1.?20.:(u_seal==2.?9.:12.);
      float pitch=2.*PI/count;
      float angle=mod(a+.5*pitch-2.*T/count,pitch)-.5*pitch;
      vec2 q=vec2(r*sin(angle),band)+.004*vec2(nib(z*2.),nib(z.yx));
      float glyph;
      if(u_seal==1.){
        // Alternating forked staves and suspended diamonds.
        float alternate=step(0.,cos(a*10.-T));
        q.x=abs(q.x);
        glyph=stroke(q,vec2(0.,-.092),vec2(0.,.09),.013,.006);
        glyph=min(glyph,stroke(q,vec2(0.,-.03),vec2(.073,.056),.014,.006));
        glyph=min(glyph,stroke(q,vec2(0.,.091-.17*alternate),vec2(.073,.056-.11*alternate),.009,.009));
      }else if(u_seal==2.){
        float lid=length(vec2(q.x,abs(q.y)+.15))-.25;
        glyph=min(abs(lid)-.011,abs(length(q)-.077)-.012);
        glyph=min(glyph,oval(q-vec2(.032*sin(2.*T),0.),vec2(.023,.068)));
        result=bgOver(result,black,cover(lid));
      }else{
        glyph=max(length(q)-.102,.088-length(q-vec2(.049,.033)));
        glyph=min(glyph,abs(q.x-.128)+.67*abs(q.y)-.031);
      }
      float ink=min(glyph,rings);
      float light=.28+.72*awaken;
      result=bgOver(result,black,light*cover(ink-.014));
      result=bgOver(result,mix(ember,ivory,.64),light*cover(ink));
      result.rgb+=ember*light*.4*exp(-32.*max(ink,0.));
    }
    float metal=1.,etch=1.;
    if(u_regalia==1.){
      for(int j=0;j<6;j++){
        float k=float(j)/5.;
        vec2 start=vec2(.23*k,.22-.15*k);
        vec2 end=start+smoothstep(.24+.16*k,.83+.16*k,progress)*vec2(k*(.19+.47*excess),(.17+.59*excess)*(1.-.63*k)+.085*cos(float(j)*PI));
        vec2 v=vec2(x,y);
        metal=min(metal,stroke(v,start,end,.057-.015*k,.001));
        etch=min(etch,stroke(v,start,end,.009,.001));
      }
    }else if(u_regalia==2.){
      vec2 v=vec2(x,y);
      vec2 last=vec2(.16,.05);
      for(int j=1;j<=8;j++){
        float k=float(j)*.125*crown;
        vec2 next=vec2(.16+(.26+.46*excess)*sin(k*2.36),.05+(.29+.53*excess)*k*k);
        metal=min(metal,stroke(v,last,next,.119*(1.125-k),.119*(1.-k)));
        if(j<7) etch=min(etch,stroke(v,next,next+vec2(-.04,.061)*(1.-k),.008,.001));
        last=next;
      }
    }else if(u_regalia==3.){
      vec2 v=h-vec2(0.,.11);
      float r=length(v), a=atan(v.y,v.x+1e-6);
      float scale=.38*crown+.22*excess;
      float rays=pow(.5+.5*cos(36.*a+2.*T),9.);
      float len=.04+(.11+.27*excess)*crown*rays*(.74+.26*cos(9.*a-T));
      metal=min(abs(r-scale)-.018,abs(r-scale-.044)-.006);
      metal=min(metal,max(r-scale-len,scale-r));
      etch=abs(r-scale)-.006;
    }
    // A second cloth silhouette behind the shoulders. Travel time grows
    // toward the hem, leaving the collar fixed when the wind reverses.
    if(u_cape>.5){
      float drop=clamp((-base.y-.23)/1.17,0.,1.);
      float wave=2.*T-drop*5.;
      float sweep=drop*drop*(u_wind*.42+u_billow*.29*sin(2.*T-drop*5.));
      float across=abs(base.x-sweep);
      float span=.49+.61*sqrt(drop)+.15*excess;
      float pleats=sin(29.*across/span+u_billow*drop*3.*sin(wave+across*5.));
      float edge=span+.067*drop*pleats+.09*u_billow*drop*sin(wave+sideH);
      float border=1.28+base.y+.09*u_billow*sin(wave+across*7.);
      float inner=.12+.25*drop;
      if(u_cape==1.){
        inner=.31+.41*drop;
        border-=.31*abs(sin(12.*across/span));
      }else if(u_cape==2.){
        border-=.22*sqrt(abs(sin(11.*across/span)));
      }else{
        border+=.24*pleats+.13*sin(71.*across+drop*3.+u_billow*sin(wave))+.13*nib(base*3.);
      }
      float cloth=max(max(inner-across,across-edge),max(base.y+.19+.42*max(0.,across-.38),-border));
      float stitch=abs(cloth+.047)-.009;
      vec3 velvet=mix(black,ash,clamp(.59+.39*pleats+.35*dry,0.,1.));
      velvet+=ivory*.22*pow(.5+.5*pleats,5.);
      velvet=mix(velvet,ivory*.78,cover(stitch));
      if(u_cape==3.) velvet+=ember*(.5+blaze)*exp(-abs(border)*11.);
      result=bgOver(result,black,cover(cloth-.016));
      result=bgOver(result,velvet,cover(cloth));
    }
    // Fold paired bones toward the shoulder before they emerge. Each
    // segment starts at the preceding joint, including during a manual scrub.
    float growth=smoothstep(.16,.93,progress);
    if(u_mutation>.5 && growth>0. && abs(base.x)<1.72+hair && abs(base.y)<1.68+hair){
      vec2 v=vec2(abs(base.x),base.y);
      float bones=2., joints=2.;
      if(u_mutation==1.){
        for(int j=0;j<3;j++){
          float k=float(j);
          float f=smoothstep(.12*k,.74+.12*k,growth);
          vec2 root=vec2(.21,-.28-.18*k);
          vec2 elbow=root+f*vec2(.45+.19*k,.93-.42*k+.09*sin(T*2.+k));
          vec2 wrist=elbow+f*vec2(.41-.02*k,-.18-.16*k+.12*cos(T*2.+k));
          vec2 hook=wrist+f*vec2(-.025,-.17);
          bones=min(bones,stroke(v,root,elbow,.076,.036));
          bones=min(bones,stroke(v,elbow,wrist,.044,.028));
          bones=min(bones,stroke(v,wrist,hook,.045,.024));
          bones=min(bones,stroke(v,hook,hook+f*vec2(-.118,-.086),.026,.001));
          bones=min(bones,stroke(v,elbow,elbow+f*vec2(.053,.15),.038,.001));
          joints=min(joints,length(v-elbow)-.063);
        }
      }else if(u_mutation==2.){
        vec2 root=vec2(.2,-.42);
        vec2 joint=root+growth*vec2(.49,1.03+.12*sin(2.*T));
        vec2 tip=joint+growth*vec2(.68,.31+.14*sin(2.*T-.64));
        bones=stroke(v,root,joint,.094,.044);
        bones=min(bones,stroke(v,joint,tip,.067,.002));
        joints=length(v-joint)-.091;
        for(int j=0;j<6;j++){
          float k=float(j)/6.;
          vec2 knuckle=mix(joint,tip,k);
          float reach=smoothstep(.1,.91,growth);
          vec2 bend=knuckle+reach*vec2(.09+.11*k,-.51+.12*k+.09*cos(T*2.-2.*k));
          vec2 claw=bend+reach*vec2(-.12+.23*k,-.76+.43*k);
          bones=min(bones,stroke(v,knuckle,bend,.038,.021));
          bones=min(bones,stroke(v,bend,claw,.026,.001));
          joints=min(joints,length(v-bend)-.038);
        }
      }else{
        vec2 last=vec2(.15,.056);
        for(int j=1;j<=6;j++){
          float k=float(j)/6.;
          float f=k*growth;
          vec2 next=vec2(.15+1.02*sin(1.88*f),.056+.33*f+.72*f*f);
          bones=min(bones,stroke(v,last,next,.087-.079*(k-.1667),.087-.079*k));
          if(j<6){
            float bud=smoothstep(.12*k,.69+.31*k,growth);
            vec2 fork=next+bud*vec2(-.094,.23+.15*k);
            bones=min(bones,stroke(v,next,fork,.048,.019));
            bones=min(bones,stroke(v,fork,fork+bud*vec2(.041,.24-.13*k),.022,.001));
            bones=min(bones,stroke(v,fork,fork+bud*vec2(-.136,.108),.022,.001));
          }
          last=next;
        }
      }
      float outline=min(bones,joints)+.011*nib(v*2.);
      vec3 marrow=mix(ash,ivory,clamp(.45+.54*dry+.35*cos(39.*v.x+23.*v.y),0.,1.));
      marrow+=ivory*.52*cover(abs(outline+.012)-.006);
      marrow=mix(marrow,ember,cover(joints+.019));
      result=bgOver(result,black,cover(outline-.017));
      result=bgOver(result,marrow,cover(outline));
    }
    float forge=smoothstep(0.,.3,crown);
    vec3 gold=mix(ash,ivory,clamp(.23+.78*dry+.24*fold,0.,1.));
    gold+=ember*.62*cover(etch)*blaze;
    result=bgOver(result,black,forge*cover(metal-.009));
    result=bgOver(result,gold,forge*cover(metal));
    result=bgOver(result,black,cover(shell-.009));
    result=bgOver(result,textile,cover(shell));
    // The breastplate follows the ribs, independent of the loose hem.
    if(u_cuirass>.5 && abs(base.x)<.96+hair && base.y<.26+hair && base.y> -1.37-hair){
      vec2 chest=vec2(abs(base.x),-base.y-.36);
      float ax=chest.x, down=chest.y;
      float shellD=1., filigree=1.;
      if(u_cuirass==1.){
        shellD=stroke(chest,vec2(0.,.04),vec2(0.,.86),.046,.012);
        for(int j=0;j<5;j++){
          float k=float(j), span=.46-.049*k;
          float rib=.1+.138*k-.115*sin(3.7*ax/span);
          float arc=max(abs(down-rib)-.042*(1.-.9*ax/span),ax-span);
          shellD=min(shellD,arc);
        }
        shellD=min(shellD,stroke(chest,vec2(.22,.014),vec2(.75,-.27-.23*excess),.105,.002));
        filigree=abs(shellD+.018)-.006;
      }else if(u_cuirass==2.){
        float rim=down+.65*ax;
        shellD=max(max(ax-.425+.16*down,.12-rim),rim-.81);
        float ridge=abs(mod(rim,.135)-.067)-.009;
        vec2 boss=chest-vec2(0.,.36);
        float angle=atan(boss.y,boss.x+.0001);
        float sun=length(boss)-.108;
        filigree=min(max(ridge,.09-sun),min(abs(sun)-.014,
          max(abs(sin(8.*angle))*.073-.02,abs(sun-.063)-.053)));
        shellD=min(shellD,oval(chest-vec2(.48,.014),vec2(.249,.157)));
      }else{
        for(int j=0;j<7;j++){
          float k=float(j);
          vec2 root=vec2(.016,.103*k+.056);
          vec2 tip=vec2(.84-.052*k,-.22+.156*k-.09*excess);
          float quill=stroke(chest,root,tip,.083,.003);
          shellD=min(shellD,quill);
          filigree=min(filigree,stroke(chest,root,tip,.015,.004));
        }
      }
      vec3 steel=mix(ash,ivory,clamp(.32+.34*dry+.24*cos(16.*ax+down*5.-T),0.,1.));
      if(u_cuirass==1.) steel=mix(steel,ivory,.47);
      if(u_cuirass==3.) steel*=.52;
      steel=mix(steel,black,cover(filigree-.009));
      steel=mix(steel,ivory+ember*.35*awaken,cover(filigree));
      steel+=ivory*.55*cover(abs(shellD+.012)-.006);
      result=bgOver(result,black,cover(shellD-.018));
      result=bgOver(result,steel,cover(shellD));
    }
    // Swags are fixed at both ends, with motion concentrated at the centre.
    float trail=1.;
    for(int j=0;j<3;j++){
      float k=float(j), span=.29+.23*excess+.037*k;
      float f=x/span;
      float sag=(1.-f*f)*(.085+.062*k+.021*sin(T*2.+k));
      float d=abs(y+.326+sag);
      trail=min(trail,max(d-.005-.005*step(.46,fract(f*19.)),x-span));
    }
    // Long chains on the high settings hang from the outer clasps.
    if(excess>.45){
      float lengthY=(excess-.45)*.91;
      float drop=-y-.326;
      float dx=x-.29-.23*excess-.045*drop*sin(T*2.+sideH);
      float chain=max(abs(dx)-.006-.005*sin(123.*drop),max(-drop,drop-lengthY));
      float tipD=abs(dx)+.42*abs(drop-lengthY)-.028;
      trail=min(trail,min(chain,tipD));
    }
    float gem=abs(h.x)+.59*abs(y+.438)-.056;
    result=bgOver(result,gold,cover(trail)*adorn);
    result=bgOver(result,ivory,cover(gem-.009)*adorn);
    result=bgOver(result,ember*(.54+.69*blaze),cover(gem)*adorn);
    // The upper teeth stay on the face while the lower row follows the chin.
    float gape=u_maw*smoothstep(.42,.98,progress);
    if(gape>0.){
      vec2 jaw=vec2(abs(face.x),-face.y);
      float depth=.12+gape*.51;
      float edge=jaw.x-.154+.047*jaw.y/depth;
      float mouth=max(edge,max(.071+.33*jaw.x-jaw.y,jaw.y-depth+.52*jaw.x));
      float alpha=smoothstep(0.,.22,gape);
      result=bgOver(result,ivory,alpha*cover(mouth-.021));
      result=bgOver(result,black+ember*.34*gape*exp(-jaw.x*18.),alpha*cover(mouth));
      float upper=abs(mod(jaw.x+.023,.046)-.023)+.17*(jaw.y-.112)-.019;
      float lower=abs(mod(jaw.x,.046)-.023)+.16*(depth-jaw.y-.05)-.018;
      result=bgOver(result,ivory,alpha*cover(mouth)*cover(min(upper,lower)));
    }
    if(u_familiar>.5) result=conjure(result,base,black,ivory,ember,awaken);
    return bgDone(result);
  }
  if(u_veil<=0.) return bgDone(head);
  float flap=max(-face.y,0.);
  face.x-=u_wind*flap*flap*sin(T-flap*u_lag);
  vec2 hood=vec2(abs(face.x),face.y);
  float hem=.27+.1*sin(31.*face.x+2.*T)+.17*dry;
  float mantle=max(oval(hood-vec2(0.,.088),vec2(.234,.226)),.08-hood.y);
  mantle=min(mantle,max(max(hood.x-.228-.12*flap,-hood.y-hem),hood.y-.09));
  float arch=.134-.14*pow(hood.x/.166,2.)+.027*dry;
  float opening=max(hood.y-arch,hood.x-.156-.039*sin(11.*hood.y));
  float strands=sin(94.*(hood.x+.035*sin(11.*face.y+T+side)+.3*max(0.,face.y)));
  float seam=cover(abs(opening-.008)-.013);
  float piping=cover(abs(mantle+.014)-.009);
  float stain=clamp(.47+.28*strands+.4*dry+.36*piping+.55*seam,.0,1.28);
  vec3 fabric=mix(ash,ivory,u_silk*stain);
  fabric=mix(fabric,black,cover(opening+.026*strands));
  vec2 slit=rot(-.33)*(hood-vec2(.071,.025));
  fabric+=ember*u_fire*cover(oval(slit,vec2(.026,.008)));
  return bgDone(bgOver(head,bgOver(col,fabric,cover(mantle)),u_veil));
}`
  },
  watchBriar:{
    name:'Watching briar',group:'graphic',kind:'2d',bg:true,
    params:[
      ['count','Eyes',1,16,1,6,I],['size','Eye width',.035,.6,.005,.13],
      ['arc','Arc (turns)',0,1,.01,.7],['angle','Rotation (turns)',-.5,.5,.01,-.25],
      ['radius','Ring radius',0,1.6,.01,.76],['stretch','Horizontal stretch',.2,2,.01,1],
      ['bind','Connect eyes',0,1,1,0,B],['bow','Vine curvature',-.85,.85,.01,.35],
      ['barbs','Barbs per span',0,12,1,5,I],['stem','Vine width',.003,.05,.001,.016],
      ['twigs','Thorn length',0,1,.01,.67],['pupil','Pupil width',.02,.3,.01,.074],
      ['gaze','Gaze travel',0,.55,.01,.22],['blink','Blink depth',0,1,.01,1],
      ['blinks','Blinks / loop',1,12,1,2,I],['drift','Drift',0,.3,.01,.03],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
float eyeAngle(float j){return TAU*(u_angle+u_arc*((j+.5)/u_count-.5));}
vec2 eyePoint(float j){
  float a=eyeAngle(j);
  return vec2(cos(a)*u_stretch,sin(a))*(u_radius+u_drift*sin(T+9.*hash11(j+71.)));
}
// Work in each chord's tangent frame. Both branches hit the moving
// eye centres; the last span closes only on a complete ring.
float briarSpan(vec2 p,vec2 a,vec2 b,float j){
  float len=length(b-a);
  if(len<.001) return 10.;
  vec2 tangent=(b-a)/len;
  float t=dot(p-a,tangent)/len;
  if(t<0. || t>1.) return 10.;
  float y=dot(p-a,vec2(-tangent.y,tangent.x));
  float arch=4.*t*(1.-t)*min(.86,len);
  float bend=u_bow*arch*(.68+.22*sin(T+j)+.12*sin(9.*t+j));
  float rib=abs(y-bend)-u_stem*(1.24-.45*sin(PI*t));
  float shoot=abs(y+.47*bend)-u_stem*.54;
  if(u_barbs>0.){
    float k=t*u_barbs, x=fract(k);
    float spine=mod(floor(k),2.)<.5?1.:-1.;
    float h=min(.14,len/u_barbs)*spine;
    float thorn=stroke(vec2(x*len/u_barbs,y-bend),vec2(.29*len/u_barbs,0.),vec2(.78*len/u_barbs,h),1.24*u_stem,0.);
    rib=min(rib,thorn);
  }
  return min(rib,shoot);
}
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 p=drag(uv);
  vec3 dark=dye(0.), iris=dye(.59), red=dye(.38), spark=dye(.8);
  float dry=tooth(uv);
  if(u_bind>.5 && u_count>1.){
    float stem=10.;
    vec2 first=eyePoint(0.), prev=first;
    for(int k=1;k<=16;k++){
      float j=float(k);
      if(j>u_count || (j==u_count && u_arc<1.)) break;
      vec2 next=j==u_count ? first : eyePoint(j);
      stem=min(stem,briarSpan(p,prev,next,j));
      prev=next;
    }
    col=bgOver(col,dark,cover(stem-.005));
    col=bgOver(col,mix(dye(.2),spark,.32*dry),cover(stem));
  }
  for(int i=0;i<16;i++){
    float j=float(i);
    if(j>=u_count) break;
    float seed=hash11(j+71.);
    float a=eyeAngle(j);
    vec2 centre=eyePoint(j);
    float w=u_size*(.77+.43*seed);
    if(length(p-centre)>w*1.8+1.2*u_twigs) continue;
    vec2 q=rot(.38*sin(2.*a))*(uv-centre);
    vec2 v=rot(.38*sin(2.*a))*(p-centre);
    float x=abs(v.x), y=v.y;
    if(u_twigs>0. && x<u_twigs+w){
      float s=max(0.,x-w)/u_twigs;
      float vine=y-.17*sin(6.*x+T+j)*s;
      float twig=abs(vine)-w*.32*(1.-s);
      float barb=abs(vine+.14*fract(x*9.)*(1.-s))-.012*(1.-s);
      col=bgOver(col,mix(dark,dye(.2),.63*dry),cover(min(twig,barb)));
    }
    vec2 r=mix(q,v,.28)/w;
    float blink=1.-u_blink*pow(max(0.,cos(T*u_blinks+seed*TAU)),42.);
    float lid=abs(r.y)-(.43*blink+.01)*(1.-r.x*r.x);
    float outer=max(abs(r.x)-1.32,abs(r.y)-.59+.42*r.x*r.x);
    col=bgOver(col,mix(dark,dye(.2),.86*dry*cover(abs(outer+.078)-.039)),cover(outer*w));
    vec2 g=r-vec2(u_gaze*sin(T*2.+seed*8.),0.);
    vec3 eye=mix(red,iris,cover((length(g)-.34)*w));
    eye=mix(eye,dark,cover(oval(g,vec2(u_pupil,.36))*w));
    eye=mix(eye,spark,cover((length(g-vec2(.085,.17))-.078)*w));
    col=bgOver(col,eye,cover(max(lid,abs(r.x)-1.)*w));
  }
  return bgDone(col);
}`
  },
  forkFire:{
    name:'Fork fire',group:'graphic',kind:'2d',bg:true,
    params:[
      ['x','Source X',-1,1,.01,0],['y','Source Y',-1,1,.01,-.68],
      ['rays','Main strokes',1,9,1,3,I],['fan','Fan width',0,3,.01,1.64],
      ['tilt','Direction',-3.14,3.14,.01,0],['reach','Reach',.1,3,.01,2],
      ['fork','Fork spread',0,.8,.01,.39],['width','Stroke width',.002,.07,.001,.019],
      ['bend','Wander',0,.5,.01,.16],['pulse','Strike contrast',0,1,.01,.8],
      ['hits','Strikes / loop',1,24,1,6,I],['charge','Extra light',0,1,.01,0],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec4 col=vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 v=uv-vec2(u_x*uRes.x/uRes.y,u_y);
  vec2 p=drag(v);
  float ink=0., dry=tooth(uv);
  for(int i=0;i<9;i++){
    float j=float(i);
    if(j>=u_rays) break;
    float a=u_tilt+u_fan*((j+.5)/u_rays-.5);
    vec2 q=rot(a)*p;
    float t=q.y/u_reach;
    if(t<0. || t>1.) continue;
    float flash=pow(.5+.5*cos(T*u_hits+j*2.4),10.);
    float energy=min(1.,1.-u_pulse*(1.-flash)+u_charge);
    float beam=(noise1(q.y*5.+.6*sin(T*2.),j+1.)-.5)*1.7+.76*(noise1(q.y*13.+cos(T),j+21.)-.5);
    float x=q.x-u_bend*beam*smoothstep(0.,.24,t);
    float w=u_width*(1.15-.81*t)*(.6+.7*dry)*(.61+.66*energy);
    float d=abs(x)-w;
    if(u_fork>0.){
      for(int k=0;k<3;k++){
        float h=t-.12-.22*float(k);
        if(h<=0. || h>.4) continue;
        float gap=u_fork*h*(mod(j+float(k),2.)==0.?2.:-2.);
        d=min(d,abs(x-gap*(1.+.37*sin(q.y*24.+j+T)))-w*(.76-1.85*h));
      }
    }
    ink=max(ink,energy*cover(d));
  }
  float star=min(abs(v.x),abs(v.y));
  star=min(star,.72*abs(abs(v.x)-abs(v.y)));
  float flare=.6+.4*cos(T*u_hits);
  ink=max(ink,cover(star-u_width*.56+length(v)*.069)*flare);
  return bgDone(bgOver(col,mix(dye(.22),dye(.77),min(1.,ink+.22*dry)),ink));
}`
  }
});
