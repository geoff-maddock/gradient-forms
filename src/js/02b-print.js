// Periodic print studies. Integer angular frequencies keep the polar seam closed.
Object.assign(SCENES, {
  guilloche:{
    name:'Guilloché engine', kind:'2d', group:'graphic', bg:true,
    params:[
      ['lobes','Petals',2,24,1,9,I], ['lines','Engraved lines',3,48,1,23,I],
      ['depth','Petal depth',0,.36,.005,.21], ['spread','Band spread',0,.4,.005,.16],
      ['width','Line width',.001,.02,.001,.004], ['twist','Phase spread',0,9,.05,3.5],
      ['offset','Ink offset',0,1,.01,0]
    ],
    glsl:`
vec3 image(vec2 uv){
  float r=length(uv), a=atan(uv.y,uv.x+1e-7);
  float aa=max(.0001,length(fwidth(uv))*.42);
  vec4 c =vec4(background(gl_FragCoord.xy/uRes), 1.);
  for(int i=0;i<48;i++){
    if(float(i)>=u_lines) break;
    float f=float(i)/(u_lines-1.), s=2.*f-1.;
    float h=u_lobes*a+T+s*u_twist*(.7+.3*cos(T));
    float k=(u_lobes-1.)*a-T-PI*s;
    float d=r-.56-s*u_spread-u_depth*(.78*cos(h)+.22*sin(k));
    // Project radial distance onto the curve normal to keep stroke weight even.
    float slope=u_depth*(.78*u_lobes*sin(h)-.22*(u_lobes-1.)*cos(k));
    d*=inversesqrt(1.+slope*slope/max(.001,max(r*r,(r-d)*(r-d))));
    float ink=1.-smoothstep(u_width-aa,u_width+aa,abs(d));
    c=bgOver(c,pal(u_offset+uPalScale*f+uPhase*uPalCycles),ink);
  }
  return bgDone(c);
}`
  },
  ribbonLoom:{
    name:'Ribbon loom', kind:'2d', group:'graphic', bg:true,
    params:[
      ['density','Strands per half frame',1,10,.1,3.2], ['width','Ribbon width',.08,.94,.01,.64],
      ['bend','Wave depth',0,.48,.01,.26], ['angle','Loom angle',-3.15,3.15,.01,.62],
      ['shine','Satin sheen',0,1,.01,.55], ['rib','Ridges',1,32,1,9,I],
      ['offset','Dye offset',0,1,.01,0]
    ],
    glsl:`
vec3 image(vec2 uv){
  vec2 p=rot(u_angle)*uv*u_density;
  vec2 q=p+u_bend*sin(p.yx*2.1+vec2(T,-T));
  vec2 cell=floor(q+.5), v=2.*(q-cell);
  vec2 aa=max(fwidth(q),vec2(.0001));
  vec2 cover=1.-smoothstep(u_width-aa,u_width+aa,abs(v));
  vec2 x=v/u_width;
  vec2 ridge=cos(x*PI*u_rib)*(1.-smoothstep(.3,1.,fwidth(x)*u_rib));
  vec2 light=.86-.29*x*x+u_shine*(.55*exp(-15.*(x+.32)*(x+.32))+.09*ridge);
  float t=u_offset+uPhase*uPalCycles;
  vec3 warp=pal(t+uPalScale*.17*cell.x)*light.x;
  vec3 weft=pal(t+uPalScale*(.5+.17*cell.y))*light.y;
  vec4 paper =vec4(background(gl_FragCoord.xy/uRes), 1.);
  vec2 shade=.42+.58*smoothstep(u_width-.05,min(1.,u_width+.35),abs(v));
  if(mod(cell.x+cell.y,2.)<1.)
    return bgDone(bgOver(bgOver(paper,weft,cover.y)*shade.x,warp,cover.x));
  return bgDone(bgOver(bgOver(paper,warp,cover.x)*shade.y,weft,cover.y));
}`
  },
  signalOrchard:{
    name:'Signal orchard', kind:'2d', group:'graphic', bg:true,
    params:[
      ['fruit','Orbiting forms',2,12,1,5,I], ['radius','Orbit radius',.1,1,.01,.55],
      ['pulse','Radial pulse',0,.45,.01,.23], ['size','Ink spread',.08,.55,.01,.26],
      ['bands','Contour count',1,18,1,6,I], ['gap','Paper gaps',0,.8,.01,.22],
      ['offset','Ink offset',0,1,.01,0]
    ],
    glsl:`
vec3 image(vec2 uv){
  float field=0.;
  for(int i=0;i<12;i++){
    if(float(i)>=u_fruit) break;
    float a=TAU*float(i)/u_fruit;
    float h=a+.38*sin(T+a);
    vec2 d=uv-(u_radius+u_pulse*cos(T+2.*a))*vec2(cos(h),sin(h));
    field+=exp(-dot(d,d)/(u_size*u_size));
  }
  float level=log(1.+field*4.)*.62*u_bands;
  float aa=max(.001,fwidth(level)*.5);
  float ink=smoothstep(.35-aa,.35+aa,level);
  float line=abs(fract(level-.35)-.5);
  ink*=1.-smoothstep(.5-u_gap*.5-aa,.5-u_gap*.5+aa,line)*min(1.,u_gap/(2.*aa));
  float band=floor(level-.35)+.5;
  vec3 c=pal(u_offset+uPhase*uPalCycles+uPalScale*band/u_bands);
  return bgDone(bgOver(vec4(background(gl_FragCoord.xy/uRes), 1.),c,ink));
}`
  }
});
