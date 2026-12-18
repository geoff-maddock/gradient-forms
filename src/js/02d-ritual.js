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
  vec3 col=mix(background(gl_FragCoord.xy/uRes),sky,u_opacity);
  if(u_moon>0.){
    vec2 m=uv-vec2(u_mx*uRes.x/uRes.y,u_my);
    m+=.018*u_rough*vec2(nib(m*3.),nib(m.yx*3.));
    float d=length(m)-u_moon;
    vec3 paint=mix(dye(.01),dye(.8),cover(u_moon-length(m-vec2(-1.8,.8)*u_moon*u_phase)));
    col=mix(col,paint,cover(d));
  }
  return col;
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
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y);
  vec3 col=background(gl_FragCoord.xy/uRes);
  float side=sign(uv.x), t=T*u_beats+side*u_skew;
  vec2 p=drag(uv);
  p=vec2(abs(p.x),p.y-u_root);
  float x=p.x/u_span;
  if(x<.04 || x>2.45) return col;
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
    float width=sin(PI*clamp(s,0.,1.));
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
        col=mix(col,dark,cover(d-.006)*u_web);
        col=mix(col,vane,cover(d)*u_web);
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
      col=mix(col,dark,cover(boundary-.014));
      col=mix(col,velvet,cover(boundary)*u_web);
    }
    float spar=max(abs(down)-.023*(1.-.67*s),max(-s,s-1.));
    col=mix(col,dark,cover(spar-.007));
    return mix(col,mix(quill,light,gritVal),cover(spar));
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
    col=mix(col,skin,u_web*cover(r-tail));
  }
  if(f>-.04 && f<1.04){
    float d=max(bone-.011*(1.-r/reach),r-reach);
    col=mix(col,dark,cover(d-.008));
    col=mix(col,mix(dye(.38),light,gritVal*.62),cover(d));
  }
  float crest=max(abs(angle-.18)*r*.65-.023*(1.-r),r-u_drop);
  float d=min(mainRib,crest);
  d=min(d,stroke(vec2(x,p.y),vec2(knuckle,peak),vec2(knuckle-.044,peak+.128),.033,.001));
  col=mix(col,dark,cover(d-.014));
  return mix(col,mix(dye(.34),light,smoothstep(.24,.79,gritVal)),cover(d));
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
      ['face','Head: skull · helm · raven · ram',0,3,1,0,I],['crest','Crown, bill or coil',0,.7,.01,.39],
      ['veil','Shroud coverage',0,1,.01,0],['silk','Pale cloth',0,1,.01,.84],
      ['wind','Cloth sweep',-.65,.65,.005,0],['lag','Fold delay',0,6,.01,2.5],
      ['broken','Horn imbalance',-.85,.85,.01,0],['yaw','Face angle',-.6,.6,.01,0],
      ['bone','Bone light',0,1,.01,.78],...PAINT_PARAMS
    ],
    glsl:TEMPERA+`
vec3 image(vec2 uv){
  hair=1./(uZoom*uRes.y*u_size);
  vec3 col=background(gl_FragCoord.xy/uRes);
  vec2 base=(uv-vec2(0,u_height+u_breath*sin(T*2.)))/u_size;
  vec2 b=drag(base*.82)/.82;
  float toothy=tooth(base), dry=toothy+.65*nib(base*2.);
  vec3 black=dye(0.), ash=dye(.22), ivory=dye(.62), ember=dye(.82);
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
  col=mix(col,cloth,cover(coat)*u_cloak);
  vec2 p=rot(u_turn*sin(T))*drag(base*1.7)/1.7;
  vec2 face=p;
  float side=sign(p.x);
  float horn=u_horn*(1.-max(0.,side*u_broken));
  p.x=abs(p.x);
  float h=(p.y-.137)/max(horn,.001);
  if(u_horn>0. && h>=0. && h<1.){
    float x=.122+u_flare*(h+.26*sin(PI*h))-.046*sin(h*TAU);
    float w=.059*pow(1.-h,.78);
    float band=.17*sin(79.*h+13.*p.x)+.63*dry+.22;
    col=mix(col,mix(black,ivory,clamp(band+.32*sign(x-p.x),0.,1.)),cover(abs(p.x-x)-w));
  }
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
  vec3 head=mix(mix(col,black,cover(mask-.009)),bone,cover(mask));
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
    }else{
      // Coiled horns and long nasal bridge.
      vec2 v=r-vec2(.241,.083);
      float theta=atan(v.y,v.x+.00001);
      float s=fract((theta-2.85)/TAU);
      float rr=(.13+.24*u_crest)*(.19+.72*s);
      float ring=abs(length(v)-rr)-.012-.065*s;
      float notch=.35+.24*sin(theta*32.+length(v)*16.)+.37*dry;
      col=mix(col,mix(black,ivory,notch*u_bone),cover(ring));
      float muzzle=stroke(p,vec2(0,.053),vec2(0,-.244),.096,.057);
      float socket=oval(p-vec2(.031,-.228),vec2(.017,.041));
      part=min(brow,max(muzzle,-socket));
      ridge=min(abs(part+.012)-.005,abs(p.x-.008)-.003);
      edgeD=min(edgeD,stroke(r,vec2(.151,.002),vec2(.372,-.061),.048,.002));
      gaze=oval(p-vec2(.129,.0),vec2(.053,.018));
    }
    head=mix(col,black,cover(edgeD-.009));
    head=mix(head,plate,cover(edgeD));
    vec3 trim=mix(ash,ivory,clamp(u_bone*(lit+.64*cover(ridge)),0.,1.));
    head=mix(head,trim,cover(part));
    head=mix(head,black,cover(gaze-.007));
    float halo=length(p-vec2(.112,.004));
    head+=ember*u_fire*(1.3*cover(gaze)+.54*exp(-halo*21.));
    head+=ivory*u_fire*.83*cover(halo-.008);
  }
  if(u_veil<=0.) return head;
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
  return mix(head,mix(col,fabric,cover(mantle)),u_veil);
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
  vec3 col=background(gl_FragCoord.xy/uRes);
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
    col=mix(col,dark,cover(stem-.005));
    col=mix(col,mix(dye(.2),spark,.32*dry),cover(stem));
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
      col=mix(col,mix(dark,dye(.2),.63*dry),cover(min(twig,barb)));
    }
    vec2 r=mix(q,v,.28)/w;
    float blink=1.-u_blink*pow(max(0.,cos(T*u_blinks+seed*TAU)),42.);
    float lid=abs(r.y)-(.43*blink+.01)*(1.-r.x*r.x);
    float outer=max(abs(r.x)-1.32,abs(r.y)-.59+.42*r.x*r.x);
    col=mix(col,mix(dark,dye(.2),.86*dry*cover(abs(outer+.078)-.039)),cover(outer*w));
    vec2 g=r-vec2(u_gaze*sin(T*2.+seed*8.),0.);
    vec3 eye=mix(red,iris,cover((length(g)-.34)*w));
    eye=mix(eye,dark,cover(oval(g,vec2(u_pupil,.36))*w));
    eye=mix(eye,spark,cover((length(g-vec2(.085,.17))-.078)*w));
    col=mix(col,eye,cover(max(lid,abs(r.x)-1.)*w));
  }
  return col;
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
  vec3 col=background(gl_FragCoord.xy/uRes);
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
  return mix(col,mix(dye(.22),dye(.77),min(1.,ink+.22*dry)),ink);
}`
  }
});
